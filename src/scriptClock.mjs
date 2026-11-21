// The script's own clock, for the few states whose subaction script, led by relative waits, falls out of step with
// their animation as it loops in place -- by a period of its own, or by a frame after its first pass -- so that the
// action state counter, which the animation keeps, does not say where the state's hit windows are in its later loops.
//
// script-clock (14 Nov 2026; OUTSTANDING.md 7a, "A looping script's windows read by its own clock -- built";
// SDS_NO_SCRIPT_CLOCK=1 turns it off). The hit lookups (getMoveHitFrameWindows, getMoveDamageWindows, getMoveHitboxes
// in src/framedata.mjs) hold the windows of one run of a state's script, off the disc (scripts/extract-hitboxes.mjs,
// which starts the script a frame before the animation and stops at a wait for the animation's loop), and every reader
// places them by the counter wrapped by their totalFrames. That holds where the script and the animation run together.
// Read off the disc by a census of every fighter's every state with hit windows and a loop length, 1,012 of the 1,068
// with windows (.cache/debug/gw343/loop-census.mjs, loop-census.txt: each script run as doldecomp/melee 2f8eab8's
// ftAction_80073240 runs it, by the rapid-wrap review's simulator, over a looping animation of its figatree's length at
// rate 1, and its windows by counter compared with the lookups'; the 56 others, whose lookups wrap by NO_KNOWN_LOOP, run
// the same way by the review's critic, .cache/debug/gw343/verify/critic/), it does not hold for these, every one a
// script that cycles (never ends, or waits for the animation's loop) out of step with the animation's loops -- the
// clock built for the first two:
//  - a Mr. Game & Watch's rapid jab, his 343: seven repeats of a nine-frame body by relative waits, 63 frames, then a
//    wait for the loop of his twelve-frame animation, so a pass of the script every 72 frames, six of the animation's
//    loops, a period of its own -- the first pass from his entry a frame early (the entry's own ftAction_80073240
//    counting a frame), each later one begun on a wrap by its wait, a frame later against the lookups (simulated; at
//    main walk 1716 the one later-pass landing, f326, and the frame before it, f325, where the geometry reader puts his
//    hitboxes into the victim had they been made a frame earlier and nothing landed, fit this offset alone);
//  - a Mewtwo's rapid jab, the common 48: seven repeats of a seven-frame body the same way, 49 frames, within his
//    51-frame animation, a pass every loop of it -- the animation's own period, the script a frame behind the counter in
//    every pass after the first, the first placed exactly;
//  - a Mewtwo's Shadow Ball charge, 342 and 343 (SpecialNLoop, SpecialNLoopFull) and 347 and 348 in the air, and a
//    Kirby's copy of it, his 501, 502, 506 and 507 (PlKb.dat subactions 436, 437, 441 and 442): a hitbox made every five
//    frames by a goto over an eight-frame animation, a period of its own, the lookups holding its first 77 frames
//    (sixteen windows: extract-hitboxes' MAX_WINDOWS). Not built: its changes between the four -- the ground and the
//    air (ftCommon_GroundToAirStateChange and its like, ftCommon_GroundAirColl_MF with Ft_MF_KeepSfx) and the full
//    charge (ftMt_SpecialNLoop_Anim's Fighter_ChangeMotionState with FTMEWTWO_SPECIALN_ACTION_FLAG, ftmewtwospecialn.c),
//    all with Ft_MF_UpdateCmd and none with Ft_MF_SkipHit -- enter the next at the animation's frame c0, clear every
//    hitbox (ftColl_8007AFF8) and catch the new script up to c0 through ftAction_8007349C, which runs only the waits and
//    gotos and steps over every fighter command, the creates among them (ft/fighter.c, ft/ftaction.c at 2f8eab8), so the
//    script stands where a run from frame 0 stands at c0 and no window made at or before c0 comes out -- read off the
//    decomp by the review and checked against his freezes (OUTSTANDING.md 7a, its "Not built"), not built here
//    *(built since, 21 Nov 2026: charge-clock, below)*.
// For the two pass clocks, a Mr. Game & Watch's 343 and a Mewtwo's 48, the clock is u, the frames since the state was
// entered that the animation advanced (the counter moved; a frozen frame stands; a frame with no post starts it again),
// put in the lookups' terms: its frame within the pass, the first pass's as it is and a later one's less one, and -1 --
// no window -- past the lookups' run (the wait) or before a later pass's first frame. Both states are entered at the
// animation's frame 0 by their Start's Anim as its animation ends (ftCo_Attack100Start_Anim, ftGw_Attack100Start_Anim
// through ftGw_Attack100Loop_Enter), so the script starts with the state. Set on each such post as post.scriptFrame
// (attachScriptClock, which clears every post's first, so that a cache entry written with an older clock keeps none),
// and read through windowCounter by every reader in src/ that places a window by the counter, the stale probe and the
// instance harness's open-hit label, the counter itself elsewhere -- the stale table's restarts and rapid-wrap keep the
// animation's counter, on which the game's pair runs. A reader's projection one frame on adds a step to the clock: -1
// reads 0 and a pass's last frame its total, where the next frame is still -1. No window of either state opens before
// frame 5, so no reading changes; a state clocked later with a window at 0 (the Shadow Ball charge's) wants the
// projection itself mapped *(not so as built, 21 Nov 2026: charge-clock keeps its frame unfolded, s - 1000 inside a
// window the change never made, so a step added before the fold reads right with no mapping; below)*.
// charge-clock (21 Nov 2026; OUTSTANDING.md 7a, "The Shadow Ball's charge loops read by their own clock -- built";
// SDS_NO_CHARGE_CLOCK=1 turns it off): the Shadow Ball charge loops above, a Mewtwo's 342, 343, 347 and 348 and a
// Kirby's copy, 501, 502, 506 and 507, clocked as the game runs them. Read again (wf_baa5db2c-6d5, each claim put to
// two skeptics; doldecomp/melee 2f8eab8, ftmewtwospecialn.c, ftkirbyspecialmewtwo.c, ft/fighter.c's
// Fighter_ChangeMotionState, ft/ftaction.c's ftAction_8007349C; PlMt.dat and PlKb.dat off the disc): each loop's script
// makes its one hitbox, a 2, at script frames 0, 5, 10 ... by a goto, clearing it 3 frames on, over an eight-frame
// animation (PlMt.dat 296, 297, 301 and 302, the air ones a goto into the ground's; PlKb.dat 436, 437, 441 and 442 the
// same creates, clears and waits, a Mewtwo's alone running command 52, ft_8008A1B8, which makes no hitbox, once in 296
// and on every pass of 297); a Start's Anim enters its own side's loop fresh at 0 (Ft_MF_None); every change among the
// four -- the full charge through FTMEWTWO_SPECIALN_ACTION_FLAG and its like in Kirby's file, the ground and the air
// through ftCommon_GroundAirColl_MF -- passes Ft_MF_UpdateCmd and not Ft_MF_SkipHit at the animation's frame c0, so
// Fighter_ChangeMotionState clears every hitbox (ftColl_8007AFF8), sets the new script's timer to -c0 and catches it up
// through ftAction_8007349C, which runs only commands under 10 and steps over every create: the script stands at c0 +
// u, and no window whose create falls at or before c0 is made. A Start's Anim and a Coll change on one frame show as a
// Start straight into the other side's loop (main walk 1641 f5538, 346 into 342), read as a change at its c0, the fresh
// window made and cleared inside the frame (inferred from the code; nothing landed there). post.scriptFrame is the
// script frame unfolded, s = c0 + u, u counted as for the clocks above, and s - 1000 on a frame inside a window the
// change never made (negative, so no window reads out there, nor a frame on); windowFrame folds it past the script's 77
// by the goto's period, 72 + (s - 72) mod 5 (77 frames past its last window's end at 76; a Mewtwo's lookups'
// totalFrames 77 too, a Kirby's NO_KNOWN_LOOP). A loop entered from anything else, or after a frame with no post, is
// not clocked, but windowFrame chooses the goto fold by character and state alone, as the pass clocks' states keep the
// fold by totalFrames, so such a post's raw counter is read as a script frame: a step off its 7 reads 8, no window,
// where the fold by L read 0 -- never met, 0 of the 8,544 loop posts unclocked (the commit review,
// .cache/debug/charge/review/completeness/unclocked-count.txt). Counted over the 23 four-player Mewtwo games
// (.cache/debug/charge/census.mjs, census-main.txt): 96 changes among the four, c0 the frame before's counter plus one
// mod 8 on every one, none while he was frozen; 285 Start entries, 1 across; the record's instance the same across all
// 382. Placed (.cache/debug/charge/phase.mjs, phase-main.txt, on 41fb963): this reading puts 41 of his 41 fresh freezes
// in the four and 30 of the 30 hits the record credits to his instance there inside a window, where today's fold by the
// animation's 8 puts 31 and 22; a phase a frame later places them too, so the phase rests on the decomp. Kirby's copy
// has a switch of its own, SDS_NO_KIRBY_CHARGE_CLOCK=1 (the merge session's word), and stands on the code and the disc
// alone: the same flags, anim_start and transitions in ftkirbyspecialmewtwo.c as Mewtwo's in ftmewtwospecialn.c, read
// at 2f8eab8, and the same creates, clears and waits in PlKb.dat 436, 437, 441 and 442 as in PlMt.dat 296, 297, 301 and
// 302, read off the disc, the hitbox's bone, size and offset alone apart; never met, no game in either collection
// holding both a Kirby and a Mewtwo, so no freeze or hit has checked it. The page takes any dropped replay, and this
// reading is the code's, where the fold by 8 is known wrong for Mewtwo's.
const scriptClock = () => process.env.SDS_NO_SCRIPT_CLOCK !== "1";
const chargeClock = () => process.env.SDS_NO_CHARGE_CLOCK !== "1";
const kirbyChargeClock = () => process.env.SDS_NO_KIRBY_CHARGE_CLOCK !== "1";

// pass: the script's period, a whole number of the animation's loops, its first pass from the entry and each later one
// a frame later; total: the lookups' windows' totalFrames.
const SCRIPT_CLOCKS = {
  "Mr. Game & Watch": { 343: { pass: 72, total: 62 } },
  Mewtwo: { 48: { pass: 51, total: 50 } },
};
// The characters SCRIPT_CLOCKS and CHARGE_LOOPS name, by slippi-js's external ids; none of the three transforms.
const CLOCKED = { 3: "Mr. Game & Watch", 10: "Mewtwo", 4: "Kirby" };
// charge-clock's rules: each loop with the Start that enters it fresh; the other side's Start and the other three loops
// enter it as a change. total: the script's 77 frames, past its last window's end at 76, set here and not taken from
// the lookups (a Kirby's totalFrames is NO_KNOWN_LOOP).
const CHARGE_LOOPS = {
  Mewtwo: { 342: 341, 343: 341, 347: 346, 348: 346 },
  Kirby: { 501: 500, 502: 500, 506: 505, 507: 505 },
};
const CHARGE_RULES = {};
for (const [name, loops] of Object.entries(CHARGE_LOOPS)) {
  const family = Object.keys(loops).map(Number), starts = Object.values(loops);
  CHARGE_RULES[name] = {};
  for (const [key, start] of Object.entries(loops)) {
    const state = Number(key);
    const changes = new Set([...family, ...starts].filter((x) => x !== start && x !== state));
    CHARGE_RULES[name][state] = { kind: "goto", total: 77, tail: 72, period: 5, start, changes };
  }
}

/** The window of the charge's script a frame lies in, by its start, or null: [0, 1], then [5m - 1, 5m + 1]. */
function chargeWindowStart(s) {
  if (s === 0 || s === 1) return 0;
  if (s < 4) return null;
  const q = (s + 1) % 5;
  return q <= 2 ? s - q : null;
}

/** A goto rule's script frame in the lookups' terms: as it stands before their end, then by the goto's period. */
export function gotoFold(rule, s) {
  return s < rule.total ? s : rule.tail + ((s - rule.tail) % rule.period);
}

/** charge-clock's frame u frames into a loop entered at c0, by a change or fresh (charge-clock, above). */
function chargeFrameAt(c0, change, u) {
  const s = c0 + u;
  if (change) {
    const w = chargeWindowStart(s);
    if (w != null && w <= c0) return s - 1000;
  }
  return s;
}

/** The clock's reading u frames into the state, in the lookups' terms, or -1 where no window can be out. */
export function scriptFrameAt(rule, u) {
  const n = Math.floor(u / rule.pass);
  const q = u - n * rule.pass;
  const s = n === 0 ? q : q - 1;
  return s >= 0 && s < rule.total ? s : -1;
}

/** The rule for a fighter's state, or null. */
export function scriptClockRule(characterName, state) {
  const pass = SCRIPT_CLOCKS[characterName]?.[state];
  if (pass) return pass;
  // charge-clock, Kirby's copy under a switch of its own.
  if (!chargeClock() || (characterName === "Kirby" && !kirbyChargeClock())) return null;
  return CHARGE_RULES[characterName]?.[state] ?? null;
}

/**
 * Puts the script's own clock on the posts of every state listed above (post.scriptFrame), for every players slot whose
 * character the settings name, after clearing it from every post; nothing more with the switch set. `players` is the
 * game's settings.players (playerIndex, characterId).
 */
export function attachScriptClock(frames, players) {
  if (!frames) return;
  const keys = Object.keys(frames);
  for (const k of keys) {
    for (const group of ["players", "followers"]) {
      const slots = frames[k]?.[group];
      if (!slots) continue;
      for (const i of Object.keys(slots)) {
        if (slots[i]?.post?.scriptFrame !== undefined) delete slots[i].post.scriptFrame;
      }
    }
  }
  if (!scriptClock() || !players) return;
  const clocked = players.filter((p) => CLOCKED[p?.characterId]);
  if (!clocked.length) return;
  const order = keys.map(Number).sort((a, b) => a - b);
  for (const p of clocked) {
    const name = CLOCKED[p.characterId];
    const idx = p.playerIndex;
    let u = null;
    let state = null;
    let rule = null;
    let last = null;
    let c0 = 0;
    let change = false;
    for (const k of order) {
      const post = frames[k]?.players?.[idx]?.post;
      if (!post) {
        u = null;
        continue;
      }
      if (post.actionStateId !== state || u == null) {
        const from = u == null ? null : state;
        state = post.actionStateId;
        rule = scriptClockRule(name, state);
        u = 0;
        if (rule?.kind === "goto") {
          // charge-clock: fresh from its own Start, a change at c0 from the others, else not clocked.
          change = rule.changes.has(from);
          if (!change && from !== rule.start) rule = null;
          c0 = change ? post.actionStateCounter : 0;
        }
      } else if (post.actionStateCounter !== last) u++;
      last = post.actionStateCounter;
      if (rule) post.scriptFrame = rule.kind === "goto" ? chargeFrameAt(c0, change, u) : scriptFrameAt(rule, u);
    }
  }
}

/** The counter a reader places a hit window by: the script's clock where one is set on the post, else the counter. */
export function windowCounter(post) {
  if (post?.scriptFrame != null && scriptClock()) return post.scriptFrame;
  return post?.actionStateCounter;
}
