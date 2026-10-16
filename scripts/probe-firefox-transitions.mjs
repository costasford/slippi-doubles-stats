// How a Firefox charge ends: the frame it leaves on, and the state that follows.
//
// Fox's and Falco's up special charges (353 on the ground, 354 in the air) and then travels (355, 356). The
// charge's animation is 42 frames on the disc (getMoveDamageWindows' totalFrames), and its only hitboxes deal 2
// on its even frames 20-32; the travel's one hitbox runs its whole animation, 14 for Fox and 16 for Falco.
//
// Measured over replays 1700-2300 (15 Oct 2026, at 4df8408): a Fox's air charge left on its frame 42 for the
// travel 2,305 times, a Falco's 532, and every other exit from frame 42 but one was into a damage state -- 36 and
// 5, the fighter hit on that very frame, where the travel's hitbox can still land (20260803T164917 f5647; exact
// damage's firefoxTravelAfter in src/resolveAttacker.mjs); the one, a Falco KO'd (state 0). A ground charge left
// on its frame 42 for the travel 18 times (Fox) and once (Falco). Exits from earlier frames are a fighter hit
// mid-charge, or the charge cancelled.
//
// Reads the frame cache. Usage: node scripts/probe-firefox-transitions.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "./lib/frame-cache.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 2300);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const FOX = 2;
const FALCO = 20;
const CHARGES = [353, 354];

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players) continue;
  const F = g.frames;
  for (const p of g.settings.players) {
    if (p.characterId !== FOX && p.characterId !== FALCO) continue;
    const who = p.characterId === FOX ? "Fox" : "Falco";
    for (const k of Object.keys(F).map(Number)) {
      const a = F[k]?.players[p.playerIndex]?.post;
      const b = F[k + 1]?.players[p.playerIndex]?.post;
      if (!a || !b || !CHARGES.includes(a.actionStateId) || b.actionStateId === a.actionStateId) continue;
      const last = Math.round(a.actionStateCounter) >= 42 ? "frame 42" : "earlier";
      const next = b.actionStateId === 355 || b.actionStateId === 356 ? "the travel" : b.actionStateId >= 0x4b && b.actionStateId <= 0x5b ? "a damage state" : `state ${b.actionStateId}`;
      bump(`${who} ${a.actionStateId} left on ${last} -> ${next}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: Firefox charges, how they end`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(56)} ${String(n).padStart(6)}`);
