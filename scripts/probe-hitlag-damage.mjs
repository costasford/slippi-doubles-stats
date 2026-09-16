// Does a hit's freeze follow from its damage?
//
// Melee sets hitlag from the damage dealt with ftCommon_CalcHitlag
// (src/melee/ft/ftcommon.c in the decomp): (int)((int)(dmg * x198 + x19C) *
// mul), taken again by x1A0 for a fighter in Squat or SquatWait, x198 and x19C
// being common data — a third and 3 in the replays. ftCo_Damage.c makes the
// same call for the attacker on the damage applied, so the attacker freezes
// for the plain value, the longest of them when one swing hits several
// players. If that holds
// in the replays, the victim's freeze says how big the hit that froze them was,
// and each candidate's own freeze says whether they landed that hit — useful for
// telling apart two players who both connected on the same frame, and for
// damage made of two parts (a grab release on top of a pummel) that no single
// hitbox deals. This checks both against every labelled hit whose victim froze
// fresh and whose credited attacker froze fresh without being hit.
//
// Usage: node scripts/probe-hitlag-damage.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 400);
const HELD = [223, 232];
const SQUAT = [39, 41];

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
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
const base = (d) => Math.floor(d / 3 + 3);

const tally = new Map();
const bump = (k, n = 1) => tally.set(k, (tally.get(k) || 0) + n);
const byMove = new Map(); // "Character state" -> { n, victimMatch, attackerMatch }
const odd = [];
let files = 0;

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
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp || !(po.percent > pp.percent + 0.001) || !freshHitlag(po, pp)) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const tp = f.players[truth]?.post;
      const tb = prev.players[truth]?.post;
      if (!tp || !tb || tp.percent > tb.percent || !freshHitlag(tp, tb)) continue;
      const d = po.percent - pp.percent;
      const h = po.hitlagRemaining;
      const a = tp.hitlagRemaining;
      const b = base(d);
      const held = inRange(pp.actionStateId, HELD);
      const squat = inRange(pp.actionStateId, SQUAT);
      bump("hits (victim and credited attacker both froze fresh)");
      // The victim's freeze against its own damage.
      let vk;
      if (h === b) vk = "victim freeze = floor(d/3+3)";
      else if (h === Math.floor(b * 1.5)) vk = "victim freeze = electric (x1.5)";
      else if (squat && h === Math.floor(b * (2 / 3))) vk = "victim freeze = crouch cancel (x2/3)";
      else if (h < b) vk = "victim freeze shorter than its damage";
      else vk = "victim freeze longer than its damage";
      bump(`${held ? "held victim" : "free victim"}: ${vk}`);
      // The attacker's freeze against the victim's.
      let ak;
      if (a === h) ak = "attacker freeze = victim's";
      else if (h === Math.floor(a * 1.5)) ak = "victim's = attacker's x1.5 (electric)";
      else if (squat && h === Math.floor(a * (2 / 3))) ak = "victim's = attacker's x2/3 (crouch cancel)";
      else if (a > h) ak = "attacker freeze longer";
      else ak = "attacker freeze shorter";
      bump(`attacker vs victim: ${ak}`);
      const key = `${nameOf(truth)} ${tp.actionStateId}`;
      const m = byMove.get(key) ?? { n: 0, victimMatch: 0, attackerMatch: 0 };
      m.n++;
      if (vk.startsWith("victim freeze =")) m.victimMatch++;
      if (!ak.startsWith("attacker freeze longer") && !ak.startsWith("attacker freeze shorter")) m.attackerMatch++;
      byMove.set(key, m);
      if ((vk.includes("shorter") || vk.includes("longer") || ak.includes("longer") || ak.includes("shorter")) && odd.length < 40) {
        odd.push(`${path.basename(file)} f${k}  victim P${v} ${nameOf(v)} +${d.toFixed(2)} freeze ${h} (floor(d/3+3)=${b})${held ? " held" : ""}  attacker P${truth} ${key} freeze ${a}`);
      }
    }
  }
}

console.log(`replays ${FROM + 1}-${LIMIT} (${files} doubles games)\n`);
for (const [key, n] of [...tally].sort()) console.log(`${String(n).padStart(7)}  ${key}`);
console.log("\nmoves where the freezes most often don't follow the damage (20+ hits):");
const rows = [...byMove].filter(([, m]) => m.n >= 20).map(([k, m]) => ({ k, ...m, vr: m.victimMatch / m.n, ar: m.attackerMatch / m.n }));
for (const r of rows.sort((x, y) => x.vr - y.vr).slice(0, 25)) {
  console.log(`  ${r.k.padEnd(24)} ${String(r.n).padStart(6)} hits   victim matches damage ${(100 * r.vr).toFixed(1)}%   attacker matches victim ${(100 * r.ar).toFixed(1)}%`);
}
console.log("\nexamples that don't match:");
for (const line of odd) console.log(`  ${line}`);
