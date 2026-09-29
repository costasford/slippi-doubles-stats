// The freeze pairings the model still cannot account for, and what marks them out.
//
// probe-freeze-pairing.mjs measured the joint distribution and reference/freeze-pairing.json
// records it. Three pairings are explained: equal (both sides freeze from the same damage),
// floor(attacker x 1.5) for an electric hit on the victim, and floor(attacker x 2/3) for a
// crouching victim -- the last now first-hand, p_ftCommonData->x1A0 read off the disc at
// 0.666667 (scripts/read-ftcommondata.mjs).
//
// What is left is shorter-but-not-two-thirds. The row that says so loudest is 5 -> 4: it
// happens 28 times with 19 of them crouched, and floor(5 x 2/3) is 3, so the multiplier
// calls a pairing that really occurs impossible.
//
// Two candidate mechanics, and this probe is meant to separate them rather than assume
// either:
//
//  - A HOLDER COUPLING. ftCo_Damage.c, in the branch guarded by fp->victim_gobj != NULL,
//    copies x183C_applied and x1960_vibrateMult between a fighter and the fighter they are
//    holding, and computes the held one's hitlag from the HOLDER's applied damage rather
//    than their own. Nothing here models that.
//  - Something else writing the multiplier. Ruled out as a carry-over: the multiplier is
//    reset to 1.0 every frame in Fighter_procCollResolve, alongside the shield and
//    reflect accumulators, so it cannot persist from an earlier hit.
//
// Reports, for every clean pairing that is shorter than the attacker's and not the crouch
// value, what share of them sit in each condition -- against the same share among the
// pairings the model DOES explain, because a condition that is common everywhere explains
// nothing.
//
// Usage: node scripts/probe-freeze-residue.mjs <folder> [--workers N] [--from N] [--limit N]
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

const SQUAT = [0x27, 0x29];
// The grab family a holder is in, and the captured family the held fighter is in.
const GRABBING = [0xd4, 0xde];
const HELD = [
  [0xdf, 0xe8],
  [0xed, 0xf3],
];
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const isHeld = (st) => HELD.some((r) => inRange(st, r));

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { moveCouldBeElectric } = await import("../src/framedata.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, explained: 0, residue: 0, conds: {}, rows: {}, samples: [] };
  const bump = (bucket, cond) => {
    const row = (out.conds[cond] ??= { residue: 0, explained: 0 });
    row[bucket]++;
  };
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
        const atBefore = P(k - 1, a);
        if (!at || !atBefore) continue;
        // Another victim hurt this frame and the freeze may be a different hit's.
        if (idxs.some((j) => j !== v && (P(k, j)?.percent ?? 0) - (P(k - 1, j)?.percent ?? 0) > 0.001)) continue;
        const vLag = now.hitlagRemaining ?? 0;
        const aLag = at.hitlagRemaining ?? 0;
        const aFresh = aLag > 0 && aLag !== (atBefore.hitlagRemaining ?? 0) - 1;
        if (aLag === 0 || !aFresh) continue;
        const crouched = inRange(before.actionStateId, SQUAT);
        const crouchValue = Math.floor(aLag * (2 / 3));
        const electricValue = Math.floor(aLag * 1.5);
        const isResidue = vLag < aLag && vLag !== crouchValue;
        const isExplained = vLag === aLag || vLag === electricValue || vLag === crouchValue;
        if (!isResidue && !isExplained) continue;
        const bucket = isResidue ? "residue" : "explained";
        out[bucket]++;
        // Every condition worth separating, scored the same way on both populations.
        const anyHolding = idxs.some((j) => inRange(P(k, j)?.actionStateId ?? -1, GRABBING));
        const conds = {
          "the victim is being held": isHeld(before.actionStateId) || isHeld(now.actionStateId),
          "the attacker is holding somebody": inRange(at.actionStateId, GRABBING),
          "anybody at all is mid-grab": anyHolding,
          "a third player is mid-grab": anyHolding && !inRange(at.actionStateId, GRABBING),
          "the victim was crouching": crouched,
          "the move can be electric": moveCouldBeElectric(nameOf.get(a), at.actionStateId),
          "an item is on the frame": (F[k]?.items ?? []).length > 0,
          "the victim was already in a damage state": before.actionStateId >= 0x4b && before.actionStateId <= 0x5b,
        };
        for (const [cond, on] of Object.entries(conds)) if (on) bump(bucket, cond);
        if (isResidue) {
          const key = `${aLag}>${vLag}`;
          const r = (out.rows[key] ??= { n: 0, crouched: 0, held: 0, holding: 0, anyGrab: 0 });
          r.n++;
          if (crouched) r.crouched++;
          if (conds["the victim is being held"]) r.held++;
          if (conds["the attacker is holding somebody"]) r.holding++;
          if (anyHolding) r.anyGrab++;
          if (out.samples.length < 20 && aLag === 5 && vLag === 4) {
            out.samples.push({ f: path.basename(files[i]), frame: k, victim: nameOf.get(v), vSt: before.actionStateId, attacker: nameOf.get(a), aSt: at.actionStateId, dmg: Number(dmg.toFixed(2)), crouched, held: conds["the victim is being held"], holding: conds["the attacker is holding somebody"], anyGrab: anyHolding });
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

const merged = { games: 0, explained: 0, residue: 0, conds: {}, rows: {}, samples: [] };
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
          merged.explained += r.explained;
          merged.residue += r.residue;
          for (const [cond, row] of Object.entries(r.conds)) {
            const into = (merged.conds[cond] ??= { residue: 0, explained: 0 });
            into.residue += row.residue;
            into.explained += row.explained;
          }
          for (const [key, row] of Object.entries(r.rows)) {
            const into = (merged.rows[key] ??= { n: 0, crouched: 0, held: 0, holding: 0, anyGrab: 0 });
            for (const f2 of ["n", "crouched", "held", "holding", "anyGrab"]) into[f2] += row[f2];
          }
          merged.samples.push(...r.samples.slice(0, Math.max(0, 14 - merged.samples.length)));
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games`);
console.log(`${merged.explained} pairings the model explains, ${merged.residue} it does not (shorter, and not the crouch value)\n`);
console.log("condition                                    of the residue    of the explained    lift");
for (const [cond, r] of Object.entries(merged.conds).sort((a, b) => b[1].residue / (merged.residue || 1) - a[1].residue / (merged.residue || 1))) {
  const res = (100 * r.residue) / (merged.residue || 1);
  const exp = (100 * r.explained) / (merged.explained || 1);
  const lift = exp > 0.0001 ? (res / exp).toFixed(1) + "x" : res > 0 ? "only here" : "-";
  console.log("  " + cond.padEnd(42) + res.toFixed(2).padStart(7) + "%" + exp.toFixed(2).padStart(18) + "%" + lift.padStart(12));
}
console.log("\nA condition common to both columns explains nothing. One with real lift is the lead.");
console.log("\nthe residue rows, most common first");
console.log("atk  vic        n   crouched   victim held   atk holding   any grab");
for (const [key, r] of Object.entries(merged.rows).sort((a, b) => b[1].n - a[1].n).slice(0, 14)) {
  const [aLag, vLag] = key.split(">");
  console.log(String(aLag).padStart(3) + String(vLag).padStart(5) + String(r.n).padStart(9) + String(r.crouched).padStart(11) + String(r.held).padStart(14) + String(r.holding).padStart(14) + String(r.anyGrab).padStart(11));
}
console.log("\nsome 5 -> 4 pairings, the row the crouch multiplier calls impossible:");
for (const s2 of merged.samples) console.log(`  ${s2.f} f${s2.frame}  ${s2.victim} st${s2.vSt} took ${s2.dmg} from ${s2.attacker} st${s2.aSt}   crouched=${s2.crouched} held=${s2.held} holding=${s2.holding} anyGrab=${s2.anyGrab}`);
