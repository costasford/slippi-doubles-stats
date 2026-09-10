// Dry-run evaluation: how many still-open hits would a learned-attack-table
// tier resolve, and how confidently? Prints each case's plausible candidates
// so the tradeoff is visible before any of it is wired into the resolver.
//
// Usage: node scripts/eval-learned-table.mjs <still-open.json> <attack-states.json>

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const records = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const table = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));

const MIN_OBS = 5;
const DMG_LOW = 0.3; // staling can push a hit well under the observed minimum
const DMG_HIGH = 1.15;
const DIST_SLACK = 1.15;

const cache = new Map();
function findFile(root, name) {
  if (cache.has(name)) return cache.get(name);
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const f = findFile(full, name);
      if (f) return f;
    } else if (entry.name === name) {
      cache.set(name, full);
      return full;
    }
  }
  return null;
}

let unique = 0;
let ambiguous = 0;
let none = 0;

for (const r of records) {
  const full = findFile("D:\\Slippi\\doubles", r.file);
  if (!full) continue;
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const frames = game.getFrames();
  const victimPost = frames[r.frame].players[r.victimIndex].post;

  const plausible = [];
  for (const idx of settings.players.map((p) => p.playerIndex)) {
    if (idx === r.victimIndex) continue;
    const post = frames[r.frame]?.players[idx]?.post;
    if (!post) continue;
    const info = characters.getCharacterInfo(charByIdx.get(idx));
    const entry = table[`${info?.name}|${post.actionStateId}`];
    if (!entry || entry.count < MIN_OBS) continue;
    const dx = post.positionX - victimPost.positionX;
    const dy = post.positionY - victimPost.positionY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > entry.distMax * DIST_SLACK) continue;
    if (r.damage < entry.dmgMin * DMG_LOW || r.damage > entry.dmgMax * DMG_HIGH) continue;
    plausible.push(`P${idx}(${info?.name}) st=${post.actionStateId} d=${dist.toFixed(1)} tbl=${entry.dmgMin}-${entry.dmgMax}/${entry.count}obs`);
  }
  const verdict = plausible.length === 1 ? "UNIQUE" : plausible.length ? "AMBIG" : "NONE";
  if (plausible.length === 1) unique++;
  else if (plausible.length) ambiguous++;
  else none++;
  console.log(`${verdict} ${r.file} f${r.frame} ${r.victimChar} dmg=${r.damage} :: ${plausible.join(" | ") || "-"}`);
}

console.log(`\nunique=${unique} ambiguous=${ambiguous} none=${none} of ${records.length}`);
