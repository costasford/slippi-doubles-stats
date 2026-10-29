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
import { preFrameAt } from "./replayFlags.mjs";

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
 * modelled: the states whose interrupt opens partway -- landing, the end of an attack, hitstun --
 * which crouch only once it has; a platform drop out of Squat; a smash fired off a C-stick pushed a
 * frame early. Those are read as not crouched, as the frame before reads them.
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
const STAND_ABOVE = -0.625; // -x94
// Pressed on the frame, any of them leaves a crouch or pre-empts entering one: A, B, X, Y, Z, the
// digital L and R, the C-stick's four directions (processed buttons bits 21-24), any trigger.
const LEAVING_PRESSES = 0x0100 | 0x0200 | 0x0400 | 0x0800 | 0x0010 | 0x0040 | 0x0020 | 0x00f00000 | 0x80000000;

/** Whether a hit landing on this frame resolves in a crouch, from the frame's pre-frame state, stick y and held buttons, and the buttons held the frame before. */
export function crouchedAtHit(state, stickY, buttons, buttonsBefore) {
  const pressed = (buttons & ~buttonsBefore & LEAVING_PRESSES) !== 0;
  if (state === SQUAT_WAIT) return !pressed && stickY <= STAND_ABOVE;
  if (state === SQUAT) return !pressed;
  if (ENTERS_CROUCH.includes(state)) return !pressed && stickY < CROUCH_BELOW;
  return false;
}

/** Puts post.crouchedAtHit on every fighter's post where the replay's pre-frames say it, from readPreFrames' or packPreFrames' packing. */
export function attachCrouchAtHit(frames, pre) {
  if (!pre || !frames) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const number = frame?.frame ?? Number(key);
    for (const group of ["players", "followers"]) {
      for (const i of Object.keys(frame?.[group] ?? {})) {
        const post = frame[group][i]?.post;
        const now = post && preFrameAt(pre, group, Number(i), number);
        if (!now) continue;
        post.crouchedAtHit = crouchedAtHit(now.state, now.y, now.buttons, preFrameAt(pre, group, Number(i), number - 1)?.buttons ?? 0);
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
 *                          Nothing is lost at 0; floors have been seen to 45 degrees (STEEPEST_FLOOR_DEGREES in
 *                          src/resolveAttacker.mjs); how often a fit is lost is not measured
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
