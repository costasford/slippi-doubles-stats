// Regression check: for genuine singles (n=2) replays, our doubles-aware
// pipeline should reproduce upstream's official game.getStats() output
// exactly (or explain any real difference). This is the check that proves
// the doubles fix doesn't change behavior for the cases upstream already
// gets right.
//
// It used to compare six things: three array lengths, and conversionCount,
// killCount and totalDamage per player. That is a third of the overall block,
// and the fields it left out were exactly the ones src/doublesOverall.mjs had
// deliberately rewritten to be team-aware -- changes that are supposed to be
// no-ops in singles, with nothing checking that they were. Three of them were
// not, and a fourth bug in the conversion computer sat behind them:
//
//   inputsPerMinute, digitalInputsPerMinute   every fixture, both players:
//       playableFrameCount ran 85 frames long, counting from Frames.FIRST
//       (-123) plus one instead of Frames.FIRST_PLAYABLE (-39).
//   neutralWinRatio, counterHitRatio          a punish with no attributable
//       opener was bucketed under -1 and dropped from every player's ratio.
//   successfulConversions                     was missing the "or the only
//       player it could be" fallback its two neighbours already had.
//   conversion.moves                          new-move detection only ran on
//       frames where a hit was attributed, so ten pummels came out as one
//       move entry instead of ten.
//
// So the comparison is now everything the two pipelines both produce: every
// overall field, every conversion's move count and opening type, and the
// lengths. Anything this file does not compare is somewhere the next
// divergence can hide.
//
// And since 9 Nov 2026 every conversion's and every combo's move entries, each
// one's moveId: the doubles entries began reading the landing's move then
// (src/doublesKnockouts.mjs, entryMoveOf), and nothing here had compared a move
// id, so singles' parity in them rested on the code's two-player branch alone
// (found by that change's review).

import { SlippiGame } from "@slippi/slippi-js/node";
import assert from "node:assert/strict";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

const files = ["slp/sheik_vs_ics_yoshis.slp", "slp/pummel.slp", "slp/throwGrab.slp"];

// Fields this project adds and upstream has no counterpart for. Everything else
// in the overall block is compared.
const OURS_ONLY = new Set(["playerIndex", "flinchlessDamage", "koCount"]);

// Ratios are {count, total, ratio}; compare the parts, and the ratio only to
// the precision a float survives.
const show = (v) => {
  if (v == null) return "null";
  if (typeof v === "number") return String(Number(v.toFixed(4)));
  if (typeof v === "object") return `{${v.count}/${Number(v.total.toFixed(6))}=${v.ratio == null ? "null" : Number(v.ratio.toFixed(4))}}`;
  return String(v);
};

let failures = 0;
for (const file of files) {
  console.log(`\n=== ${file} ===`);
  const officialGame = new SlippiGame(file);
  const settings = officialGame.getSettings();
  if (!settings) {
    console.log("  no settings, skipping");
    continue;
  }
  console.log(`  players: ${settings.players.length}`);
  if (settings.players.length !== 2) {
    console.log("  not singles, skipping regression check (informational run only)");
    continue;
  }

  const official = officialGame.getStats();
  const ours = computeDoublesStats(new SlippiGame(file));

  const checks = [
    ["conversions.length", official.conversions.length, ours.conversions.length],
    ["combos.length", official.combos.length, ours.combos.length],
    ["stocks.length", official.stocks.length, ours.stocks.length],
  ];

  // Every conversion, lined up by who it was against and when it started, so a
  // mismatch names the punish rather than an index into a list.
  const mine = new Map(ours.conversions.map((c) => [`${c.playerIndex}:${c.startFrame}`, c]));
  for (const c of official.conversions) {
    const locator = `${c.playerIndex}:${c.startFrame}`;
    const m = mine.get(locator);
    if (!m) {
      checks.push([`conversion ${locator} exists`, true, false]);
      continue;
    }
    checks.push([`conversion ${locator} moves.length`, c.moves.length, m.moves.length]);
    checks.push([`conversion ${locator} openingType`, c.openingType, m.openingType]);
    checks.push([`conversion ${locator} didKill`, c.didKill, m.didKill]);
    c.moves.forEach((mv, i) => checks.push([`conversion ${locator} moves[${i}].moveId`, mv.moveId, m.moves[i]?.moveId]));
  }

  // Every combo the same way, its move count and each entry's move: in doubles an entry's move is read off the landing
  // since 9 Nov 2026 (src/doublesKnockouts.mjs, entryMoveOf), and singles is to keep upstream's lastAttackLanded.
  const myCombos = new Map(ours.combos.map((c) => [`${c.playerIndex}:${c.startFrame}`, c]));
  for (const c of official.combos) {
    const locator = `${c.playerIndex}:${c.startFrame}`;
    const m = myCombos.get(locator);
    if (!m) {
      checks.push([`combo ${locator} exists`, true, false]);
      continue;
    }
    checks.push([`combo ${locator} moves.length`, c.moves.length, m.moves.length]);
    c.moves.forEach((mv, i) => checks.push([`combo ${locator} moves[${i}].moveId`, mv.moveId, m.moves[i]?.moveId]));
  }

  // Every field of the overall block, not a chosen few.
  official.overall.forEach((o, i) => {
    const ourO = ours.overall[i];
    for (const key of Object.keys(o)) {
      if (OURS_ONLY.has(key)) continue;
      checks.push([`overall[${i}].${key}`, show(o[key]), show(ourO?.[key])]);
    }
  });

  let mismatches = 0;
  for (const [label, expected, actual] of checks) {
    if (expected === actual) continue;
    mismatches++;
    console.log(`  DIFF ${label}: official=${expected} ours=${actual}`);
  }
  console.log(`  ${checks.length} comparisons, ${mismatches} differing`);
  console.log(mismatches === 0 ? "  ==> MATCH" : "  ==> MISMATCH (see above)");
  if (mismatches) failures++;
}

assert.equal(failures, 0, `${failures} file(s) differ from upstream`);
