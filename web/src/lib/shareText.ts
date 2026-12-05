import type { GameReport } from "../report";
import { DASH, countWithShare, fixed } from "./format";
import { orderedPlayers, teamName } from "./players";
import { resultText } from "./result";

const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length));
const padStart = (s: string, n: number) => (s.length >= n ? s : " ".repeat(n - s.length) + s);

/**
 * A game as fixed-width text in a code block, which pastes into Discord and most chats as a table. Built from the
 * report as the page shows it, so with names hidden it carries none.
 */
export function shareText(report: GameReport): string {
  const players = orderedPlayers(report);
  const stats = new Map(report.stats.map((s) => [s.index, s]));
  const head = [report.stage, report.duration, resultText(report).line].filter(Boolean).join(" · ");
  const rows = players.map((p) => {
    const s = stats.get(p.index);
    const who = `${p.characterShort} P${p.port}${report.isTeams && p.teamId != null ? ` ${teamName(p.teamId)[0]}` : ""} ${p.name}`;
    return [
      pad(who, 24),
      padStart(s ? String(s.kos) : DASH, 5),
      padStart(s ? `${s.totalDamage.toFixed(1)}%` : DASH, 8),
      padStart(s ? fixed(s.openingsPerKill.ratio) : DASH, 9),
      padStart(s ? fixed(s.damagePerOpening.ratio) : DASH, 8),
      padStart(s ? countWithShare(s.neutralWins) : DASH, 10),
    ].join(" ");
  });
  const header = [pad("Player", 24), padStart("Kills", 5), padStart("Damage", 8), padStart("Op/kill", 9), padStart("Dmg/op", 8), padStart("Neutral", 10)].join(" ");
  return ["```", head, "", header, ...rows, "```"].join("\n");
}
