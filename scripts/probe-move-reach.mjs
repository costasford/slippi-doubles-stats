// How far from the victim can a move's attacker be when it really connects?
//
// When the resolver matches a hit to a move's hit frame it only considers
// attackers within MOVE_HIT_FRAME_RADIUS (30 units) of the victim — see
// src/resolveAttacker.mjs — and a Marth sword swing connects from farther
// than that. For every labelled hit that connected cleanly — the victim's
// hitlag started fresh on the damage frame, and the player the game credits
// froze fresh on that same frame without being hit themselves, so their own
// hitbox is what connected — this records the attacker's character and action
// state, how far apart the two were, and where the victim sat relative to the
// attacker: how far in front of them (negative is behind) and how far above.
// Grouped by character and state, it prints every move that connected from
// beyond 30 units at least once, most such hits first, then totals. With
// --out, the full per-group stats and each group's sorted distances go to
// that file as JSON.
//
// Usage: node scripts/probe-move-reach.mjs <folder> [--from N] [--limit N] [--out file.json]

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
const outArg = process.argv.indexOf("--out");
const OUT = outArg !== -1 ? process.argv[outArg + 1] : null;
const RADIUS = 30; // MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs
const BEYOND = [30, 35, 40];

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
const hasHitlag = (now, before) => now.hitlagRemaining != null && before.hitlagRemaining != null;
// Nearest-rank percentile of an ascending array.
const rank = (sorted, p) => sorted[Math.max(1, Math.ceil((p * sorted.length) / 100)) - 1];

const groups = new Map(); // "Character state" -> { character, actionStateId, hits: [{ dist, front, up }] }
const tally = { labelled: 0, noHitlag: 0, victimNotFresh: 0, attackerNotClean: 0, clean: 0 };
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
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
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
      if (!hasHitlag(now, before)) {
        tally.noHitlag++;
        continue;
      }
      if (!fresh(now, before)) {
        tally.victimNotFresh++;
        continue;
      }
      // The credited attacker froze fresh here and wasn't hit: their own hitbox connected.
      const at = P(k, truth);
      const atBefore = P(k - 1, truth);
      if (!at || !atBefore || !hasHitlag(at, atBefore) || !fresh(at, atBefore) || at.percent - atBefore.percent > 0.001) {
        tally.attackerNotClean++;
        continue;
      }
      tally.clean++;
      const character = name(truth);
      const key = `${character} ${at.actionStateId}`;
      if (!groups.has(key)) groups.set(key, { character, actionStateId: at.actionStateId, hits: [] });
      groups.get(key).hits.push({
        dist: Math.hypot(now.positionX - at.positionX, now.positionY - at.positionY),
        front: (now.positionX - at.positionX) * at.facingDirection,
        up: now.positionY - at.positionY,
      });
    }
  }
}

const stats = [...groups].map(([key, g]) => {
  const hits = g.hits.sort((a, b) => a.dist - b.dist);
  const d = hits.map((h) => h.dist);
  const s = { key, character: g.character, actionStateId: g.actionStateId, n: d.length, p50: rank(d, 50), p90: rank(d, 90), p95: rank(d, 95), p99: rank(d, 99), max: d[d.length - 1] };
  for (const r of BEYOND) s[`beyond${r}`] = d.filter((x) => x > r).length;
  return { ...s, hits };
});
stats.sort((a, b) => b.beyond30 - a.beyond30 || b.max - a.max);

const num = (x, w = 6) => x.toFixed(1).padStart(w);
const signed = (x) => (Math.round(x * 10) / 10 || 0).toFixed(1); // no "-0.0"
const span = (xs) => `${signed(Math.min(...xs))}..${signed(Math.max(...xs))}`;
const far = stats.filter((s) => s.beyond30 > 0);

console.log(`replays ${FROM + 1}-${LIMIT} of ${root}: ${games} games with 3+ players`);
console.log(`clean connects (attacker froze fresh, unhit, on the frame the victim froze fresh) from beyond ${RADIUS} units, by attacker character and action state\n`);
console.log(`${" >30".padStart(5)}${" >35".padStart(5)}${" >40".padStart(5)}${"n".padStart(7)}${"p50".padStart(7)}${"p90".padStart(7)}${"p95".padStart(7)}${"p99".padStart(7)}${"max".padStart(7)}  ${"attacker state".padEnd(24)}hits beyond ${RADIUS}: victim in front / above`);
for (const s of far) {
  const beyond = s.hits.filter((h) => h.dist > RADIUS);
  console.log(
    `${String(s.beyond30).padStart(5)}${String(s.beyond35).padStart(5)}${String(s.beyond40).padStart(5)}${String(s.n).padStart(7)} ${num(s.p50)} ${num(s.p90)} ${num(s.p95)} ${num(s.p99)} ${num(s.max)}  ${s.key.padEnd(24)}` +
      `front ${span(beyond.map((h) => h.front))}, up ${span(beyond.map((h) => h.up))}`,
  );
}

const all = stats.flatMap((s) => s.hits.map((h) => h.dist)).sort((a, b) => a - b);
const share = (n) => (all.length ? `${((100 * n) / all.length).toFixed(2)}%` : "n/a");
console.log(`\ntotals`);
console.log(`  labelled hits: ${tally.labelled}`);
console.log(`    no hitlag recorded (pre-3.8.0 replay): ${tally.noHitlag}`);
console.log(`    victim's hitlag didn't start fresh on the damage frame: ${tally.victimNotFresh}`);
console.log(`    credited attacker didn't freeze fresh, or was hit too: ${tally.attackerNotClean}`);
console.log(`    clean connects recorded: ${tally.clean}`);
console.log(`  character/state groups: ${stats.length}, ${far.length} with a hit beyond ${RADIUS}`);
for (const r of BEYOND) {
  const n = stats.reduce((a, s) => a + s[`beyond${r}`], 0);
  console.log(`  beyond ${r}: ${n} hits (${share(n)} of clean connects)`);
}
if (all.length) console.log(`  distance over all clean connects: p50 ${rank(all, 50).toFixed(1)}, p90 ${rank(all, 90).toFixed(1)}, p95 ${rank(all, 95).toFixed(1)}, p99 ${rank(all, 99).toFixed(1)}, max ${all[all.length - 1].toFixed(1)}`);

if (OUT) {
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const out = {
    root,
    from: FROM,
    limit: LIMIT,
    games,
    radius: RADIUS,
    tally,
    // Sorted as printed. front and up line up with distances, hit for hit.
    groups: stats.map(({ hits, key, ...s }) => ({
      ...s,
      p50: r3(s.p50),
      p90: r3(s.p90),
      p95: r3(s.p95),
      p99: r3(s.p99),
      max: r3(s.max),
      distances: hits.map((h) => r3(h.dist)),
      front: hits.map((h) => r3(h.front)),
      up: hits.map((h) => r3(h.up)),
    })),
  };
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2), "utf8");
  console.log(`\nfull per-group stats written to ${OUT}`);
}
