import { useId } from "react";
import type { GameReport, TeamworkKind } from "../report";
import { DASH, percentOf } from "../lib/format";
import { teamColour, teamName } from "../lib/players";
import { Hint } from "./Hint";

const average = (k: TeamworkKind) => (k.count > 0 ? `${(k.damage / k.count).toFixed(1)}%` : DASH);

/** src/teamwork.mjs's team rows: each team's punishes on opponents, two-player against solo. */
export function TeamworkTable({ report }: { report: GameReport }) {
  // Unique per game: every game is on the one page now, so a fixed id would repeat.
  const headingId = useId();
  const teamwork = report.teamwork;
  if (!teamwork || teamwork.teams.every((t) => t.punishes === 0)) return null;
  // The team of a player marked "this is me" (web/src/lib/me.ts) first.
  const myTeam = report.players.find((p) => p.isMe)?.teamId;
  return (
    <section className="panel" aria-labelledby={headingId}>
      <div className="heading-row">
        <h3 id={headingId} className="section-heading">
          Teamwork
        </h3>
        <Hint
          label="Teamwork"
          text="Each team's punishes on an opponent, by its opener's team. A two-player punish is one both teammates landed a hit in. Damage is the team's own hits in the punish."
        />
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Team</th>
              <th scope="col" className="num">Punishes</th>
              <th scope="col" className="num">Two-player</th>
              <th scope="col" className="num">Damage, two-player</th>
              <th scope="col" className="num">Damage, solo</th>
              <th scope="col" className="num">KOs, two-player</th>
              <th scope="col" className="num">KOs, solo</th>
            </tr>
          </thead>
          <tbody>
            {[...teamwork.teams].sort((a, b) => Number(b.teamId === myTeam) - Number(a.teamId === myTeam)).map((t) => (
              <tr key={t.teamId}>
                <th scope="row">
                  <span className="swatch-inline" style={{ background: teamColour(t.teamId) }} aria-hidden="true" /> {teamName(t.teamId)}
                </th>
                <td className="num">{t.punishes}</td>
                <td className="num">
                  {t.shared.count} <span className="muted">({percentOf(t.shared.count, t.punishes)})</span>
                </td>
                <td className="num" title="Average per punish">{average(t.shared)}</td>
                <td className="num" title="Average per punish">{average(t.solo)}</td>
                <td className="num">{t.shared.kills}</td>
                <td className="num">{t.solo.kills}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Damage is the average per punish.{teamwork.unopened > 0 && ` ${teamwork.unopened} punish${teamwork.unopened === 1 ? "" : "es"} with no opener found belong to neither team and are left out.`}</p>
    </section>
  );
}
