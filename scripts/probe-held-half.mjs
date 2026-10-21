// A held fighter who took exactly half what another fighter took on the same frame: one hitbox on both?
//
// A hit on a held fighter is halved unless it is the holder's (ftColl_800765F0, p_ftCommonData->x128). So where a held
// fighter took exactly half what a free one took on the same frame, one hitbox may have caught both -- and its owner
// froze for the free one's hit, the larger. 20250418T223237 f2704: a Sheik's up tilt, its late hitbox (4, frames 19-24
// on the disc) at 0.91, took a Falco for 3.64 and a Donkey Kong a Marth held for 1.82, the Sheik freezing 4 as the
// Falco did, 32 units from the Donkey Kong -- past the 30 move timing allows a move with no reach entry -- and the
// pairing gave the Donkey Kong's to the Marth; the record names the Sheik.
//
// This takes every hit on the scoreable replays on a fighter held the frame before, that froze them afresh, where
// another fighter not held took exactly twice the damage on the frame, and asks which fighters other than the holder
// froze afresh unhurt as long as that other fighter did (or as long as it allows: electric half again, a crouch less)
// -- and whether the record names the one such fighter.
//
// Reads the frame cache. Usage: node scripts/probe-held-half.mjs [--from N --limit N] [--list] [folder]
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

// As src/resolveAttacker.mjs has them.
const inRange = (s, [a, b]) => s >= a && s <= b;
const HELD_RANGE = [0xdf, 0xe8];
const DAMAGE_RANGE = [0x4b, 0x5b];
const GUARD_RANGE = [0xb2, 0xb6];
const GRABBING_RANGE = [0xd4, 0xde];
const REBOUND_STATES = [0xed, 0xee];
const countdown = (now, was) => (was?.hitlagRemaining ?? 0) > 0 && now?.hitlagRemaining === was.hitlagRemaining - 1;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !countdown(now, was);
const hurt = (now, was) => !!now && !!was && hitDamage(now, was) > 0.001;

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was || now.hitlagRemaining == null || !inRange(was.actionStateId, HELD_RANGE)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001) || !fresh(now, was)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      // Another fighter, not held, who took exactly twice this on the frame.
      const doubles = idxs.filter((w) => {
        if (w === v) return false;
        const a = F[k].players[w]?.post;
        const b = F[k - 1].players[w]?.post;
        return a && b && !inRange(b.actionStateId, HELD_RANGE) && Math.abs(hitDamage(a, b) - 2 * dealt) <= 0.011;
      });
      if (!doubles.length) continue;
      const w = doubles[0];
      const wNow = F[k].players[w].post;
      // Fighters frozen afresh and unhurt, not holding anybody, whose freeze the other fighter's allows.
      const fits = idxs.filter((x) => {
        if (x === v || x === w) return false;
        const a = F[k].players[x]?.post;
        const b = F[k - 1].players[x]?.post;
        if (!a || !b || hurt(a, b) || !fresh(a, b)) return false;
        const s = a.actionStateId;
        if (inRange(s, DAMAGE_RANGE) || inRange(s, GUARD_RANGE) || REBOUND_STATES.includes(s) || inRange(s, GRABBING_RANGE) || inRange(b.actionStateId, GRABBING_RANGE)) return false;
        const lag = a.hitlagRemaining;
        return wNow.hitlagRemaining === lag || wNow.hitlagRemaining === Math.floor(lag * 1.5) || wNow.hitlagRemaining < lag;
      });
      if (fits.length !== 1) {
        bump(`${fits.length} fighters frozen for the other's hit`);
        continue;
      }
      const right = fits[0] === truth ? "the record names them" : "the record names somebody else";
      bump(`one fighter frozen for the other's hit | ${right}`);
      if (LIST) lines.push(`${right === "the record names them" ? "right" : "WRONG"} ${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)} (P${w} +${hitDamage(wNow, F[k - 1].players[w].post).toFixed(2)}): P${fits[0]} st${F[k].players[fits[0]].post.actionStateId}; record P${truth}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits on a held fighter, frozen afresh, where another fighter took exactly twice the damage on the frame`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 80)) console.log("  " + line);
