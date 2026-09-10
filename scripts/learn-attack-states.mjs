// Learn which (character, action state) pairs actually deal damage, using
// the game's own attribution as ground truth: every frame where a victim
// takes damage AND their raw lastHitBy points at a real other player is a
// labelled example of "this attacker, in this state, just landed a hit".
// Aggregated over real replays this yields a data-driven attack table —
// damage seen, and how far the victim was — with no hand-coded move list.
//
// Usage: node scripts/learn-attack-states.mjs <folder> [--limit N] [--out f.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 200;
const outArg = process.argv.indexOf("--out");
const OUT = outArg !== -1 ? process.argv[outArg + 1] : "attack-states.json";

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const table = new Map(); // "Char|state" -> {count, dmgMin, dmgMax, distMax, dmgs:Set}

for (const file of walk(root).slice(0, LIMIT)) {
  let game, settings, frames;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  for (const k of keys) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      const dmg = calcDamageTaken(post, prevPost);
      if (!dmg) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const attacker = post.lastHitBy;
      // only trust the game's own attribution when it names a real, other player
      if (attacker === null || attacker === undefined || !idxs.includes(attacker) || attacker === v) continue;
      const ap = f.players[attacker]?.post;
      if (!ap) continue;
      const info = characters.getCharacterInfo(charByIdx.get(attacker));
      const key = `${info?.name}|${ap.actionStateId}`;
      const dx = ap.positionX - post.positionX;
      const dy = ap.positionY - post.positionY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      let e = table.get(key);
      if (!e) {
        e = { count: 0, dmgMin: Infinity, dmgMax: 0, distMax: 0, distP90: [] };
        table.set(key, e);
      }
      e.count++;
      e.dmgMin = Math.min(e.dmgMin, dmg);
      e.dmgMax = Math.max(e.dmgMax, dmg);
      e.distMax = Math.max(e.distMax, dist);
      if (e.distP90.length < 500) e.distP90.push(dist);
    }
  }
}

const out = {};
for (const [key, e] of table) {
  const sorted = e.distP90.sort((a, b) => a - b);
  out[key] = {
    count: e.count,
    dmgMin: Number(e.dmgMin.toFixed(2)),
    dmgMax: Number(e.dmgMax.toFixed(2)),
    distP90: Number((sorted[Math.floor(sorted.length * 0.9)] ?? e.distMax).toFixed(1)),
    distMax: Number(e.distMax.toFixed(1)),
  };
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2), "utf8");
console.log(`learned ${Object.keys(out).length} (character, state) attack pairs -> ${OUT}`);
