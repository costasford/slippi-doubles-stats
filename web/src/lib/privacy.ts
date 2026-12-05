import type { GameReport } from "../report";

/**
 * A report with every name, connect code and file name taken out, for a screenshot or a paste: a player becomes their
 * port ("Port 2"), a code nothing, the file "Game 3". Applied to the report before any component sees it, so that none
 * can show what it does not have.
 */
export function anonymise(report: GameReport, gameNumber: number): GameReport {
  return {
    ...report,
    fileName: `Game ${gameNumber}`,
    players: report.players.map((p) => ({ ...p, name: `Port ${p.port}`, code: "" })),
  };
}
