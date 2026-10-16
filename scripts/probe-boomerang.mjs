// Does a Link's or Young Link's boomerang deal the damage its state carries?
//
// The boomerang (It_Kind_Link_Boomerang 60, It_Kind_CLink_Boomerang 61, it/forward.h at 79b13a3) has four states,
// and its state table gives states 1-3 descriptions 0-2 (it_803F6920, itlinkboomerang.c). Read off the disc
// (scripts/read-item-scripts.mjs, article 1 of PlLk.dat and PlCl.dat): Link's descriptions carry hitboxes of 8, 6
// and 3, Young Link's of 11, 7 and 2. This takes every fresh hit on the scoreable replays with a boomerang of the
// record's attacker within 40 units of the victim the frame before that left its state across the hit or vanished,
// and asks whether the damage is its state's figure at its owner's stale factor when it appeared, or as the table
// stands now.
//
// Reads the frame cache. Usage: node scripts/probe-boomerang.mjs [--list] [folder]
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
const LIST = args.includes("--list");
const ROOT = args.find((a) => !a.startsWith("--")) ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const stale = createStaleMoves(resolveAttacker);
const BY_STATE = { 60: [null, 8, 6, 3], 61: [null, 11, 7, 2] }; // state -> its description's damage
const WHO = { 60: "Link", 61: "Young Link" };
const near = (a, b) => Math.abs(a - b) <= 0.006;

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(1700, 3000)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    const prev = (F[k - 1]?.items ?? []).filter((it) => BY_STATE[it.typeId]);
    if (!prev.length) continue;
    const after = new Map((F[k].items ?? []).map((it) => [it.spawnId, it]));
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !(now.hitlagRemaining > 0) || (was.hitlagRemaining > 0 && now.hitlagRemaining < was.hitlagRemaining)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const b of prev) {
        if (b.owner !== truth) continue;
        const a = after.get(b.spawnId);
        if (a && a.state === b.state) continue;
        if (Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY) > 40) continue;
        const base = BY_STATE[b.typeId][b.state];
        const how = `${b.state}->${a ? a.state : "gone"}`;
        if (base == null) {
          bump(`${WHO[b.typeId]} | ${how} | no figure for state ${b.state}`);
          continue;
        }
        const spawn = stale.spawnOf(F, k, idxs, chars, b.spawnId);
        const factors = [spawn ? stale.factorAt(F, spawn.frame, k, idxs, chars, b.owner, spawn.moveId) : null, spawn ? stale.factor(F, k, idxs, chars, b.owner, spawn.moveId) : null].filter((f) => f != null);
        const fits = factors.some((f) => near(Math.fround(base * f), dealt));
        bump(`${WHO[b.typeId]} | ${how} | ${fits ? "the state's damage at the owner's stale factor" : "not"}`);
        if (LIST && !fits) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)}: ${WHO[b.typeId]} boomerang of P${b.owner} ${how}, ${base} at ${factors.map((f) => f.toFixed(2)).join("/")}`);
      }
    }
  }
}
console.log("replays 1700-3000: a boomerang of the record's attacker leaving its state beside the victim on the hit frame");
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(5)}`);
for (const line of lines) console.log("  " + line);
