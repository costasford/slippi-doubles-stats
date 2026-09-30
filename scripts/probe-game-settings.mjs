// Does any replay change how much damage a hit deals, through the game's own settings?
//
// Melee scales a hit by a game-wide damage ratio and by each player's offense and defense
// ratios (ftColl_8007A06C hands Player_GetAttackRatio and Player_GetDefenseRatio to the
// knockback), and every replay records all of them in its game-start block. So this reads
// that block alone -- getSettings, never the frames -- and reports every value it finds.
// Over all 5,362 replays: damage ratio 1, and offense ratio, defense ratio and model scale
// 1 on every one of 21,448 player slots, so nothing in this collection is scaled that way.
//
// Prints value counts and file basenames (timestamps) only: no names, no connect codes.
//
// Usage: node scripts/probe-game-settings.mjs <folder> [--files a.slp,b.slp]
import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const only = (() => {
  const i = process.argv.indexOf("--files");
  return i === -1 ? null : new Set(process.argv[i + 1].split(","));
})();
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

const files = walk(root).filter((f) => !only || only.has(path.basename(f)));
const tally = {};
const count = (field, value) => {
  const row = (tally[field] ??= {});
  const key = value === undefined ? "undefined" : String(value);
  row[key] = (row[key] ?? 0) + 1;
};
const unusual = [];
const t0 = Date.now();
let read = 0;
for (const file of files) {
  let s;
  try {
    s = new SlippiGame(file).getSettings();
  } catch {
    count("unreadable", true);
    continue;
  }
  if (!s) continue;
  read++;
  const ratio = s.gameInfoBlock?.damageRatio;
  count("gameInfoBlock.damageRatio", ratio);
  count("friendlyFireEnabled", s.friendlyFireEnabled);
  count("isTeams", s.isTeams);
  const odd = [];
  if (ratio !== undefined && ratio !== 1) odd.push(`damageRatio=${ratio}`);
  for (const p of s.players ?? []) {
    count("player.offenseRatio", p.offenseRatio);
    count("player.defenseRatio", p.defenseRatio);
    count("player.handicap", p.handicap);
    count("player.modelScale", p.modelScale);
    if (p.offenseRatio !== undefined && p.offenseRatio !== 1) odd.push(`p${p.playerIndex} offense=${p.offenseRatio}`);
    if (p.defenseRatio !== undefined && p.defenseRatio !== 1) odd.push(`p${p.playerIndex} defense=${p.defenseRatio}`);
  }
  if (odd.length) unusual.push(`${path.basename(file)}  ${odd.join("  ")}`);
}
console.log(`${read} of ${files.length} replays read in ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
for (const [field, row] of Object.entries(tally)) {
  const parts = Object.entries(row).sort((a, b) => b[1] - a[1]).map(([v, n]) => `${v}: ${n}`);
  console.log(`${field.padEnd(26)} ${parts.join(" | ")}`);
}
console.log(`\nreplays with a damage, offense or defense ratio other than 1: ${unusual.length}`);
for (const line of unusual.slice(0, 40)) console.log("  " + line);
