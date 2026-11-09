// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Who the game gives each KO to.
//
// Melee awards a knockout to one slot: the dying fighter's x18c4_source_ply,
// which the replays carry as lastHitBy and the death handler in ft_0D31.c
// reads — the last player to have hit them, held until a grab wipes it or a
// grounded timer runs it out, and if it is still empty the death is a
// self-destruct that nobody is credited with.
// [Superseded in part, 1 Nov 2026: a third thing wipes it, ftCommon_800804FC
// (ft/ftcommon.c at doldecomp 598987c), which sets a grounded fighter's slot
// to 6 on a damage frame with no knockback, after the frame's credit was
// written (Fighter_procCollResolve, ft/fighter.c) -- read by the residue
// investigation of 31 Oct 2026 and measured over the recorded replays of walk
// 1743-2939, 2,778 of 2,778 such frames on a grounded fighter, unfrozen or
// their freeze running out, reading 6 after it
// (.cache/debug/inv4-freeze-out-phantom/gc-1743-2940.txt);
// scripts/validate-precision.mjs's header has the reading in full. What it
// does to a death's credit -- a grounded fighter dying with that 6 standing
// -- is not measured.]
//
// The stats' own killCount is a different figure, and deliberately so: it
// counts kills that end a punish, crediting the conversion the death belongs
// to, which is upstream slippi-js's meaning and what the opening-type ratios
// are built on. A punish ends after Timers.PUNISH_RESET_FRAMES; the game's
// credit does not. Somebody knocked off the stage who falls for a second and
// a half before they die is a KO to the game and nobody's kill to the stats.
// Over the first 200 replays of one real collection the stats count 1,838
// kills where the game counts 2,165 — 84.9% of them — so the two are reported
// side by side rather than one being made to stand for the other.
//
// What this adds over reading lastHitBy directly is the same thing the rest of
// the tool adds: in doubles that slot is blank on a great many hits, so the
// attacker is reconstructed (resolveAttacker) for the last hit the victim took
// before they died, and the KO goes to whoever really landed it.

import { isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken, animations } from "@slippi/slippi-js";
import { resolveAttacker, bookedMove } from "./resolveAttacker.mjs";
import { hitDamage, isMagnifyingGlassTick } from "./magnifyingGlass.mjs";

const { getDeathDirection } = animations;

// How far back to look for the hit that killed them. Melee's own credit
// expires on a grounded timer rather than a fixed count from the hit, and a
// player knocked off the top can fall a long way first; 300 frames is five
// seconds, past any real killing blow.
//
// The timer is 60 frames, one second, and it runs from landing rather than
// from the hit. fighter.c arms it when a fighter enters a grounded motion
// state whose x9_b1 flag is set and the timer is not already running
// (fp->dmg.x18C8 = p_ftCommonData->x814), counts it down every frame, and
// clears fp->dmg.x18c4_source_ply to 6 when it reaches zero. Every fighter
// hit disarms it again (ftcoll.c sets x18C8 to -1), so it only runs once a
// victim has landed and is free. Measured over 100 replays on the 3,890 times
// a valid credit went blank with a landing to measure from: 1,425 of them at
// exactly 60 frames, the next commonest value 94. The countdown is not gated
// on staying grounded, which is why 3,515 more went blank in the air -- armed
// on the ground, expired on the way back up.
const KILL_LOOKBACK = 300;

// Every action state a KO'd fighter can be in, from ft_0D31.c: DeadDown
// through DeadUpFallHitCameraIce, 0x0..0xa.
const DYING_FIRST = 0x0;
const DYING_LAST = 0xa;

/**
 * Did this player die on this frame?
 *
 * Not "did their stock count fall", which is the obvious test and is wrong in
 * teams: a player out of stocks can be given one by their partner, and it is
 * the partner's count that falls, with nobody dying for it. Over 120 replays
 * the count falls 1,501 times for 1,433 deaths — 68 of those falls, one in
 * every 22, is a stock changing hands, and half the games have at least one.
 * Entering a dying state is the death itself, and it is also when it happens:
 * the count can fall on the same frame or, when the stock is handed over,
 * a hundred frames later.
 *
 * It also catches a KO the game never finished booking — someone star-KO'd
 * as their opponent quits, whose stock count never falls because the match
 * ends mid-animation. That is a death by every other measure, so it is
 * counted, but it is the one case where this parts from upstream's answer,
 * and singles keeps upstream's answer exactly.
 */
/** Upstream's test, kept for singles so its answers stay upstream's exactly. */
export function lostStock(post, before) {
  return !!post && !!before && post.stocksRemaining != null && before.stocksRemaining != null && post.stocksRemaining < before.stocksRemaining;
}

export function didDie(post, before) {
  if (!post || !before) return false;
  return isDyingState(post.actionStateId) && !isDyingState(before.actionStateId);
}

/** Is this one of the states a KO'd fighter is in? */
export function isDyingState(actionStateId) {
  return actionStateId >= DYING_FIRST && actionStateId <= DYING_LAST;
}


// What the Kills table needs beyond who gets the KO: the move that landed it,
// which way the victim left the screen, and what they were on when they went.
//
// Direction is upstream's own lookup (animations.getDeathDirection) over the
// dying state, and the two agree on their range exactly: it answers for 0x0
// through 0xa and undefined above, which is DYING_FIRST through DYING_LAST.
// DeadDown is "down", DeadLeft and DeadRight are themselves, and every
// remaining state is one of the eight ways Melee sends a fighter through the
// top -- star, fall, and the camera-hit and Ice Climbers variants of each --
// so they are all "up".
//
// The percent is read from the last frame the victim was alive rather than the
// death frame. Melee does not zero fp->dmg.percent when the fighter enters a
// dying state; it zeroes it on the respawn tens of frames later, so the death
// frame still carries the figure. Reading the frame before is nonetheless the
// safer of the two for a reason that has nothing to do with dying: singles
// keeps upstream's stock-count test (lostStock), which can fire a frame or
// more after the dying state began.
const NO_MOVE = 1; // FtMoveId_Default -- "Miscellaneous" upstream, not an attack.

/**
 * Every KO in the game, with the player the game would credit it to.
 *
 * @returns {{ frame: number, victimIndex: number, killerIndex: number | null,
 *   selfDestruct: boolean, deathAnimation: number | undefined,
 *   direction: "up" | "down" | "left" | "right" | undefined,
 *   percent: number | undefined, moveId: number | null,
 *   killMoveFrame: number | null }[]}
 *
 * killMoveFrame is the last damaging hit before the death whether or not a move
 * could be named from it, so the two nulls stay distinguishable: no frame means
 * no hit was in the lookback at all, and a frame with a null moveId means there
 * was a hit that could not be named — see creditFor. Where the game's own credit
 * names the killer, the frame can be older than the lookback: the stock's last
 * hit (lastHitThisStock); so no frame there means the stock's last damaging hit
 * put the victim in no hitstun, or nothing hit them this stock.
 */
export function computeKnockouts(frames, frameKeys, settings) {
  const playerIndices = settings.players.map((p) => p.playerIndex);
  const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const knockouts = [];

  const died = playerIndices.length > 2 ? didDie : lostStock;

  for (const frameNumber of frameKeys) {
    const frame = frames[frameNumber];
    const prev = frames[frameNumber - 1];
    if (!frame?.players || !prev?.players) continue;
    for (const victimIndex of playerIndices) {
      const post = frame.players[victimIndex]?.post;
      const before = prev.players[victimIndex]?.post;
      if (!died(post, before)) continue;
      const credit = creditFor(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
      knockouts.push({
        frame: frameNumber,
        victimIndex,
        killerIndex: credit.killerIndex,
        get selfDestruct() {
          return this.killerIndex === null;
        },
        deathAnimation: post?.actionStateId,
        direction: getDeathDirection(post?.actionStateId),
        percent: before?.percent,
        moveId: credit.moveId,
        killMoveFrame: credit.hitFrame,
      });
    }
  }
  return knockouts;
}

// The last hit the victim took before they died, if there was one inside the
// lookback. Only the newest is wanted, so this stops at it.
//
// A hit, not a rise in percent: the frame's own damage with what nobody dealt
// taken off -- the magnifying glass's point, a fighter's own move, a Kong Karry
// breakout's 10 (hitDamage, src/magnifyingGlass.mjs, as conversions and combos
// read it). It read calcDamageTaken until 7 Nov 2026, so a fighter launched
// offscreen and ticking under the glass on the way out had the glass's tick
// taken for the kill's last hit: re-running scripts/probe-kill-details.mjs at
// 00b04ea over its 80 games found two such KOs that b79bfb0 had named a move
// for, 20230419T233517 f5441 (the glass at f5281, the Jigglypuff's 12.00 at
// f5278) and 20250413T183431 f2245 (the glass at f2200, the 11.16 at f2195).
// b79bfb0's resolver credited the glass tick to the killer and so named the
// killer's lastAttackLanded, right only because it still showed the real hit;
// the glass rule since names nobody for the tick, and the move was withheld
// (OUTSTANDING.md 7). SDS_NO_KILL_HIT_OWN_DAMAGE=1 reads calcDamageTaken again.
//
// Two guards since 7 Nov 2026, the stock walk's own (lastHitThisStock), which the review of that walk found this
// scan lacked (OUTSTANDING.md 7a, "The page, and the stats definitions it settled"): it stops at a frame the victim
// is dying or absent, so a fighter who respawns and dies again unhit is not handed the previous stock's killing hit
// -- the game's credit, 6 after the respawn, then fell to that hit's lander, a self-destruct credited to the last
// stock's killer; and it passes over a point the glass's shape test calls the glass, which the glass's count can miss
// and which, on a tumbling victim, read as the kill's last hit. SDS_NO_KILL_LOOKBACK_GUARDS=1 turns both off.
function killingHitFrame(frames, deathFrame, victimIndex) {
  const guarded = process.env.SDS_NO_KILL_LOOKBACK_GUARDS !== "1";
  for (let k = deathFrame; k >= deathFrame - KILL_LOOKBACK; k--) {
    const post = frames[k]?.players[victimIndex]?.post;
    const before = frames[k - 1]?.players[victimIndex]?.post;
    if (guarded && k < deathFrame && (!post || !before || isDyingState(post.actionStateId) || isDyingState(before.actionStateId))) return null;
    if (!post || !before) continue;
    if (guarded && isMagnifyingGlassTick(post, before, { frames, frameNumber: k, playerIndex: victimIndex })) continue;
    if (isHitFrame(post, before)) return k;
  }
  return null;
}

// Damage dealt on this frame by a hit -- the glass's point, a fighter's own move and a breakout's 10 taken off.
function damagedOn(post, before) {
  return process.env.SDS_NO_KILL_HIT_OWN_DAMAGE !== "1" ? hitDamage(post, before) > 0.001 : !!calcDamageTaken(post, before);
}

// A hit that left the victim damaged, grabbed or command-grabbed: what the kill's last hit is read as.
function isHitFrame(post, before) {
  if (!damagedOn(post, before)) return false;
  const state = post.actionStateId;
  return isDamaged(state) || isGrabbed(state) || isCommandGrabbed(state);
}

// The stock's last hit, where it is older than the lookback: walked back from the death to the frame the
// victim was last absent (waiting on a stock) or dying, it is the last frame anything damaged them -- and
// only if that hit left them in a damage, grabbed or command-grabbed state, as killingHitFrame asks; a hit
// that put them in no hitstun (a laser, a cape) answers nothing. Read only to name the move of a KO the
// game's own credit names a killer for (creditFor), never to choose the killer: a fighter knocked off the
// stage can fall for longer than KILL_LOOKBACK, and three of slp/doubles.slp's fifteen KOs are that, the
// last hit 308, 314 and 359 frames before the death (the web tool's check, 7 Nov 2026,
// .cache/debug/web/kills/nohit.mjs). Measured against the record in .cache/debug/kill-stock/
// (OUTSTANDING.md 7a, "The page, and the stats definitions it settled"). SDS_NO_KILL_HIT_WHOLE_STOCK=1
// turns it off.
//
// A point of the magnifying glass is no hit, and the glass's count (attachGlassCharges, which hitDamage
// reads) can miss one its shape test does not: the count charges after 60 frames beyond the stage's camera
// bounds, and slp/doubles.slp's three falls tick 1.00 sooner -- the first 37 frames after the fighter
// crossed Battlefield's left bound (the audit, .cache/debug/audit-defs/writing/glass.mjs) -- so none of the
// six points is charged, while isMagnifyingGlassTick and the resolver call all six the glass
// (.cache/debug/web/kills/tick.mjs). So the walk passes over a point the shape test calls the glass.
function lastHitThisStock(frames, deathFrame, victimIndex) {
  for (let k = deathFrame - 1; ; k--) {
    const post = frames[k]?.players[victimIndex]?.post;
    const before = frames[k - 1]?.players[victimIndex]?.post;
    if (!post || !before || isDyingState(post.actionStateId) || isDyingState(before.actionStateId)) return null;
    if (!damagedOn(post, before) || isMagnifyingGlassTick(post, before, { frames, frameNumber: k, playerIndex: victimIndex })) continue;
    return isHitFrame(post, before) && k < deathFrame - KILL_LOOKBACK ? k : null;
  }
}

// The slot the game reads at the death, and where it is empty, the hit that
// really killed them.
//
// The slot holds from the last hit that wrote it — it isn't worked out at the
// death — so a player knocked off the stage who then dies to the magnifying
// glass a hundred frames later is still that player's KO, with no hit
// anywhere near the death to find. Their own attack landing on them (a Link
// bomb) leaves their own port in it, which the game counts as a
// self-destruct, and so does this.
//
// Where the slot is empty the game credits nobody. In doubles that is often a
// real killer the game simply didn't record — the grab that wiped the slot,
// the hit on a held player it never wrote — so the last hit they took is
// attributed instead, the same way every other hit here is. That is the one
// place this figure parts company with the game's own count, and it parts
// upwards: a KO the game calls a self-destruct can have somebody's name on it.
//
// The move is only named when the credited killer is also the player who
// landed that last hit, which the resolver decides. The two come apart because
// the credit holds and the last hit need not have written it: a hit on a held
// victim writes nobody, so the game can still be crediting an earlier
// attacker. Naming their lastAttackLanded there would report a move they threw
// at some other moment, so those get a null move rather than a wrong one.
// *Read since (8 Nov 2026; OUTSTANDING.md 7a, "The KO move's last cases, read"): on all ten KOs of this kind over the
// native-record games it was the other way round -- after the last hitstun hit, somebody else's, the credited killer
// landed a hit that caused no hitstun (a Fox laser on six, a Mario cape or a Dr. Mario sheet on four), rewriting
// lastHitBy; killingHitFrame passes over it, since it left the victim in no damage state. The held-victim reading is not
// what any of the ten shows. The move left null is the owner's call, not built.*
function creditFor(frames, deathFrame, victimIndex, playerIndices, characterByIndex) {
  const INVALID = 6;
  const hitFrame = killingHitFrame(frames, deathFrame, victimIndex);
  const attributed = hitFrame === null ? null : resolveAttacker(frames[hitFrame], victimIndex, playerIndices, characterByIndex, frames, hitFrame);
  const lander = attributed && attributed.index != null && attributed.index !== victimIndex ? attributed.index : null;

  // The value on the death frame is Melee's live KO-credit slot. Do not scan
  // backwards for an older valid value after this slot has been cleared: a
  // grab or a hit on a held player can replace the real killing hit with the
  // invalid sentinel, and an earlier attacker's stale value must not win.
  const deathCredit = frames[deathFrame]?.players[victimIndex]?.post?.lastHitBy;
  const credited = deathCredit !== null && deathCredit !== undefined && deathCredit !== INVALID && playerIndices.includes(deathCredit);
  const killerIndex = deathCredit === victimIndex ? null : credited ? deathCredit : lander;

  // Where nothing hit the victim inside the lookback but the game's credit names a killer, the move is
  // named off the last hit of the stock, if that hit was the killer's (lastHitThisStock).
  let moveFrame = hitFrame;
  let moveLander = lander;
  if (hitFrame === null && credited && killerIndex !== null && process.env.SDS_NO_KILL_HIT_WHOLE_STOCK !== "1") {
    const older = lastHitThisStock(frames, deathFrame, victimIndex);
    if (older !== null) {
      const resolved = resolveAttacker(frames[older], victimIndex, playerIndices, characterByIndex, frames, older);
      moveFrame = older;
      moveLander = resolved && resolved.index != null && resolved.index !== victimIndex ? resolved.index : null;
    }
  }

  const landed = killerIndex !== null && killerIndex === moveLander ? killMoveOf(frames, moveFrame, victimIndex, killerIndex, playerIndices, characterByIndex) : null;
  return { killerIndex, hitFrame: moveFrame, moveId: landed == null || landed === NO_MOVE ? null : landed };
}

// The move of the killing hit, landed by the killer on the victim on frame k.
//
// It was the killer's lastAttackLanded on k until 8 Nov 2026, and in doubles that field is not rewritten on every
// landing: the game writes it only where the attacker's last victim (x2094) is empty or is the fighter now hit, and
// empties x2094 only once that victim has been out of hitstun for two of their own steps -- so a killer who landed on
// the victim's partner shortly before can still show the move he landed there (CLAUDE.md, "`lastAttackLanded` moves
// on a landing, but not on every one"). The game writes the field beside its push of the hit's move into the
// attacker's stale table (ftColl_800763C0), a push the rebuilt table makes too wherever it reads the landing right
// (src/staleMoves.mjs). So in doubles the move is read in order:
//   - lastAttackLanded where it turned on k: the game wrote it on a landing that frame. An Ice Climbers killer's two
//     fields are each read, Popo's and Nana's (followers), and the one that turned is taken where only one did --
//     Popo hit out of a throw on the frame Nana's forward smash lands shows his throw nowhere, Nana's field the smash;
//   - else the move the table pushed for this landing (bookedMove), which a field left standing cannot hide;
//   - else lastAttackLanded as it stands (Popo's, for the climbers), where the table pushed nothing for the killer or
//     pushed move id 1. The table reads the attacker's state on the landing's frame, so an attacker who clanked into
//     ReboundStop (237) on the frame its hit landed -- a smash or a tilt -- is booked as move id 1, which the table
//     does not push, though the game did: on all 45 such KOs the probe read the field showed the record's move, and
//     turned to it on 33 (.cache/debug/kill-move/probe.mjs; a push the table misses, not built). A phantom's half whose tipper is in
//     no attack as it lands falls here too.
// Measured against the record's move -- the move of the state the killer carried the victim's recorded attack instance
// in, Popo's or Nana's -- over every doubles game with a record, the change on and off on the same frames
// (.cache/debug/kill-move/net.mjs; OUTSTANDING.md 7a, "A KO's move off the stale table's push", for the figures). Left
// wrong: a Sheik's needle lying still beside the victim, which the table's projectile pick takes for the hit on a throw's
// release or a trade, where the field stood at the right move. *Superseded (8 Nov 2026): the pick passes over a needle
// not flying on the frame before since (src/staleMoves.mjs, stillNeedle), and the four KOs come out right
// (.cache/debug/needle-pick/net3.mjs); and the field stood at the right move on three of them, not walk 601 f9395's,
// where it showed a forward aerial (14) and the record names her neutral aerial (13).* Singles keeps upstream's field,
// as the regression test holds it to upstream; the same standing field can come up there against an Ice Climbers
// opponent, Nana a last victim apart from Popo, which is not measured. SDS_NO_KILL_MOVE_BOOKED=1 reads lastAttackLanded
// on k again.
function killMoveOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex) {
  const field = frames[k]?.players[killerIndex]?.post?.lastAttackLanded;
  if (playerIndices.length <= 2 || process.env.SDS_NO_KILL_MOVE_BOOKED === "1") return field;
  const turned = [];
  for (const group of ["players", "followers"]) {
    const now = frames[k]?.[group]?.[killerIndex]?.post?.lastAttackLanded;
    const was = frames[k - 1]?.[group]?.[killerIndex]?.post?.lastAttackLanded;
    if (now != null && now !== NO_MOVE && was != null && now !== was) turned.push(now);
  }
  if (turned.length === 1) return turned[0];
  return bookedMove(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex) ?? field;
}
