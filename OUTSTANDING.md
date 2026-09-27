# Outstanding work

Where this stands, what is left, and what only you can supply. Written at the
end of the session that took broken hits from 20 errors to 2.

## Where it stands

| | broken | labelled | flinchless |
|---|---|---|---|
| games 1700-1999 | **1,628 / 0 — 100.00%** | 42,767 / 19 | 827 / 2, 20 open |
| games 2100-2800 | **3,807 / 2 — 99.95%** | 114,624 / 60 | 2,042 / 1, 39 open |
| replays 1-600 | 2,597, none left open | 92,080 / 36 | — |

Broken hits are the population this tool exists for: damage the replay names
nobody for. Replays 1-600 carry no attack-instance record at all, so there the
rules answer every one on their own evidence.

Labelled hits are a stress test, not output. In production a labelled hit has a
valid `lastHitBy` and the resolver takes it, so the rules are never asked. A
rule that only fires there buys a number nothing reads — measured, and written
up in `scripts/validate-instance-truth.mjs`.

## 1. The two broken hits still wrong

**`Game_20260804T185838` f6193 — the record is wrong, not the rules.**
Jigglypuff forward-throws a Fox, Falco grabs him out of the air on the same
frame. The 5.00 is her throw's release damage exactly; a grab deals nothing.
The game stamps it with Falco's grab instance. Confirmed on video. Not fixable
by definition — documented in `scripts/validate-instance-truth.mjs`.

**`Game_20260730T164312` f581 — the record is right and the rule cannot reach
it.** A Sheik forward-throws a Luigi into a Marth. Her instance takes Marth for
3.00 and then releases Luigi for exactly her 2.00 release damage: one throw,
two players. `resolveViaThrownCollision` wants the flying body to freeze on
contact, and nobody freezes but the Sheik. Two ways in were measured and
neither kept — waiving the victim's freeze has no effect because the flyer's
test fails too, and using the thrower's freeze takes 3,807/2 to 3,806/3 without
even answering this one. Written at the rule.

## 2. Flinchless — four genuinely unexplained in shipped output

39 left open over the 700 games, but **34 of them carry a valid `lastHitBy`**,
so the replay answers those itself. The four that matter:

- a Fox laser from 61 units that despawned before the damage frame
- two probable glass ticks blocked by a bystander sitting just inside the
  22-unit isolation radius (19.7 and 20.3)
- one glass tick blocked by an incidental item 4.3 away while the named
  attacker is 133 away
- **the phantom hit** — `Game_20260713T120109` f2321, a Marth fair on a downed
  Falco for 4.50, exactly half its 9, with the instance ids matching. The fix
  is known: accept phantom damage anywhere in the freeze countdown rather than
  only on its last frame. Measured — it answers this hit on both sets, costs
  three labelled hits, and takes `resolveViaPhantomHit` off 100%. Rejected, and
  written at the condition so nobody retries it blind.

## 3. Structural audit — 17 findings, every one a zero-hit state

`node scripts/audit-framedata.mjs` walks all 26 characters against the traps
the tested ones fell into, whether anybody plays them or not.

- **8 disc windows that cannot be placed** — Pikachu 3, Kirby 2, Bowser 1,
  Ness 1, Yoshi 1. A script opens the hitbox and never closes it, and no
  vendored animation length exists to bound it.
- **6 hitboxes on a bone that travels, with no reach entry** — Young Link's
  tether (2 connects, longest 18.8) and Peach's parasol, whose long readings
  are stray attributions rather than real reach.
- **3 disc damages the lookup does not carry** — Kirby's two copies of Peach's
  neutral special, and Ness's down smash.

None takes a single hit in 1,700 games. Putting numbers on them by analogy —
copying Link's tether onto Young Link, copying an aerial Bomb's window onto the
grounded one — would be invention dressed as data. They stay flagged.

## 4. The real gap: character coverage

The accuracy figures are a statement about ten characters.

| | |
|---|---|
| well tested | Fox, Jigglypuff, Falco, Marth, Sheik, Captain Falcon, Peach, Luigi, Samus, Ganondorf |
| tested | Pikachu, Mario, Dr. Mario |
| thin | Kirby, Bowser, Mr. Game & Watch, Yoshi, Ness, Donkey Kong, Young Link |
| never seen | Mewtwo, Zelda, Roy, Pichu |

Link was in that last row until his tether was set from the wider drive, and
that fix — a hitbox on bone 139 with no reach entry, the same structure that
broke Samus — was **invisible to every accuracy number this project reports**.
Only the structural audit could have found it.

**Ice Climbers are the one to worry about**: 2 games, 80 hits, and one slot
holding two fighters with special-cased handling threaded through the whole
resolver.

**What only you can supply:** replays with Mewtwo, Zelda, Roy, Pichu, Ice
Climbers, and a Link or Young Link landing aerial grapples.

## 5. Standing question

The **electric freeze** work is three commits, verified against the decomp and
7,685 hits, and has produced zero measured accuracy gain — the branch fires
twice in 200 games and decides nothing. It is correct, cheap, and unpaid. Your
call whether it stays.

## 6. The frame cache

`.cache/frames`, gitignored. A build over every doubles replay is running.

At the current format it is about 14.2 MB a game, so all 5,362 doubles replays
come to roughly 76 GB — about 2.4 times the size of the `.slp` files
themselves, because it is `v8.serialize` over plain objects and repeats every
field name on every frame.

**Worth doing before the web tool:** rewriting it as typed arrays with a fixed
field layout would be roughly 4 times smaller and faster to load — the whole
corpus in about 20 GB, less than the replays it caches. The validation already
exists: `--no-cache` makes the harness read through slippi-js exactly as
before, and the two must produce identical error lists.

## 7. Parked: the web tool

Stopped deliberately to finish accuracy first. The data layer already produces
every row in the Slippi stats screens — openings, conversions, kills, damage,
neutral wins, counter hits, beneficial trades, wavedashes, L-cancels, inputs
per minute. Two known gaps:

- the **Kills table** needs kill move, direction and percent; `knockouts`
  currently carries only `{frame, victimIndex, killerIndex, selfDestruct}`
- **L-Cancel** reads `{success: 0, fail: 0}` on the fixture and needs checking

Decided: a **client-side** page. The default export of `@slippi/slippi-js` is
the browser build, so a `.slp` parses entirely in the browser — the replay
never leaves the machine, which matters because these files carry other
players' names and connect codes. Deployable on GitHub Pages.

## How to measure anything

```
node scripts/measure.mjs D:/Slippi/doubles --from 2100 --limit 2800
node scripts/measure.mjs D:/Slippi/doubles --from 1700 --limit 2000
node scripts/validate-precision.mjs D:/Slippi/doubles --from 0 --limit 600
node scripts/audit-framedata.mjs [--all]
```

Every behaviour change is netted from **full runs on both held-out sets**.
Measuring any other way has twice produced a confident and backwards
conclusion — see the comment at `victimInSomebodysHands` in
`src/resolveAttacker.mjs` for the one that cost a good change.
