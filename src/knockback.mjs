// Melee's knockback, closed form.
//
// Everything this project reads about a hit so far is a property of the ATTACKER:
// whether they froze (silent on one hit in six), how far away they stood, what
// their move could have dealt. The replay also records the victim's side of the
// result -- post.selfInducedSpeeds.attackX/attackY, the launch velocity the
// victim actually took -- and that is a function of the hitbox that launched
// them. Every parameter it needs is already on the disc: each of the 6,705
// hitboxes in src/data/framedata-disc.json carries knockbackGrowth,
// baseKnockback and weightSetKnockback beside its damage, and the victim's
// weight is a per-character constant.
//
// So a candidate's move predicts a launch speed, and the replay says what the
// launch speed was. That is a far finer signature than the angle alone: the
// angle clusters on a handful of values across the whole cast, while the
// magnitude moves with the hitbox's growth and base, the damage dealt and the
// victim's percent at that moment.
//
//   KB = (((((p/10 + p*d/20) * (200/(w+100)) * 1.4) + 18) * s/100) + b) * r
//
// p  the victim's percent AFTER the hit          d  the hitbox's FRESH damage
// w  the VICTIM's weight                         s  the hitbox's knockbackGrowth
// b  the hitbox's baseKnockback                  r  rate modifiers, 1 in normal play
//
// launch speed = KB * 0.03, and it decays by 0.051 a frame once the victim is
// moving. "Knockback" rev 2050816, "Weight" rev 2050613.
//
// d and p are not the pair you would guess, and scripts/probe-launch-speed.mjs
// settled which by measuring all three readings against the recorded vector over
// single-hitbox moves:
//
//   staled d, actual p    69.04% within 2%      50.54% of the staled hits
//   fresh  d, actual p    88.79%                87.64%
//   fresh  d, fresh  p    79.23%                72.01%
//
// So stale-move negation reduces the damage the victim TAKES while the knockback
// is computed from the hitbox's fresh figure, against the percent the victim
// actually ended up at. A Jigglypuff bair dealing a staled 9.36 at 159.03%
// predicts 4.898 from the 9.36 and 5.841 from the fresh 12; the replay recorded
// 5.819.
//
// Two more things the formula implies:
//
//  - Weight-set knockback replaces the percent-dependent part: p is fixed at 10
//    and d at the hitbox's weightSetKnockback, so the launch is the same at 0%
//    as at 100%.
//  - A hitbox with no growth and no base imparts no launch at all -- Fox's laser
//    is the case that matters, and a victim it hits keeps whatever motion an
//    earlier hit left them with. So a near-zero prediction means the recorded
//    vector belongs to some other hit and this channel is SILENT, not adverse:
//    the same distinction freezing's silence took a while to learn (see
//    scripts/probe-freeze-pairing.mjs).
import weightData from "./data/weights.json" with { type: "json" };
import landingLagData from "./data/landing-lag.json" with { type: "json" };
import stageFloorsData from "./data/stage-floors.json" with { type: "json" };
import { preFrameAt, flagByte } from "./replayFlags.mjs";
import { getSmashCharge, getMoveIasa } from "./framedata.mjs";

const WEIGHTS = weightData.weights;
const ALIASES = weightData.aliases ?? {};

/** The victim's weight, by the character name slippi-js reports. */
export function weightOf(characterName) {
  if (characterName == null) return null;
  const direct = WEIGHTS[characterName];
  if (direct != null) return direct;
  const aliased = ALIASES[characterName];
  return aliased != null ? (WEIGHTS[aliased] ?? null) : null;
}

/** Knockback units to launch speed in world units a frame. */
export const KNOCKBACK_TO_SPEED = 0.03;
/**
 * Below this the victim does not tumble. It is NOT a threshold on whether a
 * launch vector is written: predictions below it fit the recorded vector at
 * 89.15%, against 88.48% above it, so Melee applies the knockback either way and
 * only the tumbling animation is gated. Kept because tumbling is what decides
 * hitstun, and so what the conversion computers see.
 */
export const TUMBLE_THRESHOLD = 80;
/** How much of the launch speed is shed each frame the victim is in motion. */
export const LAUNCH_DECAY = 0.051;
/**
 * A crouching victim takes two thirds of the knockback -- crouch cancelling.
 * Measured: of the hits where the victim froze, 159 crouched ones fit the plain
 * formula at 17.61% against 93.01% for the rest, and 0.67 and 0.66 are the two
 * commonest measured/predicted ratios among all the misses. Applying it takes the
 * overall fit from 89.10% to 90.59%, and allowing one frame of decay on top takes
 * it to 91.21%.
 */
export const CROUCH_CANCEL = 2 / 3;
/**
 * The states crouch cancelling was measured over: Squat, SquatWait and SquatRv.
 * Deliberately not the same set as resolveAttacker's SQUAT_STATES, which is the
 * pair the hitlag SHORTENING applies to (ftcoll.c's x1A0) -- two different
 * mechanics that happen to both involve crouching, and conflating them would make
 * one of the two figures untraceable.
 *
 * SUPERSEDED (9 Oct 2026): the set was the one the multiplier was measured over, never
 * measured apart, and it is not the game's. ftCo_Damage_CalcKnockback multiplies the
 * knockback by kb_squat_mul (0.666667 on the disc) where the motion state is Squat or
 * SquatWait when the hit resolves -- the same two states as the freeze, at the same moment
 * (the decomp at 79b13a3) -- and over every scoreable replay, every victim in SquatRv the
 * frame before whose launch fits its hitbox either way launched in full, 138 of 138
 * (scripts/probe-crouch-at-hit.mjs). The rules read the crouch a hit resolves in instead
 * (crouchedAtHit, below); this set stays for SDS_NO_CROUCH_AT_HIT=1, which restores them.
 */
export const CROUCH_CANCEL_STATES = [0x27, 0x29];

/*
 * The crouch a hit resolves in. ftCommon_CalcHitlag cuts the victim's freeze by x1A0 and
 * ftCo_Damage_CalcKnockback their knockback by kb_squat_mul where their motion state is Squat or
 * SquatWait when the hit resolves -- the same two states, read at the same moment (the decomp at
 * 79b13a3: ftcommon.c; src/melee/ft/kinds/ftCommon/ftCo_Damage.c), both 0.666667 on the disc
 * (scripts/read-ftcommondata.mjs). That state is set on the hit's own frame, before the hit
 * resolves, by the fighter's interrupt reading that frame's inputs: ftCo_Squat_CheckInput enters
 * Squat where input.lstick[0].y is below -x90 (0.6875 on the disc), run from Wait's, Walk's and
 * RunBrake's interrupts among others; SquatWait's interrupt leaves it for an attack, a grab, a
 * jump, a shield, a dash, or SquatRv, which ftCo_SquatRv_CheckInput enters where the stick's y is
 * above -x94 (0.625); Squat's own interrupt has no stand-up check.
 *
 * So it is read off the hit frame's pre-frame (src/replayFlags.mjs, readPreFrames): its state, the
 * one whose interrupt runs, and its stick and buttons, the very inputs that interrupt reads. Not
 * modelled: the states whose interrupt opens partway -- ~~landing, the end of an attack, hitstun~~ (a normal Landing
 * read by landingCrouch, a ground attack's end by attackInterruptCrouch and hitstun's by hitstunEndCrouch, below; the
 * last two since 9 Dec 2026; an aerial's landing, 65-69, still not) --
 * which crouch only once it has; ~~a platform drop out of Squat~~ (read since 9 Dec 2026, droppedThroughPlatform,
 * below); ~~a smash fired off a C-stick pushed a
 * frame early~~ (a C-stick attack taken on the stick's crossing, a frame after its bit, read since 9 Dec 2026, cstickCrossed,
 * below). Those are read as not crouched, as the frame before reads them.
 *
 * Measured over every scoreable replay's one-hit frames whose freeze the crouch would shorten
 * (scripts/probe-crouch-at-hit.mjs, 129,336 of them), the freeze the witness: this reads the crouch
 * wrongly on 273, where the frame before reads it wrongly on 843. And the launch agrees with the
 * freeze: of victims who froze two thirds and whose launch fits the matched hitbox one way, 2,213 of
 * 2,214 launched at two thirds.
 */
const SQUAT = 0x27;
const SQUAT_WAIT = 0x28;
// The states whose interrupt runs ftCo_Squat_CheckInput every frame: Wait, the three Walks, RunBrake.
const ENTERS_CROUCH = [0x0e, 0x0f, 0x10, 0x11, 0x17];
const CROUCH_BELOW = -0.6875; // -x90
const RUN_BRAKE = 0x17;
const OTTOTTO = [245, 246];
const SHIELD_PRESSES = 0x0020 | 0x0040 | 0x80000000; // digital L and R, any trigger
// RunBrake's interrupt asks, between its relaxed tap jump and the crouch, the turn back into a run (fn_800C9CEC,
// ftCo_TurnRun.c): the stick's x times the facing at or under ftCommonData x38, -0.375 off the disc, while the script's
// cmd_vars[0] stands (ftCo_RunBrake_IASA, ftCo_RunBrake.c at doldecomp cf1955f). Every fighter's RunBrake script
// (subaction 14) sets cmd_vars[0] to 1 on its frame 0 and back to 0 on frame 14 or 15, read off the disc
// (.cache/debug/inv4-sleeping-puff-frames/dump-subaction-cmdvar.mjs, 11 Dec 2026). The interrupt runs in
// Fighter_procInput (proc link 3), after Fighter_procAnim (link 1) has stepped the script a frame on (fighter.c), so
// the turn is open where the counter on the frame before, plus the frame's step, is under the clear frame -- no step
// where the animation stood still, as RunBrake's Anim stops it while cmd_vars[1] stands and the fighter still slides.
// Found in November's 3 (OUTSTANDING.md 7a, "Seven of the 13 read"): 20261117T231457 f4107, a Popo in RunBrake on its
// second frame, the stick at (-0.6125, -0.7875) facing right, frozen in full. runbrake-turn, SDS_NO_RUNBRAKE_TURN=1.
const TURN_RUN_STICK = -0.375; // ftCommonData x38
const RUN_BRAKE_TURN_CLEAR = Object.fromEntries([
  ...["Mario", "Bowser", "Ness", "Popo", "Nana", "Pikachu", "Samus", "Yoshi", "Mewtwo", "Luigi", "Dr. Mario", "Pichu", "Mr. Game & Watch"].map((n) => [n, 14]),
  ...["Fox", "Captain Falcon", "Donkey Kong", "Kirby", "Link", "Sheik", "Peach", "Jigglypuff", "Marth", "Zelda", "Young Link", "Falco", "Ganondorf", "Roy"].map((n) => [n, 15]),
]);
function runBrakeTurned(frames, group, i, number, now) {
  if (process.env.SDS_NO_RUNBRAKE_TURN === "1" || now.state !== RUN_BRAKE) return false;
  const before = frames[number - 1]?.[group]?.[i]?.post;
  if (before?.actionStateId !== RUN_BRAKE) return false;
  const clear = RUN_BRAKE_TURN_CLEAR[group === "followers" ? "Nana" : INTERNAL_NAMES[before.internalCharacterId]];
  if (clear == null) return false;
  const counter = before.actionStateCounter;
  const earlier = frames[number - 2]?.[group]?.[i]?.post;
  const stood = earlier?.actionStateId === RUN_BRAKE && earlier.actionStateCounter === counter;
  if (!(counter + (stood ? 0 : 1) < clear)) return false;
  return now.x * (before.facingDirection ?? 0) <= TURN_RUN_STICK;
}
// A fighter posted frozen at 2 or more on the frame before is still frozen on the frame: Fighter_procInput runs the
// interrupt only where the hitlag bit (x2219_b5) is clear, and Fighter_procHitlag clears it only as the freeze runs
// out (fighter.c at doldecomp cf1955f; the same rule CLAUDE.md's Measuring gives for the Anim). So nothing pressed
// leaves the crouch and nothing enters one: the crouch is the state the frame began in, Squat or SquatWait.
// Found in November's 3: 20261121T215212 f155, a Fox in Squat posted at 3 on the frame before, B pressed on the hit's
// frame, frozen two thirds. frozen-no-interrupt, SDS_NO_FROZEN_NO_INTERRUPT=1.
/**
 * A victim posted in DamageAir1-3 (84-86) on a frame was in the air when the hit resolved, and so in no crouch.
 * Below tumble `ftCo_Damage` (ftCo_Damage.c, doldecomp cf1955f) takes the hit's state off the victim's ground or air
 * side at the hit -- `ftCo_803C5520[1]`, DamageAir1-3, in the air; `[0]`, the Hi, N and Lw rows, on the ground --
 * and Squat's collision, `ft_80083F88` (ft_081B.c), sends a fighter no longer on the ground into Fall. Squat's,
 * unlike Wait's `ft_80084280`, has no edge stop: a fighter sliding back against a ledge, held on it in Wait by the
 * edge stop, who crouches on the hit's frame slides off it in `Fighter_procMap`, proc link 6, ahead of the hits,
 * link 13 (fighter.c). 20261105T160913 f7431: a Marth held at Dream Land's ledge, x 77.271, four frames in Wait with
 * ground speed 1.15 away from his facing, the stick to (0.425, -0.9) on the hit's frame, posted airborne at x 78.664 in
 * DamageAir3 (86), frozen in full. A launch at tumble picks its state from the ground row whichever side, so it says
 * nothing here. (airborne-at-hit; `SDS_NO_AIRBORNE_AT_HIT=1`.)
 */
const DAMAGE_AIR = [84, 85, 86];
function airborneAtHit(post) {
  return process.env.SDS_NO_AIRBORNE_AT_HIT !== "1" && DAMAGE_AIR.includes(post.actionStateId);
}

/**
 * A victim posted past a ledge on the hit's frame had slid off it ahead of the hits, and so was in no crouch -- the
 * same slide as airborne-at-hit's (Squat's collision has no edge stop), read where the launch takes the ground row
 * whichever side and the state cannot show it. Read off the frame before's ground id (the post-frame's last ground,
 * packed beside the pre-frames) and the line's ends in src/data/stage-floors.json, scaled by the stage's GroundParam:
 * on the frame before he stood grounded on a floor line, and on the hit's frame he is posted more than LEDGE_MARGIN
 * past one of its ends that meets no floor (MapLine's prev_id0 or next_id0 a wall or none, and its prev_id1 or
 * next_id1, a floor on another joint, none: Pokemon Stadium's main floor meets its permanent outer floors, 52 and 53,
 * by its id1 links alone, and read by id0 alone three crouched victims walking onto them read slid off, 12 Dec 2026).
 * The margin: over 339 October games, no grounded post on a fixed line, held and thrown fighters (212-242) left out,
 * stands more than 0.100 past such an end (.cache/debug/stage-coll/ledge-check3.mjs, 12 Dec 2026). Fountain of
 * Dreams' lines 0 and 1 stand up to 35 past by the file's ends there, carried by joints this does not read, and
 * Yoshi's Story's line 0 is Randall, which travels: lines whose ends the file does not place (LINES_NOT_PLACED) are
 * passed over.
 * Found on main 20260805T200907 f6160: a fighter in Squat on Yoshi's Story's line 2, its left end (-80, -5) x 0.7 the
 * ledge at (-56, -3.5), sliding left at 0.975 from -55.811, posted at -56.707 in DamageFlyN (88), frozen in full.
 * (slid-off-ledge; `SDS_NO_SLID_OFF_LEDGE=1`.)
 */
const LEDGE_MARGIN = 0.2;
const LINES_NOT_PLACED = { 2: [0, 1], 8: [0] };
function slidOffLedge(pre, group, i, number, post, stageId) {
  if (process.env.SDS_NO_SLID_OFF_LEDGE === "1" || stageId == null || post?.positionX == null) return false;
  const stage = stageFloorsData.stages[stageId];
  const was = preFrameAt(pre, group, i, number - 1);
  if (!stage || !was || was.airborne !== false || was.ground == null) return false;
  if (LINES_NOT_PLACED[stageId]?.includes(was.ground)) return false;
  const line = stage.floors[was.ground];
  if (!line || line.group !== "floor" || !line.neighbours) return false;
  const edge = (ids) => ids.every((id) => stage.floors[id]?.group !== "floor");
  const x = post.positionX;
  return (edge(line.neighbours[0]) && x < line.from[0] * stage.scale - LEDGE_MARGIN) || (edge(line.neighbours[1]) && x > line.to[0] * stage.scale + LEDGE_MARGIN);
}

function frozenThrough(frames, group, i, number) {
  return process.env.SDS_NO_FROZEN_NO_INTERRUPT !== "1" && (frames[number - 1]?.[group]?.[i]?.post?.hitlagRemaining ?? 0) >= 2;
}
const STAND_ABOVE = -0.625; // -x94
// Pressed on the frame, any of them leaves a crouch or pre-empts entering one: A, B, X, Y, Z, the
// digital L and R, the C-stick's four directions (processed buttons bits 21-24), any trigger.
const LEAVING_PRESSES = 0x0100 | 0x0200 | 0x0400 | 0x0800 | 0x0010 | 0x0040 | 0x0020 | 0x00f00000 | 0x80000000;

/*
 * The C-stick, read as the game reads it since 9 Dec 2026 (cstick-cross; SDS_NO_CSTICK_CROSS=1 reads its processed bits
 * newly set again). The interrupts that leave or pre-empt a crouch take a C-stick attack where the stick crosses a
 * threshold on the frame, input.cstick[1] short of it and cstick[0] at or past it (ft/ft_0DF1.c at doldecomp cf1955f):
 * |x| past dash_smash_stick_threshold (+0x3C, 0.8 off the disc), y up past +0xCC (0.6625) or down past +0xD4
 * (-0.6625) (scripts/read-ftcommondata.mjs, "the C-stick"). The processed buttons' C-stick bits set at a smaller push:
 * of the 81 one-hit victims the built crouch read crouched over walks 1700-3000 who froze in full, 46 had a C-stick bit
 * first set on the frame before the hit, in Squat or SquatWait on both frames, each stick between 0.30 and 0.79 then
 * and past its threshold on the hit frame (.cache/debug/squat-pass/cstick-check.mjs, cstick-raw.cjs) -- an attack
 * taken a frame after the bit, on the crossing.
 */
const CSTICK_SIDE = 0.8; // +0x3C
const CSTICK_UP = 0.6625; // +0xCC
const CSTICK_DOWN = -0.6625; // +0xD4
const CSTICK_BITS = 0x00f00000;
function cstickCrossed(c, before) {
  return (Math.abs(before[0]) < CSTICK_SIDE && Math.abs(c[0]) >= CSTICK_SIDE) || (before[1] < CSTICK_UP && c[1] >= CSTICK_UP) || (before[1] > CSTICK_DOWN && c[1] <= CSTICK_DOWN);
}
/** Whether this frame's inputs leave or pre-empt a crouch: a leaving button newly pressed, or the C-stick's crossing where it is given. */
function leavingInput(buttons, buttonsBefore, cstick, cstickBefore) {
  if (cstick && cstickBefore && process.env.SDS_NO_CSTICK_CROSS !== "1") return (buttons & ~buttonsBefore & LEAVING_PRESSES & ~CSTICK_BITS) !== 0 || cstickCrossed(cstick, cstickBefore);
  return (buttons & ~buttonsBefore & LEAVING_PRESSES) !== 0;
}

/*
 * A shield held, not only pressed, since 9 Dec 2026 (held-shield; SDS_NO_HELD_SHIELD=1). ftCo_80091A4C enters Guard
 * where held_buttons[0] has HSD_PAD_LR -- bit 31, the processed buttons' trigger bit (sysdolphin/baselib/controller.h)
 * -- and the fighter has shield left, whatever was held the frame before; Squat's, SquatWait's, Wait's and Walk's
 * interrupts ask it ahead of the crouch (ftCo_Squat.c, ftCo_SquatWait.c, ftCo_Wait.c, ftCo_Walk.c at doldecomp
 * cf1955f). RunBrake's runs two run checks not read here (fn_800CAF78, fn_800C9CEC) before its crouch, so it is left
 * as it was. Of the 34 one-hit victims the built crouch read crouched over walks 1700-3000 who froze in full, after
 * cstick-cross, 28 held bit 31 on the hit frame and the frame before: 27 standing in Wait on the hit frame's pre-frame,
 * each in another state on the frame before (Wait entered between the frame before's post and the hit frame's pre-frame, how not read), and one in SquatWait
 * (.cache/debug/carried-run/crouch-built2.txt).
 */
const HELD_SHIELD = 0x80000000;
const GUARD_FIRST = [SQUAT, SQUAT_WAIT, 0x0e, 0x0f, 0x10, 0x11];

/** Whether a hit landing on this frame resolves in a crouch, from the frame's pre-frame state, stick y and held buttons, and the buttons held the frame before; and the C-stick, [x, y], on both frames where given. */
export function crouchedAtHit(state, stickY, buttons, buttonsBefore, cstick = null, cstickBefore = null) {
  const pressed = leavingInput(buttons, buttonsBefore, cstick, cstickBefore) || (process.env.SDS_NO_HELD_SHIELD !== "1" && GUARD_FIRST.includes(state) && (buttons & HELD_SHIELD) !== 0);
  if (state === SQUAT_WAIT) return !pressed && stickY <= STAND_ABOVE;
  if (state === SQUAT) return !pressed;
  // RunBrake's interrupt asks a relaxed tap jump, a turn back into a run where its script allows, and the crouch -- no
  // attack, grab or guard -- so nothing pressed pre-empts it (runbrake-press, since 10 Dec 2026; SDS_NO_RUNBRAKE_PRESS=1
  // reads the presses again). ftCo_RunBrake.c at doldecomp cf1955f. Measured over walks 1700-3000 of D:/Slippi/doubles,
  // every victim in RunBrake frozen afresh with the stick below -x90 (.cache/debug/tapjump/lfs-census.mjs): something
  // pressed new, 2 of 2 froze two thirds (20250428T183809 f1420, a shield; 20260804T184048 f7674, an A); nothing pressed,
  // 39 two thirds, 1 in full, 1 neither.
  if (state === RUN_BRAKE && process.env.SDS_NO_RUNBRAKE_PRESS !== "1") return stickY < CROUCH_BELOW;
  if (ENTERS_CROUCH.includes(state)) return !pressed && stickY < CROUCH_BELOW;
  // The teeter at a ledge, Ottotto and OttottoWait (245, 246), runs Wait's checks with the crouch (ftCo_800D5FB0) after
  // the specials, attacks, grab, jump and dash, and no guard (ftCo_Ottotto.c at doldecomp cf1955f), so a shield pressed
  // does not pre-empt it (ottotto-crouch, since 10 Dec 2026; SDS_NO_OTTOTTO_CROUCH=1). Found in the crouch's 13 left
  // (OUTSTANDING.md 7a): 20260803T162354 f1337, a teeter out of a wavedash's landing, the stick at -0.7125, frozen two
  // thirds.
  if (OTTOTTO.includes(state) && process.env.SDS_NO_OTTOTTO_CROUCH !== "1") {
    return !leavingInput(buttons & ~SHIELD_PRESSES, buttonsBefore, cstick, cstickBefore) && stickY < CROUCH_BELOW;
  }
  return false;
}

/*
 * Landing, one of the states the header above leaves unmodelled, crouches on the one frame its interrupt opens, where
 * its interrupt runs at all. ftCo_Landing_IASA (src/melee/ft/kinds/ftCommon/ftCo_Landing.c in doldecomp/melee at
 * 598987c) returns while cur_anim_frame is under the fighter's co_attrs normal_landing_lag -- 4 for most, Pichu's 2,
 * Donkey Kong's and Ganondorf's 5, Bowser's 6, off the disc (src/data/landing-lag.json,
 * scripts/read-fighter-attributes.mjs) -- and returns too where Landing was entered with allow_interrupt false, as
 * ftCo_AirCatch_Coll enters it (ftCo_AirCatch.c at the same commit: a Samus's grapple or a Link's or Young Link's
 * hookshot landing, through ftCo_Landing_Enter with false; the other entries into Landing go through
 * ftCo_Landing_Enter_Basic, which passes true). Past both, with no special, attack, grab, jump or dash taken first, it
 * asks ftCo_SquatWait_CheckInput (the stick's y below -x90) only while cur_anim_frame is under frame_speed_mul plus that
 * lag: one frame, where frame_speed_mul is the rate of 1 ftCo_Landing_Enter_Basic enters Landing at -- that the two are
 * one is inferred, as src/data/landing-lag.json says. Read off the replay as the measurements found it: the pre-frame's
 * state Landing (42), the frame before's counter one short of the lag, the Landing not entered out of AirCatch (the
 * state ahead of it, walking back from the frame before, not Samus's 357 nor Link's or Young Link's 360 -- the ids
 * src/framedata.mjs names AirCatch), the stick's y below -x90 and nothing pressed that leaves a crouch
 * (LEAVING_PRESSES, standing in for the interrupt's earlier checks). 20230101T225746 f417: a Fox in Landing on counter 3
 * the frame before, his lag 4, the stick at y -1, took a Shine and a Jigglypuff's forward aerial, 15.00, and froze 6 --
 * the aerial's 10 times 1.5 for the electric credited hit, times two thirds -- launched at 1.672, exactly the Shine's
 * 83.6 times two thirds times 0.03. Read by the residue investigation of 30 Oct 2026 (group D's M6) and counted over
 * 1,715 games of D:/Slippi/doubles (walk index 0 and 3 mod 6, .cache/debug/opD-walk.mjs G): of 142 frames opening
 * Landing's interrupt with the stick down, no new press and one fighter landing, the freeze reads the crouch on 126,
 * the full freeze on 3 (two with the C-stick held down, one an analog trigger, not read) and either on 13; on the
 * frames not opening it with the stick down, the full freeze on 744 and the crouch on 1. 20230110T212240 f4502 (a
 * Jigglypuff, counter 3, lag 4, a 3 freezing 2) and 20221222T145157 f352 (a Donkey Kong, counter 4, lag 5), crouches
 * OUTSTANDING.md 2e records as missed, fit it too. And over 429 games (68,774 scored rows, .cache/debug/opD-walk2.mjs N),
 * the crouch set this way changed no chain answer, alone or beside the split's none-alone reading (split-none-alone in
 * src/resolveAttacker.mjs), which f417 needs as well. Re-asked of the first port, every answer row blinded as each
 * harness blinds it (.cache/debug/buildD-scan.mjs, 30 Oct 2026): over those 1,715 games, every Captain Falcon or
 * Ganondorf game (1,550) and the second set (295 games), no answer changed alone, nor beside split-none-alone beyond
 * what that moves alone; f417 in its own game, beside it; and f4502 and f352 read crouched. The AirCatch refusal is the
 * review of 30 Oct 2026's: over 324 Samus, Link and Young Link games of D:/Slippi/doubles that port read 16 crouches out
 * of a Landing entered from AirCatch (Samus 7, Link 7, Young Link 2), one of them on a hit -- 20220602T193215 f3754, a
 * Link who took 18.00 and froze 9, one uncrouched hit of 18, where crouched it freezes 6 -- and no answer of that game
 * changed (counted in the review's scratch). The character is a player's post.internalCharacterId and, for a follower,
 * Nana -- only the Ice Climbers have one -- since the frame cache puts that byte on players' posts alone
 * (attachCharacters) where slippi-js's own posts carry it on both: keyed by the byte, the harness never read her while
 * computeDoublesStats did (the same review). Re-asked with both, in scratch (30 Oct 2026): over the 423 Samus, Link,
 * Young Link and Ice Climbers games of D:/Slippi/doubles the switch reads 6,633 posts crouched that were not, 396 of
 * them Nana's and none of hers on a hit, and none out of a Landing entered from AirCatch -- f3754 among them, read
 * uncrouched -- and every answer row blinded as each harness blinds it (.cache/debug/buildDrev-scan.mjs, the 1,715
 * games, the 1,550 Captain Falcon or Ganondorf games and the second set) changed no answer alone, nor beside
 * split-none-alone beyond what that moves alone. Measured by the harness (SDS_EXPERIMENTS with the fifteen other
 * build-1 readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run
 * under each switch alone, .cache/debug/attr-b1/join.txt): alone it changed no answer; beside split-none-alone it
 * answers 20230101T225746 f417, open before; nothing turned wrong or open. On by default; SDS_NO_LANDING_CROUCH=1 turns
 * it off, read when the posts are made (the frame cache's read, computeDoublesStats), so at call time.
 */
const LANDING = 0x2a;
// The internal character ids, the post-frame's own byte (slippi-wiki SPEC.md's Internal Character ID; FighterKind in the
// decomp), to the names src/data/landing-lag.json is keyed by.
const INTERNAL_NAMES = [
  "Mario", "Fox", "Captain Falcon", "Donkey Kong", "Kirby", "Bowser", "Link", "Sheik", "Ness", "Peach", "Popo", "Nana", "Pikachu", "Samus",
  "Yoshi", "Jigglypuff", "Mewtwo", "Luigi", "Marth", "Zelda", "Young Link", "Dr. Mario", "Falco", "Pichu", "Mr. Game & Watch", "Ganondorf", "Roy",
];
// AirCatch, which enters Landing with its interrupt shut (above): Samus's grapple and the Links' hookshots.
const AIR_CATCH = { Samus: 357, Link: 360, "Young Link": 360 };
function landingCrouch() {
  return process.env.SDS_NO_LANDING_CROUCH !== "1";
}
function crouchedOutOfLanding(frames, number, group, i, now, buttonsBefore, post, before = null) {
  const postBefore = frames[number - 1]?.[group]?.[i]?.post;
  if (now.state !== LANDING || postBefore?.actionStateId !== LANDING) return false;
  const name = group === "followers" ? "Nana" : INTERNAL_NAMES[post.internalCharacterId];
  const lag = landingLagData.lag[name];
  if (lag == null || Math.round(postBefore.actionStateCounter + 1) !== lag) return false;
  if (AIR_CATCH[name] != null) {
    let t = number - 1;
    while (t > number - 60 && frames[t - 1]?.[group]?.[i]?.post?.actionStateId === LANDING) t--;
    if (frames[t - 1]?.[group]?.[i]?.post?.actionStateId === AIR_CATCH[name]) return false;
  }
  return !leavingInput(now.buttons, buttonsBefore, [now.cx, now.cy], before && [before.cx, before.cy]) && now.y < CROUCH_BELOW;
}

/*
 * LandingFallSpecial out of a FallSpecial whose move let it be interrupted, read since 10 Dec 2026
 * (special-landing-crouch; SDS_NO_SPECIAL_LANDING_CROUCH=1). LandingFallSpecial runs ftCo_Landing_IASA too, at the
 * rate (0.1 + x2EC) / landing_lag, and its interrupt runs only where it was entered with allow_interrupt
 * (ftCo_Landing.c at doldecomp cf1955f). FallSpecial's landing (ftCo_80096D28, ftCo_FallSpecial.c) enters it with the
 * allow_interrupt the move that entered FallSpecial stored through ftCo_80096900 or ftCo_800969D8; of every call of
 * those two in the decomp, those passing true are Fox's and Falco's Blaster, Illusion and Firefox; Donkey Kong's Giant
 * Punch and up special; Bowser's up special; Link's and Young Link's bow; Luigi's and Mario's down specials (Dr.
 * Mario's states are Mario's); the Ice Climbers' side special; Ness's PK Thunder; Pikachu's (and Pichu's) Thunder
 * Jolt; Samus's Charge Shot; Sheik's needles; and Kirby's copies of three of them, not read here. Captain Falcon's,
 * Ganondorf's, Link's, Luigi's, Mario's, Marth's, Roy's, the Ice Climbers', Peach's and Samus's up specials, Captain
 * Falcon's and Ganondorf's side specials and an air dodge pass false. The ids are each character's motion-state enum
 * at the same commit (forward.h; a clone's are its model's). So a landing entered from FallSpecial, entered out of one
 * of those families, crouches on the one frame its counter stands at or past the normal landing lag and under that
 * plus its rate, with the stick below -x90 and nothing pressed -- Landing's own window (crouchedOutOfLanding, above),
 * at the special landing's rate. Found in the crouch's 13 left (OUTSTANDING.md 7a): 20250420T223018 f645 and
 * 20260730T155528 f3237, a Fox out of Firefox at the rate 1.672, the counter 5.017 against his lag 4, each frozen two
 * thirds. Over walks 1700-3000 of D:/Slippi/doubles (.cache/debug/tapjump/lfs-census.mjs, lfs35.mjs): out of an air
 * dodge, 54 landings in the window crouched none; out of FallSpecial, the two Fox rows crouched and a Samus's two Screw
 * Attacks and a Luigi's Super Jump, which pass false, froze in full.
 */
const FALL_SPECIAL = 0x23;
const LANDING_FALL_SPECIAL = 0x2b;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, n) => a + n);
const FOX_FAMILIES = range(341, 359);
const MARIO_DOWN = range(349, 350);
const LINK_BOW = range(344, 349);
const CLIMBERS_SIDE = [...range(343, 346), 359, 360];
const PIKACHU_JOLT = range(341, 342);
const INTERRUPTIBLE_FALL = {
  Fox: FOX_FAMILIES, Falco: FOX_FAMILIES,
  "Donkey Kong": [...range(369, 378), 381, 382],
  Bowser: [359, 360],
  Link: LINK_BOW, "Young Link": LINK_BOW,
  Luigi: [357, 358],
  Mario: MARIO_DOWN, "Dr. Mario": MARIO_DOWN,
  Popo: CLIMBERS_SIDE, Nana: CLIMBERS_SIDE,
  Ness: range(358, 366),
  Pikachu: PIKACHU_JOLT, Pichu: PIKACHU_JOLT,
  Samus: range(343, 348),
  Sheik: range(341, 348),
};
function crouchedOutOfSpecialLanding(frames, number, group, i, now, buttonsBefore, post, before = null) {
  if (process.env.SDS_NO_SPECIAL_LANDING_CROUCH === "1" || now.state !== LANDING_FALL_SPECIAL) return false;
  const at = (n) => frames[n]?.[group]?.[i]?.post;
  const was = at(number - 1), was2 = at(number - 2);
  if (was?.actionStateId !== LANDING_FALL_SPECIAL || was2?.actionStateId !== LANDING_FALL_SPECIAL) return false;
  const name = group === "followers" ? "Nana" : INTERNAL_NAMES[post.internalCharacterId];
  const lag = landingLagData.lag[name];
  const families = INTERRUPTIBLE_FALL[name];
  if (lag == null || !families) return false;
  const rate = was.actionStateCounter - was2.actionStateCounter;
  const counter = was.actionStateCounter + rate;
  if (!(rate > 0) || !(counter >= lag && counter < rate + lag)) return false;
  let t = number - 1;
  while (t > number - 120 && at(t - 1)?.actionStateId === LANDING_FALL_SPECIAL) t--;
  if (at(t - 1)?.actionStateId !== FALL_SPECIAL) return false;
  let u = t - 1;
  while (u > t - 600 && at(u - 1)?.actionStateId === FALL_SPECIAL) u--;
  if (!families.includes(at(u - 1)?.actionStateId)) return false;
  return !leavingInput(now.buttons, buttonsBefore, [now.cx, now.cy], before && [before.cx, before.cy]) && now.y < CROUCH_BELOW;
}

/*
 * A fighter charging a smash when the frame's hits resolve, which multiplies the knockback they take by
 * kb_smashcharge_mul, 1.2 (ftCo_Damage_CalcKnockback: smash_attrs.state == SmashState_Charging; ftCo_Damage.c at
 * doldecomp cf1955f). The smash's script sets PreCharge at its charge command (ftCo_800DEE84) and the fighter's input
 * step turns it to Charging where A is held, setting the animation rate to 0, and releases it where A is let go
 * (ftCo_800DF0D0, ft_0DF0.c, called from fighter.c's input step); the Anim step counts the charge and releases it at
 * its hold frame (ftCo_800DEF38). Measured: the counter stands still on the frame after the one that first reaches the
 * disc's charge frame exactly where A is held on that frame's pre-frame, 2,515 of 2,515 over main walks 1743-1843
 * (.cache/debug/rollout362/census3.mjs) -- so within a frame the Anim step runs the script to the charge command first
 * and the input step then reads A, and a charge has begun by the end of the frame that reaches it; and a charge held
 * to its end keeps the counter there 61 frames, 100 of 100 over main walks 1743-2300 (.cache/debug/charge-game/
 * runs.mjs), the Anim releasing it as it counts the 60th. Both run before the frame's hits. So a fighter is charging
 * as hit frame k's hits resolve where A is held on k and either k's own Anim reaches the charge frame -- the counter
 * one short of it on k-1, unfrozen into k -- or the counter stood at it from frame j to k-1 with A held on each, and
 * k - j is under the hold frames (60 on every smash read). Read over the launch probe's 159,787 hits
 * (.cache/debug/charge-game/): A read on the hit frame kept 19 launches that not reading it lost, every one with A let
 * go on that frame; a Marth's up smash hit 60 frames on (20260730T153714 f7678) launched plainly; and six launches
 * exactly 1.2 times the hit's own came on the frame the Anim reached the charge frame. Put on frame k's post as
 * post.chargingAtHit. Where the replay
 * carries no pre-frames nothing is put on, and launchModelContext falls back to its counter-held test.
 * SDS_NO_VICTIM_CHARGE_GAME=1 puts nothing on. OUTSTANDING.md 7a, "A victim's smash charge read as the game reads it".
 */
const A_BUTTON = 0x100;
const chargeName = (name) => (name === "Popo" || name === "Nana" ? "Ice Climbers" : name);
function chargingOnHit(frames, pre, group, i, k, name) {
  const post = (n) => frames[n]?.[group]?.[i]?.post;
  const held = (n) => !!((preFrameAt(pre, group, i, n)?.buttons ?? 0) & A_BUTTON);
  const at = post(k - 1);
  const sc = at ? getSmashCharge(chargeName(name), at.actionStateId) : null;
  if (!sc || sc.frame == null || !held(k)) return false;
  // The hit frame's Anim reaching the charge command: one short of it, and not frozen into k (a posted freeze of 2 or
  // more runs no Anim on the next frame, CLAUDE.md "Measuring").
  if (at.actionStateCounter === sc.frame - 1) return !(at.hitlagRemaining >= 2);
  if (at.actionStateCounter !== sc.frame) return false;
  let j = k - 1;
  while (post(j - 1)?.actionStateId === at.actionStateId && post(j - 1)?.actionStateCounter === sc.frame) j--;
  for (let n = j; n < k; n++) if (!held(n)) return false;
  return k - j < sc.chargeFrames;
}

/*
 * A drop through a platform out of Squat, the one the header above leaves unmodelled, read since 9 Dec 2026
 * (platform-drop; SDS_NO_PLATFORM_DROP=1 reads such a victim crouched again). Squat's interrupt runs ftCo_80099F9C,
 * which arms the drop -- mv.co.pass.x0 set, x4 = ftCommonData x470 -- where pass.x0 is clear (ftCo_Squat_Enter clears
 * it), the stick's y is at or below -x464 and its timer active_timer.lstick.y is under x468, on a platform; each later
 * Squat interrupt counts x4 down, and at 0, still on a platform, enters Pass (ftCo_8009A228): airborne, self_vel.y x46C
 * (ftCo_Squat.c, ftCo_Pass.c at doldecomp cf1955f). The timer is fighter.c's: 0 on the frame the stick's y crosses
 * vertical_stick_smash_deadzone (+0xC) from inside it, counting up while it stays out, 254 inside. Off the disc
 * (scripts/read-ftcommondata.mjs, "the platform drop"): 0.25, 0.66, 6, -0.5 and 2. So a drop armed on a frame's
 * interrupt enters Pass two frames on, before that frame's collisions, and a hit there resolves out of the crouch. The
 * replay shows no platform, so the fall stands in for it: the victim's y on the hit frame below the frame before's by
 * at least Pass's 0.5, the fall the step gives (x46C less the fighter's gravity).
 *
 * Found by the launch probe (2026-10 20261014T153037 f760, a Mario in Squat on Yoshi's Story's platform taking a Young
 * Link's up aerial and launched in full); counted by scripts/probe-crouch-at-hit.mjs over the native-record games at
 * walks 1700-3000 (9 Dec 2026): of 2,421 one-hit victims crouchedAtHit read crouched, 33 fell more than 0.3 on the hit
 * frame, 32 of them in Squat and frozen in full -- each armed by this clock exactly two frames before the hit
 * (.cache/debug/squat-pass/arm-check.mjs) -- and one in SquatWait on a floor that itself sank 0.37, frozen two thirds,
 * armed by none.
 */
const PASS_DEADZONE = 0.25; // vertical_stick_smash_deadzone, +0xC
const PASS_STICK = 0.66; // x464
const PASS_WITHIN = 6; // x468
const PASS_FALL = -0.5; // x46C
const PASS_WAIT = 2; // x470
function droppedThroughPlatform(frames, pre, group, i, number, post) {
  if (process.env.SDS_NO_PLATFORM_DROP === "1") return false;
  const at = (n) => preFrameAt(pre, group, i, n);
  if (at(number)?.state !== SQUAT) return false;
  const before = frames[number - 1]?.[group]?.[i]?.post;
  if (!before || !(post.positionY - before.positionY <= PASS_FALL + 1e-4)) return false;
  let entered = number;
  while (at(entered - 1)?.state === SQUAT) entered--;
  if (entered > number - PASS_WAIT) return false;
  let timer = 254;
  for (let n = entered - 30; n <= number - PASS_WAIT; n++) {
    const y = at(n)?.y ?? 0;
    const was = at(n - 1)?.y ?? 0;
    if (y <= -PASS_DEADZONE) timer = was <= -PASS_DEADZONE ? Math.min(254, timer + 1) : 0;
    else if (y >= PASS_DEADZONE) timer = was >= PASS_DEADZONE ? Math.min(254, timer + 1) : 0;
    else timer = 254;
    // The first arming in this Squat is the only one: pass.x0 then blocks another until Squat is entered again.
    if (n >= entered && y <= -PASS_STICK && timer < PASS_WITHIN) return n === number - PASS_WAIT;
  }
  return false;
}

/*
 * A tap jump out of Squat, read since 10 Dec 2026 (tap-jump; SDS_NO_TAP_JUMP=1 reads such a victim crouched again).
 * Squat's interrupt, past the specials, attacks and grab, asks ftCo_Jump_CheckInput, which enters KneeBend where
 * ftCo_Jump_GetInput sees the stick's y at or above tap_jump_threshold (+0x70) with its timer active_timer.lstick.y
 * under tap_jump_window (+0x74) -- the timer the platform drop reads, above (ftCo_Squat.c, ftCo_Jump.c, fighter.c at
 * doldecomp cf1955f). Off the disc (scripts/read-ftcommondata.mjs, "the tap jump"): 0.6625 and 4. So a stick flicked
 * up out of Squat enters KneeBend in the frame's interrupt, ahead of its collisions, and a hit there resolves out of
 * the crouch. SquatWait's own stand at y above -x94 already reads every such stick uncrouched; Squat has no stand.
 * Found in the crouch's 13 left (OUTSTANDING.md 7a, "The crouch at a hit read through its interrupts"): 20250418T232505
 * f2032 and 20260716T180424 f4151, each in Squat with the stick crossing up the frame before (timer 0) and at 0.825 and
 * 0.925 on the hit frame (timer 1), each frozen in full.
 */
const TAP_JUMP_STICK = 0.6625; // tap_jump_threshold, +0x70
const TAP_JUMP_WITHIN = 4; // tap_jump_window, +0x74
function tapJumpedOutOfSquat(pre, group, i, number) {
  if (process.env.SDS_NO_TAP_JUMP === "1") return false;
  const at = (n) => preFrameAt(pre, group, i, n);
  const now = at(number);
  if (now?.state !== SQUAT || !(now.y >= TAP_JUMP_STICK)) return false;
  return tapJumpOn(at, number);
}
/** ftCo_Jump_GetInput's stick test on frame n: y at or over the threshold, its timer -- 0 on the frame y crossed the deadzone upward, one more each frame it stays -- under the window. */
function tapJumpOn(at, n) {
  if (!((at(n)?.y ?? 0) >= TAP_JUMP_STICK)) return false;
  let timer = 0;
  for (let m = n; m > n - TAP_JUMP_WITHIN; m--) {
    if (!((at(m - 1)?.y ?? 0) >= PASS_DEADZONE)) return timer < TAP_JUMP_WITHIN;
    timer++;
  }
  return false;
}

/*
 * A jump buffered in hitstun, read since 10 Dec 2026 (hitstun-jump-buffer; SDS_NO_HITSTUN_JUMP_BUFFER=1). While
 * x221C_b6 stands, ftCo_Damage_IASA runs doIasa, which on any jump ftCo_Jump_GetInput reads -- X or Y pressed new, or a
 * tap of the stick -- stores the hitstun left, mv.co.damage.x0, in x14; once the bit is clear, where x14 is set and at
 * or under ftCommonData x1D0, it ORs X|Y into the frame's pressed buttons before running Wait's interrupt, so a grounded
 * fighter jumps there ahead of the crouch. x14 is zeroed by every hit's knockback (ftCo_Damage.c at doldecomp cf1955f).
 * Off the disc (scripts/read-ftcommondata.mjs, "the hitstun jump buffer"): 20.0. Read off the posts: every frame since
 * the victim's last hit (its Misc AS, x0, rising) whose interrupt ran -- the frame before posted at a freeze under 2 --
 * with x0 above 0 after its Anim, the last with a jump input giving x14. Found in the crouch's 13 left (OUTSTANDING.md
 * 7a), the two DamageN3 (80) rows: 20260729T163425 f89, Y pressed with 16 frames left, and 20260729T163639 f1459, X with
 * 16, each read crouched as its hitstun ran out and frozen in full.
 */
const JUMP_PRESSES = 0x0c00; // X, Y
const HITSTUN_JUMP_BUFFER = 20; // ftCommonData x1D0
function hitstunJumpBuffered(frames, pre, group, i, number) {
  if (process.env.SDS_NO_HITSTUN_JUMP_BUFFER === "1") return false;
  const at = (n) => preFrameAt(pre, group, i, n);
  const post = (n) => frames[n]?.[group]?.[i]?.post;
  const damaged = (n) => { const st = post(n)?.actionStateId; return st >= 75 && st <= 91; };
  let x14 = 0;
  for (let n = number - 1; n > number - 400 && damaged(n); n--) {
    const misc = at(n)?.misc, before = at(n - 1)?.misc;
    if (!damaged(n - 1) || !(before >= misc)) break; // n is the last hit's frame: its knockback zeroed x14 after its interrupt
    if ((post(n - 1)?.hitlagRemaining ?? 0) >= 2 || !(misc > 0)) continue;
    const now = at(n), was = at(n - 1);
    if (!now) continue;
    if ((now.buttons & ~(was?.buttons ?? 0) & JUMP_PRESSES) !== 0 || tapJumpOn(at, n)) { x14 = misc; break; }
  }
  return x14 > 0 && x14 <= HITSTUN_JUMP_BUFFER;
}

/*
 * A ground attack's end, another of the states the header above leaves unmodelled, read since 9 Dec 2026
 * (attack-interrupt; SDS_NO_ATTACK_INTERRUPT=1). Once its script sets allow_interrupt, a jab's interrupt (Attack11,
 * Attack12: 44, 45) runs the attack, jump and dash checks and then ftCo_800D5FB0, which enters Squat where the stick's y
 * is below -x90; a side tilt's, an up tilt's, an up smash's and a down smash's (50-54, 56, 63, 64) run Wait's interrupt
 * whole, the guard ahead of the crouch; a side smash's (58-62) its own list, the guard ahead of ftCo_800D5FB0
 * (ftCo_Attack1.c, ftCo_AttackS3.c, ftCo_AttackHi3.c, ftCo_AttackHi4.c, ftCo_AttackLw4.c, ftCo_AttackS4.c at doldecomp
 * cf1955f). A down tilt's (57) asks ftCo_Squat_CheckInput only to return, entering nothing, so stays out; a third
 * jab's (46) is not read. The interrupt is open on the hit frame where allow_interrupt (fp+0x2218 bit 0, the post-frame's first flag
 * byte's 0x80) stood on the frame before, or where the hit frame's counter is the state's iasa (the vendored frame
 * data's, getMoveIasa), the script setting it in that frame's Anim, ahead of the interrupt. Counted by
 * scripts/probe-crouch-at-hit.mjs over walks 1700-3000: of one-hit victims in an attack state, the stick down and the
 * built crouch reading them uncrouched, those hit on the iasa frame froze two thirds in 29 rows, every one a ground attack
 * here, and in full in 50: aerials (65-69), down tilts, and ground attacks with a shield held or a leaving press.
 */
const JAB_INTERRUPTS = [0x2c, 0x2d];
const WAIT_INTERRUPTS = [0x32, 0x33, 0x34, 0x35, 0x36, 0x38, 0x3f, 0x40];
const SIDE_SMASH_INTERRUPTS = [0x3a, 0x3b, 0x3c, 0x3d, 0x3e];
function attackInterruptCrouch(frames, group, i, number, now, buttonsBefore, cstick, cstickBefore) {
  if (process.env.SDS_NO_ATTACK_INTERRUPT === "1") return false;
  const jab = JAB_INTERRUPTS.includes(now.state);
  if (!jab && !WAIT_INTERRUPTS.includes(now.state) && !SIDE_SMASH_INTERRUPTS.includes(now.state)) return false;
  if (!(now.y < CROUCH_BELOW)) return false;
  const before = frames[number - 1]?.[group]?.[i]?.post;
  if (!before || before.actionStateId !== now.state) return false;
  const name = group === "followers" ? "Nana" : INTERNAL_NAMES[before.internalCharacterId];
  const open = (before.stateFlags != null && (flagByte(before.stateFlags, 1) & 0x80) !== 0) || (name && getMoveIasa(name, now.state) === Math.round((before.actionStateCounter ?? 0) + 1));
  if (!open) return false;
  if (leavingInput(now.buttons, buttonsBefore, cstick, cstickBefore)) return false;
  return jab || process.env.SDS_NO_HELD_SHIELD === "1" || (now.buttons & HELD_SHIELD) === 0;
}

/*
 * The end of hitstun, the last of the states the header above leaves unmodelled that the measurements met, read since
 * 9 Dec 2026 (hitstun-end; SDS_NO_HITSTUN_END=1). A damage state's interrupt, ftCo_Damage_IASA, runs Wait's interrupt
 * whole for a grounded fighter once x221C_b6 is clear (ftCo_Damage.c at doldecomp cf1955f); ftCo_8008F744, run from the
 * state's Anim ahead of the interrupt, counts mv.co.damage.x0 down by 1 and clears the bit where it reaches 0. Read off
 * the frame before's post: grounded (its ground or air byte, 0x2F), and the bit (the fourth flag byte's 0x02) clear or
 * x0 (Misc AS, 0x2B) at 1 or less, so open by the hit frame's interrupt; the stick below -x90 and nothing taken ahead of
 * the crouch -- a leaving input, a held shield. Counted by scripts/probe-crouch-at-hit.mjs over walks 1700-3000 (one-hit
 * victims in 75-91, the stick down, read uncrouched): grounded and so open, 34 froze two thirds and 7 in full -- of the
 * 7, three with a C-stick pushed new on the frame, two holding a shield, two in DamageN3 (80) with nothing read (a jump buffered in hitstun since, below); airborne,
 * all 1,964 in full.
 */
function hitstunEndCrouch(frames, pre, group, i, number, now, buttonsBefore, cstick, cstickBefore) {
  if (process.env.SDS_NO_HITSTUN_END === "1") return false;
  if (!(now.state >= 75 && now.state <= 86) || !(now.y < CROUCH_BELOW)) return false;
  const was = preFrameAt(pre, group, i, number - 1);
  const before = frames[number - 1]?.[group]?.[i]?.post;
  if (!was || was.airborne !== false || !before || before.stateFlags == null) return false;
  const inHitstun = (flagByte(before.stateFlags, 4) & 0x02) !== 0;
  if (inHitstun && !(was.misc <= 1)) return false;
  if (leavingInput(now.buttons, buttonsBefore, cstick, cstickBefore)) return false;
  if (hitstunJumpBuffered(frames, pre, group, i, number)) return false;
  return process.env.SDS_NO_HELD_SHIELD === "1" || (now.buttons & HELD_SHIELD) === 0;
}

/** Puts post.crouchedAtHit on every fighter's post where the replay's pre-frames say it, from readPreFrames' or packPreFrames' packing. */
export function attachCrouchAtHit(frames, pre, stageId = null) {
  if (!pre || !frames) return frames;
  const chargeGame = process.env.SDS_NO_VICTIM_CHARGE_GAME !== "1";
  const landing = landingCrouch();
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const number = frame?.frame ?? Number(key);
    for (const group of ["players", "followers"]) {
      for (const i of Object.keys(frame?.[group] ?? {})) {
        const post = frame[group][i]?.post;
        const now = post && preFrameAt(pre, group, Number(i), number);
        if (!now) continue;
        const before = preFrameAt(pre, group, Number(i), number - 1);
        const buttonsBefore = before?.buttons ?? 0;
        const cstick = [now.cx, now.cy];
        const cstickBefore = before && [before.cx, before.cy];
        post.crouchedAtHit = !airborneAtHit(post) && !slidOffLedge(pre, group, Number(i), number, post, stageId) && (frozenThrough(frames, group, Number(i), number) ? (now.state === SQUAT || now.state === SQUAT_WAIT) : (crouchedAtHit(now.state, now.y, now.buttons, buttonsBefore, cstick, cstickBefore) && !runBrakeTurned(frames, group, i, number, now) && !droppedThroughPlatform(frames, pre, group, Number(i), number, post) && !tapJumpedOutOfSquat(pre, group, Number(i), number)) || (landing && crouchedOutOfLanding(frames, number, group, i, now, buttonsBefore, post, before)) || crouchedOutOfSpecialLanding(frames, number, group, i, now, buttonsBefore, post, before) || attackInterruptCrouch(frames, group, i, number, now, buttonsBefore, cstick, cstickBefore) || hitstunEndCrouch(frames, pre, group, Number(i), number, now, buttonsBefore, cstick, cstickBefore));
        if (chargeGame) {
          const before = frames[number - 1]?.[group]?.[i]?.post;
          const name = group === "followers" ? "Nana" : INTERNAL_NAMES[before?.internalCharacterId];
          post.chargingAtHit = !!before && !!name && chargingOnHit(frames, pre, group, Number(i), number, name);
        }
      }
    }
  }
  return frames;
}

/**
 * Knockback units for one hitbox landing on one victim.
 *
 * @param {object} hitbox    a disc hitbox: knockbackGrowth, baseKnockback, weightSetKnockback
 * @param {number} damage    the damage this hit actually dealt
 * @param {number} percent   the victim's percent AFTER the hit
 * @param {number} weight    the victim's weight
 */
export function knockbackUnits(hitbox, damage, percent, weight) {
  if (hitbox == null || weight == null) return null;
  const s = hitbox.knockbackGrowth;
  const b = hitbox.baseKnockback;
  const wsk = hitbox.weightSetKnockback ?? 0;
  if (s == null || b == null) return null;
  // Weight-set knockback fixes the percent-dependent term: the launch is the
  // same whatever the victim's percent and whatever the hit dealt.
  const p = wsk ? 10 : percent;
  const d = wsk ? wsk : damage;
  if (!Number.isFinite(p) || !Number.isFinite(d)) return null;
  const scaled = (p / 10 + (p * d) / 20) * (200 / (weight + 100)) * 1.4;
  return ((scaled + 18) * (s / 100) + b);
}

/** The launch speed, in world units a frame, that one hitbox would impart. */
export function launchSpeed(hitbox, damage, percent, weight) {
  const kb = knockbackUnits(hitbox, damage, percent, weight);
  return kb == null ? null : kb * KNOCKBACK_TO_SPEED;
}

/**
 * How small a predicted launch speed has to be before the recorded vector cannot
 * be checked against it. A flinchless hitbox -- no growth, no base -- imparts
 * nothing, so whatever attackX/attackY hold came from an earlier hit.
 */
export const SILENT_BELOW_SPEED = 0.05;

/**
 * Does this hitbox impart enough of a launch for the recorded vector to be worth
 * comparing against? False means the channel is silent on the hit, which is not
 * the same as the candidate being wrong.
 */
export function launches(hitbox, damage, percent, weight) {
  const speed = launchSpeed(hitbox, damage, percent, weight);
  return speed == null ? null : speed >= SILENT_BELOW_SPEED;
}

/*
 * What the game does to a launch after the formula, before the replay records it (OUTSTANDING.md
 * 2c, "What the game does to a launch after the formula"). The replay's attackX/attackY are
 * x8c_kb_vel, the velocity ftCo_8008DCE0 makes of the knockback as the victim enters the damage
 * state (ftCo_Damage.c in doldecomp/melee at 800752f); every constant below is ftCommonData's, read
 * off the disc by scripts/read-ftcommondata.mjs. Measured over every scoreable replay's 159,439
 * readable labelled hits (scripts/probe-launch-residue.mjs), these reproduce 99.82% of launches to
 * float precision, against 87.31% for the formula alone.
 *
 *   - A grounded victim launched into the floor below tumble (knockback x0.4 under 32, x160)
 *     slides: the launch's horizontal part, laid along the floor.
 *   - At tumble, a launch more than x1E8 (10 degrees) into the floor bounces: its vertical part
 *     reflected and cut to x1EC (0.8). So does a fighter lying down hit for under x428 (7) on the
 *     frame -- the jab reset, which forces the tumble branch (ftCo_DownDamage.c).
 *   - An airborne victim in a jump, a fall or an air dodge for whom ftCo_Damage_CheckAirMotion
 *     holds has the knockback cut to x190 (0.95).
 *   - ftCo_Damage_CalcVel combines the new launch with what is left of the victim's last, a
 *     component at a time -- opposite signs add, the same sign keeps the larger -- unless that hit
 *     is under xFC (10) frames old outside hitlag, when it replaces it.
 */
/** ftCommonData x1E8: how far into the floor, in degrees, a tumble launch points before it bounces. */
export const BOUNCE_BEYOND_DEGREES = 10;
/** ftCommonData x1EC: the share of its vertical part a bounced launch keeps, reflected. */
export const BOUNCE_KEEP = 0.8;
/** ftCommonData x190: the knockback an airborne victim keeps where ftCo_Damage_CheckAirMotion holds. */
export const AIR_MOTION_KEEP = 0.95;
/** ftCommonData x428: a fighter lying down hit for less than this on a frame is jab-reset. */
export const JAB_RESET_UNDER = 7;
/** ftCommonData kb_smashcharge_mul (+7C4): the knockback of a victim charging a smash. */
export const SMASH_CHARGING_KNOCKBACK = 1.2;
/** ftCommonData xFC: under this many frames since the last hit, outside hitlag, a launch replaces the old one. */
export const LAUNCH_COMBINE_AFTER = 10;
/**
 * A cape hit is not launched by the formula. A hitbox with the cape element (HitElement_Cape, 10, lb/forward.h; the disc
 * table names it "cape", by HitElement's names -- by its number, "10", until 24 Oct 2026) turns its victim around: ftCo_8008EC90 hands it to ftCo_800C3538, which -- unless
 * the victim's x2222_b2 is set or their x2071_b0_3 is 9 to 11 -- calls ftCo_800C3598 and skips the launch, and that sets
 * the launch at a fixed speed along the hitbox's angle, x signed by the side the victim is on and not negated again
 * (ftCo_Damage.c, ftCo_DamageSong.c, ftCo_0C35.c at 79b13a3). ftCommonData x64C for an airborne victim and x650 for a
 * grounded one, laid along the floor, read off the disc (scripts/read-ftcommondata.mjs).
 */
export const CAPE_ELEMENT = "cape";
/** ftCommonData x64C: the launch speed of a cape hit on an airborne victim. */
export const CAPE_AIR_SPEED = 2.0;
/** ftCommonData x650: the same on a grounded victim, before it is laid along the floor. */
export const CAPE_GROUND_SPEED = 2.25;
/** DownBound, DownWait and DownDamage, either way up (ftCommon/forward.h): the states a jab reset hits. */
export const DOWN_STATES = [183, 184, 185, 191, 192, 193];

/**
 * The speeds the replay could record for one hitbox's launch, before any combining: as launched,
 * slid along the floor, bounced off it, or cut for an airborne victim.
 *
 * @param {number} speed    the formula's launch speed, any crouch or smash-charge factor already in it
 * @param {number} angle    the hitbox's angle in degrees; 361, the Sakurai angle, never points into the floor -- a flat
 *                          one. On a floor rising the way the victim goes, a hitbox pointing below its slope (361's 0
 *                          among them, and its 44 on a floor steeper than 44) points into it: below tumble it is laid
 *                          along the floor at speed x |cos(angle)|, and at tumble, more than 10 degrees into it, it
 *                          bounces (ftCo_8008DCE0 at 79b13a3) -- shapes made here only for an angle past 180.
 *                          Nothing is lost at 0; floors have been seen to 49.54 degrees (STEEPEST_FLOOR_DEGREES in
 *                          src/resolveAttacker.mjs); how often a fit is lost is not measured -- a rising box laid up such a
 *                          floor (uphill-slide) and, since 10 Dec 2026, bounced off one (uphill-bounce) are read beside
 *                          these in launchModelFits
 * @param {object} options  jabReset: the victim was lying down and took under JAB_RESET_UNDER on the frame
 * @returns {{speed: number, shape: string}[]}
 */
export function recordedLaunchSpeeds(speed, angle, { jabReset = false } = {}) {
  const out = [{ speed, shape: "launch" }];
  if (!(speed > 0)) return out;
  const radians = ((angle ?? 0) * Math.PI) / 180;
  const intoFloor = angle > 180 && angle < 360;
  const tumble = speed / KNOCKBACK_TO_SPEED >= TUMBLE_THRESHOLD || jabReset;
  if (intoFloor && !tumble) out.push({ speed: speed * Math.abs(Math.cos(radians)), shape: "slide" });
  if (intoFloor && tumble && Math.sin(radians) < -Math.sin((BOUNCE_BEYOND_DEGREES * Math.PI) / 180)) {
    out.push({ speed: Math.hypot(speed * Math.cos(radians), BOUNCE_KEEP * speed * Math.sin(radians)), shape: "bounce" });
  }
  out.push({ speed: speed * AIR_MOTION_KEEP, shape: "air" });
  return out;
}

/**
 * The speed of the launch CalcVel combined with the victim's old one, as far as the recorded vector
 * fixes it: each component of the new launch recovered where it can be -- opposite signs, or a
 * recorded component smaller than the old one, give recorded minus old; a larger one of the same
 * sign gives the recorded one; one the same as the old was kept, and the new one was no larger.
 *
 * @param {number[]} recorded  [attackX, attackY] on the hit frame
 * @param {number[]} old       [attackX, attackY] on the frame before
 * @param {number} decay       what the old velocity lost first: LAUNCH_DECAY in the air, the victim's traction on the ground
 * @returns {{low: number, high: number} | null}  null where there was nothing to combine with
 */
export function combinedLaunchRange(recorded, old, decay) {
  const length = Math.hypot(old[0], old[1]);
  if (!(length > decay + 0.01)) return null;
  const kept = old.map((c) => (c * (length - decay)) / length);
  const parts = [0, 1].map((i) => {
    const r = recorded[i];
    const o = kept[i];
    if (Math.abs(o) < 1e-6) return [Math.abs(r), Math.abs(r)];
    if (Math.abs(r - o) < 1e-5) return [0, Math.abs(o)];
    if (Math.sign(r) !== Math.sign(o) || Math.abs(r) < Math.abs(o)) return [Math.abs(r - o), Math.abs(r - o)];
    return [Math.abs(r), Math.abs(r)];
  });
  return { low: Math.hypot(parts[0][0], parts[1][0]), high: Math.hypot(parts[0][1], parts[1][1]) };
}
