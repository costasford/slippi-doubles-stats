// Accuracy test on the hits the tool exists for, using the game's own answer.
//
// scripts/validate-precision.mjs can only score the resolver where the replay
// already names the attacker — a valid lastHitBy — because a broken hit has
// no answer to check against. Replays recorded by Slippi 3.16.0 or later do
// have one: the game's attack-instance record (attackerByInstance in
// src/resolveAttacker.mjs) names who hit a player even where lastHitBy is
// blank. So on those replays this takes the instance's answer as the
// truth for every damage frame it names someone on — labelled and broken
// hits alike — hides both lastHitBy and the instance from the resolver
// (instance resolution disabled), asks the rules to work the attacker out
// from everything else, and scores them separately on labelled and broken
// hits, per method. It also counts how often the instance and a valid
// lastHitBy disagree, which should be never. Every error goes to
// instance-errors.json in the working directory, and every broken hit the
// rules leave open, with the attacker the game names, to instance-open.json.
//
// The record is the best truth there is — over ~206k hits it has never named
// anyone but a valid lastHitBy — but it is the game's bookkeeping, not an
// oracle. Once in 497 games it credits an attack for damage that attack did
// not deal: a Fox's Shine hit a Marth in the middle of his down throw, the
// throw let go anyway and dealt its own 5% to the Sheik he was holding, and
// the game stamped that 5% with the Shine's attack instance (the Shine's own
// hit on the Marth, 4.00, is the same instance on the same frame, its 5%
// staled to 0.80). The rules answer the Marth there, which is where the
// damage came from, and are scored wrong for it. Counted with
// .cache/probe-interrupted-throws.mjs: twice over the 497 tuning games, once
// with the full signature. Too rare to score around, and left as it is.
//
// One of the four broken hits the rules still get wrong over games 2100-2800
// is confirmed to be this rather than a rules error. In Game_20260804T185838
// at frame 6193 a Falco grabs a Fox out of the air mid-throw -- his state goes
// 212 to 213 as the Fox's goes from thrown to pulled -- and the Jigglypuff who
// was throwing the Fox releases him anyway. The 5.00 the Fox takes is exactly
// her forward throw's release damage, and a grab deals nothing, so there is no
// reading on which the Falco dealt it. The record stamps it with the Falco's
// grab instance all the same. The rules answer the Jigglypuff and are scored
// wrong for being right.
//
// A note on the labelled hits this leaves open, since the number is large and
// invites work. Over the 700 held-out games it declines 290 of them, and they
// are not a backlog. 232 have no candidate at all -- nobody froze undamaged,
// inside their move's reach, with a move whose damage covers the tick -- so
// there is nothing to point at. 45 have exactly one, and the record names that
// player on 42.
//
// A last-resort rule for those 45 was written and measured and is not kept.
// It answers 57 more right and 10 more wrong across both held-out sets, a
// ratio this file accepts elsewhere, and it changes broken and flinchless hits
// on neither set. Nor on replays 1-600, which carry no attack-instance record
// at all and so lean on these rules for every one of their 2,597 broken hits:
// with the rule and without it, those come out identical, method for method,
// 0 left open either way. All it moves there is labelled hits, from 92,041
// right and 37 wrong to 92,068 and 42.
//
// Which is the point. A labelled hit has a valid lastHitBy and the resolver
// takes it, so the rules are never asked. Everything measured on this
// population is a test of the rules and not of the output, and a rule that
// only ever fires where the answer is already known buys a number nothing
// reads. The 290 are worth understanding and are not worth closing.
//
// Usage: node scripts/validate-instance-truth.mjs <folder> [--from N] [--limit N] [--records]

import "./lib/plain-env.mjs";
import fs from "node:fs";
import path from "node:path";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
// Parsing the replays is 99.6% of a run; scripts/lib/frame-cache.mjs keeps the
// fields src/ reads so a second run does not pay for it again. --no-cache
// forces a real parse, which is how the two are checked against each other.
const NO_CACHE = process.argv.includes("--no-cache");
const frameCache = await import("./lib/frame-cache.mjs");
const { attachFrameReads, readFrameReads } = await import("../src/frameReads.mjs");
// SDS_STRIP_TO=<version>: the resolver reads a copy of each game's frames with every field Slippi added after that
// version taken off, the truth still read off the original (scripts/lib/strip-fields.mjs; the improvements plan, item 4
// of "Research and accuracy"). Unset, the resolver reads the frames the harness reads, as before.
const STRIP_TO = process.env.SDS_STRIP_TO || null;
const { strippedFrames, strippedSet } = await import("./lib/strip-fields.mjs");
const { readStageId } = await import("../src/replayFlags.mjs");
// SDS_KEEP_LAST_HIT_BY=1: the victim's lastHitBy left as recorded on the asked frame, only the record hidden -- the
// shipped path, which answers with a valid lastHitBy ahead of every rule (resolveAttacker's "raw" step), as a replay
// older than the record is read. Unset, both are hidden, the rules measured standing alone, as every harness here does.
const KEEP_LAST_HIT_BY = process.env.SDS_KEEP_LAST_HIT_BY === "1";
if (STRIP_TO) console.log(`stripped to Slippi ${STRIP_TO}: ${Object.entries(strippedSet(STRIP_TO)).filter(([, on]) => on).map(([k]) => k).join(", ")}`);
if (KEEP_LAST_HIT_BY) console.log("lastHitBy kept on the asked frame (SDS_KEEP_LAST_HIT_BY=1): the shipped path, not the rules alone");
const CACHE_DIR = frameCache.cacheDir(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const { SlippiGame, calcDamageTaken, characters } = await import("@slippi/slippi-js/node");
const { getMoveHitboxes, getMoveHitFrameWindows, windowFrame } = await import("../src/framedata.mjs");
const { windowCounter } = await import("../src/scriptClock.mjs");
// The same test resolveAttacker's own isOnHitFrame makes, replicated rather than
// exported: whether the counter -- the script's own clock where one is put on the
// post (windowCounter; script-clock, src/scriptClock.mjs) -- wrapped by the move's
// length, lands on a real hit-frame window. Only used to label an open hit, never
// to resolve one. Its fold windowFrame's since 20 Nov 2026, as the original's (last-frame,
// src/framedata.mjs).
const onAHitFrame = (name, post) => {
  const counter = windowCounter(post);
  return getMoveHitFrameWindows(name, post.actionStateId).some(({ totalFrames, start, end }) => {
    const loopFrame = windowFrame(name, post.actionStateId, counter, totalFrames);
    return loopFrame >= start && loopFrame <= end;
  });
};
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { isMagnifyingGlassTick, glassTickDiagnostics, isSelfDamage, isCargoBreakout } = await import("../src/magnifyingGlass.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");
// The hits the three kinds below do not score, each in a kind of its own with the truth it is scored against named
// (7 Nov 2026; scripts/lib/more-kinds.mjs, OUTSTANDING.md section 3, "Every hit scored"). Their tallies, answers rows and
// seventh file are their own, so nothing the three kinds report moves.
const more = await import("./lib/more-kinds.mjs");
const M = more.moreTallies();

// Every answer, for netting two arms hit by hit rather than by their totals
// (scripts/diff-answers.mjs): SDS_ANSWERS=<dir> writes <dir>/answers-instance-<from>-<limit>.json,
// one [replay, frame, victim, kind, truth, answer, method] row per hit the rules are asked. A
// replay is named by scripts/lib/replay-label.mjs, never by its file name. Off unless set.
const ANSWERS_DIR = process.env.SDS_ANSWERS || null;
const answers = [];

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const INVALID_SENTINEL = 6;
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
// --records (5 Nov 2026): score instead the replays recorded before Slippi 3.16 that carry a regenerated record
// (scripts/regenerate-replays.mjs, scripts/lib/regenerated-record.mjs; OUTSTANDING.md section 3, "A truth for the older
// replays: Slippi's playback build regenerates them with the record -- measured, not run"): the record grafted onto the
// original's own frames, which the rules read as they stand, and only the frames before the regenerated game's first
// difference from its original scored. Every other replay is skipped, so a run speaks of those replays alone. Off
// unless given.
const RECORDS = process.argv.includes("--records");
const records = RECORDS ? await import("./lib/regenerated-record.mjs") : null;
const RECORD_DIR = RECORDS ? records.recordDir(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")) : null;
let recordsGrafted = 0;
// A sidecar refused as not its game's (graftRecord: its name, size, last frame or characters differ), apart from one
// that could not be used at all (unreadable, an unknown version, or a graft that threw).
let recordsRefused = 0;
let recordsUnusable = 0;
// Games with a first difference at all, and the damage frames past it, by the kind they would have been scored as
// (lastHitBy and the victim's state, which do not read the record).
let gamesCut = 0;
let pastFirstDifference = 0;
const withheld = { labelled: 0, broken: 0, flinchless: 0 };
const takes = (s) => s?.players && s.players.length >= 3 && (RECORDS ? !atLeast(s.slpVersion, "3.16.0") : atLeast(s.slpVersion, "3.16.0"));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const kinds = {
  labelled: { hits: 0, noTruth: 0, unresolved: 0, byMethod: new Map() },
  broken: { hits: 0, noTruth: 0, unresolved: 0, byMethod: new Map() },
  // Hits that put the victim in no damage state at all — a laser at neutral,
  // a hit on someone lying on the ground. Every harness here used to stop at
  // the same gate the conversion computer did and never see them; they are
  // 1.4% of the damage in a game. Scored on their own because they are a
  // different population, not because they are held to a different standard.
  flinchless: { hits: 0, noTruth: 0, unresolved: 0, byMethod: new Map() },
};
let games = 0;
let selfRecorded = 0;
// Damage a fighter's own move dealt them (src/magnifyingGlass.mjs, isSelfDamage): no hit, the record unmoved.
let selfDamaged = 0;
// A Donkey Kong's 10 as the fighter he carries mashes free (isCargoBreakout): no hit, his record unmoved. On by default
// since 1 Nov 2026, SDS_NO_CARGO_BREAKOUT=1 turning it off; arm b4 counted 3 over the main collection, the three
// recorded breakouts, its unrecorded broken hits going 252 to 249 (.cache/full-b3d.txt, .cache/full-b4.txt), and none
// in the second set.
let cargoBreakouts = 0;
let selfDisagrees = 0;
const unrecorded = { broken: [] };
let instanceDisagreesWithLastHitBy = 0;
const disagreementSamples = [];
// Hits where Melee's own record names the wrong player, so the ground truth is
// wrong and a correct rule gets marked incorrect. See scripts/known-bad-truth.json
// for the bar an entry has to meet. This is the only hand adjustment to a measured
// number anywhere in the project, so it is built to fail loudly rather than drift:
// an entry without evidence is refused, an entry whose recordNames disagrees with
// what the record actually says on that frame is refused (which is what catches a
// stale entry after any data change, instead of silently correcting some other
// hit), and every applied exception is printed on every run.
const knownBad = new Map();
{
  const raw = JSON.parse(fs.readFileSync(new URL("known-bad-truth.json", import.meta.url), "utf8"));
  for (const e of raw.entries ?? []) {
    if (!e.evidence || String(e.evidence).trim().length < 40) throw new Error(`known-bad-truth.json: ${e.file} f${e.frame} has no usable evidence. An entry without evidence is not admissible.`);
    if (!Number.isInteger(e.recordNames) || !Number.isInteger(e.actualAttacker)) throw new Error(`known-bad-truth.json: ${e.file} f${e.frame} needs both recordNames and actualAttacker as port numbers.`);
    if (e.recordNames === e.actualAttacker) throw new Error(`known-bad-truth.json: ${e.file} f${e.frame} corrects a port to itself.`);
    knownBad.set(`${e.file}|${e.frame}|${e.victim}`, e);
  }
}
const exceptionsApplied = [];
const exceptionsStale = [];

const errors = [];
// Answers naming a cause but no player, by mechanic. Not scored.
const noPlayer = new Map();
const open = [];
const openFlinchless = [];
// Labelled hits the rules leave open. These were counted and never recorded, which
// is the same mistake this file already fixed for flinchless hits one comment down,
// and by now it is the largest unexamined population here: 235 over the whole
// collection against 86 answered wrongly. They are never asked in production -- a
// labelled hit has a valid lastHitBy and the resolver takes it -- but they are the
// proxy for the pre-3.16 broken hits nothing can check, so a gap here is a gap there.
// (Superseded in part, 5 Nov 2026: a truth can be had for those, by regenerating the
// replay in Slippi's playback build -- OUTSTANDING.md section 3, "A truth for the older
// replays: Slippi's playback build regenerates them with the record -- measured, not run".)
const openLabelled = [];
const flinchlessDiag = [];

// An unrecorded broken hit's carrier, live on its frame: the record's one carrier (attackerByInstance), where every item
// on the frame carrying the victim's instance is that carrier's, or where the carrier's own post or Nana's carries it. Over
// c1c8796's unrecorded hits (the sidecars' 677, the native sets' 249 and 89) 1,014 were carried by a Fox's laser, type
// 54, or his Blaster, 74, and one by the Fox's own post, 20261014T170010 f8457 (.cache/debug/every-hit/carrier.mjs).
function liveCarrier(frames, k, v, idxs) {
  const f = frames[k];
  const inst = f?.players[v]?.post?.instanceHitBy;
  const truth = attackerByInstance(frames, k, v, idxs);
  if (!inst || truth === null) return null;
  const items = (f.items ?? []).filter((it) => it.instanceId === inst);
  if (items.length && items.every((it) => it.owner === truth)) return { truth, how: `item ${[...new Set(items.map((it) => it.typeId))].sort((a, b) => a - b).join("/")}` };
  if (f.players[truth]?.post?.instanceId === inst || f.followers?.[truth]?.post?.instanceId === inst) return { truth, how: "the carrier's own post" };
  return null;
}
// Why the record names nobody: the same reading of every frame attackerByInstance makes (src/resolveAttacker.mjs,
// instanceIndex), kept here because that index is not exported.
const carriersOf = new WeakMap();
function silentWhy(frames, k, v, idxs) {
  const inst = frames[k]?.players[v]?.post?.instanceHitBy;
  if (!inst) return "no instance";
  let ix = carriersOf.get(frames);
  if (!ix) {
    ix = { fighters: new Map(), items: new Map() };
    const add = (map, id, p) => id && (map.get(id) ?? map.set(id, new Set()).get(id)).add(p);
    for (const fr of Object.values(frames)) {
      for (const p of idxs) {
        add(ix.fighters, fr?.players?.[p]?.post?.instanceId, p);
        add(ix.fighters, fr?.followers?.[p]?.post?.instanceId, p);
      }
      for (const it of fr?.items ?? []) if (it.owner != null && idxs.includes(it.owner)) add(ix.items, it.instanceId, it.owner);
    }
    carriersOf.set(frames, ix);
  }
  const c = ix.fighters.get(inst) ?? ix.items.get(inst);
  return !c ? "an instance nothing carries" : c.size > 1 ? `an instance ${c.size} carry` : "an instance one carries";
}
// A frame counted as no hit, read against the record and the freeze: the victim's instance moving, or a fresh freeze
// beginning, would say a hit landed after all.
function noteAside(name, c) {
  const a = (M.setAside[name] ??= { frames: 0, instanceMoved: 0, freshFreeze: 0 });
  a.frames++;
  const hl = c.post.hitlagRemaining ?? 0;
  const prevHl = c.prevPost.hitlagRemaining ?? 0;
  const moved = c.post.instanceHitBy !== c.prevPost.instanceHitBy;
  const froze = hl > 0 && !(prevHl > 0 && hl < prevHl);
  if (moved) a.instanceMoved++;
  if (froze) a.freshFreeze++;
  if ((moved || froze) && M.asideSamples.filter((s) => s.kind === name).length < 25) M.asideSamples.push({ kind: name, file: c.base, frame: c.k, victim: c.v, dmg: Number(c.dmg.toFixed(2)), victimSt: c.st, moved, froze, hitlag: hl, hitlagBefore: prevHl });
}
// The resolver's answer for victim v on frame k with both answers hidden on that one frame, everything else as
// recorded -- on the frames given, the stripped copy where SDS_STRIP_TO is set.
function askBlind(F, k, v, idxs, charByIdx) {
  const post = F[k].players[v].post;
  const originalRaw = post.lastHitBy;
  const originalInstance = post.instanceHitBy;
  if (!KEEP_LAST_HIT_BY) post.lastHitBy = INVALID_SENTINEL;
  post.instanceHitBy = 0;
  try {
    return resolveAttacker(F[k], v, idxs, charByIdx, F, k);
  } finally {
    post.lastHitBy = originalRaw;
    post.instanceHitBy = originalInstance;
  }
}
// Ask the rules about one of these hits, blinded as the three kinds' hits are, and score them against `truth`.
function askMore(name, truth, from, c) {
  const kind = more.kindOf(M, name);
  kind.hits++;
  more.bump(kind.truthFrom, from);
  const { post } = c;
  const guess = askBlind(c.rframes, c.k, c.v, c.idxs, c.charByIdx);
  if (ANSWERS_DIR) answers.push([replayLabel(c.file), c.k, c.v, name, truth, guess?.index ?? null, guess?.method ?? null]);
  const tp = c.f.players[truth]?.post;
  const dist = (p) => (p ? Number(Math.hypot(p.positionX - post.positionX, p.positionY - post.positionY).toFixed(1)) : null);
  const row = { file: c.base, frame: c.k, victim: c.v, kind: name, truth, truthFrom: from, dmg: Number(c.dmg.toFixed(2)), victimSt: c.st, victimHitlag: post.hitlagRemaining, truthSt: tp?.actionStateId, truthStBefore: c.prev.players[truth]?.post?.actionStateId, truthHitlag: tp?.hitlagRemaining, truthDist: dist(tp) };
  if (!guess) {
    kind.unresolved++;
    M.open.push(row);
    return;
  }
  if (guess.index == null) {
    kind.noPlayer++;
    M.noPlayer.push({ ...row, method: guess.method });
    return;
  }
  if (!kind.byMethod.has(guess.method)) kind.byMethod.set(guess.method, { correct: 0, wrong: 0 });
  const e = kind.byMethod.get(guess.method);
  if (guess.index === truth) e.correct++;
  else {
    e.wrong++;
    const gp = c.f.players[guess.index]?.post;
    M.errors.push({ ...row, guess: guess.index, method: guess.method, guessSt: gp?.actionStateId, guessDist: dist(gp) });
  }
}

// SDS_ONLY_WALK=<file>: only the replays at the walk indices the file lists (a JSON array, or an object whose `walk`
// is one), inside --from and --limit as ever -- written by scripts/count-rebuild.mjs, the games whose rebuilt fields a
// change to src/rebuiltFields.mjs moved, where no other game's answer can move. Unset, every replay in the range.
const ONLY_WALK = process.env.SDS_ONLY_WALK ? new Set([].concat(JSON.parse(fs.readFileSync(process.env.SDS_ONLY_WALK, "utf8"))?.walk ?? JSON.parse(fs.readFileSync(process.env.SDS_ONLY_WALK, "utf8")))) : null;
for (const [walkIndex, file] of walk(root).map((f, i) => [i, f]).slice(FROM, LIMIT)) {
  if (ONLY_WALK && !ONLY_WALK.has(walkIndex)) continue;
  if (RECORDS && !fs.existsSync(records.recordPath(RECORD_DIR, file))) continue;
  let settings, frames;
  // The frame a grafted record stops being trusted at (--records); every frame otherwise.
  let trustBefore = Infinity;
  try {
    // --no-cache reads the replay through slippi-js exactly as before, the
    // readings a cached read attaches put on off the file as well (below), so
    // comparing a cached run against one checks the cache's field list for
    // completeness and not merely its round trip.
    const cached = NO_CACHE ? null : frameCache.read(CACHE_DIR, file);
    if (cached) {
      ({ settings, frames } = cached);
    } else {
      const game = new SlippiGame(file);
      settings = game.getSettings();
      if (!takes(settings)) continue;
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
    if (!takes(settings)) continue;
    if (RECORDS) {
      const { rec } = records.loadRecord(RECORD_DIR, file);
      if (!rec) {
        recordsUnusable++;
        continue;
      }
      let at = null;
      try {
        at = records.graftRecord(frames, rec, settings.players, file);
      } catch {
        recordsUnusable++;
        continue;
      }
      if (at == null) {
        recordsRefused++;
        continue;
      }
      recordsGrafted++;
      trustBefore = at;
      if (Number.isFinite(at)) gamesCut++;
    }
  } catch {
    continue;
  }
  games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  // What the resolver reads: the frames themselves, or the copy stripped to SDS_STRIP_TO (above).
  const rframes = STRIP_TO ? strippedFrames(frames, settings.players, readStageId(file), STRIP_TO) : frames;
  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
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
      // Positive, not merely non-zero: a respawn drops the percent back to
      // nothing, and until this harness looked past the damage states that
      // read as a frame with a hundred-odd points of "damage" on it.
      if (!(dmg > 0)) continue;
      // what askMore and noteAside read (scripts/lib/more-kinds.mjs)
      const c = { file, base, f, prev, k, v, idxs, charByIdx, frames, rframes, post, prevPost, dmg, st: post.actionStateId };
      if (k >= trustBefore) {
        pastFirstDifference++;
        const was = post.lastHitBy;
        withheld[!isBeingHit(post.actionStateId) ? "flinchless" : was != null && idxs.includes(was) && was !== v ? "labelled" : "broken"]++;
        // Past the first difference the record is grafted as 0 (graftRecord), the regenerated game's being another game's
        // there. lastHitBy is the original's own field, and scores every hit it is valid on, in kinds of their own
        // (7 Nov 2026); the frames counted as no hit are counted as they are below, and the rest have no truth.
        if (isMagnifyingGlassTick(post, prevPost, { frames, frameNumber: k, playerIndex: v })) more.bump(M.pastSetAside, "glass");
        else if (isSelfDamage(post, prevPost)) more.bump(M.pastSetAside, "a fighter's own move");
        else if (isCargoBreakout(post, prevPost)) more.bump(M.pastSetAside, "a breakout");
        else if (was == null || !idxs.includes(was)) M.pastUnscored[!isBeingHit(post.actionStateId) ? "flinchless" : "broken"]++;
        else askMore(was === v ? "self-past" : !isBeingHit(post.actionStateId) ? "flinchless-past" : "labelled-past", was, "lastHitBy", c);
        continue;
      }
      const st = post.actionStateId;
      const flinchless = !isBeingHit(st);
      let diagRow = null;
      // Damage with no attacker to find: see src/magnifyingGlass.mjs. In every population,
      // not only the flinchless one it used to be asked of: the game's own offscreen bit
      // (post.stateFlags) finds glass ticks on fighters still tumbling from the hit that
      // sent them off the screen, and those were being scored as labelled hits against an
      // attack-instance record that never moved -- the last attacker's, carried over,
      // since nobody hit them (OUTSTANDING.md 8h).
      const isGlass = isMagnifyingGlassTick(post, prevPost, { frames, frameNumber: k, playerIndex: v });
      // Every flinchless candidate is written down with how far the nearest
      // fighter and the nearest item were, glass or not.
      //
      // The REACH in src/magnifyingGlass.mjs is called out in its own comment
      // as the weakest-justified number in that file and the first thing to
      // re-run against a third sample, and the sweep that set it moved the
      // fighter distance and the item distance together as one constant. They
      // are not the same question: the real evidence that no hitbox connected
      // is that the victim has no hitlag, and the distances are a second
      // opinion. Recording both distances per hit lets any radius, and any
      // pair of radii, be scored offline from one pass instead of one full run
      // per candidate value.
      if (flinchless) {
        const g = glassTickDiagnostics(post, prevPost, { frames, frameNumber: k, playerIndex: v });
        diagRow = {
          file: base,
          frame: k,
          victim: v,
          glass: isGlass,
          dmg: Number(dmg.toFixed(2)),
          hitlag: post.hitlagRemaining ?? 0,
          victimSt: st,
          tickShape: g?.tickShape ?? false,
          farFromStage: g?.farFromStage ?? false,
          partnerTick: g?.partnerTick ?? false,
          others: g?.others ?? 0,
          nearFighter: g?.nearFighter ?? null,
          nearItem: g?.nearItem ?? null,
          items: (f.items ?? []).length,
          y: Number(post.positionY.toFixed(1)),
        };
        flinchlessDiag.push(diagRow);
      }
      if (isGlass) {
        noteAside("glass", c);
        continue;
      }
      if (isSelfDamage(post, prevPost)) {
        selfDamaged++;
        noteAside("a fighter's own move", c);
        continue;
      }
      if (isCargoBreakout(post, prevPost)) {
        cargoBreakouts++;
        noteAside("a breakout", c);
        continue;
      }
      const raw = post.lastHitBy;
      // A player's own attack landing on them (Link's bomb) is recorded as
      // such, and the resolver takes that as it is ("self"), so it's neither a
      // labelled hit for the rules to reconstruct nor a broken one.
      // (Since 7 Nov 2026 the rules are asked of them all the same, in a kind of their own, as a proxy for the broken hits
      // that were a fighter's own: scored against the record where it names someone, lastHitBy where it names nobody.)
      if (raw === v && idxs.includes(raw)) {
        selfRecorded++;
        const truth = attackerByInstance(frames, k, v, idxs);
        if (truth !== null && truth !== v) selfDisagrees++;
        askMore("self", truth ?? v, truth !== null ? "the record" : "lastHitBy", c);
        continue;
      }
      const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
      // Damage the game recorded no hit for: the victim's instance-hit-by is
      // unchanged, they didn't freeze fresh, and no freeze ran out (a phantom
      // hit's half damage lands as the freeze it started ends). What the
      // instance names then is left over from an earlier hit — a Donkey Kong
      // who lost the player on his shoulders took 10% with the record still
      // naming a Marth's attack from long before, which is the game charging
      // him for the breakout ("Donkey Kong (SSBM)", Kong Karry: 10%). (Corrected
      // 31 Oct 2026 with the decomp's reading beside the wiki's: ftCo_Shouldered_Anim,
      // ft/kinds/ftCommon/ftCo_Shouldered.c at doldecomp 598987c and 79b13a3,
      // puts the carried fighter's own throw slot 1 on him as their mash runs
      // out -- a 10 that Donkey Kong's TDonkeyThrowF, PlDk.dat subaction 262,
      // wrote on them -- and both credit calls on the way, ftColl_80078710(Donkey
      // Kong, carried), write the carried fighter's record, not his, so his
      // record stands on the frame; src/resolveAttacker.mjs,
      // resolveViaCargoBreakout.) (Since 1 Nov 2026 such a frame is counted apart
      // above, isCargoBreakout, and reaches this test only with
      // SDS_NO_CARGO_BREAKOUT=1.) The record can come a frame ahead of the
      // damage: a Captain Falcon's Falcon Dive records its catch as it grabs, and
      // deals its 5% on the next frame. Counted apart, not scored — for broken
      // hits only: a labelled hit's valid lastHitBy agrees with the instance
      // every time, and a hit landing again on a victim still frozen (a Fox's
      // multi-hit aerial) can leave both the instance and the freeze looking
      // unchanged.
      const hl = post.hitlagRemaining ?? 0;
      const prevHl = prevPost.hitlagRemaining ?? 0;
      const twoBack = frames[k - 2]?.players[v]?.post;
      const recorded = post.instanceHitBy !== prevPost.instanceHitBy || (twoBack && prevPost.instanceHitBy !== twoBack.instanceHitBy) || (hl > 0 && !(prevHl > 0 && hl < prevHl)) || (prevHl > 0 && hl === 0);
      // The test above is for a hit that froze its victim, which a flinchless
      // one by definition did not, so it is not asked of them.
      // (Since 7 Nov 2026 one whose instance is carried live on the frame by its carrier's item or post is scored in the
      // unmoved kind, liveCarrier; every one stays on this list, with what carries it.)
      if (!recorded && !labelled && !flinchless) {
        const carried = liveCarrier(frames, k, v, idxs);
        unrecorded.broken.push({ file: base, frame: k, victim: v, dmg: Number(dmg.toFixed(2)), victimSt: st, lastHitBy: raw, carrier: carried?.how ?? null });
        if (carried) {
          more.bump(M.unmovedHow, carried.how);
          askMore("unmoved", carried.truth, "the record", c);
        } else M.unrecordedUncarried++;
        continue;
      }
      const kind = flinchless ? kinds.flinchless : labelled ? kinds.labelled : kinds.broken;
      kind.hits++;
      let truth = attackerByInstance(frames, k, v, idxs);
      const bad = knownBad.get(`${base}|${k}|${v}`);
      if (bad) {
        // Refuse to correct a hit whose record no longer says what the entry
        // claims. That is the whole safeguard: if the cache, the parser or the
        // replay changes under this list, the run fails instead of quietly
        // rewriting the truth of a different hit.
        if (truth !== bad.recordNames) exceptionsStale.push(`${base} f${k} victim P${v}: entry says the record names P${bad.recordNames}, the record says ${truth === null ? "nothing" : "P" + truth}`);
        else {
          truth = bad.actualAttacker;
          exceptionsApplied.push(`${base} f${k} victim P${v}: record said P${bad.recordNames}, corrected to P${bad.actualAttacker} -- ${bad.evidence.slice(0, 110)}...`);
        }
      }
      if (truth === null) {
        kind.noTruth++;
        if (diagRow) diagRow.outcome = "noTruth";
        // A valid lastHitBy scores it instead, in a kind of its own (7 Nov 2026).
        if (labelled) {
          more.bump(M.silentWhy, silentWhy(frames, k, v, idxs));
          askMore(flinchless ? "flinchless-silent" : "labelled-silent", raw, "lastHitBy", c);
        }
        continue;
      }
      if (labelled) M.bothNamed++;
      if (labelled && truth !== raw) {
        instanceDisagreesWithLastHitBy++;
        if (disagreementSamples.length < 100) disagreementSamples.push(`${base} f${k} victim P${v} lastHitBy=${raw} instance=${truth} dmg=${dmg.toFixed(2)}`);
      }
      // Hide both answers on this one frame; everything else stays as recorded.
      const guess = askBlind(rframes, k, v, idxs, charByIdx);
      if (ANSWERS_DIR) answers.push([replayLabel(file), k, v, flinchless ? "flinchless" : labelled ? "labelled" : "broken", truth, guess?.index ?? null, guess?.method ?? null]);
      if (!guess) {
        kind.unresolved++;
        // Broken hits left open are hits the tool exists for, unanswered:
        // recorded with who the game says landed them.
        //
        // Flinchless hits left open go to their own list rather than this one.
        // They were counted and never recorded at all, which meant the 70 of
        // them over the whole collection could not be looked at without editing
        // this file first -- a bad place for the only unexamined population to
        // live. They stay separate because instance-open.json is quoted as the
        // count of broken hits nobody answered, and mixing kinds into it would
        // quietly change what that number means.
        if (flinchless) {
          const tp = f.players[truth]?.post;
          const was = prev.players[truth]?.post;
          openFlinchless.push({ file: base, frame: k, victim: v, truth, labelledToo: labelled, dmg: Number(dmg.toFixed(2)), victimSt: st, victimHitlag: post.hitlagRemaining, truthSt: tp?.actionStateId, truthStBefore: was?.actionStateId, truthHitlag: tp?.hitlagRemaining, truthDist: tp ? Number(Math.hypot(tp.positionX - post.positionX, tp.positionY - post.positionY).toFixed(1)) : null, items: (f.items ?? []).length });
        }
        if (diagRow) diagRow.outcome = "open";
        if (!labelled && !flinchless) {
          const tp = f.players[truth]?.post;
          const was = prev.players[truth]?.post;
          open.push({ file: base, frame: k, victim: v, truth, dmg: Number(dmg.toFixed(2)), victimSt: st, victimHitlag: post.hitlagRemaining, truthSt: tp?.actionStateId, truthStBefore: was?.actionStateId, truthHitlag: tp?.hitlagRemaining, truthDist: tp ? Number(Math.hypot(tp.positionX - post.positionX, tp.positionY - post.positionY).toFixed(1)) : null });
        }
        if (labelled && !flinchless) {
          const tp = f.players[truth]?.post;
          const was = prev.players[truth]?.post;
          const truthName = characters.getCharacterInfo(charByIdx.get(truth))?.name ?? null;
          // The two extra fields are what a rule would have to work with: whether the
          // disc has any hitbox for the state the truth was in, and whether they were
          // on one of its hit frames. "No hitbox at all" is a frame-data gap; "a
          // hitbox but not on a hit frame" is a timing question; both on and still
          // open is something else again.
          const truthState = tp && was && tp.percent - was.percent > 0.001 ? was.actionStateId : tp?.actionStateId;
          openLabelled.push({
            file: base,
            frame: k,
            victim: v,
            truth,
            truthName,
            dmg: Number(dmg.toFixed(2)),
            victimSt: st,
            victimHitlag: post.hitlagRemaining,
            truthSt: tp?.actionStateId,
            truthStBefore: was?.actionStateId,
            truthHitlag: tp?.hitlagRemaining,
            truthDist: tp ? Number(Math.hypot(tp.positionX - post.positionX, tp.positionY - post.positionY).toFixed(1)) : null,
            truthHasHitbox: truthName != null && truthState != null ? (getMoveHitboxes(truthName, truthState)?.length ?? 0) > 0 : null,
            truthOnHitFrame: truthName != null && tp != null ? onAHitFrame(truthName, tp) : null,
            items: (f.items ?? []).length,
          });
        }
        continue;
      }
      // An answer with a cause and no player: the magnifying glass charges a
      // point to anybody off camera and sets no attacker, so both the
      // instance record and lastHitBy still name whoever last really
      // connected. Scoring it against either would be scoring it against a
      // name from earlier. Counted apart, as in scripts/validate-precision.mjs
      // -- which was taught this first, and this one was not, so 239 of these
      // came out as wrong answers on the next run and the labelled error count
      // went from 27 to 266.
      if (guess.index == null) {
        noPlayer.set(guess.method, (noPlayer.get(guess.method) ?? 0) + 1);
        if (diagRow) diagRow.outcome = "noPlayer:" + guess.method;
        continue;
      }
      if (!kind.byMethod.has(guess.method)) kind.byMethod.set(guess.method, { correct: 0, wrong: 0 });
      const e = kind.byMethod.get(guess.method);
      if (diagRow) {
        diagRow.outcome = guess.index === truth ? "correct" : "wrong";
        diagRow.method = guess.method;
      }
      if (guess.index === truth) e.correct++;
      else {
        e.wrong++;
        const gp = f.players[guess.index]?.post;
        const tp = f.players[truth]?.post;
        const d = (a, b) => (a && b ? Number(Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY).toFixed(1)) : null);
        errors.push({ file: base, frame: k, victim: v, kind: flinchless ? "flinchless" : labelled ? "labelled" : "broken", truth, guess: guess.index, method: guess.method, dmg: Number(dmg.toFixed(2)), victimSt: st, guessSt: gp?.actionStateId, guessDist: d(gp, post), truthSt: tp?.actionStateId, truthDist: d(tp, post) });
      }
    }
  }
}

if (ANSWERS_DIR) {
  fs.mkdirSync(ANSWERS_DIR, { recursive: true });
  // a --records run's answers by a name of their own, so one sharing a folder with a recorded run's does not replace it
  fs.writeFileSync(path.join(ANSWERS_DIR, `answers-${RECORDS ? "records" : "instance"}-${FROM}-${LIMIT}.json`), JSON.stringify(answers), "utf8");
}

// One slice of a parallel run (scripts/measure.mjs): hand the tallies back as
// JSON and let the runner do the reporting. The work is identical either way.
const shardOut = process.argv.includes("--shard-json") ? process.argv[process.argv.indexOf("--shard-json") + 1] : null;
if (shardOut) {
  fs.writeFileSync(
    shardOut,
    JSON.stringify({
      games,
      recordsGrafted,
      recordsRefused,
      recordsUnusable,
      gamesCut,
      pastFirstDifference,
      withheld,
      selfRecorded,
      selfDisagrees,
      selfDamaged,
      cargoBreakouts,
      instanceDisagreesWithLastHitBy,
      noPlayer: [...noPlayer],
      kinds: Object.fromEntries(Object.entries(kinds).map(([name, k]) => [name, { hits: k.hits, noTruth: k.noTruth, unresolved: k.unresolved, byMethod: [...k.byMethod] }])),
      errors,
      open,
      openFlinchless,
      openLabelled,
      flinchlessDiag,
      exceptionsApplied,
      exceptionsStale,
      unrecorded: unrecorded.broken,
      more: more.serialize(M),
    }),
    "utf8",
  );
  process.exit(0);
}

if (RECORDS) {
  console.log(`replays ${FROM + 1}-${LIMIT === Infinity ? "end" : LIMIT} of ${root}: ${games} games recorded before Slippi 3.16, each with a regenerated record grafted on (--records)`);
  console.log(`records refused as not their game's: ${recordsRefused}; unusable (unreadable, an unknown version, or a graft that failed): ${recordsUnusable}`);
  console.log(`games with a first difference from their regeneration: ${gamesCut}; damage frames past it (not scored against the record; against lastHitBy below): ${pastFirstDifference} (by lastHitBy and state: labelled ${withheld.labelled}, broken ${withheld.broken}, flinchless ${withheld.flinchless})`);
} else console.log(`replays ${FROM + 1}-${LIMIT === Infinity ? "end" : LIMIT} of ${root}: ${games} games recorded by Slippi 3.16.0 or later`);
if (noPlayer.size) {
  console.log(`damage with a cause but no player (not scored): ${[...noPlayer.values()].reduce((a, b) => a + b, 0)} (${[...noPlayer].map(([k, n]) => `${k} ${n}`).join(", ")})`);
}
console.log(`instance names someone other than a valid lastHitBy: ${instanceDisagreesWithLastHitBy}`);
console.log(`hits lastHitBy records as the victim's own (taken as is; scored apart, the self kind below): ${selfRecorded}; the instance names someone else on ${selfDisagrees}`);
console.log(`frames a fighter's own move damaged them, no hit (isSelfDamage; not scored): ${selfDamaged}`);
if (cargoBreakouts) console.log(`frames a Kong Karry breakout damaged its Donkey Kong, no hit (isCargoBreakout; not scored): ${cargoBreakouts}`);
console.log(`broken hits with no hit recorded (not scored here; the unmoved kind below where a carrier is live): ${unrecorded.broken.length} (written to instance-unrecorded.json)`);
for (const s of disagreementSamples) console.log(`  ${s}`);
for (const [name, kind] of Object.entries(kinds)) {
  const scored = kind.hits - kind.noTruth;
  let correct = 0;
  let wrong = 0;
  for (const e of kind.byMethod.values()) {
    correct += e.correct;
    wrong += e.wrong;
  }
  console.log(`\n${name} hits: ${kind.hits}, the instance names the attacker on ${scored}`);
  console.log(`  rules answer ${correct + wrong} (${scored ? ((100 * (correct + wrong)) / scored).toFixed(1) : 0}%), leave ${kind.unresolved} open`);
  console.log(`  method            correct   wrong   precision`);
  for (const [method, e] of [...kind.byMethod].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
    console.log(`  ${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((100 * e.correct) / (e.correct + e.wrong)).toFixed(2)}%`);
  }
  console.log(`  ${"ALL".padEnd(16)} ${String(correct).padStart(7)} ${String(wrong).padStart(7)}   ${correct + wrong ? ((100 * correct) / (correct + wrong)).toFixed(2) : "n/a"}%`);
}
more.print(M, { records: RECORDS, disagreements: instanceDisagreesWithLastHitBy });
if (exceptionsStale.length) {
  console.error(`
STALE known-bad-truth.json entries -- refusing to correct these:`);
  for (const line of exceptionsStale) console.error(`  ${line}`);
  console.error(`Fix or remove the entry. Nothing was corrected for those hits.`);
}
if (exceptionsApplied.length) {
  console.log(`
${exceptionsApplied.length} ground-truth exception${exceptionsApplied.length === 1 ? "" : "s"} applied (scripts/known-bad-truth.json):`);
  for (const line of exceptionsApplied) console.log(`  ${line}`);
}
fs.writeFileSync("instance-errors.json", JSON.stringify(errors, null, 2), "utf8");
console.log(`\n${errors.length} errors written to instance-errors.json`);
fs.writeFileSync("instance-open.json", JSON.stringify(open, null, 2), "utf8");
console.log(`${open.length} broken hits left open written to instance-open.json`);
fs.writeFileSync("instance-open-labelled.json", JSON.stringify(openLabelled, null, 2), "utf8");
console.log(`${openLabelled.length} labelled hits left open written to instance-open-labelled.json`);
fs.writeFileSync("instance-open-flinchless.json", JSON.stringify(openFlinchless, null, 2), "utf8");
console.log(`${openFlinchless.length} flinchless hits left open written to instance-open-flinchless.json (${openFlinchless.filter((h) => h.labelledToo).length} of them carry a valid lastHitBy, so the replay answers those itself)`);
fs.writeFileSync("instance-unrecorded.json", JSON.stringify(unrecorded.broken, null, 2), "utf8");
more.write(M);
