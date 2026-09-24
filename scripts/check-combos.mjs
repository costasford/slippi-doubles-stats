// Do the combos and conversions account for every hit, once each?
//
// Where a combo starts and ends is a judgement — upstream's, kept here — and
// there is nothing to check it against. What can be checked is that the
// judgement loses nothing and invents nothing: every frame on which a player
// took damage should appear in exactly one of their combos and exactly one of
// their conversions, carrying the damage the game says they took, and the
// percents each one starts and ends on should be the percents the game had
// them at on those frames.
//
// A hit landing on a player between two combos, or counted into both, or
// carrying a different number than the game recorded, is a bug in the
// bookkeeping regardless of where the boundaries are drawn.
//
// Note that a move is not a hit: repeated hits of the same move inside one
// punish are folded into a single move entry, with its frame the first of
// them, its damage their total, and hitCount saying how many there were. So
// hits are counted through hitCount, and a move's own frame is only expected
// to be the first hit of it.
//
// Two classes of damage are not in the combos and should not be, and both are
// held out of the comparison and reported on their own lines. The magnifying
// glass (src/magnifyingGlass.mjs) is a point a second charged to anyone who
// leaves the camera, and nobody dealt it. Flinchless hits
// (src/doublesFlinchless.mjs) put the victim in no damage state, so they are
// in no punish — a laser at neutral is damage dealt and not an opening — and
// they are carried in the flinchlessHits block instead, which this checks
// accounts for all of them.
//
// Usage: node scripts/check-combos.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";
import { isBeingHit } from "../src/doublesFlinchless.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const EPS = 0.01;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

let games = 0;
const tally = {
  hits: 0,
  inOneCombo: 0,
  inOneConversion: 0,
  hitCounts: { ok: 0, checked: 0 },
  glass: { damage: 0, ticks: 0, total: 0 },
  flinchless: { damage: 0, hits: 0, booked: 0, attributed: 0 },
  damageTotal: { ok: 0, checked: 0 },
  startPercent: { ok: 0, checked: 0 },
  endPercent: { ok: 0, checked: 0 },
  movesSum: { ok: 0, checked: 0 },
  resolution: { ok: 0, checked: 0 },
};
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
  const name = path.basename(file);
  const charOf = (i) => characters.getCharacterInfo(settings.players.find((p) => p.playerIndex === i)?.characterId)?.name ?? `P${i}`;
  const note = (text) => {
    if (samples.length < 20) samples.push(text);
  };

  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  const started = keys.find((k) => settings.players.every((p) => frames[k]?.players?.[p.playerIndex]?.post));
  const kept = started == null ? [] : keys.filter((k) => k >= started && settings.players.some((p) => frames[k]?.players?.[p.playerIndex]?.post));

  // Every frame each player's percent went up, and by how much. This is the
  // game's own account of the hits they took; nothing is reconstructed. The
  // magnifying glass is set aside, since nobody hit them for it.
  const hitsByVictim = new Map(settings.players.map((p) => [p.playerIndex, new Map()]));
  const glassByVictim = new Map(settings.players.map((p) => [p.playerIndex, new Map()]));
  const percentAt = new Map(settings.players.map((p) => [p.playerIndex, new Map()]));
  for (const p of settings.players) {
    const i = p.playerIndex;
    let prev = null;
    let prevNumber = null;
    for (const k of kept) {
      const post = frames[k]?.players?.[i]?.post;
      if (!post) continue;
      percentAt.get(i).set(k, post.percent ?? 0);
      if (prev != null && prevNumber === k - 1) {
        const taken = (post.percent ?? 0) - (prev.percent ?? 0);
        if (taken > 0) {
          tally.glass.total += taken;
          if (!isBeingHit(post.actionStateId) && isMagnifyingGlassTick(post, prev, { frames, frameNumber: k, playerIndex: i })) {
            glassByVictim.get(i).set(k, taken);
            tally.glass.ticks++;
            tally.glass.damage += taken;
          } else if (!isBeingHit(post.actionStateId)) {
            glassByVictim.get(i).set(k, taken); // out of the punish spans too
            tally.flinchless.hits++;
            tally.flinchless.damage += taken;
            const booked = stats.flinchlessHits.find((h) => h.frame === k && h.victimIndex === i);
            if (booked) tally.flinchless.booked++;
            if (booked?.playerIndex != null) tally.flinchless.attributed++;
          } else {
            hitsByVictim.get(i).set(k, taken);
          }
        }
      }
      prev = post;
      prevNumber = k;
    }
  }

  for (const p of settings.players) {
    const i = p.playerIndex;
    const hits = hitsByVictim.get(i);
    const combos = stats.combos.filter((c) => c.playerIndex === i);
    const conversions = stats.conversions.filter((c) => c.playerIndex === i);
    const spans = (list) => list.map((c) => [c.startFrame, c.endFrame ?? Infinity]);
    const comboSpans = spans(combos);
    const conversionSpans = spans(conversions);
    const within = (list, frameNumber) => list.filter(([from, to]) => frameNumber >= from && frameNumber <= to).length;

    for (const [frameNumber] of hits) {
      tally.hits++;
      const inCombos = within(comboSpans, frameNumber);
      const inConversions = within(conversionSpans, frameNumber);
      if (inCombos === 1) tally.inOneCombo++;
      else note(`${name} ${charOf(i)} frame ${frameNumber}: inside ${inCombos} combos`);
      if (inConversions === 1) tally.inOneConversion++;
      else note(`${name} ${charOf(i)} frame ${frameNumber}: inside ${inConversions} conversions`);
    }

    // Every hit should be counted into exactly one move, and every point of
    // damage the game gave them should be on one.
    tally.hitCounts.checked++;
    const countedHits = combos.reduce((s, c) => s + c.moves.reduce((n, m) => n + (m.hitCount ?? 0), 0), 0);
    if (countedHits === hits.size) tally.hitCounts.ok++;
    else note(`${name} ${charOf(i)}: moves count ${countedHits} hits, the game has ${hits.size}`);
    tally.damageTotal.checked++;
    const countedDamage = combos.reduce((s, c) => s + c.moves.reduce((n, m) => n + m.damage, 0), 0);
    const realDamage = [...hits.values()].reduce((s, d) => s + d, 0);
    if (Math.abs(countedDamage - realDamage) < EPS) tally.damageTotal.ok++;
    else note(`${name} ${charOf(i)}: moves total ${countedDamage.toFixed(2)} damage, the game ${realDamage.toFixed(2)}`);

    // The percents a combo starts and ends on, against the game's own.
    for (const c of combos) {
      const first = c.moves[0];
      if (first) {
        tally.startPercent.checked++;
        const before = percentAt.get(i).get(first.frame - 1);
        if (before != null && Math.abs(before - c.startPercent) < EPS) tally.startPercent.ok++;
        else note(`${name} ${charOf(i)} combo at ${c.startFrame}: startPercent ${c.startPercent?.toFixed(2)}, the game ${before?.toFixed(2)}`);
      }
      if (c.endFrame != null && c.moves.length) {
        tally.movesSum.checked++;
        const sum = c.moves.reduce((s, m) => s + m.damage, 0);
        // The span is what the game did to them over the punish, which
        // includes anything that landed inside it that the punish does not
        // carry — the magnifying glass, and any flinchless hit; the moves are
        // the punish itself.
        const glassInside = [...glassByVictim.get(i).entries()].filter(([f]) => f > c.startFrame && f < c.endFrame).reduce((t, [, d]) => t + d, 0);
        const span = (c.endPercent ?? 0) - (c.startPercent ?? 0) - glassInside;
        if (Math.abs(sum - span) < EPS) tally.movesSum.ok++;
        else note(`${name} ${charOf(i)} combo at ${c.startFrame}: moves total ${sum.toFixed(2)}, start-to-end ${span.toFixed(2)}`);
      }
    }
  }

  // The resolution block should account for every damage frame the conversion
  // computer saw, resolved or not — the magnifying glass aside, which reaches
  // no computer because the victim is in no damage state for it.
  tally.resolution.checked++;
  const totalHits = [...hitsByVictim.values()].reduce((s, m) => s + m.size, 0);
  const counted = (stats.resolution?.resolvedHitCount ?? 0) + (stats.resolution?.unresolvedHitCount ?? 0);
  if (counted === totalHits) tally.resolution.ok++;
  else note(`${name}: resolution counts ${counted} hits, the game has ${totalHits}`);
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games, ${tally.hits} hits in the game's own record`);
console.log(`  hits in exactly one combo:      ${tally.inOneCombo} (${pct(tally.inOneCombo, tally.hits)})`);
console.log(`  hits in exactly one conversion: ${tally.inOneConversion} (${pct(tally.inOneConversion, tally.hits)})`);
console.log(`  players whose moves count every hit:  ${tally.hitCounts.ok}/${tally.hitCounts.checked} (${pct(tally.hitCounts.ok, tally.hitCounts.checked)})`);
console.log(`  players whose moves carry every point: ${tally.damageTotal.ok}/${tally.damageTotal.checked} (${pct(tally.damageTotal.ok, tally.damageTotal.checked)})`);
console.log(`  combo startPercent:  ${tally.startPercent.ok}/${tally.startPercent.checked} (${pct(tally.startPercent.ok, tally.startPercent.checked)})`);
console.log(`  combo moves sum to its span: ${tally.movesSum.ok}/${tally.movesSum.checked} (${pct(tally.movesSum.ok, tally.movesSum.checked)})`);
console.log(`  games whose resolution block accounts for every hit: ${tally.resolution.ok}/${tally.resolution.checked}`);
console.log(
  `  held out as the magnifying glass: ${tally.glass.damage.toFixed(0)} damage over ${tally.glass.ticks} ticks, of ${tally.glass.total.toFixed(0)} dealt (${pct(tally.glass.damage, tally.glass.total)})`,
);
console.log(
  `  held out as flinchless: ${tally.flinchless.damage.toFixed(0)} damage over ${tally.flinchless.hits} hits (${pct(tally.flinchless.damage, tally.glass.total)}), of which the flinchlessHits block holds ${tally.flinchless.booked} and names an attacker on ${tally.flinchless.attributed}`,
);
if (samples.length) {
  console.log("");
  for (const s of samples) console.log(`    ${s}`);
}
