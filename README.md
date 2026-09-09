# slippi-doubles-stats

Reads any `.slp` replay — singles or doubles — and computes real conversion/
combo/kill/damage stats, including for doubles, which upstream
`@slippi/slippi-js` refuses to compute at all today (`getStats()` returns
empty conversions/combos for anything but exactly 2 players).

This implements "Option A" from a root-cause writeup on why `lastHitBy`
(the field this whole problem traces back to) goes stale in doubles:
reconstruct the attacker downstream, from fields already in every replay,
without touching the game or the replay format.

**Status: independent research / prototype.** Not affiliated with or
endorsed by Project Slippi. Not yet submitted anywhere.

## Why upstream can't do this today

`ConversionComputer`/`ComboComputer`/`StockComputer`/`InputComputer`/
`ActionsComputer` are all gated by `getSinglesPlayerPermutationsFromSettings`,
which returns `[]` for anything but 2 players. Critically, the conversion/
combo logic doesn't even read the raw `lastHitBy` field — in singles it just
assumes "the other player" caused any damage the opponent took, which is
trivially true with only one other player. That assumption breaks with 3+
players, hence the hard gate.

## What this does differently

- **`src/resolveAttacker.mjs`** — per-frame attacker resolution: trust the
  raw `lastHitBy` field when it's already valid; for exactly 2 players, fall
  back to the same "only one other player" elimination upstream uses; for 3+
  players, pair the victim's held-state (pummel/throw/command-grab) against
  the one attacker-side player in the matching state. If none of that
  resolves cleanly (zero-knockback, ambiguous pairing), the hit is left
  **genuinely unresolved** rather than guessed — forcing an attribution there
  would be wrong often enough to matter, since the same sentinel value is
  also the *correct* value for real non-player damage.
- **`src/doublesConversionComputer.mjs`**, **`doublesComboComputer.mjs`** —
  vendored + restructured copies of upstream's computers: one state slot per
  *victim* instead of per fixed (attacker, victim) pair, with the attacker
  resolved per hit instead of baked into a permutation. This is what lets a
  conversion started by one player and finished by their teammate track
  correctly.
- **`src/doublesSimpleComputers.mjs`** — `StockComputer`/`InputComputer` are
  purely per-player internally (verified by reading their source) and just
  needed the permutation gate lifted. `ActionsComputer` is the same except
  for one sub-stat (tech-in vs tech-away, which needs *an* opponent position)
  — paired against a fixed proxy opponent rather than a per-frame nearest
  player; documented limitation, doesn't affect any other action stat.
- **`src/doublesOverall.mjs`** — fixes a real upstream gap: `conversionCount`
  (the denominator for `damagePerOpening` and `successfulConversions`) counts
  *any* conversion where you weren't the victim, including ones your own
  teammate did — inflating the ratio in doubles. Filtered to real opponents
  only, the same team-aware list the sibling ratios already use.

## Validation

**Ground truth match** — `slp/doubles.slp` (upstream's own doubles test
fixture, pulled from the `slippi-js` repo) contains 6 frames independently
hand-verified against the writeup. This tool resolves all 6 to the identical
attacker, at the exact frame, matching the exact percent deltas:

```
npm run verify-ground-truth
```

**Zero regression on singles** — checked against 3 real singles replays from
slippi-js's own test suite (`sheik_vs_ics_yoshis.slp`, plus the `pummel.slp` /
`throwGrab.slp` fixtures — the exact held-state categories this bug affects),
diffing every stat against upstream's own official `game.getStats()`. All
three match exactly: conversion count, combo count, stock count, per-player
kill count, and total damage dealt.

```
npm run regression-test
```

**Not yet validated**: broader real-world doubles coverage. `doubles.slp` is
a small, curated 135-frame fixture — it resolves 100% of hits because it was
built to hit exactly the cases this technique covers. Point the CLI at a
larger set of real doubles replays to get a true resolution-rate reading —
see the `resolution` block in the output.

## CLI

```
node cli.mjs path/to/replay.slp               # human-readable summary
node cli.mjs path/to/folder                    # batch, one summary per file
node cli.mjs path/to/replay.slp --json         # full stats as JSON to stdout
node cli.mjs path/to/replay.slp --out out.json
```

Output includes a `resolution` block: how many damage frames resolved to a
real attacker vs. stayed genuinely open, so you can see the actual coverage
rate on your own replays rather than trusting a canned number.

## Setup

```
npm install
```

Test fixtures are already checked into `slp/` (pulled from
`project-slippi/slippi-js`'s own test suite). To add more, drop any `.slp`
file into that folder or point the CLI at a path elsewhere on disk.

## License

LGPL-3.0-or-later, matching `@slippi/slippi-js`. Several files in `src/` are
directly adapted from that project's source (see the license header at the
top of each) and are derivative works under the same license; original files
in this project are licensed the same way for consistency. See `LICENSE`.

None of this is affiliated with, endorsed by, or submitted to Project
Slippi — it's independent analysis of publicly available, MIT/LGPL-licensed
source.
