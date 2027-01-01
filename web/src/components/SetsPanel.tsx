import { useMemo } from "react";
import type { GameReport, GameSet, SessionGame } from "../report";
import { sessionSets } from "@sds/sets.mjs";
import { Hint } from "./Hint";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/**
 * The night's sets (src/sets.mjs): each run of games with the same four players, in the order played, its score where the
 * teams stayed the same and each pairing's where they rotated, and its games, each a button to that game.
 */
export function SetsPanel({
  reports,
  nameOf,
  me,
  gameNumber,
  onOpenGame,
}: {
  reports: GameReport[];
  nameOf: (code: string) => string;
  me: ReadonlySet<string>;
  gameNumber: (index: number) => number;
  onOpenGame: (index: number) => void;
}) {
  const sets = useMemo(() => sessionSets(reports.map((r) => r.session as SessionGame)) as GameSet[], [reports]);
  const shown = sets.filter((s) => s.games.length >= 2);
  if (shown.length === 0) return null;
  const lone = sets.length - shown.length;
  const team = (codes: string[]) => codes.map(nameOf).join(" & ");
  const mine = (codes: string[]) => codes.some((c) => me.has(c));
  // The visitor's side first, where they played.
  const ordered = (p: GameSet["pairings"][number]) => (mine(p.teams[1]) && !mine(p.teams[0]) ? { teams: [p.teams[1], p.teams[0]], wins: [p.wins[1], p.wins[0]] } : p);

  return (
    <section className="panel sets" aria-labelledby="session-sets">
      <div className="heading-row">
        <h3 id="session-sets" className="section-heading">
          Sets
        </h3>
        <Hint
          label="sets"
          text="Games in a row with the same four players, matched by connect code, make a set; a different four, or more than 20 minutes from one game's start to the next, starts another. Where the teams stayed the same the set has one score; where partners rotated, each pairing has its own, and each player's games won are counted."
        />
      </div>
      <ol className="sets-list">
        {shown.map((set, n) => {
          const yours = set.codes.filter((c) => me.has(c));
          const you = yours.length === 1 ? yours[0] : undefined;
          const youWins = set.players.find((p) => p.code === you)?.wins ?? 0;
          const fixed = set.fixed ? ordered(set.pairings[0]) : null;
          return (
            <li key={set.games[0]}>
              <p className="set-head">
                <strong>Set {n + 1}</strong>{" "}
                <span className="muted">
                  · {time(set.start)}
                  {set.end !== set.start && `–${time(set.end)}`} · {set.games.length} games · {set.fixed ? "same teams" : "rotating partners"}
                </span>
              </p>
              {fixed ? (
                <p className="set-score">
                  <span className={fixed.wins[0] > fixed.wins[1] ? "set-winner" : undefined}>{team(fixed.teams[0])}</span>{" "}
                  <strong className="num">
                    {fixed.wins[0]}–{fixed.wins[1]}
                  </strong>{" "}
                  <span className={fixed.wins[1] > fixed.wins[0] ? "set-winner" : undefined}>{team(fixed.teams[1])}</span>
                  {you && <span className="muted"> · {fixed.wins[0] > fixed.wins[1] ? "you won the set" : fixed.wins[0] < fixed.wins[1] ? "you lost the set" : "level"}</span>}
                </p>
              ) : (
                <>
                  <table className="set-pairings small">
                    <caption className="visually-hidden">Each pairing's games won in set {n + 1}</caption>
                    <tbody>
                      {set.pairings.map((raw) => {
                        const p = ordered(raw);
                        return (
                          <tr key={raw.teams.flat().join(",")}>
                            <th scope="row">
                              <span className={p.wins[0] > p.wins[1] ? "set-winner" : undefined}>{team(p.teams[0])}</span> <span className="muted">vs</span>{" "}
                              <span className={p.wins[1] > p.wins[0] ? "set-winner" : undefined}>{team(p.teams[1])}</span>
                            </th>
                            <td className="num">
                              {p.wins[0]}–{p.wins[1]}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="small">
                    <span className="muted">Games won:</span>{" "}
                    {[...set.players]
                      .sort((a, b) => b.wins - a.wins)
                      .map((p) => `${nameOf(p.code)}: ${p.wins}`)
                      .join(" · ")}
                    {you && <span className="muted"> · you won {youWins} of {set.games.length}</span>}
                  </p>
                </>
              )}
              <p className="set-games small">
                <span className="muted">Games</span>{" "}
                {set.games.map((i) => (
                  <button key={i} type="button" className="set-game" onClick={() => onOpenGame(i)} aria-label={`Open game ${gameNumber(i)}, ${reports[i].stage}`} title={reports[i].stage}>
                    {gameNumber(i)}
                  </button>
                ))}
              </p>
            </li>
          );
        })}
      </ol>
      {lone > 0 && (
        <p className="muted small">
          {lone} game{lone === 1 ? "" : "s"} had no game by the same four within 20 minutes before or after, so {lone === 1 ? "is" : "are"} in no set.
        </p>
      )}
    </section>
  );
}
