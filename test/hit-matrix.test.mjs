import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

test("who hit whom adds up to each player's damage done and KOs on opponents", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const stats = computeDoublesStats(game);
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  for (const o of stats.overall) {
    const onOpponents = stats.hitMatrix.cells.filter((c) => c.attacker === o.playerIndex && teamOf.get(c.victim) !== teamOf.get(o.playerIndex));
    assert.ok(Math.abs(onOpponents.reduce((s, c) => s + c.damage, 0) - o.totalDamage) < 1e-9, `P${o.playerIndex} damage`);
    assert.equal(onOpponents.reduce((s, c) => s + c.kos, 0), o.koCount, `P${o.playerIndex} KOs`);
  }
  // Every KO is in some cell, credited or not.
  assert.equal(stats.hitMatrix.cells.reduce((s, c) => s + c.kos, 0), stats.knockouts.length);
});
