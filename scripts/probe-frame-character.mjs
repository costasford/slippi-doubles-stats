// Each player's character as the frame records it, re-asked hit by hit over the replays it
// can change.
//
// The resolver and the stale queue (src/resolveAttacker.mjs, src/staleMoves.mjs) read each
// player's character from the frame instead of once from the settings, and that differs
// only where a Zelda or a Sheik transforms -- the replays scripts/probe-transformations.mjs
// lists in .cache/transformations.json. So every answer it can change is in those replays:
// the resolver's on any frame where somebody is transformed, the stale queue's for the rest
// of the game. scripts/measure.mjs nets the scoreable ones, but scripts/validate-precision.mjs
// lists no hit it leaves open, and nothing at all scores the older replays past 600. This
// asks the resolver every hit of the listed replays, with or without SDS_NO_FRAME_CHARACTER=1,
// blinded and masked the way the harness that owns the replay does it:
//
// - a replay recorded by 3.16.0 or later, as scripts/validate-instance-truth.mjs: glass
//   ticks and self-hits out, the attack-instance record the truth, the victim's lastHitBy
//   and instanceHitBy hidden on the frame (and SDS_DISABLE_METHODS=instance throughout);
// - an older one, as scripts/validate-precision.mjs: a victim in a damage or grab state,
//   lastHitBy the truth where it names somebody, and hidden on the frame; a hit it names
//   nobody for is a broken hit, asked unmasked and not scored.
//
// Run it once with SDS_NO_FRAME_CHARACTER=1 and once without, each to its own --out, and
// --against the first to list every answer that changed.
//
// Run on 3 Oct 2026 while it was an experiment, off and on (.cache/fc-reask-off.json,
// .cache/fc-reask-on.json): 60,322 hits in the 320 replays, 1,085 answers changed, none
// to wrong or open -- 8 wrong and 11 open to right, the rest the same player by another
// method -- and the per-method shifts it finds are exactly the harnesses' (OUTSTANDING.md 8h).
//
// Usage: node scripts/probe-frame-character.mjs --out .cache/fc-reask-on.json
//          [--against .cache/fc-reask-off.json] [--from N] [--limit N]
//          [--replays .cache/transformations.json]
// --from and --limit are walk indices, as everywhere here; --limit an end index.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { calcDamageTaken, isDamaged, isGrabbed, isCommandGrabbed } = await import("@slippi/slippi-js/node");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { isMagnifyingGlassTick } = await import("../src/magnifyingGlass.mjs");
const fc = await import("./lib/frame-cache.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const OUT = opt("--out", null);
const AGAINST = opt("--against", null);
const REPLAYS = opt("--replays", path.join(repo, ".cache", "transformations.json"));
if (!OUT) throw new Error("--out is required");
const INVALID_SENTINEL = 6;

const domain = JSON.parse(fs.readFileSync(REPLAYS, "utf8")).filter((r) => r.index >= FROM && r.index < LIMIT);
const cacheDir = fc.cacheDir(repo);
const answers = [];
let uncached = 0;
for (const rep of domain) {
  const g = fc.read(cacheDir, rep.file);
  if (!g) {
    uncached++;
    continue;
  }
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const ask = (k, v, mask) => {
    const post = F[k].players[v].post;
    const raw = post.lastHitBy;
    const instance = post.instanceHitBy;
    if (mask) {
      post.lastHitBy = INVALID_SENTINEL;
      if (rep.scoreable) post.instanceHitBy = 0;
    }
    try {
      return resolveAttacker(F[k], v, idxs, charByIdx, F, k);
    } finally {
      post.lastHitBy = raw;
      post.instanceHitBy = instance;
    }
  };
  for (const k of Object.keys(F).map(Number).sort((a, b) => a - b)) {
    const f = F[k];
    const prev = F[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      const dmg = calcDamageTaken(post, prevPost);
      const raw = post.lastHitBy;
      let kind;
      let truth;
      if (rep.scoreable) {
        // scripts/validate-instance-truth.mjs, step for step.
        if (!(dmg > 0)) continue;
        if (isMagnifyingGlassTick(post, prevPost, { frames: F, frameNumber: k, playerIndex: v })) continue;
        if (raw === v && idxs.includes(raw)) continue;
        const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
        const flinchless = !isBeingHit(post.actionStateId);
        const hl = post.hitlagRemaining ?? 0;
        const prevHl = prevPost.hitlagRemaining ?? 0;
        const twoBack = F[k - 2]?.players[v]?.post;
        const recorded = post.instanceHitBy !== prevPost.instanceHitBy || (twoBack && prevPost.instanceHitBy !== twoBack.instanceHitBy) || (hl > 0 && !(prevHl > 0 && hl < prevHl)) || (prevHl > 0 && hl === 0);
        if (!recorded && !labelled && !flinchless) continue;
        kind = flinchless ? "flinchless" : labelled ? "labelled" : "broken";
        truth = attackerByInstance(F, k, v, idxs);
        if (truth === null) continue;
      } else {
        // scripts/validate-precision.mjs, step for step.
        if (!dmg) continue;
        const st = post.actionStateId;
        if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
        const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
        kind = labelled ? "labelled" : "broken";
        truth = labelled ? raw : null;
      }
      const guess = ask(k, v, truth !== null);
      answers.push({ file: rep.name, label: rep.label, index: rep.index, scoreable: rep.scoreable, frame: k, victim: v, kind, truth, guess: guess?.index ?? null, method: guess?.method ?? null, dmg: Number(dmg.toFixed(2)) });
    }
  }
}

// A cause with no player behind it (the magnifying glass) is neither right nor open, as both
// harnesses have it; a broken hit has no truth, so it is only answered or not.
const outcome = (a) => (a.guess === null ? (a.method ? "no player" : "open") : a.truth === null ? "answered" : a.guess === a.truth ? "right" : "wrong");
const tally = new Map();
for (const a of answers) {
  const key = `${a.scoreable ? "scoreable" : a.index < 600 ? "replays 1-600" : "older, past 600"} ${a.kind}`;
  const t = tally.get(key) ?? tally.set(key, new Map()).get(key);
  t.set(outcome(a), (t.get(outcome(a)) ?? 0) + 1);
}
console.log(`SDS_NO_FRAME_CHARACTER=${process.env.SDS_NO_FRAME_CHARACTER ?? ""} SDS_EXPERIMENTS=${process.env.SDS_EXPERIMENTS ?? ""}: ${domain.length} replays (${uncached} not cached), ${answers.length} hits asked`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(30)} ${["right", "wrong", "open", "answered", "no player"].filter((o) => t.has(o)).map((o) => `${o} ${t.get(o)}`).join(", ")}`);
fs.writeFileSync(OUT, JSON.stringify(answers));

if (AGAINST) {
  const before = new Map(JSON.parse(fs.readFileSync(AGAINST, "utf8")).map((a) => [`${a.file}|${a.frame}|${a.victim}`, a]));
  const changed = [];
  let missing = 0;
  for (const a of answers) {
    const b = before.get(`${a.file}|${a.frame}|${a.victim}`);
    if (!b) {
      missing++;
      continue;
    }
    if (b.guess !== a.guess || b.method !== a.method) changed.push([b, a]);
  }
  const moves = new Map();
  for (const [b, a] of changed) {
    const key = `${outcome(b)} -> ${outcome(a)}`;
    moves.set(key, (moves.get(key) ?? 0) + 1);
  }
  console.log(`\nagainst ${AGAINST}: ${changed.length} answers changed${missing ? ` (${missing} hits not in it)` : ""}: ${[...moves].map(([k, n]) => `${k} ${n}`).join(", ")}`);
  for (const [b, a] of changed) console.log(`  ${String(a.index).padStart(4)} ${a.label} f${a.frame} victim P${a.victim} ${a.kind} ${a.dmg}: truth ${a.truth === null ? "-" : `P${a.truth}`}; ${b.guess === null ? "open" : `P${b.guess} ${b.method}`} -> ${a.guess === null ? "open" : `P${a.guess} ${a.method}`}`);
}
