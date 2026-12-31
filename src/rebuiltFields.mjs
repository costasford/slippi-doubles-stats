// A fighter's freeze count, rebuilt for a replay too old to record it.
//
// The post-frame's "Hitlag frames remaining" (0x49) was added in Slippi 3.8.0; its State Bit Flags 2, 0x20, "Is in
// hitlag", in 2.0.0 (project-slippi/slippi-wiki SPEC.md at 3a85ce8, read 15 Dec 2026). The bit is set on exactly the
// posts whose count is above 0: measured over the first five games of D:/Slippi/2026-10, 9,480 of 9,480 posts with a
// count above 0 carry it and 176,025 of 176,025 at 0 do not (.cache/debug/hitlag-rebuild/peek.mjs). A freeze counts
// down by one a frame, so the count on a frame is the number of frames until the bit clears, which a parse of the whole
// replay can read ahead to.
//
// What that misses: a freeze restarted inside a freeze -- a second hit, or a second landing -- whose posts before the
// restart read ahead to the later end. Over that set's first 20 games 41,362 of 42,215 posts in a freeze were rebuilt
// exactly; of the other 853, 837 read longer and 16 shorter, every one read off ahead of such a restart
// (.cache/debug/hitlag-rebuild/rebuild.mjs). See OUTSTANDING.md 7a, "A freeze count and an item's owner rebuilt for an
// older replay — built".
import { characters } from "@slippi/slippi-js";
import { flagByte, selectIdOnFrame } from "./replayFlags.mjs";
import { moveIdOf, blasterFiresOn, BLASTER_SHOT_FRAMES } from "./staleMoves.mjs";
import { moveCouldBeElectric, moveOnlyElectric, getMoveDamageWindows, windowFrame } from "./framedata.mjs";
import { windowCounter } from "./scriptClock.mjs";

const IN_HITLAG = 0x20;
// The guard states, GuardOn to GuardReflect, GuardSetOff among them, and a Yoshi's own, GuardOn to his second GuardOn,
// his GuardDamage the shield hit's (ftCommon/forward.h and ftYoshi/forward.h at 2f8eab8, as src/staleMoves.mjs reads
// them); the Thrown states, ThrownF to ThrownLw; Yoshi's internal id (src/knockback.mjs's INTERNAL_NAMES).
const GUARD = [178, 182];
const GUARD_SET_OFF = 181;
const YOSHI_GUARD = [341, 345];
const YOSHI_GUARD_DAMAGE = 344;
const THROWN = [239, 243];
// ReboundStop, the state a grounded attack enters on a clank (the resolver's 4936 note, "states 237 and 238").
const REBOUND_STOP = 237;
const DAMAGE_FLY = [0x57, 0x5b];
// The damage states (75-91) and the capture states but Thrown -- a hold's, a command grab's, a Kirby's or Yoshi's
// swallow -- as src/doublesKnockouts.mjs's CAPTURE_STATE_RANGES list them; read by cut-release.
const DAMAGE_STATES = [75, 91];
// A held fighter's states (CapturePulledHi to CaptureFoot) and her holder's (CatchWait to CatchAttack), read by held-shock.
const HELD = [223, 232];
const HOLDING = [212, 217];
const CAPTURED = [[223, 232], [266, 304], [327, 338]];
const YOSHI_INTERNAL = 14;
const SHOOTERS = [1, 22];
const THROWS = [219, 222];

/**
 * Sets post.hitlagRemaining on every fighter's post of a replay that carries none, from the "in hitlag" bit read ahead
 * to its clearing. Leaves a replay that records the count, or carries no flags, untouched.
 */
// Whether a replay's frames carry a post and no freeze count: the replays rebuildHitlag rebuilds (it asks the flags too).
export function lacksHitlag(frames) {
  for (const f of Object.values(frames ?? {})) for (const grp of ["players", "followers"]) for (const e of Object.values(f?.[grp] ?? {})) if (e?.post) return e.post.hitlagRemaining === undefined;
  return false;
}

export function rebuildHitlag(frames) {
  if (!frames) return frames;
  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  for (const k of keys) {
    const f = frames[k];
    for (const grp of ["players", "followers"]) {
      for (const e of Object.values(f?.[grp] ?? {})) {
        if (e?.post && e.post.hitlagRemaining !== undefined) return frames;
      }
    }
  }
  if (!keys.some((k) => ["players", "followers"].some((grp) => Object.values(frames[k]?.[grp] ?? {}).some((e) => e?.post?.stateFlags != null)))) return frames;
  const slots = new Set();
  for (const k of keys) for (const grp of ["players", "followers"]) for (const i of Object.keys(frames[k]?.[grp] ?? {})) slots.add(`${grp}:${i}`);
  // back-to-back: a fighter whose bit stands on k - 1 and on k, in the same state, his actionStateCounter higher on k than
  // on k - 1, ran his Anim on k: every fighter's freeze steps (Fighter_procHitlag, proc link 0) before any fighter's Anim
  // (Fighter_procAnim, link 1), the Anim gated shut while the freeze runs, and Slippi posts the freeze from inside
  // Fighter_procCamera (link 18) (fighter.c at doldecomp 2f8eab8; SendGamePostFrame.asm at slippi-ssbm-asm d0ce23a), so a
  // fighter posted at 2 or more runs no Anim -- his counter stood on 2,516 of 2,516 throw frames so posted over 325 games
  // (OUTSTANDING.md 7a, "A throw's release frame: its body, its relaunch and its freeze, read"; CLAUDE.md, Measuring, "a
  // posted freeze is the end of its frame's"). A counter that moved under a standing bit says his freeze reached 1 on k - 1
  // and ran out on k, and a new one began on k after his Anim, the bit never clearing: two freezes back to back, which the
  // look-ahead reads as one. So the look-ahead stops at k - 1, which reads 1, and k begins a run of its own, which every
  // restart reading below then reads apart (`ends` takes such a k as a run's first frame). The exception the code allows,
  // a held pair's link (x2219_b7), lets a frozen partner hold an unfrozen fighter's Anim shut: a counter that does not move,
  // which this never reads. A looping script read by its own clock (src/scriptClock.mjs's scriptFrame, a Mr. Game & Watch's
  // 343, a Mewtwo's 48) is read here by the animation's own counter, which a wrap makes fall, not rise: missed, never
  // misread. Found by a workflow census over every game of D:/Slippi/2026-10 on the recorded count
  // (.cache/debug/residue30/wf/refute/census.mjs, its UOK-counter): 673 such frames, the record restarting on all 673 and
  // reading 1 on k - 1 on all 673, HEAD's rebuild missing the restart on 74. The landing variant (an aerial, 44-69, into its
  // landing, 70-74, under a standing bit) was refuted there, 2 against 4, and is not read. A shielder beside such a fighter
  // (the census's KP, 14 restarts the rebuild missed, none false) is mostly read by shield-rehit, the attacker's new run
  // a fresh freeze ending with hers, the counts before it his; back-to-back-partner (markRestarts) reads the rest.
  // Against the recorded count (scripts/count-rebuild.mjs, the switch off against on, counts/fresh fixed against broken):
  // D:/Slippi/2026-10 544 counts and 104 fresh freezes fixed, none broken, 8 changed and still off (with the three below
  // on; alone, before them, 541 and 103 against 10 counts broken, which back-to-back-shield, since deleted, its counts first-partner's, and two-landers-cut read);
  // HEAD 67b7b5a's residue there, posts wrong 2,682, fresh misread 581, runs wrong 766, the four together 2,138, 477
  // and 671 (.cache/debug/residue30/build/k/count.txt); merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
  // oct-count.txt, main-count.txt, back-to-back-partner still in): back-to-back October 389/81 fixed, 0/0 broken, main 6,162/1,075 fixed, 139/72 broken; the main breaks not read. 30 Dec 2026 (SDS_NO_REBUILD_BACK_TO_BACK=1).
  const backToBack = process.env.SDS_NO_REBUILD_RESTART !== "1" && process.env.SDS_NO_REBUILD_BACK_TO_BACK !== "1";
  // b2b-yoshi-guard: no back-to-back split for a Yoshi (14) in his guard states, 341-345 (YOSHI_GUARD). Read off the
  // frames of D:/Slippi/doubles 20220606T182656 f7686 (walk 4321): a Yoshi in 344 posted frozen from f7686, his
  // actionStateCounter 4 on f7686-7687 and 5 from f7688 with the bit standing, the record counting 7 down unbroken -- his
  // counter moved without his freeze ending, against back-to-back's premise; why it moves is not read (a guess: his
  // shield's frame is not driven by the Anim the freeze gates). Back-to-back split him at f7688 (rebuilt 2 1 5 4 3 2 1),
  // and rehit-attacker then restarted the Jigglypuff who hit him off his split-born run. Found by the workflow's trace
  // of back-to-back's breaks (.cache/debug/residue30/broken, lane b0's cause, B2B_YOSHI; verified by verify-b0: no fix
  // lost over October 386, 431 out-of-sample main and 129 batch posts, the one game's 4 breaks removed, n = 1 game).
  // Measured against the recorded count, the switch off against all on (scripts/count-rebuild.mjs,
  // .cache/debug/residue30/broken/Lb2b/oct-count.txt; the main collection's 184 batch games, Lb2b/census.mjs,
  // batch-census.txt):
  // D:/Slippi/2026-10 nothing moved; the batch 4 counts fixed, both runs of walk 4321, none broken. 31 Dec 2026
  // (SDS_NO_REBUILD_B2B_YOSHI_GUARD=1).
  const b2bYoshiGuard = process.env.SDS_NO_REBUILD_B2B_YOSHI_GUARD !== "1";
  for (const slot of slots) {
    const [grp, i] = slot.split(":");
    let next = 0;
    for (let n = keys.length - 1; n >= 0; n--) {
      const post = frames[keys[n]]?.[grp]?.[i]?.post;
      if (!post || post.stateFlags == null) {
        next = 0;
        continue;
      }
      const count = (flagByte(post.stateFlags, 2) & IN_HITLAG) !== 0 ? next + 1 : 0;
      post.hitlagRemaining = count;
      next = count;
      const was = keys[n - 1] === keys[n] - 1 ? frames[keys[n - 1]]?.[grp]?.[i]?.post : undefined;
      if (backToBack && count > 0 && was?.stateFlags != null && (flagByte(was.stateFlags, 2) & IN_HITLAG) !== 0 &&
        was.actionStateId === post.actionStateId && post.actionStateCounter > was.actionStateCounter + 0.001 &&
        !(b2bYoshiGuard && post.internalCharacterId === YOSHI_INTERNAL && post.actionStateId >= YOSHI_GUARD[0] && post.actionStateId <= YOSHI_GUARD[1])) next = 0;
    }
  }
  if (process.env.SDS_NO_REBUILD_RESTART !== "1") markRestarts(frames, keys, [...slots].map((s) => s.split(":")));
  return frames;
}

// A freeze restarted inside a freeze, read where the replay shows it: the fighter hurt again inside the run (a hit sets
// its victim's freeze afresh), or another fighter's freeze beginning inside it and ending on its last frame where the run
// is longer than any one hit of the damage that began it could freeze (the largest a hit of d freezes, electric and
// uncrouched, below 20: d his own damage on its first frame, else the largest of the fighters frozen afresh beside him).
// The posts before the last such restart read one less than the look-ahead, so that the restart reads as a fresh freeze
// (the count not falling) where the look-ahead read a countdown into it. Over the first 20 games of D:/Slippi/2026-10,
// frames reading as a fresh freeze as the recorded count does, 42,094 of 42,215 against the plain look-ahead's 41,997
// (.cache/debug/hitlag-rebuild/shared-end.mjs). As built, with the multi-restart below, 15 Dec 2026: 42,077 posts read
// as fresh where the recorded count is, 3 read fresh where it is not, 135 missed, and 41,430 rebuilt exactly against
// the plain look-ahead's 41,362 (.cache/debug/hitlag-rebuild/check-src.mjs).
// The internal character ids by name, as src/knockback.mjs reads them; and the shooters whose shots can be electric:
// Fox's and Falco's throws, Ness's PK Thunder, Pikachu's and Pichu's jolts and Thunder.
// Yoshi's Story's Shy Guy, It_Kind_Heiho, 210 by the decomp's It_Kind enum (src/melee/it/forward.h at 2f8eab8:
// It_Kind_Kyasarin + 1 is 234, and Heiho stands 23 entries before Kyasarin), owner -1, listed only on stage 8. Its
// state 1 is its flight; a hit turns it to 2 or 3 on the frame (measured: every turn met on D:/Slippi/2026-10 at an
// attacker beside it, .cache/debug/hitlag-rebuild/lone-item-turn-2026-10.txt). Read by item-struck below.
const SHY_GUY = 210;
// Fox's and Falco's internal ids (src/knockback.mjs's), and their Blaster's states, 341-346 (the decomp's ftFx/ftFc
// SpecialN states, as src/staleMoves.mjs reads them): an item's damage rising beside one in them, with no laser listed
// and no freeze, is read as a shot made and landed inside the frame, a Fox's freezing nobody (a guess, the workflow's
// refutation of item-damaged, 27 Dec 2026: its census's Blaster test, refine2.txt, 0 right fires dropped against 2
// wrong). Read by item-damaged below.
const FOX_INTERNAL = 1, FALCO_INTERNAL = 22, BLASTER_FIRST = 341, BLASTER_LAST = 346;
// An item standing beside another fighter with a Blaster -- a Fox's, item 74, and a Falco's, 75 (It_Kind_Fox_Blaster and
// It_Kind_Falco_Blaster, as src/resolveAttacker.mjs's THROW_LASER_TYPES reads them) -- read as his gun lying beside him
// (a guess, the same refutation's, which named 74 alone; 75 added at the review of 28 Dec 2026, which found it missed,
// not rejected), and a Shy Guy, never counted as another item beside the one struck. Read by item-damaged below.
const BLASTER_GUN_ITEMS = [74, 75];
// A Sheik's needle, 79 (the stale table's SHEIK_NEEDLE_ITEM), flies in its state 0; one that flies out its life is last
// listed at age 29 (measured: 402 needles on D:/Slippi/2026-10, .cache/debug/hitlag-rebuild/needle-age.mjs), so one
// gone younger met something. Read by needle-gone below.
const SHEIK_NEEDLE = 79, NEEDLE_LAST_AGE = 29;
// A Sheik needle's own freeze unstaled: its hitbox's 3 off the disc (src/resolveAttacker.mjs, the item damages, 79: 3),
// trunc(3 / 3 + 3).
const NEEDLE_PLAIN_FREEZE = 4;
// A needle stuck in the ground (its state 2) stands there 119 frames and is gone on the next; one falling (state 1)
// stands 29 (measured: 533 stuck needles near a fighter and 114 far, every one at 119, and the one falling needle that
// ran out, at 29, on D:/Slippi/2026-10, .cache/debug/hitlag-rebuild/needle-age2.mjs, needle-age2-2026-10.txt), so one
// gone sooner met something too. Read by needle-gone below (needle-stuck, needle-fall).
const NEEDLE_STUCK_LAST = 119, NEEDLE_FALL_LAST = 29;
// A Young Link's bomb, 59 (the resolver's YOUNG_LINK_BOMB), explodes in its state 5 (BOMB_EXPLODING), its script making
// a fresh hitbox of 2 three times, three frames apart (the resolver's comment at YOUNG_LINK_BOMB, off the disc); listed,
// the three passes fall where its expirationTimer reads 79, 76 and 73 (the workflow census of 27 Dec 2026,
// .cache/debug/hitlag-rebuild/wf/refute-1/census2.mjs). Read by yl-pulse below.
const YL_BOMB = 59, YL_BOMB_EXPLODING = 5, YL_PULSES = [79, 76, 73];
const CHARACTER_NAMES = [
  "Mario", "Fox", "Captain Falcon", "Donkey Kong", "Kirby", "Bowser", "Link", "Sheik", "Ness", "Peach", "Popo", "Nana", "Pikachu", "Samus",
  "Yoshi", "Jigglypuff", "Mewtwo", "Luigi", "Marth", "Zelda", "Young Link", "Dr. Mario", "Falco", "Pichu", "Mr. Game & Watch", "Ganondorf", "Roy",
];
const ELECTRIC_SHOOTERS = [1, 8, 12, 22, 23];
function markRestarts(frames, keys, slots) {
  const at = (k, [grp, i]) => frames[k]?.[grp]?.[i]?.post;
  const count = (k, slot) => at(k, slot)?.hitlagRemaining ?? 0;
  // whole-hair: a rise a hair under a whole number read as that number -- a hit of whole damage on a percent that float
  // addition cannot hold exactly reads back a hair short (8.19 + 15 shows 14.999999), and the freeze is the whole
  // number's. Over every game of D:/Slippi/2026-10, the recorded fresh freeze where the two readings differ: 485 the
  // whole number's, 5 the truncation's -- a staled hit landing a hair under, CLAUDE.md, "two hits on one frame show in
  // the freeze" -- and 8 neither (.cache/debug/hitlag-rebuild/hair-census.mjs). D:/Slippi/doubles 20250413T185724
  // f2171, a Fox's 15 read as 14, his freeze 8 rebuilt 7 and the hit at f2178 left open blind at 3.5.0 and 3.7.0.
  // 21 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a release's body, rebuilt — built";
  // SDS_NO_REBUILD_WHOLE_HAIR=1 truncates).
  const whole = (x) => (process.env.SDS_NO_REBUILD_WHOLE_HAIR !== "1" && x - Math.floor(x) > 0.9999 ? Math.ceil(x) : Math.trunc(x));
  const rise = (k, slot) => {
    const x = at(k, slot)?.percent, y = at(k - 1, slot)?.percent;
    return x != null && y != null ? x - y : 0;
  };
  const hurt = (k, o) => rise(k, o) > 0.001;
  // fox-shot-none: a hurt under 4 credited to a Fox in a throw, on a fighter not Thrown, is his throw's laser, which has
  // no knockback and so freezes nobody (Fighter_procCollResolve takes the victim's hitlag only where knockback applied;
  // OUTSTANDING.md 2d, "A Fox laser freezes nobody"): no restart of a run. D:/Slippi/doubles 20260625T211500 f6106, a
  // Fox's back throw's shot of 1.82 on the fighter he had let go, her freeze running on. 20 Dec 2026 (OUTSTANDING.md 7a,
  // "A tip's turn, a flyer's damage and a release's body, rebuilt — built"; SDS_NO_REBUILD_FOX_SHOT_NONE=1).
  const foxShot = (k, o) => {
    if (process.env.SDS_NO_REBUILD_FOX_SHOT_NONE === "1") return false;
    const r = rise(k, o); if (!(r > 0.001 && r < 4)) return false;
    const st = (n) => at(n, o)?.actionStateId;
    if ([k, k - 1].some((n) => st(n) >= THROWN[0] && st(n) <= THROWN[1])) return false;
    const by = at(k, o)?.lastHitBy; if (!(by >= 0 && by < 4)) return false;
    return [k, k - 1].some((n) => { const q = frames[n]?.players?.[by]?.post; return q && q.internalCharacterId === 1 && q.actionStateId >= THROWS[0] && q.actionStateId <= THROWS[1]; });
  };
  // cut-release: a captured fighter let go as the holder her lastHitBy names is hurt into a damage state on the frame
  // -- knocked loose, his release (ftCo_800DCFD4) dealing his slot-1 damage -- is not frozen afresh: the stale table's
  // capturedCutRelease reads the same release so (CLAUDE.md, src/staleMoves.mjs's row). No restart of her run
  // (D:/Slippi/doubles 20260714T210809 f5774, a Jigglypuff in a Ganondorf's Flame Choke, 275, let go with 6 as a Fox's
  // aerial knocked him into 88, her freeze running on 4, 3, 2 to the Fox's 15 on her a frame on; the hit wrong blind at
  // 3.5.0 and 3.7.0). The capture states are src/doublesKnockouts.mjs's but Thrown, whose release is read apart (below).
  // 22 Dec 2026 (OUTSTANDING.md 7a, "A Peach's pulled item owned by her, rebuilt — built"; SDS_NO_REBUILD_CUT_RELEASE=1).
  const cutRelease = (k, o) => {
    if (process.env.SDS_NO_REBUILD_CUT_RELEASE === "1") return false;
    const was = at(k - 1, o)?.actionStateId;
    if (!CAPTURED.some(([x, y]) => was >= x && was <= y)) return false;
    // Only while the freeze she is in still runs: her latest hurt inside her run, its plain freeze leaving 2 or more on
    // the frame before. Where it has run out (1 on the frame before) the bit on the frame is a fresh freeze -- the
    // striker's hit on her too, halved as a held fighter's (20260804T200811 f6365, a holder's 11.1 and her 9 frozen 4,
    // 5.55's; 20220504T212225 f5302) -- and where it runs on she counts down through the release (20260712T171214 f4582,
    // 20220607T194441 f1326, 20221218T135349 f54, 20221215T165135 f4810, and f5774 above). Read off those frames, 22 Dec
    // 2026; why the release freezes nobody is the stale table's reading, not measured here.
    let s0 = k - 1; while (s0 > k - 22 && count(s0, o) > 0 && !hurt(s0, o)) s0--;
    if (count(s0, o) > 0 && hurt(s0, o) && Math.min(20, Math.trunc(whole(rise(s0, o)) * Math.fround(1 / 3) + 3)) - (k - 1 - s0) < 2) return false;
    const by = at(k, o)?.lastHitBy; if (!(by >= 0 && by < 4)) return false;
    const holder = frames[k]?.players?.[by]?.post, before = frames[k - 1]?.players?.[by]?.post;
    // The fighter named held somebody on the frame before, by the game's holding bit (x221B_b5, the post-frame flags' fourth
    // byte's 0x04, as src/resolveAttacker.mjs's holdingSomebody reads it): without it a striker who hit her and traded with
    // her holder on the frame passed for him, her run read on through its real restart (20221212T172456 f964, 20260804T200811
    // f6361-6364 and 26 more counts on D:/Slippi/doubles, 2 fixed against 28 broken before the bit was asked).
    return !!holder && !!before && (before.stateFlags == null || (flagByte(before.stateFlags, 3) & 0x04) !== 0) && holder.percent - before.percent > 0.001 && holder.actionStateId >= DAMAGE_STATES[0] && holder.actionStateId <= DAMAGE_STATES[1];
  };
  const noFreeze = (k, o) => foxShot(k, o) || cutRelease(k, o);
  // electric-who: a run fits an electric freeze (x1.5) only where its hit could be electric -- the game multiplies the
  // victim's freeze where the credited hit is electric (ftColl_8007A06C; CLAUDE.md, "two hits on one frame show in the
  // freeze") -- so a run whose length is an electric freeze of its damage by chance, its hitter's move having no
  // electric hitbox, is no fit (D:/Slippi/2026-10 20261014T160911 f285, a Jigglypuff's 2.0 overwritten a frame on,
  // 4 frames read as an electric 3). Could be electric: the credited fighter's state (a victim's lastHitBy, an unhurt
  // fighter's own) at the run's first frame or the one before with an electric hitbox off the disc
  // (moveCouldBeElectric), or a shooter of electric shots, whose state says nothing of its shot. A lastHitBy naming no
  // player leaves the electric fit as it was. 20 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a
  // release's body, rebuilt — built"; SDS_NO_REBUILD_ELECTRIC_WHO=1).
  const mayShock = (a, slot) => {
    if (process.env.SDS_NO_REBUILD_ELECTRIC_WHO === "1") return true;
    let hitters;
    if (rise(a, slot) > 0.001) {
      const by = at(a, slot)?.lastHitBy;
      // held-shock: a held fighter's pummel writes no lastHitBy (her catch left it 6), so the hitter is her holder --
      // a fighter in a hold (212-217) on the frame or the one before (D:/Slippi/doubles 20260715T162717 f1870, a
      // Jigglypuff's pummel of 2.28 on the Captain Falcon she holds, frozen 3, its four-frame run read as an electric 4
      // and the transfer that restarted it at f1871 missed; the hit wrong blind at 3.5.0 and 3.7.0). With no holder seen
      // the fit stands as before. 22 Dec 2026 (OUTSTANDING.md 7a, "A Peach's pulled item owned by her, rebuilt — built";
      // SDS_NO_REBUILD_HELD_SHOCK=1).
      const held = (k) => { const st0 = at(k, slot)?.actionStateId; return st0 >= HELD[0] && st0 <= HELD[1]; };
      if (!(by >= 0 && by < 4) && process.env.SDS_NO_REBUILD_HELD_SHOCK !== "1" && held(a - 1)) {
        const holders = slots.filter((o) => o !== slot && [a, a - 1].some((k) => { const st0 = at(k, o)?.actionStateId; return st0 >= HOLDING[0] && st0 <= HOLDING[1]; }));
        if (!holders.length) return true;
        hitters = holders;
      } else {
        if (!(by >= 0 && by < 4)) return true;
        hitters = [["players", String(by)], ["followers", String(by)]];
      }
    } else hitters = [slot];
    for (const h of hitters) for (const k of [a, a - 1]) {
      const p = at(k, h);
      if (!p) continue;
      // throw-shooter: a Fox's or Falco's only electric shots are his throw's lasers, so he counts as a shooter of them in
      // a throw (219-222) alone (D:/Slippi/doubles 20260709T193835 f1802, two Foxes' up aerials landing 17.85 on a
      // Jigglypuff frozen 7, her 12-frame run read as one electric 12 and the hit beside its end missed; open blind at
      // 3.5.0). A Ness's, a Pikachu's and a Pichu's shots fly long after their move, as before. 22 Dec 2026
      // (OUTSTANDING.md 7a, "A Peach's pulled item owned by her, rebuilt — built"; SDS_NO_REBUILD_THROW_SHOOTER=1).
      if (ELECTRIC_SHOOTERS.includes(p.internalCharacterId) && (!SHOOTERS.includes(p.internalCharacterId) || process.env.SDS_NO_REBUILD_THROW_SHOOTER === "1" || (p.actionStateId >= THROWS[0] && p.actionStateId <= THROWS[1]))) return true;
      const name = h[0] === "followers" ? "Nana" : CHARACTER_NAMES[p.internalCharacterId];
      if (name && moveCouldBeElectric(name, p.actionStateId)) return true;
    }
    return false;
  };
  const most = (d) => Math.min(20, Math.trunc(Math.trunc(whole(d) * Math.fround(1 / 3) + 3) * 1.5));
  // The plain freezes of a fighter's hitboxes out on k, off his state's disc windows at his counter (bound-striker's, and
  // first-partner's below), smallest first.
  const freezesOut = (k, o) => {
    const p = at(k, o); if (!p) return [];
    const name = o[0] === "followers" ? "Nana" : CHARACTER_NAMES[p.internalCharacterId];
    const w = name ? getMoveDamageWindows(name, p.actionStateId) : null; if (!w) return [];
    const fr = windowFrame(name, p.actionStateId, windowCounter(p) ?? 0, w.totalFrames);
    const out = w.windows.filter((x) => fr >= x.start && fr <= x.end).map((x) => x.damage);
    return [...new Set(out.map((x) => Math.min(20, Math.trunc(whole(x) * Math.fround(1 / 3) + 3))))].sort((x, y) => x - y);
  };
  // Every run's first and last frame off the look-ahead, read before any post is changed.
  const ends = new Map(slots.map((slot) => [slot, new Map()]));
  // A run's first frame: the count rising from 0, or, where back-to-back (rebuildHitlag, above) stopped the look-ahead at
  // the frame before, rising from that frame's 1 (the look-ahead alone always reads one more there).
  for (const slot of slots) for (const k of keys) if (count(k, slot) > 0 && (count(k - 1, slot) === 0 || count(k - 1, slot) !== count(k, slot) + 1)) ends.get(slot).set(k, k + count(k, slot) - 1);
  const freshRun = (k, slot) => ends.get(slot).has(k);
  const runEnd = (k, slot) => ends.get(slot).get(k);
  // A run back-to-back began (rebuildHitlag, above): a fresh run on k whose fighter was frozen on k - 1 too, his counter
  // moved under the standing bit -- his second freeze, begun as his first ran out, not a freeze begun beside this one.
  const b2bBorn = (k, o) => freshRun(k, o) && count(k - 1, o) > 0;
  // gone-b2b: the item readings' "nobody else begins a freeze" tests -- item-damaged's, needle-gone's, needle-hurt's and
  // the needle chain's struck freeze -- pass over another fighter's back-to-back-born run. Those tests stand aside
  // where another fighter's fresh freeze could be the hit that froze this one; a back-to-back-born run is that
  // fighter's own second freeze, which before back-to-back the look-ahead merged into his first and the tests never saw.
  // Read off the frames (the workflow's trace of back-to-back's breaks, .cache/debug/residue30/broken): D:/Slippi/doubles
  // 20220510T004843 f2276 (walk 3839, lane b0's cause), a Jigglypuff's down aerial split at f2282 beside a Fox's shield
  // where a Sheik's needle turns to 4 on the same frame, the chain losing that restart and its first segment written 8
  // down for the record's 6 5 4 3 2 1; and 20260804T210020 f7528 (lane b3's cause, with rehit-item-b2b below), a
  // Falco's back-to-back-born run beside a shield whose restarts are needles. Two lanes built it: verify-b0 measured the
  // needle-gone test alone (B2B_GONE: no fix lost over October 386, 431 out-of-sample main and 129 batch posts, walk 3839
  // righted, nothing else moved); verify-b3 the four tests together with rehit-item-b2b (GONE_B2B: 1,814 of 1,814 fixes
  // kept, the run's 9 posts righted, no break removed outside that run; the lane's census moved nothing else). The four-test form is built: it holds the one-test form and
  // the second run. Struck-at (the Shy Guy's turn) is not touched, as neither lane touched it. b2bBorn reads count(k - 1)
  // as the walk stands, a slot already rewritten read at its rebuilt count, as lane b3 measured it. Measured
  // against the recorded count, the switch off against all on (scripts/count-rebuild.mjs,
  // .cache/debug/residue30/broken/Lb2b/oct-count.txt; the main collection's 184 batch games, Lb2b/census.mjs,
  // batch-census.txt):
  // D:/Slippi/2026-10 nothing moved; the batch 17 counts fixed, the two runs (walk 3839's 8, f7528's 9 with
  // rehit-item-b2b), none broken. 31 Dec 2026 (SDS_NO_REBUILD_GONE_B2B=1).
  const goneB2b = process.env.SDS_NO_REBUILD_GONE_B2B !== "1";
  const newFreeze = (k, o) => freshRun(k, o) && !(goneB2b && b2bBorn(k, o));
  const marks = [];
  const ranOut = [];
  // tip-landing's first frame, written after every overwrite loop's (below).
  const tipWrites = [];
  // The runs whose first segment a reading below reads itself, which the first-count readings after them leave to it.
  const firstRead = new Map(slots.map((slot) => [slot, new Set()]));
  for (const slot of slots) {
    for (const a of keys) {
      if (!freshRun(a, slot)) continue;
      const e = runEnd(a, slot);
      let d = rise(a, slot);
      if (!(d > 0)) for (const o of slots) if (o !== slot && freshRun(a, o) && rise(a, o) > d) d = rise(a, o);
      // named-d: an unhurt fighter's run whose first frame lands his hit on a fighter already frozen -- her run not fresh,
      // so the line above finds nothing -- takes the damage of the fighter hurt there who names him, as the overwrite
      // reading below already reads such a segment (D:/Slippi/doubles 20250428T185730 f3786, a Marth's 14 on a
      // Jigglypuff frozen by her throw's shots, his freeze 7 rebuilt 10). 21 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn,
      // a flyer's damage and a release's body, rebuilt — built"; SDS_NO_REBUILD_NAMED_D=1).
      if (!(d > 0) && process.env.SDS_NO_REBUILD_NAMED_D !== "1") for (const o of slots) if (o !== slot && rise(a, o) > 0.001 && at(a, o)?.lastHitBy === Number(slot[1]) && rise(a, o) > d) d = rise(a, o);
      // flyer-damage: a thrown fighter flying (DamageFly) whose run begins undamaged, as its body lands on a fighter
      // already frozen -- her run not fresh, so the line above finds nothing -- takes the damage of the fighter hurt there
      // who names the same thrower, the body's own landing (as at D:/Slippi/2026-10 20261029T220106 f8679). Read off the
      // blind strips' losses, 20 Dec 2026; measured with tip-turn, release-body and release-flyer below (OUTSTANDING.md 7a,
      // "A tip's turn, a flyer's damage and a release's body, rebuilt — built"; SDS_NO_REBUILD_FLYER_D=1).
      if (!(d > 0) && process.env.SDS_NO_REBUILD_FLYER_D !== "1" && at(a, slot)?.actionStateId >= DAMAGE_FLY[0] && at(a, slot)?.actionStateId <= DAMAGE_FLY[1]) {
        const by = at(a, slot)?.lastHitBy;
        if (by >= 0 && by < 4) for (const o of slots) if (o !== slot && count(a, o) > 0 && at(a, o)?.lastHitBy === by && rise(a, o) > d) d = rise(a, o);
      }
      const tooLong = d > 0 && e - a + 1 > most(d);
      // A run begun with no damage -- on a shield, or a tip -- says nothing of how long it should be, so the too-long
      // test cannot ask it. Two readings restart it all the same, read off the four stripped arms' losses as the page
      // answers them (17 Dec 2026; OUTSTANDING.md 7a, "A shield's two-step and a tip's first frame, rebuilt"):
      // - hurt-beside: another fighter hurt inside it, frozen afresh, his freeze ending with this one, and his own
      //   lastHitBy naming this fighter, or this fighter being thrown (239-243), whose body's hit the game credits to
      //   the thrower -- a landing inside the freeze, which sets the lander's freeze to its own (SDS_NO_REBUILD_HURT_BESIDE=1);
      // - shield-entry: a fighter frozen in a guard state but GuardSetOff (178-182; a Yoshi's 341-345 but his
      //   GuardDamage, 344) who enters it on the next frame as another fighter's freeze begins and ends with his
      //   (SDS_NO_REBUILD_SHIELD_ENTRY=1). Read on four Falcos, each frozen alone in Guard, his lastHitBy turned to
      //   the attacker, the attacker frozen a frame later: why the game posts the two a frame apart is not read.
      // Over every game of D:/Slippi/2026-10 against the recorded count (.cache/debug/hitlag-rebuild/shield-diff.mjs,
      // shield-both3-new.txt): 284 posts more read as a fresh freeze where the record does, 12 fewer -- each a landing
      // whose own freeze matched the countdown, so the record shows none (Fighter_procCollResolve; CLAUDE.md, "two hits
      // on one frame show in the freeze") -- 44 counts more exact and 10 fewer. The shield-entry reading alone, 3 more
      // and none fewer (shield-enter-new.txt). Without the record's test, the hurt-beside reading broke 7 in the first
      // 20 games against 21 more, each a shield hit beside a third fighter's freeze ending on the same frame.
      const st = at(a, slot)?.actionStateId;
      const st1 = at(a + 1, slot)?.actionStateId;
      const yoshi = at(a, slot)?.internalCharacterId === YOSHI_INTERNAL;
      const undamaged = !(d > 0);
      const shieldEntry =
        undamaged && e > a && process.env.SDS_NO_REBUILD_SHIELD_ENTRY !== "1" &&
        ((st >= GUARD[0] && st <= GUARD[1] && st !== GUARD_SET_OFF && st1 === GUARD_SET_OFF) ||
          (yoshi && st >= YOSHI_GUARD[0] && st <= YOSHI_GUARD[1] && st !== YOSHI_GUARD_DAMAGE && st1 === YOSHI_GUARD_DAMAGE));
      const hurtBeside = undamaged && process.env.SDS_NO_REBUILD_HURT_BESIDE !== "1";
      const thrown = (k) => at(k, slot)?.actionStateId >= THROWN[0] && at(k, slot)?.actionStateId <= THROWN[1];
      const endsWith = (k, o) => o !== slot && freshRun(k, o) && runEnd(k, o) === e;
      // shield-rehit (25 Dec 2026; OUTSTANDING.md 7a, "A second shield hit restarts the shield's rebuilt freeze -- built"): a run begun with no damage on a fighter still in GuardSetOff (a Yoshi's 344)
      // restarted where another fighter, attacking, unhurt and within 40 of her, begins a fresh freeze of his own that
      // ends with her run (or the part of it before a later restart): a second shield hit, which freezes its attacker and
      // its shielder alike, his bit clearing between his hits and hers not (D:/Slippi/2026-10 20261001T190548 f1775-1784,
      // a down aerial on a shield, another fighter's special two frames on, the aerial again four on). Where that restart is
      // the run's earliest, the counts before it are its partner's (below). The 40 is a bound, read off nothing. Unlike the
      // shield reading own-landing's comment rejects, it asks the second hitter to be attacking, unhurt and near, her still
      // in GuardSetOff. Against the recorded count: D:/Slippi/2026-10 327 counts and 81 fresh freezes fixed against 5 and 6;
      // D:/Slippi/doubles 4,685 and 1,256 against 100 and 74. On answers, stripped to 3.5.0 and 3.7.0, nothing turned on
      // either set, as the page answers or blind (arms SRg-*, mSRg-* against PH-*, mPH-*). Measured and not kept: the
      // partner write on any undamaged run with a restart (October 610 and 87 against 38 and 12, mostly aerials' and up
      // tilts' runs); on any restart of a GuardSetOff run, whichever reading found it (the main collection 4,710 and 1,264
      // against 117 and 83: 20230102T012316 f3671, a hurt's restart, the partner's own bit merged on to her end, 17 read
      // where the record shows 9); and that with the partner's run asked to end before hers (October 42 counts and 30 fresh
      // broken, the main collection 444 and 371, runs whose record shows no restart, where only the merged count fits).
      const shieldRehit = undamaged && process.env.SDS_NO_REBUILD_SHIELD_REHIT !== "1";
      const rehitAt = new Set();
      const inStun = (k) => at(k, slot)?.actionStateId === GUARD_SET_OFF || (yoshi && at(k, slot)?.actionStateId === YOSHI_GUARD_DAMAGE);
      const attacking = (k, o) => { const t = at(k, o)?.actionStateId; return (t >= 44 && t <= 69) || t >= 341; };
      const rehitBy = (k, o, end) => o !== slot && freshRun(k, o) && runEnd(k, o) === end && !hurt(k, o) && attacking(k, o) && inStun(k) &&
        Math.hypot(at(k, o).positionX - at(k, slot).positionX, at(k, o).positionY - at(k, slot).positionY) <= 40;
      // back-to-back-partner, measured and rejected (30 Dec 2026): a fighter in a guard state (178-182), unhurt, frozen on
      // the frame before, beside a fighter (within 40) whose back-to-back run (rebuildHitlag, above) began on this frame,
      // nobody else beginning a freeze or hurt, read as his second hit on her shield restarting her too, the counts before
      // it her look-ahead less one (D:/Slippi/2026-10 20261007T181701 f2271, a Marth's Dolphin Slash on a shield frozen 7,
      // again three frames on for 5; the workflow census's UOKP, .cache/debug/residue30/wf/refute/census.mjs, 14 restarts
      // missed, none false). Against the recorded count (scripts/count-rebuild.mjs, the switch off against on, with every
      // reading of that day in): D:/Slippi/2026-10 3 counts and 1 fresh freeze fixed, none broken; D:/Slippi/doubles 10
      // counts and 4 fresh freezes fixed, 18 counts and 7 fresh freezes broken (.cache/debug/residue30/merge/
      // main-count.txt). Deleted, with SDS_NO_REBUILD_BACK_TO_BACK_PARTNER.
      // rehit-attacker: shield-rehit's mirror, read on the attacker's own run -- begun with no damage (a first shield hit,
      // or a hit on a fighter it could not hurt), restarted where he, unhurt and in an attack, a special or ReboundStop
      // (44-69, 341 and up, 237), stands within 40 of a fighter who begins a fresh freeze there unhurt in a guard state
      // (178-182; a Yoshi's 341-345) and whose run ends with his: his second hit on a shield, which freezes its attacker
      // and its shielder alike (ftColl_80076ED8 writes the lander's dmg.x1914 on the shield hit as on any contact, doldecomp
      // 80d9ed0; the overwrite of his standing freeze is Fighter_procCollResolve's, CLAUDE.md, "two hits on one frame show
      // in the freeze"). The shielder's side is shield-rehit's, built; this side was measured 24/1 and not built
      // (OUTSTANDING.md 7a, "The rebuilt freeze's residue classified by a workflow", "A second shield hit not read").
      // The workflow census of 30 Dec 2026 (.cache/debug/residue30/wf/refute/census.mjs, UAA-und, over every October
      // game against the recorded count): 36 at a recorded restart, 1 without (20261001T192632 p2 f125, recorded 2>1,
      // rebuilt 9>8), 0 already read; the same with his run begun with damage, 19 against 6, refuted and not read. The
      // 40 is shield-rehit's bound, read off nothing. 24 of the 36 are also a back-to-back freeze (his Anim run under a
      // standing bit), which another reading names; this one stands alone. Measured with count-rebuild against HEAD
      // 67b7b5a (.cache/debug/residue30/build/uaa/count.txt, rehit-attacker-first on): D:/Slippi/2026-10 196 counts and 36
      // fresh freezes fixed against 1 fresh freeze broken, 2 counts still off -- the census's false mark, 20261001T192632
      // f125, where the shield's run begins a frame before the attacker's new freeze (recorded 2, 1 and then 7 at f126:
      // his first freeze ran out on f125, the second shield hit landing on f126, why the two are posted a frame apart not
      // read, as shield-entry's Falcos), its counts before it fixed; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): rehit-attacker October 41/13 fixed, 0/0 broken, main 806/293 fixed, 25/15 broken; the main breaks not read (SDS_NO_REBUILD_REHIT_ATTACKER=1).
      // Measured and not kept: the same asked in the nested search, at a segment's end before a later restart, moved
      // nothing on D:/Slippi/2026-10.
      // rehit-b2b-landing, measured and rejected (31 Dec 2026): rehit-attacker, and its first segment, asked too of a run
      // whatever its damage or length where the fighter's bit stood on the frame before its first -- a run back-to-back
      // cut, begun with his landing on a fighter (lane b2's BB_RAD, the workflow's trace of back-to-back's breaks,
      // .cache/debug/residue30/broken; D:/Slippi/doubles 20250413T184933 f1955 and 20220423T152528 f4766). Both runs are
      // righted by rehit-damaged (below) as well: each off alone leaves them right, both off breaks them
      // (.cache/debug/residue30/broken/Lb2b/one.mjs). With rehit-damaged on it moved no post: D:/Slippi/2026-10 nothing
      // (scripts/count-rebuild.mjs, .cache/debug/residue30/broken/Lb2b/oct-count-first.txt, the switch's tally
      // empty), the 184 batch games of the main collection nothing (Lb2b/census.mjs, batch-census-first.txt). Deleted,
      // with SDS_NO_REBUILD_REHIT_B2B_LANDING.
      const rehitAttacker = undamaged && process.env.SDS_NO_REBUILD_REHIT_ATTACKER !== "1";
      const rehitAttAt = new Set();
      const shielding = (k, o) => { const q = at(k, o), t = q?.actionStateId; return (t >= GUARD[0] && t <= GUARD[1]) || (q?.internalCharacterId === YOSHI_INTERNAL && t >= YOSHI_GUARD[0] && t <= YOSHI_GUARD[1]); };
      // rehit-nearest and rehit-clank (31 Dec 2026), two refusals of rehit-attacker read off the 201 runs on
      // D:/Slippi/doubles that 2b33690's readings broke (.cache/debug/residue30/broken/result.json, its trace and verify
      // lanes). rehit-nearest: the shielder's fresh freeze is not this fighter's second hit where another fighter, frozen
      // afresh and unhurt on that frame, stands nearer the shielder than he does -- the shield hit is that fighter's, his
      // own fresh freeze its lander's (ftColl_80076ED8 freezes the lander and the shield alike; which of two attackers
      // landed is inferred from nearness, not read off the game). Found on f5688 (20230110T163113 p3: a Jigglypuff 38 from
      // a shield refrozen 3 beside a Fox's down aerial 16 from it, her record 6..1 unbroken) and f2668 (20230108T103705 p3:
      // a Jigglypuff frozen 7 alone, a Sheik's hit on a Fox's shield a frame on, the Sheik the nearer). rehit-clank: not
      // asked of a run begun in ReboundStop (237) -- a clank's freeze is no attack landing on a shield, and the shield's
      // fresh freeze beside it is another fighter's (f1888, 20220517T201449 p0: a Fox clanked, frozen 9, a Jigglypuff's
      // aerial on a Sheik's shield four frames on (f1892), read as his second hit with the clank partner's 7 before it). Of the two
      // versions of rehit-clank the lanes built, 237 on the run's first frame (verify RA3) and 237 at the restart (RA3K),
      // the census gave identical results on every set; the first is built, as the cause states it. Of the nearest test,
      // b1's RA and b2's RA1 are one expression; verify-b1's census kept 200 of 200 fixes and removed 17 of 17 breaks,
      // verify-b2's lost 2 posts on its 152-game var set (below). Measured (.cache/debug/residue30/broken/Lrehit/census.mjs,
      // per post against the recorded count; each alone, the other off, against rehit-attacker off and HEAD): the 185
      // batch games and 4 more the lanes named (cb-*.json) -- rehit-nearest 36 of rehit-attacker's 38 fixes kept, 14 of
      // its 17 breaks removed, 0 new; rehit-clank 38 of 38 kept, 6 of 17 removed (all also removed by rehit-nearest, so
      // with it on rehit-clank moves nothing there), 0 new; 6 batch runs right that HEAD reads wrong, none the other way;
      // the other 134 games of verify-b2's var set (first3/cv-*.json, measured with rehit-late still in the copy) -- 43 of 43 fixes kept, nothing moved; D:/Slippi/2026-10
      // (scripts/count-rebuild.mjs, oct-count.txt) -- no count moved by either. rehit-nearest's 2 lost posts are
      // 20260625T195137 p3 f10254-10255, read off the dump (dump.mjs): a Sheik's down smash on a Dr. Mario's shield, both
      // frozen 7; two frames on a Captain Falcon's jab lands on a Samus's shield (both 3, the Falcon about 22.84 from it, the
      // Sheik 22.9: a margin of about 0.06), and three frames later the down smash refreezes that shield 7 -- the record's restart, which the rebuild
      // cannot see, the shielder's own run merged over it. HEAD restarts the Sheik on the jab's frame, wrong, and writes
      // the 7 6 before it right off the first partner; refused, the run reads as one count, 12 11. Two posts right by a
      // wrong restart, against 14 broken ones mended. SDS_NO_REBUILD_REHIT_NEAREST=1, SDS_NO_REBUILD_REHIT_CLANK=1.
      // rehit-late, measured and rejected the same day: rehit-attacker refused one frame into his run where the shielder
      // was in no guard state on the run's first frame and nobody else began a fresh freeze there -- the first shield hit's
      // partner posted a frame late, as shield-entry's (verify-b3, RA_ALONE: 254 of 254 fixes kept, 2 of 5 breaks
      // removed; 20260716T184053 p2 f3635, a Jigglypuff's forward aerial frozen 6 alone, a Sheik entering GuardSetOff a
      // frame on frozen 5, the record 6..1 unbroken). On the batch games it removed those 2 (f3635, 20220425T164747 f3066)
      // and broke 1 post HEAD reads right, 20250420T144831 p3 f7712, a Fox's up aerial frozen 4 alone and the shield entering
      // GuardSetOff a frame on frozen 4, where the record shows the restart (4 4 3 2 1) ~~: the same shape with a real second
      // hit, the run's length the shield's run plus one either way~~ (superseded by the lane's review, 31 Dec 2026: a Shy
      // Guy beside the Fox turns 1 to 3 there and its damage taken rises 0 to 5, his fresh freeze of 4 the plain hitlag of
      // 5 -- his first freeze an item strike, which the two mended runs do not show; read again as rehit-late-item,
      // above); October nothing moved. Not built (it adds a broken
      // count), with SDS_NO_REBUILD_REHIT_LATE.
      const rehitApart = (k, x, y) => Math.hypot(at(k, x).positionX - at(k, y).positionX, at(k, x).positionY - at(k, y).positionY);
      const rehitNearest = process.env.SDS_NO_REBUILD_REHIT_NEAREST !== "1";
      const rehitClank = process.env.SDS_NO_REBUILD_REHIT_CLANK !== "1" && at(a, slot)?.actionStateId === REBOUND_STOP;
      // rehit-damaged: rehit-attacker asked too of a run begun with damage beside him -- he unhurt on its first frame, its
      // d any d the run takes while he is unhurt: a fighter frozen afresh there, or named-d's or flyer-D's -- whose length is no freeze of that damage (!fitsLen). Such a run's d
      // is his victim's, which says nothing of his own freeze (a lander's is his hit's, Fighter_procCollResolve), so the
      // too-long test that would have found the second shield hit cannot. Read off the frames: D:/Slippi/doubles
      // 20220823T201709 f5550 (walk 5135, lane b0's cause), a Ganondorf's forward aerial split rightly by back-to-back at
      // f5561, his new run landing on a Jigglypuff (25.63, her freeze 11, the largest 25.63 gives 16, over his 12 frames)
      // and at f5562 on a Captain Falcon's shield frozen 11 afresh, ending with his run: before the split the merged run's
      // earlier damage made it too long and the shield's run was taken. Three lanes proposed it: b0 as here (RA_DAMAGED;
      // verify-b0 confirmed, 0 posts wrong on every set, 115 newly right over 666 games -- October 38, 64 in 28 main games
      // out of sample, 13 batch -- no back-to-back fix lost); b3 for a back-to-back-born run alone (B3_RA_DAMAGED; verify-b3
      // 4 of 46 breaks removed, 0 lost), which b0's holds; b2 for any run whose fighter's bit stood on the frame before,
      // whatever its damage or length (BB_RAD, rehit-b2b-landing above, deleted: b0's rights its two runs too). b0's kept
      // the most fixes with none newly wrong and is built. Against the recorded count, the switch off against all on
      // (scripts/count-rebuild.mjs, .cache/debug/residue30/broken/Lb2b/oct-count.txt): D:/Slippi/2026-10 38 counts and 19
      // fresh freezes fixed, none broken; the main collection's 184 batch games (Lb2b/census.mjs, batch-census.txt) 48 counts
      // fixed, four runs righted (f5550, BB_RAD's two, B3_RA_DAMAGED's 20221123T151528 f745), none broken. 31 Dec 2026
      // (SDS_NO_REBUILD_REHIT_DAMAGED=1; with SDS_NO_REBUILD_REHIT_ATTACKER=1 off as well).
      const rehitDamaged = process.env.SDS_NO_REBUILD_REHIT_DAMAGED !== "1" && process.env.SDS_NO_REBUILD_REHIT_ATTACKER !== "1" && !undamaged && !(rise(a, slot) > 0.001);
      // rehit-late-item (31 Dec 2026): rehit-late below, refused where the run's first frame shows an item struck -- an
      // item beside him (within 40 of his body's middle, he the nearest fighter) whose damage taken rises on that frame, or
      // a Yoshi's Story Shy Guy turning out of its flight (1 into 2 or 3). The lane's review found the case that made
      // rehit-late break a count, 20250420T144831 p3 f7712, to be no second shield hit of the same shape: a Shy Guy beside
      // the Fox turns 1 to 3 there and its damage taken rises 0 to 5, his fresh freeze of 4 the plain hitlag of 5, so his
      // first freeze is an item strike; the two runs rehit-late mends, 20260716T184053 f3635 and 20220425T164747 f3066,
      // list no item (.cache/debug/residue30/broken/Lrehit/review/). Measured and deleted the same day (scripts/count-rebuild.mjs, every switch off against on,
      // .cache/debug/residue30/merge2/): D:/Slippi/2026-10 nothing moved; D:/Slippi/doubles 2 counts and 2 fresh freezes
      // fixed against 2 counts and 3 fresh freezes broken (20221221T180610 f5253, 20260720T172937 f6118) -- no better than
      // rehit-attacker unrefused. With SDS_NO_REBUILD_REHIT_LATE_ITEM.
      const rehitOn = (k, o, end) => (rehitAttacker || (rehitDamaged && !fitsLen)) && !rehitClank && o !== slot &&
        freshRun(k, o) && runEnd(k, o) === end && !hurt(k, o) && shielding(k, o) && !hurt(k, slot) &&
        (attacking(k, slot) || at(k, slot)?.actionStateId === REBOUND_STOP) &&
        Math.hypot(at(k, o).positionX - at(k, slot).positionX, at(k, o).positionY - at(k, slot).positionY) <= 40 &&
        !(rehitNearest && slots.some((q) => q !== slot && q !== o && at(k, q) && freshRun(k, q) && !hurt(k, q) && rehitApart(k, q, o) < rehitApart(k, slot, o)));
      // own-landing: a run begun with damage whose length is no freeze that damage gives -- plain, electric or crouched,
      // to the cap -- restarted where another fighter is hurt, his posted freeze ending with this one and his lastHitBy
      // naming this fighter: a landing of his own inside his freeze, which sets the lander's freeze to the landing's own
      // (Fighter_procCollResolve; CLAUDE.md, "two hits on one frame show in the freeze"). Read off the stripped arms' blind
      // losses, 17 Dec 2026 (.cache/debug/blind-loss/cause.mjs, census.mjs): an attacker unhurt, his victim hurt as his
      // freeze ran on, the most common class of restart missed. Over every game of D:/Slippi/2026-10 against the recorded
      // count (.cache/debug/blind-loss/whole-set.txt): 107 counts more exact, 264 restarts fewer missed, 16 fewer read
      // where the record shows none. Every answer as the page reads it the same on both stripped versions of every
      // record set; blind, 48 lost at 3.7 to 46, 66 at 3.5 to 64, none newly lost (OUTSTANDING.md 7a, "An attacker's own
      // landing restarts his rebuilt freeze -- built"; SDS_NO_REBUILD_LANDING=1).
      // Measured and rejected the same day: a restart at any hurt of this fighter's own inside a run whose length fits no
      // freeze, or begun undamaged -- 538 restarts fewer missed but 93 more read where the record shows none (most a hit
      // whose new freeze matched the countdown, the rest a Fox laser's, which freezes nobody), and on the main collection
      // and the second set 1 answer as the page reads it turned open at each version; and a shield hit's second freeze
      // read as a restart, 7 counts fewer exact and 6 more read where none shows over the first 20 games.
      const hh = Math.trunc(whole(d) * Math.fround(1 / 3) + 3);
      // fit-plain: the run's whole length is a freeze of its first damage only by a figure his own first freeze can have --
      // the plain one always; the electric one only where the damage is his own (he is hurt on the run's first frame) and
      // mayShock allows it; the crouched one only where it is his own and post.crouchedAtHit stands there. The electric
      // multiplier and the crouch's x2/3 are the victim's alone (ftColl_8007A06C; crouch-start's comment): a lander's freeze,
      // or a fighter's whose run took its damage off the fighter frozen beside him, is the plain one, as lander-plain reads
      // it in the nested search (below). As fitsLen stood, a run whose length was the victim's electric or crouched figure,
      // or a crouched one on a fighter who was not crouched, was taken for one freeze, and the restarts inside it (a hurt
      // whose own freeze is the rest of it, his own landing, landsOn) were never searched for. The workflow's census over
      // every game of D:/Slippi/2026-10 against the recorded count (.cache/debug/residue30/wf/refute/census.mjs, preds
      // H5-fitslen-hurt and UAB-fitslen-landing): 43 restarts the rebuild missed, none where the record shows none, 131 it
      // already read. Measured (scripts/count-rebuild.mjs, this switch off alone; fixed against broken, counts/fresh):
      // D:/Slippi/2026-10 74 counts and 21 fresh freezes fixed,
      // none broken (.cache/debug/residue30/build/tipfit/count.txt); merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): fit-plain October 74/21 fixed, 0/0 broken, main 1,005/349 fixed, 4/1 broken; the main breaks not read. 30 Dec 2026 (SDS_NO_REBUILD_FIT_PLAIN=1).
      const fitPlain = process.env.SDS_NO_REBUILD_FIT_PLAIN !== "1";
      const fitOwn = rise(a, slot) > 0.001;
      const fitsLen = d > 0 && [hh, ...(mayShock(a, slot) && (!fitPlain || fitOwn) ? [Math.trunc(hh * 1.5)] : []), ...(!fitPlain || (fitOwn && at(a, slot)?.crouchedAtHit === true) ? [Math.trunc(hh * Math.fround(2 / 3))] : [])].map((x) => Math.min(20, x)).includes(e - a + 1);
      const ownLanding = !undamaged && !fitsLen && process.env.SDS_NO_REBUILD_LANDING !== "1";
      // landing-undamaged (26 Dec 2026; OUTSTANDING.md 7a, "A shield hit's attacker landing inside his freeze, rebuilt --
      // built"): own-landing's restart asked on a run begun with no damage -- a shield
      // hit's attacker landing on another fighter inside his freeze, her fresh freeze or her posted end fitting the rest of
      // his run -- the counts before it read off his partner where it is the run's earliest (D:/Slippi/2026-10
      // 20261001T190316 f2494-2510, a back aerial on a shield, both frozen 9, the aerial landing on a third fighter for 18 at
      // f2502, his freeze 9 afresh, hers the electric 13). Against the recorded count: D:/Slippi/2026-10 86 counts and 35
      // fresh freezes fixed against 6 and 2 (a landing whose freeze equals what was left, which the record cannot show);
      // D:/Slippi/doubles 1,567 and 560 against 20 and 10. On answers, stripped to 3.5.0 and 3.7.0, nothing turned on
      // either set, as the page answers or blind (arms LUd-*, mLUd-* against SRg-*, mSRg-*).
      const landingUndamaged = undamaged && process.env.SDS_NO_REBUILD_LANDING_UNDAMAGED !== "1";
      const landAt = new Set();
      // landing-cut's restarts on a run begun with no damage, each with its landing's own plain freeze.
      const cutAt = new Map();
      // inv-refreeze (26 Dec 2026): a run begun unhurt, the fighter in an attack or a special, whose length is no freeze
      // of the damage it took (that of the fighter he froze with), restarted where a fighter who began a fresh freeze with
      // him, that damage's own plain freeze long, runs out -- the rest of his run that same freeze again -- he still in an
      // attack or a special there, not hurt, nobody else beginning a freeze, and a fighter within 40 reading an invincible
      // hurtbox (post.hurtboxCollisionState 1): his hitbox meeting the invincible fighter, which freezes its lander alone at
      // his own hit's freeze (ftColl_80076ED8 writes the landing damage before it asks for invincibility; doldecomp
      // cf1955f, read 24 Dec 2026, OUTSTANDING.md 7a, "An undamaged run cut by hurts that chain, rebuilt — built", its "Read since"). D:/Slippi/2026-10
      // 20261001T192323 f5302-5317, an up aerial's 15 on a fighter, both frozen 8, the attacker frozen 8 again as hers runs
      // out, a fighter respawned at 0% 16 away. The counts before it are the partner's. Over D:/Slippi/2026-10 against the
      // recorded count (.cache/debug/hitlag-rebuild/switch-count-src-on.mjs, inv5-2026-10.txt): 68 counts and 11 fresh
      // freezes fixed, none broken; over D:/Slippi/doubles 904 and 151 fixed, 9 and 6 broken (inv5-doubles.txt), five
      // attackers whose freeze ran on unrestarted. Measured and not kept, on D:/Slippi/2026-10 (fixed against broken,
      // counts/fresh): the restart at e - L + 1 for any partner, 157/29 against 64/61; that with the damage's freeze the
      // partner's length, 118/22 against 30/35; at the partner's end with the rest not asked, 151/15 against 136/61; and
      // with it asked but the fighter not held to an attack at the restart, 68/11 against 2/4, the two breaks fighters in
      // a damage state (20261009T161031 f1797, f7826). OUTSTANDING.md 7a, "An attacker's hit on an invincible fighter
      // restarts his rebuilt freeze — built"; SDS_NO_REBUILD_INV_REFREEZE=1.
      const invRefreeze = !(rise(a, slot) > 0.001) && process.env.SDS_NO_REBUILD_INV_REFREEZE !== "1" && (() => { const t = at(a, slot)?.actionStateId; return (t >= 44 && t <= 69) || t >= 341; })();
      const invPartner = invRefreeze && d > 0 && !fitsLen ? slots.find((o) => o !== slot && freshRun(a, o) && runEnd(a, o) < e && runEnd(a, o) - a + 1 === hh) : undefined;
      const invK = invPartner && e - runEnd(a, invPartner) === hh ? runEnd(a, invPartner) + 1 : -1;
      const invHere = (k) => invPartner !== undefined && k === invK && (() => { const t = at(k, slot)?.actionStateId; return (t >= 44 && t <= 69) || t >= 341; })() && k > a && k <= runEnd(a, invPartner) + 1 && !(rise(k, slot) > 0.001) &&
        !slots.some((o) => o !== slot && freshRun(k, o)) &&
        slots.some((o) => o !== slot && at(k, o)?.hurtboxCollisionState === 1 && Math.hypot(at(k, o).positionX - at(k, slot).positionX, at(k, o).positionY - at(k, slot).positionY) <= 40);
      const invAt = new Set();
      // getup-strike: a getup or ledge attack -- DownAttackU 187, DownAttackD 195, CliffAttackSlow 256, CliffAttackQuick
      // 257, each of which makes a hitbox (DISC_ONLY_STATE_ACTIONS in src/framedata.mjs) -- strikes an item as an attack
      // does, for item-struck and needle-gone alike. Measured with every part below on (fixed counts/fresh starts against
      // broken): D:/Slippi/doubles 76/25 against 0/0, D:/Slippi/2026-10 11/5 against 0/0 (getup-doubles.txt,
      // getup-2026-10.txt in .cache/debug/hitlag-rebuild); it read 20250416T211305 f494-499, a Donkey Kong's getup attack
      // on two stuck needles, which needle-stuck alone had given to a shield beside them (3/1 broken there).
      // near-striker: the nearer frozen fighter that stands item-struck and needle-gone aside counts only where he could
      // himself have struck the item -- in an attack, a special, a guard state or the getup attacks; a fighter frozen in a
      // damage state is the item's victim or another's, not its striker. D:/Slippi/doubles 361/174 against 4/2,
      // D:/Slippi/2026-10 24/10 against 0/0 (near2-doubles.txt, near-2026-10.txt). The broken: 20221211T212829 f1864-1866,
      // a Donkey Kong's own landing on a fighter three frames before his strike on a Sheik's falling needles, which
      // needle-gone's first segment counts down to the needle; 20260720T172937 f9358-9359, beside a Shy Guy, not read;
      // and 20220909T005635 f1188, wrong both ways (7 against 3 here, 10 without). SDS_NO_REBUILD_NEAR_STRIKER=1 counts
      // any frozen fighter again. OUTSTANDING.md 7a, "A stuck, falling or knocked needle, and a getup attack, restart the
      // rebuilt freeze — built".
      const GETUP = process.env.SDS_NO_REBUILD_GETUP_STRIKE !== "1";
      const strikes = (t) => (t >= 44 && t <= 69) || t >= 341 || (GETUP && (t === 187 || t === 195 || t === 256 || t === 257));
      const couldStrike = (po) => process.env.SDS_NO_REBUILD_NEAR_STRIKER === "1" || (() => { const t = po.actionStateId; return strikes(t) || (t >= 178 && t <= 182); })();
      // item-struck: an attacker unhurt, his hitbox meeting an item's hurtbox, freezes alone -- the item's hit freezes its
      // lander and nobody else (ftColl_80076ED8's item branch, doldecomp cf1955f; inferred from the code, the freeze's
      // length not read) -- so a run he began on such a hit and then restarted on another one reads as one run too long
      // for any freeze. Read where a Shy Guy within 40 of him (his body's middle, y + 10) turns out of its flight, 1, into
      // 2 or 3 on the frame, he in an attack or a special, unhurt there, nobody else beginning a freeze there, and no
      // other fighter frozen nearer the Shy Guy than he is. Against the recorded count (switch-count-src-on.mjs, fixed
      // against broken, counts/fresh): D:/Slippi/2026-10 86/20 against 0/1, the one 20261002T224255 f10235, its count
      // now right, a restart to a lower count the record cannot show as fresh (struck3-2026-10.txt); D:/Slippi/doubles
      // 1,475/391 against 32/14 over 13 games, most a restart read one frame early, the true count at the turn still the
      // count before it, 20221221T230237 f3604 (struck3-doubles.txt). Measured and not kept on 2026-10: any change of
      // the Shy Guy's state, 94/24 against 23/9, the breaks its 3 to 4 once struck; any 1 to 2 or 3 with no nearest-
      // frozen test, 94/24 against 3/2, the break a Roy in Counter frozen beside it. Other items' turns (a Sheik's needle,
      // 18 of the 50 lone restarts with an item turning near, a Young Link's bomb, 7) not read or measured: a needle
      // turns as it lands on a fighter too, so its turn alone does not say what it met. OUTSTANDING.md 7a, "An attacker's hit on a Shy Guy restarts his rebuilt freeze — built";
      // SDS_NO_REBUILD_ITEM_STRUCK=1.
      const itemStruck = process.env.SDS_NO_REBUILD_ITEM_STRUCK !== "1";
      const struckAt = (k) => itemStruck && (() => { const t = at(k, slot)?.actionStateId; return strikes(t); })() && !(rise(k, slot) > 0.001) && !slots.some((o) => o !== slot && freshRun(k, o)) && (frames[k]?.items ?? []).some((it) => { if (it.typeId !== SHY_GUY) return false; const b = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId); const dist = (o) => Math.hypot(it.positionX - at(k, o).positionX, it.positionY - (at(k, o).positionY + 10)); return b && b.state === 1 && (it.state === 2 || it.state === 3) && dist(slot) <= 40 && !slots.some((o) => o !== slot && at(k, o) && flagByte(at(k, o).stateFlags, 2) & IN_HITLAG && couldStrike(at(k, o)) && dist(o) < dist(slot)); });
      // item-damaged: the same hit seen on the item -- its damageTaken (the Item Update's 0x1C, src/replayFlags.mjs,
      // readItemDamage) rising on the frame -- for any item, not only a Shy Guy's turn: a bomb's, a turnip's, a
      // boomerang's, an arrow's, a Shy Guy's that does not turn. Read where an item listed on the frame and the one before
      // takes damage on the frame, within 40 of his body's middle (y + 10), he in strikes(), unhurt, nobody else beginning
      // a freeze or hurt there, he the nearest of every fighter to the item, no other item within 20 of it on either frame
      // (a Shy Guy and a Blaster's gun, 74 or 75, not counted; the census below left out 74 alone), and he no Fox or Falco in his Blaster's states. The census
      // (.cache/debug/hitlag-rebuild/wf/refute-0/census2.mjs, refine2.mjs, over all 329 replays of D:/Slippi/2026-10, the
      // items cut to the final rollback copy, against the recorded count): the item's damage rising beside a striker,
      // 353 at a restart against 40 without (refine-total.txt's damage branch; 373 against 52 with the fireball branch
      // below); nearest of all, nobody else hurt and no other item within 20, 281 against 4;
      // and with the Blaster left out, 281 against 2 -- 20261014T162126 f4355 (a bomb hit for 9, its plain freeze 6,
      // exactly the countdown's, so the record cannot show it) and 20261014T154009 f11210 (a Mario's Cape, 344, on a Shy
      // Guy taking 6, no freeze recorded; not read). The other-item test drops item-on-item hits -- a Fox laser on a
      // needle, a Falco's Phantasm (57) trailing over Shy Guys -- and costs 25 right fires (bombs beside bombs 11, needles
      // beside needles 11, a stored needle 1, item 83 2). The workflow's branch for a Mario fireball gone with life left, 20 against 12, is not built.
      // Asked after needle-gone and yl-pulse, whose chains read those items' restarts: asked before them it took a stuck
      // needle knocked by a Falco's down aerial (D:/Slippi/2026-10 20261001T214458 f8663, its damage 0 to 12) from
      // needle-knock, and the run's first segment, read off the chain, went 7 to 14 (7 counts broken, the first count run).
      // Against the recorded count (count12.mjs, .cache/debug/hitlag-rebuild/c15, each switch off alone against all on,
      // the build as committed), with its chain and every part of it (below): over every doubles game of D:/Slippi/doubles,
      // 678 counts and 120 fresh freezes fixed against 2 and 1 broken -- 20230106T162257 f4698-4700, a Fox's reflector
      // meeting a run of a Sheik's needles, its restarts at f4700 and f4706 found by nothing, not read; over every doubles
      // game of D:/Slippi/2026-10, 54 and 11 against none. ~~285 and 94 against 2 and 2, and 25 and 9 against none~~ (c4
      // and c5, as first built: their second fresh freeze broken was 20220608T235514 f4060, read since by the chain's gone
      // needle, below). Before the chain, 227 and 91 against 11 and 6, and 23 and 9 against 1 and 1. The alone test off (no chain), 8 counts and 8 fresh freezes fixed against 47 and 29 broken on the main
      // collection, 12 and 4 against 12 and 3 on 2026-10; the Blaster test moved no count on either. OUTSTANDING.md 7a, "An item's damage taken restarts the striker's rebuilt
      // freeze — built"; SDS_NO_REBUILD_ITEM_DAMAGED=1, the parts SDS_NO_REBUILD_ITEM_DAMAGED_ALONE=1 (no other-item test)
      // and SDS_NO_REBUILD_ITEM_DAMAGED_BLASTER=1 (a Blaster user read too).
      const itemDamaged = process.env.SDS_NO_REBUILD_ITEM_DAMAGED !== "1", damagedAlone = process.env.SDS_NO_REBUILD_ITEM_DAMAGED_ALONE !== "1", damagedBlaster = process.env.SDS_NO_REBUILD_ITEM_DAMAGED_BLASTER !== "1";
      // damagedRise: such damage taken on k (0 where none), whose own hitlag is the striker's freeze there -- of two or
      // more, the last listed's (item-damaged-last). A fighter's hitbox on an item sets the fighter's dmg.x1914 to the
      // hit's damage by a plain write (it/itcoll.c at doldecomp/melee 80d9ed0, the hurtbox loop's `fighter->dmg.x1914 =
      // dmg`), not by the larger as a hit on a fighter keeps it (ft/ftcoll.c's `if (int_dmg.v > fp0->dmg.x1914)`), so of
      // two items struck on one frame the one the game takes last sets his freeze. Measured
      // (.cache/debug/hitlag-rebuild/item-freeze2.mjs; c8/item-freeze2-main.txt, c8/item-freeze2-oct.txt): a fighter
      // beginning a fresh freeze unhurt beside two or more items that took damage, he the nearest to each within 40 --
      // the last listed item's damage gives his count on 220 of 221 such frames of D:/Slippi/doubles and 12 of 12 of
      // D:/Slippi/2026-10; the largest on 207 and 11, the smallest on 210 and 12. The one it misses, 20220413T222257 f8264
      // (two Shy Guys taking 7 each, his count 7, not 5), not read. SDS_NO_REBUILD_ITEM_DAMAGED_LAST=1 takes the largest.
      const damagedLast = process.env.SDS_NO_REBUILD_ITEM_DAMAGED_LAST !== "1";
      const damagedRise = (k) => itemDamaged && (() => { const p = at(k, slot); if (!p || !strikes(p.actionStateId)) return false; return !(damagedBlaster && (p.internalCharacterId === FOX_INTERNAL || p.internalCharacterId === FALCO_INTERNAL) && p.actionStateId >= BLASTER_FIRST && p.actionStateId <= BLASTER_LAST); })() && !(rise(k, slot) > 0.001) && !slots.some((o) => o !== slot && (newFreeze(k, o) || rise(k, o) > 0.001)) && (frames[k]?.items ?? []).reduce((most, it) => ((r) => damagedLast ? (r > 0 ? r : most) : Math.max(most, r))((() => {
        const b = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId);
        if (!b || !(it.damageTaken > b.damageTaken)) return 0;
        const dist = (o) => Math.hypot(it.positionX - at(k, o).positionX, it.positionY - (at(k, o).positionY + 10));
        if (!(dist(slot) <= 40) || slots.some((o) => o !== slot && at(k, o) && dist(o) < dist(slot))) return 0;
        const beside = (list, self) => (list ?? []).some((x) => x.spawnId !== self.spawnId && x.typeId !== SHY_GUY && !BLASTER_GUN_ITEMS.includes(x.typeId) && Math.hypot(x.positionX - self.positionX, x.positionY - self.positionY) <= 20);
        return damagedAlone && (beside(frames[k - 1]?.items, b) || beside(frames[k]?.items, it)) ? 0 : it.damageTaken - b.damageTaken;
      })()), 0) || 0;
      const damagedAt = (k) => damagedRise(k) > 0;
      // landing-cut: his own landing inside a run -- another fighter hurt there and frozen afresh, her lastHitBy and
      // x221F_b5 his, he unhurt -- sets his freeze to the landing's own (Fighter_procCollResolve), whether or not it runs
      // to the run's end; asked by the nested search (SDS_NO_REBUILD_LANDING_CUT=1). Measured 29 Dec 2026 against the
      // recorded freeze, each switch off alone against all on (.cache/debug/hitlag-rebuild/c25/): D:/Slippi/doubles 1,130
      // counts and 181 fresh freezes fixed, none broken; D:/Slippi/2026-10 50 and 7.
      const landingCut = process.env.SDS_NO_REBUILD_LANDING_CUT !== "1";
      const strikerFreezes = (k) => freezesOut(k, slot);
      // The damage an item listed on k and the frame before took on k, within 40 of him: a fighter's hitbox on an item writes
      // the item's damage taken from the hit's own figure, a smash's charge in it (it/itcoll.c), so where the item is still
      // listed it says which hitbox met it.
      const struckRise = (k) => (frames[k]?.items ?? []).reduce((most, it) => { const b = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId); const p = at(k, slot); return b && p && it.damageTaken > b.damageTaken && Math.hypot(it.positionX - p.positionX, it.positionY - (p.positionY + 10)) <= 40 ? Math.max(most, it.damageTaken - b.damageTaken) : most; }, 0);
      const landsOn = (k, o) => o !== slot && hurt(k, o) && !noFreeze(k, o) && freshRun(k, o) && at(k, o)?.lastHitBy === Number(slot[1]) &&
        ((flagByte(at(k, o).stateFlags, 5) & 0x04) !== 0) === (slot[0] === "followers");
      // needle-gone: a Sheik's needle that meets a shield, a reflector or a hitbox is gone on the frame, and freezes the
      // fighter it met alone, nobody hurt -- a chain of them on a shield restarts his freeze at each, the run one too long
      // for any freeze (traced: 20261029T222050 f7892-7910, a Donkey Kong's shield; 20261012T172602 f2316-2330, a Fox's
      // reflector, 360, frozen 4 every 3 frames; 57 of the 60 lone restarts on D:/Slippi/2026-10 with an item gone within
      // 40 were needles, .cache/debug/hitlag-rebuild/lone-item-gone-2026-10.txt). Read where a needle flying (state 0) on
      // the frame before, younger than its last age, within 40 of his body's middle (y + 10), is gone on the frame, he in
      // an attack, a special or a guard state (178-182), unhurt there, nobody else beginning a freeze or hurt there, and
      // no other fighter frozen nearer the needle than he is. The freeze such a hit gives is not read off the game: every
      // restart in the run is read (the chain), each counting the run's last stretch, or running out at the next restart
      // where that stretch is longer, and the counts before the first counting the same or, for a run begun with damage,
      // that hit's plain freeze (the first). Against the recorded count (switch-count-src-on.mjs, fixed against broken,
      // counts/fresh): D:/Slippi/2026-10 45/32 against 0/4, the four a restart to a lower count the record cannot show as
      // fresh, their counts right (gone7-2026-10.txt); D:/Slippi/doubles 1,105/621 against 32/26, most a guard chain
      // whose needles froze it for different lengths, 20260730T142652 f4360 a Marth in Counter's catch, 370 (gone7-doubles.txt).
      // Each part against the build without it alone, on 2026-10: the chain 32/11 against 3/3, the first 18/3 against 3/2.
      // Measured and not kept on 2026-10: any needle gone in any state of his,
      // 116/53 against 235/88, the breaks fighters in damage states; in any of his attack or guard states but the needle
      // in any state, 96/44 against 97/38, the breaks needles stuck in a stage (state 2) running out; flying only, no
      // nearest test, 17/21 against 29/9; no age test, 17/21 against 11/5, the breaks needles flying out their life; no
      // other-hurt test, 17/21 against 2/2, a needle landing on another fighter. Other items gone not read.
      // OUTSTANDING.md 7a, "A Sheik's needle on a shield or a reflector restarts the rebuilt freeze — built";
      // SDS_NO_REBUILD_NEEDLE_GONE=1, the parts SDS_NO_REBUILD_NEEDLE_CHAIN=1 and SDS_NO_REBUILD_NEEDLE_FIRST=1.
      const needleGone = process.env.SDS_NO_REBUILD_NEEDLE_GONE !== "1";
      // needle-stuck, needle-fall: a needle stuck (2) or falling (1), gone short of its stand in that state, met something
      // as a flying one gone young did. D:/Slippi/doubles 549/98 against 3/1 (the getup attack above, read since) and
      // 557/208 against 0/0; D:/Slippi/2026-10 38/7 and 4/2, both against 0/0 (stuck-*.txt, fall-*.txt).
      // needle-knock: a stuck needle struck by a hitbox turns to its state 4 and stays listed (20261023T213446 f2889, a
      // Jigglypuff's up aerial), read as gone. D:/Slippi/doubles 199/34, D:/Slippi/2026-10 14/1, both against 0/0
      // (knock-*.txt). SDS_NO_REBUILD_NEEDLE_STUCK=1, SDS_NO_REBUILD_NEEDLE_FALL=1, SDS_NO_REBUILD_NEEDLE_KNOCK=1.
      const STUCK_ON = process.env.SDS_NO_REBUILD_NEEDLE_STUCK !== "1", FALL_ON = process.env.SDS_NO_REBUILD_NEEDLE_FALL !== "1";
      const needleLive = (b, k) => {
        if (b.state === 0) { let j = k - 1; while (j > k - 40 && (frames[j - 1]?.items ?? []).some((x) => x.spawnId === b.spawnId)) j--; return k - 1 - j < NEEDLE_LAST_AGE; }
        const cap = b.state === 2 && STUCK_ON ? NEEDLE_STUCK_LAST : b.state === 1 && FALL_ON ? NEEDLE_FALL_LAST : -1;
        if (cap < 0) return false;
        let j = k - 1; while (j > k - 1 - cap - 2 && (frames[j - 1]?.items ?? []).some((x) => x.spawnId === b.spawnId && x.state === b.state)) j--;
        return k - 1 - j < cap;
      };
      // needle-bounce (27 Dec 2026): a needle need not go when it meets something. One flying (state 0) that meets a shield
      // turns to its state 4 and stays listed -- standing where it met for the frames of its own freeze, then bouncing up
      // (velocityY about +2.0 to +2.7) -- and one falling (state 1) that a hitbox meets does the same; the shield or the
      // striker is frozen as by a needle gone (needle-gone, above). Read as gone by goneAt: part A, a needle flying on the
      // frame before, live by needleLive's age, listed in state 4 on the frame, the fighter in a guard state (178-182), the
      // needle at least 1.5 above his feet there (signed: a needle at the floor's height bounced off the floor, 0 restarts
      // against 13 in the census below); part B, a needle falling on the frame before, live by its 29-frame fall, listed in
      // state 4 with velocityY above 0, the fighter in strikes() (an attack, a special or a getup attack). Every other goneAt
      // test stands: within 40 of his middle, he unhurt, nobody else beginning a freeze or hurt, no nearer frozen striker.
      // Part A is not asked in attack states (3 restarts against 80 in the census). Traced: D:/Slippi/2026-10 20261014T150001
      // f1547, players 3 in GuardSetOff, a needle gone at f1545 freezing him 3 and the next turning to 4 at 11.6 above his
      // feet two frames on, recorded 3 afresh; 20261019T194028 f1037 and 20261020T153405 f3830, chains on a shield; part B
      // 20261001T214812 f23, an up aerial frozen 3 on a Sheik as her dropped needle falls into it, frozen 3 afresh. The census
      // (.cache/debug/hitlag-rebuild/wf/refute-2/census.mjs, out-*.txt, over every cached game of D:/Slippi/2026-10 against
      // the recorded count): 28 fires at a restart or a fresh start, 0 where the record shows neither; inside a run 17
      // against 0; the unsigned height test's one wrong fire 20261019T185301 f438, a floor bounce 23 below a Fox on a
      // platform. A bounced needle in the chain and first segment below is read as any gone one.
      // Against the recorded count (.cache/debug/hitlag-rebuild/count3.mjs, c3/; each switch off alone against the build
      // with yl-pulse, tip-early and needle-bounce all on; fixed against broken, counts/fresh): D:/Slippi/2026-10 43/12
      // against 0/0, part B alone 1/1; D:/Slippi/doubles 1,238/334 against 14/7, part B alone 197/64 against 0/0,
      // bounce-end alone 5/2 against 0/0. The doubles breaks, traced: 20221203T004028 f947-949 and 20221211T214130
      // f2923-2924, the chain's other segments (needle-hurt-end and needle-partner, below, would read them);
      // 20220501T203557 f6796-6797, a second shield hit at f6796 (another fighter frozen 5 afresh beside the shield, his run
      // ending at f6800) that neither build finds -- shield-rehit asks his run to end with the segment's, and the bounce at
      // f6798 restarts the shield inside it -- the counts without the bounce right there by chance (its first segment's
      // countdown); 20250428T184147 f4339-4341, a bounce credited to the shield (players 3, 13 from the needle) where the
      // record shows the getup attacker behind it (players 1, 21 away, frozen with the shield at f4339) refrozen 5 and the
      // shield running on: the nearest test does not read the hitbox's reach; and 20220425T165524 f4100-4103, a ~~Young
      // Link's~~ Falco's shield (internal character 22, read 29 Dec 2026; players 0, f4095-4112) bounced at f4095, f4098 and f4100 and a needle gone at f4104 and f4107, every
      // one a recorded restart of 4, then hurt by a needle through the shield at f4109 -- a hurt the undamaged run's search
      // does not take, so needle-gone's chain reads its last stretch, f4107 to the run's end, 6 frames, as each needle's
      // freeze, 6 where the record shows 4: the chain's height, not the bounce (needle-gone's own, met here first because
      // the bounces made the chain); the counts without the bounce right at f4100-4103 by chance (the run's countdown from
      // its first frame, 9, reaching them). The two fresh freezes 20220413T220530 f1376 and 20220615T232103 f4320 are
      // restarts to a lower count than the run's countdown, which the fresh test cannot show, their counts off with the
      // reading and without it. Of the 7 fresh freezes broken (the merge's review, 28 Dec 2026, its scratch copy
      // .cache/debug/review-three/fresh*.mjs): 20221211T214130 f2925 and 20250428T184147 f4342 follow the count breaks
      // above; 20220413T220530 f1376 and 20220615T232103 f4320 as said; and 20221222T144921 f4133, 20220327T010553 f7231
      // and 20220531T210850 f4177 the same shape -- a shield's first freeze of 7, 6 and 7 restarted by the bounce at 3, the
      // bounce's count right (3 2 1 as recorded) and the first segment read 3 2 1 where the record shows 7 6 5 (6 at f7230),
      // the counts there off without the reading too (6 5 4, 4, 8 7).
      // bounce-end: no bounce on the run's last frame, a restart that leaves a freeze of one frame, which no hit gives (plain
      // 3 or more, crouched 2 or more): D:/Slippi/doubles 20230108T120433 f7996, a Sheik's dropped needle turning to 4 beside
      // a fighter in a special whose freeze was running out (recorded 1, no restart) (SDS_NO_REBUILD_NEEDLE_BOUNCE_END=1).
      // Measured and not kept, the workflow's two more (27 Dec 2026; scratchpad results r1 and r3, the review of r1):
      // needle-hurt-end, a hurt inside the chain's run by a needle of its owner's (b.owner === lastHitBy) pushed among
      // its restarts -- D:/Slippi/doubles 65/7 against 3/0 and D:/Slippi/2026-10 8/1 against 0/0 on its own, and the
      // reading 20220425T165524 above wants -- not kept because it asks the needle's owner, and for a replay older than
      // 3.6 the freeze is rebuilt before the item owners (src/frameReads.mjs, and scripts/lib/strip-fields.mjs the same),
      // so it could never fire where it is needed, the count harness reading recorded owners (read since without the owner,
      // needle-hurt below, 29 Dec 2026); and needle-partner, a chain's
      // first segment read off a fighter frozen with the shield -- D:/Slippi/doubles 56/11 on its own -- not kept because it
      // moved runs with no bounce in them and copied the getup attacker's 8-frame run at 20250428T184147 f4339-4341
      // (above) as 8, 7, 6 where the shield shows 5, 4, 3. The review also found: bounce-end asks the outer run's e, so it
      // stops no bounce on a nested segment's last frame; and part A's height test rules out only the floor under him, not
      // a platform or a wall above a shield within 40 (no such case met).
      // Measured and not kept (near-striker for bounces): no bounce where any fighter frozen in strikes() stands within 40 of
      // the needle, nearer or not -- 0/0 against 0/0 on D:/Slippi/2026-10, but on D:/Slippi/doubles it drops
      // 20221222T144921 f4133, a bounce off players 1's shield with the aerial that hit it (players 0) frozen 15 from the
      // needle, recorded 3 afresh for the shield and the aerial running on: which of the two met the needle is the geometry.
      // OUTSTANDING.md 7a, "A Young Link's bomb's pulse on a shield, a bounced needle and a tip a frame early, rebuilt —
      // built"; SDS_NO_REBUILD_NEEDLE_BOUNCE=1 (parts A and B and bounce-end), SDS_NO_REBUILD_NEEDLE_RISE=1 (part B alone).
      const BOUNCE_ON = process.env.SDS_NO_REBUILD_NEEDLE_BOUNCE !== "1", RISE_ON = process.env.SDS_NO_REBUILD_NEEDLE_RISE !== "1";
      const bounced = (b, k) => {
        if (!BOUNCE_ON || (process.env.SDS_NO_REBUILD_NEEDLE_BOUNCE_END !== "1" && k >= e)) return false;
        const n = (frames[k]?.items ?? []).find((x) => x.spawnId === b.spawnId && x.state === 4), p = at(k, slot);
        if (!n || !p) return false;
        const t = p.actionStateId;
        if (b.state === 0) return t >= 178 && t <= 182 && n.positionY - p.positionY >= 1.5;
        if (b.state === 1) return RISE_ON && strikes(t) && n.velocityY > 0;
        return false;
      };
      const goneAt = (k) => needleGone && (() => { const t = at(k, slot)?.actionStateId; return strikes(t) || (t >= 178 && t <= 182); })() && !(rise(k, slot) > 0.001) && !slots.some((o) => o !== slot && (newFreeze(k, o) || rise(k, o) > 0.001)) && (frames[k - 1]?.items ?? []).some((b) => b.typeId === SHEIK_NEEDLE && needleLive(b, k) && (!(frames[k]?.items ?? []).some((x) => x.spawnId === b.spawnId) || (process.env.SDS_NO_REBUILD_NEEDLE_KNOCK !== "1" && b.state === 2 && (frames[k]?.items ?? []).some((x) => x.spawnId === b.spawnId && x.state === 4)) || bounced(b, k)) && (() => { const dist = (o) => Math.hypot(b.positionX - at(k, o).positionX, b.positionY - (at(k, o).positionY + 10)); return dist(slot) <= 40 && !slots.some((o) => o !== slot && at(k, o) && flagByte(at(k, o).stateFlags, 2) & IN_HITLAG && couldStrike(at(k, o)) && dist(o) < dist(slot)); })());
      // needle-hurt: a needle that hurts him inside a needle chain's run is a restart of the chain, as a gone one is --
      // D:/Slippi/doubles 20220425T165524 f4095-4112, a Falco's shield (players 0, in 181) restarted at 4 by bounces and
      // gone needles at f4095, f4098, f4100, f4104 and f4107, then hurt for 3 at f4109 by a needle flying on f4108 and gone
      // (id 33, 14 from his middle), his lastHitBy the Sheik's port: the record 4 3 2 1 from f4109, read 6 5 4 3 with the
      // chain's last stretch from f4107 taken as every needle's freeze. Built without the needle's owner, which an older
      // replay does not record and the rebuild runs ahead of (the reason needle-hurt-end, below, was not kept): the hurt's
      // lastHitBy naming a players slot whose character is a Sheik (7) on the frame or the one before, a needle flying on
      // the frame before, live by needleLive's age, gone on the frame, within 40 of his middle, nobody else beginning a
      // freeze or hurt. Read only in needle-gone's chain (SDS_NO_REBUILD_NEEDLE_HURT=1).
      const needleHurtAt = (k) => needleGone && process.env.SDS_NO_REBUILD_NEEDLE_HURT !== "1" && hurt(k, slot) && !noFreeze(k, slot) &&
        !slots.some((o) => o !== slot && (newFreeze(k, o) || rise(k, o) > 0.001)) &&
        (() => { const by = at(k, slot)?.lastHitBy; return by >= 0 && by < 4 && [k, k - 1].some((n) => at(n, ["players", String(by)])?.internalCharacterId === 7); })() &&
        (frames[k - 1]?.items ?? []).some((b) => b.typeId === SHEIK_NEEDLE && b.state === 0 && needleLive(b, k) && !(frames[k]?.items ?? []).some((x) => x.spawnId === b.spawnId) &&
          Math.hypot(b.positionX - at(k, slot).positionX, b.positionY - (at(k, slot).positionY + 10)) <= 40);
      // yl-pulse: a Young Link's bomb exploding (59 in its state 5) makes a fresh hitbox of 2 three times, three frames
      // apart (YL_BOMB above), and each pass that meets a shield freezes it 3 afresh, nobody hurt -- so a shield beside one
      // reads as one run too long for any freeze, cut every three frames. Read where, at a frame inside his run, he stands
      // in GuardSetOff (181; a Yoshi's guard, 341-345), not hurt there, his hurtbox not invincible (hurtboxCollisionState
      // not 1), and a bomb in its state 5 lists its expirationTimer at 79, 76 or 73, changed from the frame before (the
      // bomb not frozen in its own hitlag), within 10 of his body's middle (x, y + 10). Traced: D:/Slippi/2026-10
      // 20261014T160203 f879-887 (a Fox's shield, three pulses at f879, f882 and f885, recorded 3, 2, 1 three times, read
      // 9 down), 20261014T162126 f4657-4665, 20261014T153721 f356-364, 20261014T154009 f48-56. The workflow census of
      // 27 Dec 2026 (.cache/debug/hitlag-rebuild/wf/refute-1/census2.mjs, census2.txt, fires.json), over every cached
      // Young Link game of D:/Slippi/2026-10 against the recorded count: within 10, 37 pulses at a recorded restart and 0
      // without; within 15, 51 against 3 (in GuardSetOff) to 9 (any guard state) -- 10 kept. Every restart in the run is
      // read (the chain), as needle-gone's: each pulse counting the run's last stretch, 3, or running out at the next where
      // that stretch is longer, and the counts before the first counting the same, or the plain freeze of a damage
      // that began the run where that reaches the first pulse.
      // Narrowed and widened by trace: the workflow's predicate also asked that nobody else begin a fresh freeze at the
      // pulse (struckAt's test), which passed over real pulses beside a hit far off -- 20261014T152110 f8571, a Fox's
      // landing on a Mario 21 away, and D:/Slippi/doubles 20260804T203923 f160, a Jigglypuff's on a Falco some 60 away --
      // and so is not asked: against the build with it, over the Young Link games, D:/Slippi/2026-10 2 counts and 1 fresh
      // freeze more fixed, D:/Slippi/doubles 5 and 1, none broken either way (asking it only within 40 of him moved
      // nothing on 2026-10). And the first segment is left to the readings above where the run began with damage whose
      // plain freeze does not reach the first pulse: the damage is then another fighter's, which says nothing of the
      // shield's freeze (20261014T151621 f792-796, the bomb's first pass hurting a Mario 2.0, frozen 3, and freezing the
      // shield beside him 7, recorded 7 down to 3; written as run out at the first pulse, 5 down to 1, 5 counts broken).
      // Against the recorded count over every game (switch-count-src-on.mjs, fixed against broken, counts/fresh):
      // D:/Slippi/2026-10 81/28 against 2/1, D:/Slippi/doubles 10/4 against 0/0 (two chains, 20260708T171814 f7053-7061
      // and 20260804T203923 f154-162). The 2/1 is one run, 20261014T160911 f9590-9592: its first two frames (the partner
      // case below, unknowable here) and its first pulse, f9592, whose count it now reads right, 3, a restart to a lower
      // count (10 to 3) that the record cannot show as fresh.
      // With the three of 27 Dec merged (.cache/debug/hitlag-rebuild/count3.mjs, c3/, each switch off alone against the
      // build with all three on, over every game): D:/Slippi/2026-10 97/28 against 2/1 (the same run), the chain alone
      // 44/13 against 0/0; D:/Slippi/doubles 12/4 and 6/2 against 0/0.
      // The chain alone, against the build without it, over the Young Link games: D:/Slippi/2026-10 43/13 against 0/0,
      // D:/Slippi/doubles 6/2 against 0/0 (SDS_NO_REBUILD_YL_PULSE_CHAIN=1 writes it not: an undamaged run's first freeze
      // then running out at the last pulse, ran-out's; a run whose damage is another fighter's fresh freeze beside it, not
      // undamaged, reading the look-ahead less its marks -- the merge's review, 28 Dec 2026).
      // Measured and not kept: the first segment read off a partner -- the fighter who began a fresh freeze unhurt beside
      // him on the run's first frame, as shield-rehit reads it -- moved only 20261014T160911 f9590-9591, from 3, 2 to 5, 4,
      // the true 11, 10 (a Mario's attack on the shield, frozen 11 with it, his own run restarted by the bomb's pass
      // at f9592, so its length is nowhere in the frames). And shield-bomb (below), a chain of 3s for any GuardSetOff run
      // beside an exploding bomb within 30, rejected the day before: this reads each pass by its own timer and the shield's
      // body, not the run's length. 27 Dec 2026 (OUTSTANDING.md 7a, "A Young Link's bomb's pulse on a shield, a bounced needle
      // and a tip a frame early, rebuilt — built"; SDS_NO_REBUILD_YL_PULSE=1).
      const ylPulse = process.env.SDS_NO_REBUILD_YL_PULSE !== "1";
      // yl-pulse-wide: the reach 16, not 10. The workflow census of 30 Dec 2026 (.cache/debug/residue30/wf/refute/census.mjs,
      // UOY-pulse-10-16, every October game, pulseAt's own test in GuardSetOff alone): between 10 and 16, 10 pulses at a
      // recorded restart, 0 without, 1 already read, all on 14 Oct; between 16 and 20, 0 against 1. The reach is not the
      // game's hit test (the bomb's box against the shield's bubble, not read): pulses at 12-14 froze nothing in three cases
      // the 27 Dec census found (20261014T151621 f800, 20261014T160543 f2238, 20261014T162939 f7468), the shield's freeze
      // running out, but none of those inside a standing run. A guess bounded by the census. Measured with count-rebuild
      // against HEAD 67b7b5a (.cache/debug/residue30/build/uaa/count.txt): D:/Slippi/2026-10 32 counts and 10 fresh freezes
      // fixed, none broken; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): yl-pulse-wide October 32/10 fixed, 0/0 broken, main 6/2 fixed, 0/0 broken; the main breaks not read
      // (SDS_NO_REBUILD_YL_PULSE_WIDE=1).
      const pulseReach = process.env.SDS_NO_REBUILD_YL_PULSE_WIDE !== "1" ? 16 : 10;
      const pulseAt = (k) => ylPulse && (() => {
        const p = at(k, slot), t = p?.actionStateId;
        if (!(t === GUARD_SET_OFF || (p?.internalCharacterId === YOSHI_INTERNAL && t >= YOSHI_GUARD[0] && t <= YOSHI_GUARD[1]))) return false;
        if (p.hurtboxCollisionState === 1 || rise(k, slot) > 0.001) return false;
        return (frames[k]?.items ?? []).some((it) => {
          if (it.typeId !== YL_BOMB || it.state !== YL_BOMB_EXPLODING || !YL_PULSES.includes(it.expirationTimer)) return false;
          const b = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId);
          return b && b.expirationTimer !== it.expirationTimer && Math.hypot(it.positionX - p.positionX, it.positionY - (p.positionY + 10)) <= pulseReach;
        });
      })();
      // inv-own (measured and not kept, 26 Dec 2026): the 20 invincible refreezes at another length than the first freeze
      // (D:/Slippi/2026-10 20261001T213209 f3544, 6 after 8), read as a restart whose rest is the plain freeze of a hitbox he
      // has out there (getMoveDamageWindows at his counter), staled as his first hit was (its damage over a hitbox out on
      // the run's first frame), a fighter hurt on that frame naming him and nobody else beginning a freeze between. Against
      // the recorded count (switch-count-src-on.mjs, fixed against broken, counts/fresh; invown*-*.txt): asked at any frame
      // up to the partner's end, D:/Slippi/2026-10 44/7 against 8/5; asked only at the partner's end, D:/Slippi/2026-10 19/3
      // against none, D:/Slippi/doubles 266/26 against 43/27. The breaks are restarts at another frame than the one asked
      // -- 20221121T214041 f6722, a forward smash's attacker restarted as an invincible fighter running past reaches its
      // hitbox, the partner's end two frames later: when the restart comes is the hitbox's and the hurtbox's geometry, which
      // the rebuild does not read, and the partner's end only coincides with it.
      // shield-bomb (measured and not kept, 26 Dec 2026): a shielder in GuardSetOff (181) on a run begun with no damage,
      // nobody else beginning a freeze, a Young Link's bomb (59) exploding (its state 5) within 30 of her, read as a chain
      // of freezes of 3 (D:/Slippi/2026-10 20261014T154009 f48-56, a Young Link's own bomb at his shield). Against the
      // recorded count over D:/Slippi/2026-10 (fixed against broken, counts/fresh; bomb*-2026-10.txt): for any shielder,
      // 54/18 against 140/43, bombs thrown at another's shield freezing it 7 down; held to a Young Link shielder and a run
      // a whole number of 3s, 24/8 against 15/5, his own bomb freezing his shield 6 straight as often as 3 and 3. Which of
      // the bomb's three explosions landed is not read here.
      // own-fit: the fighter he lands on frozen afresh there, her own hit's freeze (plain, electric or crouched) ending with
      // his run, though her run goes on -- she is frozen again as it ends, so her look-ahead runs past his (D:/Slippi/doubles
      // 20260730T153231 f7304, a Captain Falcon's second landing in one aerial, its 14 on a fighter frozen 7 to f7310 and
      // again at f7311, his freeze 7 read as the countdown of his 11-frame run; the hit wrong blind at 3.5.0 and 3.7.0).
      // 22 Dec 2026 (OUTSTANDING.md 7a, "A Peach's pulled item owned by her, rebuilt — built"; SDS_NO_REBUILD_OWN_FIT=1).
      const ownFit = process.env.SDS_NO_REBUILD_OWN_FIT !== "1";
      const landedOn = (k, o, end) => o !== slot && hurt(k, o) && !noFreeze(k, o) && at(k, o)?.lastHitBy === Number(slot[1]) && count(k, o) > 0 &&
        (k + count(k, o) - 1 === end || (ownFit && freshRun(k, o) && fitsOwn(rise(k, o), end - k + 1)));
      // hurt-fit: in the same run, the fighter hurt again where the rest of the run is exactly that hit's own freeze (plain,
      // electric or crouched): a hit overwrites its victim's freeze, so the run restarted there. Read off the blind strips'
      // losses, 19-20 Dec 2026: most of the 33 the main collection lost at 3.5.0 to the freeze showed one fighter's count
      // off by one on the frame before the hit alone, a freeze begun there and restarted by the hit. Over every game of
      // D:/Slippi/2026-10 against the recorded count (.cache/debug/hitlag-rebuild/hurtfit-diff.mjs, hurtfit1.txt): 197
      // counts fixed and 10 broken, 180 fresh freezes read right and 53 read where the record shows none -- a hit whose own
      // freeze matched the countdown, which the record cannot show. On answers, stripped to 3.7.0: as the page, none moved on
      // either set; blind, none on the second set and on the main collection 7 right and none lost, 669 more answered by
      // exact damage as the native replay answers them; stripped to 3.5.0, the same, the main collection's blind loss 35 to 28 (OUTSTANDING.md 7a, "A hit that restarts a freeze begun the frame
      // before — built"; SDS_NO_REBUILD_HURT_FIT=1). Measured and rejected the same day: the same asked of a run begun
      // undamaged too, 258 counts fixed against 71 broken, and on the second set 1 answer as the page turned open (3 blind).
      // Measured and rejected again, 20 Dec 2026, on top of 3afe750 and the four readings of "A tip's turn, a flyer's
      // damage and a release's body": the same, over D:/Slippi/2026-10 349 fresh freezes fixed and 40 broken, 61 counts
      // fixed and 61 broken (cnt-SDS_REBUILD_UNDAMAGED_FIT.txt); stripped to 3.5.0, as the page answers 1 right turned open
      // on the second set and 2 on the main collection, blind 3 open on the second, 1 wrong and 3 open on the main against
      // 2 right (arms W-y-* and mW-y-* against V-y-* and mV-y-*).
      const fitsOwn = (dd, len) => { const h = Math.trunc(whole(dd) * Math.fround(1 / 3) + 3); return [h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(len); };
      const hurtFit = !undamaged && !fitsLen && process.env.SDS_NO_REBUILD_HURT_FIT !== "1";
      // hurt-undamaged: a run begun with no damage (no hurt, no fighter frozen afresh hurt beside him, none naming him)
      // whose fighter stands at its first frame in an attack, a special or a throw (44-69, 341 on, 219-222) with disc
      // windows out (strikerFreezes) none of whose plain freezes is the run's length, restarted at its latest hurt whose
      // own freeze -- plain, electric, or crouched where post.crouchedAtHit stands on the hurt -- is exactly the rest of
      // the run: his own hitbox's contact froze him alone, on an invincible fighter, a shield already frozen, a Counter --
      // ftColl_80076ED8's non-tip branch writes the lander's dmg.x1914 before it asks the victim's x1988/x198C/x221D_b6
      // (doldecomp 80d9ed0, src/melee/ft/ftcoll.c, read by the residue workflow's refuter, 30 Dec 2026) -- and the hurt
      // overwrote that freeze (Fighter_procCollResolve; CLAUDE.md, "two hits on one frame show in the freeze"). The window
      // gate is what undamaged hurt-fit, rejected twice (hurt-fit's comment), lacked: a run that is none of his windows'
      // freezes is not his own freeze run out. Found by the residue workflow (causes 1, 3 and 4 merged; its census,
      // .cache/debug/residue30/wf/refute/census.mjs, HU-union-attack-gate, over every game of D:/Slippi/2026-10: 105 at a
      // recorded restart the rebuild lacked, 2 where none shows, 51 already read; the ungated form there 174/23/160).
      // hurt-undamaged-item: not where an item restart -- item-struck, needle-gone, yl-pulse, item-damaged -- falls inside
      // the run, whose chains read it, the hurt one of the chain's (D:/Slippi/2026-10 20261002T225237 f279-297, a Fox's
      // reflector, 360, meeting a Sheik's needles every three frames, a needle's 3 hurting him at f292 read as an electric
      // 4's six frames to the run's end, 19 counts broken without it) (SDS_NO_REBUILD_HURT_UNDAMAGED_ITEM=1).
      // hurt-clank: the same restart on a run begun in ReboundStop (237) -- a clank at its first frame, whose freeze is
      // his own hitbox's (ftColl_8007699C, clank-restart's reading), clank-restart asking only a ReboundStop entered inside
      // a run (SDS_NO_REBUILD_HURT_CLANK=1); the census's H7, 3 at a restart, none false, 1 already read.
      // Where the restart is the run's earliest, its first segment is written below (hurt-undamaged-first), and chain-fit
      // is still asked: a run its hurts chain is read whole by it.
      // Measured 30 Dec 2026 (scripts/count-rebuild.mjs --head-file, each switch off alone against all on, against the
      // recorded freeze, .cache/debug/residue30/build/hu/count.txt): D:/Slippi/2026-10 hurt-undamaged 265 counts and 96
      // fresh freezes fixed against 10 and 2 broken, 190 changed and still off; hurt-undamaged-item 19 and 5 fixed, none
      // broken; hurt-clank 6 and 3 fixed, none broken, 9 still off; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): hurt-undamaged October 281/93 fixed, 13/2 broken, main 5,647/1,947 fixed, 345/51 broken; hurt-undamaged-item October 19/5 fixed, 0/0 broken, main 60/30 fixed, 10/4 broken; hurt-clank October 6/2 fixed, 0/0 broken, main 147/68 fixed, 7/9 broken; the main breaks not read. The broken: 6 counts are
      // hurt-undamaged-partner's (below), partner-hurt's write coming back with the switch off; 20261007T122803
      // f3143-3145, a Fox's aerial (68, its plain 7) frozen 6 -- his hit staled -- and a hit landing three frames on whose
      // own 3 is exactly what was left, which the record cannot show (hurt-fit's blindness); and 20261022T192447 f8133, a
      // one-frame first segment written 8, his window's, for the record's 7, a shield beside him frozen 7 (his hit staled;
      // the census's one false mark for causes 3 and HU).
      // Measured and not kept: the electric fit only where the hit could be electric (mayShock at the hurt), 4 counts and
      // 1 fresh freeze fewer fixed, none fewer broken; without chain-fit asked after it, 9 counts and 3 fresh freezes more
      // broken.
      const huState = at(a, slot)?.actionStateId;
      const huFz = undamaged && ((huState >= 44 && huState <= 69) || huState >= 341 || (huState >= THROWS[0] && huState <= THROWS[1])) ? strikerFreezes(a) : [];
      const huGate = undamaged && process.env.SDS_NO_REBUILD_HURT_UNDAMAGED !== "1" && huFz.length > 0 && !huFz.includes(e - a + 1);
      // hurt-clank-above: hurt-clank asked only where the run is longer than every plain freeze of the hitboxes the clanked
      // state had out on the frame before (its disc windows at a - 1, at his counter and one on, the clank resolving before
      // or after that frame's Anim): a clank freezes him at his own hitbox's damage (ftColl_8007699C, clank-restart's
      // reading), so a run no longer than that freeze is the clank's own run out, and a hurt whose freeze is exactly what is
      // left shows nothing in the record (hurt-fit's blindness). Found by the broken-runs workflow's lane b3 on
      // D:/Slippi/doubles 20260720T172259 p1 f1579, a Fox in ReboundStop whose run of 5 is recorded straight down,
      // restarted at a hurt of 4 at a + 1 (cause "Hurt-clank restarts a run its clank's own freeze already explains", .cache/debug/residue30/broken/result.json; census
      // .cache/debug/residue30/broken/b3/census.mjs: batch 1 break removed, none lost; October 6 of 6 fixes kept).
      // verify-b3 kept 101 of the switch's 102 fixes (batch 7/7, October 6/6, main fire sample 60/60, rare 28/29) and
      // removed 2 of 4 breaks, no post broken elsewhere (.cache/debug/residue30/broken/verify-b3/census.mjs,
      // census-rare.mjs). Its one lost fix, D:/Slippi/doubles 20260712T171527 p1 f9057, is a clank with an item: a Falco's
      // up tilt (plain 6) meeting a Samus bomb as it turns from 1 to 3, recorded frozen 4 -- the bomb's 4's plain freeze, not
      // his window's 6 -- and restarted by the bomb's hurt a frame on; so a clank with an item is not frozen at his own
      // hitbox's figure, which this reading's premise is (a guess from that one run, not read off itcoll's clank code).
      // The other hurt-clank refinements the workflow tried were refuted by its verify lanes and are not built: verify-b0's
      // CLANK_PARTNER (asked only beside a fresh unhurt partner; 31 of 81 out-of-sample main fixes lost), verify-b1's K2
      // (the partner whatever its length where huFz is empty; 8 of 101 lost) and verify-b2's HC1 (8 lost on two games).
      // Measured in lane hu (.cache/debug/residue30/broken/Lhu/): D:/Slippi/2026-10 by count-rebuild.mjs, nothing moved
      // (oct-count.txt); the main collection's broken-runs batch games and the games the causes named, 185 of 186 read
      // (census.mjs, main.jsonl), 5 posts fixed in 5 runs -- 20260720T172259 f1579, 20260712T171214 f6698, 20220630T002834
      // f13910, 20221210T165042 f9283, 20260625T201524 f804 -- and the one loss above broken, f9057, read off dump-run.mjs
      // (the Falco frozen 4 at the clank, a Samus bomb's 4, SAMUS_BOMB_TOUCH, its state 1 to 3 beside him; then hurt for
      // 3.40, freeze 4; recorded 4 4 3 2 1; his up tilt a 9). Kept: the loss explained, and smaller than the gain
      // (SDS_NO_REBUILD_HURT_CLANK_ABOVE=1).
      const clankFz = () => {
        const q = at(a - 1, slot); if (!q) return [];
        const name = slot[0] === "followers" ? "Nana" : CHARACTER_NAMES[q.internalCharacterId];
        const w = name ? getMoveDamageWindows(name, q.actionStateId) : null; if (!w) return [];
        const c = windowCounter(q) ?? 0, out = [];
        for (const cc of [c, c + 1]) { const fr = windowFrame(name, q.actionStateId, cc, w.totalFrames); for (const x of w.windows) if (fr >= x.start && fr <= x.end) out.push(Math.min(20, Math.trunc(whole(x.damage) * Math.fround(1 / 3) + 3))); }
        return out;
      };
      const clankExplains = () => { if (process.env.SDS_NO_REBUILD_HURT_CLANK_ABOVE === "1") return false; const z = clankFz(); return z.length > 0 && e - a + 1 <= Math.max(...z); };
      const huClank = undamaged && process.env.SDS_NO_REBUILD_HURT_CLANK !== "1" && huState === REBOUND_STOP && !clankExplains();
      const huFits = (k, end) => { const h = Math.min(20, Math.trunc(whole(rise(k, slot)) * Math.fround(1 / 3) + 3)); return [h, Math.min(20, Math.trunc(h * 1.5)), ...(at(k, slot)?.crouchedAtHit === true ? [Math.trunc(h * Math.fround(2 / 3))] : [])].includes(end - k + 1); };
      const huAt = new Set();
      let huItem;
      const huItemIn = () => { if (process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_ITEM === "1") return false; if (huItem === undefined) { huItem = false; for (let k = a + 1; k <= e && !huItem; k++) huItem = struckAt(k) || goneAt(k) || pulseAt(k) || damagedAt(k); } return huItem; };
      // Read and not built, 20 Dec 2026: shot-fit -- in a run begun with no damage (a shield's freeze, a body on a
      // shield), a Falco throw laser on this fighter restarting it where the rest is its electric freeze
      // (D:/Slippi/doubles 20260805T200907 f7575-7577, 20260722T121418 f1821-1825, both thrown-body hits left open blind
      // at 3.5.0). It found each run's last laser; the earlier ones are overwritten before they run out, and the overwrite
      // reading below asks a run begun with damage, so the counts before them stayed wrong (OUTSTANDING.md 7a, "A tip's
      // turn, a flyer's damage and a release's body, rebuilt — built").
      // flyer-body: a thrown fighter flying (DamageFly, 0x57-0x5B) whose body lands on another fighter -- that fighter hurt
      // where her posted freeze ends with this run, her lastHitBy the flyer's own, the thrower -- restarts the flyer's freeze
      // there: a landing sets its lander's freeze to its own (Fighter_procCollResolve), and a thrown body's landing is the
      // flyer's own hitbox, logged to the thrower (ftColl_80076ED8; CLAUDE.md, "lastAttackLanded"). Read off the blind
      // strips' losses, 20 Dec 2026: seven of the main collection's 28 at 3.5.0 were a flyer refrozen this way. Measured at
      // 3.5.0 against 2d34c5a (OUTSTANDING.md 7a, "A thrown body's landing restarts its flyer's rebuilt freeze — built";
      // SDS_NO_REBUILD_FLYER_BODY=1), and at 3.7.0: as the page answers nothing moved on either set; blind 3 turned right on
      // the main collection at each version and nothing turned wrong; against the recorded freeze over the second set, 3 fresh freezes fixed, none
      // broken. Measured and rejected the same day: own-landing and hurt-fit asked past a run whose length fits a freeze
      // of its first damage (two of the losses fit an electric freeze by chance) -- the three together 227 fresh freezes
      // fixed against 134 broken; own-landing alone 107 against 20, but blind 1 right on the second set and 2 wrong on the
      // main collection; the flyer alone past the fit 2 against 9. And several restarts in one run, each on evidence found
      // below the first: 1 fresh freeze fixed and 1 broken over the second set, not run on answers.
      // release-flyer: a run begun on the frame its fighter is let go from Thrown asked as flyer-body asks it whatever its
      // length -- a release's freeze is not its damage's, so a run that fits one by chance proves nothing (D:/Slippi/2026-10
      // 20261020T170021 f2479, a release of 4 frozen 5, an electric 3's length). 20 Dec 2026 (OUTSTANDING.md 7a, "A tip's
      // turn, a flyer's damage and a release's body, rebuilt — built"; SDS_NO_REBUILD_RELEASE_FLYER=1).
      const releasedAt = process.env.SDS_NO_REBUILD_RELEASE_FLYER !== "1" && at(a - 1, slot)?.actionStateId >= THROWN[0] && at(a - 1, slot)?.actionStateId <= THROWN[1];
      const flyerBody = (undamaged || !fitsLen || releasedAt) && process.env.SDS_NO_REBUILD_FLYER_BODY !== "1";
      // Where the release alone admits the run -- it begins with damage and fits that damage's freeze -- the fighter the
      // body lands on must be frozen afresh there: two fighters let go on one frame are frozen alike, and a shot that
      // freezes nobody later hurts both, their runs ending together with no body landing (D:/Slippi/doubles
      // 20230312T030858 f1753, a Fox's down throw's shot of 1.82 on two fighters let go at f1749; 4 counts and a fresh
      // freeze broken by release-flyer as first built, 20 Dec 2026).
      const releaseOnly = releasedAt && !undamaged && fitsLen;
      // flyer-in-run: the fighter the body lands on may be frozen already -- a holder's own pummel running into it -- so her
      // run is not fresh there; asked as own-landing asks it, her posted freeze running from the frame to this run's end
      // (as at D:/Slippi/doubles 20260713T141413 f1309). Over D:/Slippi/2026-10 against the recorded count, 3 fresh freezes
      // fixed and 2 broken, 3 counts made exact; with nested (below) on answers at 3.5.0, OUTSTANDING.md 7a, "A run
      // restarted twice, read again before its restart — built" (SDS_NO_REBUILD_FLYER_IN_RUN=1).
      const flyerInRun = process.env.SDS_NO_REBUILD_FLYER_IN_RUN !== "1";
      const endsIn = (k, o, end) => o !== slot && count(k, o) > 0 && k + count(k, o) - 1 === end;
      const flying = (k) => at(k, slot)?.actionStateId >= DAMAGE_FLY[0] && at(k, slot)?.actionStateId <= DAMAGE_FLY[1];
      // shared-end-hurt: the shared-end restart (too long, another fighter's fresh freeze ending with this run) not taken
      // at k where an own hurt earlier in the run, at m in (a, k), freezes (!noFreeze) and its own freeze -- plain,
      // electric or crouched (fitsOwn) -- is exactly the rest of the run from m: a hit sets its victim's freeze afresh
      // (CLAUDE.md, "two hits on one frame show in the freeze"), so a run whose tail is exactly a hurt's own freeze was
      // restarted there, and the other fighter's run ending with it at k is beside it, not inside it. The search walks down
      // from e and took the later k first. Read off the frames (the workflow's trace of back-to-back's breaks,
      // .cache/debug/residue30/broken, lane b3's cause, trace1.mjs): D:/Slippi/doubles 20230107T210328 f353,
      // 20260627T142128 f3882 and 20220609T162017 f2092, each another fighter's back-to-back-born run ending with this one,
      // the scan stopping on it before the fighter's own hurt. verify-b3 confirmed it: 1,814 of 1,814 fixes kept (batch
      // 67, October 386, 1,361 main posts), 6 of 46 back-to-back breaks removed, and 20 posts righted that back-to-back had
      // not broken (October 5, main 15), 0 newly wrong -- it reads the shared-end rule's fault more widely than back-to-back
      // alone. It also rights the runs three other lanes named for refinements verified as losing fixes -- another
      // fighter's back-to-back-born run taken as this one's restart (b0's B2B_ELSE, b1's and b2's endsWith passing over a
      // back-to-back-born run: 20250421T211602 f537, 20220424T213312 f2540, 20221219T234952 f10640, 20260722T103627 f121)
      // -- which this reads without them. Measured against the recorded count, the switch off against all on
      // (scripts/count-rebuild.mjs, .cache/debug/residue30/broken/Lb2b/oct-count.txt; the main collection's 184 batch
      // games, Lb2b/census.mjs, batch-census.txt):
      // D:/Slippi/2026-10 5 counts and 3 fresh freezes fixed, none broken; the batch 13 counts fixed, seven runs righted,
      // none broken. 31 Dec 2026 (SDS_NO_REBUILD_SHARED_END_HURT=1).
      const sharedEndHurt = process.env.SDS_NO_REBUILD_SHARED_END_HURT !== "1";
      const hurtFitsBefore = (k) => { for (let m = a + 1; m < k; m++) if (rise(m, slot) > 0.001 && !noFreeze(m, slot) && fitsOwn(rise(m, slot), e - m + 1)) return true; return false; };
      // rehit-item-b2b: shield-rehit not taken at k where the rehitter's fresh run there is back-to-back-born (b2bBorn) and
      // k is an item restart -- item-struck, needle-gone, yl-pulse or item-damaged: the item, not his second freeze, is
      // what restarted her, and the item readings below read it (their nobody-else tests passing over his run, gone-b2b).
      // Read off the frames: D:/Slippi/doubles 20260804T210020 f7528 (lane b3's cause, trace1.mjs), a Falco's run born
      // back-to-back at f7537 read by shield-rehit as a second shield hit at f7534 and f7537, where the record's restarts
      // (6 down, then 3 2 1 three times) are a Sheik's needles on the shield. verify-b3: with gone-b2b, 1,814 of 1,814 fixes
      // kept, the run's two segments (9 posts) righted, no break removed outside that run (n = 1 run; the lane's census moved
      // nothing else). Measured and rejected by lane b3:
      // no shield-rehit on any back-to-back-born or back-to-back-ending rehitter (SR_B2B), 21 main and 57 October posts
      // lost; no shield-rehit on a back-to-back-ending one (SR_END), 16 main and 6 batch. Measured
      // against the recorded count, the switch off against all on (scripts/count-rebuild.mjs,
      // .cache/debug/residue30/broken/Lb2b/oct-count.txt; the main collection's 184 batch games, Lb2b/census.mjs,
      // batch-census.txt):
      // D:/Slippi/2026-10 nothing moved; the batch 9 counts fixed, the one run, none broken. 31 Dec 2026
      // (SDS_NO_REBUILD_REHIT_ITEM_B2B=1).
      const rehitItemB2b = process.env.SDS_NO_REBUILD_REHIT_ITEM_B2B !== "1";
      let j = a, viaHurt = false, landingFirst = -1, goneHit = false, pulseHit = false, damagedHit = false;
      for (let k = e; k > a; k--) {
        if (hurtFit && rise(k, slot) > 0.001 && !noFreeze(k, slot) && fitsOwn(rise(k, slot), e - k + 1)) { j = k; viaHurt = true; break; }
        if (rise(k, slot) > 0.001 && !noFreeze(k, slot) && tooLong) { j = k; break; }
        if (tooLong && slots.some((o) => endsWith(k, o)) && !(sharedEndHurt && hurtFitsBefore(k))) { j = k; break; }
        if (hurtBeside && slots.some((o) => endsWith(k, o) && hurt(k, o) && !noFreeze(k, o) && (at(k, o)?.lastHitBy === Number(slot[1]) || thrown(k)))) { j = k; break; }
        if (shieldEntry && k === a + 1 && slots.some((o) => endsWith(k, o))) { j = k; break; }
        if (shieldRehit && slots.some((o) => rehitBy(k, o, e)) && !(rehitItemB2b && slots.some((o) => rehitBy(k, o, e) && b2bBorn(k, o)) && (struckAt(k) || goneAt(k) || pulseAt(k) || damagedAt(k)))) { j = k; rehitAt.add(k); break; }
        if (slots.some((o) => rehitOn(k, o, e))) { j = k; rehitAttAt.add(k); break; }
        if (ownLanding && slots.some((o) => landedOn(k, o, e))) { j = k; break; }
        if (landingUndamaged && slots.some((o) => landedOn(k, o, e))) { j = k; landAt.add(k); break; }
        if (invRefreeze && invHere(k)) { j = k; invAt.add(k); break; }
        // A Shy Guy's turn raises its damage taken too: where item-struck takes the latest restart and the item also took
        // damage, item-damaged's chain reads the run (the review of 28 Dec 2026, D:/Slippi/doubles 20221121T223404
        // f3954-3965, its restarts at f3958 and f3962 both struck and damaged).
        if (struckAt(k)) { j = k; damagedHit = damagedAt(k); break; }
        if (goneAt(k)) { j = k; goneHit = true; break; }
        if (pulseAt(k)) { j = k; pulseHit = true; break; }
        if (damagedAt(k)) { j = k; damagedHit = true; break; }
        if (flyerBody && flying(k) && slots.some((o) => (flyerInRun && !releaseOnly ? endsIn(k, o, e) : endsWith(k, o)) && hurt(k, o) && !noFreeze(k, o) && at(k, o)?.lastHitBy === at(k, slot)?.lastHitBy && at(k, slot)?.lastHitBy < 4)) { j = k; break; }
        if ((huGate || huClank) && rise(k, slot) > 0.001 && !noFreeze(k, slot) && huFits(k, e) && !huItemIn()) { j = k; huAt.add(k); break; }
      }
      // item-damaged-mirror: where the latest restart is a needle gone or a pulse and an item took damage beside him
      // earlier in the run, item-damaged's chain reads the run (it takes the gone needles and pulses too, below), not
      // needle-gone's or yl-pulse's, which read only their own and so lose the damaged restarts before (the review of
      // the gone-in-chain build, 28 Dec 2026: a Shy Guy damaged on 10 and 12 and a needle gone on 14 read 4 3 2 1 3 2 1 for
      // 3 2 3 2 3 2 1, .cache/debug/review-gone/scenes.mjs, scene A; SDS_NO_REBUILD_ITEM_DAMAGED_MIRROR=1).
      if ((goneHit || pulseHit) && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_GONE !== "1" && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_MIRROR !== "1") {
        for (let k = a + 1; k < j; k++) if (damagedAt(k)) { damagedHit = true; goneHit = false; pulseHit = false; break; }
      }
      // tip-early: a tip on the fighter one frame before its whole hit -- on frame k he takes no damage and his lastHitBy
      // turns to a player P, frozen; on k + 1 P's hit lands on him (his lastHitBy P, a hurt that freezes) and the rest of
      // the run from k + 1 is exactly that hit's own freeze (plain, electric or crouched) -- reads on k the freeze of the
      // hit's half, trunc(whole(d) / 2)'s plain freeze, times what the whole hit's run shows (x1.5 where its run is the
      // electric freeze, x2/3 where it is the crouched one), and restarts the run at k + 1. Where k is the run's first
      // frame the restart is set only where the search found none later (or found k + 1); inside a run, at the latest
      // such tip whose k + 1 is no earlier than the search's restart, and where no other restart comes before it, the
      // counts before the tip read as the run's first freeze: a partner's counts where the run began undamaged beside a
      // fighter who began a fresh freeze unhurt with him (a shield hit's two), else the look-ahead where it began
      // undamaged or its whole length is a freeze of its first damage (fitsLen: plain, electric where mayShock allows, or
      // crouched -- its countdown running to the run's end, the tip and the hit only meeting it), else its first damage's
      // plain freeze where that reaches the tip. As first built every first freeze ran out on the tip where the run began
      // undamaged, and was the plain one where it began with damage: on D:/Slippi/doubles that broke 20230114T175028
      // f2643-2647 (a shield frozen 7 with its attacker, read 5 to 1 for the partner's 7 to 3), 20250420T133327 f6634-6638
      // (a Falco frozen 8 alone, a Sheik's tip of 3 overwriting his countdown at 5, read 4 to 1), 20220504T180117 f4214 (a
      // Fox frozen 6 alone, the tip's 5 his own countdown, read 1, so the 5 read fresh) and 20260624T180551 f2463-2467 (a
      // Sheik's 16.38 frozen 12, read as its plain 8): 13 counts and 3 fresh freezes over part of the collection; since,
      // each reads as recorded but f4214, back to the look-ahead's 9 for the record's 6 (the build before's), its 5 no
      // longer fresh. The whole length's fit asked with any multiplier (fitsOwn) broke 20220602T174558 f207 (a Marth's
      // pummel of 3 on the Jigglypuff he holds, frozen 4, its six-frame run an electric 4's by chance; read 6), so fitsLen.
      // Two more narrowings off that run's traces: the crouched form asked only where post.crouchedAtHit stands on k or
      // k + 1 (20220630T003326 f10662, a standing Fox's tip before a 1.0 whose two-frame run is a crouched 3's by chance,
      // written 2 for the record's 3; every crouched fire of the census reads crouchedAtHit on both frames); and inside a
      // run, a restart the search found before the tip kept as one (its marks and bound, the nested search from it, no
      // landing-first after it) and a hurt between the run's first frame and the tip counting down its own plain freeze to
      // the tip, the earlier counts left to the run's first freeze (20210225T145012 f1359-1360, an 11.28 on f1359 frozen 6
      // and a tip on f1360 before a 7.28: written 1 and 5 for the record's 6 and 4, both fresh broken); and the damaged
      // branch's first freeze its electric one where mayShock allows it and it reaches the tip (20220815T211141
      // f10856-10859, a 4.75 by a fighter in an electric state, 360, recorded 6 to 3, read as the plain 4 to 1). The tip's
      // and the kept restart's "none" are -Infinity, not -1: frames run from -123, and a run before frame -1 read the -1
      // as a tip (20250421T204845 f-4 to f-1, written 3 to 1 for the record's 4 to 1).
      // Why a half-size freeze shows a frame before the whole hit is a guess, not read off the game: a contact at the
      // half's range on k (ftColl_80076ED8's tip branch freezes its victim) and the hitbox's whole on k + 1. Traced:
      // D:/Slippi/2026-10 20261001T194910 f752 (a Samus's grapple, 357, its half of 2 recorded 4, the electric 3's, its
      // 4.0 on f753 frozen 6, the electric 4's; rebuilt 7 as the countdown), 20261014T155826 f8960, 20261007T121053 f7748,
      // 20261001T193008 f863 (crouched: the half's 5 frozen 4, cut to 2, recorded 2, its 11.04 frozen 4, a crouched 6);
      // inside a run, 20261009T160553 f1614 (a Fox's aerial run of 3 running out on the tip, its half 4 and the 7.02 on
      // f1615 frozen 5). Found by a workflow census over every game of D:/Slippi/2026-10 on the recorded
      // count (.cache/debug/hitlag-rebuild/wf/refute-3/census.mjs, census.txt): 104 such frames, every one restarted on
      // k + 1. Against the recorded count (switch-count-src-on.mjs, fixed against broken, counts/fresh): D:/Slippi/2026-10
      // 104/102 against 0/0, the in-run part alone 8/6 against 0/0 (out-oct6.txt, out-oct-in5.txt in the run's worktree);
      // D:/Slippi/doubles 1,489/1,522 against 0/3 (out-doubles-0..2.txt). The three broken are one shape, a Donkey Kong's
      // forward aerial (66) as the tipper, the victim's count on the tip's frame recorded 9, 9 and 7 where the half of the
      // whole hit (6.0, 6.0, 5.88, frozen 5, 5, 4) gives 4: 20230110T203645 f1116 (a Marth in a special, 351),
      // 20220520T175036 f3285 (a fighter in DamageFall's fly, 86), 20230312T013729 f9201 (a fighter lying, 191 to 193). The
      // tip's count is wrong with the reading off too (the countdown's 6, 6, 5); the reading's 4 makes the next frame read
      // fresh where the record's 9 or 7 does not. What freezes 7 or 9 there is not read; not narrowed. 20261025T210251
      // f5748, broken by the in-run part as first built (an 18 refreezing him at 9 on f5747, rebuilt 1), reads as recorded
      // since the hurt before the tip counts its own freeze. With the three of 27 Dec merged (count3.mjs, c3/, each switch
      // off alone against the build with all three on): D:/Slippi/2026-10 108/102 against 0/0, the in-run part 12/6;
      // D:/Slippi/doubles 1,516/1,522 against 0/3 (the same three), the in-run part 79/33 against 0/0. Left as they were: 20261020T160834 f3899, a Marth in
      // DamageFall tipped by a Jigglypuff, recorded 5 where the half of the 7.0 gives 4 (not read); 20261020T171111 f34,
      // two 4s of a Mr. Game & Watch's on f35 and f37 whose six frames fit one electric 4 by chance, written 4 for the
      // record's 3 (7 before). The electric form is read off the whole hit's run, not mayShock; the crouched one off the
      // run and post.crouchedAtHit together: the census found the half's freeze scaled as the whole's on every crouched
      // fire. A Fox's throw laser on k + 1 freezes nobody (fox-shot-none, through noFreeze) and is
      // passed over. 27 Dec 2026 (OUTSTANDING.md 7a, "A Young Link's bomb's pulse on a shield, a bounced needle and a tip a
      // frame early, rebuilt — built"; SDS_NO_REBUILD_TIP_EARLY=1, the in-run part SDS_NO_REBUILD_TIP_EARLY_IN=1).
      const tipHalf = (k) => {
        if (rise(k, slot) > 0.001) return 0;
        const by = at(k, slot)?.lastHitBy;
        if (!(by >= 0 && by < 4) || by === at(k - 1, slot)?.lastHitBy) return 0;
        const r1 = rise(k + 1, slot);
        if (!(r1 > 0.001) || at(k + 1, slot)?.lastHitBy !== by || noFreeze(k + 1, slot)) return 0;
        const H = Math.min(20, Math.trunc(whole(r1) * Math.fround(1 / 3) + 3));
        const h = Math.min(20, Math.trunc(Math.trunc(whole(r1) / 2) * Math.fround(1 / 3) + 3));
        const len = e - k;
        if (len === H) return h;
        if (len === Math.min(20, Math.trunc(H * 1.5))) return Math.min(20, Math.trunc(h * 1.5));
        const crouched = at(k, slot)?.crouchedAtHit === true || at(k + 1, slot)?.crouchedAtHit === true;
        if (crouched && len === Math.trunc(H * Math.fround(2 / 3))) return Math.trunc(h * Math.fround(2 / 3));
        return 0;
      };
      let tipK = -Infinity, tipH = 0, tipPrev = -Infinity; // not -1: frames run from -123
      if (process.env.SDS_NO_REBUILD_TIP_EARLY !== "1" && e > a) {
        const h1 = j <= a + 1 ? tipHalf(a) : 0;
        if (h1) { tipK = a; tipH = h1; j = a + 1; }
        else if (process.env.SDS_NO_REBUILD_TIP_EARLY_IN !== "1") for (let k = e - 1; k > a; k--) {
          if (j > k + 1) break;
          const h2 = tipHalf(k);
          // viaHurt cleared on every in-run tip, not only where a restart was kept before it (the builders' form): a hurt-fit
        // the search found at exactly k + 1 must not send landing-first back past the tip. Merged so by hand, 27 Dec 2026;
        // against the builders' form over every game of D:/Slippi/2026-10, 0 posts differ (the merge's review,
        // .cache/debug/review-three/via.mjs).
        if (h2) { tipK = k; tipH = h2; viaHurt = false; if (j > a && j < k + 1) tipPrev = j; j = k + 1; break; }
        }
      }
      // tip-late: tip-early's tip on the run's first frame where its whole hit comes later than tip-early reads it -- his
      // lastHitBy already naming the tipper P on the frame before (the turn not shown, a later frame of the same hitbox or
      // a multi-hit's next contact: a guess), or turning to P on the run's first frame with the whole hit landing two or
      // more frames on. A run begun undamaged, nobody else beginning a freeze on its first frame, his lastHitBy there a
      // player P, he not in an attack with a hitbox out by his state's disc windows (strikerFreezes; his own landing's
      // freeze is the other readings'), and its latest hurt k credited to P, freezing (not noFreeze), the rest of the run
      // from k exactly that hit's own freeze (plain, electric, or crouched where post.crouchedAtHit stands on the first
      // frame or on k), and k no further from the first frame than the half's freeze (trunc(whole(d) / 2)'s plain, or its
      // electric x1.5) reaches. The tip freezes its victim alone at the half (ftColl_80076ED8's tip branch writes the
      // victim's dmg.x1840 from 0.5 x dmg and leaves the lander's x1914; read off doldecomp 80d9ed0 by the workflow, 30 Dec
      // 2026), and the whole hit overwrites it (Fighter_procCollResolve). Restarted at k; the first frame reads the half's
      // freeze scaled as the whole's run shows (as tipHalf scales it), counting down to k where it reaches k. Asked only
      // where tip-early found no tip and the search found no restart, or found k. The workflow's census over every game of
      // D:/Slippi/2026-10 against the recorded count (.cache/debug/residue30/wf/refute/census.mjs, preds H2a-tip-standing
      // and H2b-tip-late): the standing form 37 restarts the rebuild missed against 1 where the record shows none
      // (20261014T165059 f1794, a Donkey Kong's 221 flyer, which tip-early's comment also leaves unread), 1 already read;
      // the late form 16 against 0. Measured (scripts/count-rebuild.mjs, this switch off alone; fixed against broken,
      // counts/fresh): D:/Slippi/2026-10 88 counts and 52 fresh freezes fixed,
      // none broken, 5 counts still off both ways (.cache/debug/residue30/build/tipfit/count.txt): 20261019T184959 f7857-7858,
      // a tip refreezing him at 4 on each of three frames before the whole hit, read 3 and 2 (7 down without it); and
      // 20261029T224545 f3752-3754, the tip recorded 6 where the half of the whole hit (frozen 7) gives 5 (not read).
      // merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): tip-late October 83/52 fixed, 0/0 broken, main 1,594/958 fixed, 0/10 broken; the main breaks not read. 30 Dec 2026 (SDS_NO_REBUILD_TIP_LATE=1).
      let tipLateK = -Infinity;
      if (process.env.SDS_NO_REBUILD_TIP_EARLY !== "1" && process.env.SDS_NO_REBUILD_TIP_LATE !== "1" && tipK === -Infinity && undamaged && e > a) {
        const P = at(a, slot)?.lastHitBy;
        if (P >= 0 && P < 4 && !slots.some((o) => o !== slot && freshRun(a, o)) && !(attacking(a, slot) && strikerFreezes(a).length)) {
          for (let k = e; k > a; k--) {
            if (!(rise(k, slot) > 0.001)) continue;
            if (at(k, slot)?.lastHitBy !== P || noFreeze(k, slot) || !(j === a || j === k)) break;
            const r1 = rise(k, slot), rest = e - k + 1;
            const H = Math.min(20, Math.trunc(whole(r1) * Math.fround(1 / 3) + 3));
            const h = Math.min(20, Math.trunc(Math.trunc(whole(r1) / 2) * Math.fround(1 / 3) + 3));
            const crouched = at(a, slot)?.crouchedAtHit === true || at(k, slot)?.crouchedAtHit === true;
            const hs = rest === H ? h : rest === Math.min(20, Math.trunc(H * 1.5)) ? Math.min(20, Math.trunc(h * 1.5)) : crouched && rest === Math.trunc(H * Math.fround(2 / 3)) ? Math.trunc(h * Math.fround(2 / 3)) : 0;
            if (!hs || k - a > Math.max(h, Math.trunc(h * 1.5))) break;
            if (at(a - 1, slot)?.lastHitBy !== P && k - a < 2) break;
            tipK = a; tipH = hs; tipLateK = k; j = k;
            break;
          }
        }
      }
      // clank-restart, asked only where the search found no restart at all: the fighter entering ReboundStop inside his run.
      // A clank writes each fighter's own hitbox damage as the damage his freeze is taken from, unless the other's hitbox
      // outclasses it by more than the clank range (ftColl_8007699C, ftcoll.c at doldecomp cf1955f, its updateClankDamage),
      // and a grounded attack then enters ReboundStop: his freeze restarts on that frame, the run's end its end (inferred
      // from the code; the length itself not read here, the run giving it). D:/Slippi/doubles 20221121T215842 f1854, an up
      // tilt frozen 6 by its landing and clanking four frames on with another fighter's up smash, recorded 5 afresh, read on
      // as the countdown (2). Over every game against the recorded count, switched off alone: D:/Slippi/2026-10 66 counts
      // made exact and 21 fresh freezes fixed against 1 and 1 (final-CLANK-2026-10.txt); D:/Slippi/doubles, measured with
      // landing-beside (below) still in, 1,501 and 480 against 4 and 3, 459 runs fixed and 3 broken (lbx-rebound-main.txt);
      // landing-beside out, 1,739 and 540 against 4 and 3 (final-CLANK-doubles.txt). 25 Dec 2026 (OUTSTANDING.md 7a, "A clank and a landing on a frozen fighter restart a
      // rebuilt freeze — built"; SDS_NO_REBUILD_CLANK=1).
      if (j === a && process.env.SDS_NO_REBUILD_CLANK !== "1") for (let k = e; k > a; k--) if (at(k, slot)?.actionStateId === REBOUND_STOP && at(k - 1, slot)?.actionStateId !== REBOUND_STOP) { j = k; break; }
      // landing-unfresh, asked only where neither found a restart: his own landing on a fighter already frozen --
      // her bit run begun before, so own-fit's fresh run is not there to ask -- where the rest of his run is exactly that
      // hit's own freeze (plain, electric or crouched). D:/Slippi/doubles 20260805T201202 f4743, a down smash's 13 landing
      // on a fighter frozen by her own aerial's landing three frames before, his recorded 7 read on as his first freeze's
      // countdown (5). Over every game against the recorded count, with landing-beside (below) on: D:/Slippi/2026-10 48
      // counts made exact and 17 fresh freezes fixed, none broken; D:/Slippi/doubles 380 and 111 against 12 and 2
      // (lbx-unfresh-*.txt); landing-beside out, with crouch-start in, 382 and 107 against 8 and 1 (final-LANDING_UNFRESH-doubles.txt). 24-25 Dec 2026 (OUTSTANDING.md 7a, "A clank and a landing on a frozen fighter restart a rebuilt
      // freeze — built"; SDS_NO_REBUILD_LANDING_UNFRESH=1).
      const landUnfresh = process.env.SDS_NO_REBUILD_LANDING_UNFRESH !== "1";
      if (j === a && ownLanding && landUnfresh) for (let k = e; k > a; k--) if (slots.some((o) => o !== slot && hurt(k, o) && !noFreeze(k, o) && at(k, o)?.lastHitBy === Number(slot[1]) && fitsOwn(rise(k, o), e - k + 1))) { j = k; break; }
      // partner-hurt: a run begun with no damage and found no restart, whose latest hurt leaves
      // exactly that hit's own freeze (plain, electric or crouched) to the run's end, where a fighter who began a fresh
      // freeze unhurt on the run's first frame -- the shield hit's attacker, a landing's partner -- was still frozen at the
      // hurt and ran out before her: her first freeze, his length, had not run out, so the hurt overwrote it
      // (D:/Slippi/2026-10 20261001T185723 f10976, a shield frozen 7 beside its attacker's 7, hit through four frames on
      // for 14, frozen 7 afresh; rebuilt 11 for 7). The counts before the hurt read as the partner's freeze counting down,
      // his length hers (a shield hit freezes its attacker and its shielder alike; a landing's partner, inferred, not read).
      // Undamaged hurt-fit, asked without the partner, was measured and rejected twice (hurt-fit's comment above). Over every
      // game against the recorded count (switch-count-src-on.mjs): D:/Slippi/2026-10 90 counts made exact and 45 fresh
      // freezes fixed, none broken (ph-2026-10.txt); D:/Slippi/doubles 1,579 and 607 against 6 and 6 (ph-doubles.txt).
      // On answers, stripped to 3.5.0 and 3.7.0 against crouch-start's arms (PH-*, mPH-* against CS-*, mCS-*): nothing
      // turned wrong, open or right on either set, as the page or blind; blind at 3.5.0, 132 right answers on the main
      // collection and 36 on the second moved method, most from move timing to exact damage as the native replay answers. 25 Dec 2026 (OUTSTANDING.md 7a, "A hit through a shield's freeze, rebuilt off its partner — built";
      // SDS_NO_REBUILD_PARTNER_HURT=1).
      let partner = null;
      if (j === a && undamaged && process.env.SDS_NO_REBUILD_PARTNER_HURT !== "1") for (let k = e; k > a; k--) {
        if (!(rise(k, slot) > 0.001)) continue;
        const ps = noFreeze(k, slot) || !fitsOwn(rise(k, slot), e - k + 1) ? [] : slots.filter((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= k && runEnd(a, o) < e);
        if (ps.length) { j = k; partner = ps[0]; }
        break;
      }
      // Measured and rejected, 24-25 Dec 2026: landing-beside, asked after these -- own-landing's restart where the fighter
      // hurt there names another, his landing on a fighter credited to somebody else's hit on the same frame (D:/Slippi/
      // doubles 20260716T181506 f5906, a Peach's down smash of 12.46, 14 at 0.89 -- read as an aerial until 25 Dec 2026 -- on a Fox the game credits to a Shine): she hurt and frozen
      // there within 30 of him, not hurt nor flying himself, the fighter she names frozen afresh and unhurt, the rest of his
      // run 3 or more and no longer than the plain freeze of her damage. Before clank-restart it fixed 149 runs and broke
      // 61, most of its fixes clanks (67 fresh freezes in ReboundStop) beside a third fighter's hit by chance; with
      // clank-restart in, D:/Slippi/doubles 210 counts and 53 fresh freezes fixed against 131 and 43 (75 runs fixed, 53
      // broken), and D:/Slippi/2026-10 14 and 5 against 3 and 1 before it: a reading wrong about four times in ten, no
      // answer moving on either set at 3.5.0 or 3.7.0 (arms LB-*, mLB-*). In it a victim's own bit run begun before (her own
      // landing) had to be let pass, and taken inside the search it read later coincidences ahead of the true restart.
      // landing-first: a hurt-fit restart -- a hurt whose own freeze is exactly the rest of the run -- yields to a landing of
      // his own earlier in the run whose freeze runs through its end (own-landing's test): the hurt then landed on his
      // countdown with a freeze equal to it, which the record shows as no restart (CLAUDE.md, "two hits on one frame show
      // in the freeze": a hit overwrites its victim's freeze). D:/Slippi/2026-10 20261019T185517 f5951-5958, a
      // Jigglypuff frozen 4 by a tip as his 12 lands, restarted at 7 a frame on by his landing on another fighter, the
      // tip's half of 4.5 landing as 4 remained: read restarted at the half, his landing's 7 lost; open blind at 3.5.0.
      // 23 Dec 2026 (OUTSTANDING.md 7a, "An undamaged run cut by hurts that chain, rebuilt — built";
      // SDS_NO_REBUILD_LANDING_FIRST=1).
      if (viaHurt && ownLanding && process.env.SDS_NO_REBUILD_LANDING_FIRST !== "1") {
        // A landing whose victim's freeze equals the run's first freeze counted down to it shows no restart, and is passed
        // over: taken, it read D:/Slippi/doubles 20220423T223329 f3782 (a 9.1 landing frozen 6, a 7.6 landing a frame on
        // frozen 5, fitted to the run's end only as electric) restarted at 6, 2 counts broken.
        const h0 = Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3));
        for (let k = j - 1; k > a; k--) if (slots.some((o) => landedOn(k, o, e) && count(k, o) !== h0 - (k - a))) { j = k; landingFirst = k; break; }
      }
      for (let k = a; k < j; k++) marks.push(at(k, slot));
      const bounds = j > a ? [j] : [];
      // nested: a run restarted more than once -- a pummel's freeze, the throw's release, the body's landing, the bit never
      // clearing -- shows only its last restart to the search above; the part before it is a run of its own ending the
      // frame before the restart, so the same search, its tests asked of that end, is run again on it while it does not
      // fit a freeze of its first damage, each restart found read as one more fresh freeze. Over D:/Slippi/2026-10 against
      // the recorded count, 49 fresh freezes fixed and 3 broken, 7 counts made exact and 3 broken. With flyer-in-run on
      // answers at 3.5.0 against 4defc14: as the page answers nothing moved on either set; blind the main collection
      // turned 2 right, nothing turned wrong (OUTSTANDING.md 7a, "A run restarted twice, read again before its restart —
      // built"; SDS_NO_REBUILD_NESTED=1). An earlier form asking each test of the run's own end (rf-exp.mjs) found 1 and
      // broke 1.
      // tip-early's in-run tip set a later restart than the search's own: that one stands as a restart before it.
      if (tipPrev > a) { for (let m = a; m < tipPrev; m++) marks.push(at(m, slot)); bounds.push(tipPrev); }
      if (process.env.SDS_NO_REBUILD_NESTED !== "1") {
        let J = tipPrev > a ? tipPrev : j;
        while (J > a + 1) {
          const E = J - 1;
          // lander-plain: a run begun on his landing, he unhurt there, is his own freeze, never electric nor crouched
          // (the lander's freeze takes neither; a Fox's shine on a Fox frozen 4 beside his victim's electric 6, D:/Slippi/
          // doubles 20220702T211520 f8183) (SDS_NO_REBUILD_LANDER_PLAIN=1). Measured (c25): D:/Slippi/doubles 356 counts and
          // 60 fresh fixed, none broken; D:/Slippi/2026-10 8 and 3.
          const landerPlain = !(rise(a, slot) > 0.001) && process.env.SDS_NO_REBUILD_LANDER_PLAIN !== "1";
          if (d > 0 && (landerPlain ? [hh] : [hh, Math.trunc(hh * 1.5), Math.trunc(hh * Math.fround(2 / 3))]).map((x) => Math.min(20, x)).includes(E - a + 1)) break;
          const segLong = d > 0 && E - a + 1 > most(d);
          const ends2 = (k, o) => o !== slot && freshRun(k, o) && runEnd(k, o) === E;
          let j2 = a;
          for (let k = E; k > a; k--) {
            if (!undamaged && process.env.SDS_NO_REBUILD_HURT_FIT !== "1" && rise(k, slot) > 0.001 && !noFreeze(k, slot) && fitsOwn(rise(k, slot), E - k + 1)) { j2 = k; break; }
            if (rise(k, slot) > 0.001 && !noFreeze(k, slot) && segLong) { j2 = k; break; }
            if (segLong && slots.some((o) => ends2(k, o))) { j2 = k; break; }
            if (hurtBeside && slots.some((o) => ends2(k, o) && hurt(k, o) && !noFreeze(k, o) && (at(k, o)?.lastHitBy === Number(slot[1]) || thrown(k)))) { j2 = k; break; }
            if (shieldEntry && k === a + 1 && slots.some((o) => ends2(k, o))) { j2 = k; break; }
            if (shieldRehit && slots.some((o) => rehitBy(k, o, E))) { j2 = k; rehitAt.add(k); break; }
            // rehit-past: a second shield hit on a shielder still in GuardSetOff, its attacker unhurt and in an attack within 40,
            // whose run begins on this frame and ends past this segment but inside the whole run -- a shield hit landed inside
            // his freeze that outlasts it -- read as the segment's restart, its count the partner's run (SDS_NO_REBUILD_REHIT_PAST=1).
            // Not gated on shield-rehit, which asks an undamaged run: D:/Slippi/doubles 20230311T234646 f9014, a neutral aerial on
            // the shield beside a needle chain, its run's damage 1.7 taken off a hurt beside it, recorded 3 2 (and 3 at f9016, the needle's restart) and read 2 1
            // before. Measured (c27, scripts/count-rebuild.mjs against 3003cb4, both stripped conditions): D:/Slippi/doubles 60
            // counts and 15 fresh freezes fixed, D:/Slippi/2026-10 10 and 2, none broken on either.
            if (process.env.SDS_NO_REBUILD_REHIT_PAST !== "1" && slots.some((o) => o !== slot && freshRun(k, o) && runEnd(k, o) > E && runEnd(k, o) <= J && rehitBy(k, o, runEnd(k, o)))) { j2 = k; rehitAt.add(k); cutAt.set(k, Math.max(...slots.filter((o) => o !== slot && freshRun(k, o) && runEnd(k, o) > E && runEnd(k, o) <= J && rehitBy(k, o, runEnd(k, o))).map((o) => runEnd(k, o) - k + 1))); break; }
            if (!undamaged && process.env.SDS_NO_REBUILD_LANDING !== "1" && slots.some((o) => landedOn(k, o, E))) { j2 = k; break; }
            if (landingUndamaged && slots.some((o) => landedOn(k, o, E))) { j2 = k; landAt.add(k); break; }
            if (landingCut && !(rise(k, slot) > 0.001) && slots.some((o) => landsOn(k, o))) {
              j2 = k;
              if (undamaged) firstRead.get(slot).add(a);
              // On a run begun with no damage -- a shield hit's attacker -- the segment before the earliest such restart is
              // read off the fighter frozen with him, as landing-undamaged reads it (landing-cut-undamaged,
              // SDS_NO_REBUILD_LANDING_CUT_UNDAMAGED=1): D:/Slippi/doubles 20230114T213915 f344-346, a shield's 5 and his
              // landing's 5 a frame on. Measured (c25): D:/Slippi/doubles 209 counts and 42 fresh fixed, none broken;
              // D:/Slippi/2026-10 27 and 3.
              if (undamaged && process.env.SDS_NO_REBUILD_LANDING_CUT_UNDAMAGED !== "1") { landAt.add(k); cutAt.set(k, Math.max(...slots.filter((o) => landsOn(k, o)).map((o) => Math.min(20, Math.trunc(whole(rise(k, o)) * Math.fround(1 / 3) + 3))))); }
              break;
            }
            if (struckAt(k)) { j2 = k; break; }
            if (goneAt(k)) { j2 = k; break; }
            if (pulseAt(k)) { j2 = k; break; }
            if (damagedAt(k)) { j2 = k; break; }
            if (process.env.SDS_NO_REBUILD_FLYER_BODY !== "1" && flying(k) && slots.some((o) => (flyerInRun ? endsIn(k, o, E) : ends2(k, o)) && hurt(k, o) && !noFreeze(k, o) && at(k, o)?.lastHitBy === at(k, slot)?.lastHitBy && at(k, slot)?.lastHitBy < 4)) { j2 = k; break; }
          }
          if (j2 === a) break;
          for (let m = a; m < j2; m++) marks.push(at(m, slot));
          bounds.push(j2);
          J = j2;
        }
      }
      // tip-first: a run begun with no damage and restarted on its next frame, whose first hurt lands exactly as a hit of
      // that hurt's damage would have frozen it from the start -- a tip, whose half lands as the freeze it began runs out
      // (the resolver's phantom-timer) -- reads on its first frame the frames until that half, which the restart hid. On
      // all four shield residues the half's freeze was the first frame's recorded count (2.49 and 3, 4.5 and 4, 9.0 and
      // 6, 4.2 and 4). Over D:/Slippi/2026-10, 3 counts more exact, none fewer (SDS_NO_REBUILD_TIP_FIRST=1).
      // ran-out: a run begun with no damage and restarted later -- a landing, a shield's freeze, a tip -- read as its
      // first freeze running out on the restart, no damage giving its length (D:/Slippi/doubles 20250421T204010 f4568,
      // a Captain Falcon's up aerial frozen 4 with nobody hurt, his trade four frames on refreezing him 6: rebuilt 9 to 6,
      // the run's countdown less one, for 4 to 1). Over every game of D:/Slippi/2026-10 against the recorded count
      // (switch-count-src-on.mjs, ranout-oct.txt): 643 counts made exact and 11 broken, 517 changed and still off.
      // 21 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a release's body, rebuilt — built";
      // SDS_NO_REBUILD_UNDAMAGED_RANOUT=1).
      // ran-out stops at tip-early's restart before the tip where there is one (tipPrev), not at the tip's own frame: the
      // review of 27 Dec 2026 found the frames before tipPrev otherwise counted to tipK + 1, never met on either set.
      const jRan = tipPrev > a ? tipPrev : j;
      if (undamaged && jRan > a + 1 && process.env.SDS_NO_REBUILD_UNDAMAGED_RANOUT !== "1") for (let k = a; k < jRan; k++) if (at(k, slot)) ranOut.push([at(k, slot), jRan - k]);
      if (partner) for (let k = a; k < j; k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, partner)]);
      // back-to-back-shield, measured and rejected (30 Dec 2026): a back-to-back run begun with no damage and restarted
      // later, beside a fighter in a guard state frozen on the frame before and this one, within 40, whose freeze reaches
      // the run's earliest restart, its counts before the restart read off her look-ahead (D:/Slippi/2026-10 20261007T181701
      // f2271-2274, the record 5 4 3 2, ran-out's 4 3 2 1). Alone it fixed 4 counts on D:/Slippi/2026-10; beside
      // first-partner (firstCounts, below), which writes the same counts, it moved nothing on either set
      // (.cache/debug/residue30/merge/oct-count.txt, main-count.txt). Deleted, with SDS_NO_REBUILD_BACK_TO_BACK_SHIELD.
      // shield-rehit's first segment, on a run begun in GuardSetOff, to the earliest restart where shield-rehit found it, read
      // off the fighter who began a fresh freeze unhurt with her.
      if (shieldRehit && bounds.length && inStun(a) && rehitAt.has(Math.min(...bounds))) {
        const first = Math.min(...bounds);
        const p = slots.find((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= first - 1);
        if (p) for (let k = a; k < first; k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, p)]);
      }
      // rehit-attacker's first segment, to the earliest restart where rehit-attacker found it, read off the fighter who began a
      // fresh freeze unhurt with him -- the shield his first hit froze with him -- as shield-rehit's and landing-undamaged's
      // first segments are read; his own first freeze counting down until the second shield hit overwrites it
      // (SDS_NO_REBUILD_REHIT_ATTACKER_FIRST=1 leaves the undamaged run's run-out). Measured with count-rebuild against HEAD
      // 67b7b5a: D:/Slippi/2026-10 42 counts fixed, none broken (the two still off, 20261001T193839 f4407-4408, a run begun
      // with no partner fresh beside him); merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): rehit-attacker-first October 14/0 fixed, 0/0 broken, main 177/15 fixed, 0/0 broken; the main breaks not read.
      if (rehitAttacker && process.env.SDS_NO_REBUILD_REHIT_ATTACKER_FIRST !== "1" && bounds.length && rehitAttAt.has(Math.min(...bounds))) {
        const first = Math.min(...bounds);
        const p = slots.find((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= first - 1);
        if (p) for (let k = a; k < first; k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, p)]);
      }
      // inv-refreeze's first segment, its partner's counts.
      if (invRefreeze && bounds.length && invAt.has(Math.min(...bounds))) for (let k = a; k < Math.min(...bounds); k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, invPartner)]);
      // hurt-undamaged-first: hurt-undamaged's first segment, where its restart is the run's earliest. A fighter who began
      // a fresh freeze unhurt with him and ran out between the hurt and the run's end -- partner-hurt's partner, whose
      // counts partner-hurt writes -- is read only where his run's length is one of the attacker's windows' plain freezes:
      // a shield hit freezes its attacker and its shielder alike at his own hit's freeze, and a partner of another length
      // froze off something else or was refrozen (hurt-undamaged-partner, SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER=1 reads
      // the partner's counts whatever his length, as partner-hurt does). Else his own windows' smallest plain freeze that
      // runs at least two frames past the restart, counting down: one that runs out exactly a frame past it is passed over,
      // since his hit staled freezes him less -- the lander's dmg.x1914 is the damage dealt (ftColl_80076ED8) -- so a
      // freeze one under his window's is the stale queue's, which the rebuild does not read, and that, running out on the
      // hurt, is ran-out's own reading. Else the counts are left as the rebuild reads them (ran-out). The census's tracer
      // had the first count among his windows' freezes on 35 of 57 (.cache/debug/residue30/wf/hurt/firstcnt.mjs). Read off
      // the copy's 150 first segments over D:/Slippi/2026-10 (.cache/debug/residue30/build/hu/fires.mjs, before the item
      // test): with a partner, his counts right on 50 of 51 posts where his length is one of the windows' freezes and 6
      // of 69 where it is not (ran-out 47 of those 69); without one, the window's freeze where it runs a frame past the
      // restart 26 posts fixed against 39 broken, two or more frames past 62 against 0. Measured 30 Dec 2026 (count.txt,
      // as above): hurt-undamaged-first 78 counts and 10 fresh freezes fixed against 15 counts broken, 78 still off --
      // 20261002T225639 f10505, 20261007T184649 f1384, 20261014T163300 f3560, each a window's 7 recorded 5, staled by
      // more than one, running out on the hurt; hurt-undamaged-partner 47 counts fixed against 6 broken (20261007T185540
      // f696, 20261008T122501 f5075, 20261025T212850 f3573, a partner's run one under the window's freeze, his count the
      // record's, the window's one over), 16 still off; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
      // oct-count.txt, main-count.txt, back-to-back-partner still in): hurt-undamaged-first October 59/8 fixed, 15/0 broken, main 1,644/117 fixed, 203/15 broken; hurt-undamaged-partner October 47/0 fixed, 9/0 broken, main 495/0 fixed, 201/0 broken; the main breaks not read.
      if (huAt.size && bounds.length && huAt.has(Math.min(...bounds))) {
        const first = Math.min(...bounds);
        const ph = slots.find((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= first && runEnd(a, o) < e);
        // hurt-undamaged-partner-stale: the partner read too where his run's length is one under one of the windows' plain
        // freezes: the lander's freeze is his hit's damage dealt (ftColl_80076ED8's dmg.x1914), the shield's the same hit's,
        // so his hit staled below its window's whole number freezes them both one less (inferred from the run lengths, not
        // read off the stale queue). Found by all four of the broken-runs workflow's trace lanes, on 49 runs of
        // D:/Slippi/doubles (result.json's run lists hold 51 -- b0 14, b2 15, b3 12, b1 10 -- two of them the Counter's,
        // below) -- e.g. 20221215T165535 p2 f7452, a Fox's
        // neutral aerial (window freeze 7), the shield beside him run 6,
        // recorded 6 5 4 3 and rebuilt 7 6 5 4 off the window -- 13 of b0's 14 runs a shielder in GuardSetOff (181) one under
        // (.cache/debug/residue30/broken/result.json, the HURT_UNDAMAGED_PARTNER causes). Lanes b0, b2 and b3 proposed the
        // same test (huFz holding L + 1; b3's "L in [x - 1, x]" with huFz's own L already taken); b1's wider form, L no more
        // than the largest window freeze (HPS2), lost 4 fixes in one game (verify-b1). Built as verify-b2's HUP1, whose census
        // kept every fix with none broken: the switch's fixes October 47/47, main sample 106/106, hurt-undamaged's batch
        // 85/85, October 281/281, main 601/601; the partner switch's breaks removed batch 48/57, October 9/9, main 22/22
        // (.cache/debug/residue30/broken/verify-b2/census.mjs). verify-b3 the same, 168/168 kept, 71/71 removed; verify-b0
        // the same but 4 posts lost in D:/Slippi/doubles 20220530T180804 f1366-1369. Read since (lane hu, dump-run.mjs):
        // a Marth's forward aerial (66, counter 6, its windows 10, 9, 9 and 13, plain 6, 6, 6 and 7) on a shield in GuardSetOff,
        // he frozen 6 and the shield 5, a Jigglypuff hitting him as the shield runs out -- his record 6 5 4 3, which 2b33690
        // wrote and this writes 5 4 3 2. So a shield one under its attacker is not always his hit staled: there the shield
        // froze one less than he did, why not read (the shield's own freeze not read off the decomp).
        // Measured in lane hu: D:/Slippi/2026-10 by count-rebuild.mjs, 9 counts fixed and none broken (oct-count.txt); the
        // main batch games (census.mjs, main.jsonl), 165 posts fixed in 48 games, broken only the 4 posts above. Kept: the
        // loss read, and far smaller than the gain (SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_STALE=1).
        // hurt-undamaged-partner-counter: and where the partner is a Marth or a Roy in Counter's catch (370, 372;
        // staleMoves.mjs's SHIELD_CATCHES): a hit caught by a Counter freezes the attacker and the catcher alike, at no
        // window of the attacker's -- read off the runs, the Counter's own freeze not read off the decomp. Found on two runs,
        // D:/Slippi/doubles 20220614T170529 p0 f8510, a Fox's jab (window freeze 4) caught by a Marth in 370, both frozen
        // 11 (b0's trace), and 20220817T203700 p3 f5953, a Marth in 372 (b2's); verify-b2's HUP3, plausible, n = 1 run where
        // it fires: every fix kept (hurt-undamaged batch 85/85, October 281/281, main 601/601), batch 9 posts removed, no
        // post broken. Measured in lane hu, this test, a Marth or a Roy alone: D:/Slippi/2026-10 nothing moved (oct-count.txt);
        // the main batch games 23 posts fixed in three runs, none broken (census.mjs, main.jsonl) -- both runs above (verify-b2's
        // census counted f5953 alone; why it did not count f8510 not read) and 20220510T144820 p0 f8074, a Zelda's forward
        // aerial, rebuilt 9 where the record has 11. A Peach's Toad catch (366, 368), in HUP3 too, was never met and is left out
        // (SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_COUNTER=1).
        const phLen = ph ? runEnd(a, ph) - a + 1 : 0, phAt = ph ? at(a, ph) : null;
        const phStale = process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_STALE !== "1" && huFz.includes(phLen + 1);
        const phCounter = process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_COUNTER !== "1" && !!phAt && (phAt.internalCharacterId === 18 || phAt.internalCharacterId === 26) && (phAt.actionStateId === 370 || phAt.actionStateId === 372);
        if (ph && (process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER === "1" || huFz.includes(phLen) || phStale || phCounter)) { for (let k = a; k < first; k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, ph)]); }
        else if (process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_FIRST !== "1") {
          const hf = huFz.find((x) => x >= first - a + 2);
          if (hf !== undefined) for (let k = a; k < first; k++) if (at(k, slot)) ranOut.push([at(k, slot), hf - (k - a)]);
        }
      }
      // landing-undamaged's first segment, the same, where it found the run's earliest restart.
      if (landingUndamaged && bounds.length && landAt.has(Math.min(...bounds))) {
        const first = Math.min(...bounds);
        const p = slots.find((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= first - 1);
        if (p) for (let k = a; k < first; k++) if (at(k, slot)) ranOut.push([at(k, slot), count(k, p)]);
      }
      if (cutAt.size) {
        const bs = [...bounds].sort((x, y) => x - y);
        for (let i = 0; i < bs.length; i++) {
          const k = bs[i], r = bs[i + 1] ?? e + 1, h = cutAt.get(k);
          if (h >= r - k) for (let m = k; m < r; m++) if (at(m, slot)) ranOut.push([at(m, slot), h - (m - k)]);
        }
      }
      // tip-landing: the same on a run begun with his own landing whose restart a frame on is landing-first's -- a tip on him
      // on the run's first frame, his `lastHitBy` turning there with no damage to him -- the tip's freeze standing over his
      // landing's on that frame (D:/Slippi/2026-10 20261019T185517 f5951, a Jigglypuff's 12 landing as a tip turns his
      // record, recorded 4, the half's 4.5 landing at f5955; rebuilt 7, his landing's, and the half left open blind at
      // 3.5.0). Inferred from the record, not read off the code: which of the two writes stands is the order
      // `Fighter_procCollResolve` takes them in, not checked. 23 Dec 2026 (OUTSTANDING.md 7a, "An undamaged run cut by
      // hurts that chain, rebuilt — built"; SDS_NO_REBUILD_TIP_LANDING=1).
      const tipped = !(rise(a, slot) > 0.001) && at(a, slot)?.lastHitBy !== at(a - 1, slot)?.lastHitBy;
      const tipLanding = landingFirst === a + 1 && tipped && process.env.SDS_NO_REBUILD_TIP_LANDING !== "1";
      if ((undamaged || tipLanding) && j === a + 1 && process.env.SDS_NO_REBUILD_TIP_FIRST !== "1") {
        for (let r = a + 1; r <= e; r++) {
          if (!(rise(r, slot) > 0.001)) continue;
          if (Math.trunc(whole(rise(r, slot)) * Math.fround(1 / 3) + 3) === r - a && at(a, slot)) (undamaged ? ranOut : tipWrites).push([at(a, slot), r - a]);
          break;
        }
      }
      // chain-fit: a run begun with no damage and found no restart, cut by two or more hurts of its own, each stretch from a
      // hurt to the next and the last to the run's end exactly that hurt's own freeze (plain, electric, or crouched out of a
      // crouch): each
      // hit landing as the freeze before it runs out, the bit never clearing, the counts running down to each hurt
      // (D:/Slippi/2026-10 20261014T160543 f9751-9759, a fighter tipped by his own bomb, frozen 3, and its 2.0 landing on
      // him twice, three frames apart, each frozen 3: the nine frames read 9 down for 3, 2, 1 three times; open blind at
      // 3.5.0). Asked only with two hurts or more: the one-hurt form is undamaged-fit, twice rejected (the comment above). 23 Dec 2026
      // (OUTSTANDING.md 7a, "An undamaged run cut by hurts that chain, rebuilt — built"; SDS_NO_REBUILD_CHAIN_FIT=1).
      // Asked too where hurt-undamaged found the run's restart at a hurt (its comment): the chain reads the run whole.
      if (undamaged && (j === a || huAt.has(j)) && process.env.SDS_NO_REBUILD_CHAIN_FIT !== "1") {
        const hs = [];
        for (let r = a + 1; r <= e; r++) if (rise(r, slot) > 0.001) hs.push(r);
        // The crouched freeze only where the fighter stood in Squat, SquatWait or SquatRv (39-41) the frame before the
        // hurt: offered on any hurt, it read two hits on a fighter in DamageN as crouched, D:/Slippi/doubles
        // 20230109T143444 f544 and f547 (6.0 and 1.9, frozen 5 and run on to 2, not 3 and 2), 2 counts broken.
        const crouchBefore = (r) => [39, 40, 41].includes(at(r - 1, slot)?.actionStateId);
        const chainFits = (dd, len, r) => { const h = Math.trunc(whole(dd) * Math.fround(1 / 3) + 3); return [h, Math.trunc(h * 1.5), ...(crouchBefore(r) ? [Math.trunc(h * Math.fround(2 / 3))] : [])].map((x) => Math.min(20, x)).includes(len); };
        // A first stretch, from the run's start to its first hurt, of one frame -- shorter than any freeze -- left to the
        // chain, which writes it 1 and the hurt a fresh freeze. Rejected 23 Dec 2026 both ways it was tried: read as a
        // countdown into the first hurt, it fixed D:/Slippi/doubles 20260709T180020 f2238 (a fighter in ThrownB frozen 5
        // by nothing the frames show, his release's 3 freezing him 4 a frame on, the hit turned from the throw's to
        // another player's blind at 3.5.0 and 3.7.0) and read 22 fresh freezes over D:/Slippi/doubles and 1 over
        // D:/Slippi/2026-10 as countdowns (20220413T232542 f7231, a forward tilt's landing on a shield freezing its lander 5,
        // a hit a frame on freezing 6); and the chain not asked there broke 87 counts and 47 fresh freezes over
        // D:/Slippi/doubles and 5 and 2 over D:/Slippi/2026-10 to fix 2. The bit cannot tell the two apart: what froze him
        // on that frame is not read. Read since (24 Dec 2026): f2238 is consistent with his thrown-back swing (8, a freeze of 5)
        // meeting a fighter whose hurtbox read invincible, which freezes the lander alone (ftColl_80076ED8); the hurtbox
        // state is on the replay, not in the frame cache; one count, not built (OUTSTANDING.md 7a, "An undamaged run cut by
        // hurts that chain, rebuilt — built", its "Read since").
        if (hs.length >= 2 && hs.every((r, n) => !noFreeze(r, slot) && chainFits(rise(r, slot), (n + 1 < hs.length ? hs[n + 1] : e + 1) - r, r))) {
          for (let k = a; k <= e; k++) { const nx = hs.find((r) => r > k) ?? e + 1; if (at(k, slot)) ranOut.push([at(k, slot), nx - k]); }
        }
      }
      // Every restart by a hurt inside a too-long run, not only the last: where the stretch before it is exactly the
      // freeze its own hit gives (plain, electric or crouched), that freeze ran out on the restart and the count runs
      // down to it -- a hit landing again as each freeze ends, a Young Link's bomb exploding three times, three frames
      // apart (multi-restart; SDS_NO_REBUILD_MULTI=1 leaves the one restart above alone).
      // Its three losses on the stripped arms, read (D:/Slippi/doubles, blind, stripped to 3.7 and 3.5 alike), each a
      // second hurt two frames into a freeze, which fits the crouch's cut of a 3 (trunc(3 x 2/3)), read as the freeze
      // run out where it was not: 20250428T185730 f3786, a thrown victim frozen 3 by a hit of 2 at f3784 and a throw's
      // release of 3 landing inside it without restarting it, the throw's 20 at f3787; 20260714T210809 f5774 and
      // 20250413T185724 f2741, a hit under 3 frozen 4 (electric) and overwritten by the next. Two narrowings were tried over the first 20 games of D:/Slippi/2026-10 and
      // dropped: passing over a hurt where a later one lands exactly as the plain or electric freeze runs out (5 posts
      // moved, none to the recorded count; one fresh freeze lost), and the cut only for a victim in Squat, SquatWait or
      // SquatRv on the frame before (2 counts more exact, 2 fresh freezes lost) (.cache/debug/hitlag-rebuild/
      // skip-diff.mjs, crouch-diff.mjs). Both reasons are hits landing inside a freeze, which overwrite it and which
      // nothing here models (since 20 Dec 2026 the overwrite below reads the counts before a restart; this passing over
      // stands as it was).
      // overwrite: the counts before a restart read as the first hit's own freeze counting down, which the later hit
      // overwrites (Fighter_procCollResolve; CLAUDE.md, "two hits on one frame show in the freeze") -- each segment between
      // the run's restarts (`bounds`) or, for a run that fits no freeze of its damage, between its hurts, given the plain
      // freeze of its own first damage, an unhurt attacker's the damage of the fighter hurt beside him who names him,
      // where that freeze reaches the next restart (SDS_NO_REBUILD_OVERWRITE=1). Before it, those frames read as the
      // plain countdown less one or, where the gap was a freeze's length, as run out on the restart (20260730T153231
      // f7300-7307, a victim's 7 read as 4, another's 7 as 10). Over every game of D:/Slippi/2026-10 against the
      // recorded count (.cache/debug/hitlag-rebuild/switch-count.mjs, overwrite-src.txt): 5,272 counts made exact and
      // 21 broken, 157 fresh freezes fixed and 6 broken. Its answer arms lost 3 right answers blind on the main collection
      // at 3.5.0 and 3.7.0, two a Falco's up throw's shots, electric, and one a throw's release, so:
      // throw-shot: a segment begun by a hurt under 4 whose credited fighter, a Fox or a Falco, is in a throw (219-222)
      // on the frame or the one before read as electric, x1.5 -- a throw's shots are electric (scripts/read-reflection-
      // data.mjs) and deal some 2, where a thrown body's 6 or a back throw's swing is plain -- and one begun on a fighter
      // just let go from Thrown (239-243) left to the reading before, a release's freeze not its damage's
      // (SDS_NO_REBUILD_THROW_SHOT=1). Against overwrite alone, over the same set (switch-count-src-on.mjs, owg3.txt):
      // 284 counts made exact and 5 broken, 2 fresh freezes fixed and 3 broken; reading every such segment electric,
      // the thrown body's and a lander's too, 282 and 39 (owg2.txt); leaving them all to the reading before, 5 and 27
      // (owg1.txt). With both on, every answer as the page reads it the same on both sets at 3.5.0 and 3.7.0; blind,
      // against the build before (arms U-y-* and U7-t-* against S-y-* and R7-t-*), the main collection 3 right more at
      // 3.5.0 and 5 at 3.7.0, the second set 1 at each, none lost (OUTSTANDING.md 7a, "The counts before a restart, read
      // as the first hit's freeze — built").
      const overwrite = process.env.SDS_NO_REBUILD_OVERWRITE !== "1";
      const throwShot = process.env.SDS_NO_REBUILD_THROW_SHOT !== "1";
      const plainUnknown = (s0) => {
        if (!throwShot) return false;
        const pre = at(s0 - 1, slot)?.actionStateId;
        // still-thrown: let go means out of Thrown on the frame; a fighter still in it is hit by the throw's own hitbox,
        // its freeze its damage's (D:/Slippi/doubles 20250428T185730 f3784, a Jigglypuff's down throw's 2 on a
        // Ganondorf in ThrownLw, frozen 3, read as a release and his run cut at the release two frames on, rebuilt 2, 1,
        // 9 for 3, 2, 1). 21 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a release's body, rebuilt
        // — built"; SDS_NO_REBUILD_STILL_THROWN=1).
        const cur = at(s0, slot)?.actionStateId;
        const stillThrown = process.env.SDS_NO_REBUILD_STILL_THROWN !== "1" && cur >= THROWN[0] && cur <= THROWN[1];
        if (pre >= THROWN[0] && pre <= THROWN[1] && !stillThrown) {
          // release-body: let go on the frame its body lands on another fighter, who names the same thrower -- the
          // landing sets the flyer's freeze to its own (Fighter_procCollResolve), the plain freeze of the damage it dealt
          // (D:/Slippi/doubles 20260625T211500 f6100-6103). 20 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's
          // damage and a release's body, rebuilt — built"; SDS_NO_REBUILD_RELEASE_BODY=1). Measured and rejected the same
          // day: a Fox's throw shot read plain, not electric -- over D:/Slippi/2026-10 9 counts fixed and 25 broken; a
          // Fox's throw laser on its Thrown victim froze 4, an electric 1.82's.
          if (process.env.SDS_NO_REBUILD_RELEASE_BODY !== "1") {
            const by0 = at(s0, slot)?.lastHitBy;
            let bd = 0;
            // Not where the thrower froze afresh on the frame: the hurt fighter beside is then his own hitbox's landing,
            // not the body's, and the flyer keeps its release's freeze (D:/Slippi/doubles 20220413T232542 f1960, a
            // Jigglypuff's throw landing 7 on a shielding fighter as its victim is let go for 5, frozen 4; 4 counts broken
            // by release-body as first built).
            const thrower = slots.find((o) => o[0] === "players" && Number(o[1]) === by0);
            if (by0 >= 0 && by0 < 4 && !(thrower && freshRun(s0, thrower))) for (const o of slots) if (o !== slot && hurt(s0, o) && at(s0, o)?.lastHitBy === by0 && rise(s0, o) > bd) bd = rise(s0, o);
            if (bd > 0) return Math.min(20, Math.trunc(whole(bd) * Math.fround(1 / 3) + 3));
          }
          return true;
        }
        const by = at(s0, slot)?.lastHitBy;
        if (!(by >= 0 && by < 4)) return false;
        // always-electric: a segment whose credited hitter stands, on its first frame or the one before, in a move whose
        // every hitbox off the disc is electric is that hit's electric freeze, x1.5 (ftColl_8007A06C): D:/Slippi/doubles
        // 20260714T210809 f5772, a Ganondorf's Flame Choke's 0.91 on the Jigglypuff he holds frozen 4, read as a plain 3.
        // A move only some of whose hitboxes are electric says nothing (moveCouldBeElectric). 22 Dec 2026 (OUTSTANDING.md
        // 7a, "A Peach's pulled item owned by her, rebuilt — built"; SDS_NO_REBUILD_ALWAYS_SHOCK=1).
        if (process.env.SDS_NO_REBUILD_ALWAYS_SHOCK !== "1" && rise(s0, slot) > 0.001 && [s0, s0 - 1].some((k) => {
          for (const g of ["players", "followers"]) { const p = frames[k]?.[g]?.[by]?.post; const name = g === "followers" ? "Nana" : CHARACTER_NAMES[p?.internalCharacterId]; if (p && name && moveOnlyElectric(name, p.actionStateId)) return true; }
          return false;
        })) return "shock";
        // shot-alone: a hurt of 4 or more is the throw's shots too where nobody else begins a fresh freeze on the frame --
        // a thrown body's landing freezes its flyer and a swing's its thrower, a shot neither (D:/Slippi/doubles
        // 20260722T104617 f10193, a bystander's 4.82 off a down throw's lasers frozen 6, read as a plain 4; open blind at
        // 3.5.0). Nobody else frozen on the frame at all, not only no fresh run: as first built, a fresh run, it read a
        // Fox's or Falco's forward throw's own 4.0 on a bystander, its thrower and his victim refrozen inside runs already
        // going (D:/Slippi/doubles 20221212T173723 f9128, frozen 4, read as an electric 6), as a shot -- 46 counts broken
        // against 3 fixed over D:/Slippi/doubles, 4 broken over D:/Slippi/2026-10. 22 Dec 2026 (OUTSTANDING.md 7a, "A
        // Peach's pulled item owned by her, rebuilt — built"; SDS_NO_REBUILD_SHOT_ALONE=1).
        const alone = process.env.SDS_NO_REBUILD_SHOT_ALONE !== "1" && !slots.some((o) => o !== slot && count(s0, o) > 0);
        if (!(rise(s0, slot) > 0.001 && (rise(s0, slot) < 4 || alone))) return false;
        return ([s0, s0 - 1].some((k) => { const p = frames[k]?.players?.[by]?.post; return p && SHOOTERS.includes(p.internalCharacterId) && p.actionStateId >= THROWS[0] && p.actionStateId <= THROWS[1]; })) ? "shock" : false;
      };
      // crouch-start: a run's first segment on a fighter crouched as its hit resolved (post.crouchedAtHit, which
      // attachFrameReads puts on once before the rebuild for a replay that records no freeze: at a run's first frame the
      // fighter was unfrozen the frame before, the only frame the crouch reads a freeze on) takes the crouched freeze,
      // x2/3 (CLAUDE.md, "two hits on one frame show in the freeze"). D:/Slippi/doubles 20260716T181506 f5902, an 11.4 on
      // a Fox in SquatWait frozen 4, run out as the next hit lands, read as the plain 6 counting down
      // (SDS_NO_REBUILD_CROUCH_START=1). Over every game of D:/Slippi/2026-10 against the recorded count, 19 counts made
      // exact and 2 fresh freezes fixed, none broken (cs-2026-10.txt); D:/Slippi/doubles 339 counts and 11 fresh freezes fixed
      // against 2 fresh freezes broken, their counts still exact (cs-doubles.txt); on answers stripped to 3.5.0 and 3.7.0, none moved on
      // either set, as the page or blind (arms CS-*, mCS-* against CK-*, mCK-*; OUTSTANDING.md 7a, "A run begun on a
      // crouched fighter, rebuilt with the game's crouch — built"). Measured and rejected, 25 Dec 2026: the crouch read off the state the frame
      // before alone (Squat, SquatWait or SquatRv), on any segment -- over D:/Slippi/2026-10 12 counts and 2 fresh freezes
      // fixed against 95 counts broken, 80 of them a Fox or Falco who entered his Shine out of the crouch on the hit's
      // frame and 10 in a damage state (a SquatRv's plain 8, a jab's plain 4 on a Squat). And landers-in-run: two-landers
      // taking as a lander a fighter frozen and unhurt partway through a run of his own, his freeze the rest of it (the
      // f5906 victim's Peach, her restart there the rejected landing-beside's) -- over D:/Slippi/2026-10 none fixed, 13
      // counts and 1 fresh freeze broken.
      const crouchSeg = (s0) => process.env.SDS_NO_REBUILD_CROUCH_START !== "1" && s0 === a && at(a, slot)?.crouchedAtHit === true;
      const twoLanders = (s0, h0) => {
        if (process.env.SDS_NO_REBUILD_TWO_LANDERS === "1" || !(rise(s0, slot) > 0.001)) return h0;
        const landers = slots.filter((o) => o !== slot && freshRun(s0, o) && !hurt(s0, o));
        // two-landers-cut: a lander hurt inside his own run had his first freeze overwritten there (a hit sets its victim's
        // freeze afresh, Fighter_procCollResolve), so his run's length says nothing of his landing's freeze, and he caps
        // nothing. Met where back-to-back split another lander's run, whose merged length had capped above the truth by
        // chance: D:/Slippi/2026-10 20261025T213906 f8370, a Falco's 12 and a Mario's 0.86 landing on a Fox (12.86, frozen 7),
        // the Falco hurt for 0.86 three frames on (his record 7 6 5 3 2 1), the Mario's first freeze 3 once split: read 6.
        // Against the recorded count (scripts/count-rebuild.mjs, the switch off against on): D:/Slippi/2026-10 6 counts
        // fixed, none broken; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
        // oct-count.txt, main-count.txt, back-to-back-partner still in): two-landers-cut October 6/0 fixed, 0/0 broken, main 11/0 fixed, 5/0 broken; the main breaks not read. 30 Dec 2026 (SDS_NO_REBUILD_TWO_LANDERS_CUT=1).
        const cut = (o) => { if (process.env.SDS_NO_REBUILD_TWO_LANDERS_CUT === "1") return false; for (let m = s0 + 1; m <= runEnd(s0, o); m++) if (hurt(m, o)) return true; return false; };
        if (landers.length >= 2) return Math.min(h0, Math.max(...landers.map((o) => (cut(o) ? Infinity : runEnd(s0, o) - s0 + 1))));
        // lander-restarted (measured and rejected, 25 Dec 2026): one fresh lander whose own freeze caps his hit below what
        // she took -- so another hit landed -- and one other fighter frozen unhurt beside her (within 40) partway through a
        // run of his own longer than its first landing's freeze (the fighter hurt where it began naming him, he hurt nowhere
        // in it to that frame), read as the second lander, her segment capped at the longer of the two landers' freezes.
        // Built for D:/Slippi/doubles 20260716T181506 f5906 (the Fox victim's second segment, a Peach's down smash landing
        // inside her own freeze beside a Fox's Shine), which it read exactly. Counted against the recorded freeze
        // (switch-count-src-on.mjs): D:/Slippi/2026-10 no frame changed; D:/Slippi/doubles 14 counts fixed (f5906-5915 and
        // 20260626T184058 f5986-5989) against 35 broken over nine runs (20220530T194310 f6215 the first), no fresh freeze
        // moved either way. Deleted; SDS_NO_REBUILD_LANDER_RESTARTED is gone with it
        // (.cache/debug/hitlag-rebuild/lr-doubles.txt).
        return h0;
      };
      if (overwrite && d > 0 && !fitsLen && bounds.length) {
        const bs = [a, ...bounds.sort((x, y) => x - y)];
        for (let n = 0; n + 1 < bs.length; n++) {
          const s0 = bs[n], r = bs[n + 1];
          let dd = rise(s0, slot);
          if (!(dd > 0.001)) { const named = slots.filter((o) => o !== slot && rise(s0, o) > 0.001 && at(s0, o)?.lastHitBy === Number(slot[1])); for (const o of (named.length ? named : slots.filter((o) => o !== slot && count(s0, o) > 0))) if (rise(s0, o) > (dd || 0)) dd = rise(s0, o); }
          // bound-item: a restart the search found on an item -- its damage taken rising, a needle gone or struck, a pulse --
          // with nobody hurt there, its freeze the damage's plain hitlag, or for one with no figure running out on the next
          // restart (as item-damaged's chain reads one) (SDS_NO_REBUILD_BOUND_ITEM=1). Measured (c25), its parts below on:
          // D:/Slippi/doubles 63 counts and 3 fresh fixed against 1 broken (20220719T191927 f3121, below), 13 frames wrong
          // both ways; D:/Slippi/2026-10 21 counts, none broken.
          if (!(dd > 0.001) && process.env.SDS_NO_REBUILD_BOUND_ITEM !== "1") {
            // bound-striker: a needle gone or an item struck on a fighter with a hitbox out freezes him its own hitbox's
            // freeze (ftColl_80076ED8 freezes the lander off his own hitbox), read off his state's disc windows at his counter
            // (SDS_NO_REBUILD_BOUND_STRIKER=1). Which of several out met the item the replay does not say: the smallest freeze at
            // or above the segment's length is taken, a shorter one being overwritten before it ran out
            // (SDS_NO_REBUILD_BOUND_STRIKER_MIN=1 takes the largest) -- D:/Slippi/doubles 20220719T195236 f775, a Marth's back
            // aerial whose smallest, 6, is under its segment's 7. ~~Not read: 20220719T191927 f3121, a Marth's up tilt (9 to 13)
            // on needles, recorded 6 and read 5 -- which box met them, and where the segment starts, is not settled; the one
            // count bound-item breaks.~~ Read since (30 Dec 2026), bound-striker-landed: where more than one of his boxes is
            // out, the freeze of the box that already landed on a fighter earlier in the same state (his hit on the Sheik for
            // 9 at f3115, freezing 6) is taken where it is one of his windows' and covers the segment
            // (SDS_NO_REBUILD_BOUND_STRIKER_LANDED=1). Measured (c27 against 3003cb4): D:/Slippi/doubles 1 count fixed, f3121,
            // D:/Slippi/2026-10 none moved, none broken on either. bound-needle: a needle gone on a fighter with none out -- a shield, a reflector -- its
            // own 3 off the disc, unstaled, 4 (SDS_NO_REBUILD_BOUND_NEEDLE=1); else the freeze runs out on the next restart.
            // bound-rise: a needle or an item struck and still listed, its damage taken rising, freezes him that rise's plain
            // hitlag, the hit's own figure, a smash's charge in it (it/itcoll.c; D:/Slippi/doubles 20220711T145733 f6911, a
            // Mario's charged smash on a needle, its rise 18, frozen 9; 20230419T225807 f4974, a Shy Guy's rise 16, frozen 8)
            // (SDS_NO_REBUILD_BOUND_RISE=1). Measured (c25), each off alone: bound-striker D:/Slippi/doubles 11 counts fixed
            // and D:/Slippi/2026-10 4, none broken; its smallest-fit 1 fresh; bound-rise 9; bound-needle 2 counts and 1 fresh.
            const sr = (goneAt(s0) || struckAt(s0)) && process.env.SDS_NO_REBUILD_BOUND_RISE !== "1" ? struckRise(s0) : 0;
            // bound-needle-guard: a needle gone on a fighter in a getup or ledge attack, whose hitboxes the lookups do not
            // hold, froze him his own hitbox's freeze, not the needle's: nothing is written (D:/Slippi/doubles
            // 20220703T154059 f1206, a Falco's ledge attack meeting a run of needles, frozen 5 at each)
            // (SDS_NO_REBUILD_BOUND_NEEDLE_GUARD=1). Measured (c25): 1 fresh freeze fixed, none broken.
            // bound-needle-stale: a needle staled at all deals under 3, freezing trunc(d / 3 + 3) = 3, not 4; the queue is
            // read off the last needle landing on a fighter before -- a hurt under 3.001 beside a needle gone -- within 600
            // frames, staled where it dealt under 2.995 (D:/Slippi/doubles 20220704T180147 f2371, needles landing on a
            // fighter at 1.8 to 1.9 beside a shield frozen 3 by one; 20230109T151005 f1083, a shield frozen 4 with no needle
            // landing before) (SDS_NO_REBUILD_BOUND_NEEDLE_STALE=1). Measured (c25): D:/Slippi/doubles 10 counts fixed against
            // 2 broken, 20230311T234646 f9014-9015, a run the search does not restart at 9014 -- an aerial on the shield beside
            // the needle chain, its attacker frozen 3 with her there, not read -- where the unstaled 4 run on from 9013 matched
            // by chance. (Read since, 30 Dec 2026: rehit-past restarts the run at 9014, and f9014-9015 match the record.)
            const needleStaled = (k0) => { for (let k = k0 - 1; k > k0 - 600 && k > 0; k--) for (const o of slots) { const dr = rise(k, o); if (dr > 0.001 && dr < 3.001 && (frames[k - 1]?.items ?? []).some((b) => b.typeId === SHEIK_NEEDLE && !(frames[k]?.items ?? []).some((x) => x.spawnId === b.spawnId) && at(k, o) && Math.hypot(b.positionX - at(k, o).positionX, b.positionY - (at(k, o).positionY + 10)) <= 40)) return dr < 2.995; } return false; };
            const unwindowedStrike = (k) => [187, 195, 256, 257].includes(at(k, slot)?.actionStateId);
            const sfs = (goneAt(s0) || struckAt(s0)) && process.env.SDS_NO_REBUILD_BOUND_STRIKER !== "1" ? strikerFreezes(s0) : [];
            const swingLanded = (k0) => { if (process.env.SDS_NO_REBUILD_BOUND_STRIKER_LANDED === "1") return 0; const t = at(k0, slot)?.actionStateId; for (let m = k0 - 1; m > k0 - 120 && at(m, slot)?.actionStateId === t; m--) { let dl = 0; for (const o of slots) if (landsOn(m, o)) dl = Math.max(dl, rise(m, o)); if (dl > 0.001) return Math.min(20, Math.trunc(whole(dl) * Math.fround(1 / 3) + 3)); } return 0; };
            const sl = sfs.length > 1 ? swingLanded(s0) : 0;
            const sf = sr > 0 ? Math.min(20, Math.trunc(whole(sr) * Math.fround(1 / 3) + 3)) : !sfs.length ? 0 : sl && sfs.includes(sl) && sl >= r - s0 ? sl : process.env.SDS_NO_REBUILD_BOUND_STRIKER_MIN === "1" ? sfs[sfs.length - 1] : (sfs.find((x) => x >= r - s0) ?? sfs[sfs.length - 1]);
            const hb = damagedAt(s0) ? Math.min(20, Math.trunc(damagedRise(s0) * Math.fround(1 / 3) + 3)) : sf > 0 ? sf : goneAt(s0) && process.env.SDS_NO_REBUILD_BOUND_NEEDLE !== "1" && !(process.env.SDS_NO_REBUILD_BOUND_NEEDLE_GUARD !== "1" && unwindowedStrike(s0)) ? (process.env.SDS_NO_REBUILD_BOUND_NEEDLE_STALE !== "1" && needleStaled(s0) ? NEEDLE_PLAIN_FREEZE - 1 : NEEDLE_PLAIN_FREEZE) : (goneAt(s0) || struckAt(s0) || pulseAt(s0)) && !(process.env.SDS_NO_REBUILD_BOUND_NEEDLE_GUARD !== "1" && unwindowedStrike(s0)) ? r - s0 : 0;
            if (hb >= r - s0 && hb > 0) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), hb - (k - s0)]);
            continue;
          }
          const pu = plainUnknown(s0);
          if (!(dd > 0.001) || pu === true) continue;
          let h0 = Math.min(20, Math.trunc(whole(dd) * Math.fround(1 / 3) + 3));
          // two-landers: where two or more fighters begin a fresh freeze unhurt beside her on the segment's first frame,
          // two hits landed, and her freeze is the largest single hit's (ftColl_80076640 keeps the largest truncated
          // damage; CLAUDE.md, "two hits on one frame show in the freeze"), each lander's own freeze his hit's -- so no
          // longer than the longest of theirs, not the sum's (D:/Slippi/doubles 20260709T193835 f1802, two Foxes' 17.85
          // frozen 7, the landers 7 and 4, read 8). 22 Dec 2026 (OUTSTANDING.md 7a, "A Peach's pulled item owned by her,
          // rebuilt — built"; SDS_NO_REBUILD_TWO_LANDERS=1).
          h0 = twoLanders(s0, h0);
          const h = typeof pu === "number" ? pu : pu === "shock" ? Math.min(20, Math.trunc(h0 * 1.5)) : crouchSeg(s0) ? Math.trunc(h0 * Math.fround(2 / 3)) : h0;
          if (h >= r - s0) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), h - (k - s0)]);
        }
      }
      if (overwrite && d > 0 && !fitsLen) {
        let s0 = a;
        // bounds-cut: landing-first's restart starts a segment too, though he is not hurt there -- a landing of his own
        // restarts his freeze with no damage to him -- or the segment before it runs on through it, counting down from its
        // first freeze (D:/Slippi/2026-10 20261019T185517 f5952, his landing's 7 read as the 6 of a segment begun the frame
        // before). Asked first of every restart the search found (`bounds`): over D:/Slippi/2026-10 14 counts fixed and 23
        // broken, over D:/Slippi/doubles 392 and 187. 23 Dec 2026 (OUTSTANDING.md 7a, "An undamaged run cut by hurts that chain, rebuilt — built";
        // SDS_NO_REBUILD_BOUNDS_CUT=1).
        const boundsCut = process.env.SDS_NO_REBUILD_BOUNDS_CUT !== "1";
        for (let r = a + 1; r <= e; r++) {
          // A hurt that freezes nobody -- a Fox's throw laser, a knocked-loose holder's release -- starts no segment.
          if (!(boundsCut && r === landingFirst) && (!(rise(r, slot) > 0.001) || noFreeze(r, slot))) continue;
          const h = twoLanders(s0, Math.min(20, Math.trunc(whole(rise(s0, slot) > 0 ? rise(s0, slot) : d) * Math.fround(1 / 3) + 3)));
          const pu2 = plainUnknown(s0);
          const hs = typeof pu2 === "number" ? pu2 : pu2 === "shock" ? Math.min(20, Math.trunc(h * 1.5)) : h;
          if (pu2 === "shock" || typeof pu2 === "number") { if (hs >= r - s0) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), hs - (k - s0)]); }
          else if (pu2) { if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1" && [h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].includes(r - s0)) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]); }
          else if ((crouchSeg(s0) ? Math.trunc(h * Math.fround(2 / 3)) : h) >= r - s0) { const hc = crouchSeg(s0) ? Math.trunc(h * Math.fround(2 / 3)) : h; for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), hc - (k - s0)]); }
          else if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1" && [Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(r - s0)) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]);
          s0 = r;
        }
      } else if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1") {
        let s = a;
        for (let r = a + 1; r <= e; r++) {
          if (!(rise(r, slot) > 0.001) || noFreeze(r, slot)) continue;
          const h = Math.trunc(whole(rise(s, slot) > 0 ? rise(s, slot) : d) * Math.fround(1 / 3) + 3);
          if ([h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].includes(r - s)) for (let k = s; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]);
          s = r;
        }
      }
      // tip-turn: a tip landing inside the run -- the fighter's lastHitBy turning to a player with no damage taken -- whose
      // half lands as the run ends: a tip sets its victim's freeze afresh (ftColl_80076ED8's tip branch freezes the
      // victim, not the lander), so the run restarts where the half's own plain freeze, counted back from the end, begins,
      // and the frames before it are the first hit's freeze counting down (as at D:/Slippi/doubles 20260624T190620 f1229,
      // a Rest's run restarted by a Toad spore's tip). 20 Dec 2026 (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage
      // and a release's body, rebuilt — built"; SDS_NO_REBUILD_TIP_TURN=1).
      if (process.env.SDS_NO_REBUILD_TIP_TURN !== "1") {
        const half = rise(e + 1, slot);
        if (half > 0.001) {
          const hT = Math.min(20, Math.trunc(whole(half) * Math.fround(1 / 3) + 3));
          // tip-shock: the half's freeze electric (x1.5) where the tipper's move could be electric, or crouched (x2/3),
          // read where the plain one finds no tip: a Fox's shine tipping a Luigi at D:/Slippi/doubles 20260722T105223
          // f5909, its half of 2.5 at f5913 frozen 4, not 3 (blind at 3.5.0 and 3.7.0, open). 21 Dec 2026
          // (OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a release's body, rebuilt — built";
          // SDS_NO_REBUILD_TIP_SHOCK=1 reads the plain one alone).
          const tipAt = (len) => { const k = e - len + 1; const by = at(k, slot)?.lastHitBy, was = at(k - 1, slot)?.lastHitBy; return k > a && by >= 0 && by < 4 && by !== was && !(rise(k, slot) > 0.001) ? k : -1; };
          const shockBy = (k) => { const by = at(k, slot)?.lastHitBy; return [k, k - 1].some((n) => [["players", String(by)], ["followers", String(by)]].some((h) => { const q = at(n, h); if (!q) return false; const name = h[0] === "followers" ? "Nana" : CHARACTER_NAMES[q.internalCharacterId]; return ELECTRIC_SHOOTERS.includes(q.internalCharacterId) || (name && moveCouldBeElectric(name, q.actionStateId)); })); };
          let k = tipAt(hT);
          if (k < 0 && process.env.SDS_NO_REBUILD_TIP_SHOCK !== "1") {
            const kE = tipAt(Math.min(20, Math.trunc(hT * 1.5))), kC = tipAt(Math.trunc(hT * Math.fround(2 / 3)));
            k = kE >= 0 && shockBy(kE) ? kE : kC;
          }
          if (k >= 0) {
            const h0 = d > 0 ? Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3)) : 0;
            if (h0 >= k - a) for (let m = a; m < k; m++) if (at(m, slot)) ranOut.push([at(m, slot), h0 - (m - a)]);
            for (let m = k; m <= e; m++) if (at(m, slot)) ranOut.push([at(m, slot), e - m + 1]);
          }
        }
      }
      // needle-gone's chain and first, above. needle-hurt's parts here (29 Dec 2026), each switch off alone against the
      // build with all on, and the build against 0047942's (.cache/debug/hitlag-rebuild/count13b.mjs, c20/; fixed against
      // broken, counts/fresh): the build D:/Slippi/2026-10 32/7 against 0/0, D:/Slippi/doubles 202/32 against 0/2, the two
      // fresh broken counts right (20220506T220010 f1168 and 20220529T215334 f6540, a restart to the count the countdown
      // reaches, which the record's fresh test reads and the rebuild cannot show).
      // OTHER: another fighter's hurt inside the run (not a needle's) a restart at its plain freeze -- 20220712T193314
      // f7415, a Captain Falcon's special (345) on needles hit for 9 by players 2 (6), the record 6 5 4 from it --
      // D:/Slippi/doubles 24/5 against 0/0 (SDS_NO_REBUILD_NEEDLE_HURT_OTHER=1).
      // STRUCK: a needle turned to 4 beside an unhurt striker on the frame, its damage taken rising by r, a restart at
      // trunc(r/3 + 3), and every gone segment the run's struck freeze -- 20220529T215334 f6535-6556, a Fox's forward smash
      // (60) on needles every 3 frames, each taking 15 (8) -- D:/Slippi/doubles 117/20 against 0/2 (the two fresh above); nobody else beginning a
      // freeze or hurt, and the striker in strikes() (20220630T005716 f8788-8798, a Ness's shield beside a needle a Marth's
      // attack knocked, would otherwise restart) (SDS_NO_REBUILD_NEEDLE_HURT_STRUCK=1).
      // OWN, FIRST, SHIELDS, HOLD and MATE: what a segment between restarts counts down from. A hurt's (a needle's or
      // another's) its plain freeze; a struck one's its own; a gone one's the run's struck freeze where one stands; on a
      // shield (178-182, or a Fox's or Falco's reflector, 360-369), the run's first needle hurt's plain freeze, a shield's
      // needles freezing alike (20220425T165524, the record 4 at every restart); else the old reading's, the stretch from
      // the last gone needle to the run's end (HOLD; 20260629T190233 f9554-9564, a Fox's up smash on needles freezing 6 and
      // a needle hurt of 4 inside the last); and the first segment the same, but a shield begun beside an attacker who froze
      // afresh with it, unhurt, within 40 keeping the old reading's (MATE; 20260804T210020 f7527-7545, a Jigglypuff's shield
      // and a Falco's down aerial, 6). Each off alone: OWN 62/17 against 2/6 (D:/Slippi/doubles, counts/fresh, fixed
      // against broken; D:/Slippi/2026-10 18/2 against 6/1), FIRST 72/10 and 18/2 against 0/0, SHIELDS 6/1 against 3/5 and
      // 0/0 against 6/1, HOLD 9/2 against 4/8 and 0/0 against 6/1, MATE 3/1 and 0/0 against 0/0. SHIELDS and HOLD off fix
      // more than they break over both sets (9/6 against 6/1, 10/9 against 9/2), and are kept on: the frames they keep
      // right include the old reading's right ones the build broke without them (c19/: 9 counts on D:/Slippi/doubles), and
      // the frames they would gain are right by a freeze the rebuild does not read: a gone needle's on a striker is his own,
      // by his own hitbox's damage, and off them a gone segment reads the hurt's plain freeze, right where the two agree
      // (20220613T184910 f10744-10746, a Samus's up aerial, 68, on needles freezing her 3 and a needle that hurt her for
      // 2.7, 3), or, short of the gap to the next restart, runs out at it (fg below nx - g, nx - k), right where the
      // needles came as fast as his freeze (20261020T155743 f9670-9681, a Luigi's ledge attack, 256, on needles every 3
      // frames, the record 6 5 4, read 15 down with and without the reading). The striker's own hitbox's freeze: not built.
      // Not read: 20250417T210855 f827-832 (players 2), the record 4 3 2 4 3 2, read 6 5 4 3 2 1 (10 down before).
      // Measured and not kept: BOUNCE, a needle turned to 4 counted gone for needle-hurt as a bounce is -- 0/0 against 0/0
      // on every set, deleted: OTHER takes such a hurt, its lastHitBy a Sheik's, as FIRST's first hurt (20220613T184910
      // f10747, needle 90 turned to 4 off a Samus it hurt).
      if (goneHit && process.env.SDS_NO_REBUILD_NEEDLE_CHAIN !== "1") {
        const otherIn = (k) => process.env.SDS_NO_REBUILD_NEEDLE_HURT_OTHER !== "1" && process.env.SDS_NO_REBUILD_NEEDLE_HURT !== "1" && hurt(k, slot) && !noFreeze(k, slot) && !needleHurtAt(k);
        const struckOn = process.env.SDS_NO_REBUILD_NEEDLE_HURT_STRUCK !== "1" && process.env.SDS_NO_REBUILD_NEEDLE_HURT !== "1";
        const struckFreeze = (k) => { if (!struckOn || !at(k, slot) || hurt(k, slot) || !strikes(at(k, slot).actionStateId) || slots.some((o) => o !== slot && (newFreeze(k, o) || rise(k, o) > 0.001))) return 0; for (const it of frames[k]?.items ?? []) {
          const was = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId);
          if (it.typeId === SHEIK_NEEDLE && it.state === 4 && was && was.state !== 4 && (it.damageTaken ?? 0) > (was.damageTaken ?? 0) + 0.001 &&
            Math.hypot(it.positionX - at(k, slot).positionX, it.positionY - (at(k, slot).positionY + 10)) <= 40) return Math.min(20, Math.trunc(whole((it.damageTaken ?? 0) - (was.damageTaken ?? 0)) * Math.fround(1 / 3) + 3));
        } return 0; };
        const gs = []; for (let k = a + 1; k <= e; k++) if (goneAt(k) || needleHurtAt(k) || otherIn(k) || struckFreeze(k)) gs.push(k);
        const h = e - gs[gs.length - 1] + 1;
        const hurtOwn = process.env.SDS_NO_REBUILD_NEEDLE_HURT_OWN !== "1";
        const plainAt = (g) => Math.min(20, Math.trunc(whole(rise(g, slot)) * Math.fround(1 / 3) + 3));
        const shields = (g) => { const t = at(g, slot)?.actionStateId, c = at(g, slot)?.internalCharacterId; return process.env.SDS_NO_REBUILD_NEEDLE_HURT_SHIELDS === "1" || (t >= 178 && t <= 182) || ((c === 1 || c === 22) && t >= 360 && t <= 369); };
        let struck = 0; for (let k = a; k <= e && !struck; k++) struck = struckFreeze(k);
        const bySheik = (g) => { const by = at(g, slot)?.lastHitBy; return by >= 0 && by < 4 && [g, g - 1].some((n) => at(n, ["players", String(by)])?.internalCharacterId === 7); };
        const firstHurt = hurtOwn && process.env.SDS_NO_REBUILD_NEEDLE_HURT_FIRST !== "1" ? gs.find((g) => needleHurtAt(g) || (otherIn(g) && bySheik(g))) : undefined;
        const goneOnly = gs.filter((g) => goneAt(g)), hOld = process.env.SDS_NO_REBUILD_NEEDLE_HURT_HOLD === "1" || !goneOnly.length ? h : e - goneOnly[goneOnly.length - 1] + 1;
        const fOf = (g) => !hurtOwn ? h : needleHurtAt(g) || otherIn(g) ? plainAt(g) : struckFreeze(g) ? struckFreeze(g) : struck ? struck : firstHurt !== undefined && shields(g) ? plainAt(firstHurt) : hOld;
        for (let n = 0; n < gs.length; n++) { const g = gs[n], nx = n + 1 < gs.length ? gs[n + 1] : e + 1, fg = n + 1 < gs.length ? fOf(g) : h; for (let k = g; k < nx; k++) if (at(k, slot)) ranOut.push([at(k, slot), fg >= nx - g ? fg - (k - g) : nx - k]); }
        const shieldMate = process.env.SDS_NO_REBUILD_NEEDLE_HURT_MATE !== "1" && at(a, slot)?.actionStateId >= 178 && at(a, slot)?.actionStateId <= 182 &&
          slots.some((o) => o !== slot && at(a, o) && freshRun(a, o) && !hurt(a, o) && strikes(at(a, o).actionStateId) &&
          Math.hypot(at(a, o).positionX - at(a, slot).positionX, at(a, o).positionY - at(a, slot).positionY) <= 40);
        const h0 = undamaged ? (struckFreeze(a) ? struckFreeze(a) : firstHurt !== undefined && shields(a) && !shieldMate ? plainAt(firstHurt) : hOld) : Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3));
        if (process.env.SDS_NO_REBUILD_NEEDLE_FIRST !== "1") for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), h0 >= gs[0] - a ? h0 - (k - a) : gs[0] - k]);
      }
      // yl-pulse's chain and first, as needle-gone's.
      if (pulseHit && process.env.SDS_NO_REBUILD_YL_PULSE_CHAIN !== "1") {
        const gs = []; for (let k = a + 1; k <= e; k++) if (pulseAt(k)) gs.push(k);
        const h = e - gs[gs.length - 1] + 1;
        for (let n = 0; n < gs.length; n++) { const g = gs[n], nx = n + 1 < gs.length ? gs[n + 1] : e + 1; for (let k = g; k < nx; k++) if (at(k, slot)) ranOut.push([at(k, slot), h >= nx - g ? h - (k - g) : nx - k]); }
        const h0 = undamaged ? h : Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3));
        if (undamaged || h0 >= gs[0] - a) for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), h0 >= gs[0] - a ? h0 - (k - a) : gs[0] - k]);
      }
      // item-damaged's chain and first, as needle-gone's: a fighter striking items again and again inside one freeze --
      // a Samus in her special 354 on two Shy Guys at D:/Slippi/doubles 20221216T175243 f8203-8211, restarted at f8206 by a Shy
      // Guy's turn (item-struck) and at f8209 by both taking damage -- every item-struck or item-damaged frame in the run
      // a restart, the counts before the first the run's first freeze, where the search's latest restart is item-damaged
      // (or item-struck on a frame the item also took damage, above). As first built the search's latest restart alone
      // was read, which broke the counts before it: against the recorded count the chain alone fixed 67 counts and 7 fresh
      // freezes over D:/Slippi/doubles and 3 and 1 over D:/Slippi/2026-10, none broken (count5.mjs, .cache/debug/
      // hitlag-rebuild/c5); as built, with every part below, 460 and 34 over D:/Slippi/doubles and 32 and 3 over
      // D:/Slippi/2026-10, none broken (count12.mjs, c15). Each part off alone against all on, counts/fresh fixed, none
      // broken: each restart's own freeze (OWN) 284/7 and 19/0; the last listed of two items (LAST) 11/0 and 0/0; the
      // nearest partner (MATE) 40/0 and 3/1; the shortest first freeze (SHORTEST) 4/0 and 0/0; a landing before the first
      // restart (LANDED) 46/9 and 15/1, its own freeze (LANDED_OWN) 29/6 and 7/0; a gone needle in the chain (GONE) 4/1
      // and 0/0; a landing after the first (LANDED_IN) 2/0 and 0/0; the mirror (MIRROR) and the spent needle (GONE_ALONE)
      // moved no count on either. 28 Dec 2026 (SDS_NO_REBUILD_ITEM_DAMAGED_CHAIN=1).
      if (damagedHit || goneHit || pulseHit) firstRead.get(slot).add(a);
      if (damagedHit && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_CHAIN !== "1") {
        // Each restart's freeze is the hitlag of the damage the item took (the lander's freeze off his hit's damage,
        // Fighter_procCollResolve's ftCommon_CalcHitlag, fighter.c at decomp 80d9ed0): over every doubles game of
        // D:/Slippi/2026-10, of 350 fresh freezes beside an item taking damage, the nearest fighter's count equal to
        // trunc(r / 3 + 3) on 349 and to its crouched two-thirds on 1 (item-freeze.mjs, .cache/debug/hitlag-rebuild/c7/
        // item-freeze-oct.txt). The last restart's the run's own end; one read off a Shy Guy's turn with no damage taken
        // the run's last freeze, h (SDS_NO_REBUILD_ITEM_DAMAGED_OWN=1 reads h for every one).
        // A needle gone or a Young Link bomb's pulse between them is a restart of the chain too, read as the chain
        // reads a struck item with no damage taken: D:/Slippi/doubles 20220608T235514 f4058-4064, a Pikachu in his 64
        // frozen 3 by a Shy Guy's damage, then a needle gone at f4060 and another struck into its state 4, taking 2, at
        // f4062 -- the record 3 2 3 2 3 2 1; read as the damaged frames alone, 4 3 2 1 3 2 1, the f4060 restart lost
        // (the post-review count, c13/d-3.txt; SDS_NO_REBUILD_ITEM_DAMAGED_GONE=1).
        // A needle gone beside an item that took damage on the frame is a needle spent on that item, which freezes no
        // fighter (the alone test's reason, above): not read as a restart here (the review's scene C;
        // SDS_NO_REBUILD_ITEM_DAMAGED_GONE_ALONE=1).
        const alsoGone = process.env.SDS_NO_REBUILD_ITEM_DAMAGED_GONE !== "1";
        const goneAlone = (k) => process.env.SDS_NO_REBUILD_ITEM_DAMAGED_GONE_ALONE === "1" || !(frames[k - 1]?.items ?? []).some((b) => b.typeId === SHEIK_NEEDLE &&
          (frames[k]?.items ?? []).some((it) => { const was = (frames[k - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId); return it.spawnId !== b.spawnId && was && (it.damageTaken ?? 0) > (was.damageTaken ?? 0) + 0.001 && Math.hypot(it.positionX - b.positionX, it.positionY - b.positionY) <= 20; }));
        const landsHere = (k, o) => o !== slot && hurt(k, o) && !noFreeze(k, o) && (flagByte(at(k, o).stateFlags, 2) & IN_HITLAG) !== 0 && at(k, o)?.lastHitBy === Number(slot[1]) &&
          ((flagByte(at(k, o).stateFlags, 5) & 0x04) !== 0) === (slot[0] === "followers");
        const landFreeze = (k) => { let dl = 0; for (const o of slots) if (landsHere(k, o)) dl = Math.max(dl, rise(k, o)); return Math.min(20, Math.trunc(whole(dl) * Math.fround(1 / 3) + 3)); };
        const gs = []; for (let k = a + 1; k <= e; k++) if (struckAt(k) || damagedAt(k) || (alsoGone && ((goneAt(k) && goneAlone(k)) || pulseAt(k)))) gs.push(k);
        // item-damaged-landed-in: a landing of his own after the first restart is a restart of the chain too, its own
        // plain freeze (the landing branch below reads one before the first alone; the review's scene E, a landing after
        // a gone needle, its counts written over by the gone needle's; SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_IN=1).
        const landedIn = new Set();
        if (process.env.SDS_NO_REBUILD_ITEM_DAMAGED_LANDED !== "1" && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_IN !== "1") {
          for (let k = gs[0] + 1; k <= e; k++) if (!gs.includes(k) && slots.some((o) => landsHere(k, o))) landedIn.add(k);
          gs.push(...landedIn); gs.sort((x, y) => x - y);
        }
        const h = e - gs[gs.length - 1] + 1;
        const own = (g) => { if (landedIn.has(g)) return landFreeze(g); const r = damagedRise(g); return r > 0 && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_OWN !== "1" ? Math.min(20, Math.trunc(r * Math.fround(1 / 3) + 3)) : h; };
        for (let n = 0; n < gs.length; n++) { const g = gs[n], nx = n + 1 < gs.length ? gs[n + 1] : e + 1, fg = n + 1 < gs.length ? own(g) : h; for (let k = g; k < nx; k++) if (at(k, slot)) ranOut.push([at(k, slot), fg >= nx - g ? fg - (k - g) : nx - k]); }
        // The counts before the first: begun on an item's damage, that damage's own freeze where it reaches the first
        // restart; else, begun undamaged, its first freeze running out on the first restart (as ran-out reads one), not
        // the last restart's freeze, which a first hit of another figure does not share (D:/Slippi/doubles
        // 20220620T135402 f7655-7659, a Jigglypuff's aerial frozen 5, then 6 by a Shy Guy: read as the last's, 6 to 2 for
        // 5 to 1, at the review's first count run); begun damaged, its first hit's plain freeze where that reaches it. Where
        // a fighter began a fresh freeze unhurt with him (a shield hit's two), his first freeze is hers, her run's length
        // (D:/Slippi/doubles 20220620T192338 f6826, a Jigglypuff's aerial on a Falco's shield, both frozen 6, then a Shy
        // Guy struck on f6827: read 1 for 6 at the second count run), where she is hurt nowhere in it, a single freeze
        // (20220702T210917 f6513, a Falco frozen 5 beside a Jigglypuff's Shy Guy and hit 5 frames on, his run 12 long).
        const h0 = Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3));
        const fa = damagedRise(a) > 0 && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_OWN !== "1" ? Math.min(20, Math.trunc(damagedRise(a) * Math.fround(1 / 3) + 3)) : 0;
        // The partner the nearest such fighter within 40 of him (as the item tests reach), not the first in slot order:
        // another shield exchange elsewhere on the stage begun on the same frame was taken ahead of his own (the review of
        // 28 Dec 2026, .cache/debug/review-item-damaged/far-mate.mjs, 5 to 2 for 9 to 6).
        const apart = (o) => Math.hypot(at(a, o).positionX - at(a, slot).positionX, at(a, o).positionY - at(a, slot).positionY);
        const mate = [...slots].filter((o) => { if (o === slot || !at(a, o) || !freshRun(a, o) || hurt(a, o) || !(apart(o) <= 40)) return false; for (let k = a + 1; k <= runEnd(a, o); k++) if (hurt(k, o)) return false; return true; }).sort((x, y) => apart(x) - apart(y))[0];
        const fm = mate && process.env.SDS_NO_REBUILD_ITEM_DAMAGED_MATE !== "1" ? runEnd(a, mate) - a + 1 : 0;
        // Where he lands on another fighter before the first item restart -- one hurt there by a hit that freezes, her
        // lastHitBy his, she frozen there by the replay's hitlag bit, inside a freeze of her own or not (landedOn's test,
        // less its fits; the bit since D:/Slippi/doubles 20221218T135349 f6672, a Captain Falcon off-screen taking the glass's 1
        // with her lastHitBy still the Ice Climbers', read as Nana's landing: 3 and 2 for 2 and 1, count run c11, d-0.txt) -- his
        // freeze restarted at that landing too, which the chain does not place, so the counts before the first item restart
        // are left to the other readings (D:/Slippi/doubles 20220702T210917 f6513-6518, a Jigglypuff frozen 7 by a Shy Guy,
        // her aerial landing on a Falco at f6518 and two Shy Guys at f6519 and f6520: read as one freeze running out at
        // f6519, 6 to 2 for 7 to 3, at the count run c9, d-3.txt) -- but for a run begun on an item's damage, whose own
        // freeze reaches the landing, written up to it (20220602T181722 f3324-3325, a Fox frozen 7 by a Shy Guy taking 12,
        // his aerial on a Marth at f3326: left alone, 5 and 4 for 7 and 6, at the count run c10, d-3.txt).
        // SDS_NO_REBUILD_ITEM_DAMAGED_LANDED=1 reads them anyway.
        // His, not his partner climber's: a players slot and a followers slot share the port lastHitBy names, so the
        // victim's x221F_b5 (flags byte 5's 0x04, src/replayFlags.mjs's isLastAttackerSubFighter: set where a Nana's hit
        // was the last) must say which (the review of 28 Dec 2026: a scene of a Nana's item freeze with her Popo landing
        // beside it, .cache/debug/review-item-damaged/nana-popo-landing.mjs, restarted at his landing, 6 for 5 to 3).
        let landedAt = -1;
        if (process.env.SDS_NO_REBUILD_ITEM_DAMAGED_LANDED !== "1") for (let k = a + 1; k < gs[0] && landedAt < 0; k++) if (slots.some((o) => landsHere(k, o))) landedAt = k;
        // And from the landing to the first item restart, the landing's own plain freeze (the hitlag of the damage the
        // fighter he landed on took, the largest of them), where it reaches the restart (landed-own; the same two: f3326-3328
        // and f6518, wrong before the chain and after). SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_OWN=1 leaves them.
        if (landedAt >= 0) {
          // The first freeze up to the landing as before it: its item's own, else a shield partner's (20260804T182904
          // f4153-4156, a Captain Falcon's forward aerial on a Falco's shield and a Shy Guy, both frozen 9, his aerial landing on another fighter
          // at f4157: the item's alone read nothing, 6 to 3 for 9 to 6, count run c11, d-2.txt).
          const f1 = fa >= landedAt - a ? fa : fm >= landedAt - a ? fm : 0;
          if (f1) for (let k = a; k < landedAt; k++) if (at(k, slot)) ranOut.push([at(k, slot), f1 - (k - a)]);
          const fl = landFreeze(landedAt);
          if (process.env.SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_OWN !== "1" && fl >= gs[0] - landedAt) for (let k = landedAt; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), fl - (k - landedAt)]);
        }
        else if (fa < gs[0] - a && fm >= gs[0] - a) { for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), fm - (k - a)]); }
        else if (fa >= gs[0] - a) { for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), fa - (k - a)]); }
        // Ran-out only where the first freeze could be that short: no hit freezes under 2 frames (ftCommon_CalcHitlag's
        // trunc(d / 3 + 3), 3 at 0, two-thirds of it crouched), so a restart on the run's second frame overwrote the
        // first freeze, and the counts before it are left to the other readings (D:/Slippi/doubles 20250425T160216 f1611,
        // a needle gone on a Donkey Kong's ledge attack (257) and another struck a frame on: ran-out read 1 for 5, the chain's one
        // broken count at the own-freeze count run, .cache/debug/hitlag-rebuild/c8/d-1.txt).
        // SDS_NO_REBUILD_ITEM_DAMAGED_SHORTEST=1 reads ran-out whatever the gap.
        else if (undamaged && (gs[0] - a >= 2 || process.env.SDS_NO_REBUILD_ITEM_DAMAGED_SHORTEST === "1")) { for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), gs[0] - k]); }
        else if (undamaged) {}
        else if (h0 >= gs[0] - a) for (let k = a; k < gs[0]; k++) if (at(k, slot)) ranOut.push([at(k, slot), h0 - (k - a)]);
      }
      // tip-early's writes (above): the tip's frame its half's freeze; inside a run, the counts before it as its comment
      // says (a hurt before the tip its own plain freeze down to the tip; else, no restart before it, the run's first freeze).
      if (tipK >= a && at(tipK, slot)) {
        tipWrites.push([at(tipK, slot), tipH]);
        // tip-late's half counting down from the run's first frame to its whole hit, where it reaches it.
        if (tipLateK > a + 1 && tipH >= tipLateK - a) for (let m = a + 1; m < tipLateK; m++) if (at(m, slot)) tipWrites.push([at(m, slot), tipH - (m - a)]);
        let hurtBefore = -Infinity;
        for (let m = a + 1; m < tipK; m++) if (rise(m, slot) > 0.001 && !noFreeze(m, slot)) hurtBefore = m;
        if (hurtBefore > a) {
          const hr = Math.min(20, Math.trunc(whole(rise(hurtBefore, slot)) * Math.fround(1 / 3) + 3));
          if (hr >= tipK - hurtBefore) for (let m = hurtBefore; m < tipK; m++) if (at(m, slot)) ranOut.push([at(m, slot), hr - (m - hurtBefore)]);
        } else if (tipK > a && Math.min(...bounds) === tipK + 1) {
          const p = undamaged ? slots.find((o) => o !== slot && freshRun(a, o) && !hurt(a, o) && runEnd(a, o) >= tipK - 1) : undefined;
          const h0p = Math.min(20, Math.trunc(whole(d) * Math.fround(1 / 3) + 3)), h0e = Math.min(20, Math.trunc(h0p * 1.5));
          const h0 = mayShock(a, slot) && h0e >= tipK - a ? h0e : h0p;
          if (p) { for (let m = a; m < tipK; m++) if (at(m, slot)) ranOut.push([at(m, slot), count(m, p)]); }
          else if (undamaged || fitsLen) { for (let m = a; m < tipK; m++) if (at(m, slot)) ranOut.push([at(m, slot), count(m, slot)]); }
          else if (h0 >= tipK - a) for (let m = a; m < tipK; m++) if (at(m, slot)) ranOut.push([at(m, slot), h0 - (m - a)]);
        }
      }
    }
  }
  for (const post of marks) if (post) post.hitlagRemaining -= 1;
  for (const [post, v] of ranOut) post.hitlagRemaining = v;
  for (const [post, v] of tipWrites) post.hitlagRemaining = v;
  firstCounts(frames, keys, slots, { at, count, rise, hurt, whole, freshRun, runEnd, freezesOut, firstRead });
}

// The first count: a run's counts before its first rebuilt restart, read by value once every reading above has written,
// for five causes that a workflow traced in what the rebuild still reads wrong and an adversarial census kept, each
// graded by the recorded count on the run's first frame and by the posts it writes over the segment (the census
// .cache/debug/residue30/wf/refute/first.mjs, run over every game of D:/Slippi/2026-10 on HEAD 67b7b5a's rebuild,
// first-oct.txt; the verdicts in .cache/debug/residue30/wf/verdicts.txt, "first-extra"). The restarts are read off the
// rebuild as written (a count that does not fall by one inside a run), and so is a partner's count: none of these moves a
// restart, only the counts before the first one, or of a run with none. Every reading is asked of the counts as the
// readings above left them, and the writes made after all are asked, so that none reads another's. Of two on one run the
// first below that fires writes: throw-box, needles-two, first-item, first-partner, run-end (they barely meet: first-item
// and first-partner ask a fighter unhurt on the run's first frame with nobody hurt naming him, throw-box's thrower always
// has his victim hurt naming him, needles-two and throw-box's victim are hurt there, and run-end asks a run with no
// restart). Together, against the recorded count over every game of D:/Slippi/2026-10 under the 3.7 strip, what the
// rebuild still reads wrong went from 2,682 posts, 581 fresh freezes and 766 runs to 2,342, 577 and 662 (count.txt).
// Each writes a freeze L counted down from the run's first frame, only where L reaches the end of the segment
// (a freeze shorter than the bit's run before a restart would have cleared the bit). A run whose first segment a reading
// above reads itself -- the needle, pulse and item-damaged chains (goneHit, pulseHit, damagedHit), and landing-cut's
// restart on a run begun with no damage (landing-cut-undamaged's partner) -- is left to it (firstRead), claimed where the
// reading finds its restart whatever its parts' switches, so that each such switch still gives its old reading back
// (test/rebuilt-fields.test.mjs: item-damaged-own, needle-hurt-struck and landing-cut-undamaged each read otherwise
// without it).
const FIRST_GUARD = [178, 182];
function firstCounts(frames, keys, slots, { at, count, rise, hurt, whole, freshRun, runEnd, freezesOut, firstRead }) {
  const flagged = (k, o) => { const p = at(k, o); return !!p && p.stateFlags != null && (flagByte(p.stateFlags, 2) & IN_HITLAG) !== 0; };
  const restartAt = (k, o) => count(k, o) > 0 && count(k - 1, o) > 0 && count(k, o) !== count(k - 1, o) - 1;
  const bitEnd = (k, o) => { let m = k; while (flagged(m + 1, o)) m++; return m; };
  const clean = (k, o) => { const end = bitEnd(k, o); for (let m = k + 1; m <= end; m++) if (restartAt(m, o)) return false; return true; };
  const apart = (p, q) => Math.hypot(p.positionX - q.positionX, p.positionY - q.positionY);
  const plainOf = (dd) => Math.min(20, Math.trunc(whole(dd) * Math.fround(1 / 3) + 3));
  const port = (o) => Number(o[1]);
  const inThrown = (t) => t >= THROWN[0] && t <= THROWN[1];
  const inThrow = (t) => t >= THROWS[0] && t <= THROWS[1];
  const last = keys[keys.length - 1];
  const writes = [];
  for (const slot of slots) for (const a of keys) {
    if (!freshRun(a, slot) || firstRead.get(slot).has(a)) continue;
    const e = runEnd(a, slot), p = at(a, slot);
    if (!p) continue;
    let j = null;
    for (let k = a + 1; k <= e; k++) if (restartAt(k, slot)) { j = k; break; }
    const segEnd = (j ?? e + 1) - 1;
    const covers = (L) => L > 0 && L >= segEnd - a + 1;
    let L = 0;
    // throw-box: a throw's own hitbox landing on the frame its release lets the thrown fighter go -- she out of Thrown
    // (239-243) there, hurt, her lastHitBy the thrower, he in a throw (219-222) -- freezes her and him alike its own
    // hitbox's plain freeze: the release lands first (Fighter_procAnim) and its damage counts beside the hitbox's, and a
    // freeze is the largest single hit's, not the sum's (ftColl_80076640's x183C_applied; CLAUDE.md, "two hits on one frame
    // show in the freeze", and "on the frame a throw lets go, its release lands first"). Read where his state's disc windows
    // out at his counter give exactly one plain freeze (freezesOut), for the victim and for the thrower's own run. The
    // census (pred FET): 258 fires, every one the recorded count on the run's first frame, 251 already so, 7 newly right,
    // 14 posts fixed and none broken; OUTSTANDING.md 7a records "a release's freeze is not its damage's" as not read, which
    // this is the thrower's-hitbox half of. Against the recorded count (scripts/count-rebuild.mjs --head-file, switch off
    // against on, 30 Dec 2026, .cache/debug/residue30/build/first/count.txt): D:/Slippi/2026-10 14 counts and 1 fresh
    // freeze fixed, none broken, 3 counts still off -- 20261014T173918 f7164-7166, a Jigglypuff's forward throw whose
    // thrower the record freezes 5 on its first frame and 5 again on the next (5 5 4 3), a second freeze not read, written
    // 5 4 3 2 for 6 5 4 3 before; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
    // oct-count.txt, main-count.txt, back-to-back-partner still in): throw-box October 14/1 fixed, 0/0 broken, main 221/10 fixed, 109/0 broken; the main breaks not read. SDS_NO_REBUILD_THROW_BOX=1.
    if (process.env.SDS_NO_REBUILD_THROW_BOX !== "1") {
      let thrower = null;
      if (inThrown(at(a - 1, slot)?.actionStateId) && !inThrown(p.actionStateId) && hurt(a, slot) && p.lastHitBy >= 0 && p.lastHitBy < 4) thrower = slots.find((o) => o[0] === "players" && port(o) === p.lastHitBy) ?? null;
      if (!thrower && inThrow(p.actionStateId) && slots.some((v) => v !== slot && inThrown(at(a - 1, v)?.actionStateId) && at(a, v) && !inThrown(at(a, v).actionStateId) && hurt(a, v) && at(a, v).lastHitBy === port(slot))) thrower = slot;
      if (thrower && at(a, thrower) && inThrow(at(a, thrower).actionStateId)) {
        const z = freezesOut(a, thrower);
        // throw-box-run and throw-box-rise: two tests that the box struck her, found where throw-box broke what
        // 2b33690's look-ahead had right, every such run a Jigglypuff's forward throw (219, counter 10), its one window
        // a 7 (a plain 5) beside a release of 5 (a plain 4; getMoveDamageWindows, getThrowReleaseDamage), the record 4
        // 3 2 1, throw-box writing 5 4 3 2 (the traced runs: 20221220T195427 f8756, 20221228T175757 f5971,
        // 20230107T213315 f9273, 20220422T223815 f5774, 20220424T220930 f1775 and f1912, 20220504T181113 f93,
        // 20221207T194746 f471, 20221223T155529 f7115, 20230112T012159 f5541, 20220413T232542 f1960, 20220529T212128
        // f5455, 20220602T180259 f5442, 20221216T182512 f828, 20210302T193949 f2476, 20220413T231627 f4576,
        // 20220425T003445 f109, 20220601T181416 f3109, 20230114T180642 f6068, 20260805T201905 f1964, 20220809T225848
        // f8174; result.json, .cache/debug/residue30/broken/). throw-box-run: on a run with no restart the count it
        // writes must run out on the run's last frame -- the rebuild's own premise, the bit standing while the freeze
        // counts down and clearing as it runs out, so a first freeze longer than a run nothing restarts is no freeze of
        // it; at 20220424T220930 f1912 a bystander the same box landed on took 5.39 (7 x 0.77, staled) and froze 4, and
        // the thrower's run is 4 3 2 1 with no restart, so the box landed staled and the disc's unstaled 7 is the wrong
        // figure (the stale figure itself not read). Where the run has a restart it asks nothing (the look-ahead stops
        // at the restart, and the write is the only reading of the segment). throw-box-rise: the box landed on her only
        // if the plain freeze of her own rise on the frame reaches the box's -- a frame's freeze is its largest single
        // hit's (ftColl_80076640's x183C_applied, CLAUDE.md, "two hits on one frame show in the freeze"), and a box
        // that struck her whole is part of her rise -- which reads the runs whose rise is the release's 5 alone
        // (4.55-5.00, a plain 4; the 7 arriving some frames later or halved, inferred off the dumps, not off the
        // decomp). Of the three forms the lanes proposed, this pair: the verify censuses kept every fix for
        // throw-box-run (verify-b1, 169 of 169, 104 of 109 breaks removed, none new) and throw-box-rise (verify-b3's
        // TB_RISE, 135 of 135, 36 of 65 removed, none new), where verify-b2's TB4 (the rise above the release and half
        // the window) kept 36 of 36 and removed 32 of 32 on a smaller sample, and verify-b3's TB_ELSE2 (a third fighter
        // the box landed on) lost 2 fixes at 20260714T211158 f7733 with a margin tuned to its sample, and verify-b0's
        // TB_FRESH lost 20261023T214212 f4085. On the 185 games of the 201 runs 2b33690 broke on the main collection
        // (Lfirst/census.mjs, cb-agg.txt), throw-box's 21 fixed posts were all kept under each, and of its 108 broken
        // posts throw-box-run alone removes 104, throw-box-rise alone 48, TB4 alone 68, and the pair all 108, as
        // throw-box-run with TB4 does; the pair is built for its rise test's reading being the game's own freeze rule,
        // with no release figure read. 29 of the 201 runs come out right under it, 2 at 2b33690. The built copy, each
        // switch off against all on (counts): D:/Slippi/2026-10 (scripts/count-rebuild.mjs --head-file, 31 Dec 2026,
        // Lfirst/oct-count.txt) nothing moved by either, throw-box's 14 October fixes kept; the 185 batch games
        // (Lfirst/census-final.mjs, fb-agg.txt) throw-box-run 60 fixed, throw-box-rise 4 (the 44 they share counted
        // under neither), none broken; 234 main games outside the batch, every 15th of the 3,659 the 2b33690 rebuild
        // moved (oos-games.txt, fo-agg.txt), nothing moved; with all four of lane first's switches off, every post of
        // those 419 main games as 2b33690 reads it. SDS_NO_REBUILD_THROW_BOX_RUN=1, SDS_NO_REBUILD_THROW_BOX_RISE=1.
        const vic = thrower === slot ? slots.find((v) => v !== slot && inThrown(at(a - 1, v)?.actionStateId) && at(a, v) && !inThrown(at(a, v).actionStateId) && hurt(a, v) && at(a, v).lastHitBy === port(slot)) : slot;
        const runOk = process.env.SDS_NO_REBUILD_THROW_BOX_RUN === "1" || j != null || z[0] === segEnd - a + 1;
        const riseOk = process.env.SDS_NO_REBUILD_THROW_BOX_RISE === "1" || (vic != null && plainOf(rise(a, vic)) >= z[0]);
        if (z.length === 1 && covers(z[0]) && runOk && riseOk) L = z[0];
      }
    }
    // needles-two: two or more of a Sheik's needles landing on one fighter on one frame -- flying (state 0) on the frame
    // before within 40 of her body's middle (y + 10), gone or turned to 4 on it, she hurt -- freeze her the largest single
    // needle's freeze, not the sum's (ftColl_80076640, as throw-box above): the rise shared out among them, its plain
    // freeze. Plausible, not confirmed: the census (pred FEN2) 10 fires, 10 right, 7 already so, 3 newly right, 7 posts
    // fixed and none broken; n is small, and the needles are taken as equal (a staled one deals less). Against the recorded
    // count: D:/Slippi/2026-10 7 counts fixed, none broken; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
    // oct-count.txt, main-count.txt, back-to-back-partner still in): needles-two October 7/0 fixed, 0/0 broken, main 228/1 fixed, 57/0 broken; the main breaks not read. SDS_NO_REBUILD_NEEDLES_TWO=1.
    if (!L && process.env.SDS_NO_REBUILD_NEEDLES_TWO !== "1" && hurt(a, slot)) {
      const n = (frames[a - 1]?.items ?? []).filter((b) => b.typeId === SHEIK_NEEDLE && b.state === 0 && Math.hypot(b.positionX - p.positionX, b.positionY - (p.positionY + 10)) <= 40 &&
        (() => { const it = (frames[a]?.items ?? []).find((x) => x.spawnId === b.spawnId); return !it || it.state === 4; })()).length;
      // needles-range: needles-two only where the share of the rise each needle is given lies between 1.65 and 3.001 --
      // a needle's 3 (off the disc, NEEDLE_PLAIN_FREEZE above) staled at most to 0.55, the stale queue's floor (1 less
      // src/staleMoves.mjs SLOT_VALUES' 0.45, its STALE_FLOOR), and at most unstaled -- found where needles-two counted
      // a needle that landed elsewhere: two fighters each hurt 3 by one needle each and each counting both
      // (20221203T012551 f183, 20260805T215753 f7891, 20220413T211542 f8991), a needle gone beside a shield frozen
      // afresh or a fighter hurt beside her (20221219T230329 f8109, 20221220T194259 f8829, 20260730T142323 f4896,
      // 20260804T200458 f8301, 20220815T213323 f5693), a needle at the floor (20220327T012202 f631, y 0 about 37 away),
      // one gone at its life's end (20220602T192232 f1585): her rise 3.00, the record 4, plain(1.5) 3 written; and
      // above the range, a Link hurt 17 by another fighter's aerial as the needles struck that fighter (20221220T193558
      // f4469, plain(8.5) 5 for the record's 8) and a rise of three staled needles with two listed (20220413T210225
      // f3413, 7.74, inferred from 7.74/2.58, not counted) (result.json). The upper bound says the rise holds more than
      // the listed needles, the lower that it holds fewer. Of the forms proposed, verify-b3's N2_RANGE kept 141 of 141
      // fixes and removed 21 of 21 breaks, none new; verify-b1's N2MIN (the lower bound alone) 117 of 117 and 30 of 37;
      // verify-b0's N2_FLOOR (fewer needles counted to the floor) 68 of 68; verify-b2's NT_R20 (a needle within 20 of
      // her a frame on) 63 of 63 and 10 of 24; verify-b2's NT_STRUCK (a needle whose damage taken rose) refuted, a
      // struck needle still landing on its striker (20261019T191503 f2692, 20230107T202536 f144); verify-b3's
      // N2_NEAREST refuted, an item hitbox landing on several fighters (20230103T195043 f2268). On the 185 batch games
      // (Lfirst/census.mjs, cb-agg.txt) needles-two's 28 fixed posts were kept under every form, and of its 46 broken
      // posts N2_RANGE removes all 46 (as N2_FLOOR with the upper bound does, and NT_R20 with N2_RANGE), N2MIN and
      // N2_FLOOR 42, NT_R20 24; 24 of the 201 runs come out right under it, 2 at 2b33690. The built copy, each switch
      // off against all on (counts): D:/Slippi/2026-10 (scripts/count-rebuild.mjs --head-file, 31 Dec 2026,
      // Lfirst/oct-count.txt) nothing moved, needles-two's 7 October fixes kept; the 185 batch games (census-final.mjs,
      // fb-agg.txt) 46 fixed, none broken; the 234 out-of-sample games (fo-agg.txt) nothing moved.
      // SDS_NO_REBUILD_NEEDLES_RANGE=1.
      const share = rise(a, slot) / n;
      const inRange = process.env.SDS_NO_REBUILD_NEEDLES_RANGE === "1" || (share >= 1.65 && share <= 3.001);
      if (n >= 2 && inRange && covers(plainOf(share))) L = plainOf(share);
    }
    // first-item: a run begun unhurt, with nobody hurt there naming him and a restart later, whose first frame an item
    // listed on it and the frame before takes damage on within 40 of his body's middle (y + 10): his hitbox met the item,
    // and his first freeze is the plain hitlag of the damage it took (of two or more, the last listed's) -- item-damaged's
    // own write (it/itcoll.c at doldecomp 80d9ed0, its plain write of dmg.x1914; measured there 220 of 221 and 12 of 12),
    // which item-damaged makes only at a restart and its chain's first segment only where the search's latest restart is
    // an item's. Asked with none of item-damaged's tests of the frame (nearest, alone, Blaster): the census asked none.
    // The census (pred FEI): 32 fires, 32 right, 20 already so, 12 newly right, 40 posts fixed and none broken (the
    // first-count side of the hurt lane's cause 6). Against the recorded count: D:/Slippi/2026-10 40 counts fixed, none
    // broken; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
    // oct-count.txt, main-count.txt, back-to-back-partner still in): first-item October 47/1 fixed, 0/0 broken, main 670/8 fixed, 14/0 broken; the main breaks not read. SDS_NO_REBUILD_FIRST_ITEM=1.
    const nobodyNames = () => !hurt(a, slot) && !slots.some((o) => o !== slot && hurt(a, o) && at(a, o)?.lastHitBy === port(slot));
    if (!L && j != null && process.env.SDS_NO_REBUILD_FIRST_ITEM !== "1" && nobodyNames()) {
      let r = 0;
      for (const it of frames[a]?.items ?? []) {
        const b = (frames[a - 1]?.items ?? []).find((x) => x.spawnId === it.spawnId);
        if (b && (it.damageTaken ?? 0) > (b.damageTaken ?? 0) + 0.001 && Math.hypot(it.positionX - p.positionX, it.positionY - (p.positionY + 10)) <= 40) r = it.damageTaken - b.damageTaken;
      }
      if (r > 0 && covers(plainOf(r))) L = plainOf(r);
    }
    // first-partner: a run begun unhurt with a restart later, nobody hurt on its first frame frozen afresh or naming him --
    // a shield hit's attacker, or its shield -- whose first freeze ran-out (above) writes as running out on the restart,
    // read off the fighter frozen with him: the nearest who began a fresh freeze unhurt on the same frame and whose own
    // rebuilt run holds no restart, else the nearest within 40 standing frozen, not afresh and unhurt, in a guard state
    // (178-182; a Yoshi's 341-345) with no restart in his run; his count there is the first freeze (a shield hit freezes
    // its attacker and its shielder alike, Fighter_procCollResolve and ftColl_80076ED8 at doldecomp 80d9ed0, partner-hurt's
    // reading). This is shield-rehit's "partner write on any undamaged run with a restart", measured and not kept, narrowed:
    // the partner's count must be one of his own hitboxes' plain freezes out at the run's first frame (freezesOut), or the
    // fresh partner's, or come from the guard partner -- a partner whose own run is merged reads its whole length, which no
    // hitbox gives (20261001T201141 p0 f7865, 10 for the record's 4; 20261001T213532 p2 f3669, 13 for 7). Extends the first
    // segments shield-rehit, landing-undamaged and inv-refreeze write off a partner to a restart any reading found
    // (result-groups.json: hurt-beside taking the restart ahead of landing-undamaged, 7 cases). The census (pred FEA-fz):
    // 238 fires, 235 right, 159 already so, 76 newly right, 255 posts fixed and none broken; as the wider form stated, 350
    // fires, 101 newly right, 5 first frames and 26 posts broken. Against the recorded count: D:/Slippi/2026-10 255 counts
    // and 4 fresh freezes fixed, 1 fresh freeze broken, 2 counts still off -- 20261014T150320 f2179-2181, a Mario's forward
    // smash on a Fox's shield, both frozen 6, a getup attack hurting both two frames on: the Mario's rebuilt run reads 7
    // down with no restart, its merged length passing as clean and as one of his windows' freezes, the Fox written 7 6 for
    // the record's 6 5 (2 1 before), so the restart no longer reads fresh; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
    // oct-count.txt, main-count.txt, back-to-back-partner still in): first-partner October 267/4 fixed, 7/1 broken, main 4,300/47 fixed, 72/7 broken; the main breaks not read.
    // Measured and not kept: the partner also hurt nowhere in his run after the first frame (as item-damaged's mate asks)
    // -- it reads that case 2 1 again, 1 fresh freeze fixed, but drops 20261025T213217 f8920-8924, 5 counts the partner
    // gave right (count-unhurt.txt beside count.txt). SDS_NO_REBUILD_FIRST_PARTNER=1.
    // first-partner-tip: first-partner not asked where his lastHitBy turns on the run's first frame to a players slot,
    // he unhurt there -- a tip (a hit whose half lands as the freeze runs out) begun his run, so the first freeze is
    // the tip's (tip-early's and the tip readings', above), not a shield's he was never part of: found at
    // 20230107T203602 f8035, the guard partner a Fox's shield on its last frame, count 1, written for the record's 3,
    // and 20260730T163901 f10882, where tip-early's right write was overwritten from an unrelated guard (result.json).
    // verify-b2's FP1 and verify-b3's FP_TIP are this test: every first-partner fix kept (271 of 271 October, 1,263 of
    // 1,263 over verify-b3's sets, 768 over verify-b2's), 9 broken posts removed by verify-b3's FP_TIP (6 by verify-b2's FP1), none new; the lanes' other forms lost
    // fixes (FP_END 10, FP_GUARDATK 5, FP3 37, FP2 7, FP_GUARD_FZ 4). On the 185 batch games (Lfirst/census.mjs,
    // cb-agg.txt) first-partner's 212 fixed posts were all kept and 3 of its 29 broken posts removed; 5 of the 201 runs
    // come out right under it, 2 at 2b33690. The built copy, each switch off against all on (counts): D:/Slippi/2026-10
    // (scripts/count-rebuild.mjs --head-file, 31 Dec 2026, Lfirst/oct-count.txt) 5 counts fixed, none broken
    // (verify-b2's FP1 read October's 5 at 20261001T215420 f3750-3754; the tool lists no fixed post); the 185 batch
    // games (census-final.mjs, fb-agg.txt) 3 fixed, none broken; the 234 out-of-sample games (fo-agg.txt) nothing
    // moved. Together the lane's four switches right 54 of the 201 batch runs, 2 at 2b33690.
    // SDS_NO_REBUILD_FIRST_PARTNER_TIP=1.
    const tipFirst = process.env.SDS_NO_REBUILD_FIRST_PARTNER_TIP !== "1" && p.lastHitBy >= 0 && p.lastHitBy < 4 && at(a - 1, slot)?.lastHitBy !== p.lastHitBy;
    if (!L && j != null && process.env.SDS_NO_REBUILD_FIRST_PARTNER !== "1" && !tipFirst && !hurt(a, slot) && !slots.some((o) => o !== slot && hurt(a, o) && (freshRun(a, o) || at(a, o)?.lastHitBy === port(slot)))) {
      const near = (list) => list.sort((x, y) => apart(at(a, x), p) - apart(at(a, y), p))[0];
      const fresh = near(slots.filter((o) => o !== slot && at(a, o) && freshRun(a, o) && !hurt(a, o) && clean(a, o)));
      const guard = fresh ? undefined : near(slots.filter((o) => {
        const q = at(a, o);
        if (o === slot || !q || !flagged(a, o) || freshRun(a, o) || hurt(a, o) || apart(q, p) > 40) return false;
        const t = q.actionStateId;
        return ((t >= FIRST_GUARD[0] && t <= FIRST_GUARD[1]) || (q.internalCharacterId === YOSHI_INTERNAL && t >= YOSHI_GUARD[0] && t <= YOSHI_GUARD[1])) && clean(a, o);
      }));
      const pL = fresh ? count(a, fresh) : guard ? count(a, guard) : 0;
      if (pL >= j - a && pL > 0 && (guard || freezesOut(a, slot).includes(pL) || freezesOut(a, fresh).includes(pL))) L = pL;
    }
    // run-end: a run still frozen on the replay's last frame is read short -- the look-ahead stops there, so its count is
    // the frames left in the file, not in the freeze. Not a game mechanism: the reading's own edge. Where such a run holds no
    // restart, its first freeze is the plain hitlag of its damage (his rise on its first frame, else the largest of the
    // fighters frozen afresh beside him), counted down from its first frame. The census (pred FEEND): 10 fires, 10 right,
    // 2 already so, 8 newly right, 24 posts fixed and none broken; not recorded in OUTSTANDING.md. Against the recorded
    // count: D:/Slippi/2026-10 24 counts fixed, none broken; merged with the day's other readings, each off against all on (counts/fresh freezes; .cache/debug/residue30/merge/
    // oct-count.txt, main-count.txt, back-to-back-partner still in): run-end October 24/0 fixed, 0/0 broken, main 431/0 fixed, 0/0 broken; the main breaks not read. SDS_NO_REBUILD_RUN_END=1.
    if (!L && j == null && e === last && process.env.SDS_NO_REBUILD_RUN_END !== "1") {
      let dd = rise(a, slot);
      if (!(dd > 0.001)) { dd = 0; for (const o of slots) if (o !== slot && freshRun(a, o) && rise(a, o) > dd) dd = rise(a, o); }
      if (dd > 0.001 && covers(plainOf(dd))) L = plainOf(dd);
    }
    if (L) writes.push([slot, a, segEnd, L]);
  }
  for (const [slot, a, segEnd, L] of writes) for (let m = a; m <= segEnd; m++) if (at(m, slot)) at(m, slot).hitlagRemaining = L - (m - a);
}

// An item's owner, rebuilt for a replay too old to record it (the Item Update's "Owner", 3.6.0, SPEC.md at 3a85ce8).
//
// An item a fighter makes is first listed as its maker's: its kind names the character (ITEM_KIND_MAKER, the decomp's
// It_Kind enum), and where two fighters are that character, the one whose post on that frame or the one before shows a
// move that makes an item (ITEM_MAKING_MOVES), the nearer where both or neither do. A kind no character makes -- a
// stage's own -- is owned by nobody, -1. Measured over the first 40 games of D:/Slippi/2026-10: right on the first
// listing of 2,580 of 2,582 items (1,219 with one such fighter, 1,204 of 1,206 with two, 157 of 157 stage items), and
// carried, on 196,177 of 196,397 later listings; the 215 others a reflection or a catch, which hands the item over
// (.cache/debug/hitlag-rebuild/owner.mjs, owner-change.mjs). See OUTSTANDING.md 7a, "A freeze count and an item's
// owner rebuilt for an older replay — built".
export const ITEM_KIND_MAKER = (() => {
  const m = {
    48: "Mario", 49: "Dr. Mario", 50: "Kirby", 51: "Kirby", 53: "Kirby", 54: "Fox", 55: "Falco", 56: "Fox", 57: "Falco", 58: "Link",
    59: "Young Link", 60: "Link", 61: "Young Link", 62: "Link", 63: "Young Link", 64: "Link", 65: "Young Link", 74: "Fox", 75: "Falco",
    76: "Link", 77: "Young Link", 78: "Ness", 79: "Sheik", 80: "Sheik", 81: "Pikachu", 82: "Pichu", 83: "Mario", 84: "Dr. Mario", 85: "Sheik",
    86: "Yoshi", 87: "Yoshi", 88: "Yoshi", 89: "Pikachu", 90: "Pikachu", 91: "Pichu", 92: "Pichu", 97: "Sheik", 98: "Peach", 99: "Peach",
    100: "Bowser", 101: "Ness", 102: "Ness", 103: "Peach", 104: "Peach", 105: "Luigi", 106: "Ice Climbers", 107: "Ice Climbers", 108: "Zelda",
    109: "Zelda", 110: "Mewtwo", 111: "Peach", 112: "Mewtwo", 113: "Ice Climbers", 123: "Young Link", 124: "Mr. Game & Watch",
  };
  for (let k = 66; k <= 73; k++) m[k] = "Ness";
  for (let k = 93; k <= 96; k++) m[k] = "Samus";
  for (let k = 114; k <= 122; k++) m[k] = "Mr. Game & Watch";
  for (let k = 130; k <= 157; k++) m[k] = "Kirby";
  return m;
})();

// The moves, by moveIdOf's id, in which a fighter makes an item: moved here from src/resolveAttacker.mjs, which reads it
// for makesItemIn, on 15 Dec 2026, unchanged.
export const ITEM_MAKING_MOVES = {
  Bowser: [18],
  "Dr. Mario": [18],
  Falco: [18, 19, 21, 54, 55, 56],
  Fox: [18, 19, 21, 54, 55, 56],
  "Ice Climbers": [2, 10, 12, 14, 15, 16, 17, 18, 19, 20, 21, 51, 52, 53, 54, 56, 61, 62],
  Kirby: [19, 20, 22, 23, 26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 37, 40, 41, 42, 43, 44],
  Link: [18, 19, 21],
  Luigi: [18],
  Mario: [18, 19],
  Mewtwo: [18, 21, 53],
  "Mr. Game & Watch": [2, 6, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 50],
  Ness: [18, 19, 20],
  Peach: [6, 7, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 53, 62],
  Pichu: [18, 21],
  Pikachu: [12, 13, 16, 17, 18, 20, 21],
  Samus: [18, 19, 21],
  Sheik: [18, 19, 20],
  Yoshi: [18, 20, 21],
  "Young Link": [18, 19, 21],
  Zelda: [19],
};

const COMMON_ITEM_LIMIT = 48;
// A Fox's or Falco's shine (moveIdOf's 21) is in ITEM_MAKING_MOVES, which the resolver's makesItemIn reads, but makes no
// item: on a shot's first listing beside two Foxes, one firing and one shining, it tied them and the nearer took the
// shot (D:/Slippi/doubles 20260716T181506 f6357, a Blaster shot of P1's rebuilt as P3's, who stood in his air shine, 365,
// as near). Passed over by the first listing alone (SDS_NO_REBUILD_SHINE=1 counts it again).
const SHINE_MAKES_NONE = new Set(["Fox", "Falco"]);
const SHINE_MOVE = 21;
const NOBODY = -1;

/**
 * Sets item.owner on every listed item of a replay that carries none, from its maker on its first listing (above).
 * `players` the Game Start's. Leaves a replay that records owners untouched, and a common item -- a Bob-omb, a Beam
 * Sword -- without one unless a Peach pulled it (pull-common, below): who else holds it is not read here.
 */
export function rebuildItemOwners(frames, players) {
  if (!frames) return frames;
  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  for (const k of keys) for (const it of frames[k]?.items ?? []) if (it.owner !== undefined) return frames;
  const picked = new Map((players ?? []).map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (post, i) => (post ? characters.getCharacterInfo(selectIdOnFrame(post, picked.get(i)))?.name ?? null : null);
  const making = (name, post) => {
    const move = post ? moveIdOf(name, post.actionStateId) : null;
    if (move != null && SHINE_MAKES_NONE.has(name) && move === SHINE_MOVE && process.env.SDS_NO_REBUILD_SHINE !== "1") return false;
    return move != null && !!ITEM_MAKING_MOVES[name]?.includes(move);
  };
  const owners = new Map();
  for (const k of keys) {
    for (const it of frames[k]?.items ?? []) {
      if (!owners.has(it.spawnId)) owners.set(it.spawnId, pillarBoltOwner(frames, k, it, owners) ?? firstOwner(frames, k, it, picked, nameOn, making));
      let owner = owners.get(it.spawnId);
      const thrown = THROWN_KINDS.has(it.typeId);
      const common = it.typeId < COMMON_ITEM_LIMIT;
      if (common && it.typeId === MR_SATURN && owner !== undefined && process.env.SDS_NO_REBUILD_PULL_COMMON !== "1") {
        const before = frames[k - 1]?.items?.find((x) => x.spawnId === it.spawnId);
        if (before?.state === MR_SATURN_THROWN && it.state !== MR_SATURN_THROWN && !HAND_STATES[MR_SATURN].includes(it.state)) owners.set(it.spawnId, (owner = NOBODY));
        const catcher = catcherOf(frames, k, it, picked);
        if (catcher != null) owners.set(it.spawnId, (owner = catcher));
      }
      if (!common && owner !== undefined && owner !== NOBODY && (!thrown || process.env.SDS_NO_REBUILD_THROWN_REFLECT !== "1") && process.env.SDS_NO_REBUILD_REFLECT !== "1") {
        const reflector = reflectorOf(frames, k, it, owner, picked, nameOn, thrown);
        if (reflector != null) owners.set(it.spawnId, (owner = reflector));
      }
      if (owner !== undefined && THROWN_KINDS.has(it.typeId) && process.env.SDS_NO_REBUILD_CATCH !== "1") {
        const catcher = catcherOf(frames, k, it, picked);
        if (catcher != null) owners.set(it.spawnId, (owner = catcher));
      }
      if (owner !== undefined && owner !== NOBODY && (it.typeId === PK_THUNDER_HEAD || PK_THUNDER_TRAIL.has(it.typeId)) && process.env.SDS_NO_REBUILD_PKT_HIT_OUT !== "1") {
        const st = frames[k].players?.[owner]?.post?.actionStateId;
        if (st >= DAMAGE_FIRST && st <= DAMAGE_LAST) { it.owner = NOBODY; continue; }
      }
      if (owner !== undefined && owner !== NOBODY && PK_THUNDER_TRAIL.has(it.typeId) && process.env.SDS_NO_REBUILD_PKT_TRAIL !== "1") {
        const head = (frames[k].items ?? []).some((h) => h.typeId === PK_THUNDER_HEAD && (owners.get(h.spawnId) ?? owner) === owner);
        if (!head) { it.owner = NOBODY; continue; }
      }
      if (owner !== undefined) it.owner = owner;
    }
  }
  return frames;
}

// A Ness's PK Thunder trail (70-73) listed on a frame its head (69) is not is recorded owned by nobody: the head gone a
// frame before the trail, the trail's last listing -1 on 100 of 100 such listings over D:/Slippi/2026-10, 2026-11 and
// 2026-12 (the head listed beside it on 9,726 others, 12 of them -1, a Ness hit out of the move with the head still
// out; not read) (.cache/debug/hitlag-rebuild/pkt-head.mjs). SDS_NO_REBUILD_PKT_TRAIL=1 keeps the Ness.
const PK_THUNDER_HEAD = 69;
// And every piece, head and trail, listed on a frame its Ness stands in a damage state (75-91), hit out of the move:
// owned by nobody on that one listing, the pieces gone on the next (D:/Slippi/2026-10 20261029T215414 f2366, 363 to
// 86, and 20261029T220106 f5621, 363 to 88; 14 listings; .cache/debug/hitlag-rebuild/owner-check-still-new.txt).
// SDS_NO_REBUILD_PKT_HIT_OUT=1 keeps the Ness.
const DAMAGE_FIRST = 75;
const DAMAGE_LAST = 91;
const PK_THUNDER_TRAIL = new Set([70, 71, 72, 73]);

// A reflection hands a shot to its reflector (ftColl_CreateReflectHit; the owner the replay records changes on the frame
// the item is turned, its velocity reversed the frame after): a fighter other than its owner within REFLECT_REACH of it,
// in a state that reflects -- a powershield (GuardReflect, a Yoshi's 345), a Fox's or Falco's shine, a Mario's cape or a
// Dr. Mario's sheet -- where its x velocity changes sign on the frame or the next. Read off the 3.6+ replays' own owner
// changes: D:/Slippi/2026-10, .cache/debug/hitlag-rebuild/reflect-census.mjs. A Ness's bat, a Mewtwo's Confusion and a
// Zelda's Nayru's Love, which reflect, are not read; a catch is (catcherOf, below). Not read for a stage's item, owned
// by nobody.
// The kinds a fighter holds and throws -- a Link's or Young Link's bomb, a Peach's turnip -- bounce off a shield and are
// knocked back by a hitbox, turning their velocity beside a fighter as often as a reflection does: asked as the shots
// are, 475 more wrong listings than right over D:/Slippi/2026-10. They are read where the reflection shows on the frame
// itself -- the turn from the frame before to this one, the item's state unchanged (a turnip that hits and drops, 2 to 1,
// or has just left the hand, 4 to 2, is no reflection) -- and the reflector stands in a state the reflection enters:
// GuardReflect, a cape, or a Fox's or Falco's shine's Hit, 362 or 367, not its Start or Loop, whose hitbox knocks a
// turnip back (THROWN_REFLECT_STATES). Listings gained and lost against not reading them, 16 Dec 2026
// (.cache/debug/hitlag-rebuild/thrown-diff.mjs, cape-why.mjs): D:/Slippi/2026-10 176 and 0, 2026-11 116 and 0, 2026-12
// 104 and 0, D:/Slippi/doubles 2,198 and 0 (32 items there, 2 in each newer set), every listing of an item read against
// the owner the replay records. SDS_NO_REBUILD_THROWN_REFLECT=1 leaves them unread.
const THROWN_KINDS = new Set([58, 59, 99]);
// A catch or a pickup hands such an item to the fighter who takes it (it_802742F4 for a pickup; a catch read off the
// replays' owner changes): it comes back into a hand -- a bomb's state 0, a turnip's 0 or 4, the hand states
// src/staleMoves.mjs reads (BOMB_HELD_STATE, HELD_ITEM_STATES) -- from out of one, and is owned by the nearest fighter.
const HAND_STATES = { 58: [0], 59: [0], 99: [0, 4], 7: [4] };
function catcherOf(frames, k, it, picked) {
  const before = frames[k - 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const hand = HAND_STATES[it.typeId];
  if (!before || !hand.includes(it.state) || hand.includes(before.state)) return null;
  // A fighter in LightGet (92), the ground pickup, takes it ahead of a nearer one: a Young Link who had just dropped his
  // bomb stood nearer it than the Captain Falcon who picked it up (D:/Slippi/2026-10 20261014T162939 f2700, 6.5 against
  // 12.9), the rebuild keeping the bomb his for the rest of its life. SDS_NO_REBUILD_PICKUP_STATE=1 takes the nearest.
  const pickup = process.env.SDS_NO_REBUILD_PICKUP_STATE !== "1";
  let best = null, bestRank = Infinity;
  for (const i of picked.keys()) {
    for (const post of [frames[k]?.players?.[i]?.post, frames[k]?.followers?.[i]?.post]) {
      if (!post) continue;
      const far = Math.hypot(post.positionX - it.positionX, post.positionY - it.positionY);
      const rank = (pickup && post.actionStateId === LIGHT_GET && far <= pickupReach() ? 0 : 1e6) + far;
      if (rank < bestRank) (best = i), (bestRank = rank);
    }
  }
  return best;
}
const LIGHT_GET = 92;
// A fighter in LightGet within 30 of a bomb or turnip takes it ahead of a nearer one. It was 25 until
// 20260629T220158 f46: a Peach in LightGet 27 from a turnip moving into her hand (its state 1 to 4), a Marth
// in 244 at 10 given it, the record naming the Peach, one blind 3.5 answer wrong at f105 for it
// (OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built"; SDS_NO_REBUILD_PICKUP_30=1 gives the 25 back).
const pickupReach = () => (process.env.SDS_NO_REBUILD_PICKUP_30 === "1" ? 25 : 30);
const REFLECT_REACH = 25;
const GUARD_REFLECT = 182;
const SHINE_HIT = new Set([362, 367]);
const GROUND_JOLTS = new Set([90, 92]);
const REFLECT_STATES = {
  Fox: [360, 369], Falco: [360, 369], Mario: [345, 346], "Dr. Mario": [345, 346], Yoshi: [345, 345],
};
// A thrown kind reflected only in a state the reflection itself enters, a Fox's or Falco's shine's Hit, 362 or 367
// (their Start and Loop's hitbox knocks a turnip back unreflected), a cape, or a powershield.
const THROWN_REFLECT_STATES = { Fox: [362, 367], Falco: [362, 367], Mario: [345, 346], "Dr. Mario": [345, 346], Yoshi: [345] };
function reflectorOf(frames, k, it, owner, picked, nameOn, thrown = false) {
  const before = frames[k - 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const after = frames[k + 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const turns = (a, b) => a && b && a.velocityX !== 0 && b.velocityX !== 0 && Math.sign(a.velocityX) !== Math.sign(b.velocityX);
  // A thrown kind falling straight down, its x velocity 0 on both frames, turns in y as a cape reflects it: two Young
  // Link bombs beside a Mario in his aerial cape (346), the recorded owner turning to him as y went from -0.15 to 0.20
  // and from -0.69 to 0.74 (D:/Slippi/2026-10 20261014T152110 f546, 20261014T153721 f2378). Read for a thrown kind
  // alone, in its THROWN_REFLECT_STATES; SDS_NO_REBUILD_VERTICAL_REFLECT=1 leaves it unread.
  const turnsUp = (a, b) => thrown && process.env.SDS_NO_REBUILD_VERTICAL_REFLECT !== "1" && a && b && a.velocityX === 0 && b.velocityX === 0 && a.velocityY < 0 && b.velocityY > 0;
  // still-reflect, 18 Dec 2026: a Pikachu's ground jolt (90) is listed with no velocity, so no turn shows; its owner
  // changed as a Falco's shine entered its Hit, 361 to 362, beside it (D:/Slippi/2026-10 20261029T230055 f2894). A
  // ground jolt, a Pikachu's or a Pichu's (90, 92), with no x velocity on either frame, is read where a Fox or Falco
  // enters 362 or 367 on the frame. Asked of every shot with no x velocity, it lost 126 listings for its 29 over
  // D:/Slippi/2026-10 (an air jolt, 89, beside the same shine among them; .cache/debug/hitlag-rebuild/refl-diff-new.txt).
  // SDS_NO_REBUILD_STILL_REFLECT=1 leaves it unread.
  // Measured and rejected the same day, over D:/Slippi/2026-10, listings gained and lost against not reading them
  // (switch-diff.mjs, refl-diff-new.txt): a shot's last listing, with no frame after to show the turn, handed to a
  // reflector in its state beside it -- two Falco lasers beside a powershield and two needles beside a shine Hit or a
  // cape had been named so (20261008T115152 f2004, 20261007T181921 f10692, 20261012T172602 f8715, 20261020T172208 f103)
  // -- 5 and 117; and the turn a frame on read only beside a powershield, a shine's or a cape's reflection taken on the
  // turn's own frame as five needles and a boomerang showed it (20261009T161932 f3647 and four more), 5 and 34.
  const stillOn = !thrown && GROUND_JOLTS.has(it.typeId) && process.env.SDS_NO_REBUILD_STILL_REFLECT !== "1";
  const onFrame = turns(before, it), nextFrame = !thrown && turns(it, after);
  const still = stillOn && before && before.velocityX === 0 && it.velocityX === 0;
  // Measured and rejected, 20 Dec 2026: guard-entry -- a laser's last listing, no frame after to show its turn, handed to
  // a fighter who entered GuardReflect on the frame (D:/Slippi/doubles 20260720T174441 f0, a Falco's laser powershielded
  // by a Samus entering 182 there, recorded hers, its landing on the Falco a frame on; open blind at 3.5.0, its owner
  // rebuilt the Falco's). Against not reading it (switch-diff.mjs, whose "default" column is the switch set): over
  // D:/Slippi/2026-10 3 listings right and 6 wrong, over D:/Slippi/doubles 20 right and 17 wrong before the run was
  // stopped (guard-entry-oct.txt, guard-entry-main.txt). The laser's distance across from the fighter nearly parts them
  // (guard-dist.mjs): every listing it got right but two within 7 of him, every one it got wrong but one 7 or more away --
  // a powershield's reflection reaching only so far, a guess; the bound is fitted to these 46, not read off the disc.
  if (thrown ? !(onFrame || turnsUp(before, it)) || before.state !== it.state : !onFrame && !nextFrame && !still) return null;
  let best = null, bestFar = Infinity;
  for (const i of picked.keys()) {
    if (i === owner) continue;
    for (const [group, post] of [["players", frames[k]?.players?.[i]?.post], ["followers", frames[k]?.followers?.[i]?.post]]) {
      if (!post) continue;
      const st = post.actionStateId, who = nameOn(post, i), range = REFLECT_STATES[who];
      const reflecting = thrown ? THROWN_REFLECT_STATES[who]?.includes(st) : range && st >= range[0] && st <= range[1];
      if (st !== GUARD_REFLECT && !reflecting) continue;
      if (!thrown && !onFrame && !nextFrame) {
        const enteredHit = SHINE_HIT.has(st) && (who === "Fox" || who === "Falco") && !SHINE_HIT.has(frames[k - 1]?.[group]?.[i]?.post?.actionStateId);
        if (!enteredHit) continue;
      }
      const far = Math.hypot(post.positionX - it.positionX, post.positionY - it.positionY);
      if (far <= REFLECT_REACH && far < bestFar) (best = i), (bestFar = far);
    }
  }
  return best;
}

// A PK Fire pillar (67) is made by its bolt (66) as the bolt lands, and the game gives it the bolt's owner, a reflector's
// where the bolt was reflected: D:/Slippi/doubles 20250412T210003 f5153, a Ness's bolt powershielded by a Fox, the pillar
// recorded the Fox's, its six landings on the Fox's teammate his, read by the kind as the Ness's (blind at 3.5.0, six
// hits wrong; OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built"). The pillar takes the owner of
// the nearest bolt listed on the frame before its first listing, or on it. SDS_NO_REBUILD_PILLAR_BOLT=1 reads the kind.
function pillarBoltOwner(frames, k, it, owners) {
  if (it.typeId !== PK_FIRE_PILLAR || process.env.SDS_NO_REBUILD_PILLAR_BOLT === "1") return undefined;
  for (const u of [k - 1, k]) {
    let best, bestFar = Infinity;
    for (const b of frames[u]?.items ?? []) {
      if (b.typeId !== PK_FIRE_BOLT || !owners.has(b.spawnId)) continue;
      const far = Math.hypot(b.positionX - it.positionX, b.positionY - it.positionY);
      if (far < bestFar) (best = owners.get(b.spawnId)), (bestFar = far);
    }
    if (best !== undefined) return best;
  }
  return undefined;
}
const PK_FIRE_BOLT = 66;
// A Fox's and a Falco's laser, made on the Blaster's shot frame; not the gun (75), listed from the Blaster's start.
const BLASTER_LASERS = new Set([54, 55]);
// A Blaster's shot is first listed in state 0; a throw's shot in state 1 (three listings over the main collection, a Fox's
// up or back throw beside a Fox in his Blaster at its shot frame, given to the Blaster before this test).
const BLASTER_SHOT_STATE = 0;
const PK_FIRE_PILLAR = 67;

// pull-common: a common item a Peach pulls from the ground (her 352, SpecialLw's pull; ftPe_SpecialLw makes a turnip or,
// by chance, a Mr. Saturn, a Bob-omb or a Beam Sword in her hand) is first listed hers. Every common item first listed
// over D:/Slippi/doubles, 23 (12 Mr. Saturns, 7 Beam Swords, 4 Bob-ombs), was recorded the Peach's, she in 352 on its
// first listing (.cache/debug/hitlag-rebuild/common-census.mjs, common-main.txt); D:/Slippi/2026-10 lists none. Read
// off the record, not the decomp's item code; D:/Slippi/doubles 20260626T183249 f4328, a pulled Beam Sword left with no
// owner, open blind at 3.5.0. A common item with no Peach pulling beside it is left without one, as before.
// SDS_NO_REBUILD_PULL_COMMON=1 leaves every common item without one. 22 Dec 2026 (OUTSTANDING.md 7a, "A Peach's pulled
// item owned by her, rebuilt — built").
const PEACH_PULL = 352;
function pullerOf(frames, k, it, picked, nameOn) {
  if (process.env.SDS_NO_REBUILD_PULL_COMMON === "1") return undefined;
  let best, bestFar = Infinity;
  for (const i of picked.keys()) for (const u of [k, k - 1]) {
    const post = frames[u]?.players?.[i]?.post;
    if (!post || post.actionStateId !== PEACH_PULL || nameOn(post, i) !== "Peach") continue;
    const far = Math.hypot(post.positionX - it.positionX, post.positionY - it.positionY);
    if (far < bestFar) (best = i), (bestFar = far);
  }
  return best;
}
// A Mr. Saturn (7) thrown (its state 5) and landed is owned by nobody from its landing -- 5 into 1 or 11 on 5 of 5 such
// turns over D:/Slippi/doubles -- and by the fighter who takes it back into the hand (its 4), as a bomb or turnip is
// (catcherOf): a Mario's and a Falco's LightGet and a Jigglypuff's 342 there (common-main.txt). A Bob-omb's and a Beam
// Sword's recorded owner never changed there; neither is read. SDS_NO_REBUILD_PULL_COMMON=1 turns these off with it.
const MR_SATURN = 7;
const MR_SATURN_THROWN = 5;

function firstOwner(frames, k, it, picked, nameOn, making) {
  if (it.typeId < COMMON_ITEM_LIMIT) return pullerOf(frames, k, it, picked, nameOn);
  const maker = ITEM_KIND_MAKER[it.typeId];
  if (!maker) return NOBODY;
  const fighters = [...picked.keys()].filter((i) => nameOn(frames[k]?.players?.[i]?.post, i) === maker);
  if (fighters.length === 0) return NOBODY;
  const firing = (i) => [k, k - 1].some((u) => making(maker, frames[u]?.players?.[i]?.post) || making(maker, frames[u]?.followers?.[i]?.post));
  // shot-frame: of two Foxes or Falcos firing their Blaster, the one whose Loop stands at its shot frame on the frame
  // the laser is first listed, or one short of it on the frame before (blasterFiresOn, src/staleMoves.mjs), made it:
  // two Falcos in 345 side by side, the laser 0.5 from one's feet in y and 12.8 from the other's, the other at its shot
  // frame, 8, the record naming him (D:/Slippi/doubles 20260712T171527 f-16, and 20260803T165148 f1257 by x, 18.0
  // against 19.8; blind at 3.5.0, two hits wrong; OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built").
  // SDS_NO_REBUILD_SHOT_FRAME=1 leaves it to the nearer.
  const shotOn = (i) => process.env.SDS_NO_REBUILD_SHOT_FRAME !== "1" && BLASTER_LASERS.has(it.typeId) && it.state === BLASTER_SHOT_STATE && !!BLASTER_SHOT_FRAMES[maker] &&
    (blasterFiresOn(maker, frames[k]?.players?.[i]?.post, true) || blasterFiresOn(maker, frames[k - 1]?.players?.[i]?.post, false));
  const far = (i) => Math.hypot(frames[k].players[i].post.positionX - it.positionX, frames[k].players[i].post.positionY - it.positionY);
  fighters.sort((a, b) => (firing(a) ? 0 : 1) - (firing(b) ? 0 : 1) || (shotOn(a) ? 0 : 1) - (shotOn(b) ? 0 : 1) || far(a) - far(b));
  return fighters[0];
}
