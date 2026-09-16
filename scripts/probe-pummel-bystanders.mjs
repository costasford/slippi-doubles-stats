// Can a pummel hit anyone but the player being held?
//
// A player pummeling (CatchAttack) freezes when the pummel lands on the player
// they hold. In doubles that freeze can come on the same frame as somebody
// else nearby taking a hit, and the rules that read a fresh freeze as "this
// player's hitbox connected" — resolveViaAttackerFreeze, and the third-party
// guard in releaseDamageOnly (src/resolveAttacker.mjs) — then take the
// pummeler for a suspect. Setting pummelers aside there is only safe if a
// pummel never lands on a bystander. For every labelled hit this records
// whether the player the game credits was pummeling on that frame or the one
// before, and if so whether the victim was being held; and for every fresh
// freeze of a pummeler, whether anybody else within 30 units took a labelled
// hit on that frame, and who the game credited for it. Every case is printed.
//
// Usage: node scripts/probe-pummel-bystanders.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 400);
const PUMMEL = 217; // CatchAttack
const HELD = [223, 232]; // CapturePulledHi..CaptureFoot: HELD_RANGE in src/resolveAttacker.mjs
const RADIUS = 30; // MOVE_HIT_FRAME_RADIUS, the freeze rule's reach
const isHeld = (state) => state >= HELD[0] && state <= HELD[1];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
// Hitlag that started on this frame, rather than hitlag left over and counting down.
const fresh = (now, before) => now.hitlagRemaining > 0 && now.hitlagRemaining !== before.hitlagRemaining - 1;

const tally = { labelled: 0, byPummeler: 0, byPummelerHeld: 0, byPummelerBystander: 0, pummelFreezes: 0, heldHit: 0, heldCreditedToHolder: 0, bystanderHit: 0, bystanderCreditedToPummeler: 0 };
const bystanderCredits = []; // labelled hits on a player nobody held, credited to a pummeler
const sameFrame = []; // labelled hits within reach of a pummeler freezing on that frame
let games = 0;

for (const file of walk(root).slice(FROM, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const who = (i) => `P${i} ${characters.getCharacterInfo(cbi.get(i))?.name ?? "?"}`;
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  for (const k of Object.keys(frames).map(Number)) {
    for (const v of idxs) {
      const now = P(k, v);
      const before = P(k - 1, v);
      if (!now || !before) continue;
      const dmg = now.percent - before.percent;
      if (!(dmg > 0.001)) continue;
      const truth = now.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      tally.labelled++;
      const at = P(k, truth);
      const atBefore = P(k - 1, truth);
      if (!at || !atBefore || (at.actionStateId !== PUMMEL && atBefore.actionStateId !== PUMMEL)) continue;
      tally.byPummeler++;
      if (isHeld(before.actionStateId) || isHeld(now.actionStateId)) {
        tally.byPummelerHeld++;
        continue;
      }
      tally.byPummelerBystander++;
      bystanderCredits.push(`${base} f${k}  victim ${who(v)} st=${before.actionStateId}->${now.actionStateId} dmg=${dmg.toFixed(2)} hl=${now.hitlagRemaining}  credited ${who(truth)} st=${atBefore.actionStateId}->${at.actionStateId} hl=${at.hitlagRemaining} dist=${Math.hypot(now.positionX - at.positionX, now.positionY - at.positionY).toFixed(1)}`);
    }
    for (const p of idxs) {
      const at = P(k, p);
      const atBefore = P(k - 1, p);
      if (!at || !atBefore || at.hitlagRemaining == null || atBefore.hitlagRemaining == null) continue;
      if (at.actionStateId !== PUMMEL || !fresh(at, atBefore) || at.percent - atBefore.percent > 0.001) continue;
      tally.pummelFreezes++;
      for (const v of idxs) {
        if (v === p) continue;
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before || !(now.percent - before.percent > 0.001)) continue;
        if (isHeld(before.actionStateId)) {
          tally.heldHit++;
          if (now.lastHitBy === p) tally.heldCreditedToHolder++;
          continue;
        }
        const dist = Math.hypot(now.positionX - at.positionX, now.positionY - at.positionY);
        const truth = now.lastHitBy;
        if (dist > RADIUS || truth == null || !idxs.includes(truth) || truth === v) continue;
        tally.bystanderHit++;
        if (truth === p) tally.bystanderCreditedToPummeler++;
        sameFrame.push(`${base} f${k}  pummeler ${who(p)} hl=${at.hitlagRemaining}  victim ${who(v)} st=${before.actionStateId}->${now.actionStateId} dmg=${(now.percent - before.percent).toFixed(2)} hl=${now.hitlagRemaining} dist=${dist.toFixed(1)}  credited ${truth === p ? "THE PUMMELER" : who(truth)}`);
      }
    }
  }
}

console.log(`replays ${FROM + 1}-${LIMIT} of ${root}: ${games} games with 3+ players\n`);
console.log(`labelled hits: ${tally.labelled}`);
console.log(`  credited to a player pummeling on that frame or the one before: ${tally.byPummeler}`);
console.log(`    victim being held: ${tally.byPummelerHeld}`);
console.log(`    victim held by nobody: ${tally.byPummelerBystander}`);
console.log(`pummelers freezing fresh, unhit: ${tally.pummelFreezes}`);
console.log(`  held player took damage on that frame: ${tally.heldHit} (lastHitBy the holder in ${tally.heldCreditedToHolder})`);
console.log(`  labelled hit on somebody else within ${RADIUS} units on that frame: ${tally.bystanderHit}, credited to the pummeler in ${tally.bystanderCreditedToPummeler}`);
console.log(`\nhits on a player nobody held, credited to a pummeler (${bystanderCredits.length}):`);
for (const line of bystanderCredits) console.log(`  ${line}`);
console.log(`\nlabelled hits within ${RADIUS} units of a pummeler freezing on that frame (${sameFrame.length}):`);
for (const line of sameFrame) console.log(`  ${line}`);
