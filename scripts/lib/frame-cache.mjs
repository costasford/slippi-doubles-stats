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
// --no-cache on scripts/measure.mjs, and the check that the two agree. What is put on
// the frames beyond the fields -- the flags, the crouch, the glass's charges and the rest
// -- is put on by one function (src/frameReads.mjs, attachFrameReads), and a cached read
// and a --no-cache parse take the same readings off the file, so the check measures the
// field list alone.
import fs from "node:fs";
import path from "node:path";
import v8 from "node:v8";
import { readStateFlags, readHurtboxStates, readCharacterBytes, readStageId, readPreFrames, readItemMisc, readItemDamage, finalItemsOn, readItemCopies } from "../../src/replayFlags.mjs";
import { attachFrameReads, readFrameReads, parsedFrameReads } from "../../src/frameReads.mjs";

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

// The post-frame's hurtbox collision state (src/replayFlags.mjs, readHurtboxStates) the same way, since 26 Dec 2026,
// for the rebuilt freeze: the entries never kept it.
function hurtboxPath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".hurt.v8");
}

function loadHurtbox(dir, file) {
  return loadBeside(hurtboxPath(dir, file), () => readHurtboxStates(file));
}

// The pre-frame's state, stick and buttons (src/replayFlags.mjs, readPreFrames) the same way, for
// the crouch a hit resolves in (src/knockback.mjs, attachCrouchAtHit): only that is put on the
// posts, as post.crouchedAtHit, so the entries never carry the inputs themselves.
function preFramesPath(dir, file) {
  // ".pre2" since 9 Dec 2026, when the packing took the C-stick (src/replayFlags.mjs), and ".pre3" the same day, when it
  // took the post-frame's Misc AS and ground or air byte, and ".pre4" since 10 Dec 2026, when it took the stick's x, and
  // ".pre5" the same day, when it took the post-frame's last ground id; the ".pre" to ".pre4" files are stale.
  // ".pre6" on 11 Dec 2026, when it took the raw stick bytes (ucfStick); the ".pre" to ".pre5" files are stale.
  return entryPath(dir, file).replace(/\.v8$/, ".pre6.v8");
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

// Each item's damage taken (src/replayFlags.mjs, readItemDamage) the same way, since 28 Dec 2026, for the rebuilt
// freeze: ITEM_FIELDS named it "damage", which no parsed item carries, so the entries never kept it. ".itemdmg2": the
// first files, before a later rollback copy's 0 was kept, are not read.
function itemDamagePath(dir, file) {
  return entryPath(dir, file).replace(/\.v8$/, ".itemdmg2.v8");
}

function loadItemDamage(dir, file) {
  return loadBeside(itemDamagePath(dir, file), () => readItemDamage(file));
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
  // The readings off the file where it is given, else what the parsed game carries. The magnifying glass's stage is the
  // settings', else the Game Start's, which is all a cached read has: the entries do not keep it.
  const reads = file ? readFrameReads(file) : parsedFrameReads(frames, settings);
  attachFrameReads(out.frames, out.settings.players, { ...reads, stageId: settings.stageId ?? reads.stageId });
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
  // readFrameReads' readings, each but the stage kept beside the entry after its first scan (loadBeside); the stage
  // off the Game Start each time.
  attachFrameReads(cached.frames, cached.settings?.players, {
    flags: loadFlags(dir, file),
    hurtbox: loadHurtbox(dir, file),
    characters: loadCharacters(dir, file),
    preFrames: loadPreFrames(dir, file),
    itemMisc: loadItemMisc(dir, file),
    itemDamage: loadItemDamage(dir, file),
    itemCopies: finalItemsOn() ? loadItemCopies(dir, file) : null,
    stageId: readStageId(file),
  });
  return cached;
}

export function write(dir, file, data) {
  fs.mkdirSync(dir, { recursive: true });
  const target = entryPath(dir, file);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, v8.serialize(data));
  fs.renameSync(temp, target);
}
