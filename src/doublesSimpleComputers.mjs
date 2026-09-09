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
// for exactly one thing: tech-in-place vs tech-away classification. Rather
// than reimplement its ~150-line handleActionCompute to resolve a dynamic
// per-frame nearest opponent, this pairs each player with a fixed proxy
// (the next player in turn order) for that one sub-stat. Everything else in
// ActionsComputer is unaffected and fully correct. This is a known,
// documented simplification — flagged in the CLI output.

import { StockComputer, InputComputer, ActionsComputer } from "@slippi/slippi-js/node";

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

export class DoublesStockComputer extends StockComputer {
  setup(settings) {
    super.setup(settings);
    this.playerPermutations = selfPermutations(settings);
    this.state = new Map();
    this.playerPermutations.forEach((indices) => this.state.set(indices, { stock: undefined }));
  }
}

export class DoublesInputComputer extends InputComputer {
  setup(settings) {
    super.setup(settings);
    this.playerPermutations = selfPermutations(settings);
    this.state = new Map();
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
}

export class DoublesActionsComputer extends ActionsComputer {
  setup(settings) {
    super.setup(settings);
    if (settings.players.length <= 2) return; // upstream already handles this correctly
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
