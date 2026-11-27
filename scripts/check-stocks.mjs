// Does the stocks block match the game's own record of who died, when, and at
// what percent?
//
// Nothing about stocks is reconstructed — the replay says outright what action
// state each port is in and how many stocks it has left on every frame it is
// present for, so every stock the tool reports can be checked against the game
// rather than against a plausible story.
//
// A death is a port entering a dying action state (0x0..0xa). That is not the
// same event as its stocksRemaining falling: in teams a player out of stocks
// can be given one by their partner, and it is the partner's count that falls,
// while nobody dies. So the two are counted separately here, and their
// difference is the stock sharing in the game.
//
// Four things are compared per game:
//
//   closed stocks   — one per death
//   open stocks     — one per port not dying on its last frame
//   the count field — the stock number the game had at the start of it
//   endPercent      — the percent the game had them at a frame before dying
//
// The fields are only compared for players who shared no stocks, because a
// shared stock makes the count fall with no death to line it up against.
//
// Usage: node scripts/check-stocks.mjs <folder> [--from N] [--limit N] [--verbose]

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
const VERBOSE = process.argv.includes("--verbose");
const isDying = (state) => state >= 0x0 && state <= 0xa;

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
let recordDeaths = 0;
let toolDeaths = 0;
let recordOpen = 0;
let toolOpen = 0;
let sharedPlayers = 0;
let sharedGames = 0;
const wrong = { count: 0, endPercent: 0, endFrame: 0, deathAnimation: 0 };
const checked = { count: 0, endPercent: 0, endFrame: 0, deathAnimation: 0 };
const gamesWrong = new Set();
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  if (!stats) continue;
  games++;
  const name = path.basename(file);
  const charOf = (i) => characters.getCharacterInfo(settings.players.find((p) => p.playerIndex === i)?.characterId)?.name ?? `P${i}`;
  const note = (text) => {
    gamesWrong.add(name);
    if (samples.length < 25) samples.push(text);
  };

  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  const byPlayer = new Map(settings.players.map((p) => [p.playerIndex, []]));
  for (const stock of stats.stocks) byPlayer.get(stock.playerIndex)?.push(stock);
  let shared = false;

  for (const p of settings.players) {
    const i = p.playerIndex;
    // The game's own record, read straight off the frames.
    const deaths = [];
    let falls = 0;
    let prevStocks = null;
    let prevState = null;
    let prevPercent = 0;
    let lastState = null;
    for (const frameNum of keys) {
      const post = frames[frameNum]?.players?.[i]?.post;
      if (!post) continue;
      if (prevStocks != null && post.stocksRemaining < prevStocks) falls++;
      if (prevState != null && !isDying(prevState) && isDying(post.actionStateId)) {
        deaths.push({ frame: frameNum, count: prevStocks, endPercent: prevPercent, deathAnimation: post.actionStateId });
      }
      prevStocks = post.stocksRemaining;
      prevState = post.actionStateId;
      prevPercent = post.percent ?? 0;
      lastState = post.actionStateId;
    }
    const sharesHere = falls !== deaths.length;
    if (sharesHere) {
      shared = true;
      sharedPlayers++;
    }

    const got = byPlayer.get(i) ?? [];
    const closed = got.filter((s) => s.endFrame != null);
    const open = got.filter((s) => s.endFrame == null);
    recordDeaths += deaths.length;
    toolDeaths += closed.length;
    if (lastState != null && !isDying(lastState)) recordOpen++;
    toolOpen += open.length;

    if (closed.length !== deaths.length) {
      note(`${name} ${charOf(i)}: record ${deaths.length} deaths, tool ${closed.length}${sharesHere ? ` (${falls} stock falls — shared)` : ""}`);
      continue;
    }
    if (sharesHere) continue; // no way to line the fields up
    for (let n = 0; n < deaths.length; n++) {
      const w = deaths[n];
      const g = closed[n];
      checked.count++;
      if (g.count !== w.count) {
        wrong.count++;
        note(`${name} ${charOf(i)} stock ${n}: count record ${w.count}, tool ${g.count}`);
      }
      checked.deathAnimation++;
      if (g.deathAnimation !== w.deathAnimation) {
        wrong.deathAnimation++;
        note(`${name} ${charOf(i)} stock ${n}: deathAnimation record ${w.deathAnimation}, tool ${g.deathAnimation}`);
      }
      checked.endFrame++;
      if (g.endFrame !== w.frame) {
        wrong.endFrame++;
        note(`${name} ${charOf(i)} stock ${n}: death on frame ${w.frame}, tool closed it on ${g.endFrame}`);
      }
      checked.endPercent++;
      if (Math.abs((g.endPercent ?? 0) - w.endPercent) > 0.01) {
        wrong.endPercent++;
        note(`${name} ${charOf(i)} stock ${n}: endPercent record ${w.endPercent.toFixed(2)}, tool ${(g.endPercent ?? 0).toFixed(2)}`);
      }
    }
  }
  if (shared) sharedGames++;
  if (VERBOSE) console.log(`${name}: ${stats.stocks.filter((s) => s.endFrame != null).length} deaths${shared ? " (stocks shared)" : ""}`);
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games`);
console.log(`  deaths: the game ${recordDeaths}, the tool ${toolDeaths} (${pct(toolDeaths, recordDeaths)})`);
console.log(`  stocks still open at the end: the game ${recordOpen}, the tool ${toolOpen} (${pct(toolOpen, recordOpen)})`);
for (const field of ["count", "endFrame", "endPercent", "deathAnimation"]) {
  console.log(`  ${field}: ${checked[field] - wrong[field]}/${checked[field]} agree${wrong[field] ? ` — ${wrong[field]} differ` : ""}`);
}
console.log(`  players who were given or gave a stock: ${sharedPlayers}, in ${sharedGames} games`);
console.log(`  games with any disagreement: ${gamesWrong.size}/${games}`);
if (samples.length) {
  console.log("");
  for (const s of samples) console.log(`    ${s}`);
}
