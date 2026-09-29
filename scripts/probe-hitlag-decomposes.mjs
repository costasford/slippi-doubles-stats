// Can an attacker's own hitlag tell you how much damage they dealt?
//
// This is the question that decides whether a damage event could carry more than
// one contributor. On 63 of the 92 labelled errors both candidates' hitboxes
// connected on the same frame: the victim's percent moves once by the sum, the
// game records one attacker, and the resolver names the other. Neither is wrong.
// To express that honestly a damage event would have to say "Marth 12, Fox 3.47"
// rather than pick one -- which needs a way to split the total.
//
// ftCommon_CalcHitlag (src/melee/ft/ftcommon.c) is (int)((int)(dmg * x198 + x19C)
// * mul), and each side of a hit freezes by that function of the damage. The
// victim's freeze is no use here, because with two hits landing it is set by one
// of them. But each ATTACKER's freeze is computed from their own hit alone, so if
// hitlag is a clean function of damage then two attackers' hitlag values decompose
// the total independently of any damage-table arithmetic.
//
// So: over hits where exactly one other player froze fresh -- unambiguously one
// attacker, one damage figure -- is hitlag a function of damage? If the mapping is
// many-to-one it is still useful as a constraint; if it is noisy it is not usable
// at all.
//
// Usage: node scripts/probe-hitlag-decomposes.mjs <folder> [--workers N] [--from N] [--limit N]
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

if (isChild) {
  const { SlippiGame } = await import("@slippi/slippi-js/node");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, single: 0, multi: 0, oneHitEach: 0, sharedVictim: 0, byLag: {}, multiSamples: [] };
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
    const F = game.frames;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    const fresh = (n, b) => n && b && (n.hitlagRemaining ?? 0) > 0 && (n.hitlagRemaining ?? 0) !== (b.hitlagRemaining ?? 0) - 1;
    for (const k of Object.keys(F).map(Number)) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        // Everyone else whose own hitbox connected on this frame: froze fresh and
        // took no damage themselves.
        const connected = idxs.filter((j) => {
          if (j === v) return false;
          const a = P(k, j);
          const ab = P(k - 1, j);
          return fresh(a, ab) && !(a.percent - ab.percent > 0.001);
        });
        if (connected.length === 1) {
          out.single++;
          const lag = P(k, connected[0]).hitlagRemaining;
          const key = String(lag);
          const row = (out.byLag[key] ??= { n: 0, min: Infinity, max: -Infinity, sum: 0 });
          row.n++;
          row.min = Math.min(row.min, dmg);
          row.max = Math.max(row.max, dmg);
          row.sum += dmg;
        } else if (connected.length > 1) {
          out.multi++;
          // Two attackers connecting on one frame is not the same event as two
          // attackers hitting ONE victim. If as many victims took damage on this
          // frame as there are attackers connecting, the likely reading is one hit
          // each -- which a single-attacker model expresses perfectly well. Only a
          // frame where fewer victims took damage than attackers connected needs a
          // damage event to carry more than one contributor.
          const victimsHurt = idxs.filter((j) => {
            const n2 = P(k, j);
            const b2 = P(k - 1, j);
            return n2 && b2 && n2.percent - b2.percent > 0.001;
          }).length;
          const bucket = victimsHurt >= connected.length ? "oneHitEach" : "sharedVictim";
          out[bucket] = (out[bucket] ?? 0) + 1;
          if (out.multiSamples.length < 80) {
            out.multiSamples.push({
              file: path.basename(files[i]),
              frame: k,
              victim: v,
              dmg: Number(dmg.toFixed(2)),
              lags: connected.map((j) => ({ p: j, lag: P(k, j).hitlagRemaining })),
            });
          }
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

const merged = { games: 0, single: 0, multi: 0, oneHitEach: 0, sharedVictim: 0, byLag: {}, multiSamples: [] };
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
          merged.single += r.single;
          merged.multi += r.multi;
          merged.oneHitEach += r.oneHitEach ?? 0;
          merged.sharedVictim += r.sharedVictim ?? 0;
          for (const [k, row] of Object.entries(r.byLag)) {
            const into = (merged.byLag[k] ??= { n: 0, min: Infinity, max: -Infinity, sum: 0 });
            into.n += row.n;
            into.min = Math.min(into.min, row.min);
            into.max = Math.max(into.max, row.max);
            into.sum += row.sum;
          }
          merged.multiSamples.push(...r.multiSamples.slice(0, Math.max(0, 80 - merged.multiSamples.length)));
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games`);
console.log(`${merged.single} damage frames with exactly ONE other player's hitbox connecting`);
console.log(merged.multi + " with TWO OR MORE hitboxes connecting, of which:");
console.log("  " + merged.oneHitEach + " have as many hurt victims as connecting attackers -- one hit each, which a single-attacker model expresses fine");
console.log("  " + merged.sharedVictim + " have fewer victims than attackers -- THESE need a damage event to carry more than one contributor");
console.log("");
console.log("attacker hitlag -> the damage that attacker dealt (one-attacker frames only)");
console.log("lag        n      min      max     mean   spread");
console.log("-".repeat(52));
for (const [lag, r] of Object.entries(merged.byLag).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  if (r.n < 20) continue;
  console.log(String(lag).padStart(3) + String(r.n).padStart(9) + r.min.toFixed(2).padStart(9) + r.max.toFixed(2).padStart(9) + (r.sum / r.n).toFixed(2).padStart(9) + (r.max - r.min).toFixed(2).padStart(9));
}
console.log("\nA tight spread per lag means hitlag determines damage and so decomposes a");
console.log("two-attacker total. A wide one means it is only a constraint, not a solution.");
console.log("\nsome two-attacker frames, with each attacker's own freeze:");
for (const m of merged.multiSamples.slice(0, 14)) console.log(`  ${m.file} f${m.frame} P${m.victim} took ${m.dmg}  from ${m.lags.map((l) => `P${l.p} lag ${l.lag}`).join(" + ")}`);
