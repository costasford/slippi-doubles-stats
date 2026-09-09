// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Original logic for this project — not derived from @slippi/slippi-js
// source, though it consumes its public State/type exports. Licensed
// LGPL-3.0-or-later to match the rest of this package; see LICENSE.
//
// Attacker-resolution logic for doubles replays, ported from the
// repro-lastHitBy.mjs pairing technique documented in the writeup.
//
// slippi-js's own ConversionComputer/ComboComputer don't actually read the
// raw `lastHitBy` field at all — in singles they simply assume "the other
// player" caused any damage the opponent takes, because there IS only one
// other player. That assumption breaks in doubles (3 possible attackers),
// which is why those computers are hard-gated to exactly 2 players
// upstream. This module supplies the missing piece: per-frame attacker
// resolution for held states, so a doubles-aware computer can substitute a
// real identity for that assumption instead of guessing.

import { State } from "@slippi/slippi-js/node";

// Victim action-state -> attacker-side action-state(s) that mechanically
// require contact. Same pairing table as repro-lastHitBy.mjs / the writeup.
const PAIRS = {
  [State.GRAB_PUMMELED ?? 0xe4]: { attackerStates: [State.GRAB_WAIT, State.PUMMEL] },
  0xef: { attackerStates: [State.THROW_FORWARD] }, // THROWN_FORWARD
  0xf0: { attackerStates: [State.THROW_BACK] }, // THROWN_BACK
  0xf1: { attackerStates: [State.THROW_UP] }, // THROWN_UP
  0xf2: { attackerStates: [State.THROW_DOWN] }, // THROWN_DOWN
};
const CAPTURE_CAPTAIN = 0x113;
const CAPTAIN_FALCON_CHAR_ID = 0;
const GANONDORF_CHAR_ID = 25;
const UP_B_MOVE_ID = 20;

/**
 * Resolve who actually caused a victim's damage on this frame.
 *
 * @returns {{ index: number, method: "raw" | "paired" } | null}
 *   null means genuinely unresolved (e.g. zero-knockback, or an ambiguous
 *   pairing match) — callers should NOT force-attribute in that case; see
 *   "Possible fixes" in the writeup on why that's unsafe.
 */
export function resolveAttacker(frame, victimIndex, playerIndices, characterByIndex) {
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return null;

  // Prefer the raw field when it's already a valid player index — current
  // master's own behavior for the cases it already gets right.
  const raw = victimPost.lastHitBy;
  if (raw !== null && raw !== undefined && playerIndices.includes(raw) && raw !== victimIndex) {
    return { index: raw, method: "raw" };
  }

  const stateId = victimPost.actionStateId;
  const others = playerIndices.filter((i) => i !== victimIndex);

  // Exactly 2 players: this isn't a guess, it's elimination — matches
  // upstream's own singles semantics (ConversionComputer never even reads
  // lastHitBy in that case, it just assumes "the other player"). Doing the
  // same here keeps singles output identical to upstream instead of
  // reporting these frames as newly "unresolved."
  if (others.length === 1) {
    return { index: others[0], method: "trivial-singles" };
  }

  const pair = PAIRS[stateId];
  if (pair) {
    const candidates = others.filter((otherIdx) => {
      const other = frame.players[otherIdx]?.post;
      return other && pair.attackerStates.includes(other.actionStateId);
    });
    if (candidates.length === 1) return { index: candidates[0], method: "paired" };
    return null; // 0 or >1 candidates — genuinely unresolved, don't guess
  }

  if (stateId === CAPTURE_CAPTAIN) {
    const candidates = others.filter((otherIdx) => {
      const other = frame.players[otherIdx]?.post;
      const isFalconFamily = [CAPTAIN_FALCON_CHAR_ID, GANONDORF_CHAR_ID].includes(characterByIndex.get(otherIdx));
      return other && isFalconFamily && other.lastAttackLanded === UP_B_MOVE_ID;
    });
    if (candidates.length === 1) return { index: candidates[0], method: "paired" };
    return null;
  }

  // Zero-knockback and everything else in the long tail: no attacker-side
  // state to pair against. Open, by design — see Root Cause in the writeup.
  return null;
}
