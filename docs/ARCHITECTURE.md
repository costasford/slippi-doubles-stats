# How a replay becomes stats

A one-page map for a newcomer. The detail lives elsewhere: `docs/mechanics.md` (until 31 Dec 2026 `CLAUDE.md`'s table "Which file
owns which mechanic") says where every reading of the game is, and `OUTSTANDING.md` says what each was measured on. Line counts are as of
4 Dec 2026.

```
.slp file (a path, or bytes in the browser)
  │
  ├─ slippi-js SlippiGame ......... settings, frames, metadata (Node build: a path; browser build: bytes)
  ├─ src/replayFlags.mjs .......... the bytes slippi-js skips: post-frame flag bytes, a rollback's final item copies,
  │                                 the character byte, item misc bytes, pre-frame state (bytesOf takes either input)
  ▼
src/statsFromReplay.mjs ........... the one entry point: parse, read the extra bytes, compute
  ▼
src/computeDoublesStats.mjs ....... the orchestration
  ├─ src/frameReads.mjs ........... attachFrameReads: puts the extra readings on the frames, plus the glass's charges,
  │                                 a fighter's own damage, a Kong Karry breakout's mark and the script clock
  ├─ keeps the frames a doubles game needs (a dead player waiting to respawn does not drop the frame)
  ├─ runs the computers frame by frame:
  │    src/doublesConversionComputer.mjs  punishes ─┐
  │    src/doublesComboComputer.mjs       combos   ─┼─ each hit's attacker from src/resolveAttacker.mjs
  │    src/doublesSimpleComputers.mjs     stocks, inputs, action counts (slippi-js's, walked per player)
  ├─ src/doublesKnockouts.mjs ..... KOs: who gets the credit, the killing move, what hit where the game names none
  ├─ src/doublesFlinchless.mjs .... hits that put nobody in hitstun, outside every punish
  ├─ src/magnifyingGlass.mjs ...... damage nobody dealt: the off-camera glass, a breakout's 10
  ├─ src/doublesOverall.mjs ....... per-player totals and ratios
  └─ src/gameResult.mjs, hitMatrix.mjs, teamwork.mjs, provenance.mjs   result, who hit whom, teamwork, where answers came from
  ▼
stats object (README.md, "CLI", lists its fields)
  ├─ cli.mjs ...................... a summary, or the JSON
  ├─ index.mjs .................... the library: statsFromReplay, computeDoublesStats, resolveAttacker, the byte readers
  └─ web/src/worker.ts ............ the page's Web Worker; web/src/buildReport.ts selects, joins and labels only
                                    (every figure the page shows is src/'s); the React components in web/src/components
                                    render it; src/session.mjs pools games on the page's thread
```

## Who hit whom: `src/resolveAttacker.mjs`

The heart of the project (about 17,000 lines). `resolveAttacker(frame, victimIndex, ...)` returns
`{ index, method }`: the attacker's player index, or null, and the name of what decided it. The replay's own
`lastHitBy` is Melee's KO credit, not a record of hits (the README's opening says why), so the resolver answers in
this order:

1. Damage nobody dealt: the magnifying glass, a fighter's own move or bomb, a breakout's 10.
2. The game's `lastHitBy`, where it names someone.
3. The attack-instance record Slippi 3.16 and later write (`attackerByInstance`).
4. The rules, for everything else: each one a reading of how Melee resolves a hit, tested against the frame --
   which hitboxes were out (`src/framedata.mjs`, the game's own tables read off the disc), whether the damage, the
   victim's freeze and the launch fit the candidate's hit (`src/knockback.mjs`), how staled the move was
   (`src/staleMoves.mjs`, which simulates each player's stale-move queue as the game keeps it), and many narrower
   cases, each with its reasoning in a comment where it lives.

The supporting files: `src/staleMoves.mjs` (about 6,000 lines), `src/framedata.mjs`, `src/knockback.mjs`,
`src/lingeringHitbox.mjs`, `src/scriptClock.mjs`, `src/laserBeam.mjs`, `src/segmentDistance.mjs`, and the tables in
`src/data/`, each of which records where it was read from (the disc, the decompilation at a commit, a wiki revision,
or a measurement).

## Conventions

- **`SDS_*` switches.** Most readings can be turned off by an environment variable, nearly always
  `SDS_NO_<NAME>=1` (the comment where the reading lives names it), so its effect can be measured by running the harness with and without it. A
  proposal that has not yet measured better runs under `SDS_EXPERIMENTS=<name>`; `SDS_DISABLE_METHODS=<method>`
  turns off one rule by its method name. A proposal that measured worse is deleted, with its numbers left in a
  comment where the code would have been. Unset, none of them changes anything.
- **Provenance in comments.** A figure in the code says what it was read off or measured over. Treat one that does
  not as a guess.
- **Singles stay slippi-js's.** A two-player game is computed as upstream computes it;
  `scripts/regression-test.mjs` holds that, comparison by comparison.

## Where to start reading

- To change what the page shows: `web/src/buildReport.ts` and `web/src/components/`, and for a new figure, a file in
  `src/` that computes it (the page computes none of its own).
- To understand one hit: `src/resolveAttacker.mjs`'s `resolveAttacker`, then the rule its `method` names.
- To check a change: `npm test`, `npm run regression-test`, and for the page `npm --prefix web run build` and
  `node web/scripts/check-build.mjs`. Changes to crediting are measured over replay collections with
  `scripts/measure.mjs` and its relatives (`scripts/README.md`), which need replays of one's own.
