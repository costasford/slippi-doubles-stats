// Where the rebuilt stale-move table is off, and what it missed.
//
// src/staleMoves.mjs pushes a move when it sees the damage it dealt land. A hit's damage is its
// hitbox's whole damage times ft_80089118's factor, so where the hitbox is known the damage says what
// the factor was. The window out on the attacker's counter gives the hitbox (getMoveDamageWindows,
// lined up frame for frame by scripts/probe-window-damage.mjs). This takes every labelled hit whose
// victim froze fresh, not held or thrown, with the record's attacker the only other fighter freezing
// fresh, not hit themselves and not shielding, not a smash (its charge unknown), the windows out on
// the counter all one damage; and asks whether that damage at either of the table's factors (now, and
// before the attack's own first push) is the damage taken. Where it is not, it finds the factor that
// is -- 1 less a sum of slot values, to float precision -- and walks back over the attacker's earlier
// freezes in a state of the same move id, since the last KO, to say what each one landed on: a fighter
// who took damage on the frame, a fighter who froze with none in a shield state, one who froze with
// none outside a shield, or nobody frozen beside them at all. A special whose hitbox's damage the game
// writes as it runs is asked at every figure its hitbox can carry (runtimeFigures, below); a Link's or Young Link's
// down aerial re-made after its bounce at its re-made figures (probe-dair-rearm), and a hit on a fighter caught on its
// frame halved (probe-caught-half), since 13 Nov 2026.
//
// Measured over every scoreable replay (11 Oct 2026; .cache/probe-stale-misses.txt): the table gave
// the damage on 85,972 of 86,953 hits, 98.87%, too stale on 623 and too fresh on 254. Shield hits do
// not push, as ftColl_80076CBC says: where the move had hit a shield in the 600 frames before, the
// table that never pushes them gave the damage on 7,003 of 7,123. Read character by character, the
// misses were Donkey Kong's 8.6% and Marth's 3.6% of their hits against 0.1-1% for the rest (replays
// 1700-2100), and, with five of the pushes below in, Kirby's 10.9% over every scoreable replay; and
// traced hit by hit (createStaleMoves' trace hook, each push beside the attack-instance record) they
// were six pushes the game makes and the table did not: a phantom's half; the second of two hits on
// one frame; Donkey Kong's cargo throws; each Dancing Blade swing after the first, a new attack; a
// laser that freezes its victim, fired on the frame it hits; and the release of a fighter held or
// caught by a command grab -- a Kirby's spit, a Falcon's or Ganondorf's up special -- whose damage
// lands with no freeze. With the six (src/staleMoves.mjs, "Pushes the replay does not name"): 86,414
// of 86,953, 99.38%, the misses 877 to 435, and the "unseen landings" columns, which count a
// phantom's half or a second hit since the attacker's last KO, show where they were before.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-stale-misses.mjs [--from N --limit N] [--list [--only <character>]] [folder]
import "./lib/plain-env.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveDamageWindows, windowFrame } from "../src/framedata.mjs";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import { animRewritten, attackerByInstance, climberMadeFactors, dairRearm, damageWindowsMadeFor, plainItemFigures, resolveAttacker, throwFiresNow, windowMadeFactor } from "../src/resolveAttacker.mjs";
// making-time, as the resolver reads it (SDS_NO_MAKING_TIME=1 turns it off in both).
const makingTimeProbe = process.env.SDS_NO_MAKING_TIME !== "1";
import { createStaleMoves, heldChargeScale, moveIdOf, releaseOn, WEAPON_ITEM_TYPES } from "../src/staleMoves.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";
import { windowCounter } from "../src/scriptClock.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const LIST = args.includes("--list");
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--only"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
// The table's own second hits, by frame (probe-named-two, below), from its trace: the pushes its second-hit rule and
// its second-shot block make after the victim loop, booked to nobody, each carrying what it pushed (`second`). Made
// with keepKeys, so that slotsBefore gives each slot's key (the by-design reading, below).
const secondsOn = new Map();
// The table's item bookings, by frame and victim (probe-item-booked, below).
const itemBooked = new Map();
const staleMoves = createStaleMoves(resolveAttacker, {
  keepKeys: true,
  trace: (e) => {
    if (e.victim !== null && /^projectile type \d+ spawned/.test(e.what ?? "")) itemBooked.set(`${e.frame}:${e.group}${e.victim}`, e.attacker);
    if (e.victim !== null || !/^a second hit/.test(e.what ?? "")) return;
    if (!e.second) throw new Error(`a second hit with no push named: ${e.what}`);
    if (!secondsOn.has(e.frame)) secondsOn.set(e.frame, []);
    secondsOn.get(e.frame).push(e);
  },
});

const SMASH_MOVE_IDS = [10, 11, 12];
// The specials whose hitbox's damage the game writes as they run, so that the window's figure is not what lands, read
// as the resolver's exact damage reads them (computedSpecialDamages in src/resolveAttacker.mjs at a40dab2, its figures
// read off the disc by scripts/read-fighter-attributes.mjs): the hit is asked at every figure the hitbox can carry.
// Donkey Kong's Giant Punch, its base and 2 a swing up to 10 swings (ext_attr +0x2C, +0x30) *(read since 11 Nov 2026 as
// the game writes it, the frame-17 12 staled and cut to an integer plus 2 a swing, asked at the factor tested, the full
// releases at their script's own figure: punchAt, the resolver's punchFigures; OUTSTANDING.md 7a, "The Giant Punch's
// cached figure -- built")*; Marth's Shield Breaker short of a full charge, 7 and 5 a step, four steps (+0x0, +0x4,
// +0x8; ftmarsspecialn.c rewrites the release's hitboxes by ftColl_8007ABD0); Jigglypuff's Rollout, trunc(3 x (2 + its
// speed)), its speed read on the hit's frame and the one before (+0x80, +0x84); Luigi's Green Missile in flight, a
// whole 5 + 0.2333 a charge frame, 5 to 26; and since 11 Nov 2026 Yoshi's Egg Roll, (s32)(3 x (1.5 + |speed|)), at
// least 1, in its two rolling loops, where the frame before was one of them -- its own Anim writes it, before the
// frame's collisions (computedSpecialDamages' EGG_ROLL_STATES; OUTSTANDING.md 7a, "Yoshi's Egg Roll in the computed
// specials -- built"). And one the resolver does not read: Roy's Flare Blade short of a full charge, 6 and 5 a step,
// seven steps -- Marth's function (Roy's motion state table, ftemblem.c, is Marth's callbacks entry for entry;
// CHARGE_RELEASE_STATES in src/framedata.mjs), his ext_attr +0x0, +0x4 and +0x8 read off PlFe.dat at Marth's offsets by
// a scratch copy of scripts/read-fighter-attributes.mjs (.cache/debug/stale-residue/read-roy.mjs, 11 Nov 2026), which
// does not print them.
// ~~Not read here, nor by the resolver: Luigi's Cyclone landed or lifted into the other state keeps that state's
// hitboxes (ftluigispeciallw.c at doldecomp 2f8eab8: both transitions pass Ft_MF_SkipHit with Ft_MF_UpdateCmd), which
// src/framedata.mjs's ENTRY_CARRIED_HITBOX_STATES does not hold, so its hits at the other state's figure stay misses
// here (OUTSTANDING.md 7a, "The stale table's own residue, classified").~~ *Read since (11 Nov 2026): the Cyclone in
// ENTRY_CARRIED_HITBOX_STATES, and a carried run's windows read here, each its maker's, as exact damage reads them
// (damageWindowsMadeFor; OUTSTANDING.md 7a, "Luigi's Cyclone carried, read per window -- built").*
// Measured (11 Nov 2026, at a40dab2 without and with this, over every native-record game of both collections, 1,500
// games: .cache/debug/stale-residue/run-probe.sh into probe-before/ and probe-after/): of the 110,450 hits read, 183 are
// such a special; the hits no factor gives the damage of went 137 to 86 -- 45 Marth Shield Breakers, 4 Giant Punches and
// 2 Flare Blades -- those at the table's factor 110,028 to 110,078, and the too-stale misses 188 to 189, the 51st a
// miss of the table's the window's 7 hid (the second set's walk 104 f6087, a Marth's part-charged 12 landing at 0.92
// where the table has 0.91); the too-fresh 97 as they were. 48 of the 86 are the Cyclone's.
const ROLLOUT_STATES = [346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363];
const GREEN_MISSILE_DAMAGES = [...new Set([...Array(92).keys()].map((n) => Math.trunc(Math.fround(5 + Math.fround(n * Math.fround(0.23333333432674408))))))];
const PUNCH_FIRST_FIGURE = { 372: 12, 377: 12 };
// A Ness's charged yo-yo release, 344 and 347 (src/lingeringHitbox.mjs's YOYO_RELEASES), re-figures its slot as it
// begins: its damage staled, scaled by its charge, passed on as a whole number and staled again (YoyoApplyDamage, read
// there off the decomp; the resolver's lingering-slot rule's 4.55 = 5 x 0.91). The charge is not counted here: every whole
// number from uncharged to fully charged (yoyoDamageMul x CHARGE_UNIT, 1.3671) is a figure, and the window's own for a release not re-figured (probe-yoyo, 4 Dec 2026;
// SDS_NO_PROBE_YOYO=1 reads the window's figure alone again).
const YOYO_RELEASES = [344, 347];
const YOYO_FULL = Math.fround(Math.fround(350 * Math.fround(0.0039059999398887157)));
const yoyoAt = (D, f) => { const lo = Math.trunc(Math.fround(D * f)); const hi = Math.trunc(Math.fround(Math.fround(D * f) * YOYO_FULL)); return [...new Set([D, ...[...Array(hi - lo + 1).keys()].map((n) => lo + n)])]; };
const punchAt = (state, f) => [...Array(11).keys()].map((n) => Math.trunc(Math.fround(PUNCH_FIRST_FIGURE[state] * f)) + 2 * n);
// Whether the victim was caught on the hit's frame by a fighter the hit knocked loose (probeCaughtHalf, below): exactly
// one fighter, neither her nor the attacker, in Catch or CatchDash on the frame before (or a Captain Falcon's or
// Ganondorf's up special), and in a damage state unhurt on the frame.
function caughtOnFrame(F, k, idxs, v, truth, name) {
  const catchers = idxs.filter((j) => {
    if (j === v || j === truth) return false;
    const now = F[k]?.players?.[j]?.post;
    const was = F[k - 1]?.players?.[j]?.post;
    if (!now || !was || hitDamage(now, was) > 0.001) return false;
    const caught = CATCH_STATES.includes(was.actionStateId) || !!DIVE_CATCHERS[name(F[k - 1], j)]?.includes(was.actionStateId);
    return caught && now.actionStateId >= DAMAGE_STATES[0] && now.actionStateId <= DAMAGE_STATES[1];
  });
  return catchers.length === 1;
}
function runtimeFigures(who, state, moveId, D, posts) {
  if (who === "Ness" && YOYO_RELEASES.includes(state) && process.env.SDS_NO_PROBE_YOYO !== "1") return { yoyo: D };
  if (who === "Luigi" && (state === 351 || state === 352) && D === 10) return GREEN_MISSILE_DAMAGES;
  // Yoshi's Egg Roll, as the resolver reads it since 11 Nov 2026 (computedSpecialDamages' EGG_ROLL_STATES).
  if (who === "Yoshi" && (state === 357 || state === 362) && process.env.SDS_NO_EGG_ROLL !== "1" && (posts[1]?.actionStateId === 357 || posts[1]?.actionStateId === 362)) {
    const speed = (post) => Math.abs((post?.actionStateId === 362 ? post?.selfInducedSpeeds?.airX : post?.selfInducedSpeeds?.groundX) ?? 0);
    return [...new Set(posts.filter(Boolean).map((post) => Math.max(1, Math.trunc(Math.fround(3 * Math.fround(1.5 + speed(post)))))))];
  }
  if (moveId !== 18) return null;
  // Donkey Kong's Giant Punch as the resolver reads it since 11 Nov 2026 (punchFigures): asked at the factor tested.
  if (who === "Donkey Kong" && process.env.SDS_NO_PUNCH_CACHE !== "1" && (state === 373 || state === 378)) return null;
  if (who === "Donkey Kong") return PUNCH_FIRST_FIGURE[state] != null && process.env.SDS_NO_PUNCH_CACHE !== "1" ? { punch: state } : [...Array(11).keys()].map((n) => D + 2 * n);
  if (who === "Marth" && D === 7) return [7, 12, 17, 22];
  if (who === "Roy" && D === 6) return [6, 11, 16, 21, 26, 31, 36];
  if (who === "Jigglypuff" && ROLLOUT_STATES.includes(state)) {
    const speed = (post) => Math.abs((post?.selfInducedSpeeds?.groundX || post?.selfInducedSpeeds?.airX) ?? 0);
    return [...new Set(posts.filter(Boolean).map((post) => Math.max(1, Math.trunc(3 * (2 + speed(post))))))];
  }
  return null;
}
const SLOTS = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01];
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const GUARD = (s) => s >= 0xb2 && s <= 0xb6;
const DEAD = (s) => s >= 0 && s <= 10;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
// Every factor a table can give: 1 less the sum of any subset of the slot values (to float32, as
// ft_80089118 subtracts them one at a time; the order does not change a sum of hundredths enough to
// matter at this tolerance).
const FACTORS = new Set();
for (let mask = 0; mask < 512; mask++) {
  let f = 1;
  for (let i = 0; i < 9; i++) if (mask & (1 << i)) f -= SLOTS[i];
  FACTORS.add(Math.round(f * 100) / 100);
}
const TIGHT = 0.006;
// Two hits summed, read off the victim's freeze (SDS_NO_PROBE_TWO_HIT=1 turns it off; the merge session's order of 12
// Nov 2026, the stale table's residue's P3 -- 29 rows the probe called "no factor" because it had no freeze test). The
// game freezes a victim by the frame's largest whole damage (ftColl_80076640's x183C_applied, ftCommon_CalcHitlag:
// floor(d/3 + 3), x1.5 for an electric credit, two thirds crouched, capped at 20), so a fresh freeze no single hit of
// her damage gives, but a smaller whole damage does, is two hits -- the reading of the stale table's twoHitBeside
// (B''), read both ways (a staled hit lands a hair under its whole number). Such a hit is graded against both: the
// credited window's figure A at a factor, and the rest, B, a whole hit (1 to 30) at a stale factor, the larger whole
// part of A and B giving her freeze. A at the table's factor is a hit the table gives; otherwise unread -- a share at
// another factor is no miss, the second hit being unnamed (some share fits at most factors where A at the table's does
// not: main walk 2127 f3312, 28 of them). The other hit is not named: a shot, a needle, an item or another fighter's --
// the 29 rows' were lasers, needles, throw shots and a bomb (OUTSTANDING.md 7a, "The stale table's own residue,
// classified", P3).
const probeTwoHit = process.env.SDS_NO_PROBE_TWO_HIT !== "1";
// A hit two hits dealt, the other named by the table's own push (SDS_NO_PROBE_NAMED_TWO=1 turns it off; the merge
// session's P3 of 12 Nov 2026, OUTSTANDING.md 7a, "The probe names a second hit by the table's own push -- built").
// Where one hit of the window at the table's factors does not give the damage, the probe asks the pushes the table made
// on the frame after its victim loop (its second-hit rule's and its second-shot block's, booked to nobody, read off its
// trace's `second` field): a shot gone from the list on the frame, its item on the frame before within
// VANISHED_PROJECTILE_RADIUS (60) of this victim and of no other fighter hurt on the frame credited to somebody other
// than its owner -- the second-shot block's own test held to one victim -- at its figures and factors as exact damage
// reads an item on its plain path (the resolver's plainItemFigures; a kind exact damage reads another way, a bomb, a
// boomerang, a PK Fire pillar, an explosion, is left unnamed). A fighter's second hit is not asked: the probe takes
// only a hit whose record's attacker is the one fighter frozen afresh beside the victim, and the second-hit rule pushes
// only for a fighter frozen afresh. The named sum is graded, never searched: the credited figure at the table's two
// factors plus each named figure at its own, to TIGHT, and the victim's freeze the largest whole part's (freezeGives,
// read both ways, as the two-hit grading reads it) -- "the table's factors give the damage" only where both hold; a
// named sum that fits by the damage but not the freeze, or does not fit, stays a miss on a line of its own, and is not
// handed to the two-hit grading's unnamed share (which fits at most factors) -- unless every named sum falls short of
// her damage, no single factor gives it, and a hit the game refuses to push stands beside her (below). The reading's
// census over every native-record game (.cache/debug/p3-precision/code/code-sum.txt, on bce8e29, 12 Nov 2026, before
// F1, G2, V1 and S3) found the victim's bookings on a graded hit's frame one on every one of 110,450, so they name
// nothing -- inferred, not measured, to hold on the trees since. And those hits, ungraded by design (the merge
// session's rule of 13 Nov 2026: on a line of their own with their reason, never counted as the table's being right
// nor dropped from the hits read): plStale_UpdateStaleMovesFromItem (pl/plstale.c at 2f8eab8) pushes no attack id 1
// and no (move, instance) pair already among its owner's ten slots, so no push names them. A hit no single factor
// gives, beside one, is counted under "by design" with its path and its reason, and its sum at the refused hit's own
// figure, where it has a plain one, printed beside and never graded into it. Netted over every native-record game of
// both collections (.cache/debug/p3-precision/net/, the listing copy psm-netted.mjs off and on, on 9547948 with this
// change): of 110,450 hits 18 had a named push, 17 fitting, the sum and the freeze -- 13 the unnamed share had passed
// and 4 no factor -- and the 18th, second-set 95 f11344, short by a second up-throw shot the game refuses to push, by
// design; none fits by the sum and not the freeze; 6 by design, P3's six (4 a pair the queue holds, 2 attack id 1); 4
// of the 17 fit by the electric reading alone, each a Fox's Shine, its 5 electric off the disc and the hit the record
// credits.
const probeNamedTwo = process.env.SDS_NO_PROBE_NAMED_TWO !== "1";
// A Link's or Young Link's down aerial after it bounces (probe-dair-rearm; SDS_NO_PROBE_DAIR_REARM=1 turns it off, and
// the resolver's SDS_NO_DAIR_REARM=1 with it; the merge session's P4, 13 Nov 2026, OUTSTANDING.md 7a, "The probe reads
// a re-made down aerial and a hit on a fighter caught on its frame -- built"): lwOnHit clears its hitboxes as it lands,
// and lwOnAnim re-makes them thirty animation frames on at ext_attr figures off the disc -- a Link's 6, 8, 8, a Young
// Link's 8, 9, 9 -- staled as the queue stands when they are made (ftColl_8007ABD0, ft_80089228), the bounce's own push
// in it (doldecomp 2f8eab8; 2e, "A Link's down aerial, cleared as it lands and re-made thirty frames on"). The script's
// window the probe read, 19, is not what landed: main walk 1759 f330, a Link's re-made 8 at 0.91, 7.28, and f1475, 8 at
// 0.86, 6.88, "no factor" (P4). Read as exact damage reads it (the resolver's dairRearm, exported for this): its
// figures, all of them, at the table's factor on the hit's frame -- the re-make's frame's factor, his slots unchanged
// between, on ~~all 14~~ *13 of the 14* re-made hits the probe reads over the native-record games (the pairs' build
// review, .cache/debug/pairs-build/verify/review-probe/remake-factor.mjs, remake-main.txt, remake-second.txt) *-- the
// 14th, the second set's walk 141 f2611, re-made on the hit's own frame, his counter put back from 70 to 60, so the
// re-make's frame and the hit's are one, its factor 0.90, which the script, reading the re-make's frame off the
// counter, printed as CHANGED (the merge session's review of the pairs, P45-R3;
// .cache/debug/pairs-build/verify/review-probe/remake-second.txt, its 141 f2611 line, at the hit 0.90)* -- never the
// factor before the attack's own push; a bounced dair whose re-made hitboxes are not out is skipped, as a window with
// no single damage is.
const probeDairRearm = process.env.SDS_NO_PROBE_DAIR_REARM !== "1" && process.env.SDS_NO_DAIR_REARM !== "1";
// A fighter caught and struck on one frame (probe-caught-half; SDS_NO_PROBE_CAUGHT_HALF=1 turns it off; the merge
// session's P5): Fighter_procGrabColl (proc priority 12) runs before Fighter_procAttackColl (13), so a fighter caught
// on the frame is held when the frame's hits land, and a third fighter's hit on her is halved (inlineB3, ftCommonData
// x128, 0.5 off the disc); a frame's damage on her of 6 or more after the halving, none of it the holder's (x1838 at or
// above ftCommonData x3C0, inlineB1), knocks him loose unhurt into a damage state (ftCo_8008EC90 -> ftCo_800DE2F0) --
// doldecomp 2f8eab8, read by the P4/P5 reader and skeptic and the pairs' build review. Neither of her posts shows a
// capture state, so the held filter let the hit through, graded whole: main walk 1846 f5842, a Sheik's 13 at 0.96
// halved, 6.24, a Marth's Catch knocked loose; 2135 f4860, a Samus's 14 at 0.96 halved, 6.72, a Captain Falcon's dive
// knocked loose (P5). Read: exactly one fighter, neither her nor the record's attacker, in Catch or CatchDash on the
// frame before, or a Captain Falcon's or Ganondorf's up special (353, 354), and in a damage state (75-91) unhurt on the
// frame -- the credited hit's figures then graded halved. Not halved, though the game halves them too: the other hits'
// parts in a named sum, the refused hits' figures, and the two-hit share's other part, whose freeze tests also read the
// crouch a caught victim does not resolve in -- latent, the two caught hits the probe reads agreeing at the single fit
// (the review). The command grabs halve the same way and are not read (none in the residue).
const probeCaughtHalf = process.env.SDS_NO_PROBE_CAUGHT_HALF !== "1";
// probe-ice-half (6 Dec 2026; OUTSTANDING.md 7a, "The November set's stale rows, read"; SDS_NO_PROBE_ICE_HALF=1 turns
// it off): a hit on a fighter in DamageIce (325) on the frame before graded halved -- inlineB3 multiplies a fighter's
// hit, and ftColl_80077C60 an item's, by ftCommonData x714, 0.5 off PlCo.dat, for a victim in ftCo_MS_DamageIce
// (7a, "Every hit on a fighter in DamageIce is halved, read"). 20261124T102916 f7385: a Sheik's neutral aerial's 14 at
// 1.00 on an iced Falco, 7.00, graded "10 at 0.7" without it.
const probeIceHalf = process.env.SDS_NO_PROBE_ICE_HALF !== "1";
// probe-ylink-pass (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built";
// SDS_NO_PROBE_YLINK_PASS=1 turns it off): probeNamedTwo's unpushed hits take a Young Link's bomb (59) exploding
// (state 5) on a frame one of its explosion's three passes makes a new hit list, its listing's lifetimer 79, 76 or 73
// -- the resolver's bombExplosionSpent note: every one of 2,085 explosion hits by the record falls on those (read 8 Nov
// 2026, OUTSTANDING.md 2e) -- as having landed: its explosion neither leaves the list nor freezes, so none of the
// three signs read it. 20261014T152647 f3679 (the second set): a Young Link's forward aerial, 12 at 1.00, and his
// own bomb's third pass, 2, released in no move, took a Mario together, 14.00, read as no factor.
const probeYlinkPass = process.env.SDS_NO_PROBE_YLINK_PASS !== "1";
const YLINK_BOMB_PASS_TIMERS = new Set([79, 76, 73]);
// probe-item-booked (7 Dec 2026; OUTSTANDING.md 7a, "The last open stale rows, read -- built"; SDS_NO_PROBE_ITEM_BOOKED=1
// turns it off): a hit the stale table books to an item of the record's attacker is passed over, not graded at his
// body's window. The probe takes the attacker's fresh freeze for his body's landing on her; the table asks its
// projectile pick beside a fresh freeze only where it reads that freeze as another landing of his -- on a fighter
// beside her (stale-melee-shot), on a shield (stale-shield-shot), or on his own shield (stale-guard-not-landing) --
// so there her hit was his item's and his window is the wrong figure. 20261116T211741 f5125 (the November set): two
// Ice Climbers on one team, P1's Popo in his Ice Shot (342, counter 17, its window 15-20 a 9): his block (106) took
// his teammate P0's Popo for 5.00, and his 9 and the block together took P0's Nana for 14.00, freezing him 6,
// floor(9/3 + 3); the probe graded the 5 at the 9 and found no factor.
const probeItemBooked = process.env.SDS_NO_PROBE_ITEM_BOOKED !== "1";
// probe-other-call (7 Dec 2026; the same section; SDS_NO_PROBE_OTHER_CALL=1 turns it off): a hit no factor gives,
// where another fighter or Nana -- not the credited attacker, not the victim -- wrote a call on the frame (her field
// turned or her count changed, ftColl_800763C0, written beside a push only) and did not freeze afresh (no landing of
// her body), and nobody but the victim was hurt on the frame: an item of hers landed on the victim, which the
// probe cannot sum where it is not listed. Printed by design, never counted right. 20261117T231751 f145 (the November
// set): a Marth's forward aerial, 10 at 1.00, and a Blizzard puff of the victim's own teammate Nana, made and spent
// inside the frame, never listed, her field 0 to 21, took a Donkey Kong together, 11.00.
const probeOtherCall = process.env.SDS_NO_PROBE_OTHER_CALL !== "1";
// probe-victim-shield (7 Dec 2026; the same section; SDS_NO_PROBE_VICTIM_SHIELD=1 turns it off): a hit on a victim
// in a guard state (GUARD, 178-182) on the frame is passed over: her fresh freeze is a shield hit's (ftColl_80076CBC,
// which deals no damage), so the damage beside it came from a hit that did not freeze her -- a tip's half landing as
// another freeze ran out -- and is no whole hit of the window. Main Game_20260709T194119 f3908: a Marth's up tilt's
// second window hit a Fox's shield, GuardSetOff and a freeze of 5 on both, as the first window's tip landed its half,
// 8 x 0.93 x 0.5 = 3.72 (read 6 Dec 2026, "The November set's stale rows, read", its last paragraph).
const probeVictimShield = process.env.SDS_NO_PROBE_VICTIM_SHIELD !== "1";
const DAMAGE_ICE = 325;
// A smash graded at its charge (probe-smash; SDS_NO_PROBE_SMASH=1 passes smashes over again, as the probe did until
// 4 Dec 2026, "its charge unknown"): its window's damage scaled by the charge the stale table's heldChargeScale counts
// off the replay -- the longest run of the attacker's counter held still outside hitlag in the state, less one, capped
// at the charge's frames, as the resolver's smashChargeMultiplier counts it -- then staled, each step in float32 as
// ftColl_8007ABD0 does it (game-charge, src/framedata.mjs). A miss here is the factor or the charge read wrong; the
// list says which charge was read. The improvements plan, item 3 of "Research and accuracy".
const probeSmash = process.env.SDS_NO_PROBE_SMASH !== "1";
// A window of two or more damages out on the counter graded at every one (probe-two-figure; SDS_NO_PROBE_TWO_FIGURE=1
// passes it over again): the hit is one of its hitboxes, so the factor agrees where some figure at it gives the damage,
// as a special's runtime figures are graded. A special whose figures are written as it runs, with two windows out, is
// still passed over (counted). The same item of the plan.
const probeTwoFigure = process.env.SDS_NO_PROBE_TWO_FIGURE !== "1";
const CATCH_STATES = [212, 214];
const DIVE_CATCHERS = { "Captain Falcon": [353, 354], Ganondorf: [353, 354] };
const DAMAGE_STATES = [75, 91];
const VANISHED_PROJECTILE_RADIUS = 60; // the stale table's own (src/staleMoves.mjs), kept here by hand
// The props, never the projectile that hit, as the resolver's isProp has them (src/resolveAttacker.mjs PROP_ITEMS and
// HOOKSHOT_ITEMS: Mario's cape, Dr. Mario's sheet, Peach's Toad, Ness's bat and yo-yo, the Links' hookshots), and the
// Sheik's needle (SHEIK_NEEDLE_ITEM there), kept here by hand.
const PROP_TYPES = new Set([83, 84, 104, 101, 102, 62, 63]);
const SHEIK_NEEDLE_ITEM = 79;
const hitlagOfWhole = (d, electric, crouched) => {
  const scaled = Math.trunc(Math.trunc(d * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));
  return Math.min(20, crouched ? Math.trunc(scaled * (2 / 3)) : scaled);
};
const freezeGives = (d, h, crouched) => hitlagOfWhole(d, false, crouched) === h || hitlagOfWhole(d, true, crouched) === h;
const wholes = (x) => [...new Set([Math.trunc(x - 0.001), Math.trunc(x), Math.trunc(x + 0.001)])];
const frozenAsTwo = (D, h, crouched) => {
  const ds = wholes(D);
  if (ds.some((d) => freezeGives(d, h, crouched))) return false;
  for (let d = 0; d < Math.max(...ds); d++) if (freezeGives(d, h, crouched)) return true;
  return false;
};

// Landings of this attacker's the table cannot see, over the frames before a hit back to their last
// KO: a phantom's half (a fighter's damage the record credits to them, landing with no fresh freeze),
// and a second hit (the attacker froze fresh beside a fighter who froze fresh with damage the record
// credits to somebody else).
function unseenLandings(F, k, attacker, idxs, P) {
  let phantoms = 0;
  let seconds = 0;
  for (let t = k - 1; t > k - 1800; t--) {
    const a = P(F[t], attacker);
    const aw = P(F[t - 1], attacker);
    if (!a || !aw || DEAD(a.actionStateId)) break;
    for (const j of idxs) {
      if (j === attacker) continue;
      const n = P(F[t], j);
      const w = P(F[t - 1], j);
      if (!n || !w || !(hitDamage(n, w) > 0.001)) continue;
      const credited = attackerByInstance(F, t, j, idxs);
      if (!fresh(n, w) && credited === attacker) phantoms++;
      if (fresh(n, w) && credited !== attacker && fresh(a, aw) && !(hitDamage(a, aw) > 0.001)) seconds++;
    }
  }
  return { phantoms, seconds };
}

const tally = new Map();
const bump = (key, n = 1) => tally.set(key, (tally.get(key) ?? 0) + n);
const lines = [];
let games = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  secondsOn.clear();
  itemBooked.clear();
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, chars).get(j))?.name;
  const P = (fr, j) => fr?.players?.[j]?.post;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = P(F[k], v);
      const was = P(F[k - 1], v);
      if (!now || !was || !fresh(now, was)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v || !idxs.includes(truth)) continue;
      const freezing = idxs.filter((j) => j !== v && fresh(P(F[k], j), P(F[k - 1], j)));
      if (freezing.length !== 1 || freezing[0] !== truth) continue;
      const aNow = P(F[k], truth);
      const aWas = P(F[k - 1], truth);
      if (hitDamage(aNow, aWas) > 0.001 || GUARD(aNow.actionStateId)) continue;
      const who = name(F[k], truth);
      const state = aNow.actionStateId;
      const moveId = moveIdOf(who, state);
      const smash = SMASH_MOVE_IDS.includes(moveId);
      if (moveId == null || moveId === 1 || (smash && !probeSmash)) continue;
      // A down aerial re-made after its bounce (probeDairRearm, above): its figures, or null where it is no such dair.
      const rearm = probeDairRearm ? dairRearm(F, k, k, truth, who, aNow.actionStateCounter) : null;
      if (rearm && !rearm.length) continue;
      // A carried run's windows, each its maker's, as exact damage reads them (damageWindowsMadeFor; Luigi's Cyclone).
      const windows = rearm ? null : damageWindowsMadeFor(F, k, truth, who, state) ?? getMoveDamageWindows(who, state);
      if (!rearm && !windows) continue;
      // The script's own clock where one is put on the post (script-clock, src/scriptClock.mjs), as the rules read it.
      const wc = windowCounter(aNow) ?? 0;
      const out = rearm ? [] : [...new Set(windows.windows.filter((w) => windowFrame(who, state, wc, windows.totalFrames) >= w.start && windowFrame(who, state, wc, windows.totalFrames) <= w.end).map((w) => w.damage))];
      if (!rearm && (out.length === 0 || (out.length > 1 && !probeTwoFigure))) continue;
      const D = rearm ? rearm[0] : out[0];
      const runtime = rearm ? null : runtimeFigures(who, state, moveId, D, [aNow, aWas]);
      if (runtime && out.length > 1) {
        bump("passed over: a special whose damage is written as it runs, with two or more windows out");
        continue;
      }
      // The window's figures (every one where two or more are out, probe-two-figure), a smash's scaled by its charge
      // (probe-smash), each in float32.
      const scale = smash && !rearm ? heldChargeScale(F, k, "players", truth, who, state) : 1;
      const base = (rearm ? [] : out).map((d) => (scale === 1 ? d : Math.fround(d * scale)));
      // A Giant Punch's figures depend on the factor itself (punchAt); the rest are fixed.
      const figuresAt = (f) => rearm ?? (runtime?.punch != null ? punchAt(runtime.punch, f) : runtime?.yoyo != null ? yoyoAt(runtime.yoyo, f) : runtime ?? base);
      const figures = rearm ?? (runtime?.punch != null ? punchAt(runtime.punch, 1) : runtime?.yoyo != null ? yoyoAt(runtime.yoyo, 1) : runtime ?? base);
      // A figure at a factor as it landed: halved on a fighter caught on the hit's frame (probeCaughtHalf, above).
      if (probeVictimShield && GUARD(now.actionStateId)) {
        bump("passed over: the victim froze on her shield, the damage beside it no whole hit");
        continue;
      }
      // probe-item-booked (above): the table's booking read off the table built through the frame.
      if (probeItemBooked) {
        staleMoves.bookedOn(F, k, idxs, chars, v);
        if (itemBooked.get(`${k}:players${v}`) === truth) {
          bump("passed over: the table books an item of the attacker's on her, not his body's landing");
          continue;
        }
      }
      const iced = probeIceHalf && was.actionStateId === DAMAGE_ICE;
      const caught = (probeCaughtHalf && caughtOnFrame(F, k, idxs, v, truth, name)) || iced;
      const staled = (d, f) => (caught ? Math.fround(Math.fround(d * f) * 0.5) : Math.fround(d * f));
      const fitsAt = (f) => figuresAt(f).some((d) => Math.abs(staled(d, f) - dealt) <= TIGHT);
      const factors = rearm
        ? [staleMoves.factor(F, k, idxs, chars, truth, moveId)].filter((f) => f != null)
        : [
            staleMoves.factor(F, k, idxs, chars, truth, moveId),
            staleMoves.factor(F, k, idxs, chars, truth, moveId, { beforeOwnAttack: true, stateFrame: k }),
          ].filter((f) => f != null);
      if (!factors.length) continue;
      // A Popo's window at its made factor too, where Nana pushed between its making and the landing, as exact damage
      // asks it (climber-made; the resolver's climberMadeFactors, exported for this; SDS_NO_CLIMBER_MADE=1 turns both
      // off; OUTSTANDING.md 7a, "A climber's hit staled when its hitbox was made -- built"). The probe grades a players
      // slot's hit alone, so a Nana's is not read here.
      // Under making-time (the resolver's; SDS_NO_MAKING_TIME=1 turns both off) the window's own making-time factors
      // in the pair's place, climber-made's among them (windowMadeFactor); a figure written as the move runs
      // (runtimeFigures), a hitbox an Anim rewrites (animRewritten) or a re-made down aerial's on the pair still (not
      // read), as the resolver reads them.
      const madeFs = makingTimeProbe && !rearm && !runtime && !animRewritten(who, state) ? windows.windows.filter((w) => windowFrame(who, state, wc, windows.totalFrames) >= w.start && windowFrame(who, state, wc, windows.totalFrames) <= w.end && out.includes(w.damage)).map((w) => windowMadeFactor(staleMoves, F, k, k, truth, "players", who, state, wc, w, windows.totalFrames, idxs, chars, moveId)) : null;
      if (madeFs?.length && madeFs.every((f) => f != null)) factors.splice(0, factors.length, ...new Set(madeFs));
      const made = rearm || (madeFs?.length && madeFs.every((f) => f != null)) ? [] : climberMadeFactors(staleMoves, F, k, k, truth, "players", who, state, aNow.actionStateCounter, null, idxs, chars, moveId).filter((f) => !factors.includes(f));
      factors.push(...made);
      bump("hits read");
      bump(`by attacker | ${who} | read`);
      if (made.length) bump("of them, a climber's window asked at its made factor too, the other climber having pushed between");
      if (rearm) bump("of them, a down aerial re-made after its bounce, asked at its re-made figures");
      else if (runtime?.yoyo != null) bump("of them, a Ness's yo-yo release, asked at its figures staled twice");
      else if (runtime && figures.length > 1) bump("of them, a special whose damage is written as it runs, asked at every figure");
      if (iced) bump("of them, a fighter in DamageIce, every figure halved");
      else if (caught) bump("of them, a fighter caught on the hit's frame, every figure halved");
      if (smash) bump(`of them, a smash, graded at its charge (${scale === 1 ? "uncharged" : "charged"})`);
      if (out.length > 1) bump("of them, two or more damages out on the counter, graded at every one");
      let shieldBefore = false;
      for (let t = k - 1; t > k - 600 && !shieldBefore; t--) {
        const p = P(F[t], truth);
        const q = P(F[t - 1], truth);
        if (!p || !q || DEAD(p.actionStateId)) break;
        if (!fresh(p, q) || hitDamage(p, q) > 0.001 || moveIdOf(name(F[t], truth), p.actionStateId) !== moveId) continue;
        shieldBefore = idxs.some((j) => j !== truth && fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && GUARD(P(F[t], j).actionStateId));
      }
      const agrees = factors.some(fitsAt);
      // The other hit named by the table's own push (probeNamedTwo, above), asked where one hit does not give the
      // damage; and the hits beside her that neither the game nor the table pushes (refused, below), ungraded by
      // design.
      const real = [...FACTORS].filter(fitsAt);
      const named = [];
      const refused = [];
      const crouchedNow = !!now.crouchedAtHit;
      // Every sum of the credited hit's figure at the table's factors and each other hit's at its own, graded as the
      // named sums are: { fitBySum, fit: { plain } | null, short } -- short where every sum falls below the damage,
      // room left for another hit. Summed in float32 as the game sums a frame's hits into x1838_percentTemp
      // (ftColl_80076640 for a fighter's hit, ftColl_80077C60 for an item's; doldecomp 2f8eab8).
      const gradeSum = (others) => {
        let sums = [];
        for (const f of factors) for (const d of figuresAt(f)) sums.push([staled(d, f)]);
        for (const o of others) {
          const parts = [];
          for (const f of o.factors) for (const d of o.figures) parts.push(Math.fround(d * f));
          sums = sums.flatMap((ps) => parts.map((x) => [...ps, x]));
        }
        let fitBySum = false;
        const short = sums.every((ps) => ps.reduce((acc, x) => Math.fround(acc + x), 0) < dealt - TIGHT);
        for (const ps of sums) {
          const total = ps.reduce((acc, x) => Math.fround(acc + x), 0);
          if (Math.abs(total - dealt) > TIGHT) continue;
          fitBySum = true;
          const maxes = ps.map((x) => wholes(x)).reduce((acc, w) => acc.flatMap((a) => w.map((b) => Math.max(a, b))), [0]);
          if (maxes.some((m) => freezeGives(m, now.hitlagRemaining, crouchedNow))) return { fitBySum, fit: { plain: maxes.some((m) => hitlagOfWhole(m, false, crouchedNow) === now.hitlagRemaining) }, short };
        }
        return { fitBySum, fit: null, short };
      };
      const splitKey = `split | ${shieldBefore ? "the move hit a shield in the 600 frames before" : "no shield hit of the move in the 600 frames before"}`;
      // The by-design line: a hit no single factor gives, beside a hit whose push the game refuses (refused). Never
      // counted as the table's being right: the sum at the unpushed hit's own figure is printed beside, not graded into
      // it.
      const byDesign = (path_) => {
        bump(`${splitKey} | by design`);
        bump("by design | two hits, the other pushed by neither the game nor the table (plStale refuses attack id 1 and a pair its queue holds): ungraded");
        bump(`by design | of them, ${path_}`);
        // One reason a hit: both where the hits beside her were refused for both.
        bump(`by design | of them, the other's push refused as ${[...new Set(refused.map((u) => u.reason))].sort().join(" and ")}`);
        const plain = refused.every((u) => u.read);
        const g = plain ? gradeSum([...named.map((n) => n.read), ...refused.map((u) => u.read)]) : null;
        const summed = !plain ? "" : g.fit ? "the sum and the freeze fit" : g.fitBySum ? "the sum fits, the freeze does not" : "the sum does not fit";
        bump(!plain ? "by design | of them, an unpushed hit with no plain figure (exact damage reads it another way), not summed" : `by design | of them, summed at the unpushed hit's own figure: ${summed}`);
        if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} beside ${[...named.map((n) => `P${n.it.owner}'s item ${n.it.typeId} (spawn ${n.it.spawnId}), named`), ...refused.map((u) => `P${u.it.owner}'s ${u.shot ? `throw shot, unlisted (his Blaster, spawn ${u.it.spawnId})` : `item ${u.it.typeId} (spawn ${u.it.spawnId})`}, unpushed: ${u.reason}`)].join("; ")}; by design${!plain ? "" : `, summed at its own figure ${summed}`}`);
      };
      if (probeNamedTwo && !agrees) {
        staleMoves.bookedOn(F, k, idxs, chars, v); // the table built through frame k, its after-loop pushes traced
        const hurtElse = (owner) =>
          idxs.filter((j) => {
            if (j === v) return false;
            const n = P(F[k], j);
            const w = P(F[k - 1], j);
            return !!n && !!w && hitDamage(n, w) > 0.001 && n.lastHitBy !== owner;
          });
        for (const e of secondsOn.get(k) ?? []) {
          if (e.attacker === v || e.second.kind !== "shot") continue;
          const it = (F[k - 1]?.items ?? []).find((x) => x?.spawnId === e.second.spawnId);
          if (!it || (F[k]?.items ?? []).some((x) => x?.spawnId === it.spawnId)) continue;
          const near = (j) => {
            const p = P(F[k - 1], j);
            return !!p && Math.hypot(it.positionX - p.positionX, it.positionY - p.positionY) <= VANISHED_PROJECTILE_RADIUS;
          };
          if (!near(v) || hurtElse(it.owner).some(near)) continue;
          const read = plainItemFigures(F, k, it, name(F[k], it.owner), idxs, chars);
          if (read) named.push({ e, it, read });
        }
        // The hits beside her that neither the game nor the table pushes (the merge session's P3 rules of 13 Nov 2026:
        // ungraded by design, on a line of their own with their reason). plStale_UpdateStaleMovesFromItem (pl/plstale.c
        // at 2f8eab8) pushes no attack id 1 and no (move, instance) pair already among its owner's ten slots, and
        // push() in src/staleMoves.mjs refuses the same two. An item listed on the frame before within
        // VANISHED_PROJECTILE_RADIUS of her, not hers, not a named push and no prop (PROP_TYPES), with no other fighter
        // hurt on the frame within that radius of it (where it may have landed instead), that landed on the frame:
        // gone from the list, not by its own lifetimer and, for a needle, flying -- the stale table's own test of a
        // live item gone (goneLive in its own-second-landing gate); or its lifetimer falling to the frame and standing
        // still after it, frozen in its own hitlag (a Young Link's bomb at second-set 147 f1774); or a Sheik's needle
        // gone from flying (0) to 4 with its lifetimer set back to 120, a bounce off its landing, which it makes one
        // landing in three (it_2725_Logic109_DmgDealt, it/kinds/itseakneedlethrown.c at 79b13a3; main walk 2200
        // f8215). Read off main walk 2200's needles (.cache/debug/p3-precision/build/needle-states.mjs): 7 of their 12
        // turns from 0 to 4 had a fighter hurt afresh within 30, and none of their 3 from 0 to 2, a needle stuck in the
        // stage, with its lifetimer set back too. The item's landing's pair is read as the table's item branch reads it
        // (a release's or a drop's where one stands, releaseOn, else the spawn's; a thrown item with no release is not
        // read), and refused as attack id 1, as a pair its owner's slots hold before the frame (slotsBefore; the table
        // made with keepKeys, above), or as a named push's on it. And a Fox's or Falco's throw's shot made and spent
        // inside the frame, never listed (main walk 2017 f8840, second-set 145 f5034): read where his Blaster
        // (WEAPON_ITEM_TYPES) is listed beside her, made in the throw he is still in, the throw firing on the frame by
        // its script's own timer (throwFiresNow), nothing new of his listed on it, and no other fighter hurt near the
        // Blaster but one the record credits to him -- the fighter he throws, whose release lands on the frame; the
        // shot's pair the throw's, the Blaster's spawn pair, its figure not read (not summed). Not told apart: a Fox's
        // shot, which freezes nobody, spent on that thrown fighter rather than on her (the merge session's review of
        // P3, 13 Nov 2026; not seen, both such rows' sums bit-exact with the shot on her).
        const namedIds = new Set(named.map((n) => n.it.spawnId));
        const herBefore = P(F[k - 1], v);
        const hurtNear = (it, spare) =>
          idxs.some((j) => {
            if (j === v) return false;
            const n = P(F[k], j);
            const w = P(F[k - 1], j);
            if (!n || !w || !(hitDamage(n, w) > 0.001) || spare?.(n)) return false;
            return Math.hypot(it.positionX - w.positionX, it.positionY - w.positionY) <= VANISHED_PROJECTILE_RADIUS;
          });
        for (const it of F[k - 1]?.items ?? []) {
          if (!it || !herBefore || it.owner === v || !idxs.includes(it.owner) || namedIds.has(it.spawnId) || PROP_TYPES.has(it.typeId)) continue;
          if (Math.hypot(it.positionX - herBefore.positionX, it.positionY - herBefore.positionY) > VANISHED_PROJECTILE_RADIUS) continue;
          const spawn = staleMoves.spawnOf(F, k, idxs, chars, it.spawnId);
          if (!spawn) continue;
          if (WEAPON_ITEM_TYPES.has(it.typeId)) {
            const holder = P(F[k - 1], it.owner);
            const holderName = name(F[k - 1], it.owner);
            if (!holder || moveIdOf(holderName, holder.actionStateId) !== spawn.moveId || !throwFiresNow(F, k, it.owner, holderName)) continue;
            const before = new Set((F[k - 1]?.items ?? []).map((x) => x?.spawnId));
            if ((F[k]?.items ?? []).some((x) => x?.owner === it.owner && !before.has(x.spawnId))) continue;
            if (hurtNear(it, (n) => n.lastHitBy === it.owner)) continue;
            const slots = staleMoves.slotsBefore(F, k, idxs, chars, it.owner);
            if (slots?.moves.some((m, i) => m === spawn.moveId && slots.keys?.[i] === spawn.instance)) refused.push({ it, shot: true, reason: "a pair the queue holds", read: null });
            continue;
          }
          if (hurtNear(it)) continue;
          const after = (F[k]?.items ?? []).find((x) => x?.spawnId === it.spawnId);
          const later = (F[k + 1]?.items ?? []).find((x) => x?.spawnId === it.spawnId);
          const needle = it.typeId === SHEIK_NEEDLE_ITEM;
          const gone = !after && !(it.expirationTimer != null && it.expirationTimer <= 1) && !(needle && it.state !== 0);
          const frozen = !!after && !!later && after.expirationTimer < it.expirationTimer && later.expirationTimer === after.expirationTimer;
          const bounced = needle && !!after && it.state === 0 && after.state === 4 && after.expirationTimer > it.expirationTimer;
          const pass = probeYlinkPass && it.typeId === 59 && after?.state === 5 && YLINK_BOMB_PASS_TIMERS.has(after.expirationTimer);
          if (!gone && !frozen && !bounced && !pass) continue;
          const latest = releaseOn(spawn, k);
          if (latest && latest.until != null && latest.until <= k) continue; // back in a hand: no hitbox
          const released = latest && latest.holder === it.owner ? latest : null;
          const dropped = !released && spawn.drop && spawn.drop.frame < k && k < (spawn.drop.until ?? Infinity) && it.owner === spawn.drop.holder ? spawn.drop : null;
          const pair = released ?? dropped ?? (spawn.thrown ? null : { moveId: spawn.moveId, instance: spawn.instance });
          if (!pair) continue;
          const slots = staleMoves.slotsBefore(F, k, idxs, chars, it.owner);
          const held = !!slots && slots.moves.some((m, i) => m === pair.moveId && slots.keys?.[i] === pair.instance);
          const pushedNow = named.some((n) => n.it.owner === it.owner && n.e.second.moveId === pair.moveId && n.e.second.key === pair.instance);
          const reason = pair.moveId === 1 ? "attack id 1" : held || pushedNow ? "a pair the queue holds" : null;
          if (reason) refused.push({ it, reason, read: plainItemFigures(F, k, it, name(F[k], it.owner), idxs, chars) });
        }
        if (named.length) {
          // Every assignment of figures and factors: the credited hit's, then each named hit's (gradeSum, above).
          const { fitBySum, fit, short } = gradeSum(named.map((n) => n.read));
          if (fit) {
            bump(`${splitKey} | agrees`);
            bump("the table's factor gives the damage");
            bump("of them, two hits, the other named by the table's own push: the table's factors give the sum");
            if (!fit.plain) bump("of them, two hits named, the victim's freeze given by the electric reading alone");
            continue;
          }
          // A named sum short of a hit the game refuses to push (two shots of one up throw on one frame: second-set 95
          // f11344) is by design where no single factor gives the damage -- only where every named sum falls short of
          // her damage, room left for the refused hit; one that fits by the sum, or overshoots, stays a miss (the merge
          // session's review of P3, 13 Nov 2026).
          if (refused.length && !real.length && short) {
            byDesign("a named sum short, beside a hit the game refuses to push");
            continue;
          }
          bump(`${splitKey} | off`);
          bump(fitBySum ? "two hits named by the table's own push: the sum fits but the victim's freeze does not (a miss)" : "two hits named by the table's own push: the table's factors do not give the sum (a miss)");
          if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} beside ${named.map((n) => `P${n.it.owner}'s item ${n.it.typeId} (spawn ${n.it.spawnId})`).join(", ")}, named; ${fitBySum ? "the freeze does not fit" : "no sum fits"}`);
          continue;
        }
      }
      // Two hits summed (probeTwoHit, above): the credited share A at factor f, the rest a whole hit at a stale factor.
      const crouched = !!now.crouchedAtHit;
      const twoHit = probeTwoHit && !agrees && frozenAsTwo(dealt, now.hitlagRemaining, crouched);
      const shareFitsAt = (f) =>
        twoHit &&
        figuresAt(f).some((d) => {
          const A = staled(d, f);
          const B = dealt - A;
          if (!(B > 0.05)) return false;
          for (const g of FACTORS) {
            for (let w = 1; w <= 30; w++) {
              const b = Math.fround(w * g);
              if (Math.abs(b - B) > TIGHT) continue;
              if (wholes(A).some((x) => wholes(b).some((y) => freezeGives(Math.max(x, y), now.hitlagRemaining, crouched)))) return true;
            }
          }
          return false;
        });
      const agreesTwo = twoHit && factors.some(shareFitsAt);
      // No push names the other hit, and the game refuses one beside her (refused, above): by design, where no single
      // factor gives the damage and the two-hit grading does not take it.
      if (!agrees && !agreesTwo && !real.length && refused.length) {
        byDesign("no push names the other hit");
        continue;
      }
      // probe-other-call (above): another's call written beside her, her hit an item of hers.
      if (probeOtherCall && !agrees && !agreesTwo && !real.length) {
        const posts = (fr, g, j) => fr?.[g]?.[j]?.post;
        const slots = ["players", "followers"].flatMap((g) => idxs.map((j) => [g, j]));
        const hurtElse = slots.some(([g, j]) => !(g === "players" && j === v) && posts(F[k], g, j) && posts(F[k - 1], g, j) && hitDamage(posts(F[k], g, j), posts(F[k - 1], g, j)) > 0.001);
        const callers = hurtElse ? [] : slots.filter(([g, j]) => {
          if (g === "players" && (j === v || j === truth)) return false;
          const n = posts(F[k], g, j);
          const w = posts(F[k - 1], g, j);
          return !!n && !!w && !fresh(n, w) && (n.lastAttackLanded !== w.lastAttackLanded || n.currentComboCount !== w.currentComboCount);
        });
        if (callers.length) {
          bump(`${splitKey} | by design`);
          bump("by design | two hits, the other an item read off its maker's call, unsummed: ungraded");
          if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} beside ${callers.map(([g, j]) => `${g === "followers" ? "Nana " : ""}P${j}'s call ${posts(F[k - 1], g, j).lastAttackLanded}->${posts(F[k], g, j).lastAttackLanded}`).join(", ")}; by design`);
          continue;
        }
      }
      bump(`${splitKey} | ${agrees || agreesTwo ? "agrees" : "off"}`);
      if (agreesTwo) {
        bump("the table's factor gives the damage");
        bump("of them, two hits summed (the victim's freeze): the table's factor gives the credited share");
        continue;
      }
      if (agrees) {
        bump("the table's factor gives the damage");
        if (k % 20 === 0) {
          const u = unseenLandings(F, k, truth, idxs, P);
          bump("control | agreeing hits sampled");
          if (u.phantoms) bump("control | with a phantom's half landed by the attacker since their KO");
          if (u.seconds) bump("control | with a second hit of the attacker's credited elsewhere since their KO");
        }
        continue;
      }
      // A share at another factor is no miss: with the second hit unnamed, some share fits at most factors (main walk
      // 2127 f3312: 28 of them), so it says nothing of the table's.
      if (!real.length && twoHit) {
        bump("no factor gives the damage (two hits by the victim's freeze, no share at the table's factor; unread)");
        // Listed by game and frame since 21 Nov 2026, as the misses are.
        if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} ${D}${scale !== 1 ? ` x${scale}` : ""}${out.length > 1 ? ` (of ${out.join("/")})` : ""}${caught ? " halved" : ""} where the table has ${factors.map((x) => x.toFixed(2)).join("/")}; no factor gives the damage (two hits by the victim's freeze, unread)`);
        continue;
      }
      if (!real.length) {
        bump("no factor gives the damage (not one hit of the window)");
        if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} ${D}${scale !== 1 ? ` x${scale}` : ""}${out.length > 1 ? ` (of ${out.join("/")})` : ""}${caught ? " halved" : ""} where the table has ${factors.map((x) => x.toFixed(2)).join("/")}; no factor gives the damage (not one hit of the window)`);
        continue;
      }
      // The factor nearest the table's own, and how far off the table is.
      const sim = factors[0];
      const best = real.reduce((a, b) => (Math.abs(b - sim) < Math.abs(a - sim) ? b : a));
      const gap = Math.round((sim - best) * 100) / 100;
      bump(gap > 0 ? "the table is short of the real one (too fresh)" : "the table is past the real one (too stale)");
      bump(`by attacker | ${who} | off`);
      {
        const u = unseenLandings(F, k, truth, idxs, P);
        const side = gap > 0 ? "misses, too fresh" : "misses, too stale";
        bump(`${side} | read`);
        if (u.phantoms) bump(`${side} | with a phantom's half landed by the attacker since their KO`);
        if (u.seconds) bump(`${side} | with a second hit of the attacker's credited elsewhere since their KO`);
        if (!u.phantoms && !u.seconds) bump(`${side} | with neither`);
      }
      // The attacker's earlier freezes in a state of this move id, back to the last KO.
      const seen = [];
      let lastState = -1;
      for (let t = k - 1; t > k - 3600; t--) {
        const p = P(F[t], truth);
        const q = P(F[t - 1], truth);
        if (!p || !q) break;
        if (DEAD(p.actionStateId)) break;
        if (!fresh(p, q) || hitDamage(p, q) > 0.001) continue;
        const name2 = name(F[t], truth);
        if (moveIdOf(name2, p.actionStateId) !== moveId) continue;
        // What froze with them.
        const others = idxs.filter((j) => j !== truth);
        const hurt = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001);
        const shield = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && GUARD(P(F[t], j).actionStateId));
        const bare = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && !GUARD(P(F[t], j).actionStateId));
        const what = hurt.length ? "hurt" : shield.length ? "shield" : bare.length ? "froze, no damage" : "nobody froze";
        seen.push({ t, what, sameState: p.actionStateId === state && t > k - 60 });
        lastState = p.actionStateId;
      }
      const kinds = seen.map((s) => s.what);
      const unpushed = kinds.filter((w) => w !== "hurt");
      const key = unpushed.length ? `earlier freezes not pushed: ${[...new Set(unpushed)].sort().join(", ")}` : "every earlier freeze of the move hurt somebody";
      bump(`  ${gap > 0 ? "too fresh" : "too stale"} by ${Math.abs(gap).toFixed(2)} | ${key}`);
      if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} ${figuresAt(best).find((d) => Math.abs(staled(d, best) - dealt) <= TIGHT) ?? D}${scale !== 1 ? ` x${scale}` : ""}${out.length > 1 ? ` (of ${out.join("/")})` : ""}${caught ? " halved" : ""} at ${best} where the table has ${factors.map((f) => f.toFixed(2)).join("/")}; earlier: ${seen.slice(0, 6).map((s) => `${k - s.t} back ${s.what}`).join("; ")}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT} (${games} games); a hit's damage against its window's damage at the rebuilt table's factor`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(110)} ${String(n).padStart(7)}`);
for (const line of lines.slice(0, 120)) console.log("  " + line);
if (lines.length > 120) console.log(`  ... and ${lines.length - 120} more`);
