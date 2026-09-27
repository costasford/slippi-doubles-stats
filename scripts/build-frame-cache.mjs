// Cache every replay, not just the ones a harness happens to score.
//
// The harnesses fill the cache as a side effect of running, which sounds like
// enough and is not: scripts/validate-instance-truth.mjs skips a replay that
// is not doubles or is older than Slippi 3.16.0 before it ever reads the
// frames, so those never get cached. Those are exactly the replays 1-600 that
// scripts/validate-precision.mjs leans on -- the ones with no attack-instance
// record, where the rules answer every broken hit on their own evidence, and
// the regression check that matters most.
//
// This reads every file, keeps what src/ reads (scripts/lib/frame-cache.mjs),
// and does nothing else. No scoring, no resolver, so it is as fast as parsing
// allows. Already-cached files are skipped by their path, size and mtime, so
// running it again after new replays arrive only pays for the new ones.
//
// Usage: node scripts/build-frame-cache.mjs <folder> [--workers N] [--from N] [--limit N]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));
const isChild = process.argv.includes("--child");

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

if (isChild) {
  const { SlippiGame } = await import("@slippi/slippi-js/node");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const from = opt("--from", 0);
  const to = opt("--limit", Infinity);
  let cached = 0;
  let already = 0;
  let failed = 0;
  for (const file of walk(root).slice(from, to)) {
    try {
      if (fc.read(dir, file)) {
        already++;
        continue;
      }
      fc.write(dir, file, fc.extract(new SlippiGame(file)));
      cached++;
    } catch {
      // A replay that will not parse cannot be cached, and is not this
      // script's problem to solve -- the harnesses skip it the same way.
      failed++;
    }
  }
  process.stdout.write(JSON.stringify({ cached, already, failed }));
  process.exit(0);
}

const files = walk(root);
const FROM = opt("--from", 0);
const END = Math.min(opt("--limit", Infinity), files.length);
const span = Math.max(1, Math.ceil((END - FROM) / WORKERS));
const slices = [];
for (let start = FROM; start < END; start += span) slices.push([start, Math.min(start + span, END)]);

console.log(`${END - FROM} replays under ${root}, ${slices.length} workers`);
const started = Date.now();

const totals = { cached: 0, already: 0, failed: 0 };
await Promise.all(
  slices.map(
    ([from, to], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--from", String(from), "--limit", String(to)], { stdio: ["ignore", "pipe", "pipe"] });
        let out = "";
        let err = "";
        child.stdout.on("data", (d) => (out += d));
        child.stderr.on("data", (d) => (err += d));
        child.on("close", (code) => {
          if (code !== 0) return reject(new Error(`worker ${i} exited ${code}: ${err.slice(-500)}`));
          const r = JSON.parse(out);
          totals.cached += r.cached;
          totals.already += r.already;
          totals.failed += r.failed;
          resolve();
        });
      }),
  ),
);

const dirOf = (await import("./lib/frame-cache.mjs")).cacheDir(path.join(here, ".."));
let bytes = 0;
for (const f of fs.readdirSync(dirOf)) bytes += fs.statSync(path.join(dirOf, f)).size;
console.log(`cached ${totals.cached}, already had ${totals.already}, ${totals.failed} would not parse`);
console.log(`${fs.readdirSync(dirOf).length} entries, ${(bytes / 1e9).toFixed(1)} GB, in ${((Date.now() - started) / 1000 / 60).toFixed(1)} min`);
