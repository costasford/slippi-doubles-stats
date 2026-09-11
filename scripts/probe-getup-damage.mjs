// What damage do one character's getup and ledge attacks really deal, hit by hit?
//
// SSBWiki's per-move pages don't give damage for every getup and ledge
// attack — Samus's floor attacks say "Needs hitbox data" — so framedata.mjs
// falls back on the damage the character's page lists in its moveset table.
// That table gives one number per move, and some moves have more than one
// hitbox: on replays 401-600, Samus's back floor attack dealt 8% twice on its
// first hit, where the table says 6%.
//
// Correcting data from the hits it's being scored on would make that score
// meaningless, so this looks elsewhere: it reads only replays from --from on
// (past the development and held-out slices), only those with the character
// in them, and records every labelled hit the game credits to that character
// from a getup or ledge attack state — the move, the attacker's action
// counter on the damage frame, and the damage.
//
// Usage: node scripts/probe-getup-damage.mjs <folder> --character Samus [--from 600]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (flag, dflt) => {
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : dflt;
};
const CHARACTER = opt("--character", null);
const FROM = Number(opt("--from", 600));
if (!CHARACTER) throw new Error("--character is required, named as slippi-js names it (e.g. Samus)");
const STATE_TO_MOVE = { 187: "floor_attack_back", 195: "floor_attack_front", 257: "edge_attack_fast", 256: "edge_attack_slow" };

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const files = walk(root).slice(FROM);
const tallies = new Map(); // "move|counter" -> Map(damage -> count)
const examples = [];
let scanned = 0;
let withCharacter = 0;

for (const file of files) {
  scanned++;
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    const name = (p) => characters.getCharacterInfo(p.characterId)?.name;
    if (!settings.players.some((p) => name(p) === CHARACTER)) continue;
    withCharacter++;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      if (!(isDamaged(po.actionStateId) || isGrabbed(po.actionStateId) || isCommandGrabbed(po.actionStateId))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      if (characters.getCharacterInfo(cbi.get(truth))?.name !== CHARACTER) continue;
      const ap = f.players[truth]?.post;
      const move = ap && STATE_TO_MOVE[ap.actionStateId];
      if (!move) continue;
      const key = `${move}|${ap.actionStateCounter}`;
      if (!tallies.has(key)) tallies.set(key, new Map());
      const byDamage = tallies.get(key);
      const d = dmg.toFixed(2);
      byDamage.set(d, (byDamage.get(d) || 0) + 1);
      examples.push(`${path.basename(file)} f${k}  ${move} counter ${ap.actionStateCounter}  +${d}`);
    }
  }
}

console.log(`replays ${FROM + 1}-${FROM + files.length}: ${scanned} read, ${withCharacter} with ${CHARACTER} in doubles`);
console.log(`\n${CHARACTER}'s getup and ledge attack hits, by move and the attacker's action counter on the damage frame:`);
for (const [key, byDamage] of [...tallies].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
  const [move, counter] = key.split("|");
  console.log(`  ${move.padEnd(19)} counter ${String(counter).padStart(3)}: ${[...byDamage].sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d}% x${n}`).join(", ")}`);
}
console.log(`\nevery hit (${examples.length}):`);
for (const e of examples) console.log(`  ${e}`);
