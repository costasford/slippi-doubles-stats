import { useId } from "react";
import type { GameReport } from "../report";
import { DASH } from "../lib/format";
import { orderedPlayers, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { Hint } from "./Hint";

/**
 * Who hit whom: src/hitMatrix.mjs's cells laid out attacker by victim. A player's cells on opponents add up to their
 * Damage done; a cell on their own teammate (or themselves) is friendly fire, shaded. The page only lays out and sums
 * src/'s cells: a row's total is the sum of its cells as shown.
 */
export function HitMatrix({ report }: { report: GameReport }) {
  // Unique per game: every game is on the one page now, so a fixed id would repeat.
  const headingId = useId();
  const players = orderedPlayers(report);
  const { cells, glass } = report.hitMatrix;
  if (cells.length === 0) return null;
  const cellOf = (attacker: number | null, victim: number) => cells.find((c) => c.attacker === attacker && c.victim === victim);
  const teamOf = new Map(players.map((p) => [p.index, p.teamId]));
  // A teammate or oneself. A player's own cell holds only a flinchless hit by their own item -- a bomb of theirs,
  // credited to its owner (src/resolveAttacker.mjs, own-bomb), which src/doublesFlinchless.mjs keeps under its owner;
  // inside a punish the same hit is nobody's, since the conversion computer books no attacker equal to the victim
  // (src/doublesConversionComputer.mjs, `attributed`). A fighter's own move is no hit at all (attachSelfDamage). The
  // own cell is no damage on an opponent: "On opponents" leaves it out, as src/hitMatrix.mjs's test does, so that the
  // row is the player's Damage done. (Until 12 Dec 2026 this read "a teammate, not oneself", and the own cell was
  // counted in "On opponents".)
  const friendly = (attacker: number, victim: number) => attacker === victim || (report.isTeams && teamOf.get(attacker) === teamOf.get(victim));
  const nobody = cells.some((c) => c.attacker == null);
  const rows: (number | null)[] = [...players.map((p) => p.index), ...(nobody ? [null] : [])];
  const onOpponents = (attacker: number) => cells.filter((c) => c.attacker === attacker && !friendly(attacker, c.victim)).reduce((s, c) => s + c.damage, 0);
  const teamTotal = (teamId: number | null) => players.filter((p) => p.teamId === teamId).reduce((s, p) => s + onOpponents(p.index), 0);
  const show = (attacker: number | null, victim: number) => {
    const c = cellOf(attacker, victim);
    if (!c || (c.damage === 0 && c.kos === 0)) return DASH;
    return (
      <>
        {c.damage > 0 && `${c.damage.toFixed(1)}%`}
        {c.kos > 0 && <span className="tag kill">{c.kos === 1 ? "KO" : `${c.kos} KOs`}</span>}
      </>
    );
  };

  return (
    <section className="panel" aria-labelledby={headingId}>
      <div className="heading-row">
        <h3 id={headingId} className="section-heading">
          Who hit whom
        </h3>
        <Hint
          label="Who hit whom"
          text="Damage each player dealt to each other player, and the KOs the game credited. Rows are who hit, columns who was hit. A shaded cell is friendly fire, a teammate's hit or a player's own item's, and is not counted in On opponents. Nobody's row is damage no player could be credited with, and KOs the game credited to nobody, self-destructs among them."
        />
      </div>
      <div className="table-scroll">
        <table className="stats-table matrix">
          <thead>
            <tr>
              <td className="muted small">hit ↓ · was hit →</td>
              {players.map((p) => (
                <th key={p.index} scope="col">
                  <PlayerTag player={p} compact />
                </th>
              ))}
              <th scope="col" className="num">
                On opponents
              </th>
              {report.isTeams && (
                <th scope="col" className="num">
                  Share of team
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((attacker) => {
              const player = attacker == null ? undefined : players.find((p) => p.index === attacker);
              const own = attacker == null ? 0 : onOpponents(attacker);
              const team = player ? teamTotal(player.teamId) : 0;
              return (
                <tr key={attacker ?? "nobody"}>
                  <th scope="row">{player ? <PlayerTag player={player} compact /> : <span className="muted">Nobody</span>}</th>
                  {players.map((victim) => (
                    <td key={victim.index} className={attacker != null && friendly(attacker, victim.index) ? "friendly" : undefined}>
                      {show(attacker, victim.index)}
                      {attacker != null && friendly(attacker, victim.index) && cellOf(attacker, victim.index) && <span className="visually-hidden"> (friendly fire)</span>}
                    </td>
                  ))}
                  <td className="num">{attacker == null ? DASH : `${own.toFixed(1)}%`}</td>
                  {report.isTeams && (
                    <td className="num" title={player?.teamId != null ? `of the ${teamName(player.teamId)} team's damage on opponents` : undefined}>
                      {attacker == null || team === 0 ? DASH : `${Math.round((own / team) * 100)}%`}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" aria-label="Taken from players">
                Taken from players
                <Hint label="Taken from players" text="The damage each player took from players, a teammate's included. Damage nobody could be credited with, and the off-camera points below, are left out." />
              </th>
              {players.map((victim) => (
                <td key={victim.index}>{`${cells.filter((c) => c.attacker != null && c.victim === victim.index).reduce((s, c) => s + c.damage, 0).toFixed(1)}%`}</td>
              ))}
              <td />
              {report.isTeams && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
      {glass.length > 0 && (
        <p className="note">
          Off camera, the game itself charged{" "}
          {glass
            .map((g) => {
              const p = players.find((x) => x.index === g.victim);
              return `${p ? `${p.characterShort} (P${p.port})` : "a player"} ${g.damage.toFixed(0)}%`;
            })
            .join(", ")}
          : a point a second for leaving the screen, dealt by no player.
        </p>
      )}
    </section>
  );
}
