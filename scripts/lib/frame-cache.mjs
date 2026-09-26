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

/** The subset of a parsed game this project reads, in the shape it reads it. */
export function extract(game) {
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
  return out;
}

export function read(dir, file) {
  try {
    const cached = v8.deserialize(fs.readFileSync(entryPath(dir, file)));
    return cached?.version === VERSION ? cached : null;
  } catch {
    return null;
  }
}

export function write(dir, file, data) {
  fs.mkdirSync(dir, { recursive: true });
  const target = entryPath(dir, file);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, v8.serialize(data));
  fs.renameSync(temp, target);
}
