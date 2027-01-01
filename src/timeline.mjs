// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// A game's timeline for the page (31 Dec 2026): each player's percent and stocks through the game, as the replay records
// them, and every hit with the attacker this project credits it to -- the punishes' hits one by one
// (computeDoublesStats's punishHits, the conversion computer's entries hit by hit) and the flinchless hits
// (src/doublesFlinchless.mjs). Nothing is computed anew: the points are the posts' own percent and stocks, kept only
// where either changes, and the hits are the report's own credit. A rise in percent no hit accounts for -- the
// magnifying glass's tick, a fighter's own move, a Kong Karry breakout -- is damage nobody dealt, and shows as such.

const round = (n) => Math.round(n * 100) / 100;

/**
 * @param {Record<number, any>} frames slippi-js's frames, keyed by frame number
 * @param {{ players: { playerIndex: number }[] }} settings
 * @param {{ punishHits?: { frame: number, victimIndex: number, playerIndex: number | null, damage: number }[],
 *           flinchlessHits?: { frame: number, victimIndex: number, playerIndex: number | null, damage: number }[] }} stats
 * @returns {{ firstFrame: number, lastFrame: number, players: { index: number, points: (number | null)[] }[],
 *             hits: (number | null)[] }}
 *   points: flat [frame, percent, stocks, ...] triples, one where a player's percent or stocks change (null where the
 *   frame has no post for them); hits: flat [frame, victim, attacker, damage, ...] quadruples in frame order, attacker
 *   null where nobody is named.
 */
export function gameTimeline(frames, settings, stats) {
  // Numeric order: Object.keys puts the negative frames (not array indices) after the rest.
  const numbers = Object.keys(frames).map(Number).sort((a, b) => a - b);
  const players = settings.players.map((p) => ({ index: p.playerIndex, points: [] }));
  const last = new Map();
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
    }
  }
  const all = [...(stats.punishHits ?? []), ...(stats.flinchlessHits ?? [])].sort((a, b) => a.frame - b.frame || a.victimIndex - b.victimIndex);
  const hits = [];
  for (const h of all) hits.push(h.frame, h.victimIndex, h.playerIndex ?? null, round(h.damage));
  return { firstFrame: numbers[0] ?? 0, lastFrame: numbers.at(-1) ?? 0, players, hits };
}
