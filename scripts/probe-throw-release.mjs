// What sets a throw's own damage apart from a hit that catches the thrown player?
//
// A throw lands its damage on the frame it lets go of the thrown player, one
// frame after they were last in a thrown state, and the game credits the
// thrower. But a thrown player can also be hit by somebody else mid-throw —
// an aerial, a smash, a Rest — and that looks the same on the victim's side.
// Hitlag doesn't separate them cleanly: most releases carry none, but some do
// (a Jigglypuff forward throw releasing for 12% froze its victim for 5
// frames). A throw does let go on a fixed frame of its own animation, though,
// while a stray hit can come at any point. (What settled it in the end was the
// thrower's own hitlag: a throw hitbox that connects freezes the thrower too,
// and a stray hit doesn't — see throwHitboxConnected in resolveAttacker.mjs.)
//
// For every labelled hit on a player who was in a thrown state the frame
// before, this records, per thrower and throw: whether the game credits the
// thrower, the victim's hitlag on the damage frame (none, counting down, or
// freshly set), the thrower's animation frame, and the damage.
//
// Usage: node scripts/probe-throw-release.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
// Thrown state -> the thrower's matching throw state, and its name.
const THROWER_STATE = { 239: 219, 240: 220, 241: 221, 242: 222 };
const THROW_NAME = { 219: "fthrow", 220: "bthrow", 221: "uthrow", 222: "dthrow" };

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
const top = (map, n = 8) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${k} x${c}`).join(", ") || "-";

const throws = new Map(); // "Character throw" -> tallies
const strays = [];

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
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const po = P(k, v);
      const pp = P(k - 1, v);
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      if (!(isDamaged(po.actionStateId) || isGrabbed(po.actionStateId) || isCommandGrabbed(po.actionStateId))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const throwState = THROWER_STATE[pp.actionStateId];
      if (!throwState) continue;
      const throwers = idxs.filter((i) => i !== v && P(k - 1, i)?.actionStateId === throwState);
      if (throwers.length !== 1) continue;
      const thrower = throwers[0];
      const key = `${name(thrower)} ${THROW_NAME[throwState]}`;
      if (!throws.has(key)) throws.set(key, { byThrower: { hitlag: new Map(), counter: new Map(), damage: new Map() }, byOther: { hitlag: new Map(), counter: new Map(), damage: new Map() } });
      const t = throws.get(key);
      const side = truth === thrower ? t.byThrower : t.byOther;
      const hl = po.hitlagRemaining;
      const hitlag = hl == null ? "no data" : hl === 0 ? "none" : pp.hitlagRemaining != null && hl === pp.hitlagRemaining - 1 ? "counting down" : `fresh ${hl}`;
      bump(side.hitlag, hitlag);
      bump(side.counter, String(P(k - 1, thrower).actionStateCounter));
      bump(side.damage, dmg.toFixed(2));
      if (truth !== thrower && strays.length < 40) {
        strays.push(`${path.basename(file)} f${k}  ${name(v)} thrown by P${thrower} ${key} (frame ${P(k - 1, thrower).actionStateCounter}) +${dmg.toFixed(2)} hitlag ${hl}  game credits P${truth} ${name(truth)} (state ${P(k, truth).actionStateId})`);
      }
    }
  }
}

for (const [key, t] of [...throws].sort((a, b) => [...b[1].byThrower.counter.values()].reduce((x, y) => x + y, 0) - [...a[1].byThrower.counter.values()].reduce((x, y) => x + y, 0))) {
  const nThrower = [...t.byThrower.counter.values()].reduce((x, y) => x + y, 0);
  const nOther = [...t.byOther.counter.values()].reduce((x, y) => x + y, 0);
  console.log(`${key}: credited to the thrower ${nThrower}, to someone else ${nOther}`);
  console.log(`   thrower's hits — hitlag: ${top(t.byThrower.hitlag)} | thrower's frame: ${top(t.byThrower.counter)} | damage: ${top(t.byThrower.damage, 5)}`);
  if (nOther) console.log(`   others' hits   — hitlag: ${top(t.byOther.hitlag)} | thrower's frame: ${top(t.byOther.counter)} | damage: ${top(t.byOther.damage, 5)}`);
}
console.log(`\nhits credited to someone other than the thrower (first ${strays.length}):`);
for (const s of strays) console.log(`  ${s}`);
