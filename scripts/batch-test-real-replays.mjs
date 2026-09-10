// Stress-test the tool against every real replay in a folder (e.g. the
// user's full D:\Slippi\doubles collection). Catches crashes and reports
// attacker-resolution health (resolved vs genuinely-unresolved damage
// frames) across the whole set. Not part of the regression suite — this is
// a one-off real-world smoke test, invoked manually.
//
// Usage: node scripts/batch-test-real-replays.mjs <folder> [--limit N] [--out file.json]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

const root = process.argv[2];
if (!root) {
  console.error("usage: node scripts/batch-test-real-replays.mjs <folder> [--limit N] [--out file.json]");
  process.exit(1);
}
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : Infinity;
const skipArg = process.argv.indexOf("--skip");
const SKIP = skipArg !== -1 ? Number(process.argv[skipArg + 1]) : 0;
const outArg = process.argv.indexOf("--out");
const OUT = outArg !== -1 ? process.argv[outArg + 1] : null;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const allFiles = walk(root).slice(SKIP, SKIP + LIMIT);
console.log(`Testing ${allFiles.length} replays from ${root} (skip=${SKIP})\n`);

let ok = 0;
let crashed = 0;
let noSettings = 0;
const crashes = [];
let totalResolved = 0;
let totalUnresolved = 0;
const lowResolutionFiles = []; // files where < 90% of hits resolved
const start = Date.now();

for (let i = 0; i < allFiles.length; i++) {
  const file = allFiles[i];
  if ((i + 1) % 250 === 0) {
    console.log(`  ...${i + 1}/${allFiles.length} (${((Date.now() - start) / 1000).toFixed(0)}s elapsed)`);
  }
  try {
    const game = new SlippiGame(file);
    const settings = game.getSettings();
    if (!settings || !settings.players) {
      noSettings++;
      continue;
    }
    const stats = computeDoublesStats(game);
    const { resolvedHitCount, unresolvedHitCount } = stats.resolution;
    totalResolved += resolvedHitCount;
    totalUnresolved += unresolvedHitCount;
    const total = resolvedHitCount + unresolvedHitCount;
    const pct = total ? resolvedHitCount / total : 1;
    if (total > 0 && pct < 0.9) {
      lowResolutionFiles.push({ file, resolvedHitCount, unresolvedHitCount, pct: (pct * 100).toFixed(1) });
    }
    ok++;
  } catch (err) {
    crashed++;
    crashes.push({ file, error: err.message, stack: err.stack });
  }
}

const elapsed = (Date.now() - start) / 1000;
console.log(`\nDone in ${elapsed.toFixed(1)}s\n`);
console.log("=== Summary ===");
console.log(`  ok: ${ok}`);
console.log(`  crashed: ${crashed}`);
console.log(`  no settings (corrupt/unparseable): ${noSettings}`);
const totalHits = totalResolved + totalUnresolved;
console.log(`  overall attacker resolution: ${totalResolved}/${totalHits} (${totalHits ? ((totalResolved / totalHits) * 100).toFixed(2) : "n/a"}%)`);
console.log(`  files with <90% resolution: ${lowResolutionFiles.length}`);

if (crashes.length) {
  console.log("\n=== Crashes (grouped by error message) ===");
  const byMessage = new Map();
  for (const c of crashes) {
    if (!byMessage.has(c.error)) byMessage.set(c.error, []);
    byMessage.get(c.error).push(c.file);
  }
  for (const [msg, files] of byMessage) {
    console.log(`\n  "${msg}" (${files.length} files)`);
    files.slice(0, 5).forEach((f) => console.log(`    ${f}`));
    if (files.length > 5) console.log(`    ...and ${files.length - 5} more`);
  }
  console.log("\n=== First crash full stack ===");
  console.log(crashes[0].stack);
}

if (lowResolutionFiles.length) {
  console.log("\n=== Low-resolution files (<90%) ===");
  lowResolutionFiles
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 20)
    .forEach((f) => console.log(`  ${f.pct}% (${f.resolvedHitCount}/${f.resolvedHitCount + f.unresolvedHitCount}) :: ${f.file}`));
  if (lowResolutionFiles.length > 20) console.log(`  ...and ${lowResolutionFiles.length - 20} more`);
}

if (OUT) {
  fs.writeFileSync(OUT, JSON.stringify({ ok, crashed, noSettings, totalResolved, totalUnresolved, crashes, lowResolutionFiles }, null, 2), "utf8");
  console.log(`\nFull results written to ${OUT}`);
}
