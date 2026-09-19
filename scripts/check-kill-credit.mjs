// Does the tool credit kills to the player the game credits them to?
//
// Melee awards a KO to one slot: the fighter's x18c4_source_ply, the same
// field the replays carry as lastHitBy, read by the death handler in
// ft_0D31.c — and if it holds 6 the death is a self-destruct and nobody is
// credited. The stats here credit a kill to conversion.lastHitBy, which is
// the *first* attacker the punish was attributed to, matching upstream
// slippi-js's semantics. In singles those are usually the same player. In
// doubles they need not be: a partner finishing somebody else's punish gets
// the KO from the game and nothing from the stats.
//
// This walks every death, takes the game's own credit from the victim's
// lastHitBy on the frame the stock went (or the last frame it was valid,
// since a grab wipes it), and compares three answers against it: the
// conversion's first attacker, its last attacker, and what resolveAttacker
// makes of the killing hit itself.
//
// Usage: node scripts/check-kill-credit.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { didDie } from "../src/doublesKnockouts.mjs";

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const INVALID = 6;
const LOOKBACK = 300; // the same reach src/doublesKnockouts.mjs uses

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

let games = 0;
let deaths = 0;
let totalsRight = 0;
let totalsWrong = 0;
let toolKills = 0;
let realKills = 0;
let punishKills = 0;
const totalSamples = [];
let selfDestructs = 0;
let noCredit = 0;
const agree = { credited: 0, last: 0 };
const disagree = { credited: 0, last: 0 };
const missing = { credited: 0, last: 0 };
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game);
  } catch {
    continue;
  }
  games++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const nameOf = (i) => (i === null || i === undefined ? "nobody" : (characters.getCharacterInfo(settings.players.find((x) => x.playerIndex === i)?.characterId)?.name ?? `P${i}`));
  // End to end: the kill counts the tool reports against the game's own, one
  // KO per death to whoever the victim's lastHitBy named — counting only kills
  // on the other team, which is the scope the stats themselves use (a player
  // who KOs their own partner is not credited with a kill there).
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const gameKills = new Map(idxs.map((i) => [i, 0]));
  for (const p of idxs) {
    let prev = null;
    for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
      const post = frames[k]?.players[p]?.post;
      if (!post) continue;
      // A death, not a fall in the stock count: in teams the count also
      // falls on whoever hands a partner a stock. See src/doublesKnockouts.
      if (didDie(post, prev)) {
        for (let j = k; j >= k - LOOKBACK; j--) {
          const raw = frames[j]?.players[p]?.post?.lastHitBy;
          if (raw === undefined || raw === null) continue;
          if (raw !== INVALID && idxs.includes(raw) && raw !== p) {
            if (teamOf.get(raw) !== teamOf.get(p)) gameKills.set(raw, gameKills.get(raw) + 1);
            break;
          }
          if (raw === p) break;
        }
      }
      prev = post;
    }
  }
  for (const [i, overall] of Object.entries(stats.overall ?? {})) {
    const idx = overall.playerIndex ?? Number(i);
    if (!idxs.includes(idx)) continue;
    const ours = overall.koCount ?? overall.killCount ?? 0;
    const theirs = gameKills.get(idx) ?? 0;
    toolKills += ours;
    realKills += theirs;
    punishKills += overall.killCount ?? 0;
    if (ours === theirs) totalsRight++;
    else {
      totalsWrong++;
      if (totalSamples.length < 8) totalSamples.push(`${path.basename(file)} P${idx} ${nameOf(idx)}: the tool says ${ours}, the game says ${theirs}`);
    }
  }
  const killing = stats.conversions.filter((c) => c.didKill);
  for (const conversion of killing) {
    const victim = conversion.playerIndex;
    const end = conversion.endFrame;
    deaths++;
    // The game's own credit: the last valid lastHitBy this victim carried
    // before the stock went. A grab wipes it to 6, and so does the death.
    let credited = null;
    for (let k = end; k >= end - LOOKBACK; k--) {
      const raw = frames[k]?.players[victim]?.post?.lastHitBy;
      if (raw === undefined || raw === null) continue;
      if (raw !== INVALID && idxs.includes(raw) && raw !== victim) {
        credited = raw;
        break;
      }
      if (raw === victim) break;
    }
    if (credited === null) {
      selfDestructs++;
      continue;
    }
    const first = conversion.killedBy ?? conversion.lastHitBy;
    const last = conversion.moves?.length ? conversion.moves[conversion.moves.length - 1].playerIndex : null;
    for (const [key, value] of [
      ["credited", first],
      ["last", last],
    ]) {
      if (value === null || value === undefined) missing[key]++;
      else if (value === credited) agree[key]++;
      else disagree[key]++;
    }
    if (first !== credited && samples.length < 12) {
      samples.push(`${path.basename(file)} f${end}: ${nameOf(victim)} died; the game credits P${credited} ${nameOf(credited)}, the stats credit P${first} ${nameOf(first)}${last !== null && last !== undefined ? `, last hit P${last} ${nameOf(last)}` : ""}`);
    }
  }
}

console.log(`${games} games, ${deaths} deaths the stats call kills`);
console.log(`  the game credits nobody (a self-destruct, or its slot was wiped): ${selfDestructs}`);
const scored = deaths - selfDestructs;
for (const key of ["credited", "last"]) {
  const label = key === "credited" ? "who the stats credit the kill to" : "the conversion's last hit";
  console.log(`  ${label}: agrees with the game on ${agree[key]} of ${scored} (${scored ? ((100 * agree[key]) / scored).toFixed(2) : 0}%), differs on ${disagree[key]}, missing on ${missing[key]}`);
}
console.log(`
KOs counted: the tool's koCount ${toolKills}, the game ${realKills} — ${realKills ? ((100 * toolKills) / realKills).toFixed(1) : 0}% of them`);
console.log(`its punish-scoped killCount, for comparison: ${punishKills} (${realKills ? ((100 * punishKills) / realKills).toFixed(1) : 0}%)`);
console.log(`per-player KO totals against the game's own: ${totalsRight} right, ${totalsWrong} wrong`);
for (const t of totalSamples) console.log(`  ${t}`);
console.log("");
for (const s of samples) console.log(`  ${s}`);
