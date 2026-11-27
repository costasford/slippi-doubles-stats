// Is a "trade" really a trade?
//
// A conversion's openingType is worked out by when it started: two
// conversions beginning on the same frame are called a trade, everything else
// is a counter-attack or a neutral win. In singles two conversions starting
// together can only mean the two players hit each other, which is what a
// trade is. In doubles it can also mean one attack caught both opponents at
// once, or two unrelated hits landing on the same frame in different parts of
// the stage — neither of which is a trade by anyone's reckoning.
//
// This checks each one against what a trade actually requires: that each
// conversion's attacker is the other conversion's victim.
//
// Usage: node scripts/check-openings.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../src/replayFlags.mjs";

// The stats as the page and the CLI compute them, the post-frame flags and a rollback's final item copies passed
// (cli.mjs, web/src/worker.ts), since 27 Nov 2026; --bare calls computeDoublesStats(game) alone, as every run of this
// check did before that day.
const BARE = process.argv.includes("--bare");
const shipped = (file) => (BARE ? {} : { flags: readStateFlags(file), itemCopies: readItemCopies(file) });

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

let games = 0;
let trades = 0;
let reciprocal = 0;
let sameAttacker = 0;
let unrelated = 0;
let byOpening = new Map();
const samples = [];
for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  games++;
  const nameOf = (i) => characters.getCharacterInfo(settings.players.find((x) => x.playerIndex === i)?.characterId)?.name;
  for (const c of stats.conversions) byOpening.set(c.openingType, (byOpening.get(c.openingType) ?? 0) + 1);
  const byStart = new Map();
  for (const c of stats.conversions.filter((x) => x.openingType === "trade")) {
    if (!byStart.has(c.startFrame)) byStart.set(c.startFrame, []);
    byStart.get(c.startFrame).push(c);
  }
  for (const [startFrame, group] of byStart) {
    trades += group.length;
    if (group.length !== 2) continue;
    const [a, b] = group;
    const aBy = a.lastHitBy;
    const bBy = b.lastHitBy;
    if (aBy === b.playerIndex && bBy === a.playerIndex) reciprocal += 2;
    else if (aBy != null && aBy === bBy) {
      sameAttacker += 2;
      if (samples.length < 8) samples.push(`${path.basename(file)} f${startFrame}: ${nameOf(aBy)} hit both ${nameOf(a.playerIndex)} and ${nameOf(b.playerIndex)} — called a trade`);
    } else {
      unrelated += 2;
      if (samples.length < 8) samples.push(`${path.basename(file)} f${startFrame}: ${nameOf(a.playerIndex)} hit by ${nameOf(aBy)}, ${nameOf(b.playerIndex)} hit by ${nameOf(bBy)} — called a trade`);
    }
  }
}
console.log(`${games} games`);
console.log(`  openings: ${[...byOpening].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
console.log(`  conversions called a trade: ${trades}`);
console.log(`    really a trade (each hit the other): ${reciprocal}`);
console.log(`    one attack that caught both: ${sameAttacker}`);
console.log(`    unrelated hits on the same frame: ${unrelated}`);
for (const s of samples) console.log(`    ${s}`);
