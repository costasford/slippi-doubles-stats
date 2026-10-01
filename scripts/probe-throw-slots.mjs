// Which slot does each throw hitbox (command 34) write to?
//
// When a held or thrown fighter and their holder are hit on the same frame and the holder
// is launched, ftCo_800DE854 (ftCo_Thrown.c) applies the holder's slot-1 throw hitbox,
// thrower_fp->xDF4[1], to the fighter they hold: its damage goes straight onto them and
// is credited to the holder (the conditions in full are at holdTransfer, in
// src/resolveAttacker.mjs). Which hitbox sits in slot 1 is on the disc, in the command's
// 3-bit slot field -- which extract-hitboxes.mjs decodes as `id`. build-framedata-disc.mjs
// dropped it until it was added as `slot`; this reads the same straight off the disc.
//
// Each hitbox prints as `slot N: damage @frame`, the frame being the animation frame the
// command runs on. Over every character on the disc:
//
//   - every grab (Catch, CatchDash) writes one throw hitbox, to slot 1, on the frame its
//     grab box first comes out -- frames 6 to 17, matching the box's first window in
//     framedata-disc.json on every character. 2 damage, or 6 for Sheik, Jigglypuff,
//     Peach, Kirby, Bowser, Zelda and the Ice Climbers. Catch and CatchDash agree
//     everywhere but Yoshi, whose dash grab writes 3 and standing grab 2.
//   - every throw writes its release to slot 0 and 3 damage to slot 1, on its first frame,
//     except Donkey Kong's forward throw -- the lift into his carry -- which writes 10 to
//     slot 1 and nothing to slot 0, and Pikachu's and Pichu's forward, back and up throws,
//     which write theirs on frame 2 or 3.
//
// With no codes given it reads six characters; pass the rest by file code to see them all.
//
// Read-only: prints, writes nothing.
//
// Usage: node scripts/probe-throw-slots.mjs "<disc image>" [PlMs,PlFx,...]
import fs from "node:fs";
import { extractHitboxes } from "./extract-hitboxes.mjs";

const iso = process.argv[2];
if (!iso) {
  console.error('usage: node scripts/probe-throw-slots.mjs "<disc image>" [PlMs,PlFx,...]');
  process.exit(2);
}
const codes = (process.argv[3] ?? "PlMs,PlFx,PlFc,PlCa,PlSk,PlPr").split(",");
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};
// The file system table, exactly as scripts/build-framedata-disc.mjs reads it.
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const entryCount = fst.readUInt32BE(8);
const stringTable = entryCount * 12;
const nameAt = (o) => {
  let end = stringTable + o;
  while (end < fst.length && fst[end] !== 0) end++;
  return fst.subarray(stringTable + o, end).toString("latin1");
};
const files = new Map();
for (let i = 1; i < entryCount; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  files.set(nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]), { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) });
}
for (const code of codes) {
  const entry = files.get(`${code}.dat`);
  if (!entry) {
    console.log(`${code}: not on the disc`);
    continue;
  }
  const parsed = extractHitboxes(read(entry.offset, entry.size));
  const parts = [];
  for (const [index, list] of parsed.throws) {
    const name = (parsed.names.get(index) ?? "").replace(/^Ply\w+5K_Share_ACTION_/, "").replace(/_figatree$/, "");
    if (!/^(Catch|CatchDash|Throw[FBHL])/.test(name)) continue;
    parts.push(`${name}[${list.map((h) => `slot ${h.id}: ${h.damage} @${h.frame}`).join(", ")}]`);
  }
  console.log(`${code.padEnd(5)} ${parts.join("  ")}`);
}
