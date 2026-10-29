// What does the Sakurai angle actually resolve to?
//
// 361 is not an angle. It is a marker telling the game to compute one at runtime
// from the victim's situation, and it is on a very large share of Melee's hitboxes
// -- Marth's tilts and aerials, Jigglypuff's aerials, every forward throw checked
// so far. So the launch-angle channel (OUTSTANDING.md 2c) is blind wherever it
// appears, and how much that channel is worth depends entirely on whether 361 can
// be resolved.
//
// Rather than transcribe a rule, measure the realised angle. Every labelled hit
// whose move has 361 as its ONLY angle is a sample: the attacker is named, the move
// is unambiguous, and post.selfInducedSpeeds gives the direction the victim actually
// went. If those cluster on a couple of values, the rule is readable straight off
// the distribution -- and if they cluster differently for a grounded victim than an
// airborne one, that is the documented split falling out of the data.
//
// The horizontal sign is taken as whichever of the two fits a positive angle,
// because Melee reverses some hitboxes on the victim's side rather than on the
// attacker's facing (measured at 58.83% for the facing alone), so only the
// magnitude is recoverable.
//
// Usage: node scripts/probe-sakurai-angle.mjs <folder> [--workers N] [--from N] [--limit N]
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

// Melee's damage states. The aerial ones (DamageFly*) are 0x53-0x5b; the grounded
// ones (DamageHi/Neutral/Lw and the rolls) sit below that.
// Superseded (29 Oct 2026, the ftCommon_MotionState enum in ftCommon/forward.h at
// 79b13a3, counted from DeadDown = 0): 0x53 is DamageLw3, DamageAir1-3 are
// 0x54-0x56 and DamageFlyHi-DamageFlyRoll 0x57-0x5b, so the range below holds
// DamageLw3 and DamageAir1-3 as well as the DamageFly states. What this probe
// reported with it is not re-checked.
const AERIAL_DAMAGE = [0x53, 0x5b];

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { getMoveHitboxAngles } = await import("../src/framedata.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, samples: 0, byAngle: {}, grounded: {}, aerial: {}, byDamage: {} };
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
        const angles = getMoveHitboxAngles(nameOf.get(a), at.actionStateId);
        // Only moves whose every hitbox is the Sakurai marker, so the realised
        // angle cannot be some other hitbox of the same move.
        if (!angles || angles.length !== 1 || angles[0] !== 361) continue;
        out.samples++;
        const mag = (Math.atan2(Math.abs(sp.attackY), Math.abs(sp.attackX)) * 180) / Math.PI;
        const bucket = String(Math.round(mag));
        out.byAngle[bucket] = (out.byAngle[bucket] ?? 0) + 1;
        const aerial = now.actionStateId >= AERIAL_DAMAGE[0] && now.actionStateId <= AERIAL_DAMAGE[1];
        const into = aerial ? out.aerial : out.grounded;
        into[bucket] = (into[bucket] ?? 0) + 1;
        // Knockback grows with damage and percent, so if the split is a threshold
        // on knockback it should show as a split on damage.
        const db = dmg < 5 ? "<5" : dmg < 10 ? "5-10" : dmg < 15 ? "10-15" : ">=15";
        const key = `${db}|${bucket}`;
        out.byDamage[key] = (out.byDamage[key] ?? 0) + 1;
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

const merged = { games: 0, samples: 0, byAngle: {}, grounded: {}, aerial: {}, byDamage: {} };
const addAll = (into, from) => {
  for (const [k, n] of Object.entries(from)) into[k] = (into[k] ?? 0) + n;
};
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
          merged.samples += r.samples;
          addAll(merged.byAngle, r.byAngle);
          addAll(merged.grounded, r.grounded);
          addAll(merged.aerial, r.aerial);
          addAll(merged.byDamage, r.byDamage);
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games, ${merged.samples} labelled hits from a move whose only angle is 361\n`);
const top = (label, obj, total) => {
  console.log(label);
  const rows = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  let run = 0;
  for (const [deg, n] of rows.slice(0, 10)) {
    run += n;
    console.log(`  ${String(deg).padStart(4)} deg ${String(n).padStart(8)}  ${((100 * n) / total).toFixed(2).padStart(6)}%   cumulative ${((100 * run) / total).toFixed(2)}%`);
  }
  console.log(`  (${rows.length} distinct values in all)\n`);
};
top("realised angle, all samples", merged.byAngle, merged.samples);
const gTotal = Object.values(merged.grounded).reduce((a, b) => a + b, 0);
const aTotal = Object.values(merged.aerial).reduce((a, b) => a + b, 0);
top(`victim in a grounded damage state (${gTotal})`, merged.grounded, gTotal || 1);
top(`victim in an aerial damage state (${aTotal})`, merged.aerial, aTotal || 1);
console.log("by damage band, to see whether the split is a knockback threshold:");
for (const band of ["<5", "5-10", "10-15", ">=15"]) {
  const rows = Object.entries(merged.byDamage)
    .filter(([k]) => k.startsWith(band + "|"))
    .map(([k, n]) => [Number(k.split("|")[1]), n])
    .sort((a, b) => b[1] - a[1]);
  const tot = rows.reduce((a, r) => a + r[1], 0);
  if (!tot) continue;
  console.log(`  ${band.padEnd(6)} n=${String(tot).padStart(7)}   ${rows.slice(0, 5).map(([d, n]) => `${d}deg ${((100 * n) / tot).toFixed(0)}%`).join("  ")}`);
}
