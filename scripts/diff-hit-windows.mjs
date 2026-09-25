// The vendored hit windows against the ones the game's own scripts produce.
//
// Every hit window this project has ever used is second-hand: the vendored
// data's, SSBWiki's per-move pages, libmelee's recording. src/framedata.mjs
// carries two tables of hand-checked corrections on top of them, which exist
// only because those windows are wrong often enough to matter -- Samus's
// forward aerial two frames late, Rest's a frame late so move timing could
// never see one, Fox's Firefox with no window at all.
//
// They do not have to be second-hand. A window is the frames between a
// create-hitbox command and the clear that ends it, and both are in the
// subaction script along with the timers that say when each one runs. See
// scripts/extract-hitboxes.mjs and docs/hitbox-data-from-the-disc.md.
//
// Usage: node scripts/diff-hit-windows.mjs <path to a GameCube disc image>

import fs from "node:fs";
import { extractHitboxes } from "./extract-hitboxes.mjs";

const iso = process.argv[2];
if (!iso) {
  console.error("usage: node scripts/diff-hit-windows.mjs <iso>");
  process.exit(1);
}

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

const vendored = JSON.parse(fs.readFileSync("src/data/framedata.json", "utf8"));

/** Every frame a set of windows covers. */
const frameSet = (windows, cap) => {
  const out = new Set();
  for (const { start, end } of windows) {
    const last = end == null ? cap : end;
    for (let f = start; f <= last; f++) out.add(f);
  }
  return out;
};
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const describe = (windows) => windows.map((w) => `${w.start}-${w.end == null ? "end" : w.end}`).join(",") || "none";

const tally = { compared: 0, agree: 0, differ: 0, openEnded: 0, ourNone: 0, theirNone: 0 };
const differences = [];
let charactersRead = 0;

for (const [code, character] of Object.entries(CHARACTERS)) {
  const entry = files.get(`${code}.dat`);
  if (!entry) continue;
  const parsed = extractHitboxes(read(entry.offset, entry.size));
  if (!parsed) continue;
  charactersRead++;
  const moves = vendored[character];
  if (!moves) continue;

  for (const [moveName, move] of Object.entries(moves)) {
    if (typeof move !== "object" || move === null) continue;
    const index = move.subactionIndex;
    if (index == null) continue;
    const theirWindows = (move.hitFrames ?? []).filter((w) => typeof w?.start === "number");
    const hitboxes = parsed.subactions.get(index) ?? [];
    const ourWindows = hitboxes.flatMap((h) => h.windows);
    if (!theirWindows.length && !ourWindows.length) continue;
    if (!theirWindows.length) { tally.theirNone++; continue; }
    if (!ourWindows.length) { tally.ourNone++; continue; }

    // A window still open when the script stops runs to the end of the
    // animation, which the script does not state; the vendored totalFrames is
    // the only thing that does, so it stands in for the cap on both sides.
    const open = ourWindows.some((w) => w.end == null);
    if (open) tally.openEnded++;
    const cap = Math.max(move.totalFrames ?? 0, ...theirWindows.map((w) => w.end ?? 0));
    tally.compared++;
    const ours = frameSet(ourWindows, cap);
    const theirs = frameSet(theirWindows, cap);
    if (sameSet(ours, theirs)) {
      tally.agree++;
      continue;
    }
    tally.differ++;
    differences.push({
      character, move: moveName, index, open,
      vendored: describe(theirWindows), game: describe(ourWindows),
      onlyVendored: [...theirs].filter((f) => !ours.has(f)).length,
      onlyGame: [...ours].filter((f) => !theirs.has(f)).length,
    });
  }
}
fs.closeSync(fd);

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`\n${charactersRead} characters read from the disc`);
console.log(`  moves with a hit window on both sides: ${tally.compared}`);
console.log(`    the frames agree exactly: ${tally.agree} (${pct(tally.agree, tally.compared)})`);
console.log(`    they differ:              ${tally.differ} (${pct(tally.differ, tally.compared)})`);
console.log(`    of the compared, ${tally.openEnded} have a window the script leaves open`);
console.log(`  vendored has a window, the script produces none: ${tally.ourNone}`);
console.log(`  the script produces one, the vendored data has none: ${tally.theirNone}`);

if (differences.length) {
  const byShape = new Map();
  for (const d of differences) {
    const key = d.onlyGame === 0 ? "the game's frames are a subset" : d.onlyVendored === 0 ? "the vendored frames are a subset" : "they overlap partly";
    byShape.set(key, (byShape.get(key) ?? 0) + 1);
  }
  console.log(`\n  shape of the differences:`);
  for (const [k, v] of [...byShape].sort((a, b) => b[1] - a[1])) console.log(`    ${k}: ${v}`);
  console.log(`\n  first 30:`);
  for (const d of differences.slice(0, 30)) {
    console.log(`    ${(d.character + " " + d.move).padEnd(32)} vendored ${d.vendored.padEnd(26)} game ${d.game}${d.open ? "  (open)" : ""}`);
  }
}
fs.writeFileSync("hit-window-diff.json", JSON.stringify({ tally, differences }, null, 2), "utf8");
console.log(`\n  written to hit-window-diff.json`);
