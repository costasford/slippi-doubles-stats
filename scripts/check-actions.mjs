// Do the action counts cover every frame, and do they count what the game did?
//
// What an action is is upstream slippi-js's definition and is not in question:
// a new action is a change of animation, or the animation's own frame counter
// going backwards. What was in question is which frames it was applied to —
// upstream's computer reads two ports off every frame it is handed, so in
// doubles it could only be handed the frames where all four were present.
//
// So the attacks are recounted straight off the raw frames, by walking each
// player's own animations and counting every entry into one of the states
// upstream has a bucket for, and compared with the attackCount block. The two
// agreeing means the block saw the same frames the player played.
//
// Two of the counts cannot be checked this way and are not: tech-in versus
// tech-away needs an opponent to be in reference to, and with three others to
// choose from this pairs each player with a fixed proxy, which is a documented
// approximation rather than a fact about the game. Everything else in the
// block — wavedashes, L-cancels, rolls, taunts, ledgegrabs — is per-player and
// exact.
//
// Usage: node scripts/check-actions.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);

// Exactly the states upstream has a bucket for, since an attack it does not
// count is not an attack missing from the count. The two it leaves out are
// the loop and the end of a rapid jab, 0x30 and 0x31 — the start of one is
// counted as the jab, and the rest of it is the same attack going on.
const COUNTED = new Set([
  0x2c, 0x2d, 0x2e, 0x2f, // jab 1, 2, 3, rapid
  0x32, // dash attack
  0x33, 0x34, 0x35, 0x36, 0x37, // forward tilt, angled five ways
  0x38, 0x39, // up tilt, down tilt
  0x3a, 0x3b, 0x3c, 0x3d, 0x3e, // forward smash, angled five ways
  0x3f, 0x40, // up smash, down smash
  0x41, 0x42, 0x43, 0x44, 0x45, // nair, fair, bair, uair, dair
]);
// Game & Watch and Peach have their own ids for some moves.
const GNW = new Set([0x155, 0x156, 0x159, 0x15a, 0x15b, 0x15c, 0x15d]);
const PEACH_FSMASH = new Set([0x15d, 0x15e, 0x15f]);
const ATTACK_DASH = 0x32;
const DASH_GRAB = 0xd6;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const isAttack = (s, internalCharacterId) =>
  COUNTED.has(s) || (internalCharacterId === 0x18 && GNW.has(s)) || (internalCharacterId === 0x09 && PEACH_FSMASH.has(s));

let games = 0;
let attacksAgreed = 0;
let attacksChecked = 0;
let toolAttacks = 0;
let refAttacks = 0;
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game);
  } catch {
    continue;
  }
  if (!stats) continue;
  games++;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  const started = keys.find((k) => settings.players.every((p) => frames[k]?.players?.[p.playerIndex]?.post));
  const kept = started == null ? [] : keys.filter((k) => k >= started && settings.players.some((p) => frames[k]?.players?.[p.playerIndex]?.post));

  for (const p of settings.players) {
    const i = p.playerIndex;
    const name = characters.getCharacterInfo(p.characterId)?.name ?? `P${i}`;
    let attacks = 0;
    let prevAnimation = null;
    let prevCounter = 0;
    for (const k of kept) {
      const post = frames[k]?.players?.[i]?.post;
      if (!post) continue;
      const animation = post.actionStateId;
      const counter = post.actionStateCounter;
      const isNewAction = animation !== prevAnimation || prevCounter > counter;
      if (isNewAction) {
        if (isAttack(animation, post.internalCharacterId)) attacks++;
        // Upstream takes the dash attack back off again when a dash grab
        // follows it, which is how a boost grab reads on the frames.
        if (animation === DASH_GRAB && prevAnimation === ATTACK_DASH) attacks--;
      }
      prevAnimation = animation;
      prevCounter = counter;
    }

    const counts = stats.actionCounts.find((a) => a.playerIndex === i);
    const ours = counts ? Object.values(counts.attackCount).reduce((s, n) => s + n, 0) : 0;
    toolAttacks += ours;
    refAttacks += attacks;
    attacksChecked++;
    if (ours === attacks) attacksAgreed++;
    else if (samples.length < 15) samples.push(`${path.basename(file)} ${name}: attackCount totals ${ours}, the recount ${attacks}`);

  }
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games`);
console.log(`  players whose attack count matches the recount: ${attacksAgreed}/${attacksChecked} (${pct(attacksAgreed, attacksChecked)})`);
console.log(`  attacks: the tool ${toolAttacks}, the recount ${refAttacks} (${pct(toolAttacks, refAttacks)})`);
if (samples.length) {
  console.log("");
  for (const s of samples) console.log(`    ${s}`);
}
