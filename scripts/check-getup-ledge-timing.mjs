// Do the getup and ledge attack windows line up with real hits?
//
// Before these windows can be wired into move timing they have to agree with
// the replays in the replays' own units. Move timing compares a player's
// actionStateCounter against a move's hit windows. For every labelled hit
// landed from a getup or ledge attack state, this records the attacker's
// counter on the damage frame and checks it against the windows move timing
// actually uses (getMoveHitFrameWindows) — exactly, and shifted a frame either
// way, so an off-by-one shows up as a pattern rather than as silent misses —
// and checks the damage against the range it uses (getMoveDamageRange), with
// the same staling allowance. Each row names where its windows come from:
// SSBWiki's page for the move, or libmelee's recording where the wiki has
// none.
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
import { getMoveHitFrameWindows, getMoveDamageRange } from "../src/framedata.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const STATE_TO_MOVE = { 187: "floor_attack_back", 195: "floor_attack_front", 257: "edge_attack_fast", 256: "edge_attack_slow" };
// Same staling allowance as move timing in src/resolveAttacker.mjs.
const DAMAGE_FLOOR = 0.25;
const DAMAGE_CEILING = 1.15;
const wiki = JSON.parse(fs.readFileSync(new URL("../src/data/framedata-ssbwiki.json", import.meta.url), "utf8"));
const libmelee = JSON.parse(fs.readFileSync(new URL("../src/data/framedata-libmelee.json", import.meta.url), "utf8"));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const inWindows = (windows, counter) => windows.some((w) => counter >= 0 && counter % w.totalFrames >= w.start && counter % w.totalFrames <= w.end);
const timingSource = (character, move) =>
  wiki.characters[character]?.[move]?.windows?.length ? "SSBWiki" : libmelee.characters[character]?.[move]?.windows?.length ? "libmelee" : "none";
const damageSource = (character, move) =>
  wiki.characters[character]?.[move]?.damage ? "move page" : wiki.movesetTables?.[character]?.damage?.[move]?.min != null ? "moveset table" : "none";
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
      const r = rows.get(key) ?? {
        hits: 0,
        exact: 0,
        early: 0,
        late: 0,
        damageFits: 0,
        counters: new Map(),
        dmgMin: Infinity,
        dmgMax: 0,
        windows: getMoveHitFrameWindows(character, ap.actionStateId),
        range: getMoveDamageRange(character, ap.actionStateId),
        timing: timingSource(character, move),
        damage: damageSource(character, move),
      };
      const counter = ap.actionStateCounter;
      r.hits++;
      r.counters.set(counter, (r.counters.get(counter) || 0) + 1);
      r.dmgMin = Math.min(r.dmgMin, dmg);
      r.dmgMax = Math.max(r.dmgMax, dmg);
      if (r.windows.length) {
        if (inWindows(r.windows, counter)) r.exact++;
        else if (inWindows(r.windows, counter + 1)) r.early++;
        else if (inWindows(r.windows, counter - 1)) r.late++;
      }
      if (r.range && dmg >= r.range.min * DAMAGE_FLOOR && dmg <= r.range.max * DAMAGE_CEILING) r.damageFits++;
      rows.set(key, r);
    }
  }
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(0)}%` : "-");
console.log(
  "character         move                timing    hits  in window  1 early  1 late  counters seen (most common)       windows            damage seen / range (source)        fits",
);
const bySource = new Map();
for (const [key, r] of [...rows.entries()].sort((a, b) => b[1].hits - a[1].hits)) {
  const [character, move] = key.split("|");
  const s = bySource.get(r.timing) ?? { hits: 0, exact: 0, damageChecked: 0, damageFits: 0 };
  s.hits += r.hits;
  s.exact += r.exact;
  if (r.range) {
    s.damageChecked += r.hits;
    s.damageFits += r.damageFits;
  }
  bySource.set(r.timing, s);
  const seen = [...r.counters.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c, n]) => `${c}x${n}`)
    .join(" ");
  const windows = r.windows.map((w) => `${w.start}-${w.end}`).join(",") || "none";
  const range = r.range ? `${r.range.min}-${r.range.max} (${r.damage})` : "none";
  console.log(
    `${character.padEnd(17)} ${move.padEnd(19)} ${r.timing.padEnd(8)} ${String(r.hits).padStart(5)}  ${pct(r.exact, r.hits).padStart(9)}  ${pct(r.early, r.hits).padStart(7)}  ${pct(r.late, r.hits).padStart(6)}  ${seen.padEnd(32)} ${windows.padEnd(18)} ${`${r.dmgMin.toFixed(1)}-${r.dmgMax.toFixed(1)} / ${range}`.padEnd(35)} ${r.range ? pct(r.damageFits, r.hits) : "-"}`,
  );
}
console.log("");
for (const [source, s] of bySource) {
  console.log(
    `windows from ${source.padEnd(8)}: ${s.hits} hits, counter inside the window ${s.exact} (${pct(s.exact, s.hits)}); damage checked ${s.damageChecked}, inside the range ${s.damageFits} (${pct(s.damageFits, s.damageChecked)})`,
  );
}
