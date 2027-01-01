// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// A game's timeline for the page (31 Dec 2026): each player's percent and stocks through the game, as the replay records
// them, and every hit with the attacker this project credits it to -- the punishes' hits one by one
// (computeDoublesStats's punishHits, the conversion computer's entries hit by hit) and the flinchless hits
// (src/doublesFlinchless.mjs). Nothing is computed anew: the points are the posts' own percent and stocks, kept only
// where either changes, and the hits are the report's own credit. A rise in percent no hit accounts for -- the
// magnifying glass's tick, a fighter's own move, a Kong Karry breakout -- is damage nobody dealt, and shows as such.

const round = (n) => Math.round(n * 100) / 100;

// The dying states, DeadDown to DeadUpFallHitCameraIce: slippi-js's isDead (State.DYING_START 0x0 to DYING_END 0xa,
// dist/common/stats/common.cjs), the range its stock computer ends a stock on.
const dying = (state) => state != null && state >= 0x0 && state <= 0xa;

/**
 * @param {Record<number, any>} frames slippi-js's frames, keyed by frame number
 * @param {{ players: { playerIndex: number }[] }} settings
 * @param {{ punishHits?: { frame: number, victimIndex: number, playerIndex: number | null, damage: number }[],
 *           flinchlessHits?: { frame: number, victimIndex: number, playerIndex: number | null, damage: number }[] }} stats
 * @returns {{ firstFrame: number, lastFrame: number, players: { index: number, points: (number | null)[], lives: number[] }[],
 *             hits: (number | null)[] }}
 *   points: flat [frame, percent, stocks, ...] triples, one where a player's percent or stocks change (null where the
 *   frame has no post for them); lives: flat [start, end, died, ...] triples, each stretch the player was in play --
 *   from their first frame, or the first after a death or an absence (a respawn, or a stock taken from a partner), to
 *   their last living frame, died 1 where a dying state ended it and 0 where the game or their post did; hits: flat
 *   [frame, victim, attacker, damage, ...] quadruples in frame order, attacker null where nobody is named.
 *
 *   The lives are read off the action states because the stock count cannot give them: in teams a living player's count
 *   drops when their partner takes a stock from them, and a death at 0% followed by the respawn leaves the percent as it
 *   was (found by review, 31 Dec 2026: the chart, inferring stocks from the count, cut a giver's stock short at the steal
 *   and lost its KO in 15 of 61 games, and put one KO on two stocks in 7).
 */
export function gameTimeline(frames, settings, stats) {
  // Numeric order: Object.keys puts the negative frames (not array indices) after the rest.
  const numbers = Object.keys(frames).map(Number).sort((a, b) => a - b);
  const players = settings.players.map((p) => ({ index: p.playerIndex, points: [], lives: [] }));
  const last = new Map();
  /** Each player's life in progress: its first frame and its last living frame so far. */
  const alive = new Map();
  for (const n of numbers) {
    const frame = frames[n];
    for (const row of players) {
      const post = frame?.players?.[row.index]?.post;
      const percent = post?.percent == null ? null : round(post.percent);
      const stocks = post?.stocksRemaining ?? null;
      const prev = last.get(row.index);
      if (!prev || prev.percent !== percent || prev.stocks !== stocks) {
        row.points.push(n, percent, stocks);
        last.set(row.index, { percent, stocks });
      }
      const life = alive.get(row.index);
      const living = post != null && !dying(post.actionStateId);
      if (living && life) life.end = n;
      else if (living) alive.set(row.index, { start: n, end: n });
      else if (life) {
        row.lives.push(life.start, life.end, post != null ? 1 : 0);
        alive.delete(row.index);
      }
    }
  }
  for (const row of players) {
    const life = alive.get(row.index);
    if (life) row.lives.push(life.start, life.end, 0);
  }
  const all = [...(stats.punishHits ?? []), ...(stats.flinchlessHits ?? [])].sort((a, b) => a.frame - b.frame || a.victimIndex - b.victimIndex);
  const hits = [];
  for (const h of all) hits.push(h.frame, h.victimIndex, h.playerIndex ?? null, round(h.damage));
  return { firstFrame: numbers[0] ?? 0, lastFrame: numbers.at(-1) ?? 0, players, hits };
}
