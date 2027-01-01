import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { sessionGame, sessionTotals } from "../src/session.mjs";

// The doubles fixture as a session row. It predates connect codes, so each test gives its players codes of its own.
const game = new SlippiGame("slp/doubles.slp");
const row = sessionGame(computeDoublesStats(game), game.getSettings(), game.getMetadata());
const withCodes = (key, codes) => ({ ...row, key, players: row.players.map((p, i) => ({ ...p, code: codes[i] })) });

test("a session pools each figure by summing, a ratio by its count and total", () => {
  const codes = ["AAA#1", "BBB#2", "CCC#3", "DDD#4"];
  const totals = sessionTotals([withCodes("one", codes), withCodes("two", codes)]);
  assert.equal(totals.games, 2);
  assert.equal(totals.players.length, 4);
  for (const p of row.players) {
    const pooled = totals.players.find((t) => t.code === codes[row.players.indexOf(p)]);
    assert.equal(pooled.games, 2);
    assert.equal(pooled.kos, 2 * p.kos);
    assert.equal(pooled.deaths, 2 * p.deaths);
    assert.equal(pooled.damage, 2 * p.damage);
    assert.equal(pooled.wins, p.won ? 2 : 0);
    // The 2v1s (src/outnumbered.mjs) summed the same way.
    assert.ok(p.twoVOne);
    for (const k of ["count", "frames", "tookStock", "partnerBack", "lostStock"]) assert.equal(pooled.twoVOne[k], 2 * p.twoVOne[k]);
    assert.equal(pooled.twoVOne.games, 2);
    // The doubled punishes and kills on a partner's damage (src/teamwork.mjs) too.
    assert.ok(p.teamplay);
    for (const k of ["doubled", "punishedOn", "killsOnPartnerDamage", "killsSetUp", "partnerOpenings", "partnerOpeningsJoined", "damageOnPartnerOpenings"]) assert.equal(pooled.teamplay[k], 2 * p.teamplay[k]);
    assert.equal(pooled.teamplay.games, 2);
    for (const [key, r] of Object.entries(p.ratios)) {
      assert.equal(pooled.ratios[key].count, 2 * r.count);
      assert.equal(pooled.ratios[key].total, 2 * r.total);
      assert.equal(pooled.ratios[key].ratio, r.total ? r.count / r.total : null);
    }
  }
  // Each team of two coded players is a pairing; the winning one won both games.
  assert.equal(totals.pairings.length, 2);
  const winners = row.players.filter((p) => p.won).map((p) => codes[row.players.indexOf(p)]).sort();
  assert.deepEqual(totals.pairings.find((pair) => pair.wins === 2)?.codes, winners);
});

test("a session matches players by connect code only, and skips a game read twice", () => {
  const totals = sessionTotals([withCodes("same", ["AAA#1", null, "CCC#3", null]), withCodes("same", ["AAA#1", null, "CCC#3", null]), row]);
  assert.equal(totals.duplicates, 1);
  assert.equal(totals.games, 2);
  assert.deepEqual(totals.players.map((p) => [p.code, p.games]), [["AAA#1", 1], ["CCC#3", 1]]);
  // Two code-less players in the first game and all four in the fixture's own: never merged.
  assert.equal(totals.uncoded.length, 6);
  assert.equal(totals.pairings.length, 0);
});
