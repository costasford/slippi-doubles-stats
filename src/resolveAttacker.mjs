// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Original logic for this project — not derived from @slippi/slippi-js
// source, though it consumes its public State/type exports. Licensed
// LGPL-3.0-or-later to match the rest of this package; see LICENSE.
//
// Attacker-resolution logic for doubles replays, ported from the
// repro-lastHitBy.mjs pairing technique documented in the writeup.
//
// slippi-js's own ConversionComputer/ComboComputer don't actually read the
// raw `lastHitBy` field at all — in singles they simply assume "the other
// player" caused any damage the opponent takes, because there IS only one
// other player. That assumption breaks in doubles (3 possible attackers),
// which is why those computers are hard-gated to exactly 2 players
// upstream. This module supplies the missing piece: per-frame attacker
// resolution for held states, so a doubles-aware computer can substitute a
// real identity for that assumption instead of guessing.

import { State, characters } from "@slippi/slippi-js";

// characters.getCharacterInfo throws on a null or undefined id -- "Cannot read
// properties of undefined (reading 'toString')" -- so every call here that read
// `characterByIndex?.get(i)` was writing a guard that could not work: the
// optional chain anticipated a missing map and then handed undefined to a
// function that crashes on it, and the `?.name` afterwards never ran. Since
// resolveAttacker is exported, a caller who omits the character map (the fourth
// of six positional arguments) got a TypeError out of node_modules instead of
// the documented null. This declines instead.
const infoFor = (charId) => (charId == null ? null : characters.getCharacterInfo(charId));
import { getPummelHitFrame, getPummelDamageRange, getMoveHitFrameWindows, getMoveDamageRange, getMoveHitboxDamages, getMoveReach, getThrowReleaseDamage, isOneHitListMove, moveCouldBeElectric, getMoveHitboxes, getThrowHitboxes, getSmashCharge, getHoldTransfer, getMoveDamageWindows, getSubactionIndex, getReachTransfer, hitboxReaches } from "./framedata.mjs";
import { flagByte, charactersOnFrame } from "./replayFlags.mjs";
import { launchSpeed, knockbackUnits, weightOf, SILENT_BELOW_SPEED, CROUCH_CANCEL, CROUCH_CANCEL_STATES, LAUNCH_DECAY, recordedLaunchSpeeds, combinedLaunchRange, JAB_RESET_UNDER, SMASH_CHARGING_KNOCKBACK, DOWN_STATES, CAPE_ELEMENT, CAPE_AIR_SPEED, CAPE_GROUND_SPEED, KNOCKBACK_TO_SPEED, TUMBLE_THRESHOLD } from "./knockback.mjs";
import groundFrictionData from "./data/ground-friction.json" with { type: "json" };
import kirbyStarData from "./data/kirby-star-damage.json" with { type: "json" };
import turnipFaces from "./data/turnip-faces.json" with { type: "json" };
import itemThrowData from "./data/item-throw.json" with { type: "json" };
import throwReleaseData from "./data/throw-release.json" with { type: "json" };
import { createStaleMoves, moveIdOf, FIRING_MOVES, FIRING_RADIUS } from "./staleMoves.mjs";
import { isMagnifyingGlassTick, hitDamage, isSelfDamage } from "./magnifyingGlass.mjs";

// Victim action-state -> attacker-side action-state(s) that mechanically
// require contact. Same pairing table as repro-lastHitBy.mjs / the writeup.
//
// CAPTURE_START..CAPTURE_END (0xdf-0xe8) covers every sub-state of "actively
// being held by a grab" — the initial grab-connect reaction as well as each
// repeated pummel tick, not just one specific pummel frame — so it's
// matched as a range against the attacker's own GRAB..PUMMEL range
// (0xd4-0xda, which includes one unnamed transitional frame right before a
// throw is chosen), rather than one hardcoded state pair.
const HELD_RANGE = [State.CAPTURE_START ?? 0xdf, State.CAPTURE_END ?? 0xe8];
// GRAB..THROW_DOWN (0xd4-0xde): confirmed against real replay data that a
// throw's own "holding" sub-state (0xda-0xde, before the dedicated
// THROWN_* victim range at 0xef-0xf2 even applies) can last well over 20
// frames and deal its own damage tick mid-hold — not just an instantaneous
// release — so it's a valid candidate state alongside plain grab/pummel.
const GRABBING_RANGE = [State.GRAB ?? 0xd4, State.THROW_DOWN ?? 0xde];
// How many frames back to search for a grabbing-range candidate who's
// since moved on, when nobody's currently in it (see the "just released"
// search below) — generous because confirmed real lag has grown each time
// a new case surfaced (1 frame for a throw's release, 2 for a dair
// landing, 3 for an Ice Climbers hold releasing into shield).
const JUST_RELEASED_LOOKBACK = 10;
const PAIRS = {
  0xef: { attackerStates: [State.THROW_FORWARD] }, // THROWN_FORWARD
  0xf0: { attackerStates: [State.THROW_BACK] }, // THROWN_BACK
  0xf1: { attackerStates: [State.THROW_UP] }, // THROWN_UP
  0xf2: { attackerStates: [State.THROW_DOWN] }, // THROWN_DOWN
  // Donkey Kong throwing the player he carries: they play the common ThrownF*
  // states (271-274) while he plays his own, on the ground and in the air (the
  // decomp's ftDk_MS_ThrowFF 361 to ThrowFLw 364 and ThrowAirFF 365 to
  // ThrowAirFLw 368). The throw deals its damage on release, freezing nobody,
  // so nothing else can speak for it — 8% forward and back, 7% up, 6% down
  // ("Donkey Kong (SSBM)", his Kong Karry row, and the same figures on 64 real
  // hits over replays 601-1000).
  271: { attackerStates: [361, 365] },
  272: { attackerStates: [362, 366] },
  273: { attackerStates: [363, 367] },
  274: { attackerStates: [364, 368] },
};
// Fox/Falco special-move states that put a hitbox on anyone standing too
// close, without the victim's lastHitBy ever updating.
//
// Only 0x168 belongs here, and checking the vendored data against the list
// is what showed it. Cross-referencing every labelled hit's attacker state
// against the standardised move id the game records shows 0x168 carrying
// "Down B" on 100% of 90 hits — it's the Shine — and the frame data backs
// that exactly: a 3-frame animation whose hitbox lives on frame 1, dealing
// 5% for Fox and 8% for Falco, as the Melee pages' hitbox and timing tables
// have it ("Fox (SSBM)/Down special", rev 1970258; "Falco (SSBM)/Down
// special", rev 2041805).
//
// The other three were wrong. 0x169 has an entry but no hit windows and no
// hitboxes at all, so it cannot legitimately deal damage, yet it accounted
// for 5 of this rule's 24 mis-attributions over 400 files. 0x133/0x134
// have no entry whatsoever: at SPECIAL_STATE_OFFSET they would be
// subactions 260/261, below the 295-320 band where Fox's specials actually
// live, so they were never special states under this file's own mapping. A
// previous version of this comment claimed the framedata carried looping
// Firefox-charge hits on frames 20, 22, 24 ... 34 for them; it does not,
// and nothing in the vendored data supports it.
const FOX_SPECIAL_HITBOX_STATES = [0x168];
const FOX_CHAR_ID = 2;
const FALCO_CHAR_ID = 20;
const FOX_SPECIAL_HITBOX_RADIUS = 20;

// Mario's Cape / Dr. Mario's Super Sheet, identified the same empirical
// way as the Blaster states: these are the states Mario is in when he
// spawns the cape entity (item type 83) in real replays. It's a real
// hitbox (7-10% depending on spacing and whether it's grounded) that,
// like the other special-move hitboxes here, can land without the
// victim's lastHitBy ever updating.
const MARIO_CHAR_ID = 8;
const DR_MARIO_CHAR_ID = 22;
const CAPE_STATES = [0x159, 0x15a];
const CAPE_RADIUS = 20;
// Cape hits for 7-10% depending on spacing; staling can drive that well
// down but never up, so anything outside this band wasn't the cape.
const CAPE_MIN_DAMAGE = 2.0;
const CAPE_MAX_DAMAGE = 11.5;

const CAPTURE_CAPTAIN = 0x113;
// The state a Falcon/Ganon sits in while holding a Falcon Dive / Dark Dive
// catch — see the CAPTURE_CAPTAIN branch below for how this was identified.
const FALCON_DIVE_HOLD_STATE = 0x163;
const CAPTAIN_FALCON_CHAR_ID = 0;
const GANONDORF_CHAR_ID = 25;
const UP_B_MOVE_ID = 20;

function inRange(value, [lo, hi]) {
  return value >= lo && value <= hi;
}

// Ablation hook for the accuracy harness. Set SDS_DISABLE_METHODS to a
// comma-separated list of method names ("laser", "trade", ...) to measure
// what a rule is really contributing — both the accuracy it buys and the
// real hits it is the only thing resolving. A rule can look weak on
// precision and still be load-bearing, so this exists to check rather than
// assume before removing one. Unset in normal use, where it does nothing.
const DISABLED_METHODS = new Set(
  (process.env.SDS_DISABLE_METHODS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean),
);

function allow(result) {
  if (!result || DISABLED_METHODS.has(result.method)) return null;
  const excluded = KNOCKED_LOOSE[KNOCKED_LOOSE.length - 1];
  return excluded != null && result.index === excluded ? null : result;
}
// The holder whom the hit on the fighter they held knocked loose (knockedLooseHolder), whom no rule may name for that
// fighter on that frame: one per resolution, a stack because a rule can resolve another fighter's hit on the way.
const KNOCKED_LOOSE = [];

// Candidate-change hook for the accuracy harness, same spirit as
// SDS_DISABLE_METHODS: name experiments in SDS_EXPERIMENTS (comma
// separated) to run a proposed change without making it the default. Off
// unless named. A proposal only becomes the default once it measures better
// than the baseline, including on replays it wasn't developed against —
// scripts/diff-variants.mjs compares two settings hit by hit. Every proposal
// it has carried so far either became the default or was deleted, with its
// measurements recorded where it would have lived — the latest of each being
// exact damage asked before move timing, and allowing a hit its whole damage
// on the frame the victim is let go; since then, command grabs read off the
// holding bit (resolveViaCommandGrabHolder), and each player's character as the
// frame records it (resolveAttacker, below), both of which became the default.
// So did the magnifying glass's point taken off a frame's damage wherever it is
// read as a hit's (hitDamage, src/magnifyingGlass.mjs; SDS_NO_GLASS_CHARGE=1), and
// the freeze read on a two-hit frame as the game builds it -- the credited hit's
// element, the landed float's whole number (twoHitFreeze; SDS_NO_TWO_HIT_FREEZE=1).
// So did the crouch a hit resolves in, read off the hit's own frame (freezeCrouched and
// knockbackCrouched; SDS_NO_CROUCH_AT_HIT=1).
// So did a laser's beam, read off the disc (inLaserBeam; SDS_NO_LASER_BEAM=1).
// So did two more of a turnip's hit signatures (TURNIP_MORE_SIGNATURES; SDS_NO_TURNIP_SIGNATURES=1).
// So did a shot fired point-blank, its shooter's back to the victim (FIRING_OVERLAP;
// SDS_NO_FIRING_OVERLAP=1). So did the launch read the way the game builds it, at float precision
// (launchModelFits; SDS_NO_LAUNCH_MODEL=1). So did a Kirby's spat star (resolveViaKirbyStar;
// SDS_NO_KIRBY_STAR=1), and the holder transfer on the grab's own frame (resolveViaTransferFrame;
// SDS_NO_GRAB_FRAME_TRANSFER=1), and the thrown body's switch-off by speed (throwerOf;
// SDS_NO_THROWN_SPEED=1), and a phantom's half landing on a refreeze (resolveViaPhantomHit;
// SDS_NO_PHANTOM_REFREEZE=1), and the damage on the frame the move is on (damagesOutOn;
// SDS_NO_WINDOW_DAMAGE=1), and six more items' hit signatures (MORE_ITEM_SIGNATURES;
// SDS_NO_MORE_ITEM_SIGNATURES=1), and a turnip's damage exactly (resolveViaTurnip; SDS_NO_TURNIP_EXACT=1).
// And several needles landing on one frame (needleCountOn; SDS_NO_NEEDLE_COUNT=1), and Samus's charge
// shot and missile by their state (samusProjectileDamage; SDS_NO_SAMUS_EXACT=1), and an item's tip hit landing as
// the freeze runs out (resolveViaItemTipHit; SDS_NO_ITEM_TIP=1), and a Firefox's travel landing as its fighter is
// hit (firefoxTravelAfter; SDS_NO_FIREFOX_TRAVEL=1), and a Donkey Kong's carry released (resolveViaCargoRelease;
// SDS_NO_CARGO_RELEASE=1), and an exact knockback tie in a two-source split going to the lower index (splitTieLower;
// SDS_NO_SPLIT_TIE_LOWER=1), and a turnip that bounced off its victim without changing state (turnipBounced;
// SDS_NO_TURNIP_BOUNCE=1), and a Link's or Young Link's boomerang by its state (boomerangDamage;
// SDS_NO_BOOMERANG_EXACT=1), and a phantom's half landing on its own freeze's count (resolveViaPhantomTimer;
// SDS_NO_PHANTOM_TIMER=1). And Mario's cape and Dr. Mario's sheet read as the props they are (isProp;
// SDS_NO_CAPE_PROP=1), a landed signature turned down where its owner's own fresh freeze is too short for the
// victim's (resolveViaLandedSignature; SDS_NO_SIGNATURE_FREEZE=1), the one fresh freeze on the frame past the reach
// the rules allow (resolveViaSoleFreeze; SDS_NO_SOLE_FREEZE=1), and the phantom rules asked for a held fighter before
// the pairing (SDS_NO_HELD_PHANTOM=1). And a thrower hit before their throw let go, read off the disc's release
// frames (throwLetGo; SDS_NO_THROWER_HIT_RELEASE=1), the item signature deferring to the two-hit rules on a two-hit
// frame (SDS_NO_ITEM_SIGNATURE_TWO_HITS=1), a held fighter's exact half of another's hit (resolveViaHeldHalf;
// SDS_NO_HELD_HALF=1), and a projectile on a thrown fighter on the frame the throw lets go
// (resolveViaReleaseProjectile; SDS_NO_RELEASE_PROJECTILE=1). And a throw's shot on the frame it is fired, and after
// its thrower is hit out of the throw (throwFiresNow; SDS_NO_THROW_SHOT_FRAMES=1), and a phantom's half at least 1
// (phantomFloorFits; SDS_NO_PHANTOM_FLOOR=1). And the two-source split reading only the hitboxes out on the frame
// (SDS_NO_SPLIT_BOXES_ON_FRAME=1). And Luigi's Green Missile in flight, carrying the launch's hitbox (CARRIED_HITBOX_STATES in
// src/framedata.mjs; SDS_NO_MISSILE_FLIGHT=1), and an item's own hitbox swept over the frame, read off the disc for a
// Thunder bolt, a Fox's Illusion and a Falco's Phantasm (itemHitboxReached; SDS_NO_ITEM_HITBOX=1). And Bowser's Fire
// Breath, its instance renewed after the first flame of every twelve (src/staleMoves.mjs, breathInstance;
// SDS_NO_BREATH_INSTANCE=1) and several of its flames on one frame (KOOPA_FLAME_ITEM; SDS_NO_FLAME_COUNT=1), and the
// state a move's own hit puts its attacker in carrying the hitbox that hit -- Rollout's SpecialNHit, the Green
// Missile's end (HIT_STATES in src/framedata.mjs; SDS_NO_HIT_STATE=1). And a near knockback tie in a two-source split
// going to the larger (SDS_NO_SPLIT_NEAR_LARGER=1), the split where the attackers' own freezes show two hits
// (SDS_NO_SPLIT_ATTACKER_FREEZE=1), a hit's freeze its victim's countdown hides (victimFroze; SDS_NO_HIDDEN_FREEZE=1),
// Pikachu's Thunder Jolt by its kind and state (pikachuJoltDamage; SDS_NO_JOLT_BY_STATE=1), a boomerang flying home
// (boomerangFigure; SDS_NO_BOOMERANG_HOME=1), and a grab caught as its grabber is launched (resolveViaCatchRelease;
// SDS_NO_CATCH_RELEASE=1). And a cape's launch at its fixed speed (CAPE_ELEMENT in src/knockback.mjs; SDS_NO_CAPE_LAUNCH=1),
// the launch overruling move timing where the fighter it fits froze afresh (SDS_NO_LAUNCH_OVERRULE=1), Young Link's bomb's
// explosion (YOUNG_LINK_BOMB; SDS_NO_YLINK_BOMB=1), a holder's own pummel read only where the freeze is the pummel's
// (SDS_NO_PUMMEL_FREEZE=1), and a Fox laser on a thrown fighter as the throw lets go, unfrozen
// (SDS_NO_RELEASE_FOX_LASER=1). And the grab release's holder by the game's holding bit (SDS_NO_RELEASE_HOLDER_BIT=1),
// and Nana's own throws and hits -- the throw rule asking her state, move timing her hit frame where she froze afresh
// (SDS_NO_NANA_THROW=1, SDS_NO_NANA_WINDOW=1), and as the thrower of a flying body (throwerOf; SDS_NO_NANA_THROWN=1). And
// Mewtwo's Shadow Ball by its state (SHADOW_BALL_DAMAGE; SDS_NO_SHADOW_BALL=1). And the move-timing overrule where the
// pick gets no launch verdict (SDS_NO_OVERRULE_NULL=1), and the Ice Climbers' Ice Shot by its speed (ICE_SHOT_ITEM;
// SDS_NO_ICE_SHOT=1). And the needle rule standing aside for a fighter in an attack frozen afresh beside the victim for
// exactly the damage (SDS_NO_NEEDLE_FREEZE=1), and exact damage reading Nana's moves (SDS_NO_EXACT_NANA=1). And a thrown
// fighter on a frame their thrower is launched, read in the order the game runs the frame (resolveViaTransferFrame): the
// throw's own hitbox coming out on it (ownHitOnLaunch; SDS_NO_THROW_OWN_HIT=1), the release and a hit on the frame it
// lets go (releaseAndHit; SDS_NO_RELEASE_AND_HIT=1), nothing transferred on that frame (SDS_NO_TRANSFER_AFTER_RELEASE=1),
// and a transfer's hit under a freeze the countdown hides (SDS_NO_TRANSFER_HIDDEN_FREEZE=1). And the throw rule counting
// its own hitbox once (throwHitboxUnspent; SDS_NO_THROW_HITBOX_SPENT=1) and reading the release with its thrower unhurt
// (SDS_NO_RELEASE_AND_OTHER_HIT=1), a thrown body's own 6 read first (resolveViaThrownBody; SDS_NO_THROWN_BODY_FIRST=1),
// and a body's thrower the nearer of two throwing at once (throwerOf; SDS_NO_THROWER_OF_NEARER=1). And the thrown body
// with its thrower's own hitbox (SDS_NO_THROWN_BODY_AND_OWN=1), and no rule naming a holder knocked into a damage state
// unhurt (knockedLooseHolder; SDS_NO_KNOCKED_LOOSE_HOLDER=1). And the own-hit reading taking a holder's pummel
// (SDS_NO_PUMMEL_OWN_HIT=1), a throw shot's beam by its own hitboxes (inLaserBeam; SDS_NO_THROW_SHOT_BEAM=1), and a Samus
// bomb's explosion over the 18 frames its hitbox is out (samusBombExplosionOut; SDS_NO_BOMB_EXPLOSION_FRAMES=1). And a
// dive caught as its diver is launched (getReachTransfer; SDS_NO_DIVE_CATCH_RELEASE=1), and a command grab's captured
// fighter taking hits halved (commandCaptured; SDS_NO_COMMAND_CAPTURE_HALVED=1). And a Sheik's needle bouncing off its
// victim's body where its owner's record says it landed (needleOnBody; SDS_NO_NEEDLE_BODY=1), and the stale table pushing a
// shot that landed as the second of two hits on one frame (src/staleMoves.mjs, staleSecondShot;
// SDS_NO_STALE_SECOND_SHOT=1). And projectiles among the two-source split's sources (splitProjectileOptions;
// SDS_NO_SPLIT_PROJECTILES=1), a thrown body's tip hit read by the phantom rules (phantomExactFits;
// SDS_NO_THROWN_BODY_PHANTOM=1), and Sheik's chain, its hitboxes carried through its states (SHEIK_CHAIN_CARRY in
// src/framedata.mjs; SDS_NO_SHEIK_CHAIN=1). And a Beam Sword a Peach pulled, thrown or knocked loose, read the turnip's way
// (THROWN_COMMON_ITEMS; SDS_NO_THROWN_SWORD=1), and a Bowser's flame a hit's projectile only while its hitbox lives
// (src/staleMoves.mjs, FLAME_HITBOX_LIFETIME; SDS_NO_STALE_FLAME_LIFE=1). And the throw-laser rule taking a bystander
// thrown by somebody else within its look-back (SDS_NO_THROW_LASER_BYSTANDER=1), and a Fox's unseen throw shot on a
// thrown fighter as the throw lets go (resolveViaReleaseProjectile; SDS_NO_RELEASE_THROW_SHOT=1). And Peach's Toad a prop
// (PROP_ITEMS; SDS_NO_TOAD_PROP=1), and her Toad's spore's 3 (PROJECTILE_DAMAGES; SDS_NO_PEACH_SPORE=1). And exact damage
// reading the swing of a fighter sung to sleep as it landed (DAMAGE_SONG_STATE; SDS_NO_SUNG_ATTACKER=1), and a shot fired
// by a shooter the hit on the frame turned round (SDS_NO_FIRING_FACING_HIT=1). And a turnip whose face is known ruled in
// by its figure where exact damage stands aside for items (turnipDamagesOf; SDS_NO_TURNIP_FIGURE=1), and a Pikachu's jolt
// companion's 7 kept through a reflection (PIKACHU_COMPANION_DAMAGE; SDS_NO_JOLT_REFLECTED=1). And a Link's dropped bomb
// going off as an item signature (MORE_ITEM_SIGNATURES; SDS_NO_BOMB_DROPPED=1), and Din's Fire's explosion appearing
// (SDS_NO_DIN_EXPLOSION=1), and an item expiring only from a timer of 1 (ITEM_NATURAL_EXPIRY_THRESHOLD;
// SDS_NO_EXPIRY_ONE=1). And exact damage's firing branch reading a throw's shot only on a frame the throw fires
// (SDS_NO_FIRING_THROW_FRAMES=1), that frame read strictly (throwFiresNow; SDS_NO_SHOT_FRAME_STRICT=1). And Link's and
// Young Link's bombs read by state, thrown or dropped the thrown-item formula on their contact, unstaled (bombDamages,
// bombUnstaled; SDS_NO_BOMB_FIGURE=1). And a held item thrown and landing on one frame at its thrower's speed, read off the
// disc (throwSpeedOf, src/data/item-throw.json), and Mr. Saturn among the thrown items (SDS_NO_THROW_SPEED=1). And a held
// bomb thrown on the frame it lands measured from where it shows then (SDS_NO_BOMB_HELD_POSITION=1), and the climbers'
// throws read under their disc name, Popo (THROW_RELEASE_NAMES; SDS_NO_IC_RELEASE=1), and their item throws so too
// (SDS_NO_IC_ITEM_THROW=1). And a held or thrown fighter hit by their own bomb going off, the hit theirs (ownBombOnHeld;
// SDS_NO_OWN_BOMB_HELD=1). And a Link's or Young Link's bomb's explosion a hitbox only on its own frames
// (bombExplosionSpent; SDS_NO_BOMB_EXPLOSION_OUT=1), and its hitboxes swept over the frame against the victim's body
// by state (BOMB_HITBOX_RADII; SDS_NO_BOMB_HITBOX=1); and a thrown or dropped one whose owner's lastAttackLanded turns
// to the thrown item's move a source for the two-source split (BOMB_SPLIT_BOXES; SDS_NO_SPLIT_BOMBS=1). And the phantom
// rule's guard skipped for a victim in a damage state, not a thrown body (SDS_NO_PHANTOM_HURT_VICTIM=1), and a clanked
// attacker read at the state before (SDS_NO_PHANTOM_CLANK=1); and an item's tip hit read off a laser's beam
// (SDS_NO_TIP_BEAM=1). And a throw's shots fired by its script's own timer (throwFiresNow, src/data/throw-release.json's
// shotTimers; SDS_NO_SHOT_TIMER=1). And the readings of the residue investigation of 28 Oct 2026, measured all on
// together and each changed answer put to its own (OUTSTANDING.md 2d and 2e): the two-source split on a thrown victim
// (SDS_NO_SPLIT_THROWN=1); a Samus bomb's pick in the stale table and its bounce re-making its hitbox (src/staleMoves.mjs,
// SDS_NO_BOMB_PICK=1; samusBombBounced, SDS_NO_BOMB_BOUNCE=1); a thrown body's partner trading mid-attack only with a
// hitbox out (hitboxOutOneFrameOn; SDS_NO_PARTNER_HITBOX=1); a Link's bomb caught and thrown on (SDS_NO_CAUGHT_BOMB=1);
// a needle vanished beside the victim, or its owner's record standing, a split source (splitProjectileOptions;
// SDS_NO_SPLIT_VANISHED_NEEDLE=1); the item rule standing aside for an owner's Fox shots alone
// (SDS_NO_LASER_STAND_ASIDE=1); the item-owner rule deferring to another fighter landing (SDS_NO_ITEM_OWNER_DEFER=1);
// Nana's throws, the climbers' instances told apart and a puff read through them (SDS_NO_CLIMBER_THROW=1;
// climberInstances in src/staleMoves.mjs, SDS_NO_CLIMBER_INSTANCES=1; resolveViaHiddenPuff, SDS_NO_HIDDEN_PUFF=1);
// Ness's bat and yo-yo props (PROP_ITEMS, and src/staleMoves.mjs's PROP_ITEM_TYPES; SDS_NO_BAT_PROP=1) and the release
// guarded by a hitbox out (hitboxCouldBeOut; SDS_NO_RELEASE_GUARD_HITBOX=1); Samus's missile a split source
// (SDS_NO_SPLIT_MISSILE=1); the split on a held victim (held-split; SDS_NO_SPLIT_HELD=1); a pummeler knocked loose
// (SDS_NO_KNOCKED_PUMMEL=1); exact damage standing aside where both freezes are short of a fit
// (SDS_NO_TWO_FREEZES_SHORT=1); the two-hit launch by its angle (SDS_NO_TWO_HIT_ANGLE=1); a cargo throw's slot
// (cargoThrowSlotFits; SDS_NO_CARGO_SLOT=1); a body swung from a hold (swungFromHold; SDS_NO_SWUNG_FROM_HOLD=1); a needle
// no longer flying spent (SDS_NO_NEEDLE_SPENT=1); Shadow Ball's cap by its state (shadowBallCap; SDS_NO_BALL_CAP=1); a
// flyer read only in DamageFly (DAMAGE_FLY_RANGE; SDS_NO_FLYER_DAMAGEFLY=1); a Vanish that landed on nobody
// (vanishLandedOnNobody; SDS_NO_VANISH_LANDED=1); a shield hit's freeze not a landing (shieldHitState;
// SDS_NO_GUARD_NOT_LANDING=1); a Link's down aerial re-armed after a bounce (dairRearm; SDS_NO_DAIR_REARM=1); move
// timing's window projected for a hurt candidate (SDS_NO_WINDOW_PROJECTED=1); and the throw-laser cap by the shots out
// (SDS_NO_THROW_SHOT_CAP=1). And a needle ruled out by its victim's launch, by its side and by its angle
// (needleNotCredited; SDS_NO_NEEDLE_SIDE=1, SDS_NO_NEEDLE_ANGLE=1), and a spent needle no suspect of exact damage's
// (SDS_NO_NEEDLE_SPENT_EXACT=1; OUTSTANDING.md 2d, "A needle its victim's launch rules out"). And a PK Fire pillar's
// figure read by its own clock (pillarFigure; SDS_NO_PKFIRE_PILLAR_CLOCK=1), and a bolt still flying where it hit fitted
// at a 2 under 1 (boltUnderOne; SDS_NO_PKFIRE_BOLT_UNDER_ONE=1; OUTSTANDING.md 2d, "A PK Fire pillar's figure, by its
// own clock"). And a tip past the reach where its fighter's was the only hitbox out (soleHitboxOut;
// SDS_NO_SOLE_HITBOX_TIP=1), a held fighter's hit read off its lander's own record (resolveViaHeldLanding;
// SDS_NO_HELD_LANDING=1), and exact damage's fit read against the launch (exactLaunchOverrule;
// SDS_NO_EXACT_LAUNCH_OVERRULE=1; OUTSTANDING.md 2e, "The last three past the reach"). And the first sixteen readings of
// the older replays' open hits (OUTSTANDING.md 2e, "The older replays' open hits, read"): a hitbox's ground and air bits
// read off the disc (hitboxGroundAir; SDS_NO_HITBOX_GROUND_AIR=1), the split's none-alone test asked of fighters' hits
// (splitNoneAlone; SDS_NO_SPLIT_NONE_ALONE=1), a Nana as a thrown body's flyer (thrownBodyNana;
// SDS_NO_THROWN_BODY_NANA=1), a flyer's own booking (thrownBodyBooked; SDS_NO_THROWN_BODY_BOOKED=1), its thrower's
// shots read as the throw-laser rule reads them (thrownBodyShots; SDS_NO_THROWN_BODY_SHOTS=1), the forward throw's
// Shadow Ball (shadowBallThrow; SDS_NO_SHADOW_BALL_THROW=1), the item tip's refreeze (itemTipRefreeze;
// SDS_NO_ITEM_TIP_REFREEZE=1), a striker's every hitbox on a transfer frame (strikerHitboxes; SDS_NO_STRIKER_HITBOXES=1),
// a dive's capture read as a hold (diveCaptureHold; SDS_NO_DIVE_CAPTURE_HOLD=1), an own hit's knockback tie to the
// lower index (ownHitTieLower; SDS_NO_OWN_HIT_TIE_LOWER=1), an exact-damage tie broken by a landing record or a spent
// swing (exactTieLanded, exactTieSpent; SDS_NO_EXACT_TIE_LANDED=1, SDS_NO_EXACT_TIE_SPENT=1), a clanked swing kept by
// the launch rule (launchRebound; SDS_NO_LAUNCH_REBOUND=1), and a catch let go past the radius read by its grabber's
// booking (releaseBooked; SDS_NO_RELEASE_BOOKED=1); with a re-made hitbox's window kept in src/framedata.mjs
// (SDS_NO_REMADE_WINDOWS=1) and a crouch out of Landing in src/knockback.mjs (SDS_NO_LANDING_CROUCH=1).
const EXPERIMENTS = new Set(
  (process.env.SDS_EXPERIMENTS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean),
);

function experiment(name) {
  return EXPERIMENTS.has(name);
}

// Conversion, combo, knockout and flinchless passes ask the same question for
// the same frame. Cache completed answers per replay. Raw and instance values
// are part of the key so validation harnesses remain safe when they mask a
// victim's lastHitBy temporarily.
// frames -> characterByIndex -> Map(key -> result). Both of the middle two
// levels matter: the key below names the frame, the victim and the two recorded
// attacker fields, and it used to name nothing else, so two calls that differed
// only in which players were in play collided and the second got the first's
// answer. resolveAttacker is exported, and asking it about the same frames with
// a different player set -- all four, then one team -- is the natural shape of a
// per-team view, so the collision was reachable from outside with no warning.
const resolutionCache = new WeakMap();
// A stand-in so a call with no character map still gets a cache of its own
// rather than sharing one with every other such call.
const NO_CHARACTER_MAP = new Map();

/**
 * Doubles allows two unrelated grabs to be happening at once (confirmed:
 * "double grabs happen all the time"), so simply counting how many other
 * players are mid-grab isn't enough — that can find two real grabbers, only
 * one of whom is actually holding *this* victim. When that happens, break
 * the tie using each candidate's own lastAttackLanded: it changes on the
 * exact frame that player's own attack (a pummel, a throw) just registered
 * a hit, so a candidate whose lastAttackLanded just changed this frame is
 * the one who just did something to someone — and only one victim just
 * took damage on this frame, so if exactly one candidate's own hit-landed
 * marker just flipped, that's the real attacker, not a guess.
 */
function disambiguateByFreshHit(candidates, frame, prevFrame) {
  if (candidates.length <= 1) return candidates;
  if (!prevFrame) return candidates;
  const freshlyLanded = candidates.filter((otherIdx) => {
    const post = frame.players[otherIdx]?.post;
    const prevPost = prevFrame.players[otherIdx]?.post;
    return post && prevPost && post.lastAttackLanded !== prevPost.lastAttackLanded;
  });
  return freshlyLanded.length === 1 ? freshlyLanded : candidates;
}

const PUMMEL_STATE = State.PUMMEL ?? 0xd9;

// Why a rule had no answer.
//
// A rule that declines returns null, and null says nothing about which of its
// checks refused. Three times now a blocker has been worked out by reading the
// code and been wrong when measured -- a guard that fired on nothing at all, a
// damage ceiling that rejected nothing, a lookback blamed for cases it never
// saw -- each costing a full pass over the replays to disprove. So the rules
// say why.
//
// Off unless something asks: startTrace() turns it on for one call and hands
// back the list. Costs a branch per declined check when it is off.
let traceLog = null;

/** Collect the reasons the next resolveAttacker call declines. */
export function startTrace() {
  traceLog = [];
  return traceLog;
}

/** Stop collecting, and hand back what was collected. */
export function endTrace() {
  const out = traceLog ?? [];
  traceLog = null;
  return out;
}

/** No answer, and why. Returns null so it reads as a return value. */
function no(reason) {
  if (traceLog) traceLog.push(reason);
  return null;
}

// The second climber, as src/data/framedata.json keys her. slippi-js reports
// the pair as one character, "Ice Climbers", which FRAMEDATA_NAME_OVERRIDES
// resolves to Popo; Nana has her own entry and her own file on the disc.
const FOLLOWER_NAME = "Nana";

/**
 * lastAttackLanded/actionStateCounter only flag the *first* pummel hit
 * after a grab connects — during a sustained multi-pummel loop (attacker
 * stays in PUMMEL the whole time, mashing for repeat hits) neither field
 * changes on each subsequent tick, so two simultaneous sustained pummels
 * can still be ambiguous after disambiguateByFreshHit. Break that tie using
 * the real per-character pummel animation data (vendored in
 * src/data/framedata.json, see framedata.mjs): each character's pummel
 * hitbox is only active on a specific frame (or frames) of their own
 * pummel loop, and actionStateCounter tracks elapsed frames within that
 * loop without resetting between repeats — so `actionStateCounter %
 * totalFrames` tells you exactly where in the loop this candidate is right
 * now. Only a candidate whose current loop position lands on their own
 * character's hit-frame could possibly be the one who just connected.
 */
function disambiguateByPummelHitFrame(candidates, frame, characterByIndex) {
  if (candidates.length <= 1) return candidates;
  const matching = candidates.filter((otherIdx) => {
    const other = frame.players[otherIdx]?.post;
    if (!other || other.actionStateId !== PUMMEL_STATE) return false;
    const info = infoFor(characterByIndex.get(otherIdx));
    const hitFrame = info && getPummelHitFrame(info.name);
    if (!hitFrame) return false;
    const loopFrame = other.actionStateCounter % hitFrame.totalFrames;
    return loopFrame >= hitFrame.start && loopFrame <= hitFrame.end;
  });
  return matching.length === 1 ? matching : candidates;
}

const THROW_STATES = [State.THROW_FORWARD ?? 0xdb, State.THROW_BACK ?? 0xdc, State.THROW_UP ?? 0xdd, State.THROW_DOWN ?? 0xde];
// Victim-side counterpart of each throw, in the same order — a player mid
// THROW_FORWARD has *their* victim in THROWN_FORWARD, and so on.
//
// The decomp has a fifth, 0xf3, ftCo_MS_ThrownlwWomen (ftCommon/forward.h), whose name
// says a down throw puts some characters in it. Not in these replays: over replays
// 1700-1999 no fighter is ever in 0xf3, and Peach, Samus, Sheik and Jigglypuff are
// down-thrown in 0xf2 like everyone else (2,944 frames of it for Jigglypuff).
const THROWN_STATES = [0xef, 0xf0, 0xf1, 0xf2];

/**
 * A grabber can only hold one person. So when two players are both in the
 * grab family and only one of them can actually be holding this victim,
 * whoever is provably busy with somebody else is out: a candidate mid-throw
 * has a matching THROWN_* victim somewhere, and if that victim isn't the
 * one we're resolving, they're occupied. Confirmed against real replay
 * data — e.g. a Fox in THROW_FORWARD while the Marth he'd thrown sat in
 * THROWN_FORWARD taking the throw's damage, alongside a Sheik genuinely
 * pummelling the victim we were actually resolving.
 *
 * Also prefers hold-family states (grab/grab-wait/pummel) over throw
 * states generally when the victim is still in the capture range rather
 * than a THROWN_* state, since a throw that had already released this
 * victim would have moved them out of it. Both are preferences, not hard
 * filters: like every other disambiguator here they only narrow an
 * already-ambiguous set, so a lone candidate is never second-guessed.
 */
function disambiguateByGrabOccupancy(candidates, frame, victimIndex, playerIndices) {
  if (candidates.length <= 1) return candidates;
  const notBusyElsewhere = candidates.filter((otherIdx) => {
    const other = frame.players[otherIdx]?.post;
    if (!other) return false;
    const throwSlot = THROW_STATES.indexOf(other.actionStateId);
    if (throwSlot === -1) return true; // not mid-throw, can't be busy this way
    const thrownState = THROWN_STATES[throwSlot];
    // Is somebody *other* than our victim in the matching thrown state?
    return !playerIndices.some((idx) => idx !== victimIndex && idx !== otherIdx && frame.players[idx]?.post?.actionStateId === thrownState);
  });
  if (notBusyElsewhere.length === 1) return notBusyElsewhere;
  const pool = notBusyElsewhere.length ? notBusyElsewhere : candidates;
  if (pool.length <= 1) return pool;
  const holding = pool.filter((otherIdx) => !THROW_STATES.includes(frame.players[otherIdx]?.post?.actionStateId));
  return holding.length === 1 ? holding : pool;
}

// A grabbed player is physically held by their captor, so a "grabber"
// standing well outside arm's reach of this victim is holding somebody
// else (or whiffing a grab entirely). Only used to break a tie that
// survived every other check, and only when one candidate is clearly
// nearer rather than marginally so.
const GRAB_PROXIMITY_RATIO = 0.6;

function disambiguateByGrabProximity(candidates, frame, victimIndex) {
  if (candidates.length <= 1) return candidates;
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return candidates;
  const ranked = candidates
    .map((otherIdx) => {
      const other = frame.players[otherIdx]?.post;
      if (!other) return null;
      const dx = other.positionX - victimPost.positionX;
      const dy = other.positionY - victimPost.positionY;
      return { otherIdx, dist: Math.sqrt(dx * dx + dy * dy) };
    })
    .filter(Boolean)
    .sort((a, b) => a.dist - b.dist);
  if (ranked.length < 2) return candidates;
  return ranked[0].dist <= ranked[1].dist * GRAB_PROXIMITY_RATIO ? [ranked[0].otherIdx] : candidates;
}

// How close (in-game units) a vanished item's last known position has to be
// to the victim's last known position to count as "that's what hit them."
// Tuned against real teammate-laser/needle hits in doubles replays, which
// landed within ~1-8 units; kept generous to allow for the one-frame lag
// between an item's last-seen position and the actual collision point.
//
// Raised from 15 to 23, measured. At 15 it was the one gate rejecting every
// long-range flinchless hit left in the collection: two of the three remaining
// flinchless errors and four of the hits nobody was credited for turned out to be
// the same thing, and scripts/probe-far-flinchless.mjs shows it plainly -- the
// record names a Fox, item type 54 is a Blaster laser of theirs closing on the
// victim (38 -> 32 -> 26 -> 20 -> 18 units over the preceding frames), and it is
// gone on the exact frame the damage lands, for 1.22 to 2.73, every value a staled
// laser. The last-seen positions were 15.7, 16.4, 18.1, 18.8, 20.3 and 22.5 units,
// so all six sat just outside.
//
// Why a laser's last position is farther out than a needle's: it covers about 5.5
// units a frame, so the gap between its last recorded position and the collision
// is that much wider, and its hitbox is a beam rather than a point, so the
// recorded position is not where the hitbox ends. The same file already grants a
// vanished item 60 units in the exact-damage path (EXACT_VANISHED_ITEM_RADIUS), so
// the idea that a vanished item's last position can be well short of the victim is
// not new here; only this rule had been left at a needle's distance.
//
// SDS_ITEM_HIT_RADIUS overrides it, for sweeping it again against a wider sample
// without editing this file.
const ITEM_HIT_RADIUS = Number(process.env.SDS_ITEM_HIT_RADIUS ?? 23);

// A laser's beam (SDS_NO_LASER_BEAM=1 turns it off). A laser is not a point: its
// item script creates four hitboxes in a line along its model's z axis, behind its root -- Fox's
// at z -0.78, -3.64 and -6.51 (a fourth, -14.06, for its first frame only), Falco's at -0.78,
// -3.64, -6.51 and -9.38 (scripts/read-reflection-data.mjs; it_802790C0, it/itanimlist.c at
// 79b13a3) -- and the model's z axis stretches as it flies, Item_UpdateRayAnimation growing its
// scale by |speed| / 11.25 a frame from 0 to FoxLaserAttr's scale, 3.0 on the disc for both
// (it/kinds/inlines.h). So a laser's last hitbox trails its recorded position by 19.5 units at
// full length for Fox's and 28.1 for Falco's, which a radius about that position cannot follow.
// Counted here too, a laser that vanished on the victim beyond ITEM_HIT_RADIUS where its beam
// reached them: its hitboxes the segment from its last one -- that hitbox's offset at its scale
// then -- to its root carried one frame on, and the victim's body the segment from their position,
// their feet, LASER_BODY_HEIGHT up, the two within LASER_REACH. The height and the reach are
// measured, not read: far laser hits on the record's attacker's laser pass between about 10 below
// a fighter's feet and 24 above them, and a body 12 to 16 high within 12 to 8 credits the same
// hits (scripts/probe-laser-reach.mjs). Over every scoreable replay, the lasers it adds beyond 23
// units are the record's attacker's 412 times in 413 (Falco's 351 / 1, Fox's 61 / 0); outside it,
// half the time.
//
// Measured as SDS_EXPERIMENTS=laser-beam (9 Oct 2026, at 3a23e1e), every answer compared:
//
//   labelled hits     197403 right, 35 wrong, 87 open   ->  197408, 35, 82   broken, flinchless unchanged
//   replays 1-600     92229, 21, 60 open                ->  92230, 20, 60
//   older, past 600   523024, 146, 354 open             ->  523030, 146, 348
//
// 36 answers changed, every one checked on its frames: twelve open hits answered, one error left
// open instead, none broken, 23 the same player by this rule -- each a Falco laser whose beam
// reached its victim more than 23 units off and 16 to 36 behind its root, among them frames where
// two of a Falco's lasers landed and only the nearer had been counted, which the cap below had then
// refused (20260712T171527 f3017). The error left open: two Falcos' lasers vanishing together, the one the
// record names passing through its victim's head 20.6 units behind its root, the other below the
// victim's feet nearer; counted alone, the nearer had been credited (20221221T163229 f5).
function laserBeamOn() {
  return process.env.SDS_NO_LASER_BEAM !== "1";
}
const LASER_LAST_HITBOX = { 54: 6.51, 55: 9.38 }; // Fox's, Falco's: the farthest lasting hitbox, model units
const LASER_MAX_SCALE = 3;
const LASER_GROWTH = 11.25;
const LASER_LIFETIME = 100; // Falco's laser's, the longer (FoxLaserAttr, on the disc)
const LASER_BODY_HEIGHT = 14;
const LASER_REACH = 10;
// The closest two segments come, (p1, q1) and (p2, q2), each [x, y].
function segmentDistance(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1]];
  const r = [p1[0] - p2[0], p1[1] - p2[1]];
  const a = d1[0] * d1[0] + d1[1] * d1[1];
  const e = d2[0] * d2[0] + d2[1] * d2[1];
  const f = d2[0] * r[0] + d2[1] * r[1];
  if (a <= 1e-9 && e <= 1e-9) return Math.hypot(r[0], r[1]);
  let s0 = 0;
  let t0 = 0;
  if (a <= 1e-9) t0 = Math.min(1, Math.max(0, f / e));
  else {
    const c = d1[0] * r[0] + d1[1] * r[1];
    if (e <= 1e-9) s0 = Math.min(1, Math.max(0, -c / a));
    else {
      const b = d1[0] * d2[0] + d1[1] * d2[1];
      const denom = a * e - b * b;
      s0 = denom > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t0 = (b * s0 + f) / e;
      if (t0 < 0) {
        t0 = 0;
        s0 = Math.min(1, Math.max(0, -c / a));
      } else if (t0 > 1) {
        t0 = 1;
        s0 = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return Math.hypot(p1[0] + d1[0] * s0 - (p2[0] + d2[0] * t0), p1[1] + d1[1] * s0 - (p2[1] + d2[1] * t0));
}
// A laser fired during a back, up or down throw is the laser's state 1, and its two hitboxes are 2, electric, and far
// wider than a Blaster shot's: Falco's size 7.81 at -3.91 and -7.81 down the beam, Fox's 6.64 at -0.78 and -2.54, where a
// Blaster shot's are 1.17 (read off the disc, scripts/read-reflection-data.mjs). So its beam ends at its own last hitbox
// and reaches across as much farther as its hitboxes are wider; its model is taken to stretch as a Blaster shot's does
// (FoxLaserAttr), which is not read for state 1. 20250418T230259 f3134: two Falco up-throw shots, 1.82 each, landed on a
// Sheik 13 and 12 units across their beams -- 3.64, freezing 4 (electric) -- and, one of them out of a Blaster shot's
// reach, the item rule's cap of one shot turned it down. Measured (SDS_EXPERIMENTS=throw-shot-beam, .cache/full-tsb
// against .cache/full-tpd, 23 Oct 2026), every answer compared: labelled 197,509 / 6, 10 open -> 197,510 / 5, 10 open,
// f3134 fixed; replays 3000-5356 an open hit answered (20221122T182640 f8225); four right answers moved to the item
// rule, the same player each; nothing anywhere turned wrong or open. SDS_NO_THROW_SHOT_BEAM=1 turns it off.
const THROW_SHOT_STATE = 1;
const THROW_SHOT_LAST_HITBOX = { 54: 2.54, 55: 7.81 };
const THROW_SHOT_WIDER = { 54: 6.64 - 1.17, 55: 7.81 - 1.17 };
function inLaserBeam(frames, frameNumber, item, victimWas) {
  const throwShot = process.env.SDS_NO_THROW_SHOT_BEAM !== "1" && item.state === THROW_SHOT_STATE && THROW_SHOT_LAST_HITBOX[item.typeId] != null;
  const last = throwShot ? THROW_SHOT_LAST_HITBOX[item.typeId] : LASER_LAST_HITBOX[item.typeId];
  const speed = Math.hypot(item.velocityX ?? 0, item.velocityY ?? 0);
  if (!last || !frames || !victimWas || !(speed > 0.5)) return false;
  // Its age, from the first frame its spawn id is in the list.
  let first = frameNumber - 1;
  for (let f = frameNumber - 2; f >= frameNumber - 1 - LASER_LIFETIME; f--) {
    if (!(frames[f]?.items ?? []).some((it) => it.spawnId === item.spawnId)) break;
    first = f;
  }
  const behind = last * Math.min(LASER_MAX_SCALE, ((frameNumber - first) * speed) / LASER_GROWTH);
  const tail = [item.positionX - (item.velocityX / speed) * behind, item.positionY - (item.velocityY / speed) * behind];
  const head = [item.positionX + item.velocityX, item.positionY + item.velocityY];
  const feet = [victimWas.positionX, victimWas.positionY];
  return segmentDistance(tail, head, feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]) <= LASER_REACH + (throwShot ? THROW_SHOT_WIDER[item.typeId] : 0);
}
// Items already this close to their own expiration weren't "cut short by a
// hit" — they were about to disappear on their own regardless, so a vanish
// this close to naturally timing out isn't good evidence of a collision.
// Measured since (24 Oct 2026): the timer counts down before the replay shows it -- it_80273130 (it/it_2725.c at
// 79b13a3) takes one off and expires the item at 0 -- so an item last showing 1 is gone the next frame and one showing 2
// is not. Over replays 0-1000 (.cache/debug/expiry-probe2.mjs), an item that vanished last showing 1 had no hit beside it
// 13,660 times, and where a hit landed beside one the record named its owner on 19 of 125 victims; one last showing 2 had
// a hit beside it on 26 victims, the record naming its owner on 25, as at 3 to 6 (27 of 28, 38 of 38, 24 of 25, 42 of 45). 20230311T234646 f12178: a Mewtwo's Shadow Ball showing 2
// vanished 8 units from a Falco, 2.97 -- its 3 staled to 0.99 fits it -- the record naming the Mewtwo, and the projectile
// rule gave it to a Link's bomb 11 units off. Measured (SDS_EXPERIMENTS=expiry-one, .cache/full-bde against
// .cache/full-tjd, beside two item signatures, each changed answer re-run under each change alone): f12178 fixed, eight
// open hits answered over the older replays, and 46 right answers moved, the same player each, six of them over the
// scoreable replays; nothing anywhere turned wrong or open. SDS_NO_EXPIRY_ONE=1 puts the threshold back at 2.
const ITEM_NATURAL_EXPIRY_THRESHOLD = process.env.SDS_NO_EXPIRY_ONE === "1" ? 2 : 1;

/**
 * Doubles has team attack on at all times, so any player's projectile
 * (laser, needle, turnip, etc.) can land on any other player, teammate or
 * not — and per confirmed in-game behavior, those projectiles disappear on
 * hit (a stuck/landed Sheik needle is the one exception, and it deals no
 * further damage once stuck, so it never triggers this path). If an item
 * that belonged to some other player was sitting right on top of the
 * victim and then vanished the same frame the victim took damage — instead
 * of simply ticking down toward its own expiration — that's the recorded
 * mechanical cause, not a guess.
 */
// The most each projectile can deal, from SSBWiki's move pages. A projectile
// that vanished on the victim can't have dealt more than that, so a bigger
// hit on the same frame was somebody's attack: a Fox laser vanished on a
// Falco the frame a Marth forward smash hit him for 20.84, and the rule
// credited the Fox. Type ids are read from the replays, by whose items they
// are and what their hits deal (scripts/probe-item-hits.mjs); a type not
// listed here is left uncapped. *Superseded in part (29 Oct 2026): the item rule caps a launched Mewtwo's Shadow
// Ball, kind 112, by its state, outside this table (shadowBallCap).* Measured, the cap only ever turning an answer
// down: over the first 400 replays 12 labelled hits the item rule had given
// to the wrong player went right through move timing and 5 more were left
// open, none broken; over replays 401-600, 9 went right and 8 were left open.
// The 3 and 1 right answers lost were a thrown fighter's body that a
// vanishing laser had credited to the thrower by chance, and two needles that
// hit as they spawned (see resolveViaItem).
const ITEM_MAX_DAMAGE = {
  54: 3, // Fox's laser — "Fox (SSBM)/Neutral special", rev 1911180
  55: 3, // Falco's laser — "Falco (SSBM)/Neutral special", rev 1440249
  // Fox's and Falco's Blasters — the guns, out while their lasers fly (see
  // resolveViaThrowLaser): capped at a laser's 3%, which a throw's lasers
  // don't pass — "Fox (SSBM)/Up throw" rev 1700321, "Back throw" rev 1929062,
  // "Down throw" rev 2056887; "Falco (SSBM)/Up throw" rev 1562722, "Back throw"
  // rev 2055945, "Down throw" rev 1562727
  74: 3,
  75: 3,
  79: 3, // Sheik's needles — see resolveViaNeedleHit
  48: 6, // Mario's fireball — "Mario (SSBM)/Neutral special", rev 2057843
  105: 6, // Luigi's fireball — "Luigi (SSBM)/Neutral special", rev 1930256
  106: 5, // the Ice Climbers' Ice Shot — "Ice Climbers (SSBM)/Neutral special", rev 2056913
  85: 12, // Sheik's Vanish — "Sheik (SSBM)/Up special", rev 1937873
  93: 4, // Samus's bomb — "Samus (SSBM)/Down special", rev 2058451
  94: 25, // Samus's Charge Shot, fully charged — "Samus (SSBM)/Neutral special", rev 2058440
  95: 12, // Samus's Super Missile — "Samus (SSBM)/Side special", rev 2058443
  89: 10, // Pikachu's Thunder Jolt: 7% grounded, 10% aerial — "Pikachu (SSBM)/Neutral special", rev 1982910
  90: 10,
  // Three kinds nothing here had a figure for, which meant every rule that
  // asks what an item can deal skipped them entirely. Taken from the replays
  // rather than the wiki, as the largest damage seen on a frame where the item
  // sat within 20 units of the victim and the game credited its own owner,
  // over the 700 held-out games: an upper bound measured where it is used.
  100: 4, // Bowser's Fire Breath — 357 such hits, median 1.66, p95 3.04
  103: 5, // ~~Peach's Toad~~ Peach's parasol (It_Kind_Peach_Parasol, it/forward.h at 79b13a3; the Toad is 104, a prop;
  // its label corrected 29 Oct 2026) — 198, median 0.95
  67: 4, // Ness's PK Fire pillar — 57, median 1.82
  56: 7, // Fox's Illusion — "Fox (SSBM)/Side special", rev 1958827
  57: 7, // Falco's Phantasm — "Falco (SSBM)/Side special", rev 1937761
  // Peach's turnips: 30% for the Stitch Face, and thrown, the face's damage
  // less 0.4 plus 3 times the turnip's speed ("Peach (SSBM)/Down special",
  // rev 2056240); 38 allows a throw at up to speed 2.8.
  99: 38,
  61: 11, // Young Link's boomerang — "Young Link (SSBM)/Side special", rev 2058972
};

// A reflector sends a projectile back as its own at 1.5 times the damage
// ("Fox (SSBM)/Down special", rev 1970258; "Falco (SSBM)/Down special", rev
// 2041805), and the replay records the reflector as the item's new owner, so
// each change of owner along an item's path is one reflection. Since 4 Oct 2026
// this is only the fallback, for a change of hands whose multiplier has not been
// read: a Shine's and a powershield's are read off the disc, and the game rounds
// their product up (reflectedCap, below; OUTSTANDING.md 2e, "Reflected projectiles").
// *Not every change of owner is a reflection (29 Oct 2026): a pickup makes the picker the owner (it_802742F4,
// it/it_2725.c at 79b13a3), and a catch changes the owner the replay records too (20230312T000114, a Marth's aerial
// catch; not traced through the code). A Link's or Young Link's bomb that changed hands with no Shine or powershield
// among its later hands is read for its new owner with its own figures, in exact damage ahead of the reflection reading
// (caught-bomb; SDS_NO_CAUGHT_BOMB=1; OUTSTANDING.md 2d, "A bomb picked up, caught or turned by a cape deals its own
// figure for its new owner").*
const ITEM_REFLECT_MULTIPLIER = 1.5;
const ITEM_OWNER_LOOKBACK = 240;
function reflections(frames, frameNumber, spawnId, owner) {
  let count = 0;
  let current = owner;
  for (let t = frameNumber - 2; t >= frameNumber - ITEM_OWNER_LOOKBACK; t--) {
    const earlier = frames[t]?.items?.find((it) => it.spawnId === spawnId);
    if (!earlier) break;
    if (earlier.owner !== current) {
      count++;
      current = earlier.owner;
    }
  }
  return count;
}

// What a reflected projectile and a late Fox laser deal, the game's way (OUTSTANDING.md 2e,
// "Reflected projectiles"). A reflect rebuilds each live hitbox as (int)(damage x the
// reflector's multiplier + 0.99) and stales it by the reflector's queue for the item's own
// move id (Item_80269F14, it/item.c at e645a71; it_80272460, it/itcoll.c); the multipliers
// are read off the disc by scripts/read-reflection-data.mjs -- a Fox's or Falco's Shine 1.5,
// any powershield 0.5. A Fox laser's item script sets its hitboxes from 3 to 2 at its frame
// 18, staled by whoever owns it then; over the replays the 2 lands from the sixteenth frame
// after the laser first shows (scripts/probe-laser-damage.mjs: 204 of 208 such hits; the four
// that are not include two 3s from lasers whose clock ran normally, not understood).
// Reproduced, a reflected hit at a time, by scripts/probe-reflections.mjs: 137 of 138 exact.
//
// Read in exact damage, for a projectile that changed hands and for a Fox Blaster laser from
// its sixteenth frame, and in the item rule's cap; measured over the whole collection
// (.cache/full-pd against .cache/full-fcd): labelled 197,398 / 39, 97 open -> 197,399 / 39, 96
// open, flinchless 3,468 / 1, 26 open -> 3,470 / 1, 24 open, broken unchanged, no answer
// turned wrong. Re-asked hit by hit over every hit it can change (scripts/
// probe-projectile-reask.mjs, 1,046 hits): 453 change, every one to the same player or from
// open to right -- three over the scoreable replays (a powershielded laser, two lasers past
// their sixteenth frame), eight over the older replays past 600 -- and replays 1-600 change no
// outcome. SDS_NO_PROJECTILE_DAMAGE=1 turns it off.
function projectileDamage() {
  return process.env.SDS_NO_PROJECTILE_DAMAGE !== "1";
}
const SHINE_REFLECT_STATES = [360, 368]; // Fox's and Falco's down special, SpecialLwStart to SpecialAirLwEnd
const GUARD_REFLECT_STATE = 182;
const SHINE_REFLECT_MULTIPLIER = Math.fround(1.5); // the ReflectDesc at ext_attr+0xB0, PlFx.dat and PlFc.dat
const POWERSHIELD_REFLECT_MULTIPLIER = Math.fround(0.5); // ftCommonData +0x2AC, PlCo.dat
const FOX_LASER_ITEM = 54;
const FALCO_LASER_ITEM = 55;
const BLASTER_MOVE = 18;
const FOX_LASER_LATE_AGE = 16;
const FOX_LASER_LATE_DAMAGE = 2;

/** An item's owners over its flight, oldest first, each where it first shows: [{ frame, owner }]. */
function flightOf(frames, frameNumber, spawnId) {
  const seen = [];
  for (let t = frameNumber - 1; t >= frameNumber - ITEM_OWNER_LOOKBACK; t--) {
    const it = frames[t]?.items?.find((x) => x.spawnId === spawnId);
    if (!it) break;
    seen.push({ frame: t, owner: it.owner });
  }
  seen.reverse();
  const hands = [];
  for (const s of seen) if (hands.at(-1)?.owner !== s.owner) hands.push(s);
  return hands;
}

/** The damage multiplier a change of hands was made with, where it is read: a Shine or a powershield. */
function reflectorMultiplier(frames, hand, characterByIndex) {
  const st = frames[hand.frame]?.players?.[hand.owner]?.post?.actionStateId;
  const was = frames[hand.frame - 1]?.players?.[hand.owner]?.post?.actionStateId;
  const name = infoFor(characterByIndex?.get(hand.owner))?.name;
  const inShine = (s) => s >= SHINE_REFLECT_STATES[0] && s <= SHINE_REFLECT_STATES[1];
  if ((name === "Fox" || name === "Falco") && (inShine(st) || inShine(was))) return SHINE_REFLECT_MULTIPLIER;
  if (st === GUARD_REFLECT_STATE || was === GUARD_REFLECT_STATE) return POWERSHIELD_REFLECT_MULTIPLIER;
  return null;
}

/**
 * What a fixed-damage projectile is created with, by the move that fired it: a laser 3 from the
 * Blaster and 2 from a back or up throw (its item script's two states), a Sheik needle 3.
 * Null where it is not settled -- a down throw's laser deals 1 where its script creates 2.
 */
function projectileBase(typeId, moveId) {
  if (typeId === SHEIK_NEEDLE_ITEM) return moveId === BLASTER_MOVE ? 3 : null;
  if (typeId !== FOX_LASER_ITEM && typeId !== FALCO_LASER_ITEM) return null;
  if (moveId === BLASTER_MOVE) return 3;
  return moveId === 54 || moveId === 55 ? 2 : null;
}

/** What a projectile that changed hands deals on this frame, the game's way, or null where a step is not known. */
function projectileExactDamage(frames, frameNumber, item, playerIndices, characterByIndex) {
  const hands = flightOf(frames, frameNumber, item.spawnId);
  if (hands.length < 2) return null;
  const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, item.spawnId);
  if (!spawn) return null;
  // A Pikachu's jolt companion (kind 90; itpikachutjoltair.c at 79b13a3) keeps no reflected damage. A reflection
  // (Item_80269F14, it/item.c) hands the item to the reflector and calls its own callback before rebuilding the live
  // hitboxes at the reflector's multiplier; the companion's, it_2725_Logic107_Reflected, re-enters its one state with
  // ITEM_ANIM_UPDATE alone, and Item_80268E5C, without ITEM_HIT_PRESERVE, disables every hitbox (it_802725D4,
  // lbColl_80008428) and restarts the state's script -- so the rebuild finds none live, and the script's frame 0 makes its
  // two hitboxes of 7 again (PlPk.dat article 2, description 0, scripts/read-item-scripts.mjs), staled through
  // it_80272460 by its owner then (it_802790C0, it/itanimlist.c). Its jolt re-places it the same way each time it meets
  // the floor (it_802B3F88). So a reflected companion deals 7 at its owner's factor. 20221203T010035 f73: a Jigglypuff's
  // powershield (GuardReflect, 182) made a Pikachu's companion hers at f29-f30, and at f73 it took her teammate Marth for
  // 7.00, the record naming her; with no figure for it here and the item rule's cap halving it to 4 (reflectedCap),
  // exact damage gave the hit to the Pikachu, whose running jolt is 7 too. Counted first (.cache/debug/jolt-reflected.mjs,
  // every replay with a Pikachu, 183, 24 Oct 2026): three hits beside a jolt that had changed hands, and f73 the one where
  // the companion vanished on its victim -- 7.00, the 7 at the reflector's factor, where the halved rebuild gives 4.
  // Measured (SDS_EXPERIMENTS=jolt-reflected, .cache/full-tj against .cache/full-sffd, with the turnip's figure in exact
  // damage, each changed answer re-run under each alone): f73 fixed, and a right answer moved to exact damage from the
  // contested signature, the same player (20230114T175618 f10813, the other game whose companion changed hands); nothing
  // turned wrong or open. SDS_NO_JOLT_REFLECTED=1 turns it off.
  if (process.env.SDS_NO_JOLT_REFLECTED !== "1" && item.typeId === PIKACHU_JOLT_COMPANION) {
    const factor = staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, hands.at(-1).owner, spawn.moveId);
    return factor === null ? null : Math.fround(PIKACHU_COMPANION_DAMAGE * factor);
  }
  // A Samus missile or charge shot sent back carries its own state's figure (samusProjectileDamage).
  const base = projectileBase(item.typeId, spawn.moveId) ?? samusProjectileDamage(item)?.[0] ?? null;
  if (base === null) return null;
  const events = [];
  for (const hand of hands.slice(1)) {
    const mul = reflectorMultiplier(frames, hand, characterByIndex);
    if (mul === null) return null;
    events.push({ frame: hand.frame, owner: hand.owner, mul });
  }
  if (item.typeId === FOX_LASER_ITEM && spawn.moveId === BLASTER_MOVE && frameNumber - spawn.frame >= FOX_LASER_LATE_AGE) {
    const at = spawn.frame + FOX_LASER_LATE_AGE;
    events.push({ frame: at, owner: hands.filter((h) => h.frame <= at).at(-1).owner, late: true });
  }
  events.sort((a, b) => a.frame - b.frame);
  const factorAt = (frame, owner) => staleMoves.factorAt(frames, frame, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId);
  const shot = factorAt(spawn.frame, hands[0].owner);
  if (shot === null) return null;
  let d = Math.fround(base * shot);
  for (const e of events) {
    const f = factorAt(e.frame, e.owner);
    if (f === null) return null;
    d = e.late ? Math.fround(FOX_LASER_LATE_DAMAGE * f) : Math.fround(Math.trunc(Math.fround(Math.fround(d * e.mul) + Math.fround(0.99))) * f);
  }
  return d;
}

/** The most an item can deal after its changes of hands: each read reflection rounded up, any other at 1.5 times as before. */
function reflectedCap(frames, frameNumber, item, characterByIndex) {
  // A launched Shadow Ball, its state's figure (shadowBallCap; SDS_NO_BALL_CAP=1).
  let m = pikachuJoltDamage(item)?.[0] ?? shadowBallCap(item) ?? ITEM_MAX_DAMAGE[item.typeId] ?? Infinity;
  // A Pikachu's jolt companion makes its 7 again after a reflection (projectileExactDamage).
  if (process.env.SDS_NO_JOLT_REFLECTED !== "1" && item.typeId === PIKACHU_JOLT_COMPANION) return PIKACHU_COMPANION_DAMAGE;
  for (const hand of flightOf(frames, frameNumber, item.spawnId).slice(1)) {
    const mul = reflectorMultiplier(frames, hand, characterByIndex);
    m = mul === null ? m * ITEM_REFLECT_MULTIPLIER : Math.trunc(Math.fround(Math.fround(m * mul) + Math.fround(0.99)));
  }
  return m;
}

function resolveViaItem(frame, prevFrame, victimIndex, playerIndices, frames, frameNumber, characterByIndex) {
  if (!prevFrame) return null;
  const victimPrevPost = prevFrame.players[victimIndex]?.post;
  if (!victimPrevPost) return null;

  // One spawn id, one item. A frame's item list can carry the same item several
  // times over -- three copies of every item on one frame of
  // Game_20250422T211530 and two on the next -- and this rule adds up what each
  // entry could have dealt, so a duplicated list multiplies its own damage cap by
  // however many copies it happens to hold. That is how a single Sheik needle,
  // capped at 3, came to admit a 6.80 hit at f7498 of that game and take it off
  // the Fox whose Shine really landed it. The cap is the whole guard against this
  // rule claiming somebody else's attack, so it has to count each item once.
  //
  // The count varies -- 2 copies on one frame, 3 on the next -- which is what says
  // these are duplicate entries in the item stream rather than real items.
  //
  // It costs one hit, and the cost is worth recording because it is not a
  // regression in the rule so much as an existing limit becoming visible.
  // Game_20260713T151014 f4959: a Falco laser vanishes 8.9 units off a Jigglypuff
  // who takes 6.40, which is more than one laser's 3 can deal. Two lasers landed;
  // only one is in the list, the other having spawned and hit inside a single frame,
  // exactly as the needle and Mario-fireball cases below already describe. The
  // duplicated entry had been covering for that by doubling the cap, and the right
  // answer came out of a cap violation. Being right by accident is not evidence --
  // the same reasoning that set STALE_DAMAGE_FLOOR to 0.55 -- so the dedupe stays
  // and the hit goes back to being wrong for a reason that is written down.
  const prevItems = [...new Map((prevFrame.items ?? []).map((item) => [item.spawnId, item])).values()];
  if (prevItems.length === 0) return null;
  const currentItemIds = new Set((frame.items ?? []).map((item) => item.spawnId));
  const most = (item) =>
    frames && projectileDamage() ? reflectedCap(frames, frameNumber, item, characterByIndex) : (ITEM_MAX_DAMAGE[item.typeId] ?? Infinity) * (frames ? ITEM_REFLECT_MULTIPLIER ** reflections(frames, frameNumber, item.spawnId, item.owner) : 1);

  // Each owner whose items vanished on the victim, and the most those items
  // could have dealt between them (two Fox lasers landing together deal 3.64).
  const owners = new Map();
  const reachedBy = new Map(); // owner -> the items of theirs that reached, read by the laser stand-aside below
  for (const item of prevItems) {
    if (currentItemIds.has(item.spawnId)) continue; // still around — didn't cause this hit
    if (item.owner === victimIndex || !playerIndices.includes(item.owner)) continue;
    if (item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD) continue; // was expiring anyway
    // A needle stuck in the stage can't hit anyone; one knocked loose by an
    // attack vanishes on the frame that attack lands.
    if (isStuckNeedle(item) || isProp(item)) continue;
    // Nor can a needle that was not flying on the frame before: a Sheik needle carries a hitbox only in state 0. Every
    // entry to its states 1, 2 and 4 is Item_80268E5C with ITEM_ANIM_UPDATE alone, which without ITEM_HIT_PRESERVE
    // turns its live hitboxes off (it_802725D4, it/it_2725.c; it/item.c and it/kinds/itseakneedlethrown.c at 79b13a3),
    // and PlSk.dat article 0's descriptions 1-4 make none, where description 0 makes four of 3
    // (scripts/read-item-scripts.mjs). Nor does a bounced one run out: every entry to state 4 sets its timer to 120
    // (it_80275158 with the attributes' x4), and state 4's Anim never calls it_80273130, which counts the timer down,
    // so the expiry guard above never fires on it. It leaves state 4 by landing, into state 2, which stays listed and
    // counts down again from 120 (itSeakneedlethrown_UnkMotion4_Coll), and, as it/item.c was read, leaves the list by a
    // blast zone (Item_802696CC) or by a hitbox landing on it, which destroys it two times in three
    // (it_2725_Logic109_DmgReceived returning true, which OnTakeDamageThink in it/item.c takes to destroy it). Nothing
    // in itseakneedlethrown.c returns a needle to state 0 but its launch (it_802AFF08). So its vanishing beside a
    // victim is no hit of its own. 20220327T003858 f8354, scored against lastHitBy: a Sheik's needle, bounced off her
    // own teammate, a Jigglypuff, at f8297 (friendly fire, on in that game) and falling in state 4 since, its timer
    // standing at 120, vanished 6.8 units off a Fox as the Jigglypuff's second jab (state 45, counter 5: one hit of 3,
    // three hitboxes on bone 34 on frames 5-6, framedata-disc.json's Jigglypuff Attack12) took him for 3.00; both froze
    // 4, floor(3/3 + 3), her lastAttackLanded turned 0 to 3 and the Sheik's stood, lastHitBy naming the Jigglypuff, and
    // this rule gave the hit to the Sheik ahead of move timing. That the jab took the needle is inferred, not read: the
    // jab's were the only live hitboxes near it, and their bone's position is not in the replay. Measured in scratch by
    // the residue investigation of 28 Oct 2026 (copies of this file with the change, .cache/debug/wf-f8354-ra.mjs,
    // wf-f8354-ref-ra.mjs and wf-f8354-cost-ra.mjs, and the walks wf-f8354-net.mjs, wf-f8354-rerun.mjs,
    // wf-f8354-ref-scan.mjs and wf-f8354-cost-walk.mjs), not by the harness: f8354 wrong -> right, by move timing, and
    // nothing else changed -- over every Sheik and Zelda game of both scored sets (543 and 129) and of the older
    // replays at walk indices 0-610 and 3014-3599, each game re-asked in full under both, blinded as its harness
    // blinds, wherever such a needle vanished on a frame someone was hurt (26, 2 and 31 games), and the 19 older games,
    // of all 2,295, where one vanished within this rule's reach of an asked victim. Of the 29 asked hits found with one
    // so near (wf-f8354-net.mjs, the Sheik and Zelda games this rule answers anything in), exact damage answers 28
    // ahead of this rule; this rule's own answer, asked alone, turned from wrong to none on two hits, 20220529T220041
    // f8201 among those 28 and 20220423T223901 f1625 (wf-f8354-ref-scan.mjs, every 7th Sheik and Zelda game it answers
    // nothing in), exact damage answering both right either way. About 1,680 older Sheik and Zelda games were not
    // walked. Measured with the other readings of the residue investigation of 28 Oct 2026, all on together
    // (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
    // under each alone (.cache/debug/attr-rx28/join.txt): f8354 fixed, over replays 3000-5356, the item rule's Sheik
    // giving way to move timing's Jigglypuff, lastHitBy's; it alone gives none of the other 767 answers that changed
    // between the arms; nothing anywhere turned wrong or open. The four other rules that pass over a stuck needle --
    // projectile proximity, the release-projectile rule, exact damage's item suspects and the item tip -- still pass
    // over only that one (isStuckNeedle), not reading the state -- exact damage's suspects read it since
    // (SDS_NO_NEEDLE_SPENT_EXACT=1 turns that off). SDS_NO_NEEDLE_SPENT=1 turns it off.
    if (process.env.SDS_NO_NEEDLE_SPENT !== "1" && item.typeId === SHEIK_NEEDLE_ITEM && item.state !== NEEDLE_FLYING_STATE) continue;
    // Nor one the victim's launch rules out (needleNotCredited, above resolveViaNeedleHit), its hit a frame's velocity
    // on from where it was on the frame before (SDS_NO_NEEDLE_SIDE=1, SDS_NO_NEEDLE_ANGLE=1 turn it off).
    if (item.typeId === SHEIK_NEEDLE_ITEM && needleNotCredited(frames, frameNumber, victimIndex, item, item.positionX + (item.velocityX ?? 0))) continue;
    const dx = item.positionX - victimPrevPost.positionX;
    const dy = item.positionY - victimPrevPost.positionY;
    const reached = Math.sqrt(dx * dx + dy * dy) <= ITEM_HIT_RADIUS || (laserBeamOn() && inLaserBeam(frames, frameNumber, item, victimPrevPost));
    if (reached) owners.set(item.owner, (owners.get(item.owner) ?? 0) + most(item));
    if (reached) reachedBy.set(item.owner, [...(reachedBy.get(item.owner) ?? []), item]);
  }

  // More than one other player's item vanished right on top of the victim
  // this frame: which one actually connected is ambiguous — don't guess.
  if (owners.size !== 1) return null;
  const [[owner, vanished]] = owners;
  // Sheik's needles come in bursts, and two or three land together: some
  // vanish, some bounce off. So the same owner's needles that bounced off the
  // victim on this frame count too, read where they ended up as well as where
  // they were, since a needle covers 4 units a frame. Capped at the vanished
  // needles alone, 11 right answers over the first 400 replays were turned
  // down — needles landing two or three at a time for 5.46% to 6.50% — and a
  // 12th was Sheik's own needle sent back by a Fox's Shine for 3.80 (see
  // reflections); the bounced needles and the reflection got back ten of the
  // twelve. The other two had a needle that appeared right on the victim and
  // hit on the frame it spawned, which never shows in the item list, like
  // Mario's point-blank fireballs (see framedata.mjs). Allowing any needle hit
  // two needles' damage got those two back but let a wrong answer through on
  // each slice, so the cap counts only the needles that show.
  let cap = vanished;
  const victimNow = frame.players[victimIndex]?.post;
  const before = new Map(prevItems.map((item) => [item.spawnId, item]));
  for (const item of new Map((frame.items ?? []).map((it) => [it.spawnId, it])).values()) {
    if (item.owner !== owner || item.typeId !== SHEIK_NEEDLE_ITEM || item.state !== NEEDLE_BOUNCED_STATE) continue;
    const was = before.get(item.spawnId);
    if (!was || was.state !== NEEDLE_FLYING_STATE) continue;
    const dWas = Math.hypot(was.positionX - victimPrevPost.positionX, was.positionY - victimPrevPost.positionY);
    const dNow = victimNow ? Math.hypot(item.positionX - victimNow.positionX, item.positionY - victimNow.positionY) : Infinity;
    if (Math.min(dWas, dNow) > ITEM_HIT_RADIUS) continue;
    cap += most(item);
  }
  const dealt = victimNow ? hitDamage(victimNow, victimPrevPost) : null;
  // An item's hit on a held fighter is halved like anybody's (ftColl_800765F0's item branch),
  // and a holder launched on the same frame adds their slot-1 hitbox on top (holdTransfer).
  if (dealt !== null && dealt > cap * MOVE_DAMAGE_CEILING + 0.01 && !transferExplains(dealt, 0, cap * HELD_DAMAGE_SCALE * MOVE_DAMAGE_CEILING + 0.01, holdTransfer(frame, prevFrame, victimIndex, playerIndices, characterByIndex, owner))) return null;
  // A Fox laser beside another fighter's hit takes neither the credit nor the freeze. Its hitboxes have no knockback
  // (PlFx.dat article 0, both states growth, weight-set and base 0, scripts/read-reflection-data.mjs;
  // SPLIT_PROJECTILE_BOXES); each item hit is its own dmg_log0 entry (ftColl_80077C60, ft/ftcoll.c at 79b13a3), weighed
  // alone by ftColl_8007A06C, which credits the strictly largest knockback, starting from -1; and
  // Fighter_procCollResolve (ft/fighter.c) sets the victim's freeze from x183C only under kb_applied. So a victim who
  // froze afresh with nothing but one owner's Fox lasers reaching him was frozen, and credited, by another hit, and the
  // rule stands aside for the rules after it where that hit shows: the owner did not freeze afresh (a hit of his own
  // freezes him, x1914) and is not throwing the victim (his throw beside his shot, most of the 67 Fox-named hits that
  // sank the shorter rule, OUTSTANDING.md 2e); the victim was in no attack and his lastAttackLanded stood (no landing
  // of his own); and a player other than the owner and the victim, or that player's Nana, froze afresh, unhurt, his
  // lastAttackLanded turning (ftColl_800763C0: a landing). Three of the four come from the decomp's paths and the throw
  // guard from those 67; none was fitted to the answers: standing aside on the bare "only Fox lasers reached a freshly
  // frozen victim" moves the same outcomes over the 399 answers below, and moves 20220503T002817 f8872 besides, from
  // this rule to the contested signature, the same player, its victim's freeze his own landing. A reflected Fox laser
  // keeps its zero knockback, read off the decomp at 79b13a3 and not checked on a replay: itFoxLaser_Logic94_Reflected
  // (it/kinds/itfoxlaser.c) only turns it and resets its beam, and Item_80269F14 (it/item.c) then re-makes each live
  // hitbox's damage alone (it_80272460, it/itcoll.c), its growth, weight-set and base as made. 20261008T114756 f11344:
  // a Fox's two up-throw shots (#90, #91) vanished on a Falco in DamageFlyTop as the Falco's teammate Jigglypuff's down
  // aerial landed, her lastAttackLanded turning to 17: 2 + 1.82 + 1.82 = 5.64, freezing 3, the largest whole damage 2
  // under a credited hit not electric; the launch is the aerial's angle-30 hitbox combined with what was left of the
  // throw's (attackX 1.0802, that box's 1.2473 at 43.64% x cos 30; attackY 2.6341, f11343's 2.6851 less 0.051; read
  // off the replay in scratch, .cache/debug/wf-f11344-launch.mjs and -ref-figures.mjs), and the record names the
  // Jigglypuff. This rule gave it to the Fox because its cap counts a throw shot at the Blaster's 3 (ITEM_MAX_DAMAGE),
  // so two admit 5.64; the same shape with one shot, 20250416T204251 f2485 (3.82 over a cap of 3), is answered right by
  // the two-hit launch, which answers f11344 too once this rule stands aside. Measured first in scratch by the residue
  // investigation of 28 Oct 2026 (the patched copies .cache/debug/wf-f11344-rb.mjs, -ref-ra.mjs and -cost-ra.mjs;
  // -ref-walk.mjs re-running blinded every kept item answer naming a Fox in .cache/answers-ptxd, answers-older-ptxd and
  // answers-new-ptxd, 399, where a looser form, -walk2.mjs, moved f8872's method too; -cost-walk.mjs re-running in
  // full, in the harness's order and masking, every game with the frame's shape among the 936 scoreable Fox games of
  // both sets and the 1,060 of replays 0-1699, and screening 113 of 3000-5361): it fired once, on f11344, and no other
  // answer or method changed. The three-hit split OUTSTANDING.md 2e recorded as the lead was built in the same copy and
  // changed nothing; it is not built. Measured by the harness with the residue investigation's other readings, all on
  // together (arm rx28 against shtx: .cache/full-rx28, full-new-rx28 and precision-*-rx28.txt), every changed answer
  // re-run under each alone (.cache/debug/attr-rx28/join.txt): of the 768 answers the arm changed, this reading alone
  // gives one, f11344, wrong to right, P3 by this rule to P1 by the two-hit launch, the record's, and under it alone no
  // other of the 768 moved; nothing anywhere turned wrong or open. That arm and every scratch copy read the other
  // landing off the players alone; a Nana's is read since the review of 29 Oct 2026. None of the 399 turns on it: two
  // had a victim frozen afresh with only Fox lasers reaching him, f11344, its lander a player, and f8872, its victim's
  // own landing holding the rule whoever else landed (.cache/debug/wf-f11344-ref-walk-*.txt); the cost walk's
  // prefilter read the players alone. SDS_NO_LASER_STAND_ASIDE=1 turns it off.
  if (process.env.SDS_NO_LASER_STAND_ASIDE !== "1" && frames && victimNow && freshHitlag(victimNow, victimPrevPost) && reachedBy.get(owner).every((it) => it.typeId === FOX_LASER_ITEM)) {
    const P = (f, j) => f.players[j]?.post;
    const ownerNow = P(frame, owner);
    const ownerWas = P(prevFrame, owner);
    const ownerFroze = !!ownerNow && !!ownerWas && freshHitlag(ownerNow, ownerWas);
    const throwsVictim = !!ownerWas && THROW_STATES.includes(ownerWas.actionStateId) && THROWN_STATES.includes(victimPrevPost.actionStateId);
    const victimOwn = isAttackState(victimPrevPost.actionStateId) || victimNow.lastAttackLanded !== victimPrevPost.lastAttackLanded;
    // Another fighter landing, a Nana among them: her freeze (x1914) and her x208C are her own (ftColl_800763C0 writes
    // the attacking fighter's), kept in her own post-frame, the frame cache's followers (the review of 29 Oct 2026:
    // read off the players alone, as the scratch copies and the harness arm above read it, a Nana's landing beside the
    // shots kept the Fox).
    const landedIn = (group, j) => {
      const a = frame[group]?.[j]?.post;
      const b = prevFrame[group]?.[j]?.post;
      return !!a && !!b && freshHitlag(a, b) && !(hitDamage(a, b) > 0.001) && a.lastAttackLanded !== b.lastAttackLanded;
    };
    const otherLanded = playerIndices.some((j) => j !== owner && j !== victimIndex && (landedIn("players", j) || landedIn("followers", j)));
    if (!ownerFroze && !throwsVictim && !victimOwn && otherLanded) return null;
  }
  return { index: owner, method: "item" };
}

/**
 * See FOX_SPECIAL_HITBOX_STATES above. Restricted narrowly to the one
 * character/state combination this is actually confirmed for, plus
 * proximity — this is a specific move mechanic, not a general "whoever's
 * nearby" rule.
 */
function resolveViaFoxSpecialHitbox(frame, prevFrame, victimIndex, playerIndices, characterByIndex) {
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return null;
  const prevVictimPost = prevFrame?.players[victimIndex]?.post;
  const others = playerIndices.filter((i) => i !== victimIndex);
  const candidates = [];
  for (const otherIdx of others) {
    const other = frame.players[otherIdx]?.post;
    if (!other) continue;
    const charId = characterByIndex.get(otherIdx);
    const dx = other.positionX - victimPost.positionX;
    const dy = other.positionY - victimPost.positionY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const info = infoFor(charId);
    const damage = prevVictimPost ? hitDamage(victimPost, prevVictimPost) : null;
    // Gate the Shine the way the Cape below was always gated. State and
    // distance alone credited any Fox parked in a held Shine for whatever
    // happened near him: measured over 400 files this rule scored 69.6%,
    // and only 56.5% on replays it had never been tuned against, with hits
    // of 12%, 14%, even 18.5% attributed to a 5% move. Both gates come
    // straight from the frame data — the hitbox exists on frame 1 of 3, and
    // its damage is known — so this is the same evidence move timing
    // already uses to refuse those hits one step earlier in the chain.
    const shineRange = info != null ? getMoveDamageRange(info.name, other.actionStateId) : null;
    // And the Shine has to have actually connected with somebody, which its
    // owner's own freeze is the record of: ftCommon_CalcHitlag freezes both
    // sides of a hit, so a Fox held in Shine who is not frozen has hit nothing.
    // State, distance, hit frame and damage between them still let a 9.00 go to
    // a Falco's 8 damage Shine, because 8 x MOVE_DAMAGE_CEILING is 9.20:
    // Game_20260805T214917 f11031, where the Falco sits in Shine at 17.3 units
    // with hitlag 0 while the Fox 12.8 away is frozen 5 frames, exactly as the
    // victim is, having just landed a 9% smash. Damage alone cannot separate
    // those two and the freeze does it outright.
    //
    // Not asked of the Cape below, which was not measured for it.
    const wasOther = prevFrame?.players[otherIdx]?.post;
    const frozenByOwnHitbox = other.hitlagRemaining != null && other.hitlagRemaining > 0 && !(wasOther != null && hitDamage(other, wasOther) > 0);
    const isCharging =
      (charId === FOX_CHAR_ID || charId === FALCO_CHAR_ID) &&
      FOX_SPECIAL_HITBOX_STATES.includes(other.actionStateId) &&
      dist <= FOX_SPECIAL_HITBOX_RADIUS &&
      info != null &&
      isOnHitFrame(info.name, other) &&
      damage !== null &&
      shineRange !== null &&
      moveCouldDeal(damage, shineRange, prevVictimPost ? inRange(prevVictimPost.actionStateId, HELD_RANGE) : false, shineRange.max, holdTransfer(frame, prevFrame, victimIndex, playerIndices, characterByIndex, otherIdx)) &&
      frozenByOwnHitbox;
    const isCaping =
      (charId === MARIO_CHAR_ID || charId === DR_MARIO_CHAR_ID) &&
      CAPE_STATES.includes(other.actionStateId) &&
      dist <= CAPE_RADIUS &&
      damage !== null &&
      damage >= CAPE_MIN_DAMAGE &&
      damage <= CAPE_MAX_DAMAGE;
    if (isCharging || isCaping) candidates.push({ otherIdx, dist, method: isCharging ? "fox-special" : "cape" });
  }
  if (candidates.length === 1) return { index: candidates[0].otherIdx, method: candidates[0].method };
  // Two different special-move hitboxes both plausibly reaching this victim
  // (a Firefox charge and a Cape, say) is a genuine coin flip unless one of
  // them is clearly the nearer of the two — and guessing wrong here is
  // worse than leaving the hit open, so only a decisive distance gap counts.
  if (candidates.length > 1) {
    const ranked = candidates.sort((a, b) => a.dist - b.dist);
    if (ranked[0].dist <= ranked[1].dist * GRAB_PROXIMITY_RATIO) {
      return { index: ranked[0].otherIdx, method: ranked[0].method };
    }
  }
  return null;
}

// Projectile hits that leave no trace on either player.
//
// Sheik's needles and the Spacies' Blaster deal damage through an *item*,
// not a character hitbox — which is why those specials carry no hit-frame
// data at all (Sheik: 0 of 22 entries) and why move timing can never see
// them. The replay does record what's needed though: every live projectile
// carries its owner. resolveViaItem only catches the ones that vanish on
// the hit frame, and plenty don't line up that way.
//
// Proximity alone is not enough, and measuring says so: "this player owns
// an item near the victim" scores 83.9% against the game's own attribution
// — a Sheik camping needles has one on screen almost permanently, so it
// accuses her of everything. Two gates fix that, both from documented
// behaviour: a needle deals 3% ("Sheik (SSBM)", rev 2059888, its moveset
// table) and staling only reduces it,
// and a projectile travels away from its owner, so the victim has to be on
// the side they're facing. Gated, the same rule measures 97.0%.
const PROJECTILE_RADIUS = 20;
const PROJECTILE_MAX_DAMAGE = 3.05;

// A Sheik needle that misses sticks in the stage and never deals damage
// again — it can be hit, but it can't hit anyone. The replay records the
// difference exactly: across 400 doubles files, needles in item state 2
// never move (154,643 frames, 0.0% moving), while every other needle state
// is in flight. Near a victim, 68% of needles belonging to a player the game
// says did NOT land the hit are stuck ones; 95% of the real attacker's
// needles on needle-sized hits are flying. Here in the chain, ignoring
// stuck ones removes 6 wrong attributions and 11 that were right only by
// coincidence — credit handed out on the strength of a needle that could not
// have hit anyone.
// *Superseded in part (29 Oct 2026, read off it/kinds/itseakneedlethrown.c at 79b13a3 and PlSk.dat article 0 by
// scripts/read-item-scripts.mjs; OUTSTANDING.md 2d, "A needle carries a hitbox only while it flies"): a needle that
// misses does not always stick. Flying, it sticks (state 2) on three ground contacts in five and bounces (state 4) on
// the other two, and a dropped one (state 1) bounces when it lands. Only the flying state, 0, carries a hitbox: a
// needle falling in state 1 or 4 moves and can hit no one, which this test by speed does not say (state 3, whose Phys
// holds it still, nothing in that file enters). resolveViaItem reads the state as well (SDS_NO_NEEDLE_SPENT=1 turns
// that off); the other rules that call this do not, exact damage's suspects aside (SDS_NO_NEEDLE_SPENT_EXACT=1 turns
// that off).*
const SHEIK_NEEDLE_ITEM = 79;
const ITEM_AT_REST_SPEED = 0.05;

function isStuckNeedle(item) {
  return item.typeId === SHEIK_NEEDLE_ITEM && Math.hypot(item.velocityX ?? 0, item.velocityY ?? 0) <= ITEM_AT_REST_SPEED;
}

// Mario's cape and Dr. Mario's sheet are props: the items carry no hitbox. Read off the disc
// (scripts/read-item-scripts.mjs, 20 Oct 2026): PlMr.dat's article 2 and PlDr.dat's article 3 --
// It_Kind_Mario_Cape and It_Kind_DrMario_Sheet, the replays' 83 and 84 (it/forward.h at 79b13a3),
// whose two states play two descriptions (itmariocape.c's it_803F70F8) -- create none in either.
// The damage is the fighter's own, hitboxes on bone 42 on frames 12-14 of states 345 and 346 (12,
// and 10 on the other two; framedata-disc.json), which the fighter rules read. And the item goes
// when its owner leaves the special (ftMr_SpecialS_RemoveCape, it_802B2674), as a hit on them makes
// them do, so it vanishes on frames it hit nothing: 20260625T194731 f4703, a Dr. Mario's sheet five
// frames into his aerial Super Sheet vanished as a Captain Falcon's down-angled forward tilt took
// him and a Samus for 10.00 each, and the item rule, reading the vanished sheet as a projectile
// spent on the Samus, credited him. Measured with three other changes (.cache/full-x4 against
// .cache/full-ptd, 20 Oct 2026), each changed answer put to the change that made it by re-running
// the hit under each alone: f4703 right; over replays 1-600 an open hit answered (20221207T191601
// f2050, where a cape beside the victim had stopped the freeze rule) and five right answers moved
// to another rule, each to the same player, four of them the freeze rule for the same reason; over
// the older replays two more so. Nothing anywhere turned wrong or open. SDS_NO_CAPE_PROP=1 turns it
// off.
// And Peach's Toad, the one her counter (Peach's neutral special) holds up: PlPe.dat's article 3, It_Kind_Peach_Toad, the
// replays' 104 (it/forward.h at 79b13a3; ftpeach.c loads it so), whose two states play two descriptions (itpeachtoad.c's
// it_803F7528) that carry no script at all (scripts/read-item-scripts.mjs, 23 Oct 2026). What the counter hits with is its
// spore, article 4 (It_Kind_Peach_ToadSpore, 111), one hitbox of 3 for its first 12 frames. The Toad goes when its Peach
// is hit out of the counter, so it vanishes on frames it hit nothing: 20221217T213217 f1972, a Jigglypuff's forward smash
// took a Peach in her counter and a Marth beside her for 16.00 each, the Peach's Toad vanishing, and the item rule gave
// the Marth's to the Peach. Measured over the whole collection (SDS_EXPERIMENTS=toad-prop,peach-spore, .cache/full-pts against
// .cache/full-tlbd), every answer compared: f1972 and f27 fixed, over replays 1-600, and 44 right answers moved, the same
// player each -- the spores' hits from the item rule to exact damage, and hits beside a Toad from projectile proximity to
// the contested signature; nothing anywhere turned wrong or open. SDS_NO_TOAD_PROP=1 turns it off.
// And Ness's bat and yo-yo: PlNs.dat's articles 9 and 10, It_Kind_Ness_Bat and It_Kind_Ness_Yoyo, the
// replays' 101 and 102 (it/forward.h at 79b13a3; ftness.c loads them so), whose descriptions make no hitbox -- the bat's
// two, and the yo-yo's first, its other three carrying no script (scripts/read-item-scripts.mjs, PlNs.dat 9:2 and 10:4, 29
// Oct 2026). The forward smash's hitboxes are Ness's own (PlNs.dat subaction 62: the charge on frame 10, 18 to 24 on frames
// 16-17; scripts/dump-subaction.mjs), and so are the up and down smashes' (subactions 66 and 67), his hitbox 0 moved to
// the yo-yo's position (ftNs_AttackHi4_YoyoUpdateHitPos's ftColl_8007B8A8, ftnessattackhi4.c at 79b13a3): the yo-yo marks
// where his hitbox is and deals nothing of its own. Both go when Ness is hit with knockback: the forward smash and the
// yo-yo's smashes set take_dmg_cb to ftNs_Init_OnDamage (ftNs_AttackS4_Enter, ftnessattacks4.c; ftnessattackhi4.c), which
// removes the bat and despawns the yo-yo (ftness.c), run by ftCommon_8007DB58 from ftCo_8008EC90 for a hit with knockback
// (ftCo_Damage.c). So they vanish
// on frames they hit nothing: 20230111T153656 f7744, a Popo's forward throw let a Sheik go for its release, 4.75 (5 at
// 0.95), her body taking a Ness 2.9 units off for 6.00 as he held his forward smash's charge on frame 10, and his bat
// vanished 1.4 units from her; the item rule credited him. Measured in scratch by the residue investigation of 28 Oct 2026
// (.cache/debug/wf-f7744-ra.mjs, wf-f7744-ref-net.mjs and wf-f7744-cost-net.mjs, blinded as each harness blinds, over
// every stored hit of the 89 Ness games; D:/Slippi/2026-10 has none), not by the harness: f7744 wrong -> right, the Popo
// by move timing -- reading his throw's frame-24 hitbox, which had landed on the Sheik on f7737, so the right player by
// a reading that is not what happened (the release rule's trade guard, below, is the rest of it); a broken hit,
// 20220629T233346 f4045, from the bat to a Marth's Dancing Blade by move timing, and with it three right answers in that
// game (f4401, f4450, f4456) from move timing to exact damage, the same player each, as f4045 no longer pushes Ness's
// forward smash onto his stale table (staleMoves' resolveBroken is this resolver); the yo-yo four more right answers moved,
// the same player each; nothing turned wrong or open. The table's own reading of a projectile skips them under the same
// switch (src/staleMoves.mjs, PROP_ITEM_TYPES), which the scratch copies did not have. Measured with the other readings
// of the residue investigation of 28 Oct 2026, all on together (.cache/full-rx28, full-new-rx28 and precision-*-rx28
// against their shtx arms), every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): f4045
// as the scratch count had it, from the Ness's item to the Marth by move timing, over replays 3000-5356; and the seven
// right answers the scratch count had moved, to the same answers, the same player each -- f4401, f4450 and f4456 of
// that game from move timing to exact damage, 20220522T214019 f4555 and 20220629T233614 f867 so too, over 3000-5356,
// and replay#bdb07938ac f4695 so and its f6164 the other way, over 600-1700. Alone it gives f7744 to the Popo by move
// timing, the spent frame-24 hitbox above; the run's answer, the throw rule's, is the narrowed guard's alone
// (hitboxCouldBeOut, below). Nothing anywhere turned wrong or open. SDS_NO_BAT_PROP=1 turns it off, the table's reading
// with it; SDS_NO_CAPE_PROP=1, which turns isProp off, takes the resolver's half too.
const NESS_BAT_ITEM = 101;
const NESS_YOYO_ITEM = 102;
const PROP_ITEMS = [83, 84, ...(process.env.SDS_NO_TOAD_PROP !== "1" ? [104] : []), ...(process.env.SDS_NO_BAT_PROP !== "1" ? [NESS_BAT_ITEM, NESS_YOYO_ITEM] : [])];
function isProp(item) {
  return process.env.SDS_NO_CAPE_PROP !== "1" && PROP_ITEMS.includes(item.typeId);
}

function boomerangCannotDeal(item, damage) {
  if (process.env.SDS_NO_BOOMERANG_HOME === "1" || !BOOMERANG_DAMAGE[item.typeId]) return false;
  const figure = boomerangFigure(item.typeId, item.state);
  return figure != null && item.state !== 1 && damage > figure * MOVE_DAMAGE_CEILING + 0.01;
}

function resolveViaProjectileProximity(frame, prevFrame, victimIndex, playerIndices) {
  if (!prevFrame) return null;
  const victimPost = frame.players[victimIndex]?.post;
  const prevVictimPost = prevFrame.players[victimIndex]?.post;
  if (!victimPost || !prevVictimPost) return null;
  const damage = hitDamage(victimPost, prevVictimPost);
  if (!(damage > 0) || damage > PROJECTILE_MAX_DAMAGE) return null;

  // Nor a boomerang whose state cannot deal the hit: flying home, Young Link's deals 2 and Link's 3 (boomerangFigure).
  // 20230102T164525 f6165 and f6178: a victim took 3.00, freezing 4, with a Young Link's boomerang flying home 16
  // units off, and this rule gave it the Young Link where lastHitBy names the fighter who froze for it (measured with
  // boomerangFigure's state 3, above).
  // A weapon counts here, and measured, it should: leaving out Fox's and Falco's Blasters and the Links' bows (74-77,
  // the stale table's WEAPON_ITEM_TYPES; SDS_EXPERIMENTS=projectile-no-weapons, .cache/full-pnw against .cache/full-fin4,
  // 22 Oct 2026), prompted by 20220510T145609 f4024 -- a Falco's gun 4 units from a victim lastHitBy gives another --
  // left f4024 open and turned five flinchless hits wrong and three right answers open, two of them scoreable: a Fox's
  // gun beside his victim is where his point-blank shots, which hit on the frame they are fired and never reach the
  // item list, came from (20260709T192445 f3818-f3868). Deleted.
  const items = (frame.items ?? []).filter((item) => !isStuckNeedle(item) && !isProp(item) && !boomerangCannotDeal(item, damage) && !bombExplosionSpent(item));
  if (!items.length) return null;

  const owners = new Set();
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    const other = frame.players[otherIdx]?.post;
    if (!other) continue;
    // The shot travels away from its owner, so the victim must be ahead of them.
    if ((victimPost.positionX - other.positionX) * other.facingDirection <= 0) continue;
    const hasNearbyShot = items.some(
      (item) => item.owner === otherIdx && Math.hypot(item.positionX - victimPost.positionX, item.positionY - victimPost.positionY) <= PROJECTILE_RADIUS,
    );
    if (hasNearbyShot) owners.add(otherIdx);
  }
  if (owners.size === 1) return { index: [...owners][0], method: "projectile" };
  return null;
}

// A Sheik needle marks the moment it connects. Followed frame to frame, a
// needle spawns flying (item state 0, 4 units a frame, a 30-frame timer);
// when it hits something it switches to state 4 — slowed to about 2.35 units
// a frame, its timer reset to 120 — and stays on screen rather than
// vanishing, which is why the vanish-based item rule never sees these hits.
// Measured over 400 doubles files: a flying needle making that switch within
// 15 units of a victim, within a frame of the damage, belonged to the player
// the game credits 477 times out of 488 (97.7%). A stuck needle knocked loose
// by someone else's attack (state 2 to 4) pointed the wrong way all 4 times,
// so only a needle that was flying — or appears already bounced — counts.
// [Superseded in part, 29 Oct 2026, by the residue investigation of 28 Oct 2026: a needle that hits switches to state 4
// only one time in three. it_2725_Logic109_DmgDealt (it/kinds/itseakneedlethrown.c at 79b13a3) bounces it where
// HSD_Randi(3) == 0 and otherwise returns true, which OnGiveDamageThink's processCallback (it/item.c) takes to destroy
// it, and its Clanked, DmgReceived and HitShield callbacks have the same shape: two landings in three vanish, and the
// item rule does see those. A needle that landed alone bounced 0.31-0.34 of the time in scratch walks over the second
// set and the main collection's 1700-2999 and 3600-4200 (.cache/debug/wf-needles-ref-walk.mjs). This rule reads the
// bounced third; the two-source split reads a vanished one too (splitProjectileOptions).]
//
// It runs straight after the item rule and ahead of move timing, because
// this is the needle recording its own hit rather than an inference from
// animation timing. Measured: over the first 400 replays it fixed 22 hits
// and turned no correct answer wrong or unresolved, and it was right on 716
// of the 717 hits it claimed across 600.
const NEEDLE_FLYING_STATE = 0;
const NEEDLE_BOUNCED_STATE = 4;
const NEEDLE_HIT_RADIUS = 15;
const NEEDLE_HIT_WINDOW = 1;

// Several needles of one Sheik can land on one frame, and each deals its own 3: over every scoreable
// replay, a victim frozen fresh with two or three of one Sheik's needles bouncing off them on the hit frame
// took more than one needle's damage eight times, every one a whole number of needles at one stale factor
// -- 6.00, 5.70, 5.58 -- and the record named that Sheik on seven (scripts/probe-needle-count.mjs, 11 Oct
// 2026). The eighth froze 6 for 4.82, an electric hit's freeze, where a needle of 3 or less freezes its
// victim 4 at most (floor(d/3 + 3)). So the damage may run to as many needles as bounced, where the
// victim's freeze is a needle's. Two bouncing usually deal one needle's damage all the same -- 226 times,
// every one the owner's -- which this leaves as it was.
// [Superseded, 15 Oct 2026: those counts were of list entries, and a rolled-back frame lists its items once
// per copy (src/replayFlags.mjs, readItemCopies). Re-run on the final copy's items
// (.cache/probe-needle-count-final.txt): two needles bounce off a fresh-frozen victim 4 times, not the 8 and 226 --
// twice for more than one needle's damage, 6.00 and 5.70, the record's Sheik both times -- and one needle
// bounces beside more than one needle's damage 36 times, the record naming its owner on 26.]
//
// Measured as SDS_EXPERIMENTS=needle-count (11 Oct 2026; .cache/full-nc, .cache/precision-*-nc.txt), every
// answer compared: labelled 197,453 / 25, 47 open -> 197,454 / 25, 46 open (20260810T203034 f79, two needles
// for 6.00), and six open hits more on the replays before 3.16, every one the record's Sheik; nothing anywhere
// turned wrong or open. SDS_NO_NEEDLE_COUNT=1 turns it off.
const NEEDLE_FREEZE_MAX = 4;
function needleCountOn() {
  return process.env.SDS_NO_NEEDLE_COUNT !== "1";
}
// A needle that hits a fighter's body or head bounces where it touched, up to about 20 units above their feet and so
// beyond NEEDLE_HIT_RADIUS of them: within that radius of a body LASER_BODY_HEIGHT high it was the record's attacker's
// 115 times in 116 over every scoreable replay (scripts/probe-needle-reach.mjs, 10 Oct 2026), and counted that way alone
// it fixed one error and made another -- 20260708T171814 f8464, a needle bouncing beside a Pikachu's body as a Young
// Link's jab took him, the needle having landed on the Young Link, 9 units from his feet. So counted only where the game
// says a needle of its owner's landed on the frame -- their lastAttackLanded turning to the needle's move, which an
// item's hit writes through ftColl_800763C0 beside its push (ftColl_80078998; ft/ft_0763.c at 79b13a3) -- and no other
// fighter hurt on the frame has it within NEEDLE_HIT_RADIUS of their feet, where it would be theirs. 20260722T120451
// f5570: a Sheik's needle bounced 20.1 units above a Falco's feet, 6.3 from his body, as her lastAttackLanded turned to
// 18, and a nearer flying needle of the other Sheik's, which flew on, had been credited. Measured over the whole
// collection (SDS_EXPERIMENTS=needle-body, .cache/full-ssn against .cache/full-tcd, beside stale-second-shot, each changed
// answer put to its change), every answer compared: f5570 fixed, f8464 still right, and ten right answers moved here --
// four over the scoreable replays, six over the older ones -- from projectile proximity and the contested signature, the
// same player each; nothing anywhere turned wrong or open.
// SDS_NO_NEEDLE_BODY=1 turns it off.
const SHEIK_NEEDLE_MOVE = 18;
function needleOnBody(frames, frameNumber, needle, victimIndex, victimAt, playerIndices) {
  if (process.env.SDS_NO_NEEDLE_BODY === "1") return false;
  const feet = [victimAt.positionX, victimAt.positionY];
  if (segmentDistance([needle.positionX, needle.positionY], [needle.positionX, needle.positionY], feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]) > NEEDLE_HIT_RADIUS) return false;
  const ownerNow = frames[frameNumber]?.players[needle.owner]?.post;
  const ownerBefore = frames[frameNumber - 1]?.players[needle.owner]?.post;
  if (!ownerNow || !ownerBefore || ownerNow.lastAttackLanded === ownerBefore.lastAttackLanded || ownerNow.lastAttackLanded !== SHEIK_NEEDLE_MOVE) return false;
  return !playerIndices.some((i) => {
    if (i === victimIndex || i === needle.owner) return false;
    const now = frames[frameNumber]?.players[i]?.post;
    const was = frames[frameNumber - 1]?.players[i]?.post;
    return !!now && !!was && hitDamage(now, was) > 0 && Math.hypot(needle.positionX - now.positionX, needle.positionY - now.positionY) <= NEEDLE_HIT_RADIUS;
  });
}

// A needle ruled out as the hit its victim's launch belongs to (needleNotCredited), read wherever a needle is credited
// by where it lay: exact damage's item suspects, the item rule's vanished needles and this rule's bounced ones. Of a
// frame's hits on a fighter ftColl_8007A06C (ft/ftcoll.c at 79b13a3) credits the strictly
// largest knockback, and the launch the replay records is made of that hit's angle and knockback (ftCo_8008DCE0;
// OUTSTANDING.md 2c, "What the game does to a launch after the formula"). A needle's four hitboxes point at 0 and 70
// degrees, both forward (PlSk.dat article 0, description 0, scripts/read-item-scripts.mjs: 3, growth 34, base 24, size
// 1.95). So a launch neither box gives is another hit's, whatever needle lay beside the victim. Neither reading is made
// for a victim held, carried or command-captured on either frame, or thrown on the frame before (needleLaunchBound),
// whose launch need not be a hit's own on them: 20260722T114744 f3614 (the main collection), a fighter being pummelled
// the frame before (CaptureDamageLw, 228) took 7.50 and was launched (+3.016, 0) as a needle flying -x, with him on that
// side of it, landed on his holder for 3.00 (launched -1.013, the needle's way); the record names the needle's owner for
// both, one attack instance, and the side's first form, unguarded, refused that needle for him (the review's scratch,
// .cache/debug/ndb-mf-look.mjs; the transfer rule answers the hit first either way). Two readings, each its own switch.
//
// The side (SDS_NO_NEEDLE_SIDE=1 turns it off). ftColl_8007A06C sets an item hit's direction from the item's x velocity where
// its size is at least ItemCommonData x78 -- the victim launched the way the item travels -- and below it from the
// victim's x against the item's, the victim launched away from it; attackX carries the side (OUTSTANDING.md 8c). x78 is
// 0.15 off ItCo.usd (read in scratch, .cache/debug/wf-ndl-f261-itco.mjs; that it_804D6D28 is ItemCommonData is inferred
// from the decomp's type), but nothing here rests on it: a needle is given a side only where both branches agree -- its
// x velocity on the frame before, and the victim's x on the frame against where it hit (its position the frame before
// and a frame's velocity on; a bounced needle's listed position is already that). The velocity is the one the game
// reads for a needle that hit: the victim's Fighter_procCollResolve and the needle's Item_8026A294 are both process 14,
// a fighter's on p_link 8 and an item's on 9 (ft/fighter.c and it/item.c, in the scratch copies under .cache/debug/
// wf-ndl-7278-decomp), HSD_GObjProc_QueueProc keeps one process in p_link order (sysdolphin/baselib/gobjproc.c, read at
// doldecomp master 598987c), and it is Item_8026A294 that runs the needle's dmg_dealt, it_2725_Logic109_DmgDealt, which
// zeroes its x velocity as it bounces (it/kinds/itseakneedlethrown.c, in the scratch copies under .cache/debug/
// wf-ndl-decomp). A flying needle's x speed is mostly far above x78, but one of 0.024 was seen in flight (the review's
// scratch population, .cache/debug/ndb-mf-pop-main.json), so the position's branch is kept beside it. Only a needle
// flying on the frame before is given a side: one bounced or dropped and falling (state 4 or 1) carries no hitbox
// (resolveViaItem's spent test) and drifts, and its drift is no hit's travel -- 20260805T195944 f62 (the main
// collection): a needle in state 4 on both frames, drifting +x, was refused by its drift in exact damage's suspects
// under the port's first form, moving two of this rule's right answers there (the review's walk, below). Where they
// agree, the needle is not the credited hit if the recorded attackX is against that side and the frame before's is not,
// so that what was left of an older launch (2c's combine) cannot have turned it. 20220506T223053 f261, scored against
// lastHitBy: a Falco took 2.73 and was launched (-1.042, 0), his attackX +1.359 the frame before -- the needle's angle-0
// box at d=2 on him, to five places (src/knockback.mjs, in scratch) -- as one Sheik's needle flying +x, left of him,
// vanished 17.5 units from his feet, and another of hers, bounced the frame before, lay 10.5 off; both had landed on
// her teammate, a Jigglypuff (friendly fire, on in that game; her launch +1.013, their box at d=2). The record names the
// Falco's teammate Sheik, whose needle, flying -x, bounced 16.4 units from his feet as her currentComboCount rose 1 to
// 2 (ftColl_800763C0, ft/ft_0763.c at 79b13a3, adds to x2090 only for a repeat on x2094, her last victim, the Falco).
// The item rule, and this rule's window (the bounce a frame early), gave the first Sheik.
//
// The angle (SDS_NO_NEEDLE_ANGLE=1 turns it off). Where the victim's launch the frame before is zero there is nothing to
// combine with, and the recorded launch, mirrored to x >= 0, is the credited hitbox's angle -- or, on the ground below
// tumble, laid along the floor (STEEPEST_FLOOR_DEGREES, inferred from launches, not read off a stage). The tumble
// branch, which a jab reset takes at any percent (ftCo_DownDamage.c calls ftCo_8008DCE0 with a motion, which sets its
// kb_level to 3), turns neither box: a launch more than x1E8 (10 degrees) into the floor bounces with its world y
// reflected and cut, ftCo_Damage_CalcVel(pos.x, -pos.y * x1EC), and one less far into it is launched as it is
// (ftCo_8008DCE0's ground branch, ftCo_Damage.c; both read at doldecomp master 598987c), so the 0 box stays level, and
// the 70 box points into no floor rising less than 70 degrees. Every victim lying down the frame before, with no old
// launch, among the probe's rows below was launched at 0, 7 over both scored sets (the review's scratch,
// .cache/debug/ndb-rev-pop-second.json and -main.json). So DOWN_STATES is not excluded: the one shape this does not
// allow for is the 0 box slid along a floor steeper than STEEPEST_FLOOR_DEGREES, below tumble. The post-frame's
// isAirborne would tell the air's level 0 from a floor's slope, but the frame cache does not keep it
// (scripts/lib/frame-cache.mjs, POST_FIELDS), so every victim is given the floor's allowance: a needle's launch lies
// within NEEDLE_ANGLE_TOLERANCE of 70, or within STEEPEST_FLOOR_DEGREES of level. Read only where the launch is a
// needle's to give: the victim took one needle's damage -- its 3 (ITEM_MAX_DAMAGE) at STALE_DAMAGE_FLOOR less 0.01, to
// 3 and 0.01, the 1.64 to 3.01 the probe below read (3 + EXACT_DAMAGE_TOLERANCE would be 3.011) -- froze, and was
// launched at SILENT_BELOW_SPEED or more. 20261020T153405 f7278 (the second set): a Falco took 2.73 and was launched
// straight up, (3.98e-8, 0.7159), from nothing the frame before -- a Peach's float down aerial's box 1 (angle 90,
// growth 50, base 12, at d=3) to float precision -- as a Sheik's flying needle vanished 20.2 units from his feet,
// having landed on a Marth (his launch its angle-0 box at d=2, to float precision; a needle meets every fighter before
// its hit is dealt, Fighter_procAttackColl before Item_8026A294 in ft/fighter.c and it/item.c, read at doldecomp master
// 598987c); exact damage fitted it, and a needle bounced since f7274, for the Sheik, and the record names the Peach.
//
// Measured in scratch, not by the harness. Both as a population probe (.cache/debug/wf-ndl-critic-dir.mjs, over the
// Sheik and Zelda team games of both scored sets, 130 and 568: every hurt victim beside whom, within 60 units of their
// feet the frame before, a needle flying then was gone on the frame -- vanished needles only -- and who took 1.64 to
// 3.01, froze, was neither held nor thrown, and was launched at 0.05 or more, every victim given the floor's
// allowance): the angle refused f7278 alone, and none of the 2,726 rows whose record names the needle's owner, 1,283 of
// them with no old launch; the side refused none of the probe's 2,842 rows at all, so the probe says nothing of the
// side's cost. The side in the item rule and this rule only (.cache/debug/wf-ndl-f261-make-ra.cjs, walked by
// wf-ndl-f261-cost-walk.mjs over the Sheik and Zelda games of both scored sets and of the older replays at walk indices
// 0-1700 and 3000-5362, the 110 where a needle lay within either rule's reach re-run in full under both, 21,967 hits,
// blinded as their harnesses blind): f261 wrong to right, by the landed signature, and nothing else changed; it refused
// 25 other needles, every one of an owner the truth did not name, on hits an earlier rule answered. Neither read exact
// damage's suspects, where both are read here too. The port's first form -- a side read off any needle listed on the
// frame before and for any victim, the firing branch under needle-angle -- walked by the review (.cache/debug/
// ndb-rev-walk.mjs over the Sheik and Zelda team games of the second set and of the main collection's 1700-2999, 130
// and 568, every asked hit, 22,175 and 93,587, blinded as the instance harness blinds, each switch alone and all on;
// ndb-rev-walk-second.txt, -main-a.txt and -main-b.txt): all on, f7278 wrong to right, by move timing, and twelve right
// answers moved to exact damage, the same player each, nothing turning wrong or open; the side alone moved only f62
// above, by a drifting needle, and refused a needle whose owner the record names on two hits more, each needle in state
// 4 on both frames (20260716T180654 f4934, 20260815T181513 f2766), no answer changing. This form, against HEAD's copy at
// 3fdafa2 (.cache/debug/ndb-ab.mjs, every damaged hit of the 130 Sheik and Zelda team games of the second set, 22,264,
// blinded as the instance harness blinds; ndb-fix-ab-none.txt, ndb-fix-ab-three.txt and ndb-fix-ab-all4.txt): with no
// switch set none changed; with needle-spent-exact, needle-side and needle-angle on, f7278 wrong to right, by move
// timing, and two right answers moved to exact damage, the same player each (20261007T181701 f2329, 20261012T172602
// f90); with the firing branch's angle as well (not built: exact damage, "Not built" beside its firing branch), a
// third (20261014T150952 f2262). Asked alone, blinded as their harnesses blind
// (.cache/debug/ndb-fix-one.mjs, each switch alone and together; ndb-fix-one.txt): needle-angle alone turns f7278,
// needle-side alone turns f261 and no longer moves f62, and 20260722T114744 f3614 is answered by the transfer rule under
// every switch. The main collection and the older replays were not walked with this form.
//
// Neither reading reaches resolveViaProjectileProximity, which after move timing credits an owner for any needle of
// theirs in reach, nor the two-source split's needle sources (splitProjectileOptions), which credit by the larger
// knockback: a needle refused here can still be credited there, and an arm is to be read with that in mind.
//
// Not built: the launch's size beside its direction, the needle's boxes put through launchModelFits under both
// crouches, d the whole of its staled damage or 3 (.cache/debug/wf-ndl-7278-make-vt.cjs, WF_NEEDLE_LAUNCH, read in
// exact damage's suspects and the item rule). Of the six needles it took off a suspect list over the Sheik games of both
// scored sets it was wrong on four, each a needle that landed 13-14 units off whose launch is the launch model's residue,
// not the needle's figures: 20250417T212814 f9459, 1.20001 times the needle's, a victim just reaching a smash's charge
// frame, which victimCharging misses; 20260629T194923 f7707 and 20250417T203049 f8644, combines launchModelFits does not
// make; 20250421T213306 f2181, not explained (causes inferred from the figures by the review, not traced).
//
// Measured as SDS_EXPERIMENTS=needle-side,needle-angle beside needle-spent-exact (exact damage, below), all on together
// (.cache/full-ndv against .cache/full-rxd, the second set against .cache/full-new-kbt; both scored sets and the older
// replays, every answer compared), each changed answer re-run under each switch alone (.cache/debug/attr-ndv/join.txt):
// the side alone fixed f261 above, over replays 3000-5356, P1 by the item rule to P0 by the landed signature, and changed
// nothing else; the angle alone fixed f7278 above, P2 by exact damage to P1 by move timing, and moved four right answers
// to exact damage, the same player each (20230114T181311 f2749 and, which the spent reading alone moves too,
// 20220603T173147 f124, 20250420T131615 f8022 and 20261007T181701 f2329); nothing anywhere turned wrong or open.
// SDS_NO_NEEDLE_SIDE=1 and SDS_NO_NEEDLE_ANGLE=1 turn them off.
const NEEDLE_ANGLE_TOLERANCE = 1;
const NEEDLE_HIGH_ANGLE = 70;
function needleSideOn() {
  return process.env.SDS_NO_NEEDLE_SIDE !== "1";
}
function needleAngleOn() {
  return process.env.SDS_NO_NEEDLE_ANGLE !== "1";
}
function needleReadingsOn() {
  return needleSideOn() || needleAngleOn();
}
// The side a needle's hit launches its victim, +1 or -1, or 0 where ftColl_8007A06C's two branches disagree. flew: the
// needle as listed on the frame before; hitX: where it hit.
function needleSide(flew, hitX, victimX) {
  const vx = flew.velocityX ?? 0;
  if (Math.abs(vx) < 0.001) return 0;
  const travel = Math.sign(vx);
  return Math.sign(victimX - hitX) === travel ? travel : 0;
}
// A victim whose launch need not be a hit's own on them (above): held, carried or command-captured on either frame, or
// thrown on the frame before. The ranges are read directly, not through commandCaptured, so
// SDS_NO_COMMAND_CAPTURE_HALVED does not change it.
function needleLaunchBound(was, now) {
  const bound = (s) => inRange(s, HELD_RANGE) || carried(s) || COMMAND_CAPTURED.some((range) => inRange(s, range));
  return bound(was.actionStateId) || bound(now.actionStateId) || THROWN_STATES.includes(was.actionStateId);
}
// flew: the needle as listed on the frame before, or null where it was not listed then; a side is read only for one
// flying then (above), and the angle for any.
function needleNotCredited(frames, frameNumber, victimIndex, flew, hitX) {
  const sideOn = needleSideOn() && flew?.state === NEEDLE_FLYING_STATE;
  const angleOn = needleAngleOn();
  if (!frames || !(sideOn || angleOn)) return false;
  const now = frames[frameNumber]?.players[victimIndex]?.post;
  const was = frames[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !was || needleLaunchBound(was, now)) return false;
  const x = now.selfInducedSpeeds?.attackX ?? 0;
  const y = now.selfInducedSpeeds?.attackY ?? 0;
  const oldX = was.selfInducedSpeeds?.attackX ?? 0;
  const oldY = was.selfInducedSpeeds?.attackY ?? 0;
  if (sideOn) {
    const side = needleSide(flew, hitX, now.positionX);
    if (side && x * side < -0.01 && oldX * side >= 0) return true;
  }
  if (angleOn && Math.hypot(oldX, oldY) < 0.001 && Math.hypot(x, y) >= SILENT_BELOW_SPEED && (now.hitlagRemaining ?? 0) > 0) {
    const one = ITEM_MAX_DAMAGE[SHEIK_NEEDLE_ITEM];
    const dealt = hitDamage(now, was);
    if (!(dealt >= one * STALE_DAMAGE_FLOOR - 0.01 && dealt <= one + 0.01)) return false;
    const degrees = (Math.atan2(y, Math.abs(x)) * 180) / Math.PI;
    if (Math.abs(degrees - NEEDLE_HIGH_ANGLE) > NEEDLE_ANGLE_TOLERANCE && Math.abs(degrees) > STEEPEST_FLOOR_DEGREES) return true;
  }
  return false;
}

function resolveViaNeedleHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const victimPost = frames?.[frameNumber]?.players[victimIndex]?.post;
  const prevVictimPost = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!victimPost || !prevVictimPost) return null;
  // A needle deals 3%, and staling only lowers it.
  const damage = hitDamage(victimPost, prevVictimPost);
  const several = needleCountOn() && damage > PROJECTILE_MAX_DAMAGE && freshHitlag(victimPost, prevVictimPost) && victimPost.hitlagRemaining <= NEEDLE_FREEZE_MAX;
  if (!(damage > 0) || (damage > PROJECTILE_MAX_DAMAGE && !several)) return null;
  const owners = new Set();
  for (let t = frameNumber - NEEDLE_HIT_WINDOW; t <= frameNumber + NEEDLE_HIT_WINDOW; t++) {
    const now = frames[t];
    const victimAt = now?.players[victimIndex]?.post;
    if (!victimAt) continue;
    const before = frames[t - 1]?.items ?? [];
    const flyingBefore = new Set(before.filter((it) => it.typeId === SHEIK_NEEDLE_ITEM && it.state === NEEDLE_FLYING_STATE).map((it) => it.spawnId));
    const seenBefore = new Set(before.map((it) => it.spawnId));
    for (const it of now.items ?? []) {
      if (it.typeId !== SHEIK_NEEDLE_ITEM || it.state !== NEEDLE_BOUNCED_STATE) continue;
      if (!flyingBefore.has(it.spawnId) && seenBefore.has(it.spawnId)) continue;
      if (it.owner === victimIndex || !playerIndices.includes(it.owner)) continue;
      if (!(Math.hypot(it.positionX - victimAt.positionX, it.positionY - victimAt.positionY) <= NEEDLE_HIT_RADIUS || needleOnBody(frames, frameNumber, it, victimIndex, victimAt, playerIndices))) continue;
      // Nor one the victim's launch rules out (needleNotCredited, above), its velocity read off its copy on the frame
      // before its bounce and its hit where it bounced (SDS_NO_NEEDLE_SIDE=1, SDS_NO_NEEDLE_ANGLE=1 turn it off).
      if (needleReadingsOn() && needleNotCredited(frames, frameNumber, victimIndex, before.find((b) => b.spawnId === it.spawnId) ?? null, it.positionX)) continue;
      owners.add(it.owner);
    }
  }
  if (owners.size !== 1) return null;
  const owner = [...owners][0];
  if (several) {
    const flying = new Set((frames[frameNumber - 1]?.items ?? []).filter((it) => it.typeId === SHEIK_NEEDLE_ITEM && it.state === NEEDLE_FLYING_STATE).map((it) => it.spawnId));
    const landed = (frames[frameNumber].items ?? []).filter((it) => it.typeId === SHEIK_NEEDLE_ITEM && it.state === NEEDLE_BOUNCED_STATE && it.owner === owner && flying.has(it.spawnId) && Math.hypot(it.positionX - victimPost.positionX, it.positionY - victimPost.positionY) <= NEEDLE_HIT_RADIUS).length;
    if (landed < 2 || damage > landed * PROJECTILE_MAX_DAMAGE) return null;
  }
  // And not where another fighter froze afresh beside the victim, unhurt, for exactly what this damage freezes the
  // fighter who lands it, in an attack the frame before (isAttackState: a fighter knocked down and frozen is not one)
  // with a move that can deal it: a hitbox that connects freezes its owner (ftCommon_CalcHitlag,
  // as ownHitlag reads it), and a needle does not freeze the Sheik who threw it. 20230101T224710 f3886: a Jigglypuff took
  // 3.00 as a Fox, 12 units off, froze 4 unhurt on his down aerial -- 3 freezes its lander 4 -- and a needle bounced
  // beside her; the record names the Fox. Counted over every answer this rule gave (.cache/debug/needle-vs-freeze.mjs,
  // 22 Oct 2026): another fighter frozen so beside the victim on 34 of them, the record naming that fighter on 3 (f3886,
  // 20220504T202950 f4402, 20260629T195251 f5489) and the needle's owner on the 8 of the rest it scores, 7 of them under
  // 1.51, where any lander freezes 3. Built first without the attack the frame before, it turned 20260810T203034 f79 open
  // -- the frozen fighter a Sheik lying knocked down. Measured with it (SDS_EXPERIMENTS=needle-freeze, .cache/full-ndf
  // against .cache/full-fin9, 22 Oct 2026), every answer compared: f5489 fixed over the scoreable replays -- labelled
  // 197,503 / 10, 12 open -> 197,504 / 9, 12 open -- and f3886 and f4402 over the older ones; the rule's other answers that
  // changed, 7 broken hits over the scoreable replays and 11 with no record, went to exact damage and the item owner, the
  // same player each; nothing turned wrong or open. SDS_NO_NEEDLE_FREEZE=1 turns it off.
  if (process.env.SDS_NO_NEEDLE_FREEZE !== "1") {
    const whole = [Math.trunc(damage + 0.01), Math.trunc(Math.max(damage - 0.01, 0))];
    const struck = playerIndices.some((i) => {
      if (i === victimIndex || i === owner) return false;
      const a = frames[frameNumber].players[i]?.post;
      const b = frames[frameNumber - 1].players[i]?.post;
      if (!a || !b || hitDamage(a, b) > 0.001 || !freshHitlag(a, b) || !isAttackState(b.actionStateId) || Math.hypot(b.positionX - prevVictimPost.positionX, b.positionY - prevVictimPost.positionY) > MOVE_HIT_FRAME_RADIUS) return false;
      return whole.some((w) => hitlagForWhole(w, false, false) === a.hitlagRemaining) && freezeCouldDeal(frames, frameNumber, i, characterByIndex, damage, false);
    });
    if (struck) return null;
  }
  return { index: owner, method: "needle" };
}

// Projectiles that record their own hit without vanishing. Measured: 360
// labelled hits right over the first 400 replays — 359 left open before, one
// wrong — and 154 over replays 401-600, nothing broken or lost.
// The item rule catches a projectile that vanishes on the victim, and the
// needle rule a needle that bounces off. Others stay out and change state
// instead, or appear right on the victim, and over the first 400 replays
// their owner was the player the game credited nearly every time
// (scripts/probe-item-hits.mjs): a Peach turnip going from flight (state 2)
// to bouncing off (state 1) within reach of the victim, 110 of 112; Fox's
// Illusion afterimage beside the victim, 80 of 80, and Falco's, 37 of 38;
// Sheik's Vanish explosion appearing on the victim, 90 of 91; a Samus missile
// turning into its explosion (1 to 3), 56 of 56, and her bomb, 9 of 9; Young
// Link's boomerang turning back off the victim (2 to 3), 6 of 6. Asked, like
// the needle rule, ahead of move timing: this is the projectile's own record
// of the hit. The victim must have frozen, and the damage must fit what the
// projectile deals (ITEM_MAX_DAMAGE).
const ITEM_HIT_SIGNATURES = {
  99: ["2->1", "0->1"], // Peach's turnip bouncing off
  56: ["1", "new->1"], // Fox's Illusion afterimage
  57: ["1", "new->1"], // Falco's Phantasm afterimage
  85: ["new->0"], // Sheik's Vanish explosion
  95: ["1->3", "new->3"], // Samus's missile exploding
  93: ["1->3"], // Samus's bomb exploding
  61: ["2->3"], // Young Link's boomerang turning back
};
const ITEM_SIGNATURE_RADIUS = 20;
// A Samus bomb's explosion is its state 3, and its hitbox -- 4, size 6 -- comes out on the state's frame 0 and is cleared
// on frame 18 (read off the disc: scripts/read-item-scripts.mjs PlSs.dat 0:2, description 1), while the bomb stays in
// state 3 for 80 frames (counted over 112 bombs in 12 Samus games, 111 of them). So it can land on the frames after the
// bomb turns 3 as well as on the one it does, while its hitbox is out. 20260715T154659 f412: a Samus bomb that exploded
// the frame before caught a Marth for 3.36 (4 at 0.84), and nothing answered it. Measured (SDS_EXPERIMENTS=bomb-explosion-
// frames, .cache/full-tbx against .cache/full-tsb, 23 Oct 2026), every answer compared: labelled 197,510 / 5, 10 open ->
// 197,513 / 4, 8 open -- 20260715T155526 f1030 fixed, f412 and 20260715T160319 f2267 answered; replays 1-600 an open hit
// answered (20221218T132000 f6005); 22 right answers moved to the signature, the same player each; nothing anywhere turned
// wrong or open. SDS_NO_BOMB_EXPLOSION_FRAMES=1 turns it off.
const SAMUS_BOMB_ITEM = 93;
const SAMUS_BOMB_EXPLODING = 3;
const SAMUS_BOMB_HITBOX_FRAMES = 18;
function samusBombExplosionOut(frames, frameNumber, item) {
  let entry = frameNumber;
  for (let f = frameNumber - 1; f >= frameNumber - SAMUS_BOMB_HITBOX_FRAMES; f--) {
    if (!(frames[f]?.items ?? []).some((it) => it.spawnId === item.spawnId && it.state === SAMUS_BOMB_EXPLODING)) break;
    entry = f;
  }
  return frameNumber - entry < SAMUS_BOMB_HITBOX_FRAMES;
}
// A Sheik's Vanish explosion that landed on nobody. Its one hitbox is 12, size 10.16, fire, on bone 0 at the item's
// root, cleared on frame 14 (read off the disc: scripts/read-item-scripts.mjs PlSk.dat 2:1, article 2 being
// It_Kind_Seak_Vanish in ftseak.c's item_list at 79b13a3), and the signature above reads only that one appeared within
// ITEM_SIGNATURE_RADIUS of the victim's feet, so it cannot tell one that missed from one that landed. The game records
// which: an item's hit on a fighter writes the item's attack id into its owner's lastAttackLanded (x208C) through
// ftColl_8007646C -> ftColl_800763C0 wherever the owner's last victim (x2094) is empty or the fighter now hit, a repeat
// of the move leaving the id it already holds (ft/ft_0763.c at 79b13a3); and a Vanish's attack id is its owner's as it
// spawns (it_8027B070, it/it_279C.c at 79b13a3), the up special's, FtMoveId_SpecialHi, 20 (src/data/move-ids.json).
// x2094 is cleared in the owner's own step once the fighter it holds is out of hitstun (flags byte 4, 0x02) and their
// own x2098, set to ftCommonData x4CC -- 2, off the disc -- as they leave it (Fighter_ChangeMotionState, ft/fighter.c;
// ftCo_8008F744, ftCo_Damage.c), has counted down to 0 (ftColl_800764DC; OUTSTANDING.md 2e, "A shot as the second of
// two hits on one frame"); and Fighter_procAnim calls ftColl_800764DC, which does both, for a fighter only on a frame
// they are neither frozen (x2219_b5) nor asleep (ft/fighter.c at 79b13a3). So a Vanish new on the frame, its owner not
// reading 20 there, with no fighter but the victim and the Sheik in hitstun on the three frames before, landed on
// nobody, and is passed over. The Nanas are read as well, a Vanish landing on one: 20230102T162845 f2887, a climber's
// Nana taking 12.00 and freezing 7 as the Sheik's lastAttackLanded turned 7 -> 20. Unknown flags are read as hitstun,
// and an owner's lastAttackLanded the replay lacks keeps the Vanish. The three frames stand in for that clear: they are
// what an unfrozen last victim and an unfrozen owner need -- x2098 set on the frame E the victim leaves hitstun and 0
// by E+2, x2094 cleared by E+3 at the latest, by the order the fighters step, before frame N's collisions wherever
// E <= N-3 (read off Fighter_procAnim at 79b13a3 by the review of 29 Oct 2026). Not checked, and no hit found on any: a
// fighter leaving hitstun just on the window's edge, raced against a landing; an owner frozen through it; a third
// fighter frozen in the frames after leaving hitstun, their x2098 standing still while they are, so that x2094 can hold
// them many frames past the window; and x2094 set on frame N itself by another of the owner's hits landing before the
// Vanish's, which frames N-3 to N-1 cannot show (the last two found by that review). Each would leave x2094 holding a
// fighter the gate does not see, and pass over a Vanish that landed. 20230110T212613 f7167: a Falco took 12.00 and
// froze 7, one hit's freeze, as a Jigglypuff's forward aerial on its first frame of 12 froze her 7 afresh, unhurt, her
// lastAttackLanded turning 17 -> 14, and a Sheik's Vanish appeared 19.3 units off his feet and 10 below them, her
// lastAttackLanded standing at the jab that had landed on him 132 frames before (f7035); he was out of hitstun from
// f7059, and nobody but the Jigglypuff, on f7121-f7126, in hitstun since; lastHitBy names the Jigglypuff, and the
// signature gave the hit to the Sheik. Measured in scratch by the residue investigation of 28 Oct 2026
// (.cache/debug/wf-f7167-vanish.mjs and wf-f7167-ref-converse.mjs, every Vanish's first frame in the Sheik and Zelda
// games of the second set and the main collection's walk indices 0-2999; the cost walk, wf-f7167-cost-walk.mjs, over
// copies of this file built by wf-f7167-cost-make.mjs), before the harness: every Vanish hit the record or lastHitBy
// gives its owner read 20, 774 of 774, and none was passed over; and asked over every scored hit on a new Vanish's
// frame of the main collection's 543 recorded Sheik and Zelda replays, the second set's 129 and the older replays at
// walk indices 600-1700, and every item-signature answer of the older ones outside them, the copy changed one answer,
// f7167's, wrong to P1 by move timing. Those copies read only the players for the last victim; the Nanas, which both
// checks of the proposal found it missed, can only pass over fewer. Measured by the harness with the other readings of
// the residue investigation of 28 Oct 2026, all on together (arm rx28 against arm shtx: .cache/full-rx28,
// .cache/full-new-rx28 and .cache/precision-*-rx28.txt, each against its shtx copy), every changed answer re-run under
// each reading alone (.cache/debug/attr-rx28/join.txt): of the 768 answers that arm changed, this reading alone gives
// one, f7167's -- the older replays' error at walk indices 600-1700 fixed, P2 by the signature to P1 by move timing, as
// lastHitBy has it -- and the arm turned nothing anywhere wrong or open. SDS_NO_VANISH_LANDED=1 turns it off.
const SHEIK_VANISH_ITEM = 85;
const LAST_VICTIM_FRAMES = 3;
function vanishLandedOnNobody(frames, frameNumber, item, victimIndex, playerIndices) {
  const owner = frames[frameNumber]?.players[item.owner]?.post;
  if (!owner || owner.lastAttackLanded == null || owner.lastAttackLanded === UP_B_MOVE_ID) return false;
  for (const group of ["players", "followers"]) {
    for (const i of playerIndices) {
      if (i === item.owner || (group === "players" && i === victimIndex)) continue;
      for (let f = frameNumber - LAST_VICTIM_FRAMES; f < frameNumber; f++) {
        const post = frames[f]?.[group]?.[i]?.post;
        if (post && (post.stateFlags == null || (flagByte(post.stateFlags, 4) & 0x02) !== 0)) return false;
      }
    }
  }
  return true;
}
// Two more of a turnip's (SDS_NO_TURNIP_SIGNATURES=1 turns them off). Every turnip
// that hits goes to state 1 -- itPeachTurnip_Logic56_DmgDealt bounces it off its victim and sets it,
// from whatever state it was in -- and its states are, by the code that enters them, 2 thrown and 3
// dropped (Logic56_Thrown, Logic56_Dropped), 0 held the first time and 4 held again after
// (Logic56_PickedUp; it/kinds/itpeachturnip.c at 79b13a3). So a dropped turnip landing on somebody
// is 3 -> 1, and a turnip held again and thrown point-blank, its flight between two recorded frames,
// is 4 -> 1 as a first-held one's is the 0 -> 1 above. Measured over every scoreable replay, within
// the radius on a victim's hit frame, the turnip's owner is the record's attacker on 17 of 17 at
// 3 -> 1 and 6 of 6 at 4 -> 1, as on 386 of 388 at 2 -> 1 (scripts/probe-turnip-signatures.mjs). A
// turnip held, at 0 or 4, keeps the position it was picked up at in the replay: on one hit it sat
// unmoved four frames, 81 units from where it then bounced (20260624T192728 f10234; observed, not
// read in the decomp), which the rule's nearer of the two positions passes over.
//
// Measured as SDS_EXPERIMENTS=turnip-signatures (10 Oct 2026, at d8f269a), every answer compared:
//
//   labelled hits     197408 right, 35 wrong, 82 open   ->  197414, 34, 77   broken, flinchless unchanged
//   replays 1-600     92230, 20, 60 open                ->  92232, 20, 58
//   older, past 600   523030, 146, 348 open             ->  523045, 145, 340
//
// 86 answers changed: two errors fixed and 21 open hits answered, each checked on its frames, a
// turnip of the fighter credited going 3 -> 1 or 4 -> 1 within the radius; none broken; 63 the same
// player by this rule, six of them checked the same way. The errors: a dropped turnip
// signature-contested had credited to another fighter (20260629T191232 f5303), and one the launch
// had (20220615T215848 f4021).
const TURNIP_MORE_SIGNATURES = ["3->1", "4->1"];
// More kinds and changes that record their own hit, measured over every scoreable replay as the turnip's
// were (scripts/probe-item-changes.mjs, 11 Oct 2026): each item within 20 units of a victim frozen fresh, by
// kind and state change across the hit frame, its owner against the attack-instance record. Mr. Game &
// Watch's sausage going 0 -> 1, 7 / 0; Link's bomb exploding, 2 -> 5 and 0 -> 5, 14 / 0; Kirby's Final
// Cutter wave beside the victim, 0, 6 / 0; Samus's bomb appearing as its explosion, new -> 3, 38 / 0, and
// her missile 0 -> 2, 40 / 1; Fox's Illusion afterimage in its state 0, 0 and new -> 0, 19 / 0 (item kinds
// as the decomp's ItemKind numbers them, it/forward.h at 79b13a3: 122 GameWatch_Chef, 58 Link_Bomb, 50
// Kirby_CBeam). The new kinds' caps are the largest damage their owner dealt so, as 100, 103 and 67's
// were taken: a sausage 5 (two together 8.00), a bomb 6.28, the wave 6.00. Read by this rule only.
//
// Measured as SDS_EXPERIMENTS=item-signatures-more (11 Oct 2026; .cache/full-ism, .cache/precision-*-ism.txt),
// every answer compared: labelled 197,442 / 26, 57 open -> 197,448 / 25, 52 open -- the error a Game &
// Watch's two sausages for 8.00 that move timing gave a Sheik (20260715T162959 f5809), and five open hits,
// his sausages, Kirby's two waves and Link's bomb -- and 15 more open hits answered on the replays before
// 3.16, nothing anywhere turned wrong or open. SDS_NO_MORE_ITEM_SIGNATURES=1 turns them off.
//
// And a Link's dropped bomb going off, 3 -> 5. The bomb's logic table (it/it_3F2F.c at 79b13a3, its fields as
// ItemLogicTable names them in it/kinds/types.h) enters state 2 when the bomb is thrown (it_8029E5D0) and 3 when it is
// dropped (it_8029EC34), and both states play description 1 (it_803F6888, itlinkbomb.c), its contact hitbox -- 1 for
// Link's (PlLk.dat article 0), 2 for Young Link's (PlCl.dat), scripts/read-item-scripts.mjs -- as a turnip's dropped state
// is to its thrown one (TURNIP_MORE_SIGNATURES). Counted over every replay with a Link or Young Link
// (.cache/debug/bomb-signature.mjs, 24 Oct 2026, against lastHitBy: none of these on a replay that carries the record), a
// Link's bomb going 3 -> 5 within 20 units of a victim frozen fresh is its owner's on 29 of 29, as 2 -> 5 is on 255 of
// 257. 20220602T181008 f5529: a Link's dropped bomb went off 12 units from his teammate Marth, 1.00, the record naming the
// Link, and the contested signature gave it to a Jigglypuff. Measured (SDS_EXPERIMENTS=bomb-dropped, .cache/full-bde
// against .cache/full-tjd, each changed answer re-run under each change alone): f5529 fixed, two open hits answered,
// and 22 right answers moved here, the same player each, all over the older replays; nothing anywhere turned wrong or
// open. SDS_NO_BOMB_DROPPED=1 turns it off.
//
// And Zelda's Din's Fire going off, new -> 0. Its explosion (It_Kind_Zelda_DinFire_Explode, the replays' 109;
// itzeldadinfireexplode.c at 79b13a3) sets its hitbox's damage on every update to (u32)(scale x 0.17 + 3), staled
// through it_80272460: 0.17 and 3 its article's x10 and xC (PlZd.dat article 1's special attributes,
// scripts/read-item-scripts.mjs), the scale the frames its flame travelled, counted to at most 60 and handed over as the
// flame's timer runs out (itzeldadinfire.c, it_802C4580) -- so at most 13, its cap. Counted over every replay with a
// Zelda (.cache/debug/item-changes.mjs, 15 of them, 24 Oct 2026, against lastHitBy): an explosion appearing within 20
// units of a victim frozen fresh is its owner's on 9 of 9 (one already standing, 4 of 7, is not a signature). The hit
// lands on the frame the explosion first shows, though its script makes the hitbox on its frame 2 and its timer reads 58
// of its 60 there; why is not traced. 20220529T203542 f4901: a Zelda's Din's Fire went off 4 units from her teammate Fox,
// 6.72 -- 7 staled to 0.96 fits it -- and move timing gave it to a Jigglypuff 26 units off. Measured
// (SDS_EXPERIMENTS=din-explosion, .cache/full-bde against .cache/full-tjd, each changed answer re-run under each change
// alone): f4901 fixed, three open hits answered, and 25 right answers moved here, the same player each, all over the
// older replays; nothing anywhere turned wrong or open. SDS_NO_DIN_EXPLOSION=1 turns it off.
const MORE_ITEM_SIGNATURES = {
  122: ["0->1"],
  58: ["2->5", "0->5", ...(process.env.SDS_NO_BOMB_DROPPED !== "1" ? ["3->5"] : [])],
  50: ["0"],
  93: ["new->3"],
  95: ["0->2"],
  56: ["0", "new->0"],
  ...(process.env.SDS_NO_DIN_EXPLOSION !== "1" ? { 109: ["new->0"] } : {}),
};
const MORE_ITEM_CAPS = { 122: 5, 58: 7, 50: 6, ...(process.env.SDS_NO_DIN_EXPLOSION !== "1" ? { 109: 13 } : {}) };
function moreItemSignatures() {
  return process.env.SDS_NO_MORE_ITEM_SIGNATURES !== "1";
}
function turnipSignaturesOn() {
  return process.env.SDS_NO_TURNIP_SIGNATURES !== "1";
}

// An item beside the victim whose owner's own record just said they landed
// something.
//
// resolveViaItemSignature reads the item's side of a projectile hit -- a
// missile changing to its exploding state, a turnip bouncing -- and needs both
// a known state signature for that item kind, of which it has seven, and a
// fresh freeze on the victim, which Fox's and Falco's lasers do not cause.
// resolveViaProjectileProximity reads position alone and was measured a wash
// in the grab branches. This reads the owner instead: Melee writes
// lastAttackLanded on the fighter whose hitbox connected, projectile or not,
// so a shot landing moves its owner's record on that very frame.
//
// Wanted together, because either alone is weak: the item near the victim, and
// the owner's record flipping on the frame the damage lands. Of the eleven
// broken hits still wrong over the 700 held-out games, two are exactly this --
// a Falco laser 7.1 units from a Marth mid-throw as Falco's record flips to
// neutral special, and Bowser's fire 12.9 units from a thrown Sheik as his
// does the same -- and in both the item beside the victim carries the very
// attack instance the game stamps on the damage.
const ITEM_OWNER_RADIUS = 20;
function resolveViaItemOwnerSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const victimNow = now?.players[victimIndex]?.post;
  const victimBefore = prev?.players[victimIndex]?.post;
  if (!victimNow || !victimBefore) return null;
  const damage = hitDamage(victimNow, victimBefore);
  if (!(damage > 0)) return null;
  const owners = new Set();
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    const other = now.players[otherIdx]?.post;
    const was = prev.players[otherIdx]?.post;
    // Their record has to have moved on this frame, and it has to be theirs:
    // a fighter taking damage is not evidence of one landing it.
    if (!other || !was || other.lastAttackLanded === was.lastAttackLanded || hitDamage(other, was) > 0) continue;
    let most = 0;
    for (const item of now.items ?? []) {
      if (item.owner !== otherIdx || !playerIndices.includes(item.owner)) continue;
      if (Math.hypot(item.positionX - victimNow.positionX, item.positionY - victimNow.positionY) > ITEM_OWNER_RADIUS) continue;
      most = Math.max(most, ITEM_MAX_DAMAGE[item.typeId] ?? 0);
    }
    // No ceiling for an item kind with no recorded damage: with nothing to
    // check against, the two signatures above are all there is.
    if (most > 0 && (damage <= most * MOVE_DAMAGE_CEILING + 0.01 || transferExplains(damage, 0, most * HELD_DAMAGE_SCALE * MOVE_DAMAGE_CEILING + 0.01, holdTransfer(now, prev, victimIndex, playerIndices, characterByIndex, otherIdx)))) owners.add(otherIdx);
  }
  if (owners.size !== 1) return null;
  const [owner] = owners;
  // Where another fighter's own hitbox landed beside the victim on the frame, the item's was one of two, and the game
  // credits the larger knockback (ftColl_8007A06C, ft/ftcoll.c at 79b13a3), which this rule cannot read: the two-hit
  // rules, which do, are asked first, as resolveViaItemSignature asks them -- keyed here to the other fighter rather than
  // to the victim's freeze, since one hit of 2.50 and two of 1 both freeze 3. That fighter froze afresh unhurt
  // (connectedThisFrame) and their lastAttackLanded turned, as x208C does beside a landing (ftColl_800763C0,
  // ft/ft_0763.c), within their move's reach of the victim. 20261019T192129 f5593: a Fox down-throwing a Jigglypuff,
  // his shot on frame 23 landing on her (his record 0 -> 56), and her teammate Fox's down aerial on its frame 5 (15 ->
  // 17, freezing him 3 afresh, 12.96 units off): 2 and 3, each halved -- the item path halves on a held or thrown
  // fighter whoever's the item is (ftColl_80077C60) -- 2.50, freezing her 3; the shot has no knockback (PlFx.dat's
  // laser state 1: growth 0, base 0, not weight-set; scripts/read-reflection-data.mjs), the record names the aerial's
  // Fox, and this rule gave the thrower. Where neither two-hit rule names anybody the owner stands, as
  // resolveViaItemSignature's does. This is not the rule measured and rejected beside 20261008T114756 f11344
  // (5ba7bb4), that a Fox shot never takes the credit: nothing here says the shot loses; the split's knockback
  // comparison decides. On a thrown victim the split answers only by split-thrown's reading (resolveViaTwoSourceSplit),
  // and on a held one never from here: asked without a holder, it turns a held victim away. The two-hit launch, asked
  // first, has no such gate -- of the 4 frames below where the other fighter showed, it answered one, f3312, which
  // resolveViaItemSignature's own deferral answers earlier in the chain -- so that this changed nothing without
  // split-thrown is a measurement, not a consequence of the code. Measured in scratch by the residue investigation of
  // 28 Oct 2026 (.cache/debug/wf-f5593-cost-walk.mjs over copies of this file with and without the change and
  // split-thrown, .cache/debug/wf-f5593-cost-ra-*.mjs: every damage frame of both scored sets, of the older replays
  // 0-600 and of the 8 older replays this rule answers on asked of it directly, masked, and every hit of each replay
  // where the other fighter showed re-asked in harness order), not by the harness: the other fighter showed on 4
  // frames of the scored sets and none of the older replays scanned, three of them answered by an earlier rule
  // (20260624T192409 f3312, 20260722T104001 f4637, 20261009T161631 f53); with split-thrown on f5593 alone changed, to
  // the record's answer by the two-source split, and without it nothing changed; about 3,346 older replays were not
  // scanned. Measured with the other readings of the residue investigation of 28 Oct 2026, all on together
  // (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
  // under each alone and five pairs (.cache/debug/attr-rx28/join.txt): f5593 fixed, the second set's broken hit, P3
  // item-owner -> P2 two-source-split, given by this and split-thrown together and by neither alone, and no other
  // changed answer came from either; nothing anywhere turned wrong or open. SDS_NO_ITEM_OWNER_DEFER=1 turns it off.
  if (process.env.SDS_NO_ITEM_OWNER_DEFER !== "1") {
    const another = playerIndices.some((j) => {
      if (j === victimIndex || j === owner || connectedThisFrame(frames, frameNumber, j) !== true) return false;
      const a = now.players[j].post;
      const b = prev.players[j].post;
      if (a.lastAttackLanded === b.lastAttackLanded) return false;
      const info = infoFor(characterByIndex?.get(j));
      const reach = Math.max(MOVE_HIT_FRAME_RADIUS, info ? (getMoveReach(info.name, a.actionStateId) ?? 0) : 0, info ? (getMoveReach(info.name, b.actionStateId) ?? 0) : 0);
      return Math.hypot(a.positionX - victimNow.positionX, a.positionY - victimNow.positionY) <= reach;
    });
    if (another) {
      const twoHit =
        resolveViaTwoHitLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex) ??
        resolveViaTwoSourceSplit(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
      if (twoHit) return twoHit;
    }
  }
  return { index: owner, method: "item-owner" };
}

// A turnip's own damage, exactly. A thrown turnip deals its face's damage plus 3 times its speed, less
// 0.4, at least 1 (it_8026B1D4, it/it_26B1.c at 79b13a3; the faces' damage and the two constants read
// off the disc, src/data/turnip-faces.json), and nothing stales it, a thrown item's move id being 1. The
// face is the replay's (Item Update byte 0x27, turnipFace). Its speed is the one it hits at: for one in
// flight, the velocity recorded the frame before with one fall step on (0.051 a frame, to at most 1.8:
// its physics runs before its collision), or as recorded; for one held and thrown point-blank, whose
// flight is never recorded, one of the six speeds a turnip is thrown at. Measured over every scoreable
// replay (scripts/probe-turnip-damage.mjs): of 506 thrown turnips' hits, 503 come out at one of the two,
// to float precision, and 18 of 20 dropped ones; every one held and thrown point-blank implies one of
// the six speeds. Exact, it needs no tight radius -- the signature rule's 20 units refused four thrown
// turnips that hit high, at 20.1 to 21.6 (OUTSTANDING.md 2d).
//
// Measured as SDS_EXPERIMENTS=turnip-exact (11 Oct 2026; .cache/full-tx, .cache/precision-*-tx.txt), every
// answer compared: labelled 197,448 / 25, 52 open -> 197,453 / 25, 47 open, five open hits answered -- the
// four turnips that hit high and a Jigglypuff's turnip thrown point-blank (20260629T213429 f5558) -- and
// three on the replays before 3.16; 450 right answers the signature rule had given moved here, each to the
// same player, and nothing anywhere turned wrong or open. SDS_NO_TURNIP_EXACT=1 turns it off.
const TURNIP_ITEM = 99;
const TURNIP_EXACT_RADIUS = 30;
const TURNIP_FACE_DAMAGE = turnipFaces.faces.map((face) => face.damage);
function turnipExactOn() {
  return process.env.SDS_NO_TURNIP_EXACT !== "1";
}
function turnipDamage(face, speed) {
  return Math.max(1, Math.fround(Math.fround(TURNIP_FACE_DAMAGE[face] + Math.fround(speed * Math.fround(turnipFaces.thrownSpeedMul))) + Math.fround(turnipFaces.thrownAdd)));
}
// The speed a held item leaves the hand at, read off the disc (src/data/item-throw.json, scripts/read-item-throw.mjs):
// the thrower's throw motion's speed (PlCo.dat's item-throw table, ftCo_80095D5C) times their item_throw_velocity
// multiplier times the item's own throw_speed_mul (it_80273748, it/it_2725.c at 79b13a3) -- the motion the thrower shows
// the frame before, or on the frame -- or null where neither is a throw. The turnip's measured throw speeds
// (turnip-faces.json, 11 Oct 2026: 1.56, 2.184, 1.98, 1.86, 1.404 and 2.04) are five of the table's speeds times Peach's 1
// and the turnip's 0.6, and the sixth 2.6 x 0.9 x 0.6, a thrower whose multiplier is 0.9; and over every Peach, Link and
// Young Link game in both scored sets (.cache/debug/pointblank.mjs, 24 Oct 2026) it gives exactly what landed on 191
// turnips, 71 bombs and two Mr. Saturns thrown from a hand on the frame they hit -- one a turnip halved on a held fighter --
// and misses one, a Young Link's bomb thrown from an aerial smash up. Measured (SDS_EXPERIMENTS=throw-speed, .cache/full-ts
// against .cache/full-bfd, both scored sets, every answer compared): 20220426T184555 f7791 fixed (a Mr. Saturn thrown
// point-blank, below), an open hit answered over the older replays and one over the second set, and 32 right answers moved
// to the turnip, thrown-item and exact-damage readings, the same player each, three of them over the scoreable replays;
// nothing anywhere turned wrong or open. SDS_NO_THROW_SPEED=1 turns it off, and the Saturn with it.
function throwSpeedOf(frames, frameNumber, ownerIdx, characterByIndex, typeId) {
  if (process.env.SDS_NO_THROW_SPEED === "1") return null;
  const item = itemThrowData.items[typeId];
  const name = infoFor(characterByIndex?.get(ownerIdx))?.name;
  // The file keys the climbers as Popo, as throw-release.json does (THROW_RELEASE_NAMES). Measured
  // (SDS_EXPERIMENTS=ic-item-throw, .cache/full-obic2 against .cache/full-bhicd, both scored sets): no answer changed --
  // a climbers' Popo throwing an item from the hand onto a fighter on the same frame is not in the collection -- made the
  // default as the read the data asks for. SDS_NO_IC_ITEM_THROW=1 turns it off.
  const fighter = name ? itemThrowData.fighters[process.env.SDS_NO_IC_ITEM_THROW !== "1" ? (THROW_RELEASE_NAMES[name] ?? name) : name] : null;
  if (!item || !fighter) return null;
  for (const t of [frameNumber - 1, frameNumber]) {
    const motion = itemThrowData.motions[frames?.[t]?.players[ownerIdx]?.post?.actionStateId];
    if (motion) return Math.fround(Math.fround(motion.speed * fighter.itemThrow) * item.throwSpeedMul);
  }
  return null;
}
// What a turnip seen on the frame before can deal: its face's damage at either reading of its speed -- the velocity
// then with one fall step on, to at most its fall's top, or as recorded -- or, thrown or pulled, at a throw's speeds:
// its thrower's (throwSpeedOf) where that is read, else the speeds measured.
function turnipDamagesOf(was, throwSpeed = null) {
  const speeds =
    was.state === 0 || was.state === 4
      ? throwSpeed != null
        ? [throwSpeed]
        : turnipFaces.throwSpeeds
      : [Math.hypot(was.velocityX, Math.max(Math.fround(was.velocityY - turnipFaces.fallSpeed), -turnipFaces.fallSpeedMax)), Math.hypot(was.velocityX, was.velocityY)];
  return speeds.map((speed) => turnipDamage(was.turnipFace, Math.fround(speed)));
}
// A turnip that kept its state across the hit but whose velocity turned -- bounced off the victim without the
// state change the decomp's hit callback makes elsewhere. Measured before it was built
// (scripts/probe-turnip-bounce.mjs, every scoreable replay, 16 Oct 2026, on the final copy's items): of 302 turnips
// beside a fresh hit that kept their state, the exact damage fits one, the record's, a dropped turnip whose
// velocity turned (20260714T205036 f1755, 3.13), and none that is not the record's. The damage is still asked to
// fit exactly.
//
// Measured over the whole collection (SDS_EXPERIMENTS=turnip-bounce, 16 Oct 2026, .cache/full-tb against the
// default at 4f8b20d), every answer compared: labelled 197,472 / 22, 31 open -> 197,473 / 22, 30 open, f1755
// answered; 3000-5356 352,084 / 70 -> 352,089 / 69, four open hits answered and an error fixed (20220615T215145
// f9285), each a bouncing turnip's owner; replays 1-600, 600-1700, broken and flinchless unchanged; one right answer
// moved here, to the same player; nothing anywhere turned wrong or open. SDS_NO_TURNIP_BOUNCE=1 turns it off.
function turnipBounced(was, item) {
  if (process.env.SDS_NO_TURNIP_BOUNCE === "1" || (was.velocityX === 0 && was.velocityY === 0)) return false;
  return Math.sign(item.velocityX) !== Math.sign(was.velocityX) || Math.sign(item.velocityY) !== Math.sign(was.velocityY);
}
// A common item a Peach pulls and throws, or has knocked from her hand, read the turnip's way: its thrown state's hitbox,
// plus 3 times its speed, less 0.4, at least 1 (it_8026B1D4), its speed the velocity the frame before with one fall step
// on, to at most its fall's top, or as recorded; unstaled, a thrown item's move id being 1. Read off the disc
// (ItCo.usd, itPublicData's common_items by kind, scripts/read-item-scripts.mjs; its ItemAttr's fall, +0x10 and +0x14):
// the Beam Sword (12) plays description 1 in its state 3 (it_803F5800, it/kinds/itsword.c at 79b13a3), one hitbox of 5,
// and falls 0.08 a frame to at most 2. 20260626T183249 f4328: knocked from a Peach's hand by a Fox's aerial with no speed,
// it fell one step and took a Sheik for 5 + 3 x 0.08 - 0.4, 4.84, the record naming the Peach. Counted first
// (.cache/debug/common-items.mjs, every Peach game, 23 Oct 2026): 7 swords pulled in 849 games, and every hit beside one in
// state 3 that the record gives its owner fits -- 15.93, 12.28, 12.18, 10.60 (its fall at the top) and 4.84 -- and
// none that it does not. Measured over the whole collection (SDS_EXPERIMENTS=thrown-sword, .cache/full-tsw against
// .cache/full-spcd), every answer compared: f4328 answered, and over replays 3000-5356 two open hits answered
// (20220621T212950 f9350, f9558), and two right answers moved here from the contested signature, the same player
// each -- the collection's five; nothing anywhere turned wrong or open. SDS_NO_THROWN_SWORD=1 turns it off.
const THROWN_COMMON_ITEMS = { 12: { state: 3, damage: 5, fallSpeed: 0.08, fallSpeedMax: 2 } };
// And Mr. Saturn (7): its hitbox of 3 is in its state 5 alone (it/kinds/itdosei.c at 79b13a3), held in 4, its fall 0.074
// to at most 1.2 (ItCo.usd's ItemAttr, scripts/read-item-throw.mjs). 20220426T184555 f7791: a Peach threw a Saturn
// point-blank into a Sheik from an aerial smash throw down, 10.72 -- 3 + 3 x (3.3 x 1 x 0.82) - 0.4, its speed
// (throwSpeedOf) -- and move timing gave it to the Sheik's teammate. Measured with throwSpeedOf, above.
if (process.env.SDS_NO_THROW_SPEED !== "1") THROWN_COMMON_ITEMS[7] = { state: 5, held: 4, damage: 3, fallSpeed: 0.074, fallSpeedMax: 1.2 };
function thrownCommonDamage(entry, speed) {
  return Math.max(1, Math.fround(Math.fround(entry.damage + Math.fround(speed * Math.fround(turnipFaces.thrownSpeedMul))) + Math.fround(turnipFaces.thrownAdd)));
}
function resolveViaTurnip(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (!turnipExactOn()) return null;
  const now = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const victimNow = now?.players[victimIndex]?.post;
  const victimBefore = prev?.players[victimIndex]?.post;
  if (!victimNow || !victimBefore || !freshHitlag(victimNow, victimBefore)) return null;
  const damage = hitDamage(victimNow, victimBefore);
  if (!(damage > 0)) return null;
  const held = inRange(victimBefore.actionStateId, HELD_RANGE) || inRange(victimNow.actionStateId, HELD_RANGE) || THROWN_STATES.includes(victimBefore.actionStateId);
  const after = new Map((now.items ?? []).map((item) => [item.spawnId, item]));
  const owners = new Set();
  const thrown = new Set(); // owners found by a common item's thrown hitbox, not a turnip's
  for (const was of prev.items ?? []) {
    const common = process.env.SDS_NO_THROWN_SWORD !== "1" ? THROWN_COMMON_ITEMS[was.typeId] : null;
    // Or thrown from the hand on this very frame, its speed its thrower's (throwSpeedOf).
    const pointBlank = common && common.held != null && was.state === common.held && after.get(was.spawnId)?.state === common.state;
    if (common && (was.state === common.state || pointBlank) && was.owner !== victimIndex && playerIndices.includes(was.owner)) {
      const item = after.get(was.spawnId);
      const d = Math.min(Math.hypot(was.positionX - victimBefore.positionX, was.positionY - victimBefore.positionY), item ? Math.hypot(item.positionX - victimNow.positionX, item.positionY - victimNow.positionY) : Infinity);
      if (d > TURNIP_EXACT_RADIUS) continue;
      const thrownSpeed = pointBlank ? throwSpeedOf(frames, frameNumber, was.owner, characterByIndex, was.typeId) : null;
      if (pointBlank && thrownSpeed == null) continue;
      const speeds = pointBlank ? [thrownSpeed] : [Math.hypot(was.velocityX, Math.max(Math.fround(was.velocityY - common.fallSpeed), -common.fallSpeedMax)), Math.hypot(was.velocityX, was.velocityY)];
      const scales = held ? [HELD_DAMAGE_SCALE, 1] : [1];
      if (speeds.some((speed) => scales.some((scale) => Math.abs(thrownCommonDamage(common, Math.fround(speed)) * scale - damage) <= EXACT_TURNIP_TOLERANCE))) {
        owners.add(was.owner);
        thrown.add(was.owner);
      }
      continue;
    }
    if (was.typeId !== TURNIP_ITEM || was.turnipFace == null || was.owner === victimIndex || !playerIndices.includes(was.owner)) continue;
    const item = after.get(was.spawnId);
    // A dropped turnip can bounce off its victim without changing state; its velocity turns instead
    // (turnipBounced).
    if (!item || (item.state === was.state && !turnipBounced(was, item))) continue;
    const d = Math.min(Math.hypot(was.positionX - victimBefore.positionX, was.positionY - victimBefore.positionY), Math.hypot(item.positionX - victimNow.positionX, item.positionY - victimNow.positionY));
    if (d > TURNIP_EXACT_RADIUS) continue;
    const scales = held ? [HELD_DAMAGE_SCALE, 1] : [1];
    const throwSpeed = was.state === 0 || was.state === 4 ? throwSpeedOf(frames, frameNumber, was.owner, characterByIndex, TURNIP_ITEM) : null;
    if (turnipDamagesOf(was, throwSpeed).some((dealt) => scales.some((scale) => Math.abs(dealt * scale - damage) <= EXACT_TURNIP_TOLERANCE))) owners.add(was.owner);
  }
  if (owners.size !== 1) return null;
  const [owner] = owners;
  return { index: owner, method: thrown.has(owner) ? "thrown-item" : "turnip" };
}
const EXACT_TURNIP_TOLERANCE = 0.006;

function resolveViaItemSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const victimNow = now?.players[victimIndex]?.post;
  const victimBefore = prev?.players[victimIndex]?.post;
  if (!victimNow || !victimBefore || !freshHitlag(victimNow, victimBefore)) return null;
  const damage = hitDamage(victimNow, victimBefore);
  if (!(damage > 0)) return null;
  const before = new Map((prev.items ?? []).map((item) => [item.spawnId, item]));
  const owners = new Map();
  for (const item of now.items ?? []) {
    const signatures = [...(ITEM_HIT_SIGNATURES[item.typeId] ?? []), ...(moreItemSignatures() ? (MORE_ITEM_SIGNATURES[item.typeId] ?? []) : [])];
    if (!signatures.length || item.owner === victimIndex || !playerIndices.includes(item.owner)) continue;
    const was = before.get(item.spawnId);
    const change = !was ? `new->${item.state}` : was.state === item.state ? `${item.state}` : `${was.state}->${item.state}`;
    const more = turnipSignaturesOn() && item.typeId === 99 && TURNIP_MORE_SIGNATURES.includes(change);
    const bombStill = process.env.SDS_NO_BOMB_EXPLOSION_FRAMES !== "1" && item.typeId === SAMUS_BOMB_ITEM && change === `${SAMUS_BOMB_EXPLODING}` && samusBombExplosionOut(frames, frameNumber, item);
    if (!signatures.includes(change) && !more && !bombStill) continue;
    const dNow = Math.hypot(item.positionX - victimNow.positionX, item.positionY - victimNow.positionY);
    const dBefore = was ? Math.hypot(was.positionX - victimBefore.positionX, was.positionY - victimBefore.positionY) : Infinity;
    if (Math.min(dNow, dBefore) > ITEM_SIGNATURE_RADIUS) continue;
    if (process.env.SDS_NO_VANISH_LANDED !== "1" && item.typeId === SHEIK_VANISH_ITEM && !was && vanishLandedOnNobody(frames, frameNumber, item, victimIndex, playerIndices)) continue;
    owners.set(item.owner, (owners.get(item.owner) ?? 0) + (ITEM_MAX_DAMAGE[item.typeId] ?? (moreItemSignatures() ? MORE_ITEM_CAPS[item.typeId] : undefined) ?? Infinity));
  }
  if (owners.size !== 1) return null;
  const [[owner, most]] = owners;
  if (damage > most * MOVE_DAMAGE_CEILING + 0.01 && !transferExplains(damage, 0, most * HELD_DAMAGE_SCALE * MOVE_DAMAGE_CEILING + 0.01, holdTransfer(now, prev, victimIndex, playerIndices, characterByIndex, owner))) return null;
  // Where the freeze shows two hits and another fighter's hitbox landed on the frame, the item's was one of two, and
  // the game credits the larger knockback (ftColl_8007A06C): the two-hit rules, which read that, are asked first. The
  // victim freezes for the largest single hit's whole damage (x183C_applied), so a freeze shorter than one hit of the
  // whole sum gives, at either reading of its whole number, is two hits -- an electric hit only lengthens a freeze, and
  // a crouch, which shortens it, is left alone. 20260624T192409 f3312: a Peach's turnip bounced off a Fox (state 2 ->
  // 1) as a Jigglypuff's back aerial landed on him, the Jigglypuff freezing 6 afresh and unhurt; the Fox took 18.06 and
  // froze 6, a largest hit of 9 to 11 where one hit of 18 freezes 9; the record names the Jigglypuff, and the two-hit
  // launch reads it. Where neither two-hit rule names anybody the item's owner stands, as the item can be the larger
  // knockback and those rules do not read an item as a source: standing down there instead turned a right answer open
  // (SDS_EXPERIMENTS=item-signature-two-hits, .cache/full-x3 against .cache/full-thr, 20 Oct 2026: 20221122T183012
  // f355, a Peach turnip and a Jigglypuff's forward aerial on a Fox, the record naming the Peach), where three errors
  // were fixed (f3312; 20220425T133159 f8032 and 20220615T234816 f1728, both scored against lastHitBy). The deferring
  // form measured (.cache/full-x5 against .cache/full-x3, with the release-projectile rule, each changed answer put to
  // its change): f355 back to the item's owner, right, the three fixes standing; nothing anywhere turned wrong or open.
  // SDS_NO_ITEM_SIGNATURE_TWO_HITS=1 turns it off.
  if (process.env.SDS_NO_ITEM_SIGNATURE_TWO_HITS !== "1" && !freezeCrouched(victimNow, victimBefore)) {
    const oneHit = [lowerWhole(damage), nearestWhole(damage)].map((D) => hitlagForWhole(D, false, false));
    const twoHits = oneHit.every((freeze) => victimNow.hitlagRemaining < freeze);
    const another = playerIndices.some((i) => i !== victimIndex && i !== owner && connectedThisFrame(frames, frameNumber, i) === true);
    if (twoHits && another) {
      const twoHit =
        resolveViaTwoHitLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex) ??
        resolveViaTwoSourceSplit(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
      if (twoHit) return twoHit;
    }
  }
  return { index: owner, method: "item-signature" };
}

// Throw lasers. Measured: 288 labelled hits right over the first 400 replays
// — 287 left open before, one wrong — and 173 over replays 401-600, nothing
// broken or lost. Without the check on the victim's freeze below it answered
// four more right across both slices, and gave the one wrong answer it
// describes.
//
// Fox and Falco shoot lasers at the player they've just thrown
// — during their up, back and down throws — dealing 2% each ("Fox (SSBM)/Up
// throw", rev 1700321; "Back throw", rev 1929062; "Falco (SSBM)/Up throw", rev
// 1562722; "Back throw", rev 2055945; "Falco (SSBM)/Down throw"). What this
// reads is the Blaster they fire them from: an item of its own, out beside the
// thrown player while they shoot (types 74 and 75 — It_Kind_Fox_Blaster and
// It_Kind_Falco_Blaster in the decomp's item kinds, ~~which sit 18 below the
// replays' ids~~ *which are the replays' own ids: it/forward.h at 79b13a3 numbers
// It_Kind_Fox_Blaster 74 (OUTSTANDING.md 2d)* — not the lasers, which are 54 and 55). The projectile rules
// miss these hits: the shots fly up or behind the thrower, not the way they
// face, and they rarely vanish on the victim.
// Over the first 400 replays, 345 labelled hits left unresolved were these,
// mostly 1.82% on the thrown player with the thrower still throwing
// (scripts/classify-unresolved-labelled.mjs). So a hit no bigger than the
// lasers out could deal goes to a thrower with lasers in reach of the player
// they threw. What they could deal is counted by the shots too, since 29 Oct 2026 (the residue investigation of
// 28 Oct 2026): a throw's shots are items of their own, landing each on its own (the cap at the rule's end).
const THROW_LASER_TYPES = [74, 75]; // Fox's and Falco's Blasters
const FALCO_THROW_LASER = 75; // Falco's Blaster
const THROW_LASER_RADIUS = 30;
const THROW_LASER_LOOKBACK = 60;
// A shot that lands on the frame it is fired never reaches the item list, and 2d's throw class carried three such,
// the Blaster -- recorded at the thrower's own position through a throw -- 30 to 32 units off, a "widening the reach
// would be tuning unless the shot's first-frame travel is read". Read now. A Fox's or Falco's back, up and down throw
// fires a shot whenever its script's command 24 sets throw_flags_b0 (ftCheckThrowB0, ftFox/ftfoxspecialn.c at
// 79b13a3), on frames read off the disc (src/data/throw-release.json's shotFrames): back throws 15, 18 and 21, up
// throws 18, 20 and 24, down throws 23, 25, 28 and 31. The shot is made at the thrower's hold joint with the Blaster's
// shot speed (x14_FOX_BLASTER_VEL; scripts/read-fighter-attributes.mjs: 7 a frame for Fox's, 5 for Falco's), and goes
// that far before its first frame's hitboxes are tested. So on a frame the throw fires, the Blaster's reach is that
// much further (throwFiresNow). And a shot already out is its thrower's after they are hit out of the throw.
// Measured over the whole collection (SDS_EXPERIMENTS=throw-shot-frames, .cache/full-tsf against .cache/full-x5d,
// 20 Oct 2026), every answer compared: over the scoreable replays five open hits answered -- the three at the edge
// (20260629T224433 f1340, 20260625T212233 f3623, a bystander caught by a Falco's up-throw shots twice, 20260718T141444
// f372 and f374) and the thrower hit out of the throw (20260720T160816 f7599) -- and ten right answers moved here,
// each to the same player; over the older replays six open hits answered and an error fixed, a Fox's up-throw shot
// that projectile proximity had given a Peach's turnip floating beside the victim (20221223T162330 f8192), and
// eighteen right answers moved here; nothing anywhere turned wrong or open. SDS_NO_THROW_SHOT_FRAMES=1 turns it off.
// Superseded in part (29 Oct 2026; the decomp at 79b13a3 and one shot, not counted): a shot is destroyed by its hit,
// and so never listed, only where the damage it dealt, truncated, is 1 or more (ftColl_80077C60 sets xC34_damageDealt
// to it; Item_8026A294 runs a laser's dmg_dealt, which destroys it, only on a nonzero one), so a throw's shot on its
// own thrown fighter, halved and staled under 1, stays listed (OUTSTANDING.md 2e, "A shot and another fighter's hit
// on a thrown fighter").
function throwShotFrames() {
  return process.env.SDS_NO_THROW_SHOT_FRAMES !== "1";
}
const THROW_SHOT_SPEED = { 74: 7, 75: 5 }; // by the Blaster's item kind: Fox's, Falco's
const THROW_SHOOTER = { 74: "Fox", 75: "Falco" };
const THROW_TIMER_LOOKBACK = 120; // longer than any shooting throw and its freezes
function throwFiresNow(frames, frameNumber, ownerIdx, characterName) {
  const was = frames[frameNumber - 1]?.players[ownerIdx]?.post;
  if (!was || !THROW_STATES.includes(was.actionStateId)) return false;
  const subaction = getSubactionIndex(characterName, was.actionStateId);
  const shots = subaction == null ? null : throwReleaseData.shotFrames?.[characterName]?.[subaction];
  if (!shots?.length) return false;
  let rate = null;
  for (let t = frameNumber - 1; t > frameNumber - OWN_HITLAG_LOOKBACK; t--) {
    const a = frames[t]?.players[ownerIdx]?.post;
    const b = frames[t - 1]?.players[ownerIdx]?.post;
    if (!a || !b || a.actionStateId !== was.actionStateId || b.actionStateId !== was.actionStateId) break;
    const step = a.actionStateCounter - b.actionStateCounter;
    if (step > 0) {
      rate = step;
      break;
    }
  }
  if (rate === null) return false;
  // The script's own timer, as ftAction_80073240 (ft/ftaction.c at 79b13a3) runs it. Every stop in a shooting throw's
  // script is a 2, "wait until frame N" (src/data/throw-release.json, shotTimers): the timer is set to N less the
  // animation frame on the update the stop before ran on (Command_02, lb/lbcommand.c), less the animation rate each
  // update after, and the commands run on the update it reaches 0 or under, in float32; a frozen thrower's script stands
  // still. So a throw at a whole rate fires on the update its counter reaches N, and one at a fraction where the float
  // residue says. Counted first (.cache/debug/throw-shot-timer.mjs, every Fox and Falco throw of both scored sets, 24 Oct
  // 2026, against a shot's first frame in the item list and a down throw's point-blank damage on its thrown fighter):
  // 26,259 of 26,301 shots fired where the timer has them, against 22,356 where the strict reading below does -- which
  // put every shot of a throw at a whole rate a frame late. The 42 are no shot the timer misplaced (the residue
  // investigation of 28 Oct 2026, .cache/debug/wf-timer-walk2.mjs and -walk3.mjs, every Fox and Falco back, up and down
  // throw of both sets, read raw): each is a throw at a rate that puts two shots on consecutive frames -- Fox's up throw
  // at 5/3 and 1.2500001, Falco's down throw at 5/3 -- one of which left no trace on its own frame, landing as it fired
  // or on its thrown fighter with a fresh freeze, so the count paired it with its neighbour; no observed shot frame of
  // any of those throws is off the timer's. 20261019T192129 f5593: a Fox's down-throw shot on frame 23,
  // fired as his counter reached 23.0, and his victim's teammate's down aerial on one frame. Measured
  // (SDS_EXPERIMENTS=shot-timer, beside split-thrown, .cache/full-shtx against .cache/full-ptxd, both scored sets and the
  // older replays, every answer compared, each changed answer re-run under each alone): 100 right answers moved, the same
  // player each -- to exact damage from the throw-laser rule, whose shots its firing branch now sees on the frames they
  // fire, and to the throw-laser rule from the signatures -- and nothing anywhere turned wrong or open.
  // SDS_NO_SHOT_TIMER=1 turns it off, and the strict reading below answers alone.
  if (process.env.SDS_NO_SHOT_TIMER !== "1") {
    const steps = throwReleaseData.shotTimers?.[characterName]?.[subaction];
    let entry = frameNumber - 1;
    while (entry > frameNumber - THROW_TIMER_LOOKBACK && frames[entry - 1]?.players[ownerIdx]?.post?.actionStateId === was.actionStateId) entry--;
    const whole = frames[entry - 1]?.players[ownerIdx]?.post?.actionStateId !== was.actionStateId;
    if (steps?.length > 1 && whole) {
      const counterAt = (f) => frames[f].players[ownerIdx].post.actionStateCounter;
      // The first frame of the state shows one update, from frame 0 at the animation rate.
      const step = Math.fround(counterAt(entry));
      if (step > 0) {
        // The entry runs the commands before any timer and sets the first, on frame 0, to its value either way.
        let at = 1;
        let timer = Math.fround(steps[1][1]);
        const update = (frameCount) => {
          timer = Math.fround(timer - step);
          let fired = false;
          while (at < steps.length && timer <= 0) {
            if (steps[at][2]) fired = true;
            at++;
            if (at < steps.length) timer = steps[at][0] === 2 ? Math.fround(steps[at][1] - frameCount) : Math.fround(timer + steps[at][1]);
          }
          return fired;
        };
        for (let f = entry; f < frameNumber; f++) if (f === entry || counterAt(f) !== counterAt(f - 1)) update(counterAt(f));
        if ((was.hitlagRemaining ?? 0) >= 2) return false;
        return update(Math.fround(was.actionStateCounter + step));
      }
    }
  }
  const counter = was.actionStateCounter + ((was.hitlagRemaining ?? 0) >= 2 ? 0 : rate);
  // Where the timer cannot be run -- a throw with no timers read, or one longer than THROW_TIMER_LOOKBACK -- the command
  // on frame f runs on the update that takes the counter from f or under to past f, read in float32 with no tolerance.
  // That was the reading before the timer (24 Oct 2026), right on the cases below and a frame late on every shot of a
  // throw at a whole rate (above). 20260713T142446 f4869: a Falco's up throw (shots on 18, 20 and 24) stood at 19.99999619 and fired its second
  // shot on the next frame, where the tolerance had it fire on that one; 20220530T181117 f37: a Fox's stood at exactly
  // 20.0, its second shot in no item list there and landing the frame after, on its firing frame. Measured
  // (SDS_EXPERIMENTS=shot-frame-strict, .cache/full-ftfs against .cache/full-bded, with exact damage's firing branch
  // asking it, each changed answer re-run under each change alone and both): 12 right answers moved by it alone, between
  // the throw-laser rule and the signatures, the same player each, three over the scoreable replays, and 79 by the two
  // together (exact damage's firing branch); nothing turned wrong or open. SDS_NO_SHOT_FRAME_STRICT=1 turns it off.
  if (process.env.SDS_NO_SHOT_FRAME_STRICT !== "1") return shots.some((f) => was.actionStateCounter <= f && counter > f);
  return shots.some((f) => was.actionStateCounter < f - 0.01 && counter >= f - 0.01);
}
function resolveViaThrowLaser(frames, frameNumber, victimIndex, playerIndices) {
  const now = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const victimNow = now?.players[victimIndex]?.post;
  const victimBefore = prev?.players[victimIndex]?.post;
  if (!victimNow || !victimBefore) return null;
  const damage = hitDamage(victimNow, victimBefore);
  if (!(damage > 0)) return null;
  // Each owner's throw lasers in reach of the victim, now or a frame ago.
  const lasers = new Map();
  const flinching = new Set(); // owners with one of Falco's among them
  const collect = (items, victimPost) => {
    for (const item of items ?? []) {
      if (!THROW_LASER_TYPES.includes(item.typeId) || item.owner === victimIndex || !playerIndices.includes(item.owner)) continue;
      const firing = throwShotFrames() && throwFiresNow(frames, frameNumber, item.owner, THROW_SHOOTER[item.typeId]);
      if (Math.hypot(item.positionX - victimPost.positionX, item.positionY - victimPost.positionY) > THROW_LASER_RADIUS + (firing ? THROW_SHOT_SPEED[item.typeId] : 0)) continue;
      if (!lasers.has(item.owner)) lasers.set(item.owner, new Set());
      lasers.get(item.owner).add(item.spawnId);
      if (item.typeId === FALCO_THROW_LASER) flinching.add(item.owner);
    }
  };
  collect(now.items, victimNow);
  collect(prev.items, victimBefore);
  // Fox's lasers don't make their victim flinch, and Falco's do: over the
  // first 400 replays about 99% of the hits of Fox's lasers left the victim
  // unfrozen (scripts/probe-item-hits.mjs). So a victim who froze with only
  // Fox's lasers about was caught by something else — a second Fox's attack
  // landed 2.67 on a Marth amid the thrower's lasers and froze him, and the
  // lasers took the credit.
  const victimFroze = freshHitlag(victimNow, victimBefore);
  const owners = [...lasers.keys()].filter((owner) => {
    if (victimFroze && !flinching.has(owner)) return false;
    // Still throwing: the lasers are fired during the throw.
    const ownerNow = now.players[owner]?.post;
    // Or hit out of the throw on this frame, the shot already out being theirs (throwFiresNow's comment).
    const ownerWas = prev.players[owner]?.post;
    const hitOutOfThrow = throwShotFrames() && !!ownerNow && !!ownerWas && THROW_STATES.includes(ownerWas.actionStateId) && hitDamage(ownerNow, ownerWas) > 0;
    if (!ownerNow || (!THROW_STATES.includes(ownerNow.actionStateId) && !hitOutOfThrow)) return false;
    // And the victim is the player they threw...
    for (let t = frameNumber - 1; t >= frameNumber - THROW_LASER_LOOKBACK; t--) {
      const victimThen = frames[t]?.players[victimIndex]?.post;
      const ownerThen = frames[t]?.players[owner]?.post;
      if (!victimThen || !ownerThen) return false;
      const pair = PAIRS[victimThen.actionStateId];
      // Thrown or held by somebody else within the look-back is not in their hands now: a bystander is whoever stands
      // in the spray, asked below of the victim as they are. 20220517T210159 f6619: a Fox up-throwing took his
      // teammate for 1.82, unfrozen, the teammate up-thrown by somebody else 56 frames before, and the look-back's find
      // of that throw turned the Fox down. Measured over the whole collection (SDS_EXPERIMENTS=throw-laser-bystander,
      // .cache/full-tlb against .cache/full-sfld, beside release-throw-shot, each changed answer put to its change), every
      // answer compared: f6619 fixed and an open hit answered (20220817T200537 f1824), both over replays 3000-5356, and
      // four right answers moved here, the same player each; nothing anywhere turned wrong or open.
      // SDS_NO_THROW_LASER_BYSTANDER=1 turns it off.
      if (pair) {
        if (pair.attackerStates.includes(ownerThen.actionStateId)) return true;
        if (process.env.SDS_NO_THROW_LASER_BYSTANDER === "1") return false;
        break;
      }
    }
    // ...or a bystander standing in the spray. The shots go where the throw
    // sends them, not where anybody is, and in doubles there is a fourth
    // player on the stage for them to catch. Over the 700 held-out games this
    // is 9 of the 62 flinchless hits still unanswered, every one a Fox
    // mid-throw with the victim 2.8 to 16.4 units away and never thrown by
    // anybody, and every one for 1.82 -- the figure this rule's own comment
    // already gives as what these lasers deal, ~~two shots of a staled 0.91 on
    // one frame~~. *Superseded (29 Oct 2026, by the disc's figure): one shot's 2 at the throw's 0.91 -- a throw's shot
    // is the laser's state 1, two hitboxes of 2 (OUTSTANDING.md 2e, "A throw's shots are electric, and wide") -- and
    // two shots on one frame deal 3.64 (20230102T171523 f1166, the cap below).*
    //
    // It is the same evidence as the thrown-player case and one condition
    // short of it, so it carries the same guards: the Blaster within 30 units,
    // the owner still in the throw, the damage no more than the lasers out
    // could deal, and -- through victimFroze above -- no freeze unless the
    // lasers are Falco's, which are the ones that flinch. What it may not do
    // is claim somebody in another player's hands, whose damage has an owner
    // by definition.
    return !inRange(victimNow.actionStateId, HELD_RANGE) && !THROWN_STATES.includes(victimNow.actionStateId);
  });
  if (owners.length !== 1) return null;
  // The cap counted Blasters, one gun to a thrower -- most's first figure below, kept as its floor -- where a throw's
  // shots are items of their own, each landing on its own, its damage added to the frame's (ftColl_80077C60,
  // ft/ftcoll.c at 79b13a3: x1838_percentTemp += scaled_dmg, an item's hit on a fighter); and at some rates the
  // script's timer fires two on consecutive frames -- a Fox's up throw at 5/3 and 1.2500001, a Falco's down throw at
  // 5/3 (throwFiresNow's comment) -- so a shot out since the frame before and one fired on the frame can land on one
  // fighter together. A throw's shot is the laser's state 1, whose two hitboxes are 2, electric, for Fox and Falco
  // alike (PlFx.dat and PlFc.dat article 0, read off the disc by scripts/read-reflection-data.mjs; inLaserBeam), not
  // the Blaster shot's 3 (state 0). So the cap is the owner's shots that can land on the frame -- those out on the
  // frame before within THROW_LASER_RADIUS of the victim, and one where the throw fires now -- at a shot's 2, or the
  // Blasters' allowance where that is more, the shot fired now counted only under throwShotFrames, as the rule's other
  // firing reads are. 20230102T171523 f1166: a Peach in flight (state 91) and unfrozen took 3.64, two shots of 1.82,
  // her lastHitBy turning 2 to 3, the up-throwing Fox -- his frame-18 shot listed on 1165 14.6 units off her and gone
  // on 1166, and his frame-20 shot fired on 1166, his counter at exactly 20.0 at 5/3 -- and one Blaster's
  // 3 x 1.15 + 0.01, 3.46, turned it down, no later rule answering. Counted at the Blaster's 3 a shot, as the residue
  // investigation first had it, the cap let this rule take 20221211T220332 f10940 from the thrown rule: a Peach's 7.82,
  // freezing 5, a thrown Fox's body (6) and one Falco shot (1.82), past the 6.91 three shots at 2 allow. Counted first
  // in scratch by the residue investigation of 28 Oct 2026, not by the harness. At the Blaster's 3 a shot:
  // .cache/debug/wf-timer-ra.mjs over the 21 candidates of wf-timer-cands2.mjs; wf-timer-cost-ra.mjs on every frame of
  // the replays its pre-filter flagged where a fighter's percent rose by more than 3.4 (wf-timer-cost-a2.mjs), and on
  // the 3,949 scored hits of the 21 replays where that cap changed the rule's output; and wf-timer-ref-ra.mjs over 525
  // candidates from every Fox and Falco replay of both sets, thrown victims among them -- each f1166 open to right and
  // 14 right answers moved here, the same player each, f10940 among them; nothing turned wrong. At 2 a shot flat,
  // without MOVE_DAMAGE_CEILING, wf-timer-ref-ra.mjs over the same 525: f1166 open to right, 13 of the 14 moved and
  // f10940 left with the thrown rule, and of the 27 caps it logged none puts a damage between that cap and this one.
  // At 2 x 1.15, as built, its port (every damage frame, 11,521, of 59 replays -- the 21 and the near-miss throws' --
  // asked on and off): f1166 open to right; 13 right answers moved here, the same player each, 12 from the landed
  // signature (resolveViaLandedSignature) and one from the thrown rule (20260805T202223 f6066); f10940 left with the
  // thrown rule; nothing turned wrong or open. Measured with the other readings of the residue investigation of
  // 28 Oct 2026, all on together (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays),
  // every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): f1166 open to right, over replays
  // 600-1700; 13 right answers moved here, the same player each -- 9 from signature-contested and 3 from signature,
  // one from the thrown rule (f6066) -- 7 over the scoreable replays, 3 over replays 600-1700 and 3 over 3000-5356,
  // none in the second set; f10940 left with the thrown rule in both arms; nothing anywhere turned wrong or open.
  // SDS_NO_THROW_SHOT_CAP=1 turns it off.
  let most = lasers.get(owners[0]).size * ITEM_MAX_DAMAGE[74] * MOVE_DAMAGE_CEILING;
  if (process.env.SDS_NO_THROW_SHOT_CAP !== "1") most = Math.max(most, throwShotCap(frames, frameNumber, owners[0], victimBefore));
  if (damage > most + 0.01) return null;
  return { index: owners[0], method: "throw-laser" };
}
// The cap above, by the shots: the owner's shots out on the frame before within THROW_LASER_RADIUS of where the fighter
// was then, and one where the throw fires on the frame, at a shot's 2 x MOVE_DAMAGE_CEILING -- the shot kinds those of
// the owner's Blasters listed on the frame or the one before. Its own function so that shotByOwnThrower, under
// thrown-body-shots, counts it as this rule does.
const THROW_SHOT_OF = { 74: FOX_LASER_ITEM, 75: FALCO_LASER_ITEM }; // by the Blaster's item kind: the shot it fires
function throwShotCap(frames, frameNumber, owner, fighterBefore) {
  const prev = frames[frameNumber - 1];
  const now = frames[frameNumber];
  const kinds = new Set([...(prev?.items ?? []), ...(now?.items ?? [])].filter((it) => it.owner === owner && THROW_LASER_TYPES.includes(it.typeId)).map((it) => it.typeId));
  const out = (prev?.items ?? []).filter((it) => it.owner === owner && [...kinds].some((b) => THROW_SHOT_OF[b] === it.typeId) && Math.hypot(it.positionX - fighterBefore.positionX, it.positionY - fighterBefore.positionY) <= THROW_LASER_RADIUS).length;
  const firing = throwShotFrames() && [...kinds].some((b) => throwFiresNow(frames, frameNumber, owner, THROW_SHOOTER[b])) ? 1 : 0;
  return (out + firing) * 2 * MOVE_DAMAGE_CEILING;
}

// Melee hitbox reach varies a lot by move (a sourspot jab barely extends
// past the character model; a disjointed sword swing or a big aerial can
// reach well beyond it) — kept generous since the real safeguard against a
// false match here is the exact hit-frame timing check, not proximity. This
// is the reach every move gets; moves seen to connect from farther away have
// their own in getMoveReach (src/data/move-reach.json).
const MOVE_HIT_FRAME_RADIUS = 30;

/**
 * General multi-hit-move version of disambiguateByPummelHitFrame: for
 * whatever move each nearby other player's current action state
 * corresponds to (see getMoveHitFrameWindows), check whether their
 * actionStateCounter modulo that move's own totalFrames lands on one of
 * that move's *real* hit-frame windows right now. Real per-character
 * animation data, not a guess — confirmed against real replay data (e.g.
 * Jigglypuff's dair, whose hitFrames include a window at exactly frame
 * 11-12, matching a real unresolved hit at counter=11).
 */
function isOnHitFrame(characterName, post) {
  const windows = getMoveHitFrameWindows(characterName, post.actionStateId);
  return windows.some(({ totalFrames, start, end }) => {
    const loopFrame = post.actionStateCounter % totalFrames;
    return loopFrame >= start && loopFrame <= end;
  });
}

// How many frames the visible damage tick can trail the attacker's actual
// hit-frame window by. Confirmed real lags run 0-4 frames (a dair whose
// window closed as the attacker landed; an up-smash whose window ended
// four frames before the victim's percent moved) — the delay scales with
// hitlag, so a stronger hit shows up later.
// Swept over the 700 held-out games, labelled and flinchless wrong answers
// summed, once the runs were cheap enough to sweep anything:
//   2 -> 58    3 -> 59    4 -> 57    5 -> 59    6 -> 59    8 -> 60
// Broken hits do not move at any depth. Four was already the best of these and
// stays; the shallower values buy labelled hits and lose more flinchless ones,
// the deeper values lose both.
const MOVE_TIMING_LOOKBACK = 4;

// Staling only ever reduces a hit's damage, so allow barely any room above a
// move's book value — and below it, exactly as much as staling can take.
// Melee's stale-move queue holds a player's last nine moves: ft_80089118
// (src/melee/ft/ft_0881.c) walks nine entries of the table and, for each one
// holding the move, takes that slot's value off its damage — it never adds
// any, so Melee has no freshness bonus. The values are fighter data the game
// loads (Fighter_804D6548) rather than code, and the replays show them
// falling a percent a slot: a 3% pummel lands for 2.73, 2.49 and 2.28, 9%, 8%
// and 7% off, and for 1.95, 35% off after five
// (scripts/probe-pummel-bystanders.mjs). Nine slots take 45% at the very
// most, so no hit lands below 55% of its move's book value. The one exception
// in play: a hit on a held player from anyone but the one holding them is
// scaled down again, by a common-data factor (ftcoll.c: damage *=
// p_ftCommonData->x128) that the replays show is half. The replays
// show it for a player being thrown as well, and for one grabbed on the very
// frame the hit lands: a Sheik forward aerial dealt a thrown Marth 6.50, half
// its 13, while the same swing dealt Donkey Kong, who wasn't held, the full
// 13; a Captain Falcon back aerial dealt a Jigglypuff being pulled into
// Luigi's grab 4.00, half of 8. (A phantom hit deals half as well, but lands
// only as the victim's freeze runs out — see resolveViaPhantomHit.)
//
// The floor used to be a quarter of the book value, room enough to credit
// moves with hits they couldn't have dealt. Measured at 55%: over the first
// 400 replays 15 labelled hits went right and 25 wrong answers were left
// open, none broken. The 10 right answers lost had all been right by chance,
// credited to the right player through a move whose own hitboxes couldn't
// have dealt the damage: phantom hits (now resolveViaPhantomHit's), landing
// hitboxes the frame data has no entry for, a Peach turnip, a Falco laser, a
// magnifying-glass tick and a throw's release. Over replays 401-600, 9 right
// and 13 wrong answers left open; the 2 right answers lost were both phantom
// hits.
// The ceiling has never been justified here, and the floor now can be exactly.
//
// ft_80089118 subtracts one slot value per matching entry from 1.0, and the nine slot
// values are 0.09 down to 0.01 -- read off the disc at ftLoadCommonData's pData[3],
// where fighter.c puts Fighter_804D6548 (scripts/read-ftcommondata.mjs). Nine matching
// entries is the most the loop counts, so the smallest factor there is is
// 1 - (0.09 + 0.08 + ... + 0.01) = 1 - 0.45 = 0.55 exactly. The floor is not slop; it is
// the arithmetic minimum, and the measurement that set it at 55% was recovering a
// constant rather than fitting one.
//
// The CEILING is a different matter, and measuring it turned up an unknown rather than
// removing one. Nothing above 1.0 comes from staling, so the expectation was that it could
// come down to little more than float rounding. Measured over the whole collection:
//
//   ceiling 1.15   197268 right, 87 wrong, 209 open   <- kept
//   ceiling 1.01   197256 right, 86 wrong, 222 open
//
// Tightening it costs TWELVE right answers to remove one wrong one. So something really
// does put observed damage more than 1% above the largest nominal hitbox damage of the
// move that dealt it, on at least a dozen hits, and what that is has not been
// identified. The 1.15 stays, and it is now a named gap rather than an unexamined
// constant. SDS_MOVE_DAMAGE_CEILING sweeps it for whoever takes it up.
//
// Those totals are a net. Move timing withdraws 452 answers at 1.01 and later rules take
// most of them back, so on the order of 450 hits sit between 1.01 and 1.15 times the
// largest nominal damage of a move move timing weighed (OUTSTANDING.md 2e).
//
// One premise of the expectation was wrong, and it is recorded here because this comment
// used to carry it: that "a charged smash's scaling is already inside range.max". It is
// not. getMoveDamageRange takes the min and max of the move's hitbox damages, and its only
// charge term, chargedCeiling, covers Marth's and Roy's Shield Breaker; smash charge is
// modelled only by resolveViaExactDamage's SMASH_CHARGE_BOUND. So charge was never ruled
// out as what this ceiling absorbs. Three of the 1.01 arm's new errors have the true
// attacker in an up smash.
//
// The sixteen labelled hits the ceiling decides are explained (OUTSTANDING.md 2e), and by
// three things Melee does rather than a multiplier: a holder hit while holding passes
// their slot-1 grab or throw hitbox (2, 3 or 6) onto the fighter they hold
// (ftCo_800DE854), two sources land on one frame, and a smash is charged. Over the whole
// scoreable range the same three are 504 of the 520 labelled hits in the band this
// ceiling decides, 450 of them charged smashes (scripts/probe-ceiling-population.mjs).
//
// Smash charge is now modelled (chargedMax, below), and so is the holder transfer
// (holdTransfer). With charge modelled and not yet the transfer, over the whole collection:
//
//   ceiling 1.15   197271 right, 86 wrong, 207 open
//   ceiling 1.05   197269 right, 81 wrong, 214 open
//
// 1.05 there removed nine errors, and in return broke four right answers and left nine
// open -- the holder-transfer hits of the sixteen (Shines on thrown fighters, down aerials
// through grabbers) and two-source frames. This comment called the nine errors "wrong
// guesses fitting inside the slop"; looked at, eight are two sources on one frame and the
// ninth a holder transfer (OUTSTANDING.md 2e). With the transfer modelled too:
//
//   ceiling 1.15   197307 right, 81 wrong, 176 open   <- kept
//   ceiling 1.05   197313 right, 75 wrong, 176 open
//
// Every hit 1.05 still changes is a two-source frame -- twelve, more of them won than lost
// -- or a single source whose rival's move cannot deal the damage on its own -- four. On a
// two-source frame it refuses whichever move falls short of the sum, and that says nothing
// about which hit the game credits (the largest knockback, ftColl_8007A06C), so lowering it
// lowers the error count without explaining anything; it is left at 1.15 for the user to
// decide. The way down on understanding is to hold a move to the freeze's damage -- the
// largest hit of the frame, x183C_applied -- rather than the frame's sum, x1838_percentTemp
// (both kept by ftColl_80076640).
const MOVE_DAMAGE_CEILING = Number(process.env.SDS_MOVE_DAMAGE_CEILING ?? 1.15);

// A smash's damage rises with its charge, and a range read from the disc's hitboxes is the
// uncharged figure. ftCo_800DEEB8 (ft_0DF0.c) multiplies a released smash's damage by
// (multiplier - 1) * (frames charged / chargeFrames) + 1, with the multiplier and frames
// read off the disc (getSmashCharge: x1.3671875 over 60 frames on every smash). Charging
// sets the animation rate to 0, so the frames charged are the longest run of frames on
// which the attacker's animation counter held still outside hitlag -- hitlag stops it too
// -- less one. Measured over every scoreable replay: of 1,285 smash hits whose counter
// held, 3 exceed the charge this allows, and of 17,469 whose counter never did, 0.3% exceed
// the uncharged figure (scripts/probe-ceiling-population.mjs, OUTSTANDING.md 2e).
const SMASH_CHARGE_LOOKBACK = 240;
function smashChargeMultiplier(frames, t, group, playerIdx, characterName, state) {
  const charge = getSmashCharge(characterName, state);
  if (!charge) return 1;
  const post = (f) => frames[f]?.[group]?.[playerIdx]?.post;
  let prev = post(t);
  if (!prev || prev.actionStateId !== state) return 1;
  let longest = 1;
  let run = 1;
  for (let f = t - 1; f > t - SMASH_CHARGE_LOOKBACK; f--) {
    const p = post(f);
    if (!p || p.actionStateId !== state) break;
    const still = p.actionStateCounter === prev.actionStateCounter && !(p.hitlagRemaining > 0) && !(prev.hitlagRemaining > 0);
    run = still ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = p;
  }
  const charged = Math.min(longest - 1, charge.chargeFrames);
  return 1 + (charge.multiplier - 1) * (charged / charge.chargeFrames);
}
// Measured before it became the default, over the whole collection against the same code
// without it:
//
//   labelled hits   197268 right, 87 wrong, 209 open  ->  197271, 86, 207
//   broken and flinchless unchanged
//
// Hit by hit: one error fixed, none broken, two open hits answered, and all three are
// charged smashes -- the fixed one a launch-redirect error on a Donkey Kong forward smash of
// 27.55, 21 x 1.312, which OUTSTANDING.md had put down to "two or three hits". Over replays
// 1700-1999 alone it changed no attribution at all and moved 23 right answers from freeze,
// which holds nothing but a pummel to a damage range, to move timing. SDS_NO_SMASH_CHARGE=1
// turns it off.
function chargedMax(range, frames, t, group, playerIdx, characterName, state) {
  if (process.env.SDS_NO_SMASH_CHARGE === "1") return range.max;
  return range.max * smashChargeMultiplier(frames, t, group, playerIdx, characterName, state);
}
const STALE_DAMAGE_FLOOR = 0.55;
const HELD_DAMAGE_SCALE = 0.5;

/** The least damage a move whose weakest hitbox deals range.min could have done on this hit. */
function minimumDamage(range, heldByAnother) {
  // A hair under, for float rounding in the recorded percent.
  return range.min * STALE_DAMAGE_FLOOR * (heldByAnother ? HELD_DAMAGE_SCALE : 1) - 0.01;
}

// The holder transfer. When a held or thrown fighter and their holder are both hit with
// knockback on one frame, and the hit on the holder launches the holder, ftCo_8008EC90
// (ftCo_Damage.c) calls ftCo_800DE854 (ftCo_Thrown.c): the holder's slot-1 throw hitbox
// lands on the held fighter as well, its damage on top of theirs and credited to the
// holder (getHoldTransfer, in src/framedata.mjs, has what each holder carries there). Two
// conditions, both read in the decomp:
//
//   - the holder is launched: not inlineB0, which lets a hit under their armour through
//     without releasing anybody;
//   - the held fighter's damage on the frame, x1838_percentTemp, is under
//     ftCommonData->x3C0 -- 6, read off the disc (scripts/read-ftcommondata.mjs) -- which
//     is inlineB1. A held fighter hit for 6 or more is knocked loose by that hit and
//     nothing is added. (Under 6 with the holder unhurt, they stay held and the holder
//     freezes with them -- section 2b's shared freeze, the other side of the same test.)
//     inlineB1 also lets
//     the transfer through at any damage when the held fighter's winning hit was their
//     holder's own (x221C_b0, set in ftColl_8007A06C), which is why no candidate is
//     offered their own holding as a transfer here: a holder's hits are weighed by the
//     pummel's and the throws' own rules.
//
// A hit only reaches both through the link between the two, and that link is exactly the
// one ftColl_800765F0 halves a hit on a held fighter by: held, and hit by anybody but their
// holder. So wherever the transfer happened, what the candidate dealt was halved, and the
// transfer's branch halves the top of a move's range as well as the bottom. The direct
// branch halves only the bottom, as it always has, not knowing that the link held.
//
// It is added and never subtracted: a move that explains the whole damage still does,
// even where the transfer must have happened. A false from a check like this is read as
// "did not hit", so the exact model is not used to narrow one (CLAUDE.md, the error-list
// trap).
//
// Measured before it became the default, over the whole collection against the same code
// without it (.cache/full-ht-115 against .cache/full-charge):
//
//   labelled hits   197271 right, 86 wrong, 207 open  ->  197307, 81, 176
//   broken and flinchless unchanged
//
// Hit by hit: five errors fixed and 31 open hits answered, and nothing broken -- no new
// error, no new open hit, nothing answered differently. All 36 were checked on their
// frames: the victim held or thrown the frame before, a holder in the matching state hurt
// and launched on this one, and the victim's share under 6 -- in most of them exactly half
// what the holder took from the same move. With it off, replays 1700-1999 come out
// identical to the code before it, hit for hit and method for method. On replays 1-600,
// scored against lastHitBy: 92171 right, 39 wrong, 114 open -> 92192, 35, 97, four errors
// fixed and none new, all four the transfer. SDS_NO_HOLD_TRANSFER=1 turns it off.
const HOLD_TRANSFER_BELOW = 6;
// The states the link is live in: a fighter pulled in, held or pummelled (CapturePulledHi
// through CaptureDamageLw) with their holder in Catch through CatchAttack; a thrown one,
// with their thrower in the matching throw. From CaptureCut on they have been let go.
const HELD_LINKED = [0xdf, 0xe4];
// Catch and CatchDash: a grab's box out, nobody yet held.
const GRAB_OUT_STATES = [0xd4, 0xd6];
const HOLDING_LINKED = [0xd4, 0xd9];

/**
 * The damage the holder transfer could have added to the victim's on this frame, if
 * anybody but the candidate held them and was launched -- { min, max } -- or null.
 */
function holdTransfer(frame, prevFrame, victimIndex, playerIndices, characterByIndex, candidateIdx) {
  if (process.env.SDS_NO_HOLD_TRANSFER === "1") return null;
  const victimWas = prevFrame?.players[victimIndex]?.post;
  if (!victimWas || !frame) return null;
  const held = inRange(victimWas.actionStateId, HELD_LINKED);
  const thrownBy = THROW_STATES[THROWN_STATES.indexOf(victimWas.actionStateId)];
  if (!held && thrownBy === undefined) return null;
  let min = Infinity;
  let max = 0;
  for (const holderIdx of playerIndices) {
    if (holderIdx === victimIndex || holderIdx === candidateIdx) continue;
    const was = prevFrame.players[holderIdx]?.post;
    const now = frame.players[holderIdx]?.post;
    // Launched: hurt on this frame, and in a damage animation for it.
    if (!was || !now || !(hitDamage(now, was) > 0) || !inRange(now.actionStateId, DAMAGE_RANGE)) continue;
    if (held ? !inRange(was.actionStateId, HOLDING_LINKED) : was.actionStateId !== thrownBy) continue;
    const info = infoFor(characterByIndex?.get(holderIdx));
    const transfer = info ? getHoldTransfer(info.name, was.actionStateId) : null;
    if (!transfer) continue;
    for (const damage of transfer.damages) {
      min = Math.min(min, damage * (transfer.stales ? STALE_DAMAGE_FLOOR : 1));
      max = Math.max(max, damage);
    }
  }
  return max > 0 ? { min, max } : null;
}

/**
 * The game's own word that a fighter is holding somebody, by grab or command grab: the
 * post-frame's third flag byte, 0x04, which is the decomp's holder flag x221B_b5
 * (src/replayFlags.mjs). False where the replay does not carry the flags.
 */
const holdingSomebody = (post) => post?.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0;

// Command grabs, by the game's own "holding" bit.
//
// A command grab's damage lands without a freeze, the way a throw's release does: a Falcon
// or Ganondorf dive's catch and release, Kirby's inhale, Yoshi's egg, Bowser's klaw, Donkey
// Kong's carry. So on a captured fighter, move timing hands the damage to any bystander
// whose move fits the number -- the residue ledger had 13 errors that way
// (scripts/census-residue.mjs) -- and the dive branch below asks it first. The replay says
// who is holding whom: the post-frame's third flag byte, 0x04, "is holding another character
// due to grab/command grab" (src/replayFlags.mjs, post.stateFlags). When the victim is in a
// command grab's capture state (ftCommon/forward.h, 271-292 and 301-304) on the frame or the
// one before, and did not freeze -- no other hitbox landed on them -- the damage is their
// captor's, and the captor is the fighter the game marks as holding somebody: the nearest
// one, where a second grab is going on elsewhere.
//
// Measured before it was built (scripts/probe-command-grabs.mjs), over every scoreable
// replay's 665 hits of that shape the record names an attacker for: the bit names one
// holder on 650, every one the record's attacker; two on 15, the nearer the record's
// attacker on all 15; nobody on none.
//
// Then over the whole collection (.cache/full-cg against .cache/full-glass): labelled
// 197,327 / 70, 152 open -> 197,348 / 58, 143 open, broken and flinchless unchanged; it
// answers 665 hits, every one right, twelve of them move timing's errors and nine open,
// and changes no other answer. On replays 1-600, scored against lastHitBy, it changes two
// answers of 137 on a command-grabbed victim, both to right: a Marth and a Fox held in a
// Captain Falcon's dive when somebody hit the Falcon -- let go with the catch's 6, no
// freeze, and lastHitBy naming the Falcon. SDS_NO_COMMAND_GRAB=1 turns it off.
const COMMAND_GRABBED = [
  [271, 292],
  [301, 304],
];
// The command grabs' captures that hold a fighter as a grab does -- Yoshi's (276), Koopa's on the ground and in the air
// (278-280, 283-285), Kirby's (288-289), Mewtwo's (301-302); ftCommon/forward.h at 79b13a3 -- whose captured fighter
// takes a hit halved like a held one: ftColl_800765F0 halves any hit on a fighter who has a holder (victim_gobj) by
// somebody else. A Captain Falcon's (CAPTURE_CAPTAIN) was already read so. 20260730T162421 f2762: a Luigi in a Kirby's
// inhale took a Bowser's down aerial, 3 at 0.91 halved, 1.36 -- unhalved it needs 0.45, under any staling -- and move
// timing, weighing it whole, found nobody. Measured (SDS_EXPERIMENTS=command-capture-halved, .cache/full-tcc against
// .cache/full-tdc, 23 Oct 2026), every answer compared: labelled 197,514 / 4, 7 open -> 197,515 / 4, 6 open, f2762
// answered by exact damage; replays 3000-5356 an open hit answered (20220606T182656 f3825); two right answers moved,
// the same player each; nothing anywhere turned wrong or open. SDS_NO_COMMAND_CAPTURE_HALVED=1 turns it off.
const COMMAND_CAPTURED = [
  [276, 276],
  [278, 280],
  [283, 285],
  [288, 289],
  [301, 302],
];
function commandCaptured(state) {
  return process.env.SDS_NO_COMMAND_CAPTURE_HALVED !== "1" && COMMAND_CAPTURED.some((range) => inRange(state, range));
}
function resolveViaCommandGrabHolder(frames, frameNumber, victimIndex, playerIndices) {
  if (process.env.SDS_NO_COMMAND_GRAB === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas || !(hitDamage(vNow, vWas) > 0.001)) return null;
  if (!COMMAND_GRABBED.some((range) => inRange(vWas.actionStateId, range) || inRange(vNow.actionStateId, range))) return null;
  if (freshHitlag(vNow, vWas)) return null;
  const holders = playerIndices.filter((j) => j !== victimIndex && (holdingSomebody(frame.players[j]?.post) || holdingSomebody(prev.players[j]?.post)));
  if (!holders.length) return null;
  const distance = (j) => {
    const p = prev.players[j]?.post ?? frame.players[j]?.post;
    return p ? Math.hypot(p.positionX - vWas.positionX, p.positionY - vWas.positionY) : Infinity;
  };
  const captor = holders.reduce((a, b) => (distance(a) <= distance(b) ? a : b));
  return { index: captor, method: "command-grab" };
}

// Transfer frames: who the game credits when the fighter holding the victim is launched.
//
// The holder transfer (holdTransfer, above) is not a hit. ftCo_800DE854 puts the holder's
// slot-1 damage straight onto the held fighter (Fighter_UnkTakeDamage_8006CC30), outside the
// frame's hit list, so it neither freezes them nor moves their record; it replaces their
// knockback, angle and element with the slot-1 hitbox's; and it books the damage to the holder
// through ftColl_8007891C, which writes the holder's x208C -- the replay's lastAttackLanded --
// with the move they are in. So on such a frame the victim's launch is the holder's hitbox,
// the holder looks to have landed their grab or throw, and the damage is a hit plus the
// holder's figure: everything the launch, signature, exact-damage and release rules read
// says "the holder", and the residue ledger's holder class was those rules saying it
// (scripts/census-residue.mjs). The credit is the hit's -- the one that landed on the victim.
//
// Two hits can be that one, and the damage tells them apart:
//
//   - The striker's. Holder and held are in each other's hands, so whatever launched the
//     holder usually caught the victim too: the same hitbox, so the same damage at the same
//     staling, halved on the victim (ftColl_800765F0) -- and the transfer is the rest, a
//     grab's exact slot-1 figure or a throw's 3 staled; or there is no transfer, the half
//     being 6 or more. When the victim's damage is exactly that, the striker is whoever
//     the holder's own damage is credited to: asked of the resolver, which reads the
//     holder's own record where it is good, as it is on every frame measured below.
//   - The holder's own pummel, landing as they are launched. Unhalved, and with the
//     transfer added whatever its size -- ftColl_8007A06C's x221C_b0, the holder's own hit
//     winning, lets it through (holdTransfer's notes) -- so a staled pummel plus the grab's
//     exact figure.
//
// Measured before it was built (scripts/probe-transfer-frames.mjs, every scoreable replay,
// blinded and masked as the harness masks): 766 hits on a held or thrown fighter on the
// frame their holder -- in the linked state and holding by the game's bit -- was launched.
// The 420 where the victim did not freeze are all credited to the holder, the release; of
// the 346 where they were hit, 335 to whoever the record names for the holder, 10 to the
// holder, one to somebody else. On those 346 the striker reading holds on 297 and names the
// record's attacker on all 297; the pummel reading on 5 more, all 5 the holder's. The chain
// had 14 of the 346 wrong and 4 open; these two readings put 11 of the 14 and 2 of the 4
// right and change nothing else.
//
// Built first without the probe's "was hit" test, it took 18 releases over the whole
// collection and 5 over replays 1-600 (.cache/full-tf): a release of 3 or 6, the victim
// unfrozen, beside a holder hit for about twice what was left, passes for the same hitbox.
// With the test, over the whole collection (.cache/full-tf2 against .cache/full-cg):
// labelled 197,348 / 58, 143 open -> 197,361 / 47, 141 open, broken and flinchless
// unchanged; 301 answered, all right -- the eleven and the two, and 288 that other rules
// had right already -- and no other answer changed. Replays 1-600, scored against
// lastHitBy: 92,203 / 28, 84 open -> 92,208 / 25, 82 open, 158 answered, all right; of the
// 9,357 hits on a held or thrown fighter there, five answers changed, all five to right,
// four of them the holder's own pummel. Every changed hit was checked on its frames.
// SDS_NO_TRANSFER_FRAME=1 turns it off.
// A fighter Kirby spits out flies as a star, and the star is a hitbox: ftCo_ThrownKirby.c
// (doldecomp/melee at 800752f) gives the spat fighter's own x914[0] their
// co_attrs.kirby_b_star_damage, read off the disc into src/data/kirby-star-damage.json (Luigi 17,
// Jigglypuff 10). The hit is Kirby's; the star freezes carrying it and the Kirby, whose hitbox it is
// not, does not -- which is why the freeze rule handed such a hit to the star (OUTSTANDING.md 2e,
// "Damage the hitbox tables do not carry"). So: a victim frozen fresh, a fighter within reach in
// ThrownKirbyStar or ThrownCopyStar (290-291) on the frame or the one before, frozen fresh too, the
// damage exactly their star damage -- credited to the Kirby who spat them, the one Kirby in the
// game besides, or the one in a spit state (369-370, 380-381) within half a second.
//
// The population (scripts/probe-kirby-star.mjs, every scoreable replay): two labelled hits with a
// star beside the victim, both the star's damage exactly, the star frozen, the record naming the
// Kirby -- one open and one answered wrongly, by the freeze, before it.
//
// Measured as SDS_EXPERIMENTS=kirby-star (10 Oct 2026, at 2c23904), every answer compared
// (.cache/full-ks, .cache/answers-ks, .cache/precision-*-ks.txt): labelled 197,429 / 31, 65 open ->
// 197,431 / 30, 64 open, those two and nothing else; replays 1-600 and the older replays unchanged,
// every answer the same. SDS_NO_KIRBY_STAR=1 turns it off.
const KIRBY_STAR_STATES = [290, 291];
const KIRBY_SPIT_STATES = [369, 370, 380, 381];
const KIRBY_STAR_REACH = 40;
function resolveViaKirbyStar(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas || !freshHitlag(vNow, vWas)) return null;
  const damage = hitDamage(vNow, vWas);
  if (!(damage > 0.001)) return null;
  const starOf = (name) => kirbyStarData.damage[name] ?? kirbyStarData.damage[kirbyStarData.aliases?.[name]] ?? null;
  const stars = playerIndices.filter((j) => {
    if (j === victimIndex) return false;
    const s = frame.players[j]?.post;
    const sw = prev.players[j]?.post;
    if (!s || !sw || !freshHitlag(s, sw)) return false;
    if (!KIRBY_STAR_STATES.includes(s.actionStateId) && !KIRBY_STAR_STATES.includes(sw.actionStateId)) return false;
    if (Math.hypot(s.positionX - vNow.positionX, s.positionY - vNow.positionY) > KIRBY_STAR_REACH) return false;
    const star = starOf(infoFor(characterByIndex.get(j))?.name);
    return star != null && Math.abs(damage - star) < EXACT_DAMAGE_TOLERANCE;
  });
  if (stars.length !== 1) return null;
  const kirbys = playerIndices.filter((i) => i !== victimIndex && i !== stars[0] && infoFor(characterByIndex.get(i))?.name === "Kirby");
  if (kirbys.length === 1) return { index: kirbys[0], method: "kirby-star" };
  const spitting = kirbys.filter((i) => {
    for (let t = frameNumber; t > frameNumber - 30; t--) if (KIRBY_SPIT_STATES.includes(frames[t]?.players[i]?.post?.actionStateId)) return true;
    return false;
  });
  return spitting.length === 1 ? { index: spitting[0], method: "kirby-star" } : null;
}

function resolveViaTransferFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_TRANSFER_FRAME === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas) return null;
  const damage = hitDamage(vNow, vWas);
  if (!(damage > 0.001)) return null;
  const held = inRange(vWas.actionStateId, HELD_LINKED);
  const thrownBy = THROW_STATES[THROWN_STATES.indexOf(vWas.actionStateId)];
  // A dive's capture read as a hold (diveCaptureTransfer, below); where it reads nothing, the frame is read as before.
  if (diveCaptureHold() && !held && thrownBy === undefined && vWas.actionStateId === CAPTURE_CAPTAIN) {
    const dive = diveCaptureTransfer(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
    if (dive !== undefined) return dive;
  }
  // The transfer on the frame the grab connects (scripts/probe-grab-frame-transfer.mjs): the
  // victim not yet held the frame before, the holder's grab out (Catch or CatchDash), the holder
  // launched and their lastAttackLanded moved to 1 on the frame as ftColl_8007891C books the
  // transfer, and the victim frozen fresh -- hit, not just let go with the grab's figure. The
  // population, every scoreable replay: 29 hits fit half the holder's damage and the grab's slot-1,
  // 28 credited by the record to the holder's striker and one to the holder -- a release, the victim
  // not frozen. Six were open, all with the holder in Catch; the rest were answered right already.
  //
  // Measured as SDS_EXPERIMENTS=grab-frame-transfer (10 Oct 2026; .cache/full-gft,
  // .cache/precision-*-gft.txt), every answer compared: labelled 197,431 / 30, 64 open -> 197,437 /
  // 30, 58 open, the six answered and nine right answers moving here from move timing and exact
  // damage; replays 1-600 92,236 / 18 -> 92,240 / 18; the older replays 523,081 / 130 -> 523,094 /
  // 129. No answer anywhere turns wrong. SDS_NO_GRAB_FRAME_TRANSFER=1 turns it off.
  const grabFrame = !held && thrownBy === undefined && process.env.SDS_NO_GRAB_FRAME_TRANSFER !== "1" && freshHitlag(vNow, vWas);
  if (!held && thrownBy === undefined && !grabFrame) return null;
  const holders = playerIndices.filter((j) => {
    if (j === victimIndex) return false;
    const was = prev.players[j]?.post;
    const now = frame.players[j]?.post;
    if (!was || !now || !(hitDamage(now, was) > 0) || !inRange(now.actionStateId, DAMAGE_RANGE)) return false;
    if (grabFrame) return GRAB_OUT_STATES.includes(was.actionStateId) && now.lastAttackLanded === 1 && Math.hypot(now.positionX - vNow.positionX, now.positionY - vNow.positionY) <= MOVE_HIT_FRAME_RADIUS;
    if (held ? !inRange(was.actionStateId, HOLDING_LINKED) : was.actionStateId !== thrownBy) return false;
    // Holding somebody, by the game's own bit, where the replay carries it: a fighter in a
    // grab state can be grabbing at nobody.
    return was.stateFlags == null || holdingSomebody(was);
  });
  if (holders.length !== 1) return null;
  const holder = holders[0];
  const holderWas = prev.players[holder].post;
  const info = infoFor(characterByIndex?.get(holder));
  const transfer = info ? getHoldTransfer(info.name, holderWas.actionStateId) : null;
  if (!transfer) return null;
  if (thrownBy !== undefined) {
    // A throw lets go in its thrower's animation update (ftCo_800DD724, ftCo_Throw.c at 79b13a3, which clears the
    // thrower's victim_gobj), and every fighter's animation runs before any hitbox is checked (fighter.c's procs at
    // 79b13a3: Fighter_procAnim at priority 1 -- the script through ftAnim_8006EBA4, then the state's anim_cb --
    // Fighter_procAttackColl at 13, Fighter_procCollResolve at 14). So on the frame it lets go nobody holds the thrown
    // fighter by the time a hit lands: nothing is transferred. 20220718T152454 f7476: a Jigglypuff forward-thrown by a
    // Marth took his release, 4.00, on the frame it let go, as a Fox's grab caught the Marth for 2.00 -- read here as
    // half the Marth's 2.00 and the throw's 3, and given to the Fox. Measured with the readings below (OUTSTANDING.md 2e,
    // "A throw's own hitbox, and its release, on the frame its thrower is hit"): f7476 fixed, and one right answer moved
    // to move timing, the same player. SDS_NO_TRANSFER_AFTER_RELEASE=1 turns it off.
    if (throwLetGo(frames, frameNumber, holder, info.name) === true) {
      const animation = process.env.SDS_NO_RELEASE_AND_HIT !== "1" ? throwerAnimation(frames, frameNumber, holder) : null;
      const read = animation ? releaseAndHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holder, info, animation) : undefined;
      if (read !== undefined) return read;
      if (process.env.SDS_NO_TRANSFER_AFTER_RELEASE !== "1") return null;
    }
    const animation = process.env.SDS_NO_THROW_OWN_HIT !== "1" ? throwerAnimation(frames, frameNumber, holder) : null;
    const own = animation ? ownHitOnLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holder, info, transfer, animation) : undefined;
    if (own !== undefined) return own;
  } else if (held && holderWas.actionStateId === PUMMEL_STATE && process.env.SDS_NO_PUMMEL_OWN_HIT !== "1") {
    // A pummel is a holder's own hitbox as a throw's is, and the transfer the grab's figure, unstaled. 20220621T204937
    // f3600: a Fox's pummel, 3 on its frame 4, landed on the Sheik he held as a Jigglypuff's forward aerial hit him for
    // 12.00 -- 3, the aerial's 6 and the grab's 2, 11.00 freezing 5, the pummel's knockback (42) beating the aerial's
    // (37), so the transfer went on at 9 -- and move timing gave it to the Jigglypuff. Measured (SDS_EXPERIMENTS=pummel-
    // own-hit, .cache/full-tpo against .cache/full-tkd, 23 Oct 2026), every answer compared: replays 3000-5356 352,222 /
    // 17 -> 352,225 / 16, f3600 fixed and 20220607T192438 f6200 and 20220719T195236 f7107 answered; 40 right answers
    // moved here, the same player each, 21 of them the transfer rule's own pummel; labelled and the other replays
    // unchanged, and nothing anywhere turned wrong or open. SDS_NO_PUMMEL_OWN_HIT=1 turns it off.
    const animation = throwerAnimation(frames, frameNumber, holder);
    const own = animation ? ownHitOnLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holder, info, transfer, animation) : undefined;
    if (own !== undefined) return own;
  }
  // Hit on the frame: frozen fresh, or -- held, whose transfer is a grab's exact figure --
  // dealt more than the transfer. Not hit, they were let go by ftCo_800DCFD4, with the holder's
  // figure and credit both, which the release rules answer; and a release of a 3 or a 6 beside
  // a holder hit for about twice what is left can pass for the same hitbox below.
  const hurt = hitDamage(frame.players[holder].post, holderWas);
  const half = hurt * HELD_DAMAGE_SCALE;
  // Or frozen for it under a freeze the countdown hides (victimFroze): already frozen, and hit for one below what they
  // had left. Read where one hitbox's whole damage gives the holder's freeze and its half the victim's, electric or not
  // alike, the transfer outside the freeze. 20220517T201735 f1863: a Sheik forward-thrown by a Fox, frozen 4 by the
  // throw's own 4 the frame before, took 5.00 freezing 3 as her partner's up tilt hit the frozen Fox for 4.00 -- the
  // tilt's 2 and the transfer's 3 -- and the throw rule, reading no fresh freeze, gave it to the Fox. Measured with the
  // throw readings (SDS_EXPERIMENTS=transfer-hidden-freeze, .cache/full-trh against .cache/full-toh, 23 Oct 2026):
  // f1863 fixed, and it changed no other answer. SDS_NO_TRANSFER_HIDDEN_FREEZE=1 turns it off.
  const whole = (x) => (x > 0 ? Math.trunc(x) || 1 : 0);
  const hiddenHalf =
    process.env.SDS_NO_TRANSFER_HIDDEN_FREEZE !== "1" &&
    (vWas.hitlagRemaining ?? 0) > 0 &&
    vNow.hitlagRemaining === vWas.hitlagRemaining - 1 &&
    [false, true].some((electric) => hitlagForWhole(whole(hurt), electric, false) === frame.players[holder].post.hitlagRemaining && hitlagForWhole(whole(half), electric, false) === vNow.hitlagRemaining);
  const hit = freshHitlag(vNow, vWas) || hiddenHalf || (held && !transfer.stales && damage > Math.max(...transfer.damages) + EXACT_DAMAGE_TOLERANCE);
  if (!hit) return null;
  const fits = (rest) =>
    transfer.damages.some((d) => (transfer.stales ? rest > d * STALE_DAMAGE_FLOOR - EXACT_DAMAGE_TOLERANCE && rest < d + EXACT_DAMAGE_TOLERANCE : Math.abs(rest - d) < EXACT_DAMAGE_TOLERANCE));
  const rest = damage - half;
  const sameHitbox = half >= HOLD_TRANSFER_BELOW - EXACT_DAMAGE_TOLERANCE ? Math.abs(rest) < EXACT_DAMAGE_TOLERANCE : fits(rest);
  if (sameHitbox) {
    const struck = resolveAttacker(frame, holder, playerIndices, characterByIndex, frames, frameNumber);
    return struck?.index != null && struck.index !== victimIndex && struck.index !== holder ? { index: struck.index, method: "transfer" } : null;
  }
  if (held && holderWas.actionStateId === PUMMEL_STATE) {
    const pummel = getPummelDamageRange(info.name);
    // And the victim's freeze is the pummel's: the transfer is put on outside the frame's hit list and adds nothing to
    // the freeze (above), so a holder's own pummel freezes its victim for the pummel alone -- its whole number read
    // both ways, as a staled hit lands a hair under the percent's figure. 20230112T024436 f5477: a Jigglypuff held by a
    // pummelling Sheik took 9.00 and froze 6 as a Pikachu's up smash hit the Sheik for 19.00 -- the up smash's 18 halved
    // on a held fighter, freezing 6, and no transfer, as a hit of 6 or more by anybody else launches the held fighter
    // alone (ftCo_8008EC90) -- and this read 9.00 as the grab's 6 and a pummel of 3, which freezes 4. Counted
    // (.cache/debug/own-pummel.mjs, every replay, 22 Oct 2026): of the hits this reading answers, the freeze is the
    // pummel's on 21, each the holder's by the record, and not on 2, each another fighter's -- f5477 and 20220419T185030
    // f10379 (8.10, freezing 4: not 2.10's 3). Measured (SDS_EXPERIMENTS=pummel-freeze, .cache/full-lbp against
    // .cache/full-cap, beside the cape, the overrule and Young Link's bomb, each changed answer put to its change, 22 Oct
    // 2026): those two fixed, f5477 to the Pikachu by exact damage and f10379 to the Jigglypuff by move timing, and nothing
    // else changed. SDS_NO_PUMMEL_FREEZE=1 turns it off.
    const pummelFroze = (rest) => process.env.SDS_NO_PUMMEL_FREEZE === "1" || [Math.trunc(rest + 0.01), Math.trunc(rest - 0.01)].some((w) => hitlagForWhole(Math.max(w, 0), false, false) === vNow.hitlagRemaining);
    const ownPummel = pummel && transfer.damages.some((d) => damage - d > pummel.min * STALE_DAMAGE_FLOOR - EXACT_DAMAGE_TOLERANCE && damage - d < pummel.max + EXACT_DAMAGE_TOLERANCE && pummelFroze(damage - d));
    if (ownPummel) return { index: holder, method: "transfer" };
  }
  // Or the striker's hit on the victim another hitbox of its move than the one on the holder (strikerShareFits, below),
  // beside the transfer exactly: a throw's slot-1 at the thrower's factors, as ownHitOnLaunch writes it, a grab's its
  // figure.
  if (strikerHitboxes() && freshHitlag(vNow, vWas)) {
    const struck = resolveAttacker(frame, holder, playerIndices, characterByIndex, frames, frameNumber);
    const striker = struck?.index != null && struck.index !== victimIndex && struck.index !== holder ? struck.index : null;
    const exact = transferFigures(frames, frameNumber, playerIndices, characterByIndex, holder, info.name, holderWas.actionStateId, transfer);
    const alone = striker != null && !thirdLanded(frames, frameNumber, victimIndex, playerIndices, holder, striker);
    const strikes = alone ? strikerHits(frames, frameNumber, playerIndices, characterByIndex, striker, 0, HELD_DAMAGE_SCALE, sideForBoxes(vNow, vWas), true) : [];
    if (strikerShareFits(strikes, damage, vNow, (rest) => exact.some((t) => Math.abs(rest - t) < EXACT_DAMAGE_TOLERANCE))) return { index: striker, method: "transfer" };
  }
  return null;
}

// The transfer a holder's state hands its victim, exactly: a throw's slot-1 staled at the thrower's factor as it stands
// and before the throw's own push (ownHitOnLaunch's factors), a grab's or a pummel's figure as it is.
function transferFigures(frames, frameNumber, playerIndices, characterByIndex, holder, name, state, transfer) {
  if (!transfer.stales) return transfer.damages;
  const move = moveIdOf(name, state);
  if (move == null) return [];
  const factors = [
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, move),
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, move, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
  ].filter((f) => f != null);
  return transfer.damages.flatMap((d) => factors.map((f) => Math.fround(d * f)));
}

// Whether a fighter other than the holder (or diver) and the striker landed something on the frame -- frozen afresh
// unhurt, or their lastAttackLanded turned (CLAUDE.md's notes on it) -- whose hit on the victim, halved to the same
// figure, would freeze them alike: then the share is not the striker's alone to read. Players and followers both; the
// victim's own follower, and the striker's, are not asked.
function thirdLanded(frames, frameNumber, victimIndex, playerIndices, holder, striker) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const others = [
    ...playerIndices.filter((j) => j !== victimIndex && j !== holder && j !== striker).map((j) => [j, "players"]),
    ...playerIndices.filter((j) => j !== victimIndex && j !== striker).map((j) => [j, "followers"]),
  ];
  return others.some(([j, group]) => {
    const now = frame[group]?.[j]?.post;
    const was = prev[group]?.[j]?.post;
    if (!now || !was) return false;
    return (freshHitlag(now, was) && !(hitDamage(now, was) > 0.001)) || now.lastAttackLanded !== was.lastAttackLanded;
  });
}

// The striker's share on a transfer frame as any hitbox of its move out on the frame, halved (strikerHits, at
// HELD_DAMAGE_SCALE, those out alone: where the move has windows and none is out, no hitbox), not only half what the
// holder took: holder and held stand apart, and one move's two hitboxes can catch one each. The transfer is the rest,
// exactly (`fits`: the grab's figure, or a throw's slot-1 at the thrower's factors, transferFigures), the share under 6 so
// that the transfer happens at all (ftCommonData x3C0, ownHitOnLaunch's notes), and the victim's freeze that hit's whole
// damage -- the transfer outside the freeze, times 1.5 where the hitbox is electric. The credit is the striker's, as the
// transfer books none (resolveViaTransferFrame's notes). 20220407T000243 f7853: a Jigglypuff's grab caught a Peach on
// the frame a Fox's down aerial hit the Jigglypuff for 1.52 -- its 2 at 0.76 -- and the Peach took 7.14, freezing 3:
// the aerial's 3 at 0.76 halved, 1.14, and the grab's 6, where half the Jigglypuff's damage leaves 6.38. Fox's down
// aerial makes a 3 and a 2 together, windows 5-6 through 23-24 (PlFx.dat subaction 72, src/data/framedata-disc.json),
// both hitting on the ground and in the air, so which landed where is the fighters' places. 20220627T211812 f5547: the
// same shape, a Peach's grab, 7.365 = 3 x 0.91 halved + 6. Read by the residue investigation of 30 Oct 2026 (group D's
// M1, .cache/debug/opD-walk.mjs C, over 1,715 games of D:/Slippi/doubles, walk index 0 and 3 mod 6): of 23 grab-frame
// transfers, the half-the-holder reading held on 17, the striker lastHitBy's on all 17; this one alone on 3, the
// striker lastHitBy's on all 3, each right already by move timing; neither on 3. That scan asked only the grab's frame
// and a freeze electric either way; this asks every transfer frame -- held, thrown and the grab's -- once the readings
// above have stood aside, at the hitbox's own element. Re-asked of this port in scratch, every answer row blinded as
// each harness blinds it (.cache/debug/buildD-scan.mjs, 30 Oct 2026): over the same 1,715 games 39 right answers moved
// here from move timing, the same player each, thrown and held victims among them; over every Captain Falcon or
// Ganondorf game (1,550) 25, and over the second set (295 games) 9; nothing turned wrong or open; and in a game asked
// for another reading, 20230101T225746 f1639, a thrown Jigglypuff, moved here from the contested signature. That port
// read a throw's transfer as a range (anything from its slot-1 at STALE_DAMAGE_FLOOR to the slot-1 whole), every hitbox
// where none was out, and a third fighter's landing not at all: nothing ties the victim's share to the striker beyond
// the figure and the freeze, and another fighter's hit halving to the same figure freezes the victim alike. The review of
// 30 Oct 2026 listed the 67 rows the port moved and found no third fighter frozen afresh unhurt on any; so the reading is
// refused where one is, or where one's lastAttackLanded turned (thirdLanded). Re-asked with the exact transfer, the boxes
// out alone and the refusal (.cache/debug/buildDrev-scan.mjs, 30 Oct 2026, the same three populations): the same 39, 25
// and 9 rows moved, to the same answers, and nothing else; in its own game f1639 still moves, its transfer a throw's
// slot-1 at the thrower's factor exactly. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1
// readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each
// switch alone, .cache/debug/attr-b1/join.txt): 2 open hits answered (20220407T000243 f7853, 20220627T211812 f5547) and
// 128 right answers moved to the transfer, the same player; nothing turned wrong or open. On by default;
// SDS_NO_STRIKER_HITBOXES=1 turns it off.
function strikerHitboxes() {
  return process.env.SDS_NO_STRIKER_HITBOXES !== "1";
}
function strikerShareFits(strikes, damage, victimNow, fits) {
  const whole = (x) => (x > 0 ? Math.trunc(x) || 1 : 0);
  return strikes.some(
    (s) =>
      s.landed < HOLD_TRANSFER_BELOW &&
      fits(damage - s.landed) &&
      (s.box ? [s.box.element === "electric"] : [false, true]).some((electric) => hitlagForWhole(whole(s.landed), electric, false) === victimNow.hitlagRemaining),
  );
}

// A Captain Falcon's or Ganondorf's dive, its catch read as a hold. A fighter caught in the dive (CaptureCaptain) is held
// as a grabbed one is: a hit on them by anybody else is halved (ftColl_800765F0; COMMAND_CAPTURED's notes), and their
// diver, in SpecialHiCatch (FALCON_DIVE_HOLD_STATE, ftCaptain/forward.h) and launched, hands them the slot-1 hitbox the
// dive wrote as it reached -- 6, on frame 13 of SpecialHi and SpecialAirHi (PlCa.dat and PlGn.dat subactions 307 and
// 308, getReachTransfer), staled at the diver's factor -- as a holder hands a grab's. So the damage is the striker's hit,
// halved (strikerHits: the hit they landed on the diver, or another hitbox of their move out on the frame), and the
// transfer; the share under 6, the freeze its whole damage, and the credit the striker's, as on any transfer frame
// (resolveViaTransferFrame). 20230312T031402 f6666: a Captain Falcon caught in a Falcon's dive took 7.735 and froze 4 as
// his partner's Fox shined the diver for 4.55 (5 at 0.91, freezing him 6) -- the shine's 2.275 halved and the dive's 6
// at 0.91, 5.46; a whole 2, electric, freezes 4 -- and was launched away from the diver, lastHitBy turning to the Fox;
// the diver's currentComboCount went 1 to 2 against the up special's id, the transfer booked to him (ftColl_8007891C),
// read by the investigation's verifier. That the transfer runs for a dive's capture is inferred from the fits and from
// the dive's release (dive-catch-release, resolveViaCatchRelease), not traced through ftCo_8008EC90. Read by the residue
// investigation of 30 Oct 2026 (group D's M1) and counted over every Captain Falcon or Ganondorf game of
// D:/Slippi/doubles (1,550 games, .cache/debug/opD-walk2.mjs B): of 2,747 scored rows on a victim in CaptureCaptain,
// 34 had the diver hurt into a damage state and 17 of those the victim frozen afresh; the halved hit and the transfer
// summed on 8, the striker lastHitBy's on all 8, 7 of them right already (move timing, the contested signature, the
// two-hit launch) and f6666 open. That scan took the striker off the diver's own lastHitBy, as this takes it off the
// resolver, and asked no freeze nor the share under 6, which this does; and the diver holding by the game's bit, where
// the replay carries it. Re-asked of this port over the same 1,550 games, every answer row blinded as each harness
// blinds it (.cache/debug/buildD-scan.mjs, 30 Oct 2026): it answered those 8 and no other -- f6666 open to right, the
// other 7 moved here, the same player each -- and the second set (295 games) moved nothing. Refused since, as
// striker-hitboxes is, where a third fighter froze afresh unhurt or their lastAttackLanded turned on the frame
// (thirdLanded; none of the 8 showed one, by the review of 30 Oct 2026), and read at the striker's hitboxes out alone
// (strikerHits' `outOnly`), beyond the review's ask, as striker-hitboxes is; re-asked so (.cache/debug/buildDrev-scan.mjs,
// 30 Oct 2026), the same 8 over the 1,550 games, 3 of them in the 1,715, and nothing else. Measured by the harness
// (SDS_EXPERIMENTS with the fifteen other build-1 readings, .cache/full-b1 against .cache/full-rchd and
// .cache/full-new-head30, every changed answer re-run under each switch alone, .cache/debug/attr-b1/join.txt): 1 open
// hit answered (20230312T031402 f6666) and 7 right answers moved to the transfer, the same player; nothing turned wrong
// or open. On by default; SDS_NO_DIVE_CAPTURE_HOLD=1 turns it off.
const DIVE_REACH_STATES = [353, 354]; // SpecialHi, SpecialAirHi
const DIVERS = ["Captain Falcon", "Ganondorf"];
function diveCaptureHold() {
  return process.env.SDS_NO_DIVE_CAPTURE_HOLD !== "1";
}
function diveCaptureTransfer(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const vNow = frame.players[victimIndex].post;
  const vWas = prev.players[victimIndex].post;
  if (!freshHitlag(vNow, vWas)) return undefined;
  const divers = playerIndices.filter((j) => {
    if (j === victimIndex) return false;
    const was = prev.players[j]?.post;
    const now = frame.players[j]?.post;
    if (!was || !now || was.actionStateId !== FALCON_DIVE_HOLD_STATE || !(hitDamage(now, was) > 0) || !inRange(now.actionStateId, DAMAGE_RANGE)) return false;
    if (!DIVERS.includes(infoFor(characterByIndex?.get(j))?.name)) return false;
    return was.stateFlags == null || holdingSomebody(was);
  });
  if (divers.length !== 1) return undefined;
  const diver = divers[0];
  const name = infoFor(characterByIndex.get(diver)).name;
  const slot = [...new Set(DIVE_REACH_STATES.flatMap((state) => getReachTransfer(name, state)?.damages ?? []))];
  const move = moveIdOf(name, DIVE_REACH_STATES[0]);
  const factors =
    move == null
      ? []
      : [
          staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, diver, move),
          staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, diver, move, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
        ].filter((f) => f != null);
  const transfers = slot.flatMap((d) => factors.map((f) => Math.fround(d * f)));
  if (!transfers.length) return undefined;
  const struck = resolveAttacker(frame, diver, playerIndices, characterByIndex, frames, frameNumber);
  const striker = struck?.index != null && struck.index !== victimIndex && struck.index !== diver ? struck.index : null;
  if (striker == null || thirdLanded(frames, frameNumber, victimIndex, playerIndices, diver, striker)) return undefined;
  const strikes = strikerHits(frames, frameNumber, playerIndices, characterByIndex, striker, hitDamage(frame.players[diver].post, prev.players[diver].post), HELD_DAMAGE_SCALE, sideForBoxes(vNow, vWas), true);
  const fits = (rest) => transfers.some((t) => Math.abs(rest - t) < EXACT_DAMAGE_TOLERANCE);
  return strikerShareFits(strikes, hitDamage(vNow, vWas), vNow, fits) ? { index: striker, method: "transfer" } : undefined;
}

// The throw's own hitbox, out on the frame its thrower is launched. A throw that hits the fighter it holds before letting
// go -- a Captain Falcon's forward throw's 5 on frames 11-17, a Jigglypuff's forward throw's 7 on frame 10, her down
// throw's four 1s and a 3 -- makes the hitbox in the thrower's animation update, which runs before any hitbox is checked
// (resolveViaTransferFrame, above), so it lands on its first frame however the thrower is hit on it. Three things are
// then settled (ft/ftcoll.c and ftCo_Damage.c at 79b13a3):
//
//   - the credit: the hit with the largest knockback in the victim's damage log (ftColl_8007A06C, which writes lastHitBy
//     and the attack instance through ftColl_8007861C) -- the throw's own, or a hit of the fighter who launched the
//     thrower where theirs caught the victim too: halved on a held fighter (ftColl_800765F0), its knockback from the
//     hitbox's damage as set all the same (the log's count is hit0->unk_count, ftColl_80076ED8), both knockbacks at the
//     victim's percent with the log's damage on it (ftColl_80079AB0);
//   - the transfer: the thrower launched while holding them, ftCo_8008EC90 puts the throw's slot-1 hitbox on the victim
//     (ftCo_800DE854) where their credited hit was the thrower's own (x221C_b0) or the log's damage is under 6 (inlineB1,
//     ftCommonData x3C0) -- its damage on top, and no credit: ftCo_800DE854 books the hit through ftColl_8007891C (the
//     stale queue, the combo count), never ftColl_8007861C;
//   - the freeze: the log's largest whole damage (x183C_applied; under 1 counts 1, ftColl_80076640's getEnvDmg), the
//     transfer outside it, times 1.5 where the credited hit is electric (ftCommon_CalcHitlag).
//
// So the damage is read every way it can be made -- the own hit and the transfer; the own hit, a hit of the striker's
// halved, and the transfer; those two hits without it -- at each fighter's rebuilt stale factors, and a reading stands
// where its sum is exact, its freeze is the victim's and its transfer is the one its knockbacks call for. The answer is
// the credit every standing reading gives. Where none stands the frame is read as before (undefined); where they give
// two, or one cannot tell, it is not answered here (null).
//
// Measured (SDS_EXPERIMENTS=throw-own-hit, .cache/full-toh against .cache/full-tloop, 23 Oct 2026), every answer
// compared: labelled 197,504 / 9, 12 open -> 197,508 / 7, 10 open; replays 600-1700 171,156 / 13 -> 171,158 / 12 and
// 3000-5356 352,206 / 29 -> 352,211 / 26, scored against lastHitBy; replays 1-600 unchanged. Ten fixed -- 20250425T160926
// f4378, 20260629T215640 f1374, 20220520T164247 f5156, 20230107T221625 f3223 and 20220424T000528 f177 wrong, and
// 20250414T231945 f926, 20260626T184639 f3906, 20220419T192643 f8754, 20220620T141324 f7392 and 20230101T234330 f4850
// open -- and 14 right answers moved here, the same player each; nothing anywhere turned wrong or open.
// SDS_NO_THROW_OWN_HIT=1 turns it off.
//
// An exact knockback tie between the own hit and the striker's goes to the lower index, as the split's does
// (splitTieLower, below: ftColl_8007A06C keeps the first of equal knockbacks, `kb > best_kb.v` strictly, and the log
// fills in the order the attackers are checked -- that order inferred from the split's seven frames, not traced). Two
// hitboxes of set knockback tie whatever their damage or the percent, and both readings stood, so neither was answered.
// 20220530T200600 f2671: a Fox held by a pummelling Fox took 5.97 -- the pummel's 3, a Fox's down aerial's 2 at 0.97
// halved, and the grab's 2 -- freezing 4, as the aerial hit the holder for 1.94; the pummel (angle 80) and both of the
// aerial's hitboxes (290) are set knockback 30, growth 100, base 0 on the disc, and lastHitBy turned to the aerial's
// owner, the lower index. 20220407T001540 f6599: a Marth held by a pummelling Jigglypuff took 9.87 -- her pummel's 3 (a
// set 30, growth 100), a Fox's down aerial's 2 at 0.87 halved, and her grab's 6 -- freezing 4, and lastHitBy turned to
// the Jigglypuff, there the lower index. The lower index is the striker on one and the holder on the other, so neither
// "the holder's own hit first" nor "the striker's first" fits both, and port order does. Read by the residue
// investigation of 30 Oct 2026 (group D's OPD_TIE, in a scratch copy, .cache/debug/opD-ra.mjs; the strict test checked
// by its verifier in a working copy of ftcoll.c), and counted over 1,715 games of D:/Slippi/doubles (walk index 0 and 3
// mod 6, 275,447 scored rows, .cache/debug/opD-walk.mjs A): no other chain answer changed. Re-asked of this port, every
// answer row blinded as each harness blinds it (.cache/debug/buildD-scan.mjs, 30 Oct 2026): no answer changed over those
// 1,715 games, every Captain Falcon or Ganondorf game (1,550) or the second set (295 games), and in their own games
// f2671 and f6599 alone. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings,
// .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch
// alone, .cache/debug/attr-b1/join.txt): 2 open hits answered (20220530T200600 f2671, 20220407T001540 f6599); nothing
// else changed. On by default; SDS_NO_OWN_HIT_TIE_LOWER=1 turns it off.
function ownHitTieLower() {
  return process.env.SDS_NO_OWN_HIT_TIE_LOWER !== "1";
}
// The log's credit between the own hit and a striker's: the larger knockback, where both are known and not a near tie;
// an exact tie to the lower index (own-hit-tie-lower); otherwise undefined.
function ownOrStrikerByKnockback(holder, striker, kbOwn, kbStrike) {
  if (kbOwn == null || kbStrike == null) return undefined;
  if (Math.abs(kbOwn - kbStrike) >= KNOCKBACK_TIE) return kbOwn > kbStrike ? holder : striker;
  return ownHitTieLower() && Math.abs(kbOwn - kbStrike) < KNOCKBACK_EXACT_TIE ? Math.min(holder, striker) : undefined;
}
function ownHitOnLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holder, info, transfer, animation) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const vNow = frame.players[victimIndex].post;
  const vWas = prev.players[victimIndex].post;
  const state = prev.players[holder].post.actionStateId;
  const firing = (w) => w.start > animation.from + 0.01 && w.start <= animation.to + 0.01;
  // The victim's side, for its own and the striker's hitboxes (hitbox-ground-air; strikerHits says why).
  const side = sideForBoxes(vNow, vWas);
  const ownBoxes = boxesReaching((getMoveHitboxes(info.name, state) ?? []).filter((box) => typeof box.damage === "number" && box.damage > 0 && (box.windows ?? []).some(firing)), side);
  if (!ownBoxes.length) return undefined;
  const throwMove = moveIdOf(info.name, state);
  const weight = weightOf(infoFor(characterByIndex?.get(victimIndex))?.name);
  if (throwMove == null || weight == null) return undefined;
  // The thrower's table as it stands, and before the throw's own push: the hitbox is staled as it comes out, after any
  // earlier hit of the same throw pushed it (a Jigglypuff's down throw's 3 at 0.91 after its 1s); the slot-1 hitbox as the
  // throw writes it on its first frame (getHoldTransfer), before.
  const factors = [
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, throwMove),
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, throwMove, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
  ].filter((f) => f != null);
  if (!factors.length) return undefined;
  const damage = hitDamage(vNow, vWas);
  const transfers = transfer.damages.flatMap((d) => (transfer.stales ? factors : [1]).map((f) => Math.fround(d * f)));
  const struck = resolveAttacker(frame, holder, playerIndices, characterByIndex, frames, frameNumber);
  const striker = struck?.index != null && struck.index !== victimIndex && struck.index !== holder ? struck.index : null;
  const strikes = striker == null ? [] : strikerHits(frames, frameNumber, playerIndices, characterByIndex, striker, hitDamage(frame.players[holder].post, prev.players[holder].post), HELD_DAMAGE_SCALE, side);
  const whole = (x) => (x > 0 ? Math.trunc(x) || 1 : 0);
  const credits = new Set();
  let undecided = false;
  for (const box of ownBoxes)
    for (const f of factors) {
      const own = Math.fround(box.damage * f);
      for (const strike of [null, ...strikes]) {
        const logged = own + (strike?.landed ?? 0);
        const percent = Math.trunc(vWas.percent) + logged;
        const kbOwn = knockbackUnits(box, box.damage, percent, weight);
        const kbStrike = strike?.box ? knockbackUnits(strike.box, strike.box.damage, percent, weight) : null;
        // The log's credit: the own hit alone; of two, the larger knockback, where both are known and not a near tie.
        const byKnockback = !strike ? holder : ownOrStrikerByKnockback(holder, striker, kbOwn, kbStrike);
        for (const added of [0, ...transfers]) {
          if (Math.abs(damage - logged - added) > EXACT_DAMAGE_TOLERANCE) continue;
          // The transfer is the game's own word on the knockbacks where the log's damage is 6 or more: on, the thrower's
          // hit was credited; off, the striker's.
          let credit = byKnockback;
          if (added > 0 && logged >= HOLD_TRANSFER_BELOW) {
            if (credit === striker) continue;
            credit = holder;
          } else if (added === 0) {
            if (logged < HOLD_TRANSFER_BELOW || !strike || credit === holder) continue;
            credit = striker;
          }
          const D = Math.max(whole(own), whole(strike?.landed ?? 0));
          const froze = (who) => (who === holder ? [box.element === "electric"] : strike?.box ? [strike.box.element === "electric"] : [false, true]).some((electric) => hitlagForWhole(D, electric, false) === vNow.hitlagRemaining);
          const standing = (credit === undefined ? [holder, striker] : [credit]).filter(froze);
          if (standing.length > 1) undecided = true;
          else if (standing.length === 1) credits.add(standing[0]);
        }
      }
    }
  if (undecided || credits.size > 1) return null;
  return credits.size === 1 ? { index: [...credits][0], method: state === PUMMEL_STATE ? "pummel-own-hit" : "throw-own-hit" } : undefined;
}

// The release and a hit on the frame a throw lets go, its thrower launched. The release runs in the thrower's animation
// update, before any hitbox is checked (resolveViaTransferFrame, above): the throw's slot-0 hitbox lands, its damage
// through ftColl_80076640 -- into the frame's sum and its largest whole damage -- and the credit to the thrower through
// ftColl_80078710, and the thrower lets go (ftCo_Throw.c at 79b13a3). What lands after it
// lands on a fighter nobody holds: unhalved, and logged, so the largest knockback in the log takes the credit from the
// release (ftColl_8007A06C writes the source over it), and the freeze is the frame's largest whole damage, the release's
// among them, times 1.5 for an electric credited hit. With nothing logged the release's credit stands, and nothing freezes
// them for it -- but a thrown fighter's body landing on somebody freezes them as its attacker (20220718T152454 f7476), so
// that reading asks no freeze. The damage is read as the release; with the throw's own hitbox where one comes out on the
// frame; and either with the striker's hit -- at the stale factors, the freeze and the credit as the own-hit reading
// (ownHitOnLaunch) has them.
//
// Measured with the hidden freeze in resolveViaTransferFrame (SDS_EXPERIMENTS=release-and-hit, .cache/full-trh against
// .cache/full-toh, 23 Oct 2026), every answer compared: labelled unchanged at 197,508 / 7, 10 open; replays 600-1700
// 171,158 / 12 -> 171,159 / 11 and 3000-5356 352,211 / 26 -> 352,214 / 24, scored against lastHitBy. Three fixed here --
// 20220407T000807 f8839 and 20230116T015140 f2252 wrong, 20220601T160708 f4421 open -- and 79 right answers moved here,
// the same player each, from the throw rule, the launch, move timing and the signatures; nothing anywhere turned wrong
// or open. SDS_NO_RELEASE_AND_HIT=1 turns it off.
function releaseAndHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holder, info, animation, strikers, group = "players") {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const vNow = frame.players[victimIndex].post;
  const vWas = prev.players[victimIndex].post;
  const state = prev[group][holder].post.actionStateId;
  const release = getThrowReleaseDamage(info.name, state);
  const throwMove = moveIdOf(info.name, state);
  const weight = weightOf(infoFor(characterByIndex?.get(victimIndex))?.name);
  if (release == null || throwMove == null || weight == null) return undefined;
  // Both slots are written on the throw's first frame, so the release is staled as the transfer is (ownHitOnLaunch).
  const factors = [
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, throwMove),
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, holder, throwMove, { beforeOwnAttack: true, stateFrame: frameNumber - 1, group }),
  ].filter((f) => f != null);
  if (!factors.length) return undefined;
  const firing = (w) => w.start > animation.from + 0.01 && w.start <= animation.to + 0.01;
  // The victim's side (hitbox-ground-air) -- a thrown victim's is not read (victimSideAtHit), so this asks it only
  // where the thrower let go the frame before.
  const side = sideForBoxes(vNow, vWas);
  const owns = boxesReaching(
    (getMoveHitboxes(info.name, state) ?? []).filter((box) => typeof box.damage === "number" && box.damage > 0 && (box.windows ?? []).some(firing)),
    side,
  ).flatMap((box) => factors.map((f) => ({ box, landed: Math.fround(box.damage * f) })));
  const damage = hitDamage(vNow, vWas);
  // Whose hit can ride on the release: the fighter who launched the thrower, where the thrower was launched; otherwise
  // the strikers the caller names, each with their hits whole.
  if (!strikers) {
    const struck = resolveAttacker(frame, holder, playerIndices, characterByIndex, frames, frameNumber);
    const striker = struck?.index != null && struck.index !== victimIndex && struck.index !== holder ? struck.index : null;
    strikers = striker == null ? [] : [{ index: striker, hits: strikerHits(frames, frameNumber, playerIndices, characterByIndex, striker, hitDamage(frame.players[holder].post, prev.players[holder].post), 1, side) }];
  }
  const strikes = strikers.flatMap((s) => s.hits.map((hit) => ({ ...hit, index: s.index })));
  const whole = (x) => (x > 0 ? Math.trunc(x) || 1 : 0);
  const credits = new Set();
  let undecided = false;
  for (const f of factors) {
    const released = Math.fround(release * f);
    for (const own of [null, ...owns])
      for (const strike of [null, ...strikes]) {
        const sum = released + (own?.landed ?? 0) + (strike?.landed ?? 0);
        if (Math.abs(damage - sum) > EXACT_DAMAGE_TOLERANCE) continue;
        if (!own && !strike) {
          credits.add(holder);
          continue;
        }
        const striker = strike?.index;
        const percent = Math.trunc(vWas.percent) + sum;
        const kbOwn = own ? knockbackUnits(own.box, own.box.damage, percent, weight) : null;
        const kbStrike = strike?.box ? knockbackUnits(strike.box, strike.box.damage, percent, weight) : null;
        const credit = !strike ? holder : !own ? striker : ownOrStrikerByKnockback(holder, striker, kbOwn, kbStrike);
        const D = Math.max(whole(released), whole(own?.landed ?? 0), whole(strike?.landed ?? 0));
        const froze = (who) => (who === holder ? [own.box.element === "electric"] : strike?.box ? [strike.box.element === "electric"] : [false, true]).some((electric) => hitlagForWhole(D, electric, false) === vNow.hitlagRemaining);
        const standing = (credit === undefined ? [holder, striker] : [credit]).filter(froze);
        if (standing.length > 1) undecided = true;
        else if (standing.length === 1) credits.add(standing[0]);
      }
  }
  if (undecided || credits.size > 1) return null;
  return credits.size === 1 ? { index: [...credits][0], method: "release-and-hit" } : undefined;
}

// A striker's hits on a fighter beside the one they launched, at `scale` -- halved on a held fighter (ftColl_800765F0),
// whole on one just let go: each hitbox of the move they are in that is out on the frame (by its windows, as the
// two-source split reads them) at their rebuilt stale factors; and the hit they landed on the holder, which is the same
// hitbox's where one caught both -- with the box that dealt it, where one of the move's does. Given the side of the
// fighter they land on (sideForBoxes; hitbox-ground-air), only the hitboxes that can hit it, and the holder's hit only
// where one of them can: 20221203T004028 f5863, a Jigglypuff's down aerial hit a Marth on the ground pummelling her
// teammate, held in CaptureWaitHi -- in the air -- and the aerial's 270-degree 2, ground only, out-knocks the pummel on
// her where its 30-degree 2, air only, does not, so the own-hit reading had both credits. Where the move has windows and
// none is out on the frame, every hitbox of the move stands in -- or none, where the caller asks for those out alone
// (`outOnly`: strikerShareFits' readings, striker-hitboxes and dive-capture-hold).
function strikerHits(frames, frameNumber, playerIndices, characterByIndex, striker, holderHurt, scale, side = null, outOnly = false) {
  const now = frames[frameNumber].players[striker]?.post;
  const was = frames[frameNumber - 1].players[striker]?.post;
  const info = infoFor(characterByIndex?.get(striker));
  const out = [];
  let unreachable = false;
  if (now && was && info) {
    const hurt = hitDamage(now, was) > 0.001;
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    const state = hurt || clanked ? was.actionStateId : now.actionStateId;
    const stateFrame = hurt || clanked ? frameNumber - 1 : frameNumber;
    const moveId = moveIdOf(info.name, state);
    let boxes = moveId == null || moveId === 1 ? [] : (getMoveHitboxes(info.name, state) ?? []).filter((box) => typeof box.damage === "number" && box.damage > 0);
    const windows = getMoveDamageWindows(info.name, state);
    if (windows?.totalFrames) {
      const at = (hurt || clanked ? counterOneFrameOn(was) : now.actionStateCounter) % windows.totalFrames;
      const on = boxes.filter((box) => (box.windows ?? []).some((w) => at >= w.start && at <= (w.end ?? windows.totalFrames - 1)));
      if (on.length || outOnly) boxes = on;
    }
    const reaching = boxesReaching(boxes, side);
    unreachable = boxes.length > 0 && reaching.length === 0;
    boxes = reaching;
    const factors =
      moveId == null
        ? []
        : [
            staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, striker, moveId),
            staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, striker, moveId, { beforeOwnAttack: true, stateFrame }),
          ].filter((f) => f != null);
    for (const box of boxes) for (const f of factors) out.push({ box, landed: Math.fround(Math.fround(box.damage * f) * scale) });
  }
  if (holderHurt > 0 && !unreachable) {
    const box = out.find((s) => Math.abs(s.landed / scale - holderHurt) < EXACT_DAMAGE_TOLERANCE)?.box ?? null;
    out.push({ box, landed: holderHurt * scale });
  }
  return out;
}

/**
 * Could a source that deals a held fighter between lo and hi, with the holder transfer
 * on top, add up to this damage? Its share is what the transfer leaves, and has to be
 * under HOLD_TRANSFER_BELOW for the transfer to have happened at all.
 */
function transferExplains(damage, lo, hi, transfer) {
  if (!transfer) return false;
  const least = Math.max(lo, damage - transfer.max);
  return least < HOLD_TRANSFER_BELOW && least <= Math.min(hi, damage - transfer.min);
}

/**
 * Could a move whose damage runs from range.min to max -- max with any charge already on
 * it -- have dealt this hit: on its own, or halved on a held fighter with the holder
 * transfer on top?
 */
function moveCouldDeal(damage, range, heldByAnother, max, transfer) {
  if (damage >= minimumDamage(range, heldByAnother) && damage <= max * MOVE_DAMAGE_CEILING) return true;
  return transferExplains(damage, minimumDamage(range, true), max * HELD_DAMAGE_SCALE * MOVE_DAMAGE_CEILING, transfer);
}

// The damage on the hitboxes out on one frame of a move, not every damage the move can deal. Each
// window a subaction script opens carries the damage on its hitbox while it is out
// (getMoveDamageWindows, in src/framedata.mjs): Fox's neutral aerial deals 12 on frames 4-7 and 9 from
// 8 to 31, so a 10.68 beside one on frame 20 is not his. Read off the attacker's counter the way
// isOnHitFrame reads it, which lines up with the replays frame for frame, with no offset: of 143,451
// labelled hits over every scoreable replay whose attacker froze on landing them alone, and whose
// damage a hitbox of the move fits, 143,421 are fitted by a window out on the counter they froze on
// (scripts/probe-window-damage.mjs, which has the thirty). Where the disc gives the move no windows,
// or none is out on that frame, the move's whole range stands. A charge move's ceiling stays.
//
// Measured as SDS_EXPERIMENTS=window-damage (10 Oct 2026; .cache/full-wd, .cache/precision-*-wd.txt)
// and made the default with a frozen fighter's counter held (counterOneFrameOn; .cache/full-wdd,
// .cache/precision-*-wdd.txt), every answer compared: labelled 197,438 / 29, 58 open -> 197,441 / 27,
// 57 open; flinchless 3,475 / 1, 9 open -> 3,475 / 2, 8 open; replays 1-600 92,242 / 16 -> 92,244 /
// 13; the older replays 523,096 / 127 -> 523,106 / 110. Twenty-three errors fixed or left open, the two
// Foxes' tie broken (20260729T160849 f4), and five answers made worse, each a hit that is not one full
// hit of the window out: a Donkey Kong's Hand Slap with its 2 out, which the record credits with 8.83
// on a fighter mid-throw (20250425T160926 f4378, wrong); a phantom's half landing mid-freeze, the shape resolveViaPhantomHit
// measured and rejected (20260805T214917 f11031, wrong, open before; answered since by resolveViaPhantomTimer, the
// half landing on its own freeze's count, 20 Oct 2026), and one landing as a freeze
// begun by a real hit ran out (20230102T164525 f2672, open); and two halves of the window out with a
// launch, from fighters frozen from an earlier hit, whose halving is not identified (20221223T163822
// f6831, 20221213T224746 f9322, open). The whole move's other windows had let each in (OUTSTANDING.md
// 2e, "The damage on the frame the move is on").
// SDS_NO_WINDOW_DAMAGE=1 turns it off.
function windowDamage() {
  return process.env.SDS_NO_WINDOW_DAMAGE !== "1";
}

// The frame of the move a fighter was on one frame after this post: the counter stands still while
// they are frozen, and moves on as the freeze runs out -- 16 at hitlag 3, 2 and 1, then 17 at 0. A
// Jigglypuff frozen on its forward aerial's frame 8 and hit on the next was still on frame 8, the 12's
// window, where one frame on is the 7's.
function counterOneFrameOn(post) {
  return post.actionStateCounter + (post.hitlagRemaining >= 2 ? 0 : 1);
}

// Given a victim's side (victimSideAtHit, below), only the windows whose hitbox can hit it (hitboxReaches): `out` is
// then empty where windows are out on the frame and none of them can, which only hitboxDamagesOn asks.
function damagesOutOn(characterName, state, counter, side = null) {
  if (!windowDamage()) return null;
  const windows = getMoveDamageWindows(characterName, state);
  if (!windows) return null;
  const frame = (counter ?? 0) % windows.totalFrames;
  const open = windows.windows.filter((w) => frame >= w.start && frame <= w.end);
  const out = (side ? open.filter((w) => hitboxReaches(w, side)) : open).map((w) => w.damage);
  return open.length ? { out, top: Math.max(...windows.windows.map((w) => w.damage)) } : null;
}

// A hitbox's hit_grounded and hit_aerial bits, read off the disc (hitboxReaches, src/framedata.mjs), against the side
// the victim was on when the hits were checked: a hitbox that cannot hit a victim on the ground, or one in the air, is
// no candidate there. Jigglypuff's down aerial's two 270-degree hitboxes hit only a victim on the ground and its two
// 30-degree ones only one in the air; Fox's up tilt's 12 only on the ground and its 9 at 84 degrees only in the air (its
// two 9s at 80 hit both; PlFx.dat subaction 58); 59 of the disc's 6,705 fighter hitboxes hit only on the ground and 17
// only in the air (scripts/extract-hitboxes.mjs, 30 Oct 2026).
// Asked of the hitboxes a rule chooses among for one victim -- the two-source split's options, the two-hit launch's and
// the launch rule's fits, the electric candidates' hitboxes (electricCandidate), the transfer frame's own and striker's
// hits, and exact damage's and the phantom's damages out on the frame. Not of move timing's damage range, nor of a
// throw's own hitboxes on the fighter it throws (no throw's hitbox with damage is one-sided on the disc). An item's
// hitbox carries the same two bits (it_create_hitbox_4's last two, which it_802790C0 copies;
// scripts/read-item-scripts.mjs prints them) and ftColl_8007925C tests them; of the fighters' articles (read with that
// script, articles 0 to 14 of every fighter, 30 Oct 2026) only Sheik's needle has one-sided hitboxes -- its 0-degree
// box 0 ground only, boxes 1 to 3 (1 at 70 degrees) air only -- and the split's needle source carries no angle, so no
// item's are read here.
// Measured in scratch, not by the harness (.cache/debug/flags-cost.mjs, summed by flags-cost-sum.mjs, 30 Oct 2026):
// every answer row of every scored game of D:/Slippi/doubles and D:/Slippi/2026-10, 5,427 games and 897,432 rows,
// blinded as each harness blinds, of which the 128,560 this batch's two switches can reach were resolved (FLAGS_FILTER:
// a fighter in a move with a one-sided hitbox on the 45 frames to the hit, or three players frozen afresh or clanked
// on it): 7 answers changed, all of the main set's -- 3 open -> right (20220413T211542 f4001, 20220510T152341 f3992,
// 20221203T004028 f5863) and 4 right answers moved to exact damage or the split, the same player each -- and nothing
// turned wrong or open. Re-run with victimSideAtHit's two guards, below, from the review of 30 Oct 2026
// (.cache/debug/flags-rcost-*.json): the same 7, row for row. The guards' own reach, read against byte 0x2F
// (.cache/debug/flags-rev-side-port.mjs; the review's sample, walk index 1 mod 6 of the main set's scored games and
// the whole second set, 1,146 games): of 86,090 sides read, 78 withdrawn -- the review's 24 held victims and 8 stale
// ground-row states, and 46 stale damage states whose side both frames' bytes agreed with (45 in the air) -- and none
// turned to the other side.
// Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings, .cache/full-b1 against
// .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch alone,
// .cache/debug/attr-b1/join.txt): alone, 3 open hits answered (20220413T211542 f4001, 20220510T152341 f3992,
// 20221203T004028 f5863) and 4 right answers moved to another rule, the same player; with split-none-alone,
// 20220621T204614 f5106 and 20230114T154717 f5308 too; nothing turned wrong or open. On by default;
// SDS_NO_HITBOX_GROUND_AIR=1 turns it off.
function hitboxGroundAir() {
  return process.env.SDS_NO_HITBOX_GROUND_AIR !== "1";
}

// The victim's side at the collision, "ground" or "air", or null where the replay does not show it. ftColl_80078C70
// (the fighter-hits-fighter loop) and ftColl_8007925C (an item's) test the victim's ground_or_air in
// Fighter_procAttackColl, priority 13 of a fighter's frame -- after every fighter's Fighter_procMap, 6, has landed it
// or let it fall (ft/fighter.c at doldecomp master 598987c) -- and the frame cache keeps no isAirborne
// (scripts/lib/frame-cache.mjs, POST_FIELDS). So it is read off the state the hit put the victim in: in
// Fighter_procCollResolve, 14, ftCo_8008DCE0 (ftCo_Damage.c at 79b13a3) picks the damage state from ftCo_803C5520 by
// that ground_or_air, its first row for a victim on the ground -- DamageLw, N and Hi 1-3, 75-83, below knockback level
// 3 -- and its second for one in the air, DamageAir1-3, 84-86; both rows give DamageFly (87-89) at level 3, which says
// nothing. A grounded victim launched off the floor goes into the air there (ftCommon_8007D5D4) in its first row's
// state, so the hit frame's own isAirborne is wrong about it, and the frame before's about a victim who landed or left
// the ground in this frame's procMap: 20220424T215332 f3719, a Fox in his up aerial the frame before at y -2.72, hit at
// 0 into DamageN2, his launch laid along the floor. Read only where the state was entered on the hit frame: its
// counter 1 or under, and the state another than the frame before's, or its counter fallen from that frame's, or the
// launch (attackX, attackY) rewritten. The counter alone is not enough: a frozen victim's stands at 0 or 1 through the
// freeze, so it reads a state an earlier hit put the victim in, and a grounded victim launched off the floor sits in
// the air in its first row's state. Found by the review of 30 Oct 2026 (.cache/debug/rev-flags-side.mjs, against
// byte 0x2F below; every answer row of walk index 1 mod 6 of D:/Slippi/doubles's scored games, 851, and of the whole
// second set, 295): 8 hurt victims frozen and in the air on both frames, the state, the counter of 1 and the launch
// the frame before's, which the counter alone read on the ground -- hits with no knockback, or a hidden freeze's
// countdown hits (a Fox's down throw's shots), landing in an earlier hit's state (20230103T204307 f8094,
// 20220423T214754 f3544 and f3546, 20220504T175728 f9853, 20220623T185349 f4907 and f4909, 20220702T191934 f8520;
// 20261001T191425 f949). A held victim's side is its capture state's, Hi in the air and Lw on the ground
// (ftCo_CapturePulled.c, ftCo_CaptureWait.c at doldecomp master 598987c, re-read 30 Oct 2026: Lw only from GA_Ground,
// each Coll callback swapping the two as the victim lands or leaves it) -- CaptureDamageHi (225) or CaptureDamageLw
// (228) entered on the hit frame, or else its capture state the frame before (223-225 Hi, 226-228 Lw), where the hit
// frame shows a damage state on the capture state's side, a transfer's DamageFly or nothing entered. Not where the hit
// frame shows a damage state (75-86) entered on the other side from the capture state's: the side changed within the
// frame, and which of the two the collision saw the replay does not say. ftCo_8008DCE0 picks that state only after
// ftCommon_8007DB58 has run the victim's take_dmg_cb (ftCo_8008EC90, called from Fighter_procCollResolve;
// ft/kinds/ftCommon/ftCo_Damage.c and ft/fighter.c at 598987c, the review's reading, its call order re-read 30 Oct
// 2026), and a release there can change the victim's ground_or_air between the collision and the state the replay
// shows, as on f4661 below. The review counted it (rev-flags-side.mjs, the same games): of 105 held victims launched
// into a 75-86 state, 24 (16 of 72, 8 of 33) showed it on the other side from the capture state's, the frame before's
// isAirborne with the capture state on all 24, and 23 of them on the ground in a Lw capture state showing DamageAir
// (CaptureWaitLw 13, CaptureDamageLw 6, CapturePulledLw 4; re-counted off the review's lists) -- most a transfer's 2
// or 6, a grab's slot 1. Neither order of reading is safe. 20261007T121959 f4709: a
// Sheik in CaptureWaitLw on the ground took a Ganondorf's 16 at 0.92 halved, 7.36 -- halved, so held at the collision
// (ftColl_800765F0) -- and shows DamageAir3, launched at 45 degrees, the Sakurai angle's airborne figure: the side
// changed after the collision. 20220620T142808 f10889 the other way: its 1.82 not halved, the hold over before the
// collision, the damage state there probably the side. A finer reading, not built: the capture state's side where a
// fighter's hit on the victim was halved, the damage state's where it was not. Not read for a victim thrown the frame
// before (ThrownF to ThrownLw, a cargo throw, a command grab's states) or let go from a hold (CaptureCut on): a
// throw's release can put it in the air between the hits and their resolving -- 20221123T152514 f4661, a victim in
// ThrownLw, on the ground the frame before by its isAirborne, took a Fox's up tilt's ground-only 12, launched along
// its 110 degrees, and shows DamageAir3 (.cache/debug/flags-ga-probe.mjs).
//
// Measured in scratch against the post-frame's isAirborne, byte 0x2F read raw off each .slp
// (.cache/debug/flags-ga-probe2.mjs, 30 Oct 2026; every answer row of a quarter of D:/Slippi/doubles's scored games
// -- walk index 0, 4, 8 and 12 mod 16 -- and of the whole second set, 1,583 games), with this reading as first built,
// before the two guards above, which only take readings away: of 243,141 victims frozen afresh with damage, it read
// 116,940. The 55,321 it read in the air were in the air on the hit frame but for 5, every one a CaptureDamageHi
// (below); the frame before had 2,089 of them on the ground, left on the frame. Of the 61,619 it read on the ground
// the frame before had 1,041 in the air, landed on the frame, and the hit frame 33,188, launched off the floor. And on
// the single hits there -- one fighter frozen afresh unhurt, the row's truth -- of a move with a ground-only or
// air-only hitbox, its old launch spent, where the launch named which hitbox landed: a ground-only one on 3,461
// victims read on the ground (Jigglypuff's down aerial's 270s, laid along the floor, 3,318; Fox's up tilt's 12, at
// 110, 136; a Ganondorf's 3, a Mr. Game & Watch's 3 and a Dr. Mario's 1), an air-only one on 786 read in the air (the
// aerial's 30s 640, the tilt's 9 at 84 138, a Samus's 5 and a Peach's 3), and neither ever the other way
// (flags-ga2-*.json, re-summed by the review); the frame before's isAirborne was against the hitbox's bit on 67 of
// them. A held victim's capture state (.cache/debug/flags-capture.mjs, walk index 1, 5, 9 and 13 mod 16 and the second
// set, 1,577 games): CaptureDamageHi in the air on its hit frame on 820 of 821, CaptureDamageLw on the ground on 6,059
// of 6,060; the frame before's Hi in the air then on 211 of 212, its Lw on the ground on 1,352 of 1,354 -- and the
// first sample's 5 CaptureDamageHi on the ground on both frames, in two games, not understood (each capture state's
// Coll callback swaps it only where x2226_b2 is clear).
const GROUND_DAMAGE_STATES = [75, 83];
const AIR_DAMAGE_STATES = [84, 86];
const CAPTURE_HI_STATES = [223, 225];
const CAPTURE_LW_STATES = [226, 228];
const CAPTURE_DAMAGE_HI = 225;
const CAPTURE_DAMAGE_LW = 228;
const SIDE_UNREAD_STATES = [
  [229, 232],
  [239, 242],
  [266, 304],
];
function victimSideAtHit(vNow, vWas) {
  if (!vNow || !vWas || SIDE_UNREAD_STATES.some((range) => inRange(vWas.actionStateId, range))) return null;
  const state = vNow.actionStateId;
  const counter = vNow.actionStateCounter;
  const launch = (post) => [post.selfInducedSpeeds?.attackX ?? 0, post.selfInducedSpeeds?.attackY ?? 0];
  const [x, y] = launch(vNow);
  const [xWas, yWas] = launch(vWas);
  const entered =
    counter != null &&
    counter <= 1 &&
    (state !== vWas.actionStateId || (vWas.actionStateCounter != null && counter < vWas.actionStateCounter) || x !== xWas || y !== yWas);
  let shown = null;
  if (entered && (inRange(state, GROUND_DAMAGE_STATES) || state === CAPTURE_DAMAGE_LW)) shown = "ground";
  if (entered && (inRange(state, AIR_DAMAGE_STATES) || state === CAPTURE_DAMAGE_HI)) shown = "air";
  const held = inRange(vWas.actionStateId, CAPTURE_HI_STATES) ? "air" : inRange(vWas.actionStateId, CAPTURE_LW_STATES) ? "ground" : null;
  // A held victim shown in a damage state on the other side: changed within the frame, read neither way.
  if (held && shown && shown !== held && state !== CAPTURE_DAMAGE_HI && state !== CAPTURE_DAMAGE_LW) return null;
  return shown ?? held;
}

// The victim's side where the switch is on, null where it is off: every rule below asks through this.
function sideForBoxes(vNow, vWas) {
  return hitboxGroundAir() ? victimSideAtHit(vNow, vWas) : null;
}

// The hitboxes of `boxes` that can hit a victim on `side` (null: all of them).
function boxesReaching(boxes, side) {
  return side ? boxes.filter((box) => hitboxReaches(box, side)) : boxes;
}

/** getMoveDamageRange, narrowed to the windows out on this post's frame of the move. */
function moveDamageRangeOn(characterName, post) {
  const range = getMoveDamageRange(characterName, post.actionStateId);
  const on = range ? damagesOutOn(characterName, post.actionStateId, post.actionStateCounter) : null;
  if (!on) return range;
  // A charge move's ceiling lies above every window (chargedCeiling, in src/framedata.mjs), and stays.
  return { min: Math.min(...on.out), max: range.max > on.top ? range.max : Math.max(...on.out) };
}

// How far back to look for a swing having already connected with the victim.
const SPENT_LOOKBACK = 20;
const DAMAGE_RANGE = [State.DAMAGE_START ?? 0x4b, State.DAMAGE_END ?? 0x5b];
const DAMAGE_SONG_STATE = 297; // ftCo_MS_DamageSong: put to sleep by a Sing
const GUARD_RANGE = [State.GUARD_START ?? 0xb2, State.GUARD_END ?? 0xb6];

/**
 * Has this player's current swing already connected with the victim?
 *
 * In a doubles pile-up a swing can still be visibly active beside the
 * victim after it has already hit them — Mario frozen in the hitlag of a
 * down smash that hit Jigglypuff four frames earlier, say — and then
 * connect with somebody else. Move timing sees an active hitbox next to the
 * victim and credits it. But a hitbox hits a given player once per
 * activation. So if this player's hitbox already hit the victim, and from
 * that moment to this one they have had no chance at a new hitbox — still
 * frozen on the same frame of the move, still inside a single-hit move's
 * one hit window, or knocked into a damage animation and still in it —
 * then it cannot be what hit the victim now.
 */
// A clank's recoil keeps a swing spent (swingAlreadyHitVictim), and a spent swing does not make
// two recoiling fighters' matching freezes ambiguous (move timing's clank block). Measured over
// the whole collection (.cache/full-rs against .cache/full-gh): labelled 197,376 / 45, 113 open
// -> 197,379 / 42, 113 open, nothing else changed -- the two clanks over a victim from either
// side, and a Falco whose jab, spent on a Falcon, clanked with a Link's boomerang before the
// boomerang hit the Falcon. Replays 1-600 unchanged. SDS_NO_REBOUND_SPENT=1 turns it off.
function reboundStaysSpent() {
  return process.env.SDS_NO_REBOUND_SPENT !== "1";
}

function swingAlreadyHitVictim(frames, frameNumber, victimIndex, otherIdx, characterName) {
  // Two bodies share this index. Nana repeats Popo's attack a few frames
  // behind him, so a second hit on the same victim is exactly what a real
  // Ice Climbers swing produces. Measured: treating them like anyone else
  // wrongly spent 66 correct attributions, including three held victims the
  // grab branch then credited to the grabber.
  if (characterName === "Ice Climbers") return false;
  // The most recent earlier hit on this victim credited to this player.
  let hitFrame = null;
  for (let t = frameNumber - 1; t > frameNumber - SPENT_LOOKBACK; t--) {
    const victim = frames[t]?.players[victimIndex]?.post;
    const victimBefore = frames[t - 1]?.players[victimIndex]?.post;
    if (victim && victimBefore && hitDamage(victim, victimBefore) > 0 && victim.lastHitBy === otherIdx) {
      hitFrame = t;
      break;
    }
  }
  if (hitFrame === null) return false;
  const hitWith = frames[hitFrame]?.players[otherIdx]?.post;
  // A throw damages the thrown player outside any hitbox window, and can do
  // so in more than one step, so the one-hit reasoning doesn't apply.
  if (!hitWith || THROW_STATES.includes(hitWith.actionStateId)) return false;
  const windows = getMoveHitFrameWindows(characterName, hitWith.actionStateId);
  if (!windows.length) return false;
  // Only a single-window move is one hitbox for its whole window. Multi-hit
  // moves refresh their hitboxes, and not always where the frame data puts
  // the windows: Mario's Up B connected on counters 8, 9 and 11 — twice
  // inside its listed 8-9 window, and once at 11, where the frame data lists
  // no window at all.
  // A move whose windows run back to back — a clean hit, then
  // a late one — is one hitbox across them too, when its late hitboxes take
  // over the clean ones' list of who they've hit, as ftColl_800768A0
  // (src/melee/ft/ftcoll.c) has a hitbox spawned while one of its group is
  // still out do. A move's script can start a new group or clear the list
  // instead, and the frame data doesn't show which, so only moves the replays
  // show never hitting a player twice in one swing are read this way
  // (isOneHitListMove) — Sheik's neutral aerial isn't one. Sheik's back aerial,
  // 4-7 then 8-19, already spent on a Falco, stayed a suspect when Marth's
  // forward smash hit him and took the credit. Measured: 5 labelled hits right
  // over the first 200 replays, one of them wrong before, and a wrong answer
  // left open; 3 over replays 401-600; nothing broken or lost on either.
  const span =
    windows.length > 1 && isOneHitListMove(characterName, hitWith.actionStateId)
      ? { totalFrames: windows[0].totalFrames, start: Math.min(...windows.map((w) => w.start)), end: Math.max(...windows.map((w) => w.end)) }
      : null;
  const single = windows.length === 1 ? windows[0] : span;
  const inSingle = (counter) => {
    if (!single) return false;
    const f = counter % single.totalFrames;
    return f >= single.start && f <= single.end;
  };
  let knockedOut = false;
  for (let t = hitFrame + 1; t <= frameNumber; t++) {
    const now = frames[t]?.players[otherIdx]?.post;
    const before = frames[t - 1]?.players[otherIdx]?.post;
    if (!now || !before) return false;
    const inDamage = inRange(now.actionStateId, DAMAGE_RANGE);
    if (knockedOut) {
      // Out of hitstun and acting again before the tick: could be a new hitbox.
      if (!inDamage) return false;
      continue;
    }
    if (inDamage) {
      knockedOut = true;
      continue;
    }
    // A clank's recoil is not a new action: ReboundStop and Rebound carry no hitbox
    // (ownFreezePossible), and the swing they interrupt has already hit. Two fighters swinging
    // at one victim from either side can clank over them on the frame the second one's hit
    // lands -- two Sheik forward tilts on a sleeping Jigglypuff, a Marth's and a Peach's down
    // smashes -- and both recoil; the one whose swing landed the frame before is still spent.
    if (reboundStaysSpent() && REBOUND_STATES.includes(now.actionStateId)) continue;
    // A new action can carry its own hitbox — Mario's dair spent on the
    // victim, then his landing hitting them on its first frame.
    if (now.actionStateId !== hitWith.actionStateId || now.actionStateCounter < before.actionStateCounter) return false;
    const sameHitbox =
      now.actionStateCounter === hitWith.actionStateCounter || (inSingle(hitWith.actionStateCounter) && inSingle(now.actionStateCounter));
    if (!sameHitbox) return false;
  }
  return true;
}

// Hitlag that started on this frame, not hitlag left over and counting down.
function freshHitlag(now, before) {
  return !!now && now.hitlagRemaining != null && now.hitlagRemaining > 0 && !noFreshHitlag(now, before ?? {});
}

// When a hitbox connects, Melee freezes its owner as well as the fighter it
// hit, on that same frame: ftCo_Damage.c sets the attacker's hitlag with
// ftCommon_CalcHitlag (src/melee/ft/ftcommon.c) from the damage just applied
// to the victim, as the victim's own is set. So a player whose own hitlag
// starts on the damage frame, without
// their having taken damage on it, has just connected with something, and a
// player with none has connected with nothing — nothing of their own body,
// anyway: a projectile doesn't freeze whoever fired it. Either climber of an
// Ice Climbers pair can be the one frozen. Null where it can't be told: replays
// from before Slippi 3.8.0 record no hitlag, and a player hit on the same frame
// is frozen by that hit regardless — as is a thrower when somebody hits the
// player they're throwing, which knocks them out of the throw into a damage
// animation, frozen for as long as the hit's victim, with no damage. A shield
// that's hit freezes whoever holds it up, too, and a held player who's hit
// freezes whoever is holding them; neither is a hit of their own. Over the
// first 400 replays, a shielder in shield stun was the frozen bystander beside
// a victim at least 454 times (scripts/probe-attacker-freeze.mjs).
//
// An earlier rule that credited whoever was frozen alongside the victim scored
// 11.8% and was deleted (NOTABLE-FINDS.md). It read hitlag left over from an
// earlier hit as a new one, and a second victim of the same attack as its
// attacker; this reads neither.
function connectedThisFrame(frames, frameNumber, playerIdx) {
  const now = frames[frameNumber]?.players[playerIdx]?.post;
  const before = frames[frameNumber - 1]?.players[playerIdx]?.post;
  if (!now || !before || now.hitlagRemaining == null || hitDamage(now, before) > 0) return null;
  if (!ownFreezePossible(now.actionStateId)) return null;
  if (freshHitlag(now, before)) return true;
  const nana = frames[frameNumber]?.followers?.[playerIdx]?.post;
  const nanaBefore = frames[frameNumber - 1]?.followers?.[playerIdx]?.post;
  if (nana && nanaBefore && !(hitDamage(nana, nanaBefore) > 0) && ownFreezePossible(nana.actionStateId) && freshHitlag(nana, nanaBefore)) return true;
  return false;
}

// Whether a fresh freeze in this state could be the player's own hit landing:
// not in a damage animation, not shielding, not recoiling from a clank
// (ReboundStop and Rebound, states 237 and 238: two attacks that collide
// freeze both players without either landing — a sword can clank with one
// opponent's attack while hitting the other), and not holding someone without
// pummelling or throwing them.
const REBOUND_STATES = [0xed, 0xee];
function ownFreezePossible(state) {
  if (inRange(state, DAMAGE_RANGE) || inRange(state, GUARD_RANGE) || REBOUND_STATES.includes(state)) return false;
  return !(inRange(state, GRABBING_RANGE) && state !== PUMMEL_STATE && !THROW_STATES.includes(state));
}

// Did this player's own fresh freeze on this frame (or Nana's) come from the
// same damage as the victim's fresh hitlag? Melee computes both with
// ftCommon_CalcHitlag (src/melee/ft/ftcommon.c): (int)((int)(dmg * x198 +
// x19C) * mul), and that again times x1A0 for a fighter in Squat or
// SquatWait; the attacker's is the same call with the damage applied to the
// victim, their own motion state and their own multiplier (ftCo_Damage.c). So
// the two are equal, unless the victim was crouching, which only shortens
// theirs. Multipliers that differ between the two match neither, which leaves
// the choice to whatever is asked next.
const SQUAT_STATES = [0x27, 0x28]; // Squat, SquatWait
// The crouch a hit resolves in (SDS_NO_CROUCH_AT_HIT=1 turns it off). The freeze is cut by x1A0 and
// the knockback by kb_squat_mul for the same two motion states, Squat and SquatWait, read when the
// hit resolves (ftcommon.c and ftCo_Damage.c at 79b13a3) -- a state the fighter's interrupt sets on
// the hit's own frame from that frame's inputs, so the frame before does not show it either way.
// Both are read off post.crouchedAtHit (src/knockback.mjs, attachCrouchAtHit) wherever the replay's
// pre-frames were read, and off the frame before, over the two states, where they were not. The
// rules read the freeze's off the frame before and the knockback's through SquatRv as well, which
// is what SDS_NO_CROUCH_AT_HIT=1 restores; the replays agree with the decomp on SquatRv, every
// victim in it launched and froze in full (scripts/probe-crouch-at-hit.mjs).
//
// Measured as SDS_EXPERIMENTS=crouch-at-hit (9 Oct 2026, at 901df0f), every answer compared
// (scripts/diff-answers.mjs):
//
//   labelled hits     197399 right, 37 wrong, 89 open   ->  197403, 35, 87   broken, flinchless unchanged
//   replays 1-600     92228, 22, 60 open                ->  92229, 21, 60
//   older, past 600   523023, 146, 355 open             ->  523024, 146, 354
//
// 17 answers changed, every one checked on its frames: three errors fixed and three open hits
// answered, none broken, eleven the same player by another method -- all of them the two-hit
// rules, and each a crouch the hit's frame entered (the stick held down from Wait, a Walk or
// RunBrake, among them a tech and a landing ending into Wait), left (a smash fired off the C-stick,
// an attack, a jump, the stick released), or a victim in SquatRv. Among the errors the one
// resolveViaTwoHitLaunch had made since it was built (20250413T191620 f5020, below). Measured alone,
// the knockback's crouch over the two states with the frame before still read
// (SDS_EXPERIMENTS=crouch-two-states) changed no answer of 208,181; it was folded in.
function crouchAtHit() {
  return process.env.SDS_NO_CROUCH_AT_HIT !== "1";
}
function freezeCrouched(victimNow, victimWas) {
  if (crouchAtHit() && victimNow?.crouchedAtHit != null) return victimNow.crouchedAtHit;
  return SQUAT_STATES.includes(victimWas?.actionStateId);
}
function knockbackCrouched(victimNow, victimWas) {
  if (!crouchAtHit()) return inRange(victimWas?.actionStateId, CROUCH_CANCEL_STATES);
  if (victimNow?.crouchedAtHit != null) return victimNow.crouchedAtHit;
  return SQUAT_STATES.includes(victimWas?.actionStateId);
}
// What an electric hitbox multiplies the victim's freeze by, and only the
// victim's. ftcoll.c swaps p_ftCommonData->x1A4 into the victim's own
// x1960_vibrateMult when the element is electric, and both sides' freezes come
// out of ftCommon_CalcHitlag against their own multiplier, so the attacker's
// is untouched (see moveCouldBeElectric in src/framedata.mjs). The decomp does
// not give x1A4's value, so it was measured: over 799 games outside both
// scored slices, 7,685 hits from moves with an electric hitbox, the victim's
// freeze is floor(the attacker's x 1.5) on every one that is not simply equal
// -- 3 to 4, 4 to 6, 5 to 7, 6 to 9, 7 to 10, 8 to 12, 9 to 13, 10 to 15, with
// no other pairing appearing anywhere in the sample. Non-electric moves freeze
// both alike, on 89,687 hits, the exceptions being the crouch multiplier
// below.
const ELECTRIC_HITLAG = 1.5;

function freezeMatchesVictimHitlag(frames, frameNumber, playerIdx, victimNow, victimBefore, characterByIndex) {
  const victimHitlag = victimNow?.hitlagRemaining;
  if (victimHitlag == null) return false;
  const crouched = freezeCrouched(victimNow, victimBefore);
  for (const group of ["players", "followers"]) {
    const now = frames[frameNumber]?.[group]?.[playerIdx]?.post;
    const before = frames[frameNumber - 1]?.[group]?.[playerIdx]?.post;
    if (!now || !before || hitDamage(now, before) > 0 || !freshHitlag(now, before)) continue;
    // TWO MULTIPLIERS COMPOSE, and this is why "shorter" is right and the exact crouch
    // value is not. ftCommon_CalcHitlag reads, from ftcommon.c:
    //
    //     tmp    = dmg * x198 + x19C                 // dmg / 3 + 3
    //     result = (int)(tmp * mul)                  // the fighter's own multiplier
    //     if msid is Squat or SquatWait:
    //         result = (int)(result * x1A0)          // a SECOND truncation, 2/3
    //
    // So a crouching victim's shortening is not folded into `mul`; it is applied after it,
    // and truncated again. For a crouching victim hit by an ELECTRIC move both happen:
    // an attacker who froze 5 gives a base in [5,6), electric takes that to
    // (int)(base * 1.5) = 7, and crouch takes 7 to (int)(7 * 2/3) = 4.
    //
    // That is the 5 -> 4 pairing the bare crouch multiplier called impossible, and the
    // composition predicts every crouched row in the residue exactly:
    // 5 -> 4 (12 pairings, 10 crouched), 7 -> 6 (4, 2), 9 -> 8 (2, 2).
    // See scripts/probe-freeze-residue.mjs.
    //
    // Note the state set: the check is on the motion state being ftCo_MS_Squat or the one
    // after it, which is the two SQUAT_STATES above and not the three that crouch
    // CANCELLING covers (CROUCH_CANCEL_STATES in knockback.mjs). Two mechanics, two sets.
    // SUPERSEDED (9 Oct 2026): crouch cancelling reads the same two states at the same moment
    // (ftCo_Damage_CalcKnockback, kb_squat_mul), and every victim in SquatRv the frame before
    // launched in full (scripts/probe-crouch-at-hit.mjs) -- see freezeCrouched above.
    //
    // "Shorter" rather than the exact multiplier, and that is now a decision rather
    // than an approximation. A crouching victim's freeze is multiplied by
    // p_ftCommonData->x1A0, read first-hand off the disc at exactly 0.666667
    // (scripts/read-ftcommondata.mjs, on a read whose self-check lands +128 at
    // 0.500000 and +1A4 at 1.500000 -- the two constants this project had only ever
    // measured from replays). So the temptation is to demand
    // floor(the attacker's x 2/3).
    //
    // The measured pairing table backs the multiplier and refuses the tightening at the
    // same time (reference/freeze-pairing.json). Every shorter pairing with a crouched
    // majority is exactly it -- 7 to 4, 6 to 4, 5 to 3, 4 to 2, 8 to 5, 3 to 2 -- which
    // is the mechanic confirmed. But 5 to 4 occurs on 28 pairings of which 19 are
    // crouched, and floor(5 x 2/3) is 3, so the bare multiplier calls a pairing that
    // happens 19 times impossible. The composition at the top of this comment is what was
    // on those -- electric first, then the crouch truncation, which predicts every
    // crouched row of probe-freeze-residue.mjs's sample -- so an exact test would have to
    // model both, and the looser one already tolerates them.
    //
    // Measured either way over the whole collection: identical. freeze 593/2, every
    // labelled hit 197253/86, 225 left open, on both arms. So this costs nothing today
    // and the exact form would only narrow what the rule tolerates tomorrow.
    if (now.hitlagRemaining === victimHitlag || (crouched && victimHitlag < now.hitlagRemaining)) return true;
    // The same hit, counted out differently on each side. Equal is still
    // allowed above, because a state whose hitboxes disagree -- Falcon's knee
    // is electric on two of four, the rest being the sourspot -- can land
    // either kind, and which one connected is not recorded. 6.2% of electric
    // moves' hits froze both alike, which is that.
    //
    // Kept, on a full-corpus A/B rather than on the mechanism being right.
    // Both held-out sets are too small to see this branch decide anything --
    // it fires about twice per 200 games -- so it was measured over every
    // doubles replay on the drive, the 1,203 of 5,362 that Slippi 3.16.0 or
    // later recorded and so carry an attack-instance record to score against.
    // With it: broken 7,168/3. Without it: 7,167/4. Nothing else moves, in
    // either direction -- labelled 197,047/96 and flinchless 3,455/5 on both
    // arms, and a hit-by-hit diff of the two error lists shows one entry that
    // is wrong only with the branch off and not a single one that is wrong
    // only with it on. So it costs nothing and earns one hit.
    //
    // That hit, in full, because a rule this cheap deserves to be understood
    // rather than kept on a number: Game_20260629T194055 f821. A Ganondorf
    // held by a Pikachu that is pummelling him, 6.9 away, takes 2.02 while the
    // Pikachu's partner Fox shines him from 13.4 -- state 360, five damage and
    // an electric hitbox on the disc, halved to the Ganondorf because Fox is
    // not the one holding him. Both the Pikachu and the Fox are frozen 3. The
    // Ganondorf is frozen 4, which is floor(3 x 1.5) and cannot be the pummel.
    // With this branch resolveViaFoxSpecialHitbox confirms the Fox (its count
    // is the one that moves, 31 against 30); without it the grab pairing takes
    // the nearer player and gives the hit to the Pikachu.
    if (process.env.SDS_NO_ELECTRIC === "1") continue;
    const name = group === "followers" ? FOLLOWER_NAME : infoFor(characterByIndex?.get(playerIdx))?.name;
    if (name && victimHitlag === Math.floor(now.hitlagRemaining * ELECTRIC_HITLAG) && moveCouldBeElectric(name, now.actionStateId)) return true;
  }
  return false;
}

// Is this player frozen by a hit of their own — their hitlag starting on this
// frame, or counting down from a frame it started on without their being hit?
// A hitbox stays out while its owner is frozen and can catch a second player
// a frame or more after the first. Reading only a freeze that starts on the
// damage frame, the freeze veto lost 27 right answers over the first 400
// replays, and the four melee ones looked at were all a second victim hit
// while the attacker was still frozen from the first: a Jigglypuff forward
// aerial that caught Marth and then Mario a frame later, a Fox up tilt through
// both Foxes, a Peach neutral aerial. False if they're neither frozen nor hit;
// null where it can't be told, as for connectedThisFrame.
const OWN_HITLAG_LOOKBACK = 40;
function ownHitlag(frames, frameNumber, playerIdx) {
  const leader = frozenByOwnHit(frames, frameNumber, playerIdx, "players");
  if (leader === true) return true;
  const nana = frames[frameNumber]?.followers?.[playerIdx] ? frozenByOwnHit(frames, frameNumber, playerIdx, "followers") : false;
  if (nana === true) return true;
  return leader === null || nana === null ? null : false;
}

function frozenByOwnHit(frames, frameNumber, playerIdx, group) {
  const post = (t) => frames[t]?.[group]?.[playerIdx]?.post;
  const now = post(frameNumber);
  const before = post(frameNumber - 1);
  if (!now || !before || now.hitlagRemaining == null || hitDamage(now, before) > 0) return null;
  if (!ownFreezePossible(now.actionStateId)) return null;
  if (now.hitlagRemaining <= 0) return false;
  // Back through the countdown to the frame this freeze started.
  for (let t = frameNumber; t > frameNumber - OWN_HITLAG_LOOKBACK; t--) {
    const cur = post(t);
    const prev = post(t - 1);
    if (!cur || !prev || prev.hitlagRemaining == null || hitDamage(cur, prev) > 0) return null;
    if (freshHitlag(cur, prev)) return ownFreezePossible(cur.actionStateId) ? true : null;
  }
  return null;
}

// A phantom hit — a hitbox that only just reaches a hurtbox, closer than a
// common-data distance (ftColl_80076ED8 in src/melee/ft/ftcoll.c:
// coll_distance below p_ftCommonData->x7A8) — deals half damage (0.5f * dmg)
// with no knockback and logs the damage rather than applying it; the replays
// show it freezing the fighter it hits but not its owner, and the damage
// landing when that freeze runs out.
// So that damage lands on a frame no hitbox touched, a whole freeze after the
// attack: a Marth down smash froze a Sheik for 4 frames without moving her
// percent, and the 5.50 — half its 11 — came on the frame she thawed. Read
// there, move timing looks at the attack four or five frames late; this
// reads it on the frame the freeze began instead, with the damage doubled
// back. That frame must have carried no damage of its own, or only a throw's
// release, which lands without freezing anyone (see resolveViaThrowRelease) — anything
// else froze the victim itself, and the damage now is a laser or a tick that
// happened to land as the freeze ran out. Nor can the victim have hit
// anybody there: then the freeze was their own.
//
// Over the first 400 replays, 68 labelled hits landed that way — as a freeze
// that began without damage ran out, credited to whoever the game credited
// when it began — against 3 credited to someone else
// (scripts/probe-deferred-damage.mjs). Measured as built: 2 labelled hits
// right over the first 400 replays and 2 over replays 401-600, nothing else
// changed. Most phantom hits were already right by chance, the attacker still
// in the same move a few frames on; the 55% damage floor (minimumDamage)
// takes those chance answers away, and this gives them back for the right
// reason.
// Whether a player's own attack landed on this frame though they took damage on it: somebody within
// reach frozen fresh, either hurt with this player named, or in shield stun -- and this player in a
// state their own hit can land from.
function ownAttackLanded(frames, frameNumber, playerIdx, playerIndices) {
  const me = frames[frameNumber]?.players[playerIdx]?.post;
  if (!me || !ownFreezePossible(me.actionStateId)) return false;
  return playerIndices.some((j) => {
    if (j === playerIdx) return false;
    const p = frames[frameNumber].players[j]?.post;
    const w = frames[frameNumber - 1]?.players[j]?.post;
    if (!p || !w || !freshHitlag(p, w)) return false;
    if (Math.hypot(p.positionX - me.positionX, p.positionY - me.positionY) > MOVE_HIT_FRAME_RADIUS) return false;
    return (hitDamage(p, w) > 0 && p.lastHitBy === playerIdx) || inRange(p.actionStateId, GUARD_RANGE);
  });
}
function resolveViaPhantomHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  // Only on the freeze's last frame, 1 -> 0, and not anywhere in the
  // countdown. Allowing the rest of it was tried, for the case where the same
  // swing freezes its victim by really hitting somebody else and the phantom's
  // half damage then lands partway through a freeze it did not start -- a Marth
  // fair catching a Captain Falcon and phantoming the Falco lying beside him for
  // 4.50, exactly half its 9, three frames into a five-frame freeze. It answers
  // that one on both held-out sets and costs three labelled hits doing it, and
  // takes this rule off 100%: 21 right and 0 wrong becomes 22 and 2 over games
  // 2100-2800, 10 and 0 becomes 10 and 1 over games 1700-1999. The narrow
  // condition is the reason the rule is never wrong.
  // Or the freeze running out on a frame the victim's own attack, resumed, lands and freezes them
  // again (the residue ledger's 20250421T204010 f4572, a Captain Falcon's up aerial landing on a Sheik
  // as half her neutral aerial landed on him, and 20260711T161929 f7488, a Marth's forward aerial on a
  // shield as half a Jigglypuff's back aerial landed on him; OUTSTANDING.md section 2).
  //
  // Measured as SDS_EXPERIMENTS=phantom-refreeze (10 Oct 2026; .cache/full-prf, .cache/precision-*-prf.txt),
  // every answer compared: flinchless 3,473 / 1, 11 open -> 3,475 / 1, 9 open, those two answered right
  // and one right answer moved here from the trade rule; labelled, broken, replays 1-600 and the older
  // replays unchanged, answer for answer. SDS_NO_PHANTOM_REFREEZE=1 turns it off.
  const refreeze = !!now && !!before && process.env.SDS_NO_PHANTOM_REFREEZE !== "1" && before.hitlagRemaining === 1 && freshHitlag(now, before) && ownAttackLanded(frames, frameNumber, victimIndex, playerIndices);
  if (!now || !before || (now.hitlagRemaining !== 0 && !refreeze) || before.hitlagRemaining !== 1 || !(hitDamage(now, before) > 0)) return null;
  const doubled = hitDamage(now, before) * 2;
  // Back through the countdown to the frame this freeze began.
  let start = frameNumber - 1;
  for (;;) {
    const cur = frames[start]?.players[victimIndex]?.post;
    const prev = frames[start - 1]?.players[victimIndex]?.post;
    if (!cur || !prev || prev.hitlagRemaining == null || start <= frameNumber - OWN_HITLAG_LOOKBACK) return null;
    if (freshHitlag(cur, prev)) break;
    start--;
  }
  const victimThen = frames[start].players[victimIndex].post;
  const victimBefore = frames[start - 1].players[victimIndex].post;
  // Only a throw's own release may share that frame, and only as much damage
  // as the release itself deals: allowing any damage on a thrown player's
  // frame took a Fox's 1.82 back-throw laser, landing as a 20% hit's freeze
  // ran out, and gave it to another Fox mid-move.
  if (hitDamage(victimThen, victimBefore) > 0) {
    const pair = PAIRS[victimBefore.actionStateId];
    const throwers = pair ? playerIndices.filter((i) => i !== victimIndex && pair.attackerStates.includes(frames[start - 1].players[i]?.post?.actionStateId)) : [];
    if (throwers.length !== 1) return null;
    const info = infoFor(characterByIndex.get(throwers[0]));
    const release = info ? getThrowReleaseDamage(info.name, frames[start - 1].players[throwers[0]].post.actionStateId) : null;
    if (release === null || hitDamage(victimThen, victimBefore) > release + 0.01) return null;
  }
  const others = playerIndices.filter((i) => i !== victimIndex);
  // Somebody beside the victim hit, or hit on their shield, as the freeze began: the victim's damage-free freeze may be
  // their own attack landing on them. Not for a victim in a damage state the frame before, who had no attack out -- a
  // thrown body aside, which carries a hitbox of its own (resolveViaThrownBody). 20261001T215052 f6368: a Sheik's down
  // smash took a Falco for 13.00 and phantomed the tumbling Fox beside him, who froze 5 without damage and took 6.50 as
  // the freeze ran out, the record naming the Sheik; the guard turned it down, and move timing gave it to a Fox 20 units
  // off. Counted first, the rule alone on every hurt victim of the scoreable replays and the second set
  // (.cache/debug/phantom-guard.mjs, 24 Oct 2026): seven open hits answered, every one the record's, and no answer
  // turned wrong. Measured (SDS_EXPERIMENTS=phantom-hurt-victim, beside phantom-clank and tip-beam, .cache/full-ptx
  // against .cache/full-sbx, both scored sets and the older replays, every answer compared, each changed answer re-run
  // under each alone, .cache/debug/attribute.mjs; 24 Oct 2026): with phantom-clank, f6368 fixed; alone, an open hit
  // answered over the older replays (20230102T164525 f2672), the record's, and seventeen answers moved here from exact
  // damage, the same player each -- fourteen right, six over the scoreable replays and eight over the older ones, and
  // three with no truth to score; nothing anywhere turned wrong or open. SDS_NO_PHANTOM_HURT_VICTIM=1 turns it off.
  const unarmed = process.env.SDS_NO_PHANTOM_HURT_VICTIM !== "1" && inRange(victimBefore.actionStateId, DAMAGE_RANGE) && throwerOf(frames, start, victimIndex, playerIndices) == null;
  for (const otherIdx of others) {
    const other = frames[start].players[otherIdx]?.post;
    const otherBefore = frames[start - 1].players[otherIdx]?.post;
    if (!other || !otherBefore) continue;
    const near = Math.hypot(other.positionX - victimThen.positionX, other.positionY - victimThen.positionY) <= MOVE_HIT_FRAME_RADIUS;
    if (near && freshHitlag(other, otherBefore) && (hitDamage(other, otherBefore) > 0 || inRange(other.actionStateId, GUARD_RANGE)) && !unarmed) return null;
  }
  const candidates = others.filter((otherIdx) => {
    const other = frames[start].players[otherIdx]?.post;
    const info = infoFor(characterByIndex.get(otherIdx));
    if (!other || !info) return false;
    const dist = Math.hypot(other.positionX - victimThen.positionX, other.positionY - victimThen.positionY);
    // An attacker whose move clanked as it landed shows the rebound on the frame, not the move: read them at the state
    // before, one frame on, as the two-source split reads one (counterOneFrameOn). f6368's Sheik, above: her down smash
    // on its frame 5, its 13 halved, and ReboundStop on the frame it landed. Measured beside the guard's reading, above:
    // f6368 fixed with it, and nothing changed by it alone. SDS_NO_PHANTOM_CLANK=1 turns it off.
    const otherWas = frames[start - 1]?.players[otherIdx]?.post;
    if (process.env.SDS_NO_PHANTOM_CLANK !== "1" && otherWas && REBOUND_STATES.includes(other.actionStateId) && !REBOUND_STATES.includes(otherWas.actionStateId)) {
      const was = { ...otherWas, actionStateCounter: counterOneFrameOn(otherWas) };
      if (dist <= Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(info.name, was.actionStateId) ?? 0) && isOnHitFrame(info.name, was)) {
        const range = moveDamageRangeOn(info.name, was);
        if (!(range && (doubled < minimumDamage(range, false) || doubled > range.max * MOVE_DAMAGE_CEILING))) return true;
      }
    }
    for (let k = 0; k <= MOVE_TIMING_LOOKBACK; k++) {
      const past = frames[start - k]?.players[otherIdx]?.post;
      // As far as the move reaches (see resolveViaMoveHitFrame).
      if (!past || dist > Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(info.name, past.actionStateId) ?? 0) || !isOnHitFrame(info.name, past)) continue;
      const range = moveDamageRangeOn(info.name, past);
      if (range && (doubled < minimumDamage(range, false) || doubled > range.max * MOVE_DAMAGE_CEILING)) continue;
      return true;
    }
    return false;
  });
  return candidates.length === 1 ? { index: candidates[0], method: "phantom" } : null;
}

// Which way the hit sent them was tried and deleted. The replays carry the
// knockback the attack imparted (post.selfInducedSpeeds.attackX), and a hit
// does send its victim away from whoever landed it — 92.94% of 107,758
// labelled hits over 800 replays, rising to 97.4% only beyond 50 units apart,
// which is nearly all of the way to a signal and not the rest of it. Taken as
// a way of telling two candidates apart it fixed one error over the 497
// tuning games (two players clanked, and the victim flew away from one of
// them), changed nothing at all over 700 of them, and cost a right answer
// over the first 200 replays, where the truth was a Sheik mid-throw — a
// thrown player's motion comes from the throw, not from being knocked away.
// Asked after the other ways of narrowing candidates down it did nothing
// whatever, since those pick wrongly with confidence rather than giving up.
// Wrong one hit in fourteen is below anything else the rules here lean on.
function resolveViaMoveHitFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  // Candidates there only through an attack that clanked on this frame (see
  // the clank rule below).
  const clankProjected = new Set();
  const frame = frames?.[frameNumber];
  const victimPost = frame?.players[victimIndex]?.post;
  if (!victimPost) return null;
  // A victim in somebody's hands is a special case for the closeness veto
  // below. Whoever has hold of them is by definition the nearest player, but
  // holding is not hitting — so letting their proximity veto a real striker is
  // how the grabber ends up wrongly credited for a partner's aerial. Measured:
  // every remaining mis-attribution in the grab branch was exactly this.
  //
  // Being thrown counts, and used not to. A thrower is as certainly the
  // nearest player as a holder, and throwing is no more hitting than holding
  // is — the release has rules of its own further down. The one broken hit
  // left over the held-out games after the thrown branch started asking this
  // rule at all was a Falcon's nair landing for 3.26 on a Samus 19.9 units
  // away, mid-throw in a Sheik's hands 3.7 units away: the nair matched its
  // own late window and the Falcon's record of landing it had just flipped,
  // and the Sheik vetoed him on distance anyway. GRABBING_RANGE already runs
  // to THROW_DOWN, so the throw states were always on the other side of this
  // test; only the victim's half was too narrow.
  //
  // This widening was taken out once and put back, and how that happened is
  // worth more than the line itself. Over held-out games 2100-2800 the run
  // carrying it had five broken-hit errors of one shape: with the thrower no
  // longer able to veto, a nearby aerial won move timing and took a throw's
  // own release off the player throwing it -- Peach's forward throw for 7.28
  // and 5.88, Falco's for 9.46 and 8.50, Falcon's for 8.92, each credited to
  // somebody 13 to 18 units away while the thrower stood 6 to 9 units away.
  // Re-running those exact frames with the widening removed turned all five
  // right. That looked conclusive, and it was reverted.
  //
  // It was not conclusive. The five came out of instance-errors.json, which
  // lists only what the run got wrong, so re-checking them can find cases the
  // revert fixes and cannot find cases the revert breaks -- and the full
  // re-measure afterwards put the broken hits at 22 wrong where the widening
  // had them at 20. Move timing did make four fewer errors without it; the
  // throw pairing made six more, on frames that had been right all along and
  // so appeared in no error list. The widening is worth +2 over 3,809 broken
  // hits there and +1 over 1,628 at games 1700-1999, and it stays.
  //
  // The general form, since this file has been caught by it before in other
  // clothes: a probe over the errors of one revision is one-directional
  // evidence. It measures what a change repairs and is structurally blind to
  // what it costs. Only a full re-measure of both revisions can net them, and
  // no amount of frame-by-frame certainty about the cases you can see
  // substitutes for the ones you cannot.
  const victimInSomebodysHands = inRange(victimPost.actionStateId, HELD_RANGE) || THROWN_STATES.includes(victimPost.actionStateId) || victimPost.actionStateId === CAPTURE_CAPTAIN;
  const prevVictimPost = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  // Held when the hit landed, for the damage check: anyone but the holder
  // deals a held player reduced damage (see HELD_DAMAGE_SCALE) — a player
  // being thrown too, and one grabbed on this very frame. Not a thrown player
  // let go on this frame by a thrower still in the throw and unhurt, though:
  // that damage is the throw's own release, which nobody's attack cut short.
  // Scaled anyway, a Sheik up throw's 2% release on her thrown Jigglypuff
  // passed for half of the other Sheik's back aerial.
  const thrownPair = prevVictimPost && THROWN_STATES.includes(prevVictimPost.actionStateId) ? PAIRS[prevVictimPost.actionStateId] : null;
  const letGoByThrow =
    !!thrownPair &&
    !THROWN_STATES.includes(victimPost.actionStateId) &&
    playerIndices.some((otherIdx) => {
      if (otherIdx === victimIndex) return false;
      const was = frames[frameNumber - 1]?.players[otherIdx]?.post;
      const is = frame.players[otherIdx]?.post;
      return !!was && !!is && thrownPair.attackerStates.includes(was.actionStateId) && is.actionStateId === was.actionStateId && !(hitDamage(is, was) > 0);
    });
  // Donkey Kong's shoulders count. A player he is carrying takes the same
  // halved damage from anybody who is not him that a grabbed player does --
  // resolveViaExactDamage has always included them and this did not, so a
  // Jigglypuff back aerial dealing a carried Marth 5.46, which is its 12
  // staled and halved, was weighed against the unhalved 6.6 floor and refused.
  const victimWasHeld =
    (prevVictimPost ? inRange(prevVictimPost.actionStateId, HELD_RANGE) || carried(prevVictimPost.actionStateId) || prevVictimPost.actionStateId === CAPTURE_CAPTAIN || commandCaptured(prevVictimPost.actionStateId) || (!!thrownPair && !letGoByThrow) : false) ||
    inRange(victimPost.actionStateId, HELD_RANGE) ||
    carried(victimPost.actionStateId) ||
    victimPost.actionStateId === CAPTURE_CAPTAIN ||
    commandCaptured(victimPost.actionStateId);
  // A hitbox really connected with the victim on this frame: they froze.
  const victimFroze = prevVictimPost ? freshHitlag(victimPost, prevVictimPost) : false;
  // Every hitbox that connects freezes the fighter it hits, so it's tempting
  // to rule move timing out of any damage that started no new hitlag — a
  // laser's, a release's. Tried and dropped: over the first 400 replays that
  // lost 59 right answers against 2 fixed and 2 broken, and over replays
  // 401-600 it lost 32 with none fixed. A hit landing while the victim is
  // still frozen from the one before can reset their hitlag to exactly the
  // value the countdown was about to reach — Fox's multi-hit aerials and his
  // Shine do it constantly — and a phantom hit's damage lands with no freeze
  // of its own.
  const damage = prevVictimPost ? hitDamage(victimPost, prevVictimPost) : null;
  const others = playerIndices.filter((i) => i !== victimIndex);
  const candidates = others.filter((otherIdx) => {
    const other = frame.players[otherIdx]?.post;
    if (!other) return false;
    const dx = other.positionX - victimPost.positionX;
    const dy = other.positionY - victimPost.positionY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const info = infoFor(characterByIndex.get(otherIdx));
    if (!info) return false;
    // A move reaches as far as it has been seen to connect (getMoveReach), and
    // never less than MOVE_HIT_FRAME_RADIUS: a Marth forward smash lands from
    // 42 units. Measured: 301 labelled hits right over the first 200 replays
    // that nothing had answered, and 2 wrong answers withdrawn, for one right
    // answer left open — a three-way exchange on one frame, where a Marth
    // forward smash 42 units off, landing on someone else, became a second
    // suspect; on replays 401-600, 265 more right, nothing broken or lost.
    const reach = (state) => Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(info.name, state) ?? 0);
    const heldByAnother = victimWasHeld && !inRange(frames[frameNumber - 1]?.players[otherIdx]?.post?.actionStateId ?? -1, GRABBING_RANGE);
    // What a holder launched on this frame could have added on top (holdTransfer).
    const transfer = damage === null ? null : holdTransfer(frame, frames[frameNumber - 1], victimIndex, playerIndices, characterByIndex, otherIdx);
    // A player already in a damage animation, and not hit on this frame, lost
    // whatever attack they had when that earlier hit landed, so looking back
    // into it can't explain a hit now. (Hit on this very frame, they're still
    // considered below.) A Fox tumbling from an earlier hit was made a
    // candidate by the lookback into his Firefox from before he was hit, then
    // won on proximity over the Marth who'd landed it. Measured: 5 labelled
    // hits right over the first 400 replays and 2 wrong answers left open, the
    // one right answer lost a phantom hit move timing had only matched by
    // chance (see resolveViaPhantomHit); over replays 401-600, 3 right and
    // nothing else changed.
    // The other climber, before anything else, and only ever as an extra
    // chance: every line below this block is untouched, and a slot with no
    // follower never enters it.
    //
    // A player slot can be two fighters. The climbers report Popo in the
    // player's post frame and Nana in the follower's, and everything here --
    // the distance, the reach, the action state, the move's damage -- is read
    // off Popo. Nana attacks on her own and the game credits the slot for what
    // she lands, so all four are being read off the wrong climber whenever the
    // hit was hers. Over the first 600 replays she is nearer the victim than
    // Popo on 244 of the 715 hits credited to a climbers slot, and on 38 of
    // them Popo is in a state that cannot attack at all.
    //
    // She has her own framedata entry, so her windows, damages and reach are
    // her own rather than Popo's.
    const nanaNow = frame.followers?.[otherIdx]?.post;
    if (nanaNow) {
      const nanaDist = Math.hypot(nanaNow.positionX - victimPost.positionX, nanaNow.positionY - victimPost.positionY);
      const nanaBefore = frames[frameNumber - 1]?.followers?.[otherIdx]?.post;
      const nanaLostIt = inRange(nanaNow.actionStateId, DAMAGE_RANGE) && !(nanaBefore && hitDamage(nanaNow, nanaBefore) > 0);
      if (!nanaLostIt) {
        const nanaReach = (state) => Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(FOLLOWER_NAME, state) ?? 0);
        for (let k = 0; k <= MOVE_TIMING_LOOKBACK; k++) {
          const past = frames[frameNumber - k]?.followers?.[otherIdx]?.post;
          if (!past || nanaDist > nanaReach(past.actionStateId) || !isOnHitFrame(FOLLOWER_NAME, past)) continue;
          const range = damage === null ? null : moveDamageRangeOn(FOLLOWER_NAME, past);
          if (range && !moveCouldDeal(damage, range, heldByAnother, chargedMax(range, frames, frameNumber - k, "followers", otherIdx, FOLLOWER_NAME, past.actionStateId), transfer)) continue;
          return true;
        }
      }
    }
    const beforeHere = frames[frameNumber - 1]?.players[otherIdx]?.post;
    if (inRange(other.actionStateId, DAMAGE_RANGE) && !(beforeHere && hitDamage(other, beforeHere) > 0)) return false;
    for (let k = 0; k <= MOVE_TIMING_LOOKBACK; k++) {
      const past = frames[frameNumber - k]?.players[otherIdx]?.post;
      if (!past || dist > reach(past.actionStateId) || !isOnHitFrame(info.name, past)) continue;
      // A move only explains this tick if it could have dealt it: a
      // 12%-hitbox move didn't produce a 1% tick, staled or not.
      const range = damage === null ? null : moveDamageRangeOn(info.name, past);
      if (range && !moveCouldDeal(damage, range, heldByAnother, chargedMax(range, frames, frameNumber - k, "players", otherIdx, info.name, past.actionStateId), transfer)) continue;
      return true;
    }
    // A player hit on this very frame is recorded in a damage animation, so
    // if their own attack connected on the same frame it never shows up on
    // an active frame at all — and doubles produces exactly that constantly:
    // the attacker's move lands on the victim while a third player's lands
    // on the attacker. Measured: in 40 of 42 errors whose credited attacker
    // was in hitstun on the tick, that attacker was invisible to every check
    // above. Their last pre-hit state, one frame on, is where their attack
    // actually was -- assumed, as the narrowing's window below assumes it.
    // Not where the state changed before the frame's collisions: an aerial
    // touching down in Fighter_procMap (priority 6) enters LandingAir or
    // Landing with every hitbox disabled before Fighter_procAttackColl (13)
    // runs (ftCo_AttackAir_Coll, ftColl_8007AFF8; read at 79b13a3 after the
    // review of 29 Oct 2026, how often not counted). And the hit-frame test
    // below asks the counter plus one, a frame too far for a fighter frozen
    // the frame before, whose counter stood still (counterOneFrameOn, which
    // the damage test below reads).
    const before = frames[frameNumber - 1]?.players[otherIdx]?.post;
    // A fighter whose attack clanked on this very frame is recorded already
    // recoiling (ReboundStop), which hides an attack that hit a bystander as
    // it clanked just the same; their last state before the clank, one frame
    // on, is where it was.
    const clankedNow = !!before && REBOUND_STATES.includes(other.actionStateId) && !REBOUND_STATES.includes(before.actionStateId);
    if (before && (hitDamage(other, before) > 0 || clankedNow)) {
      const projected = { actionStateId: before.actionStateId, actionStateCounter: before.actionStateCounter + 1 };
      if (dist <= reach(projected.actionStateId) && isOnHitFrame(info.name, projected)) {
        const range = damage === null ? null : moveDamageRangeOn(info.name, { actionStateId: projected.actionStateId, actionStateCounter: counterOneFrameOn(before) });
        if (!range || moveCouldDeal(damage, range, heldByAnother, chargedMax(range, frames, frameNumber - 1, "players", otherIdx, info.name, projected.actionStateId), transfer)) {
          if (!(hitDamage(other, before) > 0)) clankProjected.add(otherIdx);
          return true;
        }
      }
    }
    return false;
  });
  // A swing that already hit the victim, with no chance at a new hitbox
  // since, can't be what hit them now (see swingAlreadyHitVictim) — so it
  // neither counts as a candidate nor gets to veto one below. On its own
  // this fixed 133 of the 400-file chunk's hits and did not turn a single
  // correct attribution wrong or unresolved.
  const spent = new Set();
  for (const otherIdx of others) {
    const info = infoFor(characterByIndex.get(otherIdx));
    if (info && swingAlreadyHitVictim(frames, frameNumber, victimIndex, otherIdx, info.name)) spent.add(otherIdx);
  }
  let live = candidates.filter((otherIdx) => !spent.has(otherIdx));
  // A hitbox connected with the victim, so a candidate who isn't frozen by a
  // hit of their own didn't land it (see ownHitlag) — except the thrower on
  // the frame a throw lets go. A release freezes nobody on the throwing side,
  // but the thrown player can freeze on that frame all the same: their flying
  // body hits a bystander and freezes with them (see
  // resolveViaThrownCollision), or the throw's own hitbox lands a phantom hit
  // (a Jigglypuff forward throw froze its Pikachu for 4 frames while
  // Jigglypuff never froze). Vetoing throwers as well lost 4 labelled releases
  // over the first 400 replays and 2 over replays 401-600, and with the
  // thrower gone, gave a Sheik up throw's release to the other Sheik there.
  // Measured as built: over the first 400 replays 21 labelled hits went right
  // and 48 wrong answers were left open, none broken, and the one right answer
  // lost was a Peach turnip that move timing had credited to her forward tilt
  // by chance; over replays 401-600, 12 right and 14 wrong answers left open,
  // nothing lost.
  const throwingVictim = (otherIdx) => !!thrownPair && thrownPair.attackerStates.includes(frames[frameNumber - 1]?.players[otherIdx]?.post?.actionStateId);
  if (victimFroze) live = live.filter((otherIdx) => throwingVictim(otherIdx) || ownHitlag(frames, frameNumber, otherIdx) !== false);
  // Two attacks that clank freeze both fighters, each by its
  // own hitbox's damage — ftColl_8007699C in src/melee/ft/ftcoll.c and its
  // inlineA1 keep the larger of a fighter's own clanking damages — and a
  // clanking move still hits a bystander on that frame. The fighter who hit
  // the victim froze by the same damage the victim did
  // (freezeMatchesVictimHitlag). So among candidates where one is recoiling
  // from a clank, the one whose freeze matches the victim's landed the hit,
  // and a recoiling fighter whose freeze doesn't — frozen by its own move —
  // can't veto it below. Four of the 31 wrong answers over the first 200
  // replays were this, each credited to the nearer of the two: Mario's
  // forward tilt froze 6 with Fox's 6 as Jigglypuff, clanking with it, froze
  // 7 four and a half units from Fox. Measured: 11 labelled hits right over
  // the first 200 replays, the four clanks among them and 7 nothing had
  // answered, and 6 over replays 401-600, one of them wrong before; nothing
  // broken or lost on either. Before a candidate there only through a clank
  // had to be singled out that way, it could win just by being the only
  // candidate. That gave a wrong answer over replays 401-600 — a clank
  // partner credited while the attacker it clanked with hit the victim from
  // just out of reach — for one more right answer and one more wrong one
  // left open there, and one right answer fewer over the first 200.
  const recoiling = (otherIdx) => REBOUND_STATES.includes(frame.players[otherIdx]?.post?.actionStateId);
  const clankFrozen = new Set();
  let clankChosen = null;
  if (victimFroze && live.some(recoiling)) {
    const matches = (otherIdx) => freezeMatchesVictimHitlag(frames, frameNumber, otherIdx, victimPost, prevVictimPost, characterByIndex);
    const matched = live.filter(matches);
    // Two fighters recoil from every clank, and a freeze that matches the
    // victim's for both of them can't say which one hit the victim -- unless one
    // of them had already spent their swing on the victim, which a clank over
    // the victim from either side leaves (swingAlreadyHitVictim).
    const matchedRecoiling = others.filter((otherIdx) => recoiling(otherIdx) && matches(otherIdx) && !(reboundStaysSpent() && spent.has(otherIdx)));
    if (matched.length === 1 && matchedRecoiling.every((otherIdx) => otherIdx === matched[0])) {
      clankChosen = matched[0];
      for (const otherIdx of others) {
        if (otherIdx !== clankChosen && recoiling(otherIdx) && !matches(otherIdx)) clankFrozen.add(otherIdx);
      }
    } else {
      // A candidate there only because their attack clanked on this frame has
      // nothing else to show for the hit.
      live = live.filter((otherIdx) => !clankProjected.has(otherIdx));
    }
  }
  let chosen = null;
  if (live.length === 1) chosen = live[0];
  else if (clankChosen !== null) chosen = clankChosen;
  else {
    // Proximity is the weakest tie-break in this file, and it is the only
    // one this branch currently uses. Measured, 172 of its 223
    // mis-attributions had the wrongly-credited player standing closer to
    // the victim than the real attacker — which is what a distance
    // tie-break does when both candidates are genuinely mid-move. A
    // candidate's lastAttackLanded flipping is the game itself recording
    // that they just connected, and every grab branch above already
    // prefers it over distance for exactly that reason.
    // Measured on 28,460 labelled hits: preferring the fresh hit over
    // distance took this branch from 223 mis-attributions to 165, took the
    // grab branch that calls it to a clean 100%, and resolved 160 hits
    // that previously went unexplained — 254 total errors down to 195.
    //
    // A wider window loses. Searching the full MOVE_TIMING_LOOKBACK span
    // for the flip instead of just the previous frame scored 205, because
    // a candidate who landed a hit on somebody *else* three frames ago
    // qualifies too, so the filter narrows confidently to the wrong
    // player. Strictness beats reach here.
    //
    // Known cost, accepted deliberately at the time: lastAttackLanded flags
    // only the *first* hit of a sustained move, so on tick 2 of a Mario
    // Tornado (state 349 — the game records Down B for all 48 of its hits
    // across 60 games) its owner sits silent while a second Mario's Cape
    // flips, and the flip credits the wrong Mario. That is one error — since
    // fixed without any guard, by the spent-swing check above, which lets
    // move timing answer it before the Cape rule is ever asked.
    // Guarding against it directly — declining to narrow
    // whenever an excluded candidate's move has several hit windows —
    // fixes exactly that case and scores 218, because multi-hit moves are
    // ubiquitous in Melee, so the guard fires nearly everywhere and blocks
    // the narrowing that buys the other 59. It also drags the grab branch
    // back off 100%, since that branch calls this one directly. One known,
    // explained error beats a broad rule that quietly costs 23 more.
    // Widening as a *fallback* rather than a replacement — strict check
    // first, the 4-frame window only when nobody flipped on the damage
    // frame — is the obvious repair for that, and it fails too: 401 errors
    // against 391 over 400 files, and 588 against 577 over 600.
    //
    // The reason to reject it is instability, not weakness. What it
    // converts out of the fall-through runs -1 correct / +10 wrong over the
    // first 400 files, then +10 correct / +1 wrong over the next 200 — the
    // same rule, adjacent samples, near-zero and then near-perfect. Across
    // all 600 it nets +9 correct and +11 wrong, a coin flip against a
    // resolver averaging 99.2%, so every case it claims dilutes the rest
    // while the totals get worse. A signal that swings that far between
    // samples is not one to build on whichever way the next sample lands,
    // and a single slice would have argued convincingly for either verdict.
    //
    // It does leave the residual unexplained. The errors whose true
    // attacker is already in a damage state by the time the percent moves
    // are not simply cases of the flip trailing the tick, or this would
    // have caught them consistently rather than half the time.
    const prevFrame = frames?.[frameNumber - 1];
    // Of two players on an active frame beside the victim, the one whose
    // hitbox connected froze on this frame (see connectedThisFrame). Only a
    // candidate known not to have connected is ruled out by it: one hit on
    // this frame may have landed their own hit as well, frozen by both.
    // Ruling those out too cost 16 right answers over the first 400 replays;
    // in 15 of them the real attacker was hit on the very frame their own hit
    // landed. And only a freeze starting on this very frame counts: also
    // counting one still running down from an earlier hit did a little worse
    // there — 94 fixed instead of 100, and a right answer lost. Measured as
    // built: 100 labelled hits right over the first 400 replays that nothing
    // had answered, and 13 wrong answers withdrawn; on replays 401-600, 64
    // right and 4 withdrawn; nothing broken on either.
    let narrowed = live;
    // A candidate on a hit frame right now beats one that only qualified
    // through the lookback. Both are mid-move, but one of them has a hitbox
    // out on the frame the damage landed and the other had one up to four
    // frames ago, and distance was deciding between them. A Marth jab at
    // counter 4, on its window, 22.5 units off was losing to a Fox pummel at
    // 8.3 that was on no window at all and only reached the list from counter
    // 4 three frames earlier -- and the Marth jab is what hit, confirmed on
    // video, along with the Fox who was holding the victim.
    // Only where the victim froze, which is to say where a hitbox demonstrably
    // connected on this frame. Without that condition it also fires on
    // flinchless hits and costs two of them -- a hit that started no freeze
    // may well be a hitbox from a frame or two back, which is the case the
    // lookback exists for.
    if (victimFroze && live.length > 1) {
      const onWindowNow = live.filter((otherIdx) => {
        const post = frame.players[otherIdx]?.post;
        const info = infoFor(characterByIndex.get(otherIdx));
        // Or Nana, on a hit frame of her own and frozen afresh by it, as a hitbox that connects freezes its owner --
        // read off Popo alone, a climbers' slot whose Nana landed the hit dropped out here whenever Popo could not
        // attack. 20220327T010253 f2808: a Jigglypuff took 8.00, freezing 5, from a Nana's forward tilt on its frame 5,
        // Nana frozen afresh for 5 while Popo, hit a few frames before, counted down; this kept the Fox whose neutral
        // aerial was on a hit frame. Compared on every hit of the 106 games with an Ice Climbers player
        // (.cache/debug/ab-ics.mjs, 18,115 hits, 22 Oct 2026): asked without the fresh freeze it fixed f2808 and turned
        // 20210223T014610 f6462 wrong -- a Nana on a hit frame of her Ice Shot whose freeze was running out; with it,
        // f2808 alone changed. Measured (SDS_EXPERIMENTS=nana-window, .cache/full-nan against .cache/full-rhb, beside
        // nana-throw): f2808 fixed, and nothing else changed. SDS_NO_NANA_WINDOW=1 turns it off.
        const nana = process.env.SDS_NO_NANA_WINDOW !== "1" ? frame.followers?.[otherIdx]?.post : null;
        // Or a candidate hurt on this very frame whose state before, one frame on, is on a hit frame. They are recorded
        // already in a damage state, but their hitbox was out for the frame's collisions -- every fighter's
        // Fighter_procAttackColl (priority 13) runs before any Fighter_procCollResolve (14) (fighter.c's procs at
        // 79b13a3; HSD_GObj_RunProcs, sysdolphin/baselib/gobj.c, runs each priority's whole list before the next) -- so
        // read off the current post alone they look like a candidate that only qualified through the lookback. That the
        // hitbox was out is assumed, as the candidate builder above assumes it, and it fails where the state changed
        // before the collisions: an aerial's coll_cb, ftCo_AttackAir_Coll, run by Fighter_procMap (priority 6), on
        // touching down (ft_80082C74's test, read by its use) enters LandingAir or Landing
        // (ftCo_LandingAir_EnterWithLag) by a Fighter_ChangeMotionState without Ft_MF_SkipHit, which disables every
        // hitbox (ftColl_8007AFF8) -- noted by the review of 29 Oct 2026 and read at 79b13a3; how often that happens is
        // not counted. 20221221T175045 f1434 (an older replay, lastHitBy the truth): a Marth took 12.00, freezing 7,
        // from his teammate Mario's neutral aerial on its frame 5 (the disc's 12 on frames 3-6) as the other Marth's up
        // tilt, on its frame 6, landed 9.00 on the Mario, recorded in DamageN. The Mario was a candidate through the
        // lookback (counters 4 and 3), and this narrowed to the Marth, whose freeze of 6, unhurt, says he dealt no more
        // than 11 that frame (x1914, ftColl_80076ED8, ftcoll.c at 79b13a3). Projected, both are on a window and nothing
        // is narrowed: the Mario, hurt, gets no verdict from connectedThisFrame, both fighters' lastAttackLanded
        // turned, and proximity, the weakest tie-break here, names the Mario (7.7 units against 31.4). It works two
        // ways; the review of 29 Oct 2026 found this comment describing only the first. Where one other candidate is on
        // a window by their post, as there, it takes that narrowing away. Where none is, it narrows to the hurt
        // candidate alone, as this narrowing does any candidate on a window by their post: connectedThisFrame, the
        // fresh-hit tie-break and proximity are passed over, a fighter off a window by their post cannot veto it, and
        // only the launch overrule below can still name another. A bystander hurt mid-attack is put on a window too --
        // three of the changed answers below, each left to the contested signature -- and could be named by proximity
        // on the first way, where the fresh-hit tie-break does not decide and it is nearer than GRAB_PROXIMITY_RATIO of
        // the attacker's distance, and on the second wherever every other candidate is off a window by their post,
        // unless the launch overrule names another; neither changed an answer anywhere measured. The counter is the
        // state before's plus one, as the candidate builder above projects it for isOnHitFrame, not counterOneFrameOn:
        // a fighter frozen the frame before, whose counter stood still, is projected a frame too far; none of the
        // fighters projected on the 20 changed answers below was (the port's scratch check, port-frozen.mjs, the two
        // counters agreeing on each). Measured first in scratch by the residue investigation of 28 Oct 2026
        // (.cache/debug/wf-f1434-cost-ra.mjs, this projection on a copy of the resolver, walked by
        // wf-f1434-cost-walk.mjs, the harnesses' hit loops copied and blinded as they blind them, over every replay of
        // both sets, a game with no frame this could fire on taken as unchanged), not by the harness: on the 3.16+
        // replays (252,014 hits in the games walked) one answer moved, 20260730T163314 f4551, right by move timing to
        // right by the contested signature; on the older ones (650,935 hits in the games walked) f1434 fixed, 8
        // launch-overrule answers moved to move timing and 8 to the launch rule with the same fighter, and
        // 20221216T174038 f1677 and 20230101T225746 f1639 right by move timing to right by the contested signature;
        // nothing turned wrong or open. The narrowing changed on 51 of the walk's harness calls and the answer on 20,
        // each of the 20 the first way by its log (one candidate on a window by their post, none narrowed after);
        // whether any of the other 31 was the second way was not recorded. Measured by the harness with the other
        // switches of the arm rx28 on (.cache/full-rx28, full-new-rx28 and precision-*-rx28.txt against their shtx
        // copies), every changed answer re-run under each switch alone (.cache/debug/attr-rx28/join.txt): the walk's 20
        // hits and no others, each changed by this reading alone -- f1434 fixed, to the Mario by move timing; 16 of the
        // 19 answers the launch overrule gave in the arm measured against moved, 8 to move timing and 8 to the launch
        // rule, and f1677, f1639 and f4551 from move timing to the contested signature, the same player each; nothing
        // anywhere turned wrong or open. SDS_NO_WINDOW_PROJECTED=1 turns it off.
        const was = frames[frameNumber - 1]?.players[otherIdx]?.post;
        const projectedOn = process.env.SDS_NO_WINDOW_PROJECTED !== "1" && !!post && !!info && !!was && hitDamage(post, was) > 0 && isOnHitFrame(info.name, { actionStateId: was.actionStateId, actionStateCounter: was.actionStateCounter + 1 });
        return projectedOn || (!!post && !!info && isOnHitFrame(info.name, post)) || (!!nana && isOnHitFrame(FOLLOWER_NAME, nana) && freshHitlag(nana, frames[frameNumber - 1]?.followers?.[otherIdx]?.post));
      });
      if (onWindowNow.length === 1) live = onWindowNow;
    }
    const connected = live.map((otherIdx) => connectedThisFrame(frames, frameNumber, otherIdx));
    if (connected.filter((c) => c === true).length === 1 && !connected.includes(null)) narrowed = [live[connected.indexOf(true)]];
    if (narrowed.length !== 1) narrowed = disambiguateByFreshHit(live, frame, prevFrame);
    if (narrowed.length !== 1) narrowed = disambiguateByGrabProximity(narrowed, frame, victimIndex);
    // Tried and deleted: the victim's own launch as one more tie-breaker here, only
    // where this chain has given up. It looked strictly better than asking the same
    // question at the end of the chain, because resolveViaLaunchSpeed has to consider
    // every player while this set has already been filtered to players mid-move with
    // a hitbox out -- and because with more than one candidate still standing the
    // method returns null below, so it could only turn a refusal into an answer.
    // Measured over the scoreable set it changes **nothing**: not one answer, not one
    // hit left open. By the time disambiguateByGrabProximity has run, this chain has
    // either settled on one candidate or the launch does not separate the survivors
    // either.
    if (narrowed.length === 1) chosen = narrowed[0];
  }
  if (chosen === null) return null;
  // When the chosen player froze by a hit of their own, a closer player who
  // connected with nothing doesn't cast doubt on them (see ownHitlag).
  // Measured: 38 labelled hits right over the first 400 replays — 35 left
  // open before, 3 wrong — and 19 over replays 401-600, nothing broken or
  // lost.
  const chosenConnected = ownHitlag(frames, frameNumber, chosen) === true;
  // Being mid-move on a real hit frame makes someone a plausible attacker,
  // not the only one: measured against the game's own attribution, when
  // this picked wrong it was usually because somebody markedly closer
  // actually landed the hit (their own move often having no frame data to
  // match on). If another player is right on top of the victim while our
  // candidate is at arm's length, that's not a confident call.
  const chosenPost = frame.players[chosen].post;
  const chosenDist = Math.hypot(chosenPost.positionX - victimPost.positionX, chosenPost.positionY - victimPost.positionY);
  for (const otherIdx of others) {
    if (otherIdx === chosen) continue;
    const post = frame.players[otherIdx]?.post;
    if (!post) continue;
    // Don't let the person holding the victim veto the person hitting them.
    if (victimInSomebodysHands && (inRange(post.actionStateId, GRABBING_RANGE) || post.actionStateId === FALCON_DIVE_HOLD_STATE)) continue;
    // Nor a swing already spent on the victim: it is accounted for.
    if (spent.has(otherIdx)) continue;
    // Nor a fighter frozen by a clank of their own (the clank rule above).
    if (clankFrozen.has(otherIdx)) continue;
    if (chosenConnected && ownHitlag(frames, frameNumber, otherIdx) === false) continue;
    // Nor somebody who cannot have hit anybody. The veto's premise is that a
    // markedly closer player is the likelier attacker, and that premise fails
    // for a player who is not on a hit frame of anything. A Captain Falcon
    // knocked down and lying in state 181, frozen by the very nair that hit
    // the victim two frames earlier and 2.6 units away from them, was vetoing
    // the Fox who threw it from 8.9 -- ownHitlag cannot tell a co-victim's
    // freeze from an attacker's, and returns null there rather than false, so
    // the line above did not catch him.
    const vetoInfo = infoFor(characterByIndex.get(otherIdx));
    if (!vetoInfo || !isOnHitFrame(vetoInfo.name, post)) continue;
    const dist = Math.hypot(post.positionX - victimPost.positionX, post.positionY - victimPost.positionY);
    if (dist < chosenDist * GRAB_PROXIMITY_RATIO) return null;
  }
  // Tried and deleted: letting the victim's launch overrule this method. Where the
  // player chosen above cannot have produced the launch the victim took and exactly
  // one other candidate can, name the other one -- the same shape that DOES ship on
  // the contested signature (see resolveViaLandedSignature). Over the 92 labelled
  // errors it reached 13 of the 45 that come from here against one counter-example,
  // which is why it looked worth trying. Over the whole scoreable set it was badly
  // negative:
  //
  //   move-timing            4088 right, 45 wrong  ->  4062 right, 31 wrong
  //   launch-move-timing                                 14 right, 26 wrong
  //   every labelled hit   196227 right, 94 wrong  -> 196215 right, 106 wrong
  //
  // The reason is the denominator, and it is the same reason the contested signature
  // can take this change while this method cannot. A launch verdict confirms the
  // named attacker about 91% of the time, so "cannot have produced it" is wrong
  // roughly one time in eleven. This method answers 4,133 labelled hits at 98.91%;
  // one wrong veto in eleven of the ones it triggers on swamps the 13 fixes.
  // resolveViaLandedSignature answers 468 at 95.94%, and there the same trade wins.
  //
  // Asked again since the launch has been read at float precision (launchModelFits: "cannot have produced it" wrong
  // about one time in 550 rather than one in 11), and only where the fighter whose move fits froze afresh on the frame:
  // a hitbox that connects freezes its owner on that frame (ftCommon_CalcHitlag, as ownHitlag reads it), so one who did
  // not cannot have launched the victim with it, whatever the arithmetic says. Counted over every move-timing answer
  // (.cache/debug/overrule-count.mjs, 14,771 answers, 22 Oct 2026): where move timing's pick cannot have produced the
  // launch and exactly one other fighter's move can, the other is the record's attacker on 19 -- seventeen of them a
  // fighter hit by a third on the frame their own hit landed, which move timing reads as the third's freeze, the other
  // two a Shine credited over a back aerial landing with it (20221126T180609 f6081) and a down aerial from 32 units over
  // a fighter mid-throw who never froze (20220629T210914 f7732) -- and move timing's pick on 6, five of whose launching
  // fighters never froze and the sixth a Mario's cape the launch model did not read (CAPE_ELEMENT, src/knockback.mjs).
  // Measured (SDS_EXPERIMENTS=launch-overrule, .cache/full-lbp against .cache/full-cap, the cape read, each changed
  // answer put to its change, 22 Oct 2026): the 19 fixed, each to the record's attacker -- two over replays 1-600 and 17
  // over the older ones past 600 -- and nothing anywhere turned wrong or open; the scoreable figures unchanged.
  // SDS_NO_LAUNCH_OVERRULE=1 turns it off. Since 29 Oct 2026 move timing's narrowing reads a fighter hit on the frame
  // at their state before, one frame on (SDS_NO_WINDOW_PROJECTED, above), the shape of seventeen of the 19. Of the 19
  // hits this rule answered in the arm that was measured against (.cache/precision-*-shtx.txt: 2, 7 and 10 over replays
  // 1-600, 600-1700 and 3000-5356), the null verdict's f7248 below among them, 16 were answered with it by move timing
  // (8) or the launch rule (8), the same player each (.cache/debug/attr-rx28/join.txt) -- 15 of the 19 above and
  // 20220327T003411 f2007 -- and this rule kept three: f6081, 20220606T181328 f1260 and f7248. f7732 and
  // 20220603T170607 f5093 had gone to the release-and-hit rule before. Why the projection leaves f1260 here is not
  // read.
  //
  // And where move timing's pick gets no verdict at all (launchFits null: the launch model can say nothing of the move
  // the pick was in), the same way. Counted over every move-timing answer (.cache/debug/overrule-null.mjs, 14,736
  // answers, 22 Oct 2026): exactly one other fighter's move fitting, that fighter frozen afresh, on 2 hits, both the
  // record's attacker -- 20221227T212016 f7248, a Falco whose up tilt clanked (ReboundStop) as a Marth's forward tilt
  // landed, and 20220601T170948 f8651, a Jigglypuff's forward throw's own hitbox on the fighter it threw beside a
  // Ganondorf landing his down aerial -- and none move timing's. Measured (SDS_EXPERIMENTS=launch-overrule-null,
  // .cache/full-oni against .cache/full-fin8, beside the Ice Shot, each changed answer put to its change, 22 Oct 2026):
  // the two fixed, and nothing else changed. SDS_NO_OVERRULE_NULL=1 turns it off.
  const pickFit = launchFits(frame, frames[frameNumber - 1], victimIndex, chosen, characterByIndex, frames, frameNumber);
  if (process.env.SDS_NO_LAUNCH_OVERRULE !== "1" && (pickFit === false || (pickFit == null && process.env.SDS_NO_OVERRULE_NULL !== "1"))) {
    const fitting = others.filter((i) => i !== chosen && launchFits(frame, frames[frameNumber - 1], victimIndex, i, characterByIndex, frames, frameNumber) === true);
    if (fitting.length === 1 && freshHitlag(frame.players[fitting[0]]?.post, frames[frameNumber - 1]?.players[fitting[0]]?.post)) return { index: fitting[0], method: "launch-overrule" };
  }
  return { index: chosen, method: "move-timing" };
}


/**
 * A trade — two attacks connecting on each other the same frame — leaves
 * one side's raw lastHitBy perfectly valid (whichever player's hit
 * happened to land cleanly outside any stale-prone state) while the other
 * side's stays stale, even though both are demonstrably real hits. When
 * that happens, the valid side is independent proof: if some other player
 * took fresh damage on this exact frame *and their own raw lastHitBy
 * already resolves to this victim* — i.e. they're independently on record
 * saying "this victim hit me, right now" — then this victim's own
 * simultaneous, otherwise-unexplained damage is almost certainly the
 * other half of that same trade. This is different from the hitlag-freeze
 * co-victim problem below: there, a shared freeze proves two players are
 * linked to some collision but not to *each other*, and nothing rules out
 * a third, unrelated cause (a laser clipping both of them). Here, the
 * other player's own confirmed, freshly-resolved attacker identity *is*
 * this victim — that's not a coincidence to guard against, it's the
 * mechanism.
 *
 * One guard is still needed: "this victim hit me" doesn't by itself prove
 * "and I hit them back" — the victim's own simultaneous damage could have
 * come from a third player entirely. Trading attacks means being within
 * each other's reach, so a supposed trade partner standing well across
 * the stage is not the explanation.
 */
// The move id a fighter's record falls back to, which is not a move. In
// src/data/move-ids.json it is what the dying states map to -- states 0, 1 and
// 2 -- and nothing that attacks maps to it, so a fighter whose
// lastAttackLanded reads 1 has not just landed anything. It turns up when a
// record is cleared, which is what being hit does.
//
// Two rules read a change of lastAttackLanded as the game recording a hit.
// Both were counting the clear as one, so a player who had just been hit
// looked like a player who had just connected: 20 to 1 on one frame, 17 to 1
// on another, both while taking damage.
const NO_MOVE = 1;

const TRADE_RADIUS = 30;
const TRADE_LANDED_LOOKBACK = 4;

function resolveViaReciprocalTrade(frames, frameNumber, victimIndex, playerIndices) {
  const frame = frames?.[frameNumber];
  const prevFrame = frames?.[frameNumber - 1];
  if (!frame || !prevFrame) return null;
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return null;
  const others = playerIndices.filter((i) => i !== victimIndex);
  const candidates = others.filter((otherIdx) => {
    const post = frame.players[otherIdx]?.post;
    const prevPost = prevFrame.players[otherIdx]?.post;
    if (!post || !prevPost) return false;
    if (post.percent === prevPost.percent) return false; // not also a fresh victim this frame
    if (post.lastHitBy !== victimIndex) return false;
    const dx = post.positionX - victimPost.positionX;
    const dy = post.positionY - victimPost.positionY;
    if (Math.sqrt(dx * dx + dy * dy) > TRADE_RADIUS) return false;
    // "You hit me" is not "I hit you back". For this to be a trade rather
    // than a third party hitting our victim at the same moment, the partner
    // has to have actually landed something themselves just now — their own
    // lastAttackLanded flipping is the game recording exactly that.
    if (post.lastAttackLanded === NO_MOVE) return false;
    for (let k = 1; k <= TRADE_LANDED_LOOKBACK; k++) {
      const past = frames[frameNumber - k]?.players[otherIdx]?.post;
      if (past && past.lastAttackLanded !== post.lastAttackLanded) return true;
    }
    return false;
  });
  if (candidates.length === 1) return { index: candidates[0], method: "trade" };
  return null;
}

// No new hit landed on this player this frame: they have no hitlag, or only
// hitlag left over from an earlier hit, still counting down a frame at a time
// — which a fresh hit resets instead. Replays from before Slippi 3.8.0 don't
// record hitlag, so nothing can be told from them either way.
function noFreshHitlag(now, before) {
  if (now.hitlagRemaining == null) return false;
  if (now.hitlagRemaining === 0) return true;
  return before.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1;
}

// Did the victim freeze for a hit on this frame -- afresh, or for a hit the countdown hides? A hit overwrites its
// victim's hitlag with its own (Fighter_procCollResolve: x195c_hitlag_frames = ftCommon_CalcHitlag(...), the countdown
// a separate decrement; fighter.c at 79b13a3), so a fighter already frozen -- landing an attack of their own, say -- who
// is hit for a freeze one below what they had left reads as a countdown. Counted (scripts/probe-hidden-freeze.mjs, every
// scoreable replay, 21 Oct 2026): of 594 hits with real damage on a freeze that only counted down, 416 counted down to
// the hit's own freeze -- 413 already answered right, one open (20260629T230748 f966: a Peach frozen 7 from her own
// hit, 6 the frame before, took a thrown Jigglypuff's body for 6.00, whose freeze is 5) and one wrong (20260715T161309
// f14) -- and the other 178 all right. Read where a rule asks first whether the victim froze: the thrown body's and
// the freeze's. Measured over the whole collection (SDS_EXPERIMENTS=hidden-freeze, .cache/full-hfz against
// .cache/full-fin3, 21 Oct 2026), every answer compared: five open hits answered, every one a thrown body and the
// record's -- f966, and 20220502T164006 f5309, 20220502T193306 f3401, 20220613T184910 f11419 and 20230105T151540 f8879
// -- and ten right answers moved to the freeze and the thrown body, the same player each; nothing anywhere turned
// wrong or open. f14 stays wrong, the item rule taking it first. SDS_NO_HIDDEN_FREEZE=1 turns it off.
function victimFroze(now, before) {
  if (freshHitlag(now, before)) return true;
  if (process.env.SDS_NO_HIDDEN_FREEZE === "1" || !now || !before || now.hitlagRemaining == null || before.hitlagRemaining == null) return false;
  const damage = hitDamage(now, before);
  if (!(damage > 0.5) || !(before.hitlagRemaining > 0) || now.hitlagRemaining !== before.hitlagRemaining - 1) return false;
  return [lowerWhole(damage), nearestWhole(damage)].some((D) => [false, true].some((electric) => [false, true].some((crouching) => hitlagForWhole(D, electric, crouching) === now.hitlagRemaining)));
}

// A throw lands its damage on the frame it lets go of the thrown player, and
// on that frame the game has already moved them into a damage animation — so
// the pairing in resolveAttacker, which reads the victim's state on the damage
// frame, never matched it. Over the first 400 replays that left 2,374
// labelled throws unresolved and 38 credited to someone standing nearby
// (scripts/probe-throw-errors.mjs); in every one the victim was in a thrown
// state the frame before, and the thrower was still throwing. So read the
// pairing one frame earlier: a player who was being thrown a frame ago took
// this damage from whoever was throwing them — unless something else hit
// them.
//
// Something often does. Read that way alone, the pairing fixed 2,413 labelled
// hits over the first 400 replays but gave 95 new wrong answers, every one a
// thrown player caught mid-throw by somebody else's attack: an aerial, a
// smash, a Rest, a Shine. Those freeze the thrown player in hitlag, and the
// throw's own release doesn't — it launches them without any — so the damage
// goes to the thrower when no new hitlag started on that frame. Gated on that
// alone, the pairing fixed 2,116 labelled hits over the first 400 replays and
// broke none. The one exception is the throw's own hitbox: a few throws swing
// one on the very frame they let go — Jigglypuff's forward throw lands a 7%
// hitbox with its 5% release, 12% in all, and freezes the victim for 5 frames
// in 214 of its 218 releases (scripts/probe-throw-release.mjs). A hitbox that
// connects freezes its owner too, so a fresh hit still goes to the thrower when
// they froze with the thrown player and are still throwing — see
// throwHitboxConnected.
//
// Measured as built: over the first 400 replays, 2,316 labelled hits went
// right — 2,285 of them previously unresolved, 29 previously credited by move
// timing to someone else — and none broke; on replays 401-600, 1,111 more
// went right and none broke.
function resolveViaThrowRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const prevFrame = frames?.[frameNumber - 1];
  const before = prevFrame?.players[victimIndex]?.post;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const pair = before ? PAIRS[before.actionStateId] : null;
  if (!pair || !now || now.hitlagRemaining == null) return null;
  let candidates = playerIndices.filter((otherIdx) => {
    if (otherIdx === victimIndex) return false;
    const other = prevFrame.players[otherIdx]?.post;
    // Or Nana, who grabs and throws on her own, the slot credited for it. 20230116T010154 f4695: a Captain Falcon
    // down-thrown by an Ice Climbers' Nana took the release, 6.00, unfrozen, lastHitBy naming the climbers, while Popo
    // ran; read off Popo alone, the throw had no thrower and move timing gave it to a Peach beside him. Compared on every
    // hit of the 106 games with an Ice Climbers player (.cache/debug/ac-ics.mjs, 18,115 hits, 22 Oct 2026): three errors
    // fixed -- f4695, 20210223T020028 f6321 and 20220327T003635 f4032, a forward throw whose Nana was hit as it let go --
    // 32 right answers moved here, the same player each, and two hits with no record answered; nothing turned wrong or
    // open. Measured (SDS_EXPERIMENTS=nana-throw, .cache/full-nan against .cache/full-rhb, beside nana-window below, each
    // changed answer put to its change, 22 Oct 2026): f4032 and f4695 fixed and 21 right answers moved here, the same
    // player each, all over the replays scored against lastHitBy; nothing turned wrong or open (f6321 lies in a replay
    // neither harness scores). SDS_NO_NANA_THROW=1 turns it off.
    const nana = process.env.SDS_NO_NANA_THROW !== "1" ? prevFrame.followers?.[otherIdx]?.post : null;
    return (!!other && pair.attackerStates.includes(other.actionStateId)) || (!!nana && pair.attackerStates.includes(nana.actionStateId));
  });
  // Two players throwing the same way at once: the thrown player is carried
  // by their own thrower, so only a decisively nearer one counts.
  if (candidates.length > 1) candidates = disambiguateByGrabProximity(candidates, prevFrame, victimIndex);
  if (candidates.length !== 1) return null;
  const thrower = candidates[0];
  // The body that is throwing: Nana, where she throws and Popo does not. The rule found her throw by her state (above),
  // but every test after it read the slot's Popo -- whether the throw had let go, whether its own hitbox connected, the
  // release's figure -- so a Nana throw passed none of them. 20261007T123616 f287: a Nana's forward throw let a Jigglypuff
  // go on its frame 28 (src/data/throw-release.json, Popo 247; her counter 27 to 28), 5 x 0.91 = 4.55, the body's 6 taking
  // a Ganondorf, freezing him 5, and the Jigglypuff 5 as its dealer, while Popo jumped (25): throwLetGo found no release
  // for state 25, throwHitboxConnected read Popo's state, releaseDamageOnly found no release figure, and the hit was left
  // open (.cache/debug/wf-nana-dump.mjs). Here a Nana throw also reads her own fresh freeze, where the copy read Popo's
  // first (throwHitboxConnected; the cost check's note), and the release's factor before her own attack, not Popo's
  // (releaseAndHit); neither was in the investigation's copies. Measured in scratch by the residue investigation of 28
  // Oct 2026 (.cache/debug/wf-nana-ra.mjs under WF_NANA_THROW_BODY, walked by wf-nana-ab.mjs; and wf-nana-cost-ra.mjs
  // under WFC_A, by wf-nana-cost-run.mjs), not by the harness, every hit of the 115 games with an Ice Climbers player
  // blinded as the harnesses blind them: f287 and 20220327T003411 f6077 answered, the record's and lastHitBy's, and two
  // right answers moved here, the same player each; nothing turned wrong or open. Measured by the harness with the
  // other readings of that investigation, all on together (.cache/full-rx28, .cache/full-new-rx28 and
  // .cache/precision-*-rx28.txt against the shtx arm's), every changed answer re-run under each alone
  // (.cache/debug/attr-rx28/join.txt): f287 (the second set) and f6077's release on the thrown Sheik (replays
  // 3000-5356) open to right, by this rule, and 20230111T132627 f8932 (replays 600-1700) moved from the two-hit launch
  // to the release-and-hit reading, the same player; nothing anywhere turned wrong or open. SDS_NO_CLIMBER_THROW=1
  // turns it off.
  const group =
    process.env.SDS_NO_CLIMBER_THROW !== "1" && !pair.attackerStates.includes(prevFrame.players[thrower]?.post?.actionStateId) && pair.attackerStates.includes(prevFrame.followers?.[thrower]?.post?.actionStateId)
      ? "followers"
      : "players";
  // The frame the throw lets go, its thrower unhurt and the thrown fighter frozen afresh: the release, and whatever
  // landed after it, read as releaseAndHit reads it with the thrower launched -- the strikers the fighters who froze
  // afresh on the frame, each hit whole. 20220620T140859 f8754: a Captain Falcon forward-thrown by a Jigglypuff took her
  // release and her own 7 as a Marth's forward smash, 14, landed on him, its knockback (169) beating the 7's (145) -- and
  // the throw rule gave it to the Jigglypuff, whose 7 had connected. Answered only where the reading names somebody
  // besides the thrower, or cannot tell: taken for the thrower too, it moved 3,561 more right answers here off the
  // throw rule and exact damage, the thrown body's own freeze reading as "the release alone" (.cache/full-tro). Measured
  // so (SDS_EXPERIMENTS=release-and-other-hit, .cache/full-tro2 against .cache/full-tdef, 23 Oct 2026), every answer
  // compared: replays 3000-5356 352,214 / 24 -> 352,216 / 22, f8754 and 20220520T165849 f7059 fixed; 128 right answers
  // moved here, the same player each, 85 of them the two-hit launch's; labelled, replays 1-600 and 600-1700 unchanged,
  // and nothing anywhere turned wrong or open. SDS_NO_RELEASE_AND_OTHER_HIT=1 turns it off.
  // Measured and deleted (23 Oct 2026): reading the thrown fighter's fresh freeze on the release frame as their own body's
  // landing, the release alone -- their lastAttackLanded turning to 1, a fighter beside them taking THROWN_BODY_DAMAGE,
  // their freeze the 5 a hit of 6 freezes its dealer, nobody else frozen afresh unhurt. Prompted by 20230111T153656 f7744,
  // an Ice Climbers' forward throw letting a Sheik go into the climbers' Ness (6.00), the Sheik frozen 5 and the release
  // given to a Ness item -- his bat, a prop, and the release turned down by releaseDamageOnly's trade guard, the Ness
  // hit holding his forward smash's charge with no hitbox out (both read since, 29 Oct 2026: isProp, hitboxCouldBeOut).
  // SDS_EXPERIMENTS=release-body-freeze, .cache/full-rbx against .cache/full-tlbd, beside
  // exact-two-hits, each changed answer put to its change: f7744 fixed, and seven right answers turned wrong, every one
  // the throw rule's where the release-and-hit reading or the thrown body had had them -- 20250420T223018 f151,
  // 20260713T142446 f4857 and 20260716T184644 f1583 over the scoreable replays, 20220426T165445 f9713, 20221226T141844
  // f726, 20230109T144704 f7941 and 20220510T170036 f4778 over the older ones: there the freeze was the body's and a hit's.
  if (process.env.SDS_NO_RELEASE_AND_OTHER_HIT !== "1" && freshHitlag(now, before)) {
    const throwerInfo = infoFor(characterByIndex?.get(thrower));
    const animation = throwerInfo && throwLetGo(frames, frameNumber, thrower, throwerInfo.name, group) === true ? throwerAnimation(frames, frameNumber, thrower, group) : null;
    if (animation && !(hitDamage(frames[frameNumber][group]?.[thrower]?.post ?? {}, prevFrame[group]?.[thrower]?.post ?? {}) > 0)) {
      const strikers = playerIndices
        .filter((j) => j !== victimIndex && j !== thrower && freshHitlag(frames[frameNumber].players[j]?.post, prevFrame.players[j]?.post))
        .map((j) => ({ index: j, hits: strikerHits(frames, frameNumber, playerIndices, characterByIndex, j, 0, 1, sideForBoxes(now, before)) }));
      const read = releaseAndHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex, thrower, throwerInfo, animation, strikers, group);
      // Where it reads the thrower, the throw rule's own tests answer as they always have.
      if (read === null || (read && read.index !== thrower)) return read;
    }
  }
  if (!noFreshHitlag(now, before) && !throwHitboxConnected(frames, frameNumber, thrower, pair, victimIndex, infoFor(characterByIndex?.get(thrower))?.name, group) && !releaseDamageOnly(frames, frameNumber, victimIndex, playerIndices, thrower, characterByIndex, group)) return null;
  // A Fox laser landing as the throw lets go freezes nobody either, so an unfrozen thrown fighter can have taken one with
  // the release: where the damage is the release and Fox lasers exactly, it is the lasers' (resolveViaReleaseProjectile).
  // SDS_NO_RELEASE_FOX_LASER=1 turns it off.
  if (process.env.SDS_NO_RELEASE_FOX_LASER !== "1" && !((now.hitlagRemaining ?? 0) > 0)) {
    const shot = resolveViaReleaseProjectile(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
    if (shot) return shot;
  }
  return { index: thrower, method: "throw" };
}

// Whether a thrower's throw had let go of its victim by this frame. A throw lets go in its animation callback
// (ftCo_800DD724, ftCo_Throw.c at 79b13a3) on the frame its script runs command 20 with index 0, read off the disc for
// every throw (src/data/throw-release.json, scripts/read-throw-release.mjs). So: the thrower's animation frame on the
// frame before, advanced a frame at the throw's rate -- not at all while the thrower is still frozen, as a frozen
// fighter's counter stands still until the frame their freeze runs out -- against that frame. The rate is the
// counter's last advance in the throw (a Captain Falcon's down throw ran 1.67 a frame on a Jigglypuff,
// 20220423T233825; ftCo_800DD398 sets a throw's rate as it starts). Null where it cannot be told.
function throwLetGo(frames, frameNumber, throwerIdx, characterName, group = "players") {
  const was = frames[frameNumber - 1]?.[group]?.[throwerIdx]?.post;
  if (!was || !characterName) return null;
  const release = throwReleaseFrame(characterName, was.actionStateId);
  if (release == null) return null;
  const animation = throwerAnimation(frames, frameNumber, throwerIdx, group);
  return animation ? animation.to >= release - 0.01 : null;
}

/** The frame a throw lets go on, read off the disc (src/data/throw-release.json), or null. */
// The file keys the climbers by their disc file's fighter, Popo, as src/framedata.mjs keys its tables
// (FRAMEDATA_NAME_OVERRIDES); asked as slippi-js names them, "Ice Climbers", it gave nothing, so no rule reading a release
// ever read a climbers' throw. 20261022T193936 f1107: a Popo's down throw let a Sheik go as her own teammate Falco's laser
// reached her, 9.00 -- the release's 6 and the laser's 3 -- the record naming the Falco, left open. Measured
// (SDS_EXPERIMENTS=ic-release, .cache/full-bhic against .cache/full-tspd, both scored sets, each changed answer re-run under
// each alone): f1107 answered, and three right answers moved to the release-and-hit rule, the same player each
// (20221206T153531 f7931, 20221206T154601 f5300, 20261022T193546 f8116); nothing anywhere turned wrong or open.
// SDS_NO_IC_RELEASE=1 turns it off.
const THROW_RELEASE_NAMES = { "Ice Climbers": "Popo" };
function throwReleaseFrame(characterName, state) {
  const subaction = getSubactionIndex(characterName, state);
  const name = process.env.SDS_NO_IC_RELEASE !== "1" ? (THROW_RELEASE_NAMES[characterName] ?? characterName) : characterName;
  return subaction == null ? null : (throwReleaseData.characters?.[name]?.[subaction]?.[0] ?? null);
}

/**
 * A thrower's animation over this frame, as throwLetGo reads it: `from` the frame they were on the frame before, `to`
 * that frame advanced at the throw's rate, or not at all while they are still frozen. A script command on a frame
 * after `from` and on or before `to` runs on this frame. Null where the rate cannot be told.
 */
function throwerAnimation(frames, frameNumber, throwerIdx, group = "players") {
  const was = frames[frameNumber - 1]?.[group]?.[throwerIdx]?.post;
  if (!was) return null;
  let rate = null;
  for (let t = frameNumber - 1; t > frameNumber - OWN_HITLAG_LOOKBACK; t--) {
    const a = frames[t]?.[group]?.[throwerIdx]?.post;
    const b = frames[t - 1]?.[group]?.[throwerIdx]?.post;
    if (!a || !b || a.actionStateId !== was.actionStateId || b.actionStateId !== was.actionStateId) break;
    const step = a.actionStateCounter - b.actionStateCounter;
    if (step > 0) {
      rate = step;
      break;
    }
  }
  if (rate === null) return null;
  return { from: was.actionStateCounter, to: was.actionStateCounter + ((was.hitlagRemaining ?? 0) >= 2 ? 0 : rate) };
}

// One hitbox on two fighters, halved on the held one. A hit on a held fighter is halved unless it is the holder's
// (ftColl_800765F0, p_ftCommonData->x128), so where a held fighter took exactly half what a fighter not held took on
// the same frame, and exactly one other fighter -- not holding anybody -- froze afresh and unhurt for that fighter's
// hit, one hitbox of theirs caught both. 20250418T223237 f2704: a Sheik's up tilt, its late hitbox (4, frames 19-24 on
// the disc) at 0.91, took a Falco for 3.64 and a Donkey Kong a Marth held for 1.82, the Sheik freezing 4 as the Falco
// did, 32 units from the Donkey Kong -- past the 30 move timing allows a move with no reach entry -- and the pairing
// gave the Donkey Kong's to the Marth. Measured before it was built (scripts/probe-held-half.mjs, every scoreable
// replay, 20 Oct 2026): on a held fighter frozen afresh, where another fighter took exactly twice the damage, the one
// fighter frozen for that hit is the one the record names on 116 of 116 (13 more had none). Asked in the held branch
// after move timing and exact damage, before the pairing. Measured over the whole collection (.cache/full-x3 against
// .cache/full-thr, with the item signature's two-hit test, each changed answer put to its change, 20 Oct 2026): it
// answers f2704 alone, right, and changes nothing else anywhere -- every other hit of that shape is answered earlier,
// most by the transfer frame. SDS_NO_HELD_HALF=1 turns it off.
function resolveViaHeldHalf(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_HELD_HALF === "1") return null;
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const now = frame?.players[victimIndex]?.post;
  const before = prev?.players[victimIndex]?.post;
  if (!now || !before || !inRange(before.actionStateId, HELD_RANGE) || !freshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0)) return null;
  const other = playerIndices.find((w) => {
    if (w === victimIndex) return false;
    const a = frame.players[w]?.post;
    const b = prev.players[w]?.post;
    return a && b && !inRange(b.actionStateId, HELD_RANGE) && Math.abs(hitDamage(a, b) - 2 * damage) <= 0.011;
  });
  if (other === undefined) return null;
  const otherNow = frame.players[other].post;
  const otherBefore = prev.players[other].post;
  const fits = playerIndices.filter((x) => {
    if (x === victimIndex || x === other) return false;
    const a = frame.players[x]?.post;
    const b = prev.players[x]?.post;
    if (!a || !b || inRange(a.actionStateId, GRABBING_RANGE) || inRange(b.actionStateId, GRABBING_RANGE)) return false;
    return connectedThisFrame(frames, frameNumber, x) === true && freezeMatchesVictimHitlag(frames, frameNumber, x, otherNow, otherBefore, characterByIndex);
  });
  return fits.length === 1 ? { index: fits[0], method: "held-half" } : null;
}

// A projectile landing on a thrown fighter on the frame the throw lets go. The throw lets go in the thrower's animation
// update (throwLetGo), and the fighter takes the release and the projectile together -- the projectile unhalved, so
// they are no longer held when its hit resolves -- and the record names the projectile's owner, as though the release
// writes the thrower's credit and the projectile's hit, resolved later in the frame, its own (that order is inferred
// from these, not traced through the frame loop). The freeze is the larger hit's: the projectile's on four of the five
// below, and on f4913 the release's -- its laser at 0.89 by the stale table, 2.67, against the release's 3.00, freezing
// 4 -- so the release counts in the frame's freeze while the credit is the projectile's (one hit, under the stale
// table's factors; not traced in the decomp). Probed before it was built (scripts/probe-release-projectile.mjs, every
// scoreable replay, 20 Oct 2026): on the frame the throw lets go, with another player's projectile spent beside the
// thrown fighter and a fresh freeze, the record names the projectile's owner on 5 and the thrower on 3. On four of the
// five the damage is the release, staled as the throw wrote it, plus the projectiles exactly -- 20260722T115750 f4913,
// a Sheik's down throw's 3 and a Falco laser at 0.89, 3.00 + 2.67; 20260722T104617 f10197, a Falco's down throw's 1 and
// a Sheik needle, 4.00; 20250414T233730 f535, a Fox's up throw's 2 at 0.94 and a Falco laser, 4.88; 20260629T192809
// f8225, a Falco's back throw's 2 and three Sheik needles, 11.00 -- and the fifth is a turnip, which has no fixed
// figure and which the item signature answers (20250417T204527 f9715); on the three the damage is not that (a
// Jigglypuff's forward throw's own 5 and 7, releases alone). So: the release
// plus one owner's projectiles of one kind, exactly, the victim's freeze the larger hit's. Measured over the whole
// collection (.cache/full-x5 against .cache/full-x3, with the item signature's deferring form, each changed answer
// put to its change, 20 Oct 2026): over the scoreable replays f4913 and f10197 right and f535 and f8225 answered, and
// one right answer moved here, the same player; over the older replays ten open hits answered, every one the
// record's, and three right answers moved here; nothing anywhere turned wrong or open. SDS_NO_RELEASE_PROJECTILE=1
// turns it off.
function resolveViaReleaseProjectile(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_RELEASE_PROJECTILE === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const now = frame?.players[victimIndex]?.post;
  const before = prev?.players[victimIndex]?.post;
  if (!now || !before || !THROWN_STATES.includes(before.actionStateId)) return null;
  // A Fox laser freezes nobody (measured, .cache/debug/laser-freeze.mjs, every replay, 22 Oct 2026: of the lone hits
  // where one laser vanished within 20 units of its victim and the record names its owner, a Fox's left the victim
  // unfrozen on 21,329, a freeze already counting down on 388 and froze them afresh on 10; a Falco's froze them afresh on
  // 14,060 and left 3 unfrozen) -- and a release freezes nobody either, so one landing as the throw lets go leaves the
  // thrown fighter unfrozen, and the rule reads it with no freeze, from Fox lasers alone. 20220503T000138 f3592: a Falco
  // up-thrown by a Jigglypuff took 13.73 unfrozen, her up throw's 11 and a Fox laser at 0.91, 2.73, from a Fox 68 units
  // off, lastHitBy naming the Fox; and 20220426T205750 f9077, a Sheik's up throw's 2 and a laser, 5.00. Counted
  // (.cache/debug/release-noflinch.mjs, every replay): of 61 hits with no fresh freeze on a thrown fighter as the throw
  // let go, another fighter's projectile spent beside them, those two are the only ones with more than the release, and
  // the record names the laser's owner on both. Measured (SDS_EXPERIMENTS=release-fox-laser, .cache/full-rfl against
  // .cache/full-lbp, 22 Oct 2026): f9077 and f3592 fixed, each to the Fox who fired the laser, and nothing else changed
  // anywhere. SDS_NO_RELEASE_FOX_LASER=1 turns it off.
  const unfrozenFoxLaser = process.env.SDS_NO_RELEASE_FOX_LASER !== "1" && !((now.hitlagRemaining ?? 0) > 0);
  if (!freshHitlag(now, before) && !unfrozenFoxLaser) return null;
  const pair = PAIRS[before.actionStateId];
  const damage = hitDamage(now, before);
  if (!pair || !(damage > 0)) return null;
  let throwers = playerIndices.filter((t) => t !== victimIndex && pair.attackerStates.includes(prev.players[t]?.post?.actionStateId));
  if (throwers.length > 1) throwers = disambiguateByGrabProximity(throwers, prev, victimIndex);
  if (throwers.length !== 1) return null;
  const thrower = throwers[0];
  const throwerInfo = infoFor(characterByIndex?.get(thrower));
  if (!throwerInfo || throwLetGo(frames, frameNumber, thrower, throwerInfo.name) !== true) return null;
  const throwState = prev.players[thrower].post.actionStateId;
  const release = getThrowReleaseDamage(throwerInfo.name, throwState);
  const throwMove = moveIdOf(throwerInfo.name, throwState);
  if (release == null || throwMove == null) return null;
  const releaseFactors = [
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, thrower, throwMove),
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, thrower, throwMove, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
  ].filter((f) => f !== null);
  const after = new Map((frame.items ?? []).map((it) => [it.spawnId, it]));
  const spent = new Map();
  for (const it of prev.items ?? []) {
    const owner = it.owner;
    if (owner == null || owner === victimIndex || owner === thrower || !playerIndices.includes(owner) || isStuckNeedle(it) || isProp(it)) continue;
    const later = after.get(it.spawnId);
    if (later && later.state === it.state) continue;
    if (Math.hypot(it.positionX - before.positionX, it.positionY - before.positionY) > EXACT_VANISHED_ITEM_RADIUS) continue;
    // Only a projectile with a figure: a Fox's or Falco's Blaster, the gun itself, goes when its owner is hit and
    // deals nothing (projectileDamages has no figure for it, PROJECTILE_DAMAGES' comment).
    if (unfrozenFoxLaser && it.typeId !== FOX_LASER_ITEM) continue;
    const ownerName = infoFor(characterByIndex?.get(owner))?.name;
    const shot = ownerName ? staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, it.spawnId) : null;
    const pillar = shot ? pillarFigure(frames, frameNumber, it, shot, [], playerIndices, characterByIndex, owner) : null;
    const figure = pillar ? pillar.figures : shot ? projectileDamages(ownerName, it.typeId, shot.moveId, it) : null;
    if (!Array.isArray(figure) || !figure.length) continue;
    if (!spent.has(owner)) spent.set(owner, []);
    spent.get(owner).push(it);
  }
  const fits = [];
  for (const [owner, items] of spent) {
    const ownerInfo = infoFor(characterByIndex?.get(owner));
    if (!ownerInfo || new Set(items.map((it) => it.typeId)).size !== 1) continue;
    const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, items[0].spawnId);
    if (!spawn || spawn.owner !== owner) continue;
    let bases = projectileDamages(ownerInfo.name, items[0].typeId, spawn.moveId, items[0]);
    let factors = [
      staleMoves.factorAt(frames, spawn.frame, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
    ].filter((f) => f !== null);
    const pillar = pillarFigure(frames, frameNumber, items[0], spawn, factors, playerIndices, characterByIndex, owner);
    if (pillar) {
      bases = pillar.figures;
      factors = pillar.factors;
    }
    if (!Array.isArray(bases) || !bases.length) continue;
    const fit = bases.some((base) =>
      (bombUnstaled(items[0]) ? [...factors, 1] : factors).some((pf) =>
        releaseFactors.some((rf) => {
          const one = Math.fround(base * pf);
          const let_go = Math.fround(release * rf);
          // The freeze is the frame's largest hit's whole damage: the projectile's, or the release's where it is the
          // larger -- f4913, its laser at 0.89 by the stale table (2.67) and the release 3.00, freezing 4.
          const largest = Math.trunc(Math.max(one, let_go) + 1e-6) || 1;
          if (!unfrozenFoxLaser && hitlagForWhole(largest, false, freezeCrouched(now, before)) !== now.hitlagRemaining) return false;
          for (let n = 1; n <= items.length; n++) if (Math.abs(let_go + n * one - damage) <= EXACT_DAMAGE_TOLERANCE) return true;
          return false;
        }),
      ),
    );
    if (fit) fits.push(owner);
  }
  // And a Fox's throw shot fired and landed on the frame, which never reaches the item list: its Blaster beside the
  // victim on a frame the throw fires (throwFiresNow, resolveViaThrowLaser), the shot's 2 at the throw's factor before it
  // first landed. A Fox's shot has no knockback, so it leaves the thrown fighter unfrozen as the release does.
  // 20230113T182017 f383: a Fox's up throw let a Fox go for 2.00 as the other Fox's back throw fired, 1.82, 3.82
  // unfrozen, lastHitBy naming the back-throwing Fox -- the shot's hit writes it after the release has (ftColl_8007861C,
  // the release in Fighter_procAnim, the hit in the collision after it). Measured over the whole collection
  // (SDS_EXPERIMENTS=release-throw-shot, .cache/full-tlb against .cache/full-sfld, beside throw-laser-bystander), every
  // answer compared: f383 fixed, over replays 600-1700, and no other answer changed anywhere. SDS_NO_RELEASE_THROW_SHOT=1
  // turns it off.
  if (process.env.SDS_NO_RELEASE_THROW_SHOT !== "1" && unfrozenFoxLaser) {
    for (const owner of playerIndices) {
      if (owner === victimIndex || owner === thrower || fits.includes(owner)) continue;
      const ownerInfo = infoFor(characterByIndex?.get(owner));
      if (ownerInfo?.name !== "Fox" || !throwShotFrames() || !throwFiresNow(frames, frameNumber, owner, "Fox")) continue;
      const blaster = (prev.items ?? []).find((it) => it.typeId === 74 && it.owner === owner);
      if (!blaster || Math.hypot(blaster.positionX - before.positionX, blaster.positionY - before.positionY) > THROW_LASER_RADIUS + THROW_SHOT_SPEED[74]) continue;
      const shotMove = moveIdOf("Fox", prev.players[owner].post.actionStateId);
      if (shotMove == null || shotMove === 1) continue;
      const shotFactors = [
        staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, shotMove, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
        staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, shotMove),
      ].filter((f) => f !== null);
      const fit = shotFactors.some((sf) => releaseFactors.some((rf) => Math.abs(Math.fround(release * rf) + Math.fround(2 * sf) - damage) <= EXACT_DAMAGE_TOLERANCE));
      if (fit) fits.push(owner);
    }
  }
  return fits.length === 1 ? { index: fits[0], method: "release-projectile" } : null;
}

// Did the throw's own hitbox connect with the thrown player as it let go of
// them? Then the thrower froze on that frame too (see connectedThisFrame) and
// is still throwing. Deciding it instead by whether the throw was on one of
// its own hit frames fixed 200 more labelled hits over the first 400 replays
// but gave 11 wrong answers, every one a thrown player hit by somebody else
// while the throw's window happened to be open — eight of them Sheik's, whose
// throws all carry a hitbox. The freeze keeps the 200 and tells the 11 apart.
// In nine the thrower was caught by the same attack and took damage; in the
// other two the hit on the player being thrown knocked the thrower out of the
// throw into a flinch animation, frozen but undamaged. The one who really
// landed each hit froze cleanly on that frame, every time.
function throwHitboxConnected(frames, frameNumber, throwerIdx, pair, victimIdx, characterName, group = "players") {
  const now = frames[frameNumber]?.[group]?.[throwerIdx]?.post;
  if (!now || !pair.attackerStates.includes(now.actionStateId)) return false;
  // Nana throwing (climber-throw, resolveViaThrowRelease): her own freeze, unhurt -- connectedThisFrame reads Popo's first.
  const was = frames[frameNumber - 1]?.[group]?.[throwerIdx]?.post;
  if (group === "followers" ? !(was && freshHitlag(now, was) && !(hitDamage(now, was) > 0)) : connectedThisFrame(frames, frameNumber, throwerIdx) !== true) return false;
  // A hitbox lands on a fighter once while it is out: the throw's own hitbox can have caught the thrown fighter on this
  // frame only where it came out on it, or has been out since without hurting them. 20220520T165849 f7059: a Captain
  // Falcon's up throw, out from frame 11 and spent on the thrown Sheik there, caught a Jigglypuff on the frame it let go,
  // freezing the Falcon -- while the Jigglypuff's forward aerial hit the Sheik. Measured with the release reading for an
  // unhurt thrower (resolveViaThrowRelease; SDS_EXPERIMENTS=throw-hitbox-spent, .cache/full-tro2 against
  // .cache/full-tdef, 23 Oct 2026), every answer compared: 12 right answers moved off the throw rule to the freeze and the
  // two-hit launch, the same player each, and nothing else changed for it. SDS_NO_THROW_HITBOX_SPENT=1 turns it off.
  if (process.env.SDS_NO_THROW_HITBOX_SPENT !== "1" && characterName && victimIdx != null) return throwHitboxUnspent(frames, frameNumber, throwerIdx, victimIdx, characterName, group) !== false;
  return true;
}

/**
 * Could the throw's own hitbox still land on the fighter thrown? True where a window of it is out on this frame and came
 * out on it, or came out earlier without the fighter thrown being hurt since; false where none can; null where the
 * thrower's animation cannot be told.
 */
function throwHitboxUnspent(frames, frameNumber, throwerIdx, victimIdx, characterName, group = "players") {
  const animation = throwerAnimation(frames, frameNumber, throwerIdx, group);
  if (!animation) return null;
  const state = frames[frameNumber - 1][group][throwerIdx].post.actionStateId;
  const windows = getMoveDamageWindows(characterName, state)?.windows ?? [];
  return windows.some((w) => {
    if (!(w.start <= animation.to + 0.01 && (w.end ?? Infinity) >= animation.to - 0.01)) return false;
    if (w.start > animation.from + 0.01) return true;
    for (let t = frameNumber - 1; t > frameNumber - OWN_HITLAG_LOOKBACK; t--) {
      const thrower = frames[t]?.[group]?.[throwerIdx]?.post;
      const was = frames[t]?.players[victimIdx]?.post;
      const before = frames[t - 1]?.players[victimIdx]?.post;
      if (!thrower || !was || !before || thrower.actionStateId !== state) return false;
      if (hitDamage(was, before) > 0) return false;
      if (thrower.actionStateCounter < w.start - 0.01) return true;
    }
    return false;
  });
}

// The thrown player can also freeze on the release
// frame without anybody hitting them. Their flying body is a hitbox of the
// thrower's (see resolveViaThrownCollision), and when it hits a shield or a
// bystander on that very frame they freeze with it. Two of the 11 releases
// the rule turned down while the freeze veto was measured, looked at frame by
// frame, were that: the thrown player took exactly the throw's own release
// damage — 3% from Sheik's down throw, 3% from Captain Falcon's up throw —
// and froze with a shield or a bystander their body had just hit.
//
// Taking no more than the release damage isn't enough on its own: over
// replays 401-600 that fixed 38 labelled hits but gave 4 wrong answers, each a
// thrown player hit by somebody else's attack for less than a big release
// (Mario's, Luigi's and Jigglypuff's throws). So it also needs what the body
// hit — a shield that froze on this frame, or a bystander hit on it, within
// reach — and nobody in reach frozen by a hit of their own, which a third
// party's attack would leave. With those, replays 401-600 gave 35 right and 1
// wrong: a Jigglypuff hit on the very frame her own attack caught the thrown
// player. So a player in reach hit mid-attack on that frame leaves it open
// too. Measured with that, on top of the freeze rules: 56 labelled hits
// right over the first 400 replays and 20 over replays 401-600, none broken
// and no new wrong answers.
const RELEASE_ATTACKER_RADIUS = 45;
// A grab that hasn't become a pummel or a throw — reaching, pulling in,
// holding, letting go — has no hitbox of its own, so a player hit in one
// caught nobody. A Sheik reaching for a grab was hit by a thrown Fox's body on
// the frame Sheik's down throw let him go, and the trade guard below turned
// the release down. Measured: 4 labelled releases right over the first 400
// replays and 1 over replays 401-600, nothing else changed.
const GRAB_ONLY_STATES = [0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xda]; // Catch, CatchPull, CatchDash, CatchDashPull, CatchWait, CatchCut
// And an attack with no hitbox out on its frame caught nobody either -- ftColl_80078C70 tests a fighter's hitboxes
// against another fighter only while live, passing over a HitCapsule_Disabled one (ft/ftcoll.c at 79b13a3) -- and
// isAttackState counts the standard attacks, the grabs and throws, the floor and edge attacks and every state from 341
// up, a smash held at its charge among them (Ness's forward smash is 341: ftNs_MS_AttackS4 = ftCo_MS_Count,
// ftNess/forward.h at 79b13a3). A bystander is read as a possible trade only with a window of their
// move out on the frame they were on or the one after (damagesOutOn, read as every damage test reads it); where the disc
// gives the move no windows (a projectile special, a state it does not list), or window damage is off
// (SDS_NO_WINDOW_DAMAGE=1, under which damagesOutOn reads nothing), the guard stands as it was. 20230111T153656 f7744: a
// Popo's forward throw let a Sheik go for its release, 4.75 (5 at 0.95; PlPp.dat subaction 247, scripts/dump-subaction.mjs:
// the release's 5 set on frame 0, letting go on 28), and her body took a Ness 2.9 units off for 6.00 -- he held his
// forward smash's charge on its frame 10, its hitboxes coming out on 16 (PlNs.dat subaction 62) -- and the guard read him
// as a trade, so the release went to the general path, which gave it to his bat. Measured in scratch by the residue
// investigation of 28 Oct 2026 (.cache/debug/wf-f7744-ra.mjs and wf-f7744-cost-ra.mjs, wf-f7744-cost-net.mjs, blinded as
// each harness blinds: every scoreable replay of both sets read for the frames the two guards disagree on, 284 in 243
// replays, and of the older ones the 72 Ness games and walk indices 600-900 and 3000-3350), not by the harness: f7744
// wrong -> right, the Popo by the throw rule, and 82 right answers moved from exact damage to the throw rule, the same
// player each (50 on the scoreable replays, 32 on the older); nothing turned wrong or open. Measured with the other
// readings of the residue investigation of 28 Oct 2026, all on together (.cache/full-rx28, full-new-rx28 and
// precision-*-rx28 against their shtx arms), every changed answer re-run under each alone
// (.cache/debug/attr-rx28/join.txt): f7744 wrong -> right, the Popo by the throw rule, over replays 600-1700, the one
// error it fixed; and 192 right answers moved from exact damage to the throw rule, the same player each -- 45 over the
// main collection's scoreable replays and 5 over the second set, the same 50 hits the scratch count found, and 142 over
// the older replays (23 over replays 1-600, 30 over 600-1700 and 89 over 3000-5356), the scratch count's 32 among them;
// nothing anywhere turned wrong or open. SDS_NO_RELEASE_GUARD_HITBOX=1 turns it off.
function hitboxCouldBeOut(characterName, post) {
  if (!windowDamage() || !characterName || !getMoveDamageWindows(characterName, post.actionStateId)) return true;
  return damagesOutOn(characterName, post.actionStateId, counterOneFrameOn(post)) != null || damagesOutOn(characterName, post.actionStateId, post.actionStateCounter) != null;
}
function releaseDamageOnly(frames, frameNumber, victimIndex, playerIndices, throwerIdx, characterByIndex, group = "players") {
  const now = frames[frameNumber].players[victimIndex].post;
  const before = frames[frameNumber - 1].players[victimIndex].post;
  const info = infoFor(characterByIndex.get(throwerIdx));
  const release = info ? getThrowReleaseDamage(info.name, frames[frameNumber - 1][group]?.[throwerIdx]?.post?.actionStateId) : null;
  if (release === null || hitDamage(now, before) > release + 0.01) return false;
  let struck = false;
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex || otherIdx === throwerIdx) continue;
    const other = frames[frameNumber].players[otherIdx]?.post;
    const otherBefore = frames[frameNumber - 1].players[otherIdx]?.post;
    if (!other || !otherBefore) continue;
    const dist = Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY);
    // Frozen by a hit of their own that could have dealt this damage
    // (frozenMoveDamageRange, by resolveViaAttackerFreeze).
    if (dist <= RELEASE_ATTACKER_RADIUS && connectedThisFrame(frames, frameNumber, otherIdx) === true && freezeCouldDeal(frames, frameNumber, otherIdx, characterByIndex, hitDamage(now, before), false)) return false;
    // Hit on this frame mid-attack: they may have caught the thrown player as
    // they were caught themselves, a trade the freeze can't show.
    const attacking = isAttackState(otherBefore.actionStateId) && !GRAB_ONLY_STATES.includes(otherBefore.actionStateId);
    if (dist <= RELEASE_ATTACKER_RADIUS && hitDamage(other, otherBefore) > 0 && attacking && (process.env.SDS_NO_RELEASE_GUARD_HITBOX === "1" || hitboxCouldBeOut(infoFor(characterByIndex.get(otherIdx))?.name, otherBefore))) return false;
    if (dist <= THROWN_COLLISION_RADIUS && freshHitlag(other, otherBefore) && (inRange(other.actionStateId, GUARD_RANGE) || hitDamage(other, otherBefore) > 0)) struck = true;
  }
  return struck;
}

// A thrown fighter is itself a hitbox. Melee gives every fighter a thrown
// hitbox (x1064_thrownHitbox in the decomp) that is switched on when they're
// thrown, owned by whoever threw them, and switched off once their knockback
// slows below a common-data speed (ftCo_Damage.c). Anyone the flying fighter
// runs into is hit, and the hit is credited to the thrower (ftcoll.c) — the
// thrown player's own teammate included; only the thrower is exempt. The
// flying fighter freezes in hitlag on that frame without taking damage. Over
// the first 400 replays, 180 labelled hits had a recently thrown fighter in
// reach frozen like that and the game credited the thrower; in the 39 that
// didn't, someone was attacking the victim themselves
// (scripts/probe-thrown-hits.mjs) — so this only gets asked once move timing
// has found nobody. Measured: 146 labelled hits went right over the first 400
// replays and 66 over replays 401-600, all of them previously unresolved, and
// nothing else changed.
// Superseded in part (29 Oct 2026, read off the disc and ftCo_Thrown.c,
// ftCo_Damage.c and fighter.c at 79b13a3): "switched on when they're thrown"
// is too broad. The throw and its release give the box an owner, and only a
// script that makes it carries it -- the DamageFly states', and six
// throwers' ThrownB -- so a forward, back or up throw let go short of tumble
// leaves a fighter with no body at all, and the rule passes such a flyer
// over (DAMAGE_FLY_RANGE).
// One of the two broken hits still wrong over games 2100-2800 is a throw
// swinging its victim into a bystander, and this rule cannot have it.
// Game_20260730T164312 frame 581: a Sheik forward-throws a Luigi straight into
// a Marth who is himself being down-thrown by a Falco. Her attack instance
// takes the Marth for 3.00 on that frame and then releases the Luigi for 2.00
// four frames later -- and 2.00 is exactly her forward throw's release damage,
// so the instance is hers beyond doubt, one throw reaching two players.
//
// What this rule wants is the flying body freezing on contact, and here nobody
// freezes but the Sheik: not the Luigi she is swinging, not the Marth, who is
// mid-throw himself and may be why. Waiving the victim's freeze was measured
// and changes nothing, because the flyer's test fails too. Taking the
// thrower's own freeze as the evidence instead -- defensible, since a release
// freezes nobody on the throwing side, so a thrower who freezes has had
// something of theirs connect -- was measured as well: broken hits go from
// 3,807 right and 2 wrong to 3,806 and 3, and it does not even answer this
// one. Both are left out.
//
// Watched frame by frame by somebody who could, and it is hard to see there
// too. The instance record is what settles it.
const THROWN_COLLISION_LOOKBACK = 30;
const THROWN_COLLISION_RADIUS = 30;
// ftCo_MS_DamageFlyHi through ftCo_MS_DamageFlyRoll (87-91, ftCommon/forward.h at 79b13a3): of the damage states
// DamageHi1 through DamageFlyRoll (75-91) the only ones whose scripts make a thrown body's hitbox, DamageHi1 through
// DamageAir3 making none. A thrown state's script can make one too -- six throwers' ThrownB, subaction 263, an 8
// (swungFromHold's note) -- and the gate that reads this, in resolveViaThrownCollision, leaves a flyer in a Thrown or
// cargo-thrown state on the frame before alone (letGoNow). SDS_NO_FLYER_DAMAGEFLY=1 turns the gate off.
const DAMAGE_FLY_RANGE = [0x57, 0x5b];

// A thrown body's own hitbox, read exactly. Every fighter's DamageFly scripts --
// DamageFlyHi, N, Lw, Top and Roll -- make hitbox 0 of 6 on their first frame (read off the disc with
// scripts/dump-subaction.mjs, Fox's, Jigglypuff's and Marth's alike), a box flagged to come out only on a fighter being
// thrown (ftAction_8007121C at 79b13a3 skips a create command flagged xF_b4 where x1064_thrownHitbox has no owner). Its
// hit is logged to the thrower (ftColl_80076ED8: x1064_thrownHitbox.x134.owner), and the flyer's own lastAttackLanded
// turns to 1 on the frame it lands. So a bystander who took exactly 6.00 -- 3.00 held, halved -- on a frame a flyer's
// lastAttackLanded turned to 1 took the body, and the thrown-collision rule, asked after move timing because a frozen
// flyer beside a victim is weak evidence alone, is asked first there. 20230102T000305 f700: a Falco down-thrown by a
// Captain Falcon was let go into a Sheik, 6.00 freezing 5, and move timing gave it to a Fox beside her.
//
// Measured with the nearer thrower in throwerOf (SDS_EXPERIMENTS=thrown-body-first, .cache/full-tbf2 against
// .cache/full-tro2, 23 Oct 2026), every answer compared: replays 1-600 92,277 / 9 -> 92,278 / 8, 600-1700 171,159 / 11
// -> 171,160 / 10 and 3000-5356 352,216 / 22 -> 352,220 / 19, scored against lastHitBy -- 20221217T213540 f1027, f700,
// 20220426T163120 f7440, 20220426T205326 f751 and 20220706T200738 f975 fixed and 20220719T193425 f6273 answered;
// labelled, broken and flinchless unchanged, and 3,140 right answers moved here, the same player each, 3,062 of them
// the thrown-collision rule's and 78 move timing's; nothing anywhere turned wrong or open. Asked without the fresh
// freeze (.cache/full-tbf) it took f358 as well. SDS_NO_THROWN_BODY_FIRST=1 turns it off.
const THROWN_BODY_DAMAGE = 6;
function resolveViaThrownBody(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_THROWN_BODY_FIRST === "1") return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before) return null;
  const held = inRange(before.actionStateId, HELD_LINKED) || THROWN_STATES.includes(before.actionStateId);
  const body = THROWN_BODY_DAMAGE * (held ? HELD_DAMAGE_SCALE : 1);
  // The body's hit is logged, so its victim freezes afresh for it, for the body's whole damage. A held fighter let go by
  // a holder the body launched takes the holder's slot-1 3 unfrozen (ftCo_800DCFD4), which a held 3.00 also is:
  // 20221222T144527 f358, a Sheik down-thrown by a Falco took his throw's 3 as a thrown Marth's body hit him, her
  // countdown going on, and asked no fresh freeze this read it as the Marth's thrower's.
  if (!freshHitlag(now, before)) return null;
  const booked = new Set();
  // A Nana's body too, under thrown-body-nana (thrownBodyNana) -- the victim's own Nana among them, whose body can land
  // on her Popo.
  for (const group of thrownBodyNana() ? ["players", "followers"] : ["players"])
    for (const i of playerIndices) {
      if (group === "players" && i === victimIndex) continue;
      const flyer = frames[frameNumber][group]?.[i]?.post;
      const flyerBefore = frames[frameNumber - 1][group]?.[i]?.post;
      if (flyer?.lastAttackLanded !== 1 || flyerBefore?.lastAttackLanded === 1) continue;
      const thrower = throwerOf(frames, frameNumber, i, playerIndices, group);
      if (thrower != null && thrower !== victimIndex) booked.add(thrower);
    }
  if (booked.size !== 1) return null;
  const [thrower] = booked;
  const damage = hitDamage(now, before);
  const crouched = freezeCrouched(now, before);
  const reads = (sum, whole) => Math.abs(damage - sum) <= EXACT_DAMAGE_TOLERANCE && now.hitlagRemaining === hitlagForWhole(whole, false, crouched);
  // Or the body and its thrower's own hitbox, coming out on the frame the throw let go, both the thrower's: the freeze
  // the larger whole damage's. 20220425T000807 f50: a Jigglypuff's forward throw let go of a Marth whose body hit a Fox
  // as her throw's own 7 did -- 13.00, freezing 5 -- and exact damage gave it to the other Marth. Measured
  // (SDS_EXPERIMENTS=thrown-body-and-own, .cache/full-tkl against .cache/full-tbd, 23 Oct 2026), every answer compared:
  // f50 fixed, and 35 right answers moved here off the two-hit launch, the same player each; nothing else changed for
  // it. SDS_NO_THROWN_BODY_AND_OWN=1 turns it off.
  const withOwn = () =>
    !held &&
    process.env.SDS_NO_THROWN_BODY_AND_OWN !== "1" &&
    throwOwnHits(frames, frameNumber, playerIndices, characterByIndex, thrower).some((own) => own.box.element !== "electric" && reads(body + own.landed, Math.max(body, Math.trunc(own.landed) || 1)));
  if (!reads(body, body) && !withOwn()) return null;
  // The read below holds its trade partners to a hitbox out (struckBeside's note; off under SDS_NO_PARTNER_HITBOX=1),
  // and is told it is this read's, which lets a booked flyer through its hurt guard (thrownBodyBooked).
  const read = resolveViaThrownCollision(frames, frameNumber, victimIndex, playerIndices, process.env.SDS_NO_PARTNER_HITBOX !== "1" ? characterByIndex : null, true);
  return read && read.index === thrower ? { index: read.index, method: "thrown-body" } : null;
}

/** A thrower's own hitboxes coming out on this frame, at their rebuilt stale factors, unhalved. */
function throwOwnHits(frames, frameNumber, playerIndices, characterByIndex, thrower) {
  const was = frames[frameNumber - 1]?.players[thrower]?.post;
  const name = infoFor(characterByIndex?.get(thrower))?.name;
  if (!was || !name || !THROW_STATES.includes(was.actionStateId)) return [];
  const animation = throwerAnimation(frames, frameNumber, thrower);
  const moveId = moveIdOf(name, was.actionStateId);
  if (!animation || moveId == null) return [];
  const factors = [
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, thrower, moveId),
    staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, thrower, moveId, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
  ].filter((f) => f != null);
  const firing = (w) => w.start > animation.from + 0.01 && w.start <= animation.to + 0.01;
  return (getMoveHitboxes(name, was.actionStateId) ?? [])
    .filter((box) => typeof box.damage === "number" && box.damage > 0 && (box.windows ?? []).some(firing))
    .flatMap((box) => factors.map((f) => ({ box, landed: Math.fround(box.damage * f) })));
}
function resolveViaThrownCollision(frames, frameNumber, victimIndex, playerIndices, characterByIndex = null, bodyRead = false) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  // The victim was really hit this frame: their hitlag started fresh.
  // Waiving this for a victim who is mid-throw, on the theory that a scripted
  // throw animation may not freeze, was tried and changes nothing on either
  // held-out set: the one case it was aimed at fails the flyer's freeze test
  // just below as well, and waiving both would leave the rule with no evidence
  // at all.
  if (!now || !before || now.hitlagRemaining == null || !victimFroze(now, before)) return null;
  const throwers = new Set();
  // Every player but the victim, and under thrown-body-nana every Nana, the victim's own among them (thrownBodyNana).
  const flyers = playerIndices.filter((i) => i !== victimIndex).map((i) => ["players", i]);
  if (thrownBodyNana()) for (const i of playerIndices) flyers.push(["followers", i]);
  for (const [group, flyerIdx] of flyers) {
    const flyer = frames[frameNumber][group]?.[flyerIdx]?.post;
    const flyerBefore = frames[frameNumber - 1][group]?.[flyerIdx]?.post;
    if (!flyer || !flyerBefore) continue;
    const nana = group === "followers";
    // Damage on this frame means the flyer was hit rather than doing the
    // hitting — unless they were let go this very frame, which lands the
    // throw's own damage on them. Over the first 400 replays, 180 hits on a
    // bystander came on the release frame; allowing it put 111 more labelled
    // hits right there and 46 over replays 401-600, against 3 new wrong
    // answers, each an attack that caught the thrown fighter on that same
    // frame.
    // A player thrown from Donkey Kong's shoulders is let go the same way,
    // taking the cargo throw's own damage as their body lands on somebody.
    const letGoNow = THROWN_STATES.includes(flyerBefore.actionStateId) || inRange(flyerBefore.actionStateId, CARGO_THROWN_RANGE);
    // Nor when it was the victim's own attack that hit the flyer on this
    // frame: they traded, and its body still landed. Sheik threw her teammate
    // Jigglypuff into the other Jigglypuff's forward smash: the smash took
    // 15.98 off the flyer and the flyer's body 6.00 off the smasher, credited
    // to Sheik, and with the flyer skipped the trade rule gave it to the
    // flyer. A flyer hit on this frame froze from that hit, though, which
    // doesn't show its body landing, so anyone else beside the victim who
    // connected on this frame explains the hit just as well: Sheik threw Fox
    // into Peach's side B as Mario's down aerial caught her for 2.00, Mario
    // frozen 3 frames with her 3. So does anyone beside the victim hit on
    // this frame in the middle of an attack, who may have landed it as they
    // were caught, as the freeze rule reads them: Fox threw Samus into
    // Sheik's neutral aerial as Luigi's and Sheik's traded, 15.00 to Sheik
    // and 14.00 to Luigi, and the game gave Sheik's to Luigi. Measured: 3
    // labelled hits right over the first 200 replays, 7 over replays 201-400
    // and 3 over 401-600, 12 of the 13 wrong before; nothing broken. Without
    // the guards the Mario hit went to Sheik and the Luigi hit to Fox. Taken
    // for anyone hit mid-attack, the second guard also left open two hits the
    // rule had answered rightly, one each over 1-200 and 201-400; held to the
    // victim's trade partners (below), it answers the one over 201-400 again,
    // and still leaves the other open, where it was the victim who had hit
    // the player caught mid-attack.
    const struckBeside = (i) => {
      const post = frames[frameNumber].players[i]?.post;
      const was = frames[frameNumber - 1].players[i]?.post;
      if (!post || !was || Math.hypot(post.positionX - now.positionX, post.positionY - now.positionY) > MOVE_HIT_FRAME_RADIUS) return false;
      if (connectedThisFrame(frames, frameNumber, i) === true) return true;
      // Hit mid-attack only stands for having traded with the victim when it
      // was the victim who hit them — the reciprocal trade rule's own
      // evidence; a player caught mid-attack by somebody else says nothing
      // about the victim. Nana counts for the Ice Climbers. Measured: 1
      // labelled hit right over replays 201-400 that had been left open, and
      // nothing else changed there or over replays 1-200 and 401-600.
      // And where the thrown-body read asks (resolveViaThrownBody passes the characters; the chain's own calls do
      // not), a partner hit mid-attack stands for the trade only where their move had a hitbox out on the frame
      // (hitboxOutOneFrameOn): one caught with no box of their move out has landed nothing with it. Every fighter's
      // script runs (Fighter_procAnim, set up at priority 1) before any hitbox is checked (Fighter_procAttackColl, 13;
      // fighter.c at 79b13a3), so a box whose create command is on a later frame than the move has reached does not
      // exist when the frame's hits are.
      // 20261019T190110 f10702: a Falco forward-threw a Fox into a Marth's up tilt, the up tilt taking 7.44 off the Fox
      // and 8.37 off a Jigglypuff beside him, and the Fox's body 6.00 off the Marth, freezing him 5, the record naming the
      // Falco. The Jigglypuff, 11.7 off the Marth and caught on her forward aerial's counter 5 to 6, passed as the Marth's
      // partner, though the aerial makes its first boxes on frame 7 (PlPr.dat subaction 69, scripts/dump-subaction.mjs);
      // with the flyer skipped the read was empty, and the landed signature named the Fox himself. Nana is read by her
      // own frame data (FOLLOWER_NAME).
      // Measured in scratch by the residue investigation of 28 Oct 2026 (the patched copies .cache/debug/wf-f10702-ra.mjs,
      // -ref-ra.mjs and -cost-ra.mjs; every hit whose thrown-body or thrown-collision reading moved re-run blinded through
      // the full resolver), not by the harness: over the second set only f10702 moves, P0 by signature-contested to P3 by
      // thrown-body, the record's; over replays 1700-3000 nothing; over 0-900, scored against lastHitBy, one method,
      // 20221207T201218 f229, trade to thrown-body for the same player, a Jigglypuff on her back aerial's counter 7 to 8
      // with its first window at 9. Moving a frozen partner on by one, as first sketched, made 12 of the 62 partner
      // readings the test lifted on any thrown-collision call over those three slices (2,452 replays; -cost-ra.mjs,
      // walked by .cache/debug/wf-f10702-cost-pop.mjs), each frozen at hitlag 2 or more with the counter as it stood
      // inside a window -- 20261014T155237 f1445, a Jigglypuff frozen at hitlag 3 on her down aerial's counter 12,
      // inside its 11-12, landed it on the victim that frame; held as counterOneFrameOn holds it, those 12 stand and
      // the same two hits move (the 14 replays concerned re-run in full). Asked on every thrown-collision call over the
      // same 2,452 replays, it moved the same two and bought nothing more, so the chain's own calls keep the guard as
      // it was. Measured with the other readings of the residue investigation of 28 Oct 2026, all on together
      // (.cache/full-rx28, full-new-rx28 and precision-*-rx28.txt against their shtx arms: both scored sets and the
      // older replays), every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): f10702 fixed,
      // P0 by signature-contested to P3 by thrown-body, and f229's right answer moved from trade to thrown-body over
      // replays 1-600, the same player. Of the 768 answers the readings together changed, no other is one it gives
      // alone (an answer it moved and another moved back would not show); neither game had an Ice Climbers in it;
      // nothing anywhere turned wrong or open. SDS_NO_PARTNER_HITBOX=1 turns it off.
      const tradedMidAttack = (p, w, wBefore, name) =>
        !!p && !!w && hitDamage(p, w) > 0 && isAttackState(w.actionStateId) && p.lastHitBy === victimIndex && (!characterByIndex || !name || hitboxOutOneFrameOn(name, w, wBefore));
      return (
        tradedMidAttack(post, was, frames[frameNumber - 2]?.players[i]?.post, infoFor(characterByIndex?.get(i))?.name) ||
        tradedMidAttack(frames[frameNumber].followers?.[i]?.post, frames[frameNumber - 1].followers?.[i]?.post, frames[frameNumber - 2]?.followers?.[i]?.post, FOLLOWER_NAME)
      );
    };
    const thrower = throwerOf(frames, frameNumber, flyerIdx, playerIndices, group);
    // Nor the thrower, whose own connecting would credit the same player.
    // A Nana flyer is held to her release alone, as the reading was counted (thrownBodyNana): struckBeside and
    // shotByOwnThrower read a player flyer's neighbours and shots, and neither is asked of her.
    const tradedWithVictim = !nana && flyer.lastHitBy === victimIndex && !playerIndices.some((i) => i !== victimIndex && i !== flyerIdx && i !== thrower && struckBeside(i));
    // Nor when the damage was the throw's own: Fox and Falco shoot the fighter they have just
    // thrown (resolveViaThrowLaser), and a shot can land on the frame the body does
    // (shotByOwnThrower).
    const shotByThrower = !nana && thrower !== null && shotByOwnThrower(frames, frameNumber, flyerIdx, thrower);
    // Nor, on the thrown-body read's own call, a flyer whose own lastAttackLanded turned to 1 on the frame, no item of
    // theirs about, and whose hitter, where neither its thrower nor the victim, landed less than the victim took
    // (thrownBodyBooked).
    const booked =
      bodyRead &&
      !nana &&
      thrownBodyBooked() &&
      flyer.lastAttackLanded === 1 &&
      flyerBefore.lastAttackLanded !== 1 &&
      !itemOfTheirsOut(frames, frameNumber, flyerIdx) &&
      (flyer.lastHitBy === thrower || flyer.lastHitBy === victimIndex || !playerIndices.includes(flyer.lastHitBy) || hitterDealtLess(frames, frameNumber, flyer.lastHitBy, hitDamage(now, before)));
    if (hitDamage(flyer, flyerBefore) > 0 && !letGoNow && !tradedWithVictim && !shotByThrower && !booked) continue;
    if (flyer.hitlagRemaining == null || noFreshHitlag(flyer, flyerBefore)) continue;
    // A Nana not let go on the frame frozen for her body's own landing, and on the chain's own calls her victim holding
    // the body's figure (thrownBodyNana).
    if (nana && ((!letGoNow && !nanaBodyFreeze(flyer)) || (!bodyRead && !tookBodyFigure(now, before)))) continue;
    if (Math.hypot(flyer.positionX - now.positionX, flyer.positionY - now.positionY) > THROWN_COLLISION_RADIUS) continue;
    // Nor a flyer in a state with no body to land. Of the damage states DamageHi1 through DamageFlyRoll only the
    // DamageFly scripts make the body's hitbox -- DamageHi1 through DamageAir3 (subactions 165-176) make none,
    // DamageFlyHi through DamageFlyRoll (177-181) hitbox 0 of 6 on their first frame, in every one of the 25 fighter
    // files (read off the disc with scripts/dump-subaction.mjs, 29 Oct 2026; src/data/framedata-disc.json's 27
    // characters alike) -- and a forward, back or up throw let go short of tumble leaves its fighter in one of
    // DamageHi1 to DamageAir3: the release sets the body's owner (ftCo_800DE7C0 and fn_800DE798, ftCo_Thrown.c at
    // 79b13a3) and ftCo_8008DCE0 (ftCo_Damage.c) takes the state from a table by knockback level. A down throw's
    // release is DamageFlyTop whatever its knockback: ftCo_800DD724 (ftCo_Throw.c) passes motion_id == 222 (ThrowLw),
    // which ftCo_800DE7C0 turns into an arg1 of 90, and ftCo_8008DCE0 takes an arg1 other than -1 as the state, at
    // knockback level 3 (read in the review of 29 Oct 2026). So unless the flyer was in a Thrown or cargo-thrown state
    // on the frame before (letGoNow), the state it was in then, the one the collision ran in (unless a landing or a
    // ledge changed it earlier in this frame, which is not checked), must be a DamageFly state. A Thrown state stays as
    // it was. Its script can make a body too: six throwers' ThrownB, subaction 263, an 8 at 361 (swungFromHold's
    // note). And on a release frame a body that landed can show DamageN or DamageAir after, relaunched by a second hit
    // (the Jigglypuff forward throws at 20221228T172909 f229, 20260709T152502 f6580 and 20220310T212902 f3396: the
    // release's 5 and the throw's own 7, both on frame 10 of PlPr.dat's ThrowF, as read by the residue
    // investigation). On a swing's first frame the flyer was held on the frame before and is passed over, but
    // throwerOf, which walks back through damage states to a Thrown one, names no thrower behind a capture state
    // either, so no answer is lost there (read off the code, not measured).
    // 20230105T152805 f11817: a Marth's forward throw let go of a Sheik into DamageAir3 (86), and she stayed in it 25
    // frames, never in a DamageFly state; overlapping a Mario as his jab hit her for 2.76, she froze fresh, and this rule
    // gave his 12.00, freezing 7, to the Marth. It was a Bowser's forward tilt, which took the shielding Marth for 14.00
    // on the same frame -- the 12.00 its 12 box exactly, no room for the body's 6 -- and lastHitBy names the Bowser.
    // (Her knockback speed had also fallen to 1.12, under the decomp's cutoff, THROWN_HITBOX_SPEED; that test is not
    // part of this one.) Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f11817-ra.mjs,
    // and .cache/debug/wf-f11817-cost-ra.mjs walked by wf-f11817-cost-walk.mjs over every frame of the 1,203 recorded
    // games, the second set's 252 and the older replays at walk indices 0-1700, blinded), not by the harness: the rule's
    // own answer changed on 555 frames, 469 of them a victim who took no damage, which neither harness scores; over the
    // 74,504 hits of the games it changed in, f11817 went right (the Bowser, by the contested signature) and
    // 20260715T161309 f1507 moved to the contested signature for the same player, its flyer in DamageAir2 (85) and
    // re-hit since its throw; no other answer changed. Measured with the other readings of the residue investigation of
    // 28 Oct 2026, all on together (29 Oct 2026; .cache/full-rx28, full-new-rx28 and precision-*-rx28.txt against the
    // shtx arm's, both scored sets and the older replays), every changed answer re-run under each reading alone and in
    // five pairs (.cache/debug/attr-rx28/join.txt): of the 768 answers that changed, this reading alone gives two --
    // f11817 fixed over replays 600-1700, scored against lastHitBy, the Marth by thrown to the Bowser by the contested
    // signature, and f1507, a flinchless hit of the main collection, moved from thrown to the contested signature for
    // the same player -- and none over replays 3000-5356, which the scratch walk had not reached. Nothing anywhere
    // turned wrong or open. SDS_NO_FLYER_DAMAGEFLY=1 turns it off.
    if (process.env.SDS_NO_FLYER_DAMAGEFLY !== "1" && !letGoNow && !inRange(flyerBefore.actionStateId, DAMAGE_FLY_RANGE)) continue;
    if (thrower !== null && thrower !== victimIndex) throwers.add(thrower);
  }
  return throwers.size === 1 ? { index: [...throwers][0], method: "thrown" } : null;
}
// A thrown Nana's body, read as any thrown fighter's. No rule read a follower as a flyer: resolveViaThrownBody and this
// rule walked frames[k].players alone, throwerOf read a Nana only as a thrower (nana-thrown), and both loops skip the
// victim's index, so a Nana's body landing on her own Popo was passed over twice. It can land there: ftColl_80078C70
// (ft/ftcoll.c at doldecomp master 598987c), testing one fighter's hitboxes against another's hurtboxes, lets a fighter
// whose x1064_thrownHitbox has an owner past its same-player test, refusing only fighters of the thrower's player index
// (grabber_unk1, set with the owner by ftColl_8007B8CC), its team test reading the thrower's team (x119C_teamUnk); the
// record shows it at f8689 below. Under the switch both read every Nana as a flyer too -- her booking (lastAttackLanded
// turning to 1) and her fresh freeze off frames[k].followers -- and throwerOf walks her own Thrown state back to the
// throw (its `group`), the thrower a player or another index's Nana, never her own index (throwerOf's note). Here she
// is held to her release alone: hurt on the frame, she counts only where she was let go on it, struckBeside's trade and
// shotByOwnThrower's shots, which read a player flyer's, not asked of her. And her fresh freeze is held to her body's
// own landing's (nanaBodyFreeze): unhurt and frozen afresh she may have been tipped -- x18a0 sets her hitlag from
// x1840, the half, with no damage that frame (Fighter_procCollResolve, ft/fighter.c at 598987c), and the victim's own
// Nana is usually beside her Popo, so a move that tips her and fully hits him is a natural case. Her own landing's
// freeze is x1914, the largest whole damage she dealt (ftColl_80076ED8, ft/ftcoll.c): the body's 6, freezing 5, or its
// 3 on a held fighter, 4. A Nana let go on the frame is not held to it, as the review proposed it; a hit landing on her
// there, a throw's own hitbox, would set her freeze instead (inferred, not counted). And on the chain's own calls,
// which ask no figure of the victim, her victim is held to the body's 6.00, or 3.00 held, as resolveViaThrownBody holds
// it (tookBodyFigure): her body landing on somebody else as a third party hits the victim meets every other test. The
// body and its thrower's own hitbox together, which that read also takes, are left to it, the chain's calls carrying no
// characters to read the hitbox by. Both guards are the review's of 30 Oct 2026 (.cache/debug/rev-F-guards.mjs, REV_G2,
// and its stronger option); every Nana flyer the scan's answers read froze 5 (.cache/debug/rev-F-flyers.mjs), and every
// victim the chain's calls answered took 6.00. 20220327T010553 f3527: a Fox's down throw let a Nana go into
// DamageFlyTop for its 1, her lastAttackLanded turning 12 to 1, and her Popo, 5.3 units off, took exactly 6.00,
// freezing 5, his lastHitBy turning to the Fox -- open; f3528, the frame after, she froze afresh unhurt beside the
// Fox's own teammate, 6.00 freezing 5, lastHitBy the Fox's, with no booking this time -- x208C is not rewritten for a
// second victim (ftColl_800763C0, ft/ft_0763.c; OUTSTANDING.md 2e, "The last three past the reach") -- so this rule's
// chain call reads it. 20230102T162845 f9163: a Samus's down throw let a Nana go, her lastAttackLanded turning 0 to 1,
// and her Popo, 4.3 units off, took exactly 6.00, freezing 5, nobody else within 30 of him -- open; his lastHitBy was
// the Samus's already, from an earlier hit, and did not turn. The release there is 6, so her fresh 5 fits a release as
// well as her body's landing; what tells them apart is that a release freezes nobody (read off the frames by the
// verification: 20220405T204008's Fox let go at f7688 and 20220503T002817's Jigglypuff at f8864, both at hitlag 0), so
// a let-go Nana's fresh 5 is her body's 6 landing. The body's figure, owner and booking are resolveViaThrownBody's; the
// Nana's states, release, booking and freezes were read off those games' frames by the residue investigation of 30 Oct
// 2026 (group F, .cache/debug/op-result.json; .cache/debug/opF-dump.mjs, opF-fol.mjs) and re-read by its verification.
// Its scratch copy (OPF_NANA in .cache/debug/opF-ra.mjs) walked a Nana's flight by a 30-frame walk of its own; this
// port walks it with throwerOf's, and differs in three ways: the speed-held look-back is included, the nearer-thrower
// tie-break left out (throwerOf's note), and the player at her own index, her Popo, is never her thrower, where
// OPF_NANA's walk took him as one -- which, as he cannot grab her, can matter only where he is in a matching throw of
// somebody else as she is thrown. Counted in scratch with the other four switches built beside it and the review's
// guards in (.cache/debug/buildF/rev/scanFg.mjs, 30 Oct 2026: every hurt hit, 930,205, of the 5,659 games of
// D:/Slippi/doubles and D:/Slippi/2026-10, blinded as the harnesses blind, asked with the five off and all on, and each
// switch alone on every hurt hit of the class it can reach -- for this one the 19,408 of the games with an Ice
// Climbers; truth the record where the replay carries it, else lastHitBy), not by the harness: the five together
// changed 38 answers, and this alone 13. Five open hits answered -- f3527, f3528, f9163, and 20210223T012359 f6929 and
// 20210223T014302 f5451 -- three errors fixed, 20210223T020333 f288, f312 and f470, the 2021 games at walk indices
// 2944-2955 carrying no record and so scored by neither harness (the investigation's note); f470 a Nana 37 frames out
// of a Jigglypuff's up throw and still at 2.38, which the investigation's 30-frame walk did not reach and throwerOf's
// speed-held look-back does. Five right answers moved here, the same player each: 20221206T155511 f6486,
// 20230111T140039 f6588, 20230111T153148 f2201, 20230114T214126 f9279 and the second set's 20261022T193304 f8689, a
// Captain Falcon's thrown Nana on her Popo, the record naming the Falcon. Nothing turned wrong or open. The build's own
// count (.cache/debug/buildF/scanF.mjs) asked a switch alone only where the five together changed the answer; asked
// alone on its class, none changed more. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1
// readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each
// switch alone, .cache/debug/attr-b1/join.txt): 3 open hits answered (20220327T010553 f3527 and f3528, 20230102T162845
// f9163) and 5 right answers moved to another rule, the same player; nothing turned wrong or open. On by default;
// SDS_NO_THROWN_BODY_NANA=1 turns it off.
function thrownBodyNana() {
  return process.env.SDS_NO_THROWN_BODY_NANA !== "1";
}
// A flyer hurt on the frame by somebody else, its body landing all the same. The hurt guard passes over a flyer that
// took damage on the frame unless it was let go on it, traded with the victim or was shot by its thrower; under the
// switch, on the thrown-body read's own call (bodyRead) a flyer whose own lastAttackLanded turned to 1 on the frame
// passes it too. x208C is written on the lander's side only, by ftColl_800763C0 (ft/ft_0763.c; its one other writer is
// fighter.c's init, by a code search of doldecomp/melee in the verification of 30 Oct 2026), so another fighter's hit
// on the flyer cannot turn it. But 1 is FtMoveId_Default, not the body's alone: an item of the fighter's can carry it
// -- a thrown bomb, a dropped Beam Sword (ftColl_8007646C, swungFromHold's note; OUTSTANDING.md 2d, "Link's and Young
// Link's bombs by state, thrown or dropped" and "An item's own hitbox, swept over the frame") -- so, on the
// verification's caveat, the flyer passes only with no item of theirs listed on the frame or the one before
// (itemOfTheirsOut), a guard broader than the items that could carry the 1, which are not traced. The read that asks
// still holds the victim to the body's exact figure and freeze, and the booking to one thrower by throwerOf. And the
// booking shows the flyer's hitbox landed somewhere, not on the victim: where the flyer's lastHitBy names neither its
// thrower nor the victim, that third party's one move can take the flyer and the victim both, the flyer's body landing
// on somebody else in reach -- the flyer booked and frozen afresh by the hit, the victim at the body's figure, and the
// thrower credited with the third party's hit. So there the hitter must have frozen afresh, unhurt, for less than
// dealing the victim's damage would freeze it (hitterDealtLess), and is refused where it froze for no landing at all, a
// projectile's: x1914 is the largest whole damage a fighter dealt on the frame (ftColl_80076ED8, ft/ftcoll.c at
// doldecomp master 598987c: the int damage kept where above it), and an unhurt fighter freezes for it
// (Fighter_procCollResolve, ft/fighter.c). The guard is the review's of 30 Oct 2026 (.cache/debug/rev-F-guards.mjs,
// REV_G4); an Ice Climbers hitter read by each climber that froze afresh, one at least, is this port's, either climber
// able to have landed it. A lastHitBy no player's, as before a first hit, asks nothing. 20220405T204008 f7692: a Sheik
// forward-threw a Fox into DamageFlyN, and on f7692 a Roy's up special took him for 1.00 as his lastAttackLanded turned
// 15 to 1 and his body took the Sheik's teammate Falco, 11.2 units off, for exactly 6.00, freezing 5, lastHitBy turning
// to the Sheik: every test of the thrown-body read passed but this guard. The Roy froze 3 afresh, unhurt, under the 5
// the victim's 6 gives, and his up special makes no 6 (5 at most, src/data/framedata-disc.json's SpecialHi and
// SpecialAirHi). The two hits of thrownBodyShots, whose flyers' lastAttackLanded turned to 1, it answers too, their
// lastHitBy the thrower. Read by the residue investigation of 30 Oct 2026 (group F, OPF_BOOKED in
// .cache/debug/opF-ra.mjs, with no item guard) and verified there. Counted in scratch as thrownBodyNana's note says,
// alone on every hurt hit frozen afresh beside a player or Nana whose lastAttackLanded turned to 1, 6,721 of them, at
// any damage -- the investigation's count asked a victim at 6.00 or 3.00 only, which leaves out the body and its
// thrower's own hitbox together that the read also takes (the verification's point) -- not by the harness: this alone
// changed 3 answers, all open hits answered -- f7692, 20220503T002817 f8872 and 20221223T151329 f587 -- and nothing
// turned wrong or open. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings,
// .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch
// alone, .cache/debug/attr-b1/join.txt): 3 open hits answered (20220405T204008 f7692, 20220503T002817 f8872,
// 20221223T151329 f587, the last two by thrown-body-shots alone as well); nothing else changed. On by default;
// SDS_NO_THROWN_BODY_BOOKED=1 turns it off.
function thrownBodyBooked() {
  return process.env.SDS_NO_THROWN_BODY_BOOKED !== "1";
}
/** Was an item of this fighter's listed on the frame or the one before? */
function itemOfTheirsOut(frames, frameNumber, idx) {
  return [frames[frameNumber - 1], frames[frameNumber]].some((frame) => (frame?.items ?? []).some((item) => item.owner === idx));
}
/** Did a booked flyer's hitter land, with its body, less than the victim took? Each climber that froze afresh, one at least, unhurt and for less. */
function hitterDealtLess(frames, frameNumber, hitter, victimDamage) {
  const most = hitlagForWhole(Math.trunc(victimDamage), false, false);
  const froze = ["players", "followers"]
    .map((group) => [frames[frameNumber][group]?.[hitter]?.post, frames[frameNumber - 1][group]?.[hitter]?.post])
    .filter(([post, was]) => freshHitlag(post, was));
  return froze.length > 0 && froze.every(([post, was]) => !!was && !(hitDamage(post, was) > 0) && post.hitlagRemaining < most);
}
/** A Nana flyer's fresh freeze her body's own landing's: its 6, or its 3 on a held fighter, the lander's x1914. */
function nanaBodyFreeze(flyer) {
  return [THROWN_BODY_DAMAGE, THROWN_BODY_DAMAGE * HELD_DAMAGE_SCALE].some((whole) => flyer.hitlagRemaining === hitlagForWhole(whole, false, false));
}
/** Did the victim take the body's figure, its 6.00 or 3.00 held, as resolveViaThrownBody reads it? */
function tookBodyFigure(now, before) {
  const held = inRange(before.actionStateId, HELD_LINKED) || THROWN_STATES.includes(before.actionStateId);
  return Math.abs(hitDamage(now, before) - THROWN_BODY_DAMAGE * (held ? HELD_DAMAGE_SCALE : 1)) <= EXACT_DAMAGE_TOLERANCE;
}

// Had a fighter's move a hitbox out on the frame after `was`, by its windows (getMoveHitFrameWindows)? The frame it
// reached is counterOneFrameOn's -- the counter standing still while they are frozen at hitlag 2 or more -- moved on by
// the step the counter took from `wasBefore` where it rose in the same state, so a move played at another rate keeps
// its own, and by one otherwise; a window is out from its first frame to just short of the frame after its last. A move
// with no windows answers yes: it is not known to have had nothing out. Asked by struckBeside, in
// resolveViaThrownCollision, for the thrown-body read (SDS_NO_PARTNER_HITBOX=1 turns it off).
function hitboxOutOneFrameOn(characterName, was, wasBefore) {
  const windows = getMoveHitFrameWindows(characterName, was.actionStateId);
  if (!windows.length) return true;
  const step = wasBefore?.actionStateId === was.actionStateId && was.actionStateCounter > wasBefore.actionStateCounter ? was.actionStateCounter - wasBefore.actionStateCounter : 1;
  const counter = was.actionStateCounter + (was.hitlagRemaining >= 2 ? 0 : step);
  return windows.some(({ totalFrames, start, end }) => {
    const frame = totalFrames ? counter % totalFrames : counter;
    return frame >= start - 0.01 && frame < end + 0.99;
  });
}

// Was a flyer's damage on this frame their own thrower's shots? Fox and Falco shoot the fighter
// they have just thrown, during their up, back and down throws (resolveViaThrowLaser), so the
// flying body can take a shot on the frame it lands on somebody -- the throw's own damage, not
// a third party's attack, which is what resolveViaThrownCollision's "the flyer was hit" guard
// is for. Read as the throw-laser rule reads it: the thrower still throwing, a Blaster of
// theirs within reach of the flyer -- or one of its shots, since a Blaster can sit 33 units
// off while the shot it fired is 14 from the flyer -- and no more damage than the Blasters out
// could deal.
//
// Measured before it was built (scripts/probe-thrown-body-lasers.mjs, every scoreable replay,
// blinded and masked as the harness masks): 91 hits on a fighter frozen fresh beside such a
// flyer, frozen fresh too, the record naming an attacker -- all 91 the thrower's. The chain
// answered 80 of them, all right, and left 11 open: the residue ledger's throw class, a
// bystander hit for 6.00 and frozen 5 by a body that took 1.52 to 1.82 from its thrower's
// lasers on the same frame.
//
// Then over the whole collection (.cache/full-ts against .cache/full-tf2): labelled 197,361
// / 47, 141 open -> 197,372 / 47, 130 open, broken and flinchless unchanged -- the eleven
// answered, every one right, and no other answer changed. Replays 1-600, scored against
// lastHitBy: 92,208 / 25, 82 open -> 92,214 / 25, 76 open; of 7,746 hits there beside a
// fighter hurt and frozen on the same frame, eight answers changed, six open hits and two
// the launch rule had right, all eight the thrower's by lastHitBy, each checked on its
// frames -- in five of them the Blaster sat 38 to 55 units off and only its shots were in
// reach. SDS_NO_THROWN_SHOT=1 turns it off.
const THROW_LASER_SHOTS = [54, 55]; // the lasers a Blaster fires: It_Kind_Fox_Laser, It_Kind_Falco_Laser
function shotByOwnThrower(frames, frameNumber, flyerIdx, thrower) {
  if (process.env.SDS_NO_THROWN_SHOT === "1") return false;
  const now = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const flyer = now?.players[flyerIdx]?.post;
  const flyerBefore = prev?.players[flyerIdx]?.post;
  const throwerNow = now?.players[thrower]?.post;
  if (!flyer || !flyerBefore || !throwerNow || !THROW_STATES.includes(throwerNow.actionStateId)) return false;
  // The later readings below only where the flyer's lastHitBy names the thrower (thrownBodyShots).
  const ownShots = thrownBodyShots() && flyer.lastHitBy === thrower;
  const blasters = new Set();
  let shots = 0;
  for (const [frame, post] of [
    [now, flyer],
    [prev, flyerBefore],
  ]) {
    for (const item of frame?.items ?? []) {
      if (item.owner !== thrower) continue;
      // A Blaster's reach a shot's first frame further where the throw fires on the frame (thrownBodyShots).
      const firing = ownShots && throwShotFrames() && THROW_LASER_TYPES.includes(item.typeId) && throwFiresNow(frames, frameNumber, thrower, THROW_SHOOTER[item.typeId]);
      if (Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY) > THROW_LASER_RADIUS + (firing ? THROW_SHOT_SPEED[item.typeId] : 0)) continue;
      if (THROW_LASER_TYPES.includes(item.typeId)) blasters.add(item.spawnId);
      if (THROW_LASER_SHOTS.includes(item.typeId)) shots++;
    }
  }
  if (!blasters.size && !shots) return false;
  let most = Math.max(blasters.size, 1) * ITEM_MAX_DAMAGE[74] * MOVE_DAMAGE_CEILING;
  // And the cap as resolveViaThrowLaser counts it (thrownBodyShots, throwShotCap): the thrower's shots out on the frame
  // before within THROW_LASER_RADIUS of the flyer, and one where the throw fires on the frame, at a shot's 2, the
  // Blasters' allowance its floor.
  if (ownShots) most = Math.max(most, throwShotCap(frames, frameNumber, thrower, flyerBefore));
  return hitDamage(flyer, flyerBefore) <= most + 0.01;
}
// shotByOwnThrower read as the throw-laser rule reads a throw's shots. It was built before both of that rule's later
// readings -- a shot's first-frame travel on the frame its throw fires (throwFiresNow's note) and the cap counted by
// the shots (resolveViaThrowLaser's, at its end) -- and under the switch it takes both, as that rule takes them: a
// Blaster of the thrower's in reach THROW_SHOT_SPEED further on a frame the throw fires, and the flyer's damage as much
// as the thrower's shots out on the frame before within THROW_LASER_RADIUS of the flyer and one fired on the frame
// could deal, at a shot's 2 x MOVE_DAMAGE_CEILING, the Blasters' allowance its floor (throwShotCap, the throw-laser
// rule's own). Both only where the flyer's lastHitBy names the thrower (ownShots): read whoever dealt it, the wider cap
// -- as much as 4.61 with one shot out and one fired, 6.91 with two out -- would let a third party's knockback hit on
// the flyer through the hurt guard, its fresh freeze then that hit's and no sign of the body, on every call of the
// thrown-collision rule, the chain's own included. A shot's hit is logged to its owner (ftColl_80078998, ft/ftcoll.c at
// doldecomp master 598987c), and the shots on f8872 applied no knockback (her launch decaying 2.756 to 2.706, read by
// the verification of 30 Oct 2026), so a third party's knockback hit beside them would name itself, by the review's
// reading. The guard is the review's of 30 Oct 2026 (.cache/debug/rev-F-guards.mjs, REV_G3); the Blasters' reach and
// allowance, as ba19a64 had them, are asked as before. 20221223T151329 f587: a Fox's back throw, firing on its script's frame 21 as
// his counter went 20.0 to 21.11 at 10/9, took its flyer, a Sheik, for 1.82 -- no shot of the throw ever listed, each
// landing on the frame it was fired -- as her body took her teammate for 6.00, freezing 5, lastHitBy turning to the
// Fox; the Blaster, at the Fox, was 30.15 units off her on the frame before and 31.8 on it, past THROW_LASER_RADIUS.
// 20220503T002817 f8872: a Fox's up-throw shots #87 and #88, listed 9.3 and 12.2 units from his flyer, a Jigglypuff, on
// the frame before and gone on it, took her for 3.64 as her body took the Fox's teammate for 6.00, freezing 5,
// lastHitBy turning to the Fox; one Blaster's 3 x 1.15 + 0.01, 3.46, turned it down. Both were open, and both flyers'
// lastHitBy named the Fox. Read by the residue investigation of 30 Oct 2026 (group F, OPF_SHOTS in
// .cache/debug/opF-ra.mjs) and verified there; the shot frames are src/data/throw-release.json's and the shot's 2
// PlFx.dat's (resolveViaThrowLaser's note). thrownBodyBooked answers both as well. Counted in scratch as
// thrownBodyNana's note says, alone on every hurt hit of a victim frozen now, afresh or behind a countdown, with
// another player in a throw state on the frame, any character, 29,695 of them -- the investigation's count asked fresh
// freezes only, where the chain's calls reach shotByOwnThrower behind victimFroze, a freeze the countdown hides too
// (the verification's point) -- not by the harness: this alone changed 2 answers, f587 and f8872 answered, and nothing
// turned wrong or open. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings,
// .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch
// alone, .cache/debug/attr-b1/join.txt): 2 open hits answered (20220503T002817 f8872, 20221223T151329 f587, each by
// thrown-body-booked alone as well); nothing else changed. On by default; SDS_NO_THROWN_BODY_SHOTS=1 turns it off.
function thrownBodyShots() {
  return process.env.SDS_NO_THROWN_BODY_SHOTS !== "1";
}

// Who threw this player, when they were thrown within the lookback and have
// been tumbling ever since; null otherwise, or when it can't be told.
// Past THROWN_COLLISION_LOOKBACK, the walk goes on while the flyer is still moving fast enough to be a
// hitbox: the damage-flight physics switches the thrown hitbox off once |x8c_kb_vel| is below
// ftCommonData x1C8, 2.3 on the disc (ftCo_Damage.c at 800752f; scripts/read-ftcommondata.mjs). The
// population (scripts/probe-thrown-speed.mjs, every scoreable replay, the release frame and frames the
// thrower froze left out): beyond 30 frames, 13 hits credited to the thrower with the flyer at 2.3 or
// more and none below it.
//
// Measured as SDS_EXPERIMENTS=thrown-speed (10 Oct 2026; .cache/full-tsp, .cache/precision-*-tsp.txt),
// every answer compared: labelled 197,437 / 30, 58 open -> 197,438 / 29, 58 open, the residue ledger's
// 20250420T221846 f4203 fixed; replays 1-600 92,240 / 18 -> 92,242 / 16; the older replays 523,094 /
// 129 -> 523,096 / 127. No answer turned wrong; 74 right answers moved here from thrown-signature,
// which had been catching thrown bodies past the 30 frames. SDS_NO_THROWN_SPEED=1 turns it off.
const THROWN_HITBOX_SPEED = 2.3;
const THROWN_SPEED_LOOKBACK = 240;
// `group` names whose flight is walked: a player's, or under thrown-body-nana a Nana's (thrownBodyNana), "followers",
// her own state walked back to the throw. Her thrower is never her own index: neither her Popo nor she can grab her,
// the grab loop (ftColl_80078A2C, ft/ftcoll.c at doldecomp master 598987c) skipping every fighter of the grabber's own
// player (ftLib_IsSamePlayer).
function throwerOf(frames, frameNumber, flyerIdx, playerIndices, group = "players") {
  const flyerWas = frames[frameNumber - 1]?.[group]?.[flyerIdx]?.post?.selfInducedSpeeds;
  const fast = process.env.SDS_NO_THROWN_SPEED !== "1" && Math.hypot(flyerWas?.attackX ?? 0, flyerWas?.attackY ?? 0) >= THROWN_HITBOX_SPEED;
  const lookback = fast ? THROWN_SPEED_LOOKBACK : THROWN_COLLISION_LOOKBACK;
  for (let t = frameNumber - 1; t >= frameNumber - lookback; t--) {
    const state = frames[t]?.[group]?.[flyerIdx]?.post?.actionStateId;
    if (state == null) return null;
    const pair = PAIRS[state];
    if (pair) {
      // Or Nana, who throws on her own (the throw rule's nana-throw, resolveViaThrowRelease). 20220327T003411 f6077: a
      // Sheik forward-thrown by a Nana landed on a downed Jigglypuff, 6.00, the record naming the climbers, while Popo
      // crouched; read off Popo, the body had no thrower and the contested signature gave the hit to the Sheik. Compared
      // on every hit of the 106 games with an Ice Climbers player (.cache/debug/ab-ics.mjs, 18,115 hits, 22 Oct 2026):
      // f6077 fixed and three open hits answered, every one the record's; nothing else changed. Measured
      // (SDS_EXPERIMENTS=nana-thrown, .cache/full-sbn against .cache/full-fin7, beside shadow-ball, each changed answer put
      // to its change): f6077 fixed and two open hits answered (20220327T003411 f2916, f2924), the third in a replay
      // neither harness scores; nothing else changed. SDS_NO_NANA_THROWN=1 turns it off.
      let by = playerIndices.filter((i) => i !== flyerIdx && (pair.attackerStates.includes(frames[t].players[i]?.post?.actionStateId) || (process.env.SDS_NO_NANA_THROWN !== "1" && pair.attackerStates.includes(frames[t].followers?.[i]?.post?.actionStateId))));
      // Two throwing the same way at once: the thrown fighter is carried by their own thrower, so the decisively nearer
      // one, as the throw rule settles it. 20220706T200738 f975: a Fox forward-thrown by a Sheik was let go into a Marth
      // that a Jigglypuff, forward-throwing too, had thrown, 6.00 freezing 5, and the body had no thrower. Measured with
      // the thrown body read first (resolveViaThrownBody; SDS_EXPERIMENTS=thrower-of-nearer, .cache/full-tbf2): f975
      // fixed with it, and no answer anywhere changed by it alone. SDS_NO_THROWER_OF_NEARER=1 turns it off. Not for a
      // Nana's flight, which disambiguateByGrabProximity, reading the players' positions, would measure from her Popo.
      if (by.length > 1 && group === "players" && process.env.SDS_NO_THROWER_OF_NEARER !== "1") by = disambiguateByGrabProximity(by, frames[t], flyerIdx);
      return by.length === 1 ? by[0] : null;
    }
    if (!inRange(state, DAMAGE_RANGE)) return null;
  }
  return null;
}

// When nothing before it explained the hit, the one player
// within reach whose own hitbox connected on this frame (see
// connectedThisFrame). A fighter tumbling, held or being thrown has no hitbox
// of their own to connect with, but a thrown fighter's body does, and it
// freezes without taking damage when it hits someone — that hit is the
// thrower's (resolveViaThrownCollision) — so none of them count.
//
// First measured asked right after move timing: over the first 400 replays
// it answered 3,757 labelled hits nothing else had and got 28 wrong. Most of
// those were trades — the real attacker hit by someone else on the very frame
// their own hit landed, frozen by both, and so invisible here — which is why
// a player hit on this frame in the middle of an attack of their own leaves
// it open. The rest were projectile hits taken from the rules after it, with
// someone nearby frozen by a hit of their own on somebody else; so it's now
// asked last.
//
// Measured that way on the first 400 replays: 3,317 labelled hits right,
// none broken, 15 wrong. Five were the clank partner of a Marth whose sword
// hit someone while clanking with them (a clank is no longer read as a hit
// landing — see ownFreezePossible), three a thrown fighter hitting a bystander
// on the release frame (now the thrower's, by resolveViaThrownCollision), four a
// projectile or a special that doesn't freeze its owner beside someone frozen
// by a hit on somebody else, and three a Marth sword hit from beyond reach
// beside someone frozen by something else. So it also stands aside when a
// shield froze within the frozen player's reach — hitting a shield freezes
// the attacker too — or another player's projectile is beside the victim.
//
// Measured with those guards, on top of the thrown-release-frame fix: 3,058
// right and 10 wrong over the first 400 replays, 1,388 right and 4 wrong on
// replays 401-600, nothing broken on either — 99.7% on the hits it answers,
// above the resolver's own average. Seven of the 14 wrong had the real
// attacker in a clank rebound on the damage frame (they had clanked with
// somebody as their hit landed) and credited another player frozen on that
// frame, so a rebound near the victim now leaves it open as well. Five were
// a Marth forward smash landing from beyond reach.
//
// With the rebound guard, replays 401-600 gave 1,386 right and 2 wrong, both
// a Marth forward smash from beyond reach while somebody in reach froze from
// a hit of their own — and in both that freeze was shorter than the
// victim's, 5 frames against 9 and 3 against 8, where the Marth's matched the
// victim's exactly. An attacker freezes as long as the victim of their hit
// (the victim longer only for an electric hit, 1.5 times), and for the
// longest of them when one swing hits several players; so a freeze shorter
// than the victim's, beyond that, was for some other hit.
//
// It only ever turns away the one player the rule would credit. Used to drop
// short freezes from among several frozen players, it traded those two wrong
// answers for two others on replays 401-600, both a victim hit by two players
// on the same frame — a Falco shine and a Sheik forward aerial for 19.71%, a
// Pikachu down smash and a Marth up B for 8.82% — where the victim froze as
// long as the stronger hit, the game credited the other, and dropping that
// one left the rule a single, wrong, answer. Two players frozen together
// leaves it open, as a double hit should.
const FREEZE_ITEM_RADIUS = 30;
const FREEZE_REBOUND_RADIUS = 60;
function freezeLongEnough(frames, frameNumber, playerIdx, victimHitlag) {
  const lag = Math.max(frames[frameNumber]?.players[playerIdx]?.post?.hitlagRemaining ?? 0, frames[frameNumber]?.followers?.[playerIdx]?.post?.hitlagRemaining ?? 0);
  return victimHitlag <= Math.floor(lag * 1.5);
}
const ATTACK_STATE_RANGES = [
  [44, 74], // standard attacks and their landing hitboxes
  [212, 222], // grabs, pummels and throws
];
// From 341 up, action states are each character's own — their specials, and a
// few more — so any of them may be an attack.
const LOWEST_CHARACTER_STATE = 341;
const ATTACK_STATES = [187, 195, 256, 257]; // floor and edge attacks
function isAttackState(state) {
  return state >= LOWEST_CHARACTER_STATE || ATTACK_STATES.includes(state) || ATTACK_STATE_RANGES.some((range) => inRange(state, range));
}
// A pummeler frozen by a hit of their own is only a suspect for damage a
// pummel could have dealt. Pummels land on bystanders as well as the held
// player — over replays 601-1000, 45 of the 46 labelled hits within reach of a
// pummeler freezing on that frame were the pummel
// (scripts/probe-pummel-bystanders.mjs), as the decomp and the disc have it:
// the game holds a hitbox to its owner's held fighter by a bit
// ftAction_8007121C reads off the word after the hitbox command, not off the
// command itself, and after a pummel that word is a timer with the bit clear,
// Peach's first two hitboxes aside (read at 79b13a3 and over the disc in
// scratch, 28 Oct 2026: the comment at pummelKnockedLoose in
// resolveViaExactDamage) — but every Melee pummel deals 3%
// ("<Character> (SSBM)/Pummel" for all 26 characters, each page's revision in
// src/data/framedata-ssbwiki-pummels.json, written by
// scripts/fetch-ssbwiki-pummels.mjs), and not 3.68: Marth's back throw let
// Fox go for 3.68 as Jigglypuff pummelled Mario beside them, and her freeze
// both turned the throw rule down and gave the freeze rule a wrong answer.
// Measured: that hit right over the first 200 replays, now the throw rule's,
// and nothing else changed there or over replays 401-600.
//
// Holding every move whose damage the frame data knows to its range as well
// left 44 right answers open over the first 200 replays and 37 over replays
// 401-600, nothing gained: a charged smash attack or special deals more than
// the frame data's uncharged damage — a Fox up smash for 24.61, a Marth
// Shield Breaker for 22 — so only pummels are held to it.
function frozenMoveDamageRange(characterName, state) {
  return state === PUMMEL_STATE ? getPummelDamageRange(characterName) : null;
}
// Could this player's own fresh freeze on this frame (or Nana's) have come
// from dealing the victim this damage? True wherever it can't be told.
function freezeCouldDeal(frames, frameNumber, playerIdx, characterByIndex, damage, heldByAnother) {
  const info = infoFor(characterByIndex?.get(playerIdx));
  if (!info) return true;
  const states = [];
  for (const group of ["players", "followers"]) {
    const now = frames[frameNumber]?.[group]?.[playerIdx]?.post;
    const before = frames[frameNumber - 1]?.[group]?.[playerIdx]?.post;
    if (now && before && !(hitDamage(now, before) > 0) && ownFreezePossible(now.actionStateId) && freshHitlag(now, before)) states.push(now.actionStateId);
  }
  if (!states.length) return true;
  return states.some((state) => {
    const range = frozenMoveDamageRange(info.name, state);
    // The ceiling here was tried without and measured as a no-op: over the
    // first 600 replays, every cell of the run came back identical. The 87
    // open hits whose damage does not fit their attacker's move are all over
    // the maximum, so relaxing it looked like the fix and was not -- those
    // frames are stopped earlier, and freezeLongEnough rejects the ones where
    // the victim's freeze is longer than the attacker's, correctly, because a
    // 2% jab did not cause a 7-frame freeze. Left as it was rather than
    // carrying a loosened guard that buys nothing.
    return !range || (damage >= minimumDamage(range, heldByAnother) && damage <= range.max * MOVE_DAMAGE_CEILING);
  });
}
// The one fighter whose freeze has nothing else to have come from, however far off. A fighter whose hitbox lands
// freezes with its victim (Fighter_procCollResolve, ft/fighter.c at 79b13a3, sets their hitlag from the damage they
// dealt), so a fighter frozen afresh and unhurt on a frame where the only fighter hurt is this victim -- no shield
// frozen, nobody recoiling from a clank, no item about -- landed on the victim. The rules that read a move's reach
// cannot see it where the move reached further than the reach table allows (getMoveReach, the third-farthest clean
// connect measured, so the farthest two are past it by construction): 20250421T204258 f6599, a Marth's forward tilt
// took a Donkey Kong for 13.00 at 38.1 units, past its 36.6, both freezing 7, the only damage on the frame, while
// move timing credited a Captain Falcon still frozen from hitting a Sheik three frames before, his up aerial out and in
// reach -- a hitbox can land while its owner's freeze only counts down (scripts/probe-countdown-landing.mjs: 361 of
// 173,528 fresh-freezing hits over the scoreable replays, 20 Oct 2026), so his countdown did not rule him out.
//
// Measured before it was built (scripts/probe-sole-connector.mjs, every scoreable replay, 20 Oct 2026): where the
// victim froze afresh for one hit's damage, exactly one other fighter froze afresh unhurt, nobody else was hurt, no
// shield froze and nobody clanked, that fighter's freeze fitting the victim's, the record names them on 198 of 198
// past the reach the rules allow with no item near (and 13 of 13 with one), against 143,942 of 143,966 in reach --
// the 24 there thrown bodies and holders frozen with the fighter they hold, which the game credits elsewhere. So past
// reach only, and without an item near, as the probe found it. Measured with three other changes (.cache/full-x4
// against .cache/full-ptd, 20 Oct 2026), each changed answer put to the change that made it by re-running the hit
// under each alone: it answers 189 labelled hits over the scoreable replays, every one right -- f6599, and 188 that
// the landed signature, the launch, exact damage and move timing had right already; over replays 1-600 an open hit
// (20221212T174632 f2291) and 81 right answers, the same player each; over the older replays 511 more so. Nothing
// anywhere turned wrong or open. SDS_NO_SOLE_FREEZE=1 turns it off.
const SOLE_FREEZE_ITEM_RADIUS = 45;
function resolveViaSoleFreeze(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_SOLE_FREEZE === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const now = frame?.players[victimIndex]?.post;
  const before = prev?.players[victimIndex]?.post;
  if (!now || !before || !freshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0)) return null;
  // One hit's freeze, at either reading of the damage, plain or electric, crouched or not.
  const one = [lowerWhole(damage), nearestWhole(damage)].some((D) => [false, true].some((e) => [false, true].some((c) => hitlagForWhole(D, e, c) === now.hitlagRemaining)));
  if (!one) return null;
  const connectors = [];
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    for (const group of ["players", "followers"]) {
      const a = frame[group]?.[otherIdx]?.post;
      const b = prev[group]?.[otherIdx]?.post;
      if (!a || !b) continue;
      if (hitDamage(a, b) > 0) return null;
      if (inRange(a.actionStateId, GUARD_RANGE) && freshHitlag(a, b)) return null;
      if (REBOUND_STATES.includes(a.actionStateId)) return null;
    }
    if (connectedThisFrame(frames, frameNumber, otherIdx) === true) connectors.push(otherIdx);
  }
  if (connectors.length !== 1) return null;
  const chosen = connectors[0];
  const chosenNow = frame.players[chosen]?.post;
  const chosenWas = prev.players[chosen]?.post;
  if (!chosenNow || !chosenWas || THROWN_STATES.includes(chosenNow.actionStateId)) return null;
  if (!freezeMatchesVictimHitlag(frames, frameNumber, chosen, now, before, characterByIndex)) return null;
  for (const item of [...(frame.items ?? []), ...(prev.items ?? [])]) {
    if (item.owner === chosen) continue;
    if (Math.hypot(item.positionX - now.positionX, item.positionY - now.positionY) <= SOLE_FREEZE_ITEM_RADIUS) return null;
  }
  const info = infoFor(characterByIndex?.get(chosen));
  const reach = Math.max(MOVE_HIT_FRAME_RADIUS, info ? (getMoveReach(info.name, chosenNow.actionStateId) ?? 0) : 0, info ? (getMoveReach(info.name, chosenWas.actionStateId) ?? 0) : 0);
  if (Math.hypot(chosenNow.positionX - now.positionX, chosenNow.positionY - now.positionY) <= reach) return null;
  return { index: chosen, method: "sole-freeze" };
}

function resolveViaAttackerFreeze(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || !victimFroze(now, before)) return no("freeze: the victim did not freeze on this frame");
  // A player reaches as far as their move has been seen to connect
  // (getMoveReach, as in resolveViaMoveHitFrame) — in the state they froze
  // in, or the one they were in a frame ago if a hit on this frame knocked
  // them out of it — and never less than MOVE_HIT_FRAME_RADIUS; the shield
  // guard below reaches as far. Measured: 344 labelled hits right over the
  // first 200 replays that nothing had answered, and 299 over replays
  // 401-600, none broken. Three it had answered are left open, each a Marth
  // forward smash: twice it landed on the victim and on a shield 30-34 units
  // off at once, all frozen alike, so the shield may be what froze him; once
  // his teammate, another Marth, froze in a special (state 368) within its
  // reach on that frame, and landed it on the victim the next.
  const reachOf = (playerIdx, ...states) => {
    const info = infoFor(characterByIndex?.get(playerIdx));
    return info ? Math.max(MOVE_HIT_FRAME_RADIUS, ...states.map((state) => getMoveReach(info.name, state) ?? 0)) : MOVE_HIT_FRAME_RADIUS;
  };
  const froze = [];
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    const other = frames[frameNumber].players[otherIdx]?.post;
    const otherBefore = frames[frameNumber - 1].players[otherIdx]?.post;
    if (!other || !otherBefore) continue;
    if (Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY) > reachOf(otherIdx, other.actionStateId, otherBefore.actionStateId)) continue;
    // Hit on this frame mid-attack: they may have landed this hit themselves.
    if (hitDamage(other, otherBefore) > 0) {
      if (isAttackState(otherBefore.actionStateId)) return null;
      continue;
    }
    const state = other.actionStateId;
    if (inRange(state, DAMAGE_RANGE) || inRange(state, HELD_RANGE) || THROWN_STATES.includes(state)) continue;
    if (connectedThisFrame(frames, frameNumber, otherIdx) === true) froze.push(otherIdx);
  }
  if (froze.length !== 1) return no(`freeze: ${froze.length} players froze, not one`);
  const chosen = froze[0];
  if (!freezeLongEnough(frames, frameNumber, chosen, now.hitlagRemaining)) {
    return no("freeze: the victim's freeze outlasts the frozen player's, so a bigger hit landed too");
  }
  // Only damage their move could have dealt (frozenMoveDamageRange). A thrown
  // victim's damage can include the throw's release, so it isn't checked.
  const heldByAnother = (inRange(before.actionStateId, HELD_RANGE) || commandCaptured(before.actionStateId)) && !inRange(frames[frameNumber - 1].players[chosen]?.post?.actionStateId ?? -1, GRABBING_RANGE);
  if (!THROWN_STATES.includes(before.actionStateId) && !freezeCouldDeal(frames, frameNumber, chosen, characterByIndex, hitDamage(now, before), heldByAnother)) {
    return no("freeze: the damage is outside what the frozen player's move deals");
  }
  const chosenPost = frames[frameNumber].players[chosen].post;
  // A shield the chosen player's move could reach may be what they froze on.
  const chosenReach = reachOf(chosen, chosenPost.actionStateId);
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex || otherIdx === chosen) continue;
    const other = frames[frameNumber].players[otherIdx]?.post;
    const otherBefore = frames[frameNumber - 1].players[otherIdx]?.post;
    if (!other || !otherBefore) continue;
    // Somebody near the victim recoiling from a clank: they clanked as their
    // hit landed, and the frozen player may have frozen from the clank.
    if (REBOUND_STATES.includes(other.actionStateId) && Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY) <= FREEZE_REBOUND_RADIUS) {
      return no("freeze: somebody nearby is recoiling from a clank");
    }
    if (!inRange(other.actionStateId, GUARD_RANGE) || !freshHitlag(other, otherBefore)) continue;
    if (Math.hypot(other.positionX - chosenPost.positionX, other.positionY - chosenPost.positionY) <= chosenReach) {
      return no("freeze: a shield in range may be what the frozen player hit");
    }
  }
  for (const item of [...(frames[frameNumber].items ?? []), ...(frames[frameNumber - 1]?.items ?? [])]) {
    if (item.owner == null || item.owner === chosen || !playerIndices.includes(item.owner) || isProp(item)) continue;
    if (Math.hypot(item.positionX - now.positionX, item.positionY - now.positionY) <= FREEZE_ITEM_RADIUS) {
      return no("freeze: an item beside the victim may be what hit them");
    }
  }
  return { index: chosen, method: "freeze" };
}

// A grab that catches on the frame its grabber is launched. When a holder is launched, the fighter they hold, if not
// hit, is let go with the holder's slot-1 damage, the credit the holder's and no freeze (OUTSTANDING.md 2e, "Transfer
// frames"; ftCo_800DCFD4) -- and a grab can catch and its grabber be launched on one frame, so the replay never shows
// the catch: 20221226T152443 f4703, a Marth reaching for a grab (Catch) was hit for 7.00 as a Dr. Mario beside him,
// never shown held, took 2.00 with no freeze, lastHitBy naming the Marth -- his grab's transfer, 2 (getHoldTransfer).
// Counted first (scripts/probe-catch-release.mjs, every replay, 22 Oct 2026): of 339 hits with real damage and no fresh
// freeze beside a fighter reaching for a grab the frame before, within 25 units and hurt on the frame, the damage that
// grab's transfer, the record names the grabber on 335 and nobody on 4; the chain had 193 right, 54 open and 19 wrong.
// That the grab caught on that frame is inferred from these, not traced through the frame loop. Measured over the whole
// collection (SDS_EXPERIMENTS=catch-release, .cache/full-ctr against .cache/full-bhm, 22 Oct 2026), every answer
// compared: over the replays scored against lastHitBy, 19 errors fixed -- 15 of them move timing's, two the contested
// signature's and two the projectile rule's, among them 20220510T145609 f4024, which a Blaster beside the victim had
// stood in for -- and 54 open hits answered, every one the record's; 62 right answers moved here from the signatures,
// the same player each; nothing anywhere turned wrong or open. The scoreable replays' harness files these hits as
// unrecorded (its instance record unchanged, no fresh freeze) and does not score them. SDS_NO_CATCH_RELEASE=1 turns it
// off.
const REACHING_STATES = [0xd4, 0xd5, 0xd6, 0xd7]; // Catch, CatchPull, CatchDash, CatchDashPull
const CATCH_RELEASE_RADIUS = 25;
// Past CATCH_RELEASE_RADIUS, a catch release read by the record: the grabber's lastAttackLanded turning to 1, the grab's
// move, on the frame, as ftCo_800DCFD4 (ftCo_CaptureCut.c at doldecomp 598987c), letting go a held fighter who is not
// hit, books the holder's slot-1 through ftColl_8007891C (plStale_UpdateStaleMovesFromFighter, ftColl_80076444; the
// grab-frame transfer reads the same turn). The first build cited ftCo_800DE854, the path for a held fighter who is
// hit as well (getHoldTransfer's notes; OUTSTANDING.md 2e, "Transfer frames"): the booking the same, the caller not,
// per the review of 30 Oct 2026, read again at 598987c. Beside the radius, not in its place: within it, one true release of the
// scan below showed no turn (20220719T195513 f2064, turning 17 to 52). 20220706T201152 f5600: a Sheik reaching for a grab
// (Catch, its boxes out on 6-7) was hit by a Fox's up tilt for 12.00 into DamageFlyLw, her value turning 7 to 1, and a
// Marth 30.4 units off, frozen in his own forward smash until the frame before, took 6.00 unfrozen -- her grab's 6
// (getHoldTransfer) -- launched away from her, lastHitBy turning to her. The geometry agrees, within its error: the
// Sheik's grab box inside the Marth's hurtbox by 2.12 at his counter 11, clear by 2.87 at 10, against a worst clean
// connect short by 3.45 (the scratch geometry reader, .cache/debug/opD-geo-grab.mjs) -- corroboration, not a reading.
// Read by the residue investigation of 30 Oct 2026 (group D's M7) and counted over 1,715 games of D:/Slippi/doubles
// (walk index 0 and 3 mod 6, .cache/debug/opD-walk.mjs H): of 93 catch releases, the victim unfrozen and the damage the
// grab's transfer, 92 within 25 units, the turn on 91; one past it, 20260720T172623 f153 at 33.4, its value turning 12
// to 1, right already (the release rule); the grabber lastHitBy's on all 93, and no turn to 1 where somebody else was.
// Re-asked of the first port, every answer row blinded as each harness blinds it (.cache/debug/buildD-scan.mjs, 30 Oct
// 2026): no answer changed over those 1,715 games -- f153 is answered first by the release rule -- every Captain Falcon
// or Ganondorf game (1,550) or the second set (295 games); f5600 in its own game. The turn says the grabber booked a
// slot-1 to whomever it caught, not to this victim, so (the review of 30 Oct 2026) the victim must have been free the
// frame before -- not held, captured, carried or thrown -- and no other fighter may show the catch: entered a capture
// state, or taken the grab's figure unfrozen, on the frame. No reach is asked past the radius: getMoveReach has no grab
// state (src/data/move-reach.json is built from hitboxes' connects), so the bound the review offered as optional is not
// built. Re-asked with the guards (.cache/debug/buildDrev-scan.mjs, 30 Oct 2026, the same three populations): no answer
// changed; f5600 in its own game, the Marth free in his forward smash the frame before and nobody else caught.
// Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings, .cache/full-b1 against
// .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch alone,
// .cache/debug/attr-b1/join.txt): 1 open hit answered (20220706T201152 f5600); nothing else changed. On by default;
// SDS_NO_RELEASE_BOOKED=1 turns it off.
function releaseBooked(frames, frameNumber, victimIndex, playerIndices, grabber, name) {
  if (process.env.SDS_NO_RELEASE_BOOKED === "1") return false;
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const grabberNow = frame.players[grabber].post;
  const grabberWas = prev.players[grabber].post;
  if (grabberNow.lastAttackLanded !== 1 || grabberWas.lastAttackLanded === 1) return false;
  const figures = getHoldTransfer(name, grabberWas.actionStateId)?.damages ?? [];
  const before = prev.players[victimIndex].post.actionStateId;
  if (inRange(before, HELD_RANGE) || THROWN_STATES.includes(before) || COMMAND_GRABBED.some((range) => inRange(before, range)) || inRange(before, SHOULDERED_RANGE)) return false;
  const others = [
    ...playerIndices.filter((j) => j !== victimIndex && j !== grabber).map((j) => [j, "players"]),
    ...playerIndices.filter((j) => j !== grabber).map((j) => [j, "followers"]),
  ];
  return !others.some(([j, group]) => {
    const now = frame[group]?.[j]?.post;
    const was = prev[group]?.[j]?.post;
    if (!now || !was) return false;
    if (inRange(now.actionStateId, HELD_RANGE) && !inRange(was.actionStateId, HELD_RANGE)) return true;
    return !freshHitlag(now, was) && figures.some((t) => Math.abs(hitDamage(now, was) - t) <= EXACT_DAMAGE_TOLERANCE);
  });
}
function resolveViaCatchRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_CATCH_RELEASE === "1") return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || freshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0.5)) return null;
  const grabbers = playerIndices.filter((g) => {
    if (g === victimIndex) return false;
    const a = frames[frameNumber].players[g]?.post;
    const b = frames[frameNumber - 1].players[g]?.post;
    if (!a || !b || !(hitDamage(a, b) > 0.001)) return false;
    const name = infoFor(characterByIndex?.get(g))?.name;
    // Or a dive reaching for somebody, whose own slot-1 hitbox it hands them (getReachTransfer). 20250424T210542 f4749: a
    // Captain Falcon's dive caught a Fox as a Jigglypuff's aerial Pound launched him, and the Fox took the dive's 6
    // unfrozen, the record naming the Falcon. Measured (SDS_EXPERIMENTS=dive-catch-release, .cache/full-tdc against .cache/full-tbd2,
    // 23 Oct 2026), every answer compared: labelled 197,513 / 4, 8 open -> 197,514 / 4, 7 open, f4749 answered; one right
    // answer moved here, the same player; nothing else changed. SDS_NO_DIVE_CATCH_RELEASE=1 turns it off.
    const reaching = REACHING_STATES.includes(b.actionStateId);
    const dive = !reaching && !THROW_STATES.includes(b.actionStateId) && process.env.SDS_NO_DIVE_CATCH_RELEASE !== "1" ? getReachTransfer(name, b.actionStateId) : null;
    if (!reaching && !dive) return false;
    if (Math.hypot(b.positionX - before.positionX, b.positionY - before.positionY) > CATCH_RELEASE_RADIUS && !(reaching && releaseBooked(frames, frameNumber, victimIndex, playerIndices, g, name))) return false;
    const transfer = dive ?? getHoldTransfer(name, b.actionStateId);
    return !!transfer && transfer.damages.some((t) => Math.abs(t - damage) <= EXACT_DAMAGE_TOLERANCE);
  });
  return grabbers.length === 1 ? { index: grabbers[0], method: "catch-release" } : null;
}

// Grab release. When a player holding someone takes knockback, Melee lets go
// of the held player by hitting them with a hitbox of the holder's own and
// credits the holder (ftCo_800DCFD4 in the decomp). Its damage is fixed by
// who was holding — 6% from Jigglypuff, Sheik, Peach and the Ice Climbers, 2%
// from Marth, Fox, Mario, Luigi, Captain Falcon, Falco and Pikachu over the
// first 400 replays — and because nothing actually connects with the held
// player, it comes with no hitlag, where any real hitbox freezes whoever it
// hits. So a player who was held a frame ago, has just been let go, and took
// damage without hitlag was hit by the release. Before this, those hits went
// to whoever had just hit the holder — standing right there on an active
// frame, exactly who move timing picks — or went unresolved. A hit that
// catches both players does freeze the held one, so it stays with whoever
// landed it, as the game has it.
//
// Replays from before Slippi 3.8.0 don't record hitlag, and without it a
// release can't be told from a hit that catches both players, so those are
// left alone. A held player can still have hitlag left over from a pummel or
// from being pulled in; that counts down a frame at a time, which a new hit
// doesn't, so it's allowed — 6 more right answers over the first 400 replays
// and 3 over replays 401-600, with nothing broken.
//
// Checked before it was built: over the first 400 replays, all 96 releases
// with no hitlag on the held player were credited by the game to the holder,
// and none to anyone else (scripts/probe-grab-release.mjs). Measured: there,
// 94 labelled hits went right — 68 previously unresolved, 26 previously
// wrong — and nothing broke; on replays 401-600, 46 more went right, 11 of
// them previously wrong, again with nothing broken. Wrong answers fell by 9%
// on both.
function resolveViaGrabRelease(frames, frameNumber, victimIndex, playerIndices) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before) return null;
  if (!inRange(before.actionStateId, HELD_RANGE) || inRange(now.actionStateId, HELD_RANGE)) return null;
  // Hitlag left over from a pummel or from being pulled in, still counting
  // down frame by frame, is not a new hit.
  if (!noFreshHitlag(now, before)) return null;
  let holder = null;
  let nearest = Infinity;
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    const was = frames[frameNumber - 1]?.players[otherIdx]?.post;
    if (!was || !inRange(was.actionStateId, GRABBING_RANGE)) continue;
    // Holding somebody, by the game's own bit where the replay carries it (holdingSomebody): a fighter reaching for a
    // grab (Catch, CatchDash) holds nobody, and can be nearer than the holder. 20220409T000443 f5296: a Pikachu held by
    // a Fox took the Fox's grab figure, 2.00, unfrozen as the Fox was hit, lastHitBy naming the Fox; a Jigglypuff
    // reaching for a grab 7 units off was nearer than the Fox at 13, and this, finding her still reaching, declined.
    // Counted first (scripts/probe-grab-release-holder.mjs, every replay, 22 Oct 2026): of 1,451 fighters let go with
    // damage and no fresh freeze, every one in a replay carrying the bit, the nearest in a grab state and the nearest
    // holding by the bit are the record's attacker together on 1,435; the nearest holding is, and the nearest in a grab
    // state was reaching, on 10. Measured (SDS_EXPERIMENTS=release-holder-bit, .cache/full-rhb against .cache/full-fin6,
    // 22 Oct 2026), every answer compared: those 10 -- three errors fixed (f5296, 20220601T174410 f1925, 20220607T195443
    // f4529), an open hit answered, and six right answers moved here from the contested signature, the same player each,
    // two of them over the scoreable replays -- and nothing else changed. SDS_NO_RELEASE_HOLDER_BIT=1 turns it off.
    if (process.env.SDS_NO_RELEASE_HOLDER_BIT !== "1" && was.stateFlags != null && !holdingSomebody(was)) continue;
    const dist = Math.hypot(was.positionX - before.positionX, was.positionY - before.positionY);
    if (dist < nearest) {
      nearest = dist;
      holder = otherIdx;
    }
  }
  if (holder === null) return null;
  const holderNow = frames[frameNumber]?.players[holder]?.post;
  if (!holderNow || inRange(holderNow.actionStateId, GRABBING_RANGE)) return null;
  return { index: holder, method: "release" };
}

// A Donkey Kong's carry, released. His forward throw lifts its victim onto his back (the carried fighter in
// ShoulderedWait to ShoulderedTurn, SHOULDERED_RANGE), and its throw command writes a release hitbox, slot 1 --
// 10, read off the disc (getThrowHitboxes, state 219). When the carried fighter mashes free, the game applies the
// stored release hitbox to both of them with no hitlag (ftCo_Shouldered_Anim, ft/kinds/ftCommon/ftCo_Shouldered.c
// at 79b13a3, through Fighter_UnkTakeDamage_8006CC30) -- resolveViaGrabRelease's mechanism, for a carry rather
// than a grab, which HELD_RANGE does not reach. Measured before it was built (scripts/probe-cargo-release.mjs,
// every scoreable replay, 15 Oct 2026): of 8 carries that ended with damage, 6 were the release's 10.00 with no
// freeze, the record naming the Donkey Kong carrying them all 6 times; the 2 others froze, a real hit, and were
// somebody else's.
//
// Measured over the whole collection (SDS_EXPERIMENTS=cargo-release, 15 Oct 2026, .cache/full-cr against the
// default at ad359d5), every answer compared: labelled 197,460 / 23, 42 open -> 197,465 / 22, 38 open -- four open
// hits answered and an error fixed (20250418T222615 f6195, which move timing gave the Falco whose aerial hit the
// carrier); 600-1700 171,060 / 38 -> 171,072 / 37 and 3000-5356 352,073 -> 352,079, seventeen open hits answered
// and an error fixed there; replays 1-600, broken and flinchless unchanged. Two right answers moved here, each to
// the same player; nothing anywhere turned wrong or open. SDS_NO_CARGO_RELEASE=1 turns it off.
const CARGO_LIFT_STATE = 219; // Donkey Kong's forward throw
function cargoReleaseDamage() {
  return getThrowHitboxes("Donkey Kong", CARGO_LIFT_STATE)?.find((hitbox) => hitbox.slot === 1)?.damage ?? null;
}

// The slot as a cargo throw rewrites it, on the frame the throw begins. From the carry's states, A or B with the
// stick begins one of the four cargo throws (inlineA0 and ftCo_8009BF3C, ft/kinds/ftCommon/ftCo_CargoThrow.c at
// 79b13a3, called from the carry states' interrupts, ftCo_CargoKneebend_IASA among them), and ftCo_8009C02C runs the
// throw's frame-0 commands at once (ftAnim_8006EBA4) and puts the carried fighter in ThrownFF + i. Each of the four
// (PlDk.dat subactions 315-318, read off the disc with scripts/dump-subaction.mjs; getReachTransfer reads them out of
// framedata-disc.json) writes slot 1 as 3 on its frame 0, over the forward throw's 10, staled by its own move, 57-60,
// as it is written (getHoldTransfer's note). That is the input phase (Fighter_procInput, proc priority 3 in
// ft/fighter.c), before the frame's hits resolve (Fighter_procCollResolve, priority 14, which calls ftCo_8008EC90).
// So a hit on the Donkey Kong that frame releases the carried fighter, unhurt, through ftCo_800DCFD4
// (ftCo_CaptureCut.c, from ftCo_8008EC90's branch for a held fighter with no knockback of their own, ftCo_Damage.c):
// the holder's slot 1, the 3, with no hitlag and the credit the holder's. The replay never shows the cargo throw,
// which the hit turns into a damage state on the same frame. 20220602T184139 f10119: a Donkey Kong in ThrowFKneebend
// pressed A with the stick up, the carried Captain Falcon's pre-frame records ThrownFHi, and the other Falcon's
// forward aerial knocked the Donkey Kong into DamageN3. The carried Falcon took 3.00 unfrozen, lastHitBy naming the
// Donkey Kong; slot 1 at his percent, 130, gives his recorded launch to within a float32 ULP (attackX = attackY =
// 2.1766412; the investigation's fit, with knockbackUnits), and the Donkey Kong's lastAttackLanded turned 52 -> 59,
// his up cargo throw, on the frame. Move timing gave the Falcon whose aerial hit the carrier. The factor is the
// table's before the frame's hits: the throw begins on the frame, so no instance of its own can be in it. Measured in
// scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f10119-ra.mjs and -ref-ra.mjs over the 39 hits
// on a fighter shouldered the frame before in every Donkey Kong game, -cost-ra.mjs over every scored hit of the 152
// Donkey Kong games, all blinded, all in D:/Slippi/doubles; the second set has none), not by the harness: f10119 alone
// changes, wrong to right, and the new branch was reached on no other frame. Its staling is untested: f10119's factor
// is 1 for all four. Naming the throw by the carried fighter's pre-frame state instead would hang on port order: over
// the 242 cargo-throw starts there, the pre-frame shows the thrown state on 151 of 151 where the Donkey Kong has the
// lower port and on 0 of 91 where he has the higher.
//
// Measured by the harness with the residue investigation's other readings, all on together (.cache/full-rx28
// against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run under each switch
// alone (.cache/debug/attr-rx28/join.txt): of the 768 answers the 28 changed, one is this reading's -- f10119, wrong to
// right, over replays 3000-5356 (cargo-release 8 -> 9 answers there, .cache/precision-3000-5356-rx28.txt against
// -shtx); it moved no right answer, and nothing anywhere turned wrong or open. SDS_NO_CARGO_SLOT=1 turns it off.
//
// ThrowFF, ThrowFB, ThrowFHi and ThrowFLw; the air ones, 365-368, play the same subactions under the same move ids
// (getSubactionIndex, moveIdOf), so these four cover them.
const CARGO_THROW_STATES = [361, 362, 363, 364];
function cargoThrowSlotFits(frames, frameNumber, playerIndices, characterByIndex, carrier, damage) {
  return CARGO_THROW_STATES.some((state) => {
    const transfer = getReachTransfer("Donkey Kong", state);
    const moveId = moveIdOf("Donkey Kong", state);
    if (!transfer || moveId == null) return false;
    const f = staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, carrier, moveId);
    return f != null && transfer.damages.some((d) => Math.abs(damage - Math.fround(d * f)) <= EXACT_DAMAGE_TOLERANCE);
  });
}

function resolveViaCargoRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_CARGO_RELEASE === "1") return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || !inRange(before.actionStateId, SHOULDERED_RANGE) || inRange(now.actionStateId, SHOULDERED_RANGE)) return null;
  if (!noFreshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  const release = cargoReleaseDamage();
  const carried = release !== null && Math.abs(damage - release) <= EXACT_DAMAGE_TOLERANCE;
  if (!carried && process.env.SDS_NO_CARGO_SLOT === "1") return null;
  const carriers = playerIndices.filter((otherIdx) => {
    if (otherIdx === victimIndex || infoFor(characterByIndex?.get(otherIdx))?.name !== "Donkey Kong") return false;
    const was = frames[frameNumber - 1]?.players[otherIdx]?.post;
    return !!was && Math.hypot(was.positionX - before.positionX, was.positionY - before.positionY) <= CARGO_RELEASE_RADIUS;
  });
  if (carriers.length !== 1) return null;
  return carried || cargoThrowSlotFits(frames, frameNumber, playerIndices, characterByIndex, carriers[0], damage) ? { index: carriers[0], method: "cargo-release" } : null;
}

/**
 * Resolve who actually caused a victim's damage on this frame.
 *
 * @returns {{ index: number, method: "raw" | "paired" | "item" } | null}
 *   null means genuinely unresolved (e.g. zero-knockback, or an ambiguous
 *   pairing match) — callers should NOT force-attribute in that case; see
 *   "Possible fixes" in the writeup on why that's unsafe.
 */
// The game's own record of the attack that hit. Melee's stats code numbers every
// attack a fighter starts from one counter shared by all fighters
// (plAttack_80037B08, from ft_800895E0 as the fighter changes state; kept at
// fp->x2074.x2088) and stamps the number of the attack that hit a fighter on
// them on every hit (pl_80038144 in src/melee/pl/pltrick.c, fp->dmg.x18ec) —
// a grab, and every hit on a held player, included, where lastHitBy, which is
// Melee's KO credit, is left blank (the grab clears it: ftColl_80078754). From
// Slippi 3.16.0 the replay carries them (Recording/SendGamePostFrame.asm reads
// both offsets): each player's "Instance ID" (post-frame 0x53), the "Instance
// Hit By" of the attack that last hit them (0x51), and each item's instance,
// taken from its owner (0x2B). So whoever carried the victim's
// instance-hit-by — a player, Nana for the Ice Climbers, or the owner of an
// item carrying it — is who hit them, even where lastHitBy is blank. Replays
// from before 3.16.0 have no instance, and this answers nothing for them.
const instanceIndexes = new WeakMap(); // frames -> { fighters, items }: Map(instance id -> Set(player index))
function instanceIndex(frames, playerIndices) {
  let index = instanceIndexes.get(frames);
  if (index) return index;
  index = { fighters: new Map(), items: new Map() };
  const add = (map, id, playerIdx) => {
    if (!id) return;
    if (!map.has(id)) map.set(id, new Set());
    map.get(id).add(playerIdx);
  };
  for (const frame of Object.values(frames)) {
    for (const playerIdx of playerIndices) {
      add(index.fighters, frame?.players?.[playerIdx]?.post?.instanceId, playerIdx);
      add(index.fighters, frame?.followers?.[playerIdx]?.post?.instanceId, playerIdx);
    }
    for (const item of frame?.items ?? []) {
      if (item.owner != null && playerIndices.includes(item.owner)) add(index.items, item.instanceId, item.owner);
    }
  }
  instanceIndexes.set(frames, index);
  return index;
}

// The one player beside a held victim whose pummel landed on this frame (see
// the held branch of resolveAttacker), or null.
const PUMMEL_REACH = 20;
function pummelThatLanded(frames, frameNumber, victimIndex, others, characterByIndex) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before) return null;
  // Frozen on this frame, and on their pummel's own hit frame
  // (getPummelHitFrame, as disambiguateByPummelHitFrame reads it): a holder
  // also freezes when somebody else hits the player they hold, pummel or not.
  // A Jigglypuff at counter 7 of her pummel, whose hitbox is out on 10-11,
  // froze as a thrown Falco's body hit the Luigi she held for 3.00 — its 6,
  // halved — credited to the Marth who had thrown him.
  const pummelers = others.filter((otherIdx) => {
    const other = frames[frameNumber].players[otherIdx]?.post;
    if (other?.actionStateId !== PUMMEL_STATE || Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY) > PUMMEL_REACH) return false;
    const info = infoFor(characterByIndex?.get(otherIdx));
    const hitFrame = info && getPummelHitFrame(info.name);
    if (!hitFrame) return false;
    const loopFrame = other.actionStateCounter % hitFrame.totalFrames;
    return loopFrame >= hitFrame.start && loopFrame <= hitFrame.end && connectedThisFrame(frames, frameNumber, otherIdx) === true;
  });
  if (pummelers.length !== 1) return null;
  // Nor when somebody else within their move's reach of the victim connected
  // on this frame too, frozen as long as the victim (freezeMatchesVictimHitlag
  // — the freeze follows the damage applied, halved or not): their hit,
  // halved on a held player, can fit a staled pummel as well — a jab that
  // dealt 2.00 did. Frozen by a hit on somebody else, they don't count: a
  // Marth back aerial landing elsewhere stood a real pummel down.
  //
  // This is the last broken hit the rules get wrong over held-out games
  // 1700-1999, and it is left alone. A Samus grapple beam dealt a Sheik 2.00
  // -- its 4, halved, exactly -- while a Fox held and pummelled her, and a
  // Fox pummel staled to 2.00 fits just as well, so only this guard could
  // have preferred Samus. Both of its tests refuse her, for reasons neither
  // cheap nor honest to relax:
  //
  // - Reach. She was 46.4 units away, and getMoveReach has no entry for her
  //   grapple, so the test used the 30-unit default. The entry cannot be
  //   earned: state 357 does not appear even once in 400 games of clean
  //   labelled connects (scripts/probe-move-reach.mjs over replays 601-1000),
  //   where a connect beyond 40 units is 0.02% of all of them. Writing the
  //   number in from this hit would be inventing the evidence for it.
  // - The freeze. She froze 3 frames and the victim 4, so the freezes do not
  //   match. Why they differ by one when a hit is halved on a held player is
  //   not established, and guessing at it is how three earlier blockers here
  //   were diagnosed wrongly.
  //
  // Both tests are load-bearing -- they are what took this branch's broken-hit
  // errors from 49 to 13 -- so one hit in 1,628 does not buy loosening either.
  const alsoConnected = others.some((otherIdx) => {
    if (otherIdx === pummelers[0] || connectedThisFrame(frames, frameNumber, otherIdx) !== true) return false;
    if (!freezeMatchesVictimHitlag(frames, frameNumber, otherIdx, now, before, characterByIndex)) return false;
    const other = frames[frameNumber].players[otherIdx]?.post;
    const was = frames[frameNumber - 1]?.players[otherIdx]?.post;
    const otherInfo = infoFor(characterByIndex?.get(otherIdx));
    const reach = Math.max(MOVE_HIT_FRAME_RADIUS, otherInfo ? (getMoveReach(otherInfo.name, other.actionStateId) ?? 0) : 0, otherInfo && was ? (getMoveReach(otherInfo.name, was.actionStateId) ?? 0) : 0);
    return Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY) <= reach;
  });
  if (alsoConnected) return null;
  const info = infoFor(characterByIndex?.get(pummelers[0]));
  const range = info ? getPummelDamageRange(info.name) : null;
  const damage = hitDamage(now, before);
  if (!range || damage < minimumDamage(range, false) || damage > range.max * MOVE_DAMAGE_CEILING) return null;
  return pummelers[0];
}

// Whoever holds a player, or is throwing them, freezes when
// somebody else's hit lands on that player, so a freeze doesn't tell the holder
// from the hitter. Damage does, exactly. A hitbox deals its whole-number damage
// times its owner's stale factor (src/staleMoves.mjs, which rebuilds each
// player's stale-move table the way Melee keeps it), halved on a held or thrown
// player unless it's the holder's (ftcoll.c, p_ftCommonData->x128), and a
// smash up to 1.4 times more for charge. Over replays recorded by Slippi 3.19,
// whose attack-instance record names every attacker, the recorded damage
// divided out exactly for the true attacker on 98% of hits, and on all 13
// broken hits the rules still got wrong on the tuning files — a Pikachu's jab,
// staled nine times, dealing a held player 2% x 0.55 x 0.5 = 0.55, which no
// pummel can deal (scripts/probe-stale-damage.mjs). So of the players who
// connected on this frame within their move's reach — frozen fresh by a hit of
// their own, or hit on it mid-attack — the one whose move's damage fits
// exactly is the attacker, when exactly one fits.
//
// The tables don't need the instance record: src/staleMoves.mjs builds them
// from lastHitBy and, for a broken hit, this resolver's own answer. Over 140
// games recorded by Slippi 3.19 the recorded damage divided out exactly with
// its tables for 97.9% of hits, against 98.5% with tables built from the
// record and 52.0% with staling ignored.
//
// Asked after move timing for a held player, and before the pairing for one
// being thrown. Measured against the attack-instance record
// (scripts/validate-instance-truth.mjs): over the tuning files, the broken hits
// the rules got wrong fell from 13 to 4 and the labelled from 54 to 53, none
// new — the 4 left are projectiles, whose owner doesn't freeze; over the 700
// held-out games of files 2101-2800, broken 19 to 16 and labelled 96 to 94,
// none new; the six Wii games stayed at 100%. On replays 1-600, which carry no
// record, 2 labelled hits went right over 401-600 and nothing else changed.
const staleMoves = createStaleMoves(resolveAttacker);
const EXACT_DAMAGE_TOLERANCE = 0.011;
const SMASH_CHARGE_BOUND = 1.4;
const SMASH_MOVE_IDS = [10, 11, 12];

// A projectile's owner doesn't freeze when it hits,
// so a projectile that vanished near the victim on this frame, or is still
// beside them, is a suspect too, dealing its own whole-number damage times its
// owner's stale factor when it appeared (it_80272460 fixes it then) — halved on
// a held or thrown player, whoever owns it: "all lasers that hit the thrown
// opponent during the throw deal half damage" ("Falco (SSBM)/Down throw").
// Each character's own projectiles, by the item type the replays record (the
// decomp's item kinds, ~~18 below~~ *the same numbers, it/forward.h at 79b13a3*: It_Kind_Fox_Laser is the replays' 54), with
// the damage their Melee pages give — which the replays over the tuning files
// match (scripts/probe-stale-damage.mjs --items): Fox's and Falco's lasers
// deal 3% from the Blaster ("Fox (SSBM)/Neutral special", "Falco
// (SSBM)/Neutral special"; 1,551 of Falco's 1,574 laser hits) and 2% fired
// from a throw ("Fox (SSBM)/Up throw", "Falco (SSBM)/Down throw"); Sheik's
// needles 3% ("Sheik (SSBM)"; 1,392 of 1,418) and Vanish 12% ("Sheik
// (SSBM)/Up special"); Samus's bomb 4% ("Samus (SSBM)/Down special") and
// missiles 5% homing or 12% super ("Samus (SSBM)/Side special"); the Illusion
// and Phantasm afterimages 7%; Mario's and Luigi's fireballs 6% and Dr. Mario's
// pill 8% (their "Neutral special" pages); Pikachu's Thunder Jolt 7% grounded
// or 10% aerial ("Pikachu (SSBM)/Neutral special"). Not the Blasters
// themselves (74, 75), which are Fox's and Falco's guns, nor Samus's grapple
// beam (96), whose recorded position is at Samus's end of it. A projectile
// sent back by a reflector changes owner and damage, and was not read here until
// 4 Oct 2026: now one sent back by a Shine or a powershield is, by its own chain
// (projectileExactDamage), and so is a Fox laser past its sixteenth frame.
//
// A projectile that hits on the frame it's fired never shows in the item
// list, so its shooter counts as a suspect too, mid-move, facing the victim and
// within 60 units (FIRING_MOVES). And src/staleMoves.mjs counts those shots,
// and doesn't take a Blaster for what it fired: a Fox firing thirteen lasers
// into a held Jigglypuff had had all thirteen counted as one push, so the laser
// that followed didn't fit.
//
// Measured against the attack-instance record: over the tuning files, the
// broken hits the rules got wrong fell from 4 to 1 (a Samus grapple beam,
// whose position isn't where it hits), labelled unchanged, none new; over the
// 700 held-out games of files 2101-2800, broken 16 to 8 and labelled 94 to 85,
// none new — nearly all a needle or laser of 1.1% to 1.5% on a held player,
// credited to the holder; the Wii games stayed at 100%. Nothing changed over
// replays 1-600.
// Each character's own Melee page gives these, in the field for the move that
// makes them, and scripts/probe-stale-damage.mjs --items measures what every
// projectile hit over 700 replays divides out to. The two agree move for move,
// so what is here is what both say: Sheik's chain 3% and 5% at the tip
// ("ssdmg"), 26 hits; Peach's parasol 5% on its first hit and 1% after
// ("usdmg"), 124 hits; Samus's Grappling Beam 4% ("zairdmg"), 19; Ness's PK
// Fire 2% and 3% ("ssdmg"), 16; his yo-yo 4% charging, 6% and 7% on the
// attacks, 9% and 11% on the startups ("usmashdmg", "dsmashdmg"), 17 [Superseded,
// 29 Oct 2026: the yo-yo item carries no hitbox -- PlNs.dat's article 10 creates
// none, read off the disc by scripts/read-item-scripts.mjs -- and the 9/6 and 11/7
// are Ness's own hitboxes in his up and down smashes (PlNs.dat subactions 66 and
// 67), put at a point off his bone 61 that the decomp names the yo-yo's; isProp
// keeps the entry from every rule, which leaves it only for SDS_NO_BAT_PROP=1 or
// SDS_NO_CAPE_PROP=1, as the sheet's]; his PK
// Thunder's head 8% ("usdmg"), 10; Dr. Mario's sheet 10% and 12% ("ssdmg"),
// 12 [Superseded, 20 Oct 2026: the sheet item carries no hitbox -- PlDr.dat's
// article 3 creates none, read off the disc by scripts/read-item-scripts.mjs --
// and its 10 and 12 are Dr. Mario's own hitboxes, on frames 12-14 of his Super
// Sheet; isProp keeps the entry from every rule, which leaves it only for
// SDS_NO_CAPE_PROP=1]; Link's bomb 4% on the explosion ("dsdmg"), 12 — its contact damage runs
// 1% to 7.2% with the speed it is thrown at, so only the explosion is a
// figure; and Game & Watch's parachute 6% ("usdmg"), 6. Yoshi's thrown egg
// 10% on the ground and 12% in the air ("usdmg") is here on his page and one
// real hit of 10.00 over the older replays: no Yoshi plays in the games that
// carry the game's own record, so the tally has nothing to say about him.
//
// Three are left out for want of a figure rather than a source. Samus's
// charge shot is 3% to 25%, whatever it was charged to. Link's bomb on
// contact runs with the speed it is thrown at, where its explosion is fixed.
// And Peach's turnips: the decomp gives each of her eight turnip types its
// own damage and its own odds of being pulled (itPeachTurnipAttributes, and
// the turnip carries its pick in xDDC_damage), but the throw scales it again
// — over 700 replays their hits divide out to 6.16, 6.17, 6.20, 6.42, 6.78,
// 6.94, 7.54, 8.03, 8.12 and the rest, one base stretched continuously to
// about 1.35 times itself. A range that wide fits too much to be evidence.
const PROJECTILE_DAMAGES = {
  Fox: { 54: "laser", 56: [7] },
  Falco: { 55: "laser", 57: [7] },
  Sheik: { 79: [3], 80: [3], 85: [12], 97: [3, 5] },
  Samus: { 93: [4], 95: [5, 12], 96: [4] },
  Mario: { 48: [6] },
  Luigi: { 105: [6] },
  "Dr. Mario": { 49: [8], 84: [10, 12] },
  Pikachu: { 89: [7, 10], 90: [7, 10] },
  Peach: { 103: [1, 5] },
  Ness: { 67: [2, 3], 69: [8], 102: [4, 6, 7, 9, 11] },
  Link: { 58: [4] },
  "Mr. Game & Watch": { 124: [6] },
  Yoshi: { 86: [10, 12] },
};
// Peach's Toad's spore, 3 (PlPe.dat article 4, description 0: one hitbox of 3, angle 80, base 80, cleared on its frame 12;
// scripts/read-item-scripts.mjs, 23 Oct 2026). 20221221T163443 f27: a Falco took 3.00 beside a Peach's spore, the record
// naming the Peach, and exact damage, with no figure for the spore, gave it to the other Falco. Measured beside Toad's
// prop, above. SDS_NO_PEACH_SPORE=1 turns it off.
if (process.env.SDS_NO_PEACH_SPORE !== "1") PROJECTILE_DAMAGES.Peach[111] = [3];
// What the projectiles with no single figure can deal, for ruling them in
// rather than out. Samus's charge shot is 3% to 25% by how long it was held
// ("nsdmg", and 3, 5, 8, 11, 14, 18, 21 and 25 all show up over 700 replays);
// Peach's turnips 6% to 8.2%, one of the decomp's eight damages stretched by
// the speed she throws it at (itPeachTurnipAttributes); [Superseded, 12 Oct 2026: a
// turnip deals its face's 2, 6, 12 or 30 plus 3 times its speed less 0.4, at least 1, read
// off the disc (src/data/turnip-faces.json, resolveViaTurnip), so 6 to 8.2 is a narrow band
// of it -- a 2-damage face thrown at 1.47 to 2.2, a 6-damage one at 0.13 to 0.87. The range
// is left as it was measured; a turnip's exact damage is resolveViaTurnip's.] Samus's own
// charge shot is read by its state (samusProjectileDamage); this range is left for a state
// that does not say. Link's and Young
// Link's bombs 1% to 7.2% on contact the same way ("dsdmg"), where their
// explosion is a figure and is in the table above.
// Keyed by the item, not by whoever owns it: a turnip deals a turnip's damage
// whoever threw it, and anybody can pick one up — the one that started this
// was a Jigglypuff's.
const PROJECTILE_RANGES = { 94: [3, 25], 99: [6, 8.2], 58: [1, 7.2], 59: [1, 7.2] };
// Young Link's bomb explodes for 2, and can hit one fighter three times. Both Links' bombs play one state table
// (it_803F6888, itlinkbomb.c; both kinds' entries in it/it_3F2F.c, at 79b13a3), whose state 5, the explosion, plays the
// article's description 2. Off the disc (article 0 of PlCl.dat, its description 2 command by command,
// scripts/read-item-scripts.mjs): the script loops three times over clearing its hitboxes, waiting 2 frames, making a
// hitbox of 2 -- 6.64 across, angle 110 -- and waiting 1, a fresh hitbox each pass, so a fighter inside is hit at the
// explosion's frames 2, 5 and 8 (Link's, the same description of PlLk.dat, makes one hitbox of 4 and shrinks it). The
// project's figure for Link's explosion is that 4 (PROJECTILE_DAMAGES); Young Link's had none, so a 2.00 beside his bomb
// went to whoever else was near: 20230102T173136 f213, f216 and f219, a Peach hit three times, three frames apart, beside a
// Young Link's bomb, given to a Sheik whose needle was beside her (the projectile rule asks a shot's owner to face the
// victim, and he had his back to her). Counted first (scripts/probe-bomb-explosion.mjs, every replay, 22 Oct 2026): a hit
// of 2.00 in the explosion's first ten frames beside one of his bombs is given by the record to the bomb's owner every
// time it names anybody -- 172 answered right already, 16 open, the three wrong -- and to nobody else. A figure for state 5
// only: held or flying, the bomb deals its contact damage, which runs with its speed (PROJECTILE_RANGES).
// Measured (SDS_EXPERIMENTS=ylink-bomb, .cache/full-lbp against .cache/full-cap, each changed answer put to its change,
// 22 Oct 2026): over the replays scored against lastHitBy four errors fixed -- f213, f216, f219 and 20230102T170003 f890,
// a contested signature's -- and 28 open hits answered, and 216 right answers moved to exact damage from the projectile
// and signature rules, the same player each, 22 of them over the scoreable replays; every one of the 248 has a bomb of its
// answer's exploding within 25 units of the victim (.cache/debug/bomb-beside.mjs). Nothing anywhere turned wrong or open.
// SDS_NO_YLINK_BOMB=1 turns it off.
const YOUNG_LINK_BOMB = 59;
const BOMB_EXPLODING = 5;
// Mewtwo's Shadow Ball, by its state, as Samus's charge shot is (samusProjectileDamage). Launched, the ball takes its
// charge's state, charge + 1 -- its state table plays description n in state n (it_803F7760, itmewtwoshadowball.c at
// 79b13a3; for states 0-9 only, states 10-17, the ball bursting on the stage, playing descriptions 1-8 again: re-read
// 29 Oct 2026, shadowBallCap below) -- and each of states 1-8 makes one hitbox, read off the disc
// (scripts/read-item-scripts.mjs, PlMt.dat article 1, the ball by ftmewtwo.c): 3, 5, 8, 11, 14, 17, 20 and 25.
// (it_802C53F0 also lerps a whole number between the
// article's special attributes +10 and +14, 3 and 25, at charge / 7 -- scripts/read-fighter-attributes.mjs -- which is
// not this: one cycle gives it 6.) 20230311T234646 f237 and 20230311T235156 f1681: a 3.00 the record gives a Mewtwo 40
// units off, beside his vanished ball; with no figure for it, exact damage gave both to a Sheik's needle, 3 too.
// Counted first (scripts/probe-shadow-ball.mjs, every replay, 22 Oct 2026): where one of his balls vanished within 25
// units of a hit, the record names him on every hit but five, and the damage is its state's figure, or below it as
// staling takes it, on all of his but one -- a 2.00 at charge 1 from a ball still in his hands the frame before -- charge
// c in state c + 1 once the ball has left his hands. Measured (SDS_EXPERIMENTS=shadow-ball, .cache/full-sbn against .cache/full-fin7,
// each changed answer put to its change, 22 Oct 2026): f237 and f1681 fixed -- exact damage, two fits now, standing aside
// for the item rule's ball -- and 69 right answers moved to exact damage from the item rule, the same player each, every
// one with a launched ball of its answer's beside the victim (.cache/debug/ball-beside.mjs); nothing turned wrong or open.
// SDS_NO_SHADOW_BALL=1 turns it off.
const SHADOW_BALL_ITEM = 112;
const SHADOW_BALL_DAMAGE = [3, 5, 8, 11, 14, 17, 20, 25]; // states 1-8
if (process.env.SDS_NO_SHADOW_BALL !== "1") PROJECTILE_DAMAGES.Mewtwo = { [SHADOW_BALL_ITEM]: SHADOW_BALL_DAMAGE };
// The same figure as the item rule's cap on a launched ball, as a jolt's state caps a jolt (pikachuJoltDamage). The
// figure above went into exact damage only: kind 112 has no entry in ITEM_MAX_DAMAGE, so reflectedCap left the ball
// uncapped, and one gone beside a victim took whatever the frame dealt. 20220909T005908 f4689: a Marth (P0) took 8.00 and
// froze 6 as a Fox's Shine (st 360 c1, frozen 4 afresh, his lastAttackLanded turning to 21) and his teammate Mewtwo's
// ball in state 1 (it112#32, 12.3 units off the frame before, gone on it, the Mewtwo's lastAttackLanded turning to 18)
// landed together: 5 + 3, both unstaled. The game credits the hit of the larger knockback and takes its element
// (ftColl_8007A06C, ft/ftcoll.c at 79b13a3) -- the Shine's 5, weight-set 80, electric (the disc, getMoveHitboxes), 79.39
// on a weight-87 Marth, against the ball's 3, growth 35, base 15 (PlMt.dat article 1, description 1), 25.49 at 32 -- and
// the replay bears it out: attackX -2.38171124 is 79.3904 x 0.03, the Shine's launch, and the freeze 6 an electric 5's,
// where one hit of 8 freezes 5, or 7 electric. lastHitBy names the Fox. The item rule, asked before the two-hit launch,
// gave the hit to the Mewtwo, the one owner with an item gone beside the victim; capped at 3 it stands aside, and the
// two-hit launch names the Fox. State 0, a ball still in his hands, stays uncapped: one at charge 7 the frame before
// dealt 24.25 (20230311T234646 f3120). So do states 9-17, as before. The residue investigation's refute check read them
// off the decomp as the forward throw's ball and the ball bursting on the stage, and they were re-read for this note
// (29 Oct 2026, at 79b13a3 and off the disc): it_802C519C enters state 9, called through ftMt_SpecialN_Shoot
// (ftmewtwospecialn.c), which ftCo_ThrowF_Anim calls (ftCo_Throw.c) -- the forward throw by the decompilers' names --
// and PlMt.dat article 1's description 9 makes one hitbox of 1, angle 54, growth 100, base 40
// (scripts/read-item-scripts.mjs); it_802C5E5C, run where a flying ball meets a floor, ceiling or wall (it_802C4F50),
// enters charge + 10, whose entries in it_803F7760 play descriptions 1-8 again, the hitbox's scale times the article's
// attribute +24, 1.5 -- so a burst would deal its charge's figure again, inferred from the table; one hit of the
// scratch walk below fits it (20230311T233838 f5749, 2.94 beside a ball gone in state 10, under its description's 3,
// which the item rule answers right either way). Neither is capped, and neither measured. Only in reflectedCap, as the
// jolt's is: with SDS_NO_PROJECTILE_DAMAGE=1 the ball is uncapped as before. The item-owner rule, which reads
// ITEM_MAX_DAMAGE alone, counts no ball at all: an unlisted kind gives it 0, and it names only an owner whose items
// give more (resolveViaItemOwnerSignature). Measured first in scratch by the residue investigation of 28 Oct 2026, not
// by the harness (.cache/debug/wf-f4689-ra.mjs against the patched wf-f4689-ra2.mjs, walked by wf-f4689-walk.mjs,
// wf-f4689-ref-walk.mjs and wf-f4689-cost-run.mjs over every hit of all 24 Mewtwo games -- 23 of D:/Slippi/doubles,
// every one scored against lastHitBy, and one of D:/Slippi/2026-10 -- blinded as the harnesses blind them): f4689 the
// one answer changed, P3 by the item rule to P1 by the two-hit launch, right; the cap read on 9 frames and binding on
// 3, the other two (20230312T000114 f5798, 20220909T005327 f8357) answered right by earlier rules either way; nothing
// turned wrong or open. The record cannot check it: the second set's Mewtwo game has no ball gone beside a hurt victim.
// Measured with the other readings of the residue investigation, all on together (arm rx28 against arm shtx, 29 Oct
// 2026: .cache/full-rx28, .cache/full-new-rx28 and .cache/precision-*-rx28.txt against their shtx counterparts), every
// changed answer re-run under each switch alone (.cache/debug/attr-rx28/join.txt): f4689 fixed over the older replays
// at walk indices 3000-5356, P3 by the item rule to P1 by the two-hit launch -- of the 768 answers the readings
// changed, the one this alone gives; it moved no right answer between methods and changed nothing over either scored
// set, and nothing anywhere turned wrong or open. SDS_NO_BALL_CAP=1 turns it off, and SDS_NO_SHADOW_BALL=1 with the
// figure.
function shadowBallCap(item) {
  if (process.env.SDS_NO_BALL_CAP === "1" || process.env.SDS_NO_SHADOW_BALL === "1") return null;
  return item?.typeId === SHADOW_BALL_ITEM && item.state >= 1 && item.state <= 8 ? SHADOW_BALL_DAMAGE[item.state - 1] : null;
}
// The forward throw's ball, state 9 (above), given its figure in projectileDamages, which gave it none ([]): PlMt.dat
// article 1, description 9, one hitbox of 1, size 9.77, angle 54, growth 100, base 40, dark, bone 2 (re-read off the
// disc with scripts/read-item-scripts.mjs <iso> PlMt.dat 1:10, 30 Oct 2026), out on the ground and in the air -- both
// of word 4's last bits set, read with the reader as the hitbox-ground-air change of 30 Oct 2026 has it, which
// prints a "hits nobody" suffix only where one is clear and printed none here; the reader before it printed neither bit.
// State 9 plays description 9: it_803F7760's tenth entry is {9, UnkMotion9 ...}, and it_802C519C, the throw's spawn,
// enters state 9 with a timer of attribute x0 (it/kinds/itmewtwoshadowball.c at doldecomp master 598987c; x0 70 off the
// disc, by the review of 30 Oct 2026). Staled as the ball's other states are, by the move its spawn records. Without it
// exact damage's item suspects never fitted the ball, and projectile proximity, which answers its other hits, reaches
// PROJECTILE_RADIUS, 20, about its position -- a reach set for small shots, this hitbox's size 9.77. 20230311T234646
// f10552: a Mewtwo's forward throw had let go of a Link, its balls flying at about 6 a frame and not vanishing on their
// hits; a Falco leaving KneeBend took 0.91, freezing 3, 20.35 units from ball #162, his lastHitBy turning to the Mewtwo
// and his launch at 54.00 degrees, the ball's angle -- open. Its speed, 2.0336, fits the ball's formula at d 0 neither
// with the percent after the hit (2.0369) nor before it (2.0327), unexplained; and whether the ball's two scale fields
// (it_802C519C's x50 and x54) scale the hitbox is not read. The item rule's cap (shadowBallCap) still gives state 9
// none. Read by the residue investigation of 30 Oct 2026 (group F, OPF_BALL in .cache/debug/opF-ra.mjs) and verified
// there, the launch checked with src/knockback.mjs. Counted in scratch as thrownBodyNana's note says, alone on every
// hurt hit of the games with a Mewtwo, 4,763 of them, not by the harness: this alone changed 20 answers. f10552
// answered, and 19 right answers moved to exact damage from projectile proximity, the same player each -- in its game
// f10541, f10543, f10549, f10550, f10558, f10560, f10568, f10569 and f10577; 20230311T233520 f6650, f6658 and f6676;
// 20230311T235818 f7336 (two victims), f7345, f7346, f7362 and f7373; and the second set's 20261020T173129 f4635, where
// the record agrees. Nothing turned wrong or open. Measured by the harness (SDS_EXPERIMENTS with the fifteen other
// build-1 readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run
// under each switch alone, .cache/debug/attr-b1/join.txt): 1 open hit answered (20230311T234646 f10552) and 19 right
// answers moved to exact damage, the same player; nothing turned wrong or open. On by default;
// SDS_NO_SHADOW_BALL_THROW=1 turns it off.
const SHADOW_BALL_THROW_STATE = 9;
const SHADOW_BALL_THROW_DAMAGE = 1;
function shadowBallThrow() {
  return process.env.SDS_NO_SHADOW_BALL_THROW !== "1";
}
// The Ice Climbers' Ice Shot, by its speed. itClimbersice_Phys_inline (it/kinds/itclimbersice.c at 79b13a3) sets the
// block's hitbox to (u32)|vel.x x x30| + x2C -- itClimbersIceAttributes' s32 x2C and u32 x30 (it/itCharItems.h), 3 and 1
// off the disc (PlPp.dat article 0, the ice by ftpopo.c) -- in its sliding state's physics and in its flying one's only
// when it_802C1854 holds; otherwise the block keeps the hitbox its description made it with, 5 (the same article). So 5,
// or 3 and the whole number of its speed. Counted first (scripts/probe-ice-shot.mjs, every replay, 22 Oct 2026): where
// one climbers' block vanished within 25 units of a hit, the record names the climbers on all but six, the damage 5.00
// or staled from it on almost every hit in the flying state, 2, and 3 and the speed's whole number -- 4.00 at the 1.50
// it slides at -- or staled from it on almost every hit in the sliding one, 3. 20230102T163619 f11875 (4.00, given to a
// Samus's bomb beside the victim) and 20220327T010253 f197 (2.49, 3 at 0.83 from a block slowed to 0.13, given to a
// Fox -- the contested signature's answer, his shield's fresh freeze read as his landing, which the residue
// investigation of 28 Oct 2026 found and shieldHitState refuses). Measured (SDS_EXPERIMENTS=ice-shot, .cache/full-oni
// against .cache/full-fin8, beside the move-timing overrule's null case, each changed answer put to its change, 22 Oct
// 2026): f11875 fixed -- exact damage, two fits now, standing
// aside for the item rule's block -- an open hit answered (20230111T141131 f6781), and 104 right answers moved to exact
// damage from the item rule, the same player each, four of them over the scoreable replays, every one with a block of
// its answer's beside the victim (.cache/debug/ice-beside.mjs); nothing turned wrong or open. f197 stays wrong: a Sheik's
// needle vanished beside the block, 3 too. *Superseded in part (the residue investigation of 28 Oct 2026,
// .cache/debug/wf-f197-probe.mjs): the needle is why the item rules stand aside, two owners' items gone beside the victim,
// but it fits nothing -- made at 0.91, 2.73 -- and neither does the block, at the table's 0.91 for the climbers' Ice Shot
// (4.55 or 2.73); the 0.83 is the game's, the table having missed a push of Nana's (src/staleMoves.mjs,
// climberInstances). Answered since (29 Oct 2026), by exact damage once the table has that push: wrong to right under
// climber-instances alone (.cache/debug/attr-rx28/join.txt).* SDS_NO_ICE_SHOT=1 turns it off.
const ICE_SHOT_ITEM = 106;
const ICE_SHOT_MADE = 5;
const ICE_SHOT_BASE = 3;
if (process.env.SDS_NO_ICE_SHOT !== "1") PROJECTILE_DAMAGES["Ice Climbers"] = { [ICE_SHOT_ITEM]: [ICE_SHOT_MADE] };
if (process.env.SDS_NO_YLINK_BOMB !== "1") PROJECTILE_DAMAGES["Young Link"] = { [YOUNG_LINK_BOMB]: [2] };
const THROW_MOVE_IDS = [53, 54, 55, 56];
const EXACT_ITEM_RADIUS = 25;
const EXACT_VANISHED_ITEM_RADIUS = 60;

// Where an item's own hitbox was on the frame, for exact damage's item suspects (below), for the items whose hitbox is
// read off the disc (ITEM_HITBOXES).
//
// An item's hitbox is a capsule from where it was the frame before to where it is now: on its first frame both ends
// are its new position, and on every frame after, the end it had becomes the start and the new position the end
// (it_80272674, it/it_2725.c at 79b13a3), and lbColl_80006E58 tests the whole capsule against the hurtboxes
// (lb/lbcollision.c). So an item that moves far in one frame hits along the way: a Fox's Illusion follows its owner's
// afterimage positions (itFoxillusion_Phys, ftFx_SpecialS_CopyGhostPosIndexed, it/kinds/itfoxillusion.c), and at
// 20260629T192809 f4771 it held at the dash's start, 54.4, for five frames, then jumped to 7.2 and took a Falco
// standing at 28.2 for its 7 -- 26.2 off where it had been, so exact damage, which read an item where it was the
// frame before, never saw it.
//
// Not the same as reading an item's root a frame's travel further. The radius the suspects allow, EXACT_ITEM_RADIUS,
// is a catch-all measured from the root the frame before, for items of every size, and stretched along the sweep it
// reached too far for some: measured (SDS_EXPERIMENTS=item-sweep, .cache/full-igeo against .cache/full-mfl, 21 Oct
// 2026, with the Thunder bolt below), it answered f4771 and three open hits more and fixed an error (20220629T232706
// f398, a Sheik needle), and made two, a Fox's Illusion whose hitbox passed some 15 units from a Jigglypuff
// (20220531T213819 f1707) and a Samus missile that came 1.3 units nearer, inside the radius by 0.8, with its hitbox
// some 19 from the victim's body (20230104T155636 f390) -- and was deleted. So the sweep is tested with the item's own
// hitbox only: the capsule from its offset on the frame before to its offset now, against the victim's body, their
// feet LASER_BODY_HEIGHT up, within LASER_REACH less the laser's hitbox and plus the item's own -- the laser beam's
// figures were measured for a laser's 1.17 across (scripts/probe-laser-reach.mjs), and the game reaches by the two
// radii together (lbColl_80006E58), so a wider hitbox reaches that much further. That scaling is inferred, not
// measured on these items: at 20220408T235025 f1178 a Thunder bolt's hitbox passed 10.6 units from a Peach's body,
// which LASER_REACH alone turned down and the bolt's 7.03 comes within.
//
// The hitboxes, read off the disc by scripts/read-item-scripts.mjs: a Fox's Illusion (56), PlFx.dat article 2, and a
// Falco's Phantasm (57), PlFc.dat article 3, each one 7-damage hitbox 4.16 across on bone 0, at (0, 3.91) and (0, 6).
// And Pikachu's Thunder: each bolt (It_Kind_Pikachu_Thunder, 81: it/forward.h at 79b13a3 lists it 27 kinds after the
// Fox laser's 54) carries one hitbox, PlPk.dat article 0, description 0, which both its falling and its shrinking state
// play (it_803F70C8, it/kinds/itpikachuthunder.c): 10 damage, 7.03 across, angle 70, on bone 0 at (0, -20), 20 units
// below the item's position -- and nearer as the bolt shrinks in its second state, which scales it in y
// (itPikachuthunder_UnkMotion2_Anim), so there anywhere from its root to 20 below. A bolt passes through whoever it hits
// (itPikachuThunder_Logic39_DmgDealt returns false), so nothing vanishes or changes state; at 20260629T193435 f2756 a
// bolt 38.6 units above a Falco's feet took him for 9.10, its 10 at 0.91, freezing 9 (6 times the electric 1.5), and
// no rule had a figure for it.
//
// Measured over the whole collection (SDS_EXPERIMENTS=item-hitbox, .cache/full-ihb against .cache/full-mfl, 21 Oct
// 2026), every answer compared: ten open hits answered, every one the record's attacker -- f4771 and f2756; over replays
// 1-600 a Thunder bolt's 9.10 (20221203T010535 f6126); over the older replays six more of a Thunder bolt's, 10.00 or
// 9.10, each freezing 9 (20220405T205457 f7186, 20220408T235025 f1178, 20220408T235528 f3515, 20220426T213530 f1072 and
// f1232, 20230114T231932 f6673), and a Falco's Phantasm swept 16.5 units across a fighter below its line
// (20230114T233113 f3439) -- and 399 right answers moved to exact damage from the item signature and the contested and
// plain signatures, the same player each, most of them a Thunder bolt's hit that now has its figure; nothing anywhere
// turned wrong or open. SDS_NO_ITEM_HITBOX=1 turns it off.
const THUNDER_BOLT_ITEM = 81;
const THUNDER_BOLT_SHRINKING = 2;
const ITEM_HITBOXES = { 56: { y: 3.91, radius: 4.16 }, 57: { y: 6, radius: 4.16 }, [THUNDER_BOLT_ITEM]: { y: -20, radius: 7.03 } };
const LASER_HITBOX_RADIUS = 1.17; // a Blaster laser's beam hitboxes (scripts/read-reflection-data.mjs)
if (process.env.SDS_NO_ITEM_HITBOX !== "1") PROJECTILE_DAMAGES.Pikachu[THUNDER_BOLT_ITEM] = [10];
// Bowser's Fire Breath (It_Kind_Koopa_Flame, 100: it/forward.h at 79b13a3). Each flame carries one hitbox, read off the
// disc by scripts/read-item-scripts.mjs -- PlKp.dat article 0, description 0: 2 damage, 2.73 across, angle 60, on bone
// 0 at its root -- and lives 28 frames (its attributes' +0); its size follows the breath (itKoopaFlame_UnkMotion0_Anim
// scales the hitbox's size, not its damage). The breath sprays one a frame, so two or more can land on one frame:
// 20260708T175833 f7432, a Falco took 3.32 and froze 3 -- two flames' 2 at 0.83, each 1.66, a whole 1 freezing 3, where
// one hit of 3.32 freezes 4. Exact damage, reading one item at a time, held no figure for a flame. Counted first
// (.cache/debug/flame-hits.mjs, a scratch probe, over the default's answers, 21 Oct 2026): of the hits within 25 of a
// flame, 129 right, 2 open, none wrong -- both open 3.32, freezing 3 (f7432, 20220408T232004 f2461).
//
// Measured over the whole collection (SDS_EXPERIMENTS=breath-instance,flame-count,hit-state, .cache/full-bfh against
// .cache/full-fin, 21 Oct 2026), every answer compared and each changed one put to its experiment: with the breath's
// twelve-flame instance (src/staleMoves.mjs, breathInstance) it answers f2461 right, which neither answers alone;
// f7432 stays open, the table naming the wrong flames at f7385 and f7396 (breathInstance's comment); and 99 right
// answers of a Bowser's moved to exact damage, 95 of them from the projectile rule, the same player each. Nothing
// anywhere turned wrong or open. SDS_NO_FLAME_COUNT=1 turns it off.
const KOOPA_FLAME_ITEM = 100;
const KOOPA_FLAME_DAMAGE = 2;
const flameCount = () => process.env.SDS_NO_FLAME_COUNT !== "1";
if (flameCount()) {
  PROJECTILE_DAMAGES.Bowser = { [KOOPA_FLAME_ITEM]: [KOOPA_FLAME_DAMAGE] };
  ITEM_HITBOXES[KOOPA_FLAME_ITEM] = { y: 0, radius: 2.73 };
}
// The Links' bombs, by state: thrown or dropped the contact hitbox, 3.66 across, exploding the explosion's -- a Link's
// 5.00, a Young Link's 6.64 -- each on bone 0 at its root (PlLk.dat and PlCl.dat article 0, descriptions 1 and 2;
// scripts/read-item-scripts.mjs), and none in any other state. 20261014T152413 f4351 and 20261020T172458 f12914: a Fox
// and another fighter below the stage's edge took a Young Link's explosion, 2.00 each, their feet 25.2 and 25.3 units
// below the bomb -- past exact damage's 25 -- and their bodies 11.3 and 11.5 from it, inside its reach; open. Measured
// (SDS_EXPERIMENTS=bomb-hitbox, .cache/full-bhx against .cache/full-beod, both scored sets and the older replays, every
// answer compared, 24 Oct 2026): both answered, each the record's attacker; six right answers moved, the same player
// each -- three to exact damage from the contested signature over the older replays, one from exact damage to the item
// rule, and two from exact damage to move timing, a bomb now beside the victim standing exact damage aside (above); nothing
// anywhere turned wrong or open. SDS_NO_BOMB_HITBOX=1 turns it off.
const BOMB_HITBOX_RADII = { 58: { 2: 3.66, 3: 3.66, 5: 5 }, 59: { 2: 3.66, 3: 3.66, 5: 6.64 } }; // LINK_BOMB, YOUNG_LINK_BOMB
/** Did an item's own hitbox, swept over the frame, reach the victim's body: true or false, or null where it is not read. */
function itemHitboxReached(item, after, victim) {
  const bombRadius = process.env.SDS_NO_BOMB_HITBOX !== "1" && process.env.SDS_NO_ITEM_HITBOX !== "1" ? BOMB_HITBOX_RADII[item.typeId] : null;
  if (bombRadius && !bombRadius[item.state]) return null;
  const box = bombRadius ? { y: 0, radius: bombRadius[item.state] } : process.env.SDS_NO_ITEM_HITBOX !== "1" ? ITEM_HITBOXES[item.typeId] : null;
  if (!box || !victim) return null;
  const last = after ?? item;
  const shrinking = item.typeId === THUNDER_BOLT_ITEM && (item.state === THUNDER_BOLT_SHRINKING || last.state === THUNDER_BOLT_SHRINKING);
  const from = [item.positionX, item.positionY + (shrinking ? 0 : box.y)];
  const to = [last.positionX, last.positionY + box.y];
  const feet = [victim.positionX, victim.positionY];
  return segmentDistance(from, to, feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]) <= LASER_REACH - LASER_HITBOX_RADIUS + box.radius;
}

// The same damages by the move that fires them, for a projectile that hit on
// the frame it was fired, which the item list never shows (see FIRING_MOVES).
// Where shooter and victim stand closer than this, their bodies overlap, and which of them is in
// front of the other, measured between their positions, does not say where the shot was, and the
// facing check is left out there (SDS_NO_FIRING_OVERLAP=1 puts it back). Over every
// scoreable replay, a firing move's shot fitting the damage exactly with the victim behind its
// shooter is the record's attacker's 94 times in 94 under 8 units apart -- Blaster shots, throw
// lasers, needles, Samus's bombs -- as in front of them, 1,248 of 1,250 (scripts/probe-firing-facing.mjs).
// For a Fox's or Falco's Blaster shot alone: 8 of 8 behind under 8, none at 8 to 15, 0 of 19
// beyond, which is where the facing check earns its place; the bound is a choice inside that gap.
//
// Measured as SDS_EXPERIMENTS=firing-overlap (10 Oct 2026, at c3a2ca3), every answer compared:
//
//   labelled hits     197414 right, 34 wrong, 77 open   ->  197415, 33, 77
//   flinchless        3470, 1, 14 open                  ->  3473, 1, 11      broken unchanged
//   replays 1-600, older past 600: no outcome changed
//
// 55 answers changed, those that changed outcome checked on their frames: an error fixed -- a
// Falco's down-throw laser 0.1 units from its victim, 2 x 0.91, where a Sheik's needle 32 units off
// had been credited (20260722T104617 f10196) -- and three open flinchless hits answered, a Fox's
// Blaster shot from 3 to 6 units with his back to the victim, 3 x 0.91 (20250422T202653 f4482,
// 20260803T165722 f24, 20260810T202004 f46); none broken; 51 the same player, by this rule where the
// throw-laser and signature rules had answered.
const FIRING_OVERLAP = 8;
function firingOverlapOn() {
  return process.env.SDS_NO_FIRING_OVERLAP !== "1";
}
const FIRING_DAMAGES = {
  Fox: { 18: [3], 53: [2], 54: [2], 55: [2], 56: [2] },
  Falco: { 18: [3], 53: [2], 54: [2], 55: [2], 56: [2] },
  Sheik: { 18: [3] },
  Mario: { 18: [6] },
  Luigi: { 18: [6] },
  "Dr. Mario": { 18: [8] },
  Pikachu: { 18: [7, 10] },
  Samus: { 19: [5, 12], 21: [4] },
};

// Samus's charge shot and missile, by the state the replay records. Read off the disc
// (scripts/read-item-scripts.mjs, PlSs.dat articles 1 and 2): a launched charge shot enters item state
// charge + 1, the charge clamped to 0-7 (it_802B5CBC, it/kinds/itsamuschargeshot.c at 79b13a3), and states
// 1-8 each create one hitbox, of 3, 5, 8, 11, 14, 18, 21 and 25; a homing missile enters state 0
// (it_802B66A8, itsamusmissile.c), its hitbox 5, a super missile state 1 (it_802B6A60), 12, and either
// explodes into 2 or 3 -- where the replay's missileType (Item Update byte 0x26) still says which it was.
// Measured over every scoreable replay (scripts/probe-samus-projectiles.mjs, 12 Oct 2026), a charge shot
// or missile of the record's attacker leaving its state beside the victim on the hit frame: the state's
// damage at the owner's stale factor on 114 of 120 charge shots, 44 of 45 homing missiles and 366 of 378
// super ones; of the rest, six are a super missile reflected (12 x 1.5 = 18.00), and the others read as a
// stale table a step off (10.92 = 12 x 0.91 where the table says 1.00) or two sources on one frame (36.00 =
// 25 + 11) -- read off the figures, not checked hit by hit. Before this, a charge shot's damage was a
// range (PROJECTILE_RANGES) and a missile's either figure, whatever its state. Measured over the whole
// collection (12 Oct 2026, against the default at daef8a0): two hits open became right -- a level-1 charge
// shot's 3.00, and a reflected super missile's 18.00 -- and 290 right answers moved to exact damage from
// item proximity (259), move timing (16), the contested signature (10), the item signature (4) and the
// two-hit launch (1); on every replay, nothing
// turned wrong or open, and precision held on all three ranges. SDS_NO_SAMUS_EXACT=1 turns it off.
const SAMUS_CHARGE_ITEM = 94;
const SAMUS_MISSILE_ITEM = 95;
const SAMUS_CHARGE_DAMAGE = [3, 5, 8, 11, 14, 18, 21, 25];
const SAMUS_MISSILE_DAMAGE = [5, 12];
function samusExactOn() {
  return process.env.SDS_NO_SAMUS_EXACT !== "1";
}
/** A charge shot's or missile's own damage, by its state, or null where the state does not say. */
function samusProjectileDamage(item) {
  if (!samusExactOn() || !item) return null;
  if (item.typeId === SAMUS_CHARGE_ITEM) return item.state >= 1 && item.state <= 8 ? [SAMUS_CHARGE_DAMAGE[item.state - 1]] : null;
  if (item.typeId !== SAMUS_MISSILE_ITEM) return null;
  const kind = item.state === 0 || item.state === 1 ? item.state : item.missileType;
  return kind === 0 || kind === 1 ? [SAMUS_MISSILE_DAMAGE[kind]] : null;
}

// A Samus bomb's touch after it has bounced. Its falling state, 1, is the one that bounces: its collision
// (itSamusbomb_UnkMotion1_Coll -> it_8026E248; it/kinds/itsamusbomb.c and it/itgroundcoll.c at 79b13a3) calls
// it_80276FC4 on any contact, floor, wall or ceiling, which mirrors the velocity at ItemAttr x58 (it_8027781C) and, on a
// fresh contact (it_80276D9C), re-makes every live hitbox at x58 of its damage (it_80275640, it/ithitbox.c) -- through
// it_80272460 (it/itcoll.c), which takes the damage as a u32, truncating it, and stales it again by its owner's queue as
// the queue stands then (ft_80089228). A landing bounces first and lands after, so 1 -> 0 is a bounce; states 0 and 2
// never call it_80276FC4 (it_8026D62C, it_8026E8C4). Off the disc (PlSs.dat article 0's ItemAttr, read with the
// investigation's .cache/debug/wf-f777-itemattr.mjs, 29 Oct 2026): x58 0.6; and the fall state 1 steps by, x10 0.03,
// until its speed down reaches x14 1.2, where it_80272860 (it/it_2725.c) stops stepping rather than clamping. So the
// touch is 4 at its drop's factor, and at each bounce trunc(D x 0.6) at the factor then -- a bounce read off the replay
// as state 1 landing, or as state 1 kept with a velocity off its fall step. A bomb whose timer read 0 the frame before
// is not read this way: its Anim (itSamusBomb_UnkMotion_PreProcess) explodes it on the frame, and the explosion's 4 is a
// hitbox made fresh (the replay's expiration timer is the item's 0xD44, Recording/SendItemInfo.s in slippi-ssbm-asm at
// 3948055, the decomp's xD44_lifeTimer).
// 20260715T155526 f777: a Samus bomb dropped at 0.77 (3.08) bounced off a platform on f776, vy -1.03 to +0.636 (1.06 x
// 0.6), its touch re-made at trunc(1.848) = 1 at 0.77, and took a Sheik for 0.77, freezing 3 -- too little to explode
// it, since ftColl_80077C60 (ft/ftcoll.c) gives the item (int)0.77 = 0 dealt and Item_8026A294 (it/item.c) runs its
// damage-dealt callback only on a figure above 0, or where the item's xC4C, a field not read here, is set -- so it
// stayed in state 1, the item signature's 1 -> 3 never came, and exact damage's 4 at a factor never fitted.
// 20260708T165858 f615 is the same bounce (2.80 re-made at 1, 0.70), and
// OUTSTANDING.md 2d's eleven bomb touches dealing "exactly half" read as it, trunc(4s x 0.6) = 2 where s >= 0.834 --
// two of them matched by stamp (20250420T130353 f59, 20260810T202347 f1175), the rest not hit by hit.
// Measured in scratch by the residue investigation of 28 Oct 2026, not by the harness: over the 117 Samus games the
// record scores, 13 bomb hits fit the bounced figure exactly and no bounced bomb's touch dealt its plain 4 x s
// (.cache/debug/wf-f777-bounce.mjs); built as a replacement for the plain fit (.cache/debug/wf-f777-cost-ra-fix.mjs, by
// wf-f777-cost-make2.mjs) and walked over every hit the harness asks in every game with a Samus, 115 scored and 123
// older, blinded as it blinds them (wf-f777-cost-walk.mjs): with the stale table's bomb-pick, f777 answered right,
// nothing fixed, lost or made wrong, and 39 right answers on the scored set and 11 on the older replays moved onto
// exact damage, none off it. Without the timer's exception it withdrew the plain fit from four explosions that were
// right (20260625T200646 f936, 20260712T171825 f6656, 20221228T183355 f11407, 20220712T193314 f7515). That walk also
// counted a bounce out of state 2, which never bounces (the investigation's refute check, it_80276FC4's callers in
// it/itgroundcoll.c); it is read in state 1 alone here, on the decomp's word only: no checked hit tells the two apart.
// Then by the harness, with the other readings of the residue investigation of 28 Oct 2026, all on together
// (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
// under each alone (.cache/debug/attr-rx28/join.txt) -- the arm, and the re-runs of each alone, made before the
// review's two fixes to the stale table's bomb pick: alone, 14 right answers moved onto exact
// damage, the same player each -- over the main scored set the 13 bounced figures above, the same hits (12 from the
// item signature, 20260708T165858 f615 from the projectile rule), and over the older replays 20230108T121333 f584,
// from the item signature; the four timer explosions above kept their right answers by exact damage in the arm; and
// with the stale table's bomb pick (staleMoves.mjs's bombPick), 20260715T155526 f777 answered right, the main set's
// one open labelled hit before, which neither answers alone. None of the arm's changed answers over the second set was
// its, and nothing anywhere turned wrong or open. SDS_NO_BOMB_BOUNCE=1 turns it off.
const SAMUS_BOMB_TOUCH = 4;
const SAMUS_BOMB_MOVE = 21; // her down special, whose attack the bomb carries (src/data/move-ids.json)
const SAMUS_BOMB_FALLING = 1;
const SAMUS_BOMB_BOUNCE = Math.fround(0.6);
const SAMUS_BOMB_FALL = Math.fround(0.03);
const SAMUS_BOMB_FALL_MAX = Math.fround(1.2);
const SAMUS_BOMB_STEP_TOLERANCE = 0.002;
/** A Samus bomb's touch as its bounces left it, or null where it has not bounced since its drop. */
function samusBombBounced(frames, frameNumber, item, playerIndices, characterByIndex, spawn) {
  const owner = item.owner;
  const dropped = staleMoves.factorAt(frames, spawn.frame, frameNumber, playerIndices, characterByIndex, owner, SAMUS_BOMB_MOVE);
  if (dropped == null) return null;
  let touch = Math.fround(SAMUS_BOMB_TOUCH * dropped);
  let bounced = false;
  for (let b = spawn.frame + 1; b <= frameNumber; b++) {
    const was = (frames[b - 1]?.items ?? []).find((it) => it.spawnId === item.spawnId);
    const now = (frames[b]?.items ?? []).find((it) => it.spawnId === item.spawnId);
    if (!was || !now) continue;
    if (was.state === SAMUS_BOMB_EXPLODING || now.state === SAMUS_BOMB_EXPLODING) break;
    if (was.state !== SAMUS_BOMB_FALLING) continue;
    const fell = was.velocityY < 0 && -was.velocityY >= SAMUS_BOMB_FALL_MAX ? was.velocityY : Math.fround(was.velocityY - SAMUS_BOMB_FALL);
    const bounce = now.state === 0 || (now.state === SAMUS_BOMB_FALLING && (Math.abs(now.velocityY - fell) > SAMUS_BOMB_STEP_TOLERANCE || Math.abs(now.velocityX - was.velocityX) > SAMUS_BOMB_STEP_TOLERANCE));
    if (!bounce) continue;
    const then = staleMoves.factor(frames, b, playerIndices, characterByIndex, owner, SAMUS_BOMB_MOVE);
    if (then == null) return null;
    touch = Math.fround(Math.trunc(Math.fround(touch * SAMUS_BOMB_BOUNCE)) * then);
    bounced = true;
  }
  return bounced ? touch : null;
}

// A Link's or Young Link's boomerang, by its state. It has four states, and its state table gives states 1-3
// descriptions 0-2 (it_803F6920, it/kinds/itlinkboomerang.c at 79b13a3); read off the disc
// (scripts/read-item-scripts.mjs, article 1 of PlLk.dat and PlCl.dat), Link's carry hitboxes of 8, 6 and 3 and Young
// Link's of 11, 7 and 2. Flying out (state 1) it is a thrown item, so its damage is the hitbox's, staled, plus 3 x its
// speed less 0.4 (it_8026B1D4; the two constants off the disc, src/data/turnip-faces.json), its speed one deceleration
// step on from the frame before -- 0.047 a frame, its special attribute +0xC on the disc for both. Turning (state 2) it
// deals the hitbox's alone. Measured over every scoreable replay (scripts/probe-boomerang.mjs, 16 Oct 2026): of 10
// boomerangs of the record's attacker turning back off their victim (2 -> 3), 9 deal state 2's figure at the owner's
// stale factor, the tenth a stale table a step off (5.70, 6 at 0.95); and the 3 that hit flying out (1 -> 3) come out
// at the thrown formula to float precision (16.759, 19.018, and 16.439 with the hitbox at 0.96). State 3, flying
// home, is not measured and left out.
//
// Measured over the whole collection (SDS_EXPERIMENTS=boomerang-exact, 16 Oct 2026, .cache/full-bx against the
// default at 34b023e), every answer compared: labelled 197,473 / 22, 30 open -> 197,474 / 21, 30 open -- a Young
// Link's boomerang that exact damage had given to a Pikachu whose Thunder Jolt is 7 too (20260708T171814 f7141),
// left now to the boomerang's own signature; 600-1700 171,079 / 37 -> 171,082 / 36 and 3000-5356 352,089 ->
// 352,100, thirteen open hits answered and an error fixed, a boomerang through a held fighter that the pairing
// had given the holder (20230311T235156 f3944). Two broken hits, which nothing scores, moved the same way, from the
// holder to the owner of a boomerang whose figure fits exactly (20220602T181008 f1825, 20230311T234646 f12323).
// 135 right answers moved here, each to the same player; nothing scored turned wrong or open.
// SDS_NO_BOOMERANG_EXACT=1 turns it off.
const BOOMERANG_DAMAGE = { 60: [null, 8, 6], 61: [null, 11, 7] }; // Link's, Young Link's: by state
// And flying home, state 3: the third description of each article, 3 for Link's and 2
// for Young Link's (scripts/read-item-scripts.mjs, the section above). Measured over the scoreable replays
// (.cache/debug/boomerang-home.mjs, a scratch probe, 22 Oct 2026): a hit the record gives a Link with his boomerang
// flying home within 15 units is 3.00 twice and 2.73 (3 at 0.91) once, and 4.45 once, not read; no Young Link's. Measured over
// the whole collection (SDS_EXPERIMENTS=boomerang-home, .cache/full-bhm against .cache/full-fin4, 22 Oct 2026), every
// answer compared, with the projectile rule's cap below: two errors fixed (20230102T164525 f6165, f6178) and eight open
// hits answered, every one the record's, exact damage fitting a boomerang flying home; 84 right answers moved, the same
// player each; nothing anywhere turned wrong or open. SDS_NO_BOOMERANG_HOME=1 turns it off.
const BOOMERANG_HOME_DAMAGE = { 60: 3, 61: 2 };
function boomerangFigure(typeId, state) {
  if (state === 3) return process.env.SDS_NO_BOOMERANG_HOME !== "1" ? (BOOMERANG_HOME_DAMAGE[typeId] ?? null) : null;
  return BOOMERANG_DAMAGE[typeId]?.[state] ?? null;
}
const BOOMERANG_DECELERATION = 0.047;
function boomerangOn() {
  return process.env.SDS_NO_BOOMERANG_EXACT !== "1";
}
/** What a boomerang of this state deals at a stale factor, or null where its state gives no figure. */
function boomerangDamage(item, factor) {
  const base = boomerangFigure(item.typeId, item.state);
  if (base == null) return null;
  const hitbox = Math.fround(base * factor);
  if (item.state !== 1) return hitbox;
  const speed = Math.max(0, Math.hypot(item.velocityX ?? 0, item.velocityY ?? 0) - BOOMERANG_DECELERATION);
  return Math.max(1, Math.fround(Math.fround(hitbox + Math.fround(speed * Math.fround(turnipFaces.thrownSpeedMul))) + Math.fround(turnipFaces.thrownAdd)));
}

// Pikachu's Thunder Jolt by its kind and state. Read off the disc: his grounded neutral
// special fires item kind 89 and his aerial one kind 90 (ftPikachuAttributes +14 and +18, scripts/read-fighter-
// attributes.mjs), the kinds his articles 1 and 2 are registered as (ftpikachu.c at 79b13a3); article 1 plays two
// descriptions, a 10 and a 6 (scripts/read-item-scripts.mjs), one for each state of the two-state jolt that falls to the
// floor and runs along it (itpikachutjoltground.c's it_803F7190), and as it meets the floor it makes a kind-90
// companion (it_802B4224 with its kind + 1), article 2, which carries two 7s. The replays: over the scoreable ones, a
// hit the record gives the Pikachu with one of his jolts within 12 units is 10 (staled to 9.10-9.40) beside a kind 89
// in state 0 on all 14, and 7 (6.09-6.37) beside one in state 1 on all 12 -- the companion's 7, not the 6
// (.cache/debug/jolt-hits.mjs, a scratch probe). SSBWiki's 7 and 10 for both kinds had let a jolt running along the
// floor fit 9.00 at 0.90: 20260715T161309 f14, a Fox hit by a Jigglypuff's neutral aerial for 9.00 beside such a
// jolt, which vanished, and the item rule gave the hit to the Pikachu. Measured over the whole collection
// (SDS_EXPERIMENTS=jolt-by-state, .cache/full-jbs against .cache/full-hfz, 22 Oct 2026), every answer compared: f14
// right, to the Jigglypuff by move timing, and two right answers moved from exact damage to the contested signature, the
// same player each; nothing else changed anywhere. SDS_NO_JOLT_BY_STATE=1 turns it off.
const PIKACHU_JOLT = 89;
const PIKACHU_JOLT_COMPANION = 90;
const PIKACHU_COMPANION_DAMAGE = 7; // PlPk.dat article 2, description 0: two hitboxes of 7
function pikachuJoltDamage(item) {
  if (process.env.SDS_NO_JOLT_BY_STATE === "1" || !item) return null;
  if (item.typeId === PIKACHU_JOLT) return item.state === 0 ? [10] : [7];
  if (item.typeId === PIKACHU_JOLT_COMPANION) return [7];
  return null;
}
// Link's and Young Link's bombs by state. Thrown, a bomb enters state 2, dropped state 3 (the bombs' logic table,
// it/it_3F2F.c at 79b13a3, it_8029E5D0 and it_8029EC34), and both play description 1 (it_803F6888, itlinkbomb.c), its
// contact hitbox -- 1 for Link's (PlLk.dat article 0), 2 for Young Link's (PlCl.dat), scripts/read-item-scripts.mjs. The
// thrower hands the item its throw's scale (Item_8026AD20, it/item.c, xC44, which entering a state with ITEM_DROP_UPDATE
// makes the damage multiplier xC40 that a script's hitbox is made with, it_802790C0), and it_8026B1D4 (it/it_26B1.c), as
// the hit lands, adds 3 times the item's speed less 0.4 while its flags.x14 holds -- which every state change clears
// (Item_80268E5C) -- at least 1, unstaled (a thrown item's move id is 1, turnip-faces.json's note). Counted
// (.cache/debug/bomb-speed-reading.mjs, every replay with a Link or Young Link in both scored sets, 24 Oct 2026, the
// attack-instance record where the replay carries it, else lastHitBy, the owner's hits beside a bomb of theirs in state 2
// or 3 within 25 units): the contact plus 3 times the speed less 0.4, the speed the velocity the frame before with one
// fall step on (ItemAttr +0x10, Link's 0.048, Young Link's 0.049; uncapped, as three hits falling at the top showed) or
// as recorded, is exact on 341 of them -- 153 of Link's, 188 of Young Link's -- at a throw's scale of 1 (no other scale
// was tried), and the bare contact on 276, the speed's term gone with a state re-entered (inferred). The rest are the
// owner's other hits beside their bomb. A Link's explosion makes its 4 on its own frame 0, so on the frame a bomb goes off its 4 can
// land too. 20261014T151621 f929: a Young Link's thrown bomb took a Falco for 5.41, 2 + 3 x 1.28 - 0.4, left open with no
// figure for a bomb not exploding. Measured (SDS_EXPERIMENTS=bomb-figure, .cache/full-bf against .cache/full-ftfsd, both
// scored sets, every answer compared): over D:/Slippi/2026-10, 26 of its 40 open labelled hits answered and a broken hit
// fixed (20261014T152647 f4892, a Young Link's bomb on a held fighter, 2.87, that the pairing gave the holder), and 183
// right answers moved to exact damage; over D:/Slippi/doubles three open hits answered over the older replays and 371
// right answers moved to exact damage -- 20 of them over the scoreable replays -- the same player every one, and two broken
// hits went from the pairing to a bomb's owner, a held fighter taking its contact halved (20220529T223442 f2586, the
// Link's lastAttackLanded turning to 1, a thrown item's move; 20230102T172823 f6850); nothing anywhere turned wrong or open.
// SDS_NO_BOMB_FIGURE=1 turns it off.
const LINK_BOMB = 58;
const BOMB_CONTACT = { [LINK_BOMB]: 1, [YOUNG_LINK_BOMB]: 2 };
const BOMB_FALL = { [LINK_BOMB]: 0.048, [YOUNG_LINK_BOMB]: 0.049 };
const BOMB_THROWN = 2;
const BOMB_DROPPED = 3;
function bombFigure(characterName, typeId) {
  return process.env.SDS_NO_BOMB_FIGURE !== "1" && ((characterName === "Link" && typeId === LINK_BOMB) || (characterName === "Young Link" && typeId === YOUNG_LINK_BOMB));
}
// A thrown or dropped bomb lands unstaled; its callers add 1 to the factors they read it at.
// And a bomb held (state 0) and thrown on the frame it lands, at its thrower's speed (throwSpeedOf), thrown too.
const BOMB_HELD = 0;
function ownBombOnHeld(frames, frameNumber, victimIndex) {
  const now = frames[frameNumber]?.players[victimIndex]?.post;
  const before = frames[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || !(hitDamage(now, before) > 0)) return false;
  const held = (s) => inRange(s, HELD_RANGE) || THROWN_STATES.includes(s);
  if (!held(before.actionStateId) && !held(now.actionStateId)) return false;
  // A bomb's hit freezes its victim, where a throw's release, landing on a held fighter as often, freezes nobody.
  if (!freshHitlag(now, before)) return false;
  const damage = hitDamage(now, before);
  return (frames[frameNumber - 1].items ?? []).some((item) => {
    if (BOMB_CONTACT[item.typeId] == null || item.owner !== victimIndex || item.state !== BOMB_EXPLODING) return false;
    // The explosion's hitbox is out on its own frames only: a Link's made on its frame 0 and cleared on 6, a Young Link's
    // three passes on 2, 5 and 8 (PlLk.dat, PlCl.dat article 0, description 2; scripts/read-item-scripts.mjs), its timer
    // starting at 80. 20220718T184513 f5531: a Link released from a Fox's up throw, 2.00 -- the release -- beside his own
    // bomb 21 frames into its explosion, its 4 halved being 2 as well, and unfrozen.
    if (80 - item.expirationTimer > (item.typeId === LINK_BOMB ? 5 : 8)) return false;
    if (Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY) > 20) return false;
    const figure = item.typeId === LINK_BOMB ? PROJECTILE_DAMAGES.Link[LINK_BOMB][0] : 2;
    return Math.abs(Math.fround(figure * HELD_DAMAGE_SCALE) - damage) <= EXACT_DAMAGE_TOLERANCE;
  });
}
function bombUnstaled(item, throwSpeed = null) {
  return process.env.SDS_NO_BOMB_FIGURE !== "1" && !!item && BOMB_CONTACT[item.typeId] != null && (item.state === BOMB_THROWN || item.state === BOMB_DROPPED || (item.state === BOMB_HELD && throwSpeed != null));
}
// A bomb's explosion is a hitbox on its own frames only: a Link's made on its frame 0 and cleared on 6, a Young Link's
// three passes on 2, 5 and 8 (PlLk.dat, PlCl.dat article 0, description 2; scripts/read-item-scripts.mjs), the
// explosion's timer starting at 80 -- as Samus's bomb's is (samusBombExplosionOut) -- though it stays in the item list for
// all 80. 20261014T153037 f5029: a Falco's back throw let a Sheik go, 2.00, the record naming the Falco, and projectile
// proximity gave it to a Young Link's bomb 17 units off, 26 frames into its explosion. Measured
// (SDS_EXPERIMENTS=bomb-explosion-out, .cache/full-beo against .cache/full-obic2d, both scored sets, every answer
// compared): f5029 fixed, and a right answer moved from projectile proximity to the freeze rule, the same player; no
// other answer changed anywhere. SDS_NO_BOMB_EXPLOSION_OUT=1 turns it off.
const BOMB_EXPLOSION_TIMER = 80;
function bombExplosionSpent(item) {
  if (process.env.SDS_NO_BOMB_EXPLOSION_OUT === "1" || BOMB_CONTACT[item?.typeId] == null || item.state !== BOMB_EXPLODING) return false;
  return BOMB_EXPLOSION_TIMER - item.expirationTimer > (item.typeId === LINK_BOMB ? 5 : 8);
}
function bombDamages(item, throwSpeed = null) {
  const contact = BOMB_CONTACT[item.typeId];
  if (bombExplosionSpent(item)) return [];
  if (item.state === BOMB_HELD && throwSpeed != null) return [Math.max(1, Math.fround(Math.fround(contact + Math.fround(throwSpeed * Math.fround(turnipFaces.thrownSpeedMul))) + Math.fround(turnipFaces.thrownAdd)))];
  if (item.state === BOMB_EXPLODING) return item.typeId === LINK_BOMB ? PROJECTILE_DAMAGES.Link[LINK_BOMB] : [2];
  if (item.state !== BOMB_THROWN && item.state !== BOMB_DROPPED) return [];
  const thrown = (speed) => Math.max(1, Math.fround(Math.fround(contact + Math.fround(Math.fround(speed) * Math.fround(turnipFaces.thrownSpeedMul))) + Math.fround(turnipFaces.thrownAdd)));
  const fell = Math.hypot(item.velocityX, Math.fround(item.velocityY - BOMB_FALL[item.typeId]));
  const out = [contact, thrown(fell), thrown(Math.hypot(item.velocityX, item.velocityY))];
  if (item.typeId === LINK_BOMB) out.push(...PROJECTILE_DAMAGES.Link[LINK_BOMB]);
  return [...new Set(out)];
}
/** Whether a bomb has been in its holder's hand since it became theirs: picked up or caught, not turned in flight. */
function bombHeldSince(frames, frameNumber, spawnId, hand) {
  for (let t = hand.frame; t < frameNumber; t++) {
    const it = frames[t]?.items?.find((x) => x.spawnId === spawnId);
    if (it && it.owner === hand.owner && it.state === BOMB_HELD) return true;
  }
  return false;
}
// Ness's PK Fire, read by the frame it is on: the bolt (66) and the pillar it makes where it lands (67), whose figures in
// PROJECTILE_DAMAGES ([2, 3], from SSBWiki) were read at any age (OUTSTANDING.md 2d, "A PK Fire pillar's figure, by its
// own clock"). 20220629T232706 f398: a Marth took 3.00, freezing 4, a Sheik's needle's -- his launch, (1.15942, 0), its
// angle-0 box at d = 3 -- and exact damage gave it to the Ness whose pillar stood beside him, 38 steps old and long past
// its 3. Off the disc (scripts/read-item-scripts.mjs "<iso>" PlNs.dat 0:1 1:1, one description each by their state
// tables, it_803F6B28 and it_803F6B60; and the script's words one by one by the investigation's scratch reader
// .cache/debug/pkf-age-script.mjs, 29 Oct 2026): article 0, description 0, the bolt, one hitbox of 2 (size 2.15, angle
// 80, growth 50, base 40, fire); article 1, description 0, the pillar, hitbox 0 of 3 (size 2.73, angle 90, growth 50,
// base 10, fire), a wait of 9 (`04000009`), a loop opened, hitboxes 0 and 1 of 2 (angle 93, base 24), a wait of 2, then
// command 16 sub-op 0 and `04000006` `10000000` `00000000`. What the game does with them, read at doldecomp master
// 598987c:
// - The pillar is made at process 14 by its bolt's landing -- it_2725_Logic23_DmgDealt or _Clanked (it/kinds/
//   itnesspkfire.c), run from Item_8026A294, at the bolt's position + 3 in y -- after process 13's collisions have pushed
//   the bolt's hit into its owner's queue (Fighter_procAttackColl; ftColl_80078998). That order across objects is
//   inferred from each proc's s_link, the scheduler not read, and whether process 14's own pushes
//   (Fighter_procCollResolve, ftColl_8007BE3C) run before the bolt's Item_8026A294 is not read. The pillar copies the
//   bolt's attack id and instance (it_8027B0C4, it/it_279C.c). Its hitboxes are staled as the script makes them
//   (it_802790C0, it_80272460), and one made after process 11 is only placed on its first frame (it_8027129C): so a
//   pillar lands nothing on the frame it is made, and its 3 is staled with that frame's process-13 pushes in the queue.
// - Item_80268E5C runs the script's first step at once (it_802799E4, it/itanimlist.c), which takes the frame speed, 1.0
//   (it/item.c), off the timer before frame 0's commands run, and Command_01 adds the wait: the timer stands at 8 after
//   the pillar is made, so the 2s the disc reader prints at script frame 9 are made on its 8th step after that frame,
//   at process 1, before that frame's collisions.
// - Command 16 sub-op 0 is three words (it_8027978C), so the wait of 6 and the loop's close are taken as its arguments:
//   the loop never closes, and the 2s are made once and kept, staled as the queue stood then.
// - The script and the pillar's life timer (itNesspkfirepillar_UnkMotion0_Anim, 1 a step) run only while it is not
//   frozen (Item_80269528's flags.x9). Hit, it freezes, and Logic24_DmgReceived takes 3 times xC9C -- the damage it has
//   taken in all, which OnTakeDamageThink adds each hit to -- off the timer, at least 1 left. It also stood still for 4
//   frames from a Marth's Counter catching its hit, measured in scratch (three such stands in two of six games probed,
//   the review's .cache/debug/pkc-rev-stands.txt); the decomp's other freezes -- on dealing damage, clanking or hitting a
//   shield (Item_8026A294's xCA8 under flags.xC, ItemAttr x1_5, and xCC0) -- were not read; and a hit it lands on a
//   fighter, a Counter's catch aside, does not freeze it, going by its timers in those six games -- every stand there
//   follows a hit it took (62) or a Counter's catch (12) -- stands not counted by cause over the 148 pillars below. So its
//   clock is the count of its frames on which the replay's expirationTimer fell -- but not a fall of a whole multiple of
//   3 straight after a stand or a hit, a hit taken while frozen, its step not run. A clamp to 1 straight after a stand
//   is counted only where its fall is no multiple of 3: 20220630T004358 pillar #22 f4322 (6 -> 1) is, pillar #1 f194
//   (10 -> 1) is not; both are long past clock 8, and whether the step ran is not read on either (pkf-critic-timer.txt).
//   No fall of a multiple of 3 straight after a fall above 1 was seen: of the nine over the 148 pillars below, six
//   follow a stand (pkf-critic-timer.txt) and three a fall of 1 (the review's .cache/debug/pkc-rev-rehit.txt). So the
//   exemption after a hit, added on the review's reading after the arm below was measured with the exemption after a
//   stand alone, changes no count over these pillars; .cache/full-pkcd measures the clock as built.
// - A bolt that lands is gone (DmgDealt, Clanked, HitShield and Absorbed all return true), but its landing runs only
//   where xC34 = (int) the scaled damage (ftColl_80077C60, ft/ftcoll.c), or xC4C, is set (Item_8026A294). A hit that
//   truncates to 0 leaves the bolt flying and makes no pillar: a 2 truncates only on a held fighter (unheld, even at the
//   stale floor 0.55, it is 1.1), held and halved at any factor under 1 -- the DamageIce scale (ftCommonData x714) and
//   the victim's x182C not read. So does a tip hit, whose
//   branch (coll_distance under ftCommonData x7A8) never writes xC34; it lands 1, and is not fitted here.
// So by its clock at the hit (pillarFigure): 0, the bolt that made it landing on this frame, its 2 at the pillar's spawn
// factors; 1 to 7, the 3 at the factor after the first frame's pushes, or now; 8 or more, the 2 at the factor of the frame
// the clock reached 8, or now. And a bolt still flying where it hit is fitted only at a 2 under 1 (boltUnderOne, in exact
// damage). Measured over the 148 pillars of the 89 Ness games of D:/Slippi/doubles, isolated hits, the truth the record's
// attacker where the replay carries one, else lastHitBy, in pkf-age-census.txt, and lastHitBy alone in
// pkf-critic-census.txt (the investigation's scratch, whose censuses count every fall of the timer, one past this clock
// after each 3k fall straight after a stand; D:/Slippi/2026-10 has no Ness): every isolated hit at clock 1-7, 89, is 3
// times the factor
// after the first frame, none needing the factor before it (.cache/debug/pkf-age-census.txt: 85 fit only the factor
// after it or now, 4 all three); the three at clock 7 are 3s, the 58 at clock 8 are 2s, and the six at clock 0 are 2
// times a factor (pkf-critic-census.txt); the timers make 13,814 falls of 1 and 296 stands, and of the 47 falls above 1,
// 35 are 1 + 3k, 5 are 3k straight after a stand and 7 end at 1 (pkf-critic-timer.txt); and 136 of 136 bolts gone
// before their time beside a new pillar of their owner's show it at the bolt's position a frame's velocity on, + 3 in y
// (pkf-critic-bolt-end.txt). The switch at 8 was measured before it was read: eb894c8's census over 636 credited pillar
// hits gave 3 at ages 1-7 and 2 from 8, its age the frames since the pillar first shows
// (.cache/debug/wf-ndl-f398-pillar-census.txt). Counting every fall of the timer in place of this clock changed no
// answer (.cache/debug/pkf-critic-walk-PBuX.txt the same as -PBu.txt). 20220614T214339 f4451, unscored (lastHitBy 6):
// a Fox held by a Sheik took 0.91, fround(2 x 0.91) halved, freezing 3, the Ness's bolt 7.8 units off on the frame before (5.9 on f4451) and flying on -- listed to f4454 and gone
// on f4455 with 2 left on its timer, no pillar made and nobody hurt, what removed it not read -- his currentComboCount
// rising 0 to 1, the Sheik's lastAttackLanded standing at 0 until her pummel landed at f4458: the Ness's by hand,
// corroborated, not proven, for with that push in his queue his dash attack at f4611 (5 x 1.00) and PK Thunder at f5539
// (8 x 0.98) fit exactly. Counted in scratch before it was built (.cache/debug/pkf-critic-ra.mjs, built from eb894c8 by
// pkf-critic-make-ra.cjs, re-asking every row of .cache/answers-ndvd and answers-older-ndvd in the 89 Ness games, 15,846
// hits, blinded as each harness blinds), then measured (SDS_EXPERIMENTS=pkfire-pillar-clock,pkfire-bolt-under-one:
// .cache/full-pkc, full-new-pkc and precision-*-pkc.txt against their ndvd arms, both scored sets and the older replays,
// every answer compared, each changed answer re-run under each switch alone, .cache/debug/attr-pkc/join.txt), the two
// giving the same 38 hits. The pillar's
// clock alone: f398 fixed, P2 by exact damage to P3 by the landed signature; five open hits answered, each the truth's
// (20220630T004713 f9254 and f9270, 20220630T005716 f10150, 20220701T212924 f7034 and f7050); and 29 right answers moved
// to exact damage, the same player each -- 12 from projectile proximity, 11 from the item rule (two of them the scoreable
// set's, 20250412T203440 f5760 and f5766), two each from move timing, the needle rule and the contested signature. The
// bolt under 1 alone: f4451 from the Sheik by pairing to the Ness by exact damage, and f4611 and f5539 moved to exact
// damage by its push, from move timing and the item rule, the same player. Nothing anywhere turned wrong or open, and the
// second set did not change. Made the default (.cache/full-pkcd, full-new-pkcd and precision-*-pkcd.txt, every answer
// the same as the pkc arms', the clock's exemption after a hit included). SDS_NO_PKFIRE_PILLAR_CLOCK=1 and
// SDS_NO_PKFIRE_BOLT_UNDER_ONE=1 turn them off.
// Not built. In the critic's scratch: a newborn pillar read as nothing in place of its bolt's 2, which moved 140 right
// answers beside the same six fixes (146 changed against the built reading's 35; pkf-critic-walk-PN.txt); and the bolt's
// 2 wherever it is gone on the frame, which on top of the newborn pillar's changed nothing (pkf-critic-walk-PB.txt the
// same as -PBu.txt). In the age investigator's (.cache/debug/pkf-age-cost-*.txt), not re-run: the factor of the frame
// the 2s were made alone, without the queue as it stands now (arm C), which turned 20220630T004358 f4301 open, a push the
// rebuilt queue makes late; the pillar's factor by the bolt's own attack id, as it_8027B0C4 copies it (arm D), six more
// moves than arm B, whose newborn pillar is read as nothing, and no fix (src/staleMoves.mjs's spawn record keys a pillar
// to the Ness's move on its first frame); and the bolt's 2 for any bolt still listed (arm E), which reads bolts the
// decomp says did not land. In the bolt investigator's (pkf-bolt-arm-bounce.log against -landed.log): a bolt bounced off
// a shield, which rests on itColl_BounceOffShield's return value, not read, and reached one hit, right before and after.
const PK_FIRE_BOLT_ITEM = 66;
const PK_FIRE_PILLAR_ITEM = 67;
const PK_FIRE_BOLT_FLYING = 0;
const PK_FIRE_BOLT_DAMAGE = 2;
const PILLAR_FIRST_DAMAGE = 3;
const PILLAR_LATER_DAMAGE = 2;
const PILLAR_LATER_CLOCK = 8;
function pillarClockOn() { return process.env.SDS_NO_PKFIRE_PILLAR_CLOCK !== "1"; }
function boltUnderOneOn() { return process.env.SDS_NO_PKFIRE_BOLT_UNDER_ONE !== "1"; }
/** A pillar's clock at frameNumber -- its steps since the frame it was made -- and the frame it reached 8 (madeLater). */
function pillarClock(frames, spawnFrame, frameNumber, spawnId) {
  const at = (t) => frames[t]?.items?.find((it) => it.spawnId === spawnId);
  let clock = 0;
  let madeLater = null;
  for (let t = spawnFrame + 1; t <= frameNumber; t++) {
    const now = at(t);
    const was = at(t - 1);
    if (!now || !was) break;
    let fell = now.expirationTimer == null || was.expirationTimer == null || now.expirationTimer < was.expirationTimer;
    // Frozen at t where the frame before was a stand or a hit, its freeze set at process 14 and still running at t's
    // process 1.
    const stood = t - 2 >= spawnFrame ? at(t - 2) : null;
    const frozen = stood && stood.expirationTimer != null && was.expirationTimer != null && (stood.expirationTimer === was.expirationTimer || stood.expirationTimer - was.expirationTimer > 1);
    if (fell && frozen) {
      const hits = (was.expirationTimer - now.expirationTimer) / 3;
      if (Math.abs(hits - Math.round(hits)) < 1e-6) fell = false;
    }
    if (fell && ++clock === PILLAR_LATER_CLOCK) madeLater = t;
  }
  return { clock, madeLater };
}
/**
 * A Ness's pillar's figures and factors at frameNumber, by its clock (pillarClock), or null where the reading is off or
 * the item is no pillar: its bolt's 2 at the spawn's factors on the frame it is made, its 3 for its first 7 steps, its 2s
 * from its 8th, each staled as the queue stood when it was made or as it stands now.
 */
function pillarFigure(frames, frameNumber, item, spawn, factors, playerIndices, characterByIndex, owner) {
  if (!pillarClockOn() || item?.typeId !== PK_FIRE_PILLAR_ITEM || !spawn || infoFor(characterByIndex?.get(owner))?.name !== "Ness") return null;
  const { clock, madeLater } = pillarClock(frames, spawn.frame, frameNumber, item.spawnId);
  if (clock === 0) return { figures: [PK_FIRE_BOLT_DAMAGE], factors };
  const later = clock >= PILLAR_LATER_CLOCK;
  return {
    figures: [later ? PILLAR_LATER_DAMAGE : PILLAR_FIRST_DAMAGE],
    factors: [
      staleMoves.factorAt(frames, later ? madeLater : spawn.frame + 1, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
    ].filter((f) => f !== null),
  };
}
function projectileDamages(characterName, typeId, spawnMoveId, item = null, throwSpeed = null) {
  if (item && bombFigure(characterName, typeId)) return bombDamages(item, throwSpeed);
  const samus = characterName === "Samus" ? samusProjectileDamage(item) : null;
  if (samus) return samus;
  const jolt = characterName === "Pikachu" ? pikachuJoltDamage(item) : null;
  if (jolt) return jolt;
  // The Ice Climbers' block deals the 5 it was made with, or 3 and its speed's whole number.
  if (process.env.SDS_NO_ICE_SHOT !== "1" && characterName === "Ice Climbers" && typeId === ICE_SHOT_ITEM) return [...new Set([ICE_SHOT_MADE, ICE_SHOT_BASE + Math.trunc(Math.abs(item?.velocityX ?? 0))])];
  // Mewtwo's Shadow Ball deals its state's figure launched, and none held ([]).
  // And, under shadow-ball-throw, the forward throw's ball its 1 (shadowBallThrow).
  if (process.env.SDS_NO_SHADOW_BALL !== "1" && characterName === "Mewtwo" && typeId === SHADOW_BALL_ITEM)
    return item?.state >= 1 && item.state <= 8 ? [SHADOW_BALL_DAMAGE[item.state - 1]] : shadowBallThrow() && item?.state === SHADOW_BALL_THROW_STATE ? [SHADOW_BALL_THROW_DAMAGE] : [];
  // Young Link's bomb deals its 2 exploding, and no figure otherwise ([], which every caller reads as no fit).
  if (process.env.SDS_NO_YLINK_BOMB !== "1" && characterName === "Young Link" && typeId === YOUNG_LINK_BOMB) return item?.state === BOMB_EXPLODING ? PROJECTILE_DAMAGES["Young Link"][YOUNG_LINK_BOMB] : [];
  const entry = PROJECTILE_DAMAGES[characterName]?.[typeId];
  if (entry === "laser") return THROW_MOVE_IDS.includes(spawnMoveId) ? [2] : [3];
  return entry ?? null;
}

// A throw's release, staled as the throw wrote it. Measured before it was built
// (scripts/probe-release-trade.mjs, every scoreable replay): of 100 hits on a fighter thrown
// the frame before, frozen on the release frame -- their body landing on a bystander -- with
// no more than the release, the record names the thrower on 99; on 92 of those the damage is
// exactly the release at the thrower's staling, and on the six the chain answered wrong or
// left open it is so only before the throw's own push (1.00 against 0.91).
//
// Then over the whole collection (.cache/full-tws against .cache/full-ts): labelled 197,372
// / 47, 130 open -> 197,381 / 45, 123 open, broken and flinchless unchanged -- the six, a
// Marth whose thrower shared a state with a Donkey Kong lifting somebody, a Falcon whose body
// landed on a held Marth (the freeze rule had named the Marth's holder, frozen with him), and
// a Falco who took a Peach back throw's 9.00 exactly -- and no other answer changed. Replays
// 1-600, scored against lastHitBy: 92,214 / 25, 76 open -> 92,217 / 24, 74 open; of the
// 5,944 hits on a thrown fighter there, three answers changed, all to the thrower, each
// checked on its frames. SDS_NO_THROW_WRITE_STALE=1 turns it off.
function throwWriteStale() {
  return process.env.SDS_NO_THROW_WRITE_STALE !== "1";
}

// `admits`, where given, is asked the whole damage each fitting combination lands -- the int the game keeps of it,
// truncated or 1 (ftColl_80076ED8), a charged smash's the lower reading of the frame's -- and a combination it turns
// down does not fit (two freezes short of one hit, in resolveViaExactDamage; SDS_NO_TWO_FREEZES_SHORT=1 turns it off).
function damageFitsExactly(damage, damages, factors, scale, smash, admits) {
  return factors.some((f) =>
    damages.some((dmg) => {
      const expected = Math.fround(dmg * f) * scale;
      if (Math.abs(expected - damage) <= EXACT_DAMAGE_TOLERANCE) return !admits || admits(Math.trunc(expected) || 1);
      return smash && damage >= expected - EXACT_DAMAGE_TOLERANCE && damage <= expected * SMASH_CHARGE_BOUND + EXACT_DAMAGE_TOLERANCE && (!admits || admits(lowerWhole(damage)));
    }),
  );
}

// Is this candidate holding *this* victim, or somebody else?
//
// The halving exemption belongs to the holder alone -- ftcoll.c halves a hit on
// a grabbed or thrown player for everyone except whoever has hold of them -- and
// asking only "is this player in a grab state" gives the exemption away to
// anybody who happens to be holding anyone. Two of the three broken hits still
// wrong over the whole collection were that, and they were the same hit twice: a
// Sheik forward-throwing one player while her release hitbox catches another who
// is mid-throw in somebody else's hands. Her 6 arrives as exactly 3.00 on the
// bystander, which resolveViaExactDamage would fit at a stroke -- but she is in
// ThrowForward herself, so the halved scale was never offered and the grab
// pairing took the hit instead.
//
// A player mid-throw is provably busy elsewhere when the matching THROWN_* state
// belongs to another player: the same reading disambiguateByGrabOccupancy
// already uses to decide who is holding whom. Deliberately limited to that --
// for a candidate in a hold state rather than a throw, who is holding whom
// cannot be read off the states alone, so the old answer stands.
//
// Netted over every scoreable replay (1,203 games), hit by hit rather than from
// the totals: broken 7,168/3 -> 7,170/1, with labelled 197,047/96 and flinchless
// 3,455/5 not merely equal but the same hits -- two fixed, none broken, and none
// answered differently. scripts/diff-error-lists.mjs does that netting; a probe
// over an existing error list cannot, because such a list only contains hits
// that were already wrong, so it finds what a change repairs and is blind to
// what it costs. That is the mistake recorded at victimInSomebodysHands, and it
// is why this was measured this way rather than on the two hits it was aimed at.
//
// The one broken hit still wrong in the whole collection after this is
// Game_20260804T185838 f6193, where the attack-instance record itself names the
// wrong player -- confirmed on video -- so nothing here can agree with it.
function holdsThisVictim(frame, otherIdx, victimIndex, playerIndices, ...states) {
  const throwState = states.find((state) => THROW_STATES.includes(state));
  if (throwState === undefined) return true;
  const thrownState = THROWN_STATES[THROW_STATES.indexOf(throwState)];
  if (frame.players[victimIndex]?.post?.actionStateId === thrownState) return true;
  return !playerIndices.some((i) => i !== victimIndex && i !== otherIdx && frame.players[i]?.post?.actionStateId === thrownState);
}

function hitboxDamages(characterName, state) {
  if (state === PUMMEL_STATE) {
    const range = getPummelDamageRange(characterName);
    return range ? [...new Set([range.min, range.max])] : [];
  }
  const damages = new Set(getMoveHitboxDamages(characterName, state) ?? []);
  // Moves the vendored data has no hitboxes for — the floor and edge attacks,
  // whose damage comes from SSBWiki or libmelee (getMoveDamageRange): a Marth's
  // edge attack for 8 was left open because nothing here could speak for it.
  if (damages.size === 0) {
    const range = getMoveDamageRange(characterName, state);
    if (range) {
      damages.add(range.min);
      damages.add(range.max);
    }
  }
  // Asked of every state, not just the four ordinary throws: a command grab's
  // release is a throw with no hitbox, and gating the question on THROW_STATES
  // meant never asking it about one. A state with nothing to release still
  // answers null.
  const release = getThrowReleaseDamage(characterName, state);
  if (release) damages.add(release);
  return [...damages];
}

/**
 * hitboxDamages, narrowed to the windows out on this frame of the move (damagesOutOn) -- and given the victim's side
 * (sideForBoxes), to those whose hitbox can hit it; where no window is out on the frame, the damages a hitbox that can
 * hit it deals somewhere in the move, and every damage no window carries (a release, a vendored figure).
 */
function hitboxDamagesOn(characterName, state, counter, side = null) {
  const damages = hitboxDamages(characterName, state);
  const on = damages.length ? damagesOutOn(characterName, state, counter, side) : null;
  if (!on) {
    if (!side) return damages;
    const windows = getMoveDamageWindows(characterName, state)?.windows ?? [];
    return damages.filter((d) => !windows.some((w) => w.damage === d) || windows.some((w) => w.damage === d && hitboxReaches(w, side)));
  }
  const release = getThrowReleaseDamage(characterName, state);
  return [...new Set(release ? [...on.out, release] : on.out)];
}

// A player on Donkey Kong's shoulders or thrown from them is held as much as
// a grabbed one — the decomp's common motion states name them ShoulderedWait,
// ShoulderedWalk and ShoulderedTurn (266-270) and ThrownFF, ThrownFB,
// ThrownFHi and ThrownFLw (271-274) — so a third party's hit on them is
// halved like one on a grabbed player, and the Donkey Kong carrying them is
// the holder. Measured on the 357 games this was built on (replays
// 1401-2100): both broken hits left open on a carried player went right —
// 5.16% on one on Donkey Kong's shoulders and 3.18% on one he had just
// thrown — with nothing else changed there or on replays 1-600.
const SHOULDERED_RANGE = [266, 270];
const CARGO_THROWN_RANGE = [271, 274];
const CARGO_RELEASE_RADIUS = 30;
function carried(state) {
  return inRange(state, SHOULDERED_RANGE) || inRange(state, CARGO_THROWN_RANGE);
}

// A Firefox's travel, landing on the frame its Fox or Falco is hit. The charge (353 on the ground, 354 in the
// air) runs its animation's 42 frames (getMoveDamageWindows' totalFrames, off the disc) and becomes the travel
// (355, 356) on the next: over replays 1700-2300, a Fox's air charge left on its frame 42 for the travel 2,305
// times and a Falco's 532, and every other exit from frame 42 but one was into a damage state, 36 and 5 -- the
// one a Falco KO'd (scripts/probe-firefox-transitions.mjs, 15 Oct 2026). Hit on that frame, the fighter is recorded in the
// damage state, the travel never seen -- but its hitbox, 14 for Fox and 16 for Falco from its frame 0
// (SpecialHi on the disc), can land that frame: 20260803T164917 f5647, a Fox's travel for 14 x 0.91 = 12.74
// on a Falco as a Jigglypuff's aerial hit the Fox. So for an attacker hurt on the hit frame, read off the
// frame before, a charge on its last frame offers the travel's damage too.
//
// Measured over the whole collection (SDS_EXPERIMENTS=firefox-travel, 15 Oct 2026, .cache/full-ft against the
// default at 4df8408), every answer compared: labelled 197,459 / 23, 43 open -> 197,460 / 23, 42 open, f5647
// answered; replays 1-600 92,250 -> 92,252, two open hits answered; 3000-5356 352,070 / 72 -> 352,073 / 71, three
// answered and an error left open (20220620T133843 f2720); 600-1700, broken and flinchless unchanged. 112 right
// answers moved to exact damage from the trade rule, each to the same player; nothing anywhere turned wrong or
// open. SDS_NO_FIREFOX_TRAVEL=1 turns it off.
const FIREFOX_CHARGE_TRAVEL = { 353: [355, 356], 354: [356] };
function firefoxTravelAfter(characterName, post) {
  if (process.env.SDS_NO_FIREFOX_TRAVEL === "1" || (characterName !== "Fox" && characterName !== "Falco")) return null;
  const travel = FIREFOX_CHARGE_TRAVEL[post.actionStateId];
  const charge = travel ? getMoveDamageWindows(characterName, post.actionStateId) : null;
  if (!charge || post.actionStateCounter < charge.totalFrames) return null;
  return travel.flatMap((state) => hitboxDamagesOn(characterName, state, 0));
}

// A Link's or Young Link's down aerial after it lands. ftlinkattackair.c at 79b13a3 (Matching), which both run
// (ftCo_AttackAir.c's decideFighter): the move's deal_dmg_cb, lwOnHit, clears every hitbox it has out
// (ftColl_8007AFF8), sets the fighter's y speed to ext_attr +0x4C and starts a countdown of +0x50; lwOnAnim counts it
// down by the animation's rate and, where it runs out short of +0x54, re-makes hitboxes 0-2 (lwDoAnimHitCapsule:
// ftColl_8007B064, their victims forgotten, and ftColl_8007ABD0 with +0x58, +0x5C and +0x60 as the damage, staled as
// it is written -- the table then, the landing's own push in it). Off the disc (scripts/read-fighter-attributes.mjs,
// PlLk.dat and PlCl.dat): 1.33 and 30 for both, and 6, 8, 8 for Link, 8, 9, 9 for Young Link. +0x54 is 0 on the disc,
// set at load to the move's animation length (ftLk_Init_OnLoad, ftCl_Init_OnLoad), 90 off PlLkAJ.dat's and
// PlClAJ.dat's action-72 figatree -- read in scratch by the residue investigation of 28 Oct 2026
// (.cache/debug/wf-f7007-ref-anim.mjs), not by a script here, and nothing below uses it. Re-made before the script's
// own clear on its frame 65 (subaction 72, scripts/dump-subaction.mjs), they go with it; re-made on 65 or after, they
// stay out until they land, which clears them again, or the move ends. On 65 itself the clear runs first:
// Fighter_procAnim (fighter.c at 79b13a3) runs the script (ftAnim_8006EBA4, ftanim.c: ftAnim_8006E9B4, then
// ftAction_80073240) before anim_cb -- read off the decomp, not seen, as no hit counted below was re-made on 65. A
// landing past +0x54 - +0x50, 60, puts the move back to 60 through Fighter_ChangeMotionState, which puts back the
// state's own callbacks (ftCo_AttackAir_Anim, ftmotionstates.c) and no deal_dmg_cb (fighter.c at 79b13a3), so nothing
// is re-made after it; and it runs the script on to 60 through ftAction_80073354, whose table (ftAction_803C07AC,
// ftaction.c at 79b13a3) skips hitbox creation (ftAction_800715EC), so the script's own are not made again either:
// nothing is out on 60-64, where the script's window is open. A landing on 60 itself is not put back (lwOnHit's test
// is >), and its countdown would run out on 90, past the move's last frame, 89 (getMoveDamageWindows' totalFrames), so
// +0x54's test needs none of its own here. The script's windows alone said 19 to 64 and nothing after it.
// 20220602T192603 f7007: a Link's down aerial landed on a Sheik on its frame 34 for 19.00, the Link frozen 9 and his
// y speed 1.33; on its frame 64, 30 on, the Donkey Kong beneath took 5.46, freezing 4 -- the re-made 6 at the dair's
// 0.91 -- as a Jigglypuff's neutral aerial hit the Link, and move timing gave it to her, the 19 out on the script being
// more than Link could deal at any factor (19 x STALE_DAMAGE_FLOOR is 10.45). So for a dair that has bounced in its
// state -- the first frame of a run at 1.33, frozen; a counter falling on any other frame starts a new dair, and ends
// the look back -- exact damage reads nothing until the countdown has run out, then the re-made figures, and nothing
// from 65 on where they were made before it; and that verdict, not the script's window, says whether the move is on a
// hit frame (resolveViaExactDamage). A re-made hitbox landing on the hit frame past 60 shows the move back at 60
// there, so its frame is read off the frame before, one frame on. Measured in scratch by the residue investigation
// of 28 Oct 2026 (.cache/debug/wf-f7007-ra.mjs and wf-f7007-cost-ra.mjs; every answered hit of the 117 games with a
// Link or Young Link re-asked in the answer files' order, each set blinded as its harness blinds it), not by the
// harness: f7007 wrong -> right, and 31 right answers moved from the freeze rule to exact damage, the same player each;
// nothing turned wrong or open. Over the 126 games with a Link or Young Link in both collections, 32 hits credited to
// one after a bounce in the same dair were of the re-made figures at a factor, each 30 or more animation frames after
// the bounce (15 at exactly 30), none was of the script's, and each landed on its move's frame 64 or before or showed
// the move put back to 60 (in scratch, truth the record or lastHitBy: wf-f7007-ref-census2.mjs, its output not kept,
// and wf-f7007-ref-census.txt, which leaves out f7007, its Link hurt on the hit's frame, for the other hits' frames).
// Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (.cache/full-rx28
// against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run under each alone
// (.cache/debug/attr-rx28/join.txt): f7007, over replays 3000-5356, fixed -- from the Jigglypuff by move timing to the
// Link by exact damage -- and 31 right answers moved from the freeze rule to exact damage, the same player each: 4
// over the main collection's scored replays, 10 over the second set, 17 over the older replays; nothing anywhere
// turned wrong or open. That arm ran before the review of 29 Oct 2026 put the verdict ahead of the window (the call
// below), a change that reaches only a re-made hitbox landing on 65 or later with no put-back shown, none of the 32
// above; the defaults with it (.cache/full-rxd against .cache/full-rx28, every answer compared) moved nothing it
// reaches. SDS_NO_DAIR_REARM=1 turns it off.
const DAIR_STATE = 69;
const DAIR_REARM_DAMAGE = { Link: [6, 8, 8], "Young Link": [8, 9, 9] };
const DAIR_BOUNCE_Y = Math.fround(1.33);
const DAIR_REARM_DELAY = 30;
const DAIR_SCRIPT_CLEAR = 65;
function dairRearm(frames, frameNumber, stateFrame, idx, characterName, counter) {
  if (!DAIR_REARM_DAMAGE[characterName] || frames[stateFrame]?.players[idx]?.post?.actionStateId !== DAIR_STATE) return null;
  const bounced = (post, was) => post.selfInducedSpeeds?.y === DAIR_BOUNCE_Y && was?.selfInducedSpeeds?.y !== DAIR_BOUNCE_Y;
  let bounce = null;
  for (let t = frameNumber - 1; ; t--) {
    const post = frames[t]?.players[idx]?.post;
    const was = frames[t - 1]?.players[idx]?.post;
    if (post?.actionStateId !== DAIR_STATE) break;
    if (bounced(post, was) && (post.hitlagRemaining ?? 0) > 0) {
      bounce = post.actionStateCounter;
      break;
    }
    if (was?.actionStateId !== DAIR_STATE || was.actionStateCounter > post.actionStateCounter) break;
  }
  if (bounce === null) return null;
  if (stateFrame === frameNumber) {
    const now = frames[frameNumber].players[idx].post;
    const was = frames[frameNumber - 1].players[idx].post;
    if (bounced(now, was)) counter = counterOneFrameOn(was);
  }
  if (counter - bounce < DAIR_REARM_DELAY) return [];
  if (bounce + DAIR_REARM_DELAY < DAIR_SCRIPT_CLEAR && counter >= DAIR_SCRIPT_CLEAR) return [];
  return DAIR_REARM_DAMAGE[characterName];
}

// The hitlag cap, ftCommonData x194: Fighter_procCollResolve (ft/fighter.c at 79b13a3) raises the freeze
// ftCommon_CalcHitlag gives to x1964 where that is longer, then clamps it to x194, so a freeze of 20 may be a longer
// one cut short, and one under 20 was not cut. 20.0 off PlCo.dat on the disc, read in scratch by the residue
// investigation of 28 Oct 2026 (.cache/debug/wf-f100-ref-x194.mjs, read-ftcommondata.mjs's lookup, its self-check
// reading x128 0.5 and x1A4 1.5; re-run 29 Oct 2026, the same), which scripts/read-ftcommondata.mjs does not print.
const HITLAG_CAP = 20;

function resolveViaExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex, { allowCharge = true, requireHitFrame = false } = {}) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0)) return null;
  const cargo = carried(before.actionStateId) || carried(now.actionStateId);
  const held = inRange(before.actionStateId, HELD_RANGE) || inRange(now.actionStateId, HELD_RANGE) || THROWN_STATES.includes(before.actionStateId) || cargo || commandCaptured(before.actionStateId) || commandCaptured(now.actionStateId);
  // The damages out on the frame that can hit the victim's side (hitbox-ground-air; null, every one, where it is off).
  const side = sideForBoxes(now, before);
  const fits = new Set();
  // What each fighter's own move and each shot was fitted with -- the group, the move, a swing (its state, the counter
  // its hitboxes were read at and the frame it was read off) or a shot, and where it stood with its reach -- read only
  // by a tie's narrowing (narrowExactTie, below); a fit made any other way, an item's, a flame's or a throw's release,
  // leaves nothing here.
  const fitsBy = new Map();
  const noteFit = (index, group, moveId, swing, at, reach) => {
    if (!fitsBy.has(index)) fitsBy.set(index, []);
    fitsBy.get(index).push({ group, moveId, swing, x: at.positionX, y: at.positionY, reach });
  };
  let twoFreezesShort = false;
  // Owners of an item beside the victim that could have dealt this damage but
  // has no single figure to fit (see PROJECTILE_RANGES below).
  const ranged = new Set();
  // Each fighter, and Nana: she attacks on her own and the game credits the slot for what she lands, and read off Popo
  // alone her move was never weighed here. 20230111T141516 f6392: a Falco took 12.00, freezing 7, from a Nana's back
  // aerial on its frame 7, Nana frozen afresh for 7 while Popo's was on frame 13 and unfrozen; read off Popo, a Sheik's
  // move fitted 12 and took it. Her damages are her own frame data's (FOLLOWER_NAME), her staling the slot's. Compared on
  // every hit of the 106 games with an Ice Climbers player (.cache/debug/ab-ics.mjs, 18,115 hits, 22 Oct 2026): f6392
  // fixed, 247 right answers moved here, the same player each, and 31 hits with no record answered as before; nothing
  // turned wrong or open. Measured (SDS_EXPERIMENTS=exact-nana, .cache/full-exn against .cache/full-fin10, 22 Oct 2026),
  // every answer compared: f6392 fixed, and 180 right answers moved here, the same player each, five of them over the
  // scoreable replays; nothing turned wrong or open. SDS_NO_EXACT_NANA=1 turns it off.
  const exactGroups = (i) => [[i, "players"], ...(process.env.SDS_NO_EXACT_NANA !== "1" && frames[frameNumber].followers?.[i] ? [[i, "followers"]] : [])];
  for (const [otherIdx, group] of playerIndices.flatMap(exactGroups)) {
    if (otherIdx === victimIndex) continue;
    const other = frames[frameNumber][group]?.[otherIdx]?.post;
    const was = frames[frameNumber - 1][group]?.[otherIdx]?.post;
    const info = group === "followers" ? { name: FOLLOWER_NAME } : infoFor(characterByIndex?.get(otherIdx));
    if (!other || !was || !info) continue;
    let stateFrame;
    let pummelKnockedLoose = false;
    // Hit as the travel began, a Firefox's fighter is recorded in the damage state, so the charge before it
    // is the move (firefoxTravelAfter).
    const intoTravel = inRange(other.actionStateId, DAMAGE_RANGE) && !!firefoxTravelAfter(info.name, was);
    if (connectedThisFrame(frames, frameNumber, otherIdx) === true) stateFrame = intoTravel ? frameNumber - 1 : frameNumber;
    else if (hitDamage(other, was) > 0 && isAttackState(was.actionStateId)) stateFrame = frameNumber - 1;
    // A pummel that landed as its pummeler was knocked loose. A hit on the held fighter that lets them go puts their
    // holder through ftCo_800DE2F0 into a damage state unhurt (knockedLooseHolder), and the game does that in the
    // resolution pass (ftCo_8008EC90, from Fighter_procCollResolve), after every fighter's collision pass
    // (Fighter_procAttackColl) has landed its hitboxes -- proc links 14 and 13 in ft/fighter.c at 79b13a3 -- so the
    // holder's own pummel can land on the same frame, the holder recorded in the damage state and frozen afresh for it.
    // The knock itself freezes nobody: ftCo_800DE2F0 writes no hitlag (ftCo_Throw.c at 79b13a3), and over the 762
    // frames of a holder knocked loose out of a pummel that .cache/knocked-loose.txt lists, all in D:/Slippi/doubles
    // (the list predates the second set), 707 of the 708 off the pummel's hit frame showed no fresh freeze, the one that
    // did inferred to be f6772's below (.cache/debug/wf-f8599-pummel-list.mjs, in scratch). Nor is a pummel held to the
    // fighter held: ftAction_8007121C (ft/ftaction.c at 79b13a3) stores hit_grabbed_victim_only, which ftColl_80078C70
    // alone checks, from byte 1 bit 4 of the word after the five-word hitbox command (create_hitbox_5.x1_b4, read
    // after five NEXT_CMDs) -- the next command's bit 12. The command's own bit 12, spawn_hitbox_0.only_hit_grabbed in
    // lb/types.h, is never read there; scripts/extract-hitboxes.mjs decodes it as onlyHitGrabbed, and
    // src/data/framedata-disc.json carries it on 25 of its 26 CatchAttack entries, all but Samus's. The word after each
    // CatchAttack hitbox is a timer with that bit clear, but for Peach's first two, each followed by a hitbox with it
    // set (read over the 29 Pl*.dat files on the disc with a CatchAttack by .cache/debug/wf-f8599-grabflag.mjs, in
    // scratch, 28 Oct 2026; re-run 29 Oct 2026, the same) -- which agrees with the pummels on bystanders
    // scripts/probe-pummel-bystanders.mjs measured (frozenMoveDamageRange).
    // 20221126T181942 f8599: P1, a Jigglypuff pummelling P0 on counter 9 to 10 (CatchAttack's hitbox on its frame 10,
    // PlPr.dat), was knocked loose by P2's Fox back aerial on P0, 15 at 0.93 halved, and her pummel took P3, a Fox 24.6
    // away, for 3 x 0.91 = 2.73, freezing him 3, launched at 1.308, the weight-set 30 pummel's launch on a Fox, and right --
    // ftColl_8007A06C (ft/ftcoll.c at 79b13a3) takes the direction from the two positions, and P1 stood to his left, P2
    // to his right; lastHitBy names P1. That he was inside the hitbox is not read: he moved 3.75 toward her that frame,
    // about 0.87 of it the back aerial's launch and the rest not identified. Read off the damage state, P1 was never
    // weighed here (connectedThisFrame is null in one), and the freeze rule gave the hit to P2, frozen for his own hit on
    // P0. So she is read from the frame before, as a hurt attacker is, and one frame on by counterOneFrameOn, a pummel's
    // hitbox staying out while its owner is frozen -- a reading that rests on one hit, 20230102T020242 f6772: a Fox's
    // pummel, landed on the Jigglypuff he held on f6770 for 3.00, still on its 4-4 window with his counter standing at 4
    // in that freeze, took a Falco for 3.00 as the Falco's down aerial on the Jigglypuff knocked the Fox loose;
    // lastHitBy names the Fox.
    // Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f8599-cost-ra.mjs and
    // wf-f8599-cost-walk.mjs, every replay of both sets whose pre-frames show a pummel going into a damage state, about
    // 1,560 opened, and every hit of the 40 games the condition holds in asked both ways, 7,247), not by the harness: it
    // fired on 46 hits and fitted 5, each the truth's -- f8599 wrong to right, f6772 open to right, and 20220423T224141
    // f10153, 20220608T222754 f7622 and 20230114T210108 f3436 moved here from signature-contested, the same player each,
    // all over the older replays; on the scored replays it fired 5 times and fitted none; nothing turned wrong or open.
    // Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (.cache/full-rx28
    // against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run under each alone
    // (.cache/debug/attr-rx28/join.txt): f8599 fixed, over replays 0-600, and f6772 answered, over replays 600-1700, the
    // pummeler each; f10153 and f7622 (replays 3000-5356) and f3436 (replays 600-1700) moved to exact damage from the
    // contested signature, the same player each -- the scratch walk's five, and no other answer moved for it; neither
    // scored set moved for it; nothing anywhere turned wrong or open. SDS_NO_KNOCKED_PUMMEL=1 turns it off.
    else if (process.env.SDS_NO_KNOCKED_PUMMEL !== "1" && was.actionStateId === PUMMEL_STATE && inRange(other.actionStateId, DAMAGE_RANGE) && !(hitDamage(other, was) > 0) && freshHitlag(other, was)) {
      stateFrame = frameNumber - 1;
      pummelKnockedLoose = true;
    }
    // Put to sleep by a Jigglypuff's Sing on the frame their own hit lands: DamageSong (297, ftCo_MS_DamageSong in
    // ft/kinds/ftCommon/forward.h at 79b13a3) is entered with no damage, so the test above never reads the swing.
    // 20221203T010535 f10896: a Marth's down smash landed 11.00 on a sleeping Pikachu and a singing Jigglypuff as the Sing
    // put him to sleep, and move timing gave the Pikachu's to the Jigglypuff. Measured (.cache/full-sff against
    // .cache/full-ptsd, every answer compared and each changed one put to its change): f10896 fixed, an open hit answered
    // over the older replays (20220601T175102 f7916, a fighter sung to sleep as their own swing landed), five right answers moved to exact
    // damage, the same player each; nothing turned wrong or open. SDS_NO_SUNG_ATTACKER=1 turns it off.
    else if (process.env.SDS_NO_SUNG_ATTACKER !== "1" && other.actionStateId === DAMAGE_SONG_STATE && was.actionStateId !== DAMAGE_SONG_STATE && isAttackState(was.actionStateId)) stateFrame = frameNumber - 1;
    // A swing that clanked is still a swing. Two attacks that collide put both
    // players in ReboundStop, which has no move behind it, so the sword that
    // caught a bystander on its way is invisible here and the damage goes to
    // whoever else fits — a Marth's forward smash that clanked lost 8.00 that
    // way, and another 4.00. The swing itself is the frame before.
    else if (REBOUND_STATES.includes(other.actionStateId) && !REBOUND_STATES.includes(was.actionStateId) && isAttackState(was.actionStateId)) stateFrame = frameNumber - 1;
    else continue;
    const at = stateFrame === frameNumber ? other : was;
    const state = at.actionStateId;
    const moveId = moveIdOf(info.name, state);
    if (moveId === null || moveId === 1) continue;
    // Where nothing else spoke for the hit, a freeze and the damage alone are
    // thin: a Marth mid-swing beside a Falco took a Fox's drill for 3.00 that
    // way. So there the move has to be on an active frame of its own, as move
    // timing asks (projecting the state one frame on for a player hit as they
    // connected, which is how their own hitbox goes unseen), and the victim has
    // to have frozen on this frame, since a hitbox that connects freezes them —
    // a Sheik on an active frame took a hit on a Marth who was still frozen
    // from the hit before. A projectile, which freezes nobody, is read below
    // without either.
    // A Link's down aerial after it lands (dairRearm), whose verdict stands in for the script's window: a hitbox
    // re-made past the script's clear is out on frames the window has closed. A landing there puts the move back to 60,
    // inside the window, but not where the Link is hurt or phantom-hit on the frame, or his hitbox meets a shield too:
    // Fighter_procCollResolve (fighter.c at 79b13a3) ranks each above a landing, and runs no deal_dmg_cb for it (the
    // review of 29 Oct 2026).
    const rearm = group === "players" && process.env.SDS_NO_DAIR_REARM !== "1" ? dairRearm(frames, frameNumber, stateFrame, otherIdx, info.name, stateFrame === frameNumber ? at.actionStateCounter : counterOneFrameOn(at)) : null;
    const onHitFrame = rearm
      ? rearm.length > 0
      : intoTravel
        ? FIREFOX_CHARGE_TRAVEL[state].some((travelState) => isOnHitFrame(info.name, { actionStateId: travelState, actionStateCounter: 0 }))
        : isOnHitFrame(info.name, stateFrame === frameNumber ? at : { actionStateId: state, actionStateCounter: pummelKnockedLoose ? counterOneFrameOn(at) : at.actionStateCounter + 1 });
    if (requireHitFrame && (!freshHitlag(now, before) || !onHitFrame)) continue;
    const reach = Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(info.name, state) ?? 0);
    if (Math.hypot(other.positionX - now.positionX, other.positionY - now.positionY) > reach) continue;
    let damages = hitboxDamagesOn(info.name, state, stateFrame === frameNumber ? at.actionStateCounter : counterOneFrameOn(at), side);
    if (rearm) damages = rearm;
    const travel = stateFrame === frameNumber - 1 ? firefoxTravelAfter(info.name, at) : null;
    if (travel) damages = [...damages, ...travel];
    if (!damages.length) continue;
    const inGrabFamily = inRange(was.actionStateId, GRABBING_RANGE) || inRange(other.actionStateId, GRABBING_RANGE);
    const holding = (inGrabFamily && holdsThisVictim(frames[frameNumber], otherIdx, victimIndex, playerIndices, other.actionStateId, was.actionStateId)) || (cargo && info.name === "Donkey Kong");
    // Halved on a held player, whoever landed it. Allowing the whole damage on
    // the frame they are let go — free by the time it lands — was tried and
    // deleted: it answered one more hit over the 497 tuning games, changed
    // no error on either of them, and did nothing at all over the first 200
    // replays. The hit that suggested it, a Fox's Shine taking a Sheik for
    // 5.00 as a Marth threw her down, turned out to be the stale-move
    // simulator's doing — it had the Shine at 0.78 where the game had it
    // fresh — and no scale fits that.
    const scales = held && !holding ? [HELD_DAMAGE_SCALE] : [1];
    // Before her own attack landed, Nana's is read by her own instance where the table keys her pushes by it
    // (src/staleMoves.mjs, climberInstances): read by Popo's, the residue investigation's cost check of 28 Oct 2026 lost
    // 17 exact fits to move timing (.cache/debug/wf-f197-cost-ra.mjs against -cost-ra2.mjs, in scratch, not the harness),
    // and got them back this way, losing 4 others -- 20220327T015120 f3168 among them, Popo landing on the frame Nana's
    // hitbox was made; the table as it stood then is what ftColl_8007ABD0 reads, and neither lookup gives it. Part of
    // climber-instances and measured by the harness with it (src/staleMoves.mjs, the comment above climberInstances):
    // f3168 is one of the six right answers that moved off exact damage to move timing there, the same player each.
    // SDS_NO_CLIMBER_INSTANCES=1 turns both halves off.
    const ownGroup = process.env.SDS_NO_CLIMBER_INSTANCES !== "1" ? { group } : {};
    const factors = [
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, otherIdx, moveId),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, otherIdx, moveId, { beforeOwnAttack: true, stateFrame, ...ownGroup }),
    ].filter((f) => f !== null);
    // Two freezes short of one hit. A hit freezes the fighter who lands it and its victim alike, for the
    // whole damage it lands (ftCommon_CalcHitlag, ft/ftcommon.c at 79b13a3; an electric hitbox lengthens the victim's
    // alone, ELECTRIC_HITLAG), so a fit whose whole damage would freeze both longer than both froze did not land alone:
    // two hits did, and the rules asked after this one answer, the two-hit rules among them. Each freeze alone
    // misleads, and how is read:
    // - The fighter's is x1914, the largest whole damage it landed on a fighter on the frame (ftColl_80076ED8,
    //   ft/ftcoll.c), only where nothing Fighter_procCollResolve (ft/fighter.c) ranks above it is set -- its being hurt,
    //   a phantom hit (x18a0), its shield hit, a clank -- and its hitbox hitting an item sets x1914 outright
    //   (it/itcoll.c). Refused on that freeze alone (in scratch, .cache/debug/wf-f100-ra-on.mjs over the second set's
    //   44,299 hits), 8 fits were turned down, every one the record's attacker's, and a right answer turned wrong:
    //   20261007T181701 f2329, a Fox's down aerial beside a Sheik's needle, whose fit answered once his was dropped. On
    //   five of the eight the fighter's instanceHitBy turned with no damage, which reads as a phantom's freeze (x18a0),
    //   and on two an ownerless item changed state beside it (inferred from frame dumps,
    //   .cache/debug/wf-f100-ref-eight.mjs, not traced).
    // - The victim's is cut to two thirds by a crouch, which post.crouchedAtHit can miss: in scratch, four victims
    //   froze exactly two thirds of one hit with it false, the stick held down out of Landing or SquatWait -- three
    //   over replays 600-619 (wf-f100-ra-victim.mjs walked by wf-f100-walk.mjs), and 20230110T212240 f4502, one of the
    //   deleted test's errors below, asked alone (wf-f100-one.mjs); that each is a crouch missed is inferred from the
    //   exact two thirds. Out of SquatWait, on 20221222T151654 f7474 and 20221222T153059 f9188, the C-stick was newly
    //   pressed on the hit's frame (the pre-frames read in scratch by .cache/debug/wf-f100-ref-pre.mjs), which
    //   crouchedAtHit reads as leaving the crouch (LEAVING_PRESSES). So the victim's crouched readings of the hit,
    //   plain and electric, let the fit stand.
    // A freeze is short only under HITLAG_CAP, and a held victim, a throw (its release freezes nobody) and a fighter not
    // frozen afresh and unhurt on this frame are not asked. 20221222T154109 f100: a Fox's down aerial, 2, and a
    // Jigglypuff's forward aerial, 10, on a Luigi, 12.00; the Luigi and the Jigglypuff froze 6 and the Fox 3, where one
    // hit of 12 freezes 7. Exact damage gave it the Jigglypuff's clean 12, and lastHitBy names the Fox, the larger
    // knockback (40.40 against 38.08, knockbackUnits), as does the launch the replay records, x -0.41453 and y 0: his
    // 290 degrees at 40.40, laid along the floor.
    // Counted in scratch by the residue investigation of 28 Oct 2026, before it was built, not by the harness
    // (.cache/debug/wf-f100-ra-both2.mjs walked by wf-f100-walk.mjs over 709 replays, 118,773 hits, three answers
    // changed; and the same test always on, wf-f100-cost-ra.mjs against wf-f100-cost-base.mjs, re-asking the hits
    // of the harnesses' answers files blinded as each harness blinds them -- 888,807 by its summary, 882,913 in the
    // outputs it kept, wf-f100-cost-walk-*.txt, which lack the scoreable set's first 30 replays): fits turned down on
    // 6 hits, each the frame's only fit (exact damage had answered each), each a frame both freezes read as two hits.
    // Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (29 Oct 2026, arm
    // rx28 against shtx: .cache/full-rx28, full-new-rx28 and precision-*-rx28.txt), every changed answer re-run
    // under each alone (.cache/debug/attr-rx28/join.txt): these six and no other answer. Two errors fixed, both scored
    // against lastHitBy and both to the two-hit launch rule -- f100 over replays 600-1700, and 20220728T221108 f8857
    // over 3000-5356, a Marth's down aerial and a Peach's parasol on a Jigglypuff, 9.20, she and the Marth freezing 5
    // where one hit of 9.20 freezes 6. Four right answers moved off exact damage, the same player each, the fitted
    // hitbox equal to the frame's sum by coincidence as frame dumps read them: 20250425T153000 f5659 (scoreable) and
    // 20221221T164618 f6321 (0-600) to move timing, 20221212T154435 f4958 (0-600) and 20220704T173758 f1642
    // (3000-5356) to the two-hit launch rule. The second set did not move; nothing anywhere turned wrong or open. The
    // arm measured the refusal as first built, fighter by fighter; the review's change below differs from it only
    // where a fit turned down sat beside another, a frame the first build would have answered by exact damage: none
    // of the six was, and no other answer changed. SDS_NO_TWO_FREEZES_SHORT=1 turns it off.
    const ownFresh = process.env.SDS_NO_TWO_FREEZES_SHORT !== "1" && stateFrame === frameNumber && freshHitlag(other, was) && !(hitDamage(other, was) > 0) && ownFreezePossible(other.actionStateId) && !THROW_STATES.includes(state);
    const admits = ownFresh
      ? (whole) => {
          const one = hitlagForWhole(whole, false, false);
          const ownShort = other.hitlagRemaining < Math.min(one, HITLAG_CAP);
          const victimShort = freshHitlag(now, before) && !held && !freezeCrouched(now, before) && now.hitlagRemaining < Math.min(one, HITLAG_CAP)
            && now.hitlagRemaining !== hitlagForWhole(whole, false, true)
            && !(moveCouldBeElectric(info.name, state) && now.hitlagRemaining === hitlagForWhole(whole, true, true));
          return !(ownShort && victimShort);
        }
      : undefined;
    const fitWith = (a) => scales.some((scale) => damageFitsExactly(damage, damages, factors, scale, allowCharge && SMASH_MOVE_IDS.includes(moveId), a));
    if (fitWith(admits)) {
      fits.add(otherIdx);
      noteFit(otherIdx, group, moveId, { state, counter: stateFrame === frameNumber ? at.actionStateCounter : counterOneFrameOn(at), stateFrame }, other, reach);
    }
    // A fit the freezes turned down says two hits landed, so no single fit of the frame's damage stands: the frame is
    // left to the rules after this one, the two-hit rules among them, as a tie leaves it (the review of 29 Oct 2026:
    // turned down alone, a fit beside it that this test does not ask -- a fighter's read off the frame before, a
    // throw's release, an item's, a flame's, a shot's -- would answer alone, though the victim's freeze says no single
    // hit of that damage landed).
    else if (admits && fitWith(undefined)) twoFreezesShort = true;
  }
  // Measured and deleted (23 Oct 2026): turning down a fighter's fit whose own landed damage -- the hitbox at its factor,
  // truncated -- would freeze the victim otherwise than they froze (1.5 times for an electric move, two thirds crouched),
  // asked of a victim frozen afresh and not held. Prompted by 20221222T154109 f100, a Fox's down aerial and a Jigglypuff's
  // forward aerial on a Luigi, 12.00 freezing 6, which exact damage gave the Jigglypuff's clean 12. SDS_EXPERIMENTS=
  // exact-two-hits, .cache/full-rbx against .cache/full-tlbd, beside release-body-freeze, each changed answer put to its
  // change: f100 and 20220728T221108 f8857 fixed, and three errors made -- 20250421T204548 f7160 over the scoreable replays,
  // 20221226T145245 f3813 and 20230110T212240 f4502 over the older ones -- with some 1,800 right answers moved off exact
  // damage to move timing and the throw rule. The freeze turned the fit down on far more frames than had two hits on them;
  // which of its readings misleads is not read. Read since, in part (the residue investigation of 28 Oct 2026, the test
  // above): f4502, a 3 freezing 2, froze exactly two thirds of one hit with post.crouchedAtHit false, inferred to be a
  // crouch it missed; what misled it on f7160 and f3813 is not read. Asked alone, the fighter's own freeze misleads
  // too: of the eight fits it turned down alone on the second set (above), five read as a phantom's freeze and two
  // sit beside an ownerless item that changed state, from frame dumps, not traced. Both asked, as above, the deleted
  // test's three errors stayed right (arm rx28, 29 Oct 2026).
  // A throw's release deals its damage without freezing the thrower, so the
  // one throwing this player is a suspect of its own: a Marth's back throw for
  // 10 went to the other Marth, mid-attack beside them, for want of one.
  const thrownPair = PAIRS[before.actionStateId];
  if (thrownPair) {
    for (const otherIdx of playerIndices) {
      if (otherIdx === victimIndex || fits.has(otherIdx)) continue;
      const was = frames[frameNumber - 1].players[otherIdx]?.post;
      const info = infoFor(characterByIndex?.get(otherIdx));
      if (!was || !info || !thrownPair.attackerStates.includes(was.actionStateId)) continue;
      // Two gates here were measured and deleted (20 Oct 2026), for 20260629T220158 f1901: a Peach forward-throwing a
      // Marth took 12.00 from a Jigglypuff's forward aerial, which froze the Marth 4 -- one hit of 3 to 5 -- for 8.00:
      // 5, its 10 halved, and the throw's slot-1 3, the holder transfer (OUTSTANDING.md 2e, ftCo_800DE854), the
      // record naming the Jigglypuff; and 8 is the Peach's release figure too, which this branch credits.
      // - On the thrown player's freeze alone, as resolveViaThrowRelease gates it (SDS_EXPERIMENTS=release-freeze-gate,
      //   .cache/full-rfg against .cache/full-ptd): labelled 197,474 / 21, 30 open -> 197,448 / 34, 43 open, 179
      //   answers moved. A release often freezes its thrown player honestly, their body hitting somebody as they go
      //   (20250414T234207 f820), and this branch was right on those.
      // - On the thrower hurt on the frame as well (SDS_EXPERIMENTS=thrower-hit-gate, .cache/full-thg): f1901 right
      //   and nothing else moved over the scoreable replays, but four right answers lost over the older ones (600-1700:
      //   171,082 / 36 -> 171,081 / 36; 3000-5356: 352,100 / 69 -> 352,097 / 71). Three are a throw hit on the frame
      //   it let go: its release command (subaction command 20, index 0, which sets throw_flags_b3 for ftCo_800DD724 to
      //   let go in the thrower's animation update -- before the frame's hits resolve, as these three show; not traced
      //   through the frame loop) fires on script frame 15 of
      //   Peach's forward throw, 20 of Captain Falcon's down throw and 24 of Sheik's forward throw (read off the
      //   disc), and each thrower was reaching that frame (20220426T132438 f3235, 20220423T233825 f9032,
      //   20230101T224007 f10769), so the thrown player had taken the release first; f1901's Peach was reaching
      //   only 12. The fourth (20220608T222534 f7605) is a Sheik's down throw at 9 of its 36, the Sheik Rested and
      //   the thrown Fox not hit, so the 2.94 is the slot-1 3 at 0.98 -- the holder's, as the branch said. The gate
      //   that follows from it reads each throw's release frame off the disc -- below.
      //
      // So: where the thrower took damage on this frame before their throw let go (throwLetGo), the thrown player was
      // let go by the hit on the thrower, not by the throw -- the holder's slot-1 alone, the holder's, where they were
      // not hit themselves; with a hit of their own besides, the hit's (2e's transfer frames). So where the damage is
      // more than the slot-1 could be, it is not the release. Measured over the whole collection
      // (SDS_EXPERIMENTS=thrower-hit-release, .cache/full-thr against .cache/full-x4d, 20 Oct 2026), every answer
      // compared: one changed anywhere, f1901, wrong to right; the four older answers the gate above lost stand.
      // SDS_NO_THROWER_HIT_RELEASE=1 turns it off.
      const throwerNow = frames[frameNumber].players[otherIdx]?.post;
      if (process.env.SDS_NO_THROWER_HIT_RELEASE !== "1" && throwerNow && hitDamage(throwerNow, was) > 0 && throwLetGo(frames, frameNumber, otherIdx, info.name) === false) {
        const transfer = getHoldTransfer(info.name, was.actionStateId);
        if (transfer && damage > Math.max(...transfer.damages) + 0.01) continue;
      }
      const release = getThrowReleaseDamage(info.name, was.actionStateId);
      const moveId = moveIdOf(info.name, was.actionStateId);
      if (release === null || moveId === null) continue;
      const factors = [staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, otherIdx, moveId)];
      // The release is staled when the throw writes it, on its first frame (ftColl_8007ABD0
      // through ft_80089228, OUTSTANDING.md 2e) -- before any hitbox of the throw's own has
      // landed mid-throw and pushed it into the queue, as Sheik's, Peach's and Falco's do. So
      // the table before the throw's own push as well (throwWriteStale, below).
      if (throwWriteStale()) factors.push(staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, otherIdx, moveId, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }));
      const known = factors.filter((f) => f !== null);
      if (known.length && damageFitsExactly(damage, [release], known, 1, false)) fits.add(otherIdx);
    }
  }
  {
    const nowItems = frames[frameNumber].items ?? [];
    const beforeItems = frames[frameNumber - 1].items ?? [];
    const present = new Set(nowItems.map((item) => item.spawnId));
    const earlier = new Set(beforeItems.map((item) => item.spawnId));
    // Near the victim the frame before (one that vanished on the hit can have
    // been a frame's flight away), or fired on this very frame and already
    // beside them.
    const nowById = new Map(nowItems.map((item) => [item.spawnId, item]));
    const suspects = [
      // An item whose own hitbox, swept over the frame, reached the victim counts as beside them (itemHitboxReached).
      // A bomb held the frame before shows where it was picked up, not where its holder has it (as a held turnip does,
      // resolveViaTurnip), so one thrown on this frame is measured from where it shows now as well. 20261014T162126 f5237:
      // a Young Link's bomb, held at (-32.0, 91.4), thrown from an aerial smash back into a Jigglypuff and going off 8.5
      // units from her, 5.50 -- 2 + 3 x (2.6 x 1 x 0.5) - 0.4 (throwSpeedOf) -- was 89 units off and left open. Measured
      // (SDS_EXPERIMENTS=bomb-held-position, .cache/full-bhic against .cache/full-tspd, both scored sets, beside the
      // climbers' release, each changed answer re-run under each alone): f5237 answered, and 43 right answers moved to exact
      // damage, the same player each; nothing anywhere turned wrong or open. SDS_NO_BOMB_HELD_POSITION=1 turns it off.
      ...beforeItems.map((item) => {
        const after = nowById.get(item.spawnId);
        const thrownNow = process.env.SDS_NO_BOMB_HELD_POSITION !== "1" && BOMB_CONTACT[item.typeId] != null && item.state === BOMB_HELD && !!after && after.state !== BOMB_HELD;
        const dist = itemHitboxReached(item, after, before) ? 0 : Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY);
        return { item, vanished: !present.has(item.spawnId), dist: thrownNow ? Math.min(dist, Math.hypot(after.positionX - now.positionX, after.positionY - now.positionY)) : dist };
      }),
      ...nowItems.filter((item) => !earlier.has(item.spawnId)).map((item) => ({ item, vanished: false, dist: itemHitboxReached(item, null, now) ? 0 : Math.hypot(item.positionX - now.positionX, item.positionY - now.positionY) })),
    ];
    for (const { item, vanished, dist } of suspects) {
      const owner = item.owner;
      if (owner == null || owner === victimIndex || !playerIndices.includes(owner) || fits.has(owner)) continue;
      const info = infoFor(characterByIndex?.get(owner));
      if (!info || isStuckNeedle(item) || isProp(item)) continue;
      if (item.typeId === SHEIK_NEEDLE_ITEM) {
        // A suspect is read off its copy on the frame before where it was listed then (beforeItems; vanished: not
        // listed on the frame), and off the frame's where it is new. A Sheik's needle not flying on the frame before
        // carries no hitbox, as the item rule reads it (resolveViaItem, "Nor can a needle that was not flying on the
        // frame before"; OUTSTANDING.md 2d, "A needle carries a hitbox only while it flies"), where isStuckNeedle reads
        // only its speed: one bounced off somebody and falling in state 4 moves. So a needle flying then and bounced or
        // gone on the frame -- one that hit -- stays a suspect, and one already bounced or spent then does not; one new
        // on the frame has no copy then and is read as it was. 20261020T153405 f7278 (needleNotCredited, above
        // resolveViaNeedleHit): of the two needles exact damage fitted for the Sheik, one had bounced off a Marth at f7274
        // and stood in state 4 since, 20.2 units from the Falco's feet. A needle new on the frame and listed bounced
        // spawned and hit inside the frame, flying when it hit (its launch, it_802AFF08, puts it in state 0), so it is
        // kept as one that hit. Measured in scratch, not by the harness, in two forms. The investigation's
        // (.cache/debug/wf-ndl-7278-make-vt.cjs, WF_SPENT_EXACT, beside the launch-size veto not built above, walked by
        // wf-ndl-7278-cost.mjs over every asked hit of the Sheik games with answer rows, 129 of the second set and 537 of
        // the main collection's 1700-2999 -- games begun as Zelda not among them -- blinded as the instance harness
        // blinds) read every suspect by its own state, a needle new on the frame by its state on the frame, and so also
        // passed over one first listed bounced, which this keeps: nine right answers moved to exact damage, from move
        // timing, the item rule and the needle rule, the same player each, put to that reading by the veto not firing on
        // them; nothing turned wrong or open. Of the second set's 1,334 needles, 61 are first listed in a state other
        // than 0, and 13 of them, all in state 4, within 25 units of a fighter hurt on that frame: where the two forms can
        // differ (the review's scan, .cache/debug/ndb-rev-newstate-second.txt). This form, walked alone by the review
        // (.cache/debug/ndb-rev-walk.mjs over the Sheik and Zelda team games of the second set and of the main
        // collection's 1700-2999, 130 and 568, every asked hit, 22,175 and 93,587, blinded as the instance harness blinds;
        // ndb-rev-walk-second.txt, -main-a.txt and -main-b.txt): the same nine moved -- 20261007T181701 f2329,
        // 20261012T172602 f90, 20250414T225347 f3083, 20250420T131615 f8022, 20260626T183011 f13, 20260722T111406 f12882,
        // and 20260805T195944 f62, two victims, and f65 -- and nothing turned wrong or open. Alone it leaves f7278 to the
        // vanished needle. The older replays were not walked. Measured as SDS_EXPERIMENTS=needle-spent-exact beside the
        // launch's two readings (needleNotCredited), all on together (.cache/full-ndv against .cache/full-rxd, the
        // second set against .cache/full-new-kbt; both scored sets and the older replays, every answer compared), each
        // changed answer re-run under each switch alone (.cache/debug/attr-ndv/join.txt): it alone fixed nothing, and
        // moved 44 right answers and a broken hit's between rules, the same player each -- 39 of them to exact damage,
        // from move timing and the item rule, the needle rule's two at f62 among them; three to the item rule
        // (20220531T200111 f7740, f7743, f7745), two to projectile proximity (20220607T192645 f3335, 20230105T152805
        // f10341) and one to the landed signature (20230105T154444 f218), where a spent needle had been exact damage's
        // fit; nothing anywhere turned wrong or open. Made the default though it measures equal, as the decomp's reading
        // the item rule already makes, closing a gap OUTSTANDING.md 2d had listed ("A needle carries a hitbox only while
        // it flies", "Not read, and not covered"). SDS_NO_NEEDLE_SPENT_EXACT=1 turns it off.
        const listedBefore = earlier.has(item.spawnId);
        if (process.env.SDS_NO_NEEDLE_SPENT_EXACT !== "1" && listedBefore && item.state !== NEEDLE_FLYING_STATE) continue;
        // Nor a needle the victim's launch rules out (SDS_NO_NEEDLE_SIDE=1, SDS_NO_NEEDLE_ANGLE=1 turn it off): its hit
        // where it is listed on the frame, or a frame's velocity on from the frame before where it is gone. A side is
        // read only for one flying on the frame before, so a spent one drifting beside the victim is left to the test
        // above.
        if (needleReadingsOn()) {
          const after = listedBefore ? nowById.get(item.spawnId) : null;
          if (needleNotCredited(frames, frameNumber, victimIndex, listedBefore ? item : null, after ? after.positionX : item.positionX + (item.velocityX ?? 0))) continue;
        }
      }
      // Not built: a PK Fire bolt or pillar ruled out by its victim's launch, as a needle is above. The boxes launch at 80
      // (the bolt), 90 and 93 (the pillar), and a launch from rest, or replacing one whose hit was at most 5 frames back
      // outside hitlag, lies at exactly 80, 87 or 90 on 432 of 432 such hits whose lastHitBy names the item's owner, the
      // owner not frozen afresh on the frame; of the 5 where he was, 4 lie off all three, his own hitbox credited
      // (inferred). The rows are frozen victims, up to 3.01 damage, launched at 0.05 or more, not a needle's launch; 93
      // reads 87 folded to x >= 0 (the critic's scratch, .cache/debug/pkf-critic-angle-pop.txt, the 89 Ness games, 29 Oct
      // 2026). Alone it fixed 20220629T232706 f398 and moved 11 right answers to exact damage (pkf-critic-walk-A.txt); on
      // top of the pillar's clock and the bolt's landing (PKC_BOLT=landed, which measures the same as the bolt under 1:
      // pkf-critic-walk-PB.txt the same as -PBu.txt) it changed nothing (pkf-critic-walk-PBA.txt the same as -PB.txt), so
      // it measures equal and was not built.
      // An item with no single figure can still be ruled in. Where what the victim lost falls inside what that item
      // can deal, it could have been the one, so the damage is no longer
      // evidence for anybody else and the hit is left to the item rules,
      // which have the item itself to go on. A Jigglypuff's turnip took a
      // Marth for 7.00 and went to a Pikachu, whose Thunder Jolt is 7%; a
      // Samus's charge shot took a Fox for 3.00 and went to a Sheik, whose
      // needles are 3%. Barring on any item with no figure, rather than only
      // where its range covers the damage, was tried first and deleted: it
      // cost a right answer, fixed none, and undid the promotion above
      // entirely. Measured: the charge shot's hit came back right over
      // replays 201-400, and nothing else moved on any slice.
      const range = info.name === "Samus" && samusProjectileDamage(item) ? null : PROJECTILE_RANGES[item.typeId];
      if (range && dist <= (vanished ? EXACT_VANISHED_ITEM_RADIUS : EXACT_ITEM_RADIUS) && !(vanished && item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD)) {
        const scaled = damage / (held ? HELD_DAMAGE_SCALE : 1);
        // A turnip whose face is known has a figure (turnipDamagesOf, resolveViaTurnip's), and is ruled in by it rather
        // than by the range. 20220310T215030 f466: a Peach's turnip bounced off her teammate Jigglypuff for 8.04, its
        // figure, as that Jigglypuff's forward aerial took the other Jigglypuff for 7.00, 14.6 units from the turnip, the
        // record naming the aerial's; inside the range, the turnip stood the damage check aside, and the item signature
        // gave the 7.00 to the Peach. Measured (SDS_EXPERIMENTS=turnip-figure, .cache/full-tj against .cache/full-sffd, with
        // the reflected jolt's 7, each changed answer re-run under each alone): f466 fixed, and 72 right answers moved to
        // exact damage -- 70 from move timing -- the same player each, 20 of them over the scoreable replays; nothing turned
        // wrong or open. SDS_NO_TURNIP_FIGURE=1 turns it off.
        if (process.env.SDS_NO_TURNIP_FIGURE !== "1" && turnipExactOn() && item.typeId === TURNIP_ITEM && item.turnipFace != null) {
          if ((held ? [HELD_DAMAGE_SCALE, 1] : [1]).some((scale) => turnipDamagesOf(item, item.state === 0 || item.state === 4 ? throwSpeedOf(frames, frameNumber, owner, characterByIndex, TURNIP_ITEM) : null).some((dealt) => Math.abs(dealt * scale - damage) <= EXACT_TURNIP_TOLERANCE))) ranged.add(owner);
        } else if (scaled >= range[0] - EXACT_DAMAGE_TOLERANCE && scaled <= range[1] + EXACT_DAMAGE_TOLERANCE) ranged.add(owner);
      }
      // A Link's or Young Link's bomb that changed hands with no Shine or powershield behind it -- picked up, caught,
      // or turned by a cape -- is its holder's, and deals its own kind's figure (bombDamages) whoever holds it: an
      // item's hitbox is made by its own script and staled through its owner now for the item's attack id (it_80272460,
      // it/itcoll.c at 79b13a3, ft_80089228(item->owner, xD88_attackID, ...)), and nothing in that is the owner's
      // character. A pickup (it_802742F4, it/it_2725.c) makes the picker the owner and leaves the attack id; every
      // throw or drop copies the thrower's (it_80273F34, it/it_2725.c, calling it_8027B070, it/it_279C.c), a thrown
      // item's being 1 (turnip-faces.json's note; at f1480 below, as the throw landed, the Falco's lastAttackLanded --
      // the item's attack id, as ftColl_8007646C, ft/ft_0763.c, passes it -- turned to 1), which nothing stales
      // (staleMoves.factor) -- so the figure is read at a factor of 1 alone. A bomb that goes off in a hand is
      // dropped as it does (it_8029F69C, it/kinds/itlinkbomb.c, through it_8027429C and it_80273F34), taking its
      // holder's attack id then (it_8027B070): its explosion, read at 1 alone, fits where that id is 1 or not in the
      // holder's queue, and otherwise declines rather than misfits. A turn in flight, by a cape or a sheet -- Mario's
      // cape reflects with the fighter's own cape_reflection (ftColl_CreateReflectHit in
      // ft/kinds/ftMario/ftmariospecials.c), and Dr. Mario's sheet runs the same code (ft/kinds/ftDrMario/ftdrmario.c)
      // -- whose multiplier is not read here (reflectorMultiplier), hands the item over through Item_80269F14
      // (it/item.c) as a reflection does (inferred from its owner changing), which rebuilds only the hitboxes live
      // then, at (int)(damage x the multiplier + 0.99), and itself leaves the attack id alone: an explosion the script
      // makes afterwards deals its plain figure -- 2.00 on 20230102T170003 f493, f496 and f499 after a Dr. Mario's
      // sheet and on 20261014T160543 f9298, f9301 and f9304 after a Mario's cape -- and a contact live at the turn does
      // not: 20261014T152110 f547 and 20261014T160543 f9291, bombs a Mario's cape turned, landed 3.04 and 8.09, each 1
      // over the bare contact's formula (the residue investigation's cost check, below). So a bomb not in its holder's
      // hand since it became theirs (bombHeldSince) is read exploding only. 20261014T153301 f1487: a Young Link's bomb
      // a Falco picked up (LightGet, 92) at f1398 and threw from an aerial smash down (LightThrowAirLw4, 115) into the
      // Young Link at f1480 -- 6.55, 2 + 3 x (3.3 x 1 x 0.5) - 0.4 (throwSpeedOf) -- went off beside them both, its
      // first pass 2.00 (PlCl.dat article 0, description 2, three passes of 2; scripts/read-item-scripts.mjs), freezing
      // the Young Link 3, the record naming the Falco. Exact damage read the bomb for its owner's character, who has no
      // figure for it, and the reflection branch below has no base for a bomb (projectileExactDamage), so it was left
      // open. Measured in scratch by the residue investigation of 28 Oct 2026, not by the harness: a copy with the
      // reading (.cache/debug/wf-f1487-ra.mjs) walked by wf-f1487-arm.mjs over every damaged hit of the doubles replays
      // with a Link or a Young Link in both collections (24,142 hits), and a copy built apart from the same sketch
      // (wf-f1487-cost-ra.mjs) walked by wf-f1487-cost-walk.mjs over the same 126 games (23,920 hits), each blinded as
      // the harnesses blind them: five open hits answered, each the truth's -- f1487, and against lastHitBy
      // 20220602T175905 f143 and 20230102T170003 f493, f496 and f499 -- and 13 right answers moved to exact damage,
      // the same player each; nothing turned wrong or open. Both copies read a turned bomb's contact too; this one
      // leaves 20230102T170003 f488,
      // one of the 13 -- a sheet's bomb landing its bare 2.00 -- to the rule that answered it (re-run in scratch for this
      // port over the twelve games the copy's branch was entered in, every hit in order: the other 17 changed answers as
      // the copy's, and nothing else). Measured with the other readings of the residue investigation of 28 Oct 2026,
      // all on together (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every
      // changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): the five open hits answered, each the
      // truth's, and 12 right answers moved to exact damage, the same player each -- eight from projectile proximity
      // (20261014T153301 f1493, 20261014T160543 f9298, f9301 and f9304, 20261014T160911 f178, f183, f186 and f189), two
      // from the contested signature (20261014T153301 f1480, 20230312T000114 f7918) and two from the item signature
      // (20220602T175905 f142, 20230312T000114 f7917); f488 did not move, and nothing anywhere turned wrong or open.
      // SDS_NO_CAUGHT_BOMB=1 turns it off.
      const bombHands = process.env.SDS_NO_CAUGHT_BOMB !== "1" && BOMB_CONTACT[item.typeId] != null && reflections(frames, frameNumber, item.spawnId, owner) > 0 ? flightOf(frames, frameNumber, item.spawnId) : null;
      if (bombHands && bombHands.slice(1).every((h) => reflectorMultiplier(frames, h, characterByIndex) === null)) {
        if (vanished && item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD) continue;
        if (dist > (vanished ? EXACT_VANISHED_ITEM_RADIUS : EXACT_ITEM_RADIUS)) continue;
        const bombThrow = item.state === BOMB_HELD && nowById.get(item.spawnId) && nowById.get(item.spawnId).state !== BOMB_HELD ? throwSpeedOf(frames, frameNumber, owner, characterByIndex, item.typeId) : null;
        const figures = item.state === BOMB_EXPLODING || bombHeldSince(frames, frameNumber, item.spawnId, bombHands.at(-1)) ? bombDamages(item, bombThrow) : [];
        if (damageFitsExactly(damage, figures, [1], held ? HELD_DAMAGE_SCALE : 1, false)) fits.add(owner);
        continue;
      }
      // A projectile that changed hands, read the game's way (projectileDamage) -- before the
      // owner's own projectiles below, which a Fox laser now a Falco's is not.
      if (projectileDamage() && reflections(frames, frameNumber, item.spawnId, owner) > 0) {
        if (vanished && item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD) continue;
        if (dist > (vanished ? EXACT_VANISHED_ITEM_RADIUS : EXACT_ITEM_RADIUS)) continue;
        const exact = projectileExactDamage(frames, frameNumber, item, playerIndices, characterByIndex);
        if (exact !== null && damageFitsExactly(damage, [exact], [1], held ? HELD_DAMAGE_SCALE : 1, false)) fits.add(owner);
        continue;
      }
      const boomerang = boomerangOn() && BOOMERANG_DAMAGE[item.typeId] && (info.name === "Link" || info.name === "Young Link");
      // A PK Fire bolt flying on the frame before and still listed on this one made no pillar. It may still have landed:
      // a hit that truncated to 0, fitted here, or a tip hit, not fitted (PK_FIRE_BOLT_ITEM, above projectileDamages;
      // SDS_NO_PKFIRE_BOLT_UNDER_ONE=1).
      const boltUnderOne = boltUnderOneOn() && info.name === "Ness" && item.typeId === PK_FIRE_BOLT_ITEM && item.state === PK_FIRE_BOLT_FLYING && earlier.has(item.spawnId) && !vanished;
      if (!PROJECTILE_DAMAGES[info.name]?.[item.typeId] && !(info.name === "Samus" && samusProjectileDamage(item)) && !boomerang && !boltUnderOne) continue;
      if (vanished && item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD) continue;
      if (dist > (vanished ? EXACT_VANISHED_ITEM_RADIUS : EXACT_ITEM_RADIUS)) continue;
      if (reflections(frames, frameNumber, item.spawnId, owner) > 0) continue;
      // An item is only read here for the player who made it. One that has
      // changed hands — a Pikachu's Thunder Jolt that came off a Jigglypuff
      // as hers and took a Marth for 7.00, where the hit went to the Pikachu
      // beside him whose own jolt is 7% too — was let through and taken
      // unstaled, and it changed nothing over the first 200 replays or the
      // unseen ones. Whatever leaves that hit wrong, it isn't this. *Read since (24 Oct 2026):* it is 20221203T010035
      // f73, and what left it wrong was a jolt that had changed hands having no figure in the branch above and a cap
      // halved by the powershield -- a companion keeps its 7 through a reflection (projectileExactDamage).
      const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, item.spawnId);
      if (!spawn || spawn.owner !== owner) continue;
      // A Fox Blaster laser deals 2 from its sixteenth frame, staled by its owner's queue as it
      // stood then (projectileDamage).
      if (projectileDamage() && item.typeId === FOX_LASER_ITEM && spawn.moveId === BLASTER_MOVE && frameNumber - spawn.frame >= FOX_LASER_LATE_AGE) {
        const late = staleMoves.factorAt(frames, spawn.frame + FOX_LASER_LATE_AGE, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId);
        if (late !== null && damageFitsExactly(damage, [FOX_LASER_LATE_DAMAGE], [late], held ? HELD_DAMAGE_SCALE : 1, false)) fits.add(owner);
        continue;
      }
      const factors = [
        staleMoves.factorAt(frames, spawn.frame, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
        staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId),
      ].filter((f) => f !== null);
      if (boomerang) {
        const scale = held ? HELD_DAMAGE_SCALE : 1;
        if (factors.some((factor) => { const dealt = boomerangDamage(item, factor); return dealt !== null && Math.abs(dealt * scale - damage) <= EXACT_DAMAGE_TOLERANCE; })) fits.add(owner);
        continue;
      }
      if (boltUnderOne) {
        const scale = held ? HELD_DAMAGE_SCALE : 1;
        if (factors.some((factor) => { const dealt = Math.fround(PK_FIRE_BOLT_DAMAGE * factor) * scale; return dealt < 1 && Math.abs(dealt - damage) <= EXACT_DAMAGE_TOLERANCE; })) fits.add(owner);
        continue;
      }
      // A bomb held the frame before and thrown on this one lands at its thrower's speed (throwSpeedOf).
      const bombThrow = BOMB_CONTACT[item.typeId] != null && item.state === BOMB_HELD && nowById.get(item.spawnId) && nowById.get(item.spawnId).state !== BOMB_HELD ? throwSpeedOf(frames, frameNumber, owner, characterByIndex, item.typeId) : null;
      // A Samus bomb that has bounced deals its touch as the bounces re-made it, in place of 4 at a factor -- but not one
      // whose timer ran out the frame before, which explodes fresh on this one (samusBombBounced; SDS_NO_BOMB_BOUNCE=1).
      if (process.env.SDS_NO_BOMB_BOUNCE !== "1" && info.name === "Samus" && item.typeId === SAMUS_BOMB_ITEM && item.state >= 0 && item.state < SAMUS_BOMB_EXPLODING && !(item.expirationTimer <= 0)) {
        const touch = samusBombBounced(frames, frameNumber, item, playerIndices, characterByIndex, spawn);
        if (touch !== null) {
          if (damageFitsExactly(damage, [touch], [1], held ? HELD_DAMAGE_SCALE : 1, false)) fits.add(owner);
          continue;
        }
      }
      // A PK Fire pillar's figure by its own clock (pillarFigure; SDS_NO_PKFIRE_PILLAR_CLOCK=1).
      const pillar = pillarFigure(frames, frameNumber, item, spawn, factors, playerIndices, characterByIndex, owner);
      if (damageFitsExactly(damage, pillar ? pillar.figures : projectileDamages(info.name, item.typeId, spawn.moveId, item, bombThrow), pillar ? pillar.factors : bombUnstaled(item, bombThrow) ? [...factors, 1] : factors, held ? HELD_DAMAGE_SCALE : 1, false)) fits.add(owner);
    }
    // Several of one owner's flames on one frame (KOOPA_FLAME_ITEM, above): n of those whose own hitbox, swept over the
    // frame, reached the victim, each the flame's 2 at a factor of its breath, and the victim's freeze one flame's
    // whole damage -- a frame's freeze is its largest hit's (ftColl_80076640), and a breath's flames deal the same.
    if (flameCount()) {
      const flames = new Map();
      const near = [
        ...beforeItems.map((item) => ({ item, reached: itemHitboxReached(item, nowById.get(item.spawnId), before) })),
        ...nowItems.filter((item) => !earlier.has(item.spawnId)).map((item) => ({ item, reached: itemHitboxReached(item, null, now) })),
      ];
      for (const { item, reached } of near) {
        if (item.typeId !== KOOPA_FLAME_ITEM || reached !== true || item.owner === victimIndex || !playerIndices.includes(item.owner) || fits.has(item.owner)) continue;
        if (!flames.has(item.owner)) flames.set(item.owner, []);
        flames.get(item.owner).push(item);
      }
      for (const [owner, mine] of flames) {
        if (mine.length < 2) continue;
        const factors = new Set();
        for (const item of mine) {
          const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, item.spawnId);
          if (!spawn || spawn.owner !== owner) continue;
          const f = staleMoves.factorAt(frames, spawn.frame, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId);
          if (f !== null) factors.add(f);
        }
        const scale = held ? HELD_DAMAGE_SCALE : 1;
        const crouching = freezeCrouched(now, before);
        for (const f of factors) {
          const one = Math.fround(KOOPA_FLAME_DAMAGE * f) * scale;
          if (hitlagForWhole(Math.trunc(one + 1e-6) || 1, false, crouching) !== now.hitlagRemaining) continue;
          for (let n = 2; n <= mine.length; n++) if (Math.abs(n * one - damage) <= EXACT_DAMAGE_TOLERANCE) fits.add(owner);
        }
      }
    }
    // A shot fired and landed on this very frame: its shooter mid-move, facing
    // the victim and close enough.
    for (const shooterIdx of playerIndices) {
      if (shooterIdx === victimIndex || fits.has(shooterIdx)) continue;
      const shooter = frames[frameNumber].players[shooterIdx]?.post;
      const info = infoFor(characterByIndex?.get(shooterIdx));
      if (!shooter || !info || !FIRING_DAMAGES[info.name]) continue;
      // Not built: a Sheik's needle -- her one firing move (FIRING_DAMAGES) -- passed over here where the victim's
      // launch rules a needle out by its angle (needleNotCredited, above resolveViaNeedleHit), the angle reading nothing
      // of the needle and so holding of one that never reached the item list. None of the hits the readings were drawn
      // from needed it. Walked in scratch by the review of 29 Oct 2026 (.cache/debug/ndb-rev-walk.mjs over the Sheik and
      // Zelda team games of the second set and of the main collection's 1700-2999, 130 and 568, every asked hit, blinded
      // as the instance harness blinds; the site of each refusal in ndb-rev-walk-second.json, -main-a.json and
      // -main-b.json): its refusal alone moved three right answers from move timing to exact damage, 20261014T150952
      // f2262, 20260626T185755 f3243 and 20260627T140056 f5290, and beside a refusal in exact damage's suspects two
      // more; it fixed nothing, and it refused the Sheik the record names, by another of her moves, on three hits
      // (20250416T211305 f2190, 20250425T160545 f763, 20260810T194847 f4745), which move timing answered right either
      // way. Built as SDS_EXPERIMENTS=needle-angle-firing and deleted unmeasured by the harness, measuring nothing better.
      const apart = Math.hypot(shooter.positionX - now.positionX, shooter.positionY - now.positionY);
      if (apart > FIRING_RADIUS) continue;
      const overlapping = firingOverlapOn() && apart < FIRING_OVERLAP;
      // A shooter hit on the frame may have been turned by the hit (Fighter_procCollResolve runs after the collisions), and
      // the shot left in their animation step before it, facing as they faced the frame before. 20221210T172116 f386: a
      // Sheik's needle took a Jigglypuff for 2.49 as a Luigi's back aerial, landing from her other side, turned her round;
      // read at her facing on the frame, the Jigglypuff was behind her. Measured (.cache/full-sff against .cache/full-ptsd,
      // every answer compared and each changed one put to its change): f386 fixed, an open hit answered over the older
      // replays (20220620T181203 f2562), four right answers moved off the item rule, the same player each; nothing turned
      // wrong or open. SDS_NO_FIRING_FACING_HIT=1 turns it off.
      const shooterWas = frames[frameNumber - 1].players[shooterIdx]?.post;
      const turnedByHit = process.env.SDS_NO_FIRING_FACING_HIT !== "1" && !!shooterWas &&hitDamage(shooter, shooterWas) > 0 && (now.positionX - shooterWas.positionX) * (shooterWas.facingDirection ?? 0) >= 0;
      if ((now.positionX - shooter.positionX) * (shooter.facingDirection ?? 0) < 0 && !overlapping && !turnedByHit) continue;
      for (const post of [shooter, frames[frameNumber - 1].players[shooterIdx]?.post]) {
        const moveId = post ? moveIdOf(info.name, post.actionStateId) : null;
        const damages = FIRING_DAMAGES[info.name][moveId];
        if (!damages || !FIRING_MOVES[info.name]?.includes(moveId)) continue;
        // A throw fires only on its shot frames (throwFiresNow: command 24 of the throw's script, the frames in
        // src/data/throw-release.json's shotFrames, read off the disc) -- a back throw on 15, 18 and 21. 20220425T151848
        // f7856: a Falco on frame 2 of his back throw, 19 units from a Peach, fitted her 2.00 by his shot's 2, where a
        // Jigglypuff's down aerial landed on her -- her lastAttackLanded turning to it, the only fighter hurt the Peach,
        // whose freeze her own countdown hid (victimFroze). Measured (SDS_EXPERIMENTS=firing-throw-frames, .cache/full-ftfs
        // against .cache/full-bded, with throwFiresNow read strictly, each changed answer re-run under each change alone and
        // both): f7856 fixed and 20230113T182017 f395 (a Fox's second up-throw shot, given to the other Fox), and 29 right
        // answers moved to exact damage, the same player each, five over the scoreable replays; and with the strict reading
        // 79 right answers moved off exact damage to the throw-laser rule, 47 over the scoreable replays; nothing turned
        // wrong or open. Alone, against the tolerant reading (.cache/full-ftf), it left two right answers open --
        // 20260713T142446 f4869, 20220530T181117 f37 -- shots the tolerance put a frame early. SDS_NO_FIRING_THROW_FRAMES=1
        // turns it off.
        if (process.env.SDS_NO_FIRING_THROW_FRAMES !== "1" && THROW_MOVE_IDS.includes(moveId) && !throwFiresNow(frames, frameNumber, shooterIdx, info.name)) continue;
        const factor = staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, shooterIdx, moveId);
        if (factor !== null && damageFitsExactly(damage, damages, [factor], held ? HELD_DAMAGE_SCALE : 1, false)) {
          fits.add(shooterIdx);
          noteFit(shooterIdx, "players", moveId, null, shooter, FIRING_RADIUS);
          break;
        }
      }
    }
  }
  // Where the damage fits more than one player, it stays open. Ranking them —
  // a player whose hitbox connected over one who only might have landed theirs
  // as they were caught — was tried and deleted: it answered one more hit over
  // the 357 tuning games and turned three right answers wrong, and did nothing
  // at all over the other 140. The three say why the ranking is backwards: the
  // true attacker was in a damage state each time, so they were the player
  // caught mid-attack, and their swing had landed. A trade looks exactly like
  // this, and the player who is visibly frozen is as often the one who was
  // hit as the one who hit.
  if (fits.size > 1 && !twoFreezesShort) narrowExactTie(frames, frameNumber, victimIndex, playerIndices, characterByIndex, fits, fitsBy);
  if (fits.size !== 1 || twoFreezesShort) return null;
  const only = [...fits][0];
  return [...ranged].some((owner) => owner !== only) ? null : { index: only, method: "exact-damage" };
}

// An exact-damage tie narrowed, two ways, each under its own switch; with neither on, the tie stays open as before.
// A swing already spent on the victim leaves the tie first (exact-tie-spent), then the record narrows what is left
// (exact-tie-landed). The fits come from resolveViaExactDamage; fitsBy says what each fighter's own move or shot was
// fitted with, and a fit made any other way has no entry.
function narrowExactTie(frames, frameNumber, victimIndex, playerIndices, characterByIndex, fits, fitsBy) {
  if (exactTieSpent()) {
    const live = [...fits].filter((j) => !tieFitSpent(frames, frameNumber, victimIndex, characterByIndex, j, fitsBy.get(j)));
    if (live.length && live.length < fits.size) {
      fits.clear();
      for (const j of live) fits.add(j);
    }
  }
  if (exactTieLanded() && fits.size > 1) {
    const turned = [...fits].filter((j) => lastAttackLandedTurned(frames, frameNumber, j));
    if (turned.length === 1 && tieLandedReads(frames, frameNumber, victimIndex, playerIndices, fits, fitsBy, turned[0])) {
      fits.clear();
      fits.add(turned[0]);
    }
  }
}

// A tie narrowed by the record: of two or more fits, the one fighter whose lastAttackLanded changed on the frame, where
// exactly one did. x208C is written only beside a landing (ftColl_800763C0, ft/ft_0763.c at 79b13a3; CLAUDE.md's notes
// on lastAttackLanded), so a turn says that fighter landed on the frame -- on somebody, not on this victim: a shot's
// push turns it as well, and a transfer booked to a held fighter (ftColl_8007891C, then ftColl_80076444; ft/ftcoll.c
// at 598987c). A value standing still says nothing on its own: a repeat of the move leaves it as it was, and nothing is
// written while the fighter's last victim (x2094) is somebody else. So the narrowing is asked only where the record can
// speak (tieLandedReads):
//   - every fit whose value stood was fitted by its own move or a shot (fitsBy), and does not stand at that move's id --
//     at its own id the stand may be a repeat. A fit made any other way -- an item's, a flame's, a throw's release --
//     carries no id here, and refuses. That a value standing at another id says its fighter did not land is still
//     inferred: x2094 holding another victim is not read off the replay.
//   - the turned fit's value turned to the move it was fitted with, where its fit carries one: a turn to another id
//     says another move landed. Added by the build applying the review of 30 Oct 2026, beyond the review's own guards.
//   - no fighter but the victim and the turned fit was hurt on the frame within the turned fit's reach (anywhere, where
//     its fit carries none): a landing on them is one the turn may stand for.
// 20221217T230039 f7639: a Jigglypuff took 12.00, freezing 7, as a Fox's and a Marth's up tilts clanked beside her,
// both into ReboundStop and frozen 6 -- the Fox's 12 on his counter 5 and the Marth's 12 on his 6 both fit, read the
// frame before as a clanked swing is -- and the Fox's lastAttackLanded turned 13 to 8, his up tilt, where the Marth's
// stood at 0 with currentComboCount 0, a fighter who had landed nothing, and nobody else was hurt; lastHitBy names the
// Fox before and after (an older replay). 20220620T133843 f2720: a Captain Falcon took 14.00, the fits a Fox hit as his
// Firefox travelled, his value turning 11 to 20, the Firefox, and a Marth in his forward smash, his standing at 10, the
// forward smash's own id: refused here, the stand saying nothing, and the Marth hurt within the Fox's reach as well --
// the Falcon is answered by the spent swing (exact-tie-spent, below). Both groups of a slot are read, Nana's own value
// with Popo's, where the scratch read the players' alone. Read by the residue investigation of 30 Oct 2026 (group D's
// OPD_EXACT_LAL, .cache/debug/opD-ra.mjs) and counted over 1,715 games of D:/Slippi/doubles (walk index 0 and 3 mod 6,
// .cache/debug/opD-walk.mjs F): two chain answers changed, these two, both open to right -- counting the answer's player
// only. Re-asked of the first port, without these guards, every answer row blinded as each harness blinds it
// (.cache/debug/buildD-scan.mjs, 30 Oct 2026): over those 1,715 games the same two answered, and 136 right answers moved
// here, the same player each -- 78 from move timing, 46 from the item rule, 4 from the two-hit launch, 3 from the needle
// rule, 3 from the signatures and 2 from the projectile rule; over every Captain Falcon or Ganondorf game (1,550) 88
// moved, over the second set (295 games) 27; nothing turned wrong or open. The review of that port (30 Oct 2026, in
// scratch) found 77 of the 227 rows it moved with a standing fit at its own move's id, f2720 among them, and 51 with
// another fighter hurt on the frame -- each right, so nothing measured was lost, and each a narrowing the record did not
// speak for. Re-asked with the guards, every answer row blinded as each harness blinds it (.cache/debug/buildDrev-scan.mjs,
// 30 Oct 2026, kept in .cache/debug/buildDrev-scan1): over those 1,715 games 56 rows moved -- f7639 open to right and
// 55 right answers to exact damage, the same player each -- where the first port moved 138; over the Captain Falcon or
// Ganondorf games 30 (f7639 again) where it moved 90, over the second set 15 where it moved 27; none the first port had
// not moved, and nothing turned wrong or open. The recorded launch reads f7639 as well, at float precision
// (launch-rebound, launchFits). Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings,
// .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch
// alone, .cache/debug/attr-b1/join.txt): 1 open hit answered (20221217T230039 f7639) and 208 right answers moved to
// exact damage, the same player; nothing turned wrong or open. On by default; SDS_NO_EXACT_TIE_LANDED=1 turns it off.
function exactTieLanded() {
  return process.env.SDS_NO_EXACT_TIE_LANDED !== "1";
}
function lastAttackLandedTurned(frames, frameNumber, j) {
  return ["players", "followers"].some((group) => {
    const now = frames[frameNumber][group]?.[j]?.post;
    const was = frames[frameNumber - 1][group]?.[j]?.post;
    return !!now && !!was && now.lastAttackLanded !== was.lastAttackLanded;
  });
}
function tieLandedReads(frames, frameNumber, victimIndex, playerIndices, fits, fitsBy, turned) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  for (const j of fits) {
    if (j === turned) continue;
    const by = fitsBy.get(j);
    if (!by || by.some((f) => frame[f.group]?.[j]?.post?.lastAttackLanded === f.moveId)) return false;
  }
  const mine = fitsBy.get(turned);
  const turnedTo = (f) => {
    const now = frame[f.group]?.[turned]?.post;
    const was = prev[f.group]?.[turned]?.post;
    return !!now && !!was && now.lastAttackLanded !== was.lastAttackLanded && now.lastAttackLanded === f.moveId;
  };
  if (mine && !mine.some(turnedTo)) return false;
  const others = [
    ...playerIndices.filter((j) => j !== victimIndex && j !== turned).map((j) => [j, "players"]),
    ...playerIndices.filter((j) => j !== turned).map((j) => [j, "followers"]),
  ];
  return !others.some(([j, group]) => {
    const now = frame[group]?.[j]?.post;
    const was = prev[group]?.[j]?.post;
    if (!now || !was || !(hitDamage(now, was) > 0.001)) return false;
    return !mine || mine.some((f) => Math.hypot(now.positionX - f.x, now.positionY - f.y) <= f.reach);
  });
}

// A swing already spent on the victim, out of a tie: a fighter fitted by its own move alone, every fit read at the
// state and counter its hitboxes stood at when the record last credited it with a hit on this victim, and its post at
// that very state and counter on every frame since -- frozen throughout, its script not run, so no hitbox re-made and
// no hit list cleared: the hitboxes that hit the victim then, holding them still. A hitbox hits a given fighter once
// (swingAlreadyHitVictim's notes, which move timing reads). The earlier hit is read off the victim's lastHitBy on its
// own frame, which neither harness masks; the Ice Climbers and throws are not read, as swingAlreadyHitVictim reads
// neither. Asked only of a tie, which is otherwise left open. That a frozen fighter's hitboxes keep the victims they
// hit, the script not running while the counter stands, is read off the counter (counterOneFrameOn's notes), not
// traced through the hitbox code.
// 20220620T133843 f2720: on f2719 a Marth's forward smash caught a Captain Falcon for 14.00, both freezing 7, the
// Marth's lastAttackLanded turning 56 to 10 and the Falcon's lastHitBy to him; on f2720 the Marth, still frozen on his
// counter 10, was hit into a damage state by a Fox's Firefox, which took the Falcon for 14.00 again, lastHitBy turning
// to the Fox. Exact damage fitted both, the Marth read off the frame before at his counter 10; his swing is the one that
// held the Falcon already (the inference exact-tie-landed's first build wrote beside f2720, built here as the review
// of 30 Oct 2026 asked, under its own name). First built on swingAlreadyHitVictim itself, which also counts a move
// spent across a single window and a fighter knocked into a damage state: re-asked in scratch (.cache/debug/
// buildDrev-scan.mjs, 30 Oct 2026), it turned a right answer wrong -- 20230104T213129 f8177, a Mario's up special
// landing again on a Captain Falcon at its counter 23, credited by the record on its counter 15 ten frames before and
// read as spent by its one window, a Sheik's fit left alone -- so the frozen counter is read here instead. Re-asked of
// this form, every answer row blinded as each harness blinds it (.cache/debug/buildDrev-scan.mjs, 30 Oct 2026): over
// 1,715 games of D:/Slippi/doubles (walk index 0 and 3 mod 6) 24 rows moved -- f2720 open to right, and 23 right
// answers to exact damage, the same player each (18 from move timing, 2 from the two-hit launch, one each from the item
// rule, the projectile rule and the contested signature); over every Captain Falcon or Ganondorf game (1,550) 16 (f2720
// again, 15 from move timing); over the second set (295 games) one from move timing; nothing turned wrong or open, f8177
// among them. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings, .cache/full-b1 against
// .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch alone,
// .cache/debug/attr-b1/join.txt): 1 open hit answered (20220620T133843 f2720) and 56 right answers moved to exact
// damage, the same player; nothing turned wrong or open. On by default; SDS_NO_EXACT_TIE_SPENT=1 turns it off.
function exactTieSpent() {
  return process.env.SDS_NO_EXACT_TIE_SPENT !== "1";
}
function tieFitSpent(frames, frameNumber, victimIndex, characterByIndex, j, by) {
  if (!by || !by.every((f) => f.group === "players" && f.swing)) return false;
  const name = infoFor(characterByIndex?.get(j))?.name;
  if (!name || name === "Ice Climbers") return false;
  // The latest earlier hit on this victim the record credits to this fighter, as swingAlreadyHitVictim finds it.
  let hitFrame = null;
  for (let t = frameNumber - 1; t > frameNumber - SPENT_LOOKBACK; t--) {
    const victim = frames[t]?.players[victimIndex]?.post;
    const victimBefore = frames[t - 1]?.players[victimIndex]?.post;
    if (victim && victimBefore && hitDamage(victim, victimBefore) > 0 && victim.lastHitBy === j) {
      hitFrame = t;
      break;
    }
  }
  const hitWith = hitFrame === null ? null : frames[hitFrame].players[j]?.post;
  if (!hitWith || THROW_STATES.includes(hitWith.actionStateId)) return false;
  return by.every(({ swing }) => {
    if (swing.state !== hitWith.actionStateId || swing.counter !== hitWith.actionStateCounter) return false;
    for (let u = hitFrame + 1; u <= swing.stateFrame; u++) {
      const post = frames[u]?.players[j]?.post;
      if (!post || post.actionStateId !== hitWith.actionStateId || post.actionStateCounter !== hitWith.actionStateCounter) return false;
    }
    return true;
  });
}

// A phantom hit's half damage lands as the freeze it started runs out (see
// resolveViaPhantomHit), and exact damage reads it on the frame that freeze
// began: the one player on an active frame of their move within reach there —
// a phantom doesn't freeze its attacker, so not necessarily frozen — or who
// connected there, whose move's damage times their stale factor, halved again
// on a held player, halves to exactly the damage taken. resolveViaPhantomHit
// stands aside when a player beside the victim froze on that frame, for the
// victim's own attack against a shield; a Falco's Shine that grazed a Sheik
// for a phantom 4.00 (8% halved) while it hit a Jigglypuff's shield, and one
// that grazed a Captain Falcon for 3.96 while it hit a Fox, were left open by
// it. Measured on the same 357 games: both went right, with nothing else
// changed on any slice.
function resolveViaPhantomExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || now.hitlagRemaining !== 0 || before.hitlagRemaining !== 1 || !(hitDamage(now, before) > 0)) return null;
  const damage = hitDamage(now, before);
  let start = frameNumber - 1;
  for (;;) {
    const cur = frames[start]?.players[victimIndex]?.post;
    const prev = frames[start - 1]?.players[victimIndex]?.post;
    if (!cur || !prev || prev.hitlagRemaining == null || start <= frameNumber - OWN_HITLAG_LOOKBACK) return null;
    if (freshHitlag(cur, prev)) break;
    start--;
  }
  const fits = phantomExactFits(frames, start, damage, victimIndex, playerIndices, characterByIndex);
  return fits?.size === 1 ? { index: [...fits][0], method: "exact-damage" } : null;
}

// Who could have landed a phantom hit's half of this damage on the frame its freeze began: the players on an
// active frame of their move within reach there, or who connected there, whose window's damage times their stale
// factor, halved (and halved again on a held player), is exactly the damage. Null where that frame carried damage
// of its own, which a phantom's freeze does not.
function phantomExactFits(frames, start, damage, victimIndex, playerIndices, characterByIndex) {
  const victimThen = frames[start].players[victimIndex].post;
  const victimBefore = frames[start - 1].players[victimIndex].post;
  // A freeze that began with damage of its own wasn't a phantom hit's.
  if (hitDamage(victimThen, victimBefore) > 0) return null;
  const held = inRange(victimBefore.actionStateId, HELD_RANGE) || inRange(victimThen.actionStateId, HELD_RANGE) || THROWN_STATES.includes(victimBefore.actionStateId);
  // The damages that can hit the victim's side (hitbox-ground-air): a phantom's freeze begins with no damage state, so
  // it is known here only for a held victim (victimSideAtHit).
  const side = sideForBoxes(victimThen, victimBefore);
  const fits = new Set();
  // Fits past the reach, kept aside for the sole-hitbox reading below (soleHitboxOut).
  const farFits = new Set();
  for (const otherIdx of playerIndices) {
    if (otherIdx === victimIndex) continue;
    const info = infoFor(characterByIndex?.get(otherIdx));
    const other = frames[start].players[otherIdx]?.post;
    if (!info || !other) continue;
    const dist = Math.hypot(other.positionX - victimThen.positionX, other.positionY - victimThen.positionY);
    for (let k = 0; k <= MOVE_TIMING_LOOKBACK && !fits.has(otherIdx); k++) {
      const past = frames[start - k]?.players[otherIdx]?.post;
      if (!past) continue;
      const connected = k === 0 && connectedThisFrame(frames, start, otherIdx) === true;
      if (!connected && !isOnHitFrame(info.name, past)) continue;
      const far = dist > Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(info.name, past.actionStateId) ?? 0);
      if (far && (!soleHitboxTipOn() || k !== 0)) continue;
      const moveId = moveIdOf(info.name, past.actionStateId);
      if (moveId === null || moveId === 1) continue;
      const damages = hitboxDamagesOn(info.name, past.actionStateId, past.actionStateCounter, side);
      if (!damages.length) continue;
      const holding = inRange(past.actionStateId, GRABBING_RANGE);
      const factors = [
        staleMoves.factor(frames, start, playerIndices, characterByIndex, otherIdx, moveId),
        staleMoves.factor(frames, start, playerIndices, characterByIndex, otherIdx, moveId, { beforeOwnAttack: true, stateFrame: start - k }),
      ].filter((f) => f !== null);
      if (damageFitsExactly(damage, damages, factors, 0.5 * (held && !holding ? HELD_DAMAGE_SCALE : 1), SMASH_MOVE_IDS.includes(moveId)) || phantomFloorFits(damage, damages, factors, held && !holding)) (far ? farFits : fits).add(otherIdx);
    }
  }
  // A thrown body's tip hit: the body's hitbox, THROWN_BODY_DAMAGE, is a hitbox like
  // any, credited to its thrower (resolveViaThrownBody), and a tip of it logs half its whole damage and lands it as the
  // freeze runs out (ftColl_80076ED8, ft/ftcoll.c at 79b13a3). 20250417T213122 f9387: a Marth's forward throw let a Marth
  // go on f9383 beside a shielding Jigglypuff, who froze 4 without damage, her record moving to the thrower -- a half of
  // 3 freezes 4 -- and 3.00 landed on her on f9387 as that freeze ran out, the record naming the thrower. The flyer's
  // own fighter is no candidate above: thrown, it is in no move. The thrower is throwerOf's: thrown within its lookback
  // and still fast enough to be a hitbox. Measured over the whole collection (SDS_EXPERIMENTS=thrown-body-phantom,
  // .cache/full-spc against .cache/full-ssnd, beside split-projectiles and sheik-chain-carry, each changed answer put to its
  // change), every answer compared: f9387 answered -- flinchless 3,481 / 0, 2 open -> 3,482 / 0, 1 open -- and no other
  // answer changed anywhere. SDS_NO_THROWN_BODY_PHANTOM=1 turns it off.
  if (process.env.SDS_NO_THROWN_BODY_PHANTOM !== "1") {
    for (const flyerIdx of playerIndices) {
      if (flyerIdx === victimIndex) continue;
      const flyer = frames[start].players[flyerIdx]?.post;
      if (!flyer || Math.hypot(flyer.positionX - victimThen.positionX, flyer.positionY - victimThen.positionY) > MOVE_HIT_FRAME_RADIUS) continue;
      const thrower = throwerOf(frames, start, flyerIdx, playerIndices);
      if (thrower == null || thrower === victimIndex || fits.has(thrower)) continue;
      if (damageFitsExactly(damage, [THROWN_BODY_DAMAGE], [1], 0.5 * (held ? HELD_DAMAGE_SCALE : 1), false)) fits.add(thrower);
    }
  }
  if (soleHitboxTipOn() && fits.size === 0 && farFits.size === 1) {
    const [who] = farFits;
    if (soleHitboxOut(frames, start, who, victimIndex, playerIndices, characterByIndex)) fits.add(who);
  }
  return fits;
}

// A tip past the reach, where its fighter's was the only hitbox that can have been out. A tip comes only from a hitbox
// meeting a hurtbox, tested against ftCommonData x7A8 -- in ftColl_80076ED8 for a fighter's hitbox, in ftColl_80077C60
// for an item's (ft/ftcoll.c, doldecomp/melee master 598987c; the code cited reads the same at 79b13a3); x7A8 is 0.01
// off PlCo.dat, read in scratch (.cache/debug/rch-channels-b-common.mjs; scripts/read-ftcommondata.mjs does not print
// it). Where coll_distance is under it, ftColl_80076ED8 logs half the hit's damage (at least 1), freezes the victim by
// that half, and writes nothing to the attacker's x1914, so the tip does not freeze its attacker;
// Fighter_procCollResolve (ft/fighter.c) counts x189C down and lands the half through ftColl_8007BE3C when it runs out
// with no knockback applied, with no freeze and no new launch. The reach the rule above reads (MOVE_HIT_FRAME_RADIUS,
// getMoveReach) is a body-to-body distance kept generous, not Melee's: a tip is at the exact contact limit of its
// hitbox and hurtbox, which only their bones place. So where nothing within reach fits and exactly one fighter past it
// does -- their hitbox on the freeze's own first frame (k 0 above), for the tip is logged in that frame's collision --
// that fighter is credited only where theirs is the only hitbox that can have been out then:
// - no item listed from the frame before it to the frame the half lands, and no Ice Climbers in the game (Nana's
//   hitboxes are not on Popo's posts);
// - every other fighter but the victim on no active frame of any move (isOnHitFrame) over the lookback; in no throw
//   (THROW_STATES), for not every throw's hitboxes have a window -- Mario's four have none, where most fighters' do
//   (getMoveHitFrameWindows, counted in the review's .cache/debug/rchrev-provenance-throwwin.mjs) -- and a thrower owns
//   the hitbox their victim's thrown script makes; not thrown, nor flying from a throw, within the lookback (the body's
//   hitbox, credited to its thrower: throwerOf, which knows the common throws and the Donkey Kong's cargo throws); not
//   a Kirby's star (KIRBY_STAR_STATES), whose hitbox the Kirby's code makes, no window covering it; and neither hurt
//   nor frozen afresh on that frame -- a fighter hit there may have had a hitbox out that the post does not show, every
//   fighter's Fighter_procAttackColl (priority 13) running before any Fighter_procCollResolve (14), as move timing's
//   window reads it, and Slippi recording the post after both (its post-frame hook at 0x8006DA34, inside
//   Fighter_procCamera by the decomp's config/GALE01/symbols.txt; read by the review of 30 Oct 2026);
// - and the victim neither held nor thrown, for the tests above skip the victim: a throw's or a thrown script's hitbox
//   on the victim itself, or a hold let go inside one frame (swungFromHold), would not be seen.
//
// 20250424T204135 f7209: a Falco took 4.00 with no freeze and no new launch, and nothing answered it. On f7204 a
// Ganondorf's uncharged down smash (PlGn.dat subaction 67, scripts/dump-subaction.mjs: hitboxes 0 and 1, 8 each, out on
// frames 19-22; on bones 12 and 13 by framedata-disc.json) took a Sheik for 8.00, freezing them both 5; on f7205 its
// front kick, frozen in place, froze the Falco 4 without damage, 33.3 units off, airborne in DownDamageD, his record
// moving to the Ganondorf; and half of 8 at 1.00 landed on f7209 as that freeze ran out. No item was listed, the Fox
// was in Wait and the Sheik in DamageFlyN. A scratch geometry reader, which poses the fighters off the disc's joints
// and animations (.cache/debug/rch-geometry-*; OUTSTANDING.md 2e, "The last three past the reach"), puts the kick's tip
// 0.0025 inside the Falco's left foot on f7205. The premise counted in scratch (.cache/debug/rch-channels-b-tips.mjs,
// every replay of both scored sets that carries the record, 30 Oct 2026), by the active-frame and the hurt-or-frozen
// tests alone: of 314 tips with no item listed and no Ice Climbers in the game, the record's fighter is the only one
// with a hitbox visibly out on 229, another fighter on 0, two or more on 84, and none on 1 -- 20261020T161913 f4337,
// the thrown Jigglypuff's TMarioThrowB 8 (PlMr.dat subaction 263), the Mario's, which no window covers (refused here,
// for any candidate but the Mario, by his throw, and for any but the Jigglypuff by the body he threw). Counted first in
// scratch (.cache/debug/rch-channels-b-walk.mjs, every hit of every game it can touch, blinded as each harness blinds,
// against .cache/answers-pkcd, answers-older-pkcd and answers-new-pkcd): f7209 the only answer changed. Without the
// hurt-or-frozen clause it also gave 20260715T160622 f1101 to a Sheik 89 units off -- a Samus's neutral aerial had
// tipped a Marth on the frame his down aerial hit her, and her post on that frame shows DamageAir -- a net 0; the
// clause was drawn from that one cost. The throw and held-victim refusals were added after the walk (30 Oct 2026, from
// .cache/debug/rch-critic-f4337.mjs), and the first frame and the star after the arm below, by the review of the build
// (.cache/debug/rchrev-*); each only narrows it. Measured
// (SDS_EXPERIMENTS=sole-hitbox-tip,held-landing,exact-launch-overrule, before the review's narrowings: the main
// collection in .cache/full-rch against .cache/full-pkcd, the second set in full-new-rch against full-new-pkcd and the
// older replays in .cache/precision-*-rch.txt against -pkcd.txt, every answer compared, each changed answer re-run
// under each switch alone, .cache/debug/attr-rch/join.txt): f7209 answered -- flinchless 3,482 / 0, 1 open -> 3,483 /
// 0, none open -- and no other answer changed anywhere. Made the default with the narrowings (.cache/full-rchd,
// full-new-rchd and precision-*-rchd.txt, identical to the experiment's arm answer for answer).
// SDS_NO_SOLE_HITBOX_TIP=1 turns it off.
function soleHitboxTipOn() { return process.env.SDS_NO_SOLE_HITBOX_TIP !== "1"; }
function soleHitboxOut(frames, start, who, victimIndex, playerIndices, characterByIndex) {
  const victimThen = frames[start]?.players[victimIndex]?.post;
  const victimBefore = frames[start - 1]?.players[victimIndex]?.post;
  if (!victimThen || !victimBefore) return false;
  if ([victimThen, victimBefore].some((p) => inRange(p.actionStateId, HELD_RANGE) || THROWN_STATES.includes(p.actionStateId))) return false;
  const landing = start + (victimThen.hitlagRemaining ?? 0);
  for (let f = start - 1; f <= landing; f++) if ((frames[f]?.items ?? []).length) return false;
  if (playerIndices.some((j) => infoFor(characterByIndex?.get(j))?.name === "Ice Climbers")) return false;
  for (const j of playerIndices) {
    if (j === who || j === victimIndex) continue;
    const info = infoFor(characterByIndex?.get(j));
    if (!info || throwerOf(frames, start, j, playerIndices) != null) return false;
    const now = frames[start]?.players[j]?.post;
    const was = frames[start - 1]?.players[j]?.post;
    if (now && was && (freshHitlag(now, was) || hitDamage(now, was) > 0)) return false;
    for (let k = 0; k <= MOVE_TIMING_LOOKBACK; k++) {
      const past = frames[start - k]?.players[j]?.post;
      if (past && (isOnHitFrame(info.name, past) || THROW_STATES.includes(past.actionStateId) || KIRBY_STAR_STATES.includes(past.actionStateId))) return false;
    }
  }
  return true;
}

// A phantom's half is at least 1. ftColl_80076ED8 (ft/ftcoll.c at 79b13a3) logs half the hit's damage, and 1 where that
// truncates to 0 on a hit that dealt any: `if (!((int) (temp_dmg = 0.5f * dmg)) && dmg) temp_dmg = 1`. So a phantom of any
// hit under 2 lands as exactly 1.00, which the exact half never fits. 20260810T202347 f8994: a Samus's up special froze
// a Sheik 3 without damage on f8991 as one of its 1-damage hits took a Fox, and 1.00 landed on the Sheik as her freeze
// ran out, the record naming the Samus; 20250425T185716 f8358: a Sheik's jab, 4, froze a Sheik a Peach held 3 without
// damage, and 1.00 landed as the freeze ran out -- the jab staled and halved for the hold, about 1.8, its half under 1.
// Measured over the whole collection (SDS_EXPERIMENTS=phantom-floor, .cache/full-pf against .cache/full-tsf, 20 Oct
// 2026), every answer compared: f8358 right and f8994 answered, both by exact damage; three labelled and one broken
// right answer moved to exact damage over the scoreable replays and two over the older ones, each to the same player;
// nothing anywhere turned wrong or open. SDS_NO_PHANTOM_FLOOR=1 turns it off.
function phantomFloorFits(damage, damages, factors, heldByAnother) {
  if (process.env.SDS_NO_PHANTOM_FLOOR === "1" || Math.abs(damage - 1) > EXACT_DAMAGE_TOLERANCE) return false;
  return damages.some((d) =>
    factors.some((f) => {
      const dealt = Math.fround(d * f) * (heldByAnother ? HELD_DAMAGE_SCALE : 1);
      return dealt > 0 && Math.trunc(0.5 * dealt) === 0;
    }),
  );
}

// A phantom's half landing on its own freeze's timer, which a later freeze has outrun. The half is applied when the
// freeze its phantom began runs out by that freeze's own count, not when the victim's hitlag reaches 0: where a
// second contact froze the victim again in between, the half lands partway through the new freeze, which
// resolveViaPhantomHit and resolveViaPhantomExactDamage, asking for hitlag 1 -> 0, never see. 20250420T222204
// f3516: a Falco froze 3 without damage on f3513 (a Ganondorf's up aerial), froze again, 4, on f3514, and took
// 2.49 on f3513 + 3 -- half of the up aerial's late 6 at 0.83 -- with 2 still to run. Measured before it was built
// (scripts/probe-phantom-timer.mjs, every scoreable replay, 20 Oct 2026): 20 damages land partway through a freeze
// exactly as an earlier damage-free freeze's own count runs out, every one with a later freeze in between; the
// record names whoever the game credited at that freeze's start on 16, somebody else on 3 -- two of them a start
// the game credited to nobody -- and none on 1. So: the damage-free freeze whose own count ends on this frame, a
// later one in between, and its start read as resolveViaPhantomExactDamage reads one (phantomExactFits).
//
// Measured over the whole collection (SDS_EXPERIMENTS=phantom-timer, 20 Oct 2026, .cache/full-pt against the default
// at 9187f53), every answer compared: flinchless 3,478 / 1, 4 open -> 3,481 / 0, 2 open -- section 2's last flinchless
// error fixed (20260805T214917 f11031, a Fox up smash's half on a shielding Falco, which move timing gave a Falco)
// and two open hits answered (f3516 above; 20260713T120109 f2321, the Marth forward aerial whose countdown-wide fix
// was measured and rejected, section 2); labelled, broken and every older range unchanged; 13 right answers moved
// here, each to the same player; nothing anywhere turned wrong or open. SDS_NO_PHANTOM_TIMER=1 turns it off.
const PHANTOM_TIMER_LOOKBACK = 12;
function resolveViaPhantomTimer(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_PHANTOM_TIMER === "1") return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  // Partway through a freeze: frozen before, still frozen, and not frozen afresh now.
  if (!now || !before || !(before.hitlagRemaining > 0) || !(now.hitlagRemaining > 0) || freshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0)) return null;
  let refrozen = false;
  for (let start = frameNumber - 1; start >= frameNumber - PHANTOM_TIMER_LOOKBACK; start--) {
    const cur = frames[start]?.players[victimIndex]?.post;
    const prev = frames[start - 1]?.players[victimIndex]?.post;
    if (!cur || !prev) return null;
    if (!freshHitlag(cur, prev)) continue;
    if (hitDamage(cur, prev) > 0) return null;
    if (start + cur.hitlagRemaining === frameNumber) {
      if (!refrozen) return null;
      const fits = phantomExactFits(frames, start, damage, victimIndex, playerIndices, characterByIndex);
      return fits?.size === 1 ? { index: [...fits][0], method: "phantom-timer" } : null;
    }
    refrozen = true;
  }
  return null;
}

// An item's tip hit, landing as the freeze it started runs out. An item's hitbox that only just reaches a
// hurtbox logs half the whole number of its staled damage -- halved first on a held victim -- at least 1
// where that whole number is not 0, and the damage is applied later (ftColl_80077C60, ft/ftcoll.c at
// 79b13a3: 0.5f * (float) (int) scaled_dmg). resolveViaPhantomHit and resolveViaPhantomExactDamage read a
// fighter's tip hit; this reads an item's, on the frame the freeze began: an item within EXACT_ITEM_RADIUS of
// the victim, its owner's own (spawnOf), not a needle stuck in the floor, whose figure (projectileDamages) at
// its owner's stale factor makes exactly the damage. Measured before it was built
// (scripts/probe-item-tip-hits.mjs, every scoreable replay, 15 Oct 2026): of 409 hits landing as a freeze
// that began without damage ran out, the formula fits an item of one owner on 5, the record's every time --
// three super missiles (5.00, 6.00, 5.50), a Sheik's Vanish (5.00) and a needle (1.50), 6.1 to 17.7 units
// off -- and another player's on none once a stuck needle is left out (a needle at rest fitted a Fox's
// 1.00, 20260626T183554 f6724). The probe left lasers out; the rule takes them, at projectileDamages' figure.
//
// Measured over the whole collection (SDS_EXPERIMENTS=item-tip, 15 Oct 2026, .cache/full-it against the default
// at 15a231b), every answer compared: flinchless 3,475 / 2, 8 open -> 3,478 / 1, 6 open -- the super missile
// over a Jigglypuff (20250420T135401 f6315) and the Sheik's Vanish (20250416T202436 f8720) answered, and an error
// fixed, a Falco laser fired 7.7 units from a Sheik who froze without damage and took 1.00 as the freeze ran
// out, which the contested signature had given another player (20250420T133604 f8297); labelled and broken
// unchanged. Replays 1-600 and 600-1700 one open hit answered each, 92,248 -> 92,249 and 171,060 -> 171,061;
// 3000-5356 unchanged. Every other answer that changed, ten, went to the same player by this rule; nothing
// anywhere turned wrong or open. SDS_NO_ITEM_TIP=1 turns it off.
function itemTipOn() {
  return process.env.SDS_NO_ITEM_TIP !== "1";
}
// The item tip rule given the phantom rule's refreeze clause (resolveViaPhantomHit, SDS_NO_PHANTOM_REFREEZE): the tip's
// half landing on the frame its freeze runs out though the victim's own attack lands on that frame and freezes them
// again -- hitlag 1 the frame before, frozen afresh now, and their own attack landed (ownAttackLanded) -- where the
// rule asked the freeze to reach 0. Fighter_procCollResolve (ft/fighter.c at doldecomp master 598987c; the working copy
// .cache/debug/pkf-bolt-decomp/fighter.c is identical to it), read by the residue investigation of 30 Oct 2026 and
// re-read by its verification and review, counts x189C down and lands the half (ftColl_8007BE3C) where it reaches 0
// with no knockback applied, and only then picks the frame's hitlag by an else-if chain -- knockback applied, then a
// tip (x18a0), a shield hit (x19A4), int_value, then the lander's own x1914, the largest whole damage it dealt
// (ftColl_80076ED8, ft/ftcoll.c), and last x1924 and the reflect, absorb and hurtbox-detect callbacks: so the half
// lands on its count even as the victim's own landing sets the frame's freeze. A knockback hit on the victim on the
// frame keeps the half from landing -- the countdown, run first, lands it only where no knockback was applied, and the
// knockback branch then zeroes x189C (fighter.c at 598987c) -- and its freeze, the chain's first branch, is x183C, the
// largest whole damage of the frame's hits (ftColl_80076640), no more than the frame's damage taken, times 1.5 at most
// where electric and less crouched. So a trade on the freeze's last frame, the other fighter's hit the tip's figure, meets every other
// test, and the clause asks the freeze to be longer than the frame's damage, whole and electric, could give: longer can
// only be the victim's own x1914. (x1964, set where a hit meets a shield, raises a freeze too; a knockback freeze it
// lengthened would pass, which this does not read.) The guard is the review's of 30 Oct 2026
// (.cache/debug/rev-F-guards.mjs, REV_G1); the phantom clause does not ask it. The second set's 20261029T224333 f6289:
// a Falco's laser passed a Sheik's back aerial on f6286, and she froze 3 without damage, lastHitBy turning to the
// Falco; on f6289 1.00, half the laser's 3 at 0.78 truncated to 2, landed as her back aerial took the Falco for 9.10,
// her hitlag reading 6, her own landing's of 9 -- longer than the 4 a whole 1, electric, gives -- where the rule asked
// 0, the record naming the Falco -- open, the second set's one open flinchless hit. That it was the laser's last hitbox
// at the edge of her hurtbox was posed by hand in scratch (.cache/debug/opF-tipgeo.mjs), the beam stretch's effect on
// the hitbox's size unread -- 0.011 inside at a size of 1.17, 2.35 deep at 3.51 -- so the reading rests on the record
// and the decomp, not that geometry. Read by that investigation (group F, OPF_TIP in .cache/debug/opF-ra.mjs) and
// verified. Counted in scratch as thrownBodyNana's note says, alone on every hurt hit at hitlag 1 the frame before and
// frozen afresh now, 10,319 of them, not by the harness: this alone changed 2 answers -- f6289 answered, and
// 20220703T152808 f4774 moved here from the item rule, the same player, frozen 5 for a tip of 1.00, past the 4 the
// guard allows a knockback hit -- and nothing turned wrong or open. Without the guard it moved 20230118T170956 f1946
// here from the trade rule too, the same player: frozen 3 with 1.50 taken, which a knockback hit of 1 gives; with it
// the trade rule answers as before. Measured by the harness (SDS_EXPERIMENTS with the fifteen other build-1 readings,
// .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed answer re-run under each switch
// alone, .cache/debug/attr-b1/join.txt): 1 open hit answered, the second set's 20261029T224333 f6289; nothing else
// changed. On by default; SDS_NO_ITEM_TIP_REFREEZE=1 turns it off.
function itemTipRefreeze() {
  return process.env.SDS_NO_ITEM_TIP_REFREEZE !== "1";
}
/** What an item's tip hit logs for a figure at a stale factor: half the whole number, at least 1. */
function itemTipDamage(base, factor, scale) {
  const whole = Math.trunc(Math.fround(Math.fround(base * factor) * scale));
  const half = Math.fround(0.5 * whole);
  return Math.trunc(half) === 0 && whole !== 0 ? 1 : half;
}
function resolveViaItemTipHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (!itemTipOn()) return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  // Or the freeze running out on a frame the victim's own attack lands and freezes them again, as the phantom rule
  // reads it, frozen longer than any knockback hit of the frame's damage could freeze them (itemTipRefreeze).
  const refreeze =
    itemTipRefreeze() &&
    !!now &&
    !!before &&
    before.hitlagRemaining === 1 &&
    freshHitlag(now, before) &&
    ownAttackLanded(frames, frameNumber, victimIndex, playerIndices) &&
    now.hitlagRemaining > hitlagForWhole(Math.trunc(hitDamage(now, before) + EXACT_DAMAGE_TOLERANCE), true, false);
  if (!now || !before || (now.hitlagRemaining !== 0 && !refreeze) || before.hitlagRemaining !== 1 || !(hitDamage(now, before) > 0)) return null;
  const damage = hitDamage(now, before);
  let start = frameNumber - 1;
  for (;;) {
    const cur = frames[start]?.players[victimIndex]?.post;
    const prev = frames[start - 1]?.players[victimIndex]?.post;
    if (!cur || !prev || prev.hitlagRemaining == null || start <= frameNumber - OWN_HITLAG_LOOKBACK) return null;
    if (freshHitlag(cur, prev)) break;
    start--;
  }
  const victimThen = frames[start].players[victimIndex].post;
  const victimBefore = frames[start - 1].players[victimIndex].post;
  if (hitDamage(victimThen, victimBefore) > 0) return null;
  const held = inRange(victimBefore.actionStateId, HELD_RANGE) || inRange(victimThen.actionStateId, HELD_RANGE) || THROWN_STATES.includes(victimBefore.actionStateId);
  const items = new Map();
  for (const item of [...(frames[start - 1]?.items ?? []), ...(frames[start]?.items ?? [])]) if (!items.has(item.spawnId)) items.set(item.spawnId, item);
  const owners = new Set();
  for (const item of items.values()) {
    const owner = item.owner;
    if (owner == null || owner === victimIndex || !playerIndices.includes(owner) || owners.has(owner) || isStuckNeedle(item) || isProp(item)) continue;
    // Or a laser whose beam reached the victim, though its position is past EXACT_ITEM_RADIUS: the beam trails behind
    // it (inLaserBeam). 20261001T193008 f4263: a Falco's laser passed under a rising Jigglypuff's head, she froze 3
    // without damage, the record turning to the Falco, and 1.00 -- half its 2 -- landed as the freeze ran out, the laser
    // 34 units off by its position and going on. Counted first, the rule alone on every hurt victim of the scoreable
    // replays and the second set (.cache/debug/tip-beam.mjs, 24 Oct 2026): three open hits answered, every one the
    // record's, and no answer turned wrong. Measured (SDS_EXPERIMENTS=tip-beam, beside the phantom rule's two readings,
    // .cache/full-ptx against .cache/full-sbx, every answer compared, each changed answer re-run under each alone): f4263
    // answered, and a right answer moved here from the contested signature, the same player (20250420T133919 f6946, a
    // flinchless hit); nothing anywhere turned wrong or open. SDS_NO_TIP_BEAM=1 turns it off.
    const beam = process.env.SDS_NO_TIP_BEAM !== "1" && LASER_LAST_HITBOX[item.typeId] != null && inLaserBeam(frames, start, item, victimBefore);
    if (!beam && Math.hypot(item.positionX - victimThen.positionX, item.positionY - victimThen.positionY) > EXACT_ITEM_RADIUS) continue;
    const info = infoFor(characterByIndex?.get(owner));
    if (!info) continue;
    const spawn = staleMoves.spawnOf(frames, start, playerIndices, characterByIndex, item.spawnId);
    if (!spawn || spawn.owner !== owner) continue;
    let bases = projectileDamages(info.name, item.typeId, spawn.moveId, item);
    if (!bases) continue;
    let factors = [
      staleMoves.factorAt(frames, spawn.frame, start, playerIndices, characterByIndex, owner, spawn.moveId),
      staleMoves.factor(frames, start, playerIndices, characterByIndex, owner, spawn.moveId),
    ].filter((f) => f !== null);
    const pillar = pillarFigure(frames, start, item, spawn, factors, playerIndices, characterByIndex, owner);
    if (pillar) {
      bases = pillar.figures;
      factors = pillar.factors;
    }
    const scale = held ? HELD_DAMAGE_SCALE : 1;
    if (bases.some((base) => (bombUnstaled(item) ? [...factors, 1] : factors).some((factor) => Math.abs(itemTipDamage(base, factor, scale) - damage) <= EXACT_DAMAGE_TOLERANCE))) owners.add(owner);
  }
  return owners.size === 1 ? { index: [...owners][0], method: "item-tip" } : null;
}

/** The player the game's attack-instance record names as having hit the victim on this frame, or null. */
export function attackerByInstance(frames, frameNumber, victimIndex, playerIndices) {
  const instance = frames?.[frameNumber]?.players[victimIndex]?.post?.instanceHitBy;
  if (!instance) return null;
  const { fighters, items } = instanceIndex(frames, playerIndices);
  // A fighter's own instance names them. An item only inherits one, and keeps
  // it when it passes to a new owner — a Fox laser caught in Mr. Game &
  // Watch's bucket — so an item's owner answers only for an instance no
  // fighter ever carried. Over 1,057 replays recorded by 3.18 and 3.19, the
  // only two instances carried by two players were exactly that.
  //
  // Some instances are carried by nobody at all, and no amount of looking
  // harder finds them: the index above already reads every frame of the game.
  // Melee numbers attacks from one counter (plAttack_80037B08), so an id can
  // be handed out and then never appear in a frame's snapshot — the fighter's
  // instance moved on again within the same frame, or it belonged to a
  // projectile that hit on the frame it was fired and so never reached the
  // item list at all. In Game_20250412T204644 a Fox took 6% from instance
  // 2625, which nothing in the replay ever carries, while 2624 and 2626 sit
  // on two different players. lastHitBy names the attacker there plainly, and
  // the rules follow it; it is only this record that cannot say. Measured
  // through scripts/check-damage-totals.mjs, where it is 46 damage in 357
  // games that the record leaves unattributed and the stats attribute: 0.01%.
  const carriers = fighters.get(instance) ?? items.get(instance);
  return carriers?.size === 1 ? [...carriers][0] : null;
}

// How far either side of the damage to look for the attacker's own record of
// having landed it. One frame: the damage and the record can be a frame
// apart, and widening it past that only lets more players qualify.
const SIGNATURE_WINDOW = 1;

/**
 * Did this player's own frame say they connected with something?
 *
 * Every other rule here reads the victim and ranks the players around them.
 * This reads the other side of the same event: Melee writes to the attacker
 * too when a hitbox lands, moving lastAttackLanded, freezing them, and
 * ticking their combo counter.
 *
 * A freeze only counts when they took no damage themselves, because being hit
 * freezes you as well — and in doubles so does having somebody you are holding
 * hit by a third party, which is what made a holder look like an attacker for
 * most of the time this was being worked out. Nor does one in a state a hit on
 * their shield puts them in (shieldHitState, below): a shield that is hit
 * freezes whoever holds it up, unhurt, with nothing of theirs landed.
 */
// A fresh freeze on a shield is the shield's, not a landing. A hit on a shield puts its damage in the shielder's x19A4
// (ftColl_80076CBC for a fighter's hitbox, ftColl_80077688 for an item's, ft/ftcoll.c at 79b13a3), and
// Fighter_procCollResolve (ft/fighter.c) reads it in the branch after the damage taken: it calls the shield's hit
// callback, or ftCo_80098B20 where the shield broke, and freezes the shielder by ftCommon_CalcHitlag on x19A4 -- with
// no damage taken and no hitbox of theirs out. The callback, ftCo_80092E50 (ftCo_Guard.c), puts them in GuardSetOff,
// inside GUARD_RANGE, or a Yoshi in his own GuardDamage, 344 (ftYs_Shield_8012C600, ftyoshiguard.c; his guard states,
// 341-345, in src/data/special-states.json); a break puts them in ShieldBreakFly, 205 (ftCo_ShieldBreakFly.c).
// connectedThisFrame already refuses the guard states for this (ownFreezePossible); the signature did not.
// 20220426T131750 f4718 (replays 3000-5356, scored by lastHitBy): a Captain Falcon's back aerial, still clean, and a
// Sheik's traded at 30.19 units, past the radius of the trade rule, exact damage and move timing; the Falcon was hurt
// on the frame and his lastAttackLanded stood (his last victim still his teammate Peach, the same move), so he showed
// nothing, and the one signature in the window was the Sheik's teammate Jigglypuff's shield, hit on the frame -- Guard
// to GuardSetOff, a fresh freeze of 5, unhurt. The contested signature named her; without it the launch rule names the
// Falcon, as lastHitBy does. 20220327T010253 f197 is the same, a Fox's shield-stun freeze (Guard to GuardSetOff, 4,
// unhurt) read as his landing. Measured in scratch by the residue investigation of 28 Oct 2026
// (.cache/debug/wf-f4718-ra-guard.mjs, GUARD_RANGE alone, the 981 hits able to reach this rule in .cache/answers-ptxd,
// answers-older-ptxd and answers-new-ptxd re-resolved blinded by wf-f4718-net.mjs; checked by wf-f4718-ref-walk.mjs
// over the 975 such hits of the shtx sets, and by wf-f4718-cost-walk.mjs over every hit beside a body the two readings
// differ on, in the scored replays, the second set and four 300-replay slices of the older ones), not by the harness:
// f4718 wrong to right, by the launch rule; 20220602T173530 f685 (replays 3000-5356) and 20220701T210727 f1652 (replays
// 0-600) open to right; f197 wrong to open, the launch rule not answering there; 20261022T193049 f4476 (the second
// set) a right answer moved from the launch rule to the contested signature, the same player, a Nana's shield freeze
// gone; nothing right lost, nothing turned wrong. The wider gate, ownFreezePossible, turned a right answer open there
// (20220423T224141 f10153, a Jigglypuff knocked out of her pummel, frozen 3 unhurt, a real landing). ShieldBreakFly
// and Yoshi's guard states are beyond that copy, added for the same branch of Fighter_procCollResolve, as the refuting
// check of that investigation found GUARD_RANGE missed them; no fresh unhurt freeze in either fell in the window of any
// of those 975 hits (wf-f4718-ref-walk.mjs). Counted in scratch for the port (.cache/debug/port-yoshi.mjs and
// port-break.mjs, 29 Oct 2026), the freezes are there: of the 377 fresh unhurt freezes a Yoshi showed in his guard
// states over the 81 Yoshi games of both sets, 376 were in GuardDamage; of 12 entries to ShieldBreakFly over the first
// 2,000 replays and the second set's Yoshi games, 8 froze afresh, unhurt, 4 to 12 frames, and 4 froze nothing (a shield
// run down rather than hit, a guess). Not read: a clank's freeze (ReboundStop, 237) still counts, though by
// ownFreezePossible's comment two attacks that collide freeze both players without either landing (20221203T002146
// f6824 and 20221217T230039 f7639, clank freezes by the investigation's frame dumps, which only the wider gate
// answered); and connectedThisFrame and ownFreezePossible refuse neither ShieldBreakFly nor a Yoshi's guard states.
// Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (the rx28 arm against
// shtx: .cache/full-rx28, full-new-rx28 and precision-*-rx28.txt, both scored sets and the older replays), every
// changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt, and guard-not-landing.json beside it for
// this reading's answers alone): alone it changed the five answers the copy had -- f4718 wrong to right, by the launch
// rule; f685 and f1652 open to right, by the contested signature; f4476's right answer moved from the launch rule to
// the contested signature, the same player; and f197 wrong to open, which with every reading on is right by exact
// damage instead, the climbers' stale table holding Nana's pushes (climber-instances, src/staleMoves.mjs). So none of
// the 768 changed answers is owed to ShieldBreakFly or Yoshi's guard states, inferred from these five being the copy's
// own; with all on, nothing anywhere turned wrong or open. SDS_NO_GUARD_NOT_LANDING=1 turns it off.
const SHIELD_BREAK_FLY_STATE = 205; // ShieldBreakFly, ftCo_80098B20
const YOSHI_GUARD_RANGE = [341, 345]; // his GuardOn to his second GuardOn, GuardDamage 344 among them
function shieldHitState(state, characterName) {
  return inRange(state, GUARD_RANGE) || state === SHIELD_BREAK_FLY_STATE || (characterName === "Yoshi" && inRange(state, YOSHI_GUARD_RANGE));
}

/** The signature on one body: did this fighter just land something? */
function bodyLandedSomething(now, before, characterName) {
  if (!now || !before) return false;
  const tookDamage = (now.percent ?? 0) - (before.percent ?? 0) > 0;
  if (now.lastAttackLanded !== before.lastAttackLanded && now.lastAttackLanded) return true;
  if (!tookDamage && (now.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0) && !(process.env.SDS_NO_GUARD_NOT_LANDING !== "1" && shieldHitState(now.actionStateId, characterName))) return true;
  return (now.currentComboCount ?? 0) > (before.currentComboCount ?? 0);
}

function landedSomething(frames, frameNumber, playerIndex, characterName) {
  for (let k = frameNumber - SIGNATURE_WINDOW; k <= frameNumber + SIGNATURE_WINDOW; k++) {
    if (bodyLandedSomething(frames?.[k]?.players?.[playerIndex]?.post, frames?.[k - 1]?.players?.[playerIndex]?.post, characterName)) return true;
    // A player slot can be two fighters. The climbers report Popo in the
    // player's post frame and Nana in the follower's, she attacks on her own,
    // and the game credits the slot for what she lands -- so a rule that reads
    // only the player's post frame is reading the wrong climber whenever the
    // hit was hers. Over the first 600 replays 5 of the 39 remaining wrong
    // answers are a hit the game credits to a climbers slot.
    if (bodyLandedSomething(frames?.[k]?.followers?.[playerIndex]?.post, frames?.[k - 1]?.followers?.[playerIndex]?.post, characterName)) return true;
  }
  return false;
}

/** How far back to look for who a player's live combo is with. */
const COMBO_LOOKBACK = 90;

/**
 * Is this player's running combo with this victim?
 *
 * The combo victim the game keeps (x2094) is not in the replay, so it is
 * found the way everything else here is: the last frame this player showed
 * they landed something is the last hit they took credit for, and whoever
 * took damage on that frame is who their combo is with.
 */
function comboIsWith(frames, frameNumber, playerIndex, victimIndex) {
  for (let k = frameNumber - 1; k >= frameNumber - COMBO_LOOKBACK; k--) {
    const now = frames?.[k]?.players?.[playerIndex]?.post;
    const before = frames?.[k - 1]?.players?.[playerIndex]?.post;
    if (!now || !before) continue;
    const landed = (now.lastAttackLanded !== before.lastAttackLanded && now.lastAttackLanded) || (now.currentComboCount ?? 0) > (before.currentComboCount ?? 0);
    if (!landed) continue;
    const theirs = frames[k]?.players?.[victimIndex]?.post;
    const theirsBefore = frames[k - 1]?.players?.[victimIndex]?.post;
    if (!theirs || !theirsBefore) return false;
    return (theirs.percent ?? 0) - (theirsBefore.percent ?? 0) > 0;
  }
  return false;
}

/**
 * The last resort: if exactly one other player's own frame says they landed
 * something, it was them.
 *
 * This is deliberately the weakest rule here and deliberately the last one
 * asked, because it is only ever better than nothing. Asked as a rule of its
 * own over the 357 tuning games it is right on 99.43% of the 89.6% of hits
 * where exactly one player shows a signature — which is as good as everything
 * above it put together, and not better: on those same hits the rules score
 * 99.46%, and letting this override them costs 349 right answers to win 10.
 * Against each rule individually it loses too, exact damage by 55, throws by
 * 26, releases by 24.
 *
 * Where it wins is where there is nothing to lose to. Of 300 hits over those
 * games that every rule above declined, it names the attacker on 279, and it
 * cannot break an answer that was never given. It carries its own method name
 * so that anything reading these stats can tell a hit that was worked out
 * from one that was merely the only player who could have thrown it.
 *
 * It has one blind spot and the decomp names it exactly. ftColl_800763C0
 * writes the attacker's side of a hit only when they have no combo victim yet
 * or the person they hit is the combo victim they already had; otherwise it
 * writes nothing, and ftColl_800764DC holds that victim until the victim's own
 * combo timer runs out. So an attacker already working on one player leaves no
 * trace when they hit another, which in doubles happens constantly. Over 17
 * games, of 218 hits whose true attacker showed nothing at all, 213 had a live
 * combo count. This rule cannot see those, and where it answers anyway it can
 * answer with the wrong player.
 */
/**
 * Whoever threw this player, if they are in the air because somebody threw
 * them and it can be said who.
 *
 * A thrown fighter is a projectile with a body: when it lands on somebody the
 * collision freezes both of them, and the thrown player takes no damage from
 * it. That is precisely the shape landedSomething reads as having connected --
 * fresh hitlag without damage -- so a flying body looks like an attacker, and
 * the signature rule credited it. The game credits the thrower.
 *
 * PAIRS already holds the mapping, each thrown state against the throw states
 * that produce it, Donkey Kong's cargo throws included.
 */
// How far back a tumbling body may have been thrown. The bound that does the
// work is not this one but the walk itself, which stops the moment the body
// stops flying or is touched by anything; this is only a sanity limit.
const TUMBLE_LOOKBACK = 150;

function throwerAt(frames, t, flyerIdx, victimIndex, playerIndices) {
  const pair = PAIRS[frames?.[t]?.players?.[flyerIdx]?.post?.actionStateId];
  if (!pair) return undefined;
  const throwers = playerIndices.filter((i) => {
    if (i === flyerIdx || i === victimIndex) return false;
    const other = frames[t]?.players?.[i]?.post;
    return !!other && pair.attackerStates.includes(other.actionStateId);
  });
  return throwers.length === 1 ? throwers[0] : null;
}

// A body swung from a hold: a back throw begun and cut short inside one frame. A throw's victim plays the thrower's
// own script for the thrown state, its hitbox owned by the thrower, and runs that script's frame 0 at once
// (ftCo_Thrown.c ftCo_800DE3FC at 79b13a3: Fighter_ChangeMotionState, fighter.c, with the thrower as arg3, which reads
// the script off the thrower's table and sets x1064_thrownHitbox.x134.owner through ftColl_8007B8CC, ftcoll.c; then
// ftAnim_8006EBA4, which calls ftAction_80073240). Six characters' thrown-back scripts make a hitbox there: subaction
// 263, T<thrower>ThrowB, hitbox 0, 8 at 361, growth 100, base 20, out to the end -- Mario's, Luigi's (TMarioThrowB),
// Dr. Mario's, the climbers', Mewtwo's and Mr. Game & Watch's (src/data/framedata-disc.json; scripts/dump-subaction.mjs
// on PlDr.dat 263), and no other fighter's 262-265. Its hit is logged to the owner (ftColl_80076ED8), and the flyer's
// own lastAttackLanded turns to the thrown state's move id, 1, FtMoveId_Default (ftColl_8007891C in ftcoll.c, into
// ftColl_800763C0 in ft_0763.c). A held fighter has no hitbox of its own -- the capture states are entered with no
// thrower as arg3 (ftCo_CapturePulled.c among them), and none of their scripts, 251-257, makes one in
// framedata-disc.json -- so one held the frame before whose lastAttackLanded turns to 1 landed a swing; but a throw
// cut short on the frame it began shows in no post, so throwerAt has nothing to read. 20221226T152005 f996: a Dr. Mario
// began a back throw of a Falco (her pre-frame ThrownB, her facing turned to his) as a Mario's down smash hit her
// for 7.20, held, and the hold let them go (ftCo_8008EC90), her into DamageN3 and him into DamageN1 (ftCo_800DE2F0);
// her body hit the Mario for 8.00, freezing 5, his launch the hitbox's to float precision and his lastHitBy the Dr.
// Mario's, and the landed signature gave it to the Falco. An item of the flyer's can write a 1 as well
// (ftColl_8007646C, on an item carrying attack id 1: it_8027B0C4, it_8027B1F4 in it_279C.c), so the victim is asked
// for the swing's own 8 -- 4 held, halved -- and the freeze of that one hit. The holder is read among the players, so
// a Nana holding the frame before is one they cannot place: there the rule names nobody, and the hit goes on as it
// would without it, unless the one holder the players show is her own climbers' index, which the credit shares (the
// review of 29 Oct 2026 found, reading the code, that a lone other player in a holding state, holding somebody else or
// only grabbing, would be named where a Nana held; by the census below no frame of either collection has that shape).
// Kirby's swallow, 8 at 70, is no hold this reads. Measured in scratch by the residue investigation of 28 Oct 2026,
// before that review and without the damage and freeze asked here, which f996 passes (patched copies
// .cache/debug/wf-f996-ra.mjs and wf-f996-cost-ra.mjs; every replay of both sets with one of the six walked by
// wf-f996-held-lal1.mjs and wf-f996-cost-pop.mjs), not by the harness: 40 frames where a held fighter's
// lastAttackLanded turns to 1, 39 of them a back throw its flyer's post shows, which throwerAt settles first; of the
// 7,013 hits on the 36 replays holding one, re-resolved blinded, one answer changed, f996 fixed, and nothing turned
// wrong or open. Measured by the harness with the other readings of that investigation, all 28 switches on together
// (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
// under each alone (.cache/debug/attr-rx28/join.txt), before the review's change -- which by those 40 frames alters
// no answer in either collection, f996 the one past throwerAt and no Ice Climbers in its game: f996 fixed over
// replays 600-1700, scored against lastHitBy, the contested signature's Falco to the thrown signature's Dr. Mario,
// and of the 768 answers the 28 changed the only one this gives alone; with the 28 nothing anywhere turned wrong or
// open. The defaults with the review's change (.cache/full-rxd against .cache/full-rx28, every answer compared)
// moved nothing it reaches. SDS_NO_SWUNG_FROM_HOLD=1 turns it off.
const SWING_THROWERS = new Set(["Mario", "Luigi", "Dr. Mario", "Mewtwo", "Mr. Game & Watch", "Ice Climbers"]);
const SWING_BODY_DAMAGE = 8;
function swungFromHold(frames, frameNumber, flyerIdx, victimIndex, playerIndices, characterByIndex) {
  const now = frames?.[frameNumber]?.players?.[flyerIdx]?.post;
  const was = frames?.[frameNumber - 1]?.players?.[flyerIdx]?.post;
  if (!now || !was || !inRange(was.actionStateId, HELD_LINKED) || now.lastAttackLanded !== 1 || was.lastAttackLanded === 1) return null;
  const holdingAt = (group, i) => inRange(frames[frameNumber - 1]?.[group]?.[i]?.post?.actionStateId ?? -1, HOLDING_LINKED);
  let holders = playerIndices.filter((i) => i !== flyerIdx && holdingAt("players", i));
  if (holders.length > 1) holders = disambiguateByGrabProximity(holders, frames[frameNumber - 1], flyerIdx);
  // A Nana holding is a holder the players cannot place: unless the one holder they show is her own index, the rule
  // names nobody rather than a player who may be holding someone else, or only grabbing (the review of 29 Oct 2026).
  if (playerIndices.some((i) => i !== flyerIdx && holdingAt("followers", i) && !(holders.length === 1 && holders[0] === i))) return null;
  if (holders.length !== 1 || holders[0] === victimIndex || !SWING_THROWERS.has(infoFor(characterByIndex?.get(holders[0]))?.name)) return null;
  const vNow = frames[frameNumber].players?.[victimIndex]?.post;
  const vWas = frames[frameNumber - 1].players?.[victimIndex]?.post;
  if (!vNow || !vWas || !freshHitlag(vNow, vWas)) return null;
  const held = inRange(vWas.actionStateId, HELD_LINKED) || THROWN_STATES.includes(vWas.actionStateId);
  const body = SWING_BODY_DAMAGE * (held ? HELD_DAMAGE_SCALE : 1);
  if (Math.abs(hitDamage(vNow, vWas) - body) > EXACT_DAMAGE_TOLERANCE) return null;
  return vNow.hitlagRemaining === hitlagForWhole(body, false, freezeCrouched(vNow, vWas)) ? holders[0] : null;
}

function throwerBehind(frames, frameNumber, candidateIdx, victimIndex, playerIndices, characterByIndex) {
  const post = frames?.[frameNumber]?.players?.[candidateIdx]?.post;
  if (!post) return undefined;
  // Still in the throw itself.
  const inThrow = throwerAt(frames, frameNumber, candidateIdx, victimIndex, playerIndices);
  if (inThrow !== undefined) return inThrow;
  // Or swung from a hold, the throw begun and cut short inside this frame (swungFromHold).
  if (process.env.SDS_NO_SWUNG_FROM_HOLD !== "1") {
    const swung = swungFromHold(frames, frameNumber, candidateIdx, victimIndex, playerIndices, characterByIndex);
    if (swung != null) return swung;
  }

  // Or long out of it and still flying. A thrown body keeps hitting people
  // after the throw state ends: it spends the rest of its flight in the
  // ordinary tumble states, and the game goes on crediting the thrower. One
  // measured case is 36 frames past release -- held, thrown upward, then 36
  // frames of tumble before the body caught a bystander for 6% -- which is
  // past THROWN_COLLISION_LOOKBACK, so resolveViaThrownCollision had given up
  // on it and the signature named the body.
  //
  // What makes this safe is not the frame count but the walk: it stops the
  // moment the body stops flying, and it only succeeds if it gets all the way
  // back to a throw with exactly one player performing it. A body that got
  // into the air any other way leaves the tumble states on the way back and
  // the walk gives up.
  //
  // It deliberately does not stop when the body takes damage. A throw damages
  // the player it releases -- 24.92% to 34.93% across one of these -- so
  // refusing a flight that took damage refused the throw's own, which is what
  // made the first version of this fire on nothing at all.
  if (!inRange(post.actionStateId, DAMAGE_RANGE)) return undefined;
  const before = frames?.[frameNumber - 1]?.players?.[candidateIdx]?.post;
  // Only a body that froze on contact without being damaged: that freeze is
  // the collision, and it is the whole of what the signature rule saw.
  if (!before || hitDamage(post, before) > 0 || !freshHitlag(post, before)) return undefined;
  for (let t = frameNumber - 1; t >= frameNumber - TUMBLE_LOOKBACK; t--) {
    const then = frames?.[t]?.players?.[candidateIdx]?.post;
    if (!then) return undefined;
    const thrower = throwerAt(frames, t, candidateIdx, victimIndex, playerIndices);
    if (thrower !== undefined) return thrower;
    if (!inRange(then.actionStateId, DAMAGE_RANGE)) return undefined;
  }
  return undefined;
}


// ---- the launch channel ---------------------------------------------------
//
// Everything above reads the ATTACKER's side of a hit: whether they froze, how
// far away they stood, what their move could have dealt. The replay also records
// the VICTIM's side of the result, and nothing here used it. Melee's knockback is
// closed form, every parameter is on the disc beside each hitbox's damage, and
// the victim's weight is a constant, so a candidate's move predicts how fast the
// victim should have been launched -- and post.selfInducedSpeeds says how fast
// they were. See src/knockback.mjs for the formula and the two things measurement
// settled about which damage and percent it takes.
//
// Two conditions, both measured rather than assumed
// (scripts/probe-launch-speed.mjs, scripts/probe-launch-discriminates.mjs):
//
//  - Read it only where a hitbox demonstrably froze this victim. A hit freezes
//    both sides, so a victim with no hitlag was not hit by an ordinary hitbox and
//    the vector on record is an earlier hit's, mid-decay. The formula fits 91.07%
//    of the frozen hits and 0.00% of the 74 unfrozen ones. That is also why
//    10,970 Fox laser hits read as a 90-degree launch: the laser is flinchless,
//    and attackX decays to zero before attackY does.
//  - Ask the damage as a second constraint on the same hitbox. Over 200 replays
//    it cut the hits where the sole fitting player is the WRONG one from 152 to
//    78, while raising the right ones from 21,751 to 21,830 -- better on both
//    counts, because it also breaks ties the speed alone left standing.
//
// Two mechanics the residue named, both of which matter because a rule reading
// this treats "your move cannot have produced this launch" as "your move did not
// land", so every systematic miss is a false veto waiting to happen. A crouching
// victim takes two thirds of the knockback, and a launch sheds 0.051 a frame once
// the victim moves, so a record written after one frame of that is short by a
// fixed amount -- which is why the misses cluster at 0.67 and again between 0.93
// and 0.98, the second band getting worse the smaller the launch. Together they
// take the fit from 89.10% to 91.21%, and to 92-95% across every launch size
// among the hits where the victim froze.
//
// What this is NOT is a way to name an attacker outright. Where exactly one
// player's move fits, that player is the one the game names 99.64% of the time,
// and the rules here are already right on 99.95% of labelled hits: a signal
// weaker than the chain cannot lead it. It earns its place only where the chain
// is guessing.
const LAUNCH_SPEED_TOLERANCE = Number(process.env.SDS_LAUNCH_TOLERANCE ?? 0.03);
// Which guards resolveViaLaunchSpeed applies, so each can be measured on its own
// rather than as a bundle. Measured over the 1,203 scoreable games:
//
//   guards                      launch method    open labelled hits
//   none                        32 right, 5 wrong        351
//   throw                       31 right, 3 wrong        354
//   reach                        5 right, 4 wrong        379
//   throw,reach                  4 right, 2 wrong        382
//   throw,far                  152 right, 2 wrong        234
//   throw,far,hitstun          152 right, 2 wrong        234
//   throw,far,damage-ceiling    31 right, 2 wrong        355
//   throw,far,throw-candidate  152 right, 2 wrong        234
//   throw,far,side             165 right, 2 wrong        224   (but see below)
//
// Once the throw release became readable off the disc the table was re-run over the
// whole collection, which is why the figures below are larger than those above:
//
//   guards                       launch          every labelled hit    open
//   throw,far                    164 right,  2 wrong   197253 / 86      225
//   throw,far,throwbox           168 right, 13 wrong   197257 / 97      210
//   far,throwbox                 181 right, 13 wrong   197270 / 97      197
//   far,throwbox-release         179 right,  3 wrong   197268 / 87      209   <- the default
//   throw,far,throwbox-release   165 right,  3 wrong   197254 / 87      223
//
// Two things those five rows settle. The generic thrown-body hitbox causes 10 of the 11
// errors "throwbox" adds, which is what a 3-damage Sakurai-angle box identical across all
// four of a character's throws would be expected to do -- so only the release is offered.
// And the THROW guard is now obsolete: it silenced this method whenever somebody was
// throwing the victim, for the one reason that a throw release could not be predicted,
// and dropping it adds 14 right answers at no cost at all.
//
// Three of those are recorded rather than kept, which is what this project does
// with a proposal that does not win:
//
//  - The REACH cap is ruinous, and the reason is worth keeping. These are the hits
//    every other rule left open, and the rules that gave up on them are the ones
//    that ask about distance and timing. Capping this channel by reach re-imposes
//    the very constraint that made them open: it destroys 26 right answers to
//    remove one wrong one. What makes the launch worth reading is exactly that it
//    does not care where anybody was standing. The far cap below is a different
//    thing -- an absolute "no move in the game reaches this far" rather than a
//    per-move reach -- and it is free, removing one wrong answer and no right ones
//    at every radius from 40 to 90.
//  - The DAMAGE CEILING costs 121 right answers for nothing: see launchFitsBoxes.
//  - The HITSTUN lookback, offering a candidate the move they were making before
//    they were knocked into hitstun, changes not one answer either way. Both hits
//    it was written for turned out to be blocked by the damage ceiling instead.
//  - THROW-CANDIDATE, excluding a candidate who is mid-throw, only shuffles which
//    two hits this method gets wrong. It does win on the OTHER rule this channel
//    feeds, so it lives there instead and not as a guard here; see
//    launchPointsElsewhere for why the distinction is the point rather than tidying.
//  - SIDE, which is the interesting failure. ftColl_8007A06C takes the launch's
//    horizontal sign from the victim's position relative to the attacker's rather than
//    from the attacker's facing, so attackX carries the sign of (victim.x -
//    attacker.x) and a candidate on the wrong side of the victim did not launch them.
//    Measured over 115,891 Sakurai-angle hits that rule holds on 99.78%, against
//    59.17% for the facing (scripts/probe-sakurai-constants.mjs) -- and OUTSTANDING.md
//    2c had written the direction off as unrecoverable on the strength of that 59%.
//    As a veto here it is still a loss: this method gains one right answer, the
//    redirect loses one, and signature-contested gains a wrong one, for 197253/86 ->
//    197253/87. Nothing gained, one more error.
//
//    The reason is the one this file has learned repeatedly. A false return from
//    launchFits is read as "did not hit", so a rule that is right 99.78% of the time is
//    wrong about one time in 450 -- and across 197,000 labelled hits that is enough to
//    stop the redirect firing somewhere it was right. A signal being true is not the
//    same as a veto built on it being affordable.
const LAUNCH_FAR_RADIUS = Number(process.env.SDS_LAUNCH_FAR ?? 60);
const LAUNCH_GUARDS = new Set(
  (process.env.SDS_LAUNCH_GUARDS ?? "far,throwbox-release")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean),
);

// A candidate who clanked on the frame -- in ReboundStop, not the frame before -- read at the swing the frame before,
// its hitboxes out on that swing's frame (counterOneFrameOn, by their windows), and silent where the move has windows
// and none is out, not read at every hitbox as strikerHits falls back to: the review of 30 Oct 2026 found that fallback
// would read a Fox's or Falco's back aerial clanked on its counters 8-19, where the collapsed table has no box out
// (remade-windows, src/framedata.mjs), with its 15. Before this rule the launch was read off ReboundStop, which has no
// hitbox, and so was silent for them; exact damage reads a clanked swing
// the same way ("A swing that clanked is still a swing", resolveViaExactDamage). 20221217T230039 f7639: a Jigglypuff
// took 12.00, freezing 7, launched at 3.611250 and 110.0 degrees, as a Fox's and a Marth's up tilts clanked beside her;
// the Fox's 12 (110 degrees, growth 140, base 18, ground only on the disc) launches her at 3.61125 at 45%, the Marth's
// 12 (110, growth 100, base 50) at 3.69375 (launchSpeed, src/knockback.mjs) -- read so by the residue investigation's
// verifier of 30 Oct 2026 (group D, f7639); lastHitBy names the Fox (an older replay). Read at every hitbox of the
// Marth's up tilt, his 13 at 85 degrees, not out on his counter 6, came within the launch model's tolerance at an
// aerial victim's 0.95 combined with what was left of her last launch along the floor (3.6213 against 3.6211;
// .cache/debug/buildD-launch.mjs and buildD-old.mjs), so the windows are read here. The launch's angle is not read by
// this rule. exact-tie-landed reads the same hit off the record. Asked in scratch, every answer row blinded as each
// harness blinds it (.cache/debug/buildD-scan.mjs, 30 Oct 2026): over 1,715 games of D:/Slippi/doubles (walk index 0
// and 3 mod 6), every Captain Falcon or Ganondorf game (1,550) and the second set (295 games), it answered f7639 and
// changed nothing else -- launchFits is asked by other rules, and none of their answers moved (that port fell back to
// every hitbox where none was out); silent there instead, re-asked over the same three populations
// (.cache/debug/buildDrev-scan.mjs, 30 Oct 2026): f7639 alone, as before. Measured by the harness (SDS_EXPERIMENTS with
// the fifteen other build-1 readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every changed
// answer re-run under each switch alone, .cache/debug/attr-b1/join.txt): beside exact-tie-landed, which reads f7639
// first, it changed no answer; alone it answers f7639 by the launch (the build's own checks). On by default;
// SDS_NO_LAUNCH_REBOUND=1 turns it off.
function launchRebound() {
  return process.env.SDS_NO_LAUNCH_REBOUND !== "1";
}

/**
 * Could this candidate's move have produced the launch this victim took?
 *
 * @returns {boolean | null} null where the channel cannot be read at all -- no
 *   freeze on the victim, no launch, no weight, or no hitbox to predict from --
 *   which is silence, and not the same as the candidate being ruled out.
 */
function launchFits(frame, prevFrame, victimIndex, candidateIdx, characterByIndex, frames = null, frameNumber = null) {
  const victim = frame?.players?.[victimIndex]?.post;
  const victimWas = prevFrame?.players?.[victimIndex]?.post;
  if (!victim || !victimWas) return null;
  if (!((victim.hitlagRemaining ?? 0) > 0)) return null;
  const sp = victim.selfInducedSpeeds;
  if (!sp) return null;
  const measured = Math.hypot(sp.attackX ?? 0, sp.attackY ?? 0);
  if (measured < SILENT_BELOW_SPEED) return null;
  const weight = weightOf(infoFor(characterByIndex.get(victimIndex))?.name);
  if (weight == null) return null;
  const now = frame.players[candidateIdx]?.post;
  const was = prevFrame.players[candidateIdx]?.post;
  if (!now || !was) return null;
  // Their attack is their pre-hit state if they were knocked into hitstun on this
  // very frame, exactly as resolveViaMoveHitFrame projects it. And a swing that clanked on the frame, with the
  // launch-rebound reading (below), is the swing the frame before, as exact damage and strikerHits read it.
  const clanked = launchRebound() && REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
  const state = hitDamage(now, was) > 0.001 || clanked ? was.actionStateId : now.actionStateId;
  const info = infoFor(characterByIndex.get(candidateIdx));
  if (!info) return null;
  // A throw's release is a hitbox too, and until the SetThrowHitbox command was read off
  // the disc there was nothing here to predict one from -- which is why the formula fit
  // 7.35% of the 68 throw hits where the victim did not freeze, and why 16 of the
  // labelled hits left open have the game naming somebody mid-throw. Offered alongside
  // the ordinary hitboxes rather than instead of them: a player in ThrowF has both a
  // release and, on some characters, real collateral.
  // Each throw carries two throw hitboxes and they are not equally useful. The first is
  // the release, whose damage matches the vendored figure on all 17 throws checked. The
  // second is identical across all four of a character's throws -- 3 damage at the
  // Sakurai angle, growth 100 -- and a broad low-damage Sakurai box is exactly the shape
  // that matches a launch by accident. This comment called the second the thrown body.
  // It is the slot-1 hitbox, which launches one fighter only: the one being thrown, when
  // the thrower is launched mid-throw (holdTransfer; ftCo_800DE854 takes its knockback
  // and angle from it).
  const thrownBoxes = LAUNCH_GUARDS.has("throwbox") || LAUNCH_GUARDS.has("throwbox-release") ? (getThrowHitboxes(info.name, state) ?? []) : [];
  const offered = LAUNCH_GUARDS.has("throwbox-release") ? thrownBoxes.slice(0, 1) : thrownBoxes;
  let every = [...(getMoveHitboxes(info.name, state) ?? []), ...offered];
  // A clanked swing's hitboxes out on its frame, by their windows (launch-rebound, above) -- and where the move has
  // windows and none is out, silent, as the rule was for a clanked swing before it: not every hitbox, as strikerHits
  // falls back to, which let a box not out come within the model's tolerance.
  if (clanked) {
    const windows = getMoveDamageWindows(info.name, state);
    if (windows?.totalFrames) {
      const at = counterOneFrameOn(was) % windows.totalFrames;
      every = every.filter((box) => (box.windows ?? []).some((w) => at >= w.start && at <= (w.end ?? windows.totalFrames - 1)));
      if (!every.length) return null;
    }
  }
  if (!every.length) return null;
  // Only the hitboxes that can hit the victim's side (hitbox-ground-air): a move none of whose hitboxes can did not
  // launch them.
  const boxes = boxesReaching(every, sideForBoxes(victim, victimWas));
  if (!boxes.length) return false;
  if (launchModelOn()) return launchModelFits(boxes, victim, victimWas, weight, launchModelContext(frames, frameNumber, frame, prevFrame, victimIndex, candidateIdx, characterByIndex, info.name, state));
  return launchFitsBoxes(boxes, victim, victimWas, weight, measured);
}

/** The comparison itself, kept apart so the preconditions above read in one go. */
function launchFitsBoxes(boxes, victim, victimWas, weight, measured) {
  const dealt = hitDamage(victim, victimWas);
  const crouching = knockbackCrouched(victim, victimWas);
  let predicted = false;
  for (const box of boxes) {
    const raw = launchSpeed(box, box.damage ?? 0, victim.percent, weight);
    if (raw == null) continue;
    const speed = crouching ? raw * CROUCH_CANCEL : raw;
    if (speed < SILENT_BELOW_SPEED) continue;
    predicted = true;
    const near = (target) => target > 0 && Math.abs(target - measured) <= LAUNCH_SPEED_TOLERANCE * Math.max(target, measured) + 0.01;
    if (!near(speed) && !near(speed - LAUNCH_DECAY)) continue;
    // The damage as a second constraint on the same hitbox. The FLOOR is safe: a
    // hitbox dealing less than its staled minimum did not deal this. The CEILING
    // is not, because two attackers landing on one frame move the victim's percent
    // once, by the sum, while the launch is written by one hitbox alone -- the
    // exact case this channel is best at, and the one where it is the only signal
    // here that works at all. The hit that showed it: a Jigglypuff whose 7-damage
    // hitbox predicts 4.443 against a recorded 4.427, on a victim who took 12. The
    // fit is 0.36% off and the ceiling threw it out. Dropping the ceiling took this
    // method from 31 right and 2 wrong to 152 right and 2 wrong, and the labelled
    // hits left open from 355 to 234.
    if (box.damage != null && dealt < box.damage * STALE_DAMAGE_FLOOR - 0.01) continue;
    return true;
  }
  return predicted ? false : null;
}

// The launch read the way the game builds it (OUTSTANDING.md 2c, "What the game does to a launch
// after the formula"), in place of launchFitsBoxes' formula-within-3%: each hitbox's launch from the
// percent ftColl_80079AB0 reads (the whole-number percent before the frame plus the frame's damage),
// its d the damage as the hitbox holds it -- created, adjusted in a later window, charged and cut to
// a whole number, or a special's computed damage -- then as the game may have turned it: slid along
// the floor, bounced, cut for an airborne victim, and combined with what was left of the victim's
// last launch -- all of it to float precision, where scripts/probe-launch-residue.mjs reproduces
// 99.82% of readable launches, against 91% for the formula within 3%. Read as a veto, which a false
// return here is, that makes "your move cannot have produced this launch" wrong about one time in
// 550 rather than one in 11.
//
// Measured as SDS_EXPERIMENTS=launch-model-exact (10 Oct 2026, at 326cefd), every answer compared
// (scripts/diff-answers.mjs; .cache/full-lme, .cache/answers-full-lme, .cache/precision-*-lme.txt):
//
//   every scoreable replay       labelled 197,415 / 33, 77 open  ->  197,429 / 31, 65 open
//                                broken and flinchless unchanged
//   replays 1-600 (lastHitBy)    92,232 / 20, 58 open    ->  92,236 / 18, 56 open
//   older, past 600 (lastHitBy)  523,045 / 145, 334 open ->  523,081 / 130, 313 open
//
// On the scoreable replays three errors go -- two of them OUTSTANDING.md 2c's long-standing launch
// errors, which go open -- thirteen open hits are answered right, ten of them the residue ledger's
// seventeen, and one open hit is answered wrong: 20250418T230259 f3134, a Sheik hit by a Falco's
// up-throw lasers, whose launch the lasers' own hitboxes set (2d's throw class) and a Jigglypuff's
// down aerial reproduces by chance. On the older replays seventeen errors go and none come; the
// two-hit launch rule's errors there go from 12 to 0 and this rule's from 5 to 0.
//
// The same model at this channel's 3% (SDS_EXPERIMENTS=launch-model) was measured over replays
// 1700-2000 against both: the same outcomes as float precision, 42,846 / 6, 17 open -> 42,849 / 7,
// 13 open, three right answers left with other methods. Deleted: the looser band buys nothing.
// SDS_NO_LAUNCH_MODEL=1 restores the formula within 3%.
function launchModelOn() {
  return process.env.SDS_NO_LAUNCH_MODEL !== "1";
}
function launchModelNear(target, measured) {
  return target > 0 && Math.abs(target - measured) <= 0.002 * Math.max(target, measured) + 0.002;
}
function launchModelWithin(range, speed) {
  return !!range && speed >= range.low * 0.998 - 0.002 && speed <= range.high * 1.002 + 0.002;
}
const GROUND_FRICTION = groundFrictionData.friction;
// The specials whose damage is computed as they run (OUTSTANDING.md 2e, "Damage the hitbox tables do
// not carry"; the figures off the disc by scripts/read-fighter-attributes.mjs): Donkey Kong's punch,
// its base and 2 a swing up to 10; Marth's Shield Breaker short of a full charge, 7 and 5 a step;
// Jigglypuff's Rollout, trunc(3 x (2 + its speed)), the speed read either side of the hit. And Luigi's Green Missile
// in flight (CARRIED_HITBOX_STATES in src/framedata.mjs; SDS_NO_MISSILE_FLIGHT=1 turns it off): the launch writes its
// hitbox's damage, 5 + 0.2333 a charge frame (PlLg.dat's +10 and +14), the charge from 0 or 20 up to 91
// (ftLg_SpecialS_SetVars, ftLg_SpecialSHold_Anim), through ftColl_8007ABD0, which takes it as a u32 -- so a whole
// number, 5 to 26 (ftcoll.c and ftluigispecials.c at 79b13a3). A misfire keeps its script's 25.
const ROLLOUT_STATES = [346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363];
const GREEN_MISSILE_FLIGHT = 351;
const GREEN_MISSILE_END = 352; // the state its own hit puts Luigi in (HIT_STATES in src/framedata.mjs; SDS_NO_HIT_STATE=1)
const GREEN_MISSILE_DAMAGES = [...new Set([...Array(92).keys()].map((n) => Math.trunc(Math.fround(5 + Math.fround(n * Math.fround(0.23333333432674408))))))];
function computedSpecialDamages(box, ctx) {
  if (process.env.SDS_NO_MISSILE_FLIGHT !== "1" && ctx.attackerName === "Luigi" && (ctx.state === GREEN_MISSILE_FLIGHT || (process.env.SDS_NO_HIT_STATE !== "1" && ctx.state === GREEN_MISSILE_END)) && box.damage === 10) return GREEN_MISSILE_DAMAGES;
  if (moveIdOf(ctx.attackerName, ctx.state) !== 18) return [];
  if (ctx.attackerName === "Donkey Kong") return [...Array(11).keys()].map((n) => (box.damage ?? 0) + 2 * n);
  if (ctx.attackerName === "Marth" && box.damage === 7) return [7, 12, 17, 22];
  if (ctx.attackerName === "Jigglypuff" && ROLLOUT_STATES.includes(ctx.state)) {
    const speed = (post) => Math.abs((post?.selfInducedSpeeds?.groundX || post?.selfInducedSpeeds?.airX) ?? 0);
    return [...new Set(ctx.attackerPosts.map((post) => Math.max(1, Math.trunc(3 * (2 + speed(post))))))];
  }
  return [];
}
function launchModelContext(frames, frameNumber, frame, prevFrame, victimIndex, candidateIdx, characterByIndex, attackerName, state) {
  const now = frame.players[candidateIdx]?.post;
  const was = prevFrame.players[candidateIdx]?.post;
  const hurt = hitDamage(now, was) > 0.001;
  const charge = frames && frameNumber != null ? smashChargeMultiplier(frames, hurt ? frameNumber - 1 : frameNumber, "players", candidateIdx, attackerName, state) : 1;
  // A victim charging a smash: in a smash state that charges, its animation counter held still.
  const victimName = infoFor(characterByIndex.get(victimIndex))?.name;
  const vWas = prevFrame.players[victimIndex]?.post;
  const vBefore = frames && frameNumber != null ? frames[frameNumber - 2]?.players?.[victimIndex]?.post : null;
  const victimCharging = !!vWas && !!vBefore && vBefore.actionStateId === vWas.actionStateId && vBefore.actionStateCounter === vWas.actionStateCounter && !!getSmashCharge(victimName, vWas.actionStateId);
  const friction = GROUND_FRICTION[victimName] ?? GROUND_FRICTION[groundFrictionData.aliases?.[victimName]] ?? null;
  return { attackerName, state, charge, victimCharging, friction, attackerPosts: [was, now] };
}
function launchModelFits(boxes, victim, victimWas, weight, ctx) {
  const dealt = hitDamage(victim, victimWas);
  const percent = Math.trunc(victimWas.percent) + dealt;
  const cut = knockbackCrouched(victim, victimWas) ? CROUCH_CANCEL : 1;
  const jabReset = DOWN_STATES.includes(victimWas.actionStateId) && dealt < JAB_RESET_UNDER;
  const recorded = [victim.selfInducedSpeeds?.attackX ?? 0, victim.selfInducedSpeeds?.attackY ?? 0];
  const measured = Math.hypot(recorded[0], recorded[1]);
  const old = [victimWas.selfInducedSpeeds?.attackX ?? 0, victimWas.selfInducedSpeeds?.attackY ?? 0];
  // The old launch lost one frame before the hit combined with it: 0.051 in the air, the
  // victim's traction where it lay along the floor.
  const ranges = [combinedLaunchRange(recorded, old, LAUNCH_DECAY)];
  if (ctx.friction != null && Math.abs(old[1]) <= 0.6 * Math.abs(old[0])) ranges.push(combinedLaunchRange(recorded, old, ctx.friction));
  let predicted = false;
  for (const box of boxes) {
    const damages = [box.damage ?? 0, ...(box.windows ?? []).map((w) => w?.damage).filter((d) => typeof d === "number" && d > 0)];
    if (ctx.charge > 1) damages.push(Math.trunc(Math.fround((box.damage ?? 0) * ctx.charge)));
    damages.push(...computedSpecialDamages(box, ctx));
    let fits = false;
    // A cape hit's fixed speed, where the victim was turned around rather than launched (CAPE_ELEMENT in
    // src/knockback.mjs): in the air, or laid along a flat floor. Counted (scripts/probe-cape-launch.mjs, every replay,
    // 22 Oct 2026): of the hits beside a Mario or Dr. Mario caping, both frozen afresh, the launch is 2.0 exactly on 294,
    // 2.25 x |cos 110| on 257 and one of those combined with the last launch on 25. Measured (SDS_EXPERIMENTS=cape-launch,
    // .cache/full-cap against .cache/full-fin5): no answer changed -- every cape hit was answered before a launch verdict
    // decided it -- and beside the move-timing overrule it keeps a cape's right answer from being overruled
    // (20221221T182304 f5284). SDS_NO_CAPE_LAUNCH=1 turns it off.
    if (process.env.SDS_NO_CAPE_LAUNCH !== "1" && box.element === CAPE_ELEMENT) {
      predicted = true;
      const capeSpeeds = [CAPE_AIR_SPEED, CAPE_GROUND_SPEED * Math.abs(Math.cos(((box.angle ?? 0) * Math.PI) / 180))];
      fits = capeSpeeds.some((s) => launchModelNear(s, measured) || ranges.some((range) => launchModelWithin(range, s)));
    }
    for (const d of new Set(damages)) {
      const raw = launchSpeed(box, d, percent, weight);
      if (raw == null) continue;
      for (const factor of ctx.victimCharging ? [1, SMASH_CHARGING_KNOCKBACK] : [1]) {
        const speed = raw * cut * factor;
        if (speed < SILENT_BELOW_SPEED) continue;
        predicted = true;
        for (const { speed: s, shape } of recordedLaunchSpeeds(speed, box.angle, { jabReset })) {
          if (launchModelNear(s, measured) || (shape === "launch" && launchModelNear(s - LAUNCH_DECAY, measured)) || ranges.some((range) => launchModelWithin(range, s))) {
            fits = true;
            break;
          }
        }
        if (fits) break;
      }
      if (fits) break;
    }
    // The damage floor, as launchFitsBoxes keeps it.
    if (fits && !(box.damage != null && dealt < box.damage * STALE_DAMAGE_FLOOR - 0.01)) return true;
  }
  return predicted ? false : null;
}

/**
 * Who could have produced the launch this victim took, where nothing else knows.
 *
 * This is the channel's safe use and, measured, its best one. The baseline leaves
 * 388 labelled hits and 42 flinchless ones unanswered against 93 answered wrongly
 * -- four and a half times as many gaps as errors -- and a method that only ever
 * speaks where the rest of the chain returned nothing cannot turn a right answer
 * into a wrong one. Where exactly one player's move fits the recorded launch, that
 * player is the one the game names 99.64% of the time
 * (scripts/probe-launch-discriminates.mjs, 21,830 against 78 over 200 replays).
 *
 * Trying to OUTRANK an existing answer with the same signal is a different and
 * much worse trade, and is measured separately: see launchPointsElsewhere.
 */
// The freeze that shows two hits on one frame, read as the game builds it (SDS_NO_TWO_HIT_FREEZE=1
// turns it off). Fighter_procCollResolve freezes the victim for ftCommon_CalcHitlag of the largest
// hit's whole damage (x183C_applied) times the multiplier ftColl_8007A06C sets from the element of
// the hit it credits -- the largest knockback (ftcoll.c at 79b13a3) -- so the damage and the element
// can come from different hits. The two rules below compared the freeze only with one plain hit of
// the frame's damage, and so:
//
//   - an electric credited hit, which freezes the victim longer than any plain hit of the sum
//     can, was never asked. Asked here where the freeze is longer than any one plain hit of the
//     sum and is not what one electric hit of it gives, and a candidate has an electric hitbox;
//   - each split's freeze took its larger hit's element; here, the credited hit's.
//
// "Any" because the sum and the crouch can each be read two ways. The game truncates each hit's
// landed float -- the hitbox's damage times its stale factor, in float32 -- and a staled hit often
// lands a hair under a whole number: a Fox back aerial at 0.79999995 lands 11.9999990, which the
// percent shows as 12.000000, and freezes 6, trunc 11's. Over every scoreable replay's one-hit
// frames, trunc of the attacker's exact float gives the freeze on 126,349 of 126,815, and 463 of
// the rest froze two thirds of it (scripts/probe-freeze-truncation.mjs). Near a whole number the
// rules' trunc(sum - 0.005) is wrong on 28,162 of 64,892, every one short -- every fresh multiple of
// 3 -- which "fewer than one hit" can afford and "longer than one" cannot; the nearest whole number
// is wrong only ever long (45 of 88, the staled ones). And the freeze is shortened for the motion
// state the hit resolves in, which the frame before does not always show: of victims crouching
// then, 380 of 2,360 froze in full, as the 463 froze two thirds without (the same probe). So the
// electric test asks for longer than one plain, uncrouched hit of the sum at its nearest whole
// number, and leaves out one electric hit at either reading of the sum, crouched or not.
//
// Each split's larger hit is truncated at its own float, as the game truncates it, where the split
// read trunc(larger + 1e-6) -- 11.9999990 as 12.
//
// Probed first, every scoreable replay: the split (scripts/probe-two-source-split.mjs) credits one
// fighter on 169 hits rather than 157, the record's attacker on 168 against 156 -- on every new
// one; this rule's test (scripts/probe-two-hits.mjs --strict) asks 12 more hits, the launch fitting
// one candidate on 7, the record's attacker on all 7. Measured as SDS_EXPERIMENTS=two-hit-freeze
// (9 Oct 2026, at e8a40f8), every answer compared (scripts/diff-answers.mjs):
//
//   labelled hits     197397 right, 39 wrong, 89 open   ->  197399, 37, 89   broken, flinchless unchanged
//   replays 1-600     92226, 23, 61 open                ->  92228, 22, 60
//   older, past 600   523017, 149, 358 open             ->  523023, 146, 355
//
// 27 answers changed, every one checked on its frames: six errors fixed, all by this rule, and
// four open hits answered, all by the split; none broken; the other seventeen the same player by
// another method. 26 are an electric credited hit -- a Fox's or a Falco's Shine, a Captain Falcon's
// knee, a Ganondorf's down aerial, a Pikachu's down smash -- landing with a second hit, the victim
// freezing at the larger hit's whole damage times 1.5. One of those the old test asked already and
// no split fitted: a Falco's Shine, 7.92, credited over a Jigglypuff's larger forward aerial, 8.52,
// the freeze 8's times 1.5 (20221213T231144 f6509). The 27th is a split whose larger hit lands
// 15.0000, which the sum's float noise had read as 14 (20230114T174707 f3286).
function twoHitFreeze() {
  return process.env.SDS_NO_TWO_HIT_FREEZE !== "1";
}
/** The whole numbers a frame's damage can truncate from (see above): the lower, and the nearest. */
function lowerWhole(d) {
  return d - 0.005 <= 0 ? 0 : Math.trunc(d - 0.005) || 1;
}
function nearestWhole(d) {
  return d < 0.005 ? 0 : Math.floor(d + 0.005) || 1;
}
/** Longer than any one plain hit of the sum, and not what one electric hit of it gives, at either reading of the sum or of the crouch (see above). */
function electricLength(freeze, sum) {
  const wholes = [lowerWhole(sum), nearestWhole(sum)];
  return freeze > hitlagForWhole(nearestWhole(sum), false, false) && !wholes.some((D) => [false, true].some((crouching) => freeze === hitlagForWhole(D, true, crouching)));
}
/** Does a candidate's attack carry an electric hitbox: a fighter who froze fresh or clanked on the frame, not guarding, read at their attack. */
function electricCandidate(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  // An electric hitbox that can hit the victim's side (hitbox-ground-air).
  const side = sideForBoxes(frame?.players[victimIndex]?.post, prev?.players[victimIndex]?.post);
  return playerIndices.some((j) => {
    if (j === victimIndex) return false;
    const now = frame?.players[j]?.post;
    const was = prev?.players[j]?.post;
    if (!now || !was) return false;
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    if (!freshHitlag(now, was) && !clanked) return false;
    if (inRange(now.actionStateId, GUARD_RANGE) || inRange(was.actionStateId, GUARD_RANGE)) return false;
    const state = hitDamage(now, was) > 0.001 || clanked ? was.actionStateId : now.actionStateId;
    return boxesReaching(getMoveHitboxes(infoFor(characterByIndex?.get(j))?.name, state) ?? [], side).some((box) => box.element === "electric");
  });
}

// The Sakurai angle as ftCo_Damage_CalcAngle resolves it (OUTSTANDING.md 8a; ftCommonData off the disc by
// scripts/read-ftcommondata.mjs): x144, 45 degrees, for an airborne victim; for a grounded one 0 below x14C's 32
// knockback, then x148 x (kb - x14C) / (x150 - x14C) + 1 degrees, at most x148's 44 -- a ramp to x150's 32.099998. And
// the steepest floor a launch has been seen laid along, 45 degrees on a single hit, inferred from recorded launches and
// not read off any stage's geometry (the two-hit launch's angle; resolveViaTwoHitLaunch says where each was seen).
const SAKURAI_AIR_DEGREES = 45;
const SAKURAI_GROUND_DEGREES = 44;
const SAKURAI_RAMP_FROM = 32;
const SAKURAI_RAMP_TO = 32.099998;
const STEEPEST_FLOOR_DEGREES = 45;
function sakuraiGroundDegrees(kb) {
  return kb < SAKURAI_RAMP_FROM ? 0 : Math.min(SAKURAI_GROUND_DEGREES, SAKURAI_GROUND_DEGREES * ((kb - SAKURAI_RAMP_FROM) / (SAKURAI_RAMP_TO - SAKURAI_RAMP_FROM)) + 1);
}

// Two hits on one frame, settled by the launch the victim took.
//
// When more than one hit lands on a fighter on one frame, ftColl_8007A06C computes the
// knockback of every one of them against one percent -- the whole-number percent before the
// frame plus all of the frame's damage (ftColl_80079AB0) -- and keeps the largest; the
// credit, the angle and the launch all come from that hit. The percent moves by the sum, so
// no damage check on one move can say which hit it was, which is what MOVE_DAMAGE_CEILING
// decides by accident (OUTSTANDING.md 2e). The launch can: the victim was launched by the
// winning hit alone, so the one candidate whose hitbox predicts the launch they took is the
// one the game credits.
//
// Asked only where the frame shows more than one hit -- the victim froze for less than one
// hit of this damage gives (ftCommon_CalcHitlag on the frame's largest hit, which
// ftColl_80076640 keeps apart from the sum), or two other fighters froze fresh and unhurt
// -- because that is the one population where the single-hit model is known to be wrong,
// and section 2c measured what overriding move timing everywhere costs. Candidates are the
// other fighters who froze fresh or clanked on the frame, read at their attack; not one in
// a guard state, frozen by a hit on their shield; and the fitting hitbox must not deal more,
// staled to the floor, than the victim took (launchFitsBoxes' floor). Not on a frame where
// the victim's holder was launched: there the launch is the holder's slot-1 hitbox
// (ftCo_800DE854) while the credit stays with whoever's hit won.
//
// Tested before it was built (scripts/probe-two-hits.mjs --population --strict): over every
// scoreable replay, on the hits whose frame shows more than one, one candidate fitting the
// launch is the one the record names 99.6% of the time, against the chain's 99.48% on the
// same frames -- narrowly stronger, on the one population where section 2c's rule for this
// channel ("worth overriding with only where the rule it overrides is weaker") allows it.
//
// Measured before it became the default, over the whole collection against the same code
// without it (.cache/full-thl against .cache/full-ht-115):
//
//   labelled hits   197307 right, 81 wrong, 176 open  ->  197327, 70, 167
//   broken and flinchless unchanged
//
// Hit by hit: twelve errors fixed and eight open hits answered, every one a frame where the
// launch fits the record's attacker alone; no right answer broken. The one new error was
// open before: Game_20250413T191620 f5020, where the launch fits a Sheik up tilt and the
// record names a Fox's getup attack, on a victim who was teching -- not understood.
// Understood since (9 Oct 2026): the tech ended into Wait on the hit's own frame with the stick
// held down, so the hit resolved in a crouch and its knockback was cut, which the Fox's getup
// attack fits (6 damage: 3.172 in full, 2.115 cut, 2.115 measured) and the Sheik's up tilt does
// not; answered right with the crouch at the hit (freezeCrouched, above).
// SDS_NO_TWO_HIT_LAUNCH=1 turns it off.
function resolveViaTwoHitLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_TWO_HIT_LAUNCH === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas) return null;
  const sum = hitDamage(vNow, vWas);
  if (!(sum > 0)) return null;
  const sp = vNow.selfInducedSpeeds;
  const measured = sp ? Math.hypot(sp.attackX ?? 0, sp.attackY ?? 0) : 0;
  if (measured < SILENT_BELOW_SPEED) return null;
  const weight = weightOf(infoFor(characterByIndex?.get(victimIndex))?.name);
  if (weight == null) return null;
  const P = (f, j) => f?.players[j]?.post;
  const others = playerIndices.filter((j) => j !== victimIndex && P(frame, j) && P(prev, j));
  const hurt = (j) => hitDamage(P(frame, j), P(prev, j)) > 0.001;
  const fresh = (j) => freshHitlag(P(frame, j), P(prev, j));
  // More than one hit: one hit of this damage freezes for (int)(D/3 + 3), D its whole
  // number, and for (int)(that x 2/3) on a crouching victim (ftCommon_CalcHitlag) -- half again
  // where the credited hit is electric (the two-hit freeze, above).
  const crouched = freezeCrouched(vNow, vWas);
  const oneHit = hitlagForWhole(lowerWhole(sum), false, crouched);
  const electricFreeze =
    twoHitFreeze() && electricLength(vNow.hitlagRemaining, sum) && electricCandidate(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
  const twoByFreeze = freshHitlag(vNow, vWas) && (vNow.hitlagRemaining < oneHit || electricFreeze);
  const twoByAttackers = others.filter((j) => fresh(j) && !hurt(j)).length >= 2;
  if (!twoByFreeze && !twoByAttackers) return null;
  // Not where the holder transfer replaced the victim's launch.
  const held = inRange(vWas.actionStateId, HELD_LINKED);
  const thrownBy = THROW_STATES[THROWN_STATES.indexOf(vWas.actionStateId)];
  if (
    (held || thrownBy !== undefined) &&
    others.some((j) => {
      const was = P(prev, j);
      const now = P(frame, j);
      return hitDamage(now, was) > 0 && inRange(now.actionStateId, DAMAGE_RANGE) && (held ? inRange(was.actionStateId, HOLDING_LINKED) : was.actionStateId === thrownBy);
    })
  )
    return null;
  const percent = Math.trunc(vWas.percent) + sum;
  // The crouch the hit resolves in, as launchFitsBoxes reads it (knockbackCrouched, above).
  const crouch = knockbackCrouched(vNow, vWas) ? CROUCH_CANCEL : 1;
  const near = (speed) => speed > 0 && Math.abs(speed - measured) <= LAUNCH_SPEED_TOLERANCE * Math.max(speed, measured) + 0.01;
  // Each candidate's hitboxes that can hit the victim's side (hitbox-ground-air).
  const side = sideForBoxes(vNow, vWas);
  const boxesOf = (name, state) => boxesReaching(getMoveHitboxes(name, state) ?? [], side);
  const fits = others.filter((j) => {
    const now = P(frame, j);
    const was = P(prev, j);
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    if (!fresh(j) && !clanked) return false;
    if (inRange(now.actionStateId, GUARD_RANGE) || inRange(was.actionStateId, GUARD_RANGE)) return false;
    const info = infoFor(characterByIndex?.get(j));
    if (!info) return false;
    const state = hurt(j) || clanked ? was.actionStateId : now.actionStateId;
    if (launchModelOn()) return launchModelFits(boxesOf(info.name, state), vNow, vWas, weight, launchModelContext(frames, frameNumber, frame, prev, victimIndex, j, characterByIndex, info.name, state)) === true;
    return boxesOf(info.name, state).some((box) => {
      if (box.damage != null && sum < box.damage * STALE_DAMAGE_FLOOR - 0.01) return false;
      const raw = launchSpeed(box, box.damage ?? 0, percent, weight);
      if (raw == null) return false;
      return near(raw * crouch) || near(raw * crouch - LAUNCH_DECAY);
    });
  });
  // More than one candidate fitting the speed, settled by the direction. ftColl_8007A06C credits the
  // largest knockback, strictly larger winning, and takes the launch's angle off that entry's own hitbox (kb_angle;
  // ftcoll.c at 79b13a3), so a candidate none of whose speed-fitting hitboxes points the way the victim went did not win
  // the credit. Where a hitbox points is ftCo_8008DCE0's (ftCo_Damage.c at 79b13a3): the angle ftCo_Damage_CalcAngle
  // gives it -- its own, or for 361 the Sakurai angle (above), at kb_applied, the knockback after the crouch and the smash
  // charge (ftCo_Damage_CalcKnockback), which the speed is made of, x100's 0.03 a unit, so read here off the recorded
  // speed -- with x signed by the sides the fighters are on, so read unsigned; the air cut changes the speed only. A
  // grounded victim's launch pointing along or into the floor (lbVector_Angle of the floor's normal and the launch, 90
  // degrees or more) bounces at tumble where it points more than x1E8's 10 degrees into it, and below tumble is laid
  // along the floor, CalcVel(normal.y x, -normal.x x): up a floor rising the way they went, above its hitbox's angle. An
  // ice hitbox's angle is turned halfway to straight up from knockback level 2 (calcAngle there; kb_level_base,
  // kb_applied x x154's 0.4 at or above x15C's 21, a knockback of 52.5, both off the disc by
  // scripts/read-ftcommondata.mjs), and a cape's launch is a fixed one along its hitbox's angle, laid along the floor
  // for a grounded victim (CAPE_ELEMENT in src/knockback.mjs). So: read only on a launch combined with nothing
  // (the old one spent); a hitbox into the floor, an ice one or a cape's is never ruled out; and a hitbox points the way
  // the victim went within a degree of its angle -- a figure the walks below bear out, not 2c's 91.71% within a degree,
  // a wider population (labelled hits of one non-Sakurai angle) -- or, below tumble, anywhere from its angle up to the
  // steepest floor. Only with the launch model, whose per-hitbox fit names the hitboxes (SDS_NO_LAUNCH_MODEL=1 leaves it
  // out).
  //
  // 20230107T213315 f7823 (an older replay, lastHitBy the truth): a grounded Jigglypuff took 13.65 freezing 5 -- a
  // Sheik's forward tilt, 6.65, and the Sheik's teammate Marth's air Shield Breaker, 7.00, the freeze the 7's --
  // launched (1.1871, 4.1400), 74.00 degrees. Both fit the speed, his base-40 tip giving the same knockback as the
  // Sheik's hitbox, 143.5619, so this rule declined, the split tied, and move timing named the Marth through Shield
  // Breaker's charged ceiling: wrong. The Sheik's hitbox is 74; his are 361, 44 or 45 at 143.56. Not the side veto
  // measured and rejected (SIDE, launchFits' notes), nor OUTSTANDING.md 2c's angle as a discriminator on the errors
  // ("The angle: real, resolved, and subsumed": the speed alone 29 against 2, with the angle 27 against 11),
  // but a tiebreak among candidates that already fit the speed, on a frame the rule left open without it -- so it
  // changes no answer the rule gave before, and goes ahead of the split and move timing on those frames.
  //
  // Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f7823-rb.mjs and -pop.mjs; the
  // cost check's wf-f7823-cost-ra.mjs and -walk.mjs, every answer of the ptxd answers files re-asked; the refute check's
  // wf-f7823-ref-angle.mjs), not by the harness, on the sketch this was built from -- 361 at 0, 44 or 45, no floor, cape
  // or ice: over both scored sets, older 1300-1700 and nine older replays of 600-1300, two answers changed, f7823 wrong
  // to right and 20230406T154039 f6480 P2 the split's P0 to this rule's, still right. Of 129 frames where more than one
  // candidate fit the speed, 92 had the old launch spent; the angle never dropped the scored attacker and left one on
  // 32, the scored attacker every time, 30 of them answered right earlier in the chain, nearly all by exact damage.
  // Older 0-600 and 3000-5361 were not walked, and 600-1300 only for the rule's firings. And over main 1700-2060, the
  // record the truth, the sketch's test ruled out the credited attacker's own speed-fitting hitbox on 22 of 32,743 clean
  // launches: 14 laid along a floor at 11.77 degrees, 5 on the Sakurai ramp, 3 a cape on a grounded victim (one also on
  // the floor), 1 a Peach state-361 hitbox at 78 recorded at 45, not understood -- which is why the floor, the ramp and
  // the cape are here.
  //
  // Measured in scratch by the port (29 Oct 2026; .cache/debug/ramp-check.mjs, slope-probe.mjs,
  // stage-ids.mjs, angle-walk.mjs, port-rule.mjs and whole-game.mjs), not by the harness. The ramp at the recorded
  // speed's knockback reproduces all five ramp launches to 0.001 degrees (20250413T185724 f78 at 36.200, 20250416T204859
  // f5319 at 21.652, 20250416T210555 f400 at 38.803, 20250420T151803 f3755 at 32.388, 20250420T221647 f12 at 4.520). The
  // floors: over a tenth of the main collection (538 replays), the launches below tumble pointing above every hitbox of
  // their lastHitBy attacker's move are at 11.77 -- Yoshi's Story's (stage 8, read off the Game Start for two) -- or at
  // a whole 44, 45 or 50, a hitbox's angle, lastHitBy presumably naming another fighter (not checked); and on the second
  // set seven were laid along Pokemon Stadium's transformed floors (stage 3) at 18.43 to 45.00, the victim on the ground
  // on the hit frame each time (the post-frame's isAirborne, which the frame cache does not keep), so the steepest seen,
  // 45, is STEEPEST_FLOOR_DEGREES -- the 45.00 a single hit, 20261020T161505 f11592, a Fox's Shine at 0 on a Mario
  // grounded on the hit frame; the slopes inferred from the launches and isAirborne, not read off any stage's geometry.
  // With it, the refute check's walk over main 1700-2060 and the second set (57,870 clean launches) rules the credited
  // attacker's hitbox out twice, against the sketch's 68, and nowhere the sketch did not:
  // the Peach above (20250413T182307 f10162) and a held Ganondorf launched at 0 with the record naming a Marth's 85
  // (20261020T173607 f2789), neither understood. On the 94 tied frames both checks listed it fires on 33 of the
  // sketch's 34, the scored attacker each time; the 34th, 20260727T125254 f585 (a 170 hitbox against a 45-degree launch
  // below tumble), the floor keeps tied, and exact damage answers it right either way. Over the whole of 20230107T213315,
  // 20230406T154039 and 20260727T125254, every hit answered, with the switch off, as c14454d's resolver does, and with
  // it on only f7823 and f6480 changed.
  //
  // Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (arm rx28 against
  // shtx: .cache/full-rx28, .cache/full-new-rx28 and the older replays' .cache/precision-*-rx28.txt), every changed
  // answer re-run under each switch alone (.cache/debug/attr-rx28/join.txt): twelve of the changed answers were this
  // switch's, each given by it alone, all on the older replays scored against lastHitBy and none on either scored set.
  // f7823 is fixed, move timing's P0 to this rule's P2. Eleven right answers moved to this rule, the same player each:
  // nine from the two-source split -- 20221217T212434 f7435 and 20221217T223137 f5555 over replays 0-600, f6480 over
  // 600-1700, and 20220422T223215 f1682, 20220424T213312 f3991, 20220517T195312 f3201, 20220520T181417 f1062,
  // 20220702T190814 f3337 and 20220816T183040 f9914 over 3000-5356 -- and two from move timing, 20220627T203236 f9136
  // and 20220809T222119 f409, over 3000-5356. Ten of the twelve lie in ranges the scratch walks above never covered
  // (0-600 and 3000-5361). Nothing anywhere turned wrong or open. SDS_NO_TWO_HIT_ANGLE=1 turns it off.
  if (process.env.SDS_NO_TWO_HIT_ANGLE !== "1" && launchModelOn() && fits.length > 1) {
    const old = [vWas.selfInducedSpeeds?.attackX ?? 0, vWas.selfInducedSpeeds?.attackY ?? 0];
    if (Math.hypot(old[0], old[1]) <= LAUNCH_DECAY + 0.01) {
      const went = (Math.atan2(sp.attackY ?? 0, Math.abs(sp.attackX ?? 0)) * 180) / Math.PI;
      const kb = measured / KNOCKBACK_TO_SPEED;
      const sakurai = [SAKURAI_AIR_DEGREES, sakuraiGroundDegrees(kb)];
      const points = (box) => {
        const angle = box.angle ?? 0;
        if (box.element === CAPE_ELEMENT || box.element === "ice" || (angle > 180 && angle < 360)) return true;
        const elevations = angle === 361 ? sakurai : [angle === 360 ? 0 : angle <= 90 ? angle : 180 - angle];
        return elevations.some((e) => Math.abs(e - went) <= 1 || (kb < TUMBLE_THRESHOLD && went >= e - 1 && went <= STEEPEST_FLOOR_DEGREES + 1));
      };
      const byAngle = fits.filter((j) => {
        const now = P(frame, j);
        const was = P(prev, j);
        const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
        const info = infoFor(characterByIndex?.get(j));
        const state = hurt(j) || clanked ? was.actionStateId : now.actionStateId;
        const ctx = launchModelContext(frames, frameNumber, frame, prev, victimIndex, j, characterByIndex, info.name, state);
        return boxesOf(info.name, state).some((box) => points(box) && launchModelFits([box], vNow, vWas, weight, ctx) === true);
      });
      if (byAngle.length === 1) return { index: byAngle[0], method: "two-hit-launch" };
    }
  }
  return fits.length === 1 ? { index: fits[0], method: "two-hit-launch" } : null;
}

// Two sources on one frame, split the way the game builds the frame.
//
// Melee settles a frame's hits on a fighter together (ftColl_80076640, ftColl_8007A06C): the
// percent rises by their sum, the freeze is computed from the largest one's whole damage alone
// (x183C_applied, through ftCommon_CalcHitlag), and the credit goes to the one with the largest
// knockback -- each computed with its hitbox's own unstaled damage against one percent, the
// whole-number percent before the frame plus the frame's sum. Move timing holds a candidate's
// move to the sum, with MOVE_DAMAGE_CEILING's slack, so on these frames the ceiling decides by
// refusing whichever move falls short of the sum, and a sum bigger than every move it holds
// leaves the hit open (OUTSTANDING.md 2e).
//
// So, where the victim's freeze shows more than one hit, split the damage: one hit from each of
// two candidates -- the fighters who froze fresh or clanked on the frame, not in a guard state,
// read at their attack -- each a hitbox damage of their state times either of their stale
// factors (exact damage's two), a charged smash as a range; the two summing to the frame's
// damage within exact damage's tolerance, and the larger one's whole damage giving the victim's
// freeze. Each split credits its larger knockback. Where every split there is credits the same
// fighter, with no near-tie between the two knockbacks, that fighter.
//
// Not asked where only the attackers show two hits, the freeze allowing one: there a single hit
// of the whole damage is likelier than any split, and a split found one by coincidence. Not on a
// held or thrown victim, where the transfer and the halving are their own mechanisms. Items as a
// source, and more than two hits, not modelled.
// Superseded in part (29 Oct 2026): projectiles and bombs are sources since 23 and 24 Oct 2026
// (splitProjectileOptions), and a thrown victim whose one thrower is unhurt and does not let go on the frame is split
// (split-thrown, in the function).
//
// Measured before it was built (scripts/probe-two-source-split.mjs, every scoreable replay,
// blinded and masked as the harness masks): on the 783 hits whose freeze shows more than one,
// the record naming an attacker, a split credits one fighter on 136 -- the record's attacker on
// all 136, 15 of them left open by the chain and 2 answered wrong. Asked where only two fresh
// attackers show it, it was right on 20 and wrong on 1.
//
// Then over the whole collection (.cache/full-split against .cache/full-rs): labelled 197,379
// / 42, 113 open -> 197,396 / 40, 98 open, broken and flinchless unchanged -- the seventeen,
// and six others already right -- and no other answer changed. Replays 1-600, scored against
// lastHitBy: 92,217 / 24, 72 open -> 92,226 / 23, 64 open; of 2,033 hits there whose freeze
// shows more than one hit, nine answers changed, all to lastHitBy's, each split checked on its
// frames: every one exact at the stale tables' factors, the larger hit's whole damage giving
// the freeze, and the credit the larger knockback -- three times the smaller hit's, a Fox up
// tilt of 8.37 beating a Jigglypuff forward aerial of 12.00 by 152 to 127. Knockback, not
// damage: which is why the damage ceiling could never settle these. SDS_NO_TWO_SOURCE_SPLIT=1
// turns it off.
const KNOCKBACK_TIE = 0.5;
// A tie goes to the lower player index. The game keeps the first largest knockback in the frame's damage log
// (ftColl_8007A06C, ft/ftcoll.c at 79b13a3: `if (kb > best_kb.v)`, strict), and the log fills in the order the
// attackers are checked. Measured before it was built (scripts/probe-two-source-split.mjs, every scoreable
// replay, 15 Oct 2026): on every frame whose splits all tie, between one pair, the record names the lower index --
// 7 of 7, every one left open by the chain (two Foxes four times; a Fox or Falco beside a Jigglypuff, a Falco or a
// Sheik three), and every one an exact tie, the two knockbacks the same to float precision. A near tie is not one:
// a Fox at 119.484 and a Jigglypuff at 119.488 went to the Jigglypuff (20220424T213312 f3991, scored against
// lastHitBy), so only an exact tie, within KNOCKBACK_EXACT_TIE, goes to the lower index, and a near one stays
// open as before.
//
// Measured over the whole collection (SDS_EXPERIMENTS=split-tie-lower, 15 Oct 2026, .cache/full-stx against the
// default at 6b69763), every answer compared: labelled 197,465 / 22, 38 open -> 197,472 / 22, 31 open, seven open
// hits answered; 600-1700 171,072 -> 171,079 and 3000-5356 352,079 / 71 -> 352,084 / 70, eleven open hits answered
// and an error fixed (20220426T134859 f822); replays 1-600, broken and flinchless unchanged; two right answers moved
// here, each to the same player, and nothing anywhere turned wrong or open. Allowing every tie within
// KNOCKBACK_TIE (.cache/full-stl) answered the same and made two errors on the replays before 3.16: f3991 above,
// a near tie the larger knockback won, and 20220517T195312 f3201, not read. SDS_NO_SPLIT_TIE_LOWER=1 turns it off.
const KNOCKBACK_EXACT_TIE = 0.001;
function splitTieLower() {
  return process.env.SDS_NO_SPLIT_TIE_LOWER !== "1";
}
function hitlagForWhole(D, electric, crouching) {
  const base = Math.trunc(D * Math.fround(1 / 3) + 3);
  const scaled = Math.trunc(base * (electric ? ELECTRIC_HITLAG : 1));
  return crouching ? Math.trunc(scaled * (2 / 3)) : scaled;
}
// Projectiles as the split's sources. The split's candidates were the fighters who
// froze afresh or clanked, read at their attack, and its own record says what that leaves out: "an item or
// projectile" (OUTSTANDING.md 2e, "Not split, and why"). 20260713T151014 f4959: a Falco's laser and a Fox's jab took a
// Jigglypuff together, 6.40, freezing her 4 where one hit of 6 freezes 5; the trade rule gave it to the Fox, whose jab
// deals 4 at most, and the record names the Falco -- the laser's knockback, set by its weight-set 5, 24.1 on her
// against the jab's 21.4. 20260722T104617 f10193: a Falco's down-throw shot and a Sheik's needle on a Luigi, 1.82 and
// 3.00, the freeze 6 the needle's whole 3 times the shot's electric 1.5, the shot the larger knockback (its base 30).
// A spent projectile is a source where the game says it landed: a laser vanishing with its beam on the victim
// (inLaserBeam), a needle bouncing within NEEDLE_HIT_RADIUS of their feet, and its owner's lastAttackLanded turning to
// its move on the frame (an item's hit writes it, ftColl_80078998 through ftColl_800763C0, ft/ft_0763.c at 79b13a3).
// [And, since 29 Oct 2026, a needle gone on the frame within NEEDLE_HIT_RADIUS of their feet on the frame before, its
// own lifetime not run out, and one whose owner's lastAttackLanded stood at its move: a needle that lands bounces one
// time in three, and a value standing says nothing against a landing -- the needle reading in the loop below.]
// Its damage is its hitbox's as made, staled then (projectileBase, factorAt); its knockback its hitbox's, read off the
// disc: Falco's and Fox's lasers PlFc.dat and PlFx.dat article 0, the Blaster's shot state 0 and a throw's state 1
// (scripts/read-reflection-data.mjs); Sheik's thrown needle PlSk.dat article 0, description 0
// (scripts/read-item-scripts.mjs). A throw's shot fired and landed on the frame never reaches the item list: its
// Blaster beside the victim on a frame the throw fires (throwFiresNow, resolveViaThrowLaser), staled by the throw
// before it first landed (a shot takes the throw's attack, it_8027B070) -- where it dealt 1 or more: one under 1 is
// not destroyed by its hit (read since, 29 Oct 2026: OUTSTANDING.md 2e, "A shot and another fighter's hit on a thrown
// fighter"). And where a projectile is a source and no
// candidate's one hit deals the whole sum, the split is asked whatever the freeze says: two hits landed. Measured over the
// whole collection (SDS_EXPERIMENTS=split-projectiles, .cache/full-spc against .cache/full-ssnd, beside
// thrown-body-phantom and sheik-chain-carry, each changed answer put to its change by re-running it under each alone,
// .cache/debug/attribute.mjs), every answer compared: f4959 fixed and f10193 answered, and sixteen right answers moved
// to the split from the launch rules, the trade rule and move timing -- six over the scoreable replays, three over
// replays 1-600, seven over the older ones -- the same player each; nothing anywhere turned wrong or open.
// SDS_NO_SPLIT_PROJECTILES=1 turns it off.
// Not the game's in one respect, read since (28 Oct 2026, the missile's source below): these sources carry their
// unstaled figure as the knockback's d (box.damage = base, a throw's shot's 2; a bomb's bombDamages figure), where
// ftColl_80077C60 (ft/ftcoll.c at 79b13a3) logs an item's hit at its staled damage's whole number, which
// ftColl_8007A06C passes as d. Falco's Blaster shot (weight-set) and Fox's lasers (no knockback) do not read d; a Falco
// throw's shot, a needle and a bomb do. Not changed; what it would move is not measured.
function splitProjectiles() {
  return process.env.SDS_NO_SPLIT_PROJECTILES !== "1";
}
// The split's none-alone reading asked of fighters' hits too, not only where a projectile is a source: where at least
// two candidates are and no candidate's one option deals the whole sum, two hits landed, whatever the freeze says. The
// victim's freeze cannot show two hits whose larger's whole damage freezes as their sum's does -- a 2 and a 0.58, whole
// 2 either way; a 3 and a 1.82, whose whole 4 freezes 4 as 3 does -- and the attackers' (byAttackers, in the split)
// only where two of them froze afresh unhurt. 20221203T011220 f10595: a grounded Jigglypuff took 2.58 from a
// Jigglypuff's down aerial and a Pikachu's jab, all three freezing 3 -- one hit of the sum's whole 2 freezes 3 -- and
// the down aerial deals 2 at most; f10600, five frames on, the same pair, 2.54. Both pairings credit the down aerial's
// owner, lastHitBy's (an older replay), by knockback (69.7, or 59.7 by its 30-degree box, against the jab's 31.9). Read
// first by the residue investigation of 30 Oct 2026 (group D's OPD_NONE_ALONE, in a scratch copy,
// .cache/debug/opD-ra.mjs), its verifier answering f10595 and f10600 with it alone (.cache/debug/opDv-trace.mjs) and
// 20220621T204614 f5106 only beside the ground and air bits (hitbox-ground-air), and counted first by the
// investigation over 429 games of D:/Slippi/doubles (68,774 scored rows, .cache/debug/opD-walk2.mjs N): no chain answer
// changed. It reaches the held branch's split too (heldBy), where the attackers' freezes are not asked: a holder
// frozen beside a striker on a held victim, each option short of the sum, is two hits there. Counted then by the build
// of 30 Oct 2026 (.cache/debug/flags-cost.mjs, summed by flags-cost-sum.mjs; every answer row of every scored game of
// D:/Slippi/doubles and D:/Slippi/2026-10, 5,427 games and 897,432 rows, blinded as each harness blinds, of which the
// 128,560 this batch's two switches can reach were resolved -- FLAGS_FILTER: a fighter in a move with a one-sided
// hitbox on the 45 frames to the hit, or three players frozen afresh or clanked on it), before the guard below: 38
// answers changed, none of the second set's. 3 open -> right (f10595, f10600 and 20220424T215332 f3719); 27 right
// answers moved here or to the held split from the launch rules, move timing, the paired rule and the contested
// signature, the same player each; and 8 broken hits, unscored, 3 keeping their player and 5 moving from the holder
// (paired) to a striker (held-split): 20220607T182105 f10836 and f10875, and 20220620T142808 f11303, f11340 and
// f11385. f11303 is 2.76: a Jigglypuff's pummel at 0.55, 1.65, and a Fox's down aerial's 3 at 0.74 halved, 1.11, both
// hitboxes weight-set 30 at growth 100, an exact knockback tie credited to the lower index (splitTieLower) -- which
// rests on the log filling in port order, read off seven ties and not off the code (OUTSTANDING.md 2e, "An exact
// knockback tie goes to the lower index"), not on a record (traced by the review of 30 Oct 2026,
// .cache/debug/rev-flags-na-dist.mjs). Nothing scored turned wrong or open. Measured by the harness (SDS_EXPERIMENTS
// with the fifteen other build-1 readings, .cache/full-b1 against .cache/full-rchd and .cache/full-new-head30, every
// changed answer re-run under each switch alone, .cache/debug/attr-b1/join.txt): alone, 3 open hits answered
// (20221203T011220 f10595 and f10600, 20220424T215332 f3719) and 27 right answers moved to another rule, the same
// player; 8 broken rows, which no truth scores, moved, 5 of them from the holder to another fighter frozen afresh on
// the frame with nobody else hurt (and a ninth so, 20220621T202718 f9883, with hitbox-ground-air beside it); nothing
// scored turned wrong or open. On by default; SDS_NO_SPLIT_NONE_ALONE=1 turns it off.
function splitNoneAlone() {
  return process.env.SDS_NO_SPLIT_NONE_ALONE !== "1";
}
// With only fighters' hits as sources, "two hits landed" rests on the option table alone -- every candidate's options
// short of the sum -- so damage the table cannot hold meets it with one attacker, provided a second fighter froze
// afresh or clanked on the frame for any reason (a hurt one counts, read off its state the frame before). Two such
// sources are refused here. A Nana's hit, no follower being a source (the loop reads frame.players alone): refused
// where a Nana froze afresh or clanked on the frame -- the victim's own Nana passed over unless the victim was in a
// thrown state the frame before, since ftColl_80078C70 (ft/ftcoll.c at 598987c) skips a victim of the attacker's own
// player_idx, which a Nana shares with her Popo, unless the victim carries a thrown hitbox's owner and the attacker is
// not its grabber. And an item's hit the split does not offer: refused where an item not the victim's, a prop aside
// (isProp: its damage is its fighter's own), was within ITEM_HIT_RADIUS of the victim on the frame before or its
// laser's beam reached them (inLaserBeam). Two more are not refused: a stale factor the rebuilt table gets wrong, and
// a thrown body's hitbox. The review of 30 Oct 2026 found these open by reading, not by an error: every source of the
// 38 changes above was within about 24 units of the victim (.cache/debug/rev-flags-na-dist.txt). Asked only under
// split-none-alone, and only where no projectile is a source.
// Re-run over the same walk with this guard (.cache/debug/flags-rcost-*.json, 30 Oct 2026): the same 38 changes, row
// for row; it refused none of them.
function splitUnlistedSource(frames, frameNumber, victimIndex, playerIndices, vWas) {
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  for (const j of playerIndices) {
    const now = frame.followers?.[j]?.post;
    const was = prev.followers?.[j]?.post;
    if ((j === victimIndex && !THROWN_STATES.includes(vWas.actionStateId)) || !now || !was) continue;
    if (freshHitlag(now, was) || (REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId))) return true;
  }
  return (prev.items ?? []).some(
    (item) =>
      item.owner !== victimIndex &&
      !isProp(item) &&
      (Math.hypot(item.positionX - vWas.positionX, item.positionY - vWas.positionY) <= ITEM_HIT_RADIUS || (laserBeamOn() && inLaserBeam(frames, frameNumber, item, vWas))),
  );
}
const SPLIT_PROJECTILE_BOXES = {
  [FALCO_LASER_ITEM]: {
    0: { knockbackGrowth: 100, weightSetKnockback: 5, baseKnockback: 0, element: "normal" },
    1: { knockbackGrowth: 100, weightSetKnockback: 0, baseKnockback: 30, element: "electric" },
  },
  [FOX_LASER_ITEM]: {
    0: { knockbackGrowth: 0, weightSetKnockback: 0, baseKnockback: 0, element: "normal" },
    1: { knockbackGrowth: 0, weightSetKnockback: 0, baseKnockback: 0, element: "electric" },
  },
  [SHEIK_NEEDLE_ITEM]: { 0: { knockbackGrowth: 34, weightSetKnockback: 0, baseKnockback: 24, element: "slash" } },
};
const THROWN_ITEM_MOVE = 1;
const BOMB_CONTACT_RADIUS = 3.66;
const BOMB_SPLIT_BOXES = {
  [LINK_BOMB]: {
    contact: { knockbackGrowth: 30, weightSetKnockback: 0, baseKnockback: 60, element: "fire" },
    explosion: { damage: 4, knockbackGrowth: 60, weightSetKnockback: 0, baseKnockback: 60, element: "fire" },
  },
  [YOUNG_LINK_BOMB]: { contact: { knockbackGrowth: 30, weightSetKnockback: 0, baseKnockback: 50, element: "fire" } },
};
// Samus's missile by the state it explodes from, a homing one 0 and a super one 1: PlSs.dat article 2, descriptions 0
// and 1 (scripts/read-item-scripts.mjs) -- 5, growth 20, base 24, size 1.95; 12, growth 100, base 30, size 2.34;
// both fire, neither weight-set.
const MISSILE_SPLIT_BOXES = {
  0: { knockbackGrowth: 20, weightSetKnockback: 0, baseKnockback: 24, element: "fire" },
  1: { knockbackGrowth: 100, weightSetKnockback: 0, baseKnockback: 30, element: "fire" },
};
const MISSILE_HITBOX_RADII = { 0: 1.95, 1: 2.34 };
const MISSILE_EXPLODED = { 0: 2, 1: 3 };
const SPLIT_THROW_SHOT = { Fox: { typeId: FOX_LASER_ITEM, blaster: 74 }, Falco: { typeId: FALCO_LASER_ITEM, blaster: 75 } };
function splitProjectileOptions(frames, frameNumber, victimIndex, playerIndices, characterByIndex, vNow, vWas) {
  const out = new Map();
  const add = (owner, option) => {
    if (!out.has(owner)) out.set(owner, []);
    out.get(owner).push(option);
  };
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const after = new Map((frame.items ?? []).map((it) => [it.spawnId, it]));
  for (const item of prev.items ?? []) {
    const owner = item.owner;
    const box = SPLIT_PROJECTILE_BOXES[item.typeId]?.[item.state];
    if (!box || owner === victimIndex || !playerIndices.includes(owner)) continue;
    const later = after.get(item.spawnId);
    const needle = item.typeId === SHEIK_NEEDLE_ITEM;
    // A needle that lands is usually destroyed, not bounced: it_2725_Logic109_DmgDealt (it/kinds/itseakneedlethrown.c at
    // 79b13a3) puts it in its bounce state 4 only when HSD_Randi(3) == 0, and otherwise returns true, which
    // OnGiveDamageThink's processCallback (it/item.c) takes to destroy it (Item_8026A8EC); its Clanked, DmgReceived and
    // HitShield callbacks have the same one-in-three shape. So a needle gone on the frame is a source where it was within
    // NEEDLE_HIT_RADIUS of the victim's feet on the frame before -- flying then, the needle's only state with a box above
    // -- unless its own lifetime ran out. A flying needle leaves the list that way too:
    // itSeakneedlethrown_UnkMotion0_Anim (itseakneedlethrown.c) returns it_80273130's verdict, true once xD44_lifeTimer
    // has counted down to 0 (it/it_2725.c), and Item_80269528, the item's animation step, set up at process priority 1,
    // runs it and destroys the needle on true, before the procs at 13 the decomp names the item's and the fighters' hit
    // collision (Item_80269C5C, Fighter_procAttackColl; it/item.c and ft/fighter.c at 79b13a3, re-read 29 Oct 2026). So
    // one last showing ITEM_NATURAL_EXPIRY_THRESHOLD or less landed nothing, as resolveViaItem reads every item. The
    // review of 29 Oct 2026 added that guard, after the harness measurement below. It can only take a source away: the
    // review's reading of 20261020T153405 found every one of the 14 flying needles that left the list there showing a
    // timer above 1, the three below among them; whether it takes away any other answer measured below was not read.
    // And its owner's lastAttackLanded standing at the needle's move is no refusal: ftColl_800763C0 (ft/ft_0763.c) writes
    // x208C only where x2094 is empty or the fighter now hit, and leaves it as it was on a repeat of the move on that
    // fighter, so a Sheik whose last victim this is shows nothing as her next needle lands. 20261020T153405 f7261, f7270
    // and f7278: a Sheik's needles and a Peach's down aerial on the Peach's teammate, a Marth (friendly fire, on in the
    // replay's game start), the needle's 2.97, 2.73 and 2.73 and the aerial's 3.00, 2.73 and 2.73 (the investigation's
    // reading: the first needle made at 0.99, before the push of the one that landed on him at f7255), freezing him 4, 3
    // and 3 -- the larger hit's whole 3, 2 and 2 -- each needle vanishing beside him, the Sheik's lastAttackLanded at 18
    // since f7255, the needle's knockback 31.13, 32.22 and 33.23 at the unstaled 3 the split's box carries against the
    // aerial's 26.49, 28.08 and 29.58, the record naming the Sheik (at the needle's staled figure truncated, 2 on all
    // three, the d the missile source below reads an item's hit at, 30.93, 31.80 and 32.61 -- computed on 29 Oct 2026
    // from the percent those figures imply, not re-read; the credit is the same either way); all three open, the needle
    // refused and the split left with one candidate -- and at f7261 not going on at all, his 4 being one hit of 5.97's
    // freeze too. Measured in scratch by the residue investigation of 28 Oct 2026 (copies of this file with the change,
    // .cache/debug/wf-needles-ra.mjs, wf-needles-ref-ra.mjs and wf-needles-cost-ra.mjs, and the walks
    // wf-needles-ref-walk.mjs and wf-needles-cost-walk.mjs), not by the harness: a needle that landed alone bounced
    // 0.31-0.34 of the time over the second set, the main collection's 1700-2999 and its 3600-4200, read from the frame
    // before against the body (wf-needles-ref-walk.mjs); and every hit the harnesses ask in every Sheik and Zelda game
    // of both scored sets, and of the older replays at walk indices 0-1700, 3600-3900 and 4500-4800 (there the current
    // rules re-run only where the copy's answer differed from the answer file), resolved under both
    // (wf-needles-cost-walk.mjs): six open hits answered, every one the truth's -- the three above, 20221212T161453
    // f11439 and f11444 and 20221228T171836 f4539 -- and eleven right answers moved here from the launch rule and the
    // contested signature, the same player each; nothing turned wrong or open. The two halves are separate readings:
    // each alone leaves the three open, f11444 (a bounced needle) is answered by the standing lastAttackLanded alone
    // and f4539 by the vanished needle alone; the harness has measured them only together. It answers neither
    // 20220506T223053 f261 nor 20220629T232706 f398 (OUTSTANDING.md 2d), and about 1,013 older Sheik and Zelda games
    // were not walked. Measured with the other readings of the residue investigation of 28 Oct 2026, all on together
    // (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
    // under each alone (.cache/debug/attr-rx28/join.txt): seven open hits answered, the truth's each -- the three above
    // over the second set, and over the older replays f11439, f11444, f4539 and 20220702T202037 f12018 -- and thirteen
    // right answers moved here, the same player each, eleven from the launch rule, 20220630T001713 f5863 from the
    // contested signature and 20221123T153940 f7058 from move timing: five over the main collection's scoreable
    // replays, one over the second set (20261009T161631 f53) and seven over the older replays. f12018, f7058 and
    // 20220614T170529 f4267 are in games the scratch walks had not reached. And with Samus's missile a source too
    // (split-missile, below), 20221214T230452 f9460, open, was answered, which neither answers alone; f261 and f398
    // did not change; nothing anywhere turned wrong or open. SDS_NO_SPLIT_VANISHED_NEEDLE=1 turns it off.
    const vanishedNeedle = needle && !later && process.env.SDS_NO_SPLIT_VANISHED_NEEDLE !== "1" && !(item.expirationTimer <= ITEM_NATURAL_EXPIRY_THRESHOLD);
    if (needle ? later?.state !== NEEDLE_BOUNCED_STATE && !vanishedNeedle : !!later) continue;
    const reached = vanishedNeedle
      ? Math.hypot(item.positionX - vWas.positionX, item.positionY - vWas.positionY) <= NEEDLE_HIT_RADIUS
      : needle ? Math.hypot(later.positionX - vNow.positionX, later.positionY - vNow.positionY) <= NEEDLE_HIT_RADIUS : inLaserBeam(frames, frameNumber, item, vWas);
    if (!reached) continue;
    const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, item.spawnId);
    if (!spawn || spawn.owner !== owner) continue;
    const oNow = frame.players[owner]?.post;
    const oWas = prev.players[owner]?.post;
    const stood = needle && process.env.SDS_NO_SPLIT_VANISHED_NEEDLE !== "1" && oWas?.lastAttackLanded === spawn.moveId && oNow?.lastAttackLanded === spawn.moveId;
    if (!oNow || !oWas || ((oNow.lastAttackLanded === oWas.lastAttackLanded || oNow.lastAttackLanded !== spawn.moveId) && !stood)) continue;
    let base = projectileBase(item.typeId, spawn.moveId);
    let madeAt = spawn.frame;
    if (item.typeId === FOX_LASER_ITEM && spawn.moveId === BLASTER_MOVE && frameNumber - spawn.frame >= FOX_LASER_LATE_AGE) {
      base = FOX_LASER_LATE_DAMAGE;
      madeAt = spawn.frame + FOX_LASER_LATE_AGE;
    }
    if (base == null) continue;
    const f = staleMoves.factorAt(frames, madeAt, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId);
    if (f != null) add(owner, { lo: Math.fround(base * f), box: { ...box, damage: base }, charge: 1 });
  }
  // A Link's or Young Link's bomb, thrown or dropped, with its owner's lastAttackLanded turning to the thrown item's move,
  // 1, on the frame: its contact hitbox landed (ftColl_800763C0 writes x208C beside an item's hit), whether the bomb went
  // off on it or not. Over every Link and Young Link game of both scored sets (.cache/debug/bomb-split.mjs, 24 Oct 2026),
  // 440 hits had that shape with the bomb exploding and the victim's damage one of its figures, and 50 with the bomb
  // staying as it was, every one the record's owner's. Its damage is
  // its figures (bombDamages), unstaled; its knockback its hitbox's, read off the disc (PlLk.dat and PlCl.dat article 0,
  // description 1: Link's 1, growth 30, base 60, Young Link's 2, growth 30, base 50; a Link's explosion, out on its frame
  // 0, description 2: 4, growth 60, base 60; all fire, none weight-set; scripts/read-item-scripts.mjs); its reach its
  // contact hitbox's, 3.66, swept over the frame against the victim's body as an item's own hitbox is (itemHitboxReached).
  // 20261014T152413 f4340: a Marth's Dolphin Slash on its frame 10, 7 at 0.92, 6.44, and a Young Link's bomb's contact,
  // 2.00, on the Young Link's teammate, 8.44, freezing her 5 -- the larger hit's whole 6 -- the bomb's knockback 57.2
  // against the Marth's 48.6, the record naming the Young Link; open. And 20261014T164003 f5967: a Jigglypuff's down aerial
  // hit a Young Link's dropped bomb and froze it, then hit his teammate, a Sheik, on the frame the frozen bomb did, 2 and
  // 2 + 3 x 0.74 - 0.4 at the speed the aerial gave it, 3.81, 5.81, freezing her 4 -- the bomb's whole 3 -- its knockback
  // the larger, the record naming the Young Link; open. Measured (SDS_EXPERIMENTS=split-bombs, .cache/full-sbx against
  // .cache/full-bhx, both scored sets and the older replays, every answer compared, 24 Oct 2026): both answered, and no
  // other answer changed anywhere. SDS_NO_SPLIT_BOMBS=1 turns it off.
  if (process.env.SDS_NO_SPLIT_BOMBS !== "1") {
    for (const item of prev.items ?? []) {
      const owner = item.owner;
      const box = BOMB_SPLIT_BOXES[item.typeId];
      if (!box || (item.state !== BOMB_THROWN && item.state !== BOMB_DROPPED) || owner === victimIndex || !playerIndices.includes(owner)) continue;
      const later = after.get(item.spawnId);
      if (!later || ![BOMB_THROWN, BOMB_DROPPED, BOMB_EXPLODING].includes(later.state)) continue;
      const oNow = frame.players[owner]?.post;
      const oWas = prev.players[owner]?.post;
      if (!oNow || !oWas || oNow.lastAttackLanded === oWas.lastAttackLanded || oNow.lastAttackLanded !== THROWN_ITEM_MOVE) continue;
      const feet = [vWas.positionX, vWas.positionY];
      const reach = segmentDistance([item.positionX, item.positionY], [later.positionX, later.positionY], feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]);
      if (reach > LASER_REACH - LASER_HITBOX_RADIUS + BOMB_CONTACT_RADIUS) continue;
      for (const d of bombDamages(item)) add(owner, { lo: d, box: { ...(d === box.explosion?.damage ? box.explosion : box.contact), damage: d }, charge: 1 });
    }
  }
  // Samus's missile exploding on the frame, a homing one 0 -> 2 and a super one 1 -> 3 (the explosions
  // ITEM_HIT_SIGNATURES and MORE_ITEM_SIGNATURES read as its hit), its path over the frame within the bombs' reach of
  // the victim's body, its own size in the bomb's place, and its owner's lastAttackLanded the missile's move after the
  // frame, turned or standing. Standing has two causes in ftColl_800763C0 (ft/ft_0763.c at 79b13a3): a repeat of the
  // same move leaves x208C as it was, and a last victim (x2094) other than the fighter now hit leaves it unwritten --
  // so a missile can land with its owner's value some other move and fail this, and the other sources' gate, a turn on
  // the frame, would not answer the hit below, where either cause would do (the Samus's missile before had hit a Bowser
  // on f10534, still tumbling; the replay cannot say which). Its damage is its description's figure at the owner's
  // stale factor when it was made (samusProjectileDamage, factorAt): an item's hitbox is staled as it is set
  // (it_80272460, it/itcoll.c, through ft_80089228). Its knockback's d is that figure truncated, not the unstaled whole
  // a fighter's hit logs: ftColl_80077C60 (ft/ftcoll.c) logs an item's hit with (size_t) raw_dmg, the hitbox's damage
  // (it_8026B1D4), and ftColl_80079AB0 reads it. 20230105T160607 f10589, scored against lastHitBy: a Mario's grounded
  // cape, 10 at 0.90000004, and a Samus's super missile, 12 at 0.79999995, on her own teammate, a Marth, 9.000000 +
  // 9.599999 = 18.60, freezing him 6 -- the larger whole 9 -- the missile's knockback 94.61 at d 9 against the cape's
  // 85.08; the recorded launch, (-2.0070188, 2.0070188), the missile's at d 9 to float precision and not at 12 or 9.6;
  // lastHitBy names the Samus, and the contested signature had given it to the Mario, whose lastAttackLanded alone
  // turned. Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f10589-ra.mjs, built by
  // wf-f10589-make-ra.mjs, against the stock resolver; the walks wf-f10589-walk.mjs, wf-f10589-ref-walk.mjs and
  // wf-f10589-cost-walk.mjs), not by the harness: over the 913 hurt victims on frames a Samus missile exploded, in all
  // 245 Samus games of both sets, blinded as the harness blinds, three answers changed -- f10589 wrong -> right;
  // 20220609T165538 f4462 open -> right, a Captain Falcon's 8 and the missile's 12 on the Samus's teammate, freezing 7;
  // and 20260708T180539 f578 right -> right, the same player, from the launch rules to the split -- and nothing turned
  // wrong or open. Without the lastAttackLanded gate, over the 825 on the super missile's 1 -> 3 alone, the same
  // changes; with the unstaled 12 or 5 as d, no split answer changed. The cost walk, both harnesses' loops over every
  // Samus game (44,180 hits), found the same three, the missile an option on 6 hits, three left open either way -- one,
  // 20230110T202014 f10026, an option for the victim's teammate Samus where lastHitBy names a Sheik, open only because
  // the Sheik did not freeze. And on 764 hits a missile's staled figure dealt alone, of the 363 where d truncated
  // differs from the unstaled whole, the truncated d alone fits the recorded launch on 342, the whole and the staled
  // float on none. An explosion is not by itself a landing: the missile goes off too as its life timer runs out
  // (it_802B63F8; xD44_lifeTimer, the replay's expirationTimer by slippi-ssbm-asm's SendItemInfo.s at 3948055), on
  // meeting the stage (it_8026E71C), on a clank or a shield, and once its owner's missile count
  // (ftSs_SpecialS_8012A068, one a missile, ftSs_SpecialS_8012A074) stands two or more past the one it spawned at
  // (isSamusmissile_MotionAnim; it/kinds/itsamusmissile.c and ft/kinds/ftSamus/ftsamusspecialn.c at 79b13a3), and
  // nothing here tells those from a hit but the reach and the gate. Measured with the other readings of the residue
  // investigation of 28 Oct 2026, all on together (29 Oct 2026, .cache/full-rx28 against .cache/full-shtx, both scored
  // sets and the older replays), every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): f10589
  // fixed over replays 600-1700 and f4462 answered over 3000-5356, each for lastHitBy's Samus; f578's right answer
  // moved from the launch rule to the split over the scoreable replays, the same player (a homing missile, 0 -> 2, on
  // its owner's teammate, beside the other side's Samus); and 20221214T230452 f9460, over replays 1-600, answered for
  // lastHitBy's Samus only beside a needle read vanished (split-vanished-needle), her super missile and a Sheik's
  // needle on a Fox; nothing anywhere turned wrong or open. It asks nothing of its victim's state, so beside split-held
  // and split-thrown it reaches a held or thrown victim, its option halved there and its d not (ftColl_80077C60 halves
  // an item's damage by x128 on a fighter whose victim_gobj is set, and logs raw_dmg unhalved); every changed answer of
  // the all-on arm is reproduced by one setting alone or by one of five pairs, none of them this with split-held or
  // split-thrown (join.txt), so neither pair is measured apart. SDS_NO_SPLIT_MISSILE=1 turns it off.
  if (process.env.SDS_NO_SPLIT_MISSILE !== "1") {
    for (const item of prev.items ?? []) {
      const owner = item.owner;
      const box = MISSILE_SPLIT_BOXES[item.state];
      if (item.typeId !== SAMUS_MISSILE_ITEM || !box || owner === victimIndex || !playerIndices.includes(owner)) continue;
      const later = after.get(item.spawnId);
      if (!later || later.state !== MISSILE_EXPLODED[item.state]) continue;
      const feet = [vWas.positionX, vWas.positionY];
      const reach = segmentDistance([item.positionX, item.positionY], [later.positionX, later.positionY], feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]);
      if (reach > LASER_REACH - LASER_HITBOX_RADIUS + MISSILE_HITBOX_RADII[item.state]) continue;
      const spawn = staleMoves.spawnOf(frames, frameNumber, playerIndices, characterByIndex, item.spawnId);
      if (!spawn || spawn.owner !== owner || frame.players[owner]?.post?.lastAttackLanded !== spawn.moveId) continue;
      const base = samusProjectileDamage(item)?.[0];
      if (base == null) continue;
      const f = staleMoves.factorAt(frames, spawn.frame, frameNumber, playerIndices, characterByIndex, owner, spawn.moveId);
      if (f == null) continue;
      const lo = Math.fround(base * f);
      add(owner, { lo, box: { ...box, damage: Math.trunc(lo) }, charge: 1 });
    }
  }
  for (const owner of playerIndices) {
    if (owner === victimIndex) continue;
    const info = infoFor(characterByIndex?.get(owner));
    const shot = info ? SPLIT_THROW_SHOT[info.name] : null;
    if (!shot || !throwShotFrames() || !throwFiresNow(frames, frameNumber, owner, info.name)) continue;
    const blaster = (prev.items ?? []).find((it) => it.typeId === shot.blaster && it.owner === owner);
    if (!blaster || Math.hypot(blaster.positionX - vWas.positionX, blaster.positionY - vWas.positionY) > THROW_LASER_RADIUS + THROW_SHOT_SPEED[shot.blaster]) continue;
    const was = prev.players[owner].post;
    const moveId = moveIdOf(info.name, was.actionStateId);
    if (moveId == null || moveId === 1) continue;
    const factors = [
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, moveId, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, owner, moveId),
    ].filter((f) => f != null);
    const box = { ...SPLIT_PROJECTILE_BOXES[shot.typeId][THROW_SHOT_STATE], damage: 2 };
    for (const f of factors) add(owner, { lo: Math.fround(2 * f), box, charge: 1 });
  }
  return out;
}

function resolveViaTwoSourceSplit(frames, frameNumber, victimIndex, playerIndices, characterByIndex, heldBy = null) {
  if (process.env.SDS_NO_TWO_SOURCE_SPLIT === "1") return null;
  const frame = frames?.[frameNumber];
  const prev = frames?.[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas || !freshHitlag(vNow, vWas)) return null;
  const sum = hitDamage(vNow, vWas);
  if (!(sum > 0.001)) return null;
  const heldOrThrown = (s) => inRange(s, [0xdf, 0xe8]) || inRange(s, [0xef, 0xf2]) || inRange(s, [266, 304]);
  // A thrown victim whose thrower is not hurt and whose throw does not let go on the frame: neither the transfer nor the
  // release is in it, and every hit is halved but the thrower's own fighter hitboxes -- the halving's exemption is the
  // holder's, and a fighter hit's alone (inlineB3 and ftColl_800765F0 skip x128 where the victim's victim_gobj is the
  // attacker; damageFitsExactly's note) -- a shot halved whoever's it is (ftColl_80077C60 tests no owner; ft/ftcoll.c
  // at 79b13a3). 20261019T192129 f5593: a Fox down-throwing a Jigglypuff, his shot on frame 23 (throwFiresNow), 2
  // halved, and her teammate Fox's down aerial on its frame 5, 3 halved: 2.50, freezing her 3, the aerial credited by
  // its knockback (a Fox shot has none), the record naming it. Counted first, in scratch
  // (.cache/debug/split-thrown.mjs, the split asked alone, outside the chain, of every hurt thrown victim of the
  // scoreable replays and the second set, 24 Oct 2026, against the record): nine hits it had declined it answered,
  // every one the record's, none wrong. Measured beside the shot timer (.cache/full-shtx against .cache/full-ptxd, both
  // scored sets and the older replays, every answer compared): no answer moved to or from the split. Measured with the
  // other readings of the residue investigation of 28 Oct 2026, all on together (.cache/full-rx28 against
  // .cache/full-shtx, both scored sets and the older replays), every changed answer re-run under each alone and five
  // pairs (.cache/debug/attr-rx28/join.txt): with resolveViaItemOwnerSignature's deferral (item-owner-defer) f5593
  // fixed, the second set's broken hit, P3 item-owner -> P2 two-source-split, given by the two together and by
  // neither alone; alone it gave none of the changed answers, and beside split-held nothing split-held does not give
  // alone; nothing anywhere turned wrong or open. SDS_NO_SPLIT_THROWN=1 turns it off.
  let holder = null;
  if (process.env.SDS_NO_SPLIT_THROWN !== "1" && THROWN_STATES.includes(vWas.actionStateId) && THROWN_STATES.includes(vNow.actionStateId)) {
    const pair = PAIRS[vWas.actionStateId];
    const throwers = pair ? playerIndices.filter((i) => i !== victimIndex && pair.attackerStates.includes(prev.players[i]?.post?.actionStateId)) : [];
    if (throwers.length !== 1) return null;
    holder = throwers[0];
    const hNow = frame.players[holder]?.post;
    const hWas = prev.players[holder]?.post;
    const hName = infoFor(characterByIndex?.get(holder))?.name;
    if (!hNow || !hWas || !hName || hitDamage(hNow, hWas) > 0.001 || throwLetGo(frames, frameNumber, holder, hName)) return null;
  } else if (heldBy != null) {
    // A held victim, asked from the held branch with its one holder (SDS_NO_SPLIT_HELD, there): every hit halved but
    // the holder's, as on a thrown one, and the heldOrThrown guard below passed by. Asked without a holder -- as the
    // item-owner rule and the item signature's two-hit fallback ask it -- a held victim is still turned away.
    if (!inRange(vWas.actionStateId, HELD_RANGE) || !inRange(vNow.actionStateId, HELD_RANGE)) return null;
    holder = heldBy;
  } else if (heldOrThrown(vWas.actionStateId) || heldOrThrown(vNow.actionStateId)) return null;
  const halved = (lo, fighter) => (holder != null && fighter !== holder ? Math.fround(lo) * HELD_DAMAGE_SCALE : lo);
  const side = sideForBoxes(vNow, vWas);
  const crouching = freezeCrouched(vNow, vWas);
  const plainOne = hitlagForWhole(lowerWhole(sum), false, crouching);
  // An electric credited hit (the two-hit freeze, above), asked only where a candidate has an
  // electric hitbox.
  const electricFreeze = twoHitFreeze() && electricLength(vNow.hitlagRemaining, sum);
  const P = (f, j) => f?.players[j]?.post;
  // Or the attackers' own freezes show it: two or more fighters froze afresh on the frame, unhurt, and each for less
  // than one hit of the whole sum freezes the one who lands it (Fighter_procCollResolve freezes an attacker for the
  // damage it dealt, x1914), so none of them dealt it alone. 20260729T160650 f1665: two Foxes' Shines on a third,
  // 9.45, each Fox freezing 4 where a hit of 9 freezes 6 -- and the victim 6, which one plain hit of 9 gives as well as
  // two electric Shines do, so the victim's freeze could not show it. Measured over the whole collection
  // (SDS_EXPERIMENTS=split-attacker-freeze, .cache/full-saf against .cache/full-snl, 21 Oct 2026), every answer
  // compared: three open hits answered, every one the record's -- f1665, 20220406T235819 f1342 and 20220620T184257
  // f6588 -- and no other answer changed anywhere. SDS_NO_SPLIT_ATTACKER_FREEZE=1 turns it off. Not asked of a held
  // victim (heldBy, the held branch's split): a holder not hurt freezes with the fighter they hold where that fighter's
  // damage on the frame is under 6 (OUTSTANDING.md 2b's shared freeze, read in ftCo_8008EC90), so two freezes prove
  // nothing there.
  const byAttackers =
    process.env.SDS_NO_SPLIT_ATTACKER_FREEZE !== "1" &&
    heldBy == null &&
    (() => {
      const froze = playerIndices.filter((j) => j !== victimIndex && P(frame, j) && P(prev, j) && freshHitlag(P(frame, j), P(prev, j)) && !(hitDamage(P(frame, j), P(prev, j)) > 0.001));
      return froze.length >= 2 && froze.every((j) => P(frame, j).hitlagRemaining < hitlagForWhole(lowerWhole(sum), false, false));
    })();
  if (!splitProjectiles() && !(vNow.hitlagRemaining < plainOne) && !electricFreeze && !byAttackers) return null;
  const weight = weightOf(infoFor(characterByIndex?.get(victimIndex))?.name);
  if (weight == null) return null;
  const percent = Math.trunc(vWas.percent) + sum;
  const hits = new Map();
  for (const j of playerIndices) {
    if (j === victimIndex) continue;
    const now = P(frame, j);
    const was = P(prev, j);
    const info = infoFor(characterByIndex?.get(j));
    if (!now || !was || !info) continue;
    const hurt = hitDamage(now, was) > 0.001;
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    if (!freshHitlag(now, was) && !clanked) continue;
    if (inRange(now.actionStateId, GUARD_RANGE) || inRange(was.actionStateId, GUARD_RANGE)) continue;
    const state = hurt || clanked ? was.actionStateId : now.actionStateId;
    const stateFrame = hurt || clanked ? frameNumber - 1 : frameNumber;
    const moveId = moveIdOf(info.name, state);
    if (moveId == null || moveId === 1) continue;
    // A held victim's holder, frozen with the hits on the fighter they hold, is a source only on their pummel's hit
    // frame (heldBy, the held branch's split): the pummel's state, its loop frame in getPummelHitFrame's window, as
    // disambiguateByPummelHitFrame reads it (pummelThatLanded's reach and connect tests are not asked).
    if (heldBy != null && j === heldBy) {
      const hitFrame = getPummelHitFrame(info.name);
      const loopFrame = hitFrame ? now.actionStateCounter % hitFrame.totalFrames : -1;
      if (now.actionStateId !== PUMMEL_STATE || !hitFrame || loopFrame < hitFrame.start || loopFrame > hitFrame.end) continue;
    }
    let boxes = (getMoveHitboxes(info.name, state) ?? []).filter((box) => typeof box.damage === "number" && box.damage > 0);
    // Only the hitboxes out on the frame the move is on, by their windows (2e's damage on the frame the move is on,
    // which every damage test reads; the counter as they read it), where any is: the split had taken every hitbox of
    // the move. 20260809T191128 f1583: two Foxes' up smashes on frame 7 landed 18 each on a third Fox, 36.00, all
    // three freezing 9, the record naming the lower index -- an exact tie (splitTieLower) -- but the split also paired
    // the up smash's 18 with its late 13 (frames 10-17), each charged, which sums to 36 and freezes 9 as well and
    // credits the other Fox, and so left it open. Measured over the whole collection (SDS_EXPERIMENTS=split-boxes-
    // on-frame, .cache/full-sbf against .cache/full-pfd, 20 Oct 2026), every answer compared: three open hits answered,
    // every one right -- f1583; 20250412T203440 f306, two Foxes' forward aerials on a Sheik on their own hits, frame 7's
    // and frame 16's; and 20220816T183040 f9914 -- and nothing else changed anywhere. SDS_NO_SPLIT_BOXES_ON_FRAME=1
    // turns it off.
    // Since (29 Oct 2026): f9914 is answered ahead of the split, for the same fighter, by the two-hit launch's
    // direction (resolveViaTwoHitLaunch).
    if (process.env.SDS_NO_SPLIT_BOXES_ON_FRAME !== "1") {
      const windows = getMoveDamageWindows(info.name, state);
      if (windows?.totalFrames) {
        const at = (hurt || clanked ? counterOneFrameOn(was) : now.actionStateCounter) % windows.totalFrames;
        const out = boxes.filter((box) => (box.windows ?? []).some((w) => at >= w.start && at <= (w.end ?? windows.totalFrames - 1)));
        if (out.length) boxes = out;
      }
    }
    // Only those that can hit the victim's side (hitbox-ground-air, sideForBoxes): 20220413T211542 f4001, a grounded
    // Jigglypuff in DamageHi2 took a Sheik's neutral aerial, 14, and a Jigglypuff's down aerial, 2 at 0.91, freezing 7;
    // the aerial's 270-degree 2 out-knocks the 14 and its 30-degree 2 does not, so the split credited both and left it
    // open -- and the 30-degree boxes hit only a victim in the air (PlPr.dat subaction 72; the residue investigation's
    // verifier, .cache/debug/opDv-hbflags.mjs, 30 Oct 2026). A move whose hitboxes out on the frame can none of them
    // hit the victim's side is no source.
    boxes = boxesReaching(boxes, side);
    if (!boxes.length) continue;
    const factors = [
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, j, moveId),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, j, moveId, { beforeOwnAttack: true, stateFrame }),
    ].filter((f) => f != null);
    const charge = SMASH_MOVE_IDS.includes(moveId) ? (getSmashCharge(info.name, state)?.multiplier ?? 1.3671) : 1;
    const options = [];
    for (const box of boxes) for (const f of factors) options.push({ lo: halved(Math.fround(box.damage * f), j), box, charge });
    if (options.length) hits.set(j, options);
  }
  if (splitProjectiles()) {
    const shots = splitProjectileOptions(frames, frameNumber, victimIndex, playerIndices, characterByIndex, vNow, vWas);
    for (const [owner, options] of shots) hits.set(owner, [...(hits.get(owner) ?? []), ...options.map((o) => ({ ...o, lo: halved(o.lo, null) }))]);
    // Where a projectile is a source and no candidate's one hit deals the whole sum: two hits, whatever the freeze says.
    // And where only fighters' hits are (splitNoneAlone), no source the table cannot hold beside them (splitUnlistedSource).
    const fightersAlone = splitNoneAlone() && !splitUnlistedSource(frames, frameNumber, victimIndex, playerIndices, vWas);
    const noneAlone = (shots.size > 0 || fightersAlone) && hits.size >= 2 && [...hits.values()].every((options) => options.every((o) => o.lo * o.charge < sum - EXACT_DAMAGE_TOLERANCE));
    if (!(vNow.hitlagRemaining < plainOne) && !electricFreeze && !byAttackers && !noneAlone) return null;
  }
  if (electricFreeze && ![...hits.values()].some((options) => options.some((o) => o.box.element === "electric"))) return null;
  const candidates = [...hits.keys()];
  const credited = new Set();
  let splits = 0;
  for (let a = 0; a < candidates.length; a++)
    for (let b = a + 1; b < candidates.length; b++)
      for (const ha of hits.get(candidates[a]))
        for (const hb of hits.get(candidates[b])) {
          const lo = Math.max(ha.lo, sum - hb.lo * hb.charge);
          const hi = Math.min(ha.lo * ha.charge, sum - hb.lo);
          if (lo > hi + EXACT_DAMAGE_TOLERANCE) continue;
          const xa = Math.min(Math.max((lo + hi) / 2, ha.lo), ha.lo * ha.charge);
          const xb = sum - xa;
          // Each hit's landed damage: under the two-hit freeze (above), a hit that does not charge
          // lands its option's own float, truncated as the game truncates it; a charged smash, and
          // every hit without it, the split's, read a hair over.
          const landedA = twoHitFreeze() && ha.charge === 1 ? ha.lo : xa + 1e-6;
          const landedB = twoHitFreeze() && hb.charge === 1 ? hb.lo : xb + 1e-6;
          const largerBox = landedA >= landedB ? ha.box : hb.box;
          const kbA = knockbackUnits(ha.box, ha.box.damage * (ha.charge > 1 ? xa / ha.lo : 1), percent, weight);
          const kbB = knockbackUnits(hb.box, hb.box.damage * (hb.charge > 1 ? xb / hb.lo : 1), percent, weight);
          // The freeze's multiplier is the credited hit's element, and its damage the larger hit's
          // whole number (the two-hit freeze, above).
          const elementBox = twoHitFreeze() && kbA != null && kbB != null ? (kbA >= kbB ? ha.box : hb.box) : largerBox;
          const larger = Math.trunc(Math.max(landedA, landedB)) || 1;
          if (hitlagForWhole(larger, elementBox.element === "electric", crouching) !== vNow.hitlagRemaining) continue;
          splits++;
          if (kbA == null || kbB == null) continue;
          const tie = Math.abs(kbA - kbB) < KNOCKBACK_TIE;
          const exactTie = Math.abs(kbA - kbB) < KNOCKBACK_EXACT_TIE;
          // A near tie, past float precision, to the larger knockback, as the game's strict comparison has it
          // (ftColl_8007A06C). 20260716T181506 f5906: a Fox's Shine, 83.600, and a Peach's down smash, 83.543 -- 14
          // at 0.89 and the Shine's 5, freezing 7 times the Shine's 1.5 -- the record naming the Fox. Measured over the
          // whole collection (SDS_EXPERIMENTS=split-near-larger, .cache/full-snl against .cache/full-fin2, 21 Oct 2026),
          // every answer compared: four open hits answered, every one the record's -- f5906, 20221217T212434 f7435,
          // 20220424T213312 f3991 (the Fox at 119.484 and the Jigglypuff at 119.488 that giving near ties to the lower
          // index had got wrong, above) and 20220517T195312 f3201 -- and no other answer changed anywhere.
          // SDS_NO_SPLIT_NEAR_LARGER=1 turns it off.
          // Corrected (29 Oct 2026): "every one the record's" holds for f5906 alone -- f7435, f3991 and f3201 are
          // older replays, lastHitBy their truth. And all three are answered ahead of the split since, for the same
          // fighter, by the two-hit launch's direction (resolveViaTwoHitLaunch).
          const nearLarger = process.env.SDS_NO_SPLIT_NEAR_LARGER !== "1" && tie && !exactTie;
          credited.add(tie && !nearLarger ? (splitTieLower() && exactTie ? Math.min(candidates[a], candidates[b]) : "tie") : kbA > kbB ? candidates[a] : candidates[b]);
        }
  if (!splits || credited.size !== 1 || credited.has("tie")) return null;
  const [pick] = credited;
  return { index: pick, method: "two-source-split" };
}

function resolveViaLaunchSpeed(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const frame = frames?.[frameNumber];
  const prevFrame = frames?.[frameNumber - 1];
  if (!frame || !prevFrame) return null;
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return null;
  // A throw release launches its victim with no hitbox at all, so there is
  // nothing on the disc to predict it from and this channel cannot see the
  // thrower. Left to itself it names whoever else happens to be swinging: two of
  // the first five wrong answers here were a bystander's forward aerial credited
  // over the player actually throwing the victim (state 220).
  //
  // Asked as "is anybody throwing", this is the same condition over-applied --
  // in a four-player game somebody usually is, and it cost 28 right answers to
  // remove 3 wrong ones. So it asks whether anybody is throwing THIS victim,
  // which is holdsThisVictim's test: the thrower's state names a matching thrown
  // state, and the victim was in it the frame before the release.
  if (
    LAUNCH_GUARDS.has("throw") &&
    playerIndices.some((i) => {
      if (i === victimIndex) return false;
      const state = frame.players[i]?.post?.actionStateId;
      const which = THROW_STATES.indexOf(state);
      if (which === -1) return false;
      return prevFrame.players[victimIndex]?.post?.actionStateId === THROWN_STATES[which];
    })
  )
    return null;
  const fitting = playerIndices.filter((i) => {
    if (i === victimIndex) return false;
    if (launchFits(frame, prevFrame, victimIndex, i, characterByIndex, frames, frameNumber) !== true) return false;
    // And a move has to reach. The knockback formula knows nothing about where
    // anybody was standing, so a fair thrown on the other side of the stage fits
    // the arithmetic perfectly: one of those first five was a candidate 102.2
    // units from the victim, beating the real attacker at 7.8.
    const there = frame.players[i]?.post;
    // A generous absolute cap, which is not the same thing as the reach cap above.
    // Move reach says what this particular move can touch, and gating on it undoes
    // the whole point of a channel that needs no distance. This only rules out a
    // candidate no move in the game could reach from: one of the wrong answers
    // left was a forward aerial 102.2 units away, beating a Shine at 7.8.
    if (LAUNCH_GUARDS.has("far") && there && Math.hypot(there.positionX - victimPost.positionX, there.positionY - victimPost.positionY) > LAUNCH_FAR_RADIUS) return false;
    return true;
  });
  return fitting.length === 1 ? { index: fitting[0], method: "launch" } : null;
}

// A Blizzard puff made and spent on one frame. The Blizzard's scripts make no hitbox (PlPp.dat and PlNn.dat subactions
// 311/312 off the disc, scripts/dump-subaction.mjs): fn_80122D2C (ft/kinds/ftPopo/ftpopospeciallw.c at 79b13a3) spawns a
// puff, item 107, every xB8 frames, 5.0 off the disc (both files' special attributes), while a script variable is set --
// command 19 (ftAction_80071820) sets it on frame 15 and clears it on 60 (PlNn.dat subaction 312, its words 4c000001 and
// 4c000002) -- so its puffs first show on its climber's counter 16, 21 ... 56. A puff's script makes its hitbox 3, then 2,
// then 1, ice (PlNn.dat article 1, description 0, scripts/read-item-scripts.mjs), and its first two run in the call that
// spawns it (it_802799E4 and Command_01, itanimlist.c and lbcommand.c at 79b13a3, read by the refute check), so it lands 2
// from the frame it is made and 1 from age 3 -- 2 at a factor on 45 of the 47 hits by puffs gone at ages 1 and 2, 1.00 on
// the 3 at age 3 (.cache/debug/wf-nana-ref-ages.mjs, the 115 games with an Ice Climbers player). One that deals damage
// is destroyed before the frame's item list is written (itClimbersBlizzard_DmgDealt returns true, and it/item.c's
// processCallback destroys an item on it, at 79b13a3), and its spawn id is the game's own count (it/item.c, x1C =
// it_804D6D10++; slippi-ssbm-asm's SendItemInfo.s at 394805595f records it): a puff made and spent on one frame shows
// only as a spawn id no item list carries. 20261007T123333 f140: a Captain Falcon took 1.84 -- 2 x 0.92,
// freezing 3 -- from his own teammate Nana's aerial Blizzard (358, on her counter 36, 17.3 units off) as Popo dashed;
// ids 11, 13, 14, 15 and 19 of that game are in no item list, each on Nana's counter 16 + 5n at a hit, and with nothing
// recorded no rule could see it: left open (.cache/debug/wf-nana-ids.mjs, wf-nana-items.mjs). So: a victim frozen afresh
// as one hit of the damage's whole number freezes, crouched as the hit's own frame has it (freezeCrouched; the copy took
// either, which the cost check flagged); a climbers' body in its Blizzard on a puff's frame within 25 units of them (a
// catch-all: the refute check put a fresh puff some 10 units ahead of its climber and 6 above, its hitbox 3.91 off the
// disc); the damage 2 at the slot's Blizzard factor; and a spawn id that shows in no item list between the frame before
// and the frame after. Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-nana-ra.mjs
// under WF_HIDDEN_PUFF and WF_PUFF_GAP, walked by wf-nana-ab.mjs; wf-nana-cost-ra.mjs under WFC_C and WFC_GAP, by
// wf-nana-cost-run.mjs; each with Nana's pushes), not by the harness, every hit of the 115 games with an Ice Climbers
// player blinded as the harnesses blind them: 13 open hits answered, every one right -- f140, 20221206T160220 f5487,
// replay#bdb07938ac f5195 to f5225 (seven), 20210225T145012 f1476 and f1481, 20210223T020647 f4381 and 20210223T015629
// f10702 -- nothing turned wrong or open, and the spawn-id gap held on all 13. Without Nana's pushes it answers none of
// them: the table held 1.00 for the Blizzard where the game's held less (src/staleMoves.mjs, climberInstances, which this
// is measured with). Measured by the harness with the other readings of that investigation, all on together
// (.cache/full-rx28, .cache/full-new-rx28 and .cache/precision-*-rx28.txt against the shtx arm's), every changed answer
// re-run under each alone and beside climber-instances (.cache/debug/attr-rx28/join.txt): nine open hits answered
// right, every one only with climber-instances -- f140 (the second set), f5487 (replays 0-600) and replay#bdb07938ac's
// seven (600-1700) -- and alone none of them; nothing anywhere turned wrong or open. The other four of the 13 lie in
// 3.9.0 games at walk indices 1700-2999, which carry no record, so neither harness scores them. Not read: a frozen or
// slowed Blizzard would shift the puffs' frames (whether the spawn runs in hitlag is not read); a held victim takes
// half, 1.00, which this leaves alone; and the factor before its climber's own attack is read by Popo's instance, as
// the copy read it.
// SDS_NO_HIDDEN_PUFF=1 turns it off.
const BLIZZARD_STATES = [357, 358]; // SpecialLw, SpecialAirLw
const PUFF_FIRST = 16;
const PUFF_PERIOD = 5;
const PUFF_LAST = 56;
const PUFF_MADE_DAMAGE = 2;
const PUFF_REACH = 25;
// frames -> Map(spawn id -> the first frame an item list carries it)
const spawnIdsShown = new WeakMap();
function spawnIdUnshownAt(frames, frameNumber) {
  let shown = spawnIdsShown.get(frames);
  if (!shown) {
    shown = new Map();
    for (const key of Object.keys(frames)) {
      for (const item of frames[key]?.items ?? []) {
        if (item?.spawnId != null && !(shown.get(item.spawnId) <= Number(key))) shown.set(item.spawnId, Number(key));
      }
    }
    spawnIdsShown.set(frames, shown);
  }
  let lo = -1;
  let hi = Infinity;
  for (const [id, first] of shown) {
    if (first <= frameNumber - 1 && id > lo) lo = id;
    if (first >= frameNumber + 1 && id < hi) hi = id;
  }
  if (hi === Infinity) return false;
  for (let id = lo + 1; id < hi; id++) if (!shown.has(id)) return true;
  return false;
}
function resolveViaHiddenPuff(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (process.env.SDS_NO_HIDDEN_PUFF === "1") return null;
  const now = frames?.[frameNumber]?.players[victimIndex]?.post;
  const before = frames?.[frameNumber - 1]?.players[victimIndex]?.post;
  if (!now || !before || !freshHitlag(now, before)) return null;
  const damage = hitDamage(now, before);
  if (!(damage > 0.001) || hitlagForWhole(Math.trunc(damage) || 1, false, freezeCrouched(now, before)) !== now.hitlagRemaining) return null;
  const move = moveIdOf("Ice Climbers", BLIZZARD_STATES[0]);
  const fits = playerIndices.filter((c) => {
    if (c === victimIndex || infoFor(characterByIndex?.get(c))?.name !== "Ice Climbers") return false;
    const puffing = ["players", "followers"].some((group) => {
      const p = frames[frameNumber][group]?.[c]?.post;
      if (!p || !BLIZZARD_STATES.includes(p.actionStateId) || p.actionStateCounter == null) return false;
      const t = Math.round(p.actionStateCounter);
      if (Math.abs(p.actionStateCounter - t) > 0.01 || t < PUFF_FIRST || t > PUFF_LAST || (t - PUFF_FIRST) % PUFF_PERIOD) return false;
      return Math.hypot(p.positionX - now.positionX, p.positionY - now.positionY) <= PUFF_REACH;
    });
    if (!puffing) return false;
    const factors = [
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, c, move),
      staleMoves.factor(frames, frameNumber, playerIndices, characterByIndex, c, move, { beforeOwnAttack: true, stateFrame: frameNumber - 1 }),
    ].filter((f) => f != null);
    return factors.some((f) => Math.abs(Math.fround(PUFF_MADE_DAMAGE * f) - damage) <= EXACT_DAMAGE_TOLERANCE);
  });
  return fits.length === 1 && spawnIdUnshownAt(frames, frameNumber) ? { index: fits[0], method: "hidden-puff" } : null;
}

/**
 * The one player, other than the one already named, whose move fits the launch --
 * and only when the named player's own move demonstrably does not.
 *
 * Overriding an answer the chain already gave has to clear a higher bar than adding
 * one where it gave none, and the one extra condition here is the whole of that
 * difference: a candidate mid-throw is not redirected TO. They launched their own
 * victim, and a throw release is its own mechanic rather than a hitbox -- and one of
 * the two answers this rule got wrong was a Captain Falcon projected into ThrowUp,
 * fitting 2.5% off, taken over the Fox who really hit. Excluding them takes this
 * rule from 9 right and 2 wrong to 9 and 1, and the labelled total from 196,234 / 87
 * to 196,235 / 86.
 *
 * Deliberately NOT applied inside launchFits, which resolveViaLaunchSpeed also uses.
 * The disc's hitbox against a throw state is real and does hit bystanders: the best
 * fit in this whole channel is a Jigglypuff in ThrowForward whose 7-damage release
 * hitbox predicts a bystander Falco's launch to 0.3%. Excluding those wholesale
 * shuffles which hits resolveViaLaunchSpeed gets wrong without changing how many,
 * and throws that mechanism away for nothing.
 */
function launchPointsElsewhere(frames, frameNumber, victimIndex, namedIdx, playerIndices, characterByIndex) {
  const frame = frames?.[frameNumber];
  const prevFrame = frames?.[frameNumber - 1];
  if (!frame || !prevFrame) return null;
  if (launchFits(frame, prevFrame, victimIndex, namedIdx, characterByIndex, frames, frameNumber) !== false) return null;
  const midThrow = (i) => {
    const now = frame.players[i]?.post;
    const was = prevFrame.players[i]?.post;
    if (!now || !was) return false;
    const state = hitDamage(now, was) > 0.001 ? was.actionStateId : now.actionStateId;
    return THROW_STATES.includes(state);
  };
  const fitting = playerIndices.filter((i) => i !== victimIndex && i !== namedIdx && !midThrow(i) && launchFits(frame, prevFrame, victimIndex, i, characterByIndex, frames, frameNumber) === true);
  return fitting.length === 1 ? fitting[0] : null;
}

function resolveViaLandedSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (!frames) return null;
  const showing = playerIndices.filter((i) => i !== victimIndex && landedSomething(frames, frameNumber, i, infoFor(characterByIndex?.get(i))?.name));
  if (showing.length !== 1) return null;
  // undefined: not a thrown body. null: thrown, and whose cannot be told, so
  // there is no answer here rather than the wrong one.
  const thrower = throwerBehind(frames, frameNumber, showing[0], victimIndex, playerIndices, characterByIndex);
  if (thrower === null) return null;
  if (thrower !== undefined) return { index: thrower, method: "thrown-signature" };
  // A signature whose owner froze afresh on this frame for less than the victim's freeze allows belongs to a smaller
  // hit than the one that froze the victim. The victim freezes for the largest damage among the frame's hits
  // (x183C_applied, ftColl_80076640) and an attacker as long as the victim of their hit, the victim longer only for an
  // electric hit, 1.5 times, and shorter for a crouch (freezeLongEnough, as resolveViaAttackerFreeze reads it). So the
  // victim took a bigger hit than theirs from somebody else. 20250425T162559 f1818: a Ness's forward aerial landed
  // 2.07 on a Captain Falcon and on a Jigglypuff, freezing the Ness 3, on the frame the Falcon's neutral aerial landed
  // 8.44 on a Donkey Kong, who froze 5; the Ness's was the one signature, and the record names the Falcon.
  // Measured with three other changes (.cache/full-x4 against .cache/full-ptd, 20 Oct 2026), each changed answer
  // put to the change that made it by re-running the hit under each alone: f1818 right, by the
  // launch rule; over the older replays one right answer moved to the launch rule, the same player. Nothing anywhere
  // turned wrong or open. SDS_NO_SIGNATURE_FREEZE=1 turns it off.
  if (process.env.SDS_NO_SIGNATURE_FREEZE !== "1") {
    const victimNow = frames[frameNumber]?.players[victimIndex]?.post;
    const victimBefore = frames[frameNumber - 1]?.players[victimIndex]?.post;
    if (victimNow && victimBefore && freshHitlag(victimNow, victimBefore) && connectedThisFrame(frames, frameNumber, showing[0]) === true && !freezeLongEnough(frames, frameNumber, showing[0], victimNow.hitlagRemaining)) return null;
  }
  // Nobody else may be mid-combo on somebody other than this victim. A
  // fighter already working on one player records nothing when they hit
  // another (ftColl_800763C0), so such a player can be the real attacker with
  // the evidence switched off, and the single signature found here belongs to
  // somebody who hit a third person. A player whose combo is with this victim
  // is not a danger: their combo counter moves for it, so they are visible.
  //
  // Asking only "is anybody mid-combo" is the same condition over-applied,
  // and in a four-player game it is nearly always true: it cut this rule from
  // 355 answers to 11 over replays 1-600.
  const hidden = playerIndices.some((i) => {
    if (i === victimIndex || i === showing[0]) return false;
    if (!((frames[frameNumber]?.players?.[i]?.post?.currentComboCount ?? 0) > 0)) return false;
    return !comboIsWith(frames, frameNumber, i, victimIndex);
  });
  // Both answers are given, under names that say how much they are worth.
  // Where nobody's evidence is switched off, the single signature is right
  // 97.5% of the time over replays 1-600 (39 of 40); where somebody mid-combo
  // on a third player could be the real attacker unseen, it is right 85.1%
  // (268 of 315). Refusing the second would trade 268 right answers away to
  // avoid 47 wrong ones, so it is answered and labelled instead.
  //
  // That 85.1% has since been overtaken, and the figure is left standing only
  // because it is what the decision was made on. Over the 700 held-out games
  // 2100-2800, scored against the game's own attack-instance record, the
  // contested answer is right on 345 of 362 labelled hits -- 95.3% -- and 56
  // of 57 flinchless ones. Two ways of using damage to improve it were tried
  // and both are worse, so the rule asks nothing about damage on purpose:
  //
  // - Refusing a contested answer whose damage does not fit the named player's
  //   move: labelled hits go from 114,573 right and 56 wrong to 114,538 and
  //   50 over the 700 held-out games. Six fewer wrong for 35 fewer right, 41
  //   more left open, and a broken hit left open where none had been. The same
  //   trade this comment already rejects, in a narrower place.
  // - Redirecting instead of refusing -- when the damage fits exactly one of
  //   the hidden players rather than the visible one, name them: 114,571 and
  //   58, so two right answers turned wrong, with another pair on flinchless
  //   hits. The one visible signature beats a damage fit even where the damage
  //   does not fit it, which reads as the damage usually not fitting because
  //   two attacks landed on the frame, not because the visible player is
  //   innocent.
  //
  // It is still the least precise rule here that
  // answers in any volume, and still worth having: refusing it now would cost
  // 401 right answers to avoid 18 wrong, a worse trade than the one it was
  // first accepted on. Anyone reading 85.1% and reaching for the delete key
  // should measure before believing either number.
  // Redirecting the contested answer on the victim's own launch. This is the third
  // attempt to improve this rule and the first that works. The two DAMAGE-based
  // ones are recorded above and both came out worse, for the reason that comment
  // gives: with two attacks landing on one frame the victim's percent moves once,
  // by the sum, so the damage fits nobody. The launch vector does not share that
  // failure -- it is written by one hitbox, not summed -- and that difference is
  // the whole of why this one lands.
  //
  // Measured over the scoreable set, against the same baseline the two damage
  // attempts were measured against:
  //
  //   signature-contested     449 right, 19 wrong  ->  447 right, 10 wrong
  //   launch-redirect                                     9 right,  2 wrong
  //   every labelled hit   196227 right, 94 wrong  -> 196234 right, 87 wrong
  //
  // Nine of this rule's nineteen wrong answers turn right and two right ones turn
  // wrong: seven errors gone, seven more hits answered correctly, and broken and
  // flinchless hits untouched. The two it breaks are the cost the error list could
  // not see, and they are the reason this was measured over the whole set before
  // being believed -- over the 92 errors alone it scored 9 fixes and no cost.
  //
  // It is deliberately not applied to resolveViaMoveHitFrame, which reached 13 of
  // its 45 errors in the same probe and came out 12 answers worse; see the note
  // where that code would have gone.
  if (hidden) {
    const elsewhere = launchPointsElsewhere(frames, frameNumber, victimIndex, showing[0], playerIndices, characterByIndex);
    if (elsewhere != null) return { index: elsewhere, method: "launch-redirect" };
  }
  return { index: showing[0], method: hidden ? "signature-contested" : "signature" };
}

// A held fighter's hit, read off its lander's own record. lastAttackLanded and currentComboCount are the attacker's
// x208C and x2090 (slippi-ssbm-asm Recording/SendGamePostFrame.asm at 3948055, which records each as a byte, and
// slippi-js's slpReader.cjs, which reads them at 0x1E and 0x1F; read by the review of 30 Oct 2026). A code search over
// doldecomp/melee (master 598987c, 30 Oct 2026) finds x208C written only by ftColl_800763C0 (ft/ft_0763.c) and
// fighter.c's init: where the attacker's last victim (x2094) is empty, x208C takes the move and x2090 1; where it is
// the fighter now hit, the same move raises x2090 and another sets x208C, x2090 0; where it is another fighter, nothing
// is written. ftColl_800763C0 is reached from ftColl_8007891C -- called from ftColl_80076ED8 as a fighter's hitbox
// lands on a hurtbox, beside the hit's damage log, and there too where the struck fighter absorbs it (x221C_b4, set
// only by a Kirby's Stone, ftkirbyspeciallw.c, no damage logged); from a tip's delayed landing (ftColl_8007BE3C); and
// from ftCo_Throw, ftCo_Thrown and ftCo_CaptureCut -- and through ftColl_8007646C for an item's owner; a shield hit
// never writes it. For a thrown body's hitbox or a Kirby's star, the fighter landing is the body itself, the hit logged
// to its thrower or the Kirby, and its own x208C turns to 1, the thrown state's move -- measured on the five flyers of
// "A thrown body's own hitbox, read off the disc" (OUTSTANDING.md 2e), the star's read off the decomp's
// ftkirbyspecialn.c, which makes the Kirby its owner, not measured. So a lander is read where their lastAttackLanded is
// a move past 1 and turned on the frame, or their combo count rose; they froze afresh, unhurt (x1914, the whole of the
// halved damage, ftcoll.c), which a tip's delayed half and an item's hit do not give its owner; the held fighter is the
// only one hurt on the frame, which a throw's damage to its own victim would break; they are no body thrown nor a star,
// and no fighter is a Kirby in his Stone (KIRBY_STONE_STATES); exactly one holder is grabbing on both frames
// (GRABBING_RANGE, the throws included); and nobody else froze afresh. The holder cannot have landed off their pummel's
// hit frame, its hitbox cleared: the vendored window (getPummelHitFrame) is the disc's CatchAttack window, start and
// end, for every fighter file (the review's .cache/debug/rchrev-provenance-pummel.mjs, and its dump of subaction 245
// over 26 files), its loop length still the vendored table's. The holder's freeze is ftCo_8008EC90's shared freeze
// (ft/kinds/ftCommon/ftCo_Damage.c), which makes no launch.
//
// 20260722T122912 f9845: a Jigglypuff a Marth held in CatchAttack took 4.50, freezing 4, and the pairing named the
// Marth. A Falco's forward tilt (AttackS3S, PlFc.dat subaction 55: three 9s on frames 5-9) was at counter 6, 30.39
// units off, past the radius move timing and exact damage read (MOVE_HIT_FRAME_RADIUS; the tilt has no reach entry): 9
// halved, at 1.00, is 4.50, and his lastAttackLanded turned 0 to 7 on the frame, his combo count 0 to 1, frozen 4
// afresh and unhurt, a halved 9's freeze. The Marth's pummel (PlMs.dat subaction 245, scripts/dump-subaction.mjs) makes
// its 3 on frame 6 and clears it on frame 7, and his counter was 7. The record names the Falco. A scratch geometry
// reader (.cache/debug/rch-geometry-*; OUTSTANDING.md 2e, "The last three past the reach") has the tilt's tip 0.26
// inside her body, but does not model how a captured fighter is attached to its grabber, so that corroborates and does
// not establish. Counted first in scratch (.cache/debug/rch-channels-a-walk.mjs over the rows held on both frames in
// .cache/answers-pkcd, answers-older-pkcd and answers-new-pkcd; outputs in .cache/debug/rch-channels-a-out/): the
// condition held on 986, and it names the record's or lastHitBy's attacker on all 351 that carry a truth; 864 were
// answered before it by move timing, 114 by the Fox-special rule, 5 by the item-owner rule and 1 by exact damage, and
// the two the pairing answered after it are the two it changes -- f9845, and 20220601T174041 f8156, unscored, a held
// Jigglypuff's 0.50 (a 1 halved) from the holder to a Sheik whose rapid jab's lastAttackLanded turned 9 to 5 on the
// frame, her freeze a halved 1's, the holder's pummel off its window. The Sheik stood 33.3 units off, a Captain Falcon
// shielding between them whose shield-off countdown fell 3 to 2, his shield not hit again, so her fresh freeze is a
// landing; nothing here explains the distance, and the rule has no reach test, its premise x208C alone. The landing
// past 1, the body and the star, and the Stone were added after the arm below, by the review of the build
// (.cache/debug/rchrev-*); each only narrows it. Measured
// (SDS_EXPERIMENTS=sole-hitbox-tip,held-landing,exact-launch-overrule, before the review's narrowings: the main
// collection in .cache/full-rch against .cache/full-pkcd, the second set in full-new-rch against full-new-pkcd and the
// older replays in .cache/precision-*-rch.txt against -pkcd.txt, every answer compared, each changed answer re-run
// under each switch alone, .cache/debug/attr-rch/join.txt): f9845 fixed, from the pairing's Marth to the Falco, and
// f8156 moved, unscored; no other answer changed anywhere. Made the default with the narrowings (.cache/full-rchd,
// full-new-rchd and precision-*-rchd.txt, identical to the experiment's arm answer for answer). SDS_NO_HELD_LANDING=1
// turns it off.
function heldLandingOn() { return process.env.SDS_NO_HELD_LANDING !== "1"; }
// Kirby's down special, the Stone: move 21 by src/data/move-ids.json, its states the ones ftkirbyspeciallw.c sets
// x221C_b4 in and out of (doldecomp/melee master 598987c).
const KIRBY_STONE_STATES = [393, 394, 395, 396, 397, 398];
function resolveViaHeldLanding(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (!heldLandingOn()) return null;
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const vNow = frame?.players[victimIndex]?.post;
  const vWas = prev?.players[victimIndex]?.post;
  if (!vNow || !vWas || !inRange(vNow.actionStateId, HELD_RANGE) || !inRange(vWas.actionStateId, HELD_RANGE)) return null;
  if (!(hitDamage(vNow, vWas) > 0) || !freshHitlag(vNow, vWas)) return null;
  const others = playerIndices.filter((i) => i !== victimIndex);
  const holders = others.filter((i) => inRange(prev.players[i]?.post?.actionStateId ?? -1, GRABBING_RANGE) && inRange(frame.players[i]?.post?.actionStateId ?? -1, GRABBING_RANGE));
  if (holders.length !== 1) return null;
  const holder = frame.players[holders[0]].post;
  if (holder.actionStateId === PUMMEL_STATE) {
    const info = infoFor(characterByIndex.get(holders[0]));
    const hitFrame = info && getPummelHitFrame(info.name);
    if (!hitFrame) return null;
    const loopFrame = holder.actionStateCounter % hitFrame.totalFrames;
    if (loopFrame >= hitFrame.start && loopFrame <= hitFrame.end) return null;
  }
  // The held fighter the only one hurt on the frame, Nana among the rest.
  for (const group of ["players", "followers"])
    for (const i of playerIndices) {
      if (group === "players" && i === victimIndex) continue;
      const a = frame[group]?.[i]?.post;
      const b = prev[group]?.[i]?.post;
      if (a && b && hitDamage(a, b) > 0.001) return null;
    }
  // No Kirby in his Stone, whose hitter's record turns with nobody hurt.
  if (others.some((i) => infoFor(characterByIndex?.get(i))?.name === "Kirby" && [frame, prev].some((f) => KIRBY_STONE_STATES.includes(f.players[i]?.post?.actionStateId)))) return null;
  const landers = others.filter((i) => {
    if (i === holders[0]) return false;
    const a = frame.players[i]?.post;
    const b = prev.players[i]?.post;
    if (!a || !b || !freshHitlag(a, b)) return false;
    if (throwerOf(frames, frameNumber, i, playerIndices) != null || KIRBY_STAR_STATES.includes(a.actionStateId) || KIRBY_STAR_STATES.includes(b.actionStateId)) return false;
    const landed = a.lastAttackLanded ?? 0;
    return landed > 1 && (landed !== b.lastAttackLanded || (a.currentComboCount ?? 0) > (b.currentComboCount ?? 0));
  });
  if (landers.length !== 1) return null;
  // Nobody else frozen afresh, a Nana among them, who could have landed unseen.
  for (const group of ["players", "followers"])
    for (const i of playerIndices) {
      if (group === "players" && (i === victimIndex || i === holders[0] || i === landers[0])) continue;
      const a = frame[group]?.[i]?.post;
      const b = prev[group]?.[i]?.post;
      if (a && b && freshHitlag(a, b)) return null;
    }
  return { index: landers[0], method: "held-landing" };
}

// Exact damage's one fit read against the victim's launch, as move timing's is (launch-overrule, in
// resolveViaMoveHitFrame): where the fit's move cannot have produced the launch (launchFits === false: no box of the
// move gives the launch's speed at float precision -- its direction is not read), exactly one other fighter's move can,
// and that fighter froze afresh on the frame -- a fighter's own hitbox landing a full hit freezes its owner (x1914,
// ftColl_80076ED8), though a fighter freezes as a victim, a shielder, a holder or a clank's partner as well, so the
// freeze is needed and not enough -- that fighter is named. Asked only where:
// - the frame changed the launch more than one frame's slowing can: launchWritten refuses a vector standing as the
//   frame before's, or shortened, a component at a time and keeping its sign, by no more than the larger of the air
//   decay and the largest traction (LAUNCH_DECAY, 0.051; GROUND_FRICTION's 0.1) plus 0.002, whoever the victim -- for
//   launchFits does not ask whether the vector it reads is new. A weak test: on frames with no hit it passes about 170
//   to 190 a game (the review's .cache/debug/rchrev-provenance-bounce2.mjs over 20250428T192741 and 20250424T204135),
//   vectors turned or shortened as a freeze ends or dropped to zero;
// - the victim was free -- neither held, carried nor command-captured on either frame, nor thrown on the frame before,
//   as exact damage's own held flag reads it -- for launchFits reads its stale floor (STALE_DAMAGE_FLOOR) against the
//   damage dealt, halved there;
// - and the fit was a fighter's own move: not where an item the fit's fighter owns is listed on the frame or the one
//   before, nor where the fit is an Ice Climbers' port, for exact damage fits an item's hit or a Nana's to that port
//   and launchFits reads only the port's own fighter's move.
// SDS_DISABLE_METHODS=exact-launch-overrule voids the overrule's answer rather than restoring exact damage's, as move
// timing's overrule does; ablate it with SDS_NO_EXACT_LAUNCH_OVERRULE=1 instead.
//
// 20250428T192741 f8331: a Ganondorf took 13.00, freezing 7, and exact damage gave it to the opposing Marth, whose
// forward aerial's 13 fits at 1.00 -- the Ganondorf's teammate Marth's back aerial's 13 fits too, but at 34.02 units,
// past the radius it reads (MOVE_HIT_FRAME_RADIUS; the back aerial has no reach entry). The Ganondorf's launch, 4.16877
// at 45 degrees, is the back aerial's 13-box (angle 361, growth 70, base 30) at percent 137 and weight 109 to float
// precision; none of the forward aerial's boxes makes it (3.59061, 3.09789, and its 13-box 4.52877). Computed with
// src/knockback.mjs (.cache/debug/rch-channels-a-f8331-launch.mjs). The opposing Marth's own 24.52 is the Ganondorf's
// up-aerial 12 at 0.96 (11.52) and the back aerial's 13.00, and his launch is the Ganondorf's 12-box's, so the back
// aerial landed on both; the record names the teammate. A scratch geometry reader (.cache/debug/rch-geometry-*;
// OUTSTANDING.md 2e, "The last three past the reach") has its tipper 1.37 inside the Ganondorf's left foot and every
// forward-aerial hitbox at least 6.55 clear. Counted first in scratch (.cache/debug/rch-channels-a-walk.mjs over every
// exact-damage row of .cache/answers-pkcd, answers-older-pkcd and answers-new-pkcd, every game it fired in re-walked in
// order): without the first two guards it fired four times and was right once -- 20221126T180959 f6221, a Fox's
// up-throw shot, which carries no knockback, on a Jigglypuff whose throw launch was decaying 0.051 a frame;
// 20250412T210830 f5222, a flinchless 8.28 whose victim's vector stood from a Dr. Mario's earlier hit; 20230114T234425
// f392, a Jigglypuff just let go of a hold, the floor read against the halved damage -- and those two guards, drawn
// from the three, refuse them and still name the teammate on f8331 (.cache/debug/rch-channels-a-walk3-main.txt and
// -older.txt). Over 785,795 exact-damage answers in both scored sets and the older replays
// (.cache/debug/rch-critic-launch-census.mjs, its outputs rch-critic-lc-doubles-0 to -5.json and
// rch-critic-lc-new.json, 30 Oct 2026: 785,668 right, 1 wrong, 126 unscored), launchFits is false on 10,900 of the
// right ones, about 1.4%, and the overrule's conjunction holds on 3 of the 3,445 among them whose launch was not
// written or whose victim was not free -- the three costs -- on 0 of the 7,455 with a written launch on a free victim,
// and on f8331, the census's one wrong exact-damage answer. The third guard was added after the arm below, by the
// review of the build (.cache/debug/rchrev-*), and only narrows it. Measured
// (SDS_EXPERIMENTS=sole-hitbox-tip,held-landing,exact-launch-overrule, before the review's narrowings: the main
// collection in .cache/full-rch against .cache/full-pkcd, the second set in full-new-rch against full-new-pkcd and the
// older replays in .cache/precision-*-rch.txt against -pkcd.txt, every answer compared, each changed answer re-run
// under each switch alone, .cache/debug/attr-rch/join.txt): f8331 fixed, from the opposing Marth to the teammate --
// labelled 197,523 / 2 -> 197,525 / 0 with held-landing's f9845 -- and no other answer changed anywhere. Made the
// default with the narrowings (.cache/full-rchd, full-new-rchd and precision-*-rchd.txt, identical to the experiment's
// arm answer for answer). SDS_NO_EXACT_LAUNCH_OVERRULE=1 turns it off.
function exactLaunchOverruleOn() { return process.env.SDS_NO_EXACT_LAUNCH_OVERRULE !== "1"; }
const LAUNCH_SHRINK_MAX = Math.max(LAUNCH_DECAY, ...Object.values(GROUND_FRICTION)) + 0.002;
function launchWritten(now, was) {
  const r = [now?.selfInducedSpeeds?.attackX ?? 0, now?.selfInducedSpeeds?.attackY ?? 0];
  const o = [was?.selfInducedSpeeds?.attackX ?? 0, was?.selfInducedSpeeds?.attackY ?? 0];
  if (Math.hypot(o[0], o[1]) < 0.001) return Math.hypot(r[0], r[1]) >= 0.001;
  const standing = [0, 1].every((c) => (Math.abs(r[c]) < 0.002 || Math.sign(r[c]) === Math.sign(o[c])) && Math.abs(r[c]) <= Math.abs(o[c]) + 0.002 && Math.abs(o[c]) - Math.abs(r[c]) <= LAUNCH_SHRINK_MAX);
  return !standing;
}
function exactLaunchOverrule(exact, frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  if (!exactLaunchOverruleOn() || exact?.index == null) return exact;
  const frame = frames[frameNumber];
  const prev = frames[frameNumber - 1];
  const now = frame?.players[victimIndex]?.post;
  const was = prev?.players[victimIndex]?.post;
  if (!now || !was || !launchWritten(now, was)) return exact;
  if ([was, now].some((p) => inRange(p.actionStateId, HELD_RANGE) || carried(p.actionStateId) || commandCaptured(p.actionStateId)) || THROWN_STATES.includes(was.actionStateId)) return exact;
  if (infoFor(characterByIndex?.get(exact.index))?.name === "Ice Climbers" || [frame, prev].some((f) => (f.items ?? []).some((it) => it.owner === exact.index))) return exact;
  if (launchFits(frame, prev, victimIndex, exact.index, characterByIndex, frames, frameNumber) !== false) return exact;
  const fitting = playerIndices.filter((i) => i !== victimIndex && i !== exact.index && launchFits(frame, prev, victimIndex, i, characterByIndex, frames, frameNumber) === true);
  return fitting.length === 1 && freshHitlag(frame.players[fitting[0]]?.post, prev.players[fitting[0]]?.post) ? { index: fitting[0], method: "exact-launch-overrule" } : exact;
}

function resolveAttackerUncached(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber) {
  KNOCKED_LOOSE.push(frames && process.env.SDS_NO_KNOCKED_LOOSE_HOLDER !== "1" ? knockedLooseHolder(frames, frameNumber, victimIndex, playerIndices, characterByIndex) : null);
  try {
    return resolveAttackerUncachedBody(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber);
  } finally {
    KNOCKED_LOOSE.pop();
  }
}

// A held or thrown fighter knocked loose by another's hit. When the hit on a held
// fighter is 6 or more and not their holder's own (inlineB1 false: x1838_percentTemp at ftCommonData x3C0 or over, and
// x221C_b0 unset), and the holder was not hit, ftCo_8008EC90 lets them go and puts the holder through ftCo_800DE2F0 --
// ftCommonData x380's hitbox, no damage in the replay's percent, and a launch: the holder goes into a damage animation
// unhurt (ftCo_Damage.c, ftCo_Throw.c at 79b13a3). So a holder in a damage state unhurt on the frame says the credited
// hit on the fighter they held was not theirs. Counted (.cache/debug/knocked-loose.mjs, every replay, 23 Oct 2026):
// 2,729 such frames; the record names the holder on 41, every one an Ice Climbers holder, whose Nana hits as another
// fighter under the same player index, and somebody else on the other 2,688 -- 2,673 with a holder not an Ice Climber.
// The chain named the holder on three of those. 20220630T005716 f6634: a Sheik back-thrown by a Ness took a Captain
// Falcon's forward smash, 20 halved, as the Ness went into DamageN1 unhurt, and exact damage read the 10.00 as the
// Ness's. Measured with the thrown body and its thrower's own hit (SDS_EXPERIMENTS=knocked-loose-holder,
// .cache/full-tkl against .cache/full-tbd, 23 Oct 2026), every answer compared: labelled 197,508 / 7, 10 open ->
// 197,509 / 6, 10 open, the ledger's 20250416T211607 f2216 fixed (a Fox's jab, the holder beside it named before);
// replays 3000-5356 f6634 fixed; replays 1-600 20221211T212540 f5495 wrong to open (a needle beside a back throw's own
// 5, read by no rule); nothing else changed for it. SDS_NO_KNOCKED_LOOSE_HOLDER=1 turns it off.
function knockedLooseHolder(frames, frameNumber, victimIndex, playerIndices, characterByIndex) {
  const vWas = frames[frameNumber - 1]?.players[victimIndex]?.post;
  if (!vWas || !frames[frameNumber]?.players[victimIndex]?.post) return null;
  const held = inRange(vWas.actionStateId, HELD_LINKED);
  const thrownBy = THROW_STATES[THROWN_STATES.indexOf(vWas.actionStateId)];
  if (!held && thrownBy === undefined) return null;
  const holders = playerIndices.filter((h) => {
    if (h === victimIndex) return false;
    const was = frames[frameNumber - 1].players[h]?.post;
    const now = frames[frameNumber].players[h]?.post;
    if (!was || !now || (held ? !inRange(was.actionStateId, HOLDING_LINKED) : was.actionStateId !== thrownBy)) return false;
    return inRange(now.actionStateId, DAMAGE_RANGE) && !(hitDamage(now, was) > 0.001) && infoFor(characterByIndex?.get(h))?.name !== "Ice Climbers";
  });
  return holders.length === 1 ? holders[0] : null;
}

function resolveAttackerUncachedBody(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber) {
  const victimPost = frame.players[victimIndex]?.post;
  if (!victimPost) return null;

  // Damage nobody dealt. The magnifying glass charges a point a second to
  // anyone who leaves the camera, and it names no attacker -- lastHitBy keeps
  // whoever hit them last, which can be from much earlier in the stock. Every
  // rule below is looking for who did this, and for these frames the answer is
  // that nobody did. This was only ever counted and reported
  // (countMagnifyingGlass in computeDoublesStats.mjs); the resolver had never
  // been told, so it went looking and named somebody, which is how 13 of the
  // 76 wrong answers over the first 600 replays are a point of damage charged
  // to a player who was not involved.
  //
  // Doubles only, and not on principle. Upstream charges this damage to
  // whoever lastHitBy still names, and singles output has to match upstream
  // exactly -- declining it took 1.00 off a player's total in slp/throwGrab.slp
  // and broke that parity. In doubles there is no upstream to match and the
  // project already reports these ticks apart, as damage nobody dealt, so
  // there is nothing to keep consistent with.
  //
  // Answered rather than declined. Returning null said "no idea", which is
  // the same thing this function says about a hit it genuinely cannot work
  // out, and the two are not the same: one is a gap and the other is a cause.
  //
  // Something dealt every point of damage in this game. For these frames the
  // something is the magnifying glass, which is a rule of the game rather than
  // a fighter, so the answer carries the cause in `method` and a null `index`
  // -- no player, not no reason. Every caller that wants a player has to check
  // for one.
  //
  // The method names the mechanic rather than a category like "environmental"
  // because the mechanic is what was established. Hazards are a real cause too
  // and would get their own name here once something is known about them.
  if (playerIndices.length > 2 && isMagnifyingGlassTick(victimPost, frames?.[frameNumber - 1]?.players?.[victimIndex]?.post, { frames, frameNumber, playerIndex: victimIndex })) {
    return { index: null, method: "magnifying-glass" };
  }
  // The fighter's own move damaging them -- a Game & Watch's Judge 1, a Roy's neutral special's end (isSelfDamage,
  // src/magnifyingGlass.mjs): theirs, as a recorded self-hit is ("self", below), and no hit by anyone.
  if (isSelfDamage(victimPost, frames?.[frameNumber - 1]?.players?.[victimIndex]?.post)) {
    return { index: victimIndex, method: "self-damage" };
  }
  // A fighter held or being thrown, hit by their own bomb going off. A bomb hurts its owner, and where the owner is free
  // the record says so -- lastHitBy names them, which the harness takes as it is -- but a held one's hit leaves lastHitBy
  // as it was (not traced), and the pairing gave it the holder. Counted (.cache/debug/own-bomb.mjs, every Link and Young
  // Link game in both scored sets, 24 Oct 2026): beside an owner's own exploding bomb the record names the owner on every
  // hit of the explosion's figure on a free owner (139 of the record's and 100 of lastHitBy's at 2 and 4, 3 of the
  // record's at 1.82), and on a held one
  // the three of 20261014T160203 f45, f48 and f51, a Young Link up-thrown by a Fox taking his bomb's three passes, 1.00 each
  // -- its 2 halved -- the attack-instance record naming him. Read: a held or thrown victim, their own bomb exploding within
  // 20 units, the damage its figure halved, unstaled, the victim frozen afresh, the explosion's hitbox out
  // (ownBombOnHeld). Measured (SDS_EXPERIMENTS=own-bomb-held, .cache/full-obic2 against .cache/full-bhicd, both scored
  // sets): f45, f48 and f51 fixed, and no other answer changed anywhere. Measured first without the freeze and the
  // explosion's frames (.cache/full-obic): the three fixed, and a right answer turned wrong -- 20220718T184513 f5531, a
  // throw's release of 2 beside the victim's own bomb long past its hitbox, unfrozen. SDS_NO_OWN_BOMB_HELD=1 turns it off.
  if (process.env.SDS_NO_OWN_BOMB_HELD !== "1" && frames && ownBombOnHeld(frames, frameNumber, victimIndex)) return { index: victimIndex, method: "own-item" };

  const prevFrame = frames?.[frameNumber - 1];
  const prevPrevFrame = frames?.[frameNumber - 2];

  const stateId = victimPost.actionStateId;
  const others = playerIndices.filter((i) => i !== victimIndex);

  // Prefer the raw field when it's already a valid player index — current
  // master's own behavior for the cases it already gets right. This
  // includes raw === victimIndex when there's more than one other player:
  // self-damage (e.g. Young Link's own bomb exploding on him for 2-7%) is a
  // real Melee mechanic, confirmed against real replay data, not evidence
  // of staleness — excluding it just discarded good data for no reason.
  // In singles specifically, keep matching upstream's own unconditional
  // "assume the other player" behavior exactly (it never reads lastHitBy
  // at all, self-damage included) rather than diverging for a case
  // upstream doesn't special-case either — that's a parity concern, not a
  // correctness improvement, in the one-other-player case.
  const raw = victimPost.lastHitBy;
  if (raw !== null && raw !== undefined && playerIndices.includes(raw) && (raw !== victimIndex || others.length > 1)) {
    return { index: raw, method: raw === victimIndex ? "self" : "raw" };
  }

  // Exactly 2 players: this isn't a guess, it's elimination — matches
  // upstream's own singles semantics (ConversionComputer never even reads
  // lastHitBy in that case, it just assumes "the other player"). Doing the
  // same here keeps singles output identical to upstream instead of
  // reporting these frames as newly "unresolved."
  if (others.length === 1) {
    return { index: others[0], method: "trivial-singles" };
  }

  // Where the replay records it, the game's own answer (attackerByInstance).
  const byInstance = frames ? attackerByInstance(frames, frameNumber, victimIndex, playerIndices) : null;
  if (byInstance !== null && allow({ index: byInstance, method: "instance" })) return { index: byInstance, method: "instance" };

  // A command grab's own damage, by the game's own word for who is holding whom
  // (resolveViaCommandGrabHolder). Ahead of everything else, because on the shape it answers
  // nothing else here has been right as often, and the dive branch below asks move timing
  // first.
  const commandGrab = frames ? allow(resolveViaCommandGrabHolder(frames, frameNumber, victimIndex, playerIndices)) : null;
  if (commandGrab) return commandGrab;

  // A held or thrown fighter whose holder was launched on this frame: the hit that landed on
  // them, not the transfer that rode along with it (resolveViaTransferFrame). Ahead of the
  // rules that read the transfer's traces as the holder's -- the release, exact damage, the
  // signature, the launch.
  const transferFrame = frames ? allow(resolveViaTransferFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
  if (transferFrame) return transferFrame;
  // A thrown body's own hitbox, read exactly, ahead of the rules that read the body's traces as someone else's
  // (resolveViaThrownBody).
  const thrownBody = frames ? allow(resolveViaThrownBody(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
  if (thrownBody) return thrownBody;
  // A Kirby's spat star landing on the victim (resolveViaKirbyStar).
  const kirbyStar = frames && process.env.SDS_NO_KIRBY_STAR !== "1" ? allow(resolveViaKirbyStar(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
  if (kirbyStar) return kirbyStar;

  let paired = null;

  if (inRange(stateId, HELD_RANGE)) {
    // Being held doesn't make the grabber the only person who can hurt you
    // — the whole point of holding someone in doubles is that your partner
    // gets to hit them. Measured against the game's own attribution, every
    // case this branch used to get wrong looked like that: victim held,
    // credit given to the grabber, while the real damage came from a third
    // player mid-fair/bair/uair/dair. So if somebody is demonstrably on an
    // active hit frame of a real move, that outranks "whoever is holding
    // them" — a pummel still wins on its own merits, since pummels have
    // hit-frame data of their own to match on.
    //
    // A pummel that lands freezes the pummeler on that frame, like any
    // hitbox, and deals the pummel's own damage — 3% for every character,
    // staled, and never halved, since it's the holder's
    // (getPummelDamageRange). So when exactly one player right beside the
    // held victim is pummelling, on their pummel's hit frame, froze fresh on
    // this frame, and the damage fits their pummel, the pummel landed
    // (pummelThatLanded); move timing is not asked, as it had credited a
    // bystander on an active frame for real pummels. It's asked before the
    // item rules below, too: a needle that hits a held player is halved, and
    // one of them took the credit for a 3.00 pummel.
    //
    // Then a projectile that hits a held player is its owner's hit like any
    // other, halved like any hit from someone other than the holder (ftcoll.c
    // scales it by p_ftCommonData->x128), so the rules that read an item's
    // own record of a hit are asked before move timing and before the grab
    // pairing that would credit the holder.
    //
    // Measured against the game's attack-instance record, on replays recorded
    // by Slippi 3.18 and 3.19 (scripts/validate-instance-truth.mjs): of the
    // broken hits the rules got wrong over the tuning files, 49 — about 30 of
    // them a needle or laser that vanished on a held player, credited to
    // whoever held them, 7 a real pummel credited to a bystander — fell to
    // 13, with none new; over the 700 held-out games of files 2101-2800, 52
    // fell to 19 and the labelled hits' wrong answers from 102 to 96. The
    // held-out games' one new wrong answer was a Fox's Shine on a Ganondorf a
    // Pikachu held, for 2.02, freezing the Pikachu with him on its pummel's
    // hit frame. The Shine is electric, so it froze Ganondorf half again as
    // long as Fox (4 frames against 3), and the check for a second hit landing
    // with a pummel, which asks for equal freezes, passed Fox over. Over
    // replays 1-600, which carry no attack-instance record, 2 labelled hits
    // went right in development and nothing else changed.
    const pummeler = pummelThatLanded(frames, frameNumber, victimIndex, others, characterByIndex);
    if (pummeler !== null && allow({ index: pummeler, method: "paired" })) return { index: pummeler, method: "paired" };
    const byItem =
      // Before the item rules, not after them. A Shine on a thrown Sheik for
      // 3.33 from 3.1 units away lost to the Blaster of the Falco throwing
      // her, 2.7 units away and firing at somebody else: both are real things
      // beside the victim, and only one of them is a hitbox on the victim.
      allow(resolveViaFoxSpecialHitbox(frame, prevFrame, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaItem(frame, prevFrame, victimIndex, playerIndices, frames, frameNumber, characterByIndex)) ??
      allow(resolveViaNeedleHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaTurnip(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaItemSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaItemOwnerSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaThrowLaser(frames, frameNumber, victimIndex, playerIndices)) ??
      // A thrown body is a hitbox, and the one place it was never asked about
      // is the one where somebody has hold of the victim. Four of the broken
      // hits still wrong over the held-out games were exactly that: a Marth
      // forward-throwing a Luigi into a Fox that a Jigglypuff was throwing, a
      // Falco throwing a Falcon into a Marth a Sheik had hold of. The flying
      // player takes damage on the same frame as the player they hit -- 3.64
      // against 3.00 in the first of those -- and the game credits whoever
      // threw them. Asked here, ahead of the pairing that would otherwise
      // credit whoever is holding the victim.
      allow(resolveViaThrownCollision(frames, frameNumber, victimIndex, playerIndices));
      // The three rules the general path still asks that these branches do not
      // -- projectile proximity, the reciprocal trade and the attacker freeze
      // -- were each tried here and none of them earns a place, which is worth
      // recording because moving a rule ahead of the pairing has now paid three
      // times running and the obvious next step is to move the rest:
      //   projectile  broken 3,798/11 -> 3,800/9 over games 2100-2800, and
      //               1,627/1 -> 1,626/2 over games 1700-1999. Better on one
      //               set, worse on the other, +1 right and -1 wrong across
      //               5,437 broken hits. That is a wash, and it is the shape of
      //               the change that was adopted and then reverted earlier in
      //               this file's history on exactly this evidence.
      //   trade       identical on both sets. Answers nothing here.
      //   freeze      3,798/11 -> 3,796/13. Worse, and it also costs a labelled
      //               hit. Being frozen is what a holder does when their victim
      //               is hit by somebody else, so it carries no information in
      //               precisely this branch.
      // A held victim can certainly be hit by a projectile; the measurement
      // says this rule cannot tell when well enough to be worth it.
    if (byItem) return byItem;
    const struck = resolveViaMoveHitFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
    if (struck) return struck;
    if (frames) {
      const exact = allow(resolveViaExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
      if (exact) return exact;
    }
    // A phantom's half landing as its freeze runs out, which the pairing below would give the holder. The phantom
    // rules are asked on the general path, which a held victim's hit never reaches. 20260803T165148 f5686: a Fox's
    // Shine froze a Jigglypuff a Falco held for 4 without damage, and 1.17 landed as that freeze ran out -- the
    // Shine's 5 at about 0.94, halved for the phantom and halved again for the hold. Measured with three other
    // changes (.cache/full-x4 against .cache/full-ptd, 20 Oct 2026), each changed answer put to the change that made
    // it by re-running the hit under each alone: f5686 right, and two right answers the pairing gave moved here, the
    // same player; over the older replays five more so, and six broken hits -- which carry no record to score -- moved
    // from the holder to the fighter whose phantom froze the held one, the game crediting that fighter on the freeze's
    // first frame (20221121T223639 f1388: a Sheik's down smash froze a held Mario 3 on f1385, its 12 at 0.986 having
    // dealt a Jigglypuff 11.83 the frame before, and 2.96, a quarter of that, landed as the freeze ran out). One of
    // them put a Jigglypuff's move into her stale queue, after which six of her later hits in that game divide out
    // exactly and exact damage names her where move timing had (20220621T211355 f4718, then f5037 to f6456). Nothing
    // anywhere turned wrong or open. SDS_NO_HELD_PHANTOM=1 turns it off.
    if (frames && process.env.SDS_NO_HELD_PHANTOM !== "1") {
      const phantom =
        allow(resolveViaPhantomHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
        allow(resolveViaPhantomExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
        allow(resolveViaPhantomTimer(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
      if (phantom) return phantom;
    }
    // One hitbox on two fighters, halved on the held one (resolveViaHeldHalf) -- before the pairing would give it the
    // holder.
    const heldHalf = frames ? allow(resolveViaHeldHalf(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
    if (heldHalf) return heldHalf;
    // Two hits on a held victim, the damage split into them (resolveViaTwoSourceSplit, asked with the one holder) --
    // before the pairing would give the frame to the holder, who froze with it. The general path asks the split; a held
    // victim never reaches it, and the split's heldOrThrown guard turns away a held victim asked without a holder, as
    // the item-owner rule and the item signature's two-hit fallback, asked above, still ask it. The game halves every
    // hit on a held fighter but the holder's (inlineB3 and ftColl_800765F0, ft/ftcoll.c at 79b13a3, read through gh
    // api: x128, 0.5 off the disc by scripts/read-ftcommondata.mjs, where the victim's victim_gobj is set, is not the
    // attacker and x221B_b5 is clear), logs each fighter hit with its hitbox's own unhalved damage for the knockback
    // (the dmg_log0 fill, size_of_xC), and credits the largest knockback, strictly (ftColl_8007A06C), an exact tie to
    // the first logged -- the lower index, read off ties (splitTieLower), not off the code. The holder is a source only
    // on their pummel's hit frame, and the attackers' freezes are not asked (both in the split). 20220721T215528 f2138:
    // a Sheik a Marth held, his fourth pummel on her on its hit frame, 3 at 0.76, 2.28, and her teammate Fox's down
    // aerial on its frame 14, 3 at 0.79 halved, 1.185: 3.465, freezing her 3 -- the larger hit's whole 2, where one hit
    // of 3.465 freezes 4 -- the pummel and the aerial's hitbox each weight-set 30, growth 100, base 0
    // (framedata-disc.json: Marth's CatchAttack, Fox's AttackAirLw), 41.58 on her, an exact tie; lastHitBy names the
    // Fox. pummelThatLanded declines it (the Fox connected beside her, frozen as long), and the pairing gave it the
    // Marth. That the attack ratios were equal (no handicap) is assumed, not read. Counted first, in scratch, by the
    // residue investigation of 28 Oct 2026 (.cache/debug/wf-f2138-ra.mjs and wf-f2138-cost-ra.mjs, copies of this file
    // with the change, against the stored answers and against an unpatched copy, blinded as the harness blinds;
    // .cache/debug/wf-f2138-cost-*.txt), not by the harness: f2138 right, and no other answer changed over every hit of
    // the main collection's 1,192 scoreable replays, the second set's 252 and older replays 4756-5356; of the older
    // replays before 4756 only 0-600's labelled paired and open hits were asked, none changed; split-thrown off, which
    // shares the split's holder. Measured with the other readings of the residue investigation, all on together
    // (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays, 29 Oct 2026), every changed
    // answer re-run under each alone (.cache/debug/attr-rx28/join.txt): f2138 fixed over replays 3000-5356, from the
    // pairing's Marth to the Fox lastHitBy names, and five broken hits, which carry no record to score, moved from the
    // pairing to it, none of them in what the scratch walked -- 20220407T000807 f9293, 20220419T165435 f7843,
    // 20220607T182105 f10752 and 20221220T203757 f10107 to the same player, and 20220425T142549 f11892, a Jigglypuff,
    // from the Falco the pairing named to his teammate Sheik. It answers nothing on either scored set, and no right
    // answer moved. Each of the six was given by this alone, and with split-thrown alike. With every reading on, as
    // shipped, a held victim also meets the split's new needle and missile sources (split-vanished-needle,
    // split-missile; found by the review of 29 Oct 2026), measured on a held victim only all together: they changed
    // none of the six, and an answer of this one's that they turned back to the pairing's would not show, only changed
    // answers having been re-run. Nothing anywhere turned wrong or open. SDS_NO_SPLIT_HELD=1 turns it off, and
    // SDS_NO_TWO_SOURCE_SPLIT=1 with the general split.
    if (frames && process.env.SDS_NO_SPLIT_HELD !== "1") {
      const holders = others.filter((i) => inRange(prevFrame?.players[i]?.post?.actionStateId ?? -1, GRABBING_RANGE) && inRange(frame.players[i]?.post?.actionStateId ?? -1, GRABBING_RANGE));
      if (holders.length === 1) {
        // Named before allow() reads it (the review of 29 Oct 2026; it had been renamed after), so
        // SDS_DISABLE_METHODS=held-split takes this alone and two-source-split leaves it standing. Neither harness
        // disables either method, so no answer they give changed.
        const split = resolveViaTwoSourceSplit(frames, frameNumber, victimIndex, playerIndices, characterByIndex, holders[0]);
        const heldSplit = split ? allow({ ...split, method: "held-split" }) : null;
        if (heldSplit) return heldSplit;
      }
    }
    const heldLanding = frames ? allow(resolveViaHeldLanding(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
    if (heldLanding) return heldLanding;
    let candidates = others.filter((otherIdx) => {
      const other = frame.players[otherIdx]?.post;
      return other && inRange(other.actionStateId, GRABBING_RANGE);
    });
    candidates = disambiguateByFreshHit(candidates, frame, prevFrame);
    candidates = disambiguateByPummelHitFrame(candidates, frame, characterByIndex);
    candidates = disambiguateByGrabOccupancy(candidates, frame, victimIndex, playerIndices);
    candidates = disambiguateByGrabProximity(candidates, frame, victimIndex);
    // Measured and deleted (22 Oct 2026): turning the pairing down where its holder could only be holding or pummelling
    // (CatchWait, CatchAttack) and the damage was more than a pummel deals, 3 staled (getPummelDamageRange), times
    // MOVE_DAMAGE_CEILING. Prompted by 20260722T122912 f9845: a Jigglypuff a Marth held took a Falco's forward tilt from
    // 30.4 units, its 9 halved to 4.50, the Marth frozen with her (2b's shared freeze), and the pairing gave it to the
    // Marth. SDS_EXPERIMENTS=pairing-pummel-cap, .cache/full-ppc against .cache/full-jbs, every answer compared: f9845
    // right and an error left open instead (20220721T215528 f2138), and a broken hit right turned open (20250413T181415
    // f6786) and two labelled hits right turned open (20220327T010253 f495, 20230104T212508 f136). f6786 is a Marth on his
    // pummel's hit frame, frozen 4, dealing 3.55 to the fighter he held -- and the same attack instance 4.10 to a Fox beside
    // him the next frame: this Marth's pummel lands more than the 3 the pummel table holds, which is not read.
    // f2138 read since (29 Oct 2026): the Marth's pummel and a Fox's halved down aerial on the Sheik he held, the Fox
    // her teammate -- two hits, which the held victim's split above answers; f9845 and f6786 it leaves as they were.
    // f9845 answered since (30 Oct 2026), by the Falco's own record (resolveViaHeldLanding, above): one hit, his.
    if (candidates.length === 1) {
      paired = { index: candidates[0], method: "paired" };
    } else if (candidates.length === 0 && frames) {
      // Nobody's in the grabbing range *this* frame — but a throw's release
      // (the actual damage-dealing moment, confirmed against real replay
      // data to land after a 20+ frame hold) can coincide with the
      // attacker's own state having already moved on, and that lag isn't
      // fixed: confirmed real cases have needed anywhere from 1 to 3
      // frames of reach (a throw's release, a dair landing, an Ice
      // Climbers hold that released into shield a few frames before the
      // victim's own pummel tick became visible). Rather than hardcode a
      // depth that the next real case just exceeds again, search back up
      // to JUST_RELEASED_LOOKBACK frames for whoever was last in the
      // grabbing range — as long as nobody else also qualifies, that's the
      // recorded cause, not a guess.
      const justReleased = others.filter((otherIdx) => {
        const other = frame.players[otherIdx]?.post;
        if (!other || inRange(other.actionStateId, GRABBING_RANGE)) return false;
        for (let k = 1; k <= JUST_RELEASED_LOOKBACK; k++) {
          const past = frames[frameNumber - k]?.players[otherIdx]?.post;
          if (past && inRange(past.actionStateId, GRABBING_RANGE)) return true;
        }
        return false;
      });
      if (justReleased.length === 1) paired = { index: justReleased[0], method: "paired" };
    }
  } else {
    // A player on Donkey Kong's shoulders (see resolveViaExactDamage).
    if (frames && carried(stateId)) {
      const exactCargo = allow(resolveViaExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
      if (exactCargo) return exactCargo;

    }
    const pair = PAIRS[stateId];
    // A player being thrown is hit by somebody else's attack as readily as a
    // held one (see resolveViaExactDamage).
    const exact = pair && frames ? allow(resolveViaExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
    if (exact) return exact;
    // The same lesson as the held branch above, on the other half of a grab.
    // That branch learned that holding somebody is not hitting them, and
    // gained the item and move-timing rules ahead of its pairing; this one
    // never did, and asked only "who is in the matching throw state". So a
    // partner's attack landing on a thrown body was credited to the throw
    // every time, and the damage looked like the throw's because a hit on
    // someone in a grab is halved: every one of the five broken hits the
    // rules still got wrong over held-out games 1700-1999 was this, and the
    // damage on each was exactly half a real move. A Sheik's dash attack for
    // 5.00 (10 halved) and a Falcon's nair for 3.26 (6.52 halved) on players
    // being thrown by the other team; a Fox bair for 4.19 (8.38 halved) that
    // hit a Jigglypuff on its way through, so its own record of landing had
    // already fired two frames earlier and only the victim's side was left to
    // read.
    //
    // Ordered as the held branch orders them, and after the exact-damage rule
    // that already ran here, so this only takes cases the throw pairing would
    // otherwise have claimed or nobody would have answered at all.
    if ((pair || stateId === CAPTURE_CAPTAIN) && frames) {
      const byItem =
        // Before the item rules, not after them. A Shine on a thrown Sheik for
      // 3.33 from 3.1 units away lost to the Blaster of the Falco throwing
      // her, 2.7 units away and firing at somebody else: both are real things
      // beside the victim, and only one of them is a hitbox on the victim.
      allow(resolveViaFoxSpecialHitbox(frame, prevFrame, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaItem(frame, prevFrame, victimIndex, playerIndices, frames, frameNumber, characterByIndex)) ??
        allow(resolveViaNeedleHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
        allow(resolveViaTurnip(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
        allow(resolveViaItemSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
      allow(resolveViaItemOwnerSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
        allow(resolveViaThrowLaser(frames, frameNumber, victimIndex, playerIndices)) ??
      // A thrown body is a hitbox, and the one place it was never asked about
      // is the one where somebody has hold of the victim. Four of the broken
      // hits still wrong over the held-out games were exactly that: a Marth
      // forward-throwing a Luigi into a Fox that a Jigglypuff was throwing, a
      // Falco throwing a Falcon into a Marth a Sheik had hold of. The flying
      // player takes damage on the same frame as the player they hit -- 3.64
      // against 3.00 in the first of those -- and the game credits whoever
      // threw them. Asked here, ahead of the pairing that would otherwise
      // credit whoever is holding the victim.
      allow(resolveViaThrownCollision(frames, frameNumber, victimIndex, playerIndices));
      // The three rules the general path still asks that these branches do not
      // -- projectile proximity, the reciprocal trade and the attacker freeze
      // -- were each tried here and none of them earns a place, which is worth
      // recording because moving a rule ahead of the pairing has now paid three
      // times running and the obvious next step is to move the rest:
      //   projectile  broken 3,798/11 -> 3,800/9 over games 2100-2800, and
      //               1,627/1 -> 1,626/2 over games 1700-1999. Better on one
      //               set, worse on the other, +1 right and -1 wrong across
      //               5,437 broken hits. That is a wash, and it is the shape of
      //               the change that was adopted and then reverted earlier in
      //               this file's history on exactly this evidence.
      //   trade       identical on both sets. Answers nothing here.
      //   freeze      3,798/11 -> 3,796/13. Worse, and it also costs a labelled
      //               hit. Being frozen is what a holder does when their victim
      //               is hit by somebody else, so it carries no information in
      //               precisely this branch.
      // A held victim can certainly be hit by a projectile; the measurement
      // says this rule cannot tell when well enough to be worth it.
      if (byItem) return byItem;
      // ...but not when all it has found is the throw itself. A throw's
      // release has a hit window like any other move, so move timing matches
      // the thrower on the very frame the throw lets go, and asked first it
      // relabels every ordinary release. It named the right Ganondorf on two
      // of the six hand-verified frames in test/stats.test.mjs and called it
      // move timing, which is how this turned up. The thrower is the pairing's
      // case; what this rule is here for is everybody else.
      //
      // Nor when the thrower's own record says the throw is what landed. A
      // throw's damage is not bounded by anything this file can look up --
      // getMoveDamageRange gives the grab hitbox and getThrowReleaseDamage the
      // release, and a real forward throw came in at 7.28 against a 2 and 9.46
      // against a 4 -- so damage cannot rule move timing out here, and it
      // claimed four throws over held-out games 2100-2800, each handing a
      // Peach's or Falco's or Falcon's forward throw to somebody mid-aerial 13
      // to 18 units away. What separates them cleanly is the thrower's side:
      // in all four the thrower froze and their lastAttackLanded flipped to a
      // throw on that very frame, and in all four cases this rule was added to
      // fix -- a Fox Illusion, a Sheik dash attack, a Fox back aerial and a
      // Falcon nair on thrown bodies -- it did not move at all. The game
      // recording "my throw just landed" outranks somebody else's timing.
      // A Falcon Dive capture reaches here with no throw pair at all, so
      // everything that reads one has to cope with its absence.
      const thrower = others.filter((otherIdx) => pair?.attackerStates?.includes(frame.players[otherIdx]?.post?.actionStateId) ?? false);
      const throwJustLanded =
        thrower.length === 1 &&
        (() => {
          const now = frame.players[thrower[0]]?.post;
          const was = prevFrame?.players[thrower[0]]?.post;
          return !!now && !!was && now.lastAttackLanded !== was.lastAttackLanded && THROW_MOVE_IDS.includes(now.lastAttackLanded);
        })();
      const struck = throwJustLanded ? null : resolveViaMoveHitFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex);
      // ...or the captor, for the same reason. A Falcon Dive keeps dealing its
      // own 1% while it holds somebody, so move timing matches whoever is
      // holding them and the capture pairing below is the rule that owns that.
      // What these rules are here for is a third player reaching the captured
      // one: a Jigglypuff back aerial for 5.46 on a Marth in a Ganondorf's
      // grip, a Luigi getup attack for 3.00 on a Ganondorf in a Falcon's.
      const struckIsHolder =
        struck?.index != null &&
        ((pair?.attackerStates?.includes(frame.players[struck.index]?.post?.actionStateId) ?? false) ||
          (stateId === CAPTURE_CAPTAIN && frame.players[struck.index]?.post?.actionStateId === FALCON_DIVE_HOLD_STATE));
      const struckIsThrower = struckIsHolder;
      if (struck && !struckIsThrower) return struck;
    }
    if (pair) {
      let candidates = others.filter((otherIdx) => {
        const other = frame.players[otherIdx]?.post;
        return other && pair.attackerStates.includes(other.actionStateId);
      });
      candidates = disambiguateByFreshHit(candidates, frame, prevFrame);
      if (candidates.length === 1) paired = { index: candidates[0], method: "paired" };
    } else if (stateId === CAPTURE_CAPTAIN) {
      // Falcon Dive / Dark Dive: the captor sits in FALCON_DIVE_HOLD_STATE
      // while holding their catch. Learned empirically — scanning real
      // replays for the frame a victim first enters CAPTURE_CAPTAIN and
      // recording who's adjacent gives this state every time, at a
      // distance of essentially zero (they're literally held). Much more
      // reliable than the lastAttackLanded check below, which is sticky
      // and goes stale (real cases here had it reading 16 and 17, not the
      // up-B's own move id, even mid-hold).
      const holding = others.filter((otherIdx) => {
        const other = frame.players[otherIdx]?.post;
        const isFalconFamily = [CAPTAIN_FALCON_CHAR_ID, GANONDORF_CHAR_ID].includes(characterByIndex.get(otherIdx));
        return other && isFalconFamily && other.actionStateId === FALCON_DIVE_HOLD_STATE;
      });
      if (holding.length === 1) paired = { index: holding[0], method: "paired" };
    }
    if (!paired && stateId === CAPTURE_CAPTAIN) {
      // Two Falcons (or a Falcon and a Ganon) in the same doubles match is
      // completely normal, and lastAttackLanded is sticky — it keeps
      // whatever the last landed move ID was until the next one lands, so
      // an unrelated earlier knee from a *different* Falcon-family player
      // can coincidentally still read UP_B_MOVE_ID here too. Same fix as
      // everywhere else this shows up: only a candidate whose
      // lastAttackLanded *just* changed to it this frame is good evidence.
      let candidates = others.filter((otherIdx) => {
        const other = frame.players[otherIdx]?.post;
        const isFalconFamily = [CAPTAIN_FALCON_CHAR_ID, GANONDORF_CHAR_ID].includes(characterByIndex.get(otherIdx));
        return other && isFalconFamily && other.lastAttackLanded === UP_B_MOVE_ID;
      });
      candidates = disambiguateByFreshHit(candidates, frame, prevFrame);
      if (candidates.length === 1) paired = { index: candidates[0], method: "paired" };
    }
  }

  if (paired && allow(paired)) return paired;

  // A thrown player just let go took the throw's damage — see resolveViaThrowRelease.
  const thrown = allow(resolveViaThrowRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
  if (thrown) return thrown;

  // A held player just let go, with damage but no hitlag, was hit by the
  // release rather than by anyone's attack — see resolveViaGrabRelease.
  const released = allow(resolveViaGrabRelease(frames, frameNumber, victimIndex, playerIndices));
  if (released) return released;
  // A carried player let go, the same way -- see resolveViaCargoRelease.
  const cargoReleased = allow(resolveViaCargoRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
  if (cargoReleased) return cargoReleased;
  // A grab that caught on the frame its grabber was launched -- see resolveViaCatchRelease.
  const catchReleased = frames ? allow(resolveViaCatchRelease(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null;
  if (catchReleased) return catchReleased;

  // Half a hit's damage, held back until the victim's freeze ran out — see
  // resolveViaPhantomHit.
  const phantom = allow(resolveViaPhantomHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
  if (phantom) return phantom;
  if (frames) {
    const phantomExact = allow(resolveViaPhantomExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
    if (phantomExact) return phantomExact;
    // A phantom's half landing on its own freeze's count, a later freeze in between -- see resolveViaPhantomTimer.
    const phantomTimer = allow(resolveViaPhantomTimer(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
    if (phantomTimer) return phantomTimer;
    // An item's tip hit, landing as the freeze runs out -- see resolveViaItemTipHit.
    const itemTip = allow(resolveViaItemTipHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex));
    if (itemTip) return itemTip;
  }

  // Nothing state-specific explained it — zero-knockback, an ambiguous
  // pairing match, or a held-state candidate search that came up empty
  // (e.g. the attacker already moved on to their next state by the exact
  // frame the damage tick registers). Fall through the general signals,
  // strongest first.
  //
  // The order matters, and it isn't guesswork: masking the game's own
  // lastHitBy on thousands of frames where it *was* valid, then asking
  // these to work the attacker out unaided, measures each one's real
  // precision. Directly-confirmed evidence (the other half of a trade, a
  // projectile item, a move's own hit-frame timing) scores 89-99%, so
  // those go first. The special-move hitbox checks are inference from
  // character + state + reach, and measurably mis-fire when a plain move
  // also explains the hit — so they only get a say once move timing has
  // found nothing.
  // Projectile proximity stays last, and that was tested rather than
  // assumed. 23 of move timing's mis-attributions credit someone who could
  // not physically have reached the victim — a median 50.8 units away,
  // further than any hitbox in Melee — while the true attacker's own item
  // sat about 7 units away on that very frame, usually a Sheik needle,
  // which unlike a laser stays on stage instead of vanishing on contact.
  // Ordering alone caused those: the rule that explains them sits three
  // positions below the rule that mis-explains them.
  //
  // Promoting it still loses, twice over. Above resolveViaItem it scored
  // 258 errors against a 254 baseline, stealing 258 attributions from a
  // rule backed by an item that provably vanished on the victim. Placed
  // correctly, between item and move timing, it removed exactly the ~20
  // impossible-reach errors predicted (move timing 165 -> 145) and then
  // gave back more than it took: firing that much more often, projectile
  // went from 4 wrong to 25 and its precision fell 98.4% -> 91.7%, for a
  // net 195 -> 196. The diagnosis was right and the remedy still isn't
  // worth it, so the physically-impossible cases stay on the books rather
  // than be traded for a larger, quieter set of wrong answers.
  //
  // Retested once stuck needles could be ignored, since those were the
  // likeliest source of the extra errors. On its own the promotion then
  // pays (391 -> 372 over 400 files). On top of the exchange fixes in move
  // timing it no longer does: it moves a handful of answers either way
  // (plus or minus three, depending on which version was measured) while
  // dropping projectile precision from 98.7% to 95.5%. Noise that costs a
  // rule its precision doesn't ship.
  return (
    // The one fresh freeze on the frame, past the reach the rules allow -- see resolveViaSoleFreeze.
    (frames ? allow(resolveViaSoleFreeze(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null) ??
    // A projectile on a thrown fighter on the frame the throw lets go -- see resolveViaReleaseProjectile.
    (frames ? allow(resolveViaReleaseProjectile(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null) ??
    // The item rules answer before the damage check would, and where they are
    // wrong the true attacker is almost always swinging at the victim while
    // the player they credit stands 40 to 130 units away, holding an item
    // that happens to be near. So the damage check is asked first here too.
    // It can only take a hit off them where the owner's own item damage
    // doesn't fit and somebody else's move does, since two fits leave it
    // open. Promoting projectile proximity to this spot was tried twice and
    // lost both times (below); this is a different rule with a different
    // claim. Measured: over the 497 tuning games wrong answers went from 27
    // to 23, and over 700 held-out games from 58 to 51 — 8 gone, 1 new, each
    // of the 8 a hit where the credited player stood 42 to 113 units off.
    // Over replays 1-600 it put 5 right and 3 wrong, all three of them hits
    // where an item vanished beside the victim and the damage suited somebody
    // else; four ways of standing aside for those were tried and none held
    // (see the item branch of resolveViaExactDamage).
    (frames ? allow(exactLaunchOverrule(resolveViaExactDamage(frames, frameNumber, victimIndex, playerIndices, characterByIndex, { allowCharge: false, requireHitFrame: true }), frames, frameNumber, victimIndex, playerIndices, characterByIndex)) : null) ??
    allow(resolveViaItem(frame, prevFrame, victimIndex, playerIndices, frames, frameNumber, characterByIndex)) ??
    allow(resolveViaNeedleHit(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaTurnip(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaItemSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaThrowLaser(frames, frameNumber, victimIndex, playerIndices)) ??
    // Exactly one player's move or projectile fitting the damage exactly (see
    // resolveViaExactDamage) is better evidence than anything below, so it is
    // asked before them rather than after. A charged smash is no use to it:
    // anything from its damage to 1.4 times it fits, which is how a Marth's
    // forward smash took a Fox's up smash for 24.38 — so a smash has to fit
    // uncharged, the victim has to have frozen on the frame, and the move has
    // to be on one of its own hit frames. Where two players fit, it stands
    // aside and the rules below answer, so it costs nothing on the hits it
    // can't decide: the share of hits answered barely moves. It stands aside
    // too where a fit's own fighter and the victim both froze short of one hit
    // of it, which it reads as two hits landing together (two freezes short of
    // one hit, in resolveViaExactDamage).
    //
    // Measured as a last resort, asked after everything: 1,638 labelled hits
    // the rules had declined over replays 1-600 (445, 587 and 606 across the
    // three slices) went right, none broken and no new wrong answer; on the
    // 357 games it was built on, 1,330 more labelled hits and a Fox laser
    // that had vanished 17.6 units from a tumbling Sheik for 3% x 0.83 = 2.49.
    //
    // Measured asked first: over replays 1-600, 35 more hits right — 9, 15
    // and 11 across the three slices, the last of those unseen — with nothing
    // broken and nothing that had been answered left open; most were move
    // timing's, the rest the projectile, thrown, trade and fox-special rules'.
    // Over the 497 tuning games wrong answers went from 52 to 27, and over
    // 700 held-out games from 93 to 58: 38 gone, 3 new, and exact damage
    // itself right on 89,321 of 89,324. The three are all one shape — a
    // player hit in the middle of an attack of their own is a suspect here,
    // since their hitbox may have landed as they were caught, and asked first
    // that can outrank the real attacker where only their damage fits.
    //
    // Two hits on one frame, before move timing, which weighs one move against their sum
    // (resolveViaTwoHitLaunch).
    allow(resolveViaTwoHitLaunch(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    // And where the launch cannot say, the damage split into the frame's hits
    // (resolveViaTwoSourceSplit).
    allow(resolveViaTwoSourceSplit(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaMoveHitFrame(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaThrownCollision(frames, frameNumber, victimIndex, playerIndices)) ??
    allow(resolveViaReciprocalTrade(frames, frameNumber, victimIndex, playerIndices)) ??
    allow(resolveViaFoxSpecialHitbox(frame, prevFrame, victimIndex, playerIndices, characterByIndex)) ??
    allow(resolveViaProjectileProximity(frame, prevFrame, victimIndex, playerIndices)) ??
    allow(resolveViaAttackerFreeze(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    // Last of all, and only ever instead of nothing — see above.
    allow(resolveViaLandedSignature(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    // And after even that, the launch the victim actually took. Placed here
    // because it cannot break what is already answered: everything above has
    // returned nothing by the time it is asked.
    allow(resolveViaLaunchSpeed(frames, frameNumber, victimIndex, playerIndices, characterByIndex)) ??
    // And a Blizzard puff made and spent on the frame, which no item list shows (resolveViaHiddenPuff).
    allow(resolveViaHiddenPuff(frames, frameNumber, victimIndex, playerIndices, characterByIndex))
  );
}

/**
 * Who dealt this damage.
 *
 * Three kinds of answer, and a caller has to tell them apart:
 *
 *   { index, method }        a player, named, by the rule that found them
 *   { index: null, method }  a cause that is not a player -- the magnifying
 *                            glass charges a point to anybody off camera --
 *                            so there is a reason but nobody to credit
 *   null                     no answer
 *
 * The middle one is newer than the other two and it is easy to miss: every
 * check of the shape `if (resolved)` treats it as a player and every check of
 * the shape `resolved.index !== victimIndex` passes it through. Both were in
 * this repository when it was added, and one harness went unfixed for a run
 * and reported 239 of these as wrong answers, which put its error count up
 * from 27 to 266. Check `index != null` before crediting anybody.
 */
export function resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber) {
  // Each player's character as this frame records it, not once from the settings. Every rule
  // below looks a player's moves up by characterByIndex, which the callers take from the
  // settings; but Zelda and Sheik change mid-game -- their down special swaps the slot's live
  // fighter for the other -- and stay changed across a death, so 1,197 labelled hits over the
  // collection were dealt by a player who was not the character the settings name, and were
  // weighed against the other's frame data (OUTSTANDING.md 8h, "The character byte"). The
  // frame records the character on every post-frame (src/replayFlags.mjs); read here, every
  // rule below, and the cache, take this frame's.
  //
  // Measured over the whole collection (.cache/full-fc against .cache/full-split): labelled
  // 197,396 / 40, 98 open -> 197,398 / 39, 97 open, broken and flinchless unchanged -- a
  // Zelda's forward smash, its 1-damage hitbox halved on a fighter mid-throw, no longer given
  // to the thrower, and a Jigglypuff's throw answered once a Zelda's forward aerial, read as
  // Sheik's, stopped fitting its launch. Re-asked hit by hit over the 320 replays where
  // somebody transforms (scripts/probe-frame-character.mjs), 1,085 answers change and none to
  // wrong or open: replays 1-600 change no outcome, and the older ones past them, scored
  // against lastHitBy, go 39,458 / 20, 44 open -> 39,475 / 13, 34 open.
  // SDS_NO_FRAME_CHARACTER=1 turns it off.
  if (process.env.SDS_NO_FRAME_CHARACTER !== "1") characterByIndex = charactersOnFrame(frame, characterByIndex);
  if (!frames || typeof frames !== "object") {
    return resolveAttackerUncached(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber);
  }
  let byCharacters = resolutionCache.get(frames);
  if (!byCharacters) {
    byCharacters = new WeakMap();
    resolutionCache.set(frames, byCharacters);
  }
  const charactersKey = characterByIndex ?? NO_CHARACTER_MAP;
  let cache = byCharacters.get(charactersKey);
  if (!cache) {
    cache = new Map();
    byCharacters.set(charactersKey, cache);
  }
  const victim = frame?.players?.[victimIndex]?.post;
  const key = `${playerIndices?.join(",") ?? ""}:${frameNumber}:${victimIndex}:${victim?.lastHitBy ?? "null"}:${victim?.instanceHitBy ?? "null"}`;
  if (cache.has(key)) return cache.get(key);
  const result = resolveAttackerUncached(frame, victimIndex, playerIndices, characterByIndex, frames, frameNumber);
  cache.set(key, result);
  return result;
}
