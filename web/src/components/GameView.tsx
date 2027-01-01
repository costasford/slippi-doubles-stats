import { useEffect, useId, useState } from "react";
import type { GameReport, Highlight } from "../report";
import type { ReplaySource } from "../lib/replayPaths";
import { HighlightStrip } from "./Highlights";
import { formatDate } from "../lib/format";
import { orderedPlayers, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { StatsTable } from "./StatsTable";
import { HitMatrix } from "./HitMatrix";
import { TeamworkTable } from "./TeamworkTable";
import { KillsTable } from "./KillsTable";
import { PunishesList } from "./PunishesList";
import { TimelineChart } from "./TimelineChart";
import { resultText, stocksLeft } from "../lib/result";
import { shareText } from "../lib/shareText";
import { CopyButton } from "./CopyButton";

/** Stocks left as pips, the count beside them for screen readers. */
function Stocks({ count }: { count: number | null }) {
  if (count == null) return null;
  return (
    <span className={`stocks${count === 0 ? " out" : ""}`} title={`${count} stock${count === 1 ? "" : "s"} left`}>
      <span aria-hidden="true">{count > 0 ? "●".repeat(Math.min(count, 8)) : "out"}</span>
      <span className="visually-hidden">{`${count} stock${count === 1 ? "" : "s"} left`}</span>
    </span>
  );
}

/** Where each hit's attacker came from, in words: src/provenance.mjs's buckets, the empty ones left out. */
function provenanceText(report: GameReport): string | null {
  const p = report.attribution.provenance;
  if (!p) return null;
  const total = p.game + p.record + p.rules + p.singles + p.nobody + p.open;
  const parts = [
    [p.game, "named by the game"],
    [p.record, "by the game's attack record"],
    [p.rules, "worked out from the replay"],
    [p.singles, "the only other player"],
    [p.nobody, "dealt by nobody"],
    [p.open, "attacker not found"],
  ].filter(([n]) => (n as number) > 0).map(([n, what]) => `${n} ${what}`);
  return `${total} hits: ${parts.join(", ")}`;
}

export function GameView({
  report,
  source = { kind: "file", rel: report.fileName, root: null },
  request = null,
  gameNumber,
}: {
  report: GameReport;
  /** Where the replay came from (lib/replayPaths.ts), for its highlights' Dolphin files. */
  source?: ReplaySource;
  /** A highlight the session's "Show" asked for, and how many times one was asked. */
  request?: { highlight: Highlight; seq: number } | null;
  /** Its number as its tab names it, spoken on its highlight cards. */
  gameNumber?: number;
}) {
  // The punish or KO a "show" link points at, and how many times one was followed: a link followed again to the row
  // already highlighted, after scrolling away, must scroll to it again, which the key alone would not.
  const [highlight, setHighlight] = useState<{ kind: "punish" | "kill"; key: string; seq: number } | null>(null);
  const show = (key: string) => setHighlight((h) => ({ kind: "punish", key, seq: (h?.seq ?? 0) + 1 }));
  const showKill = (key: string) => setHighlight((h) => ({ kind: "kill", key, seq: (h?.seq ?? 0) + 1 }));
  // A highlight's row: its punish where the page lists one, else its KO; a comeback's, the first stock the losers lost
  // after its low point (src/highlights.mjs: its clips are those KOs).
  const showHighlight = (h: Highlight) => {
    if (h.punish && report.punishes.some((p) => p.key === h.punish)) return show(h.punish);
    if (h.kill) return showKill(h.kill);
    if (h.kinds[0] === "comeback") {
      const teamOf = (i: number) => report.players.find((p) => p.index === i)?.teamId ?? i;
      const winners = new Set(h.by.map(teamOf));
      const low = h.facts.lowFrame ?? -Infinity;
      const kill = report.kills.find((k) => k.frame > low && !winners.has(teamOf(k.victim)));
      if (kill) showKill(kill.key);
    }
  };
  useEffect(() => {
    if (request) showHighlight(request.highlight);
    // Only a new request: the report's other changes (names hidden) are not one.
  }, [request?.seq]);
  const players = orderedPlayers(report);
  const teams = report.isTeams ? [...new Set(players.map((p) => p.teamId))] : [null];
  const date = formatDate(report.startAt);
  const { resolved, open } = report.attribution;
  const outcome = resultText(report);
  const won = new Set(report.result.winners);
  const titleId = useId();

  return (
    <article className="game" aria-labelledby={titleId}>
      <header className="game-header">
        <h2 id={titleId}>
          {report.stage}
          <span className="muted">
            {" "}
            · {report.duration}
            {date ? ` · ${date}` : ""}
          </span>
        </h2>
        <p className="result">
          {outcome.line}
          <CopyButton text={() => shareText(report)} />
        </p>
        <div className="matchup">
          {teams.map((teamId, i) => (
            <div key={teamId ?? i} className="team" style={teamId != null ? { borderLeftColor: teamColour(teamId) } : undefined}>
              {teamId != null && <span className="team-name">{teamName(teamId)}</span>}
              {teamId != null && won.has(players.find((p) => p.teamId === teamId)?.index ?? -1) && <span className="tag win">Won</span>}
              {players
                .filter((p) => p.teamId === teamId)
                .map((p) => (
                  <span key={p.index} className="matchup-player">
                    <PlayerTag player={p} />
                    {teamId == null && won.has(p.index) && <span className="tag win">Won</span>}
                    <Stocks count={stocksLeft(report, p.index)} />
                  </span>
                ))}
            </div>
          ))}
        </div>
        {report.scope.length > 0 && (
          <div className="scope-notice small" role="note">
            <strong>Outside what these rules were checked on.</strong> The figures are computed all the same, but treat them with care:
            <ul>
              {report.scope.map((s) => (
                <li key={s.code}>{s.note}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="muted small">
          {report.fileName} · {provenanceText(report) ?? `attacker found for ${resolved} of ${resolved + open} hits`} · computed in {Math.round(report.computeMs)} ms
        </p>
      </header>
      <HighlightStrip report={report} source={source} onShow={showHighlight} gameNumber={gameNumber} />
      <StatsTable report={report} />
      <TimelineChart report={report} onShowPunish={show} />
      <HitMatrix report={report} />
      <TeamworkTable report={report} />
      <KillsTable report={report} onShowPunish={show} highlight={highlight?.kind === "kill" ? highlight.key : null} showSeq={highlight?.seq ?? 0} />
      <PunishesList report={report} highlight={highlight?.kind === "punish" ? highlight.key : null} showSeq={highlight?.seq ?? 0} onShow={show} />
    </article>
  );
}
