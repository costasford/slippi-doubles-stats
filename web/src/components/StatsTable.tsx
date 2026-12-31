import { useId } from "react";
import type { GameReport, PlayerStats } from "../report";
import { DASH, countWithShare, fixed, ratioPercent, successRate } from "../lib/format";
import { orderedPlayers, teamColour, teamName } from "../lib/players";
import { PlayerTag } from "./PlayerTag";
import { Hint } from "./Hint";
import { OPENING_HINTS, OPENING_LABELS } from "../lib/glossary";
import { useMe } from "../lib/me";

/** Marks a connect code as the visitor's own, or unmarks it (web/src/lib/me.ts). */
function MeToggle({ code }: { code: string }) {
  const { me, toggle } = useMe();
  const mine = me.has(code);
  return (
    <button type="button" className={`me-toggle${mine ? " on" : ""}`} aria-pressed={mine} onClick={() => toggle(code)} title={mine ? "Unmark: not me" : "Mark this player as you, in every game: remembered in this browser, with the teams games you read kept as your history"}>
      {mine ? "✓ Me" : "This is me"}
    </button>
  );
}

interface Row {
  label: string;
  hint?: string;
  value: (s: PlayerStats, report: GameReport) => string;
  /** A number to rank by, higher better unless `lowerIsBetter`; null leaves the cell out of the ranking. */
  score?: (s: PlayerStats) => number | null;
  lowerIsBetter?: boolean;
  /** Shown only where this holds of the game; every row where absent. */
  show?: (report: GameReport) => boolean;
}

const slash = (...values: number[]) => values.join(" / ");

// A player's row of src/teamwork.mjs, in a teams game.
const teamworkOf = (s: PlayerStats, report: GameReport) => report.teamwork?.players.find((p) => p.playerIndex === s.index);

// A player's row of src/outnumbered.mjs, in a teams game of two teams of two.
const outnumberedOf = (s: PlayerStats, report: GameReport) => report.outnumbered?.players.find((p) => p.playerIndex === s.index);
const seconds = (frames: number) => `${(frames / 60).toFixed(1)} s`;

const SECTIONS: { title: string; rows: Row[]; teamsOnly?: boolean; when?: (report: GameReport) => boolean }[] = [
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
        label: "of it, with no hitstun",
        hint: "The part of Damage done from hits that put nobody in hitstun, such as a laser in neutral. They sit in no punish, and so in no opening.",
        value: (s) => `${s.flinchlessDamage.toFixed(1)}%`,
        show: (report) => report.stats.some((s) => s.flinchlessDamage > 0),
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
      { label: "Roll / Air dodge / Spot dodge", hint: "How many times this player rolled, air dodged and spot dodged.", value: (s) => slash(s.rolls, s.airDodges, s.spotDodges) },
      { label: "Techs: In / Away / Neutral / Missed", hint: "Techs on hitting the ground: rolling toward the nearest opponent, away from them, in place, and missed.", value: (s) => slash(s.techs.in, s.techs.away, s.techs.neutral, s.techs.fail) },
    ],
  },
  {
    title: "Neutral",
    rows: [
      { label: "Neutral wins", hint: "Openings on an opponent from neutral, and their share of all such openings by this player and the opponents.", value: (s) => countWithShare(s.neutralWins), score: (s) => s.neutralWins.count },
      { label: "Counter hits", hint: "Openings on an opponent that answered one of theirs.", value: (s) => countWithShare(s.counterHits), score: (s) => s.counterHits.count },
      { label: "Beneficial trades", hint: "Trades this player came out of ahead.", value: (s) => countWithShare(s.beneficialTrades), score: (s) => s.beneficialTrades.count },
      { label: "Wavedash / Waveland / Dash dance / Ledgegrab", hint: "How many times this player wavedashed, wavelanded, dash danced and grabbed the ledge.", value: (s) => slash(s.wavedashes, s.wavelands, s.dashDances, s.ledgegrabs) },
    ],
  },
  {
    title: "Teamwork",
    teamsOnly: true,
    rows: [
      {
        label: "Partner's openings joined",
        hint: "The punishes this player's partner opened on an opponent, and how many of them this player landed a hit in.",
        value: (s, report) => {
          const t = teamworkOf(s, report);
          return t ? `${t.partnerOpeningsJoined} / ${t.partnerOpenings}` : DASH;
        },
      },
      {
        label: "Damage on partner's openings",
        hint: "This player's own damage inside the punishes their partner opened on an opponent.",
        value: (s, report) => {
          const t = teamworkOf(s, report);
          return t ? `${t.damageOnPartnerOpenings.toFixed(1)}%` : DASH;
        },
      },
      {
        label: "Doubled",
        hint: "The punishes on this player opened by an opponent, and how many of them both opponents landed a hit in.",
        value: (s, report) => {
          const t = teamworkOf(s, report);
          return t ? `${t.doubled} / ${t.punishedOn}` : DASH;
        },
      },
      {
        label: "Kills finished / set up",
        hint: "Finished: this player's kills on a stock their partner had done more of the damage to. Set up: their partner's kills on a stock this player had done more to. Counted from the victim's last stock loss; a kill on a stock neither damaged is in neither.",
        value: (s, report) => {
          const t = teamworkOf(s, report);
          return t ? slash(t.killsOnPartnerDamage, t.killsSetUp) : DASH;
        },
      },
    ],
  },
  {
    title: "2v1",
    when: (report) => Boolean(report.outnumbered?.players.some((p) => p.count > 0)),
    rows: [
      {
        label: "2v1s / time",
        hint: "Stretches where this player fought both opponents alone: their partner out, from the stock loss until they can act again on the respawn platform, and both opponents in play.",
        value: (s, report) => {
          const o = outnumberedOf(s, report);
          return o ? `${o.count} / ${seconds(o.frames)}` : DASH;
        },
      },
      {
        label: "Damage dealt / taken in a 2v1",
        hint: "This player's hits on the opponents, and the opponents' hits on this player, while this player was alone.",
        value: (s, report) => {
          const o = outnumberedOf(s, report);
          return o ? `${o.damageDealt.toFixed(1)}% / ${o.damageTaken.toFixed(1)}%` : DASH;
        },
      },
      {
        label: "2v1 ended: Took / Back / Lost",
        hint: "How each 2v1 ended: Took, an opponent lost a stock; Back, the partner came back; Lost, this player lost a stock. One the game's end cut short is in none of them.",
        value: (s, report) => {
          const o = outnumberedOf(s, report);
          return o ? slash(o.tookStock, o.partnerBack, o.lostStock) : DASH;
        },
      },
    ],
  },
  {
    title: "General",
    rows: [
      { label: "Inputs / minute", hint: "Button presses, moves of the stick or C-stick into a new direction, and trigger presses past 30%, per minute of play.", value: (s) => fixed(s.inputsPerMinute.ratio), score: (s) => s.inputsPerMinute.ratio },
      { label: "Digital inputs / minute", hint: "Button presses alone, per minute of play.", value: (s) => fixed(s.digitalInputsPerMinute.ratio), score: (s) => s.digitalInputsPerMinute.ratio },
      {
        label: "L-cancel success rate",
        hint: "Aerials landed with an L-cancel, out of all aerials landed. Not recorded on replays from before Slippi 2.0.",
        value: (s, report) => (report.lCancelRecorded ? successRate(s.lCancel.success, s.lCancel.fail) : "not recorded"),
        score: (s) => (s.lCancel.success + s.lCancel.fail > 0 ? s.lCancel.success / (s.lCancel.success + s.lCancel.fail) : null),
      },
      {
        label: "Grab success rate",
        hint: "Grabs, standing or from a dash, that caught somebody, out of all grabs.",
        value: (s) => successRate(s.grabs.success, s.grabs.fail),
        score: (s) => (s.grabs.success + s.grabs.fail > 0 ? s.grabs.success / (s.grabs.success + s.grabs.fail) : null),
      },
      { label: "Throws: Up / Forward / Back / Down", hint: "Throws made, by direction.", value: (s) => slash(s.throws.up, s.throws.forward, s.throws.back, s.throws.down) },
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
  ...ATTACKS.map(([key, label]): Row => ({ label, hint: `Times this player started a ${label.toLowerCase()}.`, value: (s) => String(s.attacks[key] ?? 0) })),
  { label: "Taunts", hint: "Times this player taunted.", value: (s) => String(s.taunts) },
  { label: "Edge cancels: Success / Slow", hint: "Aerials landed near an edge and slid off it out of landing lag: sooner than an L-cancel would end it (Success), or later than that but before the full lag (Slow).", value: (s) => slash(s.edgeCancels.success, s.edgeCancels.slow) },
  { label: "Wall techs: Success / Missed", hint: "Techs off a wall, and missed ones.", value: (s) => slash(s.wallTechs.success, s.wallTechs.fail) },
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
  // Unique per game: every game is on the one page now, so a fixed id would repeat.
  const headingId = useId();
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
        <th scope="row" aria-label={row.hint ? row.label : undefined}>
          {row.label}
          {row.label === "Kills" && killsDiffer && <sup>*</sup>}
          {row.hint && <Hint text={row.hint} label={row.label} />}
        </th>
        {columns.map(({ player, stats: s }) => {
          const value = row.value(s, report);
          const footnote = row.label === "Kills" && s.kos !== s.punishKills;
          return (
            <td key={player.index} className={[best.has(player.index) && value !== DASH ? "best" : "", player.isMe ? "me" : ""].filter(Boolean).join(" ") || undefined}>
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
    <section className="panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="section-heading">Stats</h3>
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
                <th key={player.index} scope="col" className={player.isMe ? "me" : undefined}>
                  <PlayerTag player={player} />
                  {player.code && <div className="code">{player.code}</div>}
                  {player.code && <MeToggle code={player.code} />}
                </th>
              ))}
            </tr>
          </thead>
          {SECTIONS.filter((section) => (!section.teamsOnly || report.teamwork) && (!section.when || section.when(report))).map((section) => (
            <tbody key={section.title}>
              <tr className="section">
                <th scope="rowgroup" colSpan={columns.length + 1}>
                  <span className="section-title">{section.title}</span>
                </th>
              </tr>
              {section.rows.filter((row) => !row.show || row.show(report)).map((row) => renderRow(row, row.label))}
            </tbody>
          ))}
        </table>
      </div>
      {killsDiffer && (
        <p className="note">
          * Kills counts every KO the game credits to the player. Openings / kill divides by the kills that ended a punish the player finished, which is the smaller number marked on each cell.
        </p>
      )}
      <details className="more glossary">
        <summary>What these mean</summary>
        <dl>
          {SECTIONS.flatMap((section) => section.rows)
            .filter((row) => row.hint)
            .map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.hint}</dd>
              </div>
            ))}
          <div>
            <dt>Opening</dt>
            <dd>
              Each punish starts with an opening, typed by what was going on when it began:
              <ul>
                {(Object.keys(OPENING_LABELS) as (keyof typeof OPENING_LABELS)[]).map((k) => (
                  <li key={k}>
                    <strong>{OPENING_LABELS[k]}</strong>: {OPENING_HINTS[k]}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>Punish</dt>
            <dd>A run of hits on one player, by one attacker or by a team together. It ends once the victim has been back in control for three quarters of a second (45 frames) without being hit, grabbed or thrown, or with a KO.</dd>
          </div>
        </dl>
      </details>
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
