#!/usr/bin/env node
// Doubles stats CLI — reads one or more .slp files and prints real
// conversion/combo/kill stats for doubles replays, which upstream
// @slippi/slippi-js refuses to compute at all (hard-gated to 2 players).
//
// Usage:
//   node cli.mjs path/to/replay.slp
//   node cli.mjs path/to/folder --json
//   node cli.mjs path/to/replay.slp --out stats.json

import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "./src/computeDoublesStats.mjs";

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith("--"));
const asJson = args.includes("--json");
const outIdx = args.indexOf("--out");
const outFile = outIdx !== -1 ? args[outIdx + 1] : null;

if (!target) {
  console.error("usage: node cli.mjs <replay.slp | folder> [--json] [--out file.json]");
  process.exit(1);
}

const stat = fs.statSync(target);
const files = stat.isDirectory()
  ? fs
      .readdirSync(target)
      .filter((f) => f.toLowerCase().endsWith(".slp"))
      .map((f) => path.join(target, f))
  : [target];

if (files.length === 0) {
  console.error(`No .slp files found at ${target}`);
  process.exit(1);
}

const results = [];
for (const file of files) {
  try {
    const game = new SlippiGame(file);
    const settings = game.getSettings();
    if (!settings) {
      results.push({ file, error: "no settings (corrupt or empty replay)" });
      continue;
    }
    const stats = computeDoublesStats(game);
    results.push({ file, settings, stats });
  } catch (err) {
    results.push({ file, error: err.message });
    if (process.env.DEBUG) console.error(err.stack);
  }
}

if (asJson || outFile) {
  const json = JSON.stringify(results, null, 2);
  if (outFile) {
    fs.writeFileSync(outFile, json, "utf8");
    console.error(`wrote ${outFile}`);
  } else {
    console.log(json);
  }
} else {
  results.forEach((r) => printSummary(r));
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
  console.log(`  characters: ${settings.players.map((p) => `P${p.playerIndex}=char${p.characterId}${isTeams ? `/team${p.teamId}` : ""}`).join(", ")}`);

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

  console.log(`  conversions: ${stats.conversions.length}, combos: ${stats.combos.length}`);
  console.log("  overall:");
  stats.overall.forEach((o) => {
    console.log(
      `    P${o.playerIndex}: ${o.conversionCount} openings, ${o.killCount} kills, ${o.totalDamage.toFixed(1)}% damage dealt, ` +
        `damage/opening=${o.damagePerOpening.ratio != null ? o.damagePerOpening.ratio.toFixed(1) : "n/a"}`,
    );
  });
}
