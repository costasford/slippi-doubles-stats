// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Hits that don't make the victim flinch.
//
// Upstream's conversion and combo computers only look at a victim who is in
// one of the states being hit puts them in — damaged, grabbed, command
// grabbed, and here thrown as well. That is what a punish is made of, and it
// is the right gate for a punish. But it is not every hit: Fox's blaster puts
// nobody in hitstun by design, so a player lasered at neutral takes the damage
// while standing, walking or mid-aerial, and every computer in the chain looks
// straight past it. In singles upstream drops that damage on the floor. Here
// it is 1.4% of everything dealt, and it belongs to somebody.
//
// So it is collected on its own rather than folded into conversions. A laser
// is not an opening and does not extend a punish — the victim is never out of
// control for it — so counting it as one would inflate every punish figure in
// the tool to fix a damage figure. The damage is attributed the same way every
// other hit here is, and added to the attacker's total; the punish structure
// is left alone.
//
// Not everything that lands this way is a projectile. The same gate catches a
// hit on a player lying on the ground, a hit that lands as an earlier freeze
// runs out, and anything else the game charges to a victim who is not in a
// damage state at the time. All of it is real damage with a real attacker.
//
// The magnifying glass is the one thing held out: see src/magnifyingGlass.mjs
// for why it has no attacker to find.

import { isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js";
import { resolveAttacker } from "./resolveAttacker.mjs";
import { isMagnifyingGlassTick, isSelfDamage, hitDamage, dealtMoveDamage } from "./magnifyingGlass.mjs";
import { moveIdOf } from "./staleMoves.mjs";

/** Thrown, and carried-then-thrown, which is doubles-only and not upstream's. */
function isThrown(actionStateId) {
  return (actionStateId >= 239 && actionStateId <= 242) || (actionStateId >= 271 && actionStateId <= 274);
}

/** Is the victim in one of the states a hit normally puts them in? */
export function isBeingHit(actionStateId) {
  return isDamaged(actionStateId) || isGrabbed(actionStateId) || isCommandGrabbed(actionStateId) || isThrown(actionStateId);
}

// A throw letting its victim go straight into a state no hit puts them in (27 Nov 2026, at the repository owner's word:
// "Count the throw"). The release's damage lands on the frame the victim leaves the Thrown state, and where her Coll
// lands her at once she is already lying down or teching on that frame (OUTSTANDING.md 7a, "A release on a grounded
// victim, lastHitBy 6, is pushed — built", read in code): DownBoundU or DownBoundD, Passive, PassiveStandF or
// PassiveStandB, and once a Landing and once FlyReflectWall. The gate above took that for a hit with no hitstun, so
// the punish it belongs to was short the release's hit and damage while its span held them: most such punishes had
// listed the throw already, from its earlier hits (a Fox's or Falco's down-throw shots), and a few had no entry for it
// at all -- second-set walk 51's combo at 314, a Mario's down throw on a Game & Watch, read as one jab of 2.76 over 6 to
// 14.76. A thrown victim is out of control, which is what keeps a laser out of a punish and does not hold here. Counted
// over the 1,500 native-record games: 159 such frames, every one inside an open punish of its victim, credited to a
// player, 155 of them a down throw (OUTSTANDING.md 7a, "The stats checks re-run the way the page runs them, and three
// yardsticks mended"; over every game, 385, "A throw's release into a knockdown counted in its punish — built"). The
// punish computers book these frames as a hit, and the flinchless block leaves them out, so the damage is counted once;
// the conversion computer's resolvedHitCount takes them in, one a frame. Doubles only, as the thrown gate is: in singles a thrown victim is nobody's target (upstream's reading).
// What the gate excludes before it -- the glass's point, a fighter's own move -- it excludes here too.
// SDS_NO_RELEASE_IN_PUNISH=1 turns it off.
function releaseInPunishOn() {
  return process.env.SDS_NO_RELEASE_IN_PUNISH !== "1";
}

/**
 * A frame on which a throw let its victim go into no state of being hit, with damage nobody but a hitter dealt: in a
 * Thrown state the frame before, in none of isBeingHit's now, the percent risen, and the rise not the glass's point
 * nor the fighter's own move.
 *
 * @param {object} post the victim's post-frame now
 * @param {object} before the victim's post-frame on the frame before
 * @param {{ frames: object, frameNumber: number, playerIndex: number }} ctx what the glass's test reads
 */
export function isThrowRelease(post, before, ctx) {
  if (!releaseInPunishOn() || !post || !before) return false;
  if (!isThrown(before.actionStateId) || isBeingHit(post.actionStateId)) return false;
  if (!(calcDamageTaken(post, before) > 0)) return false;
  return !isMagnifyingGlassTick(post, before, ctx) && !isSelfDamage(post, before);
}

// The throw such a release lets go from, by its move id (27 Nov 2026, the review of release-in-punish, workflow
// wf_6b2cfe58-bfb, three refuters holding it): the victim's Thrown state on the frame before, ThrownF to ThrownLw
// (239-242), paired with the Throw state, ThrowF to ThrowLw (219-222), that one of the credited player's slots -- Popo's
// or Nana's -- stood in then, and that state's move id off the decomp's table (moveIdOf: 53 to 56). The punish computers
// name the release's entry by it, joining that player's entry of the same throw where it is the open one. Read the way
// every other hit is, an entry the release opened was named by landingMoveOf, whose last step is the players slot's
// standing field: a Nana's up throw letting its victim go into DownBoundU, her field standing at 55 since its hitbox
// landed (a repeat writes nothing) and Popo's state changing between, opened an entry named by Popo's earlier throw --
// main walk 1321 f1234 (56) and second-set walk 275 f5430 (53), the two of the 385 releases whose entry's move was not
// their own throw. null where no slot stands in the pair -- a cargo throw, read as before -- and the entry is read as
// any other hit's. Off with the release reading itself (SDS_NO_RELEASE_IN_PUNISH=1).
export function releaseThrowOf(frames, k, victimIndex, attackerIndex) {
  const thrown = frames[k - 1]?.players?.[victimIndex]?.post?.actionStateId;
  if (!(thrown >= 239 && thrown <= 242)) return null;
  const throwState = thrown - 20;
  const inThrow = ["players", "followers"].some((group) => frames[k - 1]?.[group]?.[attackerIndex]?.post?.actionStateId === throwState);
  return inThrow ? moveIdOf(null, throwState) : null;
}

/**
 * Every hit that landed without putting its victim in a damage state.
 *
 * Singles is left to upstream: there the gate is upstream's own, and matching
 * it exactly is what the regression test measures.
 *
 * @returns {{ frame: number, victimIndex: number, playerIndex: number | null, method: string | null, damage: number }[]}
 */
export function computeFlinchlessHits(frames, frameKeys, settings) {
  if (settings.players.length <= 2) return [];
  const playerIndices = settings.players.map((p) => p.playerIndex);
  const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const hits = [];

  for (const frameNumber of frameKeys) {
    const frame = frames[frameNumber];
    const prev = frames[frameNumber - 1];
    if (!frame?.players || !prev?.players) continue;
    for (const victimIndex of playerIndices) {
      const post = frame.players[victimIndex]?.post;
      const before = prev.players[victimIndex]?.post;
      if (!post || !before) continue;
      const damage = calcDamageTaken(post, before);
      if (!(damage > 0)) continue;
      if (isBeingHit(post.actionStateId)) continue;
      if (isMagnifyingGlassTick(post, before, { frames, frameNumber, playerIndex: victimIndex })) continue;
      // Nor is a fighter's own move damaging them a hit (isSelfDamage).
      if (isSelfDamage(post, before)) continue;
      // Nor a throw's release, which the punish it belongs to carries (isThrowRelease; SDS_NO_RELEASE_IN_PUNISH=1).
      if (isThrowRelease(post, before, { frames, frameNumber, playerIndex: victimIndex })) continue;
      const attributed = resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber);
      hits.push({
        frame: frameNumber,
        victimIndex,
        playerIndex: attributed ? attributed.index : null,
        method: attributed ? attributed.method : null,
        // A player's hit takes its own part, less what nobody dealt on the frame (the glass's point), as the
        // conversions' moves do (src/magnifyingGlass.mjs, dealtMoveDamage).
        damage: attributed?.index != null && dealtMoveDamage() ? hitDamage(post, before) : damage,
      });
    }
  }
  return hits;
}
