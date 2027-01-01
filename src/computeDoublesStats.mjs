// SPDX-License-Identifier: LGPL-3.0-or-later
// Original orchestration code for this project; see LICENSE.

import { DoublesConversionComputer } from "./doublesConversionComputer.mjs";
import { DoublesComboComputer } from "./doublesComboComputer.mjs";
import { DoublesStockComputer, DoublesInputComputer, DoublesActionsComputer } from "./doublesSimpleComputers.mjs";
import { generateDoublesOverallStats } from "./doublesOverall.mjs";
import { computeKnockouts } from "./doublesKnockouts.mjs";
import { countMagnifyingGlass, countCargoBreakouts } from "./magnifyingGlass.mjs";
import { computeFlinchlessHits } from "./doublesFlinchless.mjs";
import { Frames } from "@slippi/slippi-js";
import { packPreFrames } from "./replayFlags.mjs";
import { attachFrameReads } from "./frameReads.mjs";
import { gameResult, gameScope } from "./gameResult.mjs";
import { hitMatrix } from "./hitMatrix.mjs";
import { teamwork } from "./teamwork.mjs";
import { outnumbered } from "./outnumbered.mjs";
import { hitProvenance } from "./provenance.mjs";

/**
 * Compute full stats for a replay of any player count, doubles included.
 * Mirrors the shape of game.getStats() from @slippi/slippi-js, plus a
 * `resolution` block reporting how many hits were attacker-resolved vs left
 * genuinely open.
 *
 * `flags` is readStateFlags(file) from ./replayFlags.mjs: the post-frame flag bytes
 * slippi-js does not parse. Optional -- without them everything is computed as before --
 * but with them the magnifying glass is read from the game's own offscreen bit, which
 * finds the ticks on fighters still tumbling off the screen (src/magnifyingGlass.mjs).
 *
 * `itemCopies` is readItemCopies(file): which of a rolled-back frame's items are the final copy's, which
 * slippi-js does not say. Optional too -- without it a frame's items are every copy's.
 */
export function computeDoublesStats(game, { flags = null, itemCopies = null } = {}) {
  const settings = game.getSettings();
  if (!settings) return undefined;

  const conversionComputer = new DoublesConversionComputer();
  const comboComputer = new DoublesComboComputer();
  const stockComputer = new DoublesStockComputer();
  const inputComputer = new DoublesInputComputer();
  const actionsComputer = new DoublesActionsComputer();

  [conversionComputer, comboComputer, stockComputer, inputComputer, actionsComputer].forEach((c) => c.setup(settings));

  const rawFrames = game.getFrames();
  // What the frame cache puts on its frames, by the same function (src/frameReads.mjs): the flags and the final-copy
  // cut as given, the pre-frames off slippi-js's own, the stage its settings'. The character bytes and the four item
  // kinds' misc bytes are slippi-js's own here, which agree with the file's (.cache/debug/nocache/native.mjs over
  // D:/Slippi/doubles walks 1743-2939 step 40, 30 games carrying the record, native-doubles-1743-2940-s40.txt: 0 of
  // 1,050,559 players' posts and 0 of 10,230 items, rollback copies included, differing; the pre-frames equal in all).
  attachFrameReads(rawFrames, settings.players, { flags, characters: null, preFrames: packPreFrames(rawFrames), itemMisc: null, itemCopies, stageId: settings.stageId });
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
  // Counted from Melee's first playable frame, not from the first frame this
  // file kept.
  //
  // It used to be `lastFrameNumber - Math.min(...frameKeys) + 1`, which is the
  // span of the frames the computers were handed. That is not how long the game
  // was played for: the kept range starts at the first frame every port is
  // present on, which is the pre-game countdown at Frames.FIRST (-123), and the
  // +1 added one more on top. Upstream measures from Frames.FIRST_PLAYABLE
  // (-39), so this ran 85 frames long on every game, singles and doubles alike.
  //
  // It is the divisor for inputsPerMinute and digitalInputsPerMinute, so both
  // came out low by that fraction: over slp/pummel.slp, 107.69 against
  // upstream's 116.13, a 7.8% understatement on a short game and about 0.8% on
  // a three-minute one. The input counts themselves always matched, which is
  // what made it a pure divisor bug and easy to miss.
  const playableFrameCount = lastFrameNumber != null ? lastFrameNumber - Frames.FIRST_PLAYABLE : 0;

  const knockouts = computeKnockouts(frames, frameKeys, settings);
  const magnifyingGlass = countMagnifyingGlass(frames, frameKeys, settings);
  const cargoBreakouts = countCargoBreakouts(frames, frameKeys, settings);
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
    // Every hit the punishes count, one by one (frame, victim, attacker, damage), beside the flinchless ones: what the page's
    // game timeline colours a victim's percent by.
    punishHits: conversionComputer.punishHits,
    actionCounts,
    overall,
    gameComplete: gameEnd != null,
    // Who won and each player's stocks left, and where the game lies outside what the rules were checked on (src/gameResult.mjs).
    result: gameResult(game),
    scope: gameScope(settings),
    // Damage, hits and KOs by attacker and victim (src/hitMatrix.mjs).
    hitMatrix: hitMatrix({ conversions, flinchlessHits, knockouts, resolution: { magnifyingGlass } }),
    // Two-player punishes and each player's part in their partner's, in a teams game (src/teamwork.mjs); null outside one.
    teamwork: teamwork(conversions, settings, knockouts, flinchlessHits),
    // Each player's stretches fighting both opponents while their partner is out, in a teams game of two teams of two (src/outnumbered.mjs); null otherwise.
    outnumbered: outnumbered({ frames, frameKeys, settings, conversions, flinchlessHits }),
    resolution: {
      resolvedHitCount: conversionComputer.resolvedHitCount,
      unresolvedHitCount: conversionComputer.unresolvedHitCount,
      // Every hit's attacker by where it came from: the game's field, the record, the rules, nobody (src/provenance.mjs).
      provenance: hitProvenance(conversionComputer.methodCounts, conversionComputer.unresolvedHitCount, flinchlessHits),
      magnifyingGlass,
      cargoBreakouts,
      flinchlessHitCount: flinchlessHits.length,
      flinchlessUnresolvedCount: flinchlessHits.filter((hit) => hit.playerIndex == null).length,
      note: "unresolvedHitCount = damage frames with no clean attacker-side pairing (zero-knockback, ambiguous, or long-tail cases) — see Root Cause in the writeup. Those hits are still counted toward percent/conversion tracking, with playerIndex: null. magnifyingGlass is damage the game itself deals: a point a second charged to anyone who leaves the camera. No move carries it because no move landed it, but something did — the rule is the cause, and the resolver answers those frames with that cause and a null attacker rather than declining them, so they are not in unresolvedHitCount. Counting them as both, which is what happened before, made the unexplained pile look three and a half times bigger than it is — 206 of 288 on one held-out slice. cargoBreakouts is damage nobody dealt too: the 10% a Donkey Kong takes as the fighter on his shoulders mashes free, which the game charges him with no attacker named (src/magnifyingGlass.mjs, attachCargoBreakouts), answered the glass's way. Where either lands on the frame a player's hit does, that hit's move takes the hit's own part, the point or the 10 off it, as the game books the hitter's damage, and the glass's point counts in magnifyingGlass (withHits). flinchlessHitCount is hits that put the victim in no damage state, which are in no punish and are carried by the flinchlessHits block instead — see src/doublesFlinchless.mjs. A throw letting its victim go straight into a state no hit puts her in -- lying down or teching, nearly always -- is not one of them, nor a command throw's (a dive's into a wall bounce, a Mewtwo's side special's into a fall): the punish it belongs to carries it, and resolvedHitCount counts it (isThrowRelease).",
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
