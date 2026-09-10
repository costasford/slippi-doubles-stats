// Like batch-test-real-replays.mjs, but instead of just counting
// unresolved hits, records full per-hit detail (victim character, action
// state, raw lastHitBy, damage, frame) for every damage frame that
// resolveAttacker() still can't explain. One-off diagnostic to inform a
// design discussion, not part of the package's public API.
//
// Usage: node scripts/diagnose-unresolved-sample.mjs <folder> [--limit N] [--out file.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";
import { characters } from "@slippi/slippi-js/node";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : Infinity;
const outArg = process.argv.indexOf("--out");
const OUT = outArg !== -1 ? process.argv[outArg + 1] : "unresolved-sample.json";

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const allFiles = walk(root).slice(0, LIMIT);
console.log(`Diagnosing ${allFiles.length} replays from ${root}\n`);

const records = [];
const start = Date.now();

for (let i = 0; i < allFiles.length; i++) {
  const file = allFiles[i];
  if ((i + 1) % 250 === 0) {
    console.log(`  ...${i + 1}/${allFiles.length} (${((Date.now() - start) / 1000).toFixed(0)}s elapsed, ${records.length} unresolved so far)`);
  }
  try {
    const game = new SlippiGame(file);
    const settings = game.getSettings();
    if (!settings || !settings.players) continue;
    const playerIndices = settings.players.map((p) => p.playerIndex);
    const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    const frames = game.getFrames();
    const frameKeys = Object.keys(frames)
      .map(Number)
      .sort((a, b) => a - b);

    for (const frameNum of frameKeys) {
      const frame = frames[frameNum];
      if (!frame?.players) continue;
      const complete = playerIndices.every((idx) => frame.players[idx]?.post);
      if (!complete) continue;
      const prevFrame = frames[frameNum - 1];
      const prevPrevFrame = frames[frameNum - 2];

      for (const victimIndex of playerIndices) {
        const victimFrame = frame.players[victimIndex].post;
        const prevVictimFrame = prevFrame?.players?.[victimIndex]?.post;
        if (!prevVictimFrame) continue;

        const victimStateId = victimFrame.actionStateId;
        const damageTaken = calcDamageTaken(victimFrame, prevVictimFrame);
        const victimIsDamaged = isDamaged(victimStateId);
        const victimIsGrabbed = isGrabbed(victimStateId);
        const victimIsCommandGrabbed = isCommandGrabbed(victimStateId);

        if (damageTaken && (victimIsDamaged || victimIsGrabbed || victimIsCommandGrabbed)) {
          const resolved = resolveAttacker(frame, victimIndex, playerIndices, characterByIndex, frames, frameNum);
          if (!resolved) {
            const info = characters.getCharacterInfo(characterByIndex.get(victimIndex));
            records.push({
              file: path.basename(file),
              frame: frameNum,
              victimIndex,
              victimChar: info ? info.name : characterByIndex.get(victimIndex),
              victimStateId,
              rawLastHitBy: victimFrame.lastHitBy,
              damage: Number(damageTaken.toFixed(2)),
              percentBefore: Number(prevVictimFrame.percent.toFixed(1)),
            });
          }
        }
      }
    }
  } catch (err) {
    // skip unparseable files — batch-test-real-replays.mjs already covers crash detection
  }
}

const elapsed = (Date.now() - start) / 1000;
console.log(`\nDone in ${elapsed.toFixed(1)}s — ${records.length} unresolved hits recorded from ${allFiles.length} files\n`);

// Aggregate by (state, damage bucket)
const byState = new Map();
for (const r of records) {
  const key = `state=${r.victimStateId} raw=${r.rawLastHitBy} dmg=${r.damage}`;
  byState.set(key, (byState.get(key) || 0) + 1);
}
console.log("=== Top unresolved patterns (state, raw lastHitBy, damage) ===");
[...byState.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, 30)
  .forEach(([k, c]) => console.log(`  ${c}x  ${k}`));

console.log("\n=== By victim character ===");
const byChar = new Map();
for (const r of records) byChar.set(r.victimChar, (byChar.get(r.victimChar) || 0) + 1);
[...byChar.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, c]) => console.log(`  ${c}x  ${k}`));

fs.writeFileSync(OUT, JSON.stringify(records, null, 2), "utf8");
console.log(`\nFull records written to ${OUT}`);
