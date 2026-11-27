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
import { readStateFlags, readItemCopies } from "../src/replayFlags.mjs";

// The stats as the page and the CLI compute them, the post-frame flags and a rollback's final item copies passed
// (cli.mjs, web/src/worker.ts), since 27 Nov 2026; --bare calls computeDoublesStats(game) alone, as every run of this
// check did before that day.
const BARE = process.argv.includes("--bare");
const shipped = (file) => (BARE ? {} : { flags: readStateFlags(file), itemCopies: readItemCopies(file) });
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
// Deaths where the game itself names nobody: its slot held the sentinel, or
// the victim's own port. The tool goes beyond the game on some of these on
// purpose, so they are reported rather than scored.
let blankAtDeath = 0;
let noCredit = 0;
let koScored = 0;
let koAgree = 0;
let koDiffer = 0;
let koBlank = 0;
let koBlankNobody = 0;
let koBlankNamed = 0;
let totalsExplained = 0;
const koSamples = [];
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
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  games++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const nameOf = (i) => (i === null || i === undefined ? "nobody" : (characters.getCharacterInfo(settings.players.find((x) => x.playerIndex === i)?.characterId)?.name ?? `P${i}`));
  // End to end: the kill counts the tool reports against the game's own, one
  // KO per death to whoever the victim's lastHitBy named at the death —
  // counting only kills on the other team, which is the scope the stats
  // themselves use (a player who KOs their own partner is not credited with a
  // kill there).
  //
  // The slot is read at the death and nowhere else. This used to scan back up
  // to 300 frames for an older still-valid value, which is not what Melee
  // does — ft_0D31.c reads x18c4_source_ply once, at the death, and credits
  // nobody if it holds the sentinel — and it was also exactly what
  // src/doublesKnockouts did, so the two agreed by sharing a method rather
  // than by being right. A reference that runs the algorithm it is checking
  // cannot find a fault in it.
  //
  // Deaths whose slot is blank are counted apart rather than folded in. The
  // game names nobody on those, and a figure that quietly credits somebody
  // there is not the game's count of anything.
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
        const raw = post.lastHitBy;
        if (raw !== INVALID && raw !== null && raw !== undefined && idxs.includes(raw) && raw !== p) {
          if (teamOf.get(raw) !== teamOf.get(p)) gameKills.set(raw, gameKills.get(raw) + 1);
        } else {
          blankAtDeath++;
        }
      }
      prev = post;
    }
  }
  // KO by KO (since 27 Nov 2026). The totals below can agree while two KOs are wrong in opposite directions, and they
  // part on purpose where the slot is blank and the tool credits somebody, so a total alone cannot say which. Each of
  // the stats' own knockouts is read against its victim's slot on its death frame, the game's rule: scored where the
  // slot names another player, counted apart where it is blank or the victim's own. A player's total is then explained
  // where it is the game's plus the blank-slot KOs on the other team the tool gave them.
  const blankGiven = new Map(idxs.map((i) => [i, 0]));
  for (const ko of stats.knockouts ?? []) {
    const raw = frames[ko.frame]?.players[ko.victimIndex]?.post?.lastHitBy;
    if (raw !== INVALID && raw !== null && raw !== undefined && idxs.includes(raw) && raw !== ko.victimIndex) {
      koScored++;
      if (ko.killerIndex === raw) koAgree++;
      else {
        koDiffer++;
        if (koSamples.length < 12) koSamples.push(`${path.basename(file)} f${ko.frame}: ${nameOf(ko.victimIndex)} died; the slot names P${raw} ${nameOf(raw)}, the tool credits P${ko.killerIndex} ${nameOf(ko.killerIndex)}`);
      }
    } else {
      koBlank++;
      if (ko.killerIndex === null || ko.killerIndex === undefined) koBlankNobody++;
      else {
        koBlankNamed++;
        if (teamOf.get(ko.killerIndex) !== teamOf.get(ko.victimIndex)) blankGiven.set(ko.killerIndex, (blankGiven.get(ko.killerIndex) ?? 0) + 1);
      }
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
    if (ours === theirs + (blankGiven.get(idx) ?? 0)) totalsExplained++;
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
    // Not the game's credit — the last valid lastHitBy this victim carried at
    // any point before the stock went, which is a different and looser thing.
    // A grab wipes the slot to 6, and so does the death, so this reaches back
    // past both. It answers "did the punish end on whoever had most recently
    // hit them", which is what the two figures below are about; the strict
    // question, what the game itself would credit, is the death-frame read in
    // the KO count above.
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
console.log(`deaths where the game's own slot named nobody at the death (not scored): ${blankAtDeath}`);
console.log(`its punish-scoped killCount, for comparison: ${punishKills} (${realKills ? ((100 * punishKills) / realKills).toFixed(1) : 0}%)`);
console.log(`per-player KO totals against the game's own: ${totalsRight} right, ${totalsWrong} wrong`);
for (const t of totalSamples) console.log(`  ${t}`);
console.log(`KO by KO against the slot at the death: the tool agrees on ${koAgree} of ${koScored} where it names a player (${koScored ? ((100 * koAgree) / koScored).toFixed(2) : 0}%), differs on ${koDiffer}`);
console.log(`  blank or own slot at the death: ${koBlank}, the tool crediting nobody on ${koBlankNobody} and a player on ${koBlankNamed}`);
console.log(`per-player KO totals that are the game's plus the blank-slot KOs the tool gave them: ${totalsExplained} of ${totalsRight + totalsWrong}`);
for (const s of koSamples) console.log(`  ${s}`);
console.log("");
for (const s of samples) console.log(`  ${s}`);
