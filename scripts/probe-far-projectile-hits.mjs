// Why does the item rule miss the far-away projectile hits?
//
// Move timing's "impossible reach" errors credit a nearby player while the
// real attacker — 50 to 140 units away, further than any hitbox reaches —
// owns a projectile right at the victim. Promoting the whole projectile rule
// ahead of move timing fixes those and breaks others, so the question is
// what evidence these particular cases carry. The item rule already credits
// a projectile that vanished on the victim, because projectiles disappear on
// hit — but only one that vanished between the frame before the damage and
// the damage frame itself, within 15 units. This lays out, per case, every
// projectile the real attacker owned on the frames around the damage: how
// close it came, whether it was still flying, and when it disappeared.
//
// Usage: node scripts/probe-far-projectile-hits.mjs [errors.json] [--reach N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";

const ROOT = "D:/Slippi/doubles";
const argPath = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
const ERRORS = argPath ?? new URL("../move-timing-errors.json", import.meta.url);
const ri = process.argv.indexOf("--reach");
const REACH = ri !== -1 ? Number(process.argv[ri + 1]) : 35;
// Mirrors of resolveViaItem's gates in src/resolveAttacker.mjs.
const ITEM_HIT_RADIUS = 15;
const NATURAL_EXPIRY = 2;
const BEFORE = 4;
const AFTER = 2;
const TOUCHING = 8;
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

const indexOf = (label) => Number(/^P(\d+)/.exec(label)[1]);
const speedOf = (it) => Math.hypot(it.velocityX ?? 0, it.velocityY ?? 0);

const pathByName = new Map(walk(ROOT).map((f) => [path.basename(f), f]));
const cases = JSON.parse(fs.readFileSync(ERRORS, "utf8")).filter((e) => e.truthDist > REACH);
const byFile = new Map();
for (const c of cases) {
  if (!byFile.has(c.file)) byFile.set(c.file, []);
  byFile.get(c.file).push(c);
}

const tally = new Map();
const lines = [];
for (const [file, list] of byFile) {
  const full = pathByName.get(file);
  if (!full) {
    console.log(`replay not found under ${ROOT}: ${file}`);
    continue;
  }
  const frames = new SlippiGame(full).getFrames();
  for (const c of list) {
    const k = c.frame;
    const V = indexOf(c.victim);
    const A = indexOf(c.truth);
    const victimAt = (t) => frames[t]?.players?.[V]?.post;

    // Every projectile the real attacker owned in the window, followed by spawnId.
    const shots = new Map();
    for (let t = k - BEFORE; t <= k + AFTER; t++) {
      const vp = victimAt(t);
      if (!vp) continue;
      for (const it of frames[t]?.items ?? []) {
        if (it.owner !== A) continue;
        const d = Math.hypot(it.positionX - vp.positionX, it.positionY - vp.positionY);
        const s = shots.get(it.spawnId) ?? { typeId: it.typeId, closest: Infinity, closestAt: null };
        s.last = t;
        s.lastDist = d;
        s.lastExpiry = it.expirationTimer;
        s.lastSpeed = speedOf(it);
        if (d < s.closest) {
          s.closest = d;
          s.closestAt = t;
        }
        if (t === k) {
          s.distAtTick = d;
          s.speedAtTick = speedOf(it);
        }
        shots.set(it.spawnId, s);
      }
    }

    // A shot that stopped appearing inside the window vanished on frame last + 1.
    const vanishedNear = [...shots.values()]
      .filter((s) => s.last < k + AFTER && s.lastDist <= ITEM_HIT_RADIUS)
      .map((s) => ({ ...s, offset: s.last + 1 - k }));
    const touching = [...shots.values()].filter((s) => s.distAtTick !== undefined && s.distAtTick <= TOUCHING && s.speedAtTick > STILL);

    // For shots that vanished exactly on the tick: did anyone else's vanish there too?
    let otherOwnersVanishing = 0;
    const prevItems = frames[k - 1]?.items ?? [];
    const nowIds = new Set((frames[k]?.items ?? []).map((it) => it.spawnId));
    const vPrev = victimAt(k - 1);
    if (vPrev) {
      const owners = new Set();
      for (const it of prevItems) {
        if (nowIds.has(it.spawnId) || it.owner === A || it.owner === V) continue;
        if (Math.hypot(it.positionX - vPrev.positionX, it.positionY - vPrev.positionY) <= ITEM_HIT_RADIUS) owners.add(it.owner);
      }
      otherOwnersVanishing = owners.size;
    }

    let verdict;
    const onTick = vanishedNear.find((s) => s.offset === 0);
    if (onTick) {
      if (onTick.lastExpiry <= NATURAL_EXPIRY) verdict = "vanished on the tick, inside the item rule's natural-expiry guard";
      else if (otherOwnersVanishing) verdict = "vanished on the tick, alongside another player's shot (ambiguous)";
      else verdict = "vanished on the tick, item rule declined for another reason";
    } else if (vanishedNear.length) {
      const offset = vanishedNear.map((s) => s.offset).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
      const n = Math.abs(offset);
      verdict = `vanished on the victim ${n} frame${n === 1 ? "" : "s"} ${offset < 0 ? "before" : "after"} the tick`;
    } else if (touching.length) verdict = "live shot touching the victim, did not vanish in the window";
    else verdict = "no owned shot vanished near the victim or touched them";
    tally.set(verdict, (tally.get(verdict) || 0) + 1);

    const detail = [...shots.values()]
      .sort((a, b) => a.closest - b.closest)
      .slice(0, 3)
      .map(
        (s) =>
          `type ${s.typeId}: closest ${s.closest.toFixed(1)}u at ${s.closestAt - k}, last seen at ${s.last - k}` +
          `${s.last < k + AFTER ? " then gone" : ""}, speed ${s.lastSpeed.toFixed(1)}, expiry ${s.lastExpiry}`,
      )
      .join("; ");
    lines.push(`${file} f${k} ${c.victim} dmg=${c.dmg} truth ${c.truth} d=${c.truthDist}\n      -> ${verdict}\n      ${detail || "no owned items in the window"}`);
  }
}

console.log(`far-away cases (true attacker more than ${REACH} units from the victim): ${lines.length}\n`);
for (const [verdict, n] of [...tally.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${verdict}`);
console.log("\nper case (frame offsets are relative to the damage tick):");
for (const line of lines) console.log(`  ${line}`);
