// A thrown body that lands while its thrower is still shooting it: whose is the hit?
//
// A thrown fighter is a hitbox of their thrower's (resolveViaThrownCollision in
// src/resolveAttacker.mjs): anyone the flying body runs into is hit, credited to the thrower,
// and the flyer freezes. That rule skips a flyer who took damage on the frame, as having been
// hit rather than doing the hitting -- a third party's attack, whose freeze would pass for
// the body landing. The residue ledger's throw class (scripts/census-residue.mjs) is mostly a
// bystander hit for 6.00 and frozen 5 beside a flyer who took 1.52 to 1.82 on the same frame
// from the thrower's own Blaster: Fox and Falco shoot the fighter they have just thrown, during
// their up, back and down throws (the throw-laser rule's notes). That damage is the throw's
// own, so the guard's reason does not apply.
//
// Before the rule is changed, the population: every hit on a fighter who froze fresh, with a
// flyer within the collision rule's reach who froze fresh too and took damage on the frame,
// not on their release frame, whose thrower is still throwing with a Blaster beside them and
// whose damage the Blasters out could have dealt (the throw-laser rule's own cap). How often
// the attack-instance record names the thrower, and what the chain answers on each today --
// masked as scripts/validate-instance-truth.mjs masks a scored hit. Run it blinded, with
// SDS_DISABLE_METHODS=instance, or the resolver reads the record it is scored against.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-thrown-body-lasers.mjs
//          [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const THROW_STATES = [0xdb, 0xdc, 0xdd, 0xde];
const THROWN_STATES = [0xef, 0xf0, 0xf1, 0xf2];
const DAMAGE_RANGE = [0x4b, 0x5b];
const BLASTERS = [74, 75]; // Fox's and Falco's, the throw-laser rule's THROW_LASER_TYPES
const SHOTS = [54, 55]; // the lasers they fire (It_Kind_Fox_Laser, It_Kind_Falco_Laser)
const BLASTER_MAX = 3; // its ITEM_MAX_DAMAGE
const CEILING = 1.15;
const REACH = 30; // THROWN_COLLISION_RADIUS and THROW_LASER_RADIUS
const LOOKBACK = 30; // THROWN_COLLISION_LOOKBACK
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;
const fresh = (now, was) => now?.hitlagRemaining != null && now.hitlagRemaining > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const dist = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);

// Who threw this flyer: the one fighter in the matching throw state when they were last in a
// thrown state, within the lookback, tumbling ever since (throwerOf's reading, by state).
const THROW_FOR = { 0xef: 0xdb, 0xf0: 0xdc, 0xf1: 0xdd, 0xf2: 0xde };
function throwerOf(F, k, flyer, idxs) {
  for (let t = k - 1; t >= k - LOOKBACK; t--) {
    const state = F[t]?.players?.[flyer]?.post?.actionStateId;
    if (state == null) return null;
    if (THROWN_STATES.includes(state)) {
      const by = idxs.filter((i) => i !== flyer && F[t].players[i]?.post?.actionStateId === THROW_FOR[state]);
      return by.length === 1 ? by[0] : null;
    }
    if (!inRange(state, DAMAGE_RANGE)) return null;
  }
  return null;
}

const tally = { n: 0, thrower: 0, other: 0, noRecord: 0 };
const chain = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !(now.percent - was.percent > 0.001) || !fresh(now, was)) continue;
      const throwers = new Set();
      const evidence = new Map();
      for (const f of idxs) {
        if (f === v) continue;
        const fl = F[k].players[f]?.post;
        const flWas = F[k - 1].players[f]?.post;
        if (!fl || !flWas || !(fl.percent > flWas.percent) || !fresh(fl, flWas) || dist(fl, now) > REACH) continue;
        if (THROWN_STATES.includes(flWas.actionStateId)) continue; // the release frame, which the rule allows already
        const T = throwerOf(F, k, f, idxs);
        if (T == null || T === v) continue;
        const tNow = F[k].players[T]?.post;
        if (!tNow || !THROW_STATES.includes(tNow.actionStateId)) continue;
        // The Blaster within reach, as the throw-laser rule reads it -- or one of its shots: a
        // Blaster can sit 33 units off while the shot it fired is 14 from the flyer.
        const blasters = new Set();
        let shots = 0;
        for (const [frame, post] of [[F[k], fl], [F[k - 1], flWas]])
          for (const it of frame?.items ?? []) {
            if (it.owner !== T || dist(it, post) > REACH) continue;
            if (BLASTERS.includes(it.typeId)) blasters.add(it.spawnId);
            if (SHOTS.includes(it.typeId)) shots++;
          }
        if (!blasters.size && !shots) continue;
        if (fl.percent - flWas.percent > Math.max(blasters.size, 1) * BLASTER_MAX * CEILING + 0.01) continue;
        evidence.set(f, blasters.size ? "blaster" : "shot only");
        throwers.add(T);
      }
      if (throwers.size !== 1) continue;
      const [T] = throwers;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) {
        tally.noRecord++;
        continue;
      }
      tally.n++;
      const verdict = truth === T ? "thrower" : "other";
      tally[verdict]++;
      const saved = [now.lastHitBy, now.instanceHitBy];
      now.lastHitBy = 6;
      now.instanceHitBy = 0;
      let today;
      try {
        today = resolveAttacker(F[k], v, idxs, charByIdx, F, k);
      } finally {
        [now.lastHitBy, now.instanceHitBy] = saved;
      }
      const outcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
      const key = `record: ${verdict.padEnd(7)} chain ${outcome.padEnd(5)} ${(today?.method ?? "-").padEnd(20)} ${[...evidence.values()][0]}`;
      chain.set(key, (chain.get(key) ?? 0) + 1);
      if (LIST && (verdict !== "thrower" || outcome !== "right")) lines.push(`${verdict.padEnd(7)} ${outcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} dmg ${(now.percent - was.percent).toFixed(2)} froze ${now.hitlagRemaining}; thrower P${T}; record P${truth}; chain ${today ? `P${today.index} ${today.method}` : "open"}`);
    }
  }
}
console.log(`${tally.n} hits beside a thrown body shot by its own thrower on the frame, the record naming an attacker (${tally.noRecord} without)`);
console.log(`  the record names the thrower ${tally.thrower}, somebody else ${tally.other}\n`);
for (const [key, n] of [...chain].sort()) console.log(`  ${key.padEnd(48)} ${n}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
