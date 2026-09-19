// What happens on the frame a held victim takes damage?
//
// scripts/audit-held-labels.mjs sorts the labelled hits where the victim was
// being held and the game credits the holder. In 103 of them over the first
// 400 replays the holder had no hitbox of their own in play, yet the damage
// was nearly always exactly 6 or 2, whatever the move nearby — which a real
// hit from a Falcon forward smash would not be. This looks at each such
// frame closely: who else took damage on it and who the game credited for
// that, what state the victim went into, and how the damage compares with
// the moves in play. It covers every hit on a held victim, including those
// the game credits to a third party, so the two can be compared.
//
// What it shows over the first 400 replays, with Melee's decomp to explain it:
//   - Holder hit, victim not (102 of the 103): the grab release. The held
//     player is hit by the holder's own release hitbox (the holder's second
//     hitbox slot) and launched, and the hit is credited to the holder
//     (ftCo_800DCFD4). Its damage depends only on who was holding: 6% from
//     every Jigglypuff, Sheik, Peach and Ice Climbers, 2% from every Marth,
//     Fox, Mario, Luigi, Captain Falcon, Falco and Pikachu, give or take a
//     pummel landing on the same frame.
//   - Held player hit by someone other than the holder (331): credited to
//     the hitter, at a fraction of the move's damage — ftcoll.c scales a hit
//     on a held player by a common-data factor (p_ftCommonData->x128), half
//     in these replays.
//     If that halved hit is small and the holder is hit too, the release
//     damage is added on top.
//
// Usage: node scripts/probe-held-hits.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import framedata from "../src/data/framedata.json" with { type: "json" };
import { getMoveHitFrameWindows, getMoveDamageRange, getPummelHitFrame } from "../src/framedata.mjs";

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
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const fits = (range, dmg) => !range || (dmg >= range.min * DAMAGE_FLOOR && dmg <= range.max * DAMAGE_CEILING);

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

const groups = new Map(); // group -> { n, damages: Map, holderAlsoHit, lines }
function group(name) {
  if (!groups.has(name)) groups.set(name, { n: 0, damages: new Map(), holderAlsoHit: 0, holderHitBy: new Map(), victimAfter: new Map(), lines: [] });
  return groups.get(name);
}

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
  const team = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  const who = (i) => `P${i} ${name(i)} [team ${team.get(i) ?? "?"}]`;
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
      if (!inRange(pp.actionStateId, HELD)) continue;

      // The holder: whoever was grabbing just before, nearest the victim.
      const grabbers = idxs
        // Somebody dead and waiting to respawn is nobody's holder.
        .filter((t) => t !== v && P(k - 1, t) && inRange(P(k - 1, t).actionStateId, GRABBING))
        .sort((a, b) => Math.hypot(P(k - 1, a).positionX - pp.positionX, P(k - 1, a).positionY - pp.positionY) - Math.hypot(P(k - 1, b).positionX - pp.positionX, P(k - 1, b).positionY - pp.positionY));
      const holder = grabbers[0] ?? null;
      const truth = po.lastHitBy;
      const credited = truth != null && idxs.includes(truth) && truth !== v ? truth : null;

      let holderCould = false;
      if (holder !== null) {
        const pummel = getPummelHitFrame(name(holder));
        const pummelDamage = pummelDamageRange(name(holder));
        for (let j = 0; j <= LOOKBACK; j++) {
          const g = P(k - j, holder);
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
      }

      const relation =
        credited === null ? "no valid credit" : credited === holder ? (holderCould ? "credited to the holder, who had a hitbox out" : "credited to the holder, who had no hitbox out") : "credited to a third party";
      const g = group(relation);
      g.n++;
      const dkey = dmg.toFixed(2);
      g.damages.set(dkey, (g.damages.get(dkey) || 0) + 1);
      g.victimAfter.set(po.actionStateId, (g.victimAfter.get(po.actionStateId) || 0) + 1);

      const alsoHit = idxs
        // Somebody who is not on the frame took no damage on it.
        .filter((t) => t !== v && P(k, t) && P(k - 1, t))
        .map((t) => ({ t, d: calcDamageTaken(P(k, t), P(k - 1, t)), by: P(k, t).lastHitBy }))
        .filter((x) => x.d > 0);
      const holderHit = holder !== null ? alsoHit.find((x) => x.t === holder) : null;
      if (holderHit) {
        g.holderAlsoHit++;
        const by = idxs.includes(holderHit.by) ? `P${holderHit.by}` : `raw ${holderHit.by}`;
        g.holderHitBy.set(by === `P${holderHit.by}` && holderHit.by !== v ? "another player" : by, (g.holderHitBy.get(by) || 0) + 1);
      }

      // Everyone else within reach, and what they were doing.
      const nearby = idxs
        // Somebody not on the frame is not nearby.
        .filter((t) => t !== v && t !== holder && P(k, t) && P(k - 1, t))
        .filter((t) => Math.hypot(P(k, t).positionX - po.positionX, P(k, t).positionY - po.positionY) <= REACH)
        .map((t) => {
          const now = P(k, t);
          const before = P(k - 1, t);
          let active = false;
          for (let j = 0; j <= LOOKBACK; j++) {
            const past = P(k - j, t);
            if (past && onHitFrame(name(t), past)) active = true;
          }
          const range = getMoveDamageRange(name(t), before.actionStateId);
          return `${who(t)} st ${before.actionStateId}/c${before.actionStateCounter.toFixed(0)} -> ${now.actionStateId}${active ? " ON A HIT FRAME" : ""}${range ? ` move dmg ${range.min}-${range.max}${fits(range, dmg) ? "" : " (doesn't fit)"}` : ""}`;
        });

      if (relation !== "credited to the holder, who had a hitbox out") {
        g.lines.push(
          `${path.basename(file)} f${k} (${playback(k)})  victim ${who(v)} ${pp.actionStateId} -> ${po.actionStateId}  +${dmg.toFixed(2)} (at ${pp.percent.toFixed(1)}%)  credit ${credited !== null ? `P${credited}` : `raw ${truth}`}\n` +
            `      holder ${holder !== null ? `${who(holder)} st ${P(k - 1, holder).actionStateId}/c${P(k - 1, holder).actionStateCounter.toFixed(0)} -> ${P(k, holder).actionStateId}` : "none found"}\n` +
            `      also damaged this frame: ${alsoHit.map((x) => `P${x.t} +${x.d.toFixed(2)} credited ${idxs.includes(x.by) ? `P${x.by}` : `raw ${x.by}`}`).join("; ") || "nobody"}\n` +
            `      within reach: ${nearby.join("; ") || "nobody"}`,
        );
      }
    }
  }
}

for (const [relation, g] of [...groups].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`\n=== ${relation}: ${g.n}`);
  console.log(`  damage taken (most common): ${[...g.damages].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([d, n]) => `${d} x${n}`).join(", ")}`);
  console.log(`  victim's state after the hit: ${[...g.victimAfter].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} x${n}`).join(", ")}`);
  console.log(`  holder also damaged on the same frame: ${g.holderAlsoHit}${g.holderAlsoHit ? ` (credited: ${[...g.holderHitBy].map(([b, n]) => `${b} x${n}`).join(", ")})` : ""}`);
}
for (const [relation, g] of groups) {
  if (!g.lines.length) continue;
  console.log(`\n--- ${relation} ---`);
  for (const line of g.lines) console.log(line);
}
