// Where, inside a move, do its real hits actually land?
//
// Every hit window disagreement between the game's own scripts and the
// transcriptions this project has used comes down to one question: on which
// frames of the animation does the move connect. The replays answer it. On a
// frame where a hit is recorded, the attacker's own action state counter says
// where in the move they were, and the game's lastHitBy says it was them.
//
// Takes a list of character/state pairs and reports, for each, how many hits
// landed at each counter -- which is directly comparable with the windows in
// src/data/framedata-disc.json and with getMoveHitFrameWindows.
//
// Usage: node scripts/probe-hit-counters.mjs <folder> <spec.json> [--from N] [--limit N]
//   where spec.json is [{"character": "Fox", "state": 360, "note": "Shine"}, ...]

import fs from "node:fs";
import path from "node:path";
const { SlippiGame, characters: chars } = await import("@slippi/slippi-js/node");

const [root, specPath] = process.argv.slice(2);
if (!root || !specPath) {
  console.error("usage: node scripts/probe-hit-counters.mjs <folder> <spec.json> [--from N] [--limit N]");
  process.exit(1);
}
const opt = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? fallback : Number(process.argv[i + 1]);
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const spec = JSON.parse(fs.readFileSync(specPath, "utf8"));
const wanted = new Map(spec.map((s) => [`${s.character}|${s.state}`, s]));

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".slp") ? [path.join(dir, e.name)] : []));

const counts = new Map();
let games = 0;
for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, frames, settings;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    frames = game.getFrames();
  } catch {
    continue;
  }
  if (!settings?.players?.length) continue;
  games++;
  const name = new Map(settings.players.map((p) => [p.playerIndex, chars.getCharacterName(p.characterId)]));
  const keys = Object.keys(frames);
  for (let i = 1; i < keys.length; i++) {
    const frame = frames[keys[i]];
    const before = frames[keys[i - 1]];
    if (!frame?.players || !before?.players) continue;
    for (const victim of Object.keys(frame.players)) {
      const post = frame.players[victim]?.post;
      const was = before.players[victim]?.post;
      if (!post || !was || !(post.percent > was.percent)) continue;
      // The game's own answer. A blank slot, or the victim's own, is no use here.
      const attacker = post.lastHitBy;
      if (attacker == null || attacker > 3 || attacker === Number(victim)) continue;
      const ap = frame.players[attacker]?.post;
      if (!ap) continue;
      const key = `${name.get(attacker)}|${ap.actionStateId}`;
      if (!wanted.has(key)) continue;
      if (!counts.has(key)) counts.set(key, new Map());
      const bucket = counts.get(key);
      const counter = Math.round(ap.actionStateCounter);
      const damage = Number((post.percent - was.percent).toFixed(2));
      const at = `${counter}`;
      if (!bucket.has(at)) bucket.set(at, { hits: 0, damages: new Map() });
      const row = bucket.get(at);
      row.hits++;
      row.damages.set(damage, (row.damages.get(damage) ?? 0) + 1);
    }
  }
}

console.log(`${games} games\n`);
for (const entry of spec) {
  const key = `${entry.character}|${entry.state}`;
  const bucket = counts.get(key);
  const total = bucket ? [...bucket.values()].reduce((s, r) => s + r.hits, 0) : 0;
  console.log(`${entry.character} state ${entry.state}${entry.note ? ` (${entry.note})` : ""}: ${total} hits`);
  if (!bucket) {
    console.log("   none observed\n");
    continue;
  }
  const rows = [...bucket.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  for (const [counter, row] of rows) {
    const top = [...row.damages].sort((a, b) => b[1] - a[1]).slice(0, 4);
    console.log(`   counter ${String(counter).padStart(3)}: ${String(row.hits).padStart(4)} hits   ${top.map(([d, n]) => `${d}x${n}`).join(" ")}`);
  }
  console.log("");
}
