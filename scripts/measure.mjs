// The accuracy harness, across every core instead of one.
//
// scripts/validate-instance-truth.mjs walks the replays in a single process,
// which put a full run over 700 games at a quarter of an hour on a 12-core
// machine using one of them. Every measurement in this project is netted from
// full runs on two held-out sets, so that cost is paid several times per
// change and it is the thing that sets how fast the work can go.
//
// This splits the file range into one slice per worker, runs the same harness
// on each with --shard-json, and merges the tallies. The arithmetic is
// addition: counts add, per-method counts add, and the error, open and
// unrecorded lists concatenate. The only thing that does not survive is the
// order of those lists, which nothing depends on.
//
// Usage: node scripts/measure.mjs <folder> [--from N] [--limit N] [--workers N] [--no-cache] [--records]
import "./lib/plain-env.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
// the hits the three kinds do not score, each in a kind of its own (7 Nov 2026), and their seventh file, instance-more.json
import * as more from "./lib/more-kinds.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
// Each worker parses replays into memory, so this is bounded by RAM as much as
// by cores. Leave a couple of cores for everything else.
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));
const total = walk(root).length;
const end = Math.min(LIMIT === Infinity ? total : LIMIT, total);
const span = Math.max(1, Math.ceil((end - FROM) / WORKERS));
const slices = [];
for (let start = FROM; start < end; start += span) slices.push([start, Math.min(start + span, end)]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sds-measure-"));
const started = Date.now();
console.log(`${end - FROM} replays over ${slices.length} workers`);

const run = ([from, to], i) =>
  new Promise((resolve, reject) => {
    const out = path.join(tmp, `shard-${i}.json`);
    const args = [path.join(here, "validate-instance-truth.mjs"), root, "--from", String(from), "--limit", String(to), "--shard-json", out];
    if (process.argv.includes("--no-cache")) args.push("--no-cache");
    // --records: the pre-3.16 replays carrying a regenerated record, grafted (scripts/validate-instance-truth.mjs)
    if (process.argv.includes("--records")) args.push("--records");
    const child = spawn(process.execPath, args, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => (code === 0 ? resolve(JSON.parse(fs.readFileSync(out, "utf8"))) : reject(new Error(`worker ${i} (${from}-${to}) exited ${code}: ${err.slice(-2000)}`))));
  });

const shards = await Promise.all(slices.map(run));
fs.rmSync(tmp, { recursive: true, force: true });

const merged = { recordsGrafted: 0, recordsRefused: 0, recordsUnusable: 0, gamesCut: 0, pastFirstDifference: 0, withheld: { labelled: 0, broken: 0, flinchless: 0 }, games: 0, selfRecorded: 0, selfDisagrees: 0, selfDamaged: 0, cargoBreakouts: 0, instanceDisagreesWithLastHitBy: 0, noPlayer: new Map(), kinds: {}, errors: [], open: [], openFlinchless: [], openLabelled: [], flinchlessDiag: [], exceptionsApplied: [], exceptionsStale: [], unrecorded: [] };
const add = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);
const M = more.moreTallies();
for (const s of shards) {
  more.merge(M, s.more);
  merged.games += s.games;
  for (const k of ["recordsGrafted", "recordsRefused", "recordsUnusable", "gamesCut", "pastFirstDifference"]) merged[k] += s[k] ?? 0;
  for (const k of Object.keys(merged.withheld)) merged.withheld[k] += s.withheld?.[k] ?? 0;
  merged.selfRecorded += s.selfRecorded;
  merged.selfDisagrees += s.selfDisagrees;
  merged.selfDamaged += s.selfDamaged ?? 0;
  merged.cargoBreakouts += s.cargoBreakouts ?? 0;
  merged.instanceDisagreesWithLastHitBy += s.instanceDisagreesWithLastHitBy;
  for (const [k, n] of s.noPlayer) add(merged.noPlayer, k, n);
  for (const [name, k] of Object.entries(s.kinds)) {
    const into = (merged.kinds[name] ??= { hits: 0, noTruth: 0, unresolved: 0, byMethod: new Map() });
    into.hits += k.hits;
    into.noTruth += k.noTruth;
    into.unresolved += k.unresolved;
    for (const [method, e] of k.byMethod) {
      const row = into.byMethod.get(method) ?? { correct: 0, wrong: 0 };
      row.correct += e.correct;
      row.wrong += e.wrong;
      into.byMethod.set(method, row);
    }
  }
  merged.errors.push(...s.errors);
  merged.open.push(...s.open);
  merged.openFlinchless.push(...(s.openFlinchless ?? []));
  merged.openLabelled.push(...(s.openLabelled ?? []));
  merged.flinchlessDiag.push(...(s.flinchlessDiag ?? []));
  merged.exceptionsApplied.push(...(s.exceptionsApplied ?? []));
  merged.exceptionsStale.push(...(s.exceptionsStale ?? []));
  merged.unrecorded.push(...s.unrecorded);
}

if (merged.exceptionsStale.length) {
  console.error(`STALE known-bad-truth.json entries -- nothing was corrected for these:`);
  for (const line of merged.exceptionsStale) console.error(`  ${line}`);
}
if (merged.exceptionsApplied.length) {
  console.log(`${merged.exceptionsApplied.length} ground-truth exception${merged.exceptionsApplied.length === 1 ? "" : "s"} applied (scripts/known-bad-truth.json):`);
  for (const line of merged.exceptionsApplied) console.log(`  ${line}`);
}
if (process.argv.includes("--records")) {
  console.log(`replays ${FROM + 1}-${end} of ${root}: ${merged.games} games recorded before Slippi 3.16, each with a regenerated record grafted on (--records)`);
  console.log(`records refused as not their game's: ${merged.recordsRefused}; unusable (unreadable, an unknown version, or a graft that failed): ${merged.recordsUnusable}`);
  const w = merged.withheld;
  console.log(`games with a first difference from their regeneration: ${merged.gamesCut}; damage frames past it (not scored against the record; against lastHitBy below): ${merged.pastFirstDifference} (by lastHitBy and state: labelled ${w.labelled}, broken ${w.broken}, flinchless ${w.flinchless})`);
} else console.log(`replays ${FROM + 1}-${end} of ${root}: ${merged.games} games recorded by Slippi 3.16.0 or later`);
if (merged.noPlayer.size) console.log(`damage with a cause but no player (not scored): ${[...merged.noPlayer.values()].reduce((a, b) => a + b, 0)} (${[...merged.noPlayer].map(([k, n]) => `${k} ${n}`).join(", ")})`);
console.log(`instance names someone other than a valid lastHitBy: ${merged.instanceDisagreesWithLastHitBy}`);
console.log(`hits lastHitBy records as the victim's own (taken as is; scored apart, the self kind below): ${merged.selfRecorded}; the instance names someone else on ${merged.selfDisagrees}`);
console.log(`frames a fighter's own move damaged them, no hit (isSelfDamage; not scored): ${merged.selfDamaged}`);
if (merged.cargoBreakouts) console.log(`frames a Kong Karry breakout damaged its Donkey Kong, no hit (isCargoBreakout; not scored): ${merged.cargoBreakouts}`);
console.log(`broken hits with no hit recorded (not scored here; the unmoved kind below where a carrier is live): ${merged.unrecorded.length}`);
for (const [name, kind] of Object.entries(merged.kinds)) {
  const scored = kind.hits - kind.noTruth;
  let correct = 0, wrong = 0;
  for (const e of kind.byMethod.values()) { correct += e.correct; wrong += e.wrong; }
  console.log(`\n${name} hits: ${kind.hits}, the instance names the attacker on ${scored}`);
  console.log(`  rules answer ${correct + wrong} (${scored ? ((100 * (correct + wrong)) / scored).toFixed(1) : 0}%), leave ${kind.unresolved} open`);
  console.log(`  method            correct   wrong   precision`);
  for (const [method, e] of [...kind.byMethod].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
    console.log(`  ${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((100 * e.correct) / (e.correct + e.wrong)).toFixed(2)}%`);
  }
  console.log(`  ${"ALL".padEnd(16)} ${String(correct).padStart(7)} ${String(wrong).padStart(7)}   ${correct + wrong ? ((100 * correct) / (correct + wrong)).toFixed(2) : "n/a"}%`);
}
more.print(M, { records: process.argv.includes("--records"), disagreements: merged.instanceDisagreesWithLastHitBy });
fs.writeFileSync("instance-errors.json", JSON.stringify(merged.errors, null, 2), "utf8");
fs.writeFileSync("instance-open.json", JSON.stringify(merged.open, null, 2), "utf8");
fs.writeFileSync("instance-open-flinchless.json", JSON.stringify(merged.openFlinchless, null, 2), "utf8");
fs.writeFileSync("instance-open-labelled.json", JSON.stringify(merged.openLabelled, null, 2), "utf8");
fs.writeFileSync("instance-flinchless-diag.json", JSON.stringify(merged.flinchlessDiag), "utf8");
fs.writeFileSync("instance-unrecorded.json", JSON.stringify(merged.unrecorded, null, 2), "utf8");
console.log(`\n${merged.errors.length} errors written to instance-errors.json`);
console.log(`${merged.open.length} broken hits left open written to instance-open.json`);
console.log(`${merged.openFlinchless.length} flinchless hits left open written to instance-open-flinchless.json (${merged.openFlinchless.filter((h) => h.labelledToo).length} carry a valid lastHitBy)`);
console.log(`${merged.openLabelled.length} labelled hits left open written to instance-open-labelled.json`);
more.write(M);
console.log(`\ndone in ${((Date.now() - started) / 1000).toFixed(0)}s`);
