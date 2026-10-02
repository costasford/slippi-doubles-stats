// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
// The post-frame's five state-bit-flag bytes, which slippi-js does not read.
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
// Files from before the Event Payloads event existed carry fixed sizes (slippi-js's own).
const OLD_FORMAT_SIZES = new Map([
  [0x36, 0x140],
  [0x37, 0x6],
  [0x38, 0x46],
  [0x39, 0x1],
]);

/**
 * Every post-frame's flags in one replay: { players: { frame: [p0, p1, p2, p3] },
 * followers: { frame: [...] } }, each value the five bytes packed big-endian into one
 * number (flags 1 highest), or null for a replay too old to carry them.
 */
export function readStateFlags(file) {
  const buf = fs.readFileSync(file);
  let pos = buf[0] === 0x36 ? 0 : buf[0] === 0x7b ? 15 : 0;
  let length = pos === 0 ? buf.length : buf.readInt32BE(pos - 4);
  if (!(length > 0)) length = buf.length - pos;
  const end = Math.min(buf.length, pos + length);
  let sizes = OLD_FORMAT_SIZES;
  if (pos !== 0) {
    if (buf[pos] !== EVENT_PAYLOADS) return null;
    const payload = buf[pos + 1];
    sizes = new Map([[EVENT_PAYLOADS, payload]]);
    for (let i = 0; i + 2 < payload - 1; i += 3) sizes.set(buf[pos + 2 + i], buf.readUInt16BE(pos + 3 + i));
  }
  if ((sizes.get(POST_FRAME) ?? 0) < FLAGS_END) return null;
  const out = { players: {}, followers: {} };
  while (pos < end) {
    const size = sizes.get(buf[pos]);
    if (size == null || pos + size >= buf.length) break;
    if (buf[pos] === POST_FRAME) {
      const frame = buf.readInt32BE(pos + 1);
      const group = buf[pos + 6] ? out.followers : out.players;
      let packed = 0;
      for (let at = FLAGS_AT; at <= FLAGS_END; at++) packed = packed * 256 + buf[pos + at];
      (group[frame] ??= [null, null, null, null])[buf[pos + 5]] = packed;
    }
    pos += size + 1;
  }
  return out;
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
