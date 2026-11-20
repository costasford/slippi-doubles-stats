// Build the table of moves whose back-to-back hit windows are one hit list,
// from the swing probe.
//
// swingAlreadyHitVictim (src/resolveAttacker.mjs) treats a move with a single
// hit window as one hitbox: once it has hit the victim, it can't hit them
// again. A move whose windows run back to back — a clean hit, then a late one
// — is the same when its late hitboxes take over the clean ones' list of who
// they've hit (ftColl_800768A0 in src/melee/ft/ftcoll.c copies it to a hitbox
// spawned while one of its group is still out), but a move's script can start
// a new hit group or clear the list, and the frame data doesn't record either.
// scripts/probe-swing-rehits.mjs measures it instead. This merges its --out
// files, run on replays outside both scored slices *(those of 16 Sep 2026, when it was first built: replays 1-400,
// where changes were built, and 401-600, held out, both against lastHitBy, the data drawn only from replays past 600;
// every older replay has been scored since, 600-1700 against lastHitBy by 10 Oct 2026 and each against its sidecar
// record from 6 Nov 2026)*, and writes
// src/data/spent-span-moves.json: every character and action state listed
// with two or more windows that run back to back as one span (identical
// windows merged, as a forward smash's angles are), with at least --min clean
// hits, that never cleanly hit the same player twice in one swing. It prints
// the moves left out for having done so, and how many were too rarely seen.
//
// Usage: node scripts/build-spent-span.mjs <probe out.json> [...more] [--min N] [--dry]

import fs from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const MIN = opt("--min", 20);
const DRY = args.includes("--dry");
const inputs = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--min");
const OUT = new URL("../src/data/spent-span-moves.json", import.meta.url);

// The move's windows merged where they overlap or run back to back.
function spans(windows) {
  const sorted = [...windows].sort((a, b) => a.start - b.start);
  const out = [];
  for (const w of sorted) {
    const last = out[out.length - 1];
    if (last && w.start <= last.end + 1) last.end = Math.max(last.end, w.end);
    else out.push({ start: w.start, end: w.end });
  }
  return out;
}
const fmt = (ws) => ws.map((w) => `${w.start}-${w.end}`).join(",");

const merged = new Map(); // "Character state" -> { character, actionStateId, windows, cleanHits, rehits, crossWindow }
const sources = [];
for (const file of inputs) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  sources.push(`replays ${data.from + 1}-${data.limit} (--from ${data.from} --limit ${data.limit})`);
  for (const m of data.moves) {
    const key = `${m.character} ${m.actionStateId}`;
    if (!merged.has(key)) merged.set(key, { character: m.character, actionStateId: m.actionStateId, windows: m.windows, cleanHits: 0, rehits: 0, crossWindow: 0 });
    const g = merged.get(key);
    g.cleanHits += m.cleanHits;
    g.rehits += m.rehits;
    g.crossWindow += m.crossWindow;
  }
}

const table = [];
const hitAgain = [];
let thin = 0;
for (const g of merged.values()) {
  if (g.windows.length < 2 || spans(g.windows).length !== 1) continue;
  if (g.rehits > 0) {
    hitAgain.push(g);
    continue;
  }
  if (g.cleanHits < MIN) {
    thin++;
    continue;
  }
  table.push(g);
}
table.sort((a, b) => b.cleanHits - a.cleanHits);
hitAgain.sort((a, b) => b.cleanHits - a.cleanHits);

console.log(`${sources.join(", ")}: ${merged.size} character/state groups`);
console.log(`moves with 2+ windows in one span, at least ${MIN} clean hits, never cleanly hitting a player twice in one swing: ${table.length} (${thin} more seen fewer than ${MIN} times)\n`);
for (const g of table) console.log(`${String(g.cleanHits).padStart(7)}  ${`${g.character} ${g.actionStateId}`.padEnd(24)}${fmt(g.windows)}`);
console.log(`\nleft out, having hit a player twice in one swing (clean hits, again, across windows):`);
for (const g of hitAgain) console.log(`${String(g.cleanHits).padStart(7)}${String(g.rehits).padStart(6)}${String(g.crossWindow).padStart(6)}  ${`${g.character} ${g.actionStateId}`.padEnd(24)}${fmt(g.windows)}`);

// The commit the build runs at, which the probe's runs are taken to share (the record of each rebuild says so):
// read only where this script's own tree is its git repository -- a scratch tree under .cache sits inside another
// checkout's, whose HEAD is not its code's -- and marked where the tree has uncommitted changes.
function builtAt() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  try {
    const git = (cmd) => execSync(`git ${cmd}`, { cwd: here, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    if (path.resolve(git("rev-parse --show-toplevel")) !== path.resolve(here, "..")) return "a tree outside its own repository (no commit read)";
    return `${git("rev-parse --short HEAD")}${git("status --porcelain") ? " with uncommitted changes" : ""}`;
  } catch {
    return "no git repository";
  }
}

if (!DRY) {
  const characters = {};
  for (const g of table) (characters[g.character] ??= []).push(g.actionStateId);
  for (const states of Object.values(characters)) states.sort((a, b) => a - b);
  const out = {
    source: `scripts/probe-swing-rehits.mjs over ${sources.join(", ")} of D:/Slippi/doubles (past replay 600, outside the slices scored when the table was first built; every older replay scored since, against lastHitBy and its sidecar record); built by scripts/build-spent-span.mjs at ${builtAt()}, ${new Date().toISOString().slice(0, 10)}`,
    rule: `action states listed with 2+ hit windows running back to back as one span, with at least ${MIN} clean hits and none that hit the same player twice in one swing`,
    characters,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
  console.log(`\nwritten to src/data/spent-span-moves.json (${table.length} moves)`);
}
