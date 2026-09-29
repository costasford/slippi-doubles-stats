// Does the recorded knockback angle identify the hitbox that launched the victim?
//
// Everything that has misled this project reads the ATTACKER's side of a hit: their
// freeze (silent on one hit in six -- projectiles, throw releases), their distance
// (nearer than the truth on 57 of the 92 errors), their move's damage (a constraint
// with wide ties). The replay also records the victim's side of the result, and
// nothing here has used it: post.selfInducedSpeeds.attackX / attackY is the
// knockback velocity the victim actually took.
//
// Melee's knockback is closed-form and the parameters are all on the disc already:
// every one of the 6,705 hitboxes in src/data/framedata-disc.json carries angle,
// knockbackGrowth, baseKnockback and weightSetKnockback. Magnitude needs the
// victim's weight and percent as well, but the ANGLE needs none of that -- it is a
// property of the hitbox, flipped by the attacker's facing. So the angle is the
// cheap decisive test of whether this channel is real.
//
// If atan2(attackY, attackX) lines up with the hitbox's own angle on hits whose
// attacker the game names, then a candidate's move can be checked against the
// direction the victim actually flew -- a signal that does not care whether the
// attacker froze, how far away they were, or whether two moves deal the same
// damage. Two caveats the measurement has to respect: 361 is the Sakurai angle,
// computed at runtime rather than fixed, and a move with several hitboxes at
// different angles cannot be pinned to one, so both are held out.
//
// Usage: node scripts/probe-knockback-angle.mjs <folder> [--workers N] [--from N] [--limit N]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));
const SAKURAI = 361;

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const disc = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "framedata-disc.json"), "utf8"));
  const specials = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "special-states.json"), "utf8"));
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));

  // The subaction a character's action state maps to, for the special range only --
  // the universal attacks are keyed differently and are not needed for this test.
  const subOf = (character, state) => specials.characters[character]?.states?.[String(state)] ?? null;
  // A move is usable here only if every hitbox it has agrees on one angle, and that
  // angle is not the runtime-computed Sakurai angle.
  const singleAngle = (character, state) => {
    const sub = subOf(character, state);
    if (sub == null) return null;
    const boxes = disc.characters[character]?.[sub]?.hitboxes ?? [];
    if (!boxes.length) return null;
    const angles = [...new Set(boxes.map((b) => b.angle))];
    if (angles.length !== 1) return null;
    if (angles[0] === SAKURAI || angles[0] == null) return null;
    return angles[0];
  };

  // A launch vector only has a direction if there was a launch. A hit whose
  // knockback falls under the flinch threshold imparts none at all, so
  // attackX/attackY keep whatever an earlier hit left there and the angle read
  // off them belongs to that hit, not this one. Measured here as a dimension
  // rather than assumed: if the match rate climbs with magnitude, the climb
  // itself says where the channel can be trusted.
  const MAG_BUCKETS = ["<0.1", "0.1-0.5", "0.5-1", "1-2", "2-4", "4-8", ">=8"];
  const magBucketOf = (m) => (m < 0.1 ? "<0.1" : m < 0.5 ? "0.1-0.5" : m < 1 ? "0.5-1" : m < 2 ? "1-2" : m < 4 ? "2-4" : m < 8 ? "4-8" : ">=8");
  const out = { games: 0, tested: 0, buckets: {}, byMag: {}, sakuraiSkipped: 0, multiAngleSkipped: 0, samples: [] };
  const files = walk(root);
  for (let i = opt("--from", 0); i < Math.min(opt("--limit", Infinity), files.length); i++) {
    let game;
    try {
      game = fc.read(dir, files[i]) ?? fc.extract(new SlippiGame(files[i]));
    } catch {
      continue;
    }
    const s = game.settings;
    if (!s?.players || s.players.length < 3) continue;
    out.games++;
    const idxs = s.players.map((p) => p.playerIndex);
    const nameOf = new Map(s.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
    const F = game.frames;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    for (const k of Object.keys(F).map(Number)) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        const a = now.lastHitBy;
        if (a == null || a === 6 || a === v || !idxs.includes(a)) continue;
        const at = P(k, a);
        if (!at) continue;
        const sp = now.selfInducedSpeeds;
        if (!sp || (sp.attackX === 0 && sp.attackY === 0)) continue;
        const expected = singleAngle(nameOf.get(a), at.actionStateId);
        if (expected == null) continue;
        out.tested++;
        // The hitbox angle is measured from the attacker's facing, so the x
        // component flips with it. atan2 gives degrees in (-180, 180].
        // Try both signs for the horizontal component. The hitbox angle is measured
        // from the attacker's facing, but which way that is at the moment of the
        // connect is not simply their facing on the damage frame: Melee reverses
        // some hitboxes on the victim's side of the attacker rather than the
        // attacker's own direction, and an attacker who turns between connecting
        // and this frame reads the other way. For a horizontal move the difference
        // is the whole of 0 against 180, so testing one sign alone would call a
        // perfect match a total miss.
        const angleFor = (sign) => (Math.atan2(sp.attackY, sp.attackX * sign) * 180) / Math.PI;
        const diffTo = (actual2) => {
          let d = Math.abs(actual2 - expected) % 360;
          return d > 180 ? 360 - d : d;
        };
        const facing = at.facingDirection ?? 1;
        const asFacing = angleFor(facing >= 0 ? 1 : -1);
        const flipped = angleFor(facing >= 0 ? -1 : 1);
        const dFacing = diffTo(asFacing);
        const dFlipped = diffTo(flipped);
        const actual = dFacing <= dFlipped ? asFacing : flipped;
        const diff = Math.min(dFacing, dFlipped);
        out.signAgrees = (out.signAgrees ?? 0) + (dFacing <= dFlipped ? 1 : 0);
        out.facingOnly = (out.facingOnly ?? 0) + (dFacing <= 1 ? 1 : 0);
        const bucket = diff <= 1 ? "<=1" : diff <= 3 ? "<=3" : diff <= 10 ? "<=10" : diff <= 30 ? "<=30" : diff <= 90 ? "<=90" : ">90";
        out.buckets[bucket] = (out.buckets[bucket] ?? 0) + 1;
        const mb = magBucketOf(Math.hypot(sp.attackX, sp.attackY));
        const mrow = (out.byMag[mb] ??= { n: 0, within3: 0 });
        mrow.n++;
        if (diff <= 3) mrow.within3++;
        if (out.samples.length < 40 && diff <= 1) out.samples.push({ ch: nameOf.get(a), state: at.actionStateId, expected, actual: Number(actual.toFixed(1)), dmg: Number(dmg.toFixed(2)) });
      }
    }
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const files = walk(root);
const FROM = opt("--from", 0);
const END = Math.min(opt("--limit", Infinity), files.length);
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));
const span = Math.max(1, Math.ceil((END - FROM) / WORKERS));
const slices = [];
for (let s2 = FROM; s2 < END; s2 += span) slices.push([s2, Math.min(s2 + span, END)]);
console.log(`${END - FROM} replays, ${slices.length} workers`);

const merged = { games: 0, tested: 0, buckets: {}, byMag: {}, samples: [] };
await Promise.all(
  slices.map(
    ([f, t], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--from", String(f), "--limit", String(t)], { stdio: ["ignore", "pipe", "pipe"] });
        let o = "";
        let e = "";
        child.stdout.on("data", (d) => (o += d));
        child.stderr.on("data", (d) => (e += d));
        child.on("close", (c) => {
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-600)}`));
          const r = JSON.parse(o);
          merged.games += r.games;
          merged.tested += r.tested;
          merged.signAgrees = (merged.signAgrees ?? 0) + (r.signAgrees ?? 0);
          merged.facingOnly = (merged.facingOnly ?? 0) + (r.facingOnly ?? 0);
          for (const [k, n] of Object.entries(r.buckets)) merged.buckets[k] = (merged.buckets[k] ?? 0) + n;
          for (const [k, row] of Object.entries(r.byMag ?? {})) {
            const into = (merged.byMag[k] ??= { n: 0, within3: 0 });
            into.n += row.n;
            into.within3 += row.within3;
          }
          merged.samples.push(...r.samples.slice(0, Math.max(0, 20 - merged.samples.length)));
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games`);
console.log(`${merged.tested} labelled hits whose move has one unambiguous, non-Sakurai hitbox angle\n`);
console.log("taking the attacker's facing alone, within 1 deg: " + merged.facingOnly + " (" + ((100 * merged.facingOnly) / merged.tested).toFixed(2) + "%)");
console.log("the facing sign is the better of the two on " + merged.signAgrees + " of " + merged.tested + " (" + ((100 * merged.signAgrees) / merged.tested).toFixed(2) + "%)");
console.log("difference, taking whichever horizontal sign fits better");
const order = ["<=1", "<=3", "<=10", "<=30", "<=90", ">90"];
let run = 0;
for (const b of order) {
  const n = merged.buckets[b] ?? 0;
  run += n;
  console.log(`  within ${b.replace("<=", "")} deg`.padEnd(18) + String(n).padStart(8) + ((100 * n) / merged.tested).toFixed(2).padStart(8) + "%   cumulative " + ((100 * run) / merged.tested).toFixed(2) + "%");
}
console.log("\nsome exact matches:");
for (const s2 of merged.samples.slice(0, 12)) console.log(`  ${s2.ch.padEnd(16)} state ${String(s2.state).padEnd(4)} hitbox angle ${String(s2.expected).padStart(4)}  recorded ${String(s2.actual).padStart(6)}  dmg ${s2.dmg}`);
console.log("\nA tight cluster near zero means the launch angle identifies the hitbox, and so");
console.log("gives a signal that needs no freeze, no distance and no instance record.");
