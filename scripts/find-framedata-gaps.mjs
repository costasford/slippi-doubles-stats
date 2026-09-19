// Rank the missing move data by how much it actually costs us.
//
// Using the game's own attribution as truth, look at the attacker's action
// state around each labelled hit and ask whether the vendored framedata
// has any hit-frame window for it. The (character, state) pairs that come
// up empty most often are exactly the moves worth sourcing real frame data
// for — they're the ones move-timing is currently blind to.
//
// Usage: node scripts/find-framedata-gaps.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows } from "../src/framedata.mjs";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 40;
const fromArg = process.argv.indexOf("--from");
const FROM = fromArg !== -1 ? Number(process.argv[fromArg + 1]) : 0;
const LOOKBACK = 4;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const missing = new Map();
const covered = new Map();

for (const file of walk(root).slice(FROM, LIMIT)) {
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
      if (!calcDamageTaken(post, prevPost)) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = post.lastHitBy;
      if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) continue;

      const info = characters.getCharacterInfo(charByIdx.get(truth));
      if (!info) continue;
      // Did any frame in the lookback window have usable hit-frame data?
      let hit = null;
      let anyData = false;
      for (let j = 0; j <= LOOKBACK; j++) {
        const ap = frames[k - j]?.players[truth]?.post;
        if (!ap) continue;
        if (hit === null) hit = ap.actionStateId;
        if (getMoveHitFrameWindows(info.name, ap.actionStateId).length) {
          anyData = true;
          break;
        }
      }
      const key = `${info.name}|${hit}`;
      const bucket = anyData ? covered : missing;
      bucket.set(key, (bucket.get(key) || 0) + 1);
    }
  }
}

const totalMissing = [...missing.values()].reduce((a, b) => a + b, 0);
const totalCovered = [...covered.values()].reduce((a, b) => a + b, 0);
console.log(`labelled hits whose attacker had usable frame data: ${totalCovered}`);
console.log(`labelled hits with NO frame data for the attacker's move: ${totalMissing}\n`);
console.log("top gaps (character | attacker state at hit) :");
[...missing.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 30)
  .forEach(([k, c]) => console.log(`  ${String(c).padStart(5)}  ${k} (0x${Number(k.split("|")[1]).toString(16)})`));
