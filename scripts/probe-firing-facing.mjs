// Exact damage's firing branch, by whether the victim is in front of the shooter and how far.
//
// resolveViaExactDamage credits a shot fired and landed on one frame -- which the item list never
// shows -- to a shooter in a firing move (FIRING_MOVES, src/staleMoves.mjs) within FIRING_RADIUS,
// facing the victim, whose shot's damage at their stale factor is the damage taken. Three open
// flinchless hits were a Fox's point-blank Blaster shot, 2.73 exactly (3 x 0.91), the Fox 3 to 6
// units from the victim and facing away: the two bodies overlap, and which is in front of the other,
// measured between their positions, does not say where the shot was.
//
// This asks, of every damaged victim and every shooter in a firing move within FIRING_RADIUS whose
// shot fits the damage exactly (or half of it, held), with the facing check left out: is the victim
// in front of the shooter or behind, how far apart are they, and is the shooter the record's attacker.
//
// Measured over every scoreable replay (10 Oct 2026): behind the shooter and under 8 units apart, 94 /
// 0 -- a Falco's back-throw lasers 20, Samus's bomb 39, Sheik's needles 15, a Fox's Blaster shot 7,
// and the rest -- as in front of them, 1,248 / 2. Behind and beyond 15, 4,137 / 37: throw lasers fired
// up or behind the thrower, and bombs dropped under Samus, for which "in front" is no test at any
// range -- not built on, the throw-laser rule answering those. For a Fox's or Falco's Blaster shot
// alone (the first form of this), 8 / 0 behind under 8, none at 8 to 15, and 0 / 19 beyond.
//
// Reads the frame cache.
//
// Usage: node scripts/probe-firing-facing.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import { createStaleMoves, moveIdOf, FIRING_MOVES, FIRING_RADIUS } from "../src/staleMoves.mjs";
import * as fc from "./lib/frame-cache.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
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
const staleMoves = createStaleMoves(resolveAttacker);
// resolveAttacker's FIRING_DAMAGES, which it does not export.
const DAMAGES = {
  Fox: { 18: [3], 53: [2], 54: [2], 55: [2], 56: [2] },
  Falco: { 18: [3], 53: [2], 54: [2], 55: [2], 56: [2] },
  Sheik: { 18: [3] },
  Mario: { 18: [6] },
  Luigi: { 18: [6] },
  "Dr. Mario": { 18: [8] },
  Pikachu: { 18: [7, 10] },
  Samus: { 19: [5, 12], 21: [4] },
};
const TOLERANCE = 0.011; // EXACT_DAMAGE_TOLERANCE

const tally = new Map();
const bump = (key, right) => {
  const t = tally.get(key) ?? { right: 0, other: 0 };
  t[right ? "right" : "other"]++;
  tally.set(key, t);
};
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (j) => characters.getCharacterInfo(chars.get(j))?.name;
  const shooters = idxs.filter((j) => DAMAGES[name(j)]);
  if (!shooters.length) continue;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was) continue;
      const damage = hitDamage(now, was);
      if (!(damage > 0.5)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const j of shooters) {
        if (j === v) continue;
        const s = F[k].players[j]?.post;
        if (!s) continue;
        const apart = Math.hypot(s.positionX - now.positionX, s.positionY - now.positionY);
        if (apart > FIRING_RADIUS) continue;
        let fits = null;
        for (const p of [s, F[k - 1].players[j]?.post]) {
          const moveId = p ? moveIdOf(name(j), p.actionStateId) : null;
          const damages = DAMAGES[name(j)]?.[moveId];
          if (!damages || !FIRING_MOVES[name(j)]?.includes(moveId)) continue;
          const factor = staleMoves.factor(F, k, idxs, chars, j, moveId);
          if (factor != null && damages.some((d) => Math.abs(Math.fround(d * factor) - damage) <= TOLERANCE || Math.abs(Math.fround(d * factor) * 0.5 - damage) <= TOLERANCE)) fits = `${name(j)} ${moveId}`;
        }
        if (!fits) continue;
        const front = (now.positionX - s.positionX) * (s.facingDirection ?? 0) >= 0;
        const band = apart < 8 ? "under 8" : apart < 15 ? "8-15" : "15+";
        if (!front && apart < 8) bump(`behind, under 8 | ${fits}`, j === truth);
        bump(`${front ? "in front" : "behind  "} | ${band}`, j === truth);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; a firing move's shot fitting the damage exactly, the facing check left out -- the shooter the record's attacker / somebody else`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(40)} ${String(t.right).padStart(5)} / ${String(t.other).padStart(4)}   ${((100 * t.right) / (t.right + t.other)).toFixed(2)}%`);
