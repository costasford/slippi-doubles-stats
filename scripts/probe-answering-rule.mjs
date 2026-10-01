// Which rule answers each hit two harness arms disagree on?
//
// The harness's per-hit files say which rule answered a hit only where the answer was
// wrong. A hit one arm leaves open and another gets right appears in no error list at all,
// so before changing a rule's damage check there was no way to say which rule had been
// answering the hits the change would cost. This re-runs the resolver on those frames
// alone, blinded exactly as validate-instance-truth.mjs blinds it -- the "instance" method
// off, lastHitBy and instanceHitBy hidden on the hit's own frame -- and prints the answer
// and the rule that gave it. Whatever SDS_* switches are set apply, so running it twice
// with different ones shows a hit changing hands.
//
// Reads the frame cache only. Names a replay by Slippi's timestamp, or by a hash where the
// file was renamed -- some were, to the players' tags (scripts/lib/replay-label.mjs).
// Never prints names or codes.
//
// Usage: node scripts/probe-answering-rule.mjs <arm A> <arm B> [folder]
//   arms are names under .cache; lists the labelled hits open in A and not in B, and the
//   hits wrong in A and not in B, e.g.
//   SDS_MOVE_DAMAGE_CEILING=1.15 node scripts/probe-answering-rule.mjs full-charge-105 full-charge
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const here = path.dirname(fileURLToPath(import.meta.url));
const fc = await import("./lib/frame-cache.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");

const [armA, armB, root = "D:/Slippi/doubles"] = process.argv.slice(2);
if (!armA || !armB) {
  console.error("usage: node scripts/probe-answering-rule.mjs <arm A> <arm B> [folder]   (arms are names under .cache)");
  process.exit(2);
}
const load = (arm, file) => {
  const f = path.join(here, "..", ".cache", arm, file);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
};
const key = (e) => `${e.file}|${e.frame}|${e.victim}`;
const minus = (a, b) => {
  const s = new Set(b.map(key));
  return a.filter((e) => !s.has(key(e)));
};
const open = minus(load(armA, "instance-open-labelled.json"), load(armB, "instance-open-labelled.json")).map((e) => ({ ...e, kind: "open" }));
const wrong = minus(load(armA, "instance-errors.json"), load(armB, "instance-errors.json")).map((e) => ({ ...e, kind: "wrong" }));

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const fullPath = new Map(walk(root).map((f) => [path.basename(f), f]));
const dir = fc.cacheDir(path.join(here, ".."));

console.log(`SDS_EXPERIMENTS=${process.env.SDS_EXPERIMENTS ?? ""} SDS_MOVE_DAMAGE_CEILING=${process.env.SDS_MOVE_DAMAGE_CEILING ?? "default"}`);
console.log(`${open.length} labelled hits open in ${armA} and not in ${armB}; ${wrong.length} wrong in ${armA} and not in ${armB}`);
for (const hit of [...open, ...wrong]) {
  const game = fc.read(dir, fullPath.get(hit.file));
  if (!game) {
    console.log(`  ${replayLabel(hit.file)} f${hit.frame}: not in the frame cache`);
    continue;
  }
  const { settings, frames } = game;
  const idxs = settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const post = frames[hit.frame].players[hit.victim].post;
  const truth = attackerByInstance(frames, hit.frame, hit.victim, idxs);
  const saved = [post.lastHitBy, post.instanceHitBy];
  post.lastHitBy = 6;
  post.instanceHitBy = 0;
  let guess;
  try {
    guess = resolveAttacker(frames[hit.frame], hit.victim, idxs, charByIdx, frames, hit.frame);
  } finally {
    [post.lastHitBy, post.instanceHitBy] = saved;
  }
  const dmg = post.percent - frames[hit.frame - 1].players[hit.victim].post.percent;
  const answer = guess ? `P${guess.index} by ${guess.method}` : "no answer";
  const verdict = !guess ? "open" : guess.index === truth ? "right" : "WRONG";
  console.log(`  [${hit.kind} in ${armA}] ${replayLabel(hit.file)} f${hit.frame} P${hit.victim} dmg ${dmg.toFixed(2)} truth P${truth}: ${answer} -> ${verdict}`);
}
