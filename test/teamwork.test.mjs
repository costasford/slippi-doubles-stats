import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";

test("teamwork counts a team's punishes as its players' openings, and a partner's as the teammate's", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const { teamwork, overall } = computeDoublesStats(game);
  const openings = new Map(overall.map((o) => [o.playerIndex, o.conversionCount]));
  for (const team of teamwork.teams) {
    const members = settings.players.filter((p) => p.teamId === team.teamId).map((p) => p.playerIndex);
    assert.equal(team.punishes, members.reduce((s, i) => s + openings.get(i), 0), `team ${team.teamId} punishes`);
    assert.equal(team.shared.count + team.solo.count, team.punishes);
    for (const i of members) {
      const partner = members.find((j) => j !== i);
      const row = teamwork.players.find((p) => p.playerIndex === i);
      assert.equal(row.partnerOpenings, openings.get(partner), `P${i} partner openings`);
      assert.ok(row.partnerOpeningsJoined <= row.partnerOpenings);
    }
  }
});
