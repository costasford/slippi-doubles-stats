import { useEffect, useId, useRef } from "react";
import type { Direction, GameReport, Kill } from "../report";
import { DASH, truncPercent } from "../lib/format";
import { playerMap } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { Hint } from "./Hint";

const ARROWS: Record<Direction, string> = { up: "↑", down: "↓", left: "←", right: "→" };

// What a KO with no move names, said as src/doublesKnockouts.mjs reads it: in doubles a credited killer's last landing
// that caused no hitstun names the move, and an item, a grab release, a powershield's reflection, a DK carry mash-out,
// a taunt or the yo-yo glitch is labelled, a short label's meaning on hover (moveTip); in singles neither is read.
function KillMove({ kill, doubles }: { kill: Kill; doubles: boolean }) {
  if (kill.killer == null) return <span className="muted">{DASH}</span>;
  if (kill.move)
    return kill.moveTip ? (
      <span className="tip" title={kill.moveTip}>
        {kill.move}
      </span>
    ) : (
      <>{kill.move}</>
    );
  if (kill.moveNote === "no-hit")
    return (
      <span
        className="muted"
        title={
          doubles
            ? "The game credits this KO, but nothing that damaged the victim this stock can be tied to the killer: nothing did, or the last thing that did was somebody else's."
            : "The game credits this KO, but no hit or grab on the victim can be tied to it: none in the five seconds before, and the stock's last hit caused no hitstun, or there was none."
        }
      >
        no hit found
      </span>
    );
  return (
    <span
      className="muted"
      title={
        doubles
          ? "The last hit on the victim was somebody else's, or the killer's last attack names no move, and nothing that hit could be read for it: no item of his, grab release, powershield's reflection, carry mash-out, taunt or yo-yo glitch."
          : "The last hit on the victim was somebody else's, or the killer's last attack names no move."
      }
    >
      not named
    </span>
  );
}

export function KillsTable({ report, onShowPunish, highlight = null, showSeq = 0 }: { report: GameReport; onShowPunish: (key: string) => void; highlight?: string | null; showSeq?: number }) {
  // Unique per game: every game is on the one page now, so a fixed id would repeat.
  const headingId = useId();
  // The KO a highlight card's "Show" points at, scrolled to and focused as PunishesList does a punish's row.
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!highlight) return;
    const row = sectionRef.current?.querySelector<HTMLElement>(`[data-kill="${CSS.escape(highlight)}"]`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    row?.focus({ preventScroll: true });
  }, [highlight, showSeq]);
  const players = playerMap(report);
  // The killer's teammates' share of the damage in the punish that ended in the KO: the game credits the KO to the last
  // hit alone, and in doubles the player who owned the punish did not land the kill on one kill in three (README.md,
  // killCount, over 900 replays, 18 Sep 2026). A join of the punish's own contribution, no new figure; a share, never a verdict.
  const doubles = report.isTeams && report.players.length > 2;
  const teamOf = new Map(report.players.map((p) => [p.index, p.teamId]));
  const assistsOf = (kill: Kill) => {
    if (kill.killer == null || !kill.punishKey) return [];
    const punish = report.punishes.find((p) => p.key === kill.punishKey);
    if (!punish) return [];
    const total = punish.contribution.reduce((s, c) => s + c.damage, 0);
    return total > 0
      ? punish.contribution.filter((c) => c.player != null && c.player !== kill.killer && teamOf.get(c.player) === teamOf.get(kill.killer!)).map((c) => ({ player: c.player!, share: c.damage / total }))
      : [];
  };

  return (
    <section ref={sectionRef} className="panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="section-heading">Kills</h3>
      {report.kills.length === 0 ? (
        <p className="muted">Nobody was KO'd.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Victim</th>
                <th scope="col">Killed by</th>
                <th scope="col">Move</th>
                <th scope="col" className="num">
                  Percent
                </th>
                <th scope="col">Direction</th>
                {doubles && (
                  <th scope="col" aria-label="Set up by">
                    Set up by
                    <Hint label="Set up by" text="The killer's teammate's share of the damage in the punish that ended in the KO. The game credits a KO to the last hit alone." />
                  </th>
                )}
                <th scope="col">Punish</th>
              </tr>
            </thead>
            <tbody>
              {report.kills.map((kill) => (
                <tr key={kill.key} data-kill={kill.key} className={kill.key === highlight ? "highlight" : undefined} tabIndex={-1}>
                  <td className="time">{kill.clock}</td>
                  <td>
                    <PlayerTag player={players.get(kill.victim)} />
                  </td>
                  <td>
                    {kill.killer == null ? (
                      <span className="tag">Self-destruct</span>
                    ) : (
                      <>
                        <PlayerTag player={players.get(kill.killer)} />
                        {kill.teammate && (
                          <span className="tag warn" title="A KO by the victim's own teammate counts in nobody's Kills.">
                            teammate
                          </span>
                        )}
                      </>
                    )}
                  </td>
                  <td>
                    <KillMove kill={kill} doubles={report.players.length > 2} />
                  </td>
                  <td className="num">{truncPercent(kill.percent)}</td>
                  <td>
                    {kill.direction ? (
                      <span title={kill.direction}>
                        <span aria-hidden="true">{ARROWS[kill.direction]}</span>
                        <span className="visually-hidden">{kill.direction}</span>
                      </span>
                    ) : (
                      DASH
                    )}
                  </td>
                  {doubles && (
                    <td>
                      {assistsOf(kill).length === 0
                        ? DASH
                        : assistsOf(kill).map((a) => (
                            <span key={a.player} className="assist">
                              <PlayerTag player={players.get(a.player)} compact /> {Math.round(a.share * 100)}%
                            </span>
                          ))}
                    </td>
                  )}
                  <td>
                    {kill.punishKey ? (
                      <button type="button" className="link" onClick={() => onShowPunish(kill.punishKey!)}>
                        show
                      </button>
                    ) : (
                      <span className="muted" title="The KO came after the punish had ended, or with none.">
                        {DASH}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
