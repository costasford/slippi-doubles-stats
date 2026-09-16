// Does the game's own attack-instance record name who hit whom?
//
// Melee numbers every new attack from one global counter
// (plStale_IncrementAttackInstance in src/melee/pl/plstale.c, shared by all
// fighters and items), keeps it on the fighter (x206C_attack_instance) and
// the item (xD8C_attack_instance), and stores the one that hit a fighter. From
// Slippi 3.16.0 the replay carries both: each player's post-frame "Instance
// ID" (0x53, a serial id for each new action state across all fighters) and
// "Instance Hit By" (0x51, the instance id of the player or item that last
// hit them), and each item's "Instance ID" (0x2B, inherited from its owner).
// So on a damage frame, the players whose instance id equals the victim's
// instance-hit-by, and the owners of items carrying it, should be who hit
// them. The attacker's instance can have moved on by the damage frame — a new
// action state gets a new id — so each player's and item's ids are searched
// back --lookback frames, and the frame-exact matches are counted apart. For
// every damage frame of every replay recorded by 3.16.0 or later, this
// compares that with the game's lastHitBy where it's valid, and for the
// broken hits (lastHitBy not a player in the game) reports what the instance
// names instead. Every disagreement and every hit it can't match is listed.
//
// Usage: node scripts/probe-instance-attribution.mjs <folder> [--from N] [--limit N] [--lookback N] [--match text]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const optText = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
const opt = (name, fallback) => (optText(name) !== null ? Number(optText(name)) : fallback);
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const LOOKBACK = opt("--lookback", 120);
const MATCH = optText("--match");
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const tally = {
  games: 0,
  labelled: 0,
  agreeExact: 0,
  agreeLookback: 0,
  agreeItem: 0,
  disagree: 0,
  several: 0,
  noMatch: 0,
  zero: 0,
  broken: 0,
  brokenPlayer: 0,
  brokenItem: 0,
  brokenSeveral: 0,
  brokenNoMatch: 0,
  brokenZero: 0,
};
const disagreements = [];
const noMatches = [];
const brokenAnswers = [];

const files = walk(root)
  .slice(FROM, LIMIT)
  .filter((f) => !MATCH || path.basename(f).includes(MATCH));
for (const file of files) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3 || !atLeast(settings.slpVersion, "3.16.0")) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  tally.games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const who = (i) => `P${i} ${characters.getCharacterInfo(cbi.get(i))?.name ?? "?"}`;
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  const F = (t, i) => frames[t]?.followers?.[i]?.post;
  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    for (const v of idxs) {
      const now = P(k, v);
      const before = P(k - 1, v);
      if (!now || !before || !(now.percent - before.percent > 0.001)) continue;
      const inst = now.instanceHitBy;
      const labelled = now.lastHitBy != null && idxs.includes(now.lastHitBy) && now.lastHitBy !== v;
      // Who carries the instance: on the damage frame or the one before, else anywhere in the lookback.
      const carries = (t, p) => !!inst && (P(t, p)?.instanceId === inst || F(t, p)?.instanceId === inst);
      const exact = idxs.filter((p) => p !== v && (carries(k, p) || carries(k - 1, p)));
      let players = exact;
      let via = "exact";
      if (!players.length && inst) {
        players = idxs.filter((p) => {
          if (p === v) return false;
          for (let t = k - 2; t >= k - LOOKBACK; t--) if (carries(t, p)) return true;
          return false;
        });
        via = "lookback";
      }
      const owners = new Set();
      if (inst) {
        for (let t = k; t >= k - LOOKBACK && t >= k - 1 - (players.length ? 0 : LOOKBACK); t--) {
          for (const it of frames[t]?.items ?? []) if (it.instanceId === inst && it.owner != null && idxs.includes(it.owner)) owners.add(it.owner);
        }
      }
      const named = [...new Set([...players, ...owners])];
      const line = `${base} f${k} victim ${who(v)} st=${before.actionStateId}->${now.actionStateId} dmg=${(now.percent - before.percent).toFixed(2)} inst=${inst} lastHitBy=${now.lastHitBy}  players(${via})=[${players.map(who).join(", ")}] itemOwners=[${[...owners].map(who).join(", ")}]`;
      if (labelled) {
        tally.labelled++;
        if (!inst) tally.zero++;
        else if (named.length === 0) {
          tally.noMatch++;
          const nearby = idxs
            .filter((p) => p !== v)
            .map((p) => `${who(p)} st=${P(k, p)?.actionStateId} inst=${P(k, p)?.instanceId}/${P(k - 1, p)?.instanceId}`)
            .join("; ");
          noMatches.push(`${line}  | ${nearby}`);
        } else if (named.length > 1) {
          tally.several++;
          disagreements.push(`SEVERAL   ${line}`);
        } else if (named[0] === now.lastHitBy) {
          if (!players.length) tally.agreeItem++;
          else if (via === "exact") tally.agreeExact++;
          else tally.agreeLookback++;
        } else {
          tally.disagree++;
          disagreements.push(`DISAGREE  ${line}`);
        }
      } else {
        tally.broken++;
        if (!inst) tally.brokenZero++;
        else if (named.length === 0) tally.brokenNoMatch++;
        else if (named.length > 1) tally.brokenSeveral++;
        else if (players.length) tally.brokenPlayer++;
        else tally.brokenItem++;
        brokenAnswers.push(line);
      }
    }
  }
}

const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(2)}%` : "n/a");
console.log(`replays ${FROM + 1}-${LIMIT === Infinity ? "end" : LIMIT}${MATCH ? ` matching "${MATCH}"` : ""} of ${root}: ${tally.games} games recorded by Slippi 3.16.0 or later (lookback ${LOOKBACK})\n`);
console.log(`labelled hits (lastHitBy a player): ${tally.labelled}`);
console.log(`  instance names that same player: ${tally.agreeExact} on the damage frame or the one before, ${tally.agreeLookback} further back, ${tally.agreeItem} only through an item they own — ${pct(tally.agreeExact + tally.agreeLookback + tally.agreeItem, tally.labelled)}`);
console.log(`  instance names someone else: ${tally.disagree}`);
console.log(`  instance names several: ${tally.several}`);
console.log(`  instance matches nobody: ${tally.noMatch}`);
console.log(`  instance-hit-by 0: ${tally.zero}`);
console.log(`broken hits (lastHitBy not a player): ${tally.broken}`);
console.log(`  instance names one player: ${tally.brokenPlayer}, one item owner: ${tally.brokenItem}, several: ${tally.brokenSeveral}, nobody: ${tally.brokenNoMatch}, instance-hit-by 0: ${tally.brokenZero}`);
console.log(`\nevery labelled hit where the instance disagrees or names several:`);
for (const line of disagreements) console.log(`  ${line}`);
console.log(`\nevery labelled hit the instance matches nobody for (with each other player's state and instance now/before):`);
for (const line of noMatches) console.log(`  ${line}`);
console.log(`\nevery broken hit:`);
for (const line of brokenAnswers) console.log(`  ${line}`);
