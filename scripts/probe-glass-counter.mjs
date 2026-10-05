// The magnifying glass's own count, run from the replay, and the hits that land on its charge.
//
// Fighter_procAnim (fighter.c, read through gh api at a1184c9 on 4 Oct 2026) counts dmg.x1910 up
// on every frame the fighter is shown in the glass and zeroes it on any frame they are not; when
// it reaches ftCommonData->x7AC (60) it charges x7B4 (1 point) through Fighter_TakeDamage_8006CC7C
// and starts again. Only for a fighter who is awake and not a sub-fighter, and only while the
// percent is under x7B0 (150) -- at or over it the count neither runs nor resets. Respawning
// zeroes it (Fighter_UnkInitReset_80067C98). The point goes straight onto the percent, ahead of
// the frame's collisions, with no attacker and no freeze, so a hit on the same frame adds its
// damage to it.
//
// "Shown in the glass" is not the offscreen bit the replay records (x221F_b0, src/replayFlags.mjs).
// Counted from that bit, the model predicted 393 charges on 20 replays and the percent moved on
// one: dead fighters keep a stale bit (they are not drawn), and the rest started at the wrong
// frame -- up to 58 frames early and over 40 late -- though once running, every point came 60
// frames after the last, 186 of 186. Where the count starts is a line: over replays 200-400 every
// one of 914 starts is the frame after the fighter's position crossed one fixed line per stage
// edge, and those lines are the stage's camera bounds as the disc has them
// (scripts/read-stage-bounds.mjs; Ground_801C39C0) -- Battlefield's -160, 160, 136, -47.2, Final
// Destination's -170, 170, 114, -80, and so on. The count runs below Battlefield's -47.2 while
// the fighter is still on camera with the bit off, and does not run while a fighter is off a
// zoomed-in camera inside the bounds. Camera_80029124 is that test -- a position beyond the
// bounds, left, right, top or bottom, against the larger of the stage's bottom and stage_info.x724
// + 1 (-10000 unless a stage moves it) -- but the decomp has not been found wiring it to the
// glass: as read, the bubble (ifMagnify_802FBBDC) asks ftLib_IsOffscreen. So the bounds here are
// a measured law, read off the disc.
//
// So: on frame k the count runs if the fighter's position at the end of frame k-1 is beyond the
// bounds, and zeroes otherwise; it holds at 150 or more; a frame with no post-frame (Slippi sends
// none for a sleeping fighter) zeroes it, as the respawn does, and so does a death -- counted
// through the death states (0-10) too, it predicted 558 charges on dying fighters over 60
// replays and the percent moved on none; a charge lands on frame k when it reaches 60.
//
// Run over the whole collection on 5 Oct 2026 (.cache/glass-counter.txt, 5,357 replays on the six
// stages read): 30,078 of the 30,156 charges it predicts land, and 29,983 of the glass rule's
// 30,080 points are on one. A freeze does not stop it -- of 276 that began while it ran (replays
// 1-1200) it went on through 271 -- and two variants were tried on what is left and dropped:
// holding the position through a frame that ends in hitlag put right 5 of the 78 charges that do
// not land and 4 of the 97 points off a charge, and zeroing the count on one moved 64 of the glass
// rule's points off a charge over replays 1-300, against 2. Of the 78 and the 97, 36 and 47 are in
// six tournament replays outside Slippi's own naming, not looked into. Of the other 50 points, 23
// cannot be the glass -- the fighter inside the bounds the frame before, or at 150 or more -- and
// 27 are out of phase with a charge within 60 frames: a few are fighters hit as they crossed a
// line, the rest not explained.
//
// Part 1 asks the model against the glass: every charge it predicts, by what the percent did on
// the frame; every point the glass rule (src/magnifyingGlass.mjs) takes, predicted or not; and
// every rise of exactly one point with no hitlag in nobody's hands that the model does not
// predict. Part 2 asks the hits: on every predicted charge where the victim froze fresh, the
// freeze against one hit of the frame's damage and one hit of the damage less the point -- a hit
// of whole damage D freezes (int)(D/3 + 3), times 1.5 electric (ftCommon_CalcHitlag) -- with
// hits beyond the bounds on no predicted charge as the control; and what the chain answers on
// each today, blinded and masked as the harness that owns the replay masks: a replay recorded by
// 3.16.0 or later as scripts/validate-instance-truth.mjs, an older one as
// scripts/validate-precision.mjs.
//
// Reads the frame cache, and each replay's stage from its Game Start event (0x36, a u16 at 0x13);
// a stage not in the table below is skipped. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-glass-counter.mjs [folder] [--from N] [--limit N] [--replays i,j,...]
//          [--list] [--out file.json]
// --limit is an end index, as everywhere here; --replays holds the walk to those indices.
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
const VALUED = ["--from", "--limit", "--out", "--replays"];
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
const CHARGE_EVERY = 60; // ftCommonData x7AC
const CHARGES_UNDER = 150; // x7B0
const POINT = 1; // x7B4
const ELECTRIC = 1.5;
const SQUAT_STATES = [0x27, 0x28];

// Each stage's camera bounds, left, right, top, bottom, as scripts/read-stage-bounds.mjs reads
// them off the disc (Pokemon Stadium has no markers and takes the game's dummy range).
const BOUNDS = new Map(
  [
    [2, [-123.75, 123.75, 112.5, -84.75]], // Fountain of Dreams
    [3, [-170, 170, 120, -60]], // Pokemon Stadium
    [8, [-126, 125.3, 118.3, -49.7]], // Yoshi's Story
    [28, [-165, 165, 190, -81]], // Dream Land N64
    [31, [-160, 160, 136, -47.2]], // Battlefield
    [32, [-170, 170, 114, -80]], // Final Destination
  ].map(([id, b]) => [id, b.map(Math.fround)]),
);
const beyond = ([left, right, top, bottom], post) => post.positionX < left || post.positionX > right || post.positionY > top || post.positionY < bottom;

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
// The stage, from the Game Start event that follows the Event Payloads.
function stageOf(file) {
  const buf = Buffer.alloc(4096);
  const fd = fs.openSync(file, "r");
  try {
    fs.readSync(fd, buf, 0, buf.length, 0);
  } finally {
    fs.closeSync(fd);
  }
  let pos = buf[0] === 0x7b ? 15 : 0;
  if (buf[pos] !== 0x35) return null;
  pos += buf[pos + 1] + 1;
  return buf[pos] === 0x36 ? buf.readUInt16BE(pos + 0x13) : null;
}
// A fresh freeze, as src/resolveAttacker.mjs's freshHitlag reads one.
const fresh = (now, was) => (now.hitlagRemaining ?? 0) > 0 && !(was.hitlagRemaining != null && now.hitlagRemaining === was.hitlagRemaining - 1);
// The freeze one hit of this much damage gives, plain and electric (ftCommon_CalcHitlag).
const whole = (d) => (d < 0.005 ? 0 : Math.max(1, Math.floor(d + 0.001)));
function freezes(d, crouching) {
  const base = Math.trunc(whole(d) * Math.fround(1 / 3) + 3);
  return [base, Math.trunc(base * ELECTRIC)].map((h) => (crouching ? Math.trunc(h * (2 / 3)) : h));
}
const inHands = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 239 && s <= 242) || (s >= 271 && s <= 304);
const DEAD = (s) => s <= 10;

// The count, frame by frame, for one fighter: the frames it charges on.
function charges(F, keys, p, bounds) {
  const out = new Set();
  let count = 0;
  for (const k of keys) {
    const was = F[k - 1]?.players?.[p]?.post;
    const now = F[k]?.players?.[p]?.post;
    if (!was || !now || DEAD(was.actionStateId)) {
      count = 0;
      continue;
    }
    if (!(was.percent < CHARGES_UNDER)) continue;
    count = beyond(bounds, was) ? count + 1 : 0;
    if (count >= CHARGE_EVERY) {
      out.add(k);
      count = 0;
    }
  }
  return out;
}

const era = (scoreable, index) => (scoreable ? "scoreable" : index < 600 ? "replays 1-600" : "older, past 600");
const bump = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);
const sub = (map, key) => map.get(key) ?? map.set(key, new Map()).get(key);
const charged = new Map(); // era -> what the percent did on a predicted charge
const ruled = new Map(); // era -> the glass rule's points, by distance to the nearest predicted charge
const loose = new Map(); // era -> points of the glass's shape the model does not predict
const freezeTally = new Map(); // era + group -> which damage the freeze fits
const hits = [];
const unpredicted = [];
const empty = [];
const stray = [];
const files = walk(ROOT).slice(FROM, LIMIT);
const ONLY = opt("--replays", null);
const only = ONLY ? new Set(ONLY.split(",").map(Number)) : null;
const stages = new Map();
for (let j = 0; j < files.length; j++) {
  if (only && !only.has(FROM + j)) continue;
  const file = files[j];
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const stage = stageOf(file);
  const bounds = BOUNDS.get(stage);
  bump(stages, bounds ? `stage ${stage}` : `stage ${stage} (not read, skipped)`);
  if (!bounds) continue;
  const F = g.frames;
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  const scoreable = atLeast(g.settings.slpVersion, "3.16.0");
  const e = era(scoreable, FROM + j);
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const v of idxs) {
    const predicted = charges(F, keys, v, bounds);
    const sorted = [...predicted].sort((a, b) => a - b);
    const nearest = (k) => {
      let near = null;
      for (const c of sorted) if (near === null || Math.abs(c - k) < Math.abs(near)) near = c - k;
      return near;
    };
    for (const k of keys) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was) continue;
      const d = now.percent - was.percent;
      const isCharge = predicted.has(k);
      const froze = fresh(now, was);
      // Part 1: what the percent did on a predicted charge.
      if (isCharge) {
        const what = Math.abs(d - POINT) < 0.005 ? (froze ? "a point, freezing" : "a point alone") : d > POINT + 0.005 ? (froze ? "a point and a hit" : "a point and more, no fresh freeze") : Math.abs(d) < 0.005 ? "nothing" : "other";
        bump(sub(charged, e), `${DEAD(was.actionStateId) ? "dead: " : ""}${what}`);
        if (what === "nothing" && empty.length < 300) empty.push({ label: replayLabel(file), index: FROM + j, stage, frame: k, victim: v, state: was.actionStateId, at: [Number(was.positionX.toFixed(2)), Number(was.positionY.toFixed(2))], percent: Number(was.percent.toFixed(2)) });
      }
      // ...every point the glass rule takes, against the count...
      const glassRule = isMagnifyingGlassTick(now, was, { frames: F, frameNumber: k, playerIndex: v });
      if (glassRule) {
        const near = nearest(k);
        const off = near === null ? "none" : near === 0 ? "0" : Math.abs(near) <= 5 ? "1-5" : Math.abs(near) <= 60 ? "6-60" : "over 60";
        bump(sub(ruled, e), off);
        if (off !== "0") unpredicted.push({ label: replayLabel(file), index: FROM + j, stage, frame: k, victim: v, nearest: near, state: was.actionStateId, at: [Number(was.positionX.toFixed(2)), Number(was.positionY.toFixed(2))], percent: Number(was.percent.toFixed(2)) });
      }
      // ...and every point of the glass's shape the model leaves out.
      if (!isCharge && Math.abs(d - POINT) < 0.005 && (now.hitlagRemaining ?? 0) === 0 && !inHands(now.actionStateId)) {
        bump(sub(loose, e), glassRule ? "taken by the glass rule" : "left by the glass rule");
        if (stray.length < 300) stray.push({ label: replayLabel(file), index: FROM + j, stage, frame: k, victim: v, nearest: nearest(k), state: was.actionStateId, now: now.actionStateId, wasHitlag: was.hitlagRemaining ?? 0, at: [Number(was.positionX.toFixed(2)), Number(was.positionY.toFixed(2))], percent: Number(was.percent.toFixed(2)), lastHitBy: now.lastHitBy });
      }
      // Part 2: a hit on a fighter beyond the bounds, on a predicted charge or not.
      if (!froze || !(d > POINT + 0.005) || !beyond(bounds, was)) continue;
      const crouching = SQUAT_STATES.includes(was.actionStateId);
      const asOne = freezes(d, crouching).includes(now.hitlagRemaining);
      const lessPoint = freezes(d - POINT, crouching).includes(now.hitlagRemaining);
      const fit = asOne && lessPoint ? "either" : asOne ? "the whole damage only" : lessPoint ? "the damage less the point only" : "neither";
      bump(freezeTally, `${e} | ${isCharge ? "on a charge" : "no charge"} | ${fit}`);
      if (!isCharge) continue;
      // What the harness that owns the replay scores here, and what the chain answers, masked.
      const dmg = calcDamageTaken(now, was);
      const raw = now.lastHitBy;
      let kind = null;
      let truth = null;
      if (scoreable) {
        if (glassRule) kind = "glass";
        else if (raw === v && idxs.includes(raw)) kind = "self";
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
      let guess;
      try {
        guess = resolveAttacker(F[k], v, idxs, chars, F, k);
      } finally {
        now.lastHitBy = raw;
        now.instanceHitBy = instance;
      }
      hits.push({ label: replayLabel(file), index: FROM + j, era: e, stage, frame: k, victim: v, dmg: Number(dmg.toFixed(2)), freeze: now.hitlagRemaining, fit, kind, truth, guess: guess?.index ?? null, method: guess?.method ?? null });
    }
  }
}

const show = (title, map) => {
  console.log(`\n${title}`);
  for (const [e, t] of [...map].sort()) console.log(`  ${e.padEnd(18)} ${[...t].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join("; ")}`);
};
console.log(`${files.length} replays walked; ${[...stages].sort().map(([k, n]) => `${k} ${n}`).join(", ")}`);
show("Part 1. On a predicted charge, the percent moved by:", charged);
show("Part 1. The glass rule's points, by distance in frames to the nearest predicted charge:", ruled);
show("Part 1. Rises of exactly one point, no hitlag, in nobody's hands, on no predicted charge:", loose);
console.log("\nPart 2. A fresh freeze on a fighter beyond the bounds: which damage the freeze fits");
for (const [key, n] of [...freezeTally].sort()) console.log(`  ${String(n).padStart(6)}  ${key}`);
const outcome = (h) => (h.truth === null ? (h.guess === null ? "open, no truth" : "answered, no truth") : h.guess === null ? "open" : h.guess === h.truth ? "right" : "wrong");
const answers = new Map();
for (const h of hits) bump(answers, `${h.era} | ${h.kind} | ${outcome(h)}`);
console.log("\nPart 2. The hits on a predicted charge, as the harness scores them, answered today:");
for (const [key, n] of [...answers].sort()) console.log(`  ${String(n).padStart(6)}  ${key}`);
if (LIST) {
  console.log("\nThe hits on a predicted charge:");
  for (const h of hits) console.log(`  ${String(h.index).padStart(4)} ${h.label} f${h.frame} P${h.victim} +${h.dmg} freeze ${h.freeze} (${h.fit}); ${h.kind}, truth ${h.truth === null ? "-" : `P${h.truth}`}, answer ${h.guess === null ? "open" : `P${h.guess} ${h.method}`}`);
  console.log(`\nThe glass rule's points not on a predicted charge (${unpredicted.length}):`);
  for (const u of unpredicted.slice(0, 100)) console.log(`  ${String(u.index).padStart(4)} ${u.label} stage ${u.stage} f${u.frame} P${u.victim} state ${u.state} at (${u.at.join(", ")}) ${u.percent}%: nearest charge ${u.nearest === null ? "none" : `${u.nearest > 0 ? "+" : ""}${u.nearest}`}`);
  console.log(`\nRises of one point with no hitlag, in nobody's hands, on no predicted charge (first ${Math.min(stray.length, 100)}):`);
  for (const u of stray.slice(0, 100)) console.log(`  ${String(u.index).padStart(4)} ${u.label} stage ${u.stage} f${u.frame} P${u.victim} state ${u.state} -> ${u.now}, freeze before ${u.wasHitlag}, at (${u.at.join(", ")}) ${u.percent}%, lastHitBy ${u.lastHitBy}: nearest charge ${u.nearest === null ? "none" : `${u.nearest > 0 ? "+" : ""}${u.nearest}`}`);
  console.log(`\nPredicted charges the percent did not move on (first ${Math.min(empty.length, 100)}):`);
  for (const u of empty.slice(0, 100)) console.log(`  ${String(u.index).padStart(4)} ${u.label} stage ${u.stage} f${u.frame} P${u.victim} state ${u.state} at (${u.at.join(", ")}) ${u.percent}%`);
}
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ hits, unpredicted, empty, stray }));
