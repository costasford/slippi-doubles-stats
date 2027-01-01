// SPDX-License-Identifier: LGPL-3.0-or-later
// src/sets.mjs: a night's games grouped into runs of the same four, on made-up session games.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionSets, SET_BREAK_MS } from "../src/sets.mjs";

const T0 = Date.UTC(2026, 11, 31, 20, 0, 0);
/** A teams game at `minutes` after T0: `teams` two pairs of codes, `winner` 0, 1 or null. */
function game(key, minutes, teams, winner) {
  return {
    key,
    startAt: new Date(T0 + minutes * 60_000).toISOString(),
    isTeams: true,
    players: teams.flatMap((pair, side) => pair.map((code, i) => ({ playerIndex: side * 2 + i, code, teamId: side, won: winner === side }))),
  };
}

test("a run of the same four is one set; the same teams throughout make it fixed, with its score", () => {
  const games = [game("a", 0, [["A#1", "B#1"], ["C#1", "D#1"]], 0), game("b", 4, [["D#1", "C#1"], ["B#1", "A#1"]], 0), game("c", 8, [["A#1", "B#1"], ["C#1", "D#1"]], 1)];
  const sets = sessionSets(games);
  assert.equal(sets.length, 1);
  const [set] = sets;
  assert.deepEqual(set.games, [0, 1, 2]);
  assert.equal(set.fixed, true);
  assert.deepEqual(set.pairings, [{ teams: [["A#1", "B#1"], ["C#1", "D#1"]], games: 3, wins: [1, 2] }]);
  assert.deepEqual(set.players, [{ code: "A#1", wins: 1 }, { code: "B#1", wins: 1 }, { code: "C#1", wins: 2 }, { code: "D#1", wins: 2 }]);
});

test("rotating partners stay one set, each pairing scored apart, and a new four or a long break starts another", () => {
  const games = [
    game("a", 0, [["A#1", "B#1"], ["C#1", "D#1"]], 0),
    game("b", 4, [["A#1", "C#1"], ["B#1", "D#1"]], 1),
    game("c", 8, [["A#1", "D#1"], ["B#1", "C#1"]], 0),
    game("d", 12, [["A#1", "E#1"], ["B#1", "C#1"]], 0),
    game("e", 12 + SET_BREAK_MS / 60_000 + 1, [["A#1", "E#1"], ["B#1", "C#1"]], null),
  ];
  const sets = sessionSets(games);
  assert.deepEqual(sets.map((s) => s.games), [[0, 1, 2], [3], [4]]);
  assert.equal(sets[0].fixed, false);
  assert.deepEqual(sets[0].pairings.map((p) => p.wins), [[1, 0], [0, 1], [1, 0]]);
  assert.deepEqual(sets[0].players.map((p) => [p.code, p.wins]), [["A#1", 2], ["B#1", 2], ["C#1", 0], ["D#1", 2]]);
  // A game with no winner counts as played and as nobody's win.
  assert.deepEqual(sets[2].pairings, [{ teams: [["A#1", "E#1"], ["B#1", "C#1"]], games: 1, wins: [0, 0] }]);
});

test("games are put in the order played, a game read twice counts once, and a game that cannot be in a set ends none", () => {
  const uncoded = game("x", 6, [["A#1", "B#1"], ["C#1", "D#1"]], 0);
  uncoded.players[3].code = null;
  const singles = { key: "s", startAt: new Date(T0 + 5 * 60_000).toISOString(), isTeams: false, players: [] };
  const games = [game("b", 4, [["A#1", "B#1"], ["C#1", "D#1"]], 1), uncoded, game("a", 0, [["A#1", "B#1"], ["C#1", "D#1"]], 0), singles, game("a", 0, [["A#1", "B#1"], ["C#1", "D#1"]], 0)];
  const sets = sessionSets(games);
  assert.equal(sets.length, 1);
  assert.deepEqual(sets[0].games, [2, 0]);
  assert.equal(sets[0].start, games[2].startAt);
  assert.equal(sets[0].end, games[0].startAt);
});
