// SPDX-License-Identifier: LGPL-3.0-or-later
//
// A night of games pooled per player: what the page's session view shows once two or more games are read.
//
// Two steps, both here so that every figure the page shows stays this code's (web/src/buildReport.ts says why):
// sessionGame() keeps the little a session needs of one game's computeDoublesStats output, and the page's worker
// sends it with that game's report; sessionTotals() pools any number of them.
//
// A ratio is pooled by summing its count and its total and dividing once, never by averaging the games' ratios:
// a player's openings per kill over a 2-kill game and a 9-kill game is (all openings) / (all kills).
//
// A player is matched across games by connect code alone (the improvements plan's recommendation, taken 4 Dec 2026
// under the owner's "keep building the plan out", OUTSTANDING.md 7a, "The session view"): a nametag or a display
// name is anybody's to type, and a wrong merge is worse than none. A player with no code -- an offline game, or a
// replay from before Slippi recorded one -- is counted apart, in `uncoded`, not merged.

/** Major.minor.build compared as numbers; true where `version` is at least `atLeast`. */
function versionAtLeast(version, atLeast) {
  const a = String(version ?? "0").split(".").map(Number);
  const b = atLeast.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return true;
}

const RATIO_KEYS = {
  openingConversion: "successfulConversions",
  openingsPerKill: "openingsPerKill",
  damagePerOpening: "damagePerOpening",
  neutralWins: "neutralWinRatio",
  counterHits: "counterHitRatio",
  beneficialTrades: "beneficialTradeRatio",
};

/**
 * What a session keeps of one game: its key (to skip a file read twice) and per player the code, team, win and the
 * figures that pool. `stats` is computeDoublesStats's output; `metadata` may be null.
 */
export function sessionGame(stats, settings, metadata) {
  const players = settings.players ?? [];
  const winners = new Set(stats.result?.winners ?? []);
  // The L-cancel field is in the replay from Slippi 2.0.0 (the replay spec, SPEC.md, post-frame 0x33); before it
  // every aerial reads as neither, and the rate would read 0 of 0, so it is not pooled.
  const lCancelRecorded = versionAtLeast(settings.slpVersion, "2.0.0");
  const codes = players.map((p) => p.connectCode || "").join(",");
  return {
    key: `${metadata?.startAt ?? ""}|${settings.randomSeed ?? ""}|${codes}`,
    startAt: metadata?.startAt ?? null,
    isTeams: Boolean(settings.isTeams),
    ending: stats.result?.ending ?? "unclear",
    players: players.map((p) => {
      const o = stats.overall.find((row) => row.playerIndex === p.playerIndex);
      const actions = stats.actionCounts.find((row) => row.playerIndex === p.playerIndex);
      const ratios = {};
      for (const [key, field] of Object.entries(RATIO_KEYS)) ratios[key] = { count: o?.[field]?.count ?? 0, total: o?.[field]?.total ?? 0 };
      return {
        playerIndex: p.playerIndex,
        code: p.connectCode || null,
        teamId: settings.isTeams ? p.teamId : null,
        won: winners.has(p.playerIndex),
        kos: o?.koCount ?? 0,
        deaths: stats.knockouts.filter((k) => k.victimIndex === p.playerIndex).length,
        damage: o?.totalDamage ?? 0,
        openings: o?.conversionCount ?? 0,
        ratios,
        lCancel: lCancelRecorded && actions ? { success: actions.lCancelCount.success, fail: actions.lCancelCount.fail } : null,
        // The player's 2v1s (src/outnumbered.mjs), null outside a teams game of two teams of two.
        twoVOne: twoVOneOf(stats, p.playerIndex),
        // Punishes on them both opponents hit in, and kills finished on and set up for a partner (src/teamwork.mjs), null outside a teams game.
        teamplay: teamplayOf(stats, p.playerIndex),
      };
    }),
  };
}

const TWO_V_ONE_KEYS = ["count", "frames", "damageDealt", "damageTaken", "tookStock", "partnerBack", "lostStock"];

// The partner's openings, how many of them this player landed a hit in and the damage they added there (src/teamwork.mjs),
// kept since 1 Jan 2027 for the history's duo card; a game kept before then has none, and pools them as 0.
const TEAMPLAY_KEYS = ["doubled", "punishedOn", "killsOnPartnerDamage", "killsSetUp", "partnerOpenings", "partnerOpeningsJoined", "damageOnPartnerOpenings"];

function teamplayOf(stats, playerIndex) {
  const row = stats.teamwork?.players.find((t) => t.playerIndex === playerIndex);
  return row ? Object.fromEntries(TEAMPLAY_KEYS.map((k) => [k, row[k] ?? 0])) : null;
}

function twoVOneOf(stats, playerIndex) {
  const row = stats.outnumbered?.players.find((o) => o.playerIndex === playerIndex);
  return row ? Object.fromEntries(TWO_V_ONE_KEYS.map((k) => [k, row[k]])) : null;
}

const ratioOf = ({ count, total }) => ({ count, total, ratio: total ? count / total : null });

/**
 * Pools sessionGame() rows. A game whose key was seen already is skipped and counted in `duplicates`. Returns the
 * players matched by code (most games first), the teams of two coded players and how they did, and the players with
 * no code, by game.
 */
export function sessionTotals(games) {
  const seen = new Set();
  const byCode = new Map();
  const pairs = new Map();
  const uncoded = [];
  let counted = 0;
  let duplicates = 0;
  games.forEach((game, gameIndex) => {
    if (seen.has(game.key)) {
      duplicates++;
      return;
    }
    seen.add(game.key);
    counted++;
    for (const p of game.players) {
      if (!p.code) {
        uncoded.push({ gameIndex, playerIndex: p.playerIndex });
        continue;
      }
      let row = byCode.get(p.code);
      if (!row) {
        row = { code: p.code, games: 0, wins: 0, kos: 0, deaths: 0, damage: 0, openings: 0, ratios: {}, lCancel: { success: 0, fail: 0, games: 0 }, twoVOne: null, teamplay: null, appearances: [] };
        for (const key of Object.keys(RATIO_KEYS)) row.ratios[key] = { count: 0, total: 0 };
        byCode.set(p.code, row);
      }
      row.games++;
      if (p.won) row.wins++;
      row.kos += p.kos;
      row.deaths += p.deaths;
      row.damage += p.damage;
      row.openings += p.openings;
      for (const key of Object.keys(RATIO_KEYS)) {
        row.ratios[key].count += p.ratios[key].count;
        row.ratios[key].total += p.ratios[key].total;
      }
      if (p.lCancel) {
        row.lCancel.success += p.lCancel.success;
        row.lCancel.fail += p.lCancel.fail;
        row.lCancel.games++;
      }
      if (p.twoVOne) {
        row.twoVOne ??= { ...Object.fromEntries(TWO_V_ONE_KEYS.map((k) => [k, 0])), games: 0 };
        for (const k of TWO_V_ONE_KEYS) row.twoVOne[k] += p.twoVOne[k];
        row.twoVOne.games++;
      }
      if (p.teamplay) {
        row.teamplay ??= { ...Object.fromEntries(TEAMPLAY_KEYS.map((k) => [k, 0])), games: 0 };
        for (const k of TEAMPLAY_KEYS) row.teamplay[k] += p.teamplay[k] ?? 0;
        row.teamplay.games++;
      }
      row.appearances.push({ gameIndex, playerIndex: p.playerIndex });
    }
    // A team of two with both codes: the pairing, and whether it won.
    if (game.isTeams) {
      const teams = new Map();
      for (const p of game.players) if (p.teamId != null) teams.set(p.teamId, [...(teams.get(p.teamId) ?? []), p]);
      for (const members of teams.values()) {
        if (members.length !== 2 || members.some((m) => !m.code)) continue;
        const codes = members.map((m) => m.code).sort();
        const key = codes.join("+");
        const pair = pairs.get(key) ?? { codes, games: 0, wins: 0 };
        pair.games++;
        if (members.some((m) => m.won)) pair.wins++;
        pairs.set(key, pair);
      }
    }
  });
  const players = [...byCode.values()]
    .map((row) => ({ ...row, ratios: Object.fromEntries(Object.entries(row.ratios).map(([k, r]) => [k, ratioOf(r)])), lCancel: row.lCancel.games ? { ...row.lCancel, ratio: row.lCancel.success + row.lCancel.fail ? row.lCancel.success / (row.lCancel.success + row.lCancel.fail) : null } : null }))
    .sort((a, b) => b.games - a.games || a.code.localeCompare(b.code));
  return { games: counted, duplicates, players, pairings: [...pairs.values()].sort((a, b) => b.games - a.games || a.codes.join().localeCompare(b.codes.join())), uncoded };
}
