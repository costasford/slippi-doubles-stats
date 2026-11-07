import { useState } from "react";
import type { GameReport } from "../report";
import { formatDate } from "../lib/format";
import { orderedPlayers, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { StatsTable } from "./StatsTable";
import { KillsTable } from "./KillsTable";
import { PunishesList } from "./PunishesList";

export function GameView({ report }: { report: GameReport }) {
  const [highlight, setHighlight] = useState<string | null>(null);
  const players = orderedPlayers(report);
  const teams = report.isTeams ? [...new Set(players.map((p) => p.teamId))] : [null];
  const date = formatDate(report.startAt);
  const { resolved, open } = report.attribution;

  return (
    <article className="game">
      <header className="game-header">
        <h2>
          {report.stage}
          <span className="muted">
            {" "}
            · {report.duration}
            {date ? ` · ${date}` : ""}
            {report.gameComplete ? "" : " · ended early"}
          </span>
        </h2>
        <div className="matchup">
          {teams.map((teamId, i) => (
            <div key={teamId ?? i} className="team" style={teamId != null ? { borderLeftColor: teamColour(teamId) } : undefined}>
              {teamId != null && <span className="team-name">{teamName(teamId)}</span>}
              {players
                .filter((p) => p.teamId === teamId)
                .map((p) => (
                  <PlayerTag key={p.index} player={p} />
                ))}
            </div>
          ))}
        </div>
        <p className="muted small">
          {report.fileName} · attacker found for {resolved} of {resolved + open} hits · computed in {Math.round(report.computeMs)} ms
        </p>
      </header>
      <StatsTable report={report} />
      <KillsTable report={report} onShowPunish={setHighlight} />
      <PunishesList report={report} highlight={highlight} />
    </article>
  );
}
