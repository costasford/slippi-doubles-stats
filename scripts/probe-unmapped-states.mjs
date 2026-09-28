// Which character-specific action states do real players actually occupy, and
// does the lookup have a name for them?
//
// src/data/special-states.json maps each character's states (341 and up) onto a
// subaction on the disc, and it has gaps: Ness jumps 343, 344, 346 with no 345,
// and Kirby jumps 350 to 353. A gap is either the truth -- Melee really does
// skip that id for that character -- or a dropped row, in which case every
// mapping above it is shifted and the hitboxes the resolver reads for a state
// belong to a different move. That second case would be invisible to every
// accuracy figure and to scripts/audit-framedata.mjs alike, because both read
// the same table.
//
// Replays settle it. A state nobody is ever in cannot be a dropped row that
// matters; a state players spend thousands of frames in, with no entry at all,
// is a hole in the data the whole tool reads.
//
// Also reports, per 100-replay block, how many replays carry an attack-instance
// record, because the two scored slices are named by index into the walk order
// and the collection has grown since they were chosen.
//
// Usage: node scripts/probe-unmapped-states.mjs <folder> [--workers N] [--from N] [--limit N] [--character Name]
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
const only = process.argv.includes("--character") ? process.argv[process.argv.indexOf("--character") + 1] : null;
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));
const FIRST_SPECIAL = 341;

if (isChild) {
  const { characters, SlippiGame } = await import("@slippi/slippi-js/node");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, seen: {}, hits: {}, instanceBlocks: {} };
  const files = walk(root);
  for (let i = opt("--from", 0); i < Math.min(opt("--limit", Infinity), files.length); i++) {
    let game;
    try {
      game = fc.read(dir, files[i]) ?? fc.extract(new SlippiGame(files[i]));
    } catch {
      continue;
    }
    const settings = game.settings;
    if (!settings || !settings.players || settings.players.length < 3) continue;
    out.games++;
    const block = Math.floor(i / 100) * 100;
    const b = (out.instanceBlocks[block] ??= { games: 0, withInstance: 0 });
    b.games++;
    const idxs = settings.players.map((p) => p.playerIndex);
    const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    const nameOf = (j) => characters.getCharacterInfo(cbi.get(j))?.name ?? "?";
    const F = game.frames;
    const keys = Object.keys(F).map(Number).sort((a, b2) => a - b2);
    let sawInstance = false;
    for (const k of keys) {
      for (const j of idxs) {
        const p = F[k]?.players?.[j]?.post;
        if (!p) continue;
        if (p.instanceId) sawInstance = true;
        if (p.actionStateId >= FIRST_SPECIAL) {
          const key = nameOf(j) + " " + p.actionStateId;
          out.seen[key] = (out.seen[key] ?? 0) + 1;
        }
      }
      for (const v of idxs) {
        const now = F[k]?.players?.[v]?.post;
        const before = F[k - 1]?.players?.[v]?.post;
        if (!now || !before) continue;
        if (!(now.percent - before.percent > 0.001)) continue;
        const truth = now.lastHitBy;
        if (truth == null || !idxs.includes(truth) || truth === v) continue;
        const at = F[k]?.players?.[truth]?.post;
        if (!at || at.actionStateId < FIRST_SPECIAL) continue;
        const key = nameOf(truth) + " " + at.actionStateId;
        out.hits[key] = (out.hits[key] ?? 0) + 1;
      }
    }
    if (sawInstance) b.withInstance++;
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const files = walk(root);
const FROM = opt("--from", 0);
const END = Math.min(opt("--limit", Infinity), files.length);
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));
const span = Math.max(1, Math.ceil((END - FROM) / WORKERS));
const slices = [];
for (let s = FROM; s < END; s += span) slices.push([s, Math.min(s + span, END)]);
console.log((END - FROM) + " replays, " + slices.length + " workers");
const started = Date.now();
const merged = { games: 0, seen: {}, hits: {}, instanceBlocks: {} };
await Promise.all(
  slices.map(
    ([f, t], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--from", String(f), "--limit", String(t)], { stdio: ["ignore", "pipe", "pipe"] });
        let o = "";
        let e = "";
        child.stdout.on("data", (d) => (o += d));
        child.stderr.on("data", (d) => (e += d));
        child.on("close", (c) => {
          if (c !== 0) return reject(new Error("worker " + i + " exited " + c + ": " + e.slice(-600)));
          const r = JSON.parse(o);
          merged.games += r.games;
          for (const [k, n] of Object.entries(r.seen)) merged.seen[k] = (merged.seen[k] ?? 0) + n;
          for (const [k, n] of Object.entries(r.hits)) merged.hits[k] = (merged.hits[k] ?? 0) + n;
          for (const [k, v] of Object.entries(r.instanceBlocks)) {
            const b = (merged.instanceBlocks[k] ??= { games: 0, withInstance: 0 });
            b.games += v.games;
            b.withInstance += v.withInstance;
          }
          resolve();
        });
      }),
  ),
);

const specialStates = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "special-states.json"), "utf8"));
console.log(merged.games + " doubles games\n");
console.log("=== states players occupy that special-states.json has no entry for ===");
const rows = [];
for (const [key, frames] of Object.entries(merged.seen)) {
  const m = key.match(/^(.*) (\d+)$/);
  const character = m[1];
  const state = m[2];
  if (only && character !== only) continue;
  const table = specialStates.characters[character]?.states ?? {};
  if (Object.hasOwn(table, state)) continue;
  rows.push({ character, state: Number(state), frames, hits: merged.hits[key] ?? 0 });
}
rows.sort((a, b) => b.frames - a.frames);
if (!rows.length) console.log("  none -- every state anybody was ever in has a mapping");
for (const r of rows.slice(0, 40)) console.log("  " + (r.character + " " + r.state).padEnd(18) + " frames " + String(r.frames).padStart(8) + "   labelled hits " + String(r.hits).padStart(6) + (r.hits ? "   <-- lands hits with no entry" : ""));
if (rows.length > 40) console.log("  ... and " + (rows.length - 40) + " more");
const unmappedHits = rows.reduce((a, r) => a + r.hits, 0);
console.log("\n" + rows.length + " unmapped states, " + unmappedHits + " labelled hits landed from them");

console.log("\n=== attack-instance record by 100-replay block (walk order) ===");
for (const [block, v] of Object.entries(merged.instanceBlocks).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  const bar = v.games ? Math.round((20 * v.withInstance) / v.games) : 0;
  console.log("  " + String(block).padStart(5) + "-" + String(Number(block) + 99).padEnd(5) + " " + String(v.withInstance).padStart(4) + "/" + String(v.games).padEnd(4) + " " + "#".repeat(bar) + ".".repeat(20 - bar));
}
console.log("\ndone in " + ((Date.now() - started) / 1000).toFixed(0) + "s");
