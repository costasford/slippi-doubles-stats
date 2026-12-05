// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Teamwork in a teams game's punishes: how often both teammates landed hits in one punish on an opponent, and what
// each player added to the punishes their partner opened.
//
// The definitions are the improvements plan's recommendations, taken 4 Dec 2026 under the owner's "keep building the
// plan out" and revisable (OUTSTANDING.md 7a, "Teamwork in the punishes"):
// - a punish belongs to its opener's team -- the opener src/doublesOverall.mjs counts an opening by (openerIndexOf) --
//   and is on an opponent where its victim is on the other team; a punish with no opener belongs to neither side and
//   is counted apart (`unopened`), so the parts are not read as adding up to every punish;
// - it is a two-player punish where both teammates landed at least one hit in it, whoever landed more;
// - its damage is the punishing team's own moves in it, a hit by anybody else (the victim's partner, nobody) left out.

import { openerIndexOf } from "./doublesOverall.mjs";

/**
 * @returns {null | {
 *   teams: { teamId: number, punishes: number, shared: { count: number, damage: number, kills: number },
 *            solo: { count: number, damage: number, kills: number } }[],
 *   unopened: number,
 *   players: { playerIndex: number, partnerOpenings: number, partnerOpeningsJoined: number, damageOnPartnerOpenings: number }[],
 * }}
 */
export function teamwork(conversions, settings) {
  if (!settings.isTeams) return null;
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const teamIds = [...new Set(settings.players.map((p) => p.teamId))].sort((a, b) => a - b);
  const teams = new Map(teamIds.map((teamId) => [teamId, { teamId, punishes: 0, shared: { count: 0, damage: 0, kills: 0 }, solo: { count: 0, damage: 0, kills: 0 } }]));
  const players = new Map(settings.players.map((p) => [p.playerIndex, { playerIndex: p.playerIndex, partnerOpenings: 0, partnerOpeningsJoined: 0, damageOnPartnerOpenings: 0 }]));
  let unopened = 0;
  for (const conversion of conversions) {
    const opener = openerIndexOf(conversion);
    if (opener == null || !teamOf.has(opener)) {
      unopened++;
      continue;
    }
    const side = teamOf.get(opener);
    if (teamOf.get(conversion.playerIndex) === side) continue; // friendly fire: no side's punish on an opponent
    const team = teams.get(side);
    const members = settings.players.filter((p) => p.teamId === side).map((p) => p.playerIndex);
    const landed = new Set(conversion.moves.map((m) => m.playerIndex).filter((i) => members.includes(i)));
    const damage = conversion.moves.filter((m) => members.includes(m.playerIndex)).reduce((s, m) => s + m.damage, 0);
    const kind = members.length >= 2 && members.every((i) => landed.has(i)) ? team.shared : team.solo;
    team.punishes++;
    kind.count++;
    kind.damage += damage;
    if (conversion.didKill) kind.kills++;
    for (const i of members) {
      if (i === opener) continue;
      const row = players.get(i);
      row.partnerOpenings++;
      if (landed.has(i)) row.partnerOpeningsJoined++;
      row.damageOnPartnerOpenings += conversion.moves.filter((m) => m.playerIndex === i).reduce((s, m) => s + m.damage, 0);
    }
  }
  return { teams: [...teams.values()], unopened, players: [...players.values()] };
}
