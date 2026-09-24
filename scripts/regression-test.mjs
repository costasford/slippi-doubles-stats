// Regression check: for genuine singles (n=2) replays, our doubles-aware
// pipeline should reproduce upstream's official game.getStats() output
// exactly (or explain any real difference). This is the check that proves
// the doubles fix doesn't change behavior for the cases upstream already
// gets right.

import { SlippiGame } from "@slippi/slippi-js/node";
import assert from "node:assert/strict";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

const files = ["slp/sheik_vs_ics_yoshis.slp", "slp/pummel.slp", "slp/throwGrab.slp"];

for (const file of files) {
  console.log(`\n=== ${file} ===`);
  const officialGame = new SlippiGame(file);
  const settings = officialGame.getSettings();
  if (!settings) {
    console.log("  no settings, skipping");
    continue;
  }
  console.log(`  players: ${settings.players.length}`);
  if (settings.players.length !== 2) {
    console.log("  not singles, skipping regression check (informational run only)");
    continue;
  }

  const official = officialGame.getStats();
  const ours = computeDoublesStats(new SlippiGame(file));

  const checks = [
    ["conversions.length", official.conversions.length, ours.conversions.length],
    ["combos.length", official.combos.length, ours.combos.length],
    ["stocks.length", official.stocks.length, ours.stocks.length],
  ];
  official.overall.forEach((o, i) => {
    const ourO = ours.overall[i];
    checks.push([`overall[${i}].conversionCount`, o.conversionCount, ourO.conversionCount]);
    checks.push([`overall[${i}].killCount`, o.killCount, ourO.killCount]);
    checks.push([`overall[${i}].totalDamage`, Number(o.totalDamage.toFixed(2)), Number(ourO.totalDamage.toFixed(2))]);
  });

  let allMatch = true;
  for (const [label, expected, actual] of checks) {
    const match = expected === actual;
    if (!match) allMatch = false;
    console.log(`  ${match ? "OK  " : "DIFF"} ${label}: official=${expected} ours=${actual}`);
  }
  console.log(allMatch ? "  ==> MATCH" : "  ==> MISMATCH (see above)");
  assert.ok(allMatch, `${file} differs from upstream`);
}
