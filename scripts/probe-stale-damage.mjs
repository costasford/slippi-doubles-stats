// Can a replay's damage numbers be predicted exactly from Melee's stale-move
// table?
//
// Melee stales a move through a per-player table (src/melee/pl/plstale.c): a
// hit that lands pushes its move id and attack instance
// (plStale_UpdateStaleMovesFromFighter, or ...FromItem for a projectile), once
// per instance, into a ring of 10 slots, and a KO clears the table
// (plStale_ResetStaleMoveTableForPlayer, from the death handler in
// ft_0D31.c). A hitbox's damage is fixed when the hitbox is made
// (ftColl_8007ABD0, itcoll.c for items): its whole-number damage, times a
// charged smash's multiplier (ftCo_800DEEB8), times ft_80089118's factor —
// 1.0, less a slot value for each of the 9 most recent entries holding the
// same move id, nearest first, stopping at an empty slot. Move id 1 never
// stales. A held player hit by anyone but the holder takes half
// (p_ftCommonData->x128, ftcoll.c).
//
// The attack instance a push is keyed by is not the one Slippi records.
// Fighter_ChangeMotionState passes each new state's move id to ft_800890D0,
// which starts a new instance only when the move id differs or is 1; a few
// moves start one again without changing state (ft_800892A0: jabs, rapid jab,
// down tilt, and every shot of Fox's and Falco's Blaster, among others) *(the
// jabs a Pikachu's and a Pichu's jab 1 alone, and the down tilt not a Mr. Game &
// Watch's own 345, read since, 14 Nov 2026: src/staleMoves.mjs, gw-down-tilt; this
// probe keys restarts off its own rule, below, and is unchanged by it)* *(nor does
// its own instance model, below, renew on a change between two states of one
// move, as the table since does -- renewsAcross, renewsOnTurn and renewsOnWrap in
// src/staleMoves.mjs: the rapid-wrap review, 14 Nov 2026)*.
// Slippi's instance id is the stats system's (ft_800895E0), which can change
// between two states of one move — a Shine's start and its loop. So this
// simulates the staling instance from the replay's state changes: a new one
// when the move id differs or is 1, or when a state starts over, and one per
// shot for the Blaster. A state "starts over" only when its counter goes back
// and Slippi's instance changes too: a Jigglypuff forward aerial whose
// animation loops within the state is one attack, and pushed once.
//
// Pushes this can't see: a phantom hit's damage, applied when the victim's
// freeze runs out (ftColl_8007BE3C), pushes too, but no hit record names its
// attacker; and of two hits on one player on one frame, the record names only
// the one with the most knockback (ftColl_8007A06C). Either leaves the
// simulated table one push short, which shows as a later hit staled one slot
// too recently.
//
// Replays recorded by Slippi 3.16.0 or later name the attack behind every hit
// (post-frame instance hit by / instance id), so this replays each game's
// hits through a simulated table and checks each recorded damage: divided by
// the stale factor and the held scale, it should come out a whole number,
// unless a smash was charged. Because damage is fixed when a hitbox is made,
// each hit is checked against the table as it stands ("now"), as it stood
// before this attack's own first push ("before own push": a hitbox that
// already landed on one player deals a second player what it dealt the
// first), and for a projectile, as it stood when the projectile appeared ("at
// spawn"). The same check ignoring staling is the control. Move ids per
// action state come from the decomp (src/data/move-ids.json,
// scripts/extract-decomp-move-ids.mjs); the slot values are the 9%, 8%, ... 1%
// steps the replays' pummels show (3.00, 2.73, 2.49, 2.28).
//
// A hit is scored when the victim took damage and either their instance hit
// by changed or a fresh freeze started on that frame — magnifying-glass ticks
// and damage a phantom hit delivers late show neither. Hits by a move with id
// 1 (thrown items, whose damage follows their speed) are counted apart.
//
// With --candidates it also asks what exact damage would tell apart: whether
// the true attacker's move, at one of its hitboxes' damages
// (getMoveHitboxDamages) times their stale factor and the held scale, gives
// the recorded damage to within 0.011 — a smash anywhere up to 1.4 times, for
// charge — and whether any other player within 60 units of the victim, mid-
// attack on that frame or the one before, would give it too.
//
// Usage: node scripts/probe-stale-damage.mjs <folder> [--from N] [--limit N] [--samples N] [--out file.json] [--candidates]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitboxDamages, getMoveHitFrameWindows } from "../src/framedata.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const SAMPLES = Number(opt("--samples", 60));
const OUT = opt("--out", null);
// --trace <file>:<player>: print that player's pushes and state changes.
const TRACE = opt("--trace", null);
const CANDIDATES = process.argv.includes("--candidates");
// --restarts: for every attack state whose counter goes back without the
// state changing, compare Slippi's instance (a new attack or not) with the
// animation's length (the counter had reached the end, so it looped) — the
// only tell a replay older than 3.16.0 has.
const RESTARTS = process.argv.includes("--restarts");
const restartTally = new Map();
// --simulate: also build each table the way an older replay has to — from
// src/staleMoves.mjs, whose hits come from lastHitBy and, for broken hits,
// the resolver with the instance record switched off — and score it by the
// same instance-named attackers (column "simulated").
const SIMULATE = process.argv.includes("--simulate");
// --items: for every projectile hit, the whole-number damage it divides out to
// (at spawn, now, or before its own push, in that order), by character, item
// type and move — what a projectile's exact damage has to be read from.
const ITEMS = process.argv.includes("--items");
const itemBases = new Map(); // "character type T move M" -> Map(base or "x.xx?" -> count)
let simulatorFor = null;
if (SIMULATE) {
  process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
  const { resolveAttacker } = await import("../src/resolveAttacker.mjs");
  const { createStaleMoves } = await import("../src/staleMoves.mjs");
  simulatorFor = (base) =>
    createStaleMoves(resolveAttacker, {
      trace: base === traceFile ? (t) => (t.attacker === tracePlayer || t.attacker === null) && console.log(`  sim f${t.frame} victim ${t.group === "followers" ? "Nana " : ""}P${t.victim} by ${t.attacker === null ? "?" : `P${t.attacker}`} dmg ${t.damage.toFixed(2)}: ${t.what}`) : null,
    });
}
const CANDIDATE_RADIUS = 60;
const CHARGE_BOUND = 1.4;
const DAMAGE_TOLERANCE = 0.011;
const [traceFile, tracePlayer] = TRACE ? [TRACE.split(":")[0], Number(TRACE.split(":")[1])] : [null, null];

const moveData = JSON.parse(fs.readFileSync(new URL("../src/data/move-ids.json", import.meta.url), "utf8"));
const SLOT_VALUES = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01].map(Math.fround);
const HELD_SCALE = 0.5;
const HELD = [223, 232];
const THROWN = [239, 240, 241, 242];
const GRABBING = [212, 222];
const DEAD = [0, 10];
const SMASH_MOVES = new Set([10, 11, 12]);
const BLASTER = { Fox: 18, Falco: 18 };
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

function moveIdOf(characterName, state) {
  if (state < 341) return moveData.common[state] ?? null;
  return moveData.characters[characterName]?.[state] ?? null;
}

// ft_80089118, over a table's move ids and write index.
function staleFactor(table, moveId) {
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
function recentMoves(table) {
  const out = [];
  let j = table.index !== 0 ? table.index - 1 : 9;
  for (let i = 0; i < 9 && table.moves[j] !== 0; i++, j = j !== 0 ? j - 1 : 9) out.push(table.moves[j]);
  return out;
}

class StaleTable {
  constructor() {
    this.history = [];
    this.reset(-Infinity);
  }
  // plStale_ResetStaleMoveTableForPlayer
  reset(frame) {
    this.moves = new Array(10).fill(0);
    this.keys = new Array(10).fill(null);
    this.index = 0;
    // push key -> the table just before that push
    this.beforePush = new Map();
    this.history.push({ frame, moves: [...this.moves], index: this.index });
  }
  // plStale_UpdateStaleMovesFromFighter / ...FromItem
  push(moveId, key, frame) {
    if (moveId === 1) return;
    for (let i = 0; i < 10; i++) if (moveId === this.moves[i] && key === this.keys[i]) return;
    this.beforePush.set(key, { moves: [...this.moves], index: this.index });
    this.moves[this.index] = moveId;
    this.keys[this.index] = key;
    this.index = this.index === 9 ? 0 : this.index + 1;
    this.history.push({ frame, moves: [...this.moves], index: this.index });
  }
  // The table as it stood before anything that happened on this frame.
  at(frame) {
    for (let i = this.history.length - 1; i >= 0; i--) if (this.history[i].frame < frame) return this.history[i];
    return { moves: new Array(10).fill(0), index: 0 };
  }
}

const wholeNumber = (x) => Number.isFinite(x) && Math.round(x) >= 1 && Math.abs(x - Math.round(x)) <= 0.01;

// Would this state's move, at one of its hitboxes' damages and any of these
// stale factors, have dealt d? null where the frame data has no damages.
function damageFits(character, state, factors, scale, d) {
  const damages = getMoveHitboxDamages(character, state);
  if (!damages) return null;
  const smash = SMASH_MOVES.has(moveIdOf(character, state));
  for (const f of factors) {
    if (f === null) continue;
    for (const dmg of damages) {
      const expected = Math.fround(dmg * f) * scale;
      if (Math.abs(expected - d) <= DAMAGE_TOLERANCE) return true;
      if (smash && d >= expected - DAMAGE_TOLERANCE && d <= expected * CHARGE_BOUND + DAMAGE_TOLERANCE) return true;
    }
  }
  return false;
}
const tellTally = () => ({ hits: 0, attackerFits: 0, withOthers: 0, otherFits: 0, attackerAlone: 0 });
const tells = { all: tellTally(), broken: tellTally(), held: tellTally() };

const VARIANTS = ["now", "before", "spawn", "any", "ignoring", "simulated"];
const tally = () => Object.fromEntries([["hits", 0], ...VARIANTS.map((v) => [v, 0])]);
const totals = { all: tally(), staled: tally(), fresh: tally(), secondHit: tally(), fighter: tally(), item: tally(), held: tally(), smash: tally() };
const neverStales = tally();
const byMove = new Map();
const skipped = { noTruth: 0, noFreshHit: 0, unknownMove: 0, selfHit: 0 };
const samples = [];
const simulatedSamples = [];
const records = [];
let games = 0;
let damageFrames = 0;

function count(bucket, r) {
  bucket.hits++;
  for (const v of VARIANTS) if (r.ok[v]) bucket[v]++;
}

for (const file of walk(root).slice(FROM, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3 || !atLeast(settings.slpVersion, "3.16.0")) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const nameByIdx = new Map(settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const simulator = simulatorFor ? simulatorFor(base) : null;
  const tables = new Map(idxs.map((p) => [p, new StaleTable()]));
  // Slippi instance id -> what carried it last: player, group, frame, state,
  // move id, and the simulated staling instance.
  const carried = new Map();
  const itemSpawn = new Map(); // item spawn id -> first frame seen
  const fighter = new Map(); // group+player -> { state, counter, moveId, staleInstance, dead }
  let staleCounter = 1;

  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  for (const k of keys) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players) continue;
    for (const p of idxs) {
      for (const group of ["players", "followers"]) {
        const post = f[group]?.[p]?.post;
        if (!post) continue;
        const key = `${group}${p}`;
        const sim = fighter.get(key) ?? { state: -1, counter: 0, moveId: 1, staleInstance: 0, slippiInstance: 0, dead: false };
        const state = post.actionStateId;
        const counter = post.actionStateCounter ?? 0;
        // A state that starts over (a second jab) is a new attack; an animation
        // that merely loops within its state (a Jigglypuff forward aerial
        // running past its last frame) is not, and neither is a new instance
        // to Slippi — so it takes both.
        const restarted = state === sim.state && counter + 0.5 < sim.counter && post.instanceId !== sim.slippiInstance;
        if (RESTARTS && state === sim.state && counter + 0.5 < sim.counter && !(post.hitlagRemaining > 0)) {
          const moveId = moveIdOf(nameByIdx.get(p), state);
          if (moveId !== null && moveId !== 1) {
            const total = getMoveHitFrameWindows(nameByIdx.get(p), state)[0]?.totalFrames ?? null;
            const atEnd = total === null ? "no length" : sim.counter >= total - 1 ? "reached end" : "cut short";
            const newAttack = post.instanceId !== sim.slippiInstance ? "new instance" : "same instance";
            const mk = `${nameByIdx.get(p)} state ${state} (length ${total ?? "?"})`;
            if (!restartTally.has(mk)) restartTally.set(mk, new Map());
            const t = restartTally.get(mk);
            const cellKey = `${atEnd} / ${newAttack}`;
            t.set(cellKey, (t.get(cellKey) ?? 0) + 1);
          }
        }
        if (state !== sim.state || restarted) {
          // ft_800890D0 (and ft_800892A0 for a state starting over)
          const moveId = moveIdOf(nameByIdx.get(p), state) ?? 1;
          const renewed = moveId === 1 || moveId !== sim.moveId || restarted;
          if (renewed) sim.staleInstance = staleCounter++;
          if (base === traceFile && p === tracePlayer && moveId !== 1) console.log(`  trace f${k} ${group} state ${sim.state}->${state} counter ${sim.counter}->${counter} move ${moveId} ${renewed ? `new instance ${sim.staleInstance}` : "same instance"}${restarted ? " (restart)" : ""} slippi instance ${post.instanceId}`);
          sim.moveId = moveId;
        }
        sim.state = state;
        sim.counter = counter;
        sim.slippiInstance = post.instanceId;
        const dead = inRange(state, DEAD);
        if (dead && !sim.dead) tables.get(p).reset(k);
        sim.dead = dead;
        fighter.set(key, sim);
        if (post.instanceId) carried.set(post.instanceId, { player: p, group, frame: k, state, moveId: sim.moveId, staleInstance: sim.staleInstance });
      }
    }
    for (const item of f.items ?? []) {
      if (item?.spawnId != null && !itemSpawn.has(item.spawnId)) itemSpawn.set(item.spawnId, k);
    }
    if (!prev?.players) continue;

    const pushes = [];
    for (const v of idxs) {
      for (const group of ["players", "followers"]) {
        const post = f[group]?.[v]?.post;
        const before = prev[group]?.[v]?.post;
        if (!post || !before) continue;
        const d = post.percent - before.percent;
        if (!(d > 0.0001)) continue;
        damageFrames++;
        const instance = post.instanceHitBy;
        const origin = instance ? carried.get(instance) : null;
        if (!origin) {
          skipped.noTruth++;
          continue;
        }
        const freshFreeze = (post.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0 && post.hitlagRemaining < before.hitlagRemaining);
        if (instance === before.instanceHitBy && !freshFreeze) {
          skipped.noFreshHit++;
          continue;
        }
        const attacker = origin.player;
        if (attacker === v && group === "players" && origin.group === "players") {
          skipped.selfHit++;
          continue;
        }
        // A projectile carrying the instance beside the victim on the frame
        // before: the hit is the projectile's.
        let projectile = null;
        let nearest = Infinity;
        for (const item of prev.items ?? []) {
          if (item?.instanceId !== instance || item.owner !== attacker) continue;
          const dist = Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY);
          if (dist < nearest) {
            nearest = dist;
            projectile = item;
          }
        }
        const kind = projectile ? "item" : "fighter";
        const character = nameByIdx.get(attacker);
        const moveId = origin.moveId;
        if (moveId === null) {
          skipped.unknownMove++;
          continue;
        }
        const pushKey = projectile && BLASTER[character] === moveId ? `shot${projectile.spawnId}` : `inst${origin.staleInstance}`;
        // Held (or being thrown, or grabbed on this very frame) by someone
        // other than the attacker: half damage.
        const heldNow = inRange(post.actionStateId, HELD) || inRange(before.actionStateId, HELD) || THROWN.includes(before.actionStateId);
        let holder = null;
        if (heldNow) {
          let best = Infinity;
          for (const o of idxs) {
            if (o === v) continue;
            const was = prev.players[o]?.post;
            const is = f.players[o]?.post;
            if (!was || !is || !(inRange(was.actionStateId, GRABBING) || inRange(is.actionStateId, GRABBING))) continue;
            const dist = Math.hypot(was.positionX - before.positionX, was.positionY - before.positionY);
            if (dist < best) {
              best = dist;
              holder = o;
            }
          }
        }
        const scale = heldNow && holder !== attacker ? HELD_SCALE : 1;
        const table = tables.get(attacker);
        const factor = {
          now: staleFactor(table, moveId),
          before: table.beforePush.has(pushKey) ? staleFactor(table.beforePush.get(pushKey), moveId) : staleFactor(table, moveId),
          spawn: projectile ? staleFactor(table.at(itemSpawn.get(projectile.spawnId) ?? k), moveId) : null,
          ignoring: 1,
        };
        const ok = {};
        for (const v of ["now", "before", "spawn", "ignoring"]) ok[v] = factor[v] !== null && wholeNumber(d / (factor[v] * scale));
        ok.any = ok.now || ok.before || ok.spawn;
        ok.simulated = false;
        if (simulator) {
          const simulated = [
            simulator.factor(frames, k, idxs, charByIdx, attacker, moveId),
            simulator.factor(frames, k, idxs, charByIdx, attacker, moveId, { beforeOwnAttack: true, stateFrame: origin.frame, group: origin.group }),
            projectile && itemSpawn.has(projectile.spawnId) ? simulator.factorAt(frames, itemSpawn.get(projectile.spawnId), k, idxs, charByIdx, attacker, moveId) : null,
          ];
          ok.simulated = simulated.some((x) => x !== null && wholeNumber(d / (x * scale)));
          factor.simulated = simulated.map((x) => (x === null ? null : Number(x.toFixed(4))));
          if (ok.any && !ok.simulated && simulatedSamples.length < SAMPLES) {
            simulatedSamples.push(`  ${base} f${k} victim P${v} by P${attacker} ${character} st ${origin.state} move ${moveId}${projectile ? " item" : ""} dmg ${d.toFixed(4)} scale ${scale}\n      instance-built [${recentMoves(table).join(",")}]\n      simulated      [${(simulator.recent(frames, k, idxs, charByIdx, attacker) ?? []).join(",")}]`);
          }
        }
        const r = {
          file: base,
          frame: k,
          victim: v,
          victimGroup: group,
          attacker,
          kind,
          character,
          state: origin.state,
          moveId,
          damage: Number(d.toFixed(4)),
          scale,
          factor: Object.fromEntries(Object.entries(factor).map(([n, x]) => [n, x === null || Array.isArray(x) ? x : Number(x.toFixed(4))])),
          secondHit: table.beforePush.has(pushKey),
          labelled: idxs.includes(post.lastHitBy) && post.lastHitBy !== v,
          recent: recentMoves(table),
          ok,
        };
        pushes.push({ attacker, moveId, pushKey });
        if (ITEMS && projectile) {
          const ik = `${character} type ${projectile.typeId} move ${moveId}`;
          if (!itemBases.has(ik)) itemBases.set(ik, new Map());
          const whole = [factor.spawn, factor.now, factor.before].find((f) => f !== null && wholeNumber(d / (f * scale)));
          const label = whole !== undefined ? String(Math.round(d / (whole * scale))) : `${(d / ((factor.spawn ?? factor.now) * scale)).toFixed(2)}?`;
          const bases = itemBases.get(ik);
          bases.set(label, (bases.get(label) ?? 0) + 1);
        }
        if (CANDIDATES && moveId !== 1) {
          const attackerFits = damageFits(character, origin.state, [factor.now, factor.before, factor.spawn], scale, d);
          if (attackerFits !== null) {
            let others = 0;
            let otherFits = 0;
            for (const o of idxs) {
              if (o === v || o === attacker) continue;
              let present = false;
              let fits = false;
              for (const g of ["players", "followers"]) {
                for (const post of [f[g]?.[o]?.post, prev[g]?.[o]?.post]) {
                  if (!post) continue;
                  const oMove = moveIdOf(nameByIdx.get(o), post.actionStateId);
                  if (oMove === null || oMove === 1 || Math.hypot(post.positionX - before.positionX, post.positionY - before.positionY) > CANDIDATE_RADIUS) continue;
                  const oScale = heldNow && holder !== o ? HELD_SCALE : 1;
                  const oFits = damageFits(nameByIdx.get(o), post.actionStateId, [staleFactor(tables.get(o), oMove)], oScale, d);
                  if (oFits === null) continue;
                  present = true;
                  if (oFits) fits = true;
                }
              }
              if (present) others++;
              if (fits) otherFits++;
            }
            r.attackerFits = attackerFits;
            r.othersMidAttack = others;
            r.othersFit = otherFits;
            const buckets = [tells.all];
            if (!r.labelled) buckets.push(tells.broken);
            if (scale !== 1) buckets.push(tells.held);
            for (const t of buckets) {
              t.hits++;
              if (attackerFits) t.attackerFits++;
              if (others > 0) {
                t.withOthers++;
                if (otherFits > 0) t.otherFits++;
                if (attackerFits && otherFits === 0) t.attackerAlone++;
              }
            }
          }
        }
        if (OUT) records.push(r);
        if (moveId === 1) {
          count(neverStales, r);
          continue;
        }
        count(totals.all, r);
        count(Object.values(factor).some((x) => x !== null && x < 1) ? totals.staled : totals.fresh, r);
        if (r.secondHit) count(totals.secondHit, r);
        count(kind === "item" ? totals.item : totals.fighter, r);
        if (scale !== 1) count(totals.held, r);
        if (SMASH_MOVES.has(moveId)) count(totals.smash, r);
        const mk = `${character} move ${moveId}${kind === "item" ? " (item)" : ""}`;
        if (!byMove.has(mk)) byMove.set(mk, tally());
        count(byMove.get(mk), r);
        if (!ok.any && samples.length < SAMPLES && !SMASH_MOVES.has(moveId)) samples.push(r);
      }
    }
    // Every hit on this frame was made with the table as it stood before it.
    for (const push of pushes) {
      const table = tables.get(push.attacker);
      const size = table.history.length;
      table.push(push.moveId, push.pushKey, k);
      if (base === traceFile && push.attacker === tracePlayer) console.log(`  trace f${k} hit move ${push.moveId} key ${push.pushKey} ${table.history.length > size ? "PUSHED" : "already in table"} -> [${recentMoves(table).join(",")}]`);
    }
  }
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(2)}%` : "n/a");
const cell = (a, b) => `${String(a).padStart(7)} ${pct(a, b).padStart(7)}`;
const header = `  ${"".padEnd(36)} ${"hits".padStart(7)}   ${"table now".padStart(15)}   ${"before own push".padStart(15)}   ${"at spawn".padStart(15)}   ${"any of these".padStart(15)}   ${"ignoring staling".padStart(16)}${SIMULATE ? `   ${"simulated".padStart(15)}` : ""}`;
const line = (label, t) => `  ${label.padEnd(36)} ${String(t.hits).padStart(7)}   ${cell(t.now, t.hits)}   ${cell(t.before, t.hits)}   ${cell(t.spawn, t.hits)}   ${cell(t.any, t.hits)}   ${cell(t.ignoring, t.hits)}${SIMULATE ? `   ${cell(t.simulated, t.hits)}` : ""}`;
console.log(`replays ${FROM + 1}-${Number.isFinite(LIMIT) ? LIMIT : "end"} of ${root}: ${games} games recorded by Slippi 3.16.0 or later`);
console.log(`damage frames ${damageFrames}; skipped: no attacker named ${skipped.noTruth}, no fresh hit (ticks, late phantom damage) ${skipped.noFreshHit}, own projectile ${skipped.selfHit}, no move id ${skipped.unknownMove}\n`);
console.log("hits whose damage divides out to a whole number:");
console.log(header);
console.log(line("all scored hits (move id not 1)", totals.all));
console.log(line("some table says staled", totals.staled));
console.log(line("every table says fresh", totals.fresh));
console.log(line("attack already pushed (2nd victim)", totals.secondHit));
console.log(line("fighter hitboxes", totals.fighter));
console.log(line("projectiles", totals.item));
console.log(line("held player, not by the holder", totals.held));
console.log(line("smash attacks (charge scales them)", totals.smash));
console.log(line("move id 1 (never stales)", neverStales));
if (CANDIDATES) {
  console.log(`\nexact damage as a tell (hitbox damages x stale factor x held scale, within ${DAMAGE_TOLERANCE}; smashes up to ${CHARGE_BOUND}x):`);
  for (const [label, t] of [["all scored hits", tells.all], ["broken hits (lastHitBy invalid)", tells.broken], ["held player, not by the holder", tells.held]]) {
    console.log(`  ${label}: ${t.hits} with hitbox data; the attacker's move fits ${t.attackerFits} (${pct(t.attackerFits, t.hits)})`);
    console.log(`    another player mid-attack within ${CANDIDATE_RADIUS}: ${t.withOthers}; one of them fits too ${t.otherFits} (${pct(t.otherFits, t.withOthers)}); the attacker fits and nobody else does ${t.attackerAlone} (${pct(t.attackerAlone, t.withOthers)})`);
  }
}
if (ITEMS) {
  console.log("\nprojectile hits by the whole-number damage they divide out to (a value with ? divided out to no whole number):");
  for (const [ik, bases] of [...itemBases].sort((a, b) => [...b[1].values()].reduce((s, n) => s + n, 0) - [...a[1].values()].reduce((s, n) => s + n, 0))) {
    const total = [...bases.values()].reduce((s, n) => s + n, 0);
    const shown = [...bases].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([base, n]) => `${base} x${n}`);
    console.log(`  ${ik} (${total}): ${shown.join(", ")}${bases.size > 12 ? `, ... ${bases.size - 12} more` : ""}`);
  }
}
if (RESTARTS) {
  const overall = new Map();
  for (const t of restartTally.values()) for (const [cellKey, n] of t) overall.set(cellKey, (overall.get(cellKey) ?? 0) + n);
  console.log("\nattack states whose counter went back without a state change (animation length vs Slippi's instance):");
  for (const [cellKey, n] of [...overall].sort()) console.log(`  ${cellKey.padEnd(34)} ${n}`);
  console.log("  by state, where the length and the instance disagree:");
  for (const [mk, t] of [...restartTally].sort()) {
    const disagree = (t.get("reached end / new instance") ?? 0) + (t.get("cut short / same instance") ?? 0);
    if (disagree || t.has("no length / new instance") || t.has("no length / same instance")) console.log(`    ${mk}: ${[...t].map(([c, n]) => `${c} ${n}`).join(", ")}`);
  }
}
console.log("\nmoves with the most hits no table explains:");
console.log(header);
const worst = [...byMove].filter(([, t]) => t.hits > t.any).sort((a, b) => b[1].hits - b[1].any - (a[1].hits - a[1].any)).slice(0, 40);
for (const [mk, t] of worst) console.log(line(mk, t));
console.log(`\nsamples no table explains (smashes left out), first ${samples.length}:`);
for (const r of samples) {
  const fac = `${r.factor.now}/${r.factor.before}${r.factor.spawn !== null ? `/${r.factor.spawn}` : ""}`;
  console.log(`  ${r.file} f${r.frame} victim ${r.victimGroup === "followers" ? "Nana " : ""}P${r.victim} by P${r.attacker} ${r.character} st ${r.state} move ${r.moveId}${r.kind === "item" ? " item" : ""}${r.secondHit ? " 2nd" : ""} dmg ${r.damage} scale ${r.scale} factors ${fac} -> ${(r.damage / (r.factor.now * r.scale)).toFixed(4)} (ignoring ${(r.damage / r.scale).toFixed(4)}) recent [${r.recent.join(",")}]`);
}
if (SIMULATE) {
  console.log(`\nhits the instance-built table explains and the simulated one doesn't, first ${simulatedSamples.length}:`);
  for (const s of simulatedSamples) console.log(s);
}
if (OUT) {
  fs.writeFileSync(OUT, JSON.stringify(records), "utf8");
  console.log(`\n${records.length} hit records written to ${OUT}`);
}
