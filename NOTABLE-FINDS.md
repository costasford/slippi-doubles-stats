# Notable replays found during validation

Real doubles replays that turned up something genuinely interesting while
stress-testing the attacker-resolution tool against a large real-world
collection — kept here for reference (and bragging rights).

## Fox laser hits two players on the same frame

**File:** `D:\Slippi\doubles\2022-11\Game_20221121T210220.slp`
**Frame:** 471 — about 9.9 s into the replay counting from playback start
(frame −123), which is roughly 7:52 on an 8-minute in-game timer

Fox's Blaster shot clips both his own teammate (Jigglypuff) and the
opponent (Mario) on the exact same frame, purely because of how close
together they were standing — both take the same 2.0% chip damage
simultaneously. Blaster produces no hitstun ("Fox (SSBM)/Neutral special",
rev 1911180) and no `lastAttackLanded` update, so the attacker's side of the
replay shows
nothing at all. The victims' side splits: Mario's `lastHitBy` reads Fox on
that frame, while Jigglypuff's carries an invalid index — one of the broken
hits this tool exists for. Half of one laser is attributed by the game and
the other half isn't.

Worth noting: the tool's own attacker-resolution logic initially
mis-attributed this hit to Mario (both he and Jigglypuff were still
sharing residual hitlag freeze from an earlier, unrelated hit a couple
frames prior — Mario's own fair connecting on Jigglypuff at frame 469),
before a fix caught that a player who is *also* taking fresh damage on the
same frame can't simultaneously be the attacker of that frame. Good
real-world example of why "two players are frozen at the same time" isn't
enough evidence on its own — it took watching the actual replay to catch
what the frame data alone couldn't resolve.

The rule that made that mistake was later measured against the game's own
attribution on thousands of labelled hits, scored 11.8%, and was deleted.
This hit now resolves correctly to Fox through the laser itself: the replay
records every live projectile along with its owner, and Fox's shot is
within reach of Jigglypuff when her percent moves — a hit inside a single
shot's 3%, with Jigglypuff on the side Fox is facing. An intermediate
version resolved it with a dedicated laser rule keyed on Fox's firing
states; that rule was retired after measurement in favour of reading the
projectile's owner directly. Re-checked against the current resolver:
Jigglypuff → Fox via `projectile`, Mario → Fox via his own `lastHitBy`.

## The grabber's release hit

**File:** `D:\Slippi\doubles\2022-11\Game_20221121T212933.slp`
**Frame:** 6295 — 1:47.0 into playback (counting from frame −123), about
6:15 on an 8-minute in-game timer

Jigglypuff has Marth grabbed. She has just pummeled him and is probably
going for a forward throw when Mario falls from the top platform with a
back air that catches her with its strong hitbox. On the same frame Marth
is launched and takes 6%, and the game credits that 6% to Jigglypuff, not
Mario.

On video it reads as the back air hitting both of them, and that's how it
was first described here. The replay and Melee's own code say the game had
it right. When a player holding someone takes knockback, the game releases
the held player by hitting them with a hitbox of the holder's own — the
one in the holder's second hitbox slot (`ftCo_800DCFD4` in the Melee
decomp) — and credits that hit to the holder. Its damage is fixed by who
is holding: over the first 400 replays, all 28 releases from a Jigglypuff
dealt exactly 6%, as did every one from Sheik, Peach and the Ice Climbers,
while every release from Marth, Fox, Mario, Luigi, Captain Falcon, Falco
and Pikachu dealt exactly 2%. A direct hit on a held player looks different:
Melee halves it (`ftcoll.c`), which is why a Rest on a held player shows up
as 14%.

Marth's percent moves once, from 22.1% to 28.1%, and then holds while he
lands and does a getup attack; nothing else touches him. The tell is
hitlag: on that frame Jigglypuff and Mario each freeze for 6 frames, while
Marth freezes for none, because the release hit never actually connects
with him.

So the mistake here was the tool's. Move timing saw Mario's bair on an
active frame within reach and credited him, which would count the damage
against the teammate he was freeing. Over those 400 replays, releases were
getting either that wrong answer or none at all
(`scripts/audit-held-labels.mjs`, `scripts/probe-held-hits.mjs`,
`scripts/probe-grab-release.mjs`). The resolver now has a release rule — a
held player let go with damage but no hitlag was hit by the release, and
the holder gets the credit — and this hit resolves to Jigglypuff via
`release`.
