// Re-runs resolveAttacker() against a previously-recorded list of
// unresolved hits, to see which ones the current code now explains and
// which are still open — without re-parsing the whole collection.
//
// Usage: node scripts/recheck-known-unresolved.mjs <records.json>

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const recordsPath = process.argv[2];
const records = JSON.parse(fs.readFileSync(recordsPath, "utf8"));

const fileIndex = new Map();
function findFile(root, name) {
  if (fileIndex.has(name)) return fileIndex.get(name);
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) {
      fileIndex.set(name, full);
      return full;
    }
  }
  return null;
}

const stillOpen = [];
const nowResolved = [];

for (const r of records) {
  const full = findFile("D:\\Slippi\\doubles", r.file);
  if (!full) {
    console.log(`!! could not locate ${r.file}`);
    continue;
  }
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const playerIndices = settings.players.map((p) => p.playerIndex);
  const characterByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const frames = game.getFrames();
  const resolved = resolveAttacker(frames[r.frame], r.victimIndex, playerIndices, characterByIndex, frames, r.frame);
  if (resolved) {
    nowResolved.push({ ...r, method: resolved.method, attacker: resolved.index });
  } else {
    const others = playerIndices.filter((i) => i !== r.victimIndex);
    const victimPost = frames[r.frame].players[r.victimIndex].post;
    const context = others.map((idx) => {
      const p = frames[r.frame].players[idx]?.post;
      if (!p) return `P${idx}=absent`;
      const info = characters.getCharacterInfo(characterByIndex.get(idx));
      const dx = p.positionX - victimPost.positionX;
      const dy = p.positionY - victimPost.positionY;
      const prevP = frames[r.frame - 1]?.players[idx]?.post;
      const tookDmg = prevP && p.percent !== prevP.percent;
      return `P${idx}(${info?.name}) st=${p.actionStateId} ctr=${Number(p.actionStateCounter).toFixed(0)} lal=${p.lastAttackLanded} lhb=${p.lastHitBy} d=${Math.sqrt(dx * dx + dy * dy).toFixed(1)}${tookDmg ? " TOOK_DMG" : ""}`;
    });
    stillOpen.push({ ...r, context });
  }
}

console.log(`\n=== now resolved: ${nowResolved.length} ===`);
const byMethod = new Map();
nowResolved.forEach((r) => byMethod.set(r.method, (byMethod.get(r.method) || 0) + 1));
byMethod.forEach((c, m) => console.log(`  ${c}x via ${m}`));

console.log(`\n=== still open: ${stillOpen.length} ===`);
for (const r of stillOpen) {
  console.log(`\n${r.file} f${r.frame} victim P${r.victimIndex}(${r.victimChar}) state=${r.victimStateId} dmg=${r.damage} pctBefore=${r.percentBefore}`);
  r.context.forEach((c) => console.log(`    ${c}`));
}

fs.writeFileSync("still-open.json", JSON.stringify(stillOpen, null, 2), "utf8");
console.log(`\nwrote still-open.json (${stillOpen.length} records)`);
