// A Peach turnip's own record of a hit: which state changes are one.
//
// resolveViaItemSignature credits an item that changes state on the victim's hit frame within
// ITEM_SIGNATURE_RADIUS (20 units) of the victim, for a list of changes measured per item kind
// (scripts/probe-item-hits.mjs). A turnip's list was 2 -> 1 and 0 -> 1. The decomp gives the rest:
// every turnip that hits goes to state 1 -- itPeachTurnip_Logic56_DmgDealt bounces it off its victim
// and sets it, from whatever state it was in -- and its states are, by the code that enters them, 2
// thrown and 3 dropped (Logic56_Thrown, Logic56_Dropped), 0 held the first time and 4 held again
// after (Logic56_PickedUp; it/kinds/itpeachturnip.c at 79b13a3). A held turnip's 0 -> 1 is a throw
// at point-blank range, its flight between two recorded frames.
//
// This asks, of every victim's hit frame (frozen fresh, damaged), every turnip of another fighter
// that changes to state 1, by its change and where it was: within 20 of the victim's feet, or beyond
// that but within REACH of their body (a segment from their feet 14 up), or neither -- and how often
// its owner is the record's attacker.
//
// Measured over every scoreable replay (10 Oct 2026, 1,300 games): 2 -> 1 within 20, 386 / 2; 0 -> 1,
// 40 / 0; 3 -> 1, a dropped turnip's hit, 17 / 0; 4 -> 1, a turnip held again thrown point-blank,
// 6 / 0. Thrown and beyond 20 of the feet but within 10 of the body, 7 / 1 -- turnips hit high, but
// eight is too few to set a reach on.
//
// Reads the frame cache.
//
// Usage: node scripts/probe-turnip-signatures.mjs [--from N --limit N] [--reach R] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const REACH = opt("--reach", 10);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--reach"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const TURNIP = 99;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
// How far a point is from a fighter's body: a segment from their feet 14 up.
const toBody = (x, y, p) => Math.hypot(x - p.positionX, y - Math.min(p.positionY + 14, Math.max(p.positionY, y)));

const tally = new Map();
const bump = (key, right) => {
  const t = tally.get(key) ?? { right: 0, other: 0 };
  t[right ? "right" : "other"]++;
  tally.set(key, t);
};
let games = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const items = [...new Map((F[k]?.items ?? []).map((it) => [it.spawnId, it])).values()].filter((it) => it.typeId === TURNIP);
    if (!items.length) continue;
    const before = new Map((F[k - 1]?.items ?? []).map((it) => [it.spawnId, it]));
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !fresh(now, was) || !(hitDamage(now, was) > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const it of items) {
        if (it.owner === v || !idxs.includes(it.owner)) continue;
        const prev = before.get(it.spawnId);
        const change = !prev ? `new->${it.state}` : prev.state === it.state ? `${it.state}` : `${prev.state}->${it.state}`;
        if (!/->1$/.test(change)) continue;
        const feet = Math.min(Math.hypot(it.positionX - now.positionX, it.positionY - now.positionY), prev ? Math.hypot(prev.positionX - was.positionX, prev.positionY - was.positionY) : Infinity);
        const body = Math.min(toBody(it.positionX, it.positionY, now), prev ? toBody(prev.positionX, prev.positionY, was) : Infinity);
        const place = feet <= 20 ? "within 20 of the feet" : body <= REACH ? `beyond 20, within ${REACH} of the body` : "neither";
        bump(`${change.padEnd(7)} ${place}`, it.owner === truth);
      }
    }
  }
}
console.log(`${games} games, replays ${FROM}-${LIMIT}; a turnip changing to state 1 on a victim's hit frame -- its owner the record's attacker / somebody else`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(42)} ${String(t.right).padStart(5)} / ${String(t.other).padStart(4)}   ${((100 * t.right) / (t.right + t.other)).toFixed(2)}%`);
