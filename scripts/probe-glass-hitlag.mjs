// Does the magnifying glass tick on a fighter who is still frozen?
//
// fighter.c's Fighter_procAnim (read through gh api at 3a2a8c0 on 2 Oct 2026) keeps the glass
// counter, dmg.x1910, ahead of its `if (!fp->x2219_b5)` -- the in-hitlag bit, which
// Fighter_8006D10C clears as hitlag ends -- so the count runs, and charges its point through
// Fighter_TakeDamage_8006CC7C, while the fighter is frozen. The glass rule
// (src/magnifyingGlass.mjs) takes no tick on a fighter frozen on the frame or the one before:
// its first version took three phantom hits, damage logged at a freeze and landing as it runs
// out (1 -> 0). A tick in the middle of a freeze that keeps running is not that shape. The
// residue ledger's tick class (scripts/census-residue.mjs) has 18 of them, all open: exactly
// 1.00, offscreen on both frames, the freeze counting on, the attack-instance record still.
//
// The population: every rise of exactly one point over the scoreable replays on a fighter the
// game marks offscreen (flags 5, 0x80) on the frame or the one before, under 150, in nobody's
// hands, whose freeze was running and still is (n -> n-1, n-1 > 0). Whether the record moved
// on the frame -- a hit moves it, the glass never does -- and what the chain answers on each
// today, masked as scripts/validate-instance-truth.mjs masks a scored hit (run it with
// SDS_DISABLE_METHODS=instance).
//
// Reads the frame cache with its flags. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-glass-hitlag.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isOffscreen } from "../src/replayFlags.mjs";
import { resolveAttacker } from "../src/resolveAttacker.mjs";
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
const inHands = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 239 && s <= 242) || (s >= 271 && s <= 304);

const tally = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || Math.abs(now.percent - was.percent - 1) > 0.005) continue;
      const hlW = was.hitlagRemaining ?? 0;
      const hlN = now.hitlagRemaining ?? 0;
      if (!(hlW > 0 && hlN === hlW - 1 && hlN > 0)) continue;
      if (!(isOffscreen(now.stateFlags) || isOffscreen(was.stateFlags))) continue;
      if (!(was.percent < 150) || inHands(now.actionStateId)) continue;
      const moved = now.instanceHitBy !== was.instanceHitBy;
      const labelled = now.lastHitBy != null && idxs.includes(now.lastHitBy) && now.lastHitBy !== v;
      const saved = [now.lastHitBy, now.instanceHitBy];
      now.lastHitBy = 6;
      now.instanceHitBy = 0;
      let today;
      try {
        today = resolveAttacker(F[k], v, idxs, charByIdx, F, k);
      } finally {
        [now.lastHitBy, now.instanceHitBy] = saved;
      }
      const key = `${moved ? "record moved" : "record still"}  ${labelled ? "labelled" : "broken  "}  chain: ${today ? (today.index == null ? `no attacker (${today.method})` : today.method) : "open"}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
      if (LIST && moved) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} hitlag ${hlW}->${hlN} st${now.actionStateId}`);
    }
  }
}
for (const [key, n] of [...tally].sort()) console.log(`${String(n).padStart(6)}  ${key}`);
if (LIST) for (const l of lines) console.log(l);
