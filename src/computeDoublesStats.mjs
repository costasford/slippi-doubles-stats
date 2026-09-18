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
  const frames = {};
  const frameKeys = Object.keys(rawFrames)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((frameNum) => isCompletedFrame(settings.players, rawFrames[frameNum]));
  frameKeys.forEach((frameNum) => (frames[frameNum] = rawFrames[frameNum]));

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

function isCompletedFrame(players, frame) {
  if (!frame) return false;
  for (const player of players) {
    if (!frame?.players?.[player.playerIndex]?.post) return false;
  }
  return true;
}
