import type { GameReport } from "../report";
import type { YourHistory } from "./history";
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

/** Nights and partners a pasted history carries: Discord takes 2,000 characters a message. */
const TEXT_NIGHTS = 10;
const TEXT_PARTNERS = 5;

/**
 * The visitor's history as fixed-width text: the totals, the latest nights and the partners played with most. Names
 * come from `nameOf`, the history view's own, so with names hidden it carries none.
 */
export function historyText(history: YourHistory, nameOf: (code: string) => string): string {
  const { nights, overall, partners } = history;
  const games = nights.reduce((sum, n) => sum + n.games, 0);
  const winRate = (wins: number, played: number) => (played ? `${Math.round((wins / played) * 100)}%` : DASH);
  const lines = [`Your history · ${nights.length} night${nights.length === 1 ? "" : "s"} · ${games} game${games === 1 ? "" : "s"}`];
  if (overall) {
    lines.push(
      `Won ${overall.wins}–${overall.games - overall.wins} (${winRate(overall.wins, overall.games)}) · kills ${overall.kos} / deaths ${overall.deaths} · ` +
        `damage per opening ${fixed(overall.ratios.damagePerOpening.ratio)} · openings per kill ${fixed(overall.ratios.openingsPerKill.ratio)}`,
    );
  }
  const latest = [...nights].reverse().slice(0, TEXT_NIGHTS);
  lines.push(
    "",
    nights.length > latest.length ? `Latest ${latest.length} of ${nights.length} nights` : "Nights",
    [pad("Night", 10), padStart("Games", 5), padStart("W–L", 6), padStart("Kills", 5), padStart("Deaths", 6), padStart("Dmg/op", 7), padStart("Op/kill", 7)].join(" "),
    ...latest.map((n) =>
      [
        pad(n.night, 10),
        padStart(String(n.games), 5),
        padStart(`${n.you.wins}–${n.you.games - n.you.wins}`, 6),
        padStart(String(n.you.kos), 5),
        padStart(String(n.you.deaths), 6),
        padStart(fixed(n.you.ratios.damagePerOpening.ratio), 7),
        padStart(fixed(n.you.ratios.openingsPerKill.ratio), 7),
      ].join(" "),
    ),
  );
  if (partners.length) {
    const top = partners.slice(0, TEXT_PARTNERS);
    lines.push(
      "",
      [pad(partners.length > top.length ? `Partners (top ${top.length} of ${partners.length})` : "Partners", 24), padStart("Games", 5), padStart("W–L", 7), padStart("Win", 4)].join(" "),
      ...top.map((p) => [pad(nameOf(p.code), 24), padStart(String(p.games), 5), padStart(`${p.wins}–${p.games - p.wins}`, 7), padStart(winRate(p.wins, p.games), 4)].join(" ")),
    );
  }
  return ["```", ...lines, "```"].join("\n");
}
