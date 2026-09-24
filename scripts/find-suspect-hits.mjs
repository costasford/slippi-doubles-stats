// Find hits worth a second look, on replays with no ground truth.
//
// scripts/check-consistency.mjs scores the frame-consistency checks as error
// detectors, and can only do that where the attack-instance record says who
// was right — Slippi 3.16.0 and later, which is 1,203 of the 5,362 replays in
// one collection. This runs the sharpest of those checks with no scoring at
// all, so it works on the other 4,159, where nothing has ever been able to
// tell a right answer from a wrong one.
//
// The check: the player credited with a hit shows no sign on their own frame
// of having landed anything, while somebody else's frame says they did and no
// hit on that frame was credited to them. Measured on the held-out games it
// flags 0.40% of hits and catches 32% of the errors in them, which is 81 times
// likelier to be wrong than a hit picked at random.
//
// What it cannot do is tell you an answer is wrong — 99% of what it flags is
// correct, because the resolver is right 99.96% of the time and anything
// flagging one hit in 250 is mostly flagging good ones. It narrows an
// unsearchable pile to a readable one. Read them with
// .cache/resolve-one.mjs or .cache/timeline.mjs.
//
// One exclusion matters. A fighter already working on one player records
// nothing when they hit another — ftColl_800763C0 writes lastAttackLanded and
// the combo counter only when the victim is the combo victim they already had
// — so silence from a player with a live combo count is not evidence. Those
// are skipped rather than flagged, which is the difference between a pile
// worth reading and a pile of the same case over and over.
//
// Usage: node scripts/find-suspect-hits.mjs <folder> [--from N] [--limit N] [--out file.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";
import { isBeingHit } from "../src/doublesFlinchless.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const outIndex = process.argv.indexOf("--out");
const OUT = outIndex !== -1 ? process.argv[outIndex + 1] : "suspect-hits.json";
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const WINDOW = 1;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

/** Did this player's own frame say they connected with something? */
function landed(frames, frameNumber, playerIndex) {
  for (let k = frameNumber - WINDOW; k <= frameNumber + WINDOW; k++) {
    const now = frames[k]?.players?.[playerIndex]?.post;
    const before = frames[k - 1]?.players?.[playerIndex]?.post;
    if (!now || !before) continue;
    const tookDamage = calcDamageTaken(now, before) > 0;
    if (now.lastAttackLanded !== before.lastAttackLanded && now.lastAttackLanded) return true;
    if (!tookDamage && (now.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0)) return true;
    if ((now.currentComboCount ?? 0) > (before.currentComboCount ?? 0)) return true;
  }
  return false;
}

let games = 0;
let hits = 0;
let flagged = 0;
let skippedMidCombo = 0;
const byMethod = new Map();
const allMethods = new Map();
let reconstructed = 0;
const suspects = [];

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
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(charByIdx.get(i))?.name ?? `P${i}`;

  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;

    const frameHits = [];
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      const dmg = calcDamageTaken(post, prevPost);
      if (!(dmg > 0)) continue;
      if (!isBeingHit(post.actionStateId) && isMagnifyingGlassTick(post, prevPost, { frames, frameNumber: k, playerIndex: v })) continue;
      const answer = resolveAttacker(f, v, idxs, charByIdx, frames, k);
      if (!answer) continue;
      frameHits.push({ victim: v, dmg, index: answer.index, method: answer.method });
      allMethods.set(answer.method, (allMethods.get(answer.method) ?? 0) + 1);
      // Hits the game named itself need no second look; the reconstructed
      // ones are the whole reason this exists.
      if (answer.method !== "raw" && answer.method !== "trivial-singles" && answer.method !== "instance" && answer.method !== "self") reconstructed++;
    }
    if (!frameHits.length) continue;
    hits += frameHits.length;

    const credited = new Set(frameHits.map((h) => h.index));
    const free = (i) => !credited.has(i) && !frameHits.some((h) => h.victim === i);
    const unused = idxs.filter((i) => free(i) && landed(frames, k, i));

    for (const h of frameHits) {
      if (landed(frames, k, h.index)) continue;
      if (!unused.length) continue;
      // Somebody mid-combo on a third player can be the real attacker with
      // the evidence switched off, so this is not a discrepancy.
      const hidden = idxs.some((i) => i !== h.victim && !unused.includes(i) && (f.players[i]?.post?.currentComboCount ?? 0) > 0);
      if (hidden) {
        skippedMidCombo++;
        continue;
      }
      flagged++;
      byMethod.set(h.method, (byMethod.get(h.method) ?? 0) + 1);
      suspects.push({
        file: base,
        frame: k,
        victim: h.victim,
        victimChar: nameOf(h.victim),
        damage: Number(h.dmg.toFixed(2)),
        credited: h.index,
        creditedChar: nameOf(h.index),
        method: h.method,
        unusedSignatures: unused.map((i) => ({ index: i, character: nameOf(i) })),
      });
    }
  }
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games, ${hits} hits resolved`);
console.log(`  flagged for a second look: ${flagged} (${pct(flagged, hits)} of hits)`);
console.log(`  set aside because somebody mid-combo could be the unseen attacker: ${skippedMidCombo}`);
console.log(`  hits the rules had to reconstruct (the population this is for): ${reconstructed} (${pct(reconstructed, hits)})`);
console.log(`
  how every hit was answered:`);
for (const [method, n] of [...allMethods].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`    ${method.padEnd(20)} ${String(n).padStart(6)}  ${pct(n, hits)}`);
console.log(`\n  the rule that answered the flagged hits:`);
for (const [method, n] of [...byMethod].sort((a, b) => b[1] - a[1])) console.log(`    ${method.padEnd(20)} ${n}`);
fs.writeFileSync(OUT, JSON.stringify(suspects, null, 2), "utf8");
console.log(`\n  ${suspects.length} written to ${OUT}`);
