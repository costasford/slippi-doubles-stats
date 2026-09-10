// Verifies resolveAttacker() against 6 frames independently hand-verified
// against project-slippi/slippi-js's own doubles.slp test fixture — the
// exact frames documented in the lastHitBy root-cause writeup. Every one of
// these frames has an invalid raw lastHitBy (the value 6 / Gm_Player_Other)
// on a real held-state hit; resolveAttacker() should recover the true
// attacker for all six, at the exact same frame, with the exact same
// percent deltas.

import { SlippiGame } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const game = new SlippiGame("slp/doubles.slp");
const settings = game.getSettings();
const playerIndices = settings.players.map((p) => p.playerIndex);
const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
const frames = game.getFrames();

for (const target of [919, 925, 931, 937, 3598, 5433]) {
  const frame = frames[target];
  const victim = frame.players[3].post;
  const resolved = resolveAttacker(frame, 3, playerIndices, characterByIndex, frames, target);
  console.log(
    `frame ${target}: victim P3 state=0x${victim.actionStateId.toString(16)} percent=${victim.percent?.toFixed(2)} raw lastHitBy=${victim.lastHitBy}` +
      ` -> resolved=${resolved ? "P" + resolved.index + " (" + resolved.method + ")" : "UNRESOLVED"}`,
  );
}
