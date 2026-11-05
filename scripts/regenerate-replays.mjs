// Regenerates replays in Slippi's playback build, so that a replay recorded before Slippi 3.16 gets the
// attack-instance record its original never had, kept as a sidecar for the instance harness
// (scripts/validate-instance-truth.mjs --records). OUTSTANDING.md section 3, "A truth for the older replays: Slippi's
// playback build regenerates them with the record — measured, not run", has what was measured before this was built.
//
// What it drives, all read at the installed build's own release, Ishiiruka tag v3.5.2 (bffe989), and measured in it:
// - the user's installed playback build (%APPDATA%/Slippi Launcher/playback), never its configuration: every Dolphin
//   runs with -u a user folder of its own under .cache/dolphin-oracle, its Dolphin.ini copied from the installed one
//   with SlippiRegenerateReplays on (in a playback build the file writer is gated on it: EXI_DeviceSlippi.cpp,
//   writeToFileAsync), unlimited speed, sound, the spectator server, the jukebox and rank display off, panic dialogs
//   and on-screen messages off, the render window inside the main one, VSync off;
// - playback's queue mode, many replays to one Dolphin ({"mode":"queue","queue":[{path,startFrame}]}, "[NO_GAME]" on
//   --cout once it is empty: SlippiReplayComm.cpp), each entry's startFrame its own last frame, so every game
//   hard-fast-forwards to its end, simulated and not drawn (FRAME_RESP_FASTFORWARD; slippi-ssbm-asm
//   Playback/Core/FastForward/FastForward.asm), the regenerated games measured the same as at normal speed;
// - the window hidden (spawned with windowsHide), the process at below-normal priority, and its --cout written to a
//   file, not a pipe: from a queue's second game on, playback prints a [CURRENT_FRAME] line every frame
//   (outputCurrentFrame, set at the first game's startFrame, is cleared only at an endFrame, INT_MAX by default:
//   EXI_DeviceSlippi.cpp, prepareFrameData), and a pipe left unread while this judges a finished queue would stall it.
// A regenerated file is named by the second its game began (createNewFile), so each is moved aside the moment Dolphin
// lets go of it and matched to its original afterwards by the Game Start's random seed and last frame, or by the seed
// alone where it is the queue's only game with it; a game short enough to begin within a second of the next is played
// in a queue of its own. Each matched game is compared with its original (scripts/lib/regenerated-record.mjs,
// compareReplays), its record kept off it with the verdict (extractRecord) under .cache/oracle-records, the
// regenerated file then deleted unless --keep, and one line logged to .cache/oracle-records/log.jsonl, naming games by
// walk index and label only. A game with a readable sidecar already is skipped, so a run picks up where the last left
// off; one run at a time, by a lock under .cache/dolphin-oracle.
//
// Usage: node scripts/regenerate-replays.mjs <folder> [--from N] [--limit N] [--every N] [--walk i,j,...] [--workers N]
//          [--chunk N] [--keep] [--dry-run]
//   --from/--limit are walk indices (--limit an end index), as every harness counts them (scripts/lib/replay-index.mjs);
//   --every N takes every Nth replay of the range, for a sample; --walk those indices alone; only doubles recorded
//   before 3.16 are taken. --workers Dolphins side by side (3: three saturated this six-core machine at about 570 frames
//   a second together); --chunk games to a queue (20). The disc is SDS_MELEE_ISO, or the user's dump on their desktop.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SlippiGame } from "@slippi/slippi-js/node";
import { replayIndex } from "./lib/replay-index.mjs";
import { recordDir, recordPath, readRecord, writeRecord, compareReplays, extractRecord, identityOf } from "./lib/regenerated-record.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLAYBACK = path.join(process.env.APPDATA ?? "", "Slippi Launcher", "playback");
const EXE = path.join(PLAYBACK, "Slippi Dolphin.exe");
const INSTALLED_INI = path.join(PLAYBACK, "User", "Config");
const ISO = process.env.SDS_MELEE_ISO ?? path.join(os.homedir(), "Desktop", "super smash bros", "Super Smash Bros. Melee (v1.02).iso");
// The build every measurement was made in, by its own version string, and the recorder version it writes; another
// could regenerate differently.
const BUILD = "Faster Melee - Slippi (3.5.2) - Playback";
const RECORDER = "3.19.0";
// A game of fewer frames than this can begin within a second of the one after it in a queue: played alone.
const SHORT = 900;
// A queue that has moved no file for this long, plus its longest game's frames at 50 a second, is given up.
const STALL_MS = 120_000;

const args = process.argv.slice(2);
const root = args[0] && !args[0].startsWith("--") ? args[0] : "D:/Slippi/doubles";
const opt = (name, fallback) => (args.includes(name) ? Number(args[args.indexOf(name) + 1]) : fallback);
const FROM = opt("--from", 0), LIMIT = opt("--limit", Infinity), EVERY = opt("--every", 1);
const WORKERS = opt("--workers", 3), CHUNK = opt("--chunk", 20);
const KEEP = args.includes("--keep"), DRY = args.includes("--dry-run");
const RECORDS = recordDir(REPO);
const LOG = path.join(RECORDS, "log.jsonl");
const KEPT_DIR = path.join(REPO, ".cache", "oracle-regenerated");

const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number), b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};
// The main collection's index is the default one; another root's is its own, so this never rewrites the main one's.
const indexFile = path.resolve(root) === path.resolve("D:/Slippi/doubles") ? undefined : path.join(REPO, ".cache", `replay-index-${path.basename(path.resolve(root))}.json`);
const index = replayIndex(root, indexFile);
const WALK = args.includes("--walk") ? new Set(args[args.indexOf("--walk") + 1].split(",").map(Number)) : null;
const rows = WALK ? index.filter((r) => WALK.has(r.i)) : index.slice(FROM, LIMIT).filter((_, k) => k % EVERY === 0);
const todo = rows.filter((r) => r.players.length >= 3 && !atLeast(r.slpVersion, "3.16.0") && !readRecord(RECORDS, r.file));
console.log(`${rows.length} replays${WALK ? " named" : ` in walk ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}${EVERY > 1 ? `, every ${EVERY}th` : ""}`}; ${todo.length} doubles recorded before 3.16 without a record yet`);
if (DRY || !todo.length) process.exit(0);

if (!fs.existsSync(EXE) || !fs.readFileSync(EXE).includes(Buffer.from(BUILD))) {
  console.error(`The installed playback build is not "${BUILD}", the build this was measured in. Re-run the trial in OUTSTANDING.md section 3 before trusting another.`);
  process.exit(1);
}
if (!fs.existsSync(ISO)) {
  console.error("No disc found; set SDS_MELEE_ISO.");
  process.exit(1);
}

// One run at a time: the slots' folders are fixed, and a second run would take the first's files.
const LOCK = path.join(REPO, ".cache", "dolphin-oracle", "regenerate.lock");
fs.mkdirSync(path.dirname(LOCK), { recursive: true });
try {
  const held = Number(fs.readFileSync(LOCK, "utf8"));
  let alive = false;
  try { process.kill(held, 0); alive = true; } catch {}
  if (alive) { console.error(`Another regeneration run (process ${held}) holds ${path.relative(REPO, LOCK)}.`); process.exit(1); }
} catch {}
fs.writeFileSync(LOCK, String(process.pid));
const unlock = () => { try { if (fs.readFileSync(LOCK, "utf8") === String(process.pid)) fs.rmSync(LOCK); } catch {} };
process.on("exit", unlock);

function setKeys(ini, section, keys) {
  const lines = ini.split(/\r?\n/);
  let start = lines.findIndex((l) => l.trim() === `[${section}]`);
  if (start < 0) { lines.push(`[${section}]`); start = lines.length - 1; }
  let end = lines.findIndex((l, i) => i > start && /^\[/.test(l));
  if (end < 0) end = lines.length;
  for (const [k, v] of Object.entries(keys)) {
    const at = lines.findIndex((l, i) => i > start && i < end && l.split("=")[0].trim() === k);
    if (at >= 0) lines[at] = `${k} = ${v}`;
    else { lines.splice(end, 0, `${k} = ${v}`); end++; }
  }
  return lines.join("\n");
}

/** A slot's own user folder, its settings copied from the installed build's, and its empty working folders. */
function setup(slot) {
  const base = path.join(REPO, ".cache", "dolphin-oracle", `queue-${slot}`);
  const user = path.join(base, "User"), cfg = path.join(user, "Config"), regen = path.join(base, "regen-work"), held = path.join(base, "held");
  for (const d of [regen, held]) fs.rmSync(d, { recursive: true, force: true });
  for (const d of [cfg, path.join(user, "GC"), regen, held]) fs.mkdirSync(d, { recursive: true });
  const slash = (p) => p.replace(/\\/g, "/");
  let ini = fs.readFileSync(path.join(INSTALLED_INI, "Dolphin.ini"), "utf8");
  ini = setKeys(ini, "Core", {
    EmulationSpeed: "0.00000000", SlippiRegenerateReplays: "True", SlippiReplayRegenerateDir: slash(regen),
    SlippiEnableSpectator: "False", SlippiJukeboxEnabled: "False", SlippiJukeboxVolume: "0",
    SlippiPlayerRankDisplay: "False", SlippiOpponentRankDisplay: "False",
    MemcardAPath: slash(path.join(user, "GC", "MemoryCardA.USA.raw")), MemcardBPath: slash(path.join(user, "GC", "MemoryCardB.USA.raw")),
  });
  ini = setKeys(ini, "Interface", { ConfirmStop: "False", PauseOnFocusLost: "False", UsePanicHandlers: "False", OnScreenDisplayMessages: "False" });
  ini = setKeys(ini, "Display", { Fullscreen: "False", RenderToMain: "True" });
  ini = setKeys(ini, "DSP", { Backend: "No audio output", Volume: "0" });
  fs.writeFileSync(path.join(cfg, "Dolphin.ini"), ini);
  fs.copyFileSync(path.join(INSTALLED_INI, "Logger.ini"), path.join(cfg, "Logger.ini"));
  const gfx = fs.readFileSync(path.join(INSTALLED_INI, "GFX.ini"), "utf8");
  fs.writeFileSync(path.join(cfg, "GFX.ini"), setKeys(setKeys(gfx, "Hardware", { VSync: "False" }), "Settings", { EFBScale: "2" }));
  fs.rmSync(path.join(user, "GameSettings", "GALE01r2.ini"), { force: true });
  return { base, user, regen, held };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The metadata's last frame, which equalled the last frame parsed on 40 of 40 older replays sampled through the walk
// order and reads in 24 ms against 1.3 s (5 Nov 2026); the frames parsed where a file has no metadata.
const lastFrameOf = (game) => game.getMetadata()?.lastFrame ?? game.getLatestFrame()?.frame;

/** One queue in one Dolphin: the regenerated files, moved aside as Dolphin lets go of them, and how it ended. */
async function playQueue(slot, games) {
  const { base, user, regen, held } = setup(slot);
  const json = path.join(base, "playback.json"), cout = path.join(base, "cout.txt");
  fs.writeFileSync(json, JSON.stringify({ mode: "queue", commandId: `regenerate-${slot}-${Date.now()}`, isRealTimeMode: false,
    queue: games.map((g) => ({ path: path.resolve(g.file), startFrame: g.last })) }));
  const out = fs.openSync(cout, "w");
  const child = spawn(EXE, ["-u", user, "-i", json, "-e", ISO, "--cout", "-b"], { stdio: ["ignore", out, "ignore"], windowsHide: true });
  fs.closeSync(out);
  let exited = false, failed = null;
  child.on("exit", () => { exited = true; });
  child.on("error", (e) => { exited = true; failed = e.code ?? "spawn error"; });
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
  let moved = 0, lastMove = Date.now(), noGameAt = null;
  const sweep = () => {
    for (const f of fs.readdirSync(regen).filter((x) => x.endsWith(".slp"))) {
      try { fs.renameSync(path.join(regen, f), path.join(held, `${String(moved).padStart(4, "0")}.slp`)); moved++; lastMove = Date.now(); } catch {}
    }
  };
  const noGame = () => {
    try {
      const fd = fs.openSync(cout, "r"), size = fs.fstatSync(fd).size, len = Math.min(size, 4096), buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, size - len);
      fs.closeSync(fd);
      return buf.toString().includes("[NO_GAME]");
    } catch { return false; }
  };
  const longest = Math.max(...games.map((g) => g.last + 124));
  let ending = "stalled";
  while (!exited) {
    await sleep(100);
    sweep();
    if (moved >= games.length) { ending = "all files"; break; }
    if (noGameAt == null && noGame()) noGameAt = Date.now();
    // [NO_GAME]: the queue is empty and Dolphin writes nothing more once the last file closes
    if (noGameAt != null && Date.now() - noGameAt > 20_000) { ending = "[NO_GAME]"; break; }
    if (Date.now() - lastMove > STALL_MS + (longest / 50) * 1000) break;
  }
  if (exited && ending === "stalled") ending = failed ?? "Dolphin exited";
  if (!exited) child.kill();
  for (let k = 0; k < 40 && !exited; k++) await sleep(250);
  sweep();
  return { files: fs.readdirSync(held).filter((x) => x.endsWith(".slp")).map((x) => path.join(held, x)), ending };
}

function log(line) {
  fs.mkdirSync(RECORDS, { recursive: true });
  fs.appendFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), ...line }) + "\n");
}
const errorCode = (e) => e?.code ?? e?.name ?? "error";

/** Each regenerated file matched to its original, compared, and its record kept. */
function keep(games, files, slot, ending) {
  const byKey = new Map(), bySeed = new Map();
  for (const g of games) {
    const k = `${g.seed}:${g.last}`;
    if (byKey.has(k)) log({ i: g.i, label: g.label, slot, error: "two games of the queue share a seed and a last frame" });
    byKey.set(k, g);
    bySeed.set(g.seed, bySeed.has(g.seed) ? null : g);
  }
  const done = new Set();
  let faithful = 0, kept = 0;
  const setAside = (f, why) => {
    if (!KEEP) return fs.rmSync(f, { force: true });
    fs.mkdirSync(path.join(KEPT_DIR, "unmatched"), { recursive: true });
    fs.renameSync(f, path.join(KEPT_DIR, "unmatched", `${slot}-${Date.now()}-${why}.slp`));
  };
  for (const f of files) {
    let g = null;
    try {
      const regen = new SlippiGame(f);
      const s = regen.getSettings(), last = lastFrameOf(regen);
      g = byKey.get(`${s?.randomSeed}:${last}`) ?? bySeed.get(s?.randomSeed) ?? null;
      if (!g || done.has(g.i)) { setAside(f, "unmatched"); continue; }
      done.add(g.i);
      if (s.slpVersion !== RECORDER) {
        log({ i: g.i, label: g.label, slot, error: `regenerated as ${s.slpVersion}, not the measured ${RECORDER}` });
        setAside(f, "version");
        continue;
      }
      const orig = new SlippiGame(g.file);
      const verdict = compareReplays(g.file, f, { orig, regen });
      const original = identityOf(g.file, orig.getFrames(), orig.getSettings().players);
      writeRecord(RECORDS, g.file, extractRecord(regen, original, verdict, { made: new Date().toISOString(), build: BUILD, mode: "fast-forward queue" }));
      kept++;
      if (verdict.faithful) faithful++;
      log({ i: g.i, label: g.label, version: g.version, frames: g.last + 124, slot, faithful: verdict.faithful, firstDifference: verdict.firstDifference, regenVersion: verdict.regenVersion, ...(last !== g.last ? { regenLastFrame: last } : {}) });
      if (KEEP) fs.renameSync(f, path.join(KEPT_DIR, `w${g.i}.slp`));
      else fs.rmSync(f, { force: true });
    } catch (e) {
      log({ i: g?.i ?? null, label: g?.label ?? null, slot, error: `could not keep: ${errorCode(e)}` });
      try { fs.rmSync(f, { force: true }); } catch {}
    }
  }
  for (const g of games) if (!done.has(g.i)) log({ i: g.i, label: g.label, slot, error: `no regenerated file matched (queue ended: ${ending})` });
  return { kept, faithful, moved: files.length };
}

if (KEEP) fs.mkdirSync(KEPT_DIR, { recursive: true });
const read = todo.map((r) => {
  try {
    const g = new SlippiGame(r.file);
    return { i: r.i, label: r.label, version: r.slpVersion, file: r.file, last: lastFrameOf(g), seed: g.getSettings()?.randomSeed };
  } catch { return { i: r.i, unreadable: true }; }
});
// A replay that cannot be read, or that ended before frame 0, in the countdown, where no hit lands (walk 3360 of the main
// collection, its last frame its first, -123, in the 10% sample of 5 Nov 2026), has no hit to give a truth to: passed
// over, and named.
const games = read.filter((g) => !g.unreadable && Number.isFinite(g.last) && g.last >= 0);
const passed = read.filter((g) => !games.includes(g));
if (passed.length) console.log(`passed over, unreadable or ending before frame 0: ${passed.map((g) => `walk ${g.i}${g.unreadable ? " (unreadable)" : ` (last frame ${g.last})`}`).join(", ")}`);
const chunks = [];
for (const g of games.filter((x) => x.last < SHORT)) chunks.push([g]);
const long = games.filter((x) => x.last >= SHORT);
for (let k = 0; k < long.length; k += CHUNK) chunks.push(long.slice(k, k + CHUNK));
const total = games.reduce((a, g) => a + g.last + 124, 0);
console.log(`${games.length} games, ${total} frames, in ${chunks.length} queues over ${WORKERS} Dolphins`);
const t0 = Date.now();
let done = 0, kept = 0, faithful = 0, emptyInARow = 0, aborted = false;
await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
  while (chunks.length && !aborted) {
    const chunk = chunks.shift();
    let r;
    try {
      const { files, ending } = await playQueue(w + 1, chunk);
      r = keep(chunk, files, w + 1, ending);
    } catch (e) {
      for (const g of chunk) log({ i: g.i, label: g.label, slot: w + 1, error: `queue failed: ${errorCode(e)}` });
      r = { kept: 0, faithful: 0, moved: 0 };
    }
    // three queues in a row that gave nothing back: something is wrong with the setup, not with the games
    emptyInARow = r.moved ? 0 : emptyInARow + 1;
    if (emptyInARow >= 3) { aborted = true; console.error("Three queues in a row produced no regenerated file; stopping. See the log."); }
    done += chunk.length; kept += r.kept; faithful += r.faithful;
    console.log(`${done} of ${games.length} played, ${kept} records kept, ${faithful} faithful, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
}));
console.log(`${aborted ? "stopped" : "done"}: ${kept} records kept of ${games.length} games, ${faithful} faithful, in ${Math.round((Date.now() - t0) / 1000)} s (log: ${path.relative(REPO, LOG)})`);
process.exit(aborted ? 1 : 0);
