# Security

## What the page does with a replay

The web page (https://costasford.github.io/slippi-doubles-stats/) is a static site with no server of its own. A
replay you drop is read and parsed in your browser, in a Web Worker, by this repository's `src/`; nothing is uploaded,
and the page stores only what follows from one thing you choose: a connect code you mark "This is me", kept in this
browser's local storage (key `sds.me`) so that you come first in every game, and removed by "Forget"
(`web/src/lib/me.ts`, since 5 Dec 2026). Since 31 Dec 2026, once a code is marked, each teams game you read with it is
kept as your history across nights, in this browser's IndexedDB (database `sds-history`): the game's summary -- every
player's name, connect code, character and team, the stage, the night, the counts the session adds up, and each KO's
killer, victim and move -- never
the replay itself; "Forget history" removes it (`web/src/lib/history.ts`). Nothing is kept for a visitor who marks
nobody. Since 1 Jan 2027, a visitor who saves a highlight for Slippi's playback Dolphin is asked once for their replay
folder's full path, kept in local storage (key `sds-dolphin`, with the Melee ISO's path if given) so the next save need
not ask, and removed by "Forget this folder" (`web/src/lib/dolphinSetup.ts`); it goes only into the files that visitor
saves, which is why the dialog says such a path often holds the computer's user name. No cookies, and no replay, are kept. Its source, `web/src`, makes no network
request of its own: the only requests are the browser loading the page's own files from GitHub Pages. GitHub, which
hosts the page, sees those requests as it sees any visit.

A replay carries every player's display name and connect code. Treat one as personal data of everyone in the game.

## Reporting a problem

**A security problem** -- a replay that makes the page run code, read or send something it should not, or a way the
page could leak what is dropped on it: do not describe it in a public issue. Report it privately through GitHub's
private vulnerability reporting, on by 5 Dec 2026: the repository's Security tab, "Report a vulnerability"
(https://github.com/costasford/slippi-doubles-stats/security/advisories/new). Only the maintainer sees the report.

**A crash or a replay that cannot be read** is not a security problem: use the "The page or CLI broke" issue form,
and do not attach the replay. The error text and the Slippi version are usually enough.

**A wrong credit** goes in its own issue form. Refer to players by port and character, never by name or tag, and
tick "Hide names and codes" on the page before any screenshot.

## Supported versions

Only the current `main` branch, which is what the page is built from (its footer names the commit).
