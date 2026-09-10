import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const fd = JSON.parse(fs.readFileSync(new URL("../src/data/framedata.json", import.meta.url)));

function findFile(root, name) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, name);
      if (found) return found;
    } else if (entry.name === name) return full;
  }
  return null;
}

const recs = JSON.parse(fs.readFileSync("unresolved-sample-quick-v5.json", "utf8"));

for (const r of recs) {
  const full = findFile("D:\\Slippi\\doubles", r.file);
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const frames = game.getFrames();
  const frame = frames[r.frame];
  const victim = frame.players[r.victimIndex].post;
  console.log(`\n=== ${r.file} frame ${r.frame} victim P${r.victimIndex} (${r.victimChar}) state=${r.victimStateId} dmg=${r.damage} ===`);
  for (const idx of settings.players.map((p) => p.playerIndex)) {
    if (idx === r.victimIndex) continue;
    const post = frame.players[idx]?.post;
    if (!post) continue;
    const dx = post.positionX - victim.positionX;
    const dy = post.positionY - victim.positionY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const charName = characters.getCharacterInfo(charByIdx.get(idx))?.name;
    const hexKey = "0x" + post.actionStateId.toString(16);
    const hasHexEntry = fd[charName]?.[hexKey] !== undefined;
    console.log(
      `  P${idx} ${charName} state=${post.actionStateId} counter=${post.actionStateCounter} lastAttackLanded=${post.lastAttackLanded} dist=${dist.toFixed(1)} ${hasHexEntry ? "[COVERED: " + hexKey + "]" : ""}`,
    );
  }
}
