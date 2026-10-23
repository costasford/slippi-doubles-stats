// Mewtwo's Shadow Ball: what a launched ball deals, against the charge the replay records on it.
//
// it_802C53F0 (itmewtwoshadowball.c at 79b13a3) launches the ball with its charge clamped to [0, max] and sets, from
// the article's special attributes, a speed lerp(x8, xC), a whole number lerp(x10, x14) truncated, and a size
// lerp(x18, x1C), each at charge / max. Which of those is the damage the code does not say where it is read. The replay
// records the charge: the Item Update event's fourth misc byte is the low byte of the item's +0xDEC, "charge power for
// Samus/MewTwo (0-7)" (slippi-ssbm-asm Recording/SendItemInfo.s at 88ca2a2) -- the ball's xDD4 x18, the charge it was
// launched with. 20230311T234646 f237 and 20230311T235156 f1681: a 3.00 the record gives a Mewtwo 40 units off, exact
// damage giving it to a Sheik's needle, 3 too.
//
// This takes every hit with real damage where exactly one Mewtwo's ball vanished within 25 units of the victim on the
// frame, and counts the damage by the ball's charge and whether the record names its owner.
//
// Reads the frame cache. Usage: node scripts/probe-shadow-ball.mjs [--from N --limit N] [folder]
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
const SHADOW_BALL = 112;
const tally = new Map();
// Only the replays with a Mewtwo in them, from the index (scripts/lib/replay-index.mjs), in walk order.
for (const { file } of replaysWith(replayIndex(ROOT).slice(FROM, LIMIT), "Mewtwo")) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  if (![...nameOf.values()].includes("Mewtwo")) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const prev = F[k - 1];
    if (!prev?.items?.length) continue;
    const present = new Set((F[k].items ?? []).map((it) => it.spawnId));
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = prev.players[v]?.post;
      if (!now || !was || !(hitDamage(now, was) > 0.5)) continue;
      const balls = prev.items.filter((it) => it.typeId === SHADOW_BALL && !present.has(it.spawnId) && it.owner !== v && nameOf.get(it.owner) === "Mewtwo" && Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) <= 25);
      if (balls.length !== 1) continue;
      const ball = balls[0];
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const who = truth === ball.owner ? "the owner" : truth == null ? "nobody" : "another";
      const key = `charge ${ball.chargePower ?? "-"} launched ${ball.chargeShotLaunched ?? "-"} state ${ball.state} | ${hitDamage(now, was).toFixed(2)} | record names ${who}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: hits where one Mewtwo's Shadow Ball vanished within 25 units`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(80)} ${n}`);
