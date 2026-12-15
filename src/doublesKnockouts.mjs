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
import { resolveAttacker, bookedMove, bookingsOn, landedItems, landingLaunchCandidates, landingHeldKnockbacks, spawnRecordOf, lingeringSlotOf, bombContactFigures, thrownCommonFigures } from "./resolveAttacker.mjs";
import { hitDamage, isMagnifyingGlassTick } from "./magnifyingGlass.mjs";
import { moveIdOf, releaseOn } from "./staleMoves.mjs";
import { selectIdOnFrame, flagByte } from "./replayFlags.mjs";
import { getHoldTransfer } from "./framedata.mjs";
import { releaseThrowOf } from "./doublesFlinchless.mjs";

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
 *   moveLabel: { kind: "item", itemType: number } | { kind: "grab-release" } | { kind: "powershield", itemType: number }
 *     | { kind: "dk-carry-mash-out" } | { kind: "taunt" } | { kind: "yoyo-glitch" } | null }[]}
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
 * It_Kind number, the replay's item type), a grab release, or since 19 Nov 2026 a
 * powershield's reflection (landingLabelOf, killLabelOf as it was)
 * *(and since 22 Nov 2026, at the owner's word, a Kong Karry breakout's cargo-side 10 as { kind: "dk-carry-mash-out" }, a Luigi's taunt and a Ness's lingering slot as { kind: "taunt" } and { kind: "yoyo-glitch" }, an aerial grapple or hookshot as its article: blankLabelOf)*.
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
// 233366e over its 80 games found two such KOs that b0f5660 had named a move
// for, 20230419T233517 f5441 (the glass at f5281, the Jigglypuff's 12.00 at
// f5278) and 20250413T183431 f2245 (the glass at f2200, the 11.16 at f2195).
// b0f5660's resolver credited the glass tick to the killer and so named the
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
  const moveLabel = labelled ? landingLabelOf(frames, moveFrame, victimIndex, killerIndex, playerIndices, characterByIndex) : null;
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
// landing on nobody after; the merge session's review of 417f238, 10 Nov 2026, its #2, and the clanked charge's review,
// 10 Nov 2026)*.
// Censused before it was built, over every doubles game with a record (.cache/debug/born-reflect/census.mjs into full/,
// rows.jsonl; its test looser than bornListing's -- the first listing's owner alone, Kirby taken to 160, a 2,000-frame
// walk -- and every one of its 42 hits meets bornListing's own conditions, by the review's probe,
// .cache/debug/review-br/f6-probe.mjs *(as built, 40 of the 42: the pillar's two, walk 1752 f5166 and f5231, are left
// out by ITEM_KIND_MADE_BY_ITEM; the merge session's review of 417f238, 10 Nov 2026, its #1)*): 42 punish entries, the
// same 42 combos and no KO had such a shot land -- 18 in a
// reflector whose move names one, 16 a Fox's or Falco's Reflector (21) and 2 a Mario's cape (19), named so by the
// reflector's state at the first listing: 16 wrong to right (15 Reflector, 1 cape, the second set's walk 239 f104) and
// 2 right either way (walk 824 f12216, the cape's 19; walk 1632 f59, the Reflector's 21); and 24 a powershield
// (GuardReflect, 182, move 1), which names nothing, so they stand as they were, out of the powershield class, whose
// chip is the owner's open question *(decided 19 Nov 2026 and built: the walk's powershield reading, below)* *(in that class, rather, and kept out of the reading: its part first listed already
// the shielder's; of the 474's 123 wrong entries whose record carrier was first in 182, 99 lie outside this census,
// five traced as shots handed to the shield after they were made, which handOff reads at 182, move 1, and passes, the
// rest inferred; all 123 wrong today, 123 of the 380, .cache/debug/review-cc/mine/stand123.txt; OUTSTANDING.md 7a, "A
// shot reflected at birth named by its reflector -- built", its note on the 24; the merge session's review of 417f238,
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
  const first = firstListingAs(frames, spawnId, t, killer);
  if (first === null) return null;
  const post = frames[first]?.players?.[killer]?.post;
  if (!post) return null;
  if (characterNameOn(post, characterByIndex.get(killer)) !== maker) return first;
  // Of his own kind, only where he stood in a powershield's GuardReflect on that listing (reflected-guard-birth, below),
  // where he fires nothing -- and, with a Nana, she too: either climber makes the kind, so one guarding while the other
  // fires is no reflection (sidecar walk 2964 f370 and f376, a Popo's shot first listed as a Nana stood in 182, right by
  // the field and turned wrong by the first build, which asked powershieldHand, whose Nana test reads a kind nobody holds).
  if (!reflectedGuardBirth()) return null;
  const guarding = (p) => p?.actionStateId === GUARD_REFLECT_STATE || (p?.actionStateId === YOSHI_GUARD_REFLECT_STATE && characterNameOn(p, characterByIndex.get(killer)) === "Yoshi");
  const nana = frames[first]?.followers?.[killer]?.post;
  return guarding(post) && (!nana || guarding(nana)) ? first : null;
}
// The first listing of an item listed as `killer`'s on frame t, where it was his on every listing from that one on and
// not listed on the frame before it; or null.
function firstListingAs(frames, spawnId, t, killer) {
  let first = null;
  for (let u = t; u >= t - REFLECT_LOOKBACK - 1; u--) {
    const listed = (frames[u]?.items ?? []).find((it) => it?.spawnId === spawnId);
    if (!listed) break;
    if (listed.owner !== killer) return null;
    first = u;
  }
  if (first === null || (frames[first - 1]?.items ?? []).some((it) => it?.spawnId === spawnId)) return null;
  return first;
}
// A shot first listed already the lander's, of a kind his own character makes, where he stood in GuardReflect (182, a
// Yoshi's 345; powershieldHand) on that first listing (15 Dec 2026, reflected-guard-birth;
// SDS_NO_REFLECTED_GUARD_BIRTH=1 turns it off): reflected at birth by his powershield, since a fighter in GuardReflect
// fires nothing -- where bornListing refused every lander of the kind's own maker. The stale table's BORN_MAKER gives
// such a shot the other firer's move only where the other is in a move that fires it on the frame, so with the firer
// hit on that frame the spawn record names the shielder himself. Met on the November held-out set, walk 176 f991
// (20261121T214236): a Sheik's needle made on f990 as she was hit by another she had thrown, reflected inside that
// frame by the other Sheik's powershield (182 from f989) -- its entry named the needle's move 18, the field's turn to the
// maker's move, where the record's carrier is the shielder in 182, move 1, a powershield's reflection (OUTSTANDING.md
// 7a, "The held-out sets' stats side, graded").
const reflectedGuardBirth = () => process.env.SDS_NO_REFLECTED_GUARD_BIRTH !== "1";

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
//
// *Since 19 Nov 2026 the walk reads a powershield's reflection too (reflectorReadOf; SDS_NO_POWERSHIELD_LABEL=1 turns
// it off; the owner's word, "'Powershield' for a powershield's reflection"; OUTSTANDING.md 7a, "What hit, where the
// game names no move -- built"): the item came into his hands -- by the same hand-off or birth listing -- on a frame he
// stood in GuardReflect (182), or a Yoshi in his own GuardOn_1 (345, ftYs_MS_GuardOn_1 = ftCo_MS_Count + 4,
// ftYoshi/forward.h at 2f8eab8; a Mario's 345 is his cape), or his Nana did, for a kind nobody can hold. 182 is the
// ordinary hard-press shield's start, its reflecting bubble live only for its first frames (ftCo_Guard.c, guard.x14 in
// ftCo_80093BC0), so it is the change of hands in 182 that says powershield, not the state: an item's owner is written
// by a reflection (Item_80269F14), a pick-up (it_802742F4), a release from the hand, and itcoll.c's it_8027236C and
// it_802723FC (called only from the shells, the metal box and the barrel, by a code search on master, not pinned to
// 2f8eab8), and across the skeptic's 109 games every change of hands was in 182 (31), a Shine (6), a cape's 345 (2) or
// a catch state (5). The game stamps the reflected item with the reflector's attack instance and leaves its stale
// identity the maker's, and the field turned to the maker's move on 113 of the class's 123 rows (measured; that it is
// the unchanged stale identity ftColl_800763C0 writes is inferred), the table's booking named it on 7 more and, on 1,
// the reflector's own earlier forward smash kept by bookAs (10; sidecar walk 4676 f5447, a needle), and the 2 pillar
// rows read the field as it stood (19): the reading named a move as the reflector's own on all 123 (18 on 116 rows, 19
// on 6, 10 on 1). Read ahead of the Nana aside, which threw
// the one Nana row away (sidecar walk 2947 f11387), and not behind the KO's SDS_NO_KILL_REFLECTOR. A PK Fire pillar
// (67), which is made by its bolt and first listed under the bolt's holder, is read through its parent bolt (66) -- for
// the powershield alone: a Shine- or cape-reflected bolt's pillar names nothing here, as before (the skeptic's first
// correction; one pillar seen, main walk 1752's). Not a powershield, and no reflector's move either: an item its reflector
// has had in his own hand since (a hand state on its listings from the hand-off on) -- that landing is his throw's or
// his drop's, thrownItemLanding's; inferred, never met (the first review, in the item loop below).
// Measured (the skeptic's own code, every landing of 49 native-record games the reader's probe did not use): 29
// firings, the record's carrier first in 182 on all 29, no landing with a 182 carrier silent, none with a real move
// fired; 53 of the 123 rows re-run, 53 caught. Not met on frames: a Yoshi's 345, Nayru's Love, Ness's bat, a
// same-character shot reflected at birth, one climber catching while the other shields.*
// *Corrected 19 Nov 2026 (the powershield reader and skeptic): "a Mewtwo's Shadow Ball keeps its owner", above, is
// wrong -- Item_80269F14's special case is It_Kind_M_Ball, enum 34, the Poke Ball, and a Shadow Ball (112) handed to a
// Peach's powershield changed owner (sidecar walk 1635 f7115); and a Mewtwo's Confusion sets the item's xDCC_flag.b1
// (ftColl_80077464), so its reflection shows no change of hands and is read by neither step.*
const powershieldLabel = () => process.env.SDS_NO_POWERSHIELD_LABEL !== "1";
const GUARD_REFLECT_STATE = 182;
const YOSHI_GUARD_REFLECT_STATE = 345;
const PK_FIRE_BOLT = 66;
const PK_FIRE_PILLAR = 67;
// The kinds a fighter can hold (web/src/lib/itemNames.ts has the same list): the common items, a Link's or Young
// Link's bomb, a turnip. A Nana's GuardReflect is not read for these: the item is listed under the port, and one
// climber may catch it while the other shields (the skeptic's guard; unobserved).
const holdableKind = (typeId) => typeId <= 34 || typeId === 58 || typeId === 59 || typeId === 99;
function powershieldHand(frames, handed, attackerIndex, typeId, characterByIndex) {
  const post = frames[handed]?.players?.[attackerIndex]?.post;
  if (post?.actionStateId === GUARD_REFLECT_STATE) return true;
  if (post?.actionStateId === YOSHI_GUARD_REFLECT_STATE && characterNameOn(post, characterByIndex.get(attackerIndex)) === "Yoshi") return true;
  return frames[handed]?.followers?.[attackerIndex]?.post?.actionStateId === GUARD_REFLECT_STATE && !holdableKind(typeId);
}
// The frame a PK Fire pillar's parent bolt came into the attacker's hands: the bolt of his nearest the pillar on the
// frame before the pillar's first listing (or on it), by its own hand-off or birth listing; or null.
function pillarBoltHand(frames, spawnId, t, attackerIndex, playerIndices, characterByIndex) {
  let first = t;
  while (first > t - REFLECT_LOOKBACK && listedItem(frames, first - 1, spawnId)) first--;
  const pillar = listedItem(frames, first, spawnId);
  if (!pillar) return null;
  for (const u of [first - 1, first]) {
    let best = null;
    for (const it of frames[u]?.items ?? []) {
      if (it?.typeId !== PK_FIRE_BOLT || it.owner !== attackerIndex || it.spawnId == null) continue;
      const reach = Math.hypot(it.positionX - pillar.positionX, it.positionY - pillar.positionY);
      if (!best || reach < best.reach) best = { it, reach };
    }
    if (best) return handOff(frames, best.it.spawnId, u, attackerIndex, playerIndices) ?? bornListing(frames, best.it.spawnId, PK_FIRE_BOLT, u, attackerIndex, characterByIndex);
  }
  return null;
}
// The reflector walk's reading (reflectorMoveOf until 19 Nov 2026, the name older comments here, in
// src/staleMoves.mjs and in OUTSTANDING.md give it): { move } -- the reflector's own move (`moves`) -- or { powershield: the item's kind }
// (`powershield`), whichever the first item that gives either gives, or null.
function reflectorReadOf(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex, { moves = true, powershield = powershieldLabel() } = {}) {
  if (!moves && !powershield) return null;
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
  // its #2, marked here at the merge session's check of cdd7a0a, 10 Nov 2026)*, so in doubles this saves little there;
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
      // The birth listing for either reading: the reflector's move, under its own switch, and the powershield's test.
      if (handed === null && (reflectedAtBirth() || powershield)) bornAt.set(it.spawnId, bornListing(frames, it.spawnId, it.typeId, t, killerIndex, characterByIndex));
    }
  }
  // A pillar of his listed reaches the item loop too, for its parent bolt's powershield (pillarBoltHand).
  const pillarListed = powershield && [k, k - 1].some((t) => (frames[t]?.items ?? []).some((it) => it?.typeId === PK_FIRE_PILLAR && it.owner === killerIndex));
  if (!pillarListed && ![...handedAt.values(), ...bornAt.values()].some((h) => h !== null)) return null;
  const items = landedItems(frames, k, victimIndex, killerIndex, playerIndices, characterByIndex);
  for (const item of items ?? []) {
    if (item.maker == null) continue;
    // A shot made by another player and handed to the killer later, or one first listed his at its birth, its spawn
    // record's maker the killer himself (the table books the first owner among the players). A shot of his own made,
    // sent away and handed back is not read (reflected-at-birth's note, above).
    const born = item.maker === killerIndex;
    const handed = born ? (bornAt.get(item.spawnId) ?? null) : (handedAt.get(item.spawnId) ?? null);
    // A pillar by its parent bolt, for the powershield's test alone.
    const at = handed ?? (powershield && item.typeId === PK_FIRE_PILLAR ? pillarBoltHand(frames, item.spawnId, listedItem(frames, k, item.spawnId) ? k : k - 1, killerIndex, playerIndices, characterByIndex) : null);
    if (at === null) continue;
    // Not an item he has had in his own hand since it came to him: caught, or reflected and then taken up, its landing
    // is his throw's or his drop's, stamped again as it left his hand (it_80273F34 -> it_8027B070), and is read by the
    // steps after this one (thrownItemLanding). No powershield's reflection, whatever the switches; and no reflector's
    // move under the thrown-item step's switch, so that with it and the powershield's both off the walk is as it was
    // (the second review, its #1). Read off the item's own listings -- a hand state on any frame from the hand-off on -- and not the table's release, which
    // is not recorded for a climbers' port (src/staleMoves.mjs, the release block's followers test). The first review, its #4
    // and #14: an aerial's Z-catch leaves the catcher in a state with a move id (ftCo_800D7100,
    // called from the aerials' IASA; read off the decomp at 2f8eab8, never met -- every catch met was in a state of
    // move 1, so the walk named nothing either way).
    const hand = RELEASE_HANDS[item.typeId] ?? LOCAL_HANDS[item.typeId];
    let held = false;
    if (hand) for (let j = at; j <= k && !held; j++) held = hand.includes(listedItem(frames, j, item.spawnId)?.state);
    // A powershield's reflection, ahead of the Nana aside.
    if (powershield && !held && powershieldHand(frames, at, killerIndex, item.typeId, characterByIndex)) return { powershield: item.typeId };
    if (held && thrownItemLabel()) continue;
    // The reflector's own move: a shot reflected at birth under its own switch (SDS_NO_REFLECTED_AT_BIRTH_MOVE=1 turns
    // off this move alone, not the powershield's test; the review's #5).
    if (handed === null || !moves || (born && !reflectedAtBirth())) continue;
    // A climber's reflection is a powershield, and Popo's post stands for Nana's here (the note above): stand aside.
    if (reflectorNanaAside() && frames[handed]?.followers?.[killerIndex]?.post) continue;
    const post = frames[handed]?.players?.[killerIndex]?.post;
    const move = post ? moveIdOf(characterNameOn(post, characterByIndex.get(killerIndex)), post.actionStateId) : null;
    if (move != null && move !== NO_MOVE) return { move };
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
// *Since 19 Nov 2026 the reading is landingLabelOf, below, shared with the punish's and the combo's entries: the
// release paired with the fighter let go (grabReleaseSlot) where killLabelOf asked only that the killer held and was
// hit -- a holder's hit, his item landing on some other fighter, now falls to the item -- with a Kong Karry breakout
// ahead of it, a powershield's reflection after it, and the item one let go from the hand in no move before the first
// the table booked. killLabelOf's own test is kept inside it, where the pairing is switched off or cannot be read.*
// ---------------------------------------------------------------------------------------------------------------------
// What hit, where the game names no move (19 Nov 2026, the owner's word: "label what hit, the way KOs already do: the
// throw for a thrown body, 'Powershield' for a powershield's reflection, the item's name for a turnip or bomb, the grab
// for a release"; OUTSTANDING.md 7a, "What hit, where the game names no move -- built"). Five landings whose
// record names a carrier state of move id 1 -- the record names no move -- while the reading named one: by
// landingMoveOf's last step, the attacker's field as it stood, on a thrown body (167 of the 171; 4 by the table's
// booking), a thrown item (40 of the 41; 1 by a single turn, main 4261 f7977), a Donkey Kong's cargo (16) and a catch
// hold (5); and for a powershield by the field's turn to the maker's move (113 of the 123), the table's booking (8) or
// the field as it stood (2). That is 356 of the 358 class-(a) rows among the 380 wrong entries classified 10-11 Nov
// 2026 (the census run 10 Nov on 4672a4c, .cache/debug/residue380/; OUTSTANDING.md 7a, "The 380, classified"); the
// other 2, Nana's catch as Popo's throw lets go (walks 157 f7069 and 1325 f7805), read 56, Popo's down throw, by his
// field's turn, the throw, and are left so. Each was read first by a reader and
// then by a skeptic told to break it, on frames the reader had not used (workflow no-move-labels-read, 19 Nov 2026;
// their reports kept in .cache/debug/labels/read/read-<class>.md and refute-<class>.md, their probes beside them), and
// each signal below is the one that survived, with the skeptic's corrections built in. Every one is posts, items and
// the stale table only: no record is read.
// ---------------------------------------------------------------------------------------------------------------------

// A Kong Karry breakout's cargo-side 10 (SDS_NO_LANDING_CARGO_BREAKOUT=1 turns it off). As the fighter on a Donkey
// Kong's shoulders mashes free, ftCo_Shouldered_Anim (ft/kinds/ftCommon/ftCo_Shouldered.c, doldecomp/melee 2f8eab8)
// deals him the carried fighter's throw slot 1 -- the 10 this project counts as nobody's (attachCargoBreakouts,
// src/magnifyingGlass.mjs) -- and then, through ftCo_8009C744, deals the carried fighter his own throw slot 1, credited
// to him by ftColl_80078710 with no ftColl_8007891C: no push, no write to his field. So the entry is his, and no move
// landed it. Read by the mark attachCargoBreakouts puts on his post, never off the raw posts: a raw-posts version of
// the same clauses fired on three releases by a hit whose record names his forward throw (native walk 1880 f6195, the
// second set's 311 f343, sidecar walk 809 f2050; the skeptic's ablate.mjs). Measured on the 17 breakout frames (the
// reader, 31 Donkey Kong games; the skeptic, 81 of the 157, no mark in the 47 the reader did not use): the cargo taking
// 10.0000 unfrozen on each, his field standing on each; the record names his damage state begun on the frame (79 or 85,
// move 1) on the 16 scored. That these 17 are every breakout in both collections is the census of 31 Oct 2026's
// (.cache/debug/inv4-cargo-breakout-verify/scan.txt, all 157 Donkey Kong games), not measured again. Labelled a grab
// release, as the reader proposed: the fighter was held and came loose, and the owner's word is "the grab for a
// release"; whether a mash-out should be worded apart from a hold's release is the owner's to say, and is put to him
// in the build's report (read-dk-cargo.md, its first open question; refute-dk-cargo.md, its seventh correction).
// *(Worded apart since, at the owner's word of 22 Nov 2026 -- "lets called it DKCMO and have a tooltip when it hovers":
// { kind: "dk-carry-mash-out" }, which the page shows as "DKCMO" with the tooltip; landingLabelOf, below;
// SDS_NO_DKCMO_LABEL=1 gives the grab release back.)*
const cargoBreakoutLabel = () => process.env.SDS_NO_LANDING_CARGO_BREAKOUT !== "1";
export function cargoBreakoutRelease(frames, k, victimIndex, attackerIndex) {
  if (!frames[k]?.players?.[attackerIndex]?.post?.cargoBreakout) return false;
  const now = frames[k]?.players?.[victimIndex]?.post;
  const was = frames[k - 1]?.players?.[victimIndex]?.post;
  return !!now && !!was && inStates(was.actionStateId, CARGO_SHOULDERED_STATES) && !inStates(now.actionStateId, CARGO_SHOULDERED_STATES) && now.lastHitBy === attackerIndex;
}

// A thrown fighter's own hitbox landing on another fighter: the throw (SDS_NO_LANDING_THROWN_BODY=1 turns it off).
// Every DamageFly script's hitbox 0 of 6, and a back throw's swing's 8, are the thrown fighter's own hitboxes, logged to
// the thrower (ftColl_80076ED8 under the hitbox's owner, set by ftColl_8007B8CC on entering Thrown and again at the release, through
// fn_800DE798, the callback ftCo_800DE7C0 stores; CLAUDE.md, "a thrown body's own
// hitbox"), pushed under the thrown fighter's attack id 1, and written to the thrown fighter's field, never the
// thrower's: nothing of the thrower's shows the landing, and the reading fell to his live state or his field. Named
// here is the throw that made the body, by the owner's word. The stale table's own test of the same landing
// (thrownBodyLanding and thrownBy in src/staleMoves.mjs, which book it and push nothing), copied by hand so that it
// returns the throw, with two more signs of the flyer's landing the table does not read:
//   T1 the figure: the victim's damage the 6 or the 8 alone, halved where she was held or thrown on the frame before;
//   T2 the thrower shows no landing of his own, either climber: field and combo count standing, not frozen afresh unhurt;
//   T3 a flyer -- any slot of another player's but the victim's own -- holding nobody on the frame before, within 30 of
//      the victim, thrown by the attacker and by nobody else (walked back through its damage states to its Thrown
//      state, 30 frames, or 240 where it flew at 2.3 or more), whose landing shows one of three ways: (i) the table's
//      sign, in a DamageFly, Thrown or cargo-thrown state with its field turned to 1, or at 1 and frozen afresh unhurt;
//      (ii) its field silent (measured, the class's 1 row, main 1137 f7676, and 2 of the skeptic's; the cause, no write
//      where its stored last victim is another fighter, inferred), only its fresh unhurt freeze showing; (iii) a trade, the
//      victim's own hit taking the flyer on the frame, its field at 1 -- and for (iii) a DamageFly flyer at 2.3 or more
//      on the frame before, the game's own condition for the body's hitbox (ftCo_DamageFly_Phys), the skeptic's guard --
//      a suggestion, not netted on its own -- which every one of the 171 rows and its 36 in-flight firings met (minimum
//      2.31).
// The move is the thrower's paired slot's throw where the flyer's Thrown state is found: 53-56, a Donkey Kong's cargo
// throws 57-60. Measured: all 171 class rows fire and read the throw (the reader, and the skeptic's own code: 162 by
// (i), 1 by (ii), 8 by (iii)); over 84 games outside the reader's 36-game census (72 with no class row; the other
// 12 hold the 12 rows that follow), 60 firings, the record naming the thrower on all 60 -- his throw on 48, a move-1
// state on the 12 class rows -- and today's reading already the throw on all 60. Six known entries
// change from a move the record names to the throw (main 352 f5027, 1973 f4203, 2955 f470, 3149 f5877, 4056 f1083; the
// second set's 53 f2090): bodies landing after their thrower began his next attack, whose instance the record carries;
// the owner's word names the throw, so a census grades these frames against the throw, not the record. Not read: the
// table's shared-freeze pass (4 of its frames; today's reading names the throw on all four, measured by the skeptic,
// by the booking at main walks 2956 and 3066 per an older note, the step not measured at 1301 and 2964), and a thrower
// landing a hit of his own elsewhere on the frame his body lands, where T2 refuses for a thrower unhurt and frozen
// afresh, a hurt one mid-attack stands aside (below), and an unhurt one's own shot of 6 or 8, which freezes him not at
// all, is not told from his body (inferred from the code, never met).
const thrownBodyLabel = () => process.env.SDS_NO_LANDING_THROWN_BODY !== "1";
const BODY_FIGURES = [6, 8];
const BODY_REACH = 30;
const BODY_FAST = 2.3;
const BODY_LOOKBACK = 30;
const BODY_FAST_LOOKBACK = 240;
const BODY_HELD_STATES = [223, 228];
const DAMAGE_FLY_STATES = [87, 91];
const CARGO_THROWN_STATES = [271, 274];
const CARGO_THROWING_STATES = [361, 368];
const CATCH_TO_PUMMEL = [212, 217];
const THROW_PAIRS = { 239: [219], 240: [220], 241: [221], 242: [222], 271: [361, 365], 272: [362, 366], 273: [363, 367], 274: [364, 368] };
const THROWN_TO_MOVE = { 239: 53, 240: 54, 241: 55, 242: 56, 271: 57, 272: 58, 273: 59, 274: 60 };
const EXACT_FIGURE = 0.011; // the resolver's EXACT_DAMAGE_TOLERANCE
const GROUPS = ["players", "followers"];
const holdingBit = (post) => post?.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0;
const freshUnhurt = (now, was) => (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && !(hitDamage(now, was) > 0);
// A Thrown state paired with a thrower's post: the cargo pairs for a Donkey Kong's own slot alone (staleMoves'
// throwPairHolds).
function throwPairs(thrown, post, follower) {
  const states = THROW_PAIRS[thrown];
  if (!states || !post || !states.includes(post.actionStateId)) return false;
  return thrown < 271 || (!follower && (post.internalCharacterId == null || post.internalCharacterId === 3));
}
// Where the flyer was thrown by the attacker and nobody else: { t, thrown, slot } -- the frame its Thrown state is
// found on, that state, and the attacker's paired slot there -- or null.
function bodyThrownBy(frames, k, flyer, flyerGroup, attackerIndex, playerIndices) {
  const slotAt = (t, state) => {
    for (const group of GROUPS) {
      const post = frames[t]?.[group]?.[attackerIndex]?.post;
      if (throwPairs(state, post, group === "followers")) return { group, post };
    }
    return null;
  };
  const speed = frames[k - 1]?.[flyerGroup]?.[flyer]?.post?.selfInducedSpeeds;
  const back = Math.hypot(speed?.attackX ?? 0, speed?.attackY ?? 0) >= BODY_FAST ? BODY_FAST_LOOKBACK : BODY_LOOKBACK;
  for (let t = k - 1; t >= k - back; t--) {
    const state = frames[t]?.[flyerGroup]?.[flyer]?.post?.actionStateId;
    if (state == null) break;
    if (THROW_PAIRS[state]) {
      const by = playerIndices.filter((i) => i !== flyer && GROUPS.some((group) => throwPairs(state, frames[t]?.[group]?.[i]?.post, group === "followers")));
      if (by.length === 1 && by[0] === attackerIndex) return { t, thrown: state, slot: slotAt(t, state) };
      break;
    }
    if (!inStates(state, DAMAGE_STATES)) break;
  }
  const now = frames[k]?.[flyerGroup]?.[flyer]?.post?.actionStateId;
  if (THROW_PAIRS[now]) {
    for (const t of [k - 1, k]) {
      const slot = slotAt(t, now);
      if (slot) return { t, thrown: now, slot };
    }
  }
  return null;
}
/** The throw whose thrown fighter's own hitbox landed on `victimIndex` on frame k, thrown by `attackerIndex`: its move id, or null. */
export function thrownBodyThrow(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const frame = frames[k];
  const prev = frames[k - 1];
  const now = frame?.players?.[victimIndex]?.post;
  const before = prev?.players?.[victimIndex]?.post;
  if (!now || !before || attackerIndex == null || attackerIndex === victimIndex) return null;
  const held = inStates(before.actionStateId, BODY_HELD_STATES) || inStates(before.actionStateId, THROWN_STATES);
  const damage = hitDamage(now, before);
  if (!BODY_FIGURES.some((d) => Math.abs(damage - d * (held ? 0.5 : 1)) <= EXACT_FIGURE)) return null;
  for (const group of GROUPS) {
    const n = frame[group]?.[attackerIndex]?.post;
    const w = prev[group]?.[attackerIndex]?.post;
    if (!n || !w) continue;
    if (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount || freshUnhurt(n, w)) return null;
    // A thrower hurt on the frame, where none of the three can speak: his field and count are not written for a landing
    // on anybody but his stored last victim, the flyer, while she is in hitstun (ftColl_800763C0), and a hurt fighter is
    // not "frozen afresh unhurt". Mid-attack on the frame before -- any move but a throw's -- he may have traded with
    // the victim himself, so the reading stands aside and falls to what it was (the first review, its #3; shown on
    // built frames only, never met on a replay's). Not so for an unhurt thrower whose freeze is counting down
    // mid-attack, the other case that verdict named, where the freeze cannot speak either (a landing on a fighter
    // already frozen can read as a countdown): his freeze is far more often the one his last landing gave him, still
    // running as the body lands, and standing aside there would hand a true body back to his field. A choice, not a
    // measurement: neither shape is met (the second review, its #9).
    if (hitDamage(n, w) > 0) {
      const swing = moveIdOf(group === "followers" ? "Ice Climbers" : characterNameOn(w, characterByIndex.get(attackerIndex)), w.actionStateId);
      if (swing != null && swing !== NO_MOVE && !(swing >= 53 && swing <= 60)) return null;
    }
  }
  const flying = (state) => inStates(state, DAMAGE_FLY_STATES) || inStates(state, THROWN_STATES) || inStates(state, CARGO_THROWN_STATES);
  for (const group of GROUPS) {
    for (const flyer of playerIndices) {
      if ((group === "players" && flyer === victimIndex) || flyer === attackerIndex) continue;
      const n = frame[group]?.[flyer]?.post;
      const w = prev[group]?.[flyer]?.post;
      if (!n || !w) continue;
      const whole = flying(n.actionStateId) && n.lastAttackLanded === NO_MOVE && (w.lastAttackLanded !== NO_MOVE || freshUnhurt(n, w));
      const silent = !whole && flying(n.actionStateId) && n.lastAttackLanded !== NO_MOVE && freshUnhurt(n, w);
      const flewFast = Math.hypot(w.selfInducedSpeeds?.attackX ?? 0, w.selfInducedSpeeds?.attackY ?? 0) >= BODY_FAST;
      const traded =
        !whole && !silent && flying(w.actionStateId) && hitDamage(n, w) > 0 && n.lastHitBy === victimIndex && n.lastAttackLanded === NO_MOVE && (!inStates(w.actionStateId, DAMAGE_FLY_STATES) || flewFast);
      if (!whole && !silent && !traded) continue;
      // Holding nobody on the frame before (staleMoves' heldSomebody): a holder's own landing is another reading's.
      if (inStates(w.actionStateId, CATCH_TO_PUMMEL) || inStates(w.actionStateId, THROWING_STATES) || inStates(w.actionStateId, CARGO_THROWING_STATES) || holdingBit(w)) continue;
      if (Math.hypot(n.positionX - now.positionX, n.positionY - now.positionY) > BODY_REACH) continue;
      const thrown = bodyThrownBy(frames, k, flyer, group, attackerIndex, playerIndices);
      if (!thrown) continue;
      const slot = thrown.slot;
      const byState = slot ? moveIdOf(slot.group === "followers" ? "Ice Climbers" : characterNameOn(slot.post, characterByIndex.get(attackerIndex)), slot.post.actionStateId) : null;
      return byState != null && byState !== NO_MOVE ? byState : THROWN_TO_MOVE[thrown.thrown];
    }
  }
  return null;
}

// A release from a hold: the grab (SDS_NO_LANDING_GRAB_RELEASE=1 turns it off; the label then falls back to the KO's
// first test, any slot of the attacker's in 212-217 on k-1 and hurt on k). A holder hit, or captured, sung or buried
// himself, lets go of the fighter he holds with his throw slot 1 (ftCo_800DCFD4, ft/kinds/ftCommon/ftCo_CaptureCut.c at
// 2f8eab8, called from ftCo_8008EC90's holder branch and from ftCo_800DD168 through ftCo_ReleaseItemAndVictim), pushed
// and written under his attack id, 1 in every catch state but the pummel -- and written only where his last victim is
// empty or the fighter let go (ftColl_800763C0), so the field can stand at an older move: the five rows of the class
// (main 1943 f295, 2157 f6324, 2363 f6172, 2544 f1476, 4051 f8166) read 16, 14, 14, 14 and 11 so. Which slot of the
// attacker's let go of this victim, "players" or "followers", or null:
//   - the victim damaged with no fresh freeze (0, or one below the frame before), by exactly the slot's hold figure
//     (getHoldTransfer: 2 for most, 6 for seven, a Yoshi's 2 or 3; unstaled). Neither test holds alone -- a striker's
//     12 halved to 6.00 on a six-figure holder's victim passes the figure (main 2180 f6026, 2173 f989), a jab's halved
//     2 plus the slot's 2 on a countdown passes the freeze (main 2144 f2895) -- the conjunction does, and beside it the
//     attribution: the reading is asked for the entry's attacker alone (the skeptic, 117 games);
//   - the slot in 212-217 on k-1, its field not turned to a move other than 1 (the game wrote a landing of his own), and
//     not standing at a move with its combo count risen (a repeat's call; inferred from ftColl_800763C0, never met);
//     a slot in the pummel, 217, only where its field turned to 1 -- a release in mid-pummel is booked by the game
//     under the pummel, 52, and keeps that name (14 such frames in the skeptic's 141 games; the record names 52);
//   - arm H, the fighter he held: his holding bit on k-1 (flags byte 3, 0x04; without the flags, 213 or 215-217), he
//     hurt on k or out of 212-222, the victim held (223-228) on k-1 and not on k, and no other holder nearer her;
//   - arm C, caught and let go inside one frame: no holding bit, in Catch or CatchDash (212, 214), hurt on k, the victim
//     in no capture state on k-1, within 25 of him or his field turned to 1 (the resolver's resolveViaCatchRelease).
// Null where the replay records no freeze (Slippi before 3.8.0; no doubles game of either collection, read off the
// indices' slpVersion). Measured (the skeptic's own code, 141 native-record games the reader did not use): 36 firings,
// none wrong -- 26 scored, each the record's carrier the firing slot's own instance first made in 213 or 216, move 1 --
// and the reading already no move on all 35 read through landingMoveOf; a pummel's own hit (375 frames), a throw's
// release (485) and a held fighter hit and let go by a striker (77) all silent. Not met: a Nana as the hurt holder; a
// holder sung, buried or barrelled.
const grabReleaseLabel = () => process.env.SDS_NO_LANDING_GRAB_RELEASE !== "1";
const HELD_STATES = [223, 228];
const CATCH_RELEASE_REACH = 25; // the resolver's CATCH_RELEASE_RADIUS
const LAST_RESORT_REACH = 40; // landingLabelOf's last test: a bound, not a measurement (there)
const CAPTURE_STATE_RANGES = [
  [223, 232],
  [239, 243],
  [266, 304],
  [327, 338],
];
export function grabReleaseSlot(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const vNow = frames[k]?.players?.[victimIndex]?.post;
  const vWas = frames[k - 1]?.players?.[victimIndex]?.post;
  if (!vNow || !vWas || vNow.hitlagRemaining == null) return null;
  const damage = hitDamage(vNow, vWas);
  if (!(damage > 0)) return null;
  if (!(vNow.hitlagRemaining === 0 || (vWas.hitlagRemaining != null && vNow.hitlagRemaining === vWas.hitlagRemaining - 1))) return null;
  const holds = (post) => (post.stateFlags != null ? holdingBit(post) : [213, 215, 216, 217].includes(post.actionStateId));
  for (const group of GROUPS) {
    const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
    const now = frames[k]?.[group]?.[attackerIndex]?.post;
    if (!was || !now) continue;
    const state = was.actionStateId;
    if (!CATCH_HOLD_STATES.has(state)) continue;
    const name = group === "followers" ? "Nana" : characterNameOn(was, characterByIndex.get(attackerIndex));
    if (!(getHoldTransfer(name, state)?.damages ?? []).some((figure) => Math.abs(figure - damage) <= EXACT_FIGURE)) continue;
    const fieldNow = now.lastAttackLanded;
    const fieldWas = was.lastAttackLanded;
    if (fieldNow == null || fieldWas == null) continue;
    const turnedToNoMove = fieldNow === NO_MOVE && fieldWas !== NO_MOVE;
    if (fieldNow !== fieldWas && fieldNow !== NO_MOVE) continue;
    if (state === 217 && !turnedToNoMove) continue;
    if (fieldNow === fieldWas && fieldNow !== NO_MOVE && (now.currentComboCount ?? 0) > (was.currentComboCount ?? 0)) continue;
    const hurt = hitDamage(now, was) > 0;
    if (holds(was)) {
      const letGo = (hurt || now.actionStateId < 212 || now.actionStateId > 222) && inStates(vWas.actionStateId, HELD_STATES) && !inStates(vNow.actionStateId, HELD_STATES);
      if (!letGo) continue;
      const reach = Math.hypot(was.positionX - vWas.positionX, was.positionY - vWas.positionY);
      const nearer = playerIndices.some((other) =>
        GROUPS.some((otherGroup) => {
          if (other === victimIndex || (other === attackerIndex && otherGroup === group)) return false;
          const post = frames[k - 1]?.[otherGroup]?.[other]?.post;
          return !!post && CATCH_HOLD_STATES.has(post.actionStateId) && holds(post) && Math.hypot(post.positionX - vWas.positionX, post.positionY - vWas.positionY) < reach;
        }),
      );
      if (!nearer) return group;
    } else if ((state === 212 || state === 214) && hurt && !CAPTURE_STATE_RANGES.some((range) => inStates(vWas.actionStateId, range))) {
      // Not beside a landing of the other climber's own on the frame, frozen afresh unhurt: a Nana's forward throw's
      // hammer clips a bystander for an unstaled, flinchless 6.00, the climbers' own hold figure, as Popo reaches with
      // a regrab beside her (main 1325 f7837, where only Popo's being unhurt kept this arm silent; the review's #12).
      // Her freeze is not tied to this victim: a real caught-and-let-go of his beside her landing on some other
      // fighter stands aside too, and reads her move by the turn, as it did at the base (the second review, its #7,
      // on built frames; never met; the victim's own record of which climber hit her, x221F_b5, would tell them
      // apart and is not read here, unmeasured on such a frame).
      const other = frames[k]?.[group === "players" ? "followers" : "players"]?.[attackerIndex]?.post;
      const otherWas = frames[k - 1]?.[group === "players" ? "followers" : "players"]?.[attackerIndex]?.post;
      if (other && otherWas && freshUnhurt(other, otherWas)) continue;
      if (Math.hypot(was.positionX - vWas.positionX, was.positionY - vWas.positionY) <= CATCH_RELEASE_REACH || turnedToNoMove) return group;
    }
  }
  return null;
}

// An item thrown or dropped from the hand in a state of no move: the item (SDS_NO_LANDING_THROWN_ITEM=1 turns it off;
// the label then names the first item the table booked, as the KO's did). An item let go from the hand is stamped with
// its holder's attack id (it_80273F34 -> it_8027B070, it/it_2725.c and it/it_279C.c at 2f8eab8) -- a throw's or a
// drop's 1, which pushes nothing and writes field 1 or nothing -- so the reading fell to the field as it stood on 40 of
// the class's 41 (28 turnips, 13 Link's or Young Link's bombs) and to another landing's turn on the 41st (main 4261
// f7977). Two parts, read off the stale table's spawn record and the
// items listed:
//   S1, the table's pick: an item of the attacker's the table booked on the victim on k (landedItems) whose latest
//       release (releaseOn; a Mr. Saturn's and a Beam Sword's read here, handReleaseOf) was the attacker's, in move 1,
//       and not back in a hand since; with no release on record, a pulled item of his never listed under anybody else;
//   S2, the item the pick could not see (it reads a listed item where it was on k-1): an item of his on k of a kind
//       with a hand, out of it, released by him in move 1, not one of the pick's dead items, the nearest within 25 of
//       the victim on k.
// `move`: the landing names no move -- the table pushed nothing for it (bookedMove null) and S1 holds, or the table
// booked no item and S2 does. landingMoveOf asks two guards more: the reader's, a single turn passed over only where
// another fighter hurt on the frame names him (the skeptic measured the unguarded form breaking the second set's 153
// f9834), and the skeptic's, no turn and a real move's call on his own record (the second set's 143 f461). `typeId`:
// the item, S1's else S2's, for the label, whatever `move` says (main 2793 f2744 needs it so). A release in a move
// keeps that move, as the record does (a Young Link's bomb let go in his bow, 18, or his pull, 21 -- the second set's
// 157 f4329, 161 f13102; a turnip in a forward aerial, 14 -- main 2244 f145).
// Measured: all 41 class rows caught and set right, none broken (the skeptic's own code); over 54 games the reader did
// not use, 9,729 scored landings read as a KO reads its hit, the guarded reading loses none of the 9,725 right today.
// The frames that set the guards: the second set's 143 f461 (an up special beside a lying bomb, his combo count
// rising) and 153 f9834 (a boomerang's turn beside an exploding bomb); main 2164 f5647 (a Beam Sword knocked from a
// Peach's hand in her forward aerial, the punish entry right today by the turn) set the release reading for a Mr.
// Saturn and a Beam Sword (handReleaseOf), which refuses it before the guards are asked. The item named, S1's or S2's,
// carried the record's instance on 735 of 742 scored fires; 5 name another bomb of the same kind beside the one that
// hit, the same word; the other 2 are the two bomb frames above, where the guards keep the move and no label is asked.
// Not read: a Young Link's hookshot's own landing (item 63; the second set's 135 f7047, 155 f1698), which stays
// unlabelled.
const thrownItemLabel = () => process.env.SDS_NO_LANDING_THROWN_ITEM !== "1";
// The hand states the stale table's release reading takes (src/staleMoves.mjs, releaseHand): a bomb's 0, a turnip's 0
// and 4, a Bob-omb's 7 and 8.
const RELEASE_HANDS = { 58: [0], 59: [0], 99: [0, 4], 6: [7, 8] };
// And the two pulled kinds the table reads no release for, their hand states off the decomp at 2f8eab8: a Mr. Saturn's
// 4 (itDosei_Logic7_PickedUp, it/kinds/itdosei.c) and a Beam Sword's 2 (itSword_Logic12_PickedUp, it/kinds/itsword.c;
// the one sword met, main 2164's, held in 2).
const LOCAL_HANDS = { 7: [4], 12: [2] };
const ITEM_PICK_RADIUS = 25; // the stale table's PROJECTILE_RADIUS
const ITEM_LIFE_BOUND = 6000;
const listedItem = (frames, t, spawnId) => (frames[t]?.items ?? []).find((it) => it?.spawnId === spawnId) ?? null;
// The latest release from the hand of an item of a LOCAL_HANDS kind, as the table's release block reads the others':
// listed out of the hand on a frame and in it, under the same owner, on the frame before; the holder's move on that
// frame, or on the frame before where he was hurt on it (the knock drops it before the damage state is entered).
// "held" where it is in a hand on k; null where no release is found.
function handReleaseOf(frames, spawnId, typeId, k, characterByIndex) {
  const hand = LOCAL_HANDS[typeId];
  if (!hand) return null;
  const t = listedItem(frames, k, spawnId) ? k : k - 1;
  for (let j = t; j > t - ITEM_LIFE_BOUND; j--) {
    const item = listedItem(frames, j, spawnId);
    if (!item) return null;
    if (hand.includes(item.state)) return j === t ? "held" : null;
    const was = listedItem(frames, j - 1, spawnId);
    if (!was) return null;
    if (!hand.includes(was.state)) continue;
    if (was.owner !== item.owner) return null;
    const holderNow = frames[j]?.players?.[item.owner]?.post;
    const holderWas = frames[j - 1]?.players?.[item.owner]?.post;
    if (!holderNow || !holderWas) return null;
    const post = hitDamage(holderNow, holderWas) > 0 ? holderWas : holderNow;
    return { frame: j, holder: item.owner, moveId: moveIdOf(characterNameOn(post, characterByIndex.get(item.owner)), post.actionStateId) };
  }
  return null;
}
const itemReleaseOf = (frames, spawn, spawnId, typeId, k, characterByIndex) => (LOCAL_HANDS[typeId] ? handReleaseOf(frames, spawnId, typeId, k, characterByIndex) : releaseOn(spawn, k));
/** The item of `attackerIndex`'s let go from his hand in no move that landed on `victimIndex` on k: { spawnId, typeId, move }, or null. */
export function thrownItemLanding(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  if (![k, k - 1].some((t) => (frames[t]?.items ?? []).some((it) => it?.owner === attackerIndex))) return null;
  const landed = landedItems(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) ?? [];
  let found = null;
  for (const item of landed) {
    const spawn = spawnRecordOf(frames, k + 1, item.spawnId, playerIndices, characterByIndex);
    const release = itemReleaseOf(frames, spawn, item.spawnId, item.typeId, k, characterByIndex);
    let thrown = false;
    if (release === "held") thrown = false;
    else if (release) thrown = !(release.until != null && release.until <= k) && release.holder === attackerIndex && release.moveId === NO_MOVE;
    else {
      // Out of its hand on its latest listing: a pulled item never yet let go has no release either, and the table can
      // book one in the puller's hand -- in a pull the pick is asked out to 60 with none of its held-item tests (the
      // review's #9; built frames only, never met).
      const t = listedItem(frames, k, item.spawnId) ? k : k - 1;
      const inHand = !!RELEASE_HANDS[item.typeId]?.includes(listedItem(frames, t, item.spawnId)?.state);
      thrown = !inHand && !!spawn?.thrown && spawn.owner === attackerIndex && handOff(frames, item.spawnId, t, attackerIndex, playerIndices) === null;
    }
    if (thrown) {
      found = { spawnId: item.spawnId, typeId: item.typeId, picked: true };
      break;
    }
  }
  if (!found) {
    const victim = frames[k]?.players?.[victimIndex]?.post;
    let nearest = Infinity;
    for (const item of victim ? (frames[k]?.items ?? []) : []) {
      const hand = RELEASE_HANDS[item?.typeId];
      if (item?.owner !== attackerIndex || item.spawnId == null || !hand || hand.includes(item.state)) continue;
      const release = releaseOn(spawnRecordOf(frames, k + 1, item.spawnId, playerIndices, characterByIndex), k);
      if (!release || release.holder !== attackerIndex || release.moveId !== NO_MOVE || (release.until != null && release.until <= k)) continue;
      // The pick's dead items, read on the frame before's copy (src/staleMoves.mjs, deadItemOf): a turnip fallen after
      // its landing, a bomb's explosion spent, a bomb idle on both listings.
      const was = listedItem(frames, k - 1, item.spawnId);
      if (was) {
        const bomb = item.typeId === 58 || item.typeId === 59;
        if (item.typeId === 99 && was.state === 1) continue;
        if (bomb && was.state === 5 && was.expirationTimer != null && 80 - was.expirationTimer > (item.typeId === 58 ? 5 : 8)) continue;
        if (bomb && [0, 1, 4, 6].includes(was.state) && [0, 1, 4, 6].includes(item.state)) continue;
      }
      const reach = Math.hypot(item.positionX - victim.positionX, item.positionY - victim.positionY);
      if (reach <= ITEM_PICK_RADIUS && reach < nearest) {
        nearest = reach;
        found = { spawnId: item.spawnId, typeId: item.typeId, picked: false };
      }
    }
  }
  if (!found) return null;
  const move = (found.picked || landed.length === 0) && bookedMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) === null;
  return { spawnId: found.spawnId, typeId: found.typeId, move };
}
// Whether a slot of the attacker's shows a call of a real move's on k: its field standing at a move with its combo
// count changed -- risen on a repeat on the stored victim, or set back to 1 where the stored victim had emptied
// (ftColl_800763C0) -- which a thrown item's landing, attack id 1, cannot write: it writes field 1, or nothing. A call
// that shows in neither -- (M, 1) written over (M, 1), or nothing written for another stored victim -- is not seen
// here, and with the table's pick on a thrown item of his beside the real landing the step would answer no move over a
// right field (the first review, its #8, which showed the shape on a built frame and met none on a replay).
// Its two guards, measured on the 42 punish entries the step moved in the first net (every doubles game with a
// record, 5,620, .cache/debug/labels/net/; the field standing at a move with its count standing on 41):
//   - built, standingMoveItemBeside: another item of his, made in the very move the field stands at, beside the
//     victim -- a boomerang's or an arrow's silent second landing beside a thrown bomb (the second set's 153 f9834 with
//     its field's turn taken away). The built reading still answers no move on all 42 (guard8b.mjs, which runs
//     landingMoveOf on them; guard8-out.txt's own count of such an item, 0, is of a narrower test). It reads the
//     item's spawn move, which a pulled item no longer carries once it has left the hand, and does not pass over one
//     still in the hand: with the field standing at the pull's 21, a second bomb or turnip of his beside the victim
//     makes the step stand aside on a real thrown landing -- base's answer, a fix withdrawn, not a wrong one made;
//     shown on a built frame, none of the 42 has a base reading of 21 (the second review, its #6; not built);
//   - not built: his own state's move on k or k-1 the move the field stands at (the second set's 143 f461 with its
//     count's rise taken away). It would stand aside on 18 of the 42 (guard8.mjs, guard8-out.txt), each a thrown item
//     landing while its thrower was again in the move he last landed -- a Peach back in the aerial she threw the
//     turnip out of -- and mend nothing measured: over every doubles game with a record the step turns no right entry wrong (OUTSTANDING.md 7a, "What
//     hit, where the game names no move -- built", its net).
function standingMoveItemBeside(frames, k, victimIndex, attackerIndex, thrownSpawnId, playerIndices, characterByIndex) {
  const now = frames[k]?.players?.[attackerIndex]?.post;
  const was = frames[k - 1]?.players?.[attackerIndex]?.post;
  const victim = frames[k]?.players?.[victimIndex]?.post;
  if (!now || !was || !victim || now.lastAttackLanded == null || now.lastAttackLanded === NO_MOVE || now.lastAttackLanded !== was.lastAttackLanded) return false;
  for (const t of [k, k - 1]) {
    for (const item of frames[t]?.items ?? []) {
      if (item?.owner !== attackerIndex || item.spawnId == null || item.spawnId === thrownSpawnId) continue;
      if (Math.hypot(item.positionX - victim.positionX, item.positionY - victim.positionY) > ITEM_PICK_RADIUS) continue;
      if (spawnRecordOf(frames, k + 1, item.spawnId, playerIndices, characterByIndex)?.moveId === now.lastAttackLanded) return true;
    }
  }
  return false;
}
function repeatShows(frames, k, attackerIndex) {
  return GROUPS.some((group) => {
    const now = frames[k]?.[group]?.[attackerIndex]?.post;
    const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
    return !!now && !!was && now.lastAttackLanded != null && now.lastAttackLanded === was.lastAttackLanded && now.lastAttackLanded !== NO_MOVE && (now.currentComboCount ?? 0) !== (was.currentComboCount ?? 0);
  });
}

/**
 * What a landing of `attackerIndex`'s on `victimIndex` on frame k was where it names no move (the game's move id 1), in
 * doubles: the KO's label since 8 Nov 2026 (killLabelOf, as it was called), and since 19 Nov 2026 a punish's and a
 * combo's entry's too (entryLabelOf), one reading for both so that a killing hit's entry and its KO say the same. In
 * order: a Kong Karry breakout's cargo-side 10 *(since 22 Nov 2026, the owner's word, { kind: "dk-carry-mash-out" };
 * SDS_NO_DKCMO_LABEL=1 gives the grab release back)* and a release from a hold, { kind: "grab-release" }; a powershield's
 * reflection, { kind: "powershield", itemType }; an item, { kind: "item", itemType } -- one let go from the hand in no
 * move (thrownItemLanding), else the first the table booked; else, where the pairing was asked and refused, a holder
 * hit on the frame with the victim his or within his catch's reach, { kind: "grab-release" } again; null where none
 * reads *(since 22 Nov 2026 only after blankLabelOf, below, the last step: an aerial grapple's or hookshot's article
 * and a bomb, a Mr. Saturn or a Beam Sword let go from the hand, { kind: "item", itemType }; a Luigi's taunt,
 * { kind: "taunt" }; a Ness's lingering slot, { kind: "yoyo-glitch" }; a catcher caught as his catch connects,
 * { kind: "grab-release" }; SDS_NO_BLANK_LABELS=1)*. The release is read first: the
 * stale table's pick books an item of the holder's beside the victim whatever its state (the review of 8 Nov 2026).
 */
export function landingLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  if (cargoBreakoutLabel() && cargoBreakoutRelease(frames, k, victimIndex, attackerIndex)) return { kind: process.env.SDS_NO_DKCMO_LABEL === "1" ? "grab-release" : "dk-carry-mash-out" };
  const freezeRead = frames[k]?.players?.[victimIndex]?.post?.hitlagRemaining != null;
  if (grabReleaseLabel() && freezeRead) {
    if (grabReleaseSlot(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex)) return { kind: "grab-release" };
  } else {
    // The KO's first test, kept where the pairing is switched off or the replay records no freeze: the attacker holding
    // on k-1 and hit on k, Popo's posts and Nana's.
    for (const group of GROUPS) {
      const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
      const now = frames[k]?.[group]?.[attackerIndex]?.post;
      if (was && now && CATCH_HOLD_STATES.has(was.actionStateId) && hitDamage(now, was) > 0) return { kind: "grab-release" };
    }
  }
  if (powershieldLabel()) {
    const reflected = reflectorReadOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, { moves: false });
    if (reflected?.powershield != null) return { kind: "powershield", itemType: reflected.powershield };
  }
  if (thrownItemLabel()) {
    const thrown = thrownItemLanding(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
    if (thrown) return { kind: "item", itemType: thrown.typeId };
  }
  const items = landedItems(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
  if (items?.length) return { kind: "item", itemType: items[0].typeId };
  // Last, where the pairing was asked and refused and no item reads: the KO's first test again -- the attacker holding
  // on k-1 and hit on k -- so that a release the pairing's guards refuse (extra unfrozen damage beside it, a catch past
  // 25 with the field already at 1, another holder nearer) keeps the label it had (the first review, its #11; shapes
  // built, none met). Asked of the victim too, which the KO's test never was: captured on k-1, or within LAST_RESORT_REACH
  // of a slot in Catch or CatchDash -- a bound, not a measurement, set above the two longest reaches the reader met, a
  // Samus's tether hold at 33.4 (main 2556 f153) and a catch at 30.4 (main 4924 f5600) -- so that a hurt catcher's
  // landing on a fighter he never had is not called a release (the second review, its #8). Over the first net, built
  // without this block, no KO lost the label it had at the base, and over the second, built with it unguarded, no
  // entry's label came from it (OUTSTANDING.md 7a, "What hit, where the game names no move -- built").
  if (grabReleaseLabel() && freezeRead) {
    const vWas = frames[k - 1]?.players?.[victimIndex]?.post;
    const captured = !!vWas && CAPTURE_STATE_RANGES.some((range) => inStates(vWas.actionStateId, range));
    for (const group of GROUPS) {
      const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
      const now = frames[k]?.[group]?.[attackerIndex]?.post;
      if (!was || !now || !vWas || !CATCH_HOLD_STATES.has(was.actionStateId) || !(hitDamage(now, was) > 0)) continue;
      const near = (was.actionStateId === 212 || was.actionStateId === 214) && Math.hypot(was.positionX - vWas.positionX, was.positionY - vWas.positionY) <= LAST_RESORT_REACH;
      if (captured || near) return { kind: "grab-release" };
    }
  }
  // Last of all, the hits the label build left naming nothing (22 Nov 2026; blankLabelOf, below), asked only where
  // every reading above named none, so that no label above changes.
  return blankLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
}

// ---------------------------------------------------------------------------------------------------------------------
// The blanks: what hit, where the label build named nothing (22 Nov 2026, the owner's word -- "lets label the blanks" --
// to the merge session's proposal of the same day: "Grapple Beam" for a Samus's aerial grapple, "Hookshot" for a Link's
// or Young Link's, "Taunt" for a Luigi's, and a name such as "Yo-yo glitch" for a Ness's lingering slot).
//
// The 114 punish entries the label build left naming no move and carrying no label were read by the coverage session
// (OUTSTANDING.md 7a, "Five reads of the open list ...", its item 3, and "Ness's 25 in an ordinary state is his
// lingering slot 0 — read"; .cache/debug/blanks/): every state below has attack id 1 in the motion-state tables
// (src/data/move-ids.json), so its landing pushes nothing, the field turns to 1 and the record names no move; the
// grapple beam and the hookshots carry their maker's attack id and instance as they are made (read off the tables and
// the record, not traced in the decomp's code for each). Of the 109 scored: 59 a Samus first in 357 dealing 4 (one 2),
// 29 a Link and 4 a Young Link first in 360 dealing 6 and 5, 4 a Luigi in 264, 10 a Ness's lingering slot -- and 3 an
// item let go -- and 5 unscored. Posts, items and the stale table only: no record is read. SDS_NO_BLANK_LABELS=1 turns
// all of them off. *(And the eight left by the first four -- the three items let go and the five unscored -- read the
// same day by the build's review, a reader and a skeptic (.cache/debug/labels2/review/result.json, its "reading" and
// "refute"; scratch blanks8/ and skeptic8/): each a hit of the entry's own attacker with a nameable label, three more
// label-only arms built for them, below.)*
//
// The aerial grapples (ftSs_MS_AirCatch, 357; ftLk_MS_AirCatch, 360, which Young Link's shares; ftSamus/forward.h and
// ftLink/forward.h, doldecomp/melee 2f8eab8): the hitbox is the fighter's own script's (subaction 311: a 4, electric,
// frames 9-27; subaction 312: Link's 6 and Young Link's 5, slash, frames 10-17; src/data/framedata-disc.json), its
// instance carried by the article the state makes -- the grapple beam (It_Kind_Samus_GBeam, 96) or the hookshot
// (It_Kind_Link_HShot, 62; It_Kind_CLink_HShot, 63; it/forward.h at 2f8eab8) -- which the stale table does not book here
// (a hookshot is a prop to it, HOOKSHOT_ITEM_TYPES). Labelled as that article, { kind: "item", itemType }, so that the
// page names it as it names a grapple beam the table did book ("Grapple Beam", web/src/lib/itemNames.ts) and the two
// read as one entry (sameMoveLabel). Asked: the attacker's post (none of the three has a Nana) in the state on the hit's
// frame or the one before -- the frame before for an attacker hurt as his grapple lands -- the character on that frame
// the state's own, and an article of that kind of his listed on either frame. The read: 92 of the 114 (59 + 29 + 4),
// the carrier that article on all 92 (item 96 in state 1 on 58 and in state 2 on one; 62 and 63 in state 1).
const AERIAL_GRAPPLES = { Samus: { state: 357, items: [96] }, Link: { state: 360, items: [62] }, "Young Link": { state: 360, items: [63] } };
// Luigi's taunt (264, AppealSR; its hitbox a 1 on frame 45, subaction 239, src/framedata.mjs's APPEAL_SUBACTIONS, which
// has why 265 is not met): { kind: "taunt" }. The read: 4, all in sidecar walk 3161 (0.5, 1, 1 and 6.5), his own post
// at counter 45 on each *(the 1s a free victim's at f7632 and, at f8268, the holding Jigglypuff's, knocked from 217 into
// 87; the 0.5 at f7207 a held victim's half, she in 228 held by that Jigglypuff in 217; the 6.5 at f8268 on a victim in
// 227 held the same way, freezing 3, so not one hit -- the taunt's half and something more, not read, perhaps the
// holder's transfer as she is knocked loose; read off the posts with the record grafted by the build's review)*.
// Asked: a Luigi in 264 on the hit's frame or the one before.
const TAUNT_HITBOXES = { Luigi: 264 };
// A Ness's lingering slot 0 -- the yo-yo glitch this project models, as src/lingeringHitbox.mjs's header names it (read
// off the source alone, no account of the glitch checked against it: OUTSTANDING.md 2e; CLAUDE.md, "a fighter's
// four hitbox slots run frame by frame ..."): his yo-yo's rehit timer reviving slot 0 after his release's own clear, the
// figure last written into it carried into a state with no move: { kind: "yoyo-glitch" }. The read: 10 entries in 5
// games, the slot live on every hit frame and its figure, staled as the table stood when it was made, the entry's damage
// exactly (PK Thunder 2's body's 25 on six, its 20 staled to 18.8 on two, a down aerial's 12 to 11.16, a charged up
// smash's 6 to 4.86; .cache/debug/blanks/linger.txt). Asked as resolveViaLingeringSlot asks the figure: the slot live
// on the hit's frame (the resolver's lingeringSlotOf) and the victim's damage on the frame its figure within the
// resolver's exact tolerance, 0.011, so that a lingering slot beside another hit of his names nothing.
const YOYO_GLITCH_FIGURE_TOLERANCE = 0.011;
const blankLabels = () => process.env.SDS_NO_BLANK_LABELS !== "1";
export function blankLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  if (!blankLabels()) return null;
  const picked = characterByIndex?.get?.(attackerIndex);
  const posts = [frames[k]?.players?.[attackerIndex]?.post, frames[k - 1]?.players?.[attackerIndex]?.post].filter(Boolean);
  for (const post of posts) {
    const name = characterNameOn(post, picked);
    const grapple = AERIAL_GRAPPLES[name];
    if (grapple && post.actionStateId === grapple.state) {
      for (const t of [k, k - 1]) {
        const article = (frames[t]?.items ?? []).find((it) => it?.owner === attackerIndex && grapple.items.includes(it.typeId));
        if (article) return { kind: "item", itemType: article.typeId };
      }
    }
    if (TAUNT_HITBOXES[name] != null && post.actionStateId === TAUNT_HITBOXES[name]) return { kind: "taunt" };
  }
  const now = frames[k]?.players?.[attackerIndex]?.post;
  const vNow = frames[k]?.players?.[victimIndex]?.post;
  const vWas = frames[k - 1]?.players?.[victimIndex]?.post;
  if (now && vNow && vWas && characterNameOn(now, picked) === "Ness") {
    const slot = lingeringSlotOf(frames, k, attackerIndex, "Ness", playerIndices, characterByIndex);
    if (slot?.damage != null && Math.abs(slot.damage - hitDamage(vNow, vWas)) <= YOYO_GLITCH_FIGURE_TOLERANCE) return { kind: "yoyo-glitch" };
  }
  if (!vNow || !vWas) return null;
  const damage = hitDamage(vNow, vWas);
  if (!(damage > 0)) return null;
  // A Link's or Young Link's bomb let go from the hand in no move, its contact landing: the reader's rows sidecar walk
  // 1634 f3130 (dropped in Pass, 2.184) and 1740 f2470 (thrown in an aerial item throw, 4.581), and the second set's 239
  // f4749 (a Link's bomb knocked from a Sheik's hand, 1.464; the Sheik the entry's attacker). Neither thrownItemLanding
  // nor the table's pick saw them: S2's 25 and the pick's 25 and its box sweep refused each by a little (the victims
  // Marths in a forward smash or up tilt, their hurtboxes carried forward or up, inferred, not posed), and the table
  // pushed his own move-1 landing. Asked: a bomb (58, 59) listed on the frame before in its thrown or dropped state,
  // 2 or 3, whatever its owner's character; its latest release (the stale table's releaseOn on its spawn record) his,
  // in no move, not ended; within BLANK_BOMB_REACH of the victim on the frame (on the frame before's listing where gone);
  // its contact figure (the resolver's bombContactFigures, unfloored, above 1) within 0.011 of her damage. Measured by
  // the skeptic, the predicate asked ungated on every damage frame of 11 Link games (sidecar 1634, 1740, 912, 4261,
  // 4285; native 1759, 1981, 2267, 2793, 2823; the second set's 239; skeptic8/bombarm.mjs): 107 frames beside such a
  // bomb, 34 figure fits, every one released by the owner in move 1 and credited to him by the record, the record's
  // instance the bomb's on the 12 frames whose items carry one; the three rows' figures exact to float precision (one
  // within 2e-6, a difference of two recorded percents).
  for (const was of frames[k - 1]?.items ?? []) {
    if ((was?.typeId !== 58 && was?.typeId !== 59) || was.spawnId == null || (was.state !== 2 && was.state !== 3)) continue;
    const release = releaseOn(spawnRecordOf(frames, k + 1, was.spawnId, playerIndices, characterByIndex), k);
    if (!release || release.holder !== attackerIndex || release.moveId !== NO_MOVE || (release.until != null && release.until <= k)) continue;
    const at = listedItem(frames, k, was.spawnId) ?? was;
    if (Math.hypot(at.positionX - vNow.positionX, at.positionY - vNow.positionY) > BLANK_BOMB_REACH) continue;
    if (bombContactFigures(was).some((figure) => Math.abs(figure - damage) <= BLANK_FIGURE_TOLERANCE)) return { kind: "item", itemType: was.typeId };
  }
  // A Mr. Saturn or a Beam Sword let go from the hand in no move: the reader's row sidecar walk 3599 f7791, a Saturn a
  // Peach threw point-blank from an aerial item throw down (115) into a Sheik, 10.718 (the very hit the resolver's
  // THROWN_COMMON_ITEMS[7] note cites). S2 asks the table's releaseOn, which keeps no release for these two kinds, and
  // the pick read the Saturn at its stale hand position on the frame before (28.3). Asked: a 7 or 12 listed on both
  // frames, its release from the hand (handReleaseOf) his, in no move; within 25 of the victim on the frame; its thrown
  // figure (the resolver's thrownCommonFigures, as resolveViaTurnip reads it) within 0.011 of her damage -- the figure
  // test the skeptic asked for, a Saturn staying in its hitbox state for many frames after a throw. Measured on that one
  // row only.
  for (const was of frames[k - 1]?.items ?? []) {
    if ((was?.typeId !== 7 && was?.typeId !== 12) || was.spawnId == null) continue;
    const now = listedItem(frames, k, was.spawnId);
    if (!now) continue;
    const release = handReleaseOf(frames, was.spawnId, was.typeId, k, characterByIndex);
    if (!release || release === "held" || release.holder !== attackerIndex || release.moveId !== NO_MOVE) continue;
    if (Math.hypot(now.positionX - vNow.positionX, now.positionY - vNow.positionY) > ITEM_PICK_RADIUS) continue;
    if (thrownCommonFigures(frames, k, was, now, characterByIndex).some((figure) => Math.abs(figure - damage) <= BLANK_FIGURE_TOLERANCE)) return { kind: "item", itemType: was.typeId };
  }
  // A catcher caught as his catch connects: { kind: "grab-release" }. The reader's four unscored rows -- native 2189
  // f5999 and sidecar 4815 f5506 (a Fox, 2), sidecar 442 f353 and 3372 f4495 (a Jigglypuff, 6): his Catch or CatchDash
  // (212, 214) connected on the victim and was cut inside the frame by another fighter's catch on him. Read off the
  // decomp at 2f8eab8 by the reader and the skeptic: the capture entry fn_800DA8E4 runs ftCo_ReleaseItemAndVictim before
  // its motion change, which through ftCo_800DD168 calls ftCo_800DCFD4 on the held fighter where the holder's x221B_b5
  // is set -- the holder's slot-1 damage with no freeze, credited to him (ftColl_80078710), and knockback into a damage
  // state. That his own catch resolved first inside the frame is read since (27 Nov 2026): a catch takes hold in its
  // catcher's own Fighter_procGrabColl, proc link 12, the fighters run in port order, so the lower slot's first -- all
  // four holders in a lower slot than their catcher (OUTSTANDING.md 7a, "Port order where it was still called inferred,
  // read"); unscored because the record's instance is his CatchPull, made inside the frame and on no
  // post. grabReleaseSlot's arm C asks a holder hurt on the frame; this asks him caught instead, narrowed as the skeptic
  // said, and only here, as a label, so that landingMoveOf's reading is untouched: on the frame before in 212 or 214,
  // on the frame in CapturePulledHi or CapturePulledLw (223, 226: the states fn_800DA8E4 enters; 226 on all four) and
  // unhurt, his field turned to no move; the victim not captured on the frame before, in a damage state on the frame and
  // unfrozen (no freeze, or the old one counting down), her damage exactly his hold figure (getHoldTransfer). Measured
  // on those four rows only; the other callers of ftCo_ReleaseItemAndVictim (the command grabs' captures, DamageSong,
  // Bury, Barrel and more) not read.
  if (!CAPTURE_STATE_RANGES.some((range) => inStates(vWas.actionStateId, range)) && isDamaged(vNow.actionStateId) && vNow.hitlagRemaining != null && (vNow.hitlagRemaining === 0 || (vWas.hitlagRemaining != null && vNow.hitlagRemaining === vWas.hitlagRemaining - 1))) {
    for (const group of GROUPS) {
      const was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
      const nowPost = frames[k]?.[group]?.[attackerIndex]?.post;
      if (!was || !nowPost || (was.actionStateId !== 212 && was.actionStateId !== 214) || (nowPost.actionStateId !== 223 && nowPost.actionStateId !== 226)) continue;
      if (hitDamage(nowPost, was) > 0 || nowPost.lastAttackLanded !== NO_MOVE || was.lastAttackLanded == null || was.lastAttackLanded === NO_MOVE) continue;
      const name = group === "followers" ? "Nana" : characterNameOn(was, picked);
      if ((getHoldTransfer(name, was.actionStateId)?.damages ?? []).some((figure) => Math.abs(figure - damage) <= EXACT_FIGURE)) return { kind: "grab-release" };
    }
  }
  return null;
}
// The bomb arm's reach: a bound, not a measurement, above the three rows' 25.6-27.4 and the skeptic's 34 fits' 1.2-27.3.
const BLANK_BOMB_REACH = 40;
// The resolver's exact tolerance (EXACT_DAMAGE_TOLERANCE), as the yo-yo arm's.
const BLANK_FIGURE_TOLERANCE = 0.011;

// The move of the killing hit, landed by the killer on the victim on frame k.
//
// It was the killer's lastAttackLanded on k until 8 Nov 2026, and in doubles that field is not rewritten on every
// landing: the game writes it only where the attacker's last victim (x2094) is empty or is the fighter now hit, and
// empties x2094 only once that victim has been out of hitstun for two of their own steps -- so a killer who landed on
// the victim's partner shortly before can still show the move he landed there (CLAUDE.md, "`lastAttackLanded` moves
// on a landing, but not on every one"). The game writes the field beside its push of the hit's move into the
// attacker's stale table (ftColl_800763C0), a push the rebuilt table makes too wherever it reads the landing right
// (src/staleMoves.mjs). So in doubles the move is read in order:
//   - since 8 Nov 2026, a reflected projectile's reflector's own move, where the killer landed one (reflectorReadOf, its move);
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
 * since 9 Nov 2026 with the punish's and the combo's move entries (entryMoveOf, below). In doubles, in order: *since 19
 * Nov 2026, where the game names no move for the landing (the signals above landingLabelOf, each with its switch), a
 * Kong Karry breakout's cargo-side 10, no move, and a thrown fighter's own hitbox, the throw -- the one step that
 * names a move over the record's own, by the owner's word;* a reflected projectile's reflector's own move, where
 * `reflector` (reflectorReadOf) *-- and in the same walk, whatever `reflector` says, a powershield's reflection, no
 * move; then a release from a hold, no move;* since 10 Nov 2026, where the attacker's
 * landing signals on k name two or more moves, the move of the one landing whose hitbox wrote the victim's launch
 * (landingLaunchMove; SDS_NO_LANDING_LAUNCH=1); *an item let go from the hand in no move, no move, over one turn only
 * where another fighter hurt on the frame names the attacker;* lastAttackLanded where it turned on k,
 * Popo's or Nana's, the one that did where only one did; the move the stale table pushed for the landing (bookedMove);
 * the field as it stands. In singles, the field. `reflector` is the KO's SDS_NO_KILL_REFLECTOR, which the entries do
 * not read; it turns off the reflector's move alone, not the powershield's test.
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
  // What hit, where the game names no move (19 Nov 2026; the signals and their switches above landingLabelOf). First,
  // the two landings nothing of the attacker's shows at all, which every later step could only misread: a Kong Karry
  // breakout's cargo-side 10, no move, and a thrown fighter's own hitbox, the throw.
  if (cargoBreakoutLabel() && cargoBreakoutRelease(frames, k, victimIndex, attackerIndex)) return NO_MOVE;
  if (thrownBodyLabel()) {
    const thrown = thrownBodyThrow(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
    if (thrown !== null) return thrown;
  }
  // A reflected projectile's landing, ahead of the field, which turned to the maker's move on four of the five KOs read
  // -- a powershield's reflection, no move, read in the same walk and not behind `reflector`.
  const reflected = reflector || powershieldLabel() ? reflectorReadOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, { moves: reflector }) : null;
  if (reflected?.powershield != null) return NO_MOVE;
  if (reflected?.move != null) return reflected.move;
  // A release from a hold, no move: ahead of the launch, which the holder's slot-1 hitbox is no candidate of, and of
  // the turn steps, which for a climber could take the other climber's landing elsewhere for this one (inferred from
  // the order; on every firing measured the step that answered was the field or the turn to move 1).
  if (grabReleaseLabel() && grabReleaseSlot(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex)) return NO_MOVE;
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
  // An item let go from the hand in no move (thrownItemLanding), no move: over one turn only where another fighter hurt
  // on the frame names him -- the turn is that landing's (main 4261 f7977); a turn with nobody else hurt by him is the
  // game's own write for this landing and stands (the second set's 153 f9834) -- and with no turn unless, with nobody
  // else hurt by him, his own record shows a real move's call (the second set's 143 f461) or another item of his made
  // in the move his field stands at lies beside the victim (repeatShows, standingMoveItemBeside).
  if (thrownItemLabel() && turned.length <= 1) {
    const thrown = thrownItemLanding(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
    const byLaunch = thrown && itemLaunch() ? itemOrSwingByLaunch(frames, k, victimIndex, attackerIndex, characterByIndex) : null;
    if (byLaunch !== null) return byLaunch;
    if (thrown?.move) {
      const beside = hurtBesideBy(frames, k, victimIndex, attackerIndex, playerIndices);
      const real = () => repeatShows(frames, k, attackerIndex) || standingMoveItemBeside(frames, k, victimIndex, attackerIndex, thrown.spawnId, playerIndices, characterByIndex);
      if (turned.length === 1 ? beside : beside || !real()) return NO_MOVE;
    }
  }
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
    // A throw of his letting the victim go on k, no field turned and nothing booked (release-standing, below).
    if (releaseStanding() && !turnedToNoMove && !phantom) {
      const before = frames[k - 1]?.players?.[victimIndex]?.post?.actionStateId;
      const now = frames[k]?.players?.[victimIndex]?.post?.actionStateId;
      const thrown = now !== before ? releaseThrowOf(frames, k, victimIndex, attackerIndex) : null;
      if (thrown != null) return thrown;
    }
  }
  return booked ?? field;
}

// A thrown item of the attacker's and a swing of his landing on the victim on one frame (15 Dec 2026, item-launch;
// SDS_NO_ITEM_LAUNCH=1 turns it off): the game credits the larger knockback and launches the victim by that hit alone
// (ftColl_8007A06C), so where the frame wrote a launch the attacker's slots that show a landing (landingLaunchCandidates)
// say which it was -- one move whose hitboxes fit it, the swing; candidates that all fail it, the item, no move. null
// where the launch cannot speak, no slot shows a landing, or the slots fit more than one move. Asked where
// thrownItemLanding finds an item of his let go in no move landing on the victim, ahead of its own guards, which read
// his record and not the launch. Items are no candidates of their own (the item figures the resolver holds are its
// split sources', not every kind's), so an item is named only where every swing is refused. Met on the November
// held-out set (OUTSTANDING.md 7a, "The held-out sets' stats side, graded"): walk 364 f6033 (20261130T094241), a
// Young Link's neutral aerial on a Luigi trading with the Luigi's forward aerial, a bomb of his five frames into its
// explosion 22.2 from her (inside the pick's 25), hitting a Jigglypuff 5.3 from it, her freeze 7 the one hit of 12, the aerial's hitbox fitting her launch -- named the bomb by
// the thrown-item step's second part, the record naming the aerial (13); and walk 96 f3893 (20261113T222439), a Peach's
// turnip, thrown, landing on the Sheik she held as her pummel landed too, the Sheik's freeze 4 against 6.35 two hits,
// the pummel's hitbox not fitting the launch that knocked the Sheik free -- named the pummel the table booked, the
// record naming the turnip (move 1).
const itemLaunch = () => process.env.SDS_NO_ITEM_LAUNCH !== "1";
function itemOrSwingByLaunch(frames, k, victimIndex, attackerIndex, characterByIndex) {
  const candidates = landingLaunchCandidates(frames, k, victimIndex, attackerIndex, characterByIndex);
  if (!candidates?.length) return null;
  const fitting = [...new Set(candidates.filter((c) => c.fits === true).map((c) => c.move))];
  if (fitting.length === 1) return fitting[0] != null && fitting[0] !== NO_MOVE ? fitting[0] : null;
  return fitting.length === 0 && candidates.every((c) => c.fits === false) ? NO_MOVE : null;
}

// A throw of the attacker's letting go of the victim on k, where no field of his turned to a move, the stale table
// booked nothing of his and no phantom's half reads (15 Dec 2026, release-standing; SDS_NO_RELEASE_STANDING=1 turns it
// off): the throw, by the pair releaseThrowOf reads -- the victim in a Thrown state on k-1 and another on k, one of his
// slots in the paired throw on k-1. The release lands first on the frame (Fighter_procAnim before the collisions), and
// a throw's release on a victim its own hitbox has already landed on is a repeat of the same move, which writes his
// field nothing and pushes nothing (one instance, one push), so the reading fell to the players slot's standing field.
// The owner's word of 24 Nov 2026 names the throw that dealt the damage where a catch connects on the freed victim on
// the same frame (OUTSTANDING.md 7a, "The stats side graded by the owner's rulings"). Met on the November held-out set,
// walk 85 f9672 (20261105T163326): a Nana's forward throw letting a Marth go for 5 as Popo's dash grab connected on him,
// Popo's field standing at his down throw (56) from before -- named 56; the throw is 53.
const releaseStanding = () => process.env.SDS_NO_RELEASE_STANDING !== "1";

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
// 1425a45 with the candidates' helper, into full/): of 801,029 punish entries, 408 have the shape -- 320 right today,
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
      // Nana's move under the player's own character, as the stale table names it (move-ids.json has no "Nana"; moveIdOf
      // reads her by the climbers' table itself since 24 Nov 2026, nana-specials, the same answer).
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
  if (!candidates) return heldKnockbackMove(frames, k, victimIndex, attackerIndex, characterByIndex, moves);
  const fitting = [...new Set(candidates.filter((c) => c.fits === true).map((c) => c.move))];
  return fitting.length === 1 && fitting[0] != null ? fitting[0] : null;
}

// The landing launch's held victim (held-knockback, 15 Dec 2026; SDS_NO_LANDING_HELD_KNOCKBACK=1 turns it off): where
// the victim was held and stays held, so the frame writes no launch and landingLaunchCandidates stands aside, the
// credited landing is the one of the largest knockback, computed as the game computes the log's (resolveAttacker's
// landingHeldKnockbacks says how and why): named where every move the signals name is a candidate's, every candidate's
// knockback is known, and one candidate's least exceeds every other's most by more than the exact tie's 0.001 -- an
// exact tie goes to the first entry the log took, an order not read here. Read off November walk 83 f1416
// (20261105T162804): Popo's pummel (52) at 41.96, Nana's jab (2) at 42.36 on the Marth he held, the record's credit the
// jab, where the table booked the pummel and the entry named it (OUTSTANDING.md 7a, "A held fighter's credit by the
// larger knockback — built").
const HELD_KNOCKBACK_EXACT_TIE = 0.001;
function heldKnockbackMove(frames, k, victimIndex, attackerIndex, characterByIndex, moves) {
  if (process.env.SDS_NO_LANDING_HELD_KNOCKBACK === "1") return null;
  const held = landingHeldKnockbacks(frames, k, victimIndex, attackerIndex, characterByIndex);
  if (!held || held.length < 2 || held.some((c) => c.move == null || c.min == null)) return null;
  const named = new Set(held.map((c) => c.move));
  if (named.size < 2 || [...moves].some((m) => !named.has(m))) return null;
  const winners = held.filter((c) => held.every((o) => o === c || o.move === c.move || c.min > o.max + HELD_KNOCKBACK_EXACT_TIE));
  const won = [...new Set(winners.map((c) => c.move))];
  return won.length === 1 ? won[0] : null;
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

/** An entry's reading on its first frame: { moveId, moveLabel } (entryMoveOf, entryLabelOf). */
export function entryReadOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) {
  const moveId = entryMoveOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
  return { moveId, moveLabel: entryLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, moveId) };
}
/**
 * Whether two labels say the same thing on the page: the same kind, and for an item the same item kind. A powershield's
 * reflection is one word whatever was reflected: a reflected PK Fire's bolt (66) and the pillar it makes (67) read as
 * one entry (main walk 1752 f5153-f5154; the second review, its #4).
 */
export function sameMoveLabel(a, b) {
  return (a?.kind ?? null) === (b?.kind ?? null) && (a?.kind !== "item" || a.itemType === b?.itemType);
}
/**
 * A hit that would join an entry with no label and no thrown body behind it, read again (22 Nov 2026, join-reread): its
 * reading where that names another move or label than the entry's, else null (it joins). An entry gathers every hit
 * its attacker lands while his tracked slot stays in one state, and a projectile, a thrown body or the other climber
 * lands apart from that state: a census of every hit an entry took in after its first (.cache/debug/grade/census4.mjs,
 * net4.mjs), over all 5,620 doubles games with a record, found 115,159, of which 276 the hit's own reading and the
 * record both name as another move than the entry's -- a Falco's laser landing as he winds up a forward smash, which
 * then joins it; a Samus's bomb and her back aerial; a Ness's PK Fire pillar inside his up smash; a Peach's turnip; Nana's
 * Ice Shot inside Popo's down throw (five read off their frames, each split right, by the workflow joined-hits-read, a
 * reader and a refuter each; .cache/debug/grade/jread/). Four the reading alone names otherwise, the record agreeing
 * with the entry; read, the reading there is the attacker's field as it stands, which says nothing of this landing
 * (CLAUDE.md, "lastAttackLanded moves on a landing, but not on every one"): a Fox's up-throw shots, made and landed in a
 * frame and pushing nothing, read as the back aerial his field kept from another fighter 66 frames before (the second
 * set's walk 0, f887-f891); and a Blizzard puff Nana made on the frame she was hit, which the table books as move 1
 * (madeByNana reading the frame, not the one before), read as Popo's field, 0 (sidecar walk 2948 f5406). So a reading
 * that is only that standing field -- no label, no booking, neither climber's field turning on k, the move his field
 * -- leaves the hit to join: Popo's, the field landingMoveOf's last step reads, either climber's turning on k telling it
 * heard this landing. Doubles only, where the entry reads the landing; SDS_NO_JOIN_REREAD=1 turns it off. With it on, a
 * thrown body's entry whose marker is off (SDS_NO_BODY_ENTRY_SPLIT=1 or SDS_NO_LANDING_THROWN_BODY=1) is re-read here
 * instead, so those switches alone no longer give back the joins before 22 Nov (the review of the build, workflow
 * join-reread-review). OUTSTANDING.md 7a, "Every joined hit read again — built".
 */
export function joinReadOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, entry) {
  if (playerIndices.length <= 2 || process.env.SDS_NO_JOIN_REREAD === "1" || process.env.SDS_NO_PUNISH_MOVE_BOOKED === "1") return null;
  const read = entryReadOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
  if (read.moveId === entry.moveId && sameMoveLabel(read.moveLabel, entry.moveLabel)) return null;
  if (!read.moveLabel && standingFieldOnly(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, read.moveId)) return null;
  return read;
}
function standingFieldOnly(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, moveId) {
  if (bookedMove(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) !== null) return false;
  let standsAt = false;
  for (const group of ["players", "followers"]) {
    const now = frames[k]?.[group]?.[attackerIndex]?.post, was = frames[k - 1]?.[group]?.[attackerIndex]?.post;
    if (!now || !was) continue;
    if (now.lastAttackLanded !== was.lastAttackLanded) return false;
    if (group === "players" && now.lastAttackLanded === moveId) standsAt = true;
  }
  return standsAt;
}
/**
 * Whether an entry opened on frame k, reading `moveId`, was named by a thrown body's landing (thrownBodyThrow) -- the
 * one step that names a move over the attacker's own state -- so that the hits joining it are read again, as a labelled
 * entry's are (22 Nov 2026, body-entry-split). An entry gathers every hit its attacker lands while his tracked slot stays
 * in one state, and a thrown body lands beside whatever that slot stands in: sidecar walk 3149 f5877, the body's 6 under
 * an up throw (55) as the thrower stood in his up aerial (68), whose 5.00 at f5882 and 11.83 at f5887 read "up throw,
 * 22.83" (read by the workflow read-three-entries, its reader and two skeptics, .cache/debug/grade/read/); and sidecar
 * walk 2966 f5322, a Popo's down throw's body (56, 6) with Nana's forward smash (10) joining it at f5324 as Popo stood in
 * the throw. The re-read names the joining hit by landingMoveOf's own steps; where they fall to a field still standing
 * at the throw (3149's stood at 55 throughout), the hit joins as before. Doubles only, where the entry reads the
 * landing, and off with the thrown-body reading (SDS_NO_LANDING_THROWN_BODY=1); SDS_NO_BODY_ENTRY_SPLIT=1 turns it off.
 * OUTSTANDING.md 7a, "The stats side graded by the owner's rulings, and a thrown body's entry split — built".
 */
export function entryNamedByBody(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, moveId) {
  if (playerIndices.length <= 2 || process.env.SDS_NO_BODY_ENTRY_SPLIT === "1" || process.env.SDS_NO_PUNISH_MOVE_BOOKED === "1" || !thrownBodyLabel()) return false;
  if (moveId == null || moveId < 53 || moveId > 60) return false;
  return thrownBodyThrow(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex) === moveId;
}
// The label of a punish's or a combo's move entry that names no move (19 Nov 2026, the owner's word; landingLabelOf,
// above): what hit, as a KO's label says it -- a grab release, a powershield's reflection, an item by its kind -- or
// null *(and since 22 Nov 2026, at the owner's word, a Kong Karry breakout's cargo-side 10 as { kind: "dk-carry-mash-out" }, a Luigi's taunt and a Ness's lingering slot as { kind: "taunt" } and { kind: "yoyo-glitch" }, an aerial grapple or hookshot as its article: blankLabelOf)*. Asked only in doubles, only where the entry's move is none, and not under SDS_NO_PUNISH_MOVE_BOOKED=1, where the
// entry reads the raw field. SDS_NO_PUNISH_LABELS=1 turns it off.
export function entryLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex, moveId) {
  if (playerIndices.length <= 2 || process.env.SDS_NO_PUNISH_MOVE_BOOKED === "1" || process.env.SDS_NO_PUNISH_LABELS === "1") return null;
  if (moveId != null && moveId !== NO_MOVE) return null;
  return landingLabelOf(frames, k, victimIndex, attackerIndex, playerIndices, characterByIndex);
}
