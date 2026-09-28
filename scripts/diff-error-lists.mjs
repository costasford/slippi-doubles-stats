// Net two measurement runs against each other, hit by hit.
//
// Totals hide equal trades: a change that repairs one hit and breaks another
// reads as no change at all in "197,047 / 96", and a probe over an existing
// error list is worse than useless because it can only contain hits that were
// already wrong -- it finds what a change repairs and is structurally blind to
// what it costs. That mistake cost a good change once already (see the comment
// at victimInSomebodysHands in src/resolveAttacker.mjs). So every behaviour
// change is netted here instead: which hits are wrong only in A, which only in
// B, and which are wrong in both but answered differently.
//
// Usage: node scripts/diff-error-lists.mjs <baseline.json> <candidate.json>
import fs from "node:fs";

const [a, b] = process.argv.slice(2);
if (!a || !b) {
  console.error("usage: node scripts/diff-error-lists.mjs <baseline.json> <candidate.json>");
  process.exit(2);
}
const load = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const key = (e) => [e.file, e.frame, e.victim, e.kind].join("|");
const A = new Map(load(a).map((e) => [key(e), e]));
const B = new Map(load(b).map((e) => [key(e), e]));

const count = (m) => {
  const by = {};
  for (const e of m.values()) by[e.kind] = (by[e.kind] ?? 0) + 1;
  return `${m.size} (${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(", ")})`;
};
console.log(`baseline  ${a}: ${count(A)}`);
console.log(`candidate ${b}: ${count(B)}`);

const fixed = [...A.keys()].filter((k) => !B.has(k));
const broke = [...B.keys()].filter((k) => !A.has(k));
const moved = [...A].filter(([k, e]) => B.has(k) && (B.get(k).guess !== e.guess || B.get(k).method !== e.method));

console.log(`\nFIXED by the candidate (wrong only in baseline): ${fixed.length}`);
for (const k of fixed) console.log(`  ${JSON.stringify(A.get(k))}`);
console.log(`\nBROKEN by the candidate (wrong only in candidate): ${broke.length}`);
for (const k of broke) console.log(`  ${JSON.stringify(B.get(k))}`);
console.log(`\nSTILL WRONG but answered differently: ${moved.length}`);
for (const [k, e] of moved) console.log(`  base ${JSON.stringify(e)}\n  cand ${JSON.stringify(B.get(k))}`);

const net = fixed.length - broke.length;
console.log(`\nnet: ${net > 0 ? "+" : ""}${net} (${fixed.length} fixed, ${broke.length} broken)`);
console.log(net > 0 && broke.length === 0 ? "VERDICT: strictly better." : net === 0 ? "VERDICT: a wash." : broke.length ? "VERDICT: a trade -- read both lists before deciding." : "VERDICT: worse.");
