// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Damage nobody dealt.
//
// A fighter who leaves the camera is shrunk into a bubble at the edge of the
// screen and charged a point of damage for every second they stay there.
// Melee's own anti-stalling rule, and the only damage in the game with no
// attacker behind it: no hitbox, no hitlag, no damage state, no lastHitBy
// written, nothing else in the game changing on the frame it lands.
//
// It matters here because it is real damage on the victim's percent that no
// move in the stats carries, and that is exactly what it should be — there is
// no one to carry it. Before it was recognised it showed up as an unexplained
// gap: about a point and a half per player per game, one percent of all the
// damage dealt, with the percent a punish spans reading higher than the moves
// inside it.
//
// The test is three conditions, and over 40 replays it picks out 262 frames:
// the percent rose by exactly one, there is no hitlag, and the victim is in
// none of the states being hit puts them in. Every one of those 262 is
// airborne and far outside the play area — the ones near the middle of the
// stage horizontally are 135 to 205 units above it, off the top of the screen
// instead of the side — and every tick that follows another in the same spell
// comes exactly 60 frames after it, which is the once-a-second the rule says.
// Twelve other frames in the same replays took exactly one point of damage
// with hitlag: those are real hits, a move so stale it has decayed to Melee's
// one-point floor, and the hitlag keeps them out.

import { isDamaged, isGrabbed, isCommandGrabbed } from "@slippi/slippi-js/node";

const TICK_DAMAGE = 1;
const EPSILON = 0.001;

/** The states being hit puts a fighter in, thrown included (doubles only). */
function beingHit(actionStateId) {
  return isDamaged(actionStateId) || isGrabbed(actionStateId) || isCommandGrabbed(actionStateId) || (actionStateId >= 239 && actionStateId <= 242);
}

/**
 * Did this frame's point of damage come from the magnifying glass?
 *
 * @param {object} post this frame's post-frame for the player
 * @param {object} before the previous frame's, or undefined
 */
export function isMagnifyingGlassTick(post, before) {
  if (!post || !before) return false;
  if (Math.abs((post.percent ?? 0) - (before.percent ?? 0) - TICK_DAMAGE) > EPSILON) return false;
  if ((post.hitlagRemaining ?? 0) !== 0) return false;
  return !beingHit(post.actionStateId);
}

/**
 * What the magnifying glass took off everybody over a game.
 *
 * @returns {{ ticks: number, damage: number, byPlayer: Record<number, number> }}
 */
export function countMagnifyingGlass(frames, frameKeys, settings) {
  const byPlayer = {};
  let ticks = 0;
  for (const player of settings.players) {
    const index = player.playerIndex;
    byPlayer[index] = 0;
    for (const frameNumber of frameKeys) {
      const post = frames[frameNumber]?.players?.[index]?.post;
      const before = frames[frameNumber - 1]?.players?.[index]?.post;
      if (isMagnifyingGlassTick(post, before)) {
        ticks++;
        byPlayer[index] += TICK_DAMAGE;
      }
    }
  }
  return { ticks, damage: ticks * TICK_DAMAGE, byPlayer };
}
