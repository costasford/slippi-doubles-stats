// Does a Samus projectile deal the damage its state carries?
//
// Read off the disc (scripts/read-item-scripts.mjs, PlSs.dat articles 1 and 2): a launched charge shot
// enters item state charge + 1, its charge clamped to 0-7 (it_802B5CBC, it/kinds/itsamuschargeshot.c at
// 79b13a3), and each of states 1-8 creates one hitbox, of 3, 5, 8, 11, 14, 18, 21 and 25; a homing missile
// enters state 0 (it_802B66A8, itsamusmissile.c) with a hitbox of 5, a super missile state 1
// (it_802B6A60) with one of 12. A projectile's hitbox is staled as it is made (it_80272460, by the item's
// attack id: the move that fired it), so by its owner's table as it stood when the projectile appeared.
//
// This takes every labelled hit on the scoreable replays where the victim took damage, with a charge shot
// or a missile of the record's attacker that vanished on the hit frame or changed state across it, within
// 40 units of the victim; and asks whether the damage is the state's figure at the owner's stale factor
// when the projectile appeared (or as the table stands now), halved on a held victim.
//
// Measured over replays 1700-3000, the scoreable ones (12 Oct 2026, at 5ee3aa3): the state's damage at the
// owner's stale factor on 114 of 120 charge shots (states 1-8), 44 of 45 homing missiles (0->2) and 366 of
// 378 super ones (1->3). Of the 19 that do not fit, six are a super missile at 18.00, 12 x 1.5 -- reflected
// (f591 among them, its reflector read off the disc by scripts/read-reflection-data.mjs); the rest read, off
// the figures alone and not checked hit by hit, as a stale table a step off (10.92 = 12 x 0.91 where the
// table says 1.00; 9.96 = 12 x 0.83 where it says 0.91) or two sources on one frame (36.00 = 25 + 11).
// Another 10 charge shots were in state 0, still charging, on the frame before, and 2 missiles already
// exploding (state 3): no state figure for them.
//
// Reads the frame cache. Usage: node scripts/probe-samus-projectiles.mjs [--from N --limit N] [--list] [folder]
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
const staleMoves = createStaleMoves(resolveAttacker);
const CHARGE = 94;
const MISSILE = 95;
const CHARGE_DAMAGE = [3, 5, 8, 11, 14, 18, 21, 25]; // states 1-8
const MISSILE_DAMAGE = { 0: 5, 1: 12 };
const HELD = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2);
const TOLERANCE = 0.006;

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    const prev = (F[k - 1]?.items ?? []).filter((it) => it.typeId === CHARGE || it.typeId === MISSILE);
    if (!prev.length) continue;
    const after = new Map((F[k].items ?? []).map((it) => [it.spawnId, it]));
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const b of prev) {
        if (b.owner !== truth) continue;
        const a = after.get(b.spawnId);
        if (a && a.state === b.state) continue;
        if (Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY) > 40) continue;
        const kind = b.typeId === CHARGE ? "charge shot" : "missile";
        const base = b.typeId === CHARGE ? CHARGE_DAMAGE[b.state - 1] : MISSILE_DAMAGE[b.state];
        if (base == null) {
          bump(`${kind} | state ${b.state} on the frame before: no figure for it`);
          continue;
        }
        const spawn = staleMoves.spawnOf(F, k, idxs, chars, b.spawnId);
        const factors = [
          spawn ? staleMoves.factorAt(F, spawn.frame, k, idxs, chars, b.owner, spawn.moveId) : null,
          spawn ? staleMoves.factor(F, k, idxs, chars, b.owner, spawn.moveId) : null,
        ].filter((f) => f != null);
        const scale = HELD(was.actionStateId) || HELD(now.actionStateId) ? 0.5 : 1;
        const fits = factors.some((f) => Math.abs(Math.fround(base * f) * scale - dealt) <= TOLERANCE);
        const how = a ? `${b.state}->${a.state}` : `${b.state}->gone`;
        bump(`${kind} | ${how} | ${fits ? "the state's damage at the owner's stale factor" : "not"}`);
        if (LIST && !fits) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)} hl ${now.hitlagRemaining}: ${kind} of P${b.owner} ${how}, ${base} at ${factors.map((f) => f.toFixed(2)).join("/")}${scale < 1 ? " halved" : ""}; missileType ${b.missileType}, chargePower ${b.chargePower}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: a Samus charge shot or missile of the record's attacker leaving its state beside the victim on the hit frame`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 50)) console.log("  " + line);
