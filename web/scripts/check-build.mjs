// Checks the built page's worker against the stats code it bundles: runs dist/'s worker bundle in Node
// (as a browser would, the replay handed over as bytes) on each fixture in ../slp, and compares its
// report with computeDoublesStats run directly on the same file, as the CLI runs it. Every per-player
// figure the page shows, the kills and the punishes must agree. Run after `npm run build`:
//   node scripts/check-build.mjs
// (SDS_CHECK_REPLAYS=<path>;<path> adds replays of one's own to the fixtures.)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../../src/replayFlags.mjs";
import { sessionGame } from "../../src/session.mjs";
import { gameTimeline } from "../../src/timeline.mjs";
import { gameHighlights } from "../../src/highlights.mjs";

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

// And any replays named in SDS_CHECK_REPLAYS (paths, ";" between them), for a check on games the fixtures cannot stand
// for -- a labelled entry, an item's KO -- named by their place in the list alone: a replay's file name can carry its
// players' connect codes.
const extras = (process.env.SDS_CHECK_REPLAYS ?? "").split(";").filter(Boolean);
// The page's three sample games too (web/public/samples/, since 5 Dec 2026): Slippi 3.19.1 teams games, the fixtures'
// only modern doubles, their players' names and codes made up (scripts/anonymise-replay.mjs).
const samples = path.join(here, "../public/samples");
const slpIn = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".slp")).map((name) => ({ name, file: path.join(dir, name) }));
const replays = [...slpIn(fixtures), ...slpIn(samples), ...extras.map((file, i) => ({ name: `extra replay ${i + 1}`, file }))];
for (const { name, file } of replays) {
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
  const slippiGame = new SlippiGame(file);
  const stats = computeDoublesStats(slippiGame, { flags: readStateFlags(file), itemCopies: readItemCopies(file) });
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
  // The game's result and its scope notes (src/gameResult.mjs), as src/ gives them.
  check(JSON.stringify(report.result) === JSON.stringify(stats.result), `${name}: the game's result`);
  check(JSON.stringify(report.scope) === JSON.stringify(stats.scope), `${name}: the scope notes`);
  check(JSON.stringify(report.hitMatrix) === JSON.stringify(stats.hitMatrix), `${name}: who hit whom`);
  check(JSON.stringify(report.teamwork) === JSON.stringify(stats.teamwork), `${name}: teamwork`);
  check(JSON.stringify(report.outnumbered) === JSON.stringify(stats.outnumbered), `${name}: outnumbered`);
  check(JSON.stringify(report.attribution.provenance) === JSON.stringify(stats.resolution.provenance), `${name}: the hits' provenance`);
  // What the session view pools of the game (src/session.mjs), as src/ gives it.
  check(JSON.stringify(report.session) === JSON.stringify(sessionGame(stats, slippiGame.getSettings(), slippiGame.getMetadata() ?? null)), `${name}: the session row`);
  // The game's timeline (src/timeline.mjs), as src/ gives it.
  check(JSON.stringify(report.timeline) === JSON.stringify(gameTimeline(slippiGame.getFrames(), slippiGame.getSettings(), stats)), `${name}: the timeline`);
  // The game's highlights (src/highlights.mjs), as src/ gives them; every punish and kill key one names is a row the
  // page shows (its "Show" scrolls to it), and every clip's start has its clock (the card prints it).
  const direct = gameHighlights(slippiGame.getFrames(), slippiGame.getSettings(), stats, gameTimeline(slippiGame.getFrames(), slippiGame.getSettings(), stats));
  check(JSON.stringify(report.highlights) === JSON.stringify(direct), `${name}: the highlights`);
  const killKeys = new Set(report.kills.map((k) => k.key));
  const punishKeys = new Set(report.punishes.map((p) => p.key));
  for (const h of report.highlights ?? [])
    for (const p of [h, ...(h.parts ?? [])]) {
      check(p.punish == null || punishKeys.has(p.punish), `${name}: highlight ${p.key}'s punish ${p.punish} is not a row`);
      check(p.kill == null || killKeys.has(p.kill), `${name}: highlight ${p.key}'s kill ${p.kill} is not a row`);
      for (const [from] of p.clips) check(typeof report.highlightClocks?.[from] === "string", `${name}: highlight ${p.key}'s clip at ${from} has no clock`);
    }
  check(report.kills.length === stats.knockouts.length, `${name}: kill count`);
  stats.knockouts.forEach((k, i) => check(report.kills[i]?.victim === k.victimIndex && report.kills[i]?.killer === k.killerIndex && report.kills[i]?.frame === k.frame && report.kills[i]?.moveId === (k.moveId ?? null) && JSON.stringify(report.kills[i]?.moveLabel ?? null) === JSON.stringify(k.moveLabel ?? null), `${name}: kill ${i}`));
  check(report.punishes.length === stats.conversions.length, `${name}: punish count`);
  const keys = new Set(report.punishes.map((p) => p.key));
  stats.conversions.forEach((c) => check(keys.has(`${c.playerIndex}:${c.startFrame}`), `${name}: punish ${c.playerIndex}:${c.startFrame}`));
  // Each punish entry's move id and label (what hit, where src/ names no move), entry by entry -- and where an entry or a
  // KO carries a label, that the page shows a name for it and not the move's. The fixtures hold few labelled hits or
  // none (the count is printed), so the label half is exercised only as far as that count says.
  let labelled = 0;
  for (const k of report.kills) if (k.moveLabel) { labelled++; check(typeof k.move === "string" && k.move.length > 0, `${name}: a labelled kill shows no name`); }
  for (const p of report.punishes) for (const m of p.moves) if (m.moveLabel) { labelled++; check(m.move === m.moveFull && m.move.length > 0 && m.move !== "?", `${name}: a labelled entry shows no name`); }
  // A short label shows its meaning on hover (22 Nov 2026, the owner's word: "lets called it DKCMO and have a tooltip
  // when it hovers"): the kinds that carry a tip, kept here by hand from buildReport.ts's LABEL_TIPS, since this reads the
  // built worker's report; a tip nowhere else. The fixtures hold no labelled hit, so this bites only under
  // SDS_CHECK_REPLAYS naming a game with one (a breakout: sidecar walk 816, f10383; the yo-yo: sidecar walk 1324).
  const TIPPED = ["dk-carry-mash-out", "yoyo-glitch"];
  const tipOk = (moveId, label, move, tip) =>
    moveId == null && TIPPED.includes(label?.kind) ? typeof tip === "string" && tip.length > 0 && (label.kind !== "dk-carry-mash-out" || move === "DKCMO") : tip == null;
  for (const k of report.kills) check(tipOk(k.moveId, k.moveLabel, k.move, k.moveTip), `${name}: kill ${k.key}'s tooltip`);
  for (const p of report.punishes) for (const m of p.moves) check(tipOk(m.moveId != null && m.moveId !== 1 ? m.moveId : null, m.moveLabel, m.move, m.moveTip), `${name}: punish ${p.key}'s entry tooltip`);
  for (const c of stats.conversions) {
    const p = report.punishes.find((x) => x.key === `${c.playerIndex}:${c.startFrame}`);
    check(p?.moves.length === c.moves.length, `${name}: punish ${c.playerIndex}:${c.startFrame} entry count`);
    c.moves.forEach((m, i) => check(p?.moves[i]?.moveId === (m.moveId ?? null) && JSON.stringify(p?.moves[i]?.moveLabel ?? null) === JSON.stringify(m.moveLabel ?? null), `${name}: punish ${c.playerIndex}:${c.startFrame} entry ${i}`));
  }
  console.log(`${name}: ${report.stats.length} players, ${report.kills.length} kills, ${report.punishes.length} punishes, ${report.highlights?.length ?? 0} highlights, ${labelled} labelled hits compared, ${Math.round(report.computeMs)} ms`);
}
console.log(failures ? `${failures} check(s) failed` : "every check passed");
process.exitCode = failures ? 1 : 0;
