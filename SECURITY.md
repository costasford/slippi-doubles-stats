# Security

## What the page does with a replay

The web page (https://costasford.github.io/slippi-doubles-stats/) is a static site with no server of its own. A
replay you drop is read and parsed in your browser, in a Web Worker, by this repository's `src/`; nothing is uploaded,
and the page stores nothing (no cookies, no local storage, no history). Its source, `web/src`, makes no network
request of its own: the only requests are the browser loading the page's own files from GitHub Pages. GitHub, which
hosts the page, sees those requests as it sees any visit.

A replay carries every player's display name and connect code. Treat one as personal data of everyone in the game.

## Reporting a problem

**A security problem** -- a replay that makes the page run code, read or send something it should not, or a way the
page could leak what is dropped on it: do not describe it in a public issue. GitHub's private vulnerability reporting
is not turned on for this repository yet (checked 4 Dec 2026); until it is, open an issue that says only that you
have a security report to make, with no details, and the maintainer will arrange a private channel.

**A crash or a replay that cannot be read** is not a security problem: use the "The page or CLI broke" issue form,
and do not attach the replay. The error text and the Slippi version are usually enough.

**A wrong credit** goes in its own issue form. Refer to players by port and character, never by name or tag, and
tick "Hide names and codes" on the page before any screenshot.

## Supported versions

Only the current `main` branch, which is what the page is built from (its footer names the commit).
