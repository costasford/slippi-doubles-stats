// Command grabs: does the game's own "holding" bit name who dealt a captured fighter's damage?
//
// A command grab's damage lands without a freeze, the way a throw's release does: the
// residue ledger's command-grab class (scripts/census-residue.mjs) is a Falcon or Ganondorf
// dive's catch (6) and release (12, 15), Kirby's inhale (5, 10) and Yoshi's egg lay, all
// with the victim unfrozen, and move timing handing them to a bystander whose move fits the
// number. The replay says who is holding whom: the post-frame's third flag byte, 0x04, "is
// holding another character due to grab/command grab" (slippi-wiki SPEC.md at 71c6a39;
// src/replayFlags.mjs reads it). So the hypothesis: when the victim is in a command grab's
// capture state and did not freeze on the frame -- nobody else's hitbox landed on them --
// the damage is the captor's, and the captor is the one other fighter the game marks as
// holding somebody.
//
// Over every hit the attack-instance record names an attacker for, in the scoreable
// replays, with the victim in a capture state (ftCommon/forward.h: 271-292 and 301-304) on
// the frame or the one before and no fresh freeze: how often exactly one other fighter has
// the bit, on the frame or the one before, and how often that fighter is the record's
// attacker. The test that counts, as with the two-hit rule, is this population and not the
// residue: the residue shows what a rule would fix and is blind to what it would break.
//
// Reads the frame cache (with the flags beside it). Names replays by Slippi's timestamp or a
// hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-command-grabs.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { flagByte } from "../src/replayFlags.mjs";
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
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const CAPTURED = [
  [271, 292],
  [301, 304],
];
const captured = (s) => CAPTURED.some(([lo, hi]) => s >= lo && s <= hi);
const holding = (post) => post?.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0;

const tally = { n: 0, right: 0, wrong: 0, none: 0, several: 0 };
const byVictimState = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !(now.percent - was.percent > 0.001)) continue;
      if (!captured(was.actionStateId) && !captured(now.actionStateId)) continue;
      const fresh = (now.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was.hitlagRemaining ?? 0) - 1;
      if (fresh) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      tally.n++;
      const holders = idxs.filter((j) => j !== v && (holding(F[k]?.players?.[j]?.post) || holding(F[k - 1]?.players?.[j]?.post)));
      const key = `victim ${captured(was.actionStateId) ? was.actionStateId : now.actionStateId}`;
      const row = byVictimState.get(key) ?? { n: 0, right: 0, wrong: 0, none: 0, several: 0 };
      row.n++;
      let verdict;
      if (holders.length === 1) verdict = holders[0] === truth ? "right" : "wrong";
      else verdict = holders.length === 0 ? "none" : "several";
      tally[verdict]++;
      row[verdict]++;
      byVictimState.set(key, row);
      if (LIST && verdict !== "right") lines.push(`${verdict.padEnd(7)} ${replayLabel(path.basename(file))} f${k} P${v} dmg ${(now.percent - was.percent).toFixed(2)} victim ${was.actionStateId}->${now.actionStateId} truth P${truth} holders [${holders.join(",")}]`);
    }
  }
}
console.log(`${tally.n} hits on a captured fighter with no fresh freeze, the record naming an attacker`);
console.log(`the holding bit names one fighter: the record's attacker ${tally.right}, somebody else ${tally.wrong}; nobody ${tally.none}, several ${tally.several}\n`);
for (const [k, r] of [...byVictimState].sort((a, b) => b[1].n - a[1].n)) console.log(`  ${k.padEnd(12)} ${String(r.n).padStart(5)}: right ${r.right}, wrong ${r.wrong}, none ${r.none}, several ${r.several}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
