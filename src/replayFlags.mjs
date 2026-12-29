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
// And each pre-frame's action state, stick y and buttons, which slippi-js reads and the frame
// cache does not keep: the crouch a hit resolves in is set on the hit's own frame from them
// (readPreFrames, below; src/knockback.mjs, attachCrouchAtHit).
//
// It does not decode the replay. Each event in the raw stream is a command byte and a
// payload whose length the stream's first event (Event Payloads, 0x35) gives for every
// command, so the scan steps from one event to the next and only ever looks inside the
// post-frame ones. Where a frame was recorded more than once -- a rollback -- the last
// copy wins, as it does in slippi-js.
//
// Every reader takes the replay's path or its bytes (a Uint8Array, a Node Buffer among them, or an
// ArrayBuffer), so that a web page, which has a dropped file's bytes and no file system, reads it the
// same way; only a path is read through Node's fs, which a browser build stubs out and never calls.
// Every multi-byte field is read through a DataView, big-endian as the format is, which a Buffer and a
// browser's Uint8Array both take (7 Nov 2026; the old Buffer reads' answers kept exactly, checked by
// .cache/debug/web/flags/equivalence.mjs).
import fs from "node:fs";

// The replay's bytes, from its path or from the bytes themselves.
function bytesOf(source) {
  if (typeof source === "string" || source instanceof URL) return fs.readFileSync(source);
  if (source instanceof Uint8Array) return source;
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  if (ArrayBuffer.isView(source)) return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  throw new TypeError("replayFlags: expected a replay's path or its bytes");
}

const viewOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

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

// Calls visit(buf, pos, view) at each event of one kind in a replay, pos at its command byte, view a
// DataView over buf. False, having visited nothing, when that event is too short to reach byte `needs`.
function scanEvents(file, command, needs, visit) {
  return scanEventsOf(file, new Map([[command, needs]]), visit);
}

// The same for several kinds at once, in the stream's order: `wanted` maps each command to the byte its
// events must reach.
function scanEventsOf(file, wanted, visit) {
  const buf = bytesOf(file);
  const view = viewOf(buf);
  let pos = buf[0] === 0x36 ? 0 : buf[0] === 0x7b ? 15 : 0;
  let length = pos === 0 ? buf.length : view.getInt32(pos - 4);
  if (!(length > 0)) length = buf.length - pos;
  const end = Math.min(buf.length, pos + length);
  let sizes = OLD_FORMAT_SIZES;
  if (pos !== 0) {
    if (buf[pos] !== EVENT_PAYLOADS) return false;
    const payload = buf[pos + 1];
    sizes = new Map([[EVENT_PAYLOADS, payload]]);
    for (let i = 0; i + 2 < payload - 1; i += 3) sizes.set(buf[pos + 2 + i], view.getUint16(pos + 3 + i));
  }
  for (const [command, needs] of wanted) if ((sizes.get(command) ?? 0) < needs) return false;
  while (pos < end) {
    const size = sizes.get(buf[pos]);
    if (size == null || pos + size >= buf.length) break;
    if (wanted.has(buf[pos])) visit(buf, pos, view);
    pos += size + 1;
  }
  return true;
}

function scanPostFrames(file, needs, visit) {
  return scanEvents(file, POST_FRAME, needs, visit);
}

/**
 * Every post-frame's flags in one replay: { players: { frame: [p0, p1, p2, p3] },
 * followers: { frame: [...] } }, each value the five bytes packed big-endian into one
 * number (flags 1 highest), or null for a replay too old to carry them.
 */
export function readStateFlags(file) {
  const out = { players: {}, followers: {} };
  const read = scanPostFrames(file, FLAGS_END, (buf, pos, view) => {
    const frame = view.getInt32(pos + 1);
    const group = buf[pos + 6] ? out.followers : out.players;
    let packed = 0;
    for (let at = FLAGS_AT; at <= FLAGS_END; at++) packed = packed * 256 + buf[pos + at];
    (group[frame] ??= [null, null, null, null])[buf[pos + 5]] = packed;
  });
  return read ? out : null;
}

/**
 * Each post-frame's Misc AS (0x2B, f32: in a damage state the hitstun frames left, fp->mv.co.damage.x0, which
 * ftCo_8008F744 counts down in the Anim) and its ground or air byte (0x2F, u8, 1 airborne) -- slippi-wiki SPEC.md's
 * post-frame update -- { players, followers }, each frame's four [misc, airborne] or null. Read since 9 Dec 2026 for the
 * crouch at a hit (src/knockback.mjs). Null for a replay too old to carry them.
 */
export function readMiscAndAir(file) {
  const out = { players: {}, followers: {} };
  const read = scanPostFrames(file, MISC_AIR_END, (buf, pos, view) => {
    const frame = view.getInt32(pos + 1);
    const group = buf[pos + 6] ? out.followers : out.players;
    (group[frame] ??= [null, null, null, null])[buf[pos + 5]] = [view.getFloat32(pos + MISC_AT), buf[pos + AIR_AT]];
  });
  return read ? out : null;
}
const MISC_AT = 0x2b;
const AIR_AT = 0x2f;
const MISC_AIR_END = 0x2f;
// And the post-frame's last ground id (0x30, u16; slippi-wiki SPEC.md's post-frame update, "Last Ground ID"), the
// collision line the fighter last stood on, an index into the stage's coll_data lines (scripts/read-stage-floors.mjs),
// since 10 Dec 2026; read by a scan of its own, so that a replay too old to carry it keeps its misc and air bytes.
const GROUND_AT = 0x30;
const GROUND_END = 0x31;
const NO_GROUND = 0xffff;

// And the post-frame's hurtbox collision state (0x34, u8: 0 vulnerable, 1 invincible, 2 intangible; slippi-wiki SPEC.md
// at 3a85ce8, since 2.1.0), which slippi-js parses as hurtboxCollisionState and the frame cache's entries drop, since
// 26 Dec 2026 for the rebuilt freeze (src/rebuiltFields.mjs, inv-refreeze). The offset checked against slippi-js's
// parse over one game, 76,561 of 76,604 post-frames alike, the rest a rolled-back frame's earlier copies, which this
// reader, keeping each frame's last copy as slippi-js does, passes over.
const HURTBOX_AT = 0x34;

// The Item Update event's damage taken, a uint16 at 0x1C (slippi-wiki SPEC.md at 3c3a0b6, "Item Update", added in
// 3.0.0, so every replay that lists items carries it): what the item has taken, rising as a hit lands on it. slippi-js
// parses it as damageTaken; the frame cache keeps only the item fields src/ read before (its ITEM_FIELDS named "damage",
// which no parsed item carries), so it is read here, for the rebuilt freeze (src/rebuiltFields.mjs), since 28 Dec 2026.
const ITEM_DAMAGE_AT = 0x1c;
const ITEM_DAMAGE_END = 0x25; // through the spawn id, 0x22-0x25

/**
 * Each item update's damage taken in one replay, where it is not 0: { frame: { spawnId: damage } }, the last copy of a
 * rolled-back frame winning (a later copy's 0 kept over an earlier copy's damage: the review of 28 Dec 2026); null for a
 * replay that lists no items.
 */
export function readItemDamage(file) {
  const out = {};
  const read = scanEvents(file, ITEM_UPDATE, ITEM_DAMAGE_END, (buf, pos, view) => {
    const damage = view.getUint16(pos + ITEM_DAMAGE_AT);
    const frame = view.getInt32(pos + 0x01), id = view.getUint32(pos + 0x22);
    if (damage || out[frame]?.[id] !== undefined) (out[frame] ??= {})[id] = damage;
  });
  return read ? out : null;
}

/** The same, from frames slippi-js has parsed, which carry it on each item already; null where no item carries it. */
export function packItemDamage(frames) {
  const out = {};
  let any = false;
  for (const key of Object.keys(frames ?? {})) {
    for (const item of frames[key]?.items ?? []) {
      if (item?.damageTaken == null) continue;
      any = true;
      const frame = frames[key].frame ?? Number(key);
      if (item.damageTaken || out[frame]?.[item.spawnId] !== undefined) (out[frame] ??= {})[item.spawnId] = item.damageTaken;
    }
  }
  return any ? out : null;
}

/** Puts each item's damage taken on it as item.damageTaken, 0 where the replay lists none, where the item does not carry it already. */
export function attachItemDamage(frames, damage) {
  if (!damage || !frames) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const row = damage[frame?.frame ?? Number(key)];
    for (const item of frame?.items ?? []) if (item.damageTaken == null) item.damageTaken = row?.[item.spawnId] ?? 0;
  }
  return frames;
}

/**
 * Every post-frame's hurtbox collision state: { players: { frame: [p0, p1, p2, p3] }, followers: { ... } }, or null
 * for a replay too old to carry it.
 */
export function readHurtboxStates(file) {
  const out = { players: {}, followers: {} };
  const read = scanPostFrames(file, HURTBOX_AT, (buf, pos, view) => {
    const frame = view.getInt32(pos + 1);
    const group = buf[pos + 6] ? out.followers : out.players;
    (group[frame] ??= [null, null, null, null])[buf[pos + 5]] = buf[pos + HURTBOX_AT];
  });
  return read ? out : null;
}

/** The same off a parsed game's own posts, where there is no file. */
export function packHurtboxStates(frames) {
  const out = { players: {}, followers: {} };
  let any = false;
  for (const key of Object.keys(frames)) for (const grp of ["players", "followers"]) for (const [i, e] of Object.entries(frames[key]?.[grp] ?? {})) {
    const v = e?.post?.hurtboxCollisionState;
    if (v == null) continue;
    (out[grp][key] ??= [null, null, null, null])[i] = v;
    any = true;
  }
  return any ? out : null;
}

/** Puts each post-frame's hurtbox state on it as post.hurtboxCollisionState, where the post does not carry it already. */
export function attachHurtboxStates(frames, hurt) {
  if (!hurt) return;
  for (const grp of ["players", "followers"]) for (const [frame, row] of Object.entries(hurt[grp])) {
    const entry = frames[frame]?.[grp];
    if (!entry) continue;
    for (let i = 0; i < 4; i++) {
      const post = entry[i]?.post;
      if (post && post.hurtboxCollisionState == null && row[i] != null) post.hurtboxCollisionState = row[i];
    }
  }
}

/** Flag byte n (1-5) of a packed value. */
export function flagByte(packed, n) {
  return Math.floor(packed / 2 ** (8 * (5 - n))) % 256;
}

/** x221F_b0, ftLib_IsOffscreen: the fighter is off the camera, where the magnifying glass shows them. */
export function isOffscreen(packed) {
  return packed != null && (flagByte(packed, 5) & 0x80) !== 0;
}

/**
 * x221F_b5, ftLib_IsLastAttackerSubFighter: the fighter's last attacker was a sub fighter, an Ice Climbers' Nana.
 * ftColl_8007861C writes it from the attacker's is_sub_fighter -- the hitting fighter's, a thrown body's thrower's, or a
 * hitting item's owner's -- on the frame a hit or a tip lands, and only where there is a fighter attacker: a hit by an
 * ownerless item or the stage leaves it standing. So do a catch (Fighter_procGrabColl, ftColl_80078754), a throw's, a
 * capture cut's and a shouldered fighter's release (ftColl_80078710) and a barrel (ftColl_800787B4); it is cleared at a
 * spawn and a Rebirth (Fighter_UnkInitReset_80067C98) and copied on a transform (ftCommon_8007EFC8). It is the last
 * fighter that hit, tipped, caught or released this one since its last reset (doldecomp/melee 2f8eab8, ft/ftcoll.c and
 * ft/fighter.c; read 11 Nov 2026, the other writers by the merge's review of be93f50, measured at main walk 2943 f940, a
 * catch, 1 to 0, and at Rebirth, 1323 f7280 and 907 f2074 and f6592: .cache/debug/nana-tip-review/code/bit-writers.txt). Measured over the 115 four-player Ice Climbers games of both collections, on every frame a victim's recorded
 * instance turned: set on 1,633 of 1,633 where Nana carried the instance, clear on 3,440 of 3,440 where Popo did and on
 * 13,416 of 13,416 for every other character; on the tips among them, 6 of 6, 8 of 8 and 64 of 64
 * (.cache/debug/tipper-nana/agents/decomp/sub-attacker-bit.txt, agents/refute-decomp/bit-grade.txt). Null where the
 * replay carries no flags.
 */
export function isLastAttackerSubFighter(packed) {
  return packed == null ? null : (flagByte(packed, 5) & 0x04) !== 0;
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
  const read = scanPostFrames(file, CHARACTER_AT, (buf, pos, view) => {
    if (buf[pos + 6]) return;
    (out[view.getInt32(pos + 1)] ??= [null, null, null, null])[buf[pos + 5]] = buf[pos + CHARACTER_AT];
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

// The pre-frame update's action state, stick y and buttons, for the crouch a hit resolves in
// (src/knockback.mjs, attachCrouchAtHit). The event is collected "right before controller inputs
// are used to figure out the character's next action" (slippi-wiki SPEC.md at 71c6a39): its action
// state (0x0B, u16) is the state whose interrupt reads them; its Joystick Y (0x1D, float) is fighter
// offset 0x624 (project-slippi/slippi-ssbm-asm at fcf47f1, Recording/SendGamePreFrame.asm), which
// is input.lstick[0].y (Fighter_input at fp+0x620; the decomp's src/melee/ft/types.h at 79b13a3),
// the stick the crouch checks read; and its processed buttons (0x2D, u32) are the held ones,
// fp+0x65C, with the C-stick's four directions in bits 21-24. The frame cache keeps no pre-frame
// field, so they are read here, as the flags are, and packed small: three typed arrays a fighter.
const PRE_FRAME = 0x37;
const PRE_STATE_AT = 0x0b;
const PRE_STICK_Y_AT = 0x1d;
// And the stick's x (0x19, f32), input.lstick[0].x, which trajectory DI reads (ftCo_8008E5A4, ftCo_Damage.c at doldecomp
// cf1955f), since 10 Dec 2026.
const PRE_STICK_X_AT = 0x19;
// And the C-stick, x and y (0x21, 0x25, f32 each, slippi-wiki SPEC.md's pre-frame update), input.cstick[0], which the
// game's C-stick attack checks compare with the frame before's (ft/ft_0DF1.c at doldecomp cf1955f; src/knockback.mjs,
// cstickCrossed), since 9 Dec 2026.
const PRE_CSTICK_X_AT = 0x21;
const PRE_CSTICK_Y_AT = 0x25;
const PRE_BUTTONS_AT = 0x2d;
// And the raw stick bytes, x at 0x3B and y at 0x40 (int8 each; slippi-wiki SPEC.md at 3a85ce8, y since 3.15.0), which
// the recorder reads off the game's raw pad buffer (project-slippi/slippi-ssbm-asm Recording/SendGamePreFrame.asm at
// d0ce23a, read only), since 11 Dec 2026, for UCF 0.84's 1.0 cardinals (ucfStick, below).
const PRE_RAW_X_AT = 0x3b;
const PRE_RAW_Y_AT = 0x40;
const NO_RAW = 0x7fff;
const NO_STATE = 0xffff;

function packLanes(entries, first, count) {
  const out = { first, count, players: [null, null, null, null], followers: [null, null, null, null] };
  for (const [follower, port, frame, state, y, buttons, cx = 0, cy = 0, misc = NaN, air = NO_AIR, x = 0, ground = NO_GROUND, rx = NO_RAW, ry = NO_RAW] of entries) {
    if (!(port >= 0 && port <= 3)) continue;
    const group = follower ? out.followers : out.players;
    const lanes = (group[port] ??= { state: new Uint16Array(count).fill(NO_STATE), y: new Float32Array(count), buttons: new Uint32Array(count), cx: new Float32Array(count), cy: new Float32Array(count), x: new Float32Array(count), ground: new Uint16Array(count).fill(NO_GROUND), misc: new Float32Array(count).fill(NaN), air: new Uint8Array(count).fill(NO_AIR), rx: new Int16Array(count).fill(NO_RAW), ry: new Int16Array(count).fill(NO_RAW) });
    const at = frame - first;
    lanes.state[at] = state;
    lanes.y[at] = y;
    lanes.buttons[at] = buttons >>> 0;
    lanes.cx[at] = cx;
    lanes.cy[at] = cy;
    lanes.x[at] = x;
    lanes.ground[at] = ground;
    lanes.misc[at] = misc;
    lanes.air[at] = air;
    lanes.rx[at] = rx;
    lanes.ry[at] = ry;
  }
  return out;
}

/**
 * Every pre-frame's action state, stick y and buttons in one replay, packed: { first, count,
 * players, followers }, each port's { state, y, buttons } typed arrays indexed by frame - first,
 * NO_STATE where the port has no pre-frame. Null for a replay too old to carry the buttons.
 * Where a frame was recorded more than once -- a rollback -- the last copy wins.
 */
export function readPreFrames(file) {
  const entries = [];
  let first = Infinity;
  let last = -Infinity;
  // Since 9 Dec 2026 the same frame's post-frame Misc AS and ground or air byte beside them (readMiscAndAir, above), for
  // the crouch at a hit's end of hitstun (src/knockback.mjs, hitstunEndCrouch); the last copy of a rolled-back frame wins.
  const postOf = new Map();
  readMiscAndAirInto(file, postOf);
  // And the raw stick bytes where the replay is new enough to carry raw y (3.15.0), the last copy winning.
  const rawOf = new Map();
  scanEvents(file, PRE_FRAME, PRE_RAW_Y_AT, (buf, pos, view) => rawOf.set(`${buf[pos + 6]},${buf[pos + 5]},${view.getInt32(pos + 1)}`, [view.getInt8(pos + PRE_RAW_X_AT), view.getInt8(pos + PRE_RAW_Y_AT)]));
  const read = scanEvents(file, PRE_FRAME, PRE_BUTTONS_AT + 3, (buf, pos, view) => {
    const frame = view.getInt32(pos + 1);
    if (frame < first) first = frame;
    if (frame > last) last = frame;
    const post = postOf.get(`${buf[pos + 6]},${buf[pos + 5]},${frame}`);
    const raw = rawOf.get(`${buf[pos + 6]},${buf[pos + 5]},${frame}`);
    entries.push([buf[pos + 6], buf[pos + 5], frame, view.getUint16(pos + PRE_STATE_AT), view.getFloat32(pos + PRE_STICK_Y_AT), view.getUint32(pos + PRE_BUTTONS_AT), view.getFloat32(pos + PRE_CSTICK_X_AT), view.getFloat32(pos + PRE_CSTICK_Y_AT), post?.[0] ?? NaN, post?.[1] ?? NO_AIR, view.getFloat32(pos + PRE_STICK_X_AT), post?.[2] ?? NO_GROUND, raw?.[0] ?? NO_RAW, raw?.[1] ?? NO_RAW]);
  });
  return read && last >= first ? packLanes(entries, first, last - first + 1) : null;
}
function readMiscAndAirInto(file, out) {
  scanPostFrames(file, MISC_AIR_END, (buf, pos, view) => out.set(`${buf[pos + 6]},${buf[pos + 5]},${view.getInt32(pos + 1)}`, [view.getFloat32(pos + MISC_AT), buf[pos + AIR_AT], NO_GROUND]));
  scanPostFrames(file, GROUND_END, (buf, pos, view) => {
    const row = out.get(`${buf[pos + 6]},${buf[pos + 5]},${view.getInt32(pos + 1)}`);
    if (row) row[2] = view.getUint16(pos + GROUND_AT);
  });
}
const NO_AIR = 255;

/**
 * The same packing from frames that carry slippi-js's pre-frames, frame.players[i].pre, as a parsed game's do. slippi-js
 * parses no raw y, so the raw lanes stay unknown here.
 */
export function packPreFrames(frames) {
  const entries = [];
  let first = Infinity;
  let last = -Infinity;
  for (const key of Object.keys(frames ?? {})) {
    const frame = frames[key];
    const number = frame?.frame ?? Number(key);
    for (const [group, follower] of [
      ["players", 0],
      ["followers", 1],
    ]) {
      for (const i of Object.keys(frame?.[group] ?? {})) {
        const pre = frame[group][i]?.pre;
        if (pre?.actionStateId == null || pre.joystickY == null || pre.buttons == null) continue;
        if (number < first) first = number;
        if (number > last) last = number;
        const post = frame[group][i]?.post;
        entries.push([follower, Number(i), number, pre.actionStateId, pre.joystickY, pre.buttons, pre.cStickX ?? 0, pre.cStickY ?? 0, post?.miscActionState ?? NaN, post?.isAirborne == null ? NO_AIR : post.isAirborne ? 1 : 0, pre.joystickX ?? 0, post?.lastGroundId ?? NO_GROUND]);
      }
    }
  }
  return last >= first ? packLanes(entries, first, last - first + 1) : null;
}

/** One fighter's pre-frame on one frame, { state, y, buttons }, or null where there is none. */
export function preFrameAt(pre, group, port, frame) {
  const lanes = pre?.[group]?.[port];
  const at = frame - (pre?.first ?? 0);
  if (!lanes || !(at >= 0 && at < pre.count) || lanes.state[at] === NO_STATE) return null;
  const air = lanes.air?.[at] ?? NO_AIR;
  const ground = lanes.ground?.[at] ?? NO_GROUND;
  const rx = lanes.rx?.[at] ?? NO_RAW;
  const ry = lanes.ry?.[at] ?? NO_RAW;
  return { state: lanes.state[at], ground: ground === NO_GROUND ? null : ground, x: lanes.x?.[at] ?? 0, y: lanes.y[at], buttons: lanes.buttons[at], cx: lanes.cx?.[at] ?? 0, cy: lanes.cy?.[at] ?? 0, misc: lanes.misc?.[at] ?? NaN, airborne: air === NO_AIR ? null : air !== 0, rx: rx === NO_RAW ? null : rx, ry: ry === NO_RAW ? null : ry };
}

/**
 * The stick the game reads, where it is not the one the replay posts: Slippi runs UCF 0.84, whose 1.0 cardinals
 * (project-slippi/Ishiiruka Data/Sys/GameSettings/GALE01r2.ini at 7333463, "UCF Pad Buffer + 1.0 Cardinals", injected
 * at 8006B460) rewrite input.lstick[0] inside Fighter_procInput at +0x750, after the pre-frame recorder's hook at +0x3D0
 * (8006B0E0; Fighter_procInput at 8006AD10, size 0xB1C, doldecomp config/GALE01/symbols.txt at cf1955f). Its routine,
 * decoded by hand from the compiled words (slippi-ssbm-asm External/UCF 0.84/UCF at d0ce23a, read only): a raw x of 80
 * or more either way with a raw y within 6 of 0 is x = +-1.0, y = 0; else a raw y of 80 or more with a raw x within 6
 * is y = +-1.0, x = 0. The vanilla clamp truncates such a stick to 0.9875 (79/80), which the replay posts. Measured on
 * trajectory DI (ftCo_8008E5A4), which reads the stick's size: over 12 games of 2026-11, 311 turns with a stick posted
 * at 0.9875 on one axis, the rule's 1.0 or 0.9875 the turn's own in 311 (`.cache/debug/squat-pass/di-rawy.txt`; the
 * stick the turn implies, `di-solve.txt`, is the posted one for every other value). Returns [x, y], or null where the
 * replay carries no raw y (older than 3.15.0) and the stick the game read at the rim is not known.
 */
export function ucfStick(pre) {
  if (!pre || pre.rx == null || pre.ry == null) return null;
  if (Math.abs(pre.rx) >= 80 && Math.abs(pre.ry) <= 6) return [Math.sign(pre.rx), 0];
  if (Math.abs(pre.ry) >= 80 && Math.abs(pre.rx) <= 6) return [0, Math.sign(pre.ry)];
  return [pre.x, pre.y];
}

const GAME_START = 0x36;
// The Item Update event's four misc bytes, 0x26-0x29 (slippi-wiki SPEC.md at 71c6a39, "Item Update",
// added in 3.2.0): Samus's missile type (0 homing, 1 super), Peach's turnip face (0 Smile to 7 Stitch
// Face), whether a Samus's or Mewtwo's charge shot has been launched, and its charged power. slippi-js
// parses them as missileType, turnipFace, chargeShotLaunched and chargePower; the frame cache keeps
// only the item fields src/ read before, so they are read here, for the kinds they mean something on.
const ITEM_UPDATE = 0x3b;
const ITEM_MISC_END = 0x29;
const ITEM_MISC_KINDS = new Set([94, 95, 99, 112]); // Samus_Charge, Samus_Missile, Peach_Turnip, Mewtwo_ShadowBall (it/forward.h at 79b13a3)

/**
 * Each item update's misc bytes in one replay, for the kinds that use them:
 * { frame: { spawnId: [missileType, turnipFace, chargeShotLaunched, chargePower] } }, the last
 * copy of a rolled-back frame winning; null for a replay too old to carry them.
 */
export function readItemMisc(file) {
  const out = {};
  const read = scanEvents(file, ITEM_UPDATE, ITEM_MISC_END, (buf, pos, view) => {
    if (!ITEM_MISC_KINDS.has(view.getUint16(pos + 0x05))) return;
    (out[view.getInt32(pos + 0x01)] ??= {})[view.getUint32(pos + 0x22)] = [buf[pos + 0x26], buf[pos + 0x27], buf[pos + 0x28], buf[pos + 0x29]];
  });
  return read ? out : null;
}

/** The same, from frames slippi-js has parsed, which carry them on each item already. */
export function packItemMisc(frames) {
  const out = {};
  for (const key of Object.keys(frames ?? {})) {
    for (const item of frames[key]?.items ?? []) {
      if (!ITEM_MISC_KINDS.has(item?.typeId) || item.turnipFace == null) continue;
      (out[frames[key].frame ?? Number(key)] ??= {})[item.spawnId] = [item.missileType, item.turnipFace, item.chargeShotLaunched, item.chargePower];
    }
  }
  return out;
}

/** Puts each item's misc bytes on it under slippi-js's names, where the replay carries them. */
export function attachItemMisc(frames, misc) {
  if (!misc || !frames) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const row = misc[frame?.frame ?? Number(key)];
    if (!row) continue;
    for (const item of frame.items ?? []) {
      const m = row[item.spawnId];
      if (m) [item.missileType, item.turnipFace, item.chargeShotLaunched, item.chargePower] = m;
    }
  }
  return frames;
}

// A rolled-back frame's items. A frame recorded more than once -- a rollback -- carries a Frame Start event
// (0x3A) per copy, each copy's Item Update events (0x3B) after it (slippi-wiki SPEC.md at 71c6a39). slippi-js
// keeps a fighter's last copy, but appends every copy's items to the frame's list, so an earlier timeline's
// items sit beside the final one's: the same item twice, or one the final timeline lost. Measured over the
// scoreable replays (scripts/probe-item-rollback.mjs, 15 Oct 2026): 2,783,256 frames recorded more than once;
// on 794,783 more than one copy carried items, and each of those lists named an item twice; an earlier copy
// held an item the last did not on 61 of them, the last one an earlier did not on 1,292; and on every frame
// the list held every copy's updates in the stream's order, so the final copy's are its tail. Kept: only those.
//
// Measured over the whole collection (SDS_EXPERIMENTS=item-final, 15 Oct 2026, .cache/full-if against the
// default at ff26a75), every answer compared: labelled 197,456 / 25, 44 open -> 197,459 / 23, 43 open -- a
// Falco's Phantasm afterimage listed twice, its damage cap counted twice (20260805T201522 f6051); a Falco laser
// through a Jigglypuff a Peach held, which "paired" gave the Peach -- the doubled lists had cost the rebuilt
// stale table one of the Falco's pushes, 0.69 where the game had 0.65 (20250425T153941 f3398); and a laser the
// final timeline had lost, read as present (20250425T153941 f3098). Replays 1-600 92,249 / 13 -> 92,250 / 13, two open hits
// answered and one right answer left open; 600-1700 171,061 -> 171,060, one left open: the two were the needle
// rule's, each one needle bouncing off its victim in the final timeline, counted once per copy, against two
// needles' damage (20221212T161453 f11444, 5.73; 20230114T233703 f9067, 6.00). Broken and flinchless unchanged;
// the other 24 answers that changed went to the same player. SDS_NO_ITEM_FINAL=1 turns it off.
// [f11444 answered since, 29 Oct 2026: by the two-source split, its bounced needle a source by its owner's
// lastAttackLanded standing at 18 (src/resolveAttacker.mjs, splitProjectileOptions; OUTSTANDING.md 2e, "A needle that
// lands vanishes two times in three").]
const FRAME_START = 0x3a;
const ITEM_SPAWN_END = 0x25;

/** Whether a frame's items are cut to its final copy's. */
export function finalItemsOn() {
  return process.env.SDS_NO_ITEM_FINAL !== "1";
}

/**
 * For each frame whose item updates came in more than one copy: [every copy's count, the final copy's].
 * Null for a replay without Frame Start or Item Update events.
 */
export function readItemCopies(file) {
  const copies = new Map();
  const counts = new Map();
  const read = scanEventsOf(
    file,
    new Map([
      [FRAME_START, 0x04],
      [ITEM_UPDATE, ITEM_SPAWN_END],
    ]),
    (buf, pos, view) => {
      const frame = view.getInt32(pos + 1);
      if (buf[pos] === FRAME_START) {
        copies.set(frame, (copies.get(frame) ?? 0) + 1);
        return;
      }
      const copy = copies.get(frame) ?? 0;
      let row = counts.get(frame);
      if (!row) counts.set(frame, (row = { total: 0, copy, final: 0 }));
      row.total++;
      if (copy !== row.copy) [row.copy, row.final] = [copy, 0];
      row.final++;
    },
  );
  if (!read) return null;
  const out = {};
  for (const [frame, row] of counts) {
    if (!((copies.get(frame) ?? 0) > 1)) continue;
    // A copy that carried no items still ends the frame: the final timeline had none.
    const final = row.copy === copies.get(frame) ? row.final : 0;
    if (final < row.total) out[frame] = [row.total, final];
  }
  return out;
}

/** Cuts each rolled-back frame's items to its final copy's, where the list holds every copy's. */
export function attachFinalItems(frames, copies) {
  if (!copies || !frames || !finalItemsOn()) return frames;
  for (const key of Object.keys(frames)) {
    const frame = frames[key];
    const row = copies[frame?.frame ?? Number(key)];
    if (!row || frame.items?.length !== row[0]) continue;
    frame.items = frame.items.slice(row[0] - row[1]);
  }
  return frames;
}

const STAGE_AT = 0x13; // the game info block's stage, a u16 (slippi-wiki SPEC.md at 71c6a39)

/**
 * The replay's stage id, read from its Game Start event, or null where the file has none. Only the
 * file's first 1,024 bytes are read, off the disk for a path.
 */
export function readStageId(file) {
  let buf;
  let got;
  if (typeof file === "string" || file instanceof URL) {
    buf = new Uint8Array(1024);
    const fd = fs.openSync(file, "r");
    try {
      got = fs.readSync(fd, buf, 0, buf.length, 0);
    } finally {
      fs.closeSync(fd);
    }
  } else {
    const bytes = bytesOf(file);
    buf = bytes.subarray(0, 1024);
    got = buf.length;
  }
  let pos = buf[0] === GAME_START ? 0 : buf[0] === 0x7b ? 15 : -1;
  if (pos > 0) pos = buf[pos] === EVENT_PAYLOADS ? pos + buf[pos + 1] + 1 : -1;
  if (pos < 0 || pos + STAGE_AT + 2 > got || buf[pos] !== GAME_START) return null;
  return viewOf(buf).getUint16(pos + STAGE_AT);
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
