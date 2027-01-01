import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { statsFromReplay } from "../src/statsFromReplay.mjs";
import { gameTimeline } from "../src/timeline.mjs";

// The page's game timeline (src/timeline.mjs, 31 Dec 2026): the points are the replay's own percent, and each credited
// hit is exactly the rise in its victim's percent on its frame.
test("a game timeline's hits are the percent's rises, and the punish hits are the move entries' damage", () => {
  const { game, settings, stats } = statsFromReplay("slp/doubles.slp", SlippiGame);
  const t = gameTimeline(game.getFrames(), settings, stats);
  assert.equal(t.players.length, 4);
  const hitAt = new Map();
  for (let i = 0; i < t.hits.length; i += 4) {
    assert.ok(i === 0 || t.hits[i] >= t.hits[i - 4], "hits in frame order");
    const key = `${t.hits[i]}:${t.hits[i + 1]}`;
    hitAt.set(key, (hitAt.get(key) ?? 0) + t.hits[i + 3]);
  }
  let matched = 0;
  for (const p of t.players) {
    for (let i = 3; i < p.points.length; i += 3) {
      const [frame, percent, stocks] = p.points.slice(i, i + 3);
      const [, before, stocksBefore] = p.points.slice(i - 3, i);
      const hit = hitAt.get(`${frame}:${p.index}`);
      if (hit == null) continue;
      assert.equal(stocks, stocksBefore);
      assert.ok(Math.abs(hit - (percent - before)) < 0.011, `frame ${frame}: hit ${hit} against a rise of ${percent - before}`);
      matched++;
    }
  }
  assert.equal(matched, 123, "every credited hit found at a rise");
  // The punish hits, victim by victim, against the conversions' move entries.
  for (const victim of settings.players.map((p) => p.playerIndex)) {
    const hits = stats.punishHits.filter((h) => h.victimIndex === victim).reduce((s, h) => s + h.damage, 0);
    const moves = stats.conversions.filter((c) => c.playerIndex === victim).flatMap((c) => c.moves).reduce((s, m) => s + m.damage, 0);
    assert.ok(Math.abs(hits - moves) < 1e-9);
  }
});
