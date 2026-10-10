// Sheik's needles bouncing off a victim: from the feet or from the body, and how many at once.
//
// resolveViaNeedleHit credits a needle that switches from flying (state 0) to bounced (4) within
// NEEDLE_HIT_RADIUS (15 units) of the victim's position -- their feet -- on a frame whose damage is
// no more than one needle deals (PROJECTILE_MAX_DAMAGE, 3.05). Two things it does not allow for: a
// needle that hits a fighter's head bounces about 15 to 20 units above their feet, and two needles
// can land together. This asks, of every hit frame where one owner's needles bounced, how many
// bounced, where -- within 15 of the feet, or beyond that but within 15 of the body (a segment from
// the feet 14 up) -- and the damage against what one needle and that many deal (3 each, x1.15); and,
// for the body's, what the chain answers today, masked as the harness masks it.
//
// Measured over every scoreable replay (10 Oct 2026): one needle within 15 of the feet and one
// needle's damage, 1,070 / 3; one needle only within 15 of the body, 115 / 1 -- as precise. But the
// chain answers 114 of those 116 right already: the body's reach would fix one error (20260722T120451
// f5570, a needle 20 units above its victim's feet, a nearer flying needle of another Sheik credited)
// and make another, the needle rule running before move timing (20260708T171814 f8464, another
// fighter's needle bouncing at the victim's body as move timing's hit lands -- a needle knocked off by
// that hitbox, likely, not checked). A trade, so not built. Two needles or more at once, the damage
// within what they deal: 4 / 0 over the whole collection, one of them open (20260810T203034 f79).
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-needle-reach.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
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
const FLYING = 0;
const BOUNCED = 4;
const RADIUS = 15;
const ONE_NEEDLE = 3;
const CEILING = 1.15;
// How far a point is from a fighter's body: a segment from their feet 14 up.
const toBody = (x, y, p) => Math.hypot(x - p.positionX, y - Math.min(p.positionY + 14, Math.max(p.positionY, y)));

const tally = new Map();
const bump = (key, right) => {
  const t = tally.get(key) ?? { right: 0, other: 0 };
  t[right ? "right" : "other"]++;
  tally.set(key, t);
};
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    const bouncedNow = [...new Map((F[k]?.items ?? []).map((it) => [it.spawnId, it])).values()].filter((it) => it.typeId === NEEDLE && it.state === BOUNCED);
    if (!bouncedNow.length) continue;
    const flyingBefore = new Set((F[k - 1]?.items ?? []).filter((it) => it.typeId === NEEDLE && it.state === FLYING).map((it) => it.spawnId));
    const bounced = bouncedNow.filter((it) => flyingBefore.has(it.spawnId));
    if (!bounced.length) continue;
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was) continue;
      const dmg = hitDamage(now, was);
      if (!(dmg > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const byOwner = new Map();
      for (const it of bounced) {
        if (it.owner === v || !idxs.includes(it.owner)) continue;
        const nearFeet = Math.hypot(it.positionX - now.positionX, it.positionY - now.positionY) <= RADIUS;
        const nearBody = toBody(it.positionX, it.positionY, now) <= RADIUS;
        if (!nearFeet && !nearBody) continue;
        const o = byOwner.get(it.owner) ?? { n: 0, body: false };
        o.n++;
        if (!nearFeet) o.body = true;
        byOwner.set(it.owner, o);
      }
      if (byOwner.size !== 1) continue;
      const [[owner, o]] = byOwner;
      const withinOne = dmg <= ONE_NEEDLE * CEILING + 0.01;
      const withinAll = dmg <= o.n * ONE_NEEDLE * CEILING + 0.01;
      bump(`${o.n > 1 ? "2+ bounced" : "1 bounced "} | ${o.body ? "one only near the body" : "all near the feet    "} | ${withinOne ? "within one needle" : withinAll ? `within ${o.n} needles` : "more than they deal"}`, owner === truth);
      if (o.body && withinOne) {
        const saved = [now.lastHitBy, now.instanceHitBy];
        now.lastHitBy = 6;
        now.instanceHitBy = 0;
        let today;
        try {
          today = resolveAttacker(F[k], v, idxs, chars, F, k);
        } finally {
          [now.lastHitBy, now.instanceHitBy] = saved;
        }
        const outcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
        if (outcome !== "right" || owner !== truth) lines.push(`${owner === truth ? "owner the record's" : "owner NOT the record's"} | chain ${outcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} +${dmg.toFixed(2)}: needle of P${owner}; record P${truth}; chain ${today ? `P${today.index} ${today.method}` : "open"}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; one owner's needles bouncing on a victim's hit frame -- the owner the record's attacker / somebody else`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(66)} ${String(t.right).padStart(5)} / ${String(t.other).padStart(4)}   ${((100 * t.right) / (t.right + t.other)).toFixed(2)}%`);
for (const line of lines) console.log("  " + line);
