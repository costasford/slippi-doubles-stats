# Outstanding work

Where this stands, what is left, and what only you can supply. Written at the
end of the session that took broken hits from 20 errors to 2.

## Where it stands

| | broken | labelled | flinchless |
|---|---|---|---|
| games 1700-1999 | **1,628 / 0 — 100.00%** | 42,767 / 19 | 827 / 2, 20 open |
| games 2100-2800 | **3,807 / 2 — 99.95%** | 114,624 / 60 | 2,042 / 1, 39 open |
| replays 1-600 | 2,597, none left open | 92,080 / 36 | — |
| **every scoreable replay** | **7,168 / 3 — 99.96%**, none open | 197,047 / 96 | 3,455 / 5, 70 open |

The last row is the whole drive: 1,203 of the 5,362 doubles replays, which is
every one Slippi 3.16.0 or later recorded and so every one that carries an
attack-instance record to be scored against. It took 690 seconds, which is what
the frame cache bought. The two held-out sets are inside it, so it is not an
independent test of the rules -- it is the widest statement of where they stand,
and it is where a rule that fires twice per 200 games can finally be seen.

Only **3 broken hits are wrong in the entire collection**, and all three are
section 1 — the third turned out to be a second instance of the same Sheik
forward-throw pattern, not a new one. Two of the three are the same bug.

Broken hits are the population this tool exists for: damage the replay names
nobody for. Replays 1-600 carry no attack-instance record at all, so there the
rules answer every one on their own evidence.

Labelled hits are a stress test, not output. In production a labelled hit has a
valid `lastHitBy` and the resolver takes it, so the rules are never asked. A
rule that only fires there buys a number nothing reads — measured, and written
up in `scripts/validate-instance-truth.mjs`.

## 1. The three broken hits still wrong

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

**`Game_20250428T191905` f248 — the same bug again, and a much better test case
for it.** Found by the full-corpus run; it is the second instance of the entry
above, so the pattern is now two hits rather than one, and this one has clean
arithmetic. A Sheik forward-throws a Marth rightward. On her release frame the
Marth takes **6.00**, which is her forward throw's release damage exactly, and a
Ganondorf standing off to the right takes **3.00** — precisely half of it,
because he is himself mid-flight in a Jigglypuff back-throw and a hit on a
player in somebody else's hands is halved. Both are stamped with the Sheik's
instance, 137. One throw, two players, and the halving proves which throw.

It fails for the reason the other one fails: `resolveViaThrownCollision` wants
the flying body to freeze on contact and nothing freezes but the Sheik — throw
damage does not give its victim hitlag, so neither the Marth at 6.00 nor the
Ganondorf at 3.00 ever does. The grab pairing then answers, and hands the hit
to the Jigglypuff at 14.7 — who is not just the wrong player but the
Ganondorf's own thrower.

**The live lead:** the damage is an exact halved match to a move the Sheik is on
the hit frame of, which is what `resolveViaExactDamage` exists to catch, and it
is never asked — the pairing answers the thrown branch first. Worth measuring
whether the thrown branch should ask it before pairing, the same way that branch
was already made to ask the item rules, `fox-special`, thrown-collision and move
timing first. Two hits to aim at now, and a full-corpus A/B to net it against.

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

## 5. Settled: the electric freeze stays

Measured the way you asked — both arms over every replay, not over the held-out
sets that were too small to see it.

| | broken | labelled | flinchless |
|---|---|---|---|
| electric on | **7,168 / 3** | 197,047 / 96 | 3,455 / 5 |
| `SDS_NO_ELECTRIC=1` | 7,167 / 4 | 197,047 / 96 | 3,455 / 5 |

Netted hit by hit rather than from the totals: **one error exists only with the
branch off, and none exists only with it on.** It costs nothing and earns one
hit, so it is kept.

The hit is `Game_20260629T194055` f821. A Ganondorf is being pummelled by a
Pikachu 6.9 away when that Pikachu's partner Fox shines him from 13.4 — state
360, five damage and an electric hitbox on the disc, halved on the way in
because Fox is not the one holding him. Pikachu and Fox are both frozen 3; the
Ganondorf is frozen **4**, which is `floor(3 × 1.5)` and cannot have come from
the pummel. `resolveViaFoxSpecialHitbox` is the rule that gains it — its count
is the one that moves, 31 against 30 — and with the branch off the grab pairing
takes the nearer player and hands the hit to the Pikachu.

Written at the branch in `src/resolveAttacker.mjs` so the next person does not
have to re-run 23 minutes of measurement to find out why it is there.

## 6. The frame cache

`.cache/frames`, gitignored. **Complete**: all 5,362 replays, 74.7 GB, built in
89 minutes, none that would not parse. Both harnesses read it, each with a
`--no-cache` switch, and on replays 0-150 the two paths were checked to produce
identical error lists rather than merely matching totals.

It came to 74.7 GB — about 2.4 times the size of the `.slp` files themselves,
because it is `v8.serialize` over plain objects and repeats every field name on
every frame.

**Asked and answered: it stays as `v8.serialize`.** Rewriting it as typed arrays
with a fixed field layout would be about 4 times smaller, which was the reason
to want it, but size is not what a run pays for. Profiled on a 197 MB load:
reading it off the disk is **84 ms** of a **3,054 ms** load and deserialising is
the other 97%. A 4× smaller file saves 63 ms a load and costs a rewrite of every
consumer in `src/`, because they all read plain objects with named fields. The
disk is not the bottleneck and the 74.7 GB is not worth the churn.

## 7. Parked: the web tool

Stopped deliberately to finish accuracy first. The data layer already produces
every row in the Slippi stats screens — openings, conversions, kills, damage,
neutral wins, counter hits, beneficial trades, wavedashes, L-cancels, inputs
per minute. **Both of the gaps that were open here are now closed**, so nothing
is known to be missing from the data layer:

- the **Kills table** has its move, direction and percent. `knockouts` now
  carries `deathAnimation`, `direction`, `percent`, `moveId` and
  `killMoveFrame` as well. Over 80 games and 984 KOs: 947 credited, 896 with a
  named move, every direction defined, no unknown move ids, and the only KOs at
  0% are self-destructs. A move is named only when the resolver agrees the
  credited killer landed the last hit — 24 times in 80 games it does not, and
  those get a null move with the frame still reported, rather than the name of
  a move thrown at some other moment.
- **L-Cancel** was never broken. The fixture is eight seconds of one exchange
  with no L-cancellable landing in it, so its zero says nothing. Over the same
  80 games: 6,702 success / 1,713 fail, nonzero for 311 of 320 player-slots,
  and all 9 zeroes threw no aerials at all.

Both measured by `node scripts/probe-kill-details.mjs D:/Slippi/doubles --from
1700 --limit 1780`, which parses rather than reading the frame cache on
purpose: the cache keeps the post-frame subset the resolver reads, and
`computeDoublesStats` also needs pre-frames and `post.lCancelStatus`. A cached
run would report zero L-cancels for the same reason the fixture does, which is
the thing under test.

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
