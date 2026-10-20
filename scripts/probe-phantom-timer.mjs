// Does a phantom's half land when its own freeze runs out, even where a later freeze has extended the victim's?
//
// A fighter's tip ("phantom") hit freezes its victim without damage and logs half the damage, applied later
// (ftColl_80076ED8; resolveViaPhantomHit reads it landing as the freeze runs out, hitlag 1 -> 0). 20250420T222204
// f3516: a Falco lying down froze 3 on f3513 without damage (a Ganondorf's up aerial, frame 15), froze again, 4,
// on f3514 (frame 16), and took 2.49 on f3516 -- half of the late hitbox's 6 at 0.83, 4.98 -- with 2 of the new
// freeze still to run: on f3513 + 3, when the first freeze would have run out.
//
// This takes every hit on the scoreable replays where the damage lands partway through a freeze (the victim frozen
// on the frame before, not freshly frozen now, hitlag still above 0), and looks back for a frame S where the victim
// froze freshly without damage with hitlag H, S + H the landing frame -- the first freeze's own timer. It asks
// whether a later freeze began in between (the timer extended), and whether the record names whoever the game
// credited at S (lastHitBy there).
//
// Reads the frame cache. Usage: node scripts/probe-phantom-timer.mjs [--from N --limit N] [--list] [folder]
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
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !((was?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining);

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
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      // Partway through a freeze: frozen before, not freshly frozen now, not yet run out.
      if (!((was.hitlagRemaining ?? 0) > 0) || fresh(now, was) || !((now.hitlagRemaining ?? 0) > 0)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      let found = null;
      let refrozen = false;
      for (let s = k - 1; s >= k - 12; s--) {
        const at = F[s]?.players[v]?.post;
        const before = F[s - 1]?.players[v]?.post;
        if (!at || !before) break;
        if (!fresh(at, before)) continue;
        if (hitDamage(at, before) > 0.001) break; // a freeze begun by a real hit: not this shape
        if (s + at.hitlagRemaining === k) {
          found = { s, credited: at.lastHitBy };
          break;
        }
        refrozen = true; // a later no-damage freeze, between the landing and an earlier start
      }
      if (!found) {
        bump("no earlier damage-free freeze whose own timer ends here");
        continue;
      }
      const who = truth == null ? "no record" : found.credited === truth ? "the record names who the game credited at the start" : "the record names somebody else";
      bump(`a damage-free freeze's own timer ends here | ${refrozen ? "a later freeze in between" : "no later freeze"} | ${who}`);
      if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)} hl ${was.hitlagRemaining}->${now.hitlagRemaining}: froze f${found.s}, credited P${found.credited}; record P${truth}${refrozen ? "; refrozen in between" : ""}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: damage landing partway through a freeze`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(110)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 60)) console.log("  " + line);
