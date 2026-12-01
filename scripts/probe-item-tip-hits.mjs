// Does an item land a tip hit -- damage logged as its hitbox only just reaches a fighter, and applied as the
// fighter's freeze runs out?
//
// The decomp (ftColl_80077C60, ft/ftcoll.c at 79b13a3): an item's hitbox that only just reaches a hurtbox
// logs half the whole number of its staled damage, at least 1 where that whole number is not 0
// (0.5f * (float) (int) scaled_dmg), and the damage is applied later. For a fighter's tip hit the replays
// show the victim freezing without damage and the half landing as the freeze runs out (resolveViaPhantomHit,
// OUTSTANDING.md section 2); the phantom rule looks only at fighters' moves.
//
// This takes every hit on the scoreable replays whose damage lands as the victim's freeze runs out (hitlag
// 1 -> 0) after a freeze that began with no damage, and asks of each item beside the victim when the freeze
// began, within 40 units, whether that formula gives the damage, at its owner's stale factor when the item
// appeared or as the table stood when the freeze began, a Sheik needle at rest (stuck in the floor, its hitbox
// gone) left out. The record (attackerByInstance) names the attacker.
//
// An item's damage: resolveAttacker.mjs's PROJECTILE_DAMAGES (copied here at 741876b), Samus's charge shot
// and missile by their state (samusProjectileDamage); lasers, turnips and the items with a range are left out.
//
// Measured over replays 1700-3000 (15 Oct 2026, at 741876b): 409 hits land as a freeze that began without
// damage runs out (972 more after a freeze that began with damage of its own). On 396 no item with a figure
// was beside the victim; on 8 one was and the formula fits none; on 5 it fits an item of one owner, the
// record's every time -- three super missiles (5.00, 6.00, 5.50), a Sheik's Vanish (5.00) and a needle
// (1.50), 6.1 to 17.7 units off. Before a needle at rest was left out, one fitted another player: a needle
// stuck in the floor and a Fox's 1.00 (20260626T183554 f6724). Built as resolveViaItemTipHit.
//
// Reads the frame cache. Usage: node scripts/probe-item-tip-hits.mjs [--list] [folder]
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
const NAMES = { 0: "Captain Falcon", 1: "Donkey Kong", 2: "Fox", 3: "Mr. Game & Watch", 4: "Kirby", 5: "Bowser", 6: "Link", 7: "Luigi", 8: "Mario", 9: "Marth", 10: "Mewtwo", 11: "Ness", 12: "Peach", 13: "Pikachu", 14: "Ice Climbers", 15: "Jigglypuff", 16: "Samus", 17: "Yoshi", 18: "Zelda", 19: "Sheik", 20: "Falco", 21: "Young Link", 22: "Dr. Mario", 23: "Roy", 24: "Pichu", 25: "Ganondorf" };
const PROJECTILE_DAMAGES = {
  Fox: { 56: [7] },
  Falco: { 57: [7] },
  Sheik: { 79: [3], 80: [3], 85: [12], 97: [3, 5] },
  Samus: { 93: [4], 96: [4] },
  Mario: { 48: [6] },
  Luigi: { 105: [6] },
  "Dr. Mario": { 49: [8], 84: [10, 12] },
  Pikachu: { 89: [7, 10], 90: [7, 10] },
  Peach: { 103: [1, 5] },
  Ness: { 67: [2, 3], 69: [8], 102: [4, 6, 7, 9, 11] },
  Link: { 58: [4] },
  "Mr. Game & Watch": { 124: [6] },
  Yoshi: { 86: [10, 12] },
};
const SAMUS_CHARGE = [3, 5, 8, 11, 14, 18, 21, 25];
function damagesOf(name, item) {
  if (name === "Samus" && item.typeId === 94) return item.state >= 1 && item.state <= 8 ? [SAMUS_CHARGE[item.state - 1]] : null;
  if (name === "Samus" && item.typeId === 95) {
    const kind = item.state === 0 || item.state === 1 ? item.state : item.missileType;
    return kind === 0 ? [5] : kind === 1 ? [12] : null;
  }
  return PROJECTILE_DAMAGES[name]?.[item.typeId] ?? null;
}
function tip(base, factor) {
  const whole = Math.trunc(Math.fround(base * factor));
  const half = Math.fround(0.5 * whole);
  return Math.trunc(half) === 0 && whole !== 0 ? 1 : half;
}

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
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || was.hitlagRemaining !== 1 || now.hitlagRemaining !== 0) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      // Back to the frame the freeze began.
      let s = k - 1;
      while (s > k - 40 && F[s - 1]?.players[v]?.post?.hitlagRemaining > 0 && F[s].players[v].post.hitlagRemaining < F[s - 1].players[v].post.hitlagRemaining) s--;
      const at = F[s]?.players[v]?.post;
      const atBefore = F[s - 1]?.players[v]?.post;
      if (!at || !atBefore || hitDamage(at, atBefore) > 0.001) {
        bump("the freeze began with damage of its own");
        continue;
      }
      const truth = attackerByInstance(F, k, v, idxs);
      const seen = new Map();
      for (const it of [...(F[s - 1]?.items ?? []), ...(F[s]?.items ?? [])]) if (!seen.has(it.spawnId)) seen.set(it.spawnId, it);
      const fitting = [];
      let nearAny = false;
      for (const it of seen.values()) {
        if (it.owner === v || !idxs.includes(it.owner)) continue;
        // A needle at rest is stuck in the floor, its hitbox gone (isStuckNeedle).
        if (it.typeId === 79 && Math.hypot(it.velocityX ?? 0, it.velocityY ?? 0) <= 0.05) continue;
        it.dist = Math.hypot(it.positionX - at.positionX, it.positionY - at.positionY);
        if (it.dist > 40) continue;
        const name = NAMES[chars.get(it.owner)];
        const bases = damagesOf(name, it);
        if (!bases) continue;
        nearAny = true;
        const spawn = stale.spawnOf(F, s, idxs, chars, it.spawnId);
        const factors = [spawn ? stale.factorAt(F, spawn.frame, s, idxs, chars, it.owner, spawn.moveId) : null, spawn ? stale.factor(F, s, idxs, chars, it.owner, spawn.moveId) : null].filter((f) => f != null);
        if (!factors.length) factors.push(1);
        if (bases.some((b) => factors.some((f) => Math.abs(tip(b, f) - dealt) <= 0.006))) fitting.push(it);
      }
      const owners = new Set(fitting.map((it) => it.owner));
      const key = !nearAny
        ? "no item with a figure beside the victim"
        : !owners.size
          ? "an item beside them; the tip formula fits none"
          : owners.size > 1
            ? "the formula fits items of two owners"
            : [...owners][0] === truth
              ? "the formula fits one owner's item: the record's"
              : "the formula fits one owner's item: not the record's";
      bump(key);
      if (LIST && owners.size) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)}, froze at f${s}: ${fitting.map((it) => `item ${it.typeId} of P${it.owner} state ${it.state} at ${it.dist.toFixed(1)}`).join(", ")}; record P${truth}`);
    }
  }
}
console.log("replays 1700-3000: damage landing as a freeze runs out, against an item's tip hit");
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(56)} ${String(n).padStart(6)}`);
for (const line of lines) console.log("  " + line);
