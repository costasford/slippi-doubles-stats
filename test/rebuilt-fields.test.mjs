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
