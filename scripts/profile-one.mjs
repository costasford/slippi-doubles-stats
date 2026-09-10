import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const files = walk("D:\\Slippi\\doubles").slice(0, 8);
for (const f of files) {
  const size = fs.statSync(f).size;
  const t0 = Date.now();
  const game = new SlippiGame(f);
  const settings = game.getSettings();
  const t1 = Date.now();
  let frames;
  if (settings && settings.players) frames = game.getFrames();
  const t2 = Date.now();
  let stats;
  if (settings && settings.players) stats = computeDoublesStats(game);
  const t3 = Date.now();
  console.log(
    `${(size / 1e6).toFixed(2)}MB  getSettings=${t1 - t0}ms  getFrames=${t2 - t1}ms  computeDoublesStats=${t3 - t2}ms  ${path.basename(f)}`,
  );
}
