# Outstanding work

Where this stands, what is left, and what only you can supply. **Broken hits are
at 100.00% over every scoreable replay** — 7,171 right, none wrong, none left
open. The last error was the replay's own record naming the wrong player, which is
now corrected through `scripts/known-bad-truth.json` on evidence the replay itself
supplies.

Labelled hits stand at **197,307 right against 81 wrong**, from 197,081 / 92 before
section 2c. Five things did it — section 2c (Melee's knockback formula run backwards, so
a candidate's move predicts how fast the victim should have been launched and the replay
says how fast they were), the five attacks in section 2d whose hitboxes were on the disc
and unreachable, section 8b's throw release, section 2e's smash charge, read off the
disc and modelled in move timing, and 2e's holder transfer — what a fighter takes when the
one holding them is launched — read in the decomp and on the disc. 226 more hits answered,
eleven fewer wrong, 213 fewer left open. Across all three populations that is **207,946
right against 82 wrong, 99.961%**, from 207,720 against 93.

> **Since, at HEAD:** section 2e's two-hit rule ("Two hits on one frame, settled by the
> launch") takes labelled hits to 197,327 / 70, 167 open, and 8h's reading of the game's own
> offscreen bit recognises 23 open hits as the magnifying glass: 197,327 / 70, 152 open
> labelled and **3,468 / 1, 34 open** flinchless. Then 8h's holding bit names the captor of
> a command grab: 197,348 / 58, 143 open labelled; 2e's transfer frames credit the hit rather
> than the transfer: 197,361 / 47, 141 open; 2d's thrown body counts a flyer its own thrower
> is shooting: 197,372 / 47, 130 open; 2d's throw release is staled as the throw wrote it:
> 197,381 / 45, 123 open; and 8h's glass is allowed its point on a frozen fighter, which takes
> 15 labelled and 8 flinchless glass ticks out of the scored populations: 197,376 / 45, 113
> open labelled and **3,468 / 1, 26 open** flinchless; and 2e's clank over the victim keeps a
> recoiling swing spent: 197,379 / 42, 113 open; and 2e's two sources split into their hits:
> 197,396 / 40, 98 open; and 8h's character byte, read per frame, so that a Zelda or Sheik
> who has transformed is looked up as the character they are: 197,398 / 39, 97 open; and 2e's
> reflected projectiles and a Fox laser's late damage, read the game's way: 197,399 / 39, 96
> open labelled and 3,470 / 1, 24 open flinchless; and 8h's magnifying glass, its count read
> from the stage's camera bounds and its point taken off a hit that lands with it, which
> changes no outcome there; and 8h's glass rule taking the points that count charges, which
> takes 17 open hits and 2 credits for a point nobody dealt out of the scored populations:
> 197,397 / 39, 89 open labelled and **3,470 / 1, 14 open** flinchless; and 2e's freeze on a
> two-hit frame, read as the game builds it — the credited hit's element, the landed float's
> whole number: 197,399 / 37, 89 open labelled, flinchless unchanged; and 2b's crouch a hit
> resolves in, read off the hit's own frame: 197,403 / 35, 87 open labelled, flinchless
> unchanged; and 2d's laser beam, read off the disc: 197,408 / 35, 82 open labelled, flinchless
> unchanged; and 2d's turnip hits, two more state changes read in the decomp: 197,414 / 34, 77
> open labelled, flinchless unchanged; and 2d's point-blank shots, the shooter's back to the victim:
> 197,415 / 33, 77 open labelled and 3,473 / 1, 11 open flinchless; and 2c's launch read the way the
> game builds it, at float precision: 197,429 / 31, 65 open labelled and 3,473 / 1, 11 open
> flinchless; and 2e's Kirby star: 197,431 / 30, 64 open; and 2e's holder transfer on the grab's own
> frame: 197,437 / 30, 58 open labelled and 3,473 / 1, 11 open flinchless; and 2d's thrown body switched
> off by its speed: 197,438 / 29, 58 open; and section 2's phantom hit landing on a refreeze:
> 197,438 / 29, 58 open labelled and 3,475 / 1, 9 open flinchless; and 2e's damage on the frame the move
> is on: 197,441 / 27, 57 open labelled and 3,475 / 2, 8 open flinchless; and 2e's pushes the stale table
> did not see: 197,442 / 26, 57 open labelled and 3,475 / 2, 8 open flinchless; and 2d's items read one by
> one — six more signatures, a turnip's damage exactly, several needles on one frame: 197,454 / 25, 46 open
> labelled and 3,475 / 2, 8 open flinchless; and 2d's Samus charge shot and missile, by their state:
> 197,456 / 25, 44 open labelled and 3,475 / 2, 8 open flinchless; and 2d's item tip hit, its half landing as the
> freeze runs out: 197,456 / 25, 44 open labelled and 3,478 / 1, 6 open flinchless; and 2d's rolled-back frames,
> their items cut to the final copy: 197,459 / 23, 43 open labelled and 3,478 / 1, 6 open flinchless; and 2d's
> Firefox travel, landing as its fighter is hit: 197,460 / 23, 42 open labelled and 3,478 / 1, 6 open flinchless;
> and 2d's Donkey Kong carry released: 197,465 / 22, 38 open labelled and 3,478 / 1, 6 open flinchless; and 2e's
> exact knockback tie going to the lower index: 197,472 / 22, 31 open labelled and 3,478 / 1, 6 open flinchless;
> and 2d's turnip bouncing without changing state: 197,473 / 22, 30 open labelled and 3,478 / 1, 6 open flinchless;
> and 2d's boomerangs by their state: 197,474 / 21, 30 open labelled and 3,478 / 1, 6 open flinchless; and section
> 2's self-damage, a fighter's own move hurting them, no hit: 197,474 / 21, 30 open labelled and 3,478 / 1, 4 open
> flinchless; and section 2's phantom half on its own freeze's count: 197,474 / 21, 30 open labelled and 3,481 / 0, 2
> open flinchless — no flinchless hit wrong, as no broken one is; and four narrow readings (20 Oct 2026) — 2d's cape
> and sheet as props, 2e's signature turned down on its owner's own freeze and its one fresh freeze past the reach
> table, and section 2's phantom on a held fighter: 197,478 / 17, 30 open labelled and 3,481 / 0, 2 open flinchless;
> and four more the same day — 2e's thrower hit before the throw let go, read off the disc's release frames, its item
> signature deferring on a two-hit frame and a held fighter's exact half of another's hit, and 2d's projectile on a
> thrown fighter as the throw lets go: 197,485 / 12, 28 open labelled and 3,481 / 0, 2 open flinchless; and 2d's
> throw shot on the frame it is fired and section 2's phantom half at least 1: 197,492 / 11, 22 open labelled and
> 3,481 / 0, 2 open flinchless; and 2e's split reading the hitboxes out on the frame: 197,494 / 11, 20 open
> labelled; and 2e's stale table pushing a shot that lands as its shooter freezes on a shield: 197,495 / 11, 19
> open labelled; and 2e's Green Missile in flight, carrying the launch's hitbox: 197,496 / 11, 18 open labelled; and
> 2d's item hitboxes read off the disc and swept over the frame — a Thunder bolt's, an Illusion's and a Phantasm's:
> 197,498 / 11, 16 open labelled; and 2e's state a move's own hit puts its attacker in, Rollout's and the Green
> Missile's, and 2d's Fire Breath, its instance by its flames and several flames on one frame: 197,499 / 11, 15
> open labelled; and 2e's split giving a near knockback tie to the larger, and asked where the attackers' own freezes
> show two hits: 197,501 / 11, 13 open labelled; and 2b's freeze its victim's countdown hides, and 2d's Thunder Jolt
> by its kind and state: **197,503 / 10, 12 open** labelled and **3,481 / 0, 2 open** flinchless; and 2d's boomerang
> flying home and 2e's grab caught as its grabber is launched, which the scoreable figures do not move — over the
> replays scored against `lastHitBy`, 21 errors fixed and 62 open hits answered; and 2c's cape launched at its fixed
> speed, the launch overruling move timing where the fighter it fits froze afresh, 2d's Young Link's bomb exploding
> three times and a Fox laser on a thrown fighter as the throw lets go, and 2e's own pummel read only where the freeze
> is its own — over the same replays, 27 errors fixed and 28 open hits answered, the scoreable figures unmoved again;
> and 2e's grab release reading its holder by the game's bit, and Nana's own throws and hits — six more errors fixed
> and an open hit answered there; and Nana as a flying body's thrower and 2d's Mewtwo's Shadow Ball by its state —
> three more errors fixed and two open hits answered; and the move-timing overrule where the pick gets no launch
> verdict, and 2d's Ice Climbers' Ice Shot by its speed — three more errors fixed and an open hit answered; and 2d's
> needle rule standing aside for a fighter frozen afresh beside the victim for exactly the damage: **197,504 / 9, 12
> open** labelled, and two more errors fixed over the older replays; and exact damage reading Nana's moves, an error
> fixed; and 2e's thrown fighter read in the order the game runs the frame — the throw's own hitbox coming out as its
> thrower is launched, the release and a hit on the frame it lets go, nothing transferred on that frame, a transfer's
> hit under a hidden freeze: **197,508 / 7, 10 open** labelled, and seven errors fixed and four open hits answered
> over the older replays; and the throw rule counting its own hitbox once, the release read with its thrower unhurt,
> and 2e's thrown body read first by its own 6 — the scoreable figures unmoved, and over the replays scored against
> `lastHitBy` seven errors fixed and an open hit answered; and the thrown body read with its thrower's own hitbox, and
> no rule naming a holder knocked into a damage state unhurt: **197,509 / 6, 10 open** labelled, and over the replays
> scored against `lastHitBy` two errors fixed and one turned open; and the own pummel read with a striker's half —
> an error fixed and two open hits answered there; and a throw shot's beam by its own hitboxes, and a Samus bomb's
> explosion over the 18 frames its hitbox is out: **197,513 / 4, 8 open** labelled; and a dive caught as its diver is
> launched, and a command grab's captured fighter taking hits halved: **197,515 / 4, 6 open**; and the stale table
> pushing a shot that landed as the second of two hits on one frame, and 2d's needle read off the victim's body where its
> owner's record says it landed: **197,517 / 3, 5 open**; and 2e's two-source split taking projectiles among its
> sources, a thrown body's tip read by the phantom rules, and Sheik's chain, its hitboxes carried through its states:
> **197,520 / 2, 3 open** labelled and **3,482 / 0, 1 open** flinchless; and 2d's Beam Sword read the turnip's way, and
> a Bowser's flame a hit's projectile only while its hitbox lives: **197,522 / 2, 1 open**. The figures in this
> paragraph are the ones before them.

The third of those raised the error count by one, deliberately, for 15 more right answers
and 16 fewer left open; it is recorded as a trade in 8b rather than presented as free. The
fourth took one away again, and the fifth five more, with nothing traded.

## Where it stands

| | broken | labelled | flinchless |
|---|---|---|---|
| **every scoreable replay** | **7,171 / 0 — 100.00%**, none open | **197,525 / 0 — 100.00%**, none open | **3,483 / 0**, none open |
| *the same, before section 2c* | 7,171 / 0 | 197,081 / 92, 389 open | 3,468 / 1, 42 open |
| replays 1-600 (pre-3.16), *scored against `lastHitBy`: see below* | 2,597, none left open | 92,298 / 0, 12 open | — |
| **the second set**, `D:/Slippi/2026-10`, *297 games, every one recorded: see below* | **1,802 / 0 — 100.00%**, none open | **50,374 / 0 — 100.00%**, none open | **748 / 0**, none open |
| ~~games 1700-1999~~ *historical* | 1,628 / 0 | 42,767 / 19 | 827 / 2, 20 open |
| ~~games 2100-2800~~ *historical* | 3,807 / 2 | 114,624 / 60 | 2,042 / 1, 39 open |

*At HEAD (30 Oct 2026, `.cache/full-rchd` and `.cache/full-new-rchd`) no hit of either scored set is wrong or left open: the
last three answered by 2e, "The last three past the reach".* *The second set's row is its 297 games since 45 were added
on 30 Oct 2026 (below), measured at 2eafd36 (`.cache/full-new-head30`); its 252 games stood at broken 1,389 / 0, labelled
42,216 / 0 and flinchless 694 / 0, none open (`.cache/full-new-rchd`). The new games' one open hit at 2eafd36,
20261029T224333 f6289, is answered since (30 Oct 2026; 2e, "The older replays' open hits, read"), the row measured
at b1 (`.cache/full-new-b1`): flinchless 747 / 0, 1 open → 748 / 0, none open. The replays 1-600 row is at b1 as well
(`.cache/precision-0-600-b1.txt`); it was 92,294 / 0, 16 open at 2eafd36.*

The bottom two rows are kept for the record and **should not be re-run as
though they still mean what they meant**. They are index ranges into the walk
order, the collection has grown since they were chosen, and the attack-instance
record now turns out to sit only in replays 1700-2999 — replays 1701-1740 carry
none at all. Their figures also predate the last three fixes. Net every change
over the whole collection instead; see the note at the end of section 3.

The second set is 252 doubles games added on 24 Oct 2026 (with 32 singles, which the harness skips), every one recorded by
Slippi 3.19.1 and so carrying the record, kept in `D:/Slippi/2026-10` apart from `D:/Slippi/doubles` — the user's
choice — so that the main collection's walk order, and every range above and below, stays as it was. Thirty-three of them
have a Young Link in them, against nineteen in the whole of the main collection. Measured before anything was built on it,
with the rules at b3c8ed0 (`.cache/full-new-ftfsd`): labelled **42,171 / 5, 40 open**, broken 1,383 / 6, flinchless
694 / 0 — the figure the rules give replays they were never worked on: five errors where the main collection, with
nearly five times the hits, has two. Of its 40 open labelled hits, 32 were a Young Link's (the census:
`.cache/ledger-full-new-ftfsd.txt`). Its row above is at HEAD, and its residue there **0**
(`.cache/ledger-full-new-ndvd.txt`), f7278 P3 below answered (2d, "A needle its victim's launch rules out"); at 3fdafa2
it was 1 (`.cache/ledger-full-new-kbt.txt`), and at b94a9c7 2 (`.cache/ledger-full-new-rxd.txt`), both
noFreeze; at 0c5f66f it was 11 (`.cache/ledger-full-new-ptxd.txt`): item 4, twoHits 2, noFreeze 2, dataGap 2, throw 1,
the readings of the residue investigation of 28 Oct 2026 (2d and 2e) taking all but those two. One of them,
20261007T185815 f5800, is a hit the record itself names wrongly, as f6193's (section 1, "Closed by a ground-truth
exception, not a rule"), ~~and not entered as one~~ *entered as one since, at the repository owner's word (29 Oct 2026;
section 1, "Entered, and the record's naming read off the decomp"), its truth corrected and no answer changed*. The
other is 20261020T153405 f7278 P3: on the frame a Sheik's needle
and a Peach's down aerial took the Peach's teammate (2e, the needle sources of the two-source split), P3 took 2.73
credited to the Peach, which exact damage gives to the Sheik's needle. The investigation's proposal, that the needle
had landed on the teammate and so not on P3, was refuted by its own refuter in scratch: one needle hit two fighters on
one frame at 20260624T180434 f168 and 20220701T210051 f2820. ~~Its alternative, a veto by the launch, is unmeasured;
not built.~~ *The refuter's frames are real, but they do not refute the proposal: they show a needle can land on two
fighters, not that it did here. P3's launch, straight up, is one no needle's box gives, and is the Peach's to float
precision; the launch, not the distance, says the needle missed him. Built and measured since, by the launch's
direction rather than its size, which the investigation of 29 Oct 2026 found wrong on four of the six needles it
removed (29 Oct 2026; 2d, "A needle its victim's launch rules out").*

Forty-five more doubles games were added to `D:/Slippi/2026-10` on 30 Oct 2026, every one recorded by Slippi 3.19.1 and
carrying the record: 297 in all. Their names sort after the first 284 replays', so they are walk indices 284-328 and
every index before them stands (`.cache/replay-index-2026-10.json`). Measured at 2eafd36, before anything was built on
them (`.cache/full-new-head30` against `.cache/full-new-rchd`): labelled 42,216 / 0 → **50,374 / 0**, broken 1,389 / 0 →
**1,802 / 0**, flinchless 694 / 0 → **747 / 0, 1 open** — no hit of theirs wrong, and one left open, 20261029T224333
f6289, a flinchless 1.00. *Answered since (30 Oct 2026; 2e, "The older replays' open hits, read"): the item tip's
half, landing as the victim's own back aerial froze her again — flinchless 748 / 0, none open
(`.cache/full-new-b1`).*

The replays 1-600 row carries no attack-instance record, so its labelled hits are scored
against `lastHitBy` (`scripts/validate-precision.mjs --from 0 --limit 600`). Re-run with
section 2e's smash charge (`.cache/precision-0-600-charge.txt`): broken unchanged at
2,597 with none left open, labelled **92,171 / 39** with 114 left open — against
92,169 / 39 and 116 at e3bbc13, just before it, and 92,091 / 34 at fbd88b1, before section
2c. Re-run again with 2e's holder transfer (`.cache/precision-0-600-transfer.txt`):
labelled **92,192 / 35** with 97 left open, broken unchanged. Hit by hit, four errors fixed
and none new, all four the transfer (the same arm with `SDS_NO_HOLD_TRANSFER=1`,
`.cache/precision-0-600-notransfer.txt`, reproduces the smash-charge run exactly); this
harness keeps no list of the hits it leaves open, so the 17 fewer open are netted by the
totals alone. On these replays the two launch rules score 78 / 3 and 1 / 0 with it, from
78 / 5 and 1 / 1 — three of the four were theirs — against 174 / 2 and 9 / 0 on the
scoreable set; the rest of that gap is not examined. Since then, the two-hit rule took it
to 92,201 / 29, 85 open (section 2e), 8h's command-grab rule to 92,203 / 28, 84 open
(`.cache/precision-0-600-cg.txt`), 2e's transfer frames to 92,208 / 25, 82 open
(`.cache/precision-0-600-tf2.txt`), 2d's thrown body to 92,214 / 25, 76 open
(`.cache/precision-0-600-ts.txt`), 2d's write-time throw staling to 92,217 / 24, 74 open
(`.cache/precision-0-600-tws.txt`), 8h's glass on a frozen fighter to 92,217 / 24, 72 open
(`.cache/precision-0-600-gh.txt`), and 2e's two-source split to **92,226 / 23, 64 open**
(`.cache/precision-0-600-split.txt`): two answers changed, then five, eight and three, all to
right, each checked on its frames; then two open points recognised as the glass; then nine,
all to right. 8h's character byte, read per frame, changes no outcome here
(`.cache/precision-0-600-fc.txt`): twelve labelled and three broken answers change method,
each to the same player, among them section 2e's 14.00, now the two-hit launch rule's. Nor
does 2e's reading of reflected projectiles and late Fox lasers (`.cache/precision-0-600-pd.txt`):
22 labelled answers move to exact damage, each to the same player. Nor does 8h's glass point taken
off a hit's damage (`.cache/precision-0-600-gc.txt`): 14 labelled answers move to exact damage,
each to the same player, section 2e's 3.43 among them. 8h's glass rule, taking the points the
glass's count charges, takes three open points out as the glass: 92,226 / 23, 61 open
(`.cache/precision-0-600-gl.txt`). 2e's freeze on a two-hit frame fixes one error and answers one
open hit, each checked on its frames, and moves one right answer to the two-hit launch rule:
92,228 / 22, 60 open (`.cache/precision-0-600-thf.txt`). 2b's crouch a hit resolves in fixes one more
error, a down aerial's landing ending into Wait with the stick held down (20221221T163443 f2861):
92,229 / 21, 60 open (`.cache/precision-0-600-cah.txt`). 2d's laser beam answers one open hit and
leaves one error open instead — two Falcos' lasers vanishing together, which the item rule then
cannot choose between (20221221T163229 f5): 92,230 / 20, 60 open (`.cache/precision-0-600-lb.txt`).
2d's turnip hits answer two open hits, each a turnip of the fighter credited going 3 → 1:
92,232 / 20, 58 open (`.cache/precision-0-600-ts.txt`). 2c's launch read the way the game builds it fixes
two errors and answers two open hits, every answer that changed checked: 92,236 / 18, 56 open
(`.cache/precision-0-600-lmd.txt`). 2e's Kirby star changes nothing here; 2e's transfer on the grab's own
frame answers four open hits, each the holder's striker: 92,240 / 18, 52 open (`.cache/precision-0-600-gfd.txt`).
2d's thrown body switched off by its speed fixes two errors: 92,242 / 16, 52 open
(`.cache/precision-0-600-prd.txt`); section 2's phantom refreeze changes nothing here. 2e's damage on
the frame the move is on fixes three errors and leaves one right answer open — a Sheik down smash's 13
landing as 6.50 with a launch, a halving not identified (20221213T224746 f9322) — and gives one broken
hit, which nothing scores, to another player: 92,244 / 13, 53 open (`.cache/precision-0-600-wdd.txt`). 2e's
pushes the stale table did not see answer one open hit, by exact damage: 92,245 / 13, 52 open
(`.cache/precision-0-600-stp7.txt`). 2d's items read one by one answer three more, each by the needle rule:
92,248 / 13, 49 open (`.cache/precision-0-600-ncd.txt`). 2d's Samus charge shot and missile, by their
state, change no outcome here (`.cache/precision-0-600-sx.txt`): 41 labelled answers move to exact damage,
each to the same player: 92,248 / 13, 49 open. 2d's item tip hit answers one open hit (20221221T165738 f560):
92,249 / 13, 48 open (`.cache/precision-0-600-it.txt`). 2d's rolled-back items, cut to the final copy, answer
two open hits and leave one right answer open — the needle rule's, a needle counted once per copy (2d):
92,250 / 13, 47 open (`.cache/precision-0-600-if.txt`). 2d's Firefox travel answers two open hits:
**92,252 / 13, 45 open** (`.cache/precision-0-600-ft.txt`). 2d's carry release changes nothing here
(`.cache/precision-0-600-cr.txt`), nor 2e's exact tie (`.cache/precision-0-600-stx.txt`), nor 2d's turnip bounce
(`.cache/precision-0-600-tb.txt`), nor 2d's boomerangs (`.cache/precision-0-600-bx.txt`), nor section 2's self-damage
(`.cache/precision-0-600-sd2.txt`), nor section 2's phantom timer (`.cache/precision-0-600-pt.txt`). The four narrow readings of 20 Oct 2026 answered two
open hits there, both right — a cape no longer standing in the freeze rule's way, and the one fresh freeze past the
reach table: 92,254 / 13, 43 open (`.cache/precision-0-600-x4.txt`). The four after them answered one more, a
projectile on a thrown fighter as the throw let go: 92,255 / 13, 42 open (`.cache/precision-0-600-x5.txt`). The throw
shot on the frame it is fired one more: 92,256 / 13, 41 open (`.cache/precision-0-600-pfd.txt`). The readings of the residue investigation of 28 Oct 2026 (2d and 2e) fixed both errors
left there and answered five open hits, the defaults verified in the arm rxd: **92,294 / 0, 16 open**
(`.cache/precision-0-600-rxd.txt`), broken unchanged at 2,597 with none left open. So it stood at 2eafd36
(`.cache/precision-0-600-rchd.txt`). The first sixteen readings of the older replays' open hits (2e, "The older
replays' open hits, read") answered four there, 20221203T004028 f5863, 20221203T011220 f10595 and f10600, and
20221217T230039 f7639, and moved two broken hits to the held split, the same player: **92,298 / 0, 12 open**
(`.cache/precision-0-600-b1.txt`), broken unchanged at 2,597 with none left open.

The first row is the whole drive: 1,203 of the 5,362 doubles replays, which is
every one Slippi 3.16.0 or later recorded and so every one that carries an
attack-instance record to be scored against. It took 690 seconds, which is what
the frame cache bought. The two held-out sets are inside it, so it is not an
independent test of the rules -- it is the widest statement of where they stand,
and it is where a rule that fires twice per 200 games can finally be seen.

**No broken hit is wrong in the entire collection.** The last one was the hit where the
attack-instance record itself names the wrong player — so no rule could agree with it
and be right — and it is now corrected through `scripts/known-bad-truth.json` (section
1). The two before it were the same bug as each other and are fixed.

Two things to keep straight about that corrected hit, because it is easy to read as
worse than it is and also easy to read as better.

The harness deliberately **blinds the resolver to the record it scores against**
(`SDS_DISABLE_METHODS=instance`, set at `scripts/validate-instance-truth.mjs:67`).
Without that it would be marking its own homework. So these figures are not
shipped output on a 3.16+ replay — there the instance rule answers first and
every one of these hits is attributed to whoever the record names. What the
figures measure is whether the rules can stand alone, which is the only thing
that matters for the 4,159 replays too old to carry a record at all.

The flip side: on that hit, agreeing with the record is agreeing with something video
shows is wrong. The correction lives only in the harness — nothing in `src/` reads
`known-bad-truth.json` — so shipped output on that replay still follows the record and
is wrong, in a way no amount of rule work can reach.

Broken hits are the population this tool exists for: damage the replay names
nobody for. Replays 1-600 carry no attack-instance record at all, so there the
rules answer every one on their own evidence.

Labelled hits are never asked in production: a labelled hit has a valid
`lastHitBy` and the resolver takes it. But they are not therefore a number
nothing reads. They are **the only available proxy for how the rules do on the
4,159 replays too old to carry an attack-instance record** — 78% of the
collection, where the broken hits are answered by the rules and nothing can check
the answer. That is the honest reason the labelled errors matter, and it is a stronger reason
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
magnifying-glass classification, and that is where section 2's glass-radius change went.

**(b) The rules standing alone — the real target.** This is what the blinded
harness measures and what the other 78% of the drive depends on. Everything in
the list below is this.

**(c) 100% on characters nobody has played — not reachable by code at all.**
~~Mewtwo, Zelda, Roy and Pichu have never appeared in a single frame.~~ *Corrected, 3 Oct
2026 (8h, the character byte):* in the 1,203 scoreable replays Mewtwo, Roy and Pichu appear in
no frame, and Zelda is never picked but is played — a Sheik turns into her in 77 of them. In
the older replays all four appear: Mewtwo picked by 23 players, Roy by 16, Zelda by 15, and
Pichu by one, in a replay of 167 frames.

### Everything that stands between here and (b)

Ordered by what it would take, not by size.

**1. ~~One broken hit, and the rules are already right about it.~~ Done: closed by the
ground-truth exception this item called for, and broken hits read 7,171 / 0 (section 1).**
What follows is the case as it was written. `Game_20260804T185838` f6193: the
harness's truth is the Falco whose grab instance the game stamped, the rules say the
Jigglypuff whose forward-throw release damage the 5.00 exactly is,
and **the video says the Jigglypuff**. Against reality the broken population is
7,171 / 7,171. Making the harness report that needs a **ground-truth exception
list** — one entry, the file, frame and victim, with the video confirmation
recorded beside it — not a rule change. That is the only honest way to close it,
and it must stay one narrow list that nothing else is allowed to grow into.

**2. ~~Three flinchless errors.~~ One flinchless error now, of the four this item started
with. The first fix was not what this list first said it was.**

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

The three that remained when this was written. **Two are fixed since:** f5168 and f4209
are not among the errors at HEAD — the 1.15 baseline's error list,
`.cache/errors-87.json`, holds one flinchless error, f8297 — and the shortest-path list
below records the two far-projectile errors as fixed by section 2's laser radius. f8297 is
the one left.

> **Since** (15 Oct 2026): f8297 is a Falco laser's tip hit — fired 7.7 units from the Sheik, who froze without
> damage, and its half, 1.00, landing as the freeze ran out — and is answered by 2d's item tip hit. Its lead
> below, a distance cap, was never the mechanism.

| | what happens | lead |
|---|---|---|
| `Game_20260714T204059` f5168 | the truth is 118.5 units away — a projectile — and `projectile` gave it to a player 6.8 away who is himself in a damage state | a candidate in a damage state has not just landed a projectile |
| `Game_20260809T190934` f4209 | the truth is 129.4 away in a character-specific state, `move-timing` took someone 20.5 away | same shape: a far projectile losing to a near body |
| `Game_20250420T133604` f8297 | `signature-contested` chose a player **102.3** units away over the truth at 13.6 | a distance cap would catch this one — and see item 4, where it is shown to reach nothing else |

**3. ~~Twelve~~ Nine flinchless hits nobody is credited for** (section 2, "Still open").
What follows is the twelve as they were written, by the distance from the victim to
whoever the record names:

- **five are far projectiles** (61.1, 73.1, 118, 129.4, 133.2 units) — including
  the Fox laser that despawned before its own damage frame. These need a rule that
  can credit a projectile whose item is already gone, which nothing here does.
  **Wrong, as section 2 found:** `resolveViaItem` already credited a vanished item's
  owner, and these lasers were being stopped by a 15-unit radius tuned for needles.
  Raising it to 23 covered all six of that cause, two errors and four open hits.
- **six are close-range** (3.0 to 21.4 units), no single shape between them.
- **one is the phantom hit** — `Game_20260713T120109` f2321. The fix is known and
  was measured: it answers this hit and costs three labelled hits. Rejected. *Answered since by a narrower
  reading, its half landing on its own freeze's count (section 2, "A phantom's half lands on its own count", 20 Oct
  2026), which costs nothing.*

**4. Eighty-six labelled errors — a large share are two players hitting the victim
on the same frame, which the data model cannot represent.** (Eighty-seven until section
2e's smash charge fixed one, a charged Donkey Kong forward smash.)

This item has had **four** passes. The first concluded "no signal discriminates" and
called it a floor. That was right about the outcome and wrong about the reason, and
the second pass found the reason.

Everything below is written against the 92 the first three passes worked on, and is
left that way on purpose: those are the figures the conclusions were drawn from, and
restating them against 87 would make them untraceable. The fourth pass is
**section 2c**, which found the one signal that does discriminate — the victim's own
launch velocity — and took the count from 92 to 86 while closing 154 of the 389 hits
that were left open (8b's throw release later added one back, deliberately: 86 to 87).
Nine of the errors it removed came from `signature-contested`; the three it added are
new residue, and section 2c lists them.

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

> **Superseded** — by 0eaddcc, and checked against the decomp for this correction.
> "Neither is wrong about anything physical" and "nothing to discriminate" are both wrong:
> Melee does decide between the two. `ftColl_8007A06C` (`src/melee/ft/ftcoll.c`, read
> through `gh api`) computes the knockback of every hit logged against the victim that
> frame in one loop and keeps the largest — `if (kb > best_kb.v)`, so an exact tie goes to
> the earlier entry — and the knockback, angle, direction, damage and `source` it writes
> out are all that one entry's. The percent moves by the sum; the launch is one hit's.
>
> Measured against the 87 errors in 0eaddcc, the truth's predicted knockback is the larger
> on `sharedVictim` frames 6 times against 0. On `guessBusy` it runs backwards, 7 against
> 13, which is what the code predicts: there the other hitbox landed on somebody else, so
> the game never compared the two. That is an error-list measurement, so it shows the
> mechanism is real and says nothing about what a rule built on it would net over the
> collection. No such rule has been built. Whether `source` is what sets the replay's
> `lastHitBy` and attack instance has not been traced.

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

> **Measured since** (20 Oct 2026; 2e, "The one fresh freeze, past the reach table"). A candidate whose freeze
> only counts down can still have landed: over the scoreable replays 361 of 173,528 fresh-freezing hits came from an
> attacker whose own freeze only counted down, a hitbox catching a second fighter while its owner stays frozen
> (`scripts/probe-countdown-landing.mjs`). So the preference as written would credit away from those. What does
> hold is narrower — the one fresh freeze on the frame with nothing else to have come from — and it is built, past
> the reach table only.

It is also exactly the shape of change this file has recorded failing twice: a
freeze-based rule in the grab branch went 3,798/11 to 3,796/13, and the veto
episode cost a good change. So it wants a full-corpus net and nothing less.

`guessBusy` (32) looks equally tempting and is not. "They hit somebody else" does
not rule out "and this victim too", because one hitbox catching two players is
precisely what `sharedVictim` is. Separating the two needs the damage arithmetic —
if the other victim lost the same amount, one hitbox hit both — and that is the
multi-contributor model rather than a veto.

> **One read since by the freeze** (20 Oct 2026; 2e, "A signature whose owner froze for a smaller hit"): where the
> one signature's owner froze afresh for less than the victim's freeze allows, their hit was the smaller one, and the
> victim's came from somebody else (20250425T162559 f1818).

> **Superseded in part (29 Oct 2026, by 2e, "A hit on a shield freezes the shielder, who landed nothing").** "A freeze
> proves a hitbox of mine landed" does not hold for a shielder: a hit on a shield freezes the shielder too, unhurt,
> from the shield hit's damage (`Fighter_procCollResolve`'s `x19A4` branch, `ft/fighter.c` at 79b13a3). Neither the
> probe whose four shapes the table is (`froze` in `scripts/probe-labelled-errors.mjs`) nor the census that keeps its
> definitions (`connected` in `scripts/census-residue.mjs`) reads a state, so a shielder counts as connected — the
> older replays' 20220426T131750 f4718 was filed `guessBusy` for a Jigglypuff whose shield was hit
> (`.cache/ledger-older-ptxd.txt`). How many of the 32 above were shielders is not counted.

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
- **The combo-victim blind spot cannot be read from replays.** ~~`currentComboCount` is
  the count of hits a player has *taken*;~~ the attacker combo-victim pointer that
  `ftColl_800763C0` keys on is not recorded at all. *Corrected, 2 Oct 2026:*
  `currentComboCount` is the attacker's count, not the victim's — Slippi records the
  fighter's `0x2090` (`Recording/SendGamePostFrame.asm`, 8h's correction), which
  `ftColl_800763C0` writes on the attacker; over 8,035 hits in replays 1801-1840 the
  attacker's moved on 2,872 and the victim's on 70. The pointer beside it, `x2094`, is
  still unrecorded, so the conclusion stands.
- **One correction to the first pass.** It reported `damageFits` as the strongest
  evidence that the data favours the wrong player, 30 against 12. Most of that gap
  was the probe own fault: 22 of the 30 have the truth in a hitstun state, so it
  was asking whether hitstun hitbox damage fits. Restricted to frames where
  neither candidate is in hitstun: truth 5, guess 8, both 2, neither 18.

**92 of 197,173 labelled hits, 0.047%** at the time of this pass; **86 of 197,357
now**, after sections 2c, 2d, 8b and 2e's smash charge. Never asked in production,
where a labelled hit has a valid `lastHitBy`; their value is as the proxy for the
pre-3.16 broken hits nothing can check.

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

5. ~~"nothing left is a mechanism waiting to be found"~~ — **wrong, and it was the
   largest single gain on this list.** That sentence stood here after item 4 was
   traced to two attackers on one damage event, and the reasoning behind it was
   sound: every signal the resolver had pointed the wrong way on the residue. What
   it missed is that every one of those signals reads the **attacker's** side of a
   hit. The victim's side was sitting unread in `selfInducedSpeeds`, and Melee's
   knockback formula runs backwards through it. See section 2c: 162 more hits right,
   six fewer wrong, 154 fewer open over the whole collection (7195c28; the commit that
   shipped it, 2b17e56, measured 159 and five over the scoreable set of the time).

Items 5 and 6 of the list above — character coverage, and the 4,159 replays with no
ground truth at all — are not reachable by code.

### What remains: the residue ledger, and the plan built on it

**How the work is organised, from 1 Oct 2026.** By the residue, not by leads. The goal is
every remaining error traced to something not yet understood about Melee, so the backlog
*is* the remaining errors and open hits, each assigned to the one mechanism its frames
show by `scripts/census-residue.mjs` — re-runnable on any arm, so the ledger is
re-measured with every change rather than kept by hand. A lead earns its place by how many
of these hits it would explain. Its last row, **not understood**, is the number that has
to reach zero; every other row is understood at least well enough to name.

The ledger at HEAD (`.cache/full-rchd`, `.cache/ledger-full-rchd.txt` per hit: empty; the classes
are defined in the script's header, tested in this order), with the ones before it beside it:

| class | errors | open | flinchless wrong / open | total | at ac62744 | at c14454d | at 23d667f | at 22846d7 | at 42ef36c | at d91b7a9 | at 84d300f | at b3c8ed0 | at 07c0ed7 | at c15b02f | at 38c05a9 | at afdac25 | at c79b3ef | at a391c1f | at 10195d7 | at 319a94f | at ce52239 | at 7c90789 | at c2116b4 | at 87bffce | at c568c92 | at e3e9feb | at 33073a0 | at 8702767 | at 28e6ca4 | at d96af13 | at a163c75 | at 8737348 | at a18d4e4 | at dcedf8d | at 76ecb3b | at 495475e | at a77a206 | at 4efebb1 | at 31cbbf7 | at 7d5985a | at a81af98 | at 960ab18 | at f663d79 | at 9187f53 | at 3859072 | at 34b023e | at 4f8b20d | at 6b69763 | at ad359d5 | at 4df8408 | at 157649b | at 635a3f4 | at daef8a0 | at 640aa9a | at aefda3a | at c9e4654 | at f1ec099 | at 2c23904 | at 3e14d42 | at c3a2ca3 | at d8f269a | at 3a23e1e | at 901df0f | at e8a40f8 | at 8848350 | at c7d724b | at 8caad66 | at a4796f3 | at 0f44aef | at 62cf1ac | at 1d496a7 | at 7793e5a | at 0090789 | at a482bfe | at 553a13d |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| holder — a transfer frame, failing on something besides the transfer | – | – | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 12 | 12 | 12 |
| commandGrab — the victim in a command grab's capture | – | – | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 23 | 23 |
| tick1 — exactly 1.00 damage and no freeze | – | – | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 15 | 15 | 15 | 15 | 15 | 33 | 33 | 33 | 33 | 33 | 56 |
| throw — a release or a thrown body | – | – | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 2 | 2 | 3 | 5 | 5 | 5 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 8 | 8 | 8 | 8 | 8 | 8 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 14 | 15 | 15 | 16 | 16 | 16 | 16 | 16 | 17 | 17 | 17 | 17 | 26 | 37 | 37 | 37 | 37 |
| item — the named attacker's projectile or item beside the victim | – | – | – | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 3 | 4 | 6 | 6 | 9 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 9 | 10 | 10 | 10 | 14 | 14 | 14 | 14 | 15 | 16 | 16 | 16 | 16 | 18 | 20 | 22 | 34 | 34 | 34 | 34 | 34 | 34 | 37 | 43 | 47 | 47 | 47 | 47 | 50 | 50 | 50 | 51 | 51 | 51 | 51 | 51 | 51 | 51 |
| twoHits — more than one hit on the frame, by the freeze or by two fresh attackers | – | – | – | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 3 | 4 | 5 | 5 | 7 | 7 | 9 | 9 | 9 | 9 | 9 | 9 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 16 | 21 | 25 | 25 | 25 | 25 | 28 | 28 | 28 | 28 | 29 | 46 | 48 | 48 | 48 | 48 | 51 | 51 | 71 |
| noFreeze — the victim did not freeze, none of the above | – | – | – | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 4 | 7 | 9 | 9 | 9 | 9 | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 |
| dataGap, inFlight | – | – | – | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| guessIdle, guessBusy — the third pass's two error shapes | – | – | – | 0 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 6 | 7 | 7 | 8 | 9 | 9 | 9 | 9 | 9 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 | 11 |
| **not understood** | – | – | – | **0** | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 2 | 2 | 2 | 2 | 4 | 7 | 9 | 17 | 17 | 17 | 17 | 18 | 18 | 19 | 19 | 19 | 19 | 19 | 19 | 19 | 19 | 19 | 19 | 19 |
| all | – | – | – / – | **0** | 3 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 6 | 10 | 12 | 14 | 18 | 18 | 19 | 19 | 23 | 23 | 24 | 24 | 24 | 24 | 24 | 24 | 26 | 28 | 29 | 32 | 33 | 35 | 42 | 49 | 53 | 56 | 58 | 59 | 60 | 67 | 72 | 73 | 76 | 79 | 81 | 93 | 94 | 97 | 100 | 108 | 122 | 126 | 132 | 137 | 141 | 143 | 160 | 163 | 165 | 182 | 185 | 203 | 212 | 223 | 236 | 257 | 300 |

**The older replays' residue, with the scoreable one down to four** (23 Oct 2026; *the scoreable one three since, f777
read and answered, 29 Oct 2026, 2d, "A bomb's bounce re-makes its hitbox"; and none since, the last three answered, 30 Oct
2026, 2e, "The last three past the reach"*). Of the four left above, three are a
move landing farther out than the reach the rules allow it, which only the hitboxes' real positions could speak for
(~~2d~~ *2e*, "The reach table rebuilt on five times the replays"; *read since by what the game wrote on each frame, no
reach needed, 2e, "The last three past the reach"*), and one is not understood (f777, 2d). *(Read since, 28 Oct
2026: a bomb's bounce, 2d.)* The replays too old to carry the record are the larger residue now: 33 labelled errors
scored against `lastHitBy` at a391c1f — 7 over replays 1-600, 10 over 600-1700, 16 over 3000-5356 — each listed from the
answers the precision harness wrote (`.cache/answers-sfld`, `.cache/answers-older-sfld`: every answer whose `lastHitBy`
disagrees), put into a pseudo-arm by `scripts/older-residue.mjs sfld` (`.cache/older-sfld/instance-errors.json`) and
classed by the same census (`.cache/ledger-older-sfld.txt`): item 10, twoHits 5, guessIdle 5, throw 4, guessBusy 3,
noFreeze 2, dataGap 2, inFlight 1, not understood 1 — **31** since, the throws 4 → 2 (2e, "A Fox's throw shots on a
bystander and on a release"; `.cache/ledger-older-tlbd.txt`), and **29** since, an item and a guess (2d, "Peach's Toad,
a prop, and its spore's 3"; `.cache/ledger-older-ptsd.txt`), and **27** since, its two dataGap hits, a swing and a shot
exact damage did not read (2e, "A swing landing as its attacker is sung to sleep"; 2d, "A shot fired as a hit turns its
shooter round"; `.cache/ledger-older-sffd.txt`), and **25** since, its one hit not understood and an item (2d, "A turnip
ruled in by its figure where exact damage stands aside" and "A reflected jolt companion keeps its 7";
`.cache/ledger-older-tjd.txt`), and **22** since, three items (2d, "A Link's dropped bomb going off", "Din's Fire's
explosion, as its own signature" and "An item expires from a timer of 1, not 2"; `.cache/ledger-older-bded.txt`), and
**20** since, a throw and a hit the victim's freeze hid, both a throw's shot read on a frame its throw does not fire
(2d, "A throw's shot read only on a frame it fires, the frame read strictly"; `.cache/ledger-older-ftfsd.txt`), and
**19** since, a Mr. Saturn thrown from the hand (2d, "A held item's throw speed, read off the disc";
`.cache/ledger-older-tspd.txt`), and **2** since, the readings of the residue investigation of 28 Oct 2026 (2d and
2e; `.cache/ledger-older-rxd.txt`): two Sheik needle hits the item rules give elsewhere, 20220506T223053 f261 and
20220629T232706 f398 (2d, "Sheik's needles from the body, by the game's record"), both classed item — and **1** since,
f261 answered by the side a needle launches its victim (2d, "A needle its victim's launch rules out";
`.cache/ledger-older-ndvd.txt`), f398 left, exact damage crediting a PK Fire pillar by a figure it no longer carries
(the same section, "Not read, or not covered") — and **0** since, f398 answered by the pillar's own clock, its 3 long
gone at 38 steps (2d, "A PK Fire pillar's figure, by its own clock"; `.cache/ledger-older-pkcd.txt`). Its truth is the record's attacker as `lastHitBy` holds it — the hit the game credited,
`ftColl_8007861C` writing it on every credited hit — not the attack-instance record the scoreable ledger uses.

*The older replays' open hits, listed since (30 Oct 2026).* `scripts/older-residue.mjs` writes the labelled hits no rule
answers beside the errors, as `instance-open-labelled.json`, so the census classes them too; a hit answered as nobody's
(the glass) is neither, as `validate-precision.mjs` counts it. At 2eafd36 (`.cache/older-rchd`,
`.cache/ledger-older-open-rchd.txt`) they are the 82 that the precision harness reports as "left unresolved", 16, 30 and 36
over 0-600, 600-1700 and 3000-5356: item 40, notUnderstood 13, twoHits 11, throw 7, dataGap 7, and one each of holder,
commandGrab, tick1 and noFreeze. Their truth is `lastHitBy`, which is stale wherever nobody dealt the damage, so the
census's class says what the frame looks like, not that a hit was landed. Thirteen broken hits, which have no truth, are
left open beside them (8 over 600-1700, 5 over 3000-5356). *Read since (30 Oct 2026; 2e, "The older replays' open hits,
read"): **57** at b1 (`.cache/older-b1`, `.cache/ledger-older-open-b1.txt`), 12, 24 and 21 over the three ranges —
item 40, notUnderstood 9, dataGap 7, tick1 1 — the 25 answered being every twoHits, throw, holder, commandGrab and
noFreeze hit and four of notUnderstood, none entering; the thirteen broken hits still open.*

Read in the older residue, not built (24 Oct 2026). 20220602T184139 f10119 (noFreeze): a Donkey Kong carrying a Captain
Falcon on his shoulders was hit by his teammate's forward aerial, 5.70, and the Falcon took 3.00 unfrozen, `lastHitBy`
naming the Donkey Kong — the holder transfer, `ftCo_800DE854` (`ftCo_Thrown.c` at 79b13a3) adding the holder's slot-1
throw hitbox's damage as set and booking it to him. The carry (`ThrowFWait`, `ThrowFTurn`, `PlDk.dat` subactions 305,
309, 310) makes no throw hitbox, and the forward throw that lifts into it sets slot 1 to 10 (subaction 247,
`scripts/dump-subaction.mjs`); over every Donkey Kong game (`.cache/debug/cargo-hit.mjs`, 39 hits on a carried fighter)
26 are exactly that 10.00, unfrozen, the record naming the Donkey Kong — three of them with the Donkey Kong unhurt, not
read — and most of the rest a hit of its own on the carried fighter, frozen. f10119's 3 is the slot-1 damage his back,
up and down throws set (subactions 248, 249 and 250, each `throw hitbox slot 1 damage 3` by `scripts/dump-subaction.mjs`,
24 Oct 2026); how a carry entered by the forward throw came to hold it here is not read.

> **Superseded (29 Oct 2026; 2d, "A cargo throw begun as its Donkey Kong is launched").** Two things above are wrong,
> read off the decomp at 79b13a3 and the disc. The carried Falcon, unfrozen, was not hit, so it was not `ftCo_800DE854`,
> which adds the slot to a held fighter's own hit: `ftCo_8008EC90` lets a held fighter not hit go through
> `ftCo_800DCFD4` (`ftCo_CaptureCut.c`), the slot's damage alone, no hitlag, the credit the holder's (2e, "Transfer
> frames"). And the 3 is not one his back, up and down throws (subactions 248-250) wrote: on that frame the Donkey Kong
> pressed A with the stick up and began his up cargo throw, ThrowFHi, whose frame 0 (`PlDk.dat` subaction 317) writes
> slot 1 as 3 over the forward throw's 10 in the input phase, before the frame's hits resolve. The carried Falcon's
> pre-frame records ThrownFHi, and the Donkey Kong's `lastAttackLanded` turned 52 → 59, that throw's move. Answered
> since; `SDS_NO_CARGO_SLOT=1` turns it off.

What moved, and why: two hits on one frame lost 20 to section 2e's launch rule, and the ticks
lost 23 to 8h's offscreen bit, which identified them as the magnifying glass — the guess this
paragraph used to carry, now a finding. The one flinchless error, which section 2 calls "a
single hit rather than a class", is still in the tick class and is not the glass: its fighter
is onscreen on the frame and the one before, and its freeze runs out on the frame (1 → 0),
which is the shape of a phantom hit — ~~a lead for that rule, not checked~~ *checked (15 Oct 2026): an item's tip hit,
a Falco laser's, which the phantom rule did not read; answered since (2d, "An item's tip hit")*. **Command grabs**
lost 21 of their 23 to 8h's holding bit, which names the captor; the two left both froze, so
a hit landed on the captured fighter, which is another shape. And the **transfer frames**
lost ten of their twelve to section 2e's reading of what the transfer is (`Transfer frames:
the credit is the hit's`); the two left are a forward aerial landing different hitboxes on
holder and held, and a damage figure not yet settled. *Both gone since, and the class empty at 23 Oct 2026 (2e, "A thrower hit
before the throw let go" and "A throw's own hitbox, and its release, on the frame its thrower is hit").* The **throws** lost 11 of their 37 to
section 2d's thrown body shot by its own thrower, and 9 more to its throw release staled as
the throw wrote it. And the **ticks** lost 18 of their 33 to 8h's reading that the glass
charges a frozen fighter too. Then 8h's **character byte**, read per frame, took one from two
hits on one frame and one from the throws. The first was a single hit all along: a Zelda's
forward smash, its 1-damage hitbox halved on a fighter mid-throw, filed as two hits because the
thrower froze with the fighter he was throwing (2b's shared freeze), which reads as a second
attacker. The second is a Jigglypuff's forward throw whose launch a Zelda's forward aerial,
read as Sheik's, also fitted. And 2e's reading of reflected projectiles and late Fox lasers
took three from the items: a laser a Samus powershielded back into the Falco who fired it, 2 ×
1.00, and two Fox lasers past their sixteenth frame, 2 × 0.76. And 8h's glass rule, taking the
points the glass's count charges, took 17, every one a point nobody dealt (the record never moved
for them): twelve of the ticks — all the ones on a charge, so the three left are on none — and
five flinchless points on a fighter whose own freeze began on the frame, which had been filed as
a data gap (three), in flight (one) and not understood (one). Two of those five froze landing a
hit of their own on somebody else on that frame (a Fox's up special for 14.00, a Fox's back aerial
for 11.40); on the other three nobody else took damage, and what froze them is not identified.
And 2e's freeze on a two-hit frame, read as the game builds it, took two from the third pass's
guesses (`guessIdle`), each a Fox's Shine landing with a second fighter's larger hit, the Shine
credited and its element setting the freeze (20260708T185639 f2350, 20260803T163756 f2436). And
2b's crouch a hit resolves in took three from two hits on one frame — two errors, a tech and a
RunBrake each giving way to a crouch on the hit's own frame (20250413T191620 f5020, 20260629T223850
f504), and an open hit whose crouch a C-stick smash left (20260805T195944 f515) — and one from not
understood, the same (20250416T212926 f4197). And 2d's laser beam took four from the items and one
from the throws, each a Falco laser whose beam reached its victim beyond the item rule's radius: four
shots (20260805T210936 f5903, 20260806T231426 f999 and f1519, 20260806T231725 f4770) and an up-throw's
two lasers together (20260803T171931 f6786). And 2d's turnip hits took six more from the items, each
a turnip of the fighter credited going 3 → 1 or 4 → 1 — one of them an error, a dropped turnip
(20260629T191232 f5303). And 2d's point-blank shots took three flinchless open hits from the items,
a Fox's Blaster fired with his back to the victim, and an error from the throws, a Falco's down-throw
laser 0.1 units off (20260722T104617 f10196). And 2c's launch read the way the game builds it answered
nine of the seventeen, every one right — the two combines, the grounded spike, the Giant Punch, Rollout,
the Shield Breaker, the needle and down aerial and the Marth up aerial past the reach table by the launch
rule, the Pikachu and Shine by the two-hit launch rule — and took four from two hits on one frame, one
from the throws and one from the guesses. It moved one error in: 20250418T230259 f3134, a throw-class
hit now answered wrongly, a Jigglypuff's down aerial reproducing a launch the Falco's up-throw lasers'
own hitboxes set. 2c's two old launch errors go open instead — f3906 into the holder class, and the
Firefox frame-data gap, f5647, into not understood. And 2e's Kirby star took one from not understood and
one error from the guesses (the freeze had credited the frozen star, 20260810T193609 f10365); and its
transfer on the grab's own frame one from not understood (20260625T201158 f5220) and five open hits from
two hits on one frame, each the holder's striker. And 2d's thrown body switched off by its speed took
one error from not understood (20250420T221846 f4203); and section 2's phantom refreeze the two
flinchless open hits left there (20250421T204010 f4572, 20260711T161929 f7488). And 2e's damage on the
frame the move is on took two from not understood — the two hits the freeze cannot show, now right by
the launch rule (20250413T184933 f3803), and the two Foxes' tie, by exact damage (20260729T160849 f4) —
one error from the guesses (20260625T211228 f2119) and an open hit from the hits with no freeze
(20260730T142652 f518, by the phantom rule); it turned an item-class error open (20260715T160319 f2267),
moved one error into the holder class (20250425T160926 f4378, a Hand Slap's 2 credited with 8.83 on a
fighter mid-throw) and turned one flinchless open hit wrong (20260805T214917 f11031, a phantom's half).
And 2e's pushes the stale table did not see took one error from the guesses: 20260629T230026 f3117, a
Jigglypuff's Pound the table had fresh where it landed at 0.91, so that exact damage fitted another
fighter's move. And 2d's items read one by one took twelve from the items, an error and eleven open hits:
Mr. Game & Watch's sausages (the error, 20260715T162959 f5809, two for 8.00), Kirby's Final Cutter waves,
Link's bomb, five turnips by their face and speed, and two needles for 6.00. And 2d's Samus charge shot and
missile, by their state, took two open hits from the items: a level-1 charge shot vanishing 24 units from its
victim for 3.00 (20260810T202347 f4028), and a super missile reflected back for 18.00 (20250420T151529 f591).
And 2d's item tip hit took two flinchless open hits from the items, a super missile's half (20250420T135401
f6315) and a Sheik Vanish's (20250416T202436 f8720), and the flinchless error from the ticks: a Falco laser's
half, 1.00, landing as the freeze it began ran out (20250420T133604 f8297). And 2d's rolled-back items, cut to
the final copy, took f6051 from not understood — a Falco's afterimage listed twice, its cap counted twice — and
two from the items: a laser the final timeline had lost, read as present (20250425T153941 f3098), and a laser
through a held Jigglypuff that the stale table, short a push, had too fresh (20250425T153941 f3398). And 2d's
Firefox travel took the last of not understood, f5647: the travel's hitbox landing on the frame its Fox was hit,
his state recorded as the damage state and the charge read for him. **Not understood is 0.** And 2d's carry
release took five from the hits with no freeze, each a fighter a Donkey Kong carried taking his release's 10. And
2e's exact tie took seven from two hits on one frame: two fighters' hits of equal knockback, the lower index
credited, as the game's damage log keeps the first. And 2d's turnip bounce took one from the items, a dropped
turnip that bounced off its victim without changing state (20260714T205036 f1755). And 2d's boomerangs took an
error from the items, a Young Link's that exact damage had given a Pikachu (20260708T171814 f7141). And section
2's self-damage took two from the hits with no freeze, a Mr. Game & Watch's Judge 1 hurting him for 12 each time,
which were never hits at all. And section 2's phantom timer took three from the hits with no freeze — the last
flinchless error (20260805T214917 f11031) and two open hits — each a phantom's half landing on its own freeze's count
with a later freeze in between. And four narrow readings took four errors: from the guesses a Dr. Mario's sheet
that vanished when he was hit (2d, a prop with no hitbox; 20260625T194731 f4703), a Ness's signature whose own freeze
was too short for the victim's (2e; 20250425T162559 f1818) and a Marth's forward tilt past the reach table, the one
fresh freeze on its frame (2e; 20250421T204258 f6599); and from the hits with no freeze a Shine's phantom on a held
Jigglypuff that the pairing gave her holder (section 2; 20260803T165148 f5686). And four more took five errors and
two open hits: from the holder class a Peach hit before her forward throw let go, which exact damage had given her
release (2e; 20260629T220158 f1901); from two hits on one frame a turnip beside a Jigglypuff's back aerial (2e;
20260624T192409 f3312) and a Sheik's up tilt halved on a held Donkey Kong (2e; 20250418T223237 f2704); and from the
items two errors and two open hits, each a projectile on a thrown fighter as the throw let go (2d; 20260722T115750
f4913, 20260722T104617 f10197, 20250414T233730 f535, 20260629T192809 f8225). And 2d's throw shot on the frame it is
fired took five open hits from the throws — three Fox and Falco up-throw shots landing on the frame they were fired,
past the throw-laser rule's 30 units, two of them on a bystander, and a shot landing after its Fox was hit out of the
throw — and section 2's phantom half at least 1 took both ticks: two phantoms of hits under 2, landing as exactly 1.00
(20250425T185716 f8358, wrong; 20260810T202347 f8994, open). And 2e's split, reading only the hitboxes out on the
frame, took two open hits from two hits on one frame: two Foxes' up smashes on one Fox, an exact tie (20260809T191128
f1583), and two Foxes' forward aerials on a Sheik on their own hits (20250412T203440 f306). And 2e's stale table,
pushing a shot that lands as its shooter freezes on a shield, took an open hit from the items: a Falco's laser whose
factor the table had a push too fresh (20260805T204047 f10699). And 2e's Green Missile in flight took one from two
hits on one frame, a Luigi's missile landing on a thrown Captain Falcon as the Falcon's body hit him (20260804T171447
f4257); and 2d's item hitboxes, swept over the frame, two from the items, a Fox's Illusion that jumped across a Falco
and a Thunder bolt's hitbox 20 below the bolt (20260629T192809 f4771, 20260629T193435 f2756). And 2e's state a move's
own hit puts its attacker in took one from two hits on one frame, a Jigglypuff's Rollout of 17 beside a Pikachu's
freeze, which Rollout's own hit had shown in a state no lookup gave a hitbox (20260629T193105 f9807). And 2e's split
took two more: a Fox's Shine and a Peach's down smash 0.057 apart in knockback, the larger credited
(20260716T181506 f5906), and two Foxes' Shines whose victim's freeze fit one hit, where the Foxes' own did not
(20260729T160650 f1665). And 2b's freeze its victim's countdown hides took one from the throws, a thrown body on a
Peach frozen from her own hit (20260629T230748 f966), and with 2d's Thunder Jolt by its kind and state an error from
the no-freeze class, a Jigglypuff's hit whose victim's freeze read as a countdown, beside a Jolt that could not
have dealt it (20260715T161309 f14). And 2e's thrown fighter read in the order the game runs a frame took the holder
class's two — a Sheik's back-throw hitbox, which has no knockback, beside a Donkey Kong's (20250425T160926 f4378), and a
Peach's forward-throw 2 beside a Shine (20260626T184639 f3906) — and two from the throws, a Fox's forward-throw 4 under a
Shine and a Peach's 2 under an aerial's other hitbox (20250414T231945 f926, 20260629T215640 f1374). And 2e's knocked-loose
holder took the guessBusy error, a Fox's jab beside a holder named before (20250416T211607 f2216). And the census reads
356 as a throw only for Captain Falcon and Ganondorf, whose dive throw it is: two Samus bomb hits move from the throws to
the items (20260715T154659 f412, 20260715T155526 f1030; at 87bffce they are in the throws' 5). And 2e's throw shot
beam took one of the throws (two Falco up-throw shots, 20250418T230259 f3134), and 2d's bomb explosion three of the items,
both of those and another (20260715T160319 f2267). And 2e's dive caught as its diver is launched took the no-freeze
class's Falcon (20250424T210542 f4749), and 8h's capture halving the command-grab class's last (20260730T162421 f2762).

**The seventeen not understood, read one by one** (10 Oct 2026, at 3e14d42). The census files a hit
here when none of its classes tests for what happened on its frames, so the row says what the
census can name, not what is known. Each of the seventeen was read on its frames — its damage,
freeze and launch reproduced from the disc, the decomp (at 800752f, read through `gh api`) and the
replay — and every one is a specific thing; none is noise. The row stays at 17 until the census
or the rules learn them.

*Mechanisms nothing here modelled — eight:*

- **The knockback velocity combine** (2c, "What the game does to a launch after the formula"):
  20250416T205548 f2006, a Ganondorf forward tilt's 13 on a Jigglypuff 15 frames into tumble from
  an earlier hit, and 20260720T173555 f2645, a Samus forward tilt's 10 on a Falco 25 frames in. The
  recorded launch is the old knockback, decayed once, combined with the new one a component at a
  time — the horizontal parts opposed and added, −1.214922 and 1.307859 to the sixth decimal, the
  vertical the new one's, larger. Given the new launch alone, the launch rule answers both right.
- **A standing victim knocked into the floor below tumble slides along it** (the same subsection;
  8d): 20250428T193715 f1498, a Marth down aerial's 290° spike on a Ganondorf, traded with the
  Ganondorf's forward tilt — the launch, 2.189910, laid along the floor: 0.748995, as recorded.
- **Damage computed as the move runs** (2e, "Damage the hitbox tables do not carry"): Donkey Kong's
  Giant Punch, 10 + 2 a swing, four swings, 18 (20250425T162226 f8166, its launch 2.565 at 45°
  exact); Marth's Shield Breaker held 30 frames, 7 + 5 = 12 (20260804T180438 f2265, 4.932 exact);
  Jigglypuff's Rollout at 4.20 a frame, trunc(3 × 6.20) = 18, with a Fox down aerial's 2.70 on the
  same frame (20250428T190037 f1864: 20.70; the launch 4.4426 against 4.443).
- **Kirby's star** (the same subsection): 20260730T161734 f8378, a Kirby spitting a Luigi into a
  Sheik. The star's hitbox deals the swallowed fighter's `kirby_b_star_damage`, 17 for Luigi on the
  disc; the Luigi took the spit's own 10, and froze 8 carrying the star's hit while Kirby did not.
- **A thrown body is a hitbox while it flies at 2.3 a frame or more** (2d, "What is left in the
  throw class"): 20250420T221846 f4203, a Ganondorf up-throw's Fox landing on a Marth 32 frames after
  the release, still at 2.55, as the Marth's forward aerial caught the Fox — beyond the thrown-body
  rule's 30-frame lookback. The chain's wrong answer was the landed signature's: the Fox's
  `lastAttackLanded` moved on the frame his body landed.

*Mechanisms modelled here, with a precondition the hit fails — six:*

- **A phantom hit landing on a refreeze** (section 2): 20250421T204010 f4572 and 20260711T161929
  f7488 — half a Sheik neutral aerial's 8.73 (4.365) and half a Jigglypuff back aerial's 12, each
  phantom freezing its victim with no damage (4 frames, 5), and the half landing as that freeze ran
  out — on the very frame the victim's own resumed attack landed and froze them again.
  `resolveViaPhantomHit` asks for the freeze to end at 0 there.
- **A holder transfer on the grab's own frame** (2e, "Transfer frames"): 20260625T201158 f5220, a
  Captain Falcon's grab catching a Samus as a Jigglypuff down aerial hit him for 1.82 — half of it
  and the grab's 2, 2.91, and her launch the grab's slot-1 hitbox (angle 0, base 70, growth 50:
  2.4708, exact). `resolveViaTransferFrame` asks for the victim held on the frame before.
- **Two hits the freeze cannot show** (2e, "The freeze on a two-hit frame"): 20250413T184933 f3803,
  a Fox's late neutral aerial's 9.00 and a Pikachu down smash's 1.68, 10.680000 — the Pikachu
  credited, its 170° box predicting the launch to the sixth decimal (2.362504 against 2.362503), the
  freeze 9's 6 × 1.5, which one electric hit of 10 also gives, both attackers hurt on the frame; and
  20250424T205619 f11852, a needle's 2.73 and a Fox down aerial's 3.00, freezing 4 as one hit of
  5.73 would. No single move deals either sum; only the damage says two hits. *f3803 answered since*
  (2e, "The damage on the frame the move is on"): the Fox's frame has only its 9 out, which cannot reach
  10.68, and the launch rule credits the Pikachu.
- **Two hits, told apart by the launch's direction** (the same subsection): 20260708T175609 f3398, a
  Pikachu down smash's 1.82 and a Fox's Shine, 5.00. The split finds two box choices crediting two
  players, and the two-hit launch rule fits both inside its 3% — 2.314 against the Shine's 2.262 —
  where the recorded vector, (2.28, 0.40), is the Pikachu's 170° box and not the Shine's flat one.

*Limits of the data or of a rule — three:*

- 20260729T160849 f4: two Foxes in neutral aerial, one on its frame 6 (12) and one on frame 31 (9).
  `framedata-disc.json` gives each hitbox its own window, but every damage lookup is move-wide, so
  both offer 12 and tie; with the late one out, exact damage answers. *Answered that way since* (2e,
  "The damage on the frame the move is on").
- 20260713T144717 f4632: a Marth up aerial, exact in damage, freeze and launch, 32.9 units from its
  victim against `move-reach.json`'s 31.0, the farthest it has been seen to connect elsewhere. That
  the victim's down-aerial legs reach below his position is a guess.
- 20260805T201522 f6051: a Jigglypuff forward aerial, exact in all three, credited instead to the
  Falco whose Phantasm afterimage (item 57, its steady state a signature) stood 17.8 units off — the
  same aerial had knocked him out of the Phantasm the frame before. The item-signature rule runs
  ahead of the three rules that answer it right. *Read since (15 Oct 2026): the afterimage carries the
  Phantasm's hitbox (7, 4.16 units, read off the disc), but it was listed twice — a rollback copy beside the
  final one — so the rule's cap, summed over the list, counted 14 against the 8.60. Answered since (2d, "A
  rolled-back frame's items").*

**The plan.**

1. **Phase 0, the ledger** — done, above. Re-run it on every arm that ships.
2. **Phase 1, the data decision** — done (8h). *Defender in hitlag* agrees with the percent
   on 99.86% of fresh freezes and cannot mark a fighter hit and hitting at once, so it does
   not justify re-parsing every replay. *Is offscreen* does bear on the ledger, and the user
   chose to read it: a lean scan of each replay (`src/replayFlags.mjs`) made a re-parse
   unnecessary, and the glass now reads the game's own bit (8h's note).
3. **Phase 2, mechanisms, one per commit, in the ledger's order** — errors before open hits,
   wrong answers being worse than none: two hits on one frame (which also settles the
   ceiling, section 2e) — *done, but the ceiling not yet re-measured*; the 1.00 ticks (cheap
   to identify, a fifth of the residue) — *the glass part done, 8h*; command grabs — *done,
   8h*; the transfer frames still failing — *done, 2e, two left*; items and throws; the third pass's
   two error shapes; then whatever is left in *not understood*. Each by the method of
   section 2e: read the decomp and the disc, model it behind a switch, a subset, then the
   whole collection and replays 1-600, every changed hit checked on its frames, recorded
   here and in the code in the same commit, and the ledger re-run.
4. **Rules.** One experiment open at a time. A change that trades errors without
   explaining them is never made the default — it goes to the user, as the ceiling did.
   Publication work (the privacy audit of the scripts, licences, a README) is a separate
   track and never rides in a mechanism's commit.
5. **Outside the ledger: the character byte** (8h). Zelda and Sheik transform, and the
   resolver takes each player's character once, from the settings: 1,197 labelled hits were
   dealt by a player who was not the character the settings name, each weighed against the
   other character's frame data — though only one error and three open hits sit on a frame
   where somebody is transformed. ~~No rule reads the byte yet.~~ *Done, 3 Oct 2026:* the
   resolver and the stale queue read it per frame (8h, "Read per frame — shipped").
6. **Reflected projectiles, and a Fox laser's late damage** (2e, "Reflected projectiles"):
   read off the disc and in the decomp, and 137 of the 138 reflected hits it can predict
   reproduced exactly; ~~not built~~ *built and shipped, 4 Oct 2026: labelled 197,399 / 39, 96
   open, flinchless 3,470 / 1, 24 open (2e, "Read the game's way — shipped").*
7. **The glass's point on a hit's frame** (8h, "The glass's count, read"): the glass charges on
   a count the stage's camera bounds start, read off the disc and predicted to the frame on
   99.7% of its points over the whole collection; 15 hits land on a charge, 2e's 3.43 among
   them and one of them open. ~~Not built.~~ *Built and shipped, 5 Oct 2026 (8h, "Taken off a
   hit's damage — shipped"): no scored outcome changes; the older replays past 600 gain a right
   answer and lose an error.* And the glass rule takes the points the count charges (8h, "The
   glass rule takes the count's points — shipped", 9 Oct 2026): 17 open hits and 2 credits for a
   point nobody dealt leave the scored populations, no error changes.
8. **The freeze on a two-hit frame** (2e, "The freeze on a two-hit frame"): the game takes the
   freeze's damage from the largest hit and its electric multiplier from the hit it credits, and
   truncates the float each hit lands. *Built and shipped, 9 Oct 2026*: six errors fixed and four
   open hits answered across the three populations, none broken. Left open by it: ~~the crouch read
   off the frame before, wrong both ways (380 of 2,360 crouching then froze in full; 463 not
   crouching froze two thirds)~~ *read off the hit's own frame since, item 9*; 34 frames with an electric-length freeze and no electric candidate
   on the scoreable replays; and the band where one staled hit just under a whole number and two
   hits freeze the same, which only the candidates' exact floats can tell apart.
9. **The crouch a hit resolves in** (2b, "The crouch a hit resolves in"): the freeze's and the
   knockback's crouch cut read the same two states when the hit resolves, set on the hit's own frame
   from its inputs, which the replay records. *Built and shipped, 9 Oct 2026*: three errors fixed and
   three open hits answered across the three populations, none broken, among them the two-hit launch
   rule's one error since it was built. Left open by it: the crouch entered once a landing's, an
   attack's or hitstun's interrupt has opened (landing crouched on 62 of 590 with the stick down), a
   platform drop out of Squat, and a smash off a C-stick pushed a frame early. Found beside it and not
   modelled: `ftCo_Damage_CalcKnockback` also multiplies the knockback of a victim **charging a smash**
   by `kb_smashcharge_mul`, 1.2 on the disc, which no rule here reads. No residue hit turns on it: of
   the ledger's 137, three victims were in a smash state the frame before, and on each the animation
   counter ran through the frames before the hit — not charging, by the held counter
   `smashChargeMultiplier` reads an attacker's charge off.
10. **A laser's beam** (2d, "A laser's beam"): a laser's hitboxes trail its recorded position along
   a model that stretches as it flies — 19.5 units back for Fox's and 28.1 for Falco's, read off the
   disc — where the item rule had a 23-unit radius. *Built and shipped, 9 Oct 2026*: twelve open hits
   answered across the three populations, one error left open instead, none broken. Left open by it:
   a throw laser's larger hitboxes (one up-throw laser 11.6 units beside its victim), and the item
   lists' rollback copies, which can keep an item the final timeline lost (one Falco laser). *Cut to the final
   copy since, and that laser answered (2d, "A rolled-back frame's items", 15 Oct 2026).*
11. **A turnip's hit** (2d, "A turnip's hit"): two more of a turnip's state changes, a dropped one's
   and a re-held one's, read in the decomp. *Built and shipped, 10 Oct 2026*: two errors fixed and 21
   open hits answered across the three populations, none broken. Left open by it: thrown turnips
   that hit high, beyond 20 units of the feet (eight, one of them another fighter's). That one is a
   1.82 hit beside a bouncing turnip, ~~less than a turnip deals~~ *within what one deals — a 2-damage face thrown
   slowly deals 1.6 plus 3 times its speed (2d, "The items, read one by one")*; but a damage floor from the turnip
   range here (~~6% to 8.2% before staling~~ *6 to 8.2, `PROJECTILE_RANGES`, a narrow band of what a turnip
   deals — its face's 2, 6, 12 or 30 plus 3 times its speed less 0.4 — and nothing stales a thrown turnip, its
   move id 1: superseded 12 Oct 2026 by 2d, "The items, read one by one"*) would refuse a right one too, a turnip
   the record credits with 2.47 (20250425T161240 f3781) — not understood, so not built. *f3781 answered since,
   by its face and speed (2d, "The items, read one by one").*
12. **A shot fired point-blank** (2d, "A shot fired point-blank"): under 8 units, shooter and victim
   overlap and the firing branch's facing check says nothing. *Built and shipped, 10 Oct 2026*: three
   open flinchless hits answered and one error fixed, none broken. Seen beside it and not built on:
   throw lasers and Samus's bombs land behind their owner at any range, which the facing check
   refuses and the throw-laser rule answers.
13. **The seventeen, and the launch** (10 Oct 2026; the ledger's "The seventeen not understood, read
   one by one", 2c's "What the game does to a launch after the formula", 2e's "Damage the hitbox
   tables do not carry"). Every one of the ledger's not-understood hits is named: eight mechanisms
   nothing here modelled, six modelled ones whose preconditions they fail, three limits of the data
   or a rule. Two of them led into the launch channel, where what the game does after the formula —
   the combine, the slide, the bounce, the jab reset, air, traction, the smash charge's whole-number
   `d` — reproduces 99.82% of 159,439 readable launches to float precision, against 87.31% for the
   formula alone. *Read and measured, not built.* The next step is the launch rules reading the
   launch that way, behind a switch, netted over the whole collection like any other change.
   *Built behind a switch since (10 Oct 2026), not yet measured:* `SDS_EXPERIMENTS=launch-model`
   (the model at the channel's 3%) and `launch-model-exact` (at float precision) route
   `launchFits` and the two-hit launch rule through `launchModelFits` in `src/resolveAttacker.mjs`
   (`recordedLaunchSpeeds` and `combinedLaunchRange` in `src/knockback.mjs`; traction in
   `src/data/ground-friction.json`, read by `scripts/read-fighter-attributes.mjs`). Default unchanged.
   *Measured and made the default since* (2c, "Shipped since"): labelled 197,415 / 33, 77 open → 197,429 /
   31, 65 open; replays 1-600 92,232 / 20 → 92,236 / 18; the older replays 145 errors → 130, none new.
14. **Kirby's star, and the transfer on the grab's own frame** (10 Oct 2026; 2e, "Damage the hitbox tables
   do not carry" and "Transfer frames"). Two of the seventeen's mechanisms, each probed, measured and
   shipped on its own: a spat star's hit credited to the Kirby (two hits, one of them an error), and a
   holder hit on the frame their grab connects (six open hits, twelve more on the older replays, one error
   there). Labelled 197,429 / 31, 65 open → **197,437 / 30, 58 open**, no answer anywhere turned wrong.
   Counted first and not built: the computed specials' damage in the damage tests — the chain already
   answers 502 of their 505 hits right.
15. **The thrown body's speed, and a phantom landing on a refreeze** (10 Oct 2026; 2d, "What is left in the
   throw class", and section 2, "Still open"). The thrower walk goes past 30 frames while the flyer is at
   2.3 or more (`x1C8`), five errors fixed across the populations and none made; and the phantom rule
   lets the freeze run out into the victim's own attack's freeze, two flinchless hits answered and
   nothing else changed. Labelled **197,438 / 29, 58 open**, flinchless **3,475 / 1, 9 open**. The ledger's
   not-understood row is down to four: two two-hit frames (20250413T184933 f3803), two Foxes' neutral
   aerials only per-hitbox timing separates (20260729T160849 f4), Fox's Firefox frame-data gap
   (20260803T164917 f5647), and item 57's steady-state signature (20260805T201522 f6051) — *the afterimage
   listed twice by a rollback copy, it turned out; answered since (2d, 15 Oct 2026)*.
   Counted for the next step and not built: per-hitbox damage windows in move timing and exact damage
   (`framedata-disc.json` gives each window its damage; the lookups are move-wide). Of the twelve
   labelled errors those two rules make, it would withdraw two — a Fox's late neutral aerial (live 9)
   against 10.68 (f3803) and a Luigi's aerial Super Jump Punch past its 20 (live 1) against 4.04
   (20260715T160319 f2267), both to open — and break the two Foxes' tie (f4); the other ten it leaves.
   Worth measuring only with the windows' frame alignment checked, since 2e found some of the disc's
   script windows a frame off. *Checked, measured and shipped since: item 16. f3803 went right, by the
   launch rule, rather than open.*
16. **The damage on the frame the move is on** (10 Oct 2026; 2e, "The damage on the frame the move is
   on"). Every damage test reads the windows out on the attacker's counter, which line up with the
   replays frame for frame (143,421 of 143,451 hits, no offset), and a frozen fighter's counter is held
   where it stands. Twenty-three errors fixed or left open across the populations and five answers made
   worse, each a hit that is not one full hit of the window out. Labelled **197,441 / 27, 57 open**,
   flinchless **3,475 / 2, 8 open**, replays 1-600 92,244 / 13, the older replays 110 errors from 127.
   Not understood is down to two: the Firefox frame-data gap (20260803T164917 f5647; *answered since, 2d, 15 Oct
   2026*) and item 57's
   steady-state signature (20260805T201522 f6051) — *since, the afterimage listed twice by a rollback copy;
   answered (2d, 15 Oct 2026)*. Found beside it and not built: phantom halves landing
   where the phantom rule does not look — mid-freeze (*read since: on their own freeze's count, a later freeze
   in between; section 2, 20 Oct 2026*), and as a freeze begun by a real hit runs out (two of
   the five); two halves of a window with a launch whose halving is not identified (20221223T163822
   f6831, 20221213T224746 f9322); the stale simulator a step off on twelve hits whose window fits
   (Sheik's down smash, Fox's up smash); Sheik's chain window, which the animation length closes two
   frames before its hits; and the hit-frame tests' own one-frame projection, which a frozen fighter's
   counter does not follow.
17. **The stale table's missing pushes** (11 Oct 2026; 2e, "Pushes the stale table did not see"). With a
   hit's hitbox known from the window out, its damage says what the stale factor was, and the rebuilt
   table was right on 98.87% of 86,953 hits. Its misses traced to seven things the game does and it did
   not — a phantom's push, a second hit's, Donkey Kong's cargo throws, each Dancing Blade swing, a laser
   that freezes its victim on the frame it is fired, a captured fighter's release, and an attacker
   knocked into a damage state for no damage as their hit lands — each read in the decomp; with them,
   99.38%. Shield hits do not push, confirmed. Labelled **197,442 / 26, 57 open**, one error fixed
   (20260629T230026 f3117) and four open hits answered on the replays before 3.16, nothing made worse;
   exact damage answers 836 more labelled hits, every one right before by a later rule.
18. **The items, read one by one** (11 Oct 2026; 2d, "The items, read one by one"). The ledger's largest
   class, read hit by hit: six more item kinds' and changes' signatures, measured; a turnip's damage exactly —
   its face the replay's (Item Update byte 0x27, which the frame cache now keeps), the face's damage, the
   thrown item's speed term and the turnip's fall read off the disc, 503 of 506 thrown turnips' hits exact;
   and several needles landing on one frame. Labelled **197,454 / 25, 46 open**, an error fixed and eleven
   open hits answered there, 28 open hits more on the replays before 3.16, nothing made worse. The ledger 93
   → 81, the items 34 → 22.
19. **Samus's charge shot and missile, by their state** (12 Oct 2026; 2d, "Samus's charge shot and missile, by
   their state"). Each item state's hitboxes read off the disc (`scripts/read-item-scripts.mjs`): a charge shot's
   eight levels, 3 to 25, and a missile's two kinds, 5 and 12, which the replay's state and `missileType` name.
   Exact damage reads them in place of a range and an either-figure. Labelled **197,456 / 25, 44 open**, two open
   hits answered, 290 right answers moved to exact damage, nothing made worse anywhere. The ledger 81 → 79,
   the items 22 → 20.
20. **Samus's three, read on their frames** (15 Oct 2026; 2d, "Samus's charge shot and missile, by their
   state"). f2267 is two sources — a bomb's explosion hitting a victim its touch had just hit, which the
   decomp allows and replays 1700-3000 show 120 times (`scripts/probe-samus-bombs.mjs`), and a Luigi's 1-damage
   coin; f6315 is an item's tip hit, half the whole number of a staled super missile landing as the freeze
   runs out; f777 is not understood. Leads, neither built nor netted: the phantom rule reading an item's tip
   hit, and the two-source split on f2267. Not identified: a bomb's touch dealing exactly half, 11 times.
   *Both read since (28 Oct 2026): a bomb's bounce re-makes its hitbox at 0.6 of its damage, a whole number (2d).*
21. **An item's tip hit** (15 Oct 2026; 2d, "An item's tip hit, landing as the freeze runs out"). Half the whole
   number of an item's staled damage, logged and landing as the freeze runs out (`ftColl_80077C60`), read the
   way `resolveViaPhantomHit` reads a fighter's. Flinchless **3,478 / 1, 6 open**: two open hits answered and
   section 2's flinchless error fixed, a Falco laser's half; one open hit more on each of the two older ranges;
   nothing made worse anywhere. The ledger 79 → 76. f2267's two-source split, the other lead, read and left:
   the freeze does not speak there.
22. **A rolled-back frame's items** (15 Oct 2026; 2d, "A rolled-back frame's items: the final copy only"). A
   rollback records a frame again, and its item list kept every copy's items: 794,783 frames on the scoreable
   replays named an item twice. Cut to the final copy, read off the raw stream, in the cache and in production.
   Labelled **197,459 / 23, 43 open**: two errors fixed — the ledger's not-understood f6051 among them — and an
   open hit answered; two needle answers that were one needle counted twice are open; the stale table's
   agreement four hits lower, 99.38% either way, its five more Falco misses not read. The ledger 76 → 73, not
   understood 2 → 1.
23. **A Firefox's travel, landing as its fighter is hit** (15 Oct 2026; 2d). The charge becomes the travel after
   its 42 frames, 2,856 times over replays 1700-2300; hit on that frame, the fighter is recorded in the damage state, and
   exact damage now reads the travel for them. Labelled **197,460 / 23, 42 open**, f5647 answered; two open hits
   more on replays 1-600 and three on 3000-5356, and an error left open there; nothing made worse. The ledger
   73 → 72: **not understood is 0**.
24. **A Donkey Kong's carry, released** (15 Oct 2026; 2d). The carried fighter takes the forward throw's release
   hitbox, 10, with no hitlag as the carry ends (`ftCo_Shouldered.c`), the grab release's mechanism for a carry.
   Labelled **197,465 / 22, 38 open**: an error fixed and four open hits answered; seventeen open hits and an error
   more on the older replays; nothing made worse. The ledger 72 → 67.
25. **An exact knockback tie goes to the lower index** (15 Oct 2026; 2e). The game keeps the first of equal
   knockbacks in its damage log (`ftColl_8007A06C`), and the record credited the lower index on 7 of 7 exact ties.
   Labelled **197,472 / 22, 31 open**, seven open hits answered; eleven and an error more on the older replays;
   a near tie stays declined, the larger knockback winning it. The ledger 67 → 60.
26. **A turnip that bounces without changing state** (16 Oct 2026; 2d). Its velocity turns instead; its exact damage
   fits one of 302 such turnips, the record's. Labelled **197,473 / 22, 30 open**; four open hits and an error more
   on 3000-5356; nothing made worse. The ledger 60 → 59.
27. **A Link's or Young Link's boomerang, by its state** (16 Oct 2026; 2d). Each state's hitbox read off the disc,
   the outbound one a thrown item's — its speed term and deceleration off the disc too. Labelled **197,474 / 21, 30
   open**, an error fixed; thirteen open hits and an error more on the older replays; nothing scored made worse.
   The ledger 59 → 58.
28. **A fighter's own move hurting them** (20 Oct 2026; section 2, "A fighter's own move hurting them"). A script
   command (`ftAction_80072BF4`) damages the fighter running it, with no hit; read off the disc for every fighter.
   Two open flinchless hits were a Game & Watch's Judge 1, scored against a stale record; now no hit, the
   fighter's own. Flinchless **3,478 / 1, 4 open**; nothing else changed. The ledger 58 → 56.
29. **A phantom's half lands on its own count** (20 Oct 2026; section 2). Where a later freeze outruns a phantom's,
   its half lands partway through the new one, on the first freeze's own count — 20 times over the scoreable
   replays, the record naming the phantom's attacker on 16. Flinchless **3,481 / 0, 2 open**: the last flinchless
   error fixed and two open hits answered, the rejected countdown-wide fix's hit among them; nothing made worse.
   The ledger 56 → 53.
30. **Mario's cape and Dr. Mario's sheet are props** (20 Oct 2026; 2d). The items carry no hitbox, read off the disc;
   the damage is the fighter's own, on frames 12-14 of the Super Sheet, and the item vanishes when its owner is hit.
   A vanished sheet had taken a Captain Falcon's tilt (20260625T194731 f4703). Fixed, and one open hit answered over
   replays 1-600.
31. **A signature whose owner froze for a smaller hit** (20 Oct 2026; 2e). The one signature on the frame stands
   down where its owner's own fresh freeze is too short for the victim's (20250425T162559 f1818).
32. **The one fresh freeze, past the reach table** (20 Oct 2026; 2e). The one fighter frozen afresh and unhurt, with
   nothing else on the frame to have frozen them, is the attacker — 198 of 198 past the reach the rules allow, by
   probe before it was built — answered past reach only (20250421T204258 f6599, and an open hit over replays 1-600).
33. **A phantom on a held fighter** (20 Oct 2026; section 2). The phantom rules asked in the held branch, before the
   pairing that gave a held fighter's phantom half to the holder (20260803T165148 f5686).
   Together, labelled **197,478 / 17, 30 open**; nothing anywhere made worse. The ledger 53 → 49.
34. **A thrower hit before the throw let go** (20 Oct 2026; 2e). A throw lets go on the frame its script's
   command 20 says, read off the disc for every throw; hit before then, its victim is let go by the hit, not the
   throw, and takes no release (20260629T220158 f1901). One answer changed anywhere, that one.
35. **The item signature on a two-hit frame** (20 Oct 2026; 2e). Where the freeze shows two hits and another
   fighter's hitbox landed, the two-hit rules are asked first (20260624T192409 f3312, and two older errors).
36. **A held fighter's exact half of another's hit** (20 Oct 2026; 2e). One hitbox on both, halved on the held one,
   its owner frozen for the other's hit — 116 of 116 by probe (20250418T223237 f2704).
37. **A projectile on a thrown fighter as the throw lets go** (20 Oct 2026; 2d). The release and the projectile
   together, exactly, the credit the projectile's (20260722T115750 f4913, 20260722T104617 f10197, and two open hits;
   ten more over the older replays).
   Together, labelled **197,485 / 12, 28 open**; nothing anywhere made worse. The ledger 49 → 42.
38. **A throw's shot on the frame it is fired** (20 Oct 2026; 2d). Fox's and Falco's throws fire on the frames
   their scripts' command 24 says, read off the disc, a shot at the Blaster's shot speed, 7 and 5 a frame on the disc;
   on those frames the shot's first-frame travel is added to the throw-laser rule's reach, and a shot already out is
   its thrower's after they are hit out of the throw. Five open hits answered, seven more over the older replays.
39. **A phantom's half is at least 1** (20 Oct 2026; section 2). `ftColl_80076ED8` floors it, so a phantom of a hit
   under 2 lands as exactly 1.00 (20250425T185716 f8358, 20260810T202347 f8994).
   Together, labelled **197,492 / 11, 22 open**; nothing anywhere made worse. The ledger 42 → 35.
40. **The split reads the hitboxes out on the frame** (20 Oct 2026; 2e). The two-source split took every hitbox of
   a move, so a late hitbox, charged, could pair with a clean one and cloud an exact tie; it now reads each
   attacker's hitboxes by their windows at their counter. Two open hits answered, one more over the older replays,
   nothing else changed. Labelled **197,494 / 11, 20 open**. The ledger 35 → 33.
41. **A shot landing as its shooter freezes on a shield** (20 Oct 2026; 2e). The stale table read a frozen
   attacker as a melee hit; a shield hit pushes nothing, so where a shooter froze on a shield as their shot landed
   out of reach, the push is the shot's. One open hit answered, every Blaster factor after it in that game right.
   Labelled **197,495 / 11, 19 open**. The ledger 33 → 32.
42. **Luigi's Green Missile in flight** (21 Oct 2026; 2e). The flight state carries the launch's hitbox through
   `Ft_MF_SkipHit`, and no lookup gave it one, so a missile landing as Luigi was hit on the same frame had none to
   read. Four open hits answered, every one the record's; eighteen right answers moved to move timing and exact
   damage, the same player. Labelled **197,496 / 11, 18 open**. The ledger 32 → 31.
43. **An item's own hitbox, swept over the frame** (21 Oct 2026; 2d). An item's hitbox is a capsule from where it
   was to where it is, so an Illusion that jumps 47 units hits along the way; a Thunder bolt's one hitbox sits 20
   below the bolt, 10 damage on the disc. Read for the Thunder bolt, the Illusion and the Phantasm: ten open hits
   answered, every one the record's. Swept with the catch-all radius instead, it made two errors, and was deleted.
   Labelled **197,498 / 11, 16 open**. The ledger 31 → 29.
44. **The state a move's own hit puts its attacker in** (21 Oct 2026; 2e). Rollout's hit takes Jigglypuff into
   `SpecialNHit`, and the Green Missile's takes Luigi into `SpecialAirSEnd`, on the hit's own frame, so an unhurt
   attacker shows a state with no hitbox: 938 Rollout hits do. That state now carries the hitbox that hit. Seven open
   hits answered and an error fixed, every one the record's. Labelled **197,499 / 11, 15 open**. The ledger 29 → 28.
45. **Bowser's Fire Breath** (21 Oct 2026; 2d). A new attack instance after the first flame of every twelve, not
   every loop — the decomp's, and the replay's own instance record shows it — and several flames on one frame read
   in exact damage, each its 2 off the disc. One open hit answered over the older replays; f7432 stays open, the
   table naming the wrong flames of a dozen.
46. **A near knockback tie goes to the larger** (21 Oct 2026; 2e). The game's comparison is strict, and the split
   had left any two within 0.5 open. Four open hits answered, every one the record's, and nothing else changed.
   Labelled **197,500 / 11, 14 open**. The ledger 28 → 27.
47. **The split asked where the attackers' own freezes show two hits** (21 Oct 2026; 2e). Two electric Shines
   freeze their victim as long as one plain hit of their sum does, so the victim's freeze could not show them; each
   Fox's own freeze, shorter than a hit of the sum gives, does. Three open hits answered, nothing else changed.
   Labelled **197,501 / 11, 13 open**. The ledger 27 → 26.
48. **A hit's freeze its victim's countdown hides** (22 Oct 2026; 2b). A hit overwrites its victim's hitlag, so a
   fighter already frozen who is hit for a freeze one below what they had left reads as a countdown. Read in the
   thrown body's and the freeze's rules: five open hits answered, every one the record's. Labelled **197,502 / 11,
   12 open**. The ledger 26 → 25.
49. **Pikachu's Thunder Jolt by its kind and state** (22 Oct 2026; 2d). Off the disc and the replays: the jolt his
   grounded special fires deals 10 falling and 7 running along the floor, the second its companion's; SSBWiki's 7
   and 10 for both kinds had let a running jolt fit 9.00. An error fixed. Labelled **197,503 / 10, 12 open**. The
   ledger 25 → 24.
50. **A boomerang flying home** (22 Oct 2026; 2d). Its third state, read off the disc — Link's 3, Young Link's 2 —
   for exact damage, and the projectile rule turning down one that cannot deal the hit. Over the replays scored
   against `lastHitBy`, two errors fixed and eight open hits answered; the scoreable figures unchanged.
51. **A grab caught as its grabber is launched** (22 Oct 2026; 2e). A grab that catches on the frame its grabber is
   hit lets its catch go at once, with the grab's transfer and the grabber's credit, and no freeze — the replay never
   shows the catch. 335 of 339 such frames name the grabber. Over the replays scored against `lastHitBy`, 19 errors
   fixed and 54 open hits answered; the scoreable replays' harness does not score these hits.
52. **A cape's launch** (22 Oct 2026; 2c). A hit with the cape element turns its victim around and launches them at a
   fixed speed along the hitbox's angle — 2.0 in the air, 2.25 laid along the floor, ftCommonData `x64C` and `x650` off
   the disc (`ftCo_800C3598`) — not by the formula: 551 hits at exactly those speeds and 25 more combined with the
   last launch. Read by the launch model; on its own it changes no answer.
53. **The launch overruling move timing** (22 Oct 2026; "The same shape on `move-timing`"). Where move timing's pick
   cannot have produced the launch, exactly one other fighter's move can, and that fighter froze afresh on the frame —
   17 of them a fighter hit by a third as their own hit landed. 19 errors fixed over the older replays, nothing
   broken.
54. **Young Link's bomb** (22 Oct 2026; 2d). Its explosion makes a hitbox of 2 three times, three frames apart, read off
   the disc: a figure for its state 5 only. Four errors fixed and 28 open hits answered over the older replays.
55. **A holder's own pummel, by its freeze** (22 Oct 2026; 2e, "Transfer frames"). The pummel reading asks the
   victim's freeze to be the pummel's: two errors fixed.
56. **A Fox laser freezes nobody** (22 Oct 2026; 2d). Measured over 21,727 lone hits; so one landing on a thrown fighter
   as the throw lets go is read with no freeze: two errors fixed.
57. **The release's holder, by the game's bit** (22 Oct 2026; 2e). A fighter reaching for a grab holds nobody: the grab
   release takes the nearest fighter the game says is holding. Three errors fixed and an open hit answered over the
   older replays.
58. **Nana's own throws and hits** (22 Oct 2026; 2e). The throw rule asks Nana's state as well as Popo's, and move
   timing counts her hit frame where she froze afresh. Three errors fixed over the older replays.
59. **Nana as a flying body's thrower** (22 Oct 2026; 2e, "Nana's own throws and hits"). `throwerOf` asks her state
   too: an error fixed and two open hits answered.
60. **Mewtwo's Shadow Ball, by its state** (22 Oct 2026; 2d). Launched, it plays its charge's state, each with a hitbox
   read off the disc — 3, 5, 8, 11, 14, 17, 20, 25 — as Samus's charge shot does. Two errors fixed.
61. **The overrule where move timing's pick gets no launch verdict** (22 Oct 2026; "The same shape on
   `move-timing`"). Two errors fixed, nothing broken.
62. **The Ice Climbers' Ice Shot, by its speed** (22 Oct 2026; 2d). A block deals the 5 it was made with, or 3 and its
   speed's whole number, as its physics sets it. An error fixed and an open hit answered.
63. **A needle beside a fighter frozen for the damage** (22 Oct 2026; 2d). The needle rule stands aside where another
   fighter, in an attack, froze afresh and unhurt beside the victim for exactly what the damage freezes its lander.
   Labelled **197,504 / 9, 12 open**; the ledger 24 → 23, its command-grab error gone; two errors fixed over the older
   replays.
64. **Exact damage reading Nana's moves** (22 Oct 2026; 2e, "Nana's own throws and hits"). An error fixed over the
   older replays.
65. **A thrown fighter on the frame their thrower is hit, read in the order the game runs it** (23 Oct 2026; 2e, "A
   throw's own hitbox, and its release, on the frame its thrower is hit"). The script and the release run before any
   hit, the credit is the largest knockback in the log, and the transfer adds damage and no credit: the throw's own
   hitbox, the release and a hit, nothing transferred as it lets go, a hidden freeze. Labelled **197,508 / 7, 10 open**;
   the ledger 23 → 19, its holder class empty; seven errors fixed and four open hits answered over the older replays.
   And the release frames re-read with the scripts' loops walked — three throws' wrong, no answer changed.
66. **A throw's own hitbox counted once, and the release with its thrower unhurt** (23 Oct 2026; 2e, "A throw's own
   hitbox, and its release", read since). Two errors fixed over the older replays.
67. **A thrown body's own hitbox, read off the disc** (23 Oct 2026; 2e). Every DamageFly script makes a 6, kept only on
   a fighter being thrown; read first where the flyer books it, and a body's thrower the nearer of two throwing at once.
   Five errors fixed and an open hit answered over the replays scored against `lastHitBy`.
68. **The thrown body with its thrower's own hitbox** (23 Oct 2026; 2e, "A thrown body's own hitbox"). An error fixed.
69. **A holder knocked into a damage state unhurt, never named** (23 Oct 2026; 2e). Labelled **197,509 / 6, 10 open**;
   an error fixed over the older replays and one turned open.
70. **The own pummel with a striker's half** (23 Oct 2026; 2e, the transfer frames' own pummel). An error fixed and two
   open hits answered over the older replays.
71. **A throw shot's beam, by its own hitboxes** (23 Oct 2026; 2e, "A throw's shots are electric, and wide").
   Labelled **197,510 / 5, 10 open**, the throw class's f3134 fixed.
72. **A Samus bomb's explosion over the 18 frames its hitbox is out** (23 Oct 2026; 2d). Labelled **197,513 / 4, 8
   open**; and the census reads 356 as a throw only for Captain Falcon and Ganondorf.
73. **A dive caught as its diver is launched** (23 Oct 2026; 2e, "A grab caught as its grabber is launched"). The
   dive's own slot-1 6, read off the disc. An open hit answered.
74. **A command grab's captured fighter takes hits halved** (23 Oct 2026; 8h, "The holding bit, read: command grabs").
   Labelled **197,515 / 4, 6 open**.
75. **A shot as the second of two hits on one frame, pushed; a needle off the body, by the game's record** (23 Oct 2026;
   2e and 2d). The stale table pushes a shot its shooter's `lastAttackLanded` says landed beside a hit the record names
   another for, and the needle rule reads a needle off the victim's body where its owner's record turned to it. An error
   fixed (f5570) and an open hit answered (f2493); labelled **197,517 / 3, 5 open**. And read beside them: a full hit
   cancels a phantom's half (section 2), and `lastAttackLanded` moves only where the attacker's last victim allows it
   (2e).
76. **Projectiles in the split, a thrown body's tip, and Sheik's chain carried** (23 Oct 2026; 2e, the thrown body's
   tip, and 2d). An error fixed (f4959), two open hits answered (f6152, f10193) and the flinchless f9387; labelled
   **197,520 / 2, 3 open**, flinchless **3,482 / 0, 1 open**. And read beside them: the Beam Sword's 4.84 reproduced
   (2d, f4328) — *built since: item 77*.
77. **A thrown Beam Sword, and a flame's hitbox life** (23 Oct 2026; 2d). Two open hits answered (f4328, f7432), and two
   more over replays 3000-5356; labelled **197,522 / 2, 1 open**. And measured and not built: the reach table rebuilt
   on five times the replays, which reaches none of the ledger's three far hits, and a lying fighter's reach, no
   longer than a standing one's.
78. **A Fox's throw shots on a bystander and on a release** (23 Oct 2026; 2e), and the older replays' residue listed
   (`scripts/older-residue.mjs`, What remains). Two of its errors fixed (f6619, f383) and an open hit answered over the
   older replays; the residue 33 → 31; the scoreable figures unmoved.
79. **Peach's Toad, a prop, and its spore's 3** (24 Oct 2026; 2d). Two errors fixed over replays 1-600, **92,282 / 5**;
   the older residue 31 → 29. And measured worse and deleted: a thrown fighter's freeze read as their own body's on the
   release frame, and exact damage held to the freeze its fit would give (2e).
   *Built since in a narrower form, both freezes asked (29 Oct 2026; 2e, "One hit freezes its lander and its victim
   alike").*
80. **A swing landing as its attacker is sung to sleep, and a shot fired as a hit turns its shooter round** (24 Oct
   2026; 2e and 2d). Two errors fixed over replays 1-600, **92,284 / 3**, and two open hits answered over 3000-5356;
   the older residue 29 → 27; the scoreable figures unmoved.
81. **A turnip ruled in by its figure, and a reflected jolt companion's 7** (24 Oct 2026; 2d). Two errors fixed over the
   older replays, one of them the older residue's one hit not understood (f466) and the other over replays 1-600,
   **92,285 / 2**; the older residue 27 → 25; the scoreable figures unmoved.
82. **A Link's dropped bomb, Din's Fire's explosion, and an item's expiry from a timer of 1** (24 Oct 2026; 2d). Three
   errors fixed over the older replays and 13 open hits answered, two of them over replays 1-600, **92,287 / 2**; the
   older residue 25 → 22; the scoreable figures unmoved.
83. **A throw's shot read only on a frame it fires, the frame read strictly** (24 Oct 2026; 2d). Two errors fixed
   over the older replays (f7856, and f395, the third Fox of 2e's "A Fox's throw shots on a bystander and on a
   release"); the older residue 22 → 20; the scoreable figures unmoved.
84. **A second scored set, and Link's and Young Link's bombs by state** (24 Oct 2026; Where it stands, 2d). 252 doubles
   games the rules were never worked on, 42,171 / 5 and 40 open at b3c8ed0; then the bombs read by state, thrown or
   dropped: 26 of its open hits answered and a broken hit fixed, **42,197 / 5, 14 open**, and three open hits
   answered over the main collection's older replays.
85. **A held item's throw speed, read off the disc** (24 Oct 2026; 2d). A Saturn thrown point-blank fixed (f7791), an
   open hit answered in each set; the older residue 20 → 19; the second set **42,198 / 5, 13 open**.
86. **A held bomb measured from where it shows as it goes, and the climbers' throws read under their disc name** (24
   Oct 2026; 2d, 2e). Two open hits answered over the second set, **42,200 / 5, 11 open**; nothing else moved but
   right answers between rules.
87. **A held fighter hit by their own bomb** (24 Oct 2026; 2d). Three broken hits fixed over the second set, its broken
   **1,387 / 2**; and the climbers' item throws read under Popo, which changed nothing.
88. **A bomb's explosion a hitbox only on its own frames** (24 Oct 2026; 2d). An error fixed over the second set,
   **42,201 / 4**; no other answer changed but one right answer between rules.
89. **A bomb's hitboxes swept over the frame** (24 Oct 2026; 2d). Two open hits answered over the second set; six
   right answers moved between rules.
90. **A bomb among the split's sources** (24 Oct 2026; 2e). Two open hits answered over the second set, each a teammate's
   bomb beside another fighter's hit; nothing else changed.
91. **A phantom beside another hit, and one whose attacker clanked** (24 Oct 2026; section 2). An error fixed over the
   second set, **42,207 / 3**, and an open hit answered over the older replays.
92. **An item's tip hit read off a laser's beam** (24 Oct 2026; 2d). An open hit answered over the second set.
93. **A release caught by another fighter's grab: the record names the catcher** (24 Oct 2026; section 1). Measured,
   ~~not entered~~ *entered 29 Oct 2026, item 118*: the second set's f5800 is f6193's shape.
94. **A throw's shots fired by its script's own timer** (28 Oct 2026; ~~2e~~ 2d). No outcome changed anywhere; 100 right
   answers moved between rules, the same player each, and every observed shot frame of a shooting throw is one the timer
   predicts.
95. **A bomb's bounce re-makes its hitbox** (29 Oct 2026; 2d). The main set's one open labelled hit answered,
   20260715T155526 f777, a Samus bomb's touch re-made by a bounce, which neither the bounce nor the stale table's pick
   of a bomb answers alone: in the arm of all 28 switches, labelled **197,523 / 2, 0 open**, f777 the one outcome moving
   there. 50 right answers moved onto exact damage, the same player each, 39 over the main scored set and 11 over the
   older replays; nothing anywhere turned wrong or open.
96. **A partner caught mid-attack trades only with a hitbox out** (29 Oct 2026; 2e). A partner hit mid-attack voids
   the thrown body's trade only with a hitbox of their move out on the frame, every script running before any hit is
   found. The second set's f10702 fixed; one right answer moved between rules over replays 1-600, the same player.
97. **A bomb picked up, caught or turned by a cape deals its own figure for its new owner** (29 Oct 2026; 2d). Five open
   hits answered, each the truth's — the second set's 20261014T153301 f1487, and four over the older replays, three of
   them a bomb a Dr. Mario's sheet turned — and 12 right answers moved to exact damage, the same player each; nothing
   anywhere turned wrong or open.
98. **A needle that lands vanishes two times in three** (29 Oct 2026; 2e). Seven open hits answered, the truth's each,
   three over the second set (20261020T153405 f7261, f7270, f7278) and four over the older replays, and with Samus's
   missile a split source too an eighth (20221214T230452 f9460); 13 right answers moved to the split, the same player
   each; nothing turned wrong or open.
99. **The item rule stands aside for a Fox's shots alone** (29 Oct 2026; 2e). An error fixed over the second set,
   20261008T114756 f11344: two Fox up-throw shots, which have no knockback, beside a Jigglypuff's down aerial, now the
   two-hit launch's; of the 768 answers the residue investigation's readings changed, the one it gives alone.
100. **A shot and another fighter's hit on a thrown fighter, the larger knockback credited** (29 Oct 2026; 2e). A broken
   hit fixed over the second set (f5593, a Fox's down-throw shot beside his victim's teammate's down aerial): the
   item-owner rule defers to the two-hit rules where another fighter shows a landing of their own, and the split reads a
   thrown victim. Neither alone gave a changed answer, and together they gave no other; the second set's broken
   **1,388 / 1** with the other readings of 28 Oct 2026 (`.cache/full-new-rx28`).
101. **Nana's own attack instance, her throw read off her, and a Blizzard puff spent unseen** (29 Oct 2026; 2e). The
   stale table pushes each climber's landing under its own attack instance, the throw rule reads a Nana throw off
   her own posts, and a puff made and spent on one frame is read by the spawn id no item list carries: an error
   fixed over replays 3000-5356 (f197), two open hits answered over the second set (f140, f287) and nine over the
   older replays; 350 right answers moved between rules, the same player each.
102. **Ness's bat and yo-yo make no hitbox, and an attack with none out trades with nobody** (29 Oct 2026; 2d). An error
   fixed over replays 600-1700 (f7744, the Popo's by the throw rule), and a broken hit over 3000-5356 given to another
   player (f4045, the Marth's by move timing, no longer the Ness's bat's); 199 right answers moved between rules, the
   same player each, 192 of them from exact damage to the throw rule; nothing anywhere turned wrong or open.
103. **Samus's missile among the split's sources** (29 Oct 2026; 2e). An error fixed over replays 600-1700 (f10589, a
   super missile and a cape on the Samus's teammate), an open hit answered over 3000-5356 (f4462), and one over replays
   1-600 with a needle read vanished beside the missile (f9460); one right answer moved from the launch rule to the
   split, the same player, and nothing anywhere turned wrong or open.
104. **Two hits on a held fighter, every one halved but the holder's** (29 Oct 2026; 2e). The two-source split asked of
   a held victim with its one holder: an error fixed over replays 3000-5356 (20220721T215528 f2138, a Marth's pummel
   and a Fox's halved down aerial on the Sheik he held, which the pairing gave the Marth), and five broken hits moved
   from the pairing to it, four to the same player; nothing else changed for it.
105. **A pummel landing as its pummeler is knocked loose** (29 Oct 2026; 2e). An error fixed over replays 0-600
   (20221126T181942 f8599) and an open hit answered over 600-1700 (20230102T020242 f6772), the pummeler each; three
   right answers moved to exact damage from the contested signature, the same player each; neither scored set moved.
   And 8f's `onlyHitGrabbed`, set on 25 of the 26 pummels, is not the bit the game holds a hitbox to.
106. **One hit freezes its lander and its victim alike: exact damage held to both freezes** (29 Oct 2026; 2e). A fit is
   turned down where its fighter's fresh freeze and the victim's are both short of one hit of it, the frame left to the
   rules after exact damage. Two errors fixed over the older replays (f100, f8857) and four right answers moved off
   exact damage, the same player each; no other answer changed.
107. **A two-hit launch points the credited hitbox's way** (29 Oct 2026; 2e). One error fixed over the older replays
   (20230107T213315 f7823) and eleven right answers moved to the two-hit launch from the split and move timing, the same
   player each; no answer changed on either scored set, and nothing turned wrong or open.
108. **A cargo throw begun as its Donkey Kong is launched** (29 Oct 2026; 2d). A cargo throw's frame 0 writes slot 1 as 3
   before the frame's hits resolve, and the carried fighter, let go unhit (`ftCo_800DCFD4`), takes it: an error fixed
   over replays 3000-5356, the older residue's one noFreeze hit (20220602T184139 f10119); no other changed answer was
   this reading's.
109. **A throw begun and cut short inside one frame** (29 Oct 2026; 2e). An error fixed over replays 600-1700,
   20221226T152005 f996: a back throw cut short on the frame it began, its victim's body — the thrower's own script's 8,
   subaction 263 — hitting a bystander, read off the held fighter's `lastAttackLanded` turning to 1; no other answer
   changed for it.
110. **A needle carries a hitbox only while it flies** (29 Oct 2026; 2d). The item rule passes over a Sheik needle not
   flying on the frame before: an error fixed over replays 3000-5356 (20220327T003858 f8354, a bounced needle
   vanishing beside a Jigglypuff's jab); no other answer that changed anywhere is one it gives alone.
111. **A launched Shadow Ball deals at most its state's figure** (29 Oct 2026; 2d). The item rule caps a ball in states
   1-8 at its state's figure, so where a Fox's Shine landed with one on one frame and took the credit by its larger
   knockback, the two-hit launch answers: 20220909T005908 f4689 fixed over the older replays, the one changed answer
   it alone gives.
112. **A throw let go short of tumble lands no body** (29 Oct 2026; 2e). The thrown-collision rule reads a flyer only
   in a DamageFly state on the frame before, a Thrown or cargo-thrown one aside: an error fixed over the older replays
   (600-1700, f11817; `thrown` there **119 / 0**), and a flinchless right answer moved between rules, the same player;
   no other changed answer is its.
113. **A Vanish that lands on nobody leaves its owner's record standing** (29 Oct 2026; 2e). An error fixed over the
   older replays at 600-1700 (20230110T212613 f7167: a Jigglypuff's hit the item signature gave to a Sheik's Vanish,
   which did not turn her `lastAttackLanded` to 20). Of the 768 answers the residue investigation's readings changed
   together it is the only one this reading gives alone, and nothing anywhere turned wrong or open.
114. **A hit on a shield freezes the shielder, who landed nothing** (29 Oct 2026; 2e). An error fixed over the older
   replays (20220426T131750 f4718) and two open hits answered, there and over replays 1-600 (20220602T173530 f685,
   20220701T210727 f1652), each where the landed signature had read a shield's freeze as its holder's landing; a second
   error there, 20220327T010253 f197, left open by it alone and answered right with the climbers' instances told apart;
   one right answer moved between rules over the second set, the same player.
115. **A Link's down aerial, cleared as it lands and re-made thirty frames on** (29 Oct 2026; 2e). An error fixed over
   the older replays (20220602T192603 f7007, a re-made 6 landing as its Link was hit), and 31 right answers moved from
   the freeze rule to exact damage, the same player each; nothing turned wrong or open.
116. **Move timing's window, projected for a fighter hit on the frame** (29 Oct 2026; 2e). An error fixed over replays
   1-600 (20221221T175045 f1434), and 19 right answers moved between rules, the same player each, 16 of them the launch
   overrule's; nothing turned wrong or open.
117. **A throw's shots land each on its own, two on one frame** (29 Oct 2026; 2d). An open hit answered over replays
   600-1700 (20230102T171523 f1166, two Fox up-throw shots for 3.64, which the throw-laser rule's one-Blaster cap had
   refused); 13 right answers moved to that rule, the same player each; nothing else changed.
118. **The second set's f5800, entered as a ground-truth exception** (29 Oct 2026; section 1). At the repository
   owner's word, after three refuters — the damage, the record, the precedent — failed to break its evidence. The
   second set's broken **1,389 / 0** and its residue 2 → 1, no answer changed anywhere (`.cache/full-new-kbt`). Read
   off the decomp with it: a grab that connects is itself a credit call, stamping its victim with the grabber's
   instance and setting `lastHitBy` to 6, after the frame's release has landed.
119. **A needle its victim's launch rules out** (29 Oct 2026; 2d). The launch is the credited hit's, so a needle is
   not the credited hit where the victim was launched at an angle neither of its boxes gives (0 and 70) from no old
   launch, or to the side it could not send them: the second set's last error fixed (20261020T153405 f7278, labelled
   **42,216 / 0**) and one of the older replays' two (20220506T223053 f261), each by one reading alone; and exact
   damage passing over a spent needle, as the item rule does, which fixed nothing and moved 45 answers between rules.
   46 answers moved in all, the same player each; nothing turned wrong or open. Read with it: a needle's knockback takes
   the whole number of its staled damage, and one needle can land on two fighters.
120. **A PK Fire pillar's figure, by its own clock** (29 Oct 2026; 2d). A Ness's pillar deals its 3 for its first 7
   steps after the frame it is made and its 2s, made once, from its 8th, each staled as the queue stood when it was made;
   it counts no step while frozen, and on the frame it is made it is its bolt's landing, the bolt's 2. The older
   replays' last error fixed (20220629T232706 f398, a Sheik's needle exact damage gave to a 38-step-old pillar's 3) and
   five open hits answered, each the truth's; 29 right answers moved to exact damage, the same player each. And a bolt
   whose hit truncates to 0 flies on and makes no pillar, fitted at its 2 under 1: an unscored held hit given its Ness,
   and two right answers moved by its push. Nothing turned wrong or open; the second set has no Ness. The older replays'
   residue **0**.

The list this replaced, kept because its items are still the leads the ledger ranks:

- one flinchless error that is a single hit rather than a class (*an item's tip hit, answered since: 2d, 15 Oct
  2026*), and nine flinchless
  hits that share no shape, one of them the measured-and-rejected phantom fix (section 2);
- 81 labelled errors (item 4), two of them made by section 2c's two launch rules;
- 176 labelled hits nobody answers (section 2d);
- two sources on one frame (section 2e), which is what `MOVE_DAMAGE_CEILING` now decides.
  Smash charge and the holder transfer, the rest of what it absorbed, are read off the
  disc and the decomp, modelled and shipped. Lowering it to 1.05 nets six errors on
  two-source frames and explains none of them, so it stays at 1.15 unless the user decides
  otherwise; the way down on understanding is to hold a move to the freeze's damage
  (`x183C_applied`) rather than the frame's sum (`x1838_percentTemp`);
- the launch residue near 0.17 (section 2c, "What is still open"), not yet understood;
- leads with a population attached that nobody has built or netted: a rule for
  `sharedVictim` frames on Melee's largest-knockback pick (item 4), the global "your
  hitbox did not land" preference (the third pass; *measured since, 20 Oct 2026, and unsound as written — a
  countdown does not rule a fighter out — while the narrower one fresh freeze is built, 2e*), the side rule as positive evidence
  (8c), 8f's two flags (*read off the decomp since, 29 Oct 2026: neither is what its name says, 8f*), and 8h's state
  bit flags — *defender in hitlag* above all — and
  hitstun reading, which the replays record and nothing here has ever read;
- the launch rules scoring lower on replays 1-600 than on the scoreable set (section 2c),
  not examined;
- character coverage (section 4).

This list has now taught the same lesson four times: a lead that looks obvious from
an error row — a damage check, a distance cap, a combo counter, a reach cap — is
usually not the mechanism. Check the frames before writing it down as a plan. All
four were written here or in a commit as quick wins and all four were wrong.

And it has taught the opposite lesson once, which is worth more: **"no signal
discriminates" is a claim about the signals that were tried.** The right response to
it is to ask what the replay records that nothing has read yet.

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

**A second of the shape, in the second set — measured, ~~not entered~~ *entered 29 Oct 2026, below*** (24 Oct 2026).
20261007T185815 f5800: a Sheik's
down throw let a Falco go, 3.00 — the throw's release, 3 (`getThrowReleaseDamage`) — on the frame his teammate Marth's
dash grab caught him (CatchDash to CatchDashPull, the Falco to CapturePulledHi), the only other fighter a Captain
Falcon in his shield ~~35 units off~~ *22.9 units off on the hit's frame, 35.0 the frame before (29 Oct 2026)*. The
record names the Marth, and `lastHitBy` nobody; the rules gave it to the Sheik (move
timing), and the harness scores that wrong. Counted (`.cache/debug/release-caught.mjs`, every replay of both sets): a
thrown fighter caught by another fighter's grab on the frame the throw let them go, 8 times (*three of them an Ice
Climber's throw caught by the thrower's own Nana, the same port: re-measured below*) — damage landing on
every one, `lastHitBy` naming nobody on all 8, and the record, on the two replays that carry it, naming the catcher both
times: f6193 and f5800. So the game stamps the caught fighter with the grab's instance, as f6193 showed. ~~Not entered in
`scripts/known-bad-truth.json`: it meets that file's bar by arithmetic, and the only entry there was also watched, so
whether this one goes in is the repository owner's call.~~ *Entered at the repository owner's word, 29 Oct 2026: below.*
Shipped output on a recorded replay follows the record first,
and so credits the catcher on both — a lead for the record's own rule, not read.

**Entered, and the record's naming read off the decomp** (29 Oct 2026). At the repository owner's word, f5800 is the
second entry in `scripts/known-bad-truth.json`. Before it went in, three refuters, one lens each, tried to break it — the
frames read by `.cache/debug/f5800-evidence.mjs` and `f5800-instances.mjs`, their own scratch `.cache/debug/wf-f5800-*`
— and none could:

- *The damage.* The 3.00 is the Sheik's release unstaled, though her down throw was in her stale queue by then. The
  throw's own 5-damage hitbox (PlSk.dat subaction 250, frame 31, off the disc with `scripts/dump-subaction.mjs`) took
  the Falco for 5.00 on f5789, her `lastAttackLanded` turning 52 → 56 and her freezing 4, so the rebuilt table
  (`createStaleMoves`) gives the down throw 0.91 from f5790 and a release staled by it would land 2.73. Read off the
  decomp (doldecomp/melee at 598987c): a throw slot's damage is staled when the script's command writes it
  (`ftColl_8007ABD0` into `ft_80089228`), on the throw's frame 0, f5759, at 1.0, and the release lands it as stored
  (`ftCo_800DDDE4`). The Marth could not have dealt it: CatchDash and CatchDashPull both play PlMs.dat subaction 243,
  damage-0 grab boxes and a slot-1 of 2 that reaches a held fighter only when its holder is knocked loose, and he is
  unhurt; his one 3, the pummel, he never entered. The same throw hitbox took the Marth for 5.00 on f5796 as he
  dashed in, its knockback 0 (growth 0, base 0) — the Sheik froze 4 and he did not, which fits a zero-knockback hit
  freezing its victim not at all; inferred from this replay's two such landings, not traced through the code.
- *The record.* Slippi records `instanceHitBy` from the fighter's +0x18EC and `lastHitBy` from +0x18C4 (slippi-ssbm-asm
  3948055, `Recording/SendGamePostFrame.asm`). In the decomp at 598987c a grab that connects is itself a credit call:
  `Fighter_procGrabColl` → `ftColl_80078754` → `ftColl_8007861C` → `pl_80038144` writes the grabber's attack instance
  (`x2088`, the Marth's CatchDash instance 1773) into the victim's 0x18EC, then sets the victim's 0x18C4 to 6, with no
  damage on the way; and it runs at proc priority 12, after the release in `Fighter_procAnim` (1). The release's own
  credit wrote nothing: `pl_80038144` skips an instance its victim already holds, and the Falco held the throw's 1767
  from f5789. So the record names the catcher because the grab's connection is the frame's last credit — not, as
  f6193's entry glosses it, because it names "the event that changed the victim's state": the states change after the
  stamp, in the grab's callbacks. The ids fit that order on both entries (f5800: 1777 carried by nobody, 1778 the
  Marth's CatchDashPull, 1779 the Falco's CapturePulledHi; f6193: 1920, 1921, 1922) — consistent with it, read off the
  ids, not traced.
- *The precedent.* Re-measured over every replay of both sets (`.cache/debug/wf-f5800-precedent.mjs`): still 8, and on
  all 8 the damage is the thrower's release exactly at its stale factor, the thrower's animation stepping over the
  throw's release frame on that frame, `lastHitBy` naming nobody, the catcher unhurt and unfrozen. Three are an Ice
  Climber's throw caught by the thrower's own Nana (20221206T153217 f7069, 20230111T154653 f7805, 20230111T152643
  f6162), for which `release-caught.mjs`, reading players only, found no catcher.

Measured with the entry in (`.cache/full-new-kbt`): the second set's broken **1,389 / 0**, every one of its 44,299
answers as it was (`scripts/diff-answers.mjs` against `.cache/answers-new-rxd`), its residue 1
(`.cache/ledger-full-new-kbt.txt`). The lead above is sharper for the reading — on a recorded replay, a grab's
connection stamps the record and sets `lastHitBy` to 6 on the same frame, which a rule for the record could read — and
is not built.

That file is the only hand adjustment to a measured number anywhere in this
project, so the mechanism is built to fail loudly rather than drift. An entry with
no evidence is refused. An entry whose `recordNames` disagrees with what the record
actually says on that frame is refused, which is what catches a stale entry after
any data change instead of silently correcting some other hit — tested by
corrupting the entry, which produced a `STALE` report and let the error come
straight back. Every applied exception prints on every run. The bar is written at
the top of the file: the damage must be attributable to exactly one player by a
figure the frame data supplies, and impossible for the player the record names.

## 2. Flinchless — no errors, and 2 hits nobody is credited for

> **Heading changed** (20 Oct 2026, a third time). It read "one error, and 4 hits" until a phantom's half on its own
> freeze's count ("A phantom's half lands on its own count", below) fixed the error and answered two of the four.

> **Heading changed** (15 Oct 2026). It read "two errors, and 8 hits nobody is credited for" until 2d's item tip
> hit answered one of the errors and two of the eight.
>
> **Heading changed again** (20 Oct 2026). It read "one error, and 6 hits" until two of the six turned out to be no
> hits at all — a Mr. Game & Watch's own Judge 1 hurting him ("A fighter's own move hurting them", below).

Over every scoreable replay: **3,513 flinchless hits, 3,468 right, 1 wrong, 42
left open — and 33 of those 42 carry a valid `lastHitBy`**, so the replay answers
them itself. **9 are genuinely unanswered.**

Two of the four cases written up here as unexplained turned out to be the same
two mistakes repeated, and there were more of each than anybody had counted.

### Fixed: the item test never guarded anything, and 22 was two units too shy

The note at `REACH` (now `FIGHTER_REACH`) in `src/magnifyingGlass.mjs` called itself
the weakest-justified number in that file and asked to be re-run against a third
sample. It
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

> **Since** (9 Oct 2026, 2d, "A laser's beam"): the beam is read off the disc now — four hitboxes
> behind the laser's root along a model that stretches to three times its length, the last 19.5
> units back for Fox's laser and 28.1 for Falco's — so 23 was a Fox laser's number, and Falco's lasers
> reached past it. A laser counts where its beam reached the victim.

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
units off a Jigglypuff who takes 6.40, which is more than one laser can deal. ~~Two
landed; the second spawned and hit inside a single frame and so never appears in
the list, the case this file already describes for needles and Mario's point-blank
fireballs.~~ *Superseded (23 Oct 2026): two lasers deal 6.00 at most, and 6.40 is more. It was the laser and a
Fox's jab, 4, on the same frame — a split of a laser's 3 and the jab's 4 at their stale factors, the freeze 4 and the
credit the laser's larger knockback; answered by 2e's "Projectiles among the split's sources".* The duplicate entry had
been covering for that by doubling the cap. Same
reasoning that set `STALE_DAMAGE_FLOOR` to 0.55.

### Still open: one error, nine hits

- **one flinchless error.** `Game_20250420T133604` f8297, where
  `signature-contested` chooses a player **102.3** units away over the truth at
  13.6. The contested branch has no distance check — and item 4 shows a cap would
  reach only this one error of that method's twenty-two at the time of the 92 (eleven
  now: ten labelled and this one), so it is a single hit, not a class.
> **Since** (8h): three of the nine were magnifying-glass ticks the glass tests missed and
> the game's own offscreen bit finds — the "1-damage ticks just inside the glass radius"
> below among them. Six remain.

- **nine genuinely unanswered**, down from fourteen. One is the phantom hit
  (`Game_20260713T120109` f2321, a Marth fair on a downed Falco for 4.50, exactly
  half its 9, instance ids matching): the fix is known and measured, answers it on
  both sets, costs three labelled hits and takes `resolveViaPhantomHit` off 100%,
  and is rejected (*answered since, by its own freeze's count: below, 20 Oct 2026*). The other eight share no shape — a shield poke, a couple of
  1-damage ticks just inside the glass radius, a staled 3 with items around.
> **Since** (10 Oct 2026, the ledger's seventeen): two of the flinchless open hits are phantom hits
> whose half landed on a refreeze — 20250421T204010 f4572 (a Sheik neutral aerial's 9 × 0.97, halved,
> 4.365) and 20260711T161929 f7488 (a Jigglypuff back aerial's 12, halved). Each phantom froze its
> victim with no damage, 4 frames and 5 — `floor(d/3 + 3)` of the halved damage — and the half
> landed as that freeze ran out, on the very frame the victim's own attack, resumed, landed on
> somebody and froze them again. `resolveViaPhantomHit` asks for the freeze to end at 0 on the
> landing frame, which these do not. ~~Not built.~~ *Built and shipped since* (10 Oct 2026;
> `ownAttackLanded`, `SDS_NO_PHANTOM_REFREEZE=1` turns it off): the freeze may run out into a fresh one
> where the victim's own attack landed on the frame — somebody within reach frozen fresh, hurt with the
> victim named or in shield stun. Measured (`.cache/full-prf`): flinchless 3,473 / 1, 11 open →
> **3,475 / 1, 9 open**, these two answered right and one right answer moved from the trade rule; every
> other answer anywhere the same.
>
> **Since** (10 Oct 2026, 2e's "The damage on the frame the move is on"): one of the nine is now the
> second error — 20260805T214917 f11031, a Fox up smash's 18 halved on a shielding Falco, a phantom's half
> landing five frames into the shield's freeze. With the damage read off the smash's frame, the Fox no
> longer fits 9.00 as a whole hit, and the Falco's Shine beside him takes it. So one error is the tick
> class's above, the second is that phantom, and eight are open (`.cache/full-wdd`).
>
> **Since** (15 Oct 2026, 2d's "An item's tip hit"): the tick class's error, f8297, is an item's tip hit — a
> Falco laser fired beside a Sheik, who froze without damage and took its half, 1.00, as the freeze ran out — and
> so are two of the eight: a Samus super missile's half, 5.00 (20250420T135401 f6315), and a Sheik Vanish's,
> 5.00 (20250416T202436 f8720). All three are answered by `resolveViaItemTipHit`. One error, the phantom's half
> on the shielding Falco, and six open hits are left (`.cache/full-itd`).

### A fighter's own move hurting them: Judge 1 — shipped

*20 Oct 2026, from the hits with no freeze.* Two of the six open flinchless hits, 20260804T190336 f3036 and
20250416T210916 f807, were the same thing: a Mr. Game & Watch whose percent rose by exactly 12.00 with no freeze,
no change of state, his counter running on, and his `lastHitBy` and `instanceHitBy` unmoved — the game registered
no hit. The "truth" they were scored against was the record left over from an earlier hit. On the frame, his own
Judge item (`It_Kind_GameWatch_Judge`, 120) appeared beside him, and his state was 355 and 364:
`ftGw_MS_SpecialS1` and `ftGw_MS_SpecialAirS1` (`ftGameWatch/forward.h` at 79b13a3, the common states ending at
341) — **Judge 1**.

**Read off the disc.** A subaction script command, id 51 (`ftAction_80072BF4`, entry 41 of `ftAction_803C06E8`,
`ft/ftaction.c` at 79b13a3), calls `Fighter_TakeDamage_8006CC7C` on the fighter running it — damage with no hit and
no hitlag — its amount the command word's low 26 bits, signed. Judge 1's scripts (`PlGw.dat` subactions 297 and
306) run it for **12 on frame 16**: the frame both Game & Watches were on. Every fighter's scripts, walked by
`scripts/read-self-damage.mjs` into `src/data/self-damage.json`: Game & Watch's Judge 1; Roy's `SpecialNEnd` and
`SpecialAirNEnd`, 10 on frame 9; Kirby's `PkSpecialN` (1) and `MsSpecialNEnd` (10) and their air forms; and Pichu's
forward smash, forward and down aerials, down-aerial landing, pummel, forward throw and every special, 1 to 3.

**Built:** `attachSelfDamage` (`src/magnifyingGlass.mjs`, beside the glass) marks the post on which a fighter's
animation counter reaches such a command's frame in the state playing that subaction (`getSubactionIndex`, new in
`src/framedata.mjs`) — not where a state entered mid-animation carries its counter on, as a Judge swapping between
its air and ground states does; `hitDamage` takes the amount off as it takes the glass's point; and `isSelfDamage`,
a frame whose whole damage it was, is no hit: the resolver gives it to the fighter (`"self-damage"`, as a recorded
self-hit is `"self"`), the flinchless hits skip it, and the harness counts it apart and does not score it.
Checked first (`scripts/probe-self-damage.mjs`, every replay): **4** frames marked, the percent rising by exactly
the self-damage on all 4 — the two Judge 1s and a Roy's neutral special twice; a fifth, before the mid-animation
case was read, was the same Judge 1 landing into its ground state at counter 24 (f815), the percent unmoved.
Measured (`SDS_EXPERIMENTS=self-damage`, `.cache/full-sd2` against `.cache/full-bxd`), every answer compared:
flinchless 3,478 / 1, 6 open → **3,478 / 1, 4 open**, the two taken out of the scored population; every other answer
anywhere the same. Made the default (`.cache/full-sdd`, identical answer for answer); `SDS_NO_SELF_DAMAGE=1` turns
it off.

The ledger: 58 → **56** (`.cache/ledger-full-sdd.txt`), the hits with no freeze 9 → 7.

### A phantom's half lands on its own count — shipped

*20 Oct 2026, from the hits with no freeze.* A fighter's tip ("phantom") hit freezes its victim without damage and
logs half the damage, applied later (`ftColl_80076ED8`); `resolveViaPhantomHit` reads it landing as the victim's
freeze runs out, hitlag 1 → 0. Halves landing partway through a freeze had stayed open, and allowing the whole
countdown was measured and rejected (above: it answered f2321 and cost three labelled hits).

**What 20250420T222204 f3516 showed.** A Falco lying down froze 3 without damage on f3513 as a Ganondorf's up aerial
passed, froze again, 4, on f3514 as it passed again, and took **2.49** on f3516 — half of the up aerial's late 6 at
the Ganondorf's 0.83, 4.98 — with 2 of the new freeze still to run: on f3513 + 3, **when the first freeze would have run
out by its own count**. The half keeps its own timer; a later freeze only hides it.

**Measured first** (`scripts/probe-phantom-timer.mjs`, every scoreable replay): 20 damages land partway through a
freeze exactly as an earlier damage-free freeze's own count runs out (its start plus its hitlag), **every one with a
later freeze in between**; the record names whoever the game credited at that start on 16, somebody else on 3 — two
of them a start the game credited to nobody — and none on 1. The three in the ledger are among them: f3516; f2321, a
Marth's forward aerial, 4.50, the rejected fix's hit; and 20260805T214917 f11031, section 2's last flinchless error,
a Fox's up smash's 18 halved on a shielding Falco, its phantom's freeze begun on f11025 with 6 to run.

**Built:** `resolveViaPhantomTimer`, beside the phantom rules: damage landing partway through a freeze, the
damage-free freeze whose own count ends on that frame with a later freeze in between, and that freeze's start read
as `resolveViaPhantomExactDamage` reads one (`phantomExactFits`, the two now sharing it) — the move on an active
frame within reach whose window's damage at its stale factor, halved, is exactly the damage. Measured
(`SDS_EXPERIMENTS=phantom-timer`, `.cache/full-pt` against `.cache/full-sdd`), every answer compared: flinchless 3,478
/ 1, 4 open → **3,481 / 0, 2 open** — f11031 fixed, f3516 and f2321 answered; labelled, broken and every older range
unchanged; 13 right answers moved here, each to the same player; nothing anywhere turned wrong or open. Made the
default (`.cache/full-ptd`, identical answer for answer); `SDS_NO_PHANTOM_TIMER=1` turns it off.

The ledger: 56 → **53** (`.cache/ledger-full-ptd.txt`), the hits with no freeze 7 → 4. **No flinchless hit is
wrong.**

**Read beside it, not built:** 20250424T204135 f7209, a flinchless 4.00 on a Falco lying face down — the shape the
phantom rule reads, half of a Ganondorf's down smash's 8 at 1.00 landing as its freeze ran out, but 33.3 units from
the Ganondorf, past the rule's 30 (the down smash has no measured reach). A fighter lying down reaches along the
floor from their position; widening the radius without reading that would be tuning.
*Measured since (23 Oct 2026; `.cache/debug/lying-reach.mjs`, every clean connect on the scoreable replays — the
victim and the record's attacker the two frozen afresh, the attacker unhurt): a lying fighter is not reached from
farther than a standing one. Face down, 2,510 connects, p99 30.1 and p99.9 36.2; face up, 3,172, p99 28.8 and 33.7;
standing, 12,745, p99 30.2 and 37.1 — the far ones leaning toward the end the lying fighter faces (163 to 59 face
down, 175 to 116 face up, beyond 20), the reach no longer. So the lying body is not what reached; the down smash's own
reach is the question: over replays 601-1400 it connected from as far as 37.3 (`.cache/reach`), on 15 connects, fewer
than the move-reach table's rule takes.*
> **Superseded** (30 Oct 2026; 2e, "The last three past the reach"): the Falco was not lying down. He was airborne (y
> 9.07 at f7205) in DownDamageD, the state a Fox's jab of 4.00 put him in on f7190 out of DownBoundU: `ftCo_8009F184`
> enters DownDamageU only from DownWaitU, every other lying state going to DownDamageD (`ft/kinds/ftCommon/ftCo_DownDamage.c`,
> doldecomp/melee master 598987c; the posts f7184-7212). "Face down" is the state's name, not his posture: the
> measurement of lying reach above stands as measured, but its premise for this hit falls. The hit is a tip of the
> Ganondorf's front kick, frozen in place by its full hit on a Sheik the frame before, and the only hitbox out on the
> frame: answered since by that, no radius widened.

### A phantom on a held fighter — shipped

*20 Oct 2026, from the hits with no freeze.* 20260803T165148 f5686: a Fox's Shine froze a Jigglypuff a Falco held, for
4 on f5682 without damage, the record moving to the Shine, and 1.17 landed on f5686 as that freeze ran out — the
Shine's 5 at about 0.94, halved for the phantom and halved again for the hold. The phantom rules read exactly that,
but on the general path, and a held fighter's hit goes through the held branch, whose pairing gave it to the Falco.

**Built:** the three phantom rules (`resolveViaPhantomHit`, `resolveViaPhantomExactDamage`, `resolveViaPhantomTimer`)
asked in the held branch after exact damage, before the pairing. Measured with the other three (`.cache/full-x4` against
`.cache/full-ptd`), every answer compared and each changed one put to the change that made it by re-running the hit
under each alone: f5686 right, and two right answers the pairing had
given moved here, the same player; over the older replays five more so. Six broken hits, which carry no record to
score, moved from the holder to the fighter whose phantom froze the held one, the game crediting that fighter on
the freeze's first frame. Two were read through: 20221121T223639 f1388, a Sheik's down smash that dealt a Jigglypuff
11.83 (12 at 0.986) on f1384 and froze a held Mario 3 on f1385, 2.96 — a quarter of 11.83 — landing as that freeze
ran out; and 20220816T134134 f1450, a held Donkey Kong frozen 5 as a Jigglypuff began Rest, 6.58 landing as it ran
out. One of the six put that Jigglypuff's move into her stale queue — `src/staleMoves.mjs` takes a broken hit's
attacker from this resolver — and six of her later hits in the game then divide out exactly, exact damage naming her
where move timing had (20220621T211355 f4718, then f5037 to f6456). Nothing anywhere turned wrong or open.
`SDS_NO_HELD_PHANTOM=1` turns it off.

### A phantom's half is at least 1 — shipped

*20 Oct 2026, from the ticks.* The ledger's two ticks, each exactly 1.00 with no freeze, were phantoms. 20260810T202347
f8994: a Samus's up special froze a Sheik 3 without damage on f8991 as one of its 1-damage hits took a Fox for 0.91,
and 1.00 landed on the Sheik as her freeze ran out, the record naming the Samus. 20250425T185716 f8358: a Sheik's jab
froze a Sheik a Peach held 3 without damage, and 1.00 landed as the freeze ran out. Half of a Screw Attack hit is 0.5,
and half of a jab of 4 staled and halved for the hold under 1.

**The decomp floors it.** `ftColl_80076ED8` (`ft/ftcoll.c` at 79b13a3) logs half the hit's damage, and 1 where that
truncates to 0 on a hit that dealt any — `if (!((int) (temp_dmg = 0.5f * dmg)) && dmg) temp_dmg = 1` — as an item's
tip hit's half is at least 1 (2d). So a phantom of any hit under 2 lands as exactly 1.00. The phantom readings
expected the exact half; f8994 was also stood down by the basic rule's guard against anybody hurt nearby, which
the exact reading does not carry.

**Built:** `phantomFloorFits`, beside the exact half in `phantomExactFits`: a landing of 1.00 fits a move whose
hit, staled and halved for a hold, is under 2. Measured (`.cache/full-pf` against `.cache/full-tsf`), every answer
compared: f8358 right and f8994 answered, both by exact damage; three labelled and one broken right answer moved to
exact damage over the scoreable replays and two over the older ones, each to the same player. Nothing anywhere
turned wrong or open. `SDS_NO_PHANTOM_FLOOR=1` turns it off.

### A full hit cancels a phantom's half — read, and measured; nothing to change

*23 Oct 2026, from the stale push f2493 was missing (2e, "A shot as the second of two hits on one frame").*
20250420T224042: a Falco's laser, fired on f905 with his stale table empty after a KO, tipped his teammate Link on
f913 — the Link froze 3 without damage, his record moving to the laser's own attack instance (249) — and on f916, as
that freeze ran out, the Link took 11.46: a Jigglypuff's late neutral aerial, 9 at her 0.94, 8.46, and the laser's
whole 3.00, the 11.46 freezing him 5 as a hit of 8 does (one of 11 would freeze 6). The tip's half, 1.5, never landed.

**The decomp says why.** `Fighter_procCollResolve` (`ft/fighter.c` at 79b13a3) counts a pending phantom down
(`dmg.x189C`) and lands its half (`ftColl_8007BE3C`) as the count runs out only `if (!fp->dmg.kb_applied)` — no
hit applied knockback to the fighter on that frame — and a hit that does sets the count to 0. So a hit with knockback
on the phantom's victim before its half is due, or on the frame it is due, cancels the half, and with it the half's
push (`ftColl_8007BE3C` is what pushes it).

**Measured** (`.cache/debug/phantom-cancel.mjs`, replays 1700-2300 of the walk): of 263 fighters frozen afresh
without damage, their record moving, not in a shield — a phantom's shape — and then hit with damage and a fresh freeze
before that freeze's own count ran out, damage landed as it ran out on **none**; of 210 with nothing in between, on
157 (the other 53 are freezes of that shape that were not phantoms; not read). No rule here reads a half landing
where one was cancelled, and the stale table pushes a phantom's half only where it sees one land, so nothing changes.

### A phantom beside another hit, and one whose attacker clanked — shipped

*24 Oct 2026, from the second set.* 20261001T215052 f6368: a Sheik's down smash took a Falco for 13.00 and clanked on
the frame it landed, and the tumbling Fox beside him froze 5 without damage, his record turning to the Sheik, and took
6.50 — half the 13 — as the freeze ran out. Move timing gave it to another Fox 20 units off. `resolveViaPhantomHit`
turned it down twice. **Its guard**, there since the rule was first written (f542304) and never measured on its own:
anybody beside the victim hit, or hit on their shield, as the freeze began, and the rule gives up — for the victim's
damage-free freeze may be their own attack landing on them. A victim in a damage state the frame before had no attack
out, so the guard has nothing to keep out there — a thrown body aside, which carries a hitbox of its own
(`resolveViaThrownBody`). **Its candidates**, read at their state on a hit frame: the Sheik's smash hits on its frame 5,
her counter was 4 the frame before, and on the frame it landed the clank put her in ReboundStop — the hit shows in no
state the rule reads. The two-source split reads a clanked attacker at the state before, one frame on
(`counterOneFrameOn`), and the phantom's candidates did not.

**Counted first** (`.cache/debug/phantom-guard.mjs`, the rule alone on every hurt victim of the scoreable replays and
the second set, four ways): the guard skipped for a victim in hitstun answered seven open hits, every one the record's;
with the clank read too, f6368 as well; no answer turned wrong either way. **Built:** the guard skipped for a victim in
a damage state (`DAMAGE_RANGE`) on the frame before the freeze began who is not a thrown body (`throwerOf`), and a
clanked candidate read at the state before, one frame on. Measured (`SDS_EXPERIMENTS=phantom-hurt-victim,phantom-clank`,
beside tip-beam, `.cache/full-ptx` against `.cache/full-sbx`, both scored sets and the older replays, every answer
compared, each changed answer re-run under each alone, `.cache/debug/attribute.mjs`): f6368 fixed — the second set's
labelled **42,207 / 3** — with both; by the guard alone an open hit answered over the older replays (20230102T164525
f2672; 600-1700 171,170 / 7 → **171,171 / 7**), the record's, and seventeen answers moved here from exact damage, the
same player each — fourteen right, three with no truth to score; the clank alone changed nothing. Nothing anywhere turned wrong or open. Made the default
(`.cache/full-ptxd`, identical answer for answer); `SDS_NO_PHANTOM_HURT_VICTIM=1` and `SDS_NO_PHANTOM_CLANK=1` turn
them off.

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
| victim lag **shorter** | 1,008 | 1.99% | taken as a crouching victim: mostly, not wholly (see the residue below) |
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

> **Not reconciled with the residue below.** "Throw damage gives its victim no hitlag" is
> an explanation, not a measurement, and it sits awkwardly with this section's own
> figures: an attacker who froze 4 is not the usual thrower, whose release freezes nobody
> (the 5,142 throw releases with no fresh attacker freeze, above). The residue probe
> below measured the same row, 4 → 0 at 58 pairings over 400 replays, as 24 victim-held,
> 28 attacker-holding and none crouched, and across its whole residue holding and being
> held carry 31.3× and 21.3× lifts against a 0.8× control: the holder mechanic. Which
> explanation covers which of these 98 has not been checked.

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

> **Superseded in part (29 Oct 2026, by 2e, "A hit on a shield freezes the shielder, who landed nothing").** The last
> row is too wide. A fighter whose shield is hit freezes afresh, unhurt, from the shield hit's damage, by the
> `ftCommon_CalcHitlag` a hit's freeze is set with (`Fighter_procCollResolve`'s `x19A4` branch, `ft/fighter.c` at
> 79b13a3), in GuardSetOff, a Yoshi's GuardDamage or ShieldBreakFly, with nothing of theirs landed: in none of the four
> silences, and no evidence for. `ownFreezePossible` refused the guard states already (the comment above
> `connectedThisFrame` counts a shielder the frozen bystander beside a victim at least 454 times over the first 400
> replays); the landed signature refuses all three since.

### The residue is two mechanics, and both are now named

`scripts/probe-freeze-residue.mjs` asks a sharper question than the table above: which
pairings are shorter than the attacker's freeze **and not the exact crouch value**,
`floor(attacker × 2/3)`? The table counts every shorter pairing as the crouch branch,
because the freeze rule accepts any shorter freeze from a crouched victim, so this
residue sits inside the table's 1.99% row. The probe scores every condition against the
residue and against the pairings the model *does* explain, because a condition common to
both explains nothing. Over 400 replays, 47,334 explained pairings and 107 in the
residue, about 0.23%:

> **Corrected.** This paragraph, and f2da549's message, opened by saying the table
> "recorded 0.02% of clean pairings as unexplained: shorter than the attacker's freeze,
> and not the crouch value". The table's 0.02% is its "anything else" row: 12 pairings
> where the victim froze *longer* than the attacker, and not by the electric factor
> (`scripts/probe-freeze-pairing.mjs` counts them as what is left after equal, electric
> and shorter). The two mechanics below explain part of the table's "shorter" row, not
> its 0.02%. The 12 longer pairings have not been re-examined.

```
condition                             of residue   of explained    lift
the attacker is holding somebody         30.84%         0.99%      31.3x
the victim is being held                 36.45%         1.71%      21.3x
anybody at all is mid-grab               34.58%         5.43%       6.4x
a third player is mid-grab                3.74%         4.44%       0.8x   <- the control
an item is on the frame                  27.10%        25.78%       1.1x
```

**A HOLDER AND THE FIGHTER THEY HOLD SHARE A FREEZE.** That third row is why this is not
just "grabs are strange frames": a *bystander's* grab has no lift at all, so it is
specifically the two participants. `ftCo_Damage.c`, in the branch guarded by
`fp->victim_gobj != NULL`, copies `x183C_applied` and `x1960_vibrateMult` between a
fighter and the one they are holding, and computes the held fighter's hitlag from the
**holder's** applied damage rather than their own. Nothing here models that, and it is
about a third of the residue — including its largest row, 4 → 0 at 58 pairings, which is
24 victim-held and 28 attacker-holding and **zero** crouched.

> **Read in full since** (section 2e, the holder transfer). The branch has three outcomes, not
> one, and all three need the held fighter's damage on the frame to be under
> `ftCommonData->x3C0` — **6**, read off the disc (`inlineB1`); hit for 6 or more, they are
> knocked loose and nothing is shared. Holder **unhurt**: the holder's freeze is computed from
> the held fighter's damage. Holder **hit but not launched** (`inlineB0`: no knockback, or
> less than their armour allows): the held fighter's freeze is computed from the holder's —
> the case the paragraph above describes, and the rare one. Holder **launched**: no freeze is
> shared, and the holder's slot-1 hitbox lands on the held fighter instead. Read in
> `ftCo_8008EC90` (`ftCo_Damage.c`); not yet checked against this residue.

**AND TWO MULTIPLIERS COMPOSE.** The rest is a gap in this project's own arithmetic rather
than a missing mechanic. `ftCommon_CalcHitlag` truncates twice:

```
tmp    = dmg * x198 + x19C          // dmg / 3 + 3, the constants read off the disc
result = (int)(tmp * mul)           // the fighter's own multiplier
if msid is Squat or SquatWait:
    result = (int)(result * x1A0)   // a SECOND truncation, at 2/3
```

The crouch shortening is applied **after** `mul` and truncated again, not folded into it.
So a crouching victim hit by an electric move gets both, and the composition predicts
every crouched row in the residue exactly:

| attacker froze | electric, then crouch | observed | of which crouched |
|---|---|---|---|
| 5 | `(int)((int)(5 x 1.5) x 2/3)` = **4** | 5 → 4, 12 pairings | 10 |
| 7 | = **6** | 7 → 6, 4 pairings | 2 |
| 9 | = **8** | 9 → 8, 2 pairings | 2 |

That is the 5 → 4 row this doc called impossible — the model had electric as
`floor(a x 1.5)` and crouch as "any shorter value" and never put them together. The
samples are what gave it away: crouching victims hit by a Falco Shine, which is electric.

One detail worth keeping straight. The crouch check is on the motion state being
`ftCo_MS_Squat` or the one after, which is **two** states — not the three that crouch
*cancelling* covers for knockback. Two mechanics that both involve crouching, with
different state sets and different constants (`x1A0` for the freeze, and the ×2/3 on
knockback measured separately), and conflating them would make one of the figures
untraceable.

> **Superseded** (9 Oct 2026, "The crouch a hit resolves in", below): crouch cancelling reads the
> same two states, at the same moment. `ftCo_Damage_CalcKnockback` multiplies the knockback by
> `kb_squat_mul`, 0.666667 on the disc, where `fp->motion_id` is Squat or SquatWait (the decomp at
> 79b13a3), and over every scoreable replay every victim in SquatRv the frame before whose launch
> fits its hitbox either way launched in full, 138 of 138. The third state was in the set the
> ×2/3 was measured over, and was never measured apart. Two constants, equal in value; one state.

And the state checked is the one the hit *resolves* in, which the replay's frame before does not
always show. Measured since (`scripts/probe-freeze-truncation.mjs`, 9 Oct 2026, every scoreable
replay's one-hit frames): of victims in Squat or SquatWait the frame before, 380 of 2,360 froze in
full; all 162 in SquatRv froze in full, the state not shortened; and 463 victims crouching in
neither frame froze two thirds, each the frame before in a state a crouch can begin from. A crouch
begun or left on the hit's own frame fits — inferred, not checked — and every rule here reads the
crouch off the frame before (2e, "The freeze on a two-hit frame"). *Checked and read since*: below.

### The crouch a hit resolves in, read off the hit's own frame — shipped

**What the game does** (the decomp at 79b13a3, `src/melee/ft/kinds/ftCommon`). The freeze's
crouch cut (`ftCommon_CalcHitlag`, `x1A0`) and the knockback's (`ftCo_Damage_CalcKnockback`,
`kb_squat_mul`) both read the victim's motion state when the hit resolves, and both cut for Squat
and SquatWait alone. That state is set on the hit's own frame, before the hit resolves, by the
fighter's interrupt reading that frame's inputs: `ftCo_Squat_CheckInput` enters Squat where
`input.lstick[0].y < −x90`, from the interrupts of Wait, the Walks, RunBrake and a few others;
SquatWait's interrupt leaves for an attack, a grab, a jump, a shield, a dash, or SquatRv, which
`ftCo_SquatRv_CheckInput` enters where the stick's y is above `−x94`; Squat's own has no stand-up
check, and SquatRv's never crouches again. Read off the disc (`scripts/read-ftcommondata.mjs`,
"the crouch"): x90 is 0.6875 and x94 0.625. And the replay records the very stick those checks read:
the pre-frame's Joystick Y is fighter offset 0x624 (`project-slippi/slippi-ssbm-asm` at fcf47f1,
`Recording/SendGamePreFrame.asm`), which is `input.lstick[0].y` (`Fighter_input` at fp+0x620,
`types.h`), collected "right before controller inputs are used to figure out the character's next
action" (slippi-wiki SPEC.md at 71c6a39). The frame cache kept no pre-frame field.

**Measured** (`scripts/probe-crouch-at-hit.mjs`, every scoreable replay's 129,336 one-hit frames whose
freeze the crouch would shorten, the freeze the witness):

- **The launch follows the freeze.** Of victims who froze two thirds and whose launch fits the
  matched hitbox one way, 2,213 of 2,214 launched at two thirds; every victim in SquatRv the frame
  before launched in full where the launch fits, 138 of 138, and froze in full, 162 of 162.
- **The stick is necessary.** Of victims not crouching the frame before, all 463 who froze two
  thirds had the stick below −0.6875 on the hit's frame; of the 107,540 with it above, none did.
  With it below and nothing pressed, by the pre-frame's state — the state whose interrupt runs —
  Wait crouched on 268 of 296, RunBrake on 24 of 24, the Walks on 28 of 28, landing on 62 of 590,
  the ends of attacks and of hitstun on a few each (their interrupt opens partway), and nothing else.
  The pre-frame's state is often not the frame before's post state: a landing, a tech or a roll that
  ended there leaves its fighter in Wait when the inputs are read.
- **Leaving.** Of victims in SquatWait the frame before with the stick still down and nothing
  pressed, 891 froze two thirds and 22 in full; with a press, 124 in full and 8 two thirds; with the
  stick up, all 15 in full. In Squat, whose interrupt cannot stand up, the stick up left 28 of 35 cut.
- **The reading** — the pre-frame state SquatWait: crouched unless the stick is above −0.625 or a
  button pressed; Squat: unless a button pressed; Wait, a Walk or RunBrake: crouched where the stick
  is below −0.6875 and nothing is pressed; anything else, not — is wrong on **273** of the 129,336,
  where the frame before is wrong on **843**. Not modelled: the states whose interrupt opens
  partway, a platform drop out of Squat, a smash fired off a C-stick pushed a frame early. *One of those states modelled
  since (30 Oct 2026; 2e, "The older replays' open hits, read"): a normal Landing, which crouches on the one frame its
  interrupt opens, by each fighter's landing lag off the disc (`landingCrouch`).*

**Built:** `src/replayFlags.mjs` reads each pre-frame's state, stick y and buttons (`readPreFrames`),
kept beside the frame cache as `.cache/frames/*.pre.v8` (and packed from slippi-js's own pre-frames in
`computeDoublesStats`); `src/knockback.mjs` puts `post.crouchedAtHit` on every fighter
(`attachCrouchAtHit`); and the four crouch reads in `src/resolveAttacker.mjs` — the freeze pairing,
the launch channel, and both two-hit rules — take it (`freezeCrouched`, `knockbackCrouched`),
falling back to the frame before, over the two states, where a replay has no pre-frames.
`SDS_NO_CROUCH_AT_HIT=1` restores the old reads, the knockback's through SquatRv included.

**Measured** as `SDS_EXPERIMENTS=crouch-at-hit` (9 Oct 2026, at 901df0f; `.cache/full-cah`,
`.cache/precision-*-cah.txt`), every answer compared (`.cache/answers-thd` and `-cah`,
`.cache/answers-older-thf` and `-cah`):

| | labelled | broken | flinchless |
|---|---|---|---|
| every scoreable replay | 197,399 / 37, 89 open → **197,403 / 35, 87 open** | unchanged | unchanged |
| replays 1-600 (`lastHitBy`) | 92,228 / 22, 60 open → **92,229 / 21, 60 open** | unchanged | — |
| older, past 600 (`lastHitBy`) | 523,023 / 146, 355 open → **523,024 / 146, 354 open** | — | — |

17 answers changed, every one checked on its frames: three errors fixed and three open hits
answered, none broken, eleven the same player by another method — all of them the two-hit rules.

- **A crouch entered on the hit's frame.** The two-hit launch rule's one error since it was built
  (2e, 20250413T191620 f5020): the victim's tech ended into Wait with the stick at −0.988, so the hit
  resolved in a crouch and its knockback was cut — which a Fox's getup attack fits (6 damage, 3.172
  in full, 2.115 cut, 2.115 measured) and the Sheik's up tilt the rule had credited does not. A
  RunBrake with the stick at −1.000 (20260629T223850 f504), and a down aerial's landing ending into
  Wait (20221221T163443 f2861): errors, both. And four where the victim froze exactly as one
  crouched hit — 11.83 freezing 4, 11's 6 cut — which the old read had taken for two hits, the two-hit
  rule answering right by chance; move timing answers them now (20260709T181026 f4904, and three
  older). And one more RunBrake, the same player, by the two-hit rule now.
- **A crouch left on the hit's frame.** A smash fired off the C-stick out of SquatWait (left on
  20250416T212926 f4197 and 20220615T230633 f6697, down on 20260805T195944 f515): open, all three,
  the old read cutting a knockback the game did not; and an A, an X and a stick released, the same
  player.
- **SquatRv.** Three victims in it the frame before, whose knockback the old read cut, the same
  player. Measured alone, the knockback's crouch over the two states with the frame before still
  read (`SDS_EXPERIMENTS=crouch-two-states`) changed no answer of 208,181; it is folded in.

The ledger: 141 → **137** (`.cache/ledger-full-cah.txt`): two hits on one frame 28 → 25, and **not
understood 18 → 17**, f4197 having been there. Made the default and re-measured with no switch set
(`.cache/full-cad`, `.cache/precision-0-600-cad.txt`, `.cache/answers-cad`): every list the same, and
all 303,712 answers.

### A hit's freeze its victim's countdown hides — shipped

*22 Oct 2026, from the throws.* 20260629T230748 f966: a Peach froze 7 landing a hit of her own; on the frame she read 6,
a thrown Jigglypuff's body took her for 6.00, whose freeze is 5, and her freeze read 5 — a countdown, by every rule
that asks whether the victim froze afresh. The record names the Marth who threw the body.

**What the game does** (`fighter.c` at 79b13a3). `Fighter_procCollResolve` sets the victim's hitlag to
`ftCommon_CalcHitlag` of the frame's hit — an overwrite, not the larger of the two — and the countdown is a separate
decrement. So a hit on a fighter already frozen records its own freeze, whatever they had left, and where that is one
below the frame before's, the frame reads as a countdown.

**Counted** (`scripts/probe-hidden-freeze.mjs`, every scoreable replay): 594 hits with real damage on a freeze that only
counted down. On 178 the countdown's value is not the hit's own freeze, and all are answered right; on 416 it is — 413
answered right already, by rules that do not ask, one open (f966) and one wrong (20260715T161309 f14).

**Built:** `victimFroze`, read where a rule asks first whether the victim froze — the thrown body's and the freeze's:
afresh, or a countdown to the value the hit's whole damage freezes, plain or electric, standing or crouched, with real
damage on the frame. Measured (`SDS_EXPERIMENTS=hidden-freeze`, `.cache/full-hfz` against `.cache/full-fin3`), every
answer compared: five open hits answered, every one a thrown body and the record's — f966, and 20220502T164006 f5309,
20220502T193306 f3401, 20220613T184910 f11419 and 20230105T151540 f8879 — and ten right answers moved to the freeze and
the thrown body, the same player each; nothing anywhere turned wrong or open. `SDS_NO_HIDDEN_FREEZE=1` turns it off.
f14 is the same shape, a Jigglypuff's neutral aerial for 9.00 on a Fox the countdown hid, but the item rule took it
first: 2d, "Pikachu's Thunder Jolt by its kind and state".

## 2c. A fourth channel: what the victim's own launch says

Every signal that has misled this work reads the attacker's side of a hit -- their
freeze, their distance, their move's damage. The replay also records the victim's
side of the *result*, and nothing here had used it: `post.selfInducedSpeeds.attackX`
and `attackY` are the knockback velocity the victim took, and the frame cache has
been keeping them all along.

Melee's knockback is closed-form and every parameter is already extracted: all
6,705 hitboxes in `src/data/framedata-disc.json` carry `angle`,
`knockbackGrowth`, `baseKnockback` and `weightSetKnockback`. The angle needs
nothing but the hitbox, so it went first. The **magnitude** turned out to be the
real signal, and it is now a shipped rule -- `src/knockback.mjs` holds the formula
and `resolveViaLaunchSpeed` uses it.

```
KB = (((((p/10 + p*d/20) * (200/(w+100)) * 1.4) + 18) * s/100) + b)
launch speed = KB * 0.03,  shedding 0.051 a frame once the victim moves
```

`p` the victim's percent after the hit, `d` the hitbox's damage, `w` the
**victim's** weight (`src/data/weights.json`, "Weight" rev 2050613), `s` the
hitbox's `knockbackGrowth`, `b` its `baseKnockback`. Weight-set knockback replaces
the percent-dependent part: `p` is fixed at 10 and `d` at `weightSetKnockback`, so
a Shine launches the same at 0% as at 100%.

**Which percent, exactly** — read in the decomp since. `ftColl_80079AB0` computes `p` as
`ftColl_GetDamageCount`, which is the percent before the frame cast to a whole number, plus
`x1838_percentTemp`, the damage every hit landing that frame has added (`ftcoll.c`; the
accumulator is reset every frame in `fighter.c`). So "the percent after the hit" is right
up to the fraction of the percent before it, and on a frame where two hits land it
includes both. `src/knockback.mjs` uses the unfloored percent; what the difference is worth
has not been measured.

*And for an item's hit, `d` is the whole number of its staled damage* — read off the decomp at 79b13a3 in the residue
investigation of 28 Oct 2026: `ftColl_80077C60` logs `size_of_xC = (size_t) raw_dmg`, and for an item `raw_dmg` is the
hitbox's `damage` (`it_8026B1D4`), which `it_80272460` sets staled; `ftColl_8007A06C` passes it as `d`. A fighter's
hit logs `hit0->unk_count` instead, the whole damage as set (`ftColl_80076ED8`; the launch section's "the hitbox's
damage as set"). Checked on seven Samus bomb hits only — 20260715T155526 f697, f698, f712 (crouched, × 2/3), f713 and
f777, and 20260708T165858 f615, each fitting `d` = the staled damage's whole number to four places and none fitting
`d` = 4 (`.cache/debug/wf-f777-kbd.mjs`) — not over the collection; whether the launch rules read an item's `d` so is
not checked.
And on Samus's missile, in scratch by the same investigation (`.cache/debug/wf-f10589-ref-walk.mjs`, the 245 Samus games
read of the main collection and the second set): of the 764 hits a missile's staled figure dealt alone, its owner the
truth and the victim freezing afresh, the 363 whose staled whole number is not the unstaled 5 or 12 fit the launch's
magnitude at `d` = that whole number alone on 342, at the unstaled whole or the staled float alone on none, and at none
of the three on 20 (2e, "Samus's missile among the split's sources").

### Which inputs the formula takes, settled by measuring all three readings

Over labelled hits from single-hitbox moves, 200 replays
(`scripts/probe-launch-speed.mjs`):

| reading | within 2% | of the staled hits |
|---|---|---|
| staled `d`, actual `p` | 66.60% | 45.08% |
| **fresh `d`, actual `p`** | **89.10%** | **88.15%** |
| fresh `d`, fresh `p` | 78.48% | 70.00% |

Stale-move negation cuts the damage the victim **takes** while the knockback comes
off the hitbox's **fresh** figure, against the percent the victim actually ended up
at. The hit that showed it: a Jigglypuff bair dealing a staled 9.36 at 159.03%
predicts 4.898 from the 9.36 and 5.841 from the fresh 12 -- the replay recorded
5.819.

### When the channel can be read at all

A hit freezes both sides, so a victim with **no hitlag on the damage frame was not
hit by an ordinary hitbox** and whatever their launch vector holds came from an
earlier hit, mid-decay:

```
victim froze             n=6181   91.07% within 2%
no freeze, not a throw   n=  74    0.00%
no freeze, a throw       n=  68    7.35%
```

That is the silence criterion, and it is read off the victim rather than modelled --
which is the distinction freezing's own silence took a while to learn (section 2b).
It also explains the strangest row in the item sweep: **10,970 Fox laser hits
reading as a 90-degree launch.** The laser is flinchless, so it launches nobody, and
`attackX` decays to zero before `attackY` does -- leaving pure vertical residue from
whatever hit the victim last.

### Two mechanics the residue named

Both matter because a rule reading this channel treats "your move cannot have
produced this launch" as "your move did not land", so every systematic miss is a
false veto waiting to happen.

- **Crouch cancelling**, ×2/3. Crouched victims fit the plain formula at 17.61% of
  159 against 93.01% for the rest, and 0.67 and 0.66 are the two commonest
  measured/predicted ratios among all misses.
- **One frame of decay**, −0.051. A record written after one frame of it is short by
  a fixed amount, which shows up as a ratio that gets worse the smaller the launch
  -- exactly the 0.93 to 0.98 band.

Together: 89.10% → 90.59% → **91.21%**, and 92-95% across every launch size among
the hits where the victim froze.

### The angle: real, resolved, and subsumed

The angle came first and is still true. Over labelled hits whose move has one
unambiguous, non-Sakurai hitbox angle (`scripts/probe-knockback-angle.mjs`):

```
taking the attacker's facing alone     54.90% within 1 degree
allowing either horizontal sign        91.71% within 1 degree
                                  4 of 3,002 beyond 90 degrees
```

Fox's Firefox at 80 records as 80. Falco's Shine at 84 records as 84. That is the
formula, not a correlation.

**The Sakurai angle is not a wildcard -- it is one of the most determinate.** 361 is
a marker telling the game to compute an angle at runtime, and it is on a very large
share of Melee's hitboxes. Over 14,826 labelled hits from moves whose *only* angle
is 361 (`scripts/probe-sakurai-angle.mjs`):

```
all samples        45 deg 50.25%  +  44 deg 41.45%  =  91.70%
grounded victim    44 deg 84.28%  +   0 deg 11.05%  =  95.33%
aerial victim      45 deg 61.73%  +  44 deg 31.46%  =  93.19%
```

It resolves to **44-45 degrees**, and to **0 only for a grounded victim at low
knockback**. The damage bands confirm that is a knockback threshold: 0 degrees on 10%
of hits under 5 damage, 4% at 5-10, and not in the top five above that.

**Corrected since, by reading the function instead of the distribution.** This section
read the 44/45 split as `atan2` rounding of one value. It is not: they are **two
different branches** of `ftCo_Damage_CalcAngle`, and the real rule is in section 8a
with all four constants read off the disc, three of them measured from replays first.
45 degrees is the airborne case, 44 is the clamp on the grounded ramp, and the
threshold between 0 and 44 is on knockback at about 32 units. The inference from the
damage bands was right about *what* the threshold was and
could not have given its value; the rounding claim was simply wrong, and the aerial
column above shows why it looked true — 31.46% of "aerial victim" samples read 44
because the victim was grounded when hit and airborne by the time the frame was
written.

**The projectile gap is closed too, and needed no new table.** Over all 5,362
replays (`scripts/probe-item-angles.mjs`), the projectiles that launch anybody
overwhelmingly use the Sakurai angle. Falco's laser, on the 12,754 of its hits that
launched anybody, reads 0 degrees on 98% of grounded victims and 45 on 92% of
airborne ones. Mario's and Dr. Mario's fireballs, Luigi's, the Ice Climbers' ice,
Pikachu's jolt and Samus's charge shot all show the same split.

**But on the errors, the angle is dominated.** Expanding 361 and matching within 3
degrees, the angle picks the truth 18 times against 4. The predicted **speed** picks
it **29 times against 2**, and the two together score 27 against 11 -- so the speed
subsumes the angle and the angle only adds false positives. The angle is kept
because it is understood and cheap to re-derive, not because a rule uses it.

> **Superseded (29 Oct 2026; 2e, "A two-hit launch points the credited hitbox's way").** A rule uses it now, in a
> shape this section did not try: not as a discriminator on the errors, where the speed subsumes it, but as a tiebreak
> among candidates that already fit the speed, on a two-hit frame whose old launch is spent — 361 allowed either of
> 8a's branches, the airborne 45 or the grounded angle at the launch's knockback, ramp included; a hitbox into the
> floor, an ice one or a cape's never ruled out; below tumble, a launch laid up a sloped floor allowed. Measured with
> the residue investigation's other readings, every changed answer re-run under each switch alone: one error fixed and
> eleven right answers moved to the two-hit launch, the same player each, all over the older replays; nothing
> anywhere turned wrong or open.

### Why it cannot override, and what it is for instead

On the 92 labelled errors the speed picks the truth 29 to 2, reaching all four
buckets -- including `nobodyConnected` 6/0, where no freeze exists to read, and
`sharedVictim` 6/0, where both candidates really connected. By method:
`move-timing` 13 fixes / 1 cost, `signature-contested` 9 / 0, `trade` 3 / 0.

That looked decisive. The full-corpus net says otherwise
(`scripts/probe-launch-discriminates.mjs`, 27,760 readable hits over 200 replays):

| | | |
|---|---|---|
| exactly one player fits, and it IS the named attacker | 21,830 | |
| exactly one fits, and it is **somebody else** | **78** | the cost the error list cannot see |
| several fit | 946 | no worse than today |
| none fits | 4,906 | silent |

**99.64% where it speaks decisively -- and the chain is already at 99.95%.** A
signal weaker than the chain cannot lead it, and that settles the shape of the rule.
The precision also falls with ambiguity (99.57% at one candidate, 99.07% at two,
97.34% at three) and with a projectile in the picture (94.06% with an item near the
victim against 99.41% without), so the cases it would be called on to arbitrate are
the ones it is worst at.

The number that mattered was elsewhere. The baseline leaves **389 labelled hits open
against 92 wrong** over the whole collection (388 in the run 2b17e56 shipped on) -- more
than four times as many gaps as errors. A method that
only ever speaks where everything else returned nothing cannot turn a right answer
into a wrong one, so that is where it went: last in the chain, after
`resolveViaLandedSignature`.

### What it buys, shipped

Two rules came out of this, and both are in.

`resolveViaLaunchSpeed` is the one above: last in the chain, speaking only where
everything else returned nothing. **154 right for 2 wrong, 98.72%** when it shipped,
closing 40% of the open labelled gap; **179 right for 3 wrong, 98.35%, at HEAD**, after
2d's five attacks and 8b's throw release. When it shipped that was mid-table by precision
among the methods already shipping -- above `signature-contested` (95.94% then, 97.82%
now), `trade` (93.55%) and `needle` (93.94%), below `paired` and `exact-damage`.

`launch-redirect` is the second, and it is the one shape of override that survives
measurement. It is the **third** attempt to improve `resolveViaLandedSignature`; the
two damage-based ones recorded in that function both came out worse, because two
attacks on one frame move the victim's percent once, by the sum, so the damage fits
nobody. The launch vector is written by one hitbox and does not share that failure:

```
signature-contested     449 right, 19 wrong  ->  448 right, 10 wrong
launch-redirect                                     9 right,  1 wrong
```

Nine of that rule's nineteen wrong answers turn right and one right one turns wrong.
That one is exactly the cost the error list could not see -- over the 92 errors alone
this scored 9 fixes and no cost -- and it is why it was netted over the whole set
before being believed.

Together, over the whole collection — all 5,362 replays, the 1,203 that can be scored:

| | right | wrong | open |
|---|---|---|---|
| labelled, before | 197,081 | 92 | 389 |
| **labelled, after 2c** | **197,243** | **86** | **235** |
| labelled, after 2d's fix too | 197,253 | 86 | 225 |
| labelled, after 8b's throw release too | 197,268 | 87 | 209 |
| labelled, after 2e's smash charge too | 197,271 | 86 | 207 |
| **labelled at HEAD**, after 2e's holder transfer too | 197,307 | 81 | 176 |
| broken | 7,171 | 0 | 0 |
| flinchless | 3,468 | 1 | 42 |

From before to after 2c: **162 more hits answered correctly, six fewer wrong, 154 fewer
left open**, with the broken and flinchless channels untouched. Across all three
populations that was **207,882 right against 87 wrong, 99.958%**, from 207,720 against 93
(207,946 against 82 at HEAD).

The two rules' own precision when 2c shipped: `launch` 154 right / 2 wrong (98.72%),
`launch-redirect` 9 / 1 (90.00%). At HEAD `launch` is 174 / 2 — 178 / 3 until section 2e's
holder transfer, which fixed one of its errors and moved four of its right answers to move
timing — and `launch-redirect` 9 / 0:
its one error was a charged smash, and section 2e's smash charge answers it right. On
replays 1-600, scored against `lastHitBy` rather than the attack-instance record, they were
78 / 5 (94.0%) and 1 / 1, before and after section 2e's smash charge, and are 78 / 3 and
1 / 0 with 2e's holder transfer, which fixed three of those errors — still lower than
here, and the rest not examined.

### The same shape on `move-timing`, measured and deleted

Applying `launch-redirect`'s logic to `resolveViaMoveHitFrame` reached 13 of that
method's 45 errors on the error list against one counter-example, so it looked like
the better of the two. Over the whole set it was badly negative:

```
move-timing            4088 right, 45 wrong  ->  4062 right, 31 wrong
launch-move-timing                                 14 right, 26 wrong
every labelled hit   196227 right, 94 wrong  -> 196215 right, 106 wrong
```

The reason is the denominator, and it is worth stating plainly because it is the
general rule for this channel. A launch verdict confirms the named attacker about
91% of the time, so "cannot have produced this launch" is wrong roughly one time in
eleven. `move-timing` answers 4,133 labelled hits at 98.91%; one bad veto in eleven
of the ones it fires on swamps 13 fixes. `resolveViaLandedSignature` answers 468 at
95.94%, and there the same trade wins. **A signal is worth overriding with only
where the rule it overrides is weaker than it is.**

> **Measured again since — and shipped** (22 Oct 2026). The denominator this turned on was the launch's, and the launch
> has since been read the way the game builds it, at float precision (2c, "What the game does to a launch after the
> formula"): "cannot have produced it" is wrong about one time in 550 rather than one in 11 (`launchModelFits`). Asked
> again with a second condition, from the attacker's side: the fighter whose move fits must have frozen afresh on the
> frame, as a hitbox that connects freezes its owner (`ftCommon_CalcHitlag`, as `ownHitlag` reads it), so one who did
> not cannot have launched the victim with it. Counted first (`.cache/debug/overrule-count.mjs`, every move-timing
> answer, 14,771): where move timing's pick cannot have produced the launch and exactly one other fighter's move can,
> the other is the record's attacker on 19 and move timing's pick on 6, all over the older replays, scored against
> `lastHitBy`. Seventeen of the 19 are a fighter hit by a third on the frame their own hit landed — move timing reads
> the third's freeze, unhurt, as the hit's; the other two a Fox's Shine credited over a back aerial landing with it
> (20221126T180609 f6081) and a down aerial from 32 units over a fighter mid-throw who never froze (20220629T210914
> f7732). Five of the six launching fighters never froze; the sixth was a Mario's cape,
> whose launch the model did not read (2c, "What is left"). **Built** in `resolveViaMoveHitFrame`, after its choice.
> Measured (`SDS_EXPERIMENTS=launch-overrule`, `.cache/full-lbp` against `.cache/full-cap`, the cape read, each changed
> answer put to its change): the 19 fixed, each to the record's attacker — two over replays 1-600 (20221126T180609
> f6081, 20221220T193006 f6629) and 17 past 600, 20230107T210328 f8171 among them; nothing anywhere turned wrong or open;
> the scoreable figures unchanged. `SDS_NO_LAUNCH_OVERRULE=1` turns it off. The rule above stands, its terms read
> again: on these frames the launch is now the stronger signal, and the attacker's own freeze fences off its misses.
>
> *Since (29 Oct 2026): move timing's narrowing reads a fighter hit on the frame at their state before, one frame on
> (2e, "A fighter hit mid-attack had their hitbox out for that frame's collisions"), the shape of seventeen of the 19.
> Of the 19 hits answered `launch-overrule` in the arm that reading was measured against (`.cache/precision-*-shtx.txt`:
> 2, 7 and 10 over replays 1-600, 600-1700 and 3000-5356), the null verdict's f7248 (below) among them, 16 were answered
> by move timing or the launch rule with it, 8 each, the same player each (`.cache/debug/attr-rx28/join.txt`): 15 of the
> 19 above, f6629 and f8171 among them, and 20220327T003411 f2007, which the overrule had taken since. The overrule kept
> three: f6081, 20220606T181328 f1260 and f7248. The other two of the 19 above, f7732 and 20220603T170607 f5093, had
> gone to the release-and-hit rule before. Why the projection leaves f1260 to the overrule is not read.*
>
> **And where the pick gets no launch verdict at all** (22 Oct 2026): `launchFits` null, the launch model able to say
> nothing of the move the pick was in. Counted the same way (`.cache/debug/overrule-null.mjs`, 14,736 move-timing
> answers): exactly one other fighter's move fitting, that fighter frozen afresh, on 2 hits, both the record's attacker —
> 20221227T212016 f7248, a Falco whose up tilt clanked (`ReboundStop`) as a Marth's forward tilt landed, and
> 20220601T170948 f8651, a Jigglypuff's forward throw's own hitbox on the fighter it threw beside a Ganondorf landing
> his down aerial — and none move timing's. Measured (`SDS_EXPERIMENTS=launch-overrule-null`, `.cache/full-oni` against
> `.cache/full-fin8`, beside the Ice Shot): the two fixed, and nothing else changed. `SDS_NO_OVERRULE_NULL=1` turns it
> off.
>
> **And a pick whose own freeze contradicts landing the hit — counted, not built** (22 Oct 2026). Three older errors
> are a thrown body landing on a bystander while move timing names a fighter whose freeze only counted down from an
> earlier hit (20220426T205326 f751, 3 → 2; 20230102T000305 f700, 4 → 3; and 20220529T203542 f4901), where landing the
> 6.00 would have set it to 5. Counted over every move-timing answer whose victim froze afresh
> (`.cache/debug/mt-lander-freeze.mjs`, scratch): a pick unhurt, not frozen afresh, its freeze not the damage's lander
> freeze, on 4 — the 3 errors and one right answer, and none over the scoreable replays. The right one breaks the
> premise: 20230104T213129 f10932, a Mario's forward smash hit a Jigglypuff (8.91) and a Sheik (18.00) on one frame and
> his freeze went on counting down, 5 → 4, rather than being set to the 18's 9 — so a fighter already frozen can land a
> hit without its freeze being reset, at least there (one hit, not traced in the decomp). A filter built on the freeze
> would turn that kind of hit away; not built.

### The guards, each measured on its own

Over replays 1700-2999 rather than the whole collection, so that all seven rows are
comparable with each other — the shipped figures above are the full-collection ones:

```
guards                      launch method    open labelled hits
none                        32 right, 5 wrong        351
throw                       31 right, 3 wrong        354
reach                        5 right, 4 wrong        379
throw,reach                  4 right, 2 wrong        382
throw,far                  152 right, 2 wrong        234   <- shipped then
throw,far,hitstun          152 right, 2 wrong        234
throw,far,damage-ceiling    31 right, 2 wrong        355
throw,far,throw-candidate  152 right, 2 wrong        234
```

> **Superseded as the shipped set** (0eaddcc). Once the throw release was readable off the
> disc the table was re-run over the whole collection, and the default became
> `far,throwbox-release`: the release offered to this method, and the `throw` guard
> dropped. That guard silenced the method whenever somebody was throwing the victim, for
> the one reason that a release could not be predicted, and dropping it adds 14 right
> answers at no cost. The re-run is recorded where the guards live, above `LAUNCH_GUARDS`
> in `src/resolveAttacker.mjs`:
>
> ```
> guards                       launch          every labelled hit    open
> throw,far                    164 right,  2 wrong   197253 / 86      225
> throw,far,throwbox           168 right, 13 wrong   197257 / 97      210
> far,throwbox                 181 right, 13 wrong   197270 / 97      197
> far,throwbox-release         179 right,  3 wrong   197268 / 87      209   <- the default
> throw,far,throwbox-release   165 right,  3 wrong   197254 / 87      223
> ```

Three of those are the useful kind of wrong, and all three are recorded in the code
rather than kept:

- **The reach cap is ruinous**, destroying 26 right answers to remove one wrong one.
  The reason is worth holding onto: these are the hits every other rule left open,
  and the rules that gave up on them are the ones that ask about distance and
  timing. Capping this channel by reach re-imposes the very constraint that made
  them open. What makes the launch worth reading is exactly that it does not care
  where anybody was standing. The `far` cap that did ship is a different thing --
  an absolute "no move in the game reaches this far", free at every radius from 40
  to 90, and it exists because one wrong answer was a forward aerial **102.2 units**
  from the victim beating a Shine at 7.8.
- **The damage ceiling cost 121 right answers.** Two attackers landing on one frame
  move the victim's percent once, by the sum, while the launch is written by one
  hitbox alone. The floor is safe; the ceiling was rejecting exactly the
  `sharedVictim` case this channel is best at. The hit that showed it: a Jigglypuff
  whose 7-damage hitbox predicts 4.443 against a recorded 4.427, on a victim who
  took 12.

- **`throw-candidate` only shuffles which two hits this method gets wrong**, so it is
  not a guard here. It does win on the other rule, and that is where it lives: see
  below.

The `throw` guard, while it shipped, asked whether anybody was throwing **this** victim,
not whether anybody was throwing -- the latter is the same condition over-applied, true
nearly always in a four-player game, and it cost 28 right answers to remove 3 wrong. The
guard no longer ships (above).

### Where a throw-state candidate is excluded, and where it deliberately is not

`launchPointsElsewhere`, which `launch-redirect` uses, will not redirect **to** a
candidate who is mid-throw. That player launched their own victim, and a throw
release is its own mechanic rather than a hitbox. It takes `launch-redirect` from 9
right and 2 wrong to 9 and 1, and the labelled total from 197,242 / 87 to
197,243 / 86.

The same exclusion is **not** applied inside `launchFits`, which the additive method
also uses, and the reason is a finding in its own right. **The disc's hitbox against
a throw state is real, and it does hit bystanders.** The single best fit anywhere in
this channel is a Jigglypuff in ThrowForward whose 7-damage hitbox predicts a bystander
Falco's launch to **0.3%** — better than any other prediction measured here. That 7 is the
ordinary hitbox her ThrowF animation creates, not the release: the release is a separate
command at 5 damage (section 8b; both are in `framedata-disc.json`). This paragraph and
7195c28 called it the release before the two had been told apart.
Excluding throw-state candidates wholesale trades that away and, measured, only
shuffles which two hits the additive method gets wrong without changing how many.

Overriding an existing answer should clear a higher bar than adding one where there
was none. That asymmetry is the whole of the difference between the two rules, and it
is why the exclusion sits in one and not the other.

### The errors the two rules make: two at HEAD, and not all understood

> **Heading corrected.** This read "The three errors the two rules make, all three
> understood". There were four, since 8b's throw release added one, and the explanation
> given below for two of the original three does not survive the decomp. Section 2e's smash
> charge has since fixed one of the four, f5784, which left three; 2e's holder transfer has
> fixed f5895, which leaves two.

The original three are each a frame with **two victims hurt and two attackers' hitboxes
connecting** (7195c28) — `sharedVictim`, the shape item 4 of "The path to 100%" traced.
What the launch adds is that it now says *which* of the two the game credited, most of
the time; these are where it does not.

| | what happens |
|---|---|
| `Game_20250425T161538` f5784 (`launch-redirect`) | a Jigglypuff takes **27.55** and is launched 3.425. The truth is a Donkey Kong whose biggest hitbox is 21, which is where "27.55 is two or three hits" came from; DK predicts 2.916 (17.5% off) and a Ness at 5 damage predicts 3.317 (3.3% off). **Not ruled out:** the truth is in state 60, a forward smash, and smashes charge — this project's own exact-damage rule allows up to ×1.4 (`SMASH_CHARGE_BOUND`), and 27.55 is 1.31 × 21. **Confirmed since, and fixed:** it was a charged forward smash, and with smash charge modelled (section 2e) the rules answer it right |
| `Game_20260626T184639` f3906 (`launch`) | a Jigglypuff takes 7.45 and is launched 2.415. The truth is a Fox **Shine** — set knockback, which should be exact — predicting 2.692, 10.3% off. A Peach mid-ThrowForward fits at 1.1%. **Unexplained**. *Open since* (10 Oct 2026): read at float precision ("What the game does to a launch after the formula") the Peach no longer fits, so the rule leaves it — 2e's "Transfer frames" has it as a transfer not settled |
| `Game_20260803T164917` f5647 (`launch`) | a **frame-data gap**, not a rule failure. Fox's state 354 maps on the disc to a 2-damage charge hitbox, so the real 14-damage Firefox cannot be predicted for at all — 172% off — and a Jigglypuff forward aerial 3.3% off wins by default. *Open since* (10 Oct 2026): at float precision the forward aerial no longer fits. *Read since:* not the mapping — 354 is `SpecialHiHoldAir` by the decomp, the charge. The Fox was on the charge's last frame, 42, at f5646, and on f5647 his travel (356, 14 × 0.91 = 12.74) landed on the Falco on the very frame a Jigglypuff hit him, so every rule reads the hurt attacker's state off the frame before — the charge. Of the 53 labelled hits by a Fox or Falco hurt on the frame after a Firefox charge, 52 are right and this is the one open; not built. *Built since (15 Oct 2026; 2d, "A Firefox's travel, landing as its fighter is hit"): answered by exact damage* |
| `Game_20250413T184635` f5895 (`launch`) | arrived with 8b's throw release (0eaddcc): 4.50 damage, the truth 31.6 units away in state 42, the guess 9.1 away. **Explained since, and fixed:** a holder transfer — the Fox was being down-thrown by a Captain Falcon when a hit landed on both; the Falcon took 3, and the Fox 1.50, halved, plus the throw's slot-1 3 (section 2e) |

The explanation first written here for f5784 and f3906, kept for the record:

The first two point at the same unfinished piece of the formula. **With two hits on
one frame Melee applies them in sequence**, so each one's knockback is computed
against the percent *at that moment*, and this implementation only has the final
percent to offer. That is why the truth's own move mispredicts by 10-20% on exactly
the frames where two hits landed. Getting it right would need the order the hits were
applied in, which the replay does not record — but the sequential-percent effect is
at least now a named reason rather than residue.

> **Superseded: this is not what the game does.** `ftColl_8007A06C` computes the knockback
> of every hit logged against the victim that frame in a single loop, each through
> `ftColl_80079AB0` from the same `count + fp->dmg.x1838_percentTemp` read off the victim,
> and keeps the largest (item 4 of "The path to 100%"). Nothing changes the percent
> between entries, so no hit is computed "against the percent at that moment". The
> explanation could never have covered f3906 either: set knockback reads no percent at all
> (the formula at the top of this section, and the weight-set branch of `ftColl_80079AB0`,
> which puts a fixed `x118` where the percent would go). *Traced since:* `x1838_percentTemp`
> is the damage every hit has added that frame, so each entry's knockback reads the same
> total — the whole-number percent before the frame plus all of this frame's damage (see
> "Which percent, exactly", above). Which hit's launch the record ends up naming is the
> open question left on these frames.

The third is a fix waiting in the state mapping, not here.

### What is still open

- ~~**Sequential percent on a two-hit frame.**~~ **Superseded** — see "The errors the two
  rules make" above. Melee computes every hit on the frame against one value and keeps
  the largest; it does not apply them in order against a changing percent. That value is
  traced ("Which percent, exactly"); what stays open is which hit's launch the record
  names.
  (This read: "Melee applies them in order, each against the percent at that moment ...
  this may be a floor rather than a gap.")
- ~~**The horizontal sign is genuinely two-way.**~~ **Solved — see 8c.** This read
  "magnitude is recoverable; direction is not", on the strength of the attacker's
  facing being right only 58.83% of the time. The facing is the wrong thing to ask.
  `ftColl_8007A06C` takes the sign from the victim's position relative to the
  attacker's, and the victim goes away from them, so `attackX` carries the sign of
  `victim.x - attacker.x`. Measured over 115,891 Sakurai-angle hits: **99.78%**,
  against 59.17% for the facing on the same sample. Direction is recoverable, from two
  numbers already in every frame.
- **The residue is about 9%.** Crouch cancelling and one frame of decay took the fit to
  91.21% of single-hitbox hits, and 92-95% where the victim froze; what remains is not
  known to be one mechanic. The clusters left are a measured/predicted ratio near 0.17
  (a victim who barely moved despite a large predicted launch) and near 0.80.
  **Provenance:** both clusters were read off the miss-ratio histogram in
  `scripts/probe-launch-speed.mjs` (`missRatios`: the victim froze, fresh `d`, actual
  `p`, no crouch or decay applied), which counts misses by ratio and keeps no members.
  Nobody has looked at the hits in either cluster. "Held, or sliding on the ground" was
  a guess, and the one mechanism put forward for 0.17, 8d's clamp, is ruled out. Reading
  0.80 as one frame of decay (0.051 a fifth of a launch of about 0.25) is an inference
  from the decay model, not a check on the members.

  > **Superseded** (10 Oct 2026): the residue is what the game does to a launch after the
  > formula, read in the decomp and measured member by member — the next subsection. Read the
  > way this bullet read them, the closest hitbox and no crouch cut, the 2,503 hits between
  > 0.75 and 0.85 are the tumble bounce (1,574), the combine (608), one frame of decay off a
  > launch of about 0.25 (228 — the inference above, right for those) and the jab reset (56);
  > the 25 between 0.12 and 0.22 are the floor slide (16, twelve of them hitboxes at 280°, which
  > keep cos 80° = 0.174 of their launch) and the combine (7). "Sliding on the ground" was
  > nearer than 8d's clamp.

### What the game does to a launch after the formula — read and measured, not built

Chasing two of the residue ledger's seventeen into this channel (10 Oct 2026) found that the
formula at the top of this section is not what the replay records. The replay records
`x8c_kb_vel`, the velocity `ftCo_8008DCE0` makes of the knockback as it enters the damage state,
and between the two the game does several things this section never modelled. Each read in the
decomp at 800752f, through `gh api`, and each constant off the disc:

- **The combine.** `ftCo_Damage_CalcVel` replaces the victim's knockback velocity only if they
  were last hit fewer than ftCommonData `xFC` frames ago — **10** on the disc — by
  `dmg.x18ac_time_since_hit`, set to 0 entering a damage state and counted up in `fighter.c` under
  a guard the decomp leaves unnamed (`x2219_b5`), the one the knockback's decay sits under too.
  Otherwise it combines with what is left of the old velocity, a component at a time: opposite
  signs add, the same sign keeps the larger. The old velocity has lost one frame's decay by then.
- **The slide.** A grounded victim launched into the floor below tumble — the knockback times
  ftCommonData `x154` (0.4) under `x160` (32), so under 80, `knockback.mjs`'s `TUMBLE_THRESHOLD` —
  stays on the ground: `xF0_ground_kb_vel` takes the launch's x and the velocity is laid along the
  floor, (x, 0) on a flat one.
- **The bounce.** At tumble, a launch more than ftCommonData `x1E8` (10°) into the floor has its y
  reflected and cut to `x1EC`, **0.8**.
- **The jab reset.** A fighter lying down — `DownBound`, `DownWait` or `DownDamage`, either way up —
  hit for under ftCommonData `x428`, **7**, on the frame goes into `DownDamage` through
  `ftCo_8009F184`, which calls `ftCo_8008DCE0` with the tumble branch forced: the launch bounces at
  any knockback (`ftCo_DownDamage.c`).
- **Air.** An airborne victim in a jump, a fall or an air dodge for whom
  `ftCo_Damage_CheckAirMotion` holds — an input test, `x680` and `x684` against `x18C` and `x1C`,
  not read further — has the knockback cut to `x190`, **0.95**.
- **The cape** (traced 22 Oct 2026; "What is left", below). A hit with the cape element is not launched by the formula
  at all: a fixed **2.0** in the air, or **2.25** laid along the floor, along the hitbox's angle.
- **Traction.** A victim sliding on the ground sheds their knockback at their own
  `co_attrs.ground_friction` times ftCommonData `x200` (1) a frame — 0.025 for Luigi to 0.10, every
  character's read off their `Pl*.dat` (`ftData` attributes +0x18, each file's weight checked at
  +0x88) — not the airborne 0.051 (`fighter.c`'s physics step). It shows where a later hit combines
  with what is left: a Marth forward tilt's 1.1275 across a sliding Sheik's 0.993 less her 0.08,
  0.2145, against a recorded 0.2148.
- **And before the velocity,** `ftCo_Damage_CalcKnockback` cuts the knockback of a crouching victim
  (2b), multiplies it by `kb_smashcharge_mul`, **1.2**, for one charging a smash, and takes armour off
  it. The formula's `d` is the hitbox's damage as set, a whole number with the smash charge in it,
  or a special's computed damage (2e, "Damage the hitbox tables do not carry"). And a hitbox's damage
  can change while it is out — "Adjust Hitbox Damage", which `framedata-disc.json` keeps as each
  window's own damage and no lookup returns: a Link up aerial is 16 on its frames 5-7 and 12 on 8-49.
  *For an item's hit `d` is instead the whole number of its staled damage (the note under "Which percent, exactly", read
  28 Oct 2026; 2e, "Samus's missile among the split's sources").*

**Measured** (`scripts/probe-launch-residue.mjs`, every scoreable replay, 10 Oct 2026;
`.cache/probe-launch-residue-final.txt`): every labelled hit where the victim froze and the record's
attacker's move predicts a launch — a held or thrown victim, an attacker mid-throw and any item of
theirs within 40 units left out — **159,439** hits; the percent as "Which percent, exactly" reads it,
the crouch off `post.crouchedAtHit`. A launch counts as reproduced only within 0.2% + 0.002, which is
float precision: a looser band would let the mechanisms explain each other's members. The combine
is tested backwards, the new launch recovered from the recorded vector and the old one, so it needs
no angle.

| reproduced by | hits |
|---|---|
| the formula, or one frame of decay off it | **139,213** (87.31%) |
| the combine | 8,712 |
| the slide | 6,607 — 6,589 of them hitboxes at 290° |
| the bounce | 3,094 |
| air, ×0.95 | 545 |
| the attacker's charged smash, `d` the charged damage cut to a whole number | 376 |
| a crouch `post.crouchedAtHit` did not see: two thirds, exactly | 331 |
| the slide, the bounce or air, then the combine | 73 |
| a computed special's damage | 62 |
| the jab reset | 61 |
| a victim charging a smash, ×1.2 | 58 |
| a hitbox's adjusted damage | 16 |
| **not reproduced** — 77 within 3%, 214 not | **291** |

So the launch is reproduced to float precision on **99.82%** of the hits that predict one — 99.61%
leaving out the crouches, which are an input read wrong rather than a mechanism.

**The combine's boundary.** Where only one of replacing and combining fits the recorded vector,
the old knockback over 0.3 a frame, by the frames outside hitlag since the victim's last hit as the
probe counts them: at 5 to 8, replacing fits 1,774 and combining 2; at 9 to 14, combining fits
1,635 and replacing 29. Counted over every frame instead, the combine fits 16 of the 1,556 hits at
10 and 11 frames. So the count skips hitlag — `x2219_b5` being the hitlag flag is inferred from
that, not a name the decomp gives — and the probe's count runs one short of the game's 10, which is
not traced.

**What is left** (291, by the move the record's attacker was in): Luigi's Cyclone (`SpecialLw`,
357), 34, a few percent over every hitbox of its own — not read; Fox's Firefox (354), 27, the
frame-data gap "The errors the two rules make" records; Pikachu's Thunder Jolt, 18, a projectile the
probe takes for its owner's body. Across the moves, 26 are ×1.2 exactly — victims charging a smash
the probe's test (the animation counter still for two frames) missed — and 18 the slide's speed
exactly along floors steeper than the 31° the probe allows, several at 45°, which Pokémon Stadium's
transformed floors may be (a guess: the stages are not checked). *Read in part since (29 Oct 2026; 2e,
"A two-hit launch points the credited hitbox's way"): the two-hit angle's port read the stage off the Game Start for a
handful of floor-laid launches, in scratch — Pokémon Stadium (stage 3) for the second set's at 18.43 to 45.00, the
victim grounded on the hit frame by `isAirborne`, and Yoshi's Story (stage 8) for two at 11.77 in the main collection;
whether these 18 lie on such floors is not checked.* One is a Dr. Mario's cape, whose
element, 10, is `HitElement_Cape` (lb/forward.h), and `ftCo_DamageFall.c` returns before any damage
state for it, as for `Disable`, `Nap` and `Sleep`: the victim keeps their state and a fixed 2.0 at
110° whatever their percent — where that velocity comes from is not traced. *Traced since (22 Oct 2026):*
`ftCo_8008EC90` hands a cape hit to `ftCo_800C3538`, which — unless the victim's `x2222_b2` is set or their
`x2071_b0_3` is 9 to 11, neither read further — calls `ftCo_800C3598` and returns before the launch; that one sets the
velocity at a fixed speed along the hitbox's angle (`ftCo_Damage_CalcAngle`), its x signed by the side the victim is
on and not negated again, so a 110° hitbox sends a victim on the attacker's right away at 70°: ftCommonData `x64C`,
**2.0**, for an airborne victim, and `x650`, **2.25**, for a grounded one, laid along the floor (`ftCo_Damage.c`,
`ftCo_DamageSong.c`, `ftCo_0C35.c` at 79b13a3; both read off the disc by `scripts/read-ftcommondata.mjs`, which prints
them since). Counted (`scripts/probe-cape-launch.mjs`, every replay): of the hits beside a Mario or Dr. Mario caping,
both frozen afresh, the launch is 2.0 exactly on 294, 2.25 × |cos 110°| on 257, one of those combined with the last
launch on 25, and neither on 14, twelve of those the record naming another fighter; on 209 of the grounded ones the
record names nobody, why not read. The launch model reads it (`CAPE_ELEMENT` in `src/knockback.mjs`, in
`launchModelFits`). Measured (`SDS_EXPERIMENTS=cape-launch`, `.cache/full-cap` against `.cache/full-fin5`): no answer
changed — every cape hit was answered before a launch verdict decided it — and beside the move-timing overrule ("The
same shape on `move-timing`") it keeps a cape's right answer, 20221221T182304 f5284, from being overruled.
`SDS_NO_CAPE_LAUNCH=1` turns it off. Read beside it and flagged, not changed: the disc table's element names are wrong
from index 5 against `HitElement` (`lb/forward.h` at 79b13a3) — `scripts/extract-hitboxes.mjs` calls Ice "darkness",
Nap "screw", Sleep "poison" and Catch "sleep" — which nothing reads but "electric", right at index 2; the cape is
stored by its number, "10". *Fixed since (24 Oct 2026):* the table carries `HitElement`'s names in its order (normal,
fire, electric, slash, coin, ice, nap, sleep, catch, ground, cape, inert, disable, dark, scball, lipstick, leadead), and
the disc's own moves bear the order out — index 8 is every grab and Captain Falcon's dive, 6 Jigglypuff's Sing, 4 the
Marios' coin punch, 10 Mario's cape and Dr. Mario's sheet, 13 Mewtwo's attacks. `framedata-disc.json`, rebuilt, differs
from the old in 700 hitboxes' element and nothing else; the item readers share the table; `CAPE_ELEMENT` is "cape".
No answer changed (`.cache/full-hel` against `.cache/full-obic2d`, both scored sets, 0 of 888,807). The rest are 78 hits in
59 moves of one or two each, not looked at. One game's nine misses, all one Link's
(20250413T173950), had looked like a setting on the player: they are six adjusted damages and three
down-aerial hits of 8 that no window carries, and that game's handicap and offense and defense ratios
are the defaults on all four players (slippi-js parses them: handicap 9, the ratios 1, the scale 1),
so not that.

**Not built.** The launch rules — `resolveViaLaunchSpeed`, the two-hit launch rule,
`launch-redirect` — still compare the formula's speed within 3%. What reading the launch this way
would buy them is not measured, and a mechanism being right about Melee has not always paid as a
rule here: the reach cap, the damage ceiling and the side veto were each right and each lost.

> **Shipped since** (10 Oct 2026, at 326cefd measured, then made the default): `launchFits` and the two-hit
> launch rule read the launch this way, at float precision (`launchModelFits`, `src/resolveAttacker.mjs`;
> `recordedLaunchSpeeds` and `combinedLaunchRange`, `src/knockback.mjs`; `SDS_NO_LAUNCH_MODEL=1` turns it
> off). Measured as `SDS_EXPERIMENTS=launch-model-exact`, every answer compared:
>
> | | labelled | broken | flinchless |
> |---|---|---|---|
> | every scoreable replay | 197,415 / 33, 77 open → **197,429 / 31, 65 open** | unchanged | unchanged |
> | replays 1-600 (`lastHitBy`) | 92,232 / 20, 58 open → **92,236 / 18, 56 open** | unchanged | — |
> | older, past 600 (`lastHitBy`) | 523,045 / 145, 334 open → **523,081 / 130, 313 open** | — | — |
>
> On the scoreable replays three errors go — a move-timing guess and this section's two old launch errors,
> f3906 and f5647, which go open — thirteen open hits are answered, all right, nine of them the residue
> ledger's seventeen, and one open hit is answered wrongly: 20250418T230259 f3134, a Sheik hit by a Falco's
> up-throw lasers, whose launch the lasers' own hitboxes set and a Jigglypuff's down aerial reproduces by
> chance — through the combine, whose recovered speed is one number there. On the older replays seventeen
> errors go and none come: the two-hit launch rule's errors there fall from 12 to 0 and the launch rule's
> from 5 to 0. The model at the channel's old 3% gave the same outcomes over replays 1700-2000 and is
> deleted. Made the default and re-measured with no switch set (`.cache/full-lmd`, `.cache/precision-*-lmd.txt`):
> every answer the same as the arm's.

## 2d. The labelled hits nobody answers: 235 when mapped

Since section 2c closed 154 of them, the hits the rules leave **open** are the largest
unexamined population here: **235 against 86 answered wrongly** when this was written,
nearly three to one — 176 against 81 at HEAD, after this section's own fix, 8b's throw
release, and 2e's smash charge and holder transfer. (This heading also carried the count
at the time, "209 now", which went stale with the next run; it is in the body instead.)
They had been counted and never written down — the same mistake this project already
fixed once for flinchless hits, and `scripts/validate-instance-truth.mjs` says so in
its own comment one line above where the omission was. The validator now writes
`instance-open-labelled.json`, and this is the first look at them.

Two fields were added for it, because they separate the classes a rule would have to
treat differently: whether the disc has **any** hitbox for the state the game's named
attacker was in, and whether they were on one of that move's real hit frames.

```
does the disc have a hitbox for the truth's state?      131 yes    104 no
  a hitbox and on a hit frame                            88
  a hitbox but not on a hit frame                        43
  no hitbox and not on a hit frame                       86
  no hitbox but on a hit frame                           18   <- framedata says yes, the disc says no
did the victim freeze?                                  193 yes     42 no
distance from victim to the named attacker     0-10  60   10-20  97   20-30  24
                                              30-60  42   over 60 12
items on the frame                       none 122    1-3  85    4 or more 28
```

That last row of the first block was the cheapest thing on this list and it is now
closed — see "Five attacks nobody could see" below. It took the pile from 235 to
**225** and the `launch` method from 154 right to **164, still 2 wrong**. The counts
above are the 235 as first measured, because the two sub-sections that follow were
written from them.

By character: **Fox 66, Falco 32**, Jigglypuff 32, Peach 21, Sheik 18, Marth 14,
Captain Falcon 14, Luigi 9, Samus 7, Kirby 6, Donkey Kong 5, Ganondorf 3. Fox and
Falco are 42% of the pile on their own, which is the projectile signature.

By action state, the top of the list: **69** (22, down aerial), **66** (16, forward
aerial), **88** (15, DamageFlyN — the attacker in hitstun), **220** and **221** (11
each, back throw and up throw), **44** (10, first jab), **67** (10), **360** (9,
Shine), **85** (8), **187** (8), **219** (7), **237** (7), **356** (6, Firefox).

### The throw states are two different mechanics, and one is a data gap

34 of the 235 have the game naming a player in or just out of a throw. They split
cleanly on distance:

| | n | what it is |
|---|---|---|
| **over 25 units** | 18 | Fox and Falco only, states 220 and 221, damage 1.70-7.82, **no disc hitbox on any of them**, 27 to 53 units away. Fox's and Falco's back and up throws fire lasers, and this was read as one or two staled lasers landing on a bystander across the stage. **Two corrections:** a throw's laser deals 2 fresh, not 3 (SSBWiki by revision, cited at `resolveViaThrowLaser`, and `projectileDamages` credits it with 2), and one or two lasers cannot reach the 7.82 at the top of the range, so that reading does not cover all 18. Not re-examined. Some have **no item on the frame at all**, so the laser had already despawned — the "credit a projectile whose item is gone" case the flinchless section names too |
| **25 units or under** | 16 | the whole cast, states 219-222, damage 2-12, **13 of 16 have a disc hitbox** and 15 of 16 froze the victim, so the launch channel is readable on them |

That second group looked like the lever: a throw release's own hitbox catching a
bystander, close range, victim frozen, disc data present. It is not, and the
measurement says so plainly — for each of the 16, asking which players' moves fit the
recorded launch:

```
nobody fits                              12
one fits and it is the WRONG player       2
two fit, the truth among them              1
the victim did not freeze                  1
```

**Twelve of sixteen have no candidate fitting at all**, which is the channel being
honestly silent rather than a rule failing to fire. A throw release's knockback is **not**
the throw state's ordinary hitbox: the release is its own mechanic with its own
parameters, and at the time of this pass `framedata-disc.json` held none of them.

> **Superseded.** This section then concluded that the parameters were "simply not in the
> data" and called for an extraction job against the decompilation. **Wrong on both
> counts.** They were on the disc, in a command the extractor already walked past with
> the correct length, and section 8b reads them: 329 throw hitboxes, confirmed 17 times
> against this project's own vendored release damages. The claim was a guess about where
> data was *not*, written as a finding — see the second rule in `CLAUDE.md`.

The one close-range case where the truth's hitbox *does* fit is the 0.3% Jigglypuff
ThrowForward hit from section 2c, and it is why throw-state candidates are not
excluded from the additive rule. **A throw state can carry a real hitbox that hits
bystanders, and it can also carry a release whose knockback is nowhere in the data.**
Both are true, which is why this class needs data rather than a rule.

> **Superseded in its second half** by section 8b: the release's knockback *is* in the
> data — command 34 on the disc, now extracted — and offering it to the launch channel
> answered 15 more hits for one more error. (The 7-damage hitbox in that Jigglypuff hit
> is her ThrowF animation's ordinary hitbox, not the release; see section 2c.)

### Fixed: five attacks nobody could see

The "framedata says yes, the disc says no" row turned out to be a real gap, and the
cheapest fix in a long time. `UNIVERSAL_MOVE_KEYS` maps an action state to a key in
the vendored frame data and the disc lookup goes through that key's `subactionIndex`.
The vendored data has **no entry for a floor attack, a ledge attack or a pummel**, so
five states resolved to null and `getMoveHitboxes` answered "no hitbox for this state"
— while the disc has held their hitboxes all along:

| state | attack | Fox's entry |
|---|---|---|
| 187 | floor attack, face up | `ACTION_DownAttackU`, 6 hitboxes, 6% |
| 195 | floor attack, face down | `ACTION_DownAttackD`, 6 hitboxes, 6% |
| 256 | ledge attack, over 100% | `ACTION_CliffAttackSlow`, 3 hitboxes, 8%/6% |
| 257 | ledge attack, under 100% | `ACTION_CliffAttackQuick`, 3 hitboxes, 8%/6% |
| 217 | pummel | `ACTION_CatchAttack`, 1 hitbox, 3% |

The state ids are the decomp's, derived rather than counted off a list:
`src/data/move-ids.json` gives `FtMoveId_DownAttackU` as move id 50, and the common
state carrying move id 50 is 187. The check that it is right is independent — the
pummel reads 3%, which the test suite already asserts against the game's own files
for every character.

The disc is matched by subaction **name**, not index, and that distinction is the
trap: the two coincide for the floor attacks (subaction 187 *is* `ACTION_DownAttackU`)
and do not for the rest — Fox's `CliffAttackSlow` is subaction 221, which as an action
state is his up throw.

**+10 right answers, no new errors**, `launch` 154 → 164, open labelled hits 235 → 225.

The four that remain in that row are Captain Falcon and Ganondorf in **state 356**, and
they are not a mapping bug. `special-states.json` maps it to subaction 310, and the disc's
entry there creates no ordinary hitbox; 356 is the throw at the end of Falcon Dive.

> **Corrected.** This said the damage was "applied directly rather than through a hitbox".
> It is applied through a **throw** hitbox, which is a different command — section 8b
> reads it, and Falcon Dive's release is 12 damage at the Sakurai angle with the fire
> element, Ganondorf's 15. The mistake was inferring the absence of a mechanism from the
> absence of the one mechanism being looked for.

### What the rest of the pile looks like

- **104 with no disc hitbox for the named attacker's state at all.** Items, throws,
  hitstun and the 18 states with no frame data (section 3). Nothing here can predict a
  launch for these, so the launch channel is structurally silent on 44% of the pile.
  Since 8b that no longer holds for the throws: their releases can be predicted, which
  is where 8b's 15 answers came from.
- **88 with a hitbox AND on a real hit frame.** The attacker was demonstrably
  mid-attack with a hitbox out and the resolver still declined. This is the genuine
  ambiguity class, and it is where more than one candidate fits: exactly the shape
  item 4 of "The path to 100%" traced to two attackers on one damage event.
- ~~**18 where `framedata.json` has hit windows for the state but the disc has no
  hitbox.**~~ **Done** — see "Fixed: five attacks nobody could see" above. It was a
  real mapping gap on 14 of the 18 and a different mechanic on the other 4.
- **42 where the victim never froze**, so no launching hitbox touched them this frame
  and the launch channel must stay silent by construction.

None of this is 86 errors' worth (87 at HEAD) of hidden accuracy — an open hit is already the
honest answer, and section 2c's own measurement showed that turning opens into answers
costs errors at a rate that has to be watched. It is the map of where the remaining
mechanisms are, which is what this section did not have before.

### A thrown body that lands while its thrower is still shooting it

The residue ledger's throw class (37 at 7793e5a) is mostly one shape: a bystander hit for
6.00 and frozen 5, open, credited by the record to a Fox or Falco in their back or up throw.
On the frame, the fighter they had thrown flies through the bystander — a thrown body is a
hitbox of the thrower's (`resolveViaThrownCollision`) — and takes 1.52 to 1.82 from the
thrower's own lasers at the same time: Fox and Falco shoot the fighter they have just
thrown (`resolveViaThrowLaser`). The collision rule skips a flyer who took damage on the
frame, as having been hit rather than doing the hitting, a guard against a third party's
attack whose freeze would pass for the body landing. A shot from the thrower's own Blaster
is not that: it is the throw's own damage.

**The population** (`scripts/probe-thrown-body-lasers.mjs`, every scoreable replay, blinded
and masked as the harness masks): every hit on a fighter frozen fresh beside a flyer frozen
fresh too, within the collision rule's reach, who took damage on the frame — not their
release frame — whose thrower was still throwing with a Blaster of theirs within reach, or
one of its shots, and whose damage the Blasters out could have dealt. **91 hits, all 91
credited to the thrower.** The chain answered 80 of them, all right — mostly by exact
damage — and left 11 open. The shots matter as well as the Blaster: in one of the eleven
the Blaster sat 33 units from the flyer, past the throw-laser rule's reach, while the shot
it had fired was 14 from them the frame before and gone on the frame.

**The rule:** the collision rule's guard lets such a flyer through (`shotByOwnThrower`).
`SDS_NO_THROWN_SHOT=1` turns it off.

**Measured** over the whole collection (`.cache/full-ts` against `.cache/full-tf2`): labelled
**197,361 / 47, 141 open → 197,372 / 47, 130 open**, broken and flinchless unchanged — the
eleven answered, every one right, and no other answer changed. Replays 1-600, scored against
`lastHitBy`: 92,208 / 25, 82 open → **92,214 / 25, 76 open**. Of the 7,746 hits there on a
fighter frozen fresh beside another hurt and frozen on the same frame, eight answers change:
six open hits answered and two the launch rule already had right, all eight the thrower's by
`lastHitBy`, each checked on its frames — every one a Fox's back or up throw, a bystander
hit for 6.00, the flyer taking 1.74 to 1.82 — and in five of them the Blaster sat 38 to 55
units from the flyer with only its shots in reach.

*Seen and not examined:* the flyer freezes 7 where the lasers are Fox's and 4 in the one
Falco case, where a 6-damage hit would give its attacker 5.

### A throw's release, staled as the throw wrote it

The next shape in the throw class: a thrown fighter taking exactly their release — a Peach's
forward or back throw's 8.00 or 9.00, a Sheik's 2.00, a Falco's 3.00 — and freezing 5 as their
body hits a bystander for 6.00 on the release frame. Open, or once wrong. The throw rule
turns these down in `releaseDamageOnly` because the bystander was mid-attack (an aerial or
its landing), as possibly having traded with the flyer — a guard added after four real
errors on replays 401-600.

**The population** (`scripts/probe-release-trade.mjs`, every scoreable replay, blinded and
masked): 100 hits on a fighter thrown the frame before, frozen fresh, with no more than the
release and a bystander in the guard's reach hit mid-attack. The record names **the thrower
on 99, the bystander on none**, and somebody else once. On 92 of the 99 the damage is exactly
the release at the thrower's staling, and the other one is not.

**Why exact damage missed them.** Its thrown-fighter branch staled the release by the table
on the release frame, and on all six the chain got wrong or left open, that table already
held the throw itself — 0.91 — while the damage was the release at 1.00. Section 2e's decomp
read says why: a throw's hitboxes are staled when the throw *writes* them, on its first frame
(`ftColl_8007ABD0` through `ft_80089228`), and Sheik's, Peach's and Falco's throws land a
hitbox of their own mid-throw, which pushes the throw into the queue before it lets go. So
the release wants the table before the throw's own push — the `beforeOwnAttack` reading
exact damage's general loop already gives every other move. With it, the six go right and
the chain is right on all 100. The guard is left as it was: nothing here needed it narrowed.
`SDS_NO_THROW_WRITE_STALE=1` turns it off. *The guard has been narrowed
since (29 Oct 2026): a bystander hit mid-attack counts as a possible trade only with a
window of their move out, where the disc gives their move windows (2d, "Ness's bat and yo-yo
make no hitbox, and an attack with none out trades with nobody").*

**Measured** over the whole collection (`.cache/full-tws` against `.cache/full-ts`): labelled
**197,372 / 47, 130 open → 197,381 / 45, 123 open**, broken and flinchless unchanged, and no
other answer changed. Besides the six, three more, each checked on its frames: a Marth
whose thrower shared the throw state with a Donkey Kong lifting somebody else, a Falcon whose
body landed on a Marth a Sheik was holding — 6 halved to 3.00, freezing the Sheik with him,
whom the freeze rule had named — and a Falco who took a Peach back throw's 9.00 exactly.
Replays 1-600, scored against `lastHitBy`: 92,214 / 25, 76 open → **92,217 / 24, 74 open**;
of the 5,944 hits on a thrown fighter there, three answers change, all to the thrower: two
releases whose body landed on a bystander mid-attack, and a Fox whose body ran into a Marth's
Counter, both frozen 11, which the freeze rule had given the Marth.

*Not explained:* that Falco froze 5 on taking the 9.00, with nobody else touched — a hit of 9
freezes 6.

### What is left in the throw class (17 at 62cf1ac), looked at and not built

- **Throw lasers the throw-laser rule turns down — nine.** Two are two and three Falco shots
  vanishing on the victim on one frame (3.64, 5.46), over the rule's cap of one Blaster's
  worth: the cap counts Blasters, and the shots themselves are better evidence, as the
  thrown body showed. Three have the Blaster 30 to 32 units off, at the rule's 30-unit edge,
  with no shot left in the item list — a shot that hits on the frame it is fired never
  reaches it (`attackerByInstance`'s notes); widening the reach would be tuning unless the
  shot's first-frame travel is read. One thrower had been hit out of the throw by the time the
  shot landed, so is no longer "still throwing". Two are a Luigi standing on a Falco's
  down-throw Blaster. *The edge three and the thrower hit out of the throw, read since: 2d, "A throw's shot on the
  frame it is fired" (20 Oct 2026) — the first-frame travel, off the disc.*
  *And the cap, built since (29 Oct 2026; 2d, "A throw's shots land each on its own, two on one frame"): it counts the
  owner's shots that can land on the frame at a throw shot's 2, the Blasters' allowance kept as its floor. Which hits
  the 3.64 and the 5.46 were is not recorded here, and whether the cap answers them was not checked.*
- **A throw's own hitbox and release landing on the frame the thrower is hit** — three (a
  Peach's 8 and 2, a Jigglypuff's 7 and 5, a Fox's 3 and 4 with a Shine's half): the throw
  rule's `throwHitboxConnected` asks the thrower to be still throwing on the frame (section
  2e's transfer frames, "Not explained by either"). A fourth, another Jigglypuff forward
  throw, is 13.00 — not 12 — and not looked at.
  > **Superseded** (23 Oct 2026; 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit"). Only
  > the Jigglypuff's was a release: her forward throw lets go on frame 10, the frame her own 7 comes out, and a Sheik's
  > neutral aerial rode on both, unhalved — 4.55, 6.37 and 8.28. The Peach's and the Fox's were a frame short of
  > letting go (15 and 11): the throw's own hitbox, a striker's hit halved, and the transfer. The order the game runs a
  > frame in, read off `fighter.c`, explains all three, and the readings built on it answer them; the throw rule's
  > test was not the lead. The fourth is not in the ledger at 33073a0; when it left is not recorded.
- **Two Samus hits** and **two Marth throws**, not looked at.
- **A thrown body past the 30-frame edge** — the ledger's 20250420T221846 f4203 (from not
  understood). A thrown fighter's hitbox is switched off in the damage-flight physics once their
  knockback falls below ftCommonData `x1C8` — **2.3 a frame, read off the disc** (`ftCo_Damage.c`:
  `|x8c_kb_vel| < x1C8` calls `ftColl_8007AFF8`) — not after a number of frames. A Ganondorf
  up-throw at 135% put the Fox at 4.13 a frame, over 2.3 for about 36 frames at 0.051 a frame, and
  he landed on a Marth at frame 32 still at 2.55. `THROWN_COLLISION_LOOKBACK` stands in for the
  speed with 30 frames. ~~Not built.~~ *Built and shipped since* (10 Oct 2026; `throwerOf`,
  `SDS_NO_THROWN_SPEED=1` turns it off): past the 30 frames the walk back to the throw goes on while the
  flyer is still at 2.3 or more. The population (`scripts/probe-thrown-speed.mjs`, the release frame and
  frames the thrower froze left out): beyond 30 frames, 13 hits credited to the thrower with the flyer at
  2.3 or more and none below it. Measured (`.cache/full-tsp`): labelled 197,437 / 30, 58 open →
  **197,438 / 29, 58 open**, this hit fixed; replays 1-600 two errors fixed, the older replays two; no
  answer turned wrong, and 74 right answers moved to the thrown rule from `thrown-signature`, which had
  been catching bodies past the 30 frames.

### A laser's beam, read off the disc — shipped

Phase 2's next item, the items (the ledger's largest class, 47 hits at 3a23e1e). `resolveViaItem`
credits a projectile that vanishes on the victim's hit frame within `ITEM_HIT_RADIUS` of where the
victim stood — 23 units, raised from 15 for Fox's lasers (section 2, "every long-range flinchless hit
was the same laser"). Five of the open item hits were Falco lasers that vanished on the hit frame
**27 to 33 units** off, some moving away from their victim: refused by the radius.

**A laser is a line of hitboxes, read off the disc.** Its item script (state 0, the Blaster's shot)
creates four in a row along its model's z axis, behind its root: Fox's at z −0.78, −3.64 and −6.51
(a fourth at −14.06 for its first frame only), Falco's at −0.78, −3.64, −6.51 and −9.38, all of size
1.17 (`scripts/read-reflection-data.mjs`, which now decodes each hitbox's bone and offsets as
`it_802790C0` places them, `itanimlist.c` at 79b13a3). And the model's z axis stretches as it
flies: `Item_UpdateRayAnimation` (`it/kinds/inlines.h`) grows its scale by `|speed| / 11.25` a frame
from 0 to `FoxLaserAttr`'s scale — **3.0 on the disc for both**, Fox's laser living 35 frames and
Falco's 100. So at full length the last hitbox trails the recorded position by 6.51 × 3 = **19.5
units** for Fox's and 9.38 × 3 = **28.1** for Falco's. A radius about the recorded point fits Fox's
by luck and is short of Falco's last 9 units of beam.

**Measured first** (`scripts/probe-laser-reach.mjs`, every scoreable replay, each laser that vanished
on a victim's hit frame, its owner against the record): within 23 units, Falco's 5,210 / 46 and Fox's
6,619 / 10. Beyond 23, where the beam reached the victim — the victim's body a segment from their
feet 14 up, the laser's hitboxes a segment from its last one at its scale then to its root carried
one frame on, the two within 10 — **Falco's 351 / 1 and Fox's 61 / 0**; beyond 23 and out of reach,
half the time. The body's height and the reach are measured, not read: far hits on the record's
attacker's laser pass between about 10 below a fighter's feet and 24 above them, and a body 12 to 16
high within 12 to 8 credits the same hits. A band across the laser's line — the first form built —
has that shape only for a laser flying sideways, and let one wrong Fox laser through that the
capsule does not.

**Built:** a laser that vanished beyond the radius counts where its beam reached the victim
(`inLaserBeam`, in `resolveViaItem`). `SDS_NO_LASER_BEAM=1` turns it off.

**Measured** as `SDS_EXPERIMENTS=laser-beam` (9 Oct 2026, at 3a23e1e; `.cache/full-lb`,
`.cache/precision-*-lb.txt`), every answer compared (`.cache/answers-cad` and `-lb`,
`.cache/answers-older-cah` and `-lb`):

| | labelled | broken | flinchless |
|---|---|---|---|
| every scoreable replay | 197,403 / 35, 87 open → **197,408 / 35, 82 open** | unchanged | unchanged |
| replays 1-600 (`lastHitBy`) | 92,229 / 21, 60 open → **92,230 / 20, 60 open** | unchanged | — |
| older, past 600 (`lastHitBy`) | 523,024 / 146, 354 open → **523,030 / 146, 348 open** | — | — |

36 answers changed, every one checked on its frames: twelve open hits answered, one error left open
instead, none broken, 23 the same player by the item rule. Each is a Falco laser whose beam reached
its victim 16 to 36 units behind its root — among them frames where two of one Falco's lasers landed
and only the nearer had been counted, which the rule's damage cap had then refused, the shape
`resolveViaItem` already describes (20260712T171527 f3017). The error left open: two Falcos' lasers
vanishing together at a game's start, the one the record names passing through its victim's head
20.6 units behind its root, the other nearer and below the victim's feet; counted alone, the nearer
had been credited, and with both the rule's two-owner guard declines (20221221T163229 f5). The
ledger: 137 → **132** (`.cache/ledger-full-lb.txt`), items 47 → 43 and throws 16 → 15 (an up-throw's
lasers, 20260803T171931 f6786). Made the default and re-measured with no switch set
(`.cache/full-lbd`, `.cache/precision-0-600-lbd.txt`, `.cache/answers-lbd`): every list the same,
and all 303,712 answers.

**Not built, and why.** A laser fired during a throw (item state 1) has two far larger hitboxes —
size 7.81 for Falco's, 6.64 for Fox's — nearer its root (−3.91 and −7.81; −0.78 and −2.54), which a
reach measured on the shot's does not cover: one up-throw laser passes 11.6 units beside its victim
and stays open (20250418T230259 f3134). And the item lists' copies: a frame recorded twice carries a
rollback's earlier timeline beside the final one, so an item the final timeline lost can still read
as present — on the frames looked at, the copies come with two Frame Start events for the frame. One
open item hit is that: a Falco laser gone on its hit frame in the final timeline, kept by the earlier
copy, 33 units off (20250425T153941 f3098). The frame cache does not keep which copy an item came
from.

> **Since** (15 Oct 2026): it does, and keeps only the final copy's items — and the copies are far commoner than
> this suggests. See "A rolled-back frame's items: the final copy only", below; f3098 is answered.

### A turnip's hit: the state changes the decomp gives — shipped

The items' largest group after the lasers: Peach's turnips, a dozen open hits and one error at
d8f269a. A turnip does not vanish when it hits; it bounces, and `resolveViaItemSignature` reads that —
an item changing state on the victim's hit frame within 20 units, by a list of changes measured per
item kind (`scripts/probe-item-hits.mjs`). A turnip's was 2 → 1 and 0 → 1. Of the open turnip hits,
three went **3 → 1** and two **4 → 1**.

**What the states are** (`it/kinds/itpeachturnip.c` at 79b13a3). Every turnip that hits goes to
state 1: `itPeachTurnip_Logic56_DmgDealt` bounces it off its victim and sets it, from whatever state
it was in. And by the code that enters them, state 2 is a turnip thrown (`Logic56_Thrown`), 3 one
dropped (`Logic56_Dropped`), 0 one held the first time and 4 one held again after
(`Logic56_PickedUp`, by a flag it sets on the first pick-up). So 3 → 1 is a dropped turnip landing on
somebody, and 4 → 1 a turnip held again and thrown point-blank, its flight between two recorded
frames — as 0 → 1 has always been read for a first-held one.

**Measured** (`scripts/probe-turnip-signatures.mjs`, every scoreable replay, each turnip changing to
state 1 within 20 units on a victim's hit frame, its owner against the record): 2 → 1, 386 / 2;
0 → 1, 40 / 0; **3 → 1, 17 / 0**; **4 → 1, 6 / 0**. Thrown turnips also hit high — beyond 20 units of
the victim's feet but within 10 of their body, 7 / 1 — but eight is too few to set a reach on, and
it is not built. *Read exactly since* (11 Oct 2026): a turnip's face and speed give its damage to float
precision, which needs no tight reach (2d, "The items, read one by one"). A held turnip keeps, in the replay, the position it was picked up at: on one hit it
sat unmoved four frames, 81 units from where it then bounced (20260624T192728 f10234) — observed, not
read in the decomp; the rule takes the nearer of the two frames' positions and passes over it.

**Built:** the two changes join the turnip's list. `SDS_NO_TURNIP_SIGNATURES=1` takes them out.

**Measured** as `SDS_EXPERIMENTS=turnip-signatures` (10 Oct 2026, at d8f269a; `.cache/full-ts`,
`.cache/precision-*-ts.txt`), every answer compared:

| | labelled | broken | flinchless |
|---|---|---|---|
| every scoreable replay | 197,408 / 35, 82 open → **197,414 / 34, 77 open** | unchanged | unchanged |
| replays 1-600 (`lastHitBy`) | 92,230 / 20, 60 open → **92,232 / 20, 58 open** | unchanged | — |
| older, past 600 (`lastHitBy`) | 523,030 / 146, 348 open → **523,045 / 145, 340 open** | — | — |

86 answers changed: **two errors fixed and 21 open hits answered**, each checked on its frames — a
turnip of the fighter credited going 3 → 1 or 4 → 1 within the radius, the four largest (34% to 37%)
Stitch Faces — none broken, and 63 the same player by the item-signature rule, six of them checked
the same way. The errors: a dropped turnip signature-contested had credited to another fighter
(20260629T191232 f5303), and one the launch had (20220615T215848 f4021). The ledger: 132 → **126**
(`.cache/ledger-full-ts.txt`), every one from the items, 43 → 37. Made the default and re-measured
with no switch set (`.cache/full-tsd`, `.cache/precision-0-600-tsd.txt`, `.cache/answers-tsd`):
every list the same, and all 303,712 answers.

### Sheik's needles from the body, not the feet — measured, not built

The lasers' and the turnips' lesson, asked of the needles: `resolveViaNeedleHit` credits a needle
that bounces (flying, state 0, to bounced, 4) within 15 units of the victim's position — their feet —
and a needle hitting a head bounces 15 to 20 units above them. Measured (`scripts/probe-needle-reach.mjs`,
every scoreable replay, one owner's needles bouncing on a victim's hit frame, the damage within one
needle's): within 15 of the feet, 1,070 / 3; **only within 15 of the body** (a segment from the feet
14 up), **115 / 1** — as precise. But the chain answers 114 of those 116 right already, and the body's
reach would fix one error (20260722T120451 f5570: the needle 20 units above its victim's feet, a nearer
flying needle of another Sheik credited) and make another, the needle rule running before move timing
(20260708T171814 f8464: another fighter's needle bouncing at the victim's body as move timing's right
answer lands — ~~a needle knocked off by that hitbox, likely, not checked~~ *read since (23 Oct 2026): not knocked
off — it landed on the Young Link whose jab took the victim, 9 units from his feet, his own 3.00 the record's for it,
the Sheik's lastAttackLanded turning to 18 on the frame; "Sheik's needles from the body, by the game's record", below*). One for one, explaining
nothing the other side does not: not built. And two needles bouncing together, which the rule's
one-needle damage cap refuses: 4 / 0 over the whole collection, one of them open (20260810T203034 f79,
6.00, two needles) — too few to build on.

### Sheik's needles from the body, by the game's record — shipped

*23 Oct 2026, from the ledger's f5570.* The measurement above stopped at one for one: the body's reach fixed
20260722T120451 f5570 and made 20260708T171814 f8464. Read through, f8464's needle had not been knocked off: it landed
on the Young Link whose jab took the victim, 9 units from his feet, and its Sheik's `lastAttackLanded` turned to 18 on
the frame — as it did at f5570, where her needle bounced 20.1 units above a Falco's feet and 6.3 from his body. An
item's hit writes it (`ftColl_80078998` through `ftColl_800763C0`; 2e, "A shot as the second of two hits on one
frame"). **Built:** a needle within `NEEDLE_HIT_RADIUS` of the victim's body, `LASER_BODY_HEIGHT` high, counts
where its owner's `lastAttackLanded` turned to the needle's 18 on the frame and no other fighter hurt on the frame
has it within `NEEDLE_HIT_RADIUS` of their feet, where it would be theirs (`needleOnBody`). Measured
(`SDS_EXPERIMENTS=needle-body`, `.cache/full-ssn` against `.cache/full-tcd`, beside 2e's second shot, each changed
answer put to its change), every answer compared: f5570 fixed, f8464 still right, and ten right answers moved to the
needle rule from projectile proximity and the contested signature — four over the scoreable replays, six over the older
ones — the same player each; nothing anywhere turned wrong or open. `SDS_NO_NEEDLE_BODY=1` turns it off.

**Read beside it, not built** (23 Oct 2026, the older replays' residue). Two of its needle errors are needles off the
body the reading misses: 20220506T223053 f261, a Sheik's needle 16.3 units from her teammate Falco's feet and 8.2 from his
body, and 20220629T232706 f398, a Sheik's second needle on a Marth, 15.5 from his feet and 10.1 from his body. In both
the owner's `lastAttackLanded` already stood at 18 from the needle before — a repeat on the same victim leaves it as it
was (`ftColl_800763C0`) — so it did not turn. Relaxing that alone answers neither (tried on the two hits, not measured, `.cache/debug/apply-needle-held.cjs`):
rules before the needle rule answer first. At f398 exact damage gives it to a Ness's PK Fire beside the Marth, the needle
25.2 units off on the frame before and so outside the item radius exact damage reads from there, though 15.5 where it
bounced; at f261 the item rule gives it to the other Sheik's needle, one that vanished on another victim the same frame.
*Since (29 Oct 2026; 2e, "A needle that lands vanishes two times in three"): the two-source split takes a needle
whose owner's record stood, and answers neither hit either; neither changed when it was measured.* *And since (29 Oct
2026; "A needle its victim's launch rules out", below): f261 answered — the other Sheik's needle the item rule credited
could not have sent the Falco the way he went, and the landed signature then names the record's Sheik — and f398 read:
its launch is the needle's, and the PK Fire exact damage credits carries no 3 at that age.* *And answered since (29 Oct
2026; "A PK Fire pillar's figure, by its own clock", below): the pillar read by its own clock is no fit for 3.00 at 38
steps, and the landed signature names the Sheik.*

### A shot fired point-blank, its shooter's back to the victim — shipped

Three of the open flinchless hits were a Fox's Blaster shot that never shows in the item list: 2.73
exactly, 3 × 0.91, the Fox firing 3 to 6 units from the victim. `resolveViaExactDamage` has a branch
for a shot fired and landed on one frame — a shooter in a firing move (`FIRING_MOVES`) within 60
units whose shot, at their stale factor, is the damage taken — and it asks that the shooter face the
victim. All three Foxes had their backs to their victims: at 3 to 6 units the two bodies overlap,
and which of them is in front of the other, measured between their positions, says nothing about
where the shot was.

**Measured** (`scripts/probe-firing-facing.mjs`, every scoreable replay, each shooter in a firing move
whose shot fits the damage exactly, the facing check left out): with the victim **behind the shooter
and under 8 units apart, 94 / 0** — a Falco's down-throw lasers 20, Samus's bomb 39, Sheik's needles
15, a Fox's Blaster 7, and the rest — as in front of them, 1,248 / 2. For a Fox's or Falco's Blaster
shot alone, 8 / 0 behind under 8, none at 8 to 15, and **0 / 19 beyond**, which is where the facing
check earns its place; 8 is a choice inside that gap, not a measured edge. And beyond 15, behind,
every firing move together is 4,137 / 37: throw lasers fired up or behind the thrower and bombs
dropped beneath Samus, for which "in front" is no test at any range — the throw-laser rule answers
those, so it is not built on.

**Built:** under 8 units the facing check is left out (`FIRING_OVERLAP`). `SDS_NO_FIRING_OVERLAP=1`
puts it back.

**Measured** as `SDS_EXPERIMENTS=firing-overlap` (10 Oct 2026, at c3a2ca3), every answer compared:
labelled **197,414 / 34, 77 open → 197,415 / 33, 77 open**, flinchless **3,470 / 1, 14 open → 3,473 /
1, 11 open**, broken unchanged; replays 1-600 and the older replays, no outcome changed. 55 answers
changed, those that changed outcome checked on their frames: the three Blaster shots answered, and an
error fixed — a Falco's down-throw laser 0.1 units from its victim, 2 × 0.91, where a Sheik's needle 32
units off had been credited (20260722T104617 f10196). None broken; 51 the same player, by exact damage
where the throw-laser and signature rules had answered — a thrown victim behind its thrower. The
ledger: 126 → **122** (`.cache/ledger-full-fo.txt`), throws 15 → 14 and items 37 → 34. Made the
default and re-measured with no switch set (`.cache/full-fod`, `.cache/precision-0-600-fod.txt`,
`.cache/answers-fod`): every list the same, and all 303,712 answers.

### A shot fired as a hit turns its shooter round — shipped

*24 Oct 2026, from the older replays' residue.* 20221210T172116 f386: a Sheik's needle took a Jigglypuff for 2.49 — fired
and landing on one frame, never in the item list — as a Luigi's back aerial took the Sheik for 11.00 from her other
side; `lastHitBy` names the Sheik, and the contested signature gave the Jigglypuff's 2.49 to the Luigi, her own
teammate. The branch of exact damage that reads such a shot (the section above) asks, beyond 8 units, that the shooter
face the victim, and the Sheik, as the replay records her at the frame's end, faced the Luigi. A hit turns its victim
as it puts them into the damage state — `ftCo_8008DCE0` sets `facing_dir` to the hit's `dmg.facing_dir_1`
(`ftCo_Damage.c` at 79b13a3), reached from `Fighter_procCollResolve` by `ftCo_8008EC90` (`fighter.c:2869`) once the
frame's collisions are done — and the needle had gone the way she faced the frame before, landing in front of her
there; that it left before the turn is read off where it landed, the spawn not traced. 20220620T181203 f2562, over
replays 3000-5356, is the same: a Sheik's needle took a Fox for 2.52 as the other Fox's neutral aerial took her for
12.00 from his side, and the hit was left open.

**Built:** a shooter hurt on the frame passes the facing check where the victim stands in front of her as she faced the
frame before. Measured with 2e's "A swing landing as its attacker is sung to sleep"
(`SDS_EXPERIMENTS=firing-facing-hit`, `.cache/full-sff` against `.cache/full-ptsd`, every answer compared and each
changed one re-run under each change alone): f386 fixed and f2562 answered, the record's attacker each, and four right
answers moved to exact damage from the item rule, the same player each; nothing anywhere turned wrong or open. Made the
default (`.cache/full-sffd`); `SDS_NO_FIRING_FACING_HIT=1` turns it off.

### The items, read one by one: six more signatures, and a turnip's damage exactly — shipped

The ledger's item class at 640aa9a — 34 hits where an item of the record's attacker was beside the
victim and their own body was not on a hit frame — read hit by hit (`.cache/debug/item-class.mjs`: each
item near the victim, its kind, owner, state change and distance, and the resolver's own answer). The item
kinds are the decomp's `ItemKind` numbers (`it/forward.h` at 79b13a3), which are the replay's own ids. The
code's notes that they "sit 18 below" the replay's ids are wrong against the decomp at 79b13a3, and are marked so where
they stand.

**Six more signatures.** `resolveViaItemSignature` credits an item that changes state on the victim's hit
frame within 20 units, by a list measured per kind. Its list lacked some kinds entirely, and some changes
of kinds it held. Measured over every scoreable replay (`scripts/probe-item-changes.mjs`, 11 Oct 2026: each
item within 40 units of a victim frozen fresh, by kind, state change and distance, its owner against the
attack-instance record):

| kind | change | owner the record's / not | the owner's damage |
|---|---|---|---|
| 122, Mr. Game & Watch's sausage | 0 → 1 | 7 / 0 | 4.00 median; two together 8.00 |
| 58, Link's bomb | 2 → 5, 0 → 5 | 14 / 0 | 4.57 median, 6.28 at most |
| 50, Kirby's Final Cutter wave | 0, beside the victim | 6 / 0 | 5.52 median, 6.00 at most |
| 93, Samus's bomb | new → 3 | 38 / 0 | 4.00 |
| 95, Samus's missile | 0 → 2 | 40 / 1 | 4.85 median |
| 56, Fox's Illusion | 0, new → 0 | 19 / 0 | 7.00 |

The three new kinds' damage caps are the largest their owner dealt so — the way 100, 103 and 67 were
taken — and only this rule reads them. Measured (`SDS_EXPERIMENTS=item-signatures-more`, `.cache/full-ism`;
made the default as `.cache/full-ismd`, identical answer for answer): labelled 197,442 / 26, 57 open →
**197,448 / 25, 52 open** — the error two sausages for 8.00 that move timing gave a Sheik
(20260715T162959 f5809), and five open hits — and 15 more open hits answered on the replays before 3.16;
nothing anywhere turned wrong or open. `SDS_NO_MORE_ITEM_SIGNATURES=1` turns them off.

**A turnip's damage, exactly.** *Prompted by the user (11 Oct 2026): a turnip has one of several faces, and
Peach pulls items besides.* The face is chosen at random when the turnip is pulled (`it_802BD32C`,
`it/kinds/itpeachturnip.c` at 79b13a3) and **the replay records it**: the Item Update event's byte 0x27,
`turnipFace`, since Slippi 3.2.0, beside a Samus missile's type (0x26) and a charge shot's launch and power
(0x28, 0x29) (slippi-wiki `SPEC.md` at 71c6a39). slippi-js parses all four; the frame cache dropped them.
`readItemMisc` (`src/replayFlags.mjs`) reads them straight out of the file, as the state flags are read —
checked against slippi-js on one Peach replay's 3,313 item updates, every one the same — and the frame cache keeps them
beside each entry (`.items.v8`), putting them on each item under slippi-js's names.

What a face deals is on the disc (`scripts/read-fighter-attributes.mjs --turnip-json`,
`src/data/turnip-faces.json`): Peach's article 1, `itPeachTurnipAttributes` (`it/itCharItems.h`) — each
face's odds and damage: Smile, T Eyes, Line Eyes, Circle Eyes and Upward Curve 2 (odds 35, 6, 5, 3, 3 of
58), Wink 6 (4), Dot Eyes 12 (1), Stitch Face 30 (1). A thrown item's hit adds its speed:
`it_8026B1D4` (`it/it_26B1.c`) deals the hitbox's damage plus |velocity| × `ItemCommonData`
`x80_float[5]` plus `x80_float[6]`, at least 1 — **3 and −0.4** on the disc (`ItCo.usd`'s `itPublicData`),
the wiki's formula read first-hand. A thrown turnip's move id is 1, so nothing stales it. And it falls
**0.051** a frame, to at most 1.8 (its `ItemAttr`), before its collision runs.

**Measured** (`scripts/probe-turnip-damage.mjs`, every scoreable replay): of 506 thrown turnips' hits,
**503** come out at the face's damage + 3 × speed − 0.4 to float precision — 463 with one fall step on the
velocity recorded the frame before, 40 with it as recorded; of 20 dropped ones, 18. Of the five that do
not, two are the formula plus exactly 1.000 (a second source), and one a Wink that dealt a 2-damage face's
figure, not read. A turnip held and thrown point-blank hits on the frame it is thrown, its flight never
recorded; every one of 62 implies one of six throw speeds — 1.56 on 33, 2.184 (a forward throw's
|(2.144, 0.417)|) on 21, 1.98, 1.86, 1.404, 2.04 — measured, not yet read off the disc.

**Built:** `resolveViaTurnip`, just ahead of the signature rule: a turnip of somebody's changing state on the
victim's hit frame within 30 units, whose face and speed give the damage exactly, credited to its owner.
Measured (`SDS_EXPERIMENTS=turnip-exact`, `.cache/full-tx`): labelled 197,448 / 25, 52 open → **197,453 /
25, 47 open** — the four turnips that hit high, at 20.1 to 21.6 units of the feet where the signature rule
stops at 20, and a Jigglypuff's turnip thrown point-blank (20260629T213429 f5558) — and three open hits on
the replays before 3.16; 450 right answers the signature rule had given moved to this one, each to the
same player; nothing anywhere turned wrong or open. Made the default (`.cache/full-tdd`, identical answer
for answer); `SDS_NO_TURNIP_EXACT=1` turns it off.

**Several needles on one frame.** `resolveViaNeedleHit` refused any damage above one needle's 3. Needles fly
in a spread, and over every scoreable replay (`scripts/probe-needle-count.mjs`) a victim frozen fresh with two
or three of one Sheik's needles bouncing off them on the hit frame took more than one needle's damage eight
times, every one a whole number of needles at one stale factor — 6.00, 5.70, 5.58 — the record naming that
Sheik on seven. The eighth froze 6 for 4.82: an electric hit's freeze, where a needle of 3 or less freezes
its victim 4 at most. Two needles bouncing usually deal one needle's damage all the same (226 times, every
one the owner's). So the damage may run to as many needles as bounced, where the victim's freeze is a
needle's. Measured (`SDS_EXPERIMENTS=needle-count`, `.cache/full-nc`): labelled 197,453 / 25, 47 open →
**197,454 / 25, 46 open** (20260810T203034 f79, two needles for 6.00), six open hits more on the replays
before 3.16, every one the record's Sheik, nothing anywhere turned wrong or open. Made the default
(`.cache/full-ncd`); `SDS_NO_NEEDLE_COUNT=1` turns it off.

> **Superseded in its counts** (15 Oct 2026). The probe counted list entries, and a rolled-back frame lists its
> items once per copy ("A rolled-back frame's items", below). Re-run on the final copy's items
> (`.cache/probe-needle-count-final.txt`): two of one Sheik's needles bounce off a fresh-frozen victim **4**
> times, not the 8 and 226 above — twice for more than one needle's damage, 6.00 (f79) and 5.70
> (20260626T185109 f5908), the record's Sheik both times — and one needle bounces beside more than one needle's
> damage 36 times, the record naming its owner on 26. The rule stands on the two; two of the six answers it
> gave on the replays before 3.16 were one needle counted twice and are open since.

The ledger: 93 → **81** (`.cache/ledger-full-ncd.txt`), the item class 34 → 22.

**Left in the item class** (22): five projectiles on a fighter held or thrown, their
holder's release landing on the same frame; two of Falco's lasers fired and landed on one frame whose
damage the stale table has a step off (2e, "Pushes the stale table did not see"); four of Samus's — a bomb's
0.77, a bomb with the Samus hit as it landed, a missile exploding a frame after a hit with no hitstun, a
charge shot vanishing at 24 units — where the charge shot's power is now read and its damage could be
exact; and one each of a reflected missile for 18.00, a laser that hit and flew on, a Beam Sword Peach
pulled and threw, Fox's Illusion at 21 units, Pikachu's Thunder reaching him beside the victim, a Young Link
boomerang whose damage exact damage fitted to a Pikachu, Bowser's flames, a dropped turnip bouncing without
changing state, Sheik's Vanish with no hitstun, and a needle beside another Sheik's. *Read since (21 Oct 2026): the
Illusion and the Thunder answered, and the Beam Sword — dropped as Peach was hit, not thrown — and Bowser's flames
read, not built (2d, "An item's own hitbox, swept over the frame").*

Every scoreable figure since 640aa9a's default (`.cache/full-stp7`): labelled 197,442 / 26, 57 open → **197,454 / 25,
46 open**, flinchless and broken unchanged; replays 1-600 92,245 / 13, 52 open → **92,248 / 13, 49 open**; 600-1700
171,057 / 38 → 171,060 / 38; 3000-5356 352,052 / 72 → 352,070 / 72.

### Samus's charge shot and missile, by their state — shipped

*Prompted by the user (12 Oct 2026): Samus's items next.* Exact damage held Samus's projectiles loosely. A
missile counted at either of its two figures, 5 or 12, whatever kind it was (`PROJECTILE_DAMAGES`). A charge
shot had no figure at all: damage anywhere in 3-25 (`PROJECTILE_RANGES`) only stopped exact damage crediting
anybody else, and left the hit to the item rules.

**What each state deals, read off the disc.** `scripts/read-item-scripts.mjs` reads a fighter's articles (its
`ftData`'s `x48_items`, `ft/types.h` at 79b13a3) and decodes each item state's script the way
`it_802799E4` runs it (`it/itanimlist.c`): the hitboxes each state creates, and their damage. Samus's
(`PlSs.dat`; articles 0-3 the bomb, charge shot, missile and grapple beam, `ftsamus.c`): a launched charge
shot enters item state charge + 1, its charge clamped to 0-7 (`it_802B5CBC`, `itsamuschargeshot.c`), and
states 1-8 each create one hitbox, of **3, 5, 8, 11, 14, 18, 21 and 25**; a homing missile enters state 0
(`it_802B66A8`, `itsamusmissile.c`), its hitbox **5**, and a super missile state 1 (`it_802B6A60`), **12**;
the bomb's is **4**. A missile explodes into state 2 or 3, where the replay's `missileType` (Item Update byte
0x26, slippi-wiki `SPEC.md` at 71c6a39) still says which it was. The charge shot's own `chargePower` (byte
0x29) is the state less one on the four charge shots the probe below lists; it is not checked over the rest,
and the rule reads the state.

> **Corrected (15 Oct 2026).** The reader does not decode each *state's* script. An article holds state
> *descriptions*, and each item kind's state table in the code (its `ItemStateTable`) gives every state the
> description it plays as its first field: the same index for the charge shot (`it_803F7288`) and the missile
> (`it_803F7340`), so the figures above stand, but not for the bomb, whose states 0-2 play description 0 and
> whose explosion, state 3, plays description 1 (`it_803F7220`, `itsamusbomb.c` at 79b13a3). Nor does the disc
> say how many descriptions an article has, so the reader as committed (635a3f4) printed entries past each
> array as states with no hitbox. It now takes each article's count from the decomp's table (`0:2 1:9 2:4` for
> Samus).

**Measured** (`scripts/probe-samus-projectiles.mjs`, 12 Oct 2026, over replays 1700-3000: a charge shot or
missile of the record's attacker leaving its state beside the victim on the hit frame): the state's damage at
the owner's stale factor on **114 of 120** charge shots, **44 of 45** homing missiles and **366 of 378** super
ones. Six of the 19 that do not fit are a super missile at 18.00, 12 × 1.5: reflected. The rest read, off the
figures alone and not checked hit by hit, as a stale table a step off (10.92 = 12 × 0.91 where the table says
1.00) or two sources on one frame (36.00 = 25 + 11).

**Built:** `samusProjectileDamage`. Exact damage takes a charge shot's or a missile's figure from its state —
an exploding missile's from its `missileType` — and a reflected one's base the same way
(`projectileExactDamage`). Measured (`SDS_EXPERIMENTS=samus-exact`, `.cache/full-sx`): labelled 197,454 / 25,
46 open → **197,456 / 25, 44 open** — a level-1 charge shot vanishing 24 units from its victim for 3.00
(20260810T202347 f4028), and a super missile reflected back for 18.00 (20250420T151529 f591) — flinchless and
broken unchanged. Every answer compared (`scripts/diff-answers.mjs`): 290 right answers moved to exact damage,
each to the same player — from item proximity (259), move timing (16), the contested signature (10), the item
signature (4) and the two-hit launch (1) — and on every replay nothing turned wrong or open. Replays 1-600,
600-1700 and 3000-5356 unchanged at 92,248 / 13, 49 open, 171,060 / 38 and 352,070 / 72. Made the default
(`.cache/full-sxd`, identical answer for answer); `SDS_NO_SAMUS_EXACT=1` turns it off.

The ledger: 81 → **79** (`.cache/ledger-full-sxd.txt`), the item class 22 → 20.

**Left of Samus's in the item class** (three of the 20): a bomb's 0.77 (20260715T155526 f777), a bomb's 4.04
with the Samus hit as it landed (20260715T160319 f2267), and a missile's 5.00 with no hitstun
(20250420T135401 f6315, flinchless). None was read further here.

**The three, read on their frames** (15 Oct 2026; each hit's attacker found by its attack instance — a bomb
carries the instance of the down special that dropped it, its owner's `instanceId` on the frame it appears —
rather than by what lay nearest; the bomb figures from `scripts/probe-samus-bombs.mjs`, the rest read with
scratch readers in `.cache/debug`):

- *f2267 is two sources: a bomb's explosion hitting again, and a Luigi's coin.* On f2266 the bomb touches the
  Sheik (3.32, 4 at 0.83) and explodes. In the decomp, a bomb that deals damage explodes
  (`itSamusBomb_Logic50_DmgDealt` → `it_802B53CC`), its explosion's script makes a new hitbox, the change of
  state does not keep the hit list (`Item_80268E5C` without `ITEM_HIT_PRESERVE` — *and, read since, only
  where the item's `xDC8` flag `x16` is set, which the clear tests too: `it/item.c` at 79b13a3, the flag's meaning not
  read, the review of 29 Oct 2026; that the list is fresh is what the 120 below show*), and an item's hitbox is
  staled as it is made (`it_80272460`) — after the touch's push. Measured over replays 1700-3000: an explosion
  hit a victim its bomb had touched the frame before **120** times at 4 at the factor the table gives on that
  frame, and eleven more at a factor below the table's, read as the table missing the touch's push (*one way it
  can, read since, 29 Oct 2026: its pick giving the touch to an older bomb's explosion whose instance it already
  held, as on 20260715T155526 f712 and f713 — 2d, "A bomb's bounce re-makes its hitbox"; whether f713 is among the
  eleven, and how many of them that accounts for, is not checked*). On f2267
  the explosion deals 3.04 (4 at 0.76, the table's), and a Luigi on frame 13 of his up special lands its
  1-damage coin hitbox (frames 6-23, `framedata-disc.json`'s Luigi `SpecialHi`, off the disc) on the Sheik
  and on Samus, who takes 1.00 on that frame as the Luigi's last landed attack turns to his up special. 3.04 +
  1.00 = 4.04; the freeze, 4, fits the larger (whole damage 3); the credit, the record's Samus, is the larger
  knockback's (`ftColl_8007A06C`). No rule answers it, and why the two-source split (2e, "Two sources on one
  frame") does not is not read. *Read since (15 Oct 2026), in that rule's own record: it splits a frame only
  where the freeze shows more than one hit — a split found a coincidence where the freeze did not — and here
  4 frames fits a single 4.04 as well as 3.04 + 1.00; and its candidates are fighters, not items (2e, "Not
  split, and why"). Neither is changed for one hit.*
- *f6315 is an item's tip hit.* On f6311 the Jigglypuff freezes 4 frames with no damage as Samus's super
  missile passes over her — 15 units from her position at its closest — and her `lastHitBy` turns to Samus;
  on f6315, as the freeze runs out, she takes 5.00. An item's tip hit logs half the whole number of the staled
  damage and applies it later (`ftColl_80077C60`, `ftcoll.c` at 79b13a3: `0.5f * (float) int_scaled`), and
  Samus's side special stood at 0.91: 12 × 0.91 = 10.92, whole number 10, half 5.00. It is the shape
  `resolveViaPhantomHit` reads for a fighter's tip hit (section 2), from an item. One hit, the figure exact;
  how many more there are is not measured. *Measured and built since: "An item's tip hit", below.*
- *f777 is not understood.* Its instance is the bomb Samus dropped on f715 (#8), falling, whose fall turned
  upward on f776, 25.7 units up, and which went on unexploded. It dealt 0.77, which 4 at no stale factor makes (the
  least, 4 × 0.37, is 1.48), and the Sheik's launch, at 45° — the angle the bomb's 361 gives an airborne
  victim — is knockback 23.058, below what the bomb's hitbox gives at any damage (23.12 at 0, 25.05 at 0.77,
  33.16 at 4). The decomp's two multipliers on an item hitbox's damage (`xC3C`, `xC40`, `itanimlist.c`) are
  set for a held item and for one dropped or thrown (`item.c`), and the speed term (`it_8026B1D4`) for a
  thrown one; a bomb is none of these. One other hit has its shape: 20260708T165858 f615, a bomb rising
  slowly six units off the floor, unexploded, 0.70 at a factor of 0.70 — what 1 damage would make — its launch again below
  the hitbox's at a damage of 0 (18.876 against 18.930). Two hits, one shape, no mechanism found.
  *Read further (23 Oct 2026), still not understood.* At f777 the Sheik was rising into the bomb from a ledge jump
  (`CliffJumpQuick2`, 263), intangible (hurtbox state 2) on f775 and f776 and not on f777; the bomb's fall turned upward
  on f776 (−1.03 → +0.64) without it leaving its falling state, 1 — whose code is a fall and a landing into state 0, no
  bounce (`itSamusbomb_UnkMotion1_Phys`, `_Coll`, `it/kinds/itsamusbomb.c` at 79b13a3); the one callback that turns a
  bomb upward is its reflection's (`it_2725_Logic50_Reflected`, `vel.y = -vel.y × xC70`, its owner cleared), with no
  reflector near. And a bomb that deals damage explodes (`itSamusBomb_Logic50_DmgDealt`, into state 3), where this one
  went on in state 1 — so the 0.77 may not be the bomb's hitbox landing at all. Nothing on the victim's side scales it:
  `dmg.x182c_behavior`, which multiplies every hit's damage in `ftColl_80077C60`, is written only as a fighter is set up
  and by Yoshi's egg (`fighter.c`, `ftCo_YoshiEgg.c`). And both of the shape's damages, 0.77 and 0.70, are stale factors
  of a hit of 1 — a lead, not checked. *Checked against the stale table (`.cache/debug/factor-at.mjs`):* at f615 the
  Samus's down special stands at exactly 0.70 (four of hers in the table), a hit of 1 at it; at f777 at 0.84, both at the
  bomb's spawn (f715) and on the frame — 0.77 would be the table one push of hers longer, [21, 21, 52, 21], which is not
  read. What hitbox deals 1 is not found.

  > **Superseded (28 Oct 2026, the residue investigation; its refuter re-read every source).** f777 and f615 are a
  > bomb's bounce, and the claim above that the falling state's code has no bounce is wrong. A falling bomb that meets
  > the ground or a platform bounces before it can land (`it_8026E248` → `it_80276FC4`, `it/itgroundcoll.c` and
  > `it/itmaplib.c` at 79b13a3: `it_8027781C` mirrors the velocity and scales it by the item's `x58`; it lands only
  > once the bounced speed is at most `x5c`, `it_8026DC24`), and on a fresh contact the bounce re-makes every live
  > hitbox at its staled damage times `x58` (`it_80275640` → `it_80272460(hit, hit->damage * x58)`, which takes a
  > `u32`: a whole number), staled again by the owner's table (`ft_80089228`). Samus's bomb's `ItemAttr`, read off
  > the disc (`PlSs.dat` article 0, `.cache/debug/wf-f777-itemattr.mjs`): fall 0.03, most fall 1.2, `x58` 0.6,
  > `x5c` 0.2 — and f777's bomb went from −1.03 to +0.636 = (1.03 + 0.03) × 0.6 on f776. So 4 × 0.77 = 3.08, × 0.6 =
  > 1.848 → 1, × 0.77 = 0.77: the percent exact in float32, 74.9300003 + 0.77 = 75.6999969. A bomb whose hit is under 1
  > does not explode: `ftColl_80077C60` sets the item's `xC34_damageDealt` to the whole number of the damage, 0, and
  > `Item_8026A294` runs the damage-dealt callback, which explodes it, only when that is not 0 — over the 117 Samus games
  > scored by the record, every bounced hit of at least 1 exploded its bomb and both under 1 did not. The table's 0.84 at
  > f777 is the table missing bomb #7's push on f712, its pick taking #6's lingering explosion (8.9 units off) over #7's
  > touch (11.2): the game's factor was 0.77 from f712, read off #7's explosion on f713, 4 × 0.77. And the launch is the
  > formula's: for an item's hit `d` is the whole number of the staled damage (2c, "Which percent, exactly"), 0 here,
  > and `p` the whole percent before plus the frame's damage, 74.77 — 23.058432 against 23.058431 recorded. The 23.12
  > above took the percent unfloored. f615 is the same, 4 × 0.70 × 0.6 = 1.68 → 1, × 0.70, its knockback 18.875895
  > against 18.875894. Shipped as `bomb-pick` and `bomb-bounce` (2d, "A bomb's bounce re-makes its
  > hitbox").

Found beside them, and not identified: a bomb's touch dealing exactly half, 2 at the drop's factor, **11** times
over replays 1700-3000; on the two whose victim had no earlier launch to combine with (20250420T130353 f59,
20260810T202347 f1175) the launch is the formula's at a damage of 2, to float precision. Not a tip hit — half
the whole number of 3.64 is 1.5, and one dealt 1.82 — nor, so far as the states say, the halving of a grabbed
victim (`ftCommonData` `x128`, which `ftColl_80077C60` applies to an item's hit when the struck fighter's
`victim_gobj` is set): the nine not already frozen were rolling, standing, falling, flying or in an aerial.

> **Superseded (28 Oct 2026, the residue investigation).** The halves are a bounce too (the f777 note above): the
> bounced hitbox's whole number, trunc(4s × 0.6), is 2 wherever the drop's factor s is 0.834 or more, so it deals 2 × s.
> Measured over the 117 Samus games the record scores (`.cache/debug/wf-f777-bounce.mjs`, its output beside it): 13
> bomb hits fit trunc(4·s·0.6)·s exactly, the 11 halves among them, with f615 and 20250420T140609 f10085, which landed on
> an earlier freeze; f777 is the fourteenth once the table has #7's push. No bomb that had bounced dealt 4 × s through its
> own hitbox: the two that fit 4 × s after a bounce are bombs whose timer ran out on that frame (`expirationTimer` 0 the
> frame before), a fresh explosion's hit. f59's launch at a damage of 2 is the item's `d`, 2 × 1.00's whole number.

Read since (15 Oct 2026), not built: 20260715T154659 f412, filed with the throws — a bomb that appeared on f410
and exploded on f411 with nobody hurt, a Luigi in his neutral aerial 8 units off, its explosion then taking a
Marth for 3.36, 4 at 0.84 where the rebuilt table has 0.92 — one push it does not see. That the Luigi's aerial
clanked with the bomb (`itSamusBomb_Logic50_Clanked` explodes it too) and that a clank pushes its owner's
queue is a guess from the frames, not checked.

*Read since (29 Oct 2026):* with the stale table's pick of a bomb (2d, "A bomb's bounce re-makes its hitbox") exact
damage fits f412, 4 at 0.84, and 20260715T154659 f378 before it, on another victim (`.cache/debug/attr-rx28/join.txt`),
though the table pushes nothing for a clank. The investigation's trace has the table as it stood taking an older bomb's
explosion over the record's bomb on f377 and f378 (`.cache/debug/wf-f777-tablepick2.txt`), the shape of
20260715T155526 f712 and f713; that this is the push f412 lacked is inferred, not traced, so the clank guess above is
not needed for f412, and neither confirmed nor ruled out by it.

### An item's tip hit, landing as the freeze runs out — shipped

*Prompted by f6315, above, and the user's go-ahead (15 Oct 2026).* An item's hitbox that only just reaches a
hurtbox logs half the whole number of its staled damage — halved first on a held victim — at least 1 where that
whole number is not 0, and the damage is applied later (`ftColl_80077C60`, `ft/ftcoll.c` at 79b13a3:
`0.5f * (float) int_scaled`). For a fighter's tip hit the replays show the victim freezing without damage and
the half landing as the freeze runs out, and `resolveViaPhantomHit` reads it (section 2) — but only from
fighters' moves.

**The population first** (`scripts/probe-item-tip-hits.mjs`, every scoreable replay): of **409** hits landing as
a freeze that began without damage ran out, an item with a figure was beside the victim when it began on 13;
the formula fits an item of one owner on **5, the record's every time** — three super missiles (5.00, 6.00,
5.50), a Sheik's Vanish (5.00) and a needle (1.50), 6.1 to 17.7 units off — and fits none on 8. One more had
fitted another player's needle before a needle at rest, stuck in the floor and without a hitbox
(`isStuckNeedle`), was left out: a Fox's 1.00 (20260626T183554 f6724). The probe left lasers out.

**Built:** `resolveViaItemTipHit`, beside the two phantom rules: on a freeze's last frame with damage, back to the
frame it began, which carried none; an item within `EXACT_ITEM_RADIUS` there, its owner's own, not a stuck
needle, whose figure (`projectileDamages`, lasers included) at either of its owner's stale factors gives exactly
the damage; one owner, credited. Measured (`SDS_EXPERIMENTS=item-tip`, `.cache/full-it` against
`.cache/full-sxd`), every answer compared: flinchless 3,475 / 2, 8 open → **3,478 / 1, 6 open** — f6315 and the
Vanish (20250416T202436 f8720) answered, and **section 2's flinchless error fixed**: 20250420T133604 f8297, a
Falco laser fired 7.7 units from a Sheik who froze without damage and took the laser's half, 1.00, as the
freeze ran out, which the contested signature had given a player 102 units away. Labelled and broken
unchanged. Replays 1-600 92,248 / 13, 49 open → **92,249 / 13, 48 open** (20221221T165738 f560), 600-1700
171,060 → **171,061** (20221223T152757 f3589), 3000-5356 unchanged; the ten other answers that changed went to
the same player by this rule, and nothing anywhere turned wrong or open. Made the default (`.cache/full-itd`,
identical answer for answer); `SDS_NO_ITEM_TIP=1` turns it off.

The ledger: 79 → **76** (`.cache/ledger-full-itd.txt`), the items 20 → 18 and the ticks 3 → 2.

### An item's tip hit read off a laser's beam — shipped

*24 Oct 2026, from the second set's tick class.* 20261001T193008 f4263: a Falco's laser passed under a rising
Jigglypuff's head; she froze 3 without damage on f4260, her record turning to the Falco, and took 1.00 — half its 2 —
as the freeze ran out, the laser going on. `resolveViaItemTipHit` looks for the item within `EXACT_ITEM_RADIUS` of the
victim by its position, and the laser was 34 units off: a laser's beam trails behind its position (2d, "A laser's
beam"), and `inLaserBeam` had it on her. Counted first (`.cache/debug/tip-beam.mjs`, the rule alone on every hurt
victim of the scoreable replays and the second set): reading a laser where its beam reaches the victim answered three
open hits, every one the record's, and turned none wrong. **Built:** that. Measured (`SDS_EXPERIMENTS=tip-beam`, beside
the phantom's two readings, `.cache/full-ptx` against `.cache/full-sbx`, every answer compared, each changed answer
re-run under each alone): f4263 answered, and a flinchless right answer moved here from the contested signature, the
same player (20250420T133919 f6946); nothing anywhere turned wrong or open. Made the default (`.cache/full-ptxd`);
`SDS_NO_TIP_BEAM=1` turns it off. Where the beam reaches, `inLaserBeam` reads a full hit's reach (`LASER_REACH`); a
tip's is no wider, so the reading is generous, and on f4263 the beam was on her for five frames before she froze.

### A rolled-back frame's items: the final copy only — shipped

*Found reading f6051, the ledger's one not-understood error, 15 Oct 2026.* A Falco's Phantasm afterimage — item
57, which carries the Phantasm's hitbox (Falco's article 3 on the disc, `PlFc.dat`: 7 damage, 4.16 units, at 65
on the ground and 270 in the air, `scripts/read-item-scripts.mjs`; `itfoxillusion.c` at 79b13a3 places it on
Falco's past path) — stood 18 units from a Fox the same Jigglypuff aerial hit, and the signature rule credited
the Falco for 8.60, over a cap of 7 × 1.15. The frame listed the afterimage twice, and the rule sums its cap
over the list's entries.

A frame recorded more than once — a rollback — carries a Frame Start event per copy, each copy's Item Update
events after it (slippi-wiki `SPEC.md` at 71c6a39). A fighter's post-frame keeps the last copy, as slippi-js
does; a frame's item list appends every copy's. Measured over the scoreable replays
(`scripts/probe-item-rollback.mjs`): **2,783,256** frames recorded more than once; on **794,783** more than one
copy carried items, and every one of those lists names an item twice; an earlier copy holds an item the last
does not on 61, the last one an earlier does not on 1,292; and on no frame does the list differ from every
copy's updates in the stream's order, so the final copy's items are its tail. Rules that look an item up by
its id take the last entry, the final copy's, and were unaffected; rules that walk the list could count or
match an earlier copy's.

**Built:** `readItemCopies` (`src/replayFlags.mjs`) reads, from the raw stream, how many of each rolled-back
frame's item entries are the final copy's — kept beside the frame cache as `.itemcopies.v8` — and
`attachFinalItems` cuts the list to them, where it holds every copy's. The frame cache applies it on every
read, and production too: `computeDoublesStats` takes it as `itemCopies`, which `cli.mjs` reads from the file.
Measured (`SDS_EXPERIMENTS=item-final`, `.cache/full-if` against `.cache/full-itd`), every answer compared:
labelled 197,456 / 25, 44 open → **197,459 / 23, 43 open** — f6051 and two more: a laser the final timeline had
lost, read as present (20250425T153941 f3098), and a Falco laser through a Jigglypuff a Peach held, which
"paired" gave the Peach (20250425T153941 f3398). That last was the stale table's: on the doubled lists the
rebuilt table had missed one of the Falco's pushes, his Blaster at 0.69 where the game had it at 0.65 (3 ×
0.65, halved on a held victim, is the 0.975 dealt). Broken and flinchless unchanged. Replays 1-600 92,249 / 13,
48 open → **92,250 / 13, 47 open**; 600-1700 171,061 → **171,060**; 3000-5356 unchanged. The two right answers
lost were the needle rule's, each one needle bouncing in the final timeline counted once per copy, against
two needles' damage (20221212T161453 f11444, 5.73; 20230114T233703 f9067, 6.00) — right for a reason that was
not one. *f11444 answered since (29 Oct 2026; 2e, "A needle that lands vanishes two times in three"): by the
two-source split, its bounced needle a source by its owner's record standing at 18, lastHitBy naming that Sheik.* The
other 24 answers that changed went to the same player. Made the default (`.cache/full-ifd`,
identical answer for answer); `SDS_NO_ITEM_FINAL=1` turns it off.

**The stale table, re-measured.** The rebuilt table reads items to find which projectile hit
(`src/staleMoves.mjs`), so it was measured on both lists (`scripts/probe-stale-misses.mjs`,
`.cache/probe-stale-misses-untrimmed.txt` and `-final.txt`, every scoreable replay): it agrees with the damage on
86,412 of 86,953 hits on the final copy's lists, against 86,416 on the doubled ones — 99.38% either way, four
fewer. f3398's Falco push is among those gained; Falco's misses go 73 → 78 and Fox's 105 → 104, and which hits
those are is not read.

> **Since** (15 Oct 2026): read. One fixed and six new, the six all one replay's (20260722T120451), one Falco's
> down aerial one push too stale for some hundreds of frames, from f326. They trace to one needle, #30, whose two
> copies on f324 disagree: the earlier a Sheik's, bouncing; the final the Falco's, flying. On f325 the Sheik takes
> 2.00, credited to the Falco, and the Falco's `lastAttackLanded` — the game's own record of the move it pushed —
> turns to 18. The rebuilt table records an item's spawn the first time it sees it, under that sighting's owner
> and their move (`src/staleMoves.mjs`); on the final copy it first sees #30 already the Falco's, who fired
> nothing. Which move it then pushed for the Falco is inferred from that code, not read off a trace; and why
> the final timeline gives a Falco a Sheik's needle is not read. Not built: reading an item's push off the
> attacker's `lastAttackLanded` where it changes on the hit.

The ledger: 76 → **73** (`.cache/ledger-full-ifd.txt`), the items 18 → 16, and **not understood 2 → 1**: f5647,
the Firefox travel landing as its Fox was hit, is the one left. *Answered since: the next section.*

Not re-measured: every other probe in `scripts/` that counts or walks item lists was run on the doubled lists.
The needle count's figures are corrected above; the others stand as they were measured, on lists that held
every copy.

### A Firefox's travel, landing as its fighter is hit — shipped

*The ledger's last not-understood hit, 15 Oct 2026.* 20260803T164917 f5647: a Fox on his Firefox charge's
frame 42 (state 354), a Falco taking 12.74 on the next frame — 14 × 0.91, the travel's hitbox at the Fox's
stale factor — as a Jigglypuff's forward aerial hit the Fox. The replay records the Fox in the damage state,
so every rule read his move off the frame before, the charge, which deals 2 on its even frames 20-32 and
nothing on frame 43.

The charge runs its animation's **42** frames (`getMoveDamageWindows`' `totalFrames`, off the disc) and
becomes the travel on the next: over replays 1700-2300 (`scripts/probe-firefox-transitions.mjs`), a Fox's air
charge (354) left on its frame 42 for the travel (356) **2,305** times and a Falco's **532**,
and every other exit from frame 42 but one was into a damage state — 36 and 5, a fighter hit on that very frame;
the one, a Falco KO'd. The
travel's hitbox runs its whole animation, 0-29 (`SpecialHi` on the disc): **14** for Fox, **16** for Falco.

**Built:** `firefoxTravelAfter`. In exact damage, a fighter in a damage state on the hit frame whose frame before
was the charge (353 on the ground, 354 in the air) on its last frame is read off that frame — even where the
record shows them connecting — and offers the travel's damage (355, 356), its active frame the travel's first.
Measured (`SDS_EXPERIMENTS=firefox-travel`, `.cache/full-ft` against `.cache/full-ifd`), every answer compared:
labelled 197,459 / 23, 43 open → **197,460 / 23, 42 open**, f5647 answered; replays 1-600 92,250 → **92,252**, two
open hits answered; 3000-5356 352,070 / 72 → **352,073 / 71**, three answered and an error left open instead
(20220620T133843 f2720; *answered since by exact damage, the Marth's spent swing dropped from the tie, 30 Oct 2026,
2e, "The older replays' open hits, read"*); 600-1700, broken and flinchless unchanged. 112 right answers moved to
exact damage from the trade rule, each to the same player, and nothing anywhere turned wrong or open. Made the default
(`.cache/full-ftd`, identical answer for answer); `SDS_NO_FIREFOX_TRAVEL=1` turns it off.

The ledger: 73 → **72** (`.cache/ledger-full-ftd.txt`). **Not understood is 0**: every hit left in the ledger is
filed under a mechanism its frames show.

### A Donkey Kong's carry, released — shipped

*The ledger's largest single shape among the hits with no freeze, 15 Oct 2026:* five hits of exactly 10.00, none
frozen, each on a fighter a Donkey Kong was carrying on his back (ShoulderedWait to ShoulderedTurn, 266-270), the
record naming that Donkey Kong. On three of them he took 10.00 as well, credited to nobody.

Donkey Kong's forward throw lifts its victim onto his back, and its throw command writes a release hitbox, slot 1:
**10**, angle 361, growth 100, weight-set 30, read off the disc (`getThrowHitboxes`, state 219, extracted in 8b).
When the carried fighter mashes free, the game applies the stored release hitbox (`xDF4[1]`) to the carrier and
the carried alike, through `Fighter_UnkTakeDamage_8006CC30` — damage and knockback, no hitlag
(`ftCo_Shouldered_Anim`, `ft/kinds/ftCommon/ftCo_Shouldered.c` at 79b13a3). `resolveViaGrabRelease` reads that
mechanism for a grab; its `HELD_RANGE` stops at 232 and never reached a carry. On the other two the carried
fighter took the 10 as the Donkey Kong was hit instead; that path is not read in the decomp.
> **Superseded (29 Oct 2026; "A cargo throw begun as its Donkey Kong is launched", below).** The path had been read: it
> is the branch 2e's "Transfer frames" reads ("The branch, read in full", 2 Oct 2026) — `ftCo_8008EC90` on a holder
> launched while the fighter they hold is not hit, letting that fighter go through `ftCo_800DCFD4` (`ftCo_CaptureCut.c`
> at 79b13a3) with the holder's slot 1, no hitlag, the credit the holder's. That a carrying Donkey Kong takes it is
> shown by f10119 there; these two hits were not re-read against it.

**The population first** (`scripts/probe-cargo-release.mjs`, every scoreable replay): of 8 carries that ended with
damage, **6** were the release's 10.00 with no freeze, the record naming the Donkey Kong carrying them all 6
times; the other 2 froze — a real hit — and were somebody else's.

**Built:** `resolveViaCargoRelease`, beside the grab release: a fighter carried the frame before and not now, no
fresh freeze, the damage exactly the release's, one Donkey Kong within `CARGO_RELEASE_RADIUS` — credited.
Measured (`SDS_EXPERIMENTS=cargo-release`, `.cache/full-cr` against `.cache/full-ftd`), every answer compared:
labelled 197,460 / 23, 42 open → **197,465 / 22, 38 open** — the four open and an error, a Falco's aerial that hit
the carrier and that move timing credited with his cargo's 10 too (20250418T222615 f6195); replays 600-1700
171,060 / 38 → **171,072 / 37** and 3000-5356 352,073 → **352,079**, seventeen open hits answered and an error
fixed, every one to the carrier; replays 1-600, broken and flinchless unchanged. Two right answers moved here,
each to the same player; nothing anywhere turned wrong or open. Made the default (`.cache/full-crd`, identical
answer for answer); `SDS_NO_CARGO_RELEASE=1` turns it off.

The ledger: 72 → **67** (`.cache/ledger-full-crd.txt`), the hits with no freeze 14 → 9.

**Read beside it, not built:** a Captain Falcon's Falcon Dive connecting on the frame a Jigglypuff hit him, his
victim taking 6.00 with no freeze (20250424T210542 f4749). The dive's own throw (state 356) writes 12 (slot 0)
and a release of 8 (slot 1), and his up special stood fresh, so not the release; 6.00 is the catch's 5 and the
dive's 1 together, or the explosion's 12 halved on a held victim — which, not read.
> **Superseded** (23 Oct 2026; 2e, "A grab caught as its grabber is launched"): neither. The dive writes its own slot-1
> hitbox, 6, on its frame 13 (`scripts/dump-subaction.mjs` PlCa.dat 307 and 308), and the Fox took that, unfrozen,
> handed over as the Falcon was launched on the frame he caught him. Answered since.

### A cargo throw begun as its Donkey Kong is launched — shipped

*From the older replays' residue; read in the residue investigation of 28 Oct 2026.* 20220602T184139 f10119, the older
residue's one noFreeze hit (`.cache/ledger-older-ptxd.txt`): a Donkey Kong carrying a Captain Falcon, in ThrowFKneebend
(356) the frame before, was knocked into DamageN3 by the other Falcon, his teammate, with a forward aerial, 5.70, and
the carried Falcon took 3.00 unfrozen, `lastHitBy` naming the Donkey Kong. Move timing gave it to the Falcon whose
aerial hit the carrier. The carry's slot 1 holds the forward throw's 10 ("A Donkey Kong's carry, released", above), and
how it came to hold a 3 was not read ("Read in the older residue, not built", in "What remains", superseded there).

**The frame**, read off its pre- and post-frames by the investigation's scratch (`.cache/debug/wf-f10119-*`). The
Donkey Kong's pre-frame shows A newly pressed with the stick up (0.99); the carried Falcon's records ThrownFHi (273),
which no post-frame shows; the Donkey Kong's `lastAttackLanded` turned 52 → 59, his up cargo throw's move; and a
slot-1 hitbox of 3 at the Sakurai angle, growth 100, base 40, at the Falcon's percent as a whole number, 130, gives his
recorded launch to within a float32 ULP (`attackX` = `attackY` = 2.1766412, with `knockbackUnits`).

**What the game does**, read off the decomp at 79b13a3 and the disc. From the carry's states, A or B with the stick
begins a cargo throw: `ftCo_8009BF3C` (`ft/kinds/ftCommon/ftCo_CargoThrow.c`), which the carry states' interrupts call
(`ftCo_CargoWait_IASA`, `ftCo_CargoKneebend_IASA`, and the walk's, turn's, jump's and fall's), picks forward, back, up
or down off the stick (`inlineA0`), and `ftCo_8009C02C` changes state — `Fighter_ChangeMotionState` setting the throw's
move id (`ft_800890D0`) — runs the new script's frame-0 commands at once (`ftAnim_8006EBA4`) and puts the carried
fighter in ThrownFF + i (`ftCo_800DE3FC`). Each of the four (`PlDk.dat` subactions 315-318, ThrowFF, ThrowFB,
ThrowFHi and ThrowFLw, by `scripts/dump-subaction.mjs`) writes its release to slot 0 (8, 8, 7, 6) and 3 to slot 1 on
frame 0, over the forward throw's 10, staled by its own move, 57-60, as the command writes it (2e, "The holder
transfer, modelled and shipped"); the air throws, 365-368, play the same four. An interrupt runs in `Fighter_procInput`
(priority 3, `ft/fighter.c`), before the frame's hits resolve in `Fighter_procCollResolve` (priority 14). So a hit that
launches the Donkey Kong on that frame finds the 3 in his slot, and `ftCo_8008EC90` (`ftCo_Damage.c`), on a holder
launched while the fighter he holds is not hit, lets that fighter go through `ftCo_800DCFD4` (`ftCo_CaptureCut.c`):
the holder's `xDF4[1]` put onto them, its damage and its knockback with no hitlag, booked to the holder through
`ftColl_8007891C` — which writes his `lastAttackLanded`, here the throw's 59 — and the credit his. It is the release
of 2e's "Transfer frames" and "A grab caught as its grabber is launched", on the frame the slot is written, as a
dive's is there; the replay never shows the cargo throw, which the hit turns into a damage state on the same frame.
The branch wants the holder's bit, `x221B_b5`, which a grab sets (`ftcoll.c`, `updateFighterGrabTarget`); that it
stands through the throw and the carry was not traced, and f10119's credit is what shows it does.

**Counted before it was built**, in scratch (the residue investigation's `.cache/debug/wf-f10119-ra.mjs`, `-ref-ra.mjs`
and `-cost-ra.mjs`, blinded as the harness blinds, over the main collection; by the replay index, the second set has
no Donkey Kong game): over the 39 hits on a fighter carried the frame before, in every Donkey Kong game, f10119 alone
changed, wrong to right, the carry release's answers 26 → 27; over the 24,883 scored hits of the 152 Donkey Kong games,
the new branch was reached on no other frame. Naming the throw by the carried fighter's pre-frame state instead would
hang on port order: over the 242 cargo-throw starts there, the pre-frame shows the thrown state on 151 of 151 where the
Donkey Kong has the lower port and on 0 of 91 where he has the higher. Not built that way.

**Built:** `cargoThrowSlotFits`, in `resolveViaCargoRelease` (`src/resolveAttacker.mjs`). A carried fighter let go
unfrozen who took other than the 10 passes the same gates — carried the frame before and not now, no fresh freeze,
exactly one Donkey Kong within `CARGO_RELEASE_RADIUS` — and is credited to him where the damage is one of the four
throws' slot-1 3 (`getReachTransfer`, states 361-364) at his factor for that throw's move, the table's before the
frame's hits: the throw begins on the frame, so no instance of its own can be in it. The review of 29 Oct 2026 changed
nothing in it: it traced the rules ahead of the carry release and found none that takes a fighter carried the frame
before and unfrozen, and re-read the decomp's path and `PlDk.dat` 247, 315 and 317 off the disc.

**Measured** with the residue investigation's other readings, all on together (`.cache/full-rx28` against
`.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each switch alone
(`.cache/debug/attr-rx28/join.txt`): of the 768 answers the 28 changed, one is this reading's — f10119, wrong to right,
over replays 3000-5356 (the carry release 8 → 9 answers there, `.cache/precision-3000-5356-rx28.txt` against `-shtx`);
it moved no right answer, and nothing anywhere turned wrong or open. `SDS_NO_CARGO_SLOT=1` turns it off.

**Not read.** The staling: f10119's factor is 1 for all four throws (the investigation's scratch,
`.cache/debug/wf-f10119-chk.mjs`), and no other hit reached the rule, so a staled factor is untested; a wrong one turns
the rule down on a real cargo-throw release, which leaves the hit to the rules after it, as f10119 was left. The game
books the release to the cargo throw's move, 59 (`ftColl_8007891C` → `plStale_UpdateStaleMovesFromFighter`,
`pl/plstale.c`, which pushes the fighter's attack id; the `lastAttackLanded` above). The stale table, by its code
(`src/staleMoves.mjs`, read, not run on the frame), pushes the move the carrier was in the frame before, the carry's
53, the forward throw's (`moveIdOf`): it reads the hit as his, and he was hit on it. That would move only his later
factors, and what it costs is not measured. A carried fighter hit as well on that frame — the transfer,
`ftCo_800DE854` — is not read for a carry (`getHoldTransfer` has no figure for the carry's states). And only the main
collection's 152 Donkey Kong games can reach it.

### A turnip that bounces without changing state — shipped

*16 Oct 2026, from the item class.* `resolveViaTurnip` credits a turnip that changes state on its victim's hit
frame, its face and speed giving the damage exactly. 20260714T205036 f1755 was a dropped turnip (state 3) that hit
a Sheik for 3.13 — a Smile's 2 plus 3 × its speed less 0.4, the speed with one fall step on, to float precision —
and stayed in state 3, its velocity turning from −0.459 to +1.453: it bounced off without the state change.

**Measured first** (`scripts/probe-turnip-bounce.mjs`, every scoreable replay, on the final copy's items): of
**302** turnips beside a fresh hit that kept their state, the exact damage fits **one** — that one, the record's,
its velocity turned — and none that is not the record's.

**Built:** `turnipBounced` — a turnip that kept its state but whose velocity turned across the hit is read as
though it changed state, its damage still asked to fit exactly. Measured (`SDS_EXPERIMENTS=turnip-bounce`,
`.cache/full-tb` against `.cache/full-stxd`), every answer compared: labelled 197,472 / 22, 31 open → **197,473 /
22, 30 open**; 3000-5356 352,084 / 70 → **352,089 / 69**, four open hits answered and an error fixed (20220615T215145
f9285), each a bouncing turnip's owner; replays 1-600, 600-1700, broken and flinchless unchanged; nothing anywhere
turned wrong or open. Made the default (`.cache/full-tbd`, identical answer for answer); `SDS_NO_TURNIP_BOUNCE=1`
turns it off.

The ledger: 60 → **59** (`.cache/ledger-full-tbd.txt`), the items 16 → 15.

### A turnip ruled in by its figure where exact damage stands aside — shipped

*24 Oct 2026, from the older replays' residue, its one hit not understood.* 20220310T215030 f466: a Peach's turnip
bounced off her teammate Jigglypuff (state 2 → 1) for 8.04 — its figure, its face's damage and its speed, as
`resolveViaTurnip` reads it — as that Jigglypuff's forward aerial, on a frame of its 7 (frames 9-22), took the other
Jigglypuff for 7.00, 14.6 units from the turnip; `lastHitBy` names the aerial's, and the aerial fits exactly at a fresh
factor. Exact damage stands aside where an item with no single figure could have dealt the damage — a range for its
kind (`PROJECTILE_RANGES`), a turnip's 6 to 8.2 — and the 7.00 fell inside it; the item signature then gave it to the
Peach. Since a turnip's exact damage was built (above, "The items, read one by one"), a turnip whose face the replay
carries has a figure, and the range need stand in only where it does not.

**Built:** where its face is known, a turnip is ruled in by its figure at either reading of its speed, held or not
(`turnipDamagesOf`, which `resolveViaTurnip` now shares), and by the range only where the face is unknown. Measured
with "A reflected jolt companion keeps its 7" (`SDS_EXPERIMENTS=turnip-figure`, `.cache/full-tj` against
`.cache/full-sffd`, every answer compared and each changed one re-run under each change alone): f466 fixed, and 72 right
answers moved to exact damage — 70 from move timing, one each from the item signature and the item rule — the same
player each, 20 of them over the scoreable replays; nothing anywhere turned wrong or open, and no change belonged to
neither, so `resolveViaTurnip`'s share of the figure changed none of its answers. Made the default
(`.cache/full-tjd`); `SDS_NO_TURNIP_FIGURE=1` turns it off.

### A Link's dropped bomb going off, as its thrown one does — shipped

*24 Oct 2026, from the older replays' residue.* 20220602T181008 f5529: a Link's bomb, dropped as he was hit, went off
12 units from his teammate Marth, who took 1.00, `lastHitBy` naming the Link. The item signature reads a Link's bomb
going 2 → 5 and 0 → 5 (counted over the scoreable replays, 14 of 14; "The items, read one by one"), not 3 → 5, and the
contested signature gave the hit to a Jigglypuff.

**Off the decomp** (79b13a3). The bomb's logic table (`it/it_3F2F.c`, its fields as `ItemLogicTable` names them in
`it/kinds/types.h`) enters state 2 when it is thrown (`it_8029E5D0`) and 3 when it is dropped (`it_8029EC34`); its
state table (`it_803F6888`, `itlinkbomb.c`) plays description 1 in both, its contact hitbox — 1 for Link's (`PlLk.dat`
article 0), 2 for Young Link's (`PlCl.dat`), `scripts/read-item-scripts.mjs` — and description 2, the explosion's 4,
cleared on its frame 6, in state 5. A dropped bomb is to a thrown one as a turnip's dropped state is to its thrown one
("A turnip's hit: the state changes the decomp gives").

**Counted** (`.cache/debug/bomb-signature.mjs`, every replay with a Link or Young Link, 92, 24 Oct 2026, against
`lastHitBy`; none of these hits is on a replay that carries the record): a Link's bomb within 20 units of a victim
frozen fresh, going 3 → 5, is its owner's on 29 of 29 — as 2 → 5 is on 255 of 257 and 0 → 5 on 37 of 37; Young Link's
3 → 5, 3 of 3. A bomb going 0 → 3, dropped as its holder is hit, is its owner's on 16 of 16, but that is the frame the
bomb leaves a hand, not one its hitbox lands on, and it is not taken.

**Built:** 3 → 5 among a Link's bomb's signatures, under its cap of 7. Measured with "Din's Fire's explosion, as its own
signature" and "An item expires from a timer of 1, not 2" (`SDS_EXPERIMENTS=bomb-dropped`, `.cache/full-bde` against
`.cache/full-tjd`, every answer compared and each changed one re-run under each change alone): f5529 fixed, two open
hits answered, and 22 right answers moved to the item signature, the same player each, all over the older replays;
nothing anywhere turned wrong or open. Made the default (`.cache/full-bded`); `SDS_NO_BOMB_DROPPED=1` turns it off.

**Read beside it, not built: a bomb's damage.** Where a bomb in state 2 or 3 lands and the record gives its owner the hit
(`.cache/debug/bomb-thrown.mjs`, every Link game, 73), the damage is the thrown-item formula on the contact's 1 —
1 + 3 × speed − 0.4, unstaled, the speed the velocity the frame before as recorded or with one fall step of 0.048 on
(`PlLk.dat` article 0's `ItemAttr` +0x10) — on 138 of the 2 → 5 hits and 19 in state 3, and exactly 1 on 120 of 2 → 5
and 18 in state 3, from bombs moving 1.3 to 2.4 units a frame. `it_8026B1D4` (`it/it_26B1.c`, called from `ftcoll.c`
as the hit lands) adds the speed only while the item's `flags.x14` is set, and `Item_80268E5C` clears that flag on
every state change, so a bomb whose state was re-entered after its throw, as a bounce re-enters state 2
(`it_8029E5D0`, with `ITEM_HIT_PRESERVE`), would deal its 1; that this is the 1s is inferred, not checked. Bombs falling
at their top speed fit the formula with the speed uncapped (7.62, where the cap of 2.3 gives 7.50); not read. Exact
damage reads a Link's bomb as 4 in every state (`PROJECTILE_DAMAGES`); a figure by state would want both readings.
*Built since (24 Oct 2026; "Link's and Young Link's bombs by state", below).*

### Link's and Young Link's bombs by state, thrown or dropped — shipped

*24 Oct 2026, from the second set.* Of the 40 labelled hits the rules left open over the second set, 32 were a Young
Link's, most of them beside one of his bombs in its thrown state: 20261014T151621 f929, a Falco hit for 5.41 by a bomb
that went off on him. Exact damage read a Young Link's bomb only exploding (`YOUNG_LINK_BOMB`) and a Link's as 4 in every
state, and the range the bombs carry (`PROJECTILE_RANGES`) stood it aside.

**Off the decomp and the disc** (79b13a3). The section above has the states: thrown 2, dropped 3, both playing the
contact hitbox — Link's 1, Young Link's 2. The thrower hands the item its throw's scale (`Item_8026AD20`, `it/item.c`,
`xC44`), which entering a state with `ITEM_DROP_UPDATE` makes `xC40`, the multiplier a script's hitbox is made with
(`it_802790C0`); and `it_8026B1D4`, as the hit lands, adds 3 times the item's speed less 0.4 while its `flags.x14`
holds, which every state change clears (`Item_80268E5C`). A thrown item's move id is 1, so it lands unstaled.

**Counted** (`.cache/debug/bomb-speed-reading.mjs`, every replay with a Link or Young Link in both scored sets, 24 Oct
2026; the record where the replay carries it, else `lastHitBy`; the owner's hits beside a bomb of theirs in state 2 or 3
within 25 units): the contact plus 3 times the speed less 0.4, unstaled, the speed the velocity the frame before with one
fall step on (`ItemAttr` +0x10, Link's 0.048, Young Link's 0.049) — uncapped, as three hits falling at the bomb's top
showed — or as recorded, is exact on 341 — 153 of Link's, 188 of Young Link's — at a throw's scale of 1 (no other was
tried); the bare contact on 276, the speed's term gone with a state re-entered (inferred). The rest are the owner's other
hits beside their bomb.

**Built:** `bombDamages` — in state 2 or 3 the contact and the formula at both speed readings, and a Link's 4 besides,
which its explosion makes on its own frame 0 and so can land on the frame the bomb goes off; in state 5 the explosion's;
in any other state none — with 1 among the factors it is read at (`bombUnstaled`), in exact damage, the item-tip rule
and the release projectile. Measured (`SDS_EXPERIMENTS=bomb-figure`, `.cache/full-bf` against `.cache/full-ftfsd`,
both scored sets, every answer compared): over the second set 26 of its 40 open labelled hits answered, and a broken
hit fixed (20261014T152647 f4892, a Young Link's bomb on a held fighter, 2.87, that the pairing gave the holder), and 183
right answers moved to exact damage; over the main collection three open hits answered over the older replays and 371
right answers moved to exact damage, 20 of them over the scoreable replays — the same player every one — and two broken
hits went from the pairing to a bomb's owner, a held fighter taking its contact halved (20220529T223442 f2586, the Link's
`lastAttackLanded` turning to 1, a thrown item's move; 20230102T172823 f6850). Nothing anywhere turned wrong or open.
Made the default (`.cache/full-bfd`); `SDS_NO_BOMB_FIGURE=1` turns it off. Left open: a bomb held and thrown on the
frame it lands, whose speed no frame of the replay shows (reading a throw's speed off the disc would give it; not built).
*Built since (24 Oct 2026; "A held item's throw speed, read off the disc", below).*

### A held item's throw speed, read off the disc — shipped

*24 Oct 2026, from the older replays' residue and the bombs.* A thrown item's hit takes its speed as the hit lands
(`it_8026B1D4`), and an item thrown from the hand that lands on the same frame shows no speed in any frame of the replay:
20220426T184555 f7791, a Peach's Mr. Saturn thrown into a Sheik for 10.72, and the bombs above, held and thrown on the
frame they land. The turnip read such a throw at speeds measured from its damage (`turnip-faces.json`'s `throwSpeeds`,
11 Oct 2026), not read.

**Off the decomp and the disc** (79b13a3; `scripts/read-item-throw.mjs` into `src/data/item-throw.json`). A fighter
throwing an item (`ftCo_80095D5C`, `ftCo_ItemThrow.c`) gives it the throw motion's speed from a table of three floats a
motion — speed, angle, scale — that `Fighter_LoadCommonData` (`ft/fighter.c`) takes from `PlCo.dat`'s
`ftLoadCommonData` +4, indexed from `LightThrowF` (94): forward and back 2.6 at 17°, up 3.1, down 3.3, dash 3.4, the
smash throws 3.64 forward and back, 4.34 up and 4.62 down, the aerial smash throws the light ones' — times the fighter's
`item_throw_velocity_multiplier` (co_attrs +0xB0: 1 for most, 0.9 for Jigglypuff, Ganondorf and Pichu, 0.8 for Zelda),
unless the throw's own command overrides them; and the item takes that velocity times its own `ItemAttr`
`x4_throw_speed_mul` (`it_80273748`, `it/it_2725.c`): the turnip's 0.6, Link's bomb's 0.52, Young Link's 0.5, Mr.
Saturn's 0.82, the Beam Sword's 1. The motion's scale (1, a drop's 0.5), times the fighter's
`heavy_throw_velocity_multiplier`, becomes the item's damage multiplier (`Item_8026AD20`, `xC44`).

**Checked against what was measured and what landed.** The turnip's six measured throw speeds are five of the table's
times Peach's 1 and the turnip's 0.6 — 1.56, 1.86, 1.98, 2.04, 2.184 — and the sixth, 1.404, 2.6 × 0.9 × 0.6, a thrower
of multiplier 0.9 (who threw it is not checked). Over every Peach, Link and Young Link game in both scored sets
(`.cache/debug/pointblank.mjs`, 24 Oct 2026), where an item of the record's attacker went from its held state on the
frame it landed, the speed so read gives exactly what landed on 191 turnips (one halved on a held fighter), 71 bombs (37 Link's,
34 Young Link's) and two Saturns — f7791 3 + 3 × (3.3 × 1 × 0.82) − 0.4 = 10.72 — and misses one, a Young Link's bomb thrown from an aerial
smash up. Items already in flight, read at their own velocity, are not this.

**Built:** `throwSpeedOf`, the thrower's throw motion the frame before or on the frame; read for a turnip held (the
measured speeds only where no throw motion shows), a bomb held and thrown on the frame it lands (unstaled), and Mr.
Saturn, now among the thrown items (`THROWN_COMMON_ITEMS`: its 3 in its state 5, held in 4, its fall 0.074 to 1.2).
Measured (`SDS_EXPERIMENTS=throw-speed`, `.cache/full-ts` against `.cache/full-bfd`, both scored sets, every answer
compared): f7791 fixed, an open hit answered over the older replays and one over the second set, and 32 right answers
moved to the turnip, thrown-item and exact-damage readings, the same player each, three over the scoreable replays;
nothing anywhere turned wrong or open. Made the default (`.cache/full-tspd`); `SDS_NO_THROW_SPEED=1` turns it off.

### A held bomb measured from where it shows as it goes — shipped

*24 Oct 2026, from the second set.* 20261014T162126 f5237: a Young Link's bomb held at (-32.0, 91.4) — where he picked it
up, as a held turnip shows in the replay (2d, "A turnip's hit") — was thrown from an aerial smash back into a Jigglypuff
and went off 8.5 units from her, 5.50, 2 + 3 × (2.6 × 1 × 0.5) − 0.4 at the throw's speed (the section above). Exact damage
measures an item from where it shows the frame before, so the bomb stood 89 units off and the hit was left open.
**Built:** a bomb held the frame before and thrown on this one is measured from where it shows on the frame as well, as
`resolveViaTurnip` measures a turnip. Measured with "The climbers' throws read under their disc name"
(`SDS_EXPERIMENTS=bomb-held-position`, `.cache/full-bhic` against `.cache/full-tspd`, both scored sets, each changed
answer re-run under each change alone): f5237 answered, and 43 right answers moved to exact damage, the same player each;
nothing anywhere turned wrong or open. Made the default (`.cache/full-bhicd`); `SDS_NO_BOMB_HELD_POSITION=1` turns it off.

### A bomb's explosion a hitbox only on its own frames — shipped

*24 Oct 2026, from the second set.* 20261014T153037 f5029: a Falco's back throw let a Sheik go, 2.00, the record naming
the Falco, and projectile proximity gave it to a Young Link's bomb 17 units off — 26 frames into its explosion. A Link's
or Young Link's bomb stays in the item list for all 80 frames of its explosion, but its hitbox is out on its own frames
only: a Link's made on the explosion's frame 0 and cleared on 6, a Young Link's three passes on 2, 5 and 8 (`PlLk.dat`
and `PlCl.dat` article 0, description 2, `scripts/read-item-scripts.mjs`) — as Samus's bomb's is out 18 frames of its 80
(`samusBombExplosionOut`). **Built:** `bombExplosionSpent` — an explosion past those frames, by its timer, is no hitbox
to exact damage (`bombDamages`) or to projectile proximity. Measured (`SDS_EXPERIMENTS=bomb-explosion-out`,
`.cache/full-beo` against `.cache/full-obic2d`, both scored sets, every answer compared): f5029 fixed, and a right answer
moved from projectile proximity to the freeze rule, the same player (20261014T161232 f3881); no other answer changed
anywhere. Made the default (`.cache/full-beod`); `SDS_NO_BOMB_EXPLOSION_OUT=1` turns it off.

### A bomb's hitboxes swept over the frame — shipped

*24 Oct 2026, from the second set.* 20261014T152413 f4351 and 20261020T172458 f12914: a Fox and another fighter below
the stage's edge took a Young Link's explosion, 2.00 each, their feet 25.2 and 25.3 units below the bomb — past exact
damage's 25 — and their bodies 11.3 and 11.5 from it. The Links' bombs' hitboxes, read off the disc
(`scripts/read-item-scripts.mjs`, `PlLk.dat` and `PlCl.dat` article 0): thrown or dropped, the contact hitbox,
description 1, size 3.66; exploding, description 2, a Link's 5.00 and a Young Link's 6.64; each on bone 0 at offset 0.
**Built:** those swept over the frame against the victim's body as an Illusion's or a Thunder bolt's is
(`itemHitboxReached`, `BOMB_HITBOX_RADII`), a bomb in any other state not read. Measured
(`SDS_EXPERIMENTS=bomb-hitbox`, `.cache/full-bhx` against `.cache/full-beod`, both scored sets and the older replays,
every answer compared): both answered, each the record's; six right answers moved, the same player each — three to exact
damage from the contested signature over the older replays, one from exact damage to the item rule, and two from exact
damage to move timing, where a bomb now beside the victim stands exact damage aside; nothing anywhere turned wrong or
open. Made the default, checked in `.cache/full-ptx` (each changed answer there re-run with no experiment gave
`.cache/full-sbx`'s); `SDS_NO_BOMB_HITBOX=1` turns it off.

### A held fighter hit by their own bomb — shipped

*24 Oct 2026, from the second set.* 20261014T160203 f45, f48 and f51: a Young Link being up-thrown by a Fox took 1.00
three times, three frames apart — his own dropped bomb's explosion, its three passes, its 2 halved on a held fighter — and
the attack-instance record names him each time; the pairing gave every one to the Fox, frozen with him as a holder is. A
bomb hurts its owner, and on a free owner the record says so — `lastHitBy` names them, which the harness takes as it is —
but on a held one `lastHitBy` is left as it was (why is not traced), so the hit came to the rules as a broken one.
**Counted** (`.cache/debug/own-bomb.mjs`, every Link and Young Link game in both scored sets): beside an owner's own
exploding bomb, the record names the owner on every hit of the explosion's figure on a free owner (139 of the record's
and 100 of `lastHitBy`'s at 2 and 4, and 3 of the record's at 1.82), and on a held one these three. **Built:** `ownBombOnHeld` — a victim held or being
thrown, their own bomb exploding within 20 units, its hitbox out (a Link's on the explosion's frames 0-5, a Young Link's
to 8, its timer starting at 80), the victim frozen afresh, the damage its figure halved, unstaled — answered as the
victim's own (`own-item`), after the self-damage check. **Measured first** without the freeze and the explosion's
frames (`SDS_EXPERIMENTS=own-bomb-held`, `.cache/full-obic` against `.cache/full-bhicd`): the three fixed, and a right
answer turned wrong — 20220718T184513 f5531, a Link released from a Fox's up throw, 2.00, beside his own bomb 21 frames
into its explosion, its 4 halved being 2 too, and unfrozen. With both (`.cache/full-obic2`): the three fixed and no
other answer changed anywhere. Made the default (`.cache/full-obic2d`); `SDS_NO_OWN_BOMB_HELD=1` turns it off.

### A bomb picked up, caught or turned by a cape deals its own figure for its new owner — shipped

*29 Oct 2026, from the second set's open hits, by the residue investigation of 28 Oct 2026.* 20261014T153301 f1487: a
Young Link's bomb, dropped (state 3) at f1389, was picked up by the Falco on the other team (LightGet, 92; the bomb his
from f1398, back in its held state 0), who threw it from an aerial smash down (LightThrowAirLw4, 115) into the Young
Link at f1480 — 6.55, 2 + 3 × (3.3 × 1 × 0.5) − 0.4 at the throw's speed ("A held item's throw speed, read off the
disc"), the Falco's `lastAttackLanded` turning to 1 — and the bomb went into its explosion (state 5) on that frame,
beside them both. At f1487 its first pass took each of them for 2.00, freezing each 3, the record naming the Falco on
both (the frames read by the investigation, `.cache/debug/wf-f1487-bomb.mjs`). Exact damage read a bomb's figures only
for a Link or a Young Link owning it (`bombFigure`), and sent an item that had changed hands to the reflection reading,
which has no base for a bomb (`projectileExactDamage`); projectile proximity asked the Falco to face the Young Link, who
was behind him; neither signature had a change to read, the bomb in state 5 since f1480 and the Falco's
`lastAttackLanded` standing at 1; and the freeze rule found the bomb's owner hurt by the same pass. So it was left open
(each rule asked alone, in scratch: `.cache/debug/wf-f1487-rules.mjs`, `wf-f1487-facing.mjs`).

**Off the decomp and the disc** (79b13a3, read through `gh api`). An item's hitbox is made by its own script and staled
as it is made through its owner of the moment for the item's attack id — `it_80272460` (`it/itcoll.c`) calls
`ft_80089228(item->owner, xD88_attackID, ...)` — and nothing in that is the owner's character. A pickup (`it_802742F4`,
`it/it_2725.c`) makes the picker the owner and leaves `xD88` as it was; a catch changes the owner byte too
(20230312T000114, a Marth in the air, `.cache/debug/wf-f1487-why.mjs`), not traced through the code. A throw or a drop
runs `it_80273F34` (through `it_80274198`, `it_802741F4`, `it_80274250` and `it_8027429C`, all in `it/it_2725.c`), which
gives the item its thrower's own attack id (`it_8027B070`, `it/it_279C.c`). A thrown item's is 1 (`turnip-faces.json`'s
note), which never stales (`src/staleMoves.mjs`); that it was 1 here is read off the Falco's `lastAttackLanded`, which
`ftColl_8007646C` (`ft/ft_0763.c`) has `ftColl_800763C0` write from the item's attack id (`itGetAttackId`, `xD88`,
`it/it_26B1.c`) as its hit lands. A bomb that goes off in a hand is dropped as it does (`it_8029F69C`,
`it/kinds/itlinkbomb.c`, through `it_8027429C`), so it takes its holder's attack id of that moment. The explosion is a
Young Link's three passes of 2, a Link's one of 4 (`PlCl.dat` and `PlLk.dat` article 0, description 2,
`scripts/read-item-scripts.mjs`; "Young Link's bomb: three hits of 2"). A turn in flight is another thing. Mario's cape
reflects with the fighter's own `cape_reflection` (`ftColl_CreateReflectHit`, `ft/kinds/ftMario/ftmariospecials.c`),
and Dr. Mario's sheet runs the same code (`ft/kinds/ftDrMario/ftdrmario.c` gives his state 345 `ftMr_SpecialS_Anim` and
its kin); that a bomb so turned goes through `Item_80269F14` (`it/item.c`), as a Shine's projectile does (2e,
"Reflected projectiles"), is inferred from its owner changing. That function runs the item's `reflected` callback —
the bomb's is `itLinkBomb_Logic16_Reflected`, in that slot of both bombs' logic tables (`it/it_3F2F.c`; the slots'
order in `it/kinds/types.h`), and calls `it_80273030`, which turns its velocity round and returns false — then rebuilds
only the hitboxes live at that moment, at `(int)(damage × xC6C + 0.99)`, and leaves `xD88` alone. So an explosion a
turned bomb's script makes afterwards deals its own figure, staled through its new owner for the attack id it already
had, and a contact live at the turn deals the reflector's rounding, at a multiplier this project does not read
(`reflectorMultiplier` reads a Shine's and a powershield's; `scripts/read-reflection-data.mjs` reads no cape's).

**Counted, in scratch** (the residue investigation of 28 Oct 2026, not the harness). A copy of the resolver with the
reading (`.cache/debug/wf-f1487-ra.mjs`) was walked over every damaged hit of the doubles games with a Link or a Young
Link in both collections (`wf-f1487-arm.mjs`, 24,142 hits); a copy built apart from the same sketch for the cost check
(`wf-f1487-cost-ra.mjs`) over the same 126 games (`wf-f1487-cost-walk.mjs`, 23,920 hits, which matched the harness's
answer files on kind, truth and answer on all 23,157 they share); and the first copy a third time over the harness's
own hit lists in 117 of those games (`wf-f1487-ref-walk.mjs`, 23,157 hits) — each blinded as the harnesses blind them.
Each found the same: five open hits answered — f1487, and against `lastHitBy` 20220602T175905 f143, a Link's bomb a
Captain Falcon had picked up, 4.00 (its thrown contact, 4.49, had landed at f142), and 20230102T170003 f493, f496 and
f499, a Young Link's bomb a Dr. Mario's sheet had turned, its three passes of 2.00 on the Young Link — and 13 right
answers moved to exact damage, the same player each, nothing turning wrong or open. In the cost walk the branch was
entered on 30 hits and added a fit on 18, on each the player the record or `lastHitBy` names. The hands under them
(`wf-f1487-why.mjs`) were pickups, an aerial catch, and a Mario's cape or a Dr. Mario's sheet. Where the branch was
entered and found no fit, the bomb's explosion was spent or the bomb was held and not thrown, or its figure missed by 1
(below).

**Built:** in exact damage, ahead of the reflection reading, a Link's or Young Link's bomb that changed hands with no
Shine or powershield among the hands it passed to (`reflectorMultiplier` null for each) is read with its own kind's
figures (`bombDamages`, with `throwSpeedOf` where it was held the frame before and thrown on this one) for whoever owns
it now, at a factor of 1 alone, halved on a held victim, behind that reading's vanish and distance gates — and, where it
has not been in its owner's hand since it became theirs (`bombHeldSince`: turned in flight, not picked up or caught),
only while it explodes. The investigators' copies read a turned bomb's contact too; the cost check found two contacts a
Mario's cape had turned landing 1 over the bare formula — 20261014T152110 f547, 3.04 against 2.04, and 20261014T160543
f9291, 8.09 against 7.09: the contact's 2 rebuilt as 3, `(int)(2m + 0.99)` for a cape's multiplier m of at least 1.005
and under 1.505, inferred from those two hits — so the port reads a turned bomb exploding only. That leaves one of the
13, 20230102T170003 f488, a sheet's bomb landing its bare 2.00 contact, with the contested signature, still right
(re-run in scratch over the twelve games the copy's branch was entered in, every hit in order: the other 17 changed
answers as the copy's, and nothing else). The review of 29 Oct 2026 found no defect in the code; its one note on the
comment — which had a bomb going off in a hand carrying an earlier id, where the drop gives it its holder's — was
checked against `it_8029F69C`, `it_8027429C`, `it_80273F34` and `it_8027B070` at 79b13a3 and taken.

Measured with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each alone
(`.cache/debug/attr-rx28/join.txt`): the five open hits answered, each the truth's — f1487 over the second set, f493,
f496 and f499 over the older replays at 600-1700, f143 at 3000-5356 — and 12 right answers moved to exact damage, the
same player each: eight from projectile proximity (20261014T153301 f1493, 20261014T160543 f9298, f9301 and f9304, and
20261014T160911 f178, f183, f186 and f189), two from the contested signature (20261014T153301 f1480, 20230312T000114
f7918) and two from the item signature (20220602T175905 f142, 20230312T000114 f7917); f488 did not move. None of its
answers changed over the main collection's scoreable replays, and nothing anywhere turned wrong or open. Made the
default; `SDS_NO_CAUGHT_BOMB=1` turns it off.

**Not read, and not covered.** The cape's and the sheet's multipliers: a bomb either turned is read only while it
explodes. Why the sheet's bomb at f488 landed its bare contact where the cape's two landed 1 over is not understood —
each fighter's reflect takes his own `cape_reflection`, so the two multipliers may differ, and that the sheet's rounds a
2 to 2 is a guess, neither read off the disc. A bomb turned while one of its explosion's passes is live would have that
pass rebuilt, and the reading takes it at its plain figure; none was seen. The factor of 1 is inferred, from the
Falco's `lastAttackLanded` on f1480 and the turnip note — what makes a thrower's own attack id 1 for an item throw is
not traced — and a bomb that goes off in a hand, carrying its holder's id of that moment, fits only where that id is 1
or unstaled, and otherwise declines. `reflections` begins its look-back two frames before the hit and goes back at most
240 (`ITEM_OWNER_LOOKBACK`), limits it shares with the reflection reading; a change of hands outside them is not read.
The bomb's timer stood at 80 from f1480 to f1486, before the first pass at f1487; the investigators read that as the
bomb frozen in its own hitlag, which is not checked (an item's own hitlag, through `it_8026B718`, not read).
20261014T161232 f3013: a Jigglypuff threw a Young Link's bomb she held from an aerial smash up (LightThrowAirHi4, 114)
and it landed 4.78, 1 under the 5.785 that `throwSpeedOf`'s speed gives (3.1 × 0.9 × 0.5 = 1.395; 2 + 3 × 1.395 − 0.4;
the cost check's figures); it finds no fit, and the contested signature answers it right. Not understood — perhaps the
one miss "A held item's throw speed, read off the disc" records (the cost check's guess, not checked). The Falco's own
2.00 at f1487, the record naming him, is a self-hit the harness does not score. And noticed beside it, not checked (the
investigation's refute check): a bomb its own Link or Young Link threw, exploding without changing hands, is read in
exact damage's owner path at the factors of the move that made it — `bombUnstaled` holds only in states 2 and 3 and on
the throw — where the throw gave it its thrower's attack id, 1 for the Falco's throw at f1480 above.

### Din's Fire's explosion, as its own signature — shipped

*24 Oct 2026, from the older replays' residue.* 20220529T203542 f4901: a Zelda's Din's Fire ran out its timer 4 units
from her teammate Fox and went off, the flame (kind 108) giving way to its explosion (109) on the frame, and the Fox took
6.72, `lastHitBy` naming the Zelda. The project had no figure or signature for either kind, and move timing gave the hit
to a Jigglypuff 26 units off, frozen from her own hit on the Zelda.

**Off the decomp** (79b13a3). The explosion (`It_Kind_Zelda_DinFire_Explode`, `itzeldadinfireexplode.c`) sets its one
hitbox's damage on every update to `(u32)(scale × x10 + xC)` and stales it through `it_80272460` — 0.17 and 3, its
article's (`PlZd.dat` article 1, `scripts/read-item-scripts.mjs`) — its scale the frames its flame travelled, counted to
at most 60 and handed over as the flame's timer runs out while its maker still owns it (`itzeldadinfire.c`,
`it_802C4580`): a whole number from 3 to 13. f4901's 6.72 is 7 staled to 0.96.

**Counted** (`.cache/debug/item-changes.mjs`, every replay with a Zelda, 15, 24 Oct 2026, against `lastHitBy`): an
explosion appearing within 20 units of a victim frozen fresh is its owner's on 9 of 9; one already standing, 4 of 7, so
that is no signature. The hit lands on the frame the explosion first shows, though its script makes the hitbox on its
frame 2 and its timer reads 58 of its 60 there; why is not traced.

**Built:** `new->0` as the explosion's signature, its cap 13. Measured (`SDS_EXPERIMENTS=din-explosion`,
`.cache/full-bde` against `.cache/full-tjd`, each changed answer re-run under each change alone): f4901 fixed, three
open hits answered, and 25 right answers moved to the item signature, the same player each, all over the older replays;
nothing anywhere turned wrong or open. Made the default (`.cache/full-bded`); `SDS_NO_DIN_EXPLOSION=1` turns it off.

### An item expires from a timer of 1, not 2 — shipped

*24 Oct 2026, from the older replays' residue.* 20230311T234646 f12178: a Mewtwo's Shadow Ball showing a timer of 2
vanished 8 units from a Falco, who took 2.97 — its 3, staled to 0.99 — the Mewtwo's `lastAttackLanded` turning to 18,
his neutral special, and `lastHitBy` naming him. The rules read an item that vanished showing 2 or less as expired, not
hitting (`ITEM_NATURAL_EXPIRY_THRESHOLD`, whose comment gave a reason and no measurement), so the ball was passed over and
projectile proximity gave the hit to a Link's bomb 11 units off.

**Off the decomp:** `it_80273130` (`it/it_2725.c` at 79b13a3) takes one off an item's life timer and expires it at 0,
so an item showing 1 is gone the next frame and one showing 2 shows 1. **Counted** (`.cache/debug/expiry-probe2.mjs`,
replays 0-1000, 24 Oct 2026): an item that vanished last showing 1 had no hit beside it (within 20 units at either
frame) 13,660 times, and where a hit landed beside one the record named its owner on 19 of 125 victims; one last
showing 2 had a hit beside it on 26 victims, the record naming its owner on 25 — as at 3 to 6: 27 of 28, 38 of 38, 24
of 25 and 42 of 45.

**Built:** the threshold 1. Measured (`SDS_EXPERIMENTS=expiry-one`, `.cache/full-bde` against `.cache/full-tjd`, each
changed answer re-run under each change alone): f12178 fixed, eight open hits answered over the older replays, and 46
right answers moved, the same player each, six of them over the scoreable replays; nothing anywhere turned wrong or
open. Made the default (`.cache/full-bded`); `SDS_NO_EXPIRY_ONE=1` puts it back at 2.

### A needle carries a hitbox only while it flies — shipped

*28-29 Oct 2026, from the older replays' residue, where it had been a guess (`guessIdle`) since that residue was first
listed (`.cache/ledger-older-sfld.txt`).* 20220327T003858 f8354: a Fox took 3.00 from a Jigglypuff's second jab — state
45, counter 5; `Attack12` is one hit of 3 from three hitboxes on bone 34, out on frames 5-6 (`framedata-disc.json`) — as
her teammate Sheik's needle vanished 6.8 units off him. The needle had bounced off the Jigglypuff at f8297 (friendly
fire, on in that game) and fallen in state 4 since, its timer standing at 120. Both froze 4, floor(3/3 + 3); the
Jigglypuff's `lastAttackLanded` turned 0 to 3 and the Sheik's stood; `lastHitBy` named the Jigglypuff. The item rule,
asked ahead of move timing, gave the hit to the Sheik: hers was the one owner's item gone beside the victim, the 3.00
within a needle's cap, and its timer nowhere near the expiry guard's 1 (2d, "An item expires from a timer of 1, not 2").
Those figures were read off the frame cache by the residue investigation of 28 Oct 2026 (`.cache/debug/wf-f8354-jab.mjs`
and `wf-f8354-needle.mjs`) and re-derived by its refute verdict (`wf-f8354-ref-needle.mjs`). That the jab took the
needle is inferred, not read: the jab's were the only live hitboxes near it, and their bone's position is not in the
replay.

**Off the decomp and the disc.** A Sheik needle carries a hitbox only in state 0, flying. Its state table
(`it_803F6F50`, `it/kinds/itseakneedlethrown.c` at 79b13a3) plays description n in state n, and `PlSk.dat` article 0's
description 0 makes four hitboxes of 3 where descriptions 1-4 make none (`scripts/read-item-scripts.mjs`, re-read 29 Oct
2026). Every entry to another state is `Item_80268E5C` with `ITEM_ANIM_UPDATE` alone, which without `ITEM_HIT_PRESERVE`
turns every live hitbox off (`it_802725D4`, `it/it_2725.c`; `it/item.c`): state 1, falling from rest (`it_802B00F4`
zeroes its velocity, and the state's Phys only adds gravity: a dropped needle); state 2, stuck, from three ground
contacts in five while flying and from every landing of a bounced one; state 4, bounced, from the other two contacts in
five, from every landing of a dropped one, and one time in three on dealing damage, clanking, being hit or hitting a
shield (`it_2725_Logic109_DmgDealt`, `_Clanked`, `_DmgReceived`, `_HitShield`; otherwise each returns true, which
destroys it — through `processCallback`, `it/item.c`, for the first three, and `Item_80269DC8` for the shield). Nothing
in the file enters state 3, and nothing but its launch (`it_802AFF08`) enters state 0. And a bounced needle does not run
out: every entry to state 4 sets its timer to the attributes' x4, 120 off the disc (`it_80275158`), and state 4's Anim,
alone of the five, never calls `it_80273130`, the countdown, so the expiry guard cannot speak for it. It leaves state 4
by landing, into state 2, where the count runs again from 120 (`itSeakneedlethrown_UnkMotion4_Coll`), and, as
`it/item.c` was read, leaves the list by a blast zone (`Item_802696CC`) or by being hit, two times in three
(`OnTakeDamageThink`). So a needle gone beside a victim, not flying on the frame before, dealt nothing.

**Counted first, in scratch** (the residue investigation of 28 Oct 2026: copies of the resolver with the change,
`.cache/debug/wf-f8354-ra.mjs`, `wf-f8354-ref-ra.mjs` and `wf-f8354-cost-ra.mjs`, and the walks `wf-f8354-net.mjs`,
`wf-f8354-rerun.mjs`, `wf-f8354-ref-scan.mjs` and `wf-f8354-cost-walk.mjs`; not the harness). Over every Sheik and Zelda
game of both scored sets (543 and 129) and of the older replays at walk indices 0-610 and 3014-3599, each game re-asked
in full under both, blinded as its harness blinds, wherever such a needle vanished on a frame someone was hurt (26, 2
and 31 games), and the 19 older games, of all 2,295, where one vanished within the item rule's reach of an asked victim:
f8354 wrong → right, by move timing, and nothing else changed. Of the 29 asked hits found with such a needle so near, in
the Sheik and Zelda games the item rule answers anything in (`wf-f8354-net.mjs`), exact damage answers 28 ahead of the
item rule; the item rule's own answer, asked alone, turned from wrong to none on two, 20220529T220041 f8201 among those
28 and 20220423T223901 f1625 (`wf-f8354-ref-scan.mjs`, every 7th Sheik and Zelda game it answers nothing in), exact
damage answering both right either way. About 1,680 older Sheik and Zelda games were not walked.

**Built:** in `resolveViaItem`'s loop over the items that vanished, beside the stuck needle and the props, a needle
whose copy on the frame before was not in state 0 (`NEEDLE_FLYING_STATE`) is passed over. It is the reading two of its
neighbours already made: the two-source split keys a needle's box to state 0 alone (`SPLIT_PROJECTILE_BOXES`), and the
item rule's own count of needles bouncing off the victim takes only those flying the frame before. The review of 29 Oct
2026 found no defect in the code; its one note, that the comment gave the jab one hitbox where `framedata-disc.json`
gives three of 3, holds, and the comment says three. Measured with the other readings of the residue investigation of 28
Oct 2026, all on together (`.cache/full-rx28` against `.cache/full-shtx`, both scored sets and the older replays), every
changed answer re-run under each alone (`.cache/debug/attr-rx28/join.txt`): f8354 fixed over replays 3000-5356, the item
rule's Sheik giving way to move timing's Jigglypuff, `lastHitBy`'s; it alone gives none of the other 767 answers that
changed between the arms, so the risk its port named — a hit the item rule had turned down for two owners' items gone
beside the victim, one of them a spent needle, which it would now answer — shows in none of them; nothing anywhere
turned wrong or open. `SDS_NO_NEEDLE_SPENT=1` turns it off.

**Not read, and not covered.** The four other rules that pass over a stuck needle — projectile proximity, the
release-projectile rule, exact damage's item suspects and the item tip (`resolveViaProjectileProximity`,
`resolveViaReleaseProjectile`, `resolveViaExactDamage`, `resolveViaItemTipHit`) — still pass over only that one, by its
speed (`isStuckNeedle`), so a dropped or bounced needle within their reach is still a candidate there. The finding named
the frame-before test as a follow-up for two of them, the release-projectile rule's items of the frame before and the
item tip's, and said projectile proximity, which reads the frame's own items, must not take it, a needle that has just
hit and bounced being in state 4 on that frame; its notes put two of those three places in the wrong functions (its
refute verdict), and exact damage's own item filter they did not name. None of it was built or measured. Exact damage
answered 28 of the 29 hits above before the item rule was asked, every one right; whether its item suspects ever take in
a spent needle is not checked. Nor does the stale table's pick of the projectile a hit came from (`projectileOf`,
`src/staleMoves.mjs`) read a needle's state; whether that matters is not checked. What took the needle at f8354 is
inferred, but the fix does not rest on it: nothing gives a needle in state 4 a hitbox, whatever removed it.
*Exact damage's item suspects read the state since (29 Oct 2026; "A needle its victim's launch rules out", below):
a needle listed on the frame before in a state other than 0 is no suspect there, `SDS_NO_NEEDLE_SPENT_EXACT=1`; it
fixed nothing alone and moved 45 answers between rules, the same player each.*

### A needle its victim's launch rules out — shipped

*29 Oct 2026, from the residue: the second set's one error and one of the older replays' two, read by the needle
investigation of 29 Oct 2026 (a workflow of three investigators and a critic; every figure below re-read by the critic
or by the build's three reviewers unless marked).* Two hits where the rules credited a Sheik's needle the victim's own
launch says was not the hit the game credited:

- **20261020T153405 f7278 P3** (the second set). A Falco took 2.73, launched straight up, (3.98e-8, 0.7159), from no
  launch on the frame before, and the record names a Peach: it is her float down aerial's box 1 (state 348; angle 90,
  growth 50, base 12, at d = 3) to float precision, through `src/knockback.mjs` at the percent `ftColl_80079AB0` reads
  (`.cache/debug/wf-ndl-7278-launch.mjs`). A needle flying on the frame before vanished 20.2 units from his feet, having
  landed on a Marth, whose launch, (−0.97831, 0), is its angle-0 box at d = 2 to float precision. Exact damage fitted the
  Sheik twice over: by that needle, and by one bounced off the Marth at f7274 and in state 4 since, which carries no
  hitbox ("A needle carries a hitbox only while it flies", above). Had the needle landed on the Falco too, its knockback
  (31.68 at d = 2) would have beaten the aerial's 23.86 — the credited hit, launching him its way — and he would have
  taken 5.46.
- **20220506T223053 f261 P3** (older, scored against `lastHitBy`). A Falco took 2.73, launched (−1.042, 0), his attackX
  +1.359 on the frame before, and `lastHitBy` names his teammate Sheik: her needle, flying −x, bounced 16.4 units from
  his feet as her `currentComboCount` rose 1 to 2 (`ftColl_800763C0`, `ft/ft_0763.c` at 79b13a3, adds to `x2090` only
  on a repeat on `x2094`, her last victim, him), and his launch is its angle-0 box at d = 2 to five places. The other
  Sheik's needle, flying +x and left of him, vanished 17.5 units from his feet — on her own teammate, a Jigglypuff,
  launched +1.013 its way (friendly fire, on in that game) — and the item rule credited it by its radius; the needle
  rule's window credited her other needle, which had bounced off the Jigglypuff on the frame before.

**What the game does.** Of a frame's hits on a fighter, `ftColl_8007A06C` (`ft/ftcoll.c` at 79b13a3) credits the
strictly largest knockback, and the launch the replay records is made of that hit's angle and knockback
(`ftCo_8008DCE0`; 2c, "What the game does to a launch after the formula"). A needle's four hitboxes point at 0 and 70
degrees, both forward (`PlSk.dat` article 0, description 0, `scripts/read-item-scripts.mjs`: 3, growth 34, base 24, size
1.95). For an item, `ftColl_8007A06C` sets the launch's side from the item's x velocity where its size is at least
`ItemCommonData` x78 — the victim launched the way it travels — and below it from the victim's x against the item's
(8c). x78 is 0.15 off `ItCo.usd` (read in scratch, `.cache/debug/wf-ndl-f261-itco.mjs`; that `it_804D6D28` is
`ItemCommonData` is inferred from the decomp's type). The velocity read is the flying one: the victim's
`Fighter_procCollResolve` and the needle's `Item_8026A294` are both process 14, a fighter's on `p_link` 8 and an item's
on 9, and `HSD_GObjProc_QueueProc` keeps one process in `p_link` order (`ft/fighter.c`, `it/item.c`,
`sysdolphin/baselib/gobjproc.c`, read at doldecomp master 598987c), and it is `Item_8026A294` that runs the needle's
`it_2725_Logic109_DmgDealt`, which zeroes its x velocity as it bounces (`it/kinds/itseakneedlethrown.c`). So a launch
neither box gives, or to a side the needle could not send its victim, is another hit's, whatever needle lay beside them.

**One needle can land on two fighters**, confirmed — the refuter's frames in "Where it stands" were real: at
20260624T180434 f168 and 20220701T210051 f2820 one needle left the list as two fighters each took its damage, both
launched by its boxes, the Sheik more than 60 units off (`.cache/debug/wf-ndl-7278-two.mjs`, checked by the critic).
`Fighter_procAttackColl` (process 13) tests every item's hitboxes against each fighter, skipping a hitbox whose victim
list holds them, before `Item_8026A294` (14) deals the needle's hit (doldecomp master 598987c). That is why distance
cannot say a needle missed — the fighters it hit at f168 and f2820 were 16.47 and 15.71 units from its sweep over the
frame, and the Falco it missed at f7278 16.27 — and the launch can.

**A needle's knockback takes the whole number of its staled damage**, read off needles' own launches
(`.cache/debug/wf-ndl-7278-pop.mjs` and `wf-ndl-7278-pop-d.mjs`, re-run by the critic): over free victims who took one
needle's damage and whose record names its owner, the launch fits d = trunc(damage) on 1,101 of 1,105 hits at a whole
2 (837 of them refusing d = 3), 1,204 of 1,208 at 3 and 10 of 10 at 1 over the main collection's 1700-2999, and 140 of
140 and 264 of 265 over the second set — as `ftColl_80077C60` logs `(size_t) raw_dmg` for an item. That answers 2e's
"which d a needle's hit takes was not read off any needle's launch" ("A needle that lands vanishes two times in
three"). The two-source split's needle source still reads the unstaled 3, which is not the game's figure; unchanged,
and what changing it would move is not measured.

**Built**, in `needleNotCredited`, read wherever a needle is credited by where it lay — exact damage's item suspects,
the item rule's vanished needles and the needle rule's bounced ones — two readings, each its own switch:

- **The side** (`SDS_NO_NEEDLE_SIDE=1`). A needle flying on the frame before is given a side only where both branches
  agree — its x velocity then, and the victim's x against where it hit (a frame's velocity on, or where it shows
  bounced) — so nothing rests on x78, though a flying needle's x speed is mostly 4 or 2.83 and one of 0.024 was seen.
  It is not the credited hit if the recorded attackX is against that side and the frame before's is not, so no
  leftover launch (2c's combine) can have turned it. A spent needle, drifting, is given none.
- **The angle** (`SDS_NO_NEEDLE_ANGLE=1`). Where the victim's launch on the frame before is zero, the recorded launch
  mirrored to x ≥ 0 must lie within 1 degree of 70 or within `STEEPEST_FLOOR_DEGREES` of level, read only where the
  victim took one needle's damage (1.64 to 3.01), froze, and was launched at `SILENT_BELOW_SPEED` or more. The frame
  cache keeps no `isAirborne` (`scripts/lib/frame-cache.mjs`, `POST_FIELDS`), so every victim gets the floor's
  allowance. The tumble branch turns neither box: its bounce reflects the world y,
  `ftCo_Damage_CalcVel(pos.x, -pos.y * x1EC)` in `ftCo_8008DCE0`'s ground branch, so the 0 box stays level, and a jab
  reset, which takes that branch at any percent (`ftCo_DownDamage.c` calls `ftCo_8008DCE0` with a motion), does the
  same (both read at doldecomp master 598987c); every victim lying down with no old launch among the probe's rows was
  launched at 0, 7 over both scored sets. The one shape it does not allow for is the 0 box slid along a floor steeper
  than `STEEPEST_FLOOR_DEGREES`.
- Neither is read for a victim held, carried or command-captured on either frame, or thrown on the frame before
  (`needleLaunchBound`), whose launch need not be a hit's own on them: at 20260722T114744 f3614 a fighter being
  pummelled took the release's 7.50 and launch, (+3.016, 0), as a needle flying −x landed on his holder, and the record
  names the needle's owner for both (the review's scratch, `.cache/debug/ndb-mf-look.mjs`).

And beside them, in exact damage's item suspects, **a spent needle is no suspect** (`SDS_NO_NEEDLE_SPENT_EXACT=1`): one
listed on the frame before in a state other than 0 is passed over, as the item rule passes it over ("A needle carries
a hitbox only while it flies", above); one new on the frame is kept, having spawned and hit inside the frame.

**Counted first, in scratch** (copies of the resolver, not the harness). The critic's population probe
(`.cache/debug/wf-ndl-critic-dir.mjs`, over the Sheik and Zelda team games of both scored sets, 130 and 568: every hurt
victim within 60 units of a needle flying on the frame before and gone on the frame, who took one needle's damage,
froze, was neither held nor thrown and was launched at 0.05 or more): the angle refused f7278 alone, and none of the
2,726 rows whose record names the needle's owner, 1,283 of them with no old launch; the side refused none of its rows,
so it says nothing of the side's cost. The f261 investigator's walk of the side in the item and needle rules
(`.cache/debug/wf-ndl-f261-cost-walk.mjs`, the Sheik and Zelda games of both scored sets and of the older replays at
0-1700 and 3000-5362, the 110 where a needle lay within either rule's reach re-run in full, 21,967 hits): f261 fixed and
nothing else changed. The review's walks of the port (`.cache/debug/ndb-rev-walk.mjs`, the Sheik and Zelda team games of
the second set and of the main collection's 1700-2999, 22,175 and 93,587 hits) found the two defects the guards above
fix — the side read for a held victim, and off a spent needle's drift — and nothing turning wrong or open.

**Measured**, all three on together (`SDS_EXPERIMENTS=needle-spent-exact,needle-side,needle-angle`, `.cache/full-ndv`
against `.cache/full-rxd`, the second set against `.cache/full-new-kbt`; both scored sets and the older replays, every
answer compared), each changed answer re-run under each switch alone (`.cache/debug/attr-ndv/join.txt`): f7278 fixed by
the angle alone, P2 by exact damage to P1 by move timing; f261 fixed by the side alone, over replays 3000-5356, P1 by
the item rule to P0 by the landed signature; and 46 answers moved between rules, the same player each — 44 right
answers and a broken hit's by the spent reading alone (39 to exact damage, from move timing, the item rule and the
needle rule; three to the item rule, two to projectile proximity and one to the landed signature, where a spent needle
had been exact damage's fit), three of them by the angle alone too (20220603T173147 f124, 20250420T131615 f8022,
20261007T181701 f2329), and one by the angle alone (20230114T181311 f2749). Nothing anywhere turned wrong or open. The
side changes nothing but f261. The spent reading measures equal, fixing nothing, and is made the default as the decomp's
reading the item rule already makes, closing the gap "Not read, and not covered" above listed — as the climbers' item
throw was (2e, "The climbers' throws read under their disc name"). Made the default (`.cache/full-ndvd`, every answer
the same as `.cache/full-ndv`'s).

**Not built.** The launch's size beside its direction — the needle's boxes put through `launchModelFits` under both
crouches (`.cache/debug/wf-ndl-7278-make-vt.cjs`): of the six needles it took off a suspect list over both scored sets
it was wrong on four, each a needle that did land, 13-14 units off, whose launch is the launch model's residue rather
than the needle's: 20250417T212814 f9459, 1.20001 times the needle's, a victim just reaching a smash's charge frame,
which `victimCharging` misses; 20260629T194923 f7707 (−0.98928 + 0.33147 − 0.025, a Luigi's traction, the friction
branch gated off by the |y| ≤ 0.6|x| test) and 20250417T203049 f8644 (−0.91487 + 0.01553, an old launch kept undecayed
through a freeze), combines `launchModelFits` does not make; 20250421T213306 f2181, not explained (causes inferred from
the figures by the critic, not traced). Those three are leads for the launch model, not for this rule. And exact
damage's firing branch passing over a Sheik by the angle (`needle-angle-firing`), deleted unmeasured by the harness: in
the review's walk it fixed nothing, moved five right answers and refused the Sheik the record names, by another of her
moves, three times (the comment beside the firing branch).

**Not read, or not covered.** Neither reading reaches projectile proximity (`resolveViaProjectileProximity`), which
after move timing credits an owner for any needle of theirs in reach, nor the two-source split's needle sources, which
credit by the larger knockback: a needle refused here can still be credited there. The third older error,
20220629T232706 f398, is a needle too — the Marth's launch, (1.15942, 0), is its angle-0 box at d = 3 to five places,
the Sheik's combo count rising 1 to 2 — but exact damage credits a Ness's PK Fire pillar, whose figures in
`PROJECTILE_DAMAGES` ([2, 3], from SSBWiki) are read at any age where `PlNs.dat` article 1 makes its 3 ~~only for its
first 9 script frames~~ *for the frame it is made and its first 7 steps, its 2s made on its 8th — the disc reader's
frame 9 ("A PK Fire pillar's figure, by its own clock", below)* (measured over 636 credited pillar hits in the 89 Ness games: 3 times a factor at ages 1-7, 2
from 8, ~~the boundary's frame not explained~~ *explained since: the script's first step runs as the pillar is made
and takes a frame's rate off its timer before frame 0's commands, so its frame-9 commands run on its 8th step after
that frame; its ages here were frames since it first shows, not its steps*); the pillar's boxes, angles 90 and 93,
cannot give the launch either. ~~Not built here: the pillar's figure moves 105 PK Fire bolt hits that exact damage now
gets right through the newborn pillar's 2, and the bolt's own figure is to be read beside it.~~ *Superseded (29 Oct
2026; "A PK Fire pillar's figure, by its own clock", below): the 105 moved only where the newborn pillar was read without
its 2 — as its 3 in eb894c8's scratch (`.cache/debug/wf-ndl-f398-make-ra.cjs`, its age 0 under 8), as nothing in the age
investigator's (`.cache/debug/pkf-age-cost-A.txt`); read as its bolt's landing, its bolt's 2, they stay, and the
pillar's clock fixes f398.*

### A PK Fire pillar's figure, by its own clock — shipped

*29 Oct 2026, from the older replays' last error.* 20220629T232706 f398 (replays 3000-5356): a Marth took 3.00, freezing
4, a Sheik's needle's — his launch, (1.15942, 0), its angle-0 box at d = 3 — and exact damage gave it to the Ness whose PK
Fire pillar stood beside him, 38 steps old, `PROJECTILE_DAMAGES` reading the pillar's [2, 3] (from SSBWiki) at any age.

**Off the disc** (`scripts/read-item-scripts.mjs "<iso>" PlNs.dat 0:1 1:1`, one description each by their state tables,
`it_803F6B28` and `it_803F6B60`; the pillar's script word by word by the investigation's scratch reader
`.cache/debug/pkf-age-script.mjs`, 29 Oct 2026). The bolt (item 66), article 0, description 0: one hitbox of 2 (size
2.15, angle 80, growth 50, base 40, fire). The pillar (67), article 1, description 0: hitbox 0 of 3 (size 2.73, angle 90,
growth 50, base 10, fire); `04000009`, a wait of 9; a loop opened (`0c00000b`); hitbox 0 of 2 (5.47) and hitbox 1 of 2
(3.13, y + 9.38), angle 93, base 24; `04000002`; command 16 sub-op 0 (`40000000`), then `04000006` `10000000`
`00000000`. Attributes: the pillar's life 100 at +0 and at +4 the 3 `Logic24_DmgReceived` multiplies its damage by; the
bolt's life 20 at +0 and at +4 the 3 its pillar is raised by.

**What the game does, read at doldecomp master 598987c** (copies kept in scratch, `.cache/debug/pkf-critic-decomp`):

- **The pillar is its bolt's landing.** It is made at process 14 by the bolt's `it_2725_Logic23_DmgDealt` or `_Clanked`
  (`it/kinds/itnesspkfire.c`), run from `Item_8026A294`, at the bolt's position + 3 in y, after process 13's collisions
  have pushed the bolt's hit (`Fighter_procAttackColl`; `ftColl_80078998`) — that order across objects inferred from each
  proc's `s_link`, the scheduler not read, and whether process 14's own pushes (`Fighter_procCollResolve`,
  `ftColl_8007BE3C`) come before the bolt's not read. It copies the bolt's attack id and instance (`it_8027B0C4`,
  `it/it_279C.c`). A hitbox is staled as the script makes it (`it_802790C0`, `it_80272460`), and one made after process 11
  is only placed on its first frame (`it_8027129C`): so a pillar lands nothing on the frame it is made. Measured: on a
  pillar's first frame, 118 hurt victims within 30 took the bolt's 2 at the bolt's factor, and no victim its owner is
  credited for took a 3 (the age investigator's, `.cache/debug/pkf-age-timer.mjs` over the 89 Ness games, its output
  not kept); and 136 of 136 bolts gone before their time beside a new pillar of
  their owner's show it at the bolt's position a frame's velocity on, + 3.00 in y; 77 gone with no pillar hurt nobody
  within 30 (`HitShield` and `Absorbed` make none); 12 pillars appear with no bolt listed, the bolt fired and landed
  inside one frame (`.cache/debug/pkf-critic-bolt-end.txt`).
- **The 3 gives way to the 2s on its 8th step, not its 9th.** `Item_80268E5C` runs the script's first step at once
  (`it_802799E4`, `it/itanimlist.c`), which takes the frame speed, 1.0 (`it/item.c`), off the timer before frame 0's
  commands run, and `Command_01` adds the wait: the timer stands at 8 after the pillar is made, so the commands the disc
  reader prints at frame 9 run on its 8th step after that frame, at process 1, before that frame's collisions. (The
  fighter throws' frame-late shot of c14454d has the same shape; whether it shares the cause was not checked.)
- **The 2s are made once.** Command 16 sub-op 0 is three words (`it_8027978C`), so the wait of 6 and the loop's close
  are taken as its arguments and the loop never closes. Measured: pillars whose bolt pushed nothing (a shield hit,
  inferred) go on dealing 2.00 at clocks 33-97 where the queue then reads 0.91 (the age investigator's; 20260708T174734
  pillar #6, six such hits).
- **A frozen pillar's clock stands.** The script, and the life timer (`itNesspkfirepillar_UnkMotion0_Anim`, 1 a step),
  run only while `flags.x9` is clear (`Item_80269528`). Hit, the pillar freezes, and `Logic24_DmgReceived` takes 3 times
  `xC9C` — the damage it has taken in all, which `OnTakeDamageThink` adds each hit to — off its timer, at least 1 left.
  It also stood for 4 frames from a Marth's Counter catching its hit (three such stands in two of six games probed; the
  review's `.cache/debug/pkc-rev-stands.txt`); the decomp's other freezes — on dealing damage, clanking or hitting a
  shield (`Item_8026A294`'s `xCA8` under `flags.xC`, `ItemAttr` `x1_5`, and `xCC0`) — were not read; and a hit it lands
  on a fighter, a Counter's catch aside, does not freeze it, going by its timers in those six games: every stand there
  follows a hit it took (62) or a Counter's catch (12), and stands were not counted by cause over the 148 pillars. Over
  the 148 pillars of the 89 Ness games: every timer starts at 100 (`.cache/debug/pkf-age-census.txt`); 13,814 falls of 1 and 296 stands; of the 47 falls
  above 1, 35 are 1 + 3k, 5 are 3k straight after a stand (a hit while frozen, its step not run: 20230111T154653 pillar
  #111 f4678, 82 → 64) and 7 end at 1 (`.cache/debug/pkf-critic-timer.txt`). ~~each 1 + 3 × a whole damage, or clamped~~ (the
  investigation's first count, corrected by its critic). f398's pillar never froze: first listed at f360 at 100, its
  timer fell 1 on every frame to 62 at f398, 38 frames on.
- **A bolt whose hit truncates to 0 flies on.** Every landing destroys the bolt, but its landing runs only where `xC34`,
  `(int)` the scaled damage (`ftColl_80077C60`, `ft/ftcoll.c`), or `xC4C` is set (`Item_8026A294`): a 2 truncates to 0
  only on a held fighter (unheld, even at the stale floor 0.55, it is 1.1); held and halved, it truncates at any factor
  under 1, and the bolt flies on and makes no pillar (the DamageIce
  scale, `ftCommonData` `x714`, and the victim's `x182C` not read). So does a tip hit, whose branch never writes `xC34`;
  it lands 1. 20220614T214339 f4451 (unscored, `lastHitBy` 6): a Fox held by a Sheik took 0.91, `fround(2 × 0.91)`
  halved, freezing 3; the Ness's bolt was 7.8 units off on the frame before (5.9 on f4451) and flew on, listed to f4454
  and gone on f4455 with 2 left on its timer, no pillar made and nobody hurt (what removed it not read); his
  `currentComboCount` rose 0 to 1, and the Sheik's `lastAttackLanded` stood at 0 until her pummel landed at f4458. The
  Ness's by hand — corroborated, not proven: with that push in his queue, his dash attack at f4611 (5 × 1.00) and PK
  Thunder at f5539 (8 × 0.98) fit exactly.
- **The 16-frame re-hit is the hitboxes' own.** Every pillar and bolt hitbox's sixth word carries a re-hit count of 16
  and the bit that sends `ftColl_80077C60` to mode 5, which gives the victim a countdown of 16 on every hitbox of the
  group, counted down every frame (the age investigator's reading; only the mode-5 choice in `ftColl_80077C60` was
  re-read by its critic). Measured (`.cache/debug/pkf-age-census.txt`): 204 re-hit gaps of exactly 16, same pillar and
  victim, and 56 longer; of the 63 shorter, 61 are a 3's victim hit by the fresh 2s from clock 8, and the other 2 fall
  between two hits by the 2s, each on a frame where another pillar first shows (20220630T004358 f4223, 20220630T005340
  f1331), put down to the census's attribution and not checked. No rule rests on it.

**The figure by the clock, measured** over the 89 Ness games of `D:/Slippi/doubles` — walk indices 1316-4965, 17 of
them in 1700-2999; `D:/Slippi/2026-10` has no Ness — isolated hits, the truth the record's attacker where the replay
carries one, else `lastHitBy`, in `.cache/debug/pkf-age-census.txt`, and `lastHitBy` alone in `pkf-critic-census.txt`
(the investigation's scratch). The censuses count every fall of the timer, which runs one past the built clock after
each of the five 3k falls straight after a stand; counting that way changed no answer. Every hit at clock 1-7, 89, is 3 times the factor after the first frame's pushes, none needing the factor before them
(`.cache/debug/pkf-age-census.txt`: 85 fit only that factor or the queue now, 4 all three); the three at clock 7 are 3s
and the 58 at clock 8 2s; the six at clock 0 are 2 times a factor (`.cache/debug/pkf-critic-census.txt`). Of 399 at clock
8 or more, 388 are exactly 2 times the factor of the frame the clock reached 8; of the rest, four are held victims, one
a two-hit frame, and six hits, two on each of three pillars whose 2s the rebuilt queue stales without a push it
misses, all three traced (the age investigator's): a bolt fired and landed inside 20220630T004358 f4223, never listed, its push 8 frames late; another pillar's first push landed
as the second of two hits at 20220630T003326 f8039; and the bolt's push at 20220522T214019 f5145 missing altogether. The
switch at 8 had been measured before it was read — eb894c8's 636 credited hits, "ages 1-7, 2 from 8", its age the frames
since the pillar first shows — and the timer's clock is decisive on four hits that age misses: 20230111T154653 f4685
(2.73 at 17 frames shown, clock 6; 7 counting every fall, as the censuses here do) and 20220629T233614 f12150, f12166 and f12182 (a pillar frozen before clock 8, its 2s
staled later than its first frame + 8).

**Built** (`pillarClock`, `pillarFigure`, `boltUnderOne`, in `src/resolveAttacker.mjs`, read at the four places that
read an item's figure with its spawn: exact damage's item suspects, the release-projectile rule's spent filter and its
fit, and the item tip rule). The pillar's clock is the count of its frames since it was made on which its
`expirationTimer` fell, but not a fall of a whole multiple of 3 straight after a stand or a hit (a hit taken while
frozen). By the clock at the hit: 0, its bolt's 2 at the pillar's spawn factors; 1-7, the 3 at the factor after its
first frame or now; 8 and on, the 2 at the factor of the frame the clock reached 8, or now (`SDS_NO_PKFIRE_PILLAR_CLOCK=1`).
And in exact damage alone, a bolt flying on the frame before and still listed is fitted only where `fround(2 × f)`, halved
on a held victim, is under 1, so only on a held victim at a factor under 1 (`SDS_NO_PKFIRE_BOLT_UNDER_ONE=1`). Counting
every fall in place of the clock changed no answer (`.cache/debug/pkf-critic-walk-PBuX.txt` the same as `-PBu.txt`). No
fall of a multiple of 3 straight after a fall above 1 was seen: of the nine over the 148 pillars, six follow a stand
(`pkf-critic-timer.txt`) and three a fall of 1 (the review's `.cache/debug/pkc-rev-rehit.txt`). So the exemption after a
hit, added on the review's reading after the arm below was measured with the exemption after a stand alone, changes no
count over these pillars; `.cache/full-pkcd` measures the clock as built.

**Counted first, in scratch** (`.cache/debug/pkf-critic-ra.mjs`, built from eb894c8 by `pkf-critic-make-ra.cjs`,
re-asking every row of `.cache/answers-ndvd` and `answers-older-ndvd` in the 89 Ness games, 15,846 hits, blinded as each
harness blinds); the port in `src` reproduced it hit for hit (`.cache/debug/pkf-port-walk-both.txt` against
`pkf-critic-walk-PBu.txt`).

**Measured** (`SDS_EXPERIMENTS=pkfire-pillar-clock,pkfire-bolt-under-one`: the main collection in `.cache/full-pkc` against
`.cache/full-ndvd`, the second set in `.cache/full-new-pkc` against `full-new-ndvd`, and the older replays in
`.cache/precision-*-pkc.txt` against `-ndvd.txt`, every answer compared), each changed answer re-run under each switch alone
(`.cache/debug/attr-pkc/join.txt`) — the same 38 hits the scratch gave. The pillar's clock alone: f398 fixed, P2 by exact
damage to P3 by the landed signature; five open hits answered, each the truth's (20220630T004713 f9254 and f9270,
20220630T005716 f10150, 20220701T212924 f7034 and f7050); and 29 right answers moved to exact damage, the same player
each — 12 from projectile proximity, 11 from the item rule (two of them the scoreable set's, 20250412T203440 f5760 and
f5766), and two each from move timing, the needle rule and the contested signature. The bolt under 1 alone: f4451 from
the Sheik by pairing to the Ness by exact damage, and f4611 and f5539 moved to exact damage by its push, from move timing
and the item rule, the same player. Nothing anywhere turned wrong or open; the second set did not change. Replays
3000-5356 **352,267 / 0** from 352,261 / 1 (`.cache/precision-3000-5356-pkc.txt`): the older replays' residue **0** (`.cache/ledger-older-pkcd.txt`). Made the
default (`.cache/full-pkcd`, every answer the same as `.cache/full-pkc`'s).

**Not built.** The launch's angle for PK Fire, as the needle's is read ("A needle its victim's launch rules out", above):
a launch from rest, or replacing one whose hit was at most 5 frames back outside hitlag, lies at exactly 80, 87 or 90 on
432 of 432 hits whose `lastHitBy` names the item's owner, the owner not frozen afresh — 93 reads 87 folded to x ≥ 0; of
the 5 where he was, 4 lie off all three, his own hitbox credited (inferred) — the rows frozen victims, up to 3.01
damage, launched at 0.05 or more (`.cache/debug/pkf-critic-angle-pop.txt`). Alone it fixed f398 and moved 11 right
answers; on top of the clock and the bolt's readings it changed nothing (`pkf-critic-walk-PBA.txt` the same as
`-PB.txt`, whose answers are `-PBu.txt`'s), so it measures equal. In the critic's scratch too: a newborn pillar read as
nothing in place of its bolt's 2, which moved 140 right answers beside the same six fixes (`pkf-critic-walk-PN.txt`; the
105 bolt hits the needle section's "Not read, or not covered" counted, moved by any reading without the newborn's 2,
among them); and the bolt's 2 wherever it is gone
on the frame, which on top of the newborn pillar's changed nothing. In the age investigator's (`.cache/debug/
pkf-age-cost-*.txt`), not re-run: the factor of the frame the 2s were made alone, without the queue as it stands now,
which turned 20220630T004358 f4301 open, a push the rebuilt queue makes late; the pillar's factor by its bolt's own
attack id, as `it_8027B0C4` copies it (arm D): no fix, and six more answers moved than arm B, whose newborn pillar is
read as nothing, not measured against the reading built here; and the bolt's 2 for any bolt still listed (arm E),
which reads bolts the decomp says did not land. In the bolt investigator's (`.cache/debug/pkf-bolt-arm-bounce.log`
against `-landed.log`): a bolt bounced off a shield, which rests on
`itColl_BounceOffShield`'s return value, not read, and reached one hit, right before and after.

**Leads left open.**

- 20220629T233614 f12119: 3.64 freezing 3 — two hits of 1.82, by the freeze — beside pillar #240, new with no bolt listed.
- Three pushes the rebuilt stale queue misses, from the age investigator's trace (`src/staleMoves.mjs`'s residue):
  20220630T004358 pillar #22, 20220630T003326 #150, 20220522T214019 #62, above.
- The spawn record keys a pillar to its Ness's move on the frame it is made, where the game copies the bolt's attack id
  (`it_8027B0C4`): three pillars carry move 1 where their bolt's is 19, and three a different instance (the age
  investigator's count).
- A newborn pillar's 2 is its bolt's, staled when the bolt was made, and is read at the factor before the pillar's first
  frame or now: the six clock-0 hits of the census are all pillars whose bolt was never listed, so a bolt that flew
  listed while its owner's queue changed has not been checked against it (the review's note).

### A Link's or Young Link's boomerang, by its state — shipped

*16 Oct 2026, from the item class's errors.* 20260708T171814 f7141: a Young Link's boomerang turning back off its
victim for 7.00, which exact damage gave a Pikachu whose Thunder Jolt is 7 too — exact damage held no figure for
either Link's boomerang, so it saw only the jolt.

**What each state deals, read off the disc.** The boomerang (`It_Kind_Link_Boomerang` 60, `It_Kind_CLink_Boomerang`
61) has four states, and its state table gives states 1-3 descriptions 0-2 (`it_803F6920`, `itlinkboomerang.c` at
79b13a3). Article 1 of `PlLk.dat` and `PlCl.dat` (`scripts/read-item-scripts.mjs`): Link's carry **8, 6 and 3**,
Young Link's **11, 7 and 2**. Flying out (state 1) it is a thrown item, so it deals its hitbox, staled, plus 3 × its
speed less 0.4 (`it_8026B1D4`) — the speed one deceleration step on from the frame before, **0.047** a frame, its
special attribute +0xC on the disc for both.

**Measured** (`scripts/probe-boomerang.mjs`, every scoreable replay): of 10 boomerangs of the record's attacker
turning back off their victim (2 → 3), **9** deal state 2's figure at the owner's stale factor, the tenth a stale
table a step off (5.70, 6 at 0.95); and the **3** that hit flying out (1 → 3) come out at the thrown formula to
float precision — 16.759 (8 + 3 × 3.053 − 0.4), 19.018, and 16.439 with the hitbox staled to 0.96 and the speed
term not. State 3, flying home, is not measured, and is left out.

**Built:** `boomerangDamage`, read by exact damage for a Link's or Young Link's boomerang. Measured
(`SDS_EXPERIMENTS=boomerang-exact`, `.cache/full-bx` against `.cache/full-tbd`), every answer compared: labelled
197,473 / 22, 30 open → **197,474 / 21, 30 open**, f7141 fixed — exact damage now sees two fits and stands aside,
and the boomerang's own signature answers; 600-1700 171,079 / 37 → **171,082 / 36** and 3000-5356 352,089 →
**352,100**, thirteen open hits answered and an error fixed, a boomerang through a held fighter that the pairing
had given the holder (20230311T235156 f3944). Two broken hits, which nothing scores, moved the same way, from the
holder to the owner of a boomerang whose figure fits exactly (20220602T181008 f1825, 20230311T234646 f12323) —
unchecked beyond that fit. 135 right answers moved to exact damage, each to the same player; nothing scored turned
wrong or open. Made the default (`.cache/full-bxd`, identical answer for answer); `SDS_NO_BOOMERANG_EXACT=1` turns
it off.

**Flying home, state 3 — built since** (22 Oct 2026). The third description of each article: 3 for Link's, 2 for
Young Link's. Measured over the scoreable replays (`.cache/debug/boomerang-home.mjs`, a scratch probe): a hit the
record gives a Link with his boomerang flying home within 15 units is 3.00 twice and 2.73 (3 at 0.91) once, and
4.45 once, not read; no Young Link's. Read by exact damage (`boomerangFigure`), and by the projectile rule, which
had credited the owner of any item beside the victim: one whose state cannot deal the hit no longer counts —
20230102T164525 f6165 and f6178, a victim taking 3.00, freezing 4, with a Young Link's boomerang flying home 16
units off, credited to the Young Link where `lastHitBy` names the fighter who froze for it. Measured
(`SDS_EXPERIMENTS=boomerang-home`, `.cache/full-bhm` against `.cache/full-fin4`), every answer compared: those two
fixed and eight open hits answered, every one the record's, exact damage fitting a boomerang flying home; 84 right
answers moved, the same player each; nothing anywhere turned wrong or open; the scoreable figures unchanged.
`SDS_NO_BOOMERANG_HOME=1` turns it off.

**And a weapon stays in the projectile rule — measured, and deleted** (22 Oct 2026). The rule counts Fox's and
Falco's Blasters and the Links' bows, which deal nothing. Leaving them out (`SDS_EXPERIMENTS=projectile-no-weapons`,
`.cache/full-pnw` against `.cache/full-fin4`), prompted by 20220510T145609 f4024 — a Falco's gun 4 units from a
victim `lastHitBy` gives another — left f4024 open and turned five flinchless hits wrong and three right answers
open, two of them scoreable: a Fox's gun beside his victim is where his point-blank shots came from, which hit on the
frame they are fired and never reach the item list (20260709T192445 f3818-f3868). f4024 was a grab caught as its
grabber was launched (2e).

The ledger: 59 → **58** (`.cache/ledger-full-bxd.txt`), the items 15 → 14.

### Mario's cape and Dr. Mario's sheet: props, not projectiles — shipped

*20 Oct 2026, from the guesses (`guessIdle`).* 20260625T194731 f4703: a Captain Falcon's down-angled forward tilt
took a Samus and a Dr. Mario for 10.00 each, both freezing 6 with the Falcon. The item rule gave the Samus's to the
Dr. Mario, whose sheet — item 84 — vanished beside her on that frame, and which the projectile table listed at 10
and 12 (SSBWiki's figure, seen on 12 hits over 700 replays).

**What the disc says.** Mario's cape and Dr. Mario's sheet are one item's two kinds (`It_Kind_Mario_Cape` 83,
`It_Kind_DrMario_Sheet` 84, `it/forward.h` at 79b13a3; `itmariocape.c`, two states playing two descriptions), and
neither creates a hitbox in either description (`scripts/read-item-scripts.mjs`: `PlMr.dat` article 2, `PlDr.dat`
article 3). The damage is the fighter's own — hitboxes on bone 42 on frames 12-14 of states 345 and 346, 12 and 10
(`framedata-disc.json`) — which the fighter rules read. And the item goes when its owner leaves the special
(`ftMr_SpecialS_RemoveCape` calls `it_802B2674`), as a hit on him makes him do: on f4703 the Dr. Mario was five
frames into his aerial Super Sheet, seven short of its hitboxes, and the Falcon's tilt took him out of it.

**Built:** `isProp`, read wherever a stuck needle is (the item rule, projectile proximity, exact damage's items, the
item tip) and by the freeze rule's guard against an item beside the victim, which a cape had been holding shut.
Measured with the other three (`.cache/full-x4` against
`.cache/full-ptd`), every answer compared and each changed one put to the change that made it by re-running the hit
under each alone: f4703 right, by exact damage; over replays 1-600 an open hit answered (20221207T191601
f2050, the freeze rule no longer stopped by a cape) and five right answers moved, four to the freeze rule for the same
reason, each to the same player; over the older replays two more so. Nothing anywhere turned wrong or open.
`SDS_NO_CAPE_PROP=1` turns it off. The sheet's line in the projectile table's comment is marked superseded where it
stands.


### Peach's Toad, a prop, and its spore's 3 — shipped

*23 Oct 2026, from the older replays' residue.* Peach's counter holds up her Toad, `PlPe.dat` article 3
(`It_Kind_Peach_Toad`, the replays' 104; `it/forward.h` and `ftpeach.c` at 79b13a3), whose two states play two
descriptions (`itpeachtoad.c`'s `it_803F7528`) carrying no script at all; what the counter hits with is its spore,
article 4 (`It_Kind_Peach_ToadSpore`, 111), one hitbox of 3 — angle 80, base 80 — cleared on its frame 12
(`scripts/read-item-scripts.mjs PlPe.dat 3:2 4:2`). So the Toad is a prop, as the cape and the sheet are (above): it goes
when its Peach is hit out of the counter, and vanishes on frames it hit nothing. 20221217T213217 f1972: a Jigglypuff's
forward smash on its frame 12 took a Peach in her counter and a Marth beside her for 16.00 each, the Peach's Toad
vanishing, and the item rule gave the Marth's to the Peach. And the spore had no figure: 20221221T163443 f27, a Falco
took 3.00 beside a Peach's spore, the record naming the Peach, and exact damage gave it to the other Falco. **Built:**
the Toad among the props (`PROP_ITEMS`), and the spore's 3 in `PROJECTILE_DAMAGES`. Measured
(`SDS_EXPERIMENTS=toad-prop,peach-spore`, `.cache/full-pts` against `.cache/full-tlbd`), every answer compared: f1972
and f27 fixed, over replays 1-600, and 44 right answers moved, the same player each — the spores' hits from the item
rule to exact damage, hits beside a Toad from projectile proximity to the contested signature; nothing anywhere turned
wrong or open. Made the default (`.cache/full-ptsd`); `SDS_NO_TOAD_PROP=1` and `SDS_NO_PEACH_SPORE=1` turn them off.

### Ness's bat and yo-yo make no hitbox, and an attack with none out trades with nobody — shipped

*28 Oct 2026, from the older replays' residue; built 29 Oct 2026.* 20230111T153656 f7744, over replays 600-1700: a
Popo's forward throw let a Sheik go for its release, 4.75 — 5 at 0.95, set on the throw's frame 0, letting go on its
28 (`PlPp.dat` subaction 247, `scripts/dump-subaction.mjs`) — and her body took the climbers' Ness 2.9 units off for
6.00 as he held his forward smash's charge, `lastHitBy` naming the Popo. The release rule reads a thrown fighter's fresh
freeze as their own body's where they took no more than the release and the body struck a bystander in reach
(`releaseDamageOnly`), and the Ness was struck; but its trade guard turned it down, reading the Ness, hit mid-attack,
as perhaps having caught the Sheik as she caught him. The item rule then credited the Ness, whose bat vanished 1.4
units from her (both distances the investigation's). 2e's "A thrown fighter frozen by their own body on the release
frame" had read f7744 as the release rule taking the Sheik's freeze for a hit on her; it is marked where it stands.

**What the disc and the decomp say.** Ness's bat and yo-yo are `PlNs.dat`'s articles 9 and 10 (`It_Kind_Ness_Bat` and
`It_Kind_Ness_Yoyo`, the replays' 101 and 102, `it/forward.h` at 79b13a3; `ftNs_Init_OnLoad` in `ftness.c` loads them
so), and neither makes a hitbox: the bat's two descriptions none, the yo-yo's first none and its other three no script
(`scripts/read-item-scripts.mjs PlNs.dat 9:2 10:4`, read again 29 Oct 2026). What hits is Ness: his forward smash
starts its charge on frame 10 and makes 18 to 24 on frames 16-17 (`PlNs.dat` subaction 62), his up smash 9 then 6 and
his down smash 11 then 7 (subactions 66 and 67); and both yo-yo smashes put his hitbox 0 at a point read off his bone
61, detached from a bone of its own (`ftNs_AttackHi4_YoyoSetHitPos`; `ftNs_AttackHi4_YoyoUpdateHitPos`, their
`accessory4_cb`, through `ftColl_8007B8A8`; `ftnessattackhi4.c` and `ftnessattacklw4.c`) — the yo-yo's position by the
decomp's name for it (`yoyo_hitbox_pos`), not checked further. Both items go when Ness is hit: the forward smash where
it makes the bat (`ftNs_AttackS4_Enter`, `ftnessattacks4.c`) and the yo-yo's maker for both smashes
(`ftNs_AttackHi4_YoyoCreateItem`, where none is set) set `take_dmg_cb` to `ftNs_Init_OnDamage`, which despawns the
yo-yo and removes the bat (`ftness.c`), and `ftCo_8008EC90` runs it, through `ftCommon_8007DB58`, only where the hit
applied knockback (`ftCo_Damage.c`). So both are props, as the cape, the sheet and the Toad are (above), and vanish on
frames they hit nothing. And a fighter with no hitbox out hits nobody: `ftColl_80078C70` tests a fighter's hitboxes
against another only while live, passing over a `HitCapsule_Disabled` one (`ft/ftcoll.c` at 79b13a3). The guard read
`isAttackState` — the standard attacks, the grabs and throws, the floor and edge attacks, and every state from 341 up
— and Ness's forward smash is 341, his first own state (`ftNs_MS_AttackS4 = ftCo_MS_Count`, `ftNess/forward.h` at
79b13a3), held at its charge or not.

**Built.** The bat and the yo-yo among the props (`PROP_ITEMS`, read through `isProp` wherever the cape is), and the
stale table's own reading of a projectile passing them over too (`PROP_ITEM_TYPES` in `src/staleMoves.mjs`: its
projectile pick and its second-shot rule) — the port's addition, which the investigation's copies did not have. And
the trade guard counting a bystander hit mid-attack only with a window of their move out on the frame they were on or
the one after (`hitboxCouldBeOut`, the windows read as every damage test reads them, `damagesOutOn`); where the disc
gives the state no windows, or window damage is off (`SDS_NO_WINDOW_DAMAGE=1`), it stands as it was.

**Counted first, in scratch** (the residue investigation of 28 Oct 2026, `.cache/debug/wf-f7744-*.mjs`, blinded as
each harness blinds; not the harness). The props alone, over every stored hit of the 89 Ness games: f7744 right, but
by move timing, reading the Popo's throw's own hitbox of frame 24 (a 6, `PlPp.dat` subaction 247), which had landed on
the Sheik on f7737 — the right player by a reading that is not what happened; a broken hit, 20220629T233346 f4045,
from the bat to a Marth's Dancing Blade, and with it three right answers in that game from move timing to exact damage,
f4045 no longer pushing Ness's forward smash onto his stale table; four more beside a yo-yo, the same player each;
nothing wrong or open. The guard, on every frame the two guards disagree on over the scoreable replays of both sets
(284, in 243 replays) and over the older replays' 72 Ness games and walk indices 600-900 and 3000-3350: f7744 right by
the throw rule, and 82 right answers from exact damage to the throw rule, the same player each (50 scoreable, 32
older). And the port's scan of the table's half (`.cache/debug/f7744-stale-scan.mjs`, every Ness game): it had named a
bat, never a yo-yo, on three labelled hits and on f4045. On 20220630T002834 f11786 a Sheik took 1.58 — 2 at 0.79, a PK
Fire's figure — freezing 3, `lastHitBy` naming a Ness on frame 14 of his forward smash, and the table took his bat
about 5 units from her over his PK Fire about 9 off and pushed the smash, so its fresh 18.00 two frames on read at
0.91; with the bat a prop the PK Fire is pushed and the 18.00 reads at 1.0, the other two pushes unchanged.

**The review of 29 Oct 2026** found nothing wrong in this reading's own code. One provenance note was taken: the stale
table's note on f11786 had called the Ness the record's, and 20220630T002834 is a 3.12 replay, which carries no record
— the table reads `lastHitBy` there (`post.lastHitBy`, in its walk) — so the note was made to say `lastHitBy`. Its
finding on the stale table's switch reader — built once, at module load, so that `scripts/diff-variants.mjs`'s two
arms, which set `SDS_EXPERIMENTS` between them, shared one reading of bat-prop — went with that reader: the table's
half reads `SDS_NO_BAT_PROP`, which `diff-variants` never sets, so both its arms read the one value their resolvers do.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`,
`.cache/full-new-rx28` and `.cache/precision-*-rx28.txt` against their `shtx` arms), every changed answer re-run under
each alone (`.cache/debug/attr-rx28/join.txt`). The props: f4045 as the scratch count had it, from the Ness's item to
the Marth by move timing, over replays 3000-5356; and the seven right answers the scratch count had moved, to the same
answers, the same player each — f4401, f4450 and f4456 of that game from move timing to exact damage,
20220522T214019 f4555 and 20220629T233614 f867 so too, over 3000-5356, and replay#bdb07938ac f4695 so and its f6164
the other way, over 600-1700. No answer changed in 20220630T002834, 20220614T212933 or 20220630T001414, the three games
besides f4045's where the table's own half had named a bat. Alone, the props give f7744 to the Popo by move timing, the
spent hitbox: not the run's answer, so not counted to them. The guard: f7744 wrong → right, the Popo by the throw rule,
one of the seven errors over replays 600-1700; and 192 right answers moved from exact damage to the throw rule, the
same player each — 45 over the main collection's scoreable replays and 5 over the second set, the same 50 hits the
scratch count found, and 142 over the older replays (23 over replays 1-600, 30 over 600-1700, 89 over 3000-5356), the
scratch count's 32 among them. Nothing anywhere turned wrong or open. Made the default; `SDS_NO_BAT_PROP=1` and
`SDS_NO_RELEASE_GUARD_HITBOX=1` turn them off.

**Not read, and not covered.** Under the props alone, move timing gave f7744 to the Popo by a throw's own hitbox that
had already landed on the fighter it throws (the investigation's reading); whether move timing reads a spent throw
hitbox so elsewhere was not looked for. That the eight answers the props moved are the resolver's half's, not the stale
table's, rests on the comparison above — the scratch copies had no table half and moved the same eight to the same
answers — the run turning both halves on and off together. The yo-yo's 4% while charging, in `PROJECTILE_DAMAGES`'
figures for item 102, was not read off the disc; no rule reads the entry while the yo-yo is a prop (the review's
reading of its readers). The guard reads a bystander's state on the frame before, and a state the disc tables give no
windows — a projectile special — still reads as a trade with nothing out. And read beside it: kind 103, which
`ITEM_MAX_DAMAGE` had labelled Peach's Toad since bff0cd3 (26 Sep 2026), is `It_Kind_Peach_Parasol` (`it/forward.h` at
79b13a3; the Toad is 104, above). The label is corrected where it stands; its cap of 5, measured off the replays, and
`PROJECTILE_DAMAGES`' 1 and 5 for it, the parasol's, are unchanged.

### A projectile on a thrown fighter as the throw lets go — shipped

*20 Oct 2026, from the items.* 20260722T115750 f4913: a Sheik's down throw let go of a Peach on its frame 36 as a
Falco's laser reached her; she took 5.67 and froze 4, and the record names the Falco. 20260722T104617 f10197: a
Falco's down throw let go of a Fox on its frame 33 as a Sheik's needle reached him; 4.00, freezing 4, the record
naming the Sheik. Move timing and the signature had given both to the thrower.

**What the replays show** (`scripts/probe-release-projectile.mjs`, every scoreable replay): on the frame a throw lets
go by the disc's release frame (2e, "A thrower hit before the throw let go"), with another player's projectile spent
beside the thrown fighter and a fresh freeze, the record names the projectile's owner on 5 and the thrower on 3. On
four of the five the damage is the release, staled as the throw wrote it, plus the projectiles exactly: f4913 a
Sheik's down throw's 3 and a Falco laser at 0.89, 3.00 + 2.67; f10197 a Falco's down throw's 1 and a needle, 4.00;
20250414T233730 f535 a Fox's up throw's 2 at 0.94 and a laser, 4.88; 20260629T192809 f8225 a Falco's back throw's 2
and three needles, 11.00. The fifth is a turnip, which has no fixed figure and which the item signature answers
(20250417T204527 f9715). On the three the damage is not that — a Jigglypuff's forward throw's own 5 and 7, releases
alone. The projectile lands unhalved, so the fighter is no longer held when its hit resolves, and the credit is the
projectile's — as though the release writes the thrower's credit and the projectile's hit, later in the frame, its
own; that order is inferred from these, not traced through the frame loop. The freeze is the larger hit's: the
projectile's on three, and on f4913 the release's — the laser 2.67 by the stale table against the release's 3.00,
freezing 4 — so the release counts in the frame's freeze while the credit is the projectile's (one hit, under the
stale table's factors; not traced in the decomp).

**Built:** `resolveViaReleaseProjectile`, on the general path after the one fresh freeze: on the frame the throw lets
go, the release plus one owner's projectiles of one kind, exactly, the fighter's freeze the larger hit's. A Fox's or
Falco's Blaster, the gun itself, goes when its owner is hit and has no figure, so it is not counted — built first
without that, the rule missed f4913 and f535, each with a Blaster beside the victim. Measured (`.cache/full-x5` against
`.cache/full-x3`, with the item signature's deferring form, each changed answer put to its change): over the
scoreable replays f4913 and f10197 right and f535 and f8225 answered, one right answer moved here, the same player;
over the older replays ten open hits answered, every one the record's, and three right answers moved here. Nothing
anywhere turned wrong or open. `SDS_NO_RELEASE_PROJECTILE=1` turns it off.

**A Fox laser freezes nobody — and one on the release frame, shipped** (22 Oct 2026, from the older replays' errors).
Measured (`.cache/debug/laser-freeze.mjs`, every replay): of the lone hits where one laser vanished within 20 units of
its victim and the record names its owner, nobody else frozen beside them, a Fox's left the victim unfrozen on 21,329,
a freeze already counting down on 388 and froze them afresh on 10; a Falco's froze them afresh on 14,060 and left 3
unfrozen. Why, in the code, is not traced. *Traced since (23 Oct 2026):* a Fox's Blaster shot has no knockback at all — growth,
weight-set and base 0, read off the disc with `scripts/read-reflection-data.mjs` (PlFx.dat's laser, state 0) — and
`Fighter_procCollResolve` takes the victim's hitlag from `x183C_applied` only inside `if (kb_applied)` (`fighter.c` at
79b13a3): its damage lands and nothing freezes. Falco's has growth 100 and weight-set 5, and freezes. So a Fox laser landing on a thrown fighter as the throw lets go leaves them
unfrozen, as the release alone does, and the throw rule — which gives the thrower a release that started no freeze —
took it: 20220503T000138 f3592, a Falco up-thrown by a Jigglypuff, 13.73, her 11 and a Fox laser at 0.91 from a Fox 68
units off, the record naming the Fox; and 20220426T205750 f9077, a Sheik's up throw's 2 and a laser, 5.00. Counted
(`.cache/debug/release-noflinch.mjs`, every replay): of 61 hits with no fresh freeze on a thrown fighter as the throw
let go, another fighter's projectile spent beside them, those two are the only ones dealt more than the release, and
the record names the laser's owner on both. **Built:** an unfrozen release asks this rule first, from Fox lasers alone
and exactly (`resolveViaThrowRelease`, `resolveViaReleaseProjectile`). Measured (`SDS_EXPERIMENTS=release-fox-laser`,
`.cache/full-rfl` against `.cache/full-lbp`): f3592 and f9077 fixed, and nothing else changed anywhere.
`SDS_NO_RELEASE_FOX_LASER=1` turns it off.

**A fighter's hit on the release frame — measured, nothing to build** (21 Oct 2026). 20260804T171447 f4257 looked like
the same frame with a fighter's swing: a Marth's down throw let go of a Captain Falcon on its frame 14 as a Luigi's
Green Missile hit him, 10.00 = 5 + 5, freezing 4, the record naming the Luigi. Counted first
(`scripts/probe-release-hit.mjs`, every scoreable replay): 998 hits on a thrown fighter frozen afresh on the frame
the throw lets go, 933 of them with nobody else connecting, the record naming the thrower on 924. On 65 one other
fighter connected, unhurt, or traded, hurt with a hitbox of their own out: the record names them on 35 and the
thrower on 30. On 33 of the 35 the damage is the release plus that fighter's hit on the frame, some of either staled
(read by hand against the windows' damages, not the stale table); 20250420T131615 f296 is a Sheik's 13 halved, 6.50,
the fighter still held, with no release on the frame, and 20250418T231758 f10235's 8.11 is neither, not read. On the
30 the damage is the thrower's — a Jigglypuff's throw's own hitbox and its release, mostly. And every one of the 35
was already answered right: 26 by the launch rules, which read the launch as the release and the hit together, six
by move timing, and one each by the freeze, the signature and exact damage. f4257 was open for want of a hitbox, not
a rule: the Luigi's missile was in its flight state, which no lookup gave one (2e, "Luigi's Green Missile in
flight").

### A throw's shot on the frame it is fired — shipped

*20 Oct 2026, from the throws.* The throw class's list above carried three throw lasers with the Blaster 30 to 32
units off and no shot in the item list, "widening the reach would be tuning unless the shot's first-frame travel is
read", and one whose thrower had been hit out of the throw. Five such were open: 20260629T224433 f1340 and
20260625T212233 f3623, a Fox's up-throw shot for 1.82 and 1.76 on the Fox he threw, 31.8 and 30.9 units off; a Falco's
up-throw shots on a bystander twice, 30.4 off (20260718T141444 f372, f374); and 20260720T160816 f7599, a Fox's shot
landing after he was hit out of the throw.

**When a throw fires, off the disc.** During a back, up or down throw, Fox's and Falco's laser code fires a shot
whenever command 24 sets `throw_flags_b0` (`ftCheckThrowB0`, `ftFox/ftfoxspecialn.c` at 79b13a3), made at the
fighter's hold joint with the Blaster's shot speed. Read off the disc: the frames, for both fighters' back throws 15,
18 and 21, up throws 18, 20 and 24, down throws 23, 25, 28 and 31 (`scripts/read-throw-release.mjs`, the data file's
`shotFrames`); the speed, `x14_FOX_BLASTER_VEL`, 7 a frame for Fox and 5 for Falco
(`scripts/read-fighter-attributes.mjs`), the speeds their shots fly at in the replays. A shot that lands on the
frame it is fired never reaches the item list. Through a throw the Blaster is recorded at the thrower's own position,
so the throw-laser rule measures its 30 units from the thrower's feet. Each of the four at the edge was on a frame
its throw fired: the counter crossed 18 or 20.

> **Superseded in part (29 Oct 2026; read off the decomp at 79b13a3 and seen on one shot, not counted).** A shot that
> lands as it fires is destroyed by its hit, and so never listed, only where the damage it dealt, truncated, is 1 or
> more: `ftColl_80077C60` sets the item's `xC34_damageDealt` to that whole number, and `Item_8026A294` runs a laser's
> `dmg_dealt`, which destroys it, only where that, or `xC4C`, is not 0. A throw's shot on its own thrown fighter is
> halved, 2 × f × 0.5, under 1 wherever the throw is staled: 20261019T192129 f5597's #34, 0.91, stayed listed (2e, "A
> shot and another fighter's hit on a thrown fighter").

**Built:** in `resolveViaThrowLaser`, on a frame the owner's throw fires (`throwFiresNow`, the counter advanced at
the throw's rate as `throwLetGo` reads it), the reach is the 30 plus the shot's first frame of travel; and a
thrower hit out of the throw on this frame still owns a shot already out. Measured (`.cache/full-tsf` against
`.cache/full-x5d`), every answer compared: the five answered, every one right, and ten right answers moved here,
the same player; over the older replays six open hits answered and an error fixed — a Fox's up-throw shot that
projectile proximity had given a Peach's turnip floating beside the victim (20221223T162330 f8192) — and eighteen
right answers moved here. Nothing anywhere turned wrong or open. `SDS_NO_THROW_SHOT_FRAMES=1` turns it off.

**Read beside it, not built:** 20260722T104617 f10193, the throw class's "Luigi standing on a Falco's down-throw
Blaster": 4.82 on a frame the throw fired, freezing 6 afresh — which one shot of 2, or a shot and a Sheik needle
together (1.82 + 3.00, freezing 4), does not give. Not read. *Read since: freezing 6, not 4 — the credited shot is
electric (2e, "A throw's shots are electric, and wide"); and split since, 23 Oct 2026 (2e, "Projectiles among the
split's sources").*

### A throw's shot read only on a frame it fires, the frame read strictly — shipped

*24 Oct 2026, from the older replays' residue.* 20220425T151848 f7856: a Jigglypuff's down aerial took a Peach for 2.00
— her `lastAttackLanded` turning to it, her freeze fresh, the Peach the only fighter hurt — and exact damage gave it to
a Falco 19 units off, on frame 2 of his back throw. The Peach's freeze was hidden: still counting down her own up smash's
(6, 5, 4), the down aerial's 3 overwrote it one below the frame before (2b's `victimFroze`), so the rules that ask for a
fresh freeze passed the Jigglypuff over, and exact damage's branch for a shot fired and landed on one frame
(`FIRING_MOVES`, the section on shots fired point-blank) took the throw's shot, 2, at his factor. That branch counted a
Fox's or Falco's throws as firing on every frame of the throw; they fire only on the frames above, a back throw on
15, 18 and 21. And 20230113T182017 f395, the third Fox of 2e's "A Fox's throw shots on a bystander and on a release":
the up-throwing Fox's later shot, 1.82, which exact damage gave the back-throwing one.

**Built**, first, the branch asking `throwFiresNow`. Measured alone (`SDS_EXPERIMENTS=firing-throw-frames`,
`.cache/full-ftf` against `.cache/full-bded`): f7856 and f395 fixed, and two right answers turned open —
20260713T142446 f4869 and 20220530T181117 f37, a Falco's and a Fox's up-throw second shots, which `throwFiresNow` put
a frame early.

**The frame a command runs on, read off those two.** `throwFiresNow` read a shot on frame f as fired where the counter
crossed f − 0.01. At full precision, f4869's Falco stood at 19.99999619 on the frame it put the shot on, and the shot
landed on the next, the counter going on to 21.11; f37's Fox stood at exactly 20.0, no shot in the item list there,
and its shot landed on the next frame — on its own firing frame, as a shot that lands as it is fired never shows. And
both throws' first shots, on 18, were fired on the frames their counters went past 18: the Falco's landing as it fired
(17.78 to 18.89), the Fox's showing in the item list (17.33 to 18.67) and landing the frame after. So
the command on frame f runs on the update that takes the counter from f or under to past f, in float32, with no
tolerance — read off these four shots, not traced in the subaction interpreter.

> **Superseded (28 Oct 2026).** Traced since in the interpreter, and the counter is not what times the script: its own
> timer is (the next section). The strict reading was right on these four by float residue, and a frame late on every
> shot of a throw at a whole rate.

**Built:** that reading in `throwFiresNow`, which the throw-laser rules ask too. Measured with the branch
(`SDS_EXPERIMENTS=firing-throw-frames,shot-frame-strict`, `.cache/full-ftfs` against `.cache/full-bded`, every
answer compared and each changed one re-run under each change alone and both): f7856 and f395 fixed by the branch, and
f4869 and f37 right; 29 right answers moved by the branch to exact damage, five over the scoreable replays; 12 by the
strict reading alone between the throw-laser rule and the signatures, three over the scoreable replays; and 79 by the
two together, off exact damage to the throw-laser rule, 47 over the scoreable replays — the same player every one;
nothing anywhere turned wrong or open, and no change belonged to neither. Made the default (`.cache/full-ftfsd`);
`SDS_NO_FIRING_THROW_FRAMES=1` and `SDS_NO_SHOT_FRAME_STRICT=1` turn them off. The four at the edge of the section
above, each "on a frame its throw fired: the counter crossed 18 or 20", were read with the tolerance; they stay right
under the strict reading.

### A throw's shots fired by its script's own timer — shipped

*24-28 Oct 2026, from the second set's twoHits class.* 20261019T192129 f5593: a Fox down-throwing a Jigglypuff, his
counter at exactly 23.0, his `lastAttackLanded` turning to 56 and the Jigglypuff taking 2.50 on that frame — his shot on
frame 23 halved, 1.0, and her teammate's down aerial — and 0.91 on the frame his counter stood at exactly 25.0, his
frame-25 shot, unfrozen. The strict reading put both a frame later. *The item-owner rule gave f5593 to the thrower;
answered since (29 Oct 2026): 2e, "A shot and another fighter's hit on a thrown fighter".*

**The decomp says when a command runs.** A subaction script keeps its own timer (`ftAction_80073240`, `ft/ftaction.c` at
79b13a3, the throws' through `ftAction_80073354`): each update sets `frame_count` to the animation frame plus
`x898_unk`, takes the animation rate (`frame_speed_mul`) off the timer, and runs commands while the timer is 0 or under.
A "wait until frame N" (`Command_02`, `lb/lbcommand.c`) sets the timer to N less `frame_count` then; a "wait N frames"
(`Command_01`) adds N to it. Every stop in Fox's and Falco's shooting throws is a wait until a frame
(`scripts/read-throw-release.mjs`, `src/data/throw-release.json`'s `shotTimers`, read off the disc 24 Oct 2026). And the
shot is fired in the throw's own anim callback, `ftFx_Throw_Anim` (`ftfoxspecialn.c`), on the flag command 24 sets — the
same for the back, up and down throws. So a shot waits N less the frame its stop before ran on, in float32: at a whole
rate it fires on the update the counter reaches N; at f37's 4/3, `fround(20 − 18.666666)` less 1.3333334 leaves
+0.0000006, and the shot waits a frame though the counter shows exactly 20.0. The strict reading was right on f37 and
f4869 by that residue.

**Counted first** (`.cache/debug/throw-shot-timer.mjs`, every Fox and Falco throw of both scored sets, against a shot's
first frame in the item list and a down throw's point-blank damage on its thrown fighter): 26,259 of 26,301 observable
shots fired where the timer has them, against 22,356 under the strict reading — which had every shot of a throw at a whole
rate a frame late (all 1,517 of the Fox down throws', 260 of the Fox up throws' at a whole rate, 84 back throws') — and
23,268 under the old tolerance, right at a whole rate and a frame early on 2,666 Fox up-throw shots at a fraction.

Forty-two are a frame off under the timer too, 34 on Fox up throws and 8 on Falco down throws, and none is a shot the timer
misplaced (the residue investigation of 28 Oct 2026, `.cache/debug/wf-timer-walk2.mjs` and `-walk3.mjs`, every Fox and
Falco back, up and down throw of both sets, read off the raw replays). Each is a throw at a rate that puts two shots on
consecutive frames — Fox's up throw at 5/3 and at 1.2500001, Falco's down throw at 5/3 — one of which left no trace on its
own frame: it landed as it fired and so was never listed, or landed on its thrown fighter with a fresh freeze, which the
count leaves out by design. So the count paired it with its neighbour. Over those throws no observed shot frame is off the
timer's: 26,347 predicted shots were seen on their frame, and of the 6,480 not seen, 5,958 fell beside a fighter hurt with
the thrower as `lastHitBy`, 404 beside one hurt with someone else as it, 67 on a shield and 51 beside nothing. The gaps the
timer could have were each checked in the decomp at 79b13a3: `x898_unk` stays 0 through a throw (`Fighter_ChangeMotionState`
resets it, and only a loop wrap grows it); the rate is the animation's own (`ftAnim_8006F0FC`); a frozen thrower's script
stands still (`Fighter_procAnim` runs it only under `!x2219_b5`); and the replay's counter is `cur_anim_frame` itself
(`fp+0x894`, read off slippi-ssbm-asm at 3948055, `SendGamePostFrame.asm`).

**Built:** `throwFiresNow` runs the timer from the throw's first frame — its counter there one update at the rate — over
the frames its counter advanced, a frozen thrower's script standing still, and the strict reading kept where the timer
cannot run. Measured (`SDS_EXPERIMENTS=shot-timer`, beside split-thrown, `.cache/full-shtx` against `.cache/full-ptxd`,
both scored sets and the older replays, every answer compared, each changed answer re-run under each alone): 100 right
answers moved, the same player each — to exact damage from the throw-laser rule, whose shots its firing branch now sees
on the frames they fire, and to the throw-laser rule from the signatures — and nothing anywhere turned wrong or open:
the strict reading's own 79, moved off exact damage onto the throw-laser rule (above), largely moved back.
`SDS_NO_SHOT_TIMER=1` turns it off.

### A throw's shots land each on its own, two on one frame — shipped

*28-29 Oct 2026, from the residue investigation of 28 Oct 2026: the one answer not right on the frames of the timer's 42
(the section before).* 20230102T171523 f1166, over the older replays: a Peach in flight (state 91) and unfrozen took
3.64, her `lastHitBy` turning 2 to 3, an up-throwing Fox. His frame-18 shot was listed on 1165, 14.6 units off her, and
gone on 1166; his frame-20 shot fired on 1166, his counter at exactly 20.0 at 5/3 and the script's timer at −7.2e-7 (the
refuting verdict's reading, `fround(20 − 18.33333397) − 1.66666675`). Two shots of 1.82. The throw-laser rule refused it
on its cap, one Blaster's 3 × 1.15 + 0.01, 3.46, and no later rule answered: of the 37 answers on the 42's own frames,
the one not right (the refuting verdict's count).

**What the game does.** A throw's shot is an item of its own, made by the throw's anim callback on the flag command 24
sets (the section before), and an item's hit on a fighter adds its damage to the frame's sum (`ftColl_80077C60`,
`ft/ftcoll.c` at 79b13a3: `x1838_percentTemp += scaled_dmg`), so two shots landing on one victim on one frame deal both.
At some rates the script's timer puts two shots on consecutive frames — a Fox's up throw at 5/3 and at 1.2500001, a
Falco's down throw at 5/3 — and not at others: at 4/3 the 20-shot's timer stands at +5.96e-7 when the counter reads
20.0, and it fires two frames after the 18-shot (20260720T162057, the refuting verdict), so a pair is a rate's float
residue, not a threshold. A shot out since the frame before and one fired on the frame can then land together. And a
throw's shot is the laser's state 1, two hitboxes of 2, electric, for Fox and Falco alike (2e, "A throw's shots are
electric, and wide", read off the disc by `scripts/read-reflection-data.mjs`), not the Blaster shot's 3 that
`ITEM_MAX_DAMAGE[74]` carries. The rule's cap counted Blasters, one gun to a thrower, at that 3.

**Counted first, in scratch, not by the harness.** The investigation's cap counted the owner's shots that can land —
those of his Blaster's kind out on the frame before within the rule's 30 units of the victim, and one where
`throwFiresNow` has the throw fire — at the Blaster's 3 a shot. Over the 21 candidates its filter took off the raw
replays of all 4,594 Fox and Falco replays by the rule's own guards (`.cache/debug/wf-timer-cands2.mjs`, then
`wf-timer-ra.mjs`, one setting per process): f1166 open to right, and 14 right answers moved to the throw-laser rule,
the same player each — nine from `signature-contested`, three from `signature` and two from the thrown rule. Two
verdicts re-measured it. The cost verdict pre-filtered every Fox and Falco replay of three or more players — 1,094 at
walk indices 1700-2999, the second set's 193 and the older 3,298 — and put every frame of the flagged replays where a
fighter's percent rose by more than 3.4 to the rule off and on (`wf-timer-cost-ra.mjs`, asked by
`wf-timer-cost-a2.mjs`; with no pre-filter, over the second set's 193 and 142 older replays, the same events), then the
3,949 scored hits of the 21 replays where the rule's output changed, blinded: the first filter's 21 frames and its
result, nothing lost. The refuting verdict widened the set to 525 candidates, thrown victims among them — the first
filter had left them out, where the rule's branch for its thrower's own victim takes them — and found the same
(`wf-timer-ref-ra.mjs`). Both found the per-shot 3 looser than the mechanism: 20221211T220332 f10940, a Peach's 7.82
freezing 5, is a thrown Fox's body's 6, the Fox freezing 5 too, and one Falco shot's 1.82 — the freeze `floor(6/3 + 3)`
— which the thrown rule had, and three shots at 3 × 1.15 admitted it. At 2 a shot it stays with the thrown rule: the
refuting verdict measured 2 flat, without `MOVE_DAMAGE_CEILING`, over its 525 (`wf-timer-ref-arm-cap2.txt`) — f1166
open to right and 13 of the 14 moved — and of the 27 caps that run logged, none puts a damage between that cap and
2 × 1.15 a shot. The cost verdict reported the same at 2 × 1.15 (`WF_COST_PER_SHOT=2`), but no saved output shows it:
its older run's, which lists f10940 admitted, was at 3 a shot.

**Built:** in `resolveViaThrowLaser`, the cap is the larger of the Blasters' allowance, as it was, and the shots that
can land on the frame, counted as the investigation counted them, at a throw shot's 2 × `MOVE_DAMAGE_CEILING`; the shot
fired on the frame is counted only under `throwShotFrames`, as the rule's other firing reads are, which the cost verdict
asked for. Its port asked it on and off over every damage frame, 11,521, of 59 replays — the 21 and the near-miss
throws' — before it was merged, in scratch: f1166 open to right, 13 right answers moved here, f10940 left with the
thrown rule, and nothing else changed. The review of 29 Oct 2026 found no defect in the code. It found the comment's
provenance filing the cost run, the 3,949 and the 525 under a shot's 2: checked against the scratch copies and their
outputs, the cost run and the 3,949 were at 3 a shot, and the 525 at 3 and at 2 flat.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each alone
(`.cache/debug/attr-rx28/join.txt`): f1166 open to right, over replays 600-1700; 13 right answers moved to the
throw-laser rule, the same player each — nine from `signature-contested` and three from `signature`
(`resolveViaLandedSignature`), and one from the thrown rule, 20260805T202223 f6066, a bystander's 3.48 freezing 4 beside
a thrown Sheik's 0.87, half of 1.74 — two Falco down-throw shots of 1.74 by the cost verdict's reading, the freeze
fitting either; seven over the scoreable replays, three over replays 600-1700 and three over 3000-5356, none in the
second set; f10940 left with the thrown rule in both arms; nothing anywhere turned wrong or open.
`SDS_NO_THROW_SHOT_CAP=1` turns it off.

**Not read, or not covered.** The shots are counted by kind, not by state: a neutral-B shot of the owner's still flying
within 30 units would count at 2, where it deals 3 — not looked for, and not narrowed. Their reach is the rule's 30
units from where the victim stood on the frame before, not the beam `inLaserBeam` reads. `SDS_NO_THROW_SHOT_FRAMES=1`
with the cap on was checked only on f1166, which it leaves open. Replays with a Kirby and no Fox or Falco were outside
every scratch walk, a copied Blaster's being out in a throw guessed impossible; and the cost verdict ran with
split-thrown off, the port's check not beside it, where the harness had it on in both arms. The thrown body's test for
its thrower's lasers (`shotByOwnThrower`) still caps by Blasters at the Blaster shot's 3 — unchanged, and not measured
here (*brought up to this rule's two readings since, where the flyer's `lastHitBy` names its thrower, 30 Oct 2026;
2e, "The older replays' open hits, read", `thrown-body-shots`*). And beside the 42 the investigation saw a Fox's
throw shots on his own teammate, a Marth, leave the teammate's `lastHitBy` reading 6 (20221212T154020 f4155,
20220702T195735 f7490): observed twice, not explained.

### An item's own hitbox, swept over the frame — shipped

*21 Oct 2026, from the items.* Two of the item class: 20260629T192809 f4771, a Falco standing at x 28.2 took a Fox's
Illusion's 7 five frames after the Fox's dash had passed him; and 20260629T193435 f2756, a Falco took 9.10, freezing
9, from a Pikachu's Thunder bolt 38.6 units above his feet. Exact damage reads an item where it was the frame before,
within 25 units, and held no figure for a Thunder bolt.

**Where an item's hitbox is, off the decomp.** An item's hitbox is a capsule from where it was the frame before to
where it is now: on its first frame both ends are its new position, and on every frame after, the end it had becomes
the start (`it_80272674`, `it/it_2725.c` at 79b13a3), and `lbColl_80006E58` tests the whole capsule against the
hurtboxes (`lb/lbcollision.c`). A Fox's Illusion takes its position each frame from its owner's afterimage history
(`itFoxillusion_Phys`, `ftFx_SpecialS_CopyGhostPosIndexed`, `it/kinds/itfoxillusion.c`); at f4771 it held at the
dash's start, 54.4, for five frames, then landed on 7.2 — where the Fox stood two frames before — and its capsule
crossed the Falco. And each Thunder bolt, `It_Kind_Pikachu_Thunder`, 81 (`it/forward.h` lists it 27 kinds after the
Fox laser's 54), falls in a chain 40 apart and passes through whoever it hits
(`itPikachuThunder_Logic39_DmgDealt` returns false), so nothing vanishes or changes state on the hit.

**The hitboxes, off the disc** (`scripts/read-item-scripts.mjs`, which now prints each hitbox's bone and offset, the
way `scripts/read-reflection-data.mjs` reads them; its Fox laser offsets match that script's): the Illusion, `PlFx.dat`
article 2, and the Phantasm, `PlFc.dat` article 3, each one 7-damage hitbox 4.16 across on bone 0, at (0, 3.91) and
(0, 6); the Thunder bolt, `PlPk.dat` article 0, description 0 — which both its falling and its shrinking state play
(`it_803F70C8`) — one hitbox of 10, 7.03 across, angle 70, at (0, −20): 20 units below the bolt's position, and
nearer as it shrinks in its second state, which scales it in y (`itPikachuthunder_UnkMotion2_Anim`). Its attributes
read 60, 40 and 38: the life, the 40 between bolts the replays show, and the tip, 38 below, that meets the floor.
f2756's 9.10 is the 10 at 0.91, its freeze 9 the 6 of a whole 9 times the electric 1.5.

**Counted first.** Thunder bolts over the whole collection (`.cache/debug/thunder-hits.mjs`, a scratch probe, over
`.cache/answers-sshd` and `-older-sshd`): of the hits within 25 of a bolt's tip, 86 right, 8 open and none wrong (two more the record names nobody on) — every
open one 10.00 or 9.10 freezing 9, the record naming the bolt's owner. Illusions and Phantasms
(`.cache/debug/illusion-hits.mjs`): of 1,932 hits beside one, 42 where the afterimage jumped across the victim with
both its ends more than 15 units off; 41 already right, most by exact damage from 25 units, and f4771 open.

**Measured with the catch-all radius, and deleted.** Reading every item along its capsule against
`EXACT_ITEM_RADIUS` (`SDS_EXPERIMENTS=item-sweep`, `.cache/full-igeo` against `.cache/full-mfl`, with the bolt's
figure) answered f4771 and three open hits more and fixed an error, a Sheik needle (20220629T232706 f398) — and made
two: a Fox's Illusion whose capsule passed some 15 units from a Jigglypuff's body (20220531T213819 f1707), and a
Samus missile that came 1.3 units nearer, inside the radius by 0.8, its hitbox some 19 from the victim's body
(20230104T155636 f390). The radius is a catch-all measured from an item's root the frame before, for items of every
size; stretched along the capsule it reaches too far for small hitboxes. Two of the four open hits it answered were
needles inside it by a unit or less.

**Built:** `itemHitboxReached`, in exact damage's item suspects, for the three items whose hitbox is read: the
capsule from the hitbox's offset on the frame before to its offset now — a shrinking bolt's anywhere from its root to
20 below — against the victim's body, the laser beam's measured figures (their feet, `LASER_BODY_HEIGHT` up), within
`LASER_REACH` less the laser's hitbox, 1.17, and plus the item's own. That scaling is inferred, not measured on these
items: the game reaches by the two radii together, and at 20220408T235025 f1178 a bolt's hitbox passed 10.6 from a
Peach's body, which `LASER_REACH` alone turned down. And the bolt's 10 in `PROJECTILE_DAMAGES`. Measured
(`.cache/full-ihb` against `.cache/full-mfl`), every answer compared: ten open hits answered, every one the record's —
f4771 and f2756; 20221203T010535 f6126 over replays 1-600; six more Thunder bolts over the older replays
(20220405T205457 f7186, 20220408T235025 f1178, 20220408T235528 f3515, 20220426T213530 f1072 and f1232,
20230114T231932 f6673) and a Phantasm swept across a fighter below its line (20230114T233113 f3439) — and 399 right
answers moved to exact damage from the item signature and the signatures, the same player each, most of them a
Thunder bolt's hit now that it has a figure. Nothing anywhere turned wrong or open. `SDS_NO_ITEM_HITBOX=1` turns it
off.

**Read beside it, not built.** 20260626T183249 f4328: a Beam Sword (item 12, `It_Kind_Sword`) that a Peach had pulled
and had been swinging — she hit this Sheik with it for 4.00 at f4277 — dropped as a Fox hit her, and on the next
frame the Sheik took 4.84, credited to her. The thrown-item formula, the hitbox's damage plus its speed × 3 − 0.4
(`it_8026B1D4`, read off the disc by `scripts/read-fighter-attributes.mjs`), would want 1.28 of the sword at its 1.32;
not reproduced. *Reproduced since (23 Oct 2026), to float precision: 1.32 is the speed the sword left the Sheik with, not
the one it hit at.* The sword's state 3 plays its description 1 (`it_803F5800`, `it/kinds/itsword.c` at 79b13a3), one
hitbox of 5, size 4.30, growth 100, base 10, slash (`ItCo.usd` article 12 — `scripts/read-item-scripts.mjs` reads the
common items' archive since, through `itPublicData`'s `common_items`); and its fall is 0.08 a frame to at most 2 (its
`ItemAttr` +0x10 and +0x14, `.cache/debug/itemattr.mjs`). Knocked loose on f4327 with no speed, it fell one step and hit
at 0.08: 5 + 3 × 0.08 − 0.4 = **4.84**, unstaled — the drop took Peach's attack as it stood, a dash, move id 1, and her
`lastAttackLanded` turned to 1 as the sword landed. ~~No rule reads a common item's thrown hitbox; not built.~~ *Built
since (23 Oct 2026):* the turnip rule reads the sword's thrown state as it reads a turnip's flight, its hitbox of 5 in
place of a face (`THROWN_COMMON_ITEMS`), after counting the population first (`.cache/debug/common-items.mjs`, every
Peach game): 7 swords pulled in 849 games, and every hit beside one in its thrown state that the record gives its owner
fits — 15.93, 12.28, 12.18, 10.60 (its fall at its top, 2) and 4.84 — and none that it does not. Measured
(`SDS_EXPERIMENTS=thrown-sword`, `.cache/full-tsw` against `.cache/full-spcd`), every answer compared: f4328 answered,
and over replays 3000-5356 two open hits answered (20220621T212950 f9350, f9558), and the other two moved to it from the
contested signature, the same player each — the collection's five; nothing anywhere turned wrong or open.
`SDS_NO_THROWN_SWORD=1` turns it off. Mr. Saturn (7) and the Bob-omb (6) are not read: the Saturn's hitbox of 3 is in
its state 5 alone (`it/kinds/itdosei.c`), and the one hit beside a thrown Saturn checked against it
(20221229T162301 f9044, 10.08) did not fit; not followed. *Read since (24 Oct 2026):* `it_8026B1D4` (`it/it_26B1.c` at
79b13a3) adds 3 × the item's speed as the hit lands, while its `flags.x14` holds, so a Saturn thrown point-blank deals 3
plus its throw's own speed, which no frame of the replay shows; 20220426T184555 f7791, 10.72 on a Sheik as a Peach threw
a Saturn (state 4 → 5), wants 2.71 and f9044 2.49, where the turnip's measured throw speeds stop at 2.184. How a
thrown item's speed is set is not read (2d, "A Link's dropped bomb going off", its damage). *Read and built since (24 Oct
2026; 2d, "A held item's throw speed, read off the disc"): f7791 is 3 + 3 × (3.3 × 1 × 0.82) − 0.4, exactly.* And 20260708T175833 f7432: a Bowser's Fire Breath, two flames on one frame — each `PlKp.dat` article
0's one hitbox of 2 (2.73 across, angle 60), here at 0.83, 3.32 together, each whole 1 freezing 3. Exact damage reads
one item at a time and holds no figure for a flame; a count of flames, as the needles have, is the rule it would
want. *Built since, the same day — "Bowser's Fire Breath", below; f7432 is still open.*

### Bowser's Fire Breath: an instance every twelve flames, and several flames on one frame — shipped

*21 Oct 2026, from the items.* 20260708T175833 f7432: two flames, 3.32 freezing 3, the record naming the Bowser.
Built first as a count of flames in exact damage, it still left f7432 open: the table held the breath at 0.76 where
the flames dealt 2 at 0.83.

**When the breath starts a new attack, off the decomp** (`ftkoopaspecialn.c` at 79b13a3). Each flame is made by
`ftKp_SpecialLw_80134ACC`, which counts them modulo 12 and, on the first of every twelve, starts a new instance
(`ft_800892A0`, which takes a fresh one for the same attack, `ft_0881.c`) after making it; the count starts at 0 as
the breath begins (`ftKp_SpecialN_Enter_inline`, `SpecialNStart` 341 or `SpecialAirNStart` 344), and carries
through landing and leaving the ground. The flames come every 3 frames (the breath's IASA callback), so a new
instance every 36. A flame takes its owner's attack id and instance as it spawns (`it_8027B070`, `it/it_279C.c`),
and its hit pushes those. The table had renewed the breath's instance each time its 20-frame loop started over
(`RENEWING_MOVES`, `src/staleMoves.mjs`, whose header claim is marked superseded for the breath) — a push too
many by f7411. **Checked against the replay's own record**: through that breath the Bowser's `instanceId` turns over
on f7357, f7393 and f7429, the frames his first, thirteenth and twenty-fifth flames appear, and the hits'
`instanceHitBy` read 1963 to f7393 and 1975 after, two instances pushed — the game's 2.00, 1.82 and then 1.66 to the
end (`.cache/debug/breath-instances.mjs`, a scratch reader).

**What the table still gets wrong.** It names the flame that landed a hit by nearness (`projectileOf`), and among a
dozen flames the nearest is not always the one: it gave f7385's hit to the breath's first flame, where the record's
instance is the second twelve's, and f7396's to an older flame than the record's. Flames of one twelve share their
victims (`xAC4_ignoreItemID`, `it_8026FCF8`, `it/itcoll.c`), so one that has already hit a fighter cannot hit them
again; which of the rest touched is not read here. So f7432 stays open. *f7385's read since (23 Oct 2026): the breath's
first flame was 28 frames old there, vanishing as its life ran out, and its hitbox had been cleared at 20 — "A flame's
hitbox lives its first 20 frames", below; f7432 answered. f7396's is still not read.*

**The count, built:** in exact damage, n of one owner's flames whose own hitbox, swept over the frame, reached the
victim (2d, "An item's own hitbox, swept over the frame": `PlKp.dat` article 0's one hitbox, 2 damage, 2.73
across, at the flame's root), each the flame's 2 at a factor of its breath, the victim's freeze one flame's whole
damage; and the flame's 2 in `PROJECTILE_DAMAGES`. Counted first (`.cache/debug/flame-hits.mjs`, a scratch probe,
over the default's answers): of the hits within 25 of a flame, 129 right, 2 open, none wrong — both open 3.32,
freezing 3 (f7432, 20220408T232004 f2461).

**Measured** (`SDS_EXPERIMENTS=breath-instance,flame-count,hit-state`, `.cache/full-bfh` against `.cache/full-fin`,
every answer compared and each changed one put to its experiment): together the instance and the count answer f2461,
which neither answers alone, and move 99 right answers of a Bowser's to exact damage, 95 of them from the projectile
rule, the same player each. Nothing anywhere turned wrong or open. `SDS_NO_BREATH_INSTANCE=1` and
`SDS_NO_FLAME_COUNT=1` turn them off. Kirby's copy of the breath is not read.

### A flame's hitbox lives its first 20 frames — shipped

*23 Oct 2026, from the ledger's f7432 (above).* The table's one push too many was f7385's: a Fox took 2.00 from the
breath, the record naming the instance of the second twelve's flames, 2.5 to 3.2 units from him (`.cache/debug/flame-hits.mjs`),
and the table took the breath's first flame — the one that keeps the breath's own instance — because it vanished on
the frame, and the table takes a projectile vanishing beside a hit as the one that landed it. A laser vanishes on its
hit *(one of 1 or more; a laser dealing under 1 stays — 2e, "A shot and another fighter's hit on a thrown fighter",
29 Oct 2026)*; a flame does not.
`itKoopaFlame_UnkMotion0_Anim` (`it/kinds/itkoopaflame.c` at 79b13a3) counts a flame's frames
and clears its hitboxes (`it_802725D4`) once the count passes its attributes' `x4_hitbox_lifetime`, **20** off the
disc (`PlKp.dat` article 0, +4, `scripts/read-item-scripts.mjs`), where the flame itself lasts its `x0`, 28; its
script makes its one hitbox once and never again. So that flame, 28 frames old, had had no hitbox for 8 frames, and
its instance was pushed for nothing — a Blaster too many for the rest of the breath, 0.76 at f7432 where its flames
landed at 0.83. Read beside it, the table's every other flame of that breath carries the instance the replay records
on the flame itself (`.cache/debug/flame-groups.mjs`). **Built:** a Bowser's flame more than 20 frames old is no
hit's projectile (`FLAME_HITBOX_LIFETIME`, `src/staleMoves.mjs`). Measured (`SDS_EXPERIMENTS=stale-flame-life`,
`.cache/full-sfl` against `.cache/full-tsw`), every answer compared: f7432 answered — labelled **197,522 / 2, 1 open** —
and seven right answers moved between exact damage, the projectile rule and move timing, the same player each, every
one a Bowser's in three games; nothing anywhere turned wrong or open. Made the default (`.cache/full-sfld`);
`SDS_NO_STALE_FLAME_LIFE=1` turns it off.

### Pikachu's Thunder Jolt, by its kind and state — shipped

*22 Oct 2026, from the no-freeze class.* 20260715T161309 f14: a Fox frozen 7 by a Pikachu's Jolt took a Jigglypuff's
neutral aerial for 9.00 on the next frame, the freeze his countdown hid (2b, "A hit's freeze its victim's countdown
hides"); beside him a second Jolt vanished without dealing anything, and the item rule gave the hit to the Pikachu,
its cap 10 — SSBWiki's 7 and 10, which the project held for both of Pikachu's jolt kinds.

**Off the disc.** His grounded neutral special fires item kind 89 and his aerial one kind 90 (`ftPikachuAttributes`
+14 and +18, read by `scripts/read-fighter-attributes.mjs`), the kinds his articles 1 and 2 are registered as
(`ftpikachu.c` at 79b13a3). Article 1 plays two descriptions, a 10 and a 6 (`scripts/read-item-scripts.mjs`), one for
each state of the jolt that falls and runs along the floor (`itpikachutjoltground.c`'s `it_803F7190`); as it meets
the floor it makes a kind-90 companion (`it_802B4224`, with its kind + 1), article 2, which carries two 7s.

**The replays** (`.cache/debug/jolt-hits.mjs`, a scratch probe, over the scoreable replays): a hit the record gives the
Pikachu with one of his jolts within 12 units is 10, staled to 9.10-9.40, beside a kind 89 in its falling state on all
14, and 7, staled to 6.09-6.37, beside one running along the floor on all 12 — the companion's 7, not the 6. f14's
vanished jolt was running.

**Built:** `pikachuJoltDamage`, the figure in `projectileDamages` and the item rule's cap: 10 falling, 7 running, 7 for
the companion. Measured (`SDS_EXPERIMENTS=jolt-by-state`, `.cache/full-jbs` against `.cache/full-hfz`), every answer
compared: f14 right, to the Jigglypuff by move timing, and two right answers moved from exact damage to the contested
signature, the same player each; nothing else changed anywhere. `SDS_NO_JOLT_BY_STATE=1` turns it off.

**Read beside it, not built.** Two hits of the ledger, each a transfer frame or near one. 20250414T231945 f926: a
Fox's Shine hit a Fox mid-forward-throw (4.60, freezing 6) and the Falco he threw, its own teammate's: the Falco took
9.30, freezing 4, the record naming the thrower. On that frame the throw is on its frame 10, where Fox's forward
throw has a hitbox of its own, 4 (`getMoveHitboxes`), and the thrower's launch makes it a transfer frame, adding his
slot-1 3: 4 + 3 and the Shine halved, 2.30, make 9.30, the freeze the hitbox's whole 4. No rule adds a holder's own
hitbox, a transfer and a halved hit. *One does since (23 Oct 2026; 2e, "A throw's own hitbox, and its release, on the
frame its thrower is hit"); f926 answered.* And 20250424T210542 f4749: a Captain Falcon's aerial Falcon Dive
(`SpecialAirHi`, 354) knocked out of it by a Jigglypuff's Pound on the frame a Fox beside him took 6.00 with no freeze,
the record naming the Falcon's instance — read as the Dive catching the Fox and losing him on the same frame, let go
with a slot's damage as a held fighter is when the holder is launched; which slot, and the catch's code, not read.
*The slot read since (23 Oct 2026): the dive's own slot 1, 6, written on its frame 13; answered (2e, "A grab caught as
its grabber is launched").*

### A reflected jolt companion keeps its 7 — shipped

*24 Oct 2026, from the older replays' residue.* 20221203T010035 f73: a Jigglypuff's powershield (`GuardReflect`, 182, on
f29) made a Pikachu's jolt companion hers, its owner byte turning to her on f30, and on f73 it vanished beside her
teammate Marth, who took 7.00 and froze 7, `lastHitBy` naming her and her `lastAttackLanded` turning to 18, the jolt's
move. Exact damage had no figure for a jolt that had changed hands (`projectileExactDamage` reads lasers, needles and
Samus's projectiles), the item rule's cap halved it to 4 by the powershield's 0.5 (`reflectedCap`; 2e, "Reflected
projectiles"), and exact damage gave the hit to the Pikachu, whose running jolt was beside the Marth too, read as its
companion's 7 (the section above).

**Off the decomp** (79b13a3). A reflection, `Item_80269F14` (`it/item.c`), hands the item to the reflector and calls
the item's own `reflected` callback before it rebuilds the live hitboxes at the reflector's multiplier. The companion's,
`it_2725_Logic107_Reflected` (`itpikachutjoltair.c`), re-enters its one state with `ITEM_ANIM_UPDATE` alone, and
`Item_80268E5C` without `ITEM_HIT_PRESERVE` disables every hitbox (`it_802725D4`, `lbColl_80008428`) and restarts the
state's script: the rebuild finds none live, and the script's frame 0 makes its two hitboxes of 7 again (`PlPk.dat`
article 2, description 0, `scripts/read-item-scripts.mjs`) through `it_802790C0` (`it/itanimlist.c`), which stales
each through `it_80272460` by the item's owner then. Its jolt re-places it the same way, with `ITEM_HIT_PRESERVE` added,
each time it meets the floor (`it_802B3F88`). So a reflected companion deals 7 at its reflector's factor.

**Counted** (`.cache/debug/jolt-reflected.mjs`, every replay with a Pikachu, 183, 24 Oct 2026): three hits beside a jolt
that had changed hands — f73 the one where the companion vanished on its victim, its 7.00 the 7 at the reflector's
factor where the halved rebuild gives 4; on the other two the companion stayed and the damage was another's. One hit is
all the collection has of it.

**Built:** a reflected companion's figure is 7 at its owner's factor, in exact damage (`projectileExactDamage`) and in
the item rule's cap (`reflectedCap`). On f73 exact damage now sees two fits, the Pikachu's running jolt and the
Jigglypuff's companion, and stands aside; the item rule names the companion's owner. Measured with "A turnip ruled in by
its figure where exact damage stands aside" (`SDS_EXPERIMENTS=jolt-reflected`, `.cache/full-tj` against
`.cache/full-sffd`, each changed answer re-run under each change alone): f73 fixed, and a right answer moved to exact
damage from the contested signature, the same player (20230114T175618 f10813, the other game whose companion changed
hands); nothing anywhere turned wrong or open. Made the default (`.cache/full-tjd`); `SDS_NO_JOLT_REFLECTED=1` turns it
off.

### A Samus bomb's explosion, over the 18 frames its hitbox is out — shipped

*23 Oct 2026, from the throw class — where the census had filed them.* Two of the ledger's throws were a Samus's bombs:
the census read state 356 as a throw for everybody, and it is Captain Falcon's and Ganondorf's dive throw alone (it
reads it so now). 20260715T154659 f412: a Samus bomb exploded (state 1 → 3) the frame before it caught a Marth for 3.36,
4 at 0.84; the item signature takes a bomb only on the frame it turns 3, and nothing answered it. Read off the disc
(`scripts/read-item-scripts.mjs PlSs.dat 0:2`): the explosion, description 1, makes hitbox 0 of 4, size 6, on its frame
0 and clears it on frame 18 — and a bomb stays in state 3 for 80 frames (counted over 112 bombs in 12 Samus games, 111
of them). **Built:** a bomb still in state 3 is a signature while its hitbox is out, under 18 frames since it turned 3
(`samusBombExplosionOut`). Measured (`.cache/full-tbx` against `.cache/full-tsb`), every answer compared: labelled
197,510 / 5, 10 open → **197,513 / 4, 8 open** — 20260715T155526 f1030 fixed (another bomb, the contested signature
had named a Sheik), f412 and 20260715T160319 f2267 answered; replays 1-600 an open hit answered; 22 right answers moved
to the signature, the same player each; nothing anywhere turned wrong or open. `SDS_NO_BOMB_EXPLOSION_FRAMES` turns it
off.

### A bomb's bounce re-makes its hitbox — shipped

*28 Oct 2026, from the main set's one open labelled hit; the residue investigation.* 20260715T155526 f777: a Sheik took
0.77 from a Samus's bomb, freezing 3, the record naming the Samus, and no rule answered it — the ledger's one open item
hit (`.cache/ledger-full-ptxd.txt`), filed not understood in "Samus's charge shot and missile, by their state": 0.77 is
4 at no stale factor, and the bomb went on unexploded in its falling state. Two things the game does make it, and the
project read neither: a bounce, and the stale table's pick of a bomb.

**The bounce**, read off the decomp at 79b13a3. A falling bomb, state 1, meeting the stage — a floor, a platform, a wall
or a ceiling — runs `itSamusbomb_UnkMotion1_Coll` → `it_8026E248` (`it/kinds/itsamusbomb.c`, `it/itgroundcoll.c`),
which calls `it_80276FC4` (`it/itmaplib.c`) before it lets the bomb land: that mirrors the velocity and scales its speed
by `ItemAttr` `x58` (`it_8027781C`), and on a contact not already there the frame before (`it_80276D9C`) re-makes every
live hitbox at `x58` of its damage (`it_80275640`, `it/ithitbox.c`) through `it_80272460` (`it/itcoll.c`), which takes
the damage as a `u32`, a whole number, and stales it again by its owner's queue as it stands then (`ft_80089228`).
States 0 and 2 never call it (`it_8026D62C`, `it_8026E8C4`). Off the disc (`PlSs.dat` article 0's `ItemAttr`, read with
the investigation's scratch reader, `.cache/debug/wf-f777-itemattr.mjs`): `x58` 0.6, and the fall stepping by `x10`
0.03 until its speed down reaches `x14` 1.2, where `it_80272860` (`it/it_2725.c`) stops stepping rather than clamping.
f777's bomb, dropped at 0.77 (3.08), bounced on f776, −1.03 to +0.636 = (1.03 + 0.03) × 0.6, its touch re-made at
trunc(1.848) = 1 and staled to 0.77. And a touch under 1 explodes nothing: `ftColl_80077C60` (`ft/ftcoll.c`) sets the
item's `xC34_damageDealt` to the damage's whole number, 0, and `Item_8026A294` (`it/item.c`) runs the damage-dealt
callback that explodes the bomb (`itSamusBomb_Logic50_DmgDealt`) only where that, or the item's `xC4C` (a field not read
here), is not 0 — so it stayed in state 1 and went off on its timer at f797 (the review's frame-cache check).
20260708T165858 f615 is the same bounce, 2.80 re-made at 1 and staled to 0.70. The halves beside them in "Samus's
charge shot and missile, by their state" are it too, trunc(4s × 0.6) = 2 wherever the drop's factor s is 0.834 or more
(the note there of 28 Oct 2026); and f777's and f615's launches are the formula's with an item's `d`, the whole
number of its staled damage, 0 (2c, "Which percent, exactly", the note of 28 Oct 2026).

**The pick.** The 0.77 also needs the table at 0.77 at the drop and the bounce, where it held 0.84. The table pushes a
projectile's hit by `projectileOf` — the item its owner lost on the frame nearest the victim, else one still beside them
— and read a Samus bomb as any item. But a bomb's touch (4, `PlSs.dat` article 0, description 0) is one hitbox with one
hit list through states 0-2 and their bounces — every change among them made with 0x11 (`it_802B4C10`, `it_802B4CF4`,
`itSamusBomb_Logic50_EnteredAir`), which holds `ITEM_HIT_PRESERVE` (1 << 4, `it/forward.h`), and a bounce re-making
only the damage — and its explosion, state 3, a new hitbox with a new list: `it_802B53CC` enters it with
`ITEM_ANIM_UPDATE` alone, and `Item_80268E5C` (`it/item.c`) clears the hitboxes of a state entered without
`ITEM_HIT_PRESERVE` where the item's `xDC8` flag `x16` is set (the flag's meaning not read; that the list is fresh is
what f712 and f713 below show), the explosion's then out on the state's first 18 frames ("A Samus bomb's explosion,
over the 18 frames its hitbox is out", above). A bomb explodes on its touch dealing damage, clanking or meeting a shield
(`itSamusBomb_Logic50_DmgDealt`, `_Clanked`, `_HitShield`), or on its timer reading 0 or under the frame before
(`itSamusBomb_UnkMotion_PreProcess`, in the item's Anim, `Item_80269528` at proc link 1, before the hit procs at links
13 and 14). At f712 a bomb touched the Sheik for 3.36, 4 at 0.84, and exploded, its explosion taking her on f713 for
3.08, 4 at 0.77 — so the touch had pushed; the table gave both to an older bomb's explosion, 8.9 units off against 11.2,
which had taken her on f698, its instance already in the queue, and so held 0.84 through f777.

**Built.** In the stale table (`bombPick`, `src/staleMoves.mjs`): a bomb whose touch, or whose explosion, is already
credited with this victim did not land on them again with it; an explosion past its 18 frames has no hitbox; and a bomb
first seen already exploded, or exploded on the frame its touch was credited with this victim, is scored as one lost on
the hit, ahead of every item still there. A credit is booked under the bomb's state the frame before — a bomb new on the
frame booking its touch, and one whose timer ran out then its explosion (the review's fix, below) — so one that touched
and exploded on one frame does not bar its explosion's own next hit (the investigation's first build booked the state
on the frame, and 20250420T145352 f1581 and f2671 lost exact damage); and the fresh bomb's score is what keeps a Samus
bomb-jumping on a shield to one push — a bomb new and already exploded beside an older live explosion, the record naming
the new bomb on both frames (20260625T194731 f13299/f13300, 20250420T135055 f6935/f6936, 20230102T173647
f8447/f8448) — where the two exclusions alone pushed twice. In exact damage (`samusBombBounced`,
`src/resolveAttacker.mjs`): a Samus's bomb in states 0-2 the frame before that has bounced since its drop is fitted at 4
at its drop's factor and then trunc(D × 0.6) at the factor at each bounce, in place of 4 at a factor — a bounce read off
the replay as state 1 landing (1 → 0), or as state 1 kept with a velocity off its fall step by more than 0.002 — but not
a bomb whose timer read 0 or under the frame before, which explodes fresh on the frame (the replay's expiration timer is
the item's `0xD44`, `Recording/SendItemInfo.s` in `slippi-ssbm-asm` at 3948055, the decomp's `xD44_lifeTimer`).

**Counted first, in scratch** — the investigation's walks, not the harness. Over the 117 Samus games the record
scores, both sets (`.cache/debug/wf-f777-bounce.mjs`, its output beside it), 13 bomb hits fit the bounced figure
exactly, and no bomb that had bounced dealt 4 × s through its touch: the two that fit 4 × s after a bounce
(20260625T200646 f936, 20260712T171825 f6656) are timer explosions, by the investigation's reading. Walked over every
hit the harness asks in every game with a Samus, 115 scored and 123 older, blinded as it blinds them
(`.cache/debug/wf-f777-cost-walk.mjs`): with both, f777 right and 39 and 11 right answers onto exact damage, none off
it; the pick alone 26 and 10; its two exclusions alone took 7 off exact damage. The bounce without the timer's
exception withdrew the plain fit from four timer explosions that were right (20260625T200646 f936, 20260712T171825
f6656, 20221228T183355 f11407, 20220712T193314 f7515). That walk counted a bounce out of state 2 as well; the port
reads state 1 alone, on the decomp's word only — no checked hit tells the two apart.

**The review of 29 Oct 2026** fixed two things in the pick, each a decomp reading the code had not followed, neither
shown by the review to change a hit. A bomb whose timer read 0 the frame before is in state 0-2 there and explodes in
this frame's Anim before any hit lands, and was booked as a touch: it is booked as its explosion now (`bombBoomsNow`;
20260625T200646's bomb read timer 0 on f935 and took P1 for 3.72 on f936). And a touch credited with a victim made any
later explosion of that bomb fresh against them for the rest of its 18 frames, where a touch dealing a whole 0 explodes
nothing — f777's own bomb: each credit keeps the frame it was booked on now (`bombHits`), and an explosion is fresh
after a touch only where it began on that frame. A reviewer's scratch copy with and without the first fix gave the same
picks and queues on every frame of 20260715T155526 and 20260712T171825.

**Measured** by the harness with the other readings of the residue investigation of 28 Oct 2026, all on together
(`.cache/full-rx28` against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run
under each switch alone (`.cache/debug/attr-rx28/join.txt`). The arm, and the re-runs of these two alone, were made
before the review's two fixes, so they measured the pick without them; with them, the defaults (`.cache/full-rxd`
against `.cache/full-rx28`, every answer compared) moved one right answer more onto exact damage, 20260625T194731
f4610, by a timer explosion booked as one (`bombBoomsNow`: re-run with that fix alone reverted, `.cache/debug/rv/`,
it goes back to the item signature), and changed no outcome; the fresh-bomb test moved nothing. Over the main set the
arm's one change of outcome was f777, labelled 197,522 / 2, 1 open → **197,523 / 2, 0 open**, answered right by exact
damage under the two together and under neither alone. The pick alone moved 36 right answers onto exact damage, the
same player each and the very hits the scratch walk moved: 26 over the main scored set (18 from the item signature, 6
from move timing, 2 from the projectile rule) and 10 over the older replays (9 from the item signature and 1 from move
timing; two over 1-600, seven over 600-1700, one over 3000-5356). Among the 26 are f713 of f777's game, and two hits
these notes had as the table a push short — 20260715T154659 f412 ("Samus's charge shot and missile, by their state")
and 20260715T155526 f1030 (2e, "Pushes the stale table did not see") — which exact damage now fits; which credit the
pick changed to get there is not traced. The bounce alone moved 14, the scratch walk's own: the 13 bounced figures over
the main scored set (12 from the item signature, f615 from the projectile rule) and 20230108T121333 f584 over
600-1700, from the item signature. The four timer explosions, the shield bomb-jumps above and f1581 and f2671 kept
their right answers by exact damage in the arm. None of the answers the arm changed over the second set, which has two
Samus games, was either's, and nothing anywhere turned wrong or open. `SDS_NO_BOMB_PICK=1` and `SDS_NO_BOMB_BOUNCE=1`
turn them off.

**Not covered.** Both were found on the very hits whose costs they remove, with no held-out Samus set — the second set
has two Samus games. The bounce is read off the replay's velocity, not the contact: any change of velocity in state 1
off the fall step reads as a re-make — rightly for a contact `it_80276FC4` re-makes on, a wall's or a ceiling's
included, but wrongly for one `it_80276D9C` turns down, whose velocity `it_8027781C` has mirrored all the same; no bomb
that bounced twice was among the hits. Where it applies it stands in for the plain fit, so a wrong bounce reading would
withdraw a right one; none was seen. `x58`, `x10` and `x14` are written into `resolveAttacker.mjs` off the scratch
reader, and no script here reads a bomb's `ItemAttr` (as `scripts/read-fighter-attributes.mjs` reads a turnip's `x10`
and `x14`). A bomb whose Anim is skipped (`Item_80269528`, where its `xDC8` flag `x9` is set — hitlag, by the review's
reading; the flag's meaning not checked) would not go off on its timer that frame, and neither `bombBoomsNow` nor the
bounce's timer exception reads the flag. And an item's knockback `d`, the whole number of its staled damage (2c, "Which
percent, exactly"), is checked only on the bomb hits that note names, and built nowhere.

### Young Link's bomb: three hits of 2 — shipped

*22 Oct 2026, from the older replays' errors.* 20230102T173136 f213, f216 and f219: a Peach took 2.00 three times,
three frames apart, beside a Young Link's bomb in its explosion, the record naming the Young Link each time. The
projectile rule gave all three to a Sheik whose needle was beside her: it asks a shot's owner to face the victim, and
the Young Link had his back to her.

**Off the disc.** Both Links' bombs (item kinds 58 and 59, `it/forward.h`) play one state table, `it_803F6888`
(`itlinkbomb.c`; both kinds' entries in `it/it_3F2F.c`, at 79b13a3), whose state 5, the explosion, plays the article's
description 2. Article 0 of `PlLk.dat` and `PlCl.dat` (`scripts/read-item-scripts.mjs`, which shows a script's loops
since): Link's makes one hitbox of 4, 5 across, and clears it at frame 6; Young Link's loops three times over clearing
every hitbox (command 15, `it_802725D4`, `it_2725.c`), waiting 2 frames, making a hitbox of 2 — 6.64 across, angle 110
— and waiting 1. A fresh hitbox each pass hits a fighter again: three hits of 2, three frames apart, as f213-f219
show. The project's figure for Link's explosion, 4 (`PROJECTILE_DAMAGES`, from SSBWiki), is the disc's; Young Link's
had none, though the table's comment said both explosions were in it.

**Counted** (`scripts/probe-bomb-explosion.mjs`, every replay): a hit of 2.00 in the explosion's first ten frames
beside one of his bombs is given by the record to the bomb's owner every time it names a fighter — 172 answered right
already, 16 open, the three wrong — and 54 more are a Young Link hit by his own bomb. (Link's bombs' hits at the
explosion's frame 0 are 1.00: the contact hitbox, description 1, as the bomb bursts on the fighter — 131 right.)

**Built:** a figure of 2 for the bomb in state 5 only (`projectileDamages`, `YOUNG_LINK_BOMB`): held or flying it deals
its contact damage, which runs with its speed (`PROJECTILE_RANGES`). Measured (`SDS_EXPERIMENTS=ylink-bomb`,
`.cache/full-lbp` against `.cache/full-cap`, each changed answer put to its change): over the replays scored against
`lastHitBy` four errors fixed — f213, f216, f219 and 20230102T170003 f890, a contested signature's — and 28 open hits
answered, and 216 right answers moved to exact damage from the projectile and signature rules, the same player each,
22 of them over the scoreable replays; every one of the 248 has a bomb of its answer's exploding within 25 units of the
victim (`.cache/debug/bomb-beside.mjs`). Nothing anywhere turned wrong or open. `SDS_NO_YLINK_BOMB=1` turns it off.
Not changed: Young Link's contact hits reach 8.02, past the 7.2 `PROJECTILE_RANGES` gives both bombs, a figure from
Link's page.

### Mewtwo's Shadow Ball, by its state — shipped

*22 Oct 2026, from the older replays' errors.* 20230311T234646 f237 and 20230311T235156 f1681: a 3.00 the record gives a
Mewtwo 40 units off, beside his vanished ball; with no figure for the ball, exact damage gave both to a Sheik's needle,
3 too.

**What the code and the disc say.** The replay records a launched ball's charge: the Item Update event's fourth misc
byte is the low byte of the item's +0xDEC, "charge power for Samus/MewTwo (0-7)" (`slippi-ssbm-asm`
`Recording/SendItemInfo.s` at 88ca2a2) — the ball's `xDD4` x18, an `s32` (`itCommonItems.h` at 79b13a3), the charge
`it_802C53F0` launches it with: `(float)(u32) x2234_shadowBallCharge`, against Mewtwo's attribute +0, 7, as the most
(`ftmewtwospecialn.c`; +0 read off the disc by `scripts/read-fighter-attributes.mjs`, which prints it since). The
launch also lerps a whole number between the article's special attributes +10 and +14, 3 and 25, at charge / 7 — one
cycle gives it 6 — but that is not the damage: launched, the ball enters its charge's state, charge + 1, whose
description makes its hitbox (`it_803F7760` plays description n in state n), and off the disc (`PlMt.dat` article 1,
the ball by `ftmewtwo.c`) states 1-8 make **3, 5, 8, 11, 14, 17, 20 and 25** — Samus's charge shot's table but for
17 and 20 where hers has 18 and 21.
*Description n in state n for states 0-9 only: states 10-17, the ball bursting on the stage, play descriptions 1-8
again (`it_803F7760` at 79b13a3, re-read 29 Oct 2026; "A launched Shadow Ball deals at most its state's figure",
below).*

**Counted** (`scripts/probe-shadow-ball.mjs`, every replay): where one of his balls vanished within 25 units of a hit,
charge c rides in state c + 1 every time it has left his hands, the damage is that state's figure or below it as
staling takes it on every hit the record gives him but one — a 2.00 at charge 1 from a ball still in his hands the
frame before, not read — and the record names him on all but five (three another fighter, two nobody).

**Built:** the figure by state in `projectileDamages` (`SHADOW_BALL_DAMAGE`), none for a ball still held. Measured
(`SDS_EXPERIMENTS=shadow-ball`, `.cache/full-sbn` against `.cache/full-fin7`, each changed answer put to its change):
f237 and f1681 fixed — exact damage, two fits now, standing aside for the item rule's ball — and 69 right answers moved
to exact damage from the item rule, the same player each, every one with a launched ball of its answer's beside the
victim (`.cache/debug/ball-beside.mjs`); nothing turned wrong or open. `SDS_NO_SHADOW_BALL=1` turns it off. Not
answered: 20220909T005908 f4689, a Fox's electric Shine credited over a ball landing with it on one frame.
*Answered since (29 Oct 2026; "A launched Shadow Ball deals at most its state's figure", below): the item rule's cap on
a launched ball is its state's figure, and the two-hit launch names the Fox.*

### A launched Shadow Ball deals at most its state's figure — shipped

*28 Oct 2026, from the older replays' residue.* 20220909T005908 f4689: a Marth took 8.00 and froze 6 as a Fox's Shine
(state 360, counter 1, the Fox frozen 4 afresh, his `lastAttackLanded` turning to 21) and his teammate Mewtwo's Shadow
Ball in state 1 (12.3 units off the Marth the frame before, gone on f4689, the Mewtwo's `lastAttackLanded` turning to
18) landed on him together: 5 + 3, both unstaled — read off the frame cache, the stale factors off the rebuilt tables,
by the residue investigation (`.cache/debug/wf-f4689-kb.mjs`). `lastHitBy` names the Fox. The item rule, asked before
the two-hit launch, gave the hit to the Mewtwo, the one owner with an item gone beside the victim: the ball's figure
(the section above) had gone into exact damage only, kind 112 has no entry in `ITEM_MAX_DAMAGE`, and `reflectedCap`
left a ball uncapped. It was the one hit the section above left unanswered.

**What the game does.** It credits the hit of the larger knockback and takes that hit's element (`ftColl_8007A06C`,
`ft/ftcoll.c` at 79b13a3). The Shine's hitbox is 5, weight-set 80, electric (the disc, `getMoveHitboxes`): 79.39 on a
weight-87 Marth. The ball's, `PlMt.dat` article 1's description 1, is 3, growth 35, base 15, dark
(`scripts/read-item-scripts.mjs`): 25.49 at 32. The replay bears the Shine out: `attackX` −2.38171124 is 79.3904 ×
0.03, its launch, and the freeze 6 is an electric 5's, where one hit of 8 freezes 5, or 7 electric. And a launched ball
deals no more than its state's figure, staled: its state plays the description of its number (`it_803F7760`,
`it/kinds/itmewtwoshadowball.c` at 79b13a3), each of descriptions 1-8 making one hitbox, 3 to 25. Its reflection
callback, `it_2725_Logic101_Reflected`, only turns its angle round and enters no state, so a reflected ball keeps its
live hitbox for the rebuild at the reflector's multiplier (2e, "Reflected projectiles") — read off the decomp, not
checked on a hit.

**Counted before it was built** — in scratch, by the residue investigation of 28 Oct 2026, not by the harness: copies of
the resolver without and with the cap (`.cache/debug/wf-f4689-ra.mjs`, `wf-f4689-ra2.mjs`), walked by
`wf-f4689-walk.mjs`, `wf-f4689-ref-walk.mjs` and `wf-f4689-cost-run.mjs` over every hit of all 24 Mewtwo games — 23 of
the main collection, every one scored against `lastHitBy`, and one of the second set — blinded as the harnesses blind
them: 4,763 frames of damage, 83 with one of his balls gone within 23 units of the victim (44 in state 1, 14 in state 8,
21 in states 2-7, three still in his hands in state 0, one in state 10), the cap read on 9 frames and binding on 3.
f4689 was the one answer it changed, right; the other two, 20230312T000114 f5798 (16.00) and 20220909T005327 f8357
(6.00), are answered right by earlier rules either way. The record cannot check it: the second set's one Mewtwo game
has no ball gone beside a hurt victim.

**Built:** `shadowBallCap`. The item rule's cap on a ball in states 1-8 is its state's figure (`SHADOW_BALL_DAMAGE`),
read in `reflectedCap` ahead of `ITEM_MAX_DAMAGE`, as a jolt's state is (`pikachuJoltDamage`), any reflections applied
to it as to every item. On f4689 the cap of 3 turns the 8.00 down (3.46 with the ceiling's slack), the item rule stands
aside, and the two-hit launch names the Fox. State 0, a ball still in his hands, stays uncapped: one at charge 7 the
frame before dealt 24.25 (20230311T234646 f3120). The review of 29 Oct 2026 read the change against the decomp — the
state table, the launch into charge + 1, the burst, the reflection callback — recomputed the two knockbacks and the
launch, and changed nothing in it.

**Measured** with the other readings of the residue investigation, all on together (arm rx28 against arm shtx, 29 Oct
2026: `.cache/full-rx28`, `.cache/full-new-rx28` and `.cache/precision-*-rx28.txt` against their shtx counterparts),
every changed answer re-run under each switch alone (`.cache/debug/attr-rx28/join.txt`): f4689 fixed over the older
replays at walk indices 3000-5356, P3 by the item rule to P1 by the two-hit launch — of the 768 answers the readings
changed, the one this alone gives; it moved no right answer between methods and changed nothing over either scored set,
and nothing anywhere turned wrong or open. `SDS_NO_BALL_CAP=1` turns it off, and `SDS_NO_SHADOW_BALL=1` with the figure.

**Not read, and not covered.** One hit carries it, scored against `lastHitBy`, not the record. States 9-17 stay
uncapped. Re-read for this section (29 Oct 2026, the decomp at 79b13a3 and the disc): state 9 is the forward throw's
ball by the decompilers' names — `it_802C519C` enters it, called through `ftMt_SpecialN_Shoot` (`ftmewtwospecialn.c`),
which `ftCo_ThrowF_Anim` calls (`ftCo_Throw.c`) — and description 9 makes one hitbox of 1, angle 54, growth 100, base
40; states 10-17 are the ball bursting on the stage (`it_802C5E5C`, run where a flying ball meets a floor, ceiling or
wall, `it_802C4F50`), charge + 10, whose entries in `it_803F7760` play descriptions 1-8 again, the hitbox's scale times
the article's attribute +24, 1.5. So a burst would deal its charge's figure again — inferred from the table; one hit
of the scratch walk fits it (20230311T233838 f5749, 2.94 beside a ball gone in state 10, under its description's 3,
answered right by the item rule either way). The cap is a ceiling, not the game's choice between hits: beside a ball
whose figure admits the frame's whole damage the item rule still names the ball's owner without weighing knockback —
read off the rule, not counted. The cap is read only in `reflectedCap`: with `SDS_NO_PROJECTILE_DAMAGE=1` a ball is
uncapped as before. The item-owner rule, which reads `ITEM_MAX_DAMAGE` alone, counts no ball at all: an unlisted kind
gives it 0, and it names only an owner whose items give more (`resolveViaItemOwnerSignature`). Kirby's copied ball is a
kind of its own (`It_Kind_Kirby_MewtwoShadowBall`, `it/forward.h` at 79b13a3), with no figure in the resolver. And
Samus's charge shot, whose states carry its levels the same way, is still capped at 25 in every state in the item rule
(`ITEM_MAX_DAMAGE[94]`); not touched.

### The Ice Climbers' Ice Shot, by its speed — shipped

*22 Oct 2026, from the older replays' errors.* 20230102T163619 f11875: a Peach took 4.00 from an Ice Climbers' block 43
units from Popo, the record naming the climbers; with no figure for the block (item kind 106, `It_Kind_IceClimber_Ice`,
`it/forward.h`), exact damage gave it to a Samus whose bomb was beside her, 4 too.

**What the code and the disc say.** The block's damage is computed as it moves: `itClimbersice_Phys_inline`
(`it/kinds/itclimbersice.c` at 79b13a3) sets its hitbox to `(u32)|vel.x × x30| + x2C`, from the article's special
attributes (`itClimbersIceAttributes`, `it/itCharItems.h`: x2C an `s32`, x30 a `u32`) — 3 and 1 off the disc (`PlPp.dat`
article 0, the ice by `ftpopo.c`; `scripts/read-item-scripts.mjs` prints them as the floats 4.2039e-45 and 1.4013e-45,
which are those integers) — in its sliding state's physics, and in its flying one's only when `it_802C1854` holds;
otherwise the block keeps the hitbox its description made it with, 5 (the same article). So 5, or 3 and its speed's
whole number.

**Counted** (`scripts/probe-ice-shot.mjs`, every replay): where one climbers' block vanished within 25 units of a hit,
the record names the climbers on all but six; in the flying state, 2, the damage is 5.00 or staled from it on almost
every hit, and in the sliding one, 3, it is 3 and the speed's whole number — 4.00 at the 1.50 a block slides at — or
staled from it on almost every hit.

**Built:** both figures, in either state (`projectileDamages`, `ICE_SHOT_ITEM`). Measured (`SDS_EXPERIMENTS=ice-shot`,
`.cache/full-oni` against `.cache/full-fin8`, each changed answer put to its change): f11875 fixed — exact damage, two
fits now, standing aside for the item rule's block — an open hit answered (20230111T141131 f6781), and 104 right answers
moved to exact damage from the item rule, the same player each, four of them over the scoreable replays, every one with a
block of its answer's beside the victim (`.cache/debug/ice-beside.mjs`); nothing turned wrong or open.
`SDS_NO_ICE_SHOT=1` turns it off. Not answered: 20220327T010253 f197, 2.49 from a block slowed to 0.13 — 3 at 0.83 —
with a Sheik's needle vanishing beside it, 3 too.

> **Superseded in part (29 Oct 2026, by 2e, "A hit on a shield freezes the shielder, who landed nothing").** f197 was
> answered, wrongly, by the contested signature (`.cache/answers-older-shtx`): the Fox's only signature in its window
> was his shield's freeze on the frame — Guard to GuardSetOff, a fresh freeze of 4, unhurt; the hit on the shield, it
> is inferred, the climbers' other block's, 10 units off and turning on the frame after (the residue investigation of
> 28 Oct 2026, off the frame cache, `.cache/debug/frame-dump.mjs`; `wf-f4718-ref-walk.txt`) — read as his landing.
> Refusing that reading alone leaves the hit open, the launch rule not answering there; with the climbers' instances
> told apart it is right by exact damage, the table holding Nana's pushes (`climber-instances`, `src/staleMoves.mjs`)
> — both measured in the rx28 arm against shtx, each changed answer put to the readings that give it alone
> (`.cache/debug/attr-rx28/join.txt`, and `guard-not-landing.json` beside it).

> **Superseded (28 Oct 2026, the residue investigation; answered 29 Oct 2026).** The needle is why the item rules stood
> aside — two owners' items gone beside the victim — but it does not fit: made at its Sheik's 0.91, it deals 2.73, and
> the block at the table's 0.91 for the climbers' Ice Shot 4.55 or 2.73 (`.cache/debug/wf-f197-probe.mjs`, scratch). The
> 0.83 is the game's: the climbers' blocks had landed at f24 (Popo's) and f34 (Nana's), each pushed under its own
> climber's instance, where the stale table gave Nana's block Popo's and so held one Ice Shot, 0.91. Answered since by
> exact damage, wrong to right (2e, "Nana's own attack instance, her throw read off her, and a Blizzard puff spent
> unseen").

### A needle beside a fighter frozen for the damage — shipped

*22 Oct 2026, from the older replays' errors.* 20230101T224710 f3886: a Jigglypuff took 3.00 as a Fox, 12 units off,
froze 4 unhurt on his down aerial — 3 freezes its lander 4 — and a Sheik's needle bounced beside her; the record names
the Fox, the needle rule the Sheik. A hitbox that connects freezes its owner (`ftCommon_CalcHitlag`, as `ownHitlag`
reads it); a needle does not freeze the Sheik who threw it.

**Counted** over every answer the needle rule gave (`.cache/debug/needle-vs-freeze.mjs`): another fighter frozen afresh
and unhurt beside the victim for exactly the damage's lander freeze, with a move able to deal it (`freezeCouldDeal`), on
34 of them; the record names that fighter on 3 — f3886, 20220504T202950 f4402 (a Captain Falcon's jab) and the ledger's
command-grab error, 20260629T195251 f5489 (a Ganondorf's Dark Dive catch) — and the needle's owner on the 8 of the rest
it scores, 7 of them under 1.51, where any lander freezes 3.

**Built:** the needle rule stands aside where that fighter was in an attack the frame before (`isAttackState`). Built
first without it, it turned 20260810T203034 f79 open: the frozen fighter a Sheik lying knocked down, for whom
`freezeCouldDeal` cannot say. Measured with it (`SDS_EXPERIMENTS=needle-freeze`, `.cache/full-ndf` against
`.cache/full-fin9`), every answer compared: f5489 fixed over the scoreable replays — labelled 197,503 / 10, 12 open →
**197,504 / 9, 12 open**, the pairing answering it — and f3886 and f4402 over the older ones, by move timing; the rule's
other answers that changed, 7 broken hits over the scoreable replays and 11 with no record, went to exact damage and the
item owner, the same player each; nothing turned wrong or open. The ledger 24 → 23. `SDS_NO_NEEDLE_FREEZE=1` turns it
off.

## 2e. The damage ceiling: what it absorbed, and what it still decides

> **Heading changed.** This read "measured, and not yet understood". What the ceiling
> absorbed has since been traced to three things Melee does — smash charge and the holder
> transfer, both now modelled, and two sources on one frame, which is what it still decides
> (the last two subsections).

`MOVE_DAMAGE_CEILING` (1.15, `src/resolveAttacker.mjs`) is how far above the largest
nominal hitbox damage of a move an observed hit may go and still be credited to that
move. Eleven checks in nine functions apply it, move timing's three among them. Staling
cannot account for anything above 1.0 — `ft_80089118` only ever subtracts from it
(`src/staleMoves.mjs`, c88dd5f) — and the constant had no justification anywhere, so it
was measured over the whole collection (6d3283b; the run summaries are
`.cache/ceil-1.15.txt` and `.cache/ceil-1.01.txt`):

```
ceiling 1.15   197,268 right, 87 wrong, 209 open   <- kept
ceiling 1.01   197,256 right, 86 wrong, 222 open
```

**The totals hide a much larger movement.** Method by method, from the same two
summaries:

| method | 1.15 | 1.01 | |
|---|---|---|---|
| `move-timing` | 4,109 / 45 | 3,664 / 38 | **−445 right, −7 wrong** |
| `freeze` | 593 / 2 | 955 / 2 | +362 |
| `launch` | 179 / 3 | 210 / 5 | +31 / +2 |
| `signature-contested` | 448 / 10 | 476 / 12 | +28 / +2 |
| `trade` | 58 / 4 | 72 / 4 | +14 |
| `exact-damage`, `item` | | | −3, −3 |

At 1.01 move timing withdraws 452 answers, about a tenth of what it gives, and later
methods take most of them back — `freeze` 362 of them, because it holds no move but a
pummel to a damage range (`frozenMoveDamageRange`). The only thing the arm changes is the
damage check, so each withdrawn answer is a hit whose damage lies between 1.01 and 1.15
times the largest nominal damage of a move that move timing weighed. Whose move, and
which, has not been listed.

The error lists are a trade as well: `diff-error-lists.mjs` over `.cache/errors-87.json`
(the 1.15 arm) and the 1.01 arm's `instance-errors.json` gives **9 fixed, 8 broken**. All
nine fixes were move-timing errors the tighter check stopped. Three of the eight new
errors have the true attacker in state 63, an up smash, dealing 19.21, 19.32 and 20.64.

So the ceiling works in both directions — it lets wrong answers through at 1.15 and turns
right ones away at 1.01 — and what puts observed damage more than 1% above a move's
nominal maximum, on hundreds of hits, has not been identified.

**A premise, corrected.** The comment at `MOVE_DAMAGE_CEILING` and the messages of c88dd5f
and 6d3283b said a charged smash's scaling is "already inside range.max". It is not, for
any rule that applies this ceiling. `getMoveDamageRange` (`src/framedata.mjs`) takes the
min and max of the move's hitbox damages, and its only charge term, `chargedCeiling`,
covers Marth's and Roy's Shield Breaker. Smash charge is modelled in one place, the
exact-damage rule's `SMASH_CHARGE_BOUND` of 1.4, and the comment above
`frozenMoveDamageRange` says outright that a charged smash deals more than the uncharged
figure. So partly charged smashes were never ruled out. That they explain the ~450 is a
hypothesis — nobody has looked at what the ~450 are — and the sixteen hits the tighter
ceiling actually leaves open (below) already show it cannot be all of it.

**The twelve, listed — and they are a net too.** The 1.15 arm's open list had been
overwritten by the 1.01 arm's, so the default was re-run at e3bbc13 (identical to the 1.15
arm hit for hit: 197,268 / 87 / 209, and 0 fixed, 0 broken by `diff-error-lists.mjs`), and
the two arms' `instance-open-labelled.json` compared. Both arms' six files are kept, in
`.cache/head-e3bbc13/` and `.cache/ceil-1.01/`. **16 labelled hits are open only at 1.01
and 3 only at 1.15.** The 16, by the named attacker's state, with the damage over the
largest nominal damage of that state's move. For two of them — the Falco forward smash
and up tilt — the attacker was being hit on the same frame, and the move is read from
the state before, the projection move timing itself uses:

| the named attacker's move | n | damage over nominal |
|---|---|---|
| a smash — Jigglypuff, Falco and Luigi forward smash, Fox up smash, DK down smash | 5 | 1.03 to 1.14 |
| Fox's Shine (state 360), nominal 5 | 4 | 5.22 once, 5.50 three times |
| Fox's down aerial (69), nominal 2 or 3 | 3 | 3.36, 3.37, 3.41 |
| Falco's up tilt (56), Luigi's back aerial (67) | 2 | 1.12, 1.05 |
| a state with no hitbox: two Falco hits, one 54.9 units away and not frozen himself (a projectile's signature), one just out of state 345, his aerial Blaster | 2 | 3.32 and 5.67 damage; a laser is 3 |

So smash charge cannot be the whole of it: eleven of the sixteen are not smashes, and a
Shine, a down aerial and a tilt do not charge. The down aerials carry one more clue. On all
three both sides froze 3 frames, and `ftCommon_CalcHitlag` computes a freeze from the
damage actually applied, `(int)(dmg / 3 + 3)`, which is 3 only below 3 damage. So the hit
that froze them applied less than 3, while the percent rose by 3.36 to 3.41: either a
second source added the rest on the same frame, or something scales the percent without
scaling the freeze. Which, has not been checked. Nor have the five smashes been checked
against the charge they were held for. *Both have been checked since, and all sixteen are
explained: see the next subsection. The table above counts five smashes; two of them turned
out to be two-source frames rather than charge.*

### The sixteen, explained: three things Melee does, none of them a multiplier

First what it is not. **No replay in this collection scales damage.** Melee multiplies a hit
by a game-wide damage ratio and by each player's offense and defense ratios, and every
replay records them in its game-start block. Over all 5,362 replays the damage ratio is 1,
and every one of 21,448 player slots has an offense ratio, a defense ratio and a model scale
of 1 (`scripts/probe-game-settings.mjs`, 48 s, headers only).

Each of the sixteen was then looked at frame by frame (`scripts/probe-ceiling-hits.mjs`
over the two arms' open lists) and checked against the decomp and the disc:

| mechanism | n | the arithmetic |
|---|---|---|
| **a holder is hit while holding**, and the fighter they hold takes the holder's own grab or throw hitbox as well | 9 | thrown fighters whose thrower was Shined: 2.50 (the Shine, halved) + 3 = 5.50, three times, and with a staled Shine 2.275 + 3 × 0.98 = 5.22. Grabbed fighters: 1.365 + 2 = 3.37 and 3.36, 1.41 + 2 = 3.41 (Fox down aerials), 1.32 + 2 = 3.32 (a Falco laser), and with a Sheik holding, 5.50 + **6** = 11.50 (a Luigi back aerial) |
| **two damage sources on one frame** | 4 | Falco's up tilt and Jigglypuff's down aerial each landing on the other's target as well: Luigi took 8.28 + 1.82 = 10.10. A Jigglypuff forward smash 17 plus a Captain Falcon jab: 19. A Fox up smash whose own freeze of 7 caps its share at 12 to 15, beside a Jigglypuff freezing fresh. A Sheik down-throw release 3 plus a Falco laser on the Peach being thrown: 5.67 |
| **smash charge** | 3 | DK down smash, 18 frames: 16 → 17.76 and 14 → 15.54, on its two victims. Luigi forward smash, 37 frames: 13 → 15.94. Falco forward smash, 22 frames: 17 → 17.55 with a stale factor of 0.91 |

**The holder mechanic, traced in the decomp and confirmed on the disc.** When a held or
thrown fighter's holder has been hit and launched, the held fighter's `ftCo_8008EC90`
(`ftCo_Damage.c`) calls `ftCo_800DE854` (`ftCo_Thrown.c`) — the neighbouring branch is the
one that shares the freeze instead, section 2b's holder mechanic. `ftCo_800DE854` takes the
holder's throw hitbox in **slot 1** (`thrower_fp->xDF4[1]`), computes a launch from it, puts
its damage straight onto the held fighter (`Fighter_UnkTakeDamage_8006CC30`) and credits it
to the holder (`ftColl_8007891C`). On the disc (`scripts/probe-throw-slots.mjs`) every grab
writes one throw hitbox, to slot 1 — 2 damage for Marth, Fox, Falco and Captain Falcon, 6
for Sheik and Jigglypuff — and every throw writes its release to slot 0 and a 3-damage
hitbox to slot 1. The held fighter's own hit is halved as usual (`x128`, in
`ftColl_800765F0`). Nothing in this project models the transfer, which is why move timing
needs headroom above nominal on these hits. It also corrects section 8b, which read the
3-damage slot-1 hitbox as the thrown body.

> **Incomplete, and generalised from six characters.** Read in full later ("The holder
> transfer, modelled", below): the transfer also needs the held fighter to have been hit on
> the same frame, for less than 6; the grab values are those of the six characters probed
> (the full list is below, and Yoshi's dash grab writes 3); and "every throw" misses Donkey
> Kong's forward throw, which writes 10. The 3 × 0.98 in the table is right in kind: a
> throw's slot-1 damage is staled when the throw writes it.

**Smash charge, traced in the decomp.** A released smash's damage is multiplied by
`(damageMul − 1) × (frames / holdFrame) + 1` (`ftCo_800DEEB8`, `ft_0DF0.c`). `damageMul` and
`holdFrame` come from the move's own subaction command, as `charge_rate / 256` and
`charge_frames` (`ftaction.c`), and `frames` counts up while A is held, capped at
`holdFrame`. Charging sets the animation rate to 0, so **the charge is visible in the
replay**: the attacker's `actionStateCounter` holds still, for one frame more than the
frames charged. The three fits take a `charge_rate` of 350 (so 1.3671875) and
`charge_frames` of 60 — the values that make them exact, not yet read off the disc — and
the Falco's 0.91 is inferred, not checked against the stale queue.

**Two-source frames** are the shape item 4 of "The path to 100%" traced: the percent moves
by the sum, and Melee credits the larger knockback (`ftColl_8007A06C`).

So the sixteen hits the ceiling decides are three mechanisms of the game, and none is a
multiplier the model is missing. *Whether the same three account for the rest was measured
next — below.*

### The whole population: charged smashes, above all

`scripts/probe-ceiling-population.mjs` puts every labelled hit whose damage is more than 1%
above the largest nominal damage of the named attacker's move into the first mechanism it
shows, and checks the arithmetic where it can. The move is read from the attacker's state
as move timing's projection reads it, without its four-frame lookback, so the population is
close to move timing's rather than identical. Over the whole scoreable range, replays
1700-2999 — 1,300 games, 221,777 labelled hits, 201,005 of them with a damage range for the
named attacker's move (`.cache/ceiling-population-1700-3000.txt`, 160 s):

| damage over nominal | hits | holder | charge | lasers | throw | two sources | other |
|---|---|---|---|---|---|---|---|
| **1.01 to 1.15** — the band the ceiling decides | 520 | 19 | **450** | 0 | 10 | 35 | **6** |
| over 1.15 | 2,470 | 156 | 166 | 544 | 1,202 | 379 | 23 |

**In the band the ceiling decides, 86.5% is smash charge**, and all 450 are within the
charge their stall allows. The sixteen were rich in holder cases for a reason: `freeze`,
which holds nothing but a pummel to a damage range, takes back most of the charged smashes
move timing lets go.

**The charge reading, tested on every smash** rather than only those above nominal. Of
17,469 smash hits whose animation counter never stalled, 60 (0.3%) exceed nominal; of 1,285
whose counter did, 616 (47.9%) exceed nominal and **3** exceed the charge their stall
allows. If the stall were not the charge, the two groups would look alike. A smash here is
a common smash state, or a character's own state that plays a smash animation by
`special-states.json` — Peach's three forward-smash weapons, Ness's and Mr. Game & Watch's
smashes. The per-move constants were assumed here, as 350 and 60; *read off the disc since*,
every one of the 247 subactions that carries command 56 carries exactly 350 and 60
(`scripts/extract-hitboxes.mjs`, `SMASH_CHARGE`; now in `framedata-disc.json` as
`smashCharge` and read by `getSmashCharge`).

Above 1.15 the census meets what the resolver already handles elsewhere: a throw's damage
includes its release, on the fighter thrown and on bystanders (section 8b), which the
throw state's animation-hitbox range leaves out — 1,169 of 1,202 within release plus
hitbox — and Fox's and Falco's throw lasers.

**What is left: 29 of 2,990.** Six in the ceiling's band: two Samus forward tilts at 11.16
on a Sheik, a Donkey Kong special landing on two victims at once, a Fox down smash whose
stall was not seen, and an Ice Climbers down smash (the census reads Popo, not Nana). Above
it, known frame-data gaps — Samus 354 and Ganondorf 355 mapped to 1-damage hitboxes,
Pikachu 357 — and six Fox Shines dealing 7.5 to 9.25. Separately, the ten throws in the
ceiling's band passed the arithmetic check on none of the ten, and each had another
fighter's hit connect beside the victim; not looked at further.

So what `MOVE_DAMAGE_CEILING` absorbs is now understood: charged smashes above all, then two
sources on one frame and the holder transfer. Smash charge is modelled next.

### Smash charge, modelled and shipped — and why the ceiling stays at 1.15

**Read off the disc.** Command 56 is the smash charge: `ftAction_80073008` is the
forty-seventh entry of `ftaction.c`'s command table, which runs from id 10, and
`lb/types.h`'s `smash_charge_0` lays it out as `opcode:6 charge_frames:10 charge_rate:16`.
`scripts/extract-hitboxes.mjs` now decodes it. 247 subactions on the disc carry it — the
smash attacks and every character's item-swing smash — and **every one carries
`charge_rate` 350 and `charge_frames` 60**: a full charge is ×1.3671875 over 60 frames,
the values the fits above had assumed. `framedata-disc.json` carries it as `smashCharge`
on the 229 of those subactions it lists, and each throw hitbox's `slot` as well; with those
two keys removed, the rebuilt file is identical to the one before. `getSmashCharge` reads it
through the same entries as `getMoveDamageRange`.

**Modelled** in move timing's three damage checks (`chargedMax` in
`src/resolveAttacker.mjs`): a smash's largest hitbox, times the charge its stall shows.
Swept over replays 1700-1999 first (five arms, `.cache/sc-*`), then over the whole
collection against the same code without it (`.cache/full-charge*` against
`.cache/head-e3bbc13`):

| whole collection | labelled | broken | flinchless |
|---|---|---|---|
| without the charge model, ceiling 1.15 | 197,268 / 87, 209 open | 7,171 / 0 | 3,468 / 1, 42 open |
| **with it, ceiling 1.15 — shipped** | **197,271 / 86, 207 open** | 7,171 / 0 | 3,468 / 1, 42 open |
| with it, ceiling 1.05 | 197,269 / 81, 214 open | 7,171 / 0 | 3,469 / 1, 41 open |

With the ceiling kept, **every hit that changes is a charged smash, and all three change
the right way.** The launch-redirect error on a Donkey Kong forward smash of 27.55, which
section 2c had put down to "two or three hits", is answered right; a Fox up smash of 23.95
and a Marth forward smash of 26, beyond anything 1.15 × nominal allowed, go from open to
right. None is broken. Beside that, move timing answers 147 more hits (4,109 → 4,256),
most of them taken over from `freeze` (593 → 460), which weighs no damage but a pummel's.
`SDS_NO_SMASH_CHARGE=1` turns it off.

**And on replays it had no part in**: replays 1-600 carry no attack-instance record and
are scored against `lastHitBy`, and there the model is +2 right, no new errors and 2 fewer
open (92,169 / 39 → 92,171 / 39), move timing again taking answers over from `freeze`
(2,116 → 2,215) (`.cache/precision-0-600-charge.txt`).

**The ceiling stays.** With charge modelled, 1.05 removes nine errors — move-timing wrong
guesses that fit inside the slop — and in return breaks four right answers and leaves nine
open. The nine are seven of the sixteen's holder-transfer hits (Shines on thrown fighters,
down aerials through grabbers, a laser on a held fighter) and two of its two-source frames.
One of the four broken is the two-source shape too: a staled 15, 13.65, with a 3 landing
beside it for 16.65, a Fox back aerial with a Sheik needle out. The same shape broke a
second hit at 1.01, a Samus down smash whose counter held still in hitlag rather than
charge. The other three broken hits have not been looked at. So lowering the ceiling costs
the mechanisms that are understood but not modelled, and taking those nine errors that way
would lower the count without explaining anything. The way to them is to model the holder
transfer — its slot-1 hitboxes are now in `framedata-disc.json` — and then look again. Two
sources on one frame cannot be represented by a per-move damage range at all. One way in
is the victim's freeze, which gives the largest single hit's whole-number damage, so a move
could be checked against that rather than against the total. Not tried.

> **Looked at since** (below): the other three broken hits are two holder transfers and one
> two-source frame, and the nine errors 1.05 removes are not "wrong guesses inside the slop"
> but mostly two-source frames too.

### Damage the hitbox tables do not carry: computed as the move runs — read, not built

Three specials set their hitboxes' damage while they run, through `ftColl_8007ABD0`, so the disc's
table holds only their base and every damage test here refuses them; three of the ledger's
seventeen were these (10 Oct 2026). Each read in the decomp at 800752f, its figures off the disc
(each file's weight checked at `ftData` +0x88):

| move | the code | on the disc | the hit that showed it |
|---|---|---|---|
| Donkey Kong's Giant Punch (`ftDk_MS_SpecialN`, 372) | `ftDk_SpecialN_Anim`: each hitbox's base + swings × `SpecialN.x30_DAMAGE_PER_SWING` | PlDk.dat ext_attr +2C, at most 10 swings; +30, **2 a swing** | 20250425T162226 f8166: the 10 box and four swings, 18; launch 2.565 at 45° — the 12 box's 80° would not do |
| Marth's Shield Breaker (`ftMs_MS_SpecialNEnd0`, 343, and the air one) | `inlineA0`, ftmarsspecialn.c: x4 + (frames charged / 30) × x8, in whole numbers, short of a full charge (`SpecialNEnd1` has hitboxes of its own) | PlMs.dat ext_attr +0, 4 steps; +4, **7**; +8, **5** | 20260804T180438 f2265: 30 frames in the loop, 7 + 5 = 12; launch 4.932, the base-40 box, exact |
| Jigglypuff's Rollout (`ftPr_MS_SpecialNRelease`, 350, and its turn and air states) | ftpurinspecialn.c: `(s32)(x84 × (x80 + |speed|))`, at least 1, the ground speed or the air one; no hitbox below xCC | PlPr.dat ext_attr +80, **2**; +84, **3**; +CC, 2 | 20250428T190037 f1864: 4.20 on the frame before, trunc(3 × 6.20) = 18 |
| Luigi's Green Missile (the launch, `ftLg_MS_SpecialS` 347 and `SpecialAirS` 353; *added 21 Oct 2026, at 79b13a3*) | `ftLg_SpecialS_Anim`: charge frames × x14 + x10, through `ftColl_8007ABD0`, which takes a u32 — a whole number; the charge from x8 or 0 by the stick (`ftLg_SpecialS_SetVars`), +1 a frame held, past xC launching; a misfire, one in x44, keeps its script's 25 | PlLg.dat ext_attr +10, **5**; +14, **0.2333**; +8, 20; +C, 90; +44, 8 | 20260804T171447 f4257: no charge, 5 (2e, "Luigi's Green Missile in flight") |

And **Kirby's star**, which is not a table entry at all: `ftCo_ThrownKirby.c` gives the spat
fighter's own hitbox (`x914[0]`) their `co_attrs.kirby_b_star_damage` (ft/types.h, +E0) — on the
disc Luigi 17, Fox 16, Marth 15, Sheik 15, Kirby 12. 20260730T161734 f8378: a Kirby spat a Luigi
(`CaptureWaitKirby` 289 → `ThrownKirbyStar` 290, ftCommon/forward.h) into a Sheik for 17.00; the
Luigi took the spit's slot-0 10 (`framedata-disc.json`, SpecialNSpit) and froze 8 carrying the
star's hit, and the Kirby, whose hitbox it was not, did not freeze.

**What `ftColl_8007ABD0` keeps, which settles 2c's "fresh `d`" at the source.** It takes the damage
as a whole number, scales it by the smash charge (`ftCo_800DEEB8`: `(damageMul − 1) × frames /
holdFrame + 1` while the smash is released), and stores it twice: truncated, in `unk_count`, which
is the `d` of `ftColl_80079AB0`'s formula; and staled through `ft_80089228`, in `damage`, which is
what the victim takes. So a charged smash's knockback reads its charged damage cut to a whole
number, and so do the specials above: a Fox up smash charged ×1.3671 deals 24.6078 and launches as
`d` = 24 — the launch solved for `d` gives 24.0000, 24.0000 and 19.0000 on three such hits, the
last a ×1.067 charge (2c's launch probe, "What the game does to a launch after the formula"). The
smash charge model above reads the charge for the damage only; no launch rule applies it.

> **Since** (10 Oct 2026): the launch rules read `d` this way now (2c, "Shipped since"). And how the
> chain answers these specials was counted before modelling their damage anywhere else
> (`scripts/probe-computed-specials.mjs`, over the default's answers, `.cache/answers-lmd`): the Giant
> Punch's 20 labelled hits right, the Shield Breaker's 163 right, Rollout's 319 of 320 right and one
> open — exact damage on the uncharged swings, the freeze, the signatures and the launch between them.
> So the damage tests would gain at most one hit from it, and it is not built. The gap was Kirby's
> star: two hits, one open and one credited by the freeze to the frozen star.
>
> **Kirby's star, shipped** (`resolveViaKirbyStar`, beside the command-grab and transfer rules at the
> top of the chain; `SDS_NO_KIRBY_STAR=1` turns it off): a victim frozen fresh, a fighter within 40
> units in `ThrownKirbyStar` or `ThrownCopyStar` on the frame or the one before, frozen fresh too, the
> damage exactly their `kirby_b_star_damage` (`src/data/kirby-star-damage.json`, read off the disc by
> `scripts/read-fighter-attributes.mjs --star-json`), credited to the one Kirby, or to the one in a
> spit state (369-370, 380-381) in the last 30 frames. The population (`scripts/probe-kirby-star.mjs`,
> every scoreable replay): two hits with a star beside the victim, both the star's damage exactly,
> both credited by the record to the Kirby. Measured (`.cache/full-ks`, `.cache/precision-*-ks.txt`):
> labelled 197,429 / 31, 65 open → **197,431 / 30, 64 open**, those two and no other answer anywhere —
> replays 1-600 and the older replays the same, answer for answer.
>
> **Since** (29 Oct 2026): a move that is not a special sets its hitboxes' damage as it runs too. A Link's or Young
> Link's down aerial that lands has every hitbox cleared, and where it landed before its frame 60, thirty animation
> frames on its anim callback re-makes three through `ftColl_8007ABD0` with ext_attr figures off the disc — 6, 8, 8 and
> 8, 9, 9, where the script has 19, and 17 to 21, out from its frame 16 to 64 (`ftlinkattackair.c` at 79b13a3). Exact
> damage reads them (`dairRearm`; 2e, "A Link's down aerial, cleared as it lands and re-made thirty frames on", below).

### The damage on the frame the move is on — shipped

Every damage test here asked its question of the whole move — `getMoveDamageRange` and
`getMoveHitboxDamages` give every damage a move's hitboxes carry — where the disc says which is out
when. Each window a subaction script opens carries the damage on its hitbox while it is out
(`scripts/extract-hitboxes.mjs`, kept in `framedata-disc.json`), so a Fox's neutral aerial deals 12 on
frames 4-7 and 9 from 8 to 31. Read move-wide, a 10.68 beside one on frame 24 was his by the 12
(20250413T184933 f3803, the ledger's two hits the freeze cannot show); a 4.04 was a Luigi's aerial
Super Jump Punch's by its 20, with only its 1 out on the frame (20260715T160319 f2267); and two Foxes'
neutral aerials, one on its frame 6 and one on frame 31, tied on a 12 (20260729T160849 f4).

**The windows line up with the replays' counter, frame for frame** (`scripts/probe-window-damage.mjs`,
every scoreable replay, 10 Oct 2026). A hitbox that connects freezes its owner on that frame, so the
counter they freeze on is the frame that hit (`scripts/audit-hit-windows.mjs`). Of the 143,451 labelled
hits whose attacker froze alone on landing them, the victim not held, whose damage a hitbox of the move
fits at one of the attacker's stale factors (a smash's anywhere up to its full charge), **143,421** are
fitted by a window out on that counter — 99.98%, smashes 14,689 of 14,701 — with no offset. Of the
thirty, seventeen have no window out on the counter: sixteen are Sheik's chain (349, 352), whose window
the script leaves open and the animation length closes two frames before the hits land, and one a Falco
forward throw. Thirteen have windows out, none of whose damages fits: twelve deal the window's own
damage at a stale factor the simulator does not give (Sheik's down smash's 13 at 0.91, 0.84, 0.74; Fox's
up smash's 18 at 0.96, 0.90, 0.89; a Pikachu down smash), which the whole move's set had fitted only as
a weaker hitbox charged; one Jigglypuff forward aerial deals its 10 a frame past the window that carries
it. The probe's first run read each fighter's character off the settings, and a Sheik turned Zelda had
Zelda's forward and down smashes looked up in Sheik's windows, two and three frames off; read per frame
(`charactersOnFrame`), they line up.

**Built** (`SDS_NO_WINDOW_DAMAGE=1` turns it off). `getMoveDamageWindows` (`src/framedata.mjs`) gives
each window with its damage, and the length a counter wraps by as `isOnHitFrame` wraps it;
`damagesOutOn` (`src/resolveAttacker.mjs`) the damages out on a counter. Move timing — each fighter,
Nana, and the projected state of a fighter hit as they connect — the phantom rule, exact damage and the
phantom exact-damage rule read a move's damage there, falling back to the whole move where the disc
gives it no windows or none is out, and keeping a charge move's ceiling. For a fighter hit on the frame
they connect, the frame their attack was on is one on from the frame before *unless they were frozen
there*: a frozen counter stands still — 16 at hitlag 3, 2 and 1, then 17 at 0 — and the first arm,
reading it one on, cost a Jigglypuff forward aerial, frozen on its frame 8 and hit on the next, its 12,
read as the 7 (20221227T203714 f7965). `counterOneFrameOn` holds it. The hit-frame tests' own
projection (`isOnHitFrame` asked of the state one frame on) still adds the frame regardless; that is
not measured.
*Since (29 Oct 2026), move timing's narrowing to a candidate on a window asks it so too, of a fighter hit on the frame
(2e, "A fighter hit mid-attack had their hitbox out for that frame's collisions"): on none of the 20 answers that
changed was the projected fighter frozen the frame before, the two counters agreeing on each (the port's scratch check,
`port-frozen.mjs`); the rest is not measured.*

**Measured** as `SDS_EXPERIMENTS=window-damage` (`.cache/full-wd`, `.cache/precision-*-wd.txt`) and
made the default with the frozen counter held (`.cache/full-wdd`, `.cache/precision-*-wdd.txt`), every
answer compared against the default before it (`.cache/full-prd`):

| | before | after |
|---|---|---|
| labelled | 197,438 / 29, 58 open | **197,441 / 27, 57 open** |
| flinchless | 3,475 / 1, 9 open | 3,475 / 2, 8 open |
| broken | 7,171 / 0 | unchanged |
| replays 1-600 | 92,242 / 16, 52 open | **92,244 / 13, 53 open** |
| replays 600-1700 | 171,057 / 43 | **171,057 / 38** |
| replays 3000-5356 | 352,039 / 84 | **352,049 / 72** |

Twenty-three errors fixed or left open: three on the scored replays (f3803 now right by the launch
rule, 20260625T211228 f2119 by the signature, f2267 open), three on replays 1-600 (20221206T160851
f4843, 20221218T140407 f4969, 20221221T164618 f6179, all now right), and seventeen on the older replays
(ten now right, seven open). Two open hits answered on the scored replays — f4 by exact damage,
20260730T142652 f518 by the phantom rule — and two on the older ones. Two broken hits, which nothing
scores, go to another player (20221121T223639 f1388, 20230114T210556 f9499). The other 155 changed
answers stay with the same player and move between rules, most of them between exact damage and move
timing.

**What it costs: five answers made worse, each a hit that is not one full hit of the window out**,
which the whole move's other windows had let in:

- 20250425T160926 f4378 (wrong; right before): a Donkey Kong's Hand Slap with its 2 out on frame 44,
  which the record credits with 8.83 on a Jigglypuff mid-throw in a Sheik's hands, the Sheik hit on the
  same frame. The frame holds more than the window halved and the Sheik's transfer (3) together, and
  what else landed is not established; the whole move's 10 had admitted the Kong. Filed as a holder-class
  hit.
- 20260805T214917 f11031 (flinchless; wrong, open before): a Fox's up smash on a shielding Falco. Both
  froze 9 on the shield, and five frames on, 9.00 — half the smash's 18 — landed with no freeze of its
  own: a phantom's half. `ftColl_80076ED8` (ftcoll.c, read at 79b13a3): a hit overlapping the hurtbox by
  less than `ftCommonData` `x7A8` (`coll_distance`, which `lbColl_80006E58` writes as the overlap) deals
  `0.5 × damage`, at least 1, kept in `x1840`; `fighter.c` freezes the victim by it and lands it as that
  freeze runs out — here inside the shield's longer freeze, the shape `resolveViaPhantomHit`'s comment
  records as measured and rejected. *Answered since (section 2, 20 Oct 2026): the half lands on its own freeze's
  count, f11025 plus 6.* The whole move's 13 had kept the Fox a candidate beside the Falco's
  Shine (8, × 1.15), and the hit open; the window leaves the Shine.
- 20230102T164525 f2672 (open; right before): a phantom's half, a Young Link down aerial's 17 as 8.50,
  landing as a freeze begun by a real hit ran out, which the phantom rule refuses.
- 20221223T163822 f6831 and 20221213T224746 f9322 (open; right before): half the window out — a Fox up
  smash's 18 as 9.00, a Sheik down smash's 13 as 6.50 — with a fresh freeze of the half (6, 5) and a
  launch, each from a fighter frozen from a hit on somebody else two or three frames before. Not a
  phantom's shape (a launch, and the half on the freeze's first frame), and not the held halving
  (`inlineB3`'s `x128`, 0.5 on the disc): neither victim held, and the grab beside each never connected
  (the grabber hit on its frame 6, `lastAttackLanded` unchanged). **Not understood.**

The ledger: 97 → **94** (`.cache/ledger-full-wdd.txt`); not understood 4 → 2.

> **Since** (29 Oct 2026): the windows are the script's, and one move's callbacks overrule them. A Link's or Young
> Link's down aerial clears every hitbox as it lands and, where it landed before its frame 60, re-makes three thirty
> animation frames on with figures of its own, out past the window's end, 64, where it landed on its frame 35 or later;
> until then, and after a landing past 60 puts the move back to 60, nothing is out where the window is open
> (`ftlinkattackair.c` at 79b13a3). Exact damage reads that in place of the windows (`dairRearm`); move timing and every
> other rule still read the script's (2e, "A Link's down aerial, cleared as it lands and re-made thirty frames on",
> below).

### A Link's down aerial, cleared as it lands and re-made thirty frames on — shipped

*28 Oct 2026, from the older replays' residue.* 20220602T192603 f7007, over replays 3000-5356: a Link's down aerial
landed on a Sheik on its frame 34 for 19.00, the Link freezing 9 and his y speed standing at 1.33; on its frame 64,
thirty animation frames on, the Donkey Kong beneath took 5.46, freezing 4, as a Jigglypuff's neutral aerial hit the
Link, and `lastHitBy` names the Link. Move timing gave it to the Jigglypuff: the script has the Link's 19 out on 64, and
no stale factor takes 19 to 5.46 (19 × `STALE_DAMAGE_FLOOR` is 10.45). 5.46 is 6 at the down aerial's 0.91, and the
script's figures for the move are 22, 20 and 19.

**Off the decomp** (`ft/kinds/ftLink/ftlinkattackair.c` at 79b13a3, which Link and Young Link both run, by
`ft/kinds/ftCommon/ftCo_AttackAir.c`'s `decideFighter`). `ftLk_AttackAir_Enter` gives the down aerial a `deal_dmg_cb`,
`lwOnHit`, and an `anim_cb`, `lwOnAnim`. `lwOnHit` clears every hitbox the fighter has out (`ftColl_8007AFF8`), sets his
y speed to ext_attr +0x4C and a countdown to +0x50, and past frame +0x54 − +0x50 puts the move back to that frame
(`Fighter_ChangeMotionState`, into the same state). `lwOnAnim` takes the animation's rate off the countdown and, where
it runs out with the move short of +0x54, re-makes hitboxes 0-2 (`lwDoAnimHitCapsule`): `ftColl_8007B064` turns each
back on with its victims forgotten, and `ftColl_8007ABD0` writes +0x58, +0x5C and +0x60 as their damage, a whole number
staled by `ft_80089228` as the table stands then — the landing's own push in it. `lwDoAnimHitCapsule` makes only those
two calls, so the rest of each hitbox, its angle and knockback among it, is taken to be as the script made it — inferred
from the code; no launch was checked against it. Off the disc (`scripts/read-fighter-attributes.mjs`, `PlLk.dat` and
`PlCl.dat`, re-run 29 Oct 2026): 1.33 and 30 for both, and 6, 8, 8 for Link, 8, 9, 9 for Young Link. +0x54 is 0 there,
set at load to action 72's animation length (`ftLk_Init_OnLoad`, `ftCl_Init_OnLoad`), 90 off the action-72 figatrees of
`PlLkAJ.dat` and `PlClAJ.dat` — read in scratch by the residue investigation (`.cache/debug/wf-f7007-ref-anim.mjs`), not
by a script here. The script itself (subaction 72, `scripts/dump-subaction.mjs`, re-run 29 Oct 2026) makes the three
hitboxes on 13 — Link's 22, 20, 20, Young Link's 14, 14, 16 — sets them to 19, 19, 19 and 17, 17, 21 on 16, and clears
them on 65.

**So a landing leaves nothing out for thirty animation frames**, then the re-made figures, where the script's windows
have its own figures out from 13 to 64 and nothing after. The countdown stands still while the fighter is frozen:
`Fighter_procAnim` (`ft/fighter.c` at 79b13a3) runs `anim_cb`, as it runs the script, only under `!x2219_b5`, outside
hitlag. Re-made before the script's clear on 65, the hitboxes go with it; re-made on 65 or later, they stay out until
they land, which clears them again, or the move ends. On 65 itself the clear runs first, since `Fighter_procAnim` runs
the script (`ftAnim_8006EBA4`: `ftAnim_8006E9B4`, then `ftAction_80073240`, `ft/ftanim.c`) before `anim_cb`, and at a
whole rate a command runs on the update the counter reaches its frame (2d, "A throw's shots fired by its script's own
timer"). A landing past 60 puts the move back to 60, and from there nothing is out: `Fighter_ChangeMotionState` puts
back the state's own callbacks — the common table's entry for 69 (`ft/ftmotionstates.c`) has `ftCo_AttackAir_Anim` —
and no `deal_dmg_cb`, so `lwOnAnim` does not run again, and it runs the script on to 60 through `ftAction_80073354`,
whose command table (`ftAction_803C07AC`, `ft/ftaction.c`) has `ftAction_800715EC`, which skips the command, in hitbox
creation's place. A landing on 60 itself is not put back (`lwOnHit` tests `>`), and its countdown would run out on 90,
past the move's last frame, 89 (`getMoveDamageWindows`' `totalFrames`). And a fighter hurt on the frame his hitbox
lands, phantom-hit, or whose hitbox meets a shield as well runs no `deal_dmg_cb` — `Fighter_procCollResolve`'s else-if
chain ranks each above a landing, and a fourth, `dmg.int_value`, which this project has not identified — so that
landing neither bounces him nor puts the move back.

**Counted first**, in scratch by the residue investigation (`.cache/debug/wf-f7007-ref-census.mjs`, its output in
`wf-f7007-ref-census.txt`; the 126 replays with a Link or Young Link across both collections, the record or `lastHitBy`
as the truth): 349 bounces — a frame in the down aerial at y speed 1.33 and frozen, the frame before not both — and 36
hits credited to the fighter after one in the same down aerial, the fighter still in it on the hit's frame. A second
census that reads a fighter hurt out of it on that frame as well (`-census2.mjs`, its output not kept) counted 32 of the
re-made figures: the first census's 31 and f7007, by the review of 29 Oct 2026's account of its run. Those 32 were each
at a factor of the re-made figures, 30 or more animation frames after the bounce, 15 at exactly 30; none was of the
script's. Each landed on its move's frame 64 or before, or showed the move put back to 60 — ten did, eight of them from
65 on. The other five came within seven frames of their bounce: three 2.00s and a 3.00, none a figure of the down aerial
at a stale factor, and an 8.50, a phantom's half of the script's 17 landing as its freeze ran out, the Young Link still
frozen from the bounce (20230102T164525 f2672; 2e, "The damage on the frame the move is on"). No hit counted was of a
re-make on 65 — the nearest, 20220602T182253 f7969, followed a bounce on 36 — so the order on 65 is read off the decomp,
not seen.

**Built:** `dairRearm` (`src/resolveAttacker.mjs`), which exact damage alone asks, for the players group. For a Link or
Young Link in the down aerial (69) who has bounced in it — looked for back from the frame before the hit to the state's
start, or to a counter falling on any frame that is not a bounce, which starts a new down aerial; the latest bounce only
— it gives nothing until thirty animation frames after the bounce, then the re-made figures, and nothing from 65 on
where they were made before it. Where the hit's own frame shows a fresh bounce, the move's frame is read off the frame
before, one frame on, as a landing past 60 shows the move put back. Its verdict stands in for the script's figures, and
for the script's window where the general path asks for a hit frame.

**The review of 29 Oct 2026** found the verdict asked after exact damage's hit-frame test, which reads the script's
window, 13 to 64: a re-made hitbox landing on 65 or later where nothing puts the move back — its fighter hurt on the
frame, phantom-hit, or his hitbox on a shield as well — was turned away before the verdict was asked, though the reading
says those hitboxes stay out. The verdict now stands in for the window. No hit counted above is of that shape, but
f7007 is a trade on a re-made hitbox, and its bounce one frame later would have put it there. The review's two
provenance notes — the clear on 65 running before the re-make, and the run on to 60 making no hitbox — were checked
against the decomp at 79b13a3 on 29 Oct 2026, as above, and are cited in the code.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each alone
(`.cache/debug/attr-rx28/join.txt`): f7007 fixed, from the Jigglypuff by move timing to the Link by exact damage, and 31
right answers moved from the freeze rule to exact damage, the same player each — 4 over the main collection's scored
replays, 10 over the second set and 17 over the older replays; nothing anywhere turned wrong or open. The
investigation's scratch net over the 117 games with a Link or Young Link (`.cache/debug/wf-f7007-cost-ra.mjs`) had found
the same. That arm ran before the review's change, which reaches only a re-made hitbox landing on 65 or later with no
put-back shown, none of the 32; the defaults with it (`.cache/full-rxd` against `.cache/full-rx28`, every answer
compared) moved nothing it reaches. `SDS_NO_DAIR_REARM=1` turns it off.

**Not read, or not covered.** Only exact damage asks `dairRearm`; no other rule knows of the re-made hitboxes. Move
timing still reads the script's windows: through the thirty frames after a landing, and on 60 to 64 after a put-back, it
weighs the script's figures where nothing is out, and on 65 or later, where a re-made hitbox may be, it weighs nothing —
the investigation's named risk, not built. A re-make on exactly 65 is read off the decomp, never seen. A replay that
records no `selfInducedSpeeds` or `hitlagRemaining` shows no bounce, and there the reading asks nothing (the review;
every down-aerial frame of a Link or Young Link in the 126 replays carries `selfInducedSpeeds`, the census). The 90 is a
scratch reading the code does not use; the move's last frame, 89, rests on the disc's `totalFrames` and, by the port's
own report of 29 Oct 2026 (its script not kept), on three exits to a fall over twenty Link games, each from 89.

### Pushes the stale table did not see — shipped

`src/staleMoves.mjs` rebuilds each player's stale-move table from the hits it sees land, and exact
damage — which answers nine labelled hits in ten — reads its factor. How often the table is right had
been measured once, as hits dividing out to a whole hitbox damage (98.46% of 82,524 over 497 games,
7b23c12), and what it missed had not been read at all. With the window out on the attacker's counter
known (2e, "The damage on the frame the move is on"), a hit's hitbox is known, and its damage says what
the factor was.

**Measured** (`scripts/probe-stale-misses.mjs`, every scoreable replay, 11 Oct 2026): of 86,953 labelled
hits whose attacker froze alone on landing them, not a smash, with one damage out on the counter, the
table gave the damage on **85,972, 98.87%** — too stale on 623, too fresh on 254, and 104 not one hit of
the window. Shield hits do not push, as the decomp's shield path, `ftColl_80076CBC`, never reaches the push
(`ftColl_8007891C` → `plStale_UpdateStaleMovesFromFighter`): where the move had hit a shield in the 600
frames before, the table that never pushes them gave the damage on 7,003 of 7,123. By character the misses
were Donkey Kong's 8.6% and Marth's 3.6% against 0.1-1% for the rest (replays 1700-2100). Traced hit by hit
— the simulator's trace hook, each push beside the attack-instance record, the arithmetic of the slots
saying how many pushes were missed and where — they were seven things the game does that the table did
not, each read in the decomp at 79b13a3:

| what the table missed | the code | the hit that showed it |
|---|---|---|
| a phantom's half, pushed as it lands | `ftColl_8007BE3C` → `ftColl_8007891C`, by the attacker stored when the phantom connected | the probe's 1700-2100 misses: 39 fewer with it |
| the second of two hits on one fighter on one frame | `ftColl_80076ED8` pushes every full hit, though the record names the one with the most knockback | the probe's 1700-2100 misses: 15 fewer with it; guarded: not beside a shield this frame or the one before (a Fox's Shine refroze on a shield in its stun, 20250415T212257 f4763), not frozen by a phantom landing on them (a Sheik's forward aerial, 20250416T202113 f200) |
| Donkey Kong's cargo throws | the release pushes as a throw's (`ftCo_Throw.c`, `ftCo_Thrown.c`); the table knew the four ordinary throws only | 20250418T223237 f6458, a cargo throw's 7.00 dropped as "no freeze, no projectile" |
| each Dancing Blade swing, a new attack | swings 2-4 are entered with `x21EC` = `ftMs_SpecialS_80137A68` (`ft_800892A0`), which `Fighter_ChangeMotionState` runs; the move id stays 19 | a fourth swing at 0.76, three entries — one per swing (20250421T203141 f4849) — where the table had one |
| a shot that freezes its victim, fired on the frame it hits | the table skipped its same-frame-shot test whenever the victim froze, and a Falco laser freezes | a short-hop laser hitting as its Falco landed (20250420T142534 f2542), its `lastAttackLanded` turning to the Blaster's 18 |
| the release of a fighter held or caught by a command grab | damage on a captured fighter with no freeze pushes as a throw's (`ftCo_Thrown.c`) | a Kirby's spit, CaptureWaitKirby to ThrownKirbyStar for 10.00 (20260730T161402 f4030); a Falcon's or Ganondorf's up special on the fighter it caught |
| an attacker knocked into a damage state for no damage on the frame their hit lands | the table read their move off the damage state, move id 1 | a Jigglypuff's Pound for 13.00 (20260629T230026 f2874) |

With all seven the table gives the damage on **86,416 of 86,953, 99.38%**; the misses are 877 → 433. Off
by character, with six of the seven in, every one under 1.1% but Kirby's 2.6% (10 of 386) and Bowser's
3.9% (6 of 156), not read.

**Built** in `src/staleMoves.mjs` ("Pushes the replay does not name"), `SDS_NO_STALE_PUSHES=1` turning
them off. **Measured** over the whole collection, every answer compared: the first five as an experiment
(`.cache/full-stp`) and made the default (`.cache/full-stpd`, identical answer for answer), then the
captured release (`.cache/full-stp6`) and the damage state (`.cache/full-stp7`), each against the one
before. Against the default before them (`.cache/full-wdd`):

| | before | after |
|---|---|---|
| labelled | 197,441 / 27, 57 open | **197,442 / 26, 57 open** |
| exact damage, labelled | 178,552 / 4 | 179,388 / 3 |
| flinchless, broken | 3,475 / 2, 8 open; 7,171 / 0 | unchanged |
| replays 1-600 | 92,244 / 13, 53 open | **92,245 / 13, 52 open** |
| replays 600-1700 | 171,057 / 38 | unchanged |
| replays 3000-5356 | 352,049 / 72 | **352,052 / 72** |

No answer anywhere turned wrong or open. One labelled error fixed — 20260629T230026 f3117, where the
table had a Jigglypuff's Pound fresh and it landed at 0.91, so exact damage fitted another fighter's
move instead; with the Pound pushed at f2874, move timing credits her. Four open hits answered right on
the replays before 3.16, each by exact damage. The other 3,340 changed answers stay with the same player
and move to exact damage from the rules after it — move timing above all, 3,627 labelled answers to
2,909. Exact damage was wrong on 4 of the labelled hits it answered and is on 3; it now fits more.

Left: 433 misses, 0.50% of the hits read — the commonest still too stale by one slot, a push the table
does not see — and the second-hit push's guards, which read an attacker frozen with nobody's named hit
and so could misread a reflection, an item hit or a clank. The traces found two such misreads, the
shield's and the phantom's, both guarded since; how many others the 433 hold is not counted.

> **Read since** (20 Oct 2026): three of the ledger's hits are a stale table one push short, each traced through
> the resolver. 20260805T204047 f10699 and 20250420T224042 f2493, a Falco's aerial laser landing on the frame it was
> fired: 2.25 and 2.58, a laser's 3 at 0.75 and 0.86, where the table holds his Blaster at 0.79 and 0.91. And
> 20260715T155526 f1030, a Samus bomb's explosion, 2.64 — its 4 at 0.66 (both of the bomb's descriptions make a 4,
> `PlSs.dat` article 0) — where the table holds her down special at 0.79 or 0.86. *f10699 read and built since: "A
> shot landing as its shooter freezes on a shield", below.* f2493's game misses a Blaster push before the Falco's
> first laser hit, which the table holds at 1.00 where the game had 0.94; the only shots before it are a back
> throw's, pushed once by the throw's instance — so what move a throw's shot pushes is the question, not read.
> *Read since (21 Oct 2026), and it is not the throw's shots:* an item takes its attack id and instance from its
> owner as it spawns (`it_8027B070`, `it/it_279C.c` at 79b13a3), and its hit pushes those (`plStale_UpdateStaleMovesFromItem`)
> and is staled by them (`it_80272460`) — so a throw's shot is staled by the throw and pushes nothing past the throw's
> own push, as the game shows at f1319, f1321 and f1323, three back-throw shots of 1.82, a throw shot's 2 at the
> throw's 0.91 (`.cache/debug/stale-trace.mjs`). Every hit the record credits to that Falco before his first laser is
> in the table; where the game's Blaster entry comes from is not found. f1030 not read.
> *Both found since.* f1030, the bomb's explosion out over its hitbox's 18 frames (2d, "A Samus bomb's explosion,
> over the 18 frames its hitbox is out", 23 Oct 2026). And f2493's push (23 Oct 2026): a laser of the Falco's that
> landed on f916 beside a Jigglypuff's aerial, both on his teammate, the record naming the aerial — "A shot as the
> second of two hits on one frame", below.
> *And f1030's factor, read since (29 Oct 2026):* with the stale table's pick of a bomb (2d, "A bomb's bounce re-makes
> its hitbox") exact damage fits it, 4 at 0.66, as it fits f1002, f1003, f1014 and f1015 before it in that game
> (`.cache/debug/attr-rx28/join.txt`), so the push the table lacked there is one the pick restores (inferred from the
> fit, not traced); the investigation's trace has the table as it stood taking an older bomb's explosion over the
> record's bomb on f1014, f1015 and f1030 itself (`.cache/debug/wf-f777-tablepick2.txt`).

### A shot landing as its shooter freezes on a shield — shipped

*20 Oct 2026, from the items.* `scripts/probe-stale-misses.mjs` measures the table on hits whose attacker froze
with their victim, which leaves out every shot. `scripts/probe-laser-stale.mjs` measures the shots: every hit a laser
of the record's attacker made, its damage against the laser's 3 at the table's Blaster factor. Over every scoreable
replay the table gives it on 4,710 Falco and 2,472 Fox laser hits, against 76 and 29 it does not — many of those
exactly half the table's figure, as a hit halved on a held fighter would be (the probe does not leave held fighters
out; not checked hit by hit), and the rest gathered in a few games where the table is too fresh shot after shot.

**One, traced** (20260805T204047, `createStaleMoves`' trace beside the record). Every hit the record credits to the
Falco was pushed, yet his Blaster factor ran behind the game's all game: 0.89 against 0.82 at f10334, 0.85 against
0.80 at f10678, 0.79 against 0.75 at f10699. At f9960 his Shine hit a Ganondorf's shield 6.8 units off, both freezing
5, as a laser he had fired took his teammate Marth 57.6 units off for 2.49 — 3 at 0.83, freezing 3, where a Falco's
Shine of 8 freezes 5 or more. The table read the Falco's freeze as his Shine landing and pushed the Shine (move
21); but a hit on a shield pushes nothing (`ftColl_80076CBC`), and the laser's hit on the Marth pushed the Blaster.
Whether a shot's hit on a shield pushes was checked in the decomp first, and it does not: the item push
(`ftColl_80078998`, `plStale_UpdateStaleMovesFromItem`) is called only from an item's hit on a fighter
(`ftColl_80077C60`) and from a phantom's delayed half (`ftColl_8007BE3C`).

**Built:** where the attacker froze afresh, a shield beside them froze afresh too, and the victim was out of their
swing's reach (`SECOND_HIT_RADIUS`), the push is the attacker's projectile spent beside the victim, not the move they
froze in (`staleShieldShot`). With it the Falco's factor at f10699 is the game's 0.75. Measured (`.cache/full-ssh`
against `.cache/full-sbfd`), every answer compared: f10699 answered by exact damage, and four right answers in that
game — the lasers at f10334, f10678 and f11041 and the Shine at f10235 — and one older moved to exact damage, the
same player each; nothing anywhere turned wrong or open. `SDS_NO_STALE_SHIELD_SHOT=1` turns it off.

### A shot as the second of two hits on one frame — shipped

*23 Oct 2026, from the ledger's f2493 ("Read since", above).* 20250420T224042 f916: a Falco's laser and a
Jigglypuff's late neutral aerial took his teammate Link together — the laser's 3 at 1.00, the Falco's table empty
since his KO on f751, and the aerial's 9 at her 0.94, 8.46 — 11.46, freezing the Link 5 as a hit of 8 does (one of 11
freezes 6). The record names the aerial, the larger knockback. The laser pushed his Blaster as it landed
(`ftColl_80078998` → `plStale_UpdateStaleMovesFromItem`, `ft/ftcoll.c` at 79b13a3), but the table's second-hit
push reads an attacker frozen afresh by a hit nobody's record names, and a shot does not freeze its shooter. So his
table was a Blaster short for the rest of the stock: 1.00 at f1694 where his laser landed at 0.94, 0.91 at f2493
where it landed at 0.86. (The laser had tipped the Link three frames earlier, on f913 — a freeze of 3 and no damage,
his record moving to the laser's own attack instance — and that tip's half never landed: section 2, "A full hit
cancels a phantom's half".)

**What shows instead.** `ftColl_80078998` also books the hit to the shooter, `ftColl_8007646C` →
`ftColl_800763C0` (`ft/ft_0763.c` at 79b13a3) writing the shot's attack id into the shooter's `x208C` — the
replay's `lastAttackLanded` — here 0 → 18. It writes it only where the shooter's last victim, `x2094`, is empty or
the fighter now hit; `x2094` is set on a landing and cleared in the attacker's own animation step, on a frame they
are not frozen, once that victim has been out of hitstun (`x221C_b6`, the replay's flags byte 4 `0x02`) for
`ftCommonData` `x4CC` frames — **2**, read off the disc (`ftColl_800764DC`, `ftCo_Damage.c`). So the field
turning to a shot's move says the shot landed on that frame, and it standing still says nothing on its own. Rebuilt
from the replays (`.cache/debug/x2094-emulation.mjs`, replays 1700-2000 of the walk, credited hits of a move the field
did not already hold): where the rebuilt `x2094` is empty, the field turns on 23,418 of 23,454; where it holds the
victim hit, 1,927 of 1,930; where it holds another, it turned on 552 of 1,192 — the rebuild's clearing is not yet the
game's, and nothing reads it.

> **Superseded in part (29 Oct 2026, by the review of the residue investigation's readings, off the decomp at
> 79b13a3).** The "for `ftCommonData` `x4CC` frames" above is `x4CC` of the victim's own steps, not frames. `x2098` is
> the victim's: set to `x4CC` as they leave hitstun (`Fighter_ChangeMotionState`, `ft/fighter.c`; `ftCo_8008F744`,
> `ftCo_Damage.c`) and counted down only in their own `ftColl_800764DC`, which `Fighter_procAnim` calls for a fighter
> only on a frame they are neither frozen (`x2219_b5`) nor asleep, as it calls the attacker's, which clears `x2094`. So
> a last victim frozen just after leaving hitstun can stay in `x2094` more than two frames. The rebuild above already
> counted it down only on the victim's unfrozen frames (`.cache/debug/x2094-emulation.mjs`, read 29 Oct 2026): the
> simplification is this paragraph's, not the rebuild's. "A Vanish that lands on nobody leaves its owner's record
> standing", below, reads it.

**Built:** a push for a shooter not pushed on the frame and not frozen afresh, whose `lastAttackLanded` turned to a
shot's move, one of whose shots of that move vanished on the frame within `VANISHED_PROJECTILE_RADIUS` of a fighter
hurt on it whom the record credits to somebody else (`staleSecondShot`). A needle that bounces stays in the item
list, so it reads the shots that vanish on their hit. *Read since (29 Oct 2026; "A needle that lands vanishes two
times in three", below): a needle bounces only one landing in three and is destroyed on its hit the other two, and this
rule's code reads such a needle as it reads a shot (read off `src/staleMoves.mjs`, not measured on needles).* With it
the Falco's table holds [18, 54, 21, 13, 18] at f2493,
0.86 — the 2.58 his laser dealt — and f1694's 0.94.

**Measured** on the lasers first (`.cache/debug/laser-stale-arms.mjs`, every one of the 4,392 games with a Fox or a
Falco, the table built with and without it, each laser hit of the record's attacker — or a valid `lastHitBy` —
against 3 at the Blaster factor, as `scripts/probe-laser-stale.mjs` scores it): of 20,104 laser hits the table had
19,873 right without it; with it **45 more**, 38 Falco's and 7 Fox's, and none of the 19,873 wrong. Then over the
whole collection (`SDS_EXPERIMENTS=stale-second-shot`, `.cache/full-ssn` against `.cache/full-tcd`, beside 2d's
needle-body, each changed answer put to its change), every answer compared: f2493 answered right — labelled
**197,517 / 3, 5 open** with 2d's needle — and 143 right answers moved to exact damage from move timing and the
item, needle and projectile rules, the same player each: 46 over the scoreable replays, 17 over replays 1-600, 80 over the
older ones; nothing anywhere turned wrong or open. Made the default (`.cache/full-ssnd`); `SDS_NO_STALE_SECOND_SHOT=1`
turns it off.

### A Vanish that lands on nobody leaves its owner's record standing — shipped

*28 Oct 2026, from the older replays' residue (the residue investigation; `.cache/ledger-older-ptxd.txt` classes it
guessIdle).* 20230110T212613 f7167, scored against `lastHitBy` (walk index 1256): a Falco took 12.00 and froze 7, one
hit's freeze, as a Jigglypuff's forward aerial froze the Jigglypuff 7 afresh and unhurt, her `lastAttackLanded`
turning 17 → 14 (`FtMoveId_AttackAirF`); and a Sheik's Vanish appeared on the frame 19.3 units off the Falco's feet
and 10 below them, the Sheik's `lastAttackLanded` standing at 2, the jab that had landed on the Falco 132 frames before
(f7035). The Falco was out of hitstun from f7059, and nobody but the Jigglypuff, whom the Falco hit on f7121, was in
hitstun since, on f7121-f7126 (read off the frame cache, 29 Oct 2026, as the investigation's
`.cache/debug/wf-f7167-lastland.mjs` and `wf-f7167-ref-flags.mjs` read it). `lastHitBy` names the Jigglypuff. The
item signature, which credits a Vanish new on the frame within `ITEM_SIGNATURE_RADIUS`, 20 units, of the victim's feet
(`ITEM_HIT_SIGNATURES`, kind 85, `new->0`), gave the hit to the Sheik; no rule asked before it answered.

**What the game records.** The explosion is an article of its own — Sheik's article 2, `It_Kind_Seak_Vanish` in the
item list `ft/kinds/ftSeak/ftseak.c` registers at 79b13a3 — with one hitbox, 12, size 10.16, fire, on bone 0 at the
item's root, cleared on its frame 14 (`scripts/read-item-scripts.mjs`, `PlSk.dat` article 2, off the disc). The
signature reads only that one appeared near the victim, so it cannot tell one that missed from one that landed. The
owner's record can. An item's hit on a fighter books the item's attack id to its owner through `ftColl_8007646C` →
`ftColl_800763C0` (`ft/ft_0763.c` at 79b13a3), into the owner's `x208C`, the replay's `lastAttackLanded`, wherever the
owner's last victim, `x2094`, is empty or the fighter now hit, a repeat of the move on the same victim leaving the id
as it was (2e, "A shot as the second of two hits on one frame"); and a Vanish carries its owner's attack id from its
spawn — `it_8027B070` (`it/it_279C.c` at 79b13a3) copies the fighter's `x2068_attackID` into the item's
`xD88_attackID` — the up special's, `FtMoveId_SpecialHi`, 20 (`src/data/move-ids.json`). So a Vanish that landed
reads 20 on its frame wherever `x2094` was empty or held its victim. `x2094` is cleared in the owner's own
`ftColl_800764DC` once the fighter it holds is out of hitstun (`x221C_b6`, flags byte 4 `0x02`) and that fighter's own
`x2098` — set to `ftCommonData` `x4CC`, 2 off the disc, as they leave it (`Fighter_ChangeMotionState`, `ft/fighter.c`;
`ftCo_8008F744`, `ftCo_Damage.c`) — has counted down to 0 in their own `ftColl_800764DC`; and `Fighter_procAnim`
calls that for a fighter only on a frame they are neither frozen (`x2219_b5`) nor asleep (`ft/fighter.c` at 79b13a3),
the owner and the last victim alike.

**Counted first, in scratch** (the investigation, `.cache/debug/wf-f7167-vanish.mjs` and `wf-f7167-ref-converse.mjs`:
every Vanish's first frame in the Sheik and Zelda games of the second set and the main collection's walk indices
0-2999). Every Vanish hit the record or `lastHitBy` gives its owner read 20 on its frame, **774 of 774**; f7167's
Sheik read 2. Both checks of the proposal found that `x2094` can hold a Nana: 20230102T162845 f2887, the climbers' Nana
took 12.00 and froze 7 as the Sheik's `lastAttackLanded` turned 7 → 20.

**Built** (`vanishLandedOnNobody`, asked in `resolveViaItemSignature` once a Vanish is within its radius): a Vanish new
on the frame, its owner's `lastAttackLanded` there known and not 20, with no fighter but the victim and the Sheik — the
players and the Nanas, a victim's own Nana counted — in hitstun on any of the three frames before, landed on nobody,
and the signature passes it over. Flags the replay lacks are read as hitstun, and a `lastAttackLanded` it lacks keeps
the Vanish. The three frames stand in for the clear: they are what an unfrozen last victim and an unfrozen owner need
— `x2098` set on the frame E the victim leaves hitstun and 0 by E+2, `x2094` cleared by E+3 at the latest, by the order
the fighters step, before frame N's collisions wherever E ≤ N−3 (read off `Fighter_procAnim` at 79b13a3 by the review
of 29 Oct 2026, which changed nothing in this rule's code). Netted in scratch before it was built
(`wf-f7167-cost-walk.mjs`, over copies of the resolver built by `wf-f7167-cost-make.mjs`), over every scored hit on a
new Vanish's frame of the main collection's 543 recorded Sheik and Zelda replays, the second set's 129 and the older
replays at walk indices 600-1700, and every item-signature answer of the older ones outside them: one answer changed,
f7167's, wrong to P1 by move timing. On four more scored hits the gate passed over a Vanish whose owner the record or
`lastHitBy` does not name, and exact damage, asked first, answered them either way (20221212T174301 f4017,
20221228T174728 f4001, 20260730T154646 f5352, 20250416T203936 f631; the cost walk's rows, and checks made as it was
ported). Those copies read only the players; the Nanas, added as it was ported, can only pass over fewer — counted in
scratch as it was ported, over the 56 games with a Sheik or Zelda and the climbers, 26 Vanish-victim pairs the rule
keeps where the copy passed over, none with its victim hurt.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (arm rx28 against
arm shtx: `.cache/full-rx28`, `.cache/full-new-rx28` and `.cache/precision-*-rx28.txt`, each against its shtx copy),
every changed answer re-run under each reading alone (`.cache/debug/attr-rx28/join.txt`): of the 768 answers that arm
changed, this reading alone gives one, f7167's — the older replays' error at walk indices 600-1700 fixed, P2 by the
item signature to P1 by move timing, as `lastHitBy` has it — and the arm turned nothing anywhere wrong or open.
`SDS_NO_VANISH_LANDED=1` turns it off.

**Not read, or not covered.** The three frames are not the clear itself, and four of its borders are unchecked: a
fighter leaving hitstun just on the window's edge, raced against a landing on the hit frame; an owner frozen through
the window, whose own step does not run to clear `x2094`; a third fighter frozen in the frames after leaving hitstun,
whose `x2098` stands still while they are, so that `x2094` can hold them many frames past the window; and `x2094` set
on frame N itself, by another of the owner's hits landing on another fighter before the Vanish's, which frames N−3 to
N−1 cannot show (by the review's reading, a fighter knocked into a damage state there shows it on that frame's post —
the Falco's does on f7167 — and a flinchless one only as a fresh freeze; neither is read). The first two were named as
it was ported, the last two by the review of 29 Oct 2026, off the decomp. Each would leave `x2094` holding a fighter
the gate does not see, and pass over a Vanish that landed; none turned up among the 774. By the same code, another of
the owner's hits on the victim booked after the Vanish's on its frame would turn the 20 to its own move
(`ftColl_800763C0`) — read, not checked on any hit; in what order the game books one frame's hits is not read here. A
Zelda transformed into Sheik was not checked apart from the rest, and the keep on a missing `lastAttackLanded` is
defensive: it changed nothing where it was checked.

### The holder transfer, modelled and shipped

**The mechanism, read in full.** `ftCo_8008EC90` (`ftCo_Damage.c`) handles a hit on
either fighter of a grab and runs the transfer, `ftCo_800DE854` (`ftCo_Thrown.c`), from
whichever side it is processing, on the same three conditions:

- both were hit with knockback on the frame (`dmg.kb_applied` on each);
- the hit on the holder launched them — `inlineB0` is false. It is true for no knockback,
  or for knockback under the fighter's armour (`x18A8` plus `ftCommonData->x140`, 30 off
  the disc);
- the held fighter's damage on the frame, `x1838_percentTemp`, is under
  `ftCommonData->x3C0` — **6, read off the disc** (`scripts/read-ftcommondata.mjs` now
  prints both) — unless their winning hit was their own holder's (`x221C_b0`, which
  `ftColl_8007A06C` sets when the largest knockback came from `victim_gobj`).

Hit for 6 or more, the held fighter is knocked loose by their own hit and nothing is added.
Section 2b's shared freeze is the other side of the same test (the note there). The
transfer and the halving share one link: `ftColl_800765F0` halves a hit on a fighter whose
`victim_gobj` is set and who is not the holder, from anybody but that holder, and its item
branch does the same. So wherever the transfer happened the striker's hit was certainly
halved — and halved before it counted towards the 6: the Luigi back aerial's 11, halved to
5.50, took the Sheik's 6, which unhalved it could not have.

**The damage is staled when the hitbox is written.** `ftColl_8007ABD0` stores a throw
hitbox's damage through `ft_80089228`, the stale scaling, by the move the holder is in when
the command runs. A grab's move id is 1, which never stales, so a grab's slot-1 damage is
exact; a throw stales its 3 by the holder's queue, anywhere from 1.65 to 3.

**On the disc, for every character** (`scripts/probe-throw-slots.mjs`, which now prints the
frame each command runs on). Every grab writes 2 to slot 1, or 6 for Sheik, Jigglypuff,
Peach, Kirby, Bowser, Zelda and the Ice Climbers; Catch and CatchDash agree everywhere but
Yoshi, whose dash grab writes 3. It is written on the frame the grab box first comes out,
on every character (the box's first window in `framedata-disc.json`). Every throw writes 3
to slot 1 on its first frame, except Donkey Kong's forward throw — the lift into his carry
— which writes 10 and nothing to slot 0, and Pikachu's and Pichu's forward, back and up
throws, which write theirs on frame 2 or 3.

**Every hit 1.05 changed in the arms above, accounted for.** The fourteen labelled hits
`.cache/full-charge` and `.cache/full-charge-105` disagree on, re-run one by one at both
ceilings (`scripts/probe-answering-rule.mjs`): thirteen were move timing's at 1.15, one
`item`'s. **Nine are the holder transfer** — seven of the nine the table above lists, and
two of the four 1.05 broke, which had not been looked at: a Peach being forward-thrown by a
Marth when a Fox Shined both, 2.50 + 3 = 5.50; and a Falco being down-thrown by a Captain
Falcon, both Shined, the Falcon taking a fresh 5 and the Falco **5.29 = 2.50 + 3 × 0.93** —
a throw's slot-1 hitbox staled once, at position 3 of the queue, which is the staling
`ftColl_8007ABD0` applies, seen in a replay. **Five are two sources on one frame**: three of
the four the table lists, the 16.65 the paragraph above describes, and the fourth broken
hit, a Mario back aerial of 12.24 on a Luigi. The freeze settles that one: the Luigi froze
6 frames, which one hit of 12.24 cannot give (`floor(12/3 + 3)` is 7) and a largest hit of 9
to 11 does — `ftColl_80076640` keeps the largest truncated damage of the frame's hits for
the freeze, whichever wins the credit — and the other Luigi's jab put 3 on the Mario on the
same frame: 11 × 0.84 + 3 = 12.24 (the 0.84 inferred, not read off the queue).

**Modelled** as a second reading beside the direct one, in every rule that weighs a
non-holder's damage against the ceiling — move timing's three checks, the Shine and the
three item rules: the damage less the transfer, the striker's share halved and under 6
(`holdTransfer` in `src/resolveAttacker.mjs`, from `getHoldTransfer` in
`src/framedata.mjs`). It only ever adds a reading; a move that explains the whole damage
still does. Not in the pummel's or the throw laser's rules, whose source is the holder, nor
the phantom's, whose damage lands a freeze later. Not modelled: Donkey Kong's carry, whose
states are his own; a Nana holding; Pikachu's and Pichu's first two or three throw frames.

**Measured**, over replays 1700-1999 first (`.cache/ht-*`, against `.cache/sc-default`):
with it off, every per-hit file and every method count is identical to the code before it;
with it on, labelled 42,818 / 17, 41 open → 42,829 / 14, 33 open, and nothing broken. Then
over the whole collection (`.cache/full-ht-115` against `.cache/full-charge`):

| whole collection | labelled | broken | flinchless |
|---|---|---|---|
| without it (734216c) | 197,271 / 86, 207 open | 7,171 / 0 | 3,468 / 1, 42 open |
| **with it — shipped** | **197,307 / 81, 176 open** | 7,171 / 0 | 3,468 / 1, 42 open |

**36 more right, five fewer wrong, 31 fewer open, and nothing broken** — no new error, no new
open hit, nothing answered differently. Every one of the 36 was checked on its frames: the
victim held or thrown the frame before, a holder in the matching state hurt and launched on
this one, the victim's share under 6 — in most of them exactly half what the holder took
from the same move (a holding Jigglypuff takes 8, and the held Fox 4.00 + 6 = 10). Many
were beyond even 1.15 of the striker's move — that 10 came from a Shine of 8.
Move timing and `item` answer 56 more between them; the signature rules and `launch` 20
fewer, every one of those still right. `SDS_NO_HOLD_TRANSFER=1` turns it off.

**And on replays it had no part in.** Replays 1-600 carry no attack-instance record and are
scored against `lastHitBy` ("Where it stands"): 92,171 / 39, 114 open → **92,192 / 35, 97
open**, broken unchanged. Hit by hit, four errors fixed and none new, all four the transfer
— among them a Fox held by a pummelling Sheik when a hit landed on both, 3.00 + 6 = 9.00 —
and three of them the launch rules'.

**The ceiling, again — and what it decides now.** The plan above was to model the transfer
and then lower the ceiling. With charge and the transfer modelled, 1.05 over the whole
collection (`.cache/full-ht-105` against `.cache/full-ht-115`):

| whole collection, transfer on | labelled | broken | flinchless |
|---|---|---|---|
| ceiling 1.15 — kept | 197,307 / 81, 176 open | 7,171 / 0 | 3,468 / 1, 42 open |
| ceiling 1.05 | 197,313 / 75, 176 open | 7,171 / 0 | 3,469 / 1, 41 open |

No holder transfer is among what it changes any more; they were the costs that kept it at
1.15. Every hit it does change was looked at frame by frame (`scripts/probe-ceiling-hits.mjs`):

- **Twelve are two sources on one frame.** 1.05 turns seven errors right and one open,
  and breaks two right answers (the 16.65 and the 12.24 above) and leaves two open (19.00
  and 10.10). The nine errors 1.05 removed in the arms before the transfer were described
  above as "move-timing wrong guesses that fit inside the slop"; eight of them are these,
  and the ninth was a holder transfer. Most show it in the victim's freeze — a Fox who took
  12.64 and froze 6, a Falco who took 14.59 and froze 6, a Ganondorf who took 16.19 and
  froze 5, none possible from one hit — and in two attackers frozen fresh while unhurt.
  On such a frame the ceiling refuses whichever move falls short of the sum, and which one
  that is says nothing about which hit the game credits, the one with the largest knockback
  (`ftColl_8007A06C`): a Samus up special of 1 or 2 was credited over a Falco down aerial of
  about 11 on the same Fox, and 1.05 got it right only by refusing the down aerial, which
  had landed, by 0.04 damage (12 × 1.05 = 12.60).
- **Four are one source with a rival whose move cannot deal that much on its own** — two
  dive throws, 13.65 and 10.92, a deferred hit of 5.63, and the flinchless 9.00 from item 2
  of "The path to 100%". In three of them the rival's hitlag also shows they landed nothing
  (the deferred hit's rival was not checked on the frame its freeze began). 1.05 refuses
  them on the first ground; the second is the stronger reason, and the global "your hitbox
  did not land" lead already names it.

So the ceiling, with charge and the transfer modelled, decides two-source frames and
little else, both ways. Lowering it to 1.05 wins more of them than it loses on this
collection, and explains none of them. **It stays at 1.15, and the choice is the
user's**: the error count would drop by six for a reason the next collection need not
share. The way to it on understanding is to model two sources on one frame. The pieces
are now read: `ftColl_80076640` keeps the largest truncated damage of the frame's hits in
`x183C_applied`, which the victim's freeze is computed from, and their sum in
`x1838_percentTemp`, which is what the recorded percent rises by — so a candidate's move can
be held to the freeze's damage rather than the sum, and the rest of the sum asked of the
others who landed something. Not built.

### Two hits on one frame, settled by the launch — shipped

Phase 2's first item ("What remains"). On a frame the freeze or two fresh attackers show
carried more than one hit, the game credits the hit with the largest knockback
(`ftColl_8007A06C`), and the victim's launch is that hit's alone — so the one candidate
whose hitbox predicts the launch is the credited one (`resolveViaTwoHitLaunch`, before
move timing; `scripts/probe-two-hits.mjs`). Tested first over every scoreable replay's
two-hit frames: where exactly one candidate fits, it is the record's attacker 99.6% of the
time, against the chain's 99.48% on the same frames; "largest predicted knockback" alone
is only 71%, and "the lower port wins a tie" was refuted (11 to 4). Whole collection
(`.cache/full-thl` against `.cache/full-ht-115`): labelled **197,307 / 81, 176 open →
197,327 / 70, 167 open**, broken and flinchless unchanged; twelve errors fixed and eight
open hits answered, every one checked on its frame, and no right answer broken. The one new
error was open before (`Game_20250413T191620` f5020, a victim teching; not understood).
> **Understood since** (9 Oct 2026, 2b, "The crouch a hit resolves in"): the tech ended into Wait on
> the hit's own frame with the stick held down, so the hit resolved in a crouch and its knockback was
> cut — which the Fox's getup attack fits and the Sheik's up tilt does not. Answered right now.
`SDS_NO_TWO_HIT_LAUNCH=1` turns it off. On replays 1-600, scored against `lastHitBy`: 92,192
/ 35 → 92,201 / 30, four fewer unanswered, five errors fixed and none new, the rule itself
128 right and 2 wrong (`.cache/precision-0-600-thl`). The ledger's two-hit class went from 71
to 51, its errors from 24 to 13. ~~**Not yet done:** the ceiling, re-measured with it on.~~

**The ceiling, re-measured** (2 Oct 2026, at 0f44aef — the two-hit rule and everything
since in place; `.cache/full-ceil105` against `.cache/full-gh`, and replays 1-600):

| at 0f44aef | labelled | broken | flinchless | replays 1-600 |
|---|---|---|---|---|
| ceiling 1.15 — kept | 197,376 / 45, 113 open | 7,171 / 0 | 3,468 / 1, 26 open | 92,217 / 24, 72 open |
| ceiling 1.05 | 197,378 / 42, 114 open | 7,171 / 0 | 3,469 / 1, 25 open | 92,215 / 24, 74 open |

1.05 fixes three errors (one of them only to open), answers the deferred 5.63 and the
flinchless 9.00 that section 2's "path to 100%" names, and leaves one right answer open; over
replays 1-600 it leaves two right answers open and changes no error. What it moves includes the
shapes named above — two sources on one frame (the 19.00 and the 5.67 described there), the
deferred hit and the flinchless 9.00 — and two not looked at, 13.00 and 20.30. So the ceiling
still decides two-source frames, both ways, and explains none of them; the margin has narrowed from
six errors to three, against two right answers lost on the replays the rules exist for. **It
stays at 1.15, and the choice is still the user's.** The way to it on understanding is
unchanged: a move held to the freeze's damage (`x183C_applied`) rather than the frame's sum.

**And again with the split** ("Two sources on one frame, split", below), at 46efdeb, and down
to **1.01** — no slack beyond float rounding (`.cache/full-ceil101` against `.cache/full-split`):

| at 46efdeb | labelled | broken | flinchless | replays 1-600 |
|---|---|---|---|---|
| ceiling 1.15 — kept | 197,396 / 40, 98 open | 7,171 / 0 | 3,468 / 1, 26 open | 92,226 / 23, 64 open |
| ceiling 1.01 | 197,399 / 37, 98 open | 7,171 / 0 | 3,468 / 1, 26 open | 92,224 / 23, 66 open |

At 1.01 a move may deal no more than its own maximum, which is what the game does once charge,
the transfer and two-source frames are read. It fixes three labelled errors (one to open) and
answers the deferred 5.63 and the flinchless 9.00, losing **three right answers, each a gap now
named** rather than slack:

- a flinchless 4.60 on a Fox: his own laser, reflected by a Falco, dealing more than the 1.5
  times its 3 that the resolver assumes (`ITEM_REFLECT_MULTIPLIER`) — the reflector's own
  multiplier has not been read off the disc; *read since, 4 Oct 2026 ("Reflected projectiles",
  below): the multiplier is 1.5 on the disc, as assumed. What the resolver leaves out is that
  the game rounds the reflected damage up to a whole number and stales it by the reflector's
  own queue: (int)(3 × 1.5 + 0.99) = 5, times the 0.92 the Falco's own Blaster had put in his,
  4.60 exactly. Built since: exact damage answers it, at 1.15 and at 1.01 alike (re-asked on
  its frame);*
- a 3.43 on a Marth offscreen (replays 1-600): a Falco laser staled to 2.43 and the glass's point
  landing on the same frame — the freeze, 3, is the laser's alone — and the glass is not a
  source the split knows; *read since, 5 Oct 2026 (8h, "The glass's count, read"): the glass
  charges on a count the stage's camera bounds start, and f6388 is the sixtieth frame of the
  Marth's, who crossed Final Destination's −170 at f6328. Built since: with the point taken off
  the frame's damage, exact damage answers it, at 1.15 and at 1.01 alike (8h, "Taken off a hit's
  damage — shipped");*
- a 14.00 on a Jigglypuff (replays 1-600): ~~a Sheik forward aerial's 10 plus a Fox jab's 4, her
  freeze ruling out one hit of 14. The split cannot make it because the disc extraction gives
  Sheik's forward aerial only its 13-damage hitbox, while the Fox beside her took exactly 10.00
  from the same swing with the Sheik fresh — she had just respawned, her stale queue empty — so
  a 10-damage hitbox exists that the data does not carry.~~ *Corrected, 3 Oct 2026: no hitbox is
  missing — the character was wrong.* The player picked Sheik and was Zelda: she turned into
  Zelda in the air at f2085, lost a stock at f2259 and came back as Zelda, and turned back at
  f2835. The replay records it on every post-frame: byte 0x07 is the fighter's `kind` (offset
  0x04, Slippi's `Recording/SendGamePostFrame.asm` at fcf47f1), 7 until f2085 and 19 from there,
  and the decomp's `FighterKind` (`ft/forward.h` at 5e8cad2) has 7 for Sheik and 19 for Zelda.
  The swing is state 66 at animation frame 8, inside Zelda's forward aerial (frames 8-11) and
  outside Sheik's (5-7), and Zelda's carries the 10 on the disc: two hitboxes of 10 and an
  electric 20, frames 8-11 (subaction 69; slippi-js and SSBWiki revision 1975971 agree), where
  Sheik's is a single 13 on frames 5-7 in all three. So the 14.00 is Zelda's sourspot, 10, plus a
  jab 2 of 4 from her own teammate, a Fox, who took the same 10.00 from the swing; and the
  Jigglypuff's freeze, 6, is the 10's — `floor(10/3 + 3)`, the sourspot being of normal element,
  not the sweetspot's electric. The resolver reads each player's character once, from the
  settings (`characterByIndex`), so it weighed the swing as Sheik's 13: at 1.15 move timing let
  the 14.00 through on the slack (13 × 1.15 = 14.95) and named the right player, and at 1.01
  nothing answered. Re-asked on this frame with the player read as Zelda, the two-hit launch rule
  answers it at either ceiling — one frame, not a measurement. How often a player is not the
  character the settings name has not been measured. *Measured since (8h, the character byte):
  326 players in 320 replays, every one a Zelda or Sheik who transformed. And the character is
  read per frame since: on replays 1-600 the two-hit launch rule answers this hit, at 1.15.*

With those three read, 1.01 would be better everywhere it was measured. **Still the user's
choice.**

**And again, at 7823135, all three read and built** (8 Oct 2026: `.cache/full-c101` against
`.cache/full-gcd`; replays 1-600 in `.cache/precision-0-600-c101`; and, for the first time, the
older replays past 600 scored whole against `lastHitBy`, every answer compared with the default's
through `SDS_ANSWERS` and `scripts/diff-answers.mjs`):

| at 7823135 | labelled | broken | flinchless | replays 1-600 | older, past 600 |
|---|---|---|---|---|---|
| ceiling 1.15 — kept | 197,399 / 39, 96 open | 7,171 / 0 | 3,470 / 1, 24 open | 92,226 / 23, 64 open | 523,019 / 149, 382 open |
| ceiling 1.01 | 197,402 / 36, 96 open | 7,171 / 0 | 3,471 / 1, 23 open | 92,226 / 23, 64 open | 523,015 / 148, 387 open |

Hit by hit. Where the record scores, 1.01 fixes the same three labelled errors as at 46efdeb
(13.00 and 20.30 to right, 5.67 to open), answers the deferred 5.63 and the flinchless 9.00, and
loses nothing. On replays 1-600 it changes no outcome — the 4.60, the 3.43 and the 14.00 hold —
and four answers change method only. The older replays are where it costs: three errors fixed
(two to right, one to open), one broken hit answered for another player (its truth unknown), and
six right answers lost, four to open and two to another player. Each of the six was looked at on
its frames:

- **Two victims on one frame** (20220310T001540 f475), each hit by a Ganondorf's down aerial
  (22 × 0.83 = 18.26) and by a second fighter (a Sheik's 7 × 0.82 = 5.74; a Jigglypuff's 6.00),
  both freezing 13 — the freeze of 18, 9, times 1.5: the aerial is electric in the data. The split
  never asks: its test that the freeze shows more than one hit compares the freeze with a plain
  hit of the frame's sum (24 freezes 11), and an electric larger hit freezes more than that (read
  in `resolveViaTwoSourceSplit`, ~~not yet changed or measured~~ *changed since, 9 Oct 2026: the
  split asks there now and answers both victims right, before move timing asks, so the ceiling no
  longer decides them — inferred from the chain's order, not re-measured at 1.01; "The freeze on a
  two-hit frame", below*).
- **A charged up smash and a down smash on one victim** (20220504T173444 f4744): a Fox's up
  smash, 21.52 — 18 × 1.196, the charge read off the hold and the same 21.52 it dealt a
  Jigglypuff seven frames before — caught a Peach while the Fox was still frozen, and a Pikachu's
  down smash hit both for 2.00. 21 and 23 both freeze 10, so the freeze cannot show two hits and
  the split does not ask, by design.
- **A held victim** (20220909T004852 f9394, held by a Sheik in her forward throw the frame
  before) taking a Mewtwo's 9 × 0.92 = 8.28 and 2.00 more, freezing 5, an 8's freeze. The split
  leaves a held victim alone; the 2.00 is not identified.
  *Since (29 Oct 2026; "Two hits on a held fighter, every one halved but the holder's", below): the split is asked of a
  held victim too, from the held branch with its one holder. Whether that reaches f9394, whose holder was in her forward
  throw the frame before, is not read; f9394 is answered right by `release-and-hit` in `.cache/answers-older-shtx` and
  `.cache/answers-older-rx28` alike.*
- **A data gap** (20230115T225827 f1235): 26.35 credited to a Luigi, freezing 7 — the largest
  hit 12 to 14, so a Sheik forward aerial's 13 × 0.95 = 12.35 and 14.00 more. The Luigi's state,
  352 (move 19, an up special, by `src/data/move-ids.json`), has no hitboxes in the data.
- **A throw laser** (20220606T182656 f4063): 3.44 with no freeze, from a Fox's up-throw shot,
  which the throw-laser rule caps at the Blaster's 3 × the ceiling — 1.15 clears it by a
  hundredth. 3.44 is twice 2 × 0.86, and a throw shot's script makes two hitboxes of 2 (2e,
  "Reflected projectiles"), but one shot vanished there. Not understood.

So 1.01 is better wherever the record scores and on replays 1-600 even, and on the older replays
it trades six right answers for three errors, each of the six a gap now named. The ceiling stays
at 1.15. **Still the user's choice.**

> **Since** (9 Oct 2026, "The freeze on a two-hit frame", below): the first two of the six, f475's
> victims, are answered by the split now, ahead of move timing; the other four stand. The ceiling
> has not been re-measured since.

### A two-hit launch points the credited hitbox's way — shipped

*28-29 Oct 2026, from the older replays' two hits on one frame.* 20230107T213315 f7823, over replays 600-1700 and scored
against `lastHitBy` (the older residue's twoHits error at `ptxd`, `.cache/ledger-older-ptxd.txt`): a grounded Jigglypuff
took 13.65 freezing 5 — a Sheik's forward tilt, 6.65, and her teammate Marth's air Shield Breaker, 7.00, the freeze the
7's — and was launched (1.1871, 4.1400), 74.00 degrees, 143.56 knockback read back off the speed. Both hits fit the
speed, the Marth's base-40 tip giving the same knockback as the Sheik's hitbox, so the two-hit launch ("Two hits on one
frame, settled by the launch", above) declined, the split tied, and move timing named the Marth through Shield Breaker's
charged ceiling. The Sheik's hitbox is at 74; the Marth's are 361, which at 143.56 knockback is 44 or 45.

**What the game does**, read off the decomp at 79b13a3. `ftColl_8007A06C` (`ft/ftcoll.c`) credits the frame's largest
knockback, strictly, and takes the launch's angle off that entry's own hitbox (`kb_angle`), so a candidate none of whose
speed-fitting hitboxes points the way the victim went did not win the credit. Where a hitbox points is `ftCo_8008DCE0`'s
(`ftCo_Damage.c`): the angle `ftCo_Damage_CalcAngle` gives it — its own, or for 361 8a's Sakurai angle, ramp included —
at `kb_applied`, the knockback after the victim's crouch or smash charge (`ftCo_Damage_CalcKnockback`), which the
launch's speed is made of at `x100`'s 0.03 a unit (off the disc), so it is read back off the recorded speed; x is signed
by the sides the fighters are on (8c), so the angle is read unsigned; and the air cut changes the speed only. Besides
the combine with what is left of an old launch (2c), three things turn a launch off its hitbox's angle. A grounded
victim's launch pointing along or into the floor (`lbVector_Angle` of the floor's normal and the launch, 90 degrees or
more) bounces at tumble where it points more than `x1E8`'s 10 degrees into it, and below tumble is laid along the
floor, `CalcVel(normal.y x, −normal.x x)` — up a floor rising the way the victim went, above its hitbox's angle. An ice
hitbox's angle is turned halfway to straight up (`calcAngle`) from knockback level 2: `kb_level_base`, the knockback
times `x154`'s 0.4 at or above `x15C`'s 21, so from 52.5 (both off the disc by `scripts/read-ftcommondata.mjs`). And a
cape's launch is a fixed speed along its hitbox's angle, laid along the floor for a grounded victim (2c, "What the game
does to a launch after the formula").

**Counted first, in scratch, on the sketch it was built from** — 361 at 0, 44 or 45, no floor, cape or ice — by the
residue investigation of 28 Oct 2026 (`.cache/debug/wf-f7823-rb.mjs` and `-pop.mjs`; the cost check's
`wf-f7823-cost-ra.mjs` and `-walk.mjs`, every answer of the `ptxd` answers files re-asked; the refute check's
`wf-f7823-ref-angle.mjs`). Over both scored sets, older 1300-1700 and nine older replays of 600-1300, two answers
changed: f7823 wrong to right, and 20230406T154039 f6480 the split's to this rule's, the same player. Of 129 frames
where more than one candidate fit the speed, 92 had the old launch spent; there the angle never dropped the scored
attacker and left one on 32, the scored attacker every time, 30 of them answered right earlier in the chain, nearly all
by exact damage. Older 0-600 and 3000-5361 were not walked, and 600-1300 only for the rule's firings. Over main
1700-2060, the record the truth, the sketch ruled out the credited attacker's own speed-fitting hitbox on 22 of 32,743
clean launches: 14 laid along a floor at 11.77 degrees, 5 on the Sakurai ramp, 3 a cape on a grounded victim (one also
on the floor), and one not understood — which is why the floor, the ramp and the cape are in the rule.

**Then by the port** (29 Oct 2026, scratch too, in `.cache/debug`: `ramp-check.mjs`, `slope-probe.mjs`,
`stage-ids.mjs`, `angle-walk.mjs`, `port-rule.mjs` and `whole-game.mjs`). The ramp, at the recorded speed's
knockback, reproduces all five ramp launches to 0.001 degrees. The floors were read off recorded launches, not off any
stage's geometry: over a tenth of the main collection (538 replays), the launches below tumble pointing above every
hitbox of their `lastHitBy` attacker's move sit at 11.77 — Yoshi's Story's (stage 8, read off the Game Start for two)
— or at a whole 44, 45 or 50, a hitbox's angle, `lastHitBy` presumably naming another fighter (not checked); and on the
second set seven were laid along Pokémon Stadium's floors (stage 3) at 18.43 to 45.00, the victim grounded on the hit
frame (the post-frame's `isAirborne`, read with the stage by `stage-ids.mjs`). The 45.00, which sets the bound, is
one hit: 20261020T161505 f11592, a Fox's Shine at 0 on a Mario. With that bound, the refute check's population (main
1700-2060 and the second set, 57,870 clean launches) rules the credited attacker's hitbox out twice, against the
sketch's 68, and nowhere the sketch did not; on the 94 tied frames both checks listed it fires on 33 of the sketch's
34, the scored attacker each time.

**Built**, in `resolveViaTwoHitLaunch`: where more than one candidate fits the speed and the victim's old launch is
spent, a candidate stays only if one of its hitboxes both fits the speed alone (`launchModelFits` on that hitbox) and
points the way the victim went — within a degree of its angle, or, below tumble, anywhere from a degree under it up to
`STEEPEST_FLOOR_DEGREES` and a degree; a hitbox into the floor, an ice one or a cape's is never ruled out. One left is
credited. 361 is allowed both 45 and the grounded figure, the victim's being grounded not read (`SAKURAI_AIR_DEGREES`,
`sakuraiGroundDegrees`). The rule asks only where it left the frame open before, so it changes none of its old answers,
and it goes ahead of the split and move timing there; under `SDS_NO_LAUNCH_MODEL=1` it stands aside. The review of
29 Oct 2026 found no defect in the code; two of its provenance notes were checked against their sources and taken into
the comment — the 45 resting on one hit, and the ice turn gated on the knockback level, not a damage level.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (arm rx28 against
shtx: `.cache/full-rx28` and `.cache/full-new-rx28`, and the older replays' `.cache/precision-*-rx28.txt`), every
changed answer re-run under each switch alone (`.cache/debug/attr-rx28/join.txt`): twelve of the changed answers were
this switch's, each given by it alone, every one on the older replays scored against `lastHitBy` and none on either
scored set. f7823 is fixed. Eleven right answers moved to the two-hit launch, the same player each: nine from the
two-source split — 20221217T212434 f7435 and 20221217T223137 f5555 over replays 0-600, f6480 over 600-1700, and
20220422T223215 f1682, 20220424T213312 f3991, 20220517T195312 f3201, 20220520T181417 f1062, 20220702T190814 f3337 and
20220816T183040 f9914 over 3000-5356 — and two from move timing, 20220627T203236 f9136 and 20220809T222119 f409, over
3000-5356. Ten of the twelve lie in ranges the scratch walks never covered (0-600 and 3000-5361). Three of the split's,
f7435, f3991 and f3201, are near ties it gives to the larger knockback ("And a near tie goes to the larger", below):
the direction names the same fighter the larger knockback did. Nothing anywhere turned wrong or open.
`SDS_NO_TWO_HIT_ANGLE=1` turns it off.

**Not read, or not covered.** The floor itself is not read: the frame cache keeps neither the post-frame's `isAirborne`
nor the stage (`scripts/lib/frame-cache.mjs`: `POST_FIELDS`, and the settings it keeps), so below tumble a launch at 46
degrees or under keeps every hitbox pointing at most a degree above it. That costs decisions: 20260727T125254 f585, a
170 hitbox against a 45-degree launch below tumble, which the sketch settled, stays tied, and exact damage answers it
either way. Keeping `isAirborne` in the cache would let the floor exception ask only where the victim stayed grounded
(not tried). The 45 bound rests on f11592 alone. An ice hitbox is never ruled out, though its turn begins only at 52.5
knockback, and a cape's never. A combined launch (the old one not spent) is not read. A hitbox above the horizontal
that points into a floor rising more steeply is laid along it below tumble at its speed times the cosine of its angle,
and bounces at tumble more than 10 degrees into it, shapes `recordedLaunchSpeeds` makes only for a hitbox pointing
down, so such a candidate can fail the speed fit before its direction is asked — read off `ftCo_8008DCE0`, not seen or
counted. And two rule-outs of the credited attacker's own hitbox are not understood: 20250413T182307 f10162, a Peach
state-361 hitbox at 78 recorded at 45, and 20261020T173607 f2789, a held Ganondorf launched at 0 with the record naming
a Marth's 85.

### Two sources on one frame, split the way the game builds the frame — shipped

The plan's way to the ceiling "on understanding" (above): hold each candidate to the freeze's
damage rather than the frame's sum. Built as a reading of the whole frame. Melee settles a
frame's hits on a fighter together: the percent rises by their sum (`x1838_percentTemp`), the
freeze comes from the largest one's whole damage alone (`x183C_applied`, `ftCommon_CalcHitlag`),
and the credit goes to the largest **knockback** (`ftColl_8007A06C`), each computed with its
hitbox's unstaled damage against one percent. So where the victim's freeze shows more than one
hit, the damage can be split into its hits: one from each of two candidates — the fighters who
froze fresh or clanked on the frame, read at their attack — each a hitbox damage of their state
times either of their stale factors (exact damage's two), a charged smash as a range; the two
summing to the frame's damage, and the larger one's whole damage giving the victim's freeze.
Each split credits its larger knockback; where every split there is credits one fighter, with
no near-tie, that fighter (`resolveViaTwoSourceSplit`, after the two-hit launch rule).
`SDS_NO_TWO_SOURCE_SPLIT=1` turns it off.

> **Superseded in part (28 Oct 2026, the residue investigation's reading of Samus's missile; 2e, "Samus's missile among
> the split's sources").** "each computed with its hitbox's unstaled damage" holds for a fighter's hit, which the log
> counts at `hit0->unk_count`, its hitbox's whole damage as set (`ftColl_80076ED8`), and not for an item's:
> `ftColl_80077C60` logs an item's hit at `(size_t) raw_dmg`, `raw_dmg` from `it_8026B1D4`, which starts from the
> hitbox's damage as `it_80272460` staled it, and `ftColl_8007A06C` passes that to `ftColl_80079AB0` as `d`
> (`ft/ftcoll.c`, `it/itcoll.c` and `it/it_26B1.c` at 79b13a3). An item's knockback is at its staled damage's whole
> number.

**The population first** (`scripts/probe-two-source-split.mjs`, every scoreable replay,
blinded and masked): of the 783 hits whose freeze shows more than one, the record naming an
attacker, a split credits one fighter on **136 — the record's attacker on all 136**, 15 of
them left open by the chain and 2 answered wrong. Where only two fresh attackers show more than
one hit and the freeze allows one, a split found one by coincidence — a Peach's single 10.00,
split into a Peach part and a Ganondorf part — so the rule asks only where the freeze speaks.

**Measured** over the whole collection (`.cache/full-split` against `.cache/full-rs`): labelled
**197,379 / 42, 113 open → 197,396 / 40, 98 open**, broken and flinchless unchanged, the
seventeen and no other answer changed. Replays 1-600, scored against `lastHitBy`: 92,217 / 24,
72 open → **92,226 / 23, 64 open**; of 2,033 hits there whose freeze shows more than one hit,
nine answers change, all to `lastHitBy`'s, every split checked on its frames — exact at the
stale tables' factors, the freeze right, and the credit the larger knockback. Three of the
nine went to the **smaller** hit: a Fox up tilt of 8.37 beating a Jigglypuff forward aerial of
12.00 by 152 to 127, a Falco down aerial of 11.16 beating a Sheik forward aerial of 13.00, a
Sheik dash attack of 10.00 beating a Fox's Firefox of 14.00. Knockback, not damage — which is
why a damage ceiling could never settle these, only refuse one side of them.

**Not split, and why** (the probe): on 636 of the 783 no split fits. There the second source
is not among the candidates — an item or projectile, a multi-hit move's owner already frozen
from its earlier hit, Nana — and the chain answers 622 of them right on other evidence. Those
are what the ceiling still decides on, and what widening the split would take from it. *Projectiles among the
candidates since (23 Oct 2026), where the game says they landed: "Projectiles among the split's sources", below —
sixteen right answers moved to it, and no answer anywhere turned wrong or open.*

### Exact damage held to the freeze its fit would give — measured, not built

*23 Oct 2026, from the older replays' residue.* 20221222T154109 f100: a Fox's down aerial, 2, and a Jigglypuff's
forward aerial, 10, took a Luigi at the game's start, 12.00, freezing him 6 — the 10's — where one hit of 12 freezes
7; the record names the Fox, and exact damage gave it to the Jigglypuff, her clean 12 at 1.00 fitting the sum. A
frame-wide test (the freeze shorter than one hit of the sum at either reading of its whole number, as the item
signature defers) let it stand, as the lower reading — a staled 12 landing a hair under — freezes 6. Read per fit
instead — the fit's own landed damage, the hitbox at its factor, truncated, giving the victim's freeze, 1.5 times for an
electric move and two thirds crouched, asked of a victim frozen afresh and not held — it was measured
(`SDS_EXPERIMENTS=exact-two-hits`, `.cache/full-rbx` against `.cache/full-tlbd`, each changed answer put to its change):
f100 and 20220728T221108 f8857 fixed, three errors made (20250421T204548 f7160; 20221226T145245 f3813, 20230110T212240
f4502), and some 1,800 right answers moved off exact damage to move timing and the throw rule. The freeze turned a fit
down on far more frames than had two hits on them; which of its readings misleads there is not read. Deleted, its
numbers recorded in `resolveViaExactDamage`.

> **Superseded in part (29 Oct 2026, by the residue investigation of 28 Oct 2026; "One hit freezes its lander and its
> victim alike", below).** Which reading misleads is read since, in part. f4502, a 3 freezing 2, froze exactly two
> thirds of one hit with `post.crouchedAtHit` false, the stick held down out of Landing: a crouch the reading missed,
> inferred from the freeze; what misled the test on f7160 and f3813 is not read. And the fighter's own freeze, the
> other witness, is not always its own hits': `Fighter_procCollResolve` (`ft/fighter.c` at 79b13a3) ranks a phantom, a
> shield hit and a clank above them, and an item its hitbox strikes sets `x1914` outright (`it/itcoll.c`). Held to both
> freezes, a fit is turned down since: measured with that investigation's other readings, it changed six answers, f100
> and f8857 fixed and four right answers moved to other rules, and f7160, f3813 and f4502 stayed right.

### One hit freezes its lander and its victim alike: exact damage held to both freezes — shipped

*28-29 Oct 2026, from the older replays' residue; the frames read by the residue investigation of 28 Oct 2026.*
20221222T154109 f100 (above, "Exact damage held to the freeze its fit would give"): a Fox's down aerial, 2, and a
Jigglypuff's forward aerial, 10, took a Luigi together, 12.00; the Luigi and the Jigglypuff froze 6 and the Fox 3, where
one hit of 12 freezes 7. Exact damage gave it to the Jigglypuff, her clean 12 at 1.00 the one hitbox that deals 12.00
alone (the Fox's down aerial deals 3 at most). `lastHitBy` names the Fox, the larger knockback — 40.40 against the 10's
38.08, and her 12's 39.76 had it landed (`knockbackUnits`) — and so does the launch the replay records, x −0.41453 and y
0: his 290 degrees at a speed of 1.212, laid along the floor for a grounded victim below tumble, where her 12 alone
would have sent the Luigi up at 44 degrees. 20220728T221108 f8857, the other error the deleted test fixed: a Marth's
down aerial and a Peach's parasol, her up special, on her teammate, a Jigglypuff, 9.20, which the Marth's 10 at his
0.92 fits exactly; the Jigglypuff and the Marth froze 5, where one hit of 9.20 freezes 6, and the Peach 3, her
`lastAttackLanded` turning 12 to 20. `lastHitBy` names the Peach, and the two-hit launch rule, asked after exact damage,
answers her, the launch fitting only her 78-degree box of set knockback 90.

**What the game does.** `Fighter_procCollResolve` (`ft/fighter.c` at 79b13a3) freezes each fighter for one whole damage
through `ftCommon_CalcHitlag` (`ft/ftcommon.c`), taking the first of these it has: being hurt, the largest whole damage
of the frame's hits on it (`x183C_applied`, which `ftColl_80076ED8` keeps for a fighter's hit, `ft/ftcoll.c`); a
phantom's (`x18a0`, freezing for `x1840`); a shield hit (`x19A4`); a clank; and only then `x1914`, the largest whole
damage it landed on a fighter that frame — `ftColl_80076ED8` keeps the larger, where its hitbox hitting an item sets it
outright (`it/itcoll.c`). The freeze is trunc(trunc(d × x198 + x19C) × the fighter's own multiplier), cut by x1A0 in
Squat or SquatWait, the multiplier 1.5 on a victim whose credited hit is electric (set by `ftColl_8007A06C`; "The freeze
on a two-hit frame", below) and put back to 1 at the end of every `Fighter_procCollResolve`; it is then raised to
`x1964` where that is longer and clamped to `x194`, 20.0 off `PlCo.dat`, with x198 1/3, x19C 3 and x1A0 2/3 beside it
(read in scratch by the residue investigation, `.cache/debug/wf-f100-ref-x194.mjs`, `scripts/read-ftcommondata.mjs`'s
lookup with its self-check, and again 29 Oct 2026; `HITLAG_CAP`). So a victim neither held nor crouched, frozen afresh
for less than one hit of a whole W freezes, took no single hit of W from anyone; and an unhurt fighter frozen afresh for
less landed no W on a fighter, unless something ranked above `x1914` set its freeze or an item it struck overwrote
`x1914`. Where both say so of a fit, the rule reads the fit as more than one hit's sum.

**Why both, read first** (the residue investigation, in scratch). Either freeze alone misleads. Turning a fit down on
the fighter's own freeze alone (`.cache/debug/wf-f100-ra-on.mjs` walked by `wf-f100-walk.mjs` over the second set's
44,299 hits) turned down 8 fits, each the record's attacker's: seven moved to other rules, the same player each, and a
right answer turned wrong, 20261007T181701 f2329, a Fox's down aerial dropped and a Sheik's needle's fit answering. On
five of the eight the fighter's `instanceHitBy` turned with no damage, which reads as a phantom's freeze, and on two an
ownerless item changed state beside it (inferred from frame dumps, `.cache/debug/wf-f100-ref-eight.mjs`, not traced).
The victim's alone is the deleted test above, and one of its three errors, 20230110T212240 f4502, a 3 freezing 2, reads
as a crouch `post.crouchedAtHit` missed: four victims froze exactly two thirds of one hit with it false — three over
replays 600-619 (`wf-f100-ra-victim.mjs`), and f4502 asked alone (`wf-f100-one.mjs`) — the stick held at y −0.988 out
of Landing (f4502, 20221222T145157 f352) or SquatWait (20221222T151654 f7474, 20221222T153059 f9188), the pre-frames
read by `.cache/debug/wf-f100-ref-pre.mjs`; that each is a crouch missed is inferred from the exact two thirds.

**Built:** in `resolveViaExactDamage`, a fighter's fit — the fighter read on the frame it froze afresh and unhurt, in a
state whose fresh freeze can be its own hit (`ownFreezePossible`), and not in a throw, whose release does not freeze the
thrower — is turned down where its own freeze and the victim's fresh one are both under one hit of the fit's whole
damage (the int the game keeps, truncated or 1; a charged smash's, the lower reading of the frame's) and under
`HITLAG_CAP`. A victim held, carried, thrown or command-grabbed is not asked, nor one read crouched (`freezeCrouched`),
and a victim's freeze equal to the fit's crouched reading, or, for a move that could be electric, its crouched electric
one, lets the fit stand. A fit turned down leaves the whole frame to the rules after exact damage, the two-hit launch
rule and the split among them, as a tie does.

**Counted first** (in scratch, not the harness). Over 709 replays (`.cache/debug/wf-f100-ra-both2.mjs` walked by
`wf-f100-walk.mjs`, 118,773 hits) the test changed three answers: f100 and f8857 fixed, and f5659, below, moved. Then
always on (`wf-f100-cost-ra.mjs` against `wf-f100-cost-base.mjs`, re-asking the hits of the harnesses' answers files
blinded as each harness blinds them — 888,807 by its summary, 882,913 in the outputs it kept,
`.cache/debug/wf-f100-cost-walk-*.txt`, which lack the scoreable set's first 30 replays), it turned fits down on 6 hits,
each the frame's only fit (exact damage had answered each) and each a frame both freezes read as two hits, a second
fighter's `lastAttackLanded` turning on it too (read off frame dumps: five by the cost check, f100 by the refuting
one): f100, f8857, and four right answers whose fitted hitbox equalled the frame's sum by coincidence. 20250425T153000
f5659, a Marth's up tilt, 12.00, both freezes 6, a Sheik's needle beside the Peach gone that frame; 20221221T164618
f6321, a Peach's dash attack, 12.00, both freezes 6, a Falco's laser beside the victim gone; 20221212T154435 f4958, a
Marth's forward tilt, 13.00, both freezes 6, beside a Fox in ReboundStop; 20220704T173758 f1642, a Fox's back aerial
fitting 15 where both freezes of 6 say 9 to 11, beside a Marth frozen 5 and unhurt. The deleted test's three errors
stayed right.

**The review of 29 Oct 2026** changed what a turned-down fit does. As first built it was only dropped, so a fit beside
it that the test does not ask — a fighter read off the frame before (hurt, sung to sleep, recoiling from a clank, a
pummeler knocked loose), a throw's release, an item's, a flame's, a shot's — would answer alone by exact damage, though
the victim's freeze, a fact of the whole frame, says no single hit of that damage landed; f2329, under the
fighter-only test, is that shape. Now a fit turned down leaves the frame (`twoFreezesShort`), and the defaults with it
(`.cache/full-rxd` against `.cache/full-rx28`, every answer compared) changed no answer anywhere.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (29 Oct 2026, arm
rx28 against shtx: `.cache/full-rx28`, `.cache/full-new-rx28` and the older replays' `.cache/precision-*-rx28.txt`),
every changed answer re-run under each alone (`.cache/debug/attr-rx28/join.txt`): these six and no other answer. f100
fixed over replays 600-1700 and f8857 over 3000-5356, both to the two-hit launch rule; f5659 over the scoreable replays
and f6321 over 0-600 moved to move timing, and f4958 over 0-600 and f1642 over 3000-5356 to the two-hit launch rule,
the same player each; the second set did not move; nothing anywhere turned wrong or open. Over the replays the record
scores it fixes nothing. The arm measured the refusal as first built; the review's change differs from it only on a
frame where a fit turned down sat beside another, which the first build would have answered by exact damage: none of
the six was, and no other answer changed. `SDS_NO_TWO_FREEZES_SHORT=1` turns it off.

**Not read, and not covered.** A fighter read off the frame before is never asked, nor an item's owner, nor a victim
held, carried, thrown or command-grabbed, nor a freeze at the cap. No refusal had the two stale readings disagreeing,
so that path is untried, and a true single hit would be turned down where the rebuilt stale factor is wrong, which the
counts found nowhere. What sets `x1964` is not read; it can only lengthen a freeze. `scripts/read-ftcommondata.mjs`
does not print `x194`. The four right answers moved now rest on the rules after exact damage. Two other designs are
unmeasured: deferring rather than refusing — the two-hit rules asked first, the fit standing where they name nobody,
as the item signature's two-hit deferral does, which would leave f5659 on exact damage — and the recorded launch as a
third witness. On f7474 and f9188 the C-stick was newly pressed on the hit's frame (processed bit 0x800000, read in
scratch off the pre-frames), which `crouchedAtHit` reads as leaving SquatWait (`LEAVING_PRESSES`, `src/knockback.mjs`),
where the two-thirds freeze says the crouch held as the hit resolved: a hypothesis, not read. f4502 and f352, out of
Landing, are a case that file's header already lists as not modelled. *Modelled since (30 Oct 2026; "The older
replays' open hits, read", below): Landing crouches on the frame its interrupt opens, and both read crouched.* And on
f8857, had the two-hit launch rule
declined, the split would have credited the Marth (the investigation's run with that rule disabled,
`.cache/debug/blind-one.mjs`): `getMoveHitboxes` (`src/framedata.mjs`) collapses duplicate hitboxes on angle, growth,
base, set knockback and damage, keeping the first copy's windows, and the Peach's 78-degree box of set knockback 90 is
out on frames 10-19 and again on 20-29 (SpecialAirHiStart, `src/data/framedata-disc.json`), so at her counter 21 the
split saw only her 72-degree box, by the investigation's reading; with the windows merged in scratch
(`.cache/debug/wf-f8857-one.mjs`, `WF_MERGE_WINDOWS=1`) the split declined. Not measured, not built.
*Built since as `remade-windows` (30 Oct 2026; "The older replays' open hits, read", below), the kept hitbox carrying
every copy's windows: in f8857's game it changed no answer in scratch (`.cache/debug/buildD-scan.mjs`), the two-hit
launch answering f8857 first.*

### An exact knockback tie goes to the lower index — shipped

*15 Oct 2026, from the ledger's two hits on one frame.* `resolveViaTwoSourceSplit` declined a split whose two
knockbacks came within `KNOCKBACK_TIE` (0.5): neither could be said to be the larger. But the game breaks a tie.
`ftColl_8007A06C` (`ft/ftcoll.c` at 79b13a3) walks the frame's damage log and keeps an entry only `if (kb >
best_kb.v)` — strictly — so of two equal knockbacks the first logged is credited, and the log fills in the order
the attackers are checked.

**Measured first** (`scripts/probe-two-source-split.mjs`, which now tallies a frame whose splits all tie, every
scoreable replay): **7 of 7** such frames credit the **lower** index, every one left open by the chain — two Foxes
four times; a Fox or Falco beside a Jigglypuff, a Falco or a Sheik three — and on all seven the two knockbacks are
the same to the third decimal (46.000 and 46.000; 74.421 and 74.421). That the log fills in port order is
read off these seven, not off the code. *Two more since, on transfer frames (30 Oct 2026; "The older replays' open
hits, read", below): 20220530T200600 f2671 and 20220407T001540 f6599, the lower index the striker on one and the
holder on the other, which port order fits and neither "the holder's first" nor "the striker's first" does — read off
frames still, not the code.*

**Built:** in the split, an exact tie — within `KNOCKBACK_EXACT_TIE`, 0.001 — credits the lower index; a near tie
stays declined. Allowing every tie within 0.5 was measured first (`.cache/full-stl`) and made two errors on the
replays before 3.16: 20220424T213312 f3991, a Fox at 119.484 and a Jigglypuff at 119.488, which the larger
knockback won, as the game's rule says it should; and 20220517T195312 f3201, not read. Measured
(`SDS_EXPERIMENTS=split-tie-lower`, `.cache/full-stx` against `.cache/full-crd`), every answer compared: labelled
197,465 / 22, 38 open → **197,472 / 22, 31 open**, seven open hits answered; 600-1700 171,072 → **171,079** and
3000-5356 352,079 / 71 → **352,084 / 70**, eleven open hits answered and an error fixed (20220426T134859 f822);
replays 1-600, broken and flinchless unchanged; two right answers moved here, each to the same player; nothing
anywhere turned wrong or open. Made the default (`.cache/full-stxd`, identical answer for answer);
`SDS_NO_SPLIT_TIE_LOWER=1` turns it off.

The ledger: 67 → **60** (`.cache/ledger-full-stxd.txt`), two hits on one frame 16 → 9. One tie the probe counts
stays open, 20260729T160650 f1665 (two Foxes at 83.600): the rule's split there differs from the probe's, not read.
*Read since (21 Oct 2026): the rule was never asked there — "Two hits the victim's freeze cannot show", below.*

**And a near tie goes to the larger — shipped** (21 Oct 2026). The same strict comparison settles a near tie as
plainly as an exact one: the larger knockback is kept. f3991 above was that, and giving near ties to the lower index
got it wrong; the split had left every gap under 0.5 open for want of trusting its knockbacks that far — which the
launch model, reproducing 99.82% of readable launches to float precision (2c), no longer needs. 20260716T181506
f5906: a Fox's Shine and a Peach's down smash on one Fox, 14 at 0.89 and 5, 17.46, freezing 7 × the Shine's 1.5 —
83.600 against 83.543, the record naming the Fox. Measured (`SDS_EXPERIMENTS=split-near-larger`, `.cache/full-snl`
against `.cache/full-fin2`), every answer compared: four open hits answered, every one the record's — f5906,
20221217T212434 f7435, 20220424T213312 f3991 and 20220517T195312 f3201 — and no other answer changed anywhere.
`SDS_NO_SPLIT_NEAR_LARGER=1` turns it off.

> **Superseded in part (29 Oct 2026).** "Every one the record's" holds for f5906 alone: f7435, f3991 and f3201 are
> older replays, scored against `lastHitBy`, not the record (`.cache/debug/attr-rx28/join.txt` labels them so). And all
> three are answered ahead of the split since, by the two-hit launch's direction, for the same fighter ("A two-hit
> launch points the credited hitbox's way", above).

### Two hits the victim's freeze cannot show, and the attackers' freezes can — shipped

*21 Oct 2026, from two hits on one frame.* 20260729T160650 f1665: two Foxes Shined a third from either side, 9.45 —
one Shine at 0.89 and one fresh, 4.45 + 5.00, exactly the stale table's — and the knockbacks tie exactly (the
Shine's knockback is set, so it is the same from either), which the lower index wins, the record's. Open, because
the split was never asked: it asks only where the victim's freeze shows more than one hit, and here it does not —
two electric Shines freeze their victim 4 × 1.5 = 6, which one plain hit of 9 does too. *That corrects the
split section's reading of f1665 ("which Fox's staling is which decides it"): the staling was right.* The split
also turns down a frame where only two fresh attackers show two hits — a single hit of the whole is likelier, and a
split found one by coincidence. But each Fox's freeze says more than that it froze: an attacker freezes for the
damage it dealt (`Fighter_procCollResolve`, `x1914`), each Fox froze 4, and one hit of 9.45 would freeze its dealer
6, so neither dealt it alone.

**Built:** the split is asked, too, where two or more fighters froze afresh on the frame, unhurt, each for less
than one hit of the whole sum freezes the one who lands it. Measured (`SDS_EXPERIMENTS=split-attacker-freeze`,
`.cache/full-saf` against `.cache/full-snl`), every answer compared: three open hits answered, every one the
record's — f1665, 20220406T235819 f1342 and 20220620T184257 f6588 — and no other answer changed anywhere.
`SDS_NO_SPLIT_ATTACKER_FREEZE=1` turns it off.

### Projectiles among the split's sources — shipped

*23 Oct 2026, from the ledger's f4959 and f10193.* The split's candidates were the fighters who froze afresh or clanked,
read at their attack, and "Not split, and why" (above) says what that leaves out: an item or a projectile.
20260713T151014 f4959: a Falco's laser and a Fox's jab took a Jigglypuff together, 6.40, freezing her 4 where one hit
of 6 freezes 5; the trade rule gave it to the Fox, whose jab deals 4 at most, and the record names the Falco — the
laser's knockback, set by its weight-set 5, 24.1 on her, against the jab's 21.4 (its 4, growth 100, at 6.40%).
20260722T104617 f10193: a Falco's down-throw shot and a Sheik's needle on a Luigi, 1.82 and 3.00, the freeze 6 — the
needle's whole 3 freezing 4, times the credited shot's electric 1.5 — and the shot the larger knockback by its base 30.

**What a projectile is, as a source.** Its hit is a hitbox like any, logged with the fighters' (`ftColl_80077C60`), so
it sums into the frame's damage, its whole damage counts in the freeze, and its knockback competes for the credit
(`ftColl_8007A06C`). Its damage is its hitbox's as made, staled then — an item takes its owner's attack and is staled
by it as it spawns (`it_8027B070`, `it_80272460`; `projectileBase`, `factorAt`) — and its knockback its hitbox's,
read off the disc: Falco's and Fox's lasers, `PlFc.dat` and `PlFx.dat` article 0, a Blaster shot (state 0) and a
throw's (state 1) — Falco's 3 at weight-set 5 and growth 100, and 2 at base 30 and growth 100, electric; Fox's with no
knockback at all (`scripts/read-reflection-data.mjs`) — and Sheik's thrown needle, `PlSk.dat` article 0,
description 0: 3, growth 34, base 24, slash (`scripts/read-item-scripts.mjs`, which prints an item hitbox's weight-set
and element since). A spent projectile is a source where the game says it landed: a laser vanishing with its beam on the
victim (`inLaserBeam`), a needle bouncing within `NEEDLE_HIT_RADIUS` of their feet, and its owner's
`lastAttackLanded` turning to its move on the frame (2e, "A shot as the second of two hits on one frame"). A throw's
shot fired and landed on the frame never reaches the item list: its Blaster beside the victim on a frame the throw fires
(`throwFiresNow`), staled by the throw before its first push. *(Read since, 29 Oct 2026: a laser's hit destroys it
only where it deals 1 or more, so a shot dealing under 1 stays listed and does not vanish — 2e, "A shot and another
fighter's hit on a thrown fighter".)*

> **Superseded in part** (29 Oct 2026; "A needle that lands vanishes two times in three", below): a needle that lands
> bounces only one time in three (`it_2725_Logic109_DmgDealt`, `it/kinds/itseakneedlethrown.c` at 79b13a3) and is
> destroyed on its hit the other two, and its owner's `lastAttackLanded` standing at its move is no sign it missed
> (`ftColl_800763C0`). So the split reads a needle gone on the frame within `NEEDLE_HIT_RADIUS` of the victim's feet on
> the frame before, its own lifetime not run out, as well as one bounced, and its owner's value standing at the
> needle's move as well as turning to it.

**Built:** those as sources in `resolveViaTwoSourceSplit` (`splitProjectileOptions`), and, where one is a source and
no candidate's one hit deals the whole sum, the split asked whatever the freeze says — two hits landed (*asked of
fighters' hits too since, 30 Oct 2026: `split-none-alone`, "The older replays' open hits, read", below*). Measured
(`SDS_EXPERIMENTS=split-projectiles`, `.cache/full-spc` against `.cache/full-ssnd`, beside the thrown body's tip and
Sheik's chain, each changed answer put to its change by re-running it under each alone, `.cache/debug/attribute.mjs`),
every answer compared: f4959 fixed and f10193 answered, and sixteen right answers moved to the split from the launch
rules, the trade rule and move timing — six over the scoreable replays, three over replays 1-600, seven over the older
ones — the same player each; nothing anywhere turned wrong or open. Made the default (`.cache/full-spcd`, identical
answer for answer); `SDS_NO_SPLIT_PROJECTILES=1` turns it off.

> **Not the game's in one respect, read since (28 Oct 2026; "Samus's missile among the split's sources", below).** These
> sources carry their unstaled figure as the knockback's `d` — a laser's or the needle's `projectileBase`, a throw's
> shot's 2 — where the game's is the whole number of the item's staled damage (`ftColl_80077C60`, `ft/ftcoll.c` at
> 79b13a3). A Falco Blaster shot's weight-set knockback and a Fox laser's none do not read `d`; a Falco throw's shot and
> a needle do. f4959 and f10193 stand either way, by the formula: the first is a Falco Blaster shot, and at f10193 the
> shot's base 30 keeps its knockback above the needle's on a Luigi at any percent, at a `d` of 1 or 2. Not changed; what
> it would move is not measured.

### A needle that lands vanishes two times in three — shipped

*29 Oct 2026, from the second set's open hits, read by the residue investigation of 28 Oct 2026.* 20261020T153405
f7261, f7270 and f7278: a Sheik's needles and a Peach's down aerial took the Peach's teammate, a Marth, together —
friendly fire, on in the replay's game start (slippi-js reads it as `friendlyFireEnabled`; the frame cache's settings
leave it out) — the needle's 2.97, 2.73 and 2.73 and the aerial's 3.00, 2.73 and 2.73: 5.97, 5.46 and 5.46, freezing
him 4, 3 and 3, the larger hit's whole 3, 2 and 2. The first needle was made at 0.99, before the push of the one that
had landed on him at f7255, the others at 0.91. Each was gone from the item list on its hit frame, under 10 units from
his feet where it last showed, on the frame before, and the record names the Sheik on all three: the needle's knockback
31.13, 32.22 and 33.23 at its unstaled 3, the aerial's 26.49, 28.08 and 29.58 (its box's 3, base 16, growth 50). These
are the frames as the investigation read them. All three were open. The split read a needle only where it bounced, and
only where its owner's `lastAttackLanded` turned to its move on the frame; here the needles vanished, and her value had
stood at 18 since f7255. Left with the Peach alone, the split had nothing to split, and at f7261 it would not have gone
on at all, his 4 being one hit of 5.97's freeze too.

**What the game does.** A needle that deals its hit is usually destroyed, not bounced. `it_2725_Logic109_DmgDealt`
(`it/kinds/itseakneedlethrown.c` at 79b13a3) puts it in its bounce state 4 only where `HSD_Randi(3) == 0`; otherwise it
returns true, and `OnGiveDamageThink`'s `processCallback` (`it/item.c`) destroys the item on true (`Item_8026A8EC`). Its
`Clanked`, `DmgReceived` and `HitShield` callbacks have the same one-in-three shape (all four re-read through `gh api`,
29 Oct 2026). Counted in the investigation's scratch walks (`.cache/debug/wf-needles-ref-walk.mjs`: a needle alone
within 15 units of a victim's body on the frame before, the truth its owner), a needle that landed bounced 195 times of
593 over the second set, 1,169 of 3,486 over the main collection's 1700-2999 and 593 of 1,745 over its 3600-4200 — 0.31
to 0.34 at reaches of 10, 15 and 20 units and from the feet, the decomp's one in three. And an owner's
`lastAttackLanded` standing at the needle's move is no sign the needle missed: `ftColl_800763C0` (`ft/ft_0763.c`) writes
`x208C` only where `x2094` is empty or the fighter now hit, and leaves it as it was on a repeat of the move on that
fighter (re-read 29 Oct 2026; 2e, "A shot as the second of two hits on one frame"), so a Sheik whose last victim this is
shows nothing as her next needle lands on them.

**Built:** in `splitProjectileOptions`, two readings under one switch. A needle flying on the frame before — state 0,
the one state `SPLIT_PROJECTILE_BOXES` gives it a box in — and gone on the frame is a source where it was within
`NEEDLE_HIT_RADIUS` of the victim's feet on the frame before, unless its own lifetime ran out (below); and a needle
whose owner's `lastAttackLanded` stood at its move on both frames passes the owner's gate as one whose value turned
does, a bounced needle too. Its damage, box and staling, and every later test of the split, are as "Projectiles among
the split's sources" built them.

**Counted before it was built** (scratch, not the harness: copies of the resolver with the change,
`.cache/debug/wf-needles-ra.mjs`, `wf-needles-ref-ra.mjs` and `wf-needles-cost-ra.mjs`, and the walk
`wf-needles-cost-walk.mjs`, blinded as each harness blinds): every hit the harnesses ask in every Sheik and Zelda game
of both scored sets and of the older replays at walk indices 0-1700, 3600-3900 and 4500-4800 — there the current rules
re-run only where the copy's answer differed from the answer file — resolved under both. Six open hits answered, the
truth's each: the three above, 20221212T161453 f11439 and f11444, and 20221228T171836 f4539; eleven right answers moved
to the split from the launch rule and the contested signature, the same player each; nothing turned wrong or open. The
two halves are separate readings: each alone leaves the three open; f11444, a bounced needle, is answered by the
standing record alone, and f4539 by the vanished needle alone.

**Changed by the review of 29 Oct 2026.** A flying needle also leaves the list by its own lifetime:
`itSeakneedlethrown_UnkMotion0_Anim` returns `it_80273130`'s verdict, true once `xD44_lifeTimer` has counted down to 0
(`it/it_2725.c`), and `Item_80269528`, the item's animation step, set up at process priority 1, runs it and destroys the
needle on true, before the procs at 13 the decomp names the item's and the fighters' hit collision (`Item_80269C5C`,
`Fighter_procAttackColl`; `it/item.c` and `ft/fighter.c` at 79b13a3, re-read 29 Oct 2026). With the standing record
admitted, nothing on the frame said such a needle landed, so a vanished needle last showing
`ITEM_NATURAL_EXPIRY_THRESHOLD` or less is refused, as `resolveViaItem` refuses every such item (2d, "An item expires
from a timer of 1, not 2"). The guard came after the measurement below. It can only take a source away: the review's
reading of 20261020T153405 found every one of the 14 flying needles that left the list there showing a timer above 1,
the three above among them; whether it takes away any other answer measured below was not read then, and the defaults
with it (`.cache/full-rxd` against `.cache/full-rx28`, every answer compared) changed no answer anywhere.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each alone
(`.cache/debug/attr-rx28/join.txt`): seven open hits answered, the truth's each — the three above over the second set,
and over the older replays f11439, f11444, f4539 and 20220702T202037 f12018 — and thirteen right answers moved to the
split, the same player each: eleven from the launch rule, 20220630T001713 f5863 from the contested signature and
20221123T153940 f7058 from move timing; five over the main collection's scoreable replays, one over the second set
(20261009T161631 f53), seven over the older replays. f12018, f7058 and 20220614T170529 f4267 are in games the scratch
walks had not reached (walk indices 4853, 5354 and 4468). Among the moved is 20250424T205619 f11852, a needle's 2.73
and a Fox down aerial's 3.00 (2e, "The freeze on a two-hit frame"), its needle vanished with its owner's record
standing, as the investigation's walks read it. And with Samus's missile a source too (`split-missile`),
20221214T230452 f9460, open, was answered, which neither answers alone. Nothing anywhere turned wrong or open.
`SDS_NO_SPLIT_VANISHED_NEEDLE=1` turns it off.

**Not read, or not covered.** The harness has measured the two halves only together, behind one switch. With the
standing half, nothing on the frame says this needle landed on this victim: a needle that vanished on another fighter,
a shield or a clank can be a source, and only the split's exact sum, freeze and knockback tests stand between it and an
answer — nothing here asks, as `needleOnBody` asks of a needle it reads off a body, whether another fighter hurt on the
frame had it within `NEEDLE_HIT_RADIUS` of their feet. A vanished needle is read from the victim's feet on the frame
before, not swept over the frame nor against the body, so one more than 15 units from the feet then is not read, a
needle that vanished on a head among them; nor is one made on the frame it lands, which the frame before does not
list. Its knockback is the split's at the needle's unstaled 3, where the missile source (`split-missile`) reads an
item's hit at its staled figure truncated — 2 at these three, which gives 30.93, 31.80 and 32.61, computed on 29 Oct
2026 from the percent the figures above imply, not re-read: the credit stands either way here, and which d a needle's
hit takes was not read off any needle's launch. *Read since (29 Oct 2026; 2d, "A needle its victim's launch rules
out"): the whole number of its staled damage, over 2,323 needle launches of the main collection's 1700-2999 and 405 of
the second set; the split's 3 is not the game's, unchanged.* A held victim's split (`split-held`) reads the same sources, and that
pair was measured only inside the all-on arm, where every changed answer was reproduced by one setting alone or by one
of the five pairs re-run, this pair not among them. It answers neither 20220506T223053 f261 nor 20220629T232706 f398
(2d, "Sheik's needles from the body, by the game's record"); neither changed in the arm. *f261 answered since, by another rule (29 Oct 2026; 2d, "A needle its victim's launch rules out"), and f398 (29 Oct
2026; 2d, "A PK Fire pillar's figure, by its own clock"), the landed signature naming the Sheik once the pillar's clock
took the PK Fire off exact damage.*

### A bomb among the split's sources — shipped

*24 Oct 2026, from the second set.* Two teammates hit by two things on one frame, one of them their own side's bomb:

- 20261014T152413 f4340: a Marth's Dolphin Slash on its frame 10, 7 at 0.92, **6.44**, and a Young Link's thrown bomb
  going off on contact, its contact hitbox's **2.00**, on the Young Link's teammate, a Jigglypuff: 8.44, freezing her 5 —
  the larger hit's whole 6 — the bomb's knockback 57.2 on her against the Marth's 48.6 (its 7, growth 90, base 20), the
  record naming the Young Link.
- 20261014T164003 f5967: a Jigglypuff's down aerial hit a Young Link's dropped bomb on f5964 and froze it — its position
  and its timer stood still from then, its velocity set to (0.429, 0.600) — hit it again on f5967, and on that frame hit
  his teammate, a Sheik, as the frozen bomb's contact did: the aerial's **2**, at 1, and the thrown-item formula at the
  speed the aerial gave the bomb, 2 + 3 × 0.738 − 0.4 = **3.81**; 5.81, freezing her 4, the bomb's knockback the larger,
  the record naming the Young Link.

The game says the bomb landed: its owner's `lastAttackLanded` turned to 1, the thrown item's move, on the frame (CLAUDE.md,
"`lastAttackLanded` moves on a landing"). Counted (`.cache/debug/bomb-split.mjs`, every Link and Young Link game of both
scored sets): a thrown or dropped bomb with that turn and the victim's damage one of its figures, 440 times exploding and
50 staying as it was, the record naming the bomb's owner on every one; with the damage none of its figures and another
fighter landing too, four exploding, three of them 27 to 72 units from the victim — the bomb's hit someone else's — and
f4340; and, the bomb staying as it was, twelve with the damage none of its figures, f5967 among them, and 20220602T193215
f4295: a Fox's Fire Fox, 14, and a Link bomb's 4.55 on a Donkey Kong, the record naming the Fox — the split's knockback
to decide it. **Built:** such a bomb a source for the
split (`splitProjectileOptions`), within its contact hitbox's reach of the victim's body swept over the frame, its
figures `bombDamages` unstaled, its knockback its hitbox's off the disc (`BOMB_SPLIT_BOXES`: a Link's contact 1, growth
30, base 60, and his explosion's 4 on its frame 0, growth 60, base 60; a Young Link's contact 2, growth 30, base 50; all
fire). Measured (`SDS_EXPERIMENTS=split-bombs`, `.cache/full-sbx` against `.cache/full-bhx`, both scored sets and the
older replays, every answer compared): f4340 and f5967 answered, and no other answer changed anywhere — f4295 among them,
which the two-hit launch rule answers first. Made the default, checked in `.cache/full-ptx`; `SDS_NO_SPLIT_BOMBS=1` turns
it off.

### Samus's missile among the split's sources — shipped

*28 Oct 2026, from the older replays' residue (the residue investigation); built and measured 29 Oct 2026.*
20230105T160607 f10589, scored against `lastHitBy`: a Mario's grounded cape, 10 at 0.90000004, **9.000000**, and a
Samus's super missile, 12 at 0.79999995, **9.599999**, on her own teammate, a Marth: 18.60, freezing him 6 — the larger
hit's whole 9, where one hit of 18 freezes 9. The missile's knockback at a `d` of 9 is 94.61 on him, the cape's 85.08
(its 10, growth 80, base 30), and the recorded launch, (−2.0070188, 2.0070188), is the missile's at a `d` of 9 to float
precision, not at 12 or 9.6; `lastHitBy` names the Samus. The contested signature gave it to the Mario, whose
`lastAttackLanded` alone turned on the frame, and the older residue's census had it in the item class
(`.cache/ledger-older-ptxd.txt`). The split could not reach it: a missile was no source.

**What the game does.** A missile lands with the one hitbox its flying state makes, and goes off: its damage-dealt
callback puts a homing missile, state 0, into state 2 and a super one, state 1, into state 3
(`it_2725_Logic52_DmgDealt` → `it_802B701C`, `it_802B70A0`; `it/kinds/itsamusmissile.c` at 79b13a3), whose
descriptions make no hitbox — so its hit shows on its own frame as 0 → 2 or 1 → 3, the change `ITEM_HIT_SIGNATURES`
and `MORE_ITEM_SIGNATURES` read. Its hitboxes, off the disc (`PlSs.dat` article 2, descriptions 0 and 1,
`scripts/read-item-scripts.mjs`, re-read 29 Oct 2026): 5, size 1.95, growth 20, base 24, angle 0; and 12, size 2.34,
growth 100, base 30, angle 361; both fire, neither weight-set. An item's hitbox is staled as it is made
(`it_80272460`, `it/itcoll.c`, through `ft_80089228`), so its damage is its figure at its owner's factor when it
spawned (`samusProjectileDamage`, `factorAt`); and its knockback's `d` is that staled figure's whole number, not the
unstaled whole a fighter's hit carries: `ftColl_80077C60` (`ft/ftcoll.c`) logs an item's hit at `(size_t) raw_dmg`,
`raw_dmg` the hitbox's `damage` (`it_8026B1D4`), and `ftColl_8007A06C` passes that to `ftColl_80079AB0` as `d` —
unhalved on a held fighter, whose percent takes the halved figure. And its owner's `lastAttackLanded` can stand as it
lands: `ftColl_800763C0` (`ft/ft_0763.c`) leaves `x208C` as it was on a repeat of the same move, and unwritten where
the owner's last victim (`x2094`) is another fighter (CLAUDE.md, "`lastAttackLanded` moves on a landing"). At f10589
the Samus's had stood at 19, her side special, since her missile before hit a Bowser on f10534, still tumbling; the
replay cannot say which cause held.

**Counted before it was built**, in scratch by the residue investigation — copies of the resolver with the change
(`.cache/debug/wf-f10589-ra.mjs`, `wf-f10589-cost-ra.mjs`) and the walks `wf-f10589-walk.mjs`, `wf-f10589-ref-walk.mjs`
and `wf-f10589-cost-walk.mjs`, not the harness. Over the 913 hurt victims on frames a Samus missile exploded, in the 245
Samus games read of the main collection and the second set, blinded as the harness blinds, three answers changed: f10589
wrong → right; 20220609T165538 f4462 open → right, a Captain Falcon's 8 and the missile's 12 on the Samus's teammate,
20.00, freezing 7; and 20260708T180539 f578 right → right, the same player, from the launch rule to the split. Nothing
turned wrong or open. An earlier walk over 825 hits — by the investigation's account the super missile's 1 → 3 alone;
its script was rewritten for both kinds after it ran — changed f10589's and f4462's answers alone, with the
`lastAttackLanded` gate and without it; and with the unstaled 12 or 5 as `d` instead, no split answer of the 913
differed. Both harnesses' hit loops over the Samus games each scores (44,180 hits) found the same three, the missile an
option on six hits and three of those open either way — 20221214T230452 f9460, 20230105T160212 f8660 and 20230110T202014
f10026, the last an option for the victim's teammate Samus where `lastHitBy` names a Sheik, open only because the Sheik
did not freeze. And the `d`: of the 764 hits a missile's staled figure dealt alone, its owner the truth and the victim
freezing afresh, the 363 whose staled whole number is not the unstaled 5 or 12 fit the launch's magnitude (straight or
× 0.95, at the whole percent before plus the damage) at `d` = that whole number alone on 342, at the unstaled whole or
the staled float alone on none, and at none of the three on 20.

**Built:** a missile exploding on the frame, 0 → 2 or 1 → 3, a source for the split (`splitProjectileOptions`): its path
over the frame within the bombs' reach of the victim's body, its own size in the bomb contact's place
(`MISSILE_HITBOX_RADII`); its spawn its owner's; its owner's `lastAttackLanded` the missile's move after the frame,
turned or standing — the other sources' gate, a turn on the frame, would not answer f10589; its option its figure at the
owner's factor at its spawn, its knockback its hitbox's off the disc (`MISSILE_SPLIT_BOXES`) at `d` = the option's whole
number. The review of 29 Oct 2026 changed nothing in it: it re-read the disc and the decomp at 79b13a3, matched the
comment's scratch figures against the walks' outputs, and found f10589 and f4462 given the same answer, spawn, factor
and `lastAttackLanded` under this reading alone and with all 28 switches on — `bomb-pick`'s changes to Samus's stale
table do not move the missile's factor there.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (29 Oct 2026;
`.cache/full-rx28` against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run
under each alone (`.cache/debug/attr-rx28/join.txt`): f10589 fixed over replays 600-1700 and f4462 answered over
3000-5356, each for the Samus `lastHitBy` names; f578's right answer moved from the launch rule to the split over the
scoreable replays, the same player — a homing missile, 0 → 2, on its owner's teammate, beside the other side's Samus,
whom both answers name; and f9460, over replays 1-600, answered for `lastHitBy`'s Samus only with a needle read vanished
beside her missile (`split-vanished-needle`). f9460's frames, read on that one replay (the review of 29 Oct 2026): a Fox
at 0% took 14.19 and froze 6 as the Samus's super missile went 1 → 3 at 15.5 above his feet, her `lastAttackLanded`
turning 17 → 19, and a Sheik's needle, flying 9.55 from his feet the frame before, was gone, hers turning 16 → 18; his
launch's knockback, 62.7576, is the missile's at a `d` of 11 (63.89 at 12). f8660 and f10026 stay open
(`.cache/answers-older-rx28`). No other changed answer needs it — the twenty others the pair with
`split-vanished-needle` reproduces, that switch reproduces alone — and nothing anywhere turned wrong or open.
`SDS_NO_SPLIT_MISSILE=1` turns it off.

**Not read, or not covered.** The gate does little: it asks only that the owner's `lastAttackLanded` read the missile's
move after the frame, so a missile that landed while her last victim was another fighter and her last landed move
another fails it; how often is not counted. An explosion is not by itself a landing: a missile goes off too as its life
timer runs out (`it_802B63F8`; its `xD44_lifeTimer` is the replay's `expirationTimer`, `Recording/SendItemInfo.s` in
slippi-ssbm-asm at 3948055), on meeting the stage (`it_8026E71C`, `it/itgroundcoll.c`), on a clank or a shield
(`it_2725_Logic52_Clanked`, `_HitShield`), and once its owner's missile count (`ftSs_SpecialS_8012A068`, raised by one a
missile in `ftSs_SpecialS_8012A074`, `ft/kinds/ftSamus/ftsamusspecialn.c` at 79b13a3) stands two or more past the one it
spawned at (`isSamusmissile_MotionAnim` runs the damage-dealt callback then); and the source tells none of these from a
hit but by the reach and the gate. A timer's explosion could be read off that field, as a needle's expiry now is, which
is not done, and how often one goes off beside a hurt victim is not counted. The reach is the lasers' and bombs'
generous body allowance (`LASER_REACH`, the line from the feet to 14 above), not the missile's hitbox on its bone. The
option entered the split on six hits of 44,180, and f10026 offers it for a player who is not the truth, kept open only
by the Sheik's missing freeze: a later widening of the split's candidates is to be netted with it in view. The source
asks nothing of its victim's state, so beside `split-held` and `split-thrown` it reaches a held or thrown victim, halved
there as an item's hit is and its `d` not. No walk before the merge let the split see a held victim (the review of 29
Oct 2026), nor, by their run lines, a thrown one (`split-thrown` an experiment then); every changed answer of the all-on
arm is reproduced by one setting alone or by one of five pairs, none of them this with `split-held` or `split-thrown`
(`join.txt`), so neither pair is measured apart — and an answer `split-held` alone would give that the missile takes
away would not show there. And the split's other projectile sources carry their unstaled figure as `d`
(`projectileBase`, a throw's shot's 2, a bomb's `bombDamages` figure), which this reading says is not the game's; what
changing them would move is not measured ("Projectiles among the split's sources", above).

### Three hits on one frame: two Fox shots beside a down aerial — read, not built

*24 Oct 2026, from the second set's twoHits class.* 20261008T114756 f11344: a Fox up-throwing a Falco fired two shots
(#90, #91), and on f11344 both vanished on the Falco as his teammate Jigglypuff's down aerial landed on him, her
`lastAttackLanded` turning to 17 and her freezing 3 afresh. The Falco took 5.64 and froze 3: the aerial's **2**, at 1,
and the two shots' **1.82** each, 2 at the up throw's 0.91 — the largest whole damage 2 freezing 3, the credited hit not
electric (a throw shot is, 2d's "A throw's shots are electric", and would make it 4). The record names the Jigglypuff:
a Fox shot has no knockback at all (2d), so the aerial's is the larger. The item rule gave it to the Fox. The split does
not reach it twice over: it models two hits, and here are three; and it reads a shot only where its owner's
`lastAttackLanded` turns to the shot's move on the frame, and the Fox's stood at 55, the up throw's, from the throw's
earlier landing — a repeat leaves it as it was (CLAUDE.md, "`lastAttackLanded` moves on a landing").

**A shorter rule, measured and rejected.** That a Fox shot, with no knockback, never takes the credit from another hit
on its frame: counted (`.cache/debug/fox-shot-credit.mjs`, every replay of both sets, a Fox shot vanishing with its
beam on a victim who froze afresh, against `.cache/full-ptxd`'s answers), with another fighter frozen afresh beside, the
record names the Fox on 67 and that fighter on 48 — and with the victim in a damage state the frame before, so that the
freeze is no attack of the victim's own, the Fox on 31 and the other on 12. Most of those Fox's are the Fox's own throw
on the frame, a thrown victim freezing 7 for 1.82, his throw beside his shot. Which hit froze the victim has to be read;
the shot's zero knockback alone does not say it. Not built: a split of three hits, an owner's several shots summed as
one source with one shot's whole damage in the freeze, is the lead, and f11344 is the only hit it is known to reach.

> **Superseded (28 Oct 2026, the residue investigation).** The three-hit split is not needed. A Fox shot has no
> knockback, so it never wins the credit against a hit with any (`ftColl_8007A06C`'s strict largest), and it freezes
> nobody (the victim's freeze is set only under `kb_applied`, `Fighter_procCollResolve`, `ft/fighter.c` at 79b13a3):
> a victim who froze afresh with only an owner's Fox shots on them was frozen, and credited, by someone else. The rejected
> shorter rule's 67 Fox-named cases were mostly the Fox's own throw or hit beside his shot. With the item rule standing
> aside where the only things that reached a freshly frozen victim are the credited owner's Fox shots, the owner has no
> hit of his own that could have frozen them, the victim no landing of their own, and another fighter is shown landing,
> the two-hit launch answers f11344 for the record's Jigglypuff: the launch's x is the aerial's angle-30 box (1.2473 ×
> cos 30 = 1.0802), its y the up throw's launch decayed (2.6851 less 0.051), and the shots add nothing. The split, built
> in scratch with the shots summed, reached nothing anywhere it was checked. Shipped as
> `laser-stand-aside` (2e, "The item rule stands aside for a Fox's shots alone").

### The item rule stands aside for a Fox's shots alone — shipped

*28-29 Oct 2026, the residue investigation of 28 Oct 2026, on the hit read in "Three hits on one frame" (above).*
20261008T114756 f11344 again, its figures read off the replay, the disc and the decomp at 79b13a3 in scratch
(`.cache/debug/wf-f11344-figures.mjs` and `-launch.mjs`, and the refuter's `-ref-figures.mjs`). The Fox's up throw let
the Falco go on f11334 (+2.00, the Fox's `lastAttackLanded` turning to 55, the up throw) into DamageFlyTop, and fired
#90 on f11342 and #91 on f11343; on f11344 both left the item list with their beams on the Falco as the Jigglypuff's
down aerial landed on him, its counter 16 → 17, inside its 17-18 window, her `lastAttackLanded` 14 → 17 and her freeze
3 afresh, unhurt, the Fox unfrozen and still in his up throw. 5.64 is the aerial's 2 at 1 (her queue held no down
aerial) and each shot's 2 × 0.91, the up throw's factor at its spawn. The launch says which hit was credited: `attackX`
1.0802 is the aerial's angle-30 hitbox (two of its four boxes are 2 at 30, growth 100, base 10, the other two 2 at 270,
growth 100, base 20, `src/data/framedata-disc.json`) at 43.64% — the whole percent before, 38, plus the frame's 5.64
(`ftColl_80079AB0`) — on the Falco's weight 80, speed 1.2473 × cos 30; and `attackY` 2.6341 is f11343's 2.6851 less
0.051, what was left of the up throw's launch ten frames on, combined a component at a time (2c, "What the game does to
a launch after the formula"). The shots add nothing to it.

**Why the item rule took it.** It credits the owner of what vanished on the victim wherever the damage fits under what
those items could deal, and its cap counts a throw shot at the Blaster's 3 (`ITEM_MAX_DAMAGE`), the shot's own
2 × factor not read there: two shots admit 6 × 1.15, and 5.64 fits. The same shape with one shot, 20250416T204251
f2485 — the aerial's 2 and one up-throw shot's 1.82, 3.82, freezing 3, the record naming the Jigglypuff — is over one
shot's 3.46, and the two-hit launch answers it right (the refuter's reading, scratch). Nothing in the rule asked whether
the shots could have frozen the victim or taken the credit.

**What the game does: neither.** A Fox shot has no knockback — both states of `PlFx.dat` article 0, growth, weight-set
and base 0 (`scripts/read-reflection-data.mjs`; 2d's "A Fox laser freezes nobody — and one on the release frame",
measured over 21,727 lone hits). Each item hit is its own `dmg_log0` entry (`ftColl_80077C60`, `ft/ftcoll.c`), weighed
alone by `ftColl_8007A06C`, which credits the strictly largest knockback, starting from −1; and
`Fighter_procCollResolve` (`ft/fighter.c`) takes the victim's freeze from `x183C_applied` only inside `if (kb_applied)`
— all read off the decomp at 79b13a3. So a victim who froze afresh with nothing but one owner's Fox shots on him was
frozen, and credited, by another hit.

**Built:** `resolveViaItem` answers nothing, and the rules after it are asked, where the victim froze afresh, every item
of the credited owner's that reached him is a Fox laser, and the frame shows the other hit: the owner did not freeze
afresh (a hit of his own freezes him, `x1914`) and is not throwing the victim; the victim was in no attack and his
`lastAttackLanded` stood (no landing of his own); and a player other than the owner and the victim, or that player's
Nana, froze afresh, unhurt, his `lastAttackLanded` turning (`ftColl_800763C0`; CLAUDE.md, "`lastAttackLanded` moves on
a landing"). Three of the four come from the decomp's paths, the throw guard from the 67 Fox-named hits that sank the
shorter rule (above), most of them the Fox's throw beside his shot. None was fitted to the answers: standing aside on
the bare "only Fox lasers reached a freshly frozen victim" moves the same outcomes over the 399 answers counted below,
and moves 20220503T002817 f8872 besides, from the item rule to the contested signature, the same player, its victim's
freeze his own landing. On f11344 the two-hit launch then answers the Jigglypuff: the freeze, 3, is under the 4 one hit
of 5.64 gives, and only her angle-30 hitbox fits the launch (the investigators' and the refuter's reading, scratch).
The split is not reached, and the three-hit split recorded above as the lead was not needed. Built in the
investigators' copy (an owner's shots summed as one source, a repeat of the shot's move taken as a landing) and run
beside the stand-aside, by their account of the switches set, over the three ledgers' 34 residue hits
(`.cache/debug/wf-f11344-residue.mjs`) and the second set's Fox and Falco laser frames (`-walk.mjs`), it changed
nothing the stand-aside did not: f11344 alone moved, by the two-hit launch. It is not built.

**Counted first, in scratch** (the residue investigation of 28 Oct 2026, through patched copies of the resolver —
`.cache/debug/wf-f11344-rb.mjs`, `-ref-ra.mjs` and `-cost-ra.mjs` — not the harness). Every kept item answer naming a
Fox, re-run blinded — 185 in `.cache/answers-ptxd`, 26 in `answers-new-ptxd` and 188 in `answers-older-ptxd`, 399 —
changed on f11344 alone under the guards as first built, off the players alone (`-ref-walk.mjs`; a looser form moved
f8872's method too, `-walk2.mjs`); so did every hit of the second set on a frame where a Fox or Falco laser vanished,
2,568 in its 202 games with a Fox or a Falco, with the split on as well by the investigators' account (`-walk.mjs`);
and every game where the frame's shape appears, among the 936 scoreable Fox games of both sets and the 1,060 of replays
0-1699, re-run whole in the harness's order and masking, with 113 of 3000-5361 screened, those whose kept answers had
the item rule naming a Fox (`-cost-walk.mjs`): it fired once, on f11344, and no other answer or method changed. On all
37 scoreable frames of that shape with an answer the record named someone other than the laser's owner, and
`lastHitBy` did on all 29 labelled older ones — a count of the frame's shape, whose prefilter does not test that a
laser reached the victim (`-cost-shape.mjs`; the tally is the cost check's report, its output not kept).

**The review of 29 Oct 2026** found the other-landing test reading the players' posts alone, as every scratch copy had:
a Nana's landing — her own freeze (`x1914`) and her own `x208C`, which `ftColl_800763C0` writes to the attacking
fighter's struct (`ft/ft_0763.c` at 79b13a3), both in her own post-frame, which the frame cache keeps among its
followers — could not meet it, and kept the Fox where the rule means to stand aside. The test reads a Nana's post too
since. No frame is known where that matters: of the 399 answers, two had a victim frozen afresh with only Fox lasers
reaching him (`.cache/debug/wf-f11344-ref-walk-*.txt`), f11344, whose lander is a player, and f8872, whose victim's own
landing holds the rule whoever else landed; the cost walk's prefilter read the players alone, so a frame where a Nana
alone landed was not looked for there; the defaults with it (`.cache/full-rxd` against `.cache/full-rx28`, every answer
compared) changed no answer anywhere.

**Measured** with the residue investigation's other readings, all on together (arm rx28 against shtx:
`.cache/full-rx28`, `.cache/full-new-rx28` and `.cache/precision-*-rx28.txt` against their shtx files), every changed
answer re-run under each reading alone (`.cache/debug/attr-rx28/join.txt`): f11344 fixed, the second set's item rule's
one error in shtx, P3 by the item rule to P1 by the two-hit launch, the record's. Of the 768 answers the arm changed it
is the one this reading gives alone, and under it alone no other of the 768 moved; nothing anywhere turned wrong or
open. The arm, like every scratch copy, read the other landing off the players alone; the review's Nana reading came
after it. `SDS_NO_LASER_STAND_ASIDE=1` turns it off.

**Not checked.** A reflected Fox laser is taken to keep its zero knockback: `itFoxLaser_Logic94_Reflected` only turns
it and resets its beam, and `Item_80269F14` then re-makes each live hitbox's damage alone (`it_80272460`,
`it/itcoll.c`), its growth, weight-set and base as made (`it/kinds/itfoxlaser.c`, `it/item.c` at 79b13a3) — read off
the decomp, not on a replay. A frame where the hit beside the Fox's shots is another fighter's item, not his own
landing, was not looked for: the test asks for a fighter frozen afresh by a landing of his own. The item rule's cap
still counts a throw shot at the Blaster's 3. And the reading reaches one hit: over every population walked it changes
f11344 alone, a narrow repair of the item rule, not a class of errors.

### A shot and another fighter's hit on a thrown fighter: the larger knockback credited — shipped

*28-29 Oct 2026, from the second set's broken hits.* 20261019T192129 f5593: a Fox down-throwing a Jigglypuff, his
counter at 23.0 and his `lastAttackLanded` turning 0 → 56, and her teammate Fox in his down aerial at its counter 5.0,
12.96 units off, freezing 3 afresh and unhurt, his own turning 15 → 17. The Jigglypuff took **2.50** (85.0790634 →
87.5790634) and froze 3; the record names the aerial's Fox, and the item-owner rule gave the thrower. Read off the
replay, the disc and the decomp at 79b13a3 by the residue investigation of 28 Oct 2026, and reproduced by its refuter:
two hits, each halved. The down throw's frame-23 shot — `PlFx.dat` article 0's state 1: 2, growth 0, base 0,
weight-set 0, electric (`scripts/read-reflection-data.mjs`) — landed as it fired: its spawn id, #33, never shows in the
item list, which goes from the Blaster, #32, to the next shot, #34, on f5597. It dealt 1.00: `ftColl_80077C60`
(`ft/ftcoll.c`) halves an item's hit, by `ftCommonData` `x128`, 0.5, on a fighter whose `victim_gobj` is set and
`x221B_b5` clear, with no test of whose item it is, where the fighter paths (`inlineB3`, `ftColl_800765F0`) exempt
the holder's own hitboxes. The aerial dealt its 3 on its window 5-6 at a factor of 1, halved, 1.50 — the 2 beside it
on that window does not fit. Her freeze is the larger hit's, its whole damage 1 freezing 3, so the credited hit is not
electric (an electric one would freeze 4, `ftCommon_CalcHitlag`), and a Fox shot has no knockback to take the credit
with (`ftColl_8007A06C`, the strict largest). The other freezes fit: the aerial's Fox froze 3 for the 1.50 he dealt
(`x1914`; the unhalved 3 freezes 4, though the aerial's 2 unhalved would freeze 3 as well, so his freeze alone shows
neither the halving nor the hitbox), the throwing Fox 3, the holder's. And the next two hits bear it out: on f5597 the
throw's frame-25 shot alone dealt 0.91, 2 × 0.91 halved, the record naming the thrower — his shot halved on his own
thrown fighter — and on f5598 the aerial dealt the thrower 1.82, 2 × 0.91, its 17 in its Fox's table from f5593.

**Why the rules missed it.** `resolveViaItemOwnerSignature` reads an owner's `lastAttackLanded` turning with him
unhurt and his item beside the victim — the Blaster, under a unit from her, its cap of 3 above the 2.50 — and both
held: the shot did land. But it took the item's hit for the frame's only one. Standing it aside would not have helped
(asked of the frame in scratch by the residue investigation): the thrown branch's pairing then named the thrower again,
move timing passed over because his record had turned to a throw (`throwJustLanded` reads the shot's 56 as the throw
landing), and the two-source split, the rule that sums both hits, is not asked on that branch and turned a thrown
victim away besides. Nor could the victim's freeze show two hits, which `resolveViaItemSignature`'s deferral keys on
("The item signature on a two-hit frame", below): one hit of 2.50 freezes 3, as these two do, the larger's whole
damage 1.

**Counted before it was built** — scratch, the residue investigation's, not the harness's. Over the record-bearing
replays with a fighter whose item the rule caps (`.cache/debug/wf-f5593-walk.mjs`, against the record), the rule as it
stood named an owner on 3,941 hits, and another fighter frozen afresh unhurt, `lastAttackLanded` turning, within reach
of the victim showed on 4: the record names that fighter on three — f5593; 20260624T192409 f3312, a turnip beside a
Jigglypuff's back aerial; 20260722T104001 f4637, a Shine on a thrown Sheik — and the owner on one, 20261009T161631
f53, where the other fighter's dash attack landed on a third fighter. With the turn left out there are 36 such frames,
the owner the record's on 30: the turn carries the signal. The cost walk (`.cache/debug/wf-f5593-cost-walk.mjs`, over
copies of the resolver with and without each change, `.cache/debug/wf-f5593-cost-ra-*.mjs`) asked the rule of every
damage frame directly, masked — the 1,192 scoreable replays of the main collection it read (208,573 frames, an owner
named on 3,357), the second set's 250 (44,528; 532), the older replays 0-600 (586 replays; 97,616; 1,371) and the 8
older replays the rule answers on (1,618; 32) — and re-asked every hit of each replay where the other fighter showed,
in harness order. The other fighter showed on two frames of each scored set and on none of the older replays scanned,
and three of the four are answered by an earlier rule; with the split reading a thrown victim f5593 alone changed, to
the record's answer, and without it nothing did. About 3,346 older replays were not scanned. And earlier, in scratch
too, the split asked alone, outside the chain, of every hurt thrown victim (`.cache/debug/split-thrown.mjs`, the
scoreable replays and the second set, 24 Oct 2026, against the record) answered nine it had declined, every one the
record's, none wrong.

**Built, the two together.** Where the item-owner rule names one owner and another fighter shows a landing of their
own on the frame — frozen afresh unhurt (`connectedThisFrame`), their `lastAttackLanded` turned (`x208C`, written beside
a landing by `ftColl_800763C0`, `ft/ft_0763.c`), standing within the larger of `MOVE_HIT_FRAME_RADIUS` and their move's
reach in either frame's state — the two-hit launch and the two-source split are asked first, and the owner stands where
neither names anybody, as in `resolveViaItemSignature`'s deferral (`SDS_NO_ITEM_OWNER_DEFER=1` turns it off). It is
not the rule measured and rejected beside 20261008T114756 f11344 ("Three hits on one frame", above; 5ba7bb4), that a
Fox shot never takes the credit: the split's knockback comparison decides. And the split reads a thrown victim whose one
thrower is unhurt and whose throw does not let go on the frame, every hit halved but the thrower's own fighter hitboxes,
a shot halved whoever's it is — split-thrown, committed in c14454d as an experiment (`SDS_NO_SPLIT_THROWN=1` turns it
off). On f5593 it pairs the aerial's 1.50 with the shot's 1.00, read off the Blaster on a frame the throw fires
("Projectiles among the split's sources", above), freezing 3, the aerial the larger knockback. The review of 29 Oct
2026 found no defect in the deferral, nor in the split's gate for a thrown victim, which it read beside it; its one
note, taken here, is that the deferral's doing nothing without split-thrown is a measurement, not a consequence of the
code: on a thrown victim the split answers only by split-thrown's reading, and from the held branch, asked without a
holder, never; but the two-hit launch, asked first, has no such gate, and in the cost walk it answered one of the four
frames, f3312, which the item signature's own deferral answers earlier.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run under each alone and
five pairs (`.cache/debug/attr-rx28/join.txt`): f5593 fixed, P3 `item-owner` → P2 `two-source-split`, given by the two
together and by neither alone — the second set's broken 1,387 / 2 → **1,388 / 1** is that hit — and no other changed
answer came from either, split-thrown beside split-held giving nothing split-held does not give alone; nothing
anywhere turned wrong or open. Before, beside the shot timer, no answer had moved to or from the split
(`.cache/full-shtx` against `.cache/full-ptxd`).

**Read beside it: a laser that deals under 1 survives its hit** — the refuter's reading, off the decomp at 79b13a3 and
one shot, not counted. #34 landed on f5597, its firing frame, and stayed in the item list, its timer 34, 33, then 1 on
f5599, where #33, landing on f5593, never showed. `ftColl_80077C60` sets the item's `xC34_damageDealt` to the whole
number of the damage it dealt; `Item_8026A294` (`it/item.c`) runs the item's `dmg_dealt` only where that or `xC4C` is
not 0; and a Fox's or Falco's laser's `dmg_dealt` is `itFoxLaser_Logic94_Clanked` (`it/kinds/itfoxlaser.c`), which
returns true, so `processCallback` destroys it (the table in `it/it_3F2F.c`, its slots in `it/kinds/types.h`'s
order) — the rule a Samus bomb's touch under 1 shows (2d, the f777 note of 28 Oct 2026). #33's 1.00 is 1; #34's 0.91
is 0. A throw's shot on its own thrown fighter deals 2 × f × 0.5 = f, under 1 wherever the throw is staled at all;
unhalved, a 2 or a 3 is at least 1.10 at the deepest staling the table holds (0.55, `SLOT_VALUES` in
`src/staleMoves.mjs`). So "a shot that lands on the frame it is fired never reaches the item list" (2d, "A throw's
shot on the frame it is fired") and a laser vanishing as the sign it landed ("Projectiles among the split's sources",
above) hold for a hit of 1 or more; how often a shot under 1 lands is not counted.

**Not read.** The other fighter is read by their own record, so a repeat of one move, which leaves `lastAttackLanded`
as it was, and an `x2094` still holding an earlier victim (CLAUDE.md, "`lastAttackLanded` moves on a landing") can
hide them: of the 36 frames the walk found with the turn left out, the record names the other fighter on six — the
three above and 20250413T181935 f1181, 20260708T180539 f578 and 20260808T125936 f8213, whose other fighter's record
stood still — none of those three the rule's final answer. `connectedThisFrame` counts a Nana's fresh freeze, but the
record and the position read are the leader's, so a Nana landing alone is not read. Where the other fighter's hit
landed on somebody else (f53) the deferral relies on the two-hit rules declining, as they did there. Its answer goes
through the item-owner rule's own `allow()` at the call site, so an answer turned down there moves the chain on to the
throw-laser rule, not back to the owner — on no frame checked. And on a thrown victim `throwJustLanded` still passes
over move timing wherever the thrower's shot lands on the frame, the shot writing the throw's move into his
`lastAttackLanded`: on f5593 it is why the pairing would have named the thrower too. A neighbouring defect, not
measured.

### The freeze on a two-hit frame: the credited hit's element, the landed float's whole number — shipped

The two rules above ask first whether the victim's freeze shows more than one hit, and they
compared it only with one plain hit of the frame's damage. The game builds the freeze out of two
different hits (`Fighter_procCollResolve`, `ftColl_8007A06C`, `ftCommon_CalcHitlag`; ftcoll.c,
fighter.c and ftcommon.c read through gh api at 79b13a3): the damage is the largest hit's whole
damage (`x183C_applied`), and the multiplier — 1.5 for an electric hit, `x1A4` — is set from the
element of the hit it **credits**, the largest knockback. So an electric credited hit freezes the
victim longer than any plain hit of the frame's damage could, which the test never asked; and the
split took each split's freeze from its larger hit's element.

**What the freeze's damage is, measured** (`scripts/probe-freeze-truncation.mjs`, every scoreable
replay's one-hit frames: the record's attacker the only fighter freezing fresh, the victim not
crouching or held, the attacker's options at both stale factors): the float the hit lands — its
hitbox's damage times the stale factor, in float32 — truncated. A staled hit often lands a hair
under a whole number: a Fox back aerial at 0.79999995 lands 11.9999990, which the percent shows as
12.000000, and freezes 6, trunc 11's. Trunc of the attacker's exact float gives the freeze on
**126,349 of 126,815**; 463 of the rest froze two thirds of it (the crouch, below); 3 are not
understood. The rules read the frame's sum as `trunc(sum − 0.005)`: near a whole number that is
wrong on 28,162 of 64,892 — every fresh multiple of 3 — but always **short**, which a "fewer than
one hit" test can afford and a "longer than one" test cannot (against it, 31,772 frames looked
longer than one plain hit). The nearest whole number is wrong the other way, always long, on 45 of
the 88 that landed just under one.

> **Measured and dropped, so it is not retried:** the nearest whole number for the "fewer than one
> hit" test too — built first, on the reading that the old `trunc(sum − 0.005)` was an off-by-one,
> and caught by the launch rule's probe before any measurement. In the launch rule's test (`scripts/probe-two-hits.mjs --whole-fix`, its header) it admitted 170 more
> hits and the launch picked one candidate on 65 of them, two wrongly; 46 of the 65 were one staled
> hit just under the whole number, freezing as trunc of its exact float gives — one of the two
> wrong picks among them, a Falco down aerial's 8.9999990 — and the other a staled Peach back
> throw's. On the split (`--upper`) it asked 91 more hits and credited one more, the record's
> attacker, which the chain already answered.

**The crouch, measured in the same probe.** The freeze is cut to two thirds, after the electric
multiplier (2b), for the motion state the hit *resolves* in, Squat or SquatWait — and the frame
before does not always show it. Of victims crouching then, **380 of 2,360 froze in full** (219 of
1,301 from Squat, 161 of 1,059 from SquatWait), and all 162 in SquatRv, which the game does not
shorten for, froze in full; and the 463 above froze two thirds with no crouch in either frame, each
in a state the frame before that a crouch can begin from — standing, walking, landing, the end of
an attack, a getup, a tech, a roll. That fits a crouch begun or left on the hit's own frame, which
neither frame's post state shows: inferred, not checked. The rules still read the crouch off the
frame before, so a freeze test can be off by the crouch either way — a lead, not built. *Checked
and built since* (2b, "The crouch a hit resolves in"): the hit frame's inputs show the crouch, and
the rules read it there now.

**Built:** both rules also ask where the freeze is longer than any one plain hit of the sum —
uncrouched, at its nearest whole number — and is not what one electric hit of it gives at either
reading of the sum, crouched or not, where a candidate has an electric hitbox; the split takes
each split's freeze multiplier from the hit it credits, and truncates each split's larger hit at
its own float (it read `trunc(larger + 1e-6)`, which takes 11.9999990 for 12). The "fewer than one
hit" test keeps `trunc(sum − 0.005)`. `SDS_NO_TWO_HIT_FREEZE=1` turns it off.

**Probed first**, every scoreable replay, as built: the split (`scripts/probe-two-source-split.mjs`)
credits one fighter on **169 hits rather than 157, the record's attacker on 168 against 156** — on
every new one — two of the new ones answered wrongly by the chain today; the frames with an
electric-length freeze and no electric candidate number 34. The launch rule's test asks 12 more
hits, the launch fitting one candidate on 7, the record's attacker on all 7, and its wrong picks
stay the same ten.

**Measured** as `SDS_EXPERIMENTS=two-hit-freeze` (9 Oct 2026, at e8a40f8; `.cache/full-thf`,
`.cache/precision-*-thf.txt`), every answer compared (`scripts/diff-answers.mjs`, `.cache/answers-gl`
and `-thf`, `.cache/answers-older-gl` and `-thf`):

| | labelled | broken | flinchless |
|---|---|---|---|
| every scoreable replay | 197,397 / 39, 89 open → **197,399 / 37, 89 open** | unchanged | unchanged |
| replays 1-600 (`lastHitBy`) | 92,226 / 23, 61 open → **92,228 / 22, 60 open** | unchanged | — |
| older, past 600 (`lastHitBy`) | 523,017 / 149, 358 open → **523,023 / 146, 355 open** | — | — |

27 answers changed, **every one checked on its frames**: six errors fixed, all by the two-hit launch
rule, and four open hits answered, all by the split; none broken; seventeen the same player by
another method. 26 are an electric credited hit — a Fox's or a Falco's Shine, a Captain Falcon's
knee, a Ganondorf's down aerial, a Pikachu's down smash — landing with a second hit, the victim
freezing at the larger hit's whole damage times 1.5:

- **A Shine and another fighter's hit on one victim, the larger damage the other hit's.** A Captain
  Falcon's forward aerial (15.30) and a Fox's Shine (5.00) land on a Marth together, the Shine
  hitting the Falcon too: 20.30, froze 12 — 15's 8 times 1.5 (20260708T185639 f2350; move timing
  had named the Falcon). The same at 20260803T163756 f2436 (a Jigglypuff's forward aerial, 6.51,
  and the Shine's 5.00: froze 7, 6's 5 × 1.5), 20230106T171552 f7710 (a Sheik's forward aerial,
  10.40, and the Shine's 4.15: froze 9) and 20220423T221020 f4578 (a Luigi's 12.00 and a Falco's
  Shine, 7.52: froze 10); and at 20221219T205934 f5741, two Foxes trading neutral aerials while a
  third shines one of them: 13.55, froze 9, which only the neutral aerial's 9.00 and the Shine
  staled to 4.55 give. Errors all five, each split exact at the stale tables' factors. The sixth
  is the same with a Pikachu's down smash, 2.00, credited by knockback over a Ganondorf's up
  aerial, 11.16: froze 9, 11's 6 times 1.5, which the down smash's stronger hitbox (knockback 77
  against the up aerial's 57 or 69) gives and its weaker would not (20230112T024436 f7723).
- **A Ganondorf down aerial with a second hit**, freezing at the down aerial's whole damage times
  1.5: fresh, 22's 10, 15, open on a resting Jigglypuff twice (20230110T213643 f4180,
  20230114T210343 f437) and answered by the split now, and once with a Marth's 4.00, the same
  player by another method (20230112T025834 f847); staled to 18.26, 18's 9, 13, on the two
  victims of 20220310T001540 f475 — the first of the 1.01 ceiling's six losses (above) — right by
  move timing before and by the split now.
- **The credited hit's element in a split the old test already asked**: a Falco's Shine, 7.92,
  knockback 156, credited over a Jigglypuff's larger forward aerial, 8.52, knockback 132, on a
  Sheik — the freeze 8's 5 times 1.5, 7, where the old per-split check took the forward aerial's
  element and predicted 5, rejecting the only split (20221213T231144 f6509, open before).
- **The rest, each the same player by another method.** A Shine and damage no fighter froze for
  on eight: on six a Sheik in her neutral special's states (344, 348: `FtMoveId_SpecialN` by
  `src/data/move-ids.json`), on one a Sheik landing who had hit the victim three frames before,
  on one a Falco landing — so needles and a laser by the states and the arithmetic, not checked
  against the item data. A Shine and a Jigglypuff's
  neutral or forward aerial on three, and a Jigglypuff's up throw on one. A Captain Falcon's knee
  with a Sheik's up tilt (20260711T160438 f5156), and on a fighter a Sheik was throwing
  (20220422T224353 f4853).

The 27th is not electric: a split whose larger hit, a Mario's forward aerial, lands 15.0000, which
the frame's sum, carrying the percent's float noise, had put a hair under 15 — read as 14, a freeze
of 7 against the 8 observed (20230114T174707 f3286, open before).

The ledger: 143 → **141**, the two errors on the scoreable replays both from the third pass's
`guessIdle` (`.cache/ledger-full-thf.txt`). Made the default and re-measured with no switch set
(`.cache/full-thd`, `.cache/precision-0-600-thd.txt`, `.cache/answers-thd`): every list the same,
and all 303,712 answers.

> **Left by it, read since** (10 Oct 2026, the ledger's seventeen): three two-hit frames neither
> rule settles. On two the freeze fits one hit of the sum — 20250413T184933 f3803, a Fox's late
> neutral aerial's 9.00 and a Pikachu down smash's 1.68, the Pikachu credited, freezing 9 as one
> electric hit of 10 would, both attackers hurt on the frame; and 20250424T205619 f11852, a needle's
> 2.73 and a Fox down aerial's 3.00, freezing 4 as one hit of 5.73 would. No single move deals either
> sum, so only the damage says two hits. On the third, 20260708T175609 f3398 — a Pikachu down smash's
> 1.82 and a Fox's Shine, 5.00 — two of the Pikachu's boxes split the frame with the Shine, one
> outweighing it and one not, so the split credits two players; and the two-hit launch rule's 3%
> admits both speeds, 2.314 and the Shine's 2.262. The recorded vector, (2.28, 0.40), is the
> Pikachu's 170° box: the Shine launches flat. Not built.
>
> *Since* (10 Oct 2026): none of the three is open. 2c's launch read the way the game builds it answered
> f11852 and f3398, and 2e's damage on the frame the move is on f3803 — the Fox's frame holds only his 9,
> so the launch rule credits the Pikachu (`.cache/full-wdd`).
>
> *f11852 the split's since (29 Oct 2026; 2e, "A needle that lands vanishes two times in three", above): its needle
> vanished on the frame, its owner's record standing at 18 (read so in the investigation's scratch walks), and the
> split reads such a needle; the same player.*

### Transfer frames: the credit is the hit's, not the transfer's

> **Read since, not built** (21 Oct 2026): the ledger's open holder hit, 20260626T184639 f3906. A Fox's Shine hit a
> Peach mid-forward-throw (counter 13 to 14; it lets go on 15) and the Jigglypuff she threw: the Peach 4.90, freezing
> 6, the Shine's 5 at 0.98 and its electric 1.5; the Jigglypuff 7.45, freezing 4, the record naming the Fox. The
> forward throw's transfer is its slot-1 3 (`getHoldTransfer`). A halved Shine, 2.45, freezing 3 × 1.5 = 4 as the
> Marth example below has it, leaves 5.00 — no 3 staled makes it; an unhalved 4.90 and the transfer at 0.85, 2.55,
> make the sum but freeze 6 by the same reading. Neither is settled, and Peach's forward throw has a hitbox of its
> own on that frame or not (the throw class's 20260629T215640 f1374, "5 + 2 + 3") is not read.
>
> *Settled since* (23 Oct 2026; 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit"): it has —
> a 2 on frame 14, read off the disc — and 5.00 is that 2 and the transfer's 3. 7.45 is the Peach's 2, the Shine's 2.45
> and the 3; the freeze is the larger whole damage, 2, freezing 3, times 1.5 for the credited hit, the Shine, whose
> knockback (90) beat the Peach's 2 (79). f1374 is the same shape (that section). Answered since.

Phase 2's next item: the residue ledger's holder class, twelve hits on a held or thrown
fighter on the frame their holder was launched, which the transfer above had not fixed. Ten
of the twelve were answered *the holder* — by the release rule, exact damage, move timing,
the signature and the launch, each reading something the transfer leaves behind.

**What the transfer is, read in full** (`ftCo_800DE854`, `ftColl_8007891C`, and Slippi's
recording code for which field is which). It is not a hit. It puts the holder's slot-1
damage straight onto the held fighter (`Fighter_UnkTakeDamage_8006CC30`), outside the
frame's hit list, so it adds nothing to the freeze (`x183C_applied`) and does not move the
held fighter's record. It overwrites their knockback, angle, facing and element with the
slot-1 hitbox's. And it books the damage to the holder through `ftColl_8007891C`:
`plStale_UpdateStaleMovesFromFighter`, and `ftColl_80076444` → `ftColl_800763C0`, which
writes the holder's `x208C` — the field Slippi records as `lastAttackLanded` — with the
move they are in. So on a transfer frame the victim's launch is the holder's hitbox, the
holder appears to have landed their grab or throw, and the damage is a hit plus the holder's
figure. Every one of those reads as "the holder", and the credit is the hit's.

The replay agrees on each point:

- **The freeze is the hit's alone.** A Fox thrown by a Marth took 3.46 and froze 3: a Sheik
  hit worth 0.91 to the unhalved Marth, halved to 0.455, plus the throw's 3 — one hit of 3
  would freeze 4. A Fox held by a Peach took 7.40 and froze 3: a needle's 2.79, halved, plus
  the grab's 6. A Sheik thrown by a Marth took 5.00 and froze 4: a Shine's 2.00 halved, its
  electric half again, plus 3 (a freeze from the 3 would be 6).
- **The launch is the slot-1 hitbox's.** A Jigglypuff thrown by a Peach left at 2.415 units
  a frame at 45°; the throw's slot-1 hitbox (3, the Sakurai angle, 45° on an airborne victim
  — 8a) predicts 2.40, its release 3.29, and the Shine that hit her 2.69 at 0°.
- **The holder's `lastAttackLanded` moves to their grab (1) or throw (53-56)** on the frame,
  with nothing of theirs landing — on 444 of the 766 frames below.

**The branch, read in full** (`ftCo_8008EC90`). When the holder is launched, the held fighter
not hit is let go by `ftCo_800DCFD4`, with the slot-1 damage and the credit both the
holder's — the release, which `resolveViaGrabRelease` has always answered; hit for under 6,
or by the holder's own hitbox (`x221C_b0`), they take the transfer; hit for 6 or more by
anybody else, their own hit launches them and nothing is added.

**The population** (`scripts/probe-transfer-frames.mjs`, every scoreable replay): 766 hits on
a held or thrown fighter on the frame their holder — in the linked state, and holding by the
game's bit (8h) — was launched, the record naming an attacker. The **420** where the victim
was not hit — no fresh freeze, and for a held one no more than the grab's figure — are
credited to the holder, every one. Of the **346** where the victim was hit — 345 froze
fresh, and one Fox took 2.00 more than the grab's 2 with a new freeze that happened to equal
the old one counting down, 4 to 3 — 335 are credited to whoever the record names for the
holder's own damage, 10 to the holder, and one to somebody else. The ten: five holders
whose pummel landed as they were launched, the victim's damage exactly a staled pummel plus
the grab's figure; and five throws, three of them looked at, where the throw's release and
its own hitbox landed on the frame the thrower was hit — a Jigglypuff forward throw's 7 and
5, a Peach's 8 and 2 (the 2 also on a bystander), a Fox's 3 and 4 with a Shine's half on top
— the release having let go first, so nothing was transferred.

> **Superseded** (23 Oct 2026; 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit"): of the
> three, only the Jigglypuff's let go first, and it took a Sheik aerial's 8.28 unhalved besides. The Peach's forward
> throw lets go on frame 15 and the Fox's on 11, and each thrower was on 14 and 10: no release, and the transfer went
> on. The Peach's victim took her own 2, a Jigglypuff aerial's 10 halved and the 3 — 10.00, not 8 and 2; the Fox's
> his own 4, a Shine's 2.30 and the 3 — 9.30, not 3 and 4 and a half — transferred though the log's damage was 6.30,
> because the Fox's own hit was the credited one (`x221C_b0`).

**Two readings, from the damage.** Holder and held are in each other's hands, so whatever
launched the holder usually caught the victim too — the same hitbox, so the same damage at
the same staling, halved on the victim:

- **The same hitbox:** the victim's damage is half what the holder took, plus the transfer
  (a grab's exact figure, or a throw's 3 staled), or exactly half when that half is 6 or
  more. Then the credit is the striker's — whoever the resolver names for the holder's own
  damage. On the 346 this holds on **297, and names the record's attacker on all 297**.
- **The holder's own pummel:** a staled pummel, unhalved, plus the grab's exact figure.
  **5 of 5**, all the holder's.
- *A third since (30 Oct 2026; "The older replays' open hits, read", below):* the striker's share as any hitbox of
  its move out on the frame, halved, the rest the transfer exactly — holder and held stand apart, and one move's two
  hitboxes can catch one each (`strikerHitboxes`).

The chain had 14 of those 346 wrong and 4 open; the two readings put 11 of the 14 and 2 of the
4 right and leave the other 44 frames to the chain. `resolveViaTransferFrame`, straight after
the command-grab rule; the holder found by the bit where the replay carries it.
`SDS_NO_TRANSFER_FRAME=1` turns it off.

**The own pummel, read by its freeze — shipped** (22 Oct 2026, from the older replays' errors). 20230112T024436 f5477:
a Jigglypuff held by a pummelling Sheik took 9.00 and froze 6 as a Pikachu's up smash hit the Sheik for 19.00, and the
pummel reading gave it to the Sheik — the grab's 6 and a pummel of 3. The transfer adds nothing to the freeze (above),
so a holder's own pummel freezes the victim for the pummel alone, and 3 freezes 4; 6 is the up smash's 18 halved on a
held fighter, and a hit of 6 or more by anybody else launches the held fighter with nothing added (`ftCo_8008EC90`).
Counted (`.cache/debug/own-pummel.mjs`, every replay): of the hits the pummel reading answers, the victim's freeze is
the pummel's on 21, the holder's by the record every time, and not on 2, each another fighter's — f5477, and
20220419T185030 f10379, 8.10 freezing 4 where a pummel of 2.10 freezes 3. **Built:** the reading asks for the
pummel's freeze, its whole number read both ways. Measured (`SDS_EXPERIMENTS=pummel-freeze`, `.cache/full-lbp` against
`.cache/full-cap`): those two fixed — f5477 to the Pikachu by exact damage, f10379 to the Jigglypuff by move timing —
and nothing else changed. `SDS_NO_PUMMEL_FREEZE=1` turns it off.

**The own pummel with a striker's half — shipped** (23 Oct 2026; 2e, "A throw's own hitbox, and its release, on the
frame its thrower is hit"). A pummel is the holder's own hitbox as a throw's is, so the own-hit reading takes it: the
pummel coming out on the frame its holder is launched, a striker's hit halved, and the grab's transfer, unstaled.
20220621T204937 f3600: a Fox's pummel (3, weight-set 30, frame 4) landed on the Sheik he held as a Jigglypuff's forward
aerial hit him for 12.00 — 3, the aerial's 6 and the grab's 2, 11.00 freezing 5 — the pummel's knockback (42)
beating the aerial's 12 (37), so the transfer went on at 9 and the record names the Fox; move timing gave it to the
Jigglypuff. Measured (`.cache/full-tpo` against `.cache/full-tkd`): replays 3000-5356 352,222 / 17 → **352,225 / 16**,
f3600 fixed and two open hits answered; 40 right answers moved to the reading, the same player each, 21 of them this
branch's; labelled and the other replays unchanged; nothing anywhere turned wrong or open. Answered as
`pummel-own-hit`. `SDS_NO_PUMMEL_OWN_HIT` turns it off.

**Measured, and a mistake the measurement caught.** Built first without the probe's own
precondition — that the victim was hit, frozen fresh or, held, dealt more than the grab's
figure — it took 18 releases over the whole collection and 5 over replays 1-600
(`.cache/full-tf`), every one credited to the holder by the record: a release of 3 or 6,
the victim unfrozen, beside a holder hit for about twice what was left, passes for the same
hitbox. With the precondition (`.cache/full-tf2` against `.cache/full-cg`):

| whole collection | labelled | broken | flinchless |
|---|---|---|---|
| without it (0090789) | 197,348 / 58, 143 open | 7,171 / 0 | 3,468 / 1, 34 open |
| **with it — shipped** | **197,361 / 47, 141 open** | 7,171 / 0 | 3,468 / 1, 34 open |

It answers 301, all right — the eleven and the two the probe predicted, and 288 that exact
damage, move timing and the item and signature rules had right already — and changes no
other answer. The release rule keeps all 279 of its right answers and loses its one error,
the Fox whose freeze happened to count down. Replays 1-600, scored against `lastHitBy`:
92,203 / 28, 84 open → **92,208 / 25, 82 open**, 158 answered, all right. Of the 9,357 hits
on a held or thrown fighter there, five answers change, all five to right, each checked on
its frames: four holders' own pummels — an Ice Climbers pummel of 3 plus their grab's 6 on a
Fox, while a Rest hit the climbers for 28 — and a Jigglypuff held by a Sheik, a Fox jab's 2.00
plus the grab's 6, whose new freeze again matched the old one counting down. The ledger's
holder class goes from 12 to 2, and two hits on one frame from 51 to 48 — three of the
pummels had been filed there.

**Not explained by either, left to the chain:**

- the five throws, two of which the chain answers right already. The three it does not — the
  Peach's and the Fox's above, and one of two Jigglypuff forward throws of the same shape —
  are a lead for the throw rule, whose
  test that the throw's own hitbox connected asks the thrower to be still throwing on the
  frame: these throwers had just been launched; *explained and answered since (23 Oct 2026; 2e, "A throw's own
  hitbox, and its release, on the frame its thrower is hit") — not by the throw rule: the throw's own hitbox and its
  release land before the frame's hits, and the transfer reading now reads them in that order;*
- a Marth thrown by a Peach whom a Jigglypuff's forward aerial caught on two different
  hitboxes — 12 on the Peach, 10 halved plus 3 on the Marth — which the same-hitbox reading
  cannot see;
  *measured since (20 Oct 2026), not built:* exact damage credits it to the Peach, whose
  release is 8 as well (20260629T220158 f1901). Refusing a thrower's release where the thrower
  took damage on the frame and the thrown fighter froze afresh fixed it and nothing else over the
  scoreable replays, but lost four right answers over the older ones (`.cache/full-thg`: replays
  600-1700 171,082 / 36 → 171,081 / 36, 3000-5356 352,100 / 69 → 352,097 / 71), and was deleted.
  Three of the four are a throw hit on the frame it let go. A throw lets go of its victim in
  `ftCo_800DD724`, which its animation callback runs, on the frame its script's command 20 with
  index 0 sets `throw_flags_b3` (`ftCo_Throw.c`, `ftaction.c` at 79b13a3). Read off the disc
  (`scripts/dump-subaction.mjs`), that is script frame 15 of Peach's forward throw, 20 of Captain
  Falcon's down throw and 24 of Sheik's forward throw, and each of the three throwers was
  reaching it on the frame they were hit (20220426T132438 f3235, 20220423T233825 f9032,
  20230101T224007 f10769), the thrown fighter taking the release — 8, 7 at 0.94 and 2 — and the
  record naming the thrower; f1901's Peach was reaching only 12. That the release runs before
  the frame's hits resolve is inferred from those three, not traced through the frame loop. *Traced since (23 Oct
  2026; 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit"): `Fighter_procAnim`, at priority
  1, runs the script and then the throw's own callback, which lets go; `Fighter_procAttackColl` (13) and
  `Fighter_procCollResolve` (14) come after (`fighter.c` at 79b13a3).* The
  fourth (20220608T222534 f7605) is a Sheik at frame 9 of her down throw's 36, Rested, the thrown
  Fox not hit: 2.94 is a 3 at 0.98, and her down throw's release and slot-1 hitbox are both 3,
  so the holder's either way. The gate that follows reads each throw's release frame and the
  thrower's animation frame on the hit — some throws run at a rate set by the victim's weight
  (Captain Falcon's down throw advanced 1.67 a frame here); ~~not built~~ *built since, the same day: 2e, "A thrower
  hit before the throw let go"*. Refusing the release on
  the thrown fighter's freeze alone, as the throw rule refuses it, was measured first
  (`.cache/full-rfg`): 197,474 / 21, 30 open → 197,448 / 34, 43 open — a release also freezes
  its thrown fighter whenever their body hits somebody on the way, and this branch was right on
  those;
- the Jigglypuff above, whose launch says the transfer ran, but whose 7.45 is either the
  Shine halved (2.45) plus 5.00, which no slot holds, or the Shine unhalved (4.90) plus a
  throw's 3 staled to 0.85, which needs the halving and the Shine's electric freeze both lost
  — where a Sheik thrown by a Marth kept both. ~~Not settled.~~ *Settled since (23 Oct 2026): neither — the 5.00 is
  the Peach's forward-throw 2 and the transfer's 3 (the note at the head of this section).*
- **a transfer on the frame the grab connects** (10 Oct 2026), outside the population above, which
  takes the victim held on the frame before: the ledger's 20260625T201158 f5220, a Captain Falcon's
  grab catching a Samus as a Jigglypuff down aerial hit him for 1.82 — her 0.91 and the grab's 2,
  2.91, launched by the grab's slot-1 hitbox (angle 0, base 70, growth 50: 2.4708, exact); and the
  same on a teching Fox under a Dr. Mario's grab and another Fox's jab (20250412T210546 f5168, found
  by 2c's launch probe: 2.00 + 2, launched away from the Dr. Mario at 2.59, toward the jab). On both
  the holder's `lastAttackLanded` moves to 1, the grab, on the frame. ~~Not built.~~ *Built and shipped
  since* (10 Oct 2026; `resolveViaTransferFrame`, `SDS_NO_GRAB_FRAME_TRANSFER=1` turns it off): the
  holder in Catch or CatchDash the frame before, launched with their `lastAttackLanded` moved to 1, the
  victim frozen fresh, the damage half the holder's plus the grab's slot-1. The population
  (`scripts/probe-grab-frame-transfer.mjs`): 29 hits fit, 28 credited to the holder's striker and one, a
  release with the victim not frozen, to the holder; six were open. Measured (`.cache/full-gft`): labelled
  197,431 / 30, 64 open → **197,437 / 30, 58 open**, those six answered; replays 1-600 four more answered
  and the older replays twelve open hits answered and one error fixed; no answer anywhere turned wrong.

### A grab caught as its grabber is launched — shipped

*22 Oct 2026, from the projectile rule's errors.* 20221226T152443 f4703: a Marth reaching for a grab (`Catch`) was
hit for 7.00 by a Young Link, and a Dr. Mario beside him, never shown held, took 2.00 with no freeze, `lastHitBy`
naming the Marth. The projectile rule had given it to the Young Link's boomerang. Marth's grab transfer is 2,
unstaled (`getHoldTransfer`).

**Read as the release above, on the frame of the catch.** When a holder is launched, the fighter they hold, if not
hit, is let go with the holder's slot-1 damage, the credit the holder's and no freeze ("Transfer frames", above;
`ftCo_800DCFD4`). A grab can catch and its grabber be launched on one frame, and then the replay never shows the
catch — the caught fighter goes straight from whatever they were doing to the release. That the grab caught on
that frame is inferred from the replays, not traced through the frame loop.

**Counted** (`scripts/probe-catch-release.mjs`, every replay): of 339 hits with real damage and no fresh freeze beside
a fighter reaching for a grab the frame before — `Catch`, `CatchPull`, `CatchDash`, `CatchDashPull` — within 25 units
and hurt on the frame, the damage that grab's transfer, the record names the grabber on **335** and nobody on 4.
The chain had 193 right, 54 open and 19 wrong — move timing's and the projectile rule's, mostly. The scoreable
replays' harness files these hits as unrecorded (no instance change, no fresh freeze) and does not score them.

**Built:** `resolveViaCatchRelease`, beside the grab release: exactly one such grabber, the damage their grab's
transfer exactly. Measured (`SDS_EXPERIMENTS=catch-release`, `.cache/full-ctr` against `.cache/full-bhm`), every
answer compared: over the replays scored against `lastHitBy`, 19 errors fixed — among them 20220510T145609 f4024,
which a Blaster beside the victim had stood in for (2d) — and 54 open hits answered, every one the record's; 62
right answers moved here from the signatures, the same player each; nothing anywhere turned wrong or open. Replays
1-600 92,261 / 13 → **92,274 / 11**; 600-1700 171,100 / 33 → **171,110 / 31**; 3000-5356 352,131 / 66 →
**352,181 / 51**. `SDS_NO_CATCH_RELEASE=1` turns it off. Captain Falcon's Falcon Dive may be the same shape on its
own catch (20250424T210542 f4749, 2d) — its catch's transfer is not in the table, so not read. *Read and built since
(23 Oct 2026):* it is. A dive's own script writes the slot-1 hitbox as it reaches — Captain Falcon's and Ganondorf's
SpecialHi and SpecialAirHi, 6, on frame 13, beside the catch's boxes (`scripts/dump-subaction.mjs` PlCa.dat and PlGn.dat
307 and 308; in the disc tables' throw hitboxes) — and the rule reads a dive by that slot as it reads a reaching grab
by its own (`getReachTransfer`). f4749: the Falcon's dive caught a Fox as a Jigglypuff's aerial Pound (13 at 0.91) launched
him, and the Fox
took the 6 unfrozen. Measured (`.cache/full-tdc` against `.cache/full-tbd2`), every answer compared: labelled 197,513 /
4, 8 open → **197,514 / 4, 7 open**, f4749 answered; one right answer moved here, the same player; nothing else
changed. `SDS_NO_DIVE_CATCH_RELEASE=1` turns it off. *And since (30 Oct 2026; "The older replays' open hits, read",
below): a catch release past the 25 units, read by the grabber's `lastAttackLanded` turning to 1 (`release-booked`),
and a dive's capture read as a hold on the frame its diver is launched (`dive-capture-hold`).*

### The release's holder, by the game's bit — shipped

*22 Oct 2026, from the older replays' errors.* 20220409T000443 f5296: a Pikachu held by a Fox took the Fox's grab
figure, 2.00, unfrozen, as the Fox was hit; the record names the Fox. `resolveViaGrabRelease` takes the nearest
fighter in a grab state as the holder, and a Jigglypuff reaching for a grab (`Catch`) 7 units off was nearer than the
Fox at 13; finding her still reaching the next frame, it declined, and move timing gave the hit to a Peach. A fighter
reaching for a grab holds nobody, and the game says who does: the holding bit (8h; `holdingSomebody`).

**Counted** (`scripts/probe-grab-release-holder.mjs`, every replay): of 1,451 fighters let go with damage and no fresh
freeze, every one in a replay carrying the bit, the nearest in a grab state and the nearest holding by the bit are the
record's attacker together on 1,435; the nearest holding is and the nearest in a grab state was reaching (`Catch` or
`CatchDash`) on 10; on 3 both are another fighter, and on 2 neither answers. Where two fighters hold by the bit, each a
victim of their own, the nearer is the one (20220529T151735 f1594).

**Built:** the rule skips a fighter in a grab state whose bit is clear, where the replay carries it. Measured
(`SDS_EXPERIMENTS=release-holder-bit`, `.cache/full-rhb` against `.cache/full-fin6`), every answer compared: the 10 —
three errors fixed (f5296, 20220601T174410 f1925, 20220607T195443 f4529), an open hit answered (20220529T210349
f3681), and six right answers moved here from the contested signature, the same player each, two of them over the
scoreable replays — and nothing else changed. `SDS_NO_RELEASE_HOLDER_BIT=1` turns it off.

### Nana's own throws and hits — shipped

*22 Oct 2026, from the older replays' errors.* Four of them were an Ice Climbers' Nana acting on her own while the
rules read Popo: two throws — 20230116T010154 f4695, a Captain Falcon down-thrown by Nana, the release 6.00 unfrozen,
while Popo ran; 20220327T003635 f4032, a forward throw whose Nana was hit as it let go — and two hits — 20220327T010253
f2808, her forward tilt on its frame 5, frozen afresh for 5 as her victim was while Popo counted down from a hit of his
own; and 20230111T141516 f6392, her back aerial, which exact damage read off Popo. The game credits the slot for what
Nana lands. Move timing reads her moves already, but the throw rule asked only Popo's state for the thrower, and move
timing's narrowing to a candidate on a hit frame right now read only Popo's; exact damage reads only the leader
throughout (`resolveViaExactDamage`).

**Compared** on every hit of the 106 games with an Ice Climbers player (`.cache/debug/ac-ics.mjs` and
`.cache/debug/ab-ics.mjs`, scratch copies of the resolver against the default, 18,115 hits): the throw rule asking
Nana's state too fixed f4695, f4032 and 20210223T020028 f6321, moved 32 right answers to itself, the same player each,
and turned nothing wrong or open. Move timing counting Nana's hit frame fixed f2808 and turned 20210223T014610 f6462
wrong — a Nana on a hit frame of her Ice Shot, her freeze running out; counting it only where she froze afresh on the
frame, as a hitbox that connects freezes its owner, f2808 alone changed.

**Built** both. Measured (`SDS_EXPERIMENTS=nana-throw,nana-window`, `.cache/full-nan` against `.cache/full-rhb`, each
changed answer put to its change): f4032, f4695 and f2808 fixed, and 21 right answers moved to the throw rule, the same
player each; nothing anywhere turned wrong or open (f6321 lies in a replay neither harness scores).
`SDS_NO_NANA_THROW=1` and `SDS_NO_NANA_WINDOW=1` turn them off. Exact damage reading Nana — f6392 — is not built.
*Built since (22 Oct 2026):* exact damage weighs Nana's move as well as each leader's, her damages her own frame data's
and her staling the slot's. Compared the same way (18,115 hits): f6392 fixed, 247 right answers moved to exact damage,
the same player each, nothing turned wrong or open. Measured (`SDS_EXPERIMENTS=exact-nana`, `.cache/full-exn` against
`.cache/full-fin10`), every answer compared: f6392 fixed — exact damage, two fits now, standing aside for move timing —
and 180 right answers moved to exact damage, five of them over the scoreable replays; nothing turned wrong or open.
`SDS_NO_EXACT_NANA=1` turns it off.

**And as a flying body's thrower — shipped since.** 20220327T003411 f6077: a Sheik forward-thrown by a Nana landed on a
downed Jigglypuff, 6.00, the record naming the climbers, while Popo crouched; `throwerOf`, which the thrown-body rule
asks, read only Popo's state, found no thrower, and the contested signature gave the hit to the Sheik. Compared the same
way (18,115 hits): f6077 fixed and three open hits answered, every one the record's, nothing else changed. Measured
(`SDS_EXPERIMENTS=nana-thrown`, `.cache/full-sbn` against `.cache/full-fin7`, beside the Shadow Ball, each changed
answer put to its change): f6077 fixed and two open hits answered (f2916, f2924), the third in a replay neither harness
scores; nothing else changed. `SDS_NO_NANA_THROWN=1` turns it off.

> **Read since (29 Oct 2026).** The throw rule found a Nana's throw by her state, but asked every test after it —
> whether it had let go, its own hitbox, the release's figure — of the slot's Popo. Those tests are asked only where the
> thrown fighter froze on the frame (`noFreshHitlag`), so f4695's unfrozen release needed none of them; where the thrown
> fighter froze and Popo was not throwing too, a Nana throw passed none of them, and 20261007T123616 f287 was left open
> so. 20220327T003411 f6077's release on the thrown Sheik, the frame whose hit on the Jigglypuff is fixed above, was
> open too. Both are answered since, the throw read off her ("Nana's own attack instance, her throw read off her, and a
> Blizzard puff spent unseen", below).

### Nana's own attack instance, her throw read off her, and a Blizzard puff spent unseen — shipped

*29 Oct 2026, from the residue investigation of 28 Oct 2026: an older replay's error and two of the second set's open
hits, each a climbers slot where the rules read Popo for something Nana did.* 20220327T010253 f197 (scored against
`lastHitBy`; the older residue's item class, `.cache/ledger-older-ptxd.txt`): a Jigglypuff took 2.49 from Popo's Ice
Shot, a block slowed to 0.13 — 3 at 0.83 — and the contested signature gave it to a Fox (2d, "The Ice Climbers' Ice
Shot, by its speed"). The climbers' blocks had taken a Fox for 4.00 at f24 (Popo's) and 3.64 at f34 (Nana's, 4 × 0.91),
and Nana's took the Jigglypuff again for 3.80 at f214 (5 × 0.76): every landing its own push, where the stale table gave
Nana's blocks Popo's instance and so held one Ice Shot at f197, 0.91, which the block's 3 does not fit
(`.cache/debug/wf-f197-probe.mjs`, scratch). 20261007T123333 f140 (the second set; a data gap to the census,
`.cache/ledger-full-new-ptxd.txt`): a Captain Falcon took 1.84 — 2 × 0.92, freezing 3 — from his teammate Nana's aerial
Blizzard (358, her counter 36, 17.3 units off) as Popo dashed, and no item list carries the puff that dealt it. A puff
of that Blizzard, made and spent unseen too, had taken P1 for 2.00 at f120, and her puffs after it landed at 0.92 (1.84
at f130, f135, f140 and f160): 1 − 0.08, as a Blizzard second in the game's queue would give — inferred from those
damages, since no replay records the queue — where the table, reading Popo, held no Blizzard and gave 1.00
(`.cache/debug/wf-nana-dbg.mjs`, which prints the table's factors). 20261007T123616 f287 (the second set, a data gap
too): a Nana's forward throw let a Jigglypuff go on its frame 28 (`src/data/throw-release.json`, Popo 247; her counter
27 to 28), 5 × 0.91 = 4.55, its body's 6 taking a Ganondorf and freezing him 5 and the Jigglypuff 5 as its dealer, while
Popo jumped (25). The throw rule found her throw by her state ("Nana's own throws and hits", above) and asked every test
after it of Popo: `throwLetGo` found no release for state 25, `throwHitboxConnected` read his state, `releaseDamageOnly`
found no figure, and the hit was left open (`.cache/debug/wf-nana-dump.mjs`).

**What the decomp and the disc say** (doldecomp/melee at 79b13a3, through `gh api`). Popo and Nana are two fighters,
each setting its own attack id and instance as it enters a move (`ft_800890D0`, `ft/ft_0881.c`, the instance drawn from
the game's one counter, `plStale_IncrementAttackInstance`), and both push into their slot's one table:
`plStale_UpdateStaleMovesFromFighter` and `...FromItem` (`pl/plstale.c`) find the table by `player_idx`, which Nana
shares, skip an attack id and instance already in it, and push nothing for id 1. An item carries the attack id and
instance of the fighter that made it (`it_8027B070` from `it_8027B0C4`, `it/it_279C.c`). A block is made by the climber
whose Ice Shot runs — `ftPp_SpecialN_8011F500` (`ft/kinds/ftPopo/ftpopospecialn.c`) passes its own gobj to `it_802C1590`
— and first shows on its maker's frame 7, the script's command 19 (`PlPp.dat` and `PlNn.dat` subactions 295 and 296 off
the disc, `scripts/dump-subaction.mjs`). A puff is made by the climber whose Blizzard runs: `fn_80122D2C`
(`ftpopospeciallw.c`) spawns item 107 from that climber every `xB8` frames, 5.0 off the disc (both files' special
attributes), while a flag is set that the script's command 19 sets on frame 15 and clears on 60 (`PlNn.dat` subaction
312), so its puffs first show on the climber's counter 16, 21 … 56. A puff's script makes its hitbox 3, then 2, then 1,
ice (`PlNn.dat` article 1, description 0, `scripts/read-item-scripts.mjs`), its first two in the call that spawns it
(`it_802799E4` and `Command_01`, `itanimlist.c` and `lbcommand.c`, read by the investigation's refute check), so it
lands 2 from the frame it is made and 1 from age 3. One that deals damage is destroyed before the frame's item list is
written (`itClimbersBlizzard_DmgDealt` returns true, and `it/item.c` destroys an item on it, read by the investigation
and again by the review), and its spawn id is the game's own count (`it/item.c`, `x1C = it_804D6D10++`, which
slippi-ssbm-asm's `SendItemInfo.s` at 394805595f records) — so a puff made and spent on one frame shows only as a spawn
id no item list carries. And a throw lets go in its own thrower's animation callback (`ftCo_800DD724`, `ftCo_Throw.c`),
so a Nana's is told by her counter.

**Counted and compared before it was built** — in scratch, by the investigation, over every hit of the 115 games with an
Ice Climbers player (106 in the main collection, 9 in the second set) blinded as the harnesses blind them, not by the
harness. Exactly one climber was on counter 7 of 341/342 as each of 515 blocks first showed, Nana for 168
(`.cache/debug/wf-f197-spawns.mjs`, `wf-f197-ref-f.mjs`). Of 47 hits by puffs gone at ages 1 and 2, 45 were 2 at a
factor, and the three at age 3 were 1.00 (`wf-nana-ref-ages.mjs`); five spawn ids of f140's game are in no item list,
each on Nana's counter 16 + 5n at a hit (`wf-nana-ids.mjs`). The blocks by counter 7 and the hits by Nana's fresh
freeze, in copies (`wf-f197-cost-stale.mjs` with `wf-f197-cost-ra.mjs` and `-cost-ra2.mjs`): f197 fixed, nothing lost or
made, 405 right answers moved between rules, the same player each; with exact damage reading her factor before her own
attack by her own instance, 399, and 12 fits left to move timing where 25 had. The blocks and puffs by Nana's move, with
the fall-back to her move where Popo is in no attack (`wf-nana-cost-sm.mjs`): no outcome changed, 97 right answers
moved, 16 off exact damage to move timing; with the hidden puff, 13 open hits answered, every one right — f140,
20221206T160220 f5487, replay#bdb07938ac f5195 to f5225 (seven), 20210225T145012 f1476 and f1481, 20210223T020647 f4381
and 20210223T015629 f10702 — and none of them without Nana's pushes, the table holding 1.00 for the Blizzard. Nana's
throw read off her: f287 and 20220327T003411 f6077's release on the thrown Sheik answered, and two right answers moved
to the throw rule (`wf-nana-ra.mjs`, `wf-nana-cost-ra.mjs`). The port joined the two investigations' readings of the
hits, which neither had measured together; its own scratch walk, not the harness, found f197 fixed and nothing turned
wrong or open, with about 400 right answers moved over the main collection's 106 games, read as `validate-precision.mjs`
reads them, and 58 over the second set.

**Built:** three readings. The stale table (`src/staleMoves.mjs`, `climberInstances`, `madeByNana`) books a block to
Nana where she is on counter 7 of her Ice Shot as it first shows, a puff to her where she is in her Blizzard and Popo is
not, a hit on a fighter to her where she froze afresh and unhurt and Popo did not (narrowed by the review, below), and,
where Popo is in no attack, to the move she is in; and exact damage reads her factor before her own attack by her own
instance (`resolveViaExactDamage`). The throw rule (`resolveViaThrowRelease`) reads a throw Nana makes and Popo does not
off her posts in every test — whether it had let go (`throwLetGo`, `throwerAnimation`), its own hitbox
(`throwHitboxConnected`, `throwHitboxUnspent`; her own fresh unhurt freeze, where `connectedThisFrame` reads Popo's
first), the release's figure (`releaseDamageOnly`) and the release with a hit (`releaseAndHit`, its factor before her
own attack by her instance) — her freeze and that factor not in the investigation's copies. And `resolveViaHiddenPuff`,
the last rule of the chain: a victim frozen afresh as one hit of the damage's whole number freezes, crouched as the
hit's own frame has it (`freezeCrouched`; the copy took either crouch); one climbers slot with a climber in its Blizzard
on a puff's frame, its counter 16 + 5n, within 25 units; the damage 2 at the slot's Blizzard factor; and a spawn id
between the frame before's and the frame after's that no item list carries.

**What the review of 29 Oct 2026 changed** (`.cache/debug/review-result.json`), in the hit reading, after the
measurement below. Nana's fresh freeze counts as her landing only outside the shield, damage and rebound states, as
`ownFreezePossible` reads one, and an entry of hers in no attack never takes Popo's push away — which leaves out her
grabbing states as `ownFreezePossible` does, every one but the pummel and the throws being move 1
(`src/data/move-ids.json`). Read by her freeze alone, the investigation's 910 logged firings of that branch
(`.cache/debug/wf-f197-cost-out.json` and `-cost-new.json`, as the review tallied them) had her entry move 1 three
times, twice in ReboundStop (237) and once in CatchPull (213), and, as the review read them, one cost a push: Popo's
forward tilt at 20230114T214126 f9757. And her frame is the one before where she was hurt or put in a damage state on
the frame, as Popo's is, since every fighter's hits land and push in `Fighter_procAttackColl` (proc link 13) before any
is put in a damage state in `Fighter_procCollResolve` (14, `ft/fighter.c`): read by Popo's hit, a Nana trading as her
own hit landed pushed nothing. The review's scans found one such frame in the three games they read, 20230114T214126
f7682, her forward smash, where the change moved none of that game's 226 answers
(`.cache/debug/review-nanatrade-scan.mjs`, `review-nanaconseq-scan.mjs` and `review-nanaconseq-run.mjs`, scratch). With
these, the defaults (`.cache/full-rxd` against `.cache/full-rx28`, every answer compared) moved five right answers more
onto exact damage over the older replays, the same player each — 20230111T143019 f4352, 20230111T144448 f5262, and
20230111T154331 f10632, f10888 and f10961, all by her frame chosen by her own hit (re-run with that fix alone reverted,
`.cache/debug/rv/`, each goes back to move timing) — and changed no outcome; her freeze's guard changed no answer
anywhere.

**Measured** by the harness, with the other readings of the investigation all on together (`.cache/full-rx28`,
`.cache/full-new-rx28` and `.cache/precision-*-rx28.txt` against the shtx arm's), every changed answer re-run under each
alone (`.cache/debug/attr-rx28/join.txt`). The climbers' instances alone: f197 (replays 3000-5356) wrong to right, by
exact damage; 349 right answers moved between rules, the same player each — f214 among them, from the item rule to exact
damage, as the investigation's refute check predicted — 343 onto exact damage (307 from move timing, 27 from the item
rule, 4 from the pairing, 3 from the two-hit launch, 1 each from the launch and the contested signature) and six off it
to move timing: 20220327T005428 f6787, 20220327T015120 f3168, 20221206T153531 f6064, 20230111T133338 f7549 and
20230111T140341 f2008, all five among the eight the port's walk named, and the second set's 20261022T193546 f4972. 284
of the 349 are over the older replays, 7 over the main scored set's two Ice Climbers games and 58 over the second set,
four of those broken hits; and three older broken hits, which nothing scores, are answered by the same player. The
hidden puff, only with the instances, answered nine open hits right — f140, f5487 (replays 0-600) and
replay#bdb07938ac's seven (600-1700) — and alone none of them. The investigation's other four puffs, and the other three
of the port's eight, lie in the 3.9.0 games at walk indices 1700-2999, which carry no record, so neither harness scores
them. Nana's throw: f287 and f6077's release (replays 3000-5356) open to right, by the throw rule, and 20230111T132627
f8932 (600-1700) moved from the two-hit launch to the release-and-hit reading, the same player. Nothing anywhere turned
wrong or open. `SDS_NO_CLIMBER_INSTANCES=1`, `SDS_NO_HIDDEN_PUFF=1` and `SDS_NO_CLIMBER_THROW=1` turn them off.

**Not read.** Both climbers landing on one frame push once here where the game pushes twice, and Nana's fresh freeze is
a proxy for which of them landed: 20220327T005428 f6787's 1.84 = 2 × 0.92 and 20210225T145012 f5218's 8.46 = 9 × 0.94
say one push where it makes two, and f6787 is one of the six that left exact damage. Nana's throw releases, phantoms and
second hits are still read off Popo; a puff made while both climbers are in their Blizzard is booked to Popo — which
climber's counter made it, 16 + 5n, the puffs' analogue of a block's 7, is not read; a Nana's own hit on someone's
shield, beside a hit of Popo's that does not freeze him, still swaps his push for hers, the limit `connectedThisFrame`
has (the review's note); the hidden puff reads the factor before its climber's own attack by Popo's instance, as the
copy did; a frozen or slowed Blizzard would shift its puffs' frames, whether the spawn runs in hitlag not read; and a
held victim takes a puff's half, 1.00, which the rule leaves alone.

### A fighter hit mid-attack had their hitbox out for that frame's collisions — shipped

*29 Oct 2026, from the older replays' residue, by the residue investigation of 28 Oct 2026.* 20221221T175045 f1434, over
replays 1-600, scored against `lastHitBy`, a team game with friendly fire on: a Marth took 12.00, freezing 7, from his
teammate Mario's neutral aerial (`AttackAirN`, 65) on its frame 5 — the disc tables' 12 on frames 3-6 — on the frame the
other Marth's up tilt (`AttackHi3`, 56), on its frame 6, landed 9.00 on the Mario. The Mario shows `DamageN` (89),
frozen 6 for the 9 he took, his `lastAttackLanded` turning from 52 to 13; the up-tilting Marth froze 6 unhurt, his
turning from 62 to 8. The victim, in a forward aerial before the hit, was launched at 3.466845, the neutral aerial's to
float precision at a percent of 74. Move timing named the up tilt. (Read off the frame cache by the investigation's
scratch probes, `.cache/debug/frame-dump.mjs`, `wf-f1434-probe.mjs` and `wf-f1434-launch.mjs`, the windows by
`wf-f1434-fd.mjs` from `src/framedata.mjs`; reproduced by its refuter's, `wf-f1434-ref-probe.mjs` and
`wf-f1434-ref-launch.mjs`.)

**What the game does.** Every fighter's hitboxes collide before any fighter's hit resolves: every fighter sets up
`Fighter_procAttackColl` at proc priority 13 and `Fighter_procCollResolve` at 14 (`ft/fighter.c` lines 909-910 at
79b13a3), and `HSD_GObj_RunProcs` (`sysdolphin/baselib/gobj.c` at 79b13a3) runs each priority's whole list, across every
object, before the next. So a fighter recorded in a damage state on a frame still had their hitbox out for that frame's
collisions, at their state before moved a frame on by `Fighter_procAnim` (priority 1), unless something run between
changed their state (below) — the projection move timing's candidate builder already makes for a fighter hit on the
frame. The narrowing after it, to a candidate on a hit frame right now (`resolveViaMoveHitFrame`'s `onWindowNow`), read
each candidate's current post alone. It saw the Mario in `DamageN` as one who qualified only through the four-frame
lookback — which is how he was admitted, at counters 4 and 3, not by the builder's projection as the investigation first
wrote (its refuter, `.cache/debug/wf-f1434-ref-admit.mjs`) — and narrowed to the Marth, whose hitbox was out and had
landed, on the Mario. The Marth's own freeze rules him out: an unhurt fighter who neither shielded nor clanked, and the
Marth, still in his up tilt, did neither, freezes for the largest whole damage they dealt that frame (`x1914`,
`ftColl_80076ED8`, `ft/ftcoll.c` line 477 at 79b13a3, read by `Fighter_procCollResolve`), and his 6 is a hit of 9 to 11.
Move timing does not read it, and the launch overrule (2c, "The same shape on `move-timing`, measured and deleted") let
him stand: his up tilt's late box, frames 9-12 and so not out on his frame 6, 9 damage, cut ×0.95 — the air shape
`recordedLaunchSpeeds` offers every victim — comes to 3.46480, inside `launchModelNear`'s band, so his pick was never
found unable to have launched the victim.

**Built** beside the narrowing's Nana clause (above, "Nana's own throws and hits"): the narrowing counts a candidate
hurt on the frame as on a window where their state before, one frame on, is on a hit frame — the state before's counter
plus one, as the builder projects it for `isOnHitFrame`, not `counterOneFrameOn`. It works two ways. Where one other
candidate is on a window by their post, as on f1434, it takes that narrowing away: both are on a window, the hurt Mario
gets no verdict from `connectedThisFrame`, both fighters' `lastAttackLanded` turned, and proximity, the weakest
tie-break in the chain, names the Mario, 7.7 units off against 31.4 (`disambiguateByGrabProximity`). Where none is, it
narrows to the hurt candidate alone, as the narrowing does any candidate on a window by their post:
`connectedThisFrame`, the fresh-hit tie-break and proximity are passed over, a fighter off a window by their post cannot
veto it, and only the launch overrule can still name another. The review of 29 Oct 2026 found the code's comment
describing the first way only ("it only ever takes a narrowing away"); the comment was corrected and the code kept,
being what was measured and following the proc order.

**Counted in scratch first** (the residue investigation's cost walk: `.cache/debug/wf-f1434-cost-ra.mjs`, the projection
on a copy of the resolver, walked by `wf-f1434-cost-walk.mjs`, the harnesses' hit loops copied and blinded as they blind
them, over every replay of both sets, a game with no frame it could fire on taken as unchanged; its output
`wf-f1434-cost-*.txt`): over the 3.16+ replays, 252,014 hits in the games walked, one answer moved, 20260730T163314
f4551, right by move timing to right by the contested signature; over the older ones, 650,935 hits in the games walked,
f1434 fixed, 8 launch-overrule answers moved to move timing and 8 to the launch rule with the same fighter, and
20221216T174038 f1677 and 20230101T225746 f1639 right by move timing to right by the contested signature; nothing turned
wrong or open. The narrowing changed on 51 of the walk's harness calls and the answer on 20, every one of the 20 the
first way by its log, one candidate on a window by their post and none narrowed after; whether any of the other 31 was
the second way was not recorded.

**Measured** with the other switches of the arm rx28 on — the readings of the residue investigation of 28 Oct 2026, all
together (`.cache/full-rx28`, `.cache/full-new-rx28` and `.cache/precision-*-rx28.txt` against their `shtx` copies) —
every changed answer re-run under each switch alone (`.cache/debug/attr-rx28/join.txt`): the walk's 20 hits and no
others, each changed by this reading alone. f1434 fixed, the 12 credited to the Mario by move timing; and 19 right
answers moved, the same player each — 16 of the 19 answers the launch overrule gave in `shtx`, 8 to move timing and 8 to
the launch rule, one over replays 1-600 (20221220T193006 f6629), six over 600-1700 and nine over 3000-5356; and f1677,
f1639 and, over the scoreable replays, f4551 from move timing to the contested signature. Nothing anywhere turned wrong
or open. `SDS_NO_WINDOW_PROJECTED=1` turns it off. The launch overrule answers three in the measured arm:
20221126T180609 f6081, 20220606T181328 f1260 and 20221227T212016 f7248 (2c, "The same shape on `move-timing`, measured
and deleted", its note of 29 Oct 2026).

**Not read, and not covered.** That the hitbox was out is assumed for every hurt candidate whose state before projects
onto a window, as the builder assumes it, and it fails where the state changed before the collisions — the review's
provenance note, read here against the decomp at 79b13a3: `Fighter_procMap` (priority 6, `ft/fighter.c` line 904) runs
the state's `coll_cb`, for an aerial `ftCo_AttackAir_Coll`, which, where `ft_80082C74`'s collision test passes (a
landing by its use; not traced further), enters `LandingAir`, or `Landing` where the aerial's `cmd_vars[0]` is clear,
through `ftCo_LandingAir_EnterWithLag`; either is a `Fighter_ChangeMotionState` without `Ft_MF_SkipHit`, which disables
every hitbox (`ftColl_8007AFF8`, `ft/ftcoll.c`), so a fighter whose aerial touched down on the frame they were hit had
none out. How often that happens is not counted. A fighter frozen the frame before, whose counter stands still
(`counterOneFrameOn`; 2e, "The damage on the frame the move is on", which left the hit-frame tests' own projection one
frame on unmeasured), is projected a frame too far; the port found none such among the 20 changed answers, the two
counters agreeing on each (a scratch check, `port-frozen.mjs`), and calls where they would differ were not logged.

A bystander hurt mid-attack is put on a window too — f1677's Peach, hit by the same Sheik forward smash as the victim in
her neutral aerial (the refuter's reading), f4551's Captain Falcon, hit by his teammate Sheik in an up aerial (the cost
walk's), and f1639's — each left to the contested signature. Such a bystander could be named by proximity on the first
way, where the fresh-hit tie-break does not decide and it is nearer than `GRAB_PROXIMITY_RATIO` of the attacker's
distance, and on the second wherever every other candidate is off a window by their post, unless the launch overrule
names another; neither changed an answer anywhere measured. f1434 itself is put right by proximity, not by the freeze
that decides it. Three alternatives were raised and none was netted: the refuter's stricter arm, the projection only
where the projected fighter's `lastAttackLanded` reads the projected move, walked in scratch over part of the
collection, which keeps f1677 with move timing and is blind to a repeat of one move; withholding the ×0.95 from a victim
outside `ftCo_Damage_CheckAirMotion`'s states (`ftCo_Damage.c` at 79b13a3: jumps, falls, `DamageFall` and `EscapeAir`,
asked, by the refuter's reading of its caller, of the victim's state before the hit, a forward aerial on f1434), which
would let the launch overrule answer f1434 by itself (the refuter's scratch, `wf-f1434-ref-noair.mjs`) — it touches
every launch verdict; and a move-timing veto reading an unhurt attacker's `x1914` freeze. Why the projection leaves
f1260 to the launch overrule is not read.

### A clank over the victim: the swing that recoils was already spent

Two fighters swinging at one victim from either side can clank over them: two Sheik forward
tilts on a sleeping Jigglypuff, a Marth's and a Peach's down smashes on another. The first
lands, then the second lands a frame later, and on that frame their hitboxes meet and both
fighters recoil (ReboundStop, 237). The record credits the second; move timing credited the
first, because `swingAlreadyHitVictim` read the recoil as "a new action can carry its own
hitbox" and stopped calling the first swing spent. A recoil carries no hitbox — the resolver
already says so in `ownFreezePossible` — and the swing it interrupts has hit. So a recoil now
keeps a swing spent, and move timing's clank block, which will not choose between two
recoiling fighters whose freezes both match the victim's, leaves a spent one out of that
ambiguity. `SDS_NO_REBOUND_SPENT=1` turns it off.

**Measured** over the whole collection (`.cache/full-rs` against `.cache/full-gh`): labelled
**197,376 / 45, 113 open → 197,379 / 42, 113 open**, nothing else changed — the two clanks, and
a Falco whose jab, spent on a Falcon, clanked with a Link's boomerang two frames before the
boomerang hit the Falcon, now the Link's by the projectile rule. Replays 1-600 unchanged.
Each checked on its frames.

**A lead the population turned up:** `holdTransfer`, which gives move timing its transfer
reading, finds the holder by state alone, and on 12 of these frames that list differs from
the bit's — a Fox in a dash grab, holding nobody, counted as the holder of a Falco whom a
Luigi held. Not changed here.

### Reflected projectiles: rounded up, staled by the reflector — and a Fox laser's second damage

Read and measured on 4 Oct 2026, from the ceiling's 4.60 above. ~~**Nothing here is built
yet**: the resolver still caps a reflected projectile at 1.5 times its damage per reflection
(`ITEM_REFLECT_MULTIPLIER`), exact damage still skips any projectile that has changed hands,
and it still reads every Fox Blaster laser as 3.~~ *Built the same day: "Read the game's way —
shipped", at the end of this subsection.*

**The mechanism, read in the decomp.** A reflector's bubble hands the projectile its damage
multiplier (`ftColl_80077464`, `ft/ftcoll.c` at 772e531: `item->xC6C` from the fighter's
`ReflectAttr`, which `ftColl_CreateReflectHit` copies from the reflector's `ReflectDesc`).
When the item turns around (`Item_80269F14`, `it/item.c` at e645a71) every live hitbox is
rebuilt as `(int)(damage × multiplier + 0.99)` — the product rounded up to a whole number, and
capped at `it_804D6D28->xD8`, an unnamed item constant not read — and written back through
`it_80272460` (`it/itcoll.c` at e645a71), which stales it with `ft_80089228` by the item's
owner, now the reflector, for the item's own move id: `xD88_attackID` is not touched by a
reflect. So a reflected Fox laser is staled by how often its reflector has lately landed move
18, which is his own neutral special.

**The numbers, read off the disc** (`scripts/read-reflection-data.mjs`, self-checked against
the weights and two `ftCommonData` constants already known). Fox's and Falco's Shine reflect at
**1.5**, at most 50 damage (the `ReflectDesc` at `ext_attr`+0xB0; Falco runs Fox's code); a
powershield at **0.5** (`ftCommonData` +0x2AC, built into a descriptor by `ftCo_8009370C`,
`ftCo_Guard.c` at 5e8cad2). SSBWiki's 1.5 was right. The 4.60: a laser of 3 from a Fox at 0%,
his queue empty, reflected by a Falco whose own Blaster sat second in his — (int)(3 × 1.5 +
0.99) = 5, × 0.92.

**A second mechanism the population turned up: a Fox laser's late damage.** The laser's own
item script (`PlFx.dat`, article 0, state 0; decoded by the same reader) creates four hitboxes
of 3, clears the fourth at its frame 1, and sets the other three to **2 at its frame 18**
(`it_80279544`, `it/itanimlist.c` at 3f7e7ea — through `it_80272460` again, so the 2 is staled
by whoever owns the laser then). Falco's laser script sets nothing after its 3s. A laser fired
during a back, up or down throw spawns in state 1 instead, two hitboxes of 2
(`ft/kinds/ftFox/ftfoxspecialn.c` at 3f7e7ea). Measured on lasers that never changed hands,
over every scoreable replay (`scripts/probe-laser-damage.mjs`, 12,634 hits,
`.cache/probe-laser-damage.txt`): a Fox Blaster laser deals 3 times its shooter's factor on
2,534 of the 2,571 hits that land within 15 frames of its first frame in the item list, and 2
on 204 of the 208 that land later — against the shooter's queue as it stood at that sixteenth
frame, where the queue from when it was fired gives 170; a Falco laser deals 3 on 722 of its
742 late hits. Two things are not accounted for: the change shows in the replays at the
sixteenth frame where the script says the eighteenth, and a down-throw laser (move 56) deals 1
on 138 of 162 hits where its script creates 2 — the halving on a fighter still in the throw
would give exactly that, and has not been checked.

**The population** (`scripts/probe-reflections.mjs`, every replay,
`.cache/probe-reflections.txt`). 386 hits had a projectile that changed hands in flight beside
them. Where every step is known — a laser or a needle, reflected by a Shine or a powershield —
the arithmetic above, the late laser damage with it, predicts 138 and is exact to 0.005 on
**137**: 61 of 62 through a Shine, and **76 of 76 through a powershield**, the same rounding
tested at a multiplier read separately. The 138th is a reflected needle that vanished on the
frame beside an unreflected projectile that vanished too: the victim took 3.00, and the record
names the needle's shooter, not its reflector. The resolver's 3 × 1.5ⁿ is
exact on none. The record credits the last reflector on 116 of the 117 with a truth, and the
chain, blinded, answers 116 right and leaves one open — through `item` and the rules beside it,
whose cap the 4.60 passes at 1.15 only through the slack (5.175), which is why 1.01 lost it.
The other 248 are reflectors whose numbers are not read (Zelda's Nayru's Love, Mario's and
Dr. Mario's cape), projectiles of no fixed damage (missiles, turnips) and items caught, listed
unpredicted. *One kind read since (24 Oct 2026; 2d, "A reflected jolt companion keeps its 7"): a Pikachu's jolt companion
keeps no reflected damage at all — its own callback disables its hitboxes before the rebuild, and its script makes its 7
again.* *Items caught or picked up, and turned by a cape, read since for the Links' bombs (29 Oct 2026; 2d, "A bomb
picked up, caught or turned by a cape deals its own figure for its new owner"): such a bomb, with no Shine or
powershield among its hands, is read for its new owner with its own figures — one a cape or a sheet turned only while it
explodes, the cape's multiplier (the fighter's own `cape_reflection`, `ft/kinds/ftMario/ftmariospecials.c` at 79b13a3)
not being read, and two bomb contacts a Mario's cape turned having landed 1 over their bare figure.*

**Read the game's way — shipped** (4 Oct 2026). Exact damage now reads a projectile that
changed hands by the chain above — its shooter's figure, each reflection rounded up and
restaled by its reflector, a Fox laser's late 2 — wherever every step is read (a Shine or a
powershield; a laser or a needle), and credits its last owner. It reads a Fox Blaster laser that
never changed hands as 2 from its sixteenth frame, against its owner's queue as it stood then.
And the item rule caps a reflected projectile by the same rounding where the multiplier is
read, keeping 1.5 times where it is not (`projectileDamage` and the functions beside it in
`src/resolveAttacker.mjs`). `SDS_NO_PROJECTILE_DAMAGE=1` turns it off.

- **Whole collection** (`.cache/full-pd` against `.cache/full-fcd`; measured as an experiment,
  and the default re-run after, `.cache/full-pdd` and `.cache/precision-0-600-pdd`, reproduces
  both arms file for file): labelled **197,398 / 39, 97 open → 197,399 / 39, 96 open**,
  flinchless **3,468 / 1, 26 open → 3,470 / 1, 24 open**,
  broken unchanged, no answer turned wrong. The three answered, each checked on its frames: a
  laser a Samus powershielded back into the Falco who fired it, (int)(3 × 0.5 + 0.99) = 2, ×
  the Samus's 1.00; and two Fox lasers at their sixteenth and twentieth frames, each 2 × 0.76.
  82 labelled and 159 flinchless answers move to exact damage from `item` and the signature
  rules, every one to the same player, and one moves back: a Fox laser that hit a Jigglypuff
  for 3.00 at its eighteenth frame with its clock running normally — its lifetime timer
  falling one a frame — one of the four exceptions to the late damage above, which the item
  rule answers right.
- **Replays 1-600** (`.cache/precision-0-600-pd.txt`): no outcome changes; 22 labelled
  answers move to exact damage, each to the same player.
- **Every hit it can change, re-asked** (`scripts/probe-projectile-reask.mjs`: every hit with
  a projectile that changed hands, or a Fox laser past its sixteenth frame, within 60 units of
  the victim the frame before — 1,046 in 597 replays): 453 answers change, every one to the
  same player or from open to right — 3 over the scoreable replays, 8 over the older replays
  past 600 (485 right against `lastHitBy` → 493) — and the per-method shifts it finds equal
  both harnesses' line for line, so nothing outside those hits moved.
- **The ledger** goes from 163 to 160, all three from the item class.

### A signature whose owner froze for a smaller hit — shipped

*20 Oct 2026, from the guesses (`guessBusy`).* 20250425T162559 f1818: a Ness's forward aerial landed 2.07 on a Captain
Falcon and on a Jigglypuff, freezing the Ness 3, on the frame the Falcon's neutral aerial landed 8.44 on a Donkey Kong,
who froze 5. The landed signature saw one fighter whose record had moved, the Ness, and named him.

**The freeze says otherwise.** The victim freezes for the largest damage among the frame's hits (`x183C_applied`,
`ftColl_80076640`), and an attacker as long as the victim of their hit — the victim half again for an electric hit,
shorter for a crouch (`freezeLongEnough`, as the freeze rule reads it). The Ness's 3 is a hit under 3; the Donkey
Kong's 5 a hit of 6 to 8, from somebody else. The rule's two damage-based refinements were measured and rejected
because a two-hit frame's damage is a sum (its comment); the freeze is one hit's.

**Built:** the landed signature stands down where its one signature's owner froze afresh on the frame for less
than the victim's freeze allows. Measured with the other three (`.cache/full-x4` against
`.cache/full-ptd`), every answer compared and each changed one put to the change that made it by re-running the hit
under each alone: f1818 right, by the launch rule; over the older replays one right answer
moved to the launch rule, the same player. Nothing anywhere turned wrong or open. `SDS_NO_SIGNATURE_FREEZE=1`
turns it off.

### A hit on a shield freezes the shielder, who landed nothing — shipped

*28 Oct 2026, from the older replays' errors (the residue investigation).* 20220426T131750 f4718 (replays 3000-5356,
scored against `lastHitBy`): a Captain Falcon's back aerial, still clean, and a Sheik's traded, the two 30.19 units
apart — 14.00 on the Sheik, who froze 7, and her 14 at 0.85, 11.90, on the Falcon, who froze 6. `lastHitBy` names the
Falcon; the contested signature named the Sheik's teammate Jigglypuff. 30.19 is past the 30 units exact damage and move
timing allow a move with no reach entry, as the Falcon's back aerial has none (`MOVE_HIT_FRAME_RADIUS`), and past the
trade rule's `TRADE_RADIUS`, 30; and the Falcon showed nothing of his own: hurt on the frame, so his freeze was the
hit's; his `lastAttackLanded` standing since his back aerial took his teammate Peach on f4712, his last victim still her
and the move the same; his combo count still. The one signature in the window was the Jigglypuff's: shielding, she went
from Guard (179) to GuardSetOff (181) on f4718, a fresh freeze of 5, unhurt. (Read off the frame cache,
`.cache/debug/frame-dump.mjs` and `wf-f4718-post.mjs`; the damages off the disc tables and the rebuilt stale table,
`wf-f4718-moves.mjs` and `wf-f4718-stale.mjs`.) What hit her shield is inferred, not checked against the hitboxes'
positions: a hitbox new on f4718, her teammate the Sheik's back aerial on its first active frame — the Falcon's had
been out since f4712, he and she motionless, without touching it.

**What the game does** (the decomp at 79b13a3). A hit on a shield puts its damage, a whole number, in the shielder's
`x19A4` where it is more than what is there — `ftColl_80076CBC` for a fighter's hitbox, `ftColl_80077688` for an
item's (`ft/ftcoll.c`; the field's meaning read off its use beside the shield's damage, not off a name) — and
`Fighter_procCollResolve` (`ft/fighter.c`) reads it in its chain of `else if`s, after the branch for damage taken
(`dmg.kb_applied`) and before the one for damage dealt (`dmg.x1914`, which calls `deal_dmg_cb`): it calls the shield's
hit callback, or `ftCo_80098B20` where the shield broke, and the shielder is then frozen by `ftCommon_CalcHitlag` on
`x19A4`, as a hit's freeze is set. They took no damage, and nothing of theirs landed. The callback the guard states
register through `ftColl_8007B1B8`, `ftCo_80092E50` (`ftCo_Guard.c`), puts the shielder in GuardSetOff (181, inside
`GUARD_RANGE`, 178-182), or a Yoshi in his own GuardDamage, 344 (`ftYs_Shield_8012C600`, `ftyoshiguard.c`, changing his
state to 0x158; his guard states, 341-345, in `src/data/special-states.json`); a break puts them in ShieldBreakFly, 205
(`ftCo_80098B20`, `ftCo_ShieldBreakFly.c`). `connectedThisFrame` already refused the guard states for a freeze of
one's own (`ownFreezePossible`; the comment above it counts a shielder as the frozen bystander beside a victim at least
454 times over the first 400 replays, `scripts/probe-attacker-freeze.mjs`). The landed signature's
`bodyLandedSomething` took any fresh, unhurt freeze as a landing.

**Counted before it was built** (in scratch, by the residue investigation of 28 Oct 2026, not by the harness). Its
copy of the resolver with `GUARD_RANGE` alone (`.cache/debug/wf-f4718-ra-guard.mjs`) re-resolved, blinded, the 981
hits able to reach the signature rule in `.cache/answers-ptxd`, `answers-older-ptxd` and `answers-new-ptxd`
(`wf-f4718-net.mjs`, its output in `wf-f4718-net-0.txt` to `-2.txt`): f4718 wrong to right, by the launch rule;
20220602T173530 f685 (replays 3000-5356) and 20220701T210727 f1652 (replays 1-600) open to right, by the contested
signature, a second fighter showing — a Falco, a Fox — gone with his shield's freeze; 20220327T010253 f197 (replays
3000-5356) wrong to open, a Fox's shield-stun freeze (Guard to GuardSetOff, 4, unhurt) read as his landing and the
launch rule not answering there; 20261022T193049 f4476 (the second set) a right answer moved from the launch rule to
the contested signature, the same player, a Nana's freeze in GuardSetOff (6, on f4475) gone; nothing right lost. The
refuting check walked the 975 such hits of the shtx sets (`wf-f4718-ref-walk.mjs`, `wf-f4718-ref-walk.txt`): the
fighters showing a signature changed on the same five, each re-resolved to the same transition, and on one more, three
to two, whose answer stayed (20260808T125936 f4569). The cost check (`wf-f4718-cost-walk.mjs`, its output in
`wf-f4718-cost-*.txt`) re-ran every hit within a frame of a body the two readings differ on, over the main collection's
scored replays, the second set and four 300-replay slices of the older ones, 1,165 games: 5,226 hits in reach, all but
8 answered by rules asked before the signature, and no change the net had not found. The wider gate, `ownFreezePossible`
itself (`wf-f4718-ra-own.mjs`), answered two open hits more — 20221203T002146 f6824 and 20221217T230039 f7639 (replays
1-600), clank freezes (ReboundStop, 237) by the investigation's frame dumps — but turned a right answer open,
20220423T224141 f10153 (replays 3000-5356): a Jigglypuff knocked out of her pummel into a damage state, frozen 3 unhurt
for her pummel's own landing, as the knocked-pummel reading has it. It was not built.

**Built** (`shieldHitState`, read by `bodyLandedSomething`; the `lastAttackLanded` and combo-count readings
untouched): a fresh, unhurt freeze is not a landing where the fighter froze in a guard state (`GUARD_RANGE`), in
ShieldBreakFly, or, a Yoshi, in his guard states 341-345 — Popo and Nana alike, each read under the slot's character.
ShieldBreakFly and Yoshi's states go beyond the copy the investigators measured: the refuting check found `GUARD_RANGE`
missed them, the same branch of `Fighter_procCollResolve` freezing a fighter in them, and no fresh unhurt freeze in
either in the window of any of the 975 hits. Counted in scratch as it was built (29 Oct 2026,
`.cache/debug/port-yoshi.mjs` and `port-break.mjs`), the freezes are there: of 377 fresh unhurt freezes a Yoshi showed
in his guard states over the 81 Yoshi games of both sets, 376 were in GuardDamage; of 12 entries to ShieldBreakFly over
the first 2,000 replays and the second set's Yoshi games, 8 froze afresh, unhurt, for 4 to 12 frames, and 4 froze
nothing — a shield run down rather than hit, a guess. The review of 29 Oct 2026 found no defect in it: it read the
decomp cited here at 79b13a3 again, found nothing that differs from c14454d with the reading off, and no other reading
of the investigation changing `bodyLandedSomething` or `landedSomething`.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together — the rx28 arm
against shtx, both scored sets and the older replays (`.cache/full-rx28`, `full-new-rx28` and `precision-*-rx28.txt`,
each against its shtx files) — every changed answer re-run under each alone (`.cache/debug/attr-rx28/join.txt`; this
reading's answers alone in `guard-not-landing.json` beside it): alone it changed the five answers the copy had — f4718
wrong to right, by the launch rule; f685 and f1652 open to right, by the contested signature; f4476's right answer
moved from the launch rule to the contested signature, the same player; and f197 wrong to open, which with every
reading on is answered right by exact damage instead, the climbers' stale table holding Nana's pushes
(`climber-instances`, `src/staleMoves.mjs`). So none of the 768 changed answers is owed to ShieldBreakFly or Yoshi's
guard states — inferred from the five being the copy's own, and every one of the 768 being given by some reading alone
or a pair. With all on, nothing anywhere turned wrong or open. `SDS_NO_GUARD_NOT_LANDING=1` turns it off.

**Not read.** `connectedThisFrame` and `ownFreezePossible` refuse neither ShieldBreakFly nor a Yoshi's guard states.
A clank's freeze (ReboundStop, 237) still counts as a signature, though by `ownFreezePossible`'s comment two attacks
that collide freeze both players without either landing: f6824 and f7639, which only the wider gate answered, are open
in the rx28 arm (`.cache/answers-rx28`; *f7639 answered since by the record narrowing its tie, f6824 still open, 30
Oct 2026, "The older replays' open hits, read", below*). A fighter whose hitbox meets a shield freezes too, unhurt,
where nothing
earlier in the chain applies, from the shield hit's damage kept in their own `x1924` (`ftColl_80076CBC`; the last
branch of `Fighter_procCollResolve`, read at 79b13a3), and still reads as a signature — a landing, though on a shield
rather than on the victim; not counted. And the census (`scripts/census-residue.mjs`) counts any fresh, unhurt freeze
as `connected`, shield stun included, so its `guessBusy`, `guessIdle` and `twoHits` classes can misfile a hit like
this one — the older ledger filed f4718 as `guessBusy` (`.cache/ledger-older-ptxd.txt`), its connected guess the
Jigglypuff's shield; not changed.

### The one fresh freeze, past the reach table — shipped

*20 Oct 2026, from the guesses (`guessIdle`).* 20250421T204258 f6599: a Marth's forward tilt took a Donkey Kong for
13.00 at 38.1 units, both freezing 7, the only damage on the frame. Move timing gave it to a Captain Falcon still
frozen from hitting a Sheik three frames before, his up aerial out and in reach, the Marth being past the 36.6 his
forward tilt's reach entry allows (`src/data/move-reach.json`: the third-farthest clean connect measured, plus 0.5, so
the farthest two are past it by construction).

**A countdown does not rule a fighter out.** `Fighter_procCollResolve` (`ft/fighter.c` at 79b13a3) sets a fighter's
hitlag from the damage they dealt that frame, which reads as though a frozen attacker's landing hit would restart
their freeze. Measured (`scripts/probe-countdown-landing.mjs`, every scoreable replay): of 173,528 hits that froze
their victim afresh, the named attacker's own freeze started or restarted on 173,157, was absent on 14,010 —
projectiles and throws — and only counted down on **361**, 173 of them still in the move that froze them and having
hurt somebody else when it began: a hitbox catching a second fighter while its owner stays frozen, as `ownHitlag`'s
comment records. So the Falcon's countdown did not show he landed nothing, and the third pass's "your hitbox did not
land" preference would be wrong on those.

**The fresh freeze does.** A fighter frozen afresh and unhurt, on a frame where the only fighter hurt is this
victim — no shield frozen, nobody recoiling from a clank, no item about — has nothing else to have landed on.
Measured before it was built (`scripts/probe-sole-connector.mjs`, every scoreable replay): where the victim froze
afresh for one hit's damage, exactly one other fighter froze afresh unhurt, nobody else was hurt, no shield froze and
nobody clanked, that fighter's freeze fitting the victim's, the record names them on **198 of 198** past the reach the
rules allow with no item near, and 13 of 13 with one; in reach, on 143,942 of 143,966, the 24 thrown bodies and
holders frozen with the fighter they hold, which the game credits elsewhere.

**Built:** `resolveViaSoleFreeze`, first on the general path, past reach only and with no item near, as the probe
found it. Measured with the other three (`.cache/full-x4` against
`.cache/full-ptd`), every answer compared and each changed one put to the change that made it by re-running the hit
under each alone: it answers 189 labelled hits over the scoreable replays, every one right — f6599, and 188 the landed
signature, the launch, exact damage and move timing had right already; over replays 1-600 an open hit answered
(20221212T174632 f2291) and 81 right answers moved, over the older replays 511, the same player each. Nothing
anywhere turned wrong or open. `SDS_NO_SOLE_FREEZE=1` turns it off.

**The reach table rebuilt on five times the replays — measured, not built** (23 Oct 2026). Three of the ledger's last six
are a move landing past the reach the rules allow it: 20250428T192741 f8331, a Marth's back aerial at 34.0; 20260722T122912
f9845, a Falco's forward tilt at 30.4 on a held Jigglypuff; and 20250424T204135 f7209, a Ganondorf's down smash's tip at
33.3 on a Falco ~~lying down~~ *airborne in DownDamageD (section 2's superseded note)*. `src/data/move-reach.json` was built from replays 601-1400; re-run over every
replay outside both scored slices (`scripts/probe-move-reach.mjs` over 1401-1700 and 3001-5362 beside the old four,
`.cache/reach`; `scripts/build-move-reach.mjs --min 20 --kth 3 --dry`, `.cache/reach/build-v2-dry.txt`), the same rule
adds 58 moves and lengthens 28, none shortened — and reaches none of the three: the back aerial comes to 32.8 (1,313
clean connects, the farthest 34.1, 33.7, 32.3), the forward tilt to 30.3 (213; 34.8, 31.3, 29.8), and the down smash
still has fewer than 20 connects. They are hits farther out than the third-farthest rule allows by construction, which
only the hitboxes' real positions — their bones', in the animations on the disc, which this project does not read —
could speak for. A rule that moves 86 moves' reach and answers none of the hits that prompted it is not built.
*All three answered since by what the game wrote on each frame rather than by reach, and the hitboxes' real positions
read off the disc in scratch (30 Oct 2026; "The last three past the reach", below).*

**Read beside it, not built.** Two errors past the reach table that it does not reach. 20250428T192741 f8331: a
Marth's back aerial on a Ganondorf at 34.0 units — the back aerial has no reach entry, so 30 — on a frame the other
Marth took 24.52 and froze 7, at least two hits, so the far Marth's freeze does not single the Ganondorf out (whose
the other Marth's hits were is not read; *read since: the Ganondorf's up-aerial 12 and the far Marth's back-aerial 13,
"The last three past the reach", below*); exact damage gave it to that other Marth, his forward aerial on its first
active frame (4 of 4-7) 20.5 units off. 20260722T122912 f9845: a Falco's
forward tilt on a Jigglypuff a Marth held, 30.4 units off — the tilt has no entry either — its 9 halved to 4.50, the
Marth frozen with her (2b's shared freeze); the pairing gave it to the Marth, though every Melee pummel is 3 and none
deals 4.50. The reach table is measured body to body over every victim, so a big or a held victim's hurtbox sits
further out than it assumes; reading that is geometry, not built. *Measured since, and deleted (22 Oct 2026): turning
the pairing down where its holder could only be holding or pummelling and the damage was more than a pummel's 3
staled (`SDS_EXPERIMENTS=pairing-pummel-cap`, `.cache/full-ppc` against `.cache/full-jbs`) answered f9845 and left an
error open (20220721T215528 f2138), and turned three right answers open: two labelled (20220327T010253 f495,
20230104T212508 f136) and a broken one, 20250413T181415 f6786 — a Marth on his pummel's hit frame dealing 3.55 to the
fighter he held, and the same instance 4.10 to a Fox beside him the next frame. "Every Melee pummel is 3" is not
what this Marth's pummel lands, and why is not read.*
*f2138 read since (29 Oct 2026; "Two hits on a held fighter, every one halved but the holder's", below): the Marth's
pummel and a Fox's down aerial, halved, on the Sheik he held, the Fox her teammate — two hits, which the split asked
with the holder answers right (`.cache/answers-older-rx28`); f9845 and f6786 it leaves as they were
(`.cache/answers-rx28` against `.cache/answers-shtx`).*
*f8331 and f9845 answered since (30 Oct 2026; "The last three past the reach", below): the Ganondorf's launch is the
back aerial's, and the Falco's own `lastAttackLanded` shows his landing on the held Jigglypuff.*

### The last three past the reach, read by what the game wrote — shipped

*30 Oct 2026, from the main set's ledger, its last three hits.* All three were a move landing farther out than the reach
the rules allow ("The reach table rebuilt on five times the replays", above): 20250428T192741 f8331, a Marth's back
aerial at 34.0; 20260722T122912 f9845, a Falco's forward tilt at 30.4 on a held Jigglypuff; and 20250424T204135 f7209, a
Ganondorf's down smash's tip at 33.3. A read-only investigation (29-30 Oct 2026; its scratch under `.cache/debug/rch-*`)
asked two things of them: where the hitboxes really were, computed off the disc ("A geometry reader, built in scratch",
below: it can be done, and is not built), and what else the game wrote on each frame. The second gave each hit a
reading that needs no reach at all. A review of the build (`.cache/debug/rchrev-*`) checked the port against the
scratch it came from, every claim against its source, and each reading against the ways the game could meet it with
another attacker, and narrowed all three.

**f7209 is a tip.** On f7204 the Ganondorf's uncharged down smash (`PlGn.dat` subaction 67, `scripts/dump-subaction.mjs`:
hitboxes 0 and 1, 8 each, out on frames 19-22, size 3.52, angle 160; on bones 12 and 13 by `framedata-disc.json`) took a
Sheik for 8.00, freezing them both 5, his counter holding at 19 through f7208. On f7205 its front kick, frozen in place,
froze the Falco 4 without damage, 33.3 units off, the record moving to the Ganondorf's instance; and 4.00 landed on f7209
with no freeze and no new launch — his vector one frame's 0.051 shorter and turned about 17.6°, DI's shape, inferred and
not read. Read off doldecomp/melee master 598987c (the files cited the same at 79b13a3, by the review): a tip is tested
against `ftCommonData` `x7A8` — in `ftColl_80076ED8` for a fighter's hitbox, `ftColl_80077C60` for an item's — 0.01 off
`PlCo.dat`, read in scratch (`.cache/debug/rch-channels-b-common.mjs`; `scripts/read-ftcommondata.mjs` does not print
it); where `coll_distance` is under it, `ftColl_80076ED8` logs half the hit's damage (at least 1), freezes the victim by
that half, and writes nothing to the attacker's `x1914`, so the tip does not freeze its attacker; and
`Fighter_procCollResolve` counts `x189C` down and lands the half through `ftColl_8007BE3C` when it runs out with no
knockback applied. Half of 8 at 1.00 is 4.00. The Falco's state changed to Fall on f7209 because his 14-frame DownDamageD
animation ended (`PlFcAJ.dat`, read in scratch, `.cache/debug/rch-channels-b-anim.mjs`), not because of the hit. No item
was listed, the Fox was in Wait and the Sheik in DamageFlyN: the kick was the only hitbox out.

**f9845 is a held fighter's landing.** The Falco's forward tilt (AttackS3S, `PlFc.dat` subaction 55: three 9s on frames
5-9) was at counter 6 on the frame the Jigglypuff a Marth held took 4.50: 9 halved for the hold (`inlineB3`, `ftcoll.c`),
at 1.00. The Falco froze 4 afresh and unhurt — `x1914` is the whole of the halved damage, and an unhalved 9 would have
frozen him 6 — and his `lastAttackLanded` turned 0 to 7 on the frame, his combo count 0 to 1. The Marth froze 4 by
`ftCo_8008EC90`'s shared freeze (`ftCo_Damage.c`), which makes no launch: the Jigglypuff's is (0, 0). His pummel cannot
have landed: CatchAttack (`PlMs.dat` subaction 245) makes its 3 on frame 6 and clears it on frame 7, and his counter was
7. **Who writes `lastAttackLanded`**, read by a code search over the decomp (30 Oct 2026), with what the review read
beside it: `lastAttackLanded` and `currentComboCount` are `x208C` and `x2090` (slippi-ssbm-asm
`Recording/SendGamePostFrame.asm` at 3948055; slippi-js's `slpReader.cjs` reads them at 0x1E and 0x1F). `x208C` is
written only by `ftColl_800763C0` (`ft/ft_0763.c`) and `fighter.c`'s init: where the attacker's last victim (`x2094`) is
empty, `x208C` takes the move and `x2090` 1; where it is the fighter now hit, the same move raises `x2090` and another
sets `x208C`, `x2090` 0; where it is another fighter, nothing is written. It is reached from `ftColl_8007891C` — called
from `ftColl_80076ED8` as a fighter's hitbox lands on a hurtbox, beside the damage log, and there too where the struck
fighter absorbs it (`x221C_b4`, set only by a Kirby's Stone, `ftkirbyspeciallw.c`, nothing logged); from a tip's delayed
landing (`ftColl_8007BE3C`); and from `ftCo_Throw`, `ftCo_Thrown` and `ftCo_CaptureCut` — and through `ftColl_8007646C`
for an item's owner. A shield hit never writes it. For a thrown body's hitbox or a Kirby's star, the fighter landing is
the body itself, the hit logged to its thrower or the Kirby, its own `x208C` turning to 1 — measured on the five flyers
of "A thrown body's own hitbox, read off the disc" (above); the star's read off the decomp (`ftkirbyspecialn.c` makes the
Kirby its owner, by the review), not measured.

**f8331 is in the launch.** The Ganondorf took 13.00, freezing 7, and exact damage gave it to the opposing Marth, whose
forward aerial's 13 fits at 1.00; the Ganondorf's teammate Marth's back aerial's 13 fits too, but 34.02 units off, past
the radius. The Ganondorf's launch, 4.16877 at 45 degrees, is the back aerial's 13-box (angle 361, growth 70, base 30) at
percent 137 and weight 109 to float precision; none of the forward aerial's boxes makes it (3.59061, 3.09789, and its
13-box 4.52877). The opposing Marth's own 24.52 that frame is the Ganondorf's up-aerial 12 at 0.96 (11.52) and the back
aerial's 13.00, and his launch is the Ganondorf's 12-box's: the back aerial landed on both. All computed with
`src/knockback.mjs` (`.cache/debug/rch-channels-a-f8331-launch.mjs`). The opposing Marth's `lastAttackLanded` stood at 10,
which says he landed nothing only if his `x2094` was empty — inferred from the hitstun bits and from his landing nothing
since before f7900, not read. The record names the teammate: friendly fire.

**Built**, each behind its own switch:
- **The sole hitbox's tip** (`soleHitboxOut`, in `phantomExactFits`; `SDS_NO_SOLE_HITBOX_TIP=1`). Where nothing within
  reach fits a tip's half and exactly one fighter past it does, their hitbox on the freeze's own first frame (the tip is
  logged in that frame's collision), that fighter is credited where theirs is the only hitbox that can have been out
  then: no item listed from the frame before it to the frame the half lands; no Ice Climbers in the game; every other
  fighter but the victim on no active frame of any move over the lookback, in no throw (not every throw's hitboxes have
  a window — Mario's four have none — and a thrower owns the hitbox their victim's thrown script makes), not thrown nor
  flying from a throw (`throwerOf`), not a Kirby's star, and neither hurt nor frozen afresh on that frame (every
  fighter's `Fighter_procAttackColl`, priority 13, runs before any `Fighter_procCollResolve`, 14, and Slippi records the
  post after both: its hook at 0x8006DA34, inside `Fighter_procCamera` by the decomp's `config/GALE01/symbols.txt`);
  and the victim neither held nor thrown, for those tests skip the victim. No radius is widened. Counted first in
  scratch (`.cache/debug/rch-channels-b-tips.mjs`, the replays of both scored sets that carry the record), by the
  active-frame and hurt-or-frozen tests alone: of 314 tips with no item listed and no Ice Climbers in the game, the
  record's fighter is the only one with a hitbox visibly out on 229, another fighter on 0, two or more on 84, and none
  on 1 — 20261020T161913 f4337, the thrown Jigglypuff's `TMarioThrowB` 8 (`PlMr.dat` subaction 263), the Mario's, which
  no window covers. Without the hurt-or-frozen clause the walk (`.cache/debug/rch-channels-b-walk.mjs`) also gave
  20260715T160622 f1101 to a Sheik 89 units off — a Samus's neutral aerial had tipped a Marth on the frame his down
  aerial hit her — a net 0; the clause was drawn from that one cost.
- **The held fighter's landing** (`resolveViaHeldLanding`, in the held branch after the held split and before the
  pairing; `SDS_NO_HELD_LANDING=1`). The victim held on the frame and the one before, hurt and frozen afresh; exactly one
  holder grabbing on both frames (the throws included), not on their pummel's hit frame — the vendored window
  (`getPummelHitFrame`) is the disc's CatchAttack window, start and end, for every fighter file (the review's
  `.cache/debug/rchrev-provenance-pummel.mjs`), its loop length still the vendored table's; nobody else hurt, Nana
  included; no Kirby in his Stone (`KIRBY_STONE_STATES`, move 21 by `src/data/move-ids.json`); exactly one other fighter
  frozen afresh and unhurt, no body thrown nor a star, whose `lastAttackLanded` is a move past 1 and turned on the
  frame, or whose combo count rose; and nobody else frozen afresh. Counted first in scratch
  (`.cache/debug/rch-channels-a-walk.mjs` over the rows held on both frames in the answers at ac62744): the condition
  held on 986, and it names the record's or `lastHitBy`'s attacker on all 351 that carry a truth.
- **The exact-damage launch overrule** (`exactLaunchOverrule`, around the general path's exact damage;
  `SDS_NO_EXACT_LAUNCH_OVERRULE=1`): move timing's launch overrule asked of exact damage — the fit's move cannot have
  produced the launch's speed (its direction is not read), exactly one other fighter's move can, that fighter frozen
  afresh — only where the frame changed the launch more than one frame's slowing can (`launchWritten`: not standing as
  the frame before's, nor shortened, a component at a time and keeping its sign, by no more than
  max(`LAUNCH_DECAY`, the largest traction) + 0.002, 0.102, whoever the victim); on a victim free on both frames (thrown
  read on the frame before, as exact damage's held flag reads it); and where the fit was a fighter's own move, not an
  item the fitted fighter owns listed on either frame, nor an Ice Climbers' port, whose fit can be Nana's. Counted first
  in scratch over every exact-damage row of the answers at ac62744: without the first two guards it fired four times and
  was right once — 20221126T180959 f6221, a Fox's up-throw shot, which carries no knockback, on a Jigglypuff whose throw
  launch was decaying; 20250412T210830 f5222, a flinchless 8.28 whose victim's vector stood from an earlier hit;
  20230114T234425 f392, a Jigglypuff just let go of a hold, `launchFits` reading its stale floor against the halved
  damage — and those two guards, drawn from the three, refuse them and still name the teammate on f8331. Over 785,795
  exact-damage answers in both scored sets and the older replays (`.cache/debug/rch-critic-launch-census.mjs`, its
  outputs `rch-critic-lc-doubles-0` to `-5.json` and `rch-critic-lc-new.json`: 785,668 right, 1 wrong, 126 unscored),
  `launchFits` is false on 10,900 of the right ones, about 1.4% — a poor veto on its own — and the overrule's
  conjunction holds on 3 of the 3,445 among them whose launch was not written or whose victim was not free (the three
  costs), on 0 of the 7,455 with a written launch on a free victim, and on f8331, the census's one wrong exact-damage
  answer. Its guarded population is one hit.

The review's narrowings came after the arm below — the tip's first frame and the star; the landing past 1, the body,
the star and the Stone; the launch's own-move guard — each a way the game could meet a reading with another attacker,
read off the decomp (`.cache/debug/rchrev-reports.txt`), none met on any frame the arm reached. Each only takes answers
away.

**Measured** (`SDS_EXPERIMENTS=sole-hitbox-tip,held-landing,exact-launch-overrule`, before the narrowings: the main
collection in `.cache/full-rch` against `.cache/full-pkcd`, the second set in `.cache/full-new-rch` against
`full-new-pkcd`, the older replays in `.cache/precision-*-rch.txt` against `-pkcd.txt`, every answer compared, each
changed answer re-run under each switch alone, `.cache/debug/attr-rch/join.txt`): four answers changed, each by one
switch alone — f7209 open → right by the tip (flinchless 3,482 / 0, 1 open → **3,483 / 0, none open**), f8331 wrong →
right by the launch and f9845 wrong → right by the landing (labelled 197,523 / 2 → **197,525 / 0**), and 20220601T174041
f8156, which no truth scores, from the pairing's holder to a Sheik by the landing. Broken 7,171 / 0, the second set and
every older range unchanged; nothing anywhere turned wrong or open. Made the default with the narrowings
(`.cache/full-rchd`, `full-new-rchd` and `precision-*-rchd.txt`), identical to the experiment's arm answer for answer,
888,807 answers. The ledger: 3 → **0**, and the second set's and the older replays' both 0
(`.cache/ledger-full-rchd.txt`, `ledger-full-new-rchd.txt`, `ledger-older-rchd.txt`). **No hit of either scored set is
wrong or left open.** The older replays still leave 16, 30 and 36 hits open over 0-600, 600-1700 and 3000-5356
(`.cache/precision-*-rchd.txt`), which ~~no ledger here lists~~ *the older ledger lists since
(`.cache/ledger-older-open-rchd.txt`; "What remains: the residue ledger", the older replays' open hits)*. *57 since,
12, 24 and 21 (30 Oct 2026; "The older replays' open hits, read", below; `.cache/ledger-older-open-b1.txt`).*

**A geometry reader, built in scratch and validated — not built** (29-30 Oct 2026; `.cache/debug/rch-geometry-*`). It
poses a fighter's parts off the disc — the costume's joint tree (`Pl??Nr.dat`, walked depth first as
`ftParts_SetupParts` walks it), the figatrees in `Pl??AJ.dat` by the state's animation (common states mapped off
`ftmotionstates.c`, specials off `src/data/special-states.json`), blended by `ftData`+0x10's length, the root turned by
the facing its state began with and scaled by the fighter's model scaling (`co_attrs` +0x8C: Marth 1.15, Ganondorf 1.08,
Sheik 1.40) — and the hurtboxes off `ftData`+0x30, and measures the closest approach of a hitbox swept from its last
position to each hurtbox capsule, as `lbColl_80006E58` does. Two things it read that nothing here had: a hitbox's offsets
go in crosswise — `ftAction_8007121C` puts the command's z offset in the bone's x and its x offset in the bone's z, so
`framedata-disc.json`'s `zOffset` is the offset along the bone (read off the decomp, and borne out by the validation) —
and the hurtbox loop stops at the first hurtbox in table order a hitbox meets, a tip included (`ftColl_80078C70`), which
on 4 of 18 phantom hits blocked a deeper overlap on a later hurtbox (1.09 to 2.82). Measured over `lastHitBy` truth:
certain clean connects overlap on 842 of 869 (Marth's forward and back aerials, 120 games), 66 of 68 (Falco's forward
tilt, 320) and 116 of 121 (Ganondorf's down smash, 303), the worst short by 3.45; near misses overlap on 5 of 4,592, 1
of 318 and 1 of 691; 18 phantom hits fall within ±0.034 of contact, read on the victim's freeze frame — three times the
game's 0.01 band, so it cannot tell a tip from a shallow full hit on its own. On the three hits: the back aerial's tipper
1.37 inside the Ganondorf's left foot, every forward-aerial hitbox at least 6.55 clear; the tilt's tip 0.26 inside the
Jigglypuff's body (a captured fighter's attachment to its grabber not modelled, so that corroborates only); the kick's
tip 0.0025 inside the Falco's left foot on f7205, 1.45 clear on f7204. Not modelled: a state changing on the hit frame
(a KneeBend into a jump), procedural rotation in damage states, thrown states' remapped animation, a captured fighter's
attachment, walk mixing, explicit blend lengths, foot IK, ledge and respawn intangibility, the Links' and Kirby's
inserted parts. A veto at a clearance past 3.5 would turn away 43 right answers in the main set, 67 in the older replays
and 2 in the second (`.cache/debug/rch-geometry-costwalk.mjs`, an upper bound off the answer rows), mostly victims in
KneeBend or intangible by their script; a contest between two exact fits, a tip found by geometry, and a held victim
reached by another fighter's hitbox were proposed and not walked. It is not built: no rule reads it, and its FObj and
spline code, ported from the decomp, would be rewritten as this project's own before anything of it is committed.

> **Since (30 Oct 2026): rewritten as this project's own, in `scripts/lib/geometry.mjs` (with `scripts/lib/disc.mjs`,
> the disc and executable reader it uses), and still read by no rule.** It was rewritten from what the game computes,
> not from the scratch's port. A review then rebuilt its keyframe interpreter, slerp and blend so that none follows the
> decomp's control flow, and showed the result bit-identical to the version before the review over 60,253,073 track
> samples and 35,545 poses (`.cache/debug/geo-equal-tracks.mjs`, `geo-equal-poses.mjs`). Against the scratch reader,
> every validation population and phantom reading above is reproduced (`.cache/debug/geo-validate4.mjs`,
> `geo-phantoms.mjs`, `geo-val4-compare.mjs`): every part of all 26 fighters and Nana in 7,109 animations within 1.4e-4,
> the difference being the scratch's single-precision spline steps. The rewrite found five places where the scratch was
> wrong, each re-read against its source by the review:
> - **The hitbox unit.** `ftAction_8007121C` scales a hitbox command's size and offsets by 0.003906, the constant 0x3B7FFBCE
>   it loads off the executable (`.cache/debug/geo-dolconst2.mjs`), not by 1/256 as `framedata-disc.json`'s figures are
>   stored. They are 0.0064% too large, which moves a clearance by up to 8.2e-4.
> - **Command 28 sets only the first hurtbox on the part.** `ftColl_8007B128` returns after the first match. This bears
>   only on Fox's and Mr. Game & Watch's up smash, which have two hurtboxes on that part: two certain clean connects the
>   scratch had short (+0.63, +0.60) overlap (−1.39, −0.99).
> - **The item-holding part is scaled by 1/model scaling.** `ftCommon_8007F6A4`, called from `ftAnim_8006FA58` and
>   `8006FB88`, sets it. Read off the decomp, not measured: the scratch misplaced item swings, Mr. Game & Watch's jabs and
>   Ness's bat by up to 6.66 (Pichu).
> - **The slerp.** `QuatSlerp` is true slerp unless the cosine is within 1e-10 of 1.
> - **The capsule test.** `lbColl_80006E58`'s own closest-point method and broad phase, where the scratch had a generic
>   segment distance; they agree but at degenerate thresholds.
>
> Its use on the open hits: the read-only investigation of the 82 older open hits and the second set's new one (30 Oct
> 2026, `.cache/debug/op-result.json`, each group's findings and its refuter's verdicts) found it needed for at most one of
> 83, 20221216T173041 f11533, where the screw attack's box that lands is decided by where its boxes are. It corroborated
> readings on most of the rest. It also misled twice:
> - 20220423T224452 f4535: it put the up aerial 6.28 clear of a fighter caught that frame, who is snapped to the hold
>   (posed in `CapturePulledLw`, 0.92 inside).
> - 20230111T154019 f758 and 20220629T233614 f12119: a PK Fire pillar's box landed 20.3 units from the pillar's listed
>   root, and the bolt 9.0 from where its pillar appeared. Both read off the launches, exact; a veto on listed item
>   positions would have refused both right answers.
>
> So it stands as a tool for reading a hit, not a rule.

**Not read, or not covered.**
- 20220601T174041 f8156 (older replays, no truth): the landing gives a held Jigglypuff's 0.50, a 1 halved, to a Sheik
  whose rapid jab's `lastAttackLanded` turned 9 to 5 on the frame, her freeze a halved 1's, the holder's pummel off its
  window; but the Sheik stood 33.3 units from the held fighter, a Captain Falcon shielding between them whose shield-off
  countdown fell 3 to 2, his shield not hit again — so her fresh freeze is a landing. Nothing here explains the
  distance, and the rule has no reach test: its premise is `x208C` alone.
- `launchFits` does not ask whether the frame wrote the vector it reads (f5222: move timing's overrule and the launch
  rule both read a standing vector as a new launch, seen in a trace, not walked), and reads its stale floor against the
  halved damage on a victim held the frame before (f392). Putting either inside `launchFits` would change every launch
  rule; leads, not measured. `launchWritten` is weak: on frames with no hit it passes about 170 to 190 a game (the
  review's `.cache/debug/rchrev-provenance-bounce2.mjs`, two games), vectors turned or shortened as a freeze ends or
  dropped to zero.
- A tip's half pushes the stale queue when it lands (`ftColl_8007BE3C` → `ftColl_8007891C`, which reads the attacker's
  attack id, `x2068`, then), so an attacker on another move by then would push that move. Corroborated, not checked
  against `src/staleMoves.mjs`: at the landing the attacker's `lastAttackLanded` takes the id they hold then — the
  Samus's 14 → 1 at f1101, in DamageAir3; the Mario's 13 → 54 at f4341, in ThrowB (the review's reading of the posts).
- Proposed by the review and not built: the lander's freeze equal to the victim's; bodies thrown by throws `throwerOf`
  does not know (command grabs, the barrel, a Kirby's spit); an absolute distance cap on the tip; the hitboxes no window
  covers beyond the star and the throws — a Link's down aerial re-made after a bounce, an item made and removed inside
  one frame, a state run past its animation's length — which the census bounds; and for the launch, its direction, a
  far cap, and a fighter mid-throw.
- Asking a resolver copy some of a game's hits first and then every hit in order moved three right answers between
  methods (20260722T122912 f1205, f1746, f5101: exact damage to move timing, the same player each) with no rule changed
  (`.cache/debug/rch-channels-a-walk-control.txt`). Where the order dependence lives is not read. The harnesses ask in
  order, so their figures are unaffected. *One place it lives, found since (30 Oct 2026, by the build of "The older
  replays' open hits, read", below; `.cache/debug/buildD-leak.mjs`): how far the stale-move simulator has been walked
  — a back aerial's factor at 20221217T230039 f1133 is 1 asked fresh and 0.91 once every row of the game has been
  asked. Whether it is these three's is not read.*

### The older replays' open hits, read — the first sixteen shipped

*30 Oct 2026, from the older replays' open hits.* At 2eafd36 the precision harness left 82 labelled hits of the older
replays open — 16, 30 and 36 over replays 0-600, 600-1700 and 3000-5356, scored against `lastHitBy`
(`.cache/precision-*-rchd.txt`) — which the census classed item 40, notUnderstood 13, twoHits 11, throw 7, dataGap 7,
and one each of holder, commandGrab, tick1 and noFreeze (`.cache/ledger-older-open-rchd.txt`; "What remains", the older
replays' open hits). Beside them the second set's 45 new games left one, 20261029T224333 f6289, a flinchless 1.00 the
record names (`.cache/full-new-head30`). A read-only investigation (30 Oct 2026; `.cache/debug/op-result.json`, its
scratch `.cache/debug/opA-*` to `opF-*`) took the 83 in six groups — A, the item hits whose truth is a Sheik (14); B,
the items of the Links, Young Links, Yoshis and Ice Climbers (17); C, the other items (17); D, the two-hit frames, a
holder, a command grab and a hit with no freeze (14); E, notUnderstood (13); F, the throws and f6289 (8) — and wrote for
each hit what happened, a reading with its provenance, and, where it could, a count in scratch. A verifier per group
then tried to refute each, re-reading it off the frame cache, the disc, the decomp and `src/knockback.mjs`: 68 readings
stood, 13 were weakened (the mechanism corrected or narrowed, the truth kept) and 2 refuted, both group A's (below). No
truth fell. Where `lastHitBy` did not turn on the frame — on 8 of group D's 14, 8 of B's 17, four of A's (f6824, f6787,
f269 and f272), two of C's (f7972 and f5657), f2733 in E and f9163 in F — it already named the truth, which then rests
on the recorded launch, a fighter's `lastAttackLanded` or combo count, the knockback order or elimination, as each
verifier read it; f5657's only probably, by its verifier. The investigation's use of the geometry reader is recorded
above ("The last three past the reach", its since note): needed for at most one of the 83.

The readings of groups D and F and four of E's (20221203T004028 f5863, 20230114T154717 f5308, 20220424T215332 f3719,
20220620T133843 f2720), 26 hits, were built by three batches (`.cache/debug/build-flags.json`, `build-F.json` and
`build-D.json`, joined in `build1-result.json`) as sixteen readings, each behind its own switch; a review of each batch
read every reading against its source and against the ways another attacker could meet it, and its guards were applied,
each re-counted, before the harness ran — narrowings, beside one reading added at the review's ask (exact-tie-spent) and
one widened (landing-crouch reading Nana). A count called "in scratch" below re-asked every answer row of the population
it names, blinded as each harness blinds it, the reading switched on alone against the same rows with it off, each
batch's control reproducing the answer files at 2eafd36 (`.cache/answers-rchd`, `answers-older-rchd`,
`answers-new-head30`): it says what the reading changes there, and is not the harness. Groups A, B and C and nine of E's
hits are not among the sixteen ("What is left", at the end).

**A hitbox's ground and air bits** (`hitbox-ground-air`: `hitboxGroundAir`, `victimSideAtHit`;
`SDS_NO_HITBOX_GROUND_AIR=1`). Every hitbox command carries hit_grounded and hit_aerial, the last two bits of its fifth
and last word (`spawn_hitbox_4`, `lb/types.h` at doldecomp master 598987c); `ftAction_8007121C` copies them to the
hitbox's `x40_b3` and `x40_b2`, and `ftColl_80078C70`, the fighter-hits-fighter loop, takes a hitbox against a victim
only where `x40_b2` is set and the victim is in the air, or `x40_b3` and on the ground — the grab loop,
`ftColl_80078A2C`, and an item's, `ftColl_8007925C`, test the same pair (`ft/ftcoll.c` at 598987c). Nothing here read
them, and `framedata-disc.json` did not carry them (group D's verifier, decoding them in scratch,
`.cache/debug/opDv-hbflags.mjs`; the vendored slippi-js table carries them, unread). `scripts/extract-hitboxes.mjs`
reads them now into `src/data/framedata-disc.json` as `hitGrounded` and `hitAerial` (written by
`scripts/build-framedata-disc.mjs`; the rebuilt file deep-equal to the one before with the two keys taken out): of 6,705
fighter hitboxes 6,629 hit both, 59 the ground only, 17 the air only, none neither. Jigglypuff's down aerial's two
270-degree boxes hit only a victim on the ground and its two 30-degree ones only one in the air; Fox's up tilt's 12 at
110 degrees only on the ground, its 9 at 84 only in the air, its two 9s at 80 both (`PlFx.dat` subaction 58). An item's
hitbox carries the same two bits (`it_create_hitbox_4`, copied by `it_802790C0`), which `scripts/read-item-scripts.mjs`
prints: read with it by the build (`.cache/debug/build-flags.json`), of every fighter's articles 0-14 only Sheik's
needle is one-sided (box 0, at 0 degrees, ground only; boxes 1-3 air only), as are Mr. Saturn's thrown boxes and a Warp
Star's in `ItCo.usd`; no rule reads an item's. `getMoveHitboxes` (`src/framedata.mjs`) collapses hitboxes alike on their
knockback fields, and the one it keeps carries the union of their bits (21 collapses join boxes whose bits differ).

The side the victim was on when the hits were checked is not in the frame cache (`POST_FIELDS` keeps no `isAirborne`),
and the replay's byte misleads on either frame: `Fighter_procAttackColl` (priority 13) reads the side after every
`Fighter_procMap` (6), so the frame before misses a landing or take-off in this frame's map step, and the hit frame's
post is written after `Fighter_procCollResolve`, where a grounded victim launched off the floor goes airborne
(`ft/fighter.c` at 598987c). So `victimSideAtHit` reads it off the state the hit put the victim in, which
`ftCo_8008DCE0` picks from `ftCo_803C5520` by that side (`ftCo_Damage.c` at 79b13a3): DamageHi, N and Lw 1-3 (75-83) on
the ground, DamageAir1-3 (84-86) in the air, CaptureDamageLw (228) on the ground and CaptureDamageHi (225) in the air;
DamageFly, at knockback level 3, either way, which says nothing. A state counts as entered only at counter 1 or under
where it changed, its counter fell or the launch was rewritten (a frozen victim's counter stands, the review's guard);
nothing is read for a victim thrown, let go, carried or command-grabbed the frame before; and a victim held the frame
before takes its capture state's side (223-225 air, 226-228 ground), except where the hit frame shows a damage state on
the other side, where nothing is read — `ftCo_8008DCE0` picks that state only after `ftCommon_8007DB58` has run the
victim's take-damage callback (in `ftCo_8008EC90`), and a release there can change the side after the collision: 24 of
105 such held victims in the review's sample, 20261007T121959 f4709 the clearest (the review's other guard). Measured,
before those guards, against byte 0x2F read raw off each .slp (`.cache/debug/flags-ga-probe2.mjs`; 1,583 games, 243,141
fresh hits with damage): the reading gave a side on 116,940; of the 55,321 read as air the hit frame's byte said air on
all but 5, each a CaptureDamageHi; of single hits by a one-sided box the launch identified, 3,461 ground-only boxes on
victims read as ground and 786 air-only on victims read as air, none the other way, where the frame before's byte
contradicted the box on 67. The guards withdrew 78 of 86,090 sides in the review's sample and turned none to the other
side (`.cache/debug/flags-rev-side-port.mjs`). The bits are asked of the hitboxes a rule chooses among for one victim:
the two-source split's options, the two-hit launch's fits and its angle tie-break, `launchFits`, `electricCandidate`,
the transfer frame's own and striker's hits, the release's strikers, and exact damage's and the phantom's damages out on
the frame; not of move timing's damage range, nor of a throw's own hitboxes (no throw's hitbox with damage is one-sided
on the disc).

20220510T152341 f3992: a grounded Falco took 3.72, freezing 3, from a Fox's and a Jigglypuff's down aerials; the
Jigglypuff's 270-degree box out-knocks the Fox's weight-set aerial (52.5 against 42.9) and her 30-degree one does not,
so the split's pairings disagreed and it declined. The 30-degree boxes cannot hit him on the ground: the split answers
the Jigglypuff, `lastHitBy`'s. 20220413T211542 f4001, a Sheik's neutral aerial's 14 and the down aerial's 2 at 0.91 on a
grounded Jigglypuff, 15.82, is the same shape. 20221203T004028 f5863: a Jigglypuff held in CaptureWaitHi by a pummelling
Marth took 6.00 — his pummel's 3, a Jigglypuff's down aerial's 2 halved, the grab's 2 — as the down aerial hit him, its
two pairs crediting opposite fighters (52.35 and 42.35 against the pummel's 46); held in the air, she takes only the
30-degree pair, and the Marth's own hit answers (`ownHitOnLaunch`). Counted in scratch (`.cache/debug/flags-cost.mjs`;
every scored game of both sets, 5,427 games and 897,432 rows, the 128,560 this batch's two switches can reach resolved):
7 answers changed, those three open → right and four right answers moved, the same player; the same 7, row for row, with
the guards (`flags-rcost-*.json`). With split-none-alone beside it, 20220621T204614 f5106 and f5308 too (next).

**Two hits whatever the freeze says, of fighters' hits too** (`split-none-alone`: `splitNoneAlone`;
`SDS_NO_SPLIT_NONE_ALONE=1`). The split's none-alone test — where two candidates or more are sources and no candidate's
one option deals the whole sum, two hits landed, whatever the freeze says — was asked only where a projectile is a
source ("Projectiles among the split's sources", above). It is asked now of fighters' hits as well, and in the held
branch's split, where the attackers' freezes are not asked. The victim's freeze cannot show two hits whose larger's
whole damage freezes as their sum's does (a 2 and a 0.58), and the attackers' freezes only where two froze afresh
unhurt. Where only fighters are sources it is refused beside a source the option table cannot hold
(`splitUnlistedSource`, the review's guard): a Nana frozen afresh or clanked on the frame, or an item not the victim's
nor a prop within `ITEM_HIT_RADIUS` (23) of them, or whose beam reached them. 20221203T011220 f10595: a grounded
Jigglypuff took 2.58 from a Jigglypuff's down aerial and a Pikachu's jab, all three freezing 3 — one hit of the sum's
whole 2 freezes 3 — where the down aerial deals 2 at most; f10600, five frames on, the same pair, 2.54; both pairings
credit the down aerial's owner by knockback. 20220424T215332 f3719: a landing Fox took 2.91, a Jigglypuff's down
aerial's 2 and a Luigi's up special's 1 at 0.91, the Luigi landing the same 0.91 on the Jigglypuff that frame; the
Jigglypuff by knockback whichever pair landed. f5106 (a Peach's jab, friendly fire, and a Jigglypuff's down aerial's 2
at 0.91 on a grounded Sheik, 4.82, freezing 4) and 20230114T154717 f5308 (a Jigglypuff asleep on the ground, 6.00, a
Falco's jab's 4 and a Jigglypuff's down aerial's 2, the split's gate reading the staled sum a hair under 6) need the
bits as well. Counted in scratch (the bits' walk): 38 changed, none of the second set's — those three open → right, 27
right answers moved, the same player, and 8 broken hits ("Measured"); the same 38 with the guard.

**A thrown Nana's body** (`thrown-body-nana`: `thrownBodyNana`; `SDS_NO_THROWN_BODY_NANA=1`). No rule read a follower as
a flyer: the thrown-body read and the thrown-collision rule walked the players alone, `throwerOf` read a Nana only as a
thrower, and both skip the victim's index, so a Nana's body landing on her own Popo was passed over twice. It can land
there: `ftColl_80078C70` lets a fighter carrying a thrown hitbox's owner past its same-player test, refusing only the
thrower's player index (`ft/ftcoll.c` at 598987c), and the record shows it at the second set's 20261022T193304 f8689, a
Captain Falcon's thrown Nana on her Popo, the record naming the Falcon. Both now read every Nana as a flyer — her
booking (`lastAttackLanded` turning to 1) and her fresh freeze — `throwerOf` walking her own Thrown state back to the
throw (its `group`), her thrower a player or another index's Nana, never her own index. She is held to her release alone
where she was hurt on the frame, and, from the review, where she was not let go on the frame, to her body's own
landing's freeze (`nanaBodyFreeze`: `x1914`, the largest whole damage she dealt, `ftColl_80076ED8` — the body's 6,
freezing 5, or 3 on a held fighter, 4 — since a tip freezes her unhurt as well; let go, a hit landing on her would set
her freeze instead, which is inferred, not counted) and, on the chain's own calls, her victim to the body's 6.00 or 3.00
held (`tookBodyFigure`). 20220327T010553 f3527: a Fox's down throw let a Nana go, her `lastAttackLanded` turning 12 to
1, and her Popo, 5.3 units off, took exactly 6.00, freezing 5; f3528, the frame after, she froze afresh unhurt beside
the Fox's own teammate, 6.00 freezing 5, with no booking — `x208C` is not rewritten for a second victim ("The last three
past the reach", above). 20230102T162845 f9163: a Samus's down throw, the same on the Popo, where the release is a 6 as
well; a release freezes nobody (read off the frames by the verification), so a let-go Nana's fresh 5 is her body's
landing. Counted in scratch (`.cache/debug/buildF/rev/scanFg.mjs`: every hurt hit of all 5,659 games of both sets,
930,205, each of batch F's switches alone on the hits of the class it can reach — for this one the 19,408 of the games
with an Ice Climbers — truth the record, else `lastHitBy`): 13 changed — five open hits answered, f3527, f3528, f9163
and two in 2021 games, 20210223T012359 f6929 and 20210223T014302 f5451; three errors fixed, 20210223T020333 f288, f312
and f470, the last a Nana 37 frames out of a Jigglypuff's up throw, which `throwerOf`'s speed-held look-back reaches;
and five right answers moved. The 2021 games sit at walk indices 2944-2955, carry no record, and are scored by neither
harness.

**A flyer that booked its body's landing** (`thrown-body-booked`: `thrownBodyBooked`; `SDS_NO_THROWN_BODY_BOOKED=1`).
The hurt guard passes over a flyer hurt on the frame unless it was let go on it, traded with the victim or was shot by
its thrower. On the thrown-body read's own call, a flyer whose own `lastAttackLanded` turned to 1 on the frame passes it
now: `x208C` is written on the lander's side only (`ftColl_800763C0`, `ft/ft_0763.c`; its one other writer `fighter.c`'s
init, by a code search of doldecomp/melee in the verification), so another fighter's hit on the flyer cannot turn it.
But 1 is `FtMoveId_Default`, and a thrown or dropped item of the flyer's can carry it, so no item of theirs may be
listed on the frame or the one before (`itemOfTheirsOut`, broader than the items that could carry it, which are not
traced). And where the flyer's `lastHitBy` names neither its thrower nor the victim, that third party's one move could
take both, so it must have frozen afresh, unhurt, for less than dealing the victim's damage would freeze it
(`hitterDealtLess`, the review's; an Ice Climbers hitter by either climber, this build's). 20220405T204008 f7692: a
Sheik forward-threw a Fox, and on f7692 a Roy's up special took him for 1.00 as his `lastAttackLanded` turned 15 to 1
and his body took the Sheik's teammate, a Falco 11.2 units off, for exactly 6.00, freezing 5; the Roy froze 3, under the
5 a 6 gives, and his up special makes no 6 (5 at most, `framedata-disc.json`). Counted in scratch (the same scan, alone
on the 6,721 hurt hits frozen afresh beside a fighter whose `lastAttackLanded` turned to 1): 3 changed, all open → right
— f7692, and 20221223T151329 f587 and 20220503T002817 f8872 (next).

**A flyer hit by its thrower's shots** (`thrown-body-shots`: `thrownBodyShots`; `SDS_NO_THROWN_BODY_SHOTS=1`).
`shotByOwnThrower` predated the throw-laser rule's two later readings, a shot's travel on the frame its throw fires and
the cap counted by the shots out (2d, "A throw's shot on the frame it is fired" and "A throw's shots land each on its
own, two on one frame"), and takes both now (`throwShotCap`, factored out of `resolveViaThrowLaser` with that rule's
answers unchanged), only where the flyer's `lastHitBy` names its thrower: a shot's hit is logged to its owner
(`ftColl_80078998`, `ft/ftcoll.c` at 598987c), so a third party's knockback hit beside the shots would name itself, and
the wider cap would otherwise let one through (the review's guard). f587: a Fox's back throw's shot, fired and landing
on one frame and never listed, took its flyer, a Sheik, for 1.82 as her body took her teammate for 6.00, freezing 5; the
Blaster was 30.15 units off her on the frame before, past `THROW_LASER_RADIUS`. f8872: two up-throw shots, listed 9.3
and 12.2 units from a Jigglypuff on the frame before and gone on it, took her for 3.64, which one Blaster's cap, 3.46,
turned down, as her body took the Fox's teammate for 6.00. Counted in scratch (alone on the 29,695 hurt hits beside a
player in a throw state): those 2, both answered by thrown-body-booked as well.

**The forward throw's Shadow Ball** (`shadow-ball-throw`: `shadowBallThrow`; `SDS_NO_SHADOW_BALL_THROW=1`). Mewtwo's
forward throw fires a Shadow Ball in state 9 (`it_802C519C`, called through `ftMt_SpecialN_Shoot` from
`ftCo_ThrowF_Anim`; `it/kinds/itmewtwoshadowball.c` at 598987c), which plays description 9 (`it_803F7760`'s tenth
entry): `PlMt.dat` article 1's one hitbox of 1, size 9.77, angle 54, growth 100, base 40, dark, both bits set (re-read
with `scripts/read-item-scripts.mjs <iso> PlMt.dat 1:10`, 30 Oct 2026). `projectileDamages` gave state 9 no figure, so
exact damage never fitted it; now it does, staled as the ball's other states are. 20230311T234646 f10552: a Falco
leaving KneeBend took 0.91, freezing 3, 20.35 units from a ball the throw fired, launched at the ball's 54.00 degrees,
`lastHitBy` turning to the Mewtwo. Counted in scratch (alone on the 4,763 hurt hits of the games with a Mewtwo): 20
changed, f10552 answered and 19 right answers moved to exact damage from projectile proximity, the same player, the
second set's 20261020T173129 f4635 among them, the record agreeing. The item rule's cap (`shadowBallCap`) still gives
state 9 none.

**An item's tip landing as its victim refreezes** (`item-tip-refreeze`: `itemTipRefreeze`;
`SDS_NO_ITEM_TIP_REFREEZE=1`). The item tip rule (2d, "An item's tip hit, landing as the freeze runs out") asked the
victim's freeze to reach 0; the phantom rule's refreeze clause (section 2, "A phantom's half lands on its own count")
lets the half land on the frame the freeze runs out though the victim's own attack lands then and freezes them again —
hitlag 1 the frame before, frozen afresh now, their own attack landed — and the item tip rule takes it now.
`Fighter_procCollResolve` (`ft/fighter.c` at 598987c) counts `x189C` down and lands the half (`ftColl_8007BE3C`) where
it reaches 0 with no knockback applied, before it picks the frame's hitlag by an else-if chain: knockback applied
(`x183C`), a tip (`x18a0`), a shield hit (`x19A4`), `int_value`, the lander's own `x1914`, then `x1924` and the reflect,
absorb and hurtbox-detect callbacks. A knockback hit on the frame keeps the half from landing — the countdown lands it
only with no knockback applied, and the knockback branch then zeroes `x189C` — so the clause asks, from the review, a
freeze longer than the frame's damage, whole and electric, could give, which only the victim's own `x1914` can. f6289: a
Falco's laser passed a Sheik's back aerial on f6286, freezing her 3 without damage; on f6289 the half, 1.00 — the
laser's 3 at 0.78, truncated to 2 and halved — landed as her back aerial took the Falco for 9.10, her hitlag 6, her own
landing's; the record names the Falco. That it was the laser's last hitbox at her hurtbox's edge was posed by hand in
scratch (`.cache/debug/opF-tipgeo.mjs`), the beam's stretch on the box's size unread, so the reading rests on the record
and the decomp. Counted in scratch (alone on the 10,319 hurt hits at hitlag 1 the frame before and frozen afresh now): 2
changed, f6289 answered and 20220703T152808 f4774 (its victim P0, not a harness row: HEAD's files carry another victim
on that frame) moved here from the item rule, the same player; without the guard 20230118T170956 f1946 (P1, not a
harness row either) moved from the trade rule too.

**The striker's hitboxes on a transfer frame** (`striker-hitboxes`: `strikerHitboxes`; `SDS_NO_STRIKER_HITBOXES=1`). A
transfer frame ("Transfer frames", above) was read two ways: the victim's damage half what the holder took plus the
transfer, or the holder's own pummel and the transfer. Holder and held stand apart, though, and one move's two hitboxes
can catch one each. So where those readings stand aside, the striker's share is read as any hitbox of its move out on
the frame by its windows, halved (`strikerHits` at `HELD_DAMAGE_SCALE`, the boxes out alone), the rest the transfer
exactly (`transferFigures`: a grab's or pummel's figure, or a throw's slot-1 at the thrower's two rebuilt factors), the
share under 6 so that the transfer happens at all (`ftCommonData` `x3C0`), and the victim frozen for that hit's whole
damage at its own element; refused, from the review, where a fighter but the holder and the striker froze afresh unhurt
or had `lastAttackLanded` turn on the frame (`thirdLanded`); the credit the striker's. 20220407T000243 f7853: a
Jigglypuff's grab caught a Peach on the frame a Fox's down aerial hit the Jigglypuff for 1.52 — its 2 at 0.76 — and the
Peach took 7.14, freezing 3: the aerial's 3 at 0.76 halved, 1.14, and the grab's 6, where half the Jigglypuff's damage
leaves 6.38. Fox's down aerial makes a 3 and a 2 together (`PlFx.dat` subaction 72), both hitting either side.
20220627T211812 f5547 is the same shape under a Peach's grab, 7.365. Counted in scratch
(`.cache/debug/buildDrev-scan.mjs` over three populations: 1,715 games of `D:/Slippi/doubles` at walk index 0 and 3 mod
6, its 1,550 Captain Falcon or Ganondorf games, and the second set's 295): 39, 25 and 9 right answers moved here, the
same player, and nothing else; in their own games the two, and 20230101T225746 f1639, a thrown Jigglypuff, moved here
from the contested signature, the same player (as the harness moved it).

**A dive's capture read as a hold** (`dive-capture-hold`: `diveCaptureHold`; `SDS_NO_DIVE_CAPTURE_HOLD=1`). A fighter
caught in a Captain Falcon's or Ganondorf's dive (CaptureCaptain) is held as a grabbed one is: a hit on them by anybody
else is halved (`ftColl_800765F0`), and their diver, in SpecialHiCatch and launched, hands them the slot-1 the dive
wrote as it reached — 6, on frame 13 of SpecialHi and SpecialAirHi (`PlCa.dat` and `PlGn.dat` subactions 307 and 308;
`getReachTransfer`), at the diver's factor — as a holder hands a grab's. So the damage is the striker's hit halved plus
that 6, the share under 6, the freeze its whole damage, the credit the striker's, refused as striker-hitboxes is
(`thirdLanded`). That the transfer runs for a dive's capture is inferred from the fits and from the dive's release ("A
grab caught as its grabber is launched", above), not traced through `ftCo_8008EC90`. 20230312T031402 f6666: a Captain
Falcon caught in a Falcon's dive took 7.735, freezing 4, as his partner's Fox shined the diver for 4.55 — the shine
halved, 2.275, and the dive's 6 at 0.91, 5.46; a whole 2, electric, freezes 4 — his `lastHitBy` turning to the Fox and
the diver's combo count rising against the up special's id, the transfer booked to him (`ftColl_8007891C`). Counted by
the investigation over the 1,550 Captain Falcon or Ganondorf games (`.cache/debug/opD-walk2.mjs` B): of 17 victims in
CaptureCaptain frozen afresh beside a hurt diver, the halved hit and the transfer summed on 8, the striker `lastHitBy`'s
on all 8; in scratch, those 8 and no other, f6666 answered and 7 right answers moved.

**An exact knockback tie on a transfer frame, to the lower index** (`own-hit-tie-lower`: `ownHitTieLower`;
`SDS_NO_OWN_HIT_TIE_LOWER=1`). The own hit's reading (`ownHitOnLaunch`) and the release's (`releaseAndHit`) credit the
larger knockback and declined an exact tie; they credit the lower index now, as the split does ("An exact knockback tie
goes to the lower index", above: `ftColl_8007A06C` keeps the first of equal knockbacks, strictly, and the log fills in
the order the attackers are checked, that order read off frames, not the code). 20220530T200600 f2671: a Fox held by a
pummelling Fox took 5.97 — the pummel's 3, a Fox's down aerial's 2 at 0.97 halved, and the grab's 2 — freezing 4, the
pummel and both of the aerial's hitboxes set knockback 30, growth 100, base 0, and `lastHitBy` turned to the aerial's
owner, the lower index. 20220407T001540 f6599: a Marth held by a pummelling Jigglypuff, 9.87, the same tie, and
`lastHitBy` turned to the Jigglypuff, there the lower index. The lower index is the striker on one and the holder on the
other: port order fits both, where neither "the holder's hit first" nor "the striker's first" does. Counted in scratch
(the three populations): no answer changed, and in their own games those two alone.

**The windows of a hitbox re-made** (`remade-windows`, in `src/framedata.mjs`: `remadeWindows`;
`SDS_NO_REMADE_WINDOWS=1`). `getMoveHitboxes` collapses hitboxes alike on every field its key reads and kept the first
copy's windows, so a hitbox a script makes again later lost the window it is re-made for. Fox's and Falco's back aerials
make a 15, a 15 and a 9 on frame 4 and three 9s on frame 8, out to 19 (command 11 re-making them,
`scripts/dump-subaction.mjs`, `PlFx.dat` and `PlFc.dat` subaction 70), and the collapse made one 9 out on 4-7 only: at a
Falco's counter 8 no hitbox showed, and the split, falling back to all of them, paired his 15 with a Fox's 9 as readily
as his 9 with the Fox's 15. The kept hitbox carries every copy's windows now. 123 of the disc's 1,716 collapses lose a
window so (`.cache/debug/buildD-collapse.mjs`, listed in `buildD-collapse.txt`) — Pichu's back aerial's 9, Peach's and
Samus's grabs and up specials, every getup attack and SwingDash among them — and every reader of the windows sees more
out: the split, `strikerHits`, `ownHitOnLaunch`, `releaseAndHit`, `throwOwnHits`, `launchFits`' clanked swing and
`launchModelFits`. 20220413T220925 f3761: a Jigglypuff took 24.00, freezing 8, from a Fox's back aerial on its frame 4
(freezing him 8, the 15's) and a Falco's on its frame 8 (freezing him 6, the 9's); `lastHitBy` names the Fox. Counted in
scratch (the three populations): no answer changed, nor any in 20220728T221108, whose f8857 the two-hit launch answers
first.

**An exact-damage tie narrowed by the record** (`exact-tie-landed`: `exactTieLanded`; `SDS_NO_EXACT_TIE_LANDED=1`). Of
two fits or more, the one fighter whose `lastAttackLanded` changed on the frame, where exactly one did. A turn says that
fighter landed on the frame, on somebody (CLAUDE.md's notes on `lastAttackLanded`); a value standing still says nothing
on its own. So it is asked only where the record can speak (`tieLandedReads`): every standing fit was fitted by its own
move or a shot and does not stand at that move's id (a fit with no id — an item's, a flame's, a release's — refuses);
the turned fit turned to the move it was fitted with (this build's, beyond the review's guards); and no fighter but the
victim and the turned fit was hurt on the frame within its reach. That a value standing at another id says its fighter
did not land is inferred: `x2094` holding another victim is not in the replay. 20221217T230039 f7639: a Jigglypuff took
12.00, freezing 7, as a Fox's and a Marth's up tilts clanked beside her, both into ReboundStop and frozen 6; both 12s
fit, read the frame before as a clanked swing is, and the Fox's `lastAttackLanded` turned 13 to 8, his up tilt, where
the Marth's stood at 0, his combo count 0. Counted in scratch (the three populations, with the guards): 56, 30 and 15
rows moved, f7639 the one open hit among them, where the first port, without them, moved 138, 90 and 27; the review
found 77 of the 227 rows that port moved with a standing fit at its own move's id and 51 with another fighter hurt, each
right, so nothing measured was lost, and each a narrowing the record did not speak for.

**A swing already spent on the victim, out of a tie** (`exact-tie-spent`: `exactTieSpent`; `SDS_NO_EXACT_TIE_SPENT=1`).
A fighter fitted by its own move alone leaves a tie where the record last credited it with a hit on this victim (the
victim's `lastHitBy`, read on its own frame, within `SPENT_LOOKBACK`) at the state and counter its hitboxes are read at
now, its post at that state and counter on every frame since: frozen throughout, its script not run, so the hitboxes
that hit the victim then still hold them, and a hitbox hits a given fighter once. That a frozen fighter's hitboxes keep
their victims is read off the counter, not traced through the hitbox code; the Ice Climbers and throws are not read.
20220620T133843 f2720: on f2719 a Marth's forward smash caught a Captain Falcon for 14.00, both freezing 7; on f2720 the
Marth, still frozen on his counter 10, was hit into a damage state by a Fox's Firefox, which took the Falcon for 14.00
again, `lastHitBy` turning to the Fox, and exact damage fitted both — an error 2d's Firefox travel had left open ("A
Firefox's travel, landing as its fighter is hit"). Built first on `swingAlreadyHitVictim`, it turned 20230104T213129
f8177 right → wrong in scratch (a Mario's up special landing again at counter 23, read spent by its one window), so the
frozen counter is read instead. Counted in scratch (the three populations): 24, 16 and 1 moved, f2720 the one open hit;
f8177 as before.

**A clanked swing's launch** (`launch-rebound`: `launchRebound`; `SDS_NO_LAUNCH_REBOUND=1`). The launch rule read a
candidate who clanked on the frame off ReboundStop, which has no hitbox, and was silent for them; it reads them now at
the swing the frame before, its hitboxes out on that swing's frame by their windows, and silent where none is out (the
review: falling back to every hitbox would read a Fox's or Falco's back aerial at its 15 on counters 8-19). On f7639 the
Fox's up tilt's 12 (110 degrees, growth 140, base 18) launches the Jigglypuff at 3.61125 at 45%, the recorded 3.611250,
and the Marth's 12 at 3.69375 (`launchSpeed`, `src/knockback.mjs`). Counted in scratch (the three populations): f7639
alone, open → right by the launch rule.

**A normal Landing's crouch** (`landing-crouch`, in `src/knockback.mjs`: `landingCrouch`; `SDS_NO_LANDING_CROUCH=1`).
Landing was among the states 2b's crouch reading did not model, its interrupt opening partway ("The crouch a hit
resolves in"). `ftCo_Landing_IASA` (`ftCo_Landing.c` at 598987c) returns while the animation frame is under the
fighter's `normal_landing_lag`, and where Landing was entered with its interrupt shut, as `ftCo_AirCatch_Coll` enters it
(`ftCo_AirCatch.c`: a Samus's grapple or a Link's or Young Link's hookshot landing); past both, with nothing else taken
first, it asks `ftCo_SquatWait_CheckInput` (the stick's y below −0.6875) only while the frame is under `frame_speed_mul`
plus the lag — one frame, where `frame_speed_mul` is the rate of 1 Landing is entered at, which is inferred. The lag is
read off the disc, `co_attrs` +0xE4, by `scripts/read-fighter-attributes.mjs --landing-json` into
`src/data/landing-lag.json` (each file's weight at +0x88 checked against `src/data/weights.json`): 4 for most, Pichu 2,
Donkey Kong and Ganondorf 5, Bowser 6. So `post.crouchedAtHit` is set too where the pre-frame's state is Landing, the
frame before's counter one short of the lag, the Landing not entered out of AirCatch (Samus's 357, the Links' 360; the
review's guard), the stick below −0.6875 and no leaving press newly made; a Nana read under her own name, where the
frame cache had keyed the byte to players alone. 20230101T225746 f417: a Fox in Landing on counter 3, his lag 4, the
stick at −1, took a Shine and a Jigglypuff's forward aerial, 15.00, freezing 6 — the aerial's 10 times 1.5 for the
electric credited hit, times two thirds — launched at 1.672, exactly the Shine's 83.6 times two thirds times 0.03; it
needs split-none-alone as well. Counted by the investigation over the 1,715 games (`.cache/debug/opD-walk.mjs` G): of
142 frames opening Landing's interrupt with the stick down, no new press and one fighter landing, the freeze reads the
crouch on 126, the full freeze on 3 (two with the C-stick held down, one an analog trigger) and either on 13; on frames
not opening it with the stick down, the full freeze on 744 and the crouch on 1. 2e's two crouches missed out of Landing,
20230110T212240 f4502 and 20221222T145157 f352 ("One hit freezes its lander and its victim alike"), read crouched. In
scratch, over the 423 Samus, Link, Young Link and Ice Climbers games of `D:/Slippi/doubles`, 6,633 posts read crouched
that were not, 11 on a hit, 396 of them Nana's and none of hers on a hit; 20220602T193215 f3754, a Link who took 18.00
out of a Landing entered from AirCatch and froze 9, one uncrouched hit's, reads uncrouched; and over the three
populations no answer changed alone.

**A catch release past the radius, read by the record** (`release-booked`: `releaseBooked`; `SDS_NO_RELEASE_BOOKED=1`).
The catch release ("A grab caught as its grabber is launched", above) took a grabber within `CATCH_RELEASE_RADIUS`, 25
units. Letting go a held fighter who is not hit, `ftCo_800DCFD4` (`ftCo_CaptureCut.c` at 598987c) books the holder's
slot-1 through `ftColl_8007891C`, turning the grabber's `lastAttackLanded` to 1, the grab's move (the first build cited
`ftCo_800DE854`, the path for a held fighter who is hit as well; the review corrected it). So a grabber reaching for a
grab on the frame before is taken past the radius, beside it and not in its place, where that turn shows on the frame,
the victim was free the frame before (not held, captured, carried or thrown), and no other fighter shows the catch
(entered a capture state, or took the grab's figure unfrozen, on the frame). 20220706T201152 f5600: a Sheik reaching for
a grab was hit by a Fox's up tilt for 12.00 into DamageFlyLw, her value turning 7 to 1, and a Marth 30.4 units off took
6.00 unfrozen — her grab's 6 — launched away from her, `lastHitBy` turning to her. The scratch geometry reader put her
grab box inside his hurtbox by 2.12 at his counter 11, within its own worst error (`.cache/debug/opD-geo-grab.mjs`):
corroboration, not a reading. Counted by the investigation over the 1,715 games (`opD-walk.mjs` H): of 93 catch
releases, 92 within 25 units, the turn on 91; one past it at 33.4, the turn there too, answered first by the release
rule; the grabber `lastHitBy`'s on all 93, and no turn to 1 where somebody else was. In scratch with the guards, no
answer changed over the three populations.

**Measured** (`SDS_EXPERIMENTS` with all sixteen, 30 Oct 2026: the main collection in `.cache/full-b1` against
`.cache/full-rchd`, the second set in `.cache/full-new-b1` against `full-new-head30`, the older replays in
`.cache/precision-*-b1.txt` against `-rchd.txt`; every answer compared, `.cache/answers-b1`, `answers-older-b1` and
`answers-new-b1` against their baselines by `scripts/diff-answers.mjs`, and each changed answer re-run under each switch
alone and under the two pairs, `.cache/debug/attr-b1/join.txt`). 490 answers changed — 173 over the main collection and
replays 1-600, 289 over 600-1700 and 3000-5356, 28 over the second set — and nothing anywhere turned wrong or open:

- **26 open → right**: the 25 older hits of the sixteen readings above, and f6289.
- **455 right answers moved between rules**, the same player each: 284 to exact damage, 135 to the transfer, 29 to the
  split, 5 to the thrown body and 2 to the held split — from move timing 257, the item rule 115, the launch rules 31,
  the projectile rule 24, the needle rule 12, the signatures 12, the paired rule 3 and exact damage 1. Three of them
  (20221126T180609 f6081, 20221218T140407 f4969, 20230105T232311 f706, the launch rules to the split) are given by no
  switch alone nor by either pair; which combination gives them is not read.
- **9 broken hits** of the older replays, which no truth scores, moved from the paired rule to the held split: three
  keeping their player (20221217T225455 f9803 and f9964, replays 1-600; 20230312T031402 f10730, 600-1700), and six
  moving from the holder to another fighter, all over 3000-5356 — 20220607T182105 f10836 and f10875, 20220620T142808
  f11303, f11340 and f11385 by split-none-alone alone, and 20220621T202718 f9883 only with the bits beside it. On each
  of the six the victim was held in CaptureDamageLw under a pummel and the fighter now credited, in an attack, froze
  afresh unhurt beside the holder, nobody else hurt (`.cache/debug/b1-broken-check.mjs` printed the frames); none of the
  six strikers' `lastAttackLanded` turned, which says nothing either way. f11303 is 2.76: a Jigglypuff's pummel at 0.55,
  1.65, and a Fox's down aerial's 3 at 0.74 halved, 1.11, both weight-set 30 at growth 100, an exact tie credited to the
  lower index. Nothing confirms them.

| switch | open → right | right answers moved, the same player |
|---|---|---|
| `hitbox-ground-air` | 20220413T211542 f4001, 20220510T152341 f3992, 20221203T004028 f5863; with `split-none-alone`, 20220621T204614 f5106 and 20230114T154717 f5308 | 4 |
| `split-none-alone` | 20221203T011220 f10595 and f10600, 20220424T215332 f3719 | 27, and 8 broken hits |
| `thrown-body-nana` | 20220327T010553 f3527 and f3528, 20230102T162845 f9163 | 5 |
| `thrown-body-booked` | 20220405T204008 f7692, 20220503T002817 f8872, 20221223T151329 f587 | 0 |
| `thrown-body-shots` | 20220503T002817 f8872, 20221223T151329 f587 | 0 |
| `shadow-ball-throw` | 20230311T234646 f10552 | 19 |
| `item-tip-refreeze` | 20261029T224333 f6289 | 0 |
| `striker-hitboxes` | 20220407T000243 f7853, 20220627T211812 f5547 | 128 |
| `dive-capture-hold` | 20230312T031402 f6666 | 7 |
| `own-hit-tie-lower` | 20220530T200600 f2671, 20220407T001540 f6599 | 0 |
| `remade-windows` | 20220413T220925 f3761 | 0 |
| `exact-tie-landed` | 20221217T230039 f7639 | 208 |
| `exact-tie-spent` | 20220620T133843 f2720 | 56 |
| `launch-rebound` | none beside `exact-tie-landed`, which answers f7639 first; alone, f7639 by the launch rule | 0 |
| `landing-crouch` | with `split-none-alone`, 20230101T225746 f417 | 0 |
| `release-booked` | 20220706T201152 f5600 | 0 |

A hit counts under every switch that alone gives its answer. The totals: the main collection's unchanged — labelled
197,525 / 0, broken 7,171 / 0, flinchless 3,483 / 0, none open — its 123 changed answers right to right (92 to exact
damage, 23 to the transfer, 7 to the split, 1 to the held split); the second set's labelled 50,374 / 0 and broken 1,802
/ 0 unchanged, flinchless 747 / 0, 1 open → **748 / 0, none open**; and over the older replays, against `lastHitBy`,
labelled 92,294 / 0, 16 open → **92,298 / 0, 12 open** over 0-600, 171,191 / 0, 30 open → **171,197 / 0, 24 open** over
600-1700, and 352,267 / 0, 36 open → **352,282 / 0, 21 open** over 3000-5356, broken 2,597, 4,300 and 9,798 unchanged,
0, 8 and 5 left open. Made the default (every switch on, `SDS_NO_*` turning each off): the defaults, no switch set, give
the experiment arm's answer on every row of the 443 games where an answer changed (81,615 rows,
`.cache/debug/b1-flip-check.txt`).
Verified with the defaults (30 Oct 2026): the arm b1d, run from a worktree holding the flipped files and nothing else,
gave the experiment arm's answer on every hit of all three sets — 303,710 in the main collection, 540,798 over the older
replays and 52,924 in the second set, none changed (`scripts/diff-answers.mjs` against `.cache/answers-b1`,
`.cache/answers-older-b1` and `.cache/answers-new-b1`) — and its censuses stand as b1's: nothing wrong or open in the
main collection or the second set (`.cache/ledger-full-b1d.txt`, `.cache/ledger-full-new-b1d.txt`), and the older
replays' 57 (`.cache/ledger-older-open-b1d.txt`).
The older replays' open hits: 82 → **57** (`.cache/older-b1`, `.cache/ledger-older-open-b1.txt`), every twoHits, throw,
holder, commandGrab and noFreeze hit answered and four of notUnderstood, none entering.

**Not built, or not read.**
- **The 270-degree launch residue** (group D's M3). The investigator read the five down-aerial hits above (f4001, f3992,
  f5106, f10595, f10600) and f5308 off the launch: a 270-degree launch laid along a flat floor records `attackX` as the
  formula's speed times 1.518323e-8, to seven digits on each — measured; that it is the game's float cos(270°) is
  inferred — and over the 1,715 games 3,692 such launches had one fitter on 3,677, the truth every time. Its verifier
  found 167 of 169 such rows in 30 games with a single fresh, unhurt candidate, so the count checks the formula rather
  than the choice between attackers, and the bits and none-alone answer every hit it was offered for. Not built.
- **Each split option bounded by its own lander's freeze** (group D's M4, offered for f3761): the single-lander freeze
  2e records as having cost a right answer in the second set ("One hit freezes its lander and its victim alike", "Why
  both, read first"); the re-made windows answer f3761 instead. Not built.
- **The side off `isAirborne`**: not kept by the frame cache, and wrong as read on either frame (above). The state
  reading covers 116,940 of the 243,141 fresh hits; tumble and states that did not change are not read. The
  capture-state side has exceptions not understood: five CaptureDamageHi victims grounded on both frames
  (20230111T150750 f5375 and f5405; 20220630T002834 f7213, f7244 and f7285) and one CaptureDamageLw airborne on both
  (20220522T214911 f3882), where each capture callback swaps Hi and Lw only with `x2226_b2` clear; f5863 rests on that
  reading (CaptureWaitHi the frame before, the transfer's DamageFlyN on the frame), its truth the 30-degree box's
  credit. 20220620T142808 f10889, a held victim whose 1.82 is not halved — the hold ended before the collision — is read
  neither way; the finer reading (the capture's side where a fighter's hit on the victim was halved, the damage state's
  where it was not) is described in the code, not built. Over the first sample one single hit went against a ground-only
  box, 20221123T152514 f4661, a victim in ThrownLw shown in DamageAir3: why a thrown victim is not read.
- **The bits not asked**: of move timing's damage range, of a throw's own hitboxes, and of any item's. The split's
  needle, laser, bomb and missile sources carry no angle, and the needle's one-sided boxes bear on group A's
  needle-angle reading (`needleNotCredited`), left as it was.
- **20220627T161025 f255** (group E, open): the bits read its victim's side, DamageN2 on the ground, but exact damage
  has no candidate, the Jigglypuff 30.39 units off, past `MOVE_HIT_FRAME_RADIUS` (30), her down aerial with no
  move-reach entry — group E's trade-reach reading, not built ("What is left"). **f7639**, offered to the bits too: its
  victim went to DamageFlyHi, the side unread, and on the ground both up tilts' 12s would fit, the Fox's ground only and
  the Marth's both; the ties answer it.
- **The thrown bodies**: a Nana flyer's trade (`struckBeside`), her thrower's shots and the booked bypass are not asked
  of her in the thrown-collision rule; the other callers of `throwerOf` walk players only; the booked guard does not
  trace which items carry attack id 1; `tookBodyFigure`, on the chain's calls, does not read the body-and-own sum;
  `hitterDealtLess` does not ask whether the hitter's own projectile could have hit the victim where it also froze for a
  smaller landing of its body. The cases the review's guards exist for — a third party's hit, a tip on a Nana, a trade
  on a tip's last frame — did not occur among the answers, and are argued from the decomp, not measured.
- **The Shadow Ball**: f10552's launch speed, 2.0336, fits the ball's formula at d 0 neither with the percent after the
  hit (2.0369) nor before it (2.0327), unexplained; the ball's two scale fields (`it_802C519C`'s `x50` and `x54`) are
  unread; `shadowBallCap` gives state 9 no cap.
- **The item tip's refreeze** does not read `x1964`, set where a hit meets a shield, which can lengthen a knockback
  freeze past the guard: it can only let a hit through.
- **The dive**: its diver's own catch hit landing with the transfer (the shape `ownHitOnLaunch` reads for a pummel or a
  throw) is not read; none of the counted frames needed it, and the verifier ruled it out on f6666 by the freeze.
- **The launch rule** reads no angle, as before, and its window restriction applies to clanked candidates only.
- **The release past the radius** has no reach bound: `getMoveReach` has no grab state (`src/data/move-reach.json` is
  built from hitboxes' connects).
- **The tie's record** does not read `x2094`: a standing value at another id taken to mean no landing stays inferred.
- **The Landing crouch** is not read with the C-stick held down or an analog trigger (the three full freezes above), nor
  in LandingFallSpecial (43) or the other states `ftCo_Landing_IASA` serves.
- **Order dependence**, found by batch D and not read further: the resolver's answers depend on how far the stale-move
  simulator has been walked. On 20221217T230039 the Marth's back aerial's factor at f1133 is 1 asked fresh and 0.91 once
  every row of the game has been asked, and with the resolution cache cleared after a full walk f1133 moves from exact
  damage to move timing, the same player (`.cache/debug/buildD-leak.mjs`). The harnesses ask each game's rows in frame
  order, so theirs are the walking answers (cf. "The last three past the reach", its last note).

**What is left: 57** (`.cache/ledger-older-open-b1.txt`): item 40, notUnderstood 9, dataGap 7, tick1 1, the hits of
groups A, B and C and nine of E's. The investigation's readings for them follow, each with its verifier's verdict; none
is among the sixteen, and every count is a scratch walk, unnetted.

- **Group A, a Sheik's** (14; item, but f7595 dataGap): a needle made on the hit frame and landing inside it is never
  listed — `shootNeedles` runs in `Fighter_procCollPos` at priority 9, before the attack collisions at 13
  (`ftseakspecialn.c`), one needle at each of SpecialN(Air)End's counters 3, 6, 9, 12, 15 and 18 — 20221210T171804
  f1398, 20221220T202239 f6787 (weakened: `lastHitBy` did not turn, the truth resting on the launch), 20221227T195927
  f2850 and 20221226T161309 f7595 (weakened: marked as needing geometry, which the needle's spawn point answers
  without), the owner the truth on 2 of 2 scored and 9 of 9 older hits of more than one needle's damage made on the
  frame, and on 155 of 155 and 256 of 258 of one needle's with its spawn within 10 of the body; Vanish read too
  narrowly, its hitbox out on frames 0-13 (`PlSk.dat` article 2) where the signature takes a new Vanish within 20 of the
  feet — 20221203T002146 f6824 (weakened: `lastHitBy` did not turn), 20220419T190810 f10046, 20230110T202014 f10026 —
  the owner's record turning to 20 within 35 of the feet holding on 266 of 266 and 555 of 556; reach from the feet on
  the frame before against big or fast victims — 20230105T153805 f269 and f272, a Bowser, and 20230114T233703 f9067, a
  Marth rising in his up special, by the needle swept a frame's velocity on (63 of 63), and 20230112T024805 f3295, a
  Ganondorf, by `needleOnBody` taking the Sheik's record standing at 18 (78 of 78); a victim knocked out of a throw on
  the frame, 20221211T212540 f5495. Refuted as written: 20221216T173041 f11533, which the investigator left not
  understood — the needle credited over a screw attack whose base-80 box out-knocks it — and the verifier reads as the
  screw's base-25 box, logged first by box order (`ftColl_80076808`) and put on the victim on that frame alone by the
  geometry reader: the one hit of the 83 that needs where hitboxes were; and 20230105T152157 f8596, whose
  deferred-damage hypothesis fell, the verifier reading an ordinary two-source frame with a Mario fireball, which no
  split source carries.
- **Group B, the Links', Young Links', Yoshis' and Ice Climbers'** (17, every reading standing): an item hit under 1
  stays listed (`ftColl_80077C60` sets `xC34_damageDealt` to the int of the damage, and the item is destroyed on hit
  only where that is not 0) — Yoshi stars, given their 1 off `PlYs.dat` article 1, out their first 17 frames
  (20220405T201730 f3873, 20220606T190737 f10219 and f10997, 20220405T202448 f6488, dataGap), all 8 star hits at 1.00
  vanishing their star and all 9 under 1 not; Blizzard puffs, Nana's facing read in projectile proximity
  (20221206T154601 f9275, 20230111T133338 f4064, 20230111T143019 f5925); two lifetime counters, `Item_TickLifetime`
  checking before it decrements (20221206T160851 f996, 20230102T173934 f10322); an item's hitbox staled when it is made
  (`it_80272460` → `ft_80089228`) — a boomerang released and landed on one frame, its flying-out hitbox plus the thrown
  speed term, float-exact (20220602T175237 f576, 20221121T213840 f4613, 20230102T172823 f8385), one flying home at its
  turn's factor (20230102T170647 f1992), a boomerang's landing the stale table booked to an arrow that had stuck, whose
  hitbox lives in its state 1 alone (20220602T175237 f760); Nana's name-keyed lookups reading nothing for most of her
  states, 4 of her 76 disc entries named, her ledge attack unseen (20220327T004443 f4041, dataGap); a hidden puff's tip
  as the freeze ran out, a hypothesis (20230111T154019 f481, tick1). Not understood: 20220602T165205 f3547, a dropped
  Link bomb's explosion at 4 × 0.85. In scratch, over 77 Yoshi, 117 Link or Young Link and 82 Ice Climbers games, each
  count with the second set's, they answered 4, 5 and 7 open hits and moved 16, 30 and 44 right answers, nothing wrong
  once the puffs' counter was capped.
- **Group C, the other items** (17, two weakened): item figures the resolver lacks — PK Flash's explosion, set once as
  `(u32)(charge × 0.35 + 1)` (20220607T182911 f3738), Peach Bomber's 16 in state 0 and 18 in state 1 (20221226T135045
  f1741), Kirby's Final Cutter wave's 6 (20220701T221720 f6081), a standing Din's Fire explosion restaled by its owner's
  factor (20220529T210922 f3430, weakened: its figure counted off the flame's state-0 frames); items missing from the
  split and the two-hit launch — Fox's Illusion (20220413T225323 f1421, 20221228T171836 f5953), a PK Fire pillar
  (20230111T154019 f758), two of one Ness's PK Fire objects on one victim (20220629T233614 f12119); code gaps — the
  Firefox charge's length taken from damage windows a Falco's charge lacks (20220407T000243 f5218), the cargo throw's
  attacker states matched by id alone (20221222T143428 f8702), no PK Thunder fired and landed in one frame
  (20220522T214717 f693), a needle reflected inside the frame it was made (20230311T232344 f59); the stale table — one
  push unseen (20230110T204236 f3052), and, by the verifier, one cause behind 20230105T160212 f8660 and f7972, a Samus
  missile exploding on f7827 beside one still standing, booked to the standing one and dropped as a duplicate, which
  restored gives 0.70 and the cape's 14 (a `src/staleMoves.mjs` mechanism, not measured over the collection);
  20221221T163229 f5, two Falcos' lasers vanishing beside two victims (weakened: both Falcos' `lastAttackLanded` turned
  to 18, so each laser landed on somebody, and the higher could have landed only on the Sheik — a reading, not measured,
  that needs no geometry). Not understood: 20220607T182427 f5657, a 25 electric with PK Thunder 2's box out on a dashing
  Ness. f5218, f8702, f693 and f5657 are the census's dataGap.
- **Group E, the rest of notUnderstood** (9): caught and struck on one frame — `Fighter_procGrabColl` (priority 12) runs
  before `Fighter_procAttackColl` (13), so a frozen attacker's still-out hitbox landing on a fighter caught that frame
  is halved, its knockback the unhalved hitbox's, its freeze the half's, the catcher knocked loose unhurt —
  20220423T224452 f4535, 20221213T224746 f9322 and 20221223T163822 f6831, the last two the halvings 2e's damage on the
  frame left unidentified; trades past the 30-unit radius, read through the victim's own landing on the partner — f255,
  20221221T225335 f2733, 20230312T004738 f319 (weakened); Rollout's air hitbox kept through its ground roll
  (`Ft_MF_SkipHit` with `Ft_MF_UpdateCmd`), 20220413T211825 f6856; a vanished needle as the second of two hits beside a
  Jigglypuff's back aerial, which the split would take as a source where its owner's `lastAttackLanded` turned to 18 on
  the frame, 19.95 from the victim's feet the frame before, 20220423T223329 f6132; and an uncredited landing by a hurt
  attacker the stale table does not push (15 such in 127 sampled games), 20221228T171836 f6599.

### A thrower hit before the throw let go — shipped

*20 Oct 2026, from the holder class.* 20260629T220158 f1901 (the transfer frames' "left to the chain" list above): a
Peach forward-throwing a Marth took 12.00 from a Jigglypuff's forward aerial, which froze the Marth 4 — one hit of 3
to 5 — for 8.00: 5, its 10 halved, and the throw's slot-1 3. Exact damage gave it to the Peach, whose release is 8 as
well. Two gates were measured and deleted first (their record is in that list, and in exact damage's comment).

**When a throw lets go, off the disc.** A throw lets go in `ftCo_800DD724`, which its animation callback runs, on the
frame its script's command 20 with index 0 sets `throw_flags_b3` (`ftCo_Throw.c`, `ftaction.c` at 79b13a3). Read for
every throw (`scripts/read-throw-release.mjs`, `src/data/throw-release.json`; `scripts/dump-subaction.mjs` prints a
script whole): Peach's forward throw lets go on frame 15, Captain Falcon's down throw on 20, Sheik's forward and down
throws on 24 and 36, Falco's back and down throws on 9 and 33. `throwLetGo` reads it: the thrower's animation frame
on the frame before, advanced a frame at the throw's rate — not at all while still frozen, a frozen fighter's counter
standing still until the frame their freeze runs out — against that frame. f1901's Peach was reaching 12 of 15; the
three older throws the first gate cost were each reaching their release frame, the release taken first.

**Built:** exact damage's thrower release is refused where the thrower took damage on the frame before the throw let
go and the thrown fighter took more than the holder's slot-1 could be — let go by the hit, not the throw, and hit
themselves too. Measured alone (`.cache/full-thr` against `.cache/full-x4d`), every answer compared: **one** changed
anywhere, f1901, wrong to right. `SDS_NO_THROWER_HIT_RELEASE=1` turns it off.

### A throw's own hitbox, and its release, on the frame its thrower is hit — shipped

*23 Oct 2026, from the throw class ("lets move on to the throws").* Fifteen of the hits still wrong or open, over every
replay, were a thrown fighter on a frame their thrower was hit (`.cache/debug/throw-frames.mjs`: 1,068 such frames, 15
wrong or open). All fifteen are one mechanism, read off the decomp and checked on each frame's damage and freeze.

**The frame, in the order the game runs it** (`fighter.c` at 79b13a3). Every fighter's `Fighter_procAnim` (priority 1)
runs before any hitbox is checked (`Fighter_procAttackColl`, 13) or any hit resolved (`Fighter_procCollResolve`, 14).
It advances the animation by the throw's rate, runs the subaction script (`ftAnim_8006EBA4` → `ftAction_80073240`),
which makes the throw's own hitbox on its frame, and then the state's animation callback, the throw's, which lets go on
the frame command 20 set its flag (`ftCo_800DD724`). So a throw's own hitbox and its release both land before anything
that hits the thrower on that frame. *Traced since:* the transfer frames' "inferred from those three, not traced
through the frame loop" (above) is this.

- **The release** (`ftCo_Throw.c`) clears the thrower's hold, lands the slot-0 hitbox's damage through
  `ftColl_80076640` — into the frame's sum (`x1838_percentTemp`) and its largest whole damage (`x183C_applied`) — and
  credits the thrower (`ftColl_80078710` → `ftColl_8007861C`, which writes `x18c4_source_ply` and `x18ec_instancehitby`:
  `lastHitBy` and the attack instance, `Recording/SendGamePostFrame.asm` at slippi-ssbm-asm abbe0ce).
- **Then the hits.** A hit on a fighter still held is halved (`ftColl_800765F0`); on one just let go it is not.
  `ftColl_8007A06C` credits the hit with the largest knockback in the victim's log, writing the source over whatever the
  release wrote — and the release is not in the log. Each hit's knockback is from its hitbox's damage as set, not the
  halved figure (the log's count is `hit0->unk_count`, `ftColl_80076ED8`), at the victim's percent with the frame's
  damage on it (`ftColl_80079AB0`).
- **Then the transfer**, where the thrower was launched holding them (`ftCo_8008EC90`): the throw's slot-1 hitbox on
  the victim (`ftCo_800DE854`), where their credited hit was the thrower's own (`x221C_b0`) or the log's damage is under
  6 — its damage on top and no credit, `ftCo_800DE854` booking it through `ftColl_8007891C` and never `ftColl_8007861C`.
- **The freeze** is the frame's largest whole damage — the release's among them, the transfer's not — times 1.5 for an
  electric credited hit. A release with nothing logged freezes nobody (the throw rule's premise), but the thrown
  fighter's body landing on somebody freezes them as its attacker.

**The fifteen, each exact** (damage, freeze and credit; the knockbacks from `knockbackUnits` on the disc's hitboxes):

| shape | hits | the damage |
|---|---|---|
| the throw's own hitbox, its first frame, as the thrower is launched | 10 | own (staled) + the transfer, with the striker's hit halved where it caught the victim too |
| the release and another hit on the frame it lets go | 3 | release + the other hit unhalved, with the own hitbox where it comes out that frame |
| a transfer read on a release frame | 1 | the release alone (20220718T152454 f7476: Marth's 4) |
| a transfer under a hidden freeze | 1 | the striker's half + the transfer, the victim's freeze one below what they had left (20220517T201735 f1863) |

Four of them, worked: 20220424T000528 f177, a Captain Falcon's forward throw's own 5 and the transfer's 3, 8.00 — the
transfer rule had read the 5 as half the striker's 10. 20260629T215640 f1374, a Peach's forward-throw 2, a
Jigglypuff's forward aerial's **10** halved (its 12 hit the Peach), and the 3: 10.00, freezing 4 for the 5 — the Peach's
2 at 52 knockback beating the aerial's 38, which is why the transfer went on at 7. 20250425T160926 f4378, a Sheik's
back-throw 5 — growth 0, base 0, so no knockback at all — a Donkey Kong's 2 halved and the 3: 8.83, the Donkey Kong
credited. 20260626T184639 f3906, a Peach's 2, a Shine's 2.45 and the 3: 7.45, freezing 4 — 3 × 1.5 for the credited
Shine (90 knockback against the Peach's 79).

**The population** (`.cache/debug/shape-a.mjs`, every replay, each frame a thrown fighter's thrower's script ran an
event, scored as the harnesses score): 36 frames on which the throw's own hitbox came out with its thrower launched, and
407 on which a throw let go as its thrown fighter froze for more than the release. The chain had 10 of the 36 wrong or
open — the table's ten — and 6 of the 407: the table's three, and three with the thrower unhurt (below). And of
10,809 frames where the own hitbox came out with its thrower unhurt, the thrown fighter took exactly the own hit,
staled, on 10,746 — the hitbox lands on its first frame — nothing on 26, and more on 37.

**Built** (`ownHitOnLaunch` and `releaseAndHit` in `resolveViaTransferFrame`): on a thrown fighter whose thrower was
launched, the frame's damage is read every way the frame can make it — the own hit, the release, the striker's hits
(each of their hitboxes out on the frame, halved or not), the transfer — at each fighter's rebuilt stale factors; a
reading stands where its sum is exact, its freeze the victim's and its transfer the one its knockbacks call for, and
the answer is the credit every standing reading gives. On the frame the throw lets go nothing is transferred; and a
transfer's hit may hide under a freeze counting down where one hitbox gives the holder's freeze whole and the
victim's halved.

Measured in two arms, every answer compared. The own-hit reading and nothing transferred on a release frame
(`.cache/full-toh` against `.cache/full-tloop`): labelled 197,504 / 9, 12 open → **197,508 / 7, 10 open**; replays
600-1700 171,156 / 13 → 171,158 / 12 and 3000-5356 352,206 / 29 → 352,211 / 26, scored against `lastHitBy`; replays
1-600 unchanged. Six errors fixed and five open hits answered, and 15 right answers moved, the same player each. Then
the release and a hit, and the hidden freeze (`.cache/full-trh` against `.cache/full-toh`): labelled unchanged; 600-1700
→ **171,159 / 11** and 3000-5356 → **352,214 / 24**; three errors fixed and an open hit answered, and 79 right answers
moved to the release reading, the same player each — the throw rule's, the launch's, move timing's and the
signatures'. Nothing anywhere turned wrong or open in either. All fifteen are answered, each the record's. Made the
default and run again (`.cache/full-tdef`): no answer changed anywhere against `.cache/full-trh`. The ledger 23 → 19:
the holder class empty, and the throws 7 → 5. `SDS_NO_THROW_OWN_HIT`, `SDS_NO_RELEASE_AND_HIT`,
`SDS_NO_TRANSFER_AFTER_RELEASE` and `SDS_NO_TRANSFER_HIDDEN_FREEZE` turn them off.

**A data error found on the way** (`scripts/read-throw-release.mjs`): the reader walked a script's loops once, so three
throws that hit their victim over and over before letting go had the wrong release frame — Jigglypuff's down throw
24 (it is 63: four 1s thirteen frames apart, a 3 on 62), Bowser's up throw 24 (52) and Ness's down throw 14 (30).
Read again with the loops walked (`.cache/debug/dump-loops.mjs` prints Jigglypuff's). Measured alone (`.cache/full-tloop`
against `.cache/full-fin11`): no answer changed anywhere.

**Read, not built:**

- **A throw's counter is float32.** `throwLetGo` advances the thrower's counter in double precision and allows 0.01;
  the game adds the rate in float32, and the script's own timer subtracts it (`ftAction_80073240`: `timer -=
  frame_speed_mul`, a command running once it is 0 or less). 20221212T153657 f1628: a Marth's up throw at 4/3 a frame
  stood at 10.666666 (0x412aaaaa); 10.666666 + 1.3333334 is 11.999999 in float32, short of its release on 12, and the
  thrown Fox took the Jigglypuff aerial's half and the transfer at 0.93 (2.80 + 2.79), not the release. Right either
  way; how many frames sit on that edge is not counted.
- **The release frame with the thrower unhurt** — no transfer, the same order. Three of the population's: 20220520T165849
  f7059, a Captain Falcon's up-throw release (3) and a Jigglypuff's 10.44, given to the Falcon because his up throw's
  hitbox (out since frame 11, so spent on the thrown Sheik) caught the Jigglypuff that frame (`throwHitboxConnected`);
  20220620T140859 f8754, a Jigglypuff's forward-throw release and own hit (5 and 7) and a Marth's 14, whose knockback
  beat the 7; and 20221227T195927 f2850, open. Five right answers of the throw rule's are the same shape with the own 7
  winning.
  *Built since (23 Oct 2026):* two readings. A hitbox lands on a fighter once while it is out, so the throw rule counts its
  own hitbox as caught on the thrown fighter only on the frame it came out, or where it has been out since without
  hurting them (`throwHitboxUnspent`); and on the frame a throw lets go with its thrower unhurt, the release and what
  landed after it are read as `releaseAndHit` reads them, the strikers every fighter who froze afresh on the frame, each
  hit whole — answered only where the reading names somebody besides the thrower, or cannot tell. Taken for the thrower
  too, the second moved 3,561 more right answers off the throw rule and exact damage, the thrown body's own freeze
  reading as the release alone (`.cache/full-tro`). Measured so (`.cache/full-tro2` against `.cache/full-tdef`), every
  answer compared: replays 3000-5356 352,214 / 24 → **352,216 / 22**, f7059 and f8754 fixed; 128 right answers moved to
  the release reading and 12 off the throw rule, the same player each; labelled, replays 1-600 and 600-1700 unchanged,
  and nothing anywhere turned wrong or open. f2850 is a Sheik's needles beside the release, read by neither.
  `SDS_NO_THROW_HITBOX_SPENT` and `SDS_NO_RELEASE_AND_OTHER_HIT` turn them off.
- **A throw's own hitbox and a projectile on the held fighter, the thrower unhurt.** 20221211T212540 f5495: a Sheik's
  back-throw 5 came out (frame 15; growth 0, base 0, no knockback) as a Sheik's needle caught the Falco she held, halved
  to 1.50 — 6.50, freezing 4, the record naming the needle's owner. The log's damage was 6 or more and its credited hit
  not the holder's, so the Falco broke loose with nothing transferred; the branch of `ftCo_8008EC90` that takes that
  path ends in `ftCo_800DE2F0` on the holder, and the Sheik went to DamageN1 at 0.00%, unhurt (what `ftCo_800DE2F0` does
  is not read). The contested signature gave it to the thrower. The own-hit reading asks a launched thrower and a fighter's hits, not an item's; not built.
- **What the record shows for a throw's own hit.** On 10,746 frames where the own hitbox came out with the thrower
  unhurt and the thrown fighter took exactly it, the record names the thrower on 3,215 and nobody on 7,531 — `lastHitBy`
  naming nobody (6 on 20220517T201735 f1862, the one looked at), as a grab leaves it when it connects
  (`ftColl_80078754`, called from `Fighter_procGrabColl`: the instance credited, then `x18c4_source_ply = 6`). Why the
  own hit does not write it again is not traced, nor how the 7,531 split between replays with the attack-instance record
  and without.

### A throw's shots are electric, and wide — read, not built

*23 Oct 2026, from the throw class.* Read off the disc (`scripts/read-reflection-data.mjs`, which now prints each item
hitbox's angle, growth, weight-set, base and element, decoded from the top bit as `spawn_hitbox_3` and
`it_create_hitbox_4` declare them): a laser fired during a back, up or down throw is the laser's state 1, and its two
hitboxes are **2, electric** — Falco's growth 100 and base 30, size **7.81**, at −3.91 and −7.81 down the beam; Fox's
with no knockback, size 6.64 — where a Blaster shot is 3, normal, size 1.17. So a Falco throw shot freezes its victim
electric: 2 freezes 3 × 1.5 = 4. The throw class's last three are this, or beside it:

- 20260722T104617 f10193 (open): a Luigi on a Falco's down-throw Blaster took his shots, 2.00 and 1.82 freezing 4 each
  (f10187, f10191, f10196) — and at f10193 4.82 freezing 6: a shot's 1.82 and a Sheik needle's 3.00 (the needle beside
  him changed state that frame), the larger whole damage 3 freezing 4 and the credited shot's electric 1.5 making it 6,
  the record naming the Falco. Two items on one frame; no rule splits a laser and a needle. *One does since (23 Oct
  2026): 2e, "Projectiles among the split's sources"; f10193 answered.*
- 20250418T230259 f3134 (wrong): two Falco up-throw shots, 1.82 each, 3.64 freezing 4 (electric), the two vanishing on the
  frame, their Blaster 44 units off — past the throw-laser rule's 30-unit reach, which counts the Blaster, and over
  its cap of one Blaster's worth. The shots were 18 and 27 units from the Sheik's position; their size 7.81, against
  the 1.17 the beam's measured reach was built on (2d, "A laser's beam"), is the lead. Not built: the reach a
  throw shot needs is to be measured, not guessed.
  *Built since (23 Oct 2026):* `inLaserBeam` reads a laser in state 1 by its own hitboxes — its beam ending at its last
  hitbox, -7.81 for Falco's and -2.54 for Fox's, at the scale a Blaster shot stretches to (taken, not read, for state
  1), and reaching across farther by as much as its hitboxes are wider (6.64 and 5.47) — so both of f3134's shots
  reach the Sheik, and the item rule's cap is two shots' worth. Measured (`.cache/full-tsb` against `.cache/full-tpd`),
  every answer compared: labelled 197,509 / 6, 10 open → **197,510 / 5, 10 open**, f3134 fixed; replays 3000-5356 an
  open hit answered (20221122T182640 f8225); four right answers moved to the item rule, the same player each; nothing
  anywhere turned wrong or open. `SDS_NO_THROW_SHOT_BEAM` turns it off. (The widening reads a measured reach as hurtbox
  plus hitbox, which the beam's own section measured rather than read.)
  *Since 29 Oct 2026 (2d, "A throw's shots land each on its own, two on one frame") the throw-laser rule's cap counts
  the shots that can land on the frame, at a throw shot's 2; its reach still counts from the Blaster.*
- 20250417T213122 f9387 (open, flinchless): a Jigglypuff shielding took 3.00 unfrozen, her `lastHitBy` turning to 6,
  her attack instance still the Marth whose thrown body hit her shield three frames before. ~~A hit with no attacker
  credited (`ftColl_8007861C` with none writes 6), the instance stale.~~ *Superseded (23 Oct 2026): a tip of the
  thrown body's hitbox. On f9383 the throw let the Marth go 10 units from her and she froze 4 without damage, her
  record moving to the thrower; a tip logs half its whole damage and lands it as the freeze runs out, and on f9383 + 4,
  3.00, half the body's 6, landed. Answered: "A thrown body's tip hit", below. What turned her `lastHitBy` to 6 on the
  frame is not read — a grounded fighter's is reset by `ftCommon_800804FC` and by the `x18C8` timer
  (`Fighter_procAnim`), and which ran here is not checked.*

### A Fox's throw shots on a bystander and on a release — shipped

*23 Oct 2026, from the older replays' residue (What remains).* Two of its four throws were a Fox's unseen throw
shots — fired and landed on one frame, so never in the item list — which leave their victim unfrozen, a Fox shot having
no knockback (2d).

- 20220517T210159 f6619: a Fox up-throwing took his teammate for 1.82 as his throw fired, the record naming him, his
  Blaster 26 units off. `resolveViaThrowLaser` asks whether the victim is the fighter its owner threw by walking back
  for the victim's last hold, and found one — the teammate up-thrown by somebody else 56 frames before — and turned the
  Fox down there, never asking its own bystander question. A hold by somebody else in the look-back is not the
  victim being in their hands now; the rule now asks the bystander question of the victim as they are
  (`SDS_NO_THROW_LASER_BYSTANDER=1`).
- 20230113T182017 f383: a Fox's up throw let a Fox go, 2.00, on the frame the other Fox's back throw fired, 1.82 — 3.82
  unfrozen, `lastHitBy` naming the back-throwing Fox, the shot's hit writing it after the release had
  (`ftColl_8007861C`, the release in `Fighter_procAnim`, the hit in the collision after it). `resolveViaReleaseProjectile`
  read only the projectiles the item list shows; it now takes a Fox's unseen throw shot beside the release, its
  Blaster by the victim on a frame the throw fires (`throwFiresNow`), the shot's 2 at the throw's factor
  (`SDS_NO_RELEASE_THROW_SHOT=1`).

Measured together (`SDS_EXPERIMENTS=throw-laser-bystander,release-throw-shot`, `.cache/full-tlb` against
`.cache/full-sfld`, each changed answer put to its change), every answer compared: f6619 and f383 fixed and an open hit
answered (20220817T200537 f1824), over the older replays; four right answers moved to the throw-laser rule, the same
player each — three over the scoreable replays; the scoreable totals unchanged; nothing anywhere turned wrong or open.
Made the default (`.cache/full-tlbd`). The third Fox, 20230113T182017 f395 — the up-throwing Fox's later shot on the same
fighter, 1.82, which exact damage gives the back-throwing one — is not read. *Fixed since (24 Oct 2026; 2d, "A throw's
shot read only on a frame it fires"): the back throw was not on a frame it fires.*

### A thrown body's own hitbox, read off the disc — shipped

*23 Oct 2026, from the older replays' errors.* Five of the 44 wrong answers over the replays scored against `lastHitBy`
at e3e9feb were one shape: a bystander hit for exactly 6.00, freezing 5, beside a fighter just thrown, on the frame the
throw let go or a few after, the record naming the thrower — 20230102T000305 f700, 20221217T213540 f1027,
20220426T163120 f7440, 20220426T205326 f751 and 20220706T200738 f975. Move timing had named a bystander on four, and
the contested signature on the fifth.

**What the body is, read off the disc.** Every fighter's DamageFlyHi, N, Lw, Top and Roll scripts make hitbox 0 of 6 on
their first frame (`scripts/dump-subaction.mjs`; Fox's, Jigglypuff's and Marth's alike), and the create command carries
a flag that keeps the box only on a fighter being thrown: `ftAction_8007121C` at 79b13a3 skips a command flagged
`xF_b4` where the fighter's `x1064_thrownHitbox` has no owner. The hit is logged to that owner, the thrower
(`ftColl_80076ED8`), lands unstaled — 6.00 on all five — and turns the flyer's own `lastAttackLanded` to 1 (all five: 13,
15 or 53 to 1). So 6 is the body's figure, and `lastAttackLanded` turning to 1 on the flyer its booking.

**Built:** where a bystander took exactly 6.00 — 3.00 held, halved — on a frame a flyer's `lastAttackLanded` turned to
1, the thrown-collision rule, asked after move timing because a frozen flyer beside a victim is weak evidence alone, is
asked first (`resolveViaThrownBody`). And a flyer's thrower, where two fighters throw the same way at once, is the
decisively nearer one, as the throw rule settles it (`throwerOf`): f975's Fox was forward-thrown by a Sheik into a
Marth that a Jigglypuff, forward-throwing too, had thrown, and the body had no thrower. Measured (`.cache/full-tbf2` against `.cache/full-tro2`), every
answer compared: replays 1-600 92,277 / 9 → **92,278 / 8**, 600-1700 171,159 / 11 → **171,160 / 10** and 3000-5356
352,216 / 22 → **352,220 / 19**, scored against `lastHitBy` — the five fixed and 20220719T193425 f6273 answered; labelled,
broken and flinchless unchanged; 3,140 right answers moved to the new reading, the same player each, 3,062 of them the
thrown-collision rule's and 78 move timing's; nothing anywhere turned wrong or open. Asked first without the victim's
fresh freeze (`.cache/full-tbf`) it also took 20221222T144527 f358, a Sheik down-thrown by a Falco whom a thrown
Marth's body launched: she took his throw's 3 unfrozen as he let go of her (`ftCo_800DCFD4`), which a held 3.00 also
is, and her countdown read as a crouched freeze — so the reading asks the body's own fresh freeze. The nearer thrower
changes no answer alone. `SDS_NO_THROWN_BODY_FIRST` and `SDS_NO_THROWER_OF_NEARER` turn them off.

**And with its thrower's own hitbox** (23 Oct 2026). 20220425T000807 f50 — the throw class's old "another Jigglypuff
forward throw, 13.00, not 12": her forward throw let go of a Marth whose body hit a Fox on the frame her throw's own 7
came out and hit him too, 13.00 freezing 5 for the 7, both the Jigglypuff's. The body reading takes the body's 6 with
the thrower's own hitbox where it comes out on the frame (`throwOwnHits`), the freeze the larger whole damage's.
Measured (`.cache/full-tkl` against `.cache/full-tbd`): f50 fixed, and 35 right answers moved to the reading off the
two-hit launch, the same player each; nothing else changed for it. `SDS_NO_THROWN_BODY_AND_OWN` turns it off.

### A thrown body's tip hit — shipped

*23 Oct 2026, from the ledger's flinchless f9387* (2e's throw class, "Not read further", above — superseded there).
20250417T213122: a Marth's forward throw let a Marth go on f9383, 10 units from a shielding Jigglypuff, and she froze
4 without damage, her record moving to the thrower; on f9387 she took 3.00 unfrozen. A tip of a hitbox logs half its
whole damage and lands it as the freeze runs out (`ftColl_80076ED8`; section 2), a half of 3 freezes 4, and the body's
hitbox is 6 (`THROWN_BODY_DAMAGE`, above) — 3.00 on its own freeze's count. The phantom rules read a fighter's moves,
and a thrown fighter is in none. **Built:** in `phantomExactFits`, a flyer within reach of the victim on the
freeze's first frame, thrown by somebody `throwerOf` names, whose body's half — halved again on a held victim — is the
damage, read as the thrower's. Measured (`SDS_EXPERIMENTS=thrown-body-phantom`, `.cache/full-spc` against
`.cache/full-ssnd`, beside the split's projectiles and Sheik's chain, each changed answer put to its change), every
answer compared: f9387 answered — flinchless **3,481 / 0, 2 open → 3,482 / 0, 1 open** — and no other answer changed
anywhere. Made the default (`.cache/full-spcd`, identical answer for answer); `SDS_NO_THROWN_BODY_PHANTOM=1` turns it
off.

### A partner caught mid-attack trades only with a hitbox out — shipped

*28-29 Oct 2026, from the second set's residue.* 20261019T190110 f10702: a Falco forward-threw a Fox — the throw's own 4
landing on him on f10693, its release's 3 on f10697 — and the Fox flew in DamageFlyN into his teammate Marth's up tilt.
On f10702 the up tilt, on its frame 6 at the Marth's rebuilt factor of 0.93, took 7.44 off the Fox and 8.37 off a
Jigglypuff beside him (its 8 and 9; `PlMs.dat` subaction 58 makes 9, 9, 8 and 12 on frame 6), and the Fox's body took
exactly 6.00 off the Marth, 38.54 to 44.54, who froze 5 — one hit of 6, and his own freeze for the up tilt besides. The
record names the Falco: the Marth's `instanceHitBy` turned to the Falco's own instance, and the Fox's `lastAttackLanded`
16 to 1, the body's booking ("A thrown body's own hitbox, read off the disc", above). Blinded, the rules gave it to the
Fox himself, by the contested signature. All of it was read off the frame cache and the disc by the residue
investigation of 28 Oct 2026 (`.cache/debug/frame-dump.mjs`, `.cache/debug/wf-f10702-jp.mjs`,
`scripts/dump-subaction.mjs`), and reproduced by its refuter (`.cache/debug/wf-f10702-ref-raw.mjs`).

**Why the rules missed it.** The thrown-body read (`resolveViaThrownBody`) passed every test of its own — a fresh
freeze, 6.00 exactly and the 5 a hit of 6 freezes, one flyer's record turning to 1, `throwerOf` naming the Falco — and
then asks the thrown-collision read for its thrower. There the Fox, hurt on the frame and not let go on it, stands only
as having traded with the victim, and that is voided by anyone else beside the victim who connected on the frame or
whom the victim hit mid-attack (the trade guard in `struckBeside`, for a fighter "who may have landed it as they were
caught"). The Jigglypuff passed: 11.7 units off the Marth, hurt by him, on her forward aerial. So the read came out
empty; the landed signature found the Fox's record turning to 1, and `throwerBehind`, which walks a body back to its
thrower only where it froze unhurt, left him named. The Jigglypuff had landed nothing. She was on the update that took
her counter from 5 to 6, and her forward aerial makes its first boxes, 12 and 10, on frame 7 (`PlPr.dat` subaction 69);
its damages at her factor of 1.0 — 12, 10 and 7 — cannot make 6; and her `lastAttackLanded` stood at 0, as it had since
her respawn on f10445.

**What the game does.** Every fighter's script runs before any hitbox is checked: `Fighter_procAnim` is set up at
priority 1, `Fighter_procAttackColl` at 13 and `Fighter_procCollResolve` at 14 (`ft/fighter.c` at 79b13a3, read through
`gh api`; the order "A throw's own hitbox, and its release, on the frame its thrower is hit" reads). So a box whose
create command is on a later frame than the move has reached on this update does not exist when the frame's hits are
found, and a fighter caught on that update has landed nothing with the move. That a frame-N box is out on the update
that takes the counter to N is the convention every damage test reads ("The damage on the frame the move is on": of
143,451 labelled hits whose attacker froze alone on landing them and whose damage the move fits, 143,421 were fitted by
a window out on the counter they froze on), and it was checked on these two moves in scratch by the investigation's
refuter (`.cache/debug/wf-f10702-ref-timing.mjs`, over 55 of the second set's replays with a Jigglypuff or a Marth,
counting landings where the victim's record named the attacker and his instance): the Jigglypuff forward aerial landed
at the earliest on the update that takes its counter from 6 to 7 — 175 landings there, none on 5 to 6 — and the Marth
up tilt on 5 to 6.

**Built:** where the thrown-body read asks, a partner hit mid-attack stands for the trade only where their move had a
window out on the frame (`hitboxOutOneFrameOn`, off `getMoveHitFrameWindows`): the counter one frame on, held while
they are frozen at hitlag 2 or more as `counterOneFrameOn` holds it, and otherwise moved on by the step it took onto
the frame before where it rose in the same state, by one where it did not; a window out from its first frame to just
short of the frame after its last, wrapped by the move's length. A move with no windows, or a fighter whose character
is not known, keeps the guard; Nana is read by her own frame data. The chain's own three calls of the thrown-collision
read keep the guard as it was.

**Counted before it was built** — in scratch by the residue investigation of 28 Oct 2026, not by the harness (the
patched copies `.cache/debug/wf-f10702-ra.mjs`, `-ref-ra.mjs` and `-cost-ra.mjs`; every hit whose thrown-body or
thrown-collision reading moved re-run blinded through the full resolver). Over the second set only f10702 moved; over
replays 1700-3000 nothing; over the older replays at walk indices 0-900, scored against `lastHitBy`, one method,
20221207T201218 f229 — a thrown body's 6.00, with a Jigglypuff beside the victim on her back aerial's counter 7 to 8 and
its first window at 9 — from the trade rule to the thrown body, for the same player. The sketch moved a frozen partner's
counter on by one. Over those three slices (2,452 replays; the copy `-cost-ra.mjs` walked by
`.cache/debug/wf-f10702-cost-pop.mjs`) the test lifted the guard on 62 partner readings on any thrown-collision call —
three of them the thrown-body read's, f10702, f229 and 20260708T172332 f572, the last changing nothing — and 12 of
the 62 were partners frozen at hitlag 2 or more whose counter as it stood was inside a window: 20261014T155237 f1445, a
Jigglypuff at hitlag 3 on her down aerial's counter 12, inside its 11-12, landed it on the victim on that frame, 2.00,
the victim's `lastHitBy` turning to her. Held, those 12 stand and the same two hits move (the 14 replays concerned
re-run in full). Asked on every thrown-collision call, over the same replays, it moved the same two and nothing more;
so only the thrown-body read asks.

**The review of 29 Oct 2026** found nothing in the code to change. It asked only that the scratch counts — the 62 and
the 12, and the every-call arm's — name the replays they were counted over (above).

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, `.cache/full-new-rx28` against `.cache/full-new-shtx`, and `.cache/precision-*-rx28.txt`
against `-shtx`: both scored sets and the older replays), every changed answer re-run under each alone
(`.cache/debug/attr-rx28/join.txt`): f10702 fixed, P0 by the contested signature to P3 by the thrown body — one of the
two labelled errors the readings together took off the second set, 42,207 / 3 → 42,215 / 1 — and f229's right answer
moved from the trade rule to the thrown body over replays 1-600, the same player. Of the 768 answers the readings
together changed, over every set — the older replays at walk indices 900-1700 and 3000-5356, which the scratch counts
never reached, among them — no other is one it gives alone; an answer it moved that another reading moved back would
not show there. Neither game had an Ice Climbers in it (the replay indexes' players), so no Nana was read; nothing
anywhere turned wrong or open. `SDS_NO_PARTNER_HITBOX=1` turns it off.

**Not read, or not covered.** The counter is read under the window convention above, checked on two moves and not
traced through the subaction interpreter: a move played at a rate other than whole is moved on by its last step, and a
looping one wrapped by its length, where the script's own timer (2d, "A throw's shots fired by its script's own timer")
carries a float residue this does not. Nana's windows, read under her own name as the neighbouring rules read them,
have not been seen to matter. `throwerBehind` still refuses a body hurt on the frame, so where the collision read stays
empty the landed signature can name a flyer whose only hitbox was its thrower's — the second weakness f10702 showed,
untested. And the release rule's like guard (`releaseDamageOnly`), which the refuter named, is held since to a hitbox
out by a test of its own, built in the same investigation (`hitboxCouldBeOut`: a window of the move's damage out on the
bystander's counter of the frame before, or on that counter one frame on); the two tests ask one question two ways, and
have not been reconciled.

### A throw let go short of tumble lands no body — shipped

*28 Oct 2026, from the older replays' residue* (its guessIdle class at ptxd, `.cache/ledger-older-ptxd.txt`).
20230105T152805 f11817, over replays 600-1700: a Marth's forward throw let a Sheik go on f11792 for 4.00, and she went
from ThrownF (239) straight into DamageAir3 (86) at a launch of 2.343 a frame, staying in it 25 frames, never in a
DamageFly state. On f11817, overlapping a Mario as his jab hit her for 2.76, she froze fresh — and the Mario took
12.00, freezing 7, which the thrown-collision rule (`resolveViaThrownCollision`) gave to the Marth. It was a Bowser's
forward tilt on its first active frame: it took the shielding Marth for 14.00 on the same frame, the Marth and the Mario
both freezing 7, the Bowser's `lastAttackLanded` turning 0 to 7, and the Mario's 12.00 is its 12 box exactly
(`PlKp.dat` subaction 55, AttackS3S, makes 14, 12 and 13 on frames 12-16, as the refuter read it off the disc), no room
beside it for the body's 6; `lastHitBy` names the Bowser. Read off the replay by the residue investigation of 28 Oct
2026 (`.cache/debug/wf-f11817-look.mjs`, `wf-f11817-speed.mjs`) and re-derived by its refuter, who found besides that
the Sheik had passed 0.95 and 0.4 units from the Mario on the two frames before without hitting him.

**Why there was no body, read off the disc and the decomp at 79b13a3.** The body is hitbox 0 of 6 made on the first
frame of DamageFlyHi, N, Lw, Top and Roll (subactions 177-181), kept only where the fighter's `x1064_thrownHitbox` has
an owner (2e, "A thrown body's own hitbox, read off the disc"). DamageHi1 through DamageAir3 (165-176) make no hitbox at
all, in every fighter's file (`scripts/dump-subaction.mjs` over 25 files, run on 29 Oct 2026 as the reading was built,
and by the refuter; `src/data/framedata-disc.json`'s 27 characters alike). The release sets the owner and picks the
state: `ftCo_800DE7C0` (`ftCo_Thrown.c`) puts `fn_800DE798` in `x21EC` and calls `ftCo_8008DCE0` (`ftCo_Damage.c`),
which picks the state and enters it through `Fighter_ChangeMotionState` (`fighter.c`) with flags 0x40 — clearing the
owner, then running `x21EC`, whose `ftColl_8007B8CC` sets it to the thrower again. For a forward, back or up throw the
state comes from `ftCo_803C5520`, by ground or air, knockback level and `x184c_damaged_hurtbox`: levels 0 to 2 give
DamageHi1 to DamageAir3 (75-86), level 3 a DamageFly state. So one let go short of tumble lands in DamageHi1 to
DamageAir3 with an owner and no box, as f11817's Sheik did. A down throw's release is DamageFlyTop whatever its
knockback: `ftCo_800DD724` (`ftCo_Throw.c`) passes `motion_id == 222`, ThrowLw by the `ftCommon/forward.h` enum,
which `ftCo_800DE7C0` turns into an `arg1` of 90, and `ftCo_8008DCE0` takes an `arg1` other than −1 as the state, at
knockback level 3 (read in the review of 29 Oct 2026 and re-read for this section; the investigation's refuter had it as
the up throw's). A thrown state's script can make a body as well: six throwers' ThrownB, subaction 263, an 8 at 361
(2e, "A throw begun and cut short inside one frame").

**Counted before it was built** — scratch, by the residue investigation, not the harness. Over every `thrown` answer in
the ptxd answer files of both scored sets and the older replays — 425, in 382 replays, with the 438 `thrown-body`
answers in those replays (`.cache/debug/wf-f11817-probe.mjs`, its output beside it, re-tallied by the refuter) — every
body that booked itself off a release frame, its `lastAttackLanded` turning to 1, was in a DamageFly state on the frame
before: 254 of 254 among the `thrown-body` answers, and every one among the `thrown` answers too (recounted off the
probe's output for this section). The cost check's patched copy (`.cache/debug/wf-f11817-cost-ra.mjs`), asked stock and
patched on every frame and fighter of the main collection's 1,203 recorded games, the second set's 252 and the older
replays at walk indices 0-1700 (`wf-f11817-cost-walk.mjs`, blinded), changed the rule's own answer on 555 frames: 469
with a victim who took no damage, which neither harness scores and no stats pass asks — the conversion, combo, knockout
and flinchless passes call the resolver only on a frame with damage taken (`calcDamageTaken`; read in the review of 29
Oct 2026) — and the other 86 nearly all the thrower's own throw shots, which earlier rules answer, f11817 and f1507 the
only two the thrown rule decided. Over the 74,504 hits of the 394 games it changed in, f11817 went right and
20260715T161309 f1507 moved to the contested signature for the same player, its flyer in DamageAir2 (85), re-hit on
f1498 since its throw, as the refuter read it.

**Built:** the thrown-collision rule passes over a flyer whose state on the frame before was not a DamageFly state
(`DAMAGE_FLY_RANGE`), unless it was a Thrown or cargo-thrown one (`letGoNow`): a release frame, where a body that
landed can show DamageN or DamageAir after, relaunched by a second hit (the Jigglypuff forward throws at
20221228T172909 f229, 20260709T152502 f6580 and 20220310T212902 f3396, the release's 5 and the throw's own 7 both on
frame 10 of `PlPr.dat`'s ThrowF, as the refuter read them), or a ThrownB whose script may carry a body. On a swing's
first frame the flyer was held on the frame before and is passed over, but `throwerOf` walks back only through damage
states to a Thrown one and names no thrower behind a capture state, so the rule had nothing to give there — read off
the code, not measured; such a swing is read through the landed signature (`throwerBehind`, `thrown-signature`). The
state is read off the frame before, the one the collision ran in, unless a landing or a ledge changed it earlier in the
frame — not checked. The review of 29 Oct 2026 found the gate doing what its comment said and changed no code; it
narrowed two of the comment's claims — the DamageFly states the only damage states whose scripts make a body, not the
only states, and a down throw's release DamageFlyTop — each checked against `framedata-disc.json` and the decomp at
79b13a3 before the comments took it.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (29 Oct 2026;
`.cache/full-rx28`, `full-new-rx28` and `precision-*-rx28.txt` against the shtx arm's, both scored sets and the older
replays), every changed answer re-run under each reading alone and in five pairs (`.cache/debug/attr-rx28/join.txt`):
of the 768 answers that changed, this reading alone gives two. f11817 fixed over replays 600-1700, scored against
`lastHitBy` — the Marth by `thrown` to the Bowser by the contested signature, `thrown` there 119 / 1 → **119 / 0** —
and f1507, a flinchless hit of the main collection, moved from `thrown` to the contested signature for the same player,
flinchless `thrown` 3 → 2 and the contested signature 16 → 17; none over replays 3000-5356, which the scratch walk had
not reached. Nothing anywhere turned wrong or open. `SDS_NO_FLYER_DAMAGEFLY=1` turns it off.

**Not read, or not covered.** The second arm the investigation proposed — the flyer's launch under 2.3 a frame on the
frame before (`THROWN_HITBOX_SPEED`, where the decomp switches the body off; `throwerOf`'s note), where f11817's Sheik,
at 1.12, also was — is not built: in scratch it changed the rule's own answer on 614 frames of the scored sets and 492
of the older slice, every one beyond the state test's a slow DamageFly flyer beside an unhurt victim, and the same two
answers, its changes not followed through the stale table in the games only it touches. A flyer relaunched into a
DamageFly state by an ordinary hit after its throw has no body either, read off the decomp and not checked against a
replay: `ftCo_8008DCE0`, entered with an `arg1` of −1 for an ordinary hit, passes 0x40 to `Fighter_ChangeMotionState`,
which clears the owner unless `Ft_MF_SkipThrowException` (1 << 8, `ft/forward.h`) is set, and the release's `x21EC`,
which set it again, has run and been cleared. Such a flyer passes this gate; how many hits turn on it is not counted.
And `throwerOf`, which the phantom rules' thrown-body tip and the phantom guard read as a body, still names a thrower
for a flyer in DamageHi1 to DamageAir3: the gate is the thrown-collision rule's alone.

### The climbers' throws read under their disc name — shipped

*24 Oct 2026, from the second set.* 20261022T193936 f1107: a Popo's down throw let a Sheik go as her own teammate Falco's
laser reached her, 9.00 — the release's 6 (`getThrowReleaseDamage`) and the laser's 3 — the record naming the Falco; the
rule for a projectile on a thrown fighter as the throw lets go (2d, "A projectile on a thrown fighter as the throw lets
go") should read it, and left it open. Its `throwLetGo` came out null: `src/data/throw-release.json` keys the climbers
by their disc file's fighter, Popo — as `src/framedata.mjs` keys its tables, mapping "Ice Climbers" to it
(`FRAMEDATA_NAME_OVERRIDES`) — and `throwReleaseFrame` asked under the name slippi-js gives, "Ice Climbers", and got
nothing. So no rule that asks whether a throw had let go ever read a Popo's throw; Nana's, asked under her own name, were
read. **Built:** `throwReleaseFrame` reads the climbers under Popo (`THROW_RELEASE_NAMES`). Measured with "A held bomb
measured from where it shows as it goes" (`SDS_EXPERIMENTS=ic-release`, `.cache/full-bhic` against `.cache/full-tspd`,
each changed answer re-run under each change alone): f1107 answered, and three right answers moved to the release-and-hit
rule, the same player each (20221206T153531 f7931, 20221206T154601 f5300, 20261022T193546 f8116); nothing anywhere turned
wrong or open. Made the default (`.cache/full-bhicd`); `SDS_NO_IC_RELEASE=1` turns it off. The same mismatch sits in
`src/data/item-throw.json`, read by `throwSpeedOf`, not yet fixed. *Fixed since (24 Oct 2026; `SDS_EXPERIMENTS=ic-item-throw`,
`.cache/full-obic2` against `.cache/full-bhicd`): no answer changed, a Popo throwing an item onto a fighter on the frame it
leaves the hand not being in the collection; `SDS_NO_IC_ITEM_THROW=1` turns it off.*

> **Superseded (29 Oct 2026: 2e, "Nana's own attack instance, her throw read off her, and a Blizzard puff spent
> unseen").** "Nana's, asked under her own name, were read" is wrong: no rule that asks whether a throw had let go
> read a Nana's throw either. At c14454d every caller of `throwLetGo` passed the slot's character, "Ice Climbers",
> never "Nana", and `throwLetGo` and `throwerAnimation` read only the slot's leader's posts (`frames[…].players`): the
> throw rule asked a Nana throw's release of Popo — at 20261007T123616 f287 it found no release for his jump, state 25,
> and left the hit open.

### A thrown fighter frozen by their own body on the release frame — measured, not built

*23 Oct 2026, from the older replays' residue.* 20230111T153656 f7744: an Ice Climbers' forward throw let a Sheik go into
the climbers' Ness, 6.00 credited to the climbers, and the Sheik, taking the release's 4.75, froze 5 — what a hit of 6
freezes its dealer — her `lastAttackLanded` turning to 1, the body's. The release rule reads a fresh freeze on the
thrown fighter as a hit on them, and a Ness item that vanished beside her took the answer. Reading that freeze as the
body's, the release alone — the flyer's record turning to 1, a fighter beside them taking the body's 6 (3 held), their
freeze 5, nobody else frozen afresh unhurt — was measured (`SDS_EXPERIMENTS=release-body-freeze`, `.cache/full-rbx`
against `.cache/full-tlbd`, beside the next, each changed answer put to its change): f7744 fixed, and seven right
answers turned wrong, every one the throw rule's where the release-and-hit reading or the thrown body had had them
(20250420T223018 f151, 20260713T142446 f4857, 20260716T184644 f1583 over the scoreable replays; 20220426T165445 f9713,
20221226T141844 f726, 20230109T144704 f7941, 20220510T170036 f4778 over the older). There the freeze was the body's
and a hit's at once. Deleted, its numbers recorded in `resolveViaThrowRelease`. *Read since (24 Oct 2026; "The climbers'
throws read under their disc name", above): f7744's thrower is an Ice Climbers' Popo, whose throws no release rule had
read at all; read under Popo, f7744 is unchanged — still the item rule's.*

> **Superseded in part (29 Oct 2026, by the residue investigation of 28 Oct 2026 and its port; 2d, "Ness's bat and
> yo-yo make no hitbox, and an attack with none out trades with nobody").** "The release rule reads a fresh freeze on
> the thrown fighter as a hit on them" leaves out what turned f7744 down. Where the thrown fighter takes no more than
> the release and their body struck a bystander in reach, the rule reads the freeze as the body's (`releaseDamageOnly`),
> and the Ness was struck; its trade guard refused it, reading him, hit mid-attack, as perhaps having caught the Sheik
> as she caught him — and he held his forward smash's charge on its frame 10 (the investigation's reading), its
> hitboxes out only on 16 and 17 (`PlNs.dat` subaction 62). The Ness item that took the answer was his bat, which makes
> no hitbox (`PlNs.dat` article 9). With the guard reading a bystander as a trade only with a window of their move out,
> f7744 went to the Popo by the throw rule.

### A holder knocked into a damage state unhurt was not credited — shipped

*23 Oct 2026, from the older replays' errors.* When a hit on a held fighter is 6 or more and not their holder's own
(`inlineB1` false: `x1838_percentTemp` at `ftCommonData` x3C0 or over and `x221C_b0` unset) and the holder was not hit,
`ftCo_8008EC90` lets them go and puts the holder through `ftCo_800DE2F0` — `ftCommonData` x380's hitbox, no damage in
the replay's percent, and a launch (`ftCo_Damage.c`, `ftCo_Throw.c` at 79b13a3). So a holder who goes into a damage
state unhurt says the credited hit on the fighter they held was not theirs. Counted (`.cache/debug/knocked-loose.mjs`,
every replay): 2,729 such frames; the record names the holder on 41, **every one an Ice Climbers holder** — Nana hits as
another fighter under the same player index — and somebody else on all 2,673 with any other holder. The chain had
named the holder on three of those: 20220630T005716 f6634, a Sheik back-thrown by a Ness who took a Captain Falcon's
forward smash, 20 halved, as the Ness went into DamageN1 unhurt, exact damage reading the 10.00 as the Ness's; the
ledger's guessBusy 20250416T211607 f2216; and 20221211T212540 f5495 (2e, the throw section's needle).

**Built** (`knockedLooseHolder`): no rule may name that holder — not an Ice Climber — for the fighter they held, on that
frame; the rule after it answers. Measured (`.cache/full-tkl` against `.cache/full-tbd`): labelled 197,508 / 7, 10 open →
**197,509 / 6, 10 open**, f2216 to the record's Fox by the launch; f6634 fixed over replays 3000-5356; f5495 wrong to
open, its needle read by no rule; nothing else changed for it. `SDS_NO_KNOCKED_LOOSE_HOLDER` turns it off.

**Read, not understood** (23 Oct 2026): 20221226T152005 f996, over replays 600-1700. A Mario's down smash hit the Falco a
Dr. Mario held (7.20, halved; 14.40 on a Marth beside), the Dr. Mario went into DamageN1 unhurt with `lastHitBy` 6, and
the Falco's `lastAttackLanded` turned to 1 — and the Mario took 8.00, freezing 5, credited to the Dr. Mario. Not the let-go
hitbox: `ftCommonData` x380 is damage 0, angle 361, base 20, read off the disc. Not a body: only the DamageFly scripts
make one, and the Falco went to DamageN3, whose script is empty (Falco's DamageHi1 through DamageAir3 read, every one
empty). The contested
signature gives it to the Falco.

> **Superseded (28 Oct 2026, the residue investigation).** "Only the DamageFly scripts make one" is wrong: a thrown state
> makes a body hitbox too, from the thrower's own file. On f996 the Dr. Mario began his back throw and was knocked out of
> it inside the one frame. `ftCo_800DD398` puts him in ThrowB and `ftCo_800DE3FC` the Falco in ThrownB (240), through
> `Fighter_ChangeMotionState` with the thrower as its last argument, so she plays his script (`TDrmarioThrowB`,
> `PlDr.dat` subaction 263), her hitbox's owner is him (`ftColl_8007B8CC`, `x1064_thrownHitbox.x134.owner`), and its
> frame 0 runs at once (`ftAnim_8006EBA4` → `ftAction_80073240`); all read off the decomp at 79b13a3. That frame makes
> hitbox 0 of 8 at 361, growth 100, base 20, never cleared (`scripts/dump-subaction.mjs`, off the disc) — the same 8 on
> Mario's, Luigi's, the climbers', Mewtwo's and Mr. Game & Watch's 263, and Kirby's swallow an 8 at 70. The swung body hit
> the Mario for 8.00, unstaled (the thrown state's move is 1, `FtMoveId_Default`), logged to the owner
> (`ftColl_80076ED8`) and turning the Falco's own `lastAttackLanded` to 1; his launch is that hitbox's to float
> precision. Then the Mario's 7.20 on the Falco let her go into DamageN3 and the Dr. Mario into DamageN1 (`ftCo_8008EC90`,
> `ftCo_800DE2F0`), so neither ThrowB nor ThrownB reaches a post-frame — the Falco's pre-frame shows 240. Measured over
> the 927 replays with one of those throwers (`.cache/debug/wf-f996-held-lal1.mjs`): 40 frames where a held fighter's
> `lastAttackLanded` turns to 1. On 39 the flyer's post shows the back throw (ThrownB, 240), which `throwerAt`
> settles first; f996 is the one where it does not. On 35 of the 40, f996 among them, a bystander took 8.00 (36 hits,
> freezing 5, or 3 — what a crouch makes of 8 — at 20220614T165526 f1107), `lastHitBy` naming the holder on every
> one; on four a bystander took 4.00, half the 8, freezing 4, its `lastHitBy` 6, not the holder's; and on
> 20230111T144448 f3805 nobody was hurt (`.cache/debug/wf-f996-held-lal1.txt`, the census's output). The ledger's
> "inFlight" class mislabels it: the Dr. Mario was in hitstun only from the let-go.
> Shipped as `swungFromHold` (2e, "A throw begun and cut short inside one frame"); `SDS_NO_SWUNG_FROM_HOLD=1`
> turns it off.

### A pummel landing as its pummeler is knocked loose — shipped

*28 Oct 2026, from the older replays' errors (the residue investigation; the figures off the frame cache).*
20221126T181942 f8599, over replays 0-600: a Jigglypuff, P1, holding the other side's Jigglypuff, P0, was on her second
pummel, her counter going 9 to 10 — CatchAttack's hitbox comes out on its frame 10 (`PlPr.dat`,
`scripts/dump-subaction.mjs`) — as her teammate's Fox, P2, landed a back aerial on P0, 15 at 0.93 halved. P0 took
9.705, that 6.975 and the pummel's 3 at 0.91, unhalved, the holder's own, and froze 5, the larger hit's whole 6. The
other Fox, P3, 24.6 units from P1, took 2.73, froze 3, and was launched at 1.308 — the weight-set-30 pummel's launch on
a Fox (`knockbackUnits`, weight 75) — away from P1: `ftColl_8007A06C` (`ft/ftcoll.c` at 79b13a3) takes the direction
from the two positions, and P1 stood to his left, P2 to his right. `lastHitBy` names P1. On the frame P1 shows DamageN1
(78), unhurt and frozen afresh for 3, so exact damage never weighed her — `connectedThisFrame` is null in a damage
state, and the hurt attacker's reading needs damage — and the freeze rule, which passes over a fighter in a damage
state, gave the hit to P2, frozen 5 for his own hit on P0.

**What the game does, read off the decomp at 79b13a3.** P0's damage on the frame (`x1838_percentTemp`) was 6 or more
and the credited hit, the larger knockback, not the holder's (`x221C_b0` unset), so `inlineB1` failed and
`ftCo_8008EC90` let P0 go and put P1 through `ftCo_800DE2F0` ("A holder knocked into a damage state unhurt was not
credited", above). That is the resolution pass, `Fighter_procCollResolve`, proc link 14, and every fighter's collision
pass, `Fighter_procAttackColl`, link 13, runs before any fighter's resolution (`ft/fighter.c`; `baselib/gobj.c` runs
the procs a link at a time): P1's pummel landed while she was still in CatchAttack, and the damage state came after it.
The knock freezes nobody: `ftCo_800DE2F0` (`ft/kinds/ftCommon/ftCo_Throw.c`) writes no hitlag, and the branch of
`ftCo_8008EC90` that freezes the holder, with the held fighter's damage, is the one that knocks nobody loose. And a
pummel is not held to the fighter held. `ftAction_8007121C` (`ft/ftaction.c`) stores `hit_grabbed_victim_only`, which
`ftColl_80078C70` alone checks, from byte 1 bit 4 of the word after the five-word hitbox command
(`create_hitbox_5.x1_b4`, after five `NEXT_CMD`s; `ftAction_803C0870` gives command 11 five words) — the next
command's bit 12. The command's own bit 12, `spawn_hitbox_0.only_hit_grabbed` in `lb/types.h`, which
`scripts/extract-hitboxes.mjs` decodes as `onlyHitGrabbed`, is never read there. Over the 29 `Pl*.dat` files on the
disc with a CatchAttack (`.cache/debug/wf-f8599-grabflag.mjs`, scratch, 28 Oct 2026; re-run 29 Oct 2026, the same),
every CatchAttack hitbox but Samus's sets its own bit 12, and the word after it is a timer with the bit clear — but for
Peach's hitboxes 0 and 1, each followed by another hitbox with it set. So no pummel is held to the fighter held but
those two of Peach's, which agrees with what `scripts/probe-pummel-bystanders.mjs` measured (`frozenMoveDamageRange`),
and not with 8f's reading of `onlyHitGrabbed`.

**Counted before it was built**, in the investigation's scratch, not by the harness. Of the 762 frames of a holder
knocked loose out of a pummel that `.cache/knocked-loose.txt` lists — all in `D:/Slippi/doubles`, the list predating the
second set — 707 of the 708 off the pummel's hit frame showed the holder no fresh freeze, and on the hit frame 38 froze
afresh, 3 or 4, and 16 did not (`.cache/debug/wf-f8599-pummel-list.mjs`); the one off-frame freeze is inferred to be
20230102T020242 f6772's, the only such entry and one f6772 must make. The second set's 252 games
(`wf-f8599-ref-second.mjs`) hold 36 frames of a pummeler going into a damage state unhurt, 2 with a fresh freeze, and
the 37 fighters hurt beside them, 36 of them held, were answered right with the reading and without. A pummel took a
bystander on such a frame five times, all over the older replays, `lastHitBy` naming the pummeler each time: f8599,
wrong, the freeze rule's; f6772, open; and 20220423T224141 f10153, 20220608T222754 f7622 and 20230114T210108 f3436,
right, the contested signature's. f6772 was open for a second reason: a Fox's pummel had landed on the Jigglypuff he
held on f6770 for 3.00, and with his counter standing at 4 through that freeze, on the pummel's 4-4 window, its hitbox
took a Falco for 3.00 on f6772 as the Falco's down aerial on the Jigglypuff knocked the Fox loose; exact damage read
the frame after as counter + 1, off the window. A patched copy, walked over every replay of both sets whose pre-frames
show a pummel going into a damage state (`wf-f8599-cost-walk.mjs`, about 1,560 opened, all 7,247 hits of the 40 games
the condition holds in asked both ways), fired on 46 hits and fitted 5, each the pummeler and the truth's — those five,
and nothing else changed; on the scored replays it fired 5 times, each on the pummeler's own held fighter, and fitted
none.

**Built:** exact damage reads a fighter who was pummelling (217) on the frame before and is in a damage state now,
unhurt and frozen afresh, off the frame before, as it reads a hurt attacker, and reads the frame after by
`counterOneFrameOn` rather than as counter + 1, a hitbox staying out while its owner is frozen (`pummelKnockedLoose`, in
`resolveViaExactDamage`). The stale factor, the reach, the holding scale and `knockedLooseHolder`'s veto for the fighter
held stand as they were. The review of 29 Oct 2026 found no defect in its code; the one interaction it named was
two-freezes-short's, which turned a fit down one fighter at a time and so could leave a fighter that rule does not ask —
one read off the frame before, this reading's among them — the lone fit; it was closed in that rule (`twoFreezesShort`
leaves the whole frame to the two-hit rules). Measured with the other readings of the residue investigation of 28 Oct
2026, all on together (`.cache/full-rx28` against `.cache/full-shtx`, both scored sets and the older replays), every
changed answer re-run under each alone (`.cache/debug/attr-rx28/join.txt`): f8599 fixed, over replays 0-600, and f6772
answered, over replays 600-1700, the pummeler each; f10153 and f7622, over replays 3000-5356, and f3436, over replays
600-1700, moved to exact damage from the contested signature, the same player each — the scratch walk's five, and no
other answer moved for it; neither scored set moved for it; nothing anywhere turned wrong or open.
`SDS_NO_KNOCKED_PUMMEL=1` turns it off.

**Not read, or not covered.** That P3 was inside the pummel's hitbox, 24.6 units from P1, is not read — the project
reads no hurtboxes — and he moved 3.75 toward her on the frame, about 0.87 of it the back aerial's launch and the rest
not identified; by the project's laser-measured body reach, Jigglypuff's model scale assumed to be 1, the hit needed
that move (the investigation's refuting check, an estimate). The `counterOneFrameOn` reading rests on f6772 alone.
Peach's hitboxes 0 and 1, which the reading above holds to the fighter held, and her hitbox 2, which it does not, have
the same knockback, so no launch could tell them apart: that half of the reading is unchecked, and the rule does not
tell them apart either. The count skipped the Ice Climbers' Nana (`knocked-loose.txt` lists players), though the rule
reads her. A pre-frame can be past the post-frame before it — 20260718T131517 f5189 shows CatchWait in the pre-frame
while the frame before's post-frame still reads 217 — so on a pummel's last frame the rule could read a pummel already
ended; over its 46 firings the counter on the frame before was 3 to 15. A bystander within 30 units of a pummeler
knocked loose, taking exactly the pummel's staled 3 from someone else that frame, would make two fits, and exact damage
would stand aside; not seen. The 27 replays of walk indices 1700-2999 too old for the record, which neither harness
scores, that passed the pre-frame filter were not scanned. P0's launch on f8599, about 1.1% under the back aerial's
formula, is not explained; P0 is answered right by the two-hit launch. And 20221226T152005 f996, read beside "A holder
knocked into a damage state unhurt was not credited", is not this: the Dr. Mario was in CatchWait (216) on the frame
before, not pummelling, and showed no freeze on f996 (the investigation, off the frame dump).

### A throw begun and cut short inside one frame — shipped

*28 Oct 2026, from the older replays' residue* (2e, "A holder knocked into a damage state unhurt was not credited", its
"Read, not understood" — superseded there). 20221226T152005 f996, over replays 600-1700: a Mario's down smash hit the
Falco a Dr. Mario held, 7.20 halved (14.40 on a Marth beside), and the hold let them go (`ftCo_8008EC90`), her into
DamageN3 and him into DamageN1 unhurt (`ftCo_800DE2F0`). On that frame her `lastAttackLanded` turned from 16 to 1, and
the Mario took 8.00, freezing 5, his `lastHitBy` the Dr. Mario's. The contested signature gave it to the Falco; the
older residue's ledger classed it inFlight (`.cache/ledger-older-ptxd.txt`).

**What the game did, read off the frames, the decomp and the disc.** The Dr. Mario began his back throw on that frame
and was knocked out of it inside the same one: the Falco's pre-frame shows ThrownB (240) and her facing turned to his
(scratch, `.cache/debug/wf-f996-pre.mjs`), and neither ThrowB nor ThrownB reaches a post-frame (her post 228 → 80, his
216 → 78). A throw's victim plays the thrower's own script for the thrown state and runs its frame 0 at once:
`ftCo_800DE3FC` (`ftCo_Thrown.c` at 79b13a3) calls `Fighter_ChangeMotionState` (`fighter.c`) with the thrower as its
last argument, which reads the script off the thrower's table and sets `x1064_thrownHitbox.x134.owner` to him through
`ftColl_8007B8CC` (`ftcoll.c`), and then `ftAnim_8006EBA4`, which runs `ftAction_80073240`. Six characters' thrown-back
scripts make a hitbox on that frame — subaction 263, `T<thrower>ThrowB`, hitbox 0, 8 at 361, growth 100, base 20, out
to the end: Mario's and Luigi's (both `TMarioThrowB`), Dr. Mario's, Popo's and Nana's, Mewtwo's and Mr. Game & Watch's
(`src/data/framedata-disc.json`; `scripts/dump-subaction.mjs` on `PlDr.dat` 263), and no other fighter's 262-265. Its
hit is logged to the owner (`ftColl_80076ED8`) and turns the flyer's own `lastAttackLanded` to the thrown state's move,
1, `FtMoveId_Default` (ThrownB's entry in `ftmotionstates.c`; `ftColl_8007891C` in `ftcoll.c`, into `ftColl_800763C0`
in `ft_0763.c`). A held fighter makes no hitbox of its own — the capture states are entered with no thrower
(`ftCo_CapturePulled.c` passes `NULL`), and none of their scripts, 251-257, makes one in `framedata-disc.json` — so a
fighter held the frame before whose `lastAttackLanded` turns to 1 landed a swing, unless an item of theirs carried the
1 (below). But a throw cut short on the frame it began shows in no post, and `throwerAt` had nothing to read. The
Mario's launch is that hitbox's to float precision (scratch, `.cache/debug/wf-f996-kb.mjs` and `wf-f996-ref-kb.mjs`),
not the let-go hitbox's, `ftCommonData` x380, which deals 0. The Dr. Mario is a holder knocked loose (2e, "A holder
knocked into a damage state unhurt was not credited"), which bars him only for the fighter he held; the Mario was hit
by that fighter's body, swung, and `lastHitBy` names him.

**Counted before it was built** (scratch, by the residue investigation of 28 Oct 2026, not by the harness). Over the
927 replays of both sets with one of the six (`.cache/debug/wf-f996-held-lal1.mjs`, 9,033,631 frames): 40 frames where a
fighter held the frame before has `lastAttackLanded` turn to 1. On 39 the flyer's post shows the back throw (ThrownB),
which `throwerAt` settles first; f996 is the one where it does not. On 35 of the 40, f996 among them, a bystander took
8.00 (36 hits, freezing 5, or 3 — what a crouch makes of 8 — at 20220614T165526 f1107), `lastHitBy` naming the holder
on every one; on four a bystander took 4.00, half the 8, freezing 4, its `lastHitBy` 6, not the holder's (a held one's
half by its figure; the census did not read whether it was held); and on 20230111T144448 f3805 nobody was hurt. Of the
six thrown states over those replays seen on one pre-frame and on neither neighbour's
(`.cache/debug/wf-f996-zero-throw.mjs`), f996's is the only back throw and the only one on which anybody but the flyer
was hurt. A patched copy (`.cache/debug/wf-f996-cost-pop.mjs` with `wf-f996-cost-ra.mjs`, 923 replays walked)
re-resolved every hit of the 36 replays with such a frame, blinded as the harness blinds it, 7,013 — 4,965 scored
against `lastHitBy`, 344 against the record, and 1,704 on nine pre-3.16 replays at walk indices 2942-2964 that neither
harness scores — and one answer changed: f996, wrong to right. That copy asked nothing of the victim's damage or freeze.

**Built** (`swungFromHold`, asked in `throwerBehind` after `throwerAt`, so by the landed signature): where a fighter
held the frame before (`HELD_LINKED`) has `lastAttackLanded` turn to 1, the one player holding the frame before —
several settled by grab proximity — is named, if not the victim and one of the six (`SWING_THROWERS`), and if the
victim froze afresh for the swing's own hit: 8.00, or 4.00 held or thrown, halved, and the freeze of that one hit, a
crouch read (`freezeCrouched`). The damage and freeze were added in the port: an item can write the 1 too
(`ftColl_8007646C` in `ft_0763.c` writes an item's attack id on its owner, and `it_8027B0C4` and `it_8027B1F4`,
`it_279C.c` at 79b13a3, can set it to 1), so the 1 alone does not say the swing landed. **The review of 29 Oct 2026**,
reading the code, found the holder read among the players only, so that where a Nana held, a lone other player in a
holding state — holding somebody else, or only grabbing (Catch and CatchDash are in `HOLDING_LINKED`) — would pass every
test and be named; by the census above no frame of either collection has that shape. Now a Nana holding the frame
before makes the rule name nobody, the hit going on as it would without it, unless the one holder the players show is
her own index, which the credit shares.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all 28 switches on together
(`.cache/full-rx28` against `.cache/full-shtx`, both scored sets and the older replays), every changed answer re-run
under each alone (`.cache/debug/attr-rx28/join.txt`), before the review's change — which by the census above alters no
answer in either collection, f996 being the one of its 40 frames past `throwerAt`, with no Ice Climbers in its game:
f996 fixed over replays 600-1700, scored against `lastHitBy` — the contested signature's Falco to the thrown signature's
Dr. Mario, one of the seven errors there that the 28 together took to none (171,171 / 7 → 171,191 / 0), and of the 768
answers the 28 changed, the only one this gives alone. With the 28 together nothing anywhere turned wrong or open.
`SDS_NO_SWUNG_FROM_HOLD=1` turns it off.

**Not read.** A Nana's swing, unless her Popo is the one holder the players show: no cut-short swing of hers is in
either collection by the census above, where 20210225T144324 f3622's Popo stayed in CatchWait (216) as the flyer went to
ThrownB — likely her throw, a guess, which `throwerAt` settles first, by declining. The review's further tightening,
leaving the whiff states, Catch and CatchDash, out of a lone holder, is not built. Kirby's swallow, an 8 at 70
(`TKirbySpecialNDrink`, subaction 284 in `framedata-disc.json`), is no hold this reads. A flyer whose last victim
(`x2094`) is somebody else, or whose last landing was already 1, moves no `lastAttackLanded` (`ftColl_800763C0`), and
its swing stays unread. The 4.00 on a held victim is asked but was never seen on a cut-short swing, and where the body's
4.00 reached a bystander on a throw the posts show, `lastHitBy` was 6 all four times: whom the game credits for it is
not read. The six are written out (`SWING_THROWERS`), their source in the comment, not built from
`framedata-disc.json`, for which `src/framedata.mjs` has no lookup of a thrown state's subaction; the Ice Climbers' and
Mr. Game & Watch's names match slippi-js's, but no cut-short swing by either has been seen. The scratch walk ran before
the damage-and-freeze test and the review's change, the harness's arm before the review's change only; the defaults
with it (`.cache/full-rxd` against `.cache/full-rx28`, every answer compared) moved nothing it reaches.

### The item signature on a two-hit frame — shipped

*20 Oct 2026, from two hits on one frame.* 20260624T192409 f3312: a Peach's turnip bounced off a Fox (state 2 → 1) as
a Jigglypuff's back aerial landed on him, the Jigglypuff freezing 6 afresh and unhurt. The Fox took 18.06 and froze
6, a largest hit of 9 to 11 where one hit of 18 freezes 9: two hits. The record names the Jigglypuff, the larger
knockback (`ftColl_8007A06C`); the item signature, asked before the two-hit rules, named the Peach.

**Built:** where the victim's freeze is shorter than one hit of the whole damage gives (not crouching) and another
fighter's hitbox landed on the frame, the item signature asks the two-hit launch and the two-source split first, and
stands where neither names anybody — the item can be the larger knockback, and those rules do not read an item as
a source. Standing down instead was measured first (`.cache/full-x3`): f3312 and two older errors fixed
(20220425T133159 f8032, 20220615T234816 f1728, scored against `lastHitBy`), and one right answer turned open —
20221122T183012 f355, a Peach turnip and a Jigglypuff's forward aerial on a Fox, the record naming the Peach. The
deferring form (`.cache/full-x5`) keeps the three and gives f355 back. Nothing anywhere turned wrong or open.
`SDS_NO_ITEM_SIGNATURE_TWO_HITS=1` turns it off.

### A held fighter's exact half of another's hit — shipped

*20 Oct 2026, from two hits on one frame.* 20250418T223237 f2704: a Sheik's up tilt — its late hitbox, 4 on frames
19-24 on the disc, at 0.91 — took a Falco for 3.64 and a Donkey Kong a Marth held for 1.82, exactly half, as a hit on
a held fighter is (`ftColl_800765F0`); the Sheik froze 4 as the Falco did, the Marth with the Donkey Kong. The Sheik
was 32 units from the Donkey Kong, past the 30 move timing allows a move with no reach entry, and the pairing gave it
to the Marth.

**Measured before it was built** (`scripts/probe-held-half.mjs`, every scoreable replay): on a held fighter frozen
afresh, where another fighter not held took exactly twice the damage on the frame, the one fighter — not holding
anybody — frozen afresh and unhurt for that hit is the one the record names on **116 of 116** (13 more had none).

**Built:** `resolveViaHeldHalf`, in the held branch after move timing and exact damage, before the pairing. Measured
(`.cache/full-x3`, each changed answer put to its change): it answers f2704 alone, right, and changes nothing else —
every other hit of the shape is answered earlier, most by the transfer frame. `SDS_NO_HELD_HALF=1` turns it off.

### Two hits on a held fighter, every one halved but the holder's — shipped

*28 Oct 2026, the residue investigation, from the older replays' errors; shipped 29 Oct 2026.* 20220721T215528 f2138,
over replays 3000-5356: a Marth holding a Sheik pummelled her a fourth time, on the pummel's hit frame, 3 at 0.76,
**2.28**, as her teammate Fox's down aerial landed on her on its frame 14, 3 at 0.79 halved, **1.185**: 3.465, freezing
her 3 — the larger hit's whole 2, where one hit of 3.465 freezes 4. The pummel and the aerial's hitbox are each
weight-set 30, growth 100, base 0 (`framedata-disc.json`: Marth's `CatchAttack`, Fox's `AttackAirLw`), 41.58 on her: an
exact tie, which goes to the lower index ("An exact knockback tie goes to the lower index", above), and `lastHitBy`
names the Fox. `pummelThatLanded` declined it, the Fox having connected beside her frozen as long, and the pairing gave
it to the Marth. The two-source split, which reads two hits on a frame, could not answer it: a held victim's hit goes
through the held branch, not the general path that asks the split, and wherever the split was asked of a held victim it
turned the victim away.

**What the game does, read.** A hit on a held fighter is halved unless it is their holder's: `inlineB3` and
`ftColl_800765F0` (`ft/ftcoll.c` at 79b13a3, read through `gh api`) scale it by `ftCommonData` `x128`, 0.5 off the disc
(`scripts/read-ftcommondata.mjs`), where the struck fighter's `victim_gobj` is set and is not the attacker and
`x221B_b5` — which the grab sets on the grabber beside their own `victim_gobj` (`updateFighterGrabTarget`, in
`ftColl_80078A2C`) — is clear. Each fighter's hit goes into the frame's damage log with its hitbox's damage as set,
unhalved, for the knockback (`ftColl_80076ED8`'s `dmg_log0` fill: `size_of_xC`, `hit0->unk_count`), and the credit is
the largest knockback, kept strictly (`ftColl_8007A06C`). So a held fighter's frame splits as any other fighter's does,
every part halved but the holder's: the halving "A held fighter's exact half of another's hit" (above) reads one hit at
a time.

**Built** (`resolveViaTwoSourceSplit`'s `heldBy`): in the held branch, after the held half and before the pairing, where
the victim is in the held states on the frame and the one before and exactly one fighter is in the grabbing states on
both, the split is asked with that fighter as the holder, every source halved but theirs, as split-thrown halves a
thrown victim's. Two of its readings change there. The holder is a source only on their pummel's hit frame — in the
pummel's state, the counter's loop frame in its hit window (`getPummelHitFrame`, as `disambiguateByPummelHitFrame` and
`pummelThatLanded` read it) — because a holder not hurt freezes with the fighter they hold where that fighter's damage
on the frame is under 6 (2b's shared freeze, read in full in `ftCo_8008EC90`), so their fresh freeze says nothing of a
hit of their own; and for the same reason the attackers' freezes ("Two hits the victim's freeze cannot show, and the
attackers' freezes can", above) are not asked. Its answer comes back as its own method, `held-split`.

**Counted first, in scratch** (the residue investigation of 28 Oct 2026; `.cache/debug/wf-f2138-ra.mjs` and
`wf-f2138-cost-ra.mjs`, copies of the resolver with the change, blinded as the harness blinds; the tallies in
`.cache/debug/wf-f2138-cost-*.txt`; split-thrown off): the patched copy asked every hit of each replay on which the new
block could be entered at all — 845 replays of the main collection's 1,192 scoreable ones, the second set's 252 and
older replays 4756-5356; 157,322 hits — and an unpatched copy beside it wherever the block answered, and on the first
eight replays of each slice where it never did, as a check, with no difference. The block answered once, f2138, right,
and nothing else changed; 1,643 frames passed the split's gates on a held victim in the slices where that was counted
(all but the main collection's first 300 replays). Of the older replays before 4756 only 0-600's labelled paired and
open hits were asked, 969 over 410 replays, and it answered none.

**Measured** with the other readings of the residue investigation of 28 Oct 2026, all on together (`.cache/full-rx28`
against `.cache/full-shtx`, both scored sets and the older replays, 29 Oct 2026), every changed answer re-run under each
alone (`.cache/debug/attr-rx28/join.txt`): f2138 fixed over replays 3000-5356 — `paired` there 1,458 / 1 → 1,458 / 0,
`held-split` 1 / 0 — and five broken hits, which carry no record to score, moved from the pairing to it: 20220407T000807
f9293, 20220419T165435 f7843 and 20220607T182105 f10752 over 3000-5356 and 20221220T203757 f10107 over 0-600 to the same
player, and 20220425T142549 f11892, over 3000-5356, a Jigglypuff, from the Falco the pairing named to his teammate
Sheik. None of the five lay in what the scratch walked. It answers nothing on either scored set, and no right answer
moved. Each of the six was given by split-held alone, and by split-held with split-thrown alike. Nothing anywhere turned
wrong or open. `SDS_NO_SPLIT_HELD=1` turns it off (and `SDS_NO_TWO_SOURCE_SPLIT=1`, with the general split).

**What the review of 29 Oct 2026 changed.** The answer had been passed through `allow()` before it was renamed
`held-split`, so `SDS_DISABLE_METHODS=held-split` did not turn it off and `two-source-split` turned off both; it is
renamed before `allow()` reads it, which changes no answer either harness gives, neither disabling either method. The
review also found that with every reading on, as shipped, a held victim meets the split's other new sources —
split-vanished-needle's needle gone on the frame and its owner's `lastAttackLanded` standing at the needle's move, and
split-missile's explosion (`splitProjectileOptions`), each halved there as the game halves an item's hit on a held
fighter whoever owns the item (`ftColl_80077C60`) — which were measured on a held victim only all together. Left as it
stands: those sources changed none of the six answers, each split-held's alone; an answer of its own that they turned
back to the pairing's would not show, the attribution having re-run only the changed answers.

**Not read, or not covered.** The tie to the lower index rests on the damage log filling in port order, read off ties,
not off the code, and f2138 is such a tie; the attack ratios (`Player_GetAttackRatio`, which the knockback reads in
`ftColl_80079C70`) are taken as equal, not read. The split is asked with a holder only from its own place in the held
branch: the item-owner rule and the item signature's two-hit fallback, asked earlier there, ask it without one, and
there it still turns a held victim away (`heldOrThrown`). A Nana's hold is not read, the holder being looked for among
the players' own fighters and Nana a follower (read off the code); nor is a victim held on only one of the two frames,
and a thrown one is split-thrown's. The holder's pummel window is the vendored table's (`getPummelHitFrame`,
`src/data/framedata.json`), not the disc's — *checked since (30 Oct 2026): the disc's CatchAttack window, start and end,
for every fighter file ("The last three past the reach")*. And 20260722T122912 f9845, a Falco's forward tilt on a Jigglypuff a Marth
held ("The one fresh freeze, past the reach table", above), is one hit, which this does not read: the pairing's error in
`.cache/full-rx28` as in `.cache/full-shtx`. *Answered since by the Falco's own record (30 Oct 2026; "The last three
past the reach").*

### The split reads the hitboxes out on the frame — shipped

*20 Oct 2026, from two hits on one frame.* 20260809T191128 f1583: two Foxes' up smashes, each on its frame 7, landed
18 each on a third Fox — 36.00, all three freezing 9 — and the record names the lower index: an exact tie
(`splitTieLower`). It stood open. The two-source split took every hitbox of the move, and on the disc the up smash
has two, 18 on frames 7-9 and a late 13 on frames 10-17; with each charged as a smash may be, 18 at 20.6 and 13 at
15.4 also sum to 36 and freeze 9, and credit the other Fox.

**Built:** the split keeps only the hitboxes whose windows hold the frame each attacker's counter is on — the
reading every damage test has used since 2e's "damage on the frame the move is on" — where any does. Measured
(`.cache/full-sbf` against `.cache/full-pfd`), every answer compared: three open hits answered, every one right —
f1583; 20250412T203440 f306, two Foxes' forward aerials on a Sheik, each on its own hit (frames 7 and 16 of the
move); and 20220816T183040 f9914 — and nothing else changed anywhere. `SDS_NO_SPLIT_BOXES_ON_FRAME=1` turns it off.

*Since (29 Oct 2026; "A two-hit launch points the credited hitbox's way", above): f9914 is answered ahead of the split,
by the two-hit launch's direction, for the same fighter.*

**Read beside it, not built:** 20260729T160650 f1665, two Foxes' Shines on a third Fox from both sides on one frame,
9.45 — two Shines of 5 at different staling, the record naming the lower index — whose knockbacks differ by less
than the split's near-tie margin, so it stands open; which Fox's staling is which decides it. *Superseded (21 Oct
2026): the staling was right and the knockbacks tie exactly; the split was never asked — "Two hits the victim's
freeze cannot show", above — and it is answered.*

### Luigi's Green Missile in flight: the launch's hitbox, carried — shipped

*21 Oct 2026, from two hits on one frame.* 20260804T171447 f4257: a Luigi's Green Missile landed on a thrown Captain
Falcon on the frame the Falcon's body hit the Luigi, 10.00 on the Falcon — the release's 5 and the missile's 5,
freezing 4 — and the record names the Luigi. Open: on the hit's frame the Luigi is in a damage state, so every rule
reads his attack on the frame before, state 351, and no lookup gave 351 a hitbox.

**The states, off the decomp** (`ftluigi.c` and `ftluigispecials.c` at 79b13a3). In the air the missile runs
`SpecialAirSStart` (349), `SpecialAirSHold` (350) while charging, the launch `SpecialAirS` (353; a misfire
`SpecialAirSMisfire`, 354), then the flight, `SpecialAirS2` (351), and `SpecialAirSEnd` (352). The launch's script
makes the missile's one hitbox on its frame 4 (`PlLg.dat` subactions 299 and 305, damage 10 as declared; 300 and 306
for a misfire, 25), and on that frame the launch's animation callback writes the hitbox's damage and calls
`ftLg_SpecialSFly_Enter`, which takes Luigi into the flight at the launch's own frame with `Ft_MF_SkipHit` — the flag
that keeps hitboxes through a change of state. The flight's own script (subaction 301) makes and clears none, so the
launch's hitbox is out from counter 4 for the whole flight. The flight ends into `SpecialAirSEnd`, at counter 0 and
without `SkipHit`, when the missile hits (`ftLg_SpecialS_OnGiveDamage`, its `deal_dmg_cb`), runs out, or meets a wall
or the floor. The ground launch flies the same way: `ftLg_SpecialSFly_Enter` always enters the aerial flight.

**Its damage** (the table of computed specials, "Damage the hitbox tables do not carry", above): `ftColl_8007ABD0`
takes it as a u32 — so trunc(5 + 0.2333 × the charge), the charge starting at 20 or 0 and rising a frame at a time to
91 — 5 to 26 — or a misfire's 25.

**What it overturns.** framedata.mjs's `MEASURED_STATES` had measured every missile hit in 352 on counter 0 and
read 352 as the state the hitbox is out in, "Luigi enters state 352 on frame 4 with his action state counter back at
zero". 352 is `SpecialAirSEnd`, the state the missile's own hit puts him in, on the hit's frame — which is why every
hit shows there. The comment there is marked superseded; the window at counter 0 stays, as where an unhurt Luigi's
hits show. Its range stops at 25 where the game's reaches 26, which costs nothing: four hits of 26 over every
replay, each answered right by move timing within `MOVE_DAMAGE_CEILING`.

**Counted first** (`scripts/probe-state-hits.mjs`, which keys a hit to its attacker's state on the frame before
where they were hurt on the hit's frame; every replay, the game's `lastHitBy` as the attacker): 282 missile hits,
255 in 352 on counter 0 and 22 in 351 on a trade, 4 to 42 frames into the flight (five more there are 1.00, not the
missile's), at the whole numbers 5 to 26 or
staled — 9 fifteen times, the 20-frame start (trunc 9.67); 26 four times; 25 59 times. Of the trades, 18 were answered
right, by the trade rule, and 4 open: f4257, and three at 4.55, the missile's 5 at 0.91.

**Built:** `CARRIED_HITBOX_STATES` in `src/framedata.mjs` — 351 takes the hitboxes of the launches it comes from,
353's and 354's, a window from counter 4 to the end of the state, and the range 5 to 26 — and, in the launch model's
computed specials, the flight's whole numbers for the launch's box. Measured (`.cache/full-mfl` against
`.cache/full-sshd`), every answer compared: the four answered, each the record's attacker — f4257 by the two-hit
launch, 20221220T191448 f8261, 20221221T224757 f2454 and 20220629T234018 f2694 by exact damage — and eighteen right
answers moved from the trade rule to move timing or exact damage, the same player each. Nothing anywhere turned wrong
or open. `SDS_NO_MISSILE_FLIGHT=1` turns it off.

### Sheik's chain: its hitboxes, carried through its states — shipped

*23 Oct 2026, from the ledger's data gap, f6152.* 20250418T224533 f6152: a Sheik in her chain's end (`SpecialSEnd`,
351) on its counter 28 hit a Fox for 3.00, freezing him 4, the chain item gone the frame before — and the disc tables
give 351 no hitbox, so nothing could speak for it. Read off the decomp (`ftseakspecials.c` at 79b13a3) and the disc:
the chain's starts, `SpecialSStart` (349) and `SpecialAirSStart` (352), make its hitboxes on their frame 22 — 5 at
the tip, 3 behind — and no script clears them; the chain item moves them onto its links each frame
(`ftSk_SpecialS_UpdateHitboxes`, called from `itseakchain.c`, writes `x914[hitbox_id]`'s position), so a chain hit is
Sheik's own; and every change of state the chain makes keeps them — into `SpecialS` (350) and `SpecialAirS` (353),
into the ends (351, 354), with `Ft_MF_SkipHit`, and between the ground and air versions with `transition_flags`,
which carry it — as the Green Missile's flight keeps its launch's (above). **Counted first**
(`scripts/probe-state-hits.mjs`, which opens only the character's games through the replay index since; every replay,
the game's `lastHitBy` as the attacker): 154 hits in 350, 100 in 351, 18 in 353 and 9 in 354, at counters 0 to 34,
every one a 3 or a 5 or one of them staled (2.73, 4.55, 2.49, 2.79) but for four of 1, not read. **Built:** 350 and 351
carrying 349's hitboxes, 353 and 354 carrying 352's, at every counter (`SHEIK_CHAIN_CARRY`, read as
`CARRIED_HITBOX_STATES` is). Measured (`SDS_EXPERIMENTS=sheik-chain-carry`, `.cache/full-spc` against
`.cache/full-ssnd`, beside the split's projectiles and the thrown body's tip, each changed answer put to its change),
every answer compared: f6152 answered, and two open hits over the replays scored against `lastHitBy`
(20221221T231506 f89, 20230107T203006 f984), and 102 right answers moved, every one a Sheik's — 94 from the freeze rule
to exact damage, the rest from the contested signature, projectile proximity and the trade rule — the same player each;
nothing anywhere turned wrong or open. Made the default (`.cache/full-spcd`, identical answer for answer);
`SDS_NO_SHEIK_CHAIN=1` turns it off.

### The state a move's own hit puts its attacker in — shipped

*21 Oct 2026, from two hits on one frame.* 20260629T193105 f9807: a Jigglypuff's Rollout took a Peach for 17.00,
freezing 8, on a frame a Pikachu also froze, landing a hit on someone else, so the freeze rule could not single out
either. On the hit's frame the Jigglypuff shows state 362 at counter 0, and no lookup gave 362 a hitbox.

**Off the decomp.** Rollout's `deal_dmg_cb`, `ftPr_SpecialS_8013D764` (`ftpurinspecialn.c` at 79b13a3), takes
Jigglypuff from any rolling state — `SpecialNRelease` 350, `SpecialNTurn` 351, `SpecialAirNChargeRelease` 358,
`SpecialAirNStartTurn` 359 — into `ftPr_MS_SpecialNHit` (362) on the hit, and the Green Missile's,
`ftLg_SpecialS_OnGiveDamage`, takes Luigi into `SpecialAirSEnd` (352): the shape the missile's section above found.
The hitbox is gone by the frame's end, but the replay records the attacker in that state on the hit's frame, so
every rule that reads an unhurt attacker's state reads one with nothing in it.

**Counted** (`scripts/probe-state-hits.mjs`, every replay, the game's `lastHitBy` as the attacker): 938 Rollout
hits show Jigglypuff in 362, every one on counter 0, at 7 to 18 — 18 588 times, none above it but two not read (19,
19.76); 856 answered right by the freeze, 58 by move timing and the signatures, 10 open and one wrong. And 20 Rollout
trades in 350, 19 of them right.

**Built:** `HIT_STATES` in `src/framedata.mjs`, beside the missile's flight — 362 takes the rolling states' hitboxes
(350's and 358's), a window at counter 0 and the range 1 to 18, the replays'; 352 the missile's — the damage computed
as it runs by the launch model's computed specials, which already counted 362 among Rollout's states. Measured
(`.cache/full-bfh` against `.cache/full-fin`): seven open hits answered, every one the record's attacker — f9807, and
six Rollout hits of 16 to 19.76 over the older replays, five of them on two-hit frames — and an error fixed, a
Rollout that move timing had given a Pikachu (20220721T220635 f3747); a broken hit, which has no truth to score, went
from a holder by the pairing to the Jigglypuff, whose state shows her Rollout landing on that frame on the fighter he
held, 10 halved (20221228T182324 f4474); and 909 right answers moved, the same player each — 908 Rollout hits, 855 of
them from the freeze, and one Green Missile hit. Nothing anywhere turned wrong or open. `SDS_NO_HIT_STATE=1` turns it
off. Left: 20220413T211825 f6856, a Rollout trade in 350 for 18, still open — not read.

### A swing landing as its attacker is sung to sleep — shipped

*24 Oct 2026, from the older replays' residue.* 20221203T010535 f10896: a Marth's down smash took a sleeping Pikachu
(`DamageSongWait`, 298) and the singing Jigglypuff for 11.00 each, both frozen 6, `lastHitBy` naming the Marth, on the
frame the Sing put him to sleep: he shows `DamageSong` (297, `ftCo_MS_DamageSong` in `ft/kinds/ftCommon/forward.h` at
79b13a3) at counter 0, no damage taken and no freeze of his own, his `lastAttackLanded` turning to the down smash's 12.
Exact damage reads an unhurt attacker's move on the frame they freeze for their own hit, and a hurt one's off the frame
before — a fighter hit as their swing lands is in a damage state by the frame's end. A fighter sung to sleep is
neither, so the Marth's swing was never read, and move timing gave the Pikachu's 11 to the Jigglypuff.
20220601T175102 f7916, over replays 3000-5356, is the same: a Fox's down tilt took a singing Jigglypuff for 9.10 as the
Sing put him to sleep, unfrozen and unhurt, and the hit was left open.

**Counted** (`.cache/debug/sung-probe.mjs`, a scratch probe, every replay with a Jigglypuff, 4,299 of them, 24 Oct
2026): of 348 entries into `DamageSong`, 6 come on a frame somebody else is hurt with `lastHitBy` naming the sleeper —
each from an attack state (a dash attack, two down tilts, an up smash, two down smashes), unhurt, and with no freeze of
their own, hitlag 0 on all six; their `lastAttackLanded` turns to the move on five, and on the sixth, f7916, already
stood at it (a repeat leaves it as it was: Measuring, in `CLAUDE.md`). Those six, with seven victims between them, are
every hit the change below moved.

**Built:** exact damage reads the move of a fighter who entered `DamageSong` on the frame from an attack state off the
frame before. Measured with 2d's "A shot fired as a hit turns its shooter round" (`SDS_EXPERIMENTS=sung-attacker`,
`.cache/full-sff` against `.cache/full-ptsd`, every answer compared and each changed one re-run under each change
alone): f10896 fixed and f7916 answered, the record's attacker each, and five right answers moved to exact damage from
the contested signature, the same player each — f10896's other victim among them; nothing anywhere turned wrong or
open. Made the default (`.cache/full-sffd`); `SDS_NO_SUNG_ATTACKER=1` turns it off. Why a Sing leaves its sleeper no
freeze of their own is not traced.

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
| never seen | Mewtwo, ~~Zelda,~~ Roy, Pichu |

> **Corrected, 3 Oct 2026 (8h, the character byte): Zelda has been seen, and read as Sheik.**
> Nobody picks her in a scoreable replay, but a Sheik transforms into her in 77 of them and
> plays as her for 74,657 player-frames, dealing 204 labelled hits — every one weighed against
> Sheik's frame data, because the resolver takes each player's character from the settings. So
> the figures say nothing yet about Zelda's moves: not because she is absent, but because her
> hits were looked up as somebody else's. Mewtwo, Roy and Pichu appear in no frame of a
> scoreable replay. *Since the same day the character is read per frame (8h, "Read per frame —
> shipped"), so her hits are weighed against her own frame data.*

Link was in that last row until his tether was set from the wider drive, and
that fix — a hitbox on bone 139 with no reach entry, the same structure that
broke Samus — was **invisible to every accuracy number this project reports**.
Only the structural audit could have found it.

**Ice Climbers are the one to worry about**: 2 games and 80 hits in the scored slices
when this was written (cb5ddff, 27 Sep; not re-counted over the 1,203 scoreable games),
and one slot holding two fighters with special-cased handling threaded through the whole
resolver. They are not rare in the drive as a whole: `resolveAttacker.mjs` records 715
hits credited to a climbers slot over replays 1-600 alone, which carry no attack-instance
record. What is scarce is Ice Climbers in games that can be scored.

**What only you can supply:** ~~replays with Mewtwo, Zelda, Roy or Pichu at all;~~ replays
with Mewtwo, Roy, Pichu or a Zelda pick recorded by Slippi 3.16.0 or later — the drive holds
them only in older replays, which carry no record to score against: Mewtwo picked by 23
players, Roy by 16, Zelda by 15, Pichu by one, in a replay of 167 frames (*corrected, 3 Oct
2026*, from 8h's probe); Ice Climbers games recorded by Slippi 3.16.0 or later, which carry
the record a hit is scored against; and a Link or Young Link landing aerial grapples.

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

## 8. What the sources say that this project does not yet use

A survey of the decompilation, the disc data already extracted, and the public frame
data projects, aimed at the open questions in sections 2c and 2d rather than at
general reading. Five things are actionable, two close a question, and one overturns a
conclusion committed here.

Read-only throughout: the decomp through `gh api`, never cloned. 8h, added later, reads the
Slippi wiki's replay specification the same way.

### 8a. The Sakurai angle's real rule, including a ramp nobody here knew about

`ftCo_Damage_CalcAngle` in `src/melee/ft/kinds/ftCommon/ftCo_Damage.c`, taking the
knockback magnitude as its argument:

| case | result |
|---|---|
| angle ≠ 361 | `radians(angle)` |
| **361, victim airborne** | a fixed constant, `ftCommonData+144`, already in radians |
| **361, grounded, kb below `+14C`** | exactly **0** |
| **361, grounded, kb at or above `+14C`** | a **linear ramp**: `+148 * ((kb - +14C) / (+150 - +14C)) + 1` degrees, clamped to at most `+148` |

Section 2c models this as "44-45 degrees, or 0 for a grounded victim at low knockback".
Two of those three are right and the reason for the third was wrong:

- **The airborne case is a single constant** — that much is right: 45 degrees. ~~Which is
  why the measured 44/45 split is `atan2` rounding of one value and nothing more.
  Confirmed.~~ **Wrong**, and corrected further down this section: 44 is a different
  constant, the grounded clamp, and the 44s among "airborne" samples were victims
  grounded when hit. This is the "atan2 rounding" claim `CLAUDE.md` names; it survived
  here after section 2c had been corrected.
- **The grounded-flat case is a knockback threshold**, exactly as the damage bands
  implied (0 degrees on 10% of hits under 5 damage, 4% at 5-10, absent above).
  Confirmed, and now with the actual comparison rather than an inference.
- **The grounded case above the threshold is a ramp, not a constant.** This is new.
  The measurement showed grounded victims at 44 degrees 84.28% of the time and 0
  degrees 11.05%, which reads as two values; it is really a ramp that spends most of
  its input range at the clamp. Every grounded hit in the band between `+14C` and
  `+150` is currently mispredicted — a band the disc has since shown to be 0.1 knockback
  units wide, so almost none.
  *Read since (29 Oct 2026; 2e, "A two-hit launch points the credited hitbox's way"): a rule reads the ramp now
  (`sakuraiGroundDegrees`), at the knockback read back off the recorded speed, which `ftCo_8008DCE0` makes of the same
  `kb_applied` it hands `ftCo_Damage_CalcAngle`. Of the 22 launches on main 1700-2060 (of 32,743 clean ones) whose
  credited attacker's own hitbox the residue investigation's sketch of 28 Oct 2026 ruled out, five lay on the ramp, and
  its port's ramp reproduced all five to 0.001 degrees — both in scratch.*

**Read off the disc, and the measurement agreed to the digit.** The values are in
`PlCo.dat`, whose one root `ftLoadCommonData` is a pointer array whose first entry is
`ftCommonData` (`fighter.c`: `p_ftCommonData = pData[0]`).
`scripts/read-ftcommondata.mjs` reads them, and **checks itself first**: `+128` and
`+1A4` are the two constants this project had only ever measured from replays, so if
they come out at 0.5 and 1.5 the offset arithmetic is right. They do, exactly.

```
+144   0.78539819 rad = 45.0000 deg    the airborne angle
+148  44.000000                        the grounded ramp's maximum, in degrees
+14C  32.000000                        the knockback a grounded victim needs to leave 0
+150  32.099998                        the knockback the ramp tops out at
```

So a victim **airborne** when hit goes at **45 degrees**; a **grounded** one at **0 below
32 knockback** and **44 above 32.1**. The ramp between them is **one tenth of a
knockback unit wide** — which is why measuring it could only ever see a step, and the
earlier conclusion that `x150` sat "close enough to `x14C` that the ramp is narrower
than the prediction's own error" was right for the right reason.

The measurement got there first and got there right, which is worth recording as a
check on the method rather than as redundancy. `scripts/probe-sakurai-constants.mjs`,
over 115,891 hits from moves whose only angle is 361 with the victim frozen:

```
x144, airborne        median exactly 45.00 deg, n=95,491   (45.0 bucket 60.2%)
x148, grounded clamp  median exactly 44.00 deg from the threshold upward
x14C, the threshold   about 32 knockback units

predicted kb    n      zero%    median angle
  >=14         57    100.0%          0.00
  >=28       1004     97.3%          0.00
  >=32        896     16.2%         44.00      <- the collapse
  >=40       3452      4.4%         44.00
  >=50       3332      0.5%         44.00
```

Median 45.00 against a disc value of 45.0000, median 44.00 against 44.000000, and a
collapse at the bin starting at 32 against a threshold of 32.000000. The residual zeros
above 32 track the 2% error in the predicted knockback, which smears a sharp threshold.

**45 and 44 are two different constants, not one value rounded twice.** That is the
correction to section 2c, and the disc settles it: the airborne branch is a float at
exactly 45 degrees, the grounded clamp is a separate float at 44.

### And four constants nobody went looking for

The same read hands over the rest of the structure, and four of them matter here:

```
+198  0.333333    hitlag's damage coefficient
+19C  3.000000    hitlag's constant term
+1A0  0.666667    a crouching victim's hitlag multiplier
+7E8 / +7EC  260 / 280   the knockback-angle range that sets the meteor flag
```

- **`ftCommon_CalcHitlag` is `(int)((int)(dmg / 3 + 3) * mul)`.** Section 2b carries that
  formula with the coefficients unnamed; they are 1/3 and 3.
- **A crouching victim's freeze is exactly two thirds of the attacker's** — two thirds of
  what it would otherwise have been, truncated a second time, which is the attacker's
  unless the hit was electric (section 2b). The freeze rule
  tested "shorter" rather than that value, and the measured pairing table both confirms
  the multiplier and refuses the tightening: every shorter pairing with a crouched
  majority is exactly `floor(attacker x 2/3)` — 7 to 4, 6 to 4, 5 to 3, 4 to 2, 8 to 5,
  3 to 2 — but **5 to 4 happens 28 times, 19 of them crouched**, and `floor(5 x 2/3)` is
  3. Something else is on those, so the loose test is the one that survives them.
  **Explained since** (f2da549, section 2b): 5 → 4 is electric then crouch, two
  truncations, `(int)((int)(5 × 1.5) × 2/3)` = 4, and the loose test stands because it
  tolerates both. Measured both ways over the whole collection: identical, freeze
  593/2 and 197,253/86 on both arms. The rule keeps the loose form as a decision now
  rather than an approximation, and `resolveAttacker.mjs` says why.
- **Knockback angles 260 to 280 are the meteor range.** `ftColl_8007AC68` returns true
  for an angle in that band and the caller sets a flag on the victim; those angles point
  down, which is why this reads as the meteor-cancel window — an inference: the decomp
  names the two fields `unk_kb_angle_min` and `unk_kb_angle_max`, and what the flag does
  has not been traced. Nothing here models meteor cancelling, and it is now findable if a
  spike ever needs distinguishing from an ordinary downward hit.
- **And the knockback formula's own constants are on the disc, unread.** `ftColl_80079AB0`
  (`src/melee/ft/ftcoll.c`), which computes every hit's knockback, takes them from
  `ftCommonData` — `xF4`, `xF8`, `x108`, `x110`, `x114` and `x118` appear in its body, and
  it caps the result at `x108` — and 0eaddcc's message places the formula's 1.4 at `+11C`
  and its 18 at `+120`. `src/knockback.mjs` takes those constants from SSBWiki; reading
  them first-hand has not been done.

**Why it looked like the highest-value item here:** 3,662 of the 6,705 hitboxes in
`framedata-disc.json` carry angle 361 (recounted for this audit: exact). That is **54.6%**
of the table, and the launch channel is a shipped rule. In the event it bought
understanding rather than accuracy; see "The order these are worth doing".

### 8b. Throw release knockback IS on the disc — extracted, and it checks out 17 ways

Section 2d concluded that a throw release's knockback "is simply not in the data" and
called it an extraction job against the decomp. It is an extraction job against the
disc, and a much smaller one: the data is in a command `scripts/extract-hitboxes.mjs`
already walks past with the correct length.

**Command id 34, 3 words**, handled by `ftAction_80071E04`. From
`src/melee/lb/types.h`:

```
word 0:   opcode:6   idx:3    damage:23
word 1:   angle:9    x24:9    x28:9
word 2:   x2C:9      element:4   sfx_severity:3   sfx_kind:4
```

The handler writes those onto a `HitCapsule` at `+0C` damage, `+20` kb_angle, `+24`,
`+28`, `+2C`, `+30` element. Those are **the same offsets the create-hitbox command
writes**, and this project's create decode — the one validated against 705 of 745
moves — already names `+24`/`+28`/`+2C` as `knockbackGrowth`, `weightSetKnockback` and
`baseKnockback`. Word 1's triple is bit-identical in shape to create's word 3, and
word 2 leads with a 9-bit scalar then element exactly as create's word 4 does.

One difference to respect when decoding: `element` is **4 bits** here against 5 in the
create command, and `damage` is **23 bits** against 10.

**What it reaches:** the ~16 close-range throw hits and 4 Falcon Dive hits in section
2d, and the `no freeze, a throw` silence in section 2c, where the formula fits 7.35% of
68 hits because there is nothing to predict from.

**Extracted.** `scripts/extract-hitboxes.mjs` now records command 34 and
`framedata-disc.json` carries **329 throw hitboxes across 204 subactions**, under their
own `throwHitboxes` key so that nothing which asks where a hitbox *reached* is handed a
shape with no bone, no size and no offsets. `getThrowHitboxes(character, state)` reads
them, mapping states 219-222 to `ThrowF`/`ThrowB`/`ThrowHi`/`ThrowLw` and 356 to
`SpecialHiThrow` — by subaction **name**, so Fox asking for 356 gets null rather than his
Firefox.

**The decode is confirmed 17 times over, plus once from outside.** Each throw carries two
throw hitboxes, and the first one's damage matches the figure `getThrowReleaseDamage` has
carried from the vendored data all along:

```
                project's table        the disc
Fox              3 / 2 / 2 / 1        3 / 2 / 2 / 1
Marth            4 / 4 / 4 / 5        4 / 4 / 4 / 5
Jigglypuff       5 / 10 / 11 / 2      5 / 10 / 11 / 2
Captain Falcon   4 / 4 / 3 / 7        4 / 4 / 3 / 7
Falcon Dive      12                   12
```

Seventeen for seventeen. And independently: FightCore's Fox up-throw hitbox is damage 2,
angle 90, knockbackGrowth 110, baseKnockback 75 — the disc's `ThrowHi` release is damage
2, angle 90, growth 110, base 75. Four fields, exact, from a source that shares none of
this project's provenance.

The **second** throw hitbox on each throw is identical across all four of a character's
throws — 3 damage at the Sakurai angle, growth 100, base 60 for Fox and 40 for Marth
(rechecked for this audit, and Jigglypuff's is base 40 too) — which is what the thrown
body rather than the release would look like. That reading is an interpretation of the
numbers, not something traced in the decomp.

> **Superseded** (section 2e): the decomp and the disc settle what this hitbox is. It is the
> throw's **slot-1** hitbox, and `ftCo_800DE854` applies it to the thrown fighter when the
> thrower is hit mid-throw; every grab carries one in the same slot, 2 damage or 6 for
> Sheik and Jigglypuff (*of the six characters probed; over every character, 6 also for
> Peach, Kirby, Bowser, Zelda and the Ice Climbers, and 3 for Yoshi's dash grab — section
> 2e*). It is not the thrown body. `framedata-disc.json` now carries each
> throw hitbox's `slot` — 125 in slot 0, 204 in slot 1 — which `build-framedata-disc.mjs`
> had been dropping; `scripts/probe-throw-slots.mjs` reads the same off the disc directly.

**What it bought, netted over the whole collection** (0eaddcc; the table is kept above
`LAUNCH_GUARDS` in `src/resolveAttacker.mjs`, and in section 2c). Only the release is
offered to the launch channel, not the second throw hitbox: offering both
(`far,throwbox`) answered 181 but made 13 errors, and the generic thrown-body box caused
10 of the 11 it added. With the release alone, and the `throw` silence guard dropped
because a release can now be predicted:

```
throw,far              launch 164 / 2   every labelled hit 197,253 / 86   225 open
far,throwbox-release   launch 179 / 3   every labelled hit 197,268 / 87   209 open   <- shipped
```

**15 more right, one more wrong, 16 fewer open**, shipped as a trade rather than
presented as free. The launch errors at HEAD are f3906, f5647 and `Game_20250413T184635`
f5895; the first two were already this method's when 2c shipped (7195c28), so f5895 is the
likely newcomer. That is not confirmed hit by hit, and f5895 has not been examined.

**Two things this corrects.** `getThrowReleaseDamage`'s own comment said subaction 310
"creates no hitbox in the game's own files, so every rule that looks for one finds
nothing" (corrected in 6d3283b; the comment now records the mistake). It creates a
*throw* hitbox: Falcon Dive's release is 12 damage at the Sakurai
angle with the **fire** element, and Ganondorf's is 15. And section 2d filed those 4
hits under "damage applied without a hitbox", which was the same mistake one level down.

**A bug worth remembering.** The first build after adding the key wrote **zero** throw
hitboxes and said so cheerfully, because `build-framedata-disc.mjs` serialises this file
by hand rather than through `JSON.stringify` — the objects were right and the writer did
not know the key existed. Anything added to that structure has to be added in two places.

### 8c. The launch direction is determined — 2c calls it unrecoverable

`ftColl_8007A06C` sets the horizontal sign three ways, by what hit:

| source | `dir` |
|---|---|
| a fighter's hitbox | `(victim.x > attacker.x) ? -1 : +1` — **relative position, not the attacker's facing** |
| an item's hitbox | below a speed threshold, relative position; at or above it, the sign of the item's own velocity, reversed |
| the stage | the victim's own facing |

Section 2c records "the attacker's facing on the damage frame is right only 58.83% of
the time… magnitude is recoverable and direction is not". The first half is the
symptom; this is the cause, and it is cheap to compute from data already in every
frame.

It may also account for the oddest row in the item sweep: Peach's turnip reading 135
degrees, if an item's sign coming from its own velocity means a turnip whose velocity has
reversed on impact reads 180 minus its true angle. **Unverified** — no turnip hit has been
checked against the item branch of the rule, and this is the shape of guess `CLAUDE.md`
warns about, so it is written as one.

**Measured, and confirmed at scale.** Over 115,891 hits from moves whose only angle is
the Sakurai marker (`scripts/probe-sakurai-constants.mjs`), the side rule puts the
launch in the first quadrant on **99.78%**, against **59.17%** for the attacker's
facing on the same sample. The 58.83% this section quoted was the facing; the rule was
never two-way.

One convention to keep straight: `ftColl_8007A06C` sets `dir` to −1 when the victim is
to the attacker's **right**, and that `dir` is negated again where the velocity is
built. As it reaches the replay, `attackX` carries the sign of `victim.x − attacker.x`
— the victim goes away from the attacker. Measured with the decomp's sign as written,
every angle came out as 180 minus itself.

**And it did not buy anything.** Wired in as a veto inside `launchFits` — a candidate
on the wrong side of the victim did not launch them — and netted over the whole
collection:

```
guards            launch     launch-redirect   signature-contested       ALL       open
throw,far         164 / 2         9 / 1             448 / 10       197253 / 86      225
throw,far,side    165 / 2         8 / 1             448 / 11       197253 / 87      224
```

The same number of right answers and **one more wrong**. The code is deleted and the
measurement is recorded in `resolveAttacker.mjs` beside the other guards.

The reason is the lesson this project keeps relearning, and it is worth more than the
rule would have been: **a false return from `launchFits` is read as "did not hit"**, so
a signal that holds 99.78% of the time is wrong about one time in 450 — and across
197,000 labelled hits that is enough to stop the redirect firing somewhere it was
right. A fact about the game being true is not the same as a veto built on it being
affordable. That is the third time on this list that a correct mechanic has failed to
pay as a rule, after the reach cap and the damage ceiling.

What might still pay is the opposite shape: the side rule as **positive** evidence
where the chain is open, rather than as a veto where it has already answered. Untried,
and it should be measured rather than assumed, since the two rules above were argued
the same way.

*Since (29 Oct 2026; 2e, "A two-hit launch points the credited hitbox's way"): the launch's angle, read unsigned, is
used in a nearby shape — not as a veto where the chain has answered, but to settle frames the two-hit launch left
open, among candidates that already fit the speed, ahead of the split and move timing, whose answers it can replace:
one error fixed, eleven right answers moved to it, nothing turned wrong or open. The side rule itself is still
untried.*

### 8d. A victim who lands mid-knockback has it projected onto the floor, and clamped

> **Heading corrected.** This read "A grounded victim's knockback is projected onto the
> floor", which is the scope the first correction below retracts.

`ftCommon_SetGroundedKnockbackIfLanded` (`src/melee/ft/ftcommon.c`, re-read for this
audit): on the ground, the knockback velocity's **x component alone** becomes the
grounded knockback, clamped to `ftCommonData+164` (`max_grounded_kb_on_landing`), then
re-projected along the floor normal — `x = +normal.y * v`, `y = -normal.x * v`. The y
component is discarded. It acts only on a grounded fighter with no grounded knockback yet
(`xF0_ground_kb_vel == 0`).

**Scope correction.** This was first written as though it explained grounded victims
generally. It does not: `ftCommon_SetGroundedKnockbackIfLanded` fires when a victim in
knockback **lands**, not when a standing victim is hit. Its callers settle it: a code
search of the decomp finds it called only from `ftCo_Passive.c`, `ftCo_Down.c` and
`ftCo_DownBound.c`, the tech, the lying-down states and the missed-tech bounce. A
victim hit while grounded is governed by 8a's ramp instead, which is why fighter moves
on grounded victims read 44
degrees while Falco's laser on grounded victims reads 0 — the same state test, opposite
answers, because the laser's knockback is below the threshold and a fighter's is not.

**And a second correction, from the disc.** `max_grounded_kb_on_landing` at
`ftCommonData+164` reads **8.3**, and it caps a *velocity* (`xF0_ground_kb_vel`, taken
from `x8c_kb_vel.x`), not knockback units. Launch speeds in this corpus run about 1 to 6
units a frame, so the clamp almost never binds — which means **it does not explain the
0.17 residue cluster**, as this section first claimed. That cluster is still unexplained.
The projection onto the floor normal is real; the clamp is a red herring at the speeds
that actually occur.

> **Superseded: none of the three bullets below stands.** They were written before either
> correction above. The first and third are about victims hit while grounded, which the
> scope correction puts outside this function; the second is the clamp, which the disc
> correction retires. What the projection itself does to a recorded launch has not been
> measured.

What it was first said to explain:

- grounded victims fitting the launch formula at **83.84%** against **93.71%** airborne
- the **0.17** measured/predicted cluster in the residue: a large predicted launch
  against a victim who barely moved, which is the clamp
- and it reinforces 8a — on flat ground the re-projection leaves an almost purely
  horizontal vector, so a grounded reading tends to 0 degrees for two reasons at once

There is also `ftCommon_ApplyGroundedKnockbackFriction`, which sheds grounded knockback
by a friction term each frame — a second decay, separate from the 0.051 the airborne
launch loses. Read in the decomp, not measured.

> **Since** (10 Oct 2026; 2c, "What the game does to a launch after the formula"): the scope
> correction is right about this function and leaves out the hit's own entry. `ftCo_8008DCE0`
> projects a **standing** victim's launch onto the floor the same way when it points into the floor
> below tumble — `xF0_ground_kb_vel` takes its x, and the velocity is laid along the floor — and at
> tumble a launch more than 10° into the floor bounces instead, its y reflected and cut to 0.8. Both
> measured since, to float precision, on 6,607 and 3,094 labelled hits. The friction is
> `co_attrs.ground_friction` (`ftData` attributes +0x18) × ftCommonData `x200`, which is 1 on the
> disc — each fighter's own traction, 0.025 for Luigi to 0.10 — called from `fighter.c`'s physics
> step, and measured since as the decay of a sliding victim's knockback where a later hit combines
> with it. And the 0.17 cluster this section could not explain is small, and mostly the slide:
> hitboxes at 280° keep cos 80° = 0.174 of their launch on the floor.

### 8e. Angle 362 is real in the code and in none of our hitboxes — closed

`ftColl_8007A06C` special-cases `kb_angle == 0x16A` (362) and resolves it as
`atan(dy / |dx|)` from the hurtbox centre to the point of contact: an away-from-contact
angle. It looked like a gap.

**Measured against our own data: 0 of 6,705 hitboxes use it** (recounted for this audit),
and FightCore's 3,802 hitboxes do not contain it either. The special case itself is as
described (`ftcoll.c`, re-read for this audit). Whatever uses it is presumably an item or
a stage hazard — inferred from its absence in both tables, not traced — so it is nothing
this project needs to model. Recorded so it is not
found again and chased.

### 8f. Six extracted disc fields that nothing reads, two of them free vetoes

`extract-hitboxes.mjs` decodes these and no file in `src/` reads them: `hitGroup`,
`onlyHitGrabbed`, `bone`, `xOffset`, `yOffset`, `zOffset`, `ignoreThrownFighters`. One of
them never reaches the data. `hitGroup` is decoded (`bits(w0, 9, 3)`), but
`build-framedata-disc.mjs` serialises by hand and does not write it, so none of the 6,705
hitboxes in `framedata-disc.json` carries it: the two-places trap `CLAUDE.md` describes.

Two are one-line vetoes on exactly the population that has been hardest here:

- **`onlyHitGrabbed`** — the hitbox can only hit a grabbed player. A candidate whose
  only fitting hitbox carries this flag did not hit an ungrabbed victim.
  > **Superseded** (29 Oct 2026; 2e, "A pummel landing as its pummeler is knocked loose"). The game does not read this
  > bit for the hitbox it belongs to. `ftAction_8007121C` (`ft/ftaction.c` at 79b13a3) never reads
  > `spawn_hitbox_0.only_hit_grabbed`, the command's own bit 12, which `extract-hitboxes.mjs` decodes here; it stores
  > `hit_grabbed_victim_only`, which `ftColl_80078C70` alone checks, from byte 1 bit 4 of the word after the five-word
  > command, the next command's bit 12. `framedata-disc.json` carries this bit on 25 of its 26 pummels, all but Samus's,
  > and the game holds none of them to the fighter held but Peach's hitboxes 0 and 1, each followed by a hitbox with it
  > set (read over the 29 `Pl*.dat` files on the disc with a CatchAttack, in scratch,
  > `.cache/debug/wf-f8599-grabflag.mjs`, 28 Oct 2026). Pummels land on bystanders (measured by
  > `scripts/probe-pummel-bystanders.mjs` over replays 601-1000, cited at `frozenMoveDamageRange`), and the veto as
  > worded would have turned down the pummeler's fit on all five bystanders 2e's section names. The bit the game does
  > read is not extracted, and what it holds after any hitbox but a pummel's has not been read.
- **`ignoreThrownFighters`** — the hitbox passes through thrown fighters. A candidate
  whose only fitting hitbox carries this flag did not hit a victim in a thrown state.
  > **Superseded** (29 Oct 2026, read beside 2e's "A pummel landing as its pummeler is knocked loose", on the reading
  > 2e's "A thrown body's own hitbox, read off the disc" made on 23 Oct 2026). The game reads this bit only to skip the
  > command: `ftAction_8007121C` (`ft/ftaction.c` at 79b13a3) passes over a create command flagged `xF_b4` where the
  > fighter's `x1064_thrownHitbox` has no owner (`ftColl_8007B8CC` sets it to the grabber), so the box is made only on
  > a fighter thrown. That `xF_b4` is this bit is read off `lb/types.h`'s `spawn_hitbox_skip` — fifteen bytes, then the
  > bits, so byte 0xF bit 4, the fourth word's bit 28, where the extractor reads this flag — and the data bears it out:
  > the 135 hitboxes `framedata-disc.json` flags are the DamageFly scripts' body hitbox and nothing else, each a 6,
  > five scripts for each of its 27 fighters, Nana among them (counted 29 Oct 2026). The name is the decompilers'
  > (`spawn_hitbox_3.ignore_thrown_fighters`), not what the game does with the bit.

The second bears directly on the throw-and-bystander confusion in 2d. Both are
properties of the hitbox alone, ~~so neither needs a measurement to justify its
semantics — only one to confirm it does not fire where it should not~~. **Corrected:**
what each flag means is its name, as the extractor labels the bit it decodes. Nothing
here has checked that against the game's behaviour, so a measurement is needed for the
meaning as well as for the cost.

> **Superseded** (29 Oct 2026): checked against the decomp since, and neither name is what the game does with its bit
> (the notes on each bullet above); neither flag, as extracted, is the veto this section describes.

`bone` with the three offsets and `size` describe where a hitbox actually sits, which
is a better reach model than the single number per move in `move-reach.json`. Useful,
but the offsets are in the character's local frame and the replay records no bone
positions, so it is a larger job than the two flags and not obviously a win.

*Read since, in scratch (30 Oct 2026; 2e, "The last three past the reach", "A geometry reader"): the bones' positions
can be computed off the disc's joints and animations, to within a few hundredths of a unit on phantom hits, and the
offsets go in crosswise — `ftAction_8007121C` puts the command's z offset in the bone's x — so `zOffset` is the offset
along the bone. Not built.*

### 8g. What the public frame data projects have, and what they do not

**FightCore** (`github.com/FightCore/frame-data`, `data/characters.json`) is the most
complete of them: 27 characters, per-hitbox `damage`, `angle`, `knockbackGrowth`,
`setKnockback`, `baseKnockback`, `effect`, `shieldstun`, `isWeightIndependent`, and —
not held anywhere in this project — `hitlagAttacker`, `hitlagDefender`,
`hitlagAttackerCrouched`, `hitlagDefenderCrouched`. Those four are a ready third source
against the freeze-pairing table in section 2b, including the crouch case.

But it is **3,802 hitboxes against our 6,705**, it records 361 unresolved just as we
do, it has no angle 362, and it covers no ledge attacks, no floor attacks and no
projectiles — the three populations sections 2c and 2d most need. It is a cross-check,
not a source.

**It is also GPL-3.0.** The README says the JSON is free to use; the repository licence
is copyleft. Nothing from it is vendored here, and it should stay that way while
publishing this repository publicly is the plan — this project's own sources are the
user's disc dump, SSBWiki (cited by revision) and libmelee (whose file records its
LGPL-3.0 status). Use FightCore in `.cache` to check a figure, and re-derive anything
worth keeping from the disc.

**libmelee's `FrameData`** exposes no knockback data at all — it is a bot-facing API of
ranges, rolls, jumps and hitbox frames. Its `in_range` does confirm that hitbox
geometry is enough to decide whether an attack reaches, which is the case for 8f's
`bone` and offsets, but there is nothing here for the launch channel.

**meleeframedata.com** was unreachable when this survey checked it (503c7a4, 29 Sep
2026): its certificate had expired and there was no `www` host. FightCore cites it as
the origin of its own base frame data, so it is upstream of a source already checked.

**The Melee Library** indexes two documents that would be worth reading — a "Knockback,
Launch Speed, Hitstun, Hitlag & Shieldstun Calculation" spreadsheet and an "Angles in
Melee" document — but its frame-data section URL returned 404 when this survey checked it
(503c7a4, 29 Sep 2026) and the links were not recovered.
Worth one more attempt, though 8a now answers the question they were wanted for.

### 8h. What the replay records that nothing here reads

The replay format is specified in the Slippi wiki (`project-slippi/slippi-wiki`, `SPEC.md`,
read at 71c6a39 of 6 Dec 2025 through `gh api`; it has no licence and is not stored).
Checked field by field against what slippi-js 9.1.3 parses
(`node_modules/@slippi/slippi-js/dist/common/utils/slpReader.cjs`) and what
`scripts/lib/frame-cache.mjs` keeps, on 1 Oct 2026:

- **The post-frame's five state-bit-flag bytes (0x26-0x2A) are read by nothing — slippi-js
  skips them.** The wiki documents, among others: *is defender in hitlag (does not count
  shield hitlag)* and *is in hitlag* (flags 2, `0x10` and `0x20`); *is holding another
  character due to grab/command grab* (flags 3, `0x04`); *is in hitstun* (flags 4, `0x02`);
  reflector and absorber flags (flags 1); *temporary intangibility or invincibility from
  subaction* (flags 2, `0x04`). Most other bits it marks unknown, and which bytes of the
  fighter's data they are has not been traced here. slippi-js's own event iterator hands
  each event's raw bytes to its callback (`slpReader.cjs:161`), so they can be read with no
  new dependency.
- **Hitstun frames remaining** (*Misc AS*, 0x2B, "while in hitstun, contains hitstun frames
  remaining") is parsed as `miscActionState` and dropped by the frame cache, as are the
  *hurtbox collision state* (0x34) and the pre-frame's percent.
- **The pre-frame's state, stick and buttons** (0x0B, 0x19-0x2D), the inputs the game reads on each
  frame — ~~read by nothing~~ *read since, 9 Oct 2026*: the crouch a hit resolves in is set on the
  hit's own frame from them (2b, "The crouch a hit resolves in"). `src/replayFlags.mjs`'s
  `readPreFrames` keeps them beside the frame cache as `.cache/frames/*.pre.v8`.
- **An item's turnip face, charge-shot power and missile type** (item update 0x26-0x29) are
  parsed and dropped too.
- **Friendly fire** (game bitfield 2, `0x01`) is parsed as `settings.friendlyFireEnabled`
  and read by nothing. Measured: **on in all 5,362 replays**, every one a four-player teams
  game (a scratch tally of the game-start blocks), so a teammate can always be the attacker
  — a premise every rule here relies on and nothing had checked. That closes it; no rule
  follows.

What these could do is a set of leads, none tested:

- *Defender in hitlag* would say directly whether a frozen fighter was hit or did the
  hitting. Every freeze rule here infers that from whether their percent rose
  (`ownHitlag`, `freshHitlag`), and that inference fails on exactly the frames this
  document keeps returning to: two sources on one frame (2e), trades, a holder frozen by
  the hit on the fighter they hold (2b), and phantom hits. Shield hitlag is excluded by its
  own description, and nothing here has checked the bit against a frame whose answer is
  known.
- *Holding another character* would replace the action-state lists that stand for a grab
  link (`GRABBING_RANGE`, `HELD_LINKED` and the rest) and cover the command grabs those
  lists miss — which matters for the holder transfer, whose link is a field, not a state.
- *Hitstun remaining* is set from the knockback a hit applied, so it is a second reading
  of it beside the launch velocity section 2c inverts — one that anything done to the
  velocity after the hit would leave alone. Comparing the two on the 0.17 cluster (2c)
  would say whether that cluster is in the knockback or only in the velocity. Not yet run,
  and no mechanism is attached to the cluster here.
- A turnip's damage depends on its face and a charge shot's on its power; the item rules
  weigh both against one largest figure times the ceiling.

**The flags, read** (`scripts/probe-state-flags.mjs`, raw through slippi-js's own event
iterator, over the 245 games that hold the residue ledger's 300 hits — 9.7 million
fighter-frames):

- The mapping is right: *in hitlag* agrees with `hitlagRemaining > 0` on every one of them.
- **Defender in hitlag is reliable and nearly redundant.** On 95,873 fresh freezes it is set
  for 41,914 of the 42,045 fighters who took damage on the frame and 2 of the 53,828 who did
  not — the percent already says the same on 99.86% of them. And it cannot mark the case the
  two-hit residue needs, a fighter hit *and* hitting on one frame: the bit is simply set. So
  it does not justify re-parsing every replay, and the first lead above is closed.
- **Is offscreen (flags 5, `0x80`) accounts for most of the ledger's tick1 class.** Of the 56
  hits of exactly 1.00 with no freeze, 42 have the victim offscreen on the frame and the one
  before. And they land at a time, not at random: 24 of the 42 come 53 to 58 frames into the
  victim's offscreen spell, 10 of them at exactly 56. That fits the glass's point a second
  (`src/magnifyingGlass.mjs`) landing on victims its classifier skips by design — those in a
  damage state, tumbling off the screen. It is not yet a finding: the peak is at 56, not 60;
  only 8 of the 42 have another 1.00 sixty frames away; the glass's timer has not been read
  in the decomp; and the 14 that are not offscreen are unexplained. Using the bit at all
  means reading raw bytes the frame cache does not keep — a decision for the user.

> **Decided and done, 1 Oct 2026: the user chose to read the bit.** What it took, and found:
>
> - ~~**The five flag bytes are the fighter's `0x221B`-`0x221F`.**~~ `ftLib_IsOffscreen` returns
>   `x221F_b0`, the top bit of `0x221F`, which is the wiki's "flags 5, `0x80`"; the same byte
>   holds `is_sleeping` and `is_sub_fighter` at the bits the wiki calls "inactive" and
>   "follower". ~~So "defender in hitlag" is `x221C_b3`, and the decomp's holder flag
>   `x221B_b5` is flags 1's `0x04`, which the wiki marks unknown.~~
>
>   **Corrected, 2 Oct 2026: only the fifth byte was right.** The other four were assumed to
>   run on from it, and they do not. Slippi's recording code copies `0x2218`, `0x221A`,
>   `0x221B`, `0x221C` and `0x221F` (project-slippi/slippi-ssbm-asm at fcf47f1,
>   `Recording/SendGamePostFrame.asm`, GPL-3.0, read through `gh api` to check this and not
>   stored), and its comments agree with the decomp's names where both have one: flags 1's
>   `0x10` is `reflecting`, flags 2's `0x08` is `fall_fast`. The data caught it first: flags
>   1's `0x04` — supposedly the holder flag — is set on about half of all fighter-frames,
>   holding or not (over 60 games), and first switches on in GuardReflect. So *defender in
>   hitlag* is `x221A_b3`, *in hitstun* `x221C_b6`, and **the decomp's holder flag
>   `x221B_b5` is flags 3's `0x04`, the wiki's "is holding another character"** — set when a
>   catch connects (`ftcoll.c`), cleared by `CaptureCut` and at a throw's end, and read by
>   `ftCo_8008EC90` to tell the holder of a grab from the held. Nothing measured above
>   depended on the wrong mapping: the probes read the bits by their wiki positions, which
>   were right. Only these names were wrong.
> - **The glass, read in the decomp.** `fighter.c`'s `Fighter_procAnim` counts the frames a
>   player is shown in the glass (`dmg.x1910`, driven by the bubble's own state,
>   `ifMagnify_802FC998`, which needs `x221F_b0`), zeroes the count whenever they are not,
>   and at `ftCommonData->x7AC` charges `x7B4` outside any hit — only under `x7B0` percent,
>   never for a sub-fighter. Off the disc: **60 frames, 1 point, 150 percent**
>   (`scripts/read-ftcommondata.mjs`). The ticks land 56 to 67 frames into the bit's spell,
>   peaking at 61-64, not at exactly 60; that the bubble rather than the bit drives the count
>   is the likeliest reason, consistent with the code and not measured. *Measured since (5 Oct
>   2026, "The glass's count, read", below): the count starts where the fighter crosses the
>   stage's camera bounds, which the bit does not follow.*
> - **Read without re-parsing anything.** `src/replayFlags.mjs` steps through a replay's
>   event stream by the sizes its first event declares and copies the five bytes out of each
>   post-frame: about 47 ms a game, against 1.6 s for slippi-js to decode one, and exact —
>   its *in hitlag* bit agrees with `hitlagRemaining > 0` on all 354,069 fighter-frames it was
>   checked on. The frame cache keeps them beside each entry (`*.flags.v8`, made on first
>   read), its parsed path attaches them too, and the tool takes them through
>   `computeDoublesStats(game, { flags })`, which `cli.mjs` now passes.
> - **The bit against the classifier** (`scripts/probe-glass-flag.mjs`, the scoreable
>   replays): of 7,804 points with no fresh freeze, they agree on 7,131; the bit alone finds
>   61, on none of which the attack-instance record moved; the classifier alone calls 314,
>   228 of them within 10 frames of the bit. *The other 86, looked at since:* not lasers —
>   the user's guess, tested: no Fox or Falco laser (item types 54, 55) within 40 units of any
>   of them the frame before, against 41 of the 7,136 ticks the bit confirms, by chance. They
>   are fighters coming back from below the stage, and 83 of them land 10-39 frames after an
>   offscreen spell ended and 50-69 or 110-129 frames after it began (45 of the 83 in those
>   two bands): the glass's 60-frame charge, still running after the bit went off. So
>   whatever keeps the bubble up outlasts `x221F_b0`; the code that does it has not been
>   read, and 38 of the 83 sit outside those bands. *Since: a fighter coming back from below
>   the stage is on camera, the bit off, before they are back inside the stage's camera
>   bounds, and the count runs on the bounds ("The glass's count, read", below).* The byte itself is confirmed on data:
>   the follower bit beside it is set on all 6,336 of a game's Nana records and none of its
>   7,150 Popo records.
> - **The rule** (`src/magnifyingGlass.mjs`): exactly a point, no hitlag on the frame or the
>   one before, not in anyone's hands, the bit on the frame or the one before, under 150 —
>   the glass. Added before the old tests and never instead of them. The first version
>   omitted "the frame before" and took three phantom hits — damage logged at a freeze and
>   landing as it runs out, one point on an offscreen fighter — one of them a right answer
>   of the phantom rule's; the condition gives them back. `SDS_NO_GLASS_FLAG=1` turns the bit
>   off.
> - **And the harness now leaves a glass tick out of every population**, not only the
>   flinchless one: nobody hit the fighter, and the record it would be scored against is the
>   last attacker's, carried over. That alone changed no answer
>   (`.cache/full-glass-scoring` against `.cache/full-thl`): the 1,052 labelled hits it drops
>   were ticks the old tests already found, which the resolver had been answering "the
>   glass" and the totals had been counting.
>
> Measured over the whole collection (`.cache/full-glass` against `.cache/full-glass-scoring`):
> labelled 197,327 / 70, **167 → 152 open**; flinchless 3,468 / 1, **42 → 34 open**; broken
> unchanged; 23 open hits recognised as the glass, and no answer changed. What is left of the
> ledger's 56: the ones on fighters still frozen from an earlier hit — whether the count runs
> during hitlag is not settled — the 14 that are not offscreen, and the two errors.
>
> **Settled since, 2 Oct 2026: the count runs during hitlag.** Read in full, `Fighter_procAnim`
> keeps the glass block ahead of its `if (!fp->x2219_b5)` — the in-hitlag bit, which
> `Fighter_8006D10C` clears as hitlag ends — so only the animation step and the timers after it
> wait for a freeze; the glass counter, like the damage-over-time timers above it, runs on. The
> block also has two gates the first read did not record: `Camera_80031144() == 1.0f`, and
> `Player_GetMoreFlagsBit3` for the player — ~~neither identified~~ *both read since (5 Oct
> 2026): `Camera_80031144` returns `game_camera.x2BC`, which only the 1P-mode C-stick zoom moves
> (`Camera_8002B0E0`), and the flag is set from the match setup (`gmvs.c`, `!xD_b2`) — the
> match's rule that the glass charges at all.* So a frozen fighter can take
> the glass's point while their freeze counts down, and the rule's "no hitlag on the frame or
> the one before" was stricter than the game. The ledger's tick class had 18 of exactly that
> shape, all open: one point, offscreen on both frames, the freeze running before and after,
> the attack-instance record still. Over every scoreable replay
> (`scripts/probe-glass-hitlag.mjs`) there are 29 such points, and the record moved on none —
> as it does on every hit. The rule now takes a point in the middle of a running freeze (n →
> n−1, n−1 > 0); the freeze running *out* on the frame, the phantom's shape, stays excluded.
> `SDS_NO_GLASS_HITLAG=1` turns it off.
>
> One way the record could stay still on a real hit was checked before trusting it: a later hit
> of a multi-hit move, or of a volley of projectiles, keeps the first one's attack instance,
> and a fresh one-point hit freezes 3 (4 if electric), so a running freeze at 4 → 3 or 5 → 4
> could hide one — twelve of the 29. On none of the 29 did anybody within 40 units freeze fresh
> while unhurt, as an attacker whose hitbox lands does, and the one item within 30 units was a
> Sheik needle, which deals 3 and cannot be staled to 1.
>
> Measured over the whole collection (`.cache/full-gh` against `.cache/full-tws`): **15
> labelled and 8 flinchless hits leave the scored populations** as glass ticks; every error is
> unchanged; open hits go from 123 to **113** labelled and from 34 to **26** flinchless. Right
> answers fall from 197,381 to 197,376 — the five the chain had "right" were credits for a point
> nobody dealt, scored against the attacker the record carried over. Replays 1-600: two more
> points recognised as the glass, two fewer left open, nothing else changed. The ledger's tick
> class goes from 33 to 15.

**The holding bit, read: command grabs** (flags 3, `0x04`, "is holding another character
due to grab/command grab"). A command grab's damage lands without a freeze, the way a
throw's release does — a Captain Falcon or Ganondorf dive's catch (6) and its release (12,
15), Kirby's inhale and spit, Yoshi's egg — so on a captured fighter move timing handed the
damage to whichever bystander's move fitted the number. The ledger's command-grab class was
23 hits that way, 13 of them errors, and nothing here modelled it. The bit names the captor.

- **The population first** (`scripts/probe-command-grabs.mjs`, every scoreable replay): 665
  hits on a fighter in a command grab's capture state (ftCommon/forward.h, 271-292 and
  301-304) on the frame or the one before, with no fresh freeze, that the attack-instance
  record names an attacker for. The bit names one other fighter on 650, the record's
  attacker every time; two on 15, the nearer of them the record's attacker all 15 times;
  nobody on none.
- **The rule** (`resolveViaCommandGrabHolder`, straight after the instance rule): that
  shape, and the holding fighter nearest the victim the frame before. `SDS_NO_COMMAND_GRAB=1`
  turns it off.
- **Measured** over the whole collection (`.cache/full-cg` against `.cache/full-glass`):
  labelled **197,327 / 70, 152 open → 197,348 / 58, 143 open**, broken and flinchless
  unchanged. It answers all 665, every one right, and changes nothing else: twelve errors
  fixed, nine open hits answered, no new error or open hit. Each of the 21 was checked on
  its frames — dive captures (275), Kirby's inhale (289) and one Yoshi egg (276), the captor
  holding the bit, the victim unfrozen, the record naming the captor; on the one with two
  holders, a Marth's ordinary grab elsewhere, the nearer was the dive's Falcon. Replays
  1-600, scored against `lastHitBy`: 92,201 / 29, 85 open → **92,203 / 28, 84 open**. Of
  the 137 hits on a command-grabbed victim there, the rule changes two answers, both to
  right, and the nine broken hits it takes from `paired` keep the same attacker.
- **What those two show.** Both are a fighter held in a Captain Falcon's dive when somebody
  else hit the Falcon: the Falcon launched, the held fighter let go with 6.00 and no
  freeze, and `lastHitBy` naming the Falcon. That is the dive's own catch damage, handed
  over the way section 2e's release hands over a grab's — `ftCo_8008EC90` runs
  `ftCo_800DCFD4` on a held fighter nobody hit when their holder is launched. Read in the
  decomp for ordinary grabs, inferred from these frames for the dive; its slot has not
  been read. *Read since (23 Oct 2026): slot 1, 6, written by the dive's own script on its frame 13 (PlCa.dat and
  PlGn.dat subactions 307 and 308; 2e, "A grab caught as its grabber is launched").*
- **Left in the class: two**, both with the victim freezing fresh, so outside the rule — a
  hit landing on a captured fighter, which is another shape.
  *Read since (23 Oct 2026), for the one left at 7c90789:* a hit on a captured fighter is halved, as on a held one —
  `ftColl_800765F0` halves any hit on a fighter who has a holder (`victim_gobj`) by somebody else. 20260730T162421
  f2762: a Luigi in a Kirby's inhale (CaptureKirby) took a Bowser's down aerial, 3 at 0.91 (his stale table)
  halved, 1.36 — unhalved it needs 0.45, under any staling — and move timing, which halved only for ordinary holds,
  a Donkey Kong's carry and a Falcon dive's capture, found nobody. **Built** (`commandCaptured`): move timing, exact
  damage and the freeze rule halve for the captures that hold a fighter as a grab does — Yoshi's, Koopa's on the
  ground and in the air, Kirby's, Mewtwo's (`ftCommon/forward.h` at 79b13a3). Measured (`.cache/full-tcc` against
  `.cache/full-tdc`), every answer compared: labelled 197,514 / 4, 7 open → **197,515 / 4, 6 open**, f2762 answered;
  replays 3000-5356 an open hit answered; two right answers moved, the same player each; nothing anywhere turned
  wrong or open. `SDS_NO_COMMAND_CAPTURE_HALVED=1` turns it off.

**The character byte, read: Zelda and Sheik transform** (3 Oct 2026; a field the list at the
top of this section missed). Byte 0x07 of every post-frame is the fighter's `kind`, offset 0x04
of the fighter (`Recording/SendGamePostFrame.asm:57` at fcf47f1, "load internal char ID"; `struct
Fighter` in `ft/types.h` at 772e531): Melee's own character id, the decomp's `FighterKind`
(`ft/forward.h` at 5e8cad2 — 7 Sheik, 19 Zelda), where the settings carry the character-select
id (19 Sheik, 18 Zelda). slippi-js parses it as `internalCharacterId`; the frame cache's
`POST_FIELDS` drop it, and the resolver takes each player's character once, from the settings
(`characterByIndex`). Section 2e's 14.00 is what that costs: a Sheik who had turned into Zelda,
her forward aerial weighed as Sheik's.

- **Measured** (`scripts/probe-transformations.mjs`, every replay,
  `.cache/probe-transformations.txt`; run twice, the second with the tables split by era, and
  it reproduced the first). Its self-checks: the Game Start read against slippi-js's own on 26
  replays, and the byte against `internalCharacterId` on all 48,016 post-frames of the first
  replay where it changes. Every player starts as their pick — over the 21,428 players with a
  post-frame, each pick has one first-frame byte, its `FighterKind` — and the only change in the
  collection is Zelda's and Sheik's down special: **634 changes, every one 7 ↔ 19, by 326 players
  in 320 replays** (77 of them 3.16.0 or later, 20 in replays 1-600), 373,547 player-frames spent
  as the other character. Two of the 326 had picked Zelda.
- **What it touches**, classified as `validate-instance-truth.mjs` classifies hits, the attacker
  the attack-instance record names or, in a replay too old for one, `lastHitBy`: **1,197
  labelled hits were dealt by a player who was not the character the settings name** — 204 in
  the scoreable replays, 16 in replays 1-600, 977 in the other older ones — mostly forward
  smashes (330 hits), forward, back and neutral aerials (190, 178, 109), and 108 from special
  states; each was weighed against the other character's frame data. The older replays where
  somebody transforms hold 2,164 broken hits, 181 of them on a frame when somebody is
  transformed. Only 6 hits land within 10 frames after a change. On HEAD's lists
  (`.cache/full-split`, the ledger, `.cache/precision-0-600-split`) one of the 41 errors sits
  on a frame when somebody is transformed — a 0.5 the record credits to a transformed Zelda,
  `Game_20250416T210555` f3647, in the ledger's two-hit class — and three of the 98 open
  labelled hits (two with the victim transformed, both in the item class; one throw), four of
  the ledger's 165 rows in all; none of replays 1-600's 23 errors. A transformed victim's weight
  is unchanged — 90 for both (`weights.json`) — so what changes is mostly the attacker's side.
- **Read in the decomp, not measured.** A player slot holds two fighters, and the
  transformation (`ftCommon_8007EFC8`, `ft/ftcommon.c` at 3f7e7ea) swaps which is live
  (`Player_SwapTransformedStates`, `pl/player.c` at 772e531, which swaps the slot's
  `transformed` pair and nothing else) and copies onto the incoming fighter the percent,
  position, velocities, the last attacker (`x18c4_source_ply`), the instance that last hit them
  (`x18ec_instancehitby`), the glass's counter (`x1910`), jumps and shield. The stale-move table
  is the slot's: `plStale_UpdateStaleMovesFromFighter` takes it by `ft->player_idx`
  (`pl/plstale.c` at 4847219), it is reset from `ft_0D31.c`'s death handler (as
  `src/staleMoves.mjs` records) and from `plbonus.c` (not read), and the transformation touches
  it nowhere — so the queue carries across, as `src/staleMoves.mjs` already keys it, per player
  and cleared on a KO. What it pushes is the landing fighter's own `x2068_attackID`. The two characters' specials share move
  ids 18-21 by kind (neutral, side, up, down) but number their states differently
  (`move-ids.json`): Zelda's side special is states 343-348, Sheik's neutral special 341-348.
  So a character taken once from the settings mis-files a transformed player's specials in the
  queue, and only those; the hitbox lookups go wrong for every move.

~~No rule reads the byte yet.~~

**Read per frame — shipped** (3 Oct 2026). The lean scan reads the byte beside the flag bytes
(`readCharacterBytes`, `src/replayFlags.mjs`; checked against `internalCharacterId` on all
30,743 post-frames of a replay where it changes) and puts it on each post under slippi-js's
own name, which the parsed path already carries; the frame cache keeps it in a `.chars.v8`
beside each entry, so the flags files were left as they were. `resolveAttacker` takes each
player's character from the frame it is asked about (`charactersOnFrame`: the settings' map
where nobody is transformed, otherwise one map per combination, so its cache still works), and
the stale queue looks each landed move up by the character on its frame — the table itself
stays the player's, as the decomp has it. `SDS_NO_FRAME_CHARACTER=1` turns both off.

- **Whole collection** (`.cache/full-fc` against `.cache/full-split`; measured as an experiment,
  and the default re-run after, `.cache/full-fcd` and `.cache/precision-0-600-fcd`, reproduces
  both arms file for file): labelled **197,396 / 40, 98 open → 197,398 / 39, 97 open**, broken
  and flinchless unchanged. The error fixed: a 0.50 on a Fox his own teammate was
  forward-throwing, credited to the thrower — it was a transformed Zelda's forward smash, whose
  1-damage hitboxes land on frames 16, 18, 20 and 22 and its 14 on 24, the first halved on a
  fighter mid-throw; the same swing's 0.91s and 12.74 (1 and 14 at 0.91) followed on those
  frames. The open hit answered: 12.00 on a Falco in a Jigglypuff's forward throw. The Falco
  froze 5, which a 7 gives and one hit of 12 cannot — so, by the arithmetic, the throw state's
  7-damage hitbox and the release's 5 — and that 7 predicts the launch (4.443 against 4.427).
  So did a transformed Zelda's forward aerial read as Sheik's (13 at 25°, 4.553), and the
  launch rule had two candidates; read as Zelda's (10 and 20 at 361°: 3.000 and 7.069) it has
  one. Her aerial was past its hit window under either character (frame 26), so what made her
  a candidate at all is that `launchFits` offers a move's hitboxes whatever their timing — a
  looseness of that channel, not touched here. Exact damage answers 178 more hits — 139 taken
  from `freeze`, 30 from move timing and 9 from five other rules — the error above among them,
  every other one right before and after.
- **Replays 1-600** (`.cache/precision-0-600-fc.txt`): no outcome changes; twelve labelled and
  three broken answers change method, each to the same player, section 2e's 14.00 among them.
- **Every answer it changes, re-asked** (`scripts/probe-frame-character.mjs`, every hit of the
  320 replays where somebody transforms, each blinded and masked as the harness that owns the
  replay does it): 1,085 change and **none to wrong or open** — 8 wrong and 11 open to right,
  the rest the same player by another method, and no broken hit to another player. Its
  per-method shifts equal the two harnesses' exactly, so nothing changed outside those replays.
  The older replays past 600, which no harness scores, go **39,458 / 20, 44 open → 39,475 / 13,
  34 open** against `lastHitBy`. Of the 1,085, 1,079 credit a player who is transformed on the
  frame, and five a player who had been: three needles and two up specials by a Sheik after a
  spell as Zelda, each at the factor its damage shows only with her specials filed as hers —
  with the settings' character her Din's Fire had gone into the table as Sheik's neutral
  special and her Farore's Wind as Sheik's side special (2.73 = 3 × 0.91 where that table gave
  0.83, 2.85 = 3 × 0.95 against 0.94, 11.04 = 12 × 0.92 against 1.00, 10.08 = 12 × 0.84 against
  0.91). The stale queue's carrying across the transformation, read in the decomp above, is
  measured there. The last is the launch above.
- **The ledger** goes from 165 to 163: one from two hits on one frame, one from the throws.

**The glass's count, read: the stage's camera bounds** (5 Oct 2026; for 2e's 3.43, a laser and
the glass's point landing on one frame). To take the point off a hit that lands with it, the
frame the glass charges has to be known. The record above has the count driven by the bubble,
which reads `x221F_b0`, and run from that bit it fails: over replays 281-300 it predicted 393
charges and the percent moved on one. 242 of the other 392 were on fighters dead or respawning
— a dead fighter is not drawn, so the bit keeps its last value, and the glass never charges them
— and of the 150 on live fighters, 106 had a real point within 60 frames, the count started at
the wrong frame, and 44 none at all, the bit on and the glass never charging. Over a hundred
replays the count's start ranged from 58 frames before the bit's to over 40 after; once running,
it is exact: over two samples every later point of a spell came 60 frames after the one before,
186 of 186.

What starts it is the stage's camera bounds. Over replays 201-400 every one of 914 count starts
is the frame after the fighter's position crossed one fixed line per stage edge, the position
read at the end of the frame before (read on the frame itself, most of the lines' intervals come
out empty). The disc gives those lines (`scripts/read-stage-bounds.mjs`): `Ground_801C39C0` sets the
camera bounds from map markers 0x95 and 0x96 around 0x94, the getters add the centre back, and
the map is loaded under a joint scaled by the stage's `GroundParam` +0:

| stage | scale | left / right / top / bottom |
|---|---|---|
| Battlefield | 0.8 | −160 / 160 / 136 / −47.2 |
| Final Destination | 1 | −170 / 170 / 114 / −80 |
| Pokémon Stadium | 1 | −170 / 170 / 120 / −60 — no markers: the game's dummy range |
| Yoshi's Story | 0.7 | −126 / 125.3 / 118.3 / −49.7 |
| Dream Land N64 | 1 | −165 / 165 / 190 / −81 |
| Fountain of Dreams | 0.75 | −123.75 / 123.75 / 112.5 / −84.75 |

Each falls inside the interval measured for its line — to the decimal where the starts are many,
Final Destination's and Dream Land's bottoms resting on three starts and one; the replays never
visit Fountain. The blast zones it reads alongside are the familiar ones, and about half the
ports start exactly on one of the disc's spawn markers, scaled — Battlefield's (−38.8, 35.2) is
(−48.5, 44) × 0.8; not every port can, since Slippi's own Neutral Spawns code sets starting
positions from a table of its own (`External/NeutralSpawn` in slippi-ssbm-asm at fcf47f1). And
the bounds are what the record above
saw without them: the count runs below Battlefield's −47.2 with the fighter still on camera and
the bit off — "the glass's 60-frame charge, still running after the bit went off" — and does
not run while a fighter is off a zoomed-in camera inside the bounds, which is the 56-67 spread.

**Not read in the code.** The test the data obeys is in the decomp — `Camera_80029124`, a position
beyond the bounds left, right, top or bottom, the bottom the larger of the stage's and
`stage_info.x724` + 1 (−10000 unless a stage moves it) — but nothing has been found wiring it to
the glass. Every file involved is matching code, and as read the bubble (`ifMagnify_802FBBDC`)
asks `ftLib_IsOffscreen`, whose bit is written as the frame is drawn
(`ftLib_UpdateScreenVisibility`, from the fighter's draw callback `ftDrawCommon_80080E18`). So the
bounds are a measured law read off the disc, and the code path is open.

**The whole collection** (`scripts/probe-glass-counter.mjs`, `.cache/glass-counter.txt`; 5,357
replays on the stages read), counting while a fighter is alive and beyond the bounds, a death
zeroing it as the respawn does — counted through the death states, it predicted 558 charges on
dying fighters over replays 241-300 and the percent moved on none:

- **30,078 of the 30,156 charges it predicts land** (99.74%), and **29,983 of the glass rule's
  30,080 points are on one** (99.68%). A freeze does not stop it: of 276 freezes that began while
  it ran (replays 1-1200), it went on through 271, being hit or hitting.
- **What is left.** 36 of the 78 charges that do not land and 47 of the 97 points off a charge are
  in six tournament replays outside Slippi's own naming, not looked into. Of the other 50 points,
  23 cannot be the glass — the fighter inside the bounds the frame before (22), or at 150 or more
  (1) — ~~so the glass rule's position tests take a few points that are not its~~ *and are not
  hits either, where anything can say: the two of them the attack-instance record can judge, it
  never moved for (`scripts/probe-glass-rule.mjs`, 9 Oct 2026). Most are fighters standing on
  the stage, taking exactly a point with no freeze and nobody within twenty, in replays with no
  record; what they are is not known;* 27 are out of phase
  with a charge within 60 frames, a few of them fighters hit as they crossed a line and the rest
  not explained. Two variants were tried on these and dropped: holding the position through a
  frame that ends in hitlag put right 5 of the 78 and 4 of the 97, and zeroing the count in one
  moved 64 of the glass rule's points off a charge over replays 1-300, against 2.
- **The hits that land on a charge: 15.** Where the freeze can tell the two apart (6), it fits
  the damage less the point every time and the whole damage never; on hits beyond the bounds on
  no charge, 602 fit the whole damage and 2 the damage less the point. The chain answers 14 of the
  15 right today and leaves one open: a 3.73, a Falco laser at 0.91 (2.73) and the point, which
  the item rule's cap refuses. 2e's 3.43 is another: the Marth crossed Final Destination's −170
  at f6328, the count's sixtieth frame is f6388, and the next point lands at f6448.

~~Not built: taking the point off a frame's damage.~~

**Taken off a hit's damage — shipped** (5 Oct 2026). `attachGlassCharges` (`src/magnifyingGlass.mjs`)
runs the count over a replay's frames — the stage from slippi-js's settings, or in the frame cache
from the replay's Game Start (`readStageId`, `src/replayFlags.mjs`) — and marks each charge on its
post; `hitDamage` is the percent's rise less the point on a marked frame, and only where the
percent rose by a point at least. The resolver reads every hit's damage through it — 27 reads of a
frame's damage and 29 of whether a fighter was hurt — and so does the stale queue.
`SDS_NO_GLASS_CHARGE=1` turns it off.

- **Measured** as an experiment, every answer of both arms compared (`SDS_ANSWERS` and
  `scripts/diff-answers.mjs`, 844,529 hits): the whole collection unchanged — labelled 197,399 /
  39, 96 open, broken 7,171 / 0, flinchless 3,470 / 1, 24 open (`.cache/full-gc` against
  `.cache/full-pdd`) — and replays 1-600 unchanged at 92,226 / 23, 64 open; the older replays past
  600, against `lastHitBy`, **523,017 / 150, 383 open → 523,019 / 149, 382 open**.
- **133 answers change, and every one is explained.** 18 are on a frame the glass charges the
  victim — 2e's 3.43 and the 3.73 left open before among them, both now exact damage at either
  ceiling. 115 follow a push the stale queue no longer makes. On a frame where the victim took the
  glass's point alone, it fell back to their `lastHitBy` and pushed that player's move when a
  projectile of theirs sat beside the victim (20 of the 38 pushes behind these changes — Blaster
  shots and needles) or they froze landing on somebody else (18). That attacker's later hits then
  missed exact damage by a slot of staleness until a KO cleared the table, and move timing and the
  rest answered them: 114. The last is a Falco back aerial's 8.40 that a Pikachu's Thunder Jolt
  fitted too, the jolt staled to 0.84 by the Pikachu's own phantom push; without it, 0.82.
- **Three of the 18 are the glass's point alone**, scored as hits because the glass rule refuses
  them: two on fighters held in a Captain Falcon's dive, beyond the stage's bottom — the rule
  refuses anyone in somebody's hands, and the game charges them anyway — which the captor stays
  credited for by the record the catch left; and one on a fighter in hitstun, which the projectile
  rule had credited wrongly and which is now left open. Nobody hit any of the three.

Not done: ~~the count replaces nothing in the glass rule, whose tests it would correct on those three
and the 23 above~~ *taken up since: "The glass rule takes the count's points", below*; and the stats
(`src/doublesConversionComputer.mjs` and the rest) still credit a hit with the point that landed
with it.

**The glass rule takes the count's points — shipped** (9 Oct 2026). `isMagnifyingGlassTick` decided
the glass from the point's shape and the fighter's place: exactly one point, no freeze, nobody
holding them, and the offscreen bit, a hundred units from the middle, a partner point sixty frames
away or nobody within twenty. The count knows the stage's camera bounds, which none of those does.

- **The population first** (`scripts/probe-glass-rule.mjs`, every replay; `.cache/glass-rule.txt`):
  the count and the rule agree on 29,983 points. The count alone calls 75 lone points the glass —
  the rule refusing them as held, frozen (a fresh freeze, or one running out, or the bit off), in a
  hit state on camera with the bit off, or beside another fighter — nearly all fighters just below
  the stage's bottom bound, recovering or tumbling with the camera still on them. On the 20 of them
  the attack-instance record can judge, it never moved for 19; the 20th moved the frame before,
  for the hit that froze the fighter. The rule alone calls 97 the glass, the count missing them —
  47 in the six tournament replays, most of the rest a charge a few frames off — and the record
  never moved for any of the 59 it can judge. Both detectors find points nobody dealt.
- **The rule** (`chargedAlone`, `src/magnifyingGlass.mjs`): a point alone on a frame the count
  charges is the glass, whatever the fighter is doing; the old tests stay beside it.
  `SDS_NO_GLASS_COUNT=1` turns it off.
- **Measured** as an experiment, every answer of both arms compared (`.cache/full-gl` against
  `.cache/full-gcd`): no error changes anywhere. Labelled 197,399 / 39, 96 open → **197,397 / 39,
  89 open**, flinchless 3,470 / 1, 24 open → **3,470 / 1, 14 open**, broken unchanged; replays
  1-600 92,226 / 23, 64 open → **61 open**; the older replays past 600, against `lastHitBy`,
  523,019 / 149, 382 open → 523,017 / 149, 358 open. Every one of the 48 answers that changed or
  left is one of the probe's points: 19 hits leave the scored populations as the glass, 17 open
  and 2 "right" — credits for a point nobody dealt, scored against a record carried over from an
  earlier hit, as the frozen fighter's points were above — and 29 elsewhere are now answered the
  glass. The 10 flinchless hits that leave all carried a valid `lastHitBy`, so the six flinchless
  hits nothing answers are still six. Of the ledger's 15 one-point "hits", the 12 on a charge are
  these, and the ledger goes from 160 to **143** ("What remains: the residue ledger", where the
  other five are named).

### The order these are worth doing

1. ~~**8a, the Sakurai constants.**~~ **Done** — 45 airborne, 44 grounded clamp, a
   threshold near 32 knockback, all measured from the corpus. `x150` could not be
   resolved by measurement, and the disc has since given it — 32.099998, a ramp 0.1
   wide — so a step was the honest model for the right reason. The gain is
   understanding rather than accuracy: expanding 361 to {44, 45, and 0 below the
   threshold} is barely narrower than what the probes already did, so no rule changed.
   *Since (29 Oct 2026; 2e, "A two-hit launch points the credited hitbox's way"): a rule reads the Sakurai angle, ramp
   included — the two-hit launch's tiebreak by direction, which fixed one error and moved eleven right answers to it
   over the older replays, nothing turned wrong or open.*
2. ~~**8c, the signed direction.**~~ **Done, and it cost an error.** The rule is real at
   99.78% and buys nothing as a veto; see 8c for the numbers and for why.
3. ~~**8b, the throw hitbox command.**~~ **Done** — extracted, confirmed 17 ways, and
   netted: 15 more right, one more wrong, 16 fewer open (8b).
4. **8d, grounded projection.** Two corrections since, both in 8d: it applies to a victim
   who **lands** mid-knockback rather than one hit while standing, and the clamp reads 8.3
   as a *velocity*, which at the 1-to-6 speeds this corpus sees almost never binds. So it
   does not account for the 0.17 cluster after all, and that cluster is back to
   unexplained. The projection itself is still worth modelling.
5. **8f's two flags.** Cheap, and they need netting rather than deriving.
   *Superseded (29 Oct 2026; 8f): neither flag is what its name says, and neither, as extracted, is a veto — the
   first is a bit the game does not read for its own hitbox, the second lets a box be made only on a fighter thrown.*
6. **8h, the state bit flags.** First read the bytes and check *defender in hitlag* against
   frames whose answer the percent already gives; only if it holds there, against the
   freeze rules' failures. Then the hitstun reading against the 0.17 cluster.

**Three of the five leads from this survey have now been measured, and two of the three
changed no rule.** That is not a bad rate for a survey — the Sakurai constants replaced
a wrong explanation with a right one, and the direction rule replaced "unrecoverable"
with 99.78% — but it is worth writing down that *finding the mechanic is the easy half*.
The reach cap, the damage ceiling and now the side veto were all correct about Melee and
all cost accuracy, for the same reason each time: a veto inside `launchFits` turns a
rule that is right 99-point-something percent of the time into a wrong answer on the
fraction it misses, against a chain that is already at 99.96%.

## 9. What the repository takes from other sources, and on what terms

Checked source by source on 29 Sep 2026, because the repository is headed for publication.
The standard it was checked against was first fair use — read the decomp, quote only what
an argument needs, take the values from the disc. **The user then set the standard on the
same day:** data the project acquires may be used, provided where it came from is recorded
with it, provenance being the part that matters most (`CLAUDE.md`, "Data sources"). The
table is read against that.

**The user restated it on 29 Oct 2026:** working from any source is fine — keeping its data or its files a while to
read from, in `.cache`, the scratchpad or a probe — so long as every source the project draws on is acknowledged as what
it was built on (`README.md`, "Sources and acknowledgements") and none is copied outright: what the repository commits is
its own code and its own reading of the game, the source cited, never a source's files or long passages of them. A
licence still decides what may be vendored at all. The two rows below that said "never stored" are read against that:
what they mean now is that nothing of those sources is committed.

| source | what the repository holds from it | terms | standing |
|---|---|---|---|
| the user's disc | `src/data/framedata-disc.json` (2.3 MB), built by `scripts/build-framedata-disc.mjs`; the `ftCommonData` constants, read by `scripts/read-ftcommondata.mjs` | Nintendo's game data, extracted first-hand | the project's authoritative source |
| slippi-js | `src/data/framedata.json` (1 MB), byte-for-byte | LGPL-3.0-or-later, as this repository | licensed; the header of `src/framedata.mjs` says why it is vendored |
| libmelee | `src/data/framedata-libmelee.json`, `src/data/framedata-libmelee-states.json` | LGPL-3.0 | licensed; recorded in each file |
| SSBWiki | `src/data/framedata-ssbwiki*.json`, `src/data/weights.json` | CC BY-SA | page and revision recorded per entry; what share-alike asks of these files has not been considered |
| FightCore | nothing | GPL-3.0 | used in `.cache` to check figures, as intended |
| the Slippi wiki (`project-slippi/slippi-wiki`) | nothing; facts about the replay format, cited with the commit they were read at (71c6a39, section 8h) | **no licence** (GitHub reports none) | read through `gh api` ~~, never stored,~~ (*nothing of it committed*, 29 Oct 2026) like the decomp (added 1 Oct 2026) |
| Slippi's recording code (`project-slippi/slippi-ssbm-asm`) | nothing; which fighter bytes the post-frame's five flag bytes are, cited with the commit read (fcf47f1, section 8h); and which fighter and item fields the replay's animation counter and an item's expiration timer are (3948055, 2d and 2e, 28-29 Oct 2026) | GPL-3.0 | read through `gh api` to check figures ~~, never stored,~~ (*none of its code committed*, 29 Oct 2026), as FightCore is used (added 2 Oct 2026) |
| the decomp | `src/data/move-ids.json` (26 KB) and `src/data/special-states.json` (21 KB), extracted mechanically at pinned commits by `scripts/extract-decomp-move-ids.mjs` and `scripts/extract-decomp-special-states.mjs`; elsewhere, function and field names and short quoted excerpts in comments and in this document | **no licence** (GitHub reports none) | both data files record the commit they were read at, so they meet the standard. (Against fair use they had been marked "scraping", open — settled by the user's standard) |
| the GameCube's format documentation (the homebrew and emulation community's: YAGCD among it) | nothing; the disc image's header and file table and the executable's DOL layout, which `scripts/lib/disc.mjs` and the other disc readers walk | public documentation; no one document is named as the source | acknowledged in `README.md`, "Sources and acknowledgements", at the user's agreement (30 Oct 2026); before that, `scripts/lib/disc.mjs` recorded no source for the layouts |

The two decomp files map action states to move ids and to subactions. Those tables are
static data in the decomp's C sources, which compile into the executable, so they should
also be readable first-hand from `main.dol` on the disc — the decomp supplying only where
each table is and how it is laid out, the way `read-ftcommondata.mjs` reads
`ftCommonData`. That is an expectation, not yet tried, and no longer required: it would
make the two tables first-hand rather than make them permissible.

Nine complete decomp source files that an earlier session had saved into `.cache/decomp`
were removed. They were gitignored and read by nothing tracked. *(Keeping such a working copy is fine under the user's
standard of 29 Oct 2026; committing one is not.)*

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
a run's 86 wrong labelled hits can be a different 86. The differ reports which hits are
wrong only in the baseline, only in the candidate, and which are wrong in both
but answered differently.

**Keep each arm's output, because the next run destroys it.** `measure.mjs` writes six
fixed-name files into the working directory — `instance-errors.json`,
`instance-open.json`, `instance-open-flinchless.json`, `instance-open-labelled.json`,
`instance-flinchless-diag.json` and `instance-unrecorded.json` — and every run overwrites
them; it has no output-directory option. And `diff-error-lists.mjs` nets the error lists
only: a right answer that becomes an open one is invisible to it, and finding it needs
both arms' `instance-open-labelled.json`. Copy each arm's six files aside, into
`.cache/<arm>/`, before starting the next. The `MOVE_DAMAGE_CEILING` arms in section 2e
lost the 1.15 arm's open list this way, and that arm had to be re-run before the hits
the ceiling moves could be listed.

Netting over the whole collection supersedes the two held-out sets, which were
the practice when a run cost a quarter of an hour; they remain useful as a
narrower read. What has not changed is that a change is netted from **full runs**
and never from a probe over an error list.
Measuring any other way has twice produced a confident and backwards
conclusion — see the comment at `victimInSomebodysHands` in
`src/resolveAttacker.mjs` for the one that cost a good change.
