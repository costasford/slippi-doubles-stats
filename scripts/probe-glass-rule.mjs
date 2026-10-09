// The glass rule against the glass's own count: where they disagree, and which the record backs.
//
// src/magnifyingGlass.mjs decides a frame's point is the glass two ways. isMagnifyingGlassTick, the
// rule every population and the stats lean on, reads the shape of the point -- exactly one, no
// freeze, nobody holding the fighter -- and where the fighter is: the offscreen bit, a hundred
// units from the middle, a partner point sixty frames away, nobody within twenty. And the count
// (attachGlassCharges, OUTSTANDING.md 8h, "The glass's count, read") runs the game's own sixty-frame
// count from the stage's camera bounds and marks the frames it charges on (post.glassCharge).
//
// This finds every frame where only one of them calls a lone point the glass -- a rise of exactly
// one point -- and asks the attack-instance record, which moves on every hit and never on the
// glass (8h). Where the rule alone takes a point it says why the count does not: the fighter
// inside the bounds the frame before, at 150 or more, dead, or a charge a few frames away. Where
// the count alone does, it says why the rule refuses: somebody holding the fighter, a freeze, a
// hit state on camera with the bit off, another fighter within twenty. And for those it gives what
// the harness that owns the replay scores there today and what the chain answers, blinded and
// masked as that harness masks: a replay recorded by 3.16.0 or later as
// scripts/validate-instance-truth.mjs, an older one as scripts/validate-precision.mjs.
//
// Run over every replay on 9 Oct 2026, before the rule took the count's points (.cache/glass-rule.txt):
// both call 29,983 points the glass; the count alone 75, the record never moving for 19 of the 20
// it can judge (the 20th moved the frame before, for the hit that froze the fighter); the rule
// alone 97, 47 of them in six tournament replays, the record never moving for any of the 59 it can
// judge. So the rule took the count's points and kept its own tests (OUTSTANDING.md 8h, "The glass
// rule takes the count's points"); run now, the count-alone side is empty.
//
// Reads the frame cache, whose posts carry the count's marks. A stage the count has no bounds for
// is counted and skipped. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-glass-rule.mjs [folder] [--from N] [--limit N] [--list] [--out file.json]
// --limit is an end index, as everywhere here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { calcDamageTaken, isDamaged, isGrabbed, isCommandGrabbed } = await import("@slippi/slippi-js/node");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { isMagnifyingGlassTick } = await import("../src/magnifyingGlass.mjs");
const { isOffscreen, readStageId } = await import("../src/replayFlags.mjs");
const fc = await import("./lib/frame-cache.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const VALUED = ["--from", "--limit", "--out"];
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const OUT = opt("--out", null);
const LIST = args.includes("--list");
const ROOT = args.find((a, i) => !a.startsWith("--") && !VALUED.includes(args[i - 1])) ?? "D:/Slippi/doubles";
const INVALID_SENTINEL = 6;

// The camera bounds the count runs on, as scripts/read-stage-bounds.mjs reads them off the disc.
const BOUNDS = new Map(
  [
    [2, [-123.75, 123.75, 112.5, -84.75]],
    [3, [-170, 170, 120, -60]],
    [8, [-126, 125.3, 118.3, -49.7]],
    [28, [-165, 165, 190, -81]],
    [31, [-160, 160, 136, -47.2]],
    [32, [-170, 170, 114, -80]],
  ].map(([id, b]) => [id, b.map(Math.fround)]),
);
const beyond = ([l, r, t, b], p) => p.positionX < l || p.positionX > r || p.positionY > t || p.positionY < b;
const lone = (now, was) => Math.abs(now.percent - was.percent - 1) < 0.005;
const inHands = (s) => isGrabbed(s) || isCommandGrabbed(s) || (s >= 239 && s <= 242) || (s >= 271 && s <= 274);
const hitState = (s) => s !== 38 && (isDamaged(s) || isGrabbed(s) || isCommandGrabbed(s) || (s >= 239 && s <= 242) || (s >= 271 && s <= 274));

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
const era = (scoreable, index) => (scoreable ? "scoreable" : index < 600 ? "replays 1-600" : "older, past 600");
const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);

const agree = new Map();
const ruleOnly = new Map();
const countOnly = new Map();
const rows = [];
const skipped = new Map();
const files = walk(ROOT).slice(FROM, LIMIT);
for (let j = 0; j < files.length; j++) {
  const file = files[j];
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const stage = readStageId(file);
  const bounds = BOUNDS.get(stage);
  if (!bounds) {
    bump(skipped, `stage ${stage}`);
    continue;
  }
  const F = g.frames;
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  const scoreable = atLeast(g.settings.slpVersion, "3.16.0");
  const e = era(scoreable, FROM + j);
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const chargesOf = new Map(idxs.map((v) => [v, keys.filter((k) => F[k]?.players?.[v]?.post?.glassCharge)]));
  for (const k of keys) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !lone(now, was)) continue;
      const rule = isMagnifyingGlassTick(now, was, { frames: F, frameNumber: k, playerIndex: v });
      const count = !!now.glassCharge;
      if (rule && count) {
        bump(agree, e);
        continue;
      }
      if (!rule && !count) continue;
      // The record: a hit moves the victim's attack instance, on the frame or the one before.
      const twoBack = F[k - 2]?.players?.[v]?.post;
      const moved = now.instanceHitBy !== was.instanceHitBy ? "on the frame" : twoBack && was.instanceHitBy !== twoBack.instanceHitBy ? "the frame before" : "still";
      const record = scoreable ? `record ${moved}` : "no record";
      let why;
      if (rule) {
        const near = chargesOf.get(v).reduce((best, c) => (best === null || Math.abs(c - k) < Math.abs(best) ? c - k : best), null);
        why = was.actionStateId <= 10 ? "dead" : !(was.percent < 150) ? "at 150 or more" : !beyond(bounds, was) ? "inside the bounds the frame before" : near !== null && Math.abs(near) <= 60 ? "beyond the bounds, a charge within 60 frames" : "beyond the bounds, no charge near";
        bump(ruleOnly, `${e} | ${why} | ${record}`);
      } else {
        const hlNow = now.hitlagRemaining ?? 0;
        const hlWas = was.hitlagRemaining ?? 0;
        const bit = isOffscreen(now.stateFlags) || isOffscreen(was.stateFlags);
        why = inHands(now.actionStateId) ? "somebody holds them" : hlNow > 0 && !(hlWas > 0 && hlNow === hlWas - 1) ? "a fresh freeze" : hlWas > 0 && hlNow === 0 ? "a freeze running out" : hlWas > 0 ? "frozen, the bit off" : hitState(now.actionStateId) && !bit ? "a hit state on camera, the bit off" : "on camera, a fighter within twenty";
        bump(countOnly, `${e} | ${why} | ${record}`);
      }
      // What the harness scores here today, and what the chain answers, masked.
      const raw = now.lastHitBy;
      let kind = "glass";
      let truth = null;
      let guess = null;
      if (!rule) {
        if (scoreable) {
          if (raw === v && idxs.includes(raw)) kind = "self";
          else {
            const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
            kind = !isBeingHit(now.actionStateId) ? "flinchless" : labelled ? "labelled" : "broken";
            truth = attackerByInstance(F, k, v, idxs);
          }
        } else {
          const st = now.actionStateId;
          if (isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st)) {
            const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
            kind = labelled ? "labelled" : "broken";
            truth = labelled ? raw : null;
          } else kind = "not scored";
        }
        const instance = now.instanceHitBy;
        if (truth !== null) {
          now.lastHitBy = INVALID_SENTINEL;
          if (scoreable) now.instanceHitBy = 0;
        }
        try {
          guess = resolveAttacker(F[k], v, idxs, chars, F, k);
        } finally {
          now.lastHitBy = raw;
          now.instanceHitBy = instance;
        }
      }
      const outcome = rule ? "left out as the glass" : kind === "not scored" || kind === "self" ? kind : truth === null ? "no truth, not scored" : guess === null ? "open" : guess.index === truth ? "right" : "wrong";
      rows.push({ label: replayLabel(file), index: FROM + j, era: e, stage, frame: k, victim: v, side: rule ? "rule only" : "count only", why, record, state: now.actionStateId, at: [Number(was.positionX.toFixed(1)), Number(was.positionY.toFixed(1))], kind, truth, guess: guess?.index ?? null, method: guess?.method ?? null, outcome });
    }
  }
}

console.log(`${files.length} replays walked${skipped.size ? `; skipped, no bounds read: ${[...skipped].map(([s, n]) => `${s} ${n}`).join(", ")}` : ""}`);
console.log("\nBoth call it the glass:", [...agree].map(([e, n]) => `${e} ${n}`).join("; "));
const show = (title, map) => {
  console.log(`\n${title}`);
  for (const [key, n] of [...map].sort()) console.log(`  ${String(n).padStart(5)}  ${key}`);
};
show("The rule alone (the count does not charge there), by why:", ruleOnly);
show("The count alone (the rule refuses), by why:", countOnly);
const outcomes = new Map();
for (const r of rows) if (r.side === "count only") bump(outcomes, `${r.era} | ${r.kind} | ${r.outcome}`);
show("The count alone: how the harness scores them today, and what the chain answers:", outcomes);
if (LIST) {
  console.log("\nEvery one:");
  for (const r of rows) console.log(`  ${String(r.index).padStart(4)} ${r.label} stage ${r.stage} f${r.frame} P${r.victim} ${r.side}: ${r.why}; ${r.record}; state ${r.state} at (${r.at.join(", ")}); ${r.kind}${r.truth !== null ? ` truth P${r.truth}` : ""}${r.side === "count only" ? `, answer ${r.guess === null ? r.method ?? "open" : `P${r.guess} ${r.method}`} (${r.outcome})` : ""}`);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify(rows));
