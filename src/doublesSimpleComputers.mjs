// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Subclasses StockComputer / InputComputer / ActionsComputer directly from
// @slippi/slippi-js (https://github.com/project-slippi/slippi-js), licensed
// LGPL-3.0-or-later. See LICENSE.
//
// StockComputer and InputComputer are entirely per-player internally — they
// never read an "opponent" frame at all (confirmed by inspecting
// stocks.esm.js / inputs.esm.js directly) — but both are still hard-gated
// to exactly 2 players via the same getSinglesPlayerPermutationsFromSettings()
// helper ConversionComputer uses. Subclassing and overriding just `setup()`
// to build one self-paired permutation per player is sufficient and 100%
// faithful to upstream behavior for these two.
//
// ActionsComputer is also per-player for almost everything (wavedashes,
// L-cancels, attack counts, taunts, rolls) but uses the opponent's position
// for exactly one thing: tech-in-place vs tech-away classification. Upstream
// has one opponent to hand; here there are three other players, so one has to
// be chosen, per frame. It used to be a fixed proxy, the next player in turn
// order, which over 40 replays was the teching player's own teammate 30% of
// the time and the nearest opponent 35% of the time — teching "away" from
// your partner is not a fact about the game. It is now the nearest player on
// the other team who is actually on the frame, which in singles is the only
// other player, and so is upstream's own meaning.
//
// All three read a port straight off the frame they are handed, and off the
// frame before it, without checking that it is there. In singles it always
// is. In doubles a dead player's port is simply absent until they respawn,
// so each is given that player's own frames instead of the whole game's:
// see processPerPlayer below.

import { StockComputer, InputComputer, ActionsComputer } from "@slippi/slippi-js/node";
import { didDie, isDyingState } from "./doublesKnockouts.mjs";

function selfPermutations(settings) {
  const indices = settings.players.map((p) => p.playerIndex);
  return indices.map((playerIndex) => ({ playerIndex, opponentIndex: playerIndex }));
}

function proxyOpponentPermutations(settings) {
  const indices = settings.players.map((p) => p.playerIndex);
  return indices.map((playerIndex, i) => ({
    playerIndex,
    opponentIndex: indices[(i + 1) % indices.length],
  }));
}

/** Free-for-all makes everybody an opponent; teams makes the other team. */
function opposingIndices(settings) {
  const map = new Map();
  for (const player of settings.players) {
    map.set(
      player.playerIndex,
      settings.players
        .filter((other) => other.playerIndex !== player.playerIndex && (!settings.isTeams || other.teamId !== player.teamId))
        .map((other) => other.playerIndex),
    );
  }
  return map;
}

/** The nearest of `candidates` to this player, among those on the frame. */
function nearestPresent(frame, playerIndex, candidates) {
  const post = frame?.players?.[playerIndex]?.post;
  if (!post) return null;
  let best = null;
  let bestDistance = Infinity;
  for (const other of candidates) {
    const theirs = frame.players[other]?.post;
    if (!theirs) continue;
    const distance = Math.hypot((theirs.positionX ?? 0) - (post.positionX ?? 0), (theirs.positionY ?? 0) - (post.positionY ?? 0));
    if (distance < bestDistance) {
      bestDistance = distance;
      best = other;
    }
  }
  return best;
}

/**
 * Run one of upstream's computers over a frame, player by player.
 *
 * Upstream reads `frame.players[i].post` (or `.pre`) with no check that the
 * port is there, on this frame and on the one before it, because in singles
 * every port is on every frame. In doubles a port is absent for as long as
 * its player is dead, so handing these computers whole frames throws — which
 * is why they used to be given only the frames where every port was present,
 * and why they missed everything that happened while anyone was waiting to
 * respawn: 14.9% of all deaths, 9.2% of all inputs and 5.4% of all attacks,
 * measured over 40 replays.
 *
 * So each player is processed on their own frames, and is shown a history
 * holding only their own frames. A port that was absent a frame ago then
 * reads to upstream as "there is no previous frame" — a case its own code
 * already handles, since it is how the first frame of any game looks to it.
 * The view is built as the frames arrive, so it holds exactly the earlier
 * frames this player was present for, and nothing else.
 *
 * `ports` names the permutation fields whose ports must be present for the
 * player to be processed at all, and `field` which half of the frame is read.
 */
function processPerPlayer(computer, frame, run, { ports = ["playerIndex"], field = "post" } = {}) {
  const all = computer.playerPermutations;
  const frameNumber = frame?.frame;
  computer.frameViews ??= new Map();
  for (const indices of all) {
    if (!ports.every((which) => frame?.players?.[indices[which]]?.[field])) continue;
    let view = computer.frameViews.get(indices.playerIndex);
    if (!view) computer.frameViews.set(indices.playerIndex, (view = {}));
    if (frameNumber != null) view[frameNumber] = frame;
    computer.playerPermutations = [indices];
    try {
      run(frame, view, indices);
    } finally {
      computer.playerPermutations = all;
    }
  }
}

export class DoublesStockComputer extends StockComputer {
  setup(settings) {
    super.setup(settings);
    this.playerPermutations = selfPermutations(settings);
    this.state = new Map();
    this.frameViews = new Map();
    this.singles = settings.players.length <= 2;
    this.playerPermutations.forEach((indices) => this.state.set(indices, { stock: undefined }));
  }

  // Upstream closes a stock when the count of them falls. In teams that is
  // not the same event as a death: a player out of stocks can be handed one
  // by their partner, and it is the partner's count that falls, for nobody's
  // death — 68 of 1,501 falls over 120 replays, in 61 of those games, which
  // is what made the tool report 1,499 deaths where the game had 1,433. The
  // rest of the logic is upstream's, transcribed rather than called, because
  // the one line that has to change is in the middle of it.
  processFrame(frame, allFrames) {
    if (this.singles) return super.processFrame(frame, allFrames);
    processPerPlayer(this, frame, (f, view, indices) => {
      const state = this.state.get(indices);
      const post = f.players[indices.playerIndex].post;
      if (!state || !post) return;
      const before = view[post.frame - 1]?.players?.[indices.playerIndex]?.post;
      if (!state.stock) {
        if (isDyingState(post.actionStateId)) return; // still waiting to come back
        state.stock = {
          playerIndex: indices.playerIndex,
          startFrame: post.frame,
          endFrame: undefined,
          startPercent: 0,
          endPercent: undefined,
          currentPercent: 0,
          count: post.stocksRemaining,
          deathAnimation: undefined,
        };
        this.stocks.push(state.stock);
      } else if (didDie(post, before)) {
        state.stock.endFrame = post.frame;
        state.stock.endPercent = before?.percent ?? 0;
        // The state they die into. A star KO that goes on to hit the camera
        // enters as 0x6 and becomes 0x7 a few frames later, so this names
        // where the KO started, not where the animation ended up.
        state.stock.deathAnimation = post.actionStateId;
        state.stock = undefined;
      } else {
        state.stock.currentPercent = post.percent ?? 0;
      }
    });
  }
}

export class DoublesInputComputer extends InputComputer {
  setup(settings) {
    super.setup(settings);
    this.playerPermutations = selfPermutations(settings);
    this.state = new Map();
    this.frameViews = new Map();
    this.singles = settings.players.length <= 2;
    this.playerPermutations.forEach((indices) => {
      this.state.set(indices, {
        playerIndex: indices.playerIndex,
        opponentIndex: indices.opponentIndex,
        inputCount: 0,
        joystickInputCount: 0,
        cstickInputCount: 0,
        buttonInputCount: 0,
        triggerInputCount: 0,
      });
    });
  }

  processFrame(frame, allFrames) {
    if (this.singles) return super.processFrame(frame, allFrames);
    processPerPlayer(this, frame, (f, view) => super.processFrame(f, view), { field: "pre" });
  }
}

export class DoublesActionsComputer extends ActionsComputer {
  setup(settings) {
    super.setup(settings);
    this.frameViews = new Map();
    this.singles = settings.players.length <= 2;
    if (this.singles) return; // upstream already handles this correctly
    this.opposing = opposingIndices(settings);
    this.everyoneElse = new Map(settings.players.map((p) => [p.playerIndex, settings.players.map((q) => q.playerIndex).filter((i) => i !== p.playerIndex)]));
    const perms = proxyOpponentPermutations(settings);
    this.playerPermutations = perms;
    this.state = new Map();
    perms.forEach((indices) => {
      this.state.set(indices, {
        playerCounts: emptyPlayerCounts(indices.playerIndex),
        animations: [],
        actionFrameCounters: [],
        positionsY: [],
        lastLCancelStatus: 0,
        lastHandledAirDodgeEndIndex: -1,
      });
    });
  }

  // The opponent is read for tech-in vs tech-away and nothing else, and is
  // chosen fresh each frame: the nearest player on the other team who is on
  // it. Where nobody on the other team is — all of them dead at once — the
  // nearest of anybody is taken rather than the frame being thrown away,
  // since the rest of a live player's frame (their attacks, rolls and
  // wavedashes) does not depend on who is opposite them.
  processFrame(frame, allFrames) {
    if (this.singles) return super.processFrame(frame, allFrames);
    for (const indices of this.playerPermutations) {
      const opponent =
        nearestPresent(frame, indices.playerIndex, this.opposing.get(indices.playerIndex) ?? []) ??
        nearestPresent(frame, indices.playerIndex, this.everyoneElse.get(indices.playerIndex) ?? []);
      indices.opponentIndex = opponent ?? indices.playerIndex;
    }
    processPerPlayer(this, frame, (f, view) => super.processFrame(f, view), { ports: ["playerIndex", "opponentIndex"] });
  }
}

function emptyPlayerCounts(playerIndex) {
  return {
    playerIndex,
    wavedashCount: 0,
    wavelandCount: 0,
    airDodgeCount: 0,
    dashDanceCount: 0,
    spotDodgeCount: 0,
    ledgegrabCount: 0,
    rollCount: 0,
    tauntCount: 0,
    edgeCancelCount: { success: 0, slow: 0 },
    lCancelCount: { success: 0, fail: 0 },
    attackCount: {
      jab1: 0, jab2: 0, jab3: 0, jabm: 0, dash: 0, ftilt: 0, utilt: 0, dtilt: 0,
      fsmash: 0, usmash: 0, dsmash: 0, nair: 0, fair: 0, bair: 0, uair: 0, dair: 0,
    },
    grabCount: { success: 0, fail: 0 },
    groundTechCount: { in: 0, away: 0, neutral: 0, fail: 0 },
    wallTechCount: { success: 0, fail: 0 },
    throwCount: { up: 0, forward: 0, down: 0, back: 0 },
  };
}
