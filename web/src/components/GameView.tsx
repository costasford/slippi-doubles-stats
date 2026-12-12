import { useState } from "react";
import type { GameReport } from "../report";
import { formatDate } from "../lib/format";
import { orderedPlayers, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { StatsTable } from "./StatsTable";
import { HitMatrix } from "./HitMatrix";
import { TeamworkTable } from "./TeamworkTable";
import { KillsTable } from "./KillsTable";
import { PunishesList } from "./PunishesList";
import { resultText, stocksLeft } from "../lib/result";
import { shareText } from "../lib/shareText";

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

/** Copies the game as a fixed-width table; says so for a moment, or says it could not. */
function CopyButton({ text }: { text: () => string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-live="polite">
      {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy as text"}
    </button>
  );
}

export function GameView({ report }: { report: GameReport }) {
  // The punish a "show" link points at, and how many times one was followed: a link followed again to the punish
  // already highlighted, after scrolling away, must scroll to it again, which the key alone would not.
  const [highlight, setHighlight] = useState<{ key: string; seq: number } | null>(null);
  const show = (key: string) => setHighlight((h) => ({ key, seq: (h?.seq ?? 0) + 1 }));
  const players = orderedPlayers(report);
  const teams = report.isTeams ? [...new Set(players.map((p) => p.teamId))] : [null];
  const date = formatDate(report.startAt);
  const { resolved, open } = report.attribution;
  const outcome = resultText(report);
  const won = new Set(report.result.winners);

  return (
    <article className="game">
      <header className="game-header">
        <h2>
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
      <StatsTable report={report} />
      <HitMatrix report={report} />
      <TeamworkTable report={report} />
      <KillsTable report={report} onShowPunish={show} />
      <PunishesList report={report} highlight={highlight?.key ?? null} showSeq={highlight?.seq ?? 0} onShow={show} />
    </article>
  );
}
