import type { GameReport, Player } from "../report";

// Melee's team colours, by teamId: 0 red, 1 blue, 2 green. Outside teams a player takes their
// port's colour, as on the character select screen: P1 red, P2 blue, P3 yellow, P4 green.
const TEAM_COLOURS = ["var(--team-red)", "var(--team-blue)", "var(--team-green)"];
const TEAM_NAMES = ["Red", "Blue", "Green"];
const PORT_COLOURS = ["var(--team-red)", "var(--team-blue)", "var(--port-yellow)", "var(--team-green)"];

export function colourOf(player: Player | undefined): string {
  if (!player) return "var(--muted)";
  if (player.teamId != null) return TEAM_COLOURS[player.teamId] ?? "var(--muted)";
  return PORT_COLOURS[player.port - 1] ?? "var(--muted)";
}

export const teamName = (teamId: number): string => TEAM_NAMES[teamId] ?? `Team ${teamId + 1}`;
export const teamColour = (teamId: number): string => TEAM_COLOURS[teamId] ?? "var(--muted)";

/** Players in display order: by team, then port. */
export function orderedPlayers(report: GameReport): Player[] {
  return [...report.players].sort((a, b) => (a.teamId ?? 0) - (b.teamId ?? 0) || a.port - b.port);
}

export function playerMap(report: GameReport): Map<number, Player> {
  return new Map(report.players.map((p) => [p.index, p]));
}
