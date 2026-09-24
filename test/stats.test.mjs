import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { computeKnockouts } from "../src/doublesKnockouts.mjs";
import { generateDoublesOverallStats } from "../src/doublesOverall.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";
import { resolveAttacker } from "../src/resolveAttacker.mjs";

test("six hand-verified doubles hits resolve exactly", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const frames = game.getFrames();
  const playerIndices = settings.players.map((player) => player.playerIndex);
  const characterByIndex = new Map(settings.players.map((player) => [player.playerIndex, player.characterId]));
  for (const frameNumber of [919, 925, 931, 937, 3598, 5433]) {
    assert.deepEqual(resolveAttacker(frames[frameNumber], 3, playerIndices, characterByIndex, frames, frameNumber), { index: 1, method: "paired" });
  }
});

test("doubles fixture retains its measured totals", () => {
  const stats = computeDoublesStats(new SlippiGame("slp/doubles.slp"));
  assert.equal(stats.conversions.length, 60);
  assert.equal(stats.combos.length, 80);
  assert.equal(stats.resolution.resolvedHitCount, 123);
  assert.equal(stats.resolution.unresolvedHitCount, 0);
  assert.equal(stats.resolution.magnifyingGlass.ticks, 11);
  assert.equal(stats.resolution.flinchlessHitCount, 1);
  assert.equal(stats.stocks.filter((stock) => stock.endFrame != null).length, 15);
});

// Melee credits a KO to whichever player its slot names at the death, and
// nobody when that slot holds the invalid sentinel. This tool goes further,
// resolving the newest damage event — but it must not cross a blank slot to
// reach an older still-valid value, because that value belongs to an earlier
// exchange. Here nothing damaged the victim that can be attributed, so the
// answer is nobody rather than the player who hit them before the wipe.
//
// Adjudicated rather than assumed. Over 157 replays recorded by Slippi 3.16
// there are 91 deaths where the two readings differ, and the attack-instance
// record names a last damaging hit on 25 of them: taking the newest damage
// event is right on 25 of 25, the backward scan on 23, wrong on none and
// silent on two. On the other 66 no hit exists to name anybody with, and
// declining is what the game does there too.
test("blank killing hit does not inherit an older raw attacker", () => {
  const victim = 3;
  const frames = {
    0: { frame: 0, players: { [victim]: { post: { frame: 0, actionStateId: 14, percent: 0, stocksRemaining: 1, lastHitBy: 0 } } } },
    1: { frame: 1, players: { [victim]: { post: { frame: 1, actionStateId: 75, percent: 10, stocksRemaining: 1, lastHitBy: 6 } } } },
    2: { frame: 2, players: { [victim]: { post: { frame: 2, actionStateId: 0, percent: 10, stocksRemaining: 0, lastHitBy: 6 } } } },
  };
  const settings = { players: [0, 1, 2, 3].map((playerIndex) => ({ playerIndex, characterId: 2 })) };
  assert.deepEqual(computeKnockouts(frames, [0, 1, 2], settings), [{ frame: 2, victimIndex: 3, killerIndex: null, selfDestruct: true }]);
});

test("magnifying-glass detection rejects an isolated onstage 1 percent event", () => {
  const before = { percent: 5, actionStateId: 14, positionX: 0, positionY: 0, hitlagRemaining: 0 };
  const post = { percent: 6, actionStateId: 14, positionX: 5, positionY: 0, hitlagRemaining: 0 };
  const frames = { 9: { players: { 0: { post: before } } }, 10: { players: { 0: { post } } } };
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), false);
  post.positionX = 150;
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), true);
  post.actionStateId = 271;
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), false);
});

test("an unresolved first hit never becomes a later player's opening", () => {
  const settings = {
    isTeams: true,
    players: [
      { playerIndex: 0, teamId: 0 },
      { playerIndex: 1, teamId: 0 },
      { playerIndex: 2, teamId: 1 },
      { playerIndex: 3, teamId: 1 },
    ],
  };
  const conversions = [{
    playerIndex: 2,
    lastHitBy: 1,
    openerIndex: null,
    openingType: "neutral-win",
    didKill: false,
    startFrame: 1,
    startPercent: 0,
    currentPercent: 10,
    moves: [
      { playerIndex: null, damage: 5 },
      { playerIndex: 1, damage: 5 },
    ],
  }];
  const overall = generateDoublesOverallStats({ settings, inputs: [], conversions, playableFrameCount: 60, knockouts: [], flinchlessHits: [] });
  assert.equal(overall.find((player) => player.playerIndex === 1).conversionCount, 0);
  assert.equal(overall.find((player) => player.playerIndex === 1).neutralWinRatio.total, 0);
});
