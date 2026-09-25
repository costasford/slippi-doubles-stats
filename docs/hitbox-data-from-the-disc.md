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

**The command.** From `src/melee/lb/types.h`, six words, exact bit widths:

```c
struct spawn_hitbox_0 {                struct spawn_hitbox_3 {
    u32 opcode : 6;                        u32 angle : 9;
    u32 id : 3;                            u32 knockback_growth : 9;
    u32 hit_group : 3;                     u32 weight_set_knockback : 9;
    u32 only_hit_grabbed : 1;              u32 item_hit_interaction : 1;
    u32 bone : 8;                          u32 ignore_thrown_fighters : 1;
    u32 use_common_bone_ids : 1;           u32 ignore_fighter_scale : 1;
    u32 damage : 10;                       u32 clank : 1;
};                                         u32 rebound : 1;
struct spawn_hitbox_1 {                };
    u32 size : 16;                     struct spawn_hitbox_4 {
    s32 z_offset : 16;                     u32 base_knockback : 9;
};                                         u32 element : 5;
struct spawn_hitbox_2 {                    ...
    s32 y_offset : 16;                 };
    s32 x_offset : 16;
};
```

That is damage, size, the three offsets, angle, knockback growth, weight-set
knockback, base knockback and element — every number the wiki tables
approximate, at the bit position the game reads it from.

## The subaction table, and reading a script

`ftdata.c` finds it. At line 1717 it walks `fp->ft_data->x14[i]`, and at 1743
it indexes the same table by `msid` — the motion state. The entries are
`Fighter_WaitAnimData` (`src/melee/ft/types.h`), 24 bytes each:

```c
typedef struct Fighter_WaitAnimData {
    char* x0;         // archive symbol name
    s32 x4;           // offset into the animation file
    s32 x8;           // its size
    CmdUnion* xC;     // the subaction script
    s32 x10_animCurrFlags;
    uintptr_t x14;    // the resolved animation pointer
} Fighter_WaitAnimData;
```

`CmdUnion` is the union above. `ftData+0xC` holds the shared motion states and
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
pummel, 3%, weight-set knockback 30. A hitbox that can only touch somebody you
are already holding is the one place that bit belongs, and a wrong offset
would have scattered it across unrelated moves instead of landing on that one.

## Against the vendored data, all 26 characters

`src/data/framedata.json` records the `subactionIndex` every move was read
from, which is how hitboxes come out of `Pl__.dat`, so the two join with
nothing in between. `scripts/diff-hitbox-data.mjs` does it. Of 506 moves with
hitboxes on both sides, 473 agree on damage exactly and 33 do not.

**Every one of the 33 is the vendored data, and it is one fault.** They are all
aerial specials, and they have a shape: each entry holds its own damage plus
the damages of the entries that follow it. Game & Watch's aerial Judge reads
`2/3/4/6/8`, then `3/4/6/8`, then `3/6/8`, then `3/8` — shrinking suffixes.
Marth's aerial Dancing Blade reads `4/5`, `5/6`, `5/6`, `6/10`, `10/12`. That
is a parser running off the end of one subaction into the next.

It can be settled without appealing to anything outside the two sources. Judge
deals the same damage in the air as on the ground, and so does Dancing Blade.
Both sources agree on the grounded values — Judge `2, 4, 6, 8, 3, 12, 14, 4,
32`, Dancing Blade `4, 5, 5, 6, 10, 12, 10, 14` — and the extraction returns
exactly those numbers for the aerial subactions, while the vendored data does
not. The aerial figures must equal the grounded ones, so the extraction is
right and the vendored data is wrong on all 33.

This reader had the same fault first, twice, and both are worth keeping written
down because they are the reason to distrust a number before checking it.
Stepping over `Subroutine` rather than following it lost 222 of 708 moves and
gave every stage of Dancing Blade the same four damages. Walking past `Return`
instead of stopping read whatever script happened to lie next in the file,
which put a 2% hitbox belonging to another move into all nine Judge numbers.
Agreement went 90.74% to 91.90% to 93.48% as each was fixed, and the residue
after that was not ours.

## Why it is worth doing

Not only to fill the 24 frame-data gaps behind errors that are left. The damage
tables underpin `resolveViaExactDamage`, which answers 85% of every hit this
tool resolves, and they are currently a transcription.

And there are fields in that command we have never modelled at all.
`only_hit_grabbed` marks a hitbox that only connects with a fighter somebody is
holding; `ignore_thrown_fighters` marks one that passes through a fighter in
mid-throw. The largest single class of error left is a hit on a held or thrown
victim credited to whoever had hold of them — 45 of 102. Those two flags decide
which hitboxes could have caused those hits at all, and nothing in this project
knows they exist.
