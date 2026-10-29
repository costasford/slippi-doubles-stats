// What a Samus bomb deals, hit by hit, found by the attack instance rather than by distance.
//
// A bomb is dropped by Samus's down special, and a hit it lands carries the instance of that special: the
// owner's instanceId on the frame the bomb first appears. So this takes every hit on the scoreable replays
// whose victim's instanceHitBy is a bomb's, and asks what it dealt against the bomb's hitbox -- 4, read off
// the disc (scripts/read-item-scripts.mjs, PlSs.dat article 0: description 0 the bomb, a 1.95-unit sphere;
// description 1 its explosion, 6 units, both 4 at angle 361, growth 45, base 10) -- at the owner's stale
// factor when the bomb was dropped, or as the table stands on the hit frame; and whether the same bomb hit
// the same victim just before.
//
// The decomp (itsamusbomb.c at 79b13a3): a bomb that deals damage, clanks or meets a shield explodes
// (itSamusBomb_Logic50_DmgDealt -> it_802B53CC), entering state 3, which plays description 1 (the state
// table it_803F7220 gives each state its description). The explosion's script makes a new hitbox, and the
// state change does not preserve the hit list (Item_80268E5C without ITEM_HIT_PRESERVE, where the item's xDC8
// flag x16 is set -- the clear tests both, it/item.c at 79b13a3, the flag's meaning not read), so a victim the bomb
// touched can be hit again by its explosion; an item's hitbox is staled as it is made (it_80272460), after
// the touch has pushed the bomb into its owner's queue.
//
// Measured over replays 1700-3000 (15 Oct 2026, at 635a3f4):
//   a bomb's touch exploding it (1->3): 4 at the drop's factor 100 times, exactly 2 at it 11, neither 1;
//   an explosion hitting a victim the same bomb hit the frame before: 4 at the hit frame's factor 120
//     times -- the touch's push taken -- and 12 neither: one two sources (20260715T160319 f2267, 3.04 and a
//     Luigi's 1.00), and eleven 4 at a factor below the rebuilt table's on the hit frame (3.32 where it
//     says 0.91, 3.04 where it says 0.83), read off the --list as the table missing the touch's push and
//     not checked one push at a time (2e, "Pushes the stale table did not see") -- one way it can, read since
//     (29 Oct 2026): the table's pick giving the touch to an older bomb's explosion whose instance it already held,
//     as on 20260715T155526 f712 and f713 (OUTSTANDING.md 2d, "A bomb's bounce re-makes its hitbox"); whether f713
//     is among the eleven, and how many of them that accounts for, not checked;
//   an explosion's first hit on a victim (3->3, new->3): 4 at the drop's factor 63, at the hit frame's 5;
//   a bomb that did not explode (1->1): two, 0.70 and 0.77, neither -- not understood (OUTSTANDING.md 2d).
// The 11 halves are not tip hits: a tip hit deals half the whole number of the staled damage
// (ftColl_80077C60), which makes 1.5 of 4 x 0.91, and one of them dealt 1.82. On the two whose victim had no
// launch to combine with (20250420T130353 f59, 20260810T202347 f1175), the launch is the formula's at a
// damage of 2, to float precision. What halves them is not identified.
// Superseded (28 Oct 2026): both shapes are a bomb's bounce, which re-makes its hitbox at its staled damage times
// ItemAttr x58 (0.6), a whole number, staled again -- 4 x 0.77 x 0.6 = 1.848 -> 1 -> 0.77, and trunc(4s x 0.6) = 2
// wherever s >= 0.834 -- and a hit under 1 explodes nothing (OUTSTANDING.md 2d, the f777 note).
//
// Reads the frame cache. Usage: node scripts/probe-samus-bombs.mjs [--list] [folder]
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
const SAMUS = 16;
const BOMB = 93;
const BOMB_MOVE = 21;
const BOMB_DAMAGE = 4;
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
  const bombOfInstance = new Map();
  const seen = new Set();
  const lastHit = new Map();
  for (const k of Object.keys(F).map(Number).sort((a, b) => a - b)) {
    for (const it of F[k]?.items ?? []) {
      if (it.typeId !== BOMB || seen.has(it.spawnId)) continue;
      seen.add(it.spawnId);
      const inst = F[k].players[it.owner]?.post?.instanceId;
      if (inst != null) bombOfInstance.set(`${it.owner}:${inst}`, it.spawnId);
    }
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      // A freeze begun, or begun again, on this frame.
      if (!now || !was || !(now.hitlagRemaining > 0) || (was.hitlagRemaining > 0 && now.hitlagRemaining < was.hitlagRemaining)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || chars.get(truth) !== SAMUS) continue;
      const id = bombOfInstance.get(`${truth}:${now.instanceHitBy}`);
      if (id == null) continue;
      const before = (F[k - 1]?.items ?? []).find((x) => x.spawnId === id);
      const after = (F[k]?.items ?? []).find((x) => x.spawnId === id);
      const how = `${before ? before.state : "new"}->${after ? after.state : "gone"}`;
      const spawn = stale.spawnOf(F, k, idxs, chars, id);
      const atDrop = spawn ? stale.factorAt(F, spawn.frame, k, idxs, chars, truth, spawn.moveId) : null;
      const atHit = stale.factor(F, k, idxs, chars, truth, BOMB_MOVE);
      const prior = lastHit.get(`${v}:${id}`);
      lastHit.set(`${v}:${id}`, k);
      const kind =
        atDrop != null && near(Math.fround(BOMB_DAMAGE * atDrop), dealt)
          ? "4 at the drop's factor"
          : atHit != null && near(Math.fround(BOMB_DAMAGE * atHit), dealt)
            ? "4 at the hit frame's factor"
            : atDrop != null && near(Math.fround((BOMB_DAMAGE / 2) * atDrop), dealt)
              ? "2 at the drop's factor"
              : "neither";
      const gap = prior == null ? "first hit by this bomb" : `same bomb hit them ${Math.min(k - prior, 9)}${k - prior >= 9 ? "+" : ""} frames before`;
      bump(`${how.padEnd(9)} ${gap} | ${kind}`);
      if (LIST && kind === "neither") lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)} hl ${was.hitlagRemaining}->${now.hitlagRemaining}: bomb #${id} ${how}, factor at the drop ${atDrop?.toFixed(3)}, on the hit frame ${atHit?.toFixed(3)}, this bomb's last hit on them ${prior ?? "-"}`);
    }
  }
}
console.log("replays 1700-3000: every hit whose attack instance is a Samus bomb's, against 4 at the owner's stale factor");
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(84)} ${String(n).padStart(5)}`);
for (const line of lines) console.log("  " + line);
