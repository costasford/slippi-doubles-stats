// What's left unresolved, and why?
//
// validate-precision.mjs masks each labelled hit's lastHitBy and scores the
// resolver's answer, but the hits it declines are only counted. This takes
// the same hits, masked the same way, and for every one the resolver leaves
// open records what the replay shows about the attacker the game credits:
// whether their own hitbox connected (they froze on the damage frame without
// being hit themselves), what they were doing, whether a projectile of theirs
// was out — a Fox or Falco throw laser (item types 74 and 75) or anything
// else — whether the victim froze, and how far apart the two were. Tallied,
// that says which gaps are worth closing next.
//
// Usage: node scripts/classify-unresolved-labelled.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 400);
const INVALID_SENTINEL = 6;
const THROW_LASER_TYPES = [74, 75];
const EXAMPLES_PER_CATEGORY = 6;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

function freshHitlag(now, before) {
  if (!now || now.hitlagRemaining == null || now.hitlagRemaining <= 0) return false;
  return !(before && before.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1);
}

function stateClass(s) {
  if (s >= 44 && s <= 69) return "normal attack";
  if (s >= 70 && s <= 74) return "aerial landing";
  if (s >= 75 && s <= 91) return "damage animation";
  if (s >= 178 && s <= 182) return "shield";
  if ([187, 195, 256, 257].includes(s)) return "floor/edge attack";
  if (s >= 212 && s <= 218) return "grab/hold";
  if (s >= 219 && s <= 222) return "throw";
  if (s >= 341) return "special";
  return "other";
}

const categories = new Map(); // key -> { n, states: Map, damage: Map, examples: [] }
const byFreeze = new Map();
const byState = new Map();
let labelled = 0;
let open = 0;
let files = 0;
const bump = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);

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
  files++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(charByIdx.get(i))?.name ?? "?";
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
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      const dmg = calcDamageTaken(post, prevPost);
      if (!dmg) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = post.lastHitBy;
      if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) continue;
      labelled++;
      // Masked exactly as validate-precision.mjs masks it.
      post.lastHitBy = INVALID_SENTINEL;
      let guess = null;
      try {
        guess = resolveAttacker(f, v, idxs, charByIdx, frames, k);
      } finally {
        post.lastHitBy = truth;
      }
      if (guess) continue;
      open++;

      const tp = f.players[truth].post;
      const tb = prev.players[truth].post;
      let freeze;
      if (tp.hitlagRemaining == null) freeze = "no hitlag recorded";
      else if (tp.percent > tb.percent) freeze = "attacker hit too";
      else if (freshHitlag(tp, tb) || freshHitlag(f.followers?.[truth]?.post, prev.followers?.[truth]?.post)) freeze = "attacker froze";
      else freeze = "attacker didn't freeze";
      const sc = stateClass(tp.actionStateId);
      const items = [...(f.items ?? []), ...(prev.items ?? [])].filter((it) => it.owner === truth);
      const laser = items.some((it) => THROW_LASER_TYPES.includes(it.typeId));
      const otherTypes = [...new Set(items.filter((it) => !THROW_LASER_TYPES.includes(it.typeId)).map((it) => it.typeId))];
      const itemNote = laser ? " | throw laser out" : otherTypes.length ? ` | own item out (${otherTypes.join(",")})` : "";
      const victimFroze = freshHitlag(post, prevPost) ? "victim froze" : "victim didn't freeze";
      const key = `${freeze} | ${sc}${itemNote} | ${victimFroze}`;
      bump(byFreeze, freeze);
      bump(byState, sc);
      const c = categories.get(key) ?? { n: 0, states: new Map(), damage: new Map(), examples: [] };
      c.n++;
      bump(c.states, `${nameOf(truth)} ${tp.actionStateId}`);
      bump(c.damage, dmg.toFixed(2));
      const dist = Math.hypot(tp.positionX - post.positionX, tp.positionY - post.positionY);
      if (c.examples.length < EXAMPLES_PER_CATEGORY) {
        c.examples.push(`${path.basename(file)} f${k}  victim P${v} ${nameOf(v)} st=${st} +${dmg.toFixed(2)}  attacker P${truth} ${nameOf(truth)} st=${tp.actionStateId} ctr=${Number(tp.actionStateCounter).toFixed(0)} ${dist.toFixed(1)} away`);
      }
      categories.set(key, c);
    }
  }
}

const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${k} x${c}`).join(", ");
console.log(`replays ${FROM + 1}-${LIMIT} (${files} doubles games): ${labelled} labelled hits, ${open} left unresolved with the label hidden\n`);
console.log(`by the credited attacker's freeze: ${top(byFreeze, 10)}`);
console.log(`by what the credited attacker was doing: ${top(byState, 12)}\n`);
for (const [key, c] of [...categories].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`${String(c.n).padStart(6)}  ${key}`);
  console.log(`        attacker states: ${top(c.states, 8)}`);
  console.log(`        damage: ${top(c.damage, 8)}`);
  for (const e of c.examples) console.log(`          ${e}`);
}
