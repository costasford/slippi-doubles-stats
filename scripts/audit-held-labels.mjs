// Does the game's own attribution hold up where a victim is held?
//
// The accuracy harness treats a valid lastHitBy as the truth. This checks
// that assumption where it looked weakest: labelled hits on a held victim
// that the game credits to the player holding them. For each, it sorts the
// hit by what the frame data says about it:
//   - the holder could have dealt it: a throw, or a pummel on its hit frames
//     whose damage fits;
//   - nobody else was on an active hit frame within reach;
//   - exactly one other player was, with a move whose damage fits;
//   - two or more others were;
// and records what the resolver answers with the label hidden.
//
// Over the first 400 replays it finds 302 such hits, 103 of them with the
// holder's own hitbox nowhere in play. scripts/probe-held-hits.mjs shows what
// those are: Melee's grab release. When a player holding someone takes
// knockback, the game hits the held player with the holder's own release
// hitbox and credits the holder (ftCo_800DCFD4 in the decomp). So those
// labels are right, and where the resolver names whoever hit the holder —
// as at 1:47 into Game_20221121T212933.slp, first taken for Mario's back air
// hitting both players — it is the resolver that is wrong.
//
// Usage: node scripts/audit-held-labels.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import framedata from "../src/data/framedata.json" with { type: "json" };
import { getMoveHitFrameWindows, getMoveDamageRange, getPummelHitFrame } from "../src/framedata.mjs";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
// Same ranges and tolerances as src/resolveAttacker.mjs.
const HELD = [223, 232];
const GRABBING = [212, 222];
const THROWING = [219, 222];
const PUMMEL = 217;
const REACH = 30;
const LOOKBACK = 4;
const DAMAGE_FLOOR = 0.25;
const DAMAGE_CEILING = 1.15;
const INVALID_SENTINEL = 6;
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

function onHitFrame(name, post) {
  return getMoveHitFrameWindows(name, post.actionStateId).some(({ totalFrames, start, end }) => {
    const f = post.actionStateCounter % totalFrames;
    return f >= start && f <= end;
  });
}

const fits = (range, dmg) => !range || (dmg >= range.min * DAMAGE_FLOOR && dmg <= range.max * DAMAGE_CEILING);

// The pummel's own damage, from the same vendored data getPummelHitFrame reads.
function pummelDamageRange(characterName) {
  const moves = framedata[characterName === "Ice Climbers" ? "Popo" : characterName];
  const damages = (moves?.pummel?.hitboxes ?? []).map((h) => h?.damage).filter((d) => typeof d === "number");
  return damages.length ? { min: Math.min(...damages), max: Math.max(...damages) } : null;
}

const playback = (k) => {
  const s = (k + 123) / 60;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};

const HOLDER = "the holder could have dealt it (throwing, or a pummel on its hit frames whose damage fits)";
const NOBODY = "nobody else on an active hit frame within reach";
const ONE = "exactly one other player on an active hit frame within reach";
const SEVERAL = "two or more others on an active hit frame within reach";
const tally = new Map([HOLDER, NOBODY, ONE, SEVERAL].map((b) => [b, new Map()]));
const record = (bucket, outcome) => tally.get(bucket).set(outcome, (tally.get(bucket).get(outcome) || 0) + 1);
let labelled = 0;
let heldByHolder = 0;
const listed = [];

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
      const po = f.players[v]?.post;
      const before = prev.players[v]?.post;
      if (!po || !before) continue;
      const dmg = calcDamageTaken(po, before);
      if (!dmg) continue;
      const st = po.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      labelled++;

      const victimBefore = P(k - 1, v);
      const holderBefore = P(k - 1, truth);
      if (!inRange(victimBefore.actionStateId, HELD) || !inRange(holderBefore.actionStateId, GRABBING)) continue;
      heldByHolder++;

      const pummel = getPummelHitFrame(name(truth));
      const pummelDamage = pummelDamageRange(name(truth));
      let holderCould = false;
      for (let j = 0; j <= LOOKBACK; j++) {
        const g = P(k - j, truth);
        if (!g) continue;
        if (inRange(g.actionStateId, THROWING)) holderCould = true;
        if (g.actionStateId === PUMMEL && fits(pummelDamage, dmg)) {
          if (!pummel) holderCould = true;
          else {
            const loop = g.actionStateCounter % pummel.totalFrames;
            if (loop >= pummel.start && loop <= pummel.end) holderCould = true;
          }
        }
      }

      const vNow = P(k, v);
      const mid = idxs.filter((t) => {
        if (t === v || t === truth) return false;
        const tp = P(k, t);
        if (Math.hypot(tp.positionX - vNow.positionX, tp.positionY - vNow.positionY) > REACH) return false;
        for (let j = 0; j <= LOOKBACK; j++) {
          const past = P(k - j, t);
          if (past && onHitFrame(name(t), past) && fits(getMoveDamageRange(name(t), past.actionStateId), dmg)) return true;
        }
        return false;
      });
      const bucket = holderCould ? HOLDER : mid.length === 0 ? NOBODY : mid.length === 1 ? ONE : SEVERAL;

      po.lastHitBy = INVALID_SENTINEL;
      let got = null;
      try {
        got = resolveAttacker(f, v, idxs, cbi, frames, k);
      } finally {
        po.lastHitBy = truth;
      }
      const outcome = !got
        ? "unresolved"
        : got.index === truth
          ? "agrees with the game's label"
          : bucket === ONE && got.index === mid[0]
            ? "names the one player mid-hit"
            : "names another player";
      record(bucket, outcome);
      if (bucket === ONE || (got && got.index !== truth)) {
        listed.push(
          `[${bucket === ONE ? "one mid-hit" : bucket === NOBODY ? "nobody mid-hit" : bucket === SEVERAL ? "several mid-hit" : "holder could"}] ` +
            `${path.basename(file)} f${k} (${playback(k)} into playback)  victim P${v} ${name(v)} +${dmg.toFixed(2)}  ` +
            `game credits P${truth} ${name(truth)} (holding, state ${holderBefore.actionStateId})  ` +
            `mid-hit: ${mid.map((t) => `P${t} ${name(t)} (state ${P(k, t).actionStateId})`).join(", ") || "none"}  ` +
            `resolver: ${got ? `P${got.index} ${name(got.index)} via ${got.method}` : "unresolved"}`,
        );
      }
    }
  }
}

console.log(`labelled hits: ${labelled}`);
console.log(`victim held when the damage landed, and the game credits the player holding them: ${heldByHolder}`);
for (const [bucket, outcomes] of tally) {
  const n = [...outcomes.values()].reduce((a, b) => a + b, 0);
  console.log(`  ${String(n).padStart(5)}  ${bucket}`);
  for (const [outcome, c] of [...outcomes].sort((a, b) => b[1] - a[1])) console.log(`           ${String(c).padStart(5)}  resolver ${outcome}`);
}
console.log("\nevery 'one mid-hit' case, and every case where the resolver disagrees with the label:");
for (const line of listed) console.log(`  ${line}`);
