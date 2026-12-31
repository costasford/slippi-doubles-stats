import { useEffect, useId, useRef } from "react";
import type { GameReport, Player, Punish } from "../report";
import { DASH, truncPercent } from "../lib/format";
import { colourOf, playerMap, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { OPENING_HINTS, OPENING_LABELS } from "../lib/glossary";
import { Hint } from "./Hint";


function MoveChips({ punish, players }: { punish: Punish; players: Map<number, Player> }) {
  return (
    <span className="moves">
      {punish.moves.map((m, i) => {
        const player = m.player != null ? players.get(m.player) : undefined;
        return (
          <span
            key={i}
            className={`chip${player ? "" : " unknown"}`}
            style={player ? { borderColor: colourOf(player) } : undefined}
            title={`${m.moveFull}${m.hits > 1 ? ` ×${m.hits}` : ""}: ${m.damage.toFixed(1)}%${player ? ` by ${player.characterShort} (${player.name})` : ", attacker not found"}${m.moveTip ? `\n${m.moveTip}` : ""}`}
          >
            {m.move}
            {m.hits > 1 && <span className="hits">×{m.hits}</span>}
            {player && <span className="chip-port"> P{player.port}</span>}
            <span className="visually-hidden">{`, ${m.damage.toFixed(1)}%${player ? ` by ${player.name}` : ", attacker not found"}`}</span>
          </span>
        );
      })}
    </span>
  );
}

function PunishRow({ punish, players, highlighted, onShow }: { punish: Punish; players: Map<number, Player>; highlighted: boolean; onShow: (key: string) => void }) {
  const damage = punish.endPercent - punish.startPercent;
  const shared = punish.contribution.filter((c) => c.player != null).length > 1;
  return (
    <tr data-punish={punish.key} className={highlighted ? "highlight" : undefined} tabIndex={-1}>
      <td className="time p-time">
        {punish.startClock}
        <span className="muted"> – {punish.endClock ?? "end"}</span>
      </td>
      <td className="p-victim" data-label="Victim">
        <PlayerTag player={players.get(punish.victim)} compact />
      </td>
      <td className="p-opener" data-label="Opened by">
        {punish.opener != null ? (
          <PlayerTag player={players.get(punish.opener)} compact />
        ) : punish.firstAttacker != null ? (
          <span title="No opener was named for this punish; its first attacker is shown.">
            <PlayerTag player={players.get(punish.firstAttacker)} compact />
            <span className="muted">?</span>
          </span>
        ) : (
          DASH
        )}
      </td>
      <td className="p-moves">
        <MoveChips punish={punish} players={players} />
        {shared && (
          <div className="contribution">
            {punish.contribution.map((c) => (
              <span key={c.player ?? "none"}>
                {c.player != null ? <PlayerTag player={players.get(c.player)} compact /> : "unknown"} {c.damage.toFixed(1)}%
              </span>
            ))}
          </div>
        )}
      </td>
      <td className="num p-damage" title="The victim's percent at the punish's start and end.">
        {truncPercent(punish.startPercent)} → {truncPercent(punish.endPercent)}
        <div className="muted">+{damage.toFixed(1)}%</div>
      </td>
      <td className="p-opening" data-label="Opening">
        {punish.openingType === "trade" && punish.tradedWith ? (
          <button type="button" className="link" onClick={() => onShow(punish.tradedWith!)} title="Show the punish it traded with">
            {OPENING_LABELS.trade}
          </button>
        ) : (
          OPENING_LABELS[punish.openingType]
        )}
      </td>
      <td className="p-result">
        {punish.didKill ? (
          <span className="tag kill" title={punish.killedBy != null ? `KO by ${players.get(punish.killedBy)?.characterShort ?? "unknown"}` : "KO"}>
            KO
          </span>
        ) : (
          ""
        )}
      </td>
    </tr>
  );
}

function PunishTable({ punishes, players, highlight, onShow }: { punishes: Punish[]; players: Map<number, Player>; highlight: string | null; onShow: (key: string) => void }) {
  return (
    <div className="table-scroll">
      <table className="data-table punishes">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Victim</th>
            <th scope="col">Opened by</th>
            <th scope="col">Moves</th>
            <th scope="col" className="num">
              Damage
            </th>
            <th scope="col" aria-label="Opening">
              Opening
              <Hint label="the opening types" text={(Object.keys(OPENING_LABELS) as Punish["openingType"][]).map((k) => `${OPENING_LABELS[k]}: ${OPENING_HINTS[k]}`).join(" ")} />
            </th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {punishes.map((p) => (
            <PunishRow key={p.key} punish={p} players={players} highlighted={p.key === highlight} onShow={onShow} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PunishesList({ report, highlight, showSeq = 0, onShow }: { report: GameReport; highlight: string | null; showSeq?: number; onShow: (key: string) => void }) {
  // Unique per game: every game is on the one page now, so a fixed id would repeat.
  const headingId = useId();
  // The row a "show" link points at is looked for inside this game's list: every game is on the page, and two games'
  // punishes can share a key.
  const listRef = useRef<HTMLElement>(null);
  const players = playerMap(report);
  const onOpponents = report.punishes.filter((p) => !p.friendly);
  const friendly = report.punishes.filter((p) => p.friendly);
  const sides = [...new Set(onOpponents.map((p) => p.side))].sort((a, b) => (a ?? 99) - (b ?? 99));
  const highlightedFriendly = highlight != null && friendly.some((p) => p.key === highlight);

  useEffect(() => {
    if (!highlight) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-punish="${CSS.escape(highlight)}"]`);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Focus follows the "show" link to the row, so a keyboard or screen-reader user lands on it too.
    row?.focus({ preventScroll: true });
  }, [highlight, showSeq]);

  const sideTitle = (side: number | null) => {
    if (side == null) return { title: "Opener not found", colour: "var(--muted)" };
    if (report.isTeams) return { title: `${teamName(side)} team's punishes`, colour: teamColour(side) };
    const player = players.get(side);
    return { title: `${player?.characterShort ?? "Unknown"} (${player?.name ?? "?"})'s punishes`, colour: colourOf(player) };
  };

  return (
    <section ref={listRef} className="panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="section-heading">Punishes</h3>
      {report.punishes.length === 0 && <p className="muted">No punishes.</p>}
      {sides.map((side) => {
        const { title, colour } = sideTitle(side);
        const list = onOpponents.filter((p) => p.side === side);
        return (
          <div key={side ?? "none"} className="side">
            <h4 className="team-heading" style={{ borderLeftColor: colour }}>
              {title} <span className="muted">({list.length})</span>
            </h4>
            <PunishTable punishes={list} players={players} highlight={highlight} onShow={onShow} />
          </div>
        );
      })}
      {friendly.length > 0 && (
        <details className="more" open={highlightedFriendly || undefined}>
          <summary>Friendly fire: punishes opened on a teammate ({friendly.length})</summary>
          <PunishTable punishes={friendly} players={players} highlight={highlight} onShow={onShow} />
        </details>
      )}
    </section>
  );
}
