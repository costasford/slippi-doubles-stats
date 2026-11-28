// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Adapted from @slippi/slippi-js (https://github.com/project-slippi/slippi-js),
// common/stats/combos.esm.js — Copyright (c) Project Slippi contributors,
// licensed LGPL-3.0-or-later. This file is a derivative work distributed
// under the same license; see LICENSE.
//
// Doubles-aware combo computer. Same restructuring as
// doublesConversionComputer.mjs — per-victim state, per-hit attacker
// resolution instead of a fixed permutation — applied to
// @slippi/slippi-js's ComboComputer / handleComboCompute.

import { isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken, isTeching, isDown, isDead, Timers } from "@slippi/slippi-js";
import { didDie, lostStock, entryReadOf, sameMoveLabel, entryNamedByBody, joinReadOf } from "./doublesKnockouts.mjs";
import { resolveAttacker } from "./resolveAttacker.mjs";
import { openerAtStart, openWithFirstHit } from "./punishOpener.mjs";
import { hitDamage, dealtMoveDamage } from "./magnifyingGlass.mjs";
import { isThrowRelease, releaseThrowOf } from "./doublesFlinchless.mjs";

export class DoublesComboComputer {
  playerIndices = [];
  characterByIndex = new Map();
  combos = [];
  state = new Map();
  settings;

  setup(settings) {
    this.settings = settings;
    this.playerIndices = settings.players.map((p) => p.playerIndex);
    this.characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    this.combos = [];
    this.state = new Map();
    this.playerIndices.forEach((victimIndex) => {
      this.state.set(victimIndex, {
        combo: undefined,
        move: undefined,
        resetCounter: 0,
        lastHitAnimation: undefined,
        lastAttackerIndex: undefined,
      });
    });
  }

  processFrame(frame, allFrames) {
    this.playerIndices.forEach((victimIndex) => {
      const state = this.state.get(victimIndex);
      if (state) {
        handleDoublesComboCompute(allFrames, state, victimIndex, this.playerIndices, this.characterByIndex, frame, this.combos, this.settings);
      }
    });
  }

  fetch() {
    return this.combos;
  }
}

function handleDoublesComboCompute(frames, state, victimIndex, playerIndices, characterByIndex, frame, combos, settings) {
  const currentFrameNumber = frame.frame;
  // Nothing to compute for a player who isn't on this frame: they are dead and
  // waiting to respawn (see computeDoublesStats).
  const victimFrame = frame.players[victimIndex]?.post;
  if (!victimFrame) return false;
  const prevFrameNumber = currentFrameNumber - 1;
  const prevFrame = frames[prevFrameNumber];
  const prevPrevFrame = frames[currentFrameNumber - 2];
  const prevVictimFrame = prevFrame ? prevFrame.players[victimIndex]?.post : undefined;

  const victimStateId = victimFrame.actionStateId;
  const victimIsDamaged = isDamaged(victimStateId);
  const victimIsGrabbed = isGrabbed(victimStateId);
  const victimIsCommandGrabbed = isCommandGrabbed(victimStateId);
  // A player being thrown counts as a target with three or more players, the
  // same as in doublesConversionComputer — hitting the opponent your partner
  // is throwing is ordinary doubles play, and a combo shouldn't end or skip a
  // hit because of it. Two players keep upstream's reading.
  const victimIsThrown = playerIndices.length > 2 && ((victimStateId >= 0xef && victimStateId <= 0xf2) || (victimStateId >= 271 && victimStateId <= 274));
  const damageTaken = prevVictimFrame ? calcDamageTaken(victimFrame, prevVictimFrame) : 0;
  // A throw letting its victim go straight into no state of being hit, as in doublesConversionComputer (isThrowRelease;
  // SDS_NO_RELEASE_IN_PUNISH=1).
  const victimLetGo = playerIndices.length > 2 && isThrowRelease(victimFrame, prevVictimFrame, { frames, frameNumber: currentFrameNumber, playerIndex: victimIndex });

  let resolved = null;
  if (damageTaken && (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed || victimIsThrown || victimLetGo)) {
    resolved = resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, currentFrameNumber);
  }
  // See doublesConversionComputer.mjs for why self-damage (resolved.method
  // === "self") is excluded from attacker attribution here even though
  // it's a real, known cause: an attacker equal to the victim would
  // corrupt combo.playerIndex/lastHitBy semantics the same way.
  const attributed = resolved && resolved.index != null && resolved.index !== victimIndex ? resolved : null;

  // New-move detection mirrors upstream, including when it runs.
  //
  // Upstream evaluates this on EVERY frame, before it looks at whether the
  // victim took damage, because its attacker is fixed by the permutation it is
  // walking. Ours is resolved per hit, so this block used to sit inside
  // `if (attributed)` -- and `attributed` is only ever set on a damage frame.
  // The reset therefore never saw the frames between two hits, which is where
  // the attacker's animation actually changes, so lastHitAnimation stayed set
  // and every repetition of one move collapsed into a single move entry.
  //
  // slp/pummel.slp shows it plainly: ten pummels came out as one move with
  // hitCount 10 and damage 21.45, where upstream lists ten entries and the
  // staling is visible across them (3, 2.73, 2.49, 2.28 ... 1.65). Between
  // pummels the attacker passes through CatchWait, which is exactly the
  // animation change this test is for. It also read successfulConversions as
  // 0 of 1 against upstream's 1 of 1, since that asks for more than one move.
  //
  // With nobody attributed this frame, the animation followed is the last
  // attacker's -- state.lastAttackerIndex -- which is the closest thing here to
  // upstream's fixed attacker, and is the player whose move the open entry
  // belongs to anyway.
  if (attributed && !frame.players[attributed.index]?.post) return false;
  const trackedIdx = attributed ? attributed.index : state.lastAttackerIndex;
  const trackedFrame = trackedIdx != null ? frame.players[trackedIdx]?.post : undefined;
  if (trackedFrame) {
    // The attacker can be absent from the frame before this one, having been
    // waiting to respawn and come back on it (see computeDoublesStats).
    const prevAttackerFrame = prevFrame ? prevFrame.players[trackedIdx]?.post : undefined;
    const actionChangedSinceHit = trackedFrame.actionStateId !== state.lastHitAnimation || (attributed != null && attributed.index !== state.lastAttackerIndex);
    const actionCounter = trackedFrame.actionStateCounter;
    const prevActionCounter = prevAttackerFrame ? prevAttackerFrame.actionStateCounter : 0;
    const actionFrameCounterReset = actionCounter < prevActionCounter;
    if (actionChangedSinceHit || actionFrameCounterReset) {
      state.lastHitAnimation = undefined;
    }
  }

  if (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed || victimIsThrown || victimLetGo) {
    if (!state.combo) {
      // Opened as a conversion is (src/punishOpener.mjs): a grab's catcher, else its first named hit.
      const opener = openerAtStart(frames, currentFrameNumber, victimIndex, playerIndices, settings, attributed, victimIsGrabbed || victimIsCommandGrabbed);
      state.combo = {
        playerIndex: victimIndex,
        startFrame: currentFrameNumber,
        endFrame: undefined,
        startPercent: prevVictimFrame ? (prevVictimFrame.percent ?? 0) : 0,
        currentPercent: victimFrame.percent ?? 0,
        endPercent: undefined,
        moves: [],
        didKill: false,
        lastHitBy: attributed ? attributed.index : null,
        openerIndex: opener ? opener.index : null,
        openerMethod: opener ? opener.method : null,
        // Who the game would credit a KO to if this ends in one: the last
        // player to have hit them, which in doubles is often not the player
        // the combo belongs to. Same field, same reason, as in
        // doublesConversionComputer.
        killedBy: attributed ? attributed.index : null,
      };
      combos.push(state.combo);
    }
    if (damageTaken) {
      openWithFirstHit(state.combo, attributed, playerIndices);
      // The landing's move in doubles, and what hit where it names none, as a punish's entry reads them; and a labelled
      // entry taking in only the hits that read as it does (src/doublesConversionComputer.mjs, the same lines).
      // An attributed hit whose entry is nobody's opens one of its own (23 Nov 2026, nobody-rejoin): an unattributed hit
      // pushes a nobody entry and leaves lastHitAnimation standing where the last attacker's state has not changed, so
      // his next hit in that state joined the nobody entry (read off the code by the review of join-reread, workflow
      // join-reread-review; OUTSTANDING.md 7a, "An attributed hit after nobody's opens its own entry — built").
      // Doubles only; SDS_NO_NOBODY_REJOIN=1 turns it off.
      // A throw's release named by its throw, joining that throw's open entry, as in doublesConversionComputer
      // (releaseThrowOf).
      const releaseMove = victimLetGo && attributed ? releaseThrowOf(frames, currentFrameNumber, victimIndex, attributed.index) : null;
      const releaseJoins = releaseMove != null && state.move?.playerIndex === attributed.index && state.move.moveId === releaseMove && !state.move.moveLabel;
      const opens = releaseMove != null ? !releaseJoins : !!attributed && (state.lastHitAnimation == null || (playerIndices.length > 2 && state.move?.playerIndex === null && process.env.SDS_NO_NOBODY_REJOIN !== "1"));
      // And an entry a thrown body named, likewise (entryNamedByBody, 22 Nov 2026; the marker kept on the computer's state,
      // off the entry, so the report is unchanged in shape).
      const joins = releaseMove == null && !!attributed && !opens && (!!state.move?.moveLabel || state.moveByBody === state.move) && state.move?.playerIndex === attributed.index;
      // And every other hit that would join, read again, opening an entry where its reading names another move, unless
      // that reading is only the attacker's field standing (joinReadOf, 22 Nov 2026; SDS_NO_JOIN_REREAD=1).
      const rejoin = releaseMove == null && !!attributed && !opens && !joins && state.move?.playerIndex === attributed.index ? joinReadOf(frames, currentFrameNumber, victimIndex, attributed.index, playerIndices, characterByIndex, state.move) : null;
      const read = releaseMove != null ? { moveId: releaseMove } : opens || joins ? entryReadOf(frames, currentFrameNumber, victimIndex, attributed.index, playerIndices, characterByIndex) : rejoin;
      if (opens || rejoin || (joins && (read.moveId !== state.move.moveId || !sameMoveLabel(read.moveLabel, state.move.moveLabel)))) {
        state.move = {
          playerIndex: attributed.index,
          attackerMethod: attributed.method,
          frame: currentFrameNumber,
          moveId: read.moveId,
          hitCount: 0,
          damage: 0,
        };
        if (read.moveLabel) state.move.moveLabel = read.moveLabel;
        state.moveByBody = entryNamedByBody(frames, currentFrameNumber, victimIndex, attributed.index, playerIndices, characterByIndex, read.moveId) ? state.move : undefined;
        state.combo.moves.push(state.move);
      } else if (!attributed && (!state.move || state.move.playerIndex !== null)) {
        state.move = { playerIndex: null, attackerMethod: null, frame: currentFrameNumber, moveId: null, hitCount: 0, damage: 0 };
        state.combo.moves.push(state.move);
      }
      if (state.move) {
        state.move.hitCount += 1;
        // A player's move takes the hit's own part, as in doublesConversionComputer.
        state.move.damage += attributed && playerIndices.length > 2 && dealtMoveDamage() ? hitDamage(victimFrame, prevVictimFrame) : damageTaken;
      }
      if (attributed) {
        // An attacker absent from the frame before -- waiting to respawn -- has no entry there to read, as the
        // conversion computer's same line guards (27 Nov 2026: this one would have thrown on it; whether any replay
        // credits a hit to a fighter absent the frame before was not measured).
        const prevAttackerFrame = prevFrame ? prevFrame.players[attributed.index]?.post : undefined;
        state.lastHitAnimation = prevAttackerFrame ? prevAttackerFrame.actionStateId : undefined;
        state.lastAttackerIndex = attributed.index;
      }
      if (state.combo.lastHitBy == null && attributed) {
        state.combo.lastHitBy = attributed.index;
      }
      if (attributed) state.combo.killedBy = attributed.index;
    }
  }

  if (!state.combo) return;

  const victimIsTeching = isTeching(victimStateId);
  const victimIsDowned = isDown(victimStateId);
  // The death, not the fall in the stock count that usually accompanies it:
  // see didDie, and the note on the same line in the conversion computer.
  const victimDied = prevVictimFrame && (playerIndices.length > 2 ? didDie : lostStock)(victimFrame, prevVictimFrame);
  const victimIsDying = isDead(victimStateId);
  if (!victimDied) {
    state.combo.currentPercent = victimFrame.percent ?? 0;
  }
  if (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed || victimIsThrown || victimIsTeching || victimIsDowned || victimIsDying) {
    state.resetCounter = 0;
  } else {
    state.resetCounter += 1;
  }

  let shouldTerminate = false;
  if (victimDied) {
    state.combo.didKill = true;
    shouldTerminate = true;
  }
  if (state.resetCounter > Timers.COMBO_STRING_RESET_FRAMES) {
    shouldTerminate = true;
  }
  if (shouldTerminate) {
    state.combo.endFrame = victimFrame.frame;
    state.combo.endPercent = prevVictimFrame ? (prevVictimFrame.percent ?? 0) : 0;
    state.combo = undefined;
    state.move = undefined;
    state.lastAttackerIndex = undefined;
  }
}
