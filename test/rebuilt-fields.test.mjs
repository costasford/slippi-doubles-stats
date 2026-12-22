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
