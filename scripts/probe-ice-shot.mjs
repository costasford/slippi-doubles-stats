// The Ice Climbers' Ice Shot: what a block deals, against its speed.
//
// itClimbersice_Phys_inline (it/kinds/itclimbersice.c at 79b13a3) sets the block's hitbox every frame to
// (u32)|vel.x x x30| + x2C, from the article's special attributes (itClimbersIceAttributes, it/itCharItems.h: x2C an
// s32, x30 a u32) -- 3 and 1 off the disc (PlPp.dat article 0, which ftpopo.c registers as It_Kind_IceClimber_Ice, item
// kind 106). So a block deals 3 and the whole number of its speed. 20230102T163619 f11875: a Peach took 4.00 from an Ice
// Climbers' block 43 units from Popo, the record naming the climbers, and exact damage gave it to a Samus whose bomb was
// beside her.
//
// This takes every hit with real damage where one climbers' block vanished within 25 units of the victim on the frame,
// and counts the damage against 3 and the whole number of the block's speed the frame before, and whom the record names.
//
// Reads the frame cache. Usage: node scripts/probe-ice-shot.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayIndex, replaysWith } from "./lib/replay-index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const plain = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]));
const ROOT = plain[0] ?? "D:/Slippi/doubles";
const dir = fc.cacheDir(path.join(here, ".."));
const ICE = 106;
const tally = new Map();
// Only the replays with an Ice Climbers player in them, from the index (scripts/lib/replay-index.mjs), in walk order.
for (const { file } of replaysWith(replayIndex(ROOT).slice(FROM, LIMIT), "Ice Climbers")) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  if (![...nameOf.values()].includes("Ice Climbers")) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const prev = F[k - 1];
    if (!prev?.items?.length) continue;
    const present = new Set((F[k].items ?? []).map((it) => it.spawnId));
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = prev.players[v]?.post;
      if (!now || !was || !(hitDamage(now, was) > 0.5)) continue;
      const blocks = prev.items.filter((it) => it.typeId === ICE && !present.has(it.spawnId) && it.owner !== v && Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) <= 25);
      if (blocks.length !== 1) continue;
      const block = blocks[0];
      const figure = 3 + Math.trunc(Math.abs(block.velocityX ?? 0));
      const d = hitDamage(now, was);
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const who = truth === block.owner ? "the owner" : truth == null ? "nobody" : "another";
      const fit = Math.abs(d - figure) < 0.011 ? "the figure" : d < figure && d > figure * 0.5 ? "below it (staled?)" : "neither";
      const key = `figure ${figure} (speed ${Math.abs(block.velocityX ?? 0).toFixed(2)}) state ${block.state} | ${d.toFixed(2)} ${fit} | record names ${who}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: hits where one Ice Climbers' block vanished within 25 units`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(90)} ${n}`);
