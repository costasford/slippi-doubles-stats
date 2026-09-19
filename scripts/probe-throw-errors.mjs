// What happens when the game credits a hit to someone mid-throw?
//
// Over the first 400 replays, the game's credited attacker was in a throw
// state (219-222: forward, back, up and down throw) for more of move
// timing's wrong answers than any other state. A throw deals damage in two
// ways: the thrown player takes the throw's damage when released, and some
// throws also swing real hitboxes that can catch a bystander (Fox's forward
// throw fires lasers; Jigglypuff's down throw is a hitbox). This sorts every
// labelled hit the game credits to a player who was mid-throw on the damage
// frame or the frame before by what the victim was doing — being thrown,
// held, or neither — and by whether the resolver, with the label hidden, gets
// it right, gets it wrong or leaves it open, and lists every miss with the
// throw's own hitbox windows and damage, who was being thrown, and what the
// resolver answered instead.
//
// Usage: node scripts/probe-throw-errors.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows, getMoveDamageRange } from "../src/framedata.mjs";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const INVALID_SENTINEL = 6;
const THROWS = { 219: "fthrow", 220: "bthrow", 221: "uthrow", 222: "dthrow" };
const THROWN = [239, 242];
const HELD = [223, 232];
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const playback = (k) => {
  const s = (k + 123) / 60;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};

const tally = new Map(); // "category | outcome" -> count
const byThrow = new Map(); // "Character throw | category" -> { right, wrong, open }
const misses = [];

for (const file of walk(root).slice(0, LIMIT)) {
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
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  for (const k of keys) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    // Each victim on their own frames: an all-ports rule here would throw
    // away every hit landed while anybody was waiting to respawn, which is
    // what it used to do — see scripts/validate-instance-truth.mjs.
    for (const v of idxs) {
      const po = P(k, v);
      const pp = P(k - 1, v);
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      if (!(isDamaged(po.actionStateId) || isGrabbed(po.actionStateId) || isCommandGrabbed(po.actionStateId))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const tNow = P(k, truth);
      const tBefore = P(k - 1, truth);
      const throwState = THROWS[tNow.actionStateId] ? tNow.actionStateId : THROWS[tBefore.actionStateId] ? tBefore.actionStateId : null;
      if (throwState === null) continue;

      const category = inRange(pp.actionStateId, THROWN) || inRange(po.actionStateId, THROWN) ? "the thrown player" : inRange(pp.actionStateId, HELD) ? "a held player" : "a bystander";
      po.lastHitBy = INVALID_SENTINEL;
      let got = null;
      try {
        got = resolveAttacker(f, v, idxs, cbi, frames, k);
      } finally {
        po.lastHitBy = truth;
      }
      const outcome = !got ? "open" : got.index === truth ? "right" : "wrong";
      const tkey = `${category} | ${outcome}`;
      tally.set(tkey, (tally.get(tkey) || 0) + 1);
      const bkey = `${name(truth)} ${THROWS[throwState]} | ${category}`;
      if (!byThrow.has(bkey)) byThrow.set(bkey, { right: 0, wrong: 0, open: 0 });
      byThrow.get(bkey)[outcome]++;
      if (outcome === "right") continue;

      // Who the thrower was throwing: a player in a thrown state beside them.
      const thrown = idxs.filter((i) => i !== truth && (inRange(P(k - 1, i).actionStateId, THROWN) || inRange(P(k, i).actionStateId, THROWN)));
      const windows = getMoveHitFrameWindows(name(truth), throwState).map((w) => `${w.start}-${w.end}`).join(",") || "none";
      const range = getMoveDamageRange(name(truth), throwState);
      const dist = (i) => Math.hypot(P(k, i).positionX - po.positionX, P(k, i).positionY - po.positionY).toFixed(1);
      const answer = got ? `P${got.index} ${name(got.index)} via ${got.method} (state ${P(k, got.index).actionStateId}, ${dist(got.index)} away)` : "open";
      misses.push(
        `${path.basename(file)} f${k} (${playback(k)})  victim P${v} ${name(v)} ${pp.actionStateId} -> ${po.actionStateId} +${dmg.toFixed(2)} [${category}]\n` +
          `      game credits P${truth} ${name(truth)} ${THROWS[throwState]} (state ${tBefore.actionStateId}/c${tBefore.actionStateCounter.toFixed(0)} -> ${tNow.actionStateId}/c${tNow.actionStateCounter.toFixed(0)}, ${dist(truth)} away); throw hit windows ${windows}${range ? `, damage ${range.min}-${range.max}` : ""}\n` +
          `      being thrown: ${thrown.map((i) => `P${i} ${name(i)} (${P(k, i).actionStateId})`).join(", ") || "nobody"}   resolver: ${answer}`,
      );
    }
  }
}

console.log("hits the game credits to a player mid-throw, by what the victim was doing and how the resolver does:");
for (const [key, n] of [...tally].sort()) console.log(`  ${String(n).padStart(5)}  ${key}`);
console.log("\nby thrower and throw (right / wrong / open):");
for (const [key, c] of [...byThrow].sort((a, b) => b[1].wrong + b[1].open - (a[1].wrong + a[1].open))) {
  console.log(`  ${key.padEnd(45)} ${String(c.right).padStart(4)} / ${String(c.wrong).padStart(3)} / ${String(c.open).padStart(3)}`);
}
console.log(`\nevery miss (${misses.length}):`);
for (const m of misses) console.log(`  ${m}`);
