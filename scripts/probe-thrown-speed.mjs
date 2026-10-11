// How long a thrown fighter stays a hitbox: a number of frames, or a speed.
//
// resolveViaThrownCollision credits a thrown body's hit to its thrower, finding the throw within
// THROWN_COLLISION_LOOKBACK (30) frames. The decomp switches the thrown hitbox off by speed instead:
// in the damage-flight physics, once the flyer's |x8c_kb_vel| is below ftCommonData x1C8 -- 2.3 on
// the disc -- ftColl_8007AFF8 clears it (ftCo_Damage.c at 800752f; scripts/read-ftcommondata.mjs). The
// residue ledger's 20250420T221846 f4203 is a Fox up-thrown by a Ganondorf landing on a Marth 32
// frames after the release, still at 2.55 (OUTSTANDING.md 2d, "What is left in the throw class").
//
// This asks, of every labelled hit where the victim froze fresh and a fighter within 30 units froze
// fresh beside them, still in damage flight since being thrown (the walk throwerOf makes, taken back
// 240 frames): how many frames since the release, how fast the flyer was going the frame before, and
// whether the record names the thrower -- leaving out the release frame itself, before the flyer has
// any speed, and frames where the thrower froze, having landed something of their own.
//
// Measured over every scoreable replay (10 Oct 2026): beyond 30 frames, the flyer at 2.3 or more, 13
// credited to the thrower and 7 to somebody else (other attackers' hits, answered by exact damage first);
// below 2.3, none to the thrower and 26 to somebody else. Within 30 frames, 568 / 6 at speed and 47 / 21
// below it, the 47 mostly the thrower's own lasers. Hence throwerOf's walk past 30 frames while the flyer
// is at 2.3 or more (OUTSTANDING.md 2d, "What is left in the throw class").
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-thrown-speed.mjs [--from N --limit N] [folder]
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
// resolveAttacker's PAIRS, for the thrown states: the thrower's states for each.
const PAIRS = { 0xef: [0xdb], 0xf0: [0xdc], 0xf1: [0xdd], 0xf2: [0xde], 271: [361, 365], 272: [362, 366], 273: [363, 367], 274: [364, 368] };
const inDamage = (s) => s >= 0x4b && s <= 0x5b;
const X1C8 = 2.3;
const fresh = (n, w) => !!n && n.hitlagRemaining > 0 && !(w?.hitlagRemaining != null && n.hitlagRemaining === w.hitlagRemaining - 1);

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !fresh(now, was) || !(hitDamage(now, was) > 0.001)) continue;
      for (const f of idxs) {
        if (f === v) continue;
        const fn = F[k].players[f]?.post;
        const fw = F[k - 1].players[f]?.post;
        if (!fn || !fw || !fresh(fn, fw) || Math.hypot(fn.positionX - now.positionX, fn.positionY - now.positionY) > 30) continue;
        let thrower = null;
        let since = null;
        for (let t = k - 1; t >= k - 240; t--) {
          const s = F[t]?.players?.[f]?.post?.actionStateId;
          if (s == null) break;
          if (PAIRS[s]) {
            const by = idxs.filter((i) => i !== f && PAIRS[s].includes(F[t].players[i]?.post?.actionStateId));
            if (by.length === 1) {
              thrower = by[0];
              since = k - t;
            }
            break;
          }
          if (!inDamage(s)) break;
        }
        if (thrower == null || thrower === v || since < 2) continue;
        // A body landing freezes the flyer, not the thrower: a thrower who froze landed something of their own.
        if (fresh(F[k].players[thrower]?.post, F[k - 1].players[thrower]?.post)) continue;
        const truth = attackerByInstance(F, k, v, idxs);
        if (truth == null || truth === v) continue;
        const speed = Math.hypot(fw.selfInducedSpeeds?.attackX ?? 0, fw.selfInducedSpeeds?.attackY ?? 0);
        const band = since <= 30 ? "within 30 frames" : "beyond 30 frames";
        const fast = speed >= X1C8 ? "at 2.3 or more" : "below 2.3";
        bump(`${band} | flyer ${fast} | record names ${truth === thrower ? "the thrower" : "somebody else"}`);
        if (since > 30 && speed >= X1C8) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${hitDamage(now, was).toFixed(2)}: flyer P${f} ${since} frames after P${thrower}'s throw at ${speed.toFixed(2)}; record P${truth}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; a thrown flyer frozen beside a frozen victim, by frames since the throw and the flyer's speed`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(5)}`);
for (const line of lines.slice(0, 50)) console.log("  " + line);
if (lines.length > 50) console.log(`  ... and ${lines.length - 50} more`);
