// Two sources on one frame: split the damage into its hits, and credit the larger knockback.
//
// Melee logs every hit that lands on a fighter during a frame and settles them together
// (ftColl_80076640, ftColl_8007A06C). The percent rises by their sum (x1838_percentTemp); the
// freeze is computed from the largest one's whole damage alone (x183C_applied, through
// ftCommon_CalcHitlag); and the credit, the angle and the launch go to the one with the largest
// knockback, each computed with its hitbox's own unstaled damage against the same percent --
// the whole-number percent before the frame plus the frame's sum. Move timing holds each
// candidate's move to the sum, with MOVE_DAMAGE_CEILING's slack, so on these frames the
// ceiling decides by refusing whichever move falls short of the sum (OUTSTANDING.md 2e).
//
// This asks whether the frame can be read the way the game builds it. For every frame where
// the freeze, or two fresh unhurt attackers, show more than one hit (resolveViaTwoHitLaunch's
// test), and the attack-instance record names an attacker:
//
//   - the candidates, as the two-hit rule takes them: other fighters who froze fresh or
//     clanked on the frame, not in a guard state, read at their attack (the state before, for
//     one hurt or recoiling on the frame);
//   - each candidate's possible hits: every hitbox damage of that state times either of their
//     stale factors (src/staleMoves.mjs, as exact damage reads them), a charged smash as a
//     range up to 1.3671 times (src/framedata.mjs's smash charge);
//   - every split of the frame's damage into one hit from each of two candidates, within
//     exact damage's tolerance, whose larger hit's whole damage gives the victim's freeze
//     (electric half again where that hit is electric; two thirds of it crouching);
//   - for each split, the credited one: the larger knockback (src/knockback.mjs).
//
// A frame gets a prediction where every split there is credits the same candidate. Scored
// against the record, and beside what the chain answers today, masked as
// scripts/validate-instance-truth.mjs masks a scored hit (run it blinded,
// SDS_DISABLE_METHODS=instance). Not modelled: a held or thrown victim (the transfer and the
// halving, their own mechanisms), items as either source, more than two hits.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-two-source-split.mjs
//          [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveHitboxes, getSmashCharge } from "../src/framedata.mjs";
import { knockbackUnits, weightOf } from "../src/knockback.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import { createStaleMoves, moveIdOf } from "../src/staleMoves.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const TOLERANCE = 0.011; // EXACT_DAMAGE_TOLERANCE
const SMASH_MOVE_IDS = [10, 11, 12];
const SQUAT_STATES = [0x27, 0x28];
const GUARD_RANGE = [0xb2, 0xb6];
const REBOUND_STATES = [0xed, 0xee];
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;
const fresh = (now, was) => now?.hitlagRemaining != null && now.hitlagRemaining > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const staleMoves = createStaleMoves(resolveAttacker);

// ftCommon_CalcHitlag on a whole damage D: (int)((int)(D/3 + 3) x mul), two thirds again crouching.
function hitlagFor(D, electric, crouching) {
  const base = Math.trunc(D * Math.fround(1 / 3) + 3);
  const scaled = Math.trunc(base * (electric ? 1.5 : 1));
  return crouching ? Math.trunc(scaled * (2 / 3)) : scaled;
}

const byEvidence = new Map();
const bump = (key) => byEvidence.set(key, (byEvidence.get(key) ?? 0) + 1);
const tally = { frames: 0, noRecord: 0, heldSkipped: 0, noSplit: 0, predicted: 0, right: 0, wrong: 0, ambiguous: 0 };
const chainOnPredicted = new Map();
const chainOnAll = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (j) => characters.getCharacterInfo(charByIdx.get(j))?.name;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was) continue;
      const sum = now.percent - was.percent;
      if (!(sum > 0.001)) continue;
      const P = (fr, j) => fr?.players?.[j]?.post;
      const others = idxs.filter((j) => j !== v && P(F[k], j) && P(F[k - 1], j));
      const hurt = (j) => P(F[k], j).percent - P(F[k - 1], j).percent > 0.001;
      const crouching = SQUAT_STATES.includes(was.actionStateId);
      const whole = sum - 0.005 <= 0 ? 0 : Math.trunc(sum - 0.005) || 1;
      const oneHit = hitlagFor(whole, false, crouching);
      const twoByFreeze = fresh(now, was) && now.hitlagRemaining < oneHit;
      const twoByAttackers = others.filter((j) => fresh(P(F[k], j), P(F[k - 1], j)) && !hurt(j)).length >= 2;
      if (!twoByFreeze && !twoByAttackers) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) {
        tally.noRecord++;
        continue;
      }
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) {
        tally.heldSkipped++;
        continue;
      }
      tally.frames++;
      const weight = weightOf(name(v));
      const percent = Math.trunc(was.percent) + sum;
      // Each candidate's possible hits: { lo, hi, box, nominal }.
      const hits = new Map();
      for (const j of others) {
        const pNow = P(F[k], j);
        const pWas = P(F[k - 1], j);
        const clanked = REBOUND_STATES.includes(pNow.actionStateId) && !REBOUND_STATES.includes(pWas.actionStateId);
        if (!fresh(pNow, pWas) && !clanked) continue;
        if (inRange(pNow.actionStateId, GUARD_RANGE) || inRange(pWas.actionStateId, GUARD_RANGE)) continue;
        const state = hurt(j) || clanked ? pWas.actionStateId : pNow.actionStateId;
        const stateFrame = hurt(j) || clanked ? k - 1 : k;
        const moveId = moveIdOf(name(j), state);
        if (moveId == null || moveId === 1) continue;
        const boxes = (getMoveHitboxes(name(j), state) ?? []).filter((b) => typeof b.damage === "number" && b.damage > 0);
        if (!boxes.length) continue;
        const factors = [
          staleMoves.factor(F, k, idxs, charByIdx, j, moveId),
          staleMoves.factor(F, k, idxs, charByIdx, j, moveId, { beforeOwnAttack: true, stateFrame }),
        ].filter((f) => f != null);
        const charge = SMASH_MOVE_IDS.includes(moveId) ? (getSmashCharge(name(j), state)?.multiplier ?? 1.3671) : 1;
        const options = [];
        for (const box of boxes)
          for (const f of factors) {
            const lo = Math.fround(box.damage * f);
            options.push({ lo, hi: lo * charge, box, f });
          }
        if (options.length) hits.set(j, options);
      }
      const cands = [...hits.keys()];
      // Every split into one hit from each of two candidates.
      const credited = new Set();
      let splits = 0;
      for (let a = 0; a < cands.length; a++)
        for (let b = a + 1; b < cands.length; b++)
          for (const ha of hits.get(cands[a]))
            for (const hb of hits.get(cands[b])) {
              // ha's damage x and hb's sum - x, both inside their ranges.
              const lo = Math.max(ha.lo, sum - hb.hi);
              const hi = Math.min(ha.hi, sum - hb.lo);
              if (lo > hi + TOLERANCE) continue;
              // Pick the split point nearest exact for a point pair; a charged range takes any.
              const xa = Math.min(Math.max((lo + hi) / 2, ha.lo), ha.hi);
              const xb = sum - xa;
              const larger = Math.max(xa, xb);
              const largerBox = xa >= xb ? ha.box : hb.box;
              const electric = largerBox.element === "electric";
              if (fresh(now, was) && hitlagFor(Math.trunc(larger + 1e-6), electric, crouching) !== now.hitlagRemaining) continue;
              splits++;
              // Knockback with the hitbox's own unstaled damage (charged for a smash).
              const nominalA = ha.box.damage * (ha.hi > ha.lo ? xa / ha.lo : 1);
              const nominalB = hb.box.damage * (hb.hi > hb.lo ? xb / hb.lo : 1);
              const kbA = knockbackUnits(ha.box, nominalA, percent, weight);
              const kbB = knockbackUnits(hb.box, nominalB, percent, weight);
              if (kbA == null || kbB == null) continue;
              if (Math.abs(kbA - kbB) < 0.5) {
                credited.add("tie");
                continue;
              }
              credited.add(kbA > kbB ? cands[a] : cands[b]);
            }
      // What the chain answers today.
      const saved = [now.lastHitBy, now.instanceHitBy];
      now.lastHitBy = 6;
      now.instanceHitBy = 0;
      let today;
      try {
        today = resolveAttacker(F[k], v, idxs, charByIdx, F, k);
      } finally {
        [now.lastHitBy, now.instanceHitBy] = saved;
      }
      const todayOutcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
      chainOnAll.set(todayOutcome, (chainOnAll.get(todayOutcome) ?? 0) + 1);
      const evidence = twoByFreeze ? "freeze" : "attackers only";
      if (!splits) {
        tally.noSplit++;
        bump(`${evidence.padEnd(15)} no split            chain ${todayOutcome}`);
        continue;
      }
      if (credited.size !== 1 || credited.has("tie")) {
        tally.ambiguous++;
        bump(`${evidence.padEnd(15)} ambiguous           chain ${todayOutcome}`);
        continue;
      }
      tally.predicted++;
      const [pick] = credited;
      const verdict = pick === truth ? "right" : "wrong";
      tally[verdict]++;
      bump(`${evidence.padEnd(15)} split ${verdict.padEnd(13)} chain ${todayOutcome}`);
      const key = `split ${verdict}, chain ${todayOutcome}`;
      chainOnPredicted.set(key, (chainOnPredicted.get(key) ?? 0) + 1);
      if (LIST && (verdict === "wrong" || todayOutcome !== "right"))
        lines.push(`split ${verdict.padEnd(5)} chain ${todayOutcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} dmg ${sum.toFixed(2)} froze ${now.hitlagRemaining}; split credits P${pick} ${name(pick)}; record P${truth} ${name(truth)}; chain ${today ? `P${today.index} ${today.method}` : "open"}; candidates ${cands.map((j) => `P${j}`).join(",")}, ${splits} splits`);
    }
  }
}
console.log(`${tally.frames} hits on frames showing more than one hit, the record naming an attacker (${tally.noRecord} without; ${tally.heldSkipped} on a held or thrown victim, left out)`);
console.log(`  the chain today: ${[...chainOnAll].map(([k, n]) => `${k} ${n}`).join(", ")}`);
console.log(`  no split of the damage fits: ${tally.noSplit}; splits credit more than one candidate or tie: ${tally.ambiguous}`);
console.log(`  one candidate credited by every split: ${tally.predicted} -- the record's attacker ${tally.right}, somebody else ${tally.wrong}\n`);
for (const [key, n] of [...chainOnPredicted].sort()) console.log(`  ${key.padEnd(36)} ${n}`);
console.log("\nby what showed the frame to hold more than one hit:");
for (const [key, n] of [...byEvidence].sort()) console.log(`  ${key.padEnd(52)} ${n}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
