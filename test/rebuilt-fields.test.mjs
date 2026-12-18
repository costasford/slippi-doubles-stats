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
// figures the game's formula. A restart is read as the count not falling into it, the frames before one above the
// game's (7, 6 for 6, 5), and exact from the restart on.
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
  rebuildHitlag(frames);
  const read = { ...attacker, 100: 7, 101: 6 };
  for (let k = 97; k <= 110; k++) {
    assert.equal(frames[k].players[2].post.hitlagRemaining, read[k] ?? 0, `the attacker on ${k}`);
    assert.equal(frames[k].players[1].post.hitlagRemaining, second[k] ?? 0, `fighter 1 on ${k}`);
    assert.equal(frames[k].players[3].post.hitlagRemaining, first[k] ?? 0, `fighter 3 on ${k}`);
  }
});
