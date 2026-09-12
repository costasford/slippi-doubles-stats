// Do the vendored hit windows match where moves really hit?
//
// When a hitbox connects, its owner freezes in hitlag on that frame along with
// whoever it hit, and their animation counter stops where the hit happened. So
// every labelled hit whose credited attacker froze fresh on the damage frame
// (without being hit themselves) records exactly which frame of which move
// connected, in the counter units the resolver compares against. Aggregated
// per (character, action state), that shows any move whose frame data puts its
// hits somewhere else — Samus's forward aerial, whose windows in the vendored
// data (6-7, 13-14, ...) sit two frames after where SSBWiki and the replays
// put them (4-5, 11-12, ...).
//
// Data corrections take their evidence from replays outside both scored
// slices, so run this with --from 600.
//
// Usage: node scripts/audit-hit-windows.mjs <folder> [--from N] [--limit N] [--min N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, moves } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows } from "../src/framedata.mjs";

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 600);
const LIMIT = opt("--limit", 1400);
const MIN_HITS = opt("--min", 5);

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

const moveName = (id) => {
  try {
    return moves.getMoveShortName(id) ?? String(id);
  } catch {
    return String(id);
  }
};

// "Character|state" -> { hits, counters: Map(counter -> n), recorded: Map(move -> n), example }
const rows = new Map();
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
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    // Who the game credits with a hit on this frame.
    const credited = new Set();
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp || !(po.percent > pp.percent + 0.001)) continue;
      if (!freshHitlag(po, pp)) continue;
      if (po.lastHitBy != null && idxs.includes(po.lastHitBy) && po.lastHitBy !== v) credited.add(po.lastHitBy);
    }
    for (const a of credited) {
      const now = f.players[a]?.post;
      const before = prev.players[a]?.post;
      if (!now || !before || now.percent > before.percent) continue;
      // Popo, or Nana: whichever of the two froze is the one whose hitbox connected.
      const bodies = [[now, before]];
      const nana = f.followers?.[a]?.post;
      if (nana) bodies.push([nana, prev.followers?.[a]?.post]);
      const character = characters.getCharacterInfo(cbi.get(a))?.name ?? "?";
      for (const [body, bodyBefore] of bodies) {
        if (!freshHitlag(body, bodyBefore)) continue;
        const key = `${character}|${body.actionStateId}`;
        const row = rows.get(key) ?? { hits: 0, counters: new Map(), recorded: new Map(), example: null };
        row.hits++;
        const counter = Math.round(body.actionStateCounter);
        row.counters.set(counter, (row.counters.get(counter) || 0) + 1);
        const rec = moveName(body.lastAttackLanded);
        row.recorded.set(rec, (row.recorded.get(rec) || 0) + 1);
        row.example ??= `${path.basename(file)} f${k}`;
        rows.set(key, row);
      }
    }
  }
}

const fmtW = (ws) => (ws.length ? ws.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",") + `/${ws[0].totalFrames}` : "no data");
const report = [];
for (const [key, row] of rows) {
  if (row.hits < MIN_HITS) continue;
  const [character, stateStr] = key.split("|");
  const state = Number(stateStr);
  const windows = getMoveHitFrameWindows(character, state);
  let outside = 0;
  for (const [counter, n] of row.counters) {
    const inside = windows.some(({ totalFrames, start, end }) => {
      const f = counter % totalFrames;
      return f >= start && f <= end;
    });
    if (!inside) outside += n;
  }
  report.push({ character, state, row, windows, outside });
}
report.sort((a, b) => b.outside - a.outside || b.row.hits - a.row.hits);

console.log(`replays ${FROM + 1}-${LIMIT} (${files} doubles games): hits whose credited attacker froze fresh, by the attacker's state\n`);
console.log("character        state  hits outside  recorded as       vendored windows          counters at the hit (count)");
for (const { character, state, row, windows, outside } of report) {
  if (!outside) continue;
  const recorded = [...row.recorded].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m, n]) => `${m}x${n}`).join(" ");
  const counters = [...row.counters].sort((a, b) => a[0] - b[0]).map(([c, n]) => `${c}(${n})`).join(" ");
  console.log(`${character.padEnd(16)} ${String(state).padStart(5)} ${String(row.hits).padStart(5)} ${String(outside).padStart(7)}  ${recorded.padEnd(17)} ${fmtW(windows).padEnd(25)} ${counters}`);
}
const inside = report.filter((r) => !r.outside);
console.log(`\n${inside.length} (character, state) pairs with ${MIN_HITS}+ hits had every hit inside their windows; ${report.length - inside.length} had some outside.`);
