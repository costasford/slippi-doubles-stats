// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Who hit whom: one game's damage, hits and KOs by attacker and victim.
//
// Every hit is already credited, inside a punish (a conversion's moves, its victim the conversion's playerIndex) or
// outside one (src/doublesFlinchless.mjs's hits, which put nobody in hitstun). This only adds them up by pair, so a
// player's row over their opponents is their "Damage done" exactly (src/doublesOverall.mjs sums the same two sources
// the same way; test/hit-matrix.test.mjs checks the two agree), and their row over their teammate is friendly fire.
// A hit no rule could credit is the attacker null's ("nobody"); so is a hit inside a punish credited to its own victim
// (an own bomb), which the conversion computer books under no attacker (src/doublesConversionComputer.mjs,
// `attributed`), where a flinchless one stays its owner's and fills their own cell. A KO the game credits to nobody,
// a self-destruct among them, is nobody's too. The magnifying glass's damage, which the game deals and no player does, is kept apart by
// victim, as src/magnifyingGlass.mjs counts it.

/**
 * @returns {{ cells: { attacker: number | null, victim: number, damage: number, hits: number, kos: number }[],
 *             glass: { victim: number, damage: number }[] }}
 */
export function hitMatrix(stats) {
  const cells = new Map();
  const cell = (attacker, victim) => {
    const key = `${attacker}:${victim}`;
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { attacker, victim, damage: 0, hits: 0, kos: 0 }));
    return c;
  };
  for (const conversion of stats.conversions ?? []) {
    for (const move of conversion.moves) {
      const c = cell(move.playerIndex ?? null, conversion.playerIndex);
      c.damage += move.damage;
      c.hits += move.hitCount ?? 1;
    }
  }
  for (const hit of stats.flinchlessHits ?? []) {
    const c = cell(hit.playerIndex ?? null, hit.victimIndex);
    c.damage += hit.damage;
    c.hits += 1;
  }
  for (const ko of stats.knockouts ?? []) cell(ko.killerIndex ?? null, ko.victimIndex).kos += 1;
  const order = (a) => (a == null ? Infinity : a);
  return {
    cells: [...cells.values()].sort((a, b) => order(a.attacker) - order(b.attacker) || a.victim - b.victim),
    glass: Object.entries(stats.resolution?.magnifyingGlass?.byPlayer ?? {})
      .map(([victim, damage]) => ({ victim: Number(victim), damage }))
      .filter((g) => g.damage > 0),
  };
}
