// Empirically identify which action states correspond to firing a Blaster
// shot, by finding frames where a new laser item (type 54) appears and
// recording what state its owner was in at that moment. Also reports which
// item typeIds each character spawns, so projectile ownership can be
// grounded in real data rather than assumed.
//
// Usage: node scripts/find-laser-states.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 40;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const files = walk(root).slice(0, LIMIT);
// characterName -> itemTypeId -> Set of owner action states at spawn
const spawnStates = new Map();

for (const file of files) {
  let game, settings, frames;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  let prevIds = new Set();
  for (const k of keys) {
    const items = frames[k]?.items ?? [];
    const ids = new Set(items.map((it) => it.spawnId));
    for (const item of items) {
      if (prevIds.has(item.spawnId)) continue; // not new this frame
      const owner = item.owner;
      if (owner === undefined || owner === null || owner < 0) continue;
      const post = frames[k]?.players[owner]?.post;
      if (!post) continue;
      const info = characters.getCharacterInfo(charByIdx.get(owner));
      const name = info?.name ?? `char${charByIdx.get(owner)}`;
      if (!spawnStates.has(name)) spawnStates.set(name, new Map());
      const byType = spawnStates.get(name);
      if (!byType.has(item.typeId)) byType.set(item.typeId, new Map());
      const byState = byType.get(item.typeId);
      byState.set(post.actionStateId, (byState.get(post.actionStateId) || 0) + 1);
    }
    prevIds = ids;
  }
}

for (const [charName, byType] of [...spawnStates.entries()].sort()) {
  console.log(`\n=== ${charName} ===`);
  for (const [typeId, byState] of [...byType.entries()].sort((a, b) => a[0] - b[0])) {
    const states = [...byState.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([s, c]) => `${s}(0x${s.toString(16)})x${c}`)
      .join(" ");
    console.log(`  item type ${typeId}: owner states -> ${states}`);
  }
}
