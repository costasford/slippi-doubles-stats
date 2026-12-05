// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Where each hit's attacker came from, in a few words a player can read: the improvements plan's buckets (built 4 Dec
// 2026, OUTSTANDING.md 7a, "What the page computes and dropped, shown"), counted over every hit a game's punishes and
// flinchless hits hold.
//   game     -- the game's own field, lastHitBy, taken as it stands (src/resolveAttacker.mjs, "raw")
//   record   -- the attack-instance record Slippi writes from 3.16 on, read back to its owner ("instance")
//   rules    -- worked out from the replay by every other rule in src/resolveAttacker.mjs
//   singles  -- a singles hit with only one other player to have dealt it ("trivial-singles")
//   nobody   -- damage no player dealt: the magnifying glass, a Kong Karry breakout, a fighter's own move
//   open     -- a hit no rule could answer

const BUCKETS = {
  raw: "game",
  instance: "record",
  "trivial-singles": "singles",
  "magnifying-glass": "nobody",
  "cargo-breakout": "nobody",
  "self-damage": "nobody",
};

/**
 * @param {Record<string, number>} methodCounts the conversion computer's answers by method
 * @param {number} unresolvedCount the conversion computer's hits no rule answered
 * @param {{ method: string | null }[]} flinchlessHits
 */
export function hitProvenance(methodCounts, unresolvedCount, flinchlessHits) {
  const counts = { game: 0, record: 0, rules: 0, singles: 0, nobody: 0, open: unresolvedCount };
  for (const [method, n] of Object.entries(methodCounts ?? {})) counts[BUCKETS[method] ?? "rules"] += n;
  for (const hit of flinchlessHits ?? []) {
    if (hit.method == null) counts.open++;
    else counts[BUCKETS[hit.method] ?? "rules"]++;
  }
  return counts;
}
