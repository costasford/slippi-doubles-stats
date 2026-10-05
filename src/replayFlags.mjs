// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
// The post-frame's five state-bit-flag bytes, which slippi-js does not read, and its
// character byte, which slippi-js reads and the frame cache did not keep.
//
// Every post-frame update in a replay carries five bytes of the fighter's own flags at
// offsets 0x26-0x2A (slippi-wiki SPEC.md at 71c6a39, "State Bit Flags 1-5"), and they are
// bytes 0x2218, 0x221A, 0x221B, 0x221C and 0x221F of the fighter's data -- the bytes
// Slippi's recording code copies (project-slippi/slippi-ssbm-asm at fcf47f1,
// Recording/SendGamePostFrame.asm). The decomp names the bits: the fifth byte holds
// x221F_b0 (ftLib_IsOffscreen), is_sleeping and is_sub_fighter, at the positions the wiki
// gives "is offscreen", "is inactive" and "is follower"; the third byte's 0x04, "is holding
// another character", is x221B_b5, the holder flag a catch sets (ftcoll.c) and a release
// clears (OUTSTANDING.md 8h).
// slippi-js 9.1.3 parses every other field of the event and skips these, so this reads
// them straight out of the file.
//
// Byte 0x07 is the fighter's own character, its `kind` at offset 0x04 (the same
// SendGamePostFrame.asm, line 57) -- Melee's FighterKind, not the character-select id the
// game's settings carry. Zelda and Sheik change it mid-game: their down special swaps the
// slot's live fighter for the other (OUTSTANDING.md 8h, "The character byte"). slippi-js
// parses it as internalCharacterId; the frame cache keeps only the fields src/ reads, so
// it is read here too, and put on each post under slippi-js's own name.
//
// And the stage, from the Game Start event, which slippi-js reads (settings.stageId) and the
// frame cache does not keep: the magnifying glass charges where a fighter is beyond the
// stage's camera bounds (src/magnifyingGlass.mjs, attachGlassCharges).
//
// It does not decode the replay. Each event in the raw stream is a command byte and a
// payload whose length the stream's first event (Event Payloads, 0x35) gives for every
// command, so the scan steps from one event to the next and only ever looks inside the
// post-frame ones. Where a frame was recorded more than once -- a rollback -- the last
// copy wins, as it does in slippi-js.
import fs from "node:fs";

const EVENT_PAYLOADS = 0x35;
const POST_FRAME = 0x38;
const FLAGS_AT = 0x26;
const FLAGS_END = 0x2a;
const CHARACTER_AT = 0x07;
// Files from before the Event Payloads event existed carry fixed sizes (slippi-js's own).
const OLD_FORMAT_SIZES = new Map([
  [0x36, 0x140],
  [0x37, 0x6],
  [0x38, 0x46],
  [0x39, 0x1],
]);

// Calls visit(buf, pos) at each post-frame event of a replay, pos at its command byte.
// False, having visited nothing, when the post-frame is too short to reach byte `needs`.
function scanPostFrames(file, needs, visit) {
  const buf = fs.readFileSync(file);
  let pos = buf[0] === 0x36 ? 0 : buf[0] === 0x7b ? 15 : 0;
  let length = pos === 0 ? buf.length : buf.readInt32BE(pos - 4);
  if (!(length > 0)) length = buf.length - pos;
  const end = Math.min(buf.length, pos + length);
  let sizes = OLD_FORMAT_SIZES;
  if (pos !== 0) {
    if (buf[pos] !== EVENT_PAYLOADS) return false;
    const payload = buf[pos + 1];
    sizes = new Map([[EVENT_PAYLOADS, payload]]);
    for (let i = 0; i + 2 < payload - 1; i += 3) sizes.set(buf[pos + 2 + i], buf.readUInt16BE(pos + 3 + i));
  }
  if ((sizes.get(POST_FRAME) ?? 0) < needs) return false;
  while (pos < end) {
    const size = sizes.get(buf[pos]);
    if (size == null || pos + size >= buf.length) break;
    if (buf[pos] === POST_FRAME) visit(buf, pos);
    pos += size + 1;
  }
  return true;
}

/**
 * Every post-frame's flags in one replay: { players: { frame: [p0, p1, p2, p3] },
 * followers: { frame: [...] } }, each value the five bytes packed big-endian into one
 * number (flags 1 highest), or null for a replay too old to carry them.
 */
export function readStateFlags(file) {
  const out = { players: {}, followers: {} };
  const read = scanPostFrames(file, FLAGS_END, (buf, pos) => {
    const frame = buf.readInt32BE(pos + 1);
    const group = buf[pos + 6] ? out.followers : out.players;
    let packed = 0;
    for (let at = FLAGS_AT; at <= FLAGS_END; at++) packed = packed * 256 + buf[pos + at];
    (group[frame] ??= [null, null, null, null])[buf[pos + 5]] = packed;
  });
  return read ? out : null;
}

/** Flag byte n (1-5) of a packed value. */
export function flagByte(packed, n) {
  return Math.floor(packed / 2 ** (8 * (5 - n))) % 256;
}

/** x221F_b0, ftLib_IsOffscreen: the fighter is off the camera, where the magnifying glass shows them. */
export function isOffscreen(packed) {
  return packed != null && (flagByte(packed, 5) & 0x80) !== 0;
}

/** Puts each post-frame's flags on it as post.stateFlags, where the replay carries them. */
export function attachStateFlags(frames, flags) {
  if (!flags || !frames) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    for (const [group, byFrame] of [
      ["players", flags.players],
      ["followers", flags.followers],
    ]) {
      const row = byFrame[frame?.frame ?? Number(key)];
      if (!row) continue;
      for (const i of Object.keys(frame[group] ?? {})) {
        const post = frame[group][i]?.post;
        if (post && row[i] != null) post.stateFlags = row[i];
      }
    }
  }
  return frames;
}

/**
 * Every player's character byte in one replay, { frame: [p0, p1, p2, p3] } -- Melee's
 * FighterKind. Followers are left out: a follower is Nana, who never changes.
 */
export function readCharacterBytes(file) {
  const out = {};
  const read = scanPostFrames(file, CHARACTER_AT, (buf, pos) => {
    if (buf[pos + 6]) return;
    (out[buf.readInt32BE(pos + 1)] ??= [null, null, null, null])[buf[pos + 5]] = buf[pos + CHARACTER_AT];
  });
  return read ? out : null;
}

/** Puts each player's character byte on their post as post.internalCharacterId, slippi-js's name for it. */
export function attachCharacters(frames, characters) {
  if (!characters || !frames) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const row = characters[frame?.frame ?? Number(key)];
    if (!row) continue;
    for (const i of Object.keys(frame.players ?? {})) {
      const post = frame.players[i]?.post;
      if (post && row[i] != null) post.internalCharacterId = row[i];
    }
  }
  return frames;
}

const GAME_START = 0x36;
const STAGE_AT = 0x13; // the game info block's stage, a u16 (slippi-wiki SPEC.md at 71c6a39)

/** The replay's stage id, read from its Game Start event, or null where the file has none. */
export function readStageId(file) {
  const buf = Buffer.alloc(1024);
  const fd = fs.openSync(file, "r");
  let got;
  try {
    got = fs.readSync(fd, buf, 0, buf.length, 0);
  } finally {
    fs.closeSync(fd);
  }
  let pos = buf[0] === GAME_START ? 0 : buf[0] === 0x7b ? 15 : -1;
  if (pos > 0) pos = buf[pos] === EVENT_PAYLOADS ? pos + buf[pos + 1] + 1 : -1;
  if (pos < 0 || pos + STAGE_AT + 2 > got || buf[pos] !== GAME_START) return null;
  return buf.readUInt16BE(pos + STAGE_AT);
}

// The two who change: FighterKind 7 is Sheik and 19 Zelda (the decomp's ft/forward.h at
// 5e8cad2), and their character-select ids are 19 and 18. Over every replay in the
// collection a player's character byte changes only between these two, and every player's
// first byte is their pick's (scripts/probe-transformations.mjs, OUTSTANDING.md 8h).
const TRANSFORMS = new Map([
  [7, 19],
  [19, 18],
]);

/**
 * The character-select id a fighter is on this post-frame: the settings' own, unless the
 * player is a Zelda or a Sheik and the frame records the other. Either id of the pair
 * answers the same way, so a map already taken from a frame gives the right one too.
 */
export function selectIdOnFrame(post, selectId) {
  if (selectId !== 18 && selectId !== 19) return selectId;
  return TRANSFORMS.get(post?.internalCharacterId) ?? selectId;
}

// characterByIndex for one frame: one Map object per combination of characters, so that
// anything keyed by the Map -- resolveAttacker's cache -- still finds its entries, and each
// remembers the settings' Map it came from.
const fromSettings = new WeakMap(); // frame's Map -> the settings' Map
const byCombination = new WeakMap(); // the settings' Map -> Map(combination -> frame's Map)

/** The settings' characterByIndex behind a frame's, or the Map itself where it is the settings'. */
export function settingsCharacters(characterByIndex) {
  return fromSettings.get(characterByIndex) ?? characterByIndex;
}

/**
 * characterByIndex as this frame records it: the settings' Map unchanged where every player
 * is the character they picked, else the Map with the transformed players' ids.
 */
export function charactersOnFrame(frame, characterByIndex) {
  if (!characterByIndex) return characterByIndex;
  const settings = settingsCharacters(characterByIndex);
  let combination = "";
  for (const [i, id] of settings) {
    const now = selectIdOnFrame(frame?.players?.[i]?.post, id);
    if (now !== id) combination += `${i}:${now} `;
  }
  if (!combination) return settings;
  let maps = byCombination.get(settings);
  if (!maps) byCombination.set(settings, (maps = new Map()));
  let map = maps.get(combination);
  if (!map) {
    map = new Map([...settings].map(([i, id]) => [i, selectIdOnFrame(frame?.players?.[i]?.post, id)]));
    maps.set(combination, map);
    fromSettings.set(map, settings);
  }
  return map;
}
