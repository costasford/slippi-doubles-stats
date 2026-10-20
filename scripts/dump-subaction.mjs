// A fighter's subaction scripts, read off the disc command by command, each with the script frame it runs on.
//
// For reading one move's timing at first hand rather than through the tables scripts/build-framedata-disc.mjs builds.
// The archive is walked as scripts/extract-hitboxes.mjs walks it: the FST, the HSD archive's roots, the ftData root and
// its +0xC action table, 24-byte entries with the name at +0 and the script at +0xC. A script runs as
// lbcommand.c's interpreter runs it -- each command the top six bits of a word; 0 ends, 1 waits n frames, 2 waits
// until frame n, 5 calls a subroutine, 6 returns, 7 goes to one -- and 10 on are ft/ftaction.c's handler table at
// doldecomp/melee 79b13a3 (ftAction_803C06E8, command n its entry n - 10, its length in words ftAction_803C0870).
// Loops (3, 4) are not expanded.
//
// Decoded: 11 creates a hitbox (its id, and its damage the first word's low 10 bits, as extract-hitboxes.mjs reads
// it); 12 sets a live hitbox's damage; 16 clears the hitboxes; 20 sets a throw flag (ftAction_800718A4, index the
// word's low 26 bits, lb/types.h's set_throw_flags) -- index 0 sets throw_flags_b3, which ftCo_800DD724
// (ftCo_Throw.c) reads in the throw's animation update to let go of the thrown fighter, and index 1 throw_flags_b4,
// which turns the thrower round; 34 sets a throw hitbox (its slot, three bits, and damage, twenty-three); 51 damages
// the fighter themselves (ftAction_80072BF4, scripts/read-self-damage.mjs); 56 starts a smash charge.
//
// Usage: node scripts/dump-subaction.mjs <disc image> <fighter file, e.g. PlPe.dat> <subaction> [...]
// The subaction for an action state is getSubactionIndex(character, state) in src/framedata.mjs.
import fs from "node:fs";

const [iso, fileName, ...subs] = process.argv.slice(2);
if (!iso || !fileName || !subs.length || subs.some((s) => !/^\d+$/.test(s))) {
  console.error("usage: node scripts/dump-subaction.mjs <disc image> <fighter file> <subaction> [...]");
  process.exit(1);
}
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const count = fst.readUInt32BE(8);
const stringTable = count * 12;
const nameAt = (offset) => {
  let end = stringTable + offset;
  while (fst[end]) end++;
  return fst.subarray(stringTable + offset, end).toString("latin1");
};
let entry = null;
for (let i = 1; i < count; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  if (nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]) === fileName) entry = { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) };
}
if (!entry) {
  console.error(`no ${fileName} on this disc`);
  process.exit(1);
}
const data = read(entry.offset, entry.size);
const dataEnd = data.readUInt32BE(4);
const rootStart = 0x20 + dataEnd + data.readUInt32BE(8) * 4;
const rootCount = data.readUInt32BE(12);
const strings = rootStart + (rootCount + data.readUInt32BE(16)) * 8;
let ftData = null;
for (let r = 0; r < rootCount; r++) {
  const nameOffset = data.readUInt32BE(rootStart + r * 8 + 4);
  let end = strings + nameOffset;
  while (data[end]) end++;
  if (data.subarray(strings + nameOffset, end).toString("latin1").startsWith("ftData")) ftData = data.readUInt32BE(rootStart + r * 8);
}
if (ftData === null) {
  console.error(`no ftData root in ${fileName}`);
  process.exit(1);
}
const u32 = (offset) => data.readUInt32BE(0x20 + offset);
// ftaction.c's ftAction_803C0870, commands 10 on, as scripts/extract-hitboxes.mjs has it.
const FIGHTER_CMD_WORDS = [5, 5, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 7, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 2, 1, 4];
const GENERIC_WORDS = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 1, 7: 2, 8: 1, 9: 1 };
const actions = u32(ftData + 0xc);
for (const s of subs.map(Number)) {
  const namePointer = u32(actions + s * 24);
  let end = 0x20 + namePointer;
  while (data[end]) end++;
  const name = data.subarray(0x20 + namePointer, end).toString("latin1");
  let at = u32(actions + s * 24 + 0xc);
  const out = [];
  const stack = [];
  let frame = 0;
  for (let step = 0; step < 400 && at > 0 && at + 4 <= dataEnd; step++) {
    const w = u32(at);
    const op = w >>> 26;
    if (op === 0) {
      if (stack.length) {
        at = stack.pop();
        continue;
      }
      out.push("end");
      break;
    }
    if (op === 1) {
      frame += w & 0x3ffffff;
      at += 4;
      continue;
    }
    if (op === 2) {
      frame = w & 0x3ffffff;
      at += 4;
      continue;
    }
    if (op === 5) {
      stack.push(at + 8);
      at = u32(at + 4);
      continue;
    }
    if (op === 6) {
      if (!stack.length) {
        out.push("return");
        break;
      }
      at = stack.pop();
      continue;
    }
    if (op === 7) {
      at = u32(at + 4);
      continue;
    }
    if (op === 11) out.push(`f${frame} hitbox id ${(w >>> 23) & 7} damage ${w & 0x3ff}`);
    else if (op === 12) out.push(`f${frame} set damage id ${(w >>> 23) & 7} to ${w & 0x7fffff}`);
    else if (op === 16) out.push(`f${frame} clear hitboxes`);
    else if (op === 20) out.push(`f${frame} throw flag ${w & 0x3ffffff}${(w & 0x3ffffff) === 0 ? " (lets go)" : (w & 0x3ffffff) === 1 ? " (turns round)" : ""}`);
    else if (op === 34) out.push(`f${frame} throw hitbox slot ${(w >>> 23) & 7} damage ${w & 0x7fffff}`);
    else if (op === 51) out.push(`f${frame} self-damage ${((w & 0x3ffffff) << 6) >> 6}`);
    else if (op === 56) out.push(`f${frame} smash charge`);
    else if (op >= 10) out.push(`f${frame} cmd${op}`);
    const length = op >= 10 ? FIGHTER_CMD_WORDS[op - 10] : GENERIC_WORDS[op];
    if (!length) {
      out.push(`unknown command ${op}`);
      break;
    }
    at += length * 4;
  }
  console.log(`subaction ${s} ${name.replace(/Ply\w+_Share_ACTION_|_figatree/g, "")}: ${out.join("; ")}`);
}
