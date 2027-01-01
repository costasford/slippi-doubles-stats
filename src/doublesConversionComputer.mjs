// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Adapted from @slippi/slippi-js (https://github.com/project-slippi/slippi-js),
// common/stats/conversions.esm.js — Copyright (c) Project Slippi contributors,
// licensed LGPL-3.0-or-later. This file is a derivative work distributed
// under the same license; see LICENSE.
//
// Doubles-aware conversion computer.
//
// Ported from @slippi/slippi-js's ConversionComputer / handleConversionCompute
// (common/stats/conversions.esm.js), restructured around one state slot per
// VICTIM instead of one per fixed (player, opponent) permutation. The
// original assumes a single, unchanging opponent identity per slot — true
// by construction in singles, false in doubles (a punish can be started by
// one player and finished by their teammate). Attacker identity is now
// resolved per hit via resolveAttacker() instead of being baked into the
// permutation.
//
// Known, deliberate divergence from upstream: when a hit can't be resolved
// to a specific attacker (zero-knockback, ambiguous pairing), the move is
// still recorded — the conversion/percent/reset-timer bookkeeping doesn't
// need an attacker identity — but with playerIndex: null and
// attackerMethod: null, rather than guessing. See Root Cause / Possible
// fixes in the writeup for why forcing an attribution there is unsafe.

import { isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken, isInControl, Timers } from "@slippi/slippi-js";
import { didDie, lostStock, entryReadOf, sameMoveLabel, entryNamedByBody, joinReadOf } from "./doublesKnockouts.mjs";
import { resolveAttacker } from "./resolveAttacker.mjs";
import { openerAtStart, openWithFirstHit } from "./punishOpener.mjs";
import { hitDamage, dealtMoveDamage } from "./magnifyingGlass.mjs";
import { isThrowRelease, releaseThrowOf } from "./doublesFlinchless.mjs";

export class DoublesConversionComputer {
  playerIndices = [];
  characterByIndex = new Map();
  conversions = [];
  state = new Map();
  metadata = { lastEndFrameByOppIdx: {} };
  settings;
  unresolvedHitCount = 0;
  resolvedHitCount = 0;
  // Every answer by the rule that gave it, a hit nobody dealt included (src/provenance.mjs reads it).
  methodCounts = {};
  // Every hit a punish counts, in order: its frame, victim, attacker (null where nobody is named) and the damage its move
  // entry takes for it -- the entries' own figures, hit by hit, for the page's game timeline (31 Dec 2026). Recorded
  // beside the entries; nothing reads it back.
  punishHits = [];

  setup(settings) {
    this.settings = settings;
    this.playerIndices = settings.players.map((p) => p.playerIndex);
    this.characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    this.conversions = [];
    this.state = new Map();
    this.metadata = { lastEndFrameByOppIdx: {} };
    this.unresolvedHitCount = 0;
    this.resolvedHitCount = 0;
    this.methodCounts = {};
    this.punishHits = [];
    this.playerIndices.forEach((victimIndex) => {
      this.state.set(victimIndex, {
        conversion: undefined,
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
        handleDoublesConversionCompute(allFrames, state, victimIndex, this.playerIndices, this.characterByIndex, frame, this.conversions, this);
      }
    });
  }

  fetch() {
    this._populateConversionTypes();
    return this.conversions;
  }

  // Opened by its victim's own teammate, in a teams game: by the opener, else the first move's player, as
  // src/doublesOverall.mjs buckets it.
  _friendly(conversion) {
    if (!this.settings?.isTeams || process.env.SDS_NO_RATIO_OPPONENTS_ONLY === "1") return false;
    const opener = (Object.hasOwn(conversion, "openerIndex") ? conversion.openerIndex : conversion.lastHitBy) ?? conversion.moves[0]?.playerIndex;
    if (opener == null) return false;
    const team = (i) => this.settings.players.find((p) => p.playerIndex === i)?.teamId;
    return team(opener) != null && team(opener) === team(conversion.playerIndex);
  }

  _populateConversionTypes() {
    const conversionsToHandle = this.conversions.filter((c) => c.openingType === "unknown");
    const groupedByStartFrame = {};
    conversionsToHandle.forEach((c) => {
      (groupedByStartFrame[c.startFrame] ??= []).push(c);
    });
    const sortedConversions = Object.values(groupedByStartFrame).sort((a, b) => (a[0]?.startFrame ?? 0) - (b[0]?.startFrame ?? 0));
    sortedConversions.forEach((convs) => {
      // A trade is two players hitting each other. Upstream reads it off the
      // clock — two punishes starting on the same frame — which in singles
      // can only be that, since there is nobody else to have thrown either
      // hit. With four players on the stage it is usually something else: one
      // attack that caught both opponents, or two unrelated hits that landed
      // on the same frame in different parts of the stage. Over 200 replays
      // 669 conversions were called trades and only 274 of them were, 120
      // being one attack catching both and 272 unrelated. So it asks what a
      // trade actually requires: that each punish was opened by the player
      // the other one is against. In singles that is true of every
      // same-frame pair, so nothing there changes.
      const openedBy = new Map(convs.map((c) => [c, Object.hasOwn(c, "openerIndex") ? c.openerIndex : c.lastHitBy]));
      const traded = new Map();
      for (const a of convs) {
        for (const b of convs) {
          if (a === b) continue;
          if (openedBy.get(a) === b.playerIndex && openedBy.get(b) === a.playerIndex) {
            // Which punish traded with which, and not merely that both did.
            // Whoever reads these back has no way to work the pairing out
            // again: beneficialTradeRatio used to line a player's trades up
            // against their opponents' by position in the list, which over 60
            // games picked a different punish than the one that actually
            // traded on 26.6% of pairings, and flipped the verdict on 48% of
            // those. A victim and a start frame name a punish uniquely.
            if (!traded.has(a)) traded.set(a, { playerIndex: b.playerIndex, startFrame: b.startFrame });
            if (!traded.has(b)) traded.set(b, { playerIndex: a.playerIndex, startFrame: a.startFrame });
          }
        }
      }
      convs.forEach((conversion) => {
        // A punish its victim's own teammate opened is friendly fire, which the opening-type ratios
        // leave out (src/doublesOverall.mjs); nor does it make an answer to it a counter hit. 35 of 491
        // counter-attacks over walk 0-17 of the second set were typed so only by one (the review of 7 Nov
        // 2026, .cache/debug/refute-defs/ratio-opponents/check-combo.mjs). SDS_NO_RATIO_OPPONENTS_ONLY=1
        // turns it off with the ratios' filter.
        if (!this._friendly(conversion)) this.metadata.lastEndFrameByOppIdx[conversion.playerIndex] = conversion.endFrame;
        if (traded.has(conversion)) {
          conversion.openingType = "trade";
          conversion.tradedWith = traded.get(conversion);
          return;
        }
        const moves = conversion.moves;
        const lastMove = moves[moves.length - 1];
        // A punish with no move is typed by its opener, where it has one (a grab that landed nothing,
        // src/punishOpener.mjs). Read by the victim, as upstream reads it, it compared the punish's own
        // end with its own start and was always a counter-attack (the same review).
        const answerer = lastMove ? lastMove.playerIndex : this.playerIndices.length > 2 && conversion.openerIndex != null ? conversion.openerIndex : conversion.playerIndex;
        const oppEndFrame = this.metadata.lastEndFrameByOppIdx[answerer];
        const isCounterAttack = oppEndFrame && oppEndFrame > conversion.startFrame;
        conversion.openingType = isCounterAttack ? "counter-attack" : "neutral-win";
      });
    });
  }
}

function handleDoublesConversionCompute(frames, state, victimIndex, playerIndices, characterByIndex, frame, conversions, computer) {
  const currentFrameNumber = frame.frame;
  // A port with no data on this frame is a player waiting to respawn — the
  // frames they are absent for are kept now, since the other three are still
  // playing (see computeDoublesStats). There is nothing to compute for the
  // player who isn't there.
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
  // A player being thrown is none of those three, and with three or more
  // players they are a target like any other: hitting the opponent your
  // partner is throwing is ordinary play, and that damage belonged to nobody
  // here. Over 357 games carrying the game's own record it comes to 3,602% of
  // damage dealt, up to 35 in a single game for one player.
  //
  // Two players keeps upstream's reading, where a thrown player is nobody's
  // target and only the throw itself — which lands its damage after they have
  // left the thrown state — counts. That is not merely for parity's sake: the
  // one singles replay in the fixtures where this changes anything is Sheik
  // against the Ice Climbers, where Nana is a third body on the field and hit
  // Popo for 6% while he was being thrown. Whether that is Sheik's damage is
  // exactly the question this rule answers differently for doubles, and it is
  // upstream's to answer for singles. ThrownF* 239-242, and 271-274 off Donkey
  // Kong's shoulders.
  const victimIsThrown = playerIndices.length > 2 && ((victimStateId >= 0xef && victimStateId <= 0xf2) || (victimStateId >= 271 && victimStateId <= 274));
  const damageTaken = prevVictimFrame ? calcDamageTaken(victimFrame, prevVictimFrame) : 0;
  // And a throw letting its victim go straight into no state of being hit, lying down or teching: the punish the throw
  // belongs to carries its damage (src/doublesFlinchless.mjs, isThrowRelease; 27 Nov 2026, the owner's word). Doubles
  // only, as the thrown gate is; SDS_NO_RELEASE_IN_PUNISH=1 turns it off.
  const victimLetGo = playerIndices.length > 2 && isThrowRelease(victimFrame, prevVictimFrame, { frames, frameNumber: currentFrameNumber, playerIndex: victimIndex });

  // Resolve who (if anyone) hit this victim on this frame, before we touch
  // any per-attacker animation bookkeeping.
  let resolved = null;
  if (damageTaken && (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed || victimIsThrown || victimLetGo)) {
    resolved = resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, currentFrameNumber);
    // Three outcomes, not two. A hit with an attacker is resolved; a hit
    // nobody dealt is neither resolved nor unresolved and is reported in the
    // magnifyingGlass block instead, where it used to be counted twice --
    // once there and once as a hit this could not explain.
    if (resolved?.index != null) computer.resolvedHitCount++;
    else if (!resolved) computer.unresolvedHitCount++;
    if (resolved) computer.methodCounts[resolved.method] = (computer.methodCounts[resolved.method] ?? 0) + 1;
  }
  // Self-damage (resolved.method === "self") is a real, known cause — it
  // counts toward resolvedHitCount above — but it isn't a valid "attacker"
  // for conversion/opening/kill bookkeeping below: a conversion's
  // playerIndex is already the victim, so an attacker equal to the victim
  // would corrupt the "opening against an opponent" invariant
  // generateDoublesOverallStats relies on (it would inflate some other
  // player's conversionCount with an opening they had nothing to do with).
  // Treat it like an unresolved hit for every purpose below.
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
    if (!state.conversion) {
      // A punish that opens with a grab opens on a frame with no damage, where no attacker is
      // resolved, so in doubles it had no opener and counted in nobody's openings. Its catcher opens
      // it, or else its first named hit (src/punishOpener.mjs). Only the opener: lastHitBy and
      // killedBy, which the kill credit reads, still wait for a hit.
      const opener = openerAtStart(frames, currentFrameNumber, victimIndex, playerIndices, computer.settings, attributed, victimIsGrabbed || victimIsCommandGrabbed);
      state.conversion = {
        playerIndex: victimIndex,
        lastHitBy: attributed ? attributed.index : null,
        openerIndex: opener ? opener.index : null,
        openerMethod: opener ? opener.method : null,
        startFrame: currentFrameNumber,
        endFrame: undefined,
        startPercent: prevVictimFrame ? (prevVictimFrame.percent ?? 0) : 0,
        currentPercent: victimFrame.percent ?? 0,
        endPercent: undefined,
        moves: [],
        didKill: false,
        // Who the game would credit the KO to if this punish ends in one: the
        // last player to have hit them. Melee reads one slot at a death, the
        // fighter's x18c4_source_ply (the replays' lastHitBy), and that is
        // whoever landed the last hit — where lastHitBy above is the player
        // the punish is attributed to, which is upstream's meaning and the
        // one the opening-type ratios want. In singles they are usually the
        // same player. In doubles they are not: over the first 200 replays
        // the two disagree on 646 of 2,022 kills, a partner having finished
        // somebody else's punish.
        killedBy: attributed ? attributed.index : null,
        openingType: "unknown",
      };
      conversions.push(state.conversion);
    }
    if (damageTaken) {
      openWithFirstHit(state.conversion, attributed, playerIndices);
      // An attributed hit whose entry is nobody's opens one of its own (23 Nov 2026, nobody-rejoin): an unattributed hit
      // pushes a nobody entry and leaves lastHitAnimation standing where the last attacker's state has not changed, so
      // his next hit in that state joined the nobody entry (read off the code by the review of join-reread, workflow
      // join-reread-review; OUTSTANDING.md 7a, "An attributed hit after nobody's opens its own entry — built").
      // Doubles only; SDS_NO_NOBODY_REJOIN=1 turns it off.
      // A throw's release (victimLetGo) is named by the throw it lets go from and joins its attacker's entry of that
      // throw where that is the open one, else opens one (releaseThrowOf in src/doublesFlinchless.mjs, 27 Nov 2026: a
      // Nana's release read by Popo's field otherwise). null leaves it to the reading below.
      const releaseMove = victimLetGo && attributed ? releaseThrowOf(frames, currentFrameNumber, victimIndex, attributed.index) : null;
      const releaseJoins = releaseMove != null && state.move?.playerIndex === attributed.index && state.move.moveId === releaseMove && !state.move.moveLabel;
      const opens = releaseMove != null ? !releaseJoins : !!attributed && (state.lastHitAnimation == null || (playerIndices.length > 2 && state.move?.playerIndex === null && process.env.SDS_NO_NOBODY_REJOIN !== "1"));
      // A labelled entry takes in only the hits that read as it does (19 Nov 2026): an entry gathers every hit landed
      // while its attacker stays in one state, whatever landed them, and a label names one thing -- three bombs and the
      // down aerial he threw them out of read "Bomb x4: 23%" (the second set's walk 147 f4997-f5010; the review of the
      // label build, its #17). So a hit that would join an entry carrying a label is read again, and opens an entry of
      // its own where its move or its label differs. An entry with no label gathers as it always has *(superseded 22 Nov
      // 2026: every joined hit is read again, below; joinReadOf)*.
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
          // In doubles the landing's move as the KO reads it, not the raw field (src/doublesKnockouts.mjs, entryMoveOf;
          // SDS_NO_PUNISH_MOVE_BOOKED=1 reads the field).
          moveId: read.moveId,
          hitCount: 0,
          damage: 0,
        };
        // Where the landing names no move, in doubles: what hit -- a grab release, a powershield's reflection, an item
        // (src/doublesKnockouts.mjs, entryLabelOf; SDS_NO_PUNISH_LABELS=1 turns it off). Set only where there is one.
        if (read.moveLabel) state.move.moveLabel = read.moveLabel;
        state.moveByBody = entryNamedByBody(frames, currentFrameNumber, victimIndex, attributed.index, playerIndices, characterByIndex, read.moveId) ? state.move : undefined;
        state.conversion.moves.push(state.move);
      } else if (!attributed && (!state.move || state.move.playerIndex !== null)) {
        // Starting (or continuing into) an unresolved-or-self stretch —
        // keep it as its own move entry rather than silently folding it
        // into an attributed attacker's tally.
        state.move = { playerIndex: null, attackerMethod: null, frame: currentFrameNumber, moveId: null, hitCount: 0, damage: 0 };
        state.conversion.moves.push(state.move);
      }
      if (state.move) {
        state.move.hitCount += 1;
        // A player's move takes the hit's own part: in doubles, the frame's damage less what nobody dealt on it -- the
        // glass's point, a fighter's own move's damage, a Kong Karry breakout's 10 -- which the game books to no
        // attacker (src/magnifyingGlass.mjs, dealtMoveDamage; hitDamage). A move with nobody behind it keeps the lot.
        const part = attributed && playerIndices.length > 2 && dealtMoveDamage() ? hitDamage(victimFrame, prevVictimFrame) : damageTaken;
        state.move.damage += part;
        computer.punishHits.push({ frame: currentFrameNumber, victimIndex, playerIndex: state.move.playerIndex, damage: part });
      }
      if (attributed) {
        const prevAttackerFrame = prevFrame ? prevFrame.players[attributed.index]?.post : undefined;
        state.lastHitAnimation = prevAttackerFrame ? prevAttackerFrame.actionStateId : undefined;
        state.lastAttackerIndex = attributed.index;
      }
      // Keep lastHitBy for backward compatibility with existing output. The
      // stable openerIndex above never changes: a later resolved hit must not
      // turn an unresolved first hit into somebody else's opening.
      if (state.conversion.lastHitBy == null && attributed) {
        state.conversion.lastHitBy = attributed.index;
      }
      if (attributed) state.conversion.killedBy = attributed.index;
    }
  }

  if (!state.conversion) return false;

  const victimInControl = isInControl(victimStateId);
  // Upstream ends the punish when the victim's stock count falls. In teams
  // that count also falls on the partner who hands over a stock, so a punish
  // on a perfectly alive player would end in a kill nobody scored; and when
  // the dying player is the one handed a stock, the fall comes a hundred
  // frames after the death it is standing for. The death itself is the
  // victim entering a dying state — see didDie. Singles keeps upstream's
  // test, where no stock ever changes hands and the two agree anyway.
  const victimDied = prevVictimFrame && (playerIndices.length > 2 ? didDie : lostStock)(victimFrame, prevVictimFrame);
  if (!victimDied) {
    state.conversion.currentPercent = victimFrame.percent ?? 0;
  }
  if (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed || victimIsThrown) {
    state.resetCounter = 0;
  }
  const shouldStartResetCounter = state.resetCounter === 0 && victimInControl;
  const shouldContinueResetCounter = state.resetCounter > 0;
  if (shouldStartResetCounter || shouldContinueResetCounter) {
    state.resetCounter += 1;
  }

  let shouldTerminate = false;
  if (victimDied) {
    state.conversion.didKill = true;
    shouldTerminate = true;
  }
  if (state.resetCounter > Timers.PUNISH_RESET_FRAMES) {
    shouldTerminate = true;
  }
  if (shouldTerminate) {
    state.conversion.endFrame = victimFrame.frame;
    state.conversion.endPercent = prevVictimFrame ? (prevVictimFrame.percent ?? 0) : 0;
    state.conversion = undefined;
    state.move = undefined;
    state.lastAttackerIndex = undefined;
  }
  return shouldTerminate;
}
