// The stages' floor lines, read first-hand off the disc: each line a fighter can stand on, by the id the replay's
// post-frame names as its last ground (lastGroundId), with its angle.
//
// A stage archive's root "coll_data" is a MapCollData (mp/types.h at doldecomp cf1955f, read through gh api on
// 10 Dec 2026): +0 the vertices (Vec2, 8 bytes each), +4 their count, +8 the lines (MapLine, 0x10 each: +0 and +2 the
// two vertex indices, +4 to +A the neighbours, +C and +E the flags), +C their count, +10 the five line groups' ranges
// (floor, ceiling, right wall, left wall, dynamic; {s16 start, s16 count} each), +24 the joints (MapJoint, 0x28 each,
// whose own five ranges say which joint carries a line), +28 their count. A line's id is its index in the lines array,
// the index lastGroundId gives. Its angle is read off its two vertices as they lie in the file, left to right; the map's
// GroundParam scale (0.8 on Battlefield: its platforms at 34 and 68 here, 27.2 and 54.4 in the game; see
// scripts/read-stage-bounds.mjs) is uniform and changes no angle.
//
// A line rides its joint, and a joint can move: Pokemon Stadium's transformations raise and sink joints 1-7 (GrPs1.dat to
// GrPs4.dat carry the same lines as GrPs.dat, line for line), Fountain of Dreams' platforms rise and fall, Yoshi's Story's
// cloud travels. A joint translated keeps its lines' angles; one rotated would not, and which joints rotate is not read
// here, so an angle is the line as the file lays it. Checked against the replays (OUTSTANDING.md 7a, "The other sets'
// launch residue: an old launch laid along a sloped floor"): main 20260718T133903 f4466 lands on Pokemon Stadium's line 45,
// 14.967 degrees here, and its launch asks a floor of 14.97; main 20260720T173227 f11780 lies on line 32, -63.435 here,
// and its bounce asks one of 54 or more. 2026-10 20261019T190848 f6160, on line 58 (joint 7, -30.311 here), asks 22.6 or
// 8.7 and is not settled.
//
// Usage: node scripts/read-stage-floors.mjs [disc image] [--json]
//   --json writes src/data/stage-floors.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDisc, hsdArchive, DEFAULT_DISC } from "./lib/disc.mjs";

const args = process.argv.slice(2);
const json = args.includes("--json");
const iso = args.find((a) => !a.startsWith("--")) ?? DEFAULT_DISC;
const disc = openDisc(iso);

// The stages the replays visit, by the external id a replay's Game Start carries, as scripts/read-stage-bounds.mjs keys
// them.
const STAGES = [
  [2, "GrIz.dat", "Fountain of Dreams"],
  [3, "GrPs.dat", "Pokemon Stadium"],
  [8, "GrSt.dat", "Yoshi's Story"],
  [28, "GrOp.dat", "Dream Land N64"],
  [31, "GrNBa.dat", "Battlefield"],
  [32, "GrNLa.dat", "Final Destination"],
];
const GROUPS = ["floor", "ceiling", "rightWall", "leftWall", "dynamic"];

function floorsOf(file) {
  const a = hsdArchive(disc.readFile(file));
  const c = a.roots.get("coll_data");
  const verts = a.u32(c), lines = a.u32(c + 8), lineCount = a.s32(c + 12);
  const ranges = GROUPS.map((_, i) => [a.s16(c + 0x10 + i * 4), a.s16(c + 0x12 + i * 4)]);
  const joints = a.u32(c + 0x24), jointCount = a.s32(c + 0x28);
  const groupOf = (id) => GROUPS.find((_, i) => id >= ranges[i][0] && id < ranges[i][0] + ranges[i][1]) ?? null;
  const jointOf = (id) => {
    for (let j = 0; j < jointCount; j++) for (let g = 0; g < 5; g++) {
      const s = a.s16(joints + j * 0x28 + g * 4), n = a.s16(joints + j * 0x28 + g * 4 + 2);
      if (id >= s && id < s + n) return j;
    }
    return null;
  };
  const vert = (i) => [a.f32(verts + i * 8), a.f32(verts + i * 8 + 4)];
  const out = {};
  for (let id = 0; id < lineCount; id++) {
    const group = groupOf(id);
    if (group !== "floor" && group !== "dynamic") continue;
    let p = vert(a.u16(lines + id * 0x10)), q = vert(a.u16(lines + id * 0x10 + 2));
    if (q[0] < p[0]) [p, q] = [q, p];
    const degrees = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    const r4 = (v) => Number(v.toFixed(4));
    out[id] = { group, joint: jointOf(id), degrees: r4(degrees), from: p.map(r4), to: q.map(r4) };
  }
  return out;
}

const stages = {};
for (const [id, file, name] of STAGES) {
  const floors = floorsOf(file);
  stages[id] = { name, file, floors };
  const steep = Object.entries(floors).filter(([, f]) => Math.abs(f.degrees) > 0.001);
  console.log(`${name} (stage ${id}, ${file}): ${Object.keys(floors).length} floor and dynamic lines, ${steep.length} sloped`);
  for (const [line, f] of steep) console.log(`  line ${line} (${f.group}, joint ${f.joint}) ${f.degrees.toFixed(3)} degrees`);
}
if (json) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const target = path.join(here, "..", "src", "data", "stage-floors.json");
  const doc = {
    source: "Super Smash Bros. Melee (v1.02) disc image, each stage archive's coll_data root (MapCollData, mp/types.h at doldecomp cf1955f)",
    read: "scripts/read-stage-floors.mjs, 10 Dec 2026",
    note: "Each floor and dynamic line by its index, the id a replay's post-frame gives as lastGroundId: its line group, the MapJoint carrying it, and its angle in degrees, left to right, and its two ends (from, to: x, y, left first), as the file lays them. A joint that moves can carry its lines elsewhere; Pokemon Stadium's transformations squash theirs about y = 0 (measured off the replays, not read here), which this does not read.",
    stages,
  };
  fs.writeFileSync(target, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`wrote ${target}`);
}
