// The projectile-damage experiment, re-asked hit by hit over the hits it can change.
//
// projectile-damage (src/resolveAttacker.mjs) changes what a projectile that changed hands
// deals -- in exact damage and in the item rule's cap -- and what a Fox Blaster laser deals
// from its sixteenth frame (OUTSTANDING.md 2e, "Reflected projectiles"). Both rules read a
// projectile only near the victim, so every answer it can change is on a frame where, the
// frame before, such a projectile sat within 60 units of the victim (EXACT_VANISHED_ITEM_RADIUS,
// the furthest either rule looks). This asks the resolver every such hit, with or without
// SDS_NO_PROJECTILE_DAMAGE=1, blinded and masked the way the harness that owns the replay does
// it, as scripts/probe-frame-character.mjs does: a replay recorded by 3.16.0 or later as
// scripts/validate-instance-truth.mjs, an older one as scripts/validate-precision.mjs.
//
// Run it once with the switch off and once with it on, each to its own --out, and --against
// the first to list every answer that changed. The domain depends on the replays' items and
// not on the switch, so the second run can be held to the replays the first one found hits
// in (--replays, the first run's --out): the same hits, for a ninth of the reading.
//
// Run on 4 Oct 2026 while it was an experiment (.cache/pd-reask-off.json, -on.json): 1,046
// hits in 597 replays, 453 answers changed, every one to the same player or from open to
// right -- 3 over the scoreable replays, 8 over the older ones past 600 -- and the per-method
// shifts it finds are exactly the harnesses'.
//
// Usage: node scripts/probe-projectile-reask.mjs [folder] --out file.json [--against file.json]
//          [--replays file.json] [--from N] [--limit N]
// --limit is an end index, as everywhere here.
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
const VALUED = ["--from", "--limit", "--out", "--against", "--replays"];
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const OUT = opt("--out", null);
const AGAINST = opt("--against", null);
const ROOT = args.find((a, i) => !a.startsWith("--") && !VALUED.includes(args[i - 1])) ?? "D:/Slippi/doubles";
if (!OUT) throw new Error("--out is required");
const INVALID_SENTINEL = 6;
const REACH = 60;
const FOX_LASER = 54;
const LATE_AGE = 16;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};

const answers = [];
const files = walk(ROOT).slice(FROM, LIMIT);
const REPLAYS = opt("--replays", null);
const only = REPLAYS ? new Set(JSON.parse(fs.readFileSync(REPLAYS, "utf8")).map((a) => a.index)) : null;
for (let j = 0; j < files.length; j++) {
  if (only && !only.has(FROM + j)) continue;
  const file = files[j];
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  // Each item's first frame and its changes of hands.
  const flights = new Map();
  for (const k of keys) {
    for (const it of F[k].items ?? []) {
      let fl = flights.get(it.spawnId);
      if (!fl) flights.set(it.spawnId, (fl = { type: it.typeId, first: k, owners: [] }));
      if (fl.owners.at(-1)?.owner !== it.owner) fl.owners.push({ frame: k, owner: it.owner });
    }
  }
  const matters = (it, k) => {
    const fl = flights.get(it.spawnId);
    return fl.owners.filter((o) => o.frame < k).length > 1 || (fl.type === FOX_LASER && k - fl.first >= LATE_AGE);
  };
  if (![...flights.values()].some((fl) => fl.owners.length > 1 || (fl.type === FOX_LASER && keys.at(-1) - fl.first >= LATE_AGE))) continue;
  const scoreable = atLeast(g.settings.slpVersion, "3.16.0");
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of keys) {
    const f = F[k];
    const prev = F[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      if (!(prev.items ?? []).some((it) => it.owner !== v && Math.hypot(it.positionX - prevPost.positionX, it.positionY - prevPost.positionY) <= REACH && matters(it, k))) continue;
      const dmg = calcDamageTaken(post, prevPost);
      const raw = post.lastHitBy;
      let kind;
      let truth;
      if (scoreable) {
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
      const instance = post.instanceHitBy;
      if (truth !== null) {
        post.lastHitBy = INVALID_SENTINEL;
        if (scoreable) post.instanceHitBy = 0;
      }
      let guess;
      try {
        guess = resolveAttacker(f, v, idxs, chars, F, k);
      } finally {
        post.lastHitBy = raw;
        post.instanceHitBy = instance;
      }
      answers.push({ file: path.basename(file), label: replayLabel(file), index: FROM + j, scoreable, frame: k, victim: v, kind, truth, guess: guess?.index ?? null, method: guess?.method ?? null, dmg: Number(dmg.toFixed(2)) });
    }
  }
}

const era = (a) => (a.scoreable ? "scoreable" : a.index < 600 ? "replays 1-600" : "older, past 600");
const outcome = (a) => (a.guess === null ? (a.method ? "no player" : "open") : a.truth === null ? "answered" : a.guess === a.truth ? "right" : "wrong");
const tally = new Map();
for (const a of answers) {
  const key = `${era(a)} ${a.kind}`;
  const t = tally.get(key) ?? tally.set(key, new Map()).get(key);
  t.set(outcome(a), (t.get(outcome(a)) ?? 0) + 1);
}
console.log(`SDS_NO_PROJECTILE_DAMAGE=${process.env.SDS_NO_PROJECTILE_DAMAGE ?? ""} SDS_EXPERIMENTS=${process.env.SDS_EXPERIMENTS ?? ""}: ${files.length} replays walked, ${answers.length} hits in the domain`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(30)} ${["right", "wrong", "open", "answered", "no player"].filter((o) => t.has(o)).map((o) => `${o} ${t.get(o)}`).join(", ")}`);
fs.writeFileSync(OUT, JSON.stringify(answers));

if (AGAINST) {
  const before = new Map(JSON.parse(fs.readFileSync(AGAINST, "utf8")).map((a) => [`${a.file}|${a.frame}|${a.victim}`, a]));
  const changed = [];
  for (const a of answers) {
    const b = before.get(`${a.file}|${a.frame}|${a.victim}`);
    if (b && (b.guess !== a.guess || b.method !== a.method)) changed.push([b, a]);
  }
  const moves = new Map();
  for (const [b, a] of changed) {
    const key = `${era(a)}: ${outcome(b)} -> ${outcome(a)}${b.guess === a.guess ? "" : b.guess !== null && a.guess !== null ? ", another player" : ""}`;
    moves.set(key, (moves.get(key) ?? 0) + 1);
  }
  console.log(`\nagainst ${AGAINST}: ${changed.length} answers changed`);
  for (const [key, n] of [...moves].sort()) console.log(`  ${String(n).padStart(5)}  ${key}`);
  for (const [b, a] of changed) console.log(`  ${String(a.index).padStart(4)} ${a.label} f${a.frame} victim P${a.victim} ${a.kind} ${a.dmg}: truth ${a.truth === null ? "-" : `P${a.truth}`}; ${b.guess === null ? b.method ?? "open" : `P${b.guess} ${b.method}`} -> ${a.guess === null ? a.method ?? "open" : `P${a.guess} ${a.method}`}`);
}
