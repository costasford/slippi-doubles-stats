// Does a Sheik needle record the moment it connects?
//
// Far-away needle hits keep slipping past the item rule because the needle
// that hit the victim doesn't vanish on the damage frame. In the replays the
// owner's needle is still right beside the victim, moving about 2 units a
// frame instead of a flying needle's 4, with its expiration timer freshly
// reset to 120. That looks like the needle switching into a post-hit state
// the instant it connects — and if so, that switch is direct evidence of who
// landed the hit, far narrower than "this player owns something nearby".
//
// This follows every needle frame to frame by spawnId and records each
// change of item state or upward jump in its expiration timer. Then, over
// the labelled hits, it asks: when such a change happens beside a victim
// around the damage frame, how often is its owner the player the game
// credits? And how many needle-sized hits by a Sheik carry one at all?
//
// Usage: node scripts/probe-needle-hit-state.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const NEEDLE = 79;
const RADIUS = 15;
const WINDOW = 1; // frames either side of the damage frame
const NEEDLE_MAX_DMG = 3.05;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const speedOf = (it) => Math.hypot(it.velocityX ?? 0, it.velocityY ?? 0);
const transitions = new Map(); // "from -> to" -> { n, expAfter: Map, speedSum }
const test = new Map(); // "from -> to" -> { right, wrong }
let sheikNeedleHits = 0;
let sheikNeedleHitsWithChange = 0;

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
  const isSheik = (i) => characters.getCharacterInfo(cbi.get(i))?.name === "Sheik";
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  // Every change a needle goes through, indexed by the frame it happens on.
  const changesAt = new Map();
  let previous = new Map();
  for (const k of keys) {
    const current = new Map();
    for (const it of frames[k]?.items ?? []) {
      if (it.typeId !== NEEDLE) continue;
      current.set(it.spawnId, it);
      const before = previous.get(it.spawnId);
      let kind = null;
      if (!before) kind = `new -> ${it.state}`;
      else if (before.state !== it.state) kind = `${before.state} -> ${it.state}`;
      else if (it.expirationTimer > before.expirationTimer) kind = `${it.state} timer reset`;
      if (!kind) continue;
      const t = transitions.get(kind) ?? { n: 0, expAfter: new Map(), speedSum: 0 };
      t.n++;
      t.expAfter.set(it.expirationTimer, (t.expAfter.get(it.expirationTimer) || 0) + 1);
      t.speedSum += speedOf(it);
      transitions.set(kind, t);
      if (!changesAt.has(k)) changesAt.set(k, []);
      changesAt.get(k).push({ kind, owner: it.owner, x: it.positionX, y: it.positionY });
    }
    previous = current;
  }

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

      const nearby = [];
      for (let t = k - WINDOW; t <= k + WINDOW; t++) {
        const vp = frames[t]?.players?.[v]?.post;
        if (!vp) continue;
        for (const c of changesAt.get(t) ?? []) {
          if (c.owner === v) continue;
          if (Math.hypot(c.x - vp.positionX, c.y - vp.positionY) <= RADIUS) nearby.push(c);
        }
      }
      const kinds = new Set(nearby.map((c) => c.kind));
      for (const kind of kinds) {
        const owners = new Set(nearby.filter((c) => c.kind === kind).map((c) => c.owner));
        const r = test.get(kind) ?? { right: 0, wrong: 0, ambiguous: 0 };
        if (owners.size > 1) r.ambiguous++;
        else if (owners.has(truth)) r.right++;
        else r.wrong++;
        test.set(kind, r);
      }
      if (isSheik(truth) && dmg <= NEEDLE_MAX_DMG) {
        sheikNeedleHits++;
        if (nearby.some((c) => c.owner === truth && !c.kind.startsWith("new"))) sheikNeedleHitsWithChange++;
      }
    }
  }
}

console.log("needle changes, frame to frame (state ids as the replay records them):");
console.log("  change                 count   avg speed after   timer after (most common)");
for (const [kind, t] of [...transitions.entries()].sort((a, b) => b[1].n - a[1].n)) {
  const exp = [...t.expAfter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([e, n]) => `${e} x${n}`)
    .join(", ");
  console.log(`  ${kind.padEnd(20)} ${String(t.n).padStart(8)}   ${(t.speedSum / t.n).toFixed(2).padStart(15)}   ${exp}`);
}

console.log(`\nas evidence: a needle change within ${RADIUS} units of a victim, within ${WINDOW} frame of a labelled hit`);
console.log("  change                 owner right   owner wrong   ambiguous   precision");
for (const [kind, r] of [...test.entries()].sort((a, b) => b[1].right + b[1].wrong - (a[1].right + a[1].wrong))) {
  const decided = r.right + r.wrong;
  console.log(
    `  ${kind.padEnd(20)} ${String(r.right).padStart(11)}   ${String(r.wrong).padStart(11)}   ${String(r.ambiguous).padStart(9)}   ${decided ? ((100 * r.right) / decided).toFixed(1) + "%" : "n/a"}`,
  );
}
console.log(`\nneedle-sized hits credited to a Sheik: ${sheikNeedleHits}`);
console.log(`  with one of her needles changing state or timer beside the victim: ${sheikNeedleHitsWithChange}`);
