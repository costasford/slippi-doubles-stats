// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Vendored, not merely referenced: this data file (src/data/framedata.json)
// is a byte-for-byte copy of the per-character move animation data bundled
// inside @slippi/slippi-js (dist/common/melee/framedata.json.cjs), which is
// itself part of the project-slippi/slippi-js package (LGPL-3.0-or-later,
// same license this whole package is under — see LICENSE). It is copied in
// rather than imported at runtime because that internal path isn't part of
// slippi-js's declared public API (only framedata.getAerialFrameData() is
// exported); reaching into a dependency's undocumented internals at import
// time means a future slippi-js release could restructure or remove that
// file with zero warning. Vendoring the exact data trades that fragility
// for a one-time manual re-sync cost if this project ever wants to pick up
// upstream's newer/corrected frame data.
//
// Shape: { [characterName]: { [moveName]: { totalFrames, hitFrames: [{
// start, end, hitboxes }], hitboxes: [{ damage, ... }], ... } } }.

import framedata from "./data/framedata.json" with { type: "json" };

/**
 * Where, within a character's own pummel animation loop, their pummel
 * hitbox is active — used to disambiguate two simultaneous, sustained
 * pummels in doubles when neither attacker's lastAttackLanded/
 * actionStateCounter reset distinguishes which one just landed a given
 * damage tick (see resolveAttacker.mjs). Real per-character animation
 * data, not a guess.
 *
 * @returns {{ totalFrames: number, start: number, end: number } | null}
 */
export function getPummelHitFrame(characterName) {
  const moves = framedata[characterName];
  const pummel = moves?.pummel;
  if (!pummel || !pummel.hitFrames?.length) return null;
  const { start, end } = pummel.hitFrames[0];
  return { totalFrames: pummel.totalFrames, start, end };
}

// actionStateId -> candidate move-name(s) in framedata, for the universal
// (non-character-specific) attack range confirmed against the real
// @slippi/slippi-js State enum (ATTACK_JAB1=44 through AERIAL_DAIR=69),
// plus throws. Multi-entry groups (ftilt/fsmash have 5 angle variants
// sharing this same small range of state IDs, since the angle is chosen by
// joystick input at activation rather than getting its own state) are
// checked as a union — we don't know which exact variant is active, but
// checking all of them is still real per-move data, not a guess.
const UNIVERSAL_MOVE_KEYS = {
  44: ["jab1"],
  45: ["jab2"],
  46: ["jab3"],
  47: ["rapidjabs_start"],
  48: ["rapidjabs_loop"],
  49: ["rapidjabs_end"],
  50: ["dashattack"],
  51: ["ftilt_h", "ftilt_mh", "ftilt_m", "ftilt_ml", "ftilt_l"],
  52: ["ftilt_h", "ftilt_mh", "ftilt_m", "ftilt_ml", "ftilt_l"],
  53: ["ftilt_h", "ftilt_mh", "ftilt_m", "ftilt_ml", "ftilt_l"],
  54: ["ftilt_h", "ftilt_mh", "ftilt_m", "ftilt_ml", "ftilt_l"],
  55: ["ftilt_h", "ftilt_mh", "ftilt_m", "ftilt_ml", "ftilt_l"],
  56: ["utilt"],
  57: ["dtilt"],
  58: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  59: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  60: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  61: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  62: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  63: ["usmash"],
  64: ["dsmash"],
  65: ["nair"],
  66: ["fair"],
  67: ["bair"],
  68: ["upair"],
  69: ["dair"],
  // Throws. Most characters' throw damage is applied directly rather than
  // through a hitbox, so these entries are often empty — but where they
  // aren't (Fox's forward throw, Jigglypuff's down throw) the hitboxes are
  // real collateral that can catch a *bystander*, which is exactly the
  // kind of hit that otherwise goes unexplained.
  219: ["fthrow"],
  220: ["bthrow"],
  221: ["uthrow"],
  222: ["dthrow"],
};

// Some character-specific specials have more than one action-state ID for
// the *same* move (e.g. separate grounded/aerial-into-ground variants),
// and the vendored framedata only ever recorded one of them. Each entry
// here is confirmed against real replay data: the uncovered state's own
// observed duration matches the aliased move's real totalFrames, AND a
// real unresolved hit's actionStateCounter landed exactly inside one of
// its confirmed hit-frame windows using that SAME counter baseline — not
// assumed from the state numbers or move identity alone. (Fox/Falco's
// Firefox/Firebird charge states 0x168/0x169 were tested against this
// same mechanism and rejected: they're a later sub-phase of the same move
// with a different counter baseline than the confirmed 0x133/0x134 data,
// so that one stays handled by the dedicated proximity+state check in
// resolveAttacker.mjs instead of a false alias here.)
const MOVE_STATE_ALIASES = {
  Mario: { 349: "0x12d", 350: "0x12e" }, // Mario Tornado (confirmed via SSBWiki: 79-frame duration match + exact hit-frame-window match)
};

/**
 * The damage each hitbox of the move behind this action state deals, as a
 * {min, max} range — used as a sanity check on hit-frame matches, since a
 * move whose hitboxes all hit for 12% didn't cause a 1% tick. Melee's
 * staling only ever reduces damage, so callers should allow generous
 * headroom below the minimum and only a little above the maximum.
 *
 * @returns {{ min: number, max: number } | null}
 */
export function getMoveDamageRange(characterName, actionStateId) {
  const moves = framedata[characterName];
  if (!moves) return null;
  const alias = MOVE_STATE_ALIASES[characterName]?.[actionStateId];
  const keys = UNIVERSAL_MOVE_KEYS[actionStateId] ?? [alias ?? "0x" + actionStateId.toString(16)];
  let min = Infinity;
  let max = 0;
  for (const key of keys) {
    for (const hitbox of moves[key]?.hitboxes ?? []) {
      if (typeof hitbox?.damage !== "number") continue;
      min = Math.min(min, hitbox.damage);
      max = Math.max(max, hitbox.damage);
    }
  }
  return max > 0 ? { min: min === Infinity ? max : min, max } : null;
}

/**
 * General version of getPummelHitFrame: every real hit-frame window
 * (there can be several, for multi-hit moves like Jigglypuff's dair or
 * Fox's fair) for whatever move a character's *current* action state
 * corresponds to — a universal ground/aerial attack or throw (looked up by
 * state ID via UNIVERSAL_MOVE_KEYS), a character-specific special (looked
 * up directly by its own hex state ID, the same key format framedata.json
 * already uses for those moves), or a confirmed alias to another state
 * that has the real data (see MOVE_STATE_ALIASES).
 *
 * @returns {{ totalFrames: number, start: number, end: number }[]}
 */
export function getMoveHitFrameWindows(characterName, actionStateId) {
  const moves = framedata[characterName];
  if (!moves) return [];
  const alias = MOVE_STATE_ALIASES[characterName]?.[actionStateId];
  const keys = UNIVERSAL_MOVE_KEYS[actionStateId] ?? [alias ?? "0x" + actionStateId.toString(16)];
  const windows = [];
  for (const key of keys) {
    const move = moves[key];
    if (!move?.hitFrames?.length) continue;
    for (const { start, end } of move.hitFrames) {
      windows.push({ totalFrames: move.totalFrames, start, end });
    }
  }
  return windows;
}
