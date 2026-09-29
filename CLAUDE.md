# Working notes for this repository

`OUTSTANDING.md` is the state of the work: what stands, what is left, what has been
measured and rejected. Read it before proposing anything. This file is the *method*.

## Two rules that exist because they were broken

**Read the file before describing the codebase.** Every claim about what this project
already does, already models, or already reads is one `grep` away from being checked.
Asserting it from memory has produced the worst corrections here — "the stale queue is
not understood" when `src/staleMoves.mjs` documents it in forty lines, and "this project
reads ftCommonData off the disc" when it had measured those constants from replays.

**A mechanic that would explain a puzzle is a hypothesis, not a finding.** Do not write
it into `OUTSTANDING.md` or a commit message until it has been checked against data or
source. The failures all had the same shape: find something real in the decomp, attach
it to an open residue, write the attachment down as established. The grounded knockback
clamp "explained" the 0.17 cluster until its value turned out to be 8.3, a velocity that
almost never binds.

**Attach the provenance to every claim, because a later session cannot tell.** This is
the rule the other two exist to serve. Compaction does not lose what is on disk — but a
hypothesis written into `OUTSTANDING.md` as a bare assertion is read by the next session
as established fact and built on. That has happened twice here: section 2c carried "the
44/45 split is `atan2` rounding" and section 8d carried the clamp explanation, and both
were wrong.

Where this project is at its best it is impossible to misread:

> *"The decomp does not give x1A4's value, so it was measured: over 799 games outside
> both scored slices, 7,685 hits…"*

That tells a reader exactly how much to trust it. "The split is `atan2` rounding" does
not. Say **measured over what**, **read off what**, or **inferred from what** — and if it
is none of those, say that it is a guess.

## Which file owns which mechanic

Written down because getting this wrong produced the worst correction in the project's
history — claiming the stale-move queue was not understood while `staleMoves.mjs`
documented it in forty lines.

| mechanic | file |
|---|---|
| stale-move queue, attack instances, `ft_80089118` | `src/staleMoves.mjs` |
| knockback, launch velocity, the Sakurai angle, weights | `src/knockback.mjs` |
| hitbox and hit-window lookups, the disc tables, throws | `src/framedata.mjs` |
| every attribution rule, and the ablation hooks | `src/resolveAttacker.mjs` (4,000 lines) |
| hits that cause no hitstun | `src/doublesFlinchless.mjs` |
| damage nobody dealt (the off-camera tick) | `src/magnifyingGlass.mjs` |
| kill credit, death direction | `src/doublesKnockouts.mjs` |
| conversions and combos | `src/doubles{Conversion,Combo}Computer.mjs` |
| the disc: FST, HSD archives, subaction scripts | `scripts/extract-hitboxes.mjs` |
| the disc: rebuilding the hitbox tables | `scripts/build-framedata-disc.mjs` |
| the disc: `ftCommonData` and the stale slot values | `scripts/read-ftcommondata.mjs` |
| the accuracy harness | `scripts/measure.mjs`, `scripts/validate-instance-truth.mjs` |

## Measuring

- `node scripts/measure.mjs D:/Slippi/doubles --workers 6` — the whole collection,
  **~11 minutes**, sharded, frame-cache backed. This is the harness. Use it.
- `scripts/diff-variants.mjs` parses replays without the cache and takes **hours** over
  the same range. It answers hit-by-hit transitions; do not reach for it when
  `measure.mjs` answers the question.
- Sweep on a subset (`--limit 200`) and confirm the winner over the whole collection.
  Do not queue five full-collection arms to answer a yes/no question, and never
  re-measure a baseline that was measured minutes ago.
- **`--limit` is an END INDEX, not a count.**
- Only **1,203 of 5,362** replays carry an attack-instance record to score against, and
  they sit at walk indices **1700-2999**. A probe run over indices 1-300 scores nothing.

## The error-list trap

A probe over the known errors finds what a change *repairs* and is structurally blind to
what it *costs*. Every proposal gets netted over the whole collection before it is
believed. This has cost real work three times: the reach cap, the damage ceiling and the
side veto were each correct about Melee and each lost accuracy.

The reason, worth keeping in mind for any new rule: a `false` return from a fits-style
predicate is read as "did not hit", so a signal that holds 99.8% of the time is wrong
about one time in 450 — against a chain already at 99.96%.

## Ablation hooks

`SDS_DISABLE_METHODS`, `SDS_EXPERIMENTS`, `SDS_LAUNCH_GUARDS`, `SDS_MOVE_DAMAGE_CEILING`
and friends run a change without making it the default. A proposal becomes the default
only when it measures better. One that does not is **deleted, with its numbers recorded
in a comment where the code would have lived** — that record is why the same idea is not
tried twice.

## Before committing

`npm test` (10 tests) and `node scripts/regression-test.mjs` (225 comparisons against
upstream singles behaviour). Both must pass.

## Data sources, and their standing

- **The disc** is the user's own dump: `Super Smash Bros. Melee (v1.02).iso` on the
  Desktop. First-hand and authoritative. `scripts/build-framedata-disc.mjs` and
  `scripts/read-ftcommondata.mjs` read it. The decompilation reconstructs the
  *executable* and ships **no game data**, so values live on the disc and only the
  structure is in the decomp.
- **The decompilation** (`doldecomp/melee`) is read through `gh api` or WebFetch,
  **never cloned or downloaded**.
- **SSBWiki** is cited by page revision.
- **libmelee** is vendored with its LGPL-3.0 status recorded in the data file.
- **FightCore** (`FightCore/frame-data`) is **GPL-3.0** and this repository is headed for
  publication. Use it in `.cache` to check a figure; vendor nothing; re-derive anything
  worth keeping from the disc.
- `build-framedata-disc.mjs` serialises `framedata-disc.json` **by hand**, not through
  `JSON.stringify`. A new key has to be added in two places or the file silently omits
  it while reporting success.

## Constraints

- **Never push, open an issue or open a PR without being told to.** The repository has no
  remote; every commit is local.
- Replays carry other players' names and connect codes. Analyse locally, publish nothing.
- **No detached background jobs** (`nohup … &`). Use the Bash tool's `run_in_background`
  so the user can see what is running.
- Never kill a PID without first verifying its command line; prefer stopping the task by
  its harness id.
- Logs and scratch output go to the repository root or `.cache`, which is gitignored.
