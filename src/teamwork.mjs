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
 *   players: { playerIndex: number, partnerOpenings: number, partnerOpeningsJoined: number, damageOnPartnerOpenings: number,
 *              doubled: number, punishedOn: number, killsOnPartnerDamage: number, killsSetUp: number }[],
 * }}
 *
 * Two more per player, built 31 Dec 2026 as the owner's "doubles insights" (OUTSTANDING.md 7a, "Doubled, and kills on a
 * partner's damage — built"), both plain counts of what happened, no claim of who deserved what:
 * - `doubled` of `punishedOn`: the punishes on this player opened by an opponent, and how many of them both opponents
 *   landed a hit in -- the team rows' two-player punish, seen from its victim;
 * - `killsOnPartnerDamage`: this player's kills on a stock their partner had dealt more of its damage to than they had,
 *   counted from the victim's last stock loss (or the game's start) to the kill, every attributed hit (a punish's moves
 *   and the hits that caused no hitstun); `killsSetUp` the same seen from the partner: the partner's kills on a stock
 *   this player had dealt more to. A kill credited to nobody or a teammate, on a stock neither had damaged, or by a
 *   player with more than one teammate, is in neither.
 */
export function teamwork(conversions, settings, knockouts = [], flinchlessHits = []) {
  if (!settings.isTeams) return null;
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const teamIds = [...new Set(settings.players.map((p) => p.teamId))].sort((a, b) => a - b);
  const teams = new Map(teamIds.map((teamId) => [teamId, { teamId, punishes: 0, shared: { count: 0, damage: 0, kills: 0 }, solo: { count: 0, damage: 0, kills: 0 } }]));
  const players = new Map(settings.players.map((p) => [p.playerIndex, { playerIndex: p.playerIndex, partnerOpenings: 0, partnerOpeningsJoined: 0, damageOnPartnerOpenings: 0, doubled: 0, punishedOn: 0, killsOnPartnerDamage: 0, killsSetUp: 0 }]));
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
    const victim = players.get(conversion.playerIndex);
    if (victim) {
      victim.punishedOn++;
      if (members.length >= 2 && members.every((i) => landed.has(i))) victim.doubled++;
    }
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
  killsOnDamage(settings, teamOf, players, conversions, knockouts, flinchlessHits);
  return { teams: [...teams.values()], unopened, players: [...players.values()] };
}

function killsOnDamage(settings, teamOf, players, conversions, knockouts, flinchlessHits) {
  const hits = [];
  for (const c of conversions) for (const m of c.moves) hits.push({ attacker: m.playerIndex, victim: c.playerIndex, frame: m.frame, damage: m.damage });
  for (const h of flinchlessHits) hits.push({ attacker: h.playerIndex, victim: h.victimIndex, frame: h.frame, damage: h.damage });
  const stockStart = new Map();
  for (const ko of [...knockouts].sort((a, b) => a.frame - b.frame)) {
    const from = stockStart.get(ko.victimIndex) ?? -Infinity;
    stockStart.set(ko.victimIndex, ko.frame);
    const killer = ko.killerIndex;
    if (killer == null || !teamOf.has(killer) || teamOf.get(killer) === teamOf.get(ko.victimIndex)) continue;
    // A partner is the one teammate: on a team of three there is no one partner, and the kill is in neither count.
    const mates = settings.players.filter((p) => p.teamId === teamOf.get(killer) && p.playerIndex !== killer);
    if (mates.length !== 1) continue;
    const partner = mates[0].playerIndex;
    let own = 0;
    let partners = 0;
    for (const h of hits) {
      if (h.victim !== ko.victimIndex || h.frame <= from || h.frame > ko.frame) continue;
      if (h.attacker === killer) own += h.damage;
      else if (h.attacker === partner) partners += h.damage;
    }
    if (partners > own) {
      players.get(killer).killsOnPartnerDamage++;
      players.get(partner).killsSetUp++;
    }
  }
}
