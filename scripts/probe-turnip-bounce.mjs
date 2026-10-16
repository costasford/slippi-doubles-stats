// A turnip beside a fresh hit that did not change state across it: does its exact damage fit, and is its owner the
// record's attacker?
//
// resolveViaTurnip credits a turnip that changes state on its victim's hit frame, its face and speed giving the
// damage exactly (OUTSTANDING.md 2d). A dropped turnip (state 3) can bounce off a fighter without changing state.
// This takes every fresh hit on the scoreable replays with a turnip within 30 units of the victim the frame before
// that kept its state across the hit, and asks whether the face's damage plus 3 x speed less 0.4 fits (the speed as
// recorded, or with one fall step on), whether its velocity turned across the hit, and whether the record names its
// owner.
//
// Measured over replays 1700-3000 (16 Oct 2026, at 4f8b20d, on the final copy's items): of 302 such turnips the
// formula fits one -- 20260714T205036 f1755, the record's, a dropped turnip (state 3) whose velocity turned, -0.459
// to +1.453, for 3.13 -- and none that is not the record's. (Run on 15 Oct on the doubled lists, before the items
// were cut to the final copy, the same one fitted of 403.)
//
// Reads the frame cache. Usage: node scripts/probe-turnip-bounce.mjs [folder]
import fs from "node:fs";
import path from "node:path";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";
const faces = JSON.parse(fs.readFileSync(new URL("../src/data/turnip-faces.json", import.meta.url), "utf8"));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.resolve("."));
const dmg = (face, sp) => Math.max(1, Math.fround(Math.fround(faces.faces[face].damage + Math.fround(sp * Math.fround(faces.thrownSpeedMul))) + Math.fround(faces.thrownAdd)));
const tally = new Map(); const bump = (k) => tally.set(k, (tally.get(k) ?? 0) + 1);
const lines = [];
for (const file of walk(process.argv[2] ?? "D:/Slippi/doubles").slice(1700, 3000)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames; const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const prev = (F[k - 1]?.items ?? []).filter((it) => it.typeId === 99 && it.turnipFace != null);
    if (!prev.length) continue;
    const after = new Map((F[k].items ?? []).map((it) => [it.spawnId, it]));
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !(now.hitlagRemaining > 0) || (was.hitlagRemaining > 0)) continue;
      const d = hitDamage(now, was);
      if (!(d > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null) continue;
      for (const b of prev) {
        if (b.owner === v) continue;
        const a = after.get(b.spawnId);
        if (!a || a.state !== b.state) continue;
        const dist = Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY);
        if (dist > 30) continue;
        const sps = [Math.hypot(b.velocityX, Math.max(Math.fround(b.velocityY - faces.fallSpeed), -faces.fallSpeedMax)), Math.hypot(b.velocityX, b.velocityY)];
        const fits = sps.some((sp) => Math.abs(dmg(b.turnipFace, Math.fround(sp)) - d) <= 0.006);
        const flipped = Math.sign(a.velocityY) !== Math.sign(b.velocityY) || Math.sign(a.velocityX) !== Math.sign(b.velocityX);
        const key = `state ${b.state} | ${fits ? "fits" : "does not fit"} | owner ${b.owner === truth ? "the record's" : "not"} | velocity ${flipped ? "turned" : "kept"}`;
        bump(key);
        if (fits) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${d.toFixed(3)}: turnip of P${b.owner} state ${b.state} face ${b.turnipFace} d ${dist.toFixed(1)}, truth P${truth}, velocity ${flipped ? "turned" : "kept"}`);
      }
    }
  }
}
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(70)} ${n}`);
for (const l of lines) console.log("  " + l);
