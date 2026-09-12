// Which items record their own hits?
//
// resolveViaItem catches a projectile that vanishes on the hit frame, and
// resolveViaNeedleHit a Sheik needle that switches state as it connects. Other
// items do neither — a Peach turnip that bounced off a Sheik for 3.66 changed
// state and flew on — and projectile proximity caps damage at a needle's 3%.
// For every labelled hit, this looks at each item near the victim (on the
// damage frame or the one before) that belongs to someone else, and tallies,
// by item type and state change across the damage frame, how often its owner
// is the player the game credits, the damage, and whether the victim froze.
//
// Usage: node scripts/probe-item-hits.mjs <folder> [--from N] [--limit N] [--radius R]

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
const RADIUS = opt("--radius", 20);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const bump = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);
const top = (map, n = 6) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${k} x${c}`).join(", ") || "-";

const rows = new Map(); // key -> { owner, other, damage: Map, froze, characters: Map, examples: [] }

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
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  for (const k of Object.keys(frames).map(Number)) {
    const itemsNow = frames[k]?.items ?? [];
    const itemsBefore = frames[k - 1]?.items ?? [];
    if (!itemsNow.length && !itemsBefore.length) continue;
    const nowById = new Map(itemsNow.map((it) => [it.spawnId, it]));
    const beforeById = new Map(itemsBefore.map((it) => [it.spawnId, it]));
    const ids = new Set([...nowById.keys(), ...beforeById.keys()]);
    for (const v of idxs) {
      const now = P(k, v);
      const before = P(k - 1, v);
      if (!now || !before) continue;
      const dmg = now.percent - before.percent;
      if (!(dmg > 0.001)) continue;
      const truth = now.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const froze = now.hitlagRemaining != null && now.hitlagRemaining > 0 && !(before.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1);
      for (const id of ids) {
        const n = nowById.get(id);
        const b = beforeById.get(id);
        const it = n ?? b;
        if (it.owner == null || it.owner === v || !idxs.includes(it.owner)) continue;
        const dNow = n ? Math.hypot(n.positionX - now.positionX, n.positionY - now.positionY) : Infinity;
        const dBefore = b ? Math.hypot(b.positionX - before.positionX, b.positionY - before.positionY) : Infinity;
        if (Math.min(dNow, dBefore) > RADIUS) continue;
        const change = !n ? `${b.state}->gone` : !b ? `new->${n.state}` : b.state === n.state ? `${n.state} steady` : `${b.state}->${n.state}`;
        const key = `type ${String(it.typeId).padStart(3)} ${change}`;
        if (!rows.has(key)) rows.set(key, { owner: 0, other: 0, damage: new Map(), froze: 0, characters: new Map(), examples: [] });
        const row = rows.get(key);
        if (it.owner === truth) row.owner++;
        else row.other++;
        bump(row.damage, dmg.toFixed(2));
        if (froze) row.froze++;
        bump(row.characters, name(it.owner));
        if (row.examples.length < 4 && it.owner !== truth) {
          row.examples.push(`${path.basename(file)} f${k} victim P${v} ${name(v)} +${dmg.toFixed(2)} item P${it.owner} ${name(it.owner)} d=${Math.min(dNow, dBefore).toFixed(1)}  game credits P${truth} ${name(truth)} st=${P(k, truth)?.actionStateId}`);
        }
      }
    }
  }
}

console.log(`replays ${FROM + 1}-${LIMIT}, items within ${RADIUS} of a labelled hit's victim, owned by someone else\n`);
for (const [key, row] of [...rows].sort((a, b) => b[1].owner + b[1].other - (a[1].owner + a[1].other))) {
  const total = row.owner + row.other;
  if (total < 5) continue;
  console.log(`${key}: ${total} hits, owner credited ${((100 * row.owner) / total).toFixed(1)}%, victim froze ${((100 * row.froze) / total).toFixed(0)}%  owners: ${top(row.characters, 3)}`);
  console.log(`      damage: ${top(row.damage, 6)}`);
  for (const line of row.examples) console.log(`      not the owner: ${line}`);
}
