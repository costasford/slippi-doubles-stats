// Does damage wait out the victim's hitlag?
//
// A hit usually lands its damage on the frame it connects, the frame the
// victim's hitlag starts. But some damage arrives with no fresh hitlag of its
// own, on the frame a victim's hitlag runs out: a Sheik forward tilt froze a
// Luigi for 4 frames without moving his percent, and the 3.29% came on the
// frame he thawed. For every labelled hit that lands without fresh hitlag,
// this finds the frame the victim's current (or just-finished) hitlag started
// and records whether that frame carried damage of its own, whether the game
// credited the same player there as for this hit, whether that player froze
// fresh there (their own hitbox connecting), and whether the victim was still
// frozen from an earlier hit when that one landed.
//
// Usage: node scripts/probe-deferred-damage.mjs <folder> [--from N] [--limit N]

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

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
const counting = (now, before) => now.hitlagRemaining === before.hitlagRemaining - 1;

const tallies = new Map();
const examples = new Map();
const ratios = new Map(); // class -> damage here / damage on the start frame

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
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  for (const k of Object.keys(frames).map(Number)) {
    for (const v of idxs) {
      const now = P(k, v);
      const before = P(k - 1, v);
      if (!now || !before || now.hitlagRemaining == null || before.hitlagRemaining == null) continue;
      const dmg = now.percent - before.percent;
      if (!(dmg > 0.001)) continue;
      const truth = now.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      if (now.hitlagRemaining !== 0 && !counting(now, before)) {
        bump(tallies, "fresh hitlag on the damage frame (an ordinary hit)");
        continue;
      }
      if (now.hitlagRemaining === 0 && before.hitlagRemaining === 0) {
        bump(tallies, "no hitlag on either frame");
        continue;
      }
      const kind = now.hitlagRemaining === 0 ? "hitlag ran out on this frame" : "hitlag still counting down";
      // Walk back to where this stretch of hitlag started.
      let s = k - 1;
      while (s > 1) {
        const at = P(s, v);
        const prior = P(s - 1, v);
        if (!at || !prior || at.hitlagRemaining == null || prior.hitlagRemaining == null) break;
        if (at.hitlagRemaining > 0 && counting(at, prior)) {
          s--;
          continue;
        }
        break;
      }
      const start = P(s, v);
      const startBefore = P(s - 1, v);
      if (!start || !startBefore) continue;
      const startDmg = start.percent - startBefore.percent;
      const same = start.lastHitBy === truth;
      const hitter = P(s, truth);
      const hitterBefore = P(s - 1, truth);
      const hitterFroze = !!hitter && !!hitterBefore && hitter.hitlagRemaining > 0 && !counting(hitter, hitterBefore) && hitter.percent === hitterBefore.percent;
      const frozenWhenHit = startBefore.hitlagRemaining > 0;
      const key = `${kind} | start frame ${startDmg > 0.001 ? "had damage" : "had no damage"} | ${same ? "same credit" : "different credit"} | hitter ${hitterFroze ? "froze there" : "did not freeze there"}${frozenWhenHit ? " | victim still frozen when it landed" : ""}`;
      bump(tallies, key);
      if (startDmg > 0.001) {
        const r = (dmg / startDmg).toFixed(2);
        if (!ratios.has(key)) ratios.set(key, new Map());
        bump(ratios.get(key), r);
      }
      if (!examples.has(key)) examples.set(key, []);
      const list = examples.get(key);
      if (list.length < 12) {
        list.push(
          `${path.basename(file)} f${k}  ${name(v)} +${dmg.toFixed(2)} hitlag ${before.hitlagRemaining}->${now.hitlagRemaining}  started f${s} (+${startDmg.toFixed(2)}, hitlag ${startBefore.hitlagRemaining}->${start.hitlagRemaining}, credit P${start.lastHitBy})` +
            `  truth P${truth} ${name(truth)} st=${P(k, truth)?.actionStateId} (st=${hitter?.actionStateId} at start, hitlag ${hitterBefore?.hitlagRemaining}->${hitter?.hitlagRemaining})`,
        );
      }
    }
  }
}

const total = [...tallies.values()].reduce((a, b) => a + b, 0);
console.log(`replays ${FROM + 1}-${LIMIT}: ${total} labelled hits\n`);
for (const [key, n] of [...tallies].sort((a, b) => b[1] - a[1])) {
  console.log(`${String(n).padStart(7)}  ${key}`);
  const r = ratios.get(key);
  if (r) console.log(`         damage here / on the start frame: ${[...r].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([x, c]) => `${x} x${c}`).join(", ")}`);
}
for (const [key, list] of examples) {
  console.log(`\n--- ${key} ---`);
  for (const line of list) console.log(`  ${line}`);
}
