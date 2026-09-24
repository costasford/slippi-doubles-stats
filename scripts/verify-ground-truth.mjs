// Verifies resolveAttacker() against 6 frames independently hand-verified
// against project-slippi/slippi-js's own doubles.slp test fixture — the
// exact frames documented in the lastHitBy root-cause writeup. Every one of
// these frames has an invalid raw lastHitBy (the value 6 / Gm_Player_Other)
// on a real held-state hit; resolveAttacker() should recover the true
// attacker for all six, at the exact same frame, with the exact same
// percent deltas.

import { SlippiGame } from "@slippi/slippi-js/node";
import assert from "node:assert/strict";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const game = new SlippiGame("slp/doubles.slp");
const settings = game.getSettings();
const playerIndices = settings.players.map((p) => p.playerIndex);
const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
const frames = game.getFrames();

const expected = new Map([
  [919, { index: 1, method: "paired", damage: 1 }],
  [925, { index: 1, method: "paired", damage: 0.9099998474121094 }],
  [931, { index: 1, method: "paired", damage: 0.9099998474121094 }],
  [937, { index: 1, method: "paired", damage: 0.9099998474121094 }],
  [3598, { index: 1, method: "paired", damage: 4 }],
  [5433, { index: 1, method: "paired", damage: 5 }],
]);

for (const [target, wanted] of expected) {
  const frame = frames[target];
  const victim = frame.players[3].post;
  const before = frames[target - 1].players[3].post;
  const resolved = resolveAttacker(frame, 3, playerIndices, characterByIndex, frames, target);
  const damage = victim.percent - before.percent;
  assert.deepEqual(resolved, { index: wanted.index, method: wanted.method }, `wrong attacker on frame ${target}`);
  assert.ok(Math.abs(damage - wanted.damage) < 0.00001, `wrong damage delta on frame ${target}`);
  console.log(
    `frame ${target}: victim P3 state=0x${victim.actionStateId.toString(16)} percent=${victim.percent?.toFixed(2)} raw lastHitBy=${victim.lastHitBy}` +
      ` -> resolved=${resolved ? "P" + resolved.index + " (" + resolved.method + ")" : "UNRESOLVED"}`,
  );
}
console.log(`verified ${expected.size} ground-truth frames`);
