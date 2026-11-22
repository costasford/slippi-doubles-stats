// Which labelled hits does a change actually flip?
//
// The accuracy harness reports totals per variant, which hides what a
// decision turns on: a change that fixes 116 errors and breaks 35 correct
// attributions nets the same headline as one that fixes 81 and breaks
// nothing. This resolves every labelled hit under two configurations in the
// same process and lists the transitions — right to wrong, right to
// unresolved, wrong to right — with enough context to go and look.
//
// Each configuration gets its own instance of the resolver: ES modules are
// cached per URL, so importing with a distinct query string evaluates the
// module afresh, and it reads SDS_EXPERIMENTS at evaluation time.
//
// The experiment flags only reach resolveAttacker.mjs itself; both instances
// share one framedata.mjs. (Correction, 31 Oct 2026: src/staleMoves.mjs reads
// SDS_EXPERIMENTS as well, at each call, and both instances share that copy
// too, so a switch of its own -- stale-records-by-frame, two-shots-push,
// cargo-breakout-push, the stale table's side of hookshot-prop and of
// blaster-loop-frames -- takes --b's value in both arms, which is set before
// either runs, and the two report no transition; a --a-src/--b-src copy reads
// the same environment, so this cannot set those switches apart at all. Diff
// one with two runs of the harness, each its own process.) [Superseded in part,
// 1 Nov 2026: build 4's sixteen readings, those five among them, are defaults
// read at each call as process.env.SDS_NO_* (src/resolveAttacker.mjs, the note
// above EXPERIMENTS), and experiment() is read by nothing in either file; an
// SDS_NO_* switch takes the one process's environment in both arms, so --a/--b
// set none of them apart, and only an SDS_EXPERIMENTS experiment read by
// resolveAttacker's experiment() can be diffed this way.] To diff a change to
// the frame data, load one side
// from another copy of src/ with --a-src / --b-src: every module in a copy,
// framedata.mjs and its JSON included, is a separate instance. To compare the
// working tree against the last commit:
//   mkdir -p .cache/head && git archive HEAD src | tar -x -C .cache/head
//   node scripts/diff-variants.mjs <folder> --a-src .cache/head/src
// Keep the copy inside the project, so its import of @slippi/slippi-js still
// finds node_modules.
//
// The replays no change was developed against, 401-600, run on their own with
// --from 400 --limit 600.
//
// Usage: node scripts/diff-variants.mjs <folder> --a "" --b "spent-exclusion" [--a-src dir] [--b-src dir] [--from N] [--limit N] [--show N]

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";
import { attachFrameReads, readFrameReads } from "../src/frameReads.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (flag, dflt) => {
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : dflt;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", 400));
const SHOW = Number(opt("--show", 20));
const A_EXPERIMENTS = opt("--a", "");
const B_EXPERIMENTS = opt("--b", "");
const A_SRC = opt("--a-src", "");
const B_SRC = opt("--b-src", "");
const INVALID_SENTINEL = 6;

async function resolverWith(tag, experiments, srcDir) {
  process.env.SDS_EXPERIMENTS = experiments;
  const base = srcDir ? pathToFileURL(path.resolve(srcDir) + path.sep) : new URL("../src/", import.meta.url);
  const url = new URL(`resolveAttacker.mjs?variant=${tag}`, base);
  return (await import(url.href)).resolveAttacker;
}
const resolveA = await resolverWith("a", A_EXPERIMENTS, A_SRC);
const resolveB = await resolverWith("b", B_EXPERIMENTS, B_SRC);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const outcome = (got, truth) => (got == null ? "unresolved" : got.index === truth ? "right" : "wrong");

const summary = { fixed: 0, broke: 0, rightToUnresolved: 0, wrongToUnresolved: 0, unresolvedToWrong: 0, wrongToOtherWrong: 0 };
const transitions = new Map();
const samples = new Map();
const lostByTrueMove = new Map();

for (const file of walk(root).slice(FROM, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    // What a cached read puts on the frames (src/frameReads.mjs), once, for both variants: the attachments read only
    // SDS_NO_* switches, not the SDS_EXPERIMENTS each variant sets. They are this tree's, not an --a-src or --b-src
    // copy's, so a change to an attachment itself (the crouch, the glass, the script clock) is not diffed here.
    attachFrameReads(frames, settings.players, readFrameReads(file));
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const charName = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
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
      const po = f.players[v]?.post;
      const prevPo = prev.players[v]?.post;
      if (!po || !prevPo) continue;
      const dmg = calcDamageTaken(po, prevPo);
      if (!dmg) continue;
      const st = po.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;

      po.lastHitBy = INVALID_SENTINEL;
      let a;
      let b;
      try {
        a = resolveA(f, v, idxs, cbi, frames, k);
        b = resolveB(f, v, idxs, cbi, frames, k);
      } finally {
        po.lastHitBy = truth;
      }
      const oa = outcome(a, truth);
      const ob = outcome(b, truth);
      if (oa === ob && a?.index === b?.index) continue;

      if (oa !== "right" && ob === "right") summary.fixed++;
      else if (oa === "right" && ob === "wrong") summary.broke++;
      else if (oa === "right" && ob === "unresolved") summary.rightToUnresolved++;
      else if (oa === "wrong" && ob === "unresolved") summary.wrongToUnresolved++;
      else if (oa === "unresolved" && ob === "wrong") summary.unresolvedToWrong++;
      else if (oa === "wrong" && ob === "wrong") summary.wrongToOtherWrong++;

      const key = `${oa} (${a?.method ?? "none"})  ->  ${ob} (${b?.method ?? "none"})`;
      transitions.set(key, (transitions.get(key) || 0) + 1);
      const tp = f.players[truth].post;
      const row =
        `${path.basename(file)} f${k}  victim P${v} ${charName(v)} st=${st} dmg=${dmg.toFixed(2)}  ` +
        `truth P${truth} ${charName(truth)} st=${tp.actionStateId}  ` +
        `A:${a ? `P${a.index} ${charName(a.index)}` : "-"}  B:${b ? `P${b.index} ${charName(b.index)}` : "-"}`;
      if (!samples.has(key)) samples.set(key, []);
      if (samples.get(key).length < SHOW) samples.get(key).push(row);
      if (oa === "right" && ob !== "right") {
        const move = `${charName(truth)} st=${tp.actionStateId}`;
        lostByTrueMove.set(move, (lostByTrueMove.get(move) || 0) + 1);
      }
    }
  }
}

const describe = (experiments, src) => `[${experiments || "default"}]${src ? ` from ${src}` : ""}`;
console.log(`A = ${describe(A_EXPERIMENTS, A_SRC)}   B = ${describe(B_EXPERIMENTS, B_SRC)}   ${FROM ? `files ${FROM + 1}-${LIMIT}` : `${LIMIT} files`}\n`);
console.log(`fixed (A wrong or unresolved -> B right):  ${summary.fixed}`);
console.log(`broke (A right -> B wrong):                 ${summary.broke}`);
console.log(`lost  (A right -> B unresolved):            ${summary.rightToUnresolved}`);
console.log(`wrong -> unresolved:                        ${summary.wrongToUnresolved}`);
console.log(`unresolved -> wrong:                        ${summary.unresolvedToWrong}`);
console.log(`wrong -> a different wrong answer:          ${summary.wrongToOtherWrong}`);

console.log("\ntransitions:");
for (const [key, n] of [...transitions.entries()].sort((x, y) => y[1] - x[1])) console.log(`  ${String(n).padStart(5)}  ${key}`);

console.log("\ntrue attacker's move, where A was right and B is not:");
for (const [move, n] of [...lostByTrueMove.entries()].sort((x, y) => y[1] - x[1])) console.log(`  ${String(n).padStart(4)}  ${move}`);

// Samples for everything that got worse: a right answer lost, or a wrong
// answer the change now gives — including one wrong answer swapped for
// another, which is still a wrong answer the change chose.
for (const [key, rows] of samples) {
  if (!key.startsWith("right") && !key.includes("->  wrong")) continue;
  console.log(`\n--- ${key} ---`);
  for (const r of rows) console.log(`  ${r}`);
}
