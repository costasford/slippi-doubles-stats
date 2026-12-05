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

test("every hit's attacker is counted in exactly one provenance bucket", async () => {
  const { hitProvenance } = await import("../src/provenance.mjs");
  const game = new SlippiGame("slp/doubles.slp");
  const stats = computeDoublesStats(game);
  const p = stats.resolution.provenance;
  const total = Object.values(p).reduce((s, n) => s + n, 0);
  // The punishes' hits (answered, nobody's, open) and the flinchless hits, each once.
  assert.equal(total, stats.conversions.reduce((s, c) => s + c.moves.reduce((m, mv) => m + mv.hitCount, 0), 0) + stats.flinchlessHits.length);
  assert.equal(p.record, 0, "a v1.2.0 replay carries no attack-instance record");
  assert.deepEqual(hitProvenance({ raw: 2, instance: 3, paired: 4, "magnifying-glass": 1 }, 5, [{ method: null }, { method: "raw" }]), { game: 3, record: 3, rules: 4, singles: 0, nobody: 1, open: 6 });
});
