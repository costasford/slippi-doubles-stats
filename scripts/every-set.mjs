// Run every scored set as one arm, keep everything it writes, and compare it with a baseline arm answer by answer.
//
// Every change to src/ is believed only once it has been netted over every set (CLAUDE.md, "Measuring" and "The
// error-list trap"), and every refactor must leave every answer identical. Until 27 Nov 2026 the runs that did that
// were scratch shell scripts kept under .cache/debug (fresh/net.sh, table-fix/run-arm.sh and their copies); this is
// the same sequence, committed:
//
//   main   scripts/measure.mjs over the main collection (the native-record games)
//   new    scripts/measure.mjs over the second set
//   rec    scripts/measure.mjs --records over the main collection (the older games, a regenerated record grafted)
//   old    scripts/validate-precision.mjs over the main collection's four ranges, against lastHitBy, its hits off the
//          victim-state gate into the sibling answers folder old-offgate
//   probe  scripts/probe-stale-misses.mjs over both native-record sets
//
// Each harness runs with SDS_ANSWERS set, so every answer is kept, in a working folder of its own (measure.mjs and
// validate-precision.mjs write fixed-name files into the folder they run in). Everything lands under
// .cache/arms/<arm>/: TREE.txt (what code ran), <set>.txt (each summary), <set>/ (each harness's files), ans/<set>
// (every answer), probe-main.txt and probe-new.txt, and compare-<baseline>.txt.
//
// With --baseline, each answers folder is compared with the baseline arm's by scripts/diff-answers.mjs, and each
// probe's output line for line (the probe prints no timings; node's own warnings are dropped). The exit code is 0
// when every answer and every probe line is the same, 1 when anything changed, 2 when a step failed.
//
// --tree runs another tree's code (a frozen copy of src/, scripts/ and package.json, as the arms of a comparison are
// run: CLAUDE.md, "A run from a worktree measures the worktree's code only if its path says so"). The frame cache is
// then this checkout's (SDS_FRAME_CACHE), and the regenerated records are reached by a junction the runner makes at
// <tree>/.cache/oracle-records and removes when it ends -- removed as a link (rmdir), never followed, so the sidecars
// it points at are untouched; a link already there is left as it was found.
//
// The collections' paths are this machine's (CLAUDE.md, "Measuring"); SDS_MAIN_ROOT and SDS_SECOND_ROOT override them.
// A full run took about 70 minutes at six workers on 24-25 Nov 2026 (.cache/debug/fresh-climb/net.log: 23:48 to 01:10,
// the stale probe first).
//
// Usage:
//   node scripts/every-set.mjs <arm> [--baseline <arm>] [--tree <dir>] [--workers N] [--sets main,new,rec,old,probe]
//   node scripts/every-set.mjs --compare <arm a> <arm b>
//   node scripts/every-set.mjs <arm> --dry-run         prints the steps without running them

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const REPO = path.resolve(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const ARMS = path.join(REPO, ".cache", "arms");
const MAIN_ROOT = process.env.SDS_MAIN_ROOT || "D:/Slippi/doubles";
const SECOND_ROOT = process.env.SDS_SECOND_ROOT || "D:/Slippi/2026-10";
const STEP_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const ALL_SETS = ["main", "new", "rec", "old", "probe"];
const OLD_RANGES = [[0, 600], [600, 1700], [1700, 3000], [3000, 5356]];
const ANSWER_SETS = ["main", "new", "rec", "old", "old-offgate"];

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf(name);
  return i !== -1 && i + 1 < args.length ? args[i + 1] : fallback;
};
const fail = (message) => {
  console.error(message);
  process.exit(2);
};

const armDir = (arm) => (arm.includes("/") || arm.includes("\\") ? path.resolve(arm) : path.join(ARMS, arm));
const dropNodeNoise = (text) => text.split(/\r?\n/).filter((line) => !/^\(node:\d+\)|--trace-warnings/.test(line)).join("\n");

// Every answers folder by scripts/diff-answers.mjs, every probe output line for line. Returns the report's lines and
// whether anything changed.
function compareArms(a, b) {
  const A = armDir(a), B = armDir(b);
  const lines = [`compare ${A} -> ${B}`];
  let changed = false;
  let compared = 0;
  for (const set of ANSWER_SETS) {
    const da = path.join(A, "ans", set), db = path.join(B, "ans", set);
    if (!fs.existsSync(da) || !fs.existsSync(db)) {
      lines.push(`${set}: not in both arms, not compared`);
      continue;
    }
    const run = spawnSync(process.execPath, [path.join(REPO, "scripts", "diff-answers.mjs"), da, db, "--show", "5"], { encoding: "utf8", maxBuffer: 1 << 28 });
    if (run.status !== 0) {
      lines.push(`${set}: diff-answers exited ${run.status}`, run.stderr.trim());
      changed = true;
      continue;
    }
    compared++;
    const out = run.stdout.trim();
    const head = out.split(/\r?\n/)[0];
    const m = /(\d+) changed/.exec(head);
    const n = m ? Number(m[1]) : NaN;
    if (!(n === 0)) changed = true;
    lines.push(`${set}: ${head.replace(/^.*?: /, "")}`);
    if (n !== 0) lines.push(...out.split(/\r?\n/).slice(1).map((l) => `  ${l}`));
  }
  for (const probe of ["probe-main.txt", "probe-new.txt"]) {
    const pa = path.join(A, probe), pb = path.join(B, probe);
    if (!fs.existsSync(pa) || !fs.existsSync(pb)) {
      lines.push(`${probe}: not in both arms, not compared`);
      continue;
    }
    compared++;
    const la = dropNodeNoise(fs.readFileSync(pa, "utf8")).split("\n"), lb = dropNodeNoise(fs.readFileSync(pb, "utf8")).split("\n");
    const differing = [];
    for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) differing.push(i + 1);
    if (differing.length) changed = true;
    lines.push(`${probe}: ${la.length} and ${lb.length} lines, ${differing.length} differing${differing.length ? ` (first at line ${differing[0]})` : ""}`);
  }
  const of = `${compared} of ${ANSWER_SETS.length + 2} compared`;
  lines.push(changed ? `CHANGED (${of})` : `every answer and every probe line the same (${of})`);
  return { lines, changed };
}

if (args[0] === "--compare") {
  if (args.length < 3) fail("usage: node scripts/every-set.mjs --compare <arm a> <arm b>");
  const { lines, changed } = compareArms(args[1], args[2]);
  console.log(lines.join("\n"));
  process.exit(changed ? 1 : 0);
}

const arm = args[0];
if (!arm || arm.startsWith("--")) fail("usage: node scripts/every-set.mjs <arm> [--baseline <arm>] [--tree <dir>] [--workers N] [--sets main,new,rec,old,probe]");
const tree = path.resolve(opt("--tree", REPO));
const baseline = opt("--baseline");
const workers = String(Number(opt("--workers", 6)));
const sets = (opt("--sets", ALL_SETS.join(",")) ?? "").split(",").filter(Boolean);
const dryRun = args.includes("--dry-run");
for (const s of sets) if (!ALL_SETS.includes(s)) fail(`unknown set ${s}; the sets are ${ALL_SETS.join(", ")}`);
if (!fs.existsSync(path.join(tree, "scripts", "measure.mjs"))) fail(`${tree} holds no scripts/measure.mjs`);
const out = armDir(arm);
if (!dryRun && fs.existsSync(path.join(out, "TREE.txt"))) fail(`${out} already holds an arm; name a new one (an arm's output is kept, never overwritten)`);
if (baseline && !fs.existsSync(armDir(baseline))) fail(`no baseline arm at ${armDir(baseline)}`);

const env = { ...process.env };
if (tree !== REPO) env.SDS_FRAME_CACHE = path.join(REPO, ".cache", "frames");

function treeDescription() {
  const stamp = path.join(tree, "TREE.txt");
  if (fs.existsSync(stamp)) return `${tree}: ${fs.readFileSync(stamp, "utf8").trim()}`;
  const rev = spawnSync("git", ["-C", tree, "rev-parse", "--short", "HEAD"], { encoding: "utf8" });
  const dirty = spawnSync("git", ["-C", tree, "status", "--porcelain", "--", "src", "scripts", "package.json"], { encoding: "utf8" });
  return `${tree}: ${rev.stdout.trim() || "no git"}${dirty.stdout.trim() ? " + uncommitted changes to src/, scripts/ or package.json" : ""}`;
}

const steps = [];
const harness = (set, script, root, extra, ansName) => steps.push({
  label: set,
  cwd: path.join(out, set),
  argv: [path.join(tree, "scripts", script), root, ...extra, "--workers", workers],
  log: path.join(out, script === "validate-precision.mjs" ? path.join(set, `precision-${extra[1]}-${extra[3]}.txt`) : `${set}.txt`),
  answers: path.join(out, "ans", ansName),
});
if (sets.includes("probe")) {
  steps.push({ label: "probe main", cwd: out, argv: [path.join(tree, "scripts", "probe-stale-misses.mjs"), "--from", "1700", "--limit", "6000", MAIN_ROOT], log: path.join(out, "probe-main.txt") });
  steps.push({ label: "probe new", cwd: out, argv: [path.join(tree, "scripts", "probe-stale-misses.mjs"), "--from", "0", "--limit", "1000", SECOND_ROOT], log: path.join(out, "probe-new.txt") });
}
if (sets.includes("main")) harness("main", "measure.mjs", MAIN_ROOT, [], "main");
if (sets.includes("new")) harness("new", "measure.mjs", SECOND_ROOT, [], "new");
if (sets.includes("rec")) harness("rec", "measure.mjs", MAIN_ROOT, ["--records"], "rec");
if (sets.includes("old")) for (const [from, limit] of OLD_RANGES) harness("old", "validate-precision.mjs", MAIN_ROOT, ["--from", String(from), "--limit", String(limit)], "old");

if (dryRun) {
  console.log(`arm ${arm} -> ${out}\ntree ${treeDescription()}${tree !== REPO ? `\nSDS_FRAME_CACHE=${env.SDS_FRAME_CACHE}` : ""}`);
  for (const s of steps) console.log(`${s.label}: (cd ${s.cwd}) ${s.answers ? `SDS_ANSWERS=${s.answers} ` : ""}node ${s.argv.join(" ")} > ${s.log}`);
  if (baseline) console.log(`then compare with ${armDir(baseline)}`);
  process.exit(0);
}

// The regenerated records for another tree: a junction made here and removed when the run ends, only if made here.
let madeLink = null;
if (tree !== REPO && sets.includes("rec")) {
  const link = path.join(tree, ".cache", "oracle-records");
  if (!fs.existsSync(link)) {
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(REPO, ".cache", "oracle-records"), link, "junction");
    madeLink = link;
  }
}
function removeLink() {
  if (!madeLink) return;
  // rmdir removes the link itself and never follows it (on Windows through cmd, as the frozen trees' run scripts
  // removed theirs); elsewhere unlink.
  if (process.platform === "win32") spawnSync("cmd.exe", ["/c", "rmdir", madeLink], { stdio: "ignore" });
  else fs.unlinkSync(madeLink);
  console.log(fs.existsSync(madeLink) ? `the junction ${madeLink} could not be removed: remove it with rmdir before deleting the tree` : `junction removed: ${madeLink}`);
  madeLink = null;
}
process.on("SIGINT", () => {
  removeLink();
  process.exit(2);
});

let failed = false;
try {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "TREE.txt"), `${treeDescription()}\n`);
  console.log(`arm ${arm}, tree ${treeDescription()}`);
  for (const s of steps) {
    fs.mkdirSync(s.cwd, { recursive: true });
    fs.mkdirSync(path.dirname(s.log), { recursive: true });
    const fd = fs.openSync(s.log, "w");
    const started = Date.now();
    const run = spawnSync(process.execPath, s.argv, { cwd: s.cwd, env: s.answers ? { ...env, SDS_ANSWERS: s.answers } : env, stdio: ["ignore", fd, fd], timeout: STEP_TIMEOUT_MS });
    fs.closeSync(fd);
    const secs = Math.round((Date.now() - started) / 1000);
    const status = run.error ? `failed: ${run.error.message}` : run.status === 0 ? "ok" : `exited ${run.status ?? run.signal}`;
    console.log(`${s.label}: ${status}, ${secs} s -> ${path.relative(REPO, s.log)}`);
    if (status !== "ok") {
      failed = true;
      break;
    }
  }
} finally {
  removeLink();
}
if (failed) process.exit(2);

if (baseline) {
  const { lines, changed } = compareArms(baseline, arm);
  const report = path.join(out, `compare-${path.basename(armDir(baseline))}.txt`);
  fs.writeFileSync(report, lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  process.exit(changed ? 1 : 0);
}
