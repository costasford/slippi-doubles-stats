// Do SSBWiki's getup and ledge attack windows line up with real hits?
//
// Before these windows can be wired into move timing they have to agree with
// the replays in the replays' own units. Move timing compares a player's
// actionStateCounter against a move's hit windows, while SSBWiki numbers
// frames from the start of the animation. For every labelled hit landed from
// a getup or ledge attack state, this records the attacker's counter on the
// damage frame and checks it against that move's SSBWiki windows — exactly,
// and shifted a frame either way, so an off-by-one shows up as a pattern
// rather than as silent misses.
//
// The states are confirmed two ways — libmelee's action names, and the move
// the game itself records on real hits: 187 floor attack from the back (lying
// face up), 195 floor attack from the front (face down), 257 fast edge
// attack, 256 slow edge attack.
//
// Usage: node scripts/check-getup-ledge-timing.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const STATE_TO_MOVE = { 187: "floor_attack_back", 195: "floor_attack_front", 257: "edge_attack_fast", 256: "edge_attack_slow" };
const wiki = JSON.parse(fs.readFileSync(new URL("../src/data/framedata-ssbwiki.json", import.meta.url), "utf8"));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const inWindows = (windows, counter) => windows.some((w) => counter >= w.start && counter <= w.end);
const rows = new Map(); // "Character|move" -> tallies

for (const file of walk(root).slice(0, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      const st = po.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const ap = f.players[truth]?.post;
      const move = ap && STATE_TO_MOVE[ap.actionStateId];
      if (!move) continue;
      const character = characters.getCharacterInfo(cbi.get(truth))?.name ?? "?";
      const key = `${character}|${move}`;
      const entry = wiki.characters[character]?.[move];
      const r = rows.get(key) ?? { hits: 0, exact: 0, early: 0, late: 0, counters: new Map(), dmgMin: Infinity, dmgMax: 0, entry };
      const counter = ap.actionStateCounter;
      r.hits++;
      r.counters.set(counter, (r.counters.get(counter) || 0) + 1);
      r.dmgMin = Math.min(r.dmgMin, dmg);
      r.dmgMax = Math.max(r.dmgMax, dmg);
      if (entry) {
        if (inWindows(entry.windows, counter)) r.exact++;
        else if (inWindows(entry.windows, counter + 1)) r.early++;
        else if (inWindows(entry.windows, counter - 1)) r.late++;
      }
      rows.set(key, r);
    }
  }
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%` : "-");
console.log("character         move                 hits  in window  1 frame early  1 frame late  counters seen (most common)       wiki windows       damage seen / wiki");
let covered = 0;
let coveredExact = 0;
const uncovered = new Map();
for (const [key, r] of [...rows.entries()].sort((a, b) => b[1].hits - a[1].hits)) {
  const [character, move] = key.split("|");
  if (!r.entry) {
    uncovered.set(character, (uncovered.get(character) || 0) + r.hits);
    continue;
  }
  covered += r.hits;
  coveredExact += r.exact;
  const seen = [...r.counters.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c, n]) => `${c}x${n}`)
    .join(" ");
  const windows = r.entry.windows.map((w) => `${w.start}-${w.end}`).join(",");
  const wikiDmg = r.entry.damage ? `${r.entry.damage.min}-${r.entry.damage.max}` : "?";
  console.log(
    `${character.padEnd(17)} ${move.padEnd(19)} ${String(r.hits).padStart(5)}  ${pct(r.exact, r.hits).padStart(9)}  ${pct(r.early, r.hits).padStart(13)}  ${pct(r.late, r.hits).padStart(12)}  ${seen.padEnd(32)} ${windows.padEnd(18)} ${r.dmgMin.toFixed(1)}-${r.dmgMax.toFixed(1)} / ${wikiDmg}`,
  );
}
console.log(`\nhits from characters and moves SSBWiki covers: ${covered}, counter inside the wiki's window: ${coveredExact} (${pct(coveredExact, covered)})`);
console.log(`hits from characters or moves SSBWiki doesn't cover: ${[...uncovered.values()].reduce((a, b) => a + b, 0)}`);
for (const [character, n] of [...uncovered.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${character.padEnd(17)} ${n}`);
