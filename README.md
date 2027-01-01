# slippi-doubles-stats

**Use it in your browser: <https://costasford.github.io/slippi-doubles-stats/>**
— drop your Slippi replays (`.slp`) and read each game's stats, KOs and
punishes, or try its three sample games. Everything is computed on your own
computer; the replays are never uploaded.

Melee doubles stats from Slippi replays: who hit whom on every hit, and the
punishes, combos, KOs and damage built on that. Upstream `@slippi/slippi-js`
computes none of these for doubles (`getStats()` returns empty conversions and
combos for anything but exactly 2 players). Singles replays work too, with
slippi-js's own figures.

```
npm install
node cli.mjs path/to/replay.slp          # a readable summary
node cli.mjs path/to/folder --json       # every game's stats as JSON
```

**Contents:** [why upstream can't](#why-upstream-cant-do-this-today) ·
[what this does differently](#what-this-does-differently) ·
[validation](#validation) · [CLI](#cli) · [web page](#web-page) ·
[two kill figures](#two-kill-figures-and-why) · [setup](#setup) ·
[sources and acknowledgements](#sources-and-acknowledgements) ·
[license](#license)

The hard part is knowing who hit whom. The replay's `lastHitBy` field is
Melee's KO credit, not a record of hits: the game clears it when a grab
connects (`ftColl_80078754` in the decomp) and nothing that hits the held or
thrown player sets it again until the throw or release, so a pummel, or a
partner's attack on the player being held, lands with no attacker named. Where
it does name one it's right, so it's trusted as is; this project works out the
blanks from fields already in every replay, without touching the game or the
replay format.

**Status: an independent project.** Not affiliated with or endorsed by
Project Slippi. Found a wrong credit or a replay it cannot read? See
[CONTRIBUTING.md](CONTRIBUTING.md) -- and please never attach a replay to an
issue: it carries every player's name and connect code
([SECURITY.md](SECURITY.md) says what the page does with one). How the code
fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Why upstream can't do this today

`ConversionComputer`/`ComboComputer`/`StockComputer`/`InputComputer`/
`ActionsComputer` are all gated by `getSinglesPlayerPermutationsFromSettings`,
which returns `[]` for anything but 2 players. Critically, the conversion/
combo logic doesn't even read the raw `lastHitBy` field — in singles it just
assumes "the other player" caused any damage the opponent took, which is
trivially true with only one other player. That assumption breaks with 3+
players, hence the hard gate.

## What this does differently

- **`src/resolveAttacker.mjs`** — per-frame attacker resolution. Trust the
  raw `lastHitBy` when it's already valid; for exactly 2 players, fall back
  to the same "only one other player" elimination upstream uses. For 3+
  players, work the attacker out from evidence already in the replay,
  strongest first:
  - **The game's own record, where the replay has it** — Melee's stats code
    numbers every attack a fighter starts from one counter shared by all
    fighters (`ft_800895E0` in the decomp), and stamps the number of the
    attack that hit a fighter on them on every hit, a grab or a hit on a held
    player included (`pl_80038144`). From Slippi 3.16.0 the replay records it
    — each player's instance id and "instance hit by", and each item's
    instance, taken from its owner — so the fighter who carried the victim's
    instance-hit-by, or for an instance no fighter carried the owner of the
    item that did, is who hit them, even where `lastHitBy` is blank. Across
    the 1,203 replays in one collection recorded by 3.17
    to 3.19 it never once named a different player from a valid
    `lastHitBy` (about 206,000 hits), and it names the attacker for 98% of
    the broken ones. Older replays don't carry it; everything below is how
    those are resolved.
  - **Held and thrown victims** — pair the victim's grab/pummel/throw state
    against whoever is in the matching attacker state. Doubles allows two
    grabs at once, so ties are broken with recorded data: whose own
    `lastAttackLanded` just changed, where each candidate sits in their own
    character's pummel loop (`src/framedata.mjs`), and who is provably busy
    throwing somebody else. A partner striking a held victim outranks the
    player merely holding them. The exception is a grab release: when the
    holder is hit, the game lets go of the held player with a fixed hit of
    the holder's own — 6% or 2%, depending on who is holding — and credits
    the holder, and so does this. Nothing actually connects with the held
    player, so that hit comes with no hitlag, which is what tells it apart
    from an attack that catches both players; that one freezes them, and
    stays with whoever landed it. Whoever holds or throws a player freezes
    when somebody else's hit lands on them too, so a freeze can't tell the
    holder from the hitter; the damage can, exactly. Melee fixes a hitbox's
    damage when the hitbox is made — its whole-number damage times a stale
    factor from its owner's table of recently landed moves (`plstale.c` and
    `ft_80089118` in the decomp) — and halves it on a held player unless
    it's the holder's. With every player's table rebuilt from the replay
    (`src/staleMoves.mjs`), the one player who connected on that frame whose
    move comes out to exactly the damage taken is the attacker: a Pikachu's
    jab, staled nine times, deals a held player 2% × 0.55 × 0.5 = 0.55, which
    no pummel can. A projectile's owner doesn't freeze, so projectiles are
    read the same way — one that vanished near the victim, or is still
    beside them, dealing its Melee page's damage (a laser's 3%, 2% fired from
    a throw, a needle's 3%) times its owner's stale factor when it appeared,
    halved on a held or thrown player whoever owns it. One that hits on the
    frame it's fired never shows in the replay, so its shooter, mid-shot and
    facing the victim, counts instead.
  - **Throws** — a throw's damage lands on the frame it lets go, when the
    thrown player is already in a damage animation, so the pairing is read a
    frame earlier. A thrown player caught by somebody else's attack
    mid-throw freezes in hitlag and a release doesn't, which keeps those
    apart. Where a throw swings a hitbox of its own as it lets go
    (Jigglypuff's forward throw), the thrower freezes along with the thrown
    player: a hitbox that connects freezes its owner as well as its victim,
    and the replay records both. And a thrown fighter is itself a hitbox,
    owned by the thrower — whoever they're flung into is hit, and the game
    credits the thrower — from the very frame they're let go, when the
    thrown player freezes with whatever they hit while taking no more than
    the throw's own release damage.
  - **Move timing** — is someone on a real active frame of their current
    move, within reach, with a move whose hitbox damage fits the damage
    taken? Staling takes at most 45% off a move (the decomp's stale-move
    queue of nine, its slots as the replays show them), so
    a hit below 55% of the move's weakest hitbox isn't that move's; a hit on
    a held or thrown player from anyone but the holder is halved again, as
    the replays show. Frame data comes from slippi-js, with getup and ledge
    attacks filled in from SSBWiki and libmelee, and SSBWiki's windows used
    wherever real hits show the vendored ones wrong — Samus's aerials, Rest
    on frame 1, Firefox in flight. Each special move is matched to its
    animation through the character's own motion-state table in Melee's
    decomp, and states that play an ordinary attack's animation — Peach's
    float aerials — read that attack's data. Several doubles situations are
    handled explicitly. An attacker hit on the very frame they connected is
    recorded already in hitstun, so their attack never shows on an active
    frame; looking one frame past their last pre-hit state finds it — but a
    player already in hitstun from an earlier hit has lost their attack. A
    swing that already hit the victim, with no chance at a new hitbox
    since, is ruled out, because a hitbox hits a given player once per
    activation. And when the victim froze, a candidate who didn't freeze
    with them didn't land it — a hitbox that connects freezes its owner too
    — except a thrower on the frame a throw lets go, which freezes nobody on
    the throwing side. When two players still qualify, the one whose own
    hitbox connected — frozen on that frame without being hit — wins, then
    the one whose `lastAttackLanded` just flipped, over the one merely
    standing closer; and a closer player who connected with nothing doesn't
    outrank one frozen by a hit of their own.
  - **Phantom hits** — a hitbox that only just reaches a hurtbox deals half
    damage (ftColl_80076ED8 in the decomp), freezes only the fighter it
    hits, and holds that damage back until their freeze runs out, as the
    replays show. So the damage lands on a frame no hitbox touched, a whole
    freeze after the attack; it's read on the frame the freeze began
    instead, with the damage doubled back.
  - **Items and projectiles** — an owned projectile that vanished on the
    victim, as long as the hit is no bigger than that projectile deals: a
    laser's 3%, a fireball's 6%, a Stitch Face turnip's 30% plus what its
    throw adds, each from SSBWiki's Melee pages, with half as much again for
    a projectile a reflector sent back.
    A Sheik needle switching into its "just hit" state right beside the
    victim (a needle that connects bounces off rather than vanishing), and
    other projectiles that record their hit without vanishing: a turnip
    bouncing off, Fox's and Falco's Illusion afterimages, Sheik's Vanish
    going off, a Samus missile or bomb exploding, Young Link's boomerang
    turning back. The lasers Fox and Falco fire at the player they've just
    thrown go to the thrower. And, for a needle-sized hit, a shot still in
    flight within reach on the side its owner is facing. A needle that
    missed and stuck in the stage can't hit anyone, so stuck needles are
    ignored. Team attack is always on in doubles, so a teammate's laser
    counts.
  - **Trades**, and a few special moves gated on their own frame data
    (Fox/Falco's Shine, Mario's Cape).
  - **The attacker's freeze**, asked last: the one player within reach
    whose own hitbox connected on that frame. It stands aside when their
    freeze could be something else — a player hit mid-attack on the same
    frame (a trade), a clank, a shield that froze, another player's
    projectile beside the victim — or when they froze for less time than
    the victim by more than an electric hit allows, since an attacker
    freezes as long as the victim of their hit.

  If nothing is decisive, the hit is left **genuinely unresolved** (`null`)
  rather than guessed — forcing an attribution there would be wrong often
  enough to matter, since the same sentinel value is also the *correct*
  value for real non-player damage. Every rule, and its place in that order,
  was measured against held-out labelled hits before it shipped (see
  *Held-out accuracy* below).
- **`src/framedata.mjs`** / **`src/data/framedata.json`** — vendored copy of
  `@slippi/slippi-js`'s own per-character move animation data (see the
  license note at the top of `framedata.mjs` for why it's copied in rather
  than imported at runtime). Which animation each special state plays comes
  from the character's motion-state table in the Melee decomp
  (github.com/doldecomp/melee), read into **`src/data/special-states.json`**
  at a pinned commit by `scripts/extract-decomp-special-states.mjs`; the
  fixed state-to-animation offset used before put 746 of the cast's special
  states on the wrong animation. Where real hits show the vendored hit
  windows wrong, SSBWiki's are used instead:
  **`src/data/framedata-ssbwiki-moves.json`** holds every character's
  aerials, tilts, smashes and dash attack from SSBWiki's per-move pages,
  read by `scripts/fetch-ssbwiki-standard-moves.mjs` with each page's
  revision, and `framedata.mjs` lists the moves whose real hits side with
  the wiki — checked on replays outside both scored slices — along with the
  specials the vendored data mistimes or lacks (Rest, the Cape, Firefox),
  each with its source. SSBWiki also supplies the landing hitboxes a few
  aerials swing on the first frames of their landing lag — Pikachu's back
  aerial lands a 4% hit there — in
  **`src/data/framedata-ssbwiki-landing.json`**, read by
  `scripts/fetch-ssbwiki-landing-hitboxes.mjs`. The floor and edge attacks
  that data lacks are filled in from two sources, SSBWiki first.
  **`src/data/framedata-ssbwiki.json`**
  holds SSBWiki's per-move Melee pages, plus the damage each character's
  page lists in its moveset table, read by
  `scripts/fetch-ssbwiki-getup-ledge.mjs` with the page revision recorded
  for every entry. **`src/data/framedata-libmelee.json`** covers the 52
  moves the wiki has no page for — all of Sheik's, for one — from libmelee's
  frame-by-frame recording of the running game, extracted at a pinned
  commit by `scripts/extract-libmelee-getup-ledge.mjs`. Where the game's own
  replays show a moveset table undercounts a move (Samus's back floor attack
  deals 8% on its first hit, not 6%), `framedata.mjs` records the measured
  damage and the replays it was measured on. The vendored file itself is
  untouched.
- **`src/staleMoves.mjs`** / **`src/data/move-ids.json`** — Melee's
  stale-move table, rebuilt for every player from the replay: a push for each
  attack that lands, once per attack, keyed by the move id each action state
  carries in the decomp's motion-state tables (read, with the states named as
  loops, by `scripts/extract-decomp-move-ids.mjs`), so the exact damage any
  hitbox would deal on any frame can be worked out.
  `scripts/probe-stale-damage.mjs` checks it against replays that name every
  attacker: over 140 games recorded by Slippi 3.19, a hit's damage divided by
  the rebuilt table's stale factor came out a whole hitbox damage for 98.0%
  of hits, against 52.0% with staling ignored.
- **`src/doublesConversionComputer.mjs`**, **`doublesComboComputer.mjs`** —
  vendored + restructured copies of upstream's computers: one state slot per
  *victim* instead of per fixed (attacker, victim) pair, with the attacker
  resolved per hit instead of baked into a permutation. This is what lets a
  conversion started by one player and finished by their teammate track
  correctly.
- **`src/doublesSimpleComputers.mjs`** — `StockComputer`/`InputComputer` are
  purely per-player internally (verified by reading their source) and just
  needed the permutation gate lifted; all three are now walked player by
  player, over each player's own frames, since upstream's read every port off
  every frame without checking it is there. `ActionsComputer` needs *an*
  opponent position for one sub-stat, tech-in versus tech-away, and picks the
  nearest player on the other team who is on the frame. It used to pick the
  next player in port order, which over 40 replays was the teching player's
  own teammate 30% of the time; choosing by distance and team changes 31% of
  the directional tech calls.
- **`src/doublesOverall.mjs`** — fixes a real upstream gap: `conversionCount`
  (the denominator for `damagePerOpening` and `successfulConversions`) counts
  *any* conversion where you weren't the victim, including ones your own
  teammate did — inflating the ratio in doubles. Filtered to real opponents
  only, the same team-aware list the sibling ratios already use.

## Validation

**Where it stands, 14 December 2026.** Every hit this project can score is
answered, and answered right. Run as one arm by `scripts/every-set.mjs` on
the code committed 14 December 2026, with the resolver blinded to the record it is
scored against (every figure below is right of all scored, none wrong and none
left open):

| set | labelled hits | broken hits | flinchless hits |
|---|---|---|---|
| the 1,203 replays that carry the game's attack record | 197,525 | 7,171 | 3,485 |
| a second collection of 297 such replays | 50,374 | 1,802 | 749 |
| the 4,154 older replays, against a record regenerated by Slippi's playback build | 629,985 | 25,527 | 9,287 |
| the 4,159 older replays, against `lastHitBy` | 631,719 | no truth to score | 4,584 (and 952 on a thrown victim) |
| 251 teams games of November 2026 (held out until 5 December) | 41,131 | 1,668 | 512 |
| 57 teams games of 1-4 December 2026 (held out until 8 December) | 9,323 | 363 | 120 |
| 134 teams games of 5-12 December 2026 (held out until 14 December) | 21,862 | 1,043 | 290 |

The first four rows are the same as on 27 November. Eleven builds since changed
answers on them, but none changed a total. What each figure scores, and the
kinds scored apart from them, is in `OUTSTANDING.md`, "Where it stands".

**Held out, then read.** The last three rows were games no rule had been built
on when they were first measured. That first measurement is the project's best
figure for games it has never seen:

- November: 43,359 of 43,364 scored hits right, 2 wrong and 3 left open
  (99.99%).
- December: 9,833 of 9,835 right, 2 wrong. Both errors were one frame where two
  thrown bodies met.
- December's second week: 23,222 of 23,223 right, 1 wrong. The error was a
  Screw Attack's tip credited to a Sheik's needle that had already bounced off
  somebody and could no longer hit.

That was the rules alone, with the record hidden. A replay recorded by Slippi
3.16 or later carries the game's own record, which the page reads first, and
on those all five of November's misses and all three of December's are answered
right. Each was read and built the day it was measured, so all three sets are now
in-sample like the rest (`OUTSTANDING.md`, 7a, "A held-out set: the November
replays — measured", "A second held-out set: the December replays —
measured, its two errors built" and "A third held-out set: the December
replays of 5-12 Dec 2026"). The other "held-out" figures further down
are a record of how the rules got here, each as it was measured on its date. The stats on top of
attribution were graded on the three held-out sets on 15 December 2026, against the same record:
every KO names the right move, and 6 of the 65,655 punish entries named the wrong one. Four were read and
built, among them a powershield's reflection and a thrown turnip told from a pummel by the launch, and
the other two built since: an Ice Climbers' pummel and jab on one held fighter, credited as the game credits them, by
the larger knockback (the pummel's is a set figure), and a Rest's half landing after a catch had overwritten the game's
record, credited to the Rest's Jigglypuff at the owner's word (`OUTSTANDING.md`, 7a, "The held-out sets' stats
side, graded — four readings built", "A Rest's half under a catch credited to its tipper — built" and "A held
fighter's credit by the larger knockback — built"). The stats around attribution were rechecked the
same day, the way the page computes them: "Every other number", in the history below.

**Ground truth match** — `slp/doubles.slp` (upstream's own doubles test
fixture, pulled from the `slippi-js` repo) contains 6 frames independently
hand-verified, frame by frame, in the author's notes that began this project
(not published). This tool resolves all 6 to the identical
attacker, at the exact frame, matching the exact percent deltas:

```
npm run verify-ground-truth
```

**Zero regression on singles** — checked against 3 real singles replays from
slippi-js's own test suite (`sheik_vs_ics_yoshis.slp`, plus the `pummel.slp` /
`throwGrab.slp` fixtures — the exact held-state categories this bug affects),
diffing every stat against upstream's own official `game.getStats()`. All
three match exactly: conversion count, combo count, stock count, per-player
kill count, and total damage dealt.

```
npm run regression-test
```

<details>
<summary><b>How the figures got here</b>: the dated validation history, each figure as it was measured on its date</summary>

**Held-out accuracy** — the important one. Resolving a lot of hits is
easy; resolving them *correctly* is the whole point, and "it produced an
answer" is not evidence the answer is right. Most damage frames carry a
valid raw `lastHitBy` — the game itself saying who landed the hit — so
those are labelled examples. `scripts/validate-precision.mjs` masks that
field on each one in turn, asks the resolver to work the attacker out from
everything else, and compares its answer against the truth it never saw:

```
node scripts/validate-precision.mjs D:\Slippi\doubles --limit 400
```

Across the first 600 replays of one real doubles collection (92,934
labelled hits), the resolver's own answers are right **99.95%** of the time
— 91,912 correct, 42 wrong. With the game's answer hidden it declines
1.1% of those hits rather than guess. In normal use they carry a valid
`lastHitBy` and never reach the fallbacks at all.

The attacker-side signature — reading what the candidate's own move did on
the frame, where the victim's record is blank — is the rule that answers
hardest and is wrong most: 280 of these hits at 94.3%, carrying 16 of the 42
wrong answers. Without it those hits are not right, they are declined. Whether
that is the right exchange is a judgement about what the tool is for, and it
is made deliberately here: a wrong answer that can be found and understood is
worth more than a blank that cannot.

Three of its commonest mistakes have since been taken off it. A thrown
fighter's body freezes on contact without taking damage, which is the exact
signature of having connected, so the rule credited the body rather than the
thrower — and it kept doing so long after the throw state ended, through the
rest of the flight. The magnifying glass charges a point a second to anyone
who leaves the camera and names no attacker at all, and the resolver had never
been told, so it went looking for one. Together those were 25 of the 76 wrong
answers the first 600 replays used to hold.

The figure that matters more is the one on replays no change was developed
against. Changes are built and tuned on the first 200 replays, widened to
the first 400 when a case needs more examples, and replays 401–600 are held
out (`scripts/diff-variants.mjs --from 400 --limit 600` runs them on their
own); data drawn from the replays themselves comes only from replays past
600. There the resolver scores **99.96%** (30,704 right, 13 wrong), declining
1.0%. A change is
only kept if it holds up there as well. The needle round cut errors by 14%
on those unseen replays, against 8% on the ones it was developed on — the
difference between a real mechanism and a rule fitted to its own evidence.
The getup and ledge data then answered 86 more unseen hits without adding a
wrong one, and the grab release rule cut wrong answers by 9% on both sets of
replays (121 to 110 unseen, 280 to 254 in development) without breaking a
single right answer. Reading special moves through the decomp's tables, and
crediting throws and thrown fighters to the thrower, then cut wrong answers
by another 26% on the unseen replays (110 to 81) and 28% in development
(254 to 183), while answering over 6,000 more hits. Reading each hit's
freezes came next — a hitbox that connects freezes its owner as well as the
fighter it hits, and the replays record both — which halved the share of
hits left open, to under 6%, and cut wrong answers again, to 77 unseen and
169 in development. Three changes then halved them once more, to 41 unseen
and 83 in development: phantom hits (half damage that Melee holds back
until the victim's freeze runs out), a staling floor that credits a move
only with damage it could deal, and tighter move timing. No right answer
turned wrong on either set; one hit nothing had answered before went to the
wrong player. Reading more of the projectiles then answered nearly a
thousand more hits and cut wrong answers again, to 23 unseen and 64 in
development: a projectile is credited with no more damage than it deals,
and turnips, the Illusion afterimages, Sheik's Vanish, Samus's missiles and
bombs, Young Link's boomerang and the lasers Fox and Falco fire after a
throw are read from their own records of a hit. Reading how far each move
reaches came next. Move timing, phantom hits and the freeze rule had only
ever looked for an attacker within 30 units of the victim, and a Marth
forward smash lands from 42: `scripts/probe-move-reach.mjs` measures, on
replays past 600, how far apart attacker and victim were on every hit that
connected cleanly, and each move now reaches as far as its third farthest
such hit (`src/data/move-reach.json`), so a single stray can't stretch it.
With a thrown fighter's body credited to the thrower even when the victim's
own attack hits it on that frame, that answered close to a thousand more
hits and cut wrong answers to 20 unseen and 51 in development. No right
answer turned wrong; five are left open instead, each with a second player
in reach frozen on the same frame. Reading what a freeze says about who
landed a hit then took wrong answers to 19 unseen and 46 in development:
two attacks that clank freeze each fighter by its own move's damage (the
decomp's clank handler), so of the two, the one whose attack also caught a
bystander is the one frozen exactly as long as that bystander; a pummel,
which does hit bystanders, is only a suspect for its 3% (every character's
"(SSBM)/Pummel" page); and a thrown fighter's body stands aside only for a
real trade partner of the victim. Again no right answer turned wrong.
Counting a move whose clean and late hitboxes run back to back as one
swing, for the 76 moves the replays show never hitting a player twice in
one (`src/data/spent-span-moves.json`; 19 since 20 Nov 2026, the rest's windows since merged into one, read as
one hitbox without the list), then took development's wrong
answers to 41, with the unseen replays' at 19 and nothing broken.
Telling a held player's hits apart from whoever holds them — built where the
game's own record could measure it, below — then took development's to 39,
again with nothing broken, and left the unseen replays untouched. Reading
each hit's exact damage off the rebuilt stale-move tables then took the
unseen replays' wrong answers to 17, with development's still at 39 and
nothing broken. Exact damage then took over the hits the rules had declined
outright: a player Donkey Kong is carrying, a phantom hit read from the frame
its freeze began, and a last pass over whatever nothing else answered, where
one player's move or projectile fits the damage exactly, the victim froze on
the frame, and the move's own hitboxes were out. That answered 1,638 hits
across the 600 replays — 445, 587 and 606 by slice, the last of those unseen —
without a single wrong answer or a right one lost, taking the share declined
from 3.3% to 1.4%. Then the moves the frame data had never had at all. A move
that plays a character's own animation is found by the animation the decomp
names for its action state, and for some of those states there is nothing
there: Peach's forward smash is three of them — a golf club, a frying pan and
a tennis racket, whichever the game picks — so move timing had never seen her
forward smash, and nor had it seen her parasol, Link's and Young Link's second
forward smash swing, or the three grab aerials. Each one's damage comes from
its character's Melee page and its frames from libmelee's recording of the
running game, and the replays agree with both: her parasol hits on counters
10-15, where libmelee has it out for 10-15, for the 3% her page lists. Donkey
Kong's cargo throws went in on damage alone — the player he carries is thrown
by states of his own, and the throw deals its 8%, 7% or 6% as it lets go, with
no hitbox and no freeze, so nothing in the rules had ever been able to speak
for one. Over 400 replays outside every scored slice, 80 of those hits had
been left open and 4 given to the wrong player; all 84 are now right. Together
they answered 13 more hits over the 600 replays, 9 of them unseen, and
75 more on the games the game's own record can measure, taking two wrong
answers with them and adding none. Asking that check before move timing rather
than after it — a move or a projectile fitting the damage exactly is better
evidence than timing and reach, and where two players fit it stands aside and
the rules below still answer — then took 35 more hits right over the 600
replays, 11 of them unseen, without breaking one or leaving one open that had
been answered. Most had been move timing's own; the rest the projectile,
thrown, trade and Shine rules'. On the replays the game's own record can
score, wrong answers fell from 52 to 27 over the 497 it was built on and
from 93 to 58 over the 700 held out.

**The hits it exists for** — labelled hits can only measure the resolver
where the game already had the answer. Replays recorded by Slippi 3.16.0 or
later carry the game's own attack record, which names the attacker on the
broken hits too, so `scripts/validate-instance-truth.mjs` takes it as the
truth, hides both it and `lastHitBy` from the resolver, and scores the rules
on labelled and broken hits apart:

```
node scripts/validate-instance-truth.mjs D:\Slippi\doubles --from 2100 --limit 2800
```

Over 700 online games recorded by Slippi 3.18 and 3.19 in 2025 and 2026,
held out when this was measured and read since (above) — years after the replays the rules were built on — the rules are
right on **99.95%** of labelled hits (114,623 correct, 61 wrong), in line
with the older replays. On the broken hits — the ones the tool exists for,
where the replay names nobody — they answer every single one and score
**99.95%** (3,807 correct, 2 wrong); on flinchless hits, **99.95%** (2,042
correct, 1 wrong), leaving 39 of 2,082 unanswered. Over a second held-out set,
the 300 games of replays 1700-1999, the broken hits are **1,628 of 1,628** --
every hit the game failed to label, answered, and answered right.

One of the two broken hits still wrong is the game's own bookkeeping rather
than a rules error: a throw releasing after its thrower was grabbed, with the
release's damage stamped on the grab (see scripts/validate-instance-truth.mjs).

Replays 1-600 carry no attack-instance record at all, so there the rules answer
every broken hit on their own evidence: 2,597 of them, none left open, with
92,080 labelled hits right and 36 wrong.

Those are not the figures this section used to carry, and what changed is
what the harness looks at rather than how well the rules do. It skipped any
frame where a port was missing, and a port is missing for as long as its
player is dead; and it stopped at the same damage-state test the conversion
computer used, so a hit on a player in mid-throw was not a hit it scored.
Over 150 of these games it saw 23,377 hits and passed over 1,353 more for a
missing port, 472 for a thrown victim and 621 flinchless ones — a tenth of
the game, never measured. The broken figure is the one that moves, and
almost all of the move is the throws: of the broken hits in those games, 442
were ones it already saw, 73 were behind a missing port, and 414 were on a
thrown victim, because a throw wipes `lastHitBy` and leaves the hit broken
by definition. They are also the hardest hits in the game to attribute — 24
of the 25 wrong answers are a held or thrown victim credited to whoever had
hold of them — so the score on them is a real score on a harder population,
not a regression on the old one. Every projectile a character's Melee page gives a figure
for is now read by damage: Sheik's chain, Peach's parasol, Samus's Grappling
Beam, Ness's PK Fire, PK Thunder and yo-yo, Dr. Mario's sheet, Link's bomb and
Game & Watch's parachute went in together, on the damages 700 replays measure
for each, and answered 21 more hits on the tuning games, 6 held out and 3 over
the older replays without a wrong answer among them. Peach's turnips are still
out: their damage runs with the speed they are thrown at, so there is no
figure to fit. The damage check then moved above the item rules as well as
above move timing, since where an item rule is wrong the true attacker is
almost always swinging at the victim while the player it credits stands 40 to
130 units away. That is the first change here that isn't free: it took wrong
answers from 27 to 23 over the tuning games and from 58 to 51 over the
held-out ones, and over replays 1-600 it put 5 right and 3 wrong. All three
are the same hit shape — an item vanished beside the victim without being what
hit them, and the damage suited somebody else — and four ways of standing
aside for them were tried and measured; the one that survived rules an item in
where what the victim lost falls inside what that item can deal, which is how
a Samus's charge shot stopped going to a Sheik's needles.

That first measure of the hits this tool exists for
had come in at 97.18% (52 wrong), and most of the gap was hits on a player
being held: a needle or a laser that vanished on them, credited to whoever
held them, and real pummels credited to a bystander mid-swing beside them.
So a held player's hit is now read from a projectile's own record of it
first, and a pummel is known by its hit frame, the freeze it leaves on the
pummeler and its 3%. Built on the other 497 games in the collection that
carry the record, the two took the broken hits' wrong answers there from 49
to 13 without adding one; on the held-out games, from 52 to 19, turning one
right answer wrong — a Fox's shine on a Ganondorf held by a Pikachu, which
froze with him on its own pummel's hit frame. Reading each hit's exact
damage then took them from 13 to 4 on the 497 games — the 4 left were
projectiles, whose owner doesn't freeze — and from 19 to 16 on the held-out
games, with no new wrong answer on either. Reading projectiles' exact damage
too took them to 1 on the 497 games and to 8 on the held-out ones, again
with none new: nearly all a needle or a laser of 1.1% to 1.5% on a held
player, credited to the holder. The same technique then took over the broken
hits the rules had declined outright, and none are left on the games it was
built on: 1,423 of 1,423 answered on one set of 700 and 301 of 301 on the
other, where 5 had stayed open. On the held-out games 1,845 of 1,846 are
answered, with the broken hits' score unmoved at 99.57% and no new wrong
answer, and 1,902 more labelled hits answered for one new wrong one — a 3%
hit from Peach's parasol, a move the vendored frame data had no entry for,
which only a Sheik's needle in flight fit exactly. Filling that gap, above,
put it right: hers is now one of the moves the rules can see. Six in-person games
recorded on a Wii score 100% on both throughout. On those replays the rules
don't have to guess — the game's record answers — but on every older replay
they're all there is, which is what the next rules are measured against.

Totals can hide what a change actually does: fixing 116 hits while breaking
35 nets the same as fixing 81 and breaking none. `scripts/diff-variants.mjs`
resolves every labelled hit under two settings and lists each one that
flipped. It can load one side from a copy of the last commit, which is how
a change to the frame data gets diffed.

This has repeatedly changed the design rather than just decorating it. A
hitlag-based rule that fired confidently scored **11.8%** and was deleted
outright. A Shine rule keyed on state and distance alone scored 56.5% on
unseen replays until it was gated on the move's own frame data. A rule
excluding swings that had already hit the victim was rebuilt three times,
from a version that cost 221 correct attributions on the development set
to one that costs none. SSBWiki's getup and ledge attack windows went in
only after checking them against 589 real hits, every one of which landed
inside the wiki's window; libmelee's windows for the moves the wiki has no
page for went through the same check on 180 more, and the two sources agree
on 50 of the 51 moves both have. Any new rule should be justified this way
before it ships.

**Every other number, against the game's own record** — attribution is the
hard part, so it got the attention, and the blocks around it went a long time
without anyone checking them. Four of them now have an audit apiece, each
reading the answer straight off the raw frames rather than off a plausible
story, and each of them found something.

```
node scripts/check-stocks.mjs D:\Slippi\doubles --limit 400
node scripts/check-inputs.mjs D:\Slippi\doubles --limit 200
node scripts/check-actions.mjs D:\Slippi\doubles --limit 200
node scripts/check-combos.mjs D:\Slippi\doubles --limit 30
node scripts/check-openings.mjs D:\Slippi\doubles --limit 200
node scripts/check-kill-credit.mjs D:\Slippi\doubles --limit 900
node scripts/check-damage-totals.mjs D:\Slippi\doubles
```

Each computes the stats the way the page and the CLI do, the post-frame
flags and a rollback's final item copies passed, since 27 November 2026;
`--bare` gives the call every run before that day made, and on that day the
two gave the same figures, line for line, on every check (at 9d7b00d, the
lines the day's two new scorings added aside, which only the run after them
printed).

- **`stocks`** — every death, its frame, the percent it happened at and the
  animation it happened in, against the frames themselves. Over 400 games:
  4,747 deaths of 4,747, 831 stocks still open of 831, and the right count,
  frame, percent and animation on every one, with nothing to report in any
  game. It used to miss one death in six.
- **Input counts** — recounted off the raw frames under upstream's own
  definition. 800 of 800 players over 200 games, 774,907 inputs of 774,907.
  They used to be 8.9% short.
- **Action counts** — every attack recounted the same way. 800 of 800 players
  over 200 games, 51,071 attacks of 51,071. They used to be 5.4% short.
- **Combos and conversions** — where a punish starts and ends is a judgement,
  and there is nothing to check a judgement against. What can be checked is
  that the judgement loses nothing and invents nothing, and over 30 games it
  now does neither: 4,716 of 4,716 hits inside exactly one combo and exactly
  one conversion, 120 of 120 players whose moves count every hit the game
  gave them and carry every point of it, 2,777 of 2,777 combos starting on
  the percent the game had the victim at, 2,770 of 2,770 whose moves add up
  to the percent they span, and the `resolution` block accounting for every
  hit in every game.

Rechecked on 27 November 2026 at 9d7b00d's code (its `src/` one guard short
of 435d9c4's), and on the 297 games of a second collection: every figure
above stands, and the second collection's are 3,697 of 3,697 deaths,
1,264,517 of 1,264,517 inputs, every action count on 1,188 of 1,188 players
(82,171 attacks), and every combo figure exact over 52,651 hits. Since a
throw's release into a knockdown counts in its punish (below, under
flinchless hits), the combo check counts it as a hit too, every figure still
exact: 4,717 hits over the 30 games and 52,688 over the second collection,
52,689 since a command throw's release counts too. The openings check finds every punish called a trade really a
trade, 436 of 436 and 710 of 710. Two of the combo check's own tests had gone
wrong in the meantime, not the stats: hits the resolver answers as nobody's —
the magnifying glass's point on a fighter already in a damage state — count
as neither resolved nor unresolved in the `resolution` block, which the check
expected them to (13 of the 30 games passed until it counted them apart), and
a glass point charged on the frame a hit lands, which the hit's move rightly
leaves out, it had counted as the hit's (`OUTSTANDING.md` 7a, "The stats
checks re-run the way the page runs them, and three yardsticks mended").

Three of those four were wrong for the same reason, and it is the reason most
things in this project have been wrong: a definition that is correct for two
players and breaks with a third.

- Upstream's stock, input and action computers read every port off the frame
  they are handed, and off the one before it, without checking it is there —
  safe in singles, where it always is. In doubles a port is absent for as long
  as its player is dead, so they could only be handed the frames where all
  four were present, and they stopped counting for everybody every time
  anybody died: 15.4% of deaths, 8.9% of inputs and 5.4% of attacks, with
  `inputsPerMinute` dividing by the whole game regardless. Each player is now
  walked over their own frames.
- A fall in a player's stock count is not a death. In teams a player out of
  stocks can be handed one by their partner, and it is the partner's count
  that falls. Over 120 replays the count falls 1,501 times for 1,433 deaths —
  one fall in twenty-two is a stock changing hands, and 61 of those 120 games
  have at least one. Where the dying player is the one handed a stock the fall
  also comes as much as 131 frames after the death it stands for. A death is
  the victim entering a dying action state, which is what `ft_0D31.c` puts a
  KO'd fighter into. Re-checked against the game's own KO credit on the new
  definition, `koCount` matches it on 604 of 604 KOs over 60 games and on
  every one of the 240 per-player totals — the earlier check of that figure
  read stock falls on both sides, so it would have agreed even if both were
  wrong. *(That re-check had the same fault, found on 24 September 2026
  (7e5f5e3): its reference ran the stats' own backward scan for the last
  attacker, so the two agreed by sharing a method. Read the game's way, one
  slot at the death, it gave 587 KOs where `koCount` gave 597, the ten being
  deaths whose slot is blank, where `koCount` credits the last hit on
  purpose. Today's figures are under "Two kill figures", below.)*

Two kinds of damage turned out not to belong in a punish at all, and finding
out what they were is what closed the gap between a victim's percent and the
moves against them.

- **The magnifying glass** (`src/magnifyingGlass.mjs`) — a fighter who leaves
  the camera is charged a point of damage a second for staying away. It is the
  only damage in the game with no attacker behind it. Three conditions pick it
  out: the percent rose by exactly one, there is no hitlag, and the victim is
  in none of the states being hit puts them in — except tumbling, which is
  not being hit. Over 40 replays that is 215 frames, all but one airborne and
  207 of them more than a hundred units from the middle of the stage, and
  every tick following another in the same spell comes exactly 60 frames after
  it, 45 of 45.

  The tumbling exception was measured in, and it is the commonest case there
  is: `DAMAGE_FALL` is where a fighter sits for as long as it takes them to
  fly off the screen, which is exactly where the glass finds them, and
  slippi-js counts that state as damaged. Excluding it refused a player at
  149.77% sent to (199.6, 118.2) taking their point on the way out. Allowing
  it cut wrong answers on replays 401-600 from 22 to 17 and cost one right
  answer, which is the risk this condition guards against, materialising once:
  hitlag is not proof of a hit — one damage frame in seven that the game names
  an attacker for carries none — so a test with no condition at all would take
  real hits off real attackers to catch these.

  In doubles the resolver now declines these frames outright rather than
  naming somebody for damage nobody dealt; in singles it does not, because
  upstream credits that damage to whoever `lastHitBy` still names and singles
  output has to match upstream exactly. It is reported in the `resolution`
  block either way, so the gap it leaves has a name.
- **Flinchless hits** (`src/doublesFlinchless.mjs`) — Fox's blaster puts
  nobody in hitstun by design, so a player lasered at neutral takes the damage
  while standing, walking or mid-aerial, in no damage state, and every
  computer in the chain looked straight past it. That is 1.25% of all damage
  dealt, about seven hits a game *(a figure of 19 September 2026 with no
  source given; on 27 November the combo check counted 3.9 a game over its
  30 games and the instance harness 2.9 over the 1,203 recorded games)*, and
  unlike the magnifying glass it belongs to somebody. It is collected on its
  own rather than folded into conversions, because a laser is not an opening
  and does not extend a punish. One kind of hit the same gate caught is not of
  that sort and is counted in its punish since 27 November 2026, at the
  owner's word: a throw letting its victim go straight into a state no hit
  puts them in, nearly always lying down or teching, mostly off a down throw,
  the victim out of control throughout. There are 385 over every doubles game
  here, 159 of them in the 1,500 recorded games, each inside an open punish of
  its victim; most of those punishes already listed the throw from its earlier
  hits and were short only the release's hit and damage, and a few listed no
  entry for it at all. Since the next day a command throw's release counts the
  same way: a Captain Falcon's or Ganondorf's dive letting its victim go into
  a wall bounce or a wall tech, or a Mewtwo's side special into a fall (26
  over every doubles game), each opening an entry of its own under the
  holder's special. Scored against the game's own attack-instance record,
  with both that record and `lastHitBy` hidden from the resolver, the record
  names an attacker on all 111 flinchless hits of one slice and the rules answer 108 and get 108 right, with no new rule needed.

**Real-world coverage** — run against every real doubles replay in one
user's own collection (5,362 files, `scripts/batch-test-real-replays.mjs`;
the figures as swept on 19 September 2026):
zero crashes, zero unparseable files, and 869,122 of 869,153 damage frames
resolved to a real attacker — every one but 31 in the whole collection, with
no file under 90%. That count of damage frames is 78,630 higher than the same
sweep before the frames where somebody is respawning were kept, which is the
tenth of the game that had been going unseen. Swept again after the audit
above, on all 5,362 files, it comes out at the same 869,122 of 869,153 with
no crash and nothing unparseable — flinchless hits are carried by their own
block and the magnifying glass by the resolution block, so neither moves this
figure and it stays comparable with the sweeps before them. *(Since 27
November 2026 a throw's release into a knockdown or a tech is a punish hit,
above, and so counts here as resolved: 385 more damage frames over every
doubles game, none newly unresolved, and 26 more since a command throw's
counts too; the sweep's figures above predate both.)* The file that once fell to 32.8% traced to a specific gap
(missing item-thrown-projectile attribution) rather than a flaw in the core
approach, and is now fully resolved; ongoing
refinement is tracked by re-running `scripts/diagnose-unresolved-sample.mjs`
against real data and fixing what it finds, not by assuming coverage.
`doubles.slp` (the curated ground-truth fixture above) resolves 100% of
hits because it was built to hit exactly the cases this technique covers —
it's the real replay collection that stress-tests the long tail.

</details>

## CLI

```
node cli.mjs path/to/replay.slp               # human-readable summary
node cli.mjs path/to/folder                    # batch, one summary per file
node cli.mjs path/to/replay.slp --json         # full stats as JSON to stdout
node cli.mjs path/to/replay.slp --out out.json
node cli.mjs path/to/folder --dolphin clips.json  # the night's highlights as a Slippi playback Dolphin queue
node cli.mjs --help
```

`--dolphin` picks the games' highlights (the biggest punish, the fastest stock, the best team punish, a 1v2 stock and
every comeback; `src/highlights.mjs`) and writes them as a queue file for Slippi's playback Dolphin, each replay by its
full path. Slippi Launcher cannot open such a file; run the playback Dolphin that Slippi Launcher installed with it:

```
"%APPDATA%\Slippi Launcher\playback\Slippi Dolphin.exe" -i clips.json -b -e "<your Melee ISO>"
```

The JSON is a list with one entry per replay, `{ file, settings, stats }` (or
`{ file, error }`): `settings` is slippi-js's `getSettings()`, and `stats` has
these fields, the first ten in `getStats()`'s shape:

| field | what it holds |
|---|---|
| `lastFrame`, `playableFrameCount` | the last frame kept, and the frames since Melee's first playable one |
| `stocks` | each stock: player, start and end frame, how it ended |
| `conversions`, `combos` | punishes and combos, each with its victim (`playerIndex`), opener, moves (each move's attacker in its own `playerIndex`), percents, and whether it killed |
| `knockouts` | each KO: victim, killer, direction, percent, the killing move (`moveId`) or what hit where the game names none (`moveLabel`) |
| `flinchlessHits` | hits that put nobody in hitstun, outside every punish, with their attacker |
| `actionCounts`, `overall` | per player: rolls, techs, L-cancels and the like; openings, damage, kills and the ratios |
| `gameComplete`, `result` | whether the game ended normally; who won, how it ended, and each player's stocks left |
| `scope` | where the game lies outside what the rules were checked on -- not 2v2 teams, an old Slippi version, items or a CPU in it, friendly fire off, PAL, another damage ratio (`src/gameResult.mjs`); empty otherwise |
| `hitMatrix` | damage, hits and KOs by attacker and victim |
| `teamwork` | two-player punishes and each player's part in their partner's; null outside teams |
| `resolution` | how many hits found an attacker and where each answer came from (`provenance`), and the damage nobody dealt |

From code, `statsFromReplay(pathOrBytes)` in `index.mjs` computes a replay the
way the CLI and the web page both do, with the file's own flag bytes and item
copies (`src/statsFromReplay.mjs`), and returns `{ game, settings, stats }`, or
null for a file with no game settings. The package is not on npm.

Output includes a `resolution` block: how many damage frames resolved to a
real attacker vs. stayed genuinely open, so you can see the actual coverage
rate on your own replays rather than trusting a canned number. It also
reports the two kinds of damage that sit outside every punish — what the
magnifying glass took off each player, and how many flinchless hits landed
and how many of those found an attacker.

## Web page

`web/` is a client-side page over the same code, served at
<https://costasford.github.io/slippi-doubles-stats/>: drop one or more `.slp`
files and read each game's stats table, kills and punishes, and the night's
games added up per player. A whole Slippi folder can be dropped: its games are
scanned and chosen by night and player before any is read. Mark yourself "This
is me" and the page keeps your teams games in your browser as a history across
nights, with your partners and your record by stage, character and opposing
team ("Forget history" clears it). Everything runs in the browser, in a Web
Worker that imports this repository's `src/` unchanged; replays are never
uploaded, which matters because they carry players' names and connect codes.
See [`web/README.md`](web/README.md) to run or build it.

## Two kill figures, and why

`killCount` counts kills that end a punish, crediting the conversion the death
belongs to. That is upstream `@slippi/slippi-js`'s meaning, and it is what the
opening-type ratios are built on — but it used to credit the wrong player in
doubles. A conversion is owned by the first attacker attributed to it, and a
partner finishing somebody else's punish is ordinary doubles play: over 900
replays and 9,168 kills, the player who owned the punish was not the player
who landed the killing blow on **one kill in three** (67.6% agreement with the
game). Kills now go to the last hit, which agrees with the game on 99.6%
(18 September 2026; rechecked on 27 November 2026 over the same 900 replays,
10,233 of 10,249 kills, 99.84%, and 3,433 of 3,435 on the second collection;
why the same replays now hold 1,081 more kills than September's count was
not read).

`koCount` is the other figure, reported beside it. Melee awards a knockout to
one slot — the dying fighter's `x18c4_source_ply`, which the replays carry as
`lastHitBy` and the death handler in `ft_0D31.c` reads — held from the last
hit that wrote it, so a player knocked offstage who dies to the magnifying
glass a hundred frames later is still that player's KO. `koCount` reads that
slot, and where it is blank, which in doubles is often, attributes the last
hit the victim took the same way every other hit here is attributed. On the
ground-truth fixture it matches the game on all 13 KOs, self-destruct and
teammate KOs included.

Over the first 200 replays of one real collection it counts **2,214 of the
game's 2,214 KOs**, and every player's KO total matches — 800 of 800. *(Not
the game's count: that check's reference ran the stats' own backward scan,
so it agreed by sharing their method (7e5f5e3, 24 September 2026). Scored KO
by KO against the game's own rule on 27 November 2026 — the victim's slot,
read once at the death — `koCount` names the slot's player on every KO where
the slot names one, 10,237 of 10,237 over the first 900 replays and 3,425 of
3,425 on the second collection; where the slot is blank or the victim's own
(613 and 272 deaths) it names a player on 130 and 68, and every player's
total is the game's plus those, 3,600 of 3,600 and 1,188 of 1,188.)* It did
not, until the frames were fixed. A frame used to be dropped unless every port
had data on it, which is upstream's guard against partially-populated frames
during the pre-game countdown; in doubles it also throws out every frame where
somebody is waiting to respawn, which was 12.7% of frames and 7.5% of all hits
across 40 real replays, along with 306 deaths over these 200. The two cases
are told apart by when they happen — nobody can die before everyone has
spawned — so frames are now kept from the first fully populated one onward,
and a port missing after that is a dead player rather than an absent one.
Singles keeps the old rule exactly, so parity with upstream is untouched, and
upstream's own stock, input and action computers keep being given only the
frames they expect.

Damage had a third case of the same kind. It only counted when its victim was
in a damaged, grabbed or command-grabbed state — right for singles, where a
throw lands its damage after its victim has left the thrown state and nobody
else is there to hit them during it. With three or more players somebody is:
hitting the opponent your partner is throwing is ordinary doubles play, and
that damage belonged to nobody. `scripts/check-damage-totals.mjs` sums every
damage frame under the attacker the game's own record names, and said 469,231
over the 357 tuning games where the stats said 465,629. With those hits
counted the stats give 469,277, and 1,413 of 1,428 player totals match
exactly; over the 700 held-out games, 910,920 against 910,826 with 2,776 of
2,800 matching. The small surplus is damage the record itself cannot pin on a
player — it names the attack instance, but no player still carries that
instance by then, while `lastHitBy` names them plainly.

Those figures are the check as it was then. Since 1 November 2026 both sides
count only a hit's own part: the magnifying glass's point, a fighter's own
move's damage, or a Donkey Kong's 10 as his cargo mashes free, landing on the
same frame, is damage the game books to no attacker, and the stats no longer
give it to the hitter either. The check had counted it on both sides, and had
given a lone glass point on a tumbling fighter to whoever the stale record
named. Over all 1,500 recorded doubles games, HEAD's check matched 4,902 of
6,000 player totals and the new one matches 5,928, the rest the record's own
gaps and glass points the glass's count misses (`OUTSTANDING.md` 8h, "Off a
hitter's figure in the stats too"). Rechecked on 27 November 2026 at
435d9c4's code, the way the page computes the stats: the same 5,928 of
6,000, the same 72 off.

## Setup

```
npm install
```

Test fixtures are already checked into `slp/` (pulled from
`project-slippi/slippi-js`'s own test suite). To add more, drop any `.slp`
file into that folder or point the CLI at a path elsewhere on disk.

The CLI, the page, `npm test` and `scripts/regression-test.mjs` need nothing else. The
validation harnesses and most probes in `scripts/` take a replay folder as an argument,
defaulting to the author's (`D:/Slippi/doubles`); a few one-off probes name it with no
override. The scripts that read the game's own data off a disc take a Melee v1.02 dump
of one's own, named by `SDS_ISO` (`scripts/lib/disc.mjs`), or by `SDS_MELEE_ISO` for
`scripts/regenerate-replays.mjs`.

## Sources and acknowledgements

This project's reading of Melee is built on the work of others, acknowledged here as what
it drew on. The repository holds its own code and its own reading of the game; beyond the
files listed under License, nothing of these sources is copied into it but short
quotations — a line or two of the decompilation, each cited by its file (and its function
where one is named), where a reading rests on it — and each figure in the code or in `OUTSTANDING.md` names what it was
read off.

- **Super Smash Bros. Melee** (HAL Laboratory and Nintendo), v1.02: the game's own data —
  hitboxes, subaction scripts, fighter and item attributes, `ftCommonData`, and the
  fighters' models, animations and hurtboxes — and constants and tables in its executable,
  read off a disc by the scripts in `scripts/`.
- **The Melee decompilation** (github.com/doldecomp/melee): how the game uses that data,
  read for its structure and cited by function, file and commit — the game's own code, and
  the decompilation's reconstructions of HAL's sysdolphin library and of the GameCube SDK,
  whose animation, matrix, quaternion and collision code `scripts/lib/geometry.mjs` follows
  to pose a fighter and test a hit; its symbol map, by which addresses are read off the
  executable; and two motion-state tables extracted from it (below).
- **The GameCube's format documentation**: the disc image's header and file table and the
  executable's (DOL) layout, which `scripts/lib/disc.mjs` and the other disc readers walk,
  as the console's homebrew and emulation community has documented them publicly (YAGCD,
  "Yet Another GameCube Documentation", among them). No one document is named as the
  source, and nothing of any is copied.
- **Project Slippi**: slippi-js, the replay parser this builds on, whose move data is
  vendored and whose test-suite replays are the fixtures in `slp/`; the Slippi wiki's replay specification (`SPEC.md`); slippi-ssbm-asm, Slippi's
  recording and playback code, read to learn which game field each replay field records
  and what playback restores each frame; and Slippi's playback Dolphin, the Ishiiruka fork
  (github.com/project-slippi/Ishiiruka) at v3.5.2 as Slippi Launcher installs it, run as a
  tool by `scripts/regenerate-replays.mjs` to regenerate older replays with the
  attack-instance record, its source read to explain what it does. Nothing of
  slippi-ssbm-asm or of the playback Dolphin is committed.
- **libmelee** (github.com/altf4/libmelee): frame data, vendored (below).
- **SmashWiki** (ssbwiki.com): frame data and weights (below).
- **FightCore** (github.com/FightCore/frame-data): used to check figures; nothing taken.

## License

LGPL-3.0-or-later, matching `@slippi/slippi-js`. Several files in `src/` are
directly adapted from that project's source (see the license header at the
top of each) and are derivative works under the same license; original files
in this project are licensed the same way for consistency. See `LICENSE` (the
LGPL-3.0) and `COPYING` (the GPL-3.0, whose terms the LGPL supplements).

The files below are other people's work, each under its own licence:

- `src/data/framedata-ssbwiki.json`, `src/data/framedata-ssbwiki-moves.json`,
  `src/data/framedata-ssbwiki-landing.json`, `src/data/framedata-ssbwiki-pummels.json`,
  `src/data/framedata-ssbwiki-states.json` and `src/data/weights.json` hold frame data
  and weights from SmashWiki (ssbwiki.com), whose content is licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (its footer, read
  30 November 2026). The values were read off the wiki's pages and restructured into
  JSON; these six files are under CC BY-SA 4.0, not the LGPL, and every entry names the
  page revision it was read from.
- `src/data/framedata-libmelee.json` and `src/data/framedata-libmelee-states.json` are
  extracted from libmelee's `melee/framedata.csv` (github.com/altf4/libmelee), licensed
  LGPL-3.0; each file records the commit it was read from.
- `src/data/framedata.json` is a byte-for-byte copy of the move data bundled in
  `@slippi/slippi-js`, LGPL-3.0-or-later (`src/framedata.mjs` says why it is vendored).
- `slp/doubles.slp`, `slp/pummel.slp`, `slp/sheik_vs_ics_yoshis.slp` and
  `slp/throwGrab.slp` are unmodified copies of the replays in slippi-js's own test suite
  (github.com/project-slippi/slippi-js, `slp/`), LGPL-3.0. Two of them carry the netplay
  names, and one also the connect codes, of the players in them, as upstream published
  them.
- `src/data/special-states.json` and `src/data/move-ids.json` are read from the
  motion-state tables of the Melee decompilation project (github.com/doldecomp/melee),
  under its terms, which are none; each file records the commit it was read from.

Super Smash Bros. Melee, its characters and its data belong to Nintendo and HAL
Laboratory. Most of the other files in `src/data/` hold figures read off a copy of the
game the author owns — damage, angles, sizes, frame counts, attributes, the frames of
its scripts' commands and the names of its own animation files — for analysing replays
of it (`move-reach.json` and `spent-span-moves.json` were measured over the author's
replays instead). No file of the game (model, texture, sound, animation or script) is in
this repository, only figures decoded from them, and nothing here lets one play it.

None of this is affiliated with, endorsed by, or submitted to Project
Slippi, the Melee decompilation project, SmashWiki, HAL Laboratory or Nintendo.
It's independent analysis built on the sources acknowledged above, whose licenses
differ — the decompilation carries none, and Slippi's recording code is
GPL-3.0 — and of them only the files listed here, and the short quotations named under
Sources and acknowledgements, are copied in.

The page in `web/` links this repository as its source, at
github.com/costasford/slippi-doubles-stats, and is served from it on GitHub Pages
(`web/README.md`, "Deploy it").
