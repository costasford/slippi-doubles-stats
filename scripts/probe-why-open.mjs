// Ask each open hit why the freeze rule had no answer.
import fs from "node:fs";
import path from "node:path";
const { SlippiGame } = await import("@slippi/slippi-js/node");
const { resolveAttacker, startTrace, endTrace } = await import("../src/resolveAttacker.mjs");
const arr = JSON.parse(fs.readFileSync("declines.json", "utf8"));
const root = "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".slp") ? [path.join(d, e.name)] : []));
const byName = new Map(walk(root).map((p) => [path.basename(p), p]));
const reasons = new Map();
const examples = new Map();
let n = 0, silent = 0;
for (const e of arr) {
  const full = byName.get(e.file);
  if (!full) continue;
  const game = new SlippiGame(full);
  const frames = game.getFrames();
  const settings = game.getSettings();
  const idxs = settings.players.map((p) => p.playerIndex);
  const charBy = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const post = frames[e.frame]?.players?.[e.victim]?.post;
  if (!post) continue;
  n++;
  const original = post.lastHitBy;
  post.lastHitBy = 6;
  startTrace();
  try { resolveAttacker(frames[e.frame], e.victim, idxs, charBy, frames, e.frame); } finally { post.lastHitBy = original; }
  const log = endTrace();
  if (!log.length) { silent++; continue; }
  for (const r of new Set(log)) {
    reasons.set(r, (reasons.get(r) ?? 0) + 1);
    if (!examples.has(r)) examples.set(r, `${e.file} f${e.frame} (+${e.dmg})`);
  }
}
console.log(`${n} open hits traced\n`);
for (const [r, c] of [...reasons].sort((a, b) => b[1] - a[1])) console.log(`  ${String(c).padStart(4)}  ${r}\n        e.g. ${examples.get(r)}`);
console.log(`\n  the freeze rule said nothing at all on ${silent} (it was never reached, or an earlier rule answered)`);
