# Working notes for this repository

*(For people reading this: it is the working method of the AI assistant this project is built with, written to it.
To report a problem or contribute, read `CONTRIBUTING.md`.)*

`OUTSTANDING.md` is the state of the work: what stands, what is left, what has been
measured and rejected. Read it before proposing anything. This file is the *method*.

*(Published: the `.cache/` paths cited below are the author's local working evidence and the `D:/Slippi` collections
the author's replays, neither in the repository; `OUTSTANDING.md`'s first note.)*

## Start here

1. This file.
2. `OUTSTANDING.md`: "Where it stands", then "What remains" at the end of "The path to
   100%", then whichever of sections 2b–2e and 8 the task touches.
3. `git log --oneline -12`. Every commit message records what was measured, including
   the proposals that were measured and rejected — that record is why the same bad idea
   is not tried twice.

**The goal.** Melee is fully decompiled and exhaustively researched; there is an
explanation for everything that happens in it. Every remaining error should be traceable
to a specific thing not yet understood about the game — and then it should be
understood. Coverage follows from understanding, not from tuning: a change that lowers
the error count without explaining anything is reported as exactly that.

**Working with the user.** Explain the reasoning as you go — why an approach is the right
one, not only what was done. Check in before anything non-trivial, and say what you have
started in the background.

## The rules that exist because they were broken

**Read the file before describing the codebase.** Every claim about what this project
already does, already models, or already reads is one `grep` away from being checked.
Asserting it from memory has produced the worst corrections here — "the stale queue is
not understood" when `src/staleMoves.mjs` documents it in forty lines, and "this project
reads ftCommonData off the disc" when it had measured those constants from replays. The
same goes for a premise inherited from a comment or a commit message: "a charged smash's
scaling is already inside range.max" went through two commit messages unchecked, and
`getMoveDamageRange` has no smash charge in it at all.

**A mechanic that would explain a puzzle is a hypothesis, not a finding.** Do not write
it into `OUTSTANDING.md` or a commit message until it has been checked against data or
source. The failures all had the same shape: find something real in the decomp, attach
it to an open residue, write the attachment down as established. The grounded knockback
clamp "explained" the 0.17 cluster until its value turned out to be 8.3, a velocity that
almost never binds.

**Attach the provenance to every claim, because a later session cannot tell.** This is
the rule the others exist to serve. Compaction does not lose what is on disk — but a
hypothesis written into `OUTSTANDING.md` as a bare assertion is read by the next session
as established fact and built on. That has happened twice here: section 2c carried "the
44/45 split is `atan2` rounding" and section 8d carried the clamp explanation, and both
were wrong — and both survived their own corrections elsewhere in the document until an
audit (ca126a6) found them.

Where this project is at its best it is impossible to misread:

> *"The decomp does not give x1A4's value, so it was measured: over 799 games outside
> both scored slices, 7,685 hits…"*

That tells a reader exactly how much to trust it. "The split is `atan2` rounding" does
not. Say **measured over what**, **read off what**, or **inferred from what** — and if it
is none of those, say that it is a guess.

**A finding that lives only in a commit message is lost.** The next session reads
`OUTSTANDING.md`, not `git log`. 1bbd644 found how Melee picks between two hits on one
frame and said in its message that `OUTSTANDING.md`'s conclusion about those frames was
wrong; the document went on saying it until the audit. Anything a commit establishes or
corrects goes into `OUTSTANDING.md` in the same commit.

## Which file owns which mechanic

Written down because getting this wrong produced the worst correction in the project's history — claiming the stale-move
queue was not understood while `staleMoves.mjs` documented it in forty lines. This is the index; **`docs/mechanics.md`
holds the full table** (every reading, its function names, its `SDS_NO_*` switch and the `OUTSTANDING.md` section it is
written up in). Read the row there before describing or changing a mechanic, and add to it, not here, when one is built.

| mechanic | file |
|---|---|
| the stale-move queue, attack instances, the move id each state stales by, every push and booking the victim loop makes | `src/staleMoves.mjs`; `src/data/move-ids.json`; the probe `scripts/probe-stale-misses.mjs` |
| knockback, launch velocity, weights; the crouch at a hit and a victim's smash charge | `src/knockback.mjs` |
| what the game does to a launch after the formula (slide, bounce, jab reset, combine), the Sakurai angle | `src/knockback.mjs`, `src/resolveAttacker.mjs` |
| hitbox and hit-window lookups, the disc tables, throws, carried hitboxes, a window by its animation's length | `src/framedata.mjs` |
| a looping script's windows placed by its own clock | `src/scriptClock.mjs` |
| every attribution rule, and the ablation hooks | `src/resolveAttacker.mjs` |
| hits that cause no hitstun; a throw's release counted in its punish | `src/doublesFlinchless.mjs`, `src/doubles{Conversion,Combo}Computer.mjs` |
| damage nobody dealt (the glass's tick, self-damage, a Kong Karry breakout), the glass's charges | `src/magnifyingGlass.mjs` |
| the replay's raw bytes slippi-js skips (state flags, characters, item misc bytes, item damage, rollback copies, pre-frames) | `src/replayFlags.mjs` |
| everything put on a parsed replay's frames, in order | `src/frameReads.mjs` |
| a freeze count and an item's owner rebuilt for a replay too old to record them | `src/rebuiltFields.mjs`; measured with `scripts/count-rebuild.mjs` |
| kill credit, death direction, a KO's and a punish entry's move and label | `src/doublesKnockouts.mjs` |
| conversions and combos, a punish's opener | `src/doubles{Conversion,Combo}Computer.mjs`, `src/punishOpener.mjs`, `src/doublesOverall.mjs` |
| who hit whom, a game's timeline, teamwork, hit provenance, the session view, sets, 2v1s, the one entry point | `src/hitMatrix.mjs`, `src/timeline.mjs`, `src/sets.mjs`, `src/teamwork.mjs`, `src/provenance.mjs`, `src/session.mjs`, `src/outnumbered.mjs`, `src/statsFromReplay.mjs` |
| the web page (worker, report, views, the folder scan and picker, a watched folder, the history across nights, the build check, the smoke test) | `web/` (`web/README.md`) |
| a fighter's hitbox slots run frame by frame (Ness's lingering slot 0) | `src/lingeringHitbox.mjs` |
| the disc readers: hitboxes, subaction scripts, ftCommonData, fighter attributes, item scripts, throw releases, item throws, reflection, stages | `scripts/extract-hitboxes.mjs`, `scripts/build-framedata-disc.mjs`, `scripts/dump-subaction.mjs`, `scripts/read-*.mjs` |
| where a fighter's parts and boxes are on a frame (a tool, read by no rule) | `scripts/lib/geometry.mjs`, `scripts/lib/disc.mjs` |
| the accuracy harnesses and the older replays' Dolphin truth | `scripts/measure.mjs`, `scripts/validate-instance-truth.mjs`, `scripts/validate-precision.mjs`, `scripts/every-set.mjs`, `scripts/regenerate-replays.mjs` |

## Measuring

- `node scripts/measure.mjs D:/Slippi/doubles --workers 6` — the whole collection,
  **~11-13 minutes**, sharded, frame-cache backed. This is the harness. Use it. (About 16 minutes at 4a439d9,
  22 Oct 2026, the resolver having grown. About 19 minutes at four workers on 21 Nov 2026, 1,116 s
  (`.cache/cw-on-main.txt`), not timed at six since; six took 989 s on 13 Nov 2026, `.cache/full-e1d.txt`.
  On 31 Dec 2026 at six workers: 1,847 s with Node's own process.env and 1,191 s, about 20 minutes, with the plain copy
  the harnesses now make, `scripts/lib/plain-env.mjs`, every answer the same; `.cache/debug/speed/full/`. With the frame
  cache's column copies, the same day: 786 s, about 13 minutes, the first run making them 3,161 s once;
  `.cache/debug/slimcache/full/`.)
- `node scripts/validate-precision.mjs D:/Slippi/doubles --from A --limit B --workers 6` — the older replays,
  scored against `lastHitBy`. `--workers` shards it as `measure.mjs` shards its harness and writes the same files and
  lines one process writes (checked byte for byte over replays 0-600, 22 Oct 2026); six workers take 0-600 from 283 s
  to about 140 s, and twelve took 163 s. Since 31 Oct 2026 it takes every damage frame: what its victim-state gate
  takes prints first, as it always has, and the hits the gate leaves out — flinchless, and a fighter in ThrownF, ThrownB,
  ThrownHi or ThrownLw — follow in a section of their own after the line `ALL`, asked in a second pass on a copy of the
  frames, their answers in `<SDS_ANSWERS>-offgate`, and the first 400 of each kind answered wrong, left open, given no
  player or whose call threw (a kind's throws capped apart) in `precision-flinchless-thrown.json`. It skips a replay that
  carries the record, by the instance harness's own version test read off the Game Start, so `--from 1700 --limit 3000`
  scores the 103 replays there too old for it, in about 90 s at four workers. Over 0-600 at four workers the extended
  harness took 4 min 53 s, and 4 min 29 s with its review's fixes, against HEAD d0e7f58's 3 min 47 s, one run each
  (`.cache/debug/hx/p2/`, `.cache/debug/hx/fix/p2/`); single-process the second pass took 80 s beside a 260 s load and a
  156 s first pass (`.cache/debug/hx/order/out-0-600/summary.txt`; `OUTSTANDING.md` 3, "The older replays' harness takes
  every hit"). At four workers on 21 Nov 2026 (`.cache/debug/cyc/net.log`, its done times): 0-600 in 181 s, 600-1700 in
  326 s, 1700-3000 in 62 s and 3000-5356 in 619 s, the four ranges about 1,190 s.
- **Every set as one arm** (since 27 Nov 2026): `node scripts/every-set.mjs <arm> --baseline <arm>` runs the stale
  probe on both native-record sets, `measure.mjs` on the main collection, the second set and `--records`, and
  `validate-precision.mjs` on its four ranges, every answer kept, all of it under `.cache/arms/<arm>/` (an arm is never
  overwritten), then compares every answers folder with the baseline's by `diff-answers.mjs` and each probe's output
  line for line, exiting 1 on any change; `--tree <dir>` runs a frozen copy's code, making and removing the
  `.cache/oracle-records` junction itself; `--compare <a> <b>` compares two kept arms; `--dry-run` prints the steps.
  It replaces the scratch run scripts (`.cache/debug/fresh/net.sh` and its copies). Its compare step was checked on two
  kept second-set arms (the Nana build's and the climbers' builds', 2 of 53,157 changed, as recorded) and on one arm
  against itself (0); ~~a full run of the script itself not yet made~~ *its first full run, 27 Nov 2026: arm
  `base-435d9c4` on a frozen copy of 435d9c4 (`.cache/debug/every-set-bd0bf4a/tree`, `run.log`) against `climb`, the
  25 Nov run laid out as an arm (`.cache/arms/climb/TREE.txt` says how), 5,214 s at six workers, every answer and every
  probe line the same, 7 of 7 compared.*
- **Where a run's time goes** (measured 22 Oct 2026 with scratch profiles): about 70% loading the frame cache — a
  replay's entry is 15-17 MB, read off the disk in about 50 ms and rebuilt by `v8.deserialize` in 210-280 ms — and about
  30% the resolver, about 107 ms a replay with the record masked. About six loads at once saturate this 12-core, 16 GB
  machine, so more workers, or the two harnesses side by side, buy nothing. *Since 31 Dec 2026 each entry has a column
  copy beside it (`scripts/lib/frame-columns.mjs`, `<entry>.cols.v8`, about 3.2 MB), read in its place and decoded to the
  same objects; made on an entry's first read, about a second a game, and only where it decodes deeply equal to it.
  `SDS_NO_FRAME_COLUMNS=1` reads the entries alone. Where the rest goes, profiled 1 Jan 2027: `OUTSTANDING.md` 7, "Where a harness run's time goes with the columns in". Every harness reads them, the main collection's 17.4 GB; the second
  set's were made the same day (its `measure.mjs` 93 s to 69 s, the stale probe over it 211 s to 112 s).*
- **Timing the page** (9 Nov 2026, `OUTSTANDING.md` 7a, "A punish's move entries against the record, built", its
  cost): build the worker once per tree (`.cache/debug/stale-speed/vite.src.config.ts`, `@sds` pointed at that tree's
  src), and time the builds in ABBA order on a machine checked quiet. This machine slows run by run as it heats (eight
  runs of the same ten games went 3.49 s to 5.72 s), so strict alternation flatters whichever build goes first: base
  first, a change whose cost ABBA order could not resolve (some 2% expected) read as 13-19% slower on the first round. Another session's census swings the wall
  clock 2× on its own.
- **A change to the rebuilt freeze or owner** (`src/rebuiltFields.mjs`, since 30 Dec 2026): `node scripts/count-rebuild.mjs
  <folder> --workers 6 [--switch SDS_NO_REBUILD_X]... [--base <rev>] --out <file>` grades every rebuilt count and fresh
  freeze against the record, each switch off against on, and compares HEAD with the rebuild at `<rev>` under both stripped
  conditions (3.7, owners kept; 3.5, owners rebuilt after the freeze, every owner compared), writing the games whose
  rebuilt fields differ, and the `SDS_NO_REBUILD_*` switches set when it ran, to `<file>`. It reads slim copies of the
  cache, only the fields the rebuild reads (`scripts/lib/rebuild-slim.mjs`, `.cache/rebuild-slim/<hash of src/ but
  rebuiltFields.mjs>/`, about 4 MB a game), in arrays: as first built, at six workers, the main collection 3,875 s
  building the copies and 1,104 s warm, the second set 322 s and 146 s (with its checks, 181 s and 1,522 s warm); the count it replaced was
  stopped after about 40 minutes on the main collection with nothing written. A game whose rebuilt fields do not change
  cannot change an answer on a stripped copy, so the answer arms run on the listed games alone: `SDS_ONLY_WALK=<file>`
  (`validate-instance-truth.mjs`, and `measure.mjs`, whose workers inherit it), run under the same switches, and
  `diff-answers.mjs --subset` against a whole arm, which says how many replays each arm alone holds. Checked on 3003cb4's
  arms: every game whose answers moved (7 and 30) was in the list `--base f24a118` wrote (12 and 194 games). What the
  list cannot see the tool refuses (exit 1, `--force` past it): a base whose other `src/` files or the cache's, strip's or
  slim copy's code differ from the working tree's (its rebuild runs against the working tree's helpers), and a change to
  a value `rebuiltFields.mjs` exports (`ITEM_KIND_MAKER`, `ITEM_MAKING_MOVES`, read by the resolver on every game); a
  field the rebuild names or reads that the copies drop fails the run as SLIMREAD (`OUTSTANDING.md` 7a, "A shield rehit
  past its segment and a swing's landed box, rebuilt — built"). `--residue <file>` writes every run whose rebuilt count is not the record's, under the 3.7 strip, one JSON line each, with
  its tallies, and `--head-file <file>` grades a copy of `rebuiltFields.mjs` kept in `src/` as `.rebuiltFields.<name>.tmp.mjs`
  in HEAD's place (`OUTSTANDING.md` 7a, "The rebuilt freeze's residue read by workflows: a back-to-back freeze, a hurt over his own contact and the run's first counts — built").
- **A probe that wants some characters' games** asks `scripts/lib/replay-index.mjs` first: `replayIndex(root)` gives
  every replay in walk order with its players — built once in about a minute, kept in `.cache/replay-index.json` —
  and `replaysWith(rows, ...names)` the ones with those characters, so it opens 23 Mewtwo games rather than 5,362
  (`probe-shadow-ball.mjs`: 15 s, against 10-15 minutes reading every replay).
- **A second scored set, `D:/Slippi/2026-10`** (24 Oct 2026): 252 doubles games recorded by Slippi 3.19.1, every one
  carrying the record (and 32 singles, which the harness skips), kept apart from `D:/Slippi/doubles` at the user's
  choice so that collection's walk order, and every range here, stays as it was — and 45 more doubles games since (30 Oct
  2026), 297 in all, sorting after the first 284 replays so that every walk index before them stands. Measure it beside
  the main run with `node scripts/measure.mjs D:/Slippi/2026-10 --workers 6`, keeping its ~~six~~ seven files apart as the main
  run's are *(seven since 7 Nov 2026, `instance-more.json`; corrected 22 Nov 2026; the set took 91 s at four workers on
  21 Nov 2026, `.cache/cw-on-new.txt`)*, and
  census it with `node scripts/census-residue.mjs <arm> D:/Slippi/2026-10 --list`. A probe that reads it takes its own
  index file, `replayIndex("D:/Slippi/2026-10", ".cache/replay-index-2026-10.json")`: given another root, the default
  index file is rewritten for it.
- **The older replays scored against a regenerated record** (5 Nov 2026): `node scripts/regenerate-replays.mjs
  D:/Slippi/doubles --every 10` regenerated a tenth of them, 414 games, in 7,338 s (`--walk i,j,...` for chosen ones;
  a game with a sidecar already is skipped, so a run picks up where the last left off), and `node scripts/measure.mjs
  D:/Slippi/doubles --workers 6 --records` scores every one with a sidecar — 418 in 167 s — on the original's frames,
  the record grafted on before each game's first difference, and under `SDS_ANSWERS` its answers files are
  `answers-records-<from>-<limit>.json`. It runs Dolphin on
  this machine: the full run, some 18 hours, is the user's call, and nothing else that loads the machine should run
  beside it. *Run since (6 Nov 2026): the other 3,730 games in 56,730 s, 598 frames a second, so that every older
  doubles game but five (walks 282, 3124, 3153, 3360 and 4563, ending before frame 0) has a sidecar, 4,154; `--records`
  scores them all in 1,067 s at six workers (1,103 s at four on 21 Nov 2026, `.cache/cw-on-rec.txt`). Nothing needs Dolphin again unless a game is added or a sidecar re-made.*
- `scripts/diff-variants.mjs` parses replays without the cache and takes **hours** over
  the same range. It answers hit-by-hit transitions; do not reach for it when
  `measure.mjs` answers the question.
- Sweep on a subset (`--limit 200`) and confirm the winner over the whole collection.
  Do not queue five full-collection arms to answer a yes/no question, and never
  re-measure a baseline that was measured minutes ago.
- **`--limit` is an END INDEX, not a count.**
- Only **1,203 of 5,362** replays carry an attack-instance record to score against, and
  they sit at walk indices **1743-2939 and 5356-5361** (counted off `.cache/replay-index.json`, 31 Oct 2026; this said
  1700-2999, which also holds 103 replays too old for the record, at 1700-1742 and 2940-2999, that neither harness
  scored until `scripts/validate-precision.mjs` took them, 31 Oct 2026, as the fourth range `--from 1700 --limit 3000`).
  A probe run over indices 1-300 scores nothing against the record. *(Since 5 Nov 2026 the older games with a
  regenerated record — 4,154 since 6 Nov 2026, every one but five, 299 of them below walk 300 — are scored with `--records`; a probe reads that record only
  through `graftRecord`, `scripts/lib/regenerated-record.mjs`.)*
  Probes that take `lastHitBy` as the truth instead work on any replays —
  `probe-launch-speed.mjs` does, and many other `probe-*` scripts; check the one you use.
- **What the harness measures.** It blinds the resolver to the record it scores against
  (`SDS_DISABLE_METHODS=instance`, `validate-instance-truth.mjs:67`), so its figures say
  whether the rules stand alone — which is what the 4,159 replays too old to carry a
  record depend on — not what ships on a 3.16+ replay, where the record answers ahead of the
  rules, behind only the glass, a fighter's own move or bomb, a Kong Karry breakout and the raw
  `lastHitBy` (`OUTSTANDING.md` "The path to 100%", (a), its 1 Nov 2026 note).
- **A run from a worktree measures the worktree's code only if its path says so.** A worktree's `.cache` is a
  junction into the main checkout's, so a script run from a working directory under `.cache` that reaches the
  harness or `src/` by a relative path (`../../scripts/measure.mjs`) resolves into the main checkout and runs main's
  code, whatever the worktree holds. Both arms of a comparison then run the same tree and agree by construction: the
  one-offs' captured-cut routing was "re-scored with no answer moving" that way at 1dbb2b3 and measured nothing
  (`OUTSTANDING.md` 7a, "The residue's one-offs read", its strike; found 10 Nov 2026). Run a worktree's harness by
  absolute path from the worktree's own root, and print `git rev-parse --short HEAD` of the tree a run loads, as
  `.cache/debug/table-fix/run-arm.sh` does.
- **Keep each arm's output, because the next run destroys it.** `measure.mjs` writes six
  fixed-name files into the repository root (`instance-errors.json`, the three
  `instance-open*.json`, `instance-flinchless-diag.json`, `instance-unrecorded.json`) and
  has no output-directory option — seven since 7 Nov 2026, `instance-more.json` holding the
  errors, open hits and no-player answers of the kinds `scripts/lib/more-kinds.mjs` scores
  apart (`OUTSTANDING.md` 3, "Every hit scored"). Redirect each arm's summary to `.cache/<arm>.txt` and
  copy its seven files to `.cache/<arm>/` before starting the next. A lost open list meant
  the hits `MOVE_DAMAGE_CEILING`'s 1.01 arm leaves open could not be listed until the
  other arm was re-run.
- **Net per method, not just totals.** `diff-error-lists.mjs` nets the error lists only:
  a right answer that becomes an open one is invisible to it, so compare both arms'
  `instance-open-labelled.json` as well. And read both arms' per-method tables before
  concluding anything. `MOVE_DAMAGE_CEILING` at 1.01 netted twelve right answers lost;
  the tables showed move timing withdrawing 452 answers and other rules answering 445
  again. `node scripts/net-arms.mjs <baseline arm> <arm>` does all of this for two arms
  kept under `.cache`: the ALL rows, every method that moved, and the error and open lists
  hit by hit.
- **Which rule answered a hit** is recorded only when the answer was wrong. To see who
  answers the hits two arms disagree on — the ones a change would cost —
  `node scripts/probe-answering-rule.mjs <arm A> <arm B>` re-runs the resolver on those
  frames, blinded as the harness blinds it, under whatever `SDS_*` switches are set.
- **Every answer, hit by hit.** A change can move many right answers between methods with
  every total and every list staying put — taking the glass's point off a frame's damage
  moved 133 that way (`OUTSTANDING.md` 8h). `SDS_ANSWERS=<dir>` makes both harnesses, and
  `measure.mjs`'s workers, write every answer they give to `<dir>` — the older replays'
  harness its hits off the victim-state gate to the sibling `<dir>-offgate` (since 31 Oct
  2026) — and `node scripts/diff-answers.mjs <dir a> <dir b>` lists every hit whose answer or
  method changed, by transition; run it on the `-offgate` pair as well.
- **Reading the game's records** -- how two hits on one frame show in the freeze, why the launch the replay records is
  not the formula's, and when `lastAttackLanded` moves -- is in `docs/mechanics.md`, its last section. Check a freeze, a
  launch or a landing against it before calling anything impossible.

## The error-list trap

A probe over the known errors finds what a change *repairs* and is structurally blind to
what it *costs*. Every proposal gets netted over the whole collection before it is
believed. This has cost real work three times: the reach cap, the damage ceiling and the
side veto were each correct about Melee and each lost accuracy. The same holds for a
mechanism: a measurement over the error list can show one is real — 1bbd644's 6 against 0
on `sharedVictim` frames — and says nothing about what a rule built on it would net.

The reason, worth keeping in mind for any new rule: a `false` return from a fits-style
predicate is read as "did not hit", so a signal that holds 99.8% of the time is wrong
about one time in 450 — against a chain already at 99.96%.

## Ablation hooks

`SDS_DISABLE_METHODS`, `SDS_EXPERIMENTS`, `SDS_LAUNCH_GUARDS`, `SDS_MOVE_DAMAGE_CEILING`
and friends run a change without making it the default. A proposal becomes the default
only when it measures better. One that does not is **deleted, with its numbers recorded
in a comment where the code would have lived** — that record is why the same idea is not
tried twice.

## Keeping OUTSTANDING.md true

- A wrong claim is marked superseded where it stands — a `> **Superseded.**` note, or a
  strikethrough with the correction beside it — never quietly rewritten. The mistake is
  worth more than the conclusion was.
- A point-in-time figure stays as it was measured, labelled with the commit or date it
  came from. Headline figures must match the last full run's summary in `.cache`.
- When correcting a claim, grep the whole document and the code comments for every place
  it is made. The `atan2` claim was corrected in 2c and survived in 8a; the clamp claim
  was retracted in 8d's body and survived in 8d's own list.
- Never write the working tree's state into it ("the files in the root are this arm's
  until the next run"): it is stale the moment the next command runs.
- Refer to a part of it by name. "Section 4" was being used for item 4 of "The path to
  100%" (the two-attackers analysis), and section 4 is character coverage.

## Before committing

`npm test` (136 tests since 1 Jan 2027: 19 the highlights', `test/highlights.test.mjs`, and 22 the Dolphin clip file's, `test/dolphin-playback.test.mjs`; 95 on 31 Dec 2026: five the frame cache's column copy's, `test/frame-columns.test.mjs`, two the timeline's, `test/timeline.test.mjs`, and three the sets', `test/sets.test.mjs`;
the count's history is in `git log -p CLAUDE.md`) and `node scripts/regression-test.mjs` (514 comparisons against
upstream singles behaviour since 9 Nov 2026, every conversion's and combo's move entry's `moveId` among them; 225
before). Both must pass. A change to the page: `cd web && npm run build && node scripts/check-build.mjs && npm run smoke`.

## Data sources, and their standing

- **The disc** is the user's own dump: `Super Smash Bros. Melee (v1.02).iso`, in
  `%USERPROFILE%\Desktop\super smash bros\`. First-hand and authoritative.
  `scripts/build-framedata-disc.mjs` and `scripts/read-ftcommondata.mjs` read it —
  `node scripts/read-ftcommondata.mjs "<iso>"` prints the `ftCommonData` constants this
  project has read off the disc, with a self-check, in a tenth of a second.
- **The decompilation** (`doldecomp/melee`) reconstructs the *executable* and ships **no
  game data**, so values live on the disc and only the structure is in the decomp. It has
  **no licence** (GitHub reports none). It is read through `gh api` or WebFetch. ~~Its
  source files are never stored — not cloned, not downloaded, not saved into `.cache`~~
  *superseded by the user's standard of 29 Oct 2026, below: a working copy kept a while to
  read from is fine; none of its files, nor long passages of them, goes into the repository.*
  (An earlier session saved nine into `.cache`; they were removed.)
- **Data the project acquires may be used — in the repository, in rules, in data files —
  so long as where it came from is recorded with it.** That is the user's standard, set
  on 29 Sep 2026, and provenance is the part that matters most: a data file says its
  source (disc, decomp commit, wiki revision, measurement), and a figure in a comment or in
  `OUTSTANDING.md` says what it was read off or measured over. The two files extracted
  from the decomp, `src/data/move-ids.json` and `src/data/special-states.json`, record
  the commit they were read at, so they meet it (`OUTSTANDING.md` section 9).
- **Working from a source is not copying it** — the user's standard, restated 29 Oct 2026.
  Data or code from the disc, the decomp, the Slippi wiki, Slippi's recording code or
  anywhere else may be used, and kept a while to work from (in `.cache`, the scratchpad, a
  probe), so long as every source the project draws on is acknowledged as what it was built
  on (`README.md`, "Sources and acknowledgements"; `OUTSTANDING.md` section 9) and none is
  copied outright: what the repository commits is its own code and its own reading of the
  game, with the source cited, never a source's files or long passages of them. A licence
  still decides what may be vendored at all (FightCore's GPL-3.0, below).
  - To read a file, pipe it straight into `grep`, `sed` or `awk`:
    `gh api -H "Accept: application/vnd.github.raw" repos/doldecomp/melee/contents/<path>`.
    To find a function's callers:
    `gh api -X GET search/code -f q='<symbol> repo:doldecomp/melee' --jq '.items[].path'`.
  - Its names are the decompilers' inferences. A field named `unk_*` is one they could
    not identify, and a meaning read off a name is a guess until something checks it.
- **The Slippi wiki** (`project-slippi/slippi-wiki`) specifies the replay format in
  `SPEC.md`: every field a replay carries, with the version that added it. ~~It has **no
  licence**~~ *It is CC0-1.0 since 29 Oct 2026 (its commit 3a85ce8; read 27 Nov 2026)*; read it like the decomp, nothing of it committed, and cite the commit.
  slippi-js does not parse every field it lists — the five state-bit-flag bytes of the
  post-frame, for one — so check the parser (`slpReader.cjs`) before concluding a field is
  unavailable, and the frame cache's `POST_FIELDS` before concluding the code has it
  (`OUTSTANDING.md` 8h).
- **Slippi's recording code** (`project-slippi/slippi-ssbm-asm`) is what writes each field,
  so it says which fighter byte a replay field is — the five flag bytes are `0x2218`,
  `0x221A`, `0x221B`, `0x221C` and `0x221F`, not a run of five (8h's correction). It is
  **GPL-3.0**: read it to check a figure and cite the commit; none of its code is committed.
- **slippi-js**: `src/data/framedata.json` is a byte-for-byte copy of the move data
  bundled in `@slippi/slippi-js`, LGPL-3.0-or-later like this repository; the header of
  `src/framedata.mjs` says why it is vendored.
- **SSBWiki** content is licensed CC BY-SA 4.0 (its footer, read 30 Nov 2026; `README.md`, License, which says
  the six files taken from it are under it and not the LGPL), and every entry taken from it records its
  page and revision.
- **libmelee** is vendored with its LGPL-3.0 status recorded in the data file.
- **FightCore** (`FightCore/frame-data`) is **GPL-3.0** and this repository is public
  (since 3 Dec 2026). Use it in `.cache` to check a figure; vendor nothing; re-derive anything
  worth keeping from the disc.
- `build-framedata-disc.mjs` serialises `framedata-disc.json` **by hand**, not through
  `JSON.stringify`. A new key has to be added in two places or the file silently omits
  it while reporting success — which is why the extractor's `hitGroup` is in none of its
  entries, and why a throw hitbox's slot was not either until it was added in both places.

## Constraints

- **Never push, open an issue or open a PR without being told to.** The repository is
  public since 3 Dec 2026 (`origin`, github.com/costasford/slippi-doubles-stats), and every
  push to `main` redeploys the page on GitHub Pages
  (https://costasford.github.io/slippi-doubles-stats/, `.github/workflows/pages.yml`), so a
  push publishes: commit locally and push only at the owner's word. Push `main` alone.
- Replays carry other players' names and connect codes. Analyse locally, publish nothing.
- **No detached background jobs** (`nohup … &`). Use the Bash tool's `run_in_background`
  so the user can see what is running.
- Never kill a PID without first verifying its command line; prefer stopping the task by
  its harness id.
- Logs and scratch output go to the repository root or `.cache`, which is gitignored.
