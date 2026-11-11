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

import { isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken, animations, characters } from "@slippi/slippi-js";
import { resolveAttacker, bookedMove, bookingsOn, landedItems, landingLaunchCandidates } from "./resolveAttacker.mjs";
import { hitDamage, isMagnifyingGlassTick } from "./magnifyingGlass.mjs";
import { moveIdOf } from "./staleMoves.mjs";
import { selectIdOnFrame } from "./replayFlags.mjs";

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
 *   killMoveFrame: number | null,
 *   moveLabel: { kind: "item", itemType: number } | { kind: "grab-release" } | null }[]}
 *
 * killMoveFrame is the last damaging hit before the death whether or not a move
 * could be named from it, so the two nulls stay distinguishable: no frame means
 * no hit was in the lookback at all, and a frame with a null moveId means there
 * was a hit that could not be named — see creditFor. Where the game's own credit
 * names the killer, the frame can be older than the lookback: the stock's last
 * hit (lastHitThisStock); so no frame there means the stock's last damaging hit
 * put the victim in no hitstun, or nothing hit them this stock. *In doubles since
 * 8 Nov 2026, where the credit names the killer and no hit of his was found, the
 * frame is the stock's last damaging hit where that caused no hitstun and the
 * killer landed it (lastLandingThisStock); so no frame there means nothing damaged
 * them this stock, or the last thing that did was not the killer's.*
 *
 * moveLabel, in doubles, says what the killing hit was where it names no move (a
 * null moveId with a frame): an item of the killer's, by its kind (the decomp's
 * It_Kind number, the replay's item type), or a grab release (killLabelOf).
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
        moveLabel: credit.moveLabel ?? null,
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

// The stock's last landing that caused no hitstun, where it is the last thing that damaged the victim this stock:
// walked back as lastHitThisStock walks, the glass's point passed over, it is the last damaging frame -- returned only
// where that hit left the victim in no damage, grabbed or command-grabbed state (isHitFrame false), else null. Read in
// doubles, for a KO the game's own credit names a killer for, to name the move where the killer landed it (creditFor).
// A Fox's laser, a Mario's cape or a Dr. Mario's sheet, a Tornado's first hit: each leaves a victim already free of
// hitstun in the state they were in, so killingHitFrame and lastHitThisStock pass it over. On the 14 read it wrote the
// victim's lastHitBy on 11 (on 3 it already named the killer), turned their instanceHitBy on all 14, and turned the
// killer's lastAttackLanded on 12 (it stood at the same move on 2, where the stale table's push names it). Read over the native-record games (8 Nov 2026; OUTSTANDING.md
// 7a, "The KO move's last cases, read"): 14 KOs with no move frame were such a hit, 60-249 frames before the death, and
// 10 more had one after somebody else's hitstun hit; naming it matched the record's move on every one read.
// SDS_NO_KILL_NO_HITSTUN=1 turns it off.
function lastLandingThisStock(frames, deathFrame, victimIndex) {
  for (let k = deathFrame - 1; ; k--) {
    const post = frames[k]?.players[victimIndex]?.post;
    const before = frames[k - 1]?.players[victimIndex]?.post;
    if (!post || !before || isDyingState(post.actionStateId) || isDyingState(before.actionStateId)) return null;
    if (!damagedOn(post, before) || isMagnifyingGlassTick(post, before, { frames, frameNumber: k, playerIndex: victimIndex })) continue;
    return isHitFrame(post, before) ? null : k;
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
// what any of the ten shows. The move left null is the owner's call, not built.* *Built since, at the owner's word
// (8 Nov 2026): in doubles that later landing names the move (lastLandingThisStock).*
// The frame the victim's dying run began, the death frame or before it. A singles KO is counted where the stock falls
// (lostStock), and a star or up KO falls 94 or 131 frames after the dying state began; killingHitFrame and the stock
// walks stop at the first frame before the death the victim is dying (their guards since 7 Nov 2026), so walked from
// the stock's fall they found nothing. Found by the review of 8 Nov 2026 on the second set's singles games (walks 245
// and 248: the last hit the killer's own, 13.16 to 17.00 into a damage state, named with SDS_NO_KILL_LOOKBACK_GUARDS=1);
// measured in OUTSTANDING.md 7a, "The KO move's last cases, built". A doubles KO is counted as the dying state begins
// (didDie), so there it is the death frame. SDS_NO_KILL_DYING_START=1 walks from the death frame again.
function dyingRunStart(frames, deathFrame, victimIndex) {
  if (process.env.SDS_NO_KILL_DYING_START === "1") return deathFrame;
  let start = deathFrame;
  while (isDyingState(frames[start - 1]?.players[victimIndex]?.post?.actionStateId)) start--;
  return start;
}

function creditFor(frames, deathFrame, victimIndex, playerIndices, characterByIndex) {
  const INVALID = 6;
  const walkFrom = dyingRunStart(frames, deathFrame, victimIndex);
  const hitFrame = killingHitFrame(frames, walkFrom, victimIndex);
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
    const older = lastHitThisStock(frames, walkFrom, victimIndex);
    if (older !== null) {
      const resolved = resolveAttacker(frames[older], victimIndex, playerIndices, characterByIndex, frames, older);
      moveFrame = older;
      moveLander = resolved && resolved.index != null && resolved.index !== victimIndex ? resolved.index : null;
    }
  }

  // In doubles, where the game's credit names the killer and no hit of his names the move -- none found, or the last
  // hitstun hit somebody else's -- a later landing of his that caused no hitstun, the last thing that damaged the victim
  // this stock, is the killing hit the move is named off (lastLandingThisStock). Not where his own hitstun hit is found:
  // the first build took the later landing there too, and over the native-record games renamed 17 KOs the killer's
  // smash, tilt or aerial had named -- a forward smash to the laser that tagged the falling victim -- which the owner's
  // choice (8 Nov 2026, KOs naming no move) did not take in (.cache/debug/ko-census/net-native-main.txt, net-2026-10.txt).
  const doubles = playerIndices.length > 2;
  if (doubles && credited && killerIndex !== null && (moveFrame === null || moveLander !== killerIndex) && process.env.SDS_NO_KILL_NO_HITSTUN !== "1") {
    const last = lastLandingThisStock(frames, walkFrom, victimIndex);
    if (last !== null && (moveFrame === null || last > moveFrame)) {
      const resolved = resolveAttacker(frames[last], victimIndex, playerIndices, characterByIndex, frames, last);
      if (resolved?.index === killerIndex) {
        moveFrame = last;
        moveLander = killerIndex;
      }
    }
  }

  const landed = killerIndex !== null && killerIndex === moveLander ? killMoveOf(frames, moveFrame, victimIndex, killerIndex, playerIndices, characterByIndex) : null;
  const moveId = landed == null || landed === NO_MOVE ? null : landed;
  const labelled = doubles && moveId === null && moveFrame !== null && killerIndex !== null && killerIndex === moveLander && process.env.SDS_NO_KILL_LABELS !== "1";
  const moveLabel = labelled ? killLabelOf(frames, moveFrame, victimIndex, killerIndex, playerIndices, characterByIndex) : null;
  return { killerIndex, hitFrame: moveFrame, moveId, moveLabel };
}

// The character a fighter is on a frame (a Zelda or Sheik transforms), by name, for moveIdOf.
function characterNameOn(post, picked) {
  return characters.getCharacterInfo(selectIdOnFrame(post, picked))?.name ?? null;
}

// How far back from the hit a reflected projectile is walked to the frame it came into its reflector's hands. A bound,
// not a measurement: the five reflections read changed hands 27-47 frames before the hit, and a held item can be kept
// indefinitely (a held turnip runs no life timer, itpeachturnip.c at doldecomp master 2f8eab8), so a hold longer than
// the bound names nothing -- a KO falls to the field, the stale push and the label; a punish's or a combo's entry
// (landingMoveOf, through entryMoveOf, since 9 Nov 2026) to the field and the stale push.
const REFLECT_LOOKBACK = 600;

// The frame an item listed as the lander's on frame t -- the killer's, or since 9 Nov 2026 an entry's attacker's --
// came into his hands from another player -- walked back while it is listed as his, to a frame it is listed under
// another player -- or null: his since it was first listed (his own, or a common item he took up first), or still his
// at the bound.
function handOff(frames, spawnId, t, killer, playerIndices) {
  let handed = null;
  for (let u = t; u >= t - REFLECT_LOOKBACK - 1; u--) {
    const listed = (frames[u]?.items ?? []).find((it) => it?.spawnId === spawnId);
    if (!listed) return null;
    if (listed.owner !== killer) return playerIndices.includes(listed.owner) ? handed : null;
    handed = u;
  }
  return null;
}

// reflected-at-birth (bornListing; SDS_NO_REFLECTED_AT_BIRTH_MOVE=1 turns it off; 10 Nov 2026, the merge session's
// call: "Naming a reflected shot's entry by its reflector, where the record names his 21 or 19, is the same choice
// applied to entries", the owner's of 8 Nov for the KOs): a shot reflected inside the frame it was made is first listed
// already its reflector's (Item_80269F14 hands it over before it is ever listed; resolveAttacker's reflectedAtBirth
// reads it the same way, for the needle and the lasers, by reflectorMultiplier's 360-368 and 182), so handOff, walking
// back to its first listing, finds no hand-off. Such a shot is read off its kind: one first listed under a fighter
// whose character on that frame does not make it is taken to have come into his hands at that first listing, and is
// named by his state then. That premise holds for an item a fighter's move makes; it fails for an item made by another
// item, which copies its parent's attack identity (it_8027B0C4, doldecomp/melee 2f8eab8) and is first listed under
// whoever holds the parent: a PK Fire pillar (67), made where its bolt lands under the bolt's owner then
// (it_2725_Logic23_DmgDealt calling itNesspkfirepillar_802AA494 with ip->owner, it/kinds/itnesspkfire.c). Walk 1752
// (20250412T210003): bolt 41 handed to a Fox's powershield at f5150, the pillar, 42, first listed his at f5153,
// carrying the instance the bolt took at the hand-off (1884; read by the review of this reading, 10 Nov 2026,
// .cache/debug/review-br/f1v/inst.mjs). So the pillar is left out (ITEM_KIND_MADE_BY_ITEM); it names nothing either way
// there, the Fox in 182 at both frames. A Thunder Jolt's second article (90, 92, 148, 150) is kept: it is stamped from
// its owner fighter on its spawn frame (it_802B4224 through Item_InitSpawnCommonFields; the stale table's
// joltSpawnIdentity reads it so), so his state at its first listing is the record's -- inferred from the decomp, no
// such row censused. The kinds' makers off the decomp's It_Kind enum (src/melee/it/forward.h at 2f8eab8, counted from
// It_Kind_Capsule = 0; Kirby's copies, 130-157, Kirby's), this project's own map of the items a fighter's own moves
// make, held articles and props among them (a Blaster, a cape, a bat), which are first listed under their maker and so
// never read here: a common item, a Pokemon's, names no maker. 53, It_Kind_Unk2, the star a Kirby spits an inhaled item
// as, is his (it_802F295C, it/kinds/it_2F28.c, called from ftKb_SpecialNSpit0_Anim and Spit1_Anim, both parents the
// Kirby; none listed in the scored sets, so it moves nothing; the review of this reading -- read off the decomp, not
// observed: none listed over the 15 Kirby doubles games of both sets, all in the main collection,
// .cache/debug/review-br/spit-star.mjs, its output kept since in .cache/debug/review-cc/spit-star-out.txt); 52, the
// star a Kirby loses
// his copy as, is left out (it_802ADA1C spawns it with no parent, listed with owner -1). A Nana's items are listed
// under her player's port, so the step reads Popo's state for her too; and every reflection a climber makes is a
// powershield (GuardReflect, 182, move 1), which names nothing. Where the lander has a Nana on the frame the item came
// into his hands, the step stands aside for the item, by the handOff path and this one alike
// (SDS_NO_REFLECTOR_NANA_ASIDE=1 turns it off; the review of this reading; inferred from the move list, no case seen in
// the class census). Not read: a shot whose spawn record names the lander that came back to him through a later
// hand-off -- his own shot sent back, or one he reflected at birth reflected again and back -- goes to bornAt alone and
// names nothing, falling to the field or the table; inferred from the code at the review, unmeasured; 0 such owner
// sequences over 18 native-record games with a Fox or Falco on each team (.cache/debug/review-br/aba.mjs, aba2.mjs)
// *(no output kept; measured since over every such doubles game, 1,399 -- the main collection's 410 with the record,
// .cache/debug/born-reflect/aba2-out.txt, and the second set's 81 and the main collection's older 908,
// .cache/debug/review-cc/mine/aba2-2026-10-out.txt and aba2-older-out.txt: one sequence, a Peach's turnip retaken,
// landing on nobody after; the merge session's review of 15b2a74, 10 Nov 2026, its #2, and the clanked charge's review,
// 10 Nov 2026)*.
// Censused before it was built, over every doubles game with a record (.cache/debug/born-reflect/census.mjs into full/,
// rows.jsonl; its test looser than bornListing's -- the first listing's owner alone, Kirby taken to 160, a 2,000-frame
// walk -- and every one of its 42 hits meets bornListing's own conditions, by the review's probe,
// .cache/debug/review-br/f6-probe.mjs *(as built, 40 of the 42: the pillar's two, walk 1752 f5166 and f5231, are left
// out by ITEM_KIND_MADE_BY_ITEM; the merge session's review of 15b2a74, 10 Nov 2026, its #1)*): 42 punish entries, the
// same 42 combos and no KO had such a shot land -- 18 in a
// reflector whose move names one, 16 a Fox's or Falco's Reflector (21) and 2 a Mario's cape (19), named so by the
// reflector's state at the first listing: 16 wrong to right (15 Reflector, 1 cape, the second set's walk 239 f104) and
// 2 right either way (walk 824 f12216, the cape's 19; walk 1632 f59, the Reflector's 21); and 24 a powershield
// (GuardReflect, 182, move 1), which names nothing, so they stand as they were, out of the powershield class, whose
// chip is the owner's open question *(in that class, rather, and kept out of the reading: its part first listed already
// the shielder's; of the 474's 123 wrong entries whose record carrier was first in 182, 99 lie outside this census,
// five traced as shots handed to the shield after they were made, which handOff reads at 182, move 1, and passes, the
// rest inferred; all 123 wrong today, 123 of the 380, .cache/debug/review-cc/mine/stand123.txt; OUTSTANDING.md 7a, "A
// shot reflected at birth named by its reflector -- built", its note on the 24; the merge session's review of 15b2a74,
// its #3)* -- 22 of them shots reflected at birth and 2 landings of one PK Fire pillar, walk
// 1752 f5166 and f5231, made by a bolt the powershield sent back 3 frames before. Of the landing launch's 38 wrong
// entries where no candidate fits (OUTSTANDING.md 7a, "The landing launch", "What it does not reach"), the 15 the
// record names 21 and the one it names 19 are 16 of these, and of the 22 it names move 1, 21 are powershields and one,
// the second set's walk 154 f5660, a Young Link's own arrow, no reflection.
const reflectedAtBirth = () => process.env.SDS_NO_REFLECTED_AT_BIRTH_MOVE !== "1";
const reflectorNanaAside = () => process.env.SDS_NO_REFLECTOR_NANA_ASIDE !== "1";
const ITEM_KIND_MAKER = (() => {
  const m = {
    48: "Mario", 49: "Dr. Mario", 50: "Kirby", 51: "Kirby", 53: "Kirby", 54: "Fox", 55: "Falco", 56: "Fox", 57: "Falco", 58: "Link",
    59: "Young Link", 60: "Link", 61: "Young Link", 62: "Link", 63: "Young Link", 64: "Link", 65: "Young Link", 74: "Fox", 75: "Falco",
    76: "Link", 77: "Young Link", 78: "Ness", 79: "Sheik", 80: "Sheik", 81: "Pikachu", 82: "Pichu", 83: "Mario", 84: "Dr. Mario", 85: "Sheik",
    86: "Yoshi", 87: "Yoshi", 88: "Yoshi", 89: "Pikachu", 90: "Pikachu", 91: "Pichu", 92: "Pichu", 97: "Sheik", 98: "Peach", 99: "Peach",
    100: "Bowser", 101: "Ness", 102: "Ness", 103: "Peach", 104: "Peach", 105: "Luigi", 106: "Ice Climbers", 107: "Ice Climbers", 108: "Zelda",
    109: "Zelda", 110: "Mewtwo", 111: "Peach", 112: "Mewtwo", 113: "Ice Climbers", 123: "Young Link", 124: "Mr. Game & Watch",
  };
  for (let k = 66; k <= 73; k++) m[k] = "Ness";
  for (let k = 93; k <= 96; k++) m[k] = "Samus";
  for (let k = 114; k <= 122; k++) m[k] = "Mr. Game & Watch";
  for (let k = 130; k <= 157; k++) m[k] = "Kirby";
  return m;
})();
// Items made by another item, first listed under whoever holds the parent (above): not read as reflected at birth.
const ITEM_KIND_MADE_BY_ITEM = new Set([67]);
// The frame a shot listed as `killer`'s on frame t came into his hands at its birth -- its first listing, his
// throughout, his character then not its kind's maker -- or null.
function bornListing(frames, spawnId, typeId, t, killer, characterByIndex) {
  const maker = ITEM_KIND_MAKER[typeId];
  if (!maker || ITEM_KIND_MADE_BY_ITEM.has(typeId)) return null;
  let first = null;
  for (let u = t; u >= t - REFLECT_LOOKBACK - 1; u--) {
    const listed = (frames[u]?.items ?? []).find((it) => it?.spawnId === spawnId);
    if (!listed) break;
    if (listed.owner !== killer) return null;
    first = u;
  }
  if (first === null || (frames[first - 1]?.items ?? []).some((it) => it?.spawnId === spawnId)) return null;
  const post = frames[first]?.players?.[killer]?.post;
  return post && characterNameOn(post, characterByIndex.get(killer)) !== maker ? first : null;
}

// The move of the reflector whose reflected projectile landed a hit on the victim on k, or null: the killing hit, and
// since 9 Nov 2026 a punish's or a combo's entry's first hit (landingMoveOf, read by entryMoveOf), `killerIndex` that
// hit's lander. A Shine's or a cape's
// reflection moves the item's owner to the reflector (Item_80269F14, where the item's xDCC_flag.b1 is clear; a Mewtwo's
// Shadow Ball keeps its owner, and an item that keeps its owner names nothing here) and re-stamps its attack-stats instance -- the one the record carries -- but never its stale
// identity, the maker's move id and instance it took at spawn (Item_80269F14 and it_8027B070, doldecomp master 2f8eab8),
// so the reflector's lastAttackLanded and the stale table's push both name the maker's move: a Samus's charge shot sent
// back by a Fox's Reflector showed as his "Neutral B", a missile as his "Side B" (OUTSTANDING.md 7a, "The KO move's
// last cases, read"). Named here instead is the reflector's own move: his state on the frame the item came into his
// hands, read off an item of his the table booked as landing on the victim on k whose spawn record names another maker
// (landedItems) *(since 10 Nov 2026 also one whose spawn record names him, where bornListing finds it reflected at
// birth: first listed already his, his from that listing, of a kind his character on that frame does not make, read at
// that first listing -- reflected-at-birth, above, SDS_NO_REFLECTED_AT_BIRTH_MOVE=1; and not where he has a Nana then,
// SDS_NO_REFLECTOR_NANA_ASIDE=1)*. A state of move id 1 there -- an item caught or picked up -- names nothing, and the
// item is labelled
// (killLabelOf) where a KO is read. SDS_NO_KILL_REFLECTOR=1 turns it off for the KOs alone (killMoveOf); the entries
// always read it (landingMoveOf's `reflector`).
function reflectorMoveOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex) {
  // Only an item of the killer's listed beside the hit that came into his hands from another player, read off its own
  // listings (handOff): landedItems builds the stale table as far as k, which a KO the field names would otherwise
  // never need (the page's cost, OUTSTANDING.md 7a, "The cost") -- *since 9 Nov 2026 not quite: where a fighter besides
  // the victim and a killer with no Nana was hurt on k, landingMoveOf's precheck (landedOnSeveral) asks the table too,
  // and where both climbers turned it always fell to bookedMove (the merge's review of 9 Nov 2026)* *(since 10 Nov 2026
  // not at all: the landing launch's shape test, landingLaunchMove, asks the table's bookings on every fighter on every
  // doubles reading that gets past the reflector, so every doubles KO and entry builds the table to k+1, and this
  // pre-check saves only landedItems' walk; the merge session's review of the landing launch, 10 Nov 2026, its #12)*
  // *(narrowed the same day by the shape test's precheck: the table is asked only where a slot of the attacker's shows
  // a landing and his slots and fields name fewer than two moves; timed, no cost resolved, OUTSTANDING.md 7a)*. The
  // review of 8 Nov 2026 found the first pre-check --
  // any item of the killer's listed -- building the whole table on a Young Link's KO whose arrows lay about. Since
  // 9 Nov 2026 the doubles entries build the table as far as their last entry whose field did not turn anyway
  // (bookedMove, through landingMoveOf) *(superseded 10 Nov 2026: landingMoveOf asks the landing launch's shape test
  // ahead of the turn, and landingLaunchMove reads the table's bookings wherever a slot of the attacker's shows a
  // landing and his slots and fields name fewer than two moves -- a turned melee landing whose freeze is fresh among
  // them -- so the entries build the table as far as their last such reading too, and an unturned entry whose slots
  // name two moves and whose launch fits one returns without it; the merge session's review of the landing launch,
  // its #2, marked here at the merge session's check of 35abe78, 10 Nov 2026)*, so in doubles this saves little there;
  // and the hand-off walk runs once per
  // entry (OUTSTANDING.md 7a, "A punish's move entries against the record, built", its cost).
  const handedAt = new Map();
  // And a shot reflected at birth, which shows no hand-off (reflected-at-birth, above): its first listing.
  const bornAt = new Map();
  for (const t of [k, k - 1]) {
    for (const it of frames[t]?.items ?? []) {
      if (it?.spawnId == null || it.owner !== killerIndex || handedAt.has(it.spawnId)) continue;
      const handed = handOff(frames, it.spawnId, t, killerIndex, playerIndices);
      handedAt.set(it.spawnId, handed);
      if (handed === null && reflectedAtBirth()) bornAt.set(it.spawnId, bornListing(frames, it.spawnId, it.typeId, t, killerIndex, characterByIndex));
    }
  }
  if (![...handedAt.values(), ...bornAt.values()].some((h) => h !== null)) return null;
  const items = landedItems(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex);
  for (const item of items ?? []) {
    if (item.maker == null) continue;
    // A shot made by another player and handed to the killer later, or one first listed his at its birth, its spawn
    // record's maker the killer himself (the table books the first owner among the players). A shot of his own made,
    // sent away and handed back is not read (reflected-at-birth's note, above).
    const handed = item.maker !== killerIndex ? (handedAt.get(item.spawnId) ?? null) : (bornAt.get(item.spawnId) ?? null);
    if (handed === null) continue;
    // A climber's reflection is a powershield, and Popo's post stands for Nana's here (the note above): stand aside.
    if (reflectorNanaAside() && frames[handed]?.followers?.[killerIndex]?.post) continue;
    const post = frames[handed]?.players?.[killerIndex]?.post;
    const move = post ? moveIdOf(characterNameOn(post, characterByIndex.get(killerIndex)), post.actionStateId) : null;
    if (move != null && move !== NO_MOVE) return move;
  }
  return null;
}

// The grab's states from the catch to the pummel, Catch to CatchAttack (212-217; 212 and 214 the catch itself, which
// the release reading met on the frame a victim was caught): a holder hit in one lets go, the release booked under his
// attack id (ftCo_800DCFD4, ftColl_8007891C; doldecomp master 2f8eab8), move id 1 in all but the pummel.
const CATCH_HOLD_STATES = new Set([212, 213, 214, 215, 216, 217]);

// What the killing hit was where it names no move (the game's own move id 1), in doubles: an item of the killer's the
// table booked as landing on the victim on k -- a turnip, a Bob-omb, a Beam Sword thrown or dropped -- by its kind; or
// a grab release, the killer holding on k-1 and hit on k, the release's own figure landing on the victim. Read over the
// native-record games (8 Nov 2026; OUTSTANDING.md 7a, "The KO move's last cases, read"): of 25 such KOs, 15 items and
// 10 releases; as built, 24 are labelled -- the second set's walk 142 f4429, a Young Link's bomb 25.71 from the victim
// on k-1, past the pick's PROJECTILE_RADIUS of 25, is booked by the table as his jump's move 1 and goes unlabelled (the
// review of 8 Nov 2026). The release is read first, and a pummel's hit (217) carries its own move id, so it names Pummel
// before a label is asked. *Not where the pummel ran its last frame on k-1, since 9 Nov 2026: the holder is in CatchWait
// (move id 1) when the hit lands on k, his field turns to 1, landingMoveOf's turn to move id 1 names no move, and the
// KO is labelled a grab release -- walk 858 f8106, whose Sheik's CatchAttack ran counters 0-23 over f7918-f7944 (slippi-js
// gives it 23 frames, and her other full runs in that game go to CatchWait the frame after 23), the record naming an
// instance (2533) between her posts' 2527 and 2535; inferred from the posts, unscored. A release in the middle of a pummel
// keeps the pummel's instance and field (f3647 of the same game, hit at counter 14: the victim's instanceHitBy her
// pummel's 1186, her field standing at 52; .cache/debug/punish-residue/review/probe-pummel.mjs).* Slippi Launcher's own wording for a killing punish
// with no moves is "Grab Release". Null where neither reads. SDS_NO_KILL_LABELS=1 turns it off.
function killLabelOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex) {
  // The release first: the stale table's pick books an item of the holder's beside the victim whatever its state, and a
  // holder hit out of a hold is never frozen afresh, so the pick runs for him (the review of 8 Nov 2026, on frames with
  // a turnip laid beside a real release; no real case read). Popo's posts and Nana's, who grabs on her own.
  for (const group of ["players", "followers"]) {
    const was = frames[k - 1]?.[group]?.[killerIndex]?.post;
    const now = frames[k]?.[group]?.[killerIndex]?.post;
    if (was && now && CATCH_HOLD_STATES.has(was.actionStateId) && hitDamage(now, was) > 0) return { kind: "grab-release" };
  }
  const items = landedItems(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex);
  if (items?.length) return { kind: "item", itemType: items[0].typeId };
  return null;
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
//   - since 8 Nov 2026, a reflected projectile's reflector's own move, where the killer landed one (reflectorMoveOf);
//   - lastAttackLanded where it turned on k: the game wrote it on a landing that frame. An Ice Climbers killer's two
//     fields are each read, Popo's and Nana's (followers), and the one that turned is taken where only one did --
//     Popo hit out of a throw on the frame Nana's forward smash lands shows his throw nowhere, Nana's field the smash;
//   - else the move the table pushed for this landing (bookedMove), which a field left standing cannot hide;
//   - else lastAttackLanded as it stands (Popo's, for the climbers), where the table pushed nothing for the killer or
//     pushed move id 1. The table reads the attacker's state on the landing's frame, so an attacker who clanked into
//     ReboundStop (237) on the frame its hit landed -- a smash or a tilt -- is booked as move id 1, which the table
//     does not push, though the game did: on all 45 such KOs the probe read the field showed the record's move, and
//     turned to it on 33 (.cache/debug/kill-move/probe.mjs; a push the table misses, not built). *Built since 10 Nov
//     2026 in the melee branch (T4, reboundSwingPush in src/staleMoves.mjs; SDS_NO_REBOUND_SWING_PUSH=1 restores the
//     move-1 booking): the table pushes the swing under the attacker's state on the frame before. This is inferred from
//     the field and the record naming the swing; the push itself is not observed. Whether every one of the 45 KOs now
//     books the swing is not measured. T4 reads Popo alone, and a move-1 booking from the projectile pick or the phantom
//     branch beside a rebound is not covered (OUTSTANDING.md 7a, "The stale table's misreadings the entries met, built:
//     T1-T6").* A phantom's half whose tipper is in
//     no attack as it lands falls here too.
// *Since 9 Nov 2026 the KOs read landingMoveOf's five readings too (below): a phantom's tip, ahead of the field's last
// step where no field turned and the table pushed nothing, for a half landing as the victim's freeze runs out (one inside
// a running freeze still falls to the field); the table's booking over a single turn where the killer landed on two
// fighters; Nana's hit over Popo's turn to his throw's release where both climbers turned; a turn to move id 1 read as
// no move, where the old order fell to the booking; and the rebound's swing where the table booked move id 1 and the
// field did not turn. Over every doubles game with a record they change two of 68,720 KOs: walk 2945 f5191, wrong to
// right (Nana's forward smash beside Popo's throw letting go), and walk 858 f8106, unscored, Pummel to a grab release
// (killLabelOf, above; OUTSTANDING.md 7a, "The KO reading's residue in the entries, read").*
// *Since 10 Nov 2026 the KOs read the landing launch too, after the reflector and ahead of the turn: where the killer's
// landing signals on k (his slots' fresh freezes or clanks, his fields' turns, the stale table's bookings of him) name
// two or more moves, the move of the one landing whose hitbox wrote the victim's launch (landingLaunchMove, below;
// SDS_NO_LANDING_LAUNCH=1). Of the 65,724 KOs with a credited killer and a killing hit (of 68,720), 14 have the shape
// and 8 one fit, each the same move as before; netted off then on, every one of the 68,720 KOs the same
// (.cache/debug/launch-census/; OUTSTANDING.md 7a, "The landing launch").*
// Measured against the record's move -- the move of the state the killer carried the victim's recorded attack instance
// in, Popo's or Nana's -- over every doubles game with a record, the change on and off on the same frames
// (.cache/debug/kill-move/net.mjs; OUTSTANDING.md 7a, "A KO's move off the stale table's push", for the figures). Left
// wrong: a Sheik's needle lying still beside the victim, which the table's projectile pick takes for the hit on a throw's
// release or a trade, where the field stood at the right move. *Superseded (8 Nov 2026): the pick passes over a needle
// not flying on the frame before since (src/staleMoves.mjs, stillNeedle), and the four KOs come out right
// (.cache/debug/needle-pick/net3.mjs); and the field stood at the right move on three of them, not walk 601 f9395's,
// where it showed a forward aerial (14) and the record names her neutral aerial (13).* Singles keeps upstream's field,
// ~~as the regression test holds it to upstream~~ *(corrected 9 Nov 2026, the punish-move merge's review: through the
// two-player branch alone; no test compares a singles KO's move -- upstream's getStats() gives none, the regression test
// compares only stocks.length, and web/scripts/check-build.mjs compares a KO's moveId only between the built worker and
// src/)*; the same standing field can come up there against an Ice Climbers
// opponent, Nana a last victim apart from Popo, which is not measured. SDS_NO_KILL_MOVE_BOOKED=1 reads lastAttackLanded
// on k again.
function killMoveOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex) {
  const field = frames[k]?.players[killerIndex]?.post?.lastAttackLanded;
  if (playerIndices.length <= 2 || process.env.SDS_NO_KILL_MOVE_BOOKED === "1") return field;
  return landingMoveOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex, { reflector: process.env.SDS_NO_KILL_REFLECTOR !== "1" });
}

/**
 * The move a landing of `attackerIndex`'s on `victimIndex` on frame k was: the KO's reading (killMoveOf, above), shared
 * since 9 Nov 2026 with the punish's and the combo's move entries (entryMoveOf, below). In doubles, in order: a reflected
 * projectile's reflector's own move, where `reflector` (reflectorMoveOf); since 10 Nov 2026, where the attacker's
 * landing signals on k name two or more moves, the move of the one landing whose hitbox wrote the victim's launch
 * (landingLaunchMove; SDS_NO_LANDING_LAUNCH=1); lastAttackLanded where it turned on k,
 * Popo's or Nana's, the one that did where only one did; the move the stale table pushed for the landing (bookedMove);
 * the field as it stands. In singles, the field. `reflector` is the KO's SDS_NO_KILL_REFLECTOR, which the entries do
 * not read.
 *
 * Since 9 Nov 2026 five readings of the landing stand beside those, each read off the residue the KO's reading left in
 * the punish entries and netted over every doubles game with a record, the KOs and the combos with them (OUTSTANDING.md
 * 7a, "The KO reading's residue in the entries, read", for the frames and the figures). Each is a hypothesis about the
 * game the frames support, and each has its switch:
 *   - one turn, of an attacker with no Nana, whose pushes the table booked on two or more fighters on k
 *     (landedOnSeveral), this victim's booking another move: the booking. Where one attacker lands on two fighters on a
 *     frame the field is written for one landing alone -- on his stored last victim (x2094), or where none was stored the
 *     first processed (ftColl_800763C0) -- so the turn can be the other's. SDS_NO_LANDING_BOOKING_OVER_TURN=1;
 *   - both climbers turned, nobody else hurt on k by the attacker (hurtBesideBy) and the table's pushes ~~on this victim
 *     alone~~ *booked on no more than one fighter* (!landedOnSeveral, which counts the fighters booked and does not ask
 *     which: corrected at the merge's review of 9 Nov 2026; a booking of his on another fighter whose lastHitBy does not
 *     name him -- a Blaster pair's, resolveBroken's -- passes it. What was censused and built is this test; the stricter
 *     one, refusing any booking of his on another fighter, is not netted), one climber a thrower whose field turned to
 *     his throw (hitBesideRelease): the other's -- the release lands in
 *     Fighter_procAnim, the hit after it, and the record credits the hit. SDS_NO_LANDING_RELEASE_AND_HIT=1;
 *   - no turn but a turn to move id 1, not a phantom's half, the freeze recorded and the attacker not frozen afresh
 *     outside a throw (frozeByOwnHit), nobody else hurt on k by him and his pushes ~~on this victim alone~~ *booked on
 *     no more than one fighter (as above)*: move id 1, the
 *     attack id the game wrote to the field for the landing (ftColl_800763C0), which it pushes nothing for (plStale skips
 *     attack id 1) -- an item stamped as its owner stood in a state of move id 1 (it_8027B0C4, where the spawn's first
 *     parent is a fighter, through it_8027B070), an item let go from the hand stamped again (it_80273F34), a grab
 *     release. SDS_NO_LANDING_TURN_TO_NO_MOVE=1;
 *   - no turn and nothing pushed for the landing (bookedMove null), for an attacker with no Nana: a phantom's half
 *     (phantomHalf) landing as the victim's freeze runs out, its tipper in a state of move id 1 on k -- the tipper's move on
 *     the freeze's first frame (phantomTipMove), the tip the record names, where the game writes the live move, 1, to the
 *     field and pushes nothing. SDS_NO_LANDING_PHANTOM_TIP=1;
 *   - no turn, not even to 1, and nothing pushed, the table's booking the attacker's move id 1, the attacker entering
 *     ReboundStop or Rebound on k (reboundSwingMove): his move on k-1, the swing that clanked as it landed -- the push
 *     itself not observed, inferred from the field and the record naming the swing. SDS_NO_LANDING_REBOUND=1.
 */
export function landingMoveOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, { reflector = true } = {}) {
  const field = frames[k]?.players[attackerIndex]?.post?.lastAttackLanded;
  if (playerIndices.length <= 2) return field;
  // A reflected projectile's landing, ahead of the field, which turned to the maker's move on four of the five KOs read.
  if (reflector) {
    const reflected = reflectorMoveOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
    if (reflected !== null) return reflected;
  }
  // Two or more moves among one player's landing signals on the frame: the one whose hitbox wrote the victim's launch
  // (landingLaunchMove).
  const launched = landingLaunchMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
  if (launched !== null) return launched;
  const turned = [];
  let turnedToNoMove = false;
  for (const group of ["players", "followers"]) {
    const now = frames[k]?.[group]?.[attackerIndex]?.post?.lastAttackLanded;
    const was = frames[k - 1]?.[group]?.[attackerIndex]?.post?.lastAttackLanded;
    if (now == null || was == null || now === was) continue;
    if (now !== NO_MOVE) turned.push({ group, move: now });
    else turnedToNoMove = true;
  }
  const hasNana = !!frames[k]?.followers?.[attackerIndex]?.post;
  if (turned.length === 1) {
    // Where an attacker with no Nana landed on two fighters on the frame, the field was written for one landing alone --
    // on his stored last victim (x2094), or where none was stored the first landing processed (ftColl_800763C0) -- so the
    // turn may be the other fighter's landing.
    if (process.env.SDS_NO_LANDING_BOOKING_OVER_TURN !== "1" && !hasNana) {
      if (landedOnSeveral(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex)) {
        const booked = bookedMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
        if (booked !== null && booked !== turned[0].move) return booked;
      }
    }
    return turned[0].move;
  }
  // Both climbers turned, one of them a throw letting go of this victim alone: the other's hit, which lands after the
  // release and is credited.
  if (
    turned.length === 2 &&
    process.env.SDS_NO_LANDING_RELEASE_AND_HIT !== "1" &&
    !hurtBesideBy(frames, k, victimIndex, attackerIndex, playerIndices) &&
    !landedOnSeveral(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex)
  ) {
    const hit = hitBesideRelease(frames, k, attackerIndex, turned, characterByIndex);
    if (hit !== null) return hit;
  }
  const phantom = phantomHalf(frames, k, victimIndex, attackerIndex);
  // The game wrote move 1 for a landing of the attacker's on this frame: on this victim alone (*as tested: nobody else
  // hurt on k names him, and his pushes are booked on no more than one fighter, which need not be this victim -- the
  // merge's review of 9 Nov 2026*), not a phantom's half, and
  // not beside a landing of his own hitbox, which froze him afresh outside a throw. "Alone" read off the posts as well as
  // the bookings: the table books nothing for a thrown item's or a released bomb's landing, the very landings that write
  // 1, so a fighter hurt beside the victim whose lastHitBy names the attacker rules it out too. Where the replay records
  // no freeze (Slippi before 3.8.0) the freeze test cannot speak, and nothing is read.
  if (
    turned.length === 0 &&
    turnedToNoMove &&
    !phantom &&
    process.env.SDS_NO_LANDING_TURN_TO_NO_MOVE !== "1" &&
    freezeRecorded(frames, k, attackerIndex) &&
    !frozeByOwnHit(frames, k, attackerIndex) &&
    !hurtBesideBy(frames, k, victimIndex, attackerIndex, playerIndices) &&
    !landedOnSeveral(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex)
  )
    return NO_MOVE;
  const booked = bookedMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
  if (turned.length === 0 && booked === null) {
    // A phantom's half landing as the victim's freeze runs out, its tipper in no attack: the tip's own move, which the
    // record names, where the game writes the live move, 1, to the field and pushes nothing (plStale_UpdateStaleMovesFrom
    // Fighter skips attack id 1). Asked only where no field turned to a move and the table pushed nothing, so that a hit
    // the table read some other way -- a shot it picked, one unseen -- is left to it; and not for an attacker with a Nana,
    // whose half may be hers. A freeze still running on k is not read as a half: a hit on a fighter already frozen can
    // read as a countdown, its own freeze one below the frame before's (CLAUDE.md, "Two hits on one frame show in the
    // freeze"). That refuses too the genuine halves that land partway through a later freeze, on the first freeze's own
    // count (OUTSTANDING.md 2, "A phantom's half lands on its own count", 20 measured), left to the reading as it was.
    // Nor where the victim was shouldered on k-1 (a cargo breaking out, its 10 dealt by nobody, which the table's own
    // phantom branch stands aside for: src/staleMoves.mjs, cargoBreakoutCarrier), nor where the tipper was catching or
    // holding on k-1 (a catch connecting writes the record's credit, naming the grab, move id 1, where what an entry
    // should say is the owner's call): the two unscored entries the reading moved as first netted, walks 816 f10383 and
    // 4530 f7702 (OUTSTANDING.md 7a, "The KO reading's residue in the entries, read").
    const victimBefore = frames[k - 1]?.players?.[victimIndex]?.post?.actionStateId;
    const tipperBefore = frames[k - 1]?.players?.[attackerIndex]?.post?.actionStateId;
    if (
      phantom &&
      !hasNana &&
      !inStates(victimBefore, CARGO_SHOULDERED_STATES) &&
      !CATCH_HOLD_STATES.has(tipperBefore) &&
      process.env.SDS_NO_LANDING_PHANTOM_TIP !== "1" &&
      (frames[k]?.players?.[victimIndex]?.post?.hitlagRemaining ?? 0) <= 0 &&
      moveOnFrame(frames, k, attackerIndex, characterByIndex) === NO_MOVE
    ) {
      const tip = phantomTipMove(frames, k, victimIndex, attackerIndex, characterByIndex);
      if (tip !== null) return tip;
    }
    // A swing that clanked into Rebound as it landed, which the table booked as the rebound's move 1 -- not where the
    // field turned to 1, which the swing's own write would not give. *Since 10 Nov 2026 the table books the swing itself
    // (T4, reboundSwingPush in src/staleMoves.mjs), so this reading, which needs the table's booking of move 1, is left
    // for SDS_NO_REBOUND_SWING_PUSH=1 -- inferred from the two tests' shapes; with T4 on, the entries' net found no entry
    // it changed (OUTSTANDING.md 7a, "The stale table's misreadings the entries met, built: T1-T6").* *Narrowed at the
    // merge's review (10 Nov 2026): T4 books the swing in the table's melee branch only, so with T4 on this reading
    // should fire only beside a move-1 booking from another branch -- the projectile pick's push of an item's spawn move
    // 1 (`spawn.moveId`), or the phantom branch's `then`, the tipper's state where the victim's freeze began, pushed
    // beside an item of his or under SDS_NO_PHANTOM_PUSH_LIVE_MOVE=1 -- or under SDS_NO_REBOUND_SWING_PUSH=1. That is
    // inferred from the tests' shapes and not measured: no net toggled SDS_NO_LANDING_REBOUND with T4 on. What the
    // entries' net found is that T4 changed no scored entry, read off the moves the six changes make, not re-run switch
    // by switch.*
    if (process.env.SDS_NO_LANDING_REBOUND !== "1" && !turnedToNoMove) {
      const swing = reboundSwingMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
      if (swing !== null) return swing;
    }
  }
  return booked ?? field;
}

// The landing launch (SDS_NO_LANDING_LAUNCH=1 turns it off; 10 Nov 2026, at the merge session's call, OUTSTANDING.md
// 7a, "The landing launch"): where the attacker's landing signals on frame k name two or more distinct moves -- his
// slots' own landings (Popo's and a Nana's, each frozen afresh by freshHitlag's test, a fall of one alone a countdown, or
// clanked, outside a guard, read at its attack: the state on k, or on k-1 where it was hurt, clanked or knocked into a
// damage state on k), his fields' turns and the stale table's bookings of him on every fighter on k: two landings, or
// one landing those signals read differently, as at walk 4793 f10318, a neutral aerial and the table's pick of a PK Fire
// pillar lying near -- the move of the one landing whose hitbox wrote the victim's launch.
// The game credits the largest knockback among a frame's hits on a fighter and launches it by that hit alone
// (ftColl_8007A06C) -- *except on a holder-transfer frame, where a held fighter's launch is her holder's slot-1, her
// credit unchanged (ftCo_800DE854; OUTSTANDING.md 2e, "The holder transfer"), which the candidates stand aside on
// since, the merge session's review of the landing launch, 10 Nov 2026* -- so where only one of his landings' hitboxes
// fits the launch at float precision *(the speed's fit; where a component of the old vector stood, the span
// combinedLaunchRange leaves, the direction not read: OUTSTANDING.md 7a, "The landing launch", the merge session's
// review of the landing launch)*, that landing is the
// credited one, the record's (resolveAttacker's landingLaunchCandidates, the two-hit launch rule's launchModelFits asked
// of one player's own landings). Where no candidate fits, or more than one, or the launch cannot speak, it stands aside.
// Read off the four one-offs the geometry reader could not settle (walks 1947 f795, 160 f4886, 2966 f5945, the second
// set's 154 f5660: OUTSTANDING.md 7a, "Put to the geometry reader"), each settled by its launch to float precision.
// Censused before it was built, over every doubles game with a record (.cache/debug/launch-census/census.mjs, on
// b7626b9 with the candidates' helper, into full/): of 801,029 punish entries, 408 have the shape -- 320 right today,
// 42 wrong, 46 unscored. On 146 the launch cannot speak and on 202 no candidate fits, where it stands aside; on 60 one
// fits: 56 the same move as today, right either way, and 4 wrong to right -- walks 1947 f795 (21 to 10), 160 f4886 (3
// to 51), 2966 f5945 (53 to 10) and 4793 f10318 (19 to 13) -- none right to wrong; never more than one. The combos the
// same. Of the 65,724 KOs with a credited killer and a killing hit (of 68,720), 14 have the shape, 8 one fit, every one
// the same move as today. The 38 wrong where none fits are all item-only frames, which have no candidate here (the item
// figures the resolver holds are its split sources', not every kind's), and 35 of them one reflected shot read two ways
// -- the field's turn to its maker's move, the table's push of it under the reflector's -- not two landings (the
// review). Re-censused on the reviewed build (the frame's characters, Nana's moves, freshHitlag's test in the shape;
// into full2/): 413 have the shape, five more, none fitting; the 60 one-fits the same. Netted off then on over every
// doubles game with a record (.cache/debug/launch-census/final-net-launch.mjs into net/, and on the reviewed build
// net2/, the same): wrong punish entries 400 to 396 of 798,498, wrong combo entries 400 to 396 of 798,508, the same
// four, none broken, every one of the 68,720 KOs the same.
function landingLaunchMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_LANDING_LAUNCH === "1" || playerIndices.length <= 2) return null;
  const moves = new Set();
  let slotLanded = false;
  for (const group of ["players", "followers"]) {
    const now = frames[k]?.[group]?.[attackerIndex]?.post;
    const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
    if (!now || !was) continue;
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    // Fresh as the candidates' freshHitlag reads it: only a fall of one is a countdown, a fall of two or more a landing
    // that overwrote its lander's freeze with its own (Fighter_procCollResolve; CLAUDE.md, "Two hits on one frame show
    // in the freeze"). *As first built this read any fall as a countdown, the stale table's frozeFresh freeze test without
    // its not-hurt condition, so the shape could miss a landing a candidate counted: walk 160 f4105, a Nana's forward
    // smash, her freeze 7 to 5 as her field turned to 10 (the landing launch's own review, .cache/debug/review-h/, 10
    // Nov 2026).*
    const fresh = now.hitlagRemaining != null && now.hitlagRemaining > 0 && !(was.hitlagRemaining != null && now.hitlagRemaining === was.hitlagRemaining - 1);
    const guard = inStates(now.actionStateId, GUARD_STATES) || inStates(was.actionStateId, GUARD_STATES);
    if ((fresh || clanked) && !guard) {
      const knocked = inStates(now.actionStateId, DAMAGE_STATES) && !inStates(was.actionStateId, DAMAGE_STATES);
      const state = hitDamage(now, was) > 0.001 || clanked || knocked ? was.actionStateId : now.actionStateId;
      // Nana's move under the player's own character, as the stale table names it (move-ids.json has no "Nana").
      const move = moveIdOf(group === "followers" ? "Ice Climbers" : characterNameOn(now, characterByIndex.get(attackerIndex)), state);
      if (move != null) {
        moves.add(move);
        slotLanded = true;
      }
    }
    if (now.lastAttackLanded != null && was.lastAttackLanded != null && now.lastAttackLanded !== was.lastAttackLanded) moves.add(now.lastAttackLanded);
  }
  // The precheck (the merge session's review of the landing launch, its #2 and #12, 10 Nov 2026;
  // SDS_NO_LANDING_LAUNCH_PRECHECK=1 asks the table always, as first built): the table's bookings are asked only where
  // they can matter. A candidate passes the slot test above -- the same freshness, clank and guard, its move named the
  // same way -- so where no slot shows a landing with a move no candidate can name one, and nothing is asked; where the
  // slots and fields name two moves already the bookings can only add more, and are not asked either. Exact by
  // construction: it changes no reading, only which readings build the stale table (OUTSTANDING.md 7a, "The landing
  // launch", its review).
  const precheck = process.env.SDS_NO_LANDING_LAUNCH_PRECHECK !== "1";
  if (precheck && !slotLanded) return null;
  if (!precheck || moves.size < 2)
    for (const v of playerIndices)
      for (const group of ["players", "followers"])
        for (const b of bookingsOn(frames, k, v, playerIndices, characterByIndex, group) ?? []) if (b.attacker === attackerIndex) moves.add(b.moveId);
  if (moves.size < 2) return null;
  const candidates = landingLaunchCandidates(frames, k, victimIndex, attackerIndex, characterByIndex);
  if (!candidates) return null;
  const fitting = [...new Set(candidates.filter((c) => c.fits === true).map((c) => c.move))];
  return fitting.length === 1 && fitting[0] != null ? fitting[0] : null;
}

// The states the rules below read off a fighter's posts (src/staleMoves.mjs keeps copies of its own): ReboundStop and
// Rebound (237, 238), the four throws (219-222) and the four thrown states (239-242).
const REBOUND_STATES = [237, 238];
const THROWING_STATES = [219, 222];
const THROWN_STATES = [239, 242];
// Shouldered by a Donkey Kong (266-270), as src/staleMoves.mjs's CARGO_SHOULDERED.
const CARGO_SHOULDERED_STATES = [266, 270];
const inStates = (state, [lo, hi]) => state != null && state >= lo && state <= hi;
// The guard states (0xb2-0xb6) and the damage states (0x4b-0x5b), as the resolver's GUARD_RANGE and DAMAGE_RANGE read
// them, for the landing launch's slots (landingLaunchMove, above).
const GUARD_STATES = [0xb2, 0xb6];
const DAMAGE_STATES = [0x4b, 0x5b];
// How near the victim an item of the tipper's has to lie for a phantom's half to be left to the item: the stale table's
// VANISHED_PROJECTILE_RADIUS, the widest reach it grants a projectile, as its phantom branch reads it.
const TIP_ITEM_RADIUS = 60;

// Whether the attacker (Popo's slot, as the stale table reads him) froze afresh on k unhurt: a freeze his own landing
// gives him (Fighter_procCollResolve), a shield's or a clank's too, as the table's frozeFresh reads it.
function attackerFrozeFresh(frames, k, attackerIndex) {
  const now = frames[k]?.players?.[attackerIndex]?.post;
  const was = frames[k - 1]?.players?.[attackerIndex]?.post;
  return !!now && !!was && (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && !(hitDamage(now, was) > 0);
}

// Whether the attacker froze afresh on k outside a throw -- where his own hitbox landing froze him, not the freeze a
// thrower shares when the fighter he holds is hit.
function frozeByOwnHit(frames, k, attackerIndex) {
  return attackerFrozeFresh(frames, k, attackerIndex) && !inStates(frames[k]?.players?.[attackerIndex]?.post?.actionStateId, THROWING_STATES);
}

// The move of the attacker's state on frame t (Popo's for the climbers), by the character the frame records.
function moveOnFrame(frames, t, attackerIndex, characterByIndex) {
  const post = frames[t]?.players?.[attackerIndex]?.post;
  return post ? moveIdOf(characterNameOn(post, characterByIndex.get(attackerIndex)), post.actionStateId) : null;
}

// Whether the victim's damage on k is a phantom's half, as the stale table's phantom branch reads one (src/staleMoves.mjs,
// landHits): damage taken with no fresh freeze while a freeze was running, the attacker not frozen afresh by a hit of his
// own, and no throw of his letting go of the victim.
function phantomHalf(frames, k, victimIndex, attackerIndex) {
  const now = frames[k]?.players?.[victimIndex]?.post;
  const was = frames[k - 1]?.players?.[victimIndex]?.post;
  if (!now || !was || !(hitDamage(now, was) > 0) || !((was.hitlagRemaining ?? 0) > 0)) return false;
  if ((now.hitlagRemaining ?? 0) > 0 && !(now.hitlagRemaining < was.hitlagRemaining)) return false;
  if (attackerFrozeFresh(frames, k, attackerIndex)) return false;
  const aWas = frames[k - 1]?.players?.[attackerIndex]?.post;
  return !(inStates(was.actionStateId, THROWN_STATES) && inStates(aWas?.actionStateId, THROWING_STATES));
}

// The move of a phantom's tip: the attacker's state on the first frame of the freeze the half lands in -- the frame
// before, where he was hurt on that frame -- or null where that names move 1, or an item of his lay within
// TIP_ITEM_RADIUS of the victim then (an item's tip pushes the item's own identity). Every item of his counts here, a
// weapon or a prop among them, which the table's phantom branch passes over: the wider test reads fewer halves, the side
// this errs on, and is the one netted.
function phantomTipMove(frames, k, victimIndex, attackerIndex, characterByIndex) {
  let start = k - 1;
  for (;; start--) {
    const cur = frames[start]?.players?.[victimIndex]?.post;
    const pre = frames[start - 1]?.players?.[victimIndex]?.post;
    if (!cur || !pre) break;
    if ((cur.hitlagRemaining ?? 0) > 0 && !((pre.hitlagRemaining ?? 0) > 0 && cur.hitlagRemaining < pre.hitlagRemaining)) break;
  }
  const itemBeside = [start - 1, start].some((t) => {
    const vp = frames[t]?.players?.[victimIndex]?.post;
    return !!vp && (frames[t]?.items ?? []).some((it) => it?.owner === attackerIndex && Math.hypot(it.positionX - vp.positionX, it.positionY - vp.positionY) <= TIP_ITEM_RADIUS);
  });
  if (itemBeside) return null;
  const then = frames[start]?.players?.[attackerIndex]?.post;
  const before = frames[start - 1]?.players?.[attackerIndex]?.post;
  const post = then && before && hitDamage(then, before) > 0 ? before : then;
  const move = post ? moveIdOf(characterNameOn(post, characterByIndex.get(attackerIndex)), post.actionStateId) : null;
  return move != null && move !== NO_MOVE ? move : null;
}

// Whether a fighter other than the victim and the attacker's own climbers was hurt on k with lastHitBy naming the
// attacker: a landing of his on another fighter, read off the posts, which sees the landings the table books nothing for
// (a thrown item, a bomb let go in a state of move id 1, a phantom's half of a live move 1) as the bookings cannot.
function hurtBesideBy(frames, k, victimIndex, attackerIndex, playerIndices) {
  return playerIndices.some((v) =>
    ["players", "followers"].some((group) => {
      if (v === attackerIndex || (v === victimIndex && group === "players")) return false;
      const now = frames[k]?.[group]?.[v]?.post;
      const was = frames[k - 1]?.[group]?.[v]?.post;
      return !!now && !!was && hitDamage(now, was) > 0.0001 && now.lastHitBy === attackerIndex;
    }),
  );
}

// Whether the attacker's freeze is recorded on k and k-1 (Slippi 3.8.0 on), which the freeze tests read.
function freezeRecorded(frames, k, attackerIndex) {
  return frames[k]?.players?.[attackerIndex]?.post?.hitlagRemaining != null && frames[k - 1]?.players?.[attackerIndex]?.post?.hitlagRemaining != null;
}

// Whether the stale table booked pushes of the attacker's on two or more fighters on k (each climber its own fighter).
// The table books a push only to a fighter hurt on the frame (its victim loop passes over the rest, src/staleMoves.mjs,
// landHits), and never one of a fighter's on his own Popo slot, so where no fighter but the victim and the attacker was
// hurt on k the answer is no, and the table is not asked; a frame whose field turned beside another hurt fighter does ask
// it, a table the walk and the KOs have most often built that far already (the page's cost, OUTSTANDING.md 7a, "The
// cost").
function landedOnSeveral(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const hurt = playerIndices.some((v) =>
    ["players", "followers"].some((group) => {
      if (group === "players" && (v === victimIndex || v === attackerIndex)) return false;
      const now = frames[k]?.[group]?.[v]?.post;
      const was = frames[k - 1]?.[group]?.[v]?.post;
      return !!now && !!was && hitDamage(now, was) > 0.0001;
    }),
  );
  if (!hurt) return false;
  let victims = 0;
  for (const v of playerIndices) {
    for (const group of ["players", "followers"]) {
      if ((bookingsOn(frames, k, v, playerIndices, characterByIndex, group) ?? []).some((b) => b.attacker === attackerIndex)) victims++;
    }
  }
  return victims >= 2;
}

// Of an Ice Climbers attacker's two turns on k, the one that is not the thrower letting go -- the climber in a throw on
// k-1 whose field turned to that throw's move -- or null where neither or both are.
function hitBesideRelease(frames, k, attackerIndex, turned, characterByIndex) {
  const releases = turned.filter((t) => {
    const was = frames[k - 1]?.[t.group]?.[attackerIndex]?.post;
    return !!was && inStates(was.actionStateId, THROWING_STATES) && moveIdOf(characterNameOn(was, characterByIndex.get(attackerIndex)), was.actionStateId) === t.move;
  });
  return releases.length === 1 ? turned.find((t) => t !== releases[0]).move : null;
}

// The swing of an attacker who entered a Rebound state on k, where the stale table booked his landing on the victim as
// that state's move 1: his state's move on k-1, or null.
function reboundSwingMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const now = frames[k]?.players?.[attackerIndex]?.post;
  const was = frames[k - 1]?.players?.[attackerIndex]?.post;
  if (!now || !was || !inStates(now.actionStateId, REBOUND_STATES) || inStates(was.actionStateId, REBOUND_STATES)) return null;
  if (!(bookingsOn(frames, k, victimIndex, playerIndices, characterByIndex) ?? []).some((b) => b.attacker === attackerIndex && b.moveId === NO_MOVE)) return null;
  const move = moveIdOf(characterNameOn(was, characterByIndex.get(attackerIndex)), was.actionStateId);
  return move != null && move !== NO_MOVE ? move : null;
}

// The move of a punish's or a combo's move entry, landed by `attackerIndex` on `victimIndex` on the entry's first frame k
// (src/doublesConversionComputer.mjs, src/doublesComboComputer.mjs). It was the attacker's lastAttackLanded on k until
// 9 Nov 2026, the field the KO's move stopped reading on 8 Nov; in doubles it is the landing's move as the KO reads it
// since (landingMoveOf), at the owner's word, for punishes and combos both. Read off the record first, in scratch, over
// every doubles game with a record (OUTSTANDING.md 7a, "A punish's move entries against the record"): the field named the
// wrong move on 15,052 of 798,562 punish entries, 1.88%, the KO's reading on 474, 0.06%; on the built tree the same 15,052
// and 474, of 798,498, and the combos' the same 474 (OUTSTANDING.md 7a, "A punish's move entries against the record,
// built"). Singles keeps upstream's field (the two-player branch), which scripts/regression-test.mjs compares entry by
// entry since this change: every conversion's and every combo's moveId on its singles fixtures, against getStats().
// SDS_NO_PUNISH_MOVE_BOOKED=1 reads the field again, for punishes and combos.
export function entryMoveOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const field = frames[k]?.players[attackerIndex]?.post?.lastAttackLanded;
  if (playerIndices.length <= 2 || process.env.SDS_NO_PUNISH_MOVE_BOOKED === "1") return field;
  return landingMoveOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
}
