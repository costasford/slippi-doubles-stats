// Build src/data/framedata-disc.json from the game's own character files.
//
// Every damage figure this project fits against has been a transcription.
// scripts/diff-hitbox-data.mjs compared those transcriptions with the hitbox
// events the game actually reads, over 745 moves that both sources describe:
// 705 agreed, and of the 40 that did not, every one disagrees about how many
// hitboxes there are rather than what a hitbox deals, with the vendored list
// the larger every time — every damage the game creates is already in it, 40
// times out of 40. So the disc is the better source on every move where they
// differ, and this writes it down.
//
// What it emits is damages and the fields beside them — angle, knockback
// growth, base and weight-set knockback, size, element, and the two flags
// nothing here models yet — keyed by character and subaction index, which is
// how framedata.json already records where each move came from.
//
// It emits hit windows too, which it could not until the command that clears
// a hitbox was identified -- id 16, ftAction_800717D8, whose body is
// ftColl_8007AFF8(gobj), a loop over the fighter's whole hitbox array. A
// window is then the frames between a create and the clear that ends it, with
// the frames coming from the timer commands in the same script. They are
// emitted but not yet used: 79.59% of them match the windows this project
// already uses, and the rest have to be settled against the replays one group
// at a time before anything is switched over.
// See docs/hitbox-data-from-the-disc.md.
//
// Usage: node scripts/build-framedata-disc.mjs <disc image> [--out path]

import fs from "node:fs";
import { extractHitboxes } from "./extract-hitboxes.mjs";

const iso = process.argv[2];
if (!iso) {
  console.error("usage: node scripts/build-framedata-disc.mjs <iso> [--out path]");
  process.exit(1);
}
const outIndex = process.argv.indexOf("--out");
const OUT = outIndex !== -1 ? process.argv[outIndex + 1] : "src/data/framedata-disc.json";

// Keyed the way framedata.json keys them, the climbers separately included.
const CHARACTERS = {
  PlMr: "Mario", PlFx: "Fox", PlCa: "Captain Falcon", PlDk: "Donkey Kong",
  PlKb: "Kirby", PlKp: "Bowser", PlLk: "Link", PlSk: "Sheik",
  PlNs: "Ness", PlPe: "Peach", PlPp: "Popo", PlNn: "Nana",
  PlPk: "Pikachu", PlSs: "Samus", PlYs: "Yoshi", PlPr: "Jigglypuff",
  PlMt: "Mewtwo", PlLg: "Luigi", PlMs: "Marth", PlZd: "Zelda",
  PlCl: "Young Link", PlDr: "Dr. Mario", PlPc: "Pichu",
  PlGw: "Mr. Game & Watch", PlGn: "Ganondorf", PlFe: "Roy", PlFc: "Falco",
};

const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};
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
  const nameOffset = (fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3];
  files.set(nameAt(nameOffset), { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) });
}

const discId = header.subarray(0, 6).toString("latin1");
const out = {
  source: "the game's own character files",
  disc: discId,
  note: "Damages and the fields beside them, read from the create-hitbox commands in each subaction script. Hit windows are not here on purpose — see the script header.",
  characters: {},
};

let characters = 0;
let moves = 0;
let hitboxes = 0;
for (const [code, character] of Object.entries(CHARACTERS)) {
  const entry = files.get(`${code}.dat`);
  if (!entry) {
    console.log(`  ${character}: ${code}.dat is not on the disc`);
    continue;
  }
  const parsed = extractHitboxes(read(entry.offset, entry.size));
  if (!parsed) {
    console.log(`  ${character}: no ftData root`);
    continue;
  }
  characters++;
  const bySubaction = {};
  for (const [index, list] of parsed.subactions) {
    bySubaction[index] = {
      name: parsed.names.get(index) ?? "",
      hitboxes: list.map((h) => ({
        damage: h.damage,
        angle: h.angle,
        knockbackGrowth: h.knockbackGrowth,
        baseKnockback: h.baseKnockback,
        weightSetKnockback: h.weightSetKnockback,
        size: h.size,
        // Where the hitbox sits relative to the bone it hangs off, and which
        // bone that is. A body-to-body distance is the wrong measure for a
        // move whose hitbox is nowhere near the body -- Samus's grapple beam
        // connects from 46 units with her standing still -- and these are what
        // that measure would have to be built from. Parsed out of the
        // create-hitbox command all along and dropped here until now.
        bone: h.bone,
        xOffset: h.xOffset,
        yOffset: h.yOffset,
        zOffset: h.zOffset,
        element: h.element,
        onlyHitGrabbed: h.onlyHitGrabbed,
        ignoreThrownFighters: h.ignoreThrownFighters,
        // The frames this hitbox is out on, one entry per time the create
        // command runs. An end of null is a hitbox still out when the script
        // stops, which stays out until the animation ends -- a length the
        // script does not state.
        windows: h.windows,
      })),
    };
    moves++;
    hitboxes += list.length;
  }
  out.characters[character] = bySubaction;
}
fs.closeSync(fd);

// Indented like the other data files, except that each hitbox stays on one
// line. This file is regenerated whenever the reader changes, and a hitbox
// spread over nine lines makes both the file and its diffs unreadable at the
// 6,705 hitboxes this holds.
const lines = ['{'];
for (const key of ["source", "disc", "note"]) lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(out[key])},`);
lines.push('  "characters": {');
const names = Object.keys(out.characters);
for (const [c, character] of names.entries()) {
  lines.push(`    ${JSON.stringify(character)}: {`);
  const indices = Object.keys(out.characters[character]);
  for (const [i, index] of indices.entries()) {
    const entry = out.characters[character][index];
    lines.push(`      ${JSON.stringify(index)}: {`);
    lines.push(`        "name": ${JSON.stringify(entry.name)},`);
    lines.push('        "hitboxes": [');
    for (const [h, hitbox] of entry.hitboxes.entries()) {
      lines.push(`          ${JSON.stringify(hitbox)}${h < entry.hitboxes.length - 1 ? "," : ""}`);
    }
    lines.push('        ]');
    lines.push(`      }${i < indices.length - 1 ? "," : ""}`);
  }
  lines.push(`    }${c < names.length - 1 ? "," : ""}`);
}
lines.push("  }", "}");
fs.writeFileSync(OUT, lines.join("\n") + "\n", "utf8");
console.log(`\n${characters} characters, ${moves} subactions that create a hitbox, ${hitboxes} hitboxes`);
console.log(`written to ${OUT}`);
