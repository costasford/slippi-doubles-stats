// Work out *why* move-timing mis-attributes, by mechanism rather than by count.
//
// move-timing carries the bulk of the resolver's remaining errors, but a raw
// count says nothing about whether they share a cause. Reading the error dump
// by hand turned up one shape that can't be a coincidence: the true attacker
// is sometimes 40, 80, even 140 units from the victim. Nothing in Melee
// reaches that far — a Marth fsmash, the longest disjoint in the game, is
// about 20 units. A "hit" from that distance was a projectile.
//
// Those far attackers are also sitting in states 342-372, the special range
// where lasers and needles come from. The item rule is supposed to catch
// exactly this and runs FIRST, so the question is why it declines. The
// hypothesis this script tests: a laser despawns the instant it connects,
// but the victim's percent doesn't tick for another 1-4 frames, so by the
// frame we evaluate there is no item left to match and move-timing — which
// runs second, before projectile-proximity — grabs whichever teammate
// happens to be mid-aerial nearby.
//
// So for every move-timing error, this looks BACKWARD for an item owned by
// the true attacker that passed near the victim. If those items are sitting
// in the lookback window, the fix is a despawn-aware lookback, not a new
// heuristic fitted to the errors.
//
// Usage: node scripts/classify-move-timing-errors.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2] ?? "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 200;
const INVALID = 6;

// No Melee hitbox reaches this far; beyond it a melee connect is impossible.
const MELEE_MAX_REACH = 35;
// Special-move action states (see SPECIAL_STATE_OFFSET in src/framedata.mjs).
const SPECIAL_LO = 342;
const SPECIAL_HI = 372;
// Damage/hitstun states — an "attacker" in one of these was itself just hit.
const DAMAGE_LO = 75;
const DAMAGE_HI = 91;
// How far back to hunt for an item that despawned on contact.
const ITEM_LOOKBACK = 8;
const ITEM_NEAR = 18;

function walk(dir) {
  const o = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) o.push(...walk(f));
    else if (e.name.toLowerCase().endsWith(".slp")) o.push(f);
  }
  return o;
}

const dist = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);

// Nearest approach of any item owned by `owner` to the victim, scanning the
// frames leading up to (and including) the damage frame.
function findOwnedItem(frames, k, owner, victimPost) {
  let best = null;
  for (let j = k; j >= k - ITEM_LOOKBACK; j--) {
    for (const item of frames[j]?.items ?? []) {
      if (item?.owner !== owner) continue;
      const d = dist(item, victimPost);
      if (best === null || d < best.d) best = { d, framesBack: k - j, typeId: item.typeId };
    }
  }
  return best;
}

const errors = [];
const foxSpecial = [];

for (const file of walk(root).slice(0, LIMIT)) {
  let g, s, frames;
  try {
    g = new SlippiGame(file);
    s = g.getSettings();
    if (!s?.players || s.players.length < 3) continue;
    frames = g.getFrames();
  } catch {
    continue;
  }
  const idxs = s.players.map((p) => p.playerIndex);
  const cbi = new Map(s.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";

  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    const f = frames[k];
    const pv = frames[k - 1];
    if (!f?.players || !pv?.players) continue;
    // Each victim on their own frames: an all-ports rule here would throw
    // away every hit landed while anybody was waiting to respawn, which is
    // what it used to do — see scripts/validate-instance-truth.mjs.
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const before = pv.players[v]?.post;
      if (!po || !before) continue;
      const dmg = calcDamageTaken(po, before);
      if (!dmg) continue;
      const st = po.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;

      const orig = po.lastHitBy;
      po.lastHitBy = INVALID;
      let got = null;
      try {
        got = resolveAttacker(f, v, idxs, cbi, frames, k);
      } finally {
        po.lastHitBy = orig;
      }
      if (!got || got.index === truth) continue;

      const gp = f.players[got.index].post;
      const tp = f.players[truth].post;
      const row = {
        file: path.basename(file),
        frame: k,
        method: got.method,
        dmg: Number(dmg.toFixed(2)),
        victim: `P${v}(${nameOf(v)})`,
        victimSt: st,
        guess: `P${got.index}(${nameOf(got.index)})`,
        guessSt: gp.actionStateId,
        guessDist: Number(dist(gp, po).toFixed(1)),
        truth: `P${truth}(${nameOf(truth)})`,
        truthSt: tp.actionStateId,
        truthDist: Number(dist(tp, po).toFixed(1)),
        truthItem: findOwnedItem(frames, k, truth, po),
      };
      if (got.method === "move-timing") errors.push(row);
      else if (got.method === "fox-special") foxSpecial.push(row);
    }
  }
}

function classify(e) {
  if (e.truthDist > MELEE_MAX_REACH) return "impossible-reach";
  if (e.truthSt >= SPECIAL_LO && e.truthSt <= SPECIAL_HI) return "truth-in-special";
  if (e.truthSt >= DAMAGE_LO && e.truthSt <= DAMAGE_HI) return "truth-in-hitstun";
  return "plausible-melee";
}

const buckets = new Map();
for (const e of errors) {
  const b = classify(e);
  if (!buckets.has(b)) buckets.set(b, []);
  buckets.get(b).push(e);
}

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

console.log(`move-timing mis-attributions: ${errors.length}\n`);
console.log("bucket              count   med guessDist   med truthDist   has owned item near victim");
for (const [name, rows] of [...buckets.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const withItem = rows.filter((r) => r.truthItem && r.truthItem.d <= ITEM_NEAR).length;
  console.log(
    `${name.padEnd(18)} ${String(rows.length).padStart(5)}   ${String(median(rows.map((r) => r.guessDist))).padStart(12)}   ${String(median(rows.map((r) => r.truthDist))).padStart(13)}   ${String(withItem).padStart(3)}/${rows.length}`,
  );
}

const guessCloser = errors.filter((e) => e.guessDist < e.truthDist).length;
console.log(`\nguess closer to victim than truth: ${guessCloser}/${errors.length}`);

// The despawn test: where the truth owns an item that passed near the victim,
// how many frames before the percent tick was it at its closest?
const itemHits = errors.filter((e) => e.truthItem && e.truthItem.d <= ITEM_NEAR);
const backDist = new Map();
const typeCount = new Map();
for (const e of itemHits) {
  backDist.set(e.truthItem.framesBack, (backDist.get(e.truthItem.framesBack) || 0) + 1);
  typeCount.set(e.truthItem.typeId, (typeCount.get(e.truthItem.typeId) || 0) + 1);
}
console.log(`\nerrors where the true attacker owned an item within ${ITEM_NEAR} units: ${itemHits.length}`);
console.log("  frames back to closest approach:", JSON.stringify([...backDist.entries()].sort((a, b) => a[0] - b[0])));
console.log("  item typeIds:", JSON.stringify([...typeCount.entries()].sort((a, b) => b[1] - a[1])));

const truthStates = new Map();
errors.forEach((e) => truthStates.set(e.truthSt, (truthStates.get(e.truthSt) || 0) + 1));
console.log("\ntop true-attacker states:", JSON.stringify([...truthStates.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)));

console.log(`\n=== fox-special errors (${foxSpecial.length}) ===`);
foxSpecial.forEach((e) =>
  console.log(`${e.file} f${e.frame} ${e.victim} st=${e.victimSt} dmg=${e.dmg}\n   guessed ${e.guess} st=${e.guessSt} d=${e.guessDist}\n   truth   ${e.truth} st=${e.truthSt} d=${e.truthDist}`),
);

console.log("\n=== furthest 'true attackers' (physically impossible melee) ===");
[...errors]
  .sort((a, b) => b.truthDist - a.truthDist)
  .slice(0, 12)
  .forEach((e) =>
    console.log(
      `${e.file} f${e.frame} ${e.victim} dmg=${e.dmg} | truth ${e.truth} st=${e.truthSt} d=${e.truthDist}` +
        (e.truthItem ? ` | owned item d=${e.truthItem.d.toFixed(1)} ${e.truthItem.framesBack}f back type=${e.truthItem.typeId}` : " | no owned item found"),
    ),
  );

fs.writeFileSync("move-timing-errors.json", JSON.stringify(errors, null, 2), "utf8");
console.log(`\nwrote move-timing-errors.json (${errors.length})`);
