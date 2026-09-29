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
 */
export const CROUCH_CANCEL_STATES = [0x27, 0x29];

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
