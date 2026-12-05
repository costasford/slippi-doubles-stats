import type { GameReport, PlayerStats } from "../report";
import { DASH, countWithShare, fixed, ratioPercent, successRate } from "../lib/format";
import { orderedPlayers, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";

interface Row {
  label: string;
  hint?: string;
  value: (s: PlayerStats, report: GameReport) => string;
  /** A number to rank by, higher better unless `lowerIsBetter`; null leaves the cell out of the ranking. */
  score?: (s: PlayerStats) => number | null;
  lowerIsBetter?: boolean;
}

const slash = (...values: number[]) => values.join(" / ");

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Offense",
    rows: [
      { label: "Kills", hint: "KOs the game credits to this player, on opponents.", value: (s) => String(s.kos), score: (s) => s.kos },
      {
        label: "Damage done",
        hint: "Every hit on an opponent, inside a punish or not.",
        value: (s) => `${s.totalDamage.toFixed(1)}%`,
        score: (s) => s.totalDamage,
      },
      {
        label: "Opening conversion rate",
        hint: "Openings that led to at least one more hit.",
        value: (s) => ratioPercent(s.openingConversion),
        score: (s) => s.openingConversion.ratio,
      },
      {
        label: "Openings / kill",
        hint: "Openings per kill that ended a punish this player finished. Lower is better.",
        value: (s) => fixed(s.openingsPerKill.ratio),
        score: (s) => (s.openingsPerKill.ratio != null && s.openingsPerKill.ratio > 0 ? s.openingsPerKill.ratio : null),
        lowerIsBetter: true,
      },
      {
        label: "Damage / opening",
        hint: "This player's own damage inside the punishes they opened. A partner's follow-up is theirs, not this player's.",
        value: (s) => fixed(s.damagePerOpening.ratio),
        score: (s) => s.damagePerOpening.ratio,
      },
    ],
  },
  {
    title: "Defense",
    rows: [
      { label: "Roll / Air dodge / Spot dodge", value: (s) => slash(s.rolls, s.airDodges, s.spotDodges) },
      { label: "Techs: In / Away / Neutral / Missed", hint: "In and away are relative to the nearest opponent.", value: (s) => slash(s.techs.in, s.techs.away, s.techs.neutral, s.techs.fail) },
    ],
  },
  {
    title: "Neutral",
    rows: [
      { label: "Neutral wins", hint: "Openings on an opponent from neutral, and their share of all such openings by this player and the opponents.", value: (s) => countWithShare(s.neutralWins), score: (s) => s.neutralWins.count },
      { label: "Counter hits", hint: "Openings on an opponent that answered one of theirs.", value: (s) => countWithShare(s.counterHits), score: (s) => s.counterHits.count },
      { label: "Beneficial trades", hint: "Trades this player came out of ahead.", value: (s) => countWithShare(s.beneficialTrades), score: (s) => s.beneficialTrades.count },
      { label: "Wavedash / Waveland / Dash dance / Ledgegrab", value: (s) => slash(s.wavedashes, s.wavelands, s.dashDances, s.ledgegrabs) },
    ],
  },
  {
    title: "General",
    rows: [
      { label: "Inputs / minute", value: (s) => fixed(s.inputsPerMinute.ratio), score: (s) => s.inputsPerMinute.ratio },
      { label: "Digital inputs / minute", value: (s) => fixed(s.digitalInputsPerMinute.ratio), score: (s) => s.digitalInputsPerMinute.ratio },
      {
        label: "L-cancel success rate",
        value: (s, report) => (report.lCancelRecorded ? successRate(s.lCancel.success, s.lCancel.fail) : "not recorded"),
        score: (s) => (s.lCancel.success + s.lCancel.fail > 0 ? s.lCancel.success / (s.lCancel.success + s.lCancel.fail) : null),
      },
      {
        label: "Grab success rate",
        value: (s) => successRate(s.grabs.success, s.grabs.fail),
        score: (s) => (s.grabs.success + s.grabs.fail > 0 ? s.grabs.success / (s.grabs.success + s.grabs.fail) : null),
      },
      { label: "Throws: Up / Forward / Back / Down", value: (s) => slash(s.throws.up, s.throws.forward, s.throws.back, s.throws.down) },
    ],
  },
];

const ATTACKS: [string, string][] = [
  ["jab1", "Jab 1"],
  ["jab2", "Jab 2"],
  ["jab3", "Jab 3"],
  ["jabm", "Rapid jab"],
  ["dash", "Dash attack"],
  ["ftilt", "Forward tilt"],
  ["utilt", "Up tilt"],
  ["dtilt", "Down tilt"],
  ["fsmash", "Forward smash"],
  ["usmash", "Up smash"],
  ["dsmash", "Down smash"],
  ["nair", "Neutral air"],
  ["fair", "Forward air"],
  ["bair", "Back air"],
  ["uair", "Up air"],
  ["dair", "Down air"],
];

const DETAILS: Row[] = [
  ...ATTACKS.map(([key, label]): Row => ({ label, value: (s) => String(s.attacks[key] ?? 0) })),
  { label: "Taunts", value: (s) => String(s.taunts) },
  { label: "Edge cancels: Success / Slow", value: (s) => slash(s.edgeCancels.success, s.edgeCancels.slow) },
  { label: "Wall techs: Success / Missed", value: (s) => slash(s.wallTechs.success, s.wallTechs.fail) },
];

function bestIn(row: Row, stats: PlayerStats[]): Set<number> {
  if (!row.score) return new Set();
  const scored = stats.map((s) => [s.index, row.score!(s)] as const).filter((x): x is readonly [number, number] => x[1] != null && Number.isFinite(x[1]));
  if (scored.length < 2) return new Set();
  const target = row.lowerIsBetter ? Math.min(...scored.map((x) => x[1])) : Math.max(...scored.map((x) => x[1]));
  if (!row.lowerIsBetter && target <= 0) return new Set();
  return new Set(scored.filter((x) => x[1] === target).map((x) => x[0]));
}

export function StatsTable({ report }: { report: GameReport }) {
  const players = orderedPlayers(report);
  const byIndex = new Map(report.stats.map((s) => [s.index, s]));
  const columns = players.map((p) => ({ player: p, stats: byIndex.get(p.index) })).filter((c): c is { player: typeof c.player; stats: PlayerStats } => c.stats != null);
  const stats = columns.map((c) => c.stats);
  const killsDiffer = stats.some((s) => s.kos !== s.punishKills);
  const teams = report.isTeams ? [...new Set(columns.map((c) => c.player.teamId))].map((teamId) => ({ teamId, span: columns.filter((c) => c.player.teamId === teamId).length })) : [];

  const renderRow = (row: Row, key: string) => {
    const best = bestIn(row, stats);
    return (
      <tr key={key}>
        <th scope="row" title={row.hint}>
          {row.label}
          {row.label === "Kills" && killsDiffer && <sup>*</sup>}
        </th>
        {columns.map(({ player, stats: s }) => {
          const value = row.value(s, report);
          const footnote = row.label === "Kills" && s.kos !== s.punishKills;
          return (
            <td key={player.index} className={best.has(player.index) && value !== DASH ? "best" : undefined}>
              {value}
              {best.has(player.index) && value !== DASH && <span className="visually-hidden"> (best)</span>}
              {footnote && <sup title={`${s.punishKills} of these ended a punish this player finished`}>*</sup>}
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <section className="panel" aria-labelledby="stats-heading">
      <h2 id="stats-heading">Stats</h2>
      <div className="table-scroll">
        <table className="stats-table">
          <thead>
            {teams.length > 0 && (
              <tr className="team-band">
                <td />
                {teams.map(({ teamId, span }) => (
                  <th key={teamId ?? "none"} colSpan={span} scope="colgroup" style={{ borderTopColor: teamId != null ? teamColour(teamId) : undefined }}>
                    {teamId != null ? `${teamName(teamId)} team` : ""}
                  </th>
                ))}
              </tr>
            )}
            <tr>
              <td />
              {columns.map(({ player }) => (
                <th key={player.index} scope="col">
                  <PlayerTag player={player} />
                  {player.code && <div className="code">{player.code}</div>}
                </th>
              ))}
            </tr>
          </thead>
          {SECTIONS.map((section) => (
            <tbody key={section.title}>
              <tr className="section">
                <th scope="rowgroup" colSpan={columns.length + 1}>
                  {section.title}
                </th>
              </tr>
              {section.rows.map((row) => renderRow(row, row.label))}
            </tbody>
          ))}
        </table>
      </div>
      {killsDiffer && (
        <p className="note">
          * Kills counts every KO the game credits to the player. Openings / kill divides by the kills that ended a punish the player finished, which is the smaller number marked on each cell.
        </p>
      )}
      <details className="more">
        <summary>Attacks, taunts and edge cancels</summary>
        <div className="table-scroll">
          <table className="stats-table">
            <thead>
              <tr>
                <td />
                {columns.map(({ player }) => (
                  <th key={player.index} scope="col">
                    <PlayerTag player={player} compact />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>{DETAILS.map((row) => renderRow(row, row.label))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
