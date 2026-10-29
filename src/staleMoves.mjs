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
// again within a state (ft_800892A0): the jabs, rapid jab and down tilt, and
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
// in 21 with a new one every time (.cache/restart-counters.mjs).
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
//   move when the freeze it lands in began.
// - The second of two hits on one fighter on one frame: both land in full and
//   both push (ftColl_80076ED8 runs ftColl_8007891C for each), though the record
//   names one. Read as an attacker frozen fresh by nobody's named hit beside a
//   fighter frozen fresh with somebody else's -- not beside a shield, this frame
//   or the one before (a shield hit freezes without pushing, ftColl_80076CBC),
//   and not frozen by a phantom of somebody else's landing on them.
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
import { selectIdOnFrame, settingsCharacters } from "./replayFlags.mjs";
import { hitDamage } from "./magnifyingGlass.mjs";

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
import { getMoveHitFrameWindows, getPummelHitFrame } from "./framedata.mjs";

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
const DAMAGE_STATES = [0x4b, 0x5b];
const CARGO_THROWING = [361, 368];
// Marth's and Roy's Dancing Blade: every swing after the first is entered with x21EC set to
// ftMs_SpecialS_80137A68, which Fighter_ChangeMotionState runs -- ft_800892A0, a new attack instance
// (ftmarsspecials.c) -- though the move id stays 19.
const DANCING_BLADE_SWINGS = new Set([350, 351, 352, 353, 354, 355, 356, 357, 359, 360, 361, 362, 363, 364, 365, 366]);
// A projectile beside the victim the frame before; one that vanished on the
// hit (a laser, a needle) can have been a frame's flight further off.
const PROJECTILE_RADIUS = 25;
const VANISHED_PROJECTILE_RADIUS = 60;
// Items pulled out and thrown, whose hit carries the throw's move id — 1 —
// rather than the move that made them: whatever Peach pulls from the ground
// (a turnip, or a Bob-omb) and the bombs Link and Young Link pull out.
const THROWN_ITEM_TYPES = new Set([99]);
// Items that are a character's weapon rather than anything it fires, never
// the projectile that hit: Fox's and Falco's Blasters and Link's and Young
// Link's bows (It_Kind_Fox_Blaster, _Falco_Blaster, _Link_Bow, _CLink_Bow in the
// decomp's item kinds, ~~18 below the ids the replays record~~ *numbered as the replays
// record them, it/forward.h at 79b13a3*). A Fox's Blaster
// sat beside the player his lasers were hitting for 120 frames, and taken for
// the projectile, every laser counted as the same one.
const WEAPON_ITEM_TYPES = new Set([74, 75, 76, 77]);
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
const PULLING_MOVES = { Peach: [21], Link: [21], "Young Link": [21] };
// How far back from a projectile's first frame to look for the move that made
// it: a laser can first show up after its owner has left the Blaster.
const SPAWN_LOOKBACK = 5;
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const stalePushes = () => process.env.SDS_NO_STALE_PUSHES !== "1";
const stalePhantom = stalePushes;
const staleSecondHit = stalePushes;
const GUARD = [0xb2, 0xb6]; // GuardOn to GuardReflect; 0xb7 on are the downed states
const REBOUND_STATES = [0xed, 0xee];
const SECOND_HIT_RADIUS = 40;
// A shot landing as its shooter freezes on a shield (where the table pushes, below). SDS_NO_STALE_SHIELD_SHOT=1 turns
// it off.
const staleShieldShot = () => process.env.SDS_NO_STALE_SHIELD_SHOT !== "1";
// A shot as the second of two hits on one fighter on one frame (where the table pushes, below). SDS_NO_STALE_SECOND_SHOT=1
// turns it off.
const staleSecondShot = () => process.env.SDS_NO_STALE_SECOND_SHOT !== "1";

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
// set's 20261022T193546 f4972); three older broken hits, which nothing scores, answered by the same player; nothing
// anywhere turned wrong or open. With resolveViaHiddenPuff, nine open hits more, which neither answers alone. The three
// guards the review of 29 Oct 2026 put on the hit reading (above) were made after that measurement; with them, the
// defaults (.cache/full-rxd against .cache/full-rx28, every answer compared) moved five right answers more onto exact
// damage over the older replays, the same player each -- 20230111T143019 f4352, 20230111T144448 f5262, and
// 20230111T154331 f10632, f10888 and f10961, by Nana's frame chosen by her own hit (re-run with that alone reverted,
// .cache/debug/rv/, each goes back to move timing) -- and changed no outcome; her freeze's guard moved nothing. Not
// read: both climbers landing on one frame push once here, where the game pushes twice; Nana's throw releases, phantoms
// and second hits are still read off Popo; a puff made while both climbers are in their Blizzard is Popo's (which
// climber's counter made it, 16 + 5n as a block's is 7, is not read); a Nana's own hit on someone's shield, beside a
// hit of Popo's that does not freeze him, still swaps his push for hers, the limit resolveAttacker's connectedThisFrame
// has (the review's note); and the fresh freeze is a proxy -- 20220327T005428 f6787's 1.84 = 2 x 0.92 and
// 20210225T145012 f5218's 8.46 = 9 x 0.94 say one push where it makes two, and f6787 is one of the six above.
// SDS_NO_CLIMBER_INSTANCES=1 turns it off.
const climberInstances = () => process.env.SDS_NO_CLIMBER_INSTANCES !== "1";
const ICE_SHOT_ITEM = 106;
const ICE_SHOT_STATES = [341, 342];
const ICE_SHOT_MADE_ON = 7;
const BLIZZARD_ITEM = 107;
const BLIZZARD_MOVE = 21;
// Whether a climbers slot's item, first showing on frame j, is Nana's (climberInstances, above).
function madeByNana(game, frame, item, j) {
  if (!climberInstances() || !game.sims.has(`followers${item.owner}`)) return false;
  if (item.typeId === ICE_SHOT_ITEM) {
    const nana = frame?.followers?.[item.owner]?.post;
    return !!nana && ICE_SHOT_STATES.includes(nana.actionStateId) && Math.abs((nana.actionStateCounter ?? -1) - ICE_SHOT_MADE_ON) < 0.01;
  }
  if (item.typeId === BLIZZARD_ITEM) {
    const popo = game.sims.get(`players${item.owner}`)?.byFrame.get(j);
    const nana = game.sims.get(`followers${item.owner}`).byFrame.get(j);
    return nana?.moveId === BLIZZARD_MOVE && popo?.moveId !== BLIZZARD_MOVE;
  }
  return false;
}

// Moves whose code calls ft_800892A0: a new attack instance when the state's
// counter starts over.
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
export function moveIdOf(characterName, state) {
  if (state < 341) return moveData.common[state] ?? null;
  return moveData.characters[characterName]?.[state] ?? null;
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
const BREATH_START_STATES = [341, 344];
const FLAMES_A_INSTANCE = 12;
function renewsOnRestart(characterName, state, moveId, prevCounter) {
  if (breathInstance() && characterName === "Bowser" && moveId === 18) return false;
  if (RENEWING_COMMON_MOVES.has(moveId) || RENEWING_MOVES[characterName]?.includes(moveId)) return true;
  const loops = state < 341 ? moveData.loopStates?.common : moveData.loopStates?.characters?.[characterName];
  if (loops?.includes(state)) return false;
  const total = state === 217 ? getPummelHitFrame(characterName)?.totalFrames : getMoveHitFrameWindows(characterName, state)[0]?.totalFrames;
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

/**
 * A stale-move simulator whose broken hits are attributed by resolveBroken(frame,
 * victimIndex, playerIndices, characterByIndex, frames, frameNumber), which
 * returns { index } or null. Each simulator keeps its own per-game state.
 */
export function createStaleMoves(resolveBroken, { trace = null } = {}) {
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
      sims: new Map(), // group+player -> { state, counter, moveId, instance, dead, byFrame: Map(frame -> { instance, moveId }) }
      tables: new Map(playerIndices.map((p) => [p, { ...emptyTable(), history: [{ frame: -Infinity, moves: new Array(10).fill(0), index: 0 }], beforePush: new Map() }])),
      spawns: new Map(), // item spawn id -> { frame, owner, instance, moveId }
      bombHits: new Map(), // Samus bomb spawn id -> Map of `${group}${victim}:pre` or `:boom` credited -> its frame (bombPick)
      bombBoom: new Map(), // Samus bomb spawn id -> the first frame it shows in state 3 (bombPick)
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
      const settingsName = game.names.get(p);
      for (const group of ["players", "followers"]) {
        const post = frame?.[group]?.[p]?.post;
        if (!post) continue;
        const key = `${group}${p}`;
        let sim = game.sims.get(key);
        if (!sim) {
          sim = { state: -1, counter: 0, moveId: 1, instance: 0, dead: false, byFrame: new Map() };
          game.sims.set(key, sim);
        }
        // The character this frame records (see the header); a follower is Nana, who never changes.
        let name = settingsName;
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
          const swing = stalePushes() && changed && (name === "Marth" || name === "Roy") && DANCING_BLADE_SWINGS.has(state);
          if (restarted || moveId === 1 || moveId !== sim.moveId || swing) sim.instance = ++game.counter;
          sim.moveId = moveId;
        }
        if (breathInstance() && changed && name === "Bowser" && BREATH_START_STATES.includes(state)) sim.flames = 0;
        sim.state = state;
        sim.counter = counter;
        sim.byFrame.set(j, { instance: sim.instance, moveId: sim.moveId, state, name });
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
      const byFrame = game.sims.get(`${madeByNana(game, frame, item, j) ? "followers" : "players"}${item.owner}`)?.byFrame;
      let owner = byFrame?.get(j);
      for (let back = 1; owner && owner.moveId === 1 && back <= SPAWN_LOOKBACK; back++) {
        const earlier = byFrame.get(j - back);
        if (earlier && earlier.moveId !== 1) owner = earlier;
      }
      if (!owner) continue;
      const pulled = !!PULLING_MOVES[owner.name]?.includes(owner.moveId);
      game.spawns.set(item.spawnId, { frame: j, owner: item.owner, instance: owner.instance, moveId: owner.moveId, thrown: pulled || THROWN_ITEM_TYPES.has(item.typeId) });
      // The first flame of every twelve, made with the breath's instance, then a new one (breathInstance, above).
      if (breathInstance() && item.typeId === KOOPA_FLAME_ITEM && owner.name === "Bowser") {
        const sim = game.sims.get(`players${item.owner}`);
        if (sim) {
          if ((sim.flames ?? 0) % FLAMES_A_INSTANCE === 0) sim.instance = ++game.counter;
          sim.flames = (sim.flames ?? 0) + 1;
        }
      }
    }
    game.simsThrough = j;
  }

  function resetTable(game, p, j) {
    const table = game.tables.get(p);
    Object.assign(table, emptyTable());
    table.beforePush = new Map();
    table.history.push({ frame: j, moves: [...table.moves], index: table.index });
  }

  function push(game, p, moveId, key, j) {
    if (moveId === 1 || moveId === null) return;
    const table = game.tables.get(p);
    for (let i = 0; i < 10; i++) if (moveId === table.moves[i] && key === table.keys[i]) return;
    table.beforePush.set(key, { frame: j, moves: [...table.moves], index: table.index });
    table.moves[table.index] = moveId;
    table.keys[table.index] = key;
    table.index = table.index === 9 ? 0 : table.index + 1;
    table.history.push({ frame: j, moves: [...table.moves], index: table.index });
  }

  // Phase 2 of a frame: the hits that landed on it, pushed once all are known
  // (every hitbox on the frame was made before any of them landed).
  function landHits(game, frames, j) {
    const frame = frames[j];
    const prev = frames[j - 1];
    const pushes = [];
    if (frame?.players && prev?.players) {
      const present = new Set((frame.items ?? []).map((item) => item?.spawnId));
      const previous = new Set((prev.items ?? []).map((item) => item?.spawnId));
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
      for (const v of game.playerIndices) {
        for (const group of ["players", "followers"]) {
          const post = frame[group]?.[v]?.post;
          const before = prev[group]?.[v]?.post;
          if (!post || !before || !(hitDamage(post, before) > 0.0001)) continue;
          const freshFreeze = (post.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0 && post.hitlagRemaining < before.hitlagRemaining);
          const raw = post.lastHitBy;
          let attacker = game.playerIndices.includes(raw) && !(raw === v && group === "players") ? raw : null;
          // The projectile that hit: one its owner lost on this frame, nearest
          // the victim, or else one beside them — still there, or fired on this
          // very frame.
          const projectileOf = (owner) => {
            let best = null;
            let bestScore = Infinity;
            const consider = (item, dist, vanished) => {
              if (item?.owner == null || item.owner === v || (owner !== null && item.owner !== owner) || WEAPON_ITEM_TYPES.has(item.typeId) || PROP_ITEM_TYPES.has(item.typeId)) return;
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
                if (credited?.has(`${group}${v}:${bombBoomsNow(item) ? "boom" : "pre"}`)) return;
                if (item.state === SAMUS_BOMB_EXPLODING && j - (game.bombBoom.get(item.spawnId) ?? j) >= SAMUS_BOMB_HITBOX_FRAMES) return;
                const touchedOn = credited?.get(`${group}${v}:pre`);
                freshBomb = item.state === SAMUS_BOMB_EXPLODING && (!previous.has(item.spawnId) || (touchedOn != null && game.bombBoom.get(item.spawnId) === touchedOn));
              }
              if (dist > (vanished ? VANISHED_PROJECTILE_RADIUS : PROJECTILE_RADIUS)) return;
              const score = (vanished || freshBomb ? 0 : 1000) + dist;
              if (score < bestScore) {
                bestScore = score;
                best = item;
              }
            };
            for (const item of prev.items ?? []) consider(item, Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY), !present.has(item.spawnId));
            for (const item of frame.items ?? []) {
              if (previous.has(item.spawnId)) continue;
              consider(item, Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY), false);
            }
            return best;
          };
          const cargoRelease = stalePushes() && inRange(before.actionStateId, CARGO_THROWN) && attacker !== null && inRange(prev.players[attacker]?.post?.actionStateId ?? -1, CARGO_THROWING) && game.sims.get(`players${attacker}`)?.byFrame.get(j - 1)?.name === "Donkey Kong";
          const throwRelease = (THROWN.includes(before.actionStateId) && attacker !== null && inRange(prev.players[attacker]?.post?.actionStateId ?? -1, THROWING)) || cargoRelease;
          const note = (what) => trace?.({ frame: j, victim: v, group, attacker, damage: hitDamage(post, before), what });
          // A shooter mid-move, facing the victim and close enough for what they
          // fired on this frame to have hit on it (see FIRING_MOVES).
          const firing = (p) => {
            const shooter = frame.players[p]?.post;
            if (!shooter || Math.hypot(shooter.positionX - post.positionX, shooter.positionY - post.positionY) > FIRING_RADIUS) return null;
            if ((post.positionX - shooter.positionX) * (shooter.facingDirection ?? 0) < 0) return null;
            for (const t of [j, j - 1]) {
              const at = game.sims.get(`players${p}`)?.byFrame.get(t);
              if (at && FIRING_MOVES[at.name]?.includes(at.moveId)) return at;
            }
            return null;
          };
          if (attacker === null) {
            const someoneFroze = game.playerIndices.some((p) => p !== v && frozeFresh(p));
            const someoneFiring = game.playerIndices.some((p) => p !== v && firing(p));
            if (group !== "players" || !(freshFreeze || someoneFroze || someoneFiring || projectileOf(null))) {
              note("broken, no sign of a hit");
              continue;
            }
            attacker = resolveBroken?.(frame, v, game.playerIndices, game.characterByIndex, frames, j)?.index ?? null;
            if (attacker === null || attacker === v) {
              note("broken, unresolved");
              continue;
            }
          }
          const attackerFroze = frozeFresh(attacker);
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
            Math.hypot(frame.players[attacker].post.positionX - post.positionX, frame.players[attacker].post.positionY - post.positionY) > SECOND_HIT_RADIUS &&
            game.playerIndices.some((q) => {
              if (q === attacker || q === v) return false;
              const qp = frame.players[q]?.post;
              const qw = prev.players[q]?.post;
              const ap = frame.players[attacker].post;
              return !!qp && !!qw && inRange(qp.actionStateId, GUARD) && (qp.hitlagRemaining ?? 0) > 0 && !((qw.hitlagRemaining ?? 0) > 0 && qp.hitlagRemaining < qw.hitlagRemaining) && !(hitDamage(qp, qw) > 0) && Math.hypot(qp.positionX - ap.positionX, qp.positionY - ap.positionY) <= SECOND_HIT_RADIUS;
            });
          const item = attackerFroze && !shieldShot ? null : projectileOf(attacker);
          if (item) {
            // A Samus bomb's credit, booked under its state the frame before -- its touch, or its explosion -- or as its
            // explosion where its timer ran out then (bombBoomsNow), with the frame it was first booked on (bombPick).
            if (bombPick() && item.typeId === SAMUS_BOMB_ITEM) {
              if (!game.bombHits.has(item.spawnId)) game.bombHits.set(item.spawnId, new Map());
              const key = `${group}${v}:${previous.has(item.spawnId) && bombBoomsNow(item) ? "boom" : "pre"}`;
              if (!game.bombHits.get(item.spawnId).has(key)) game.bombHits.get(item.spawnId).set(key, j);
            }
            const spawn = game.spawns.get(item.spawnId);
            if (spawn && !spawn.thrown) pushes.push({ player: attacker, moveId: spawn.moveId, key: spawn.instance });
            note(spawn ? `projectile type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}${spawn.thrown ? " (thrown item, no push)" : ""}` : `projectile type ${item.typeId} with no spawn record`);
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
          const shooterHit = hitDamage(frame.players[attacker]?.post, prev.players[attacker]?.post) > 0;
          const frozenVictimShot = stalePushes() && freshFreeze && !shooterHit && !!shooterNow && (shooterNow.moveId === 1 || !!FIRING_MOVES[shooterNow.name]?.includes(shooterNow.moveId));
          const shot = attackerFroze || throwRelease || (freshFreeze && !frozenVictimShot) ? null : firing(attacker);
          if (shot) {
            pushes.push({ player: attacker, moveId: shot.moveId, key: shot.instance });
            note(`unseen projectile, shooter in state ${shot.state} move ${shot.moveId} instance ${shot.instance}`);
            continue;
          }
          // A hit shows as the victim freezing, or the attacker (a Shine landing
          // on a victim still frozen from the hit before resets their freeze to
          // what it was counting down to), or a throw letting go.
          if (!(freshFreeze || attackerFroze || throwRelease)) {
            // A phantom's half, landing on a fighter already frozen: ftColl_8007BE3C pushes it as it
            // lands, by the attacker it stored when the phantom connected -- which was when the
            // freeze it lands in began.
            if (stalePhantom() && (before.hitlagRemaining ?? 0) > 0) {
              let start = j - 1;
              for (; start > game.first; start--) {
                const cur = frames[start]?.[group]?.[v]?.post;
                const pre = frames[start - 1]?.[group]?.[v]?.post;
                if (!cur || !pre) break;
                if ((cur.hitlagRemaining ?? 0) > 0 && !((pre.hitlagRemaining ?? 0) > 0 && cur.hitlagRemaining < pre.hitlagRemaining)) break;
              }
              const hitThen = hitDamage(frames[start]?.players[attacker]?.post, frames[start - 1]?.players[attacker]?.post) > 0;
              const then = game.sims.get(`players${attacker}`)?.byFrame.get(hitThen ? start - 1 : start);
              if (then) pushes.push({ player: attacker, moveId: then.moveId, key: then.instance });
              note(then ? `a phantom's half, its freeze from f${start}: state ${then.state} move ${then.moveId} instance ${then.instance}` : "a phantom's half, no state");
              continue;
            }
            // A fighter held, shouldered, thrown or in a command grab's capture, taking damage its
            // captor's record names without a freeze: a release -- a Kirby's spit (CaptureWaitKirby to
            // ThrownKirbyStar, 10.00), a Falcon's or Ganondorf's up special on the fighter it caught, a
            // holder's transfer -- which pushes as a throw does (ftCo_Thrown.c). The captor's move from
            // the frame before; a grab's, move id 1, never stales.
            if (stalePushes() && CAPTURED.some((range) => inRange(before.actionStateId, range))) {
              const then = game.sims.get(`players${attacker}`)?.byFrame.get(j - 1);
              if (then) pushes.push({ player: attacker, moveId: then.moveId, key: then.instance });
              note(then ? `a captured fighter's release, captor state ${then.state} move ${then.moveId} instance ${then.instance}` : "a captured fighter's release, no state");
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
          const knockedNow = stalePushes() && !!attackerNow && !!attackerBefore && inRange(attackerNow.actionStateId, DAMAGE_STATES) && !inRange(attackerBefore.actionStateId, DAMAGE_STATES);
          const hitNow = !!attackerNow && !!attackerBefore && (hitDamage(attackerNow, attackerBefore) > 0 || knockedNow);
          let at = game.sims.get(`players${attacker}`)?.byFrame.get(throwRelease || hitNow ? j - 1 : j);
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
          if (nana && !attackerFroze && nanaOwnFreeze && frozeFresh(attacker, "followers")) {
            const hers = nana.get(j);
            if (hers && hers.moveId !== 1) at = hers;
          } else if (nana && (!at || at.moveId === 1)) {
            const hers = nana.get(nanaHit ? j - 1 : j);
            if (hers && hers.moveId !== 1) at = hers;
          }
          if (at) pushes.push({ player: attacker, moveId: at.moveId, key: at.instance });
          note(at ? `melee state ${at.state} move ${at.moveId} instance ${at.instance}${attackerFroze ? "" : " (attacker not frozen)"}${hitNow ? " (attacker hit too)" : ""}` : "melee, no state");
        }
      }
      // The second of two hits on one fighter on one frame: the record names only the hit with the
      // most knockback (ftColl_8007A06C), but both landed in full and both pushed (ftColl_80076ED8).
      // It shows as an attacker frozen fresh by a hit of their own that nobody's record names, beside
      // a fighter frozen fresh with damage the record credits to somebody else -- and nobody beside
      // them frozen in a shield, which freezes an attacker without pushing (ftColl_80076CBC).
      if (staleSecondHit()) {
        const freshWith = (p, hurt) => {
          const now = frame.players[p]?.post;
          const was = prev.players[p]?.post;
          return !!now && !!was && (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && hitDamage(now, was) > 0 === hurt;
        };
        for (const a of game.playerIndices) {
          if (!frozeFresh(a) || pushes.some((p) => p.player === a)) continue;
          const ap = frame.players[a].post;
          const near = game.playerIndices.filter((p) => {
            const q = frame.players[p]?.post;
            return p !== a && !!q && Math.hypot(q.positionX - ap.positionX, q.positionY - ap.positionY) <= SECOND_HIT_RADIUS;
          });
          // A shield on the frame before counts: a Fox's Shine refroze on a shield in its stun as somebody
          // else's hit broke through it, and pushed nothing.
          if (near.some((p) => (freshWith(p, false) && inRange(frame.players[p].post.actionStateId, GUARD)) || inRange(prev.players[p]?.post?.actionStateId ?? -1, GUARD))) continue;
          if (!near.some((p) => freshWith(p, true) && frame.players[p].post.lastHitBy !== a)) continue;
          // Frozen with no damage by a phantom of somebody else's, whose half lands on them as the
          // freeze runs out: a Sheik mid forward aerial froze 5 that way and took 12.00 at its end, and
          // her aerial never pushed.
          let phantomed = false;
          for (let t = j + 1; t <= j + (ap.hitlagRemaining ?? 0) + 1 && !phantomed; t++) {
            // The game can end inside the look ahead, and hitDamage reads both posts.
            const later = frames[t]?.players[a]?.post;
            const earlier = frames[t - 1]?.players[a]?.post;
            if (!later || !earlier) break;
            phantomed = hitDamage(later, earlier) > 0;
          }
          if (phantomed) continue;
          const at = game.sims.get(`players${a}`)?.byFrame.get(j);
          if (!at || at.moveId === 1) continue;
          pushes.push({ player: a, moveId: at.moveId, key: at.instance });
          trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `a second hit, state ${at.state} move ${at.moveId} instance ${at.instance}` });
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
      if (staleSecondShot()) {
        for (const a of game.playerIndices) {
          if (pushes.some((p) => p.player === a)) continue;
          const ap = frame.players[a]?.post;
          const aw = prev.players[a]?.post;
          if (!ap || !aw || ap.lastAttackLanded === aw.lastAttackLanded || !(ap.lastAttackLanded > 1)) continue;
          // A shooter frozen afresh may have landed the move themselves.
          if ((ap.hitlagRemaining ?? 0) > 0 && !((aw.hitlagRemaining ?? 0) > 0 && ap.hitlagRemaining < aw.hitlagRemaining)) continue;
          for (const item of prev.items ?? []) {
            if (item?.owner !== a || present.has(item.spawnId) || WEAPON_ITEM_TYPES.has(item.typeId) || PROP_ITEM_TYPES.has(item.typeId)) continue;
            const spawn = game.spawns.get(item.spawnId);
            if (!spawn || spawn.thrown || spawn.moveId !== ap.lastAttackLanded) continue;
            const beside = game.playerIndices.some((v) => {
              const now = frame.players[v]?.post;
              const was = prev.players[v]?.post;
              return v !== a && !!now && !!was && hitDamage(now, was) > 0 && now.lastHitBy !== a && Math.hypot(item.positionX - was.positionX, item.positionY - was.positionY) <= VANISHED_PROJECTILE_RADIUS;
            });
            if (!beside) continue;
            pushes.push({ player: a, moveId: spawn.moveId, key: spawn.instance });
            trace?.({ frame: j, victim: null, group: "players", attacker: a, damage: 0, what: `a second hit by a shot, type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}` });
            break;
          }
        }
      }
    }
    for (const { player, moveId, key } of pushes) push(game, player, moveId, key, j);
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

  return {
    /**
     * The stale factor a hitbox of this player's move would carry on this frame:
     * the table as it stood before the frame's hits, or, with beforeOwnAttack,
     * before this player's current attack first landed (a hitbox that already
     * hit one player deals a second what it dealt the first). null if unknown.
     */
    factor(frames, frameNumber, playerIndices, characterByIndex, playerIndex, moveId, { beforeOwnAttack = false, stateFrame = frameNumber, group = "players" } = {}) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = game.tables.get(playerIndex);
      if (beforeOwnAttack) {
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
    /** The projectile's spawn record: { frame, owner, instance, moveId }, or null. */
    spawnOf(frames, frameNumber, playerIndices, characterByIndex, spawnId) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.spawns.get(spawnId) ?? null;
    },
    /** The move id of a player's attack on a frame, as the simulator tracks it. */
    moveAt(frames, frameNumber, playerIndices, characterByIndex, playerIndex, group = "players") {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.sims.get(`${group}${playerIndex}`)?.byFrame.get(frameNumber)?.moveId ?? null;
    },
  };
}
