// SPDX-License-Identifier: LGPL-3.0-or-later
// Original orchestration code for this project; see LICENSE.

import { DoublesConversionComputer } from "./doublesConversionComputer.mjs";
import { DoublesComboComputer } from "./doublesComboComputer.mjs";
import { DoublesStockComputer, DoublesInputComputer, DoublesActionsComputer } from "./doublesSimpleComputers.mjs";
import { generateDoublesOverallStats } from "./doublesOverall.mjs";
import { computeKnockouts } from "./doublesKnockouts.mjs";
import { countMagnifyingGlass } from "./magnifyingGlass.mjs";
import { computeFlinchlessHits } from "./doublesFlinchless.mjs";

/**
 * Compute full stats for a replay of any player count, doubles included.
 * Mirrors the shape of game.getStats() from @slippi/slippi-js, plus a
 * `resolution` block reporting how many hits were attacker-resolved vs left
 * genuinely open.
 */
export function computeDoublesStats(game) {
  const settings = game.getSettings();
  if (!settings) return undefined;

  const conversionComputer = new DoublesConversionComputer();
  const comboComputer = new DoublesComboComputer();
  const stockComputer = new DoublesStockComputer();
  const inputComputer = new DoublesInputComputer();
  const actionsComputer = new DoublesActionsComputer();

  [conversionComputer, comboComputer, stockComputer, inputComputer, actionsComputer].forEach((c) => c.setup(settings));

  const rawFrames = game.getFrames();
  // Only keep frames that are complete for every player — mirrors upstream's
  // FINALIZED_FRAME semantics. getFrames() can include partially-populated
  // frames (e.g. during the pre-game countdown before every port has
  // spawned in), and computers here look back at frames[frameNum - 1]
  // directly, so a "previous frame" must never be a partial one.
  //
  // In doubles that rule throws away the game. A port has no data on a frame
  // for two quite different reasons: it hasn't spawned in yet, which is what
  // upstream is guarding against, or its player is dead and waiting to come
  // back, which in doubles is a normal part of play with three others still
  // fighting. Requiring all four ports drops 12.7% of frames and 7.5% of all
  // hits over 40 real replays, along with the deaths in them — the whole of
  // the gap between the KOs counted here and the game's own.
  //
  // The two are told apart by when they happen: nobody can die before
  // everyone has spawned, so every port missing before the first fully
  // populated frame hasn't spawned, and every port missing after it is dead.
  // Singles keeps upstream's rule exactly, so the parity the regression test
  // measures is untouched.
  const frames = {};
  const keys = Object.keys(rawFrames)
    .map(Number)
    .sort((a, b) => a - b);
  const started = settings.players.length > 2 ? keys.find((frameNum) => isCompletedFrame(settings.players, rawFrames[frameNum])) : null;
  const frameKeys = keys.filter((frameNum) =>
    started != null ? frameNum >= started && anyPlayerPresent(settings.players, rawFrames[frameNum]) : isCompletedFrame(settings.players, rawFrames[frameNum]),
  );
  frameKeys.forEach((frameNum) => (frames[frameNum] = rawFrames[frameNum]));

  // Every computer now sees every frame. The stock, input and action
  // computers are upstream's own, and upstream's read every port on every
  // frame they are handed; they used to be given only the frames where all
  // of them were there, which cost 14.9% of deaths, 9.2% of inputs and 5.4%
  // of attacks — everything that happened while anybody was waiting to
  // respawn. src/doublesSimpleComputers.mjs now walks them player by player
  // instead, so an absent port is skipped rather than crashing or blanking
  // the frame for everyone else.
  for (const frameNum of frameKeys) {
    const frame = frames[frameNum];
    conversionComputer.processFrame(frame, frames);
    comboComputer.processFrame(frame, frames);
    stockComputer.processFrame(frame, frames);
    inputComputer.processFrame(frame, frames);
    actionsComputer.processFrame(frame, frames);
  }

  const conversions = conversionComputer.fetch();
  const combos = comboComputer.fetch();
  const stocks = stockComputer.fetch();
  const inputs = inputComputer.fetch();
  const actionCounts = actionsComputer.fetch();

  const lastFrameNumber = frameKeys[frameKeys.length - 1];
  const playableFrameCount = lastFrameNumber != null ? lastFrameNumber - Math.min(...frameKeys) + 1 : 0;

  const knockouts = computeKnockouts(frames, frameKeys, settings);
  const magnifyingGlass = countMagnifyingGlass(frames, frameKeys, settings);
  const flinchlessHits = computeFlinchlessHits(frames, frameKeys, settings);
  const overall = generateDoublesOverallStats({ settings, inputs, conversions, playableFrameCount, knockouts, flinchlessHits });
  const gameEnd = game.getGameEnd();

  return {
    lastFrame: lastFrameNumber,
    playableFrameCount,
    stocks,
    conversions,
    combos,
    knockouts,
    flinchlessHits,
    actionCounts,
    overall,
    gameComplete: gameEnd != null,
    resolution: {
      resolvedHitCount: conversionComputer.resolvedHitCount,
      unresolvedHitCount: conversionComputer.unresolvedHitCount,
      magnifyingGlass,
      flinchlessHitCount: flinchlessHits.length,
      flinchlessUnresolvedCount: flinchlessHits.filter((hit) => hit.playerIndex == null).length,
      note: "unresolvedHitCount = damage frames with no clean attacker-side pairing (zero-knockback, ambiguous, or long-tail cases) — see Root Cause in the writeup. Those hits are still counted toward percent/conversion tracking, with playerIndex: null. magnifyingGlass is damage nobody dealt: a point a second charged to anyone who leaves the camera, which no move carries because no move landed it — see src/magnifyingGlass.mjs. It is not in unresolvedHitCount: the resolver answers those frames with no attacker and the mechanic's name rather than declining them, so they are a fact about the game and not a gap in this tool. Counting them as both, which is what happened before, made the unexplained pile look three and a half times bigger than it is — 206 of 288 on one held-out slice. flinchlessHitCount is hits that put the victim in no damage state, which are in no punish and are carried by the flinchlessHits block instead — see src/doublesFlinchless.mjs.",
    },
  };
}

/** Has any port data on this frame — the rest are dead, once the game has started. */
function anyPlayerPresent(players, frame) {
  if (!frame) return false;
  return players.some((player) => frame?.players?.[player.playerIndex]?.post);
}

function isCompletedFrame(players, frame) {
  if (!frame) return false;
  for (const player of players) {
    if (!frame?.players?.[player.playerIndex]?.post) return false;
  }
  return true;
}
