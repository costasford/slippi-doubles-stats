// The rebuilt freeze (src/rebuiltFields.mjs, rebuildHitlag) against the recorded one, on every game of a set that records
// it: each switch named turned off alone against the build with every switch on, each post's count and whether it reads
// as a fresh freeze graded against the record -- "fixed" where on matches the record and off does not, "broken" the
// other way, "still off" where both miss it differently -- and, against the file at another commit (--base), the games
// whose rebuilt fields the change moved. Only those games' answers can move: the stripped harness (SDS_STRIP_TO,
// scripts/lib/strip-fields.mjs) reads a game's frames through the rebuilt freeze and item owner alone, so where both
// are the same under both strips the resolver reads the same frames. The list goes to --out as walk indices, for
// SDS_ONLY_WALK (scripts/validate-instance-truth.mjs), and the answers are compared with
// `node scripts/diff-answers.mjs <whole baseline arm> <subset arm> --subset`.
//
// It reads slim copies of the frame cache (scripts/lib/rebuild-slim.mjs), building each the first time a game is read
// and then checking that the rebuild on the copy equals the rebuild on the full game, every post and, under the 3.5
// strip, every item's rebuilt owner (a mismatch is printed as SLIMDIFF and fails the run). The copies are keyed by a
// hash of src/ that leaves rebuiltFields.mjs out, so a change there that starts reading a new field would reuse copies
// without it; two guards fail such a run as SLIMREAD: before it starts, every property name in HEAD's and the base's
// rebuiltFields.mjs is checked against the fields a full game's posts and items carry that the slim copies drop; and as
// it runs, on every --watch-every'th game of each worker (default 20) and its first, what the rebuild reads (HEAD's and
// the base's, under the 3.5 strip) is watched for such a field (on every game, the main collection took 2,421 s warm
// against 1,104 s without it, 30 Dec 2026).
//
// What it cannot see, and refuses rather than miss (exit 1, --force to go on): a base whose other src/ files, or the
// frame cache's or the strip's code, differ from the working tree's -- its rebuild is run against the working tree's
// helpers, not its own -- and a change to a value rebuiltFields.mjs exports beside its functions (ITEM_KIND_MAKER,
// ITEM_MAKING_MOVES: src/resolveAttacker.mjs and src/doublesKnockouts.mjs read them, so such a change moves answers on
// every game). A replay too old to record the freeze has no record to grade and is skipped (the frame cache rebuilds its
// freeze as it reads it); the players the owner rebuild reads, and each replay's version, come off the replay index
// (scripts/lib/replay-index.mjs), which also passes over a singles game, which the answer harness does not score. The SDS_NO_REBUILD_* switches set in the environment are printed and written to --out:
// the answer arms must run under the same.
//
// Usage: node scripts/count-rebuild.mjs <folder> [--switch SDS_NO_REBUILD_X]... [--base <git rev>] [--out <file>]
//          [--from N] [--limit N] [--workers N] [--show N]
//   --base   compares with src/rebuiltFields.mjs at that commit, both strips (3.7.0, the owner kept; 3.5.0, the owner
//            taken off before the freeze is rebuilt, as strippedFrames does); the list of games it moved goes to --out.
//   --show   how many BROKEN and STILLOFF lines to print a switch (default 20).
//   --force  go on past the base and export checks above.
//   --watch-every  how often a worker watches the rebuild's reads (default 20; 1 for every game).
//   --head-file <file>  grade that copy of the rebuild (in src/, named .rebuiltFields.<name>.tmp.mjs) as HEAD.
//   --residue <file>  what HEAD's rebuild still reads wrong, under the 3.7 strip (the owner kept): every run -- a
//            slot's consecutive frames where the record or the rebuild counts above 0 -- holding a post whose rebuilt
//            count is not the recorded one, one JSON line each, {walk, label, slot, k0, k1, rec, got}, the counts from
//            k0 to k1; and a tally of the posts and runs wrong, and of the fresh freezes misread, printed.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readSlim, POST, ITEM } from "./lib/rebuild-slim.mjs";
import { replayIndex } from "./lib/replay-index.mjs";
import * as fc from "./lib/frame-cache.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i !== -1 ? args[i + 1] : fallback; };
const all = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []));
const ROOT = args[0];
if (!ROOT || ROOT.startsWith("--")) { console.error("usage: node scripts/count-rebuild.mjs <folder> [--switch NAME]... [--base REV] [--out FILE] [--from N] [--limit N] [--workers N]"); process.exit(2); }
const SWITCHES = all("--switch");
const BASE = opt("--base", null);
const OUT = opt("--out", null);
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const WORKERS = Number(opt("--workers", 1));
const SHOW = Number(opt("--show", 20));
const SHARD = opt("--shard-json", null);
const BASE_FILE = opt("--base-file", null);
const FORCE = args.includes("--force");
const WATCH_EVERY = Math.max(1, Number(opt("--watch-every", 20)));
const INDEX_FILE = opt("--index-file", null);
const RESIDUE = opt("--residue", null);
// --head-file: grade a copy of the rebuild in place of src/rebuiltFields.mjs (it must sit in src/, as
// src/.rebuiltFields.<name>.tmp.mjs, to import its neighbours), so that a change can be measured before it is made.
const HEAD_FILE = opt("--head-file", null);
const HEAD = await import(pathToFileURL(HEAD_FILE ? path.resolve(HEAD_FILE) : path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "rebuiltFields.mjs")).href);
const ENV_OFF = Object.keys(process.env).filter((v) => v.startsWith("SDS_NO_REBUILD") && process.env[v] === "1").sort();

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const files = walk(ROOT);
const end = Math.min(LIMIT, files.length);

if (!SHARD) {
  // The parent: the base file written once into src/ (it imports its neighbours by relative path), the range split
  // across workers, their tallies merged.
  let baseFile = null;
  if (BASE) {
    const rev = execFileSync("git", ["rev-parse", "--short", BASE], { cwd: repo, encoding: "utf8" }).trim();
    baseFile = path.join(repo, "src", `.rebuiltFields.${rev}.tmp.mjs`);
    fs.writeFileSync(baseFile, execFileSync("git", ["show", `${rev}:src/rebuiltFields.mjs`], { cwd: repo, maxBuffer: 1 << 28 }));
    process.on("exit", () => fs.rmSync(baseFile, { force: true })); // whatever ends the run (not a crash of the process itself)
    const refuse = (why) => { console.log(`REFUSED: ${why}${FORCE ? " (--force: going on)" : " -- pass --force to go on"}`); if (!FORCE) { fs.rmSync(baseFile, { force: true }); process.exit(1); } };
    // The base's rebuild imports its neighbours from the working tree: they must be the base's own.
    const helpers = execFileSync("git", ["diff", "--name-only", rev, "--", "src", "scripts/lib/frame-cache.mjs", "scripts/lib/strip-fields.mjs", "scripts/lib/rebuild-slim.mjs"], { cwd: repo, encoding: "utf8" }).split("\n").filter((x) => x && x !== "src/rebuiltFields.mjs");
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "src"], { cwd: repo, encoding: "utf8" }).split("\n").filter((x) => x && !/^src\/\.rebuiltFields\..+\.tmp\.mjs$/.test(x));
    if (helpers.length || untracked.length) refuse(`the working tree's helpers differ from ${rev}'s (${[...helpers, ...untracked].join(", ")}); its rebuild would run against them`);
    // A value it exports beside its functions is read by the resolver: a change there moves answers on every game.
    const B = await import(pathToFileURL(baseFile).href);
    const values = (M) => Object.fromEntries(Object.entries(M).filter(([, v]) => typeof v !== "function").map(([k, v]) => [k, JSON.stringify(v, (_, x) => (x instanceof Map ? [...x] : x instanceof Set ? [...x] : x))]));
    const vh = values(HEAD), vb = values(B);
    const changed = [...new Set([...Object.keys(vh), ...Object.keys(vb)])].filter((k) => vh[k] !== vb[k]);
    if (changed.length) refuse(`rebuiltFields.mjs's exported values differ from ${rev}'s (${changed.join(", ")}); the resolver reads them, so answers can move on games this does not list`);
  }
  // The replay index, built or refreshed once here (workers read its file): each replay's version and players.
  const indexFile = path.join(repo, ".cache", path.resolve(ROOT) === path.resolve("D:/Slippi/doubles") ? "replay-index.json" : `replay-index-${path.basename(path.resolve(ROOT))}.json`);
  replayIndex(ROOT, indexFile);
  // The property names HEAD's and the base's rebuild use, against the fields a full game carries and the copies drop.
  {
    let first = null; // the first game with an entry: read one at a time, a full entry being 15-17 MB
    for (let w = FROM; w < end && !first?.frames; w++) first = fc.read(fc.cacheDir(repo), files[w]);
    const carried = new Set();
    for (const fr of Object.values(first?.frames ?? {})) { for (const grp of ["players", "followers"]) for (const e of Object.values(fr?.[grp] ?? {})) for (const k of Object.keys(e?.post ?? {})) if (!POST.includes(k)) carried.add(k); for (const it of fr?.items ?? []) for (const k of Object.keys(it)) if (!ITEM.includes(k)) carried.add(k); }
    const names = (text) => new Set([...text.matchAll(/\.([A-Za-z_]\w*)/g)].map((m) => m[1]));
    const used = new Set([...names(fs.readFileSync(HEAD_FILE ? path.resolve(HEAD_FILE) : path.join(repo, "src", "rebuiltFields.mjs"), "utf8")), ...(baseFile ? names(fs.readFileSync(baseFile, "utf8")) : [])]);
    const hit = [...carried].filter((k) => used.has(k));
    if (hit.length) { console.log(`SLIMREAD: rebuiltFields.mjs names ${hit.join(", ")}, which full frames carry and the slim copies drop -- add them to scripts/lib/rebuild-slim.mjs's lists (or, if the name is another object's, rename it)`); if (baseFile) fs.rmSync(baseFile, { force: true }); process.exit(1); }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sds-count-rebuild-"));
  const span = Math.ceil((end - FROM) / WORKERS);
  const slices = [];
  for (let s = FROM; s < end; s += span) slices.push([s, Math.min(s + span, end)]);
  const started = Date.now();
  const run = ([from, to], i) => new Promise((resolve, reject) => {
    const out = path.join(tmp, `shard-${i}.json`);
    const a = [fileURLToPath(import.meta.url), ROOT, "--from", String(from), "--limit", String(to), "--shard-json", out, "--index-file", indexFile, "--watch-every", String(WATCH_EVERY), ...(HEAD_FILE ? ["--head-file", path.resolve(HEAD_FILE)] : []), ...SWITCHES.flatMap((s) => ["--switch", s]), ...(baseFile ? ["--base-file", baseFile] : []), ...(RESIDUE ? ["--residue", out + ".residue"] : [])];
    const child = spawn(process.execPath, a, { stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) => (code === 0 ? resolve(JSON.parse(fs.readFileSync(out, "utf8"))) : reject(new Error(`worker ${i} (${from}-${to}) exited ${code}: ${err.slice(-2000)}`))));
  });
  let shards;
  try {
    shards = await Promise.all(slices.map(run));
    if (RESIDUE) fs.writeFileSync(RESIDUE, slices.map((_, i) => { const p = path.join(tmp, `shard-${i}.json.residue`); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; }).join(""));
  } finally { if (baseFile) fs.rmSync(baseFile, { force: true }); fs.rmSync(tmp, { recursive: true, force: true }); }
  const T = {}, lines = {};
  let games = 0, built = 0, slimDiff = [], moved = [], noEntry = [], old = 0;
  const slimRead = new Set();
  for (const s of shards) {
    games += s.games; built += s.built; slimDiff.push(...s.slimDiff); moved.push(...s.moved); noEntry.push(...s.noEntry); old += s.old;
    for (const k of s.slimRead) slimRead.add(k);
    for (const [m, t] of Object.entries(s.T)) for (const [tag, n] of Object.entries(t)) (T[m] ??= {})[tag] = (T[m][tag] ?? 0) + n;
    for (const [m, ls] of Object.entries(s.lines)) (lines[m] ??= []).push(...ls);
  }
  console.log(`${ROOT}: ${games} games read (${built} slim copies built) in ${Math.round((Date.now() - started) / 1000)} s; HEAD ${execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim()}; switches off in the environment: ${ENV_OFF.join(" ") || "none"}`);
  if (old) console.log(`${old} replays too old to record the freeze skipped`);
  if (RESIDUE) { const R = {}; for (const s of shards) for (const [k, n] of Object.entries(s.R ?? {})) R[k] = (R[k] ?? 0) + n; console.log(`RESIDUE (3.7 strip, HEAD against the record): ${JSON.stringify(R)}; runs to ${RESIDUE}`); }
  if (noEntry.length) console.log(`NOENTRY: ${noEntry.length} games have no frame cache entry and were not read (the answer harness would extract and score them): walk ${noEntry.slice(0, 20).join(", ")}`);
  for (const m of SWITCHES) {
    console.log(`TALLY ${m} ${JSON.stringify(T[m] ?? {})}`);
    for (const l of (lines[m] ?? []).slice(0, SHOW)) console.log(`  ${l}`);
    if ((lines[m] ?? []).length > SHOW) console.log(`  ... ${lines[m].length - SHOW} more`);
  }
  if (BASE) {
    moved.sort((x, y) => x.walk - y.walk);
    console.log(`against ${BASE}: ${moved.length} games moved (3.7: ${moved.filter((g) => g.at7).length}, 3.5: ${moved.filter((g) => g.at5).length}); counts graded against the record, 3.7 strip: ${JSON.stringify(T.base ?? {})}`);
    for (const l of (lines.base ?? []).slice(0, SHOW)) console.log(`  ${l}`);
    if (OUT) { fs.writeFileSync(OUT, JSON.stringify({ root: ROOT, base: BASE, envOff: ENV_OFF, noEntry, walk: moved.map((g) => g.walk), games: moved }, null, 1)); console.log(`walk indices to ${OUT}`); }
  }
  if (slimRead.size) { console.log(`SLIMREAD: the rebuild reads ${[...slimRead].join(", ")}, which full frames carry and the slim copies drop -- add them to scripts/lib/rebuild-slim.mjs's lists`); process.exit(1); }
  if (slimDiff.length) { console.log(`SLIMDIFF: the rebuild on ${slimDiff.length} slim copies differs from the full game's -- the slim field lists miss a field: ${slimDiff.slice(0, 10).join(", ")}`); process.exit(1); }
} else {
  // A worker.
  const BASEM = BASE_FILE ? await import(pathToFileURL(BASE_FILE).href) : null;
  const rows = new Map(JSON.parse(fs.readFileSync(INDEX_FILE, "utf8")).rows.map((r) => [path.resolve(r.file), r]));
  const older = (v, than) => { const a = String(v ?? "0").split(".").map(Number), b = than.split(".").map(Number); for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) < b[i]; return false; };
  // Each game's posts in one fixed order, each with the index of its slot's post on the frame before (-1 for none):
  // a snapshot is an array of counts in that order, so grading compares arrays, not maps of string keys. Its items
  // likewise, for the owners.
  const layout = (F) => {
    const ps = [], keys = [], prev = [], last = new Map(), items = [];
    for (const k of Object.keys(F).map(Number).sort((x, y) => x - y)) {
      for (const grp of ["players", "followers"]) for (const [i, e] of Object.entries(F[k]?.[grp] ?? {})) {
        if (!e?.post) continue;
        const slot = grp + i, p = last.get(slot);
        prev.push(p && p.k === k - 1 ? p.n : -1);
        last.set(slot, { k, n: ps.length });
        ps.push(e.post); keys.push(`f${k} ${slot}`);
      }
      for (const it of F[k]?.items ?? []) items.push(it);
    }
    return { ps, keys, prev: Int32Array.from(prev), items };
  };
  // A count left unwritten is told from a 0 (the readers test != null): -1 for undefined, -2 for null.
  const val = (v) => (v === undefined ? -1 : v === null ? -2 : v);
  const snap = (L) => { const m = new Float64Array(L.ps.length); for (let n = 0; n < m.length; n++) m[n] = val(L.ps[n].hitlagRemaining); return m; };
  const owners = (L) => { const m = new Float64Array(L.items.length); for (let n = 0; n < m.length; n++) m[n] = val(L.items[n].owner); return m; };
  const clear = (L) => { for (const p of L.ps) p.hitlagRemaining = undefined; };
  const setEnv = (off) => { for (const v of SWITCHES) delete process.env[v]; for (const v of off) process.env[v] = "1"; };
  const run = (F, L, off = [], M = HEAD) => { setEnv(off); clear(L); M.rebuildHitlag(F); const m = snap(L); setEnv([]); return m; };
  // The 3.5 strip, as strippedFrames runs it: the owners taken off, the freeze rebuilt, then the owners rebuilt; the
  // freeze and the owners it leaves, the originals put back after.
  const run5 = (F, L, players, M = HEAD) => {
    const kept = L.items.map((it) => it.owner);
    try {
      for (const it of L.items) it.owner = undefined;
      clear(L); M.rebuildHitlag(F); M.rebuildItemOwners(F, players);
      return { h: snap(L), o: owners(L) };
    } finally { L.items.forEach((it, n) => { it.owner = kept[n]; }); }
  };
  // What the rebuild reads on a post or an item that the object does not hold: proxies over a game's posts and items.
  const watched = (F) => {
    const miss = new Set();
    const trap = (tag) => ({ get(t, p, r) { if (typeof p === "string" && !(p in t)) miss.add(tag + p); return Reflect.get(t, p, r); } });
    const W = {};
    for (const [k, fr] of Object.entries(F)) {
      const f = { ...fr };
      for (const grp of ["players", "followers"]) if (fr[grp]) { f[grp] = {}; for (const [i, e] of Object.entries(fr[grp])) f[grp][i] = e?.post ? { ...e, post: new Proxy(e.post, trap("post.")) } : e; }
      if (fr.items) f.items = fr.items.map((it) => new Proxy(it, trap("item.")));
      W[k] = f;
    }
    return { W, miss };
  };
  const KEPT = new Set([...POST.map((x) => "post." + x), ...ITEM.map((x) => "item." + x)]);
  let fullFields = null; // the fields a full post and item carry, off the first full game this worker loads
  const fieldsOf = (F) => { const s = new Set(); for (const fr of Object.values(F)) { for (const grp of ["players", "followers"]) for (const e of Object.values(fr?.[grp] ?? {})) for (const k of Object.keys(e?.post ?? {})) s.add("post." + k); for (const it of fr?.items ?? []) for (const k of Object.keys(it)) s.add("item." + k); } return s; };
  const same = (x, y) => { if (x.length !== y.length) return false; for (let n = 0; n < x.length; n++) if (x[n] !== y[n]) return false; return true; };
  const fresh = (L, m, n) => m[n] > 0 && m[n] >= (L.prev[n] >= 0 ? m[L.prev[n]] : 0);
  const T = {}, lines = {};
  const bump = (m, tag) => { (T[m] ??= {})[tag] = (T[m][tag] ?? 0) + 1; };
  const grade = (mode, label, L, truth, on, off) => {
    for (let n = 0; n < on.length; n++) {
      const x = on[n], y = off[n], fa = fresh(L, on, n), fb = fresh(L, off, n);
      if (x === y && fa === fb) continue;
      const t = truth[n], ft = fresh(L, truth, n);
      if (fa !== fb) bump(mode, fa === ft ? "fresh fixed" : fb === ft ? "fresh broken" : "fresh other");
      if (x !== y) {
        const tag = x === t ? "count fixed" : y === t ? "count broken" : "count still off";
        bump(mode, tag);
        if (tag !== "count fixed") (lines[mode] ??= []).push(`${tag === "count broken" ? "BROKEN" : "STILLOFF"} ${label} ${L.keys[n]} record ${t} on ${x} off ${y}`);
      }
    }
  };
  // The residue: each slot's runs (consecutive frames where the record or the rebuild counts above 0) holding a post
  // whose rebuilt count is not the record's.
  const R = {}, resLines = [];
  const residue = (w, label, L, truth, on) => {
    const runOf = new Int32Array(on.length).fill(-1), runs = [];
    for (let n = 0; n < on.length; n++) {
      const t = truth[n], x = on[n];
      if (x !== t) R["posts wrong"] = (R["posts wrong"] ?? 0) + 1;
      if (fresh(L, on, n) !== fresh(L, truth, n)) R["fresh misread"] = (R["fresh misread"] ?? 0) + 1;
      if (!(t > 0 || x > 0)) continue;
      const p = L.prev[n], r = p >= 0 ? runOf[p] : -1;
      if (r >= 0) { runOf[n] = r; runs[r].ns.push(n); } else { runOf[n] = runs.length; runs.push({ ns: [n] }); }
    }
    for (const r of runs) {
      if (!r.ns.some((n) => on[n] !== truth[n])) continue;
      R["runs wrong"] = (R["runs wrong"] ?? 0) + 1;
      const [k0, slot] = L.keys[r.ns[0]].split(" "), k1 = L.keys[r.ns[r.ns.length - 1]].split(" ")[0];
      resLines.push(JSON.stringify({ walk: w, label, slot, k0: +k0.slice(1), k1: +k1.slice(1), rec: r.ns.map((n) => truth[n]), got: r.ns.map((n) => on[n]) }));
    }
    R.games = (R.games ?? 0) + 1;
  };
  let games = 0, built = 0, old = 0;
  const slimDiff = [], moved = [], noEntry = [], slimRead = new Set();
  for (let w = FROM; w < end; w++) {
    const file = files[w];
    const row = rows.get(path.resolve(file));
    if (row && older(row.slpVersion, "3.8.0")) { old++; continue; }
    if (row && row.players.length < 3) continue; // a singles game: the answer harness takes three players or more
    const s = readSlim(file);
    if (!s) { noEntry.push(w); continue; }
    games++;
    const players = row?.players ?? [];
    const F = s.frames, L = layout(F);
    const label = path.basename(file).replace(/^Game_/, "").replace(/\.slp$/i, "");
    const truth = snap(L);
    const on = run(F, L);
    if (RESIDUE) residue(w, label, L, truth, on);
    // The reads, on a watched copy of the same objects (HEAD's and the base's rebuild under the 3.5 strip, which runs
    // both functions), then the counts and owners themselves on the plain frames.
    if ((w - FROM) % WATCH_EVERY === 0) { const { W, miss } = watched(F); const LW = layout(W); run5(W, LW, players); if (BASEM) run5(W, LW, players, BASEM);
      const odd = [...miss].filter((k) => !KEPT.has(k)); // a kept field is absent from a slim object only where it was undefined
      if (odd.length) { fullFields ??= fieldsOf(s.full ?? fc.read(fc.cacheDir(repo), file)?.frames ?? {}); for (const k of odd) if (fullFields.has(k)) slimRead.add(k); } }
    const on5 = run5(F, L, players);
    if (s.built) {
      built++;
      fullFields ??= fieldsOf(s.full);
      const LF = layout(s.full);
      const fullOn = run(s.full, LF), full5 = run5(s.full, LF, players);
      if (LF.ps.length !== L.ps.length || !same(fullOn, on) || !same(full5.h, on5.h) || !same(full5.o, on5.o)) slimDiff.push(label);
    }
    for (const sw of SWITCHES) grade(sw, label, L, truth, on, run(F, L, [sw]));
    if (BASEM) {
      const b7 = run(F, L, [], BASEM);
      grade("base", label, L, truth, on, b7);
      const b5 = run5(F, L, players, BASEM);
      const at7 = !same(on, b7);
      const at5 = !same(on5.h, b5.h) || !same(on5.o, b5.o);
      if (at7 || at5) moved.push({ walk: w, label, at7, at5, owners5: !same(on5.o, b5.o) });
    }
  }
  if (RESIDUE) fs.writeFileSync(RESIDUE, resLines.map((l) => l + "\n").join(""));
  fs.writeFileSync(SHARD, JSON.stringify({ games, built, old, slimDiff, moved, noEntry, slimRead: [...slimRead], T, lines, R }));
}
