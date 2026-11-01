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

/** Thrown, and carried-then-thrown, which is doubles-only and not upstream's. */
function isThrown(actionStateId) {
  return (actionStateId >= 239 && actionStateId <= 242) || (actionStateId >= 271 && actionStateId <= 274);
}

/** Is the victim in one of the states a hit normally puts them in? */
export function isBeingHit(actionStateId) {
  return isDamaged(actionStateId) || isGrabbed(actionStateId) || isCommandGrabbed(actionStateId) || isThrown(actionStateId);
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
