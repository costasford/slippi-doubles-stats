// Does one swing ever hit the same player twice?
//
// A swing that already hit the victim can't be what hit them again
// (swingAlreadyHitVictim in src/resolveAttacker.mjs), but only a move with a
// single hit window is treated that way: a move listed with more than one
// window — a clean hit then a late one, like Sheik's back aerial (4-7, then
// 8-19) — might refresh its hitboxes between them. Melee keeps, for each hit
// group, a list of who its hitboxes have already hit: a hitbox spawned while
// another of its group is active takes that list over, and one spawned with
// none active starts empty (ftColl_800768A0 in src/melee/ft/ftcoll.c), and a
// move's script can also clear it. Which moves do that is in their scripts,
// not the frame data, so this measures it: for every labelled hit that
// connected cleanly — the credited attacker froze fresh on that frame without
// being hit, their counter inside one of the move's windows — whether they
// had already cleanly hit the same player earlier in the same uninterrupted
// swing (same action state, its frame counter never going back, never
// knocked into a damage animation in between). Anything else the game still
// credits to them — a magnifying-glass tick, a death, damage their last hit
// is still named for — isn't a hit of this swing and isn't counted. Per move
// it prints the clean hits, the swings that hit the same player cleanly
// again, and how many of those crossed from one window to another, with every
// such re-hit listed; --out writes the per-move numbers as JSON for
// scripts/build-spent-span.mjs. Ice Climbers are left out: Nana repeats
// Popo's swing under the same index.
//
// Since 20 Nov 2026 (hit-lists; OUTSTANDING.md 7a, "A swing spent by its own hit list -- built") each hit's
// character, the attacker's and the victim's, is read off its own frame, a Zelda and a Sheik transforming (the
// settings' character was read before, so a Zelda's hits counted as her Sheik's); and a re-hit across a hit list
// the state's own script makes in between (newHitListBetween, src/data/hit-lists.json) is not counted "again" --
// the game hits the victim afresh there -- but apart, as `acrossNewList`, its total printed and in --out's JSON.
//
// Usage: node scripts/probe-swing-rehits.mjs <folder> [--from N] [--limit N] [--out file.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitFrameWindows, windowFrame, newHitListBetween } from "../src/framedata.mjs";
import { selectIdOnFrame } from "../src/replayFlags.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", 400);
const outArg = process.argv.indexOf("--out");
const OUT = outArg !== -1 ? process.argv[outArg + 1] : null;
const GAP = 60; // frames between two hits on one player that could still be one swing
const DAMAGE = [0x4b, 0x5b]; // DAMAGE_RANGE in src/resolveAttacker.mjs
const inDamage = (state) => state >= DAMAGE[0] && state <= DAMAGE[1];

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
// Which of a move's windows a frame counter falls in, as swingAlreadyHitVictim reads them *(by the counter it is given:
// the resolver reads the script's own clock since, 14 Nov 2026, for a Mr. Game & Watch's 343 and a Mewtwo's 48,
// windowCounter, script-clock; this probe's callers pass the counter)*, folded as the rule folds it since 20 Nov 2026
// (windowFrame, last-frame, src/framedata.mjs).
function windowOf(windows, counter, name, state) {
  for (let i = 0; i < windows.length; i++) {
    const f = windowFrame(name, state, counter, windows[i].totalFrames);
    if (f >= windows[i].start && f <= windows[i].end) return i;
  }
  return -1;
}
// Hitlag that started on this frame, rather than hitlag left over and counting down.
const fresh = (now, before) => now.hitlagRemaining > 0 && now.hitlagRemaining !== before.hitlagRemaining - 1;

// "Character state" -> { character, actionStateId, windows, cleanHits, rehits, crossWindow, acrossNewList, samples }
const moves = new Map();
let games = 0;
let labelled = 0;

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
  games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  // The character a fighter is on the frame: a Zelda and a Sheik transform, and the settings name the one picked
  // (until 20 Nov 2026 the settings' name was read, so a Zelda's hits counted as her Sheik's and the reverse).
  const nameOn = (i, post) => characters.getCharacterInfo(selectIdOnFrame(post, cbi.get(i)))?.name ?? "?";
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  // Clean connects only, in frame order (object keys list negative frames last).
  const hitsBy = new Map(); // "attacker>victim" -> [{ k, name, state, counter }]
  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    for (const v of idxs) {
      const now = P(k, v);
      const before = P(k - 1, v);
      if (!now || !before || !(now.percent - before.percent > 0.001)) continue;
      const a = now.lastHitBy;
      if (a == null || !idxs.includes(a) || a === v || nameOf(a) === "Ice Climbers") continue;
      labelled++;
      if (now.hitlagRemaining == null || !fresh(now, before)) continue;
      const at = P(k, a);
      const atBefore = P(k - 1, a);
      if (!at || !atBefore || at.hitlagRemaining == null || !fresh(at, atBefore) || at.percent - atBefore.percent > 0.001) continue;
      const name = nameOn(a, at);
      const windows = getMoveHitFrameWindows(name, at.actionStateId);
      if (windowOf(windows, at.actionStateCounter, name, at.actionStateId) === -1) continue;
      const key = `${a}>${v}`;
      if (!hitsBy.has(key)) hitsBy.set(key, []);
      hitsBy.get(key).push({ k, name, state: at.actionStateId, counter: at.actionStateCounter });
    }
  }
  for (const [key, hits] of hitsBy) {
    const [a, v] = key.split(">").map(Number);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      const character = h.name;
      const moveKey = `${character} ${h.state}`;
      if (!moves.has(moveKey)) moves.set(moveKey, { character, actionStateId: h.state, windows: getMoveHitFrameWindows(character, h.state), cleanHits: 0, rehits: 0, crossWindow: 0, acrossNewList: 0, samples: [] });
      const m = moves.get(moveKey);
      m.cleanHits++;
      const prev = hits[i - 1];
      if (!prev || prev.state !== h.state || prev.name !== h.name || h.k - prev.k > GAP) continue;
      // One uninterrupted swing from the earlier hit to this one?
      let same = true;
      for (let t = prev.k + 1; t <= h.k && same; t++) {
        const now = P(t, a);
        const before = P(t - 1, a);
        if (!now || !before || inDamage(now.actionStateId) || now.actionStateId !== h.state || now.actionStateCounter < before.actionStateCounter) same = false;
      }
      if (!same) continue;
      // A re-hit across a new hit list is the script's own (hit-lists, newHitListBetween): no sign that one window is
      // not one list, counted apart.
      if (newHitListBetween(character, h.state, prev.counter, h.counter)) {
        m.acrossNewList++;
        continue;
      }
      m.rehits++;
      const w1 = windowOf(m.windows, prev.counter, m.character, m.actionStateId);
      const w2 = windowOf(m.windows, h.counter, m.character, m.actionStateId);
      if (w1 !== w2) m.crossWindow++;
      m.samples.push(`${base} f${prev.k}->f${h.k}  P${a} ${character} st=${h.state} counters ${prev.counter}->${h.counter} (window ${w1}->${w2})  victim P${v} ${nameOn(v, P(h.k, v))}`);
    }
  }
}

const rows = [...moves.values()].sort((x, y) => y.cleanHits - x.cleanHits);
const fmtWindows = (ws) => (ws.length ? ws.map((w) => `${w.start}-${w.end}`).join(",") : "none");
console.log(`replays ${FROM + 1}-${LIMIT} of ${root}: ${games} games with 3+ players, ${labelled} labelled hits (Ice Climbers left out)\n`);
console.log(`moves listed with 2+ hit windows: clean hits, swings that cleanly hit the same player again, of those across windows`);
console.log(`${"clean".padStart(7)}${"again".padStart(7)}${"across".padStart(8)}  ${"move".padEnd(24)}windows`);
for (const m of rows) {
  if (m.windows.length < 2) continue;
  console.log(`${String(m.cleanHits).padStart(7)}${String(m.rehits).padStart(7)}${String(m.crossWindow).padStart(8)}  ${`${m.character} ${m.actionStateId}`.padEnd(24)}${fmtWindows(m.windows)}`);
}
console.log(`\nsingle-window moves that cleanly hit the same player again in one swing:`);
for (const m of rows) {
  if (m.windows.length !== 1 || m.rehits === 0) continue;
  console.log(`${String(m.cleanHits).padStart(7)}${String(m.rehits).padStart(7)}${String(m.crossWindow).padStart(8)}  ${`${m.character} ${m.actionStateId}`.padEnd(24)}${fmtWindows(m.windows)}`);
}
const across = rows.filter((m) => m.acrossNewList > 0);
console.log(`\nre-hits across a hit list the state's script makes in between, counted apart: ${across.reduce((n, m) => n + m.acrossNewList, 0)}` +
  ` over ${across.length} moves`);
console.log(`\nevery clean re-hit by a move listed with 2+ windows:`);
for (const m of rows) if (m.windows.length >= 2) for (const s of m.samples) console.log(`  ${s}`);

if (OUT) {
  const out = {
    root,
    from: FROM,
    limit: LIMIT,
    games,
    moves: rows.map(({ samples, ...m }) => m),
  };
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2), "utf8");
  console.log(`\nper-move numbers written to ${OUT}`);
}
