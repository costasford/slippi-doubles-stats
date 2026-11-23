// What a laser deals, by how long it has flown.
//
// scripts/probe-reflections.mjs found reflected Fox lasers dealing 2 times the reflector's
// stale factor wherever they hit 16 frames or more after they were fired, and Melee's
// reflection arithmetic (5 times it) wherever they hit sooner -- as if the laser's own damage
// were set again, to 2, at its sixteenth frame, and staled by whoever owned it then. That is
// a claim about every Fox laser, reflected or not, so this measures it on the ones that were
// not: every hit by a laser that vanished on the victim, never changed hands, and belongs to
// the player the attack-instance record names (lastHitBy in a replay too old for one), where
// it is the only such laser. Its damage over the shooter's stale factor for the move that
// fired it is the laser's base damage; by item type (54 Fox, 55 Falco), firing move and age
// -- frames from the laser's first frame in the item list to the hit.
//
// Two stale factors are tried for a hit at age 16 or more: the shooter's table when the
// laser appeared, which is when it_80272460 first wrote its damage, and the table at its
// sixteenth frame, when a second write would have restaled it.
//
// A hit on a fighter in somebody's hands is halved (ftColl_800765F0), so a base of 1.5 is a
// laser of 3 on a held victim; they are counted, not removed.
//
// Usage: node scripts/probe-laser-damage.mjs [folder] [--from N] [--limit N]
// --limit is an end index, as everywhere here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { createStaleMoves } = await import("../src/staleMoves.mjs");
const fc = await import("./lib/frame-cache.mjs");
// The hit's own damage, the glass's point off it (23 Nov 2026): the three "late 3s" this probe counted were the
// laser's staled 2 and the glass's 1 on the same frame (OUTSTANDING.md 7a, "The three measured, not understood, read").
const { hitDamage } = await import("../src/magnifyingGlass.mjs");

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const ROOT = args.find((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1])) ?? "D:/Slippi/doubles";
const LASERS = new Set([54, 55]);
const RADIUS = 25;
const CHANGE_AGE = 16;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
const round2 = (x) => Math.round(x * 100) / 100;

const sim = createStaleMoves(resolveAttacker);
const byAge = new Map(); // "type|move|age" -> Map(base -> n)
const late = new Map(); // "type|move" -> { spawn: Map(base -> n), sixteenth: Map(base -> n) }
let hits = 0;
const files = walk(ROOT).slice(FROM, LIMIT);
for (const file of files) {
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const scoreable = atLeast(g.settings.slpVersion, "3.16.0");
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  const flights = new Map(); // spawnId -> owners seen
  for (const k of keys) for (const it of F[k].items ?? []) if (LASERS.has(it.typeId)) (flights.get(it.spawnId) ?? flights.set(it.spawnId, new Set()).get(it.spawnId)).add(it.owner);
  if (!flights.size) continue;
  for (const k of keys) {
    const f = F[k];
    const prev = F[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const now = f.players[v]?.post;
      const was = prev.players[v]?.post;
      if (!now || !was) continue;
      const dmg = hitDamage(now, was);
      if (!(dmg > 0)) continue;
      const truth = scoreable ? attackerByInstance(F, k, v, idxs) : idxs.includes(now.lastHitBy) && now.lastHitBy !== v ? now.lastHitBy : null;
      if (truth === null) continue;
      const present = new Set((f.items ?? []).map((it) => it.spawnId));
      const lasers = [...new Map((prev.items ?? []).map((it) => [it.spawnId, it])).values()].filter((it) => LASERS.has(it.typeId) && !present.has(it.spawnId) && it.owner === truth && flights.get(it.spawnId)?.size === 1 && Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) <= RADIUS);
      if (lasers.length !== 1) continue;
      const laser = lasers[0];
      const spawn = sim.spawnOf(F, k, idxs, chars, laser.spawnId);
      if (!spawn) continue;
      const atSpawn = sim.factorAt(F, spawn.frame, k, idxs, chars, truth, spawn.moveId);
      if (!atSpawn) continue;
      hits++;
      const age = k - spawn.frame;
      const key = `${laser.typeId}|${spawn.moveId}|${age}`;
      const m = byAge.get(key) ?? byAge.set(key, new Map()).get(key);
      const base = round2(dmg / atSpawn);
      m.set(base, (m.get(base) ?? 0) + 1);
      if (age >= CHANGE_AGE) {
        const atSixteenth = sim.factorAt(F, spawn.frame + CHANGE_AGE, k, idxs, chars, truth, spawn.moveId);
        const lk = `${laser.typeId}|${spawn.moveId}`;
        const l = late.get(lk) ?? late.set(lk, { spawn: new Map(), sixteenth: new Map() }).get(lk);
        l.spawn.set(base, (l.spawn.get(base) ?? 0) + 1);
        const b16 = round2(dmg / atSixteenth);
        l.sixteenth.set(b16, (l.sixteenth.get(b16) ?? 0) + 1);
      }
    }
  }
}

const show = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([b, n]) => `${b}x${n}`).join(" ");
console.log(`${files.length} replays walked (${ROOT}, from ${FROM}${Number.isFinite(LIMIT) ? ` to ${LIMIT}` : ""}); ${hits} laser hits measured`);
const summary = new Map(); // "type|move|early/late" -> Map(base -> n)
for (const [key, m] of byAge) {
  const [type, move, age] = key.split("|").map(Number);
  const sk = `${type}|${move}|${age < CHANGE_AGE ? `ages 1-${CHANGE_AGE - 1}` : `ages ${CHANGE_AGE}+`}`;
  const s = summary.get(sk) ?? summary.set(sk, new Map()).get(sk);
  for (const [b, n] of m) s.set(b, (s.get(b) ?? 0) + n);
}
console.log(`\nby laser, firing move and age (base = damage over the shooter's factor when the laser appeared):`);
for (const [key, m] of [...summary].sort()) {
  const [type, move, when] = key.split("|");
  const top = show(m).split(" ").slice(0, 8).join(" ");
  console.log(`  type ${type} move ${move.padStart(2)} ${when.padEnd(10)} ${[...m.values()].reduce((a, b) => a + b, 0).toString().padStart(6)} hits: ${top}`);
}
console.log(`\nat age ${CHANGE_AGE} or more, the base against each stale factor:`);
for (const [key, l] of [...late].sort()) console.log(`  type ${key.replace("|", " move ")}: when it appeared ${show(l.spawn).split(" ").slice(0, 6).join(" ")}; at its frame ${CHANGE_AGE} ${show(l.sixteenth).split(" ").slice(0, 6).join(" ")}`);
console.log(`\nby age, every one:`);
for (const [key, m] of [...byAge].sort((a, b) => {
  const [t1, m1, a1] = a[0].split("|").map(Number);
  const [t2, m2, a2] = b[0].split("|").map(Number);
  return t1 - t2 || m1 - m2 || a1 - a2;
})) {
  const [type, move, age] = key.split("|");
  console.log(`  type ${type} move ${move.padStart(2)} age ${age.padStart(3)}: ${show(m)}`);
}
