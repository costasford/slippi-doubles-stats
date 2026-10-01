// A frame-by-frame look at the labelled hits one harness arm leaves open and another does
// not -- written for MOVE_DAMAGE_CEILING's 1.01 and 1.15 arms (OUTSTANDING.md 2e).
//
// For each hit: the victim's percent around the damage frame; every other player's state,
// animation counter, freeze, the damage they took and their distance; the items near the
// victim; and the named attacker's run of animation frames in their move's state. That last
// is how a smash's charge shows: charging sets the animation rate to 0 (ft_0DF0.c), so the
// counter holds still -- for one frame more than the frames charged.
//
// Reads the frame cache only. Prints characters and ports, never names or codes, and names
// a replay by Slippi's timestamp -- or by a hash where the file was renamed, since some
// were renamed to the players' tags and this used to print the file name whole
// (scripts/lib/replay-label.mjs). Works on error lists as well as open lists: any two
// lists of hits with file, frame, victim and truth.
//
// Usage: node scripts/probe-ceiling-hits.mjs <open list A> <open list B> [folder]
//   e.g. .cache/ceil-1.01/instance-open-labelled.json .cache/head-e3bbc13/instance-open-labelled.json
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js/node";
import { getMoveDamageRange } from "../src/framedata.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const [listA, listB, root = "D:/Slippi/doubles"] = process.argv.slice(2);
if (!listA || !listB) {
  console.error("usage: node scripts/probe-ceiling-hits.mjs <open list A> <open list B> [folder]");
  process.exit(2);
}
const dir = fc.cacheDir(path.join(here, ".."));
const load = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const key = (e) => `${e.file}|${e.frame}|${e.victim}`;
const B = new Set(load(listB).map(key));
const hits = load(listA).filter((e) => !B.has(key(e)));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const fullPath = new Map(walk(root).map((f) => [path.basename(f), f]));
const DAMAGE_STATES = [75, 91];
const fmt = (x, d = 2) => (x == null ? "-" : Number(x).toFixed(d).replace(/\.?0+$/, ""));

console.log(`${hits.length} labelled hits open in ${path.basename(path.dirname(listA))} and not in ${path.basename(path.dirname(listB))}`);
for (const hit of hits) {
  const game = fc.read(dir, fullPath.get(hit.file));
  if (!game) {
    console.log(`\n${replayLabel(hit.file)}: not in the frame cache`);
    continue;
  }
  const name = new Map(game.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
  const team = new Map(game.settings.players.map((p) => [p.playerIndex, p.teamId]));
  const P = (t, j) => game.frames[t]?.players?.[j]?.post;
  const k = hit.frame;
  const v = hit.victim;
  const a = hit.truth;
  const vic = P(k, v);
  console.log(`\n== ${replayLabel(hit.file)} f${k}: p${a} ${name.get(a)} -> p${v} ${name.get(v)}${team.get(a) === team.get(v) ? " (teammate)" : ""}, damage ${hit.dmg}`);
  const pct = [];
  for (let t = k - 3; t <= k + 2; t++) pct.push(`${t === k ? "[" : ""}${fmt(P(t, v)?.percent)}${t === k ? "]" : ""}`);
  console.log(`   victim  percent ${pct.join(" ")}  state ${P(k - 1, v)?.actionStateId}->${vic?.actionStateId}  hitlag ${fmt(P(k - 1, v)?.hitlagRemaining, 0)}->${fmt(vic?.hitlagRemaining, 0)}  lastHitBy p${vic?.lastHitBy}`);
  for (const j of game.settings.players.map((p) => p.playerIndex)) {
    if (j === v) continue;
    const now = P(k, j);
    const before = P(k - 1, j);
    if (!now) continue;
    const dist = Math.hypot(now.positionX - vic.positionX, now.positionY - vic.positionY);
    const took = before ? now.percent - before.percent : 0;
    console.log(`   ${j === a ? "named  " : "other  "} p${j} ${name.get(j).padEnd(14)} dist ${fmt(dist, 1).padEnd(5)} state ${before?.actionStateId}->${now.actionStateId} counter ${fmt(before?.actionStateCounter, 1)}->${fmt(now.actionStateCounter, 1)}  hitlag ${fmt(before?.hitlagRemaining, 0)}->${fmt(now.hitlagRemaining, 0)}  took ${fmt(took)}`);
  }
  const near = [];
  for (const t of [k - 1, k]) {
    for (const it of game.frames[t]?.items ?? []) {
      const d = Math.hypot((it.positionX ?? 0) - vic.positionX, (it.positionY ?? 0) - vic.positionY);
      if (d <= 40) near.push(`${t === k ? "k" : "k-1"}: type ${it.typeId} owner p${it.owner} spawn ${it.spawnId} dist ${fmt(d, 1)}`);
    }
  }
  console.log(`   items within 40: ${near.length ? [...new Set(near)].join(" | ") : "none"}`);
  // An attacker hit on this same frame is recorded in a damage state; their move is the
  // state before, so read the run of states ending on the frame before.
  const hitThisFrame = hit.truthSt >= DAMAGE_STATES[0] && hit.truthSt <= DAMAGE_STATES[1];
  const st = hitThisFrame && hit.truthStBefore != null ? hit.truthStBefore : hit.truthSt;
  const seq = [];
  for (let t = k - 70; t <= (hitThisFrame ? k - 1 : k); t++) {
    const p = P(t, a);
    if (p) seq.push([p.actionStateId, p.actionStateCounter, p.hitlagRemaining]);
  }
  const inState = [];
  for (let i = seq.length - 1; i >= 0 && seq[i][0] === st; i--) inState.unshift(seq[i]);
  const r = getMoveDamageRange(name.get(a), st);
  const runs = [];
  for (const [, c, h] of inState) {
    const label = `${fmt(c, 1)}${h > 0 ? "h" : ""}`;
    const last = runs[runs.length - 1];
    if (last && last.label === label) last.n++;
    else runs.push({ label, n: 1 });
  }
  console.log(`   named attacker's move, state ${st} (${r ? `${r.min}-${r.max}` : "no range"}): ${inState.length} frames; counter ${runs.map(({ label, n }) => (n > 1 ? `${label}x${n}` : label)).join(" ")}`);
}
