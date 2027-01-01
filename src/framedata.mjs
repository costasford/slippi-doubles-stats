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
import ssbwikiMoves from "./data/framedata-ssbwiki-moves.json" with { type: "json" };
import libmelee from "./data/framedata-libmelee.json" with { type: "json" };
import ssbwikiLanding from "./data/framedata-ssbwiki-landing.json" with { type: "json" };
import ssbwikiStates from "./data/framedata-ssbwiki-states.json" with { type: "json" };
import libmeleeStates from "./data/framedata-libmelee-states.json" with { type: "json" };
import moveReach from "./data/move-reach.json" with { type: "json" };
import spentSpan from "./data/spent-span-moves.json" with { type: "json" };
import hitLists from "./data/hit-lists.json" with { type: "json" };
import specialStates from "./data/special-states.json" with { type: "json" };
import disc from "./data/framedata-disc.json" with { type: "json" };
import animationLengths from "./data/animation-lengths.json" with { type: "json" };
import { gotoFold, scriptClockRule } from "./scriptClock.mjs";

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

// Sends both damage lookups back to the vendored transcription, in the shape
// of SDS_DISABLE_METHODS in resolveAttacker.mjs. Scoring one source against
// the other means running the same corpus twice, and swapping the data file
// between passes cannot be done while a pass is running; a switch can, so the
// two passes run side by side and their error lists diff directly.
const DISC_DISABLED = process.env.SDS_DISABLE_DISC === "1";

/**
 * The hitboxes the game's own file creates for this move, where they are known.
 *
 * framedata.json records the subactionIndex every move was read from, and the
 * disc data is keyed the same way, so a move can be looked up in the game's
 * own script rather than in somebody's transcription of it.
 *
 * Over the 745 moves both describe, the two agree on damage for 705. Every
 * one of the 40 that differ disagrees about how many hitboxes there are, never
 * about what a hitbox deals, and the vendored list is the larger every time:
 * every damage the game creates is already in it, 40 times out of 40. So
 * preferring the disc here can only withdraw a candidate damage, never lose
 * one the game really deals — which is why three runs of the instance-truth
 * harness came back identical to the cell.
 *
 * 39 of the 40 are the transcription running past the end of a subaction's
 * script into later ones: its aerial Judge at subaction 306 reads 2/4/6/8/3,
 * which is subactions 306 to 310 taken one damage each, where Judge deals the
 * same damage airborne as grounded and both sources agree grounded is
 * 2, 4, 6, 8, 3, 12, 14, 4, 32. The disc returns exactly that. The fortieth is
 * Ness's yo-yo down smash, three subactions under one animation name, which
 * the vendored data unions and the game gives separate action states.
 * See scripts/diff-hitbox-data.mjs and docs/hitbox-data-from-the-disc.md.
 *
 * Only damage and the fields beside it come from here. Hit windows do not:
 * they would have to be derived from the same scripts' timers, and that needs
 * the command that clears a hitbox, which the decompilation has not named.
 */
/**
 * Every damage a move's hitboxes deal, including the ones they change to.
 *
 * A hitbox does not have to keep the damage it was created with. Command 12
 * sets a live hitbox's damage to something else (ftAction_8007162C), which is
 * how a clean hit becomes a late one, and the extraction splits the window
 * there so each stretch of frames carries what the hitbox dealt over it. Six
 * moves in the cast do this, and the second figure is in no other source: the
 * vendored data reads the command as a window boundary -- its windows for
 * Link's up aerial are 5-7 and 8-49, exactly where the damage changes -- and
 * then keeps only the damage the hitbox started with.
 *
 * Confirmed on the frames and figures of real hits over replays 600-999:
 *
 *   Link up aerial      16% at counter 5, 12% at 19
 *   Young Link up air   15% at 5, 6, 7;  12% at 9, 11, 13, 14, 16, 21, 32
 *   Link down aerial    22% at 15;       19% at 19, 21, 24, 25, 30, 39
 *   Young Link dair     14% at 13, 14;   17% at 18 through 36
 *
 * Every one of those late figures is exact and none of them is in the vendored
 * data. Yoshi's dash attack and Kirby's down smash are the other two and
 * neither turned up a late hit in 400 games, so they rest on the command
 * alone; the command is not in doubt, only how often those two moves land
 * late.
 */
function discDamages(characterName, move) {
  const hitboxes = discHitboxes(characterName, move);
  if (!hitboxes) return null;
  const damages = new Set();
  for (const hitbox of hitboxes) {
    // What a hitbox deals is what it carries while it is out, which is not
    // always what it was created with. Kirby's neutral aerial is created at
    // 12% and adjusted before the hitbox is ever live, so its windows carry
    // 10, 8 and 6 and the 12 never touches anybody; offering it would be
    // offering a damage the move cannot deal.
    const windows = (hitbox.windows ?? []).filter((window) => typeof window?.damage === "number");
    if (windows.length) {
      for (const window of windows) damages.add(window.damage);
      continue;
    }
    if (typeof hitbox?.damage === "number") damages.add(hitbox.damage);
  }
  return damages.size ? [...damages] : null;
}

function discHitboxes(characterName, move) {
  if (DISC_DISABLED) return null;
  const index = move?.subactionIndex;
  if (index == null) return null;
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  const entry = character?.[index];
  return entry?.hitboxes?.length ? entry.hitboxes : null;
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

/**
 * The damage a character's pummel deals, as a {min, max} range in
 * getMoveDamageRange's shape, or null where the data has none. Pummelling
 * (state 217) isn't a state getMoveDamageRange reads. Every character's is 3%
 * in the vendored data, as on each "<Character> (SSBM)/Pummel" page and in
 * each "<Character> (SSBM)" moveset table
 * (src/data/framedata-ssbwiki-pummels.json).
 */
export function getPummelDamageRange(characterName) {
  let min = Infinity;
  let max = 0;
  for (const hitbox of movesFor(characterName)?.pummel?.hitboxes ?? []) {
    if (typeof hitbox?.damage !== "number") continue;
    min = Math.min(min, hitbox.damage);
    max = Math.max(max, hitbox.damage);
  }
  return max > 0 ? { min, max } : null;
}

// The damage a throw's release deals the thrown player. It isn't a hitbox:
// the vendored data keeps it in each throw's `throw` field, with the release's
// angle and knockback.
const THROW_MOVE_KEYS = { 219: "fthrow", 220: "bthrow", 221: "uthrow", 222: "dthrow" };

/** The damage the throw in this (throw) action state deals on release, or null. */
export function getThrowReleaseDamage(characterName, throwState) {
  const move = movesFor(characterName)?.[THROW_MOVE_KEYS[throwState]];
  if (typeof move?.throw?.damage === "number") return move.throw.damage;
  // A command grab lets go the same way. Falcon Dive catches somebody and then
  // goes off, and the going off is a throw release: subaction 310 is
  // SpecialHiThrow. The vendored data has carried its figure all along, in the
  // same `throw` field the four ordinary throws use -- 12%, which is what 26
  // measured hits come to, every one of them 12 times a stale factor: 10.92,
  // 9.96, 10.08, 10.20, 10.44, 9.12.
  //
  // This comment used to say subaction 310 "creates no hitbox in the game's own
  // files, so every rule that looks for one finds nothing". That was wrong, and
  // wrong in a way that sent section 2d of OUTSTANDING.md down a blind alley: it
  // creates no CREATE-hitbox, and a throw release is a different command
  // (SetThrowHitbox, id 34). Read off the disc, Falcon Dive's release is 12
  // damage at the Sakurai angle with the fire element, and Ganondorf's is 15 --
  // see getThrowHitboxes below, and the 17-for-17 agreement between these
  // vendored damages and the disc's.
  const special = getSpecialEntry(characterName, throwState);
  if (typeof special?.throw?.damage === "number") return special.throw.damage;
  // Donkey Kong throws the player on his shoulders from states of his own,
  // which the vendored data has no entry of any kind for; their damage comes
  // from his page's Kong Karry row (see the character-state supplement below).
  const state = ssbwikiStates.characters[characterName]?.[throwState]?.damage;
  return state && state.min === state.max ? state.min : null;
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

// The grab attack. It has its own lookups, getPummelHitFrame and
// getPummelDamageRange, because pummelling is not a state getMoveDamageRange
// reads -- and that left the general lookups blind to it. Anything asking
// "what can this state's move do" about a player who is pummelling got
// nothing back, which is how a Jigglypuff pummelling for 2.73 (3% staled
// once) went to the wrong player: the rule that would have recognised it
// could not see a window or a damage for state 217 at all.
const PUMMEL_STATE = 0xd9;

/** The ordinary move keys for a state: universal by state id, or a character's own state that plays a common attack animation. */
function universalKeys(characterName, actionStateId) {
  if (UNIVERSAL_MOVE_KEYS[actionStateId]) return UNIVERSAL_MOVE_KEYS[actionStateId];
  const common = specialStates.characters[characterName]?.commonStates?.[actionStateId];
  return (common && COMMON_SUBMOTION_MOVES[common]) ?? null;
}

// Where the vendored hit windows are wrong. scripts/audit-hit-windows.mjs reads
// the frame each move really hits on from the replays — the attacker's
// animation counter on the frame their hitlag starts — and
// scripts/compare-hit-windows.mjs sets SSBWiki's windows beside the vendored
// ones (src/data/framedata-ssbwiki-moves.json, each entry with its page
// revision). Both were run on replays 601-1400, outside the scored slices. For
// these moves the real hits side with SSBWiki:
// - Samus's forward aerial: all 289 real hits land on frames only SSBWiki
//   lists (4-5, 11-12, 18-19, 25-26, 30-31); the vendored data has them two
//   frames later, and a sixth hit.
// - Link's neutral aerial: the vendored data is missing its late hit, frames
//   6-39, where 23 of its 29 real hits land.
// - Ten looping moves whose vendored data carries one hit more at the end
//   than SSBWiki's page, and not one real hit lands on it: Captain Falcon's up
//   aerial (948 hits), Mario's (907) and Dr. Mario's (87) down aerials,
//   Jigglypuff's (2,414) and Peach's (234) down aerials, Samus's up aerial
//   (205), Pikachu's down smash (213), Bowser's down smash (77), Mewtwo's
//   neutral aerial (64) and Ness's forward aerial (67). Moves with fewer than
//   50 real hits keep the vendored data, whichever way the pattern points.
// Where the sources disagree the other way — the wiki's page wrong, or its
// frame strip one the fetch can't read — the vendored data stays.
const SSBWIKI_WINDOW_MOVES = {
  Samus: ["fair", "upair"],
  Link: ["nair"],
  "Captain Falcon": ["upair"],
  Mario: ["dair"],
  "Dr. Mario": ["dair"],
  Jigglypuff: ["dair"],
  Peach: ["dair"],
  Pikachu: ["dsmash"],
  Bowser: ["dsmash"],
  Mewtwo: ["nair"],
  Ness: ["fair"],
};

// The same for special moves, keyed by subaction, each checked against the
// frames real hits land on in replays 601-1400:
// - Jigglypuff's Rest (subactions 323-326: grounded and aerial, each facing
//   way) hits on frame 1 — SSBWiki, "Jigglypuff (SSBM)/Down special",
//   revision 2040013: a one-frame hitbox, then 248 frames of lag — where the
//   vendored data says frame 2, so move timing could never see a Rest. All 918
//   real Rest hits landed on frame 1.
// - Mario's grounded Cape (subaction 297) hits on frames 12-14 (SSBWiki,
//   "Mario (SSBM)/Side special", revision 2057859, and libmelee agree); the
//   vendored data starts it a frame late, and 25 real hits landed on frame 12.
// - Fox's Firefox and Falco's Fire Bird once they launch (subaction 309): the
//   vendored entry has the damage, 14% and 16%, but no window at all. The
//   hitbox is out the whole way — 30 frames for Fox, 22 for Falco (SSBWiki,
//   "Fox (SSBM)/Up special" and "Falco (SSBM)/Up special", revisions 2016029
//   and 1925443; libmelee has it on
//   every frame) — and real hits land on every counter of the state from 0:
//   556 of Fox's over 0-29, 66 of Falco's over 0-21.
// - Donkey Kong's aerial Spinning Kong (subaction 332): libmelee has it out on
//   frames 2-5 and 11-66, and so do the replays — 74 of its 681 real hits land
//   on frames 2-3, before the vendored data's first window.
// - The Ice Climbers' aerial Squall Hammer (subaction 299) hits on frames 12,
//   14, 17, 20, 23, 27, 31, 35, 41, 47 and 55 (libmelee); the vendored data
//   lists only 12 and 15, and all 22 real hits land on libmelee's frames.
// - Falcon Dive and Flame Choke, once they have caught somebody (subaction
//   310, SpecialHiThrow, action state 356). The catch goes off, and the going
//   off is a throw release rather than a hitbox: the subaction creates none in
//   the game's own files, so the vendored entry has no window and every rule
//   looking for an active frame found nothing. Its damage was there all along
//   in the same `throw` field the four ordinary throws use, 12% for Captain
//   Falcon and 15% for Ganondorf, and 26 declined hits came to exactly 12
//   times a stale factor: 10.92, 9.96, 10.08, 10.20, 10.44, 9.12.
//   The frame comes from the replays, the way the getup and ledge windows do:
//   over 300 replays, all 29 of Captain Falcon's and all 4 of Ganondorf's land
//   on counter 0, the first frame of the throw.
const SPECIAL_WINDOW_CORRECTIONS = {
  "Captain Falcon": { 310: { totalFrames: 59, hitFrames: [{ start: 0, end: 0 }] } },
  Ganondorf: { 310: { totalFrames: 59, hitFrames: [{ start: 0, end: 0 }] } },
  Jigglypuff: Object.fromEntries([323, 324, 325, 326].map((sub) => [sub, { totalFrames: 249, hitFrames: [{ start: 1, end: 1 }] }])),
  Mario: { 297: { totalFrames: 35, hitFrames: [{ start: 12, end: 14 }] } },
  Fox: { 309: { totalFrames: 30, hitFrames: [{ start: 0, end: 29 }] } },
  Falco: { 309: { totalFrames: 22, hitFrames: [{ start: 0, end: 21 }] } },
  "Donkey Kong": { 332: { totalFrames: 81, hitFrames: [{ start: 2, end: 5 }, { start: 11, end: 66 }] } },
  "Ice Climbers": { 299: { totalFrames: 78, hitFrames: [12, 14, 17, 20, 23, 27, 31, 35, 41, 47, 55].map((f) => ({ start: f, end: f })) } },
};

// window-sources (20 Nov 2026; OUTSTANDING.md 7a, "The lookups' windows against their sources -- built";
// SDS_NO_WINDOW_SOURCES=1 turns it off): the states whose vendored windows (src/data/framedata.json, the byte-for-byte
// slippi-js copy, not edited) describe no attack hitbox of the state's own, read by the 49 first-loop disagreements'
// read (the census .cache/debug/gw343/loop-census.mjs, its script simulator against these lookups; the workflow
// wf_05b82837-6d5, its readers' every finding put to a skeptic, .cache/debug/lastframe/wf-result.txt). Each script was
// read off the v1.02 disc (scripts/dump-subaction.mjs) and the code at doldecomp/melee 2f8eab8; each state's frames at
// the disputed counters counted over the 5,651 four-player games with a record, 1,500 native and 4,151 older with
// their sidecars grafted (.cache/debug/lastframe/hits.mjs, tally-all.txt: his first frames there, his fresh unhurt
// freezes, the record's landings under his instance). getMoveHitFrameWindows gives them no window; their damage
// ranges are left as they stand, not read.
const NO_HITBOX_STATES = {
  // SpecialAirLw (subaction 320): its script makes no hitbox, its code only an absorb capsule (ftColl_CreateAbsorbHit,
  // ftgamewatchspeciallw.c); the vendored 39, 40 and 41: 8 first frames at each, none landed. And SpecialAirLwCatch
  // (321): no hitbox either; its vendored 2-10 and 11-22 are the first two windows of the Shoot scripts (319, 322),
  // which make them -- a misplaced transcription, inferred; no frame of it at a disputed counter in the census.
  "Mr. Game & Watch": [378, 379],
  // SpecialAirLw (325), the aerial Counter's stance: its script makes no hitbox, its code a counter capsule
  // (ftColl_8007B1B8, ftmarsspeciallw.c), the counterattack's hitboxes 372's (vendored 3-9). Marth's vendored 32-33:
  // 843 and 816 first frames, none landed; Roy's 23-24 (the same code): 4 and 4, none. The Counter's catch reads its
  // states, not a window (staleMoves.mjs SHIELD_CATCHES, caughtOnSpecialShield; checked before this was built).
  Marth: [371],
  Roy: [371],
  // SpecialAirNStart (346, subaction 300) and SpecialAirNEnd (350, 304): neither script makes a hitbox; 346's code
  // spawns the held Shadow Ball (it_802C5000, ftMt_SpecialAirNStart_Anim) and 350's lets it go
  // (ftMt_SpecialN_ReleaseShadowBall, it_802C53F0, ftMt_SpecialAirNEnd_Anim), an item. 346's vendored 13-15: 181, 181 and 179 first
  // frames, none landed; 350's 12-15 (Confusion's 305 and 306 windows, a shifted transcription, inferred): 20 to 23
  // each, none.
  Mewtwo: [346, 350],
  // SpecialAirSEnd (348, subaction 302): no hitbox in its script, none in its code: Din's Fire, an item, is spawned
  // in the Start and Loop states (it_802C3BAC) and gone before this one is entered (ftZd_SpecialAirSLoop_Anim enters it
  // as x222C reaches 0); its vendored 18: 4 first frames, none landed.
  Zelda: [348],
};
// And a supplemental move whose SSBWiki window is a frame early: Pichu's fast edge attack (257), SSBWiki 21-24
// (revision 1930678), libmelee's recording of the running game 22-24, and the disc's script (PlPc.dat subaction 222)
// waiting to 22, making its two 8s, waiting 3 and clearing at 25: out 22-24, as Pikachu's is. The one move the two
// sources disagree on (the supplement's comment below); no Pichu frame at counter 21 in the census: read off the
// script. src/data/framedata-libmelee.json's own source line ("Used only where SSBWiki has no page for the move") no
// longer holds for this one move, left as extracted.
const LIBMELEE_TIMING_FIRST = { Pichu: ["edge_attack_fast"] };
const windowSources = () => process.env.SDS_NO_WINDOW_SOURCES !== "1";

// charge-windows (21 Nov 2026; OUTSTANDING.md 7a, "The charge loops' vendored windows are no hitbox -- built";
// SDS_NO_CHARGE_WINDOWS=1 turns it off): the charge loops the script-clock census (.cache/debug/gw343/loop-census.mjs)
// marked cycling whose lookups are the vendored file's hitFrames, not the extractor's -- a Marth's and a Roy's Shield
// Breaker loops, SpecialNLoop (342, subaction 296) and SpecialAirNLoop (346, 300), vendored 19-20 and 11-12, and a
// Jigglypuff's Rollout charge, SpecialNLoop and SpecialNFull (348 and 349, subactions 302 and 303) and their aerial
// pair (356 and 357, 310 and 311), vendored 29-48 and 21-40. No script of the eight makes a hitbox, nor do the Starts
// that enter them carry one in (read off the v1.02 disc, scripts/dump-subaction.mjs: no create in any); nor does their
// code (doldecomp/melee 2f8eab8: ftmarsspecialn.c, whose functions a Roy's table runs too, ftemblem.c, sets the damage
// of enabled hitboxes only in its End Anims, inlineA0; ftpurinspecialn.c enables its capsule only in the Release Anims,
// ftPr_SpecialS_8013D8E4, the roll, and enters each of her four at animation speed 0, the Starts' switches and the
// ground-air changes alike, so her scripts, written to clear every four frames, run their frame-0 commands once on each
// entry and stand still). Counted before this was built over every four-player game with one of the three, 1,040
// native, 242 of the second set and 3,856 older with their sidecars grafted (.cache/debug/cyc/count.mjs, tally.txt; its
// window columns reproduce only with this switch set): 219,895 frames in the eight, the lookups' windows out on 4,133
// (a Marth's and a Roy's alone: a Jigglypuff's counter is 0 on every one of her 156,688), and on none of the 219,895 a
// fresh unhurt freeze of his, a landing the record puts under his instance or a victim hurt whose lastHitBy names him.
// Their damage ranges, the vendored 7 (a Marth's), 6 (a Roy's) and 10, left as they stand, as window-sources left its
// states'; their lengths kept (getMoveWindowsTotal). A Kirby's copies of the two loops carry no windows to drop.
const CHARGE_NO_HITBOX_STATES = { Marth: [342, 346], Roy: [342, 346], Jigglypuff: [348, 349, 356, 357] };
const chargeWindows = () => process.env.SDS_NO_CHARGE_WINDOWS !== "1";

// last-frame (20 Nov 2026; OUTSTANDING.md 7a, "A window read on its animation's last frame -- built";
// SDS_NO_LAST_FRAME=1 turns it off): where a counter falls in a state's windows. A lookup's totalFrames is slippi-js's
// (src/data/framedata.json), the last counter a state that ends at its animation's end shows -- its figatree's frames
// less one on 847 of the 875 states with windows and a figatree since window-sources (854 of 882 in the read, before
// it; the commit review's count) -- not the period the counter repeats by, so `counter % totalFrames` folded the
// animation's last frame, a frame the game hit-checks, onto 0: a window that holds frame 0 and closes earlier read out
// there (Fox's and Falco's shine start, 360 and 365, at counter 3: 107,362 frames over 5,651 games with no landing of
// the shine, where the frames both readings call out land on a half to a quarter), and a hitbox its script never
// clears, run by discWindows only to totalFrames - 1, read not out where the game has it out (a Sheik's 349 and 352 at
// 24, a Peach's 369 at 15: real landings there). The counter is the fighter's cur_anim_frame, its animation object's
// curr_frame (Slippi's SendGamePostFrame.asm at d0ce23a; ft/ftanim.c, sysdolphin/baselib/aobj.c at doldecomp/melee
// 2f8eab8): a looping animation wraps it by L, the figatree's frames, as it reaches L; one that does not stops at the
// first step that reaches or passes L (HSD_AObjInterpretAnim sets no frame: at L for a state stepping whole frames from
// a whole start, every case met), and a state ending there changes in Fighter_procAnim, before that frame's hit checks,
// so its last counter is L - 1 (the read, OUTSTANDING.md 7a, "The 49 first-loop window disagreements, read"). So the
// counter is read here against L and the loop bit off the disc (src/data/animation-lengths.json, by
// scripts/read-animation-lengths.mjs): looping, by L; not, as it stands up to L -- a non-looping state shows L only
// where its animation stopped while the state goes on (a Sheik's 349 and 352, a Zelda's 353, a Bowser's 362; nothing
// above L over 117 native-record games, .cache/debug/lastframe/wf/totalframes/counter-range.txt), and its script runs
// on there: a Bowser's 362 makes its 21 on script frame 32, its L, and lands it at counter 32 (3 hits over 13 Bowser
// games, the build's code review, wf_de886cac-4f4) -- and above L, never seen in a state with windows, as L; a reader
// stepping a frame on (counterOneFrameOn) meets L the same way. A window its script never closes runs to L, where
// discWindows ran it to totalFrames - 1, but only where that old end already reached it, so no state gains a window,
// and totalFrames is as it was on all 1,092 states with windows (the review; .cache/debug/srcfix/totals-check.txt): 26
// open windows run on, a Sheik's 349 and 352 to 25, a Link's 65 to 40. A state with no length read, and a pass clock's
// state (src/scriptClock.mjs: a Mr. Game & Watch's 343, a Mewtwo's 48, whose script frames run past L), keep the fold
// by totalFrames; a goto clock's (charge-clock: a Mewtwo's 342, 343, 347 and 348 and a Kirby's 501, 502, 506 and 507)
// folds its script frame by the goto's period, 72 + (s - 72) mod 5 past 77, whatever SDS_NO_LAST_FRAME says, an
// unclocked post's raw counter the same (src/scriptClock.mjs's charge-clock note). Nana's animations carry no figatree
// of their own (their entries' size 0: she plays Popo's), so she is read at the Ice Climbers' lengths where hers are
// not read.
const lastFrame = () => process.env.SDS_NO_LAST_FRAME !== "1";
function animationEntry(characterName, actionStateId) {
  const table = animationLengths.characters;
  return table[characterName]?.[actionStateId] ?? (characterName === "Nana" ? table["Ice Climbers"]?.[actionStateId] : undefined) ?? null;
}

/** Where a counter falls in an action state's windows, whose totalFrames is the one given (last-frame, above). */
export function windowFrame(characterName, actionStateId, counter, totalFrames) {
  // A goto clock (charge-clock, src/scriptClock.mjs) folds its own script frame by the goto's period, chosen by
  // character and state alone, so an unclocked post's raw counter takes the same fold.
  const clock = scriptClockOn() ? scriptClockRule(characterName, actionStateId) : null;
  if (clock?.kind === "goto") return gotoFold(clock, counter);
  if (lastFrame() && !clock) {
    const entry = animationEntry(characterName, actionStateId);
    if (entry) {
      const [length, loops] = entry;
      if (loops) return counter % length;
      return counter > length ? length : counter;
    }
  }
  return totalFrames ? counter % totalFrames : counter;
}

/** The last frame of a window its script never closes: the animation's length (last-frame, above), else totalFrames - 1. */
export function openWindowEnd(characterName, actionStateId, totalFrames) {
  const entry = lastFrame() ? animationEntry(characterName, actionStateId) : null;
  return entry ? entry[0] : (totalFrames ?? 0) - 1;
}
const scriptClockOn = () => process.env.SDS_NO_SCRIPT_CLOCK !== "1";

// Where a move's hit windows come from the game's own script rather than from
// a transcription of it, by character and action state.
//
// State 48 is the rapid jab loop, and it is where a transcription that reads a
// script once is least able to describe the move, because the loop is the
// move. Nine characters have one. For eight of them the vendored data lists a
// single window, the first, where running the script out finds five or six.
// Sheik is the ninth: the vendored data already has all six of hers and the
// script reproduces them exactly, which is the control -- where the
// transcription read the whole loop, the two sources agree.
//
// Measured over replays 600-1399, outside both scored slices, on the 309 hits
// that landed while the attacker was in state 48. Every one of them falls
// inside a window the script produces, for every character that has any:
//
//   Captain Falcon  54 hits at counters 4, 5, 12, 20, 21, 28, 29, 35, 36
//                   script 4-5, 12-13, 20-21, 28-29, 35-36 covers 54 of 54
//                   vendored 4-5 covers 18
//   Fox              9 hits at 2, 9, 16, 23, 24, 30     script 9 of 9, vendored 2
//   Falco            9 hits at 2, 9, 16, 23, 30         script 9 of 9, vendored 3
//   Young Link       8 hits at 2, 9, 16, 23, 30         script 8 of 8, vendored 2
//   Sheik          229 hits at 2, 3, 8, 9, 14, 15, 20, 21, 26, 27, 32, 33
//                   both sources cover all 229
//
// Link is here on his script rather than on his own hits, which the 800
// replays hold none of: his rapid jab is the same subaction as Young Link's,
// with the same windows and the same animation length, and Young Link's is
// confirmed.
//
// Kirby, Mewtwo and Game & Watch are deliberately left out. No hits were
// observed for any of them, and each differs from the vendored data in a way
// that wants its own evidence: Kirby's and Mewtwo's script windows sit one
// frame earlier throughout, and Game & Watch's script runs 63 frames against
// an 11-frame animation, so which number the action state counter wraps by is
// an open question rather than a detail. *(Answered since, 14 Nov 2026,
// measured, not built: his 343's counter wraps by the animation, 11 to 0 on all
// 20 wraps of his 9 runs over every four-player Mr. Game & Watch game of both
// sets, his figatree's 12 frames, while his script runs on across the wraps --
// his fresh freezes there at its hitboxes' frames in script time, 5, 14, 23, 32,
// 41, 50 and 59 and, its second pass begun on a wrap at 72, 78, at counters 5,
// 2, 11, 8, 5, 2, 11 and 6 (and a 23 at 11 in another run) -- so no modulus of
// the counter places his windows, and the disc's 62, which the lookups take for
// him whatever this list leaves out, holds 3 of his 9 fresh freezes in 343 on
// the frame. OUTSTANDING.md 7a, "A rapid jab ended on its loop's wrap renews the
// instance -- built", its "Not built"; .cache/debug/rapid-wrap/verify/
// skeptic-record-N6/gw-wrap-scan.txt.)* *(Built since, 14 Nov 2026: his 343's
// windows, and a Mewtwo's rapid jab's, placed by the script's own clock, which
// src/scriptClock.mjs puts on the posts (script-clock); OUTSTANDING.md 7a, "A
// looping script's windows read by its own clock -- built".)*
//
// State 355 is the grab at the start of Falcon Dive and Flame Choke
// (SpecialHiCatch), and it is the clearest case in the cast. Over the same
// replays, 118 hits of Captain Falcon's landed on counters 1, 2 and 15, 116
// of them on 1; the windows in use are 3-4 and cover none of them, and the
// script says 1-2. Ganondorf's 97 hits landed on counters 2, 6, 10 and 14,
// 23 to 27 on each; the windows in use are 4, 8 and 12 and cover none of
// them, and the script says 2, 6, 10 and 14 -- every hit, to the frame.
// Both were two frames late and unusable for these moves.
const DISC_WINDOW_MOVES = {
  "Captain Falcon": [48, 355],
  Fox: [48],
  Falco: [48],
  Sheik: [48],
  Link: [48],
  "Young Link": [48],
  Ganondorf: [355],
};

/**
 * The windows the game's own script produces for this move.
 *
 * A window is the frames between a create-hitbox command and the clear that
 * ends it, run against the script's own timers (see
 * scripts/extract-hitboxes.mjs). The modulus that isOnHitFrame wraps the
 * action state counter by has to hold all of them: for eight of the nine
 * rapid jabs the script stops just short of the vendored animation length and
 * that length is right, but Game & Watch's script runs 63 frames against an
 * 11-frame animation, because his animation loops several times over one pass
 * of the script. Taking whichever is longer keeps the wrap from cutting a
 * window off, and never shortens one that was already right. *(But his counter
 * wraps by the animation, 11 to 0 -- its figatree's 12 frames, 11 the counter's
 * last and slippi-js's totalFrames; the script's pass 72 with its wait -- so no
 * modulus of it places his windows: read since, 14 Nov 2026, and his windows
 * placed by the script's own clock instead, src/scriptClock.mjs, script-clock.)*
 */
function discWindows(characterName, move, actionStateId = null) {
  const index = move?.subactionIndex;
  if (index == null) return null;
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  const hitboxes = character?.[index]?.hitboxes;
  if (!hitboxes?.length) return null;
  const frames = new Set();
  // A hitbox still out when the script stops runs to the end of the animation,
  // which the script does not state; the animation length is the only thing
  // that does. Dropping those windows instead would lose the move's whole
  // active stretch -- 285 of them across the cast, though none in the moves
  // wired below.
  const openEnd = (move.totalFrames ?? 0) - 1;
  // The open end run to the animation's last frame (last-frame, above), totalFrames left as it was: the length readers
  // read it as the state's last counter.
  const runTo = actionStateId == null ? openEnd : openWindowEnd(characterName, actionStateId, move.totalFrames);
  let lastForTotal = -1;
  for (const hitbox of hitboxes) {
    for (const { start, end } of hitbox.windows ?? []) {
      // Run on only where the old open end already reached the window (no window made where there was none).
      const last = end == null ? (start <= openEnd ? runTo : openEnd) : end;
      for (let f = start; f <= last; f++) frames.add(f);
      lastForTotal = Math.max(lastForTotal, end == null ? openEnd : end);
    }
  }
  if (!frames.size) return null;
  const sorted = [...frames].sort((a, b) => a - b);
  const totalFrames = Math.max(move.totalFrames ?? 0, lastForTotal + 1);
  const windows = [];
  for (const f of sorted) {
    const last = windows[windows.length - 1];
    if (last && f === last.end + 1) last.end = f;
    else windows.push({ totalFrames, start: f, end: f });
  }
  return windows;
}

/** A universal move's entry, with SSBWiki's windows where those are the right ones. */
function correctedMove(characterName, key, move) {
  if (!move || !SSBWIKI_WINDOW_MOVES[characterName]?.includes(key)) return move;
  const wiki = ssbwikiMoves.characters[characterName]?.[key];
  if (!wiki?.windows?.length || !wiki.totalFrames) return move;
  return { ...move, totalFrames: wiki.totalFrames, hitFrames: wiki.windows };
}

// A Nana's specials are the climbers' own: ftNn_Init_MotionStateTable (ftNana/ftnana.c) matches
// ftPp_Init_MotionStateTable (ftPopo/ftpopo.c) entry for entry, ftPp_MS_* = ftCo_MS_Count + i and ftPp_SM_* =
// ftCo_SM_Count + i (ftPopo/forward.h, all at doldecomp 2f8eab8), so her state s plays subaction 295 + (s - 341) and stales
// by Popo's move ids, the tables this project keys as "Ice Climbers" (src/data/special-states.json,
// src/data/move-ids.json). Keyed by "Nana" they missed: her lookups fell to SPECIAL_STATE_OFFSET, one subaction off
// (343 reading the Ice Shot's 9, 360 reading 359's windows, 341 and 359 none, 347 and 361 windows the decomp has none for),
// and moveIdOf gave null for every special, so exact damage never fitted one. Read by the workflow nana-specials-design
// (a reader and two skeptics, none refuting; .cache/debug/nana/map/); over the 115 Ice Climbers games, blinded as the
// harness asks, 37 answers change hands, all right to right, the same player. Her data stays her own
// (slippi-js's "Nana" entries, PlNn's in framedata-disc.json, which match Popo's at every special subaction with a hitbox),
// but for the climbers' one window correction, the aerial Squall Hammer's 299 (SPECIAL_WINDOW_CORRECTIONS, its frames the
// disc's for PlNn and PlPp alike), which her 345 now takes. Her 362, Belay's 16 on the ground, still reads no window: its
// subaction, 316, is right now, but the script never closes that hitbox (discOnlyEntry); her 365 reads it since belay-open. OUTSTANDING.md 7a,
// "A Nana's specials read by the climbers' table — built". SDS_NO_NANA_SPECIALS=1 turns it off.
const nanaSpecialName = (n) => (n === "Nana" && process.env.SDS_NO_NANA_SPECIALS !== "1" ? "Ice Climbers" : n);

/** A special move's entry, with its corrected windows where it has some. */
function correctedSpecial(characterName, move) {
  const fix = move ? SPECIAL_WINDOW_CORRECTIONS[nanaSpecialName(characterName)]?.[move.subactionIndex] : null;
  return fix ? { ...move, ...fix } : move;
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

// Luigi's taunt, which makes a hitbox (appeal-hitbox; SDS_NO_APPEAL_HITBOX=1 turns it off). PlLg.dat subaction 239,
// "Appeal", creates hitbox 0 on its frame 45 and clears it on 46: a 1, angle 280, knockback growth 100, weight-set 100,
// base 0, size 3.125 on bone 51 at no offset, normal, hit_grounded and hit_aerial both set -- read off the disc with
// scripts/dump-subaction.mjs and scripts/extract-hitboxes.mjs (6 Nov 2026, .cache/debug/build/figures-a/appeal-disc.txt),
// the very fields src/data/framedata-disc.json already carries at Luigi 239. The file has the hitbox; no state reached
// it, the taunt being a common state that neither UNIVERSAL_MOVE_KEYS nor special-states.json (a character's own states
// only) names, so no lookup here saw it. AppealR, 264, plays animation 239: the executable's common motion-state table
// (ftData_MotionStateList at 0x803C2800, read by scripts/lib/geometry.mjs's animationOf; .cache/debug/build/figures-a/
// appeal-anim.txt), its figatree 70 frames. AppealL, 265, plays 240, which Luigi's file leaves blank, and ftCo_800DEAE8
// (ftCo_AppealS.c, doldecomp/melee at 2f8eab8) enters AppealL only for a fighter facing left whose AppealL animation's
// entry is set (ftData_80085FD4(fp, anim_id)->x8; that x8 is the animation is inferred from 240 being blank) -- so 264
// alone, not the "264 and 265 both play 239" OUTSTANDING.md 2e, "The full run's 25 wrong, read -- not built", inferred:
// over all 318 Luigi games no Luigi is ever in 265, and each taunt holds 264 for 70 frames (find-taunt-all.txt, beside
// the others). The entry is discOnlyEntry's, its windows closed by the script, no loop. Read by the resolver's rules
// with the taunt's move id 1 let through (src/resolveAttacker.mjs, appealHitbox). Over those 318 games a fighter is hurt
// within 40 units of a Luigi on the taunt's frame 45 only in walk 3161 -- f7207 (truth P2, the record's), f7632 and
// f8268 (two victims) -- the target f7207 (2e, its class D). Built 6 Nov 2026, measured (arm f1) and made the default
// the same day, with the resolver's half of the switch (appealHitbox's note in src/resolveAttacker.mjs has the numbers).
const APPEAL_SUBACTIONS = { Luigi: { 264: 239 } };
const appealHitbox = () => process.env.SDS_NO_APPEAL_HITBOX !== "1";

/** The subaction a character's special action state plays, or null for a state that isn't one. */
function specialSubaction(characterName, actionStateId) {
  const appeal = appealHitbox() ? APPEAL_SUBACTIONS[characterName]?.[actionStateId] : undefined;
  if (appeal != null) return appeal;
  const table = specialStates.characters[nanaSpecialName(characterName)]?.states;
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
  const vendored = index.get(subaction);
  if (vendored) return vendored;
  return discOnlyEntry(characterName, subaction, actionStateId);
}

// What isOnHitFrame wraps an action state counter by when nothing says the
// animation loops. Every consumer of totalFrames uses it as a modulus and
// nothing else, so a number no counter reaches means "do not wrap" -- which is
// the honest reading for an entry whose animation length is not known. Wrapping
// by the last window's end instead would invent a second active stretch late in
// the move: Samus's grapple would read as on a hit frame again at counter 37.
const NO_KNOWN_LOOP = 1e6;

// A special state the disc has hitboxes for and the vendored file has no entry
// for at all.
//
// Everything here reaches the disc through a vendored move entry, for its
// subactionIndex and its animation length. Where the vendored file simply has
// no entry -- and for 64 special states across the cast it has none, though
// src/data/special-states.json names the subaction and the disc holds full
// hitbox data at it -- all of that was silently dropped: no windows, no
// element, and damage only if some other fallback happened to cover it. Samus's
// grapple is the clearest case. State 357 is subaction 311, AirCatch, two
// electric hitboxes dealing 4 over frames 9-27, and the lookups saw none of it;
// the 4 they did report arrived through the throw-release fallback, with no
// window and no element behind it.
//
// Only where the script says when every window closes. An unterminated window
// runs to the end of the animation, and the animation length lives in the
// vendored entry that by definition is missing here, so those cannot be placed
// and are left exactly as they were -- contributing nothing, as before.
//
// Checked against the replays before being wired in, because a join that only
// agrees with itself proves nothing: over 799 games outside both scored slices
// (scripts/probe-hit-counters.mjs) only 10 of the 64 occur at all, and of those
// with a terminated window, every observed hit fell inside it and on the disc's
// damage -- Samus's 8 hits all 4.00 at counters 9 to 16, Ganondorf's aerial
// Wizard's Foot 14 at counters 15 to 23 inside 15-34, Ness's up smash inside
// 14-31. The other 54 never appear in 799 games, mostly Kirby's copy abilities.
const discOnlyEntries = new Map();
// belay-open (24 Nov 2026; SDS_NO_BELAY_OPEN=1): a listed state whose script opens a window and never closes it, admitted
// as a disc-only entry where its animation's length is known and does not loop, the window then run to that length by
// last-frame's openWindowEnd. A Nana's Belay throw, 365 (subaction 319, PlNn.dat: a 16 from frame 0, no clear): its
// hitbox ends only with the state (ftNana/ftnanaspecialhi.c at doldecomp 2f8eab8; 83 of 89 runs end at counter 42 into
// FallSpecial, 35, through ftCo_80096900, its length 43), and all 40 hits the record names her for there fit the 16 at their making factor. Listed, not a
// rule: Kirby's 479 and 487 open a placeholder 10 for a Rollout whose damage is written as it runs, Popo's 362 and 365
// have no length. 362, which she reaches by landing from 365 with the hitbox carried, is not listed: no hit landed in it
// (3 runs into it over the 115 Ice Climbers games, .cache/debug/climber-build/belay-open/census.txt).
// OUTSTANDING.md 7a, "Belay's open hitbox and the Squall Hammer's carry — built".
const OPEN_DISC_ONLY_STATES = { Nana: [365] };
const belayOpen = () => process.env.SDS_NO_BELAY_OPEN !== "1";
function discOnlyEntry(characterName, subaction, actionStateId = null) {
  const key = `${characterName}|${subaction}|${actionStateId}`;
  if (discOnlyEntries.has(key)) return discOnlyEntries.get(key);
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  const hitboxes = character?.[subaction]?.hitboxes;
  const windows = (hitboxes ?? []).flatMap((hitbox) => hitbox.windows ?? []);
  const anim = animationEntry(characterName, actionStateId);
  const openOk = belayOpen() && lastFrame() && !!OPEN_DISC_ONLY_STATES[characterName]?.includes(actionStateId) && !!anim && !anim[1];
  const entry = hitboxes?.length && windows.length && (openOk || windows.every((window) => window.end != null)) ? { subactionIndex: subaction, totalFrames: NO_KNOWN_LOOP } : null;
  discOnlyEntries.set(key, entry);
  return entry;
}

// Moves whose damage the game writes at runtime, so that the figure in the
// file is a placeholder rather than what the hitbox deals.
//
// ftmarsspecialn.c walks the live hitboxes every frame of the release and
// overwrites each one's damage:
//
//     ftColl_8007ABD0(&fp->x914[i],
//         (float) (da->x4 + fp->mv.ms.specialn.cur_frame / 30 * da->x8), gobj);
//
// a base attribute plus an increment for every 30 frames of charge held. It
// runs under `if (fp->cmd_vars[0] == 0)`, the branch for a release that was
// not charged to full, which is motion state SpecialNEnd0 -- so the state
// that declares the small number is exactly the state whose damage is not
// that number. The fully-charged release, SpecialNEnd1, is a separate state
// and is not rewritten, so its declared damage stands.
//
// Both ends are therefore in the file, on the two states: grounded 343 and
// 344, aerial 347 and 348, which are Marth's 7 and 28 and Roy's 6 and 50.
// Roy's motion state table (ftemblem.c) is Marth's callbacks entry for entry,
// which is why Flare Blade charges the same way and sits on the same states.
//
// Measured: without this, a Falco taking 12.00 from a part-charged aerial
// Shield Breaker had its real attacker refused, because move timing weighed
// 12 against a range of 7 to 7 (Game_20250418T223553.slp frame 325). It was
// the only hit in 45,656 that preferring the game's own damages got wrong.
//
// The vendored transcription passed that hit by accident: its reader ran off
// the end of subaction 301 into 302 and the value it wrongly collected was
// the fully-charged one, so its range came out 7 to 28 for the wrong reason.
//
// Only the exact-damage set stays as declared. A part-charged release deals
// something between the two ends and equals neither, so it cannot be fitted
// exactly and should not be; it is move timing, gated by this range, that has
// to recognise it.
const CHARGE_RELEASE_STATES = {
  Marth: { 343: 344, 347: 348 },
  Roy: { 343: 344, 347: 348 },
};

/** The fully-charged counterpart's damage, for a state the game rewrites at runtime. */
function chargedCeiling(characterName, actionStateId) {
  const charged = CHARGE_RELEASE_STATES[characterName]?.[actionStateId];
  if (charged == null) return null;
  const entry = getSpecialEntry(characterName, charged);
  let max = 0;
  for (const hitbox of discHitboxes(characterName, entry) ?? entry?.hitboxes ?? []) {
    if (typeof hitbox?.damage === "number") max = Math.max(max, hitbox.damage);
  }
  return max > 0 ? max : null;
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
  if (actionStateId === PUMMEL_STATE) return getPummelDamageRange(characterName);
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  let min = Infinity;
  let max = 0;
  for (const move of entries) {
    const damages = discDamages(characterName, move) ?? (move?.hitboxes ?? []).map((hitbox) => hitbox?.damage);
    for (const damage of damages) {
      if (typeof damage !== "number") continue;
      min = Math.min(min, damage);
      max = Math.max(max, damage);
    }
  }
  if (max > 0) {
    // A charge move's declared damage is where its range starts, not where it ends.
    const ceiling = chargedCeiling(characterName, actionStateId);
    return { min: min === Infinity ? max : min, max: ceiling != null && ceiling > max ? ceiling : max };
  }
  // A release with no hitbox behind it -- a command grab going off, which
  // deals its damage the way a throw does.
  const release = getThrowReleaseDamage(characterName, actionStateId);
  if (typeof release === "number") return { min: release, max: release };
  // Moves the vendored data has nothing for — see the getup and ledge supplement below.
  return getSupplementalDamageRange(characterName, actionStateId);
}

/**
 * A smash attack's charge, as the disc gives it: the damage multiplier a full charge
 * reaches and the frames that takes, from command 56 in the move's own subaction
 * (SMASH_CHARGE in scripts/extract-hitboxes.mjs; the layout is lb/types.h's
 * smash_charge_0). ftAction_80073008 passes charge_rate / 256 as the multiplier, and
 * ftCo_800DEEB8 (ft_0DF0.c) scales a released smash's damage by (multiplier - 1) *
 * (frames charged / chargeFrames) + 1. Every smash on the disc carries the same 350 and
 * 60, so a full charge is x1.3671875 over 60 frames. *(Superseded, 12 Nov 2026: the
 * multiplier is 0.003906f x charge_rate in float32, 1.3671 -- game-charge and
 * smashChargeScale, below; OUTSTANDING.md 7a, "The smash charge's own arithmetic --
 * built".)*
 *
 * Found through the same entries getMoveDamageRange uses, so a character's own smash
 * states -- Peach's three forward-smash weapons, Ness's and Mr. Game & Watch's smashes --
 * are covered as well as the common ones.
 *
 * @returns {{ multiplier: number, chargeFrames: number } | null}
 */
// The game's figure for a charged smash (game-charge; SDS_NO_GAME_CHARGE=1 restores chargeRate / 256 and the scale in
// double): ftAction_80073008 (ft/ftaction.c, doldecomp/melee 2f8eab8) makes the multiplier as 0.003906f x charge_rate
// in float32 -- 1.3671 for the 350 every smash has, where 350 / 256 is 1.3671875 -- and ftCo_800DEEB8 (ft/ft_0DF0.c)
// scales a released smash's damage by (multiplier - 1) x (frames / holdFrame) + 1, each step in float32;
// ftColl_8007ABD0 takes the scaled damage's whole number as the launch's d and stales the scaled figure (ft/ftcoll.c).
// Read by the S2 verification's readers (workflow wf_36deacf0-18a): three charged smashes fit their victims' percents
// bit for bit only at the game's figure. Counted first (.cache/debug/smash-charge/census.mjs): of 10,079 hits a charged
// smash could have dealt, over every four-player game of both collections, one changes -- second-set walk 307 f1478, a
// Ness's 22 charged 52 frames, 29.001 by the old figure and 28.9998 by the game's, the launch's d 29 against 28; no
// exact-damage fit changes. OUTSTANDING.md 7a, "The smash charge's own arithmetic -- built".
const gameCharge = () => process.env.SDS_NO_GAME_CHARGE !== "1";
const CHARGE_STEP = Math.fround(0.003906);
/** A smash charged `charged` frames: the factor its damage is scaled by (ftCo_800DEEB8), in float32 as the game computes it. */
export function smashChargeScale(charge, charged) {
  if (!gameCharge()) return 1 + (charge.multiplier - 1) * (charged / charge.chargeFrames);
  const f32 = Math.fround;
  return f32(f32(f32(charge.multiplier - 1) * f32(charged / charge.chargeFrames)) + 1);
}
// Each answer kept by character, state and game-charge (1 Jan 2027): the same question is asked of every frame a smash
// could be charging on, and the search below took 908 ms of a 15.2 s profile of 60 games (.cache/debug/prof/). The
// answer is frozen; every caller only reads it.
const smashChargeKept = new Map();
export function getSmashCharge(characterName, actionStateId) {
  const key = `${characterName}|${actionStateId}|${gameCharge() ? 1 : 0}`;
  if (smashChargeKept.has(key)) return smashChargeKept.get(key);
  const found = findSmashCharge(characterName, actionStateId);
  smashChargeKept.set(key, found && Object.freeze(found));
  return found;
}
function findSmashCharge(characterName, actionStateId) {
  if (DISC_DISABLED) return null;
  const moves = movesFor(characterName);
  if (!moves) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  for (const move of entries) {
    const charge = move?.subactionIndex == null ? null : character?.[move.subactionIndex]?.smashCharge;
    if (charge?.chargeFrames > 0) return { multiplier: gameCharge() ? Math.fround(CHARGE_STEP * charge.chargeRate) : charge.chargeRate / 256, chargeFrames: charge.chargeFrames, frame: charge.frame };
  }
  return null;
}

/**
 * Could a hitbox of this action state's move be electric?
 *
 * It matters because electric is the one element that changes how long the
 * two fighters freeze, and it changes it for only one of them. ftcoll.c, on
 * the victim's own Fighter: `if (out->element == HitElement_Electric)
 * fp->x1960_vibrateMult = p_ftCommonData->x1A4;` -- and both sides' freezes
 * come from ftCommon_CalcHitlag(damage, motion, that fighter's own
 * vibrateMult). So the same hit leaves the victim frozen longer than whoever
 * landed it, and any rule matching one freeze against the other has to know.
 *
 * The element is read straight off the hitbox-creation command on the disc
 * (scripts/extract-hitboxes.mjs, which decodes it out of spawn_hitbox_4), so
 * this is the game's own answer and not a transcription. Fourteen characters
 * have one: both Star Foxes' Shine, all of Pikachu's and Pichu's electric
 * moves, Zelda's and Mewtwo's and Ness's, Samus's grapple and two others,
 * Falcon's and Ganondorf's knee, Kirby's copies of them, Sheik's, Dr. Mario's
 * and Mr. Game & Watch's.
 *
 * "Could" is deliberate. A move's hitboxes need not agree -- Falcon's knee
 * has two electric out of four, the rest of the animation's being the weak
 * sourspot -- and which one connected is not recorded, so a true answer here
 * means the electric freeze is possible, not certain.
 */
export function moveCouldBeElectric(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return false;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  for (const move of entries) {
    if (discHitboxes(characterName, move)?.some((hitbox) => hitbox?.element === "electric")) return true;
  }
  return false;
}

/**
 * Whether every hitbox off the disc of this action state's move is electric -- where it is, the credited hit, whichever
 * it was, is electric, and its victim's freeze x1.5 (ftColl_8007A06C). False where the move has no disc hitboxes.
 * Read by the freeze rebuild's always-electric (src/rebuiltFields.mjs).
 */
export function moveOnlyElectric(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return false;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  const boxes = entries.flatMap((move) => discHitboxes(characterName, move) ?? []).filter(Boolean);
  return boxes.length > 0 && boxes.every((hitbox) => hitbox.element === "electric");
}

/** Every distinct damage this action state's move's hitboxes deal, before staling or charge, or null where the vendored data has none. */
export function getMoveHitboxDamages(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  const damages = new Set();
  for (const move of entries) {
    const found = discDamages(characterName, move) ?? (move?.hitboxes ?? []).map((hitbox) => hitbox?.damage);
    for (const damage of found) {
      if (typeof damage === "number" && damage > 0) damages.add(damage);
    }
  }
  if (damages.size) return [...damages].sort((a, b) => a - b);
  // A move with its own action state that the vendored data has no entry for
  // (see the character-state supplement below): every damage its moveset table
  // lists, which is one per hitbox.
  const values = ssbwikiStates.characters[characterName]?.[actionStateId]?.damage?.values;
  return values?.length ? [...values] : null;
}

/**
 * Every launch angle this action state's move could impart, from the disc.
 *
 * Melee's knockback direction is a property of the hitbox -- the `angle` field
 * spawn_hitbox_4 writes -- and the replay records the result of it on the victim's
 * side, as post.selfInducedSpeeds.attackX / attackY. So the angle a victim was
 * actually launched at can be checked against the angles a candidate's move is
 * capable of, which is a signal that needs neither a freeze on the attacking side
 * (absent on one hit in six: projectiles and throw releases) nor a distance
 * (actively misleading on more than half the known errors) nor an attack-instance
 * record (absent from 4,159 of the replays).
 *
 * 361 is the Sakurai angle, computed at runtime from the victim's state rather
 * than fixed, so it is returned as-is and callers have to treat it as matching
 * anything. A move with several hitboxes returns each distinct angle: the set is
 * still a constraint, and a useful one wherever two candidates' sets are disjoint.
 *
 * @returns {number[] | null} distinct angles in degrees, or null where the disc
 *   has no hitbox for this state
 */
export function getMoveHitboxAngles(characterName, actionStateId) {
  // Derived from getMoveHitboxes rather than repeating its lookup. The two had the
  // same body and then diverged: the floor attacks, ledge attacks and pummel reach
  // the disc by subaction name (DISC_ONLY_STATE_ACTIONS) and only getMoveHitboxes
  // learned how, which left two functions reading one table with different coverage.
  const angles = new Set();
  for (const hitbox of getMoveHitboxes(characterName, actionStateId) ?? []) {
    if (typeof hitbox?.angle === "number") angles.add(hitbox.angle);
  }
  return angles.size ? [...angles].sort((a, b) => a - b) : null;
}


// Five attacks whose hitboxes the disc has, and which nothing here could reach.
//
// UNIVERSAL_MOVE_KEYS maps an action state to a key in the vendored frame data, and
// the disc lookup goes through that key's subactionIndex. The vendored data has no
// entry for a floor attack, a ledge attack or a pummel, so every state below resolved
// to null and getMoveHitboxes reported "no hitbox for this state" -- while the disc
// holds six hitboxes for Fox's DownAttackU, three for each ledge attack and one for
// the pummel.
//
// The state ids are the decomp's, derived from src/data/move-ids.json rather than
// counted off a list: FtMoveId_DownAttackU is 50 and the common state carrying move
// id 50 is 187, and likewise for the rest. The disc is matched by subaction NAME and
// not by index, because the two coincide for the floor attacks (subaction 187 is
// ACTION_DownAttackU) and do not for the others (Fox's CliffAttackSlow is subaction
// 221, which as an action state is his up throw).
//
// Found from the other end: 18 of the 235 labelled hits the rules leave open have the
// game naming a player whose state framedata.json gives hit windows for and the disc
// gives no hitbox, and all but four of those are one of these five states.
const DISC_ONLY_STATE_ACTIONS = {
  187: "DownAttackU",
  195: "DownAttackD",
  217: "CatchAttack",
  256: "CliffAttackSlow",
  257: "CliffAttackQuick",
};

// Nana's name-keyed frame data (on by default; SDS_NO_NANA_FRAMEDATA=1 turns it off). Every lookup above that goes by a
// subaction's name found nothing for her: src/data/framedata-disc.json ("the game's own character files") names only 4
// of her 76 entries -- her SpecialS2, SpecialAirS2, SpecialHiThrow and SpecialAirHiThrow, at keys 313, 314, 316 and 319
// -- where Popo's 76 carry 70 names, his six unnamed keys being 284, 285 and those four (read off framedata-disc.json by
// the review of 30 Oct 2026, .cache/debug/rev2-B-nanadisc.mjs, and again here), and the supplements read for the states
// the vendored data lacks (supplementalTiming, characterStateEntry, the SSBWiki damage and src/data/move-reach.json) are
// keyed "Ice Climbers", slippi-js's one name for the pair. So her floor attacks and ledge attacks had no hitbox, no
// window and no damage, and her pummel no hitbox (its window and damage come from the vendored data's own Nana entry),
// to every rule. Her subactions are Popo's scripts: her 76 entries carry the hitboxes and throw hitboxes his do, key for
// key (read off framedata-disc.json, 30 Oct 2026, by the residue investigation of that day, group B, and its verifier,
// and again here). So her name-keyed disc entries are read by her own four names where she has them, and otherwise at the
// keys Popo's names sit at -- her own entries there, every subaction name, her throws' and grabs' among them, as that
// investigation's scratch copy (.cache/debug/opB-patch.cjs) read them -- and her supplements under "Ice Climbers" in
// the five states the disc is read by name for (nanaNameKeyedAs). Hers first: Popo names a SpecialS2 and a SpecialAirS2
// of his own at 298 and 300, other scripts than her 313 and 314 (2s where those carry 4s, in both files alike), so
// reading his names first would turn her SpecialS2 to his 298. As built, Popo's names alone were read: her
// SpecialHiThrow and SpecialAirHiThrow, which he does not name, went unfound (the review of 30 Oct 2026, which asked
// his names first and hers after), and her SpecialS2 and SpecialAirS2 read his 298 and 300; no caller asks any of the
// four for a field their entries carry today (every
// framedata export diffed for Nana over states 0-400, off against on, by that review: .cache/debug/rev2-B-nanafd-off.txt
// and -on.txt), so the order moves no answer. 20220327T004443 f4041, scored against lastHitBy: Nana's
// quick ledge attack (257, counters 28-29; its two hitboxes of 8 out on frames 27-30) took a Fox for 8.00, both freezing 5
// afresh, Popo in a jump; no rule answered it. Walked in scratch as built, not by the harness
// (.cache/debug/build-B-walk.mjs: every answer row of every Ice Climbers game with answer rows, 73 of the main collection
// and 9 of the second set, 12,834 and 1,291 rows, re-asked in order, blinded as each harness blinds, against the b1 arm's
// answers): f4041 answered by exact damage, the truth's, and 14 right answers moved, the same player each -- 10 from the
// contested signature to move timing, 2 from it to exact damage (f4036, her ledge attack's first landing, among them), 1
// from move timing to exact damage, and the second set's 20261022T193304 f522 from the freeze rule to exact damage --
// as that investigation's copy measured it; nothing turned wrong or open.
// Measured by the harness, with build 2's thirty-two other readings on (.cache/full-b2 against .cache/full-b1d, the
// second set's and the older replays' runs beside them, every changed answer re-run under each switch alone,
// .cache/debug/attr-b2/join.txt): alone, 1 open hit answered (20220327T004443 f4041) and 14 right answers moved to
// another rule, the same player each (1 in the second set and 13 over the older replays); nothing turned wrong or open.
const nanaFramedata = () => process.env.SDS_NO_NANA_FRAMEDATA !== "1";
/** The name a state's supplemental lookups are keyed by: "Ice Climbers" for Nana in a name-keyed state (nanaFramedata). */
function nanaNameKeyedAs(characterName, actionStateId) {
  return characterName === "Nana" && nanaFramedata() && (SUPPLEMENTAL_STATE_MOVES[actionStateId] || DISC_ONLY_STATE_ACTIONS[actionStateId]) ? "Ice Climbers" : characterName;
}

const discByActionName = new Map();
function discHitboxesByActionName(characterName, actionName, field = "hitboxes") {
  if (DISC_DISABLED) return null;
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  if (!character) return null;
  // Nana's entries carry four names: hers by those, and otherwise hers at the key Popo's name sits at (nanaFramedata,
  // above).
  const byPopo = characterName === "Nana" && nanaFramedata();
  const key = `${characterName}${byPopo ? "@Popo" : ""}:${actionName}:${field}`;
  if (!discByActionName.has(key)) {
    const suffix = `_ACTION_${actionName}_figatree`;
    let found = null;
    let named = false;
    for (const names of byPopo ? [character, disc.characters.Popo ?? {}] : [character]) {
      for (const [index, entry] of Object.entries(names)) {
        if (typeof entry?.name === "string" && entry.name.endsWith(suffix)) {
          const own = character[index];
          found = own?.[field]?.length ? own[field] : null;
          named = true;
          break;
        }
      }
      if (named) break;
    }
    discByActionName.set(key, found);
  }
  return discByActionName.get(key);
}

// The subaction each throw state releases from. Named rather than indexed, for the same
// reason DISC_ONLY_STATE_ACTIONS is: a subaction index and an action state id are not
// the same number.
//
// 356 is Captain Falcon's and Ganondorf's Falcon Dive throw. For every other character
// 356 is something else entirely -- Fox's Firefox -- and the lookup is by name, so they
// have no ACTION_SpecialHiThrow and get null, which is the right answer.
const THROW_STATE_ACTIONS = {
  219: "ThrowF",
  220: "ThrowB",
  221: "ThrowHi",
  222: "ThrowLw",
  356: "SpecialHiThrow",
};

/**
 * What a throw releases its victim with: the SetThrowHitbox command's hitboxes, which
 * carry an angle and the three knockback scalars and no position at all.
 *
 * A throw release is not a spatial hitbox, so these are kept out of getMoveHitboxes --
 * every rule that asks where a hitbox reached would be handed a shape with no bone, no
 * size and no offsets. Ask for them on purpose or not at all.
 *
 * A throw has two, in slots 0 and 1 (`slot`). Slot 0 is the release, whose damage
 * matches the figure getThrowReleaseDamage has carried all along -- checked on 17 throws
 * across five characters and right every time. Slot 1 is 3 damage at the Sakurai angle on
 * every throw but Donkey Kong's forward throw, the lift into his carry, which writes 10 to
 * slot 1 and nothing to slot 0. This comment used to call slot 1 the thrown body. It is
 * not: it is what the thrower hands the fighter they hold if the thrower is launched
 * mid-throw (getHoldTransfer, below).
 *
 * @returns {object[] | null} the hitboxes, or null where this state releases nothing
 */
export function getThrowHitboxes(characterName, actionStateId) {
  const action = THROW_STATE_ACTIONS[actionStateId];
  return action ? discHitboxesByActionName(characterName, action, "throwHitboxes") : null;
}

/**
 * The damage a holder in this state hands the fighter they hold, if the holder is
 * launched while holding them.
 *
 * ftCo_800DE854 (ftCo_Thrown.c) puts the holder's slot-1 throw hitbox, `xDF4[1]`, onto
 * the held fighter: its damage on top of theirs, and its knockback in place of it. The
 * slot holds what the holder's last SetThrowHitbox command wrote there
 * (scripts/probe-throw-slots.mjs, every character on the disc):
 *
 *   - a grab writes it, 2 or 6 by character, during Catch or CatchDash, on the frame its
 *     grab box first comes out -- on every character -- so it is written by the first
 *     frame anybody could be caught. The two agree on every character but Yoshi, whose
 *     dash grab writes 3 and standing grab 2, so both are returned rather than working
 *     out which grab it was.
 *   - a throw writes its own, 3 (10 for Donkey Kong's forward throw), on its first frame
 *     -- except Pikachu's and Pichu's forward, back and up throws, on frames 2 and 3.
 *     Until then the slot still holds the grab's. Not modelled.
 *
 * Superseded in part (29 Oct 2026, ftCo_Damage.c and ftCo_CaptureCut.c at 79b13a3; OUTSTANDING.md 2e, "Transfer
 * frames", read it first): ftCo_800DE854 is the path only for a held fighter hit as well -- for under 6, or by the
 * holder's own hitbox (inlineB1). One not hit is let go through ftCo_800DCFD4, from ftCo_8008EC90's branch for a
 * launched holder: the same xDF4[1], its damage alone and its knockback, no hitlag, the credit the holder's. Donkey
 * Kong's cargo throws (PlDk.dat subactions 315-318) write the slot too, 3 on their frame 0, read through
 * getReachTransfer, not this (OUTSTANDING.md 2d, "A cargo throw begun as its Donkey Kong is launched").
 *
 * `stales` says whether the damage was staled. ftColl_8007ABD0 stales a throw hitbox's
 * damage when the command writes it (ft_80089228), by the move the holder is in then. A
 * grab's move id is 1, which never stales (staleFactor); a throw's is its own, so a throw's
 * slot-1 damage is anywhere from 0.55 of the figure to the whole of it.
 *
 * @returns {{ damages: number[], stales: boolean } | null} null where the state holds
 *   nobody, or the disc has no slot-1 hitbox for it
 */
export function getHoldTransfer(characterName, holderState) {
  const slotOne = (action) =>
    (discHitboxesByActionName(characterName, action, "throwHitboxes") ?? []).filter((hitbox) => hitbox.slot === 1).map((hitbox) => hitbox.damage);
  // Catch through CatchAttack, the pummel: the states a holder has hold of somebody in.
  if (holderState >= 0xd4 && holderState <= 0xd9) {
    const damages = [...new Set([...slotOne("Catch"), ...slotOne("CatchDash")])];
    return damages.length ? { damages, stales: false } : null;
  }
  // The four throws. 356, the Falcon Dive's throw, is in THROW_STATE_ACTIONS and not here:
  // nobody is held through it the way a grab holds them.
  const action = holderState >= 0xdb && holderState <= 0xde ? THROW_STATE_ACTIONS[holderState] : null;
  const damages = action ? slotOne(action) : [];
  return damages.length ? { damages, stales: true } : null;
}

/**
 * The slot-1 throw hitbox a special writes as it reaches for somebody -- a Captain Falcon's or Ganondorf's dive, 6, on
 * its frame 13 (scripts/dump-subaction.mjs, PlCa.dat and PlGn.dat subactions 307 and 308) -- which it hands the fighter
 * it catches if it is launched on the frame it catches them, as a grab hands its own (getHoldTransfer). Staled as the
 * command writes it, by the move. Null where the state's subaction writes none.
 *
 * @returns {{ damages: number[], stales: boolean } | null}
 */
export function getReachTransfer(characterName, actionStateId) {
  if (DISC_DISABLED) return null;
  const index = getSubactionIndex(characterName, actionStateId);
  if (index == null) return null;
  const character = disc.characters[FRAMEDATA_NAME_OVERRIDES[characterName] ?? characterName];
  const damages = (character?.[index]?.throwHitboxes ?? []).filter((hitbox) => hitbox.slot === 1).map((hitbox) => hitbox.damage);
  return damages.length ? { damages, stales: true } : null;
}

/**
 * Every disc hitbox for whatever move a character's action state corresponds to.
 *
 * getMoveHitboxAngles answers one question off these; predicting a launch speed
 * needs the rest of each hitbox -- knockbackGrowth, baseKnockback and
 * weightSetKnockback -- so this hands back the hitboxes themselves. Duplicates
 * are collapsed on the four fields the knockback formula reads, because a move
 * with four identical hitboxes at different bones makes one prediction, not four.
 *
 * @returns {object[] | null} the distinct hitboxes, or null where the disc has
 *   no hitbox for this state
 */
export function getMoveHitboxes(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return null;
  // A state that carries the hitbox of the state before it (CARRIED_HITBOX_STATES, below): that state's hitboxes.
  const carried = carriedHitboxState(characterName, actionStateId);
  if (carried) {
    const boxes = carried.from.flatMap((state) => getMoveHitboxes(characterName, state) ?? []);
    return boxes.length ? boxes : null;
  }
  const byName = DISC_ONLY_STATE_ACTIONS[actionStateId];
  if (byName) {
    const hitboxes = discHitboxesByActionName(characterName, byName);
    if (hitboxes) return hitboxes;
  }
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => moves[key]) : [getSpecialEntry(characterName, actionStateId)];
  const seen = new Map();
  for (const move of entries) {
    for (const hitbox of discHitboxes(characterName, move) ?? []) {
      if (hitbox == null) continue;
      const key = `${hitbox.angle}:${hitbox.knockbackGrowth}:${hitbox.baseKnockback}:${hitbox.weightSetKnockback}:${hitbox.damage}`;
      const kept = seen.get(key);
      if (!kept) {
        seen.set(key, hitbox);
        continue;
      }
      // The one kept stands for every hitbox collapsed into it, so it can hit whom any of them can (hitboxReaches,
      // below): 21 collapses on the disc join hitboxes whose ground and air bits differ, and 8 hitboxes kept change by
      // it -- Peach's down tilt's 270-degree 12, one ground only and two both; Bowser's Koopa Klaw's two 8s, one each
      // way; Kirby's inhale and four grabs (counted off src/data/framedata-disc.json, 30 Oct 2026). A copy, so the
      // disc's own entry stays as read.
      const grounded = kept.hitGrounded !== false || hitbox.hitGrounded !== false;
      const aerial = kept.hitAerial !== false || hitbox.hitAerial !== false;
      const bits = grounded !== (kept.hitGrounded !== false) || aerial !== (kept.hitAerial !== false);
      // And it is out wherever any of them is (remadeWindows, below).
      const windows = remadeWindows() ? windowsAdded(kept.windows, hitbox.windows) : null;
      if (bits || windows) seen.set(key, { ...kept, ...(bits ? { hitGrounded: grounded, hitAerial: aerial } : {}), ...(windows ? { windows } : {}) });
    }
  }
  return seen.size ? [...seen.values()] : null;
}

// The collapse above kept the first copy's windows, so a hitbox a script makes again later, alike on every field the
// key reads, lost the window it is re-made for. Fox's and Falco's back aerial make a 15, a 15 and a 9 on frame 4 and
// three 9s on frame 8, out to 19 (cmd 11 re-making them, not cmd 12 adjusting: scripts/dump-subaction.mjs, PlFx.dat and
// PlFc.dat subaction 70; src/data/framedata-disc.json has both windows), and the collapse made one 9 out on 4-7 only:
// at a Falco's counter 8 no hitbox showed as out, and the two-source split, falling back to all of them, paired his 15
// with a Fox's 9 as readily as his 9 with the Fox's 15. 20220413T220925 f3761: a Jigglypuff took 24.00 and froze 8 from
// a Fox's back aerial on its frame 4 (lal 13 to 15, freezing him 8, 15's) and a Falco's on its frame 8 (freezing him 6,
// 9's), the launch the Fox's 15 at 78% on weight 60; lastHitBy names the Fox. Read by the residue investigation's
// verifier of 30 Oct 2026 (group D, f3761: the investigator's own reading, each split option bounded by its lander's
// freeze, is the single-lander freeze OUTSTANDING.md 2e records as having cost a right answer in the second set, and is
// not built). Merged, windows of one start, end and damage once. Of the disc's 1,716 collapses, 123 lose a window this
// way (.cache/debug/buildD-collapse.mjs, 30 Oct 2026, listed in buildD-collapse.txt) -- Pichu's back aerial's 9 out
// 8-37, Mario's face-up getup attack's 6 on 24-25, Peach's and Samus's grabs and up specials, every getup attack and
// SwingDash among them -- so the fix is general, and the switch, first named for the back aerial (bair-remade-window),
// was renamed remade-windows by the review of 30 Oct 2026. Every consumer of a hitbox's windows reads more of them out:
// the two-source split's, strikerHits', the own hit's (ownHitOnLaunch), the release's (releaseAndHit), the thrown
// body's own hits (throwOwnHits), launchFits' clanked swing (launch-rebound) and the launch model's window damages
// (launchModelFits). Asked in scratch, every answer row blinded as each harness blinds it (.cache/debug/buildD-scan.mjs,
// 30 Oct 2026): over 1,715 games of D:/Slippi/doubles (walk index 0 and 3 mod 6), every Captain Falcon or Ganondorf game
// (1,550) and the second set (295 games), no answer changed; in its own game f3761 alone; and in 20220728T221108, whose
// f8857 OUTSTANDING.md 2e records the split declining with the windows merged, none (the two-hit launch answers it
// first). Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings, .cache/full-b1 against
// .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch alone,
// .cache/debug/attr-b1/join.txt): 1 open hit answered (20220413T220925 f3761); nothing else changed. On by default;
// SDS_NO_REMADE_WINDOWS=1 turns it off.
function remadeWindows() {
  return process.env.SDS_NO_REMADE_WINDOWS !== "1";
}
function windowsAdded(kept, more) {
  const key = (window) => `${window.start}:${window.end}:${window.damage}`;
  const have = new Set((kept ?? []).map(key));
  const added = [];
  for (const window of more ?? []) {
    if (have.has(key(window))) continue;
    have.add(key(window));
    added.push(window);
  }
  return added.length ? [...(kept ?? []), ...added].sort((a, b) => a.start - b.start) : null;
}

/**
 * Whether a hitbox can hit a victim on the ground ("ground") or in the air ("air"): its hit_grounded and hit_aerial
 * bits, read off the disc (scripts/extract-hitboxes.mjs, readHitbox). ftColl_80078C70 (ft/ftcoll.c at doldecomp master
 * 598987c), the fighter-hits-fighter loop, takes a hitbox against a victim only where (x40_b2, hit_aerial, and the
 * victim's ground_or_air is GA_Air) or (x40_b3, hit_grounded, and it is GA_Ground). True where the side is not known,
 * and for a hitbox that carries neither key -- an item's figures entered by hand, a move only the vendored data has.
 */
export function hitboxReaches(hitbox, side) {
  if (side === "ground") return hitbox?.hitGrounded !== false;
  if (side === "air") return hitbox?.hitAerial !== false;
  return true;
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
  // A state whose vendored windows are no hitbox of its own (window-sources, NO_HITBOX_STATES above; charge-windows,
  // CHARGE_NO_HITBOX_STATES).
  if (makesNoHitbox(characterName, actionStateId)) return [];
  return hitFrameWindowsOf(characterName, actionStateId);
}
// Whether a state makes no hitbox of its own though its vendored windows say it does (window-sources,
// NO_HITBOX_STATES above; charge-windows, CHARGE_NO_HITBOX_STATES): asked by a reader that would otherwise take no
// windows as a hitbox it cannot place.
export function makesNoHitbox(characterName, actionStateId) {
  return (windowSources() && !!NO_HITBOX_STATES[characterName]?.includes(actionStateId))
    || (chargeWindows() && !!CHARGE_NO_HITBOX_STATES[characterName]?.includes(actionStateId));
}
// The length the lookups carry for a state, its first window's totalFrames, read by the readers that take it as the
// state's last counter (the stale table's restarts, renewals across states and wraps; its 0-damage landings' fold):
// a NO_HITBOX_STATES state's as the windows dropped there had it, so that window-sources moves no length
// (wf_19d13b25-cc8 found a Marth's and a Roy's 371 left to no length, never renewed on a restart, by the drop).
export function getMoveWindowsTotal(characterName, actionStateId) {
  return hitFrameWindowsOf(characterName, actionStateId)[0]?.totalFrames;
}
function hitFrameWindowsOf(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return [];
  if (actionStateId === PUMMEL_STATE) {
    const pummel = getPummelHitFrame(characterName);
    return pummel ? [pummel] : [];
  }
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => correctedMove(characterName, key, moves[key])) : [correctedSpecial(characterName, getSpecialEntry(characterName, actionStateId))];
  const windows = [];
  // The disc's windows, wherever the script produces any. This used to be the
  // seven pairs in DISC_WINDOW_MOVES above, each added because somebody had
  // checked that move and found the vendored windows wrong. The disc and the
  // vendored data both have windows for 777 moves and agree exactly on 619 of
  // them, so the question was only ever about the other 158, and answering it
  // cost a pair of quarter-hour runs -- which is why it sat unanswered.
  //
  // With the runs down to a minute and a half it was simply measured. Over the
  // 700 held-out games, preferring the disc everywhere takes labelled hits from
  // 114,571 right and 57 wrong to 114,573 and 56, with one fewer left open, and
  // leaves broken and flinchless hits untouched. Over the 300-game set nothing
  // moves at all. Two right, one wrong, nothing lost on either.
  //
  // Small, and adopted on more than its size: one of these is the game's own
  // script and the other is a transcription of it, and where they disagree the
  // measurement says the script is no worse. DISC_WINDOW_MOVES stays only for
  // what its entries record -- the moves somebody found wrong by hand.
  const fromDisc = true;
  for (const move of entries) {
    if (fromDisc) {
      const script = discWindows(characterName, move, actionStateId);
      if (script) {
        windows.push(...script);
        continue;
      }
    }
    if (!move?.hitFrames?.length) {
      // The vendored entry has no windows for this move. DISC_WINDOW_MOVES
      // above names the handful where the script's windows are known to be
      // better than the vendored ones and replace them; this is the other
      // case, where there are no vendored ones to replace. 67 special states
      // across the cast have hit windows on the disc that nothing ever asked
      // for, and 29 of them can be placed right now, because the vendored
      // entry still carries the animation length that closes a window the
      // script never closed. Luigi's Green Missile is three of them: damage
      // 10 and 25 on record, a hitbox out from frame 4, and no window at all
      // in the lookups -- and Luigi is the worst character in the cast for
      // errors the product actually ships, at 7.03 per 100 games he appears
      // in against Fox's 2.96.
      //
      // Strictly a fallback: it can only fire where the answer today is
      // nothing, so no move that already has windows changes.
      const script = discWindows(characterName, move, actionStateId);
      if (script) windows.push(...script);
      continue;
    }
    for (const { start, end } of move.hitFrames) {
      windows.push({ totalFrames: move.totalFrames, start, end });
    }
  }
  // Moves the vendored data has nothing for — see the getup and ledge supplement below.
  return windows.length ? windows : getSupplementalHitFrameWindows(characterName, actionStateId);
}

/**
 * Each of the disc's hit windows for this action state's move, with the damage its hitbox carries
 * while it is out -- the same script runs discWindows merges into frames, kept apart. Where
 * getMoveHitboxDamages gives every damage a move can deal, this says which of them are out on which
 * frame: Fox's neutral aerial deals 12 on frames 4-7 and 9 from 8 to 31. A window the script never
 * closes runs to the end of the animation, as in discWindows, and totalFrames is the length a counter
 * wraps by, as isOnHitFrame wraps it. Null where the disc gives the move no windows: the pummel, the
 * floor and ledge attacks, and the moves only the vendored windows describe.
 *
 * @returns {{ totalFrames: number, windows: { start: number, end: number, damage: number }[] } | null}
 */
/**
 * The subaction (submotion index) an action state plays -- the index the disc's scripts and framedata.json key moves
 * by -- or null where neither the universal moves' keys nor the special-state table name one.
 */
export function getSubactionIndex(characterName, actionStateId) {
  const keys = universalKeys(characterName, actionStateId);
  if (keys) {
    const moves = movesFor(characterName);
    for (const key of keys) if (typeof moves?.[key]?.subactionIndex === "number") return moves[key].subactionIndex;
    return null;
  }
  return specialSubaction(characterName, actionStateId);
}

export function getMoveDamageWindows(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves || actionStateId === PUMMEL_STATE) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => correctedMove(characterName, key, moves[key])) : [correctedSpecial(characterName, getSpecialEntry(characterName, actionStateId))];
  const windows = [];
  let totalFrames = 0;
  for (const move of entries) {
    const hitboxes = discHitboxes(characterName, move);
    if (!hitboxes) continue;
    const openEnd = (move.totalFrames ?? 0) - 1;
    const runTo = openWindowEnd(characterName, actionStateId, move.totalFrames); // last-frame, above
    totalFrames = Math.max(totalFrames, move.totalFrames ?? 0);
    for (const hitbox of hitboxes) {
      for (const window of hitbox.windows ?? []) {
        const end = window.end == null ? (window.start <= openEnd ? runTo : openEnd) : window.end;
        const damage = typeof window.damage === "number" ? window.damage : hitbox.damage;
        if (typeof damage !== "number" || end < window.start) continue;
        // Whom its hitbox can hit (hitboxReaches): read only where a rule asks it of the victim's side.
        windows.push({ start: window.start, end, damage, hitGrounded: hitbox.hitGrounded, hitAerial: hitbox.hitAerial });
        // totalFrames as it was, the old open end (last-frame, above): the length readers read it as the last counter.
        totalFrames = Math.max(totalFrames, (window.end == null ? openEnd : end) + 1);
      }
    }
  }
  return windows.length ? { totalFrames, windows } : null;
}

/**
 * The length of an action state's animation as the vendored move data gives it -- slippi-js's totalFrames
 * (src/data/framedata.json), not checked against the disc's figatrees, with the corrections getMoveDamageWindows reads --
 * whether or not the move makes a hitbox; null where no entry gives one (a disc-only entry's NO_KNOWN_LOOP is no length).
 * Where getMoveDamageWindows has windows its totalFrames is at least this (never below it over the 853 states with disc
 * windows: the review of 30 Oct 2026, in scratch, .cache/debug/rev2-E-fd3.mjs); a move with none has no length there at
 * all: Falco's Fire Bird charge (states 353 and 354, PlyFalco5K_Share_ACTION_SpecialHiHold and SpecialHiHoldAir,
 * subactions 307 and 308) makes no hitbox on the disc, and is 42 frames here, as Fox's is. For Falco's charge the 42
 * agrees with the 532 charges measured leaving on frame 42 (OUTSTANDING.md 2d; scripts/probe-firefox-transitions.mjs);
 * read by firefox-charge-end (src/resolveAttacker.mjs).
 *
 * @returns {number | null}
 */
export function getMoveAnimationLength(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => correctedMove(characterName, key, moves[key])) : [correctedSpecial(characterName, getSpecialEntry(characterName, actionStateId))];
  const lengths = entries.map((move) => move?.totalFrames).filter((n) => typeof n === "number" && n > 0 && n < NO_KNOWN_LOOP);
  return lengths.length ? Math.max(...lengths) : null;
}

/** A state's interrupt frame, the vendored frame data's iasa (slippi-js's, src/data/framedata.json), read the way getMoveAnimationLength reads its length; null where none is given. Read by scripts/probe-crouch-at-hit.mjs since 9 Dec 2026. */
export function getMoveIasa(characterName, actionStateId) {
  const moves = movesFor(characterName);
  if (!moves) return null;
  const keys = universalKeys(characterName, actionStateId);
  const entries = keys ? keys.map((key) => correctedMove(characterName, key, moves[key])) : [correctedSpecial(characterName, getSpecialEntry(characterName, actionStateId))];
  const iasas = entries.map((move) => move?.iasa).filter((n) => typeof n === "number" && n > 0);
  return iasas.length ? Math.min(...iasas) : null;
}

// How far from the victim this action state's move has been seen to connect,
// body to body, where that passes the 30 units move timing allowed every move
// (src/data/move-reach.json, built by scripts/build-move-reach.mjs from
// replays outside both scored slices); null for any other.
export function getMoveReach(characterName, actionStateId) {
  characterName = nanaNameKeyedAs(characterName, actionStateId);
  // The measured table first, then the confirmed exceptions: moves that connect
  // too rarely for the 20-connect rule that built the table, whose entry rests
  // on something else. Each one carries its evidence in the file.
  const measured = moveReach.characters?.[characterName]?.[actionStateId] ?? null;
  if (measured !== null) return measured;
  return moveReach.confirmed?.[characterName]?.[actionStateId]?.reach ?? null;
}

// Whether this action state's hit windows, running back to back, are one hit
// list, so its late hitboxes can't hit anyone its clean ones did
// (src/data/spent-span-moves.json, built by scripts/build-spent-span.mjs from
// replays outside both scored slices *(those of its first build, 16 Sep 2026: replays 1-400, development, and 401-600,
// held out, both against lastHitBy; its replays 601-1400 scored since, against lastHitBy by 10 Oct 2026 and their
// sidecar records from 6 Nov 2026; rebuilt 20 Nov 2026, OUTSTANDING.md 7a, "The spent-span table rebuilt -- built")*).
export function isOneHitListMove(characterName, actionStateId) {
  return !!spentSpan.characters?.[characterName]?.includes(actionStateId);
}

// hit-lists (20 Nov 2026; OUTSTANDING.md 7a, "A swing spent by its own hit list -- built"; SDS_NO_HIT_LISTS=1 turns it
// off): whether the state's script gives a hitbox slot a victim list of its own on a frame after one counter and up to
// another, so that a fighter its swing hit at the first can be hit again by the second. A fighter hitbox hits each
// victim once, the victim kept on its slot's list (HitCapsule victims_1, src/melee/lb/types.h) until the list is
// emptied; a create command empties it where the slot is off or holds another hit group and no live slot of its group
// is left to copy from (the create handler in ft/ftaction.c, ftColl_800768A0 -> lbColl_80008440), and the clear and
// remove commands only switch slots off, the lists left in place (ftColl_8007AFF8, ftColl_8007AFC8 -> lbColl_80008428;
// doldecomp/melee 2f8eab8, the read workflow wf_592d4ef7-782, each claim put to two skeptics). The frames are
// src/data/hit-lists.json's, read off the disc by scripts/read-hit-lists.mjs: Mario's up special, 347 and 348, new
// lists at 3, 9, 11 and every other frame to 23. Measured before it was built: over every game with a record, the 12
// single-window states the swing probe had found re-hitting, whose scripts give new lists inside the window, hit the
// same victim again in one swing 6,348 times, every one across a new list (.cache/debug/rehit/count.mjs, tally.txt).
// Code that empties a list outside the script -- a Link's down aerial re-made after its bounce (ftColl_8007B064), a
// Sheik's chain (ftSeakSpecialS_LoopChainHitCollisions), a Ness's yo-yo in his up and down smashes, a Samus's grapple
// on the ground (it_802B7160) -- is not read here. The table holds more than the twelve: 26 states have one window, or
// one span of isOneHitListMove's, with a new list inside it (the commit review's count), a Roy's up smash among them;
// the test is asked of a span as of a window, and none of the spent-span table's 19 has a new list inside its span.
export function newHitListBetween(characterName, actionStateId, fromCounter, toCounter) {
  if (process.env.SDS_NO_HIT_LISTS === "1") return false;
  const frames = hitLists.characters?.[characterName]?.[actionStateId]?.newLists;
  if (!frames || fromCounter == null || toCounter == null) return false;
  return frames.some((f) => f > fromCounter && f <= toCounter);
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
//   *(libmelee's since, 20 Nov 2026, the disc's script agreeing with it: window-sources, LIBMELEE_TIMING_FIRST.)*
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
  // libmelee first where SSBWiki's window is read wrong (window-sources, LIBMELEE_TIMING_FIRST above).
  const first = windowSources() && LIBMELEE_TIMING_FIRST[characterName]?.includes(move);
  for (const source of first ? [libmelee.characters, ssbwiki.characters] : [ssbwiki.characters, libmelee.characters]) {
    const entry = source[characterName]?.[move];
    if (entry?.windows?.length && entry.totalFrames) return entry;
  }
  return null;
}

// Landing hitboxes: a few aerials strike again on the first frames of their
// landing lag — Pikachu's back aerial for 4% on frames 1-2, frame 1 if
// L-cancelled. The replay records those hits in the landing state (70-74,
// LandingAirN to LandingAirLw), which the vendored data has no entry for, so
// move timing read them through its lookback into the aerial, with the
// aerial's damage: a Game & Watch took exactly 4.00 from that landing while it
// was weighed against the back aerial's 9-12%. SSBWiki's aerial pages give
// each landing hitbox's frames and damage (src/data/framedata-ssbwiki-landing.json,
// read by scripts/fetch-ssbwiki-landing-hitboxes.mjs, with page revisions).
// Unlike the getup and ledge attacks, a landing state counts its first frame
// as 0: over replays 601-1400, Mario's down aerial landing hit 55 times on
// counter 0 and once on 1, Mewtwo's neutral aerial landing 10 times on 0, and
// Pikachu's down aerial landing 7 times on 0 and once on 1 — the wiki's
// frames 1-2. The normal and L-cancelled frames are merged; the normal
// landing's length loops the count.
const LANDING_STATE_AERIALS = { 70: "nair", 71: "fair", 72: "bair", 73: "upair", 74: "dair" };

function landingHitbox(characterName, actionStateId) {
  const aerial = LANDING_STATE_AERIALS[actionStateId];
  const entry = aerial ? ssbwikiLanding.characters[characterName]?.[aerial] : null;
  return entry?.windows?.length && entry.totalFrames ? entry : null;
}

// Moves that play a character's own animation and have no vendored entry at
// all: the decomp's motion-state table names the animation each of their
// states plays (src/data/special-states.json) and the vendored data has
// nothing at that subaction. Peach's forward smash is three of them — she
// swings a golf club, a frying pan or a tennis racket (AttackS4Club,
// AttackS4Pan, AttackS4Racket, 349-351) — so move timing had never seen her
// forward smash; her parasol (ItemParasolOpen and ItemParasolFall, 369-370)
// is another, and it cost a held-out hit, 3% on a Falco that only a Sheik's
// needle in flight could be fitted to. Link's and Young Link's second forward
// smash swing (AttackS42, 341) and the three grab aerials — Samus's Grappling
// Beam and their Hookshot (AirCatch, 357 and 360) — are the rest.
//
// Damage comes from each character's Melee page, the moveset table's own
// field for the move (scripts/fetch-ssbwiki-character-states.mjs, with page
// revisions); timing from libmelee's recording, since SSBWiki has no per-move
// page for any of them (scripts/extract-libmelee-states.mjs). Both agree with
// what the replays show over replays 601-1400: Peach's forward smashes hit for
// 13.00 and 17.00 (club), 17.00 (pan) and 12.00 (racket) on counters 16-18,
// her parasol for 3.00 on 10-15, Samus's beam for 4.00 on 9-16, Link's
// Hookshot 6.00 and Young Link's 5.00 on 10-13, and their second swing 16.38
// (18 x 0.91, one stale step) and 12.00 on 10-13.
//
// Donkey Kong's cargo throws (ThrowFF 361 to ThrowAirFLw 368) sit in the same
// table with damage and no window at all: the throw deals its 8%, 7% or 6% on
// release, with no hitbox and no freeze, so it is read through
// getThrowReleaseDamage above and the pairing in src/resolveAttacker.mjs
// rather than by timing.
// States no source has, measured from the replays themselves.
//
// Only where all three of the usual sources come up empty and the game is
// plainly landing a hitbox anyway, and only from replays outside both scored
// slices, with the counts kept so the evidence can be weighed.
//
// Luigi's Green Missile is the one case so far. Its hitbox is created by the
// launch script with a window the script never closes, and the fighter changes
// state the frame it opens -- the launch subaction's window runs from frame 4,
// and Luigi enters state 352 on frame 4 with his action state counter back at
// zero. So the hitbox belongs to the fighter while every lookup here is keyed
// to the state, and 352 has no subaction of its own with anything in it.
//
// What the replays say, over 799 games outside both slices
// (scripts/probe-hit-counters.mjs): the launch states 347, 348, 353 and 354
// land nothing at all, not once, and state 352 lands 21 hits, every one of
// them on counter 0. The damages are 25 five times, 5 five times, 22.75 twice
// and 14 once -- a charge move, which is why the disc's static 10 never
// appears: Green Missile is one of the moves whose damage the game writes at
// runtime (ftColl_8007ABD0, listed beside Shield Breaker and Giant Punch).
//
// > Superseded (21 Oct 2026, read off the decomp at 79b13a3): 352 is not the
// > state the hitbox is out in. ftluigi.c names it ftLg_MS_SpecialAirSEnd, the
// > state the missile's own hit puts Luigi in (ftLg_SpecialS_OnGiveDamage, its
// > deal_dmg_cb), at counter 0, on the hit's own frame -- which is why every hit
// > shows there. The hitbox is the launch's, carried into the flight, 351, and
// > that is where a hit shows when Luigi is hurt on the same frame
// > (CARRIED_HITBOX_STATES, below). The window at counter 0 stays: it is where an
// > unhurt Luigi's hits show. And the damage runs to 26, not 25: trunc(5 + 0.2333
// > a charge frame) at up to 91 frames, with a misfire's 25 -- four hits of 26
// > over every replay (scripts/probe-state-hits.mjs), every one answered right by
// > move timing within MOVE_DAMAGE_CEILING. The range below is left as measured.
// Ness's up smash is the other. Its disc window opens on frame 13 and the
// script never closes it, and the vendored file has no entry for the subaction
// to supply an animation length, so it could not be placed. The replays place
// it: over 799 out-of-slice games state 343 lands 8 hits, every one on counter
// 13, for 4 five times and a staled 3.76 and 3.52. His down smash and Kirby's
// two copies of Peach's neutral special are in the same position and take 0
// hits in 700 games, so they are left alone.
// Three more, found by scripts/audit-framedata.mjs: hitboxes the script opens
// and never closes, with no vendored animation length to close them against,
// so the window could not be placed. Measured the same way, over 1,700 games
// outside both scored slices, each landing on one counter and nothing else:
//
//   Pikachu 357  32 hits, all on counter 14, for 3 thirteen times, 2 twelve,
//                a staled 1.82 four times. The disc's window opens on 13 and
//                its damage reads 2, which the replays put at 3. *(Read since, 8 Dec 2026:
//                the first zip carries the start's 3, the second makes its own 2 --
//                ENTRY_CARRIED_HITBOX_STATES' Pikachu, below.)*
//   Bowser 362    4 hits, all on counter 32, all for 21, which is the disc's
//                figure exactly. This one settles a contradiction the audit
//                turned up: the disc opens the window on 32 while the vendored
//                entry says the whole animation is 39 frames and an earlier
//                read made it 31. The hits land on 32, so the disc is right.
//   Yoshi 368     7 hits, all on counter 20, for 16 five times and 14 twice,
//                against a disc window opening on 19 and a disc damage of 14.
//
// The other eight the audit flagged take 0 hits across those 1,700 games --
// Pikachu's three other Quick Attack states, Bowser's and Yoshi's grounded
// versions, Ness's down smash and Kirby's two copies of Peach's neutral
// special -- so they stay flagged rather than guessed at.
const MEASURED_STATES = {
  Luigi: { 352: { windows: [{ start: 0, end: 0 }], damage: { min: 5, max: 25 } } },
  Ness: { 343: { windows: [{ start: 13, end: 13 }], damage: { min: 4, max: 4 } } },
  Pikachu: { 357: { windows: [{ start: 13, end: 14 }], damage: { min: 2, max: 3 } } },
  Bowser: { 362: { windows: [{ start: 32, end: 32 }], damage: { min: 21, max: 21 } } },
  Yoshi: { 368: { windows: [{ start: 19, end: 20 }], damage: { min: 14, max: 16 } } },
};
// As in discOnlyEntry: a modulus no counter reaches, since nothing says this
// animation loops.
const MEASURED_NO_LOOP = 1e6;

// Luigi's Green Missile in flight: a state that carries the hitbox of the state before it. Read off the decomp
// (ftluigi.c and ftluigispecials.c at 79b13a3) and the disc. The launch's script (PlLg.dat subactions 299 and 305;
// 300 and 306 for a misfire) makes the missile's one hitbox on its frame 4, and on that frame the launch's animation
// callback writes the hitbox's damage and calls ftLg_SpecialSFly_Enter, which takes Luigi into ftLg_MS_SpecialAirS2
// (351) at the launch's own frame with Ft_MF_SkipHit -- the flag that keeps the hitboxes through a change of state.
// The flight's script (subaction 301) makes and clears none, so the launch's hitbox is out from counter 4 for the
// whole flight; the flight ends into ftLg_MS_SpecialAirSEnd (352), with no SkipHit, when the missile hits
// (ftLg_SpecialS_OnGiveDamage, its deal_dmg_cb), runs out, or meets a wall or the floor. 20260804T171447 f4257: a
// Luigi in the flight, counter 22, landed his missile on a thrown Captain Falcon on the frame the Falcon's body hit
// him, so the hit's frame shows Luigi in a damage state and the frame before in 351, which no lookup gave a hitbox.
// Its damage is the launch's, written as it runs (computedSpecialDamages in src/resolveAttacker.mjs): a whole number,
// 5 to 26, or a misfire's 25.
//
// Measured before it was built (scripts/probe-state-hits.mjs, every replay, the game's lastHitBy as the attacker, 21
// Oct 2026): of 282 missile hits, 255 show Luigi in 352 on counter 0 -- the state the missile's own hit puts him in,
// on the hit's frame, which is why MEASURED_STATES' 352 entry, above, found every hit there -- and 22 show him in 351
// the frame before a hit that hurt him as well. 18 of those trades were answered right, by the trade rule, and 4 were
// open: f4257, and three at 4.55, the missile's 5 at 0.91. Then over the whole collection (SDS_EXPERIMENTS=
// missile-flight, .cache/full-mfl against .cache/full-sshd, 21 Oct 2026), every answer compared: the four answered,
// each the record's attacker -- f4257 by the two-hit launch, 20221220T191448 f8261, 20221221T224757 f2454 and
// 20220629T234018 f2694 by exact damage -- and eighteen right answers moved from the trade rule to move timing or exact
// damage, the same player each; nothing anywhere turned wrong or open. SDS_NO_MISSILE_FLIGHT=1 turns it off.
const CARRIED_HITBOX_STATES = {
  Luigi: { 351: { from: [353, 354], windows: [{ start: 4, end: MEASURED_NO_LOOP - 1 }], damage: { min: 5, max: 26 } } },
};
// And the state a move's own hit puts its attacker in, on the hit's frame: its hitbox is gone by then, but on that frame
// the replay shows the attacker in it, at counter 0, so every rule that reads an unhurt attacker's state reads it.
// Jigglypuff's Rollout: its deal_dmg_cb, ftPr_SpecialS_8013D764 (ftpurinspecialn.c at 79b13a3), takes her from any
// rolling state -- SpecialNRelease 350, SpecialNTurn 351, SpecialAirNChargeRelease 358, SpecialAirNStartTurn 359 -- into
// ftPr_MS_SpecialNHit (362) on the hit; and Luigi's Green Missile's, ftLg_SpecialS_OnGiveDamage, into
// SpecialAirSEnd (352), above. Counted (scripts/probe-state-hits.mjs, every replay, the game's lastHitBy as the
// attacker, 21 Oct 2026): 938 Rollout hits show Jigglypuff in 362, every one on counter 0, at 7 to 18 -- 18 588 times,
// none above it but two not read (19, 19.76); 856 of them answered right by the freeze, 58 by move timing and the
// signatures, 10 open and one wrong, and the six open at 16 to 19.76 two-hit frames the freeze cannot settle
// (20260629T193105 f9807). The window and range are the replays'; the hitbox is the rolling states' own, its damage
// computed as it runs (computedSpecialDamages in src/resolveAttacker.mjs).
//
// Measured over the whole collection (SDS_EXPERIMENTS=breath-instance,flame-count,hit-state, .cache/full-bfh against
// .cache/full-fin, 21 Oct 2026), every answer compared and each changed one put to its experiment: seven open hits
// answered, every one the record's attacker -- f9807, and six Rollout hits of 16 to 19.76 over the older replays, five
// of them on two-hit frames -- and an error fixed, a Rollout that move timing had given a Pikachu (20220721T220635
// f3747); a broken hit, which has no truth to score, went from a holder by the pairing to the Jigglypuff, whose state
// shows her Rollout landing on that frame on the fighter he held, 10 halved (20221228T182324 f4474); and 909 right
// answers moved, the same player each -- 908 Rollout hits, 855 of them from the freeze, to exact damage, move timing
// and the two-hit launch, and one Green Missile hit from move timing to the two-hit launch. Nothing anywhere turned
// wrong or open. SDS_NO_HIT_STATE=1 turns it off.
const HIT_STATES = {
  Jigglypuff: { 362: { from: [350, 358], windows: [{ start: 0, end: 0 }], damage: { min: 1, max: 18 } } },
  Luigi: { 352: { from: [353, 354], windows: [{ start: 0, end: 0 }], damage: { min: 5, max: 26 } } },
};
// Sheik's chain: its hitboxes carried through the chain's states. Read off the decomp (ftseakspecials.c at 79b13a3) and the
// disc. SpecialSStart (349) and SpecialAirSStart (352) make the chain's hitboxes on their frame 22 -- 5 at the tip, 3
// behind it (PlSk.dat, the disc tables) -- and no script clears them; the chain item moves them onto its links each frame
// (ftSk_SpecialS_UpdateHitboxes, called from itseakchain.c, writes x914[hitbox_id]'s position), so the hit is Sheik's
// own. And every change of state the chain makes keeps them: into SpecialS (350) and SpecialAirS (353), and into the
// ends (351, 354), with Ft_MF_SkipHit, and between the ground and air versions with transition_flags, which carry it.
// So 350, 351, 353 and 354 have the start's hitboxes out at every counter, where the disc tables give them none and
// the census filed 20250418T224533 f6152 -- a Sheik in 351 on its counter 28 hitting a Fox for 3.00, the chain item
// gone the frame before -- as a data gap. Counted (scripts/probe-state-hits.mjs, every replay, the game's lastHitBy as
// the attacker, 23 Oct 2026): 154 hits in 350, 100 in 351, 18 in 353 and 9 in 354, at counters 0 to 34, every one a 3
// or a 5 or one of them staled (2.73, 4.55, 2.49, 2.79) but for four of 1 -- three in 351, one in 353 -- not read. Measured over the whole collection
// (SDS_EXPERIMENTS=sheik-chain-carry, .cache/full-spc against .cache/full-ssnd, beside split-projectiles and
// thrown-body-phantom, each changed answer put to its change by re-running it under each alone), every answer compared:
// f6152 answered, and two open hits over the replays scored against lastHitBy (20221221T231506 f89, 20230107T203006
// f984), and 102 right answers moved, every one a Sheik's -- 94 from the freeze rule to exact damage, the rest from the
// contested signature, projectile proximity and the trade rule -- the same player each; nothing anywhere turned wrong or
// open. SDS_NO_SHEIK_CHAIN=1 turns it off.
const SHEIK_CHAIN_CARRY = {
  Sheik: {
    350: { from: [349], windows: [{ start: 0, end: MEASURED_NO_LOOP - 1 }], damage: { min: 3, max: 5 } },
    351: { from: [349], windows: [{ start: 0, end: MEASURED_NO_LOOP - 1 }], damage: { min: 3, max: 5 } },
    353: { from: [352], windows: [{ start: 0, end: MEASURED_NO_LOOP - 1 }], damage: { min: 3, max: 5 } },
    354: { from: [352], windows: [{ start: 0, end: MEASURED_NO_LOOP - 1 }], damage: { min: 3, max: 5 } },
  },
};
const sheikChainCarry = () => process.env.SDS_NO_SHEIK_CHAIN !== "1";
// Jigglypuff's Rollout between the ground and the air: a state that, entered from another, keeps that state's hitbox
// and makes none of its own -- keyed on the state before, which the tables above cannot be, so read by the resolver
// (carriesHitboxesFrom; on by default, SDS_NO_ROLLOUT_CARRY=1 in src/resolveAttacker.mjs turns it off). Read off the
// decomp (ftpurinspecialn.c, doldecomp/melee master 598987c, by the residue investigation of 30 Oct 2026, group E, and
// its verifier): rolling off a ledge, ftPr_SpecialNRelease_Coll takes SpecialNRelease (350) into
// SpecialAirNChargeRelease (358), and landing, ftPr_SpecialAirNChargeRelease_Coll takes 358 into 350, each with
// Ft_MF_SkipHit -- which stops Fighter_ChangeMotionState clearing the hitboxes out (fighter.c) -- and Ft_MF_UpdateCmd,
// which runs the new state's script up to its frame through ftAction_8007349C (ftaction.c), skipping every command that
// is not generic, so the new state's frame-0 hitbox commands never run. Off the disc (PlPr.dat, the investigation's
// opE-hbflags.mjs): 350 makes three 20-degree hitboxes on its frame 0 (growth 120, base 30), 358 one of 90 degrees
// (growth 102, base 30), and neither script makes another. A 350 run entered from 348 or 349 takes neither flag
// (ftpurinspecialn.c), and makes its own. 20220413T211825 f6856: a Jigglypuff landed out of her air roll into 350 and,
// two frames on, hurt on the frame, rolled into a Jigglypuff at 36 + 18 percent: the 18, trunc(3 x (2 + 4.20)),
// launched her straight up at 4.342, which 358's hitbox gives at float precision and 350's (4.950) does not. Counted in
// scratch by the investigation over a 1-in-16 sample of the older replays (.cache/debug/opE-walk.mjs, 254 games): 3
// Rollout hits whose 350 run was entered from 358, every one fitting 358's hitbox and not 350's; 35 whose run came from
// 348, 349 or 351, 34 fitting 350's only and 1 neither. The turn (351) and the hit state (362) are not read here; three
// hits in 351 fit neither hitbox.
// *And Luigi's Cyclone since (11 Nov 2026, the merge session's order 4): ftLuigi_SpecialAirLw_AirToGround takes the air
// Cyclone (358) into the ground one (357) as it lands, and ftLuigi_SpecialLw_GroundToAir takes 357 into 358 as it
// lifts, each with FTLUIGI_SPECIALLW_FLAG, which holds Ft_MF_SkipHit and Ft_MF_UpdateCmd
// (ft/kinds/ftLuigi/ftluigispeciallw.c at doldecomp 2f8eab8), and the current animation frame. Off the disc (PlLg.dat,
// scripts/dump-subaction.mjs): 357's script (subaction 310) makes two 8s on frame 6, 358's (311) three 9s, both clear
// on 30 and make 12s on 43. Unlike the Rollout's, these are made after the state is entered, so a window is the state's
// that ran its first frame -- the resolver's windowRunOf, which reads every carry per window. Measured over every
// four-player Luigi game of both collections (.cache/debug/luigi-cyclone/census.mjs, census.txt): 244 hits landed in a
// state entered from the other; where the run changed before counter 6, the own state's figure, 24 of 24; at 6 or
// later, the carried one, 114 of 114; and one, main walk 4782 f2720, whose run went 358, 357 before 6, 358 at 11,
// dealing 357's 8. SDS_NO_CYCLONE_CARRY=1 leaves Luigi out.*
// *And Pikachu's Quick Attack since (8 Dec 2026): the zip's first run carries the start's hitbox and its second makes
// its own. Read off the decomp (ft/kinds/ftPikachu/ftpikachuspecialhi.c at doldecomp cf1955f): the start, 353 on the
// ground and 356 in the air, runs its 13 frames and, as its animation ends, enters the zip, 354 and 357, at frame 13
// with flags 10, Ft_MF_KeepGfx and Ft_MF_SkipHit (ft/forward.h), keeping the start's 3, made on its own frame 13 (PlPk.dat
// off the disc, scripts/build-framedata-disc.mjs: 353 and 356 a 3 at 13, 354 and 357 a 2 at 13). The zip ends into
// SpecialHiEnd, 355 and 358, with KeepGfx alone, which clears the hitboxes; a second zip from there (mv.pk.specialhi.x8)
// first enters the zip at frame 12 with KeepGfx alone and runs the animation a frame, which makes the zip's own 2 on
// 13, then enters it again at 13 with flags 10. Measured over every Pikachu game of the main collection, the victim's
// lastHitBy the Pikachu, frozen afresh (.cache/debug/pika-qa/census2.mjs, census2.txt): of 134 hits in a zip, a zip
// entered from the start dealt 3 on 53 and a staled 3 on 5, never a 2; one entered from the end dealt 2 on 60 and a
// staled 2 on 15; the last a 7 that was no zip's. Pichu's zip makes no hitbox (PlPc.dat). The measured range below,
// 2 to 3, was this. SDS_NO_QUICK_ATTACK_CARRY=1 leaves Pikachu out.*
// *And a Donkey Kong's Giant Punch since (9 Dec 2026, punch-carry; SDS_NO_PUNCH_CARRY=1 leaves him out): its swings'
// changes between the ground and the air, SpecialN (372) and SpecialAirN (377), SpecialNFull (373) and SpecialAirNFull
// (378), pass ftDk_MF_SpecialN_Coll -- ftCommon_GroundAirColl_MF, which holds Ft_MF_UpdateCmd, with Ft_MF_SkipHit
// (ft/kinds/ftDonkey/ftdonkeyspecialn.c, ftDonkey/forward.h, ftCommon/forward.h at doldecomp cf1955f) -- as the Cyclone's
// and the Hammer's do; the charge's own switches (CollCancel) carry nothing. The launch probe's 20250425T160216 f1036: a
// 378 at counter 17 landing into 373 at 18, the air script's 27, made in that frame's Anim, landing on a Sheik
// (OUTSTANDING.md 7a, "Five more ...", its 7 left).*
const ENTRY_CARRIED_HITBOX_STATES = {
  "Donkey Kong": { 372: [377], 377: [372], 373: [378], 378: [373] },
  Jigglypuff: { 350: [358], 358: [350] },
  Luigi: { 357: [358], 358: [357] },
  "Ice Climbers": { 343: [345], 345: [343], 344: [346], 346: [344] },
  Nana: { 359: [360], 360: [359] },
  Pikachu: { 354: [353], 357: [356] },
};
// hammer-carry (24 Nov 2026; SDS_NO_HAMMER_CARRY=1): the Squall Hammer's changes between the ground and the air --
// Popo's 343 and 345 (alone), 344 and 346 (with Nana), and Nana's 359 and 360 -- pass ftPp_MF_SpecialS_Coll, the flag word
// 0x0C4C528A, whose Ft_MF_SkipHit keeps the hitboxes out and whose Ft_MF_UpdateCmd catches the new script up to the
// counter (ftpopospecials.c, ftnanaspecials.c, ft/fighter.c's Fighter_ChangeMotionState, ftaction.c's ftAction_8007349C,
// at doldecomp 2f8eab8), as Luigi's Cyclone's (cyclone-carry); and a window its maker made stays out until the script
// then running next touches a slot (windowRunOf's endOf in src/resolveAttacker.mjs) -- fitting the six hits after a change
// that no window fitted (.cache/debug/climber-build/hammer/census-B2.txt). A carried state also stands noRoomFor aside
// (src/staleMoves.mjs, hasEntryCarriedHitboxes), so the second-hit no-room test no longer reads a Popo in the Hammer. OUTSTANDING.md 7a, "Belay's open hitbox and the Squall Hammer's carry — built".
export const hammerCarry = (characterName) => (characterName === "Ice Climbers" || characterName === "Nana") && process.env.SDS_NO_HAMMER_CARRY !== "1";
const entryCarried = (characterName) => (characterName === "Donkey Kong" && process.env.SDS_NO_PUNCH_CARRY === "1" ? null : characterName === "Luigi" && process.env.SDS_NO_CYCLONE_CARRY === "1" ? null : characterName === "Pikachu" && process.env.SDS_NO_QUICK_ATTACK_CARRY === "1" ? null : (characterName === "Ice Climbers" || characterName === "Nana") && !hammerCarry(characterName) ? null : ENTRY_CARRIED_HITBOX_STATES[characterName]);
/**
 * Whether an action state entered straight from `fromState` keeps that state's hitboxes and makes none of its own
 * (ENTRY_CARRIED_HITBOX_STATES): then getMoveHitboxes(fromState) is what is out, carried back through each such entry.
 * *(The Rollout's; since 11 Nov 2026 the Cyclone's entries carry only the windows already begun, the new state making
 * its own after, each window's maker read by the resolver's windowRunOf: the merge session's review of 14181f2.)*
 */
export function carriesHitboxesFrom(characterName, actionStateId, fromState) {
  return !!entryCarried(characterName)?.[actionStateId]?.includes(fromState);
}
/** Whether any entry to this action state carries the hitboxes of the state before it (ENTRY_CARRIED_HITBOX_STATES). */
export function hasEntryCarriedHitboxes(characterName, actionStateId) {
  return !!entryCarried(characterName)?.[actionStateId];
}
function carriedHitboxState(characterName, actionStateId) {
  const hitState = process.env.SDS_NO_HIT_STATE !== "1" ? HIT_STATES[characterName]?.[actionStateId] : null;
  if (hitState) return hitState;
  const chain = sheikChainCarry() ? SHEIK_CHAIN_CARRY[characterName]?.[actionStateId] : null;
  if (chain) return chain;
  if (process.env.SDS_NO_MISSILE_FLIGHT === "1") return null;
  return CARRIED_HITBOX_STATES[characterName]?.[actionStateId] ?? null;
}

function characterStateEntry(characterName, actionStateId) {
  const damage = ssbwikiStates.characters[characterName]?.[actionStateId];
  const timing = libmeleeStates.characters[characterName]?.[actionStateId];
  return damage || timing ? { damage, timing } : null;
}

/** Hit windows for a move the vendored data lacks, in getMoveHitFrameWindows' shape. */
function getSupplementalHitFrameWindows(characterName, actionStateId) {
  characterName = nanaNameKeyedAs(characterName, actionStateId);
  const measured = MEASURED_STATES[characterName]?.[actionStateId] ?? carriedHitboxState(characterName, actionStateId);
  if (measured) return measured.windows.map((w) => ({ totalFrames: MEASURED_NO_LOOP, start: w.start, end: w.end }));
  const landing = landingHitbox(characterName, actionStateId);
  if (landing) {
    const counters = new Set();
    for (const { start, end } of [...landing.windows, ...(landing.lcancelWindows ?? [])]) for (let f = start; f <= end; f++) counters.add(f - 1);
    const sorted = [...counters].sort((a, b) => a - b);
    const windows = [];
    for (const c of sorted) {
      const last = windows[windows.length - 1];
      if (last && c === last.end + 1) last.end = c;
      else windows.push({ totalFrames: landing.totalFrames, start: c, end: c });
    }
    return windows;
  }
  const entry = supplementalTiming(characterName, actionStateId) ?? characterStateEntry(characterName, actionStateId)?.timing;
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

/** Damage range for a move the vendored data lacks: a landing hitbox's, else its SSBWiki page, else what the replays measure, else the character page's moveset table. */
function getSupplementalDamageRange(characterName, actionStateId) {
  characterName = nanaNameKeyedAs(characterName, actionStateId);
  const measured = MEASURED_STATES[characterName]?.[actionStateId] ?? carriedHitboxState(characterName, actionStateId);
  if (measured) return { ...measured.damage };
  const landing = landingHitbox(characterName, actionStateId);
  if (landing) return landing.damage ? { min: landing.damage.min, max: landing.damage.max } : null;
  const state = characterStateEntry(characterName, actionStateId)?.damage?.damage;
  if (state) return { min: state.min, max: state.max };
  const move = SUPPLEMENTAL_STATE_MOVES[actionStateId];
  if (!move) return null;
  const damage =
    ssbwiki.characters[characterName]?.[move]?.damage ??
    MEASURED_DAMAGE[characterName]?.[move] ??
    ssbwiki.movesetTables?.[characterName]?.damage?.[move];
  return damage?.min != null && damage?.max ? { min: damage.min, max: damage.max } : null;
}
