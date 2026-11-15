// The parsed replay, kept, so a measurement does not pay for it again.
//
// Profiled over 60 games: parsing them takes 96.3 seconds and walking every
// frame of the result takes 0.4. So 99.6% of the cost of an accuracy run is
// slippi-js decoding files that have not changed since the last run, and the
// rules under test are free. Parallelism does not fix that -- the work is disk
// rather than CPU, and six workers and ten workers finish within 4 seconds of
// each other -- so the only way to go faster is to stop re-parsing.
//
// This keeps exactly the fields src/ reads, nothing else, serialised with
// v8.serialize. Measured: 13x faster to read than to parse, at 9.6 MB a game.
// It is a measurement accelerator only. The production path (cli.mjs,
// computeDoublesStats) reads inputs, pre-frames and much else this does not
// keep, and never touches any of this.
//
// The cache is keyed by the replay's path, size and mtime, so editing or
// replacing a file invalidates its entry. What it cannot notice is this file's
// own field list going stale: add a field to src/ that is not kept here and a
// cached run will quietly answer differently from a parsed one. Hence
// --no-cache on scripts/measure.mjs, and the check that the two agree.
import fs from "node:fs";
import path from "node:path";
import v8 from "node:v8";
import { readStateFlags, attachStateFlags, readCharacterBytes, attachCharacters, readStageId, readPreFrames, packPreFrames, readItemMisc, packItemMisc, attachItemMisc, finalItemsOn, readItemCopies, attachFinalItems } from "../../src/replayFlags.mjs";
import { attachCrouchAtHit } from "../../src/knockback.mjs";
import { attachGlassCharges, attachSelfDamage, attachCargoBreakouts } from "../../src/magnifyingGlass.mjs";
import { attachScriptClock } from "../../src/scriptClock.mjs";

// Every field src/*.mjs reads off a post-frame, an item or a player.
const POST_FIELDS = ["actionStateCounter", "actionStateId", "currentComboCount", "frame", "hitlagRemaining", "instanceHitBy", "instanceId", "lastAttackLanded", "lastHitBy", "percent", "positionX", "positionY", "stocksRemaining", "facingDirection", "selfInducedSpeeds"];
const ITEM_FIELDS = ["damage", "expirationTimer", "instanceId", "owner", "playerIndex", "positionX", "positionY", "spawnId", "state", "typeId", "velocityX", "velocityY", "victimIndex"];
const PLAYER_FIELDS = ["playerIndex", "characterId", "teamId", "type"];
const VERSION = 1;

const pick = (from, fields) => {
  const out = {};
  for (const field of fields) if (from?.[field] !== undefined) out[field] = from[field];
  return out;
};

export function cacheDir(root) {
  return process.env.SDS_FRAME_CACHE || path.join(root, ".cache", "frames");
}

function entryPath(dir, file) {
  const stat = fs.statSync(file);
  const key = `${path.basename(file)}-${stat.size}-${Math.round(stat.mtimeMs)}`;
  return path.join(dir, `${key}.v8`);
}

// The post-frame's flag bytes (src/replayFlags.mjs) are kept beside an entry, not in it.
// slippi-js does not parse them, so adding them to the entries would have meant rewriting
// every entry; instead the first read of a replay scans its file for them -- a lean pass,
// about 50 ms a game, against 1.6 s for slippi-js to decode one -- and keeps them in a
// small file next to the entry. Both paths put them on the posts as post.stateFlags, so a
// cached run and a parsed one still answer alike.
function flagsPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".flags.v8");
}

function loadFlags(dir, file) {
  return loadBeside(flagsPath(dir, file), () => readStateFlags(file));
}

// The post-frame's character byte (src/replayFlags.mjs) the same way, in a file of its own
// so the flags files kept before it was read stay valid: Zelda and Sheik change character
// mid-game, and the entries keep only the settings' (OUTSTANDING.md 8h).
function charactersPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".chars.v8");
}

function loadCharacters(dir, file) {
  return loadBeside(charactersPath(dir, file), () => readCharacterBytes(file));
}

// The pre-frame's state, stick and buttons (src/replayFlags.mjs, readPreFrames) the same way, for
// the crouch a hit resolves in (src/knockback.mjs, attachCrouchAtHit): only that is put on the
// posts, as post.crouchedAtHit, so the entries never carry the inputs themselves.
function preFramesPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".pre.v8");
}

function loadPreFrames(dir, file) {
  return loadBeside(preFramesPath(dir, file), () => readPreFrames(file));
}

// The Item Update event's misc bytes (src/replayFlags.mjs, readItemMisc) the same way: a turnip's face, a
// Samus missile's type and a charge shot's power, which slippi-js parses and the entries never kept.
function itemMiscPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".items.v8");
}

function loadItemMisc(dir, file) {
  return loadBeside(itemMiscPath(dir, file), () => readItemMisc(file));
}

// Which of a rolled-back frame's items are the final copy's (src/replayFlags.mjs, readItemCopies) the same way:
// the entries keep every copy's, as slippi-js gives them.
function itemCopiesPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".itemcopies.v8");
}

function loadItemCopies(dir, file) {
  return loadBeside(itemCopiesPath(dir, file), () => readItemCopies(file));
}

function loadBeside(target, scan) {
  try {
    return v8.deserialize(fs.readFileSync(target));
  } catch {
    // Not kept yet: read them from the replay, and keep them.
  }
  const read = scan();
  try {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const temp = `${target}.${process.pid}.tmp`;
    fs.writeFileSync(temp, v8.serialize(read));
    fs.renameSync(temp, target);
  } catch {
    // A read-only cache still answers; it just scans again next time.
  }
  return read;
}

/**
 * The subset of a parsed game this project reads, in the shape it reads it. Given the
 * replay's path, the post-frame flags go on the posts too, as they do on a cached read.
 */
export function extract(game, file = null) {
  const settings = game.getSettings();
  const frames = game.getFrames();
  const out = { version: VERSION, settings: { isTeams: settings.isTeams, slpVersion: settings.slpVersion, players: (settings.players ?? []).map((p) => pick(p, PLAYER_FIELDS)) }, frames: {} };
  // Insertion order matters: negative frame numbers are not array indices, so
  // a plain object keeps them where they were put, and the harness walks
  // Object.keys in order. Building in the parsed order preserves it.
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const entry = { frame: frame.frame, players: {}, followers: {}, items: (frame.items ?? []).map((item) => pick(item, ITEM_FIELDS)) };
    for (const i of Object.keys(frame.players ?? {})) if (frame.players[i]?.post) entry.players[i] = { post: pick(frame.players[i].post, POST_FIELDS) };
    for (const i of Object.keys(frame.followers ?? {})) if (frame.followers[i]?.post) entry.followers[i] = { post: pick(frame.followers[i].post, POST_FIELDS) };
    out.frames[key] = entry;
  }
  if (file) {
    attachStateFlags(out.frames, readStateFlags(file));
    attachCharacters(out.frames, readCharacterBytes(file));
  }
  attachCrouchAtHit(out.frames, file ? readPreFrames(file) : packPreFrames(frames));
  attachItemMisc(out.frames, file ? readItemMisc(file) : packItemMisc(frames));
  attachFinalItems(out.frames, file && finalItemsOn() ? readItemCopies(file) : null);
  // The magnifying glass's charges, from the stage, which the entries do not keep: a cached
  // read takes it from the replay's Game Start (src/magnifyingGlass.mjs, attachGlassCharges).
  attachGlassCharges(out.frames, settings.stageId ?? (file ? readStageId(file) : null));
  attachSelfDamage(out.frames, out.settings.players);
  attachCargoBreakouts(out.frames, out.settings.players);
  attachScriptClock(out.frames, out.settings.players);
  return out;
}

export function read(dir, file) {
  let cached;
  try {
    cached = v8.deserialize(fs.readFileSync(entryPath(dir, file)));
  } catch {
    return null;
  }
  if (cached?.version !== VERSION) return null;
  attachStateFlags(cached.frames, loadFlags(dir, file));
  attachCharacters(cached.frames, loadCharacters(dir, file));
  attachCrouchAtHit(cached.frames, loadPreFrames(dir, file));
  attachItemMisc(cached.frames, loadItemMisc(dir, file));
  attachFinalItems(cached.frames, finalItemsOn() ? loadItemCopies(dir, file) : null);
  attachGlassCharges(cached.frames, readStageId(file));
  attachSelfDamage(cached.frames, cached.settings?.players);
  attachCargoBreakouts(cached.frames, cached.settings?.players);
  attachScriptClock(cached.frames, cached.settings?.players);
  return cached;
}

export function write(dir, file, data) {
  fs.mkdirSync(dir, { recursive: true });
  const target = entryPath(dir, file);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, v8.serialize(data));
  fs.renameSync(temp, target);
}
