// SPDX-License-Identifier: LGPL-3.0-or-later
//
// A night's games grouped into sets: a run of games with the same four players, in the order they were played.
//
// A set ends where the four change, or after a break: the next game starting more than SET_BREAK_MS after the last one
// started. A game that is not two teams of two with every player's connect code is in no set and breaks none: the kept
// history holds only the visitor's teams games, so a game between two of them may simply not be there, and the session
// view groups the same way. Inside a set the
// teams may stay the same or rotate, and both are common. Measured over the owner's collections
// (.cache/debug/sets/gaps.mjs, 31 Dec 2026, output in gaps.txt): D:/Slippi/doubles had 4,920 consecutive pairs of games
// by the same four, a median 175 s start to start and 319 s at the 99th percentile; 4 came more than 15 minutes after
// the last one started, the same 4 at 20 and at 30 minutes (2 over an hour); of its 362
// runs of the same four, 203 kept one pair of teams throughout and 159 changed them (133 played all three pairings).
// D:/Slippi/2026-10's 273 pairs were all under 310 s, 16 of its 23 runs playing all three pairings. So the break is 20
// minutes: any threshold from 15 to 30 minutes splits the same 4 pairs.
//
// Players are matched by connect code alone, as src/session.mjs matches them: a name is anybody's to type.

/** A pause longer than this between one game's start and the next's ends a set (measured above). */
export const SET_BREAK_MS = 20 * 60 * 1000;

/** A game's two teams as sorted code pairs, sorted: null unless it is two teams of two, every player coded. */
function teamsOf(game) {
  if (!game.isTeams || game.startAt == null || game.players.length !== 4) return null;
  const byTeam = new Map();
  for (const p of game.players) {
    if (!p.code || p.teamId == null) return null;
    byTeam.set(p.teamId, [...(byTeam.get(p.teamId) ?? []), p]);
  }
  const teams = [...byTeam.values()];
  if (teams.length !== 2 || teams.some((t) => t.length !== 2)) return null;
  return teams
    .map((t) => ({ codes: t.map((p) => p.code).sort(), won: t.some((p) => p.won) }))
    .sort((a, b) => (a.codes.join("+") < b.codes.join("+") ? -1 : 1));
}

/**
 * The sets among `games` (src/session.mjs's session games, or any objects with its key, startAt, isTeams and players'
 * code, teamId and won), in the order played. A game read twice is counted once. Each set:
 *   games     indices into `games`, in the order played
 *   codes     the four, sorted
 *   start/end the first and last game's startAt
 *   fixed     one pair of teams throughout
 *   pairings  each pair of teams played, in the order first played: their codes and each side's wins (a game with no
 *             winner, a draw or a game left early, counts in `games` and neither side's wins)
 *   players   each of the four's games won, in `codes` order
 * A game that cannot be in a set (not two teams of two, a player without a code, no start time) is in none.
 */
export function sessionSets(games) {
  const seen = new Set();
  const placed = [];
  games.forEach((game, index) => {
    if (seen.has(game.key)) return;
    seen.add(game.key);
    const teams = teamsOf(game);
    if (teams) placed.push({ index, game, teams, at: Date.parse(game.startAt) });
  });
  placed.sort((a, b) => a.at - b.at || a.index - b.index);
  const sets = [];
  let open = null;
  for (const g of placed) {
    const four = [...g.teams[0].codes, ...g.teams[1].codes].sort();
    const same = open && open.codes.join(",") === four.join(",") && g.at - open.lastAt <= SET_BREAK_MS;
    if (!same) {
      open = { games: [], codes: four, start: g.game.startAt, end: g.game.startAt, fixed: true, pairings: [], players: four.map((code) => ({ code, wins: 0 })), lastAt: g.at };
      sets.push(open);
    }
    open.games.push(g.index);
    open.end = g.game.startAt;
    open.lastAt = g.at;
    const id = g.teams.map((t) => t.codes.join("+")).join("|");
    let pairing = open.pairings.find((p) => p.id === id);
    if (!pairing) {
      pairing = { id, teams: g.teams.map((t) => t.codes), games: 0, wins: [0, 0] };
      open.pairings.push(pairing);
    }
    pairing.games++;
    g.teams.forEach((t, side) => {
      if (!t.won) return;
      pairing.wins[side]++;
      for (const code of t.codes) open.players.find((p) => p.code === code).wins++;
    });
    open.fixed = open.pairings.length === 1;
  }
  return sets.map(({ lastAt, pairings, ...set }) => ({ ...set, pairings: pairings.map(({ id, ...p }) => p) }));
}
