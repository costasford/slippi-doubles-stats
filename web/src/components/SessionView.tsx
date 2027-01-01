import type { GameReport, Highlight, SessionTotals } from "../report";
import { DASH, countWithShare, fixed, ratioPercent } from "../lib/format";
import { Hint } from "./Hint";
import { SetsPanel } from "./SetsPanel";
import { HighlightsPanel, type HighlightGame } from "./Highlights";

/**
 * Every game read, pooled per player by src/session.mjs's sessionTotals(): the page only joins its rows to names and
 * characters. `reports` is the list sessionTotals was given, in the same order, so a row's appearances index into it.
 */
export function SessionView({
  totals,
  reports,
  hideNames = false,
  me = new Set(),
  gameNumber = (i) => i + 1,
  onOpenGame = () => {},
  highlightGames,
  onShowHighlight = () => {},
}: {
  totals: SessionTotals;
  reports: GameReport[];
  hideNames?: boolean;
  me?: ReadonlySet<string>;
  /** A game's number as its tab names it, by its index in `reports`. */
  gameNumber?: (index: number) => number;
  onOpenGame?: (index: number) => void;
  /** The games as the page shows them (names hidden where they are), in `reports`' order, with where each came from: the
   * night's highlights are picked over them. */
  highlightGames?: HighlightGame[];
  /** A night card's "Show": the game by its index in `reports`, and the highlight. */
  onShowHighlight?: (index: number, highlight: Highlight) => void;
}) {
  // A code's name and characters, read off the games it played in: the latest game's name, every character played.
  const who = new Map<string, { name: string; characters: string[] }>();
  for (const row of totals.players) {
    const seen = row.appearances.map(({ gameIndex, playerIndex }) => reports[gameIndex]?.players.find((p) => p.index === playerIndex)).filter((p) => p != null);
    who.set(row.code, { name: seen[seen.length - 1]?.name ?? row.code, characters: [...new Set(seen.map((p) => p.characterShort))] });
  }
  // With names hidden a player is their row's number, the code not shown.
  const nameOf = (code: string) => (hideNames ? `Player ${totals.players.findIndex((p) => p.code === code) + 1}` : (who.get(code)?.name ?? code));
  // The players marked "this is me" (web/src/lib/me.ts) first; the rest as sessionTotals ordered them.
  const rows = [...totals.players].sort((a, b) => Number(me.has(b.code)) - Number(me.has(a.code)));
  const anyTwoVOne = totals.players.some((p) => (p.twoVOne?.count ?? 0) > 0);
  const anyTeamplay = totals.players.some((p) => p.teamplay);
  const uncodedGames = new Set(totals.uncoded.map((u) => u.gameIndex)).size;

  return (
    <article className="game session" aria-labelledby="session-title">
      <header className="game-header">
        <h2 id="session-title">
          Session <span className="muted">· {totals.games} game{totals.games === 1 ? "" : "s"}</span>
        </h2>
        <p className="muted small">
          Every game read, added up per player. A player is matched from game to game by connect code only.
          {totals.duplicates > 0 && ` ${totals.duplicates} game${totals.duplicates === 1 ? " was" : "s were"} read twice and counted once.`}
        </p>
        {totals.uncoded.length > 0 && (
          <p className="scope-notice small" role="note">
            {totals.uncoded.length} player{totals.uncoded.length === 1 ? "" : "s"} in {uncodedGames} game{uncodedGames === 1 ? "" : "s"} had no connect code (an offline game, or a
            replay from before Slippi recorded one), so {totals.uncoded.length === 1 ? "is" : "are"} left out here: a name or tag is anybody&apos;s to type, and a
            wrong match would be worse than none. Their games are still shown below.
          </p>
        )}
      </header>

      {highlightGames && <HighlightsPanel games={highlightGames} onShow={onShowHighlight} />}

      {totals.players.length > 0 ? (
        <section className="panel" aria-labelledby="session-players">
          <h3 id="session-players" className="section-heading">Players</h3>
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
                  <th scope="col" className="num" aria-label="Openings / kill">
                    Openings / kill <Hint label="Openings / kill" text="All this player's openings over all the kills that ended a punish they finished, across the games: pooled, not an average of each game's figure." />
                  </th>
                  <th scope="col" className="num">Damage / opening</th>
                  <th scope="col" className="num">Opening conversion</th>
                  <th scope="col" className="num">Neutral wins</th>
                  <th scope="col" className="num" aria-label="L-cancel">
                    L-cancel <Hint label="L-cancel" text="Over the games whose replays record it (Slippi 2.0 and later)." />
                  </th>
                  {anyTeamplay && (
                    <>
                      <th scope="col" className="num" aria-label="Doubled">
                        Doubled <Hint label="Doubled" text="Punishes on this player opened by an opponent, and how many of them both opponents landed a hit in, over the teams games." />
                      </th>
                      <th scope="col" className="num" aria-label="Kills finished / set up">
                        Kills finished / set up{" "}
                        <Hint label="Kills finished / set up" text="Finished: this player's kills on a stock their partner had done more of the damage to. Set up: their partner's kills on a stock this player had done more to. Over the teams games." />
                      </th>
                    </>
                  )}
                  {anyTwoVOne && (
                    <th scope="col" className="num" aria-label="2v1: took / back / lost">
                      2v1: took / back / lost{" "}
                      <Hint
                        label="2v1"
                        text="Times this player fought both opponents alone while their partner was out, by how each ended: an opponent lost a stock, the partner came back, or this player lost a stock. Over the teams games of two teams of two."
                      />
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.code} className={me.has(p.code) ? "me" : undefined}>
                    <th scope="row">
                      <span className="character">{nameOf(p.code)}</span> {!hideNames && <span className="muted small">{p.code}</span>}
                      {me.has(p.code) && <span className="you">You</span>}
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
                    {anyTeamplay && (
                      <>
                        <td className="num">{p.teamplay ? `${p.teamplay.doubled} / ${p.teamplay.punishedOn}` : DASH}</td>
                        <td className="num">{p.teamplay ? `${p.teamplay.killsOnPartnerDamage} / ${p.teamplay.killsSetUp}` : DASH}</td>
                      </>
                    )}
                    {anyTwoVOne && <td className="num">{p.twoVOne ? `${p.twoVOne.tookStock} / ${p.twoVOne.partnerBack} / ${p.twoVOne.lostStock}` : DASH}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="muted">No player in these games has a connect code, so none can be matched across them.</p>
      )}

      <SetsPanel reports={reports} nameOf={nameOf} me={me} gameNumber={gameNumber} onOpenGame={onOpenGame} />

      {totals.pairings.length > 0 && (
        <section className="panel" aria-labelledby="session-pairings">
          <h3 id="session-pairings" className="section-heading">Teams</h3>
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
