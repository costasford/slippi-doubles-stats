// Read a character's hitboxes out of the game's own files.
//
// Everything this project fits damage against is second-hand: SSBWiki's
// moveset tables and libmelee's csv, both of them somebody's transcription of
// the hitbox events inside Pl__.dat. Those files can be read directly, and the
// decompilation says exactly how. See docs/hitbox-data-from-the-disc.md.
//
// The route, all of it named in the decompilation:
//
//   Pl__.dat is an HSD archive — 0x20 header, data block, relocation table,
//   root nodes, string table. Its single root for a fighter is named ftData<X>
//   and is a `struct ftData` (src/melee/ft/types.h).
//
//   ftData+0xC and ftData+0x14 are arrays of `Fighter_WaitAnimData`, one entry
//   per motion state, 24 bytes each:
//       x0 char* archive symbol     x4 s32 animation offset
//       x8 s32 animation size       xC CmdUnion* the subaction script
//       x10 s32 flags               x14 the resolved animation pointer
//
//   The script is a command stream. Each command's first six bits are its id.
//   Ids under 10 are the generic ones from lbcommand.c — timers, loops,
//   subroutine, return, goto — one word each, except Subroutine and Goto which
//   carry a pointer word. Ids from 10 up are the fighter commands in
//   ftaction.c, whose lengths in words are ftAction_803C0870[id - 10].
//
//   Id 11 creates a hitbox (ftAction_8007121C), five words, laid out by
//   `spawn_hitbox_0..4` in src/melee/lb/types.h — damage, angle, knockback
//   growth, weight-set knockback, base knockback, element, size, offsets, and
//   the flags only_hit_grabbed, ignore_thrown_fighters, clank and rebound.
//
// Pointers inside the file are stored as offsets from the start of the data
// block; the relocation table is the list of places holding one.
//
// Usage: node scripts/extract-hitboxes.mjs <PlXx.dat> [--states 341,342]

import fs from "node:fs";

const DATA = 0x20;
const ENTRY_SIZE = 24;
const CREATE_HITBOX = 11;
// ftAction_803C0870, lengths in words for ids 10 and up.
const FIGHTER_CMD_WORDS = [
  5, 5, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 7, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 2, 1,
  4,
];
// Subroutine and Goto carry a pointer in a second word.
const GENERIC_WITH_POINTER = new Set([5, 7]);

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/extract-hitboxes.mjs <PlXx.dat> [--states 341,342]");
  process.exit(1);
}
const statesArg = process.argv.indexOf("--states");
const wanted = statesArg !== -1 ? new Set(process.argv[statesArg + 1].split(",").map(Number)) : null;

const data = fs.readFileSync(file);
const dataSize = data.readUInt32BE(0x04);
const relocCount = data.readUInt32BE(0x08);
const rootCount = data.readUInt32BE(0x0c);
const refCount = data.readUInt32BE(0x10);
const relocStart = DATA + dataSize;
const rootStart = relocStart + relocCount * 4;
const strStart = rootStart + (rootCount + refCount) * 8;

const at = (offset) => DATA + offset;
const str = (offset) => {
  let end = strStart + offset;
  while (end < data.length && data[end] !== 0) end++;
  return data.subarray(strStart + offset, end).toString("latin1");
};

let rootOffset = null;
let rootName = null;
for (let i = 0; i < rootCount; i++) {
  const entry = rootStart + i * 8;
  const name = str(data.readUInt32BE(entry + 4));
  if (name.startsWith("ftData")) {
    rootOffset = data.readUInt32BE(entry);
    rootName = name;
  }
}
if (rootOffset === null) {
  console.error(`no ftData root in ${file}`);
  process.exit(1);
}

// Every offset in the file that holds a pointer. Reading one that is not
// relocated would be reading an integer as an address.
const relocated = new Set();
for (let i = 0; i < relocCount; i++) relocated.add(data.readUInt32BE(relocStart + i * 4));

const ELEMENTS = ["normal", "fire", "electric", "slash", "coin", "darkness", "screw", "poison", "sleep", "9", "10", "11", "grounded", "13", "14", "disabled", "ice", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "30", "31"];

/** Decode one id-11 command: five words, bit fields from spawn_hitbox_0..4. */
function readHitbox(offset) {
  const w0 = data.readUInt32BE(offset);
  const w1 = data.readUInt32BE(offset + 4);
  const w2 = data.readUInt32BE(offset + 8);
  const w3 = data.readUInt32BE(offset + 12);
  const w4 = data.readUInt32BE(offset + 16);
  const bits = (word, from, width) => (word >>> (32 - from - width)) & ((1 << width) - 1);
  const signed = (value, width) => (value & (1 << (width - 1)) ? value - (1 << width) : value);
  return {
    id: bits(w0, 6, 3),
    hitGroup: bits(w0, 9, 3),
    onlyHitGrabbed: bits(w0, 12, 1) === 1,
    bone: bits(w0, 13, 8),
    damage: bits(w0, 22, 10),
    size: bits(w1, 0, 16) / 256,
    zOffset: signed(bits(w1, 16, 16), 16) / 256,
    yOffset: signed(bits(w2, 0, 16), 16) / 256,
    xOffset: signed(bits(w2, 16, 16), 16) / 256,
    angle: bits(w3, 0, 9),
    knockbackGrowth: bits(w3, 9, 9),
    weightSetKnockback: bits(w3, 18, 9),
    ignoreThrownFighters: bits(w3, 28, 1) === 1,
    clank: bits(w3, 30, 1) === 1,
    rebound: bits(w3, 31, 1) === 1,
    baseKnockback: bits(w4, 0, 9),
    element: ELEMENTS[bits(w4, 9, 5)] ?? String(bits(w4, 9, 5)),
  };
}

/** Walk a command stream, collecting every hitbox it creates. */
function walkScript(start, seen = new Set()) {
  const found = [];
  let offset = start;
  for (let step = 0; step < 4096; step++) {
    if (offset < DATA || offset + 4 > relocStart || seen.has(offset)) break;
    seen.add(offset);
    const word = data.readUInt32BE(offset);
    const id = word >>> 26;
    if (id === 0) break; // end of script
    if (id === CREATE_HITBOX) found.push({ offset, ...readHitbox(offset) });
    if (id < 10) {
      offset += GENERIC_WITH_POINTER.has(id) ? 8 : 4;
      continue;
    }
    const words = FIGHTER_CMD_WORDS[id - 10];
    if (!words) break;
    offset += words * 4;
  }
  return found;
}

console.log(`${file}: root ${rootName} at data+0x${rootOffset.toString(16)}\n`);

for (const [label, fieldOffset] of [
  ["ftData+0x0C", 0x0c],
  ["ftData+0x14", 0x14],
]) {
  const pointerAt = at(rootOffset) + fieldOffset;
  if (!relocated.has(rootOffset + fieldOffset)) {
    console.log(`${label}: not a relocated pointer — skipping`);
    continue;
  }
  const tableOffset = data.readUInt32BE(pointerAt);
  console.log(`${label}: table at data+0x${tableOffset.toString(16)}`);

  let printed = 0;
  let withScript = 0;
  for (let index = 0; index < 512; index++) {
    const entry = at(tableOffset) + index * ENTRY_SIZE;
    if (entry + ENTRY_SIZE > relocStart) break;
    const scriptFieldOffset = tableOffset + index * ENTRY_SIZE + 0x0c;
    const nameFieldOffset = tableOffset + index * ENTRY_SIZE;
    if (!relocated.has(nameFieldOffset) && !relocated.has(scriptFieldOffset)) break;
    const name = relocated.has(nameFieldOffset) ? readSymbol(data.readUInt32BE(at(nameFieldOffset))) : "";
    if (!relocated.has(scriptFieldOffset)) continue;
    withScript++;
    const hitboxes = walkScript(at(data.readUInt32BE(at(scriptFieldOffset))));
    if (!hitboxes.length) continue;
    if (wanted && !wanted.has(index)) continue;
    printed++;
    console.log(`\n  [${index}] ${name}`);
    for (const h of hitboxes) {
      console.log(
        `      ${String(h.damage).padStart(3)}%  angle ${String(h.angle).padStart(3)}  kbg ${String(h.knockbackGrowth).padStart(3)}  ` +
          `bkb ${String(h.baseKnockback).padStart(3)}  wsk ${String(h.weightSetKnockback).padStart(3)}  size ${h.size.toFixed(1).padStart(5)}  ` +
          `${h.element}${h.onlyHitGrabbed ? "  only-hit-grabbed" : ""}${h.ignoreThrownFighters ? "  ignores-thrown" : ""}`,
      );
    }
    if (printed >= 12 && !wanted) {
      console.log(`\n  ... stopping after 12 of the entries that create hitboxes`);
      break;
    }
  }
  console.log(`\n  ${withScript} entries carry a script`);
}

/** A symbol name lives in the data block, not the string table. */
function readSymbol(offset) {
  let end = at(offset);
  while (end < relocStart && data[end] !== 0) end++;
  return data.subarray(at(offset), end).toString("latin1");
}
