// How is a fighter held on the ground hit? Three mechanisms counted over their whole population, the attack-instance
// record as the truth -- the censuses OUTSTANDING.md 2e asks for before any of its three proposed changes is built
// ("Six hits on a fighter held on the ground, scored by the regenerated record -- read, not built"; the readings and
// their adversary in .cache/debug/inv-held/workflow-readings.txt, its VERIFY section's what_to_measure, step 1).
//
// (a) The pummel's phase. On every frame a victim is held (223-232) on the frame and the one before, with exactly one
// holder among the players in a grab state (212-222) on both -- the holder the held split takes; here, so that it is
// this victim's holder and not another's, with no other port's Nana in a grab state and no other fighter held (223-232)
// on both frames, each counted apart by why -- and that holder in
// CatchAttack (217) on its pummel's hit frame (getPummelHitFrame's window, the counter wrapped by its loop), the holder
// is "arrived" (the counter entered the window this frame: not at that same 217 state and counter the frame before),
// "stood" (at the same 217 state and counter as the frame before: frozen there) or "neither". Each such frame, damage or
// none, is tallied against whether the frame's damage holds the pummel's staled figure -- the pummel's hitbox damage
// times its owner's stale factor, unhalved, as the resolver reads it: staleMoves.factor on the frame, and with
// beforeOwnAttack at the frame and the frame before -- alone, or with another source's figure beside it (the sources of
// (b)), and whether the record names the holder. The reading predicts arrived always holds the figure and stood never
// does, for a single-frame window: a pummel's hitbox lands on the frame its script makes it, hits each victim once
// (type-0 victims_1, no rehit: lbColl_80008688, lbColl_8000ACFC in ftColl_80078C70), and a fighter in hitlag runs no
// script (Fighter_procAnim), so it is not made again while its maker stands frozen at that counter (doldecomp/melee at
// 79b13a3 and 2f8eab8, read by the readers; inferred, the census is what checks it). Every counterexample is printed.
// The Ice Climbers' pummel and the multi-frame windows -- Donkey Kong 9-10, Peach 13-15, Jigglypuff 10-11, Zelda 6-8 --
// are counted apart, with "entered", "advanced" or "stood" for the phase, and predict nothing: whether each is one
// hitbox made or several is not read.
//
// (b) Two hits with a pummel. On each arrived frame of (a) whose damage exceeds the pummel's figure, the other sources
// as the held split takes them (resolveViaTwoSourceSplit with its holder, src/resolveAttacker.mjs): every other player
// frozen afresh or newly recoiling, not shielding, read at the frame before where hurt or recoiling, the hitboxes of
// their move out on the frame by its damage windows, each at its owner's stale factors, halved (ftCommonData x128, 0.5:
// inlineB3, every hit on a held fighter but the holder's), a smash up to its charge. A pummel figure and one source's
// summing to the damage is a pair, credited as ftColl_8007A06C credits it (read off the decomp at 79b13a3 by the
// readings): the strictly larger knockback, knockbackUnits with d the hitbox's whole damage unhalved and unstaled (a
// smash's charged), p the victim's percent before, truncated, plus the frame's sum (ftColl_80079AB0), a weight-set
// hitbox's fixed. A pair whose larger whole figure does not give the victim's freeze is kept apart, as the split drops
// it. The credit is tallied against the record, and every disagreement listed, with every frame no pair explains.
//
// (c) A sole connector on a held victim. scripts/probe-sole-connector.mjs's shape, restricted to a victim in 223-232 on
// the frame: the victim frozen afresh with damage, exactly one other fighter frozen afresh and unhurt in a state whose
// freeze can be their own landing (ownFreezePossible: a holder pulling or waiting cannot be one), nobody else hurt, no
// shield frozen, nobody recoiling. A connector who is a holder (pummelling or throwing) is counted apart -- the census is
// of a fighter not the holder. Tallied against the record by the probe's own columns (the connector's freeze fitting
// the victim's, the damage one hit's freeze), split by within or past the connector's move reach (getMoveReach, at
// least move timing's MOVE_HIT_FRAME_RADIUS, 30) and by the items within 45 of the victim not the connector's own:
// none, only a holder's hookshot (item types 62 and 63 owned by a fighter in a grab state on the frame), or another.
// Every disagreement with the record is listed, and every connector past reach.
//
// What it reimplements rather than calls, because the resolver exports only resolveAttacker and attackerByInstance: the
// state ranges and freeze tests (freshHitlag, ownFreezePossible, hitlagForWhole, as the resolver has them, and as
// scripts/probe-sole-connector.mjs already copies them); and the held split's sources and its knockback credit, written
// out from the split's own steps -- without its hitbox-side filter (sideForBoxes: a box that cannot hit the held
// victim's side is kept as a source here), its projectile sources (splitProjectileOptions; a frame with an item within
// 45 of the victim is flagged instead), or its gates on whether to answer at all (a freeze short of one hit, or no one
// option the whole; the electric freeze; the launch narrowing, which it asks only without a holder): the census asks
// the game's credit of every pair, not whether the rule would answer. A tie is reported as one, not given to the lower
// index, and the freeze is capped at 20 (ftCommonData x194, CLAUDE.md), which the resolver's hitlagForWhole does not
// cap.
//
// The stale factors are the stale simulator's own (createStaleMoves(resolveAttacker), a second simulator beside the
// resolver's, built alike), its broken hits resolved blinded as the harness resolves them; --stale-by-record resolves
// them with the record instead, and then the resolver is not asked. Which factor gave the pummel's figure is counted,
// because the two readings part on walk 570: the first nine pummels of the Mario's hold deal their figure only at
// beforeOwnAttack's factor, the table before the frame holding one push of the Marth's pummel too many -- booked on
// f10376 by the stale simulator's second-hit push (landHits, src/staleMoves.mjs) off his freeze as the Pikachu's jab
// landed on the Mario: the holder's shared freeze, not a landing, let through by the rule's test that the fighter hurt
// beside him was not hit by him, lastHitBy, which a grounded hold sets back to 6 (its trace,
// .cache/debug/inv-held/census/early-push-trace.mjs, 5 Nov 2026, the table built blinded; this census counts the same
// nine with it built off the record, --stale-by-record). The
// figures are compared to the frame's damage (hitDamage: the glass's point, a fighter's own move and a breakout's 10
// taken off) within 0.0002, a few float32 steps of a percent near 999, against the 0.01 a stale factor moves in.
//
// The truth: the record (attackerByInstance), on a 3.16+ replay its own, with --records the regenerated sidecar grafted
// onto the original's frames (scripts/lib/regenerated-record.mjs) and only the frames before its trust boundary read;
// scripts/known-bad-truth.json's corrections applied as scripts/validate-instance-truth.mjs applies them. A damage frame
// that harness would not score -- the glass's tick, a fighter's own move, a Kong Karry breakout, lastHitBy naming the
// victim, or a broken hit the record did not move for, its record an earlier hit's -- is tallied with its reason
// ("unscored"), by the harness's own tests, copied; a sole connector's frame whose record names nobody is counted as
// such, not dropped. Each counted damage frame is also asked of the resolver blinded as that harness blinds it
// (SDS_DISABLE_METHODS=instance, the victim's lastHitBy 6 and instanceHitBy 0 on the frame), its answer kept beside the
// census's in --out for netting (checked against the stored answers of .cache/answers-oracle-sample and
// .cache/answers-b8 on the five test games, 5 Nov 2026: 147 of 147 hits the same answer, method and truth;
// .cache/debug/inv-held/census/review-answers.mjs).
//
// Reads the frame cache and, with --records, the sidecars; a replay with no frame-cache entry is skipped and counted,
// never parsed. Games are named by walk index and stamp label only.
//
// Usage: node scripts/probe-held-mechanisms.mjs [--root <dir>] [--index <file>] [--from N] [--limit N] [--walk i,j]
//          [--records] [--stale-by-record] [--out <file.json>]
//   --root     the collection (default D:/Slippi/doubles); its index is .cache/replay-index.json there, and
//              .cache/replay-index-<folder name>.json for any other root (--index to name another)
//   --from, --limit  walk indices, --limit an END index (default every replay)
//   --walk     the games at these walk indices only
//   --records  the replays recorded before Slippi 3.16 that carry a regenerated sidecar, scored through it; without
//              it, the replays recorded by 3.16 or later, scored by their own record
//   --out      every counted frame of the three censuses, as JSON
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, "..");
const args = process.argv.slice(2);
const valueOf = (name) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : undefined;
};
// Forward slashes, as the kept indexes record their root: a root spelt otherwise would have replayIndex rebuild one.
const ROOT = (valueOf("--root") ?? "D:/Slippi/doubles").replace(/\\/g, "/").replace(/\/+$/, "");
const FROM = Number(valueOf("--from") ?? 0);
const LIMIT = Number(valueOf("--limit") ?? Infinity);
const WALKS = valueOf("--walk") ? valueOf("--walk").split(",").map(Number) : null;
const RECORDS = args.includes("--records");
const STALE_BY_RECORD = args.includes("--stale-by-record");
const OUT = valueOf("--out") ?? null;
const sameRoot = path.resolve(ROOT).toLowerCase() === path.resolve("D:/Slippi/doubles").toLowerCase();
const INDEX = valueOf("--index") ?? (sameRoot ? path.join(repo, ".cache", "replay-index.json") : path.join(repo, ".cache", `replay-index-${path.basename(path.resolve(ROOT))}.json`));

// Blinded as the harness blinds the resolver, before it is loaded: the switch is read once, at import.
if (!STALE_BY_RECORD) process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { characters } = await import("@slippi/slippi-js");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { createStaleMoves, moveIdOf } = await import("../src/staleMoves.mjs");
const { getPummelHitFrame, getMoveHitboxes, getMoveDamageWindows, getSmashCharge, getMoveReach } = await import("../src/framedata.mjs");
const { knockbackUnits, weightOf } = await import("../src/knockback.mjs");
const { hitDamage, isMagnifyingGlassTick, isSelfDamage, isCargoBreakout } = await import("../src/magnifyingGlass.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { charactersOnFrame } = await import("../src/replayFlags.mjs");
const fc = await import("./lib/frame-cache.mjs");
const records = await import("./lib/regenerated-record.mjs");
const { replayIndex } = await import("./lib/replay-index.mjs");

// As src/resolveAttacker.mjs has them.
const HELD_RANGE = [223, 232];
const GRABBING_RANGE = [212, 222];
const PUMMEL_STATE = 217;
const THROW_STATES = [219, 220, 221, 222];
const THROWN_STATES = [239, 240, 241, 242];
const DAMAGE_RANGE = [75, 91];
const GUARD_RANGE = [178, 182];
const REBOUND_STATES = [237, 238];
const MOVE_HIT_FRAME_RADIUS = 30;
const HELD_DAMAGE_SCALE = 0.5;
const SMASH_MOVE_IDS = [10, 11, 12];
const SOLE_FREEZE_ITEM_RADIUS = 45;
const HOOKSHOT_ITEMS = [62, 63];
const KNOCKBACK_EXACT_TIE = 0.001;
// Not the resolver's: see the header.
const HITLAG_CAP = 20;
const TOLERANCE = 2e-4;
const INVALID_SENTINEL = 6;

const inRange = (s, [a, b]) => s != null && s >= a && s <= b;
const fresh = (now, was) => !!now && now.hitlagRemaining != null && now.hitlagRemaining > 0 && !(was?.hitlagRemaining != null && now.hitlagRemaining === was.hitlagRemaining - 1);
const hurt = (now, was) => !!now && !!was && hitDamage(now, was) > 0.001;
const ownFreezePossible = (s) => !(inRange(s, DAMAGE_RANGE) || inRange(s, GUARD_RANGE) || REBOUND_STATES.includes(s)) && !(inRange(s, GRABBING_RANGE) && s !== PUMMEL_STATE && !THROW_STATES.includes(s));
const hitlagForWhole = (D, electric, crouching) => {
  const base = Math.trunc(D * Math.fround(1 / 3) + 3);
  const scaled = Math.trunc(base * (electric ? 1.5 : 1));
  return Math.min(crouching ? Math.trunc(scaled * (2 / 3)) : scaled, HITLAG_CAP);
};
// The victim's freeze from one hit of this damage, as scripts/probe-sole-connector.mjs reads it.
const oneHitFreezes = (d) => {
  const out = new Set();
  for (const whole of [Math.floor(d + 1e-4), Math.floor(d - 1e-3)]) {
    const base = Math.floor(whole / 3 + 3);
    for (const f of [base, Math.floor(base * 1.5)]) {
      out.add(f);
      out.add(Math.floor(f * (2 / 3)));
    }
  }
  return out;
};
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
const nameOf = (cb, i) => characters.getCharacterInfo(cb?.get(i))?.name ?? null;
const dist = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);
const r4 = (x) => (x == null ? null : Number(x.toFixed(4)));
const crouchedAt = (now, was) => (now?.crouchedAtHit != null ? now.crouchedAtHit : [0x27, 0x28].includes(was?.actionStateId));

// The record's corrections, as scripts/validate-instance-truth.mjs applies them.
const knownBad = new Map();
for (const e of JSON.parse(fs.readFileSync(path.join(here, "known-bad-truth.json"), "utf8")).entries ?? []) knownBad.set(`${e.file}|${e.frame}|${e.victim}`, e);
let correctionsApplied = 0;

const stale = createStaleMoves(resolveAttacker);
// Each factor with the reading that gave it: "table", the table before the frame; "own", the table before the move's
// first booked push (beforeOwnAttack) with the state read on the frame the source's state is read on, as the held split
// reads it; or "own-before", beforeOwnAttack with the state read the frame before, a reading the split does not take for
// the holder, kept apart so a figure only it gives shows. A factor two readings give is the first's.
function factorsOf(F, k, idxs, cb, j, moveId, stateFrames) {
  if (moveId == null) return [];
  const out = [{ f: stale.factor(F, k, idxs, cb, j, moveId), via: "table" }, ...stateFrames.map((stateFrame, n) => ({ f: stale.factor(F, k, idxs, cb, j, moveId, { beforeOwnAttack: true, stateFrame }), via: n === 0 ? "own" : "own-before" }))];
  const kept = new Map();
  for (const x of out) if (x.f != null && !kept.has(x.f)) kept.set(x.f, x);
  return [...kept.values()];
}

// The holder's pummel: each hitbox of 217 at each factor, unhalved.
function pummelOptions(F, k, idxs, cb, holder, name) {
  const boxes = (getMoveHitboxes(name, PUMMEL_STATE) ?? []).filter((b) => typeof b.damage === "number" && b.damage > 0);
  const factors = factorsOf(F, k, idxs, cb, holder, moveIdOf(name, PUMMEL_STATE), [k, k - 1]);
  const out = [];
  for (const box of boxes) for (const { f, via } of factors) out.push({ lo: Math.fround(box.damage * f), box, f, via, charge: 1 });
  return out;
}

// The other sources on the frame, as the held split takes them (see the header).
function sourcesOn(F, k, v, idxs, cb, cbFrame, holder) {
  const out = [];
  for (const j of idxs) {
    if (j === v || j === holder) continue;
    const now = F[k].players[j]?.post;
    const was = F[k - 1].players[j]?.post;
    const name = nameOf(cbFrame, j);
    if (!now || !was || !name) continue;
    const isHurt = hurt(now, was);
    const clanked = REBOUND_STATES.includes(now.actionStateId) && !REBOUND_STATES.includes(was.actionStateId);
    if (!fresh(now, was) && !clanked) continue;
    if (inRange(now.actionStateId, GUARD_RANGE) || inRange(was.actionStateId, GUARD_RANGE)) continue;
    const fromBefore = isHurt || clanked;
    const state = fromBefore ? was.actionStateId : now.actionStateId;
    const stateFrame = fromBefore ? k - 1 : k;
    const moveId = moveIdOf(name, state);
    if (moveId == null || moveId === 1) continue;
    let boxes = (getMoveHitboxes(name, state) ?? []).filter((b) => typeof b.damage === "number" && b.damage > 0);
    const counter = fromBefore ? was.actionStateCounter + (was.hitlagRemaining >= 2 ? 0 : 1) : now.actionStateCounter;
    const windows = getMoveDamageWindows(name, state);
    if (windows?.totalFrames) {
      const at = counter % windows.totalFrames;
      const out_ = boxes.filter((b) => (b.windows ?? []).some((w) => at >= w.start && at <= (w.end ?? windows.totalFrames - 1)));
      if (out_.length) boxes = out_;
    }
    if (!boxes.length) continue;
    const factors = factorsOf(F, k, idxs, cb, j, moveId, [stateFrame]);
    const charge = SMASH_MOVE_IDS.includes(moveId) ? (getSmashCharge(name, state)?.multiplier ?? 1.3671) : 1;
    const options = [];
    for (const box of boxes) for (const { f, via } of factors) options.push({ lo: Math.fround(box.damage * f) * HELD_DAMAGE_SCALE, box, f, via, charge });
    if (options.length) out.push({ who: j, name, state, counter, fromBefore, options });
  }
  return out;
}

const fits = (x, o) => x >= o.lo - TOLERANCE && x <= o.lo * o.charge + TOLERANCE;
// The frame's damage against the pummel's figures and the sources': which reading it is.
function decompose(damage, pummel, sources) {
  const alone = pummel.filter((p) => Math.abs(damage - p.lo) <= TOLERANCE);
  const pairs = [];
  for (const p of pummel) for (const s of sources) for (const o of s.options) if (fits(damage - p.lo, o)) pairs.push({ p, s, o, x: o.charge > 1 ? damage - p.lo : o.lo });
  const triples = [];
  if (!alone.length && !pairs.length)
    for (const p of pummel)
      for (let a = 0; a < sources.length; a++)
        for (let b = a + 1; b < sources.length; b++)
          for (const oa of sources[a].options) for (const ob of sources[b].options) if (oa.charge === 1 && ob.charge === 1 && Math.abs(damage - p.lo - oa.lo - ob.lo) <= TOLERANCE) triples.push({ p, sa: sources[a], oa, sb: sources[b], ob });
  const another = [];
  for (const s of sources) for (const o of s.options) if (fits(damage, o)) another.push({ s, o });
  const reading = !(damage > 0.001) ? "no damage" : !pummel.length ? "no figure" : alone.length ? "the pummel's alone" : pairs.length ? "the pummel's + one" : triples.length ? "the pummel's + two" : another.length ? "another's alone" : "unexplained";
  const holds = alone.length > 0 || pairs.length > 0 || triples.length > 0;
  // Which reading of the holder's factor the figure needed: the table before the frame, or only beforeOwnAttack's -- at
  // the frame's state, or only at the frame before's.
  const holding = [...alone, ...pairs.map((x) => x.p), ...triples.map((x) => x.p)];
  const via = !holds ? null : holding.some((x) => x.via === "table") ? "table" : holding.some((x) => x.via === "own") ? "own" : "own-before";
  return { reading, alone, pairs, triples, another, holds, via };
}

// A pair's credit as ftColl_8007A06C gives it, and the freeze it predicts (see the header).
function pairCredit(pair, holder, vNow, vWas, damage, weight) {
  const percent = Math.trunc(vWas.percent) + damage;
  const kbHolder = knockbackUnits(pair.p.box, pair.p.box.damage, percent, weight);
  const kbStriker = knockbackUnits(pair.o.box, pair.o.box.damage * (pair.o.charge > 1 ? pair.x / pair.o.lo : 1), percent, weight);
  const credit = kbHolder == null || kbStriker == null ? null : Math.abs(kbHolder - kbStriker) < KNOCKBACK_EXACT_TIE ? "tie" : kbHolder > kbStriker ? holder : pair.s.who;
  const creditedBox = credit === pair.s.who ? pair.o.box : pair.p.box;
  const larger = Math.trunc(Math.max(pair.p.lo, pair.x)) || 1;
  const freeze = hitlagForWhole(larger, creditedBox.element === "electric", crouchedAt(vNow, vWas));
  return { kbHolder, kbStriker, credit, freeze, freezeFits: freeze === vNow.hitlagRemaining };
}

// The items on the frame and the frame before within 45 of the victim, not this owner's: as the sole-freeze rule reads
// them, each item once (its copy on the frame where it has one).
function itemsNear(F, k, victim, notOwner) {
  const seen = new Set();
  return [...(F[k].items ?? []), ...(F[k - 1].items ?? [])].filter((it) => {
    if (it.owner === notOwner || Math.hypot(it.positionX - victim.positionX, it.positionY - victim.positionY) > SOLE_FREEZE_ITEM_RADIUS) return false;
    if (it.spawnId != null && seen.has(it.spawnId)) return false;
    seen.add(it.spawnId);
    return true;
  });
}

// Every replay in walk order, and the ones this run takes.
const rows = replayIndex(ROOT, INDEX);
const chosen = WALKS ? WALKS.map((w) => rows[w]).filter(Boolean) : rows.slice(FROM, LIMIT);
const RECORD_DIR = records.recordDir(repo);

const run = { games: 0, notTaken: 0, noCache: 0, noSidecar: 0, unusable: 0, refused: 0, gamesCut: 0, pastBoundary: 0, pastBoundaryHeld: 0, heldDamage: 0 };
const outRows = { a: [], b: [], c: [] };
const tallies = { a: new Map(), aVia: new Map(), apart: new Map(), aOut: new Map(), b: new Map(), c: new Map() };
const bump = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
const lines = { a: [], aUnexplained: [], b: [], c: [] };
const perGame = [];

const port = (i, cb) => `P${i}(${nameOf(cb, i) ?? "?"})`;
const at = (post) => `${post.actionStateId}@${Number((post.actionStateCounter ?? NaN).toFixed(2))}`;
const recordKind = (truth, holder) => (truth == null ? "nobody" : truth === holder ? "holder" : "another");

for (const row of chosen) {
  const walkIndex = row.i;
  const file = path.isAbsolute(row.file) ? row.file : path.join(ROOT, row.file);
  if (!row.players || row.players.length < 3 || (RECORDS ? atLeast(row.slpVersion, "3.16.0") : !atLeast(row.slpVersion, "3.16.0"))) {
    run.notTaken++;
    continue;
  }
  if (RECORDS && !fs.existsSync(records.recordPath(RECORD_DIR, file))) {
    run.noSidecar++;
    continue;
  }
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.frames || !g.settings?.players) {
    run.noCache++;
    continue;
  }
  const settings = g.settings;
  if (settings.players.length < 3 || (RECORDS ? atLeast(settings.slpVersion, "3.16.0") : !atLeast(settings.slpVersion, "3.16.0"))) {
    run.notTaken++;
    continue;
  }
  const F = g.frames;
  let boundary = Infinity;
  if (RECORDS) {
    const { rec } = records.loadRecord(RECORD_DIR, file);
    if (!rec) {
      run.unusable++;
      continue;
    }
    let b = null;
    try {
      b = records.graftRecord(F, rec, settings.players, file);
    } catch {
      run.unusable++;
      continue;
    }
    if (b == null) {
      run.refused++;
      continue;
    }
    boundary = b;
    if (Number.isFinite(b)) run.gamesCut++;
  }
  run.games++;
  const base = path.basename(file);
  const label = row.label;
  const idxs = settings.players.map((p) => p.playerIndex);
  const cb = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const game = { walk: walkIndex, label, boundary, heldDamage: 0, a: 0, b: 0, c: 0, arrived: 0, arrivedHolding: 0, stood: 0, stoodHolding: 0, bAgree: 0 };
  const asked = new Map();
  const ask = (k, v) => {
    if (STALE_BY_RECORD) return null;
    const key = `${k}:${v}`;
    if (asked.has(key)) return asked.get(key);
    const post = F[k].players[v].post;
    const keep = [post.lastHitBy, post.instanceHitBy];
    post.lastHitBy = INVALID_SENTINEL;
    post.instanceHitBy = 0;
    let g_ = null;
    try {
      g_ = resolveAttacker(F[k], v, idxs, cb, F, k);
    } finally {
      post.lastHitBy = keep[0];
      post.instanceHitBy = keep[1];
    }
    const answer = g_ ? { index: g_.index ?? null, method: g_.method ?? null } : null;
    asked.set(key, answer);
    return answer;
  };
  const truthOf = (k, v) => {
    let truth = attackerByInstance(F, k, v, idxs);
    const bad = knownBad.get(`${base}|${k}|${v}`);
    if (bad && truth === bad.recordNames) {
      truth = bad.actualAttacker;
      correctionsApplied++;
    }
    return truth;
  };
  // Why scripts/validate-instance-truth.mjs would not score this damage frame against the record, or null where it
  // would: its own tests, copied -- the glass's tick, a fighter's own move and a Kong Karry breakout (no hit), lastHitBy
  // naming the victim (taken as is), and a broken hit the record did not move for (no turn of the record, no fresh
  // freeze, no freeze running out), whose record is an earlier hit's.
  const unscored = (k, v) => {
    const post = F[k].players[v].post;
    const prevPost = F[k - 1].players[v].post;
    if (isMagnifyingGlassTick(post, prevPost, { frames: F, frameNumber: k, playerIndex: v })) return "glass";
    if (isSelfDamage(post, prevPost)) return "own move";
    if (isCargoBreakout(post, prevPost)) return "breakout";
    const raw = post.lastHitBy;
    if (raw === v && idxs.includes(raw)) return "lastHitBy the victim";
    const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
    const hl = post.hitlagRemaining ?? 0;
    const prevHl = prevPost.hitlagRemaining ?? 0;
    const twoBack = F[k - 2]?.players[v]?.post;
    const recorded = post.instanceHitBy !== prevPost.instanceHitBy || (twoBack && prevPost.instanceHitBy !== twoBack.instanceHitBy) || (hl > 0 && !(prevHl > 0 && hl < prevHl)) || (prevHl > 0 && hl === 0);
    if (!recorded && !labelled && isBeingHit(post.actionStateId)) return "unrecorded";
    return null;
  };
  const answerText =(ans) => (STALE_BY_RECORD ? "" : ` | answer ${ans?.index != null ? "P" + ans.index : "-"} ${ans?.method ?? "open"}`);

  for (const k of Object.keys(F).map(Number).sort((x, y) => x - y)) {
    const f = F[k];
    const p = F[k - 1];
    if (!f?.players || !p?.players) continue;
    const cbFrame = charactersOnFrame(f, cb);
    for (const v of idxs) {
      const vNow = f.players[v]?.post;
      const vWas = p.players[v]?.post;
      if (!vNow || !vWas) continue;
      const damage = hitDamage(vNow, vWas);
      const hit = damage > 0.001;
      const heldNow = inRange(vNow.actionStateId, HELD_RANGE);
      if (k >= boundary) {
        if (hit) {
          run.pastBoundary++;
          if (heldNow) run.pastBoundaryHeld++;
        }
        continue;
      }
      if (!heldNow) continue;
      if (hit) {
        run.heldDamage++;
        game.heldDamage++;
      }
      const vName = nameOf(cbFrame, v);
      const truth = hit ? truthOf(k, v) : null;
      const skip = hit ? unscored(k, v) : null;
      const recordTurned = vNow.instanceHitBy !== vWas.instanceHitBy;

      // (a) and (b): one holder, the victim held on both frames. The holder the held split takes, one player in a grab
      // state on both frames -- and here, so that it is this victim's holder and not somebody else's, no other port's
      // Nana in a grab state on both frames and no other fighter held on both: a victim let go (CaptureCut, CaptureJump)
      // or held by a Nana beside one player holding somebody else would otherwise be given that player as its holder.
      const heldBoth = inRange(vWas.actionStateId, HELD_RANGE);
      const bothFrames = (group, i, range) => inRange(p[group]?.[i]?.post?.actionStateId, range) && inRange(f[group]?.[i]?.post?.actionStateId, range);
      const holders = idxs.filter((i) => i !== v && bothFrames("players", i, GRABBING_RANGE));
      const nanaHolders = idxs.filter((i) => i !== v && !holders.includes(i) && bothFrames("followers", i, GRABBING_RANGE));
      const otherHeld = ["players", "followers"].some((group) => idxs.some((i) => (group === "followers" || i !== v) && bothFrames(group, i, HELD_RANGE)));
      let why = null;
      if (!heldBoth) why = "victim not held the frame before";
      else if (holders.length !== 1) why = holders.length === 0 && idxs.some((i) => i !== v && inRange(f.followers?.[i]?.post?.actionStateId, GRABBING_RANGE)) ? "no player holding (a Nana in a grab state)" : `${holders.length} players in a grab state on both frames`;
      else if (nanaHolders.length) why = "one player and another port's Nana in a grab state on both frames";
      else if (otherHeld) why = "another fighter held on both frames too: whose holder is not told";
      const h = holders.length === 1 ? holders[0] : null;
      const hNow = h != null ? f.players[h].post : null;
      const hWas = h != null ? p.players[h].post : null;
      const hName = h != null ? nameOf(cbFrame, h) : null;
      const window = hName ? getPummelHitFrame(hName) : null;
      if (!why && hNow.actionStateId !== PUMMEL_STATE) why = `holder in ${hNow.actionStateId}, not pummelling`;
      else if (!why && !window) why = "holder's pummel has no hit-frame window";
      const loop = !why ? hNow.actionStateCounter % window.totalFrames : null;
      const inWindow = (post) => post?.actionStateId === PUMMEL_STATE && post.actionStateCounter % window.totalFrames >= window.start && post.actionStateCounter % window.totalFrames <= window.end;
      if (!why && !(loop >= window.start && loop <= window.end)) why = "holder in 217 off its pummel's window";
      if (why) {
        if (hit) {
          let key = why;
          if (why === "holder in 217 off its pummel's window") {
            const pummel = pummelOptions(F, k, idxs, cb, h, hName);
            const d = decompose(damage, pummel, sourcesOn(F, k, v, idxs, cb, cbFrame, h));
            key += d.holds ? " -- the frame's damage holds the pummel's figure" : ` -- not the pummel's figure: ${d.reading}`;
            if (d.holds) lines.a.push(`OFF WINDOW walk ${walkIndex} ${label} f${k} ${port(v, cbFrame)} ${vNow.actionStateId} held by ${port(h, cbFrame)} ${at(hNow)} (window ${window.start}-${window.end} of ${window.totalFrames}) +${damage.toFixed(6)} reads ${d.reading} | record ${truth != null ? "P" + truth : "-"}`);
          }
          bump(tallies.aOut, key);
        }
      } else {
        const ice = hName === "Ice Climbers";
        const single = window.start === window.end && !ice;
        const stood = hWas.actionStateId === PUMMEL_STATE && hWas.actionStateCounter === hNow.actionStateCounter;
        const phase = stood ? "stood" : single ? (inWindow(hWas) ? "neither" : "arrived") : inWindow(hWas) ? "advanced" : "entered";
        const pummel = pummelOptions(F, k, idxs, cb, h, hName);
        const sources = hit ? sourcesOn(F, k, v, idxs, cb, cbFrame, h) : [];
        const d = decompose(damage, pummel, sources);
        const answer = hit ? ask(k, v) : null;
        const kind = hit ? recordKind(truth, h) + (skip ? `, unscored (${skip})` : "") : "no hit";
        const figures = [...new Set(pummel.map((o) => r4(o.lo)))];
        const near = hit ? itemsNear(F, k, vNow, null) : [];
        const rowOut = {
          walk: walkIndex, label, frame: k, victim: v, victimCharacter: vName, victimState: vNow.actionStateId, holder: h, holderCharacter: hName, holderState: at(hNow), holderBefore: at(hWas),
          window: [window.start, window.end, window.totalFrames], apart: single ? null : ice ? "Ice Climbers" : "multi-frame window", phase, damage: r4(damage), figures, factors: [...new Set(pummel.map((o) => `${o.f} ${o.via}`))],
          reading: d.reading, holdsFigure: d.holds, figureVia: d.via, sources: sources.map((s) => ({ who: s.who, character: s.name, state: s.state, counter: Number(s.counter.toFixed(2)), figures: [...new Set(s.options.map((o) => r4(o.lo)))] })),
          itemsNear: near.map((it) => ({ typeId: it.typeId, owner: it.owner, dist: r4(Math.hypot(it.positionX - vNow.positionX, it.positionY - vNow.positionY)) })),
          victimFreeze: `${vWas.hitlagRemaining}->${vNow.hitlagRemaining}`, holderFreeze: `${hWas.hitlagRemaining}->${hNow.hitlagRemaining}`, truth, recordTurned, unscored: skip, answer,
        };
        outRows.a.push(rowOut);
        game.a++;
        const detail = () =>
          `walk ${walkIndex} ${label} f${k} ${port(v, cbFrame)} ${vNow.actionStateId} held by ${port(h, cbFrame)} ${at(hWas)} -> ${at(hNow)} hl ${hWas.hitlagRemaining}->${hNow.hitlagRemaining} [${phase}] | +${damage.toFixed(6)} pummel ${figures.map((x) => x.toFixed(4)).join("/")} reads ${d.reading} | sources ${sources.map((s) => `${port(s.who, cbFrame)} ${s.state}@${Number(s.counter.toFixed(2))} ${[...new Set(s.options.map((o) => o.lo.toFixed(4)))].join("/")}`).join(", ") || "none"}${near.length ? ` | items near ${near.map((it) => `${it.typeId}/P${it.owner}`).join(",")}` : ""} | victim hl ${vWas.hitlagRemaining}->${vNow.hitlagRemaining} | record ${truth != null ? "P" + truth : "-"}${recordTurned ? " (turned)" : ""}${hit ? answerText(answer) : ""}`;
        if (single) {
          if (phase === "arrived" || phase === "stood") {
            game[phase]++;
            if (d.holds) game[`${phase}Holding`]++;
          }
          if (d.holds) bump(tallies.aVia, `${phase.padEnd(7)} | the pummel's figure at ${d.via === "table" ? "the table's factor before the frame" : d.via === "own" ? "beforeOwnAttack's factor only" : "beforeOwnAttack's factor read at the frame before only"}`);
          bump(tallies.a, `${phase.padEnd(7)} | ${d.holds ? "holds the pummel's figure" : "not the pummel's figure "} | ${d.reading.padEnd(18)} | record ${kind}`);
          // A frame the stale table gives the holder no factor on is no test of the prediction: listed apart.
          const counter = d.reading !== "no figure" && ((phase === "arrived" && !d.holds) || (phase === "stood" && d.holds) || phase === "neither");
          if (counter) lines.a.push(`${phase === "neither" ? "NEITHER" : "COUNTER"} ${detail()}`);
          else if (d.reading === "unexplained" || d.reading === "no figure") lines.aUnexplained.push(`${d.reading.toUpperCase()} ${detail()}`);
        } else {
          bump(tallies.apart, `${(ice ? "Ice Climbers" : hName).padEnd(12)} ${window.start}-${window.end} | ${phase.padEnd(8)} | ${d.holds ? "holds the pummel's figure" : "not the pummel's figure "} | record ${kind}`);
        }

        // (b) Two hits with a pummel: an arrived frame whose damage exceeds the pummel's figure.
        const most = pummel.length ? Math.max(...pummel.map((o) => o.lo)) : null;
        if (single && phase === "arrived" && hit && most != null && damage > most + TOLERANCE) {
          const weight = weightOf(vName);
          const credits = d.pairs.map((pair) => ({ pair, ...pairCredit(pair, h, vNow, vWas, damage, weight) }));
          const fitting = credits.filter((c) => c.freezeFits);
          const use = fitting.length ? fitting : credits;
          const named = new Set(use.map((c) => c.credit));
          const predicted = !credits.length ? null : named.size === 1 ? [...named][0] : "disagree";
          const status = !credits.length ? (d.triples.length ? "three hits, no pair" : d.another.length ? "another's alone, no pair" : "no pair") : fitting.length ? "pair, freeze fits" : "pair, freeze off";
          const predictedKind = predicted == null ? "-" : predicted === "tie" || predicted === "disagree" ? predicted : predicted === h ? "holder" : "striker";
          const recordSays = truth == null ? "nobody" : truth === h ? "holder" : use.some((c) => c.pair.s.who === truth) ? "striker" : "another";
          const agree = typeof predicted === "number" ? (predicted === truth ? "agree" : "DISAGREE") : "-";
          bump(tallies.b, `${status.padEnd(25)} | predicted ${predictedKind.padEnd(8)} | record ${recordSays.padEnd(7)} | ${agree}${near.length ? " | item near" : ""}${skip ? ` | unscored (${skip})` : ""}`);
          outRows.b.push({
            walk: walkIndex, label, frame: k, victim: v, holder: h, damage: r4(damage), status, predicted, truth, agree, unscored: skip, itemsNear: rowOut.itemsNear, answer,
            pairs: credits.map((c) => ({ pummel: r4(c.pair.p.lo), pummelVia: c.pair.p.via, striker: c.pair.s.who, strikerCharacter: c.pair.s.name, strikerState: `${c.pair.s.state}@${Number(c.pair.s.counter.toFixed(2))}`, strikerFigure: r4(c.pair.x), strikerHitbox: c.pair.o.box.damage, factor: c.pair.o.f, factorVia: c.pair.o.via, kbHolder: r4(c.kbHolder), kbStriker: r4(c.kbStriker), credit: c.credit, freeze: c.freeze, freezeFits: c.freezeFits })),
            triples: d.triples.map((t) => ({ pummel: r4(t.p.lo), a: t.sa.who, aFigure: r4(t.oa.lo), b: t.sb.who, bFigure: r4(t.ob.lo) })),
          });
          game.b++;
          if (agree === "agree") game.bAgree++;
          if (agree !== "agree") {
            const pairsText = credits.map((c) => `${r4(c.pair.p.lo)} + ${port(c.pair.s.who, cbFrame)} ${r4(c.pair.x)} (box ${c.pair.o.box.damage}) kb ${c.kbHolder?.toFixed(3)}/${c.kbStriker?.toFixed(3)} -> ${c.credit === "tie" ? "tie" : "P" + c.credit} freeze ${c.freeze}${c.freezeFits ? "" : " OFF"}`).join("; ");
            lines.b.push(`${agree === "DISAGREE" ? "DISAGREE" : status.toUpperCase()} walk ${walkIndex} ${label} f${k} ${port(v, cbFrame)} +${damage.toFixed(6)} pct ${vWas.percent.toFixed(2)} hl ${vWas.hitlagRemaining}->${vNow.hitlagRemaining} | holder ${port(h, cbFrame)} ${at(hNow)} | ${pairsText || `sources ${sources.map((s) => `${port(s.who, cbFrame)} ${s.state} ${[...new Set(s.options.map((o) => o.lo.toFixed(4)))].join("/")}`).join(", ") || "none"}`}${near.length ? ` | items near ${near.map((it) => `${it.typeId}/P${it.owner}`).join(",")}` : ""} | record ${truth != null ? "P" + truth : "-"}${answerText(answer)}`);
          }
        }
      }

      // (c) A sole connector on a held victim.
      if (!hit || !fresh(vNow, vWas) || truth === v) continue;
      const connectors = [];
      let otherHurt = false;
      let shield = false;
      let rebound = false;
      for (const i of idxs) {
        if (i === v) continue;
        let connected = false;
        for (const group of ["players", "followers"]) {
          const a = f[group]?.[i]?.post;
          const b = p[group]?.[i]?.post;
          if (!a || !b) continue;
          if (hurt(a, b)) otherHurt = true;
          if (inRange(a.actionStateId, GUARD_RANGE) && fresh(a, b)) shield = true;
          if (REBOUND_STATES.includes(a.actionStateId)) rebound = true;
          if (!hurt(a, b) && fresh(a, b) && ownFreezePossible(a.actionStateId)) connected = true;
        }
        if (connected) connectors.push(i);
      }
      if (connectors.length !== 1 || otherHurt || shield || rebound) continue;
      const x = connectors[0];
      const xNow = f.players[x]?.post;
      const xWas = p.players[x]?.post;
      if (!xNow || !xWas) {
        bump(tallies.c, "the sole connector a Nana whose Popo has no post on both frames");
        continue;
      }
      const holdersNow = idxs.filter((i) => i !== v && inRange(f.players[i]?.post?.actionStateId, GRABBING_RANGE));
      const right = (truth == null ? "no record" : truth === x ? "right" : "WRONG") + (skip ? ` (unscored: ${skip})` : "");
      if (holdersNow.includes(x)) {
        bump(tallies.c, `the sole connector is a holder (${xNow.actionStateId === PUMMEL_STATE ? "pummelling" : THROW_STATES.includes(xNow.actionStateId) ? "throwing" : "in " + xNow.actionStateId}) | ${right}`);
        continue;
      }
      const near = itemsNear(F, k, vNow, x);
      const itemKind = !near.length ? "no item       " : near.every((it) => HOOKSHOT_ITEMS.includes(it.typeId) && holdersNow.includes(it.owner)) ? "holder's hook " : "another item  ";
      const lag = Math.max(xNow.hitlagRemaining ?? 0, f.followers?.[x]?.post?.hitlagRemaining ?? 0);
      const match = vNow.hitlagRemaining === lag || vNow.hitlagRemaining === Math.floor(lag * 1.5) || vNow.hitlagRemaining < lag;
      const one = oneHitFreezes(damage).has(vNow.hitlagRemaining);
      const xName = nameOf(cbFrame, x);
      const d_ = dist(xNow, vNow);
      const reach = Math.max(MOVE_HIT_FRAME_RADIUS, getMoveReach(xName, xNow.actionStateId) ?? 0, getMoveReach(xName, xWas.actionStateId) ?? 0);
      const past = d_ > reach;
      const thrown = THROWN_STATES.includes(xNow.actionStateId);
      const answer = ask(k, v);
      bump(tallies.c, `${itemKind} | ${match ? "freeze fits" : "freeze off "} | ${one ? "one hit " : "not one "} | ${past ? "PAST reach" : "in reach  "}${thrown ? " | thrown" : ""} | ${right}`);
      outRows.c.push({
        walk: walkIndex, label, frame: k, victim: v, victimCharacter: vName, victimState: vNow.actionStateId, damage: r4(damage), victimFreeze: vNow.hitlagRemaining, connector: x, connectorCharacter: xName, connectorState: at(xNow), connectorFreeze: lag,
        holders: holdersNow, dist: r4(d_), reach, pastReach: past, items: itemKind.trim(), itemsNear: near.map((it) => ({ typeId: it.typeId, owner: it.owner, dist: r4(Math.hypot(it.positionX - vNow.positionX, it.positionY - vNow.positionY)) })), freezeFits: match, oneHit: one, thrown, truth, right: truth == null ? null : truth === x, unscored: skip, answer,
      });
      game.c++;
      if (truth !== x || past)
        lines.c.push(`${right.padEnd(5)} ${past ? "past " : "in   "} walk ${walkIndex} ${label} f${k} ${port(v, cbFrame)} ${vNow.actionStateId} +${damage.toFixed(2)} hl${vNow.hitlagRemaining}: sole ${port(x, cbFrame)} ${at(xNow)} hl${lag} ${d_.toFixed(1)}u reach ${reach}${near.length ? ` | items near ${near.map((it) => `${it.typeId}/P${it.owner} ${Math.hypot(it.positionX - vNow.positionX, it.positionY - vNow.positionY).toFixed(1)}u`).join(",")}` : ""} | holders ${holdersNow.map((i) => port(i, cbFrame)).join(",") || "none"} | record ${truth != null ? port(truth, cbFrame) : "-"}${answerText(answer)}`);
    }
  }
  perGame.push(game);
}

const scope = WALKS ? `walks ${WALKS.join(",")}` : `walks ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}`;
console.log(`probe-held-mechanisms: ${ROOT}, ${scope}; truth ${RECORDS ? "the regenerated record grafted (--records), frames before each trust boundary" : "the record the replay carries (Slippi 3.16 or later)"}; stale table's broken hits resolved ${STALE_BY_RECORD ? "with the record (--stale-by-record); the resolver not asked" : "blinded, as the harness resolves them"}`);
console.log(`games read ${run.games}; refused (graft refused) ${run.refused}; unusable sidecars ${run.unusable}; without a sidecar ${run.noSidecar}; without a frame-cache entry ${run.noCache}; not taken (under 3 players, or the version the run does not take) ${run.notTaken}`);
console.log(`damage frames withheld past a trust boundary: ${run.pastBoundary} (on a held victim ${run.pastBoundaryHeld}), over ${run.gamesCut} games with a finite boundary; known-bad-truth corrections applied: ${correctionsApplied}`);
console.log(`held damage frames read (victim in 223-232 on the frame): ${run.heldDamage}`);
if (WALKS) for (const gm of perGame) console.log(`  walk ${gm.walk} ${gm.label}: trust boundary ${gm.boundary}, held damage frames ${gm.heldDamage}; counted (a) ${gm.a} -- single-frame windows: arrived ${gm.arrived}, holding the figure ${gm.arrivedHolding}; stood ${gm.stood}, holding it ${gm.stoodHolding} -- (b) ${gm.b}, agreeing with the record ${gm.bAgree}, (c) ${gm.c}`);

const print = (map) => {
  for (const [key, n] of [...map].sort()) console.log(`  ${key.padEnd(96)} ${String(n).padStart(7)}`);
};
console.log(`\n(a) the pummel's phase: one holder in 217 at a single-frame pummel window, the victim held on both frames, every such frame (damage or none). Predicted: arrived always holds the pummel's figure, stood never does.`);
print(tallies.a);
console.log(`  which reading of the holder's stale factor gave the figure, where the damage holds it`);
print(tallies.aVia);
console.log(`  counterexamples (arrived without the figure, stood with it, neither), and the holder in 217 off its window with the figure: ${lines.a.length}`);
for (const line of lines.a) console.log("  " + line);
console.log(`  frames whose damage no reading explains, or whose holder the stale table gives no factor (neither a counterexample): ${lines.aUnexplained.length}`);
for (const line of lines.aUnexplained.slice(0, 200)) console.log("  " + line);
if (lines.aUnexplained.length > 200) console.log(`  ... ${lines.aUnexplained.length - 200} more in --out`);
console.log(`  apart, predicting nothing: the Ice Climbers and the multi-frame windows (entered: the window reached this frame; advanced: within it)`);
print(tallies.apart);
console.log(`  held damage frames outside (a), by why`);
print(tallies.aOut);

console.log(`\n(b) two hits with a pummel: arrived frames of (a) whose damage exceeds the pummel's figure, credited by the larger knockback (d whole, unhalved, unstaled; p trunc(percent before) + the frame's sum), against the record`);
print(tallies.b);
console.log(`  every frame not in agreement: ${lines.b.length}`);
for (const line of lines.b) console.log("  " + line);

console.log(`\n(c) a sole connector on a held victim: the victim frozen afresh with damage, exactly one other fighter frozen afresh unhurt (not the holder), nobody else hurt, no shield frozen, no clank`);
print(tallies.c);
console.log(`  every disagreement with the record, and every connector past reach: ${lines.c.length}`);
for (const line of lines.c) console.log("  " + line);

if (OUT) {
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ root: ROOT, scope, records: RECORDS, staleByRecord: STALE_BY_RECORD, run, correctionsApplied, games: perGame, a: outRows.a, b: outRows.b, c: outRows.c }), "utf8");
  console.log(`\nwrote ${OUT}: (a) ${outRows.a.length} frames, (b) ${outRows.b.length}, (c) ${outRows.c.length}`);
}
