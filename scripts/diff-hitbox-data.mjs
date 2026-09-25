// The vendored frame data against the game's own files.
//
// src/data/framedata.json is a transcription — every move in it carries the
// subactionIndex and subactionName it was read from, which is exactly how the
// hitboxes come out of Pl__.dat. So they join on the index, and every damage
// figure this project fits against can be checked against the figure the game
// actually reads.
//
// See docs/hitbox-data-from-the-disc.md for the route into the files.
//
// Usage: node scripts/diff-hitbox-data.mjs <path to a GameCube disc image>

import fs from "node:fs";
import { extractHitboxes } from "./extract-hitboxes.mjs";

const iso = process.argv[2];
if (!iso) {
  console.error("usage: node scripts/diff-hitbox-data.mjs <iso>");
  process.exit(1);
}

// The 26 the roster has, by the file each one's data lives in. The climbers
// are two files and the vendored data keys them the way the game's files do,
// Popo and Nana, not as the single "Ice Climbers" slippi-js reports — naming
// them the latter here meant 65 of their moves were read from the disc and
// then compared against nothing.
const CHARACTERS = {
  PlMr: "Mario", PlFx: "Fox", PlCa: "Captain Falcon", PlDk: "Donkey Kong",
  PlKb: "Kirby", PlKp: "Bowser", PlLk: "Link", PlSk: "Sheik",
  PlNs: "Ness", PlPe: "Peach", PlPp: "Popo", PlNn: "Nana", PlPk: "Pikachu",
  PlSs: "Samus", PlYs: "Yoshi", PlPr: "Jigglypuff", PlMt: "Mewtwo",
  PlLg: "Luigi", PlMs: "Marth", PlZd: "Zelda", PlCl: "Young Link",
  PlDr: "Dr. Mario", PlPc: "Pichu", PlGw: "Mr. Game & Watch",
  PlGn: "Ganondorf", PlFe: "Roy", PlFc: "Falco",
};

const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

const header = read(0, 0x440);
const fstOffset = header.readUInt32BE(0x424);
const fst = read(fstOffset, header.readUInt32BE(0x428));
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

const vendored = JSON.parse(fs.readFileSync("src/data/framedata.json", "utf8"));

const tally = {
  moves: 0, compared: 0, agree: 0, differ: 0,
  missingFromVendored: 0, noHitboxesInVendored: 0, countMismatch: 0,
};
const differences = [];
const missing = [];
const flagged = { onlyHitGrabbed: [], ignoreThrownFighters: [] };
let charactersRead = 0;

for (const [code, character] of Object.entries(CHARACTERS)) {
  const entry = files.get(`${code}.dat`);
  if (!entry) {
    console.log(`  ${character}: ${code}.dat is not on the disc`);
    continue;
  }
  const parsed = extractHitboxes(read(entry.offset, entry.size));
  if (!parsed) {
    console.log(`  ${character}: no ftData root in ${code}.dat`);
    continue;
  }
  charactersRead++;

  const byIndex = parsed.subactions;
  for (const [index, hitboxes] of byIndex) {
    for (const h of hitboxes) {
      if (h.onlyHitGrabbed) flagged.onlyHitGrabbed.push(`${character} [${index}] ${parsed.names.get(index) ?? ""} ${h.damage}%`);
      if (h.ignoreThrownFighters) flagged.ignoreThrownFighters.push(`${character} [${index}] ${parsed.names.get(index) ?? ""} ${h.damage}%`);
    }
  }

  const moves = vendored[character];
  if (!moves) {
    console.log(`  ${character}: nothing vendored`);
    continue;
  }

  for (const [moveName, move] of Object.entries(moves)) {
    if (typeof move !== "object" || move === null) continue;
    const index = move.subactionIndex;
    if (index == null) continue;
    tally.moves++;
    const theirs = (move.hitboxes ?? []).map((h) => h?.damage).filter((d) => typeof d === "number" && d > 0);
    const ours = (byIndex.get(index) ?? []).map((h) => h.damage).filter((d) => d > 0);
    if (!theirs.length) {
      tally.noHitboxesInVendored++;
      if (ours.length) missing.push(`${character} ${moveName} [${index}]: the game has ${[...new Set(ours)].join("/")}%, the vendored data has no hitbox`);
      continue;
    }
    if (!ours.length) {
      tally.missingFromVendored++;
      continue;
    }
    tally.compared++;
    const theirSet = [...new Set(theirs)].sort((a, b) => a - b);
    const ourSet = [...new Set(ours)].sort((a, b) => a - b);
    const same = theirSet.length === ourSet.length && theirSet.every((d, i) => d === ourSet[i]);
    if (same) {
      tally.agree++;
      continue;
    }
    tally.differ++;
    if (theirSet.length !== ourSet.length) tally.countMismatch++;
    differences.push({
      character, move: moveName, index,
      name: parsed.names.get(index) ?? "",
      vendored: theirSet, game: ourSet,
    });
  }
}
fs.closeSync(fd);

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`\n${charactersRead} characters read from the disc`);
console.log(`  moves in the vendored data carrying a subaction index: ${tally.moves}`);
console.log(`    with hitboxes on both sides, so comparable: ${tally.compared}`);
console.log(`      the damages agree exactly: ${tally.agree} (${pct(tally.agree, tally.compared)})`);
console.log(`      they differ:               ${tally.differ} (${pct(tally.differ, tally.compared)}), of which ${tally.countMismatch} disagree on how many hitboxes there are`);
console.log(`    vendored has a hitbox, the game's script creates none: ${tally.missingFromVendored}`);
console.log(`    vendored has no hitbox at all: ${tally.noHitboxesInVendored}, of which ${missing.length} do create one in the game`);

if (differences.length) {
  console.log(`\n  where they differ:`);
  for (const d of differences.slice(0, 40)) {
    console.log(`    ${(d.character + " " + d.move).padEnd(34)} vendored ${d.vendored.join("/").padEnd(18)} game ${d.game.join("/")}`);
  }
  if (differences.length > 40) console.log(`    ... and ${differences.length - 40} more`);
}
if (missing.length) {
  console.log(`\n  moves the vendored data has no hitbox for, which the game does:`);
  for (const m of missing.slice(0, 20)) console.log(`    ${m}`);
  if (missing.length > 20) console.log(`    ... and ${missing.length - 20} more`);
}
console.log(`\n  flags nothing in this project models:`);
console.log(`    only_hit_grabbed:        ${flagged.onlyHitGrabbed.length} hitboxes`);
for (const f of flagged.onlyHitGrabbed.slice(0, 8)) console.log(`      ${f}`);
console.log(`    ignore_thrown_fighters:  ${flagged.ignoreThrownFighters.length} hitboxes`);
for (const f of flagged.ignoreThrownFighters.slice(0, 8)) console.log(`      ${f}`);

fs.writeFileSync("hitbox-diff.json", JSON.stringify({ tally, differences, missing, flagged }, null, 2), "utf8");
console.log(`\n  written to hitbox-diff.json`);
