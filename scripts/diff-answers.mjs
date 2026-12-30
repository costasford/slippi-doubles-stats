// Two arms' answers, hit by hit: every hit whose answer or method changed.
//
// scripts/net-arms.mjs nets two arms' totals and their error and open lists, which says whether
// an outcome moved but not which right answers changed hands between methods -- and a change can
// move many of those with every total staying put. This reads the answers the two harnesses
// write with SDS_ANSWERS=<dir> (scripts/validate-instance-truth.mjs, through scripts/measure.mjs,
// and scripts/validate-precision.mjs) and lists every hit whose answer or method differs, by
// transition, each with its frame. A hit present in one arm and not the other is listed too: the
// populations a change scores are part of what it changes. scripts/validate-precision.mjs writes
// the hits off its victim-state gate to the sibling folder <dir>-offgate (since 31 Oct 2026), so
// run this on that pair of folders as well to see them.
//
// Replays are named as the harnesses name them (scripts/lib/replay-label.mjs), never by file.
//
// Usage: node scripts/diff-answers.mjs <dir a> <dir b> [--show N] [--subset]
//   --show is how many hits to print under each transition (default 20; 0 prints none).
//   --subset compares only the replays both arms hold -- an arm run on some games alone (SDS_ONLY_WALK, written by
//   scripts/count-rebuild.mjs) against a whole one.
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const showAt = args.indexOf("--show");
const SHOW = showAt !== -1 ? Number(args[showAt + 1]) : 20;
const SUBSET = args.includes("--subset");
const [A, B] = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--show");
if (!A || !B) {
  console.error("usage: node scripts/diff-answers.mjs <dir a> <dir b> [--show N]");
  process.exit(2);
}

function load(dir) {
  const hits = new Map();
  for (const name of fs.readdirSync(dir)) {
    if (!name.startsWith("answers-") || !name.endsWith(".json")) continue;
    const harness = name.startsWith("answers-instance") ? "scoreable" : "lastHitBy";
    for (const [replay, frame, victim, kind, truth, guess, method] of JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"))) {
      hits.set(`${harness}|${replay}|${frame}|${victim}|${kind}`, { harness, replay, frame, victim, kind, truth, guess, method });
    }
  }
  return hits;
}
const outcome = (h) => (!h ? "absent" : h.guess === null ? (h.method ? "no player" : "open") : h.truth === null ? "answered" : h.guess === h.truth ? "right" : "wrong");
const said = (h) => (!h ? "-" : h.guess === null ? (h.method ?? "open") : `P${h.guess} ${h.method}`);

const a = load(A);
const b = load(B);
if (SUBSET) {
  // The replays only one arm holds are said, not dropped unseen: a listed game the subset arm failed to read shows here.
  const ra = new Set([...a.values()].map((h) => h.replay)), rb = new Set([...b.values()].map((h) => h.replay));
  const onlyA = [...ra].filter((r) => !rb.has(r)), onlyB = [...rb].filter((r) => !ra.has(r));
  const both = (m, r) => { for (const [k, h] of m) if (!r.has(h.replay)) m.delete(k); };
  both(a, rb);
  both(b, ra);
  console.log(`--subset: ${[...ra].filter((r) => rb.has(r)).length} replays both arms hold; ${onlyA.length} only in ${A}, ${onlyB.length} only in ${B}${onlyB.length ? " (" + onlyB.slice(0, 10).join(", ") + ")" : ""}`);
}
const groups = new Map();
for (const key of new Set([...a.keys(), ...b.keys()])) {
  const x = a.get(key);
  const y = b.get(key);
  if (x && y && x.guess === y.guess && x.method === y.method) continue;
  const h = x ?? y;
  const other = x && y && x.guess !== null && y.guess !== null && x.guess !== y.guess ? ", another player" : "";
  const group = `${h.harness} ${h.kind}: ${outcome(x)} (${x?.method ?? "-"}) -> ${outcome(y)} (${y?.method ?? "-"})${other}`;
  (groups.get(group) ?? groups.set(group, []).get(group)).push({ h, x, y });
}
let changed = 0;
for (const rows of groups.values()) changed += rows.length;
console.log(`${A} -> ${B}: ${a.size} and ${b.size} hits, ${changed} changed`);
for (const [group, rows] of [...groups].sort((p, q) => q[1].length - p[1].length)) {
  console.log(`\n${String(rows.length).padStart(6)}  ${group}`);
  for (const { h, x, y } of rows.slice(0, SHOW)) console.log(`          ${h.replay} f${h.frame} victim P${h.victim}, truth ${h.truth === null ? "-" : `P${h.truth}`}: ${said(x)} -> ${said(y)}`);
}
