import assert from "node:assert/strict";
import test from "node:test";
import util from "node:util";
import v8 from "node:v8";
import { SlippiGame } from "@slippi/slippi-js/node";
import { encode, decode } from "../scripts/lib/frame-columns.mjs";
import { extract } from "../scripts/lib/frame-cache.mjs";

// The frame cache's column copy (scripts/lib/frame-columns.mjs, 31 Dec 2026) reads back as the entry it was made from,
// key order included, or is not made at all.
const same = (a, b) => util.isDeepStrictEqual(a, b) && JSON.stringify(a) === JSON.stringify(b);

test("a column copy decodes to its entry: negative frames, followers, absent fields, speeds", () => {
  // In the cache's own field order (frame-cache.mjs's POST_FIELDS), as every entry has them.
  const post = (frame, extra = {}) => Object.fromEntries([...POSTS].flatMap((k) => (k in BASE ? [[k, BASE[k]]] : k in extra ? [[k, extra[k]]] : k === "frame" ? [[k, frame]] : [])));
  const entry = {
    version: 1,
    settings: { isTeams: true, slpVersion: "3.16.0", players: [{ playerIndex: 0, characterId: 2, teamId: 0, type: 0 }] },
    frames: {
      "-123": { frame: -123, players: { 0: { post: post(-123) } }, followers: {}, items: [] },
      "-122": { frame: -122, players: { 0: { post: post(-122, { lastHitBy: 2 }) }, 2: { post: post(-122) } }, followers: { 2: { post: post(-122) } }, items: [{ positionX: 0.1, spawnId: 1, typeId: 54 }] },
      0: { frame: 0, players: { 1: { post: post(0, { selfInducedSpeeds: { airX: 0.5, y: -1, attackX: 0, attackY: 0, groundX: 1 / 3 } }) } }, followers: {}, items: [{ spawnId: 1, typeId: 54 }, { owner: 1, spawnId: 2, typeId: 99 }] },
    },
  };
  const cols = encode(entry, same);
  assert.ok(cols, "made");
  const back = decode(v8.deserialize(v8.serialize(cols)));
  assert.ok(same(back, entry));
  assert.deepEqual(Object.keys(back.frames), Object.keys(entry.frames));
  // 1/3 does not survive a Float32Array, so its column is kept at full width.
  assert.equal(back.frames[0].players[1].post.selfInducedSpeeds.groundX, 1 / 3);
});

test("an older replay's speeds, every key there with no value, survive the columns", () => {
  const speeds = { airX: undefined, y: undefined, attackX: undefined, attackY: undefined, groundX: undefined };
  const entry = { version: 1, settings: { isTeams: false, slpVersion: "1.0.0", players: [] }, frames: { 0: { frame: 0, players: { 0: { post: { frame: 0, percent: 0, selfInducedSpeeds: speeds } } }, followers: {}, items: [] } } };
  const cols = encode(entry, same);
  assert.ok(cols, "made");
  assert.deepEqual(Object.keys(decode(cols).frames[0].players[0].post.selfInducedSpeeds), Object.keys(speeds));
});

test("a value the columns cannot keep refuses the copy", () => {
  const entry = { version: 1, settings: { isTeams: false, slpVersion: "3.0.0", players: [] }, frames: { 0: { frame: 0, players: { 0: { post: { frame: 0, percent: NaN } } }, followers: {}, items: [] } } };
  assert.equal(encode(entry, same), null);
});

test("a fixture's cached entry round-trips through its columns", () => {
  const entry = extract(new SlippiGame("slp/doubles.slp"));
  // The entry as the cache keeps it: the fields alone, before the file's readings go on.
  const kept = v8.deserialize(v8.serialize({ version: entry.version, settings: entry.settings, frames: Object.fromEntries(Object.entries(entry.frames).map(([k, f]) => [k, { frame: f.frame, players: Object.fromEntries(Object.entries(f.players).map(([i, p]) => [i, { post: Object.fromEntries(Object.entries(p.post).filter(([key]) => POSTS.has(key))) }])), followers: Object.fromEntries(Object.entries(f.followers).map(([i, p]) => [i, { post: Object.fromEntries(Object.entries(p.post).filter(([key]) => POSTS.has(key))) }])), items: f.items.map((it) => Object.fromEntries(Object.entries(it).filter(([key]) => ITEMS.has(key)))) }])) }));
  const cols = encode(kept, same);
  assert.ok(cols, "made");
  assert.ok(same(decode(cols), kept));
});

const BASE = { actionStateCounter: 1.5, actionStateId: 14, percent: 12.25, positionX: -3.5, positionY: 0, stocksRemaining: 4 };
const POSTS = new Set(["actionStateCounter", "actionStateId", "currentComboCount", "frame", "hitlagRemaining", "instanceHitBy", "instanceId", "lastAttackLanded", "lastHitBy", "percent", "positionX", "positionY", "stocksRemaining", "facingDirection", "selfInducedSpeeds"]);
const ITEMS = new Set(["damage", "expirationTimer", "instanceId", "owner", "playerIndex", "positionX", "positionY", "spawnId", "state", "typeId", "velocityX", "velocityY", "victimIndex"]);

test("the frame cache makes a copy on an entry's first read, reads it the same, and drops it when the entry is rewritten", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const fc = await import("../scripts/lib/frame-cache.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sds-columns-"));
  const copies = () => fs.readdirSync(dir).filter((f) => f.endsWith(".cols.v8")).length;
  const file = "slp/doubles.slp";
  try {
    // An entry as a harness writes it, the file's readings already on its posts.
    fc.write(dir, file, extract(new SlippiGame(file), file));
    assert.equal(copies(), 0);
    const first = fc.read(dir, file);
    assert.equal(copies(), 1, "made on the first read");
    const second = fc.read(dir, file);
    process.env.SDS_NO_FRAME_COLUMNS = "1";
    const alone = fc.read(dir, file);
    delete process.env.SDS_NO_FRAME_COLUMNS;
    assert.ok(util.isDeepStrictEqual(second, alone) && util.isDeepStrictEqual(first, alone));
    assert.deepEqual(Object.keys(second.frames), Object.keys(alone.frames));
    fc.write(dir, file, extract(new SlippiGame(file), file));
    assert.equal(copies(), 0, "dropped with the entry it copied");
  } finally {
    delete process.env.SDS_NO_FRAME_COLUMNS;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
