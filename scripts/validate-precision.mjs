// Held-out accuracy test for the fallback resolution machinery.
//
// The overwhelming majority of real damage frames carry a valid raw
// lastHitBy — the game telling us exactly who landed the hit. Those are
// labelled examples. This masks that field (rewriting it to the same
// invalid sentinel the broken cases carry) and asks the resolver to work
// the attacker out from everything else, then compares its answer to the
// truth it never saw. That gives a real precision figure per method,
// rather than only knowing how often each rule fires.
//
// Usage: node scripts/validate-precision.mjs <folder> [--from N] [--limit N] [--workers N]
// (--from 400 --limit 600 scores replays 401-600 on their own.)
//
// --workers N splits the range into N slices, runs this script on each with --shard-json, and merges them, as
// scripts/measure.mjs does for the other harness: one process walked replays 3000-5356 in about 17 minutes on a
// 12-core machine using one of its cores (22 Oct 2026). Counts add; the answers, the error samples and the unresolved
// samples concatenate in walk order, so the capped lists keep the same first entries and every file and line this
// writes is the one a single process writes. Only the parent writes them: a shard writes its tallies to its
// --shard-json file and nothing else, so no slice's answers file lands beside the whole range's.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SlippiGame, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 60;
const fromArg = process.argv.indexOf("--from");
const FROM = fromArg !== -1 ? Number(process.argv[fromArg + 1]) : 0;
const workersArg = process.argv.indexOf("--workers");
const WORKERS = workersArg !== -1 ? Math.max(1, Number(process.argv[workersArg + 1])) : 1;
const shardArg = process.argv.indexOf("--shard-json");
const SHARD_OUT = shardArg !== -1 ? process.argv[shardArg + 1] : null;
const INVALID_SENTINEL = 6;
// The parsed replays, kept (scripts/lib/frame-cache.mjs). This harness is the
// one that reads replays 1-600, which carry no attack-instance record and so
// lean on the rules for every broken hit they have -- and until the cache was
// built by scripts/build-frame-cache.mjs rather than as a side effect of
// running, those were the replays nothing ever cached, because the other
// harness drops them before it reads their frames. --no-cache parses through
// slippi-js exactly as before, which is how the two are checked against each
// other.
const NO_CACHE = process.argv.includes("--no-cache");
const frameCache = await import("./lib/frame-cache.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");
// Every answer, as scripts/validate-instance-truth.mjs writes them: SDS_ANSWERS=<dir> writes
// <dir>/answers-precision-<from>-<limit>.json, one [replay, frame, victim, kind, truth, answer,
// method] row per hit the rules are asked, truth null on a broken hit (scripts/diff-answers.mjs).
const ANSWERS_DIR = process.env.SDS_ANSWERS || null;
const CACHE_DIR = frameCache.cacheDir(new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

// One range's tallies.
function tally(files) {
  const answers = [];
  const stats = new Map(); // method -> {correct, wrong}
  const errorSamples = [];
  let labelled = 0;
  // Hits answered with "nobody", by the mechanic named. Not scored: the game's
  // own record still names somebody on these, from earlier.
  const noAttacker = new Map();
  let unresolved = 0;
  const realWorld = { total: 0, unresolved: 0, byMethod: new Map(), noAttacker: new Map(), samples: [] };

  for (const file of files) {
    let settings, frames;
    try {
      const cached = NO_CACHE ? null : frameCache.read(CACHE_DIR, file);
      if (cached) {
        ({ settings, frames } = cached);
      } else {
        const game = new SlippiGame(file);
        settings = game.getSettings();
        if (!settings?.players || settings.players.length < 3) continue; // doubles only
        frames = game.getFrames();
        if (!NO_CACHE) {
          const kept = frameCache.extract(game, file);
          frameCache.write(CACHE_DIR, file, kept);
          ({ settings, frames } = kept);
        }
      }
      if (!settings?.players || settings.players.length < 3) continue; // doubles only
    } catch {
      continue;
    }
    const idxs = settings.players.map((p) => p.playerIndex);
    const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
    const keys = Object.keys(frames)
      .map(Number)
      .sort((a, b) => a - b);

    for (const k of keys) {
      const f = frames[k];
      const prev = frames[k - 1];
      if (!f?.players || !prev?.players) continue;
      // No all-ports rule here. Requiring every port on the frame and the one
      // before it is the same mistake the stats computers made: in doubles a
      // port is absent for as long as its player is dead, so it threw away
      // every hit landed while anybody was waiting to respawn — 6.75% of all
      // hits over one slice, 221 of 3,275, every one of which the instance
      // record names an attacker for. Each victim is checked on their own
      // frames instead.

      for (const v of idxs) {
        const post = f.players[v]?.post;
        const prevPost = prev.players[v]?.post;
        if (!post || !prevPost) continue;
        const dmg = calcDamageTaken(post, prevPost);
        if (!dmg) continue;
        const st = post.actionStateId;
        if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
        const truth = post.lastHitBy;
        if (truth === null || truth === undefined || !idxs.includes(truth) || truth === v) {
          // No ground truth here — this is one of the genuinely broken hits
          // the tool exists for. Track whether we can explain it at all.
          realWorld.total++;
          const got = resolveAttacker(f, v, idxs, charByIdx, frames, k);
          if (ANSWERS_DIR) answers.push([replayLabel(file), k, v, "broken", null, got?.index ?? null, got?.method ?? null]);
          // A cause with no player behind it is neither resolved nor unresolved,
          // exactly as the labelled tally below already has it and as
          // scripts/validate-instance-truth.mjs has it. This branch used to count
          // one as resolved, because {index: null, method: "magnifying-glass"} is
          // truthy, which would have inflated the resolution rate by however many
          // of these a range happened to contain.
          //
          // It never fired on replays 1-600, the range this harness is run over:
          // the byMethod rows there sum to exactly 2,597 against a reported total
          // of 2,597, with no magnifying-glass row, so every figure this file has
          // reported is unaffected. It is reachable though -- the gate above wants
          // the victim in a damage state, and a player glassed off camera while
          // still in hitstun passes it (isTickShape returns true for off-camera
          // whatever the state) -- so it is separated rather than left to chance.
          if (got && got.index == null) {
            realWorld.noAttacker.set(got.method, (realWorld.noAttacker.get(got.method) ?? 0) + 1);
            continue;
          }
          if (got) realWorld.byMethod.set(got.method, (realWorld.byMethod.get(got.method) || 0) + 1);
          else {
            realWorld.unresolved++;
            if (realWorld.samples.length < 40) {
              realWorld.samples.push({ file: path.basename(file), frame: k, victimIndex: v, victimStateId: st, damage: Number(dmg.toFixed(2)), rawLastHitBy: truth ?? null });
            }
          }
          continue;
        }

        labelled++;
        // Mask only this victim's own lastHitBy on this one frame, so every
        // other signal the resolver uses stays exactly as it really was.
        const originalRaw = post.lastHitBy;
        post.lastHitBy = INVALID_SENTINEL;
        let guess = null;
        try {
          guess = resolveAttacker(f, v, idxs, charByIdx, frames, k);
        } finally {
          post.lastHitBy = originalRaw;
        }
        if (ANSWERS_DIR) answers.push([replayLabel(file), k, v, "labelled", truth, guess?.index ?? null, guess?.method ?? null]);

        if (!guess) {
          unresolved++;
          continue;
        }
        // A hit with a cause but no player behind it. Scoring it against
        // lastHitBy would be scoring it against a name the game left there from
        // an earlier hit: the magnifying glass sets no attacker, so the slot
        // still holds whoever last really connected, a median 128 frames
        // earlier. Neither right nor wrong, so it is counted apart and named.
        if (guess.index == null) {
          noAttacker.set(guess.method, (noAttacker.get(guess.method) ?? 0) + 1);
          continue;
        }
        const method = guess.method;
        if (!stats.has(method)) stats.set(method, { correct: 0, wrong: 0 });
        const e = stats.get(method);
        if (guess.index === truth) e.correct++;
        else {
          e.wrong++;
          if (errorSamples.length < 400) {
            const gp = f.players[guess.index].post;
            const tp = f.players[truth].post;
            const d = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);
            errorSamples.push({ file: path.basename(file), frame: k, victim: v, truth, guess: guess.index, method, dmg: Number(dmg.toFixed(2)), guessSt: gp.actionStateId, guessDist: Number(d(gp, post).toFixed(1)), truthSt: tp.actionStateId, truthDist: Number(d(tp, post).toFixed(1)), victimSt: st });
          }
        }
      }
    }
  }
  return { answers, stats, errorSamples, labelled, noAttacker, unresolved, realWorld };
}

// A shard's tallies in JSON, its maps as entry lists, and back.
const toShard = (t) => ({ ...t, stats: [...t.stats], noAttacker: [...t.noAttacker], realWorld: { ...t.realWorld, byMethod: [...t.realWorld.byMethod], noAttacker: [...t.realWorld.noAttacker] } });
const fromShard = (s) => ({ ...s, stats: new Map(s.stats), noAttacker: new Map(s.noAttacker), realWorld: { ...s.realWorld, byMethod: new Map(s.realWorld.byMethod), noAttacker: new Map(s.realWorld.noAttacker) } });

// Shards in walk order, merged as one process would have counted them: a map's keys in the order first met, the
// capped lists cut where one process would have stopped adding.
function merge(shards) {
  const add = (into, from) => { for (const [k, n] of from) into.set(k, (into.get(k) ?? 0) + n); };
  const out = { answers: [], stats: new Map(), errorSamples: [], labelled: 0, noAttacker: new Map(), unresolved: 0, realWorld: { total: 0, unresolved: 0, byMethod: new Map(), noAttacker: new Map(), samples: [] } };
  for (const s of shards) {
    out.answers.push(...s.answers);
    for (const [method, e] of s.stats) {
      const row = out.stats.get(method) ?? { correct: 0, wrong: 0 };
      row.correct += e.correct;
      row.wrong += e.wrong;
      out.stats.set(method, row);
    }
    out.errorSamples.push(...s.errorSamples);
    out.labelled += s.labelled;
    add(out.noAttacker, s.noAttacker);
    out.unresolved += s.unresolved;
    out.realWorld.total += s.realWorld.total;
    out.realWorld.unresolved += s.realWorld.unresolved;
    add(out.realWorld.byMethod, s.realWorld.byMethod);
    add(out.realWorld.noAttacker, s.realWorld.noAttacker);
    out.realWorld.samples.push(...s.realWorld.samples);
  }
  out.errorSamples = out.errorSamples.slice(0, 400);
  out.realWorld.samples = out.realWorld.samples.slice(0, 40);
  return out;
}

function report({ answers, stats, errorSamples, labelled, noAttacker, unresolved, realWorld }) {
  const noAttackerTotal = [...noAttacker.values()].reduce((a, b) => a + b, 0);
  console.log(`labelled damage frames: ${labelled}`);
  if (noAttackerTotal) {
    console.log(`damage with a cause but no player (not scored): ${noAttackerTotal} (${[...noAttacker].map(([k, n]) => `${k} ${n}`).join(", ")})`);
  }
  console.log(`left unresolved by fallbacks: ${unresolved} (${((unresolved / labelled) * 100).toFixed(1)}%)\n`);
  console.log("method            correct   wrong   precision");
  let totC = 0;
  let totW = 0;
  for (const [method, e] of [...stats.entries()].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
    const tot = e.correct + e.wrong;
    totC += e.correct;
    totW += e.wrong;
    console.log(`${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((e.correct / tot) * 100).toFixed(1)}%`);
  }
  console.log(`
=== real broken hits (no ground truth available) ===`);
  console.log(`total: ${realWorld.total}, still unresolved: ${realWorld.unresolved} (${realWorld.total ? ((realWorld.unresolved/realWorld.total)*100).toFixed(1) : 0}%)`);
  [...realWorld.byMethod.entries()].sort((a,b)=>b[1]-a[1]).forEach(([m,c])=>console.log(`  resolved ${c} via ${m}`));
  if (realWorld.noAttacker.size) {
    const total = [...realWorld.noAttacker.values()].reduce((a, b) => a + b, 0);
    console.log(`  ${total} with a cause but no player (not counted either way): ${[...realWorld.noAttacker].map(([m, c]) => `${m} ${c}`).join(", ")}`);
  }
  // The rows have to account for the total, or hits are going missing.
  {
    const answered = [...realWorld.byMethod.values()].reduce((a, b) => a + b, 0);
    const noPlayer = [...realWorld.noAttacker.values()].reduce((a, b) => a + b, 0);
    const residual = realWorld.total - answered - noPlayer - realWorld.unresolved;
    console.log(`  accounting: ${answered} answered + ${noPlayer} no-player + ${realWorld.unresolved} open = ${answered + noPlayer + realWorld.unresolved} of ${realWorld.total}${residual === 0 ? " (exact)" : `  <-- ${residual} UNACCOUNTED`}`);
  }
  fs.writeFileSync("precision-errors.json", JSON.stringify(errorSamples, null, 2), "utf8");
  fs.writeFileSync("realworld-unresolved.json", JSON.stringify(realWorld.samples, null, 2), "utf8");
  if (ANSWERS_DIR) {
    fs.mkdirSync(ANSWERS_DIR, { recursive: true });
    fs.writeFileSync(path.join(ANSWERS_DIR, `answers-precision-${FROM}-${LIMIT}.json`), JSON.stringify(answers), "utf8");
  }
  console.log(`${"ALL".padEnd(16)} ${String(totC).padStart(7)} ${String(totW).padStart(7)}   ${((totC / (totC + totW)) * 100).toFixed(1)}%`);
}

if (SHARD_OUT) {
  fs.writeFileSync(SHARD_OUT, JSON.stringify(toShard(tally(walk(root).slice(FROM, LIMIT)))), "utf8");
} else if (WORKERS <= 1) {
  report(tally(walk(root).slice(FROM, LIMIT)));
} else {
  const total = walk(root).length;
  const end = Math.min(LIMIT, total);
  // Four slices a worker, no more than WORKERS running at once: replays differ in length, and with one slice each the
  // slowest set the time -- six slices of replays 0-600 took 139 s against one process's 283 s (22 Oct 2026).
  const span = Math.max(1, Math.ceil((end - FROM) / (WORKERS * 4)));
  const slices = [];
  for (let start = FROM; start < end; start += span) slices.push([start, Math.min(start + span, end)]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sds-precision-"));
  const self = fileURLToPath(import.meta.url);
  const run = ([from, to], i) =>
    new Promise((resolve, reject) => {
      const out = path.join(tmp, `shard-${i}.json`);
      const args = [self, root, "--from", String(from), "--limit", String(to), "--shard-json", out];
      if (NO_CACHE) args.push("--no-cache");
      const child = spawn(process.execPath, args, { stdio: ["ignore", "ignore", "pipe"] });
      let err = "";
      child.stderr.on("data", (d) => (err += d));
      child.on("close", (code) => (code === 0 ? resolve(fromShard(JSON.parse(fs.readFileSync(out, "utf8")))) : reject(new Error(`worker ${i} (${from}-${to}) exited ${code}: ${err.slice(-2000)}`))));
    });
  const shards = new Array(slices.length);
  let next = 0;
  const lane = async () => {
    while (next < slices.length) {
      const i = next++;
      shards[i] = await run(slices[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(WORKERS, slices.length) }, lane));
  fs.rmSync(tmp, { recursive: true, force: true });
  report(merge(shards));
}
