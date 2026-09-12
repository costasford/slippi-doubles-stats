// Is each special action state matched to the right move's frame data?
//
// framedata.mjs used to find a special's frame data by subtracting a fixed 47
// from its action state; it now reads the state's animation from each
// character's motion-state table in Melee's decomp
// (src/data/special-states.json). This checks both against what the game
// itself records. For every labelled hit the game credits to a player in a
// special state, it takes the move ID the game records for that player
// (lastAttackLanded: 18 neutral B, 19 side B, 20 up B, 21 down B) and whether
// they're airborne, and sets them beside the subaction each mapping picks. A
// state whose recorded move doesn't match the subaction's name is mapped to
// the wrong move. (An aerial state flagged for playing a grounded-looking
// animation isn't always wrong: some characters' aerial specials reuse the
// grounded animation, as Fox's aerial Firefox does.)
//
// Over the first 400 replays, the old offset mismatched 79 (character, state)
// pairs in real hits — Mario's aerial up B read as his Tornado, Jigglypuff's
// Rests on the wrong ground/air side, Marth's aerial up B read as his
// grounded one — and the decomp table 32. None of those 32 is a wrong
// mapping: they're aerial states that reuse a grounded animation (Fox's and
// Falco's aerial Firefox, Falcon's and Ganondorf's Dive catch and throw),
// up Bs that go airborne as they rise, names this check can't read
// ("SpecialHiHoldAir"; the vendored data calls Peach's Toad "SpecialLw"),
// and single hits where the game's recorded move is an earlier projectile.
//
// Usage: node scripts/check-special-state-mapping.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const SPECIAL_STATE_OFFSET = 47;
const LOWEST_SPECIAL_STATE = 341;
const MOVE_ID = { 18: "neutral B", 19: "side B", 20: "up B", 21: "down B" };
const framedata = JSON.parse(fs.readFileSync(new URL("../src/data/framedata.json", import.meta.url), "utf8"));
const decomp = JSON.parse(fs.readFileSync(new URL("../src/data/special-states.json", import.meta.url), "utf8"));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

// character -> subaction index -> the subaction's action name ("SpecialAirHi").
const subactionNames = new Map();
function subactionName(character, subaction) {
  if (subaction == null) return null;
  const key = character === "Ice Climbers" ? "Popo" : character;
  if (!subactionNames.has(key)) {
    const byIndex = new Map();
    for (const move of Object.values(framedata[key] ?? {})) {
      if (typeof move?.subactionIndex !== "number") continue;
      const m = /ACTION_(\w+?)_figatree/.exec(move.subactionName ?? "");
      byIndex.set(move.subactionIndex, m ? m[1] : move.subactionName ?? "?");
    }
    subactionNames.set(key, byIndex);
  }
  return subactionNames.get(key).get(subaction) ?? null;
}

// What a subaction's name says the move is.
function expected(name) {
  if (!name) return null;
  const move = /Special(?:Air)?N/.test(name) ? 18 : /Special(?:Air)?S/.test(name) ? 19 : /Special(?:Air)?Hi/.test(name) ? 20 : /Special(?:Air)?Lw/.test(name) ? 21 : null;
  return { move, airborne: /SpecialAir|SAir/.test(name) };
}

function verdict(name, topMove, airShare) {
  const want = expected(name);
  if (!want) return name ? "not a special animation" : "no frame data";
  const moveOk = want.move === null || want.move === topMove;
  const airOk = want.airborne ? airShare >= 0.5 : airShare < 0.5;
  if (moveOk && airOk) return "ok";
  return `MISMATCH (${!moveOk ? "move" : ""}${!moveOk && !airOk ? " and " : ""}${!airOk ? "ground/air" : ""})`;
}

const rows = new Map(); // "Character|state" -> { hits, moves: Map, airborne }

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
  for (const k of Object.keys(frames).map(Number)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const po = f.players[v]?.post;
      const pp = prev.players[v]?.post;
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      if (!(isDamaged(po.actionStateId) || isGrabbed(po.actionStateId) || isCommandGrabbed(po.actionStateId))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      const ap = f.players[truth]?.post;
      if (!ap || ap.actionStateId < LOWEST_SPECIAL_STATE) continue;
      const character = characters.getCharacterInfo(cbi.get(truth))?.name ?? "?";
      const key = `${character}|${ap.actionStateId}`;
      const r = rows.get(key) ?? { hits: 0, moves: new Map(), airborne: 0 };
      r.hits++;
      r.moves.set(ap.lastAttackLanded, (r.moves.get(ap.lastAttackLanded) || 0) + 1);
      if (ap.isAirborne) r.airborne++;
      rows.set(key, r);
    }
  }
}

let offsetMismatched = 0;
let decompMismatched = 0;
console.log("character        state  hits  game records                      air   offset picks -> verdict                      decomp picks -> verdict");
for (const [key, r] of [...rows].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
  const [character, stateStr] = key.split("|");
  const state = Number(stateStr);
  const [topMove] = [...r.moves].sort((a, b) => b[1] - a[1])[0];
  const airShare = r.airborne / r.hits;
  const recorded = [...r.moves].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, n]) => `${MOVE_ID[m] ?? `move ${m}`} x${n}`).join(", ");
  const offsetSub = state - SPECIAL_STATE_OFFSET;
  const decompSub = decomp.characters[character]?.states?.[state] ?? null;
  const offsetName = subactionName(character, offsetSub);
  const decompName = subactionName(character, decompSub);
  const ov = verdict(offsetName, topMove, airShare);
  const dv = verdict(decompName, topMove, airShare);
  if (ov.startsWith("MISMATCH")) offsetMismatched++;
  if (dv.startsWith("MISMATCH")) decompMismatched++;
  console.log(
    `${character.padEnd(16)} ${String(state).padStart(5)} ${String(r.hits).padStart(5)}  ${recorded.padEnd(33)} ${`${Math.round(100 * airShare)}%`.padStart(4)}   ${`${offsetName ?? "none"} (${offsetSub}) -> ${ov}`.padEnd(44)} ${decompSub === null ? "not in table" : `${decompName ?? "none"} (${decompSub})`} -> ${dv}`,
  );
}
console.log(`\n(character, state) pairs whose picked move disagrees with what the game records: offset ${offsetMismatched}, decomp table ${decompMismatched}`);
