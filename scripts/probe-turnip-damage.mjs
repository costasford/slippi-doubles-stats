// Does a turnip deal what the game's code says it deals?
//
// A turnip's hitbox carries its face's damage (it_802BD4AC gives the turnip attr->x8[face].x4_damage,
// itPeachTurnip_Logic56_Thrown sets it on the hitbox through it_80272460; it/kinds/itpeachturnip.c at
// 79b13a3), and a thrown item's hit adds its speed (it_8026B1D4, it/it_26B1.c): the hitbox's damage +
// |velocity| x ItemCommonData x80_float[5] + x80_float[6], at least 1. Read off the disc
// (scripts/read-fighter-attributes.mjs --turnip-json): the faces' damage 2, 2, 2, 2, 2, 6, 12 and 30,
// and the two constants 3 and -0.4. A thrown turnip's move id is 1, so nothing stales it. The face a
// turnip was pulled with is the replay's own (Item Update byte 0x27, turnipFace; readItemMisc in
// src/replayFlags.mjs).
//
// This takes every labelled hit on the scoreable replays where the victim froze fresh, not held or
// thrown, with a turnip of the record's attacker within 25 units on the hit frame or the one before,
// changing state across it; and asks whether the damage taken is the face's damage plus 3 x the
// turnip's speed less 0.4, at float precision, by the velocity recorded on the frame before the hit,
// and by that velocity a gravity step on (the item's physics runs before its collision).
//
// Reads the frame cache, and the misc bytes from each replay. Usage:
//   node scripts/probe-turnip-damage.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attachItemMisc, readItemMisc } from "../src/replayFlags.mjs";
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
const FACE_DAMAGE = [2, 2, 2, 2, 2, 6, 12, 30];
const SPEED_MUL = Math.fround(3);
const ADD = Math.fround(-0.4);
const TOLERANCE = 0.006;
// The turnip's fall speed and the most it falls at, off the disc (ItemAttr +0x10, +0x14; read-fighter-attributes.mjs).
const FALL = Math.fround(0.051);
const FALL_MAX = Math.fround(1.8);
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const f32 = Math.fround;
const predict = (face, vx, vy) => {
  const speed = f32(Math.sqrt(f32(f32(vx * vx) + f32(vy * vy))));
  return Math.max(1, f32(f32(FACE_DAMAGE[face] + f32(speed * SPEED_MUL)) + ADD));
};

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  let hasTurnip = false;
  for (const k of Object.keys(F)) if ((F[k].items ?? []).some((it) => it.typeId === 99)) { hasTurnip = true; break; }
  if (!hasTurnip) continue;
  attachItemMisc(F, readItemMisc(file));
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const prevTurnips = (F[k - 1]?.items ?? []).filter((it) => it.typeId === 99);
    if (!prevTurnips.length) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !fresh(now, was)) continue;
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const b of prevTurnips) {
        const a = (F[k].items ?? []).find((it) => it.spawnId === b.spawnId);
        if (b.owner !== truth || !a || a.state === b.state) continue;
        const d = Math.min(Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY), Math.hypot(a.positionX - now.positionX, a.positionY - now.positionY));
        if (d > 25) continue;
        const change = `${b.state}->${a.state}`;
        if (b.turnipFace == null) {
          bump(`${change} | no face recorded`);
          continue;
        }
        // A turnip held (0, or 4 picked up again) and thrown point-blank hits on the frame it is thrown,
        // its velocity never recorded: the speed its damage implies is reported instead.
        if (b.state === 0 || b.state === 4) {
          const implied = (dealt - ADD - FACE_DAMAGE[b.turnipFace]) / SPEED_MUL;
          bump(`${change} | held and thrown point-blank: implied speed ${implied.toFixed(3)}`);
          continue;
        }
        const recorded = predict(b.turnipFace, b.velocityX, b.velocityY);
        // Its physics runs before its collision: one fall step on, to the most it falls at.
        const stepped = predict(b.turnipFace, b.velocityX, Math.max(f32(b.velocityY - FALL), -FALL_MAX));
        const which = Math.abs(stepped - dealt) <= TOLERANCE ? "a fall step on (0.051)" : Math.abs(recorded - dealt) <= TOLERANCE ? "the velocity recorded the frame before" : "neither";
        bump(`${change} | ${which}`);
        if (LIST && which === "neither") lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(4)}: turnip of P${b.owner} face ${b.turnipFace} ${change} at ${d.toFixed(1)}, v(${b.velocityX.toFixed(3)}, ${b.velocityY.toFixed(3)}) -> ${recorded.toFixed(4)} or ${stepped.toFixed(4)}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: a labelled hit with its attacker's turnip changing state beside the victim, against face damage + 3 x speed - 0.4`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(70)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 60)) console.log("  " + line);
