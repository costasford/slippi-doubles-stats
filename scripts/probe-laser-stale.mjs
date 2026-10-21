// Does the rebuilt stale table hold a Fox's or Falco's Blaster where the game does?
//
// scripts/probe-stale-misses.mjs measures the table on hits whose attacker froze with their victim, which leaves out
// every projectile: a shot does not freeze its shooter. A Falco's laser deals its 3 times its owner's factor for the
// Blaster (move 18), so the damage says what the game's factor was. 20260805T204047 showed the table short of the
// game's Blaster pushes all through one game -- 0.89 against 0.82 at f10334, 0.85 against 0.80 at f10678, 0.79 against
// 0.75 at f10699 -- with every hit the record credits to that Falco pushed.
//
// This takes every hit on the scoreable replays that a laser of the record's attacker made -- one of their lasers
// (item 54 or 55) spent beside the victim on the frame, from a Blaster shot (the spawn's move 18), the victim taking no
// more than one shot's worth -- and compares the damage with 3 (Falco's) or the laser's base at the table's factor, as
// the shot was fired and now. It counts the table right, too fresh (the game staler) or too stale.
//
// Reads the frame cache. Usage: node scripts/probe-laser-stale.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import { createStaleMoves } from "../src/staleMoves.mjs";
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
const BLASTER = 18;
const LASERS = { 54: "Fox", 55: "Falco" };

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const table = createStaleMoves(resolveAttacker);
  for (const k of Object.keys(F).map(Number).sort((a, b) => a - b)) {
    if (!F[k - 1]) continue;
    const after = new Map((F[k].items ?? []).map((it) => [it.spawnId, it]));
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001) || dealt > 3.01) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const lasers = (F[k - 1].items ?? []).filter((it) => it.owner === truth && LASERS[it.typeId] && (!after.has(it.spawnId) || after.get(it.spawnId).state !== it.state) && Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) <= 60);
      if (lasers.length !== 1) continue;
      const spawn = table.spawnOf(F, k, idxs, chars, lasers[0].spawnId);
      if (!spawn || spawn.owner !== truth || spawn.moveId !== BLASTER) continue;
      const name = LASERS[lasers[0].typeId];
      // Falco's laser is 3 throughout; Fox's 3 until its sixteenth frame, 2 after (src/resolveAttacker.mjs).
      if (name === "Fox" && k - spawn.frame >= 16) continue;
      const game = dealt / 3;
      const atShot = table.factorAt(F, spawn.frame, k, idxs, chars, truth, BLASTER);
      const nowF = table.factor(F, k, idxs, chars, truth, BLASTER);
      const fits = [atShot, nowF].some((f) => f != null && Math.abs(Math.fround(3 * f) - dealt) <= 0.011);
      const which = fits ? "the table gives it" : atShot != null && game < atShot ? "the game staler (the table too fresh)" : "the game fresher (the table too stale)";
      bump(`${name} | ${which}`);
      if (LIST && !fits) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)}: ${name} P${truth}, game ${game.toFixed(3)}, table ${atShot?.toFixed(3)} at the shot, ${nowF?.toFixed(3)} now`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: laser hits of the record's attacker, the damage against 3 at the table's Blaster factor`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(60)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 50)) console.log("  " + line);
