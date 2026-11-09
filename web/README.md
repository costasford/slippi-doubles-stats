# Slippi Doubles Stats — web page

A client-side page for this repository's stats: drop Slippi replays (`.slp`) and
read, for each game, a stats table per player, the kills and the punishes. The
replays are parsed and every stat computed in your browser, in a Web Worker, by
the repository's own `src/` — nothing is uploaded, and no copy of the stats code
lives here.

## Run it

The page imports `@slippi/slippi-js` from the repository root, so install there
first, then here:

```
npm install            # in the repository root
cd web
npm install
npm run dev            # http://localhost:5173
```

## Build it

```
npm run build          # typecheck, then a static site in web/dist
npm run check          # the built worker against src/, on every fixture in ../slp
npm run preview        # serve web/dist locally
```

`web/dist` is a static site with relative URLs, so it can be served from any
folder or host path. The worker bundle is about 4.1 MB (about 320 kB
compressed), most of it the frame data `src/` reads; serve it with compression.

`npm run check` runs the built worker in Node on each fixture and compares its
report with `computeDoublesStats` run directly on the same file, as the CLI
runs it: every per-player figure, every kill and every punish must agree.

## How it is put together

- `src/worker.ts` parses a replay from its bytes with slippi-js's browser
  build, reads the post-frame flags and rollback item copies with
  `src/replayFlags.mjs` (which takes bytes), and runs `computeDoublesStats`.
- `src/buildReport.ts` turns that output into the small, display-ready
  `GameReport` (`src/report.ts`) the page renders: names, clock times and
  joins only — every number is `src/`'s.
- `vite.config.ts` points `@sds` at the repository's `src/`, defines
  `process.env` as empty (the page always runs the shipped defaults), and stubs
  `node:fs`, which `src/` calls only for a file path. It also points slippi-js's
  `semver` at `src/shims/semver-memo.js`, which keeps each version comparison's
  answer: slippi-js compares the replay's version on every frame update, which
  took 9-14% of the time.

Times are the in-game clock, as the game's timer showed it.
