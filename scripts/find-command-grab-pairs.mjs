// Learn, from real replays, which captor action-state pairs with which
// command-grab victim state. When a player first enters the command-grab
// victim range, whoever is holding them is physically adjacent — so
// record the nearest other player's character + action state. Aggregated
// over many games, the real pairings stand out from noise.
//
// Usage: node scripts/find-command-grab-pairs.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 60;

const CG1 = [0x10a, 0x130]; // COMMAND_GRAB_RANGE1_START..END (266..304)
const CG2 = [0x147, 0x152]; // COMMAND_GRAB_RANGE2_START..END (327..338)
const BARREL_WAIT = 0x125;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const isCommandGrabbed = (s) => (inRange(s, CG1) || inRange(s, CG2)) && s !== BARREL_WAIT;

const pairs = new Map(); // `victimState` -> Map(`captorChar st=X` -> count)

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
      // only the moment they first enter a command-grabbed state
      if (!isCommandGrabbed(post.actionStateId) || isCommandGrabbed(prevPost.actionStateId)) continue;
      let best = null;
      for (const o of idxs) {
        if (o === v) continue;
        const op = f.players[o]?.post;
        if (!op) continue;
        const dx = op.positionX - post.positionX;
        const dy = op.positionY - post.positionY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (!best || d < best.d) best = { o, d, st: op.actionStateId };
      }
      if (!best || best.d > 20) continue; // must be plausibly holding them
      const info = characters.getCharacterInfo(charByIdx.get(best.o));
      const key = String(post.actionStateId);
      if (!pairs.has(key)) pairs.set(key, new Map());
      const inner = pairs.get(key);
      const label = `${info?.name} st=${best.st}`;
      inner.set(label, (inner.get(label) || 0) + 1);
    }
  }
}

for (const [victimState, inner] of [...pairs.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
  const top = [...inner.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  console.log(`victim st=${victimState} (0x${Number(victimState).toString(16)}): ${top.map(([l, c]) => `${l} x${c}`).join(" | ")}`);
}
