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
// Usage: node scripts/validate-precision.mjs <folder> [--from N] [--limit N]
// (--from 400 --limit 600 scores replays 401-600 on their own.)

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

const root = process.argv[2];
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg !== -1 ? Number(process.argv[limitArg + 1]) : 60;
const fromArg = process.argv.indexOf("--from");
const FROM = fromArg !== -1 ? Number(process.argv[fromArg + 1]) : 0;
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

const stats = new Map(); // method -> {correct, wrong}
const errorSamples = [];
let labelled = 0;
// Hits answered with "nobody", by the mechanic named. Not scored: the game's
// own record still names somebody on these, from earlier.
const noAttacker = new Map();
let unresolved = 0;
const realWorld = { total: 0, unresolved: 0, byMethod: new Map(), samples: [] };

for (const file of walk(root).slice(FROM, LIMIT)) {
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
        const kept = frameCache.extract(game);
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
fs.writeFileSync("precision-errors.json", JSON.stringify(errorSamples, null, 2), "utf8");
fs.writeFileSync("realworld-unresolved.json", JSON.stringify(realWorld.samples, null, 2), "utf8");
console.log(`${"ALL".padEnd(16)} ${String(totC).padStart(7)} ${String(totW).padStart(7)}   ${((totC / (totC + totW)) * 100).toFixed(1)}%`);
