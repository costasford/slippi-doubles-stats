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
  players, pair the victim's held-state (grab/pummel/throw/command-grab)
  against the attacker-side player(s) in a matching state. Doubles allows
  two unrelated grabs at once, so a match isn't automatically unique — when
  it isn't, two further tiebreakers apply, both sourced from real recorded
  game data rather than guesses: (1) which candidate's own `lastAttackLanded`
  just changed this frame (flags whose attack just registered a hit), and
  (2) for sustained multi-hit pummels, where each candidate's
  `actionStateCounter` lands modulo their own character's real pummel
  animation length against that character's real pummel hit-frame (see
  `src/framedata.mjs`) — since pummel timing is character-specific and
  `lastAttackLanded` only flags the *first* hit in a mashed sequence. A
  projectile item (laser, needle, etc.) that vanished exactly on the
  victim's position this frame, with time left before its own natural
  expiry, is checked too — team attack is always on in doubles, and these
  items are confirmed to disappear on hit. If none of that resolves cleanly
  (zero-knockback, still-ambiguous pairing), the hit is left **genuinely
  unresolved** rather than guessed — forcing an attribution there would be
  wrong often enough to matter, since the same sentinel value is also the
  *correct* value for real non-player damage.
- **`src/framedata.mjs`** / **`src/data/framedata.json`** — vendored copy of
  `@slippi/slippi-js`'s own per-character move animation data (see the
  license note at the top of `framedata.mjs` for why it's copied in rather
  than imported at runtime).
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

**Held-out accuracy** — the important one. Resolving a lot of hits is
easy; resolving them *correctly* is the whole point, and "it produced an
answer" is not evidence the answer is right. Most damage frames carry a
valid raw `lastHitBy` — the game itself saying who landed the hit — so
those are labelled examples. `scripts/validate-precision.mjs` masks that
field on each one in turn, asks the resolver to work the attacker out from
everything else, and compares its answer against the truth it never saw:

```
node scripts/validate-precision.mjs D:\Slippi\doubles --limit 200
```

That measures each method's real precision, and it has repeatedly changed
the design rather than just decorating it: a hitlag-based rule that fired
confidently scored **11.8%** and was deleted outright; the special-move
checks were mis-firing until they were reordered behind move timing;
move-timing itself went from 97.9% to 98.9% once its matches were sanity
checked against each move's real hitbox damage. Any new rule should be
justified this way before it ships.

**Real-world coverage** — run against every real doubles replay in one
user's own collection (5,362 files, `scripts/batch-test-real-replays.mjs`):
zero crashes, zero unparseable files, 99.93% of damage frames resolved to a
real attacker. The one file that fell well below that average (32.8%) traced
to a specific gap (missing item-thrown-projectile attribution) rather than a
flaw in the core approach, and is now fully resolved after the fix; ongoing
refinement is tracked by re-running `scripts/diagnose-unresolved-sample.mjs`
against real data and fixing what it finds, not by assuming coverage.
`doubles.slp` (the curated ground-truth fixture above) resolves 100% of
hits because it was built to hit exactly the cases this technique covers —
it's the real replay collection that stress-tests the long tail.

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
