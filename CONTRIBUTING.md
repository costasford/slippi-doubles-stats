# Contributing

Thank you for looking. Reports are the most useful thing right now: a hit credited to the wrong player, a KO or
punish naming the wrong move, a replay the page cannot read. Use the issue forms; each says what it needs.

## Privacy first

A Slippi replay carries every player's display name and connect code, and the people in your games did not agree to
be in a public issue. So:

- Do not attach replays to issues or pull requests.
- Refer to players by port (P1-P4) and character, never by name or tag.
- Before a screenshot, tick "Hide names and codes" on the page.
- The harness output files (`instance-*.json`, `precision-*.json`) name each replay by its file name, which can hold
  a player's name: take that field out before pasting a line.

## Code

Issues and reports are welcome now. Code pull requests are taken by arrangement: open an issue first and say what
you would change. A change to how a hit is credited is checked against every replay set the author keeps (about an
hour and a half of runs, on replays that cannot be shared), so it cannot be reviewed from the diff alone.

Before proposing a change, run `npm test` and `npm run regression-test` (both read only the fixtures in `slp/`); for
the page, `npm --prefix web run build` and `node web/scripts/check-build.mjs`. `README.md`, "Setup", says what else
the scripts in `scripts/` need.

## Sources

The project reads the game's own data off a Melee disc and its code through the decompilation
(github.com/doldecomp/melee); the decompilation is read and cited, not copied. Nothing is taken from FightCore
(GPL-3.0). Data from SmashWiki is under CC BY-SA 4.0 and says so where it is used. Every figure says what it was read
off or measured over. `README.md`, "Sources and acknowledgements", lists what the work stands on.

## How the work is done

`docs/ARCHITECTURE.md` maps how a replay becomes stats, file by file; `scripts/README.md` groups the scripts.

`CLAUDE.md` is the working method this project has been built with -- an AI-assisted one, written for the assistant
-- and `OUTSTANDING.md` is the state of the work, with every measurement and every idea tried and rejected. Read
"Where it stands" in `OUTSTANDING.md` before proposing a rule; the same idea may already have been measured.
