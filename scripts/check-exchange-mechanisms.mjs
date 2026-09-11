// Test the two mechanisms behind the "credited attacker is already in
// hitstun" errors, across every such case.
//
// The timelines show one shape over and over: on the same frame, the real
// attacker A's move hits the victim V while a third player G's move hits A,
// and move timing credits G. Two things could explain that:
//
//   1. A is invisible. The replay stores each player's end-of-frame state,
//      so if A's hitbox connected on the frame A got hit, A is already shown
//      in a damage animation and may never appear on an active frame. Tested
//      by projecting A's last pre-hit state one frame forward: counter + 1
//      landing on a real hit window means A's move was active on the tick.
//   2. G is spent. G's swing already connected with V earlier in the same
//      activation, still inside the same hit window, so that hitbox has
//      already hit V once. What move timing sees is G's hitbox still out —
//      and on the tick it connected with A, not V.
//
// The last section estimates what each fix would do to these cases, using
// only {G, A} as candidates. It says nothing about precision on hits the
// resolver currently gets right; only the accuracy harness can.
//
// Usage: node scripts/check-exchange-mechanisms.mjs [errors.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows, getMoveDamageRange } from "../src/framedata.mjs";

const ROOT = "D:/Slippi/doubles";
const ERRORS = process.argv[2] ?? new URL("../move-timing-errors.json", import.meta.url);

// Mirrors of the move-timing constants in src/resolveAttacker.mjs.
const RADIUS = 30;
const LOOKBACK = 4;
const DAMAGE_FLOOR = 0.25;
const DAMAGE_CEILING = 1.15;
// How far back to look for G's same swing having already hit V.
const WINDOW = 20;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const indexOf = (label) => Number(/^P(\d+)/.exec(label)[1]);

function windowsAt(charName, stateId, counter) {
  return getMoveHitFrameWindows(charName, stateId).filter(({ totalFrames, start, end }) => {
    const f = counter % totalFrames;
    return f >= start && f <= end;
  });
}

function damageFits(charName, stateId, dmg) {
  const range = getMoveDamageRange(charName, stateId);
  return !range || (dmg >= range.min * DAMAGE_FLOOR && dmg <= range.max * DAMAGE_CEILING);
}

function examine(g, c) {
  const k = c.frame;
  const V = indexOf(c.victim);
  const G = indexOf(c.guess);
  const A = indexOf(c.truth);
  const P = (f, i) => g.frames[f]?.players?.[i]?.post;
  const name = (i) => g.char.get(i);
  const vNow = P(k, V);
  const near = (i) => {
    const p = P(k, i);
    return !!p && Math.hypot(p.positionX - vNow.positionX, p.positionY - vNow.positionY) <= RADIUS;
  };
  // What move timing can see of player i: the latest lookback frame on
  // which they sit on a real hit window with a damage-compatible move.
  const match = (i) => {
    if (!near(i)) return null;
    for (let j = 0; j <= LOOKBACK; j++) {
      const p = P(k - j, i);
      if (!p) continue;
      if (windowsAt(name(i), p.actionStateId, p.actionStateCounter).length && damageFits(name(i), p.actionStateId, c.dmg)) {
        return { frame: k - j, state: p.actionStateId, counter: p.actionStateCounter };
      }
    }
    return null;
  };

  const aNow = P(k, A);
  const aPrev = P(k - 1, A);
  const aHitAtK = !!(aNow && aPrev && aNow.percent > aPrev.percent + 1e-6);
  const aHitByG = aHitAtK && aNow.lastHitBy === G;
  const aVisible = !!match(A);
  const aProjected =
    !aVisible &&
    aHitAtK &&
    near(A) &&
    windowsAt(name(A), aPrev.actionStateId, (aPrev.actionStateCounter ?? 0) + 1).length > 0 &&
    damageFits(name(A), aPrev.actionStateId, c.dmg);

  const gm = match(G);
  let spent = null;
  if (gm) {
    for (let f = gm.frame; f > gm.frame - WINDOW; f--) {
      const gp = P(f, G);
      if (!gp || gp.actionStateId !== gm.state) break;
      const gNext = P(f + 1, G);
      // A counter that goes down between f and f+1 means the move was re-entered.
      if (f < gm.frame && gNext && gNext.actionStateId === gm.state && gp.actionStateCounter > gNext.actionStateCounter) break;
      if (f >= k) continue;
      const vp = P(f, V);
      const vPrev = P(f - 1, V);
      if (vp && vPrev && vp.percent > vPrev.percent + 1e-6 && vp.lastHitBy === G) {
        const then = windowsAt(name(G), gp.actionStateId, gp.actionStateCounter);
        const now = windowsAt(name(G), gm.state, gm.counter);
        spent = { framesBefore: k - f, sameWindow: then.some((w) => now.some((x) => x.start === w.start && x.end === w.end)) };
        break;
      }
    }
  }

  const flippedAtK = (i) => {
    const n = P(k, i);
    const p = P(k - 1, i);
    return !!(n && p && n.lastAttackLanded !== p.lastAttackLanded);
  };
  const pick = (cands) => {
    const uniq = [...new Set(cands)];
    if (!uniq.length) return "declines";
    if (uniq.length === 1) return uniq[0] === A ? "A (correct)" : "G (still wrong)";
    const fresh = uniq.filter(flippedAtK);
    if (fresh.length === 1) return fresh[0] === A ? "A (correct)" : "G (still wrong)";
    return "tie, distance decides";
  };
  const base = [G, ...(aVisible ? [A] : [])];
  const projected = [...base, ...(aProjected ? [A] : [])];
  const dropSpent = (cands) => cands.filter((i) => !(i === G && spent?.sameWindow));

  return {
    line:
      `${c.file} f${k}  A=${name(A)} G=${name(G)} V=${name(V)}  ` +
      `A visible:${aVisible ? "y" : "n"} projected:${aProjected ? "y" : "n"} hit-by-G:${aHitByG ? "y" : "n"}  ` +
      `G spent:${spent ? `${spent.framesBefore}f ${spent.sameWindow ? "same window" : "other window"}` : "n"}  ` +
      `flip A:${flippedAtK(A) ? "y" : "n"} G:${flippedAtK(G) ? "y" : "n"}`,
    aVisible,
    aProjected,
    aHitAtK,
    aHitByG,
    gMatched: !!gm,
    spent: spent ? (spent.sameWindow ? "same window" : "different window") : "no",
    outcomes: {
      "as-is": pick(base),
      "+ projection": pick(projected),
      "+ spent exclusion": pick(dropSpent(base)),
      "+ both": pick(dropSpent(projected)),
    },
  };
}

const pathByName = new Map(walk(ROOT).map((f) => [path.basename(f), f]));
const cases = JSON.parse(fs.readFileSync(ERRORS, "utf8")).filter((e) => e.truthSt >= 75 && e.truthSt <= 91);
const byFile = new Map();
for (const c of cases) {
  if (!byFile.has(c.file)) byFile.set(c.file, []);
  byFile.get(c.file).push(c);
}

const results = [];
for (const [file, list] of byFile) {
  const full = pathByName.get(file);
  if (!full) {
    console.log(`replay not found under ${ROOT}: ${file}`);
    continue;
  }
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const g = {
    frames: game.getFrames(),
    char: new Map(settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"])),
  };
  for (const c of list) results.push(examine(g, c));
}

const count = (pred) => results.filter(pred).length;
const n = results.length;
console.log(`cases: ${n}\n`);
console.log(`A hit on the tick frame itself:            ${count((r) => r.aHitAtK)}/${n}`);
console.log(`  ...by the player move timing picked (G):  ${count((r) => r.aHitByG)}/${n}`);
console.log(`G found on a hit window by move timing:     ${count((r) => r.gMatched)}/${n}`);
console.log(`A visible to move timing as-is:             ${count((r) => r.aVisible)}/${n}`);
console.log(`A visible only by projecting one frame on:  ${count((r) => r.aProjected)}/${n}`);
console.log(`G's same swing already hit V:               same window ${count((r) => r.spent === "same window")}, different window ${count((r) => r.spent === "different window")}, no ${count((r) => r.spent === "no")}`);

console.log("\nestimated outcome on these cases (candidates limited to G and A):");
for (const variant of Object.keys(results[0]?.outcomes ?? {})) {
  const tally = new Map();
  for (const r of results) tally.set(r.outcomes[variant], (tally.get(r.outcomes[variant]) || 0) + 1);
  console.log(`  ${variant.padEnd(18)} ${[...tally.entries()].sort((a, b) => b[1] - a[1]).map(([o, c]) => `${o}: ${c}`).join("   ")}`);
}

console.log("\nper case:");
for (const r of results) console.log(`  ${r.line}`);
