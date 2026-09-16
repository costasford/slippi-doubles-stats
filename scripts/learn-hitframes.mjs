// Measure real hit frames for moves the vendored framedata doesn't cover.
//
// SSBWiki's Melee move pages list frame data relative to a move's own start,
// which doesn't necessarily line up with the actionStateCounter this resolver
// actually compares against. So instead of transcribing it, measure the thing we
// need directly: every labelled hit (one the game itself attributes) tells
// us an attacker's character, action state, and exactly what their counter
// read when the damage landed. Aggregated, that IS the hit-frame table,
// in the same units the resolver uses, with no transcription step to get
// wrong.
//
// Train on a different slice of replays than you evaluate on, so the
// precision harness stays an honest holdout.
//
// Usage: node scripts/learn-hitframes.mjs <folder> [--skip N] [--limit N] [--out f.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows } from "../src/framedata.mjs";

const root = process.argv[2];
const num = (flag, dflt) => {
  const i = process.argv.indexOf(flag);
  return i !== -1 ? Number(process.argv[i + 1]) : dflt;
};
const SKIP = num("--skip", 0);
const LIMIT = num("--limit", 200);
const outIdx = process.argv.indexOf("--out");
const OUT = outIdx !== -1 ? process.argv[outIdx + 1] : "src/data/learned-hitframes.json";

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const raw = new Map(); // "Char|state" -> Map(counter -> count)
const dmg = new Map(); // "Char|state" -> {min,max}

for (const file of walk(root).slice(SKIP, SKIP + LIMIT)) {
  let game, settings, frames;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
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
      const d = calcDamageTaken(post, prevPost);
      if (!d) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = post.lastHitBy;
      if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) continue;
      const ap = f.players[truth]?.post;
      if (!ap) continue;
      const info = characters.getCharacterInfo(charByIdx.get(truth));
      if (!info) continue;
      // Only learn moves the real framedata can't already explain.
      if (getMoveHitFrameWindows(info.name, ap.actionStateId).length) continue;

      const key = `${info.name}|${ap.actionStateId}`;
      const counter = Math.round(ap.actionStateCounter);
      if (!raw.has(key)) raw.set(key, new Map());
      const inner = raw.get(key);
      inner.set(counter, (inner.get(counter) || 0) + 1);
      const dr = dmg.get(key) ?? { min: Infinity, max: 0 };
      dr.min = Math.min(dr.min, d);
      dr.max = Math.max(dr.max, d);
      dmg.set(key, dr);
    }
  }
}

// Keep only well-supported counters: enough observations overall, and each
// counter seen enough times to be a real hit frame rather than noise.
const MIN_TOTAL = 8;
const MIN_SHARE = 0.03;
const out = {};
let kept = 0;
for (const [key, inner] of raw) {
  const total = [...inner.values()].reduce((a, b) => a + b, 0);
  if (total < MIN_TOTAL) continue;
  const counters = [...inner.entries()]
    .filter(([, c]) => c / total >= MIN_SHARE)
    .map(([f]) => f)
    .sort((a, b) => a - b);
  if (!counters.length) continue;
  const dr = dmg.get(key);
  out[key] = { counters, observations: total, dmgMin: Number(dr.min.toFixed(2)), dmgMax: Number(dr.max.toFixed(2)) };
  kept++;
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 2), "utf8");
console.log(`learned hit frames for ${kept} (character, state) pairs -> ${OUT}`);
