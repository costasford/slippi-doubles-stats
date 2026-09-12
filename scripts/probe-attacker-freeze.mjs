// Does the attacker freeze too?
//
// When a hitbox connects, Melee freezes the fighter who owns it as well as
// the one it hit — both sit in hitlag for the same few frames — and replays
// from Slippi 3.8.0 on record that as post.hitlagRemaining. A fresh freeze on
// a player who wasn't hit themselves on that frame means their own hitbox
// just connected with somebody. This checks how well that picks out the
// player the game credits: for every labelled hit, was the credited attacker
// frozen fresh on the damage frame, and who else was?
//
// Usage: node scripts/probe-attacker-freeze.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 400);
const REACH = 30;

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
function freshHitlag(now, before) {
  if (!now || now.hitlagRemaining == null || now.hitlagRemaining <= 0) return false;
  return !(before && before.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1);
}

const tally = new Map();
const bump = (key, n = 1) => tally.set(key, (tally.get(key) || 0) + n);
const unfrozenTruth = new Map(); // "Character state" -> count, when the credited attacker didn't freeze
const frozenBystanders = new Map(); // "Character state" -> count, frozen non-attackers within reach
const examples = [];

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
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    // Who froze fresh on this frame without being hit themselves: their own
    // hitbox (or their Nana's) connected with something.
    const froze = new Map();
    for (const j of idxs) {
      const now = f.players[j]?.post;
      const before = prev.players[j]?.post;
      if (!now || !before) continue;
      const hit = now.percent > before.percent;
      const leader = freshHitlag(now, before);
      const nana = freshHitlag(f.followers?.[j]?.post, prev.followers?.[j]?.post);
      froze.set(j, { hit, fresh: leader || nana, clean: (leader || nana) && !hit });
    }
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp || !(po.percent > pp.percent + 0.001)) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      if (po.hitlagRemaining == null) {
        bump("no hitlag recorded (pre-3.8.0 replay)");
        continue;
      }
      bump("labelled hits");
      const victimFroze = freshHitlag(po, pp);
      const side = victimFroze ? "victim froze" : "victim didn't freeze";
      bump(side);
      const t = froze.get(truth);
      const tp = f.players[truth]?.post;
      const truthState = `${nameOf(truth)} ${tp?.actionStateId}`;
      if (t?.clean) bump(`${side}: attacker froze, not hit`);
      else if (t?.fresh) bump(`${side}: attacker froze but was hit too`);
      else {
        bump(`${side}: attacker didn't freeze`);
        if (victimFroze) unfrozenTruth.set(truthState, (unfrozenTruth.get(truthState) || 0) + 1);
      }
      // Anyone else frozen clean, and near enough to have been the one.
      const near = idxs.filter((j) => {
        if (j === v || j === truth || !froze.get(j)?.clean) return false;
        const p = f.players[j].post;
        return Math.hypot(p.positionX - po.positionX, p.positionY - po.positionY) <= REACH;
      });
      if (victimFroze && t?.clean) bump(`victim froze, attacker froze clean: ${near.length ? "someone else also froze clean in reach" : "nobody else froze clean in reach"}`);
      if (victimFroze && !t?.fresh) bump(`victim froze, attacker didn't: ${near.length ? "someone else froze clean in reach" : "nobody froze clean in reach"}`);
      for (const j of near) {
        const key = `${nameOf(j)} ${f.players[j].post.actionStateId}`;
        frozenBystanders.set(key, (frozenBystanders.get(key) || 0) + 1);
        if (examples.length < 40) examples.push(`${path.basename(file)} f${k} victim P${v} ${nameOf(v)} dmg=${(po.percent - pp.percent).toFixed(2)} truth P${truth} ${truthState} (froze: ${t?.clean ? "clean" : t?.fresh ? "hit" : "no"})  also frozen P${j} ${key}`);
      }
    }
  }
}

console.log(`replays ${FROM + 1}-${LIMIT} of ${root}\n`);
for (const [key, n] of [...tally].sort()) console.log(`${String(n).padStart(7)}  ${key}`);
const top = (m, n = 25) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
console.log("\nvictim froze but the credited attacker didn't — attacker's state:");
for (const [key, n] of top(unfrozenTruth)) console.log(`${String(n).padStart(7)}  ${key}`);
console.log("\nsomeone other than the credited attacker frozen clean within reach — their state:");
for (const [key, n] of top(frozenBystanders)) console.log(`${String(n).padStart(7)}  ${key}`);
console.log("\nexamples:");
for (const line of examples) console.log(`  ${line}`);
