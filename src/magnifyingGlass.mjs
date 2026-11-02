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

import { isDamaged, isGrabbed, isCommandGrabbed } from "@slippi/slippi-js";
import { isOffscreen } from "./replayFlags.mjs";
import { characters } from "@slippi/slippi-js";
import { getSubactionIndex } from "./framedata.mjs";
import selfDamageData from "./data/self-damage.json" with { type: "json" };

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

// The glass in the game's own code, and the game's own word for where a fighter is.
//
// fighter.c's Fighter_procAnim keeps a counter, dmg.x1910, of the frames a player is shown
// in the glass (ifMagnify_802FC998, the bubble's state, which needs ftLib_IsOffscreen --
// x221F_b0) and zeroes it whenever they are not; when it reaches ftCommonData->x7AC it
// charges x7B4 through Fighter_TakeDamage_8006CC7C, outside any hit, and starts again --
// only while the percent is under x7B0, and never for a sub-fighter. Off the disc
// (scripts/read-ftcommondata.mjs): 60 frames, 1 point, 150 percent.
//
// x221F_b0 is in the replay: it is the top bit of the post-frame's fifth flag byte, which
// slippi-js does not read and src/replayFlags.mjs does (post.stateFlags). Where a replay
// carries it, a point with no hitlag on a fighter the game has marked offscreen -- on the
// frame or the one before, since the bubble that drives the counter is updated apart from
// the bit -- and under 150 is the glass, whatever state they are in. That is the case the
// tests below give up on by design: a fighter still tumbling from the hit that sent them
// off the screen. Over the scoreable replays (scripts/probe-glass-flag.mjs), of 7,804 points
// with no fresh freeze, the bit and the tests below agree on 7,131, and the attack-instance
// record never moves on the ones only the bit finds.
//
// Nor on a fighter whose freeze has just run out. A phantom hit's damage lands exactly then
// (resolveViaPhantomHit, src/resolveAttacker.mjs): logged when the hit froze them, applied a
// freeze later, with no hitlag of its own -- and a phantom of one point on an offscreen
// fighter has the glass's shape. The first measurement of this rule took three of those, one
// of them a right answer of the phantom rule's; asking that the fighter was not frozen the
// frame before either leaves them to it. The glass has no freeze behind it.
//
// It only ever adds a tick: where the bit is off, or the replay too old to carry it, the
// tests below decide exactly as before. The 314 points they call the glass with the bit off
// are left to them, and look like the glass too: 228 are within 10 frames of the bit, and of
// the other 86, 83 come 10 to 39 frames after an offscreen spell ended and cluster 50-69 and
// 110-129 frames after it began -- the glass's 60-frame charge, still running after the bit
// went off. Not lasers: no Fox or Falco laser was within 40 units of any of the 86.
const GLASS_STOPS_AT_PERCENT = 150;

// The glass ticks on a frozen fighter too. Fighter_procAnim (fighter.c, read at 3a2a8c0 on 2 Oct
// 2026) keeps the glass counter ahead of its `if (!fp->x2219_b5)` -- the in-hitlag bit, which
// Fighter_8006D10C clears as hitlag ends -- so the count runs, and charges its point, while the
// fighter is frozen; only the animation step and the timers after it wait for the freeze. So
// one point on a fighter whose freeze was running and still is (n -> n-1, n-1 > 0) is the glass
// as much as one on a fighter not frozen at all. What stays excluded is the freeze running out
// on the frame (1 -> 0), the phantom hit's shape, which the first version of the rule took.
//
// Measured before it was built (scripts/probe-glass-hitlag.mjs, every scoreable replay): 29
// such points on a fighter the bit marks offscreen, under 150, in nobody's hands -- the
// attack-instance record moved on none of them, as it does on every hit. The chain left 23
// open and answered 6 against an attacker the record had only carried over. A later hit of a
// multi-hit move keeps its instance, and a fresh 1-point hit freezes 3 (4 electric), so 4 -> 3
// and 5 -> 4 can hide one: on none of the 29 did anybody within 40 units freeze fresh unhurt,
// as an attacker landing does, and the one item within 30, a Sheik needle, cannot deal 1.00.
//
// Then over the whole collection (.cache/full-gh against .cache/full-tws): 15 labelled hits
// and 8 flinchless leave the scored populations as glass ticks, every error unchanged, open
// hits 123 -> 113 labelled and 34 -> 26 flinchless; right answers 197,381 -> 197,376, the five
// being credits for a point nobody dealt. Replays 1-600: two more points the glass, two fewer
// open, nothing else changed. SDS_NO_GLASS_HITLAG=1 turns it off.
function frozenAndCountingOn(post, before) {
  if (process.env.SDS_NO_GLASS_HITLAG === "1") return false;
  if (!post || !before || Math.abs((post.percent ?? 0) - (before.percent ?? 0) - TICK_DAMAGE) > EPSILON) return false;
  const was = before.hitlagRemaining ?? 0;
  return was > 0 && post.hitlagRemaining === was - 1 && post.hitlagRemaining > 0;
}

// SDS_NO_GLASS_FLAG=1 turns the bit off, leaving the tests below as they were.
function offscreenByTheGame(post, before) {
  if (process.env.SDS_NO_GLASS_FLAG === "1") return false;
  return isOffscreen(post?.stateFlags) || isOffscreen(before?.stateFlags);
}

// The glass's own count first. A point alone on a frame the count charges (attachGlassCharges,
// below) is the glass, whatever the fighter is doing: frozen, held, in hitstun, on camera, beside
// another fighter. The tests after it read the point's shape and where the fighter is, and refuse
// all of those by design; the count knows the stage's camera bounds, which they do not, and the
// fighters they miss are nearly all just below the bottom bound, recovering or tumbling with the
// camera still on them and the bit off.
//
// Measured before it was built (scripts/probe-glass-rule.mjs, every replay): the count and the
// tests agree on 29,983 points; the count alone calls 75 the glass, and on the 20 of them the
// attack-instance record can judge it never moved for one -- the one that moved, moved the frame
// before, for the hit that froze the fighter. The tests stay: they alone call 97 points the glass,
// most of them charges the count puts a few frames off and points in six tournament replays, and
// the record never moved for any of the 59 it can judge.
//
// Then measured as an experiment, every answer of both arms compared (SDS_ANSWERS and
// scripts/diff-answers.mjs; .cache/full-gl against .cache/full-gcd): no error changes anywhere.
// Labelled 197,399 / 39, 96 open -> 197,397 / 39, 89 open and flinchless 3,470 / 1, 24 open ->
// 3,470 / 1, 14 open, broken unchanged: 19 hits leave the scored populations as the glass, 17 of
// them open and 2 "right" -- credits for a point nobody dealt, scored against a record carried
// over from an earlier hit. Replays 1-600, 92,226 / 23, 64 open -> 61 open, and the older replays
// past 600, against lastHitBy, 523,019 / 149, 382 open -> 523,017 / 149, 358 open, the resolver
// answering these frames the glass. Every one of the 48 answers that changed or left is one of the
// probe's points. SDS_NO_GLASS_COUNT=1 turns it off.
// *Superseded in part (1 Nov 2026):* "the record never moved for any of the 59 it can judge" read the record on the
// point's frame and the one before only; on 20250416T202113 f8493 and 20250420T223734 f9871, two of the 59, it turned
// three frames earlier, as the tip whose half the point is froze the fighter -- 24 of the 97 points the tests alone
// called the glass are tips' halves landing as a freeze runs out (.cache/debug/glass-result/rules.json; the verifier's
// R9 and C12 in verdict.txt), which the third test's freeze guard below gives to their tippers.
function chargedAlone(post, before) {
  return !!post?.glassCharge && !!before && Math.abs((post.percent ?? 0) - (before.percent ?? 0) - TICK_DAMAGE) <= EPSILON && process.env.SDS_NO_GLASS_COUNT !== "1";
}

/**
 * Did this frame's point of damage come from the magnifying glass?
 *
 * @param {object} post this frame's post-frame for the player
 * @param {object} before the previous frame's, or undefined
 */
export function isMagnifyingGlassTick(post, before, context = null) {
  if (chargedAlone(post, before)) return true;
  if (
    (isTickDamage(post, before) ? !((before.hitlagRemaining ?? 0) > 0) : frozenAndCountingOn(post, before)) &&
    !inSomebodysHands(post.actionStateId) &&
    offscreenByTheGame(post, before) &&
    (before.percent ?? 0) < GLASS_STOPS_AT_PERCENT
  )
    return true;
  if (!isTickShape(post, before)) return false;
  // Not a freeze running out (SDS_NO_GLASS_SHAPE_FREEZE_OUT=1 turns it off), as the offscreen test above
  // already refuses it: a 1.00 landing as the frame before's freeze runs out is a tip's half, never the glass's point.
  // A tip holds its half back and lands it as the victim's freeze ends (Fighter_procCollResolve's x189C countdown ->
  // ftColl_8007BE3C, ft/fighter.c and ft/ftcoll.c at doldecomp 598987c), while the glass charges in Fighter_procAnim
  // through Fighter_TakeDamage_8006CC7C, which makes no freeze and goes through no collision; a point and a half on
  // one frame would show 2.00 or more. Read by the investigation of 1 Nov 2026 and its verifier
  // (.cache/debug/glass-result/: decomp.json, census.json, rules.json, verdict.txt; scratch in
  // .cache/debug/glass-decomp, -census, -rules and -verify): over all 5,659 doubles games of both collections this
  // test took 26 points, 25 of them a 1.00 landing as a freeze begun without damage ran out -- the census of f8818's
  // side finding -- every one a tip's half by the source and by the record: on 24 the fighter was inside the stage's
  // camera bounds from the frame before the freeze to the landing, the count at 0; on 20220630T003326 f10665 the count
  // had charged two frames earlier, the frozen Sheik's 1.00 at f10663 (the first test's), and the 1.00 at f10665 was a
  // Falco laser's tip's half; lastHitBy turned on the freeze's first frame to the tipping player on 24 of 24, the
  // record did on the 3 recorded ones (20250416T202113 f8493, 20261007T184649 f4847, 20250420T223734 f9871), the
  // tipper's lastAttackLanded turned as the half landed on 15 of the 24, and 21 of the 25 carry a record write the
  // glass's path never makes (the verifier's D14). The count itself runs while the fighter is frozen -- it sits ahead
  // of Fighter_procAnim's frozen-bit gate (x2219_b5) -- so the count's own points at a freeze running out, 33 over the
  // collections, are the first test's and untouched here (the verifier's R15). Re-asked in scratch with this guard and
  // the next on, on a fresh copy of each game, blinded as each harness blinds: all 25 go to the player lastHitBy named
  // on the freeze's first frame, the record's on the 3 recorded, lastHitBy's at the landing on the 15 labelled
  // (verdict.txt, R12; .cache/debug/glass-verify/summary.txt).
  // Measured with the guard below over every scored set (arm b6, 1 Nov 2026, as SDS_EXPERIMENTS=glass-shape-freeze-out,
  // glass-shape-percent: .cache/full-b6, .cache/full-new-b6 and .cache/precision-*-b6.txt against arm b5, every answer
  // compared with scripts/diff-answers.mjs, the -offgate pairs too): the 25 and nothing else moved, every one off the
  // glass to the tipping player -- the 19 with a truth all right, scored for the first time: 3 recorded flinchless hits
  // (20250416T202113 f8493, 20250420T223734 f9871, 20261007T184649 f4847), 15 labelled-flinchless off the older replays'
  // gate and 20220621T201431 f2160 on it -- and 6 broken-flinchless answered; flinchless 3,483 -> 3,485 / 0 over the
  // main collection, 748 -> 749 / 0 over the second set, none wrong or open either; the older replays' labelled
  // flinchless 4,568 -> 4,583 / 0, 1 open, and the glass's points off their gate 19,310 -> 19,289
  // (.cache/debug/b6/totals.txt). Made the default.
  if (process.env.SDS_NO_GLASS_SHAPE_FREEZE_OUT !== "1" && (before.hitlagRemaining ?? 0) > 0) return false;
  // Nor at 150% or more (SDS_NO_GLASS_SHAPE_PERCENT=1 turns it off): the game counts and charges only under
  // ftCommonData x7B0, 150 off the disc (ft/fighter.c at 598987c, the dmg.x1910 block), as the count and the offscreen
  // test above already hold; this test alone had no such gate, and took one point past it, f9871 at 176.90%, which the
  // freeze guard above takes too -- so alone it releases that point only, by the verifier's count (verdict.txt, the
  // census of the third test's 26 points), and measured with the guard above in arm b6. Made the default.
  if (process.env.SDS_NO_GLASS_SHAPE_PERCENT !== "1" && (before.percent ?? 0) >= GLASS_STOPS_AT_PERCENT) return false;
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

// How close a fighter has to be before their presence is a reason to doubt that
// the glass did this.
//
// It began at 30, matching MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs --
// how far a hitbox has any business reaching -- and that is the right idea for
// the question "could a move have reached them". It is not quite the question
// here. The candidate already has exactly one point of damage and no hitlag at
// all, and a hitbox that connects always gives its victim hitlag
// (ftCommon_CalcHitlag), so the absence of it is the real evidence and this
// distance is a second opinion.
//
// Re-measured over every scoreable replay, which is what the previous note here
// asked for, and the answer moved twice over.
//
// First, what a real one of these actually is. Of the 413 candidates the
// distance test decides, the rules answer 115 correctly, and they are not a
// scattering of odd cases: 106 of them are a throw and 7 are a phantom hit. A
// throw's release deals its damage without freezing anybody -- which is why
// these have no hitlag and land here at all -- and a thrower is holding their
// victim, so the two are touching. The nearest fighter on those 115 sits at a
// median of 0.92 units, a 90th percentile of 1.98, and a maximum of 19.17.
// Nothing real has ever been found past 19.17, and the 20-to-22 band is empty
// of them. So 20 is not a tuned number; it is the first round figure clear of
// every real hit in 5,362 replays, and it recovers 7 more ticks that a bystander
// standing 20.3 to 22.0 units away was blocking, every one of them a player
// recovering below the stage.
// *Weakened since (1 Nov 2026):* four tips' halves this test took by "nothing
// within 20" -- real hits by the source, the tipper's 1.00 landing as a freeze ran
// out (20230116T023030 f3237 at 20.02, 20230109T224106 f5467 at 20.46,
// 20220422T225238 f5174 at 20.63, 20220609T163758 f537 at 20.7, the nearest other
// fighter on the landing frame; .cache/debug/glass-verify/summary.txt) -- had real
// hitters in the 20-to-22 band, all four standing at y 0 to 14.2, so none was one
// of the 7 below the stage. They were the glass's when the band was swept, so
// they were not among the 115; the third test's freeze guard above refuses them
// now, ahead of this distance, and the band was not swept again. And the item
// test's ground below -- "a candidate with no hitlag cannot be one" -- holds for a
// full hit, not a tip's half, which lands with no hitlag of its own: 13 of those
// 25 fit an item's tip (OUTSTANDING.md 8h, "The glass's shape test refuses a tip's
// half, and 150%").
//
// Second, the item test had to go, and the sweep only found it because the two
// distances were finally moved separately instead of as one constant. An item
// near the victim never once guarded a real hit: of the 115, six had no item on
// screen at all and the rest were mid-throw with items incidentally nearby, all
// correctly answered by the throw. What the item test did do was block 12 plain
// glass ticks, each a player 36 to 130 units from the nearest fighter, below the
// stage, with a stray laser or bomb drifting past -- including the one at 130.4
// units that OUTSTANDING.md had written up as unexplained. A projectile that
// connects freezes its victim like anything else, so a candidate with no hitlag
// cannot be one, and asking where the items were was testing something the tick
// shape had already ruled out.
//
// Netted from one instrumented full-corpus pass (glassTickDiagnostics records
// the decision's intermediate state; scripts/sweep-glass-reach.mjs scores any
// radius or pair offline, so this is a real sweep rather than one point):
//
//   fighter/item   glass   newly explained   real hits lost
//     22 / 22        263          0                0        <- committed before
//     22 /  0        275         11                0
//     21 /  0        278         14                0
//     20 /  0        283         18                0        <- taken
//     18 / 18        277         11                2
//      0 /  0        413         31              115
//
// 20/0 is the best pair that costs nothing, out of the whole grid. Below 20 on
// the fighter side the losses start immediately, which is the 19.17 above.
const FIGHTER_REACH = 20;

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
      if (Math.hypot(other.positionX - victim.positionX, other.positionY - victim.positionY) <= FIGHTER_REACH) return false;
    }
  }
  // It needs another fighter in the frame to be evidence at all. With nobody to
  // be far from, "nothing within 20" is vacuous -- and it is exactly the shape
  // of the fixture in test/stats.test.mjs that must keep being refused.
  return others > 0;
}

/**
 * The same decision, taken apart, for measuring the radii rather than using them.
 *
 * This is how FIGHTER_REACH above was set and how the item test was removed, and
 * it stays so the next sample can redo the work instead of trusting the note.
 * Re-running a radius properly means one full-corpus pass per candidate value,
 * a quarter of an hour each -- unless the pass records the intermediate state
 * instead of the verdict, which is what this is for. nearItem is still recorded
 * although nothing reads it any more, so the item axis can be re-tested rather
 * than having to be re-instrumented. The distance test only decides a candidate that has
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

/** The committed radii, so a sweep can say what it is comparing against. */
export const GLASS_REACH = FIGHTER_REACH;
export const GLASS_ITEM_REACH = null; // no item test: see FIGHTER_REACH above.

/**
 * What the magnifying glass took off everybody over a game. In doubles, with the stats taking damage nobody dealt off a
 * hit's figure (dealtMoveDamage), its points charged on the frame a hit landed too, which no move's figure carries
 * then: `withHits` of the `ticks`.
 *
 * @returns {{ ticks: number, damage: number, byPlayer: Record<number, number>, withHits: number }}
 */
export function countMagnifyingGlass(frames, frameKeys, settings) {
  const byPlayer = {};
  let ticks = 0;
  let withHits = 0;
  const besideHits = settings.players.length > 2 && dealtMoveDamage();
  for (const player of settings.players) {
    const index = player.playerIndex;
    byPlayer[index] = 0;
    for (const frameNumber of frameKeys) {
      const post = frames[frameNumber]?.players?.[index]?.post;
      const before = frames[frameNumber - 1]?.players?.[index]?.post;
      if (isMagnifyingGlassTick(post, before, { frames, frameNumber, playerIndex: index })) {
        ticks++;
        byPlayer[index] += TICK_DAMAGE;
      } else if (besideHits && post?.glassCharge && before && glassChargeOn() && post.percent - before.percent > TICK_DAMAGE + EPSILON) {
        // The point hitDamage takes off the frame's hit.
        ticks++;
        withHits++;
        byPlayer[index] += TICK_DAMAGE;
      }
    }
  }
  return { ticks, damage: ticks * TICK_DAMAGE, byPlayer, withHits };
}

// Damage nobody dealt taken off a hit's figure in the stats as well, where the resolver and the stale queue already
// read the hit without it (hitDamage): the glass's point, a fighter's own move's damage and a Kong Karry breakout's
// 10, landing on the frame a hit lands. Each goes through Fighter_TakeDamage_8006CC7C (ft/fighter.c at doldecomp
// 598987c), whose only stat call is pl_8003EC9C, the victim's own damage taken (xC60) and highest percent (xC64);
// an attacker's damage given, xC78 by victim, is added only by pl_8003EB30, with the hit's own damage, from
// ftColl_8007891C and ftColl_80078998 (ft/ftcoll.c), which a hit's push calls and the breakout's ftColl_80078710,
// ftColl_80079C70 and ftCo_8009C744 do not (pl/plbonuslib.c, ft/kinds/ftCommon/ftCo_Shouldered.c; read 1 Nov 2026).
// So the game's own figure for the hitter is the hit's part. Doubles only: singles keeps upstream's figure, the
// frame's whole rise, which the regression comparisons hold it to.
// Measured as SDS_EXPERIMENTS=dealt-move-damage (1 Nov 2026, .cache/debug/b5-dealt/): over every doubles game of both
// collections, 5,659, it reaches 22 frames -- 21 glass points beside a hit and 20221228T181957 f10383's breakout --
// every hit answered `raw` (probe.mjs, frames.json); the stats of those 21 games run off and on (verify.mjs):
// totalDamage -20.00, one point off each of the 20 players a point was credited to on the other team, nothing else
// moved, no move list changed its length; and scripts/check-damage-totals.mjs, its record side taking the hit's part
// too, over every recorded doubles game, 1,500: 4,902 of 6,000 player totals within 0.5 of the game's record with HEAD's
// check and the reading off, 5,928 of 6,000 with the new check and the reading on (full-check.sh, full/). Made the
// default; SDS_NO_DEALT_MOVE_DAMAGE=1 turns it off.
export function dealtMoveDamage() {
  return process.env.SDS_NO_DEALT_MOVE_DAMAGE !== "1";
}

// The glass's own count, run from the replay: the frames it charges its point on.
//
// Fighter_procAnim (fighter.c) counts dmg.x1910 up on every frame a fighter is shown in the
// glass and zeroes it on any frame they are not; at ftCommonData->x7AC, 60, it charges x7B4, a
// point, through Fighter_TakeDamage_8006CC7C, ahead of the frame's collisions -- so a hit landing
// on the same frame adds its damage to the point, and the percent shows the two together
// (OUTSTANDING.md 2e's 3.43: a Falco laser at 0.81, and the glass). Only under x7B0, 150 percent
// -- at or over it the count neither runs nor resets -- and never for a sub-fighter; a death
// zeroes it, as the respawn does (Fighter_UnkInitReset_80067C98).
//
// "Shown in the glass" is not the offscreen bit the tests above read. The count runs while the
// fighter's position, read on the frame before, is beyond the stage's camera bounds: over the
// whole collection 30,078 of the 30,156 charges predicted that way land, and 29,983 of the
// 30,080 points isMagnifyingGlassTick takes fall on one (scripts/probe-glass-counter.mjs). The
// bounds are the disc's (scripts/read-stage-bounds.mjs: Ground_801C39C0's markers, scaled by the
// stage's GroundParam +0). The decomp has the test, Camera_80029124, but nothing has yet been
// found wiring it to the glass, so this is a measured law (OUTSTANDING.md 8h, "The glass's
// count, read").
//
// Left, right, top, bottom. Pokemon Stadium has no markers and takes the game's dummy range.
const STAGE_CAMERA_BOUNDS = new Map(
  [
    [2, [-123.75, 123.75, 112.5, -84.75]], // Fountain of Dreams
    [3, [-170, 170, 120, -60]], // Pokemon Stadium
    [8, [-126, 125.3, 118.3, -49.7]], // Yoshi's Story
    [28, [-165, 165, 190, -81]], // Dream Land N64
    [31, [-160, 160, 136, -47.2]], // Battlefield
    [32, [-170, 170, 114, -80]], // Final Destination
  ].map(([id, bounds]) => [id, bounds.map(Math.fround)]),
);
const GLASS_CHARGES_EVERY = 60; // ftCommonData x7AC
const LAST_DEATH_STATE = 10; // DeadDown through DeadUpFallHitCameraIce

/**
 * Marks each frame the glass charges a player its point, as post.glassCharge on the players'
 * posts; a sub-fighter is never charged. Clears any mark it finds first, so a frame cache entry
 * written with older marks is read with the current ones. Nothing is marked on a stage whose
 * bounds have not been read.
 */
export function attachGlassCharges(frames, stageId) {
  if (!frames) return frames;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  const ports = new Set();
  for (const k of keys) {
    for (const i of Object.keys(frames[k]?.players ?? {})) {
      ports.add(i);
      if (frames[k].players[i]?.post) delete frames[k].players[i].post.glassCharge;
    }
  }
  const bounds = STAGE_CAMERA_BOUNDS.get(stageId);
  if (!bounds) return frames;
  const [left, right, top, bottom] = bounds;
  for (const p of ports) {
    let count = 0;
    for (const k of keys) {
      const was = frames[k - 1]?.players?.[p]?.post;
      const now = frames[k]?.players?.[p]?.post;
      if (!was || !now || was.actionStateId <= LAST_DEATH_STATE) {
        count = 0;
        continue;
      }
      if (!(was.percent < GLASS_STOPS_AT_PERCENT)) continue;
      const beyond = was.positionX < left || was.positionX > right || was.positionY > top || was.positionY < bottom;
      count = beyond ? count + 1 : 0;
      if (count >= GLASS_CHARGES_EVERY) {
        now.glassCharge = true;
        count = 0;
      }
    }
  }
  return frames;
}

// The point taken off a frame's damage wherever src/resolveAttacker.mjs and the stale queue
// (src/staleMoves.mjs) read that damage as a hit's: 27 reads of a frame's damage and 29 of
// whether a fighter was hurt in the resolver, and the stale queue's four.
//
// Measured before it became the default, as SDS_EXPERIMENTS=glass-charge against the code without
// it, every answer of both arms compared (SDS_ANSWERS and scripts/diff-answers.mjs, 844,529 hits
// in all): the whole collection unchanged at labelled 197,399 / 39, 96 open, broken 7,171 / 0,
// flinchless 3,470 / 1, 24 open (.cache/full-gc against .cache/full-pdd); replays 1-600 unchanged
// at 92,226 / 23, 64 open; the older replays past 600, against lastHitBy, 523,017 / 150, 383
// open -> 523,019 / 149, 382 open. Of the 133 answers it changes, every one is explained: 18 on a
// frame the glass charges the victim -- the 3.43 and a 3.73 open before among them, now exact
// damage -- and 115 after a push the stale queue no longer makes. On a frame where the victim took
// the glass's point alone, it fell back to their lastHitBy and pushed that player's move when a
// projectile of theirs sat beside the victim (20 such pushes behind the changes) or they froze
// landing on somebody else (18); each attacker's later hits then failed exact damage by a slot of
// staleness, and move timing and the rest answered them. SDS_NO_GLASS_CHARGE=1 turns it off.
function glassChargeOn() {
  return process.env.SDS_NO_GLASS_CHARGE !== "1";
}

/**
 * What a frame's hits dealt a fighter: the rise in their percent, less the glass's point on a
 * frame the glass charges (attachGlassCharges) -- 0 where the point was all of it. Where the
 * percent rose by less than a point, no point landed, and the rise is returned as it is.
 */
export function hitDamage(now, was) {
  let rise = now.percent - was.percent;
  // A fighter's own move's damage to them (attachSelfDamage) is no hit either.
  if (now.selfDamage && selfDamageOn() && rise > now.selfDamage - EPSILON) {
    rise -= now.selfDamage;
    if (Math.abs(rise) < EPSILON) return 0;
  }
  // Nor is a Donkey Kong's 10 as the fighter he carries mashes free (attachCargoBreakouts).
  if (now.cargoBreakout && cargoBreakoutOn() && rise > now.cargoBreakout - EPSILON) {
    rise -= now.cargoBreakout;
    if (Math.abs(rise) < EPSILON) return 0;
  }
  if (!now.glassCharge || !glassChargeOn() || !(rise > TICK_DAMAGE - EPSILON)) return rise;
  const left = rise - TICK_DAMAGE;
  return Math.abs(left) < EPSILON ? 0 : left;
}

// Damage a fighter's own move deals them, with no hit. A subaction script command (id 51, ftAction_80072BF4 in
// ft/ftaction.c at 79b13a3) calls Fighter_TakeDamage_8006CC7C on the fighter running it: no hit is registered, no
// hitlag, and the record keeps whatever it last held. Read off the disc for every fighter
// (scripts/read-self-damage.mjs, src/data/self-damage.json): Mr. Game & Watch's Judge 1, 12 on its frame 16; Roy's
// neutral special's end, 10 on frame 9; Pichu's forward smash, two aerials and a landing, pummel, forward throw and
// every special, 1 to 3; Kirby's copies of two of those. The harness scored a Game & Watch's Judge 1 as a hit by
// whoever the stale record named (20260804T190336 f3036, 20250416T210916 f807: 12.00, no freeze, no state change,
// the record unmoved). attachSelfDamage marks the frame the command runs -- the fighter's animation counter
// reaching its frame in the state that plays the subaction -- and hitDamage takes the amount off, as it takes the
// glass's point; isSelfDamage tells the resolver ("self-damage", the fighter's own), the flinchless hits and the
// harness that a frame whose whole damage was it is no hit. Checked first over every replay
// (scripts/probe-self-damage.mjs): 4 frames marked, the percent rising by exactly the self-damage on all 4 -- the
// two Judge 1s and a Roy's neutral special twice.
//
// Measured over the whole collection (SDS_EXPERIMENTS=self-damage, 20 Oct 2026, .cache/full-sd2 against the default
// at 3859072), every answer compared: flinchless 3,478 / 1, 6 open -> 3,478 / 1, 4 open, the two Judge 1s taken out
// of the scored population as no hit; every other answer anywhere the same. SDS_NO_SELF_DAMAGE=1 turns it off.
function selfDamageOn() {
  return process.env.SDS_NO_SELF_DAMAGE !== "1";
}

/** Whether the whole of a frame's damage was the fighter's own move's (attachSelfDamage): no hit at all. */
export function isSelfDamage(now, was) {
  if (!now?.selfDamage || !was || !selfDamageOn()) return false;
  return Math.abs(now.percent - was.percent - now.selfDamage) < EPSILON;
}

/** Marks each post on whose frame the fighter's own move damaged them (post.selfDamage, the amount). */
export function attachSelfDamage(frames, players) {
  if (!frames || !players?.length) return frames;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  for (const player of players) {
    const name = player.characterId == null ? null : characters.getCharacterInfo(player.characterId)?.name;
    const table = name ? selfDamageData.characters[name] : null;
    if (!table) continue;
    const port = player.playerIndex;
    for (const k of keys) {
      const now = frames[k]?.players?.[port]?.post;
      if (!now) continue;
      delete now.selfDamage;
      const subaction = getSubactionIndex(name, now.actionStateId);
      const entries = subaction == null ? null : table[subaction];
      if (!entries) continue;
      const was = frames[k - 1]?.players?.[port]?.post;
      const counter = Math.floor(now.actionStateCounter ?? -1);
      // A state entered fresh starts its counter over; one entered mid-animation -- a Judge swapping between its
      // ground and air states, which keeps the frame (ftGw_SpecialS_GroundToAir) -- carries the count on, and the
      // command has run already.
      const fresh = !was || (was.actionStateId !== now.actionStateId && counter <= 1);
      const before = fresh ? -1 : Math.floor(was.actionStateCounter ?? -1);
      let amount = 0;
      for (const entry of entries) if (counter >= entry.frame && before < entry.frame) amount += entry.damage;
      if (amount) now.selfDamage = amount;
    }
  }
  return frames;
}

// Kong Karry's breakout: the 10 a Donkey Kong takes as the fighter on his shoulders mashes free, which no hit deals
// and nothing names an attacker for. The reading is off the decomp: the carried fighter's ftCo_Shouldered_Anim
// (ft/kinds/ftCommon/ftCo_Shouldered.c at doldecomp 598987c and 79b13a3) damages him with their own throw slot 1 as
// their grab timer runs out, PlDk.dat subaction 262's 10, never staled, and lets them go (ftCo_8009C744), and neither
// credit call writes his record (src/resolveAttacker.mjs, resolveViaCargoBreakout, has it in full, with what it was
// checked against). Reported as damage nobody dealt, as the glass's point is -- the user's call, 31 Oct 2026, over
// the Donkey Kong himself or the fighter who broke free -- so hitDamage takes it off, isCargoBreakout tells the
// resolver and the instance harness that a frame whose whole damage it was is no hit, and countCargoBreakouts gives
// computeDoublesStats its line. On by default since 1 Nov 2026 (build 4; resolveViaCargoBreakout has what arm b4
// measured): SDS_NO_CARGO_BREAKOUT=1 turns off every reading of the mark here (cargoBreakoutOn: hitDamage's, which
// every caller reads, the stale table's freeze and damage tests among them, isCargoBreakout's and the line's) and the
// resolver's rule with it; the mark is still made, and the stale table's no-push test reads it under its own switch
// (cargoBreakoutCarrier; SDS_NO_CARGO_BREAKOUT_PUSH=1).
//
// Marked off the frames, on the Donkey Kong's post: doubles only, as the resolver reads the glass; a Donkey Kong in
// 351-360 the frame before, who took 10 or more, whose lastAttackLanded stood; and exactly one fighter, a player or a
// Nana, in 266-270 the frame before within 30 of him, out of those states now, hurt with no fresh freeze, whose
// lastHitBy names him. The carry states are his ThrowFWait0 to ThrowFWait2 and their turns (351-360, ftdonkey.c's
// ftDk_MS_* at doldecomp 800752f); the other two figures are resolveAttacker's SHOULDERED_RANGE and
// CARGO_RELEASE_RADIUS, copied and kept in step by hand. Where he froze afresh, the freeze must be one hit's of what
// is left once the 10 is off and no hit's of the whole -- the 10 sets no freeze, and a hit's freeze is floor(d/3 + 3),
// times 1.5 electric, d the hit's whole damage (CLAUDE.md, "Two hits on one frame show in the freeze"). That takes
// in 20221228T181957 f10383, the one breakout a hit coincides with: 12.31, frozen 3 -- 2.31's freeze, where 12.31's
// is 7, a Fox's down aerial by the investigation's inference. And it keeps out a release by a hit of 10 or more on
// him, which goes through ftCo_800DCFD4 and so turns his lastAttackLanded too (ftColl_8007891C), where his last victim
// lets it: over the census of 157 Donkey Kong games it turned on 11 of 11 such releases, and stood on all 17 breakouts
// (.cache/debug/inv4-cargo-breakout-verify/scan.txt). A replay without the hitlag field marks nothing: both freeze
// tests need it.
const CARGO_BREAKOUT_DAMAGE = 10;
const CARGO_CARRYING = [351, 360];
const CARGO_SHOULDERED = [266, 270];
const CARGO_RELEASE_RADIUS = 30;
const ELECTRIC_HITLAG = 1.5;

function cargoBreakoutOn() {
  return process.env.SDS_NO_CARGO_BREAKOUT !== "1";
}

const within = (state, [lo, hi]) => state != null && state >= lo && state <= hi;
// No fresh freeze: none, or the frame before's counting down (resolveAttacker's noFreshHitlag).
const noFreshFreeze = (now, was) => now.hitlagRemaining != null && (now.hitlagRemaining === 0 || (was.hitlagRemaining != null && now.hitlagRemaining === was.hitlagRemaining - 1));
// The freezes one hit dealing `damage` gives, plain and electric, its whole number read both ways a staled hit can
// land (resolveAttacker's hitlagForWhole, uncrouched: a carrying Donkey Kong is not crouching), each cut to the 20 the
// game clamps every freeze to (resolveAttacker's HITLAG_CAP, ftCommonData x194 off PlCo.dat). Cut, a freeze of 20 that
// what the 10 leaves and the whole could both give is read as either, and the frame is not marked; uncut, the rest's
// plain 51-53 freezing 20 would be marked though a single hit of 61-63 freezes 20 too. No frame of either collection
// is either: the mark's 17 posts are the same with the cut and without (.cache/debug/b4-marker/on.txt, and
// on-capped.txt, 1 Nov 2026).
const HITLAG_CAP = 20;
function oneHitFreezes(damage) {
  const out = new Set();
  for (const whole of new Set([Math.trunc(damage), Math.trunc(damage + 0.011)])) {
    const base = Math.trunc(whole * Math.fround(1 / 3) + 3);
    out.add(Math.min(base, HITLAG_CAP));
    out.add(Math.min(Math.trunc(base * ELECTRIC_HITLAG), HITLAG_CAP));
  }
  return out;
}

/** Whether the whole of a frame's damage was a Kong Karry breakout's (attachCargoBreakouts): no hit at all. */
export function isCargoBreakout(now, was) {
  if (!now?.cargoBreakout || !was || !cargoBreakoutOn()) return false;
  return Math.abs(now.percent - was.percent - now.cargoBreakout) < EPSILON;
}

/** Marks each Donkey Kong's post on whose frame the fighter he carried mashed free (post.cargoBreakout, the 10). */
export function attachCargoBreakouts(frames, players) {
  if (!frames || !players?.length) return frames;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  const kongs = players.filter((p) => p.characterId != null && characters.getCharacterInfo(p.characterId)?.name === "Donkey Kong").map((p) => p.playerIndex);
  for (const k of keys) for (const port of kongs) if (frames[k]?.players?.[port]?.post) delete frames[k].players[port].post.cargoBreakout;
  if (players.length <= 2) return frames;
  for (const port of kongs) {
    for (const k of keys) {
      const now = frames[k]?.players?.[port]?.post;
      const was = frames[k - 1]?.players?.[port]?.post;
      if (!now || !was || !within(was.actionStateId, CARGO_CARRYING) || now.lastAttackLanded !== was.lastAttackLanded) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > CARGO_BREAKOUT_DAMAGE - EPSILON)) continue;
      if (!noFreshFreeze(now, was)) {
        const rest = dealt - CARGO_BREAKOUT_DAMAGE;
        if (!(rest > EPSILON) || !oneHitFreezes(rest).has(now.hitlagRemaining) || oneHitFreezes(dealt).has(now.hitlagRemaining)) continue;
      }
      let breakers = 0;
      for (const player of players) {
        for (const group of ["players", "followers"]) {
          if (group === "players" && player.playerIndex === port) continue;
          const is = frames[k]?.[group]?.[player.playerIndex]?.post;
          const then = frames[k - 1]?.[group]?.[player.playerIndex]?.post;
          if (!is || !then || !within(then.actionStateId, CARGO_SHOULDERED) || within(is.actionStateId, CARGO_SHOULDERED)) continue;
          if (Math.hypot(then.positionX - was.positionX, then.positionY - was.positionY) > CARGO_RELEASE_RADIUS) continue;
          if (noFreshFreeze(is, then) && hitDamage(is, then) > 0 && is.lastHitBy === port) breakers++;
        }
      }
      if (breakers === 1) now.cargoBreakout = CARGO_BREAKOUT_DAMAGE;
    }
  }
  return frames;
}

/**
 * The breakouts' 10s over a game, by the Donkey Kong who took them: damage nobody dealt, on its own line as the
 * glass's is. Nothing is counted with the reading switched off (SDS_NO_CARGO_BREAKOUT=1).
 *
 * @returns {{ count: number, damage: number, byPlayer: Record<number, number> }}
 */
export function countCargoBreakouts(frames, frameKeys, settings) {
  const byPlayer = {};
  let count = 0;
  if (!cargoBreakoutOn()) return { count, damage: 0, byPlayer };
  for (const player of settings.players) {
    const index = player.playerIndex;
    for (const frameNumber of frameKeys) {
      const amount = frames[frameNumber]?.players?.[index]?.post?.cargoBreakout;
      if (!amount) continue;
      count++;
      byPlayer[index] = (byPlayer[index] ?? 0) + amount;
    }
  }
  return { count, damage: count * CARGO_BREAKOUT_DAMAGE, byPlayer };
}
