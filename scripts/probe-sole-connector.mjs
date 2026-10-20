// When exactly one fighter froze afresh on a hit's frame without being hurt, and nothing else on the frame could have
// frozen them, does the record name them -- at any distance?
//
// A fighter whose hitbox lands freezes with its victim (Fighter_procCollResolve, src/melee/ft/fighter.c, doldecomp/melee
// 79b13a3, sets their hitlag from the damage they dealt). So a fighter frozen afresh, unhurt, on a frame where the only
// fighter hurt is this victim, with no shield frozen, nobody recoiling from a clank and no item about, has nothing to have
// landed on but the victim. 20250421T204258 f6599: a Marth froze 7 on the frame a Donkey Kong took 13.00 and froze 7, the
// only damage that frame, 38.1 units off -- past the 36.6 his forward tilt's reach table allows -- while a Captain Falcon
// still frozen from hitting a Sheik three frames before, his up aerial's hitbox out and in reach, was credited by move
// timing. The record names the Marth.
//
// A fighter's freeze only counting down does not show they landed nothing: over the scoreable replays the named attacker's
// freeze was a countdown on 361 of 173,528 hits that froze their victim afresh, a hitbox catching a second victim while
// its owner stays frozen (scripts/probe-countdown-landing.mjs). So the question is whether the sole fresh freeze is right
// on its own, which this measures over every hit, not the errors.
//
// Reads the frame cache. Usage: node scripts/probe-sole-connector.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { getMoveReach } from "../src/framedata.mjs";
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

// As src/resolveAttacker.mjs has them (noFreshHitlag, ownFreezePossible and their ranges).
const inRange = (s, [a, b]) => s >= a && s <= b;
const DAMAGE_RANGE = [0x4b, 0x5b];
const GUARD_RANGE = [0xb2, 0xb6];
const GRABBING_RANGE = [0xd4, 0xde];
const PUMMEL_STATE = 0xd9;
const THROW_STATES = [0xdb, 0xdc, 0xdd, 0xde];
const REBOUND_STATES = [0xed, 0xee];
const ownFreezePossible = (s) => !(inRange(s, DAMAGE_RANGE) || inRange(s, GUARD_RANGE) || REBOUND_STATES.includes(s)) && !(inRange(s, GRABBING_RANGE) && s !== PUMMEL_STATE && !THROW_STATES.includes(s));
const countdown = (now, was) => (was?.hitlagRemaining ?? 0) > 0 && now?.hitlagRemaining === was.hitlagRemaining - 1;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !countdown(now, was);
const hurt = (now, was) => !!now && !!was && hitDamage(now, was) > 0.001;
// The victim's freeze from one hit of this damage: floor(d/3 + 3), d whole, a staled hit a hair under the whole number
// the percent shows; times 1.5 electric; cut to 2/3 crouching (CLAUDE.md, "Two hits on one frame show in the freeze").
const oneHitFreezes = (d) => {
  const out = new Set();
  for (const whole of [Math.floor(d + 1e-4), Math.floor(d - 1e-3)]) {
    const base = Math.floor(whole / 3 + 3);
    for (const f of [base, Math.floor(base * 1.5)]) {
      out.add(f);
      out.add(Math.floor(f * (2 / 3)));
    }
  }
  return out;
};

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was || now.hitlagRemaining == null) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001) || !fresh(now, was)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const connectors = [];
      let otherHurt = false;
      let shield = false;
      let rebound = false;
      for (const i of idxs) {
        if (i === v) continue;
        let connected = false;
        for (const group of ["players", "followers"]) {
          const a = F[k][group]?.[i]?.post;
          const b = F[k - 1][group]?.[i]?.post;
          if (!a || !b) continue;
          if (hurt(a, b)) otherHurt = true;
          if (inRange(a.actionStateId, GUARD_RANGE) && fresh(a, b)) shield = true;
          if (REBOUND_STATES.includes(a.actionStateId)) rebound = true;
          if (!hurt(a, b) && fresh(a, b) && ownFreezePossible(a.actionStateId)) connected = true;
        }
        if (connected) connectors.push(i);
      }
      if (connectors.length !== 1 || otherHurt || shield || rebound) continue;
      const x = connectors[0];
      const xNow = F[k].players[x].post;
      const xWas = F[k - 1].players[x].post;
      const items = [...(F[k].items ?? []), ...(F[k - 1].items ?? [])].filter((it) => it.owner !== x);
      const itemNear = items.some((it) => Math.hypot(it.positionX - now.positionX, it.positionY - now.positionY) <= 45);
      const lag = Math.max(xNow.hitlagRemaining ?? 0, F[k].followers?.[x]?.post?.hitlagRemaining ?? 0);
      const match = now.hitlagRemaining === lag || now.hitlagRemaining === Math.floor(lag * 1.5) || now.hitlagRemaining < lag;
      const single = oneHitFreezes(dealt).has(now.hitlagRemaining);
      const dist = Math.hypot(xNow.positionX - now.positionX, xNow.positionY - now.positionY);
      const reach = Math.max(30, getMoveReach(nameOf.get(x), xNow.actionStateId) ?? 0, getMoveReach(nameOf.get(x), xWas.actionStateId) ?? 0);
      const right = truth === x ? "right" : "WRONG";
      const key = `${itemNear ? "item near" : "no item  "} | ${match ? "freeze fits" : "freeze off "} | ${single ? "one hit " : "not one "} | ${dist <= reach ? "in reach " : "PAST reach"}`;
      bump(`${key} | ${right}`);
      if (LIST && (right === "WRONG" || dist > reach) && !itemNear && match && single) {
        lines.push(`${right.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)} hl${now.hitlagRemaining}: sole P${x} (${nameOf.get(x)}) st${xNow.actionStateId} hl${lag} ${dist.toFixed(1)}u reach ${reach}; record P${truth} (${nameOf.get(truth)}) st${F[k].players[truth]?.post?.actionStateId} hl${F[k].players[truth]?.post?.hitlagRemaining}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits freezing their victim afresh where exactly one other fighter froze afresh unhurt, nobody else hurt, no shield frozen, no clank`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(7)}`);
for (const line of lines.slice(0, 120)) console.log("  " + line);
