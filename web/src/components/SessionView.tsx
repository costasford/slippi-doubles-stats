import type { GameReport, SessionTotals } from "../report";
import { DASH, countWithShare, fixed, ratioPercent } from "../lib/format";
import { Hint } from "./Hint";

/**
 * Every game read, pooled per player by src/session.mjs's sessionTotals(): the page only joins its rows to names and
 * characters. `reports` is the list sessionTotals was given, in the same order, so a row's appearances index into it.
 */
export function SessionView({ totals, reports, hideNames = false }: { totals: SessionTotals; reports: GameReport[]; hideNames?: boolean }) {
  // A code's name and characters, read off the games it played in: the latest game's name, every character played.
  const who = new Map<string, { name: string; characters: string[] }>();
  for (const row of totals.players) {
    const seen = row.appearances.map(({ gameIndex, playerIndex }) => reports[gameIndex]?.players.find((p) => p.index === playerIndex)).filter((p) => p != null);
    who.set(row.code, { name: seen[seen.length - 1]?.name ?? row.code, characters: [...new Set(seen.map((p) => p.characterShort))] });
  }
  // With names hidden a player is their row's number, the code not shown.
  const nameOf = (code: string) => (hideNames ? `Player ${totals.players.findIndex((p) => p.code === code) + 1}` : (who.get(code)?.name ?? code));
  const uncodedGames = new Set(totals.uncoded.map((u) => u.gameIndex)).size;

  return (
    <article className="game session">
      <header className="game-header">
        <h2>
          Session <span className="muted">· {totals.games} games</span>
        </h2>
        <p className="muted small">
          Every game read, added up per player. A player is matched from game to game by connect code only.
          {totals.duplicates > 0 && ` ${totals.duplicates} game${totals.duplicates === 1 ? " was" : "s were"} read twice and counted once.`}
        </p>
        {totals.uncoded.length > 0 && (
          <p className="scope-notice small" role="note">
            {totals.uncoded.length} player{totals.uncoded.length === 1 ? "" : "s"} in {uncodedGames} game{uncodedGames === 1 ? "" : "s"} had no connect code (an offline game, or a
            replay from before Slippi recorded one), so {totals.uncoded.length === 1 ? "is" : "are"} left out here: a name or tag is anybody&apos;s to type, and a
            wrong match would be worse than none. Their games are still in their own tabs.
          </p>
        )}
      </header>

      {totals.players.length > 0 ? (
        <section className="panel" aria-labelledby="session-players">
          <h2 id="session-players">Players</h2>
          <div className="table-scroll">
            <table className="stats-table session-table">
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col" className="num">Games</th>
                  <th scope="col" className="num">Wins</th>
                  <th scope="col" className="num">Kills</th>
                  <th scope="col" className="num">Deaths</th>
                  <th scope="col" className="num">Damage</th>
                  <th scope="col" className="num">
                    Openings / kill <Hint label="Openings / kill" text="All this player's openings over all the kills that ended a punish they finished, across the games: pooled, not an average of each game's figure." />
                  </th>
                  <th scope="col" className="num">Damage / opening</th>
                  <th scope="col" className="num">Opening conversion</th>
                  <th scope="col" className="num">Neutral wins</th>
                  <th scope="col" className="num">
                    L-cancel <Hint label="L-cancel" text="Over the games whose replays record it (Slippi 2.0 and later)." />
                  </th>
                </tr>
              </thead>
              <tbody>
                {totals.players.map((p) => (
                  <tr key={p.code}>
                    <th scope="row">
                      <span className="character">{nameOf(p.code)}</span> {!hideNames && <span className="muted small">{p.code}</span>}
                      <div className="muted small">{who.get(p.code)?.characters.join(", ")}</div>
                    </th>
                    <td className="num">{p.games}</td>
                    <td className="num">{p.wins}</td>
                    <td className="num">{p.kos}</td>
                    <td className="num">{p.deaths}</td>
                    <td className="num">{p.damage.toFixed(1)}%</td>
                    <td className="num">{fixed(p.ratios.openingsPerKill.ratio)}</td>
                    <td className="num">{fixed(p.ratios.damagePerOpening.ratio)}</td>
                    <td className="num">{ratioPercent(p.ratios.openingConversion)}</td>
                    <td className="num">{countWithShare(p.ratios.neutralWins)}</td>
                    <td className="num">{p.lCancel?.ratio != null ? `${Math.round(p.lCancel.ratio * 100)}% (${p.lCancel.success} / ${p.lCancel.success + p.lCancel.fail})` : DASH}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="muted">No player in these games has a connect code, so none can be matched across them.</p>
      )}

      {totals.pairings.length > 0 && (
        <section className="panel" aria-labelledby="session-pairings">
          <h2 id="session-pairings">Teams</h2>
          <div className="table-scroll">
            <table className="stats-table session-table">
              <thead>
                <tr>
                  <th scope="col">Team</th>
                  <th scope="col" className="num">Games</th>
                  <th scope="col" className="num">Wins</th>
                  <th scope="col" className="num">Win rate</th>
                </tr>
              </thead>
              <tbody>
                {totals.pairings.map((pair) => (
                  <tr key={pair.codes.join("+")}>
                    <th scope="row">{pair.codes.map(nameOf).join(" & ")}</th>
                    <td className="num">{pair.games}</td>
                    <td className="num">{pair.wins}</td>
                    <td className="num">{Math.round((pair.wins / pair.games) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </article>
  );
}
