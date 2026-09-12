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
import ssbwiki from "./data/framedata-ssbwiki.json" with { type: "json" };
import libmelee from "./data/framedata-libmelee.json" with { type: "json" };
import specialStates from "./data/special-states.json" with { type: "json" };

// slippi-js reports the climbers as a single character, "Ice Climbers",
// but the frame data keys them separately as Popo (the one you control)
// and Nana (the partner). Every other character's name matches between
// the two sources; this is the only one that doesn't, and because a name
// miss returns nothing rather than erroring, it silently blanked all 65
// Ice Climbers moves — every lookup for them came back "no frame data",
// which is exactly how a real bair ended up invisible to move timing.
const FRAMEDATA_NAME_OVERRIDES = {
  "Ice Climbers": "Popo",
};

function movesFor(characterName) {
  return framedata[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
}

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
  const moves = movesFor(characterName);
  const pummel = moves?.pummel;
  if (!pummel || !pummel.hitFrames?.length) return null;
  const { start, end } = pummel.hitFrames[0];
  return { totalFrames: pummel.totalFrames, start, end };
}

// The damage a throw's release deals the thrown player. It isn't a hitbox:
// the vendored data keeps it in each throw's `throw` field, with the release's
// angle and knockback.
const THROW_MOVE_KEYS = { 219: "fthrow", 220: "bthrow", 221: "uthrow", 222: "dthrow" };

/** The damage the throw in this (throw) action state deals on release, or null. */
export function getThrowReleaseDamage(characterName, throwState) {
  const move = movesFor(characterName)?.[THROW_MOVE_KEYS[throwState]];
  return typeof move?.throw?.damage === "number" ? move.throw.damage : null;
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

// Some of a character's own action states play a common animation rather than
// one of their own, and a few of those are real attacks with the ordinary
// move's hitboxes: Peach's float aerials are states 344-348 playing the
// ordinary aerials, Ness's smash attacks are states 341, 342 and 345, and
// most of Mr. Game & Watch's normals are states 341-349. The decomp's
// motion-state tables name the animation each state plays
// (src/data/special-states.json, commonStates); these read the character's
// ordinary move data for it.
//
// Measured: over the first 400 replays, 555 labelled hits went right — 550 of
// them hits nothing had explained — and none broke; on replays 401-600, 189
// more went right and none broke. The three right answers lost and the two
// new wrong ones are all the same thing: a Peach float aerial on an active
// frame near the victim without having hit anything, let through by the
// damage check's allowance for staling. It tied with the real attacker, or
// took a hit whose attacker move timing couldn't see — a Samus forward aerial,
// whose vendored windows sit two frames late, and a Marth forward smash from
// 34 units away.
const COMMON_SUBMOTION_MOVES = {
  Attack11: ["jab1"],
  Attack100Start: ["rapidjabs_start"],
  Attack100Loop: ["rapidjabs_loop"],
  Attack100End: ["rapidjabs_end"],
  AttackDash: ["dashattack"],
  AttackLw3: ["dtilt"],
  AttackS4: ["fsmash_h", "fsmash_mh", "fsmash_m", "fsmash_ml", "fsmash_l"],
  AttackHi4: ["usmash"],
  AttackLw4: ["dsmash"],
  AttackAirN: ["nair"],
  AttackAirF: ["fair"],
  AttackAirB: ["bair"],
  AttackAirHi: ["upair"],
  AttackAirLw: ["dair"],
};

/** The ordinary move keys for a state: universal by state id, or a character's own state that plays a common attack animation. */
function universalKeys(characterName, actionStateId) {
  if (UNIVERSAL_MOVE_KEYS[actionStateId]) return UNIVERSAL_MOVE_KEYS[actionStateId];
  const common = specialStates.characters[characterName]?.commonStates?.[actionStateId];
  return (common && COMMON_SUBMOTION_MOVES[common]) ?? null;
}

// Character-specific specials are keyed by *subaction index*, not by action
// state — which is easy to miss, because for some characters those indices
// render as hex strings ("0x127" is just subaction 295) that look exactly
// like state ids. They are not: Fox's specials are subactions 295-326 while
// his special states run 341-375. Other characters (Marth, Samus) key the
// same data under readable names instead — `uspecial`, `sspecial_1`,
// `dspecial_hit` — so a state-id lookup silently found nothing for them and
// made a fully-populated moveset look like missing data.
//
// Which subaction a special state plays comes from the character's own
// motion-state table in Melee's decomp, read into src/data/special-states.json
// by scripts/extract-decomp-special-states.mjs. A fixed offset of 47 stood in
// for it until the tables showed how rarely that held: it put 746 of the
// cast's special states on the wrong animation, usually the one next door —
// a grounded move reading its aerial version's data, or one phase of a move
// reading another's. The offset isn't even constant within one character:
// Fox's lasers start at state 341 on submotion 295, his Illusion runs 347-352
// on 301-306, and his Shine is state 360 on 313. It had passed its checks
// against real hits because the animation next door is usually the same
// move's other version, with near-identical timing; of those checks, only
// the Shine was genuinely right. Young Link gave it away: in state 356 he's on
// the ground, the game records his move as Up B, and he hits every three
// frames for 1% — his grounded Spin Attack, submotion 308 — while the offset
// sent that state to his aerial one.
//
// The offset survives only as a fallback for a character with no table.
//
// Measured against the offset: over the first 400 replays, the tables fixed
// 1,303 labelled hits — 1,282 of them hits nothing had explained — and broke
// none, while 5 right answers and 15 wrong ones went unresolved. On replays
// 401-600 they fixed 675 more, broke one and lost four. Five of the nine
// right answers lost are Mario's and Dr. Mario's aerial neutral B (state
// 344): a fireball or pill that hits on the frame it appears, counter 14,
// never shows up in the replay's item list, and the offset only credited
// those by reading the Cape's timing into that state. The other four, and the
// one broken, are a special now read from its real data that was on an
// active frame beside the victim without hitting anything, tying with the
// real attacker or claiming a projectile's hit.
//
// Universal moves (jabs, tilts, smashes, aerials, grabs, throws) are NOT
// looked up this way; they have their own state ids and are handled by
// UNIVERSAL_MOVE_KEYS above, which takes precedence.
const SPECIAL_STATE_OFFSET = 47;

const UNIVERSAL_KEYS = new Set(Object.values(UNIVERSAL_MOVE_KEYS).flat());

// Every special entry in the vendored data sits at subaction 295 or above —
// state 342 or above under the old offset — so no real special lookup falls
// below this.
const LOWEST_SPECIAL_STATE = 342;

/** The subaction a character's special action state plays, or null for a state that isn't one. */
function specialSubaction(characterName, actionStateId) {
  const table = specialStates.characters[characterName]?.states;
  if (table) return table[actionStateId] ?? null;
  // Without this guard the offset lookup was also reached by every
  // non-special state, and three of them landed on real entries: grab, dash
  // grab and pummel (subactions 242, 243, 245) surfaced as states 289, 290
  // and 292 — which libmelee names CAPTURE_WAIT_KIRBY, THROWN_KIRBY_STAR and
  // THROWN_KIRBY, a player being swallowed or spat out by Kirby, with no
  // hitbox of their own. The decomp tables list only a character's own
  // states, so they can't do that at all.
  return actionStateId >= LOWEST_SPECIAL_STATE ? actionStateId - SPECIAL_STATE_OFFSET : null;
}

// character -> subactionIndex -> move entry, for special moves only.
const specialsBySubaction = new Map();
function getSpecialEntry(characterName, actionStateId) {
  const subaction = specialSubaction(characterName, actionStateId);
  if (subaction === null) return null;
  const moves = movesFor(characterName);
  if (!moves) return null;
  let index = specialsBySubaction.get(characterName);
  if (!index) {
    index = new Map();
    for (const [key, move] of Object.entries(moves)) {
      if (UNIVERSAL_KEYS.has(key)) continue;
      if (typeof move?.subactionIndex !== "number") continue;
      index.set(move.subactionIndex, move);
    }
    specialsBySubaction.set(characterName, index);
  }
  return index.get(subaction) ?? null;
}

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
  const moves = movesFor(characterName);
  if (!moves) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  let min = Infinity;
  let max = 0;
  for (const move of entries) {
    for (const hitbox of move?.hitboxes ?? []) {
      if (typeof hitbox?.damage !== "number") continue;
      min = Math.min(min, hitbox.damage);
      max = Math.max(max, hitbox.damage);
    }
  }
  if (max > 0) return { min: min === Infinity ? max : min, max };
  // Moves the vendored data has nothing for — see the getup and ledge supplement below.
  return getSupplementalDamageRange(characterName, actionStateId);
}

/**
 * General version of getPummelHitFrame: every real hit-frame window
 * (there can be several, for multi-hit moves like Jigglypuff's dair or
 * Fox's fair) for whatever move a character's *current* action state
 * corresponds to — a universal ground/aerial attack or throw (looked up by
 * state ID via UNIVERSAL_MOVE_KEYS), a character-specific special (looked
 * up directly by its own hex state ID, the same key format framedata.json
 * already uses for those moves), or a confirmed alias to another state
 * that has the real data (see SPECIAL_STATE_OFFSET).
 *
 * @returns {{ totalFrames: number, start: number, end: number }[]}
 */
export function getMoveHitFrameWindows(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return [];
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  const windows = [];
  for (const move of entries) {
    if (!move?.hitFrames?.length) continue;
    for (const { start, end } of move.hitFrames) {
      windows.push({ totalFrames: move.totalFrames, start, end });
    }
  }
  // Moves the vendored data has nothing for — see the getup and ledge supplement below.
  return windows.length ? windows : getSupplementalHitFrameWindows(characterName, actionStateId);
}

// Floor (getup) and edge (ledge) attacks are absent from the vendored frame
// data for every character. Two sources fill in their timing, SSBWiki first:
//
// - SSBWiki's per-move Melee pages, read by scripts/fetch-ssbwiki-getup-ledge.mjs
//   with the page revision recorded for every entry. The wiki numbers frames
//   exactly as the replays count them: on 589 real hits from these moves, the
//   attacker's action counter on the damage frame was inside the wiki's window
//   every time, none a frame early or late.
// - libmelee's frame-by-frame recording of the running game
//   (scripts/extract-libmelee-getup-ledge.mjs), for the 52 moves the wiki has
//   no page for — all of Sheik's, Kirby's, Pikachu's and Roy's, Falco's and
//   Jigglypuff's floor attacks, and more. It numbers frames the same way: of
//   the 51 of these moves both sources have, they agree on 50, and on the one
//   they don't (Pichu's fast edge attack) the wiki's window is used.
//
// Damage comes from SSBWiki: the move's own page, or, for a move without
// damage there, the damage its character's page lists in the moveset table —
// except where the game's own replays show that table is incomplete
// (MEASURED_DAMAGE below).
//
// The states are confirmed both by libmelee's action names and by the move
// the game records on real hits.
//
// Measured with the SSBWiki pages filled in: over the first 400 replays, 511
// labelled hits went from wrong or unresolved to right (500 of them
// previously unresolved), against 6 new wrong answers and 1 right answer
// lost; on replays 401-600 they added 253 right answers and cut 7 wrong ones.
//
// Measured with libmelee's windows and the moveset-table damage added: over
// the first 400 replays, 151 labelled hits went from unresolved to right and
// none broke, against 2 new wrong answers — hits of 2.0% and 2.6% credited to
// a getup attack that deals 6-8%, which only the damage check's allowance for
// staling lets through. On replays 401-600, 86 more went right and none went
// wrong; the 2 right answers lost there were Samus's back floor attack
// dealing 8% on its first hit, where her moveset table lists only 6%.
// Replays outside both slices confirmed the 8% (MEASURED_DAMAGE below); with
// it corrected, those two came back right and nothing else changed on either
// slice.
const SUPPLEMENTAL_STATE_MOVES = {
  187: "floor_attack_back", // GROUND_ATTACK_UP: getting up from lying face up
  195: "floor_attack_front", // GETUP_ATTACK: getting up from lying face down
  257: "edge_attack_fast", // EDGE_ATTACK_QUICK: under 100%
  256: "edge_attack_slow", // EDGE_ATTACK_SLOW: 100% and over
};

// The timing entry for a move the vendored data lacks: SSBWiki's page for
// it, else libmelee's recording.
function supplementalTiming(characterName, actionStateId) {
  const move = SUPPLEMENTAL_STATE_MOVES[actionStateId];
  if (!move) return null;
  for (const source of [ssbwiki.characters, libmelee.characters]) {
    const entry = source[characterName]?.[move];
    if (entry?.windows?.length && entry.totalFrames) return entry;
  }
  return null;
}

/** Hit windows for a move the vendored data lacks, in getMoveHitFrameWindows' shape. */
function getSupplementalHitFrameWindows(characterName, actionStateId) {
  const entry = supplementalTiming(characterName, actionStateId);
  return entry ? entry.windows.map(({ start, end }) => ({ totalFrames: entry.totalFrames, start, end })) : [];
}

// Where a move's own SSBWiki page gives no damage and the game's replays show
// the damage its character's moveset table lists is incomplete. Samus's back
// floor attack deals 8% on its first hit and 6% on its second, where the table
// says only 6% (the move's page says it needs hitbox data). Measured with
// scripts/probe-getup-damage.mjs on replays 601-5362, outside both scored
// slices: counter 19-20, 8.00% x19 and 7.76% x2 (8% staled once); counter
// 28-29, 6.00% x4. Her other floor and edge attacks match their table values.
const MEASURED_DAMAGE = {
  Samus: { floor_attack_back: { min: 6, max: 8 } },
};

/** Damage range for a move the vendored data lacks: its SSBWiki page, else what the replays measure, else the character page's moveset table. */
function getSupplementalDamageRange(characterName, actionStateId) {
  const move = SUPPLEMENTAL_STATE_MOVES[actionStateId];
  if (!move) return null;
  const damage =
    ssbwiki.characters[characterName]?.[move]?.damage ??
    MEASURED_DAMAGE[characterName]?.[move] ??
    ssbwiki.movesetTables?.[characterName]?.damage?.[move];
  return damage?.min != null && damage?.max ? { min: damage.min, max: damage.max } : null;
}
