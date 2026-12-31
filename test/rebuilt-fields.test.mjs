import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { readStateFlags, attachStateFlags } from "../src/replayFlags.mjs";
import { rebuildHitlag, rebuildItemOwners } from "../src/rebuiltFields.mjs";

// A sample game the page serves (Slippi 3.19.1, anonymised) records both fields, so each is taken off and rebuilt and
// the rebuild read against what the game wrote (src/rebuiltFields.mjs; OUTSTANDING.md 7a, "A freeze count and an item's
// owner rebuilt for an older replay — built"). slp/doubles.slp, a Slippi 1.2.0 replay, records neither nor the flags.
const SAMPLE = "web/public/samples/Game_20261019T190110.slp";
function fixture(file = SAMPLE) {
  const game = new SlippiGame(file);
  const frames = game.getFrames();
  attachStateFlags(frames, readStateFlags(file));
  return { frames, players: game.getSettings().players };
}
const posts = (frames) => Object.keys(frames).flatMap((k) => ["players", "followers"].flatMap((g) => Object.values(frames[k][g] ?? {}).filter((e) => e?.post).map((e) => [Number(k), g, e.post])));

test("a replay that records the freeze count and the owners is left as it is", () => {
  const { frames, players } = fixture();
  const before = JSON.stringify(posts(frames).map(([, , p]) => p.hitlagRemaining));
  const owners = JSON.stringify(Object.values(frames).flatMap((f) => (f.items ?? []).map((it) => it.owner)));
  rebuildHitlag(frames);
  rebuildItemOwners(frames, players);
  assert.equal(JSON.stringify(posts(frames).map(([, , p]) => p.hitlagRemaining)), before);
  assert.equal(JSON.stringify(Object.values(frames).flatMap((f) => (f.items ?? []).map((it) => it.owner))), owners);
});

test("the freeze count rebuilt off the in-hitlag bit reads every freeze's start and end as the game wrote them", () => {
  const { frames } = fixture();
  const truth = new Map(posts(frames).map(([k, g, p]) => [p, p.hitlagRemaining]));
  for (const p of truth.keys()) p.hitlagRemaining = undefined;
  rebuildHitlag(frames);
  let frozen = 0, exact = 0;
  for (const [p, t] of truth) {
    assert.equal(p.hitlagRemaining > 0, t > 0, "the bit is the count above 0");
    if (t > 0) (frozen += 1), (exact += p.hitlagRemaining === t ? 1 : 0);
  }
  assert.ok(frozen > 0);
  assert.ok(exact / frozen > 0.97, `${exact} of ${frozen} frozen posts exact`);
});

test("a replay with no flags gets no freeze count", () => {
  const { frames } = fixture("slp/doubles.slp");
  rebuildHitlag(frames);
  assert.ok(posts(frames).every(([, , p]) => p.hitlagRemaining === undefined));
});

test("an item's owner rebuilt off its maker, its reflections and its catches", () => {
  const { frames, players } = fixture();
  const items = Object.values(frames).flatMap((f) => f.items ?? []);
  const truth = new Map(items.map((it) => [it, it.owner]));
  for (const it of items) it.owner = undefined;
  rebuildItemOwners(frames, players);
  const owned = items.filter((it) => it.owner !== undefined);
  assert.ok(owned.length > 0);
  const right = owned.filter((it) => it.owner === truth.get(it)).length;
  assert.ok(right / owned.length > 0.99, `${right} of ${owned.length} listings`);
});

// A tip on a shield, its attacker's hit a frame later: 20261007T190426 f1733-1738 of D:/Slippi/2026-10, as recorded,
// fighters 0 and 1 standing aside. The shielder freezes alone in Guard (179) as the tip lands, 4 frames, the freeze of
// its half's 4.2; on the next frame she enters GuardSetOff (181) and the attacker's hit restarts her at his own 5; the
// half lands as the tip's 4 runs out (src/rebuiltFields.mjs, markRestarts).
test("a tip on a shield and the hit after it read as the game wrote them", () => {
  const bit = 0x20 * 2 ** 24;
  const truth = { 1733: 4, 1734: 5, 1735: 4, 1736: 3, 1737: 2, 1738: 1 };
  const attacker = { 1734: 5, 1735: 4, 1736: 3, 1737: 2, 1738: 1 };
  const frames = {};
  for (let k = 1730; k <= 1741; k++) {
    const post = (state, frozen, percent, character) => ({ actionStateId: state, stateFlags: frozen ? bit : 0, percent, internalCharacterId: character, lastHitBy: 6 });
    frames[k] = { frame: k, players: {
      0: { post: post(20, false, 30, 2) },
      1: { post: post(29, false, 40, 21) },
      2: { post: post(64, attacker[k] > 0, 80.62, 7) },
      3: { post: post(k === 1733 ? 179 : 181, truth[k] > 0, k >= 1737 ? 60.17 : 55.97, 22) },
    } };
  }
  rebuildHitlag(frames);
  for (let k = 1730; k <= 1741; k++) {
    assert.equal(frames[k].players[3].post.hitlagRemaining, truth[k] ?? 0, `the shielder on ${k}`);
    assert.equal(frames[k].players[2].post.hitlagRemaining, attacker[k] ?? 0, `the attacker on ${k}`);
  }
});

// An attacker's own landing inside his freeze: his 9 on fighter 3 freezes them both 6 on frame 100; on frame 102, his
// freeze running down, his hitbox lands a 10 on fighter 1, freezing her 6 and setting his own to the landing's 6
// (Fighter_procCollResolve). His run, 8 frames, is no freeze a 9 gives, so it is read as restarted where fighter 1,
// hurt and naming him, freezes to its end (src/rebuiltFields.mjs, markRestarts, own-landing). A made-up case, its
// figures the game's formula. Every count read as the game's since the overwrite reading (20 Dec 2026); without it the
// frames before the restart read one above (7, 6 for 6, 5), and exact from the restart on.
test("an attacker's own landing inside his freeze restarts it", () => {
  const bit = 0x20 * 2 ** 24;
  const attacker = { 100: 6, 101: 5, 102: 6, 103: 5, 104: 4, 105: 3, 106: 2, 107: 1 };
  const first = { 100: 6, 101: 5, 102: 4, 103: 3, 104: 2, 105: 1 };
  const second = { 102: 6, 103: 5, 104: 4, 105: 3, 106: 2, 107: 1 };
  const frames = {};
  for (let k = 97; k <= 110; k++) {
    const post = (state, frozen, percent, character, lastHitBy) => ({ actionStateId: state, stateFlags: frozen ? bit : 0, percent, internalCharacterId: character, lastHitBy });
    frames[k] = { frame: k, players: {
      0: { post: post(14, false, 30, 9, 6) },
      1: { post: post(k >= 102 ? 75 : 14, second[k] > 0, k >= 102 ? 50 : 40, 21, k >= 102 ? 2 : 6) },
      2: { post: post(64, attacker[k] > 0, 70, 2, 6) },
      3: { post: post(k >= 100 ? 75 : 14, first[k] > 0, k >= 100 ? 29 : 20, 22, k >= 100 ? 2 : 6) },
    } };
  }
  const copy = structuredClone(frames);
  rebuildHitlag(frames);
  for (let k = 97; k <= 110; k++) {
    assert.equal(frames[k].players[2].post.hitlagRemaining, attacker[k] ?? 0, `the attacker on ${k}`);
    assert.equal(frames[k].players[1].post.hitlagRemaining, second[k] ?? 0, `fighter 1 on ${k}`);
    assert.equal(frames[k].players[3].post.hitlagRemaining, first[k] ?? 0, `fighter 3 on ${k}`);
  }
  process.env.SDS_NO_REBUILD_OVERWRITE = "1";
  try {
    rebuildHitlag(copy);
    assert.equal(copy[100].players[2].post.hitlagRemaining, 7);
    assert.equal(copy[102].players[2].post.hitlagRemaining, 6);
  } finally { delete process.env.SDS_NO_REBUILD_OVERWRITE; }
});

// Three hand-overs a pre-3.6 replay must be read for (src/rebuiltFields.mjs; OUTSTANDING.md 7a, "The rebuilt owner's
// pickups, cape turns and PK Thunder trails — built"), on made-up frames shaped as the replays recorded them: a Young
// Link's bomb (59) dropped (state 3) and picked up from the ground by a Captain Falcon in LightGet (92) though the Young
// Link stands nearer (as at D:/Slippi/2026-10 20261014T162939 f2700); a second bomb falling straight down turned upward
// by a Mario's aerial cape (346), its x velocity 0 (as at 20261014T152110 f546); and a Ness's PK Thunder trail (70)
// listed a frame after its head (69) is gone, owned by nobody. Each switch gives the old reading back.
test("a pickup, a cape's vertical turn and a headless PK Thunder trail hand an item over as the game does", () => {
  const build = () => {
    const frames = {};
    for (let k = 10; k <= 14; k++) {
      const post = (x, state) => ({ positionX: x, positionY: 0, actionStateId: state });
      frames[k] = {
        frame: k,
        players: { 0: { post: post(0, 14) }, 1: { post: post(12, k >= 12 ? 92 : 14) }, 2: { post: post(60, 346) }, 3: { post: post(-60, 14) } },
        items: [
          { spawnId: 1, typeId: 59, state: k >= 12 ? 0 : 3, positionX: 6, positionY: 0, velocityX: 0, velocityY: 0 },
          { spawnId: 2, typeId: 59, state: 3, positionX: 60, positionY: 10, velocityX: 0, velocityY: k >= 12 ? 0.2 : -0.15 },
          ...(k <= 12 ? [{ spawnId: 3, typeId: 69, state: 0, positionX: -50, positionY: 0, velocityX: 1, velocityY: 0 }] : []),
          { spawnId: 4, typeId: 70, state: 0, positionX: -55, positionY: 0, velocityX: 1, velocityY: 0 },
        ],
      };
    }
    return frames;
  };
  const players = [{ playerIndex: 0, characterId: 21 }, { playerIndex: 1, characterId: 0 }, { playerIndex: 2, characterId: 8 }, { playerIndex: 3, characterId: 11 }];
  const owner = (frames, k, id) => frames[k].items.find((it) => it.spawnId === id).owner;
  const read = rebuildItemOwners(build(), players);
  assert.equal(owner(read, 11, 1), 0, "the dropped bomb still the Young Link's");
  assert.equal(owner(read, 14, 1), 1, "the bomb picked up by the Captain Falcon");
  assert.equal(owner(read, 11, 2), 0, "the falling bomb the Young Link's");
  assert.equal(owner(read, 14, 2), 2, "the bomb turned up by the Mario's cape");
  assert.equal(owner(read, 12, 4), 3, "the trail beside its head the Ness's");
  assert.equal(owner(read, 13, 4), -1, "the trail with no head nobody's");
  const off = (name, check) => {
    process.env[name] = "1";
    try { check(rebuildItemOwners(build(), players)); } finally { delete process.env[name]; }
  };
  off("SDS_NO_REBUILD_PICKUP_STATE", (f) => assert.equal(owner(f, 14, 1), 0));
  off("SDS_NO_REBUILD_VERTICAL_REFLECT", (f) => assert.equal(owner(f, 14, 2), 0));
  off("SDS_NO_REBUILD_PKT_TRAIL", (f) => assert.equal(owner(f, 13, 4), 3));
});

// Every PK Thunder piece listed as its Ness is hit out of the move into a damage state is nobody's, as at
// D:/Slippi/2026-10 20261029T215414 f2366 (src/rebuiltFields.mjs, pkt-hit-out).
test("a PK Thunder whose Ness is hit out of the move is nobody's", () => {
  const build = () => {
    const frames = {};
    for (let k = 30; k <= 32; k++) {
      frames[k] = {
        frame: k,
        players: { 0: { post: { positionX: 0, positionY: 0, actionStateId: k === 32 ? 86 : 363 } } },
        items: [
          { spawnId: 1, typeId: 69, state: 0, positionX: 20, positionY: 10, velocityX: 1, velocityY: 0 },
          { spawnId: 2, typeId: 70, state: 0, positionX: 15, positionY: 10, velocityX: 1, velocityY: 0 },
        ],
      };
    }
    return frames;
  };
  const players = [{ playerIndex: 0, characterId: 11 }];
  const owner = (frames, k, id) => frames[k].items.find((it) => it.spawnId === id).owner;
  const read = rebuildItemOwners(build(), players);
  assert.equal(owner(read, 31, 1), 0);
  assert.equal(owner(read, 32, 1), -1, "the head as the Ness is hit");
  assert.equal(owner(read, 32, 2), -1, "the trail as the Ness is hit");
  process.env.SDS_NO_REBUILD_PKT_HIT_OUT = "1";
  try { assert.equal(owner(rebuildItemOwners(build(), players), 32, 1), 0); } finally { delete process.env.SDS_NO_REBUILD_PKT_HIT_OUT; }
});

// A Pikachu's ground jolt (90), listed with no velocity, handed to a Falco whose shine enters its Hit (361 to 362) beside
// it, as at D:/Slippi/2026-10 20261029T230055 f2894 (src/rebuiltFields.mjs, still-reflect; OUTSTANDING.md 7a, "A
// ground jolt reflected and a PK Thunder hit out — built"); the air jolt (89) beside it, also still, stays the Pikachu's.
test("a ground jolt with no velocity goes to the shine that enters its Hit beside it", () => {
  const build = () => {
    const frames = {};
    for (let k = 20; k <= 24; k++) {
      frames[k] = {
        frame: k,
        players: { 0: { post: { positionX: -85, positionY: 0, actionStateId: k >= 22 ? 362 : 361 } }, 1: { post: { positionX: 30, positionY: 0, actionStateId: 341 } } },
        items: [
          { spawnId: 1, typeId: 90, state: 0, positionX: -70, positionY: 0, velocityX: 0, velocityY: 0 },
          { spawnId: 2, typeId: 89, state: 1, positionX: -72, positionY: 0, velocityX: 0, velocityY: 0 },
        ],
      };
    }
    return frames;
  };
  const players = [{ playerIndex: 0, characterId: 20 }, { playerIndex: 1, characterId: 13 }];
  const owner = (frames, k, id) => frames[k].items.find((it) => it.spawnId === id).owner;
  const read = rebuildItemOwners(build(), players);
  assert.equal(owner(read, 21, 1), 1, "the jolt the Pikachu's before the shine's Hit");
  assert.equal(owner(read, 22, 1), 0, "the jolt the Falco's as the shine enters its Hit");
  assert.equal(owner(read, 24, 2), 1, "the air jolt still the Pikachu's");
  process.env.SDS_NO_REBUILD_STILL_REFLECT = "1";
  try { assert.equal(owner(rebuildItemOwners(build(), players), 22, 1), 1); } finally { delete process.env.SDS_NO_REBUILD_STILL_REFLECT; }
});

// Three readings of a maker on an item's first listing (src/rebuiltFields.mjs; OUTSTANDING.md 7a, "A PK Fire pillar
// owned by its bolt's owner — built"), on made-up frames: a PK Fire pillar (67) first listed nearer another Ness than the
// one whose bolt (66) it grew from, the bolt's owner taking it (as at D:/Slippi/doubles 20250412T210003 f5153); a Falco's
// Blaster shot (55, state 0) first listed nearer the Falco whose Loop (345) is not at its shot frame, the one at 8 taking
// it (as at 20260712T171527 f-16); and a turnip (99) going into the hand of a Peach in LightGet (92) 27 away though a
// Marth stands nearer (as at 20260629T220158 f46). Each switch gives the old reading back.
test("a pillar takes its bolt's owner, a Blaster shot its shot frame's Falco, a pickup reaches 30", () => {
  const build = () => {
    const frames = {};
    for (let k = 10; k <= 13; k++) {
      const post = (x, state, counter = 0) => ({ positionX: x, positionY: 0, actionStateId: state, actionStateCounter: counter });
      frames[k] = {
        frame: k,
        players: {
          0: { post: post(0, 14) }, 1: { post: post(100, 14) },
          2: { post: post(-100, 345, k - 4) }, 3: { post: post(-80, 345, k - 7) },
          4: { post: post(-200, k >= 12 ? 92 : 14) }, 5: { post: post(-180, 244) },
        },
        items: [
          ...(k <= 11 ? [{ spawnId: 1, typeId: 66, state: 0, positionX: k === 10 ? 5 : 78, positionY: 0, velocityX: 1, velocityY: 0 }] : []),
          ...(k >= 12 ? [{ spawnId: 2, typeId: 67, state: 0, positionX: 80, positionY: 0, velocityX: 0, velocityY: 0 }] : []),
          ...(k >= 12 ? [{ spawnId: 3, typeId: 55, state: 0, positionX: -82, positionY: 0, velocityX: -5, velocityY: 0 }] : []),
          { spawnId: 4, typeId: 99, state: k >= 12 ? 4 : 1, positionX: -173, positionY: 0, velocityX: 0, velocityY: 0 },
        ],
      };
    }
    return frames;
  };
  const players = [0, 1].map((i) => ({ playerIndex: i, characterId: 11 }))
    .concat([2, 3].map((i) => ({ playerIndex: i, characterId: 20 })), [{ playerIndex: 4, characterId: 12 }, { playerIndex: 5, characterId: 9 }]);
  const owner = (frames, k, id) => frames[k].items.find((it) => it.spawnId === id).owner;
  const read = rebuildItemOwners(build(), players);
  assert.equal(owner(read, 11, 1), 0, "the bolt the first Ness's");
  assert.equal(owner(read, 12, 2), 0, "the pillar its bolt's Ness's");
  assert.equal(owner(read, 12, 3), 2, "the shot the Falco's at his shot frame");
  assert.equal(owner(read, 13, 4), 4, "the turnip the Peach's");
  const off = (name, check) => {
    process.env[name] = "1";
    try { check(rebuildItemOwners(build(), players)); } finally { delete process.env[name]; }
  };
  off("SDS_NO_REBUILD_PILLAR_BOLT", (f) => assert.equal(owner(f, 12, 2), 1));
  off("SDS_NO_REBUILD_SHOT_FRAME", (f) => assert.equal(owner(f, 12, 3), 3));
  off("SDS_NO_REBUILD_PICKUP_30", (f) => assert.equal(owner(f, 13, 4), 5));
});

// A hit restarting a freeze begun the frame before (src/rebuiltFields.mjs, markRestarts, hurt-fit; OUTSTANDING.md 7a, "A
// hit that restarts a freeze begun the frame before — built"): a fighter hurt for 16 (frozen 8) and on the next frame for
// 6.5 (frozen 5), his run of 6 frames no freeze a 16 gives and its last 5 exactly the 6.5's, as at D:/Slippi/doubles
// 20260629T191232 f5302-5303. A made-up case, its figures the game's formula. Read as the game's 8, 5 since the overwrite
// reading (20 Dec 2026); without it the restart reads as the count not falling into it (5, 5), and with hurt-fit's switch
// too the plain countdown (6, 5).
test("a hit restarting a freeze begun the frame before reads as a fresh freeze", () => {
  const bit = 0x20 * 2 ** 24;
  const frozen = { 10: 8, 11: 5, 12: 4, 13: 3, 14: 2, 15: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 18; k++) {
      const post = (state, on, percent, lastHitBy) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: 2, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(k >= 10 ? 88 : 14, frozen[k] > 0, k >= 11 ? 31.5 : k >= 10 ? 25 : 9, k >= 10 ? 1 : 6) },
        1: { post: post(14, false, 40, 6) },
      } };
    }
    return frames;
  };
  const read = rebuildHitlag(build());
  for (let k = 7; k <= 18; k++) assert.equal(read[k].players[0].post.hitlagRemaining, frozen[k] ?? 0, `on ${k}`);
  process.env.SDS_NO_REBUILD_OVERWRITE = "1";
  try {
    assert.equal(rebuildHitlag(build())[10].players[0].post.hitlagRemaining, 5);
    process.env.SDS_NO_REBUILD_HURT_FIT = "1";
    const plain = rebuildHitlag(build());
    assert.equal(plain[10].players[0].post.hitlagRemaining, 6);
    assert.equal(plain[11].players[0].post.hitlagRemaining, 5);
  } finally { delete process.env.SDS_NO_REBUILD_HURT_FIT; delete process.env.SDS_NO_REBUILD_OVERWRITE; }
});

// A thrown body's landing restarting its flyer's freeze (src/rebuiltFields.mjs, markRestarts, flyer-body; OUTSTANDING.md
// 7a, "A thrown body's landing restarts its flyer's rebuilt freeze — built"): fighter 1, thrown by fighter 0 for 10 (frozen
// 6) and flying in DamageFly (88), lands her body on fighter 2 two frames on, hurting him 6 (frozen 5) and naming fighter
// 0, as a thrown body's hit is logged to its thrower; the landing sets her freeze to its own 5. Her run of 7 frames is no
// freeze a 10 gives, so it is read as restarted where fighter 2's freeze, ending with hers, begins (as at D:/Slippi/doubles
// 20250414T232531 f1861). A made-up case, its figures the game's formula; its switch gives the plain countdown back.
test("a thrown body's landing restarts its flyer's freeze", () => {
  const bit = 0x20 * 2 ** 24;
  const flyer = { 10: 6, 11: 5, 12: 5, 13: 4, 14: 3, 15: 2, 16: 1 };
  const struck = { 12: 5, 13: 4, 14: 3, 15: 2, 16: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 19; k++) {
      const post = (state, on, percent, lastHitBy) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: 2, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(14, false, 40, 6) },
        1: { post: post(k >= 10 ? 88 : 14, flyer[k] > 0, k >= 10 ? 30 : 20, k >= 10 ? 0 : 6) },
        2: { post: post(k >= 12 ? 75 : 14, struck[k] > 0, k >= 12 ? 56 : 50, k >= 12 ? 0 : 6) },
        3: { post: post(14, false, 0, 6) },
      } };
    }
    return frames;
  };
  const read = rebuildHitlag(build());
  for (let k = 7; k <= 19; k++) {
    assert.equal(read[k].players[1].post.hitlagRemaining, flyer[k] ?? 0, `the flyer on ${k}`);
    assert.equal(read[k].players[2].post.hitlagRemaining, struck[k] ?? 0, `the struck fighter on ${k}`);
  }
  process.env.SDS_NO_REBUILD_FLYER_BODY = "1";
  try {
    const plain = rebuildHitlag(build());
    assert.equal(plain[10].players[1].post.hitlagRemaining, 7);
    assert.equal(plain[11].players[1].post.hitlagRemaining, 6);
  } finally { delete process.env.SDS_NO_REBUILD_FLYER_BODY; }
});

// A run restarted twice, its struck fighter's freeze itself merged (src/rebuiltFields.mjs, markRestarts, nested and
// flyer-in-run; OUTSTANDING.md 7a, "A run restarted twice, read again before its restart — built"): fighter 1, hit for 10
// in a throw (frozen 6), is released the next frame for 9 (frozen 6 afresh, the release overwriting) into DamageFly, and
// six frames on lands her body on fighter 2 (frozen 5), whose own freeze from a hit of 4 four frames before runs into it,
// so his run is not fresh there (as at D:/Slippi/doubles 20260713T141413 f1301-1313). A made-up case, its figures the
// game's formula. Both restarts read as fresh freezes; each switch loses its own, the overwrite reading off beside it,
// which lowers the frame before the release's restart on its own (20 Dec 2026). The release's segment, begun a frame
// after Thrown, is left to the reading before by throw-shot, so frames 11-16 read 10 down to 5, not the game's 6 to 1.
test("a run restarted twice reads both restarts", () => {
  const bit = 0x20 * 2 ** 24;
  const flyer = { 10: 6, 11: 6, 12: 5, 13: 4, 14: 3, 15: 2, 16: 1, 17: 5, 18: 4, 19: 3, 20: 2, 21: 1 };
  const struck = { 13: 4, 14: 3, 15: 2, 16: 1, 17: 5, 18: 4, 19: 3, 20: 2, 21: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 24; k++) {
      const post = (state, on, percent, lastHitBy) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: 2, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(k >= 10 ? 219 : 14, false, 40, 6) },
        1: { post: post(k >= 11 ? 88 : k >= 10 ? 239 : 14, flyer[k] > 0, k >= 11 ? 39 : k >= 10 ? 30 : 20, k >= 10 ? 0 : 6) },
        2: { post: post(k >= 13 ? 75 : 14, struck[k] > 0, k >= 17 ? 60 : k >= 13 ? 54 : 50, k >= 17 ? 0 : k >= 13 ? 3 : 6) },
        3: { post: post(14, false, 0, 6) },
      } };
    }
    return frames;
  };
  const fresh = (read, k) => read[k].players[1].post.hitlagRemaining >= read[k - 1].players[1].post.hitlagRemaining;
  const read = rebuildHitlag(build());
  assert.ok(fresh(read, 11), "the release's restart");
  assert.ok(fresh(read, 17), "the body's restart");
  for (const [name, k] of [["SDS_NO_REBUILD_NESTED", 11], ["SDS_NO_REBUILD_FLYER_IN_RUN", 17]]) {
    process.env[name] = "1";
    process.env.SDS_NO_REBUILD_OVERWRITE = "1";
    try { assert.ok(!fresh(rebuildHitlag(build()), k), `${name} on ${k}`); } finally { delete process.env[name]; delete process.env.SDS_NO_REBUILD_OVERWRITE; }
  }
});

// The counts before a restart read as the first hit's own freeze counting down, which the later hit overwrites
// (src/rebuiltFields.mjs, markRestarts, overwrite and throw-shot; OUTSTANDING.md 7a, "The counts before a restart, read
// as the first hit's freeze — built"): fighter 1, hit for 14 (frozen 7) and four frames on for 16 (frozen 8 afresh);
// fighter 2, hit by fighter 0's up throw's shots -- a Falco's, electric, 1.82 freezing 4 -- on 10 and again on 12, as at
// D:/Slippi/doubles 20260718T141444 f372. A made-up case, its figures the game's formula. Each switch loses its own.
test("the counts before a restart are the first hit's freeze, a throw's shot electric", () => {
  const bit = 0x20 * 2 ** 24;
  const plain = { 10: 7, 11: 6, 12: 5, 13: 4, 14: 8, 15: 7, 16: 6, 17: 5, 18: 4, 19: 3, 20: 2, 21: 1 };
  const shot = { 10: 4, 11: 3, 12: 4, 13: 3, 14: 2, 15: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 24; k++) {
      const post = (state, on, percent, lastHitBy, character = 2) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: character, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(k >= 9 && k <= 20 ? 221 : 14, false, 40, 6, 22) },
        1: { post: post(k >= 10 ? 75 : 14, plain[k] > 0, k >= 14 ? 60 : k >= 10 ? 44 : 30, k >= 10 ? 3 : 6) },
        2: { post: post(k >= 10 ? 83 : 14, shot[k] > 0, k >= 12 ? 23.64 : k >= 10 ? 21.82 : 20, k >= 10 ? 0 : 6, 1) },
        3: { post: post(14, false, 0, 6) },
      } };
    }
    return frames;
  };
  const read = rebuildHitlag(build());
  for (let k = 7; k <= 24; k++) {
    assert.equal(read[k].players[1].post.hitlagRemaining, plain[k] ?? 0, `the plain hit on ${k}`);
    assert.equal(read[k].players[2].post.hitlagRemaining, shot[k] ?? 0, `the throw's shot on ${k}`);
  }
  process.env.SDS_NO_REBUILD_THROW_SHOT = "1";
  try { assert.equal(rebuildHitlag(build())[10].players[2].post.hitlagRemaining, 3); } finally { delete process.env.SDS_NO_REBUILD_THROW_SHOT; }
  process.env.SDS_NO_REBUILD_OVERWRITE = "1";
  try {
    const old = rebuildHitlag(build());
    assert.notEqual(old[10].players[1].post.hitlagRemaining, 7);
    assert.notEqual(old[10].players[2].post.hitlagRemaining, 4);
  } finally { delete process.env.SDS_NO_REBUILD_OVERWRITE; }
});

// A tip inside a freeze restarts it, its half landing as the run ends (src/rebuiltFields.mjs, markRestarts, tip-turn;
// OUTSTANDING.md 7a, "A tip's turn, a flyer's damage and a release's body, rebuilt — built"): fighter 2, hit for 18 by
// fighter 3 (frozen 9), is tipped by fighter 1 as that freeze runs out -- his lastHitBy turning, no damage -- and frozen
// 4 afresh, the half's own, which lands for 4.5 on the frame after (as at D:/Slippi/doubles 20260624T190620 f1216-1229,
// a Rest and a Toad spore's tip). A made-up case, its figures the game's formula; the run's 13 frames fit an electric 9,
// so nothing before tip-turn restarts it, and the counts before the tip read as the run counting down whole, 13 at its
// first frame, not the hit's 9. The switch gives that back.
test("a tip inside a freeze restarts it, its half landing as the run ends", () => {
  const bit = 0x20 * 2 ** 24;
  const tipped = { 10: 9, 11: 8, 12: 7, 13: 6, 14: 5, 15: 4, 16: 3, 17: 2, 18: 1, 19: 4, 20: 3, 21: 2, 22: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 26; k++) {
      const post = (state, on, percent, lastHitBy) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: 2, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(14, false, 40, 6) },
        1: { post: post(14, false, 0, 6) },
        2: { post: post(k >= 10 ? 90 : 14, tipped[k] > 0, k >= 23 ? 76.5 : k >= 10 ? 72 : 54, k >= 19 ? 1 : k >= 10 ? 3 : 6) },
        3: { post: post(14, false, 0, 6) },
      } };
    }
    return frames;
  };
  const read = rebuildHitlag(build());
  for (let k = 7; k <= 26; k++) assert.equal(read[k].players[2].post.hitlagRemaining, tipped[k] ?? 0, `the tipped fighter on ${k}`);
  process.env.SDS_NO_REBUILD_TIP_TURN = "1";
  try { const old = rebuildHitlag(build()); assert.equal(old[10].players[2].post.hitlagRemaining, 13); assert.equal(old[19].players[2].post.hitlagRemaining, 4); } finally { delete process.env.SDS_NO_REBUILD_TIP_TURN; }
});

// A whole damage read a hair short, an attacker landing on a fighter already frozen, a still-thrown fighter's throw hit
// (src/rebuiltFields.mjs, markRestarts: whole-hair, named-d, still-thrown; OUTSTANDING.md 7a, "A tip's turn, a flyer's
// damage and a release's body, rebuilt — built"). Made-up cases, their figures the game's formula.
// Fighter 2, at 8.19 in float, is hit for 15 by fighter 3 -- the float sum reads back 14.999999 -- and frozen 8, then
// tipped by fighter 1 three frames on, frozen 4 afresh, the half's 3.73 landing as that runs out (as at D:/Slippi/doubles
// 20250413T185724 f2171-2178): the counts before the tip are 15's freeze, 8, 7, 6, not 14's 7, 6, 5.
test("a hair-short whole damage, a landing on a frozen fighter and a still-thrown hit read as the game wrote them", () => {
  const bit = 0x20 * 2 ** 24;
  const f = Math.fround, p0 = f(8.19), p1 = f(p0 + 15), p2 = f(p1 + 3.73);
  const want = { 10: 8, 11: 7, 12: 6, 13: 4, 14: 3, 15: 2, 16: 1 }, lander = { 10: 8, 11: 7, 12: 6, 13: 5, 14: 4, 15: 3, 16: 2, 17: 1 };
  const build = () => {
    const frames = {};
    for (let k = 7; k <= 20; k++) {
      const post = (state, on, percent, lastHitBy) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: 2, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(14, false, 40, 6) },
        1: { post: post(14, false, 0, 6) },
        2: { post: post(k >= 10 ? 85 : 14, want[k] > 0, k >= 17 ? p2 : k >= 10 ? p1 : p0, k >= 13 ? 1 : k >= 10 ? 3 : 6) },
        3: { post: post(14, lander[k] > 0, 0, 6) },
      } };
    }
    return frames;
  };
  const read = rebuildHitlag(build());
  for (let k = 7; k <= 20; k++) assert.equal(read[k].players[2].post.hitlagRemaining, want[k] ?? 0, `the hit fighter on ${k}`);
  process.env.SDS_NO_REBUILD_WHOLE_HAIR = "1";
  try { assert.equal(rebuildHitlag(build())[10].players[2].post.hitlagRemaining, 7); } finally { delete process.env.SDS_NO_REBUILD_WHOLE_HAIR; }

  // Fighter 2, frozen 3 by a throw's 2 while still in ThrownLw (240) and let go two frames on, freezes on through the
  // release, 3, 2, 1, and is hit for 20 by fighter 1 the frame after, frozen 9; fighter 1, who landed 14 on fighter 0
  // there, already frozen, is frozen 7 and then 9 as his 20 lands (as at D:/Slippi/doubles 20250428T185730 f3784-3795).
  const thrownRun = { 10: 3, 11: 2, 12: 1 }, marthRun = { 12: 7 };
  for (let k = 13; k <= 21; k++) thrownRun[k] = marthRun[k] = 22 - k;
  const build2 = () => {
    const frames = {};
    for (let k = 7; k <= 24; k++) {
      const post = (state, on, percent, lastHitBy, id = 2) => ({ actionStateId: state, stateFlags: on ? bit : 0, percent, internalCharacterId: id, lastHitBy });
      frames[k] = { frame: k, players: {
        0: { post: post(k >= 12 ? 87 : 220, (k >= 10 && k <= 11) || (k >= 12 && k <= 18), k >= 12 ? 51.5 : 37.5, k >= 12 ? 1 : 6, 15) },
        1: { post: post(60, marthRun[k] > 0, 30, 6, 18) },
        2: { post: post(k >= 12 ? 88 : 240, thrownRun[k] > 0, k >= 13 ? 92 : k >= 12 ? 72 : k >= 10 ? 69 : 67, k >= 13 ? 1 : k >= 12 ? 0 : 6, 25) },
        3: { post: post(14, false, 0, 6) },
      } };
    }
    return frames;
  };
  const read2 = rebuildHitlag(build2());
  for (let k = 7; k <= 24; k++) {
    assert.equal(read2[k].players[2].post.hitlagRemaining, thrownRun[k] ?? 0, `the thrown fighter on ${k}`);
    assert.equal(read2[k].players[1].post.hitlagRemaining, marthRun[k] ?? 0, `the lander on ${k}`);
  }
  process.env.SDS_NO_REBUILD_STILL_THROWN = "1";
  try { assert.notEqual(rebuildHitlag(build2())[12].players[2].post.hitlagRemaining, 1); } finally { delete process.env.SDS_NO_REBUILD_STILL_THROWN; }
  process.env.SDS_NO_REBUILD_NAMED_D = "1";
  try { assert.notEqual(rebuildHitlag(build2())[12].players[1].post.hitlagRemaining, 7); } finally { delete process.env.SDS_NO_REBUILD_NAMED_D; }
});

// A common item a Peach pulls is hers (src/rebuiltFields.mjs, pull-common; OUTSTANDING.md 7a, "A Peach's pulled item
// owned by her, rebuilt — built"), on made-up frames shaped as D:/Slippi/doubles recorded them: a Mr. Saturn (7) and a
// Beam Sword (12) first listed as she stands in her pull (352), the Mr. Saturn thrown (5), landed (1), nobody's, and
// picked up into a Mario's hand (4) in LightGet (92); and a Bob-omb (6) first listed with no Peach pulling, left with no
// owner. The switch gives the old reading back, every common item without one.
test("a Peach's pulled item is hers, a landed Mr. Saturn nobody's until it is picked up", () => {
  const build = () => {
    const frames = {};
    for (let k = 10; k <= 16; k++) {
      const post = (x, state) => ({ positionX: x, positionY: 0, actionStateId: state });
      const saturn = k <= 12 ? 4 : k === 13 ? 5 : k === 14 ? 1 : 4;
      frames[k] = {
        frame: k,
        players: { 0: { post: post(0, k <= 11 ? 352 : 14) }, 1: { post: post(40, k >= 15 ? 92 : 14) }, 2: { post: post(-60, 14) } },
        items: [
          ...(k >= 11 ? [{ spawnId: 1, typeId: 7, state: saturn, positionX: k >= 14 ? 40 : 2, positionY: 0, velocityX: 0, velocityY: 0 }] : []),
          ...(k >= 11 ? [{ spawnId: 2, typeId: 12, state: 2, positionX: -2, positionY: 0, velocityX: 0, velocityY: 0 }] : []),
          ...(k >= 13 ? [{ spawnId: 3, typeId: 6, state: 0, positionX: -60, positionY: 0, velocityX: 0, velocityY: 0 }] : []),
        ],
      };
    }
    return frames;
  };
  const players = [{ playerIndex: 0, characterId: 12 }, { playerIndex: 1, characterId: 8 }, { playerIndex: 2, characterId: 2 }];
  const owner = (frames, k, id) => frames[k].items.find((it) => it.spawnId === id).owner;
  const read = rebuildItemOwners(build(), players);
  assert.equal(owner(read, 11, 1), 0, "the pulled Mr. Saturn the Peach's");
  assert.equal(owner(read, 13, 1), 0, "thrown, still hers");
  assert.equal(owner(read, 14, 1), -1, "landed, nobody's");
  assert.equal(owner(read, 15, 1), 1, "picked up by the Mario");
  assert.equal(owner(read, 16, 2), 0, "the pulled Beam Sword the Peach's");
  assert.equal(owner(read, 16, 3), undefined, "a Bob-omb nobody pulled, no owner");
  process.env.SDS_NO_REBUILD_PULL_COMMON = "1";
  try {
    const off = rebuildItemOwners(build(), players);
    assert.equal(owner(off, 11, 1), undefined);
    assert.equal(owner(off, 16, 2), undefined);
  } finally { delete process.env.SDS_NO_REBUILD_PULL_COMMON; }
});

// Six readings of a freeze rebuilt, read off the stripped arms' blind losses (src/rebuiltFields.mjs, markRestarts:
// own-fit, two-landers, throw-shooter, cut-release, always-electric, held-shock, shot-alone; OUTSTANDING.md 7a, "A
// Peach's pulled item owned by her, rebuilt — built"). Made-up cases shaped as the replays named in each reading's
// comment recorded them, their figures the game's formula; every frame checked, each switch giving its old reading back.
// A scene: for each slot its internal character id and, by frame, its state, percent, lastHitBy and recorded freeze, and
// where given whether it holds somebody (the holding bit, flag byte 3's 0x04), its x (and y) and its hurtbox state, and its
// state's counter.
function scene(from, to, slots) {
  const bit = 0x20 * 2 ** 24;
  return () => {
    const frames = {};
    for (let k = from; k <= to; k++) {
      frames[k] = { frame: k, players: {} };
      for (const [i, s] of Object.entries(slots)) frames[k].players[i] = { post: { actionStateId: s.st(k), percent: s.pct(k), lastHitBy: s.by(k), internalCharacterId: s.id, stateFlags: (s.hl[k] > 0 ? bit : 0) + (s.hold?.(k) ? 0x04 * 2 ** 16 : 0), ...(s.crouch?.(k) ? { crouchedAtHit: true } : {}), ...(s.x ? { positionX: s.x(k), positionY: s.y ? s.y(k) : 0 } : {}), ...(s.cnt ? { actionStateCounter: s.cnt(k) } : {}), ...(s.inv ? { hurtboxCollisionState: s.inv(k) } : {}) } };
    }
    return frames;
  };
}
const run = (from, ...counts) => Object.fromEntries(counts.map((n, j) => [from + j, n]));
const countdown = (from, n) => run(from, ...Array.from({ length: n }, (_, j) => n - j));
function checkScene(build, slot, want, switches) {
  const read = rebuildHitlag(build());
  for (const k of Object.keys(read)) assert.equal(read[k].players[slot].post.hitlagRemaining, want[k] ?? 0, `slot ${slot} on ${k}`);
  for (const [name, k, old] of switches) {
    const names = name.split(","); // several switches at once, where a later reading reads the case too
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}
const at = (pairs, dflt) => (k) => { let v = dflt; for (const [from, x] of pairs) if (k >= from) v = x; return v; };

test("a second landing, two landers, a released captive, a held fighter's pummel and a throw's shots refreeze as the game does", () => {
  // own-fit (as at D:/Slippi/doubles 20260730T153231 f7300-7310): fighter 1 lands 14 on fighter 2 and, four frames on,
  // 14 on fighter 3, who is frozen again by fighter 0 as that 7 runs out; fighter 1's 11-frame run is 7, 6, 5, 4 and 7 down.
  checkScene(scene(7, 28, {
    0: { id: 2, st: () => 14, pct: () => 30, by: () => 6, hl: countdown(21, 4) },
    1: { id: 2, st: () => 14, pct: () => 10, by: () => 6, hl: { ...countdown(10, 4 + 7), ...run(10, 7, 6, 5, 4), ...countdown(14, 7) } },
    2: { id: 2, st: () => 14, pct: at([[0, 11], [10, 25]]), by: at([[0, 6], [10, 1]]), hl: countdown(10, 7) },
    3: { id: 2, st: () => 14, pct: at([[0, 70], [14, 84], [21, 89]]), by: at([[0, 6], [14, 1], [21, 0]]), hl: { ...countdown(14, 7), ...countdown(21, 4) } },
  }), 1, { ...run(10, 7, 6, 5, 4), ...countdown(14, 7) }, [["SDS_NO_REBUILD_OWN_FIT,SDS_NO_REBUILD_LANDING_UNFRESH", 10, 11]]);

  // two-landers and throw-shooter (as at 20260709T193835 f1802-1813): two Foxes in an up aerial (68) land 17.85 between
  // them on fighter 0, frozen 7 -- the landers 7 and 4 -- and fighter 2 lands 11.57 as that runs out, frozen 6.
  const p = Math.fround(53.15), q = Math.fround(p + 17.85), r = Math.fround(q + 11.57);
  checkScene(scene(7, 24, {
    0: { id: 15, st: () => 90, pct: at([[0, p], [10, q], [16, r]]), by: at([[0, 6], [10, 1], [16, 2]]), hl: { ...countdown(10, 6), ...countdown(16, 6), 10: 7, 11: 6, 12: 5, 13: 4, 14: 3, 15: 2 } },
    1: { id: 1, st: () => 68, pct: () => 54, by: () => 3, hl: countdown(10, 7) },
    2: { id: 1, st: () => 68, pct: () => 67, by: () => 6, hl: { ...countdown(10, 4), ...countdown(16, 6) } },
    3: { id: 1, st: () => 14, pct: () => 96, by: () => 6, hl: {} },
  }), 0, { ...run(10, 7, 6, 5, 4, 3, 2), ...countdown(16, 6) }, [["SDS_NO_REBUILD_THROW_SHOOTER", 10, 12], ["SDS_NO_REBUILD_TWO_LANDERS", 10, 8]]);

  // cut-release and always-electric (as at 20260714T210809 f5766-5782): a Ganondorf's Flame Choke (355) lands its
  // electric 1 on the Jigglypuff he holds (275), frozen 4, twice; a Fox's aerial knocks him into 88 two frames into the
  // second, letting her go with 6 and no freeze of its own, and lands 15 on her the frame after, frozen 8.
  checkScene(scene(7, 30, {
    0: { id: 25, hold: (k) => k < 18, st: at([[0, 355], [18, 88]]), pct: at([[0, 43], [18, 58]]), by: at([[0, 6], [18, 2]]), hl: { ...countdown(10, 3), 16: 3, 17: 2, ...countdown(18, 8) } },
    1: { id: 18, st: () => 14, pct: () => 112, by: () => 3, hl: {} },
    2: { id: 1, st: () => 60, pct: () => 57, by: () => 6, hl: { 18: 8, ...countdown(19, 8) } },
    3: { id: 15, st: at([[0, 275], [18, 88], [19, 87]]), pct: at([[0, 26.83], [10, 27.83], [16, 28.74], [18, 34.74], [19, 49.74]]), by: at([[0, 6], [10, 0], [19, 2]]), hl: { ...countdown(10, 4), 16: 4, 17: 3, 18: 2, ...countdown(19, 8) } },
  }), 3, { ...countdown(10, 4), 16: 4, 17: 3, 18: 2, ...countdown(19, 8) }, [["SDS_NO_REBUILD_CUT_RELEASE", 18, 7], ["SDS_NO_REBUILD_ALWAYS_SHOCK", 16, 3]]);

  // held-shock (as at 20260715T162717 f1870-1873): a Jigglypuff's pummel (217) lands 2.28 on the Captain Falcon she
  // holds (227), frozen 3, his lastHitBy left at 6; a Fox hits her a frame on and the transfer lands on him, frozen 3.
  checkScene(scene(7, 16, {
    0: { id: 7, st: () => 347, pct: () => 0, by: () => 3, hl: {} },
    1: { id: 2, st: at([[0, 227], [10, 228], [11, 88]]), pct: at([[0, 48], [10, 50.28], [11, 57.74]]), by: at([[0, 6], [11, 3]]), hl: { 10: 3, ...countdown(11, 3) } },
    2: { id: 15, st: at([[0, 217], [11, 76]]), pct: at([[0, 11], [11, 12.94]]), by: at([[0, 6], [11, 3]]), hl: { 10: 3, ...countdown(11, 3) } },
    3: { id: 1, st: () => 69, pct: () => 0, by: () => 6, hl: countdown(11, 3) },
  }), 1, { 10: 3, ...countdown(11, 3) }, [["SDS_NO_REBUILD_HELD_SHOCK", 10, 4]]);

  // shot-alone (as at 20260722T104617 f10191-10196): a Falco's down throw (222) lands its electric shots on a bystander,
  // 1.82 frozen 4, two frames on 4.82 frozen 6, three frames on 1.82 frozen 4; nobody else frozen by them.
  checkScene(scene(7, 22, {
    0: { id: 22, st: () => 222, pct: () => 0, by: () => 6, hl: {} },
    1: { id: 18, st: () => 242, pct: () => 47, by: () => 6, hl: {} },
    2: { id: 18, st: () => 80, pct: at([[0, 97.15], [10, 98.97], [12, 103.79], [15, 105.61]]), by: at([[0, 6], [10, 0]]), hl: { 10: 4, 11: 3, ...run(12, 6, 5, 4), ...countdown(15, 4) } },
    3: { id: 9, st: () => 14, pct: () => 51, by: () => 6, hl: {} },
  }), 2, { 10: 4, 11: 3, ...run(12, 6, 5, 4), ...countdown(15, 4) }, [["SDS_NO_REBUILD_SHOT_ALONE", 12, 4]]);
});

test("an undamaged run cut by hurts that chain, and a landing restart a tip's half hides, read as the game wrote them", () => {
  // chain-fit (as at D:/Slippi/2026-10 20261014T160543 f9751-9759): fighter 0 tipped by his own bomb, frozen 3, and its
  // 2.0 landing on him twice, three frames apart, each frozen 3: three countdowns of 3, not one of 9.
  checkScene(scene(7, 22, {
    0: { id: 20, st: () => 90, pct: at([[0, 40], [13, 42], [16, 44]]), by: at([[0, 6], [10, 0]]), hl: { ...countdown(10, 3), ...countdown(13, 3), ...countdown(16, 3) } },
    1: { id: 2, st: () => 14, pct: () => 30, by: () => 6, hl: {} },
  }), 0, { ...countdown(10, 3), ...countdown(13, 3), ...countdown(16, 3) }, [["SDS_NO_REBUILD_CHAIN_FIT", 10, 9]]);

  // landing-first, bounds-cut and tip-landing (as at 20261019T185517 f5951-5958): fighter 1 lands 12 on fighter 2 as a
  // tip turns his record, frozen 4, the tip's; a frame on he lands 12 on fighter 3, frozen 7; the tip's half of 4.5 lands
  // four frames after the tip, frozen 4 as 4 remains -- read restarted at his second landing, not at the half.
  checkScene(scene(7, 20, {
    0: { id: 2, st: () => 14, pct: () => 30, by: () => 6, hl: {} },
    1: { id: 15, st: () => 66, pct: at([[0, 48], [14, 52.5]]), by: at([[0, 6], [10, 3]]), hl: { ...run(10, 4), ...countdown(11, 7) } },
    2: { id: 2, st: () => 88, pct: at([[0, 140], [10, 152]]), by: at([[0, 6], [10, 1]]), hl: countdown(10, 7) },
    3: { id: 2, st: () => 88, pct: at([[0, 50], [11, 62]]), by: at([[0, 6], [11, 1]]), hl: countdown(11, 7) },
  }), 1, { ...run(10, 4), ...countdown(11, 7) }, [["SDS_NO_REBUILD_LANDING_FIRST", 11, 6], ["SDS_NO_REBUILD_BOUNDS_CUT", 11, 6], ["SDS_NO_REBUILD_TIP_LANDING", 10, 7]]);
});

test("a landing on a fighter already frozen, and a clank, restart the lander's freeze", () => {
  // landing-unfresh (as at D:/Slippi/doubles 20260805T201202 f4740-4750): fighter 2's aerial lands 2 on fighter 3, both
  // frozen 3; a frame on fighter 0's down smash lands 13 on fighter 3, frozen 7; two frames on it lands 13 on fighter 2,
  // still frozen from her own landing, restarting his freeze at 7; two frames on fighter 1 lands 9 on her.
  checkScene(scene(7, 24, {
    0: { id: 2, st: () => 64, pct: () => 0, by: () => 6, hl: { ...countdown(10, 2), ...countdown(12, 7) } },
    1: { id: 1, st: () => 65, pct: () => 0, by: () => 6, hl: countdown(14, 6) },
    2: { id: 15, st: at([[0, 69], [12, 88]]), pct: at([[0, 99.5], [12, 112.5], [14, 121.5]]), by: at([[0, 6], [12, 0], [14, 1]]), hl: { ...countdown(9, 3), ...countdown(12, 2), ...countdown(14, 6) } },
    3: { id: 2, st: at([[0, 179], [9, 82], [10, 91]]), pct: at([[0, 135.8], [9, 137.8], [10, 150.8]]), by: at([[0, 6], [9, 2], [10, 0]]), hl: { 9: 3, ...countdown(10, 7) } },
  }), 0, { 10: 7, 11: 6, ...countdown(12, 7) }, [["SDS_NO_REBUILD_LANDING_UNFRESH", 10, 9]]);

  // clank-restart (as at 20221121T215842 f1850-1858): fighter 3's up tilt (56) lands 9 on fighter 0, both frozen 6; four
  // frames on it clanks with fighter 1's up smash (63), which lands 16.5 on fighter 0: both attackers enter ReboundStop
  // (237), fighter 3 frozen 5 afresh.
  checkScene(scene(7, 26, {
    0: { id: 2, st: at([[0, 14], [10, 87], [14, 90]]), pct: at([[0, 61], [10, 70], [14, 86.5]]), by: at([[0, 1], [10, 3], [14, 1]]), hl: { ...run(10, 6, 5, 4, 3), ...countdown(14, 8) } },
    1: { id: 2, st: at([[0, 63], [14, 237]]), pct: () => 39.5, by: () => 6, hl: countdown(14, 8) },
    2: { id: 2, st: () => 90, pct: () => 86.9, by: () => 0, hl: {} },
    3: { id: 9, st: at([[0, 56], [14, 237]]), pct: () => 11.2, by: () => 0, hl: { ...run(10, 6, 5, 4, 3), ...countdown(14, 5) } },
  }), 3, { ...run(10, 6, 5, 4, 3), ...countdown(14, 5) }, [["SDS_NO_REBUILD_CLANK", 10, 9]]);
});

test("a run begun on a crouched fighter counts down the crouched freeze", () => {
  // crouch-start (as at D:/Slippi/doubles 20260716T181506 f5901-5915): fighter 1, in SquatWait, takes 11.4 crouched,
  // frozen 4 (the plain 6 x2/3); a 9.0 lands as that runs out, frozen 6 afresh. Without the crouch the first four read
  // as the plain 6 counting down, overwritten.
  checkScene(scene(8, 22, {
    1: { id: 2, st: at([[0, 40], [10, 79]]), pct: at([[0, 0], [10, 11.4], [14, 20.4]]), by: at([[0, 6], [10, 2], [14, 3]]), crouch: (k) => k === 10, hl: { ...countdown(10, 4), ...countdown(14, 6) } },
    2: { id: 2, st: () => 65, pct: () => 0, by: () => 6, hl: countdown(10, 6) },
    3: { id: 2, st: () => 65, pct: () => 0, by: () => 6, hl: countdown(14, 6) },
  }), "1", { ...countdown(10, 4), ...countdown(14, 6) }, [["SDS_NO_REBUILD_CROUCH_START", 10, 6]]);
});

test("a hit through a shield's freeze restarts it, the counts before it the attacker's", () => {
  // partner-hurt (as at D:/Slippi/2026-10 20261001T185723 f10976-10986): fighter 1's up tilt lands on fighter 2's
  // shield, both frozen 7; four frames on fighter 3 hits her through it for 14, frozen 7 afresh. Without the reading
  // the shield's run, its bit never clearing, reads as one freeze counted down to the hit.
  checkScene(scene(8, 24, {
    1: { id: 2, st: () => 56, pct: () => 20.6, by: () => 6, hl: countdown(10, 7) },
    2: { id: 2, st: at([[0, 179], [10, 181], [14, 90]]), pct: at([[0, 99], [14, 113]]), by: at([[0, 1], [14, 3]]), hl: { ...run(10, 7, 6, 5, 4), ...countdown(14, 7) } },
    3: { id: 2, st: () => 356, pct: () => 40, by: () => 1, hl: countdown(14, 7) },
  }), "2", { ...run(10, 7, 6, 5, 4), ...countdown(14, 7) }, [["SDS_NO_REBUILD_PARTNER_HURT", 10, 11]]);
});

test("a second shield hit restarts the shield's freeze", () => {
  // shield-rehit (as at D:/Slippi/2026-10 20261001T190548 f1775-1784): fighter 3's down aerial lands on fighter 0's
  // shield, both frozen 4; two frames on fighter 1's special lands on it, both frozen 4; four frames on the aerial again,
  // both frozen 4. The attackers' bits clear between hits, the shield's does not.
  checkScene(scene(8, 22, {
    0: { id: 2, st: () => 181, pct: () => 95.9, by: () => 3, x: () => 0, hl: { ...run(10, 4, 3), ...countdown(12, 4), ...countdown(16, 4) } },
    1: { id: 2, st: () => 360, pct: () => 8, by: () => 6, x: () => 10, hl: countdown(12, 4) },
    3: { id: 2, st: () => 69, pct: () => 58, by: () => 2, x: () => -10, hl: { ...countdown(10, 4), ...countdown(16, 4) } },
  }), "0", { ...run(10, 4, 3), ...countdown(12, 4), ...countdown(16, 4) }, [["SDS_NO_REBUILD_SHIELD_REHIT", 10, 10]]);
});

test("a shield hit's attacker landing inside his freeze restarts it", () => {
  // landing-undamaged (as at D:/Slippi/2026-10 20261001T190316 f2494-2510): fighter 0's back aerial lands on fighter 1's
  // shield, both frozen 9; eight frames on, at 2 left, it lands on fighter 3 for 18 -- her freeze the electric 13, his
  // the plain 9 afresh. His bit never clears, so his run reads as one freeze of 17 counted down.
  checkScene(scene(8, 34, {
    0: { id: 2, st: () => 66, pct: () => 40, by: () => 6, hl: { ...run(10, 9, 8, 7, 6, 5, 4, 3, 2), ...countdown(18, 9) } },
    1: { id: 2, st: () => 181, pct: () => 60, by: () => 6, hl: countdown(10, 9) },
    3: { id: 2, st: (k) => (k >= 18 ? 88 : 14), pct: (k) => (k >= 18 ? 68 : 50), by: (k) => (k >= 18 ? 0 : 6), hl: countdown(18, 13) },
  }), "0", { ...run(10, 9, 8, 7, 6, 5, 4, 3, 2), ...countdown(18, 9) }, [["SDS_NO_REBUILD_LANDING_UNDAMAGED", 10, 17]]);
});

test("an attacker's hitbox on an invincible fighter restarts his freeze", () => {
  // inv-refreeze (as at D:/Slippi/2026-10 20261001T192323 f5302-5317): fighter 0's up aerial lands 15 on fighter 1,
  // both frozen 8; as hers runs out it meets fighter 2, respawned and invincible 16 away, and freezes him 8 again. His
  // bit never clears, so his run reads as one freeze of 16 counted down.
  checkScene(scene(8, 30, {
    0: { id: 2, st: () => 68, pct: () => 40, by: () => 6, x: () => 0, inv: () => 0, hl: { ...countdown(10, 8), ...countdown(18, 8) } },
    1: { id: 2, st: (k) => (k >= 10 ? 88 : 14), pct: (k) => (k >= 10 ? 45 : 30), by: (k) => (k >= 10 ? 0 : 6), x: () => 10, inv: () => 0, hl: countdown(10, 8) },
    2: { id: 2, st: () => 14, pct: () => 0, by: () => 6, x: () => 16, inv: () => 1, hl: {} },
  }), "0", { ...countdown(10, 8), ...countdown(18, 8) }, [["SDS_NO_REBUILD_INV_REFREEZE", 10, 16]]);
});

test("an attacker's hit on a Shy Guy restarts his freeze", () => {
  // item-struck (as at D:/Slippi/2026-10 20261001T214141 f534-548): fighter 3's back aerial lands 14 on fighter 0, both
  // frozen 7; five frames on it meets a flying Shy Guy beside him, which turns out of its flight, 1, into 3, and he is
  // frozen 6 afresh. His bit never clears, so his run reads as one freeze of 11 counted down.
  const build = scene(8, 22, {
    0: { id: 2, st: (k) => (k >= 10 ? 77 : 14), pct: (k) => (k >= 10 ? 37 : 23), by: () => 3, x: () => 12, hl: countdown(10, 7) },
    3: { id: 7, st: () => 65, pct: () => 7, by: () => 6, x: () => 0, hl: { ...run(10, 7, 6, 5, 4, 3), ...countdown(15, 6) } },
  });
  const withShyGuy = () => {
    const frames = build();
    for (const f of Object.values(frames)) f.items = [{ typeId: 210, spawnId: 4, state: f.frame >= 15 ? 3 : 1, owner: -1, positionX: 3, positionY: 7 }];
    return frames;
  };
  checkScene(withShyGuy, "3", { ...run(10, 7, 6, 5, 4, 3), ...countdown(15, 6) }, [["SDS_NO_REBUILD_ITEM_STRUCK", 10, 11]]);
});

test("a Sheik's needles gone on a shield restart its freeze", () => {
  // needle-gone (as at D:/Slippi/2026-10 20261029T222050 f7892-7910, a shield chain of needles): fighter 0 shields,
  // 181, and a needle of fighter 1's meets it and is gone, freezing him 4; three frames on a second needle is gone on
  // it and freezes him 4 afresh. His bit never clears, so his run reads as one freeze of 7 counted down.
  const build = scene(8, 20, {
    0: { id: 3, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: { ...run(10, 4, 3, 2), ...countdown(13, 4) } },
    1: { id: 19, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withNeedles = () => {
    const frames = build();
    for (const f of Object.values(frames)) f.items = [
      ...(f.frame <= 9 ? [{ typeId: 79, spawnId: 1, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
      ...(f.frame <= 12 ? [{ typeId: 79, spawnId: 2, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
    ];
    return frames;
  };
  checkScene(withNeedles, "0", { ...run(10, 4, 3, 2), ...countdown(13, 4) }, [["SDS_NO_REBUILD_NEEDLE_GONE", 10, 7], ["SDS_NO_REBUILD_NEEDLE_CHAIN", 10, 3], ["SDS_NO_REBUILD_NEEDLE_FIRST", 10, 3]]);
});

test("a falling needle gone and a stuck one knocked, struck by a getup attack, restart its freeze", () => {
  // needle-fall, needle-stuck, needle-knock, getup-strike and near-striker (as at D:/Slippi/doubles 20250416T211305
  // f494-499, a getup attack on stuck needles, and D:/Slippi/2026-10 20261023T213446 f2889, a stuck needle knocked):
  // fighter 0 in his getup attack (187), frozen 4, strikes a Sheik's falling needle (state 1) three frames on, gone,
  // frozen 4 afresh, and three frames on again a stuck one (state 2), which turns to 4 and stays listed, frozen 4
  // afresh. Fighter 2, frozen in a damage state (90) nearer the needles, could not have struck them.
  const build = scene(8, 24, {
    0: { id: 3, st: () => 187, pct: () => 30, by: () => 6, x: () => 0, hl: { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...countdown(16, 4) } },
    1: { id: 19, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
    2: { id: 2, st: () => 90, pct: () => 50, by: () => 1, x: () => -8, hl: countdown(8, 14) },
  });
  const withNeedles = () => {
    const frames = build();
    for (const f of Object.values(frames)) f.items = [
      ...(f.frame <= 12 ? [{ typeId: 79, spawnId: 1, state: 1, owner: 1, positionX: -6, positionY: 10 }] : []),
      { typeId: 79, spawnId: 2, state: f.frame <= 15 ? 2 : 4, owner: 1, positionX: -6, positionY: 10 },
    ];
    return frames;
  };
  checkScene(withNeedles, "0", { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...countdown(16, 4) }, [["SDS_NO_REBUILD_NEEDLE_FALL", 10, 6], ["SDS_NO_REBUILD_NEEDLE_STUCK", 13, 7], ["SDS_NO_REBUILD_NEEDLE_KNOCK", 13, 7], ["SDS_NO_REBUILD_GETUP_STRIKE", 10, 10], ["SDS_NO_REBUILD_NEAR_STRIKER", 10, 10]]);
});

test("a Young Link bomb's pulses on a shield, a needle bounced off it and a tip a frame early restart its freeze", () => {
  // yl-pulse (as at D:/Slippi/2026-10 20261014T160203 f879-887): fighter 0 shields, 181, beside a Young Link's bomb
  // (59) exploding in its state 5, whose script makes a hitbox of 2 three times, three frames apart, its timer reading 79,
  // 76 and 73: each pass freezes the shield 3 afresh, nobody hurt. His bit never clears, so his run reads as one of 9.
  const pulses = scene(8, 22, {
    0: { id: 1, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: { ...countdown(11, 3), ...countdown(14, 3), ...countdown(17, 3) } },
    1: { id: 20, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withBomb = () => {
    const frames = pulses();
    for (const f of Object.values(frames)) f.items = f.frame >= 10 ? [{ typeId: 59, spawnId: 1, state: 5, owner: 1, expirationTimer: 90 - f.frame, positionX: 2, positionY: 12 }] : [];
    return frames;
  };
  checkScene(withBomb, "0", { ...countdown(11, 3), ...countdown(14, 3), ...countdown(17, 3) }, [["SDS_NO_REBUILD_YL_PULSE", 11, 9], ["SDS_NO_REBUILD_YL_PULSE_CHAIN", 11, 6]]);

  // needle-bounce (as at 20261014T150001 f1545-1550): fighter 0 shields, a Sheik's needle gone on it freezes him 3, and
  // a second meets it two frames on, turns to its state 4 above his feet and stays listed, freezing him 3 afresh.
  const bounce = scene(8, 20, {
    0: { id: 3, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: { ...countdown(10, 3), ...countdown(13, 3) } },
    1: { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withNeedles = () => {
    const frames = bounce();
    for (const f of Object.values(frames)) f.items = [
      ...(f.frame <= 9 ? [{ typeId: 79, spawnId: 1, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
      { typeId: 79, spawnId: 2, state: f.frame <= 12 ? 0 : 4, owner: 1, positionX: -6, positionY: f.frame <= 12 ? 10 : 11.6 },
    ];
    return frames;
  };
  checkScene(withNeedles, "0", { ...countdown(10, 3), ...countdown(13, 3) }, [["SDS_NO_REBUILD_NEEDLE_BOUNCE", 10, 6]]);

  // tip-early (as at 20261001T194910 f752-753): fighter 1's lastHitBy turns to fighter 0 with no damage on frame 10,
  // frozen 4, the half's freeze of the 10 that lands on frame 11 and freezes them both 6 afresh.
  const tip = scene(7, 20, {
    0: { id: 2, st: () => 65, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(11, 6) },
    1: { id: 2, st: (k) => (k >= 11 ? 88 : 14), pct: (k) => (k >= 11 ? 40 : 30), by: (k) => (k >= 10 ? 0 : 6), x: () => 10, hl: { 10: 4, ...countdown(11, 6) } },
  });
  checkScene(tip, "1", { 10: 4, ...countdown(11, 6) }, [["SDS_NO_REBUILD_TIP_EARLY", 10, 7]]);

  // needle-bounce's part B (as at 20261001T214812 f23): fighter 0 in an attack (65), a needle gone on him on 10 freezing
  // him 3, and a falling needle (state 1) meeting his hitbox on 13, turned to 4 and rising, freezing him 3 afresh.
  const rising = scene(8, 20, {
    0: { id: 3, st: () => 65, pct: () => 30, by: () => 6, x: () => 0, hl: { ...countdown(10, 3), ...countdown(13, 3) } },
    1: { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withFall = () => {
    const frames = rising();
    for (const f of Object.values(frames)) f.items = [
      ...(f.frame <= 9 ? [{ typeId: 79, spawnId: 1, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
      { typeId: 79, spawnId: 2, state: f.frame <= 12 ? 1 : 4, owner: 1, positionX: -4, positionY: f.frame <= 12 ? 20 - f.frame : 9, velocityY: f.frame <= 12 ? -1 : 2.0 },
    ];
    return frames;
  };
  checkScene(withFall, "0", { ...countdown(10, 3), ...countdown(13, 3) }, [["SDS_NO_REBUILD_NEEDLE_RISE", 10, 6]]);

  // bounce-end: the same shield frozen 3 by a needle gone on 10, a second needle turning to 4 above his feet on 12, the
  // run's last frame -- a restart leaving a freeze of one frame, which no hit gives, so no bounce.
  const lastFrame = scene(8, 18, {
    0: { id: 3, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: countdown(10, 3) },
    1: { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withLate = () => {
    const frames = lastFrame();
    for (const f of Object.values(frames)) f.items = [
      ...(f.frame <= 9 ? [{ typeId: 79, spawnId: 1, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
      { typeId: 79, spawnId: 2, state: f.frame <= 11 ? 0 : 4, owner: 1, positionX: -6, positionY: f.frame <= 11 ? 10 : 11.6 },
    ];
    return frames;
  };
  checkScene(withLate, "0", countdown(10, 3), [["SDS_NO_REBUILD_NEEDLE_BOUNCE_END", 10, 2]]);

  // tip-early inside a run (as at 20261009T160553 f1614): fighter 1 hurt 2 by fighter 2 on 10, frozen 3; on 12 his
  // lastHitBy turns to fighter 0 with no damage, frozen 4, the half of the 7 that lands on 13 and freezes him 5.
  const tipInRun = scene(7, 22, {
    0: { id: 9, st: () => 65, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(13, 5) },
    1: { id: 9, st: (k) => (k >= 10 ? 75 : 14), pct: (k) => (k >= 13 ? 39 : k >= 10 ? 32 : 30), by: (k) => (k >= 12 ? 0 : k >= 10 ? 2 : 6), x: () => 10, hl: { 10: 3, 11: 2, 12: 4, ...countdown(13, 5) } },
    2: { id: 9, st: () => 65, pct: () => 50, by: () => 6, x: () => 30, hl: countdown(10, 3) },
  });
  checkScene(tipInRun, "1", { 10: 3, 11: 2, 12: 4, ...countdown(13, 5) }, [["SDS_NO_REBUILD_TIP_EARLY_IN", 12, 1]]);
});

test("items struck again and again inside one freeze restart it, each by its damage taken", () => {
  // item-damaged and its chain (as at D:/Slippi/doubles 20221216T175243 f8203-8211, a Samus's special on Shy Guys; the scene's
  // fighter a Pikachu):
  // fighter 1, a Pikachu (12) unhurt in his jab (44), strikes a Shy Guy beside him, its damage taken rising, frozen 3; three frames
  // on and three again he strikes it afresh, each time frozen 3. His bit never clears, so his run reads as one freeze of
  // 9 counted down. A Fox in his Blaster (342) is not read so (item-damaged's Blaster test), nor a strike with another
  // item beside the one struck (its alone test). And where the last strike also turns the Shy Guy out of its flight
  // (item-struck's test, asked first), the chain still reads the run (as at 20221121T223404 f3954-3965).
  const build = (id, st, beside, turn = false) => () => {
    const frames = scene(8, 20, {
      1: { id, st: () => st, pct: () => 20, by: () => 6, x: () => 0, hl: { ...run(10, 3, 2, 1), ...run(13, 3, 2, 1), ...countdown(16, 3) } },
      2: { id: 2, st: () => 14, pct: () => 30, by: () => 6, x: () => -80, hl: {} },
    })();
    for (const f of Object.values(frames)) f.items = [
      { typeId: 210, spawnId: 4, state: turn && f.frame < 16 ? 1 : 3, owner: -1, positionX: 6, positionY: 10, damageTaken: f.frame >= 16 ? 3 : f.frame >= 13 ? 2 : f.frame >= 10 ? 1 : 0 },
      ...(beside ? [{ typeId: 43, spawnId: 5, state: 0, owner: -1, positionX: 12, positionY: 10, damageTaken: 0 }] : []),
    ];
    return frames;
  };
  const chain = { ...run(10, 3, 2, 1), ...run(13, 3, 2, 1), ...countdown(16, 3) };
  checkScene(build(12, 44, false), "1", chain, [["SDS_NO_REBUILD_ITEM_DAMAGED", 10, 9], ["SDS_NO_REBUILD_ITEM_DAMAGED_CHAIN", 10, 6]]);
  checkScene(build(1, 342, false), "1", countdown(10, 9), [["SDS_NO_REBUILD_ITEM_DAMAGED_BLASTER", 10, 3]]);
  checkScene(build(12, 44, false, true), "1", chain, [["SDS_NO_REBUILD_ITEM_DAMAGED_CHAIN", 10, 6]]);
  // item-damaged-own: each freeze the hitlag of the damage the item took -- 15 on 10, freezing 8, cut on 14 by a
  // strike of 9, freezing 6 -- read so where the first runs past the second (as at D:/Slippi/2026-10 20261007T185014
  // f5989-5996, a first freeze of 8 restarted after 4).
  const twoFigures = () => {
    const frames = scene(8, 22, {
      1: { id: 12, st: () => 44, pct: () => 20, by: () => 6, x: () => 0, hl: { ...run(10, 8, 7, 6, 5), ...countdown(14, 6) } },
      2: { id: 2, st: () => 14, pct: () => 30, by: () => 6, x: () => -80, hl: {} },
    })();
    for (const f of Object.values(frames)) f.items = [{ typeId: 210, spawnId: 4, state: 3, owner: -1, positionX: 6, positionY: 10, damageTaken: f.frame >= 14 ? 24 : f.frame >= 10 ? 15 : 0 }];
    return frames;
  };
  checkScene(twoFigures, "1", { ...run(10, 8, 7, 6, 5), ...countdown(14, 6) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_OWN", 10, 4]]);
  checkScene(build(12, 44, true), "1", countdown(10, 9), [["SDS_NO_REBUILD_ITEM_DAMAGED_ALONE", 10, 3]]);
});

test("an item strike's chain read past a landing, two items on one frame, a shield partner, a gone needle and a partner climber", () => {
  const bit = 0x20 * 2 ** 24;
  const P = (st, frozen, pct, by, id, x, sub = false) => ({ actionStateId: st, percent: pct, lastHitBy: by, internalCharacterId: id, stateFlags: (frozen ? bit : 0) + (sub ? 0x04 : 0), positionX: x, positionY: 0 });
  const inR = (k, a, b) => k >= a && k <= b;
  const shy = (spawnId, x, y, dmg) => (k) => ({ typeId: 210, spawnId, state: 3, owner: -1, positionX: x, positionY: y, damageTaken: dmg(k) });
  const frames = (players, items, followers) => () => { const F = {}; for (let k = 6; k <= 26; k++) F[k] = { frame: k, players: players(k), ...(followers ? { followers: followers(k) } : {}), items: items.map((it) => it(k)) }; return F; };
  // item-damaged-landed and its own (as at D:/Slippi/doubles 20220602T181722 f3324-3328): fighter 3 strikes a Shy Guy
  // for 12 on 10 (frozen 7), lands 13 on fighter 1 on 13 (frozen 7), and strikes another for 9 on 16 (frozen 6).
  // landing-cut (29 Dec 2026) reads his landing too, so LANDED_OWN is asked off with it.
  const landing = frames((k) => ({ 1: { post: P(inR(k, 13, 40) ? 75 : 14, inR(k, 13, 19), k >= 13 ? 43 : 30, k >= 13 ? 3 : 6, 9, -40) }, 3: { post: P(60, inR(k, 10, 21), 20, 6, 2, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 10 ? 12 : 0)), shy(5, 6, 30, (k) => (k >= 16 ? 9 : 0))]);
  checkScene(landing, "3", { ...run(10, 7, 6, 5), ...run(13, 7, 6, 5), ...countdown(16, 6) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_LANDED", 13, 4], ["SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_OWN,SDS_NO_REBUILD_LANDING_CUT", 13, 3]]);
  // item-damaged-last (as at 20221223T151120 f1854): on 13 two Shy Guys take 15 and 9, the one listed last the 9, and
  // his freeze is its 6, not the 15's 8.
  const two = frames((k) => ({ 1: { post: P(14, false, 30, 6, 9, -80) }, 3: { post: P(60, inR(k, 10, 21), 20, 6, 2, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 10 ? 12 : 0) + (k >= 13 ? 15 : 0)), shy(5, 6, 38, (k) => (k >= 13 ? 9 : 0)), shy(6, -6, 30, (k) => (k >= 16 ? 9 : 0))]);
  checkScene(two, "3", { ...run(10, 7, 6, 5), ...run(13, 6, 5, 4), ...countdown(16, 6) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_LAST", 13, 8]]);
  // item-damaged-mate, the nearest (as at 20260804T182904 f4153): fighter 3 meets fighter 2's shield on 10, both frozen
  // 9, and strikes a Shy Guy for 12 on 14; across the stage fighters 0 and 1 trade a shield hit on 10, frozen 5. His first
  // freeze is his partner's 9, not the far pair's 5 (the review's scene, .cache/debug/review-item-damaged/far-mate.mjs).
  const mate = frames((k) => ({ 0: { post: P(60, inR(k, 10, 14), 30, 6, 2, -150) }, 1: { post: P(inR(k, 10, 30) ? 181 : 179, inR(k, 10, 14), 40, 6, 9, -140) },
    2: { post: P(inR(k, 10, 30) ? 181 : 179, inR(k, 10, 18), 50, 6, 22, 10) }, 3: { post: P(60, inR(k, 10, 20), 20, 6, 4, 0) } }),
    [shy(4, -20, 10, (k) => (k >= 14 ? 12 : 0))]);
  checkScene(mate, "3", { ...run(10, 9, 8, 7, 6), ...countdown(14, 7) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_MATE", 10, 4]]);
  // item-damaged-gone (as at 20220608T235514 f4058-4064): fighter 3 strikes a Shy Guy for 2 on 10 (frozen 3), a needle
  // flying beside him is gone on 12 (frozen 3 again), and another Shy Guy takes 2 on 14 (frozen 3): the gone needle a
  // restart of the damaged chain.
  const needle = (k) => (k <= 11 ? [{ typeId: 79, spawnId: 7, state: 0, owner: -1, positionX: -25, positionY: 10, damageTaken: 0 }] : []);
  const gone = () => { const F = frames((k) => ({ 1: { post: P(14, false, 30, 6, 9, -120) }, 3: { post: P(60, inR(k, 10, 16), 20, 6, 12, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 10 ? 2 : 0)), shy(5, 6, 40, (k) => (k >= 14 ? 2 : 0))])(); for (const k of Object.keys(F)) F[k].items.push(...needle(Number(k))); return F; };
  checkScene(gone, "3", { ...run(10, 3, 2), ...run(12, 3, 2), ...countdown(14, 3) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_GONE", 10, 4]]);
  // The gone-in-chain build's review (.cache/debug/review-gone/scenes.mjs): item-damaged-mirror, a Shy Guy damaged 2 on
  // 10 and another on 12 and a needle gone on 14, the latest restart, the chain read by item-damaged's (scene A);
  // item-damaged-gone-alone, a needle spent on a Shy Guy beside him on 12 no restart (scene C); item-damaged-landed-in,
  // a landing of his own on 14 after a gone needle on 12 a restart of the chain (scene E).
  const withItems = (players, items) => () => { const F = frames(players, [])(); for (const k of Object.keys(F)) F[k].items = items.flatMap((it) => { const v = it(Number(k)); return v ? [v] : []; }); return F; };
  const needleTo = (spawnId, x, y, until) => (k) => (k <= until ? { typeId: 79, spawnId, state: 0, owner: 1, positionX: x, positionY: y, damageTaken: 0 } : null);
  const idle = () => ({ 1: { post: P(14, false, 30, 6, 9, -120) } }); // a fresh post each frame: the rebuild writes on it
  const mirror = withItems((k) => ({ ...idle(), 3: { post: P(60, inR(k, 10, 16), 20, 6, 12, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 10 ? 2 : 0)), shy(5, 6, 40, (k) => (k >= 12 ? 2 : 0)), needleTo(7, -25, 10, 13)]);
  checkScene(mirror, "3", { ...run(10, 3, 2), ...run(12, 3, 2), ...countdown(14, 3) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_MIRROR", 10, 4]]);
  const spent = withItems((k) => ({ ...idle(), 3: { post: P(60, inR(k, 10, 20), 20, 6, 12, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 14 ? 24 : k >= 10 ? 12 : 0)), shy(5, -20, 20, (k) => (k >= 12 ? 3 : 0)), needleTo(7, -28, 20, 11)]);
  checkScene(spent, "3", { ...run(10, 7, 6, 5, 4), ...countdown(14, 7) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_GONE_ALONE", 12, 7]]);
  const landIn = withItems((k) => ({ 1: { post: P(inR(k, 14, 40) ? 75 : 14, inR(k, 14, 20), k >= 14 ? 43 : 30, k >= 14 ? 3 : 6, 9, -40) }, 3: { post: P(60, inR(k, 10, 23), 20, 6, 12, 0) } }),
    [shy(4, 6, 10, (k) => (k >= 10 ? 12 : 0)), needleTo(7, -25, 10, 11), shy(5, 6, 40, (k) => (k >= 17 ? 12 : 0))]);
  checkScene(landIn, "3", { ...run(10, 7, 6), ...run(12, 7, 6), ...run(14, 7, 6, 5), ...countdown(17, 7) }, [["SDS_NO_REBUILD_ITEM_DAMAGED_LANDED_IN", 14, 5]]);
  // landsHere's sub-fighter bit: a Nana strikes Shy Guys on 10 (12, frozen 7) and 15 (6, frozen 5); her Popo lands 10 on
  // fighter 2 on 12 -- his landing, not hers (the victim's x221F_b5 clear), so her counts run on (the review's scene,
  // .cache/debug/review-item-damaged/nana-popo-landing.mjs).
  const climbers = frames((k) => ({ 0: { post: P(14, false, 30, 6, 2, 80) }, 1: { post: P(60, inR(k, 12, 17), 20, 6, 10, -30) },
    2: { post: P(inR(k, 12, 40) ? 75 : 14, inR(k, 12, 17), k >= 12 ? 40 : 30, k >= 12 ? 1 : 6, 2, -50) } }),
    [shy(4, 20, 10, (k) => (k >= 10 ? 12 : 0)), shy(5, 25, 40, (k) => (k >= 15 ? 6 : 0))], (k) => ({ 1: { post: P(60, inR(k, 10, 19), 25, 6, 11, 0) } }));
  const read = rebuildHitlag(climbers());
  const want = { ...countdown(10, 7), ...countdown(15, 5) };
  for (const k of Object.keys(read)) assert.equal(read[k].followers[1].post.hitlagRemaining, want[k] ?? 0, `Nana on ${k}`);
});

test("a needle that hurts, another fighter's hit and a needle struck inside a needle chain restart its freeze", () => {
  const needle = (id, last, extra = {}) => (k) => (k <= last ? [{ typeId: 79, spawnId: id, state: 0, owner: 1, positionX: -6, positionY: 10, damageTaken: 0, ...extra }] : []);
  const withItems = (build, ...fs) => () => { const F = build(); for (const f of Object.values(F)) f.items = fs.flatMap((g) => g(f.frame)); return F; };
  const sheik = { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} };
  // needle-hurt (as at D:/Slippi/doubles 20220425T165524 f4095-4112): fighter 0 shields, 181, needles of the Sheik's
  // (fighter 1, internal character 7) gone on it on 10 and 13, each freezing him 4, and a third, flying on 15 and gone
  // on 16, hurts him 3 through the shield, his lastHitBy the Sheik, frozen 4 afresh. Without the hurt as a restart the
  // chain reads its last stretch, from 13 to the run's end, as every needle's freeze (7). FIRST: the chain's segments
  // and first take the hurt's plain freeze, a shield's needles freezing alike; OWN: every segment the last stretch.
  let want = { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...countdown(16, 4) };
  checkScene(withItems(scene(8, 22, { 0: { id: 22, st: () => 181, pct: at([[0, 30], [16, 33]]), by: at([[0, 6], [16, 1]]), x: () => 0, hl: want }, 1: sheik }),
    needle(1, 9), needle(2, 12), needle(3, 15)), "0", want,
  [["SDS_NO_REBUILD_NEEDLE_HURT", 13, 7], ["SDS_NO_REBUILD_NEEDLE_HURT_FIRST", 13, 7], ["SDS_NO_REBUILD_NEEDLE_HURT_OWN", 10, 7]]);
  // needle-hurt's STRUCK (as at 20220529T215334 f6535-6556): fighter 0 in a forward smash (60) strikes a flying needle
  // on 10 and another on 16, each turned to 4 and taking 15, freezing him 8, a third needle gone on him on 13 between:
  // a struck needle's freeze its damage taken's, every gone segment the run's struck freeze.
  want = { ...run(10, 8, 7, 6), ...run(13, 8, 7, 6), ...countdown(16, 8) };
  const struck = (id, k0) => (k) => [{ typeId: 79, spawnId: id, state: k >= k0 ? 4 : 0, owner: 1, positionX: -6, positionY: 10, damageTaken: k >= k0 ? 15 : 0 }];
  checkScene(withItems(scene(8, 26, { 0: { id: 3, st: () => 60, pct: () => 30, by: () => 6, x: () => 0, hl: want }, 1: sheik }),
    struck(1, 10), needle(2, 12), struck(3, 16)), "0", want, [["SDS_NO_REBUILD_NEEDLE_HURT_STRUCK", 10, 11], ["SDS_NO_REBUILD_NEEDLE_HURT_STRUCK", 13, 11]]);
  // needle-hurt's OTHER (as at 20220712T193314 f7408-7420): a Captain Falcon in a special (345), needles gone on him on
  // 10 and 13, fighter 2 hits him 9 on 16 (frozen 6) and a needle hurts him 3 on 22 (frozen 4): the other fighter's hurt
  // a restart at its plain freeze. The gone segments read the stretch from the last gone needle to the run's end, 13,
  // where the record would show his own hitbox's freeze (4 here), as they read before: a gone needle's freeze is not read.
  want = { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...countdown(16, 6), ...countdown(22, 4) };
  checkScene(withItems(scene(8, 28, { 0: { id: 2, st: () => 345, pct: at([[0, 30], [16, 39], [22, 42]]), by: at([[0, 6], [16, 2], [22, 1]]), x: () => 0, hl: want }, 1: sheik,
    2: { id: 2, st: () => 60, pct: () => 50, by: () => 6, x: () => 60, hl: {} } }), needle(1, 9), needle(2, 12), needle(3, 21)), "0",
  { ...want, ...run(10, 13, 12, 11), ...run(13, 13, 12, 11) }, [["SDS_NO_REBUILD_NEEDLE_HURT_OTHER", 16, 10]]);
  // needle-hurt's MATE and HOLD (as at 20260804T210020 f7527-7545): fighter 0 shields beside fighter 2's aerial (65),
  // both frozen 6 afresh on 10, fighter 2 unhurt and 12 away; needles gone on the shield on 13 and 16 (4) and one hurts
  // him 3 on 18 (4): a shield begun with an attacker beside it keeps the old reading's first (the last gone needle's
  // stretch, 6), not the hurt's freeze.
  want = { ...run(10, 6, 5, 4), ...run(13, 4, 3, 2), ...run(16, 4, 3), ...countdown(18, 4) };
  checkScene(withItems(scene(8, 25, { 0: { id: 15, st: () => 181, pct: at([[0, 30], [18, 33]]), by: at([[0, 6], [18, 1]]), x: () => 0, hl: want }, 1: sheik,
    2: { id: 22, st: () => 65, pct: () => 50, by: () => 6, x: () => 12, hl: countdown(10, 6) } }), needle(1, 12), needle(2, 15), needle(3, 17)), "0", want,
  [["SDS_NO_REBUILD_NEEDLE_HURT_MATE", 10, 4], ["SDS_NO_REBUILD_NEEDLE_HURT_HOLD", 10, 4], ["SDS_NO_REBUILD_NEEDLE_HURT", 13, 6]]);
  // needle-hurt's HOLD and SHIELDS (as at 20260629T190233 f9554-9564): a Fox's up smash (63) on needles gone on 10, 13
  // and 16, his own hitbox freezing him 6 each, and a needle hurting him 3 on 18 inside the last (4): not a shield, so the
  // gone segments keep the old reading's freeze (the stretch from the last gone needle to the run's end), not the hurt's.
  want = { ...run(10, 6, 5, 4), ...run(13, 6, 5, 4), ...run(16, 6, 5), ...countdown(18, 4) };
  checkScene(withItems(scene(8, 25, { 0: { id: 1, st: () => 63, pct: at([[0, 30], [18, 33]]), by: at([[0, 6], [18, 1]]), x: () => 0, hl: want }, 1: sheik }),
    needle(1, 9), needle(2, 12), needle(3, 15), needle(4, 17)), "0", want,
  [["SDS_NO_REBUILD_NEEDLE_HURT_HOLD", 10, 4], ["SDS_NO_REBUILD_NEEDLE_HURT_SHIELDS", 10, 4], ["SDS_NO_REBUILD_NEEDLE_HURT_OWN", 13, 4]]);
});

test("a landing inside a nested run, a lander's plain freeze and an item's restart in the bounds restart its freeze", () => {
  const withItems = (build, ...fs) => () => { const F = build(); for (const f of Object.values(F)) f.items = fs.flatMap((g) => g(f.frame)); return F; };
  const needleAt = (id, first, last, x) => (k) => (k >= first && k <= last ? [{ typeId: 79, spawnId: id, state: 0, owner: 1, positionX: x, positionY: 10, damageTaken: 0 }] : []);
  const sheik = { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} };
  // landing-cut: fighter 1, hurt 3 on 10 (frozen 4), lands 9 on fighter 3 on 12 -- her lastHitBy his, frozen 6 afresh --
  // and is hurt 12 on 17 (7). His landing sets his freeze to its own 6, though hers does not end with his run; the
  // nested search finds it, and without it the run before 17 counts down as one freeze.
  let want = { ...run(10, 4, 3), ...run(12, 6, 5, 4, 3, 2), ...countdown(17, 7) };
  checkScene(scene(7, 28, {
    0: { id: 2, st: () => 60, pct: () => 30, by: () => 6, x: () => -10, hl: { ...countdown(10, 4), ...countdown(17, 7) } },
    1: { id: 2, st: () => 65, pct: at([[0, 20], [10, 23], [17, 35]]), by: at([[0, 6], [10, 0]]), x: () => 0, hl: want },
    3: { id: 2, st: () => 14, pct: at([[0, 40], [12, 49]]), by: at([[0, 6], [12, 1]]), x: () => 10, hl: countdown(12, 6) },
  }), "1", want, [["SDS_NO_REBUILD_LANDING_CUT", 12, 11]]);
  // landing-cut-undamaged (as at D:/Slippi/doubles 20230114T213915 f344-351): a Falco's shine (22, 360) on a shield
  // (fighter 2) on 10, both frozen 5, lands 8 on fighter 0 on 11 and on fighter 3 on 13, each frozen electric 7, he his
  // landing's plain 5: the run's first segment is the shield partner's, the landing on 11 a restart at its own 5.
  want = { 10: 5, ...run(11, 5, 4), ...countdown(13, 5) };
  checkScene(scene(7, 24, {
    0: { id: 0, st: () => 90, pct: at([[0, 0], [11, 8]]), by: at([[0, 6], [11, 1]]), x: () => -5, hl: countdown(11, 7) },
    1: { id: 22, st: () => 360, pct: () => 16, by: () => 6, x: () => 5, hl: want },
    2: { id: 15, st: () => 181, pct: () => 34, by: () => 1, x: () => 13, hl: countdown(10, 5) },
    3: { id: 17, st: () => 90, pct: at([[0, 25], [13, 33]]), by: at([[0, 0], [13, 1]]), x: () => -6, hl: countdown(13, 7) },
  }), "1", want, [["SDS_NO_REBUILD_LANDING_CUT_UNDAMAGED", 10, 3], ["SDS_NO_REBUILD_LANDING_CUT", 11, 4]]);
  // lander-plain and bound-item (as at 20220702T211520 f8183-8196): a Fox's shine (1, 360) lands 5 on fighter 2 on 10,
  // frozen electric 6, he his plain 4; needles gone on his reflector on 13 and 16 freeze him 4 (his shine's 5 out) and
  // one hurts him 3 on 20. The six frames to 16 are the victim's electric freeze, not his: the search goes on inside
  // them (lander-plain), and each restart found on an item takes its own freeze (bound-item, here bound-striker's).
  want = { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...run(16, 4, 3, 2, 1), ...countdown(20, 4) };
  checkScene(withItems(scene(7, 26, {
    0: { id: 1, st: () => 360, pct: at([[0, 17], [20, 20]]), by: at([[0, 6], [20, 1]]), x: () => 0, hl: want },
    1: sheik,
    2: { id: 1, st: () => 88, pct: at([[0, 43], [10, 48]]), by: at([[0, 1], [10, 0]]), x: () => -12, hl: countdown(10, 6) },
  }), needleAt(1, 7, 12, -6), needleAt(2, 7, 15, -6), needleAt(3, 7, 19, -6)), "0", want,
  [["SDS_NO_REBUILD_LANDER_PLAIN", 10, 12], ["SDS_NO_REBUILD_BOUND_ITEM", 13, 9]]);
  // bound-needle and bound-needle-stale (as at 20220704T180147 f2366-2376): a Marth's shield (18, 181) frozen with a Fox
  // (fighter 2) and his victim on 10 and 16, and a needle gone on the shield between, on 13. The needle's own freeze is
  // 4 unstaled and 3 staled -- read off the last needle landing on a fighter before, here the victim's on 10: 3.0 (4) in
  // the first scene, 1.8 (3) in the second.
  const marth = (seg, pcts) => withItems(scene(5, 24, {
    0: { id: 18, st: () => 181, pct: () => 10, by: () => 3, x: () => 0, hl: { ...run(10, ...seg), ...run(13, ...seg), ...countdown(16, seg[0]) } },
    1: sheik,
    2: { id: 1, st: () => 354, pct: () => 0, by: () => 6, x: () => -13, hl: { ...countdown(10, seg[0]), ...countdown(16, seg[0]) } },
    3: { id: 15, st: () => 86, pct: at([[0, pcts[0]], [10, pcts[1]], [16, pcts[2]]]), by: () => 2, x: () => -20, hl: { ...countdown(10, seg[0]), ...countdown(16, seg[0]) } },
  }), needleAt(1, 5, 9, -20), needleAt(2, 5, 12, -6), needleAt(3, 5, 15, -20));
  want = { ...run(10, 4, 3, 2), ...run(13, 4, 3, 2), ...countdown(16, 4) };
  checkScene(marth([4, 3, 2], [70, 73, 76]), "0", want, [["SDS_NO_REBUILD_BOUND_NEEDLE", 13, 3]]);
  want = { ...run(10, 3, 2, 1), ...run(13, 3, 2, 1), ...countdown(16, 3) };
  checkScene(marth([3, 2, 1], [73.6, 75.4, 77.3]), "0", want, [["SDS_NO_REBUILD_BOUND_NEEDLE_STALE", 13, 4]]);
  // bound-needle-guard (as at 20220703T154059 f1206): the same run on a fighter in a ledge attack (256), whose hitboxes
  // the lookups do not hold: his own hitbox met the needle, so nothing is written for its segment, the count the run read
  // before standing.
  want = { ...run(10, 4, 3, 2), ...run(13, 6, 5, 4), ...countdown(16, 4) };
  checkScene(withItems(scene(5, 24, {
    0: { id: 22, st: () => 256, pct: () => 10, by: () => 3, x: () => 0, hl: want },
    1: sheik,
    2: { id: 1, st: () => 354, pct: () => 0, by: () => 6, x: () => -13, hl: { ...countdown(10, 4), ...countdown(16, 4) } },
    3: { id: 15, st: () => 86, pct: at([[0, 70], [10, 73], [16, 76]]), by: () => 2, x: () => -20, hl: { ...countdown(10, 4), ...countdown(16, 4) } },
  }), needleAt(1, 5, 9, -20), needleAt(2, 5, 12, -6), needleAt(3, 5, 15, -20)), "0", want, [["SDS_NO_REBUILD_BOUND_NEEDLE_GUARD", 13, 4]]);
});

test("a shield hit landed inside the shield's freeze that outlasts its segment, and a swing's landed box on an item, restart it", () => {
  const withItems = (build, ...fs) => () => { const F = build(); for (const f of Object.values(F)) f.items = fs.flatMap((g) => g(f.frame)); return F; };
  const needle = (id, last, x, y, state) => (k) => (k <= last ? [{ typeId: 79, spawnId: id, state, owner: 3, positionX: x, positionY: y, velocityX: 0, velocityY: 0, damageTaken: 0 }] : []);
  // rehit-past (as at D:/Slippi/doubles 20230311T234646 f9007-9021): a Mewtwo's neutral aerial (65) on a Link's shield (fighter 2,
  // 181) on 10, both frozen 3, a hurt of 1.7 beside it the Mewtwo's; needles gone on the shield on 13, 16 and 19, each freezing it 3
  // (staled: the 1.7); and the aerial on the shield again on 17, frozen 17-19, past the needle on 19. The segment 17-18 is
  // the rehit's 3, not the needle on 16 run on.
  let want = { ...run(10, 3, 2, 1), ...run(13, 3, 2, 1), 16: 3, 17: 3, 18: 2, ...run(19, 3, 2, 1), ...run(22, 3, 2, 1) };
  checkScene(withItems(scene(5, 27, {
    0: { id: 16, st: () => 65, pct: () => 32.64, by: () => 6, x: () => 72, y: () => 15, hl: { ...countdown(10, 3), ...countdown(17, 3), ...countdown(22, 3) } },
    1: { id: 22, st: () => 86, pct: at([[0, 102.76], [10, 104.46]]), by: () => 0, x: () => 66, y: () => 31, hl: countdown(10, 4) },
    2: { id: 6, st: at([[0, 179], [10, 181]]), pct: () => 154.84, by: () => 0, x: () => 76, hl: want },
    3: { id: 7, st: () => 344, pct: () => 168.62, by: () => 6, x: () => -20, hl: {} },
  }), needle(138, 9, 64, 8, 0), needle(139, 12, 64, 8, 0), needle(140, 15, 64, 8, 0), needle(141, 18, 64, 7, 0)), "2", want,
  [["SDS_NO_REBUILD_REHIT_PAST", 17, 2]]);
  // bound-striker-landed (as at 20220719T191927 f3115-3127): a Marth's up tilt (56) lands 9 on a Sheik on 15, both frozen
  // 6, and meets her two needles on 21, his 8, 9 and 12 out there (5, 6, 7): the 9 that landed earlier in the swing is
  // the box, 6, not the smallest 5. He lands 9 on fighter 0 on 22.
  want = { ...countdown(15, 6), 21: 6, ...countdown(22, 6) };
  checkScene(withItems(scene(10, 30, {
    0: { id: 2, st: at([[0, 66], [22, 86]]), pct: at([[0, 10], [22, 19]]), by: at([[0, 6], [22, 1]]), x: () => 9, y: () => 28, hl: countdown(22, 6) },
    1: { id: 18, st: () => 56, cnt: at([[0, 3], [15, 6], [21, 7]]), pct: () => 0, by: () => 6, x: () => 7, hl: want },
    2: { id: 7, st: at([[0, 346], [15, 89]]), pct: at([[0, 37.46], [15, 46.46]]), by: at([[0, 6], [15, 1]]), x: () => 19, y: () => 16, hl: countdown(15, 6) },
  }), needle(27, 20, 19, 20, 1), needle(28, 20, 19, 21, 1)), "1", want, [["SDS_NO_REBUILD_BOUND_STRIKER_LANDED,SDS_NO_REBUILD_BACK_TO_BACK", 21, 5]]);
});
