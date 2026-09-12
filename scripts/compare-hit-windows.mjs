// Which source's hit windows match where moves really hit?
//
// scripts/fetch-ssbwiki-standard-moves.mjs found standard attacks where
// SSBWiki's page and the vendored slippi-js data disagree about which frames
// are active. The replays settle it. A hitbox that connects freezes its owner
// on that frame, so the attacker's animation counter on the frame their
// hitlag starts is the frame that hit (see scripts/audit-hit-windows.mjs).
// For every move where the two sources differ, this counts the real hits that
// land on frames only one of them lists as active; for the rest, it lists any
// move with hits on frames neither source has.
//
// Data corrections take their evidence from replays outside both scored
// slices, so --from defaults to 600. The counters seen are saved to
// .cache/hit-counters-<from>-<to>.json for further questions.
//
// Usage: node scripts/compare-hit-windows.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import framedata from "../src/data/framedata.json" with { type: "json" };
import wiki from "../src/data/framedata-ssbwiki-moves.json" with { type: "json" };
import specialStates from "../src/data/special-states.json" with { type: "json" };

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 600);
const LIMIT = opt("--limit", 1400);

// The universal action state of each standard attack (slippi-js State enum).
const STATE_MOVE = { 50: "dashattack", 56: "utilt", 57: "dtilt", 63: "usmash", 64: "dsmash", 65: "nair", 66: "fair", 67: "bair", 68: "upair", 69: "dair" };
for (const s of [51, 52, 53, 54, 55]) STATE_MOVE[s] = "ftilt";
for (const s of [58, 59, 60, 61, 62]) STATE_MOVE[s] = "fsmash";
// A character's own states that play a common attack animation (framedata.mjs, COMMON_SUBMOTION_MOVES).
const COMMON_MOVE = { AttackDash: "dashattack", AttackLw3: "dtilt", AttackS4: "fsmash", AttackHi4: "usmash", AttackLw4: "dsmash", AttackAirN: "nair", AttackAirF: "fair", AttackAirB: "bair", AttackAirHi: "upair", AttackAirLw: "dair" };
// The vendored entry each is compared against, as in fetch-ssbwiki-standard-moves.mjs.
const VENDORED_KEYS = { ftilt: ["ftilt_m", "ftilt_h", "ftilt_mh", "ftilt_ml", "ftilt_l"], fsmash: ["fsmash_m", "fsmash_h", "fsmash_mh", "fsmash_ml", "fsmash_l"] };
const VENDORED_NAME = { "Ice Climbers": "Popo" };

function moveOf(character, state) {
  if (STATE_MOVE[state]) return STATE_MOVE[state];
  const common = specialStates.characters[character]?.commonStates?.[state];
  return common ? COMMON_MOVE[common] ?? null : null;
}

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

// "Character|move" -> Map(counter -> hits)
const seen = new Map();
let files = 0;
let fractional = 0;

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
    const credited = new Set();
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp || !(po.percent > pp.percent + 0.001) || !freshHitlag(po, pp)) continue;
      if (po.lastHitBy != null && idxs.includes(po.lastHitBy) && po.lastHitBy !== v) credited.add(po.lastHitBy);
    }
    for (const a of credited) {
      const character = characters.getCharacterInfo(cbi.get(a))?.name ?? "?";
      const bodies = [[f.players[a]?.post, prev.players[a]?.post]];
      if (f.followers?.[a]) bodies.push([f.followers[a].post, prev.followers?.[a]?.post]);
      for (const [now, before] of bodies) {
        if (!now || !before || now.percent > before.percent || !freshHitlag(now, before)) continue;
        const move = moveOf(character, now.actionStateId);
        if (!move) continue;
        if (!Number.isInteger(now.actionStateCounter)) fractional++;
        const key = `${character}|${move}`;
        const counts = seen.get(key) ?? new Map();
        const counter = Math.round(now.actionStateCounter);
        counts.set(counter, (counts.get(counter) || 0) + 1);
        seen.set(key, counts);
      }
    }
  }
}

fs.mkdirSync(new URL("../.cache/", import.meta.url), { recursive: true });
const dump = new URL(`../.cache/hit-counters-${FROM + 1}-${LIMIT}.json`, import.meta.url);
fs.writeFileSync(dump, JSON.stringify(Object.fromEntries([...seen].map(([key, m]) => [key, Object.fromEntries(m)])), null, 1));

function vendored(character, move) {
  const moves = framedata[VENDORED_NAME[character] ?? character] ?? {};
  for (const key of VENDORED_KEYS[move] ?? [move]) {
    if (moves[key]?.hitFrames?.length) return { windows: moves[key].hitFrames, totalFrames: moves[key].totalFrames };
  }
  return null;
}
const activeSet = (windows) => {
  const s = new Set();
  for (const { start, end } of windows) for (let f = start; f <= end; f++) s.add(f);
  return s;
};
const fmt = (windows) => windows.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",");
const list = (m) => [...m].sort((a, b) => a[0] - b[0]).map(([c, n]) => `${c}(${n})`).join(" ") || "-";

console.log(`replays ${FROM + 1}-${LIMIT} (${files} doubles games); hits read off the attacker's frozen counter; ${fractional} counters were fractional and rounded\n`);
const differing = [];
const neitherOnly = [];
for (const [character, moves] of Object.entries(wiki.characters)) {
  for (const [move, w] of Object.entries(moves)) {
    const v = vendored(character, move);
    if (!v || !w.windows?.length) continue;
    const V = activeSet(v.windows);
    const W = activeSet(w.windows);
    const same = [...V].sort().join() === [...W].sort().join() && v.totalFrames === w.totalFrames;
    const counts = seen.get(`${character}|${move}`) ?? new Map();
    const t = { hits: 0, both: 0, vOnly: new Map(), wOnly: new Map(), neither: new Map() };
    for (const [c, n] of counts) {
      t.hits += n;
      const inV = V.has(c % v.totalFrames);
      const inW = w.totalFrames ? W.has(c % w.totalFrames) : W.has(c);
      if (inV && inW) t.both += n;
      else if (inV) t.vOnly.set(c, n);
      else if (inW) t.wOnly.set(c, n);
      else t.neither.set(c, n);
    }
    const row = { character, move, v, w, t };
    if (!same) differing.push(row);
    else if ([...t.neither.values()].reduce((a, b) => a + b, 0) >= 3) neitherOnly.push(row);
  }
}
const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
console.log("moves where the sources differ:");
console.log("character        move        hits  both  vendored-only  wiki-only  neither    vendored | wiki (rev)");
for (const { character, move, v, w, t } of differing) {
  console.log(
    `${character.padEnd(16)} ${move.padEnd(10)} ${String(t.hits).padStart(5)} ${String(t.both).padStart(5)} ${String(sum(t.vOnly)).padStart(14)} ${String(sum(t.wOnly)).padStart(10)} ${String(sum(t.neither)).padStart(8)}    ${fmt(v.windows)}/${v.totalFrames} | ${fmt(w.windows)}/${w.totalFrames} (${w.revision}${w.stripAndTableAgree ? "" : ", strip and table disagree"})`,
  );
  if (t.vOnly.size) console.log(`${" ".repeat(20)}hits only the vendored data explains: ${list(t.vOnly)}`);
  if (t.wOnly.size) console.log(`${" ".repeat(20)}hits only SSBWiki explains:           ${list(t.wOnly)}`);
  if (t.neither.size) console.log(`${" ".repeat(20)}hits neither explains:                ${list(t.neither)}`);
}
console.log("\nmoves where the sources agree but 3+ hits land outside both:");
for (const { character, move, v, t } of neitherOnly) {
  console.log(`${character.padEnd(16)} ${move.padEnd(10)} ${String(t.hits).padStart(5)} hits, ${sum(t.neither)} outside ${fmt(v.windows)}/${v.totalFrames}: ${list(t.neither)}`);
}
