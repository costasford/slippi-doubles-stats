#!/usr/bin/env node
// Doubles stats CLI — reads one or more .slp files and prints real
// conversion/combo/kill stats for doubles replays, which upstream
// @slippi/slippi-js refuses to compute at all (hard-gated to 2 players).
//
// Usage:
//   node cli.mjs path/to/replay.slp
//   node cli.mjs path/to/folder --json
//   node cli.mjs path/to/replay.slp --out stats.json
//   node cli.mjs path/to/folder --dolphin highlights.json

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { characters } from "@slippi/slippi-js/node";
import { statsFromReplay } from "./index.mjs";
import { gameTimeline } from "./src/timeline.mjs";
import { gameHighlights, nightHighlights } from "./src/highlights.mjs";
import { playbackQueue } from "./src/dolphinPlayback.mjs";

// process.env as a plain copy, read faster than Node's own (scripts/lib/plain-env.mjs says why and what it was measured
// over); written here, not imported, because the package's files leave scripts/ out.
process.env = { ...process.env };

const USAGE = `usage: node cli.mjs <replay.slp | folder> [--json] [--out file.json] [--dolphin file.json]

  <replay.slp | folder>  one replay, or a folder searched for .slp files in its subfolders too
  --json                 every game's stats as JSON on stdout, in place of the summary
  --out, -o <file>       the same JSON written to a file
  --dolphin <file>       the games' highlights (src/highlights.mjs: the night's biggest punish, fastest stock, team
                         punish, 1v2 stock and every comeback) written as a Slippi playback Dolphin queue, the replays
                         by their full paths; open it with the playback Dolphin's -i <file> (README.md, "CLI")
  --help, -h             this help

The JSON is a list, one entry per replay: { file, settings, stats } or { file, error }.
README.md, "CLI", lists the stats' fields.`;

let parsed;
try {
  parsed = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    strict: true,
    options: {
      json: { type: "boolean", default: false },
      out: { type: "string", short: "o" },
      dolphin: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
} catch (error) {
  fail(error.message);
}

if (parsed.values.help) {
  console.log(USAGE);
  process.exit(0);
}
if (parsed.positionals.length !== 1) fail("Provide exactly one replay or folder path.");
const [target] = parsed.positionals;
const asJson = parsed.values.json;
const outFile = parsed.values.out ?? null;
const dolphinFile = parsed.values.dolphin ?? null;

let stat;
try {
  stat = fs.statSync(target);
} catch (error) {
  fail(`Unable to read ${target}: ${error.code === "ENOENT" ? "path does not exist" : error.message}`);
}

if (!stat.isDirectory() && path.extname(target).toLowerCase() !== ".slp") fail(`Expected a .slp replay or folder, received ${target}`);
if (outFile && path.resolve(outFile) === path.resolve(target)) fail("The output path must not overwrite the input replay.");
if (dolphinFile && path.resolve(dolphinFile) === path.resolve(target)) fail("The Dolphin file must not overwrite the input replay.");
// Recursively, because replay collections are kept in dated subfolders and a
// flat readdirSync quietly answered for a fraction of one: over the collection
// this project is developed against it found 2,416 of 5,362 replays -- the rest
// sitting in 13 subdirectories -- and exited 0 as though that were the lot. A
// silent partial answer is worse than the "no .slp files found" error the same
// code gives for a tree with nothing at the top level. Every walk() in scripts/
// already recurses; this was the one place that did not.
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : entry.name.toLowerCase().endsWith(".slp") ? [path.join(dir, entry.name)] : []))
    .sort();
const files = stat.isDirectory() ? walk(target) : [target];

if (files.length === 0) {
  fail(`No .slp files found at ${target}`);
}

const results = [];
// Each game's highlights, worked while its frames are at hand (only with --dolphin): the same rules as the page's.
const highlighted = [];
for (const file of files) {
  try {
    // The same computation as the web page's (src/statsFromReplay.mjs), the flag bytes and the final item copies read off the file.
    const read = statsFromReplay(file);
    if (!read) {
      results.push({ file, error: "no settings (corrupt or empty replay)" });
      continue;
    }
    results.push({ file, settings: read.settings, stats: read.stats });
    if (dolphinFile) {
      const frames = read.game.getFrames();
      const timeline = gameTimeline(frames, read.settings, read.stats);
      highlighted.push({ gameKey: file, gameIndex: highlighted.length, highlights: gameHighlights(frames, read.settings, read.stats, timeline) });
    }
  } catch (err) {
    results.push({ file, error: err.message });
    if (process.env.DEBUG) console.error(err.stack);
  }
}

if (dolphinFile) {
  // The night's picks in play order, each clip by the replay's full path: the CLI knows it, where the page must ask.
  const picks = nightHighlights(highlighted);
  const queue = playbackQueue(picks.flatMap((h) => h.clips.map(([startFrame, endFrame]) => ({ path: path.resolve(h.gameKey), startFrame, endFrame }))));
  fs.writeFileSync(dolphinFile, JSON.stringify(queue, null, 2), "utf8");
  console.error(`wrote ${dolphinFile}: ${picks.length} highlight${picks.length === 1 ? "" : "s"}, ${queue.queue.length} clip${queue.queue.length === 1 ? "" : "s"}`);
  for (const h of picks) console.error(`  ${path.basename(h.gameKey)}  ${h.kinds.join(" + ")}  frames ${h.clips.map(([a, b]) => `${a}-${b}`).join(", ")}`);
}

if (asJson || outFile) {
  const json = JSON.stringify(results, null, 2);
  if (outFile) {
    fs.writeFileSync(outFile, json, "utf8");
    console.error(`wrote ${outFile}`);
  } else {
    console.log(json);
  }
} else if (!dolphinFile) {
  results.forEach((r) => printSummary(r));
}
if (results.some((result) => result.error)) process.exitCode = 1;

function fail(message) {
  console.error(`error: ${message}`);
  console.error(USAGE.split(/\r?\n/)[0]);
  process.exit(1);
}

function printSummary({ file, settings, stats, error }) {
  console.log(`\n=== ${path.basename(file)} ===`);
  if (error) {
    console.log(`  error: ${error}`);
    return;
  }
  const playerCount = settings.players.length;
  const isTeams = settings.isTeams ?? false;
  console.log(`  players: ${playerCount}${isTeams ? " (teams)" : ""}, mode: ${playerCount === 2 ? "singles" : "doubles/ffa"}`);

  const charByIndex = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  // Named, not numbered. Every other part of this codebase reads characters
  // by name (src/framedata.mjs is keyed on them), and the one place a person
  // actually looks was printing the raw id.
  const charName = (id) => characters.getCharacterName(id) ?? `char${id}`;
  console.log(`  characters: ${settings.players.map((p) => `P${p.playerIndex}=${charName(p.characterId)}${isTeams ? `/team${p.teamId}` : ""}`).join(", ")}`);

  const { resolvedHitCount, unresolvedHitCount } = stats.resolution;
  const totalHits = resolvedHitCount + unresolvedHitCount;
  const resolvedPct = totalHits ? ((resolvedHitCount / totalHits) * 100).toFixed(1) : "0.0";
  console.log(`  attacker resolution: ${resolvedHitCount}/${totalHits} damage frames resolved (${resolvedPct}%), ${unresolvedHitCount} genuinely open`);

  // The two kinds of damage that sit in no punish: hits that put nobody in
  // hitstun, and the magnifying glass, which nobody landed at all.
  const { magnifyingGlass, flinchlessHitCount, flinchlessUnresolvedCount } = stats.resolution;
  if (flinchlessHitCount || magnifyingGlass?.ticks) {
    console.log(
      `  outside every punish: ${flinchlessHitCount} flinchless hits, ${flinchlessHitCount - flinchlessUnresolvedCount} of them attributed; ` +
        `${magnifyingGlass?.damage ?? 0}% to the magnifying glass over ${magnifyingGlass?.ticks ?? 0} ticks`,
    );
  }
  // A Donkey Kong's 10% as the fighter he carries mashes free, which nobody dealt either.
  const { cargoBreakouts } = stats.resolution;
  if (cargoBreakouts?.count) {
    console.log(`  dealt by nobody: ${cargoBreakouts.damage}% to Donkey Kong over ${cargoBreakouts.count} Kong Karry breakout${cargoBreakouts.count === 1 ? "" : "s"}`);
  }

  console.log(`  conversions: ${stats.conversions.length}, combos: ${stats.combos.length}`);
  console.log("  overall:");
  stats.overall.forEach((o) => {
    console.log(
      `    P${o.playerIndex}: ${o.conversionCount} openings, ${o.killCount} kills, ${o.totalDamage.toFixed(1)}% damage dealt, ` +
        `damage/opening=${o.damagePerOpening.ratio != null ? o.damagePerOpening.ratio.toFixed(1) : "n/a"}`,
    );
  });
}
