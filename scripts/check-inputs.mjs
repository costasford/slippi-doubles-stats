// Do the input counts cover every frame each player actually played?
//
// What counts as an input is upstream slippi-js's definition and is not in
// question here: a button going from unpressed to pressed, a stick entering a
// new region, a trigger crossing 0.3. What was in question is which frames it
// was applied to. Upstream's computer reads every port off every frame it is
// handed, so in doubles it could only be handed the frames where all four
// ports were present — and it therefore stopped counting for everybody every
// time anybody died, while inputsPerMinute went on dividing by the whole
// game.
//
// So this recounts the inputs straight off the raw frames, giving each player
// exactly the frames they were present for, and compares that to what the
// stats report. The two agreeing means the coverage is right; the definition
// they agree on is upstream's, transcribed below.
//
// Usage: node scripts/check-inputs.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../src/replayFlags.mjs";

// The stats as the page and the CLI compute them, the post-frame flags and a rollback's final item copies passed
// (cli.mjs, web/src/worker.ts), since 27 Nov 2026; --bare calls computeDoublesStats(game) alone, as every run of this
// check did before that day.
const BARE = process.argv.includes("--bare");
const shipped = (file) => (BARE ? {} : { flags: readStateFlags(file), itemCopies: readItemCopies(file) });

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const FIRST_PLAYABLE = -39; // Frames.FIRST_PLAYABLE — the countdown before it is not play
const DEAD_ZONE = 0.2875;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

// Upstream's getJoystickRegion, transcribed: nine regions, the ninth being
// the dead zone, which a stick returning to centre is not counted for.
function region(x, y) {
  if (x >= DEAD_ZONE && y >= DEAD_ZONE) return 1;
  if (x >= DEAD_ZONE && y <= -DEAD_ZONE) return 2;
  if (x <= -DEAD_ZONE && y <= -DEAD_ZONE) return 3;
  if (x <= -DEAD_ZONE && y >= DEAD_ZONE) return 4;
  if (y >= DEAD_ZONE) return 5;
  if (x >= DEAD_ZONE) return 6;
  if (y <= -DEAD_ZONE) return 7;
  if (x <= -DEAD_ZONE) return 8;
  return 0;
}

function countSetBits(x) {
  let bits = x;
  let count = 0;
  while (bits) {
    bits &= bits - 1;
    count++;
  }
  return count;
}

let games = 0;
let agreed = 0;
let disagreed = 0;
let toolTotal = 0;
let refTotal = 0;
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  if (!stats) continue;
  games++;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  // The same frames the stats keep: from the first frame every port is on,
  // to the end, skipping frames nobody is on.
  const started = keys.find((k) => settings.players.every((p) => frames[k]?.players?.[p.playerIndex]?.post));
  const kept = started == null ? [] : keys.filter((k) => k >= started && settings.players.some((p) => frames[k]?.players?.[p.playerIndex]?.post));

  for (const p of settings.players) {
    const i = p.playerIndex;
    let total = 0;
    let buttons = 0;
    let prev = null;
    let prevNumber = null;
    for (const k of kept) {
      const pre = frames[k]?.players?.[i]?.pre;
      if (!pre) {
        prev = null;
        continue;
      }
      if (prev && prevNumber === k - 1 && k >= FIRST_PLAYABLE) {
        const pressed = countSetBits(~prev.physicalButtons & pre.physicalButtons & 0xfff);
        total += pressed;
        buttons += pressed;
        const stick = region(pre.joystickX, pre.joystickY);
        if (stick !== region(prev.joystickX, prev.joystickY) && stick !== 0) total++;
        const cstick = region(pre.cStickX, pre.cStickY);
        if (cstick !== region(prev.cStickX, prev.cStickY) && cstick !== 0) total++;
        if (prev.physicalLTrigger < 0.3 && pre.physicalLTrigger >= 0.3) total++;
        if (prev.physicalRTrigger < 0.3 && pre.physicalRTrigger >= 0.3) total++;
      }
      prev = pre;
      prevNumber = k;
    }
    const overall = stats.overall.find((o) => o.playerIndex === i);
    const ours = overall?.inputCounts?.total ?? 0;
    toolTotal += ours;
    refTotal += total;
    if (ours === total && (overall?.inputCounts?.buttons ?? 0) === buttons) agreed++;
    else {
      disagreed++;
      if (samples.length < 15) {
        const name = characters.getCharacterInfo(p.characterId)?.name ?? `P${i}`;
        samples.push(`${path.basename(file)} ${name}: tool ${ours} (${overall?.inputCounts?.buttons ?? 0} buttons), recount ${total} (${buttons} buttons)`);
      }
    }
  }
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games`);
console.log(`  players whose input count matches the recount: ${agreed}/${agreed + disagreed} (${pct(agreed, agreed + disagreed)})`);
console.log(`  inputs: the tool ${toolTotal}, the recount ${refTotal} (${pct(toolTotal, refTotal)})`);
if (samples.length) {
  console.log("");
  for (const s of samples) console.log(`    ${s}`);
}
