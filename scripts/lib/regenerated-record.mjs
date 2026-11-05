// The Dolphin oracle's record (OUTSTANDING.md section 3, "A truth for the older replays: Slippi's playback build
// regenerates them with the record — measured, not run"). Slippi's playback build, with SlippiRegenerateReplays on,
// writes a replay it plays back out again through its bundled recorder, so a replay recorded before Slippi 3.16 comes
// out carrying the attack-instance record — every post's instanceHitBy and instanceId, every item's instanceId — that
// its original never had. scripts/regenerate-replays.mjs makes those files; this compares one with its original, keeps
// the record off it as a sidecar under .cache/oracle-records, and grafts that record back onto the original's frames,
// so the instance harness (scripts/validate-instance-truth.mjs --records) scores the rules on the original's own data
// against the regenerated game's record. A regenerated file differs from its original in fields the rules read — the
// offscreen state bit on many recorded games, the physical inputs on all — which is why the record is grafted rather
// than the regenerated file scored.
//
// The comparison judges a difference benign only where it is understood (OUTSTANDING.md, that section): the physical
// buttons and triggers, which playback does not hand the game; a position before frame 0, the countdown, where no hit
// can land; and a miscActionState whose two values are both game-memory addresses, a pointer, so heap layout. Items are
// compared after the original's rolled-back frames are cut to their final copy, as src/replayFlags.mjs cuts them,
// whatever the rules' own SDS_NO_ITEM_FINAL says. Anything else is the game's first difference, and the record is
// trusted only on the frames before it. The first frame every field differs on is kept in the sidecar, benign or not,
// and the state-bit flags' first frame by bit, so a later change to what counts as benign re-judges a game from its
// sidecar alone (trustBoundary), without emulating it again -- a version-2 sidecar. The 418 of 5 Nov 2026, the 10% sample's
// 414 and the four of the graft check before it, are version 1, made before this was added, and keep only the first
// difference as it was judged then; re-judging one means regenerating it.
import fs from "node:fs";
import path from "node:path";
import v8 from "node:v8";
import { SlippiGame } from "@slippi/slippi-js/node";
import { readItemCopies, readStateFlags } from "../../src/replayFlags.mjs";

// 2 (5 Nov 2026): the verdict carries firstByField and flagsFirstByBit; 1, the 418 sidecars made before it that day (the
// 414 games of the 10% sample and the four of the graft check), only firstDifference.
export const RECORD_VERSION = 2;
const READABLE = new Set([1, 2]);

/** Where the sidecars live: apart from the frame cache, which can be rebuilt, where a record costs emulation. */
export function recordDir(root) {
  return path.join(root, ".cache", "oracle-records");
}

/** A replay's sidecar, keyed by its name and size. */
export function recordPath(dir, file) {
  return path.join(dir, `${path.basename(file)}-${fs.statSync(file).size}.record.v8`);
}

/** A replay's sidecar and, where there is none to use, why: { rec } or { reason: "missing" | "unreadable" | "version" }. */
export function loadRecord(dir, file) {
  let rec;
  try {
    rec = v8.deserialize(fs.readFileSync(recordPath(dir, file)));
  } catch (e) {
    return { reason: e?.code === "ENOENT" ? "missing" : "unreadable" };
  }
  if (!READABLE.has(rec?.version)) return { reason: "version" };
  return { rec };
}

export function readRecord(dir, file) {
  return loadRecord(dir, file).rec ?? null;
}

export function writeRecord(dir, file, rec) {
  fs.mkdirSync(dir, { recursive: true });
  const target = recordPath(dir, file);
  const temp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temp, v8.serialize(rec));
  fs.renameSync(temp, target);
}

const pointerBits = (v) => {
  const b = Buffer.alloc(4);
  b.writeFloatBE(v);
  const u = b.readUInt32BE(0);
  return u >= 0x80000000 && u < 0x81800000;
};
const same = (a, b) => (typeof a === "number" && typeof b === "number" ? Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b)) : JSON.stringify(a) === JSON.stringify(b));
/** Whether a difference in this field, first seen on this frame, is understood and harmless (see the header). */
export function benign(field, frame) {
  return /^(nana\.)?pre\.physical/.test(field) || / \(pointer\)$/.test(field) || (/^(nana\.)?post\.position[XY]$/.test(field) && frame < 0);
}
const keysOf = (frames) => Object.keys(frames).map(Number).sort((a, b) => a - b);

/** Each rolled-back frame's items cut to its final copy's, as attachFinalItems cuts them, whatever SDS_NO_ITEM_FINAL says. */
function cutToFinalCopy(frames, copies) {
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const row = copies?.[frame?.frame ?? Number(key)];
    if (!row || frame.items?.length !== row[0]) continue;
    frame.items = frame.items.slice(row[0] - row[1]);
  }
  return frames;
}

/** The first frame each state-bit flag bit differs on between two files, frame 0 on (byte n, bit as 0xNN). */
function flagsFirstByBit(origPath, regenPath) {
  const a = readStateFlags(origPath), b = readStateFlags(regenPath), out = {};
  if (!a || !b) return null;
  for (const g of ["players", "followers"]) {
    for (const [f, ports] of Object.entries(a[g])) {
      const frame = Number(f);
      if (frame < 0) continue;
      for (let p = 0; p < 4; p++) {
        const x = ports[p], y = b[g][f]?.[p];
        if (x == null || y == null || x === y) continue;
        for (let byte = 1; byte <= 5; byte++) {
          const d = (Math.floor(x / 2 ** (8 * (5 - byte))) ^ Math.floor(y / 2 ** (8 * (5 - byte)))) % 256;
          for (let bit = 0; bit < 8; bit++) {
            if (!(d & (1 << bit))) continue;
            const k = `byte ${byte} 0x${(1 << bit).toString(16).padStart(2, "0")}`;
            out[k] = Math.min(out[k] ?? Infinity, frame);
          }
        }
      }
    }
  }
  return out;
}

/**
 * A regenerated replay against its original, frame by frame: every pre- and post-frame field slippi-js parses, for
 * every fighter and every Nana, and eight fields of every frame's items. Returns each differing field's count and
 * first frame, the first difference that is not benign ({ field, frame }, or null), the state-bit flags' first frame
 * by bit, and whether the two are the same game. The games passed in have their frames' items cut in place.
 */
export function compareReplays(origPath, regenPath, { orig = new SlippiGame(origPath), regen = new SlippiGame(regenPath) } = {}) {
  const so = orig.getSettings(), sr = regen.getSettings();
  const origCopies = readItemCopies(origPath) ?? {};
  const fo = cutToFinalCopy(orig.getFrames(), origCopies);
  const fr = cutToFinalCopy(regen.getFrames(), readItemCopies(regenPath));
  const diffs = {}, firstByField = {};
  let compared = 0, onlyOne = 0;
  const regenOnly = new Set();
  const note = (field, frame) => {
    diffs[field] = (diffs[field] ?? 0) + 1;
    firstByField[field] = Math.min(firstByField[field] ?? Infinity, frame);
  };
  for (const f of keysOf(fo)) {
    const a = fo[f], b = fr[f];
    if (!b) { onlyOne++; note("frame on one side only", f); continue; }
    compared++;
    for (const [kind, sub] of [["players", "post"], ["followers", "post"], ["players", "pre"], ["followers", "pre"]]) {
      for (let p = 0; p < 4; p++) {
        const x = a[kind]?.[p]?.[sub], y = b[kind]?.[p]?.[sub];
        if (!x && !y) continue;
        if (!x || !y) { note(`${kind}.${sub} present`, f); continue; }
        for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
          if (k === "frame") continue;
          if (x[k] == null && y[k] != null) { regenOnly.add(`${sub}.${k}`); continue; }
          if (same(x[k], y[k])) continue;
          const pointer = k === "miscActionState" && typeof x[k] === "number" && typeof y[k] === "number" && pointerBits(x[k]) && pointerBits(y[k]);
          note(`${kind === "followers" ? "nana." : ""}${sub}.${k}${pointer ? " (pointer)" : ""}`, f);
        }
      }
    }
    const sig = (i) => `${i.spawnId}:${i.typeId}:${i.state}:${i.positionX}:${i.positionY}:${i.damageTaken}:${i.owner}:${i.expirationTimer}`;
    const sa = (a.items ?? []).map(sig).sort().join("|"), sb = (b.items ?? []).map(sig).sort().join("|");
    if (sa !== sb) note("items", f);
  }
  for (const f of keysOf(fr)) if (!fo[f]) { onlyOne++; note("frame on one side only", f); }
  const verdict = { origVersion: so.slpVersion, regenVersion: sr.slpVersion, compared, onlyOne, regenOnly: [...regenOnly].sort(), diffs,
    firstByField, flagsFirstByBit: flagsFirstByBit(origPath, regenPath), rollbackItemFramesCut: Object.keys(origCopies).length };
  verdict.firstDifference = firstDifferenceOf(verdict);
  verdict.faithful = compared > 0 && !verdict.firstDifference;
  return verdict;
}

/** The first difference that is not benign under the rules as they stand, from a verdict's first frames by field. */
function firstDifferenceOf(verdict) {
  let first = null;
  for (const [field, frame] of Object.entries(verdict.firstByField ?? {})) {
    if (benign(field, frame)) continue;
    if (first == null || frame < first.frame) first = { field, frame };
  }
  return first;
}

/**
 * The frame a record stops being trusted at. A version-2 verdict is re-judged from its first frames by field under the
 * benign rules as they stand; a version-1 verdict (the 418 sidecars made before version 2, 5 Nov 2026) carries only its first difference. A
 * comparison that compared nothing trusts nothing.
 */
export function trustBoundary(rec) {
  const v = rec.verdict;
  if (!(v?.compared > 0)) return rec.firstFrame;
  const first = v.firstByField ? firstDifferenceOf(v) : v.firstDifference;
  return first?.frame ?? Infinity;
}

/**
 * The record off a regenerated replay whose items compareReplays has cut (or regenPath's copies, given): each port's
 * instanceHitBy and instanceId by frame, a Nana's apart, and every item's nonzero instanceId by frame and spawn id; with
 * the original's identity and the comparison's verdict.
 */
export function extractRecord(regen, original, verdict, provenance, regenPath = null) {
  const frames = regenPath ? cutToFinalCopy(regen.getFrames(), readItemCopies(regenPath)) : regen.getFrames();
  const keys = keysOf(frames);
  const first = keys[0], length = keys.at(-1) - first + 1;
  const ports = (kind) => {
    const out = {};
    for (let p = 0; p < 4; p++) {
      if (!keys.some((k) => frames[k]?.[kind]?.[p]?.post)) continue;
      const hitBy = new Uint16Array(length), id = new Uint16Array(length);
      for (const k of keys) {
        const post = frames[k]?.[kind]?.[p]?.post;
        if (!post) continue;
        hitBy[k - first] = post.instanceHitBy ?? 0;
        id[k - first] = post.instanceId ?? 0;
      }
      out[p] = { hitBy, id };
    }
    return out;
  };
  const items = [];
  for (const k of keys) for (const item of frames[k]?.items ?? []) if (item.instanceId) items.push(k, item.spawnId, item.instanceId);
  return { version: RECORD_VERSION, ...provenance, original, verdict, firstFrame: first, players: ports("players"), followers: ports("followers"), items: Int32Array.from(items) };
}

/**
 * Puts a record on an original's frames: every post's instanceHitBy and instanceId, and every item's instanceId by its
 * spawn id, on the frames before the record's trust boundary; from it on, 0, so nothing past a game's first difference
 * feeds the record lookup (src/resolveAttacker.mjs's instanceIndex reads every frame of a game, and caches what it reads
 * per frames object, so the graft has to come before any resolution on these frames). Refuses (returns null) where the
 * record is not this game's — the file's name or size, its last frame or its characters differ — and otherwise returns
 * the trust boundary.
 */
export function graftRecord(frames, rec, players, file = null) {
  const keys = keysOf(frames);
  if (keys.at(-1) !== rec.original.lastFrame) return null;
  const chars = (players ?? []).map((p) => `${p.playerIndex}:${p.characterId}`).sort().join(",");
  if (chars !== rec.original.characters) return null;
  if (file && (path.basename(file) !== rec.original.file || fs.statSync(file).size !== rec.original.size)) return null;
  const boundary = trustBoundary(rec);
  const byFrame = new Map();
  for (let i = 0; i < rec.items.length; i += 3) {
    let m = byFrame.get(rec.items[i]);
    if (!m) byFrame.set(rec.items[i], (m = new Map()));
    m.set(rec.items[i + 1], rec.items[i + 2]);
  }
  for (const k of keys) {
    const f = frames[k], at = k - rec.firstFrame, trusted = k < boundary;
    for (const [kind, from] of [["players", rec.players ?? {}], ["followers", rec.followers ?? {}]]) {
      for (const p of Object.keys(f?.[kind] ?? {})) {
        const post = f[kind][p]?.post, arrays = from[p];
        if (!post) continue;
        const inside = trusted && arrays && at >= 0 && at < arrays.hitBy.length;
        post.instanceHitBy = inside ? arrays.hitBy[at] : 0;
        post.instanceId = inside ? arrays.id[at] : 0;
      }
    }
    const m = trusted ? byFrame.get(k) : null;
    for (const item of f?.items ?? []) item.instanceId = m?.get(item.spawnId) ?? 0;
  }
  return boundary;
}

/** A replay's identity as the graft checks it. */
export function identityOf(file, frames, players) {
  const keys = keysOf(frames);
  return { file: path.basename(file), size: fs.statSync(file).size, lastFrame: keys.at(-1),
    characters: (players ?? []).map((p) => `${p.playerIndex}:${p.characterId}`).sort().join(",") };
}
