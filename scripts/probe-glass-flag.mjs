// Does the game's own offscreen bit say which 1-point ticks are the magnifying glass?
//
// The glass is in fighter.c's Fighter_procAnim, the per-frame update (read through gh api on
// 1 Oct 2026): a counter, dmg.x1910, counts the frames a player is shown in the glass
// (ifMagnify_802FC998, the bubble's own state, which needs ftLib_IsOffscreen -- x221F_b0)
// and resets whenever they are not; at ftCommonData->x7AC it charges x7B4 damage through
// Fighter_TakeDamage_8006CC7C, outside any hit, and starts again -- only below x7B0 percent,
// and never for a sub-fighter. Off the disc (scripts/read-ftcommondata.mjs): 60 frames, 1
// point, 150 percent.
//
// So a glass tick is exactly 1 point, with no hit -- no fresh freeze -- on a fighter the
// game has marked offscreen, below 150. src/magnifyingGlass.mjs recognises them without the
// bit, from the shape: no hitlag, not in a damage state, and far from the stage or 60
// frames from another; it skips ticks on fighters still in a damage state by design. This
// asks, for every 1.00 with no fresh freeze over the scoreable replays, what the bit says
// against what the classifier says, and whether the attack-instance record moved on the
// frame, as it does for a hit.
//
// Reads the frame cache, and the flags straight from each replay (src/replayFlags.mjs).
// Prints counts only, and replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-glass-flag.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readStateFlags, attachStateFlags, isOffscreen } from "../src/replayFlags.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";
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
const DAMAGE = [0x4b, 0x5b];

const table = new Map();
const add = (key) => table.set(key, (table.get(key) ?? 0) + 1);
const lines = [];
let games = 0;
let ticks = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const game = fc.read(dir, file);
  if (!game) continue;
  const flags = readStateFlags(file);
  if (!flags) continue;
  attachStateFlags(game.frames, flags);
  games++;
  const F = game.frames;
  const idxs = game.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || Math.abs(now.percent - was.percent - 1) >= 0.005) continue;
      const fresh = (now.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was.hitlagRemaining ?? 0) - 1;
      if (fresh) continue;
      ticks++;
      const bit = isOffscreen(now.stateFlags) || isOffscreen(was.stateFlags);
      const glass = isMagnifyingGlassTick(now, was, { frames: F, frameNumber: k, playerIndex: v });
      const instanceMoved = now.instanceHitBy !== was.instanceHitBy;
      const under150 = was.percent < 150;
      const damaged = was.actionStateId >= DAMAGE[0] && was.actionStateId <= DAMAGE[1];
      add(`bit ${bit ? "OFFSCREEN" : "onscreen "} | classifier ${glass ? "glass   " : "not glass"} | instance ${instanceMoved ? "MOVED" : "still"} | ${under150 ? "<150" : ">=150"} | ${damaged ? "in a damage state" : "not damaged"}`);
      if (LIST && bit !== glass) lines.push(`${bit ? "bit only " : "classifier only"} ${replayLabel(path.basename(file))} f${k} P${v} at ${was.percent.toFixed(1)}% state ${was.actionStateId} instance ${instanceMoved ? "moved" : "still"}`);
    }
  }
}
console.log(`${games} games; ${ticks} frames of exactly 1.00 with no fresh freeze\n`);
for (const [k, n] of [...table].sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(6)}  ${k}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
