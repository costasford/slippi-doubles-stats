import type { GameReport } from "../report";
import { playerMap, teamName } from "./players";

/** The game's result in words: a line for the game's header and a few words for its tab. */
export function resultText(report: GameReport): { line: string; short: string } {
  const { result } = report;
  const players = playerMap(report);
  const winnerNames = (): string | null => {
    const winners = result.winners.map((i) => players.get(i)).filter((p) => p != null);
    if (winners.length === 0) return null;
    if (report.isTeams && winners[0].teamId != null && winners.every((p) => p.teamId === winners[0].teamId)) return `${teamName(winners[0].teamId)} team`;
    return winners.map((p) => p.name).join(" & ");
  };
  switch (result.ending) {
    case "stocks": {
      const who = winnerNames();
      return who ? { line: `${who} won`, short: `${who} won` } : { line: "No winner recorded", short: "" };
    }
    case "time": {
      const who = winnerNames();
      return who ? { line: `Time: ${who} won`, short: `${who} won on time` } : { line: "Time ran out; the replay names no winner", short: "Time" };
    }
    case "no-contest": {
      const quitter = result.lrasBy != null ? players.get(result.lrasBy) : undefined;
      return { line: quitter ? `No contest: ${quitter.name} quit out (L+R+A+Start)` : "No contest: quit out (L+R+A+Start)", short: "No contest" };
    }
    case "no-end":
      return { line: "No result: the replay ends before the game did", short: "Ended early" };
    default:
      return { line: "No winner recorded", short: "" };
  }
}

/** A player's stocks left, or null where the replay never posted it. */
export function stocksLeft(report: GameReport, index: number): number | null {
  return report.result.stocksLeft.find((s) => s.playerIndex === index)?.stocks ?? null;
}
