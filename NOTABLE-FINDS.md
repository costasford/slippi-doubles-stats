# Notable replays found during validation

Real doubles replays that turned up something genuinely interesting while
stress-testing the attacker-resolution tool against a large real-world
collection — kept here for reference (and bragging rights).

## Fox laser hits two players on the same frame

**File:** `D:\Slippi\doubles\2022-11\Game_20221121T210220.slp`
**Frame:** 471 (~0:10.1 into the replay, using frame-index -123 = playback start)

Fox's Blaster shot clips both his own teammate (Jigglypuff) and the
opponent (Mario) on the exact same frame, purely because of how close
together they were standing — both take near-identical chip damage
(Jigglypuff +2.1%, Mario +2.0%) simultaneously. Blaster produces no
hitstun and no `lastAttackLanded` update (confirmed via SSBWiki), so
neither player's replay data shows any trace of what caused it beyond the
raw percent change — genuinely invisible to frame-by-frame analysis, and
the kind of interaction you'd otherwise only catch by eye.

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
This hit now resolves correctly to Fox: scanning real replays for the
frame a laser item first appears identifies exactly which action states
mean "firing", and from there the shot is checkable — right character,
genuinely mid-Blaster, damage inside a single shot's 3%, and the victim
actually standing in the shot's horizontal path.
