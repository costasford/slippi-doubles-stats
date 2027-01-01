# Slippi Doubles Stats — web page

A client-side page for this repository's stats: drop Slippi replays (`.slp`) and
read, for each game, a stats table per player, the kills and the punishes. The
replays are parsed and every stat computed in your browser, in a Web Worker, by
the repository's own `src/` — nothing is uploaded, and no copy of the stats code
lives here.

A drop of more than twelve replays -- a whole Slippi folder, often thousands of games -- is scanned first
(`src/lib/scan.ts`): the first 4 KB of each gives its Game Start (teams, characters, connect codes), and Slippi's file
name its date, so the visitor chooses games by night, by player and by kind (`src/components/FolderPicker.tsx`) before
any is read. The latest night starts chosen, with their own code where "This is me" has one. The chosen replays, or a
small drop's, are read by a pool of up to four workers (`src/lib/queue.ts`, `poolSize`): a file's bytes are read only
when a worker takes it, so a folder of hundreds holds a few in memory. Stop drops the replays not yet started; Clear
drops everything. A replay that cannot be read is listed with the reason, and if a worker dies on one (out of memory on
a very long game), a fresh worker takes its place.

Once a visitor marks a code "This is me", every teams game they read is kept in this browser's IndexedDB as its session
summary, with its night, stage, names and characters, never the replay (`src/lib/history.ts`), and the page shows their
history across nights (`src/components/HistoryView.tsx`): totals, a trend of one measure, a row a night and their
partners, and their record by stage, character, opposing character and opposing team, each figure pooled by
`src/session.mjs`. "Forget history" clears it; nothing is sent anywhere. "Copy as text" copies the totals, the latest
ten nights and the five partners played with most as a fixed-width table (`historyText`, `src/lib/shareText.ts`).
A line under the totals names the best partner and stage and the toughest opposing team and character, among those with
five games or more (`standout` in `HistoryView.tsx`). A results row opens the visitor's figures over just its games,
each beside the same over every game (`RecordRows` and `Drill` in `HistoryView.tsx`). Each night's "Image" button
draws its record and figures as a PNG card in the page's colours and downloads it (`src/lib/nightImage.ts`); partners
are named as the page names them, so "Hide names and codes" hides them on the card too. Nothing is sent anywhere. "How you kill and die" counts the moves the visitor took stocks
with and what took theirs, by the killer's character and move, from each kept game's KOs as its report credits them
(`finishesOf` in `history.ts`); a game kept before 31 Dec 2026 has no KOs kept, and the section says how many it counts.

"Copy as text" puts a game on the clipboard as a fixed-width table (`src/lib/shareText.ts`), and "Hide
names and codes" shows every player by port and every game by number (`src/lib/privacy.ts`), for a
screenshot or a paste. Neither stores or sends anything.

"This is me", under a player's connect code in the stats table, marks them as you: you come first, with your team,
and are tagged "You" in every game and in the session view (`src/lib/me.ts`). It is the one thing the page stores,
the codes you mark, in this browser's local storage, until "Forget". A player with no code cannot be marked: a
session matches players by code alone.

"Try three sample games", shown until a replay is read, fetches three teams games served beside the page
(`public/samples/`, about 25 MB) and reads them as dropped files: one evening of the owner's, Slippi 3.19.1, every
player's name and code replaced with a made-up one ("Demo 1" to "Demo 4", DEMO#1 to DEMO#4) and their Slippi IDs
cleared by `../scripts/anonymise-replay.mjs`, every stat the same as the original's. `npm run check` reads them as
fixtures too.

"Watch a folder" (`src/components/WatchBar.tsx`, `src/lib/live.ts`), in Chrome and Edge, reads tonight's games in the
Slippi folder picked, then each new one as soon as Slippi finishes writing it -- a replay in progress has its raw
length at 0 -- checking every 4 seconds (less often in a hidden tab, as the browser slows its timers). The folder is
remembered for "Watch “<folder>” again"; it is only read.

Every game read is on the one page, the session first, under a tab bar pinned at the top: a tab scrolls to its
game and the tab of the game in view is lit; a game is drawn only as you scroll near it (`src/components/LazySection.tsx`).

Each game's timeline (`src/components/TimelineChart.tsx`, from `../src/timeline.mjs`) draws every player's percent
through the game, stock by stock, in layers by who dealt it -- each opponent in their own colour, a teammate's hits and
damage nobody dealt in greys -- with each KO marked. Hover or the arrow keys read a moment; a click or Enter opens the
punish covering it; "Show as a table" lists every stock and who dealt its damage.

The session view's "Sets" (`src/components/SetsPanel.tsx`, from `../src/sets.mjs`) groups the games into runs with the
same four players, by connect code -- a different four, or more than 20 minutes from one game's start to the next,
starts another -- with one score where the teams stayed the same and each pairing's where partners rotated, and each
set's games as buttons to them. The history counts the visitor's sets won and lost, night by night and overall.

The history's Partners table opens each partner's duo card (`src/lib/duoCard.ts`, from `src/lib/history.ts`'s
`duosOf`): the record and kills together, how often each joined the other's openings and the damage they added there,
the kills each finished on a stock the other had done more of the damage to, and each one's 2v1s -- with the card to save
as a PNG, names hidden when the page hides them.

In a teams game of two teams of two, the stats table's "2v1" rows give each player's stretches fighting both
opponents alone while their partner was out -- from the partner's stock loss until they can act again on the
respawn platform -- with the damage dealt and taken in them and how each ended (`../src/outnumbered.mjs`).

Under 640 px wide the tables hold their first column while they scroll, the punishes become cards and
the game tabs one scrolling row; on a touch screen the picker takes any file and the .slp ones are kept
(`src/styles.css`, its last `@media` rule; checked in a browser's phone emulation, not on a real phone).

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
npm run check          # the built worker against src/, on every fixture in ../slp and the samples
npm run preview        # serve web/dist locally
npm run smoke          # the built page in Chromium: a fixture, then the samples, read and shown (e2e/smoke.spec.ts;
                       # once, npx playwright install chromium; SMOKE_BROWSER=firefox or webkit for another
                       # engine, after installing it; CI runs firefox apart, .github/workflows/firefox.yml)
```

`web/dist` is a static site with relative URLs, so it can be served from any
folder or host path. The worker bundle is about 4.3 MB (about 360 kB by
`gzip -9`; measured 30 Nov 2026), most of it the frame data `src/` reads; serve
it with compression. Beside the page the build writes `third-party-licenses.txt`,
the licences of every package bundled into the page and the worker, which the
footer links (`vite.config.ts`, `thirdPartyLicences`).

## Deploy it

`.github/workflows/pages.yml` builds the page on every push to `main`, runs
`npm run check`, and publishes `web/dist` with GitHub Pages. In the repository's
Settings, under Pages, set the source to **GitHub Actions**: "Deploy from a
branch" can serve only the repository root or `docs/`, and neither is the page.
The footer's source link (`src/App.tsx`, `SOURCE_URL`) and the path below assume
the repository is published as `costasford/slippi-doubles-stats`, where it
lives since 3 Dec 2026, the page at https://costasford.github.io/slippi-doubles-stats/;
a fork by another name changes both.
To see the page as Pages will serve it, under the repository's name,
`npm run preview -- --base /slippi-doubles-stats/` and open
`http://localhost:4173/slippi-doubles-stats/`.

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
