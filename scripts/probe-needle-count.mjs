// Several of one Sheik's needles landing on one frame.
//
// resolveViaNeedleHit credits a needle that bounces off its victim (state 0 -> 4, within 15 units) on the
// hit frame, and refuses any damage above one needle's 3 (PROJECTILE_MAX_DAMAGE): a needle deals 3, and
// staling only lowers it. But needles fly in a spread, and two that land together deal two needles'
// damage -- the residue ledger's 20260810T203034 f79, 6.00 with two of one Sheik's needles bouncing off
// the victim on the frame. This takes every labelled hit on the scoreable replays where the victim froze
// fresh, counts each owner's needles bouncing within the radius on the hit frame (the rule's window), and
// tallies, by how many needles one owner landed and whether the damage is within that many needles'
// damage, whether the record names that owner.
//
// Reads the frame cache. Usage: node scripts/probe-needle-count.mjs [--from N --limit N] [folder]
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
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const NEEDLE = 79;
const RADIUS = 15;
const PER_NEEDLE = 3;
const CEILING = 1.15;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;

const tally = new Map();
const lines = [];
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const items = F[k]?.items ?? [];
    if (!items.some((it) => it.typeId === NEEDLE && it.state === 4)) continue;
    const flyingBefore = new Set((F[k - 1]?.items ?? []).filter((it) => it.typeId === NEEDLE && it.state === 0).map((it) => it.spawnId));
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !fresh(now, was)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const counts = new Map();
      for (const it of items) {
        if (it.typeId !== NEEDLE || it.state !== 4 || !flyingBefore.has(it.spawnId) || it.owner === v || !idxs.includes(it.owner)) continue;
        if (Math.hypot(it.positionX - now.positionX, it.positionY - now.positionY) > RADIUS) continue;
        counts.set(it.owner, (counts.get(it.owner) ?? 0) + 1);
      }
      if (counts.size !== 1) continue;
      const [[owner, n]] = counts;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const fits = dealt <= n * PER_NEEDLE * CEILING + 0.01 ? "within that many needles' damage" : "more than that many needles deal";
      const over = dealt > PER_NEEDLE + 0.011 ? "more than one needle's 3" : "one needle's 3 or less";
      bump(`${n} needle(s) | ${over} | ${fits} | ${owner === truth ? "the record names their owner" : "the record names somebody else"}`);
      if (n >= 2 && dealt > PER_NEEDLE + 0.011) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)} hl ${now.hitlagRemaining} st ${was.actionStateId}->${now.actionStateId}: ${n} needles of P${owner}, record P${truth}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: one owner's needles bouncing off a fresh-frozen labelled victim on the hit frame`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(120)} ${String(n).padStart(6)}`);
for (const line of lines) console.log("  " + line);
