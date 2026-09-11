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
simultaneously. Blaster produces no hitstun and no `lastAttackLanded`
update (confirmed via SSBWiki), so the attacker's side of the replay shows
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
