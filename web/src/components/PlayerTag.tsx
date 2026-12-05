import type { Player } from "../report";
import { colourOf } from "../lib/players";

interface Props {
  player: Player | undefined;
  /** Character only, for tight cells. */
  compact?: boolean;
}

export function PlayerTag({ player, compact = false }: Props) {
  if (!player) return <span className="player-tag unknown">Unknown</span>;
  const title = [player.name, player.code, `${player.character}${player.costume ? ` (${player.costume})` : ""}`, `Port ${player.port}`].filter(Boolean).join(" · ");
  return (
    <span className="player-tag" title={title}>
      <span className="swatch" style={{ background: colourOf(player) }} aria-hidden="true" />
      <span className="character">{player.characterShort}</span>
      {/* The port tells teammates apart, who share their team's colour, and two players of one character. */}
      <span className="port">P{player.port}</span>
      {compact ? <span className="visually-hidden">{player.name}</span> : <span className="name">{player.name}</span>}
      {player.isMe && <span className="you">You</span>}
    </span>
  );
}
