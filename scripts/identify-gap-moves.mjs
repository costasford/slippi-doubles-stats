// Put a name to every action state that move-timing is currently blind to.
//
// When a hit lands, the game records a standardised move id in the
// attacker's lastAttackLanded (Neutral B, Up B, Forward Throw, ...). So
// for each (character, action state) that shows up as a real attacker
// without usable frame data, take the move id it carries and read off what
// move it is. That turns "Fox|360 is unexplained" into "Fox|360 is Up B",
// which is what you need to go look up real frame data for it.
//
// Usage: node scripts/identify-gap-moves.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, moves, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows } from "../src/framedata.mjs";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 40;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

// "Char|state" -> { hits, moveIds: Map, dmgMin, dmgMax }
const gaps = new Map();

for (const file of walk(root).slice(0, LIMIT)) {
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
      const dmg = calcDamageTaken(post, prevPost);
      if (!dmg) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = post.lastHitBy;
      if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) continue;
      const ap = f.players[truth]?.post;
      if (!ap) continue;
      const info = characters.getCharacterInfo(charByIdx.get(truth));
      if (!info) continue;
      if (getMoveHitFrameWindows(info.name, ap.actionStateId).length) continue; // already covered

      const key = `${info.name}|${ap.actionStateId}`;
      let e = gaps.get(key);
      if (!e) {
        e = { hits: 0, moveIds: new Map(), dmgMin: Infinity, dmgMax: 0 };
        gaps.set(key, e);
      }
      e.hits++;
      e.moveIds.set(ap.lastAttackLanded, (e.moveIds.get(ap.lastAttackLanded) || 0) + 1);
      e.dmgMin = Math.min(e.dmgMin, dmg);
      e.dmgMax = Math.max(e.dmgMax, dmg);
    }
  }
}

console.log("hits  character      state          most-likely move            damage seen");
for (const [key, e] of [...gaps.entries()].sort((a, b) => b[1].hits - a[1].hits).slice(0, 28)) {
  const [charName, st] = key.split("|");
  const [topId, topCount] = [...e.moveIds.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  const name = topId === null || topId === undefined ? "?" : moves.getMoveName(topId);
  const share = e.hits ? Math.round((topCount / e.hits) * 100) : 0;
  console.log(
    `${String(e.hits).padStart(4)}  ${charName.padEnd(13)} ${String(st).padEnd(5)} 0x${Number(st).toString(16).padEnd(5)} ${String(name).padEnd(26)} ${e.dmgMin.toFixed(1)}-${e.dmgMax.toFixed(1)} (${share}% agree)`,
  );
}
