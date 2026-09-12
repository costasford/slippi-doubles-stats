// Build the per-move reach table the resolver reads, from the reach probe.
//
// Move timing only considered attackers within 30 units of the victim
// (MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs), measured body to body,
// and a Marth sword swing connects from farther than that.
// scripts/probe-move-reach.mjs records, for every hit that connected cleanly —
// the victim froze fresh and the attacker froze fresh without being hit — how
// far apart the two were. This merges its --out files, run on replays outside
// both scored slices, and writes src/data/move-reach.json: for every
// character and action state with at least --min clean connects whose reach
// (the --kth farthest of their distances, or else the --pct percentile, the
// farthest by default, plus --margin) passes 30 units, that reach. It prints
// each such move with its six farthest hits, so an outlier stands out from a
// real reach.
//
// The committed table is the third farthest: a move is extended only as far as
// three of its hits really landed, so one stray — a Mario forward smash
// credited from 70 units, most likely a fireball landing as it swung — can't
// stretch it, and more replays extend it as far as they show:
//   node scripts/probe-move-reach.mjs D:/Slippi/doubles --from 600 --limit 800 --out .cache/reach/reach-601-800.json
//   (likewise 801-1000, 1001-1200, 1201-1400), then
//   node scripts/build-move-reach.mjs .cache/reach/reach-*.json --min 20 --kth 3
//
// Usage: node scripts/build-move-reach.mjs <probe out.json> [...more] [--min N] [--kth N | --pct P] [--margin M] [--dry]

import fs from "node:fs";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const MIN = opt("--min", 20);
const PCT = opt("--pct", 100);
// --kth N: reach is the Nth farthest clean connect instead of a percentile, so
// a move is only extended as far as at least N of its hits really landed —
// one or two stray far hits can't stretch it, whatever the move's sample size
// (a nearest-rank p99 is simply the farthest hit below 100 samples).
const KTH = opt("--kth", 0);
const MARGIN = opt("--margin", 0.5);
const DRY = args.includes("--dry");
const RADIUS = 30; // MOVE_HIT_FRAME_RADIUS in src/resolveAttacker.mjs
const inputs = args.filter((a, i) => !a.startsWith("--") && !["--min", "--pct", "--kth", "--margin"].includes(args[i - 1]));
const ruleText = KTH > 0 ? `the ${KTH}${KTH === 1 ? "st" : KTH === 2 ? "nd" : KTH === 3 ? "rd" : "th"} farthest clean connect` : PCT === 100 ? "farthest clean connect" : `p${PCT} of clean connects`;
const OUT = new URL("../src/data/move-reach.json", import.meta.url);

// Nearest-rank percentile of an ascending array.
const rank = (sorted, p) => sorted[Math.max(1, Math.ceil((p * sorted.length) / 100)) - 1];

const merged = new Map(); // "Character state" -> { character, actionStateId, distances }
const sources = [];
for (const file of inputs) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  sources.push(`replays ${data.from + 1}-${data.limit}`);
  for (const g of data.groups) {
    const key = `${g.character} ${g.actionStateId}`;
    if (!merged.has(key)) merged.set(key, { character: g.character, actionStateId: g.actionStateId, distances: [] });
    merged.get(key).distances.push(...g.distances);
  }
}

const table = [];
let thin = 0;
for (const g of merged.values()) {
  const d = g.distances.sort((a, b) => a - b);
  if (KTH > 0 && d.length < KTH) continue;
  const reach = (KTH > 0 ? d[d.length - KTH] : rank(d, PCT)) + MARGIN;
  if (reach <= RADIUS) continue;
  if (d.length < MIN) {
    thin++;
    continue;
  }
  table.push({ character: g.character, actionStateId: g.actionStateId, n: d.length, reach: Math.round(reach * 10) / 10, p99: rank(d, 99), farthest: d.slice(-6).reverse() });
}
table.sort((a, b) => b.reach - a.reach);

console.log(`${sources.join(", ")}: ${merged.size} character/state groups`);
console.log(`reach = ${ruleText} + ${MARGIN}; groups with fewer than ${MIN} clean connects left at ${RADIUS} (${thin} of those passed ${RADIUS})\n`);
console.log(`${"reach".padStart(6)}${"p99".padStart(7)}${"n".padStart(7)}  ${"attacker state".padEnd(26)}six farthest`);
for (const t of table) {
  console.log(`${t.reach.toFixed(1).padStart(6)}${t.p99.toFixed(1).padStart(7)}${String(t.n).padStart(7)}  ${`${t.character} ${t.actionStateId}`.padEnd(26)}${t.farthest.map((x) => x.toFixed(1)).join(" ")}`);
}

if (!DRY) {
  const characters = {};
  for (const t of table) (characters[t.character] ??= {})[t.actionStateId] = t.reach;
  const out = {
    source: `scripts/probe-move-reach.mjs over ${sources.join(", ")} (outside both scored slices), clean connects only; built by scripts/build-move-reach.mjs`,
    rule: `reach = ${ruleText} + ${MARGIN} units, for moves with at least ${MIN} clean connects that pass ${RADIUS}`,
    radius: RADIUS,
    characters,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
  console.log(`\nwritten to src/data/move-reach.json (${table.length} moves)`);
}
