// Does the specials lookup ever hand a non-special state someone else's hit
// windows — and has that ever decided an answer?
//
// Character-specific frame data is keyed by subaction, and the resolver
// converts a special action state to its subaction with a fixed offset
// (state - 47). That lookup is also reached by every state that isn't one of
// the named ordinary moves, which lets three more entries through: grab, dash
// grab and pummel (subactions 242, 243, 245) surface as states 289, 290 and
// 292. Those sit inside the command-grab range, so a player in one of them is
// being held by somebody's command grab and has no hitbox of their own.
//
// This measures exposure and effect separately: how often anyone is in one
// of those states at all, how often such a player is within move timing's
// reach of a labelled hit, and how often move timing actually credited one.
//
// Usage: node scripts/check-special-state-leak.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const LEAKED_STATES = new Set([289, 290, 292]);
// Mirrors of move timing's reach and lookback in src/resolveAttacker.mjs.
const REACH = 30;
const LOOKBACK = 4;
const INVALID_SENTINEL = 6;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

console.log(`slippi-js isCommandGrabbed: ${[...LEAKED_STATES].map((s) => `${s}=${isCommandGrabbed(s)}`).join(", ")}\n`);

const exposure = new Map();
let labelled = 0;
let withinReach = 0;
const credited = [];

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
  const inLeakedState = (i, k) => {
    for (let j = 0; j <= LOOKBACK; j++) if (LEAKED_STATES.has(frames[k - j]?.players?.[i]?.post?.actionStateId)) return true;
    return false;
  };
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  for (const k of keys) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players) continue;
    for (const i of idxs) {
      const st = f.players[i]?.post?.actionStateId;
      if (LEAKED_STATES.has(st)) exposure.set(`${name(i)} in state ${st}`, (exposure.get(`${name(i)} in state ${st}`) || 0) + 1);
    }
    if (!prev?.players) continue;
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

      const near = idxs.some((i) => {
        if (i === v || !inLeakedState(i, k)) return false;
        const p = f.players[i].post;
        return Math.hypot(p.positionX - po.positionX, p.positionY - po.positionY) <= REACH;
      });
      if (near) withinReach++;

      po.lastHitBy = INVALID_SENTINEL;
      let got = null;
      try {
        got = resolveAttacker(f, v, idxs, cbi, frames, k);
      } finally {
        po.lastHitBy = truth;
      }
      if (got?.method === "move-timing" && inLeakedState(got.index, k)) {
        credited.push(`${path.basename(file)} f${k}  credited P${got.index} ${name(got.index)}  ${got.index === truth ? "(right)" : "(WRONG)"}`);
      }
    }
  }
}

console.log("frames spent in states 289 / 290 / 292, by character:");
if (!exposure.size) console.log("  none");
for (const [key, n] of [...exposure.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(7)}  ${key}`);
console.log(`\nlabelled hits: ${labelled}`);
console.log(`  with a player in one of those states within move timing's reach: ${withinReach}`);
console.log(`  where move timing credited such a player: ${credited.length}`);
for (const line of credited.slice(0, 25)) console.log(`    ${line}`);
