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
// Two readings of the freeze, off unless asked, from ftColl_8007A06C (ftcoll.c, read through gh api
// at 79b13a3 on 9 Oct 2026): it takes the element of the hit it credits -- the largest knockback --
// into the victim's freeze multiplier, while the damage the freeze is computed from is the largest
// hit's (x183C_applied), so the two can come from different hits.
//
//   --electric asks also where the freeze is longer than one plain hit of the frame's damage gives
//     -- which no plain hits can do -- but not what one electric hit of it gives, and a candidate
//     has an electric hitbox: an electric credited hit, which the test above cannot see (OUTSTANDING.md
//     2e, the ceiling at c5a1fc2). Those frames are counted under "electric freeze".
//   --credited-element takes each split's freeze multiplier from the hit it credits rather than from
//     its larger hit.
//   --truth lastHitBy scores against the victim's lastHitBy instead of the record, for the replays
//     older than 3.16.0, masking it alone as scripts/validate-precision.mjs does.
//
// And two of the damage the freeze is computed from. The game truncates each hit's landed damage,
// a float32 -- the hitbox's damage times its stale factor -- and a staled hit often lands a hair
// under a whole number: a Fox back aerial at 0.79999995 lands 11.9999990, which the percent shows
// as 12.000000, and freezes 6, trunc 11's. So a sum near a whole number N can be either side of it.
// Measured by scripts/probe-freeze-truncation.mjs over every scoreable replay's one-hit frames:
// trunc of the attacker's exact float gives the freeze on 126,349 of 126,815; near a whole number,
// reading the sum as trunc(sum - 0.005), as the test above does, is wrong on 28,162 of 64,892 --
// every fresh multiple of 3 -- but only ever short, which a "fewer than one hit" test can afford;
// the nearest whole number is wrong on 45 of the 88 that landed just under one, only ever long.
//
//   --upper asks the "fewer than one hit" test against the nearest whole number instead, so a frame
//     whose freeze is one hit of N-1's -- one staled hit just under N, or two hits -- is asked too;
//     a split has to account for the freeze exactly, which one staled hit cannot. Measured on top
//     of the three readings (9 Oct 2026, the crouch read off the frame before): 91 more hits asked,
//     one more credited -- the record's attacker, which the chain already answers right -- and
//     none wrongly. Not built: coverage that moves no answer.
//   --exact-larger truncates each split's larger hit at its own exact float -- the option's, for a
//     hit that does not charge -- where the split reads trunc(larger + 1e-6), which takes 11.9999990
//     for 12.
//
// The electric reading always asks "longer than one plain hit" against the nearest whole number,
// and leaves out a freeze that one electric hit of either reading gives: against trunc(sum - 0.005)
// every fresh multiple of 3 looks longer than one plain hit, and 31,772 frames did. And it allows
// either crouch: "longer" than one plain hit uncrouched, and not one electric hit crouched or not,
// the crouch read off the frame before being wrong both ways (scripts/probe-freeze-truncation.mjs:
// of victims crouching then, 380 of 2,360 froze in full). Measured with that crouch read instead
// (9 Oct 2026), --electric --credited-element credited 166, the record's attacker on 165, and with
// --exact-larger 169 and 168 -- the record's attacker on each of the three more, which the chain
// already answers right. With either crouch, as resolveViaTwoSourceSplit is built: 169 and 168,
// the same hits; it leaves out 46 more electric-length frames, whose freeze one plain hit uncrouched
// or one electric hit crouched or not also gives, none of them credited, and the frames with an
// electric-length freeze and no electric candidate fall from 268 to 34.
//
// Tried and dropped: --whole-fix, the nearest whole number for every reading (the test, the
// electric test and each split's larger hit). On the split it credited 161 against 157, all the
// record's attacker; in resolveViaTwoHitLaunch's test (scripts/probe-two-hits.mjs) it admitted 170
// hits, and the integer-sum ones were single staled hits just under the whole number, two of which
// the launch credited wrongly.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-two-source-split.mjs
//          [--from N --limit N] [--list] [--electric] [--credited-element] [--upper] [--exact-larger]
//          [--truth lastHitBy] [folder]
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
const ELECTRIC = args.includes("--electric");
const CREDITED_ELEMENT = args.includes("--credited-element");
const LAST_HIT_BY = args.includes("--truth") && args[args.indexOf("--truth") + 1] === "lastHitBy";
const UPPER = args.includes("--upper");
const EXACT_LARGER = args.includes("--exact-larger");
// The whole numbers a sum can truncate from (see above): the lower, as the rules read it, and
// the nearest; at least 1 for any damage at all.
const lowerOf = (d) => (d - 0.005 <= 0 ? 0 : Math.trunc(d - 0.005) || 1);
const upperOf = (d) => (d < 0.005 ? 0 : Math.floor(d + 0.005) || 1);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--truth"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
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
      const lower = lowerOf(sum);
      const upper = upperOf(sum);
      const plainTwo = fresh(now, was) && now.hitlagRemaining < hitlagFor(UPPER ? upper : lower, false, crouching);
      // Longer than one plain, uncrouched hit of the sum at its nearest whole number, and not one
      // electric hit at either reading of the sum, crouched or not: an electric credited hit
      // (whether a candidate carries an electric hitbox is checked once they are read).
      const electricTwo =
        ELECTRIC &&
        !plainTwo &&
        fresh(now, was) &&
        now.hitlagRemaining > hitlagFor(upper, false, false) &&
        ![lower, upper].some((D) => [false, true].some((c) => now.hitlagRemaining === hitlagFor(D, true, c)));
      const twoByFreeze = plainTwo || electricTwo;
      const twoByAttackers = others.filter((j) => fresh(P(F[k], j), P(F[k - 1], j)) && !hurt(j)).length >= 2;
      if (!twoByFreeze && !twoByAttackers) continue;
      const raw = now.lastHitBy;
      const truth = LAST_HIT_BY ? (idxs.includes(raw) && raw !== v ? raw : null) : attackerByInstance(F, k, v, idxs);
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
      const electricShown = electricTwo && [...hits.values()].some((options) => options.some((o) => o.box.element === "electric"));
      if (electricTwo && !electricShown && !twoByAttackers) {
        tally.frames--;
        tally.electricNoCandidate = (tally.electricNoCandidate ?? 0) + 1;
        continue;
      }
      // Every split into one hit from each of two candidates.
      const credited = new Set();
      const tiePairs = new Set(); // each tied split's two candidates, lower index first
      const tieKnockback = new Map(); // the knockbacks each tied pair came to, as [lower index's, higher's]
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
              // Each hit's landed damage: with --exact-larger a hit that does not charge lands its
              // option's own float; otherwise, and for a charged one, the split's, read a hair over.
              const landedA = EXACT_LARGER && !(ha.hi > ha.lo) ? ha.lo : xa + 1e-6;
              const landedB = EXACT_LARGER && !(hb.hi > hb.lo) ? hb.lo : xb + 1e-6;
              const largerBox = landedA >= landedB ? ha.box : hb.box;
              // Knockback with the hitbox's own unstaled damage (charged for a smash).
              const nominalA = ha.box.damage * (ha.hi > ha.lo ? xa / ha.lo : 1);
              const nominalB = hb.box.damage * (hb.hi > hb.lo ? xb / hb.lo : 1);
              const kbA = knockbackUnits(ha.box, nominalA, percent, weight);
              const kbB = knockbackUnits(hb.box, nominalB, percent, weight);
              const elementBox = CREDITED_ELEMENT && kbA != null && kbB != null ? (kbA >= kbB ? ha.box : hb.box) : largerBox;
              const electric = elementBox.element === "electric";
              if (fresh(now, was) && hitlagFor(Math.trunc(Math.max(landedA, landedB)) || 1, electric, crouching) !== now.hitlagRemaining) continue;
              splits++;
              if (kbA == null || kbB == null) continue;
              if (Math.abs(kbA - kbB) < 0.5) {
                credited.add("tie");
                tiePairs.add([cands[a], cands[b]].sort((x, y) => x - y).join(","));
                tieKnockback.set([cands[a], cands[b]].sort((x, y) => x - y).join(","), cands[a] < cands[b] ? [kbA, kbB] : [kbB, kbA]);
                continue;
              }
              credited.add(kbA > kbB ? cands[a] : cands[b]);
            }
      // What the chain answers today, masked as the harness that scores it masks.
      const saved = [now.lastHitBy, now.instanceHitBy];
      now.lastHitBy = 6;
      if (!LAST_HIT_BY) now.instanceHitBy = 0;
      let today;
      try {
        today = resolveAttacker(F[k], v, idxs, charByIdx, F, k);
      } finally {
        [now.lastHitBy, now.instanceHitBy] = saved;
      }
      const todayOutcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
      chainOnAll.set(todayOutcome, (chainOnAll.get(todayOutcome) ?? 0) + 1);
      const evidence = plainTwo ? "freeze" : electricShown ? "electric freeze" : "attackers only";
      if (!splits) {
        tally.noSplit++;
        bump(`${evidence.padEnd(15)} no split            chain ${todayOutcome}`);
        continue;
      }
      if (credited.size !== 1 || credited.has("tie")) {
        tally.ambiguous++;
        // Every split a tie, between one pair: does the record name the lower index? The game keeps the first
        // largest knockback in its damage log (ftColl_8007A06C, `kb > best`).
        if (credited.size === 1 && tiePairs.size === 1) {
          const [lo, hi] = [...tiePairs][0].split(",").map(Number);
          bump(`tie between two candidates | the record names the ${truth === lo ? "lower index" : truth === hi ? "higher index" : "neither"} | chain ${todayOutcome}`);
          const [kbLo, kbHi] = tieKnockback.get(`${lo},${hi}`);
          if (LIST) lines.push(`tie ${replayLabel(path.basename(file))} f${k} P${v} dmg ${sum.toFixed(2)}: P${lo} ${name(lo)} ${kbLo.toFixed(3)} and P${hi} ${name(hi)} ${kbHi.toFixed(3)}; record P${truth}; chain ${today ? `P${today.index} ${today.method}` : "open"}`);
        }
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
      if (LIST && (verdict === "wrong" || todayOutcome !== "right" || evidence === "electric freeze"))
        lines.push(`split ${verdict.padEnd(5)} chain ${todayOutcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} dmg ${sum.toFixed(2)} froze ${now.hitlagRemaining}; split credits P${pick} ${name(pick)}; record P${truth} ${name(truth)}; chain ${today ? `P${today.index} ${today.method}` : "open"}; candidates ${cands.map((j) => `P${j}`).join(",")}, ${splits} splits`);
    }
  }
}
console.log(`${LAST_HIT_BY ? "[truth: lastHitBy] " : ""}${UPPER ? "[--upper] " : ""}${EXACT_LARGER ? "[--exact-larger] " : ""}${ELECTRIC ? "[--electric] " : ""}${CREDITED_ELEMENT ? "[--credited-element] " : ""}${tally.frames} hits on frames showing more than one hit, the ${LAST_HIT_BY ? "lastHitBy" : "record"} naming an attacker (${tally.noRecord} without; ${tally.heldSkipped} on a held or thrown victim, left out${tally.electricNoCandidate ? `; ${tally.electricNoCandidate} with an electric-length freeze and no electric candidate, left out` : ""})`);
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
