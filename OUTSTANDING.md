# Outstanding work

Where this stands, what is left, and what only you can supply. **Broken hits are
at 100.00% over every scoreable replay** — 7,171 right, none wrong, none left
open. The last error was the replay's own record naming the wrong player, which is
now corrected through `scripts/known-bad-truth.json` on evidence the replay itself
supplies.

## Where it stands

| | broken | labelled | flinchless |
|---|---|---|---|
| **every scoreable replay** | **7,171 / 0 — 100.00%**, none open | 197,081 / 92 | 3,468 / 1, 42 open (9 genuinely) |
| replays 1-600 (pre-3.16) | 2,597, none left open | 92,091 / 34 | — |
| ~~games 1700-1999~~ *historical* | 1,628 / 0 | 42,767 / 19 | 827 / 2, 20 open |
| ~~games 2100-2800~~ *historical* | 3,807 / 2 | 114,624 / 60 | 2,042 / 1, 39 open |

The bottom two rows are kept for the record and **should not be re-run as
though they still mean what they meant**. They are index ranges into the walk
order, the collection has grown since they were chosen, and the attack-instance
record now turns out to sit only in replays 1700-2999 — replays 1701-1740 carry
none at all. Their figures also predate the last three fixes. Net every change
over the whole collection instead; see the note at the end of section 3.

The last row is the whole drive: 1,203 of the 5,362 doubles replays, which is
every one Slippi 3.16.0 or later recorded and so every one that carries an
attack-instance record to be scored against. It took 690 seconds, which is what
the frame cache bought. The two held-out sets are inside it, so it is not an
independent test of the rules -- it is the widest statement of where they stand,
and it is where a rule that fires twice per 200 games can finally be seen.

**One broken hit is wrong in the entire collection**, and it is the one where the
attack-instance record itself names the wrong player — so no rule can agree with
it and be right. The other two were found to be the same bug as each other and
are fixed; see section 1.

Two things to keep straight about that 1, because it is easy to read as worse
than it is and also easy to read as better.

The harness deliberately **blinds the resolver to the record it scores against**
(`SDS_DISABLE_METHODS=instance`, set at `scripts/validate-instance-truth.mjs:67`).
Without that it would be marking its own homework. So these figures are not
shipped output on a 3.16+ replay — there the instance rule answers first and
every one of these hits is attributed to whoever the record names. What the
figures measure is whether the rules can stand alone, which is the only thing
that matters for the 4,159 replays too old to carry a record at all.

The flip side: for that one remaining hit, agreeing with the record is agreeing
with something video shows is wrong. Shipped output on that replay is wrong, and
it is wrong in a way no amount of rule work can reach.

Broken hits are the population this tool exists for: damage the replay names
nobody for. Replays 1-600 carry no attack-instance record at all, so there the
rules answer every one on their own evidence.

Labelled hits are never asked in production: a labelled hit has a valid
`lastHitBy` and the resolver takes it. But they are not therefore a number
nothing reads. They are **the only available proxy for how the rules do on the
4,159 replays too old to carry an attack-instance record** — 78% of the
collection, where the broken hits are answered by the rules and nothing can check
the answer. That is the honest reason the 96 matter, and it is a stronger reason
than the one written here before.

## The path to 100%

"100%" means three different things in this project, and only one of them is
reachable by writing code. Worth separating before listing the work, because two
of the three are already done and the third has a hard ceiling.

**(a) Shipped output on a 3.16+ replay — already as accurate as the game itself.**
Nothing is disabled in production, so the instance rule answers first and every
attribution is whatever the game's own record says. Of 209,363 hits over the
1,203 scoreable games the record covers all but 65. So output here is not limited
by the rules at all; it is limited by the record, which is wrong at least once
(section 1). The rules' own contribution to output on these replays is the
magnifying-glass classification, and that is where the last change went.

**(b) The rules standing alone — the real target.** This is what the blinded
harness measures and what the other 78% of the drive depends on. Everything in
the list below is this.

**(c) 100% on characters nobody has played — not reachable by code at all.**
Mewtwo, Zelda, Roy and Pichu have never appeared in a single frame.

### Everything that stands between here and (b)

Ordered by what it would take, not by size.

**1. One broken hit, and the rules are already right about it.** `Game_20260804T185838`
f6193: the harness's truth is the Falco whose grab instance the game stamped, the
rules say the Jigglypuff whose forward-throw release damage the 5.00 exactly is,
and **the video says the Jigglypuff**. Against reality the broken population is
7,171 / 7,171. Making the harness report that needs a **ground-truth exception
list** — one entry, the file, frame and victim, with the video confirmation
recorded beside it — not a rule change. That is the only honest way to close it,
and it must stay one narrow list that nothing else is allowed to grow into.

**2. Three flinchless errors. One of the four is fixed, and the fix was not what
this list first said it was.**

`Game_20260805T214917` f11031 was written down here as "a damage check on
`fox-special`, the clearest fix on this list". Wrong on both counts: the rule
already has a damage check, and the hit passed it — a Falco's Shine deals 8, the
ceiling is `MOVE_DAMAGE_CEILING` 1.15, and 8 × 1.15 = 9.20 admits the 9.00. The
real evidence was one field away. At that frame the Falco sits in Shine 17.3 units
off with **hitlag 0**, while the Fox 12.8 away is frozen 5 frames, exactly as the
victim is, having just landed a 9% smash. `ftCommon_CalcHitlag` freezes both sides
of a hit, so a Fox held in Shine who is not frozen has hit nothing. The rule
checked state, distance, hit frame and damage and never asked. Fixed, netted over
the corpus at **1 fixed, 0 broken** — and note what that trades: a wrong
attribution becomes an unanswered hit, which is the right direction by the rule's
own standard but moves the genuinely-unanswered flinchless count from 12 to 13.

The three that remain:

| | what happens | lead |
|---|---|---|
| `Game_20260714T204059` f5168 | the truth is 118.5 units away — a projectile — and `projectile` gave it to a player 6.8 away who is himself in a damage state | a candidate in a damage state has not just landed a projectile |
| `Game_20260809T190934` f4209 | the truth is 129.4 away in a character-specific state, `move-timing` took someone 20.5 away | same shape: a far projectile losing to a near body |
| `Game_20250420T133604` f8297 | `signature-contested` chose a player **102.3** units away over the truth at 13.6 | a distance cap would catch this one — and see item 4, where it is shown to reach nothing else |

**3. Twelve flinchless hits nobody is credited for.** By the distance from the
victim to whoever the record names:

- **five are far projectiles** (61.1, 73.1, 118, 129.4, 133.2 units) — including
  the Fox laser that despawned before its own damage frame. These need a rule that
  can credit a projectile whose item is already gone, which nothing here does.
- **six are close-range** (3.0 to 21.4 units), no single shape between them.
- **one is the phantom hit** — `Game_20260713T120109` f2321. The fix is known and
  was measured: it answers this hit and costs three labelled hits. Rejected.

**4. Ninety-two labelled errors — a large share are two players hitting the victim
on the same frame, which the data model cannot represent.**

This item has had two passes. The first concluded "no signal discriminates" and
called it a floor. That was right about the outcome and wrong about the reason, and
the second pass found the reason.

`scripts/probe-labelled-errors.mjs` dumps, for the true attacker and the guessed one
side by side on every error frame, each signal the resolver has:

```
signal            truth only   guess only   both   neither
frozeFresh                 8           11     63        10
freezeMatch               10           18     17        47
attackFlip                24           23     18        27
onHitFrame                22           27     11        32
damageFits                12           30      2        48
combo > 0                  0            1     91         0
```

**`frozeFresh` both = 63 of 92 is the finding, and the first pass misread it as
noise.** A hitbox that connects freezes its owner (`ftCommon_CalcHitlag`), so on 63
of these 92 frames **both candidates own hitboxes connected**. Both players really
did land a hit. 52 of the 63 have the victim frozen as well.

The damage confirms it. Where the recorded percent jump is far more than the named
attacker move can deal — 25 of the 37 cases the hitstun projection covers — the
jump is not one hit:

```
neither candidate move alone can deal the damage      19
   the sum of the two does fit                        14   (13 of those 14 have both froze fresh)

dmg 15.47 = truth 12-12 + guess 3-7        dmg 34   = truth 28-28 + guess 4-4
dmg 19.92 = truth 9-12  + guess 9-12       dmg 24   = truth 9-15  + guess 9-14
```

So the victim percent moves **once, by the sum of two simultaneous hits**. The
game record names one contributor; the resolver names the other. **Neither is
wrong about anything physical.** The signals do not discriminate because there is
nothing to discriminate: one damage event, two attackers, and a model that allows
exactly one.

That is not a rule to write. It is a change to what a hit is — a damage event would
have to carry contributors rather than an attacker — and it belongs with the web
tool data model rather than with the resolver. Until then these are the shape of
the remaining labelled error, and they are correctly counted as errors against a
record that has the same limitation.

### Third pass: all 92 now have a mechanism

The first pass said no signal discriminates. The second found two attackers on one
damage event. The third asks the question that "both froze" could not answer --
**a freeze proves a hitbox of mine landed, it does not say on whom** -- by counting
how many victims were hurt on the frame against how many attackers connected. That
splits the 92 into four different failures, and every one of them is accounted for:

| | n | what it is |
|---|---|---|
| `guessBusy` | **32** | the guess's hitbox connected, and as many victims were hurt as attackers connected — so the guess very likely hit *somebody else* |
| `nobodyConnected` | **26** | no fresh freeze on anybody, yet 1 to 4 victims took damage — projectiles and throw releases freeze nobody on the attacking side, and a multi-hit move's later hits land while its owner is already frozen |
| `guessIdle` | **22** | the guess's hitbox never connected at all, and the truth's did |
| `sharedVictim` | **12** | two connected, one hurt: the genuine two-on-one of the second pass |

Cross-tabs, with a freeze test as broad as `ownHitlag`'s (frozen by a hit of your
own, fresh or still counting down):

```
victim froze on the frame   75 of 92
guess frozen by own hit     58
truth frozen by own hit     43
neither                     20   <- projectiles and throw releases
```

**`guessIdle` is the one with a lever.** On 14 of those 22 the victim froze and the
guess is *not* frozen by any hit of their own, so a "your hitbox did not land" veto
should rule them out — and `resolveViaMoveHitFrame` already has exactly that veto.
It does not fire because it is **local to move timing**: the 14 come in through
`trade`, `exact-damage`, `item`, `item-signature`, `needle`, `thrown` and only three
through `move-timing` itself. Making it a global preference — when the victim froze
and at least one candidate is frozen by a hit of their own, prefer those — has a
measured target of up to 14 hits and does not fire on projectile hits, where no
candidate is frozen.

It is also exactly the shape of change this file has recorded failing twice: a
freeze-based rule in the grab branch went 3,798/11 to 3,796/13, and the veto
episode cost a good change. So it wants a full-corpus net and nothing less.

`guessBusy` (32) looks equally tempting and is not. "They hit somebody else" does
not rule out "and this victim too", because one hitbox catching two players is
precisely what `sharedVictim` is. Separating the two needs the damage arithmetic —
if the other victim lost the same amount, one hitbox hit both — and that is the
multi-contributor model rather than a veto.

### What else the second pass settled, so none of it is retried blind

- **Not reciprocal trades.** `resolveViaReciprocalTrade` needs the candidate own
  `lastHitBy` to name our victim. **Zero of the 92 pass its conditions**, and of the
  37 true attackers who took damage on the damage frame, **not one** has `lastHitBy`
  naming our victim — 36 name a *third* player. These are three-way pile-ups, not
  two-way exchanges, and the rule is right to decline every one.
- **The hitstun projection already exists and is not the gap.**
  `resolveViaMoveHitFrame` takes a candidate knocked into hitstun on this frame,
  advances their pre-hit state one frame and re-tests it — its own comment records
  the same population this pass found. It applies to 37 of 92 and 2 pass: 14 fail
  `isOnHitFrame`, **0 fail reach**, 26 fail the damage range, and the damage range is
  failing because the damage is two hits.
- **The 14 `isOnHitFrame` failures are not a data gap.** 7 are states with no hit
  windows and correctly so — Falco 345 is his aerial Blaster, where the laser deals
  the damage and the state has no hitbox at all. Those belong to the item rule.
- **Distance is not the lever**, measured: the guess is nearer on 57 of 92, and 21 of
  `signature-contested` 22 errors put it 3.4 to 19.8 units from the victim.
- **The combo-victim blind spot cannot be read from replays.** `currentComboCount` is
  the count of hits a player has *taken*; the attacker combo-victim pointer that
  `ftColl_800763C0` keys on is not recorded at all.
- **One correction to the first pass.** It reported `damageFits` as the strongest
  evidence that the data favours the wrong player, 30 against 12. Most of that gap
  was the probe own fault: 22 of the 30 have the truth in a hitstun state, so it
  was asking whether hitstun hitbox damage fits. Restricted to frames where
  neither candidate is in hitstun: truth 5, guess 8, both 2, neither 18.

**92 of 197,173 labelled hits, 0.047%.** Never asked in production, where a labelled
hit has a valid `lastHitBy`; their value is as the proxy for the pre-3.16 broken hits
nothing can check.

**5. Character coverage — the ceiling on any claim, and only you can raise it.**
See section 4. Young Link's aerial grapple is also the one open structural audit
finding (section 3).

**6. What cannot be verified at all.** There is no ground truth on the 4,159
pre-3.16 replays. The rules answer 2,597 broken hits over replays 1-600 and
nothing can check a single one. So "100%" is always a statement about the 1,203
replays that can be scored, and the labelled figure in (b) is the only bridge to
the rest.

### If the aim is the shortest path to a defensible 100%

1. ~~the `fox-special` damage check~~ — **done**, and it was a freeze check, not a
   damage check. 1 fixed, 0 broken. See item 2.
2. ~~the ground-truth exception for item 1~~ — **done.** Broken hits read 7,171 / 0.
3. ~~the combo-count rule~~ — **withdrawn on measurement**, and a second pass
   explained the population instead: a large share of item 4 is two players hitting
   the victim on the same frame, which no rule can resolve because both hit. The
   fix is a data-model change and belongs with the web tool.
4. ~~the two far-projectile flinchless errors~~ — **done**, and they were six hits
   rather than two, all one Fox laser vanishing on the damage frame just outside a
   radius tuned for needles. 7 fixed, 1 broken. It also turned up a duplicate-item
   double-counting bug in the damage cap.

Items 5 and 6 are not reachable by code at all.

**Everything reachable on this list has now been done.** What remains is one
flinchless error that is a single hit rather than a class, nine flinchless hits
that share no shape (one of them the measured-and-rejected phantom fix), and
character coverage. Nothing left is a mechanism waiting to be found; the next real
gain comes from replays.

This list has now taught the same lesson three times: a lead that looks obvious
from an error row — a damage check, a distance cap, a combo counter — is usually
not the mechanism. Check the frames before writing it down as a plan. All three of
those were written here as quick wins and all three were wrong.

## 1. Broken hits: none wrong — the three that were, and how each closed

### Fixed: the halving exemption belonged to the wrong player

`Game_20260730T164312` f581 and `Game_20250428T191905` f248 were **the same bug
twice**, which is only visible now that the whole collection is measured at once.
Both are a Sheik forward-throwing one player while her release hitbox catches a
second, who is himself mid-flight in somebody else's throw:

| | f581 | f248 |
|---|---|---|
| bystander | a Marth, being down-thrown by a Falco | a Ganondorf, being back-thrown by a Jigglypuff |
| took | 47.00 → 50.00 = **3.00** | 0.00 → 3.00 = **3.00** |
| Sheik's ThrowF hitbox | 6, halved = **3.00** | 6, halved = **3.00** |
| stamped | Sheik's instance 236 | Sheik's instance 137 |
| who froze | the Sheik, nobody else | the Sheik, nobody else |

`ftcoll.c` halves a hit on a grabbed or thrown player for everyone **except
whoever has hold of them**. `resolveViaExactDamage` asked instead whether the
candidate was in *any* grab state — and the Sheik is, because she is mid-throw of
somebody else — so the halved scale was never offered, 3.00 never matched her 6,
and the grab pairing took the hit. In f248 it handed it to the Jigglypuff, who is
not merely the wrong player but the bystander's own thrower.

The fix is `holdsThisVictim` in `src/resolveAttacker.mjs`: a player mid-throw is
provably busy elsewhere when the matching `THROWN_*` state belongs to somebody
else, which is the reading `disambiguateByGrabOccupancy` already used to decide
who holds whom. Limited to mid-throw candidates on purpose — for a candidate in a
hold state, who holds whom cannot be read off the states alone, so the old answer
stands there.

Netted over all 1,203 scoreable games with `scripts/diff-error-lists.mjs`, hit by
hit: broken **7,168/3 → 7,170/1**, with labelled 197,047/96 and flinchless
3,455/5 not merely equal but *the same hits* — two fixed, none broken, none even
answered differently. Singles parity with upstream unchanged.

Two earlier attempts on f581 stay rejected and stay written up at
`resolveViaThrownCollision`, because they were aimed at the wrong rule: waiving
the victim's freeze does nothing (the flyer's test fails too), and taking the
thrower's freeze as evidence cost more than it earned. The evidence was never a
freeze. It was the arithmetic.

### Closed by a ground-truth exception, not a rule

**`Game_20260804T185838` f6193 — the record names the wrong player.** Jigglypuff
forward-throws a Fox, Falco grabs him out of the air on the same frame. The 5.00
is her throw's release damage exactly; a grab deals nothing. The game stamps it
with Falco's grab instance. Confirmed on video, and documented in
`scripts/validate-instance-truth.mjs`. Every rule here that is right was marked
wrong on this hit, and the one that would have been marked right would be wrong.

It is now corrected in `scripts/known-bad-truth.json`, on evidence the replay
supplies rather than on the video alone: the Jigglypuff is on frame 10 of
ThrowForward, the Fox leaves ThrownForward on this frame and takes exactly 5.00,
Jigglypuff's forward throw release damage is exactly 5, and the Falco's grab —
Catch to CatchPull on this very frame — deals nothing at all. One figure fits, one
is impossible.

That file is the only hand adjustment to a measured number anywhere in this
project, so the mechanism is built to fail loudly rather than drift. An entry with
no evidence is refused. An entry whose `recordNames` disagrees with what the record
actually says on that frame is refused, which is what catches a stale entry after
any data change instead of silently correcting some other hit — tested by
corrupting the entry, which produced a `STALE` report and let the error come
straight back. Every applied exception prints on every run. The bar is written at
the top of the file: the damage must be attributable to exactly one player by a
figure the frame data supplies, and impossible for the player the record names.

## 2. Flinchless — one error left, and 9 hits nobody is credited for

Over every scoreable replay: **3,513 flinchless hits, 3,468 right, 1 wrong, 42
left open — and 33 of those 42 carry a valid `lastHitBy`**, so the replay answers
them itself. **9 are genuinely unanswered.**

Two of the four cases written up here as unexplained turned out to be the same
two mistakes repeated, and there were more of each than anybody had counted.

### Fixed: the item test never guarded anything, and 22 was two units too shy

The note at `REACH` in `src/magnifyingGlass.mjs` called itself the weakest-
justified number in that file and asked to be re-run against a third sample. It
also moved the **fighter** distance and the **item** distance as one constant,
and those are not the same question. Re-running a radius properly costs a
full-corpus run per value, so instead `glassTickDiagnostics` now records the
decision's intermediate state and `scripts/sweep-glass-reach.mjs` scores any
radius, or any pair, offline from one pass:

| fighter / item | glass | newly explained | real hits lost |
|---|---|---|---|
| 22 / 22 | 263 | 0 | 0 | 
| 22 / 0 | 275 | 11 | 0 |
| 21 / 0 | 278 | 14 | 0 |
| **20 / 0** | **283** | **18** | **0** |
| 18 / 18 | 277 | 11 | 2 |
| 0 / 0 | 413 | 31 | 115 |

**The item test went, with a mechanism behind it and not just a count.** A
projectile that connects freezes its victim like anything else, so a candidate
with *no hitlag at all* cannot be one — asking where the items were tested
something the tick shape had already ruled out. It never once guarded a real hit:
of the 115 real hits in this population, six had no item on screen and the rest
were mid-throw with items incidentally nearby, all answered correctly by the
throw. What it did do was block **12** plain glass ticks, every one a player 36 to
130 units from the nearest fighter, below the stage, with a stray laser or bomb
drifting past — including the one at 130.4 units this section used to list as
unexplained.

**The fighter radius has a mechanism too.** Of those 115 real 1-damage
no-hitlag hits, **106 are a throw** and 7 are a phantom hit — a throw's release
deals its damage without freezing anybody, which is why they land in this
population, and a thrower is holding their victim, so the two are touching.
Nearest fighter: median 0.92, 90th percentile 1.98, **maximum 19.17**. The 20-to-22
band holds no real hit at all, so 20 is the first round figure clear of every real
hit in 5,362 replays rather than a tuned value. It recovers **7** more ticks that
a bystander 20.3 to 22.0 units away was blocking, all of them below the stage —
this section used to list two.

Netted hit by hit with `scripts/diff-error-lists.mjs`: **1 fixed, 0 broken,
nothing even answered differently**, with labelled at 197,047/96 and broken at
7,170/1 untouched. The hit it fixes is worth reading, because the harness's own
truth was not a real hit either: `Game_20250420T213946` f4326, where the record
names a player **90.5 units away** and the rules had guessed one 20.3 away.

Worth knowing what this buys in shipped output, since the harness framing
undersells it. 19 of the 20 ticks moved to the glass were being counted as real
hits, and **16 of them carried a stale `lastHitBy`**, so their damage was being
credited to a player 36 to 130 units from the victim. That is mis-attributed
damage in output, not a harness artefact.

### Fixed: every long-range flinchless hit was the same laser

Two of the remaining errors and four of the open hits turned out to be one cause,
and `scripts/probe-far-flinchless.mjs` shows it in one view. In all six the record
names a **Fox**, item type 54 is a Blaster laser of theirs closing on the victim
(38 → 32 → 26 → 20 → 18 units over the preceding frames), and it is **gone on the
exact frame the damage lands** — for 1.22 to 2.73, every value a staled laser, with
the 1.22 halved because that victim was in a captured state.

`resolveViaItem` already credits a vanished item's owner. One gate rejected all
six: `ITEM_HIT_RADIUS` was **15**, and their last-seen positions were 15.7, 16.4,
18.1, 18.8, 20.3 and 22.5. That radius had been tuned on needles landing within
1–8 units; a laser covers about 5.5 units a frame and its hitbox is a beam rather
than a point, so its last recorded position falls well short of the collision. The
same file already grants a vanished item 60 units in the exact-damage path, so the
idea was not new — only this rule had been left at a needle's distance. Raised to
**23**, overridable with `SDS_ITEM_HIT_RADIUS` for the next sweep.

**And chasing its one regression found a separate bug.** `slippi-js` can report the
same item several times in one frame's list — three copies on one frame of
`Game_20250422T211530`, two on the next — and `resolveViaItem` *summed* what each
entry could deal, so its damage cap multiplied by however many copies the list
happened to hold. A single Sheik needle capped at 3 came to admit a **6.80** hit
and took it off the Fox whose Shine landed it. That cap is the only guard against
this rule claiming somebody else's attack, so it now counts each item once.

Netted over all 1,203 scoreable games, both changes together: **7 fixed, 1 broken,
net +6.** The dedupe costs one hit and is kept anyway, because the hit it costs was
right by accident: `Game_20260713T151014` f4959 has one Falco laser vanishing 8.9
units off a Jigglypuff who takes 6.40, which is more than one laser can deal. Two
landed; the second spawned and hit inside a single frame and so never appears in
the list, the case this file already describes for needles and Mario's point-blank
fireballs. The duplicate entry had been covering for that by doubling the cap. Same
reasoning that set `STALE_DAMAGE_FLOOR` to 0.55.

### Still open: one error, nine hits

- **one flinchless error.** `Game_20250420T133604` f8297, where
  `signature-contested` chooses a player **102.3** units away over the truth at
  13.6. The contested branch has no distance check — and item 4 shows a cap would
  reach only this one error of that method's twenty-two, so it is a single hit, not
  a class.
- **nine genuinely unanswered**, down from fourteen. One is the phantom hit
  (`Game_20260713T120109` f2321, a Marth fair on a downed Falco for 4.50, exactly
  half its 9, instance ids matching): the fix is known and measured, answers it on
  both sets, costs three labelled hits and takes `resolveViaPhantomHit` off 100%,
  and is rejected. The other eight share no shape — a shield poke, a couple of
  1-damage ticks just inside the glass radius, a staled 3 with items around.

## 2b. Freezing: the mechanic is reliable, its silence is not

Hitlag is the most informative signal in this project and the one that has misled
the work most often -- three times in a single session. So it was measured rather
than reasoned about, over every labelled hit, where `lastHitBy` names the attacker
and the pairing is therefore ground truth (`scripts/probe-freeze-pairing.mjs`,
table kept at `reference/freeze-pairing.json`).

**The model in the code is essentially complete.** Over 50,699 clean pairings:

| relationship | n | share | |
|---|---|---|---|
| victim lag **equals** attacker lag | 45,099 | 88.95% | the ordinary case |
| victim lag = **floor(attacker × 1.5)** | 4,580 | 9.03% | the electric branch |
| victim lag **shorter** | 1,008 | 1.99% | a crouching victim |
| anything else | **12** | **0.02%** | and those are contamination, not a gap |

The mechanism validates itself in the detail: of the 2,507 hits on the `4→6` row,
**2,477 are moves with an electric hitbox**; `3→4` is 641 of 652 and `5→7` is 626
of 629. The crouch rows run 197 of 242 and 167 of 208 crouched. The three rules
`freezeMatchesVictimHitlag` encodes are right, and there is no fourth multiplier
hiding in 400 games. (The 12 leftovers include an attacker frozen 4 frames for an
18.00 hit, which the table says needs 8 or 9 — so that freeze belongs to some other
hit, and the sample is contaminated rather than the model incomplete.)

**What is unreliable is the absence of a freeze, and it is 16.6% of hits:**

```
11,271 of 68,045 labelled hits have no fresh attacker freeze
   5,976  no freeze at all         projectiles
   5,142  throw release            7.6% of every labelled hit
     153  multi-hit continuation   the owner is already frozen
```

That single fact explains the number that made freezing look useless. Over the 92
labelled errors, neither candidate's freeze matched the victim's on 47, and the
**wrongly** guessed player matched more often than the right one, 18 against 10 --
because when the real attacker is a thrower or a projectile's owner they have no
freeze to match, while some nearby player mid-swing, who genuinely did hit
somebody, matches perfectly. The signal favours the wrong player exactly when the
right one is silent.

There is a fourth silence on the other side, visible as the `4→0` row: 98 hits
where the attacker froze 4 and the victim froze 0, because **throw damage gives its
victim no hitlag**. That is the same property that made the two Sheik forward-throw
cases in section 1 so hard to reach.

### The constraint any freeze rule has to respect

A freeze rule needs three answers, not two -- and every place that treats the third
as the second is a place it will mislead:

| candidate's situation | what their freeze is worth |
|---|---|
| in a throw state (`0xdb`-`0xde`) | **silent** — say nothing |
| an item of theirs is in play | **silent** |
| already frozen from an earlier hit of their own | **silent** |
| the victim is held or thrown | **silent** on the victim's side too |
| none of the above | **usable**: a matching pairing is evidence for, and absence is evidence against |

All four silences are detectable from the frame, which is what makes this a
constraint rather than a limitation. The code half-knows it already -- there is a
note at `ownHitlag` about returning `null` rather than `false` "where it can't be
told" -- but the distinction is not applied consistently, and the measured table
above is what a future rule should be checked against instead of intuition.

## 2c. A fourth channel: the angle the victim was actually launched at

Every signal that has misled this work reads the attacker's side of a hit -- their
freeze, their distance, their move's damage. The replay also records the victim's
side of the *result*, and nothing here had used it: `post.selfInducedSpeeds.attackX`
and `attackY` are the knockback velocity the victim took, and the frame cache has
been keeping them all along.

Melee's knockback is closed-form and every parameter is already extracted: all
6,705 hitboxes in `src/data/framedata-disc.json` carry `angle`,
`knockbackGrowth`, `baseKnockback` and `weightSetKnockback`. Magnitude would need
the victim's weight as well, but the **angle** needs nothing but the hitbox, so it
is the cheap decisive test of whether the channel is real.

Measured over 300 games (`scripts/probe-knockback-angle.mjs`), on labelled hits
whose move has one unambiguous, non-Sakurai hitbox angle:

```
taking the attacker's facing alone     54.90% within 1 degree
allowing either horizontal sign        91.71% within 1 degree
                                       98.90% within 30 degrees
                                  4 of 3,002 beyond 90 degrees
```

Fox's Firefox at 80 degrees records as 80. Falco's Shine at 84 records as 84.
Falcon at 90 records as 90. That is the formula, not a correlation.

**Why it matters more than its accuracy:** it is orthogonal to everything that has
gone wrong. It does not need the attacker to have frozen, which is what makes it
the only channel that speaks to the `nobodyConnected` bucket of section 4 -- the
projectiles and throw releases that freeze nobody on the attacking side, 16.6% of
all hits. It does not need distance, which is actively misleading on 57 of the 92.
And it needs no attack-instance record, so it works on the 4,159 pre-3.16 replays
where nothing can currently be checked at all.

Against the residue it speaks to every bucket: whichever candidate's move could
have launched the victim in the direction they actually went is the one that did.

### The Sakurai angle is not a wildcard — it is one of the most determinate

361 is a marker telling the game to compute an angle at runtime, and it is on a very
large share of Melee's hitboxes: Marth's tilts and aerials, Jigglypuff's aerials,
every forward throw checked. So the channel's reach depended entirely on whether it
could be resolved. Measured over 14,826 labelled hits from moves whose *only* angle
is 361 (`scripts/probe-sakurai-angle.mjs`):

```
all samples        45 deg 50.25%  +  44 deg 41.45%  =  91.70%
grounded victim    44 deg 84.28%  +   0 deg 11.05%  =  95.33%
aerial victim      45 deg 61.73%  +  44 deg 31.46%  =  93.19%
```

So it resolves to **44-45 degrees** -- the 44/45 split is `atan2` rounding of one
value -- and to **0 only for a grounded victim at low knockback**, the documented
slide. The damage bands confirm that is a knockback threshold and not something
else: 0 degrees appears on 10% of hits under 5 damage, 4% at 5-10, and not in the
top five above that. Implemented as an expansion rather than a wildcard, it takes
coverage from 4.4% of labelled hits to roughly 26% before mixed angle sets are even
considered.

### And it discriminates, which nothing else does

Against the 92, expanding 361 as above and matching the realised magnitude within
3 degrees:

| | n | |
|---|---|---|
| truth matches, guess does **not** | **18** | the signal fixes these |
| guess matches, truth does not | **4** | it would keep these wrong |
| both match | 9 | no help |
| neither | 13 | |
| no angle data for one side | 48 | the coverage gap |

**4.5 to 1 in the right direction, and it is the only signal measured that way.**
Every other one points backwards: `freezeMatch` 10 against 18, `onHitFrame` 22
against 27, `damageFits` 12 against 30, distance 35 against 57. It also reaches the
two buckets nothing else can -- `nobodyConnected` (2 fixed) where no freeze exists
to read, and `sharedVictim` (3 fixed) where both candidates really did connect.

**The caveat that matters:** 18 against 4 is measured over the error list, and a
probe over known-wrong hits finds what a change repairs while being structurally
blind to what it costs. The 4 are the visible cost; the invisible one is hits
currently right that an angle rule would break, and only a full-corpus net can see
those. That mistake is recorded at `victimInSomebodysHands` and it cost a good
change once already.

### What is still open

- **Coverage.** 48 of the 92 have no angle for one side, because the disc's hitbox
  table covers fighter hitboxes and not projectiles: a laser's angle is not there.
  Adding item angles would reach the largest remaining slice.
- **The horizontal sign is genuinely two-way.** The attacker's facing on the damage
  frame is right only 58.83% of the time, because Melee reverses some hitboxes on
  the victim's side rather than the attacker's own direction. So magnitude is
  recoverable and direction is not -- a far weaker ambiguity than the ones being
  fought, but real.
- **Magnitude is a second dimension**, still unused: the knockback formula needs the
  victim's weight, a per-character constant that is on the disc.

## 3. Structural audit — 17 findings, triaged by measurement

`node scripts/audit-framedata.mjs` walks all 26 characters against the traps the
tested ones fell into, whether anybody plays them or not. It is a structural
tool and deliberately does not look at replays.

This section used to end "None takes a single hit in 1,700 games." **That was
wrong.** Measured over every replay and 866,041 labelled hits
(`scripts/probe-audit-states.mjs`), five of the flagged states land **489 hits**
between them, and the claim had been sitting here as reassurance. The same
measurement clears most of them, which is a better answer than the claim was:

| verdict | states | findings |
|---|---|---|
| **cleared by measurement** | Peach 349/350/351 (forward smash, three weapons), 361 (Parasol), 369 (parasol open) | 5 |
| never occupied at all | Kirby 479, Kirby 487, Ness 346 | 6 |
| occupied, never lands a hit | Bowser 361 (39 frames), Pikachu 353 (223) | 2 |
| lands hits, damage already known | Pikachu 354 (1 hit), Pikachu 356 (9), Yoshi 366 (2) | 3 |
| **genuinely open** | Young Link 360 | 1 |

**Peach's forward smash is flagged for a real reason and is safe anyway.** Its
hitbox hangs off bone 109 — the held golf club, frying pan or racket — where a
body-to-body distance is the wrong measure in principle. Over **474 clean
connects** the farthest any of the five ever reached was 29.5, 26.5, 27.3, 29.1
and 18.9 units, every one inside the 30-unit fallback, so the missing
`move-reach` entry costs nothing. Two of those margins are thin; re-run the probe
as replays accumulate.

**Young Link's tether is the one that matters, and now there is a figure for how
much.** 2 clean connects, longest 18.8 — against Link's *identical* structure,
same `AirCatch`, same bone 139, measuring **47.9 over 28 connects**. A Young Link
tether landing beyond 30 units cannot be reached today, and two samples cannot
set the number.

For every state in the middle two rows the damage is already in the lookup, so
`resolveViaExactDamage` can still credit them and only the move-timing route is
closed. Less severe than the bare count of findings suggests. Filling the
remaining windows by analogy — copying Link's tether onto Young Link, copying an
aerial Bomb's window onto the grounded one — would still be invention dressed as
data, so they stay flagged.

### What the audit cannot see

The audit walks `special-states.json`, so it cannot flag what that table lacks.
`scripts/probe-unmapped-states.mjs` asks the question from the replay side: which
states do players actually occupy with no row at all? 35 of them, 9,726 labelled
hits — but **17 carry full data through `universalKeys`** (Peach's five float
aerials are 9,160 of those hits, with damages, windows and move ids all present),
so they are not a gap. The real residue is **18 states with no damage, no hitbox
damages and no windows, carrying 15 labelled hits between them** in 5,362
replays: mostly Yoshi 341-345 and Mr. Game & Watch 350-352.

### A measurement-integrity finding worth more than any of the above

The attack-instance record exists **only in replays 1700-2999 of the walk order**.
The two scored slices are named by index, the collection has grown since they
were chosen, and replays 1701-1740 now carry no record at all. Netting over the
whole collection is not merely faster — it is the only way that stays correct as
replays arrive.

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
node scripts/probe-kill-details.mjs D:/Slippi/doubles --from 1700 --limit 1780
node scripts/diff-error-lists.mjs <baseline.json> <candidate.json>
node scripts/probe-audit-states.mjs D:/Slippi/doubles --from 0 --limit 5362
node scripts/probe-unmapped-states.mjs D:/Slippi/doubles --from 0 --limit 5362
node scripts/sweep-glass-reach.mjs instance-flinchless-diag.json --grid
```

The whole collection at once now costs about 11 minutes, which is what the
finished frame cache bought, so a behaviour change should be netted over all
1,203 scoreable games rather than the two held-out sets:

```
node scripts/measure.mjs D:/Slippi/doubles --from 0 --limit 5362
```

Keep the baseline's `instance-errors.json` and net the candidate against it with
`diff-error-lists.mjs`. **Totals are not enough** — they hide an equal trade, and
a run's 96 wrong labelled hits can be a different 96. The differ reports which hits are
wrong only in the baseline, only in the candidate, and which are wrong in both
but answered differently.

Netting over the whole collection supersedes the two held-out sets, which were
the practice when a run cost a quarter of an hour; they remain useful as a
narrower read. What has not changed is that a change is netted from **full runs**
and never from a probe over an error list.
Measuring any other way has twice produced a confident and backwards
conclusion — see the comment at `victimInSomebodysHands` in
`src/resolveAttacker.mjs` for the one that cost a good change.
