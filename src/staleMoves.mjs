// Melee's stale-move table, rebuilt from a replay.
//
// Every player has one (src/melee/pl/plstale.c in the decomp): a ring of 10
// slots holding the move id and attack instance of each attack that landed,
// pushed once per instance (plStale_UpdateStaleMovesFromFighter, or
// ...FromItem for a projectile), and cleared when the player is KO'd
// (plStale_ResetStaleMoveTableForPlayer, from the death handler in ft_0D31.c).
// A hit landing on a fighter pushes, however it landed — a hitbox, a
// projectile, a throw's release, a thrown fighter's body (ftColl_8007891C and
// its callers) — and a hit on a shield doesn't. A hitbox's damage is fixed
// when the hitbox is made (ftColl_8007ABD0; it_80272460 for items): its
// whole-number damage times ft_80089118's factor, which is 1.0 less a slot
// value for each of the 9 most recent entries holding the same move id,
// nearest first, stopping at an empty slot. Move id 1 never stales. The slot
// values are the 9%, 8%, ... 1% steps a replay's pummels show (3.00, 2.73,
// 2.49, 2.28).
//
// The attack instance a push is keyed by is Melee's own, which is not the one
// Slippi 3.16 records. Fighter_ChangeMotionState passes each new state's move
// id (src/data/move-ids.json, from the decomp's motion-state tables) to
// ft_800890D0, which starts a new instance only when that move id differs
// from the fighter's current one or is 1 — so a landing lag state, which
// carries its aerial's move id, is the same attack. A few moves start one
// again within a state (ft_800892A0): the jabs, rapid jab and down tilt *(the jabs
// a Pikachu's and a Pichu's jab 1 alone, and the down tilt not a Mr. Game & Watch's
// own 345, read since, 14 Nov 2026: at RENEWING_COMMON_MOVES and gw-down-tilt)*, and
// among specials Fox's and Falco's Blaster (every shot), Bowser's Fire
// Breath, Donkey Kong's Hand Slap, Marth's Dancing Blade, Yoshi's Egg Roll,
// Jigglypuff's Rollout, and Kirby's copies of the Blaster, Fire Breath and
// Rollout. A replay shows those as the state's counter starting over.
// *Superseded for Bowser's Fire Breath (21 Oct 2026, read off the decomp at
// 79b13a3 and checked against the replay's instanceId): it starts one after the
// first flame of every twelve, not with its loop (breathInstance, below). Kirby's
// copy is not read.* Any
// other state's counter starts over in two ways. From its animation's last
// frame, it has been entered again — through a state the replay never shows,
// whose move id is 1, so it is a new attack; a state the decomp names as a
// loop, hold, wait or fall (src/data/move-ids.json, loopStates) runs its
// animation again instead, and keeps its attack. From earlier than that, the
// animation is looping in place: over 140 games recorded by Slippi 3.19,
// Jigglypuff's forward aerial started over from counters 34-38 in 251 cases
// with its attack instance unchanged every time, and from 39, its last frame,
// in 21 with a new one every time (.cache/restart-counters.mjs). *(And a third
// way, read since, 14 Nov 2026: entered again from its own interrupt, the same
// move, so ft_800890D0 keeps the attack -- a Mr. Game & Watch's down tilt from 26
// to 28: gw-down-tilt, at renewsOnRestart.)* *(And a change between two states of
// one move can be a new attack too, read since, 14 Nov 2026 -- through a state
// the replay never shows, or the pair run on the change -- which the replay shows
// as no counter starting over: across an animation's end, on a Rollout's and an
// Egg Roll's turn, and on a rapid jab's end entered on its loop's wrap;
// renewsAcross, renewsOnTurn and renewsOnWrap.)*
//
// Who landed each hit comes from the replay: a valid lastHitBy, or for a
// broken hit, whatever the caller's resolver answers. A hit is counted when
// the victim froze fresh on it, took a throw's release damage, or had a
// projectile its attacker owned beside them; a magnifying-glass tick shows
// none of those, and a phantom hit's damage, which lands as the victim's
// freeze runs out and pushes too (ftColl_8007BE3C), ~~isn't counted. Neither is
// the second of two hits on one player on one frame, which the replay's hit
// record doesn't name.~~ *Both counted since (11 Oct 2026), with five more things
// this missed -- see "Pushes the replay does not name" below.*
//
// Pushes the replay does not name. The damage a hitbox deals says what its
// table held, wherever the hitbox is known: a labelled hit whose attacker froze
// alone has the window out on their counter (getMoveDamageWindows), whose damage
// times the factor is what the victim took. Read that way over every scoreable
// replay (scripts/probe-stale-misses.mjs), this table gave the damage on 85,972
// of 86,953 hits, 98.87%; 877 came out a step too stale or too fresh, each a
// push the game made and the table did not, or one it made that the game did
// not. Seven were found, and the table makes them now: 86,416 of 86,953, 99.38%.
// - A phantom's half, pushed as it lands (ftColl_8007BE3C), by the attacker's
//   move when the freeze it lands in began. *The decomp has the push read the
//   tipper's move as it stands when the half lands, not when the freeze began
//   (plStale_UpdateStaleMovesFromFighter, read 2 Nov 2026), and an item's tip push
//   the item's own; the default reads a fighter's so since 2 Nov 2026, phantom-push-live-move, at
//   the phantom branch in landHits -- at the frame before for a tipper hurt on the
//   landing frame, as the record reads it, and as shipped beside an item of the
//   tipper's -- whose note has what it measured.*
// - The second of two hits on one fighter on one frame: both land in full and
//   both push (ftColl_80076ED8 runs ftColl_8007891C for each), though the record
//   names one. Read as an attacker frozen fresh by nobody's named hit beside a
//   fighter frozen fresh with somebody else's -- not beside a shield, this frame
//   or the one before (a shield hit freezes without pushing, ftColl_80076CBC),
//   and not frozen by a phantom of somebody else's landing on them. *Since 2 Nov
//   2026 a shield beside does not veto an attacker whose lastAttackLanded turned
//   on the frame to the move pushed (second-hit-shield-landed), and a move id 1
//   on the frame reads the frame before's (second-hit-throw-move), their notes in
//   landHits.*
// - Donkey Kong's cargo throws, whose release pushes as an ordinary throw's.
// - Marth's and Roy's Dancing Blade: each swing after the first is a new attack
//   (x21EC, run by Fighter_ChangeMotionState: ft_800892A0), though its move id
//   does not change.
// - A shot that freezes its victim, as a Falco laser does, fired on the frame
//   it hits, from a shooter in no other attack.
// - The release of a fighter held or caught by a command grab, whose damage
//   lands with no freeze: a Kirby's spit, a Falcon's or Ganondorf's up special,
//   a holder's transfer -- pushed as a throw's is (ftCo_Thrown.c).
// - An attacker knocked into a damage state for no damage on the frame their
//   hit lands, whose move the table read off the damage state, move id 1.
// - A shot landing as its shooter freezes on a shield (20 Oct 2026): the shield hit pushes nothing, so the push is
//   the shot's, not the move the shooter froze in (staleShieldShot, where the table pushes).
// Shield hits do not push, as ftColl_80076CBC says: where the move had hit a
// shield in the 600 frames before, the table that never pushes them gave the
// damage on 7,003 of 7,123 hits. Measured over the whole collection, every
// answer compared -- the first five as an experiment (.cache/full-stp) and made the
// default (.cache/full-stpd, identical), then the release (.cache/full-stp6) and the
// damage state (.cache/full-stp7), each against the one before: no answer anywhere
// turned wrong or open; one labelled error fixed (20260629T230026 f3117, a Pound
// the table had at 1.00 where it landed at 0.91), four open hits answered right on
// the replays before 3.16, and some 3,300 right answers moved to exact damage from
// the rules after it, which answers 836 more labelled hits right on the scoreable
// replays (OUTSTANDING.md 2e, "Pushes the stale table did not see").
// SDS_NO_STALE_PUSHES=1 turns all seven off.
//
// The table is the player slot's, not the fighter's: plStale_UpdateStaleMovesFromFighter
// takes it by ft->player_idx (pl/plstale.c at 4847219), and a Zelda's or Sheik's
// transformation, which swaps the slot's live fighter for the other
// (ftCommon_8007EFC8, ft/ftcommon.c at 3f7e7ea), never touches it -- so one table
// runs through the change. What lands is pushed by the landing fighter's own move id,
// and the two number their special states differently (Zelda's side special is states
// 343-348, Sheik's neutral special 341-348), so a state's move id has to be looked up
// by the character the frame records, not the one the settings name: that is what
// `name` in advanceSims is. Taken from the settings, a Zelda's Din's Fire went into the
// table as Sheik's neutral special and her Farore's Wind as Sheik's side special; over
// the 320 replays where somebody transforms, five hits after a Sheik had been Zelda --
// three needles, two up specials -- come out at the factor their damage shows only
// this way (2.73 = 3 x 0.91 where the settings' table gave 0.83; 11.04 = 12 x 0.92
// where it gave 1.00), OUTSTANDING.md 8h. SDS_NO_FRAME_CHARACTER=1 turns it off.

import { characters } from "@slippi/slippi-js";
import { selectIdOnFrame, settingsCharacters, flagByte, isLastAttackerSubFighter } from "./replayFlags.mjs";
import { hitDamage } from "./magnifyingGlass.mjs";
import { LAUNCH_DECAY } from "./knockback.mjs";

// characters.getCharacterInfo throws on a null or undefined id -- "Cannot read
// properties of undefined (reading 'toString')" -- so every call here that read
// `characterByIndex?.get(i)` was writing a guard that could not work: the
// optional chain anticipated a missing map and then handed undefined to a
// function that crashes on it, and the `?.name` afterwards never ran. Since
// resolveAttacker is exported, a caller who omits the character map (the fourth
// of six positional arguments) got a TypeError out of node_modules instead of
// the documented null. This declines instead.
const infoFor = (charId) => (charId == null ? null : characters.getCharacterInfo(charId));
import moveData from "./data/move-ids.json" with { type: "json" };
import { windowCounter } from "./scriptClock.mjs";
import { windowFrame, getMoveHitFrameWindows, getMoveWindowsTotal, getPummelHitFrame, getMoveDamageWindows, getPummelDamageRange, getSmashCharge, smashChargeScale, getHoldTransfer, hasEntryCarriedHitboxes, getMoveHitboxes, getMoveAnimationLength } from "./framedata.mjs";
// A Ness's live hitbox slots, read by melee-shot-figure (below). lingeringHitbox.mjs imports moveIdOf from this file;
// the cycle is safe, each side reading the other only when called.
import { hitboxSlotsOn, slotDamage } from "./lingeringHitbox.mjs";
import { segmentDistance } from "./segmentDistance.mjs";
import { laserBeam, LASER_LAST_HITBOX, LASER_BODY_HEIGHT, LASER_REACH, ZERO_KNOCKBACK_ITEMS } from "./laserBeam.mjs";

const SLOT_VALUES = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01].map(Math.fround);
const DEAD = [0, 10];
const THROWN = [239, 240, 241, 242];
const THROWING = [219, 222];
// Donkey Kong's cargo throws: the fighter thrown from his shoulders (ThrownFF to ThrownFLw) and his
// own throwing states, whose release pushes as an ordinary throw's does (ftCo_Throw.c, ftCo_Thrown.c).
const CARGO_THROWN = [271, 274];
// Held (CapturePulledHi to CaptureFoot), and shouldered, thrown from a shoulder or caught by a command
// grab (ShoulderedWait to the end of the special captures).
const CAPTURED = [[223, 232], [266, 304]];
// A Donkey Kong's carry: the fighter on his shoulders (ShoulderedWait to ShoulderedTurn), and the 10 he takes as they
// mash free -- the carried fighter's own throw slot 1, which PlDk.dat subaction 262, TDonkeyThrowF, writes on them
// unstaled (resolveAttacker's resolveViaCargoBreakout). His breakout, read off the mark attachCargoBreakouts
// (src/magnifyingGlass.mjs) puts on his post (cargo-breakout-push, where the release is booked, below; on by default,
// SDS_NO_CARGO_BREAKOUT_PUSH=1 turns it off).
// The range is resolveAttacker's SHOULDERED_RANGE, copied, and kept in step by hand.
const CARGO_SHOULDERED = [266, 270];
function cargoBreakoutCarrier(frame, carrier) {
  return !!frame.players[carrier]?.post?.cargoBreakout;
}
const DAMAGE_STATES = [0x4b, 0x5b];
const CARGO_THROWING = [361, 368];
// Marth's and Roy's Dancing Blade: every swing after the first is entered with x21EC set to
// ftMs_SpecialS_80137A68, which Fighter_ChangeMotionState runs -- ft_800892A0, a new attack instance
// (ftmarsspecials.c) -- though the move id stays 19.
const DANCING_BLADE_SWINGS = new Set([350, 351, 352, 353, 354, 355, 356, 357, 359, 360, 361, 362, 363, 364, 365, 366]);
// blade-air-ground (14 Nov 2026; OUTSTANDING.md 7a, "Dancing Blade's air-ground switches renew nothing -- built";
// SDS_NO_BLADE_AIR_GROUND=1 turns it off): a swing's change between the ground and the air is no new swing. Read off
// doldecomp/melee 2f8eab8, in code (ftmarsspecials.c; Marth's motion-state enum in ftMars/forward.h, S1 349 to S4Lw
// 357 and AirS1 358 to AirS4Lw 366, Roy's table running the same ftMs_ callbacks): ftMs_SpecialS_80137940 and
// 801379D0 (the second swing), 80137CBC and 80137D60 (the third) and 80137FF8 and 8013809C (the fourth) change a swing
// into the same swing on the other side -- S2Hi to AirS2Hi and back, and so on, nine states apart -- with
// transition_flags and the animation's frame, and set no x21EC, so Fighter_ChangeMotionState's ft_800890D0, the move
// id 19 on both, renews no stale instance (x206C), and x21EC, run and cleared by every Fighter_ChangeMotionState, is
// null at a switch; only the swing entries, 80137A9C, 80137E0C and 80138148, set x21EC to ftMs_SpecialS_80137A68's
// pair, each entering the next swing, never the same one. One frame can run an entry (procInput) and then a switch
// (the Coll), but that change is 4-8 or 10-14 states, never 9, and renews as an entry should, so a change between two
// swing states nine apart can only be a switch (this build's review, wf_152153a4-84c). ft_800895E0 renews no x2088
// on a switch either, the state's flags' low byte 0x12 on every one of 349-366, so here the record turns exactly where
// the x21EC pair runs, and its standing on a switch witnesses no x206C renewal. A grounded swing's Coll switches only
// where ft_800827A0's ground collision, which stops at a ledge, finds no floor (read in part). Measured over every
// four-player game with a Marth or a Roy, 2,460, two of them (main walks 282 and 4563) with no frames and no sidecar,
// the other 2,458 the record native or a sidecar grafted (.cache/debug/blade-build/census.mjs, census/agg.txt): 1,652
// changes into a swing state from anything else, the record's instanceId turning on every one, and 155 switches, every
// one from the air to the ground (a Marth's 147, a Roy's 8), the counter running on by one and the record standing on
// every one -- the cross-state read's 1,652 and 155; the ground-to-air half (80137940, 80137CBC, 80137FF8) excluded on
// the decomp's reading alone, never met. Traced off against on (tr/): those 155 no longer renewed, one table moved,
// main walk 1885, where the swing landed before its switch at f582 and after it, at f597, and the table had pushed a
// second 19 for it; no answer changed over the three sets (run-measure.sh). No hit's damage tells the two tables
// apart, so this stands on the decomp's reading and on the record's standing. At 1885 f597 the hit's 5, made at 357's
// frame 36 after the swing's push at f577, is staled by the queue as it then stands, the frame's 0.83, in both;
// factor(..., { beforeOwnAttack }), the table before that push, now reads 0.91, which fits nothing -- that reading's
// own limit for a hitbox made after its instance's first push (madeFactor reads it for the climbers alone), which
// the false renewal had hidden there; no answer reads it at f597. Not built (latent, never met): a switch from X at its
// own last counter, which only a freeze could make, would still renew by cross-anim-end (renewsAcross).
const bladeAirGround = () => process.env.SDS_NO_BLADE_AIR_GROUND !== "1";
const bladeSwitch = (prevState, state) =>
  bladeAirGround() && DANCING_BLADE_SWINGS.has(prevState) && DANCING_BLADE_SWINGS.has(state) && Math.abs(state - prevState) === 9;
// A projectile beside the victim the frame before; one that vanished on the
// hit (a laser, a needle) can have been a frame's flight further off.
const PROJECTILE_RADIUS = 25;
const VANISHED_PROJECTILE_RADIUS = 60;
// An item's own hitbox reaching the victim (pick-item-reach; SDS_NO_PICK_ITEM_REACH=1 turns it off; the merge session's
// I2 of 12 Nov 2026, OUTSTANDING.md 7a, "The pick reads an item's own hitbox — built"). The game never measures an
// item's hit from the fighter's feet or from the item's root. On the frame, each of the item's hitboxes -- on a bone at
// its script's offset, swept from its place on the frame before to its place now (it_8027137C, item s_link 11) -- is
// tested against each of the victim's hurt capsules, posed on their bones, with no cull by the fighter's position
// (ftColl_8007925C, lbColl_8000805C, lbColl_80006E58; doldecomp/melee 2f8eab8, read in code). The pick measured 25 from
// the victim's feet to the item's root, and turned away five landings the record names, I2's 12 rows: three Thunder
// bolts, whose hitbox hangs 20 below the root (44.1, 42.8 and 25.7 off), a needle that met a rising Falco's head
// through its box 3.9 ahead of its root (25.5), and a thrown turnip that met a Ganondorf leaving the ground on the
// frame (26.2) -- each overlapping the victim's hurtboxes posed off the disc on the hit frame and on no frame before
// (scripts/lib/geometry.mjs; .cache/debug/i2-reach/). So an item whose own hitbox, swept over the frame, came within
// reach of the victim's body is admitted to the pick though its root lies past the radius -- the resolver's item
// signature's test (itemHitboxReached, whose body and reach are copied here: the feet to 14 up, LASER_REACH less a
// laser's hitbox and plus the item's own) -- and its root's distance still ranks it. The resolver ranks such an item at
// 0; here that was measured and refused. Netted over every four-player game of both collections, three rankings against
// the pick without the reach (.cache/debug/i2-reach/build, rank-root, rank-clearance: the table traced off and on, the
// moved games' answers re-scored, the probe over the native-record ones, the entries and KOs): ranked at 0, 20 games
// moved, bookings 12 wrong to right and 1 right to wrong -- main walk 4286 f10416, a Link's bomb whose box's sweep came
// 8.83 from a Fox's body, inside its reach of 12.49, ranked ahead of the boomerang that landed, its root 2.6 from his
// feet; ranked by the root, 16 games, 11 wrong to right and none wrong, the 12 rows mended; ranked by each item's own
// box's clearance to the body, 26 games, 13 wrong to right and 2 right to wrong, and a punish and a combo entry wrong.
// Every answer that moved under any of the three was right before and after.
// The boxes: the resolver's, for the kinds it reads -- a Fox's Illusion, a Falco's Phantasm, a Thunder bolt (swept from
// its root where it shrinks), a Bowser's flame, the Links' bombs by state -- and two it does not, read off the disc
// (scripts/read-item-scripts.mjs): a Sheik's needle flying, PlSk.dat article 0, description 0, four boxes of 1.953, two
// on its root's child 1.5 behind the root and two 3.906 either side of it, level whatever its flight angle, read as the
// span across them (the needle's facing is not on the replay, and its boxes' ground and air bits are not asked); and a
// Peach's turnip, PlPe.dat article 1, description 2, one box at its root, 2.3436 dropped (state 3), and thrown (state
// 2) that times its 1.3 scale, it_80274484 rescaling it after it is made (itpeachturnip.c), the owner's model scale
// taken as 1. The body model is a reach, not a contact test: against a bolt it reached a frame before the game's hit
// (2214 f12315). The pick is asked only for a fighter whose hitter is unfrozen.
const pickItemReach = () => process.env.SDS_NO_PICK_ITEM_REACH !== "1";
const PICK_BODY_HEIGHT = LASER_BODY_HEIGHT; // src/laserBeam.mjs's, 14, read off it since 21 Nov 2026, no hand copy
const PICK_BODY_REACH = LASER_REACH - 1.17; // its LASER_REACH, 10, less resolveAttacker's LASER_HITBOX_RADIUS
const PICK_THUNDER_BOLT = 81;
const PICK_BOLT_SHRINKING = 2;
const PICK_ITEM_BOXES = { 56: { y: 3.91, radius: 4.16 }, 57: { y: 6, radius: 4.16 }, [PICK_THUNDER_BOLT]: { y: -20, radius: 7.03 }, 100: { y: 0, radius: 2.73 } };
const PICK_BOMB_RADII = { 58: { 2: 3.66, 3: 3.66, 5: 5 }, 59: { 2: 3.66, 3: 3.66, 5: 6.64 } };
const PICK_NEEDLE_SPAN = 3.906;
const PICK_NEEDLE_RADIUS = 1.953;
const PICK_TURNIP_RADII = { 2: Math.fround(2.3436 * 1.3), 3: 2.3436 };
/** Did an item's own hitbox, swept over the frame, come within reach of the victim's body. */
function itemBoxReached(item, after, victim) {
  if (!item || !victim) return false;
  let box = PICK_ITEM_BOXES[item.typeId] ?? null;
  let span = 0;
  if (PICK_BOMB_RADII[item.typeId]) box = PICK_BOMB_RADII[item.typeId][item.state] ? { y: 0, radius: PICK_BOMB_RADII[item.typeId][item.state] } : null;
  if (item.typeId === SHEIK_NEEDLE_ITEM) {
    box = item.state === NEEDLE_FLYING_STATE ? { y: 0, radius: PICK_NEEDLE_RADIUS } : null;
    span = PICK_NEEDLE_SPAN;
  }
  if (item.typeId === TURNIP_ITEM) box = PICK_TURNIP_RADII[item.state] ? { y: 0, radius: PICK_TURNIP_RADII[item.state] } : null;
  if (!box) return false;
  const last = after ?? item;
  const shrinking = item.typeId === PICK_THUNDER_BOLT && (item.state === PICK_BOLT_SHRINKING || last.state === PICK_BOLT_SHRINKING);
  const from = [item.positionX, item.positionY + (shrinking ? 0 : box.y)];
  const to = [last.positionX, last.positionY + box.y];
  const feet = [victim.positionX, victim.positionY];
  const head = [victim.positionX, victim.positionY + PICK_BODY_HEIGHT];
  const reach = PICK_BODY_REACH + box.radius;
  // A needle's boxes lie along a level span across its root, so its sweep is a band: its two edges and its two ends.
  const at = (p, dx) => [p[0] + dx, p[1]];
  const sides = span
    ? [[at(from, -span), at(to, -span)], [at(from, span), at(to, span)], [at(from, -span), at(from, span)], [at(to, -span), at(to, span)]]
    : [[from, to]];
  return sides.some(([p, q]) => segmentDistance(p, q, feet, head) <= reach);
}
// Items pulled out and thrown, whose hit carries the throw's move id — 1 —
// rather than the move that made them: whatever Peach pulls from the ground
// (a turnip, or a Bob-omb) and the bombs Link and Young Link pull out.
// *Only a throw carries 1: a drop or a knock out of the hand carries the move the holder left it in, the same copy
// (it_80273F34 -> it_8027B070), which turnip-release reads for a turnip since 13 Nov 2026 (below; the I6 reader).*
const THROWN_ITEM_TYPES = new Set([99]);
// Items that are a character's weapon rather than anything it fires, never
// the projectile that hit: Fox's and Falco's Blasters and Link's and Young
// Link's bows (It_Kind_Fox_Blaster, _Falco_Blaster, _Link_Bow, _CLink_Bow in the
// decomp's item kinds, ~~18 below the ids the replays record~~ *numbered as the replays
// record them, it/forward.h at 79b13a3*). A Fox's Blaster
// sat beside the player his lasers were hitting for 120 frames, and taken for
// the projectile, every laser counted as the same one.
export const WEAPON_ITEM_TYPES = new Set([74, 75, 76, 77]);
// And Ness's bat and yo-yo, the replays' 101 and 102: props whose descriptions make no hitbox (PlNs.dat's
// articles 9 and 10, scripts/read-item-scripts.mjs; resolveAttacker's isProp has the rest), never the projectile that
// hit either. The resolver reads them so under the same switch, which reaches this table through its broken hits
// (resolveBroken); this is the table's own reading, of a labelled hit whose attacker did not freeze. 20220630T002834
// f11786: a Sheik took 1.58 -- 2 at 0.79, a PK Fire's figure -- freezing 3, lastHitBy naming a Ness on frame 14 of his
// forward smash, whose hitboxes come out on 16 (PlNs.dat subaction 62, scripts/dump-subaction.mjs), his lastAttackLanded
// standing at 19, the PK Fire's move; his bat lay about 5 units from her and his PK Fire about 9, and the table took the
// nearer bat and pushed his forward smash, so when that smash took her two frames on for 18.00, a fresh 18, it read the
// smash at 0.91. Read in scratch by the port of 29 Oct 2026, not by the harness: over every Ness game (89, in
// D:/Slippi/doubles; .cache/debug/f7744-stale-scan.mjs) the table named a bat, and never a yo-yo, on three labelled hits
// and on f4045 of 20220629T233346, a broken one the resolver answers; with this (.cache/debug/f7744-stale-compare.mjs) the
// other two labelled ones push the same move and instance as before, f11786 pushes the PK Fire and the 18.00 reads at
// 1.0, and with it no note names either item; the three games run as validate-precision runs them
// (.cache/debug/f7744-older-game.mjs) give every answer they gave without it. Measured with the other readings of the
// residue investigation of 28 Oct 2026, all on together (.cache/full-rx28, full-new-rx28 and precision-*-rx28 against
// their shtx arms), every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): no answer changed
// in 20220630T002834, 20220614T212933 or 20220630T001414, the three games besides f4045's where this reading had
// named a bat; the eight answers the switch moved -- f4045, and seven right answers, the same player each -- are the
// eight the investigation's scratch count moved, to the same answers, with the resolver's half alone (its copies had
// no PROP_ITEM_TYPES), so by that comparison this half moved none of them; nothing anywhere turned wrong or open.
// SDS_NO_BAT_PROP=1 turns it off, here and in the resolver.
const PROP_ITEM_TYPES = new Set(process.env.SDS_NO_BAT_PROP !== "1" ? [101, 102] : []);
// And Link's and Young Link's hookshots, the replays' 62 and 63, under the resolver's switch (hookshot-prop; on by
// default, SDS_NO_HOOKSHOT_PROP=1 turns it off): an article with no state descriptions, the grab's boxes Link's own
// (resolveAttacker's HOOKSHOT_ITEMS has the reading, and what arm b4 measured). Measured in scratch by the residue
// investigation of 31 Oct 2026 beside the resolver's half, over every Link and Young Link game with answer rows
// (.cache/debug/inv4-shine-hit-rules, variant F2t against F2): no answer moved by this half.
const HOOKSHOT_ITEM_TYPES = new Set([62, 63]);
const hookshotProp = () => process.env.SDS_NO_HOOKSHOT_PROP !== "1";
/** Whether an item kind is a prop, never the projectile that hit (PROP_ITEM_TYPES; the hookshots, SDS_NO_HOOKSHOT_PROP). */
const propItemType = (typeId) => PROP_ITEM_TYPES.has(typeId) || (hookshotProp() && HOOKSHOT_ITEM_TYPES.has(typeId));
// And a Link's or Young Link's arrow that is not flying (on by default; SDS_NO_STUCK_ARROW=1 turns it off). Both kinds,
// It_Kind_Link_Arrow and _CLink_Arrow, the replays' 64 and 65 (it/forward.h at doldecomp/melee master 598987c), play
// one state table, it_803F6A28 (it/kinds/itlinkarrow.c; it/it_3F2F.c's logic table gives it to both), which gives
// description 0 -- the hitbox -- to state 1 alone and -1 to the other four, and every entry to another state is
// Item_80268E5C with ITEM_ANIM_UPDATE alone, which turns the live hitboxes off without ITEM_HIT_PRESERVE (it/item.c):
// the stuck needle's shape (resolveAttacker's isStuckNeedle and the item rule's needle state). PlLk.dat article 3 agrees,
// description 0 making the hitbox and description 1 clearing it (scripts/read-item-scripts.mjs, as the investigation
// below read it). So an arrow lying stuck is never the projectile that hit. 20220602T175237, scored against lastHitBy:
// at f662 a Link's boomerang (sp11) landed on a Sheik for 4.14 -- 6 x 0.69 -- and the pick below took his arrow, kind
// 64 lying in state 4 0.35 units from her, over the boomerang 10.7 units off, and pushed his neutral special (18) for
// it; so the boomerang's next landings read at a factor too fresh: f671 at 0.74 where it landed 3 x 0.65 = 1.95, and
// f760, the next boomerang turning, at 0.70 where it landed 6 x 0.65 = 3.90, left open. With the side special (19)
// pushed at f662, f671 is the same instance and pushes nothing, and 0.65 stands from f663 to f760 (the residue
// investigation of 30 Oct 2026, group B, .cache/debug/opB-stale-trace.mjs and opB-stale.mjs, and its verifier,
// opBv-stale.mjs). scripts/probe-stale-misses.mjs over every recorded Link and Young Link game, 9 of the main collection
// (1700-2999) and 34 of the second set, one game a run, off and on (.cache/debug/build-B-stalemiss.sh, summed by
// build-B-stalemiss-sum.mjs): the table's factor gives the damage on 3,229 of the 3,275 hits it reads, against 3,219
// without, its misses too fresh 14 to 4 -- the ten mended a Young Link's up special in 20261014T163635, f946 to f1051 --
// too stale 36 to 36, and no miss it did not make before. Walked in scratch as built, not by the harness
// (.cache/debug/build-B-walk.mjs: every answer row of every Link and Young Link game with answer rows, 84 of the main
// collection and 33 of the second set, 16,623 and 6,534 rows, re-asked in order, blinded as each harness blinds,
// against the b1 arm's answers): f760 answered by exact damage, the truth's, and 4 right answers moved to exact damage,
// the same player each -- f671 and 20261014T163635 f1051 from projectile proximity, 20221121T213840 f1377 from move
// timing and its f3115 from the item signature; nothing turned wrong or open.
// Measured by the harness, with build 2's thirty-two other readings on (.cache/full-b2 against .cache/full-b1d, the
// second set's and the older replays' runs beside them, every changed answer re-run under each switch alone,
// .cache/debug/attr-b2/join.txt): alone, 1 open hit answered (20220602T175237 f760) and 4 right answers moved to
// another rule, the same player each (1 in the second set and 3 over the older replays); nothing turned wrong or open.
const stuckArrow = () => process.env.SDS_NO_STUCK_ARROW !== "1";
const ARROW_ITEM_TYPES = new Set([64, 65]);
const ARROW_FLYING_STATE = 1;
// deadItemReads (11 Nov 2026; OUTSTANDING.md 7a, "The projectile pick's dead items and its ranking -- built"): the
// pick, asked wherever the attacker is not frozen afresh by his own hit -- a trade, the attacker hurt on the frame, or
// an item's landing, which does not freeze its owner -- took an item that cannot have landed and pushed it, a thrown
// one pushing nothing, so the entries' reading fell to the field, over the melee hit or the item that did. Five
// readings, read off the decomp (doldecomp/melee 2f8eab8) and the disc by a reader and a skeptic each
// (.cache/debug/pick-rank/), each with its switch, and reviewed again (the code review,
// .cache/debug/pick-rank/review/); the item read as the pick has it, its listing on the frame before:
// - dead-turnip (SDS_NO_DEAD_TURNIP=1): a Peach's turnip (99) in state 1 on the frame before. itpeachturnip.c's
//   ItemStateTable plays no description in state 1. It is entered only on landing a hit (Logic56_DmgDealt) or, in
//   flight, on touching a wall or the ceiling (UnkMotion3_Coll: it_8026DAA8's bits 0xE, 8 and 4 the walls and 2 the
//   ceiling; a floor touch alone, bit 1, makes the callback return true and Item_80269978 destroys the turnip), both
//   through Item_80268E5C without ITEM_HIT_PRESERVE, clearing its hitboxes. In it the turnip has no Coll and falls at
//   its fall speed (it_80272860) until it is picked up, its lifetimer runs out or it passes a blast zone. Over the 199
//   native-record Peach games at walks 1743-2939 and in the second set (the tail's three, walks 5356-5358, read since
//   by the merge's review of 0efc696: one turnip, .cache/debug/pick-review/figures/tail-items.txt, and no credited
//   landing, landings-tail-turnip.txt), 486 hits the record credits to a turnip: four of them in state 1 on both
//   listings, each a 1.00 with no freeze on a victim off stage, inferred to be the glass's ticks (the instance standing
//   from the turnip's earlier hit), which hitDamage takes off before the pick; none of the other 482 had a state-1
//   listing the frame before (.cache/debug/pick-rank/agents/refute-r/landings-turnip.txt, check-fp.mjs).
// - spent-link-bomb (SDS_NO_SPENT_LINK_BOMB=1): a Link's or Young Link's bomb (58, 59) on the frame before in its
//   explosion (state 5) past its window -- 80 less its timer above 5 for Link's, 8 for Young Link's (resolveAttacker's
//   bombExplosionSpent, read here on the frame before's listing, one listing safer) -- or idle (states 0, 1, 4, 6,
//   itlinkbomb.c's description 0, which makes no hitbox; 0 the hand) on both listings. None of 936 record-confirmed
//   bomb landings over the 39 native-record Link and Young Link games would be passed over (landings-bomb.txt).
// - unturned-turnip (SDS_NO_UNTURNED_TURNIP=1): a turnip flying (state 2 or 3) on both listings, its state kept, its
//   velocity neither changing sign in either component (a -0 no change) nor rising in y, and no fighter within
//   PROJECTILE_RADIUS of it taking a shield hit on the frame. A turnip's dmg_dealt bounces it (itColl_BounceOffVictim)
//   and enters state 1 (Logic56_DmgDealt), so a turnip that lands shows a state change or a bounce -- except where an
//   earlier branch of Item_8026A294's else-if chain ran in dmg_dealt's place: damage taken (its dmg_received is NULL;
//   whether a turnip can take damage is unread); a shield hit (Item_80269DC8: shield_bounced's mirror for an airborne
//   turnip at a glancing angle, else hit_shield's bounce), which the guard covers -- a fighter entering GuardSetOff
//   (181), or re-entering it frozen afresh and unhurt (ftCo_80092F2C re-enters it and re-arms the shield on every
//   shield hit), or a Yoshi entering or re-entering his GuardDamage (344, ftYs_Shield_8012C600); or a clank
//   (Logic56_Clanked, a bounce with the state kept), which no guard covers and whose bounce the sign test misses only
//   where vx is exactly 0 and vy stays positive (the review's reading, not measured). The guard's reach,
//   PROJECTILE_RADIUS from the shielder's feet, is an unmeasured choice. A turnip at velocity (0, 0) on the frame
//   before is kept (`still`): a departure from the skeptic's form, resolveAttacker's turnipBounced plus a rise in vy,
//   under which it would be passed over unless its vy rose -- it keeps more, and was not measured on its own. Of the
//   430 record-confirmed landings listed in state 2 or 3 on the frame before, none shows neither: one alone kept its
//   state, main walk 2438 f1755, in state 3, and its velocity turned in y; two more of the 482 kept state 4, held,
//   which the test does not ask.
// - boomerang-gone (SDS_NO_BOOMERANG_GONE=1): a Link's or Young Link's boomerang (60, 61) gone on this frame. Its own
//   landing never removes it -- its dmg_dealt, clanked, hit_shield, shield_bounced, absorbed and reflected callbacks
//   all return false (their bodies in it/kinds/itlinkboomerang.c, named by it/it_3F2F.c's logic table) -- and every
//   other removal runs before the frame's hits: its lifetimer; a return its owner cannot catch (its state-3 Phys; a
//   caught one is handed to him, Item_8026AB54, and removed later by his SpecialS2's own procs, a held one by its
//   state-0 Anim); the blast zones; its owner's death. Save its owner's take_dmg_cb (ftLk_800EAF58), run after the hits
//   and cleared on every state change: set in his neutral and side specials (344-355), and by Young Link's side taunt
//   (342, 343) alone -- Link's 342 and 343 set nothing, so the range only keeps candidates. So the test keeps it where
//   its owner was in one of those on this frame or the one before, or took a hit or newly entered a damage or scaled
//   state on this one.
// - arrow-floor (SDS_NO_ARROW_FLOOR=1): a Link's or Young Link's arrow (64, 65) gone on this frame, flying the frame
//   before and in the hands it was first listed in (its owner its spawn's): every arrow is first listed in its maker's
//   bow, state 0, with no hitbox (it_802A83E0; fired only by itLinkArrow_802A850C, its owner its maker), so that owner
//   is a Link of its kind -- 209 of 209 over the 126 Link and Young Link doubles games, one changing hands and none
//   coming back (.cache/debug/pick-rank/review/arrow-owners.txt); a round trip, reflected and sent back to its maker,
//   would pass. On a victim whose frame's damage is below the least a whole hit of it can deal: its article's least
//   figure (+0xC, 5 on PlLk.dat article 3, 8 on PlCl.dat's; itlinkarrow.c's damage a lerp from it up) at the stale
//   floor (1 less the nine slot values). Not asked of a victim frozen on the frame before, where a tip's half may be
//   landing: a tip (ftColl_80077C60's phantom branch) deals 0.5 x (int) its damage, at least 1, under the floor, and
//   leaves the arrow flying, its half landing as the victim's freeze runs out under the arrow's own instance
//   (ftColl_8007BE3C, ftColl_80078998) -- read off the decomp by the review, not measured. Nor of a victim whose hits
//   the game scales or absorbs (ftColl_80077C60): one held, thrown, cargo-thrown or command-grabbed (x128, the
//   halving), Kirby's Yoshi capture among them; one in DamageIce (325, ftCommonData x714); one in an egg
//   (x182c_behavior: Yoshi's 277, inside the captures, and Kirby's 332, 0.5 at PlKb.dat ext_attr +0x3B4,
//   ftKb_SpecialNYs_8010AC78; read off the disc by .cache/debug/pick-rank/review/egg-multiplier.mjs, its weight check
//   passing); or one in a Kirby's Stone, whose HP takes a hit's damage in the percent's place (x221C_b4). DamageIceJump
//   (326) is scaled by nothing and is left out as a margin. Measured and rejected beside it, in a scratch copy and
//   never built: arrow-reach, passing over a vanished arrow whose 1.00 hitbox, swept one frame of its velocity, misses
//   the resolver's laser body. It mended the second set's walk 154 f5660 and refused the record's own arrow at the
//   second set's walk 168 f6652, where a Sheik's forward smash puts a hurtbox inside the arrow, whose swept end lies
//   10.9 short of her on her back side, 3.3 high -- a body model is not the hurtboxes (the clearance in
//   .cache/debug/pick-rank/agents/rank/reach168.txt; the 10.9, first written "ahead of her feet", measured by the
//   merge's review of 0efc696, .cache/debug/pick-review/figures-skeptic/arrow168.txt).
// Where they are asked: by the pick and by the broken path's sign of a hit, projectileOf(null), alike -- a dead item
// that was a broken hit's only sign leaves it "broken, no sign of a hit", nothing pushed or booked (the skeptic's
// question, decided) *-- unless it is a grounded phantom's half, which the gate reads off the frame before's lastHitBy
// since 11 Nov 2026 (groundedHalf, in landHits; the merge session's review of e05292c)*. The first three are not asked
// where the attacker is unfrozen in a pull (`inPull`, PULLING_MOVES
// on this frame or the one before, whatever pull-pick's switch): a pull makes no hitbox, so a dead item passed over
// there would leave the melee branch to book the pull's 21; the workflow's sentinel, main walk 4512 f10010, is a turnip
// flying in a pull and credited. boomerang-gone and arrow-floor are asked in a pull too.
const TURNIP_ITEM = 99;
const TURNIP_BOUNCED_STATE = 1;
const LINK_BOMB_ITEMS = new Set([58, 59]);
const LINK_BOMB_EXPLODING = 5;
const LINK_BOMB_TIMER_START = 80;
const LINK_BOMB_WINDOW = { 58: 5, 59: 8 };
const LINK_BOMB_IDLE_STATES = new Set([0, 1, 4, 6]);
const GUARD_SET_OFF = 181;
// A Yoshi's shield hit: ftYs_MS_GuardDamage, ftCo_MS_Count (341) + 3 (ftYoshi/forward.h at 2f8eab8).
const YOSHI_GUARD_DAMAGE = 344;
// The states resolveAttacker's shieldHitState reads as a shield's freeze, kept in step by hand: those a hit on a shield
// puts him in -- GuardSetOff (181), ShieldBreakFly (205, ftCo_80098B20) and a Yoshi's GuardDamage (344) -- and the
// guard states around them, GuardOn to GuardReflect (GUARD, below) and a Yoshi's GuardOn to his second GuardOn
// (341-345), none with a hitbox out (the I4 build's review). Read by stale-guard-not-landing, landHits.
const SHIELD_BREAK_FLY = 205;
const YOSHI_GUARD = [341, 345];
// Kirby's copy of Yoshi's egg: CaptureKirbyYoshi and KirbyYoshiEgg (ftCommon/forward.h at 2f8eab8), as resolveAttacker's
// KIRBY_YOSHI_CAPTURE has them, kept in step by hand.
const KIRBY_YOSHI_EGG = [331, 332];
const BOOMERANG_ITEMS = new Set([60, 61]);
const LINK_TAKE_DMG_STATES = [342, 355];
const ARROW_LEAST_DAMAGE = { 64: 5, 65: 8 };
const STALE_FLOOR = 1 - SLOT_VALUES.reduce((a, b) => a + b, 0);
// A Kirby's Stone states, as src/resolveAttacker.mjs's KIRBY_STONE_STATES has them.
const KIRBY_STONE_STATES = [393, 394, 395, 396, 397, 398];
const deadTurnip = () => process.env.SDS_NO_DEAD_TURNIP !== "1";
const spentLinkBomb = () => process.env.SDS_NO_SPENT_LINK_BOMB !== "1";
const unturnedTurnip = () => process.env.SDS_NO_UNTURNED_TURNIP !== "1";
const boomerangGone = () => process.env.SDS_NO_BOOMERANG_GONE !== "1";
const arrowFloor = () => process.env.SDS_NO_ARROW_FLOOR !== "1";
// And a Sheik's needle not flying on the frame before (on by default; SDS_NO_STILL_NEEDLE=1 turns it off). A needle
// carries a hitbox in state 0 alone: its state table plays description n in state n, PlSk.dat article 0's description
// 0 makes its four hitboxes of 3 and descriptions 1-4 none, and every entry to another state turns the live hitboxes
// off (OUTSTANDING.md 2d, "A needle carries a hitbox only while it flies", off it/kinds/itseakneedlethrown.c at 79b13a3
// and scripts/read-item-scripts.mjs) -- the reading the resolver's item rule (resolveViaItem), exact damage's suspects
// and the item tip's pass for the phantom rule's stand-aside (tipHitboxCouldBeOut) already make (NEEDLE_FLYING_STATE in
// src/resolveAttacker.mjs); the item tip rule as the chain asks it reads a needle by its speed alone (isStuckNeedle).
// So a needle dropped (1), stuck (2) or bounced (4) on the frame before is passed over, by the pick and by the broken
// path's sign of a hit, projectileOf(null), alike. One first listed on the hit's frame is kept, as exact damage's
// suspects and tipHitboxCouldBeOut keep it. Off the decomp's frame order (79b13a3; the review of 8 Nov 2026): Sheik's
// neutral special makes its needles in shootNeedles, in state 0, at s_link 9, where Fighter_procCollPos runs her
// accessory4_cb (ftSk/ftseakspecialn.c, fighter.c) -- after the frame's item map collision (5) and before its hit
// collisions (13 and 14), which a proc made that frame still runs (gobj.c). So one first listed in state 0 or 4 had its
// hitbox out at the collisions, 4 saying it hit, clanked or struck a shield there; state 2, which only the map collision
// enters, cannot be first listed; and one first listed in state 1 is a drop ftSk_SpecialN_80111FBC makes in that state,
// from Sheik's damage callback inside Fighter_procCollResolve after the hits, which never had a hitbox -- kept because
// it has proved harmless, not measured further: over walks 1800, 2098 and 2594, 10 of 68 needles were first listed in
// state 1, none within the pick's 25 units of a fighter hurt on its first frame
// (.cache/debug/needle-pick/review/mech-transitions.mjs and its three .txt files). The test is one-sided: a needle
// flying on the frame before whose map collision stuck it (0 to 2) or whose timer ran out ahead of this frame's
// collisions had no hitbox at them either, and is still taken (read off the decomp by the review; not built, not
// measured). ~~Nor does it read Kirby's copied needle, kind 152, which plays the
// same state table and does appear in the replays (.cache/debug/f8818-build/item-makers.txt), its PlKb.dat article not
// read off the disc.~~ *Superseded since 13 Nov 2026: it reads it (kirby-still-needle, below), whose article is in
// PlKbCpSk.dat, not PlKb.dat (ftKb_Init_803CA9D0, ft/kinds/ftKirby/ftkirbydata.c; the pairs' build review).*
// The pick had taken a needle lying stuck where its Sheik's own hit landed and pushed her neutral special for it: four
// KOs whose move the stale table's push named 18 (src/doublesKnockouts.mjs, killMoveOf; OUTSTANDING.md 7a, "A KO's move
// off the stale table's push"), traced on their frames (.cache/debug/needle-pick/trace.mjs, trace.txt; 8 Nov 2026) --
// walk 2098 f3682, a back throw's release, its needle in state 2 9.2 units from the victim on the frame before; walks
// 3334 f9070 and 4160 f7421, down smashes (state 64, move 12) traded with a back and a forward aerial, the needles in
// state 2 11.5 and 9.8 off; walk 601 f9395, a neutral aerial (state 65, move 13) traded with a back aerial, in state 2
// 24.6 off -- each still listed on the hit's frame. With the guard each books the record's move.
// Measured by the harness (arm sn1, main at 499d9bb with the guard, against arm brl3, 299b6ff, over every scored set:
// .cache/debug/needle-pick/run-arms.sh, diff-answers.txt, changed-tagged.txt): 708 answers changed over the five
// answer sets, 390 hits (the older replays' 318 each scored against the regenerated record and against lastHitBy),
// every one the same player, only its method moving -- 699 right to right, 696 of them to exact damage (from move
// timing 317, the item rule 231, the needle rule 126 and four others 22) and 3 from it, and 9 off the older harness's
// gate that lastHitBy cannot score, right by the record; nothing turned wrong or open, and each instance run's seven
// files came out byte-identical.
// Re-asked in separate processes (reask.mjs, reask-check.cjs), blinded as each harness blinds: 708 of 708 give brl3's
// rule with SDS_NO_STILL_NEEDLE=1 and sn1's without -- the guard alone moved them, the merge between the arms none.
// The table itself (scripts/probe-stale-misses.mjs, stalemiss-*.txt): Sheik's misses 61 -> 38 of the 9,662 of her
// hits it reads over walks 1700-2999, and 8 -> 3 of 3,582 in the second set, no other fighter's moving. The KO move
// (net3.mjs, net3-*.txt; every doubles game with a record and a Sheik or a Zelda, 3,068 -- nothing else makes kind 79):
// 4 wrong to right, one in each range holding the four above, nothing else changed.
const stillNeedle = () => process.env.SDS_NO_STILL_NEEDLE !== "1";
const SHEIK_NEEDLE_ITEM = 79;
const NEEDLE_FLYING_STATE = 0;
// kirby-still-needle (13 Nov 2026; OUTSTANDING.md 7a, "The pick's held items and a Kirby's still needle -- built";
// SDS_NO_KIRBY_STILL_NEEDLE=1 turns it off): a Kirby's copied needle, It_Kind_Kirby_SeakNeedleThrow (152), plays the
// Sheik's needle's own state table, it_803F6F50 with the Logic109 callbacks (it/it_3F2F.c entry 109, doldecomp
// 2f8eab8), so the pick's stillNeedle reads it as it reads the Sheik's. Its article, read off the disc by the pairs'
// build review (PlKbCpSk.dat, ftDataKirbyCopySeak +0xC, a scratch copy of scripts/read-item-scripts.mjs,
// .cache/debug/pairs-build/verify/review-table/kb-copy-seak.txt): description 0 four 3s, descriptions 1-4 none --
// byte for byte the Sheik's PlSk.dat article 0. Main walk 2700 f1783: a Kirby's back aerial traded with a Sheik's down
// smash, and the pick took his copied needle stuck in the stage, its pair already queued, so his 15 went unpushed and
// his back aerial at f2166 read 0.82 where the game's was 0.78 (I3).
const KIRBY_NEEDLE_ITEM = 152;
const kirbyStillNeedle = () => process.env.SDS_NO_KIRBY_STILL_NEEDLE !== "1";
// stored-needle (20 Nov 2026; OUTSTANDING.md 7a, "A Sheik's stored needles are no projectile -- built";
// SDS_NO_STORED_NEEDLE=1 turns it off): the pick passes over a Sheik's needles stored in her hand,
// It_Kind_Seak_NeedleHeld (80), and a Kirby's copy, It_Kind_Kirby_SeakNeedleHeld (153), listed on the frame before and
// on the hit's frame -- by the pick and by the broken path's sign of a hit, projectileOf(null), alike -- and
// itemHalfOf's search (melee-item-half's and phantom-item-half's) passes over them on any listing. They make no
// hitbox: PlSk.dat article 1, every state
// description without one (scripts/read-item-scripts.mjs on the v1.02 disc, .cache/debug/t10/disc-sheik-articles.txt),
// and both kinds play one state table, it_803F70A8, its one state's animation -1, no script (it/it_3F2F.c,
// it/kinds/itseakneedleheld.c at doldecomp/melee 2f8eab8; the build's review, wf_e5da8876-e3b). So a landing booked to
// them is another of hers. One gone on the hit's frame is kept, its booking standing for the needles thrown out of it:
// on every one of the 115 such frames that carry a record, the record names the booked needle's own instance or her
// slot (the review's check). Counted before it was built (.cache/debug/t10/census.mjs, c-main.json, c-second.json;
// every four-player game with a Sheik, a Zelda or a Kirby of both collections, 3,099): 469 bookings to a stored needle,
// 464 gone on the frame, 5 listed on both -- main walk 1889 f4463, a down throw's release of 3 (T10 of the making-time
// read's re-run checks: the pick took the needles beside her and pushed move 18 where the game pushed nothing, her
// queue one push long after), and four of the older replays' hits, three melee hits of 9.60 to 11.96 (walks 3070 f2308
// and f3851, 4046 f6061) and a Vanish's 12 first listed on the frame (3608 f3690), each pushed as move 18 where her own
// landed. None of a Kirby's. Netted: no outcome moved on any set, 7 answers moved between methods, right to right.
const STORED_NEEDLE_ITEMS = new Set([80, 153]);
const storedNeedle = () => process.env.SDS_NO_STORED_NEEDLE !== "1";
// A needle's bounce off its landing (it_2725_Logic109_DmgDealt, it/kinds/itseakneedlethrown.c at 79b13a3, one landing
// in three): its state from flying to 4, its lifetimer set back to 120. Read off main walk 2200's needles
// (.cache/debug/p3-precision/build/needle-states.mjs, 13 Nov 2026): 7 of their 12 turns from 0 to 4 had a fighter hurt
// afresh within 30, none of their 3 from 0 to 2, a needle stuck in the stage. Read by own-second-landing's
// sameKeyLanded.
const NEEDLE_BOUNCED_STATE = 4;
// A Link's or Young Link's bomb knocked out of the hand (on by default; SDS_NO_BOMB_DROP_PUSH=1 turns it off -- *since
// 8 Nov 2026 only with SDS_NO_BOMB_RELEASE=1 too: bomb-release, below, reads every release, a knock among them, first*). The
// table books every pulled item as thrown (`thrown` below, PULLING_MOVES), whose hits carry the throw's move id, 1, and
// push nothing. A bomb its holder is hit out of is not thrown: ftCo_8008DCE0 (ft/kinds/ftCommon/ftCo_Damage.c,
// doldecomp/melee master 598987c), the launch, first calls Fighter_8006CDA4 (ft/fighter.c), which drops a held item by
// chance through Item_8026ABD8 (it/item.c) -- its dropped callback, entering the bomb's state 3 and making its contact
// hitbox, then it_80274198 -> it_80273F34 -> it_8027B070 (it/it_2725.c, it/it_279C.c), which copies the holder's attack
// id and instance (x2068, x206C) into the bomb's xD88 and xD8C -- and only then calls Fighter_ChangeMotionState into
// the damage state, which is where ft_800890D0 (ft/ft_0881.c) gives the holder a new attack id. So the bomb carries the
// move its holder was in when hit, and plStale_UpdateStaleMovesFromItem (pl/plstale.c) pushes that move and instance
// when it lands on anybody but its owner (any move but 1, deduped on the pair); and its explosion's hitbox, made after
// (it_8029F69C -> state 5, it/kinds/itlinkbomb.c), is staled by that move as the queue stands then (it_80272460 ->
// ft_80089228). Read as the holder's move and attack instance on the frame before, as the simulator has them, for a bomb
// held then and dropped (state 3) on a frame its holder took damage; the bomb's spawn record keeps them as `drop`, and
// resolveAttacker's exact damage reads the explosion by them (bombDroppedFactors). 20220602T165205 f3547, scored against
// lastHitBy: a Link pulled a bomb at f3461 and held it into an aerial up special (357, move 20); a Jigglypuff's down
// special took him for 13 at f3545 and the bomb dropped; on f3546 its contact took her for 1.00 and it went off, and on
// f3547 the explosion took them both for 3.40 = 4 x 0.85, which no move in the table's queue gives -- [13, 13, 20, 19, 13,
// 17, 17, 10, 14], the 20 an earlier up special's (f1749) -- and with the contact's landing pushed as (20, that up
// special's instance) the queue is [20, 13, 13, 20, ...] and 20's factor 1 - 0.09 - 0.06 = 0.85. The hypothesis is the
// verifier's of the residue investigation of 30 Oct 2026, group B; checked here against the decomp as above, and against
// the replays (.cache/debug/build-B-bombdrop.mjs, every bomb dropped from the hand on a frame its holder was hurt, over
// every Link and Young Link game of both scored sets: 58 drops, 39 of them in move 1, 15 in the pull, 21, its own move
// still -- a bomb never thrown keeps the pull's id it was made with (it_8027B0C4) -- 2 in the up special and 2 in the
// neutral special, 18): the explosions that landed on another fighter after a drop in a move other than 1 come out at
// that move's factor, the contact's landing pushed, and not at 1, and with this exact damage fits each of them, where it
// fitted none before -- 20230112T032810 f6726 and f6729, 1.82 = 2 x 0.91 after a drop in the pull, and 20230311T234646
// f372, 3.64 = 4 x 0.91; and in the second set, the record naming the Young Link each time, 20261014T161232 f3688-f3694
// (1.82, the neutral special), 20261014T163635 f11049-f11055 (1.82, the pull), 20261014T162126 f13400 and f13403 (1.84
// = 2 x 0.92, the pull a push older) and 20261014T160911 f4349-f4355 (1.58, the neutral special). Of the 19 drops in a
// move, every explosion seen landing on another fighter is one of those or the bare figure where the reading gives it
// too: 20220602T164520 f10's 4.00, the pull not yet in its Link's queue. scripts/probe-stale-misses.mjs over every
// recorded Link and Young Link game, 9 of the main collection (1700-2999) and 34 of the second set, one game a run, off
// and on (.cache/debug/build-B-stalemiss.sh, summed by build-B-stalemiss-sum.mjs): the table's factor gives the damage on
// 3,238 of the 3,275 hits it reads, against 3,219 without, its misses too stale 36 to 17, too fresh 14 to 14, every
// mended one a Young Link's in 20261014T161232 or 20261014T162126, and no miss it did not make before. Walked in scratch
// as built, not by the harness (resolveAttacker's bombDroppedFactors has that walk). The record ends the frame the bomb
// is next listed in a hand (`until`): taken up again and thrown, it carries the throw's id, 1, which pushes nothing
// (it_80273F34 -> it_8027B070, as above), and a pickup by anyone else makes the picker its owner, which the push's
// owner test already refuses. The review of 30 Oct 2026 found the record outlived a pickup by its holder; of the 58
// drops, none was held again by its holder and one was taken by another fighter (20261014T160543 sp1, a Young Link's
// bomb dropped on f93 and picked up by another on f152), read off the
// frame cache by that review (.cache/debug/rev2-B-droplater.mjs), so ending it moves nothing in either set (the walk
// re-run, .cache/debug/rev3-B-walk, and the stale probe, rev3-B-stalemiss-bomb-drop-push, as before). A bomb
// dropped a second time after its holder took it up again is not read (the record is made once).
// Measured by the harness, with build 2's thirty-two other readings on (.cache/full-b2 against .cache/full-b1d, the
// second set's and the older replays' runs beside them, every changed answer re-run under each switch alone,
// .cache/debug/attr-b2/join.txt): alone, 1 open hit answered (20220602T165205 f3547) and 23 right answers moved to
// another rule, the same player each (20 in the second set and 3 over the older replays); nothing turned wrong or open.
const bombDropPush = () => process.env.SDS_NO_BOMB_DROP_PUSH !== "1";
const DROPPABLE_BOMB_TYPES = new Set([58, 59]);
const BOMB_HELD_STATE = 0;
const BOMB_DROPPED_STATE = 3;
// Every release of a Link's or Young Link's bomb from the hand, not only a knock's (bomb-release, on by default;
// SDS_NO_BOMB_RELEASE=1 turns it off, and the drop record above reads alone again -- with it on, a knock is a release
// too, read first, so SDS_NO_BOMB_DROP_PUSH=1 alone no longer turns the knock's reading off). The copy bombDropPush
// reads is not a knock's own: it_80273F34 (it/it_2725.c, doldecomp/melee master 2f8eab8) clears the held flag and, for
// a fighter owner, calls it_8027B070 (it/it_279C.c), which copies the holder's x2068 and x206C into the bomb's xD88 and
// xD8C, on every release from the hand -- a throw, a drop, a Z-drop, and the bomb's own explosion while held:
// it_8029F69C (it/kinds/itlinkbomb.c), the explosion, calls it_8027429C (it/it_2725.c), and so it_80273F34, first where
// the bomb is held (xDC8_word.flags.x13), its held Anim exploding it where its life timer runs out. So the explosion is
// staled by the move its holder was in when it last left the hand (it_80272460 -> ft_80089228, it/itcoll.c), and a
// landing on anybody but its owner pushes that move (plStale_UpdateStaleMovesFromItem; move 1 pushes nothing): an item
// throw is move 1 (states 94-119, ftCo_MS_LightThrowF to HeavyThrowLw4, src/data/move-ids.json), so a thrown bomb carries
// 1, not the pull's 21 the spawn record gives it.
// Read as each frame a bomb is listed out of the hand, held the frame before by the same owner: the holder's move and
// attack instance as the simulator has them, kept in the spawn record's `releases`, the latest at or before a frame the
// one that stands, until the bomb is next listed in a hand (`until`: a held bomb has no hitbox, so a landing the pick
// books to one pushes nothing). The move is the one on the release frame itself, and the frame before's where the holder
// took damage on it. The copy reads x2068 as it stands when the release runs. A frame's procs run by priority, set in
// Fighter_Create (ft/fighter.c) and the item's create (it/item.c), and inside one priority by p_link, fighters' 8 ahead of
// items' 9 (HSD_GObjProc_QueueProc, baselib/gobjproc.c; the fighter GObj_Create(HSD_GOBJ_CLASS_FIGHTER, 8, 0), the item
// GObj_Create(HSD_GOBJ_CLASS_ITEM, 9, 0)): the fighters' Anim at 1 (Fighter_procAnim), where a state's end changes it --
// Link's aerial pull, 359, into a fall; then the items' Anim at 1 (Item_80269528), where a held bomb's timer explodes it;
// the fighters' Input at 3 (Fighter_procInput), where a Z-drop lets it go (ftCo_Fall_IASA -> ftCo_80095328 ->
// Item_8026ABD8, ft/kinds/ftCommon/ftCo_Fall.c and ftCo_ItemThrow.c); their physics at 4 and landings at 6
// (Fighter_procUpdate, Fighter_procMap); an item throw's let-go at 9 (ftCo_80095EFC, the throw's accessory4_cb, run by
// Fighter_procCollPos), in a throw state, move 1, from frames before; and the collisions at 12 to 14, where a knock drops
// it before the damage state is entered. The replay shows the state after all of them. So for a drop, a Z-drop or a
// throw the release frame's state is the one the copy read unless a hit changed it, and then the frame before's stands
// in for it (a fighter's own update changing his state before he is hit on that frame is not read *-- but for a
// turnip knocked loose as a Peach's pull runs out, read since 13 Nov 2026 (pullEnded, the release block); an aerial
// ending at its last counter, or a landing, on the knock's frame is not, and the I6 census met none*). For a bomb gone
// off
// in the hand the copy runs after the holder's own Anim and before his Input, physics and landing: a state change of his
// own on that frame by an interrupt or a landing comes after the copy and is read wrongly here, the frame's own state
// standing for the one before it (the review of 8 Nov 2026) -- none in either collection, where the release frame's move
// and the frame before's are the same on every one of the 96 unhurt releases into an explosion and differ on only 33 of the
// 1,933 releases over every Link and Young Link doubles game of both (.cache/debug/bomb-release/release-frame.mjs): 31
// knocks, where the frame before's is the decomp's, and two aerial pulls (state 359, move 21) ending into a fall (29,
// move 1) as the bomb drops, unhurt, a Z-drop on the fall's first frame. On one of those the game itself says the
// frame's own: 20230311T233520 (walk 1636) f6181, a Link's bomb dropped so, landed on another fighter at f6200 and f6201
// -- read at the frame before, it pushes 21 into his queue, [19, 10, 14, 6, 20, 17, 21, 13], and his neutral aerial's
// late 7 (move 13, state 65, its frames 6-38 off the disc) at f9090 and f9092 then reads 0.98, where the 6.79 both hits
// took is 7 x 0.97, the queue with no 21 (.cache/debug/bomb-release/moved.mjs, trace-1636.mjs; a first build read the
// frame before throughout, and moved those two right answers from exact damage to move timing). Not read for an Ice
// Climbers holder, where which climber held it is not read. Read off the replays first, before the build
// (.cache/debug/stale5/release-fits.mjs, every self hit of the three sets whose bomb is the victim's own): the release's
// move, at the queue before the explosion's first frame and the frame after, gives the hit's damage on 281 of 281, where
// the spawn's reading misses six -- 20220602T165205 f3547 (the drop record's), 20220602T175558 f2804 (4.00, a bomb
// Z-dropped in a jump, move 1, where the pull's 21 stood in the queue), 20220602T194958 f11330 (3.96 = 4 x 0.99, gone
// off in the hand the frame after an up special began, its 20 the oldest slot, its holder hurt by it on the frame) and
// 20261014T163635 f6181, f6184 and f6187 (1.82 = 2 x 0.91, gone off in the hand in an aerial up special); and every
// release over those games (.cache/debug/stale5/release-census.mjs, by the holder's move on the last frame held, the
// frame before throughout): 1,909 in move 1, 17 in the pull (15 of them knocks into state 3, the drop record's, and the
// two falls above), 5 in the up special (2 knocks, 3 gone off in the hand) and 2 in the neutral special (both knocks).
// Reviewed (8 Nov 2026, three reviewers and a skeptic a finding, .cache/debug/bomb-release/review.txt): a Young Link's
// passes each staled as made, and `until`, built from it (resolveAttacker's bombDroppedFactors has the first). Measured
// (arm brl3 against obf and, for the second set, f4; scripts/diff-answers.mjs over every pair, the -offgate pair too): 7
// answers changed -- the five self hits open to right, and 20220602T193621 f1518 by both the sidecars and the older
// replays' harness, right by the contested signature to right by exact damage, the same player (a thrown bomb's 4.00 at
// move 1, where the pull's 21 the table booked at f669 stood in his queue) -- and not one other of the 668,310, 208,513,
// 53,157, 652,708 and 19,639 answers; six of each instance run's seven files byte-identical, instance-more.json less the
// five open. Made the default (OUTSTANDING.md 2e, "A bomb staled by the move it last left the hand in -- shipped").
const bombRelease = () => process.env.SDS_NO_BOMB_RELEASE !== "1";
/** The release of a bomb's that stands on a frame: the latest at or before it, or null (its spawn record, spawnOf's). */
export function releaseOn(spawn, frame) {
  let latest = null;
  for (const r of spawn?.releases ?? []) if (r.frame <= frame && (!latest || r.frame >= latest.frame)) latest = r;
  return latest;
}
// And a Bob-omb's (own-bobomb, on by default; SDS_NO_OWN_BOBOMB=1 turns it off): common item 6, a Peach's pull now and
// then, released from the hand by the same it_80273F34 -> it_8027B070 copy and staled by the same it_80272460 ->
// ft_80089228, which reads any fighter-owned item's xD88 (it/itcoll.c, doldecomp/melee master 2f8eab8). Its hand is two
// states, 7 and 8, unarmed and armed (itBombhei_Logic6_PickedUp, it/kinds/itbombhei.c at 2f8eab8: ItemStateTable
// it_803F54D8, ~~both playing a description with no script, ItCo.usd article 6 descriptions 1 and 4~~ *no hitbox
// reaching the hand from any of its scripts -- every ItCo.usd article 6 script ends right after its frame 0
// (description 3 after its frame 3), Command_00 nulling the pointer as its state is loaded, the merge session's review
// of the pairs, I3-R4*; scripts/read-item-scripts.mjs). Read over both collections (.cache/debug/bobomb/census.mjs,
// every Peach game, 856): four Bob-ombs, every one let go by a throw -- three into state 9, one straight into its
// explosion, 11 -- so move 1 each, and nothing this reading books pushes.
const BOBOMB_ITEM = 6;
const BOBOMB_HELD_STATES = [7, 8];
const ownBobomb = () => process.env.SDS_NO_OWN_BOBOMB !== "1";
// held-item (13 Nov 2026; OUTSTANDING.md 7a, "The pick's held items and a Kirby's still needle -- built";
// SDS_NO_HELD_ITEM=1 turns it off): the pick passes over an item listed in its kind's hand state on the frame before
// and on the frame -- a turnip's 0 and 4 (itPeachTurnip_Logic56_PickedUp, it/kinds/itpeachturnip.c), a Mr. Saturn's 4
// (itDosei_Logic7_PickedUp, it/kinds/itdosei.c), a Bob-omb's 7 and 8 (above), the states only picking it up enters --
// which makes no hitbox: Item_80268E5C clears an item's hitboxes on a state change without ITEM_HIT_PRESERVE, which
// PickedUp does not pass (it/item.c), and the hand states play descriptions with no script (a turnip's state 0 PlPe.dat
// article 1's description 1, its state 4 none at all (-1), a Mr. Saturn's ItCo.usd article 7's description 3, ~~a
// Bob-omb's 6's 1 and 4~~; scripts/read-item-scripts.mjs) *-- and a Bob-omb's hitbox reaching the hand from none of its
// scripts, its state 8 not playing description 4's: every ItCo.usd article 6 script ends right after its frame 0
// (description 3 after its frame 3), Command_00 nulling the script pointer x8, which the state change that loads it
// runs at once, so the pointer is already NULL at pickup (the merge session's review of the pairs, I3-R4)* -- doldecomp
// 2f8eab8, read by the I3 reader and skeptic and the pairs' build review. Both listings, because a turnip in the hand
// on the frame before can land on the frame: 47 turnips *in the main set (census-main.txt; 50 over both sets, the
// second set's 3 beside them: the merge session's review of the pairs, I3-R2)* held on the frame before were out of the
// hand on a frame their owner was credited with a hit, 46 of them already bounced (state 1), the landing inferred (the
// I3 census, .cache/debug/residue-pairs/I3/census-*.txt). A held item stays listed where it was picked up (measured on
// main walks 2054 and 2207, and older 5030), so its distance says nothing. Main walk 2054 f10343: a Peach's float
// neutral aerial traded with a Sheik's back aerial, and the pick took the Mr. Saturn in her hand, a thrown item,
// pushing nothing, so her 13 went unpushed and her neutral aerial at f10762 read 0.99 where the game's was 0.92 (I3).
// Not asked in a pull, as the dead turnip and the spent bomb are not; asked, like every dead item, by the broken path's
// sign of a hit too (projectileOf(null)). The record never names a held item's own instance over the I3 census's Peach
// and Kirby games. A held Beam Sword or other common item is not read; a Sheik's needles in the hand (80, a Kirby's
// copy 153) make no hitbox either, and are not a gap here: where one vanishes beside a hit the record names its
// instance, which the thrown needles share (the review's census,
// .cache/debug/pairs-build/verify/review-table/needle-held-census.txt).
const MR_SATURN_ITEM = 7;
const HELD_ITEM_STATES = { [TURNIP_ITEM]: [0, 4], [MR_SATURN_ITEM]: [4], [BOBOMB_ITEM]: BOBOMB_HELD_STATES };
const heldItem = () => process.env.SDS_NO_HELD_ITEM !== "1";
// turnip-release (13 Nov 2026; OUTSTANDING.md 7a, "A turnip knocked from the hand carries the holder's move -- built";
// SDS_NO_TURNIP_RELEASE=1 turns it off): a turnip released from the hand takes its holder's attack id and instance as
// the bombs do (it_80273F34 -> it_8027B070 on a throw, a drop and a knock alike; a knock through Fighter_8006CDA4 ->
// Item_8026ABD8 -> it_80274198 before the damage state is entered; doldecomp 2f8eab8, the I6 reader and skeptic), so
// its hand states, 0 and 4, are read as a release's: a throw carries 1, which pushes nothing, and a drop or a knock the
// move it left the hand in. Main walk 2244 f144: a Peach knocked out of her float forward aerial dropped her turnip,
// its replay instance turning to the aerial's, and it landed at f145 -- the game pushed her 14, the table booked a
// thrown turnip, and her forward aerials at f601 and f796 read 0.92 and 0.86 where the game's were 0.85 and 0.81 (I6).
const turnipRelease = () => process.env.SDS_NO_TURNIP_RELEASE !== "1";
// Whether an item's releases are read: a bomb's or a Bob-omb's under bomb-release, a turnip's under turnip-release
// alone. Until 13 Nov 2026 the release block and its readers stood under bombRelease() for a turnip too, so
// SDS_NO_BOMB_RELEASE=1 turned turnip-release off with it (the merge session's review of the pairs, I6-R1); decoupled
// since, every release read as before with both switches unset.
const releaseRead = (typeId) => bombRelease() || (typeId === TURNIP_ITEM && turnipRelease());
// Peach's pull (her SpecialLw and SpecialAirLw, ftPeach/forward.h at 2f8eab8), whose Anim ends it into Wait or Fall
// (ftPe_SpecialLw_Anim, ftPe_SpecialAirLw_Anim): a turnip knocked loose on the frame her pull ran out takes the state
// it ended into, move 1 (pullEnded in the release block, below).
const PEACH_PULL_STATES = [352, 353];
/** The states an item's release reading takes for its hand, or null for an item it does not read. */
function releaseHand(typeId) {
  if (DROPPABLE_BOMB_TYPES.has(typeId)) return [BOMB_HELD_STATE];
  if (typeId === TURNIP_ITEM && turnipRelease()) return HELD_ITEM_STATES[TURNIP_ITEM];
  return typeId === BOBOMB_ITEM && ownBobomb() ? BOBOMB_HELD_STATES : null;
}
// A projectile that hits on the frame it's fired never shows in the replay's
// item list, and a laser freezes nobody. What shows is its shooter, mid-move,
// facing the player it hit: the moves that fire one, by character.
export const FIRING_MOVES = {
  Fox: [18, 53, 54, 55, 56],
  Falco: [18, 53, 54, 55, 56],
  Sheik: [18],
  Mario: [18],
  Luigi: [18],
  "Dr. Mario": [18],
  Pikachu: [18],
  Samus: [19, 21],
};
export const FIRING_RADIUS = 60;
// Under FIRING_OVERLAP apart, shooter and victim stand close enough that which is in front, measured between their
// positions, does not say where the shot was: resolveAttacker's exact damage leaves its facing test out there (its
// comment has the measurement, 10 Oct 2026), and since 12 Nov 2026 firing() below lets a Fox's Blaster shot through
// behind him inside it (foxShotBehind). Kept here, beside FIRING_RADIUS, so that the two read one figure.
export const FIRING_OVERLAP = 8;
// fox-shot-sweep (SDS_NO_FOX_SHOT_SWEEP=1 turns it off): firing()'s Fox Blaster shot behind its shooter, foxShotBehind
// in landHits.
const foxShotSweep = () => process.env.SDS_NO_FOX_SHOT_SWEEP !== "1";
// A Blaster fires only on its Loop's shot frame (blaster-loop-frames; on by default, SDS_NO_BLASTER_LOOP_FRAMES=1 turns it
// off), where
// FIRING_MOVES lets in a Fox or Falco in any Blaster state, Start and End among them. A shot is made on cmd_vars[2] --
// by ftFx_SpecialNLoop_Anim, by ftFx_SpecialAirNLoop_Anim, and by the Loop's accessory callback,
// ftFx_SpecialN_CreateBlasterShot, installed as accessory4_cb as the Start's animation runs out and as the Loop is
// entered and run by Fighter_procCollPos, each testing it (ft/kinds/ftFox/ftfoxspecialn.c and ft/fighter.c at doldecomp
// 598987c; the three named at the review of 31 Oct 2026) -- and only the Loop scripts set it: PlFx.dat's and PlFc.dat's
// subactions 296 and 299, the ground and air SpecialNLoop, at frame 5 for a Fox and 16 on the ground and 8 in the air for
// a Falco, once a loop; their 295, 297, 298 and 300 never do (read off the disc by the residue investigation of 31 Oct
// 2026 with scripts/dump-subaction.mjs, command 19 decoded as set_cmd_var per lb/types.h -- its scratch copy,
// .cache/debug/inv4-sleeping-puff-frames/dump-subaction-cmdvar.mjs -- and re-read with it by the review). Measured by
// that investigation over every Fox or Falco doubles game of both collections, read raw off each .slp
// (blaster-frame-candidates.mjs there, cand-main.txt and cand-second.txt): every laser first listed with its owner in a
// Blaster state then or the frame before was first listed on a frame his post shows his Loop at the shot frame, or the
// frame before's one short of it, the shooter landed, hit, grabbed or KO'd on the frame (his state on it 42, 75-91, 223
// or 226, 0 or 2, and on six frames Wait, 14) -- 24,284 a Fox's and 31,079 a Falco's in the main collection, 1,468 and
// 2,845 in the second set, none on any other frame (a throw's shots, made in no Blaster state, aside). Keyed by the Loop
// states, 342 on the ground and 345 in the air; the counter the post's, rounded. And neither reading lets him in where a
// laser of his, his Blaster's kind (BLASTER_SHOT_ITEM: a Fox's 54, a Falco's 55), is first listed on the frame
// (blasterShotListedOn): the Loop makes one shot a frame at most, and one listed as the frame ends flew on and did not
// land on it -- as blasterPairOn, below, reads it of a Fox (added at the review of 31 Oct 2026; f4030's shot was never
// listed). Re-asked in scratch, not by the harness, over every answer row of every answers folder of both collections
// on whose frame a Fox or Falco other than the victim shows his shot frame with his laser listed, at any distance (829
// rows; .cache/debug/rev4-W-listed-scan.mjs and rev4-W-listed-reask.sh, the trees before and after the guard): with
// blaster-loop-frames' reading alone, and with the batch's four readings on, it moves three from the item rule to
// exact damage, the same player each, where the shooter whose laser flew on had been a second fit -- 20221123T150308
// f19 and 20261008T123637 f10, right before and after, and 20220510T163036 f22, broken -- and nothing else; the stale
// table's bookings and the stale probes below give what they gave without it. Not netted by the harness as built (arm
// b4 has since, below).
// Read by the stale table's firing test (landHits) and by resolveAttacker's exact damage, both turned off by the one
// switch, SDS_NO_BLASTER_LOOP_FRAMES=1. As built, in scratch (31 Oct 2026, .cache/debug/build4-W; not by the harness):
// re-asked in order over the batch's target games (.cache/debug/build4-W-run.sh, 2,076 rows), alone it answers
// 20220601T160708 f4030, open as shipped, P1 by exact damage, and moves no other row; the stale table's bookings over
// the second set's 226 Fox or Falco doubles games and every fifth of the main collection's 4,392 (stale-trace.mjs,
// 188,481 bookings), with the two-shot readings below on beside it, differ only where those readings book
// (20221220T162312 f1545, f1555, f1565) -- the firing test changes no booking there.
// Measured with the other fifteen of build 4 over every scored set (arm b4, 1 Nov 2026: .cache/full-b4,
// .cache/full-new-b4 and .cache/precision-*-b4.txt against b3d and b3h, every changed answer re-asked under each switch
// alone, .cache/debug/attr-b4/join.txt): alone, 30 right answers and 4 broken ones moved, the same player each -- the
// three the listed-laser guard moves among them -- and 20220601T160708 f4030, open, answered, P1 by exact damage;
// nothing turned wrong or open; made the default.
export const BLASTER_SHOT_FRAMES = { Fox: { 342: 5, 345: 5 }, Falco: { 342: 16, 345: 8 } };
const blasterLoopFrames = () => process.env.SDS_NO_BLASTER_LOOP_FRAMES !== "1";
/** Whether a Blaster shooter's post shows the frame its shot is made: its Loop at its shot frame on the frame's own post (onFrame), one short of it on the frame before's. */
export function blasterFiresOn(name, post, onFrame) {
  const at = BLASTER_SHOT_FRAMES[name]?.[post?.actionStateId];
  return at != null && Math.round(post.actionStateCounter ?? -1) === (onFrame ? at : at - 1);
}
const BLASTER_SHOT_ITEM = { Fox: 54, Falco: 55 };
/** Whether a laser of this Fox's or Falco's own, his Blaster's kind, is first listed on frame j: his shot of the frame, flying on. */
export function blasterShotListedOn(frames, j, owner, name) {
  const kind = BLASTER_SHOT_ITEM[name];
  if (kind == null) return false;
  const before = new Set((frames[j - 1]?.items ?? []).map((it) => it?.spawnId));
  return (frames[j]?.items ?? []).some((it) => it?.typeId === kind && it.owner === owner && !before.has(it.spawnId));
}
// Two Fox Blaster shots landing on one victim on one frame, two owners' on every frame it was read on (blasterPairOn, in
// the simulator; on by default: two-shots-push pushes both here and two-shots-credit has resolveAttacker credit the
// frame by it, SDS_NO_TWO_SHOTS_PUSH=1 and SDS_NO_TWO_SHOTS_CREDIT=1 turning each off).
// A Fox laser has no knockback -- PlFx.dat article 0's hitboxes have growth, weight-set and base 0, read off the disc
// with scripts/read-item-scripts.mjs -- so neither shot freezes anybody, and exact damage, fitting one shot at a time,
// leaves the frame open; and on a grounded victim lastHitBy reads 6, as on every no-knockback damage frame:
// Fighter_procCollResolve runs ftCommon_800804FC after the credit is written, and it sets a grounded fighter's x18c4 to
// 6 (ft/fighter.c, ft/ftcommon.c at doldecomp 598987c; measured by the residue investigation's verifier, read raw off
// the second set's 173 Fox doubles games and 359 of the main collection's 3,583, every tenth, on 438 of 438 grounded
// landings of one quiet laser reading 6 and 2,772 of 2,772 airborne ones naming its owner: lhb-check.mjs in
// .cache/debug/inv4-sleeping-puff-verify). Read off the frames as the residue investigation of 31 Oct 2026 found it
// (group sleeping-puff, its frames angle, .cache/debug/inv4-sleeping-puff-frames: walk.mjs, w-162312.txt and
// w-153222.txt), and float32-exact against each Fox's own run of 3 x a whole-percent step: 20221220T162312 f1555's 5.22
// is one Fox's listed laser, 2.73, gone beside a resting Jigglypuff, and another Fox's shot, 2.49, made 7.0 units from
// her at his Loop's shot frame and landing on that frame, never listed; f1565's 4.77 is 2.49 + 2.28; 20221123T153222
// f8019 and f8029 the same two sums, the point-blank Fox 21.4 units off. A shot is a listed Fox laser gone on the frame
// within TWO_SHOT_LASER_RADIUS of the victim the frame before (exact damage's EXACT_VANISHED_ITEM_RADIUS), its owner's
// since it was made, its timer not run out, of the Blaster's move by its spawn record, at 3 at its owner's factor when it
// was made, or from its sixteenth frame at 2, at the factor on its sixteenth frame, as exact damage reads a late laser
// (resolveAttacker's FOX_LASER_LATE_AGE); or a shot made and landed on the frame: a Fox -- the settings' character -- at
// his Loop's shot frame on the frame's own post (BLASTER_SHOT_FRAMES; not the frame before's one short of it, which the
// investigation's prototype did not read), facing the victim within FIRING_RADIUS, no new laser of his listed on the
// frame, at 3 and his factor before the frame. And no Fox laser first listed on the frame but by a Fox at his own Loop's
// shot frame, then or one short of it the frame before (blasterFiresOn): a shot reflected inside the frame it is made is
// listed under its reflector from its first frame (resolveAttacker's reflectedAtBirth reads that case where the reflector
// is of another character), so a new one under anybody else may be the unseen shot, gone elsewhere -- and a throw's shot
// listed on the frame refuses the unseen ones too, stricter than it need be (added at the review of 31 Oct 2026). Read
// where the victim, a player, froze for nothing afresh -- nor for a hit the countdown hides (hiddenFreeze, below) -- is
// not held or thrown, and took more than 0.001; where two or more shots are found, none alone the damage within exact
// damage's 0.011, and exactly one pair of them sums to it (the prototype took the last of several pairs that credited
// one owner; no frame had two). The credit is the older shot's owner, a
// decomp inference no replay here can check: ftColl_8007925C walks the item list in its order, a new item appended
// after every item of its priority (Item_8026862C's GObj_Create(ITEM, 9, 0), 9 HSD_GOBJ_PLINK_ITEM by it/forward.h;
// gobj_first_lower_prio in sysdolphin/baselib/gobjplink.c), ftColl_80077C60 logs each item hit in that walk's order,
// and ftColl_8007A06C, its best knockback starting at -1.0, takes a later entry only on a strictly larger knockback,
// so of two shots of 0 it keeps the first logged (ft/ftcoll.c, it/item.c at 598987c; read by the investigation and
// checked link by link by its verifier). The five frames of this shape in either collection are all on a grounded
// victim, whose lastHitBy the frame clears, none on a recorded replay, and the 279 recorded two-Fox games hold none.
// The pair is any two of the shots found: a listed laser and a shot never listed, as on all five frames, or two listed
// lasers of two owners, or two of one Fox's, read by the same inference (neither of the last two found). A listed laser
// is made on its first listed frame, a shot never listed on the frame it lands; two made on one frame are not told
// apart, and that pair is not read; a pair of one Fox's shots is his. Both shots push, each its own owner's:
// ftColl_80078998 runs plStale_UpdateStaleMovesFromItem beside each item hit it logs (ft/ftcoll.c at 598987c) -- the
// listed laser under its spawn record's move and instance, its landing booked as the projectile pick's are
// (itemLandings), the shot never listed under its Fox's state on the frame, as the unseen-projectile push below is.
// As built, in scratch (31 Oct 2026, .cache/debug/build4-W; not by the harness), re-asked in order over the batch's
// target games (.cache/debug/build4-W-run.sh): the two readings and blaster-loop-frames together credit 20221220T162312
// f1555 and f1565 to P2 and 20221123T153222 f8019 and f8029 to P1, all four open as shipped; give f8079, open, and
// f8039, f8049, f8059 and f8069, P1 by projectile proximity as shipped, to P3 by exact damage, as the figure chain has
// them; and with 20220601T160708 f4030 (blaster-loop-frames) answer every target. Every other row that moves keeps its
// player: 20221220T162312 f1545 to the credit, P2 as before, f1575 and 20221123T153222 f8040, f8050, f8060 and f8070 to
// exact damage, all off the gate with no truth, and six labelled hits on it to exact damage, right before and after
// (20221220T162312 f1975, f1980, f2107, f3376, f3827; 20221123T153222 f8252). The push alone gives f8039-f8079 to P3 and
// the same moves of the same players; the credit alone answers f8019 alone of the four (and takes f1545, and moves
// f8040-f8070 to exact damage, the same player): without the push the point-blank shot goes unbooked, and its Fox's
// factor is a step fresh on the next such frame -- the point-blank Fox's 0.91 before 20221220T162312 f1555 where the pair
// needs 0.83, 0.83 before 20221123T153222 f8029 where it needs 0.76 (shots-on.mjs and .txt). The verifier's census re-run on
// this port (two-shot-fires.mjs, its own simulator and the resolver both) has the reading fire on the same five frames
// and on none of the other 257, the resolver crediting those five by it; its withdrawal checks re-run
// (build4-W-withdraw.sh) move none of the 335 rows exact damage answers beside a Blaster that the shot frame could take
// away, nor any of the 756 of its quarter sample beside a laser of the shooter's own; the table's bookings over the
// second set's 226 Fox or Falco doubles games and every fifth of the main collection's (stale-trace.mjs) change on
// 20221220T162312 f1545, f1555 and f1565 alone; and scripts/probe-laser-stale.mjs over the recorded Fox or Falco doubles
// games of both collections (laser-stale.mjs) gives what it gives without them, 7,211 of 7,299 laser hits and 1,727 of
// 1,745 at the table's factor, every miss it lists the same.
// The review of 31 Oct 2026 added the stray laser's and the hidden freeze's guards, above. Its scan of every hurt player
// victim-frame of every Fox doubles game of both collections, 3,583 and 173 games and 629,271 victim-frames, with
// two-shots-push and blaster-loop-frames on (.cache/debug/rev4-W-pairscan.mjs and .sh, in scratch), has the reading fire
// on the same five frames with the guards as without, each a listed laser and an unseen shot on a victim at hitlag 0
// both frames, no new Fox laser listed; and every row of the batch's target games, the withdrawal checks, the table's
// bookings (stale-trace.mjs) and the two stale probes come out as they did before the guards, but for the listed-laser
// guard's own move of 20221123T150308 f19 (BLASTER_SHOT_FRAMES).
// Measured with the other fifteen of build 4 over every scored set (arm b4, 1 Nov 2026: .cache/full-b4,
// .cache/full-new-b4 and .cache/precision-*-b4.txt against b3d and b3h, every changed answer re-asked under each switch
// alone and the two together, .cache/debug/attr-b4/join.txt): the push alone, 6 right answers and 9 broken ones moved
// -- 20221123T153222 f8039, f8049, f8059 and f8069 from P1 by projectile proximity to P3 by exact damage, its targets,
// every other the same player -- and f8079, open, answered, P3; with the credit, the five open targets answered
// (f1555, f1565, f8019, f8029 and f8079), 6 right answers and 10 broken ones moved, the four above the only ones to
// change player; nothing turned wrong or open; made the default (resolveAttacker's resolveViaTwoBlasterShots has the
// credit's own line).
const FOX_LASER_ITEM = 54;
const BLASTER_MOVE = 18;
const FOX_LASER_DAMAGE = 3;
const FOX_LASER_LATE_AGE = 16;
const FOX_LASER_LATE_DAMAGE = 2;
const TWO_SHOT_LASER_RADIUS = 60;
const TWO_SHOT_TOLERANCE = 0.011;
// resolveAttacker's ITEM_NATURAL_EXPIRY_THRESHOLD: an item last showing 1 or under was gone on its own.
const LASER_EXPIRY_THRESHOLD = process.env.SDS_NO_EXPIRY_ONE === "1" ? 2 : 1;
// How far back a listed laser's earlier owners are read (resolveAttacker's ITEM_OWNER_LOOKBACK): one that changed hands
// was reflected, its figure another.
const LASER_OWNER_LOOKBACK = 240;
// A hit the victim's countdown hides -- resolveAttacker's victimFroze, its test copied here and kept in step by hand,
// with its helpers (lowerWhole, nearestWhole, hitlagForWhole, ELECTRIC_HITLAG): a hit overwrites its victim's hitlag with
// its own freeze (Fighter_procCollResolve, ft/fighter.c at doldecomp 79b13a3), so a fighter already frozen who is hit
// for a freeze one below what they had left reads as a countdown. Read where the frame's damage, at either whole number
// it truncates from, plain or electric, crouched or not, freezes one hit exactly as long as the post shows. Not turned
// off by SDS_NO_HIDDEN_FREEZE, which turns victimFroze's off. Read by blasterPairOn (added at the review of 31 Oct
// 2026): a frame one hit of its damage could have frozen so is not read as two lasers, which freeze nobody.
const HIDDEN_FREEZE_ELECTRIC = 1.5;
function hiddenFreeze(now, was, damage) {
  if (now?.hitlagRemaining == null || was?.hitlagRemaining == null) return false;
  if (!(damage > 0.5) || !(was.hitlagRemaining > 0) || now.hitlagRemaining !== was.hitlagRemaining - 1) return false;
  const lower = damage - 0.005 <= 0 ? 0 : Math.trunc(damage - 0.005) || 1;
  const nearest = damage < 0.005 ? 0 : Math.floor(damage + 0.005) || 1;
  const freeze = (D, electric, crouching) => {
    const scaled = Math.trunc(Math.trunc(D * Math.fround(1 / 3) + 3) * (electric ? HIDDEN_FREEZE_ELECTRIC : 1));
    return crouching ? Math.trunc(scaled * (2 / 3)) : scaled;
  };
  return [lower, nearest].some((D) => [false, true].some((electric) => [false, true].some((crouching) => freeze(D, electric, crouching) === now.hitlagRemaining)));
}
const HELD = [223, 232];
const PULLING_MOVES = { Peach: [21], Link: [21], "Young Link": [21] };
// A landing booked to an attacker unfrozen in a pull is an item's, not the pull's (pull-pick, on by default;
// SDS_NO_PULL_PICK=1 turns it off). The pull makes no hitbox (its subaction scripts make none: the reason these moves are
// in PULLING_MOVES), and a fighter's own hitbox landing freezes its owner (Fighter_procCollResolve sets the attacker's
// hitlag), where an item's does not; so where the attacker is unfrozen and in the pull on the frame or the one before,
// the projectile pick is asked out to VANISHED_PROJECTILE_RADIUS for a listed item too, and the pull is not booked as
// melee. Found by the bomb-release work (OUTSTANDING.md 2e, "A bomb staled by the move it last left the hand in --
// shipped", its "Not read"; .cache/debug/stale5/pull-push-census.mjs): over every Link and Young Link doubles game of
// both scored sets the table booked a pull as melee twice, the attacker unfrozen both times -- 20220602T175558 f2542, a
// Link's returning boomerang 30.3 units from the victim, his lastAttackLanded turning to 19, the boomerang's; and
// 20220602T193621 f669, his dropped bomb 25.5 units off, his lastAttackLanded turning to 1, the release's. The game's own
// write (x208C, ftColl_800763C0) names the item's move on both, where the table pushed the pull's 21. Over every Peach,
// Link and Young Link doubles game of both scored sets (.cache/debug/pull-push/census.mjs, 970), the table booked a pull
// as melee four times, the attacker unfrozen each time: those two, and 20220426T185444 f1542, a Peach's turnip 18.1 units
// off (her lastAttackLanded 1), which this books to the item too; and 20221217T205920 f5027, a Peach's 6.00 with nothing
// of hers within 60 units, still booked as the pull, not read. Measured (arm pp1 against mbob2, every set,
// .cache/debug/pull-push/compare-pp1.txt): 3 answers of the sidecars' 668,310, 2 of the older replays' 652,708 and 1 of
// their 19,639 off the gate moved method, every one in 20220426T185444 after f1542, right to right or answered to
// answered, the same player, to exact damage; nothing else in any set, every file byte-identical. Made the default.
const pullPick = () => process.env.SDS_NO_PULL_PICK !== "1";
// How far back from a projectile's first frame to look for the move that made
// it: a laser can first show up after its owner has left the Blaster.
// *Read since (9 Nov 2026), not built: an item takes its identity as it spawns where the spawn's first parent is a
// fighter -- off the second parent, a fighter's x2068, x206C, x2070 and x2074-x2088 as they stand (it_8027B0C4 through
// it_8027B070, it/it_279C.c at doldecomp master 2f8eab8), or an item's copy of them; with no fighter as the first parent it
// takes attack id 1 and instance 0 -- so an item spawned while its owner is in a state of move id 1 carries move id 1, the
// game writes 1 to his field as it lands and pushes nothing (plStale skips attack id 1), and this lookback books the move
// before it, a push the game never made. Pikachu's Thunder Jolt spawns its second article (It_Kind 90) when the first
// (89) meets a stage line (itPikachutjoltground_UnkMotion0_Coll to it_802B4224, it/kinds/), Pikachu himself the parent:
// three punish entries where the second was listed first with Pikachu in a state of move id 1 and this booked Neutral B
// (walks 35 and 440, read; 3727, its frame before not read). Two more (walks 2211 and 3734, Pikachu in a damage state
// and a dash) are the projectile pick's: no second article is ever listed, the record naming Pikachu's instance on the
// hit frame, so one made at the first's contact landed and was spent inside the frame (Logic107_DmgDealt), inferred from
// the record and the decomp, and the pick took the listed first, at its own Neutral B (OUTSTANDING.md 7a, "The KO
// reading's residue in the entries, read", T5). The entries read the game's write since (landingMoveOf,
// src/doublesKnockouts.mjs); the push is the table's, and moves factors, so it is the next item's.* *Built since (10 Nov
// 2026) for a jolt's second article alone, T5 (joltSpawnIdentity, below): the lookback stands for every other item, one
// its fighter's move made, which can first show after he has left the move. The two made and spent inside the frame
// are not read.* *Read since (20 Nov 2026) by jolt-contact, below: main walk 2211 f4259 and 3734 f7384.*
const SPAWN_LOOKBACK = 5;
// A shot reflected at birth (reflected-at-birth-spawn; SDS_NO_REFLECTED_BIRTH_SPAWN=1 turns it off): reflected inside
// the frame it was made, it is first listed already its reflector's. Its landing pushes into its owner's queue -- the
// reflector's -- under its own xD88 and xD8C (plStale_UpdateStaleMovesFromItem, pl/plstale.c), which it_8027B070
// stamped from its maker's x2068 and x206C when it was made (it/it_279C.c) and the reflection does not rewrite:
// Item_80269F14 (it/item.c) hands it to the reflector and copies xC74 onward into xD90 onward, never xD88 or xD8C
// (doldecomp/melee 2f8eab8). So its spawn record takes its maker's move and instance, where the table had taken the
// reflector's state on the frame -- a Shine's 21, a GuardReflect's 1, which pushes nothing: the stale table's residue's
// I1 (OUTSTANDING.md 7a, "The stale table's own residue, classified", and "A shot reflected at birth staled by its
// maker -- built"). Read where the kind's maker is known (a Fox's laser, a Falco's, a Sheik's needle), its owner on its
// first listing was in no move of that character's that fires it on the frame or the one before (FIRING_MOVES, by the
// frame's own character: he cannot have made it -- a Fox reflecting another Fox's laser among them), and exactly one
// other fighter was.
const reflectedBirthSpawn = () => process.env.SDS_NO_REFLECTED_BIRTH_SPAWN !== "1";
const BORN_MAKER = { [54]: "Fox", [55]: "Falco", [79]: "Sheik" };
// born-maker-shot (SDS_NO_BORN_MAKER_SHOT=1 turns it off): where two or more fighters are in a move that fires the
// kind, the makers narrowed to those whose posts show the shot made on the frame (shotMadeOn), the merge session's I1
// of 12 Nov 2026 (OUTSTANDING.md 7a, "A shot reflected at birth: its maker by the shot's own frame -- built"). Read off
// doldecomp/melee 2f8eab8, in code: a Sheik's thrown needle (It_Kind_Seak_NeedleThrow, 79) is made by shootNeedles
// (ftseakspecialn.c), which the Loop's IASA installs as her End's accessory4_cb as it enters 344 or 348 and
// Fighter_ChangeMotionState clears (fighter.c), run by Fighter_procCollPos where the End's Anim raised its flag, at its
// own steps 2, 5, ..., 17 -- the post's counter moving into 3, 6, ..., 18 (the resolver's needleShotOn,
// NEEDLE_SHOOT_COUNTERS) -- one needle a frame; her Start, Loop and Cancel make none that can be reflected (the damage
// callback's dump, ftSk_SpecialN_80111FBC, puts its needles in state 1, which makes no hitbox, description 1 off the
// disc) *(that such a needle cannot be reflected is inferred, from a reflection being an item hitbox meeting the
// reflector's bubble, ftColl_80077464, not read further; the four needles reflected at birth in the skeptic's census,
// refute-census.jsonl, were all in state 0 -- the merge session's review of 1c30fc7, R5)*. procCollPos runs at priority
// 9, before the frame's hits, so a Sheik hurt on her shot frame shows a damage state on it: the frame before is read
// too, one short of a shoot step, ~~as blasterFiresOn reads a Blaster~~ *(not as a Blaster's: its shot is made in
// procAnim, at priority 1, ahead of the Coll, where the needle is made after it, so the frame before is read only where
// a hit or a capture moved her on the frame -- hurt, in a damage state or captured, and not in the same state at the
// same counter. Her End's own Coll (procMap, priority 6) clears the needle state and her count and enters Landing or
// Fall where she lands or falls off, and ChangeMotionState nulls accessory4_cb, so that exit makes no needle: of 26
// Sheiks the frame before alone admitted over 40 native Sheik games, 23 were such landings, unhurt, with no needle
// (.cache/debug/i1-2599-review/fallback-probe.txt). The merge session's review of 1c30fc7, C1)*. A Fox's or Falco's
// laser: blasterFiresOn on the frame or one short on the frame before, ~~a throw (53-56) kept~~ *(a back, up or down
// throw, 54-56, kept, its shot frames not read here -- the resolver's throwFiresNow reads them, and an import of it
// here would close a cycle, the resolver importing this file; a thrower kept only leaves a tie. A forward throw, 53,
// fires no shot: src/data/throw-release.json's shotFrames has none for its subaction, 247, and the resolver's own
// comment names only the back, up and down throws. The merge session's review of 1c30fc7, C2)*. A fighter with a shot
// of the kind of her own first listed on the frame made no other (one a frame). Her stored count is not read (the
// resolver's needlesStored): a Sheik at a shoot step with none stored is kept, which leaves a tie. Where one is left,
// she is the maker; none or two, as before. Asked by the census over every native-record and older doubles game with
// two of a kind (1,416; ~~the reading's code reader and a skeptic, .cache/debug/i1-2599/maker-census.jsonl and
// refute-census.jsonl~~ *(the skeptic's census alone, refute-census.jsonl, the table's own loop, covered the 1,416; the
// code reader's, maker-census.jsonl, re-reading firingRow off the posts, covered the 426 native-record games and agreed
// there -- the merge session's review of 1c30fc7, R1)*): two makers on one item only, main walk 2599 f324, a Sheik's
// End at its first shoot step and the other Sheik's Start, the Falco's powershield taking the needle. Measured
// (.cache/debug/i1-2599/build/, on 253b3d2, the table traced over 1,415 of the 1,416, main walk 3124 having no frames):
// the table moved in walk 2599 alone, the Falco's queue from f325 and no booking; six answers right to right, the same
// player, move timing to exact damage; the probe 89 to 95 of 95 there, I1's six rows mended; the entries and KOs the
// same.
const bornMakerShot = () => process.env.SDS_NO_BORN_MAKER_SHOT !== "1";
const BORN_MAKER_ITEM = { Fox: 54, Falco: 55, Sheik: 79 };
const NEEDLE_END_STATES = [344, 348]; // SpecialNEnd, SpecialAirNEnd
const NEEDLE_SHOT_STEPS = [3, 6, 9, 12, 15, 18];
const BLASTER_THROW_MOVES = [54, 55, 56]; // ThrowB, ThrowHi, ThrowLw: a ThrowF (53) fires no shot (C2, above)
/** Whether fighter p's posts show a shot of name's kind made on frame j (born-maker-shot, above). */
function shotMadeOn(frames, j, p, name, moveId) {
  const now = frames[j]?.players[p]?.post;
  const was = frames[j - 1]?.players[p]?.post;
  const kind = BORN_MAKER_ITEM[name];
  const before = new Set((frames[j - 1]?.items ?? []).map((it) => it?.spawnId));
  if ((frames[j]?.items ?? []).some((it) => it?.typeId === kind && it.owner === p && !before.has(it.spawnId))) return false;
  if (name === "Sheik") {
    const at = (post, steps) => !!post && NEEDLE_END_STATES.includes(post.actionStateId) && steps.some((t) => Math.abs((post.actionStateCounter ?? -1) - t) <= 0.01);
    const shot = at(now, NEEDLE_SHOT_STEPS) && was?.actionStateId === now.actionStateId && now.actionStateCounter > was.actionStateCounter;
    // The frame before only where a hit or a capture moved her on the frame (C1, above).
    const moved = !!now && !!was && (hitDamage(now, was) > 0 || inRange(now.actionStateId, DAMAGE_STATES) || CAPTURED.some((r) => inRange(now.actionStateId, r))) && !(now.actionStateId === was.actionStateId && Math.abs((now.actionStateCounter ?? 0) - (was.actionStateCounter ?? 0)) <= 0.01);
    return shot || (moved && at(was, NEEDLE_SHOT_STEPS.map((t) => t - 1)));
  }
  if (BLASTER_THROW_MOVES.includes(moveId)) return true;
  return blasterFiresOn(name, now, true) || blasterFiresOn(name, was, false);
}
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
// A candidate change run without being made the default, named in SDS_EXPERIMENTS (comma separated); off unless named.
// Read at each call, as this file's other switches are, where resolveAttacker's experiment() reads a set built once as
// it loads: a process that changed SDS_EXPERIMENTS after loading the two would see them disagree. The harnesses take it
// from the environment, once; scripts/diff-variants.mjs, which sets it between two loads of resolveAttacker, shares one
// copy of this file between them, so cannot set this file's switches apart either way. No switch reads it since build
// 4's readings in this file became the default on 1 Nov 2026 -- hookshot-prop, blaster-loop-frames,
// stale-records-by-frame, two-shots-push and cargo-breakout-push, each now an SDS_NO_* switch (its note has it); it
// stays as the hook a later experiment takes. *Read for a few hours of 2 Nov 2026 by the three experiments of the
// f10936 reading -- second-hit-throw-move and second-hit-shield-landed in the second-hit rule (landHits, its
// knockedLanding and landedPastShield), and phantom-push-live-move in its phantom branch -- measured (arm b7) and made
// the default the same day, each now an SDS_NO_* switch; each note there has its reading and what it measured.* *And
// for a few hours of 6 Nov 2026 by stale-melee-shot in landHits, a reading of the 21 hits the rules got wrong against
// the older replays' regenerated record, measured (arm f1, with the fourteen in src/resolveAttacker.mjs, whose
// experiment() note has the run) and made the default the same day (SDS_NO_STALE_MELEE_SHOT=1).* *And on 10 Nov 2026 by
// the six readings of the residue's one-offs -- nana-own-freeze, popo-no-landing, nana-holder-shared, holder-shared-throw,
// throw-not-let-go and captured-cut -- measured (arm t4) and made the default the same day, each an SDS_NO_* switch
// (their note, beside T1-T6's switches).*
const experiment = (name) => (process.env.SDS_EXPERIMENTS ?? "").split(",").some((n) => n.trim() === name);
const stalePushes = () => process.env.SDS_NO_STALE_PUSHES !== "1";
const stalePhantom = stalePushes;
// phantom-nana-tipper (11 Nov 2026; OUTSTANDING.md 7a, "A phantom's half read off the climber who tipped -- built";
// SDS_NO_PHANTOM_NANA_TIPPER=1 turns it off): the phantom branch reads its tipper off the climber the victim's own
// x221F_b5 names on the landing frame (isLastAttackerSubFighter), Nana where it is set, not always off Popo. The tip's
// ftColl_8007861C writes the bit from the tipper's is_sub_fighter (a tipping item's owner's), and the half pushes that
// tipper's own x2068 and x206C as it lands (ftColl_8007891C), or a tipping item's own (ftColl_80078998), into the one
// table both climbers share (plStale by the player's slot) -- read off doldecomp/melee 2f8eab8 by a reader and a
// skeptic (.cache/debug/tipper-nana/agents/). The half itself writes no bit (ftColl_8007BE3C), so on the landing frame
// it is the tip's, unless a catch, a release or a barrel wrote it since (isLastAttackerSubFighter, its writers); and a
// whole hit landing on a victim already frozen, which the branch takes for a half, names its own climber there. Read at
// the freeze's first frame as first built (be93f50), measured against the landing frame by the merge's review of it
// (.cache/debug/tipper-nana/at/: SDS_TIPPER_BIT_AT_START=1, since deleted): over the 115 Ice Climbers games the landing
// read moved one game's queue, main walk 1292, whose f3661 is such a whole hit -- Nana's jab, the start read pushing it
// under Popo's instance, which the queue dropped as a repeat of his own jab, the landing read under hers, the record's
// -- no booking; that game's re-score moved 4 right answers to exact damage against its sidecar (178 hits) and 4
// against lastHitBy (176), none off its gate; the probe over the 11 native-record Ice Climbers games the same; and no
// entry or KO over the 5,620 games. So the landing read.
const phantomNanaTipper = () => process.env.SDS_NO_PHANTOM_NANA_TIPPER !== "1";
const staleSecondHit = stalePushes;
const GUARD = [0xb2, 0xb6]; // GuardOn to GuardReflect; 0xb7 on are the downed states
const REBOUND_STATES = [0xed, 0xee];
const SECOND_HIT_RADIUS = 40;
// second-hit-nana (14 Dec 2026; SDS_NO_SECOND_HIT_NANA=1 turns it off): the second-hit rule's last test, a fighter
// beside the attacker frozen afresh and hurt by somebody else, read of a Nana too, never his own. It read the players
// slots alone, so a landing whose victim was a Nana alone was never pushed. Found on the December set's new games, held
// out (OUTSTANDING.md 7a, "A third held-out set: the December replays of 5-12 Dec 2026"): 20261212T223914 f1711, a
// Peach's back throw (220, move 54) letting go of a Nana (ThrownB, 240; her Popo dead since f1697) as a Fox's up aerial
// hit them both -- the release first, in the Peach's Anim (ftCo_800DDDE4 calling ftColl_8007891C, release-beside-hit's
// note), her lastAttackLanded turning 13 to 54, the Fox's hit then taking Nana's record and hurting the Peach into a
// damage state (79). hurtLanded read the push; no player beside her froze hurt by somebody else, so the rule stood
// aside, and every later Peach hit of the game read one push too stale (seven of the probe's rows, 0.87 for 0.90 at
// f2766 among them). release-beside-hit asks an unhurt thrower, so did not read it either. The same test read the
// Fox's own up aerial at f1705, landing on that Nana alone as the Peach held her, 1.50, her lastHitBy 6 (a broken hit
// the victim loop passes over: "no sign of a hit"), the Peach frozen with her and unhurt, so it went unpushed and his up
// aerial at f1711 read 1.00 where the game's was 0.91 -- the probe's eighth row of that game.
const secondHitNana = () => process.env.SDS_NO_SECOND_HIT_NANA !== "1";
// melee-shot-figure (11 Nov 2026, the (c) five's 4775 f196, 2729 f5832 and 2843 f5157; OUTSTANDING.md 7a, "The melee
// shot asked by the far victim's damage -- built"; SDS_NO_MELEE_SHOT_FIGURE=1 turns it off): stale-melee-shot, below,
// asks the projectile pick for a victim past SECOND_HIT_RADIUS of the shooter frozen by his melee hit on another, a
// bound that came in bare with 67b2fee (11 Oct 2026, the second-hit pushes) and is described since only as "their
// swing's reach" (shield-shot's comment), read off nothing. Inside it, the victim's own damage now speaks: where it is
// no figure the shooter's hitboxes out on the frame could deal at his move's factor -- the disc windows at his counter,
// and at the frame before's state one frame on, and a Ness's live slots as src/lingeringHitbox.mjs runs them -- his
// melee hit did not land on her, and the pick is asked. The gate stands (the pick not asked) for a victim scaled or
// held (scaledState), for a smash, charged or not (getSmashCharge reads its state, not the charge), and wherever no
// figure is read. Where the 40 still binds with this in: OUTSTANDING.md 7a, there. At 4775 f196 a Ness's PK Fire pillar
// took the Sheik for 1.82 as his up smash's charging 4 took a Falco, both inside 40; at 2729 and 2843 a Falco's laser
// took a fighter for 3 at its factor as his Shine's 8 took another. Measured by the (c) five's reader over the 5,620
// doubles games with a record, the table built shipped and with the clause, on the frames of the shape with an item of
// the shooter's near the far victim (182 in 161 games): 3 bookings changed, each wrong to right by the record, 3 punish
// and 3 combo entries with them, no KO (.cache/debug/c-five/pkfire-4775/census.mjs, sums.txt); asking the pick inside
// 40 with no figure test changed 103 notes in 50 games, 25 right to wrong. Not built beside it: the victim's launch
// refusing every one of the shooter's own slots, which alone separates 1642 f497 -- a Link's boomerang behind him
// dealing the 3 his jab dealt in front -- and was right 3 times in 10 on its population (.cache/debug/c-five/1642/).
const meleeShotFigure = () => process.env.SDS_NO_MELEE_SHOT_FIGURE !== "1";
// A shot landing as its shooter freezes on a shield (where the table pushes, below). SDS_NO_STALE_SHIELD_SHOT=1 turns
// it off.
const staleShieldShot = () => process.env.SDS_NO_STALE_SHIELD_SHOT !== "1";
// shield-shot-figure (11 Nov 2026; OUTSTANDING.md 7a, "The shield shot asked by the far victim's damage -- built";
// SDS_NO_SHIELD_SHOT_FIGURE=1 turns it off): shield-shot asks the pick for a victim past SECOND_HIT_RADIUS, the 40
// with no provenance (melee-shot-figure, above); inside it, where her damage is no figure the shooter's hitboxes out
// could deal (meleeFigureFits, read as melee-shot-figure reads it). Where the 40 alone decides shield-shot, over every
// four-player game, lifting it moved 3 bookings -- 1 wrong to right (main walk 2101 f2902: a Falco's laser on a
// Marth as his Shine froze on a shield) and 2 right to wrong -- and the figure test in its place books all three as
// the record does (the radius workflow, .cache/debug/radius/shield-second/).
const shieldShotFigure = () => process.env.SDS_NO_SHIELD_SHOT_FIGURE !== "1";
// smash-range (11 Nov 2026; OUTSTANDING.md 7a, "A smash read as a range by the figure test -- built";
// SDS_NO_SMASH_RANGE=1 turns it off): meleeFigureFits stood aside for any smash state, charged or not, since
// getSmashCharge reads the state, not the charge, and so no figure of a smash was read. Now a smash's window reads as a
// range, from its damage at the move's factor uncharged to its damage times the disc's full-charge multiplier
// (getSmashCharge: ~~350/256 = x1.3671875~~ *0.003906f x 350 = x1.3671 since, game-charge in src/framedata.mjs* over 60
// frames on every smash, ftCo_800DEEB8 scaling a released smash's damage between) -- a continuous range, wider than the
// whole numbers a charge truncates to, so that it errs toward the gate standing. Measured: on the radius census's 19
// frames where the figure test stood aside past 40 it reads the 11 smashes, 10 right by the record and one wrong, main
// walk 596 f7763, by the table's own factor -- 0.81 for the Marth's forward smash where the game's was 0.79, read off
// his other victim's 11.06, 14 at 0.79 -- which the figure test inherits everywhere (.cache/debug/c-five/smash-19/).
// Over every four-player game it moved no booking, queue, entry or KO (.cache/debug/c-five/smash-build/): each of the
// 19 lies past 40, where the pick is asked anyway. The game's reading at no measured change, kept.
const smashRange = () => process.env.SDS_NO_SMASH_RANGE !== "1";
// A shot as the second of two hits on one fighter on one frame (where the table pushes, below). SDS_NO_STALE_SECOND_SHOT=1
// turns it off.
const staleSecondShot = () => process.env.SDS_NO_STALE_SECOND_SHOT !== "1";
// unwritten-shot and bounced-needle-shot (13 Nov 2026; OUTSTANDING.md 7a, "S2's last roots: a shot the field could not
// name, and a needle that bounced off its landing -- built"; SDS_NO_UNWRITTEN_SHOT=1 and SDS_NO_BOUNCED_NEEDLE_SHOT=1
// turn them off): the second-shot block below, keyed by any move of the shooter's where his field could not name the
// shot, and admitting a needle that bounced off its landing and stays listed. Read there.
const unwrittenShot = () => process.env.SDS_NO_UNWRITTEN_SHOT !== "1";
const bouncedNeedleShot = () => process.env.SDS_NO_BOUNCED_NEEDLE_SHOT !== "1";
// listed-second-item (13 Nov 2026; OUTSTANDING.md 7a, "A Vanish landing as the second hit of a frame, still listed --
// built"; SDS_NO_LISTED_SECOND_ITEM=1 turns it off): the second-shot block below, admitting a Sheik's Vanish of the
// shooter's still listed on the frame, its hitbox out, where no gone shot and no bounced needle is beside. Read there.
const listedSecondItem = () => process.env.SDS_NO_LISTED_SECOND_ITEM !== "1";
// fox-laser-sum (21 Nov 2026; OUTSTANDING.md 7a, "A Fox's laser beside another's hit, read by the sum — built";
// SDS_NO_FOX_LASER_SUM=1 turns it off): the second-shot block below, where callShows refuses the shooter's call. Read
// there. Its figures are the table's own: FOX_LASER_DAMAGE and FOX_LASER_LATE_DAMAGE at FOX_LASER_LATE_AGE, as
// blasterPairOn reads a Blaster shot, and TWO_SHOT_TOLERANCE.
const foxLaserSum = () => process.env.SDS_NO_FOX_LASER_SUM !== "1";
// A smash's charge held, as resolveAttacker's smashChargeMultiplier counts it -- the longest run of the attacker's
// animation counter held still outside hitlag in the state, less one, capped at the charge's frames -- kept here by
// hand for fox-laser-sum, the table importing nothing of the resolver's.
const FOX_SUM_CHARGE_LOOKBACK = 240;
// Exported for scripts/probe-stale-misses.mjs, which grades a smash at the same charge (probe-smash). The walk stops
// where the counter fell, a smash entered again out of its own end, as the resolver's does (smash-restart,
// SDS_NO_SMASH_RESTART=1 turning it off in both).
export function heldChargeScale(frames, t, group, p, name, state) {
  const charge = getSmashCharge(name, state);
  if (!charge) return 1;
  const post = (f) => frames[f]?.[group]?.[p]?.post;
  let prev = post(t);
  if (!prev || prev.actionStateId !== state) return 1;
  let longest = 1;
  let run = 1;
  for (let f = t - 1; f > t - FOX_SUM_CHARGE_LOOKBACK; f--) {
    const q = post(f);
    if (!q || q.actionStateId !== state) break;
    if (process.env.SDS_NO_SMASH_RESTART !== "1" && q.actionStateCounter > prev.actionStateCounter) break;
    const still = q.actionStateCounter === prev.actionStateCounter && !(q.hitlagRemaining > 0) && !(prev.hitlagRemaining > 0);
    run = still ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = q;
  }
  return smashChargeScale(charge, Math.min(longest - 1, charge.chargeFrames));
}
// gone-vanish-skip (13 Nov 2026; OUTSTANDING.md 7a, "The singles follow-up -- built"; SDS_NO_GONE_VANISH_SKIP=1 turns
// it off): shotGoneBeside's move-keyed loop passes over a Vanish gone on the frame. Read there.
const goneVanishSkip = () => process.env.SDS_NO_GONE_VANISH_SKIP !== "1";
// The resolver's VANISH_REACH, an investigation's bound, not read off the game: vanishLanded measures it from a
// Vanish's root to its victim on the hit frame; listedVanishBeside measures it to her post on the frame before, as
// twoHitHurt reads her (the build's review, wf_74ae36ed-e7b: 9.95 and 3.96 at the two fires).
const LISTED_VANISH_REACH = 35;
// stale-guard-not-landing (13 Nov 2026; OUTSTANDING.md 7a, "A shooter frozen on his own shield landed nothing, his shot
// did -- built"; SDS_NO_STALE_GUARD_NOT_LANDING=1 turns it off): an attacker frozen afresh, unhurt, in a state a hit
// on a shield freezes him in, is no landing of his own, so the projectile pick and the shot are asked. Read in
// landHits, beside `guardFroze`.
const staleGuardNotLanding = () => process.env.SDS_NO_STALE_GUARD_NOT_LANDING !== "1";
// The second of two hits landed by an attacker hurt on the same frame (on by default; SDS_NO_STALE_UNCREDITED_PUSH=1
// turns it off). The second-hit push below asks for an attacker frozen fresh and unhurt, the only freeze a landing of
// theirs shows; an attacker hurt on the frame freezes for the hit on them whether or not they landed, so a landing of
// theirs the record credits to nobody was never pushed. Their lastAttackLanded says it: ftColl_8007891C, every landing
// of a fighter's hit, credited or not, pushes the move (plStale_UpdateStaleMovesFromFighter) and turns x208C to it
// beside the push (ftColl_80076444 to ftColl_800763C0, the attacker's x2068 attack id) -- a throw's too, ftCo_800DDDE4
// clearing the thrower's victim_gobj and booking its first throw hitbox through it (ft/ftcoll.c, ft/ft_0763.c and
// ft/kinds/ftCommon/ftCo_Throw.c, doldecomp/melee master 598987c, read 30 Oct 2026) -- and nothing else writes x208C but
// fighter.c's init (the code search resolveAttacker.mjs's resolveViaHeldLanding cites). So a
// hurt attacker whose lastAttackLanded turned on the frame to the move they were in on the frame before pushed it, as
// the rule below otherwise reads a second hit: beside a fighter hurt fresh whom the record credits to somebody else,
// no shield near, no phantom's half after -- keyed by the state's instance, or by a shot's own where a shot of that move
// is gone beside a fighter so hurt (hurtLanded, below; the review of 30 Oct 2026). A value standing says nothing (a
// repeat of a move, or a last victim still in hitstun, writes nothing), so a landing it hides is still not pushed.
// 20221228T171836: at f5953 a Fox's Firefox
// travel landed 14 on a Jigglypuff as the other Fox's Illusion hit them both -- she took 21.00 = 14 + 7, credited to
// the Illusion's Fox, and the first Fox's lastAttackLanded turned 21 to 20 in a damage state -- and the table pushed
// nothing; his later landings show the game's queue held two 20s (f6025 and f6029, the charge's 2 for 1.66 = 2 x 0.83;
// f6072 and f6599, the travel's 14 for 11.62), where the table held one and read 0.91, and at f6599 exact damage fitted
// nobody (the residue investigation of 30 Oct 2026, group E, and its verifier, .cache/debug/opE-stalemiss.mjs and
// opEv-lal.mjs). Counted in scratch by that investigation over a 1-in-32 sample of the older replays (127 games,
// opE-stalemiss-s32.txt): 15 such landings with the fighter hurt on the frame -- 11 a pummel or a throw (states 217 to
// 222), 4 a fighter's aerial or jab -- none of them pushed; the cost of pushing them, every later factor of those
// attackers moved, was not measured there. Asked as built, in scratch, not by the harness (30 Oct 2026): every answer row
// of each game with such a landing beside another fighter hurt fresh, blinded as each harness blinds it, against the b1
// answers (.cache/debug/build-E-cands.mjs and build-E-scan.sh; D:/Slippi/doubles at walk index 0 mod 8, 671 games, and
// the whole second set, 297): 104 games, f6599 answered, and 58 right answers moved to exact damage, the same player
// each -- 57 from move timing, among them that game's f6021, f6025, f6029 and f6072, and 1 from the projectile rule;
// nothing turned wrong or open. And scripts/probe-stale-misses.mjs over the 51 of those games that carry the
// attack-instance record (14 of the main set, 37 of the second), a game a run (build-E-stalemiss.sh, summed by
// build-E-stalemiss-sum.mjs): the table's factor gives the damage on 4,190 of the 4,205 hits it reads, against 4,173
// without the push; its misses too stale 27 to 10, too fresh 3 to 3, and no miss it did not make before. That a push of
// another move mends a factor that was too stale is read as the nine most recent of the ring's ten slots the factor
// reads letting an older entry of the move go a push sooner -- inferred from the factors, not traced hit by hit.
// Measured by the harness, with build 2's thirty-two other readings on (.cache/full-b2 against .cache/full-b1d, the
// second set's and the older replays' runs beside them, every changed answer re-run under each switch alone,
// .cache/debug/attr-b2/join.txt): alone, 2 open hits answered (20221228T171836 f6599 and 20230110T204236 f3052) and 415
// right answers moved to another rule, the same player each (88 in the main collection, 21 in the second set and 306
// over the older replays); nothing turned wrong or open.
const uncreditedPush = () => process.env.SDS_NO_STALE_UNCREDITED_PUSH !== "1";
// A Samus missile gone off carries no hitbox (on by default; SDS_NO_SAMUS_EXPLODE_BOOKING=1 turns it off). A missile
// that goes off stays listed in its exploded state, a homing one 2 and a super one 3 (resolveAttacker.mjs's
// MISSILE_EXPLODED), and its item state n plays description n (it_803F7340, itsamusmissile.c), whose descriptions 2 and
// 3 make no hitbox (PlSs.dat article 2, scripts/read-item-scripts.mjs PlSs.dat 2:4), so a missile in state 2 or 3 on
// the frame before lands nothing on this one, and the projectile pick below passes it over, as it passes over an arrow
// not flying (stuckArrow). The pick had scored one as an item still beside the victim and booked a hit to it where it
// stood nearer than the missile that landed, whose push was then dropped as a repeat of the exploded missile's (move,
// instance). The switch's first build (30 Oct 2026) scored a missile going off on the frame, 0 -> 2 or 1 -> 3, as one
// lost on the hit instead; its review that day found that itsamusmissile.c (doldecomp master 598987c) sets a missile
// off on four paths besides a fighter hit -- a clank, a shield, the stage (its Coll passing it_802B701C or it_802B70A0
// to it_8026E71C) and its life running out -- so that form outranked a nearer projectile that did land with a missile
// gone off on a wall or a shield. Counted by the review (.cache/debug/rev2-C-seb.mjs and rev2-C-seb2.mjs, 247 Samus
// games of both scored sets): the first form changed 17 bookings, every one away from a missile already in state 3 (16)
// or 2 (1), 30 to 120 frames old, none with another fighter hurt or shielding within 25 of the fresh missile -- so the
// two forms agree there, and this one reads the mechanism. Re-counted as built (.cache/debug/build-C-r2-seb.mjs and
// .txt, the same games): 28 bookings change -- the first form's 17, each to the same missile, and 11 it never touched,
// where an exploded missile was the only one of her projectiles beside the victim and had taken the hit: 8 now go to
// her own move landing (by the table's melee path), one to a release, one to a phantom's half, and one victim with no
// attacker no longer shows a sign of a hit (the broken path had read the exploded missile as one). 20230105T160212,
// scored against lastHitBy: at f7827 a Samus's super missile #68, made at f7794, went 1 -> 3 on a defending Bowser for
// 10.20, beside her missile #67's explosion, standing since f7798 and already pushed; the table booked the hit to #67
// and pushed nothing, and every later factor of her side special in the game is a push too fresh: f8660's homing
// missile landed 3.50, 5 at 0.70 where the table read 0.71, and the turned missile of f7972 needs her 0.77 at f7909
// where the table read 0.82 (resolveAttacker.mjs's capeReflect); with the push, f8323's 10.20, f8355's 9.48 and f8577's
// 8.88 come out 12 at 0.85, 0.79 and 0.74, which the table missed (the residue investigation of 30 Oct 2026, group C's
// verifier, .cache/debug/opCv-itemtrack.mjs and opCv-recent.mjs). Walked in scratch as built, not by the harness (30
// Oct 2026, .cache/debug/build-C-walk.mjs: every answer row of the 236 and 4 Samus games, 43,769 and 893, resolved in
// order, blinded as each harness blinds, against the b1 arm's answers): f8660 answered, and 15 right answers moved to
// exact damage from the item signature and move timing, the same player each -- 13 over the older replays, and
// 20250420T150332 f6968 and f7679 over the main set's scored replays; nothing turned wrong or open. That walk was the
// first form's. Walked again as rebuilt (.cache/debug/build-C-r2-walk.sh, the same games and rows): f8660 answered,
// and 22 right answers moved to exact damage, the same player each -- the first form's 15, and 7 by the 11 new
// bookings' pushes, 20230110T212240 f6577, f6581, f6585, f6589, f6593 and f7450 and 20220612T210719 f5251; nothing
// turned wrong or open, and with cape-reflect f7972 as before. And
// scripts/probe-stale-misses.mjs over the 119 Samus games that carry the record (115 of the main set's 1700-2999, the
// second set's 4), a game a run (.cache/debug/build-C-stalemiss.sh): 10,738 of the 10,778 hits it reads agree either
// way, and no miss is made or mended -- it reads fighters' hits by their windows, and none of theirs moved. Re-run as
// rebuilt (.cache/debug/build-C-r2-stalemiss.sh, summed in build-C-r2-stalemiss-sum.txt): the same, line for line.
// Measured by the harness, with build 2's thirty-two other readings on (.cache/full-b2 against .cache/full-b1d, the
// second set's and the older replays' runs beside them, every changed answer re-run under each switch alone,
// .cache/debug/attr-b2/join.txt): alone, 1 open hit answered (20230105T160212 f8660) and 22 right answers moved to
// another rule, the same player each (2 in the main collection and 20 over the older replays); with cape-reflect,
// 20230105T160212 f7972 answered too, which neither answers alone; nothing turned wrong or open.
const samusExplodeBooking = () => process.env.SDS_NO_SAMUS_EXPLODE_BOOKING !== "1";
const SAMUS_MISSILE_ITEM = 95;
const SAMUS_MISSILE_EXPLODED_STATES = new Set([2, 3]);

// Each Ice Climber pushes under its own attack instance. Popo and Nana are two Fighters, each drawing its own instance
// as it enters a move (ft_800890D0, ft/ft_0881.c at 79b13a3), and both push into the slot's one table, deduped on (move
// id, instance) (plStale_UpdateStaleMovesFromFighter and ...FromItem, pl/plstale.c at 79b13a3, both by player_idx); an
// item takes the attack id and instance of the fighter that made it (it_8027B070 from it_8027B0C4, it/it_279C.c at
// 79b13a3). The table read every climbers push off Popo: an item took his instance, and a hit took his move, so a Nana
// landing beside his own was dropped as a repeat, and one landed while he was in no attack pushed nothing.
// - A block (ICE_SHOT_ITEM) is made by the climber whose Ice Shot makes it: ftPp_SpecialN_8011F500 (ftpopospecialn.c at
//   79b13a3) passes its own gobj to it_802C1590, and the block first shows on its maker's frame 7 -- the script's command
//   19 there (ftAction_80071820, set_cmd_var; PlPp.dat and PlNn.dat subactions 295/296 off the disc,
//   scripts/dump-subaction.mjs). Counted (the residue investigation of 28 Oct 2026, .cache/debug/wf-f197-spawns.mjs and
//   wf-f197-ref-f.mjs, every block of the 115 games with an Ice Climbers player): exactly one climber is on counter 7 of
//   341/342 as each of 515 blocks first shows, Nana for 168 of them.
// - A Blizzard puff (BLIZZARD_ITEM), spawned by fn_80122D2C (ftpopospeciallw.c at 79b13a3) from whichever climber runs
//   the Blizzard, is Nana's where she is in it and Popo is not.
// - A hit on a fighter is Nana's where she froze afresh, unhurt, and Popo did not, outside the shield, damage and
//   rebound states, where a freeze is no landing of hers (as resolveAttacker's ownFreezePossible reads one), and never
//   by an entry of hers in no attack (move 1, as every grabbing state but the pummel and the throws is in
//   src/data/move-ids.json), which would take Popo's push away; and, where Popo is in no attack, it is Nana's move
//   where she is in one, read on the frame before where she was hurt or put in a damage state on this frame, as Popo's
//   is -- every fighter's hits land, and push, in Fighter_procAttackColl (proc link 13) before any is put in a damage
//   state in Fighter_procCollResolve (14; ft/fighter.c at 79b13a3). Those three guards are the review of 29 Oct 2026's,
//   made after the harness measurement below. Read by her freeze alone, the investigation's 910 logged firings of that
//   branch (.cache/debug/wf-f197-cost-out.json and -cost-new.json, as the review tallied them) had her entry move 1
//   three times, twice in ReboundStop (237) and once in CatchPull (213), and, as the review read them, one cost a push:
//   Popo's forward tilt at 20230114T214126 f9757. Read by Popo's hit, a Nana trading as her forward smash landed pushed
//   nothing (20230114T214126 f7682, the one such frame in the three games the review's scans read, in scratch:
//   .cache/debug/review-nanatrade-scan.mjs and review-nanaconseq-scan.mjs; it changed none of that game's 226 answers,
//   review-nanaconseq-run.mjs).
// 20220327T010253: the climbers' Ice Shots took a Fox for 4.00 at f24 (Popo's block) and 3.64 at f34 (Nana's, 4 x 0.91),
// then a Jigglypuff for 2.49 at f197 (Popo's, 3 x 0.83) and 3.80 at f214 (Nana's, 5 x 0.76): every landing its own push,
// where the table gave Nana's blocks Popo's instances, held one Ice Shot at f197 -- 0.91, so the block fitted nothing --
// and the signature gave the hit to a Fox (.cache/debug/wf-f197-probe.mjs). 20261007T123333: a Nana's Blizzard puff, made
// and spent unseen, took P1 for 2.00 at f120 while Popo dashed; her puffs after it landed at 0.92 (1.84 at f130, f135,
// f140, f160), 1 - 0.08, as a Blizzard second in the game's queue would give (SLOT_VALUES) -- inferred from those
// damages, no replay recording the queue -- where the table held no Blizzard and 1.00 for it
// (.cache/debug/wf-nana-dbg.mjs, which prints the table's factors). 20230114T214126 f5711: Nana's own up tilt froze her
// 3 and took P2 for 0.91 with Popo in
// the same move, pushed on its own (.cache/debug/wf-nana-cost-dump.mjs). Measured in scratch by the residue investigation
// of 28 Oct 2026, not by the harness, every hit of the 115 games blinded as the harnesses blind them: the blocks by
// counter 7 and Nana's fresh freeze, in copies (.cache/debug/wf-f197-cost-stale.mjs with -cost-ra.mjs and -cost-ra2.mjs,
// run by wf-f197-cost-run.mjs): f197 fixed, nothing lost or made, 405 right answers moved between rules, the same
// player each -- the blocks alone the same fix and 30 moved, and with exact damage reading Nana's own instance
// (resolveViaExactDamage) 399 moved and 12 fits left to move timing where it had left 25; and the blocks and puffs by
// Nana's move with the fall-back to it where Popo is in no attack (.cache/debug/wf-nana-cost-sm.mjs,
// wf-nana-cost-run.mjs): no outcome changed, 97 right answers moved, 16 of them off exact damage to move timing, and
// with the hidden puff (resolveViaHiddenPuff) the 13 hits that rule answers. Built here as one: the reading of both
// together was measured by neither investigation. Measured by the harness with the other readings of that
// investigation, all on together (.cache/full-rx28, .cache/full-new-rx28 and .cache/precision-*-rx28.txt against the
// shtx arm's), every changed answer re-run under each alone (.cache/debug/attr-rx28/join.txt): 20220327T010253 f197
// (replays 3000-5356) wrong to right, by exact damage; 349 right answers moved between rules, the same player each --
// 284 over the older replays, 7 over the main scored set, 58 over the second set, four of those broken hits -- 343 onto
// exact damage (307 from move timing, 27 from the item rule, f214 above among them, 4 from the pairing, 3 from the
// two-hit launch, 1 each from the launch and the contested signature) and six off it to move timing (20220327T005428
// f6787, 20220327T015120 f3168, 20221206T153531 f6064, 20230111T133338 f7549, 20230111T140341 f2008 and the second
// set's 20261022T193546 f4972 *-- f3168, f7549 and f4972 back on exact damage since, 13 Nov 2026, each a climber's
// window made before the other climber's push and read at its made factor: climber-made, ~~above~~ below (the merge
// session's review of 2772b4f)*); three older broken hits, which nothing scores, answered by the same player; nothing
// anywhere turned wrong or open. With resolveViaHiddenPuff, nine open hits more, which neither answers alone. The three
// guards the review of 29 Oct 2026 put on the hit reading (above) were made after that measurement; with them, the
// defaults (.cache/full-rxd against .cache/full-rx28, every answer compared) moved five right answers more onto exact
// damage over the older replays, the same player each -- 20230111T143019 f4352, 20230111T144448 f5262, and
// 20230111T154331 f10632, f10888 and f10961, by Nana's frame chosen by her own hit (re-run with that alone reverted,
// .cache/debug/rv/, each goes back to move timing) -- and changed no outcome; her freeze's guard moved nothing. Not
// read: both climbers landing on one frame push once here, where the game pushes twice *(built since, 13 Nov 2026,
// where Popo's own landing shows beside hers: climbers-both, at the end of landHits; and the two examples below are the
// opposite case, the climbers' landings on separate frames, the singles' C1 reader found -- not read)*; ~~Nana's throw
// releases,~~ *(her releases read off her own state since T1, 10 Nov 2026, and her own fresh freeze for a landing since
// nana-own-freeze, the same day; noted at the merge's review of the one-offs)* phantoms and second hits are still read
// off Popo; a puff made while both climbers are in their Blizzard is Popo's (which
// climber's counter made it, 16 + 5n as a block's is 7, is not read); a Nana's own hit on someone's shield, beside a
// hit of Popo's that does not freeze him, still swaps his push for hers, the limit resolveAttacker's connectedThisFrame
// has (the review's note); and the fresh freeze is a proxy -- 20220327T005428 f6787's 1.84 = 2 x 0.92 and
// 20210225T145012 f5218's 8.46 = 9 x 0.94 say one push where it makes two *(f5218's superseded since, 13 Nov 2026, the
// merge session's review of the singles, C1-4: the making-time rule with both pushes -- Nana's down aerial's 9s made
// at its script's frame 3, her counter at 3 on f5214, the queue then [52, 19, 19, 17], 0.94, and Popo's release
// pushing 56 at f5216, after the making)*, and f6787 is one of the six above.
// SDS_NO_CLIMBER_INSTANCES=1 turns it off.
const climberInstances = () => process.env.SDS_NO_CLIMBER_INSTANCES !== "1";
// climbers-both (13 Nov 2026; OUTSTANDING.md 7a, "Both climbers' landings on one frame pushed -- built";
// SDS_NO_CLIMBERS_BOTH=1 turns it off): where the frame's pushes hold Popo's own pair and not Nana's, and her own call
// shows a landing of her state's move, hers is pushed after his. Read at the end of landHits.
const climbersBoth = () => process.env.SDS_NO_CLIMBERS_BOTH !== "1";
// climbers-both-row and climbers-both-shield (13 Nov 2026; OUTSTANDING.md 7a, "The singles follow-up -- built";
// SDS_NO_CLIMBERS_BOTH_ROW=1 and SDS_NO_CLIMBERS_BOTH_SHIELD=1 turn them off): Popo's pair sought at both rows the
// victim loop reads him at, and his fresh freeze no landing beside a shield. Read in climbers-both.
const climbersBothRow = () => process.env.SDS_NO_CLIMBERS_BOTH_ROW !== "1";
const climbersBothShield = () => process.env.SDS_NO_CLIMBERS_BOTH_SHIELD !== "1";
// climber-made (13 Nov 2026; OUTSTANDING.md 7a, "A climber's hit staled when its hitbox was made -- built";
// SDS_NO_CLIMBER_MADE=1 turns it off): the factor a climber's hitbox carries where the other climber pushed between its
// making and its landing, madeFactor below. Read off doldecomp/melee 2f8eab8, in code: a fighter hitbox's damage is
// staled each time its script writes it -- every create and set-damage command, ftAction_8007121C and
// ftAction_8007162C (and ftAction_80071E04), calling ftColl_8007ABD0, which stales it through ft_80089228 and
// ft_80089118 (ft/ft_0881.c) over the player's one queue, matching by move id alone; each create a window of its own
// here -- and the landing reads it as written (ftColl_80076ED8, through inlineB3, which halves it on a held victim,
// x128, or one in DamageIce, ftCommonData x714, 0.5 off PlCo.dat, and multiplies it by the victim's
// dmg.x182c_behavior, and re-stales nothing), the push after it. The script runs in Fighter_procAnim (proc link 1),
// every collision after (Fighter_procAttackColl and Fighter_procCollResolve, links 13 and 14), each link's procs in
// GObj order, a slot's Popo before its Nana (HSD_GObjProc_QueueProc). So the table before the hit's frame, which
// factor() reads, is the made factor wherever nothing pushed between the making and the landing. The rule is any
// fighter's. An attack instance's own push between moves the table's factor for every fighter, and beforeOwnAttack
// reads it; a push between that neither the table before the frame nor beforeOwnAttack reads was met only for the Ice
// Climbers, whose two climbers share one queue -- where the other climber lands between, the table holds a push the
// hitbox never saw -- and a fighter's own item landing between, the other way it could come, was not met (the read's
// skeptic). So it is read for the climbers alone. And a throw lets go in its thrower's Anim (ftCo_800DDDE4, reached
// from the throw's Anim callback through ftCo_800DD724 and ftCo_800DE2A8), so Popo's release on the frame Nana's
// window is made comes before her script; Nana's on the frame his is made, after his. Measured by the making-time read
// (wf_1bf49497-71a, .cache/debug/making-time/read/census.mjs; its skeptic's re-count, skeptic/census2.mjs): over the
// 115 four-player games with an Ice Climbers of both collections, 3,235 climber hits graded at the record's instance,
// 25 whose made factor differs from both the table's and beforeOwnAttack's -- 21 fitting it alone, each with the
// other climber's push between (17 Nana's after Popo's landing, 3 Popo's after Nana's, 1 Nana's after Popo's down
// throw's release); 2 the Anim order, Popo's down throw letting go on the frame Nana's window was made (main walk 1294
// f9092, 14 x 0.93; second-set walk 276 f2155, 9 x 0.99); and main walk 2950's two, f6458 Nana's Ice Shot's hammer at
// its made factor in DamageIce, 9 x 1.00 x 0.5, which needs x714 (not built here, nor her specials, which exact damage
// skips), and f6462 her sliding block, not a fighter hit -- and, the skeptic's count, over the 1,191 native-record
// main games without a climber, 164,771 hits, none (hits beside a listed item of their own instance left out by both).
// Measured as built (.cache/debug/making-time/build/, the switch off against on over the 115 games): no table moved;
// exact damage's own made-factor fits 21, the read's 21, every one the record's player; 5 answers moved right to
// right with the same player, from move timing onto exact damage (main walks 1295 f7549, 2949 f8040, 2966 f5218 and
// 3083 f3168, second-set walk 275 f4972), and nothing else, in any harness; no new fit or tie for another player;
// the entries, the KOs and the probe unchanged -- a reading understood, no coverage changed.
const climberMade = () => process.env.SDS_NO_CLIMBER_MADE !== "1";
const ICE_SHOT_ITEM = 106;
const ICE_SHOT_STATES = [341, 342];
const ICE_SHOT_MADE_ON = 7;
const BLIZZARD_ITEM = 107;
const BLIZZARD_MOVE = 21;
const blizzardHurtFrame = () => process.env.SDS_NO_BLIZZARD_HURT_FRAME !== "1";
const halfHitlagOverwrite = () => process.env.SDS_NO_HALF_HITLAG_OVERWRITE !== "1";
const halfDiTurn = () => process.env.SDS_NO_HALF_DI_TURN !== "1";
// Whether a climbers slot's item, first showing on frame j, is Nana's (climberInstances, above).
function madeByNana(game, frame, item, j, prev) {
  if (!climberInstances() || !game.sims.has(`followers${item.owner}`)) return false;
  if (item.typeId === ICE_SHOT_ITEM) {
    const nana = frame?.followers?.[item.owner]?.post;
    return !!nana && ICE_SHOT_STATES.includes(nana.actionStateId) && Math.abs((nana.actionStateCounter ?? -1) - ICE_SHOT_MADE_ON) < 0.01;
  }
  if (item.typeId === BLIZZARD_ITEM) {
    // Where Nana was hurt on j, a hit has already put her in a damage state there, and her move on j says nothing of
    // the puff: read the frame before (23 Nov 2026, blizzard-hurt-frame; SDS_NO_BLIZZARD_HURT_FRAME=1). Counted over
    // every four-player game with an Ice Climbers in both collections (.cache/debug/grade/blizzard/count.mjs,
    // count.txt): 6 of 1,566 puffs first listed on a frame their Nana was hurt on, five with her in Blizzard the
    // frame before and Popo not (main walks 160 f8200, 164 f8508, 446 f3336, 1312 f4241, 2948 f5402: hers, read as
    // Popo's), one with both climbers in it (930 f10322: Popo's, as before). Found by the joined-hit census, sidecar
    // walk 2948 f5406 (OUTSTANDING.md 7a, "A Blizzard puff made as Nana is hit is hers — built").
    const hurt = blizzardHurtFrame() && (frame?.followers?.[item.owner]?.post?.percent ?? 0) > (prev?.followers?.[item.owner]?.post?.percent ?? Infinity);
    const at = hurt ? j - 1 : j;
    const popo = game.sims.get(`players${item.owner}`)?.byFrame.get(at);
    const nana = game.sims.get(`followers${item.owner}`).byFrame.get(at);
    return nana?.moveId === BLIZZARD_MOVE && popo?.moveId !== BLIZZARD_MOVE;
  }
  return false;
}

// Moves whose code calls ft_800892A0: a new attack instance when the state's
// counter starts over. *(Not every one of them, read since, 14 Nov 2026, off doldecomp/melee 2f8eab8 by the review of
// gw-down-tilt, wf_baaec316-998, .cache/debug/gw-build/verify/skeptic-decomp-0/notes.txt: 9 does, doEnter's x21EC,
// callUnk (ftCo_AttackLw3.c), but not a Mr. Game & Watch's, his own 345, whose ftGw_AttackLw3_Enter sets none --
// gw-down-tilt, at renewsOnRestart; 5 does at each wrap of its loop (Attack100Loop_Anim, and ftCo_800D6C60 for his
// 343) *(and so its end, entered on a wrap's frame, is a new instance too: rapid-wrap, at renewsOnWrap)*; 2 only for
// a Pikachu or a Pichu (ftCo_Attack1.c's getMotionFlags setting x21EC to onPkPc21EC), ~~and 2 for
// anyone else (his ftGw_Attack11_Enter too)~~ *and not for anyone else: getMotionFlags' default is Ft_MF_None with no
// x21EC, and his ftGw_Attack11_Enter sets none either (corrected by the rapid-wrap review, wf_41c0c0e4-537, off
// 2f8eab8)*, 3 and 4 call none. The list does no harm there in the data: another's jab
// 1, 44, restarts only through Wait at its animation's end, a renewal the length test would read too -- 20 such over
// every game with a record, each at its windows' total and the record turning (skeptic-decomp-0/restart-keys.txt,
// jab-lengths.txt); 45 has no path into itself; and 46's, through Attack13_IASA, ftCo_Wait_IASA and doAttack13, needs
// x2218_b1, which only set_jab_combo sets and no Attack13 script on the v1.02 disc carries (skeptic-code-2/
// jab-combo.txt) -- no restart of 45, 46 or his 341 seen.)*
const RENEWING_COMMON_MOVES = new Set([2, 3, 4, 5, 9]);
const RENEWING_MOVES = {
  Fox: [18],
  Falco: [18],
  Bowser: [18],
  Jigglypuff: [18],
  "Donkey Kong": [21],
  Marth: [19],
  Roy: [19],
  Yoshi: [19],
  Kirby: [23, 26, 35],
};

/** The move id Melee stales this action state's attack by, or null. */
// yoshi-map (11 Nov 2026; SDS_NO_YOSHI_MAP=1 gives back the gaps): Yoshi's 352 (ftYs_MS_SpecialAirN1_1,
// FtMoveId_SpecialN, 18) and 360 (ftYs_MS_SpecialAirSStart_1, FtMoveId_SpecialS, 19) were missing from the map until
// scripts/extract-decomp-move-ids.mjs read an entry with a comment line before its fields (OUTSTANDING.md 7a, "The 380,
// classified -- read, not built"); the switch reads them as the map did, null, the env asked only on those two states.
export function moveIdOf(characterName, state) {
  if (state < 341) return moveData.common[state] ?? null;
  if ((state === 352 || state === 360) && characterName === "Yoshi" && process.env.SDS_NO_YOSHI_MAP === "1") return null;
  // A Nana's specials stale by the climbers' own move ids (nana-specials; src/framedata.mjs, nanaSpecialName).
  return moveData.characters[characterName === "Nana" && process.env.SDS_NO_NANA_SPECIALS !== "1" ? "Ice Climbers" : characterName]?.[state] ?? null;
}

// Whether a state whose counter starts over from prevCounter begins a new attack.
// Bowser's Fire Breath renews its attack instance by its flames, not by its loop. Read off the decomp
// (ftkoopaspecialn.c at 79b13a3): each flame is made by ftKp_SpecialLw_80134ACC, which counts them modulo 12 and, on the
// first of every twelve, starts a new instance (ft_800892A0) after making it; the count starts at 0 as the breath begins
// (ftKp_SpecialN_Enter_inline, SpecialNStart 341 or SpecialAirNStart 344). A flame takes its owner's attack id and
// instance as it spawns (it_8027B070, it/it_279C.c), and its hit pushes those. The flames come every 3 frames, so a new
// instance every 36, where the table had renewed it each time the breath's 20-frame loop started over: at
// 20260708T175833 the Bowser's flames dealt 2.00, 1.82, then 1.66 from f7408 to f7432 -- two pushes -- where the table
// held a third from f7411, its two flames at f7432 3.04 against the game's 3.32. The replay's own record agrees: the
// Bowser's instanceId there turns over on f7357, f7393 and f7429, the frames his breath's first, thirteenth and
// twenty-fifth flames appear (.cache/debug/breath-instances.mjs). The table still names the flame that landed each hit
// by nearness (projectileOf, below), and at f7432 that is still a flame too many: it gave f7385's hit to the breath's
// first flame and f7396's to an older one, where the record's instances say otherwise -- which flame of a dozen
// touched is not read, so f7432 stays open.
//
// Measured over the whole collection (SDS_EXPERIMENTS=breath-instance,flame-count,hit-state, .cache/full-bfh against
// .cache/full-fin, 21 Oct 2026), every answer compared and each changed one put to its experiment: with the flames'
// count in exact damage it answers 20220408T232004 f2461, an open hit, right, which neither answers alone; alone it
// changes none of the hits read. SDS_NO_BREATH_INSTANCE=1 turns it off.
const breathInstance = () => process.env.SDS_NO_BREATH_INSTANCE !== "1";
const KOOPA_FLAME_ITEM = 100;
// A flame's hitbox lives its first 20 frames: itKoopaFlame_UnkMotion0_Anim (it/kinds/itkoopaflame.c at 79b13a3) counts
// the flame's frames and clears its hitboxes (it_802725D4) once the count passes its attributes' x4_hitbox_lifetime, 20
// off the disc (PlKp.dat article 0, +4; scripts/read-item-scripts.mjs), where the flame itself lasts its x0, 28. So a flame
// vanishing is its life running out, not a hit, and past 20 frames it can have landed nothing. 20260708T175833 f7385: a
// Bowser's breath took a Fox for 2.00, the record naming the instance of the flames 2.5 to 3.2 units from him, and the
// table took the breath's first flame, 28 frames old, vanishing on the frame -- an instance of its own -- and pushed it,
// a Blaster too many for the rest of the breath: 0.76 at f7432 where its flames landed at 0.83. Measured over the whole collection (SDS_EXPERIMENTS=stale-flame-life, .cache/full-sfl against .cache/full-tsw), every
// answer compared: f7432 answered, and seven right answers moved between exact damage, the projectile rule and move
// timing, the same player each, every one a Bowser's in three games; nothing anywhere turned wrong or open.
// SDS_NO_STALE_FLAME_LIFE=1 turns it off.
const FLAME_HITBOX_LIFETIME = 20;
const staleFlameLife = () => process.env.SDS_NO_STALE_FLAME_LIFE !== "1";
// The table's misreadings the punish entries met (read 9 Nov 2026, OUTSTANDING.md 7a, "The KO reading's residue in the
// entries, read", T1-T6; built 10 Nov 2026, 7a, "The stale table's misreadings the entries met, built: T1-T6"), each at
// its site below, each the default with its SDS_NO_* switch. Measured as experiments, arm t2 (the six on) against t0 (the
// defaults at 252062c) over every scored set: nothing turned wrong or open anywhere; 1,474 answers moved between rules,
// the same player each, ~~all but three onto exact damage~~ *1,468 onto exact damage and six off it, three hits each
// counted in the sidecars and the older replays (corrected at the merge's review, 10 Nov 2026: 1,474 counts answers)*
// (those three read in 7a: a fixed push exposing a table error it
// had cancelled, and a game whose table is wrong either way) -- T4 1,346, T2 40, T1 32, T5 30, T3 26, T6 none, no two
// moving the same answer; the table's factor gave the game's damage on 110,011 of 110,450 native-record hits from 109,931
// (scripts/probe-stale-misses.mjs; T4's 80, none lost); and the punish and combo entries' wrong went 436 to 409, none
// broken, every KO the same (.cache/debug/table-fix/).
const nanaRelease = () => process.env.SDS_NO_NANA_RELEASE !== "1";
const holderSharedFreeze = () => process.env.SDS_NO_HOLDER_SHARED_FREEZE !== "1";
const pickDeadItem = () => process.env.SDS_NO_PICK_DEAD_ITEM !== "1";
const reboundSwingPush = () => process.env.SDS_NO_REBOUND_SWING_PUSH !== "1";
const joltSpawnIdentity = () => process.env.SDS_NO_JOLT_SPAWN_IDENTITY !== "1";
const pummelEndRelease = () => process.env.SDS_NO_PUMMEL_END_RELEASE !== "1";
// The residue's one-offs (read and built 10 Nov 2026, OUTSTANDING.md 7a, "The residue's one-offs read: six readings
// of the table built"), each at its site below, each the default with its SDS_NO_* switch. Measured as
// experiments, arm t4 (the six on) against arm t3 (7c0cd2c's defaults with the three Vanish experiments on, which
// 14b1e0a made the defaults) over every scored set: nothing turned wrong or open
// anywhere; 32 answers moved between rules, the same player each, every one onto exact damage -- 15 over the sidecars of
// 668,310, 2 over the main set of 208,513, none over the second set of 53,157, 14 over the older replays of 652,708 and 1
// off their gate of 19,639 (scripts/diff-answers.mjs) -- throw-not-let-go 26 of them alone, nana-own-freeze 4,
// popo-no-landing 2, the other three none; the table's factor gave the game's damage on the same 110,011 of 110,450
// native-record hits, miss for miss (scripts/probe-stale-misses.mjs, uncapped); and the punish and combo entries' wrong
// went 409 to 400 each, of 798,498 and 798,508 over 5,620 games, none broken, every one of 68,720 KOs the same
// (.cache/debug/oneoffs/). Two pairs lean on one another: throw-not-let-go alone took nine of the table's pushes over the
// 115 Ice Climbers games off the record's move and pushed nothing, each a Nana's own forward or up throw's hitbox landing
// on the fighter she threw before it let go, which T1's release reading had booked as her throw by chance and
// nana-own-freeze books as her own landing (throw-not-let-go's note, below); and walk 3066 f6059 wants nana-holder-shared
// and holder-shared-throw together.
const nanaFreezeStands = () => process.env.SDS_NO_NANA_OWN_FREEZE !== "1";
const popoLandedNothing = () => process.env.SDS_NO_POPO_NO_LANDING !== "1";
const nanaHolderFreeze = () => process.env.SDS_NO_NANA_HOLDER_SHARED !== "1";
const holderSharedThrow = () => process.env.SDS_NO_HOLDER_SHARED_THROW !== "1";
const throwNotLetGo = () => process.env.SDS_NO_THROW_NOT_LET_GO !== "1";
const capturedCutRelease = () => process.env.SDS_NO_CAPTURED_CUT !== "1";
// captured-cut's holder test (the merge's review of 1dbb2b3, its finding 1; part of captured-cut since 10 Nov 2026,
// under its switch): captured-cut only where the fighter her lastHitBy names held somebody on the frame before -- in a
// catch or hold (212-217), a throw (219-222), a Donkey Kong's cargo throw (361-368), or with the game's holding bit, the
// decomp's holder flag x221B_b5 (the post-frame's third flag byte, 0x04, as resolveAttacker's holdingSomebody reads it),
// which any captor carries, a command grab's too. The release (ftCo_800DCFD4) runs only in ftCo_8008EC90's holder branch
// (doldecomp/melee master 2f8eab8) *(and there only where the held fighter was not hit herself, her kb_applied zero: at
// 4526 the branch never ran, her holder unhurt; at 2144 it ran, but she was hit too, so it called ftCo_800DE854, the
// transfer, instead -- her holder's slot-1 2 on her, booked under his attack id; inferred from the figures, the check of
// 1425a45)* *(superseded in part, the merge session's review of the landing launch, 10 Nov 2026, its #5: it runs too
// through ftCo_800DD168 (ftCo_Throw.c) for any holder, hit or not -- ftCo_ReleaseItemAndVictim, DamageIce, a Disable or
// Screw Attack hit, DamageSong, Bury, a Barrel, a capture -- which neither holder at 2144 or 4526 entered; and
// ftCo_800DE854 runs only where inlineB1 holds for her, her frame's damage (x1838) under ftCommonData x3C0's 6 or her
// x221C_b0 set (her credited hit her holder's own); at 2144 it holds by the damage, her 2.00, the jab's 4 halved, under
// 6 -- her x221C_b0 unset and her lastHitBy the Sheik's: OUTSTANDING.md 7a)*, so a third fighter who hit her directly
// and traded is no release: walk 2144 f2895 and
// walk 4526 f1850, a Sheik's Jab1 each, both among the 292 frames captured-cut re-booked. Measured as an experiment
// (captured-cut-holder): traced over every game of both collections, off and on (.cache/debug/residue12/
// variant-trace2.mjs into .cache/debug/review-f/cch/), it changes those two frames alone, and on both every push is the
// same move and instance either way (the Sheik's jab, 2, and the frame's other pushes), the frames going back to the
// phantom branch; the two games re-scored off and on moved no answer (146 hits, and 161, 159 and 5 against the
// regenerated record, lastHitBy and off the gate; .cache/debug/review-f/cch/h2/, run on this tree's scripts by absolute
// path) and no entry or KO (final-net-one.mjs *with ONE_EXP=captured-cut-holder over walk 2144 and walk 4526 --records,
// printed only, not kept: 134 and 148 punish and combo entries scored each side, 12 and 13 KOs, none differing*) *(per
// game, and walk 2144 against its native record without --records, it having no sidecar: 134 and 134 entries and 12 KOs
// there, 148 and 148 and 13 at walk 4526 under --records; the merge session's review of the landing launch, 10 Nov
// 2026, its #4)*. Kept as
// the game's reading, on T6's footing. CAPTURED's 229-230
// (CaptureCut, CaptureJump: let go already) and 293-300 (BarrelWait, Bury, DamageSong, DamageBind) have no holder, and
// this test leaves them to the other branches.
const heldSomebody = (post) =>
  !!post &&
  (inRange(post.actionStateId, CATCH_HOLD) ||
    inRange(post.actionStateId, THROWING) ||
    inRange(post.actionStateId, CARGO_THROWING) ||
    (post.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0));
// thrown-body-no-push (thrownBodyNoPush; SDS_NO_THROWN_BODY_NO_PUSH=1 turns it off; the merge session's call on the
// merge review of 1dbb2b3, its finding 5, 10 Nov 2026): a thrown fighter's own hitbox -- a thrown body, DamageFly's
// hitbox 0 of 6, or a back throw's swing, ThrownB's 8 (subaction 263, six throwers; resolveAttacker's swungFromHold) --
// landing whole on a fighter is booked as the table books it and pushes nothing. ftColl_80076ED8 freezes the fighter
// whose hitbox landed and calls ftColl_8007891C(fp0->gobj, ...), fp0 that thrown fighter, so the push and the field's
// write are his own, under his attack id, 1, which plStale skips; only the damage log goes to the thrower,
// x1064_thrownHitbox.x134.owner (doldecomp/melee master 2f8eab8). The record and lastHitBy name the thrower, and the
// thrower's queue takes nothing. That is the whole landing's branch. A tip of the same hitbox (coll_distance under
// ftCommonData x7A8) takes the other, and is the thrower's: ftColl_80076ED8 tip-logs it under the owner and pushes
// nothing then, ftColl_8007AB80 stores the owner as dmg.x1894, and as the victim's dmg.x189C counts out
// ftColl_8007BE3C hands him to ftColl_8007891C, which pushes his attack id and instance as they stand at the half's
// landing -- the phantom branch below books and pushes that half at his live move (phantom-push-live-move). Read off the
// decomp at 2f8eab8 (the build's review, 10 Nov 2026), not measured. The signature cannot take a half: an unheld
// victim's half is 3 or 4, and the flyer's field does not turn on it. The table had no case for the whole landing: it
// went through the general branches under the victim's lastHitBy, the thrower, and the melee branch pushed his state.
// The signature (thrownBodyLanding), every test of it asked: the victim took the body's or the swing's figure alone,
// 6 or 8, halved where held or thrown on the frame before (resolveViaThrownBody's held); a flyer -- not the victim, not
// the thrower's -- in DamageFly (87-91), Thrown (239-242) or cargo-thrown (271-274) on the frame, whose own
// lastAttackLanded turned to 1 on it, or, standing at 1 already, who froze afresh unhurt (a write of 1 over 1 shows no
// turn: ftColl_800763C0 -- see the note below, the merge session's review of 457f26e, its #7. Measured over 192 of the
// census's 194 such landings, .cache/debug/review-tb/r8-flight.mjs: 161
// follow an earlier landing of the same flight, and 31 are a flight's first, the field at 1 since a landing 33 to
// 1,545 frames before, walk 12 f3757 one); holding nobody on the frame before (never a holder hit while he holds:
// heldSomebody); within 30 of the victim (resolveAttacker's THROWN_COLLISION_RADIUS); thrown by the attacker the table
// settled -- throwerOf's walk back from the frame before through the damage states to the Thrown state paired with his
// throw, or the flyer in a Thrown state on the frame paired with his throw on it or the frame before (a throw begun
// inside the frame: walk 2956 f2669, the Fox's swing, and walk 26 f2316); and the thrower showing no landing of his
// own on the frame -- neither slot's field nor count moving, neither frozen afresh unhurt outside a holder's shared
// freeze with the fighter it holds or throws (sharedFreezeIn, in landHits) -- so a landing of his own beside the body
// keeps its push.
// *(Only for the landings the test can see, the merge session's review of 457f26e, 10 Nov 2026, its #1. While the body
// flies, the release has made the flyer his last victim (x2094: ftCo_Thrown.c 204, through ftColl_80076444), and
// ftColl_800764DC clears it only once the flyer has been out of hitstun for x4CC of its steps (ftCo_Damage.c 852) — the
// body's hitbox is usually gone by then, cleared below x1C8's speed in ftCo_DamageFly_Phys; read off doldecomp/melee
// 2f8eab8. So his field and count turn only on a landing on the flyer, and an item or projectile of his
// (ftColl_8007646C), a tip's half pushed to him (ftColl_8007BE3C into ftColl_8007891C), a release he deals another
// fighter, or a melee hit he lands hurt on the frame or frozen in a countdown shows nothing: only the fresh unhurt
// freeze is left to show one, and the rest lose their push here — each only at the figure, on a frame a flyer of his
// within 30 shows a landing elsewhere. T1's blind spot again. Not measured; bounded by the census's record classes
// (truthAt, the record's instance to its first move): over every firing frame with a record none names a move other
// than the throw or his live move on the frame, and the six non-1 live moves read as body landings (walk 352 f5027 a
// Peach plucking, 21; 1973's frames backed by psm-all), so what could still hide is an item spawned under his live
// move, a half, or a release. A narrowing would start by matching the figure to the flyer's kind on k-1 — 6 for a
// DamageFly body, 8 for a ThrownB swing — netted over every game before it is believed.)* *(Corrected at the merge
// session's review of 457f26e, 10 Nov 2026, its #7: ftColl_800763C0 (ft/ft_0763.c, 2f8eab8) writes the field and count
// only where the flyer's last victim (x2094) is empty or this victim — empty, the field 1 and the count 1; this victim,
// the field 1 and the count 0 — and writes nothing where it names any other fighter. So a flyer already at 1 shows no
// turn either way, and for most of the freeze-sign landings because nothing is written: 151 of the 161 that follow an
// earlier landing of the flight follow one on another victim only, 1 to 50 frames before, so its victim very likely
// still in hitstun and x2094 still naming them — inferred, not measured, x2094 not being in the replay. And a gap:
// x2094 clears only in ftColl_800764DC, once the last victim is out of hitstun and their x2098 has run out, and nothing
// on a grab or throw clears it, so a flyer whose field is not 1 — still holding its pre-grab landing's move — writes
// nothing, and shows neither sign, where its x2094 still names another fighter as its body or swing lands on someone
// else; this test (n.lastAttackLanded !== 1 skips it) cannot see that landing, so the table still pushes the thrower's
// state for it. Not counted. A fresh unhurt freeze of a DamageFly or Thrown flyer at any field value would reach it;
// untested, and building it is the merge session's call.)*
// Censused before it was built over every game of both collections, 5,654 (.cache/debug/thrown-nopush/census.mjs into
// out/), counted afresh from a first test of its own, wider than the merge review's census (review-f's thrownpush.mjs,
// 4,247, per flyer and victim; it bounded neither this population nor the signature): 4,606 victims hurt on a frame a
// flyer's field turned to 1 or it froze unhurt at 1, lastHitBy naming another player or, naming nobody, the flyer's
// thrower found; 4,006 with the flyer in DamageFly, a Thrown or a cargo-thrown state; 3,754 holding nobody; 3,703
// thrown by that player; 3,645 at the figure alone, every one within reach; 2,746 with the thrower showing no landing
// of his own (the census asked a fresh unhurt freeze with no shared-freeze pass; the build reaches four more, below).
// Of the 899 the last test leaves, 232 of the 240 printed are the throw's release frame, his field turning to the throw
// as the release lands, whose push the release makes anyway; 6 the thrower's count alone; 2 a holder's shared freeze,
// walk 1301 f2949 and 3066 f6059 (.cache/debug/thrown-nopush/stopF.mjs; review-tb/stopF2.mjs). Of the 2,746, the table
// books the throw move on 2,581, move 1 on 157, another move on 6 and nothing on 2; where a record speaks, the booking
// names its move on 2,730 of 2,734 (and two more book nothing where it names none), the record naming the throw on
// 2,568 and on 168 the thrower's own move on the frame: move 1 on 162 (booked move 1 on 156, nothing on 2, the throw on
// 4 -- the 4 where the booking and the record disagree, walks not located), and on 6 the move he was in, each booked as
// the record names it -- his attack instance as it stands when the body lands, not his throw's. So the booking stands
// as it is (the merge session had asked for the throw move, read off this project's own wording, "the record's move",
// which the census does not bear out past the throw), and only the push goes.
// The census's classes said the table would then move on the 6 alone, a booked throw move being a repeat of the
// release's push; that was an inference, and the trace overturned it (.cache/debug/thrown-nopush/trace.mjs, every
// game's table off and on, each player's queue after every frame somebody was hurt and every booking compared, tr/):
// the bookings are the same everywhere, and 130 players' queues move, one each in 130 games -- 124 a back throw's 54,
// its swing landing before the throw lets go, and the 6, the thrower's next move pushed where the game pushed nothing
// (walks 352 f5027, 1973 f4203, 2955 f470, 3149 f5877, 4056 f1083, the second set's 53 f2090). Of the 124, 119 the
// release repeated -- 107 let go from the throw, 12 on the frame the thrower was hit, his field turning to 54 there --
// and 5 were cut short before they let go, the thrower knocked loose with his field standing, where the game never
// pushes the 54 at all: walks 837, 2138, 3075, 4465 and 4963 (review-tb/q54b.mjs). *(Split, with each one's basis, at
// the merge session's review of 457f26e, 10 Nov 2026, its #6: the thrower's field standing in all five, measured
// (q54b.mjs) — the field alone, which on its own says nothing. Four throwers were knocked loose unhurt into state 78
// (walks 837, 2138, 3075, 4465); at walk 4963 the Mario was hit out of the throw into state 80 by the Falcon's knee
// (5.00 to 23.00). The game pushes no 54 in any of them, read off the decomp (ftCo_8008EC90, 2f8eab8): the thrown
// fighter's frame damage was 6 or more (ftCommonData x3C0) and not her holder's own (x221C_b0 unset), so inlineB1
// fails; with the holder unhurt the held fighter's arm then calls ftCo_800DE2F0, which calls no ftColl_8007891C; with
// the holder hurt neither arm calls ftCo_800DE854, and ftCo_800DCFD4 is reached only for an unhurt held fighter.
// Measured beside it at 4963 f7904: the Jigglypuff's percent rose by exactly 9.00, the knee halved, no throw slot-1 on
// top, her freeze of 9 that electric hit's own; the Mario's field stood at 52, his pummel on her, so his x2094 was
// empty or her and a write would have shown. The 12 "on the frame the thrower was hit" are the ftCo_800DE854 and
// ftCo_800DCFD4 paths, which push under the holder, which is why their fields turn to 54.)* Every one is equal again by
// the game's last hurt frame; 96 differ on one hurt frame alone. With the shared-freeze pass (the build's review) the
// reading fires on 2,750 frames, four more -- walks 1301 f2949, 2956 f2669, 2964 f3622, 3066 f6059 -- and two more
// players' queues move, in 1301 and 2956 (tr2/; 2964's lies inside a span its thrower had already, 3066's is a repeat)
// *(not inside: 2964's P2 moves again at f3622 alone, its first span closed at f1980; the pass adds 51 differing
// player-frames, 1301 P2 27, 2956 P2 23, 2964 P2 one; the merge session's review of 457f26e, its #2)*.
// Re-scored, the 130 games off and on (rescore.sh into rs/), and the four on the final build (rescore2.sh into rs2/):
// nothing turned wrong or open; nine hits moved from move timing onto exact damage, the same player each. The table
// against the game's damage (the uncapped psm-all.mjs off and on): 110,011 to 110,014 of 110,450 native-record hits,
// three misses gone (walk 1973 f4630 and f5346, the second set's 53 f3052) and none new. The entries: none moved.
// OUTSTANDING.md 7a, "A thrown fighter's own hitbox books and pushes nothing".
const thrownBodyNoPush = () => process.env.SDS_NO_THROWN_BODY_NO_PUSH !== "1";
// The body's 6 and the swing's 8, unstaled (attack id 1): resolveAttacker's THROWN_BODY_DAMAGE and swungFromHold's.
const THROWN_BODY_FIGURES = [6, 8];
// Copies of resolveAttacker's THROWN_COLLISION_RADIUS, THROWN_HITBOX_SPEED, THROWN_COLLISION_LOOKBACK and
// THROWN_SPEED_LOOKBACK, kept in step by hand. Their provenance, each (read off a562672 and 7137b4f, which made them,
// at the merge session's question, 10 Nov 2026):
// - the reach, 30 units: *chosen*, not read or measured as a bound -- a562672 took a flyer "in reach" at 30 and
//   measured the rule built on it, not the value; here it never binds: all 3,645 of the census's victims at the figure
//   were within it (census.mjs, out/);
// - the speed, 2.3 a frame: *read off the disc*, ftCommonData x1C8, under which the damage flight clears the thrown
//   hitbox (|x8c_kb_vel| < x1C8 calls ftColl_8007AFF8, ftCo_Damage.c; 7137b4f);
// - the lookback, 30 frames: *chosen*, a562672's "thrown within the last 30 frames", which the speed's walk (7137b4f)
//   carries past while the flyer is at 2.3 or more;
// - the speed walk's cap, 240 frames: *chosen*, a bound 7137b4f set and did not derive. The one flight OUTSTANDING.md
//   2d reads ("What is left in the throw class", a thrown body past the 30-frame edge, 20250420T221846 f4203), a
//   launch of 4.13 a frame, stayed over 2.3 for about 36 frames at 0.051 a frame; at that decay only a launch of about
//   14.5 a frame would stay over 2.3 for 240 (inferred from the arithmetic, not measured).
const THROWN_BODY_REACH = 30;
const THROWN_BODY_SPEED = 2.3;
const THROWN_BODY_LOOKBACK = 30;
const THROWN_BODY_FAST_LOOKBACK = 240;
const DAMAGE_FLY = [87, 91];
// CapturePulledHi to CaptureFoot, a held fighter (resolveAttacker's HELD_LINKED).
const HELD_FOR_BODY = [223, 228];
// Each thrown state's throws (resolveAttacker's PAIRS), a cargo-thrown state's a Donkey Kong's alone (pairHolds there).
const THROW_PAIRS = { 239: [219], 240: [220], 241: [221], 242: [222], 271: [361, 365], 272: [362, 366], 273: [363, 367], 274: [364, 368] };
const DONKEY_KONG_INTERNAL = 3;
function throwPairHolds(thrown, post, follower) {
  const states = THROW_PAIRS[thrown];
  if (!states || !post || !states.includes(post.actionStateId)) return false;
  if (thrown < 271) return true;
  return !follower && (post.internalCharacterId == null || post.internalCharacterId === DONKEY_KONG_INTERNAL);
}
// release-beside-hit (SDS_NO_RELEASE_BESIDE_HIT=1 turns it off): a throw's release pushed under its thrower where
// another fighter's hit took the record on the frame (releaseBesideHit, in landHits).
const releaseBesideHit = () => process.env.SDS_NO_RELEASE_BESIDE_HIT !== "1";
// release-beside-climber (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built";
// SDS_NO_RELEASE_BESIDE_CLIMBER=1 turns it off): release-beside-hit read for a Popo too, whose Nana stands in no
// paired throw. It had asked for a thrower with no Nana, a bound kept from its build with no reason recorded: each
// climber writes only her own field (ftColl_800763C0 on the fighter that landed; x208C is per fighter), and the test
// reads Popo's write alone, so a landing of Nana's cannot show in it. 20261022T193936 f1107 (the second set): a
// Popo's down throw let a Sheik go as a Falco's laser took her, 9.00, the record naming the Falco; his field turned 52
// to 56 and nothing was pushed, so his down smash at f1637 read 0.88 where the game's 0.89 needs the 56.
const releaseBesideClimber = () => process.env.SDS_NO_RELEASE_BESIDE_CLIMBER !== "1";
// nana-captured-release (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built";
// SDS_NO_NANA_CAPTURED_RELEASE=1 turns it off): the captured fighter's release, in the victim loop's last branch,
// read off the climber who held her. The branch read the players slot alone, Popo, though the release is the
// holder's own: ftCo_800DCFD4 books it through ftColl_8007891C under the holder's x2068 and x206C (the captured-cut
// note in landHits), and each climber keeps her own pair, both pushing into the one queue (climbers-both). Read off
// Nana where she held somebody on the frame before (heldSomebody) and Popo did not, her state, field and count the
// T6 and release-field-move tests' too. 20261117T231751 f1946 (the November set): a Nana in CatchAttack, re-entered
// at f1938 under a new instance, was hit by a Marth and let the Jigglypuff she held go for 6.00, her field and count
// standing at (52, 1); the branch read Popo, in a jump (move 1), and pushed nothing, so Popo's forward smash at f2450
// read 0.96 where the game's 0.97 needs her 52.
const nanaCapturedRelease = () => process.env.SDS_NO_NANA_CAPTURED_RELEASE !== "1";
// release-six (SDS_NO_RELEASE_SIX=1 turns it off): a throw's release on a victim the game credits to nobody, lastHitBy
// 6, read as the thrower's where his call shows (in landHits' victim loop, beside releaseBesideHit).
const releaseSix = () => process.env.SDS_NO_RELEASE_SIX !== "1";
// Whether `attacker` threw the flyer `f` (its slot `fg`) whose hitbox landed on frame j (thrownBodyNoPush's note).
function thrownBy(frames, j, f, fg, attacker, playerIndices) {
  const speed = frames[j - 1]?.[fg]?.[f]?.post?.selfInducedSpeeds;
  const back = Math.hypot(speed?.attackX ?? 0, speed?.attackY ?? 0) >= THROWN_BODY_SPEED ? THROWN_BODY_FAST_LOOKBACK : THROWN_BODY_LOOKBACK;
  for (let t = j - 1; t >= j - back; t--) {
    const state = frames[t]?.[fg]?.[f]?.post?.actionStateId;
    if (state == null) break;
    if (THROW_PAIRS[state]) {
      const by = playerIndices.filter((i) => i !== f && GROUPS.some((tg) => throwPairHolds(state, frames[t][tg]?.[i]?.post, tg === "followers")));
      if (by.length === 1 && by[0] === attacker) return true;
      break;
    }
    if (!inRange(state, DAMAGE_STATES)) break;
  }
  const now = frames[j]?.[fg]?.[f]?.post?.actionStateId;
  return !!THROW_PAIRS[now] && GROUPS.some((tg) => [j - 1, j].some((u) => throwPairHolds(now, frames[u]?.[tg]?.[attacker]?.post, tg === "followers")));
}
// A thrown fighter's own hitbox landing on fighter `v` (its slot `group`) on frame j, thrown by `attacker`, who shows no
// landing of his own (thrownBodyNoPush's note). `sharedSlot(g)`: whether the attacker's slot `g` stands in a holder's
// shared freeze with the fighter it holds or throws, which is no landing of his.
function thrownBodyLanding(frames, j, v, group, attacker, playerIndices, sharedSlot = null) {
  const frame = frames[j];
  const prev = frames[j - 1];
  const now = frame?.[group]?.[v]?.post;
  const before = prev?.[group]?.[v]?.post;
  if (!now || !before || attacker == null) return false;
  const held = inRange(before.actionStateId, HELD_FOR_BODY) || THROWN.includes(before.actionStateId);
  const damage = hitDamage(now, before);
  if (!THROWN_BODY_FIGURES.some((d) => Math.abs(damage - d * (held ? 0.5 : 1)) <= 0.011)) return false;
  const freshUnhurt = (n, w) => (n.hitlagRemaining ?? 0) > 0 && !((w.hitlagRemaining ?? 0) > 0 && n.hitlagRemaining < w.hitlagRemaining) && !(hitDamage(n, w) > 0);
  for (const tg of GROUPS) {
    const n = frame[tg]?.[attacker]?.post;
    const w = prev[tg]?.[attacker]?.post;
    if (n && w && (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount || (freshUnhurt(n, w) && !sharedSlot?.(tg)))) return false;
  }
  for (const fg of GROUPS)
    for (const f of playerIndices) {
      if ((fg === group && f === v) || f === attacker) continue;
      const n = frame[fg]?.[f]?.post;
      const w = prev[fg]?.[f]?.post;
      if (!n || !w || n.lastAttackLanded !== 1 || (w.lastAttackLanded === 1 && !freshUnhurt(n, w))) continue;
      if (!(inRange(n.actionStateId, DAMAGE_FLY) || THROWN.includes(n.actionStateId) || inRange(n.actionStateId, CARGO_THROWN))) continue;
      if (heldSomebody(w)) continue;
      if (Math.hypot(n.positionX - now.positionX, n.positionY - now.positionY) > THROWN_BODY_REACH) continue;
      if (thrownBy(frames, j, f, fg, attacker, playerIndices)) return true;
    }
  return false;
}
// T3 (pickDeadItem): the projectile pick passes over a Sheik's Vanish ~~14~~ *13 (vanishHitboxFrames, below; corrected
// at the merge's review, 10 Nov 2026)* or more frames into its timer (its one hitbox made on frame 0 and ~~cleared on
// 14~~ *cleared in its 13th Anim, below*, PlSk.dat article 2; its timer 80 as first listed -- resolveAttacker's
// VANISH_HITBOX_FRAMES and VANISH_TIMER). Tried with it in arm t1 (9 Nov 2026) and dropped (10 Nov 2026; ~~"arm t1,
// 10 Nov 2026"~~, corrected at the merge's review: arm t1 ran on 9 Nov): a Peach's turnip listed on
// both frames and not in state 1 on the hit frame, as every turnip that hits goes to state 1 (itPeachTurnip_Logic56_
// DmgDealt, as resolveAttacker's turnip signatures read it; doldecomp/melee master 2f8eab8) -- but 20220615T220132 (walk 4512) f10010's turnip landed,
// the record naming its own instance (3121), and stood in state 2 on the hit frame and after; the pick passed it over
// for the pull Peach stood in, which makes no hitbox, and three of her later hits left exact damage for move timing
// (.cache/debug/table-fix/list-switch.mjs, trace-diff.mjs). The signatures' own count allowed for it: 386 of 388 at 2 to 1.
// Alone, as built, it moved 26 answers, all onto exact damage.
const VANISH_ITEM = 85;
const VANISH_TIMER_START = 80;
// pick-vanish-reach (6 Dec 2026; OUTSTANDING.md 7a, "The November set's stale rows, read"; SDS_NO_PICK_VANISH_REACH=1
// turns it off): a Vanish listed past the pick's PROJECTILE_RADIUS but within VANISH_REACH of the victim's feet is
// admitted, measured from the victim's feet on the hit frame as the resolver measures it, where its owner's call to
// the up special, 20, shows on the frame -- the resolver's vanishLanded reading
// (its VANISH_REACH, 35, the residue investigation's bound, not read off the game; kept here by hand), its hitbox's
// 13 frames already asked by pickDeadItem. 20261104T130953 f8912 (the November set): a Sheik on the ledge, her Vanish
// listed 25.8 from her teammate Marth's feet as he rose into it, took him for 12.00, her field turning 13 to 20; the
// pick found nothing within 25, the melee branch read her CliffCatch, move 1, and nothing was pushed, so her next two
// hits read too stale.
const pickVanishReach = () => process.env.SDS_NO_PICK_VANISH_REACH !== "1";
const PICK_VANISH_REACH = 35;
const VANISH_MOVE = 20;
// release-field-move (6 Dec 2026; OUTSTANDING.md 7a, "The November set's stale rows, read";
// SDS_NO_RELEASE_FIELD_MOVE=1 turns it off): T6's other side. Where a captured fighter's release comes from a holder in
// a hold on the frame before whose field turns on the release frame to a move above 1 other than the frame before's
// state's, the release went out under that move -- a state he entered inside the frame, ahead of the hit that knocked
// him loose, which his post never shows -- and is pushed so, under an instance of its own. 20261103T141006 f3906 (the
// November set): a Sheik in CatchWait (216, move 1) on f3905, hit on f3906 by a Marth's neutral aerial into DamageN3,
// the Marth she held let go for 6.00, her field turning 12 to 52, the pummel's; the branch pushed nothing (move 1),
// and her forward aerial at f4915 read 0.96 where the game's 0.97 needs the 52.
const releaseFieldMove = () => process.env.SDS_NO_RELEASE_FIELD_MOVE !== "1";
// nana-held-pummel (6 Dec 2026; OUTSTANDING.md 7a, "The November set's stale rows, read"; SDS_NO_NANA_HELD_PUMMEL=1
// turns it off): a broken hit on a Nana -- her lastHitBy names no player -- is no longer passed over where she was held
// on the frame before and exactly one players slot stands in CatchAttack (217), frozen afresh, his call to the state's
// move showing: his pummel, read on as any landing of his. The broken path asks the resolver for a players slot alone
// (resolveBroken), so a hit on a Nana whose record reads 6 was dropped at the gate. (Why it reads 6, read 7 Dec 2026:
// every branch of ftCo_8008EC90 that keeps a held fighter held ends in ftCommon_800804FC, which writes 6 for a fighter
// on the ground, and the low hold, 226-228, is on the ground -- any fighter's, a Nana's no different; OUTSTANDING.md 7a,
// "Two readings left unread, read".) 20261105T163326 f5982 (the November
// set): a Marth's pummel took a held Nana for 3.00, his field turning 14 to 52 and his freeze 4, her lastHitBy 6; the
// table pushed nothing, and his forward aerials at f6302 and f6902 read 0.93 and 0.91 where the game's 0.94 and 0.92
// need the 52.
const nanaHeldPummel = () => process.env.SDS_NO_NANA_HELD_PUMMEL !== "1";
// nana-pummel-unseen (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built";
// SDS_NO_NANA_PUMMEL_UNSEEN=1 turns it off): nana-held-pummel's pummeler also where his call is one that writes
// nothing -- his field already the pummel's move and his count 1 on both frames, the values ftColl_800763C0 writes
// where his last victim (x2094) is empty, as it is once a held fighter has been out of hitstun for x4CC (2) of his
// steps -- and the held Nana's damage is the pummel's figure at the table's factor, whole (a pummel is the holder's
// own hit, not halved). 20261001T213841 (the second set): a Sheik's pummel took a held Nana for 3.00 at f193, her
// field turning 15 to 52, and again for 2.73 (3 at 0.91, the first's push) at f220 under a new record instance (162
// over 148), her field and count standing at 52 and 1; the table pushed the first alone, and her back aerial at f803
// read 0.98 where the game's 0.99 needs the second 52.
const nanaPummelUnseen = () => process.env.SDS_NO_NANA_PUMMEL_UNSEEN !== "1";
// turned-boomerang (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built";
// SDS_NO_TURNED_BOOMERANG=1 turns it off): the shot rule's second hit also where the shot is a Link's or Young Link's
// boomerang (It_Kind 60, 61), which its landing does not destroy but turns home, its state 1 or 2 to 3 (the 13 hits by
// the record the resolver's BOOMERANG_DAMAGE note reads, scripts/probe-boomerang.mjs over every scoreable replay, 16
// Oct 2026, each turned so; ~~whether every landing turns it is not read off the decomp~~ read 7 Dec 2026: its
// dmg_dealt callback, it_802A1F08, enters state 3 from 1 or 2 through it_802A19E0 -- and so do its clank, absorb and
// shield callbacks, its own flight once its speed falls under attrs x18 and a stage surface met too square
// (itlinkboomerang.c, it_3F2F.c at doldecomp cf1955f), so the turn is a landing's sign, not its proof, and the written
// call and the hurt fighter beside carry the rest; OUTSTANDING.md 7a, "Two readings left unread, read") and keeps listed, so neither the gone shots nor
// a bounce see it. Asked on a written call to the boomerang's move, his boomerang listed on both frames and so turned
// on this one, made under that move and not thrown from the hand, within VANISHED_PROJECTILE_RADIUS of a fighter hurt
// on the frame whoever the record credits -- the block is reached only where nothing of his was pushed on the frame,
// so a credit to him is a landing of his that pushed nothing, a hit of attack id 1. His field is written to the
// boomerang's move only by an item landing (ftColl_80078998 to ftColl_8007646C; the side special's own states make
// no hitbox, the disc tables), so the written call says a boomerang of that move landed; the radius only names which.
// 20261014T155447 f9834 (the second set): a Young Link's bomb, released in no move, and his boomerang, turning 2 to 3,
// took a Mario together, 8.44 = 2 + 7 x 0.92, the record crediting him and the table booking the bomb, which pushes
// nothing; his field turned 1 to 19 and nothing was pushed for him, so his down aerial at f10089 read 0.94 where the
// game's 0.95 needs the 19.
const turnedBoomerang = () => process.env.SDS_NO_TURNED_BOOMERANG !== "1";
const BOOMERANG_ITEM_TYPES = new Set([60, 61]);
const BOOMERANG_HOME_STATE = 3;
const VANISH_HITBOX_FRAMES = 13;
// ~~14~~ (superseded 10 Nov 2026): the hitbox is cleared in the Vanish's 13th Anim, not its 14th (the merge review of
// T1-T6, its finding 9; the default since 10 Nov 2026, SDS_NO_VANISH_CLEAR_13=1 restoring the 14, here and in
// resolveAttacker's two windows). it_802799E4 subtracts the frame's step from the script's timer before it runs
// a command, so a command at walk frame N runs in the item's Anim N - 1 (the 8 Nov reading of the Bob-omb and the
// Links' bombs), and the clear at walk 14 runs in Anim 13, the Anim that takes the lifetimer to 67, before that frame's
// collisions (Item_80269528 at priority 1, Fighter_procAttackColl at 13; Command_01 the wait; doldecomp/melee master
// 2f8eab8, as the review read it). So the hitbox is out at listings 80 to 68, ages 0 to 12. Measured by the record
// (.cache/debug/vanish13/census.mjs, census-40.txt): over 3,089 games with a record, 2,040 Vanish landings the record
// confirms -- the owner's field turning to 20 or his count rising on it, the record's instance his up special's, a
// Vanish of his within 40 of the victim -- every one with a Vanish of his aged 12 or under within reach (22 at 12) and
// none with only an older one. The 14 was the disc script's walk frame read as an age.
// Measured as three experiments (vanish-hitbox-13 here, vanish-reach-13 and vanish-tip-13 in resolveAttacker), arm t3
// (all three on) against arm t2 over every scored set -- t2 ~~the six as first built~~ *the six as built (T2's window,
// T3 without the turnip clause; not arm t1's first forms)*, before the review's T1 guard and
// T3 hit-frame age; t3 7c0cd2c's defaults, both included, with the three on, so the answer net covers those two
// corrections as well -- not one answer moved: 668,310 over the sidecars, 208,513 over the main set, 53,157 over the
// second set, 652,708 over the older replays and 19,639 off their gate (scripts/diff-answers.mjs). The table's factor
// gave the game's damage on the same 110,011 of 110,450 native-record hits, miss for miss
// (scripts/probe-stale-misses.mjs, uncapped). The punish and combo entries stood at 409 wrong of 798,498 and 798,508,
// every KO the same, with the table's experiment, vanish-hitbox-13, turned: the resolver's two experiments were read
// once at load through its EXPERIMENTS set, so that net, off then on in one process, did not turn them, and they are
// inferred unmoved there because no answer moved (.cache/debug/vanish13/final-net-v13.mjs). The experiments are gone:
// vanishHitboxFrames, below and in resolveAttacker, reads SDS_NO_VANISH_CLEAR_13 on every call, so a net that turns the
// switch in one process turns all three windows. Made the default at the merge session's ruling: it measures equal, and is kept as the game's
// figure, read off the decomp and confirmed by the record -- an exception to the ablation rule on the same footing as
// T6 (OUTSTANDING.md 7a, "The Vanish's window, a frame narrower").
const vanishHitboxFrames = () => (process.env.SDS_NO_VANISH_CLEAR_13 === "1" ? 14 : VANISH_HITBOX_FRAMES);
// T5 (joltSpawnIdentity): a Thunder Jolt's second article (It_Kind_Pikachu_TJolt_Air 90, Pichu's 92, Kirby's copies
// 148 and 150; it/forward.h) is spawned on the first's contact with a stage line, its owner the parent
// (itPikachutjoltground_UnkMotion0_Coll to it_802B4224; every decomp read in T1-T6, doldecomp/melee master 2f8eab8,
// unchanged since 5 Nov 2026), so it takes his identity on that frame: no lookback. Alone it
// moved 30 answers, all onto exact damage.
const JOLT_SECOND_ARTICLES = new Set([90, 92, 148, 150]);
// jolt-contact (20 Nov 2026; OUTSTANDING.md 7a, "A Thunder Jolt's contact lands under its owner's identity -- built";
// SDS_NO_JOLT_CONTACT=1 turns it off): a landing the pick books to a Thunder Jolt's first article
// (It_Kind_Pikachu_TJolt_Ground 89, Pichu's 91, Kirby's copies 147 and 149) on the frame it turns from state 0 to 1 is
// the second article's, made in the first's contact callback on that frame and landing inside it:
// itPikachutjoltground_UnkMotion0_Coll sets its state 1, clears its own hitboxes (it_802725D4), so no landing of the
// frame is its own, and spawns kind + 1 through it_802B4224 with the first's owner as parent, and Item_80268B18 ->
// Item_8026862C -> Item_80267130 -> it_8027B0C4 -> it_8027B070 copies the fighter's x2068_attackID and attack instance
// as they stand (doldecomp/melee 2f8eab8, read in code; Pichu's and the copies too, it_3F2F.c mapping all four ground
// kinds to it_803F7190 and it_802B3554 switching on all four). The second article is destroyed as it deals damage, and
// is never listed (T5's observation, below). The items' collision step (Item_80269978, priority 5) runs after the
// fighters' Anim, input and update and before their map, grab, attack and collision steps (Fighter_procMap 6 to
// Fighter_procCollResolve 14), and the post is written after all of them, so the identity copied is the owner's row on
// the frame, or the frame before's where his state changed on this frame into a damage or captured state, a hit or a
// catch later in it (inferred from the step order, never met; a clank, a landing or a ledge catch after the items' step
// is not read). It pushes that pair, nothing where its move is 1, and the second landing of his beside it is pushed as
// beside any item; secondPushOf reads a contacting jolt the same way (joltContactPair). Where the second article is
// listed on the frame the pick's reading stands, and where the owner has no row, a fighter asleep with his post left
// out (Sleep's move 1), nothing is pushed (the build's record check, wf_07fb9d66-04c). Main walk 2211 f4259: a
// Pikachu's jolt made at f4197 met the stage beside P2 as he lay in DamageN3 (80, hit at f4247), and the record names
// his instance of the frame, 1249, not the jolt's 1224, his field turning to 1: the game, his row's move 1, pushed
// nothing, where the table had pushed the jolt's 18, one push too many, so his down smash at f4350-f4380 read 0.92 and
// then 0.84 where the game's was 0.91 and then 0.83 (the making-time read's completeness critic). Older walk 3734
// f7384, a Pikachu dashing (20), his field turning 16 to 1, the record naming his instance of the frame: the same, the
// table's 18 a push the game never made. These are T5's two cases "the pick misread", recorded there as not built.
// Counted before it was built (.cache/debug/t2211/contact.mjs; k-main.json, k-second.json, the 71 native-record
// four-player games with a Pikachu, a Pichu or a Kirby; k-old.json, the 135 older ones with a sidecar record, grafted):
// over the 71 one landing on such a frame, 2211 f4259; over the 135 two, 3734 f7384 and walk 142 f3858, a Pikachu still
// in the Neutral B that made the jolt, his instance of the frame the jolt's own (1006), the pair pushed the same as
// before; on all three the record names the owner's instance of the frame.
const JOLT_FIRST_ARTICLES = new Set([89, 91, 147, 149]);
const joltContact = () => process.env.SDS_NO_JOLT_CONTACT !== "1";
// T2 (holderSharedFreeze) and T6 (pummelEndRelease): the grab's states from the catch to the pummel, and the pummel.
const CATCH_HOLD = [212, 217];
const PUMMEL_STATE = 217;
// second-hit-holder-shared (SDS_NO_SECOND_HIT_HOLDER_SHARED=1 turns it off): the second-hit rule's holder test,
// heldShares, in landHits. A held fighter hit for less than ftCommonData x3C0's 6 in a frame (read off the disc,
// scripts/read-ftcommondata.mjs, "the holder transfer") stays held (inlineB1, ftCo_Damage.c), and only then does her
// unhurt holder take the shared freeze.
const secondHitHolderShared = () => process.env.SDS_NO_SECOND_HIT_HOLDER_SHARED !== "1";
// held-throw-start (19 Nov 2026; OUTSTANDING.md 7a, "A throw's hitbox read from its window's start in heldShares --
// built"; SDS_NO_HELD_THROW_START=1 turns it off): heldShares reads a throw's hitbox out from its window's start, not a
// frame before it. A throw's create runs in its script when the timer the wait before it set runs out (Command_02,
// lbcommand.c, ftAction_80073240; doldecomp/melee 2f8eab8, read in code): at a whole rate on the frame the counter
// reaches the create's frame and not before, at a fractional one where the float32 timer says, which the counter can
// miss by a residue (resolveAttacker's throwFiresNow reads the timer for that reason). So at start - 1 no hitbox of the
// throw is out, and his freeze there is ftCo_8008EC90's shared one, no landing. The lower margin was built in with the
// test, as sharedFreezeIn's was, and never measured against its absence. Measured since (the making-time read's throw
// investigators, wf_c55764c9-be9, .cache/debug/making-gen/verify/): over the 1,500 native-record four-player games, of
// the 3,518 hits the record gives a thrower in a throw with windows, not the release (his throw's hitboxes, or a Fox's
// or Falco's shots), 3,035 fall inside a window, 302 in (end, end + 1], 181 past it or between windows (not read here)
// and none under a window's start (skeptic-throw-T1/landings.mjs, tally-land.txt). Of the 945 frames that pass a
// scratch re-reading of the test's other gates (throw/scan.mjs, scan-tally.txt; the table not walked), the lower margin
// decides it on 4, each a striker's hit under 6 on the thrown fighter, her record the striker's, his field turning to
// the throw 3-4 frames on (main walks 1757 f5166, 2245 f2600, 2070 f174, 2757 f2413). The table, walked there, pushed
// the throw's move where the game did not, and the throw's landing 3-4 frames on misses at the plain factor, fitted by
// beforeOwnAttack alone (skeptic-throw-T1/table-shipped.txt): 1757 f5170 a 4 at 0.91, 3.64, where the game dealt 4.000;
// 2245 f2604 1.70 for 1.86; 2070 f177 1.82 for 2; 2757 f2416 4.55 for 5. The upper margin, kept as shipped, turns the
// scratch reading's answer on 3 frames (main 2001 f4137 and f4210, second-set 153 f5831), the record naming the thrower
// on each, a real landing at a fractional counter; the second-hit rule passes over a player the frame's pushes already
// hold (read in code, not traced on these frames), so the margin is not asked there. The game's bound there is counter
// < end + 1, read, not built: the shipped <= end + 1 admits a whole counter of exactly end + 1, after the clear, and
// none of the 945 sits there. sharedFreezeIn's own margin, the same, is left as built: over the 115 games with an Ice
// Climbers of both sets, the record or not, 19 frames pass a scratch re-reading of its gates and the margin decides
// none (held-window/scan-shared.mjs).
const heldThrowStart = () => process.env.SDS_NO_HELD_THROW_START !== "1";
// transfer-beside-hit (SDS_NO_TRANSFER_BESIDE_HIT=1 turns it off): a holder's transfer pushed where a striker's hit on
// the fighter he holds took the record (transferLanded, in landHits).
const transferBesideHit = () => process.env.SDS_NO_TRANSFER_BESIDE_HIT !== "1";
// own-second-landing (SDS_NO_OWN_SECOND_LANDING=1 turns it off): a second landing of the credited attacker on the same
// victim on the frame, under another key, pushed beside the first (secondOwnLanding, in landHits' victim loop).
const ownSecondLanding = () => process.env.SDS_NO_OWN_SECOND_LANDING !== "1";
// zero-damage-landing (SDS_NO_ZERO_DAMAGE_LANDING=1 turns it off): a landing of a hitbox of damage 0 pushed, on a frame
// nobody need be hurt on (zeroLandings, asked ahead of landHits' fast path).
const zeroDamageLanding = () => process.env.SDS_NO_ZERO_DAMAGE_LANDING !== "1";
// stale-sung-attacker (SDS_NO_STALE_SUNG_ATTACKER=1 turns it off): an attacker newly in DamageSong, put to sleep as his
// own hit lands, read as knocked, his swing of the frame before pushed (knockedNow, in landHits).
const staleSungAttacker = () => process.env.SDS_NO_STALE_SUNG_ATTACKER !== "1";
const DAMAGE_SONG = 297;
// hurt-field-melee (4 Dec 2026; OUTSTANDING.md 7a, "An attacker's field turned to his swing as he is hurt names the
// swing over his item -- built"; SDS_NO_HURT_FIELD_MELEE=1 turns it off): an attacker hurt on the frame his hit lands freezes for
// the hit on him, so the projectile pick is asked; where his field turned on the frame to the move of his state the
// frame before, a move no item the pick names was made under, and nobody else he is credited with was hurt on it, the
// landing is that move's, read by the melee branch at the frame before (knockedNow), not the item's. ftColl_800763C0 writes
// the field beside a push of the landing's own move id, so a turn to his swing's move says the swing landed. Main walk
// 2679 f4111: a Samus knocked out of her up tilt (56, move 8) as it took P2 for 12.00, her field turning 18 to 8; the
// table booked her missile spawned at f4079 (move 19), and her up tilt read 1.00 at f4208 and 0.92 at f6153 and f6160
// where the game's were 0.91, 0.85 and 0.85 -- the up tilt in the missile's place gives all three (the probe's
// smash grading's run, .cache/debug/improvements/stale-probe/samus.mjs).
const hurtFieldMelee = () => process.env.SDS_NO_HURT_FIELD_MELEE !== "1";
// stale-hurt-in-place (13 Nov 2026; OUTSTANDING.md 7a, "An attacker hurt with no reaction lands from the state he
// entered -- built"; SDS_NO_HURT_IN_PLACE=1 turns it off): an attacker hurt on the frame but not knocked, whose field
// turned on it to the move of a state he entered on it, read at that state rather than the frame before's (inPlace, in
// landHits).
const hurtInPlace = () => process.env.SDS_NO_HURT_IN_PLACE !== "1";
// knocked-tipper-half (14 Nov 2026; OUTSTANDING.md 7a, "A knocked tipper's half read by slot order -- built";
// SDS_NO_KNOCKED_TIPPER_HALF=1 turns it off): a phantom's half whose tipper is hurt or knocked on its frame, read at
// the landing frame where his slot comes before the victim's. Read off doldecomp/melee 2f8eab8, in code: the half is
// pushed in the victim's own Fighter_procCollResolve (proc link 14) as her dmg.x189C counts out, through
// ftColl_8007BE3C and ftColl_8007891C, whose plStale_UpdateStaleMovesFromFighter reads the tipper's x2068 and x206C as
// they stand then (ft/fighter.c, ft/ftcoll.c, pl/plstale.c) -- an item's tip goes instead to ftColl_80078998, which
// pushes the item's own pair and never reads its owner's x2068; every fighter's procCollResolve runs in GObj order
// (HSD_GObj_RunProcs running every link-13 collision before any link-14 resolve), the slots made in port order
// (fn_8016E2BC), a slot's Popo before its Nana (Player_80031AD0), each made once and never again at a respawn
// (Fighter_Spawn on the same gobj), every fighter made at priority 0 (Fighter_Create) and CreateGObj's where 0
// appending after every gobj of equal priority (gobj_first_lower_prio, gobjplink.c), HSD_GObjProc_QueueProc keeping a
// link's procs in that order -- nothing found that reorders a fighter's gobj during a game (inferred from a code
// search, the build's review); and a hit's reaction moves its victim into a damage state in his own procCollResolve,
// Fighter_ChangeMotionState writing x2068 (ft_800890D0) as it enters -- move id 1 for a damage state and DamageSong
// alike (FtMoveId_Default). So where the tipper's slot comes first his own resolve has run, and the half reads the
// state it left him in, which his post on the landing frame shows (a damage state's 1, pushing nothing, where he was
// knocked; for a tipper hurt but not knocked, his own state either way); where the victim's comes first, the state
// before his knock, which the frame before's post stands for, as the table already read it. Measured by the singles
// review's reading (wf_3d98560f-70e, .cache/debug/pairs-followup/kind2/v2-1/: halfscan.mjs, strict.mjs,
// hs-native-summary.txt, hs-old-summary.txt) over every doubles game, 1,500 native-record and 4,159 older (18 of them
// ending at or before frame 0, with no hits): of the 8 halves by the game's own clock (halfNow, in landHits) whose
// tipper was hurt or knocked on the frame, 4 tell the order apart by the tipper's field, 2 each way, and slot order
// predicts all 4 -- main walk 2009 f7887 and older 3089 f7118, the victim first, the frame before's move called (3089's
// later forward aerials, f7794 5.32 = 7 x 0.76 and f8450 8.16 = 12 x 0.68, fitting only with that push, 0.81 and 0.72
// without, re-derived on the build's tree alone by its grader: .cache/debug/v2-1-build/verify/grader/out/
// later-3089.txt); second-set walk 72 f8362 and older 4623 f4589, the tipper first, his field turning to 1, where the
// table had pushed the frame before's move. Of the other four, main walk 1986 f4572 ~~and second-set walk 320 f6289
// are~~ *is* silent, 2141 f8916 the same either way (its frame before's move 1), and older 1608 f1946 is an item's
// half, a Falco's laser, its field's 18 the laser's own write (ftColl_8007646C; the build's review,
// verify/adversarial/look-1608.txt) *-- and second-set walk 320 f6289 another, a Falco's laser (spawn 73, instance
// 1902) tipping at f6286, gone by f6288, D 1.00 = 0.5 x (int) 2.34 by the item tip's path, not a silent fighter's tip
// (the merge session's review of V2-1, wf_0ca107f3-d2f; .cache/debug/v2-1-build/look-320.txt)*. As built it fires 3
// times over every replay of both collections, record or blinded, all in the melee branch (halfFirst): 1986 f4572,
// 4623 f4589 and 72 f8362; the phantom branch's tipFirst never (the build's grader, verify/grader/out/sum.txt) -- the
// reading's 98 phantom-branch halves with a hurt or knocked tipper, 53 of them tipper first, all fail its clock
// (~~the build's grader, verify/grader/out/sum.txt~~ *.cache/debug/pairs-followup/kind2/v2-1/strict.json by its
// notes, 69 main and 29 second-set, every one "no tip freeze counting out on L": the merge session's review*). Not
// read (the build's review, none met *but the item's half*): a holder knocked loose by a hit on the fighter he holds
// changes state in her resolve (ftCo_8008EC90, through ftCo_800DCE34 or ftCo_800DE2F0, ftCo_Damage.c), so his order
// is hers, not his own; a tip's freeze broken before the frame -- a knockback hit zeroing x189C (fighter.c) or a later
// tip resetting it -- which halfNow, as strict.mjs before it, does not ask; and an item's half reaching the melee
// branch, which has no item test like the phantom branch's tipItemBeside (1608 f1946 routed right only because the
// laser was listed) *-- met at second-set walk 320 f6289, the laser no longer listed: the table read the Falco's
// Catch (212) as move 1 and booked move 1 against the record's laser (18), its queue right only because the laser's
// pair was already queued by its whole hit at f6288 (the merge session's review); queued as a build of its own, built
// since, 14 Nov 2026: melee-item-half, below*. And
// the phantom branch's tipKnocked, before this, asks no sung test, so a sung tipper is read at the frame there in
// either order (the review; not this build's).
const knockedTipperHalf = () => process.env.SDS_NO_KNOCKED_TIPPER_HALF !== "1";
const slotRank = (group, p) => 2 * p + (group === "followers" ? 1 : 0);
// melee-item-half (14 Nov 2026; OUTSTANDING.md 7a, "An item's half in the melee branch pushes the item's own -- built";
// SDS_NO_MELEE_ITEM_HALF=1 turns it off): a half by its own clock (halfStartOf, in landHits) reaching the melee branch
// -- the victim or the tipper frozen afresh on the landing frame -- whose tip was an item's is booked as the item's,
// and pushed under the item's own attack id and instance while the item lives. Read off doldecomp/melee 2f8eab8 (the
// build's review, wf_ad06aa83-584): ftColl_8007BE3C, run from the victim's procCollResolve as her x189C counts out,
// switches on what the tip stored (x1894): a fighter to ftColl_8007891C, an item to ftColl_80078998, whose
// plStale_UpdateStaleMovesFromItem pushes the item's xD88 and xD8C as they stand then -- set at its spawn by
// it_8027B0C4 (it_8027B070 off a fighter parent), re-stamped by every release from the hand (it_80273F34), reset by
// it_8027B1F4, renewed by it_8027B330, left alone by a reflection -- onto its owner's table then. And only while the
// item stands: Item_8026A8EC sets its owner to NULL before HSD_GObjFree, and HSD_ObjFree writes the free-list link over
// the GObj's classifier, so an item freed before its half lands is neither, and the game pushes nothing, unless a GObj
// made between the free and the landing took its slot (HSD_ObjAlloc takes the last freed first, one pool for every
// GObj), whose class then decides (inferred from the code, not measured; the phantom branch's gone Illusions at main
// walks 664 f3589 and 1551 f5296 fit it, their later factors fitting no push). So the build pushes the item's pair
// where the item is listed on the landing frame, and books it with nothing pushed (bookOnly) where it is gone -- the
// booking following the record's credit, the push the game's queue (the merge session's ruling at knocked-tipper-half);
// an item listed on the frame before and gone on this one is read so too, its destruction's order inside the frame
// against the victim's procCollResolve not read. The item: the tipper's nearest not a weapon nor a prop within
// VANISHED_PROJECTILE_RADIUS of the victim on the tip's frame or the one before (the phantom branch's tipItemBeside),
// passing over the pick's item-alone tests at the tip (an arrow or needle not flying, a missile gone off, an item held
// in the hand, read at each listing with no first-listing exception; the pick's Vanish-age and Bowser-flame-age tests
// not asked), not thrown, released or dropped (the pick's other cases), its spawn move not 1 -- inferred by nearness:
// the game stores the frame's largest-knockback tip, not the nearest. The tip read as the item's only where it is the
// tipper's (the victim's lastHitBy there his, or 6), he had no Nana on the landing frame, the tip's or the one before,
// and no hit window of his was out on the tip's frame or the one before, nor at the one before's state one frame on
// (boxOutAt). Measured (.cache/debug/item-half/: a logging copy, census.mjs, over every four-player game of both
// collections, 5,654, against the record; tally.cjs, features.mjs, features.txt): every half by the game's own clock
// the melee branch meets, 12, and every landing the phantom branch books, 2,254, 1,265 of them halves by the clock. The
// melee branch's 12: the record crediting the tipper on 11 and an item on 1, second-set walk 320 f6289, a Falco's laser
// that tipped the Sheik at f6286 and was freed at f6288 by its whole hit on his teammate the Captain Falcon (2.34),
// while he stood in Catch -- where the table read his Catch, move 1, booking 1 against the record's laser; of the 2
// with an item of his near, the item's had no window of his out, the tipper's (second-set walk 138 f3433, a forward
// tilt) one. Over the phantom branch's halves by the clock with an item near, 36, the same test is clean: the 21 with
// no window out every one the item's, of the 15 with one, the tipper 13 and the item 2 (a Peach's parasol) -- that
// branch keeps its reading for now (tipItemBeside, below), a candidate to build *(built since, 21 Nov 2026:
// phantom-item-half, below)*. Over every half by the clock of every
// game the project holds, the gate opens on two: older main walk 1608 f1946, which the projectile pick takes first, its
// laser still listed, and 320 (the review's critic, verify/critic/blind-superset*.txt).
const meleeItemHalf = () => process.env.SDS_NO_MELEE_ITEM_HALF !== "1";
// phantom-item-half (21 Nov 2026; OUTSTANDING.md 7a, "An item's half in the phantom branch pushes the item's own --
// built"; SDS_NO_PHANTOM_ITEM_HALF=1 turns it off): melee-item-half's reading asked in the phantom branch too, where an
// item of the tipper's lay beside the victim at the freeze's start (tipItemBeside, which pushed the tipper's state
// there, `then`): a half by its own clock whose tip was an item of his and not his own hitbox (itemHalfOf, the gate and
// the search melee-item-half asks) is the item's -- ftColl_8007BE3C hands what the tip stored, an item, to
// ftColl_80078998, which pushes the item's xD88 and xD8C as they stand when the half lands, and nothing for an item
// freed before then unless a GObj made in between took its slot (doldecomp/melee 2f8eab8, read for melee-item-half and
// its two reviews and again for this, wf_11da801b-1f3, .cache/debug/pih/read-result.json) -- pushed under the item's
// own spawn move and instance while it stands, booked with nothing pushed where it is gone. Where no item passes the
// search, the shipped reading stands, `then`. tipItemBeside is asked wherever this is on, phantom-push-live-move's
// switch aside. Not built, never met among the firings: a climber's tipper with a Nana posted (the gate, as
// melee-item-half's), whose half may be Nana's; a half whose tip and freeze's start differ (halfStartOf's tip earlier
// than `start`, her own landing re-freezing her in between), asked at the freeze's start; a thrown, released or dropped
// item, an item made by an item (a PK Fire pillar, which the read finds carrying its bolt's pair), a held hammer
// re-stamped, a common item picked up or struck, a reflection between the tip and the landing; and a half whose only
// item near cannot tip (a Fox's laser, an arrow stuck, an item held) or whose tip was his own hitbox, which
// tipItemBeside, asking none of itemHalfOf's tests, leaves at `then` and not the live move, as before -- none of the 23
// halves read so beside an item over the four-player Fox games of both collections with only a Fox's laser near (the
// record review's count).
const phantomItemHalf = () => process.env.SDS_NO_PHANTOM_ITEM_HALF !== "1";
// item-half-beam (21 Nov 2026; the same section; SDS_NO_ITEM_HALF_BEAM=1 turns it off): where two or more candidates of
// different instances pass itemHalfOf's search and every one is a laser with a beam read (a Falco's: a Fox's is passed
// over first while item-half-fox-laser is on) -- its hitboxes, the segment from its last one back along its flight to
// its root one frame on (src/laserBeam.mjs, the resolver's inLaserBeam's geometry), on the tip's frame, off its listing
// and hers the frame before, as the resolver reads a laser's hit -- the beam decides, not the root: a laser's hitbox is
// its beam behind the root. Of those whose beam came within its reach, the first listed: the tip log keeps the largest
// knockback by a strict comparison, so a tie goes to the entry logged first, a laser's tip being 1 of knockback's
// damage at any factor, and items are collided in the item list's order, oldest first (ftColl_8007A06C, ftColl_8007925C
// at 2f8eab8, the code review's reading); the replay lists them by Slippi's walk of the same item link,
// HSD_GObjPLinkHead[9] (OUTSTANDING.md 2e, "What a frame runs, and when Slippi lists its items"), its direction not
// read, the spawns' order observed on every frame of more than one item read here (.cache/debug/pih/look/w1980.txt,
// items.txt). This clause is read, not measured: no pick in either collection had a candidate within reach. Where none
// came within its reach, the nearest beam. Main walk 1980 f9871, two Falco lasers of different instances, 87 42.6 from
// the victim on the frame before the tip (45.8 on the tip's) and 88 42.4 on the tip's, each its nearest over the two:
// the native record credits the farther root, spawn 87, the older, whose beam came 11.5 from her body, where the nearer
// root's came 38.5 -- neither within the reach of 10, so the second clause decides there, between 87's near miss, 1.5
// past the reach, the 1.5 not understood, and 88's clear one (the reach is measured, not read: the resolver's note at
// inLaserBeam). Where the beams tie, or a candidate has no beam read (no laser, not listed the frame before the tip, or
// slower than 0.5), the nearest root stands, each such pick traced ("by the root"). A thrown laser and a Blaster's
// together, whose tips' knockback differ, are ranked so too, not read.
const itemHalfBeam = () => process.env.SDS_NO_ITEM_HALF_BEAM !== "1";
// item-half-fox-laser (21 Nov 2026; the same section; SDS_NO_ITEM_HALF_FOX_LASER=1 turns it off): a Fox's laser makes
// no knockback, so its tip lands no half (ZERO_KNOCKBACK_ITEMS, src/laserBeam.mjs, read off the disc and the decomp),
// and itemHalfOf passes over it, as the resolver's tipHitboxCouldBeOut does; never met among the firings.
const itemHalfFoxLaser = () => process.env.SDS_NO_ITEM_HALF_FOX_LASER !== "1";
// Held, thrown or command-grabbed (the sleep states 297-299 aside): a fighter in one of these the frame before is no
// free victim of a 0 box's launch (zeroLandings' second signal). *(Wider than that gloss (the merge session's review of
// 32540ff, R5): its 266-304 takes BarrelWait, Bury, BuryWait and BuryJump (293-296) and DamageBind (300) too, and its
// 223-232 CaptureCut and CaptureJump (229-230), already let go. Measured: none of the census's 57 victims was in any of
// them on the frame before (.cache/debug/batch-fgsv/V1/census-rows.txt); a 0 box's launch of such a victim with no call
// showing goes unpushed, none seen.)*
const HELD_BEFORE_ZERO = (st) => inRange(st, [223, 232]) || inRange(st, [239, 243]) || (inRange(st, [266, 304]) && !inRange(st, [297, 299]));
const zeroBoxes = new Map(); // name -> Map(state -> the state's hitboxes of damage 0, not catch, not inert)
function zeroBoxesOf(name, state) {
  let byState = zeroBoxes.get(name);
  if (!byState) zeroBoxes.set(name, (byState = new Map()));
  let boxes = byState.get(state);
  if (boxes === undefined) byState.set(state, (boxes = (getMoveHitboxes(name, state) ?? []).filter((h) => h.damage === 0 && h.element !== "catch" && h.element !== "inert")));
  return boxes;
}
// second-hit-no-room (SDS_NO_SECOND_HIT_NO_ROOM=1 turns it off): no second hit where the attacker's record wrote
// nothing and no hurt fighter beside him has room in her damage for his hit (noRoomFor, in landHits).
const secondHitNoRoom = () => process.env.SDS_NO_SECOND_HIT_NO_ROOM !== "1";
// no-room-credited (6 Dec 2026; OUTSTANDING.md 7a, "The November set's stale rows, read"; SDS_NO_NO_ROOM_CREDITED=1
// turns it off): a hurt fighter's room is her damage less the hit her lastHitBy credits, where that fighter froze
// afresh on the frame and one of his own figures out at his factor is her whole damage and none summed with this
// attacker's is (noRoomFor's creditedAlone).
const noRoomCredited = () => process.env.SDS_NO_NO_ROOM_CREDITED !== "1";
// second-hit-unwritten (6 Dec 2026; OUTSTANDING.md 7a, "A second hit whose landing had to show -- built";
// SDS_NO_SECOND_HIT_UNWRITTEN=1 turns it off): no second hit where his record had to show one and did not.
// ftColl_800763C0 (ft/ft_0763.c) writes the attack id into x208C beside every push of his wherever his last victim
// (x2094) is empty or the fighter now hit, and a move other than the one x208C holds always changes it (another id
// zeroes x2090 and writes x208C). x2094 is not in the replay; it is inferred as the resolver infers it for a Vanish
// (vanishLandedOnNobody, resolveAttacker.mjs): cleared in his own step once its fighter is out of hitstun and their
// x2098 (2) has run out (ftColl_800764DC), so with nobody else in hitstun on the three frames before, and him unfrozen
// on them, it is empty -- or the one fighter hurt beside him, a landing on whom writes as well. So where his field
// and count stand on the frame, his swing's move is not the field, he was unfrozen on the three frames before and no
// fighter or Nana but himself and at most one fighter hurt beside him was in hitstun on them (unknown flags read as
// hitstun), a landing would have shown: he made none. Met on the second set, Game_20261029T220453 f8694: a
// Jigglypuff's back aerial (12 at 0.85, freezing 6, her own figure's freeze) beside a Sheik's Vanish, first listed,
// taking the Jigglypuff's teammate Ness for 12.00, her field standing at 14. What froze her is not read (a clash
// with the Vanish's hitbox is the guess; the Sheik, in 359, was intangible, ftColl_8007B62C(gobj, 2) in
// ftseakspecialhi.c, doldecomp/melee cf1955f). Not checked, as the resolver's reading does not check it: a fighter
// frozen after leaving hitstun, their x2098 standing still, held in x2094 past the window.
const secondHitUnwritten = () => process.env.SDS_NO_SECOND_HIT_UNWRITTEN !== "1";
const UNWRITTEN_WINDOW = 3;
// second-hit-counter-catch (13 Nov 2026; OUTSTANDING.md 7a, "A Counter's catch is a shield's freeze, no landing --
// built"; SDS_NO_SECOND_HIT_COUNTER_CATCH=1 turns it off): a Marth's or Roy's Counter is a shield. Its Anim registers a
// ShieldDesc with ftColl_8007B1B8, its catch the shield-hit callback (ftMs_SpecialLw_80139140, which Roy's state table
// shares); a hit it catches reaches it as a hit on a shield (ftColl_80076CBC, which calls no plStale function), and
// Fighter_procCollResolve's x19A4 branch freezes him -- at the larger of the caught hit's hitlag and the Counter's own
// floor, ext_attr +0x60 through x1964, 11 for a Marth and 13 for a Roy off the disc, ftColl_80076CBC setting the same
// floor on the hitter (the F2 build's review) *(the floor only where no ground-air change came after its active frame:
// the Anim writes shield_unk0 and shield_unk1, ext_attr +0x60, once, on that frame, cmd_vars[1] turning 1 to 2; a later
// ground-air change through Fighter_ChangeMotionState zeroes both, ftMs_SpecialLw_80138D38 and 80138DD0 registering the
// shield again without it, and a hit caught then freezes both at its own hitlag -- the merge session's review of F2,
// F2-R1, f2-review/floor-lost.mjs and refute-floor.mjs)* -- and puts him in SpecialLwHit or SpecialAirLwHit (370, 372)
// from SpecialLw or SpecialAirLw (369, 371) -- ft/kinds/ftMars/ftmarsspeciallw.c and ftEmblem/ftemblem.c, doldecomp
// 2f8eab8, read for F2. So his fresh, unhurt freeze on that frame is no landing of his, and the second-hit rule passes
// him over (counterCaught, in landHits) *-- a catcher of any of SHIELD_CATCHES' specials, a Counter or a Toad, below
// (the merge session's review of F2, F2-R5)*. Main walk 596 f6990: a Marth's Counter caught a Sheik's hit and froze him
// 11 afresh into 370, his hitbox not yet out; the rule pushed his 21 for it, a push the game never made, and his
// forward smash at f7763 read 0.81 where the game's was 0.79 (F2; no room cannot reach it, a Counter's catch having no
// hitbox out: the F1 review).
const secondHitCounterCatch = () => process.env.SDS_NO_SECOND_HIT_COUNTER_CATCH !== "1";
// second-hit-counter-shield (SDS_NO_SECOND_HIT_COUNTER_SHIELD=1 turns it off): the other side of the same catch -- the
// fighter whose hit the Counter *(or a Toad, any of SHIELD_CATCHES' specials: the merge session's review of F2, F2-R5)*
// caught froze on a shield (ftColl_80076CBC, no push), so the second-hit rule's shield test counts a fighter gone from
// such a shield into its catch's state on the frame as a shield beside her, as it counts a guard state: her push only
// where her landing shows past it (landedPastShield). Main walk 2667 f6067: a Marth's Counter caught a Fox's down
// aerial as a Sheik's down smash took the Fox's teammate, the whole of her 11.64 the smash's, and the rule had pushed
// the Fox's 17. The table's other readers of a fighter frozen on a shield -- shieldShot, nanaFrozeOwn -- ask a guard
// state alone (not measured); *and on the catcher's side, I4's guardFroze asks GUARD, 205 and a Yoshi's 341-345 alone,
// so a Counter or Toad catcher credited for a victim on the catch frame -- a Peach whose turnip lands as her Toad
// catches -- would have the pick and firing() skipped and her catch state's move pushed: 0 frames of the shape over
// every catch (the merge session's review of F2, F2-R6, catch-readers.mjs kind "a")*.
const secondHitCounterShield = () => process.env.SDS_NO_SECOND_HIT_COUNTER_SHIELD !== "1";
// The shields a special makes, each character's states that catch on it and the states its catch enters: a Marth's or
// Roy's Counter (above), and a Peach's Toad -- the same path, her doAnim registering a ShieldDesc through
// ftColl_8007B1B8 and its callback (onUnkHit) entering SpecialNHit or SpecialAirNHit (366, 368) from SpecialN or
// SpecialAirN (365, 367), ft/kinds/ftPeach/ftpeachspecialn.c and forward.h at 2f8eab8 (the F2 build's review found it;
// read for F2). Kirby's copy of the Toad (ftkirbyspecialpeach.c) registers one too, its states not read.
const SHIELD_CATCHES = { Marth: [[369, 371], [370, 372]], Roy: [[369, 371], [370, 372]], Peach: [[365, 367], [366, 368]] };
/** Whether a fighter went, on the frame, from a special's shield into the state its catch enters. */
function caughtOnSpecialShield(name, before, now) {
  const c = SHIELD_CATCHES[name];
  return !!c && c[0].includes(before) && c[1].includes(now);
}
const NO_ROOM = 0.005;
const GIANT_PUNCH_STATES = [372, 377]; // a Donkey Kong's Giant Punch, its hitbox rewritten as it runs (noRoomFor)
const HELD_KEPT_UNDER = 6;
// A Samus bomb's hit, read by the hitbox that landed it. Its touch (4, PlSs.dat article 0, description 0) is one hitbox
// with one hit list through its states 0-2 and its bounces: each of those states is entered keeping its hitboxes
// (Item_80268E5C with 0x11, ITEM_HIT_PRESERVE; it/kinds/itsamusbomb.c and it/item.c at 79b13a3), and a bounce re-makes
// only a hitbox's damage (it_80275640 -> it_80272460, it/ithitbox.c and it/itcoll.c, which set its damage and nothing
// else). Its explosion, state 3, is a new hitbox with a new list -- it_802B53CC enters the state with ITEM_ANIM_UPDATE
// alone, and Item_80268E5C clears the hitboxes (it_802725D4) of a state entered without ITEM_HIT_PRESERVE where the
// item's xDC8 flag x16 is set (it/item.c at 79b13a3; the flag's meaning not read here) -- the fresh list is what f712 and
// f713 below show -- out on the state's first 18 frames of the 80 it stays (resolveAttacker.mjs's
// SAMUS_BOMB_HITBOX_FRAMES: the 18 off the disc, the 80 counted). And a bomb explodes on its touch dealing damage,
// clanking or meeting a shield (itSamusBomb_Logic50_DmgDealt, _Clanked, _HitShield), or on its timer reading 0 or under
// the frame before (itSamusBomb_UnkMotion_PreProcess, in the Anim the item runs before its hits): so one first seen
// already in state 3 touched something on its first frame, and one in state 3 since the frame its touch was credited
// with a victim is the explosion that touch made. A touch dealing a whole 0 explodes nothing (ftColl_80077C60 sets the
// item's xC34_damageDealt to the damage's whole number, and Item_8026A294 runs the damage-dealt callback only where
// that, or the item's xC4C, a field not read here, is not 0), and that bomb's later explosion is not the touch's: f777's
// bomb below touched for 0.77 and went off on its timer twenty frames on, at f797 (the review of 29 Oct 2026, which
// found the first build scoring such an explosion as the touch's against that victim for the rest of its 18 frames;
// each credit keeps the frame it was booked on now, in bombHits). So, in the pick below (projectileOf): a bomb whose
// touch, or whose explosion, is already credited with this victim did not land on them again with it; an explosion
// past its 18 frames has no hitbox -- one vanishing as its 80 run out reads as an item lost on the hit, which it is not
// (at 20260715T155526 f777 an older bomb's explosion did, and was taken as lost on the hit over the bomb that hit, 12.14
// units from the victim against 12.11; the investigation's refute check); and a bomb first seen already exploded, or
// exploded on the frame its touch was credited with this victim, is scored as one lost on the hit, ahead of every item
// still there. A credit is booked under the bomb's state on the frame before -- a bomb new on the frame booking its
// touch -- or as its explosion where its timer read 0 or under the frame before (bombBoomsNow, in landHits; the review
// of 29 Oct 2026 found the first build booking that as a touch: 20260625T200646's bomb read timer 0 on f935 and took P1
// for 3.72 on f936 with its explosion). One that touched and exploded on one frame already shows state 3 on it, and
// booked by that its explosion's own next hit would be barred (the investigation's first build did, and
// 20250420T145352 f1581 and f2671 lost exact damage).
// 20260715T155526 f712: a Samus bomb touched a Sheik for 3.36 (4 at 0.84) and exploded, its explosion taking her on f713
// for 3.08 (4 at 0.77), so the touch had pushed; the table gave both to an older bomb's explosion, 8.9 units off against
// 11.2, which had already taken her on f698 -- its instance already in the queue -- and so held 0.84 through f777, where
// a third bomb took her for 0.77 (resolveAttacker.mjs's samusBombBounced). The two exclusions alone, as first
// proposed, push twice where the game pushed once as a Samus bomb-jumps on a shield, a bomb new and already exploded
// beside an older live explosion, the record naming the new bomb on both frames (20260625T194731 f13299/f13300,
// 20250420T135055 f6935/f6936, 20230102T173647 f8447/f8448): the fresh bomb's score is what keeps that to one push.
// Measured in scratch by the residue investigation of 28 Oct 2026 (.cache/debug/wf-f777-cost-stale2.mjs, built by
// wf-f777-cost-make2.mjs, and wf-f777-cost-walk.mjs over every hit the harness asks in every game with a Samus, 115
// scored and 123 older, blinded as it blinds them), not by the harness: alone, 26 right answers on the scored set and 10
// on the older replays moved onto exact damage, none off it, nothing fixed, lost or made wrong; with bomb-bounce, f777
// answered right and 39 and 11 moved onto exact damage. The two exclusions alone took 7 right answers off exact damage
// in the same walk. Found on the hits whose cost it removes, with no held-out Samus set (the second set has 2 Samus
// games). Then by the harness, with the other readings of the residue investigation of 28 Oct 2026, all on together
// (.cache/full-rx28 against .cache/full-shtx, both scored sets and the older replays), every changed answer re-run
// under each alone (.cache/debug/attr-rx28/join.txt) -- the arm, and the re-runs of each alone, made before the
// review's two fixes above: alone, 36 right answers moved onto exact damage, the same player
// each and the very hits the scratch walk moved -- 26 over the main scored set (18 from the item signature, 6 from
// move timing, 2 from the projectile rule; 20260715T155526 f713 among them, and 20260715T154659 f412 and
// 20260715T155526 f1030, which OUTSTANDING.md 2d and 2e had as the table a push short), 10 over the older replays (9
// from the item signature, 1 from move timing); and with resolveAttacker.mjs's samusBombBounced, 20260715T155526 f777
// answered right, the main set's one open labelled hit before, which neither answers alone. None of the arm's changed
// answers over the second set was its, and nothing anywhere turned wrong or open. With the review's fixes, the
// defaults (.cache/full-rxd against .cache/full-rx28, every answer compared) moved one right answer more onto exact
// damage, 20260625T194731 f4610, by a timer explosion booked as one (bombBoomsNow: re-run with that alone reverted,
// .cache/debug/rv/, it goes back to the item signature), and changed no outcome; the fresh-bomb test moved nothing.
// SDS_NO_BOMB_PICK=1 turns it off.
const bombPick = () => process.env.SDS_NO_BOMB_PICK !== "1";
const SAMUS_BOMB_ITEM = 93;
const SAMUS_BOMB_EXPLODING = 3;
const SAMUS_BOMB_HITBOX_FRAMES = 18;
// bomb-rehit and bomb-clear-17 (11 Nov 2026, the (c) five's 1157 f3116; OUTSTANDING.md 7a, "The (c) five, read: two
// builds and a record"; SDS_NO_BOMB_REHIT=1 and SDS_NO_BOMB_CLEAR_17=1 turn them off). The explosion's hitbox (PlSs.dat
// article 0, description 1, word5 0x10C45000) carries x40_b4 16 with x41_b5 set, the touch's (description 0,
// 0x1015D000) x41_b5 clear; ftColl_80077C60 passes mode 5 to it_8026FAC4 where x41_b5 is set, else 0, lbColl_80008688
// gives the victim's hit-list entry a timer of x40_b4 in mode 5 and 0 otherwise, and lbColl_80008A5C, run from
// it_8027146C in Item_80269B60 at proc priority 11, counts it down and frees the entry at 0, a 0 never freed -- before
// the fighters' attack collisions at 13 (doldecomp/melee 2f8eab8). So an explosion can land on the same fighter again
// 16 frames after its last landing on them, and a touch never: a "boom" credit bars a re-pick for 16 frames from its
// latest booking, which each booking renews. And its hitbox is out at ages 0-16 of state 3, not 0-17: the script runs
// create, wait 12, size, wait 3, size, wait 3, clear, its first command at the state's entry, and it_802799E4 subtracts
// the step before it runs, so the clear runs in age 17's Anim. Measured over the 246 Samus doubles games with a record
// (.cache/debug/c-five/samus-bomb/census-age.txt): 356 landings the record names to a bomb in state 3 the frame before,
// at ages 1-16, none at 17; three of them re-landings exactly 16 frames after an age-0 landing on the same fighter
// (main walks 299 f9294, 1157 f3116, 1163 f523). Built together: the rehit alone picks an explosion aged 17 at 299
// f9295 and 3117 f5556, the record naming another instance; the window alone changes nothing (reach-rehit-w17.txt,
// reach-w17.txt). Not built: 299 f9294, where the pick takes a bomb still falling, sp129, over sp128's re-landing. The
// resolver's own 18 (resolveAttacker.mjs's samusBombExplosionOut) stood until an arm was run on it; it reads 17 too
// since.
const SAMUS_BOMB_REHIT_FRAMES = 16;
const bombRehit = () => process.env.SDS_NO_BOMB_REHIT !== "1";
// bomb-touch-now (14 Dec 2026; SDS_NO_BOMB_TOUCH_NOW=1 turns it off): a bomb listed the frame before in state 0-2 and
// in state 3 now, its timer not at 0 or under the frame before (bombBoomsNow), went off on this frame by its touch --
// dealing damage, clanking or meeting a shield (bombPick, above) -- so the pick scores it as one lost on the hit, as it
// scores one first seen exploded. Found on the December set's new games, held out (OUTSTANDING.md 7a, "A third held-out
// set: the December replays of 5-12 Dec 2026"): 20261207T181122 f1150, a Samus bomb-jumping on a Sheik's shield, three
// bombs; the record's instance on f1150 and f1151 the third down special's, 472, its bomb sp8 in state 1 at f1149 and
// 3 at f1150; the pick took the second bomb's explosion, 6.4 units off against 14.5, which had met her shield at f1136,
// her freeze set to 4 again there, its rehit timer barring it until f1152 -- two keys pushed where the game pushed one,
// and her forward smash at f1373 read 0.95 where the game's was 0.94.
const bombTouchNow = () => process.env.SDS_NO_BOMB_TOUCH_NOW !== "1";
const samusBombWindow = () => (process.env.SDS_NO_BOMB_CLEAR_17 === "1" ? SAMUS_BOMB_HITBOX_FRAMES : 17);
const BREATH_START_STATES = [341, 344];
const FLAMES_A_INSTANCE = 12;
// restart-anim-length (13 Nov 2026; OUTSTANDING.md 7a, "A fireball restarted from its last frame is a new instance --
// built"; SDS_NO_RESTART_ANIM_LENGTH=1 turns it off): a state with no hitbox whose Anim callback, its animation ended,
// enters Wait (ft_8008A2BC) or Fall (ftCo_Fall_Enter) -- read off doldecomp 2f8eab8 for these, by the W1 reader and
// skeptic: Luigi's and Mario's Fireballs, Samus's 352, 355 and 356, Marth's 369 and Pikachu's 341. Restarted from its
// last counter, it went through that unseen move-1 state (procAnim before procInput), so ft_800890D0 gave it a new
// instance; the hit windows give it no length, so its animation's is read (getMoveAnimationLength, slippi-js's
// totalFrames). Each length checked against the highest last counter of the state's runs: ~~over the first 120
// native-record four-player games with a listed character, and over every native-record game with a Luigi or a Mario,
// 160~~ *over the first 120 four-player games at main walks 1743-2939 with a Samus, a Marth or a Pikachu, and over
// every four-player game there with a Luigi or a Mario, 160 -- not the three Luigi games at 5356-5358 nor the second
// set's 100 (the merge session's review of the pairs, W1-R2)* (.cache/debug/pairs-build/len-check.txt,
// len-check-lm.txt). Seen restarting from their length with the record turning (the W1 census,
// .cache/debug/residue-pairs/W1/census-*.txt): Luigi's 341 twice, Mario's 343 and 344 twice each, Pikachu's 341 once,
// Samus's 352 once and 356 23 times, Marth's 369 once; Luigi's 342 and Samus's 355 are listed off the decomp and the
// length check alone (the pairs' build review). Main walk 2263 f9525: a Luigi's grounded Fireball restarted from 46,
// the record's instance turning, and the table kept one instance for two fireballs, refusing the second's landing at
// f9578 -- his neutral aerial at f9865 read 0.98 where the game's was 0.99 (W1). Not every windowless state: a Kirby's
// 391 and a Ness's 350 loop in place, the record standing on all 26 of their restarts, and a Kirby's 356 restarted once
// from 17, the record standing.
const RESTART_ANIM_ENDS = { Luigi: [341, 342], Mario: [343, 344], Samus: [352, 355, 356], Marth: [369], Pikachu: [341] };
const restartAnimLength = () => process.env.SDS_NO_RESTART_ANIM_LENGTH !== "1";
// restart-anim-more (13 Nov 2026; OUTSTANDING.md 7a, "The pairs follow-up: the restart's callbacks and the review's
// points -- built"; SDS_NO_RESTART_ANIM_MORE=1 turns it off): the states beside those that run an Anim of the same
// kind, their animation's end entering Wait (ft_8008A2BC) or Fall (ftCo_Fall_Enter), with no hit windows and no loop --
// read off doldecomp 2f8eab8 by the W1-C1 readers and their skeptics (the workflow wf_6532ea89-a5a,
// .cache/debug/pairs-followup/w1c1/), the merge session's review of the pairs (W1-C1) having found the list short of
// them: Dr. Mario's 343 and 344 (Mario's own ftMr_SpecialN_Anim and ftMr_SpecialAirN_Anim, ftDr_Init_MotionStateTable);
// Pikachu's 342 (ftPk_SpecialAirN_Anim, into Fall where specialairn_landing_lag, ftPikachuAttributes +0x10, is 0.0, as
// PlPk.dat has it) and Pichu's 341 and 342 (the same two callbacks, ftPc_Init_MotionStateTable; PlPc.dat's +0x10 0.0
// too); Samus's 349, 350 and 351 (her missiles, ftSs_SpecialS_Anim, ftSs_SpecialSSmash_Anim and ftSs_SpecialAirS_Anim,
// each its own function of the listed 352's body); Ness's 356 and 357 (PK Fire, ftNs_SpecialS_Anim and
// ftNs_SpecialAirS_Anim); Yoshi's 364 and 365 (Egg Throw, ftYs_SpecialHi_Anim and ftYs_SpecialAirHi_Anim); and Roy's
// 369, his Counter, which runs Marth's listed ftMs_SpecialLw_Anim (ftemblem.c's table, entry 28; the sweep). Their
// lengths, slippi-js's, checked against the highest last counter of their runs over every game with the character in
// both collections, the older ones through graftRecord (no run past it anywhere): Dr. Mario's 43 and 43, Pikachu's 342
// 57, Samus's 59, 49 and 59, Ness's 69 and 69, Yoshi's 54 and 54, Roy's 59 over his 18 games; Pichu's 57 off the disc
// and slippi-js alone, no Pichu run in either collection. Restarted from their length: Dr. Mario's 343 eleven times,
// every one in an older game with the record turning (main walks 820, 1276, 1277 and 1281), the table refusing three
// landings the record names (1281 f134, 820 f7505 and f7713) and two later hits fitting only the renewal (1281 f706, 8
// x 0.93; 820 f7557); Ness's 356 once, main walk 4002 f5119, its second PK Fire's pillar landing four times at 0.83
// where the table had 0.91 and his forward smash at f6767 at 1.00 where it had 0.99, 27.2495 -- 22 charged 39 frames at
// 1.00 exactly, no figure at 0.99 fitting (the follow-up's review, wf_a11bb9c4-6ad, f6767b.mjs); Samus's 350 once,
// older walk 1036 f2795, past its sidecar's boundary, no witness; the others never, listed off the decomp and the
// length check alone, as Luigi's 342 and Samus's 355 are. The record's turn is a proxy: it is x2088, which ft_800895E0
// renews off plAttack_80037B08 where the new state's flags' low byte is 0 or differs, and the stale instance is x206C,
// which ft_800890D0 renews where the move id is 1 or differs -- through Wait or Fall (Ft_MF_None, move 1) both renew
// (ft/ft_0892.c, ft/ft_0881.c; the skeptics).
const RESTART_ANIM_ENDS_MORE = { "Dr. Mario": [343, 344], Pikachu: [342], Pichu: [341, 342], Samus: [349, 350, 351], Ness: [356, 357], Yoshi: [364, 365], Roy: [369] };
const restartAnimMore = () => process.env.SDS_NO_RESTART_ANIM_MORE !== "1";
// restart-anim-own (13 Nov 2026; OUTSTANDING.md 7a, "The restart's exit through a state's own function -- built";
// SDS_NO_RESTART_ANIM_OWN=1 turns it off): windowless entry states whose own Anim, a function no listed state runs,
// ends into Wait or Fall as the listed ones do -- found by the W1-C1 sweep (.cache/debug/pairs-followup/w1c1/sweep/)
// and each put to a skeptic of its own (the workflow wf_3d98560f-70e, .cache/debug/pairs-followup/kind2/), read off
// doldecomp 2f8eab8: a Mewtwo's 359 and 360 (Disable, ftMt_SpecialLw_Anim and ftMt_SpecialAirLw_Anim, the Disable item
// destroyed and then Wait or Fall; ftMt_SpecialLw_Enter and its aerial twin ungated), a Mr. Game & Watch's 375 (Oil
// Panic, ftGw_SpecialLw_Anim into Wait; its loop from frame 38 back to 4 while B is held stays on move 21 and renews
// nothing, kept out by the 49), the Ice Climbers' 357 (Blizzard, ftPp_SpecialLw_Anim into Wait, run by Popo's and
// Nana's tables alike, ftData_SpecialLw giving ftPp_SpecialLw_Enter for both, the table keying both slots "Ice
// Climbers"), and a Link's and a Young Link's 350 and 353 (the boomerang throw, ftLk_SpecialS1_Anim into Wait and
// ftLk_SpecialAirS1_Anim into Fall, re-entered by ftLk_SpecialS_Enter and ftLk_SpecialAirS_Enter only where no
// boomerang is out, u.lk.used_boomerang; the boomerang takes its thrower's instance once, at counter 5, so a restart
// reaches the next boomerang alone). Each length, slippi-js's, checked against every run in every four-player game of
// both collections, the older games through graftRecord, no run past it: Mewtwo's 39 and 39 (29 runs and 11, one of 360
// reaching it), Mr. Game & Watch's 49 (3 runs), the Ice Climbers' 79 (212 runs, 168 reaching it), the Links' 45 (Link's
// 350 334 runs and 353 258, Young Link's 240 and 131; the disc's figatrees 46 frames, one more than slippi-js's for
// every Link state, the restart's 45 the last counter seen, the build's review, verify/review/figa.txt). Seen
// restarting: the Ice Climbers' 357 once, a Nana's, older main walk 2947 (label 20210223T013526) f9485, 79 to 1, her
// sidecar's record turning 3678 to 3711, the puffs of her second run carrying the new instance -- inert there, no puff
// of her first run having landed; the others never, listed off the decomp and the length check alone. Not listed, by
// the skeptics: a Peach's 365 and 367 (the Toad's instance lands nothing, the spore made in 366 and 368), the Ice
// Climbers' 358 (no run of its 8 reaches its 79, nor was its figatree read, where Pichu's lengths were read off the
// disc), a Mr. Game & Watch's 376 (its end reaches Wait only with the bucket full, after which down-B enters 377) --
// and his 378 listed beside 375 though its windows give it the 49 already, those windows slippi-js's and not the
// disc's, which makes no hitbox in its subaction (the build's review), so that the renewal stands if they go (they
// went from the hit lookups since, window-sources, 20 Nov 2026; the length readers read their 49 still, through
// getMoveWindowsTotal); and the
// Links' 352 and 355 (no boomerang or hitbox made in them).
const RESTART_ANIM_ENDS_OWN = { Mewtwo: [359, 360], "Mr. Game & Watch": [375, 378], "Ice Climbers": [357], Link: [350, 353], "Young Link": [350, 353] };
const restartAnimOwn = () => process.env.SDS_NO_RESTART_ANIM_OWN !== "1";
// cross-anim-end (14 Nov 2026; OUTSTANDING.md 7a, "A renewal across states at an animation's end -- built";
// SDS_NO_CROSS_ANIM_END=1 turns it off): a change between two states of one move, X to Y, where X's last counter
// reached its length, renews the instance. Read off doldecomp/melee 2f8eab8, in code (the cross-state read,
// wf_1fe1dbd2-cf0, and the build's citing of every listed state, wf_fb95e5d8-f4b, .cache/debug/cross-build/cite/
// rows.json): each listed X's Anim, its animation ended (!ftAnim_IsFramesRemaining), enters a move-1 state -- Wait
// through ft_8008A2BC and ft_8008A348, Fall through ftCo_Fall_Enter, ftCommon_8007D92C (Fall in the air, Wait on the
// ground), or a landing-lag FallSpecial through ftCo_80096900 *(or a Peach's Float, 341, through ftPe_8011BB6C, below:
// the merge session's review of 091d0ed)* -- in procAnim (link 1), and Fighter_ChangeMotionState
// replaces the input callback with that state's, so its interrupt in procInput (link 3) can enter Y on the same frame
// (ftCo_Wait_IASA's ftCo_SpecialS_CheckInput, ftCo_800D6824 for a neutral special, ftCo_800D68C0 for a down special,
// the attack checks; ftCo_Fall_IASA_Inner's ftCo_SpecialAir_CheckInput, the aerials); ft_800890D0, called from
// Fighter_ChangeMotionState with no flag gating it, renews x206C on the move-1 state and again on Y, whose move then
// differs from x2068. Where a FallSpecial is entered (a Sheik's 347 and 348, a Fox's or Falco's 346, by their landing
// lag attribute, not read off the disc *(and a Samus's 348 by her x24, which reads 0, so never: below, the follow-up's
// review)*), no special can follow on the frame, ftCo_FallSpecial_IASA entering none: the
// renewal is made, and no same-move Y shows to read it by. A Donkey Kong's 383 (SpecialLwStart) enters 384 straight
// from its Anim, but setting x21EC to the ft_80089824 and ft_800892A0 pair first, which renews both counters as the
// change is made: the same renewal by another path. Per state (the citing's rows, each its Anim function):
// - Sheik 343 and 344 (SpecialNCancel, SpecialNEnd: ftSk_SpecialNCancel_Anim, ftSk_SpecialNEnd_Anim into Wait), 347 and
//   348 (SpecialAirNCancel, SpecialAirNEnd: into Fall, or FallSpecial by her x10); Zelda 345 (SpecialSEnd,
//   ftZd_SpecialSEnd_Anim into Wait) and 358 (SpecialAirLw2, into Fall);
// - Fox and Falco 343 (SpecialNEnd, ~~ftFox_SpecialN_RemoveBlaster then Wait~~ ftFox_SpecialN_RemoveBlasterNULL, a
//   static inline in ftfoxspecialn.c, then ft_8008A2BC into Wait: the merge session's review of 091d0ed), 346
//   (SpecialAirNEnd, Fall or FallSpecial by x18), 363 and 368 (SpecialLwEnd, SpecialAirLwEnd: ftCommon_8007DB24 then
//   ftCommon_8007D92C);
// - Captain Falcon and Ganondorf 350 (SpecialS, into Wait), 356 (SpecialHiThrow, ftCa_SpecialHiThrow0_Anim into Fall),
//   358 and 362 (SpecialLwEnd, SpecialLwEndAir: ftCommon_8007D92C), 360 (SpecialAirLwEnd, grounded, into Wait) -- a
//   Ganondorf's 358 and 360 cited alike but not listed, their lengths not his (the length check, below);
// - Luigi 346 (SpecialSEnd, into Wait) and 352 (SpecialAirSEnd, into Fall; ~~slippi-js gives it windows of 1,000,000~~
//   this project's framedata gives it the 1,000,000 of MEASURED_NO_LOOP, MEASURED_STATES' window 0-0, slippi-js's own
//   entry 29 frames and no windows -- the review of 091d0ed -- so it is read at its animation's length); Samus 346
//   (SpecialN, into Wait) and 351 (SpecialAirS, into Fall), and since the review of 091d0ed her 345 (SpecialNCancel,
//   ftSs_SpecialNCancel_Anim into Wait), 348 (SpecialAirN, ftSs_SpecialAirN_Anim into Fall where her x24 is 0, else
//   FallSpecial -- and it reads 0 off PlSs.dat, ftDataSamus's ext_attr +0x24, so always Fall: the follow-up's review,
//   .cache/debug/cross-fu/verify/decomp-samus/samus-attrs.mjs, verify/skeptic-decomp-samus-0/x24.mjs), 349 and 350
//   (SpecialS, SpecialSSmash: ftSs_SpecialS_Anim, ftSs_SpecialSSmash_Anim into Wait) and 352 (SpecialAirSSmash,
//   ftSs_SpecialAirSSmash_Anim into Fall); Pikachu 351 (SpecialAirSEnd, into Fall), and since that review his 346
//   (SpecialSEnd, into Wait), 362 (SpecialLwEnd, into Wait) and 366 (SpecialAirLwEnd, into Fall), and a Pichu's 351
//   and, since the follow-up's review, her 346, 362 and 366 (Pikachu's ftPk_ Anim functions in Pichu's own table,
//   ftPc_Init_MotionStateTable, re-entered through ftData_SpecialS, ftData_SpecialAirS, ftData_SpecialLw and
//   ftData_SpecialAirLw, whose Pichu entries are Pikachu's); Ness 360 (SpecialHiEnd, into Wait);
// - Mr. Game & Watch 355-363 (the ground Judges, ftGw_SpecialS_Anim into Wait) and 364-372 (the air Judges,
//   ftGw_SpecialAirS_Anim into Fall), all move 19, and since the review of 091d0ed his 377 and 380 (SpecialLwShoot,
//   SpecialAirLwShoot: ftGw_SpecialLwShoot_Anim into Wait, ftGw_SpecialAirLwShoot_Anim into Fall), move 21, Oil Panic
//   re-entered through 375 by Wait and 378 by Fall, never 377 or 380 again: ReleaseOil empties the bucket as the shoot
//   begins, and no absorb can fill it there, x2218_b6 cleared by every state change and set only in or on the way into
//   375 and 378 (the follow-up's review, wf_c4c8e808-bc7);
// - Marth and Roy (two tables, ftMs_Init_MotionStateTable and Roy's ftFe_Init_MotionStateTable in ftemblem.c, the same
//   ftMs_ callbacks): 343 and 344 (SpecialNEnd0, 1, into Wait), 347 and 348 (SpecialAirNEnd0, 1, into Fall), 349-357
//   and 358-366 (Dancing Blade's ground and air states, each into Wait on the ground and Fall in the air), 370 and 372
//   (SpecialLwHit, SpecialAirLwHit, into Wait and Fall);
// - Link and Young Link 350 (SpecialS1, into Wait) and 353 (SpecialAirS1, into Fall); Donkey Kong 383 (the pair, above)
//   and 385 (SpecialLwEnd0, into Wait);
// - Peach 344-348 (FloatAttackAirN to Lw: Fall, or Float, 341, move 1, through ftPe_8011BB6C, whose interrupt enters
//   the aerial) and 366 and 368 (SpecialNHit, SpecialAirNHit: doHitAnim into Wait and Fall), and since the review of
//   091d0ed her forward smash, 349-351 (AttackS4Club, Pan, Racket: ftPe_AttackS4_Anim into Wait, another of the three
//   entered by Wait's attack check through decideFighter and ftPe_AttackS4_Enter, whose random pick leaves out the one
//   just run), move 10, its length read off the disc (CROSS_LENGTHS, below);
// - and every character's forward tilts, 51-55 (ftCo_AttackS3_Anim), and forward smashes, 58-62 (ftCo_AttackS4_Anim),
//   into Wait -- the forward smashes but a Peach's, a Ness's and a Mr. Game & Watch's, whom decideFighter
//   (ftCo_AttackS4.c) sends to their own states (the review of 091d0ed).
// The list is the cross-state read's observed kinds, the siblings its reader named, those the merge session's review
// of 091d0ed named (wf_5ff3c458-150; the follow-up's citing, wf_e0a4a3a4-b63, .cache/debug/cross-fu/cite-rows.json),
// and a Pichu's three the follow-up's own review named (wf_c4c8e808-bc7), each cited row by row -- not a sweep of every
// state whose Anim ends in Wait or Fall: a Samus's 351 was listed while her 349, 350 and 352, alike in code, were not
// until that review. X's length is its windows' totalFrames, or slippi-js's animation length where it has none or a
// window's end is ~~the 1,000,000 slippi-js writes for "to the end" -- the length renewsOnRestart reads --~~ 100,000 or
// more (getMoveAnimationLength), the 1,000,000 being this project's framedata's where it knows no loop (NO_KNOWN_LOOP,
// MEASURED_NO_LOOP), and renewsOnRestart reading windows[0].totalFrames with no such cutoff (the review of 091d0ed) --
// or, for a Peach's forward smash, whose windows read 1,000,000 and which has no animation length, its figatree's
// frames less one (CROSS_LENGTHS: the 48 frames of its one figatree, PlyPeach5K_Share_ACTION_AttackS4_figatree in
// PlPeAJ.dat, which 349, 350 and 351 all play, as the common 60 does, read through scripts/lib/geometry.mjs; the
// follow-up's review, verify/skeptic-decomp-gw-peach-0/peach-anims.txt). That relation holds ~~wherever both are
// known~~ on the states checked *(not wherever both are known, read since, 14 Nov 2026: of the 882 states with windows
// and a figatree read, 28 have their windows' totalFrames other than the frames less one, a Mr. Game & Watch's up tilt
// among them, and of the 1,155 with a slippi-js animation length and a figatree, 6, none in a list the table reads a
// length from *(a Mr. Game & Watch's 343, one of the 28, in one since -- RAPID_WRAP_LENGTHS, at its figatree's frames
// less one, 11, not its windows' 62; and his own 48, another, in RAPID_WRAPS' common pair at its windows' 62, a state
// he never enters: rapid-wrap, at renewsOnWrap)* -- OUTSTANDING.md 7a, "Mr. Game & Watch's tilts restarted as the game
// restarts them -- built", its sweep,
// .cache/debug/gw-build/sweep-lengths.txt and verify/skeptic-record-2/full-sweep.txt)*:
// the switch's length is the figatree's frames less one on all 209 states checked -- the listed, their characters'
// forward tilts and smashes, and a Ganondorf's unlisted 358 and 360, whose fractional counters pass it -- and
// slippi-js's animation length is on all 206 that have one (.cache/debug/cross-fu/figlen.mjs, figlen.txt) -- checked
// against every run of every listed state in the players' slots over every four-player game of both collections, 5,659
// (.cache/debug/cross-build/len/lengths.mjs, lengths.txt; a Nana's runs of her listed common states, 51, 53, 55 and 60,
// counted apart by the build's review, none past and none leaving at the length into its move:
// verify/adversarial/frac-*.txt): no run passes its length but a Ganondorf's 358 and 360 (233 and 28 runs, to 29.6
// against 29 and 44.8 against 44, his counters fractional there -- why, not read), so those two are not listed for him,
// at the cost of his 358's 3 exits at the length, the record turning on each; the 373 same-move exits at a listed
// length show Y at counter 1 (0 for the Donkey Kong's 383, its pair run by X's own Anim) and the record turning on 372,
// standing on none, the 373rd (a Sheik's 344, main walk 1014 f7902) past its sidecar's trust boundary (the build's
// grader, verify/grader/agg.txt); and a state whose runs never reach its length renews nothing, the list erring there
// toward the table as it was -- a Kirby's 55 and 62, a Roy's 350, 360, 362 and 372, a Marth's 361 and 366, a Mr. Game &
// Watch's 365, a Zelda's 51 and 55, a Yoshi's 52, a Bowser's 51, a Ness's 52, and a Ganondorf's 58, whose windows and
// animation (20-24 of 66) his 60 shares, his 60 reaching its 66 on 16 of 216 runs, none past, so his 58's 0 of 23
// inferred to be chance (the build's review). Measured by the cross-state read: over every game with a record, 197 such
// changes at X's length, the record's instanceId turning on every one, which on a same-move change proves x206C renewed
// (the read's proxy, ft_800895E0); the table, renewing a change only where the move id is 1 or differs, kept one
// instance through all of them. Not read (latent, the build's review, nothing fires on either): X is looked up under
// the frame's character, not the frame before's, which a Zelda-Sheik transform could split; and the length is met by
// Math.round, which at a fractional rate a counter half a frame short reaches.
const CROSS_ANIM_ENDS = {
  Sheik: [343, 344, 347, 348],
  Zelda: [345, 358],
  Fox: [343, 346, 363, 368],
  Falco: [343, 346, 363, 368],
  "Captain Falcon": [350, 356, 358, 360, 362],
  Ganondorf: [350, 356, 362],
  Luigi: [346, 352],
  Samus: [346, 351],
  Pikachu: [351],
  Ness: [360],
  "Mr. Game & Watch": [355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 367, 368, 369, 370, 371, 372],
  Marth: [343, 344, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 370, 372],
  Roy: [343, 344, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363, 364, 365, 366, 370, 372],
  Link: [350, 353],
  "Young Link": [350, 353],
  "Donkey Kong": [383, 385],
  Peach: [344, 345, 346, 347, 348, 366, 368],
};
// The states the merge session's review of 091d0ed named, and a Pichu's 346, 362 and 366 the follow-up's review named
// beside her 351 (all cited above), under a switch of their own, cross-anim-more (SDS_NO_CROSS_ANIM_MORE=1 turns them
// off), as the restart lists are. Their lengths: a Samus's, a Pikachu's and a Pichu's their animation's, a Mr. Game &
// Watch's his windows' 49, a Peach's 47 (CROSS_LENGTHS), each its figatree's frames less one (figlen.txt). Their runs
// over every four-player game of both collections, 5,659 (.cache/debug/cross-fu/len/lengths.txt): none passes its
// length, none of a Samus's or a Pikachu's leaves at it into its move, and a Pichu's and a Mr. Game & Watch's never run
// (the one game with a Pichu, main walk 3691, 167 frames, shows her in no special state: pichu-runs.txt); a Peach's
// forward smash, counted at its 47 (len/peach-agg.txt, 856 games with a Peach), 84 of 808 runs reaching it, none past,
// one leaving at it into its move -- 350 into 351 at main walk 2704 f7947, the record turning. So every row but a
// Peach's is listed on the decomp's reading alone, never met; hers is the one the record confirms. Fired in code
// (fire.mjs, a logging copy, over 1,258 of the 1,259 four-player games with these characters, main walk 3360 ending
// before frame 0; no singles game holds one): that one change alone; traced off against on over every four-player
// game (tr/), no table moved and no booking, neither smash landing there; 2704 re-scored, no answer changed
// (net-MORE/); all three repeated on this code by the follow-up's review (verify/grader/, verify/skeptic-grader-0/,
// whose trace prints its switch and the code's hash and counts the firings, 1 on and 0 off). Not listed (the review,
// none met): a Mr. Game & Watch's 376 and 379 (SpecialLwCatch, SpecialAirLwCatch), whose end enters Wait or Fall with
// the bucket full, B and down on the frame entering 377 or 380, a renewal the table does not make, but 375 or 378
// straight with it not full, at the same last counter, no renewal -- keyed on X it would renew falsely, keyed on the
// pair, as TURN_RENEWALS is, it would not; inert, inferred, 375-379 making no hitbox (PlGw.dat subactions 317, 318, 320
// and 321; verify/skeptic-decomp-gw-peach-2/); a Pikachu's and a Pichu's 355 (SpecialHiEnd, ftPk_SpecialHiEnd_Anim
// into Wait where cmd_vars[0] is not 1, re-entered at 353 by Wait's up special), a Pikachu's 49 reached on 29 of 49
// runs, none past and none into its move (verify/skeptic-decomp-pikachu-0/); a Samus's bomb, 355 and 356, a Fall,
// a down special and a landing on one frame able to renew, never seen; and, latent, a Samus's 345, 346 or 348 frozen
// at its last counter, whose Coll runs in hitlag and could change it into another of the move straight, no renewal,
// which the table would read as one.
const CROSS_ANIM_ENDS_MORE = {
  Samus: [345, 348, 349, 350, 352],
  Pikachu: [346, 362, 366],
  Pichu: [346, 351, 362, 366],
  "Mr. Game & Watch": [377, 380],
  Peach: [349, 350, 351],
};
const crossAnimMore = () => process.env.SDS_NO_CROSS_ANIM_MORE !== "1";
// The lengths read off the disc where the framedata has none (above): a Peach's forward smash, the 48 frames of its one
// figatree, less one.
const CROSS_LENGTHS = { Peach: { 349: 47, 350: 47, 351: 47 } };
const CROSS_COMMON = [51, 52, 53, 54, 55, 58, 59, 60, 61, 62];
const crossAnimEnd = () => process.env.SDS_NO_CROSS_ANIM_END !== "1";
// turn-renewal (14 Nov 2026; OUTSTANDING.md 7a, "A Rollout's and an Egg Roll's turn renew the instance -- built";
// SDS_NO_TURN_RENEWAL=1 turns it off): the cross-state read's family B, a direct change between two states of one move
// on which the game runs the ft_80089824 and ft_800892A0 pair through x21EC (Fighter_ChangeMotionState runs x21EC as
// it changes), renewing x2088 and x206C both. Read off doldecomp/melee 2f8eab8, in code: ftPr_SpecialNTurn_Phys
// (ft/kinds/ftPurin/ftpurinspecialn.c) sets x21EC to ftPr_SpecialS_8013D8B0 -- ft_80089824 then ft_800892A0 -- on
// both its direction branches before Fighter_ChangeMotionState(ftPr_MS_SpecialNRelease); by ftPurin's motion-state
// enum (341-345 her aerial jumps) that is 351, SpecialNTurn, into 350, SpecialNRelease; and 351 into 362,
// SpecialNHit, which the deal-damage callback ftPr_SpecialS_8013D764 enters where her hit lands, its cases taking 351
// itself -- through that hidden 350 inferred, not read: 351 makes no hitbox of its own (no windows, entered without
// Ft_MF_SkipHit), and the record turned on all 42 (the read; the build's review). ftPr_SpecialAirNStartTurn_Phys
// sets no x21EC. ftYs_SpecialAirSLoop_1_Phys (ft/kinds/ftYoshi/ftyoshispecials.c) sets x21EC to fn_8012EFC0, the
// same pair, at both its sites before Fighter_ChangeMotionState(ftYs_MS_SpecialAirSLoop_0): 358 into 357;
// SpecialAirSLoop_2_Coll's own entries into 357 set none. Keyed on the pair of states (X, Y), not on X alone nor on Y
// alone: keyed by X the read's scratch switch renewed 377 changes where the record stood (a Jigglypuff's 351 into
// 352, 353, 361 or 360, a Yoshi's 358 into 359 or 363; the read's skeptic), the End and Landing states making no
// hitbox, and keyed by Y it would renew 2,991 more (into 350 1,985, into 362 992, a Yoshi's into 357 14: the build's
// review, off the read's census.txt). Measured over every four-player game with a Jigglypuff or a Yoshi and a
// record, 4,510 (the build's grader, verify/grader/fire-scan.mjs): 1,336 firings in 741 games -- 351 to 350 1,274,
// 351 to 362 42, a Yoshi's 358 to 357 20 -- the record turning on all 1,334 on trusted frames and standing on none,
// the other 2 past main walk 1014's sidecar boundary; and every other same-move change out of 351 or 358, and into
// 350, 362 or 357 from another state of the move, standing. The read's third member of the family, a Donkey Kong's
// 383 into 384, is renewed by cross-anim-end, 383 in CROSS_ANIM_ENDS, its pair run from ftDk_SpecialLwStart_Anim at
// its end. Not built (the build's review, none met *but the rapid jab, which the census met, marked so at the list's
// end: the merge session's review of 92627d8*): a Jigglypuff's 351 into 358, through a hidden 350 and
// ftPr_SpecialNRelease_Coll's airborne entry into 358, which the game renews, never in the census; a Yoshi's 358 into
// 362 or 363, which 358's own Coll (no x21EC) or a hidden 357 and SpecialAirSLoop_0_Coll could make, the record
// standing on 358 into 363 twice; Kirby's copied Rollout, the same pair in his own states; and *(met, and open)* the
// rapid jab, whose Attack100Loop_Anim runs the pair at its wrap and can enter Attack100End in the same call
// (ftCo_Attack100.c), the read's Kirby's 48 into 49, the record turning on all 10, which the table does not renew
// *(built since, 14 Nov 2026: rapid-wrap, below)*.
const TURN_RENEWALS = { Jigglypuff: [[351, 350], [351, 362]], Yoshi: [[358, 357]] };
const turnRenewal = () => process.env.SDS_NO_TURN_RENEWAL !== "1";
const renewsOnTurn = (characterName, prevState, state) => turnRenewal() && !!TURN_RENEWALS[characterName]?.some(([x, y]) => x === prevState && y === state);
// rapid-wrap (14 Nov 2026; OUTSTANDING.md 7a, "A rapid jab ended on its loop's wrap renews the instance -- built";
// SDS_NO_RAPID_WRAP=1 turns it off): the merge session's queue, its first item after melee-item-half
// (.cache/debug/rapid-wrap/; verified by the workflow wf_41c0c0e4-537, its verify/). Read off doldecomp/melee 2f8eab8,
// in code: ftCo_Attack100Loop_Anim (ft/kinds/ftCommon/ftCo_Attack100.c), the common 48's, runs ft_800892A0 and
// ft_80089824 where its animation's frame stands in [0, frame_speed_mul) -- the frame it wraps, Fighter_procAnim
// (ft/fighter.c) running ftAnim_8006EBA4, the animation's advance and then its script (ftAction_80073240), before
// anim_cb -- and then, where the script set throw_flags_b3 on the frame (command 20, index 0) and, a wrap having run
// (attack100.x0), A was neither pressed nor released since (x4, set by its IASA, cleared at the Start's entry and at a
// check that ends nothing), enters Attack100End (49) in the same call. A Mr. Game & Watch's 343 runs the same through
// ftCo_800D6C60 into his 344 (ftGw_Attack100End_Enter, ftgamewatchattack100.c). So an end entered on a wrap's frame is
// a new instance and one entered elsewhere is not, the change itself renewing nothing (one move). A Kirby's loop
// script (PlKb.dat subaction 50) sets its last check after a wait for the animation's loop (command 8,
// SetTimerAnimation, lb/lbcommand.c, its timer set to F32_MAX, which ftAction_80073240 releases on the update the
// animation's frame falls under the rate), so on the wrap's own frame; every other common 48's read sets its last
// before that wait, so none ends on a wrap (.cache/debug/rapid-wrap/loop-scripts-op8.txt, by a scratch copy of
// scripts/dump-subaction.mjs printing command 8); and a Mr. Game & Watch's repeats a nine-frame body seven times by
// relative waits, 63 frames, before its wait, over a twelve-frame animation, the script's first pass a frame early
// from his entry and each later pass begun on a wrap by its wait, so a later pass's fourth check falls on one (his run
// at main walk 1716 f233-f340, its landings' freezes and its end, read so: gw-run.mjs). Keyed on the pair, the loop's
// last counter at its length: the windows' totalFrames for the common 48 (a Kirby's 19, his figatree's 20 frames less
// one, his 39 wraps 19 to 0; a Mr. Game & Watch's own 48, its windows 62, never entered -- fn_800D6AC4 sends him to his
// own 342); a Mr. Game & Watch's 343 its animation's 11, 20 wraps 11 to 0, where its windows read 62
// (RAPID_WRAP_LENGTHS; the G&W build's sweep, its figatree's 12 frames). Measured over every four-player game with a
// Kirby, a Mr. Game & Watch, a Link, a Young Link or a Mewtwo and a record (rapid-wrap/runs.mjs, tally-small.txt): a
// Kirby's 48 into 49 15 times, the 10 at 19 the record turning and the 5 at 6 and 14 standing; a Mr. Game & Watch's
// 343 into 344 7 times, none at 11, the record standing on all 7 -- his end on a wrap never met; the others' 48 into 49
// none at its length, standing, as the cross-state read had every character's
// (.cache/debug/cross-renewal/read/census.txt). Neither end makes a hitbox (PlKb and PlGw subaction 51) or keeps the
// loop's (both entered with Ft_MF_None), so no hitbox lands under the renewed instance; a tip's half from the loop's
// last pass could, ftColl_8007BE3C pushing the tipper's x206C as it stands when the half lands, as the phantom branch
// pushes it -- none met (verify/skeptic-grader-N2/), and every end met left into a move-1 state (verify/critic/).
const RAPID_WRAPS = { common: [[48, 49]], "Mr. Game & Watch": [[343, 344]] };
const RAPID_WRAP_LENGTHS = { "Mr. Game & Watch": { 343: 11 } };
const rapidWrap = () => process.env.SDS_NO_RAPID_WRAP !== "1";
function renewsOnWrap(characterName, prevState, state, prevCounter) {
  if (!rapidWrap()) return false;
  const pairs = prevState < 341 ? RAPID_WRAPS.common : RAPID_WRAPS[characterName];
  if (!pairs?.some(([x, y]) => x === prevState && y === state)) return false;
  const total = RAPID_WRAP_LENGTHS[characterName]?.[prevState] ?? getMoveWindowsTotal(characterName, prevState);
  return total != null && Math.round(prevCounter) >= total;
}
// Whether a change out of X (prevState, its last counter prevCounter) into another state of its move renews.
function renewsAcross(characterName, prevState, prevCounter) {
  if (!crossAnimEnd()) return false;
  const listed =
    prevState < 341
      ? CROSS_COMMON.includes(prevState)
      : CROSS_ANIM_ENDS[characterName]?.includes(prevState) || (crossAnimMore() && CROSS_ANIM_ENDS_MORE[characterName]?.includes(prevState));
  if (!listed) return false;
  const windows = getMoveWindowsTotal(characterName, prevState);
  const total = CROSS_LENGTHS[characterName]?.[prevState] ?? (windows != null && windows < 100000 ? windows : getMoveAnimationLength(characterName, prevState));
  return total != null && Math.round(prevCounter) >= total;
}
// gw-down-tilt (14 Nov 2026; OUTSTANDING.md 7a, "Mr. Game & Watch's tilts restarted as the game restarts them --
// built"; SDS_NO_GW_DOWN_TILT=1 turns it off): a Mr. Game & Watch's down tilt is no RENEWING_COMMON_MOVES move. Read
// off doldecomp/melee 2f8eab8, in code: the common down tilt's doEnter (ftCo_AttackLw3.c) sets x21EC to callUnk,
// ft_800892A0 and ft_80089824, so every entry renews, which is why 9 is listed; but its decideFighter sends a Mr. Game
// & Watch to ftGw_AttackLw3_Enter (ftgamewatchattacklw3.c), his own state 345, which sets no x21EC, so his IASA's
// re-entry (ftCo_AttackLw3_CheckInput, move 9 again) renews nothing, and only the end of his animation renews: it
// enters SquatWait (40, move 1) through ftCo_800D638C (ftCo_SquatWait.c), whose IASA enters his down tilt again
// through ftCo_AttackLw3_CheckInput on the frame -- Fighter_procAnim, proc link 1, running before Fighter_procInput,
// link 3, so at his animation's end his own IASA never runs -- the restart's length test, his windows' 29, his
// figatree's 30 frames less one. gw-up-tilt (SDS_NO_GW_UP_TILT=1 turns it off): his up tilt is the common 56
// (ftCo_AttackHi3.c, no x21EC), whose Anim, its animation ended, enters Wait (ft_8008A2BC), whose IASA enters it again
// -- at 29, its figatree's 30 frames less one and slippi-js's animation length, where its windows read 30
// (GW_RESTART_LENGTHS, under this switch alone; a later entry wants a switch of its own). And ft_800895E0 renews no
// x2088 on his 345 into 345 (its flags' low byte 0x08 on both) or 56 into 56 (0x07), and does through SquatWait (0x65)
// and Wait (0), so on these paths the record's x2088 witnesses x206C (the review, wf_baaec316-998). The figures: the
// cross-state read's skeptic's census (.cache/debug/cross-renewal/skeptic/agg-all.txt), his up tilt restarted 4 times
// at 29, the record turning on all 4, which the table missed, and his down tilt 9 times, the record standing on the 7
// at 26 to 28 and turning on the 2 at 29, which the table renewed all of -- recounted by this build over every
// four-player game with a Mr. Game & Watch, 32, every game that holds one (.cache/debug/gw-build/census.mjs,
// census-*.txt), the same 13, the table as built matching the record on all 13; and in that census of every restart
// of a state with a move (move id not 1), his two tilts are the only kinds the table got wrong but a Bowser's breath,
// which its replica of the table, leaving out breathInstance, could not judge -- though the windows' totalFrames is
// not the figatree's frames less one on 28 states of 1,012 with windows, mostly loops and landings
// (sweep-lengths.mjs, sweep-lengths.txt). Traced off against on over the 32 (tr/): no table moved, and the table's own
// reads, factor and beforeOwnAttack, on every hurt frame for every player, 20,481, differing once, a candidate's at
// main walk 816 f4306 (the review's critic, verify/critic/reads-*.txt); the 32 re-scored, no answer, probe hit, KO or
// entry changed (net-GW/). Not built: beforeOwnAttack's reading of a hitbox re-made after its instance's first push,
// now met on his 345 re-entered from its interrupt, where the false renewal had hidden it (main walk 2266 f2470: 0.91
// to 1.00, the table before the frame 0.91), and gone on his 56 at 29 -- no landing reads it there; over 573
// native-record games, of the 335 landings of a re-made hitbox under a kept instance that tell the two apart, 330 fit
// the table before the frame (4 more halved on a held victim, 1 a sum) and none beforeOwnAttack
// (verify/critic/making-all-summary.txt), the class the queued
// making-time read (.cache/debug/gw-build/QUEUE.txt) is to take.
const gwDownTilt = () => process.env.SDS_NO_GW_DOWN_TILT !== "1";
const gwUpTilt = () => process.env.SDS_NO_GW_UP_TILT !== "1";
const GW_RESTART_LENGTHS = { "Mr. Game & Watch": { 56: 29 } };
function renewsOnRestart(characterName, state, moveId, prevCounter) {
  if (breathInstance() && characterName === "Bowser" && moveId === 18) return false;
  const commonRenews = RENEWING_COMMON_MOVES.has(moveId) && !(gwDownTilt() && characterName === "Mr. Game & Watch" && moveId === 9);
  if (commonRenews || RENEWING_MOVES[characterName]?.includes(moveId)) return true;
  const loops = state < 341 ? moveData.loopStates?.common : moveData.loopStates?.characters?.[characterName];
  if (loops?.includes(state)) return false;
  let total = state === 217 ? getPummelHitFrame(characterName)?.totalFrames : getMoveWindowsTotal(characterName, state);
  if (GW_RESTART_LENGTHS[characterName]?.[state] != null && gwUpTilt()) total = GW_RESTART_LENGTHS[characterName][state];
  // Each list under its own switch: restart-anim-length's alone turns neither restart-anim-more nor restart-anim-own
  // off (the follow-up's review, wf_a11bb9c4-6ad, which found the second nested so, as I6-R1 had found the turnip's
  // release).
  const listed =
    (restartAnimLength() && RESTART_ANIM_ENDS[characterName]?.includes(state)) ||
    (restartAnimMore() && RESTART_ANIM_ENDS_MORE[characterName]?.includes(state)) ||
    (restartAnimOwn() && RESTART_ANIM_ENDS_OWN[characterName]?.includes(state));
  if (total == null && listed) total = getMoveAnimationLength(characterName, state) ?? undefined;
  return total != null && Math.round(prevCounter) >= total;
}

/** ft_80089118 over a table: { moves, index }. */
export function staleFactor(table, moveId) {
  if (moveId === 1) return 1;
  let f = Math.fround(1);
  let j = table.index !== 0 ? table.index - 1 : 9;
  for (let i = 0; i < 9; i++) {
    if (table.moves[j] === 0) return f;
    if (moveId === table.moves[j]) f = Math.fround(f - SLOT_VALUES[i]);
    j = j !== 0 ? j - 1 : 9;
  }
  return f;
}

const emptyTable = () => ({ moves: new Array(10).fill(0), keys: new Array(10).fill(null), index: 0 });

// A sim's entry a frame (`byFrame`), read with get and set as the Map it replaced was, kept in an array from the game's
// first frame: a game's frames run one by one from it, so the entries are dense, and a frame with no entry -- past the
// walk, a fighter absent -- reads undefined, as the Map's did. Any other key -- a frame below the first, a fraction, a
// string, none of which a caller passes -- is kept in a Map beside it, apart as the Map kept it (the review of the pass,
// .cache/debug/stale-speed/review/). Nothing iterates it. (A speed pass, 9 Nov 2026: the stale table's walk was a tenth
// of the web page's time; every answer the table gives the same, OUTSTANDING.md 7a, "The cost".)
const GROUPS = ["players", "followers"];

class FrameRows {
  constructor(first) {
    this.first = first;
    this.rows = [];
    this.other = null;
  }
  get(frame) {
    const i = frame - this.first;
    if (typeof frame === "number" && Number.isInteger(i) && i >= 0) return this.rows[i];
    return this.other?.get(frame);
  }
  set(frame, row) {
    const i = frame - this.first;
    if (typeof frame === "number" && Number.isInteger(i) && i >= 0) this.rows[i] = row;
    else (this.other ??= new Map()).set(frame, row);
  }
}

/**
 * A stale-move simulator whose broken hits are attributed by resolveBroken(frame,
 * victimIndex, playerIndices, characterByIndex, frames, frameNumber), which
 * returns { index } or null. Each simulator keeps its own per-game state.
 */
export function createStaleMoves(resolveBroken, { trace = null, keepKeys = false } = {}) {
  // keepKeys: the history keeps each slot's key beside its move, for slotsBefore's callers (13 Nov 2026, the merge
  // session's P3: scripts/probe-stale-misses.mjs alone); off, the history is as it was, 186 B an entry against 322 B
  // kept (.cache/debug/p3-precision/time/marginal.txt), and nothing here reads the keys either way.
  const games = new WeakMap();

  function gameFor(frames, playerIndices, characterByIndex) {
    let game = games.get(frames);
    if (game) return game;
    // Built once per game, so from the settings' characters even where the first caller
    // passes one frame's (resolveAttacker's charactersOnFrame).
    characterByIndex = settingsCharacters(characterByIndex);
    const keys = Object.keys(frames).map(Number);
    const first = Math.min(...keys);
    game = {
      first,
      last: Math.max(...keys),
      playerIndices,
      characterByIndex,
      frameCharacter: process.env.SDS_NO_FRAME_CHARACTER !== "1",
      names: new Map(playerIndices.map((p) => [p, infoFor(characterByIndex?.get(p))?.name ?? null])),
      simsThrough: first - 1,
      tableThrough: first - 1,
      counter: 0,
      sims: new Map(), // group+player -> { state, counter, moveId, instance, dead, byFrame: FrameRows(frame -> { instance, moveId, state, name }) }
      // Each player's two slots, Popo's and Nana's, their keys and their sims once made, by player as playerIndices is walked
      // (slotsFor; the speed pass, at FrameRows).
      slotsOf: new Map(),
      // `records` and `resets`: every push's record and every reset's frame, kept by frame (stale-records-by-frame, at
      // resetTable).
      // `pushes`: every push in the order made, { frame, key, moveId, anim } (climber-made's madeFactor, below).
      tables: new Map(playerIndices.map((p) => [p, { ...emptyTable(), history: [keepKeys ? { frame: -Infinity, moves: new Array(10).fill(0), keys: new Array(10).fill(null), index: 0 } : { frame: -Infinity, moves: new Array(10).fill(0), index: 0 }], beforePush: new Map(), records: new Map(), resets: [], pushes: [] }])),
      keyGroup: new Map(), // a sim's key -> its slot, "players" or "followers", as minted (madeFactor)
      spawns: new Map(), // item spawn id -> { frame, owner, instance, moveId }
      bombHits: new Map(), // Samus bomb spawn id -> Map of `${group}${victim}:pre` or `:boom` credited -> its frame (bombPick; a `:boom` its latest)
      bombBoom: new Map(), // Samus bomb spawn id -> the first frame it shows in state 3 (bombPick)
      itemLandings: new Map(), // item spawn id -> Map of `${group}${victim}` -> the frames a landing of it was booked on (landingsOf)
      bookings: new Map(), // `${frame}:${group}${victim}` -> [{ attacker, moveId }], each push made for a landing on that fighter (bookedOn)
      building: false,
    };
    games.set(frames, game);
    return game;
  }

  // Phase 1 of a frame: each fighter's state, and the attack instance it
  // carries; KOs clear tables; projectiles that appear take their owner's.
  function advanceSims(game, frames, j) {
    const frame = frames[j];
    for (const p of game.playerIndices) {
      for (const slot of slotsFor(game, p)) {
        const group = slot.group;
        const post = frame?.[group]?.[p]?.post;
        if (!post) continue;
        // By its key where the slot has none yet, as the Map was read: an index given twice shares one sim.
        let sim = (slot.sim ??= game.sims.get(slot.key) ?? null);
        if (!sim) {
          sim = { state: -1, counter: 0, moveId: 1, instance: 0, dead: false, byFrame: new FrameRows(game.first) };
          game.sims.set(slot.key, sim);
          slot.sim = sim;
        }
        // The character this frame records (see the header); a follower is Nana, who never changes.
        let name = game.names.get(p);
        if (game.frameCharacter && group === "players") {
          const picked = game.characterByIndex?.get(p);
          const now = selectIdOnFrame(post, picked);
          if (now !== picked) name = infoFor(now)?.name ?? null;
        }
        const state = post.actionStateId;
        const counter = post.actionStateCounter ?? 0;
        const moveId = moveIdOf(name, state) ?? 1;
        const changed = state !== sim.state;
        const restarted = !changed && counter + 0.5 < sim.counter && renewsOnRestart(name, state, moveId, sim.counter);
        if (changed || restarted) {
          // blade-air-ground (above): a swing's switch between the ground and the air renews nothing.
          const swing = stalePushes() && changed && (name === "Marth" || name === "Roy") && DANCING_BLADE_SWINGS.has(state) && !bladeSwitch(sim.state, state);
          // cross-anim-end (above): a change between two states of one move where the first's animation ended.
          const across = changed && moveId !== 1 && moveId === sim.moveId && renewsAcross(name, sim.state, sim.counter);
          // turn-renewal (above): a Rollout's or an Egg Roll's turn, the x21EC pair run as the change is made.
          const turned = changed && moveId !== 1 && moveId === sim.moveId && renewsOnTurn(name, sim.state, state);
          // rapid-wrap (above): a rapid jab's end entered on its loop's wrap, the pair its Anim runs as it wraps.
          const wrapped = changed && moveId !== 1 && moveId === sim.moveId && renewsOnWrap(name, sim.state, state, sim.counter);
          if (restarted || moveId === 1 || moveId !== sim.moveId || swing || across || turned || wrapped) game.keyGroup.set((sim.instance = ++game.counter), group);
          sim.moveId = moveId;
        }
        if (changed && name === "Bowser" && breathInstance() && BREATH_START_STATES.includes(state)) sim.flames = 0;
        sim.state = state;
        sim.counter = counter;
        // One entry object for a run of frames alike (the speed pass, at FrameRows): an entry is only ever read.
        const row = sim.row;
        sim.row = row && row.instance === sim.instance && row.moveId === sim.moveId && row.state === state && row.name === name ? row : { instance: sim.instance, moveId: sim.moveId, state, name };
        sim.byFrame.set(j, sim.row);
        const dead = inRange(state, DEAD);
        if (dead && !sim.dead) resetTable(game, p, j);
        sim.dead = dead;
      }
    }
    if (bombPick()) {
      for (const item of frame?.items ?? []) {
        if (item?.typeId === SAMUS_BOMB_ITEM && item.state === SAMUS_BOMB_EXPLODING && !game.bombBoom.has(item.spawnId)) game.bombBoom.set(item.spawnId, j);
      }
    }
    for (const item of frame?.items ?? []) {
      if (item?.spawnId == null || game.spawns.has(item.spawnId) || !game.playerIndices.includes(item.owner)) continue;
      const nana = madeByNana(game, frame, item, j, frames[j - 1]);
      // Its maker where it was reflected at birth (reflectedBirthSpawn, above).
      let born = null;
      const kind = reflectedBirthSpawn() ? BORN_MAKER[item.typeId] : null;
      const firingRow = (p) => [j, j - 1].map((t) => game.sims.get(`players${p}`)?.byFrame.get(t)).find((row) => row && row.name === kind && FIRING_MOVES[kind]?.includes(row.moveId));
      if (kind && !nana && !firingRow(item.owner)) {
        const makers = game.playerIndices.filter((p) => p !== item.owner && firingRow(p));
        // Two or more: those whose posts show the shot made on the frame (born-maker-shot, above).
        const shooters = makers.length > 1 && bornMakerShot() ? makers.filter((p) => shotMadeOn(frames, j, p, kind, firingRow(p).moveId)) : makers;
        if (shooters.length === 1) born = firingRow(shooters[0]);
        if (makers.length > 1) trace?.({ frame: j, victim: null, group: "players", attacker: shooters.length === 1 ? shooters[0] : null, damage: 0, what: `a shot reflected at birth, spawn ${item.spawnId} kind ${item.typeId} under ${item.owner}: makers ${makers.join(",")}, shot on the frame ${shooters.join(",")}` });
      }
      const byFrame = game.sims.get(`${nana ? "followers" : "players"}${item.owner}`)?.byFrame;
      let owner = byFrame?.get(j);
      // A jolt's second article takes its owner's identity on the frame it is made (T5, joltSpawnIdentity, above).
      const madeOnContact = joltSpawnIdentity() && JOLT_SECOND_ARTICLES.has(item.typeId);
      for (let back = 1; owner && owner.moveId === 1 && !madeOnContact && back <= SPAWN_LOOKBACK; back++) {
        const earlier = byFrame.get(j - back);
        if (earlier && earlier.moveId !== 1) owner = earlier;
      }
      // The page names a shot reflected at birth by its reflector (doublesKnockouts' reflectorMoveOf, through
      // bornListing -- the owner's 8 Nov 2026 choice, applied to entries in 417f238), and where that reading names
      // nothing, a powershield's move 1, it reads the bookings: they keep the reflector's own move as the table read it
      // before (bookAs), the queue taking the maker's. The game's queue and what the page shows are deliberately apart
      // here (the merge session's coupling check; main walk 4676 f5447, a Sheik's needle a Falco powershielded at
      // birth, whose entry the maker's booking had moved from 10 to 18).
      const bookAs = born ? (owner?.moveId ?? 1) : undefined;
      if (born) owner = born;
      if (!owner) continue;
      const pulled = !!PULLING_MOVES[owner.name]?.includes(owner.moveId);
      // `nana`: made by the slot's Nana (madeByNana), which resolveAttacker's projectile proximity reads
      // (itemOwnFacing; SDS_NO_ITEM_OWN_FACING=1); ~~nothing here reads it~~ *read here too, since 13 Nov 2026, by the
      // unwritten shot's gone shots, which pass over a Nana's, and by climbers-both's test of an item of hers made
      // under another instance (the review of C1, wf_74ae36ed-e7b)*.
      game.spawns.set(item.spawnId, { frame: j, owner: item.owner, instance: owner.instance, moveId: owner.moveId, thrown: pulled || THROWN_ITEM_TYPES.has(item.typeId), nana, ...(born ? { bookAs } : {}) });
      // The first flame of every twelve, made with the breath's instance, then a new one (breathInstance, above).
      if (breathInstance() && item.typeId === KOOPA_FLAME_ITEM && owner.name === "Bowser") {
        const sim = game.sims.get(`players${item.owner}`);
        if (sim) {
          if ((sim.flames ?? 0) % FLAMES_A_INSTANCE === 0) game.keyGroup.set((sim.instance = ++game.counter), "players");
          sim.flames = (sim.flames ?? 0) + 1;
        }
      }
    }
    // A bomb knocked out of its holder's hand takes the move and instance the holder was in (bombDropPush, above), until
    // it is next held: the frame it is listed in its hand again ends the record (`until`).
    if (bombDropPush()) {
      for (const item of frame?.items ?? []) {
        if (!DROPPABLE_BOMB_TYPES.has(item?.typeId)) continue;
        const spawn = game.spawns.get(item.spawnId);
        if (spawn?.drop && spawn.drop.until == null && item.state === BOMB_HELD_STATE && spawn.drop.frame < j) spawn.drop.until = j;
        if (item.state !== BOMB_DROPPED_STATE || !spawn || spawn.drop) continue;
        const was = (frames[j - 1]?.items ?? []).find((it) => it?.spawnId === item.spawnId);
        const holder = frame.players?.[item.owner]?.post;
        const holderWas = frames[j - 1]?.players?.[item.owner]?.post;
        if (!was || was.state !== BOMB_HELD_STATE || was.owner !== item.owner || !holder || !holderWas || !(hitDamage(holder, holderWas) > 0)) continue;
        const at = game.sims.get(`players${item.owner}`)?.byFrame.get(j - 1);
        if (at) spawn.drop = { frame: j, holder: item.owner, moveId: at.moveId, instance: at.instance };
      }
    }
    // Every release from the hand (bombRelease and releaseRead, above): listed out of it on this frame, held by the
    // same owner on the frame before, the holder's move and instance on this frame -- or on the frame before, where the
    // holder took damage on this one, the knock dropping it before the damage state is entered. And a release ends on
    // the frame the bomb is next listed in a hand, anybody's (`until`), as the drop record's does.
    for (const item of frame?.items ?? []) {
      const hand = releaseRead(item?.typeId) ? releaseHand(item?.typeId) : null;
      if (!hand) continue;
      if (hand.includes(item.state)) {
        const standing = releaseOn(game.spawns.get(item.spawnId), j);
        if (standing && standing.until == null && standing.frame < j) standing.until = j;
        continue;
      }
      const spawn = game.spawns.get(item.spawnId);
      if (!spawn || spawn.releases?.some((r) => r.frame === j)) continue;
      const was = (frames[j - 1]?.items ?? []).find((it) => it?.spawnId === item.spawnId);
      if (!was || !hand.includes(was.state) || was.owner !== item.owner || game.sims.has(`followers${item.owner}`)) continue;
      const holderNow = frame.players?.[item.owner]?.post;
      const holderWas = frames[j - 1]?.players?.[item.owner]?.post;
      const hurt = !!holderNow && !!holderWas && hitDamage(holderNow, holderWas) > 0;
      const at = game.sims.get(`players${item.owner}`)?.byFrame.get(hurt ? j - 1 : j);
      // A turnip knocked loose on the frame a Peach's pull ran out: her own Anim, which runs before the hits, ended
      // the pull into Wait or Fall, so the knock copied that state's move, 1. Older main walk 3101: knocked at f7502
      // with her pull at its last counter, 29 of 29, the turnip's instance naming a state the replay never shows; it
      // landed at f7524, her field turning 13 to 1. Main walk 179 f1586 is the other knock at a pull's last counter
      // in the I6 reader's census with the record native or grafted (.cache/debug/residue-pairs/I6/last-frame.txt).
      // Only for a Peach whose Anim ran, unfrozen on the frame before; a turnip alone, the bombs' releases not
      // measured against it.
      const pullEnded = hurt && item.typeId === TURNIP_ITEM && at?.name === "Peach" && PEACH_PULL_STATES.includes(holderWas.actionStateId) && !((holderWas.hitlagRemaining ?? 0) > 0) && holderWas.actionStateCounter >= (getMoveAnimationLength("Peach", holderWas.actionStateId) ?? Infinity);
      if (at) (spawn.releases ??= []).push({ frame: j, holder: item.owner, moveId: pullEnded ? 1 : at.moveId, instance: at.instance });
    }
    game.simsThrough = j;
  }

  // The record factor(..., { beforeOwnAttack }) reads -- the table as it stood before an attack instance's first landing
  // -- kept by frame (on by default; SDS_NO_STALE_RECORDS_BY_FRAME=1 turns it off). beforePush holds one record a key, the
  // latest push's, and resetTable replaces the whole of it at the player's death; so a read made after the simulator has
  // walked past the attacker's next death found no record and fell back on the table before the frame, which already
  // holds the attack's own push -- one step too stale, and only on a container walked that far. Every push appends its
  // record to its key's list (`records`) and every reset its frame (`resets`), with the reading off too, where nothing
  // reads them; with it on the read takes the instance's latest record made before the frame asked, unless a reset
  // falls after that record and at or before that frame, where it falls back on the table before the frame as before:
  // the reading the simulator gives where it has been walked exactly to the frame asked (advanceSims runs a frame's reset
  // before landHits pushes on it), kept by frame. A read that lags the walk is read as of the frame asked, where
  // beforePush reads it as of the walk; the five production reads below that differ are of that kind. It does not model
  // the game's own rule -- a hitbox's factor is fixed when it is made (ftColl_8007ABD0) -- so an Ice Climbers hitbox made
  // before the other climber's death and landing after it is read after the reset (no case found) *(the rule read
  // since, 13 Nov 2026, by exact damage and the stale probe where the other climber pushed between the making and the
  // landing: climber-made and madeFactor; a reset between, with no push, still read after it)*;
  // and a star or fall KO's reset still falls on the first dead frame, where the game resets the table after the KO's
  // countdowns, about 131 and 94 frames on (ft/ft_0D31.c and pl/plstale.c at doldecomp 598987c; the countdowns read off
  // PlCo.dat by the investigation's scratch reader, .cache/debug/inv4-stale-walk-order-fix/read-dead-timers.mjs) -- a
  // defect of its own, unmeasured, which neither reading touches.
  // Found by the residue investigation of 31 Oct 2026 (group stale-walk-order, .cache/debug/inv4-stale-walk-order-fix,
  // its INV4_MODE=v3, and its verifier's independent copy, .cache/debug/inv4-stale-walk-order-verify), all in scratch,
  // not by the harness: the 14 hits whose answers moved with the walk (.cache/debug/hx/order/stale-ko-7.txt and
  // stale-ko-other7.txt) read the factor of the in-order walk at every walk point; over walk 0-600 and the 103 (703
  // games) the order probe's in-order regimes were byte-identical to arm b3h's files, and on a walked container 0 of
  // 49,561 rows moved, against 984 as shipped; read beside the shipped reading on every read in the instance harness's
  // regime (1,487 recorded games, 235,290 reads) and on 340 older games (50,723), it gave the same record and factor on
  // each; in production (computeDoublesStats over every 20th game, 269 doubles games) 5 of 1,185 reads differed, each a
  // Fox's or Falco's down throw landing exactly 1.00 on a broken hit after the walk, read at 1.00 where the walk past
  // the thrower's death gave 0.91, and no answer moved. Not taken: resetTable alone leaving beforePush as it stands (the
  // investigation's v1), under which a second push of a key still hides the first on a walked container (20210223T011037
  // f3138) and a read across a reset takes the record before it (20221206T154300 f671, a 4 landing 4.00 after the Nana's
  // death).
  // As built, in scratch (31 Oct 2026, .cache/debug/build4-W; not by the harness): the 14 read the in-order walk's factor
  // at every walk point, and with the reading off the one shipped before it (stale-ko-src.mjs, stale-ko-on.txt and
  // -off.txt); on a walked container with a fresh result cache none of their nine games' 1,531 rows moves, against 46
  // with the reading off (control-walked-src.mjs); the order probe over walk 0-600 and the 103
  // (.cache/debug/hx/order/vp-order.mjs, run by .cache/debug/build4-W-order.sh, compared by compare-order.mjs) gives
  // arm b3h's gate and off-gate files byte for byte in order and, walked, the in-order answers, the seven of 0-600 that
  // had moved among them; the walked sweep over the 103 and every third game of 0-600 (sweep-walked-src.mjs, 49,561
  // rows) moves none; computeDoublesStats over every
  // 20th game of the main collection (production.mjs, 269 doubles games) gives the same 3,232 knockouts and 622
  // flinchless hits, attacker and method, with the reading on and off; and scripts/probe-stale-misses.mjs over the
  // recorded Fox and Falco doubles games of both collections, this reading and the batch's three Blaster readings on
  // together (stale-misses.mjs), what it gives without them, 72,999 of 73,401 hits and 18,012 of 18,095 at the table's
  // factor, every miss it lists the same.
  // Measured with the other fifteen of build 4 over every scored set (arm b4, 1 Nov 2026: .cache/full-b4,
  // .cache/full-new-b4 and .cache/precision-*-b4.txt against b3d and b3h, every changed answer re-asked under each
  // switch alone, .cache/debug/attr-b4/join.txt, and this switch alone over the 217, .cache/debug/b4/alone-three.txt): in
  // order nothing moves, none of the 217 changed answers being its alone, as batch W measured; its measure is the walked
  // container above (.cache/debug/build4-W/); made the default.
  const recordsByFrame = () => process.env.SDS_NO_STALE_RECORDS_BY_FRAME !== "1";
  // A phantom's half on a grounded fighter read off the frame before's lastHitBy (the broken-hit gate in landHits).
  const groundedHalf = () => process.env.SDS_NO_GROUNDED_HALF !== "1";
  // half-tip-record (14 Dec 2026; SDS_NO_HALF_TIP_RECORD=1 turns it off): where grounded-half finds no player in the
  // frame before's lastHitBy, the tipper read off the tip's own frame, halfStartOf's, where the tip wrote him -- a catch
  // between the tip and the half having set her lastHitBy to 6 (ftColl_80078754; CLAUDE.md, release-six's row). Found
  // on the December set's new games, held out (OUTSTANDING.md 7a, "A third held-out set: the December replays of 5-12
  // Dec 2026"): 20261205T213647, a Jigglypuff's Rest (371) tipped a Sheik let go from a Falco's grab at f476, frozen 7,
  // floor(14/3 + 3), her lastHitBy the Jigglypuff's 0; her teammate Fox caught her at f477, 6, and up-threw her; at f483
  // the half, 14 of the Rest's 28, landed as the freeze ran out, the Jigglypuff's lastAttackLanded turning 13 to 21, and
  // nothing was pushed -- two of the probe's rows, her neutral aerial at f1842 and her Rest at f1909, each one push too
  // fresh or stale until this push.
  const halfTipRecord = () => process.env.SDS_NO_HALF_TIP_RECORD !== "1";
  const lookaheadLanded = () => process.env.SDS_NO_LOOKAHEAD_LANDED !== "1";
  // A push call of `moveId` by a fighter on the frame, read off his own posts (repeat-landed; SDS_NO_REPEAT_LANDED=1
  // restores the turn alone): his lastAttackLanded at the move, and either turned to it on the frame or standing at it
  // with his currentComboCount changed. ftColl_800763C0 (ft/ft_0763.c, doldecomp/melee 2f8eab8) writes x208C and x2090:
  // where his last victim x2094 is empty, x208C the id and x2090 1; where x2094 is the fighter now hit, a repeat of the
  // id (not 1) raises x2090, another id zeroes it and writes x208C; where x2094 is another fighter, nothing. x2090's
  // only other writer is the reset that zeroes x208C with it (Fighter_UnkInitReset_80067C98, ft/fighter.c), and Slippi
  // records its low byte as currentComboCount after every collision of the frame (Recording/SendGamePostFrame.asm,
  // slippi-ssbm-asm d0ce23a). So with the field standing at a move above 1, a count change is at least one call of that
  // move on the frame: a repeat on x2094's own victim (raised), a first landing with x2094 empty and the count not 1
  // (set to 1), or another move and then this one on x2094's victim (zeroed, the field back at the move). The call can
  // come from his hitbox, an item of his with that id, his earlier tip's half, a throw, a release or a transfer
  // (ftColl_8007891C, ftColl_80078998). It is not a new queue entry: the game refuses a pair it holds, as push() does.
  // The low byte can hide a call (256 reads 0) but never invents one. It cannot see a call where x2094 names another
  // fighter, which writes nothing, or one with x2094 empty over a field already at the move and a count already 1,
  // which writes the same values -- S2's roots (OUTSTANDING.md 7a, "A repeat's call read off the combo count -- built";
  // read off the decomp by the build's verification, workflow wf_d7179eef-7f3, .cache/debug/s2-repeat/verify/).
  // Measured (.cache/debug/s2-repeat): 8 tables moved, none an S2 game; of the later hits the two tables grade
  // differently, 17 fit this build's factor and none the old one's alone.
  const callShows = (now, was, moveId, site, twoHit = null) => {
    if (!now || !was || !(moveId > 1) || now.lastAttackLanded !== moveId) return false;
    if (was.lastAttackLanded !== moveId) return true;
    if (process.env.SDS_NO_REPEAT_LANDED === "1") return false;
    if ((now.currentComboCount ?? 0) !== (was.currentComboCount ?? 0)) return true;
    return !!twoHit && process.env.SDS_NO_REPEAT_TWO_HIT !== "1" && twoHit();
  };
  // The freeze a single hit of whole damage d gives (ftCommon_CalcHitlag: floor(d/3 + 3), x1.5 for an electric credit,
  // two thirds crouched, capped at ftCommonData x194, 20), kept here by hand beside resolveAttacker's hitlagForWhole
  // and HITLAG_CAP; and whether a victim's fresh freeze h of damage D can only be the frame's largest whole damage
  // under D -- two hits or more (ftColl_80076640 keeps the largest truncated damage of the frame's hits,
  // x183C_applied): no single hit of D, read both ways (a staled hit lands a hair under its whole number), gives h, and
  // a smaller whole one does.
  const hitlagOfWhole = (d, electric, crouched) => {
    const scaled = Math.trunc(Math.trunc(d * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));
    return Math.min(20, crouched ? Math.trunc(scaled * (2 / 3)) : scaled);
  };
  const frozenAsTwo = (D, h, crouched) => {
    const ds = [...new Set([Math.trunc(D - 0.001), Math.trunc(D), Math.trunc(D + 0.001)])];
    const gives = (d) => hitlagOfWhole(d, false, crouched) === h || hitlagOfWhole(d, true, crouched) === h;
    if (ds.some(gives)) return false;
    for (let d = 0; d < Math.max(...ds); d++) if (gives(d)) return true;
    return false;
  };

  function resetTable(game, p, j) {
    const table = game.tables.get(p);
    Object.assign(table, emptyTable());
    table.beforePush = new Map();
    table.resets.push(j);
    table.history.push(keepKeys ? { frame: j, moves: [...table.moves], keys: [...table.keys], index: table.index } : { frame: j, moves: [...table.moves], index: table.index });
  }

  // `anim`: a push the game makes in its fighter's Fighter_procAnim, ahead of the frame's collisions -- a players
  // slot's throw release (climber-made, above).
  function push(game, p, moveId, key, j, anim = false) {
    if (moveId === 1 || moveId === null) return;
    const table = game.tables.get(p);
    for (let i = 0; i < 10; i++) if (moveId === table.moves[i] && key === table.keys[i]) return;
    table.pushes.push({ frame: j, key, moveId, anim });
    const record = { frame: j, moves: [...table.moves], index: table.index };
    table.beforePush.set(key, record);
    if (table.records.has(key)) table.records.get(key).push(record);
    else table.records.set(key, [record]);
    table.moves[table.index] = moveId;
    table.keys[table.index] = key;
    table.index = table.index === 9 ? 0 : table.index + 1;
    table.history.push(keepKeys ? { frame: j, moves: [...table.moves], keys: [...table.keys], index: table.index } : { frame: j, moves: [...table.moves], index: table.index });
  }

  // Whether any fighter, Popo's or Nana's slot, took damage of a hit on this frame (hitDamage above 0), which every
  // push landHits makes needs (its fast path) *(but a 0 box's landing, which hurts nobody: read ahead of the fast path
  // since 13 Nov 2026, zeroLandings below -- the merge session's review of 32540ff, R2)*.
  function hurtOn(game, frame, prev) {
    for (const p of game.playerIndices) {
      for (const group of GROUPS) {
        const now = frame[group]?.[p]?.post;
        const was = prev[group]?.[p]?.post;
        if (now && was && hitDamage(now, was) > 0) return true;
      }
    }
    return false;
  }

  // A player's two slots (slotsOf, above), made the first time the player is walked.
  function slotsFor(game, p) {
    let pair = game.slotsOf.get(p);
    if (!pair) {
      pair = GROUPS.map((group) => ({ group, key: `${group}${p}`, sim: null }));
      game.slotsOf.set(p, pair);
    }
    return pair;
  }

  // A landing of a hitbox of damage 0 (zero-damage-landing, above; the merge session's V1 of 12 Nov 2026,
  // OUTSTANDING.md 7a, "A 0-damage hitbox's landing pushes -- built"). Read off doldecomp/melee 2f8eab8, in code: a
  // fighter's hitbox reaches ftColl_80076ED8 unless it is a catch's or inert, and its non-tip branch calls
  // ftColl_8007891C -- the stale push and the call (ftColl_800763C0) -- with no test on the damage; the credit
  // (ftColl_8007A06C, the frame's largest knockback) names him on the victim's record; and nobody freezes, the victim's
  // hitlag being the frame's largest whole damage, 0, and an unhurt lander's x1914 0 too. So a 0 box lands as a
  // damaging one does, on a frame nobody is hurt on, which landHits' fast path passes over and its victim loop's damage
  // gate skips: the stale table's residue's V1, four probe rows too stale -- main walk 2252 f2872, a Peach's down
  // throw's 0 landing on the fighter she held, the throw then knocked loose before its release, and main walk 2351
  // f3529, a Jigglypuff's Sing landing on a Fox. Off the disc, the fighter boxes of damage 0 that are neither catch nor
  // inert: Peach's and Kirby's down throws (222), Samus's up throw (221) and the four Sing states (365-368, element
  // nap).
  // The test, by player, no Nana: his collision state -- the frame's for an unhurt attacker, the frame before's for one
  // hurt on the frame or newly in a damage state or DamageSong, one step on at its rate unless frozen 2 or more --
  // holds a 0 box (zeroBoxesOf) whose window is out at the collision counter; and a landing shows, by his call
  // (callShows on the state's move), or by a fighter free on the frame before, newly in a damage state or DamageSong,
  // unhurt, her lastHitBy naming him -- the 0 box's launch, credited to him, which covers a Sing whose call writes (20,
  // 1) over (20, 1). Pushed under the sim's pair of the collision state, booked to nobody; push() refuses a pair
  // queued, so a throw's later release, which pushes the same pair, changes nothing. Measured by the reading over every
  // native-record game (.cache/debug/batch-fgsv/V1/): 57 victims of a 0 box in 55 instances, 56 caught, the one missed
  // a Kirby's 0 on the fighter he held with his call hidden (main walk 2262 f12207). Not caught: a tip of a 0 box,
  // which pushes nothing (its half is 0; read in code, not seen) *(alone: beside another tip of half 1 or more on the
  // same victim and frame, the 0 tip can win the tip log's credit by its larger knockback (ftColl_8007AB80 to
  // ftColl_8007A06C), and as that tip's freeze runs out ftColl_8007BE3C to ftColl_8007891C pushes the 0 box's owner --
  // read in code, not seen, not caught: the merge session's review of 32540ff, R6)*. Measured (.cache/debug/v1-zero/,
  // on 05be832): 89 tables moved over both collections, 7 bookings wrong to right (the sibling's), and the 13 other
  // four-player Kirby games re-scored, ~~the trace blind to a completed down throw~~ *the trace blind to a down throw
  // with nobody hurt between its 0 and the hit that reads the factor -- a Kirby's, a Peach's or a Samus's; the 92 Peach
  // and Samus games with such a 0 re-scored since (R1; no answer, entry or KO moving)*; every moved answer right to
  // right, the same player (15 by the native record, 10 of them Kirby's 1 on the fighter he held; 86 by the older
  // games' sidecars; 84 and two off the gate by lastHitBy); the probe 781 to 785 of 785, V1's four rows mended; the
  // entries' moves and the KOs the same.
  function zeroLandings(game, frames, j) {
    const frame = frames[j];
    const prev = frames[j - 1];
    const out = [];
    const inDamage = (st) => inRange(st, DAMAGE_STATES) || st === DAMAGE_SONG;
    for (const a of game.playerIndices) {
      const an = frame.players[a]?.post;
      const aw = prev.players[a]?.post;
      if (!an || !aw || frame.followers?.[a]?.post || prev.followers?.[a]?.post) continue;
      // The early exit (the merge session's review of 32540ff, C2: zeroLandings was 17-18% of the walk): the state read
      // below is the frame's or the frame before's, by its row's name, so where neither holds a 0 box the test cannot
      // pass -- passed over before anything else is read. Each sim off the player's slot, as advanceSims keeps it.
      // Measured (.cache/debug/v1-speed/): every queue and booking on every frame the same as 02a99bc's over 17 games,
      // 180,195 frames; V1's own cost over twelve games 203 ms to 126 of CPU, on a quiet machine (OUTSTANDING.md 7a, "A
      // 0-damage hitbox's landing pushes — built", its early exit).
      const sim = slotsFor(game, a)[0].sim;
      const rowNow = sim?.byFrame.get(j);
      const rowWas = sim?.byFrame.get(j - 1);
      if (!(rowNow?.name && zeroBoxesOf(rowNow.name, an.actionStateId).length) && !(rowWas?.name && zeroBoxesOf(rowWas.name, aw.actionStateId).length)) continue;
      const hurt = hitDamage(an, aw) > 0 || (inDamage(an.actionStateId) && !inDamage(aw.actionStateId));
      const state = hurt ? aw.actionStateId : an.actionStateId;
      const row = hurt ? rowWas : rowNow;
      if (!row?.name || row.state !== state || !(row.moveId > 1)) continue;
      const boxes = zeroBoxesOf(row.name, state);
      if (!boxes.length) continue;
      const aww = frames[j - 2]?.players?.[a]?.post;
      const step = aww?.actionStateId === aw.actionStateId && aw.actionStateCounter > aww.actionStateCounter ? aw.actionStateCounter - aww.actionStateCounter : 1;
      const counter = hurt ? aw.actionStateCounter + ((aw.hitlagRemaining ?? 0) >= 2 ? 0 : step) : an.actionStateCounter;
      const total = getMoveWindowsTotal(row.name, state);
      const at = windowFrame(row.name, state, counter, total);
      if (!boxes.some((h) => (h.windows ?? []).some((w) => at >= w.start - 0.01 && at < w.end + 0.99))) continue;
      let shows = callShows(an, aw, row.moveId, "zero-damage-landing");
      if (!shows) {
        for (const group of GROUPS) {
          for (const v of game.playerIndices) {
            if (shows || (group === "players" && v === a)) continue;
            const vn = frame[group]?.[v]?.post;
            const vw = prev[group]?.[v]?.post;
            if (!vn || !vw || HELD_BEFORE_ZERO(vw.actionStateId)) continue;
            if (!inDamage(vn.actionStateId) || inDamage(vw.actionStateId) || hitDamage(vn, vw) > 0.0001 || vn.lastHitBy !== a) continue;
            shows = true;
          }
        }
      }
      if (shows) out.push({ player: a, moveId: row.moveId, key: row.instance, state });
    }
    return out;
  }

  // Phase 2 of a frame: the hits that landed on it, pushed once all are known
  // (every hitbox on the frame was made before any of them landed).
  function landHits(game, frames, j) {
    const frame = frames[j];
    const prev = frames[j - 1];
    const pushes = [];
    // A 0 box's landing, pushed before the victim loop and booked to nobody (zeroLandings, above); a frame that has one
    // does not take the fast path below.
    game.zeroOn ??= zeroDamageLanding(); // read once per walk (the review's C2)
    const zero = game.zeroOn && frame?.players && prev?.players ? zeroLandings(game, frames, j) : [];
    for (const z of zero) {
      pushes.push({ player: z.player, moveId: z.moveId, key: z.key, zero: true });
      trace?.({ frame: j, victim: null, group: "players", attacker: z.player, damage: 0, what: `a zero-damage landing, state ${z.state} move ${z.moveId} instance ${z.key}` });
    }
    // A frame on which no fighter took damage -- most of a game -- pushes nothing *(but for a 0 box's landing, read
    // just above, which keeps such a frame off this path: R2)*, books nothing and traces nothing, so nothing below is
    // built for it: the victim loop reads only a fighter hurt on the frame, the second hit pushes only beside one
    // (freshWith(p, true)), and the second shot only where one is (shotGoneBeside), each by hitDamage above 0. Items
    // that are not an array go the full way, which reads them as one (the review). (The speed pass, at FrameRows
    // above.)
    if (!zero.length && frame?.players && prev?.players && (frame.items == null || Array.isArray(frame.items)) && (prev.items == null || Array.isArray(prev.items)) && !hurtOn(game, frame, prev)) {
      game.tableThrough = j;
      return;
    }
    if (frame?.players && prev?.players) {
      const present = new Set((frame.items ?? []).map((item) => item?.spawnId));
      const previous = new Set((prev.items ?? []).map((item) => item?.spawnId));
      // Each item's listing on this frame, by spawn id (the pick's dead items, deadItemOf below).
      const nowItems = new Map((frame.items ?? []).map((item) => [item?.spawnId, item]));
      // A Samus bomb whose timer read 0 or under the frame before explodes in this frame's Anim, before any hit lands
      // (itSamusBomb_UnkMotion_PreProcess -> it_802B53CC, it/kinds/itsamusbomb.c; Anim is the item's proc link 1, its
      // hits links 13 and 14, it/item.c, all at 79b13a3): whatever it lands now is its explosion's (bombPick, above).
      const bombBoomsNow = (item) =>
        item.state === SAMUS_BOMB_EXPLODING || (previous.has(item.spawnId) && item.state >= 0 && item.state < SAMUS_BOMB_EXPLODING && item.expirationTimer <= 0);
      // A fighter frozen by a hit of their own starting on this frame. Hurt and hit alike read
      // the frame's damage less the magnifying glass's point, which no hit dealt (hitDamage).
      const frozeFresh = (p, group = "players") => {
        const now = frame[group]?.[p]?.post;
        const was = prev[group]?.[p]?.post;
        return !!now && !!was && (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && !(hitDamage(now, was) > 0);
      };
      // A phantom's half by the game's own clock (knocked-tipper-half, above; the reading's strict.mjs): the half
      // lands in the victim's procCollResolve on the frame her dmg.x189C, set at the tip to the tip's freeze, counts
      // out, and only with no knockback on her that frame (ft/fighter.c, its x18a0 and kb_applied branches, doldecomp
      // 2f8eab8). So: she was frozen on the frame before; not frozen afresh on this one but beside a landing of her
      // own (her field or count changed); no launch written (attackX and attackY, the old one's shrink aside -- the
      // reading's copy of resolveAttacker's launchWritten, without its LAUNCH_SHRINK_MAX bound) and no damage state
      // entered; and a frame t in the 25 before on which she froze afresh with no damage, neither side of it in a
      // guard state, her field and count standing, the freeze j - t long.
      // halfStartOf gives the tip's frame t, or null; halfNow, whether there is one (melee-item-half reads t).
      const halfStartOf = (vGroup, vIdx) => {
        const now = frame[vGroup]?.[vIdx]?.post;
        const was = prev[vGroup]?.[vIdx]?.post;
        if (!now || !was || !((was.hitlagRemaining ?? 0) > 0)) return null;
        // A fall of more than 1 is a fresh freeze, an overwrite, not the countdown (23 Nov 2026, half-hitlag-overwrite;
        // SDS_NO_HALF_HITLAG_OVERWRITE=1): Fighter_procHitlag takes 1 a frame, and a hit on a fighter already frozen
        // writes its own freeze (CLAUDE.md, "Two hits on one frame show in the freeze") -- main walk 3662 f4927, a laser's
        // tip on a Sheik frozen by her own forward aerial, 6 to 3 (OUTSTANDING.md 7a, "Four stale-table rows read: two
        // lasers that pushed nothing, two halves", and "... built"). Any no-damage overwrite passes, not only a tip's: the
        // victim's own landing (Fighter_procCollResolve) and a holder's shared freeze (ftCo_8008EC90) write lower ones too,
        // a hole the higher overwrites already had (the review, workflow half-readings-review). A fractional fall, an
        // electric or crouched freeze, is still read as the countdown: a missed overwrite, not a wrong one.
        const freshOn = (n, w) => (n.hitlagRemaining ?? 0) > 0 && !((w.hitlagRemaining ?? 0) > 0 && n.hitlagRemaining < w.hitlagRemaining && !(halfHitlagOverwrite() && w.hitlagRemaining - n.hitlagRemaining > 1.0001));
        const ownLanding = now.lastAttackLanded !== was.lastAttackLanded || now.currentComboCount !== was.currentComboCount;
        if (freshOn(now, was) && !ownLanding) return null;
        const r = [now.selfInducedSpeeds?.attackX ?? 0, now.selfInducedSpeeds?.attackY ?? 0];
        const o = [was.selfInducedSpeeds?.attackX ?? 0, was.selfInducedSpeeds?.attackY ?? 0];
        const launch =
          Math.hypot(o[0], o[1]) < 0.001
            ? Math.hypot(r[0], r[1]) >= 0.001
            : ![0, 1].every((c) => (Math.abs(r[c]) < 0.002 || Math.sign(r[c]) === Math.sign(o[c])) && Math.abs(r[c]) <= Math.abs(o[c]) + 0.002);
        // A launch turned as the victim's freeze runs out is her DI, not a launch written (23 Nov 2026, half-di-turn;
        // SDS_NO_HALF_DI_TURN=1): a damage state sets ftCo_Damage_OnExitHitlag as the post-hitlag callback, which turns
        // the launch left by trajectory DI (ftCo_8008E5A4, at most ftCommonData x1A8 degrees, 18 off PlCo.dat, the stick at
        // most 1; the L/R rescale by x1AC, 1.0, keeping it) and keeps its length, less the frame's decay (x204, 0.051, in
        // the air; on the ground the victim's traction, so a grounded turn is missed, not misread) -- main walk 664 f3589, a Captain Falcon's (-1.3203, 1.2750) to (-1.0870, 1.4151), recomputed off her
        // stick to four places (OUTSTANDING.md 7a, "Four stale-table rows read: two lasers that pushed nothing, two
        // halves"). Read only on a victim in a damage state on both frames, her old launch not under 0.001.
        const diTurn = () => {
          if (!halfDiTurn() || !inRange(now.actionStateId, DAMAGE_STATES) || !inRange(was.actionStateId, DAMAGE_STATES)) return false;
          const lo = Math.hypot(o[0], o[1]), lr = Math.hypot(r[0], r[1]);
          if (lo < 0.001 || lr > lo + 0.002 || lr < lo - LAUNCH_DECAY - 0.002) return false;
          const cos = (o[0] * r[0] + o[1] * r[1]) / (lo * lr);
          return cos >= Math.cos((18.5 * Math.PI) / 180);
        };
        if ((launch && !diTurn()) || (inRange(now.actionStateId, DAMAGE_STATES) && !inRange(was.actionStateId, DAMAGE_STATES))) return null;
        for (let t = j - 1; t >= j - 25; t--) {
          const n = frames[t]?.[vGroup]?.[vIdx]?.post;
          const w = frames[t - 1]?.[vGroup]?.[vIdx]?.post;
          if (!n || !w) return null;
          if (!freshOn(n, w) || hitDamage(n, w) > 0.0001 || inRange(n.actionStateId, GUARD) || inRange(w.actionStateId, GUARD)) continue;
          if (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount) continue;
          if (Math.round(n.hitlagRemaining) === j - t) return t;
        }
        return null;
      };
      const halfNow = (vGroup, vIdx) => halfStartOf(vGroup, vIdx) != null;
      // Any hit window of a players slot's state out on frame k, at its counter there, the loop's as twoHitBeside reads
      // it (melee-item-half, in landHits' melee branch); with oneOn, the state of k one frame on at its own rate, as
      // twoHitBeside reads an attacker hurt on the frame -- the state the next frame's collisions may have seen -- but
      // stepping a tipper frozen there too, where twoHitBeside holds a frozen attacker's counter, which can only close
      // the gate.
      const boxOutAt = (p, k, oneOn = false) => {
        const post = frames[k]?.players?.[p]?.post;
        const name = game.sims.get(`players${p}`)?.byFrame.get(k)?.name;
        if (!post || !name) return false;
        const before = frames[k - 1]?.players?.[p]?.post;
        const step = before?.actionStateId === post.actionStateId && post.actionStateCounter > before.actionStateCounter ? post.actionStateCounter - before.actionStateCounter : 1;
        const counter = (windowCounter(post) ?? 0) + (oneOn ? step : 0);
        return (getMoveHitFrameWindows(name, post.actionStateId) ?? []).some(({ totalFrames, start, end }) => {
          const f = windowFrame(name, post.actionStateId, counter, totalFrames);
          return f >= start - 0.01 && f < end + 0.99;
        });
      };
      // An item's half (melee-item-half, phantom-item-half): for a players slot a with no Nana on the landing frame, a
      // half by its own clock on the victim whose tip was his (her lastHitBy there his, or 6), no Nana at the tip or
      // the one before, no hit window of his out on the tip's frame, the one before or the one before's state one frame
      // on, and the nearest item of his within VANISHED_PROJECTILE_RADIUS of her on the tip's frame or the one before
      // that passes the pick's item-alone tests, is not thrown, released or dropped, and has a spawn move not 1: { tip,
      // best }, best the item, its spawn and its distance; null otherwise. Lifted from melee-item-half's own code, the
      // same tests in the same order.
      const itemHalfOf = (a, vGroup, vIdx) => {
        if (frame.followers?.[a]?.post) return null;
        const tip = halfStartOf(vGroup, vIdx);
        const tipCredit = tip != null ? frames[tip]?.[vGroup]?.[vIdx]?.post?.lastHitBy : null;
        const gate =
          tip != null &&
          (tipCredit === a || tipCredit === 6) &&
          !frames[tip]?.followers?.[a]?.post &&
          !frames[tip - 1]?.followers?.[a]?.post &&
          !boxOutAt(a, tip - 1) &&
          !boxOutAt(a, tip - 1, true) &&
          !boxOutAt(a, tip);
        if (!gate) return null;
        let best = null;
        // Every candidate by spawn id, its root's nearest over the two listings and its laser beam on the tip's frame
        // (item-half-beam, above).
        const cands = new Map();
        for (const k of [tip - 1, tip]) {
          const vp = frames[k]?.[vGroup]?.[vIdx]?.post;
          if (!vp) continue;
          for (const it of frames[k]?.items ?? []) {
            if (it?.owner !== a || WEAPON_ITEM_TYPES.has(it.typeId) || propItemType(it.typeId)) continue;
            // The pick's state tests that read the item alone, at the tip: an arrow or a needle not flying, a missile
            // gone off, an item held in the hand, a Sheik's stored needles on any listing (stored-needle) -- none
            // carrying a hitbox.
            if (stuckArrow() && ARROW_ITEM_TYPES.has(it.typeId) && it.state !== ARROW_FLYING_STATE) continue;
            if (stillNeedle() && (it.typeId === SHEIK_NEEDLE_ITEM || (kirbyStillNeedle() && it.typeId === KIRBY_NEEDLE_ITEM)) && it.state !== NEEDLE_FLYING_STATE) continue;
            if (samusExplodeBooking() && it.typeId === SAMUS_MISSILE_ITEM && SAMUS_MISSILE_EXPLODED_STATES.has(it.state)) continue;
            if (storedNeedle() && STORED_NEEDLE_ITEMS.has(it.typeId)) continue;
            if (heldItem() && HELD_ITEM_STATES[it.typeId]?.includes(it.state)) continue;
            if (itemHalfFoxLaser() && ZERO_KNOCKBACK_ITEMS.has(it.typeId)) continue;
            const d = Math.hypot(it.positionX - vp.positionX, it.positionY - vp.positionY);
            const spawn = game.spawns.get(it.spawnId);
            if (d > VANISHED_PROJECTILE_RADIUS || !spawn || spawn.moveId === 1 || spawn.thrown || spawn.drop || spawn.releases?.length) continue;
            if (!best || d < best.d) best = { d, spawn, it };
            const c = cands.get(it.spawnId) ?? { d, spawn, it };
            c.d = Math.min(c.d, d);
            cands.set(it.spawnId, c);
          }
        }
        // Two or more instances: the beams decide where every candidate is a laser with a beam read (item-half-beam).
        const instances = new Set([...cands.values()].map((c) => c.spawn.instance));
        if (best && instances.size > 1 && itemHalfBeam()) {
          // Each candidate's beam off its own listing and hers the frame before the tip, whatever its distance there.
          const before = frames[tip - 1]?.items ?? [];
          const vWas = frames[tip - 1]?.[vGroup]?.[vIdx]?.post;
          const list = [...cands.values()].map((c) => {
            const order = before.findIndex((it) => it?.spawnId === c.it.spawnId);
            const b = order >= 0 && vWas && LASER_LAST_HITBOX[c.it.typeId] != null ? laserBeam(frames, tip, before[order], vWas) : null;
            return { ...c, order, beam: b ? b.distance : Infinity, reaches: !!b && b.distance <= b.reach };
          });
          const read = list.every((c) => c.beam < Infinity);
          const reaching = read ? list.filter((c) => c.reaches).sort((x, y) => x.order - y.order) : [];
          const ranked = read ? [...list].sort((x, y) => x.beam - y.beam) : null;
          const tie = ranked && !reaching.length && ranked.some((c) => c !== ranked[0] && c.spawn.instance !== ranked[0].spawn.instance && Math.abs(c.beam - ranked[0].beam) < 1e-9);
          const pick = reaching[0] ?? (ranked && !tie ? ranked[0] : null);
          if (pick) {
            const how = reaching.length ? `the first listed of ${reaching.length} within reach` : "the nearest, none within reach";
            trace?.({ frame: j, victim: vIdx, group: vGroup, attacker: a, damage: 0, what: `item-half pick: by the beam, ${how}, spawn ${pick.it.spawnId} (${pick.beam.toFixed(1)} off)${pick.it.spawnId === best.it.spawnId ? ", the root's the same" : ` over the root's spawn ${best.it.spawnId}`} among ${instances.size} instances` });
            best = { d: pick.d, spawn: pick.spawn, it: pick.it };
          } else trace?.({ frame: j, victim: vIdx, group: vGroup, attacker: a, damage: 0, what: `item-half pick: by the root, spawn ${best.it.spawnId}, among ${instances.size} instances (${ranked ? "the beams tie" : "a candidate with no beam read"})` });
        }
        return best ? { tip, best } : null;
      };
      // A repeat's call that changes neither field, read off the victim beside it (repeat-two-hit;
      // SDS_NO_REPEAT_TWO_HIT=1 turns it off), asked by callShows where the attacker's field stands at the move and his
      // count did not change -- the call of (M, 1) written over (M, 1) with his last victim x2094 empty, or a landing
      // with x2094 another fighter, which ftColl_800763C0 does not write: the stale table's residue's S2
      // (OUTSTANDING.md 7a, "A repeat's call read off the combo count -- built", its S2 roots). His hitbox is out at
      // the collisions (the state they saw: the frame before's one frame on, at its own rate, for an attacker hurt or
      // knocked loose on the frame, the frame's otherwise; getMoveHitFrameWindows), or this is the second shot's site;
      // a fighter near him (SECOND_HIT_RADIUS, or within 60 of a shot of his gone on the frame) is hurt and frozen
      // afresh as by two hits (frozenAsTwo, the crouch as post.crouchedAtHit has it); and nothing else explains the
      // second hit -- no other fighter's record write on the frame (his field turned or his count changed; a shielder's
      // unhurt freeze is no landing), no other owner's item gone within 60 of her. The S2 verification's judge's B''
      // (workflow wf_d7179eef-7f3, .cache/debug/s2-repeat/verify/), narrowed by mechanism after its held-out reading
      // (below) and kept as the default: graded on 45 older replays that played no part in choosing it, 56 later hits
      // fit its factor alone and none the old one's; every push it adds an exact sum of the credited hit and his; 19
      // probe misses mended and none broken; arm b2a, every moved answer right to right, none wrong or open
      // (OUTSTANDING.md 7a, "S2's roots read by the victim's two-hit freeze -- built").
      const twoHitBeside = (a, site) => {
        const an = frame.players[a]?.post;
        const aw = prev.players[a]?.post;
        if (!an || !aw) return false;
        if (site !== "shot") {
          const before = hitDamage(an, aw) > 0.001 || site === "knocked";
          const aww = frames[j - 2]?.players[a]?.post;
          const state = before ? aw.actionStateId : an.actionStateId;
          const step = aww?.actionStateId === aw.actionStateId && aw.actionStateCounter > aww.actionStateCounter ? aw.actionStateCounter - aww.actionStateCounter : 1;
          const counter = before ? windowCounter(aw) + ((aw.hitlagRemaining ?? 0) >= 2 ? 0 : step) : windowCounter(an);
          const name = game.sims.get(`players${a}`)?.byFrame.get(before ? j - 1 : j)?.name;
          const windows = name ? getMoveHitFrameWindows(name, state) : [];
          const out = windows.some(({ totalFrames, start, end }) => {
            const f = windowFrame(name, state, counter, totalFrames);
            return f >= start - 0.01 && f < end + 0.99;
          });
          if (!out) return false;
        }
        // A gone item that could have landed: not one whose timer ran out, which left the list on its own
        // (LASER_EXPIRY_THRESHOLD), nor a needle out of its flying state the frame before, which carries no hitbox
        // (NEEDLE_FLYING_STATE) -- main walk 218 f219, a needle stuck since f99 leaving on its timer beside two of
        // another Sheik's flying needles, admitted as a landed shot before this.
        const goneLive = (item) => !!item && !present.has(item.spawnId) && !(item.expirationTimer != null && item.expirationTimer <= LASER_EXPIRY_THRESHOLD) && !(item.typeId === SHEIK_NEEDLE_ITEM && item.state !== NEEDLE_FLYING_STATE);
        const gone = site === "shot" ? (prev.items ?? []).filter((item) => item?.owner === a && goneLive(item)) : [];
        const twoHit = [];
        for (const group of ["players", "followers"]) {
          for (const v of game.playerIndices) {
            if (group === "players" && v === a) continue;
            const n = frame[group]?.[v]?.post;
            const w = prev[group]?.[v]?.post;
            if (!n || !w) continue;
            const D = hitDamage(n, w);
            if (!(D > 0.001)) continue;
            const near = site === "shot" ? gone.some((item) => Math.hypot(item.positionX - w.positionX, item.positionY - w.positionY) <= 60) : Math.hypot(n.positionX - an.positionX, n.positionY - an.positionY) <= SECOND_HIT_RADIUS;
            const fresh = (n.hitlagRemaining ?? 0) > 0 && !((w.hitlagRemaining ?? 0) > 0 && n.hitlagRemaining < w.hitlagRemaining);
            // Her own landing on the frame sets her freeze to its own (Fighter_procCollResolve), so a victim whose
            // record wrote is no evidence of two hits -- main walk 5222 f88, a thrown Ganondorf let go, his body's 6
            // landing on Captain Falcon, frozen 5 by it beside the release's 11. *Only where her hit gave no
            // knockback: her own landing's x1914 sets her freeze only where kb_applied is 0, a launched victim freezing
            // by ftCommon_CalcHitlag(x183C_applied) whatever she landed (Fighter_procCollResolve, doldecomp 2f8eab8);
            // for a knockback hit the condition has no basis in the game and costs coverage only, unmeasured (the
            // merge session's review of S3, 13 Nov 2026, R5).*
            const landedToo = n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount;
            if (near && fresh && !landedToo && frozenAsTwo(D, n.hitlagRemaining, !!n.crouchedAtHit)) twoHit.push({ group, v, w, credited: n.lastHitBy });
          }
        }
        if (!twoHit.length) return false;
        // A third fighter's landing: anybody but him, the two-hit victims and the fighters credited with them (each
        // victim's lastHitBy, the frame's other hit), whose record wrote on the frame.
        const party = (group, v) => (group === "players" && v === a) || twoHit.some((h) => (h.group === group && h.v === v) || (group === "players" && h.credited === v));
        for (const group of ["players", "followers"]) {
          for (const v of game.playerIndices) {
            if (party(group, v)) continue;
            const n = frame[group]?.[v]?.post;
            const w = prev[group]?.[v]?.post;
            if (n && w && (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount)) return false;
          }
        }
        const othersGone = (prev.items ?? []).filter((item) => item && item.owner !== a && goneLive(item));
        return twoHit.some((h) => !othersGone.some((item) => item.owner !== h.credited && Math.hypot(item.positionX - h.w.positionX, item.positionY - h.w.positionY) <= 60));
      };
      // Each push this loop makes is booked to the fighter it landed on (bookings, read by bookedOn): the pushes made since
      // an iteration began are that iteration's, so the next iteration, and the loop's end, file them. The second hits
      // pushed after the loop land on nobody named and are booked to none.
      let bookedFrom = 0;
      let bookedFor = null;
      // A thrown fighter's own hitbox's landing (thrownBodyNoPush, above): the iteration's pushes are booked, and marked
      // to be left out of the queue.
      let bodyOnly = false;
      const book = () => {
        if (bookedFor !== null && pushes.length > bookedFrom) {
          if (bodyOnly) for (let i = bookedFrom; i < pushes.length; i++) if (!pushes[i].release) pushes[i].bookOnly = true;
          game.bookings.set(`${j}:${bookedFor}`, pushes.slice(bookedFrom).map(({ player, moveId, bookAs }) => ({ attacker: player, moveId: bookAs ?? moveId })));
        }
        bookedFrom = pushes.length;
        bookedFor = null;
        bodyOnly = false;
      };
      for (const v of game.playerIndices) {
        for (const group of ["players", "followers"]) {
          book();
          bookedFor = `${group}${v}`;
          const post = frame[group]?.[v]?.post;
          const before = prev[group]?.[v]?.post;
          if (!post || !before || !(hitDamage(post, before) > 0.0001)) continue;
          const freshFreeze = (post.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0 && post.hitlagRemaining < before.hitlagRemaining);
          const raw = post.lastHitBy;
          let attacker = game.playerIndices.includes(raw) && !(raw === v && group === "players") ? raw : null;
          // A throw's release credited to nobody (release-six, above; the merge session's G2 of 12 Nov 2026,
          // OUTSTANDING.md 7a, "A release on a grounded victim, lastHitBy 6, is pushed -- built"). Read off
          // doldecomp/melee 2f8eab8, in code: the release runs in the thrower's Anim (ftCo_800DD724 -> ftCo_800DE2A8 ->
          // ftCo_800DDDE4), which pushes his move unconditionally (ftColl_8007891C, his call written beside it by
          // ftColl_800763C0), adds its damage to the victim's sum and credits him (ftColl_80078710 -> ftColl_8007861C);
          // a down throw forces her into DamageFlyTop (ftCo_800DE7C0, ftCo_8008DCE0), and every state change zeroes
          // kb_applied (Fighter_ChangeMotionState), so where her Coll lands her at once (ftCo_DamageFly_Coll ->
          // ftCo_8009794C, grounded) her procCollResolve takes the no-knockback branch, whose ftCommon_800804FC writes
          // lastHitBy 6 over the thrower's credit for a grounded fighter, the record (x18ec) keeping his instance.
          // Measured over every native-record game (the reading's census, .cache/debug/batch-fgsv/G2/census-raw.jsonl,
          // read off the replay's own airborne byte): of 12,041 plain releases, every grounded one read 6 and none the
          // thrower. This loop is keyed on lastHitBy, so it never asked the thrower, and the push was lost: the stale
          // table's residue's G2, five probe rows too stale -- second-set walk 51 f327 and walk 52 f11677, a Mario's
          // down throw landing a Game & Watch at once.
          // The test: lastHitBy 6; the victim in a Thrown state on the frame before and out of it now; exactly one
          // players or followers slot in the paired throw on the frame before (throwPairHolds), a players slot -- ~~a
          // Nana's left to nanaThrew, below~~ *a Nana's not read: nanaThrew needs lastHitBy's attacker and is computed
          // before the broken-hit gate, so it never runs on a 6, and a Nana's release reading 6 ends at that gate
          // unbooked (the merge session's review of 05be832, R4)* (the reading's skeptic: three Nana releases read 6,
          // her call standing on each; no push lost on them -- at second-set 275 f5430 her up throw's own hitbox had
          // queued the pair at f5420); his sim's move on the frame before above 1 and his call showing it (callShows:
          // his field turned to it, or standing at it with his count changed -- the write made only beside a push); he
          // unhurt, not frozen afresh and in the same throw state. Then he is the attacker, and the release branch
          // reads the frame as it reads a release lastHitBy credits to him. A release whose call stands -- ~~a Fox's or
          // Falco's down throw, whose lasers pushed the same pair first, 154 of the 161 with damage~~ *154 of the 161
          // with damage: 150 Fox's or Falco's down throws, whose lasers land first, a Sheik's back and down throw, a
          // Captain Falcon's back throw and a Nana's up throw, the pair already queued by an earlier landing of the
          // throw, its own hitbox or a laser (the merge session's review of 05be832, R5)* -- is left as it was, the
          // game refusing that pair. It reads no grounded test, and catches a release on which another fighter's grab
          // connects too *(5 of the 11 tables it moved, the victim ending airborne: R1)* (main walk 2768 f6193, the
          // known-bad-truth frame), the 6 the catch's (ftColl_80078754), the release having run first. Measured
          // (.cache/debug/g2-releasesix/, on 6973fd4): 11 tables one push heavier over both collections, each booking
          // the release; every moved answer right to right, the same player (2 by the native record, 5 in the second
          // set, 6 by the older games' sidecars and the same 6 by lastHitBy); the probe 441 to 446 of 446, G2's five
          // rows mended; the entries and KOs the same. Two older bookings grade wrong against a record naming the
          // thrower's own Nana's grab (main 157 f7069, 1325 f7805), ~~main 2768 f6193's known-bad-truth shape~~ *(no
          // known-bad-truth case: that file corrects a player, and here Popo and Nana share the index, the player
          // right, only the instance differing, the catch writing it after the release's damage -- the merge session,
          // 13 Nov 2026)*; by damage they are the release's, the release's 6 at his own 0.92 and 0.94, 5.52 and 5.64;
          // no harness scores these two bookings, and the entries and KOs are unchanged.
          if (attacker === null && releaseSix() && raw === 6 && THROWN.includes(before.actionStateId) && !THROWN.includes(post.actionStateId)) {
            const slots = [];
            for (const g of GROUPS) for (const q of game.playerIndices) if (!(g === group && q === v) && throwPairHolds(before.actionStateId, prev[g]?.[q]?.post, g === "followers")) slots.push([g, q]);
            if (slots.length === 1 && slots[0][0] === "players") {
              const q = slots[0][1];
              const qn = frame.players[q]?.post;
              const qw = prev.players[q]?.post;
              const rel = game.sims.get(`players${q}`)?.byFrame.get(j - 1);
              if (qn && qw && rel && rel.moveId > 1 && callShows(qn, qw, rel.moveId, "release-six") && !(hitDamage(qn, qw) > 0) && !frozeFresh(q) && qn.actionStateId === qw.actionStateId) {
                attacker = q;
                trace?.({ frame: j, victim: v, group, attacker: q, damage: hitDamage(post, before), what: `release-six: state ${rel.state} move ${rel.moveId} instance ${rel.instance}, field ${qw.lastAttackLanded}->${qn.lastAttackLanded} count ${qw.currentComboCount}->${qn.currentComboCount}` });
              }
            }
          }
          // A throw's release beside another fighter's hit on the thrown fighter (release-beside-hit, above; the merge
          // session's R1 of 12 Nov 2026, OUTSTANDING.md 7a, "A throw's release beside another's hit is pushed —
          // built"). Read off doldecomp/melee 2f8eab8, in code: every throw's Anim callback lets go through
          // ftCo_800DD724, ftCo_800DE2A8 and ftCo_800DDDE4, in the thrower's Fighter_procAnim, before any of the
          // frame's collisions; ftCo_800DDDE4 calls ftColl_8007891C(thrower, victim) unconditionally -- his stale push
          // under his throw's (x2068, x206C) and, through ftColl_800763C0, his lastAttackLanded and count -- lands the
          // release's damage (ftColl_80076640) and credits him (ftColl_80078710). A hit on the thrown fighter later in
          // the frame is credited over it by ftColl_8007A06C, which takes the largest knockback among the logged hits,
          // the release never among them: so on such a frame lastHitBy and the record name the other hit, and this
          // loop, keyed on lastHitBy's attacker, never asked the thrower (throwRelease asks only him). The stale
          // table's residue's R1 (7a, "The stale table's own residue, classified"): main walk 2370 f8226, a Marth's
          // forward throw's 4 beside his teammate Sheik's forward aerial's 13, 17.00 at factor 1; main 2528 f399;
          // second-set 74 f6155; second-set 104 f5913, a Fox's laser beside the release, which freezes nobody; and
          // older walk 4853 f12013, a Sheik's needle beside a Fox's back throw.
          // The test, in the game's order: the victim was Thrown on the frame before and is not now (the release's own
          // ftCo_8008DCE0 puts her in a damage state inside procAnim); one players slot alone was in the paired throw
          // on the frame before (throwPairHolds), no followers slot paired and he with no Nana; lastHitBy names another
          // player; his lastAttackLanded turned on the frame to the move the sim reads for him on the frame before --
          // the push's own write, which ftColl_800763C0 makes only beside it; and he is unfrozen, unhurt and in the
          // same throw state -- a release freezes nobody, a fresh freeze is his throw's own hitbox landing, and a
          // changed state a knock-loose (ftCo_800DE2F0, which pushes nothing) or a transfer, which hurtLanded and
          // knockedLanding read. Pushed under the sim's instance on the frame before, as throwRelease pushes it, booked
          // to the thrown fighter, and kept off the book-only mark a thrown body's landing puts on the iteration. Not
          // read: a release whose write is hidden -- his field already the throw at count 1, his last victim another
          // fighter, or a same-frame landing of his writing over it -- of which the reading's skeptic counted 22, 21 a
          // repeat push() refuses; a lastHitBy of 6; the cargo throws (271-274, 361-368), which release by the same
          // call; and a command grab's release.
          if (releaseBesideHit() && THROWN.includes(before.actionStateId) && !THROWN.includes(post.actionStateId)) {
            const throwers = game.playerIndices.filter((q) => !(group === "players" && q === v) && throwPairHolds(before.actionStateId, prev.players?.[q]?.post, false));
            const nanas = game.playerIndices.filter((q) => !(group === "followers" && q === v) && throwPairHolds(before.actionStateId, prev.followers?.[q]?.post, true));
            const q = throwers.length === 1 && nanas.length === 0 ? throwers[0] : null;
            const qn = q === null ? null : frame.players[q]?.post;
            const qw = q === null ? null : prev.players[q]?.post;
            const rel = q === null ? null : game.sims.get(`players${q}`)?.byFrame.get(j - 1);
            if (
              qn && qw && rel && rel.moveId !== 1 && (releaseBesideClimber() || !frame.followers?.[q]?.post) && game.playerIndices.includes(raw) && raw !== q &&
              qn.lastAttackLanded !== qw.lastAttackLanded && qn.lastAttackLanded === rel.moveId &&
              !frozeFresh(q) && !(hitDamage(qn, qw) > 0) && qn.actionStateId === qw.actionStateId
            ) {
              pushes.push({ player: q, moveId: rel.moveId, key: rel.instance, release: true, anim: true });
              trace?.({ frame: j, victim: v, group, attacker: q, damage: hitDamage(post, before), what: `a release beside another's hit, thrower in state ${rel.state} move ${rel.moveId} instance ${rel.instance}` });
            }
          }
          // Two Fox Blaster shots on the victim on the frame, both pushed, whatever lastHitBy names (blasterPairOn;
          // on by default, SDS_NO_TWO_SHOTS_PUSH=1 turns it off): the record names one shot at most, and the grounded
          // victims this was read on name none.
          const pair = process.env.SDS_NO_TWO_SHOTS_PUSH !== "1" && group === "players" && !freshFreeze ? blasterPairOn(game, frames, j, v) : null;
          if (pair) {
            for (const s of pair.shots) {
              const made = s.kind === "listed" ? game.spawns.get(s.spawnId) : game.sims.get(`players${s.owner}`)?.byFrame.get(j);
              if (made) pushes.push({ player: s.owner, moveId: made.moveId, key: made.instance, bookAs: made.bookAs });
              // The listed laser's landing booked as the projectile pick's are, below (landingsOf).
              if (s.kind !== "listed") continue;
              if (!game.itemLandings.has(s.spawnId)) game.itemLandings.set(s.spawnId, new Map());
              const landed = game.itemLandings.get(s.spawnId);
              if (!landed.has(`${group}${v}`)) landed.set(`${group}${v}`, []);
              landed.get(`${group}${v}`).push(j);
            }
            trace?.({ frame: j, victim: v, group, attacker, damage: hitDamage(post, before), what: `two Blaster shots: ${pair.shots.map((s) => `P${s.owner} ${s.kind} made f${s.made}`).join(" + ")}` });
            continue;
          }
          // The pick's dead items (deadItemReads, above): true where the item, as the pick has it (its listing on the frame
          // before, or on this one where it is first listed here), cannot have landed on this victim on this frame.
          const fighterPosts = (p) => [prev.players?.[p]?.post, frame.players?.[p]?.post];
          const newlyIn = (was, now, test) => !!now && test(now.actionStateId) && !(was && test(was.actionStateId));
          const scaledState = (s) => s != null && (CAPTURED.some((r) => inRange(s, r)) || THROWN.includes(s) || inRange(s, CARGO_THROWN) || s === 325 || s === 326 || inRange(s, KIRBY_YOSHI_EGG));
          const deadItemOf = (item, vanished, inPull) => {
            const listedBefore = previous.has(item.spawnId);
            const nowCopy = nowItems.get(item.spawnId) ?? null;
            if (deadTurnip() && !inPull && item.typeId === TURNIP_ITEM && listedBefore && item.state === TURNIP_BOUNCED_STATE) return true;
            if (spentLinkBomb() && !inPull && LINK_BOMB_ITEMS.has(item.typeId) && listedBefore) {
              if (item.state === LINK_BOMB_EXPLODING && item.expirationTimer != null && LINK_BOMB_TIMER_START - item.expirationTimer > LINK_BOMB_WINDOW[item.typeId]) return true;
              if (LINK_BOMB_IDLE_STATES.has(item.state) && nowCopy && LINK_BOMB_IDLE_STATES.has(nowCopy.state)) return true;
            }
            if (unturnedTurnip() && !inPull && item.typeId === TURNIP_ITEM && listedBefore && nowCopy && (item.state === 2 || item.state === 3) && nowCopy.state === item.state) {
              const still = item.velocityX === 0 && item.velocityY === 0;
              const turned = Math.sign(nowCopy.velocityX) !== Math.sign(item.velocityX) || Math.sign(nowCopy.velocityY) !== Math.sign(item.velocityY) || nowCopy.velocityY > item.velocityY;
              const shieldNear = game.playerIndices.some((p) =>
                ["players", "followers"].some((g) => {
                  const n = frame[g]?.[p]?.post, w = prev[g]?.[p]?.post;
                  if (!n || Math.hypot(n.positionX - nowCopy.positionX, n.positionY - nowCopy.positionY) > PROJECTILE_RADIUS) return false;
                  const hitState = n.actionStateId === GUARD_SET_OFF || (n.actionStateId === YOSHI_GUARD_DAMAGE && game.sims.get(`${g}${p}`)?.byFrame.get(j)?.name === "Yoshi");
                  return hitState && (w?.actionStateId !== n.actionStateId || frozeFresh(p, g));
                }),
              );
              if (!still && !turned && !shieldNear) return true;
            }
            if (boomerangGone() && BOOMERANG_ITEMS.has(item.typeId) && vanished) {
              const [ow, on] = fighterPosts(item.owner);
              const inSpecial = [ow, on].some((q) => q && q.actionStateId >= LINK_TAKE_DMG_STATES[0] && q.actionStateId <= LINK_TAKE_DMG_STATES[1]);
              const hitTaken = (!!on && !!ow && hitDamage(on, ow) > 0) || newlyIn(ow, on, (s) => inRange(s, DAMAGE_STATES) || scaledState(s));
              if (!inSpecial && !hitTaken) return true;
            }
            if (arrowFloor() && stuckArrow() && ARROW_ITEM_TYPES.has(item.typeId) && vanished && item.state === ARROW_FLYING_STATE && game.spawns.get(item.spawnId)?.owner === item.owner) {
              const stone = (q, t) => !!q && KIRBY_STONE_STATES.includes(q.actionStateId) && game.sims.get(`${group}${v}`)?.byFrame.get(t)?.name === "Kirby";
              const scaled = scaledState(post.actionStateId) || scaledState(before.actionStateId) || stone(post, j) || stone(before, j - 1);
              const tipLanding = (before.hitlagRemaining ?? 0) > 0;
              if (!scaled && !tipLanding && hitDamage(post, before) + 0.001 < ARROW_LEAST_DAMAGE[item.typeId] * STALE_FLOOR) return true;
            }
            // An item held in the hand on both listings (held-item, above).
            if (heldItem() && !inPull && listedBefore && nowCopy && HELD_ITEM_STATES[item.typeId]?.includes(item.state) && HELD_ITEM_STATES[item.typeId].includes(nowCopy.state)) return true;
            return false;
          };
          // The projectile that hit: one its owner lost on this frame, nearest
          // the victim, or else one beside them — still there, or fired on this
          // very frame.
          const projectileOf = (owner, listedRadius = PROJECTILE_RADIUS, inPull = false, passOver = null) => {
            let best = null;
            let bestScore = Infinity;
            const consider = (item, dist, vanished, reached = false) => {
              if (passOver?.(item)) return; // the second pick passes over the first's (secondOwnLanding, below)
              // The pick's dead items (11 Nov 2026, the 380's classification: OUTSTANDING.md 7a, "The projectile pick's
              // dead items and its ranking -- built"): five kinds of item *(six since 13 Nov 2026, held-item,
              // above)* that cannot have landed on this frame, each read
              // off the decomp (doldecomp/melee 2f8eab8) and the disc, each with its switch (deadItemReads, above).
              if (deadItemOf(item, vanished, inPull)) return;
              if (item?.owner == null || item.owner === v || (owner !== null && item.owner !== owner) || WEAPON_ITEM_TYPES.has(item.typeId) || propItemType(item.typeId)) return;
              // Nor an arrow not flying, which has no hitbox (stuckArrow, above).
              if (stuckArrow() && ARROW_ITEM_TYPES.has(item.typeId) && item.state !== ARROW_FLYING_STATE) return;
              // Nor a Sheik's needle not flying on the frame before (stillNeedle, above); one new on this frame is kept.
              if (stillNeedle() && (item.typeId === SHEIK_NEEDLE_ITEM || (kirbyStillNeedle() && item.typeId === KIRBY_NEEDLE_ITEM)) && previous.has(item.spawnId) && item.state !== NEEDLE_FLYING_STATE) return;
              // Nor a Sheik's needles stored in her hand, listed on both frames: they make none (stored-needle).
              if (storedNeedle() && STORED_NEEDLE_ITEMS.has(item.typeId) && !vanished && previous.has(item.spawnId)) return;
              // Nor a Samus missile gone off on the frame before, which has none either (samusExplodeBooking, above).
              // An item first listed on this frame is read at its state now, which says nothing of its hitbox then.
              if (samusExplodeBooking() && item.typeId === SAMUS_MISSILE_ITEM && previous.has(item.spawnId) && SAMUS_MISSILE_EXPLODED_STATES.has(item.state)) return;
              // Nor a Vanish past its hitbox's ~~14~~ 13 frames (T3, pickDeadItem, above; SDS_NO_PICK_DEAD_ITEM=1 turns it
              // off; vanishHitboxFrames, above, the 13).
              // Its age is the hit frame's: a copy off the frame before is a listing younger, its timer falling 1 on every
              // listed frame (the review of 10 Nov 2026, which found the first form reading the frame before's age, so a
              // Vanish aged 14 on the hit frame stood; corrected, two picks over 3,091 Sheik and Zelda games change, each
              // to a younger Vanish of the same up special, and no answer, entry or KO moves:
              // .cache/debug/table-fix/variant-trace.mjs, final-net-fix.mjs, run-fix.mjs).
              if (pickDeadItem() && item.typeId === VANISH_ITEM && item.expirationTimer != null && VANISH_TIMER_START - item.expirationTimer + (previous.has(item.spawnId) ? 1 : 0) >= vanishHitboxFrames()) return;
              if (staleFlameLife() && item.typeId === KOOPA_FLAME_ITEM) {
                const spawned = game.spawns.get(item.spawnId)?.frame;
                if (spawned != null && j - spawned > FLAME_HITBOX_LIFETIME) return;
              }
              // A Samus bomb's touch or explosion already credited with this victim, or an explosion whose hitbox is
              // gone; and one first seen exploded, or exploded on the frame its touch was credited with them, as one
              // lost on the hit (bombPick, above). An item the frame before is read at its state then -- for the credit
              // test, one whose timer ran out then as its explosion (bombBoomsNow).
              let freshBomb = false;
              if (bombPick() && item.typeId === SAMUS_BOMB_ITEM) {
                const credited = game.bombHits.get(item.spawnId);
                // An explosion's credit bars a re-pick for its rehit timer (bomb-rehit, above); a touch's for good.
                const creditKey = `${group}${v}:${bombBoomsNow(item) ? "boom" : "pre"}`;
                const creditedOn = credited?.get(creditKey);
                if (creditedOn != null && !(bombRehit() && creditKey.endsWith(":boom") && j - creditedOn >= SAMUS_BOMB_REHIT_FRAMES)) return;
                if (item.state === SAMUS_BOMB_EXPLODING && j - (game.bombBoom.get(item.spawnId) ?? j) >= samusBombWindow()) return;
                const touchedOn = credited?.get(`${group}${v}:pre`);
                freshBomb = item.state === SAMUS_BOMB_EXPLODING && (!previous.has(item.spawnId) || (touchedOn != null && game.bombBoom.get(item.spawnId) === touchedOn));
                // bomb-touch-now (above): a listed bomb gone off on this frame by its touch, its timer not out.
                if (bombTouchNow() && !freshBomb && previous.has(item.spawnId) && item.state >= 0 && item.state < SAMUS_BOMB_EXPLODING && nowItems.get(item.spawnId)?.state === SAMUS_BOMB_EXPLODING && !bombBoomsNow(item)) freshBomb = true;
              }
              const vanishCalled =
                pickVanishReach() &&
                item.typeId === VANISH_ITEM &&
                Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY) <= PICK_VANISH_REACH &&
                callShows(frame.players[item.owner]?.post, prev.players[item.owner]?.post, VANISH_MOVE, "pick-vanish-reach");
              if (!reached && !vanishCalled && dist > (vanished ? VANISHED_PROJECTILE_RADIUS : listedRadius)) return;
              const score = (vanished || freshBomb ? 0 : 1000) + dist;
              if (score < bestScore) {
                bestScore = score;
                best = item;
              }
            };
            // An item whose own hitbox, swept over the frame, reached the victim's body is admitted past the radius,
            // its root's distance still ranking it (pick-item-reach, itemBoxReached, above).
            for (const item of prev.items ?? []) {
              const reached = pickItemReach() && itemBoxReached(item, nowItems.get(item.spawnId), before);
              consider(item, Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY), !present.has(item.spawnId), reached);
            }
            for (const item of frame.items ?? []) {
              if (previous.has(item.spawnId)) continue;
              const reached = pickItemReach() && itemBoxReached(item, null, post);
              consider(item, Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY), false, reached);
            }
            return best;
          };
          const cargoRelease = stalePushes() && inRange(before.actionStateId, CARGO_THROWN) && attacker !== null && inRange(prev.players[attacker]?.post?.actionStateId ?? -1, CARGO_THROWING) && game.sims.get(`players${attacker}`)?.byFrame.get(j - 1)?.name === "Donkey Kong";
          // *Read since (9 Nov 2026), not built: Popo's state alone is read here, as his freeze alone is for attackerFroze
          // below, so a Nana's throw letting go of the fighter she threw is no release, nor her throw's hitbox landing on
          // another fighter as she alone froze a fresh landing, and with no freeze on either side the frame pushes nothing
          // -- twelve punish entries (eleven releases, one bystander) named Popo's field where the record names her throw
          // (OUTSTANDING.md 7a, "The KO reading's residue in the entries, read", T1).* *Built since (10 Nov 2026) for her
          // releases, T1 below: eleven of the twelve fixed, read off the moves they change (7a, "The stale table's
          // misreadings the entries met, built: T1-T6").* *And the twelfth the same day, by nana-own-freeze below, which
          // reads her own fresh freeze for a landing (walk 1325 f7837; 7a, "The residue's one-offs read").*
          // T1, a Nana's release (nanaRelease; SDS_NO_NANA_RELEASE=1 turns it off): where Nana alone of the two was in a
          // throw on the frame before, the thrown fighter's damage is her release, pushed under her throw's move and
          // instance on the frame before. *Not where the throw has not let go (throw-not-let-go, below, 10 Nov 2026):
          // nine frames this read as releases were her own throw's hitbox landing before the release.* Alone it moved 32
          // answers, all onto exact damage but 20221206T153217 f7852's (walk 157), whose table fits neither way (7a,
          // there); the record names her instance at each release read.
          // Not where Popo shows a landing of his own on the frame, his field or his count moving: a hit of his on the
          // fighter she throws is his, not her release (the review of 10 Nov 2026: 20220327T003635, walk 3067, f4026,
          // Popo's jab on the fighter Nana threw, the record naming his instance, which the first form pushed as her
          // forward throw six frames before her release). A landing of his on someone else beside her release passes it
          // over too, and ~~pushes nothing, as before T1~~ *the frame reads as before T1 (corrected at the merge's review,
          // 10 Nov 2026): where that landing froze him, the melee branch pushes his own move again -- a repeat the queue
          // drops -- and books it as the landing on the fighter she threw, so her release's push and booking are lost;
          // where it did not, nothing is pushed unless the projectile pick finds an item of theirs near her, or the
          // phantom branch reads a freeze she was still in.* Guarded, one frame over the 115 Ice Climbers games changes,
          // that one, and no answer, entry or KO moves (.cache/debug/table-fix/variant-trace.mjs, final-net-fix.mjs,
          // run-fix.mjs).
          // *Not read (the merge's review, 10 Nov 2026): a landing of Popo's that writes neither his field nor his count.
          // ftColl_800763C0 (ft/ft_0763.c, doldecomp/melee master 2f8eab8) writes nothing while his last victim (x2094)
          // is another fighter, and with it empty sets the field to the move and the count to 1, which stand unchanged
          // where they already read so; while it names this victim, a landing of move 1 sets the field to 1 and the
          // count to 0, which stand unchanged where an earlier move-1 landing on the same victim left them so. His items
          // are in this blind spot too: ftColl_8007646C passes an item's landing to ftColl_800763C0 under its owner.
          // Such a landing on the fighter she throws still books as her throw where it is a melee hit, which freezes him
          // and so skips the projectile pick, or an item's the pick does not find; an item of his that the pick finds is
          // booked as that item, as before T1, the pick running ahead of the release reading. A guard by his
          // own fresh, unhurt freeze -- within SECOND_HIT_RADIUS of the victim, outside a shield's, a hit's and a
          // rebound's, no other fighter hurt by the player or frozen in a shield -- changed no frame over the 115 Ice
          // Climbers games (variant-trace.mjs with a temporary switch, .cache/debug/residue12/variant-t1-freeze-guard.txt),
          // and cannot be made exact: a landing on a fighter in a grounded hold, whose lastHitBy reads 6, or on an item,
          // freezes him with no other fighter showing it. And a freeze can only ever mark a melee landing, an item's
          // landing not freezing its owner (as the projectile pick reads it, attackerFroze false beside a shot; the
          // merge's review). Not built.*
          const popoNow = attacker !== null ? frame.players[attacker]?.post : null;
          const popoWas = attacker !== null ? prev.players[attacker]?.post : null;
          const popoLanded = !!popoNow && !!popoWas && (popoNow.lastAttackLanded !== popoWas.lastAttackLanded || popoNow.currentComboCount !== popoWas.currentComboCount);
          // throw-not-let-go (throwNotLetGo; SDS_NO_THROW_NOT_LET_GO=1 turns it off; the residue's one-offs, 10 Nov
          // 2026): a throw lets its victim go in the thrower's animation callback, before the frame's hits
          // (ftCo_800DD724, run from each throw's Anim in Fighter_procAnim, letting go through ftCo_800DE2A8 and
          // ftCo_800DDDE4, which clear both fighters' victim_gobj; doldecomp/melee master 2f8eab8), and the victim leaves
          // its Thrown state as it goes; so where the victim still stands in a Thrown state on this frame, or the thrower
          // is knocked into a damage state unhurt on it -- knocked loose by a hit on the fighter he throws, ftCo_800DE2F0
          // called on him only from ftCo_8008EC90 run on the held fighter while her victim_gobj stands (!x221B_b5, its
          // last else: her hit failing inlineB1, the holder with no knockback), which a fighter already let go could not
          // reach -- the throw had not let go, and the damage is a hit, not the release. 20210225T144712 (walk 2965)
          // f8534: Popo knocked loose unhurt at counter 34.5 of his down throw (it lets go on 36,
          // src/data/throw-release.json) as Nana's forward smash took the Marth he threw, the record naming hers; the
          // table booked it as his down throw's release. (20220327T004201, walk 3069, f5946, a down throw at counter 13.3
          // still ThrownLw, is not one: the Sheik's lastHitBy reads 6 there, a grounded hold's, so the release test,
          // asked before resolveBroken names an attacker, never ran; its 56 was the melee branch reading Popo's freeze
          // shared with the fighter he threw, which holder-shared-throw, below, reads -- the merge's review of the
          // one-offs, 10 Nov 2026.) And 20210225T145012 (walk 2966) f3576, the same shape: Popo knocked loose at counter
          // 20 of his forward throw as Nana's forward smash took the fighter he threw, the table's 53 there the spurious
          // push T2's note below records walk 2966's two down smashes fitting beside. Alone it moved 26 answers, all onto
          // exact damage, among them those two and f4119, set walk 2965's two entries right, and took nine of the
          // table's pushes over the 115 Ice Climbers games off the record's move, pushing nothing: Nana alone in a
          // throw, Popo in none, her forward throw's own hitbox (6) landing on the fighter she threw at counter 24 of
          // the 28 it lets go on, or her up throw's at 25 of 31 -- she froze 4 or 5 and her field turned to 53 or 55,
          // the fighter still ThrownF or ThrownHi and unfrozen (20221206T155853, walk 164, f7956, and eight more;
          // .cache/debug/residue12/check-ic.txt, the frames dumped by .cache/debug/oneoffs/nine.mjs). T1 had booked each
          // as her release by chance; with nana-own-freeze, below, her own freeze books it as the landing it is, and the
          // nine stand at the record's move (check-ic2.txt). Over walks 1743-2939, every character, it changed 15 frames
          // in 11 games: 14 a down throw's shots (ten 1.00s and four 0.91s) on the fighter thrown before the release,
          // read now as the unseen shot under the same down throw (56); and one, 20260730T152034 (walk 2684) f2396, a
          // 7.00, from the down throw to the record's forward smash (10) (.cache/debug/residue12/vt-native.txt,
          // check-native.txt).
          const knockedLooseUnhurt = (g) => {
            const n = frame[g]?.[attacker]?.post;
            const w = prev[g]?.[attacker]?.post;
            return !!n && !!w && inRange(n.actionStateId, DAMAGE_STATES) && !inRange(w.actionStateId, DAMAGE_STATES) && !(hitDamage(n, w) > 0);
          };
          const notLetGo = (g) => throwNotLetGo() && attacker !== null && (THROWN.includes(post.actionStateId) || knockedLooseUnhurt(g));
          const nanaThrew =
            nanaRelease() &&
            THROWN.includes(before.actionStateId) &&
            attacker !== null &&
            inRange(prev.followers?.[attacker]?.post?.actionStateId ?? -1, THROWING) &&
            !inRange(prev.players[attacker]?.post?.actionStateId ?? -1, THROWING) &&
            !popoLanded &&
            !notLetGo("followers");
          const throwRelease =
            (THROWN.includes(before.actionStateId) && attacker !== null && inRange(prev.players[attacker]?.post?.actionStateId ?? -1, THROWING) && !notLetGo("players")) ||
            cargoRelease ||
            nanaThrew;
          const note = (what) => trace?.({ frame: j, victim: v, group, attacker, damage: hitDamage(post, before), what });
          // A Fox's Blaster shot lands behind him on the frame it is made (fox-shot-sweep, above; the merge session's
          // I5 of 12 Nov 2026, OUTSTANDING.md 7a, "A Fox's Blaster shot reaches back on the frame it is made — built").
          // Read off doldecomp/melee 2f8eab8 and the disc: the shot is made in his own animation step
          // (ftFx_SpecialNLoop_Anim, ftFx_SpecialAirNLoop_Anim, on cmd_vars[2], which his script sets on the Loop's
          // frame 5) at his right thumb, posed at the frame's counter on his root of the frame before; the laser's
          // state-0 script, run once as it is made (Item_80268E5C, it_802799E4, which subtracts before it runs), makes
          // hitboxes 0-3, waits 1 and clears 3 in that same run, and the clear (it_80272560) places the other three at
          // the gun, unstretched, through it_8027129C. The laser's own procs are queued after every fighter's and run
          // on the frame it is made, so its Anim stretches it, its Phys moves it 7 on, and it_8027137C sweeps each
          // hitbox from the gun to its new place: on that frame alone they reach 7.68 back from the gun along the
          // flight (hitbox 2's -6.51 and its 1.17), the gun some 9.4 ahead of his root and 7.7 to 9.6 above it, and a
          // body behind him that reaches forward into that strip is hit, by a shot that freezes nobody and is gone by
          // the frame's end (its dmg_dealt, itFoxLaser_Logic94_Clanked, destroys a laser whose hit deals 1 or more).
          // Hitbox 3 (-14.06) is made and cleared in the one run and never collides. Falco's script clears nothing, so
          // his shot is placed unswept, ahead of the gun, and is not read here.
          // The geometry is not posed here. The test: a Fox within FIRING_OVERLAP of the victim, measured
          // (resolveAttacker's comment at FIRING_OVERLAP: a Fox's or Falco's Blaster shot fitting exactly, 8 of 8 the
          // record's attacker behind under 8, none at 8 to 15); his Loop at its shot frame, on the frame's post or one
          // short on the frame before's, and no laser of his first listed on the frame (blasterFiresOn,
          // blasterShotListedOn, as firing() reads a Blaster); the victim not frozen afresh nor for a hit the countdown
          // hides, not held, nor thrown the frame before; and the frame's damage his shot's own figure, 3 at his
          // factor, within TWO_SHOT_TOLERANCE, as blasterPairOn reads an unseen shot. Measured on the four frames the
          // residue's I5 had, main walk 2008 f4482, 2322 f8478, 2381 f3861 and 2839 f9063: the victim's posed body
          // inside the swept hitboxes by 0.97 to 2.39 where their unswept places miss it by 4.7 to 6.9, and none of the
          // 207 other (fighter, shot frame) pairs of those four games reached (scripts/lib/geometry.mjs; the scratch
          // probes in .cache/debug/i5-shot).
          const foxShotBehind = (p, shooter) => {
            if (!foxShotSweep() || game.names.get(p) !== "Fox" || !game.tables.has(p)) return null;
            if (Math.hypot(shooter.positionX - post.positionX, shooter.positionY - post.positionY) >= FIRING_OVERLAP) return null;
            if (freshFreeze || inRange(before.actionStateId, HELD) || inRange(post.actionStateId, HELD) || THROWN.includes(before.actionStateId)) return null;
            const damage = hitDamage(post, before);
            if (hiddenFreeze(post, before, damage) || blasterShotListedOn(frames, j, p, "Fox")) return null;
            const figure = Math.fround(FOX_LASER_DAMAGE * staleFactor(tableBefore(game.tables.get(p), j), BLASTER_MOVE));
            if (Math.abs(damage - figure) > TWO_SHOT_TOLERANCE) return null;
            for (const t of [j, j - 1]) {
              const at = game.sims.get(`players${p}`)?.byFrame.get(t);
              if (at?.moveId === BLASTER_MOVE && blasterFiresOn("Fox", frames[t]?.players[p]?.post, t === j)) return at;
            }
            return null;
          };
          // A shooter mid-move, facing the victim and close enough for what they
          // fired on this frame to have hit on it (see FIRING_MOVES) -- or a Fox's Blaster shot behind him
          // (foxShotBehind).
          const firing = (p) => {
            const shooter = frame.players[p]?.post;
            if (!shooter || Math.hypot(shooter.positionX - post.positionX, shooter.positionY - post.positionY) > FIRING_RADIUS) return null;
            if ((post.positionX - shooter.positionX) * (shooter.facingDirection ?? 0) < 0) return foxShotBehind(p, shooter);
            for (const t of [j, j - 1]) {
              const at = game.sims.get(`players${p}`)?.byFrame.get(t);
              // A Blaster only on its Loop's shot frame, and not where his shot of it is listed (blasterLoopFrames, above),
              // as exact damage's firing branch reads it.
              if (at && blasterLoopFrames() && at.moveId === 18 && BLASTER_SHOT_FRAMES[at.name] && (!blasterFiresOn(at.name, frames[t]?.players[p]?.post, t === j) || blasterShotListedOn(frames, j, p, at.name))) continue;
              if (at && FIRING_MOVES[at.name]?.includes(at.moveId)) return at;
            }
            return null;
          };
          if (attacker === null) {
            // half-tip-record (above, halfTipRecord): the tipper off the tip's own frame where the frame before's
            // lastHitBy names no player, his call showing on the frame at his state's move -- asked ahead of the
            // firing and freeze readings, which a thrower's shot frame beside the half sent the frame to.
            const tipOnRecord =
              halfTipRecord() && groundedHalf() && !freshFreeze && (before.hitlagRemaining ?? 0) > 0 && !game.playerIndices.includes(raw) && !game.playerIndices.includes(before.lastHitBy)
                ? (() => {
                    const t = halfStartOf(group, v);
                    const named = t == null ? null : frames[t]?.[group]?.[v]?.post?.lastHitBy;
                    if (named == null || !game.playerIndices.includes(named) || (named === v && group === "players")) return null;
                    const at = game.sims.get(`players${named}`)?.byFrame.get(j);
                    return at && at.moveId > 1 && callShows(frame.players[named]?.post, prev.players[named]?.post, at.moveId, "half-tip-record") ? named : null;
                  })()
                : null;
            const someoneFroze = game.playerIndices.some((p) => p !== v && frozeFresh(p));
            const someoneFiring = game.playerIndices.some((p) => p !== v && firing(p));
            if (tipOnRecord !== null || group !== "players" || !(freshFreeze || someoneFroze || someoneFiring || projectileOf(null))) {
              // A phantom's half on a grounded fighter (grounded-half; on by default, SDS_NO_GROUNDED_HALF=1 turns it
              // off): the half lands as the tip's freeze runs out through ftColl_8007BE3C, which pushes and writes no
              // record, and Fighter_procCollResolve's no-knockback branch then runs ftCommon_800804FC, which sets a
              // grounded fighter's lastHitBy to 6 (ft/fighter.c, ft/ftcoll.c, ft/ftcommon.c at doldecomp 2f8eab8) -- so
              // where an airborne victim's lastHitBy stands at the tipper and the phantom branch below reads it, a
              // grounded one's reads nobody and this gate dropped the push. Read here as the airborne half reads: the
              // tipper is the frame before's lastHitBy, where the victim's freeze runs out with no fresh one and the
              // frame's names no player *(narrower than the code, the merge session's review of e05292c: the test is
              // the victim frozen on the frame before and not frozen afresh -- the half's own count, x189C, runs apart
              // from the freeze, x195c (fighter.c 2844-2849 and 2982-2983 at 2f8eab8), and of the 748 frames 41 land
              // mid-freeze, the frame before's hitlag 2-5, all at the tipper's instance, walk 1814 f1664 a shield hit
              // re-setting the freeze; on such a frame the phantom branch's walk back finds the re-set freeze's first
              // frame, not the tip's -- code that was there, newly reached, not measured)*; the phantom branch then
              // takes him, and Nana by the victim's x221F_b5, which ftCommon_800804FC leaves alone. Only frames this
              // gate drops are read so: the 52 of the shape that resolveBroken reaches stay as they were, so nothing
              // pushes twice. OUTSTANDING.md 7a, "The stale table's own residue, classified -- read, not built", G1
              // (169 of the probe's 423 misses at a40dab2; on its 78 pushes the tip names the tipper, the half lands
              // its freeze on, lastHitBy 6 on its frame, the victim grounded, 78 of 78), and its sizing (748 frames
              // this gate dropped in 689 of the 5,620 games with a record; on the 496 where the tipper's
              // lastAttackLanded turns, it turns to the move this pushes on every one). Measured as built
              // (OUTSTANDING.md 7a, "The grounded phantom half pushed -- built"): 704 bookings in 651 of the 5,654
              // four-player games, 694 wrong to right by the record and none right to wrong; the probe over the
              // native-record games it moves, 168 misses mended and none made; arms gh0 and gh1 over every set, every
              // answer right either way *(every scored answer: of the 9 off the gate, 7 broken thrown hits have no
              // lastHitBy truth, the same player each side and right by the sidecar record; the review of e05292c)*,
              // those that moved moving to exact damage, the same player each (266 main, 64 second set, 768 sidecars,
              // 759 by lastHitBy and 9 off the gate the older replays -- the sidecars and the older replays the same
              // games under two truths); the entries and the KOs as they were. Graded apart by a measurement hook since
              // removed (the merge session's order: SDS_GROUNDED_HALF_PART, the tipper's field turning on the frame,
              // standing, or an item of his beside as the phantom branch's tipItemBeside reads one): over the 184
              // native-record games the trace moved, the turned halves mend 143 of the probe's misses and make none,
              // the standing ones 25 and none, the item ones neither -- no class worth splitting off.
              const tipper =
                groundedHalf() &&
                !freshFreeze &&
                (before.hitlagRemaining ?? 0) > 0 &&
                !game.playerIndices.includes(raw) &&
                game.playerIndices.includes(before.lastHitBy) &&
                !(before.lastHitBy === v && group === "players")
                  ? before.lastHitBy
                  : tipOnRecord;
              const pummeler =
                tipper === null && nanaHeldPummel() && group === "followers" && CAPTURED.some((r) => inRange(before.actionStateId, r))
                  ? (() => {
                      const found = game.playerIndices.filter((p) => {
                        const pn = frame.players[p]?.post;
                        const pw = prev.players[p]?.post;
                        const at = game.sims.get(`players${p}`)?.byFrame.get(j);
                        if (!(p !== v && pn?.actionStateId === PUMMEL_STATE && frozeFresh(p))) return false;
                        if (callShows(pn, pw, at?.moveId, "nana-held-pummel")) return true;
                        // nana-pummel-unseen (above): a call that writes nothing, the damage the pummel's figure.
                        if (!nanaPummelUnseen() || !pw || !(at?.moveId > 1)) return false;
                        if (pn.lastAttackLanded !== at.moveId || pw.lastAttackLanded !== at.moveId || pn.currentComboCount !== 1 || pw.currentComboCount !== 1) return false;
                        const range = getPummelDamageRange(at.name);
                        if (!range) return false;
                        const factor = staleFactor(tableBefore(game.tables.get(p), j), at.moveId);
                        const dealt = hitDamage(post, before);
                        return [range.min, range.max].some((w) => Math.abs(Math.fround(w * factor) - dealt) < 0.005);
                      });
                      return found.length === 1 ? found[0] : null;
                    })()
                  : null;
              if (tipper === null && pummeler === null) {
                note("broken, no sign of a hit");
                continue;
              }
              if (pummeler !== null) note(`broken, a pummel on a held Nana (nana-held-pummel): P${pummeler}`);
              attacker = tipper ?? pummeler;
            } else {
              attacker = resolveBroken?.(frame, v, game.playerIndices, game.characterByIndex, frames, j)?.index ?? null;
              if (attacker === null || attacker === v) {
                note("broken, unresolved");
                continue;
              }
            }
          }
          let attackerFroze = frozeFresh(attacker);
          // stale-guard-not-landing (above): a hit on his shield froze him, not a landing of his. The shield hit's
          // damage is the shielder's freeze (x19A4, Fighter_procCollResolve's else-if chain) and no push
          // (ftColl_80076CBC, ftColl_80077688 call no plStale function); no fighter has a hitbox out in these states
          // (the disc tables; GuardSetOff entered with Ft_MF_None, ftCo_80092F2C) -- doldecomp/melee 2f8eab8, read in
          // code by the I4 readers and skeptics. An item of his landing on the frame is pushed all the same
          // (ftColl_80077C60 -> ftColl_80078998 -> plStale_UpdateStaleMovesFromItem, no test of its owner's state). The
          // table read the freeze as his landing, asked neither the pick nor the shot, and booked the guard state's
          // move 1, which push() refuses: main walk 2380 f354, a Falco frozen 7 in GuardSetOff by a Samus missile on
          // his shield as his laser took her for 2.55, 3 at 0.85, her instanceHitBy the laser's and his field turning
          // 15 to 18 -- his back aerial at f1025 read 0.94 where the game's was 0.95 (I4; 2137 f10362, a Samus missile,
          // and 2468 f2500, a laser, the same). Read by the pick, the shot and nanaFrozeOwn: the branch for a victim
          // with no fresh freeze still takes his freeze as one, since ~~a guard-frozen tipper's half pushes his live
          // x2068, the guard state's 1, which is nothing (ftColl_8007BE3C; the I4 skeptics). Not caught: the pick and
          // the shot run ahead of that branch, so a guard-frozen tipper's half landing beside an item of his within the
          // pick's reach books the item and pushes its pair, as it already does for an unfrozen tipper; none of the 23
          // bookings this moved has the half's shape (the I4 build's review, wf_e5287292-040).~~ *(Corrected 13 Nov
          // 2026, the merge session's review of e64d0a7, wf_6083d942-8d1:) a guard-frozen tipper's half pushes his live
          // x2068, the guard state's 1, which is nothing, only where his own hitbox tipped: ftColl_8007BE3C pushes by
          // x1894's classifier, a fighter's tip through ftColl_8007891C, his live x2068, an item's through
          // ftColl_80078998, the item's own xD88/xD8C whatever its owner's state (ft/ftcoll.c at 2f8eab8). Not caught:
          // the pick and the shot run ahead of that branch, so (a) where his own hitbox tipped, an item of his within
          // the pick's reach is booked and its pair pushed, which the game does not; (b) where his item tipped within
          // the reach, booking it is the game's push; (c) where it tipped past the reach or is gone, nothing is pushed
          // where the game pushes the item's pair (whether a gone item still pushes through x1894 is not read *(read
          // since, 14 Nov 2026: by the code, no, unless a GObj made between the free and the landing took its slot --
          // melee-item-half's reading, as D12 of the f8818 read had it, src/resolveAttacker.mjs's note there)*). None
          // seen: 34 hurt fighters credited to a guard-frozen fighter over 5,653 games, none in the half's shape (that
          // review).* *(The old text kept struck where it was rewritten in place: the merge session's review of the
          // pairs, I3-R3.)* Closing the pick to a victim not frozen afresh would lose a Fox's lasers, which freeze
          // nobody (main 3486 f7584, 5175 f8987; the I4 build's review, wf_e5287292-040).
          const guardFroze = staleGuardNotLanding() && attackerFroze && (() => {
            const s = frame.players[attacker]?.post?.actionStateId;
            return inRange(s, GUARD) || s === SHIELD_BREAK_FLY || (inRange(s, YOSHI_GUARD) && game.sims.get(`players${attacker}`)?.byFrame.get(j)?.name === "Yoshi");
          })();
          // T2, a holder's shared freeze (holderSharedFreeze; SDS_NO_HOLDER_SHARED_FREEZE=1 turns it off): an Ice Climbers'
          // Popo frozen afresh in a hold (212-217) as the fighter he holds is hurt, with no pummel hitbox of his out -- not
          // in CatchAttack (217), or in it outside its hit window (getPummelHitFrame's, the counter wrapped by its loop, as
          // resolveAttacker's soleFreezePassesHolder reads it) -- and his lastAttackLanded and currentComboCount both
          // standing, froze with the fighter he holds, the holder's shared freeze (ftCo_8008EC90, doldecomp/melee master
          // 2f8eab8), and landed nothing: the
          // hit is read as Nana's, her item's or her own, not as the move he holds in. The window is the test: the field
          // and the count standing do not show no landing alone, a pummel landing after his last victim was cleared
          // rewriting the same 52 and setting the count to the 1 it stood at (20221206T160416 f6784, a pummel and a puff on
          // one frame, which a field-only form, measured first, read as Nana's alone: ~~thirteen hits after such frames left
          // exact damage~~ *thirteen hits left exact damage, eleven of them after frames where a pummel landed while the
          // field and the count stood, which the window gives back, and two walk 2966's, below; corrected at the merge's
          // review, 10 Nov 2026*). Alone, as built, it moved 40 answers, all onto exact damage but 20210225T145012 f3756 and f3900
          // (walk 2966), where the push it makes at f3544 is the one the record names and the two fitted only beside a
          // spurious push it had cancelled (7a, "The stale table's misreadings the entries met, built: T1-T6"). *Located
          // since (10 Nov 2026): the 53 at f3576, Popo's forward throw read as let go as he was knocked loose before it
          // had, which throw-not-let-go, above, removes, putting f3756 and f3900 back on exact damage and f4119 on it,
          // whose 1.94 fitted neither table before (1.96 with T2, 2.00 without).*
          // The test, for either climber's slot `g`: in a hold on the frame before with no pummel hitbox out, the fighter
          // held hurt, the field and the count standing. holder-shared-throw (holderSharedThrow;
          // SDS_NO_HOLDER_SHARED_THROW=1 turns it off; the residue's one-offs, 10 Nov 2026) widens it to a throw that has
          // not let go -- the victim Thrown on both frames, the thrower's state the same on both -- whose state makes no
          // hitbox within a frame of its counter (getMoveHitFrameWindows', each window widened a frame either side, as
          // resolveAttacker's ownWindowNear reads them, a margin built in and not measured against its absence
          // *(measured since, 19 Nov 2026: over the 115 games with an Ice Climbers of both sets, 19 frames pass
          // a scratch re-reading of its gates and the margin decides none, so it is left as built; held-throw-start,
          // above)*; a thrower whose name is not read taken to have one out): the fighter thrown is held until the
          // release, and the shared
          // freeze is the held fighter's (ftCo_8008EC90, its victim_gobj her holder). 20220327T004201 (walk 3069) f5946:
          // Popo froze 4 with the Sheik his down throw held (ThrowLw, no hitbox on the disc) as Nana's down smash took
          // her, the record naming Nana's instance. Alone it moved no answer and set that frame's two entries right.
          const sharedFreezeIn = (g, throws) => {
            const now = frame[g]?.[attacker]?.post;
            const was = prev[g]?.[attacker]?.post;
            if (!now || !was) return false;
            const name = game.sims.get(`${g}${attacker}`)?.byFrame.get(j)?.name;
            let out;
            if (inRange(was.actionStateId, CATCH_HOLD) && inRange(before.actionStateId, CAPTURED[0])) {
              const window = now.actionStateId === PUMMEL_STATE ? getPummelHitFrame(name) : null;
              const loop = window?.totalFrames ? windowFrame(name, PUMMEL_STATE, now.actionStateCounter ?? 0, window.totalFrames) : null;
              out = now.actionStateId === PUMMEL_STATE && (loop === null || (loop >= window.start && loop <= window.end));
            } else if (throws && inRange(was.actionStateId, THROWING) && now.actionStateId === was.actionStateId && THROWN.includes(before.actionStateId) && THROWN.includes(post.actionStateId)) {
              const windows = name ? getMoveHitFrameWindows(name, now.actionStateId) : null;
              const counter = now.actionStateCounter ?? 0;
              out = !windows || windows.some((w) => counter >= w.start - 1 && counter <= w.end + 1);
            } else return false;
            return !out && now.lastAttackLanded === was.lastAttackLanded && now.currentComboCount === was.currentComboCount;
          };
          const holderShared = holderSharedFreeze() && attackerFroze && !!prev.followers?.[attacker]?.post && sharedFreezeIn("players", holderSharedThrow());
          // nana-holder-shared (nanaHolderFreeze; SDS_NO_NANA_HOLDER_SHARED=1 turns it off; the residue's one-offs, 10
          // Nov 2026): T2 for Nana, the holder: frozen afresh with the fighter she holds or throws, as above, she landed
          // nothing, so the hit is not hers.
          // 20210223T020647 (walk 2956) f2669: Nana held a Falco at her pummel's counter 1 (its window 12-13) as Popo's
          // back throw began and the Fox it threw swung into the Falco, an 8 halved to 4.00 (the thrown body's own hitbox,
          // T<thrower>ThrowB), the record naming Popo's back throw and the Fox's own field turning to 1; the table booked
          // her pummel. Alone it moved no answer and set that frame's two entries right; with holder-shared-throw, walk
          // 3066 f6059's two as well, Nana in a throw (.cache/debug/oneoffs/final-net-one.mjs). *Both landings are a
          // thrown fighter's own hitbox -- the Fox's swing, the Jigglypuff's body -- which the game pushes under the thrown
          // fighter's id 1, so nothing (ftColl_80076ED8 -> ftColl_8007891C(fp0->gobj, ...), doldecomp/melee master
          // 2f8eab8): the booking this gives, Popo's 54 and 56, is right for the entries, but the push is not the game's,
          // nor was the pummel's before it. At 2956 it reverses the queue's order of 52 and 54 and moves no factor
          // (the merge's review of 1dbb2b3, its finding 5; OUTSTANDING.md 7a, "A thrown fighter's own hitbox pushes
          // nothing").* *(Neither is pushed since, 10 Nov 2026: thrown-body-no-push, below, reads Nana's shared freeze on
          // both frames as no landing of the thrower's own and keeps the landing off the queue, the booking as it was --
          // at 2956 the 54 goes in at the release, f2684, as the game puts it, after her pummel's 52 at f2683.)*
          const nanaHolderShared =
            nanaHolderFreeze() && climberInstances() && !!prev.followers?.[attacker]?.post && frozeFresh(attacker, "followers") && sharedFreezeIn("followers", holderSharedThrow());
          // Where it holds and no item of Nana's is in reach and her own entry is move 1, nothing is pushed (`at` stays
          // null below); not seen in the 115 Ice Climbers games of the two collections (the review of 10 Nov 2026).
          // thrown-body-no-push (thrownBodyLanding, above): the branches below book the landing as they always have, and
          // book() keeps it off the queue. A climber's holder's shared freeze, here, with the fighter she holds or throws
          // as the body strikes that fighter, is no landing of the thrower's own (sharedFreezeIn, its throw case read
          // whatever holder-shared-throw's switch says: the build's review, 10 Nov 2026, walk 2956 f2669 and 3066 f6059).
          if (thrownBodyNoPush() && thrownBodyLanding(frames, j, v, group, attacker, game.playerIndices, (g) => sharedFreezeIn(g, true))) {
            bodyOnly = true;
            note("a thrown fighter's own hitbox: booked, not pushed");
          }
          if (holderShared) attackerFroze = false;
          // nana-own-freeze (nanaFreezeStands; SDS_NO_NANA_OWN_FREEZE=1 turns it off, and with it throw-not-let-go's nine
          // Nana throws above go unpushed; the residue's one-offs, 10 Nov 2026): Nana frozen afresh, unhurt, outside a
          // shield's, a hit's, a rebound's and a holder's shared freeze, within SECOND_HIT_RADIUS of the victim, with no
          // other fighter hurt by the player or frozen in a shield on the frame -- her own melee landing, on this victim --
          // stands for the attacker's side's freeze as Popo's does: the projectile pick and the shot are not asked, and
          // the frame is not read as one with no freeze on either side. Inferred, not exact, as T1's note above says of
          // the same guard for Popo: a landing of hers on a fighter in a grounded hold or a throw, whose lastHitBy reads 6,
          // or on an item, freezes her with no other fighter showing it, and the bystander test reads the players' slots
          // alone; no such frame was seen among the pushes it changed over the 115 Ice Climbers games, 4 of them unscored
          // (.cache/debug/residue12/check-ic2.txt; the merge's review of the one-offs). 20230111T154653 (walk 1325)
          // f4997: her jab froze her 3 as it took the Falcon, the record naming her instance, and the pick took Popo's Ice
          // Shot block 22 units off; f7837: her forward throw's own hitbox (6 on the disc) took the Falcon, standing in a
          // damage state (82) from an earlier hit, who did not freeze, as she froze 5, and the table booked nothing. Alone
          // it moved 4 answers, all onto exact damage, and set the two frames' four entries right.
          const nanaPost = frame.followers?.[attacker]?.post;
          const nanaPrevPost = prev.followers?.[attacker]?.post;
          // A Popo frozen on his own shield landed nothing (guardFroze, stale-guard-not-landing), so her own freeze
          // stands for his side's there too, and the pick his shield freeze now opens is not asked over her landing
          // (the I4 build's review, wf_e5287292-040: one frame of a guard-frozen Popo over the 115 four-player Ice
          // Climbers games, main walk 1301 f8365, Nana unfrozen there, so nothing moves).
          const nanaFrozeOwn =
            nanaFreezeStands() &&
            climberInstances() &&
            (!attackerFroze || guardFroze) &&
            !nanaHolderShared &&
            !!nanaPost &&
            !!nanaPrevPost &&
            frozeFresh(attacker, "followers") &&
            !inRange(nanaPost.actionStateId, GUARD) &&
            !inRange(nanaPost.actionStateId, DAMAGE_STATES) &&
            !REBOUND_STATES.includes(nanaPost.actionStateId) &&
            Math.hypot(nanaPrevPost.positionX - before.positionX, nanaPrevPost.positionY - before.positionY) <= SECOND_HIT_RADIUS &&
            !game.playerIndices.some((q) => {
              if (q === attacker || q === v) return false;
              const qn = frame.players[q]?.post;
              const qw = prev.players[q]?.post;
              return !!qn && !!qw && ((hitDamage(qn, qw) > 0 && qn.lastHitBy === attacker) || (inRange(qn.actionStateId, GUARD) && frozeFresh(q)));
            });
          // melee-shot-figure (above): true where the victim's damage is a figure the shooter's hitboxes out on this
          // frame could deal at his move's factor, or where none can be read -- the gate standing.
          const meleeFigureFits = (a) => {
            if (scaledState(post.actionStateId) || scaledState(before.actionStateId)) return true;
            const ap = frame.players[a]?.post;
            const aw = prev.players[a]?.post;
            const row = game.sims.get(`players${a}`)?.byFrame.get(j);
            if (!ap || !row) return true;
            const factor = staleFactor(tableBefore(game.tables.get(a), j), row.moveId);
            // Each figure a range: one value for a plain window, uncharged to fully charged for a smash (smash-range).
            const figures = [];
            // His state on this frame at its counter, and the frame before's one frame on (standing still where he was
            // frozen 2 or more then).
            const reads = [
              [ap.actionStateId, windowCounter(ap)],
              [aw?.actionStateId, aw ? (windowCounter(aw) ?? 0) + ((aw.hitlagRemaining ?? 0) >= 2 ? 0 : 1) : null],
            ];
            for (const [state, counter] of reads) {
              if (state == null || counter == null) continue;
              const charge = getSmashCharge(row.name, state);
              if (charge && !smashRange()) return true;
              const windows = getMoveDamageWindows(row.name, state);
              if (!windows) continue;
              const at = windowFrame(row.name, state, counter, windows.totalFrames);
              for (const w of windows.windows) {
                if (at < w.start || at > w.end) continue;
                const low = Math.fround(w.damage * factor);
                // Fully charged, scaled then staled as ftColl_8007ABD0 does it, in float32 (game-charge,
                // src/framedata.mjs).
                const high = !charge ? low : process.env.SDS_NO_GAME_CHARGE === "1" ? Math.fround(w.damage * charge.multiplier * factor) : Math.fround(Math.fround(w.damage * smashChargeScale(charge, charge.chargeFrames)) * factor);
                figures.push([low, high]);
              }
            }
            if (row.name === "Ness") {
              const slots = hitboxSlotsOn(frames, j, a, "Ness");
              if (slots && !slots.unknown) {
                for (const slot of slots.slots) {
                  if (!slot.on || !slot.figure) continue;
                  const d = slotDamage(slot, (made, moveId) => staleFactor(tableBefore(game.tables.get(a), made), moveId))?.damage;
                  if (d != null) figures.push([d, d]);
                }
              }
            }
            if (!figures.length) return true;
            const damage = hitDamage(post, before);
            return figures.some(([low, high]) => damage >= low - 0.01 && damage <= high + 0.01);
          };
          // An attacker frozen by a hit on a shield, which pushes nothing (ftColl_80076CBC), as a projectile of theirs
          // lands on a victim out of their swing's reach: the push is the projectile's, not the move they froze in.
          // 20260805T204047 f9960: a Falco's Shine hit a Ganondorf's shield 6.8 units off, both freezing 5, as a laser
          // he had fired took his teammate Marth 57.6 units off for 2.49 -- 3 at 0.83, freezing 3, where a Falco Shine
          // of 8 freezes 5 or more -- and the table pushed the Shine, so every Blaster factor after it in the game was a
          // push too fresh (0.79 at f10699 where the laser landed at 0.75). Measured over the whole collection
          // (SDS_EXPERIMENTS=stale-shield-shot, .cache/full-ssh against .cache/full-sbfd, 20 Oct 2026), every answer
          // compared: f10699 answered, and four right answers in that game and one older moved to exact damage, the same
          // player each; nothing anywhere turned wrong or open.
          const shieldShot =
            staleShieldShot() &&
            attackerFroze &&
            game.playerIndices.some((q) => {
              if (q === attacker || q === v) return false;
              const qp = frame.players[q]?.post;
              const qw = prev.players[q]?.post;
              const ap = frame.players[attacker].post;
              return !!qp && !!qw && inRange(qp.actionStateId, GUARD) && (qp.hitlagRemaining ?? 0) > 0 && !((qw.hitlagRemaining ?? 0) > 0 && qp.hitlagRemaining < qw.hitlagRemaining) && !(hitDamage(qp, qw) > 0) && Math.hypot(qp.positionX - ap.positionX, qp.positionY - ap.positionY) <= SECOND_HIT_RADIUS;
            }) &&
            // The far victim: past SECOND_HIT_RADIUS, or inside it with a damage no hitbox of his out could deal
            // (shield-shot-figure, above), asked last so the figures are read only where the shape already holds.
            (Math.hypot(frame.players[attacker].post.positionX - post.positionX, frame.players[attacker].post.positionY - post.positionY) > SECOND_HIT_RADIUS ||
              (shieldShotFigure() && !meleeFigureFits(attacker)));
          // The same shape with a hurt fighter in the shield's place (stale-melee-shot; SDS_NO_STALE_MELEE_SHOT=1 turns it off):
          // an attacker frozen afresh, unhurt, by his own melee hit on another fighter within SECOND_HIT_RADIUS of him --
          // hurt and frozen afresh on the frame, lastHitBy naming him -- as this victim, past SECOND_HIT_RADIUS from him,
          // was hurt too: the projectile pick is asked, so a shot of his beside them is pushed under its own instance,
          // and not the melee move he froze in. Read by the full run's readers (OUTSTANDING.md 2e, "The full run's 25
          // wrong, read -- not built", its S; the reading and its adversary's verdict in
          // .cache/debug/oracle/full/workflow/05 and 08, the scratch GT_MELEE_SHOT in
          // .cache/debug/oracle/full/gthrown/staleMoves.mjs): 20221217T221342 (walk 383) f3704, a Falco's back aerial
          // took P2 for 14.10 as his listed laser, gone on the frame, took P0 for 2.91 (3 x 0.97), his lastAttackLanded
          // turning 17 to 18 with his last victim empty; the table booked both landings as the aerial and so missed the
          // laser's push (the second-shot block below skips him too: he has a push and froze afresh), and at f3920 his
          // never-listed shot on the thrown Marth, 3 x 0.91 halved = 1.365, was offered at 0.98 and the pairing named the
          // thrower. Only the laser pushed before the aerial gives 0.91 (the aerial first gives 0.90), and only it lets
          // x208C turn to 18 (ftColl_800763C0). The order of an item's push and a fighter's within one frame is not read
          // in the decomp's frame loop; this frame supports "item before fighter" and "the victims' own order" alike (P0
          // before P2), and the table pushes a frame's landings in victim order already, which is what this builds on.
          // The three other frames this switch was seen to fire on, the record naming the laser's instance on the far
          // victim each time, part the two, the melee victim the lower index, and each shooter's lastAttackLanded turned
          // to the melee move, as victim order has it and item-first does not where x2094 was empty: 20261022T193936
          // (D:/Slippi/2026-10 walk 276) f229, 0 -> 21, no landing of his in the game before it, so x2094 empty -- item
          // first would have left 18; 20261019T194708 (the same set, walk 204) f10506, 18 -> 7, his last landing 131
          // frames before; 20220503T011237 (walk 3722) f1738, 18 -> 11, his last landing 36 frames before, on the melee
          // victim, so x2094 not inferred (the build's scratch, .cache/debug/build/stale-release/x2094.mjs and
          // rec-check.mjs). Inferred from those four frames, not read. Built 6 Nov 2026. Measured (arm f1, 6 Nov 2026,
          // with the other readings of the 21; this one alone over the 263 game runs f1 moved, .cache/debug/attr/
          // breakdown.txt): 28 answers moved -- f3920 by both of the older replays' harnesses, the sidecars' wrong to
          // right, the pairing's P2 to P1 by exact damage; 11 other hits by each of those two harnesses and four labelled
          // hits of the second set, exact damage answering, the factor now the game's, where move timing, the item rule or
          // the freeze rule had, the same player -- and none turned wrong or open. Made the default.
          // The melee victim is looked for among the Nanas too, and a far Nana's own Popo may be it (or a far Popo's
          // Nana): each climber is a fighter of its own, hit and frozen apart. As first built the test read the players
          // alone and passed over the victim's index in both groups, so a Popo beside the shooter never counted for his
          // Nana far off, nor a Nana for anybody (the build's review, 6 Nov 2026). Neither shape was found in any of the 79
          // games with Ice Climbers beside a Fox or a Falco, both collections (a scan of the posts alone, without the
          // projectile pick, .cache/debug/build/stale-release/review/ic-scan.mjs), so this widening is untested.
          // A cost not guarded (the review's, 6 Nov 2026, .cache/debug/build/results/reviews.txt): a far victim hit by a
          // long-reaching melee hitbox of the shooter's, beside a listed shot of his, books a shot push that was not
          // made; the distance past SECOND_HIT_RADIUS only bounds it, and no figure test is asked.
          const meleeShot =
            process.env.SDS_NO_STALE_MELEE_SHOT !== "1" &&
            attackerFroze &&
            !shieldShot &&
            game.playerIndices.some((q) =>
              ["players", "followers"].some((g) => {
                if (q === attacker || (q === v && g === group)) return false;
                const qp = frame[g]?.[q]?.post;
                const qw = prev[g]?.[q]?.post;
                const ap = frame.players[attacker].post;
                return !!qp && !!qw && hitDamage(qp, qw) > 0 && qp.lastHitBy === attacker && (qp.hitlagRemaining ?? 0) > 0 && !((qw.hitlagRemaining ?? 0) > 0 && qp.hitlagRemaining < qw.hitlagRemaining) && Math.hypot(qp.positionX - ap.positionX, qp.positionY - ap.positionY) <= SECOND_HIT_RADIUS;
              }),
            ) &&
            // The far victim: past SECOND_HIT_RADIUS, or inside it with a damage no hitbox of his out could deal
            // (melee-shot-figure, above), asked last so the figures are read only where the shape already holds.
            (Math.hypot(frame.players[attacker].post.positionX - post.positionX, frame.players[attacker].post.positionY - post.positionY) > SECOND_HIT_RADIUS ||
              (meleeShotFigure() && !meleeFigureFits(attacker)));
          // An attacker unfrozen in a pull lands nothing of his own (pullPick, above): his item's out to the wider radius.
          // The dead items' pull guard reads the pull itself, whatever pull-pick's switch (deadItemReads, above).
          const inPull =
            !attackerFroze &&
            [j, j - 1].some((t) => {
              const at = game.sims.get(`players${attacker}`)?.byFrame.get(t);
              return !!at && !!PULLING_MOVES[at.name]?.includes(at.moveId);
            });
          const pulling = pullPick() && inPull;
          // captured-cut (capturedCutRelease; SDS_NO_CAPTURED_CUT=1 turns it off; the residue's one-offs, 10 Nov 2026):
          // a captured fighter not frozen afresh, the fighter her lastHitBy names hurt into a damage state on this frame,
          // was let go by the hit on him. A holder launched (his knockback neither zero nor the SDI-small kind) while the
          // fighter he holds is not hit on the frame lets her go, from ftCo_8008EC90's holder branch, through
          // ftCo_800DCFD4 (ftCo_CaptureCut.c), into a damage state, not CaptureCut: it deals her his slot-1 throw hitbox's
          // damage (xDF4[1], Fighter_UnkTakeDamage_8006CC30) with no hitlag, and books it through ftColl_8007891C under
          // his own attack id -- writing it to his field, and pushing it unless it is 1 (plStale skips attack id 1)
          // (doldecomp/melee master 2f8eab8, read by the T1-T6 review and checked by the one-offs' review, 10 Nov 2026;
          // the same branch 2e reads at 79b13a3, "Transfer frames", "The branch, read in full"). So the damage is that
          // release, not an item of his and not a phantom's half: the pick and the shot are not asked, and the phantom
          // branch below is passed over for the captured fighter's release, which reads his state on the frame before and
          // T6's move 1. *(Qualified at the merge's review of 1dbb2b3: the release is the whole damage where her countdown
          // is an ordinary hit's freeze, which sets no x189C -- the measured cases, the 22 pummel releases and both Sheiks
          // (inferred: 5 probed in .cache/debug/oneoffs-review/decomp/pummel-coincide.txt; all 22 a slot-1-only release
          // damage on the frame their freeze ran out, .cache/debug/review-c/ccr/all.txt; the check of 1425a45).
          // Where it is a tip's, ftCo_800DCFD4's ftCo_8008E908 -> ftCo_8008DCE0 -> Fighter_ChangeMotionState zeroes her
          // kb_applied (fighter.c 1045) before her own resolve reads it, whichever procs run first, so a half due on the
          // frame lands beside the release -- for a holder-tipper his same move and instance, deduped, or nothing once his
          // x2068 is 1 -- and one not yet due lands later, lastHitBy naming the holder, a latent gap of the phantom
          // branch's, read and not built. Read off doldecomp/melee master 2f8eab8 by that review's skeptic, not measured;
          // no frame of it among the 292 below.)* The test reads the fighter her lastHitBy names -- the release writes her holder there -- in his
          // players slot, read before resolveBroken may name one, ~~with no test that he held her,~~ *(he must have held
          // somebody on the frame before since, heldSomebody above, the merge's review of 1dbb2b3)* and not a Nana holder;
          // over every Ice Climbers game and one main game in ten, each of the 191 frames where it holds had that fighter
          // her captor on the frame before, 9 of them a command grab or a carry (the one-offs' review,
          // .cache/debug/review-c/code/cut-scan.txt). Over every CAPTURED range, as ftCo_800DCFD4 sits in the generic
          // victim_gobj branch, not a Catch-only one *(not CAPTURED's 229-230 or 293-300, which have no holder:
          // heldSomebody above; the check of 1425a45)*. 20221218T135349 (walk 446) f54: a Jigglypuff's forward aerial took
          // Popo as he held a Falcon in CatchWait (move 1); she went 1.45 to 7.45, his grab's slot-1 6 (getHoldTransfer,
          // off the disc, unstaled at move id 1), her freeze counting down from Nana's puff the frame before, the record
          // naming his CatchWait's instance, his field turning to 1; the pick took a puff of Nana's beside her. Tried first
          // and dropped: the pick passing over an item whose landing on this victim was booked the frame before (its hit
          // list) -- here it took another listed puff, which had not landed either. Alone, as first built (the pick and
          // the shot passed over, the phantom branch not), it moved no answer and set that frame's two entries right;
          // over walks 1743-2939 it changed two pushes, a move 1 off and none on, the record naming move 1
          // (.cache/debug/residue12/check-native.txt). The phantom branch passed over since (the one-offs' review, which
          // found walk 446 f54 itself booked there, "read as shipped" beside Nana's puff, the right move only because
          // Popo stood in CatchWait at the freeze's start and the frame before): traced over every game of both
          // collections off and on (.cache/debug/residue12/variant-trace2.mjs with a temporary experiment, into
          // .cache/debug/review-c/ccr/), 292 frames in 285 games change, each a captured fighter still counting down an
          // earlier freeze as her holder is hurt (her holder in CatchAttack as it began on 125, CatchWait on 91, Catch or
          // CatchPull on 60, another state on 16) *(two of the 292, walks 2144 f2895 and 4526 f1850, are a Sheik's direct
          // Jab1, the fighter her lastHitBy names, his state counted among the 16; at 4526 her holder was not hurt;
          // heldSomebody above, the merge's review of 1dbb2b3)*; their pushes grade the same against the record either way (275 the
          // record's move, 2 unscored, and 15 the record's instance on none of the holder's posts, no move to grade
          // against, the two Sheiks among them; check.txt); their 595 victim readings name the same move and instance
          // either way and 593 put the same push into the queue, the bookings differing on four more move-1 pushes the
          // queue skips (walks 146 f5560 and 446 f54 off only, 4051 f8166 and 4091 f9027 on only; the check of the
          // one-offs' fixes, .cache/debug/review-d/v/pushes.mjs), and the other two are the two Sheiks' pummel releases
          // T6 had left unread (20221223T142815 f8014, 20260713T141413 f1309), the pummel's 52 to nothing, as their
          // fields' turn to 1 says. ~~Those two games
          // re-scored moved no answer (ccr/h/)~~ *(that re-scoring ran the main checkout's scripts through the .cache
          // junction, so measured nothing; the merge session's arm t5m on merged main, b24d774, gave every answer as t4
          // did, 0 of 1,602,327 over the five answer sets: 7a)*, and the entries and KOs over all 5,620 games stood at 400 and 400 wrong,
          // every KO the same, the two Sheiks' entries alone moving, 52 to 1, unscored (ccr/entries/). Kept as the game's
          // reading, on T6's footing.
          const capturedCut =
            capturedCutRelease() &&
            CAPTURED.some((range) => inRange(before.actionStateId, range)) &&
            !freshFreeze &&
            !!popoNow &&
            !!popoWas &&
            hitDamage(popoNow, popoWas) > 0 &&
            inRange(popoNow.actionStateId, DAMAGE_STATES) &&
            heldSomebody(popoWas);
          // A second landing of his own (own-second-landing, above; the merge session's S3 of 12 Nov 2026,
          // OUTSTANDING.md 7a, "A second landing of one attacker on one victim, under another key, is pushed --
          // built"). Read off doldecomp/melee 2f8eab8, in code: on one victim the fighters' landings run before the
          // items' (Fighter_procAttackColl: ftColl_80078C70, then ftColl_8007925C); each whole landing pushes, a
          // fighter's through ftColl_8007891C and an item's through ftColl_80078998, credited or not, each with its
          // call (ftColl_800763C0); a fighter's hitbox and his item, or two of his items of different hit lists, are
          // separate landings -- a Bowser dozen's flames share one (it_8026FAC4 marks every item of the landing item's
          // xAC4_ignoreItemID, which each flame takes from mv.kp.specialn.x4, renewed with the attack instance every
          // twelve; lbColl_80008688 adds the victim to victims_1, which lbColl_8000ACFC reads before every item
          // collision -- read in code by the merge session's review of S3, 13 Nov 2026, where this had "inferred"), a
          // Samus's bombs none (spawned with x40 0). So the game makes two pushes and two calls, the record naming one,
          // and the table's victim loop booked one: the stale table's residue's S3, four probe rows too stale -- main
          // walk 1947 f795, a Samus's forward smash and her bomb's explosion; 2276 f4240, two of a Bowser's flames of
          // two dozens; 2686 f4858, two of a Samus's bombs.
          // The test, secondOwnLanding: the victim frozen afresh as only two hits give (frozenAsTwo, her crouch off
          // post.crouchedAtHit), her own field and count standing -- a condition with no basis in the game for a
          // knockback hit: her own landing's x1914 sets her freeze only where kb_applied is 0
          // (Fighter_procCollResolve), a launched victim freezing by ftCommon_CalcHitlag(x183C_applied) whatever she
          // landed; kept from the prototype, it costs coverage only, unmeasured (the merge session's review of S3, 13
          // Nov 2026, R5); lastHitBy the attacker, no Nana of his; nobody else to explain the second hit -- no other
          // slot's field or count written, no other slot frozen afresh within SECOND_HIT_RADIUS of her, no other
          // owner's live item gone within 60, and since the review (its C3) no fighter but her hurt on the frame, in
          // either group, him included: his calls on a fighter hurt beside her could show the same patterns, the test
          // below assuming his last victim (x2094) empty or her (0 of the 12 fires had one, the review's count,
          // .cache/debug/s3-second-review/other-hurt-any.txt); the second pick passing over the first's item and every
          // item of its instance, and since the review (its C1) no other item of the first's instance landed on her --
          // gone within VANISHED_PROJECTILE_RADIUS of her on the frame, or a needle of it turned from flying to 4
          // (NEEDLE_BOUNCED_STATE) -- two items of one key, each with a hit list of its own (spawned through
          // Item_InitSpawnCommonFields with x40 0: a Sheik's needles, Blizzard puffs, Pikachu's jolts, Fox's lasers),
          // making two calls on her and one push, plStale refusing the repeated pair (the review injected an older
          // storm's needle at main walk 1857 f1727, .cache/debug/s3-second-review/same-key-probe.mjs, and this fired as
          // "a turn, 2", booking two pushes, and with this refusal books one,
          // .cache/debug/s3-followup/same-key-probe.txt; none of the 12 fires is the case); the second's key not the
          // first's; and his record showing a second call -- a call, not a key -- as ftColl_800763C0 writes it
          // (ft/ft_0763.c at 2f8eab8): for another move, his field ending at the second's (the items' landings run
          // after the fighters') and his count at 0, the other id zeroing it, the field turned or the count fallen to 0
          // (since the review, its C2: as first built "turned or counted", looser than the game; the four another-move
          // fires all end at 0); for the same move after a turn, a count of 2 (one call from an empty last victim gives
          // 1, two give 2; from a last victim already her, two give 1); for the same move on a stand, c + 2, or 2 where
          // c is not 1 -- his last victim (x2094) can be empty while his field and count stand, cleared by his own step
          // once she is out of hitstun (ftColl_800764DC) or freed (ftColl_800765AC), neither touching x208C or x2090,
          // and two calls from empty write (M, 1) then (M, 2). One call gives c + 1 or 1, so c = 1 is the only overlap.
          // Beside his melee hit, the site's own conditions too, carried over from the prototype and not measured apart
          // (the review's R4): his move not 1, he frozen afresh, neither hit nor clanked on the frame (hitNow,
          // reboundNow), no holder's shared freeze (holderShared), no throw's release (throwRelease), no Nana of his.
          // Pushed under the second's own record (its release, drop or spawn, as the item branch reads it), booked to
          // the same victim, its item's landings and a Samus bomb's credits kept as the first's are. Measured
          // (.cache/debug/s3-second/, on a710f78, every game it fires in re-scored): 12 fires in 11 games, 7 tables
          // moved by 8 pushes -- 2278 taking two, f7468 and f10410, where this said each by one (the review's R1) --
          // and 11 of the 12 bookings graded right before and after, the twelfth unscored (1323 f741, a Nana's slot;
          // this said "every booking right", the review's R2); every moved answer right to right, the same player (9 by
          // the native record, 3 by the older games' sidecars and the same 3 by lastHitBy); the probe 429 to 433 of
          // 433, S3's four rows mended; the entries and KOs the same. Two fires (2278 f7468, 3161 f2499) need the stand
          // from an empty last victim, each moving a later answer. The review's C1-C3 netted since
          // (.cache/debug/s3-followup/): the table traced with own-second-landing off and on over every four-player
          // game of both collections (5,357 of the main collection's 5,362 read, and the second set's 297), on 52ff94f
          // with them: the same 12 fires, each with the same call, and the same 11 games' tables moved as in S3's own
          // net -- none of the 12 refused, so no table, booking or answer moves (run-trace.log).
          // A Thunder Jolt's first article meeting the stage on this frame: its second article's pair, its owner's
          // identity as it stood in the items' collision step (jolt-contact, above) -- the frame before's row where his
          // state changed on this frame into a damage or captured state, a hit or a catch later in it -- null where
          // that is move 1, or where he has no row: a fighter asleep, his post left out (an empty-stocked doubles
          // player, Sleep's move 1; the record check wf_07fb9d66-04c, its skeptic). Undefined, the pick's reading
          // standing, for any other item and where the second article is listed on the frame, making no landing inside
          // it (the same check).
          const joltContactPair = (it) => {
            if (!joltContact() || !JOLT_FIRST_ARTICLES.has(it?.typeId) || !previous.has(it.spawnId) || it.state !== 0 || nowItems.get(it.spawnId)?.state !== 1) return undefined;
            if ([...nowItems.values()].some((x) => x.typeId === it.typeId + 1 && x.owner === it.owner && !previous.has(x.spawnId))) return undefined;
            const op = frame.players[it.owner]?.post, ob = prev.players[it.owner]?.post;
            const movedLate = !!op && !!ob && op.actionStateId !== ob.actionStateId && (inRange(op.actionStateId, DAMAGE_STATES) || CAPTURED.some((r) => inRange(op.actionStateId, r)));
            const row = game.sims.get(`players${it.owner}`)?.byFrame.get(movedLate ? j - 1 : j);
            return row && row.moveId !== 1 ? { player: attacker, moveId: row.moveId, key: row.instance } : null;
          };
          const secondPushOf = (it) => {
            // A jolt's contact reads as its second article (jolt-contact, above).
            const contact = joltContactPair(it);
            if (contact !== undefined) return contact;
            const sp = game.spawns.get(it.spawnId);
            const latest = releaseRead(it.typeId) ? releaseOn(sp, j) : null;
            const inHand = !!latest && latest.until != null && latest.until <= j;
            const released = latest && !inHand && latest.holder === it.owner ? latest : null;
            const dropped = !released && !inHand && bombDropPush() && sp?.drop && sp.drop.frame < j && j < (sp.drop.until ?? Infinity) && it.owner === sp.drop.holder ? sp.drop : null;
            if (inHand) return null;
            if (released) return released.moveId !== 1 ? { player: attacker, moveId: released.moveId, key: released.instance } : null;
            if (dropped) return { player: attacker, moveId: dropped.moveId, key: dropped.instance };
            if (sp && !sp.thrown) return { player: attacker, moveId: sp.moveId, key: sp.instance, bookAs: sp.bookAs };
            return null;
          };
          const bookSecond = (it) => {
            if (bombPick() && it.typeId === SAMUS_BOMB_ITEM) {
              if (!game.bombHits.has(it.spawnId)) game.bombHits.set(it.spawnId, new Map());
              const key = `${group}${v}:${previous.has(it.spawnId) && bombBoomsNow(it) ? "boom" : "pre"}`;
              if (!game.bombHits.get(it.spawnId).has(key) || (bombRehit() && key.endsWith(":boom"))) game.bombHits.get(it.spawnId).set(key, j);
            }
            if (!game.itemLandings.has(it.spawnId)) game.itemLandings.set(it.spawnId, new Map());
            const landed = game.itemLandings.get(it.spawnId);
            if (!landed.has(`${group}${v}`)) landed.set(`${group}${v}`, []);
            landed.get(`${group}${v}`).push(j);
          };
          const secondGate = () => {
            if (!ownSecondLanding() || !freshFreeze || raw !== attacker || attacker === null) return false;
            if (post.lastAttackLanded !== before.lastAttackLanded || post.currentComboCount !== before.currentComboCount) return false;
            if (!frozenAsTwo(hitDamage(post, before), post.hitlagRemaining, !!post.crouchedAtHit)) return false;
            if (frame.followers?.[attacker]?.post || prev.followers?.[attacker]?.post) return false;
            for (const g of GROUPS) {
              for (const p of game.playerIndices) {
                if ((g === group && p === v) || (g === "players" && p === attacker)) continue;
                const n = frame[g]?.[p]?.post;
                const w = prev[g]?.[p]?.post;
                if (!n || !w) continue;
                if (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount) return false;
                if (frozeFresh(p, g) && Math.hypot(n.positionX - post.positionX, n.positionY - post.positionY) <= SECOND_HIT_RADIUS) return false;
              }
            }
            // No fighter but her hurt on the frame, him included (the review's C3, above).
            for (const g of GROUPS) {
              for (const p of game.playerIndices) {
                if (g === group && p === v) continue;
                const n = frame[g]?.[p]?.post;
                const w = prev[g]?.[p]?.post;
                if (n && w && hitDamage(n, w) > 0) return false;
              }
            }
            const goneLive = (it) => !!it && !present.has(it.spawnId) && !(it.expirationTimer != null && it.expirationTimer <= LASER_EXPIRY_THRESHOLD) && !(it.typeId === SHEIK_NEEDLE_ITEM && it.state !== NEEDLE_FLYING_STATE);
            return !(prev.items ?? []).some((it) => it && it.owner !== attacker && goneLive(it) && Math.hypot(it.positionX - before.positionX, it.positionY - before.positionY) <= 60);
          };
          // Another item of the first's instance (key) landed on her on the frame, besides those named (the review's
          // C1, above): gone within VANISHED_PROJECTILE_RADIUS of her, by no timer and, a needle, flying; or a needle
          // turned from flying to NEEDLE_BOUNCED_STATE.
          const sameKeyLanded = (key, except) =>
            key != null &&
            (prev.items ?? []).some((it) => {
              if (!it || except.includes(it.spawnId) || game.spawns.get(it.spawnId)?.instance !== key) return false;
              if (Math.hypot(it.positionX - before.positionX, it.positionY - before.positionY) > VANISHED_PROJECTILE_RADIUS) return false;
              if (!present.has(it.spawnId)) return !(it.expirationTimer != null && it.expirationTimer <= LASER_EXPIRY_THRESHOLD) && !(it.typeId === SHEIK_NEEDLE_ITEM && it.state !== NEEDLE_FLYING_STATE);
              return it.typeId === SHEIK_NEEDLE_ITEM && it.state === NEEDLE_FLYING_STATE && (frame.items ?? []).find((x) => x?.spawnId === it.spawnId)?.state === NEEDLE_BOUNCED_STATE;
            });
          const secondCalls = (m1, m2) => {
            const an = frame.players[attacker]?.post;
            const aw = prev.players[attacker]?.post;
            if (!an || !aw || !(m2 > 1) || an.lastAttackLanded !== m2) return false;
            const c = aw.currentComboCount ?? 0;
            const c2 = an.currentComboCount ?? 0;
            // Which write shows the second call, named for the trace.
            if (m1 !== m2) return c2 === 0 && (aw.lastAttackLanded !== m2 || c !== 0) ? "another move" : false;
            if (aw.lastAttackLanded !== m2) return c2 === 2 ? "a turn, 2" : false;
            if (c2 === c + 2) return "a stand, c + 2";
            return c2 === 2 && c !== 1 ? "a stand from an empty last victim, 2" : false;
          };
          const secondNote = (where, first, it, made, call) => note(`a second landing of his own, ${where}: first move ${first.moveId} key ${first.key}; second type ${it.typeId} spawn ${it.spawnId} move ${made.moveId} key ${made.key}; call ${call}`);
          const picked = (attackerFroze && !guardFroze && !shieldShot && !meleeShot) || nanaFrozeOwn || capturedCut ? null : projectileOf(attacker, pulling ? VANISHED_PROJECTILE_RADIUS : PROJECTILE_RADIUS, inPull);
          // hurt-field-melee (above): his field turned to his swing's move as he was hurt, the item of another move.
          const fieldMelee = (() => {
            if (!picked || !hurtFieldMelee() || group !== "players") return false;
            if (frame.followers?.[attacker] || prev.followers?.[attacker]) return false;
            const an = frame.players[attacker]?.post;
            const aw = prev.players[attacker]?.post;
            if (!an || !aw || !(hitDamage(an, aw) > 0) || an.lastAttackLanded === aw.lastAttackLanded) return false;
            const swing = game.sims.get(`players${attacker}`)?.byFrame.get(j - 1)?.moveId;
            if (swing == null || swing === 1 || an.lastAttackLanded !== swing) return false;
            if (game.spawns.get(picked.spawnId)?.moveId === swing) return false;
            return !game.playerIndices.some((q) => {
              if (q === v || q === attacker) return false;
              const qn = frame.players[q]?.post;
              const qw = prev.players[q]?.post;
              return !!qn && !!qw && hitDamage(qn, qw) > 0 && qn.lastHitBy === attacker;
            });
          })();
          if (fieldMelee) note(`hurt-field-melee: his field turned to his swing's move ${frame.players[attacker].post.lastAttackLanded}, the pick's item (type ${picked.typeId}, spawn ${picked.spawnId}) passed over`);
          const item = fieldMelee ? null : picked;
          // Beside an item: the runner-up among his items of another instance (secondOwnLanding, above), pushed after
          // the first's own bookkeeping below.
          let secondOwnLanding = null;
          if (item && ownSecondLanding()) {
            const first = secondPushOf(item);
            if (first && secondGate()) {
              const firstKey = game.spawns.get(item.spawnId)?.instance;
              const second = projectileOf(attacker, pulling ? VANISHED_PROJECTILE_RADIUS : PROJECTILE_RADIUS, inPull, (it) => it?.spawnId === item.spawnId || (firstKey != null && game.spawns.get(it?.spawnId)?.instance === firstKey));
              const made = second ? secondPushOf(second) : null;
              const call = made && made.key !== first.key && !sameKeyLanded(firstKey, [item.spawnId, second.spawnId]) ? secondCalls(first.moveId, made.moveId) : false;
              if (call) secondOwnLanding = { second, made, first, call };
            }
          }
          if (item) {
            // A Samus bomb's credit, booked under its state the frame before -- its touch, or its explosion -- or as its
            // explosion where its timer ran out then (bombBoomsNow), with the frame it was first booked on (bombPick), an
            // explosion's renewed on each landing (bomb-rehit).
            if (bombPick() && item.typeId === SAMUS_BOMB_ITEM) {
              if (!game.bombHits.has(item.spawnId)) game.bombHits.set(item.spawnId, new Map());
              const key = `${group}${v}:${previous.has(item.spawnId) && bombBoomsNow(item) ? "boom" : "pre"}`;
              // An explosion's credit renews on each landing, its rehit timer counted from the latest (bomb-rehit).
              if (!game.bombHits.get(item.spawnId).has(key) || (bombRehit() && key.endsWith(":boom"))) game.bombHits.get(item.spawnId).set(key, j);
            }
            // Every item a landing is booked to, by victim and frame, for the readers that ask whether an item could
            // land on a fighter again (landingsOf); a record, which changes no booking and no factor.
            if (!game.itemLandings.has(item.spawnId)) game.itemLandings.set(item.spawnId, new Map());
            const landed = game.itemLandings.get(item.spawnId);
            if (!landed.has(`${group}${v}`)) landed.set(`${group}${v}`, []);
            landed.get(`${group}${v}`).push(j);
            // A jolt meeting the stage on this frame: its second article's landing, its owner's then (jolt-contact).
            const contact = joltContactPair(item);
            if (contact !== undefined) {
              if (contact) pushes.push(contact);
              if (secondOwnLanding) {
                const { second, made, first, call } = secondOwnLanding;
                bookSecond(second);
                pushes.push(made);
                secondNote("beside an item", first, second, made, call);
              }
              note(`a jolt's contact, type ${item.typeId}: its second article under its owner, ${contact ? `move ${contact.moveId} instance ${contact.key}` : "move 1 (no push)"}`);
              continue;
            }
            const spawn = game.spawns.get(item.spawnId);
            // A bomb knocked out of the hand lands under its holder's move then, not as thrown (bombDropPush, above).
            // Or, with every release read, under the move its holder was in when it last left the hand, which pushes
            // nothing where that is 1, a throw's (bombRelease, above); and nothing for a bomb back in a hand since, which
            // has no hitbox (BOMB_HITBOX_RADII in resolveAttacker reads radii for its states 2, 3 and 5 alone) and which
            // the pick above could choose -- a landing of another of its holder's hits booked to it -- as the drop
            // record's `until` had it pushing nothing (the review of 8 Nov 2026). Since 11 Nov 2026 spent-link-bomb
            // passes over a bomb idle on both listings, the hand (0) among them (deadItemReads, above), so this is left for a
            // bomb taken into the hand on this frame out of flight, one held the frame before and gone on this one, and
            // every case under SDS_NO_SPENT_LINK_BOMB=1.
            const latest = releaseRead(item.typeId) ? releaseOn(spawn, j) : null;
            const inHand = !!latest && latest.until != null && latest.until <= j;
            const released = latest && !inHand && latest.holder === item.owner ? latest : null;
            const dropped = !released && !inHand && bombDropPush() && spawn?.drop && spawn.drop.frame < j && j < (spawn.drop.until ?? Infinity) && item.owner === spawn.drop.holder ? spawn.drop : null;
            if (inHand) {
              // in a hand since its release: no push
            } else if (released) {
              if (released.moveId !== 1) pushes.push({ player: attacker, moveId: released.moveId, key: released.instance });
            } else if (dropped) pushes.push({ player: attacker, moveId: dropped.moveId, key: dropped.instance });
            else if (spawn && !spawn.thrown) pushes.push({ player: attacker, moveId: spawn.moveId, key: spawn.instance, bookAs: spawn.bookAs });
            if (secondOwnLanding) {
              const { second, made, first, call } = secondOwnLanding;
              bookSecond(second);
              pushes.push(made);
              secondNote("beside an item", first, second, made, call);
            }
            note(inHand ? `projectile type ${item.typeId} spawned f${spawn.frame}, back in a hand f${latest.until} since its release f${latest.frame} (no push)` : released ? `projectile type ${item.typeId} spawned f${spawn.frame} released f${released.frame} in move ${released.moveId} instance ${released.instance}${released.moveId === 1 ? " (no push)" : ""}` : dropped ?`projectile type ${item.typeId} spawned f${spawn.frame} dropped f${dropped.frame} in move ${dropped.moveId} instance ${dropped.instance}` : spawn ? `projectile type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}${spawn.thrown ? " (thrown item, no push)" : ""}` : `projectile type ${item.typeId} with no spawn record`);
            continue;
          }
          // A projectile fired and landed on this frame, which the item list
          // never shows: the shot's own attack instance (each Blaster shot is a
          // new one).
          // A shot that freezes its victim -- a Falco laser does -- is still a shot where its shooter
          // could not have landed anything else: not frozen, not hit on the frame, and either in no
          // attack at all (a short-hop laser hitting as its Falco lands, 20250420T142534 f2542) or still
          // in the move that fires.
          const shooterNow = game.sims.get(`players${attacker}`)?.byFrame.get(j);
          // A shooter with no post on either frame is a player absent from it -- out of stocks, or until he comes back on
          // a stock taken from his partner -- whom the victim's lastHitBy still names; read unhurt rather than throw.
          // slp/doubles.slp f7756: P1, a Ganondorf in his aerial down special (359), takes a 1.00 the glass's shape test
          // calls the glass and its count does not charge, so hitDamage keeps it, with lastHitBy naming P0, absent from
          // f7755 to f7782 and back on f7783 on his partner's stock (the KO move's review, 8 Nov 2026). The KO move's
          // reading first built the table that far (bookedOn). No frame that ran before this guard reads differently:
          // hitDamage reads both posts, so every one that reached it threw.
          const shooterPost = frame.players[attacker]?.post;
          const shooterBefore = prev.players[attacker]?.post;
          const shooterHit = !!shooterPost && !!shooterBefore && hitDamage(shooterPost, shooterBefore) > 0;
          const frozenVictimShot = stalePushes() && freshFreeze && !shooterHit && !!shooterNow && (shooterNow.moveId === 1 || !!FIRING_MOVES[shooterNow.name]?.includes(shooterNow.moveId));
          const shot = (attackerFroze && !guardFroze) || nanaFrozeOwn || capturedCut || throwRelease || (freshFreeze && !frozenVictimShot) ? null : firing(attacker);
          if (shot) {
            pushes.push({ player: attacker, moveId: shot.moveId, key: shot.instance });
            note(`unseen projectile, shooter in state ${shot.state} move ${shot.moveId} instance ${shot.instance}`);
            continue;
          }
          // A hit shows as the victim freezing, or the attacker (a Shine landing
          // on a victim still frozen from the hit before resets their freeze to
          // what it was counting down to), or a throw letting go.
          if (!(freshFreeze || attackerFroze || throwRelease || nanaFrozeOwn)) {
            // Not a shouldered fighter mashing free (on by default; SDS_NO_CARGO_BREAKOUT_PUSH=1 turns it off). Their 10 is
            // let go by ftCo_8009C744, which, unlike the holder-hit release ftCo_800DCFD4, calls no ftColl_8007891C, so
            // the game pushes nothing for it; the Donkey Kong carrying them takes a 10 of his own on the frame (ft/kinds/
            // ftCommon/ftCo_Shouldered.c and ftCo_CaptureCut.c at doldecomp 79b13a3; resolveAttacker's
            // resolveViaCargoBreakout has the reading). Read off the carrier's mark (cargoBreakoutCarrier), ahead of the
            // phantom's half below as well as the captured fighter's release: a fighter carried and still counting down a
            // freeze from an earlier hit can break out as it runs out, and the phantom branch took 20221228T181957 f10383
            // that way. Measured by the residue investigation of 31 Oct 2026
            // (.cache/debug/inv4-cargo-breakout-census/stale-breakouts.mjs, createStaleMoves' trace hook over the 157
            // Donkey Kong games): the table booked all 17 breakouts as a push of his 53, 16 as a captured fighter's
            // release and f10383 as a phantom's half, which the decomp says the game does not make (ftCo_8009C744 calls
            // no ftColl_8007891C). His lastAttackLanded agrees, as far as it can speak -- standing still says nothing on
            // its own, a repeat of the move leaving it as it was: it stood on all 17 and was never 53 beforehand on the
            // 16, so a push of 53 would have turned it, his last victim (x2094) permitting; where the census has him hit
            // as the fighter he carried was let go, 10 times, it turned on 9, through ftCo_800DCFD4 -- to 53 on 8, to 59,
            // the up cargo throw he had begun, at 20220602T184139 f10119 -- and stood only at f10383, the 17th breakout,
            // which the reading puts ahead of the hit (.cache/debug/inv4-cargo-breakout-verify/scan.txt, the verifier's
            // scan).
            // As first built, the carrier read inline and the 16 alone, after the phantom branch, in scratch (31 Oct
            // 2026, not by the harness): that trace re-run gives "no push" on the 16 and every other booking of those
            // frames as before; the forward throw's factor at the lifts of 20221226T161309 f11688 and 20221228T181957
            // f10334 goes 0.93 and 0.94 to 1, where the game then landed the release at 10.0000 (f11750, f10383); every
            // answer row of the 157 games re-asked in order (.cache/debug/build4-K-arms.txt) moves four right answers from
            // move timing to exact damage, the same player each, a Donkey Kong's hit at the factor the push had left too
            // fresh -- 20221227T202939 f8866, 12.18 = 14 x 0.87 where the table gave 0.89, and f9798, 12.46 = 14 x 0.89
            // (0.91); 20220602T184451 f1002, 12.09 = 13 x 0.93 (0.94); 20220602T192603 f10528, 1.96 = 2 x 0.98 (0.99) --
            // and nothing else; and scripts/probe-stale-misses.mjs over the Donkey Kong games of both collections (a copy
            // walking those alone, .cache/debug/build4-K-stale-misses.mjs) gives what it gave before, 2,377 of 2,389 hits
            // and 476 of 480 at the table's factor, every one it lists the same (it scores record-labelled hits only, so
            // the 31 recorded and 5 second-set games; in the older games, where 13 of the 16 pushes and all four moved
            // answers are, the in-order re-ask above is the measure). Measured with the other fifteen of build 4 over
            // every scored set (arm b4, 1 Nov 2026: .cache/full-b4, .cache/full-new-b4 and .cache/precision-*-b4.txt
            // against b3d and b3h, every changed answer re-asked under each switch alone, .cache/debug/attr-b4/join.txt,
            // and this switch alone over the 217, .cache/debug/b4/alone-three.txt): the same four right answers moved,
            // move timing to exact damage, the same player each, and no other of the 217 moved; nothing turned wrong or
            // open; made the default.
            if (process.env.SDS_NO_CARGO_BREAKOUT_PUSH !== "1" && inRange(before.actionStateId, CARGO_SHOULDERED) && cargoBreakoutCarrier(frame, attacker)) {
              note("a shouldered fighter's breakout, no push");
              continue;
            }
            // A phantom's half, landing on a fighter already frozen: ftColl_8007BE3C pushes it as it
            // lands, by the attacker it stored when the phantom connected -- which was when the
            // freeze it lands in began.
            // Not for a captured fighter let go by a hit on her holder (captured-cut, above): her countdown is an earlier
            // freeze's, and the damage is the release, read below. *(Where that countdown is a tip's, a half due on the
            // frame lands beside the release; captured-cut's qualification, above.)*
            if (stalePhantom() && (before.hitlagRemaining ?? 0) > 0 && !capturedCut) {
              let start = j - 1;
              for (; start > game.first; start--) {
                const cur = frames[start]?.[group]?.[v]?.post;
                const pre = frames[start - 1]?.[group]?.[v]?.post;
                if (!cur || !pre) break;
                if ((cur.hitlagRemaining ?? 0) > 0 && !((pre.hitlagRemaining ?? 0) > 0 && cur.hitlagRemaining < pre.hitlagRemaining)) break;
              }
              // A tipper with no post on either frame, read unhurt, as shooterHit reads one above (the KO move's review, 8 Nov
              // 2026, which found this line threw on the shape that guard lets through; no replay was seen to reach it).
              // The climber who tipped: Nana where the victim's x221F_b5 is set on the landing frame and she has a post
              // (phantom-nana-tipper, above); Popo, and every other tipper, otherwise.
              const tipGroup =
                phantomNanaTipper() &&
                (!!frames[start]?.followers?.[attacker]?.post || !!frame.followers?.[attacker]?.post) &&
                isLastAttackerSubFighter(post?.stateFlags) === true
                  ? "followers"
                  : "players";
              const tipperThen = frames[start]?.[tipGroup]?.[attacker]?.post;
              const tipperBefore = frames[start - 1]?.[tipGroup]?.[attacker]?.post;
              const hitThen = !!tipperThen && !!tipperBefore && hitDamage(tipperThen, tipperBefore) > 0;
              const then = game.sims.get(`${tipGroup}${attacker}`)?.byFrame.get(hitThen ? start - 1 : start);
              const byNana = tipGroup === "followers" ? " (Nana's, by the victim's x221F_b5)" : "";
              // The tipper's move as the half lands, and nothing where that is 1 (phantom-push-live-move;
              // SDS_NO_PHANTOM_PUSH_LIVE_MOVE=1 turns it off; the default since arm b7, 2 Nov 2026: alone it moved 242 right
              // answers to another method, the same player each, and nothing else, .cache/debug/attr-b7/join.txt). ftColl_8007BE3C, run from the victim's Fighter_procCollResolve as
              // dmg.x189C counts out, keeps no move: it hands what it stored at the tip (dmg.x1894) to ftColl_8007891C for a
              // fighter, whose plStale_UpdateStaleMovesFromFighter reads that fighter's x2068 and x206C as they stand then
              // and pushes nothing for move id 1, or to ftColl_80078998 for an item (ft/ftcoll.c and pl/plstale.c at
              // doldecomp 598987c, read 2 Nov 2026); and the f10936 census found the tipper's lastAttackLanded, which
              // ftColl_80076444 turns beside that push, taking the move live at the landing on 10 of the 10 landings
              // where it moved there and the move had changed since the tip (.cache/debug/f10936-result/census.json).
              // Read at the landing frame, but at the frame before for a tipper hurt or knocked into a damage state on it.
              // The post is written after every fighter's Fighter_procCollResolve, and the record says the push read the
              // move from before the damage state: over every phantom booking of both collections, 5,659 games, whose
              // tipper was hurt or knocked into a damage state on the landing frame with a move other than 1 on the frame
              // before, their lastAttackLanded turned to that move on 192, to 1 on 2 -- two Sheiks' pummel releases,
              // 20221223T142815 f8014 and 20260713T141413 f1309 -- and stood on 225, which says nothing (the review of the
              // build, .cache/debug/stale2-review: halves-hurt.mjs, countdown-hurt.mjs and their .txt, over its scan-all.json).
              // *Read since (10 Nov 2026, the one-offs' review): both Sheiks stood in CatchAttack at its last counter, 23,
              // as they were hit into a damage state -- T6's shape, a pummel ended into CatchWait inside the frame, its
              // release under move 1 -- and a captured fighter whose holder is hurt into a damage state, her countdown an
              // earlier freeze's, is captured-cut's release, not a phantom's half: the branch passes such frames over since,
              // and the captured-release branch books these two, T6 pushing nothing, as the field's turn to 1 says. It
              // passes over 141 of this census's 419 frames -- 28 of the 192 turns, both turns to 1 and 111 of the 225
              // that stood *(139 and 26 since its holder test, heldSomebody above: walks 2144 f2895 and 4526 f1850 back to
              // the phantom branch; the check of 1425a45)* -- and all 22 pummel releases behind the port count below; the release branch reads the
              // holder at the frame before too. The figures stand as measured on 2 Nov (the check of the one-offs'
              // fixes, .cache/debug/review-d/v/overlap.mjs).* *(The release and not a half where her countdown is an
              // ordinary hit's freeze, as on all 22 (inferred: 5 probed in .cache/debug/oneoffs-review/decomp/
              // pummel-coincide.txt; all 22 a slot-1-only release damage on the frame their freeze ran out,
              // .cache/debug/review-c/ccr/all.txt); where a tip's, a half due on the frame lands beside it --
              // captured-cut's qualification, above; the merge's review of 1dbb2b3.)*
              // The procs of one priority run in the order of the object list (HSD_GObj_RunProcs, sysdolphin/baselib/gobj.c;
              // HSD_GObjProc_QueueProc, gobjproc.c, at 598987c, read 2 Nov 2026); ~~which fighter comes first in it is
              // not read, and the port does not say~~ *(read since, 14 Nov 2026: the slots in port order, a slot's Popo
              // before its Nana -- OUTSTANDING.md 7a, "A knocked tipper's half read by slot order — built"; the merge
              // session's review of V2-1)*: on the pummel releases among those, the victim's freeze run out on the
              // landing frame, 11 turns to the pummel had the tipper's port first and 11 the victim's (halves-hurt.txt)
              // *-- read since as captured-cut's releases, not halves (above)*.
              // And where an item of the tipper's, not a weapon or a prop, lay within VANISHED_PROJECTILE_RADIUS of the
              // victim on the freeze's first frame or the frame before it -- the widest reach this file grants a
              // projectile, so that the test errs toward the shipped reading -- the shipped reading stands: an item's tip
              // pushes the item's own attack id and instance (ftColl_80078998), which it took from its owner as it
              // spawned (it_8027B0C4 through it_8027B070, it/it_279C.c) *(read since, 14 Nov 2026: as it stands at the
              // landing -- re-stamped by every release from the hand, it_80273F34; reset by it_8027B1F4; renewed by
              // it_8027B330; and pushed only while the item stands -- OUTSTANDING.md 7a, "An item's half in the melee
              // branch pushes the item's own -- built")*, not its owner's move at the landing. The review's scan
              // (stale2-review/scan-sum.txt) found three bookings where the victim's freeze had run out, the move at the
              // landing 1 and an item of the tipper's within 40 of the victim at the freeze's start -- 20220823T214710
              // f750, a Falco landing out of his Blaster with his laser 30.9 off, 20230116T014813 f5296 and 20220728T221108
              // f8866. The item's own move and instance would be the decomp's reading for those; not built
              // *(built since, 21 Nov 2026, phantom-item-half, above: f750, main walk 5256, pushes its laser's own,
              // the same pair as this reading; f5296, main walk 1551, is booked only, its Illusion gone; f8866 is not
              // asked, the Peach's own window out at the tip)*.
              // *(Read since, 14 Nov 2026, by melee-item-half's census over every four-player game,
              // .cache/debug/item-half/ and its review, wf_ad06aa83-584: of this branch's 2,254 landings, 1,265 halves
              // by the game's own clock; of those with an item of the tipper's near, 36, the record credits the item on
              // 23 and the tipper on 13, and the test melee-item-half asks is clean here -- the 21 with no hit window
              // of the tipper's out every one the item's (this reading pushing nothing on 15, the item's own on 5,
              // another on 1), the 15 with one the tipper's 13 and a Peach's parasol 2. A candidate to build, not
              // built *(built since, 21 Nov 2026: phantom-item-half, above; main walk 664 f3589 is no half by its own
              // clock, the landing frame writing a launch by halfStartOf's test, so `then` stands there, the code
              // review's critic)*;
              // and an item freed before its half lands pushes nothing in the game, unless a GObj made in
              // between took its slot, which this reading, pushing then, does not ask: the gone Illusions at main walks
              // 664 f3589 and 1551 f5296, their later factors fitting no push.)*
              // *(Since 21 Nov 2026, phantom-item-half: 1551 f5296 booked only, nothing pushed; 664 f3589, no
              // half by its own clock, `then` still.)*
              // In scratch, not by the harness (2 Nov
              // 2026). As first built -- the landing frame for every tipper, items too -- it cost
              // (.cache/debug/stale2-build): one right answer of the check's rows moved alone, 20261007T121333 f7101,
              // exact damage to move timing (check-S3-*.txt), and scripts/probe-stale-misses.mjs over the 1,500
              // recorded games gave 109,840 of 110,450 at the table's factor against 109,846 off, 38 misses mended and 44
              // made (psm/S3-*.txt). Its phantom census, every 16th main-set game and the whole second set, 633 games
              // (phantom-census.mjs, phantom-census-sum.txt), found 63 of 234 bookings where it pushed nothing for the
              // shipped reading's move, 49 of them with the tipper hurt or knocked into a damage state on the landing
              // frame -- f7101's is f7005 of that game, a Falcon's 16 at 0.91 on two fighters already frozen as a Ganondorf
              // hit him, the shipped reading's move right, f7101's 13.28 being 16 at 0.83; and 20261007T121333 f1118, a
              // Ganondorf held by that Falcon and still frozen, let go for 2.00 as a Jigglypuff hit the Falcon a frame into
              // his pummel (217 at counter 0 the frame before), where the shipped reading, at the freeze's start, read his
              // Catch, move id 1, and pushed nothing. As it stands (.cache/debug/stale2-fix, run-check.sh): the check's
              // rows, alone, 4 right answers in 20261007T121333 move from move timing to exact damage (f1382, f2277, f2848,
              // f3509), the same player each, and f7101 stays; with the other two, those 4 and the 50 of theirs; nothing
              // turned wrong or open (check-S3-*.txt, check-S123-*.txt) -- file for file the rows of the builder's scratch
              // copy without the item test (check-S3b-*.txt, check-S1+S2+S3b-*.txt). And scripts/probe-stale-misses.mjs over
              // the 1,500 recorded games (the builder's copy listing every miss, run by run-psm.sh, summed by psm-sum.mjs
              // into psm-S3.txt and psm-S123.txt): alone, 109,887 of 110,450 at the table's factor against 109,846 off,
              // 41 misses mended and none made -- the 41 of that scratch copy, miss for miss, so the item test changes
              // nothing there; with the other two, 109,901, 55 mended -- these 41 and their 14, none in common -- and none
              // made. Over every game of both collections, 5,659, all three on (stale2-fix/scan.mjs, scan-sum.txt): 1,793
              // bookings here -- 1,087 read at the landing frame, 148 of them unlike the shipped reading; 667 at the frame
              // before, 26 unlike it; 39 as shipped beside an item, where the landing frame's move would have differed on
              // three, the review's three above.
              let tipItemBeside = false;
              // Asked for phantom-push-live-move and, since 21 Nov 2026, for phantom-item-half (above), whichever is
              // on.
              if (process.env.SDS_NO_PHANTOM_PUSH_LIVE_MOVE !== "1" || phantomItemHalf()) {
                tipItemBeside = [start - 1, start].some((t) => {
                  const vp = frames[t]?.[group]?.[v]?.post;
                  return (
                    !!vp &&
                    (frames[t]?.items ?? []).some(
                      (it) =>
                        it?.owner === attacker &&
                        !WEAPON_ITEM_TYPES.has(it.typeId) &&
                        !propItemType(it.typeId) &&
                        Math.hypot(it.positionX - vp.positionX, it.positionY - vp.positionY) <= VANISHED_PROJECTILE_RADIUS,
                    )
                  );
                });
              }
              if (process.env.SDS_NO_PHANTOM_PUSH_LIVE_MOVE !== "1") {
                if (!tipItemBeside) {
                  const tipNow = frame[tipGroup]?.[attacker]?.post;
                  const tipWas = prev[tipGroup]?.[attacker]?.post;
                  // A tipper hurt or knocked on the frame, read at the frame before: right only where the victim's slot
                  // comes before his, the half pushed in her procCollResolve ahead of his knock (V2-1, ~~read, built
                  // next~~ *built since, 14 Nov 2026: where his slot comes first and the half is one by its own clock,
                  // he is read at the landing frame, knocked-tipper-half, above*).
                  const tipKnocked =
                    !!tipNow && !!tipWas && (hitDamage(tipNow, tipWas) > 0 || (inRange(tipNow.actionStateId, DAMAGE_STATES) && !inRange(tipWas.actionStateId, DAMAGE_STATES)));
                  const tipFirst = tipKnocked && knockedTipperHalf() && slotRank(tipGroup, attacker) < slotRank(group, v) && halfNow(group, v);
                  const live = game.sims.get(`${tipGroup}${attacker}`)?.byFrame.get(tipKnocked && !tipFirst ? j - 1 : j);
                  if (live && live.moveId !== 1) pushes.push({ player: attacker, moveId: live.moveId, key: live.instance });
                  else if (tipFirst) {
                    // Nothing pushed; booked as the frame before's move for the page, as the melee branch's halfBooked.
                    const was = game.sims.get(`${tipGroup}${attacker}`)?.byFrame.get(j - 1);
                    if (was && was.moveId !== 1) pushes.push({ player: attacker, moveId: was.moveId, key: was.instance, bookOnly: true });
                  }
                  note(
                    live
                      ? `a phantom's half, the tipper's move as it landed${byNana}${tipFirst ? " (the frame's, the tipper hurt or knocked on it and his slot first: knocked-tipper-half)" : tipKnocked ? " (the frame before's, the tipper hurt or knocked into a damage state on the frame)" : ""}: state ${live.state} move ${live.moveId} instance ${live.instance}${live.moveId === 1 ? " (no push)" : ""}; its freeze from f${start}: ${then ? `state ${then.state} move ${then.moveId} instance ${then.instance}` : "no state"}`
                      : "a phantom's half, no state",
                  );
                  continue;
                }
              }
              // phantom-item-half (above): beside an item of the tipper's, a half whose tip was the item's pushes the
              // item's own where it stands, and nothing where it is gone.
              if (tipItemBeside && phantomItemHalf() && tipGroup === "players") {
                const ih = itemHalfOf(attacker, group, v);
                if (ih) {
                  const { tip, best } = ih;
                  const lives = present.has(best.it.spawnId);
                  pushes.push({ player: attacker, moveId: best.spawn.moveId, key: best.spawn.instance, bookAs: best.spawn.bookAs, ...(lives ? {} : { bookOnly: true }) });
                  note(`an item's half (phantom-item-half): type ${best.it.typeId} spawned f${best.spawn.frame} move ${best.spawn.moveId} instance ${best.spawn.instance}, its tip at f${tip}, ${best.d.toFixed(1)} off, ${lives ? "pushed" : "gone, booked only"}; the freeze's start f${start} ${then ? `state ${then.state} move ${then.moveId} instance ${then.instance}` : "no state"} set aside`);
                  continue;
                }
              }
              if (then) pushes.push({ player: attacker, moveId: then.moveId, key: then.instance });
              note(
                then
                  ? `a phantom's half${byNana}, its freeze from f${start}: state ${then.state} move ${then.moveId} instance ${then.instance}${tipItemBeside ? " (an item of the tipper's beside the victim at the freeze's start, read as shipped)" : ""}`
                  : "a phantom's half, no state",
              );
              continue;
            }
            // A fighter held, shouldered, thrown or in a command grab's capture, taking damage its
            // captor's record names without a freeze: a release -- a Kirby's spit (CaptureWaitKirby to
            // ThrownKirbyStar, 10.00), a Falcon's or Ganondorf's up special on the fighter it caught, a
            // holder's transfer -- which pushes as a throw does (ftCo_Thrown.c). The captor's move from
            // the frame before; a grab's, move id 1, never stales.
            // *Read since (9 Nov 2026), not built: a pummel at its last counter on the frame before ends into CatchWait
            // (move id 1) in this frame's Anim, before the hit, and the release goes out under that 1 -- walk 858 f7945,
            // a Sheik's CatchAttack at counter 23 on f7944 (her other full runs in the game go to CatchWait the frame
            // after 23), her field turning 52 to 1, the record's instance on none of her posts -- where this pushes the
            // pummel's 52 (OUTSTANDING.md 7a, "The KO reading's residue in the entries, read", T6). The two Sheiks'
            // pummel releases the phantom branch's note above records turning to 1 may be the same shape; their counters
            // are not read.* *Built since (10 Nov 2026), T6 below, read off the holder's field turning to 1 on the
            // release frame rather than off his counter.* *The two Sheiks read since, the same day: the same shape,
            // CatchAttack at counter 23 on both, booked here since captured-cut passes the phantom branch over (its note).*
            if (stalePushes() && CAPTURED.some((range) => inRange(before.actionStateId, range))) {
              // nana-captured-release (above): the climber who held her.
              const holdGroup = nanaCapturedRelease() && !heldSomebody(prev.players[attacker]?.post) && heldSomebody(prev.followers?.[attacker]?.post) ? "followers" : "players";
              const then = game.sims.get(`${holdGroup}${attacker}`)?.byFrame.get(j - 1);
              // T6, a pummel's last frame (pummelEndRelease; SDS_NO_PUMMEL_END_RELEASE=1 turns it off): where the holder,
              // in a hold on the frame before, wrote move id 1 to his field on this frame -- the attack id the game wrote
              // for the release, CatchWait's -- the release pushes nothing (plStale skips attack id 1), whatever state he
              // stood in the frame before. It moves no answer, no factor and no entry, and is kept as what the game does:
              // the push it takes away was the pummel's own 52 under the pummel's own instance, which its landing had
              // pushed already, so the queue dropped it as a repeat (walk 858 f7945 and walk 1747 f7474 hold the same
              // queue either way); what it changes is the booking, 52 to nothing, which the landing reader's turn to move
              // 1 reads ahead of (7a, "The stale table's misreadings the entries met, built: T1-T6"). *Since 10 Nov 2026
              // it moves four unscored entries: captured-cut routes the two Sheik pummel releases (walk 646 f8014, walk
              // 2407 f1309) here, where the reader cannot read ahead of the booking -- its turn to move 1 refused, the
              // victim's damage reading as a phantom's half, and its phantom tip refused, the tipper having held her -- so
              // with SDS_NO_PUMMEL_END_RELEASE=1 alone their punish and combo entries read 52 where they read 1. Still no
              // answer, factor or scored entry (the merge's review of 1dbb2b3, .cache/debug/oneoffs-review/docs/
              // t6-sheiks.txt).*
              const holdNow = frame[holdGroup]?.[attacker]?.post;
              const holdWas = prev[holdGroup]?.[attacker]?.post;
              const releasedAsOne =
                pummelEndRelease() &&
                inRange(holdWas?.actionStateId ?? -1, CATCH_HOLD) &&
                holdNow?.lastAttackLanded === 1 &&
                holdWas?.lastAttackLanded != null &&
                holdWas.lastAttackLanded !== 1;
              const fieldMove =
                releaseFieldMove() &&
                !releasedAsOne &&
                inRange(holdWas?.actionStateId ?? -1, CATCH_HOLD) &&
                holdNow?.lastAttackLanded > 1 &&
                holdNow.lastAttackLanded !== holdWas?.lastAttackLanded &&
                holdNow.lastAttackLanded !== then?.moveId
                  ? holdNow.lastAttackLanded
                  : null;
              if (fieldMove != null) {
                const key = ++game.counter;
                game.keyGroup.set(key, holdGroup);
                pushes.push({ player: attacker, moveId: fieldMove, key });
                note(`a captured fighter's release, under the move his field turned to (release-field-move): move ${fieldMove} instance ${key}; the frame before's state ${then?.state} move ${then?.moveId}`);
                continue;
              }
              if (then && !releasedAsOne) pushes.push({ player: attacker, moveId: then.moveId, key: then.instance });
              note(then ? `a captured fighter's release${holdGroup === "followers" ? " (her holder Nana, nana-captured-release)" : ""}, captor state ${then.state} move ${then.moveId} instance ${then.instance}${releasedAsOne ? " (released as move 1: nothing pushed)" : ""}` : "a captured fighter's release, no state");
              continue;
            }
            note("no freeze on either side, no projectile");
            continue;
          }
          const attackerNow = frame.players[attacker]?.post;
          const attackerBefore = prev.players[attacker]?.post;
          // The attacker's attack: on this frame, unless a hit on them this
          // frame already put them in a damage state.
          // A damage state entered on the frame counts as much as damage taken: a Jigglypuff's Pound
          // landed for 13.00 as something launched her for none, and read off her damage state, it never
          // pushed (20260629T230026 f2874).
          // An attacker put to sleep as his own hit lands (stale-sung-attacker, above; V1's sibling, main walk 2351
          // f3529, a Fox's down tilt landing as a Jigglypuff's Sing put him in DamageSong, his field turning 11 to 9):
          // his x2068 is the swing's at the collisions, the state changing in his procCollResolve after them
          // (doldecomp/melee 2f8eab8, read in code), so he is read as a knocked attacker is, at the frame before's
          // state. DamageSong (297) is no damage state (75-91); entered from outside the sleep states (297-299).
          const sungNow = staleSungAttacker() && !!attackerNow && !!attackerBefore && attackerNow.actionStateId === DAMAGE_SONG && !inRange(attackerBefore.actionStateId, [297, 299]);
          const knockedNow = stalePushes() && !!attackerNow && !!attackerBefore && ((inRange(attackerNow.actionStateId, DAMAGE_STATES) && !inRange(attackerBefore.actionStateId, DAMAGE_STATES)) || sungNow);
          const hitNow = !!attackerNow && !!attackerBefore && (hitDamage(attackerNow, attackerBefore) > 0 || knockedNow);
          // T4, the rebound's swing (reboundSwingPush; SDS_NO_REBOUND_SWING_PUSH=1 turns it off): an attacker entering
          // ReboundStop or Rebound on this frame clanked as his hit landed; the landing is the swing's, his state on the
          // frame before, not the rebound's move id 1, which pushes nothing -- inferred from his field and the record
          // naming the swing (killMoveOf's 45 KOs; the entries' six), the push itself not observed. The game's damage
          // bears it out: alone it moved 1,346 answers, all onto exact damage, and gave the table's factor the damage on
          // 80 native-record hits more, losing none (7a, "The stale table's misreadings the entries met, built: T1-T6").
          const reboundNow =
            reboundSwingPush() && !!attackerNow && !!attackerBefore && REBOUND_STATES.includes(attackerNow.actionStateId) && !REBOUND_STATES.includes(attackerBefore.actionStateId);
          // stale-hurt-in-place: a hurt attacker is read at the frame before because a hit's reaction moves him into
          // its damage state in his own Fighter_procCollResolve (priority 14, its kb_applied branch), after the attack
          // collisions (13) that push his landing off his x2068 and x206C; and every way his state can change earlier
          // in the frame -- input (procInput, 3) among them -- runs before those collisions (Fighter_Create's
          // priorities, ft/fighter.c; doldecomp 2f8eab8, read for the singles' V2 and its review). So where his
          // reaction moves him to no damage state, the state he stood in at the collisions is the frame's own, and a
          // state he entered on the frame landed under its own move and instance. What the code relies on is the
          // outcome, not a branch: a state change after the push goes to a damage state or a move-1 state (Wait, Fall,
          // Rebound; a Kirby losing his copy on a hit, ftKb_SpecialN_800F5C34, too), which inPlace refuses; or to a
          // state of another move, so the field no longer equals the frame's move and the frame is refused; or within
          // the same move -- his own deal_dmg_cb, among them a Rollout's SpecialNHit and Kirby's copy of it, a Green
          // Missile's SpecialAirSEnd, a Skull Bash's, a Link's down aerial re-entered as it bounces -- which the guard
          // that the frame's move differ from the frame before's leaves to the frame before (the read's skeptic,
          // wf_636c9b0e-c63; the build's review, wf_c257fa1e-d50, by code search). And an item of his of the move turns
          // his field too (ftColl_8007646C, the item's own move id): where one of that move is listed, made by him, on
          // the frame or the frame before, the frame before is read as it was -- main walk 294 f9156, a Falco's laser
          // turning his field 15 to 18 as he was hurt into Landing, move 1, refused anyway, is the near miss (the
          // review). Not knocked, sung or rebounding, which those tests refuse anyway, and not releasing a throw, whose
          // push runs in his Anim (priority 1) before input. Main walk 2009 f7887: a Falco's Shine had tipped a
          // crouching Fox at f7883, and as the half landed on him, 3.96 with no launch, his freeze ran out and he
          // shined -- 360, a new instance the record names on the Falco, his field turning 18 to 21; read at SquatWait,
          // move 1, nothing was pushed, and his Shine at f9670 read 1.00 where the game's was 0.98, his laser at f9394
          // 0.93 where it was 0.95. *(But a phantom's half is pushed later, in the victim's own procCollResolve, with
          // her tipper's x2068 as it stands then (ftColl_8007BE3C, ft/fighter.c): where the tipper was knocked on the
          // frame and his slot comes before hers, his own resolve has already made it the damage state's 1 and nothing
          // is pushed; where after, the frame before's move is the one -- the procs run in slot order, a slot's Popo
          // before its Nana, no gobj made again at a respawn (HSD_GObjProc_QueueProc, GObj_Create, Player_80031AD0,
          // fn_8016E2BC; doldecomp 2f8eab8). Read so by the merge session's review of the singles (V2-1) and its
          // reading, which found over every doubles game 4 halves that tell, slot order predicting all 4 -- this frame
          // and older 3089 f7118 the frame before's move, second-set walk 72 f8362 and older 4623 f4589 nothing, where
          // the table pushes the frame before's, no later hit checking either
          // (.cache/debug/pairs-followup/kind2/v2-1/). ~~Built next, its own commit after the making-time build, at the
          // merge session's word.~~ *Built since, 14 Nov 2026: knocked-tipper-half, above, read here by halfFirst,
          // below, and in the phantom branch's tipFirst.*)*
          const inPlace = (now, was, sim, byNana) => {
            if (!hurtInPlace() || !now || !was || !sim || inRange(now.actionStateId, DAMAGE_STATES)) return false;
            const here = sim.get(j);
            if (!here || here.moveId === 1 || now.lastAttackLanded === was.lastAttackLanded || now.lastAttackLanded !== here.moveId || here.moveId === sim.get(j - 1)?.moveId) return false;
            return ![...(prev.items ?? []), ...(frame.items ?? [])].some((item) => {
              const spawn = item?.owner === attacker ? game.spawns.get(item.spawnId) : null;
              return !!spawn && spawn.moveId === here.moveId && !!spawn.nana === byNana;
            });
          };
          const hereNow = hitNow && !knockedNow && !throwRelease && !reboundNow && inPlace(attackerNow, attackerBefore, game.sims.get(`players${attacker}`)?.byFrame, false);
          // knocked-tipper-half (above): the victim's damage a phantom's half of his by its own clock, he hurt or
          // knocked on the frame, his slot before hers -- his own procCollResolve has run, so the half reads the
          // state it left him in, the frame's. Not for a climber's attacker, whose half may be Nana's (the phantom
          // branch reads her by the victim's x221F_b5; not read here).
          const halfFirst =
            knockedTipperHalf() && hitNow && !throwRelease && !reboundNow && !frame.followers?.[attacker]?.post && slotRank("players", attacker) < slotRank(group, v) && halfNow(group, v);
          let at = holderShared ? null : game.sims.get(`players${attacker}`)?.byFrame.get((throwRelease || hitNow || reboundNow) && !hereNow && !halfFirst ? j - 1 : j);
          // A Nana's release (T1, above) is hers, off her own state on the frame before.
          if (nanaThrew) at = game.sims.get(`followers${attacker}`)?.byFrame.get(j - 1) ?? at;
          // Or Nana's: her own hit, she frozen afresh and unhurt and Popo not, on this frame; or, Popo in no attack, the
          // move she is in (climberInstances, above).
          // Her freeze is her own hit's only outside a shield's, a hit's and a rebound's, as resolveAttacker's
          // ownFreezePossible reads it; her frame is the one before where she was hit herself, as Popo's is; and an entry
          // of hers in no attack never takes his push away (the review of 29 Oct 2026).
          const nana = climberInstances() && !throwRelease ? game.sims.get(`followers${attacker}`)?.byFrame : null;
          const nanaNow = frame.followers?.[attacker]?.post;
          const nanaBefore = prev.followers?.[attacker]?.post;
          const nanaOwnFreeze = !!nanaNow && !inRange(nanaNow.actionStateId, GUARD) && !inRange(nanaNow.actionStateId, DAMAGE_STATES) && !REBOUND_STATES.includes(nanaNow.actionStateId);
          const nanaHit =
            !!nanaNow && !!nanaBefore && (hitDamage(nanaNow, nanaBefore) > 0 || (stalePushes() && inRange(nanaNow.actionStateId, DAMAGE_STATES) && !inRange(nanaBefore.actionStateId, DAMAGE_STATES)));
          // Hers as his: a Nana hurt with no reaction, read at the state she entered on the frame where her field
          // turned to it.
          const nanaHere = nanaHit && inPlace(nanaNow, nanaBefore, nana, true);
          // popo-no-landing (popoLandedNothing; SDS_NO_POPO_NO_LANDING=1 turns it off; the residue's one-offs, 10 Nov
          // 2026): Popo in an attack that shows no landing --
          // not frozen afresh nor hurt, his field and count standing, and either not frozen at all or, his freeze a
          // countdown that a landing of his own coinciding with it would hide, farther than SECOND_HIT_RADIUS from the
          // victim -- with Nana within it: a melee landing of his would have frozen him, and one of his items would have
          // turned his field or count, so the hit is read as hers, her move on this frame or, where she was hurt on it,
          // the frame before. An inference: a landing of his that writes neither -- an unlisted item of his while his
          // last victim is another fighter -- is T1's blind spot, above, and would be read as hers too. 20221206T160416
          // (walk 166) f7489: Nana's unlisted Blizzard puff took the Jigglypuff, her combo count rising 5 to 6, as Popo's
          // down smash stood unfrozen, the record naming her
          // Blizzard; 20220327T003411 (walk 3066) f2007: her nair traded with the Fox's, the record naming hers, as Popo's
          // forward aerial counted down a freeze 68 units off. The table booked his move each time. Not in a throw (219-222),
          // whose thrown body or back throw's swing lands without freezing him or~~, on a repeat,~~ turning his field
          // *(repeat or not: ftColl_80076ED8 freezes the thrown fighter whose hitbox landed and pushes and writes under
          // his own attack id, 1, so nothing; only the damage log, the record and lastHitBy, goes to the thrower;
          // doldecomp/melee master 2f8eab8, the merge's review of 1dbb2b3)*: first
          // built without that, eight of its twenty changed pushes over the 115 Ice Climbers games went from the record's
          // move to Nana's, every one such a landing of a throw of Popo's, none its own hitbox (20221206T153531 f7931,
          // the body his forward throw let go on its release frame, 28, its field turning 14 to 1, on a bystander for 6;
          // 20210223T020647 f2691, a thrown body; .cache/debug/residue12/check-ic.txt, read frame by frame by the merge's
          // review of the one-offs, .cache/debug/review-c/popo8.txt). A throw's own hitbox does freeze its thrower: Nana's
          // froze her 4 or 5 on the nine frames throw-not-let-go's note, above, reads. As built it changed ten, five from
          // another move to the record's and five the same either way (check-ic2.txt); alone it moved 2 answers, both onto
          // exact damage, and set the two frames' four entries right. *The first build's twenty were five the record's
          // either way, eight away from it and seven onto it (check-ic.txt); the narrowing gave up two of the seven, both
          // Nana's hit as Popo stood in a throw -- walk 2941 f7042, his forward throw (the record names her down throw, 56),
          // and walk 3083 f3421, his down throw (the record names her ~~forward smash~~ down smash, 12, state 64; corrected
          // at the check of 1425a45) -- which the table again books as
          // his throw, 53 and 56. The throw test cannot tell them from the eight (f7032 and f7042 show the same two throws,
          // the record naming Popo's on one and Nana's on the other): eight kept right against two left wrong (the merge's
          // review of 1dbb2b3).* *(Graded against the record's move, which at a thrown fighter's own hitbox is not the
          // game's push: what is kept right there is the booking; since 10 Nov 2026 thrown-body-no-push keeps the
          // booking and drops the push on six of the eight -- walks 446 f1921, 1294 f2267, 2956 f2691, 2961 f8920, 2966
          // f5322, 3075 f2319 -- and does not reach 158 f7931 or 2941 f7032, the flyer below DamageFly; the merge's
          // review of 457f26e, its #5, OUTSTANDING.md 7a.)*
          const popoNoLanding =
            popoLandedNothing() &&
            !!nana &&
            !attackerFroze &&
            !hitNow &&
            !!attackerNow &&
            !!attackerBefore &&
            !inRange(attackerBefore.actionStateId, THROWING) &&
            !inRange(attackerNow.actionStateId, THROWING) &&
            attackerNow.lastAttackLanded === attackerBefore.lastAttackLanded &&
            attackerNow.currentComboCount === attackerBefore.currentComboCount &&
            (!((attackerNow.hitlagRemaining ?? 0) > 0) || Math.hypot(attackerBefore.positionX - before.positionX, attackerBefore.positionY - before.positionY) > SECOND_HIT_RADIUS) &&
            !!nanaBefore &&
            Math.hypot(nanaBefore.positionX - before.positionX, nanaBefore.positionY - before.positionY) <= SECOND_HIT_RADIUS;
          if (nana && !attackerFroze && nanaOwnFreeze && frozeFresh(attacker, "followers") && !nanaHolderShared) {
            const hers = nana.get(j);
            if (hers && hers.moveId !== 1) at = hers;
          } else if (nana && (!at || at.moveId === 1) && !nanaHolderShared) {
            // (Popo read in place, hereNow, stands aside from this, where his frame before's move 1 would have let
            // hers in.)
            const hers = nana.get(nanaHit && !nanaHere ? j - 1 : j);
            if (hers && hers.moveId !== 1) at = hers;
          } else if (popoNoLanding && !nanaHolderShared) {
            const hers = nana.get(nanaHit && !nanaHere ? j - 1 : j);
            if (hers && hers.moveId !== 1) at = hers;
          }
          // A players slot's throw release is pushed in his Anim, ahead of the scripts after his (climber-made). Not
          // read: with both climbers in throws, the release of the fighter Nana throws is keyed to Popo's throw here
          // (throwRelease asks no pairing) and tagged so, where the game lets that fighter go in Nana's own Anim,
          // after her script -- only the fold of a Nana window made on that frame could read it, never met (the
          // build's review).
          // knocked-tipper-half: where the frame's state the half reads is a damage state's 1, nothing is pushed,
          // and the landing is booked as the frame before's move for the page, apart from the queue (bookOnly, as a
          // thrown body's landing is): the booking follows the record's credit, the push the game's queue (the merge
          // session's ruling). The record's credit is the tip's move, and the frame before's is the tip's own state
          // run on all three such halves -- 13, 13 and 2 -- where the first build, booking the push, turned the
          // three bookings right to wrong (.cache/debug/v2-1-build/tr-cases-v1/, its GRADE lines); where the two
          // differ, not met.
          // melee-item-half (above): a half whose tip was an item of the tipper's, pushed under the item's own.
          if (meleeItemHalf()) {
            const ih = itemHalfOf(attacker, group, v);
            if (ih) {
              const { tip, best } = ih;
              // The item's pair pushed only while it lives: one gone from the landing frame's listing is booked with
              // nothing pushed (bookOnly), the booking following the record's credit and the push the game's queue.
              const lives = present.has(best.it.spawnId);
              pushes.push({ player: attacker, moveId: best.spawn.moveId, key: best.spawn.instance, bookAs: best.spawn.bookAs, ...(lives ? {} : { bookOnly: true }) });
              note(`an item's half (melee-item-half): type ${best.it.typeId} spawned f${best.spawn.frame} move ${best.spawn.moveId} instance ${best.spawn.instance}, its tip at f${tip}, ${best.d.toFixed(1)} off, ${lives ? "pushed" : "gone, booked only"}; the melee reading ${at ? `state ${at.state} move ${at.moveId}` : "none"} set aside`);
              continue;
            }
          }
          const halfBooked = halfFirst && at?.moveId === 1 ? game.sims.get(`players${attacker}`)?.byFrame.get(j - 1) : null;
          if (halfBooked && halfBooked.moveId !== 1) pushes.push({ player: attacker, moveId: halfBooked.moveId, key: halfBooked.instance, bookOnly: true });
          else if (at) pushes.push({ player: attacker, moveId: at.moveId, key: at.instance, anim: throwRelease && !cargoRelease && !nanaThrew });
          // Beside his melee hit: an item of his the pick reads (secondOwnLanding, above).
          if (ownSecondLanding() && at && at.moveId !== 1 && attackerFroze && !hitNow && !reboundNow && !holderShared && !throwRelease && !frame.followers?.[attacker]?.post && secondGate()) {
            const second = projectileOf(attacker, PROJECTILE_RADIUS, inPull);
            const made = second ? secondPushOf(second) : null;
            const call = made && made.key !== at.instance && !sameKeyLanded(at.instance, [second.spawnId]) ? secondCalls(at.moveId, made.moveId) : false;
            if (call) {
              bookSecond(second);
              pushes.push(made);
              secondNote("beside his melee hit", { moveId: at.moveId, key: at.instance }, second, made, call);
            }
          }
          note(at ? `melee state ${at.state} move ${at.moveId} instance ${at.instance}${attackerFroze ? "" : " (attacker not frozen)"}${hitNow ? " (attacker hit too)" : ""}${hereNow || nanaHere ? " (read in place, at the frame's state)" : ""}${halfFirst ? " (a half, his slot first: at the frame's state, knocked-tipper-half)" : ""}` : "melee, no state");
        }
      }
      book();
      // A fighter v hurt on the frame whom the record credits to somebody other than `a`: her post on the frame before,
      // or null. And those of them a second hit of a's could have landed on, as twoHitBeside reads its victims at the
      // shot site: frozen afresh as by two hits, her own record unwritten (read by shotGoneBeside's `anyMove` and by
      // listedVanishBeside, below).
      const hurtByOther = (a, v) => {
        const now = frame.players[v]?.post;
        const was = prev.players[v]?.post;
        return v !== a && !!now && !!was && hitDamage(now, was) > 0 && now.lastHitBy !== a ? was : null;
      };
      const twoHitHurt = (a) =>
        game.playerIndices
          .map((v) => {
            const was = hurtByOther(a, v);
            const now = frame.players[v]?.post;
            if (!was) return null;
            const fresh = (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining);
            const landedToo = now.lastAttackLanded !== was.lastAttackLanded || now.currentComboCount !== was.currentComboCount;
            return fresh && !landedToo && frozenAsTwo(hitDamage(now, was), now.hitlagRemaining, !!now.crouchedAtHit) ? was : null;
          })
          .filter(Boolean);
      // A shot of `a`'s of this move, gone on the frame beside a fighter hurt whom the record credits to somebody else: the
      // first such in the frame before's items, with its spawn record, or null (read by the shot rule below, and by
      // hurtLanded). Asked by the shot rule alone: `anyMove`, the one gone shot of any move of his that could have been
      // the second hit on a victim frozen as by two hits (unwritten-shot); and `bounced`, where none is gone, a needle
      // of his that bounced off its landing (bounced-needle-shot) -- both read at the shot rule.
      const shotGoneBeside = (a, moveId, { anyMove = false, bounced = false } = {}) => {
        const hurtBy = (v) => hurtByOther(a, v);
        if (anyMove) {
          // As twoHitBeside reads its victims at the shot site: hurt, credited to somebody else, frozen afresh as by
          // two hits, her own record unwritten; and his shots as its goneLive reads them -- not leaving on its timer,
          // a needle flying -- made by him (a Nana's shot writes her own call, ftColl_8007646C's itGetOwner), of a
          // move above 1. Only where one (move, instance) pair is left: the review of the build (workflow
          // wf_669c6699-0ee) found the first gone item beside anybody hurt need not be the one the freeze saw.
          const twoHit = twoHitHurt(a);
          const found = new Map();
          for (const item of prev.items ?? []) {
            if (item?.owner !== a || present.has(item.spawnId) || WEAPON_ITEM_TYPES.has(item.typeId) || propItemType(item.typeId)) continue;
            if ((item.expirationTimer != null && item.expirationTimer <= LASER_EXPIRY_THRESHOLD) || (item.typeId === SHEIK_NEEDLE_ITEM && item.state !== NEEDLE_FLYING_STATE)) continue;
            const spawn = game.spawns.get(item.spawnId);
            if (!spawn || spawn.thrown || spawn.nana || !(spawn.moveId > 1)) continue;
            if (twoHit.some((was) => Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) <= VANISHED_PROJECTILE_RADIUS)) found.set(`${spawn.moveId}/${spawn.instance}`, { item, spawn });
          }
          return found.size === 1 ? [...found.values()][0] : null;
        }
        for (const item of prev.items ?? []) {
          if (item?.owner !== a || present.has(item.spawnId) || WEAPON_ITEM_TYPES.has(item.typeId) || propItemType(item.typeId)) continue;
          // gone-vanish-skip (SDS_NO_GONE_VANISH_SKIP=1 turns it off): a Sheik's Vanish is not destroyed by its landing
          // (itSeakVanish_Logic42_DmgDealt returns false, it/kinds/itseakvanish.c, doldecomp 2f8eab8), so one gone on
          // the frame left on its timer and landed nothing on it; passed over, so that it cannot stand for a newer
          // Vanish's landing, which listedVanishBeside reads -- 31 gone frames over the native records with a newer
          // Vanish of hers aged under 13 (main walk 1829 f7505 one), and the same loop reaching the second-hit rule's
          // shot at 2692 f5102 and 1838 f4651, where only callShows stopped it (the merge session's review of the
          // singles, S4-1).
          if (goneVanishSkip() && item.typeId === VANISH_ITEM) continue;
          const spawn = game.spawns.get(item.spawnId);
          if (!spawn || spawn.thrown || spawn.moveId !== moveId) continue;
          const beside = game.playerIndices.some((v) => {
            const was = hurtBy(v);
            return !!was && Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) <= VANISHED_PROJECTILE_RADIUS;
          });
          if (beside) return { item, spawn };
        }
        if (!bounced) return null;
        for (const item of prev.items ?? []) {
          if (item?.owner !== a || item.typeId !== SHEIK_NEEDLE_ITEM || item.state !== NEEDLE_FLYING_STATE) continue;
          const after = nowItems.get(item.spawnId);
          if (after?.state !== NEEDLE_BOUNCED_STATE) continue;
          const spawn = game.spawns.get(item.spawnId);
          if (!spawn || spawn.thrown || spawn.moveId !== moveId) continue;
          if (game.playerIndices.some((v) => itemBoxReached(item, after, hurtBy(v)))) return { item, spawn, bounced: true };
        }
        return null;
      };
      // A Sheik's Vanish of `a`'s listed on the frame with its hitbox out, made under `moveId`, within the resolver's
      // VANISH_REACH of a fighter a second hit of hers could have landed on (twoHitHurt): { item, spawn, listed } where
      // one (move, instance) pair is found, else null (listed-second-item, read by the shot rule below). Its age is
      // read off the frame's own copy, VANISH_TIMER_START less its timer -- 0 on the frame it is first listed -- under
      // vanishHitboxFrames(), the window the pick's T3 reads off the frame before's copy plus one.
      const listedVanishBeside = (a, moveId) => {
        const twoHit = twoHitHurt(a);
        if (!twoHit.length) return null;
        const found = new Map();
        for (const item of frame.items ?? []) {
          if (item?.owner !== a || item.typeId !== VANISH_ITEM || item.expirationTimer == null) continue;
          if (VANISH_TIMER_START - item.expirationTimer >= vanishHitboxFrames()) continue;
          const spawn = game.spawns.get(item.spawnId);
          if (!spawn || spawn.thrown || spawn.nana || spawn.moveId !== moveId) continue;
          if (twoHit.some((was) => Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) <= LISTED_VANISH_REACH)) found.set(`${spawn.moveId}/${spawn.instance}`, { item, spawn, listed: true });
        }
        return found.size === 1 ? [...found.values()][0] : null;
      };
      // A boomerang of `a`'s made under `moveId`, listed on both frames and turned home on this one, within
      // VANISHED_PROJECTILE_RADIUS of a fighter hurt on the frame: { item, spawn, turned } where one (move, instance)
      // pair is found, else null (turned-boomerang, above; read by the shot rule below).
      const turnedBoomerangBeside = (a, moveId) => {
        const found = new Map();
        for (const item of prev.items ?? []) {
          if (item?.owner !== a || !BOOMERANG_ITEM_TYPES.has(item.typeId) || !(item.state === 1 || item.state === 2)) continue;
          if (nowItems.get(item.spawnId)?.state !== BOOMERANG_HOME_STATE) continue;
          const spawn = game.spawns.get(item.spawnId);
          if (!spawn || spawn.thrown || spawn.moveId !== moveId) continue;
          const beside = game.playerIndices.some((v) => {
            const now = frame.players[v]?.post;
            const was = prev.players[v]?.post;
            return v !== a && !!now && !!was && hitDamage(now, was) > 0 && Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) <= VANISHED_PROJECTILE_RADIUS;
          });
          if (beside) found.set(`${spawn.moveId}/${spawn.instance}`, { item, spawn, turned: true });
        }
        return found.size === 1 ? [...found.values()][0] : null;
      };
      // The second of two hits on one fighter on one frame: the record names only the hit with the
      // most knockback (ftColl_8007A06C), but both landed in full and both pushed (ftColl_80076ED8).
      // It shows as an attacker frozen fresh by a hit of their own that nobody's record names, beside
      // a fighter frozen fresh with damage the record credits to somebody else -- and nobody beside
      // them frozen in a shield, which freezes an attacker without pushing (ftColl_80076CBC).
      if (staleSecondHit()) {
        // An attacker hurt on this frame whose lastAttackLanded turned to the move they were in on the frame before
        // (uncreditedPush, above): the sim's entry for that frame, or null. Or the shot that landed, where a shot of that
        // move is gone beside a fighter hurt credited to somebody else, as the shot rule below reads one: ftColl_80078998
        // turns its shooter's x208C to the item's attack id beside its push, through ftColl_800763C0 (ft/ftcoll.c and
        // ft/ft_0763.c, doldecomp/melee master 598987c), the same move as the state's, and the push is keyed by the shot's
        // own instance -- the state's latest is the newest shot's for a move that starts one a shot, the Blaster -- so a
        // later landing of that newest shot is not taken for a repeat of this push (the review of 30 Oct 2026). Counted in
        // scratch over the scan's 104 games (.cache/debug/rev3-E-stalecount.mjs, 30 Oct 2026): 51 pushes of an attacker
        // hurt on the frame, none of them a shot's; the scan's answers, and scripts/probe-stale-misses.mjs over its 51
        // recorded games off and on, the same as without the shot, file for file (rev3-E-scan-stale.txt, rev3-E-stalemiss/).
        const hurtLanded = (a) => {
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          if (!now || !was || !(hitDamage(now, was) > 0)) return null;
          const at = game.sims.get(`players${a}`)?.byFrame.get(j - 1);
          if (!at || !callShows(now, was, at.moveId, "hurt", () => twoHitBeside(a, "hurt"))) return null;
          const shot = shotGoneBeside(a, at.moveId);
          return shot ? { state: at.state, moveId: shot.spawn.moveId, instance: shot.spawn.instance, shot } : at;
        };
        // For the two experiments below, as hurtLanded reads it: the shot of a's that turned their lastAttackLanded to the
        // move of `at`, where a shot of that move is gone beside a fighter hurt credited to somebody else
        // (shotGoneBeside), its spawn's move and instance; otherwise `at`. An item's landing turns its owner's x208C to the
        // item's attack id, ftColl_80078998 to ftColl_8007646C to ftColl_800763C0 (ft/ftcoll.c and ft/ft_0763.c), and
        // the item took its owner's x2068 and x206C as it was spawned (it_8027B0C4 through it_8027B070, it/it_279C.c)
        // *(and again at every release from the hand, it_80273F34: OUTSTANDING.md 7a, "An item's half in the melee
        // branch pushes the item's own -- built")*, so a turn to the move can be a shot's, keyed by the shot's own
        // instance (doldecomp 598987c, read 2 Nov 2026; the review of the build, .cache/debug/stale2-review, its
        // finding 3). Its count is in each switch's note.
        const shotOrState = (a, at) => {
          if (at.shot) return at;
          const shot = shotGoneBeside(a, at.moveId);
          return shot ? { state: at.state, moveId: shot.spawn.moveId, instance: shot.spawn.instance, shot } : at;
        };
        // An attacker whose state on the frame has move id 1, their lastAttackLanded turned on it to the move they were in
        // on the frame before (second-hit-throw-move;
        // SDS_NO_SECOND_HIT_THROW_MOVE=1 turns it off; the default since arm b7, 2 Nov 2026: alone it moved 95 right answers
        // and one answered broken hit to another method, the same player each, and with second-hit-shield-landed it answers
        // 20230104T213129 f10936, open to P0 by exact damage, .cache/debug/attr-b7/join.txt): the move and
        // instance of the frame before, as hurtLanded reads an attacker hurt on the frame. The rule read the frame's own
        // state, move id 1, and pushed nothing. A fighter's landing pushes in Fighter_procAttackColl, priority 13
        // (ftColl_80076ED8 to ftColl_8007891C: plStale_UpdateStaleMovesFromFighter, then ftColl_80076444 turning x208C to
        // the same x2068), and every fighter's Fighter_procCollResolve, priority 14, runs after every fighter's
        // Fighter_procAttackColl -- the priorities Fighter_Create gives them (ft/fighter.c), and HSD_GObj_RunProcs
        // (sysdolphin/baselib/gobj.c) running every object's proc of one priority before any of the next (with
        // ft/ftcoll.c, ft/ft_0763.c and pl/plstale.c, at doldecomp 598987c, read 2 Nov 2026). x208C turns nowhere but in
        // ftColl_800763C0, beside a fighter's push (ftColl_8007891C, through ftColl_80076444, to the fighter's x2068) or an
        // item's (ftColl_80078998, through ftColl_8007646C, to the item's attack id, its owner's move as it spawned
        // *(or as a release from the hand last re-stamped it, it_80273F34; reset by it_8027B1F4, renewed by it_8027B330
        // -- read since, 14 Nov 2026: OUTSTANDING.md 7a, "An item's half in the melee branch pushes the item's own --
        // built")*: the shot read by shotOrState, above). So a lastAttackLanded turned to the frame before's move says
        // the push read that move, ahead of whatever then put them in a state of move id 1 -- a holder knocked loose
        // (ftCo_800DE2F0, ft/kinds/ftCommon/ftCo_Throw.c, called from ftCo_8008EC90's damage reaction: OUTSTANDING.md
        // 2e, "A holder knocked into a damage state unhurt was not credited"), a clank's rebound. 20230104T213129
        // f10859: a Sheik's forward throw's own 6 landed on the Captain Falcon she held as a Jigglypuff's Rest on him
        // knocked her loose -- her lastAttackLanded 52 to 53, combo count 1, frozen 5, CalcHitlag(6) -- and the table
        // pushed nothing, so at f10932 her neutral aerial read 0.98 where its 9 landed 8.91, 0.99, and the hit its
        // tip's half lands at f10936 stayed open (the f10936 reading's verifier, .cache/debug/f10936-verify,
        // verdict.txt R8 and R9). Over 5,654 games the shape -- a fighter into a damage state unhurt, frozen fresh,
        // their lastAttackLanded turning or mid-throw -- shows on 44 frames (its loose-table.txt): the table pushed 9
        // and nothing on 35, 32 of them with lastAttackLanded turning. A Mario in GuardSetOff 22.8 units off vetoes
        // f10859 as well, so this answers it only with second-hit-shield-landed (below). In scratch, not by the harness
        // (2 Nov 2026, .cache/debug/stale2-build). Over the 44 (loose-table.mjs, loose-S1.txt, loose-S1+S2.txt) it
        // pushes 27 of the 35 alone, and with second-hit-shield-landed 29, f10859 and 20220608T224513 f7157 past a
        // shield; of the 32 with lastAttackLanded turning it leaves 20221211T212540 f5495, a repeat of a (move,
        // instance) the table held, and 20230107T212656 f1116 and 20220615T225336 f3249, a thrower hit afresh inside
        // the freeze on the frame after, which the phantom look-ahead below takes for a phantom's half *(pushed since,
        // 12 Nov 2026: the look-ahead stands aside where the turn shows, lookahead-landed, below; later hits fit the
        // build's factor alone, f1573's 6.51 = 7 x 0.93 and f4364, .cache/debug/s1-lookahead/verify/ older.txt)*. It
        // reads a hitbox landing and clanking on one frame too, the attacker in Rebound (237): 20250420T223734 f7868, a
        // Falco's jab landing (lastAttackLanded 17 to 2) as he rebounds, which mends three of his later hits' misses below
        // (s1-notes.mjs). With second-hit-shield-landed, 20230104T213129's table reads [53,52,52,18,18,6,15,18,13] from
        // f10860, 0.99, and f10936 is answered P0 by exact damage (f10936.mjs, f10936-*.txt), as the verifier's injected
        // push gave, off f10927. Every answer row of the 48 games of those frames and of the f10936 census's five hidden
        // tips (46 of the main set, 2 of the second), resolved in order, blinded as each harness blinds, against arm b6's
        // answers (run-check.sh; 9,144 rows, the gate's, the off-gate's and the second set's, none moving with every
        // switch off): alone, 44 move -- 38 from move timing and 5 from the needle rule to exact damage, the same player
        // each, and 20220608T230715 f1225, a right answer, from exact damage to the item rule (check-S1-*.txt); nothing
        // turned wrong or open. f1225 is a Sheik's needle, 2.94, 3 at 0.98, read at 0.99: this pushes her pummel at f825,
        // which landed (lastAttackLanded 17 to 52), where the rule as shipped had pushed one at f789 that had not -- her
        // pummel at counter 7, short of its hitbox's frame (9, getPummelHitFrame), frozen 4 by the shared freeze a hit on
        // the Falcon she held gives its holder (resolveAttacker's note at KIRBY_YOSHI_CAPTURE, ftCo_8008EC90): the Falcon
        // took 5.00 there, a Marth's forward tilt's 10 halved alone, and 7.55 at f825, that tilt at 0.91 halved and her
        // pummel at 1.00, where the shipped table has her pummel at 0.91, 7.28 (f825.mjs, f825.txt; series-f825.txt).
        // Shipped, the two errors cancel; this mends one, so the other shows -- a defect of the second-hit rule as shipped,
        // a holder's shared freeze read as a landing, not built here. And scripts/probe-stale-misses.mjs over every
        // recorded game, 1,500 (walk 1743-2939 and 5356-5361 of D:/Slippi/doubles, and the second set; a copy listing every
        // miss, probe-stale-misses-all.mjs, run by run-psm.sh, summed by psm-sum.mjs): 109,855 of 110,450 hits at the
        // table's factor, against 109,846 off; nine misses mended, none made (psm/S1-*.txt against psm/off-*.txt).
        // Read through shotOrState since (the review's finding 3; .cache/debug/stale2-fix, 2 Nov 2026): the check's rows
        // the same, file for file, alone and with second-hit-shield-landed (check-S1-*.txt, check-S12-*.txt, against the
        // builder's); the probe with second-hit-shield-landed the same, 109,860, the same 14 misses mended (psm-S12.txt;
        // alone, not re-run). Over every game of both collections, 5,659, all three on (scan.mjs, scan-sum.txt): 106
        // pushes of this switch and the next -- 62 of an attacker put in a state of move id 1 as their hit landed (28 a
        // holder knocked loose into 78, 34 a clank's rebound, 237; the review's scan-sum.txt, by state transition; the
        // trace below labels all of them "knocked loose"), 36 past a shield, 8 both -- none of them a shot's.
        const knockedLanding = (a) => {
          if (process.env.SDS_NO_SECOND_HIT_THROW_MOVE === "1") return null;
          const byFrame = game.sims.get(`players${a}`)?.byFrame;
          const cur = byFrame?.get(j);
          const at = byFrame?.get(j - 1);
          if (!cur || cur.moveId !== 1 || !at || !(at.moveId > 1)) return null;
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          return callShows(now, was, at.moveId, "knocked", () => twoHitBeside(a, "knocked")) ? shotOrState(a, at) : null;
        };
        // A shield beside an attacker whose lastAttackLanded turned on the frame to the move the rule pushes
        // (second-hit-shield-landed;
        // SDS_NO_SECOND_HIT_SHIELD_LANDED=1 turns it off; the default since arm b7, 2 Nov 2026: alone it moved 58 right
        // answers to another method, the same player each, .cache/debug/attr-b7/join.txt): the turn lets the push past the
        // shield veto below, which stands where no turn shows. A hit on a shield pushes nothing and turns nothing --
        // ftColl_80076CBC reaches no push: it records the hit list (ftColl_80076808) and, on its x221C_b2 branch, calls
        // ftCo_80094138, ftCo_800BFFD0 and pl_8003E150, the last a counter in the stale table's extension, not its queue
        // (pl/plbonuslib.c) -- and x208C turns only in ftColl_800763C0, reached only beside a push (ftColl_8007891C,
        // ftColl_80078998; ft/ftcoll.c and ft/ft_0763.c at doldecomp 598987c, read 2 Nov 2026), so a turn to the move says
        // it landed on a fighter on the frame, whatever froze the attacker on a shield as well -- a shot's landing among
        // them, read by shotOrState, above; a value standing says nothing (a repeat of the move, a last victim still in
        // hitstun).
        // 20230104T213129 f10859: a Mario in GuardSetOff, counting down the Rest his shield took at f10855, 22.8 units
        // from the Sheik, vetoed her throw's push (the f10936 verifier's R9).
        // In scratch, not by the harness (2 Nov 2026, .cache/debug/stale2-build). Alone it pushes nothing at f10859, the
        // frame's state reading move id 1 (second-hit-throw-move, above, reads it), nor on any of the 44 frames there; with
        // that switch, two of them. The check's rows (run-check.sh, check-S2-*.txt): alone, 4 move, all in 20220530T180804
        // (f2151, f2730, f2760, f2808), from move timing to exact damage, the same player each -- a Fox's Shine landing at
        // f2075 beside a shield, his lastAttackLanded turning to 21, so it reads 0.91 at f2151, 4.55 = 5 x 0.91, where the
        // shipped table had 1.00 (inspect.mjs, inspect-f2151-*.txt); with second-hit-throw-move, 50 -- that switch's 44,
        // these 4, 20230104T213129 f10932 (move timing to exact damage, the same player) and f10936 (open to P0 by exact
        // damage); nothing turned wrong or open. scripts/probe-stale-misses.mjs over the 1,500 recorded games: 109,850 of
        // 110,450 at the table's factor, against 109,846 off; four misses mended, none made (psm/S2-*.txt); with
        // second-hit-throw-move, 109,860, fourteen mended -- each switch's alone and 20250413T191620 f5351 -- and none made
        // (psm/S12-*.txt). Through shotOrState since: the same, as second-hit-throw-move's note says.
        const landedPastShield = (a, at) => {
          if (!at || !(at.moveId > 1) || process.env.SDS_NO_SECOND_HIT_SHIELD_LANDED === "1") return null;
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          return callShows(now, was, at.moveId, "shield", () => twoHitBeside(a, "shield")) ? shotOrState(a, at) : null;
        };
        const freshWith = (p, hurt) => {
          const now = frame.players[p]?.post;
          const was = prev.players[p]?.post;
          return !!now && !!was && (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && hitDamage(now, was) > 0 === hurt;
        };
        // A holder's shared freeze is no landing of his (second-hit-holder-shared, above; the merge session's F3 of 12
        // Nov 2026, OUTSTANDING.md 7a, "A holder's shared freeze is no second hit — built"). Where a held fighter is
        // hit with knockback and stays held, ftCo_8008EC90 (ftCo_Damage.c, run from her Fighter_procCollResolve;
        // doldecomp/melee 2f8eab8, read in code) sets her unhurt captor's freeze to ftCommon_CalcHitlag of her largest
        // whole damage, by his own motion and multiplier -- any captor, whatever his character: the function tests
        // none, nor the Ice Climbers -- and writes nothing else of his that a push would: not his lastAttackLanded, his
        // combo count or his last victim, and no stale push (none of ftColl_8007891C, ftColl_80078998 or
        // ftColl_800763C0 is reached). So he is frozen afresh, unhurt, beside a fighter hurt and frozen afresh, which
        // is this rule's shape, and it pushed the move of his state: the stale table's residue's F3 (7a, "The stale
        // table's own residue, classified"), three pushes the game did not make, eight rows too fresh -- main walk 2055
        // f10322 and second-set 311 f9276, a Donkey Kong's forward throw (its state makes no hitbox) with the fighter
        // it carries hit by a teammate's or an opponent's attack for 5.13 and 5.58; main walk 2214 f8389, a Sheik's
        // pummel at counter 4 against its window 9, the Pikachu she held hit for 5.00. Each froze 4, floor(d/3) + 3 of
        // her damage, his field and count standing. T2 and holder-shared-throw (sharedFreezeIn, above) read the same
        // freeze in the victim loop, for the climbers alone; this rule never asked them.
        // The test, heldShares: he was in a hold on the frame before and is in a hold or a throw now, or in the same
        // throw on both frames; no hitbox of his is out -- a pummel's by getPummelHitFrame's window, its counter
        // wrapped by the loop, a throw's by getMoveHitFrameWindows from its start to a frame past its end (widened a
        // frame either side until held-throw-start, 19 Nov 2026, as sharedFreezeIn still reads it), a holder whose
        // state's name is not read taken to have one out, as sharedFreezeIn takes it; his lastAttackLanded and
        // currentComboCount both stand; and a fighter he holds -- captured on the frame before for a hold, captured or
        // thrown now, or thrown on both frames for a throw -- within SECOND_HIT_RADIUS of him was hurt on the frame for
        // under HELD_KEPT_UNDER. The window is the test that keeps his own landings: the field and the count stand
        // under a repeat of the same move (a pummel landing after his last victim was cleared rewrites (52, 1) over
        // (52, 1), T2's note above), and a pummel's window equals its disc script's for every fighter (the reading's
        // skeptic, against framedata-disc.json's subaction 245). A Donkey Kong's carry and cargo throws (351-368), and
        // the command grabs, which share the freeze too, are not read here: their windows are not read by
        // getMoveHitFrameWindows, and a cargo throw's release is booked by the victim loop's cargoRelease.
        const heldShares = (a) => {
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          if (!now || !was) return false;
          const hold = inRange(was.actionStateId, CATCH_HOLD) && (inRange(now.actionStateId, CATCH_HOLD) || inRange(now.actionStateId, THROWING));
          const throwing = inRange(was.actionStateId, THROWING) && now.actionStateId === was.actionStateId;
          if (!hold && !throwing) return false;
          if (now.lastAttackLanded !== was.lastAttackLanded || now.currentComboCount !== was.currentComboCount) return false;
          const name = game.sims.get(`players${a}`)?.byFrame.get(j)?.name;
          if (!name) return false;
          let out = false;
          if (now.actionStateId === PUMMEL_STATE) {
            const window = getPummelHitFrame(name);
            const loop = window?.totalFrames ? windowFrame(name, PUMMEL_STATE, now.actionStateCounter ?? 0, window.totalFrames) : null;
            out = loop === null || (loop >= window.start && loop <= window.end);
          } else if (inRange(now.actionStateId, THROWING)) {
            const windows = getMoveHitFrameWindows(name, now.actionStateId);
            const counter = now.actionStateCounter ?? 0;
            // From the window's start, not a frame before it (held-throw-start, above).
            const from = heldThrowStart() ? 0 : 1;
            out = !windows || windows.some((w) => counter >= w.start - from && counter <= w.end + 1);
          }
          if (out) return false;
          for (const g of ["players", "followers"]) {
            for (const p of game.playerIndices) {
              if (g === "players" && p === a) continue;
              const hn = frame[g]?.[p]?.post;
              const hw = prev[g]?.[p]?.post;
              if (!hn || !hw) continue;
              const held = hold
                ? inRange(hw.actionStateId, CAPTURED[0]) && (inRange(hn.actionStateId, CAPTURED[0]) || THROWN.includes(hn.actionStateId))
                : THROWN.includes(hw.actionStateId) && THROWN.includes(hn.actionStateId);
              if (!held || Math.hypot(hn.positionX - now.positionX, hn.positionY - now.positionY) > SECOND_HIT_RADIUS) continue;
              const d = hitDamage(hn, hw);
              if (d > 0 && d < HELD_KEPT_UNDER) return true;
            }
          }
          return false;
        };
        // A holder's transfer beside a striker's hit (transfer-beside-hit, above; the merge session's R2 of 12 Nov
        // 2026, OUTSTANDING.md 7a, "A holder's transfer beside a striker's hit is pushed — built"). Read off
        // doldecomp/melee 2f8eab8, in code: where a holder is launched by a hit with knockback while the fighter he
        // holds is hit too and stays held -- her frame's damage under ftCommonData x3C0's 6, or her credited hit his
        // own (inlineB1) -- ftCo_8008EC90, run by whichever of the two resolves first (their procCollResolve in port
        // order), makes the transfer, ftCo_800DE854: his throw-hitbox slot 1's damage as written onto her
        // (Fighter_UnkTakeDamage_8006CC30, outside the frame's hit list, so her freeze and her record stay the
        // striker's) and ftColl_8007891C(holder, held) -- his stale push under his live x2068 and x206C, before either
        // launch changes his state (Fighter_ChangeMotionState's ft_800890D0 would make it 1), refused only for move 1
        // or a pair already queued, and his field written only where his last victim (x2094) is empty or her. So the
        // push is certain where the field may stand, and the second-hit rule's hurtLanded, which asks the field, misses
        // it: R2's two rows, main walk 2790 f508 (a Sheik's pummel, a new CatchAttack, holding a Jigglypuff as a
        // Pikachu's electric down smash hit both: she took 7.00, its 2 halved and the grab's 6), and F3's one probe
        // cost, main 2149 f851 (a Falcon's up throw holding his teammate Marth, a Fox's down aerial on both: 4.365, its
        // 3 at 0.91 halved and the throw's 3).
        // The test, the transfer's own conditions: his players slot, no Nana for him or her; his holding bit (flag byte
        // 3, 0x04) on the frame before, in CatchAttack (217) or a throw (219-222), the only hold states whose move is
        // not 1; he hurt and in a damage state on the frame; one fighter he holds within SECOND_HIT_RADIUS -- in
        // 223-228 under the pummel, the paired Thrown state under a throw -- hurt and frozen afresh, her lastHitBy not
        // his (no release, which credits him; no hit of his own credited); inlineB1 read off her damage D, the
        // striker's share s = D less his slot-1 figure (getHoldTransfer: a grab's exact, a throw's staled 0.55-1),
        // above 0 and under 6, one of its whole damages giving her freeze, plain or electric, and where D is 6 or more
        // one hit of it not giving her freeze; not T6's shape (a pummel at its last counter, a field turning to 1).
        // Pushed under the sim's pair on the frame before, booked to nobody, as the second-hit rule's pushes are, and
        // asked ahead of hurtLanded, which pushes the same pair where the field shows. The share above 0 is the
        // reading's skeptic's: second-set walk 244 f2337, a share of 0, was no transfer -- the held fighter took a
        // Falcon's jab whole, let go in the frame's Anim. Main 2341 f46 fires as a transfer and is a throw's release in
        // the frame's Anim beside a Shine, its thrower hurt, which pushes the same pair. Not read: a cape hit on the
        // held fighter, which skips the transfer where she resolves first; the Ice Climbers; command grabs and the
        // cargo states.
        // No room for his hit (second-hit-no-room, above; the merge session's F1 of 12 Nov 2026, OUTSTANDING.md 7a, "A
        // clank is no second hit: no room for his hit -- built"). Read off doldecomp/melee 2f8eab8, in code: a
        // fighter's landing on another (ftColl_80076ED8) pushes his move (ftColl_8007891C) and adds its damage to her
        // frame's sum (inlineB2) inside the one branch, so a landing beside the hit her record credits leaves its whole
        // damage in hers -- halved where she is held by another (inlineB3's x128). A clank (ftColl_8007699C: both
        // grounded, both clank bits, not Inert, overlapping) freezes him by his own hitbox's damage (updateClankDamage)
        // and reaches no push, no field and no damage; so does his hit on an item's own hurtbox (it_802703E8). *(And so
        // does a hit on a shield (ftColl_80076CBC), a reflect or an absorb, and a hit on an intangible or invincible
        // capsule: ftColl_80076ED8 writes the lander's x1914 before its x1988, x198C and x221D_b6 gate and pushes only
        // inside it -- the rule rests on no landing on anybody hurt, not on a clank: 18 of the 29 tables it moved
        // refuse an airborne attacker, who cannot clank with a fighter (ftColl_80078C70 asks both grounded), beside Shy
        // Guys, a shield, fighters just off their Rebirth platform (respawn invincibility, inferred), needles, a Vanish
        // and PK Thunder; the merge session's review of 6973fd4, R1.)* The second-hit rule's plain path took any fresh,
        // unhurt freeze beside a fighter hurt and credited to another as his landing: the stale table's residue's F1,
        // five probe rows too fresh or too stale -- main walk 1827 f706, a Fox's Shine clanking with his opponent's
        // Shine, which landed on the Sheik for 5.00, and main walk 1913 f7643, a Jigglypuff's dash attack clanking with
        // a Sheik's down tilt (into ReboundStop) that landed on the Falco for 8.00 -- their pushes the game did not
        // make. The test, noRoomFor: his lastAttackLanded and currentComboCount both stand (the record wrote no call; a
        // true second hit can leave them standing too, his last victim another fighter or a repeat, which the room
        // keeps *(where his figure is read right and his real victim stands inside the radius and froze afresh: the
        // review's R4, below)*); his hitboxes out on his counter read off his state's windows (getMoveDamageWindows,
        // its counter wrapped; not where a run can carry another state's hitboxes, hasEntryCarriedHitboxes -- the
        // skeptic's correction), his figure the smallest out at the smaller of the table's factor before the frame and
        // ~~before his instance's own first push~~ *at his instance's latest record before the frame, unless a reset
        // falls between (the merge session's review of 6973fd4, R5)*; and at least one fighter, either slot, hurt and
        // frozen afresh within SECOND_HIT_RADIUS with lastHitBy not him, every one of them taking no more than his
        // figure, halved for one held or thrown, plus NO_ROOM. Read where he is neither hurt nor knocked loose and his
        // move is above 1, and not for a Donkey Kong in his Giant Punch (372, 377), whose hitbox ftDk_SpecialN_Anim
        // rewrites as it runs to (s32)(12 x f) + 2 a swing (ftdonkeyspecialn.c at 2f8eab8), so that with no swing and a
        // factor under 1 it deals trunc(12f) x f, under the 12f this would read (the merge session's review of 6973fd4,
        // C1; none was seen). Not read: a victim in DamageIce (x714), in a Yoshi's egg (x182c) or a Kirby's Stone
        // (x221C_b4), each of which cuts the damage a landing adds, so each could refuse a true push; none was seen.
        // *(Nor, the review's R4: his real victim standing past SECOND_HIT_RADIUS, 40, a bound with no provenance here,
        // or his real victim's freeze reading as a countdown, which the room's victim test drops -- either could refuse
        // a true push; in all 31 refusals every hurt fighter stood within 40 and froze afresh,
        // .cache/debug/f1-noroom-review/refusals.mjs and excluded.mjs.)* Measured (.cache/debug/f1-noroom/, on
        // a6868c7): 29 tables one push lighter over both collections, no booking; every moved answer right to right,
        // the same player (9 by the native record, 19 by the older games' sidecars, 18 by lastHitBy ~~and one off the
        // gate~~ *-- and one off the gate answered to answered, paired to exact damage, which lastHitBy cannot score
        // and its sidecar scores right; the review's R6*); the probe 653 to 658 of 658, F1's five rows mended; the
        // entries' moves and the 386 KOs the same.
        const noRoomFor = (a, at) => {
          if (!secondHitNoRoom() || !at || !(at.moveId > 1) || !at.name) return null;
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          if (!now || !was || now.lastAttackLanded !== was.lastAttackLanded || now.currentComboCount !== was.currentComboCount) return null;
          if (hasEntryCarriedHitboxes(at.name, now.actionStateId)) return null;
          if (at.name === "Donkey Kong" && GIANT_PUNCH_STATES.includes(now.actionStateId)) return null;
          const windows = getMoveDamageWindows(at.name, now.actionStateId);
          if (!windows?.totalFrames) return null;
          const counter = windowFrame(at.name, now.actionStateId, windowCounter(now) ?? 0, windows.totalFrames);
          const out = windows.windows.filter((w) => counter >= w.start && counter <= w.end).map((w) => w.damage);
          if (!out.length) return null;
          const table = game.tables.get(a);
          let factor = staleFactor(tableBefore(table, j), at.moveId);
          const list = table.records.get(at.instance);
          let earlier = null;
          for (let i = (list?.length ?? 0) - 1; i >= 0 && !earlier; i--) if (list[i].frame < j) earlier = list[i];
          if (earlier && !table.resets.some((r) => r > earlier.frame && r <= j)) factor = Math.min(factor, staleFactor(earlier, at.moveId));
          const figure = Math.fround(Math.min(...out) * factor);
          const heldState = (st) => CAPTURED.some((r) => inRange(st, r)) || THROWN.includes(st);
          // no-room-credited: the credited fighter c's own figures out on his counter at his table's factor before the
          // frame, where he froze afresh -- her whole damage one of them alone, and none of them plus any of this
          // attacker's out figures at his factor (his true second hit would add to hers). 20261127T173800 f7215 (the
          // November set): a Fox's Shine (5 at 0.92) froze him 4, his field and count standing, beside his teammate
          // Falco's Shine, which landed on a Jigglypuff for exactly its 8 x 0.93 = 7.44; the old room, 7.44 - 4.60,
          // let the push through, and his next seven hits read too stale or too fresh by it.
          const creditedAlone = (q, d) => {
            if (!noRoomCredited()) return false;
            const c = q.lastHitBy;
            if (c == null || c === a || !game.playerIndices.includes(c) || !game.tables.has(c)) return false;
            const cn = frame.players[c]?.post;
            const cw = prev.players[c]?.post;
            if (!cn || !cw || !((cn.hitlagRemaining ?? 0) > 0) || ((cw.hitlagRemaining ?? 0) > 0 && cn.hitlagRemaining <= cw.hitlagRemaining)) return false;
            const cat = game.sims.get(`players${c}`)?.byFrame.get(j);
            if (!cat?.name || !(cat.moveId > 1) || hasEntryCarriedHitboxes(cat.name, cn.actionStateId)) return false;
            const cWindows = getMoveDamageWindows(cat.name, cn.actionStateId);
            if (!cWindows?.totalFrames) return false;
            const cCounter = windowFrame(cat.name, cn.actionStateId, windowCounter(cn) ?? 0, cWindows.totalFrames);
            const cOut = cWindows.windows.filter((w) => cCounter >= w.start && cCounter <= w.end).map((w) => w.damage);
            if (!cOut.length) return false;
            const cFactor = staleFactor(tableBefore(game.tables.get(c), j), cat.moveId);
            const mine = out.map((x) => Math.fround(x * factor));
            const theirs = cOut.map((x) => Math.fround(x * cFactor));
            return theirs.some((t) => Math.abs(t - d) <= NO_ROOM) && !theirs.some((t) => mine.some((m) => Math.abs(Math.fround(t + m) - d) <= NO_ROOM));
          };
          const rooms = [];
          for (const g of ["players", "followers"]) {
            for (const p of game.playerIndices) {
              if (g === "players" && p === a) continue;
              const q = frame[g]?.[p]?.post;
              const qw = prev[g]?.[p]?.post;
              if (!q || !qw || q.lastHitBy === a) continue;
              const d = hitDamage(q, qw);
              if (!(d > 0) || !((q.hitlagRemaining ?? 0) > 0) || ((qw.hitlagRemaining ?? 0) > 0 && q.hitlagRemaining < qw.hitlagRemaining)) continue;
              if (Math.hypot(q.positionX - now.positionX, q.positionY - now.positionY) > SECOND_HIT_RADIUS) continue;
              rooms.push(g === "players" && creditedAlone(q, d) ? 0 : d - figure * (heldState(qw.actionStateId) || heldState(q.actionStateId) ? 0.5 : 1));
            }
          }
          if (!rooms.length || rooms.some((room) => room > NO_ROOM)) return null;
          return { out, factor, rooms };
        };
        const transferLanded = (a) => {
          if (!transferBesideHit()) return null;
          const now = frame.players[a]?.post;
          const was = prev.players[a]?.post;
          if (!now || !was || frame.followers?.[a]?.post || prev.followers?.[a]?.post) return null;
          if (was.stateFlags == null || !(flagByte(was.stateFlags, 3) & 0x04)) return null;
          const hs = was.actionStateId;
          if (!(hs === PUMMEL_STATE || inRange(hs, THROWING))) return null;
          if (!(hitDamage(now, was) > 0) || !inRange(now.actionStateId, DAMAGE_STATES)) return null;
          const held = game.playerIndices.filter((p) => {
            const vw = prev.players[p]?.post;
            if (p === a || !vw || !frame.players[p]?.post) return false;
            const paired = hs === PUMMEL_STATE ? vw.actionStateId >= 223 && vw.actionStateId <= 228 : (THROW_PAIRS[vw.actionStateId] ?? []).includes(hs);
            return paired && Math.hypot(vw.positionX - was.positionX, vw.positionY - was.positionY) <= SECOND_HIT_RADIUS;
          });
          if (held.length !== 1) return null;
          const v = held[0];
          if (frame.followers?.[v]?.post || prev.followers?.[v]?.post) return null;
          const vn = frame.players[v].post;
          const vw = prev.players[v].post;
          const d = hitDamage(vn, vw);
          if (!(d > 0) || vn.lastHitBy === a) return null;
          if (!((vn.hitlagRemaining ?? 0) > 0 && !((vw.hitlagRemaining ?? 0) > 0 && vn.hitlagRemaining < vw.hitlagRemaining))) return null;
          const name = game.sims.get(`players${a}`)?.byFrame.get(j - 1)?.name;
          const transfer = name ? getHoldTransfer(name, hs) : null;
          if (!transfer) return null;
          const freeze = vn.hitlagRemaining;
          const gives = (w) => hitlagOfWhole(w, false, false) === freeze || hitlagOfWhole(w, true, false) === freeze;
          const factors = transfer.stales ? [...Array(46).keys()].map((i) => (55 + i) / 100) : [1];
          const kept = transfer.damages.some((t) =>
            factors.some((f) => {
              const share = d - Math.fround(t * f);
              if (!(share > 0.005 && share < 6)) return false;
              for (let w = 0; w <= Math.trunc(share + 0.001); w++) if (gives(w)) return true;
              return false;
            }),
          );
          if (!kept) return null;
          if (d >= 6 - 0.0005 && [Math.trunc(d - 0.001), Math.trunc(d), Math.trunc(d + 0.001)].some(gives)) return null;
          if (hs === PUMMEL_STATE) {
            const window = getPummelHitFrame(name);
            if (window?.totalFrames && (was.actionStateCounter ?? 0) >= window.totalFrames - 1) return null;
          }
          if (now.lastAttackLanded === 1 && was.lastAttackLanded !== 1) return null;
          const at = game.sims.get(`players${a}`)?.byFrame.get(j - 1);
          return at && at.moveId > 1 ? { at, v, d } : null;
        };
        for (const a of game.playerIndices) {
          // A holder's transfer beside a striker's hit (transferLanded, above).
          if (!pushes.some((p) => p.player === a)) {
            const transfer = transferLanded(a);
            if (transfer) {
              pushes.push({ player: a, moveId: transfer.at.moveId, key: transfer.at.instance });
              trace?.({ frame: j, victim: transfer.v, group: "players", attacker: a, damage: transfer.d, what: `a transfer beside a striker's hit, holder in state ${transfer.at.state} move ${transfer.at.moveId} instance ${transfer.at.instance}` });
              continue;
            }
          }
          const hurtLanding = uncreditedPush() ? hurtLanded(a) : null;
          if ((!frozeFresh(a) && !hurtLanding) || pushes.some((p) => p.player === a)) continue;
          const ap = frame.players[a].post;
          // The move they landed: the frame before's for an attacker hurt on the frame (hurtLanded) or knocked loose by
          // it (knockedLanding), otherwise this frame's.
          const knocked = hurtLanding ? null : knockedLanding(a);
          let at = hurtLanding ?? knocked ?? game.sims.get(`players${a}`)?.byFrame.get(j);
          // Frozen by the fighter he holds being hit, not by a landing of his (heldShares, above).
          if (!hurtLanding && !knocked && secondHitHolderShared() && heldShares(a)) {
            trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `no second hit: a holder's shared freeze, state ${at?.state} move ${at?.moveId}` });
            continue;
          }
          // Frozen by a hit his Counter caught, a shield's freeze, not by a landing of his (second-hit-counter-catch,
          // above): ~~a Marth or Roy gone from his Counter into its Hit state on the frame~~ *a fighter gone from one
          // of SHIELD_CATCHES' special shields -- a Counter, a Toad -- into its catch's state on the frame (the merge
          // session's review of F2, F2-R5)*.
          const counterCaught = !hurtLanding && !knocked && secondHitCounterCatch() && caughtOnSpecialShield(game.sims.get(`players${a}`)?.byFrame.get(j)?.name, prev.players[a]?.post?.actionStateId, ap.actionStateId);
          if (counterCaught) {
            trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `no second hit: a special shield's catch (a Counter, a Toad), state ${ap.actionStateId} move ${at?.moveId}` });
            continue;
          }
          // His record wrote nothing and nobody hurt beside him has room for his hit: no landing on anybody hurt
          // (noRoomFor).
          const noRoom = !hurtLanding && !knocked ? noRoomFor(a, at) : null;
          if (noRoom) {
            trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `no second hit: no room for his hit, state ${at.state} move ${at.moveId} out ${noRoom.out.join(",")} factor ${noRoom.factor} rooms ${noRoom.rooms.map((r) => r.toFixed(3)).join(",")}` });
            continue;
          }
          // His record had to show a landing and did not (second-hit-unwritten, above).
          if (!hurtLanding && !knocked && secondHitUnwritten() && at?.moveId > 1) {
            const wp = prev.players[a]?.post;
            const standing = !!wp && ap.lastAttackLanded != null && ap.lastAttackLanded === wp.lastAttackLanded && ap.currentComboCount === wp.currentComboCount && ap.lastAttackLanded !== at.moveId;
            const hurtBeside = [];
            for (const group of ["players", "followers"])
              for (const p of game.playerIndices) {
                if (group === "players" && p === a) continue;
                const q = frame[group]?.[p]?.post;
                const qw = prev[group]?.[p]?.post;
                if (q && qw && hitDamage(q, qw) > 0 && Math.hypot(q.positionX - ap.positionX, q.positionY - ap.positionY) <= SECOND_HIT_RADIUS) hurtBeside.push(`${group}${p}`);
              }
            const exempt = hurtBeside.length === 1 ? hurtBeside[0] : null;
            let clear = standing;
            for (let f = j - UNWRITTEN_WINDOW; clear && f < j; f++) {
              const own = frames[f]?.players?.[a]?.post;
              if (!own || (own.hitlagRemaining ?? 0) > 0) clear = false;
              for (const group of ["players", "followers"])
                for (const p of game.playerIndices) {
                  if (!clear || (group === "players" && p === a) || `${group}${p}` === exempt) continue;
                  const q = frames[f]?.[group]?.[p]?.post;
                  if (q && (q.stateFlags == null || (flagByte(q.stateFlags, 4) & 0x02) !== 0)) clear = false;
                }
            }
            if (clear) {
              trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `no second hit: his record had to show it, state ${at.state} move ${at.moveId} field ${ap.lastAttackLanded}` });
              continue;
            }
          }
          const near = game.playerIndices.filter((p) => {
            const q = frame.players[p]?.post;
            return p !== a && !!q && Math.hypot(q.positionX - ap.positionX, q.positionY - ap.positionY) <= SECOND_HIT_RADIUS;
          });
          // A shield on the frame before counts: a Fox's Shine refroze on a shield in its stun as somebody else's hit
          // broke through it, and pushed nothing. And a Counter catching a hit on the frame is a shield
          // (second-hit-counter-shield, above): its catcher ~~newly in SpecialLwHit or SpecialAirLwHit, a Marth or
          // Roy~~ *newly in the catch's state of one of SHIELD_CATCHES' specials -- a Counter, a Toad (the merge
          // session's review of F2, F2-R5) --* his hitter's freeze the shield hit's.
          const counterShield = (p) =>
            secondHitCounterShield() && caughtOnSpecialShield(game.sims.get(`players${p}`)?.byFrame.get(j)?.name, prev.players[p]?.post?.actionStateId, frame.players[p]?.post?.actionStateId);
          let pastShield = false;
          if (near.some((p) => (freshWith(p, false) && inRange(frame.players[p].post.actionStateId, GUARD)) || inRange(prev.players[p]?.post?.actionStateId ?? -1, GUARD) || counterShield(p))) {
            const past = landedPastShield(a, at);
            if (!past) continue;
            at = past;
            pastShield = true;
          }
          // Or a Nana beside him, frozen afresh and hurt by somebody else (second-hit-nana, below SECOND_HIT_RADIUS).
          const nanaNear = secondHitNana() && game.playerIndices.some((p) => {
            const q = frame.followers?.[p]?.post;
            const qw = prev.followers?.[p]?.post;
            return p !== a && !!q && !!qw && Math.hypot(q.positionX - ap.positionX, q.positionY - ap.positionY) <= SECOND_HIT_RADIUS && (q.hitlagRemaining ?? 0) > 0 && !((qw.hitlagRemaining ?? 0) > 0 && q.hitlagRemaining < qw.hitlagRemaining) && hitDamage(q, qw) > 0 && q.lastHitBy !== a;
          });
          if (!near.some((p) => freshWith(p, true) && frame.players[p].post.lastHitBy !== a) && !nanaNear) continue;
          // Frozen with no damage by a phantom of somebody else's, whose half lands on them as the freeze runs out: a
          // Sheik mid forward aerial froze 5 that way and took 12.00 at its end, and her aerial never pushed. *(The
          // Sheik is main walk 1832 f200; her 12.00 froze her 7 afresh into DamageFlyLw (89), a whole hit with
          // knockback, which cancels a half, not the half itself (.cache/debug/s1-lookahead/rows.jsonl). The skip
          // stands because her aerial never pushed by the factors and her lastAttackLanded did not turn, not because of
          // the later hit: OUTSTANDING.md 7a, "A second hit's landing read past the phantom look-ahead -- built"; the
          // merge session's review of 4c22ff2.)*
          // Not where the attacker's own lastAttackLanded turned on the frame to the move pushed (lookahead-landed;
          // SDS_NO_LOOKAHEAD_LANDED=1 turns it off). x208C is written to a move only in ftColl_800763C0 (ft/ft_0763.c),
          // and to 0 at a spawn or a transform (Fighter_UnkInitReset_80067C98, ft/fighter.c); ftColl_800763C0 is
          // reached only from ftColl_8007891C and ftColl_80078998, each straight after
          // plStale_UpdateStaleMovesFromFighter or FromItem for the same attacker and attack id (ft/ftcoll.c,
          // pl/plstale.c; doldecomp/melee 2f8eab8, read 12 Nov 2026 by the build's verification,
          // .cache/debug/s1-lookahead/verify/decomp-hits-208C.txt), and Slippi records the field after every fighter's
          // collisions (Recording/SendGamePostFrame.asm, slippi-ssbm-asm d0ce23a). So a turn says a push call of that
          // move id on the frame, whatever froze him besides -- his own hitbox's landing, his earlier tip's half or a
          // release, each pushing his live pair as this rule does. A call pushes nothing where its (move, instance)
          // pair already stands in the queue, and push() refuses the same pair, so a repeat pushes nothing either way,
          // so long as the table's instance is the game's. A turn to the move can be a shot's write, keyed by the
          // shot's own spawn instance, so the push past the look-ahead is read through shotOrState, as the three routes
          // above read theirs (the verification's judge; it moves none of the build's pushes, no item gone beside any
          // of them). On hurtLanded's, knockedLanding's and landedPastShield's routes, which ask the turn already, the
          // look-ahead now stands aside always: it stands on the plain path alone. Without it, any damage on him in the
          // look-ahead's frames was taken for a phantom's half, a later whole hit among them -- the stale table's
          // residue's S1 (OUTSTANDING.md 7a, "The stale table's own residue, classified", and "A second hit's landing
          // read past the phantom look-ahead -- built"). Measured over the 1,500 native-record games
          // (.cache/debug/s1-lookahead: trace.mjs, rows.jsonl; arms by psm-tree.mjs, net.mjs, net.txt): of the
          // look-ahead's 261 skips, 90 refused a push of a move; turning the look-ahead off mended 18 probe hits and
          // broke 4 over the 84 games holding them, the 4 from three skips. The 16 skips that showed the turn mended 13
          // of the 18 and broke none; the three, and 2771 f9095's five (a Shine repeated, its field at 21 already,
          // which ftColl_800763C0 does not rewrite on a repeat on the same victim: S2's shape *(superseded, 12 Nov
          // 2026: a repeat on x2094's own victim raises the count, so the build since would see one; its count stood at
          // 1 with its last victim cleared, the write of (21, 1) over (21, 1) changing nothing, and the victim beside's
          // freeze, 17.05 frozen 7 where one hit of 17 freezes 8, tells it from the pushes that break -- OUTSTANDING.md
          // 7a, "A repeat's call read off the combo count -- built")*), stand. Built (.cache/debug/s1-lookahead/build:
          // trace.mjs over every four-player game of both collections, rescore.sh, psm/, net/): 71 games' tables moved,
          // 72 pushes -- 13 native-record main games, 3 of the second set, 55 older -- every one a fighter's own move,
          // none a shot's (verify/lookahead-shots-*.txt). Answers on those games (rs/diff-*.txt), every one right
          // before and after and the same player, onto exact damage: 17 by the native record and 6 in the second set;
          // the older games 90 against the sidecar record and 89 against lastHitBy, the same games twice; and 1
          // off-gate hit, answered both sides. The probe over the 16 native games: 1,319 hits, 13 mended, none broken.
          // Entries and KOs the same on all 71 (net/), but 20220615T225336 f4364's entry method, paired to exact
          // damage, the same attacker. The older tables, which the probe cannot read, by the verification's factor
          // check (verify/verify.mjs, older.txt): 77 later hits fit the build's factor alone and none the old one's.
          const aw = prev.players[a]?.post;
          const landedShows = lookaheadLanded() && !!at && callShows(ap, aw, at.moveId, "lookahead", () => twoHitBeside(a, "lookahead"));
          let phantomed = false;
          for (let t = j + 1; t <= j + (ap.hitlagRemaining ?? 0) + 1 && !phantomed; t++) {
            // The game can end inside the look ahead, and hitDamage reads both posts.
            const later = frames[t]?.players[a]?.post;
            const earlier = frames[t - 1]?.players[a]?.post;
            if (!later || !earlier) break;
            phantomed = hitDamage(later, earlier) > 0;
          }
          if (phantomed && !landedShows) continue;
          if (!at || at.moveId === 1) continue;
          if (phantomed) at = shotOrState(a, at);
          pushes.push({ player: a, moveId: at.moveId, key: at.instance });
          // The trace carries what was pushed (`second`), read by scripts/probe-stale-misses.mjs (probe-named-two);
          // nothing here reads it.
          trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, second: at.shot ? { kind: "shot", spawnId: at.shot.item.spawnId, typeId: at.shot.item.typeId, spawnFrame: at.shot.spawn.frame, moveId: at.moveId, key: at.instance } : { kind: "fighter", state: at.state, moveId: at.moveId, key: at.instance }, what: `a second hit${hurtLanding ? " by an attacker hurt on the frame" : ""}${knocked ? " by an attacker knocked loose on the frame (move id 1 on it, the frame before's move)" : ""}${pastShield ? " past a shield" : ""}${phantomed ? " past the look-ahead" : ""}${at.shot ? `, a shot, type ${at.shot.item.typeId} spawned f${at.shot.spawn.frame}` : ""}, state ${at.state} move ${at.moveId} instance ${at.instance}` });
        }
      }
      // A shot as the second of two hits on one fighter on one frame. The record names the hit with the most knockback
      // (ftColl_8007A06C); a shot landing beside it pushed too (ftColl_80078998, plStale_UpdateStaleMovesFromItem), but
      // its shooter does not freeze, so the rule above never sees it. What shows is the shooter's lastAttackLanded moving
      // to the shot's move on the frame -- ftColl_80078998 writes it beside the push, through ftColl_800763C0, where the
      // shooter's last victim (x2094) is empty or this one (ft/ft_0763.c at 79b13a3) -- and the shot spent beside a
      // fighter hurt on the frame whom the record credits to somebody else. 20250420T224042 f916: a Falco's laser and a
      // Jigglypuff's late neutral aerial took his teammate Link together, 3.00 and 9 at 0.94, 8.46, the 11.46 freezing
      // 5 as a hit of 8 does; the record names the aerial, and the Falco's lastAttackLanded turned from 0 to 18. A needle
      // that bounces stays in the list, so this reads the shots that vanish on their hit [and a needle bounces only one
      // landing in three and vanishes on the other two, which this reads as it reads a shot: it_2725_Logic109_DmgDealt,
      // it/kinds/itseakneedlethrown.c at 79b13a3, read since, 29 Oct 2026]. Measured on the lasers first
      // (.cache/debug/laser-stale-arms.mjs, every Fox's and Falco's game, the table with and without it, each laser hit of
      // the record's attacker -- or a valid lastHitBy -- against 3 at the Blaster factor, 23 Oct 2026): of the 20,104 laser hits in
      // 4,392 games the table had 19,873 right without it, and with it 45 more, 38 of them Falco's and 7 Fox's, and none of
      // the 19,873 wrong.
      // Then over the whole collection (SDS_EXPERIMENTS=stale-second-shot, .cache/full-ssn against .cache/full-tcd, beside
      // needle-body, each changed answer put to its change), every answer compared: 20250420T224042 f2493, an open hit,
      // answered right, the Falco's laser at the 0.86 it landed at; and 143 right answers moved to exact damage
      // from move timing and the item rules, the same player each; nothing anywhere turned wrong or open.
      // fox-laser-sum's reading (above, in the block): the one laser of his gone beside one fighter hurt, and the sum.
      const foxLaserSumOf = (a) => {
        const ap = frame.players[a]?.post;
        const aw = prev.players[a]?.post;
        if (!ap || !aw || !(ap.lastAttackLanded > 0)) return null;
        if ((ap.hitlagRemaining ?? 0) > 0 && !((aw.hitlagRemaining ?? 0) > 0 && ap.hitlagRemaining < aw.hitlagRemaining)) return null;
        const lasers = (prev.items ?? []).filter(
          (it) => it?.owner === a && ZERO_KNOCKBACK_ITEMS.has(it.typeId) && it.state === 0 && !present.has(it.spawnId) && !(it.expirationTimer != null && it.expirationTimer <= LASER_EXPIRY_THRESHOLD),
        );
        if (lasers.length !== 1) return null;
        const item = lasers[0];
        const spawn = game.spawns.get(item.spawnId);
        // A laser reflected at birth is first listed already its reflector's, its spawn record his with the maker's
        // pair (bookAs, reflected-at-birth-spawn), and its figure rebuilt by his multiplier: refused, as one reflected
        // later is by the owner walk below.
        if (!spawn || spawn.owner !== a || spawn.moveId !== BLASTER_MOVE || spawn.bookAs !== undefined) return null;
        for (let t = j - 2; t >= j - LASER_OWNER_LOOKBACK; t--) {
          const earlier = frames[t]?.items?.find((it) => it.spawnId === item.spawnId);
          if (!earlier) break;
          if (earlier.owner !== a) return null;
        }
        const live = game.tables.get(a);
        for (let i = 0; i < 10; i++) if (live.moves[i] === spawn.moveId && live.keys[i] === spawn.instance) return null;
        const near = [];
        for (const group of GROUPS) {
          for (const v of game.playerIndices) {
            if (v === a) continue;
            const n = frame[group]?.[v]?.post;
            const w = prev[group]?.[v]?.post;
            if (!n || !w || !(hitDamage(n, w) > 0.001)) continue;
            if (Math.hypot(item.positionX - w.positionX, item.positionY - w.positionY) <= VANISHED_PROJECTILE_RADIUS) near.push({ group, v, n, w });
          }
        }
        if (near.length !== 1) return null;
        const { group: vg, v, n, w } = near[0];
        const c = n.lastHitBy;
        if (c === a || c === v || !game.playerIndices.includes(c) || isLastAttackerSubFighter(n.stateFlags) === true) return null;
        const vName = (t) => game.sims.get(`${vg}${v}`)?.byFrame.get(t)?.name;
        const scaled = (st, t) => st != null && (CAPTURED.some((r) => inRange(st, r)) || THROWN.includes(st) || inRange(st, CARGO_THROWN) || st === 325 || st === 326 || inRange(st, KIRBY_YOSHI_EGG) || (KIRBY_STONE_STATES.includes(st) && vName(t) === "Kirby"));
        if (scaled(n.actionStateId, j) || scaled(w.actionStateId, j - 1)) return null;
        const cn = frame.players[c]?.post;
        const cw = prev.players[c]?.post;
        const row = game.sims.get(`players${c}`)?.byFrame.get(j);
        if (!cn || !row) return null;
        const late = j - spawn.frame >= FOX_LASER_LATE_AGE;
        const af = staleFactor(tableBefore(live, Math.min(late ? spawn.frame + FOX_LASER_LATE_AGE : spawn.frame, j)), BLASTER_MOVE);
        const shot = Math.fround((late ? FOX_LASER_LATE_DAMAGE : FOX_LASER_DAMAGE) * af);
        const dealt = hitDamage(n, w);
        // His state on the frame at its counter, and the frame before's one frame on (standing still where he was
        // frozen 2 or more then), as meleeFigureFits reads them; a smash at the charge he held there.
        // Each read's window staled by its own frame's move (the frame before's where he changed move between).
        const rowWas = game.sims.get(`players${c}`)?.byFrame.get(j - 1);
        const reads = [
          [cn.actionStateId, windowCounter(cn), j, row],
          [cw?.actionStateId, cw ? (windowCounter(cw) ?? 0) + ((cw.hitlagRemaining ?? 0) >= 2 ? 0 : 1) : null, j - 1, rowWas ?? row],
        ];
        for (const [state, counter, t, r] of reads) {
          if (state == null || counter == null) continue;
          const cf = staleFactor(tableBefore(game.tables.get(c), j), r.moveId);
          const windows = getMoveDamageWindows(r.name, state);
          if (!windows) continue;
          const scale = heldChargeScale(frames, t, "players", c, r.name, state);
          const at = windowFrame(r.name, state, counter, windows.totalFrames);
          for (const win of windows.windows) {
            if (at < win.start || at > win.end) continue;
            const figure = scale === 1 ? Math.fround(win.damage * cf) : Math.fround(Math.fround(win.damage * scale) * cf);
            if (Math.abs(figure + shot - dealt) <= TWO_SHOT_TOLERANCE) {
              return { item, spawn, victim: v, credited: c, figure: `${r.name} state ${state} ${win.damage}${scale === 1 ? "" : ` charged x${scale.toFixed(3)}`} at ${cf.toFixed(2)} and the laser's ${late ? FOX_LASER_LATE_DAMAGE : FOX_LASER_DAMAGE} at ${af.toFixed(2)}, ${dealt.toFixed(2)}` };
            }
          }
        }
        return null;
      };
      if (staleSecondShot()) {
        for (const a of game.playerIndices) {
          // A 0 box's landing (zeroLandings, marked zero) is no landing of a shot's, and does not stand in the way of
          // one: the merge session's review of 32540ff, C1 -- with it counted, a Samus's missile or a Peach's turnip
          // landing in the 0's frames went unpushed, and on a repeat of the 0's pair, which push() refuses, nothing at
          // all was pushed for him. Read in code, not seen.
          if (pushes.some((p) => p.player === a && !p.zero)) continue;
          const ap = frame.players[a]?.post;
          const aw = prev.players[a]?.post;
          if (!callShows(ap, aw, ap?.lastAttackLanded, "shot", () => twoHitBeside(a, "shot"))) {
            // fox-laser-sum (above): the call test's gap, at four frames over every four-player game. A Fox's laser
            // makes no knockback (ZERO_KNOCKBACK_ITEMS, src/laserBeam.mjs), so beside any other hit the credit is the
            // other's; and at these frames the shooter's field and count both stand -- his call writes nothing that
            // shows: (18, 1) over (18, 1) with his last victim x2094 empty, or nothing at all where x2094 is another
            // fighter (ftColl_800763C0) -- and the sum's whole damage, read both ways, gives the freeze the larger
            // hit's whole damage gives (8.47 beside 7 freezing 5, 11.65 beside 10 and 12.00 beside 9 freezing 6, 8.95
            // beside 7 freezing 5), so callShows' last route, a victim frozen as by two hits, is shut. Where the laser
            // carries the sum across a freeze step that route can admit the frame, and where his field turns to 18 its
            // first route does: the census's sum rows at main walks 2570 f1780, 725 f4740 and 26 f2489 were pushed by
            // the field's turn (0, 51 and 21 to 18; the record review). So the block never reaches its field-keyed
            // search, which would take the laser by the field's 18, nor unwritten-shot's, which refuses a count of 1
            // because a count of 1 standing can be (M, 1) over (M, 1), the field's own key, which that search covers:
            // the gap is the call test, not a count of 1. The game pushes the laser's pair all the same
            // (ftColl_80077C60's whole-hit branch to ftColl_80078998, plStale_UpdateStaleMovesFromItem, which refuses
            // attack id 1 and a pair its queue holds; doldecomp 2f8eab8, read for S2's roots). The one sign the table
            // can read is the victim's damage: where it is the credited fighter's figure out at the table's factor plus
            // the laser's own, each in float32 within TWO_SHOT_TOLERANCE, the laser's spawn pair is pushed. The laser's
            // figure as blasterPairOn reads a Blaster shot: 3 at its owner's factor for 18 as the queue stood when it
            // was made (it_80272460 to ft_80089228 stales an item's hitbox as its script makes it, read off the decomp,
            // the resolver's note at FOX_LASER_LATE_AGE), 2 at the factor of its 16th frame from then (its script sets
            // the 2 at its frame 18; the 2 lands from the 16th frame after the laser first shows, measured, 204 of 208
            // hits by scripts/probe-laser-damage.mjs, the four others not understood). The credited figure is read at
            // the table's factor on the frame, as meleeFigureFits reads a shooter's, not at his window's making time, a
            // smash at the charge he held (heldChargeScale). Asked of one laser of his, state 0, a Blaster shot of his
            // own (its spawn his and not reflected at birth, its owner never another over LASER_OWNER_LOOKBACK, as
            // blasterPairOn walks it: a reflected laser's figure is rebuilt by its reflector's multiplier), listed the
            // frame before and gone on the frame not by its timer, its pair not in his queue; his field above 0 (a
            // field of 0 says x2094 is empty, so a landing would have turned it); one fighter hurt within
            // VANISHED_PROJECTILE_RADIUS of it, not he, credited to another players slot and not by a Nana (x221F_b5),
            // in no state that scales her damage (held, thrown, captured, DamageIce, an egg, a Kirby's Stone); the
            // shooter not frozen afresh. Its four fires: main walk 2381 f371 (read on 13 Nov 2026 under S2's roots and
            // not built then), 872 f5602, 1683 f5815 and 3906 f331.
            // Asked only with the repeat switches unset: with either set callShows refuses the frames its routes admit,
            // which the clause would then take, widening where those switches should turn it off.
            const laserSum = foxLaserSum() && process.env.SDS_NO_REPEAT_LANDED !== "1" && process.env.SDS_NO_REPEAT_TWO_HIT !== "1" ? foxLaserSumOf(a) : null;
            if (laserSum) {
              const { item, spawn, victim, credited, figure } = laserSum;
              pushes.push({ player: a, moveId: spawn.moveId, key: spawn.instance });
              trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, second: { kind: "shot", spawnId: item.spawnId, typeId: item.typeId, spawnFrame: spawn.frame, moveId: spawn.moveId, key: spawn.instance }, what: `a second hit by a shot, type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}, read by the sum (fox-laser-sum): on P${victim}, beside P${credited}'s ${figure}` });
            }
            continue;
          }
          // A shooter frozen afresh may have landed the move themselves.
          if ((ap.hitlagRemaining ?? 0) > 0 && !((aw.hitlagRemaining ?? 0) > 0 && ap.hitlagRemaining < aw.hitlagRemaining)) continue;
          // The call written (his field turned, or his count changed) or read off the victim's two-hit freeze alone,
          // both standing (callShows' last route). A shot landing with its shooter's last victim x2094 another fighter
          // writes nothing (ftColl_800763C0), so there his field's move says nothing of the shot's, and the item's own
          // pair is pushed whatever it says (plStale_UpdateStaleMovesFromItem, reached through ftColl_80078998 on
          // every item landing, reads neither x2094 nor the field; pl/plstale.c and ft/ftcoll.c, doldecomp 2f8eab8).
          // unwritten-shot: where both stand and his count is not 1, and no gone shot of the field's move is beside,
          // the one gone shot of any move of his that could have been the second hit (shotGoneBeside's `anyMove`).
          // With x2094 empty the landing writes (id, 1), so a count other than 1 standing says x2094 named another
          // fighter; a count of 1 may be (M, 1) over (M, 1), and keeps the field's key alone. Main walk 2194 f1380: a
          // Fox's laser, 3 at 1.00, and a Jigglypuff's late forward aerial, 7 at 0.92, took a Marth together, 9.44,
          // freezing 5 as two hits do; his field stood at 15, count 0, his x2094 his back aerial's victim of f1321, in
          // hitstun through f1381 -- and the block, keyed by 15, found no shot of 15, so his next dash attack was
          // staled a push too stale at f1611 (0.94 where the game's was 0.95; OUTSTANDING.md 7a, "S2's last roots ...
          // -- built"). A shot reflected after it was listed keeps its maker's attack id and instance (Item_80269F14,
          // it/item.c), which the game pushes into the reflector's queue, so no guard is kept for one. Not extended to
          // a field of 1, which callShows does not read, nor of 0, which says he landed nothing since his reset
          // (Fighter_UnkInitReset_80067C98 nulls x2094 with it). Through callShows, so SDS_NO_REPEAT_LANDED=1 and
          // SDS_NO_REPEAT_TWO_HIT=1 turn it off with its route.
          const written = aw.lastAttackLanded !== ap.lastAttackLanded || (ap.currentComboCount ?? 0) !== (aw.currentComboCount ?? 0);
          const anyMove = unwrittenShot() && !written && (ap.currentComboCount ?? 0) !== 1;
          // bounced-needle-shot: a Sheik's needle bounces off one landing in three and stays listed, its state flying
          // to NEEDLE_BOUNCED_STATE, its timer reset (it_2725_Logic109_DmgDealt, it/kinds/itseakneedlethrown.c,
          // doldecomp 2f8eab8) -- and the landing pushed through ftColl_80078998 whatever the needle did after. Asked
          // where no gone shot is beside, only on a written call, and only where the needle's own box, swept over the
          // frame, reached the hurt fighter (itemBoxReached): a stage hit bounces it to state 4 two times in five
          // (itSeakneedlethrown_UnkMotion0_Coll), and so do a clank, a shield, and a hit on a fighter who is
          // invincible, which pushes nothing (its damage-dealt mark is set before ftColl_80077C60's invincibility
          // test). The written call stands for SDS_NO_REPEAT_LANDED: with it set, a call shown by the count alone is
          // no call, and 14 of the 22 fires over every four-player game go with it, main walk 2214 f5489 among them
          // (the review, wf_669c6699-0ee). Main walk 2214 f5489: a Sheik's needle, 3 at 0.83, halved on a Pikachu
          // held by its teammate Ganondorf's Dark Dive, beside the dive's 1 at 0.91, 2.155, credited to the dive; the
          // Sheik's count went 2 to 1 at 18 and the needle bounced, so nothing was pushed for her and her up aerial at
          // f6190 read 0.98 where the game's was 0.99.
          // listed-second-item: a Sheik's Vanish is not destroyed by its landing (itSeakVanish_Logic42_DmgDealt returns
          // false, it/kinds/itseakvanish.c, doldecomp 2f8eab8; listed on after it in the replay), so a landing of it
          // beside another's credited hit shows in neither the gone shots nor a bounce -- and ftColl_80077C60's whole
          // hit, on a fighter neither invincible nor intangible (x1988, x198C, x221D_b6) with its hit2 disabled,
          // pushes it all the same, ftColl_80078998 to plStale_UpdateStaleMovesFromItem (which refuses attack id 1, a
          // pair already queued, and an owner that is no fighter or is the victim), its xD88 and xD8C its owner's 20
          // and instance as it was made (it_8027B0C4 to it_8027B070 at spawn, it/it_279C.c). Asked where neither is
          // beside, on a written call to the Vanish's move, of a Vanish of hers listed on the frame, its hitbox out by
          // its own copy's age, within the resolver's VANISH_REACH of a fighter frozen as by two hits
          // (listedVanishBeside). For a Sheik the written call alone says it: her field is written only by
          // ftColl_8007646C, called only from ftColl_80078998 after its push, and her 355-360 make no hitbox -- the
          // victim and the reach only narrow, and over the native records turned away no written call without a
          // credited victim (445 frames with her call written to 20 beside a Vanish under 13: 443 credited to her, the
          // two fires; the build's review, wf_74ae36ed-e7b, written-scan.mjs). Kept to the Vanish:
          // another item kind, with no window read for it here, could stand for a body hitbox's landing of the same
          // move id, or a pair the game refused (the skeptic of the singles' read, wf_636c9b0e-c63). Main walk 2687
          // f2382: a Marth, crouched, took 30.00 -- a Fox's up smash, 18 at 1.00, credited, and his teammate Sheik's
          // Vanish, made on the frame, 12 at 1.00 -- freezing 6, 18's freeze cut by the crouch; her field turned 14 to
          // 20 and nothing was pushed for her, so her back aerial at f3179 read 0.95 and her dash attack at f3690 0.98
          // where the game's were 0.97 and 0.99.
          const shot =
            shotGoneBeside(a, ap.lastAttackLanded, { bounced: bouncedNeedleShot() && written }) ??
            (anyMove ? shotGoneBeside(a, ap.lastAttackLanded, { anyMove }) : null) ??
            (listedSecondItem() && written ? listedVanishBeside(a, ap.lastAttackLanded) : null) ??
            (turnedBoomerang() && written ? turnedBoomerangBeside(a, ap.lastAttackLanded) : null);
          if (!shot) continue;
          const { item, spawn } = shot;
          pushes.push({ player: a, moveId: spawn.moveId, key: spawn.instance });
          trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, second: { kind: "shot", spawnId: item.spawnId, typeId: item.typeId, spawnFrame: spawn.frame, moveId: spawn.moveId, key: spawn.instance }, what: `a second hit by a shot, type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}${anyMove && spawn.moveId !== ap.lastAttackLanded ? `, unwritten (his field ${ap.lastAttackLanded}, count ${ap.currentComboCount ?? 0})` : ""}${shot.bounced ? ", a needle bounced off its landing" : ""}${shot.listed ? ", a Vanish still listed" : ""}${shot.turned ? ", a boomerang turned home" : ""}` });
        }
      }
      // climbers-both: Popo and Nana each keep their own attack id and instance (x2068, x206C), and every landing of a
      // fighter's hitbox pushes that fighter's own pair into the one queue their player index keeps
      // (plStale_UpdateStaleMovesFromFighter), writing her field beside it (ftColl_800763C0, which no other landing
      // writes; a reset zeroes it, Fighter_UnkInitReset_80067C98): so where both landed on one frame the game pushed
      // both, ~~Popo's first -- each fighter's Fighter_procAttackColl (proc link 13) runs ftColl_80078C70 as the
      // attacker, in the proc list's order, which HSD_GObjProc_QueueProc keeps as the fighters were made, Popo before
      // Nana~~ *(corrected since, 13 Nov 2026, the merge session's review of the singles, C1-2, and read in
      // ftColl_80078C70: each fighter's Fighter_procAttackColl, proc link 13, runs it as the defender, testing the
      // other fighters' hitboxes against it in the fighter list's order, so the pushes go defender by defender, in the
      // proc list's order, which HSD_GObjProc_QueueProc keeps as the fighters were made, and Popo's comes before Nana's
      // where both hit one defender, where his defender comes earlier in the proc list, or where his push is a release
      // made in his Anim, and hers before his where hers is a release in her Anim or her defender comes earlier (the
      // second review); appending hers last, as below, is right on 28 of the 29 fires -- at main walk 2948 f6221 her
      // Squall Hammer on P0 was pushed before his on P3, both move 19, so no factor moved -- and wrong where the moves
      // differ and she hit a defender before his, not built)* (Player_80031AD0; GObj_Create appending among equal
      // priority) (pl/plstale.c, pl/player.c, ft/fighter.c, ft/ftcoll.c, ft/ft_0763.c, baselib/gobjplink.c,
      // baselib/gobjproc.c, doldecomp 2f8eab8, read for the singles' C1 and its review). The victim loop takes one
      // climber's row -- Nana's where Popo did not freeze afresh and she did, where his row is in no move, or where
      // popo-no-landing reads the hit hers -- and the second-hit rule reads the players slot alone and skips a player
      // already pushed, so the second climber's landing went unpushed. Asked where the frame's pushes hold Popo's own
      // pair (his collision state's: the frame's, or the frame before's where he was hurt, knocked into a damage state
      // or sung asleep on it, as the victim loop reads him) and not Nana's, her own call shows a landing of her
      // collision state's move, and his own landing shows too -- his fresh freeze, unhurt, or his own call, or a
      // fighter let go on the frame from the Thrown state his throw of the frame before pairs with (throwPairHolds), he
      // in no damage state on it: a release, which pushes in his Anim ahead of every collision (ftCo_ThrowF_Anim to
      // ftCo_800DDDE4 to ftColl_8007891C, from Fighter_procAnim, link 1): hers is pushed after his. A let-go a hit on
      // the thrown fighter makes knocks him loose into a damage state and pushes nothing of his (ftCo_8008EC90 to
      // ftCo_800DCE34 and ftCo_800DE2F0; the review, main walk 1310 f3065, where his landing showed anyway by his up
      // throw's own hitbox). His fresh freeze may also be the one ftCo_8008EC90 gives a holder as the fighter he holds
      // is hit and kept held, no landing: where his pummel's window is not out the victim loop reads that hit hers
      // already (holderShared, T2); where it is, his pummel is read to have landed on her (an inference), or, spent,
      // its pair stands in the queue and push() refuses it -- main walk 2945 f5100, his pummel landed the frame before
      // (the review). Where his landing does not show his push may be the victim loop's alone, a landing of hers taken
      // for his: where he was hurt and his call is silent, adding hers beside it put a push too many in the queue,
      // three later hits the table had right read wrong (the read's skeptic; its "replace", which drops his push there,
      // is not built: OUTSTANDING.md 7a); and in a throw that let nobody go -- main walk 3083 f3421, his down throw
      // booked for her down smash; walk 2941 f7042, the fighter let go hers, from her own down throw -- the same *(2941
      // f7042 passing since by his pair already queued, as 3071 f6417 among the "replace" frames does:
      // climbers-both-row, below, the second review)*. Her row's pair is her fighter landing's; an item of hers pushes
      // the pair it was made with (plStale_UpdateStaleMovesFromItem), the same where it was made in her state's run, so
      // where she did not freeze afresh unhurt -- no landing of her body -- and an item of hers of that move made under
      // another instance is listed, nothing is pushed; the test sees only what the spawn record marks hers
      // (madeByNana): a puff she made while both climbers stood in their Blizzard is marked Popo's, and an item made
      // and gone inside one frame is never listed (the review). Second-set walk 276 f3945: Popo, holding a fighter,
      // landed his second pummel (52) and Nana her jab (2) on him, 3.73 = 3 x 0.91 + 2 x 1.00 halved, all three
      // freezing 3, the record naming her jab's instance, his own call silent and his freeze the one the shared freeze
      // would give, the sum alone showing his pummel landed; the table pushed the pummel alone, and his jab at f4070
      // read 1.00 where the game's was 0.93, her jab at f4076 0.91 where it was 0.85. The mirror -- his call showing
      // beside her push alone -- did not fire in the read's census and is not built.
      if (climbersBoth()) {
        // The victim loop's row for each climber: the frame before's where hurt, knocked into a damage state, or sung
        // asleep on the frame (hitNow, knockedNow and sungNow, there).
        const hurtOrKnocked = (now, was) =>
          hitDamage(now, was) > 0 ||
          (inRange(now.actionStateId, DAMAGE_STATES) && !inRange(was.actionStateId, DAMAGE_STATES)) ||
          (staleSungAttacker() && now.actionStateId === DAMAGE_SONG && !inRange(was.actionStateId, [297, 299]));
        // And rebounding (climbers-both-row): a swing clanked into ReboundStop or Rebound as it landed is read at the
        // frame before, as T4 reads it there (reboundNow).
        const rowBefore = (now, was) =>
          hurtOrKnocked(now, was) || (climbersBothRow() && reboundSwingPush() && REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId));
        for (const a of game.playerIndices) {
          const pn = frame.players[a]?.post;
          const pw = prev.players[a]?.post;
          const nn = frame.followers?.[a]?.post;
          const nw = prev.followers?.[a]?.post;
          if (!pn || !pw || !nn || !nw) continue;
          const mine = pushes.filter((p) => p.player === a && !p.bookOnly && !p.zero);
          if (!mine.length) continue;
          const keys = new Set(mine.map((p) => p.key));
          // climbers-both-row (SDS_NO_CLIMBERS_BOTH_ROW=1 turns it off): his pair is the one the victim loop pushed, at
          // the row it read him at -- the frame before's where he was hurt, knocked, sung, rebounding or releasing a
          // throw, the frame's where he stood in place -- so it is sought at both rows, the hurt one's first. Main walk
          // 1312 f6454: both climbers' down smashes clanked into ReboundStop (237) as Nana's landed -- Popo's key,
          // sought at his ReboundStop row, was not found, and Nana's row read move 1 -- so her landing went unpushed
          // and three of his later hits (f6580, f7007, f7065) read 0.01 too stale (the merge session's review of the
          // singles, C1-1); the row change mends both.
          const popoRows = climbersBothRow() ? [rowBefore(pn, pw) ? j - 1 : j, rowBefore(pn, pw) ? j : j - 1] : [hurtOrKnocked(pn, pw) ? j - 1 : j];
          const popo = popoRows.map((k) => game.sims.get(`players${a}`)?.byFrame.get(k)).find((row) => row && keys.has(row.instance));
          const nana = game.sims.get(`followers${a}`)?.byFrame.get(rowBefore(nn, nw) ? j - 1 : j);
          if (!popo || !nana || !(nana.moveId > 1)) continue;
          if (keys.has(nana.instance) || !callShows(nn, nw, nana.moveId, "climbers")) continue;
          const popoReleased = game.playerIndices.some((v) => {
            const vb = prev.players[v]?.post;
            const vn = frame.players[v]?.post;
            return v !== a && !!vb && !!vn && THROWN.includes(vb.actionStateId) && !THROWN.includes(vn.actionStateId) && throwPairHolds(vb.actionStateId, pw, false) && !inRange(pn.actionStateId, DAMAGE_STATES);
          });
          // climbers-both-shield (SDS_NO_CLIMBERS_BOTH_SHIELD=1 turns it off): his fresh freeze is no landing where it
          // may be a hit of his on a shield -- ftColl_80076CBC freezes him, his state standing, and pushes nothing -- a
          // fighter within SECOND_HIT_RADIUS of him frozen afresh in a guard state on the frame or in one on the frame
          // before, as the second-hit rule's shield test reads it (the merge session's review of the singles, C1-3;
          // none of the 29 fires).
          // And a Counter's or a Toad's catch, as the rule's counterShield reads it (SHIELD_CATCHES), and a Nana's
          // shield as a player's (the second review of the follow-up, wf_0e1426ac-1a8).
          const besideShield = climbersBothShield() && game.playerIndices.some((p) =>
            ["players", "followers"].some((g) => {
              const q = frame[g]?.[p]?.post;
              const qw = prev[g]?.[p]?.post;
              if (p === a || !q || Math.hypot(q.positionX - pn.positionX, q.positionY - pn.positionY) > SECOND_HIT_RADIUS) return false;
              return (
                (frozeFresh(p, g) && inRange(q.actionStateId, GUARD)) ||
                inRange(qw?.actionStateId ?? -1, GUARD) ||
                (secondHitCounterShield() && caughtOnSpecialShield(game.sims.get(`${g}${p}`)?.byFrame.get(j)?.name, qw?.actionStateId, q.actionStateId))
              );
            }),
          );
          // His pair already queued, which push() refuses: his push adds nothing whether he landed or not, so hers
          // cannot be a push too many (climbers-both-row; 1312 f6454, his down smash of f6448 booked again for her
          // landing; and the two the trace over every Ice Climbers game found passing by this test alone, older main
          // walks 2941 f7042, Nana's down throw letting go as his forward throw's pair stood queued, and 3071 f6417,
          // both climbers' down smashes with his already queued).
          const table = game.tables.get(a);
          const popoQueued = climbersBothRow() && table.moves.some((m, i) => m === popo.moveId && table.keys[i] === popo.instance);
          // A rebound's freeze is a clank's, landing or not, so where he rebounded on the frame his freeze says
          // nothing: his call, a release or his pair queued must show his landing. At 1312 f6454 his 7 is his unstaled
          // 12's, P2 on his hit list since f6448 -- a clank -- and only his pair queued lets hers in (the second
          // review, wf_0e1426ac-1a8; before climbers-both-row the key test refused it, his row read at ReboundStop).
          const popoRebounded = climbersBothRow() && reboundSwingPush() && REBOUND_STATES.includes(pn.actionStateId) && !REBOUND_STATES.includes(pw.actionStateId);
          if (!(frozeFresh(a) && !besideShield && !popoRebounded) && !callShows(pn, pw, popo.moveId, "climbers") && !popoReleased && !popoQueued) continue;
          const body = frozeFresh(a, "followers");
          const otherRun = [...(prev.items ?? []), ...(frame.items ?? [])].some((item) => {
            const spawn = item?.owner === a ? game.spawns.get(item.spawnId) : null;
            return !!spawn?.nana && spawn.moveId === nana.moveId && spawn.instance !== nana.instance;
          });
          if (!body && otherRun) {
            trace?.({ frame: j, victim: null, group: "followers", attacker: a, damage: 0, what: `climbers-both stood aside: Nana's call of move ${nana.moveId} with no fresh freeze, an item of hers of it made under another instance listed` });
            continue;
          }
          pushes.push({ player: a, moveId: nana.moveId, key: nana.instance });
          trace?.({ frame: j, victim: null, group: "followers", attacker: a, damage: 0, what: `climbers-both: Nana's landing beside Popo's push, state ${nana.state} move ${nana.moveId} instance ${nana.instance}${body ? "" : " (no fresh freeze of hers)"}` });
        }
      }
    }
    for (const { player, moveId, key, bookOnly, anim } of pushes) if (!bookOnly) push(game, player, moveId, key, j, !!anim);
    game.tableThrough = j;
  }

  function ensure(game, frames, frameNumber) {
    if (game.building) return game.tableThrough >= frameNumber - 1 && game.simsThrough >= frameNumber;
    game.building = true;
    try {
      while (game.tableThrough < frameNumber - 1) {
        const j = game.tableThrough + 1;
        if (game.simsThrough < j) advanceSims(game, frames, j);
        landHits(game, frames, j);
      }
      if (game.simsThrough < frameNumber) advanceSims(game, frames, frameNumber);
    } finally {
      game.building = false;
    }
    return true;
  }

  // The table as it stood before anything on this frame. A game can be walked
  // more than once (each stats computer walks it), so this reads the history
  // rather than the table as it stands now.
  function tableBefore(table, frameNumber) {
    const history = table.history;
    let lo = 0;
    let hi = history.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (history[mid].frame < frameNumber) lo = mid;
      else hi = mid - 1;
    }
    return history[lo];
  }

  // Two Fox Blaster shots on victim v on frame j (FOX_LASER_ITEM, above, has the reading): { credit, shots }
  // -- the older shot's owner, and the pair, each { owner, made, damage, kind: "listed" with its spawnId, or "unseen" } --
  // or null. Reads the table before frame j, so it is asked once the simulator has been walked to j.
  function blasterPairOn(game, frames, j, v) {
    const frame = frames[j];
    const prev = frames[j - 1];
    const now = frame?.players?.[v]?.post;
    const was = prev?.players?.[v]?.post;
    if (!now || !was) return null;
    // Not frozen afresh, as resolveAttacker's freshHitlag reads a freeze, nor for a hit the countdown hides
    // (hiddenFreeze, as its victimFroze reads one); not held, nor thrown the frame before.
    if (now.hitlagRemaining != null && now.hitlagRemaining > 0 && !(was.hitlagRemaining != null && now.hitlagRemaining === was.hitlagRemaining - 1)) return null;
    if (inRange(was.actionStateId, HELD) || inRange(now.actionStateId, HELD) || THROWN.includes(was.actionStateId)) return null;
    const damage = hitDamage(now, was);
    if (!(damage > 0.001) || hiddenFreeze(now, was, damage)) return null;
    const present = new Set((frame.items ?? []).map((it) => it?.spawnId));
    const previous = new Set((prev.items ?? []).map((it) => it?.spawnId));
    // A Fox laser first listed on the frame but by a Fox at his own Loop's shot frame -- a shot reflected inside the
    // frame it was made, under its reflector, or a throw's -- refuses every unseen shot (the comment at FOX_LASER_ITEM).
    const strayLaser = (frame.items ?? []).some(
      (it) =>
        it?.typeId === FOX_LASER_ITEM &&
        !previous.has(it.spawnId) &&
        !(game.names.get(it.owner) === "Fox" && (blasterFiresOn("Fox", frame.players?.[it.owner]?.post, true) || blasterFiresOn("Fox", prev.players?.[it.owner]?.post, false))),
    );
    const shots = [];
    for (const item of prev.items ?? []) {
      if (item?.typeId !== FOX_LASER_ITEM || item.owner === v || present.has(item.spawnId)) continue;
      if (item.expirationTimer <= LASER_EXPIRY_THRESHOLD) continue;
      if (Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) > TWO_SHOT_LASER_RADIUS) continue;
      let handed = false;
      for (let t = j - 2; t >= j - LASER_OWNER_LOOKBACK && !handed; t--) {
        const earlier = frames[t]?.items?.find((it) => it.spawnId === item.spawnId);
        if (!earlier) break;
        handed = earlier.owner !== item.owner;
      }
      if (handed) continue;
      const spawn = game.spawns.get(item.spawnId);
      if (!spawn || spawn.owner !== item.owner || spawn.moveId !== BLASTER_MOVE || !game.tables.has(item.owner)) continue;
      const late = j - spawn.frame >= FOX_LASER_LATE_AGE;
      const f = staleFactor(tableBefore(game.tables.get(item.owner), Math.min(late ? spawn.frame + FOX_LASER_LATE_AGE : spawn.frame, j)), BLASTER_MOVE);
      shots.push({ owner: item.owner, made: spawn.frame, damage: Math.fround((late ? FOX_LASER_LATE_DAMAGE : FOX_LASER_DAMAGE) * f), kind: "listed", spawnId: item.spawnId });
    }
    for (const s of strayLaser ? [] : game.playerIndices) {
      if (s === v || game.names.get(s) !== "Fox" || !game.tables.has(s)) continue;
      const shooter = frame.players?.[s]?.post;
      if (!shooter || !blasterFiresOn("Fox", shooter, true)) continue;
      if ((now.positionX - shooter.positionX) * (shooter.facingDirection ?? 0) < 0) continue;
      if (Math.hypot(shooter.positionX - now.positionX, shooter.positionY - now.positionY) > FIRING_RADIUS) continue;
      if ((frame.items ?? []).some((it) => it?.typeId === FOX_LASER_ITEM && it.owner === s && !previous.has(it.spawnId))) continue;
      const f = staleFactor(tableBefore(game.tables.get(s), j), BLASTER_MOVE);
      shots.push({ owner: s, made: j, damage: Math.fround(FOX_LASER_DAMAGE * f), kind: "unseen" });
    }
    if (shots.length < 2 || shots.some((s) => Math.abs(s.damage - damage) <= TWO_SHOT_TOLERANCE)) return null;
    const pairs = [];
    for (let a = 0; a < shots.length; a++)
      for (let b = a + 1; b < shots.length; b++) if (Math.abs(shots[a].damage + shots[b].damage - damage) <= TWO_SHOT_TOLERANCE) pairs.push([shots[a], shots[b]]);
    if (pairs.length !== 1) return null;
    const [x, y] = pairs[0];
    const older = x.made < y.made ? x : y.made < x.made ? y : x.owner === y.owner ? x : null;
    return older ? { credit: older.owner, shots: pairs[0] } : null;
  }

  return {
    /**
     * The stale factor a hitbox of this player's move would carry on this frame:
     * the table as it stood before the frame's hits, or, with beforeOwnAttack,
     * before this player's current attack first landed (a hitbox that already
     * hit one player deals a second what it dealt the first). null if unknown.
     * Unlike tableBefore's history, the record beforeOwnAttack reads (beforePush)
     * is not kept by frame: resetTable replaces it at the player's death, so asked
     * on a simulator walked past their next death it falls back on the table
     * before the frame, which holds the attack's own push (OUTSTANDING.md 3, "The
     * older replays' harness takes every hit", its "Where the stale table's walk
     * order lives", 31 Oct 2026). *Every push's record and every reset's frame
     * are kept by frame as well (`records`, `resets`), with the reading off too,
     * unread; with it on -- built as an experiment on 31 Oct 2026, the default
     * since 1 Nov 2026, SDS_NO_STALE_RECORDS_BY_FRAME=1 turning it off and
     * leaving beforePush's read above -- the read takes the instance's latest
     * record made before frameNumber unless a reset falls after it, at or before
     * frameNumber -- what the simulator reads walked exactly to the frame, however
     * far it has been walked (resetTable has the reading and its measurement).*
     */
    factor(frames, frameNumber, playerIndices, characterByIndex, playerIndex, moveId, { beforeOwnAttack = false, stateFrame = frameNumber, group = "players" } = {}) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = game.tables.get(playerIndex);
      if (beforeOwnAttack && recordsByFrame()) {
        const at = game.sims.get(`${group}${playerIndex}`)?.byFrame.get(stateFrame);
        const list = at ? table.records.get(at.instance) : null;
        let earlier = null;
        for (let i = (list?.length ?? 0) - 1; i >= 0 && !earlier; i--) if (list[i].frame < frameNumber) earlier = list[i];
        if (earlier && !table.resets.some((r) => r > earlier.frame && r <= frameNumber)) return staleFactor(earlier, moveId);
      } else if (beforeOwnAttack) {
        const at = game.sims.get(`${group}${playerIndex}`)?.byFrame.get(stateFrame);
        const earlier = at ? table.beforePush.get(at.instance) : null;
        if (earlier && earlier.frame < frameNumber) return staleFactor(earlier, moveId);
      }
      return staleFactor(tableBefore(table, frameNumber), moveId);
    },
    /** The table's factor for this move as it stood before anything on frame spawnFrame (a projectile's damage is fixed when it appears). */
    factorAt(frames, spawnFrame, frameNumber, playerIndices, characterByIndex, playerIndex, moveId) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      return staleFactor(tableBefore(game.tables.get(playerIndex), Math.min(spawnFrame, frameNumber)), moveId);
    },
    /**
     * The factor a climber's hitbox of this move carries where it was made on madeFrame and lands on frameNumber, and
     * the other climber -- the other slot of the player's, Nana's for a Popo's and his for hers -- pushed in between:
     * the table as it stood before madeFrame, with, for a Nana's (group "followers"), Popo's pushes made in his Anim on
     * madeFrame applied first, his throw release running before her script (climber-made, above). Null with the
     * reading off, for a madeFrame not below frameNumber, or where no push of the other slot's key lies in [madeFrame,
     * frameNumber) -- there the table before the hit's frame holds no push the hitbox did not see from her side, and
     * factor() reads it. With `always` (making-time, src/resolveAttacker.mjs; SDS_NO_MAKING_TIME=1), any fighter's: the
     * table before madeFrame, a Nana's with Popo's Anim pushes of that frame folded in first, whatever pushed between,
     * for any madeFrame below frameNumber -- the making-time factor of a hit made on madeFrame. A push of the other
     * slot's on madeFrame is counted between for a Popo's window, made in his
     * Anim ahead of hers, and for a Nana's only where it is not one of Popo's Anim pushes. Not read: a Nana's window
     * made on frameNumber itself beside his Anim release there, which the walk to frameNumber - 1 has not pushed; and a
     * window made on entry to a state from Fighter_procInput (link 3), after both Anims -- every Ice Climbers window
     * starts on its script's frame 3 or later, made in Anim (the making-time read's skeptic); neither met. The gate
     * reads climber-instances' keys: with SDS_NO_CLIMBER_INSTANCES=1 a Nana's melee landing is pushed under Popo's
     * instance, so a Popo window never passes it and a Nana window passes on her own landings -- an ablation's
     * reading only, the factor still the table before the making (the build's review, inferred).
     */
    madeFactor(frames, madeFrame, frameNumber, playerIndices, characterByIndex, playerIndex, moveId, { group = "players", always = false } = {}) {
      if (!(always || climberMade()) || !(madeFrame < frameNumber)) return null;
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = game.tables.get(playerIndex);
      const other = group === "followers" ? "players" : "followers";
      const ofOther = (p) => game.keyGroup.get(p.key) === other;
      let lo = 0;
      let hi = table.pushes.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (table.pushes[mid].frame < madeFrame) lo = mid + 1;
        else hi = mid;
      }
      const onMade = [];
      let between = false;
      for (let i = lo; i < table.pushes.length && table.pushes[i].frame < frameNumber; i++) {
        const p = table.pushes[i];
        if (!ofOther(p)) continue;
        if (group === "followers" && p.frame === madeFrame && p.anim) onMade.push(p);
        else between = true;
      }
      if (!between && !always) return null;
      const before = tableBefore(table, madeFrame);
      if (!onMade.length) return staleFactor(before, moveId);
      // Popo's Anim pushes on madeFrame, in order, on a copy: each was pushed (push() logs no refusal), so none was in
      // the queue before the frame.
      const moves = [...before.moves];
      let index = before.index;
      for (const p of onMade) {
        moves[index] = p.moveId;
        index = index === 9 ? 0 : index + 1;
      }
      return staleFactor({ moves, index }, moveId);
    },
    /** The move ids in a player's table before this frame, most recent first (for probes). */
    recent(frames, frameNumber, playerIndices, characterByIndex, playerIndex) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = tableBefore(game.tables.get(playerIndex), frameNumber);
      const out = [];
      let j = table.index !== 0 ? table.index - 1 : 9;
      for (let i = 0; i < 9 && table.moves[j] !== 0; i++, j = j !== 0 ? j - 1 : 9) out.push(table.moves[j]);
      return out;
    },
    /**
     * A player's ten slots before this frame, { moves, keys }, or null (for probes: scripts/probe-stale-misses.mjs
     * reads whether a hit's (move, key) pair stood in the queue, which push() above refuses as
     * plStale_UpdateStaleMovesFromItem refuses it, pl/plstale.c at 2f8eab8). The keys are null unless the simulator was
     * made with keepKeys (above), which the history keeps for it since 13 Nov 2026: 136 B an entry, 0.013 to 0.033
     * entries a frame (OUTSTANDING.md 7a, "The probe names a second hit by the table's own push — built"). Nothing here
     * reads them.
     */
    slotsBefore(frames, frameNumber, playerIndices, characterByIndex, playerIndex) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const before = tableBefore(game.tables.get(playerIndex), frameNumber);
      return { moves: [...before.moves], keys: before.keys ? [...before.keys] : null };
    },
    /** The projectile's spawn record: { frame, owner, instance, moveId, thrown, nana, drop? }, or null. */
    spawnOf(frames, frameNumber, playerIndices, characterByIndex, spawnId) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.spawns.get(spawnId) ?? null;
    },
    /**
     * The frames before frameNumber on which the table booked a landing of this item on this fighter -- by lastHitBy
     * and the projectile pick (projectileOf), so as good as those are: two of one owner's items beside a victim can
     * swap -- or null where the table is being built.
     */
    landingsOf(frames, frameNumber, playerIndices, characterByIndex, spawnId, victim, group = "players") {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return (game.itemLandings.get(spawnId)?.get(`${group}${victim}`) ?? []).filter((t) => t < frameNumber);
    },
    /** Two Fox Blaster shots on a player on this frame (blasterPairOn): { credit, shots }, or null. */
    twoBlasterShots(frames, frameNumber, playerIndices, characterByIndex, victimIndex) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return blasterPairOn(game, frames, frameNumber, victimIndex);
    },
    /** The move id of a player's attack on a frame, as the simulator tracks it. */
    moveAt(frames, frameNumber, playerIndices, characterByIndex, playerIndex, group = "players") {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.sims.get(`${group}${playerIndex}`)?.byFrame.get(frameNumber)?.moveId ?? null;
    },
    /**
     * The pushes the table made for the landings on a fighter on a frame, [{ attacker, moveId }] -- empty where it made
     * none; a repeat of an instance already in the table, and a move id 1 that push() then passes over, both listed; a
     * landing the table reads as pushing nothing -- a thrown item, an item let go in a move of id 1, a phantom's half of a
     * live move 1 -- not listed at all -- or null
     * where the table is being built and has not reached the frame. The game writes its attacker's lastAttackLanded
     * beside its own push, where it writes one (CLAUDE.md, "`lastAttackLanded` moves on a landing, but not on every
     * one"), so a push this table makes as the game made it carries that move; where it reads the landing wrong it does
     * not -- an attacker clanked into ReboundStop on the frame its hit lands is booked as move id 1, and a Sheik's
     * needle lying still can be booked for a throw's release (src/doublesKnockouts.mjs, landingMoveOf, which reads this
     * for a KO's move, killMoveOf, and since 9 Nov 2026 for a doubles punish's and combo's move entry, entryMoveOf)
     * *-- passed over since 8 Nov 2026 where it was listed the frame before (stillNeedle, above; SDS_NO_STILL_NEEDLE=1
     * restores it): the four KOs it cost, a release and three trades, book their own moves*. *Since 9 Nov 2026 the reader
     * reads the clanked swing off the frame before where this books move id 1 for it (landingMoveOf's rebound reading),
     * and the table's other misreadings of a landing the entries met are recorded, not built (OUTSTANDING.md 7a, "The
     * KO reading's residue in the entries, read", T1-T6).* *Built since 10 Nov 2026 in the parts 7a's "The stale table's
     * misreadings the entries met, built: T1-T6" names: with T4 (reboundSwingPush) the table books the clanked swing
     * itself in the melee branch, so the reader's rebound reading should not fire -- inferred from the two tests' shapes,
     * not measured; a move-1 booking from another branch beside a rebound would still reach it -- and the move id 1 above
     * is what SDS_NO_REBOUND_SWING_PUSH=1 books.*
     * Building it as far as the frame asked walks every frame before it, so asked for a late frame of a game whose
     * table the resolver never needed -- one the attack-instance record answers -- it builds the whole table then.
     */
    bookedOn(frames, frameNumber, playerIndices, characterByIndex, victim, group = "players") {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber + 1)) return null;
      return game.bookings.get(`${frameNumber}:${group}${victim}`) ?? [];
    },
  };
}
