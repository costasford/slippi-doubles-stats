// Checks the built page's worker against the stats code it bundles: runs dist/'s worker bundle in Node
// (as a browser would, the replay handed over as bytes) on each fixture in ../slp, and compares its
// report with computeDoublesStats run directly on the same file, as the CLI runs it. Every per-player
// figure the page shows, the kills and the punishes must agree. Run after `npm run build`:
//   node scripts/check-build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../../src/replayFlags.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, "../dist/assets");
const workerFile = fs.readdirSync(assets).find((f) => /^worker-.*\.js$/.test(f));
if (!workerFile) throw new Error("No worker bundle in dist/assets: run `npm run build` first.");

// The bundle is a module worker: it sets self.onmessage and answers through self.postMessage.
const replies = [];
globalThis.self = globalThis;
globalThis.postMessage = (message) => replies.push(message);
await import(pathToFileURL(path.join(assets, workerFile)).href);

const fixtures = path.join(here, "../../slp");
let failures = 0;
const check = (ok, what) => {
  if (!ok) {
    failures++;
    console.log(`  FAIL ${what}`);
  }
};
const near = (a, b) => Math.abs(a - b) < 1e-9;

for (const name of fs.readdirSync(fixtures).filter((f) => f.endsWith(".slp"))) {
  const file = path.join(fixtures, name);
  const bytes = fs.readFileSync(file);
  replies.length = 0;
  const copy = new Uint8Array(bytes).buffer;
  globalThis.onmessage({ data: { id: 1, fileName: name, bytes: copy } });
  const reply = replies[0];
  if (!reply?.ok) {
    failures++;
    console.log(`${name}: the worker failed: ${reply?.error}`);
    continue;
  }
  const report = reply.report;
  const stats = computeDoublesStats(new SlippiGame(file), { flags: readStateFlags(file), itemCopies: readItemCopies(file) });
  for (const o of stats.overall) {
    const r = report.stats.find((s) => s.index === o.playerIndex);
    check(r != null, `${name} P${o.playerIndex}: no stats row`);
    if (!r) continue;
    check(r.kos === o.koCount && r.punishKills === o.killCount, `${name} P${o.playerIndex}: kills`);
    check(near(r.totalDamage, o.totalDamage), `${name} P${o.playerIndex}: damage`);
    check(r.openings === o.conversionCount, `${name} P${o.playerIndex}: openings`);
    for (const [mine, theirs] of [
      [r.openingConversion, o.successfulConversions],
      [r.openingsPerKill, o.openingsPerKill],
      [r.damagePerOpening, o.damagePerOpening],
      [r.neutralWins, o.neutralWinRatio],
      [r.counterHits, o.counterHitRatio],
      [r.beneficialTrades, o.beneficialTradeRatio],
      [r.inputsPerMinute, o.inputsPerMinute],
    ])
      check(mine.count === theirs.count && mine.total === theirs.total && (mine.ratio ?? null) === (theirs.ratio ?? null), `${name} P${o.playerIndex}: a ratio`);
  }
  check(report.kills.length === stats.knockouts.length, `${name}: kill count`);
  stats.knockouts.forEach((k, i) => check(report.kills[i]?.victim === k.victimIndex && report.kills[i]?.killer === k.killerIndex && report.kills[i]?.frame === k.frame && report.kills[i]?.moveId === (k.moveId ?? null) && JSON.stringify(report.kills[i]?.moveLabel ?? null) === JSON.stringify(k.moveLabel ?? null), `${name}: kill ${i}`));
  check(report.punishes.length === stats.conversions.length, `${name}: punish count`);
  const keys = new Set(report.punishes.map((p) => p.key));
  stats.conversions.forEach((c) => check(keys.has(`${c.playerIndex}:${c.startFrame}`), `${name}: punish ${c.playerIndex}:${c.startFrame}`));
  console.log(`${name}: ${report.stats.length} players, ${report.kills.length} kills, ${report.punishes.length} punishes, ${Math.round(report.computeMs)} ms`);
}
console.log(failures ? `${failures} check(s) failed` : "every check passed");
process.exitCode = failures ? 1 : 0;
