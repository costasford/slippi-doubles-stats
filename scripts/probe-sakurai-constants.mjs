// The four constants behind the Sakurai angle, measured.
//
// ftCo_Damage_CalcAngle (src/melee/ft/kinds/ftCommon/ftCo_Damage.c), given the
// knockback magnitude f:
//
//   angle != 361                 radians(angle)
//   361, victim airborne         p_ftCommonData->x144_radians
//   361, grounded, f <  x14C     0
//   361, grounded, f >= x14C     x148 * ((f - x14C) / (x150 - x14C)) + 1 degrees,
//                                clamped to at most x148
//
// The decompilation reconstructs the executable and ships no game data, so it gives
// that shape and none of the four values -- the same position the electric multiplier
// was in, which this project measured at 1.5 over 7,685 hits rather than guess. This
// measures these four the same way, and the corpus is well suited to it: every hit from
// a move whose only angle is 361 is a sample of the function, and src/knockback.mjs
// already predicts f to within 2% on 91% of hits.
//
// Two things fall out of the same pass:
//
//  - Whether the direction rule from ftColl_8007A06C holds. For a fighter's hitbox the
//    horizontal sign is (victim.x > attacker.x) ? -1 : +1 -- the victim's side of the
//    attacker, not the attacker's facing, which OUTSTANDING.md 2c records as 58.83%
//    and treats as unrecoverable. With the sign determined the angle can be read
//    SIGNED, and a signed reading is what separates 44 degrees up from 44 down.
//  - Where the grounded/airborne boundary really is. The probes here call 0x53 an
//    aerial damage state; the decomp's ordering puts DamageLw3 at 0x53 and the first
//    aerial one at 0x54. The per-state table below shows which is right instead of
//    taking either on trust.
//
// Usage: node scripts/probe-sakurai-constants.mjs <folder> [--workers N] [--from N] [--limit N] [--json out.json]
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
const str = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

// Knockback units, not launch speed: the function takes the knockback magnitude.
// Bins are fine near the bottom, where the threshold and the ramp both live.
const KB_BINS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 50, 60, 70, 80, 100, 120, 160, 200, 300];
const binOf = (kb) => {
  for (let i = KB_BINS.length - 1; i >= 0; i--) if (kb >= KB_BINS[i]) return KB_BINS[i];
  return -1;
};

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { getMoveHitboxes, getMoveHitboxAngles } = await import("../src/framedata.mjs");
  const { knockbackUnits, weightOf } = await import("../src/knockback.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, samples: 0, aerial: [], groundedByBin: {}, byState: {}, signAgrees: 0, signTested: 0, facingAgrees: 0, groundedMaxX: 0, groundedX: {} };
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
        // Only where a hitbox demonstrably froze this victim, which is where the
        // recorded vector is this hit's (scripts/probe-launch-speed.mjs).
        if (!((now.hitlagRemaining ?? 0) > 0)) continue;
        const sp = now.selfInducedSpeeds;
        if (!sp || (sp.attackX === 0 && sp.attackY === 0)) continue;
        // One victim only: two hurt together and the vector could be either hit's.
        if (idxs.some((j) => j !== v && (P(k, j)?.percent ?? 0) - (P(k - 1, j)?.percent ?? 0) > 0.001)) continue;
        const at = P(k, a);
        const atBefore = P(k - 1, a);
        if (!at || !atBefore) continue;
        const weight = weightOf(nameOf.get(v));
        if (weight == null) continue;
        const state = at.percent - atBefore.percent > 0.001 ? atBefore.actionStateId : at.actionStateId;
        // Moves whose ONLY angle is the Sakurai marker, so the realised angle cannot
        // belong to some other hitbox of the same move.
        const angles = getMoveHitboxAngles(nameOf.get(a), state);
        if (!angles || angles.length !== 1 || angles[0] !== 361) continue;
        const boxes = getMoveHitboxes(nameOf.get(a), state);
        if (!boxes?.length) continue;
        // One prediction to make: every hitbox has to agree on the three knockback
        // parameters, and the damage picks which one landed.
        const params = [...new Set(boxes.map((b) => `${b.knockbackGrowth}:${b.baseKnockback}:${b.weightSetKnockback}`))];
        if (params.length !== 1) continue;
        const box = boxes.find((b) => b.damage != null && dmg >= b.damage * 0.55 - 0.01) ?? boxes[0];
        const kb = knockbackUnits(box, box.damage ?? dmg, now.percent, weight);
        if (kb == null || !(kb > 0)) continue;
        out.samples++;
        // The direction rule under test. ftColl_8007A06C sets dir to -1 when the
        // victim is to the attacker's right, but that dir is negated again where the
        // velocity is built: measured with the decomp's sign as written, every angle
        // came out as 180 minus itself. So the rule as it reaches the replay is that
        // attackX carries the sign of (victim.x - attacker.x) -- the victim goes away
        // from the attacker, which is the physically obvious thing and is what makes
        // the recorded angle land in the first quadrant.
        const byPosition = now.positionX >= at.positionX ? 1 : -1;
        const byFacing = (at.facingDirection ?? 1) >= 0 ? -1 : 1;
        const deg = (sign) => (Math.atan2(sp.attackY, sp.attackX * sign) * 180) / Math.PI;
        // A correct sign should put the angle in the first quadrant for an ordinary
        // launch, so "agrees" means the position rule lands there and the other does
        // not have to.
        out.signTested++;
        const dPos = deg(byPosition);
        const dFace = deg(byFacing);
        if (dPos >= -1 && dPos <= 91) out.signAgrees++;
        if (dFace >= -1 && dFace <= 91) out.facingAgrees++;
        const angle = dPos;
        // 0x54 is where the decomp's ordering puts the first aerial damage state; the
        // per-state table is what settles it.
        const st = now.actionStateId;
        const aerial = st >= 0x54 && st <= 0x5b;
        const row = (out.byState[String(st)] ??= { n: 0, sum: 0, zero: 0, kbSum: 0 });
        row.n++;
        row.sum += angle;
        row.kbSum += kb;
        if (Math.abs(angle) < 1) row.zero++;
        if (aerial) {
          // Keep the raw angles for the airborne constant: it is one value, so the
          // spread is measurement noise and the centre is the answer.
          if (out.aerial.length < 40000) out.aerial.push(Number(angle.toFixed(3)));
        } else {
          const b = binOf(kb);
          const g = (out.groundedByBin[String(b)] ??= { n: 0, sum: 0, zero: 0, min: 999, max: -999, angles: [] });
          g.n++;
          g.sum += angle;
          if (Math.abs(angle) < 1) g.zero++;
          g.min = Math.min(g.min, angle);
          g.max = Math.max(g.max, angle);
          if (g.angles.length < 4000) g.angles.push(Number(angle.toFixed(3)));
          // The grounded clamp (ftCommonData+164) caps the x component, so its
          // ceiling should show as a wall in this distribution.
          const ax = Math.abs(sp.attackX);
          out.groundedMaxX = Math.max(out.groundedMaxX, ax);
          const xb = (Math.floor(ax * 2) / 2).toFixed(1);
          out.groundedX[xb] = (out.groundedX[xb] ?? 0) + 1;
        }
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

const merged = { games: 0, samples: 0, aerial: [], groundedByBin: {}, byState: {}, signAgrees: 0, signTested: 0, facingAgrees: 0, groundedMaxX: 0, groundedX: {} };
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
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-800)}`));
          const r = JSON.parse(o);
          merged.games += r.games;
          merged.samples += r.samples;
          merged.signAgrees += r.signAgrees;
          merged.signTested += r.signTested;
          merged.facingAgrees += r.facingAgrees;
          merged.groundedMaxX = Math.max(merged.groundedMaxX, r.groundedMaxX);
          merged.aerial.push(...r.aerial);
          for (const [k, n] of Object.entries(r.groundedX)) merged.groundedX[k] = (merged.groundedX[k] ?? 0) + n;
          for (const [k, row] of Object.entries(r.byState)) {
            const into = (merged.byState[k] ??= { n: 0, sum: 0, zero: 0, kbSum: 0 });
            into.n += row.n;
            into.sum += row.sum;
            into.zero += row.zero;
            into.kbSum += row.kbSum;
          }
          for (const [k, row] of Object.entries(r.groundedByBin)) {
            const into = (merged.groundedByBin[k] ??= { n: 0, sum: 0, zero: 0, min: 999, max: -999, angles: [] });
            into.n += row.n;
            into.sum += row.sum;
            into.zero += row.zero;
            into.min = Math.min(into.min, row.min);
            into.max = Math.max(into.max, row.max);
            into.angles.push(...row.angles.slice(0, Math.max(0, 6000 - into.angles.length)));
          }
          resolve();
        });
      }),
  ),
);

const median = (xs) => {
  if (!xs.length) return null;
  const s2 = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s2.length / 2);
  return s2.length % 2 ? s2[m] : (s2[m - 1] + s2[m]) / 2;
};
console.log(`${merged.games} doubles games, ${merged.samples} hits from a move whose only angle is 361, victim frozen\n`);

console.log("=== the direction rule (finding 8c) ===");
console.log(`  the victim's side of the attacker puts the angle in the first quadrant: ${merged.signAgrees} of ${merged.signTested} (${((100 * merged.signAgrees) / merged.signTested).toFixed(2)}%)`);
console.log(`  the attacker's facing does:                                            ${merged.facingAgrees} of ${merged.signTested} (${((100 * merged.facingAgrees) / merged.signTested).toFixed(2)}%)`);
console.log("  OUTSTANDING.md 2c records the facing alone at 58.83% and calls direction unrecoverable.\n");

console.log("=== x144, the airborne constant ===");
const aer = merged.aerial;
console.log(`  n=${aer.length}   mean ${(aer.reduce((x, y) => x + y, 0) / aer.length).toFixed(4)} deg   median ${median(aer).toFixed(4)} deg`);
{
  const near = aer.filter((x) => x > 30 && x < 60);
  console.log(`  of those between 30 and 60: n=${near.length}  mean ${(near.reduce((x, y) => x + y, 0) / near.length).toFixed(4)}  median ${median(near).toFixed(4)}`);
  const hist = {};
  for (const x of aer) {
    const b = (Math.floor(x * 2) / 2).toFixed(1);
    hist[b] = (hist[b] ?? 0) + 1;
  }
  const top = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 8);
  console.log("  commonest half-degree buckets: " + top.map(([b, n]) => `${b} (${((100 * n) / aer.length).toFixed(1)}%)`).join("  "));
}

console.log("\n=== x14C, x148 and x150: the grounded ramp ===");
console.log("predicted kb    n      zero%    median angle    min      max");
for (const b of KB_BINS) {
  const r = merged.groundedByBin[String(b)];
  if (!r || r.n < 15) continue;
  console.log(
    `  >=${String(b).padEnd(5)}${String(r.n).padStart(8)}${((100 * r.zero) / r.n).toFixed(1).padStart(9)}%${(median(r.angles) ?? 0).toFixed(2).padStart(14)}${r.min.toFixed(1).padStart(9)}${r.max.toFixed(1).padStart(9)}`,
  );
}
console.log("  The bin where zero% collapses is x14C. The median where it stops climbing is x148,");
console.log("  and the bin it reaches that at is x150.");

console.log("\n=== the grounded/aerial boundary, per victim state ===");
console.log("state    n     mean angle   zero%   mean kb");
for (const [st, r] of Object.entries(merged.byState).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  if (r.n < 20) continue;
  console.log(`  ${String(st).padStart(4)}${String(r.n).padStart(8)}${(r.sum / r.n).toFixed(2).padStart(12)}${((100 * r.zero) / r.n).toFixed(1).padStart(8)}%${(r.kbSum / r.n).toFixed(1).padStart(10)}`);
}

console.log("\n=== the grounded clamp (ftCommonData+164) ===");
console.log(`  largest |attackX| seen on a grounded victim: ${merged.groundedMaxX.toFixed(3)} units a frame`);
{
  const rows = Object.entries(merged.groundedX).sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 10);
  console.log("  the top of the distribution: " + rows.map(([b, n]) => `${b}:${n}`).join("  "));
  console.log("  A wall rather than a taper is the clamp; divide by 0.03 for knockback units.");
}
const json = str("--json");
if (json) {
  const slim = { ...merged, aerial: merged.aerial.length, groundedByBin: Object.fromEntries(Object.entries(merged.groundedByBin).map(([k, r]) => [k, { ...r, angles: r.angles.length }])) };
  fs.writeFileSync(json, JSON.stringify(slim, null, 1), "utf8");
  console.log(`\nwrote ${json}`);
}
