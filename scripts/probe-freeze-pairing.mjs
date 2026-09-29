// What freeze pairings actually occur, measured instead of derived.
//
// Freezing is the most informative mechanic in this file and the one that has
// misled the work most often. The reason is not that hitlag is noisy -- it is that
// the model of it is a set of hand-derived special cases, and a rule built on those
// treats "my model does not predict this pairing" as "this candidate did not hit
// them", which is a different claim.
//
// What is known from ftCommon_CalcHitlag (src/melee/ft/ftcommon.c): both sides of a
// hit freeze by (int)((int)(dmg * x198 + x19C) * mul) against the SAME damage, so
// for an ordinary hit the two lengths are equal. Three exceptions are in the code
// already: electric multiplies the victim's by x1A4, measured at 1.5; a crouching
// victim's is shortened by x1A0; and mul is per-fighter, so anything else that
// writes x1960_vibrateMult changes it too.
//
// The trouble is that freezeMatchesVictimHitlag encodes exactly those three and no
// more, and over the 92 labelled errors NEITHER candidate's freeze matches the
// victim's on 47 of them -- while the wrongly-guessed player matches more often
// than the true one, 18 against 10. So the model is incomplete in a way that makes
// the signal actively misleading.
//
// This measures the thing itself. Every labelled hit is a known pairing: lastHitBy
// names the attacker, so (their freeze, the victim's freeze, the damage) is a
// ground-truth sample. Aggregated over the corpus that is the joint distribution,
// and it answers the question a rule needs answered -- given my freeze and the
// victim's, how often is that pairing real? -- without deriving anything.
//
// It also separates the three states a rule should distinguish and currently does
// not: a pairing that SUPPORTS the candidate, one that RULES THEM OUT because it
// never occurs among known-true hits, and one the signal is SILENT on because the
// attacking side does not freeze at all (projectiles, throw releases, and a
// multi-hit move's later hits landing while its owner is still frozen).
//
// Usage: node scripts/probe-freeze-pairing.mjs <folder> [--workers N] [--from N] [--limit N] [--json out.json]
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
const SQUAT = [0x27, 0x28];

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { moveCouldBeElectric } = await import("../src/framedata.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, labelled: 0, pairs: {}, attackerSilent: 0, silentWhy: {}, contaminated: 0 };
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
        // A labelled hit: the game names the attacker, so the pairing is known.
        if (a == null || a === 6 || a === v || !idxs.includes(a)) continue;
        const at = P(k, a);
        const atBefore = P(k - 1, a);
        if (!at || !atBefore) continue;
        out.labelled++;
        // Another victim hurt on this frame means the victim's own freeze may have
        // been set by a different hit, so the sample is contaminated. Counted and
        // excluded rather than left to blur the distribution.
        const alsoHurt = idxs.some((j) => {
          if (j === v) return false;
          const n2 = P(k, j);
          const b2 = P(k - 1, j);
          return !!n2 && !!b2 && n2.percent - b2.percent > 0.001;
        });
        if (alsoHurt) {
          out.contaminated++;
          continue;
        }
        const vLag = now.hitlagRemaining ?? 0;
        const aLag = at.hitlagRemaining ?? 0;
        const aFresh = aLag > 0 && aLag !== (atBefore.hitlagRemaining ?? 0) - 1;
        if (aLag === 0 || !aFresh) {
          // The attacking side did not freeze on this frame at all. A rule must be
          // silent here, not adverse. Why it happens is worth counting.
          out.attackerSilent++;
          const why = aLag === 0 ? (at.actionStateId >= 0xdb && at.actionStateId <= 0xde ? "throw release" : "no freeze at all") : "already frozen (multi-hit continuation)";
          out.silentWhy[why] = (out.silentWhy[why] ?? 0) + 1;
          continue;
        }
        const electric = moveCouldBeElectric(nameOf.get(a), at.actionStateId);
        const crouched = SQUAT.includes(before.actionStateId);
        const key = `${aLag}>${vLag}`;
        const row = (out.pairs[key] ??= { n: 0, electric: 0, crouched: 0, dmgMin: Infinity, dmgMax: -Infinity });
        row.n++;
        if (electric) row.electric++;
        if (crouched) row.crouched++;
        row.dmgMin = Math.min(row.dmgMin, dmg);
        row.dmgMax = Math.max(row.dmgMax, dmg);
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

const merged = { games: 0, labelled: 0, pairs: {}, attackerSilent: 0, silentWhy: {}, contaminated: 0 };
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
          merged.labelled += r.labelled;
          merged.attackerSilent += r.attackerSilent;
          merged.contaminated += r.contaminated;
          for (const [k, n] of Object.entries(r.silentWhy)) merged.silentWhy[k] = (merged.silentWhy[k] ?? 0) + n;
          for (const [k, row] of Object.entries(r.pairs)) {
            const into = (merged.pairs[k] ??= { n: 0, electric: 0, crouched: 0, dmgMin: Infinity, dmgMax: -Infinity });
            into.n += row.n;
            into.electric += row.electric;
            into.crouched += row.crouched;
            into.dmgMin = Math.min(into.dmgMin, row.dmgMin);
            into.dmgMax = Math.max(into.dmgMax, row.dmgMax);
          }
          resolve();
        });
      }),
  ),
);

const rows = Object.entries(merged.pairs).map(([k, r]) => {
  const [aLag, vLag] = k.split(">").map(Number);
  return { aLag, vLag, ...r };
});
const total = rows.reduce((a, r) => a + r.n, 0);
console.log(`${merged.games} doubles games, ${merged.labelled} labelled hits`);
console.log(`  ${merged.contaminated} excluded: another victim was hurt on the same frame, so the victim's freeze may be another hit's`);
console.log(`  ${merged.attackerSilent} the attacking side did not freeze fresh -- a rule must be SILENT on these, not adverse:`);
for (const [why, n] of Object.entries(merged.silentWhy).sort((a, b) => b[1] - a[1])) console.log(`      ${String(n).padStart(7)}  ${why}`);
console.log(`  ${total} clean ground-truth pairings\n`);

const equal = rows.filter((r) => r.aLag === r.vLag).reduce((a, r) => a + r.n, 0);
const electricFit = rows.filter((r) => r.vLag === Math.floor(r.aLag * 1.5)).reduce((a, r) => a + r.n, 0);
const shorter = rows.filter((r) => r.vLag < r.aLag).reduce((a, r) => a + r.n, 0);
const longer = rows.filter((r) => r.vLag > r.aLag && r.vLag !== Math.floor(r.aLag * 1.5)).reduce((a, r) => a + r.n, 0);
console.log("what the model already covers");
console.log(`  victim lag EQUALS attacker lag            ${String(equal).padStart(7)}  ${((100 * equal) / total).toFixed(2)}%`);
console.log(`  victim lag = floor(attacker x 1.5)        ${String(electricFit).padStart(7)}  ${((100 * electricFit) / total).toFixed(2)}%   (the electric branch)`);
console.log(`  victim lag SHORTER than attacker's        ${String(shorter).padStart(7)}  ${((100 * shorter) / total).toFixed(2)}%   (crouch, per the code)`);
console.log(`  victim lag LONGER, and not the 1.5        ${String(longer).padStart(7)}  ${((100 * longer) / total).toFixed(2)}%   <-- unexplained by the current model\n`);

console.log("every pairing that occurs, most common first (n >= 25)");
console.log("atk  vic        n   share   electric  crouched   damage seen");
console.log("-".repeat(72));
for (const r of rows.sort((a, b) => b.n - a.n)) {
  if (r.n < 25) continue;
  const rel = r.aLag === r.vLag ? "=" : r.vLag === Math.floor(r.aLag * 1.5) ? "x1.5" : r.vLag < r.aLag ? "short" : "?";
  console.log(
    String(r.aLag).padStart(3) +
      String(r.vLag).padStart(5) +
      String(r.n).padStart(9) +
      ((100 * r.n) / total).toFixed(2).padStart(7) +
      "%" +
      String(r.electric).padStart(10) +
      String(r.crouched).padStart(10) +
      `   ${r.dmgMin.toFixed(2)}-${r.dmgMax.toFixed(2)}`.padEnd(18) +
      rel,
  );
}
const json = str("--json");
if (json) fs.writeFileSync(json, JSON.stringify({ total, silentWhy: merged.silentWhy, attackerSilent: merged.attackerSilent, contaminated: merged.contaminated, rows }, null, 1), "utf8");
console.log("\nA pairing with a large n is evidence FOR a candidate. One that never occurs in");
console.log("this many known-true hits is evidence AGAINST. Anything in the 'silent' count");
console.log("above is neither, and treating it as against is how a freeze rule goes wrong.");
