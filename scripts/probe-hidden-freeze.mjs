// A hit on a fighter already frozen, whose own freeze the countdown hides.
//
// A victim's freeze shows a hit by starting afresh. But a fighter already frozen -- in hitlag from landing an attack
// of their own, say -- who is hit for a damage whose freeze is no longer than what their countdown had left shows no
// fresh freeze: 20260629T230748 f966, a Peach frozen 7 from her own hit, 6 on the frame before, took a thrown
// Jigglypuff's body for 6.00, whose freeze is 5 -- and her freeze read 5, a countdown. Every rule that asks first
// whether the victim froze afresh turns the hit down.
//
// This takes every hit on the scoreable replays where the victim's freeze counts down (now = before - 1 > 0) and the
// damage is real, and asks: does the countdown's value equal that hit's own freeze (its whole damage, as
// ftCommon_CalcHitlag gives it, plain or electric), and how does the chain answer it (from an answers directory).
//
// Reads the frame cache. Usage: node scripts/probe-hidden-freeze.mjs <answers dir> [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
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
const plain = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]));
const [answersDir, folder] = plain;
const ROOT = folder ?? "D:/Slippi/doubles";
const answers = new Map();
if (answersDir) for (const f of fs.readdirSync(answersDir)) for (const a of JSON.parse(fs.readFileSync(path.join(answersDir, f), "utf8"))) answers.set(`${a[0]}:${a[1]}:${a[2]}`, a);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const freezeOf = (d, electric) => Math.trunc(Math.trunc(Math.trunc(d) * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));
const tally = new Map();
const bump = (k) => tally.set(k, (tally.get(k) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const label = replayLabel(path.basename(file));
  const stamp = label.match(/\d{8}T\d{6}/)?.[0];
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was || now.hitlagRemaining == null || was.hitlagRemaining == null) continue;
      const dmg = hitDamage(now, was);
      if (!(dmg > 0.5)) continue;
      if (!(now.hitlagRemaining > 0 && now.hitlagRemaining === was.hitlagRemaining - 1)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null) continue;
      const fits = now.hitlagRemaining === freezeOf(dmg + 1e-6, false) || now.hitlagRemaining === freezeOf(dmg + 1e-6, true);
      const a = answers.get(`${stamp}:${k}:${v}`);
      const verdict = !a ? "unscored" : a[5] == null ? "open" : a[5] === a[4] ? "right" : "wrong";
      bump(`countdown equals the hit's freeze: ${fits ? "yes" : "no "} | ${verdict}`);
      if (LIST && verdict !== "right") lines.push(`${verdict} ${label} f${k} P${v} +${dmg.toFixed(2)} hl${was.hitlagRemaining}->${now.hitlagRemaining}${fits ? " (the hit's freeze)" : ""} st${was.actionStateId}->${now.actionStateId}; truth P${truth}${a?.[5] != null ? ` answer P${a[5]} by ${a[6]}` : ""}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits on a fighter whose freeze only counts down`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(60)} ${n}`);
for (const l of lines.slice(0, 60)) console.log("  " + l);
