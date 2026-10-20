// Does a fighter's percent rise by their own move's self-damage on the frame attachSelfDamage marks?
//
// src/data/self-damage.json, read off the disc (scripts/read-self-damage.mjs), gives each fighter's subaction
// scripts' self-damage (command 51, Fighter_TakeDamage_8006CC7C) and the frame it runs on; attachSelfDamage marks
// the post on which the fighter's animation counter reaches that frame in the state playing the subaction. This
// takes every marked post on the given replays and asks whether the percent rose by at least the amount there, and
// by exactly it; and lists the ones it did not.
//
// Measured over every replay (20 Oct 2026, SDS_EXPERIMENTS=self-damage): 4 marked posts, the percent rising by exactly
// the self-damage on all 4 -- a Mr. Game & Watch's Judge 1 on the ground (state 355) and in the air (364), 12 each
// (20260804T190336 f3036, 20250416T210916 f807), and a Roy's neutral special's end (344), 10, twice. Run first without
// a state entered mid-animation carrying its counter on, it marked a fifth -- the same Judge 1 swapping from its air
// state to its ground one at counter 24 (20250416T210916 f815), the percent unmoved -- which attachSelfDamage now
// reads as the animation continuing.
//
// Reads the frame cache. Usage: node scripts/probe-self-damage.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 5362);
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const NAMES = { 3: "Mr. Game & Watch", 4: "Kirby", 23: "Roy", 24: "Pichu" };

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players) continue;
  const players = g.settings.players.filter((p) => NAMES[p.characterId]);
  if (!players.length) continue;
  const F = g.frames;
  for (const k of Object.keys(F).map(Number)) {
    for (const p of players) {
      const now = F[k]?.players[p.playerIndex]?.post;
      const was = F[k - 1]?.players[p.playerIndex]?.post;
      if (!now?.selfDamage || !was) continue;
      const rise = now.percent - was.percent;
      const key = Math.abs(rise - now.selfDamage) < 0.006 ? "the percent rose by exactly the self-damage" : rise > now.selfDamage - 0.006 ? "rose by more (a hit as well)" : "rose by less";
      bump(`${NAMES[p.characterId]} | state ${now.actionStateId} | ${now.selfDamage} | ${key}`);
      if (LIST && key === "rose by less") lines.push(`${replayLabel(path.basename(file))} f${k} P${p.playerIndex} ${NAMES[p.characterId]} st ${now.actionStateId} fr ${now.actionStateCounter} hl ${was.hitlagRemaining}->${now.hitlagRemaining}: +${rise.toFixed(3)} against ${now.selfDamage}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: every post attachSelfDamage marks`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(90)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 40)) console.log("  " + line);
