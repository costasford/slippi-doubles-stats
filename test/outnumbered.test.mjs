import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

// A fighter in play: a post, and a state from RebirthWait (13) on (src/outnumbered.mjs).
const inPlay = (frame, i) => (frame?.players?.[i]?.post?.actionStateId ?? -1) >= 13;

test("a 2v1 is a run of frames with the player and both opponents in play and the partner out, ended as the next frame says", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const frames = game.getFrames();
  const { outnumbered, knockouts } = computeDoublesStats(game);
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const ids = settings.players.map((p) => p.playerIndex);
  assert.ok(outnumbered.situations.length > 0);
  for (const s of outnumbered.situations) {
    const p = s.playerIndex;
    const partner = ids.find((j) => j !== p && teamOf.get(j) === teamOf.get(p));
    const opponents = ids.filter((j) => teamOf.get(j) !== teamOf.get(p));
    for (let k = s.startFrame; k < s.startFrame + s.frames; k++) {
      assert.ok(inPlay(frames[k], p) && !inPlay(frames[k], partner) && opponents.every((o) => inPlay(frames[k], o)), `P${p} f${k}`);
    }
    // The frame before the run is not alone either, and the run ends as the frame after it says.
    const before = frames[s.startFrame - 1];
    assert.ok(!(inPlay(before, p) && !inPlay(before, partner) && opponents.every((o) => inPlay(before, o))), `P${p} starts at f${s.startFrame}`);
    if (s.end === "took-stock") assert.ok(knockouts.some((ko) => opponents.includes(ko.victimIndex) && Math.abs(ko.frame - s.endFrame) <= 2), `P${p} took a stock at f${s.endFrame}`);
    if (s.end === "lost-stock") assert.ok(knockouts.some((ko) => ko.victimIndex === p && Math.abs(ko.frame - s.endFrame) <= 2), `P${p} lost a stock at f${s.endFrame}`);
    if (s.end === "partner-back") assert.ok(inPlay(frames[s.endFrame], partner));
  }
  // Each player's row is their situations added up.
  for (const row of outnumbered.players) {
    const mine = outnumbered.situations.filter((s) => s.playerIndex === row.playerIndex);
    assert.equal(row.count, mine.length);
    assert.equal(row.count, row.lostStock + row.tookStock + row.partnerBack + row.gameEnded);
    assert.equal(row.frames, mine.reduce((n, s) => n + s.frames, 0));
    assert.ok(Math.abs(row.damageDealt - mine.reduce((n, s) => n + s.damageDealt, 0)) < 1e-9);
  }
});

test("there is no 2v1 outside a teams game", () => {
  const { outnumbered } = computeDoublesStats(new SlippiGame("slp/pummel.slp"));
  assert.equal(outnumbered, null);
});
