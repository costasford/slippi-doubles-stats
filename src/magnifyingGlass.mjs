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
// Three conditions define a candidate: the percent rose by exactly one, there
// is no hitlag, and the victim is in none of the states being hit puts them in.
// A production classification also requires the fighter to be more than 100
// units from stage center, or another candidate exactly 60 frames away. Over
// 40 replays the original candidate test picked out 215 frames. All but one
// are airborne, 207 are more than a hundred units from the middle of the
// stage, and every tick following another in the same spell comes exactly 60
// frames after it, 45 of 45. Frames that took exactly one
// point of damage *with* hitlag are real hits, a move so stale it has decayed
// to Melee's one-point floor, and the hitlag keeps them out.
//
// "The states being hit puts them in" is upstream's isDamaged and friends,
// which is what the conversion computer asks too, so the two agree on what
// counts as a hit. Worth knowing that it includes DamageFall, the tumble
// after hitstun: a tick that lands on a tumbling player is not counted here.
//
// What this deliberately misses, and why. A tick can land while its victim is
// still in hitstun, since a player knocked off the stage is in the glass some
// time before they stop tumbling, and the third condition then rules it out:
// over 40 replays 57 frames took exactly one point with no hitlag while the
// victim was in a damage state, 54 of them far outside the play area, and 11
// are provably ticks — each exactly 60 frames before a confirmed one.
//
// The state and position/cadence conditions earn their place because damage
// and hitlag alone do not settle it: hitlag is not proof of a hit. Of 3,344
// damage frames the game's
// own attack-instance record names an attacker for, 467 — one in seven —
// carry no hitlag at all, and 84 of those are exactly one point. So a test
// that dropped the victim's state would take a real hit away from the player
// who landed it about as often as it caught a tick.
//
// Missing a tick costs little: it stays on the victim's percent as a hit, and
// the attacker it goes to is whoever last hit them, which is who the game's
// own lastHitBy names on that frame anyway. Taking a real hit off a real
// attacker would cost a good deal more, so this errs the cheap way.

import { isDamaged, isGrabbed, isCommandGrabbed } from "@slippi/slippi-js/node";

const TICK_DAMAGE = 1;
const EPSILON = 0.001;

// Tumbling after a hit, which is not the same as being hit.
//
// slippi-js counts DAMAGE_FALL as damaged, and for its purposes that is
// right. Here it is not: DAMAGE_FALL is where a fighter sits for as long as
// it takes them to fly off the screen, which is exactly where the magnifying
// glass finds them. Refusing to read a tick in that state refused the
// commonest case there is -- a player at 150% sent to (199.6, 118.2), well
// past the blast zone's shoulder, taking their point of damage on the way
// out with the attacker who sent them there still sitting in lastHitBy.
//
// The other two conditions are what keep it honest. A tick still has to be
// exactly 1.00 with no hitlag, and still has to be either off-camera or one
// of a pair a second apart, so a flinchless 1% landing on a tumbling player
// is not swept up by this.
const DAMAGE_FALL = 38;

/** The states being hit puts a fighter in, thrown included (doubles only). */
function beingHit(actionStateId) {
  if (actionStateId === DAMAGE_FALL) return false;
  return (
    isDamaged(actionStateId) ||
    isGrabbed(actionStateId) ||
    isCommandGrabbed(actionStateId) ||
    (actionStateId >= 239 && actionStateId <= 242) ||
    (actionStateId >= 271 && actionStateId <= 274)
  );
}

/** Far enough out that the camera has left them behind. */
function offCamera(post) {
  return Math.abs(post?.positionX ?? 0) > 100 || Math.abs(post?.positionY ?? 0) > 100;
}

// The shape without the state test: exactly a point, and no hitlag.
function isTickDamage(post, before) {
  if (!post || !before) return false;
  if (Math.abs((post.percent ?? 0) - (before.percent ?? 0) - TICK_DAMAGE) > EPSILON) return false;
  return (post.hitlagRemaining ?? 0) === 0;
}

/** Somebody has hold of them: grabbed, held, or in the air from a throw. */
function inSomebodysHands(actionStateId) {
  return (
    isGrabbed(actionStateId) ||
    isCommandGrabbed(actionStateId) ||
    (actionStateId >= 239 && actionStateId <= 242) ||
    (actionStateId >= 271 && actionStateId <= 274)
  );
}

function isTickShape(post, before) {
  if (!isTickDamage(post, before)) return false;
  // A player somebody has hold of is never this, wherever they are. Their
  // damage has a source by definition, and a fighter being carried off the
  // side of the screen is exactly the case that would otherwise be swept up.
  if (inSomebodysHands(post.actionStateId)) return false;
  // Past that, out beyond the camera the state does not matter. The glass
  // charges a player it has left behind whatever they are doing, and being in
  // hitstun does not stop it -- nor can anything reach them out there to do
  // it instead. Three of these sat at (-211, 152), (-100, 205) and
  // (-198, 179), taking their point with every other player 190 to 271 units
  // away, and each was refused for being in a hit state.
  if (offCamera(post)) return true;
  return !beingHit(post.actionStateId);
}

/**
 * Did this frame's point of damage come from the magnifying glass?
 *
 * @param {object} post this frame's post-frame for the player
 * @param {object} before the previous frame's, or undefined
 */
export function isMagnifyingGlassTick(post, before, context = null) {
  if (!isTickShape(post, before)) return false;
  if (!context?.frames || context.frameNumber == null || context.playerIndex == null) return true;

  // A single 1% no-hitlag event near the stage is not enough evidence. Real
  // flinchless attacks can share that shape. Confirm either an off-camera
  // position or another tick exactly one second away in the same spell.
  const farFromStage = Math.abs(post.positionX ?? 0) > 100 || Math.abs(post.positionY ?? 0) > 100;
  if (farFromStage) return true;
  for (const offset of [-60, 60]) {
    const at = context.frameNumber + offset;
    const nearby = context.frames[at]?.players?.[context.playerIndex]?.post;
    const nearbyBefore = context.frames[at - 1]?.players?.[context.playerIndex]?.post;
    if (isTickShape(nearby, nearbyBefore)) return true;
  }
  // Or nothing was close enough to have done it.
  //
  // The 100-unit test above is a proxy for being off camera, and it is a poor
  // one below the stage: a player recovering from underneath is off the bottom
  // of the screen long before they are a hundred units from the middle of it.
  // Over 700 held-out games the rules left 206 flinchless hits unanswered, and
  // 177 of them are this exact shape -- one point, no hitlag, a single tick
  // with no partner 60 frames away -- with the victim below the stage on every
  // single one and not one of them passing the 100-unit test. The attack
  // record named players up to 197 units away for them, which is nobody
  // hitting anybody.
  //
  // So ask the question the other way, as the damage itself demands: a point
  // landed, and something dealt it. If no other fighter and no item is within
  // the distance this project already uses for "a move could have reached"
  // (MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs, 30 units), then no
  // hitbox reached them and the glass is what is left. That covers 144 of the
  // 177; the rest have somebody close enough to be a real answer and are left
  // alone.
  //
  // It needs another fighter in the frame to be evidence at all. With nobody
  // to be far from, "nothing within 30" is vacuous -- and it is exactly the
  // shape of the fixture in test/stats.test.mjs that must keep being refused.
  return nothingInReach(context);
}

// How close somebody has to be before their presence is a reason to doubt that
// the glass did this.
//
// It began at 30, matching MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs --
// how far a hitbox has any business reaching -- and that is the right idea for
// the question "could a move have reached them". It is not quite the question
// here. The candidate already has exactly one point of damage and no hitlag at
// all, and a hitbox that connects always gives its victim hitlag
// (ftCommon_CalcHitlag), so the absence of it is the real evidence and this
// distance is a second opinion. Swept over both held-out sets:
//
//   radius   games 2100-2800          games 1700-1999
//     30     2,042 right, 53 open     827 right, 21 open
//     22     2,042 right, 39 open     827 right, 20 open
//     18     --                       826 right, 19 open
//     10     2,036 right, 28 open     826 right, 15 open
//      0     1,966 right, 20 open     815 right, 13 open
//
// 22 is where the sweep stops being free: 15 more frames counted as what they
// are, with not one right answer lost on either set. Below it the cost starts,
// and with no distance test at all it swallows 76 real hits over the 700
// games. So this is a measured boundary rather than a chosen one, which is
// also why the whole sweep is here: it is the weakest-justified number in this
// file and the first thing to re-run against a third sample.
const REACH = 22;

function nothingInReach(context) {
  const frame = context.frames[context.frameNumber];
  const victim = frame?.players?.[context.playerIndex]?.post;
  if (!victim || !frame.players) return false;
  let others = 0;
  for (const key of Object.keys(frame.players)) {
    const index = Number(key);
    if (index === context.playerIndex) continue;
    for (const group of ["players", "followers"]) {
      const other = frame[group]?.[index]?.post;
      if (!other) continue;
      others++;
      if (Math.hypot(other.positionX - victim.positionX, other.positionY - victim.positionY) <= REACH) return false;
    }
  }
  if (!others) return false;
  for (const item of frame.items ?? []) {
    if (Math.hypot(item.positionX - victim.positionX, item.positionY - victim.positionY) <= REACH) return false;
  }
  return true;
}

/**
 * The same decision, taken apart, for measuring REACH rather than using it.
 *
 * REACH's own comment above calls it the weakest-justified number in this file
 * and the first thing to re-run against a third sample. Re-running it properly
 * means one full-corpus pass per candidate radius, which is a quarter of an hour
 * each -- unless the pass records the intermediate state instead of the verdict,
 * which is what this is for. The distance test only decides a candidate that has
 * the tick's shape and is neither off camera nor one of a pair sixty frames
 * apart, so a recorded {tickShape, farFromStage, partnerTick, nearFighter,
 * nearItem, others} lets any radius -- or any separate pair of radii for
 * fighters and items, which the original sweep never tried -- be scored offline
 * from a single run.
 *
 * Nothing here decides anything. isMagnifyingGlassTick stays the only answer,
 * so a sweep cannot quietly diverge from what the tool actually does.
 */
export function glassTickDiagnostics(post, before, context = null) {
  if (!post || !before) return null;
  const tickShape = isTickShape(post, before);
  const out = { tickShape, farFromStage: false, partnerTick: false, others: 0, nearFighter: null, nearItem: null };
  if (!tickShape || !context?.frames || context.frameNumber == null || context.playerIndex == null) return out;
  out.farFromStage = Math.abs(post.positionX ?? 0) > 100 || Math.abs(post.positionY ?? 0) > 100;
  for (const offset of [-60, 60]) {
    const at = context.frameNumber + offset;
    if (isTickShape(context.frames[at]?.players?.[context.playerIndex]?.post, context.frames[at - 1]?.players?.[context.playerIndex]?.post)) out.partnerTick = true;
  }
  const frame = context.frames[context.frameNumber];
  if (!frame?.players) return out;
  let nearFighter = Infinity;
  for (const key of Object.keys(frame.players)) {
    const index = Number(key);
    if (index === context.playerIndex) continue;
    for (const group of ["players", "followers"]) {
      const other = frame[group]?.[index]?.post;
      if (!other) continue;
      out.others++;
      nearFighter = Math.min(nearFighter, Math.hypot(other.positionX - post.positionX, other.positionY - post.positionY));
    }
  }
  let nearItem = Infinity;
  for (const item of frame.items ?? []) nearItem = Math.min(nearItem, Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY));
  out.nearFighter = Number.isFinite(nearFighter) ? Number(nearFighter.toFixed(2)) : null;
  out.nearItem = Number.isFinite(nearItem) ? Number(nearItem.toFixed(2)) : null;
  return out;
}

/** The committed radius, so a sweep can say which value it is comparing against. */
export const GLASS_REACH = REACH;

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
      if (isMagnifyingGlassTick(post, before, { frames, frameNumber, playerIndex: index })) {
        ticks++;
        byPlayer[index] += TICK_DAMAGE;
      }
    }
  }
  return { ticks, damage: ticks * TICK_DAMAGE, byPlayer };
}
