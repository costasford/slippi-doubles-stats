// Do the states the structural audit flags ever actually land a hit?
//
// scripts/audit-framedata.mjs finds 17 places where a character's frame data
// disagrees with the disc, and OUTSTANDING.md has long recorded them as "every
// one a zero-hit state" -- true over the 1,700 games that had been measured,
// and never checked against the whole collection. That claim is what decides
// whether they are theoretical or live, so it is worth checking properly now
// that the frame cache makes a full pass cheap.
//
// For every damage event the replay itself labels (a valid lastHitBy, which
// needs no attack-instance record and so works on all 5,362 replays), this
// records the credited attacker's character, action state, action state
// counter, the damage, and how far apart the two were. Aggregated per state
// that is exactly the evidence learn-hitframes.mjs and probe-move-reach.mjs
// were built from, in the units the resolver compares against.
//
// Hits are split by whether their replay falls inside the two scored slices
// (1700-2000 and 2100-2800). Anything measured from inside those is fitting to
// the test set, so a table must only ever be filled from the outside count.
//
// Usage: node scripts/probe-audit-states.mjs <folder> [--workers N] [--from N] [--limit N] [--json out.json]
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
const str = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

// The audit's 17 findings, as (character, state) pairs.
const FLAGGED = [
  ["Bowser", 361], ["Kirby", 479], ["Kirby", 487], ["Ness", 346],
  ["Pikachu", 353], ["Pikachu", 354], ["Pikachu", 356], ["Yoshi", 366],
  ["Peach", 349], ["Peach", 350], ["Peach", 351], ["Peach", 361], ["Peach", 369],
  ["Young Link", 360],
];
// Their already-measured siblings, carried along so the two can be compared on
// the same evidence rather than one being assumed to look like the other.
const SIBLINGS = [
  ["Bowser", 362], ["Yoshi", 368], ["Pikachu", 357], ["Ness", 343], ["Luigi", 352],
  ["Peach", 348], ["Peach", 360], ["Peach", 362], ["Link", 360], ["Samus", 357],
];
const WATCH = new Set([...FLAGGED, ...SIBLINGS].map(([c, s]) => c + " " + s));
const SCORED = (i) => (i >= 1700 && i < 2000) || (i >= 2100 && i < 2800);

if (isChild) {
  const { characters, SlippiGame } = await import("@slippi/slippi-js/node");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const from = opt("--from", 0);
  const to = opt("--limit", Infinity);
  const out = { games: 0, doubles: 0, labelled: 0, states: {}, presence: {} };
  const files = walk(root);

  for (let i = from; i < Math.min(to, files.length); i++) {
    const file = files[i];
    let game;
    try {
      game = fc.read(dir, file) ?? fc.extract(new SlippiGame(file), file);
    } catch {
      continue;
    }
    const settings = game.settings;
    if (!settings || !settings.players || !settings.players.length) continue;
    out.games++;
    if (settings.players.length < 3) continue;
    out.doubles++;
    const idxs = settings.players.map((p) => p.playerIndex);
    const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    const nameOf = (j) => characters.getCharacterInfo(cbi.get(j))?.name ?? "?";
    const F = game.frames;
    const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
    const P = (t, j) => F[t]?.players?.[j]?.post;

    // How many frames anybody spends in each watched state at all, so a state
    // that is simply never used is told apart from one used and never credited.
    for (const k of keys) {
      for (const j of idxs) {
        const p = P(k, j);
        if (!p) continue;
        const key = nameOf(j) + " " + p.actionStateId;
        if (WATCH.has(key)) out.presence[key] = (out.presence[key] ?? 0) + 1;
      }
    }

    const freshOf = (n, b) => n.hitlagRemaining != null && b.hitlagRemaining != null && n.hitlagRemaining > 0 && n.hitlagRemaining !== b.hitlagRemaining - 1;
    for (const k of keys) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        const truth = now.lastHitBy;
        if (truth == null || !idxs.includes(truth) || truth === v) continue;
        out.labelled++;
        const at = P(k, truth);
        const atBefore = P(k - 1, truth);
        if (!at || !atBefore) continue;
        const key = nameOf(truth) + " " + at.actionStateId;
        if (!WATCH.has(key)) continue;
        // A clean connect: both froze fresh this frame and the attacker took
        // nothing, so their own hitbox is what landed -- the same test
        // probe-move-reach.mjs uses before believing a distance.
        const clean = freshOf(now, before) && freshOf(at, atBefore) && !(at.percent - atBefore.percent > 0.001);
        const row = (out.states[key] ??= { n: 0, nClean: 0, inScored: 0, counters: {}, damages: {}, dists: [], files: [] });
        row.n++;
        if (clean) row.nClean++;
        if (SCORED(i)) row.inScored++;
        const ctr = Math.round(at.actionStateCounter ?? -1);
        row.counters[ctr] = (row.counters[ctr] ?? 0) + 1;
        const d = Math.round(dmg * 100) / 100;
        row.damages[d] = (row.damages[d] ?? 0) + 1;
        if (clean) row.dists.push(Math.round(Math.hypot(now.positionX - at.positionX, now.positionY - at.positionY) * 10) / 10);
        if (row.files.length < 6) row.files.push(path.basename(file) + " f" + k + " idx" + i + " dmg" + d + " ctr" + ctr + (clean ? " clean" : ""));
      }
    }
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

const merged = { games: 0, doubles: 0, labelled: 0, states: {}, presence: {} };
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
          if (c !== 0) return reject(new Error("worker " + i + " exited " + c + ": " + e.slice(-800)));
          const r = JSON.parse(o);
          merged.games += r.games;
          merged.doubles += r.doubles;
          merged.labelled += r.labelled;
          for (const [k, n] of Object.entries(r.presence)) merged.presence[k] = (merged.presence[k] ?? 0) + n;
          for (const [k, row] of Object.entries(r.states)) {
            const into = (merged.states[k] ??= { n: 0, nClean: 0, inScored: 0, counters: {}, damages: {}, dists: [], files: [] });
            into.n += row.n;
            into.nClean += row.nClean;
            into.inScored += row.inScored;
            for (const [c2, n2] of Object.entries(row.counters)) into.counters[c2] = (into.counters[c2] ?? 0) + n2;
            for (const [d2, n2] of Object.entries(row.damages)) into.damages[d2] = (into.damages[d2] ?? 0) + n2;
            into.dists.push(...row.dists);
            into.files.push(...row.files.slice(0, Math.max(0, 6 - into.files.length)));
          }
          resolve();
        });
      }),
  ),
);

const pct = (sorted, p) => (sorted.length ? sorted[Math.max(1, Math.ceil((p * sorted.length) / 100)) - 1] : null);
console.log(merged.games + " parsed, " + merged.doubles + " doubles, " + merged.labelled + " labelled hits\n");
const show = (title, list) => {
  console.log("=== " + title + " ===");
  for (const [c, s] of list) {
    const k = c + " " + s;
    const row = merged.states[k];
    const frames = merged.presence[k] ?? 0;
    if (!row) {
      console.log(k.padEnd(16) + " frames " + String(frames).padStart(7) + "   NO LABELLED HIT");
      continue;
    }
    const d = row.dists.sort((a, b) => a - b);
    const counters = Object.entries(row.counters)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([x, n]) => x + ":" + n)
      .join(" ");
    const dmgs = Object.entries(row.damages)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([x, n]) => x + "x" + n)
      .join(" ");
    console.log(k.padEnd(16) + " frames " + String(frames).padStart(7) + "   hits " + String(row.n).padStart(5) + " (clean " + row.nClean + ", " + row.inScored + " inside scored slices)");
    console.log("   counters  " + counters);
    console.log("   damages   " + dmgs);
    if (d.length) console.log("   reach     n=" + d.length + " p50=" + pct(d, 50) + " p90=" + pct(d, 90) + " p99=" + pct(d, 99) + " max=" + d[d.length - 1] + "  3rd-farthest=" + (d[d.length - 3] ?? "-"));
    for (const f of row.files.slice(0, 3)) console.log("   eg " + f);
  }
  console.log("");
};
show("FLAGGED BY THE AUDIT", FLAGGED);
show("ALREADY-MEASURED SIBLINGS, for comparison", SIBLINGS);
const json = str("--json");
if (json) fs.writeFileSync(json, JSON.stringify(merged, null, 1), "utf8");
console.log("done in " + ((Date.now() - started) / 1000).toFixed(0) + "s");
