// Net one harness arm against another: totals, per method, and hit by hit.
//
// CLAUDE.md asks three things of every comparison, and this does all three in one go:
// read both arms' per-method tables (a total hides a rule withdrawing answers that
// another takes back -- MOVE_DAMAGE_CEILING at 1.01 netted twelve right answers lost
// while move timing gave up 452); net the error lists hit by hit (what diff-error-lists.mjs
// does); and net the open lists too, because a right answer turning open is in neither
// arm's error list.
//
// An arm is a name under .cache: its summary in .cache/<arm>.txt and its six per-hit files
// in .cache/<arm>/, which is how CLAUDE.md says to keep an arm's output before the next
// run overwrites it.
//
// Names a replay by Slippi's timestamp, or by a hash where the file was renamed -- some
// were, to the players' tags (scripts/lib/replay-label.mjs). Never prints names or codes.
//
// Usage: node scripts/net-arms.mjs <baseline arm> <candidate arm>
//   e.g. node scripts/net-arms.mjs full-charge full-ht-115
import fs from "node:fs";
import { replayLabel } from "./lib/replay-label.mjs";

const [A, B] = process.argv.slice(2);
if (!A || !B) {
  console.error("usage: node scripts/net-arms.mjs <baseline arm> <candidate arm>   (names under .cache)");
  process.exit(2);
}
const text = (arm) => fs.readFileSync(`.cache/${arm}.txt`, "utf8");
const list = (arm, file) => {
  const f = `.cache/${arm}/${file}`;
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
};

// Each kind's block in measure.mjs's summary: "labelled hits: ...", then "rules answer ...,
// leave N open", then a method table ending in ALL.
function tables(src) {
  const out = {};
  let kind = null;
  for (const line of src.split(/\r?\n/)) {
    const head = /^(labelled|broken|flinchless) hits: /.exec(line);
    if (head) {
      kind = head[1];
      out[kind] = { open: null, methods: {} };
      continue;
    }
    if (!kind) continue;
    const open = /leave (\d+) open/.exec(line);
    if (open) out[kind].open = Number(open[1]);
    const row = /^\s+(\S+)\s+(\d+)\s+(\d+)\s+[\d.]+%/.exec(line);
    if (row) {
      out[kind].methods[row[1]] = { right: Number(row[2]), wrong: Number(row[3]) };
      if (row[1] === "ALL") kind = null;
    }
  }
  return out;
}
const ta = tables(text(A));
const tb = tables(text(B));
console.log(`${A} -> ${B}`);
for (const kind of ["labelled", "broken", "flinchless"]) {
  const a = ta[kind];
  const b = tb[kind];
  if (!a || !b) continue;
  const all = (t) => t.methods.ALL ?? { right: 0, wrong: 0 };
  console.log(`  ${kind.padEnd(10)} ${all(a).right} / ${all(a).wrong}, ${a.open} open  ->  ${all(b).right} / ${all(b).wrong}, ${b.open} open`);
  for (const m of new Set([...Object.keys(a.methods), ...Object.keys(b.methods)])) {
    if (m === "ALL") continue;
    const x = a.methods[m] ?? { right: 0, wrong: 0 };
    const y = b.methods[m] ?? { right: 0, wrong: 0 };
    if (x.right !== y.right || x.wrong !== y.wrong) console.log(`      ${m.padEnd(20)} ${x.right}/${x.wrong} -> ${y.right}/${y.wrong}`);
  }
}

const key = (e) => `${e.file}|${e.frame}|${e.victim}`;
const show = (e) =>
  `${replayLabel(e.file)} f${e.frame} P${e.victim} dmg ${Number(e.dmg).toFixed(2)} truth P${e.truth}${e.guess != null ? ` guess P${e.guess} by ${e.method}` : ""}`;
function net(file, label) {
  const a = list(A, file);
  const b = list(B, file);
  const inA = new Map(a.map((e) => [key(e), e]));
  const inB = new Map(b.map((e) => [key(e), e]));
  const gone = a.filter((e) => !inB.has(key(e)));
  const came = b.filter((e) => !inA.has(key(e)));
  const errors = file === "instance-errors.json";
  const changed = errors ? b.filter((e) => inA.has(key(e)) && (inA.get(key(e)).guess !== e.guess || inA.get(key(e)).method !== e.method)) : [];
  console.log(`\n${label}: ${a.length} -> ${b.length}   (${gone.length} no longer, ${came.length} new${errors ? `, ${changed.length} answered differently` : ""})`);
  for (const e of gone) console.log(`   - ${e.kind ? e.kind + " " : ""}${show(e)}`);
  for (const e of came) console.log(`   + ${e.kind ? e.kind + " " : ""}${show(e)}`);
  for (const e of changed) console.log(`   ~ ${show(inA.get(key(e)))}  now  guess P${e.guess} by ${e.method}`);
}
net("instance-errors.json", "wrong (every kind)");
net("instance-open-labelled.json", "open, labelled");
net("instance-open.json", "open, broken");
net("instance-open-flinchless.json", "open, flinchless");
