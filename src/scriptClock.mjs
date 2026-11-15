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
//    decomp by the review and checked against his freezes (OUTSTANDING.md 7a, its "Not built"), not built here.
// For the two built the clock is u, the frames since the state was entered that the animation advanced (the counter
// moved; a frozen frame stands; a frame with no post starts it again), put in the lookups' terms: its frame within the
// pass, the first pass's as it is and a later one's less one, and -1 -- no window -- past the lookups' run (the wait)
// or before a later pass's first frame. Both states are entered at the animation's frame 0 by their Start's Anim as its
// animation ends (ftCo_Attack100Start_Anim, ftGw_Attack100Start_Anim through ftGw_Attack100Loop_Enter), so the script
// starts with the state. Set on each such post as post.scriptFrame (attachScriptClock, which clears every post's first,
// so that a cache entry written with an older clock keeps none), and read through windowCounter by every reader in src/
// that places a window by the counter, the stale probe and the instance harness's open-hit label, the counter itself
// elsewhere -- the stale table's restarts and rapid-wrap keep the animation's counter, on which the game's pair runs.
// A reader's projection one frame on adds a step to the clock: -1 reads 0 and a pass's last frame its total, where the
// next frame is still -1. No window of either state opens before frame 5, so no reading changes; a state clocked later
// with a window at 0 (the Shadow Ball charge's) wants the projection itself mapped.
const scriptClock = () => process.env.SDS_NO_SCRIPT_CLOCK !== "1";

// pass: the script's period, a whole number of the animation's loops, its first pass from the entry and each later one
// a frame later; total: the lookups' windows' totalFrames.
const SCRIPT_CLOCKS = {
  "Mr. Game & Watch": { 343: { pass: 72, total: 62 } },
  Mewtwo: { 48: { pass: 51, total: 50 } },
};
// The characters the table names, by slippi-js's external ids; neither transforms.
const CLOCKED = { 3: "Mr. Game & Watch", 10: "Mewtwo" };

/** The clock's reading u frames into the state, in the lookups' terms, or -1 where no window can be out. */
export function scriptFrameAt(rule, u) {
  const n = Math.floor(u / rule.pass);
  const q = u - n * rule.pass;
  const s = n === 0 ? q : q - 1;
  return s >= 0 && s < rule.total ? s : -1;
}

/** The rule for a fighter's state, or null. */
export function scriptClockRule(characterName, state) {
  return SCRIPT_CLOCKS[characterName]?.[state] ?? null;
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
    for (const k of order) {
      const post = frames[k]?.players?.[idx]?.post;
      if (!post) {
        u = null;
        continue;
      }
      if (post.actionStateId !== state || u == null) {
        state = post.actionStateId;
        rule = scriptClockRule(name, state);
        u = 0;
      } else if (post.actionStateCounter !== last) u++;
      last = post.actionStateCounter;
      if (rule) post.scriptFrame = scriptFrameAt(rule, u);
    }
  }
}

/** The counter a reader places a hit window by: the script's clock where one is set on the post, else the counter. */
export function windowCounter(post) {
  if (post?.scriptFrame != null && scriptClock()) return post.scriptFrame;
  return post?.actionStateCounter;
}
