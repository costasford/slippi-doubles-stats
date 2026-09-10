// For each still-open unresolved hit, show every nearby candidate's move
// hit-frame windows against their actual actionStateCounter across the
// last few frames — so a "near miss" (real move, timing just outside the
// window we check) is distinguishable from "no move data at all".
//
// Usage: node scripts/why-not-move-timing.mjs <records.json>

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows } from "../src/framedata.mjs";

const records = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));

const cache = new Map();
function findFile(root, name) {
  if (cache.has(name)) return cache.get(name);
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) {
      cache.set(name, full);
      return full;
    }
  }
  return null;
}

for (const r of records) {
  const full = findFile("D:\\Slippi\\doubles", r.file);
  if (!full) continue;
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const frames = game.getFrames();
  const victimPost = frames[r.frame].players[r.victimIndex].post;
  console.log(`\n${r.file} f${r.frame} victim P${r.victimIndex}(${r.victimChar}) st=${r.victimStateId} dmg=${r.damage}`);
  for (const idx of settings.players.map((p) => p.playerIndex)) {
    if (idx === r.victimIndex) continue;
    const info = characters.getCharacterInfo(charByIdx.get(idx));
    const lines = [];
    for (let k = 0; k <= 4; k++) {
      const post = frames[r.frame - k]?.players[idx]?.post;
      if (!post) continue;
      const windows = getMoveHitFrameWindows(info.name, post.actionStateId);
      const dx = post.positionX - victimPost.positionX;
      const dy = post.positionY - victimPost.positionY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const w = windows.length ? windows.map((x) => `${x.start}-${x.end}/${x.totalFrames}`).join(",") : "no-data";
      lines.push(`      -${k}: st=${post.actionStateId} ctr=${Number(post.actionStateCounter).toFixed(0)} d=${dist.toFixed(1)} windows=[${w}]`);
    }
    console.log(`   P${idx} ${info?.name}`);
    lines.forEach((l) => console.log(l));
  }
}
