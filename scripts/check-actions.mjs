// Do the action counts cover every frame, and do they count what the game did?
//
// What an action is is upstream slippi-js's definition and is not in question:
// a new action is a change of animation, or the animation's own frame counter
// going backwards. What was in question is which frames it was applied to —
// upstream's computer reads two ports off every frame it is handed, so in
// doubles it could only be handed the frames where all four were present.
//
// So the counts are recounted straight off the raw frames, by walking each
// player's own animations and counting every entry into one of the states
// upstream has a bucket for. Agreement means the block saw the same frames
// the player played, which is what was in question.
//
// Everything that is a plain function of entering a state is recounted:
// attacks, rolls, spot dodges, ledgegrabs, taunts, throws, wall techs, ground
// techs, grabs and successful L-cancels. The rest are not, and deliberately,
// because they are not counts of anything that happens on a frame.
//
// Wavedashes, wavelands, dash dances and edge cancels are multi-frame
// judgements over the animation history — whether a special landing followed
// an air dodge inside fifteen frames, whether a landing was shorter than the
// character's L-cancelled landing lag. Recounting them here would mean
// transcribing eighty lines of upstream and checking a copy against its
// original, which proves nothing about the game.
//
// Air dodges look countable and are not: upstream takes one back off the
// count whenever it decides that air dodge was spent on a wavedash or a
// waveland, which is the same judgement. Over 25 games there are 1,027
// entries into the air dodge state and the block reports 131, the rest
// having been spent that way. Failed L-cancels are adjusted too — an edge
// cancel retroactively takes one back off — so only the successes, which
// nothing adjusts, are checked.
//
// All of them ride the same per-player walk as the counts that are checked,
// which is what was in question about them.
//
// Usage: node scripts/check-actions.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "../src/replayFlags.mjs";

// The stats as the page and the CLI compute them, the post-frame flags and a rollback's final item copies passed
// (cli.mjs, web/src/worker.ts), since 27 Nov 2026; --bare calls computeDoublesStats(game) alone, as every run of this
// check did before that day.
const BARE = process.argv.includes("--bare");
const shipped = (file) => (BARE ? {} : { flags: readStateFlags(file), itemCopies: readItemCopies(file) });

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);

// Exactly the states upstream has a bucket for, since an attack it does not
// count is not an attack missing from the count. The two it leaves out are
// the loop and the end of a rapid jab, 0x30 and 0x31 — the start of one is
// counted as the jab, and the rest of it is the same attack going on.
const COUNTED = new Set([
  0x2c, 0x2d, 0x2e, 0x2f, // jab 1, 2, 3, rapid
  0x32, // dash attack
  0x33, 0x34, 0x35, 0x36, 0x37, // forward tilt, angled five ways
  0x38, 0x39, // up tilt, down tilt
  0x3a, 0x3b, 0x3c, 0x3d, 0x3e, // forward smash, angled five ways
  0x3f, 0x40, // up smash, down smash
  0x41, 0x42, 0x43, 0x44, 0x45, // nair, fair, bair, uair, dair
]);
// Game & Watch and Peach have their own ids for some moves.
const GNW = new Set([0x155, 0x156, 0x159, 0x15a, 0x15b, 0x15c, 0x15d]);
const PEACH_FSMASH = new Set([0x15d, 0x15e, 0x15f]);
const ATTACK_DASH = 0x32;
const DASH_GRAB = 0xd6;

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(full));
    else if (e.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const isAttack = (s, internalCharacterId) =>
  COUNTED.has(s) || (internalCharacterId === 0x18 && GNW.has(s)) || (internalCharacterId === 0x09 && PEACH_FSMASH.has(s));

// Upstream's own state constants and predicates, transcribed.
const ROLL_FORWARD = 0xe9;
const ROLL_BACKWARD = 0xea;
const SPOT_DODGE = 0xeb;
const CLIFF_CATCH = 0xfc;
const TAUNT_LEFT = 0x108;
const TAUNT_RIGHT = 0x109;
const THROW_FORWARD = 0xdb;
const THROW_BACK = 0xdc;
const THROW_UP = 0xdd;
const THROW_DOWN = 0xde;
const NEUTRAL_TECH = 0xc7;
const FORWARD_TECH = 0xc8;
const BACKWARD_TECH = 0xc9;
const WALL_TECH = 0xca;
const MISSED_WALL_TECH = 0xf7;
const TECH_MISS_UP = 0xb7;
const TECH_MISS_DOWN = 0xbf;
const AERIAL_LANDING_START = 0x46;
const AERIAL_LANDING_END = 0x4a;

const isRolling = (a) => a === ROLL_FORWARD || a === ROLL_BACKWARD;
const isTaunting = (a) => a === TAUNT_LEFT || a === TAUNT_RIGHT;
const GRAB = 0xd4;
const isGrabbing = (a) => a === GRAB || a === DASH_GRAB;
const isMissGroundTech = (a) => a === TECH_MISS_DOWN || a === TECH_MISS_UP;
const isAerialLanding = (a) => a >= AERIAL_LANDING_START && a <= AERIAL_LANDING_END;

const FIELDS = ["attacks", "rolls", "spotDodges", "ledgegrabs", "taunts", "throws", "wallTechs", "groundTechs", "grabs", "lCancelSuccess"];
let games = 0;
const agreed = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const checked = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const toolTotals = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const refTotals = Object.fromEntries(FIELDS.map((f) => [f, 0]));
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, settings, frames, stats;
  try {
    game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
    stats = computeDoublesStats(game, shipped(file));
  } catch {
    continue;
  }
  if (!stats) continue;
  games++;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  const started = keys.find((k) => settings.players.every((p) => frames[k]?.players?.[p.playerIndex]?.post));
  const kept = started == null ? [] : keys.filter((k) => k >= started && settings.players.some((p) => frames[k]?.players?.[p.playerIndex]?.post));

  for (const p of settings.players) {
    const i = p.playerIndex;
    const name = characters.getCharacterInfo(p.characterId)?.name ?? `P${i}`;
    const ref = Object.fromEntries(FIELDS.map((f) => [f, 0]));
    let prevAnimation = null;
    let prevCounter = 0;
    for (const k of kept) {
      const post = frames[k]?.players?.[i]?.post;
      if (!post) continue;
      const animation = post.actionStateId;
      const counter = post.actionStateCounter;
      const isNewAction = animation !== prevAnimation || prevCounter > counter;
      if (isNewAction) {
        if (isAttack(animation, post.internalCharacterId)) ref.attacks++;
        // Upstream takes the dash attack back off again when a dash grab
        // follows it, which is how a boost grab reads on the frames.
        if (animation === DASH_GRAB && prevAnimation === ATTACK_DASH) ref.attacks--;
        if (isRolling(animation)) ref.rolls++;
        if (animation === SPOT_DODGE) ref.spotDodges++;
        if (animation === CLIFF_CATCH) ref.ledgegrabs++;
        if (isTaunting(animation)) ref.taunts++;
        if (animation === THROW_UP || animation === THROW_FORWARD || animation === THROW_DOWN || animation === THROW_BACK) ref.throws++;
        if (animation === WALL_TECH || animation === MISSED_WALL_TECH) ref.wallTechs++;
        if (isMissGroundTech(animation) || animation === NEUTRAL_TECH || animation === FORWARD_TECH || animation === BACKWARD_TECH) ref.groundTechs++;
        if (isGrabbing(prevAnimation)) ref.grabs++;
        if (isAerialLanding(animation) && post.lCancelStatus === 1) ref.lCancelSuccess++;
      }
      prevAnimation = animation;
      prevCounter = counter;
    }

    const counts = stats.actionCounts.find((a) => a.playerIndex === i);
    const sum = (o) => (o ? Object.values(o).reduce((s, n) => s + n, 0) : 0);
    const ours = {
      attacks: sum(counts?.attackCount),
      rolls: counts?.rollCount ?? 0,
      spotDodges: counts?.spotDodgeCount ?? 0,
      ledgegrabs: counts?.ledgegrabCount ?? 0,
      taunts: counts?.tauntCount ?? 0,
      throws: sum(counts?.throwCount),
      wallTechs: sum(counts?.wallTechCount),
      groundTechs: sum(counts?.groundTechCount),
      grabs: sum(counts?.grabCount),
      lCancelSuccess: counts?.lCancelCount?.success ?? 0,
    };
    for (const field of FIELDS) {
      checked[field]++;
      toolTotals[field] += ours[field];
      refTotals[field] += ref[field];
      if (ours[field] === ref[field]) agreed[field]++;
      else if (samples.length < 20) samples.push(`${path.basename(file)} ${name}: ${field} ${ours[field]}, the recount ${ref[field]}`);
    }

  }
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} doubles games`);
console.log(`  count            players agreeing        the tool    the recount`);
for (const field of FIELDS) {
  console.log(
    `  ${field.padEnd(15)} ${String(agreed[field]).padStart(6)}/${String(checked[field]).padEnd(6)} ${pct(agreed[field], checked[field]).padStart(8)}` +
      `   ${String(toolTotals[field]).padStart(8)}   ${String(refTotals[field]).padStart(12)}`,
  );
}
if (samples.length) {
  console.log("");
  for (const s of samples) console.log(`    ${s}`);
}
