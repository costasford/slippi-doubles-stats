// SPDX-License-Identifier: LGPL-3.0-or-later
// Original orchestration code for this project; see LICENSE.

import { DoublesConversionComputer } from "./doublesConversionComputer.mjs";
import { DoublesComboComputer } from "./doublesComboComputer.mjs";
import { DoublesStockComputer, DoublesInputComputer, DoublesActionsComputer } from "./doublesSimpleComputers.mjs";
import { generateDoublesOverallStats } from "./doublesOverall.mjs";
import { computeKnockouts } from "./doublesKnockouts.mjs";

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

  // The stock, input and action computers are upstream's own, and upstream's
  // read every port on every frame they are given, so they keep being given
  // only the frames where every port is there. The conversion and combo
  // computers are this project's, and they take the rest of the game too.
  const completeFrames = {};
  const completeKeys = frameKeys.filter((frameNum) => isCompletedFrame(settings.players, frames[frameNum]));
  completeKeys.forEach((frameNum) => (completeFrames[frameNum] = frames[frameNum]));

  for (const frameNum of frameKeys) {
    const frame = frames[frameNum];
    conversionComputer.processFrame(frame, frames);
    comboComputer.processFrame(frame, frames);
  }
  for (const frameNum of completeKeys) {
    const frame = completeFrames[frameNum];
    stockComputer.processFrame(frame, completeFrames);
    inputComputer.processFrame(frame, completeFrames);
    actionsComputer.processFrame(frame, completeFrames);
  }

  const conversions = conversionComputer.fetch();
  const combos = comboComputer.fetch();
  const stocks = stockComputer.fetch();
  const inputs = inputComputer.fetch();
  const actionCounts = actionsComputer.fetch();

  const lastFrameNumber = frameKeys[frameKeys.length - 1];
  const playableFrameCount = lastFrameNumber != null ? lastFrameNumber - Math.min(...frameKeys) + 1 : 0;

  const knockouts = computeKnockouts(frames, frameKeys, settings);
  const overall = generateDoublesOverallStats({ settings, inputs, conversions, playableFrameCount, knockouts });
  const gameEnd = game.getGameEnd();

  return {
    lastFrame: lastFrameNumber,
    playableFrameCount,
    stocks,
    conversions,
    combos,
    knockouts,
    actionCounts,
    overall,
    gameComplete: gameEnd != null,
    resolution: {
      resolvedHitCount: conversionComputer.resolvedHitCount,
      unresolvedHitCount: conversionComputer.unresolvedHitCount,
      note: "unresolvedHitCount = damage frames with no clean attacker-side pairing (zero-knockback, ambiguous, or long-tail cases) — see Root Cause in the writeup. Those hits are still counted toward percent/conversion tracking, with playerIndex: null.",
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
