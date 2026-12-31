// Held-out accuracy test for the fallback resolution machinery.
//
// The overwhelming majority of real damage frames carry a valid raw
// lastHitBy — the game telling us exactly who landed the hit. Those are
// labelled examples. This masks that field (rewriting it to the same
// invalid sentinel the broken cases carry) and asks the resolver to work
// the attacker out from everything else, then compares its answer to the
// truth it never saw. That gives a real precision figure per method,
// rather than only knowing how often each rule fires.
//
// Usage: node scripts/validate-precision.mjs <folder> [--from N] [--limit N] [--workers N]
// (--from 400 --limit 600 scores replays 401-600 on their own.)
//
// --workers N splits the range into N slices, runs this script on each with --shard-json, and merges them, as
// scripts/measure.mjs does for the other harness: one process walked replays 3000-5356 in about 17 minutes on a
// 12-core machine using one of its cores (22 Oct 2026). Counts add; the answers, the error samples and the unresolved
// samples concatenate in walk order, so the capped lists keep the same first entries and every file and line this
// writes is the one a single process writes. Only the parent writes them: a shard writes its tallies to its
// --shard-json file and nothing else, so no slice's answers file lands beside the whole range's.
//
// Every hit, not only the ones in a damage state. The gate below takes a damage frame only where the victim is in a
// state slippi-js's isDamaged, isGrabbed or isCommandGrabbed counts, so for as long as it was the only gate no
// flinchless hit and no landing on a fighter in ThrownF, ThrownB, ThrownHi or ThrownLw was scored or counted on the
// replays this harness reads (OUTSTANDING.md, "Where it stands", "The end goal" 1). The gate and everything it takes
// stay exactly as they were, so that every line printed above the section below, and every answers file it wrote, is
// the one this harness wrote before. The frames it leaves out are taken afterwards, in a second pass over the game, and
// classed as scripts/validate-instance-truth.mjs classes the same frames: positive damage; the magnifying glass, a
// fighter's own move (isSelfDamage) and a lastHitBy naming the victim counted and not asked; then "flinchless" where
// the victim is in no state src/doublesFlinchless.mjs's isBeingHit counts, and "thrown" where they are in 239-242, the
// one part of isBeingHit the gate lacks (both sets listed with the functions themselves over states -5 to 2000,
// .cache/debug/hx/attack-states.mjs, 31 Oct 2026); "labelled-" where lastHitBy names another port, asked with it masked
// and scored against it, as the gate's labelled hits are, and "broken-" where it names none, asked as recorded and
// counted, as the gate's broken hits are. Two things differ from that harness: it has no thrown kind, scoring a hit on
// 239-242 as labelled or broken, and it sets apart, unscored, a broken hit the record shows no hit for, a test that needs
// the record and has no counterpart here -- on the recorded replays broken-thrown would take every one of those on
// 239-242, 248 and 89 (.cache/debug/hx/probes/p1-run.txt). They are printed in a section of their own, after the line
// ALL.
//
// Why a second pass and not the first. A rule's answer can depend on the calls before it: the result cache keys on
// the victim's own lastHitBy and instanceHitBy alone (src/resolveAttacker.mjs, resolveAttacker), so a holder's hit
// resolved inside a masked call is kept, and given to every later call, as that call's mask left it; and the stale
// table settles each earlier broken hit through that cache (src/staleMoves.mjs, landHits). New calls threaded into the
// first pass could therefore move an answer the first pass gives, and the whole of this extension rests on their
// not. After it they cannot: every answer of the first pass is recorded before the second begins.
//
// And on a copy of the frames container, not the container itself. Every per-game cache the resolver keeps -- the
// result cache, the stale-move simulator, the needle counts, the instance index, the spawn ids, the lingering slots'
// simulations -- is a WeakMap on that object (read off the code, 31 Oct 2026), so a shallow copy ({ ...frames }: the
// same frames, the same posts) is a game none of them has seen, and the second pass builds its own stale table
// forward, in frame order, as the first does. On the container the first pass has walked to its end it would not: a
// stale factor depends on how far the simulator has been walked -- 20221217T230039 f1133's back aerial is 1 asked
// fresh and 0.91 once every row of the game has been asked, which moves that hit from exact damage to move timing
// (OUTSTANDING.md, "The older replays' open hits, read -- the first sixteen shipped", its notes;
// .cache/debug/buildD-leak.mjs). A fighter's death empties their record of the table each attack found before it first
// landed (src/staleMoves.mjs: resetTable replaces beforePush), and a factor asked as the table stood before the attack
// (factor's beforeOwnAttack) then falls back on the table before the frame, which holds the attack's own push: f1133
// and the three other rows of its game that move the same way on its walked container
// (.cache/debug/hx/order/control-walked-f1133.txt) read 1, 1, 1 and 0.89 walked to the frame before their attacker's
// next death, and 0.91, 0.91, 0.91 and 0.82 walked to the frame after it (.cache/debug/hx/order/stale-ko.mjs, its output
// in stale-ko-other7.txt, 31 Oct 2026); that this factor is what moved each answer is inferred, not traced rule by rule.
// Not everything the resolver reads stops at the frame it resolves, though: the lingering slots' simulation reads, over
// the whole game, the lastHitBy of each fighter hurt and frozen afresh where a Ness's yo-yo could arm (landedOnSomebody),
// a later frame's included, and is run again where one of its reads has changed since (src/lingeringHitbox.mjs, simulate
// and simulationOf), so a mask lifted can change what a later call is given. The copy makes the second pass's answers those of its own calls alone, in frame order, on a
// fresh game: a regime of its own, which is neither production's (src/computeDoublesStats.mjs resolves the flinchless
// hits after the conversion walk, on the walked container, and src/doublesConversionComputer.mjs a thrown fighter's
// inside that walk) nor scripts/validate-instance-truth.mjs's (every kind in one interleaved pass). It gives the
// in-order answers, measured over walk 0-600 and the 103 replays of walk 1700-3000 on 31 Oct 2026 (703 games,
// .cache/debug/hx/order/): the first pass's 111,910 rows, each asked again in its order on a copy, came out as they
// were, every one, and one pass over every kind in frame order -- the instance harness's regime -- gave the copy's
// answer on each of the 3,160 hits off the gate and moved none of the 111,910. Asked on the walked container instead --
// production's regime for a flinchless hit, though not for a thrown one, which it asks inside the walk -- 7 of the 3,160
// moved, five flinchless and two thrown, each to the same player by another method; on each, the attacker's factor
// before their own attack reads 1 walked to the frame before their next death and 0.91 walked to the frame after it
// (.cache/debug/hx/order/stale-ko-7.txt), and that this factor is the one the answer turned on is inferred from each
// damage being a whole number, not traced rule by rule (.cache/debug/hx/results/r3.json).
//
// And only the replays too old for the attack-instance record. A replay Slippi 3.16.0 or later recorded carries it,
// and scripts/validate-instance-truth.mjs scores those against it; here, with lastHitBy the only field masked, the
// record would answer the labelled hits itself. None of walk 0-600, 600-1700 or 3000-5356 is one
// (.cache/replay-index.json, counted 31 Oct 2026), so those three ranges take what they took; 1,197 of walk 1700-3000
// are, and the other 103 -- walk 1700-1742 and 2940-2999 -- are a fourth range neither harness scored. The version is
// read by that harness's own test, so the two take every replay between them exactly once. It is read off the replay's
// Game Start before the replay's frame-cache entry is loaded, so that a replay the test skips costs that read, about
// 11 ms (scripts/lib/replay-index.mjs), and not a load: tested on the entry, walk 1700-3000 took 384 s at four workers,
// each of the 1,197 a whole load (.cache/debug/hx/review/p4.start and p4.end), and tested on the Game Start 88 s, every
// line and file as before (.cache/debug/hx/fix/p4-checks.txt; both 31 Oct 2026). A Game Start that cannot be read, or
// that does not show a doubles game the test takes, leaves the replay to be read and tested on its entry as before. And
// the instance rule is switched off before the resolver loads, as that harness switches it off, so that a version
// string the test misreads (atLeast("3.16.0-beta", "3.16.0") is false) cannot let the record answer here. Where a
// replay has no record the rule never answers anyway -- attackerByInstance returns null on a falsy instanceHitBy before
// it reads anything else (src/resolveAttacker.mjs) -- so switching it off changes nothing there. Read off the code, and
// checked over walk 0-600 on 31 Oct 2026, with every other change here: the summary above the new section, the answers
// file and both files in the working directory came out byte for byte as HEAD d0e7f58's harness wrote them
// (.cache/debug/hx/build/p2-checks.txt), and again with the fixes of the build's review (.cache/debug/hx/fix/p2-checks.txt).
//
// Where lastHitBy may only be carried over. A labelled kind's truth is lastHitBy, and on these frames it can be a name
// an earlier hit left standing rather than one this hit wrote. What is known of the field on a thrown fighter, and from
// what: a credited hit writes its attacker into it, through ftColl_8007861C -- the throw's release crediting the
// thrower, then the hit of the frame's largest knockback crediting its own (OUTSTANDING.md 2e, "A throw's own hitbox,
// and its release, on the frame its thrower is hit", read off the decomp there; not re-checked here); and two things
// are known to set it to 6, a grab that connects (OUTSTANDING.md, "What remains: the residue ledger, and the plan built
// on it", item 118, read off
// the decomp there) and a timer that runs once the victim has landed free (src/doublesKnockouts.mjs, the note above
// KILL_LOOKBACK, read off the decomp and measured there). [Superseded in part, 1 Nov 2026: a third is known,
// ftCommon_800804FC (ft/ftcommon.c at doldecomp 598987c), which sets a grounded fighter's x18c4 to 6 and x18C8 to -1.
// Fighter_procCollResolve runs it on a damage frame with no knockback (!forceAppliedOnHit && x1838_percentTemp,
// ft/fighter.c), after the frame's credit was written -- a hit with no knockback, a Fox laser's, and a phantom's half,
// which lands only with no knockback applied -- and ftCo_8008EC90's branch for a hit that leaves a held fighter held runs
// it too (inlineB2, ftCo_Damage.c), as do ftCo_8008E9D0 and an inline in ftCo_Damage.c (hits with no damage reaction)
// and ftCo_800C3598 (ftCo_0C35.c; a cape hit, by the investigation's launch fit, not traced) -- read by the residue
// investigation of 31 Oct 2026 (groups sleeping-puff, freeze-out and pummel-half) and its verifiers. Measured over the
// recorded replays, where the record can check it: a grounded fighter's lastHitBy read 6 after every damage frame with
// no knockback and no freeze running, or one running out, 2,778 of 2,778 over walk 1743-2939, and turned to 6 on none of
// 6,928 such frames airborne (.cache/debug/inv4-freeze-out-phantom/ground-clear.mjs, gc-1743-2940.txt; 33 of 41 read 6
// on a grounded fighter frozen partway, a case this does not read); and 3,446 of the 3,448 unfrozen grounded damage
// frames of the recorded replays of both scored sets (the main collection's walk 1743-2939, 1,197 games, and the second
// set's 297), the other two a Game & Watch's Judge hurting himself, not a hit
// (.cache/debug/inv4-sleeping-puff-frames/lhb-ground-census2.mjs, lhb-census2-main-recorded.txt,
// lhb-census2-second-set.txt). On a held or thrown fighter, then, lastHitBy survives a hit only off the ground: of the
// 69 hits on a fighter captured the frame before and thrown on the hit frame, those in CaptureHi named a port 15 of 15
// times and those in CaptureLw read 6 on 54 of 54 (.cache/debug/inv4-pummel-half-rules/throw-begun.txt, lhb-height.txt,
// airborne.txt). So the 252 hits below (249 at arm b4, .cache/full-b4/instance-unrecorded.json: three of the four in
// damage states were the recorded Kong Karry breakouts, their Donkey Kong's lastHitBy 6 standing from the frame before,
// counted apart since 1 Nov 2026 by isCargoBreakout), 248 of them in ThrownLw, may read 6 by this third writer rather
// than by the grab -- a guess, not checked (the freeze-out verifier's verdict on the two headers, index 15 of
// .cache/debug/inv4-result/freeze-out.json's verdicts, counted from 0).] Of the hits
// scripts/validate-instance-truth.mjs finds the record shows no hit for, where lastHitBy names no other port (the only
// ones it lists), all 252 read 6 (.cache/full-b3/instance-unrecorded.json), 248 of them in ThrownLw (242) and four in
// damage states: which they would whether such a hit leaves the 6 the grab set or writes 6 itself, so they cannot tell
// the two apart. Where a striker's credited hit has written their name, then, a later damage frame of the same throw
// that credited nobody and left the field standing would be scored against that striker (.cache/debug/hx/attack.md, F3:
// inferred; on the recorded replays, where the record can check it, it did not occur -- the record equals lastHitBy on
// every carried labelled hit, 463 and 69 flinchless, 74 and 19 thrown, .cache/debug/hx/probes/p1-run.txt, 31 Oct 2026).
// So each labelled kind is split, and scored apart, by whether the frame shows a hit of its own: "carried" where the
// victim's lastHitBy is what it was on the frame before and the victim neither froze afresh nor came out of a freeze --
// scripts/validate-instance-truth.mjs's test for a hit the game recorded, its two freeze terms as they stand, lastHitBy
// in place of instanceHitBy, without its term for a record that moved a frame early -- and "not carried" otherwise. A
// diagnostic: a repeat hit by the same attacker that freezes nobody (a Fox laser) is carried by this test as well, and
// the kind's own figures count every hit.
//
// A throw in the second pass is counted, not let out. Each resolver call it makes is wrapped: one that throws is its
// kind's "threw", its answer row carries "threw" in place of a method, and its first rows are kept with the samples,
// capped apart from the kind's other samples. So is the pass over each game: a throw outside a call leaves the rest of
// that game's hits unclassed, which the damage frames' accounting then shows. The section above is printed whatever
// the new code meets, as it was before there was any.
//
// Their answers in a folder of their own. With SDS_ANSWERS=<dir>, the gate's rows go to
// <dir>/answers-precision-<from>-<limit>.json as they always have, and the second pass's to the sibling <dir>-offgate,
// under the same name: every answers file this harness wrote before is still the one it writes, byte for byte as a
// whole file, and no reader of the answers folders meets the new rows unasked. The scratch walkers re-ask an arm's
// rows on one container, sorted by frame or in the file's order, and the new rows threaded in among the old would put
// them in a regime this harness never ran (.cache/debug/hx/attack.md, F2).

import "./lib/plain-env.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SlippiGame, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

// The instance rule off before the resolver loads (the header), as scripts/validate-instance-truth.mjs has it. The
// resolver reads the switch once, as it loads, and src/doublesFlinchless.mjs imports the resolver, so all three are
// imported after this line. A worker inherits the switch and adds it again, which the resolver's Set takes as one.
process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { resolveAttacker } = await import("../src/resolveAttacker.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { isMagnifyingGlassTick, isSelfDamage } = await import("../src/magnifyingGlass.mjs");

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 60;
const fromArg = process.argv.indexOf("--from");
const FROM = fromArg !== -1 ? Number(process.argv[fromArg + 1]) : 0;
const workersArg = process.argv.indexOf("--workers");
const WORKERS = workersArg !== -1 ? Math.max(1, Number(process.argv[workersArg + 1])) : 1;
const shardArg = process.argv.indexOf("--shard-json");
const SHARD_OUT = shardArg !== -1 ? process.argv[shardArg + 1] : null;
const INVALID_SENTINEL = 6;
// The parsed replays, kept (scripts/lib/frame-cache.mjs). This harness is the
// one that reads replays 1-600, which carry no attack-instance record and so
// lean on the rules for every broken hit they have -- and until the cache was
// built by scripts/build-frame-cache.mjs rather than as a side effect of
// running, those were the replays nothing ever cached, because the other
// harness drops them before it reads their frames. --no-cache parses through
// slippi-js exactly as before, the readings a cached read attaches put on off
// the file as well (src/frameReads.mjs), which is how the two are checked
// against each other.
const NO_CACHE = process.argv.includes("--no-cache");
const frameCache = await import("./lib/frame-cache.mjs");
const { attachFrameReads, readFrameReads } = await import("../src/frameReads.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");
// Every answer, as scripts/validate-instance-truth.mjs writes them: SDS_ANSWERS=<dir> writes
// <dir>/answers-precision-<from>-<limit>.json, one [replay, frame, victim, kind, truth, answer,
// method] row per hit the rules are asked, truth null on a broken hit (scripts/diff-answers.mjs).
const ANSWERS_DIR = process.env.SDS_ANSWERS || null;
// The second pass's answers, beside the gate's (the header): <dir>-offgate, <dir> resolved first -- when the answers are
// written, against the folder <dir> itself is written in -- so that the folder is a sibling of <dir> however <dir> is
// spelled (a trailing separator, a trailing ".") and never one inside it.
const offAnswersDir = () => `${path.resolve(ANSWERS_DIR)}-offgate`;
const CACHE_DIR = frameCache.cacheDir(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

// The replays that carry the attack-instance record, by the test scripts/validate-instance-truth.mjs takes them by
// (its atLeast, copied, and its 3.16.0): skipped here, wherever they fall in the range (see the header).
const RECORD_FROM = "3.16.0";
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
const carriesRecord = (settings) => atLeast(settings.slpVersion, RECORD_FROM);
// A replay's settings as its Game Start gives them, read before its frame-cache entry is loaded (the header): null
// where they cannot be read, and the replay is then read as it always was.
const gameStartSettings = (file) => {
  try {
    return new SlippiGame(file).getSettings();
  } catch {
    return null;
  }
};

// The kinds of the frames the gate leaves out (the header), and the first so many of each answered wrong, left open,
// given no player or whose call threw, written to precision-flinchless-thrown.json: a kind's throws capped on their
// own, so that its other samples cannot crowd them out.
const OFF_KINDS = ["labelled-flinchless", "broken-flinchless", "labelled-thrown", "broken-thrown"];
const OFF_SAMPLES = 400;
// The method an answer row carries where the call threw (the header). No rule of the resolver's answers by that name.
const THREW = "threw";
const sampleBucket = (kind, outcome) => (outcome === "threw" ? `${kind} threw` : kind);
const errorText = (e) => String(e?.stack ?? e).split("\n").slice(0, 3).map((line) => line.trim()).join(" | ");
// A labelled kind's hits, carried or not (the header), by outcome.
const outcomes = () => ({ hits: 0, right: 0, wrong: 0, open: 0, noPlayer: 0, threw: 0 });
const offKindTally = (name) =>
  name.startsWith("labelled")
    ? { hits: 0, unresolved: 0, threw: 0, stats: new Map(), noAttacker: new Map(), carried: outcomes(), notCarried: outcomes() }
    : { hits: 0, unresolved: 0, threw: 0, byMethod: new Map(), noAttacker: new Map() };
const offGateTally = () => ({
  replays: { inRange: 0, games: 0, recorded: 0, notDoubles: 0, unreadable: 0 },
  taken: 0,
  glass: 0,
  selfDamaged: 0,
  selfRecorded: 0,
  // Games whose second pass a throw outside a resolver call stopped, and the first few of those throws.
  stopped: 0,
  stops: [],
  kinds: Object.fromEntries(OFF_KINDS.map((name) => [name, offKindTally(name)])),
  answers: [],
  samples: [],
  sampled: {},
});

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

// One range's tallies.
function tally(files) {
  const answers = [];
  const stats = new Map(); // method -> {correct, wrong}
  const errorSamples = [];
  let labelled = 0;
  // Hits answered with "nobody", by the mechanic named. Not scored: the game's
  // own record still names somebody on these, from earlier.
  const noAttacker = new Map();
  let unresolved = 0;
  const realWorld = { total: 0, unresolved: 0, byMethod: new Map(), noAttacker: new Map(), samples: [] };
  // The frames the gate below leaves out, and the replays taken and skipped (the header). Nothing here is read by the
  // first pass: it only counts, and lists the frames for the second.
  const off = offGateTally();
  off.replays.inRange = files.length;

  for (const file of files) {
    // A doubles game that carries the record, skipped on its Game Start before its cache entry is loaded (the header).
    // Any other replay is read as before, and tested again below on the settings it was read with. Without the cache
    // the parse below already reads the settings before the frames.
    if (!NO_CACHE) {
      const head = gameStartSettings(file);
      if (head?.players && head.players.length >= 3 && carriesRecord(head)) {
        off.replays.recorded++;
        continue;
      }
    }
    let settings, frames;
    try {
      const cached = NO_CACHE ? null : frameCache.read(CACHE_DIR, file);
      if (cached) {
        ({ settings, frames } = cached);
      } else {
        const game = new SlippiGame(file);
        settings = game.getSettings();
        if (!settings?.players || settings.players.length < 3) {
          off.replays.notDoubles++;
          continue; // doubles only
        }
        if (carriesRecord(settings)) {
          off.replays.recorded++;
          continue; // before the parse, as scripts/validate-instance-truth.mjs skips the older ones
        }
        frames = game.getFrames();
        if (!NO_CACHE) {
          const kept = frameCache.extract(game, file);
          frameCache.write(CACHE_DIR, file, kept);
          ({ settings, frames } = kept);
        } else {
          // What a cached read puts on the frames, put on the parsed ones (src/frameReads.mjs).
          attachFrameReads(frames, settings.players, readFrameReads(file));
        }
      }
      if (!settings?.players || settings.players.length < 3) {
        off.replays.notDoubles++;
        continue; // doubles only
      }
      if (carriesRecord(settings)) {
        off.replays.recorded++;
        continue;
      }
    } catch {
      off.replays.unreadable++;
      continue;
    }
    off.replays.games++;
    // The frames the gate leaves out, in the order this pass meets them: frame, then victim in the settings' order.
    const later = [];
    const idxs = settings.players.map((p) => p.playerIndex);
    const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    const keys = Object.keys(frames)
      .map(Number)
      .sort((a, b) => a - b);

    for (const k of keys) {
      const f = frames[k];
      const prev = frames[k - 1];
      if (!f?.players || !prev?.players) continue;
      // No all-ports rule here. Requiring every port on the frame and the one
      // before it is the same mistake the stats computers made: in doubles a
      // port is absent for as long as its player is dead, so it threw away
      // every hit landed while anybody was waiting to respawn — 6.75% of all
      // hits over one slice, 221 of 3,275, every one of which the instance
      // record names an attacker for. Each victim is checked on their own
      // frames instead.

      for (const v of idxs) {
        const post = f.players[v]?.post;
        const prevPost = prev.players[v]?.post;
        if (!post || !prevPost) continue;
        const dmg = calcDamageTaken(post, prevPost);
        if (!dmg) continue;
        const st = post.actionStateId;
        if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) {
          // Positive, not merely non-zero, as scripts/validate-instance-truth.mjs has it: a respawn drops the percent.
          if (dmg > 0) later.push([k, v]);
          continue;
        }
        const truth = post.lastHitBy;
        if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) {
          // No ground truth here — this is one of the genuinely broken hits
          // the tool exists for. Track whether we can explain it at all.
          realWorld.total++;
          const got = resolveAttacker(f, v, idxs, charByIdx, frames, k);
          if (ANSWERS_DIR) answers.push([replayLabel(file), k, v, "broken", null, got?.index ?? null, got?.method ?? null]);
          // A cause with no player behind it is neither resolved nor unresolved,
          // exactly as the labelled tally below already has it and as
          // scripts/validate-instance-truth.mjs has it. This branch used to count
          // one as resolved, because {index: null, method: "magnifying-glass"} is
          // truthy, which would have inflated the resolution rate by however many
          // of these a range happened to contain.
          //
          // It never fired on replays 1-600, the range this harness is run over:
          // the byMethod rows there sum to exactly 2,597 against a reported total
          // of 2,597, with no magnifying-glass row, so every figure this file has
          // reported is unaffected. It is reachable though -- the gate above wants
          // the victim in a damage state, and a player glassed off camera while
          // still in hitstun passes it (isTickShape returns true for off-camera
          // whatever the state) -- so it is separated rather than left to chance.
          if (got && got.index == null) {
            realWorld.noAttacker.set(got.method, (realWorld.noAttacker.get(got.method) ?? 0) + 1);
            continue;
          }
          if (got) realWorld.byMethod.set(got.method, (realWorld.byMethod.get(got.method) || 0) + 1);
          else {
            realWorld.unresolved++;
            if (realWorld.samples.length < 40) {
              realWorld.samples.push({ file: path.basename(file), frame: k, victimIndex: v, victimStateId: st, damage: Number(dmg.toFixed(2)), rawLastHitBy: truth ?? null });
            }
          }
          continue;
        }

        labelled++;
        // Mask only this victim's own lastHitBy on this one frame, so every
        // other signal the resolver uses stays exactly as it really was.
        const originalRaw = post.lastHitBy;
        post.lastHitBy = INVALID_SENTINEL;
        let guess = null;
        try {
          guess = resolveAttacker(f, v, idxs, charByIdx, frames, k);
        } finally {
          post.lastHitBy = originalRaw;
        }
        if (ANSWERS_DIR) answers.push([replayLabel(file), k, v, "labelled", truth, guess?.index ?? null, guess?.method ?? null]);

        if (!guess) {
          unresolved++;
          continue;
        }
        // A hit with a cause but no player behind it. Scoring it against
        // lastHitBy would be scoring it against a name the game left there from
        // an earlier hit: the magnifying glass sets no attacker, so the slot
        // still holds whoever last really connected, a median 128 frames
        // earlier. Neither right nor wrong, so it is counted apart and named.
        if (guess.index == null) {
          noAttacker.set(guess.method, (noAttacker.get(guess.method) ?? 0) + 1);
          continue;
        }
        const method = guess.method;
        if (!stats.has(method)) stats.set(method, { correct: 0, wrong: 0 });
        const e = stats.get(method);
        if (guess.index === truth) e.correct++;
        else {
          e.wrong++;
          if (errorSamples.length < 400) {
            // Either fighter can be missing from the frame (the cache keeps a player only where the frame has their
            // post, scripts/lib/frame-cache.mjs), and reading through one that is would throw the whole range away. A
            // missing one's fields are null; where both are there the row is what it always was.
            const gp = f.players[guess.index]?.post;
            const tp = f.players[truth]?.post;
            const d = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);
            errorSamples.push({ file: path.basename(file), frame: k, victim: v, truth, guess: guess.index, method, dmg: Number(dmg.toFixed(2)), guessSt: gp ? gp.actionStateId : null, guessDist: gp ? Number(d(gp, post).toFixed(1)) : null, truthSt: tp ? tp.actionStateId : null, truthDist: tp ? Number(d(tp, post).toFixed(1)) : null, victimSt: st });
          }
        }
      }
    }
    // The second pass, once every answer of the first is recorded, on a copy of the container: a game no per-game
    // cache has seen (the header). Its hits are counted as taken here, so that any a throw leaves unclassed show in the
    // accounting.
    off.taken += later.length;
    try {
      offGatePass(file, { ...frames }, idxs, charByIdx, later, off);
    } catch (e) {
      off.stopped++;
      if (off.stops.length < 10) off.stops.push({ replay: replayLabel(file), error: errorText(e) });
    }
  }
  return { answers, stats, errorSamples, labelled, noAttacker, unresolved, realWorld, off };
}

// The frames the gate leaves out, asked in the order the first pass met them. Classed as
// scripts/validate-instance-truth.mjs classes them (its glass, self-damage and self-recorded skips, then isBeingHit and
// lastHitBy), with lastHitBy for the truth where it names another port -- masked for the call, as the gate's labelled
// hits are -- and none where it names none, asked as recorded, as the gate's broken hits are.
function offGatePass(file, frames, idxs, charByIdx, later, off) {
  const label = replayLabel(file);
  for (const [k, v] of later) {
    const f = frames[k];
    const prev = frames[k - 1];
    const post = f.players[v].post;
    const prevPost = prev.players[v].post;
    const dmg = calcDamageTaken(post, prevPost);
    const st = post.actionStateId;
    // Damage with no attacker to find (src/magnifyingGlass.mjs), and damage no hit dealt: counted, not asked.
    if (isMagnifyingGlassTick(post, prevPost, { frames, frameNumber: k, playerIndex: v })) {
      off.glass++;
      continue;
    }
    if (isSelfDamage(post, prevPost)) {
      off.selfDamaged++;
      continue;
    }
    const raw = post.lastHitBy;
    // A player's own attack landing on them, as the game recorded it: taken as it is, as the other harness takes it.
    if (raw === v && idxs.includes(raw)) {
      off.selfRecorded++;
      continue;
    }
    const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
    // The gate took every state isBeingHit counts but ThrownF, ThrownB, ThrownHi and ThrownLw (239-242).
    const kind = `${labelled ? "labelled" : "broken"}-${isBeingHit(st) ? "thrown" : "flinchless"}`;
    const t = off.kinds[kind];
    t.hits++;
    // Whether the frame shows a hit of its own (the header), read before the call, and only where there is a truth.
    let carried = null;
    if (labelled) {
      const hl = post.hitlagRemaining ?? 0;
      const prevHl = prevPost.hitlagRemaining ?? 0;
      carried = raw === prevPost.lastHitBy && !(hl > 0 && !(prevHl > 0 && hl < prevHl)) && !(prevHl > 0 && hl === 0);
    }
    // A labelled kind masked as the gate's labelled hits are, this victim's lastHitBy on this one frame; a broken one
    // asked as recorded. A throw is kept, not let out (the header).
    let got = null;
    let error = null;
    if (labelled) post.lastHitBy = INVALID_SENTINEL;
    try {
      got = resolveAttacker(f, v, idxs, charByIdx, frames, k);
    } catch (e) {
      error = e;
    } finally {
      if (labelled) post.lastHitBy = raw;
    }
    if (ANSWERS_DIR) off.answers.push([label, k, v, kind, labelled ? raw : null, error ? null : (got?.index ?? null), error ? THREW : (got?.method ?? null)]);
    let outcome;
    if (error) {
      t.threw++;
      outcome = "threw";
    } else if (!got) {
      t.unresolved++;
      outcome = "open";
    } else if (got.index == null) {
      t.noAttacker.set(got.method, (t.noAttacker.get(got.method) ?? 0) + 1);
      outcome = "no player";
    } else if (!labelled) {
      t.byMethod.set(got.method, (t.byMethod.get(got.method) ?? 0) + 1);
      outcome = "answered";
    } else {
      if (!t.stats.has(got.method)) t.stats.set(got.method, { correct: 0, wrong: 0 });
      const e = t.stats.get(got.method);
      if (got.index === raw) {
        e.correct++;
        outcome = "right";
      } else {
        e.wrong++;
        outcome = "wrong";
      }
    }
    if (labelled) {
      const split = carried ? t.carried : t.notCarried;
      split.hits++;
      split[outcome === "no player" ? "noPlayer" : outcome]++;
    }
    if (outcome === "right" || outcome === "answered") continue;
    const bucket = sampleBucket(kind, outcome);
    if ((off.sampled[bucket] ?? 0) >= OFF_SAMPLES) continue;
    off.sampled[bucket] = (off.sampled[bucket] ?? 0) + 1;
    const gp = got?.index != null ? f.players[got.index]?.post : null;
    const tp = labelled ? f.players[raw]?.post : null;
    const d = (a, b) => (a && b ? Number(Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY).toFixed(1)) : null);
    off.samples.push({ file: path.basename(file), frame: k, victim: v, kind, outcome, truth: labelled ? raw : null, lastHitBy: raw ?? null, carried, guess: got?.index ?? null, method: got?.method ?? null, error: error ? errorText(error) : null, dmg: Number(dmg.toFixed(2)), victimSt: st, victimHitlag: post.hitlagRemaining ?? null, guessSt: gp?.actionStateId ?? null, guessDist: d(gp, post), truthSt: tp?.actionStateId ?? null, truthDist: d(tp, post), items: (f.items ?? []).length });
  }
}

// The second pass's tallies, their maps as entry lists, and back.
const offToShard = (o) => ({ ...o, kinds: Object.fromEntries(Object.entries(o.kinds).map(([name, t]) => [name, { ...t, ...(t.stats ? { stats: [...t.stats] } : { byMethod: [...t.byMethod] }), noAttacker: [...t.noAttacker] }])) });
const offFromShard = (o) => ({ ...o, kinds: Object.fromEntries(Object.entries(o.kinds).map(([name, t]) => [name, { ...t, ...(t.stats ? { stats: new Map(t.stats) } : { byMethod: new Map(t.byMethod) }), noAttacker: new Map(t.noAttacker) }])) });

// A shard's tallies in JSON, its maps as entry lists, and back.
const toShard = (t) => ({ ...t, stats: [...t.stats], noAttacker: [...t.noAttacker], realWorld: { ...t.realWorld, byMethod: [...t.realWorld.byMethod], noAttacker: [...t.realWorld.noAttacker] }, off: offToShard(t.off) });
const fromShard = (s) => ({ ...s, stats: new Map(s.stats), noAttacker: new Map(s.noAttacker), realWorld: { ...s.realWorld, byMethod: new Map(s.realWorld.byMethod), noAttacker: new Map(s.realWorld.noAttacker) }, off: offFromShard(s.off) });

// Shards in walk order, merged as one process would have counted them: a map's keys in the order first met, the
// capped lists cut where one process would have stopped adding.
function merge(shards) {
  const add = (into, from) => { for (const [k, n] of from) into.set(k, (into.get(k) ?? 0) + n); };
  const out = { answers: [], stats: new Map(), errorSamples: [], labelled: 0, noAttacker: new Map(), unresolved: 0, realWorld: { total: 0, unresolved: 0, byMethod: new Map(), noAttacker: new Map(), samples: [] } };
  for (const s of shards) {
    out.answers.push(...s.answers);
    for (const [method, e] of s.stats) {
      const row = out.stats.get(method) ?? { correct: 0, wrong: 0 };
      row.correct += e.correct;
      row.wrong += e.wrong;
      out.stats.set(method, row);
    }
    out.errorSamples.push(...s.errorSamples);
    out.labelled += s.labelled;
    add(out.noAttacker, s.noAttacker);
    out.unresolved += s.unresolved;
    out.realWorld.total += s.realWorld.total;
    out.realWorld.unresolved += s.realWorld.unresolved;
    add(out.realWorld.byMethod, s.realWorld.byMethod);
    add(out.realWorld.noAttacker, s.realWorld.noAttacker);
    out.realWorld.samples.push(...s.realWorld.samples);
  }
  out.errorSamples = out.errorSamples.slice(0, 400);
  out.realWorld.samples = out.realWorld.samples.slice(0, 40);
  // The second pass's tallies, merged apart, so that nothing in them can cost the section above (the header).
  try {
    out.off = mergeOff(shards.map((s) => s.off), add);
  } catch (e) {
    out.off = { failed: errorText(e) };
  }
  return out;
}

// The second pass's tallies merged the same way: counts added, maps in the order first met, the answers in walk order,
// and each sample bucket cut where one process would have stopped adding to it.
function mergeOff(parts, add) {
  const out = offGateTally();
  for (const o of parts) {
    for (const key of Object.keys(out.replays)) out.replays[key] += o.replays[key];
    for (const key of ["taken", "glass", "selfDamaged", "selfRecorded", "stopped"]) out[key] += o[key];
    for (const stop of o.stops) out.stops.push(stop);
    for (const name of OFF_KINDS) {
      const into = out.kinds[name];
      const from = o.kinds[name];
      into.hits += from.hits;
      into.unresolved += from.unresolved;
      into.threw += from.threw;
      add(into.noAttacker, from.noAttacker);
      if (into.stats) {
        for (const [method, e] of from.stats) {
          const row = into.stats.get(method) ?? { correct: 0, wrong: 0 };
          row.correct += e.correct;
          row.wrong += e.wrong;
          into.stats.set(method, row);
        }
        for (const split of ["carried", "notCarried"]) for (const key of Object.keys(into[split])) into[split][key] += from[split][key];
      } else add(into.byMethod, from.byMethod);
    }
    for (const row of o.answers) out.answers.push(row);
    for (const row of o.samples) out.samples.push(row);
  }
  out.stops = out.stops.slice(0, 10);
  out.samples = out.samples.filter((s) => {
    const bucket = sampleBucket(s.kind, s.outcome);
    out.sampled[bucket] = (out.sampled[bucket] ?? 0) + 1;
    return out.sampled[bucket] <= OFF_SAMPLES;
  });
  for (const bucket of Object.keys(out.sampled)) out.sampled[bucket] = Math.min(out.sampled[bucket], OFF_SAMPLES);
  return out;
}

function report({ answers, stats, errorSamples, labelled, noAttacker, unresolved, realWorld, off }) {
  const noAttackerTotal = [...noAttacker.values()].reduce((a, b) => a + b, 0);
  console.log(`labelled damage frames: ${labelled}`);
  if (noAttackerTotal) {
    console.log(`damage with a cause but no player (not scored): ${noAttackerTotal} (${[...noAttacker].map(([k, n]) => `${k} ${n}`).join(", ")})`);
  }
  console.log(`left unresolved by fallbacks: ${unresolved} (${((unresolved / labelled) * 100).toFixed(1)}%)\n`);
  console.log("method            correct   wrong   precision");
  let totC = 0;
  let totW = 0;
  for (const [method, e] of [...stats.entries()].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
    const tot = e.correct + e.wrong;
    totC += e.correct;
    totW += e.wrong;
    console.log(`${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((e.correct / tot) * 100).toFixed(1)}%`);
  }
  console.log(`
=== real broken hits (no ground truth available) ===`);
  console.log(`total: ${realWorld.total}, still unresolved: ${realWorld.unresolved} (${realWorld.total ? ((realWorld.unresolved/realWorld.total)*100).toFixed(1) : 0}%)`);
  [...realWorld.byMethod.entries()].sort((a,b)=>b[1]-a[1]).forEach(([m,c])=>console.log(`  resolved ${c} via ${m}`));
  if (realWorld.noAttacker.size) {
    const total = [...realWorld.noAttacker.values()].reduce((a, b) => a + b, 0);
    console.log(`  ${total} with a cause but no player (not counted either way): ${[...realWorld.noAttacker].map(([m, c]) => `${m} ${c}`).join(", ")}`);
  }
  // The rows have to account for the total, or hits are going missing.
  {
    const answered = [...realWorld.byMethod.values()].reduce((a, b) => a + b, 0);
    const noPlayer = [...realWorld.noAttacker.values()].reduce((a, b) => a + b, 0);
    const residual = realWorld.total - answered - noPlayer - realWorld.unresolved;
    console.log(`  accounting: ${answered} answered + ${noPlayer} no-player + ${realWorld.unresolved} open = ${answered + noPlayer + realWorld.unresolved} of ${realWorld.total}${residual === 0 ? " (exact)" : `  <-- ${residual} UNACCOUNTED`}`);
  }
  fs.writeFileSync("precision-errors.json", JSON.stringify(errorSamples, null, 2), "utf8");
  fs.writeFileSync("realworld-unresolved.json", JSON.stringify(realWorld.samples, null, 2), "utf8");
  if (ANSWERS_DIR) {
    fs.mkdirSync(ANSWERS_DIR, { recursive: true });
    fs.writeFileSync(path.join(ANSWERS_DIR, `answers-precision-${FROM}-${LIMIT}.json`), JSON.stringify(answers), "utf8");
  }
  console.log(`${"ALL".padEnd(16)} ${String(totC).padStart(7)} ${String(totW).padStart(7)}   ${((totC / (totC + totW)) * 100).toFixed(1)}%`);
  // Everything above is as it was. The section below comes after it, so a summary written before it is this one's
  // first lines byte for byte. None of its lines begins with ALL or says "left unresolved", the two things
  // .cache/debug/arm.sh's compare greps the section above for; the lines compare reads from it begin with
  // "damage frames: ", "  the pass over " or two spaces and then ALL, labelled- or broken-.
  reportOffGate(off);
}

function reportOffGate(off) {
  if (off.failed) {
    console.log(`\n=== hits the gate above leaves out: not reported, the shards' tallies of them could not be merged: ${off.failed} ===`);
    process.exitCode = 1;
    return;
  }
  const r = off.replays;
  const replaysSeen = r.games + r.recorded + r.notDoubles + r.unreadable;
  const closes = (counted, of) => (counted === of ? " (exact)" : `  <-- ${of - counted} UNACCOUNTED`);
  console.log(`
=== hits the gate above leaves out: the victim in no damage, capture or command-grab state ===`);
  console.log(
    `replays ${FROM + 1}-${FROM + r.inRange} of ${root}: ${r.games} doubles games older than Slippi ${RECORD_FROM} taken; skipped ${r.recorded} recorded by Slippi ${RECORD_FROM} or later (scripts/validate-instance-truth.mjs scores those against their record), ${r.notDoubles} not doubles, ${r.unreadable} unreadable${closes(replaysSeen, r.inRange)}`,
  );
  const hits = (pop) => off.kinds[`labelled-${pop}`].hits + off.kinds[`broken-${pop}`].hits;
  const classed = off.glass + off.selfDamaged + off.selfRecorded + hits("flinchless") + hits("thrown");
  console.log(
    `damage frames: ${off.taken}; not scored: ${off.glass} the magnifying glass (isMagnifyingGlassTick), ${off.selfDamaged} a fighter's own move (isSelfDamage), ${off.selfRecorded} lastHitBy naming the victim; scored: ${hits("flinchless")} flinchless, ${hits("thrown")} on a thrown fighter${closes(classed, off.taken)}`,
  );
  if (off.stopped) console.log(`  the pass over ${off.stopped} games stopped on a throw outside a resolver call, the rest of their hits unclassed: ${off.stops.map((s) => `${s.replay}: ${s.error}`).join("; ")}`);
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  const named = (m) => [...m].map(([method, n]) => `${method} ${n}`).join(", ");
  for (const [pop, label] of [
    ["flinchless", "flinchless hits (the victim in no state isBeingHit counts, src/doublesFlinchless.mjs)"],
    ["thrown", "hits on a thrown fighter (ThrownF, ThrownB, ThrownHi, ThrownLw: 239-242)"],
  ]) {
    const s = off.kinds[`labelled-${pop}`];
    const c = off.kinds[`broken-${pop}`];
    console.log(`${label}: ${s.hits + c.hits}; lastHitBy names another port of the game on ${s.hits} (labelled-${pop}, scored against that name, which may be one carried over: see "carried"), no other port on ${c.hits} (broken-${pop})`);
    let correct = 0;
    let wrong = 0;
    for (const e of s.stats.values()) {
      correct += e.correct;
      wrong += e.wrong;
    }
    const noPlayer = sum(s.noAttacker);
    const counted = correct + wrong + s.unresolved + noPlayer + s.threw;
    console.log(`  labelled-${pop}: ${correct} right + ${wrong} wrong + ${s.unresolved} open + ${noPlayer} no-player + ${s.threw} threw = ${counted} of ${s.hits}${closes(counted, s.hits)}${noPlayer ? ` (no player: ${named(s.noAttacker)})` : ""}`);
    console.log(`  method            correct   wrong   precision`);
    for (const [method, e] of [...s.stats].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
      console.log(`  ${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((100 * e.correct) / (e.correct + e.wrong)).toFixed(2)}%`);
    }
    console.log(`  ${"ALL".padEnd(16)} ${String(correct).padStart(7)} ${String(wrong).padStart(7)}   ${correct + wrong ? `${((100 * correct) / (correct + wrong)).toFixed(2)}%` : "n/a"}`);
    for (const [split, what] of [
      ["carried", "carried (lastHitBy as on the frame before, the victim neither freezing afresh nor coming out of a freeze)"],
      ["notCarried", "not carried"],
    ]) {
      const x = s[split];
      const n = x.right + x.wrong + x.open + x.noPlayer + x.threw;
      console.log(`    ${what}: ${x.right} right + ${x.wrong} wrong + ${x.open} open + ${x.noPlayer} no-player + ${x.threw} threw = ${n} of ${x.hits}${closes(n, x.hits)}`);
    }
    if (s.carried.hits + s.notCarried.hits !== s.hits) console.log(`    carried and not carried: ${s.carried.hits + s.notCarried.hits} of ${s.hits}${closes(s.carried.hits + s.notCarried.hits, s.hits)}`);
    const answered = sum(c.byMethod);
    const cNoPlayer = sum(c.noAttacker);
    const bCounted = answered + cNoPlayer + c.unresolved + c.threw;
    console.log(`  broken-${pop} (no ground truth): ${answered} answered + ${cNoPlayer} no-player + ${c.unresolved} open + ${c.threw} threw = ${bCounted} of ${c.hits}${closes(bCounted, c.hits)}`);
    for (const [method, n] of [...c.byMethod].sort((a, b) => b[1] - a[1])) console.log(`    resolved ${n} via ${method}`);
    if (cNoPlayer) console.log(`    ${cNoPlayer} with a cause but no player: ${named(c.noAttacker)}`);
  }
  fs.writeFileSync("precision-flinchless-thrown.json", JSON.stringify(off.samples, null, 2), "utf8");
  if (ANSWERS_DIR) {
    const dir = offAnswersDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `answers-precision-${FROM}-${LIMIT}.json`), JSON.stringify(off.answers), "utf8");
  }
  console.log(`${off.samples.length} of these hits answered wrong, left open, given no player or whose call threw, written to precision-flinchless-thrown.json (the first ${OFF_SAMPLES} of each kind, and of each kind's throws apart)${ANSWERS_DIR ? "; all their answers to <SDS_ANSWERS>-offgate" : ""}`);
}

if (SHARD_OUT) {
  fs.writeFileSync(SHARD_OUT, JSON.stringify(toShard(tally(walk(root).slice(FROM, LIMIT)))), "utf8");
} else if (WORKERS <= 1) {
  report(tally(walk(root).slice(FROM, LIMIT)));
} else {
  const total = walk(root).length;
  const end = Math.min(LIMIT, total);
  // Four slices a worker, no more than WORKERS running at once: replays differ in length, and with one slice each the
  // slowest set the time -- six slices of replays 0-600 took 139 s against one process's 283 s (22 Oct 2026).
  const span = Math.max(1, Math.ceil((end - FROM) / (WORKERS * 4)));
  const slices = [];
  for (let start = FROM; start < end; start += span) slices.push([start, Math.min(start + span, end)]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sds-precision-"));
  const self = fileURLToPath(import.meta.url);
  const run = ([from, to], i) =>
    new Promise((resolve, reject) => {
      const out = path.join(tmp, `shard-${i}.json`);
      const args = [self, root, "--from", String(from), "--limit", String(to), "--shard-json", out];
      if (NO_CACHE) args.push("--no-cache");
      const child = spawn(process.execPath, args, { stdio: ["ignore", "ignore", "pipe"] });
      let err = "";
      child.stderr.on("data", (d) => (err += d));
      child.on("close", (code) => (code === 0 ? resolve(fromShard(JSON.parse(fs.readFileSync(out, "utf8")))) : reject(new Error(`worker ${i} (${from}-${to}) exited ${code}: ${err.slice(-2000)}`))));
    });
  const shards = new Array(slices.length);
  let next = 0;
  const lane = async () => {
    while (next < slices.length) {
      const i = next++;
      shards[i] = await run(slices[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(WORKERS, slices.length) }, lane));
  fs.rmSync(tmp, { recursive: true, force: true });
  report(merge(shards));
}
