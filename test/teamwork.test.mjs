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

test("a player's doubled punishes are the opponents' two-player punishes on them, and a kill on a partner's damage counts once each side", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const { teamwork, knockouts } = computeDoublesStats(game);
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const rows = new Map(teamwork.players.map((p) => [p.playerIndex, p]));
  for (const team of teamwork.teams) {
    // Every punish on an opponent has one victim, on the other team: its two-player punishes are its victims' doubled.
    const victims = settings.players.filter((p) => p.teamId !== team.teamId).map((p) => rows.get(p.playerIndex));
    assert.equal(victims.reduce((s, v) => s + v.doubled, 0), team.shared.count, `team ${team.teamId} two-player = victims doubled`);
    assert.equal(victims.reduce((s, v) => s + v.punishedOn, 0), team.punishes, `team ${team.teamId} punishes = victims punished`);
    // A kill on a partner's damage is the partner's kill set up: the team's two sums agree, and stay under its kills.
    const members = settings.players.filter((p) => p.teamId === team.teamId).map((p) => rows.get(p.playerIndex));
    const finished = members.reduce((s, m) => s + m.killsOnPartnerDamage, 0);
    assert.equal(finished, members.reduce((s, m) => s + m.killsSetUp, 0));
    const teamKills = knockouts.filter((k) => k.killerIndex != null && teamOf.get(k.killerIndex) === team.teamId && teamOf.get(k.victimIndex) !== team.teamId).length;
    assert.ok(finished <= teamKills, `team ${team.teamId}: ${finished} of ${teamKills} kills`);
  }
});
