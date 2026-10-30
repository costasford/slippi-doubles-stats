// The older replays' residue, as a pseudo-arm the census reads.
//
// scripts/census-residue.mjs classes the hits an arm of scripts/measure.mjs gets wrong or leaves open, over the
// replays that carry the attack-instance record. The replays too old to carry it are scored by
// scripts/validate-precision.mjs against lastHitBy, and that harness keeps no list of the hits it gets wrong -- but
// with SDS_ANSWERS set it writes every answer it gives (scripts/diff-answers.mjs reads the same files). This takes an
// arm's precision answers -- the ones .cache/debug/arm.sh writes to .cache/answers-<arm> for replays 1-600 and to
// .cache/answers-older-<arm> for 600-1700 and 3000-5356 -- and writes every labelled answer whose lastHitBy disagrees
// as .cache/older-<arm>/instance-errors.json, in the shape the census reads, and every labelled hit no rule answered
// as instance-open-labelled.json, so that
//   node scripts/census-residue.mjs older-<arm> --list
// classes them. A hit answered as nobody's (the glass, with no attacker) is neither, as validate-precision.mjs has it. Their truth is lastHitBy: the hit the game credited, which ftColl_8007861C writes on every credited
// hit (OUTSTANDING.md, "What remains").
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
const cache = path.join(here, "..", ".cache");
const sources = [
  [`answers-${arm}`, "answers-precision-0-600.json"],
  [`answers-older-${arm}`, "answers-precision-600-1700.json"],
  [`answers-older-${arm}`, "answers-precision-3000-5356.json"],
];
const rows = replayIndex(folder ?? "D:/Slippi/doubles");
const byLabel = new Map(rows.map((row) => [row.label, row]));
const errors = [];
const open = [];
for (const [dir, name] of sources) {
  const file = path.join(cache, dir, name);
  if (!fs.existsSync(file)) {
    console.error(`no ${path.join(dir, name)} -- run the arm's precision ranges with SDS_ANSWERS set`);
    process.exit(1);
  }
  for (const [label, frame, victim, kind, truth, answer, method] of JSON.parse(fs.readFileSync(file, "utf8"))) {
    if (kind !== "labelled" || truth == null || answer === truth) continue;
    const row = byLabel.get(label) ?? rows.find((r) => r.label.includes(label));
    if (!row) continue;
    const range = name.replace("answers-precision-", "").replace(".json", "");
    if (answer == null) {
      if (method == null) open.push({ file: path.basename(row.file), frame, victim, kind, truth, range });
      continue;
    }
    errors.push({ file: path.basename(row.file), frame, victim, kind, truth, guess: answer, method, range });
  }
}
const out = path.join(cache, `older-${arm}`);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "instance-errors.json"), JSON.stringify(errors), "utf8");
fs.writeFileSync(path.join(out, "instance-open-labelled.json"), JSON.stringify(open), "utf8");
console.log(`${errors.length} labelled errors and ${open.length} labelled hits left open over the older replays written to .cache/older-${arm}/`);
