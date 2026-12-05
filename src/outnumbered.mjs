// SPDX-License-Identifier: LGPL-3.0-or-later
//
// 2v1 situations in a teams game: a player fighting both opponents alone while their partner is out.
//
// The definition is the owner's, 5 Dec 2026 ("that is a good base level definition", OUTSTANDING.md 7a, "2v1
// situations — built"): the partner is out from the stock loss until they can act again after respawning. Read off
// the posts:
// - a fighter is in play where they have a post and their state is RebirthWait (13) or later. States 0-10 are the
//   dead ones, entered as the stock is lost; 11 is Sleep; 12 is Rebirth, the platform coming down, where nothing can
//   be done; on RebirthWait the fighter can act (any input leaves it). A fighter out of stocks has no post at all.
//   (Read off slp/doubles.slp and a 3.19 game of D:/Slippi/2026-10, 5 Dec 2026, `.cache/debug/dead-probe.mjs`: each
//   death 60 frames dead -- 176 for a star KO -- then 60 in Rebirth, then RebirthWait or play.)
// - a 2v1 is a run of consecutive frames on which the player is in play, their partner is not, and both opponents
//   are. An opponent losing a stock ends it -- that is a 1v1 -- and if they come back while the partner is still out,
//   that is a new 2v1.
// - it ends one of four ways, read on the first frame after the run, in this order: the player lost a stock, an
//   opponent lost a stock, the partner came back, or the game ended.
// - its damage is the hits the conversions and the flinchless hits credit, src/hitMatrix.mjs's two sources: dealt,
//   the player's hits on an opponent; taken, an opponent's hits on the player. A punish's move entry keeps only its
//   first hit's frame, so a move repeating across the run's edge counts where it began.
//
// Null outside a teams game of two teams of two.

const REBIRTH_WAIT = 13;

const inPlay = (frame, i) => {
  const post = frame?.players?.[i]?.post;
  return post != null && post.actionStateId != null && post.actionStateId >= REBIRTH_WAIT;
};

/**
 * @returns {null | {
 *   situations: { playerIndex: number, startFrame: number, endFrame: number, frames: number, damageDealt: number,
 *                 damageTaken: number, end: "lost-stock" | "took-stock" | "partner-back" | "game-ended" }[],
 *   players: { playerIndex: number, count: number, frames: number, damageDealt: number, damageTaken: number,
 *              lostStock: number, tookStock: number, partnerBack: number, gameEnded: number }[],
 * }}
 */
export function outnumbered({ frames, frameKeys, settings, conversions, flinchlessHits }) {
  if (!settings.isTeams) return null;
  const players = settings.players.map((p) => p.playerIndex);
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const teamIds = [...new Set(teamOf.values())];
  if (teamIds.length !== 2 || teamIds.some((t) => players.filter((i) => teamOf.get(i) === t).length !== 2)) return null;
  const partnerOf = (i) => players.find((j) => j !== i && teamOf.get(j) === teamOf.get(i));
  const opponentsOf = (i) => players.filter((j) => teamOf.get(j) !== teamOf.get(i));

  // Every credited hit as { frame, attacker, victim, damage }.
  const hits = [];
  for (const c of conversions ?? []) for (const m of c.moves) hits.push({ frame: m.frame, attacker: m.playerIndex ?? null, victim: c.playerIndex, damage: m.damage });
  for (const h of flinchlessHits ?? []) hits.push({ frame: h.frame, attacker: h.playerIndex ?? null, victim: h.victimIndex, damage: h.damage });

  const situations = [];
  for (const p of players) {
    const m = partnerOf(p);
    const [a, b] = opponentsOf(p);
    const alone = (f) => inPlay(f, p) && !inPlay(f, m) && inPlay(f, a) && inPlay(f, b);
    let start = null;
    let last = null;
    const close = (next) => {
      const f = next == null ? null : frames[next];
      const end = f == null ? "game-ended" : !inPlay(f, p) ? "lost-stock" : !inPlay(f, a) || !inPlay(f, b) ? "took-stock" : "partner-back";
      // The run is [start, last]; endFrame is the frame it ended on (the first not alone), or the last frame kept.
      const endFrame = next ?? last;
      const within = (h) => h.frame >= start && h.frame <= last;
      situations.push({
        playerIndex: p,
        startFrame: start,
        endFrame,
        frames: last - start + 1,
        damageDealt: hits.filter((h) => within(h) && h.attacker === p && (h.victim === a || h.victim === b)).reduce((s, h) => s + h.damage, 0),
        damageTaken: hits.filter((h) => within(h) && h.victim === p && (h.attacker === a || h.attacker === b)).reduce((s, h) => s + h.damage, 0),
        end,
      });
      start = null;
    };
    for (const k of frameKeys) {
      if (alone(frames[k])) {
        if (start == null) start = k;
        last = k;
      } else if (start != null) close(k);
    }
    if (start != null) close(null);
  }
  situations.sort((x, y) => x.startFrame - y.startFrame || x.playerIndex - y.playerIndex);

  const rows = new Map(players.map((i) => [i, { playerIndex: i, count: 0, frames: 0, damageDealt: 0, damageTaken: 0, lostStock: 0, tookStock: 0, partnerBack: 0, gameEnded: 0 }]));
  const key = { "lost-stock": "lostStock", "took-stock": "tookStock", "partner-back": "partnerBack", "game-ended": "gameEnded" };
  for (const s of situations) {
    const row = rows.get(s.playerIndex);
    row.count++;
    row.frames += s.frames;
    row.damageDealt += s.damageDealt;
    row.damageTaken += s.damageTaken;
    row[key[s.end]]++;
  }
  return { situations, players: [...rows.values()] };
}
