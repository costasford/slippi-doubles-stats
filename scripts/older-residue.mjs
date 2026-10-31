// The older replays' residue, as a pseudo-arm the census reads.
//
// scripts/census-residue.mjs classes the hits an arm of scripts/measure.mjs gets wrong or leaves open, over the
// replays that carry the attack-instance record. The replays too old to carry it are scored by
// scripts/validate-precision.mjs against lastHitBy, and that harness keeps no full list of the hits it gets wrong --
// precision-errors.json holds the gate's first 400, and precision-flinchless-thrown.json, since 31 Oct 2026, the first
// 400 of each kind off it -- but with SDS_ANSWERS set it writes every answer it gives (scripts/diff-answers.mjs reads the
// same files). This takes an
// arm's precision answers -- the ones .cache/debug/arm.sh writes to .cache/answers-<arm> for replays 1-600 and to
// .cache/answers-older-<arm> for 600-1700, 1700-3000 and 3000-5356 -- and writes every labelled answer whose lastHitBy
// disagrees as .cache/older-<arm>/instance-errors.json, in the shape the census reads, and every labelled hit no rule
// answered as instance-open-labelled.json, so that
//   node scripts/census-residue.mjs older-<arm> --list
// classes them. A hit answered as nobody's (the glass, with no attacker) is neither, as validate-precision.mjs has it. Their truth is lastHitBy: the hit the game credited, which ftColl_8007861C writes on every credited
// hit (OUTSTANDING.md, "What remains").
//
// The fourth range, walk 1700-3000 -- the 103 replays too old for the record inside the instance harness's band, which
// validate-precision.mjs takes since it skips the recorded ones (31 Oct 2026) -- is read with the other three, its
// labelled hits into the same two files. It is required wherever the arm's summary of it,
// .cache/precision-1700-3000-<arm>.txt, exists, so that a run of it that failed cannot drop its replays from the residue
// unsaid, and passed over where there is none, as in an arm measured before it.
//
// And the hits validate-precision.mjs scores off its victim-state gate, which it writes to a folder of their own
// (the answers folder's name and -offgate), go into a pseudo-arm of their own, .cache/older-offgate-<arm>/, so that the
// labelled population above means what it meant before them. Each labelled kind goes into the census population
// scripts/validate-instance-truth.mjs puts the same hit in (its kind of a hit: flinchless before labelled, labelled
// before broken): "labelled-thrown" (a fighter in ThrownF, ThrownB, ThrownHi or ThrownLw, one of that harness's labelled
// hits) as labelled, its open hits in instance-open-labelled.json, and "labelled-flinchless" as flinchless, its open
// hits in instance-open-flinchless.json, where that harness lists every flinchless hit it leaves open, labelled or not;
// each row keeping its own kind as `older`, and its range. The two broken kinds are counted on their line and written to
// no list, as the gate's own broken hits left open are written to none: they have no truth, and the census takes the
// attacker it classes a hit by from the truth, so it could only count a row of them unreadable (census-residue.mjs, its
// classing loop). Were they written, broken-flinchless would go where that harness puts it, in
// instance-open-flinchless.json, and broken-thrown in instance-open.json. Every one is in its range's off-gate answers
// file, and the first 400 of each kind in the range's kept sample of the hits off the gate
// (.cache/precision-<range>-<arm>.flinchless-thrown.json, kept by .cache/debug/arm.sh). A hit whose resolver call threw
// is listed nowhere and counted on its kind's line. An arm measured before that pass has no such answers and gets no
// such folder or line; where a range's summary shows the pass ran, or the arm has off-gate answers for another range, a
// missing file is an error.
//   node scripts/census-residue.mjs older-offgate-<arm> --list
// classes them. An arm named with -offgate at its end or offgate- at its start would read or write another arm's
// off-gate folders (answers-<arm>-offgate, older-offgate-<arm>), and is refused, as .cache/debug/arm.sh refuses it.
//
// Usage: node scripts/older-residue.mjs <arm> [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { replayIndex } from "./lib/replay-index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const [arm, folder] = process.argv.slice(2);
if (!arm) {
  console.error("usage: node scripts/older-residue.mjs <arm> [folder]");
  process.exit(1);
}
if (arm.endsWith("-offgate") || arm.startsWith("offgate-")) {
  console.error(`older-residue ${arm}: a name ending -offgate or beginning offgate- would read or write another arm's off-gate folders: pick another name`);
  process.exit(1);
}
const cache = path.join(here, "..", ".cache");
// Each range's answers folder, in walk order. The fourth is required only where the arm's summary of it exists.
const sources = [
  [`answers-${arm}`, "0-600"],
  [`answers-older-${arm}`, "600-1700"],
  [`answers-older-${arm}`, "1700-3000"],
  [`answers-older-${arm}`, "3000-5356"],
];
const FOURTH = "1700-3000";
// The line validate-precision.mjs heads its second pass's section with, and the method its rows carry where a call
// threw.
const OFF_GATE_SECTION = "=== hits the gate above leaves out";
const THREW = "threw";
// Each labelled off-gate kind's census population, and the broken kinds, counted and written to no list (the header).
const POPULATION = { "labelled-flinchless": "flinchless", "labelled-thrown": "labelled" };
const BROKEN = ["broken-flinchless", "broken-thrown"];
const OFF_KINDS = [...Object.keys(POPULATION), ...BROKEN];
const summaryOf = (range) => path.join(cache, `precision-${range}-${arm}.txt`);
const offGateRan = (range) => fs.existsSync(summaryOf(range)) && fs.readFileSync(summaryOf(range), "utf8").includes(OFF_GATE_SECTION);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const rows = replayIndex(folder ?? "D:/Slippi/doubles");
const byLabel = new Map(rows.map((row) => [row.label, row]));
const errors = [];
const open = [];
// The off-gate pseudo-arm's lists, and each kind's counts.
const offErrors = [];
const offOpen = { labelled: [], flinchless: [] };
const offCounts = new Map(OFF_KINDS.map((kind) => [kind, { rows: 0, wrong: 0, open: 0, threw: 0, unmatched: 0 }]));
const offRanges = [];
const offExpected = sources.some(([dir, range]) => offGateRan(range) || fs.existsSync(path.join(cache, `${dir}-offgate`)));
for (const [dir, range] of sources) {
  const name = `answers-precision-${range}.json`;
  const file = path.join(cache, dir, name);
  if (!fs.existsSync(file)) {
    if (range === FOURTH && !fs.existsSync(summaryOf(range))) continue;
    fail(`no ${path.join(dir, name)} -- run the arm's precision ranges with SDS_ANSWERS set${range === FOURTH ? ` (.cache/precision-${range}-${arm}.txt says this one was run)` : ""}`);
  }
  for (const [label, frame, victim, kind, truth, answer, method] of JSON.parse(fs.readFileSync(file, "utf8"))) {
    if (kind !== "labelled" || truth == null || answer === truth) continue;
    const row = byLabel.get(label) ?? rows.find((r) => r.label.includes(label));
    if (!row) continue;
    if (answer == null) {
      if (method == null) open.push({ file: path.basename(row.file), frame, victim, kind, truth, range });
      continue;
    }
    errors.push({ file: path.basename(row.file), frame, victim, kind, truth, guess: answer, method, range });
  }
  const offDir = `${dir}-offgate`;
  const offFile = path.join(cache, offDir, name);
  if (!fs.existsSync(offFile)) {
    if (offExpected) fail(`no ${path.join(offDir, name)} -- ${offGateRan(range) ? `.cache/precision-${range}-${arm}.txt shows the second pass ran` : "the arm has off-gate answers for another range"}`);
    continue;
  }
  offRanges.push(range);
  for (const [label, frame, victim, kind, truth, answer, method] of JSON.parse(fs.readFileSync(offFile, "utf8"))) {
    if (!OFF_KINDS.includes(kind)) fail(`a row of kind ${JSON.stringify(kind)} in ${path.join(offDir, name)}: only ${OFF_KINDS.join(", ")} are read from there`);
    const n = offCounts.get(kind);
    n.rows++;
    if (answer == null && method === THREW) {
      n.threw++;
      continue;
    }
    // A broken kind's hit left open, counted; answered or given no player, neither.
    if (BROKEN.includes(kind)) {
      if (answer == null && method == null) n.open++;
      continue;
    }
    const pop = POPULATION[kind];
    // Right or given no player: neither wrong nor open.
    if (answer != null ? answer === truth : method != null) continue;
    const row = byLabel.get(label) ?? rows.find((r) => r.label.includes(label));
    if (!row) {
      n.unmatched++;
      continue;
    }
    if (answer == null) {
      offOpen[pop].push({ file: path.basename(row.file), frame, victim, kind: pop, truth, range, older: kind });
      n.open++;
    } else {
      offErrors.push({ file: path.basename(row.file), frame, victim, kind: pop, truth, guess: answer, method, range, older: kind });
      n.wrong++;
    }
  }
}
const out = path.join(cache, `older-${arm}`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "instance-errors.json"), JSON.stringify(errors), "utf8");
fs.writeFileSync(path.join(out, "instance-open-labelled.json"), JSON.stringify(open), "utf8");
console.log(`${errors.length} labelled errors and ${open.length} labelled hits left open over the older replays written to .cache/older-${arm}/`);
if (offRanges.length) {
  const offOut = path.join(cache, `older-offgate-${arm}`);
  fs.mkdirSync(offOut, { recursive: true });
  fs.writeFileSync(path.join(offOut, "instance-errors.json"), JSON.stringify(offErrors), "utf8");
  fs.writeFileSync(path.join(offOut, "instance-open-labelled.json"), JSON.stringify(offOpen.labelled), "utf8");
  fs.writeFileSync(path.join(offOut, "instance-open-flinchless.json"), JSON.stringify(offOpen.flinchless), "utf8");
  const tail = (...kinds) => {
    const n = (key) => kinds.reduce((s, kind) => s + offCounts.get(kind)[key], 0);
    return `of ${n("rows")} hits, ${n("threw")} whose call threw listed nowhere${n("unmatched") ? `, ${n("unmatched")} of no replay in the index` : ""}`;
  };
  const lt = offCounts.get("labelled-thrown");
  const lf = offCounts.get("labelled-flinchless");
  const bf = offCounts.get("broken-flinchless");
  const bt = offCounts.get("broken-thrown");
  const to = `.cache/older-offgate-${arm}/`;
  console.log(`${lt.wrong} labelled-thrown errors and ${lt.open} labelled-thrown hits left open (${tail("labelled-thrown")}) over ${offRanges.join(", ")} written to ${to}, as the census's labelled population`);
  console.log(`${lf.wrong} labelled-flinchless errors and ${lf.open} labelled-flinchless hits left open (${tail("labelled-flinchless")}) written to ${to}, as its flinchless population`);
  console.log(`${bf.open + bt.open} broken hits left open, ${bf.open} broken-flinchless and ${bt.open} broken-thrown (${tail("broken-flinchless", "broken-thrown")}), counted here and written to no list: with no truth the census has no attacker to class them by, and the gate's own broken hits left open are on none either`);
}
