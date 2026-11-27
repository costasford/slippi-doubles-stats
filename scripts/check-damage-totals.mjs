// Does the damage the stats give each player match what the game recorded?
//
// The same end-to-end idea as scripts/check-kill-credit.mjs, on the other
// headline number. Replays from Slippi 3.16.0 carry the game's own attack
// record, which names the attacker on every damage frame, broken hits
// included (attackerByInstance). Summing each damage frame under the player
// that record names gives the damage every player really dealt, with no
// reference to anything this project works out — and the stats' own
// totalDamage should come to the same, since it is the same hits attributed
// by the rules instead.
//
// Damage on a teammate is left out of both sides, the way the overall stats
// count only what was done to the other team.
//
// Usage: node scripts/check-damage-totals.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../src/replayFlags.mjs";

// The stats as the page and the CLI compute them, the post-frame flags and a rollback's final item copies passed
// (cli.mjs, web/src/worker.ts), since 27 Nov 2026; --bare calls computeDoublesStats(game) alone, as every run of this
// check did before that day.
const BARE = process.argv.includes("--bare");
const shipped = (file) => (BARE ? {} : { flags: readStateFlags(file), itemCopies: readItemCopies(file) });
import { isBeingHit } from "../src/doublesFlinchless.mjs";
import { isMagnifyingGlassTick, hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};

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
let ours = 0;
let theirs = 0;
let matched = 0;
let off = 0;
const worst = [];
for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3 || !atLeast(settings.slpVersion, "3.16.0")) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  games++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const nameOf = (i) => characters.getCharacterInfo(settings.players.find((x) => x.playerIndex === i)?.characterId)?.name;
  const recorded = new Map(idxs.map((i) => [i, 0]));
  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const before = prev.players[v]?.post;
      if (!post || !before) continue;
      const dmg = calcDamageTaken(post, before);
      // Positive, since a respawn puts the percent back to nothing.
      if (!(dmg > 0)) continue;
      // Every frame the game gave somebody damage, whatever state they were
      // in for it: a throw's damage lands while its victim is being thrown,
      // and a laser's lands while they are doing anything at all, both of
      // them damage somebody dealt. The one thing left out is the magnifying
      // glass, which nobody dealt — src/magnifyingGlass.mjs.
      if (!isBeingHit(post.actionStateId) && isMagnifyingGlassTick(post, before, { frames, frameNumber: k, playerIndex: v })) continue;
      const attacker = attackerByInstance(frames, k, v, idxs);
      if (attacker === null || attacker === v) continue;
      if (teamOf.get(attacker) === teamOf.get(v)) continue;
      // The hit's own part, as the game books its attacker's damage given: pl_8003EB30 adds the hit's damage, and the
      // glass's point, a fighter's own move's damage and a Kong Karry breakout's 10 on the same frame reach no
      // attacker's figure (src/magnifyingGlass.mjs, dealtMoveDamage; hitDamage reads the marks computeDoublesStats
      // put on these frames above), whichever way the stats are switched. Until 1 Nov 2026 this summed the frame's whole
      // rise, as the stats did, so the two agreed on those points and neither was the game's; and a lone glass point on a
      // fighter in a state isBeingHit counts, which the skip above leaves in, went to whoever the stale record named.
      recorded.set(attacker, recorded.get(attacker) + hitDamage(post, before));
    }
  }
  for (const overall of Object.values(stats.overall ?? {})) {
    const idx = overall.playerIndex;
    if (!idxs.includes(idx)) continue;
    const mine = overall.totalDamage ?? 0;
    const real = recorded.get(idx) ?? 0;
    ours += mine;
    theirs += real;
    if (Math.abs(mine - real) <= 0.5) matched++;
    else {
      off++;
      worst.push({ file: path.basename(file), idx, name: nameOf(idx), mine, real, gap: mine - real });
    }
  }
}
worst.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
console.log(`${games} games recorded by Slippi 3.16.0 or later`);
console.log(`  damage the stats give: ${ours.toFixed(0)}; the game's own record: ${theirs.toFixed(0)} — ${theirs ? ((100 * ours) / theirs).toFixed(2) : 0}%`);
console.log(`  players whose total matches within 0.5%: ${matched}, off by more: ${off}`);
for (const w of worst.slice(0, 10)) console.log(`    ${w.file} P${w.idx} ${w.name}: stats ${w.mine.toFixed(2)}, record ${w.real.toFixed(2)} (${w.gap > 0 ? "+" : ""}${w.gap.toFixed(2)})`);
