// Diagnose exactly why a specific file has low attacker resolution: for
// every damage frame where resolveAttacker() returns null, log the victim's
// action state, the raw lastHitBy value, and what candidates (if any) were
// considered. One-off debugging tool, not part of the package's public API.
//
// Usage: node scripts/diagnose-file.mjs <replay.slp>

import { SlippiGame, State, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const file = process.argv[2];
const game = new SlippiGame(file);
const settings = game.getSettings();
const playerIndices = settings.players.map((p) => p.playerIndex);
const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
const frames = game.getFrames();

const stateNameById = Object.fromEntries(Object.entries(State).map(([name, id]) => [id, name]));

let total = 0;
let unresolved = 0;
const byState = new Map();

const frameKeys = Object.keys(frames)
  .map(Number)
  .sort((a, b) => a - b);

for (const frameNum of frameKeys) {
  const frame = frames[frameNum];
  if (!frame || !frame.players) continue;
  const complete = playerIndices.every((i) => frame.players[i]?.post);
  if (!complete) continue;

  for (const victimIndex of playerIndices) {
    const victimFrame = frame.players[victimIndex].post;
    const prevFrame = frames[frameNum - 1];
    const prevVictimFrame = prevFrame?.players?.[victimIndex]?.post;
    if (!prevVictimFrame) continue;

    const victimStateId = victimFrame.actionStateId;
    const damageTaken = calcDamageTaken(victimFrame, prevVictimFrame);
    const victimIsDamaged = isDamaged(victimStateId);
    const victimIsGrabbed = isGrabbed(victimStateId);
    const victimIsCommandGrabbed = isCommandGrabbed(victimStateId);

    if (damageTaken && (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed)) {
      total++;
      const resolved = resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, frameNum);
      if (!resolved) {
        unresolved++;
        const stateName = stateNameById[victimStateId] ?? `0x${victimStateId.toString(16)}`;
        const key = `${stateName} (raw=${victimFrame.lastHitBy})`;
        byState.set(key, (byState.get(key) || 0) + 1);
        if (unresolved <= 15) {
          console.log(
            `frame=${frameNum} victim=P${victimIndex} state=${stateName}(0x${victimStateId.toString(16)}) raw_lastHitBy=${victimFrame.lastHitBy} dmg=${damageTaken.toFixed(1)}`,
          );
        }
      }
    }
  }
}

console.log(`\nTotal damage frames: ${total}, unresolved: ${unresolved}\n`);
console.log("=== Unresolved by victim state ===");
[...byState.entries()]
  .sort((a, b) => b[1] - a[1])
  .forEach(([k, c]) => console.log(`  ${c}x  ${k}`));
