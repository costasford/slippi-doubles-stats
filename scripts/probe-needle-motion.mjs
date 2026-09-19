// Can a needle that can still hurt someone be told apart from one that
// can't, from the replay alone?
//
// Physically there are two kinds. A needle in flight damages whoever it
// touches; a needle that missed sticks in the stage and never deals damage
// again. The projectile rule treats them identically — "this player owns an
// item near the victim" is true of both — which is why promoting it
// measured worse: a Sheik who has been throwing needles leaves harmless ones
// lying around, and every hit near one looks like hers. If the replay
// records the difference, gating on live needles removes the harmless ones
// without touching the ones that connect.
//
// Three measurements over the labelled hits:
//   1. every field a needle item carries, from one raw sample
//   2. every needle item state seen, and how many needles in it are moving
//   3. needles near a victim, split by whether their owner is the player the
//      game credits. Owner-credited needles on needle-sized hits are the
//      candidates for having connected; needles whose owner the game says
//      did NOT land this hit provably didn't. If the two groups separate on
//      state or speed, that's the gate — and the last section simulates the
//      projectile rule with and without it.
//
// Usage: node scripts/probe-needle-motion.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] ?? "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;

const NEEDLE = 79;
// Same gates as resolveViaProjectileProximity in src/resolveAttacker.mjs.
const RADIUS = 20;
const MAX_DMG = 3.05;
// Below this speed a needle is treated as not moving.
const STILL = 0.05;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const speedOf = (it) => Math.hypot(it.velocityX ?? 0, it.velocityY ?? 0);
const within = (it, p) => Math.hypot(it.positionX - p.positionX, it.positionY - p.positionY) <= RADIUS;

// A faithful copy of the resolver's projectile rule, with an item filter.
function projectileRule(f, prev, v, idxs, keep) {
  const vp = f.players[v].post;
  const damage = vp.percent - prev.players[v].post.percent;
  if (!(damage > 0) || damage > MAX_DMG) return null;
  const items = (f.items ?? []).filter(keep);
  if (!items.length) return null;
  const owners = new Set();
  for (const o of idxs) {
    if (o === v) continue;
    const op = f.players[o]?.post;
    if (!op) continue;
    if ((vp.positionX - op.positionX) * op.facingDirection <= 0) continue;
    if (items.some((it) => it.owner === o && within(it, vp))) owners.add(o);
  }
  return owners.size === 1 ? [...owners][0] : null;
}

const VARIANTS = {
  "as-is": () => true,
  "ignore stationary needles": (it) => !(it.typeId === NEEDLE && speedOf(it) <= STILL),
  "ignore stationary items (any type)": (it) => speedOf(it) > STILL,
};
const sim = Object.fromEntries(Object.keys(VARIANTS).map((name) => [name, { correct: 0, wrong: 0 }]));

let sample = null;
const states = new Map(); // needle item state -> { n, moving }
const group = () => ({ n: 0, moving: 0, vanishedNext: 0, byState: new Map() });
const credited = group();
const innocent = group();

for (const file of walk(root).slice(0, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  for (const k of keys) {
    const f = frames[k];
    for (const it of f?.items ?? []) {
      if (it.typeId !== NEEDLE) continue;
      if (!sample) sample = it;
      const s = states.get(it.state) ?? { n: 0, moving: 0 };
      s.n++;
      if (speedOf(it) > STILL) s.moving++;
      states.set(it.state, s);
    }

    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    // Each victim on their own frames: an all-ports rule here would throw
    // away every hit landed while anybody was waiting to respawn, which is
    // what it used to do — see scripts/validate-instance-truth.mjs.
    for (const v of idxs) {
      const vp = f.players[v]?.post;
      const before = prev.players[v]?.post;
      if (!vp || !before) continue;
      const dmg = calcDamageTaken(vp, before);
      if (!dmg) continue;
      const st = vp.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = vp.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;

      const nextIds = new Set((frames[k + 1]?.items ?? []).map((x) => x.spawnId));
      for (const it of f.items ?? []) {
        if (it.typeId !== NEEDLE || !within(it, vp)) continue;
        let g = null;
        if (it.owner === truth && dmg <= MAX_DMG) g = credited;
        else if (it.owner !== truth && it.owner !== v) g = innocent;
        if (!g) continue;
        g.n++;
        if (speedOf(it) > STILL) g.moving++;
        if (!nextIds.has(it.spawnId)) g.vanishedNext++;
        g.byState.set(it.state, (g.byState.get(it.state) || 0) + 1);
      }

      for (const [name, keep] of Object.entries(VARIANTS)) {
        const got = projectileRule(f, prev, v, idxs, keep);
        if (got === null) continue;
        if (got === truth) sim[name].correct++;
        else sim[name].wrong++;
      }
    }
  }
}

console.log("one raw needle item — every field the replay records:");
console.log(JSON.stringify(sample, null, 2));

console.log("\nneedle item states across every frame:");
console.log("  state        count   moving");
for (const [s, e] of [...states.entries()].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`  ${String(s).padEnd(8)} ${String(e.n).padStart(9)}   ${((100 * e.moving) / e.n).toFixed(1)}%`);
}

console.log(`\nneedles within ${RADIUS} units of a victim on a labelled hit:`);
console.log("  group                                         n    moving   gone next frame   by state");
for (const [label, g] of [
  ["owner is the credited attacker, hit <= 3%", credited],
  ["owner is NOT the credited attacker", innocent],
]) {
  const pct = (a) => (g.n ? `${((100 * a) / g.n).toFixed(1)}%` : "n/a");
  const byState = JSON.stringify([...g.byState.entries()].sort((a, b) => b[1] - a[1]));
  console.log(`  ${label.padEnd(42)} ${String(g.n).padStart(5)}   ${pct(g.moving).padStart(6)}   ${pct(g.vanishedNext).padStart(15)}   ${byState}`);
}

console.log("\nprojectile rule simulated in isolation (not at its position in the chain):");
console.log("  variant                               fires  correct  wrong  precision");
for (const [name, s] of Object.entries(sim)) {
  const n = s.correct + s.wrong;
  console.log(
    `  ${name.padEnd(36)} ${String(n).padStart(6)}  ${String(s.correct).padStart(7)}  ${String(s.wrong).padStart(5)}  ${n ? ((100 * s.correct) / n).toFixed(1) + "%" : "n/a"}`,
  );
}
