// SPDX-License-Identifier: LGPL-3.0-or-later
//
// A fighter's four hitbox slots, run frame by frame as the game runs them, for one thing the slots can do that no move
// table shows: Ness's yo-yo switching slot 0 back on after its own script cleared it, so that it stays live through
// every state after, carrying whatever a later script writes into it -- the yo-yo glitch, read off the source, not off
// any wiki (the residue investigation of 31 Oct 2026, .cache/debug/inv3-result.json, element 1, and its verifier).
//
// What the game does, read off doldecomp/melee master 598987c (the working copies in .cache/debug/inv3-f5657-decomp/src
// and .cache/debug/inv3-f5657-frames):
//   - Fighter_ChangeMotionState (ft/fighter.c) clears the slots (ftColl_8007AFF8: every slot off, x2219_b3 cleared) only
//     where its flags argument lacks Ft_MF_SkipHit and x2219_b3 is set. The motion-state table's flag word does not feed
//     the test (it goes to ft_800895E0): the Ness's ftNs_MF_* words are named only in ftness.c's table, and the common
//     ftCo_MF_Run and ftCo_MF_Down, two that carry Ft_MF_SkipHit, only in ftmotionstates.c and ftCommon/forward.h. The
//     changes a Ness can make that pass Ft_MF_SkipHit, read off the source (TRANSITIONS, below): PK Thunder 2's swap
//     between the ground and the air, 361 and 365 (FTNESS_JIBAKU_COLL_FLAG, ftnessspecialhi.c); the hammer's states
//     among themselves (307-313: ftCo_800C54C4); and the parasol's opening into its fall, 144 into 145 or 146
//     (ftCo_ItemParasolOpen_Anim) -- found by a GitHub code search for Ft_MF_SkipHit (46 files at 598987c, some of them
//     for Ft_MF_SkipHitStun), which GitHub does not promise is complete. The parasol's two were found by the review of
//     the build (.cache/debug/b3-review-linger), which the first reading here had missed.
//   - A script's create (ftAction_8007121C, ft/ftaction.c) into a slot that is off, or holds another hit group, switches
//     it on, sets x2219_b3 and gives it the victim list of another live slot of its group, or an empty one
//     (ftColl_800768A0, lbColl_80008440); into a live slot of the same group it only writes the figures,
//     the damage staled by the fighter's x2068_attackID as the command runs (ftColl_8007ABD0, ft/ftcoll.c). A create
//     flagged ignore_thrown_fighters is skipped outright on a fighter whose x1064_thrownHitbox has no owner
//     (ftAction_800715EC). The commands, and the frame each runs on, are src/data/hitbox-slots.json's
//     (scripts/read-hitbox-slots.mjs), in the counter convention src/data/framedata-disc.json's windows are written in.
//   - A state entered with an anim_start (ChangeMotionState's ftAction_80073354, the skip table ftAction_803C07AC) runs
//     its script up to that frame with every hitbox command skipped and its variables still set: Ness's charge states
//     from 12 and his releases from 13 (ftNs_AttackHi4Charge_Enter, _Release_Enter, ftnessattackhi4.c, and the down
//     smash's in ftnessattacklw4.c), each Enter then running the next frame of the script itself (ftAnim_8006EBA4), so
//     that these begin on a counter one past their start; and PK Flash's releases, 350 and 354, from the frame the hold
//     is on (ftNs_SpecialNRelease_Anim, ftnessspecialn.c). A state entered with Ft_MF_UpdateCmd runs its script up to
//     its start through ftAction_8007349C instead, which skips every fighter command, variables too. Ft_MF_UpdateCmd is
//     a flag of its own: PK Thunder 2's swap passes it with Ft_MF_SkipHit, the hammer's changes too; PK Thunder's other
//     swaps (361 into 364 on a wall among them), PK Flash's and PSI Magnet's pass it alone, each from the frame the state
//     left was on (ftCommon_GroundToAirStateChange and _AirToGroundStateChange, ftCommon/inlines.h, pass
//     fp->cur_anim_frame). Of those states only 361's and 365's scripts touch a slot (src/data/hitbox-slots.json lists
//     none of 348-360, 362-364 or 366-376), so only theirs change anything here; the rest are listed so that the flags
//     are the source's, as the review of the build asked. An anim_start passed anywhere else is not read.
//   - The yo-yo's deal_dmg_cb, ftNs_AttackHi4_YoyoStartTimedRehit, set by every yo-yo state's Enter, sets its rehit timer
//     to ext_attr +0xB4, 30 off the disc. Fighter_procCollResolve (fighter.c) runs deal_dmg_cb only in its branch on
//     dmg.x1914, the most the fighter's hits dealt on the frame (raised in ftcoll.c as each lands), which it reaches only
//     where none of the branches before it ran -- on the damage taken, on dmg.x18a0, on x19A4 (the one that runs
//     shield_hit_cb) and on dmg.int_value. The field names are the decompilers'; what x18a0 and int_value hold (a
//     phantom hit, a shield or a clank, the investigation's reading) is inferred, not checked. [Superseded in part, 31
//     Oct 2026: int_value is the clank's own whole damage, written nonzero only by updateClankDamage (ftcoll.c at
//     doldecomp/melee 598987c; fighter.c only zeroes it), checked against a Marth's Rebound rate (body-let-go's notes
//     in resolveAttacker.mjs's resolveViaTransferFrame); what x18a0 holds is still inferred.] The arming below reads
//     the frame's hits for it (landedOnSomebody). The yo-yo states' anim callbacks (342-344 in ftnessattackhi4.c,
//     345-347 through ftNs_AttackHi4_YoyoCheckTimedRehit in ftnessattacklw4.c) count it down once a frame while
//     cmd_vars[0] is 0, and at 0 empty slot 0's victim list (lbColl_80008440) and switch it on (lbColl_80008434), with
//     no word of x2219_b3. ftNs_AttackHi4_Enter and ftNs_AttackLw4_Enter zero the timer and cmd_vars before the state
//     begins; the charge and release states carry both on.
//   - The up smash's release script (subaction 296) clears every slot on its frame 32 and sets cmd_vars[0] to 1 only on
//     38; the down smash's (298) clears on 32 and again on 44, where it sets cmd_vars[0]. So a countdown that ends on
//     the release's counter 32-37 switches slot 0 back on after the clear, x2219_b3 off: no state change clears it, a
//     later create into it of the same group re-figures it, and it lasts until a script clears it, a respawn
//     (Fighter_Spawn calls ftColl_8007AFF8, fighter.c), or a create into another slot sets x2219_b3 and the state changes.
//     Its victim list, emptied as it revives, is not emptied by a re-figure (ftAction_8007121C calls ftColl_800768A0 only
//     where it switches a slot on or changes its group), and a fighter's hit on a fighter records its victim with no
//     rehit timer (lbColl_80008688 sets one only for its types 2, 4, 5, 7 and 8, and ftcoll.c passes 0 or 1): so through
//     an episode the slot lands on each fighter once -- read off the source, what else might empty a list not searched
//     for, and not modelled here (the rule's comment in resolveAttacker.mjs has what the hits say of it).
//   - Fighter_procAnim (fighter.c) runs the frame's script (ftAnim_8006EBA4) and then anim_cb, and runs neither while the
//     fighter is frozen (x2219_b5: set as a freeze begins, cleared through Fighter_8006D10C as Fighter_procHitlag runs
//     the countdown out -- its meaning the call sites' and the frames', the verifier's): on a replay, a frame whose
//     hitlag the frame before was more than 1 (a counter standing still at hitlag 3, 2 and 1 and moving on at 0, as
//     resolveAttacker.mjs's counterOneFrameOn reads it). A state changed by an interrupt (input_cb, run in
//     procInput), a landing or a hit changes after procAnim (the procs' order, Fighter_Create: procHitlag, procAnim,
//     procInput, procUpdate, procMap, the attack collision, procCollResolve), so the old state's script and anim
//     callback have run for the frame first.
//   - A charged release re-figures slot 0 as it begins (ftNs_AttackHi4_YoyoSetChargeDamage, YoyoApplyDamage): its damage
//     times (ext_attr +0xB0 x 0.003906 - 1) x (frames charged / +0xAC) + 1, passed to ftColl_8007ABD0 as a whole
//     number (its u32 argument) and staled again; the frames charged are smash_attrs.x2118, zeroed by
//     ftNs_AttackHi4_YoyoApplySmash and counted by ftCo_800DEF38 (ft/ft_0DF0.c) in procAnim while its state is 4. Its
//     state 4 is not SmashState_Release, so ftCo_800DEEB8 scales nothing.
//   - A fighter being thrown plays the thrower's own animation and script (ChangeMotionState's arg3: the thrower's x24
//     and ftData_80085CD8), and so may a command grab's captive (not read): the slots are not known through those
//     states, and this marks them unknown until they are next cleared -- by a script's clear, a respawn, or a state
//     change after a create of the fighter's own has set x2219_b3.
//
// Order within a frame, as the game runs it: the script and anim callback before the frame's hits are checked; a state
// change the frame's hit causes after them. lingeringSlotOn reads the slots as they stood when the hits were checked.
//
// Not modelled, and why: the yo-yo's own position (accessory4_cb puts slot 0 at the yo-yo while a yo-yo state lasts) and
// ftNs_AttackHi4_YoyoThink_IsRemove, read as never true (the verifier read it true only where the yo-yo cannot be made);
// a fighter's size (ftCo_CalcYScaledKnockback on a scaled fighter's damage); a charged smash's own creates, which
// ftCo_800DEEB8 scales at SmashState_Release (the bat's forward smash); a slot's victim list; a state change that happens
// before procAnim on its frame (a post-hitlag callback's); and a step of a state left on the frame, taken as the step
// before it (a rate other than 1 read a frame late). A replay without hitlag (before Slippi 3.8.0) is not run at all.
//
// Checked in scratch, not by the harness (.cache/debug/b3-linger/convention.mjs, every Ness game of both sets, the
// record masked): of the 3,318 hits a Ness landed from a state whose script touches a slot -- he froze afresh unhurt, a
// victim whose lastHitBy names him froze afresh -- a slot this has on at the frame carries the damage, staled as it was
// made, on 3,251. Every window boundary holds on the counters the hits land on: PK Thunder 2's 25 on 0-8 and its 20 from
// 9 (37 and 39 hits), the down aerial's 12 on 20-28 (468, none on 19 or 29), the dash attack's one-frame 5 on 8 and 4s on
// 15 and 22 (50 and 194, every one on its frame) -- so the counter convention is the windows' own, measured. Of the 67
// the slots do not carry, 44 are the bat's forward smash dealing more than any of its slots, as a charge would (above),
// and the other 23, read off the list and not each checked, a sum of two hits on one frame, a held victim's half or a
// stale factor a push off the rebuilt table's; none is a hit outside its window. And the hits outside every state's own
// windows are the lingering ones: Dash's 25 on counter 3, EscapeAir's 12 on 48, the release's 6 on 35 (after its clear).
//
// The arming, counted in scratch (.cache/debug/b3-linger/arming-tests.mjs, every Ness game of both sets): on 118 frames a
// Ness in a yo-yo state froze afresh unhurt beside a fighter hurt and frozen afresh. A hurt fighter's lastHitBy names him
// on 113; on 4 none does but one reads 6, no port, each a fighter held or thrown taking the yo-yo's figure halved
// (20230111T152643 f4271: a ThrownB victim's 2.00, the charge's 4); on 1 every one names another port (20220701T212924
// f965). The first build here took the 113 alone, as the census had, and so missed a revival: the review of the build
// (.cache/debug/b3-review-linger/arm-variants.mjs) found that taking a lastHitBy of no port too adds 20230111T152643's, on
// the release's counter 37, and that not reading lastHitBy at all, which would arm on f965 as well, makes no revival
// more. landedOnSomebody takes a lastHitBy naming the Ness or no port of the game.
//
// Built once per frames object and checked each time it is asked: both harnesses mask the scored row's lastHitBy (to 6)
// for the one call that resolves it, so a build made inside that call reads one frame as masked. The first build here
// was cached as it stood: built with 20220607T182427 f4800's lastHitBy masked (the review's mask-order.mjs), it lost that
// game's episode for every later call -- which did not happen in the harness, no game's first open row being an
// arming frame (the review's arming.mjs). Every lastHitBy the arming read is kept with the build, and a build whose reads no
// longer stand is run again (simulationOf), so the slots are what the frames say as they are asked, as production
// reads them. A frame's own arming changes nothing on that frame (the timer is armed after its hits are checked), so a
// read masked by the call asking cannot change that call's answer.
import slotData from "./data/hitbox-slots.json" with { type: "json" };
import { hitDamage } from "./magnifyingGlass.mjs";
import { moveIdOf } from "./staleMoves.mjs";

const YOYO_STATES = new Set([342, 343, 344, 345, 346, 347]);
const YOYO_STARTS = new Set([342, 345]); // AttackHi4, AttackLw4: their Enter zeroes the timer and cmd_vars
const YOYO_CHARGES = new Set([343, 346]);
const YOYO_RELEASES = new Set([344, 347]);
// ChangeMotionState's anim_start, where an Enter passes one without Ft_MF_UpdateCmd (the header): a frame, or "entry"
// for the counter the state begins on -- PK Flash's releases, entered from the hold's anim callback at its
// fp->cur_anim_frame (ftnessspecialn.c at 598987c).
const ANIM_START = { Ness: { 343: 12, 344: 13, 346: 12, 347: 13, 350: "entry", 354: "entry" } };
// ChangeMotionState's flags argument where a change passes Ft_MF_SkipHit or Ft_MF_UpdateCmd: [from, to, flags], read
// off doldecomp/melee master 598987c.
const SKIP_HIT = 1;
const UPDATE_CMD = 2;
const TRANSITIONS = {
  // The parasol's opening into its fall as the opening's animation ends (ftCo_ItemParasolOpen_Anim): ftCo_800CF280 into
  // ItemParasolFall, and ftCo_800CF3C8 into ItemParasolFallSpecial where the opening began from FallSpecial, each
  // Ft_MF_SkipHit | Ft_MF_SkipParasol (ftCo_ItemParasolOpen.c, ftCo_ItemParasolFall.c, ftCo_ItemParasolFallSpecial.c;
  // the states 144-146 in ftCommon/forward.h).
  common: [[144, 145, SKIP_HIT], [144, 146, SKIP_HIT]],
  Ness: [
    // PK Thunder 2's swap between the ground and the air (FTNESS_JIBAKU_COLL_FLAG, ftnessspecialhi.c).
    [361, 365, SKIP_HIT | UPDATE_CMD], [365, 361, SKIP_HIT | UPDATE_CMD],
    // Ft_MF_UpdateCmd alone, each made by the Coll callback ftness.c's table gives the state: PK Thunder's other swaps,
    // and 361 into 364 on a wall (FTNESS_SPECIALHI_COLL_FLAG, ftnessspecialhi.c); PK Flash's, its hold and its release
    // both swapping into the other side's hold (FTNESS_SPECIALN_COLL_FLAG, ftnessspecialn.c); PSI Magnet's
    // (FTNESS_SPECIALLW_COLL_FLAG and _END_FLAG, ftnessspeciallw.c). None of their scripts touches a slot.
    [358, 362, UPDATE_CMD], [362, 358, UPDATE_CMD], [359, 363, UPDATE_CMD], [363, 359, UPDATE_CMD],
    [360, 364, UPDATE_CMD], [364, 360, UPDATE_CMD], [361, 364, UPDATE_CMD],
    [348, 352, UPDATE_CMD], [352, 348, UPDATE_CMD], [349, 353, UPDATE_CMD], [350, 353, UPDATE_CMD],
    [353, 349, UPDATE_CMD], [354, 349, UPDATE_CMD], [351, 355, UPDATE_CMD], [355, 351, UPDATE_CMD],
    [367, 372, UPDATE_CMD], [372, 367, UPDATE_CMD], [368, 373, UPDATE_CMD], [373, 368, UPDATE_CMD],
    [369, 374, UPDATE_CMD], [374, 369, UPDATE_CMD], [370, 375, UPDATE_CMD], [375, 370, UPDATE_CMD],
    [371, 376, UPDATE_CMD], [376, 371, UPDATE_CMD],
  ],
};
// The hammer's states, ftCo_MS_HammerWait .. HammerLanding (ftCommon/forward.h). Every one is entered with
// ftCo_800C54C4's flags, Ft_MF_SkipHit | Ft_MF_UpdateCmd where ftCo_800C53E4 finds fp->motion_id -- the state being left,
// read before ChangeMotionState writes the new one -- among them, and none otherwise (ftCo_HammerWait.c and the six other
// ftCo_Hammer*.c files at 598987c): so a change from one of them into another, which is what transitionFlags tests. The
// review of the build read the flags as conditional on more than that; ftCo_800C53E4 tests the state left and nothing else.
const HAMMER_STATES = [307, 313];
// The dead states, Sleep and Rebirth (ftCo_MS_DeadDown .. Rebirth, 0-12): Fighter_Spawn clears every slot before
// Rebirth, and nothing in the states before it lands a hit, so the slots are cleared as they begin.
const RESPAWN_LAST = 12;
const DAMAGE_FLY = [87, 91]; // DamageFlyHi .. DamageFlyRoll, whose scripts make the thrown body's hitbox
// A thrown fighter's states, which take the thrower as ChangeMotionState's arg3 (ThrownF .. ThrownLwWomen, a Donkey
// Kong's cargo throws, the command throws), and the captures and shouldered states beside them, which may: the
// common motion-state enum (ftCommon/forward.h at 598987c).
const THROWN_STATES = new Set([239, 240, 241, 242, 243, 271, 272, 273, 274, 281, 282, 286, 287, 290, 291, 292, 303, 304, 330, 339]);
const FOREIGN_RANGES = [[239, 243], [266, 292], [300, 304], [327, 339]];
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const foreignScript = (state) => FOREIGN_RANGES.some((r) => inRange(state, r));
// ftNs_AttackHi4_YoyoApplyDamage's constant, as the decomp writes it.
const CHARGE_UNIT = Math.fround(0.0039059999398887157);

function freshFreeze(now, before) {
  if (!now || now.hitlagRemaining == null || !(now.hitlagRemaining > 0)) return false;
  return !(before && before.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1);
}

// Did this fighter land a hit on somebody on this frame, as deal_dmg_cb would see it: a fighter -- a player or a
// follower, a Nana -- took damage, freezing afresh, whose lastHitBy names this fighter or no port of the game (`ports`):
// a fighter held or thrown when the yo-yo struck them showed 6 on all 4 such frames (the header's arming). Each lastHitBy
// read is pushed onto `reads`, [frame, group, index, value], for simulationOf to check the build against.
function landedOnSomebody(frames, frameNumber, idx, ports, reads) {
  for (const group of ["players", "followers"]) {
    for (const [key, entry] of Object.entries(frames[frameNumber]?.[group] ?? {})) {
      const v = Number(key);
      if (group === "players" && v === idx) continue;
      const a = entry?.post;
      const b = frames[frameNumber - 1]?.[group]?.[v]?.post;
      if (!a || !b || !(hitDamage(a, b) > 0.001) || !freshFreeze(a, b)) continue;
      reads.push([frameNumber, group, v, a.lastHitBy]);
      if (a.lastHitBy === idx || !ports.has(a.lastHitBy)) return true;
    }
  }
  return false;
}

function figureOf(command) {
  const { frame, op, ...figure } = command;
  return figure;
}

function copySlots(slots) {
  return slots.map((s) => ({ on: s.on, group: s.group, figure: s.figure, made: s.made }));
}

// One fighter's slots over a game: every change, as the hits saw them, and the episodes in which slot 0 was live with
// x2219_b3 off.
function simulate(frames, idx, characterName) {
  const data = slotData.characters[characterName];
  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  const post = (k) => frames[k]?.players?.[idx]?.post;
  // The game's ports, every player index a frame lists (a frame may lack one: 20220607T182427 lists three on 168 of its
  // 7,735), and the lastHitBy reads the arming takes (landedOnSomebody).
  const ports = new Set();
  for (const k of keys) for (const key of Object.keys(frames[k]?.players ?? {})) ports.add(Number(key));
  const reads = [];
  const rehitRate = Math.trunc(data.attributes.yoyoRehitRate);
  const chargeLength = Math.fround(data.attributes.yoyoChargeDuration);
  const chargeMul = Math.fround(Math.fround(Math.fround(data.attributes.yoyoDamageMul) * CHARGE_UNIT) - 1);
  const commandsOf = (state) => {
    const sub = data.states[state];
    return sub == null ? [] : data.subactions[sub]?.commands ?? [];
  };
  const transitions = [...TRANSITIONS.common, ...(TRANSITIONS[characterName] ?? [])];
  const transitionFlags = (from, to) => {
    let flags = 0;
    for (const [a, b, f] of transitions) if (a === from && b === to) flags |= f;
    if (from != null && inRange(from, HAMMER_STATES) && inRange(to, HAMMER_STATES)) flags |= SKIP_HIT | UPDATE_CMD;
    return flags;
  };

  const slots = [0, 1, 2, 3].map(() => ({ on: false, group: 0, figure: null, made: null }));
  let b3 = false;
  let var0 = 0;
  let timer = 0;
  let charge = null; // { frames } from a charge's start to its release
  let owner = false; // x1064_thrownHitbox has an owner: a thrown body
  let unknown = false;
  let version = 0;
  let why = null; // what last turned slot 0's lingering off
  const changes = [];
  const episodes = [];
  let episode = null;

  const clearAll = (reason) => {
    for (const s of slots) s.on = false;
    b3 = false;
    unknown = false;
    why = reason;
    version++;
  };
  const apply = (command, frameNumber, state) => {
    const s = command.slot != null ? slots[command.slot] : null;
    if (command.op === "create") {
      if (!s || (command.ignoreThrownFighters && !owner)) return;
      if (!s.on || s.group !== command.group) {
        s.on = true;
        s.group = command.group;
        b3 = true;
        why = `a create into slot ${command.slot} (x2219_b3 set)`;
      }
      s.figure = figureOf(command);
      s.made = { frame: frameNumber, state, counter: command.frame, moveId: moveIdOf(characterName, state), charge: null };
    } else if (command.op === "damage") {
      if (!s?.figure) return;
      s.figure = { ...s.figure, damage: command.damage };
      s.made = { frame: frameNumber, state, counter: command.frame, moveId: moveIdOf(characterName, state), charge: null };
    } else if (command.op === "size") {
      if (!s?.figure) return;
      s.figure = { ...s.figure, size: command.size };
    } else if (command.op === "remove") {
      if (!s) return;
      s.on = false;
      why = `slot ${command.slot} removed`;
    } else if (command.op === "clear") {
      clearAll("a script's clear");
    } else if (command.op === "var") {
      if (command.index === 0) var0 = command.value;
      return;
    }
    version++;
  };
  // The commands of a state that run after `from` and by `to`.
  const run = (state, from, to, frameNumber) => {
    if (unknown && foreignScript(state)) return;
    for (const command of commandsOf(state)) if (command.frame > from && command.frame <= to) apply(command, frameNumber, state);
  };
  // anim_cb: the yo-yo's rehit countdown.
  const animCallback = (state, frameNumber, counter) => {
    if (!YOYO_STATES.has(state) || var0 !== 0 || !(timer > 0)) return;
    timer--;
    if (timer !== 0) return;
    const wasOn = slots[0].on;
    slots[0].on = true;
    version++;
    if (!wasOn && !b3 && !unknown && !episode) episode = { revival: { frame: frameNumber, state, counter, figure: slots[0].figure, made: slots[0].made }, start: frameNumber, end: null, endWhy: null, figures: [] };
  };
  const enter = (p, q, frameNumber) => {
    const state = p.actionStateId;
    const from = q?.actionStateId ?? null;
    const counter = p.actionStateCounter;
    const flags = transitionFlags(from, state);
    if (YOYO_STARTS.has(state)) {
      var0 = 0;
      timer = 0;
      charge = null;
    }
    if (state <= RESPAWN_LAST) clearAll("a respawn");
    else if (!(flags & SKIP_HIT) && b3) clearAll("a state change with x2219_b3 set");
    const ownerWas = owner;
    owner = THROWN_STATES.has(state) || (inRange(state, DAMAGE_FLY) && ownerWas && THROWN_STATES.has(from));
    if (foreignScript(state)) {
      unknown = true;
      why = "another fighter's script";
      version++;
      return;
    }
    if (YOYO_CHARGES.has(state)) charge = { frames: 0 };
    else if (!YOYO_STATES.has(state)) charge = null;
    const start = ANIM_START[characterName]?.[state];
    const animStart = start === "entry" ? counter : start;
    const updateCmd = (flags & UPDATE_CMD) !== 0;
    for (const command of commandsOf(state)) {
      if (command.frame > counter) break;
      if (updateCmd) continue;
      if (animStart != null && command.frame <= animStart && command.op !== "var") continue;
      apply(command, frameNumber, state);
    }
    if (YOYO_RELEASES.has(state) && charge && charge.frames > 0 && slots[0].on && slots[0].figure) {
      slots[0].made = { ...slots[0].made, charge: { frames: charge.frames, length: chargeLength, mul: chargeMul } };
      version++;
    }
  };
  let pushed = -1;
  const record = (frameNumber, snapshot) => {
    if (snapshot.version !== pushed) {
      changes.push({ frame: frameNumber, slots: snapshot.slots, b3: snapshot.b3, unknown: snapshot.unknown });
      pushed = snapshot.version;
    }
    const lingering = snapshot.slots[0].on && !snapshot.b3 && !snapshot.unknown;
    if (!episode) return;
    if (!lingering) {
      episode.end = frameNumber;
      episode.endWhy = snapshot.why;
      episodes.push(episode);
      episode = null;
      return;
    }
    const last = episode.figures[episode.figures.length - 1];
    if (!last || last.made !== snapshot.slots[0].made) episode.figures.push({ from: frameNumber, figure: snapshot.slots[0].figure, made: snapshot.slots[0].made });
  };
  const snapshot = () => ({ version, slots: copySlots(slots), b3, unknown, why });

  let prevKey = null;
  let lastStep = 1;
  for (const k of keys) {
    const p = post(k);
    if (!p || p.actionStateId == null) {
      prevKey = null;
      continue;
    }
    if (p.hitlagRemaining == null) return null;
    const q = prevKey === k - 1 ? post(k - 1) : null;
    if (!q) {
      // As the fighter appears: every slot off (Fighter_Spawn), then the state as entered.
      clearAll("a respawn");
      enter(p, null, k);
      record(k, snapshot());
      prevKey = k;
      lastStep = 1;
      continue;
    }
    const frozen = (q.hitlagRemaining ?? 0) > 1;
    const sameState = p.actionStateId === q.actionStateId;
    const changed = !sameState || p.actionStateCounter < q.actionStateCounter - 1e-4;
    if (!frozen) {
      const to = changed ? q.actionStateCounter + lastStep : p.actionStateCounter;
      run(q.actionStateId, q.actionStateCounter, to, k);
      if (charge) charge.frames++;
      animCallback(q.actionStateId, k, to);
      if (!changed) lastStep = p.actionStateCounter - q.actionStateCounter;
    }
    const hurt = hitDamage(p, q) > 0.001;
    if (changed) {
      // A change the frame's hit made came after the hits were checked: the slots it leaves are the next frame's (the
      // next record sees the version move on and pushes them).
      const atHit = hurt ? snapshot() : null;
      enter(p, q, k);
      lastStep = 1;
      record(k, atHit ?? snapshot());
    } else record(k, snapshot());
    // Fighter_procCollResolve's dealt branch: deal_dmg_cb, set by the yo-yo states' Enter.
    if (YOYO_STATES.has(p.actionStateId) && !hurt && freshFreeze(p, q) && landedOnSomebody(frames, k, idx, ports, reads)) timer = rehitRate;
    prevKey = k;
  }
  if (episode) {
    episode.end = null;
    episode.endWhy = "the game's end";
    episodes.push(episode);
  }
  return { changes, episodes, reads };
}

// frames -> Map(`${index}:${character}` -> simulation, or null where it cannot be run). A simulation is run again where a
// lastHitBy its arming read has changed since (the header): a harness's mask, lifted.
const simulations = new WeakMap();
const readsStand = (frames, reads) => reads.every(([k, group, v, value]) => frames[k]?.[group]?.[v]?.post?.lastHitBy === value);
function simulationOf(frames, playerIndex, characterName) {
  if (!frames || characterName == null || !slotData.characters[characterName]) return null;
  let perGame = simulations.get(frames);
  if (!perGame) {
    perGame = new Map();
    simulations.set(frames, perGame);
  }
  const key = `${playerIndex}:${characterName}`;
  let sim = perGame.get(key);
  if (sim === undefined || (sim !== null && !readsStand(frames, sim.reads))) {
    sim = simulate(frames, playerIndex, characterName);
    perGame.set(key, sim);
  }
  return sim;
}

const atOrBefore = (list, frameNumber, keyOf) => {
  let lo = 0;
  let hi = list.length - 1;
  let found = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (keyOf(list[mid]) <= frameNumber) {
      found = list[mid];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
};

/**
 * The damage a slot's figure deals, staled as it was made: ftColl_8007ABD0's ft_80089228 by the move that made it, and a
 * charged release's twice (see the header). `factorAt(frame, moveId)` gives the stale factor before anything on that
 * frame (src/staleMoves.mjs's factorAt), or null. Returns { damage, whole }: the float that lands, and the whole number
 * the knockback formula takes (the HitCapsule's unk_count, which ftColl_8007ABD0 writes as it stales), or null.
 */
function staledFigure(figure, made, factorAt) {
  if (!figure || !made || typeof factorAt !== "function") return null;
  const factor = factorAt(made.frame, made.moveId);
  if (factor == null) return null;
  const stale = (d) => (factor !== 1 ? Math.fround(d * factor) : Math.fround(d));
  if (!made.charge) return { damage: stale(figure.damage), whole: figure.damage, factor };
  const charged = Math.fround(stale(figure.damage) * Math.fround(Math.fround(made.charge.mul * Math.fround(made.charge.frames / made.charge.length)) + 1));
  const whole = Math.trunc(charged);
  return { damage: stale(whole), whole, factor };
}

/**
 * Slot 0 of this fighter, live on this frame with x2219_b3 off -- lingering, switched on by the yo-yo's rehit after its
 * script cleared it -- as the frame's hits saw it; or null. Inside an episode a create of the same group re-figures the
 * slot without setting x2219_b3, so its figure may be the current move's own, made by the state the fighter is in since
 * the episode began; `made` says which state wrote it and on what frame, and the caller tells the two apart.
 * `options.factorAt(frame, moveId)` stales the figure as it was made (staledFigure).
 *
 * Returns { slot: 0, figure, made, damage, whole, factor, revival, start } -- the figure's fields as the create
 * command gave them (src/data/hitbox-slots.json), the frame, state and counter of the command that wrote them, the
 * damage it deals and its whole number for the knockback, and the episode's revival (the frame, state and counter the
 * countdown ran out on) and first frame.
 */
export function lingeringSlotOn(frames, frameNumber, playerIndex, characterName, { factorAt = null } = {}) {
  const sim = simulationOf(frames, playerIndex, characterName);
  if (!sim) return null;
  const episode = atOrBefore(sim.episodes, frameNumber, (e) => e.start);
  if (!episode || (episode.end != null && frameNumber >= episode.end)) return null;
  const at = atOrBefore(episode.figures, frameNumber, (f) => f.from);
  if (!at) return null;
  const staled = staledFigure(at.figure, at.made, factorAt);
  return {
    slot: 0,
    figure: at.figure,
    made: at.made,
    damage: staled?.damage ?? null,
    whole: staled?.whole ?? null,
    factor: staled?.factor ?? null,
    revival: { frame: episode.revival.frame, state: episode.revival.state, counter: episode.revival.counter },
    start: episode.start,
  };
}

/** For probes, read by no rule: every episode of this fighter's lingering slot 0, or null where none can be run. */
export function lingeringEpisodes(frames, playerIndex, characterName) {
  return simulationOf(frames, playerIndex, characterName)?.episodes ?? null;
}

/**
 * The four slots as the frame's hits saw them -- { slots, b3, unknown } -- or null. For probes, and read by one rule
 * since 11 Nov 2026: the stale table's melee-shot-figure, a Ness's live slots among the figures his hitboxes out could
 * deal (src/staleMoves.mjs).
 */
export function hitboxSlotsOn(frames, frameNumber, playerIndex, characterName) {
  const sim = simulationOf(frames, playerIndex, characterName);
  if (!sim) return null;
  return atOrBefore(sim.changes, frameNumber, (c) => c.frame);
}

/** A slot's figure staled as it was made (staledFigure); for probes, and for melee-shot-figure (hitboxSlotsOn). */
export function slotDamage(slot, factorAt) {
  return staledFigure(slot?.figure, slot?.made, factorAt);
}
