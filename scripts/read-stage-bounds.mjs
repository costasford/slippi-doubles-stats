// The stages' camera bounds and blast zones, read first-hand off the disc.
//
// Ground_801C39C0 (gr/ground.c, read through gh api at a1184c9 on 5 Oct 2026) sets a stage's
// camera bounds from three of its map's markers: 0x94, the camera's centre, and 0x95 and 0x96,
// two corners of its range. The bounds are the box between the corners, stored relative to the
// centre, and every getter adds the centre back (Stage_GetCamBoundsLeftOffset and the rest,
// gr/stage.c), so the lines are the corners' own positions. Ground_801C3BB4 does the same for
// the blast zones, from 0x97 and 0x98. A stage without the markers gets the game's "dummy"
// values by kind instead (-170, 170, 120, -60 for most), which this says rather than prints.
//
// A marker is a joint. A stage archive's map_head begins with an array of entries
// {HSD_Joint* joint, GroundJointPair* pairs, s32 count} (struct Ground_801C34AC_entry,
// gr/types.h), each pair {s16 joint index, s16 marker kind}. Ground_801C34AC walks the entry's
// joint tree depth first, not descending into an instance, to the pair's index and files that
// joint under the kind (stage_info.x280); Ground_801C2D24 reads a marker's position through
// lb_8000B1CC, the joint's world position. So this walks the same tree and composes each
// joint's scale, rotation and translation (HSD_Joint: flags +4, child +8, next +C, rotation
// +14, scale +20, translation +2C) from the entry's root down to the marker. And the map's tree
// is loaded under a joint of its own scaled by the stage's GroundParam +0 (Ground_801C0498, in
// the map gobj's setup in gr/ground.c), so every marker is scaled by that too -- 0.8 on
// Battlefield, which is why its markers alone read 200 where the camera stops at 160.
//
// Checked against the replays rather than a remembered figure (5 Oct 2026). The camera bounds are
// where the magnifying glass's count starts on every stage the replays visit, to the decimal where
// the starts are many (scripts/probe-glass-counter.mjs; OUTSTANDING.md 8h, "The glass's count,
// read"). And over the first 300 replays the spawn markers, 0-3, which
// this also prints: about half the ports start exactly on one, scaled -- Battlefield's
// (-38.8, 35.2) is its marker's (-48.5, 44) times 0.8 -- and on Final Destination 226 of 228.
// Not every port can, because Slippi sets the starting coordinates from a table of its own
// (its Neutral Spawns code, External/NeutralSpawn/NeutralSpawn.asm in project-slippi/
// slippi-ssbm-asm at fcf47f1).
//
// Usage: node scripts/read-stage-bounds.mjs <disc image>
import fs from "node:fs";

const iso = process.argv[2];
if (!iso) {
  console.error("usage: node scripts/read-stage-bounds.mjs <disc image>");
  process.exit(1);
}
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

// The file system table, as scripts/read-ftcommondata.mjs reads it.
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const entryCount = fst.readUInt32BE(8);
const stringTable = entryCount * 12;
const nameAt = (nameOffset) => {
  let end = stringTable + nameOffset;
  while (end < fst.length && fst[end] !== 0) end++;
  return fst.subarray(stringTable + nameOffset, end).toString("latin1");
};
const files = new Map();
for (let i = 1; i < entryCount; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  files.set(nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]), { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) });
}

// An HSD archive: its data block, and its roots by name.
const DATA = 0x20;
function archive(name) {
  const entry = files.get(name);
  if (!entry) throw new Error(`no ${name} on this disc`);
  const data = read(entry.offset, entry.size);
  const rootStart = DATA + data.readUInt32BE(0x04) + data.readUInt32BE(0x08) * 4;
  const rootCount = data.readUInt32BE(0x0c);
  const strings = rootStart + (rootCount + data.readUInt32BE(0x10)) * 8;
  const roots = new Map();
  for (let r = 0; r < rootCount; r++) {
    const nameOffset = data.readUInt32BE(rootStart + r * 8 + 4);
    let end = strings + nameOffset;
    while (end < data.length && data[end] !== 0) end++;
    roots.set(data.subarray(strings + nameOffset, end).toString("latin1"), data.readUInt32BE(rootStart + r * 8));
  }
  return { u32: (o) => data.readUInt32BE(DATA + o), i16: (o) => data.readInt16BE(DATA + o), f32: (o) => data.readFloatBE(DATA + o), roots };
}

const JOBJ_INSTANCE = 1 << 12; // sysdolphin's jobj.h

// A joint's local matrix, HSD's scale, then rotation X, Y, Z, then translation, as rows of
// [3][4] (HSD_MtxSRT).
function local(a, joint) {
  const [rx, ry, rz] = [0x14, 0x18, 0x1c].map((o) => a.f32(joint + o));
  const [sx, sy, sz] = [0x20, 0x24, 0x28].map((o) => a.f32(joint + o));
  const [tx, ty, tz] = [0x2c, 0x30, 0x34].map((o) => a.f32(joint + o));
  const [cx, sxn, cy, syn, cz, szn] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  const r = [
    [cy * cz, sxn * syn * cz - cx * szn, cx * syn * cz + sxn * szn],
    [cy * szn, sxn * syn * szn + cx * cz, cx * syn * szn - sxn * cz],
    [-syn, sxn * cy, cx * cy],
  ];
  return [
    [r[0][0] * sx, r[0][1] * sy, r[0][2] * sz, tx],
    [r[1][0] * sx, r[1][1] * sy, r[1][2] * sz, ty],
    [r[2][0] * sx, r[2][1] * sy, r[2][2] * sz, tz],
  ];
}
const multiply = (m, n) => m.map((row) => [0, 1, 2, 3].map((c) => row[0] * n[0][c] + row[1] * n[1][c] + row[2] * n[2][c] + (c === 3 ? row[3] : 0)));
const IDENTITY = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];

// Every joint of a tree in Ground_801C34AC's order, with its world matrix.
function walk(a, root) {
  const out = [];
  const visit = (joint, parent) => {
    for (let j = joint; j; j = a.u32(j + 0xc)) {
      const world = multiply(parent, local(a, j));
      out.push({ joint: j, world });
      if (!(a.u32(j + 4) & JOBJ_INSTANCE) && a.u32(j + 8)) visit(a.u32(j + 8), world);
    }
  };
  visit(root, IDENTITY);
  return out;
}

// The markers of one stage: kind -> world position, and the stage's scale.
function markers(file) {
  const a = archive(file);
  const head = a.roots.get("map_head");
  const param = a.roots.get("grGroundParam");
  if (head === undefined || param === undefined) throw new Error(`${file} has no map_head or grGroundParam`);
  const scale = a.f32(param);
  const entries = a.u32(head);
  const count = a.u32(head + 4);
  const found = new Map();
  for (let e = 0; e < count; e++) {
    const entry = entries + e * 12;
    const joints = walk(a, a.u32(entry));
    const pairs = a.u32(entry + 4);
    for (let p = 0; p < a.u32(entry + 8); p++) {
      const index = a.i16(pairs + p * 4);
      const kind = a.i16(pairs + p * 4 + 2);
      const at = joints[index];
      if (at) found.set(kind, at.world.map((row) => Math.fround(row[3] * scale)));
    }
  }
  return { found, scale };
}

const STAGES = [
  [2, "GrIz.dat", "Fountain of Dreams"],
  [3, "GrPs.dat", "Pokemon Stadium"],
  [8, "GrSt.dat", "Yoshi's Story"],
  [28, "GrOp.dat", "Dream Land N64"],
  [31, "GrNBa.dat", "Battlefield"],
  [32, "GrNLa.dat", "Final Destination"],
];
const fix = (v) => v.toFixed(4);
const box = (p, q) => ({ left: Math.min(p[0], q[0]), right: Math.max(p[0], q[0]), bottom: Math.min(p[1], q[1]), top: Math.max(p[1], q[1]) });
console.log(`${header.subarray(0, 6).toString("latin1")}\n`);
for (const [id, file, name] of STAGES) {
  const { found: m, scale } = markers(file);
  console.log(`${name} (stage ${id}, ${file}), scale ${scale}`);
  const spawns = [0, 1, 2, 3].map((k) => (m.has(k) ? `${k}: (${fix(m.get(k)[0])}, ${fix(m.get(k)[1])})` : `${k}: -`));
  console.log(`  spawns ${spawns.join("   ")}`);
  if (m.has(0x94) && m.has(0x95) && m.has(0x96)) {
    const c = box(m.get(0x95), m.get(0x96));
    console.log(`  camera bounds  left ${fix(c.left)}  right ${fix(c.right)}  top ${fix(c.top)}  bottom ${fix(c.bottom)}   (centre ${fix(m.get(0x94)[0])}, ${fix(m.get(0x94)[1])})`);
  } else console.log("  camera bounds: markers 0x94-0x96 missing -- the game's dummy CamRange for this stage's kind");
  if (m.has(0x97) && m.has(0x98)) {
    const b = box(m.get(0x97), m.get(0x98));
    console.log(`  blast zones    left ${fix(b.left)}  right ${fix(b.right)}  top ${fix(b.top)}  bottom ${fix(b.bottom)}`);
  } else console.log("  blast zones: markers 0x97-0x98 missing -- the game's dummy DeadRange");
  console.log("");
}
