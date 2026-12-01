# First-hand hitbox data, from the disc

Every damage figure this project fits against is second-hand. `src/data/framedata-ssbwiki-*.json`
came from SSBWiki's moveset tables; `framedata-libmelee-*.json` from libmelee's
`framedata.csv`. Both are somebody's transcription of the same underlying thing:
the hitbox events inside the game's own character files. We have been measuring
our rules partly to find out where the transcription was wrong — that is what
the wiki-versus-libmelee cross-check was doing when it found the two sources
agreeing on 50 of 51 moves.

The game's files can be read directly, and the decompilation says exactly how.
This is the route, established end to end on 2026-09-19, with the parts that
are done and the parts that are not.

## What the decompilation does and does not contain

It reconstructs the **executable** — the code in `main.dol`. It ships no game
data at all: `orig/GALE01/sys/` in the repository contains a single `.gitkeep`,
a placeholder where you put the binary from your own copy before you can build
or verify anything. Characters, animations, hitboxes and stages live in `.dat`
files on the disc, which the executable reads.

So the tables are not in the repository. They are on the disc, and the
decompilation is what makes them legible.

## The route

**The disc.** A GameCube image keeps its file system table offset at `0x424` and
its size at `0x428`. The table is twelve-byte entries followed by a string
table: byte 0 is 1 for a directory, bytes 1..3 index the string table, and for a
file bytes 4..7 and 8..11 are its offset and length. `.cache/iso-list.mjs` reads
this. On a v1.02 image it reports game code GALE01 and 1,212 files, among them
all 26 characters' `Pl__.dat`.

**The archive.** Each `.dat` is an HSD archive: a 0x20 header, a data block, a
relocation table, root nodes, a string table.

    0x00 file size   0x04 data block size   0x08 relocation count
    0x0C root count  0x10 reference count   0x20 data block begins

`.cache/dat-roots.mjs` reads this. `PlSk.dat` is 166,907 bytes with 2,626
relocations and exactly one root: `ftDataSeak`, which is the name the
decompilation itself uses for Sheik's fighter data.

**The scripts.** Subaction events are called Cmd in the decompilation — the
motion flag `Ft_MF_UpdateCmd` is documented as "Run all Subaction Events up to
the current animation frame". `src/melee/ft/ftaction.c` holds the interpreter:
`ftAction_803C06E8` is a table of 49 handlers indexed by opcode, and the one at
index 1 (`ftAction_8007121C`) is the handler that creates a hitbox. It reads its
arguments through a union whose members the decompilation has named.

**The command.** Its layout is the bitfield unions `spawn_hitbox_0` to
`spawn_hitbox_4` in the decompilation's `src/melee/lb/types.h`; the table lays it
out as there, bits counted from the most significant, and where
`scripts/extract-hitboxes.mjs` reads a field (every one but bit 21 of word 0, bits
27 and 29 of word 3 and bits 14-29 of word 4) it reads it at these bits:

| word | bits | field |
|---|---|---|
| 0 | 0-5 | the command's id (11) |
| 0 | 6-8 | the hitbox's slot |
| 0 | 9-11 | its hit group |
| 0 | 12 | `only_hit_grabbed`, in the decompilation's name; the game never reads it, and holds a hitbox to the fighter held by the next word's bit 12 instead (the extractor's comment at bit 12) |
| 0 | 13-20 | the bone it follows |
| 0 | 21 | the bone is a common bone id |
| 0 | 22-31 | damage |
| 1 | 0-15 | size, unsigned, in 1/256 units |
| 1 | 16-31 | z offset, signed, in 1/256 units |
| 2 | 0-15 | y offset, the same |
| 2 | 16-31 | x offset, the same |
| 3 | 0-8 | angle |
| 3 | 9-17 | knockback growth |
| 3 | 18-26 | weight-set knockback |
| 3 | 27-31 | five flags, in the decompilation's names: item hit interaction, ignore thrown fighters (in fact the box is made only on a fighter being thrown; the extractor's comment at bit 28), ignore fighter scale, clank, rebound |
| 4 | 0-8 | base knockback |
| 4 | 9-13 | element |
| 4 | 14-21 | shield damage |
| 4 | 22-24, 25-29 | the hit sound's severity and kind |
| 4 | 30, 31 | hits grounded fighters, hits aerial ones |

That is damage, size, the three offsets, angle, knockback growth, weight-set
knockback, base knockback and element — every number the wiki tables
approximate, at the bit position the game reads it from.

## The subaction table, and reading a script

`ftdata.c` finds it. At line 1717 it walks `fp->ft_data->x14[i]`, and at 1743
it indexes the same table by `msid` — the motion state. The entries are
`Fighter_WaitAnimData` (`src/melee/ft/types.h`), 24 bytes each: at 0x0 a pointer
to the animation's archive symbol name, at 0x4 its offset into the animation file
and at 0x8 its size, at 0xC a pointer to the subaction script, at 0x10 the
animation's flags, and at 0x14 the animation pointer once it is resolved. `ftData+0xC` holds the shared motion states and
`ftData+0x14` the character's own; for Sheik that is 333 entries with a script
and 16 respectively.

The stream is read by `ftAction_8007349C`. Each command's first six bits are
its id. Ids under 10 are the generic ones in `lbcommand.c` — timers, set loop,
execute loop, subroutine, return, goto — one word each, except Subroutine and
Goto, which carry a pointer in a second word. Ids from 10 up are the fighter
commands, and their lengths in words are `ftAction_803C0870[id - 10]`. Id 0
ends the script. Id 11 creates a hitbox: five words, `spawn_hitbox_0..4`.

`scripts/extract-hitboxes.mjs` does all of this.

## That it is being read correctly

Run against `PlSk.dat` it finds 162 hitboxes, and the ones with a published
figure agree with it: jab 1 4%, jab 2 3%, dash attack 10% into 7%, forward
tilt 7%, up tilt 8% and 4%, down tilt 8%, forward smash 5% then 10%. The
character's own table carries Sheik's needles at 3% slash, knockback growth
34, base knockback 24 — one of the moves the vendored frame data has no entry
for at all.

The flags check the bit offsets, which nothing else would. Exactly one hitbox
in the whole file has `only_hit_grabbed` set, and it is `CatchAttack` — the
pummel, 3%, weight-set knockback 30. ~~A hitbox that can only touch somebody you
are already holding is the one place that bit belongs~~ *(the game never reads
this bit, which is set on 25 of the 26 pummels; the extractor's comment at bit 12,
and `OUTSTANDING.md` 8f; marked 30 Nov 2026)*, and a wrong offset
would have scattered it across unrelated moves instead of landing on that one.

## How long the array is, and what it cost to guess

`ftData+0xC` is the array of `Fighter_WaitAnimData` that `subactionIndex`
counts against — 187 of 187 named moves across four characters match its
names, and none match the array at `ftData+0x14`, which holds an unrelated
set. `struct ftData` states no length for either, and this reader guessed one:
it walked until it met an entry with neither a name nor a script and stopped
there.

That guess is wrong, because a blank entry is an unused motion state, not the
end. Fox's first blank is index **4**. So the read of Fox ended after four
entries, and his pummel at 245, his lasers, his Shine and everything else came
back as "the game's script creates no hitbox". Six characters came back
completely empty that way — Fox, Falco, Captain Falcon, Ganondorf, Donkey Kong
and Kirby, 175 moves — and five more were missing part of their moveset. The
agreement figure was then computed over whatever had survived, and reported as
covering all 26 characters.

The length is in the file, not in a guess: the two arrays are adjacent
allocations, so the first holds `(ftData+0x14 - ftData+0xC) / 24` entries. That
divides exactly for all 27 files, and for eighteen of them it gives a number
exactly one greater than the highest `subactionIndex` the vendored
transcription ever recorded — two derivations that know nothing of each other,
agreeing.

Six pummels found it. Every character's pummel deals 3%, and 21 of the 27
agreed with the vendored data on that while six produced no hitbox at all;
those six were Fox and Falco, Captain Falcon and Ganondorf, Donkey Kong and
Kirby. A dump of Fox's subaction 245 showed the 3% hitbox sitting there in
plain sight, four commands into a five-command script.

## Against the vendored data, all 27 files

`src/data/framedata.json` records the `subactionIndex` every move was read
from, which is how hitboxes come out of `Pl__.dat`, so the two join with
nothing in between. `scripts/diff-hitbox-data.mjs` does it. Of **745 moves**
with hitboxes on both sides, **705 agree on damage exactly (94.63%) and 40 do
not** — and every one of the 40 disagrees about how many hitboxes there are,
never about what a hitbox deals.

Two checks say which source is wrong, and both are internal to the two sources:

**Every damage the game creates is already in the vendored list, 40 times out
of 40.** So the vendored data is the larger of the two everywhere they differ,
and moving to the disc can only withdraw a candidate damage, never lose one the
game really deals.

**39 of the 40 extra damages turn up in a later subaction of the same
character.** That is a reader running past the end of a script, and it runs
past more than one: Game & Watch's aerial Judge at subaction 306 reads
`2/4/6/8/3`, which is subactions 306, 307, 308, 309 and 310 taken one damage
each. Judge deals the same damage airborne as grounded, both sources agree that
grounded is `2, 4, 6, 8, 3, 12, 14, 4, 32`, and the extraction returns exactly
that for the aerial subactions while the vendored data does not — so the
extraction is right, on an argument that needs nothing outside the two files.

The fortieth is not that fault and is worth its own note. Ness's down smash is
a yo-yo, and it is **three** subactions sharing one animation name: `AttackLw4`
at 67 for the swing (11%, 7%), at 297 and 298 for what the yo-yo does after
(4%, 7%). The vendored entry for `dsmash` carries `11/7/4`, which is those
three unioned by name. Keying strictly by subaction gives state 64 only
`11/7` — and loses nothing, because the later phases have action states of
their own: 346 plays 297 and 347 plays 298. Unioning by name would have been
the wrong repair: Judge is one animation across nine subactions too, and
Marth's and Roy's `SpecialAirNEnd` is one across two, where 301 is the
uncharged end and 302 the full charge — Roy's 50% Flare Blade.

This reader had the running-past-the-end fault itself, twice, and they are
worth keeping written down because they are the reason to distrust a number
before checking it. Stepping over `Subroutine` rather than following it lost
222 of 708 moves and gave every stage of Dancing Blade the same four damages.
Walking past `Return` instead of stopping read whatever script happened to lie
next in the file, which put a 2% hitbox belonging to another move into all nine
Judge numbers. Then the array-length guess above hid six characters entirely.

The fourth was in the command lengths. `ftAction_803C0870` holds 49 of them,
one per command from id 10 to id 58, and this reader transcribed it by hand
with an extra `1` inserted at index 44 — so every length after that point was
one command's worth out of place. Command 56 was read as three words where it
is two, and command 58 as one word where it is four. A walk that mis-sizes a
command lands mid-command and reads a payload word as the next command's
header, and from there it is reading noise.

Four moves found it, by being the only ones left that the vendored data had a
damage for and this reader had nothing at all for: Donkey Kong's and Game &
Watch's down smashes, Pichu's up smash, Ganondorf's up tilt. Three of them
carry command 56 and the fourth carries command 58. With the table corrected
they read `16/16/14/14`, `10/10/16/16`, `16/16` and `27/27/27`, against
vendored `14/16`, `10/16`, `16` and `27` — four independent confirmations from
moves that were picked precisely because they disagreed.

Each of the four faults was found by a check that did not share the assumption
it was testing, which is the only kind that has ever caught anything here.
Agreement went 93.48% to 94.54% to 94.63% across the last two, and the count of
moves the vendored data has a hitbox for and this reader finds none went 202 to
30 to 17.

## The damage a hitbox declares is not always the damage it deals

Preferring the disc's damages over the vendored ones changed exactly one
answer in 45,656 scored hits on held-out replays 1700-1999, and it changed it
for the worse. It is worth writing down, because the reason is a limit on what
any reading of these files can tell you.

Game_20250418T223553.slp, frame 325. A Falco takes 12.00 and the game credits
the other team's Marth, who is in action state 347 -- the aerial release of
Shield Breaker, subaction 301 -- with its hit window live. Move timing checks
the damage against what that state's move can deal. The vendored data says
7 to 28 and accepts it. The disc says 7 and only 7, rejects the real attacker,
and credits the other Marth instead.

Subaction 301 really does declare a single 7% hitbox, so the reading is right.
What is wrong is the question. `ftmarsspecialn.c` in the decompilation:

```c
ftColl_8007ABD0(&fp->x914[i],
    (float) (da->x4 + fp->mv.ms.specialn.cur_frame / 30 * da->x8), gobj);
```

Shield Breaker walks its live hitboxes every frame and **overwrites** each
one's damage with a figure computed from the charge held -- a base attribute
plus an increment for every 30 frames charged. The 7 in the file is a
placeholder that the game replaces before the hitbox can ever connect. A
partial charge deals something between the uncharged 7 and the full 28, and
12.00 is one of those somethings.

The vendored data was right here by accident. Its reader ran off the end of
subaction 301 into 302, which is the fully-charged release, and collected the
28 -- so the spurious second value happened to be exactly the top of the range
the move can really deal. A transcription fault produced a correct answer.

The disc data is not worse off for this; it is better informed. It has both
endpoints, correctly separated and correctly labelled -- 301 is the uncharged
release at 7, 302 the full charge at 28 -- where the vendored data has them
mixed into one entry and no way to tell which is which. What is missing is the
rule that says this move's damage is a span rather than a value.

The moves that need that rule are not a guess either. Searching the
decompilation for `ftColl_8007ABD0`, the function that writes a hitbox's
damage, names every one of them:

| file | move |
| --- | --- |
| `ftMars/ftmarsspecialn.c` | Shield Breaker |
| `ftMars/ftmarsspeciallw.c` | Counter |
| `ftDonkey/ftdonkeyspecialn.c` | Giant Punch |
| `ftLuigi/ftluigispecials.c` | Green Missile |
| `ftPikachu/ftpikachuspecials.c` | Skull Bash |
| `ftPurin/ftpurinspecialn.c` | Rollout |
| `ftKoopa/ftkoopaspecials.c` | Bowser's side special |
| `ftYoshi/ftyoshispecials.c` | Egg Roll |
| `ftNess/ftnessattackhi4.c` | the yo-yo up smash |
| `ftGameWatch/ftgamewatchspeciallw.c` | Oil Panic |
| `ftLink/ftlinkattackair.c` | Link's aerial |
| `ftKirby/ftkirbyspecial{donkey,mars,purin}.c` | Kirby's copies of three of them |
| `it/kinds/itsamusgrapple.c` | the Grapple Beam |

Several of those are moves that already stood out for other reasons: Ness's
yo-yo is the one move whose vendored entry unions three subactions, and
Jigglypuff's Rollout is four of the fifteen the vendored data has a hitbox for
and the script creates none. They stood out because a charge move's damage is
not in the file, and every source that tried to put it there had to invent
something.

### Where the file carries both ends, and where it does not

Shield Breaker is the case where the file answers the question itself. The
release is two motion states, not one: `ftMs_MS_SpecialNEnd0` for a release
that was not charged to full and `ftMs_MS_SpecialNEnd1` for one that was, and
the rewrite above runs under `if (fp->cmd_vars[0] == 0)` -- only in the first.
So the state that declares the small number is exactly the state whose damage
is not that number, and the state next to it declares the largest the move can
deal and is left alone. Grounded those are action states 343 and 344, aerial
347 and 348, which hold Marth's 7 and 28 and Roy's 6 and 50. Roy's motion state
table in `ftemblem.c` is Marth's callbacks entry for entry, which is why Flare
Blade charges the same way and sits on the same states.

`getMoveDamageRange` runs a state's declared damage up to its fully-charged
counterpart's for those eight states. The exact-damage set is left as
declared, because a part-charged release equals neither end and should not
look like it does; recognising it is move timing's job, gated by the range.

The other moves in the table look like they might take the same treatment and
do not. Two of them show why:

```c
/* Giant Punch, ftdonkeyspecialn.c */
fp->mv.dk.specialn.x10 + (fp->mv.dk.specialn.xC *
                          donkey_attr->SpecialN.x30_DAMAGE_PER_SWING)

/* Green Missile, ftluigispecials.c */
fp->mv.lg.SpecialS.chargeFrames * sa->x14_LUIGI_GREENMISSILE_DAMAGE_SLOPE +
                                  sa->x10_LUIGI_GREENMISSILE_DAMAGE_TILT
```

Both ceilings are in the character's attribute block, not in a second
subaction. Donkey Kong does have a second `SpecialN` subaction declaring 18 and
30, and Luigi a second `SpecialS` declaring 25, and either would make a
plausible-looking ceiling -- but Luigi's 25 is the **misfire**, which the
rewrite explicitly excludes with `!fp->mv.lg.SpecialS.isMisfire`, and taking it
as a charge ceiling would be the same accident that made the vendored data
right about Shield Breaker. A number that happens to be near the answer is not
the answer.

Those ceilings are reachable. `ftData+0x4` is `ext_attr`, the character's own
attribute block, and the decompilation names the fields with their offsets --
`x30_DAMAGE_PER_SWING`, `x14_LUIGI_GREENMISSILE_DAMAGE_SLOPE`,
`x10_LUIGI_GREENMISSILE_DAMAGE_TILT`. Reading it is a separate extraction with
its own checks, and until it exists these moves keep the range they have.

## Hit windows, which were never actually out of reach

This document used to say that hit windows could not come from the disc,
because getting them right needs the command that clears a hitbox and the
decompilation had not named it. The decompilation had not named it in the
sense of giving it a symbol with a word like "clear" in it. It had named it
in the only sense that matters.

`ftAction_803C06E8` is an ordered table of command handlers starting at id 10,
and the mapping is checkable rather than assumed: its second and third entries
are the create-hitbox and set-hitbox-damage commands, both already identified
from the data. Its seventh entry is `ftAction_800717D8`, whose whole body is

```c
ftColl_8007AFF8(gobj);
```

and `ftColl_8007AFF8` loops the fighter's entire `x914` hitbox array calling
`lbColl_80008428` on each one. It takes no operand, which is why the length
table gives it one word. That is command **id 16**, and it clears every hitbox
the fighter has out.

With it, a window is the frames between a create and the clear that ends it,
and the frames come from the timers in the same script (`lbcommand.c`):

- `Command_01` SynchronousTimer, `timer += value` -- wait `value` frames.
- `Command_02` AsynchronousTimer, `timer = value - frame_count` -- wait until
  frame `value`. Against a frame count that only goes up, so once the script is
  past `value` the timer comes out negative and the command costs nothing. It
  never winds the clock back, which is what makes it usable inside a loop.
- `Command_03` / `Command_04` SetLoop and ExecuteLoop, which is how a move that
  hits every few frames is written.

So the walk had to become an interpreter: run the script, carry a frame
counter, follow subroutines and go round loops as many times as the loop says.
A create-hitbox command is still reported once however many times it runs, so
the damages come out exactly as before -- 745 comparable moves, 705 agreeing,
unchanged by the rewrite.

### What the windows say

Against the windows this project actually uses -- the vendored ones with the
SSBWiki and libmelee corrections already applied -- 784 moves compare and
**624 agree exactly (79.59%)**. Of the 160 that do not, 108 are the script
producing *fewer* frames and 26 producing *more*.

Both directions have been checked against the replays, which is the only thing
that settles them.

**Where the script has fewer.** Mario's down aerial: the script gives seven
windows, the data eight. `src/framedata.mjs` already records that the eighth
takes none of 907 real hits, and the same for Captain Falcon's up aerial over
948. Those corrections took a measurement over 800 replays to find. The script
produces them from the file, for free, without being told.

**Where the script has more.** Captain Falcon's rapid jab loop: the vendored
data has one window, frames 4-5, and the script has five -- 4-5, 12-13, 20-21,
28-29, 35-36 -- in a 39-frame animation. Over replays 600-899 the real hits
land at counters 4, 5, 12, 20, 28, 29 and 36. Every window the script derived
is confirmed, and the data in use explains 10 of 32 hits. Sheik's is the same
shape, hits at 2, 3, 8, 14, 20, 26, 27 and 32.

That is a real gap in what move timing can currently see, and it is the looping
moves generally, because a transcription that reads a loop once describes one
iteration of a move that has five.

The windows are emitted into `src/data/framedata-disc.json` and are being
switched over a group at a time, each group settled against the frames real
hits land on before anything moves.

### Settled: the rapid jab loop

Nine characters have one. Eight carry a single window in the vendored data
where running the script out finds five or six; Sheik is the ninth and hers
are all there already, which the script reproduces exactly. Over replays
600-1399 there were 309 hits with the attacker in state 48:

| character | hits | script covers | vendored covers |
| --- | --- | --- | --- |
| Captain Falcon | 54 | 54 | 18 |
| Fox | 9 | 9 | 2 |
| Falco | 9 | 9 | 3 |
| Young Link | 8 | 8 | 2 |
| Sheik | 229 | 229 | 229 |

Every hit falls inside a window the script produces. Falcon's real counters
are 4, 5, 12, 20, 21, 28, 29, 35, 36 against script windows 4-5, 12-13, 20-21,
28-29, 35-36 -- which also settles that the frame the script counts and the
action state counter the replays record are the same number, with no offset
between them.

Six characters are wired to the script: the five confirmed, plus Link, whose
rapid jab is Young Link's subaction with the same windows and whose own hits
the 800 replays hold none of. Kirby, Mewtwo and Game & Watch are left alone --
no hits observed, and each differs in a way that wants its own evidence.

It changed nothing on the held-out slice. Those hits were already being
answered by fitting the damage, which needs no window. The windows are kept
because they are right, not because they scored.

### Settled: hitboxes that change damage

A hitbox does not have to keep the damage it was created with. Command 12 sets
a live one's damage to something else, which is how a clean hit becomes a late
one, and the extraction splits the window there so each stretch carries what
the hitbox dealt over it. Six moves in the cast do this. Confirmed on real
hits over replays 600-999:

| move | script | replays |
| --- | --- | --- |
| Link up aerial | 16% then 12% from frame 8 | 16% at counter 5, 12% at 19 |
| Young Link up aerial | 15% then 12% from frame 8 | 15% at 5, 6, 7; 12% at 9, 11, 13, 14, 16, 21, 32 |
| Link down aerial | 22% then 19% | 22% at 15; 19% at 19, 21, 24, 25, 30, 39 |
| Young Link down aerial | 14% then 17% | 14% at 13, 14; 17% at 18 to 36 |

Every late figure is exact and none is in the vendored data, which reads the
command as a window boundary -- its windows for Link's up aerial are 5-7 and
8-49, exactly where the damage changes -- and keeps only the damage the hitbox
started with. Yoshi's dash attack and Kirby's down smash are the other two and
neither landed a late hit in 400 games.

Accuracy did not move. What moved is which rule answers: exact damage went
from 38,571 correct to 38,578 and move timing from 715 to 708. Seven hits that
were being answered by a rule right 99.17% of the time are now answered by one
right every time.

### Settled against the script: where a window is not a window

The 20 moves where the script produces frames the data in use does not are not
a second rapid jab group. Measured over replays 600-1399:

| move | hits | where they land | script says |
| --- | --- | --- | --- |
| Fox Shine, grounded | 3,330 | counter 1 (3,328 of them) | 0-1 |
| Fox Shine, aerial | 1,153 | counter 1, all of them | 0-1 |
| Falco Shine, grounded | 658 | counter 1 (657 of them) | 0-1 |
| Falco Shine, aerial | 181 | counter 1, all of them | 0-1 |
| Falco Fire Bird | 69 | counters 0 to 21, none above | 0-29 |

**5,322 Shine hits and not one on counter 0.** The script creates the hitbox
with no timer in front of it, so it is created on the frame the state is
entered, and it does not connect on that frame. The vendored window, frame 1
alone, is right and the script's extra frame is not there.

Fire Bird is the other shape. The script keeps the hitbox out to frame 29 and
the real hits stop dead at 21, because the state stops at 22 -- which
`src/framedata.mjs` already records, from libmelee and from the replays. The
hitbox really is out; there is simply no more move for it to be out during.
Note also that Fire Bird *does* hit on counter 0, five times, so the Shine's
missing first frame is about how that move starts and not a rule about frame
zero.

Both are the same lesson from different ends. **A script window says when a
hitbox exists, which is an upper bound on when the move can connect, and not
the same statement.** The state can end first, and a hitbox created on the
entry frame is not live on it. So the script is not simply the better source
for windows: it is better where a transcription read a loop once and stopped,
which is the rapid jabs, and it over-states where the move is bounded by
something the script does not contain.

None of these 20 are wired. The existing windows stay.

### The script starts before the animation's first frame

Samus's forward aerial is `SetLoop 4` over `Sync 5`, create, `Sync 2`, clear.
Counting from frame 0 that gives 5-6, 12-13, 19-20, 26-27, and over 301 real
hits the move lands on counters 4, 5, 11, 12, 18, 19, 25, 26, 30 and 31. The
windows are a frame late, all the way down.

They are not late if the script starts at -1. A `Sync 5` at the top then lands
on frame 4, and an `Async 4` still lands on 4, because an Async names the frame
it waits for rather than a number of frames to wait. Every move confirmed
here is led by an Async and does not move: the rapid jabs, both pummels, Link's
up aerial, Captain Falcon's up aerial, Kirby's neutral aerial. Samus's forward
aerial becomes 4-5, 11-12, 18-19, 25-26, 30-31 -- her real hits exactly, and
what SSBWiki lists.

That last part is the interesting bit. `src/framedata.mjs` already prefers
SSBWiki for that move, on a measurement over 289 real hits, because the
vendored windows are two frames late. The script now produces the corrected
answer out of the file, with nothing to tell it what the answer was.

### How the two sources score against real hits

Over the 61 moves in this group that drew hits in replays 600-1399, 12,200
hits in total:

| | hits covered | frames of window offered | hits per frame |
| --- | --- | --- | --- |
| the windows in use | 11,891 (97.47%) | 1,206 | 9.9 |
| the script's windows | **12,085 (99.06%)** | **1,133** | **10.7** |

The script covers more of them across fewer frames, so it is not winning by
being vaguer. Two moves carry most of the difference: Captain Falcon's and
Ganondorf's state 355, where the windows in use cover **0 of 118** and **0 of
97** hits and the script covers all but one of them.

Where the windows in use do better it is throws -- Bowser's up throw,
Jigglypuff's and Ness's down throws. A throw's release damage is not a hitbox,
so the script has no window for it and should not.

This does not mean the windows should all be switched over. The over-run group
above is measured and says the script over-states in two specific ways, and
those moves are in this data too. What it means is that the script is the
better source more often than not, that where it is wrong it is wrong for
reasons now written down, and that the remaining work is to switch the groups
where it is right rather than to adopt or reject the lot.

### What is left, and its shape

Of the 156 moves where the script and the windows in use still differ:

- **105** have every missing frame *after* where the script stops. That is one
  pattern: the transcription carries a phantom hit at the end of each loop.
  `src/framedata.mjs` already hand-corrects ten moves for exactly this, each
  established over hundreds of real hits. Zelda's up smash is the clean case --
  `SetLoop 6` with a body of create, wait, clear, wait, and `Command_04`
  decrements then jumps while non-zero, so the body runs six times and the
  vendored data lists seven windows in each of its two groups.
- **22** overlap partly, and most are off by a single frame with the script
  earlier.
- **20** have frames the vendored data lacks, several of them the same looping
  shape as the rapid jabs -- the Ice Climbers' grounded Squall Hammer reads two
  windows against the script's eight, where the *aerial* version is already
  corrected in `src/framedata.mjs` to eleven on libmelee's authority and 22
  real hits.

One of the 22 is worth naming because it points the other way. Samus's forward
aerial has three sources and three answers, each a frame apart: SSBWiki says
4-5, 11-12, 18-19, 25-26, 30-31, the script says 5-6, 12-13, 19-20, 26-27,
31-32, and the vendored data says 6-7 and so on. The project already sides
with SSBWiki there, on the finding that all 289 real hits land on frames only
SSBWiki lists -- but that comparison was against the *vendored* windows, and a
hit at counter 5 satisfies it while fitting the script equally well. It does
not separate the two. Only the counter distribution does, and until that is
measured Samus's forward aerial stays where it is.

## Why it is worth doing

Not only to fill the 24 frame-data gaps behind errors that are left. The damage
tables underpin `resolveViaExactDamage`, which answers 85% of every hit this
tool resolves, and they are currently a transcription.

And there are fields in that command we have never modelled at all.
~~`only_hit_grabbed` marks a hitbox that only connects with a fighter somebody is
holding; `ignore_thrown_fighters` marks one that passes through a fighter in
mid-throw.~~ *(Superseded, both read off the names: the game never reads
`only_hit_grabbed`, holding a hitbox to the fighter held by the next word's bit 12,
and the box `ignore_thrown_fighters` marks is made only on a fighter being thrown --
the extractor's comments at bits 12 and 28, and `OUTSTANDING.md` 8f; marked 30 Nov
2026.)* The largest single class of error left is a hit on a held or thrown
victim credited to whoever had hold of them — 45 of 102. Those two flags decide
which hitboxes could have caused those hits at all, and nothing in this project
knows they exist.
