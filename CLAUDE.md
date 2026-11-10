# Working notes for this repository

`OUTSTANDING.md` is the state of the work: what stands, what is left, what has been
measured and rejected. Read it before proposing anything. This file is the *method*.

## Start here

1. This file.
2. `OUTSTANDING.md`: "Where it stands", then "What remains" at the end of "The path to
   100%", then whichever of sections 2b–2e and 8 the task touches.
3. `git log --oneline -12`. Every commit message records what was measured, including
   the proposals that were measured and rejected — that record is why the same bad idea
   is not tried twice.

**The goal.** Melee is fully decompiled and exhaustively researched; there is an
explanation for everything that happens in it. Every remaining error should be traceable
to a specific thing not yet understood about the game — and then it should be
understood. Coverage follows from understanding, not from tuning: a change that lowers
the error count without explaining anything is reported as exactly that.

**Working with the user.** Explain the reasoning as you go — why an approach is the right
one, not only what was done. Check in before anything non-trivial, and say what you have
started in the background.

## The rules that exist because they were broken

**Read the file before describing the codebase.** Every claim about what this project
already does, already models, or already reads is one `grep` away from being checked.
Asserting it from memory has produced the worst corrections here — "the stale queue is
not understood" when `src/staleMoves.mjs` documents it in forty lines, and "this project
reads ftCommonData off the disc" when it had measured those constants from replays. The
same goes for a premise inherited from a comment or a commit message: "a charged smash's
scaling is already inside range.max" went through two commit messages unchecked, and
`getMoveDamageRange` has no smash charge in it at all.

**A mechanic that would explain a puzzle is a hypothesis, not a finding.** Do not write
it into `OUTSTANDING.md` or a commit message until it has been checked against data or
source. The failures all had the same shape: find something real in the decomp, attach
it to an open residue, write the attachment down as established. The grounded knockback
clamp "explained" the 0.17 cluster until its value turned out to be 8.3, a velocity that
almost never binds.

**Attach the provenance to every claim, because a later session cannot tell.** This is
the rule the others exist to serve. Compaction does not lose what is on disk — but a
hypothesis written into `OUTSTANDING.md` as a bare assertion is read by the next session
as established fact and built on. That has happened twice here: section 2c carried "the
44/45 split is `atan2` rounding" and section 8d carried the clamp explanation, and both
were wrong — and both survived their own corrections elsewhere in the document until an
audit (e3bbc13) found them.

Where this project is at its best it is impossible to misread:

> *"The decomp does not give x1A4's value, so it was measured: over 799 games outside
> both scored slices, 7,685 hits…"*

That tells a reader exactly how much to trust it. "The split is `atan2` rounding" does
not. Say **measured over what**, **read off what**, or **inferred from what** — and if it
is none of those, say that it is a guess.

**A finding that lives only in a commit message is lost.** The next session reads
`OUTSTANDING.md`, not `git log`. 0eaddcc found how Melee picks between two hits on one
frame and said in its message that `OUTSTANDING.md`'s conclusion about those frames was
wrong; the document went on saying it until the audit. Anything a commit establishes or
corrects goes into `OUTSTANDING.md` in the same commit.

## Which file owns which mechanic

Written down because getting this wrong produced the worst correction in the project's
history — claiming the stale-move queue was not understood while `staleMoves.mjs`
documented it in forty lines.

| mechanic | file |
|---|---|
| stale-move queue, attack instances, `ft_80089118`; how often the rebuilt table is right, and what it misses (`scripts/probe-stale-misses.mjs`); when a move starts a new instance within a state — Bowser's Fire Breath by its flames (`breathInstance`); a shot that landed as the second of two hits on a frame, read off its shooter's `lastAttackLanded` (`staleSecondShot`); a Bowser's flame as a hit's projectile only while its hitbox lives, its first 20 frames (`FLAME_HITBOX_LIFETIME`); a prop never the projectile that hit — Ness's bat and yo-yo (`PROP_ITEM_TYPES`), as the resolver's `isProp` reads them, and Link's and Young Link's hookshots (`HOOKSHOT_ITEM_TYPES`, both tests asked through `propItemType`); each Ice Climber's landing pushed under its own attack instance, Nana's blocks and Blizzard puffs told from Popo's (`climberInstances`, `madeByNana`); a Samus bomb's hit read by the hitbox that landed it — its touch one hit list through its states 0-2 and its bounces, its explosion a new list out its first 18 frames — each credit booked under the bomb's state the frame before, or as its explosion where its timer ran out, with its frame (`bombPick`, `bombHits`, `bombBoom`, `bombBoomsNow`); the landing of an attacker hurt on the same frame, pushed where their `lastAttackLanded` turned to their move of the frame before, under a shot's own spawn instance where a shot of that move is gone beside a fighter hurt credited to somebody else (`uncreditedPush`, `hurtLanded`, `shotGoneBeside`, which the second-shot block shares); a Link's or Young Link's arrow not flying, a Samus missile gone off, in its state 2 or 3 the frame before, and a Sheik's needle not flying on the frame before, passed over by the projectile pick, none carrying a hitbox, a needle first listed on the hit's frame kept (`stuckArrow`, `ARROW_FLYING_STATE`; `samusExplodeBooking`, `SAMUS_MISSILE_EXPLODED_STATES`; `stillNeedle`, `SHEIK_NEEDLE_ITEM`, `NEEDLE_FLYING_STATE`, `SDS_NO_STILL_NEEDLE` turning it off); the pick asked out to `VANISHED_PROJECTILE_RADIUS` for a listed item too where the attacker is unfrozen in a pull (`PULLING_MOVES`), which makes no hitbox, so that the landing is booked to their item and not the pull (`pullPick`, pull-pick, the default since 8 Nov 2026, `SDS_NO_PULL_PICK` turning it off); a Link's or Young Link's bomb knocked out of its holder's hand by a hit, its landings pushing the holder's move and instance until it is next held (the spawn record's `drop`, `bombDropPush`); and every release of one from the hand — a throw's 1, a Z-drop, a bomb gone off in the hand, a knock — its holder's move on the release frame, the frame before's where he was hurt on it, its explosion staled by that move and its landings pushing it, until it is next held (the spawn record's `releases` and their `until`, `releaseOn`; read by `bombDroppedFactors` in `src/resolveAttacker.mjs`, a Young Link's passes each at the table before its own frame; bomb-release, the default since 8 Nov 2026, `SDS_NO_BOMB_RELEASE` turning it off and with it on `SDS_NO_BOMB_DROP_PUSH` alone no longer turning a knock off), and a Bob-omb's too, its hand states 7 and 8 (`releaseHand`, `BOBOMB_HELD_STATES`; own-bobomb, the default since 8 Nov 2026, `SDS_NO_OWN_BOBOMB` turning it off); the frames each item's landings were booked on (`landingsOf`, read by the pillar's hit list), and the spawn record's `nana` (`madeByNana`'s answer, read by `itemOwnFacing`); a carried fighter let go by their own mash, which books nothing, read off the breakout's mark on their Donkey Kong, ahead of the phantom's half and the captured fighter's release (`cargoBreakoutCarrier`); every push's record and every reset's frame kept by frame, `factor(..., { beforeOwnAttack })` reading the instance's latest record before the frame unless a reset falls between (`records`, `resets`, `recordsByFrame`); a Blaster's shot made only on its Loop's shot frame, and not on a frame where a laser of his own is first listed (`BLASTER_SHOT_FRAMES`, `blasterFiresOn`, `blasterShotListedOn`), read by `landHits`' firing test and exact damage's firing branch; and two Fox Blaster shots on one victim on one frame, both pushed (`blasterPairOn`, its `hiddenFreeze` a hand-kept copy of the resolver's `victimFroze`); the second-hit rule's attacker put in a state of move id 1 as their hit lands, read at the frame before where their `lastAttackLanded` turned to that move (`knockedLanding`, `second-hit-throw-move`), and let past the shield veto by that turn (`landedPastShield`, `second-hit-shield-landed`), a turn a shot made keyed by the shot (`shotOrState`); and a phantom's half pushed under the tipper's move as it lands, the frame before's for a tipper hurt on it, as shipped beside an item of theirs (`phantom-push-live-move`) — experiments, the default since 2 Nov 2026, `SDS_NO_SECOND_HIT_THROW_MOVE`, `SDS_NO_SECOND_HIT_SHIELD_LANDED` and `SDS_NO_PHANTOM_PUSH_LIVE_MOVE` turning them off; and a shooter frozen afresh, unhurt, by his own melee hit on a fighter beside him as a victim past them is hurt, the projectile pick asked so that his shot is pushed under its own instance (`meleeShot` in `landHits`; stale-melee-shot, the default since 6 Nov 2026, `SDS_NO_STALE_MELEE_SHOT` turning it off); every push the victim loop makes booked to the fighter it landed on, by frame, read for a KO's move and, since 9 Nov 2026, a doubles punish's and combo's move entry (`bookings`, `bookedOn`, through the resolver's `bookedMove`, both read by `landingMoveOf` in `src/doublesKnockouts.mjs`; `SDS_NO_PUNISH_MOVE_BOOKED=1` taking the entries off it); and a shooter or a phantom's tipper absent from the frame read unhurt rather than thrown on (`shooterHit`, `hitThen`); and the walk's cost, every answer the same — a frame nobody was hurt on passed over (`hurtOn`), each fighter's entry a frame kept in an array (`FrameRows`), each player's slots made once (`slotsFor`), `OUTSTANDING.md` 7a, "The cost"; and since 10 Nov 2026 the six misreadings the punish entries met, T1-T6 — a Nana's throw letting go of the fighter she threw, Popo in none and showing no landing of his own, pushed under her throw on the frame before (`nanaThrew`, `popoLanded`, `SDS_NO_NANA_RELEASE`), a Popo frozen in a hold (212-217) with no pummel hitbox out and his field and count standing read as frozen with the fighter he holds, the hit Nana's (`holderShared`, `CATCH_HOLD`, the window `getPummelHitFrame`'s; `SDS_NO_HOLDER_SHARED_FREEZE`), a Sheik's Vanish 13 or more frames into its timer on the hit frame passed over by the pick (`VANISH_ITEM`, `VANISH_HITBOX_FRAMES`; `SDS_NO_PICK_DEAD_ITEM`; 14 until 10 Nov 2026, when the merge's review found the hitbox cleared in its 13th Anim, `vanishHitboxFrames`, `SDS_NO_VANISH_CLEAR_13` restoring the 14 here and in the resolver's two windows), an attacker entering ReboundStop or Rebound as his hit lands pushed under his state the frame before (`reboundNow`, `SDS_NO_REBOUND_SWING_PUSH`), a Thunder Jolt's second article stamped with its owner's identity on the frame it is first listed, without the lookback (`JOLT_SECOND_ARTICLES`, `madeOnContact`; `SDS_NO_JOLT_SPAWN_IDENTITY`), and a captured fighter's release pushing nothing where the holder wrote move 1 on the frame (`releasedAsOne`, `SDS_NO_PUMMEL_END_RELEASE`); and the same day six readings off the residue's one-offs — a Nana's own fresh, unhurt freeze standing for her side's, so the pick and the shot are not asked (`nanaFreezeStands`, `SDS_NO_NANA_OWN_FREEZE`), Popo in an attack that shows no landing with Nana near, the hit hers (`popoLandedNothing`, `SDS_NO_POPO_NO_LANDING`), T2 for Nana as the holder (`nanaHolderFreeze`, `SDS_NO_NANA_HOLDER_SHARED`) and for either climber in a throw not yet let go (`holderSharedThrow`, `SDS_NO_HOLDER_SHARED_THROW`; `sharedFreezeIn`), no release while the victim still stands Thrown or the thrower is knocked loose unhurt (`throwNotLetGo`, `SDS_NO_THROW_NOT_LET_GO`, which leans on `nanaFreezeStands` for a Nana's throw's own hitbox), and a captured fighter not frozen afresh, the fighter her `lastHitBy` names hurt into a damage state, having held somebody on the frame before (`heldSomebody`: a hold, a throw, a cargo throw or the holding bit), read as his release (`ftCo_800DCFD4`, his slot-1 damage), neither the pick, the shot nor the phantom branch asked, the captured-release branch booking it (`capturedCutRelease`, `SDS_NO_CAPTURED_CUT`; which books the two Sheik pummel releases T6 had left unread) | `src/staleMoves.mjs`; `OUTSTANDING.md` 7a, "The stale table's misreadings the entries met, built: T1-T6", and "The residue's one-offs read: six readings of the table built"; 2e, "The older replays' open hits, read — the other thirty-three shipped"; "The full run's 21, built — fourteen shipped"; 2d, "A Donkey Kong's 10 as his cargo mashes free, dealt by nobody", and 2e, "The older replays' new residue, read — shipped", and "A tip hidden inside its victim's own freeze, and the stale table's missed throw push — shipped", and "A bomb staled by the move it last left the hand in — shipped", "A Sheik's needle lying still is no projectile to the stale table — shipped", "A fighter hit by their own Bob-omb — shipped", and "A landing booked to a fighter in a pull is their item's — shipped" |
| knockback, launch velocity, weights | `src/knockback.mjs` |
| the Sakurai angle as `ftCo_Damage_CalcAngle` resolves it, its ramp included (`SAKURAI_*`, `sakuraiGroundDegrees`), and where a launch points — its hitbox's angle read unsigned, laid up a sloped floor below tumble (`STEEPEST_FLOOR_DEGREES`, a bound inferred from launches, not read off a stage), an ice hitbox or a cape never ruled out — read where more than one candidate on a two-hit frame fits the launch's speed (`resolveViaTwoHitLaunch`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "A two-hit launch points the credited hitbox's way" |
| what the game does to a launch after the formula — the slide, bounce, jab reset, air cut and combine (`recordedLaunchSpeeds`, `combinedLaunchRange`), and the rules reading it (`launchModelFits`); a cape hit's launch, a fixed speed rather than the formula's (`CAPE_ELEMENT`, `CAPE_AIR_SPEED`, `CAPE_GROUND_SPEED`) | `src/knockback.mjs`; `src/resolveAttacker.mjs`; each fighter's traction in `src/data/ground-friction.json` |
| the crouch a hit resolves in, which cuts the freeze and the knockback alike (`crouchedAtHit`, put on the posts as `post.crouchedAtHit`), a normal Landing's among them, on the one frame its interrupt opens, by each fighter's landing lag and not out of AirCatch (`landingCrouch`, `crouchedOutOfLanding`) | `src/knockback.mjs`; the lag in `src/data/landing-lag.json`, read off the disc by `scripts/read-fighter-attributes.mjs --landing-json`; the pre-frame's state, stick and buttons read by `src/replayFlags.mjs` (`readPreFrames`) and kept beside the frame cache as `.cache/frames/*.pre.v8` |
| hitbox and hit-window lookups, the disc tables, throws; a state that carries the hitbox of the state before it (`CARRIED_HITBOX_STATES`: Luigi's Green Missile in flight; `SHEIK_CHAIN_CARRY`: Sheik's chain, its start's hitboxes kept through its states by `Ft_MF_SkipHit`), the state a move's own hit puts its attacker in (`HIT_STATES`: Rollout's `SpecialNHit`, the missile's `SpecialAirSEnd`; not the Shine's, whose Start lands its own hitbox and whose Hit states a reflection alone enters, the "Not built" record at `FOX_SPECIAL_HITBOX_STATES` in `src/resolveAttacker.mjs`), and where a state's hits land, keyed to the frame before on a trade (`scripts/probe-state-hits.mjs`); a hitbox's ground and air bits against a side (`hitboxReaches`), and the hitbox `getMoveHitboxes` keeps of several alike, carrying their bits' union and every copy's windows, a hitbox a script re-makes later out on its own frames (`remadeWindows`: Fox's and Falco's back aerial's 9s, re-made on frame 8); a state that, entered from another, keeps that state's hitbox and makes none of its own, keyed on the state before (`ENTRY_CARRIED_HITBOX_STATES`: Jigglypuff's Rollout between the ground and the air, 350 and 358, by `Ft_MF_SkipHit` with `Ft_MF_UpdateCmd`; `carriesHitboxesFrom`, `hasEntryCarriedHitboxes`, walked back to the state that made it by the resolver's `hitboxStateOf`); Nana's name-keyed lookups, by her own four names first and otherwise at the keys Popo's names sit at, and her supplements under "Ice Climbers" in the five name-keyed states (`nanaFramedata`, `nanaNameKeyedAs`); and a state's animation length, slippi-js's `totalFrames`, not checked against the figatrees (`getMoveAnimationLength`, read by `firefoxTravelAfter` for a Falco's Fire Bird charge, which has no disc windows); and Luigi's taunt, AppealR (264), playing subaction 239, whose 1 the lookups see (`APPEAL_SUBACTIONS`, `SDS_NO_APPEAL_HITBOX`) | `src/framedata.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped", and "The full run's 21, built — fourteen shipped" |
| the hits on a held, caught or thrown fighter that the sidecars' full run showed the rules answering wrong — a holder's pummel spent for move timing once it has landed in the window's pass (`heldPummelPhase`, `stoodPummelLanded`), the held split asked ahead of move timing where the one holder arrives at the window (held-split-arrived), the sole freeze in the held branch passing over the holder's shared freeze and hookshot (`soleFreezePassesHolder`), a dive's capture split, the diver a source on his windows alone (dive-split), held-half for a hurt hitter by the free fighter's own `lastHitBy` and for a thrown victim (held-half-record, held-half-thrown), a Blizzard puff spent unseen on a held fighter, halved (`heldHiddenPuffFits`), a thrown-back body's 8 swung out of a hold (`swungIntoVictim`), a held Link's own bomb exploding on the frame it first shows (`ownBombNow`); and on any victim, a Blizzard puff by its age in exact damage, by whether its hit truncates to 0 (`puffExactFits`), Luigi's taunt let through exact damage at move id 1 (`appealHitbox`), a Rollout's tip at its computed figure in `phantomExactFits`, and a throw's release figure offered only once the throw has let go (`releaseLetGo`) — each made the default on 6 Nov 2026 with an `SDS_NO_*` switch; and a held fighter's half landing a frame or more after the same hitbox's whole on a free fighter, its hitter standing frozen in between and his freeze reading as a countdown (the landing's own coinciding with it), the holder ruled out by the held fighter's own x221C_b0 (`resolveViaHeldHalfLate`, held-half-late, the default since 7 Nov 2026, `SDS_NO_HELD_HALF_LATE` turning it off); and a free fighter hit by their own Link's or Young Link's bomb, where `lastHitBy` and the record say nothing — the explosion's hitbox out, its swept reach or exact damage's item reach, its figure at the bomb's own factor, the victim's freeze the hit's own (`ownBombOnFree`, method `own-bomb`, the default since 7 Nov 2026, `SDS_NO_OWN_BOMB_FREE` turning it off), and by their own Bob-omb's explosion, its 25 out while its script stands short of its clear, read off its own lifetimer (79 or more on the hit frame's listing; the script and the timer both stand still while the bomb is frozen in its own hitlag), staled at the move of its last release (`BOBOMB_ITEM`, `bobombExplosionOut`, `releasedExplosionFactors`; own-bobomb, the default since 8 Nov 2026, `SDS_NO_OWN_BOBOMB` turning it off) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The full run's 25 wrong, read — not built", "The full run's 21, built — fourteen shipped", "A held fighter's half a frame late, and her own record of whose hit it was — shipped", "A free fighter hit by their own bomb — shipped", and "A fighter hit by their own Bob-omb — shipped" |
| a hitbox that cannot hit the victim's side, asked of the hitboxes a rule chooses among: its ground and air bits against the side the victim was on when the hits were checked, read off the state the hit put them in, nothing read for a victim thrown, let go, carried or command-grabbed the frame before, a held one taking its capture state's side (`victimSideAtHit`, `hitboxGroundAir`) | `src/resolveAttacker.mjs`; the bits off the disc by `scripts/extract-hitboxes.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read" |
| the damage on the frame a move is on — each disc window's damage (`getMoveDamageWindows`), read off the attacker's counter by every damage test (`damagesOutOn`; a frozen fighter's counter stands still, `counterOneFrameOn`); and a Link's or Young Link's down aerial after it lands, its hitboxes cleared and re-made thirty animation frames on with ext_attr figures off the disc, which exact damage alone reads, in the script's place (`dairRearm`) | `src/framedata.mjs`; `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "A Link's down aerial, cleared as it lands and re-made thirty frames on" |
| every attribution rule, and the ablation hooks | `src/resolveAttacker.mjs` (4,000 lines) |
| hits that cause no hitstun | `src/doublesFlinchless.mjs` |
| damage nobody dealt — the off-camera tick (`isMagnifyingGlassTick`: its third test, the tick's shape, refusing a 1.00 as the frame before's freeze runs out, a tip's half, and a fighter at 150% or more (`SDS_NO_GLASS_SHAPE_FREEZE_OUT=1` and `SDS_NO_GLASS_SHAPE_PERCENT=1` turning its two guards off)), a fighter's own move hurting them (`attachSelfDamage`, `isSelfDamage`), and a Donkey Kong's 10 as the fighter he carries mashes free, marked on his post, counted on its own line and taken off a hit it coincides with (`attachCargoBreakouts`, `isCargoBreakout`, `countCargoBreakouts`; answered as nobody's by `resolveViaCargoBreakout`) | `src/magnifyingGlass.mjs`; the rule in `src/resolveAttacker.mjs`; the self-damage read off the disc by `scripts/read-self-damage.mjs` into `src/data/self-damage.json`; `OUTSTANDING.md` 2d, "A Donkey Kong's 10 as his cargo mashes free, dealt by nobody", and 8h, "The glass's shape test refuses a tip's half, and 150% — shipped" |
| the frames the glass charges (`attachGlassCharges`), and a hit's damage with its point, a fighter's own move's damage and a breakout's 10 taken off (`hitDamage`) | `src/magnifyingGlass.mjs` |
| every reader of the replay's raw bytes taking its path or the bytes themselves, read through a `DataView` (`bytesOf`), so the web page reads a dropped file as the CLI reads a path; the post-frame's state-bit flags, which slippi-js skips (offscreen, hitlag, holding...), among them a held fighter's x221C_b0 — the fourth byte's 0x80, whether her credited hit was her holder's own, read by held-half-late (`flagByte(post.stateFlags, 4) & 0x80`; `OUTSTANDING.md` 2e, "A held fighter's half a frame late, and her own record of whose hit it was — shipped") | `src/replayFlags.mjs`; kept beside the frame cache as `.cache/frames/*.flags.v8` |
| the character a fighter is on each frame (Zelda and Sheik transform), `charactersOnFrame` | `src/replayFlags.mjs`; the byte kept beside the frame cache as `.cache/frames/*.chars.v8` |
| an item's misc bytes — a turnip's face, a Samus missile's type, a charge shot's launch and power (`readItemMisc`), and a turnip's exact damage from them (`resolveViaTurnip`), which rules a turnip in or out where exact damage stands aside for items (`turnipDamagesOf`) | `src/replayFlags.mjs`; kept beside the frame cache as `.cache/frames/*.items.v8`; the rule in `src/resolveAttacker.mjs`, the faces in `src/data/turnip-faces.json` |
| a rolled-back frame's items, cut to the final copy (`readItemCopies`, `attachFinalItems`): a rollback lists every copy's items, the same item twice | `src/replayFlags.mjs`; kept beside the frame cache as `.cache/frames/*.itemcopies.v8`; applied by the cache and by `computeDoublesStats`, which `cli.mjs` feeds |
| kill credit, death direction; the kill's last hit, read off the hit's own damage — the glass's tick, a fighter's own move and a breakout's 10 no hit (`killingHitFrame`, `hitDamage`; `SDS_NO_KILL_HIT_OWN_DAMAGE=1` reads the raw percent again); and the kill's move off the stock's last hit where none falls in the 300-frame lookback and the game's own credit names the killer — the stock's last damaging hit, a point the glass's shape test claims passed over, only if it left the victim in a damage, grabbed or command-grabbed state, named only if its lander is the killer (`lastHitThisStock`, `SDS_NO_KILL_HIT_WHOLE_STOCK=1` turning it off); and the lookback itself stopping at the stock's start and passing over the glass's points the same way (`killingHitFrame`, `SDS_NO_KILL_LOOKBACK_GUARDS=1` turning both off); and in doubles the kill's move off the killer's `lastAttackLanded` where it turned on the hit's frame (an Ice Climbers killer's Popo's or Nana's, where one alone turned), else the stale table's push for that landing, else the field as it stands (`killMoveOf`, reading `bookedMove`; `SDS_NO_KILL_MOVE_BOOKED=1` turning it off) — the reading exported since 9 Nov 2026 as `landingMoveOf`, which `killMoveOf` calls with its own switches and the punish's and combo's entries read through `entryMoveOf` (`SDS_NO_PUNISH_MOVE_BOOKED=1`), every KO the same as before; and in it since 9 Nov 2026, shared by the KOs and the entries, five readings of the landing read off the entries' residue — the table's booking over the field's turn where an attacker with no Nana landed on two fighters (`landedOnSeveral`; `SDS_NO_LANDING_BOOKING_OVER_TURN=1`), a climber's hit beside the other's release (`hitBesideRelease`; `SDS_NO_LANDING_RELEASE_AND_HIT=1`), a turn to move 1 named as move 1 where nobody else hurt on the frame names the attacker and his pushes are booked on no more than one fighter (~~"where the attacker landed on this victim alone"~~: the count does not ask which fighter, the merge's review of 9 Nov 2026 found), read off the posts as well as the bookings (`frozeByOwnHit`, `hurtBesideBy`; `SDS_NO_LANDING_TURN_TO_NO_MOVE=1`), and, where no field turned and the table pushed nothing, a phantom's half landing as the freeze runs out named by its tip where its tipper (no Nana) is in no attack (`phantomHalf`, `phantomTipMove`; `SDS_NO_LANDING_PHANTOM_TIP=1`) and a swing clanked into ReboundStop or Rebound named off the frame before (`reboundSwingMove`; `SDS_NO_LANDING_REBOUND=1`) — over the table's raw pushes (`bookingsOn` in `src/resolveAttacker.mjs`); and since 8 Nov 2026, at the owner's word, in doubles: a credited killer's last landing that caused no hitstun naming the move where no hit of his did (`lastLandingThisStock`, `SDS_NO_KILL_NO_HITSTUN=1`), a reflected projectile named by its reflector's state on the frame it came into his hands, read ahead of the field (`reflectorMoveOf`, `handOff`, over the resolver's `landedItems`; `SDS_NO_KILL_REFLECTOR=1`), and a KO naming no move labelled a grab release or by the item that landed it (`killLabelOf`, `moveLabel`; `SDS_NO_KILL_LABELS=1`); and in singles the walks starting where the dying run began, a star or up KO's stock falling 94-131 frames after (`dyingRunStart`, `SDS_NO_KILL_DYING_START=1`) | `src/doublesKnockouts.mjs`; `OUTSTANDING.md` 7, its "Un-parked" note, and 7a, "The page, and the stats definitions it settled", "A KO's move off the stale table's push", and "The KO move's last cases, read" and "... built", and "The KO reading's residue in the entries, read"; the check, `scripts/probe-kill-details.mjs`; the move's census, `.cache/debug/kill-move/net.mjs`, and since 8 Nov `.cache/debug/ko-census/` (`census.mjs`, `net-labels.mjs`, `singles-net.mjs`), and since 9 Nov `.cache/debug/punish-residue/` (`census-src.mjs`, `final-net.mjs`) |
| conversions and combos; a player's move entry, and a flinchless hit, taking the hit's own part in doubles, damage nobody dealt off it (`dealtMoveDamage`, read off `hitDamage`), and the glass's points charged beside a hit counted in its block (`withHits`); in doubles, a punish's opener where it opens with no hit — a grab's catcher, a teammate's catch excepted, else its first named hit (`openerAtStart`, `openWithFirstHit`; `SDS_NO_GRAB_OPENER=1` turning it off) — and a punish with no move typed by its opener; the opening-type ratios on opponents only, a teammate-opened punish typing nothing either (`_friendly`; `SDS_NO_RATIO_OPPONENTS_ONLY=1` turning it off); and since 9 Nov 2026, at the owner's word, in doubles a punish's and a combo's move entry naming the landing's move as the KO reads it, not the attacker's raw `lastAttackLanded` (`entryMoveOf` over `landingMoveOf`, both in `src/doublesKnockouts.mjs`; `SDS_NO_PUNISH_MOVE_BOOKED=1` reading the field again, for both) | `src/doubles{Conversion,Combo}Computer.mjs`, `src/doublesFlinchless.mjs`, `src/magnifyingGlass.mjs`, `src/punishOpener.mjs`, `src/doublesOverall.mjs`; `OUTSTANDING.md` 8h, "Off a hitter's figure in the stats too", and 7a, "The page, and the stats definitions it settled" and "A punish's move entries against the record"; the census, `.cache/debug/punish-move/census.mjs` and, on the built tree, `.cache/debug/punish-build/census-built.mjs` |
| who caught a fighter, on the frame they are caught, for the punish's opener: the game's holder bit newly set, else a Catch turning to CatchPull, else the holder bit standing; several catchers paired with everybody caught that frame by least total distance; only for a capture the resolver curates, and not where the victim froze afresh on the frame (`catcherOf`, `pairCatches`, `capturedState`) | `src/resolveAttacker.mjs`; the census in `.cache/debug/grab-opener/`; `OUTSTANDING.md` 7a, "The page, and the stats definitions it settled" |
| the web page: a client-side React + TypeScript page (Vite) whose Web Worker parses a dropped replay from its bytes and runs `src/` unchanged, imported as `@sds`; the report the page renders (`GameReport`), built from `computeDoublesStats`'s output by names, the in-game clock and joins only; the built worker checked against `src/` on every fixture, each KO's move id among what it compares since 8 Nov 2026 (`Kill.moveId`); slippi-js's version comparisons, made on every frame update, answered from a cache in the page's build (`src/shims/semver-memo.js`, aliased in `vite.config.ts`); a KO's label shown by name (an item by the decomp's It_Kind number, `src/lib/itemNames.ts`; "Grab release"), and the killing hit's own entry in its punish showing the KO's move or label (`buildReport.ts`), the build check comparing each KO's label too | `web/` (`src/worker.ts`, `src/buildReport.ts`, `src/report.ts`, `src/lib/itemNames.ts`, `src/shims/`, `scripts/check-build.mjs`, `vite.config.ts`); `web/README.md`; `OUTSTANDING.md` 7a, "The page, and the stats definitions it settled" |
| the disc: FST, HSD archives, subaction scripts; a hitbox's element by its number, in `HitElement`'s names (`ELEMENTS`, which the item readers share); its hit_grounded and hit_aerial bits, the last two of the command's fifth word (`spawn_hitbox_4`), into `src/data/framedata-disc.json` as `hitGrounded` and `hitAerial` (written by `scripts/build-framedata-disc.mjs`; an item's, the same two, printed by `scripts/read-item-scripts.mjs`); its `onCommand` hook, through which `scripts/read-hitbox-slots.mjs` reads every command that touches a fighter's hitbox slots, at the walk's own frames | `scripts/extract-hitboxes.mjs` |
| the disc: one move's subaction script command by command, each with its frame — when a throw lets go (command 20, index 0), its slots' damage, a smash charge, self-damage; a Blaster Loop's `set_cmd_var` (command 19, `cmd_vars[2]` the shot), decoded by a scratch copy, `.cache/debug/inv4-sleeping-puff-frames/dump-subaction-cmdvar.mjs`, not yet by the script | `scripts/dump-subaction.mjs` |
| the frame every throw lets go of its victim on, its script's loops walked (a throw that hits over and over runs them: Jigglypuff's down throw lets go on 63), and whether a throw had let go by a frame (`throwLetGo`: the thrower's counter advanced at the throw's rate, `throwerAnimation`; the file keys the climbers as Popo, `THROW_RELEASE_NAMES`; a throw only Nana makes read off her own posts, by the `group` each test takes); the frames Fox's and Falco's throws fire a shot on (`shotFrames`, `throwFiresNow`), by the script's own timer as `ftAction_80073240` runs it (`shotTimers`: every stop a wait until frame N, the timer N less the frame the stop before ran on, less the rate each update, the commands run at 0 or under, in float32) — the strict reading of the counter it replaced was a frame late on every throw at a whole rate | `scripts/read-throw-release.mjs` into `src/data/throw-release.json`; read in `src/resolveAttacker.mjs` |
| the throw-laser rule's bystander — a victim let go, CaptureCut or CaptureJump, in nobody's hands, for an owner with no Falco Blaster in reach (`LET_GO_STATES`, `throwLaserLetGo`) — and a Falco owner passed over where the victim's fresh freeze is one only a plain credited hit gives, below a body's 6, outside a hold pair and with no Blaster shot of his own near (`freezePlainNotElectric`, `inHoldPair`, `KIRBY_YOSHI_CAPTURE`, `blasterShotNear`) | `src/resolveAttacker.mjs` (`resolveViaThrowLaser`); `OUTSTANDING.md` 2e, "The older replays' new residue, read — shipped" |
| what lands on a thrown fighter on the frame their thrower is hit, in the order the game runs a frame — the script and the release first (`Fighter_procAnim`), then the hits, credited by the largest knockback, then the transfer: the throw's own hitbox coming out on it, or a pummel's (`ownHitOnLaunch`), the release and a hit (`releaseAndHit`, and for an unhurt thrower from the throw rule), a throw's own hitbox spent once it has landed (`throwHitboxUnspent`), and a striker's hits on the thrown fighter, halved or not (`strikerHits`), and the striker's share as any hitbox of its move out on the frame, halved, the rest the transfer exactly, where no third fighter shows a landing (`strikerHitboxes`, `transferFigures`, `thirdLanded`); an exact knockback tie between the own hit and the striker's, to the lower index (`ownHitTieLower`); a thrown-back body's clank or landing freezing its carrier 5 on a let-go, credited to the holder, stepping aside beside a second back-thrower or any Nana (`body-let-go`, `secondBackThrower`) | `src/resolveAttacker.mjs` (`resolveViaTransferFrame`); `OUTSTANDING.md` 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit", and "The older replays' new residue, read — shipped" |
| two hits on a thrown fighter whose one thrower is unhurt and has not let go — every hit halved but the thrower's own fighter hitboxes, a shot halved whoever's it is (`ftColl_80077C60`), the credit the larger knockback (split-thrown, `SDS_NO_SPLIT_THROWN`), and a thrown fighter knocked loose on the frame — thrown the frame before, in a damage state now, the frame's damage 6 or more with the credited hit not the holder's (`split-thrown-knocked`, by `knockedLooseHolder`); and the item-owner rule asking the two-hit rules first where another fighter shows a landing of their own within reach of the victim (`SDS_NO_ITEM_OWNER_DEFER`); and exact damage's holder exemption narrowed, a candidate in no throw beside a victim another player is throwing offered halved (`holdsThisVictim`, `thrownByAnother`) | `src/resolveAttacker.mjs` (`resolveViaTwoSourceSplit`, `resolveViaItemOwnerSignature`); `OUTSTANDING.md` 2e, "A shot and another fighter's hit on a thrown fighter: the larger knockback credited", and "The older replays' new residue, read — shipped" |
| a thrown body's own hitbox — every DamageFly script's hitbox 0 of 6, kept only on a fighter being thrown and credited to the thrower (`resolveViaThrownBody`, `THROWN_BODY_DAMAGE`), a tip of it read by the phantom rules for a flyer in a DamageFly state, or let go from a Thrown or cargo-thrown one, on the frame before the freeze began (`phantomExactFits`) — and the body's thrower (`throwerOf`); a thrown Nana a flyer too, her thrower walked back from her own Thrown state (`thrownBodyNana`, `throwerOf`'s `group`, `nanaBodyFreeze`, `tookBodyFigure`), a flyer hurt on the frame that booked its body's landing, its own `lastAttackLanded` turning to 1 (`thrownBodyBooked`, `itemOfTheirsOut`, `hitterDealtLess`), and a flyer hit by its thrower's shots, read as the throw-laser rule reads them where its `lastHitBy` names the thrower (`thrownBodyShots`, `throwShotCap`); and the flyer the thrown-collision rule reads, held to a DamageFly state on the frame before unless it was in a Thrown or cargo-thrown state then — a forward, back or up throw let go short of tumble makes no body (`DAMAGE_FLY_RANGE`); a partner hit mid-attack beside the body's victim, voiding its trade only with a hitbox out on the frame (`hitboxOutOneFrameOn`); a thrown-back script's own hitbox on its victim, six throwers' 8 (subaction 263, `T<thrower>ThrowB`, out from the frame the throw begins), read where the throw is cut short inside that frame (`swungFromHold`, `SWING_THROWERS`) | `src/resolveAttacker.mjs`; the scripts off the disc with `scripts/dump-subaction.mjs`; `OUTSTANDING.md` 2e, "A thrown body's own hitbox, read off the disc", "A throw let go short of tumble lands no body", "A partner caught mid-attack trades only with a hitbox out", "A throw begun and cut short inside one frame" and "The older replays' new residue, read — shipped" |
| a holder knocked into a damage state unhurt (`ftCo_800DE2F0`), whom no rule may name for the fighter they held — Ice Climbers aside, whose Nana shares the index (`knockedLooseHolder`; the `KNOCKED_LOOSE` stack `allow` reads, one entry per resolution); and that holder's own pummel landing on another fighter on the frame, every collision run before the knock, read by exact damage off the frame before and one frame on (`pummelKnockedLoose`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "A holder knocked into a damage state unhurt was not credited" and "A pummel landing as its pummeler is knocked loose" |
| a command grab's captured fighter, whose hits are halved as a held one's are (`commandCaptured`), and a dive caught as its diver is launched, handing its own slot-1 (`getReachTransfer`, off the disc), and a Donkey Kong's cargo throw begun on the frame he is launched, its slot-1 3 on the fighter he carries (`cargoThrowSlotFits`, through the same `getReachTransfer`), and the cargo-thrown states (271-274) paired with 361-368 only for a Donkey Kong, by the post-frame's character byte, at every `PAIRS` site (`pairHolds`, `cargoPairsDk`); a fighter caught in a dive, held as a grabbed one is on the frame its diver is launched, the striker's hit halved and the dive's slot-1 on top (`diveCaptureHold`, `diveCaptureTransfer`) | `src/resolveAttacker.mjs`; `src/framedata.mjs`; `OUTSTANDING.md` 8h, "The holding bit, read: command grabs", and 2e, "A grab caught as its grabber is launched"; 2d, "A cargo throw begun as its Donkey Kong is launched" |
| the disc: rebuilding the hitbox tables | `scripts/build-framedata-disc.mjs` |
| the disc: `ftCommonData` and the stale slot values, the cape's launch speeds | `scripts/read-ftcommondata.mjs` |
| the disc: each fighter's own attributes — traction, Kirby's star damage, the computed specials' figures (Luigi's Green Missile's, Mewtwo's Shadow Ball's charge among them), Peach's turnip faces and a thrown item's speed term (`ItemCommonData`), the Blaster's shot speed, Link's and Young Link's down aerial's bounce, countdown and re-made damage (ext_attr +0x4C to +0x60, `dairRearm`), and the normal landing lag, `co_attrs` +0xE4 (`--landing-json`, into `src/data/landing-lag.json`) | `scripts/read-fighter-attributes.mjs` |
| the disc: a fighter's articles, each state description's script decoded for the hitboxes it makes, their damage, knockback and element (Sheik's needle's, and the Links' bombs' contact, read as sources in the two-source split: `splitProjectileOptions`, `BOMB_SPLIT_BOXES`) (a state plays the description its `ItemStateTable` names, so each article is read with its count) — Samus's charge shot by level, her missile by kind (`samusProjectileDamage`), and its flying hitboxes' knockback and size, read as a source in the two-source split (`MISSILE_SPLIT_BOXES`, `MISSILE_HITBOX_RADII`); the Links' boomerangs by state (`boomerangDamage`); Mario's cape, Dr. Mario's sheet and Peach's Toad, which make none — props, their damage the fighter's own (`isProp`; the Toad's spore, which does, a 3); Ness's bat and yo-yo, which make none either, his own smashes' hitboxes doing the hitting (`PROP_ITEMS`); Link's and Young Link's hookshots, article 2, with no state descriptions at all, the grab's boxes the fighter's own (`HOOKSHOT_ITEMS`; the pointer 0 read by a scratch reader, `.cache/debug/inv4-shine-hit-rules/link-articles.mjs`, the script reading such an article from address 0 and printing "description 0: no hitbox"); each hitbox's bone and offset, read where an item's own hitbox is swept over the frame — a Thunder bolt's, an Illusion's, a Phantasm's, a Link's or Young Link's bomb's by state (`itemHitboxReached`, `BOMB_HITBOX_RADII`); a script's loops, printed as they stand — Young Link's bomb explodes three times (`YOUNG_LINK_BOMB`); Samus's bomb's explosion, its hitbox out 18 frames of the 80 it stays (`samusBombExplosionOut`); Mewtwo's Shadow Ball by its state (`SHADOW_BALL_DAMAGE`), and its forward throw's ball, state 9, a 1 (`SHADOW_BALL_THROW_DAMAGE`); a Pikachu's jolt companion's two 7s, which a reflection does not halve, its script making them again (`PIKACHU_COMPANION_DAMAGE`); and the common items' archive, `ItCo.usd`, its articles by item kind — the Beam Sword's thrown hitbox, read as a turnip's flight is (`THROWN_COMMON_ITEMS`); a Yoshi's star's 1, read through age 15, the star destroyed as its animation ends and gone at 16 (`yoshiStarFigure`, `yoshiStarSpent`, `YOSHI_STAR_HITBOX_LAST`); Kirby's Final Cutter wave's 6 (`finalCutterWave`); a Bob-omb's (article 6, seven descriptions) explosion, description 3, a 25 made on entry and cleared in its second unfrozen Anim (the script walk's frame 3: `it_802799E4` subtracts before it runs, so a command at the walk's frame N runs in the item's Anim N − 1, as a Link's and Young Link's explosions are read too), and its contact's 25 (`BOBOMB_EXPLOSION_DAMAGE`); Peach Bomber's explosion by its state, 16 and 18, on its second listed frame (`peachBomberFigure`, `PEACH_BOMBER_LANDS`); PK Flash's explosion, (u32)(charge × 0.35 + 1) set once, and Din's Fire's, (u32)(charge × 0.17 + 3) set every update, the charge counted off the replay (`pkFlashFigure`, `dinExplosionCount`, `explosionCharge`, `explosionFigure`; `PK_FLASH_HITBOX_LAST` and `DIN_HITBOX_LAST`, bounds a guess and read off the hits — `DIN_HITBOX_LAST` read off the game since, 9 Nov 2026: the explosion's script, advanced twice on the frame it is made and never frozen, its waits counted from 0 because its state description has no animation, out on its first four listed frames, lifetimer 58 to 55; `PK_FLASH_HITBOX_LAST` checked the same day, three frames wider than the game's 0 to 13 and every hit inside); the PK Thunder ball's 8, made and landed on one frame (`pkThunderFired`, `PK_THUNDER_DAMAGE`); the Illusion's and the Phantasm's boxes by state, a Mario fireball's, a Vanish's and a PK Fire pillar's by its clock, as split sources (`ILLUSION_SPLIT_BOXES`, `MARIO_FIREBALL_SPLIT_BOX`, `VANISH_SPLIT_BOX`, `PILLAR_SPLIT_BOXES`); a Samus missile's exploded descriptions, 2 and 3, which make no hitbox (read in `src/staleMoves.mjs`); and an item hitbox's rehit timer, `x40_b4`, the create command's sixth word's top byte, 16 on the pillar's and the bolt's (`PILLAR_REHIT_FRAMES`; printed by a scratch copy of the script, `.cache/debug/build-C-r2-ris-rehit.mjs`, not yet by the script) | `scripts/read-item-scripts.mjs`; the figures in `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped" |
| a Samus bomb's touch after it bounces — re-made at `ItemAttr` `x58` of its damage, a whole number, staled again — read off the replay's velocity in its falling state, and not where its timer has run out (`samusBombBounced`) | `src/resolveAttacker.mjs`; `x58`, `x10` and `x14` off `PlSs.dat` article 0 by a scratch reader, `.cache/debug/wf-f777-itemattr.mjs`, not yet by a script here |
| a Ness's PK Fire pillar's figure by its own clock — its steps since it was made, the frames its timer fell, a hit taken while frozen not one (`pillarClock`): its bolt's 2 on the frame it is made, its 3 for its first 7 steps, its 2s, made once, from its 8th, each staled as the queue stood when it was made (`pillarFigure`); and a bolt whose hit truncated to 0, flying on with no pillar, fitted at its 2 under 1 (`boltUnderOne`); a pillar as a split source only where it can still land on the victim, not on its hit list under its rehit timer (`pillarCanLand`, `PILLAR_REHIT_FRAMES`, off the stale table's `landingsOf`); and two of one Ness's PK Fire objects summing to the damage in exact damage, a pillar new on the frame read only where nobody else near it was hurt (`pkfire-pair`, `pillarBoltElsewhere`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2d, "A PK Fire pillar's figure, by its own clock", and 2e, "The older replays' open hits, read — the other thirty-three" |
| a fighter's four hitbox slots run frame by frame as the game runs them, for Ness's slot 0 left live by his yo-yo's rehit timer after his release's own clear — the state changes' `Ft_MF_SkipHit` and `Ft_MF_UpdateCmd` (`TRANSITIONS`), the `anim_start`s (`ANIM_START`), the yo-yo's arming (`landedOnSomebody`), the build checked against the `lastHitBy` it read (`simulationOf`) — read by `lingeringSlotOn`, and the rule that reads it, asked last (`resolveViaLingeringSlot`, `stateBeganOn`) | `src/lingeringHitbox.mjs`, `src/resolveAttacker.mjs`; the commands off the disc by `scripts/read-hitbox-slots.mjs` into `src/data/hitbox-slots.json`; `OUTSTANDING.md` 2e, "The older replays' last two open hits, read — shipped" |
| a tip past the reach, credited where its fighter's was the only hitbox out on the freeze's first frame (`soleHitboxOut`, in `phantomExactFits`); a held fighter's hit read off its lander's own `lastAttackLanded`, a thrown body, a star and a Kirby's Stone refused (`resolveViaHeldLanding`, `KIRBY_STONE_STATES`); exact damage's fit overruled by the launch where the frame wrote one, on a free victim, for a fighter's own move (`exactLaunchOverrule`, `launchWritten`); a phantom's candidate hurt or clanked on the freeze's first frame read at the state before, a step on at its counter's own rate (`phantomCandidateReads`, `counterOneFrameOnAtRate`), refused where the posts show the state changed before the collisions (`changedBeforeCollisions`, `AERIAL_STATES`), and the look-back dropped to that first frame (`phantomCandidateReads`' `last`); and a phantom's tie of two or more fits narrowed by the fits' own records, a fit dropped whose half's write on the landing frame had to show and did not, his last victim (`x2094`) inferred backward off his own record, answered only where one fit is left (`phantomTieNarrowed`, `phantomHalfUnwritten`, `tieBusy`; `phantom-tie-landed`, the default since 2 Nov 2026, `SDS_NO_PHANTOM_TIE_LANDED` turning it off) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The last three past the reach", "The older replays' new residue, read — shipped", and "A phantom tie narrowed by the record that had to speak — shipped" |
| an exact-damage tie narrowed by the record: the one fit whose `lastAttackLanded` turned on the frame, where the record can speak (`exactTieLanded`, `tieLandedReads`), and a fit whose swing stood frozen at the state and counter it last hit the victim on, dropped (`exactTieSpent`, `tieFitSpent`), both in `narrowExactTie`; and a swing that clanked on the frame, read by the launch rule at the frame before by its windows out (`launchRebound`, in `launchFits`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read" |
| a catch release past `CATCH_RELEASE_RADIUS`, read by the grabber's `lastAttackLanded` turning to 1, the victim free the frame before and nobody else showing the catch (`releaseBooked`, in `resolveViaCatchRelease`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read" |
| the two-source split's none-alone test asked where only fighters' hits are sources: two hits where no candidate's one option deals the whole sum, whatever the freeze says, refused beside a source the option table cannot hold (`splitNoneAlone`, `splitUnlistedSource`); and an item's tip landing as the freeze it began runs out, on a frame the victim's own attack freezes them again for longer than any knockback hit of the frame's damage could (`itemTipRefreeze`, in `resolveViaItemTipHit`); and the phantom rule standing aside on the general path where the item tip rule fits another owner's item alone, the items whose hitbox cannot be out on the freeze's first frame left out — a Fox's laser, a needle not flying, a Vanish past its 13 frames (`phantomBesideItemTip`, `tipHitboxCouldBeOut`, `ZERO_KNOCKBACK_ITEMS`, `VANISH_TIMER`, the item tip rule's `hitboxOutOnly`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read", and "The older replays' new residue, read — shipped" |
| the two-source split's opposite credits narrowed by the launch the frame wrote: a split dropped where its credited hit's own box could not have written it — a fighter's at its damage as set with the windows it has out, a shot's at its staled damage's whole number — an exact tie keeping both fighters (`splitLaunch`, `splitLaunchPick`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' last two open hits, read — shipped" |
| a fighter caught and struck on one frame — the grab step run before the attack step, the hit on them halved as a held fighter's, its knockback the unhalved hitbox's, uncrouched, the catcher knocked loose unhurt (`resolveViaCaughtAndStruck`, `CATCH_STATES`, `launchModelFits`' `ctx.caught`); and exact damage's reach for a partner hurt on the frame whose `lastHitBy` names the victim, widened to the victim's own move's, its window out (`tradeReach`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped" |
| a Sheik's needle made on the hit frame and landing inside it, her stored count rebuilt off the replay (`needleMadeNow`, `needlesStored`, `NEEDLE_SPAWN_REACH`, `anotherLanded`); a vanished needle's reach a frame's velocity on, and `needleOnBody`'s record standing at 18 by her combo count (`needle-swept-reach`); a needle gone past the radius as a split source by its owner's record (`needleLandedByRecord`, `NEEDLE_LANDED_RADIUS`); a Vanish over its thirteen frames (`vanishLanded`, `VANISH_REACH`, `vanishHitboxFrames`); and a Mario's fireball as a split source (`fireball-split`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped" |
| two Fox Blaster shots landing on one frame where neither alone is the damage, credited to the older shot's owner, a decomp inference (`resolveViaTwoBlasterShots`, method `two-blaster-shots`; the pair the stale simulator's, `twoBlasterShots`) | `src/resolveAttacker.mjs`, `src/staleMoves.mjs`; `OUTSTANDING.md` 2e, "The older replays' new residue, read — shipped" |
| an item's own travel where its owner faces away — a star's, a puff's, an Ice Shot's — its maker Nana where the spawn record says so (`itemOwnFacing`, `itemTravelsAtVictim`); a Blizzard puff's and a sliding Ice Shot's timer, checked before it falls (`tickLifetime`, `naturalExpiryThreshold`, `dyingPuffCap`); a star's fit standing aside beside a puff (`yoshiStarBesidePuff`); a hidden puff's tip as the freeze runs out (`resolveViaHiddenPuffTip`); a boomerang let go and landed on one frame, and its hitbox staled as each state makes it (`boomerangMade`, `boomerangLetGoDamage`, `boomerangMadeFactors`); and a dropped bomb's explosion at the drop move's factor (`bombDroppedFactors`); and a Link's or Young Link's bomb whose explosion is spent, which no longer stands exact damage aside by its contact range (`spentBomb`, through `bombExplosionSpent`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped", and "The older replays' new residue, read — shipped" |
| a laser made, tipped and spent inside one frame, never listed — the Falco's tip half credited to him (`resolveViaUnlistedShotTip`, method `unlisted-shot-tip`; the other fighters' item-making moves, `ITEM_MAKING_MOVES`; the lasers whose tip can freeze or whose hitboxes nothing here has read, `TIPPING_LASER_TYPES`; every laser kind, `LASER_ITEM_TYPES`; the move test, `makesItemIn`) | `src/resolveAttacker.mjs`; `OUTSTANDING.md` 2e, "A Falco laser made, tipped and spent on a shield inside one frame — shipped" |
| the disc: how fast a thrown item leaves the hand — `PlCo.dat`'s item-throw table (a speed, angle and scale a throw motion), each fighter's two throw multipliers, each item's throw-speed multiplier and fall; read where an item thrown from the hand lands on the frame it is thrown (`throwSpeedOf`) | `scripts/read-item-throw.mjs` into `src/data/item-throw.json`; read in `src/resolveAttacker.mjs` |
| the disc: the reflectors' multipliers and the lasers' item scripts — their hitboxes' offsets, knockback and element (a throw's shots are electric, Fox's Blaster shot has no knockback and so freezes nobody), and the scale a laser's beam stretches to (`FoxLaserAttr`); Mario's cape and Dr. Mario's sheet as reflectors, their ReflectDesc at ext_attr +0x60, 1.5 (`capeMultiplier`, `CAPE_REFLECT_MULTIPLIER`; read with a scratch reader modelled on the script, `.cache/debug/opC-cape.mjs`, not yet by the script); a shot reflected inside the frame it was made, its maker's hand put first (`reflectedAtBirth`, `projectileMaker`); and two owners' lasers narrowed to the one whose record turned and whose lasers reached this victim alone (`laser-landed-record`, in `resolveViaItem`) | `scripts/read-reflection-data.mjs`; the beam read in `resolveViaItem` (`inLaserBeam`); the rest in `src/resolveAttacker.mjs`, `OUTSTANDING.md` 2e, "The older replays' open hits, read — the other thirty-three shipped" |
| the disc: the stages' camera bounds (where the glass counts) and blast zones | `scripts/read-stage-bounds.mjs` |
| where a fighter's parts, hitboxes and hurtboxes are on a frame, posed off the disc (joint trees, figatrees, hurtbox tables, the executable's motion-state table) and tested as the game tests a hit — a tool for reading a hit, read by no rule (`fighterOnFrame`, `hitClearance`) | `scripts/lib/geometry.mjs`, with `scripts/lib/disc.mjs`; `OUTSTANDING.md` 2e, "A geometry reader" and its "Since" note |
| the accuracy harness | `scripts/measure.mjs`, `scripts/validate-instance-truth.mjs`, which counts a Kong Karry breakout's frame apart, not scored (`isCargoBreakout`; `scripts/measure.mjs` prints the merged count where it is not 0); the hits its three kinds do not score, each scored in a kind of its own with its truth named — an unrecorded broken hit whose instance a live item or post of its carrier holds on the frame, a hit whose record names nobody, a `lastHitBy` naming its own victim, a frame past a sidecar's first difference — and the frames counted as no hit read against the record and the freeze (`scripts/lib/more-kinds.mjs`; `liveCarrier`, `askMore`, `noteAside`; `OUTSTANDING.md` 3, "Every hit scored"); the older replays', `scripts/validate-precision.mjs` — its victim-state gate, every hit the gate leaves out asked in a second pass on a copy of the frames (`offGatePass`), and a replay that carries the record skipped off its Game Start (`gameStartSettings`); the older replays' residue, their errors against `lastHitBy` and the labelled hits left open put into a pseudo-arm the census reads, and the labelled hits off the gate answered wrong or left open into one of their own, `.cache/older-offgate-<arm>/`, `scripts/older-residue.mjs` |
| the older replays' Dolphin truth: a replay regenerated in Slippi's playback build, which writes the attack-instance record into it — queues of games hard-fast-forwarded, three Dolphins at a time, hidden, each under a user folder of its own in `.cache/dolphin-oracle`, never the installed configuration (`scripts/regenerate-replays.mjs`); a regenerated game compared with its original (`compareReplays`), its record kept alone in a sidecar under `.cache/oracle-records` (`extractRecord`) and grafted back onto the original's own frames, before the game's first difference only (`graftRecord`, `trustBoundary`); and the instance harness scoring the older replays that have one (`--records`) | `scripts/regenerate-replays.mjs`, `scripts/lib/regenerated-record.mjs`, `scripts/validate-instance-truth.mjs`; `OUTSTANDING.md` 3, "A truth for the older replays: Slippi's playback build regenerates them with the record — measured, not run", its "The 10% sample, regenerated and scored" and "The rest, regenerated and scored"; the held-fighter census over every replay with a record, `scripts/probe-held-mechanisms.mjs`, 2e, "The full run's 25 wrong, read — not built" |

## Measuring

- `node scripts/measure.mjs D:/Slippi/doubles --workers 6` — the whole collection,
  **~11-13 minutes**, sharded, frame-cache backed. This is the harness. Use it. (About 16 minutes at 8694f55,
  22 Oct 2026, the resolver having grown.)
- `node scripts/validate-precision.mjs D:/Slippi/doubles --from A --limit B --workers 6` — the older replays,
  scored against `lastHitBy`. `--workers` shards it as `measure.mjs` shards its harness and writes the same files and
  lines one process writes (checked byte for byte over replays 0-600, 22 Oct 2026); six workers take 0-600 from 283 s
  to about 140 s, and twelve took 163 s. Since 31 Oct 2026 it takes every damage frame: what its victim-state gate
  takes prints first, as it always has, and the hits the gate leaves out — flinchless, and a fighter in ThrownF, ThrownB,
  ThrownHi or ThrownLw — follow in a section of their own after the line `ALL`, asked in a second pass on a copy of the
  frames, their answers in `<SDS_ANSWERS>-offgate`, and the first 400 of each kind answered wrong, left open, given no
  player or whose call threw (a kind's throws capped apart) in `precision-flinchless-thrown.json`. It skips a replay that
  carries the record, by the instance harness's own version test read off the Game Start, so `--from 1700 --limit 3000`
  scores the 103 replays there too old for it, in about 90 s at four workers. Over 0-600 at four workers the extended
  harness took 4 min 53 s, and 4 min 29 s with its review's fixes, against HEAD cd4dcb1's 3 min 47 s, one run each
  (`.cache/debug/hx/p2/`, `.cache/debug/hx/fix/p2/`); single-process the second pass took 80 s beside a 260 s load and a
  156 s first pass (`.cache/debug/hx/order/out-0-600/summary.txt`; `OUTSTANDING.md` 3, "The older replays' harness takes
  every hit").
- **Where a run's time goes** (measured 22 Oct 2026 with scratch profiles): about 70% loading the frame cache — a
  replay's entry is 15-17 MB, read off the disk in about 50 ms and rebuilt by `v8.deserialize` in 210-280 ms — and about
  30% the resolver, about 107 ms a replay with the record masked. About six loads at once saturate this 12-core, 16 GB
  machine, so more workers, or the two harnesses side by side, buy nothing.
- **Timing the page** (9 Nov 2026, `OUTSTANDING.md` 7a, "A punish's move entries against the record, built", its
  cost): build the worker once per tree (`.cache/debug/stale-speed/vite.src.config.ts`, `@sds` pointed at that tree's
  src), and time the builds in ABBA order on a machine checked quiet. This machine slows run by run as it heats (eight
  runs of the same ten games went 3.49 s to 5.72 s), so strict alternation flatters whichever build goes first: base
  first, a change whose cost ABBA order could not resolve (some 2% expected) read as 13-19% slower on the first round. Another session's census swings the wall
  clock 2× on its own.
- **A probe that wants some characters' games** asks `scripts/lib/replay-index.mjs` first: `replayIndex(root)` gives
  every replay in walk order with its players — built once in about a minute, kept in `.cache/replay-index.json` —
  and `replaysWith(rows, ...names)` the ones with those characters, so it opens 23 Mewtwo games rather than 5,362
  (`probe-shadow-ball.mjs`: 15 s, against 10-15 minutes reading every replay).
- **A second scored set, `D:/Slippi/2026-10`** (24 Oct 2026): 252 doubles games recorded by Slippi 3.19.1, every one
  carrying the record (and 32 singles, which the harness skips), kept apart from `D:/Slippi/doubles` at the user's
  choice so that collection's walk order, and every range here, stays as it was — and 45 more doubles games since (30 Oct
  2026), 297 in all, sorting after the first 284 replays so that every walk index before them stands. Measure it beside
  the main run with `node scripts/measure.mjs D:/Slippi/2026-10 --workers 6`, keeping its six files apart as the main
  run's are, and
  census it with `node scripts/census-residue.mjs <arm> D:/Slippi/2026-10 --list`. A probe that reads it takes its own
  index file, `replayIndex("D:/Slippi/2026-10", ".cache/replay-index-2026-10.json")`: given another root, the default
  index file is rewritten for it.
- **The older replays scored against a regenerated record** (5 Nov 2026): `node scripts/regenerate-replays.mjs
  D:/Slippi/doubles --every 10` regenerated a tenth of them, 414 games, in 7,338 s (`--walk i,j,...` for chosen ones;
  a game with a sidecar already is skipped, so a run picks up where the last left off), and `node scripts/measure.mjs
  D:/Slippi/doubles --workers 6 --records` scores every one with a sidecar — 418 in 167 s — on the original's frames,
  the record grafted on before each game's first difference, and under `SDS_ANSWERS` its answers files are
  `answers-records-<from>-<limit>.json`. It runs Dolphin on
  this machine: the full run, some 18 hours, is the user's call, and nothing else that loads the machine should run
  beside it. *Run since (6 Nov 2026): the other 3,730 games in 56,730 s, 598 frames a second, so that every older
  doubles game but five (walks 282, 3124, 3153, 3360 and 4563, ending before frame 0) has a sidecar, 4,154; `--records`
  scores them all in 1,067 s at six workers. Nothing needs Dolphin again unless a game is added or a sidecar re-made.*
- `scripts/diff-variants.mjs` parses replays without the cache and takes **hours** over
  the same range. It answers hit-by-hit transitions; do not reach for it when
  `measure.mjs` answers the question.
- Sweep on a subset (`--limit 200`) and confirm the winner over the whole collection.
  Do not queue five full-collection arms to answer a yes/no question, and never
  re-measure a baseline that was measured minutes ago.
- **`--limit` is an END INDEX, not a count.**
- Only **1,203 of 5,362** replays carry an attack-instance record to score against, and
  they sit at walk indices **1743-2939 and 5356-5361** (counted off `.cache/replay-index.json`, 31 Oct 2026; this said
  1700-2999, which also holds 103 replays too old for the record, at 1700-1742 and 2940-2999, that neither harness
  scored until `scripts/validate-precision.mjs` took them, 31 Oct 2026, as the fourth range `--from 1700 --limit 3000`).
  A probe run over indices 1-300 scores nothing against the record. *(Since 5 Nov 2026 the older games with a
  regenerated record — 4,154 since 6 Nov 2026, every one but five, 299 of them below walk 300 — are scored with `--records`; a probe reads that record only
  through `graftRecord`, `scripts/lib/regenerated-record.mjs`.)*
  Probes that take `lastHitBy` as the truth instead work on any replays —
  `probe-launch-speed.mjs` does, and many other `probe-*` scripts; check the one you use.
- **What the harness measures.** It blinds the resolver to the record it scores against
  (`SDS_DISABLE_METHODS=instance`, `validate-instance-truth.mjs:67`), so its figures say
  whether the rules stand alone — which is what the 4,159 replays too old to carry a
  record depend on — not what ships on a 3.16+ replay, where the record answers ahead of the
  rules, behind only the glass, a fighter's own move or bomb, a Kong Karry breakout and the raw
  `lastHitBy` (`OUTSTANDING.md` "The path to 100%", (a), its 1 Nov 2026 note).
- **A run from a worktree measures the worktree's code only if its path says so.** A worktree's `.cache` is a
  junction into the main checkout's, so a script run from a working directory under `.cache` that reaches the
  harness or `src/` by a relative path (`../../scripts/measure.mjs`) resolves into the main checkout and runs main's
  code, whatever the worktree holds. Both arms of a comparison then run the same tree and agree by construction: the
  one-offs' captured-cut routing was "re-scored with no answer moving" that way at 4b55e77 and measured nothing
  (`OUTSTANDING.md` 7a, "The residue's one-offs read", its strike; found 10 Nov 2026). Run a worktree's harness by
  absolute path from the worktree's own root, and print `git rev-parse --short HEAD` of the tree a run loads, as
  `.cache/debug/table-fix/run-arm.sh` does.
- **Keep each arm's output, because the next run destroys it.** `measure.mjs` writes six
  fixed-name files into the repository root (`instance-errors.json`, the three
  `instance-open*.json`, `instance-flinchless-diag.json`, `instance-unrecorded.json`) and
  has no output-directory option — seven since 7 Nov 2026, `instance-more.json` holding the
  errors, open hits and no-player answers of the kinds `scripts/lib/more-kinds.mjs` scores
  apart (`OUTSTANDING.md` 3, "Every hit scored"). Redirect each arm's summary to `.cache/<arm>.txt` and
  copy its seven files to `.cache/<arm>/` before starting the next. A lost open list meant
  the hits `MOVE_DAMAGE_CEILING`'s 1.01 arm leaves open could not be listed until the
  other arm was re-run.
- **Net per method, not just totals.** `diff-error-lists.mjs` nets the error lists only:
  a right answer that becomes an open one is invisible to it, so compare both arms'
  `instance-open-labelled.json` as well. And read both arms' per-method tables before
  concluding anything. `MOVE_DAMAGE_CEILING` at 1.01 netted twelve right answers lost;
  the tables showed move timing withdrawing 452 answers and other rules answering 445
  again. `node scripts/net-arms.mjs <baseline arm> <arm>` does all of this for two arms
  kept under `.cache`: the ALL rows, every method that moved, and the error and open lists
  hit by hit.
- **Which rule answered a hit** is recorded only when the answer was wrong. To see who
  answers the hits two arms disagree on — the ones a change would cost —
  `node scripts/probe-answering-rule.mjs <arm A> <arm B>` re-runs the resolver on those
  frames, blinded as the harness blinds it, under whatever `SDS_*` switches are set.
- **Every answer, hit by hit.** A change can move many right answers between methods with
  every total and every list staying put — taking the glass's point off a frame's damage
  moved 133 that way (`OUTSTANDING.md` 8h). `SDS_ANSWERS=<dir>` makes both harnesses, and
  `measure.mjs`'s workers, write every answer they give to `<dir>` — the older replays'
  harness its hits off the victim-state gate to the sibling `<dir>-offgate` (since 31 Oct
  2026) — and `node scripts/diff-answers.mjs <dir a> <dir b>` lists every hit whose answer or
  method changed, by transition; run it on the `-offgate` pair as well.
- **Two hits on one frame show in the freeze.** The victim's hitlag is
  `floor(d/3 + 3)`, d the largest single hit's whole damage (`ftColl_80076640` keeps the
  largest truncated damage of the frame's hits in `x183C_applied`, whichever hit wins the
  credit, and their sum in `x1838_percentTemp`) — times 1.5 where the **credited** hit, the
  largest knockback, is electric, whichever hit the damage came from (`ftColl_8007A06C`), and
  cut to 2/3 for a victim crouching when the hit resolves (`OUTSTANDING.md` 2b) — so a victim
  neither crouching nor shocked who froze 6 after taking 12.24 was not hit once for 12.24 (that
  freezes 7).
  Check a ceiling-band hit this way before calling it anything else (`OUTSTANDING.md` 2e).
  Two traps in it, both measured (`scripts/probe-freeze-truncation.mjs`): d truncates the float
  the hit landed, and a staled hit lands a hair under the whole number the percent shows (a Fox
  back aerial at 0.79999995: 11.9999990, shown as 12.000000, freezing 6); and the crouch the hit
  resolves in is set on the hit's own frame, from that frame's inputs, so the frame before is
  wrong about it both ways (`scripts/probe-crouch-at-hit.mjs`). Read the sum both ways, and the
  crouch off `post.crouchedAtHit` (`OUTSTANDING.md` 2b), before calling a freeze impossible for
  one hit. And a hit overwrites its victim's hitlag, so on a fighter already frozen it can read as
  a countdown — one below the frame before, the hit's own freeze (`victimFroze`,
  `scripts/probe-hidden-freeze.mjs`; `OUTSTANDING.md` 2b) — before calling a victim unfrozen. And so does a landing its
  lander's: `Fighter_procCollResolve` sets a frozen lander's freeze to the landing's own, not the longer, so a hitbox
  that lands while its owner's freeze counts down — a frozen fighter's box is live and still — reads as a countdown
  where the two coincide (21 of 21 falls of 2 or more, over the native-record games at walks 1743-2939, Ice Climbers left out, fell to exactly hitlag((int) d); `OUTSTANDING.md` 2e, "A held
  fighter's half a frame late, and her own record of whose hit it was") — before calling a fighter's landing
  impossible because their freeze did not start afresh. And a Fox laser freezes
  nobody, where a Falco laser freezes its victim (`OUTSTANDING.md` 2d, measured over every replay): a Fox laser's hit
  shows in no freeze. And on the frame a throw lets go, its release lands first and its damage counts in the freeze
  of whatever else lands on the thrown fighter that frame — a release of 10 and a hit of 1.72 froze 6, not 3
  (`OUTSTANDING.md` 2e, "A throw's own hitbox, and its release, on the frame its thrower is hit").
  And a freeze stops at 20, the victim's and the attacker's alike: `Fighter_procCollResolve` raises what
  `ftCommon_CalcHitlag` gives to `x1964` where that is longer and clamps it to `ftCommonData` x194, 20.0 off `PlCo.dat`
  (read in scratch, 28 and 29 Oct 2026; `scripts/read-ftcommondata.mjs` does not print it; `HITLAG_CAP`, and
  `OUTSTANDING.md` 2e, "One hit freezes its lander and its victim alike"), so a freeze of 20 may be a longer one cut
  short: uncrouched, a plain hit of 54 or more, an electric one of 33 or more.
- **The launch the replay records is not the formula's.** `attackX`/`attackY` are the velocity
  `ftCo_8008DCE0` makes of the knockback: combined, a component at a time, with what is left of the
  victim's last launch once that hit is 10 or more frames old outside hitlag; laid along the floor
  for a grounded victim launched into it below tumble; bounced (y × −0.8) at tumble and on a jab
  reset; ×0.95 for some airborne states; and the formula's `d` is the hitbox's damage as set, a whole
  number with any smash charge in it, for a fighter's hit — an item's is the whole number of its staled
  damage (`ftColl_80077C60` logs `(size_t) raw_dmg`; `OUTSTANDING.md` 2c, and 2e, "Samus's missile among
  the split's sources"). Together these reproduce 99.82% of readable launches to float
  precision (`scripts/probe-launch-residue.mjs`, `OUTSTANDING.md` 2c, "What the game does to a launch
  after the formula"), and the launch rules read it that way, at float precision (`launchModelFits`).
  Check a launch miss against them before calling it anything else.
- **`lastAttackLanded` moves on a landing, but not on every one.** It is the attacker's `x208C`, which
  `ftColl_800763C0` (`ft/ft_0763.c` at 79b13a3) writes beside every push of a fighter's or an item's hit — a shot's
  included, credited or not — but only where the attacker's last victim (`x2094`) is empty or the fighter now hit, and
  a repeat of the same move leaves the value as it was. `x2094` is set on a landing and cleared in the attacker's own
  step once that victim has been out of hitstun (flags byte 4, `0x02`) for `ftCommonData` `x4CC` of their own steps, 2
  off the disc — steps that run, the attacker's and the victim's alike, only on a frame that fighter is neither frozen
  nor asleep (`ftColl_800764DC`, called from `Fighter_procAnim`; `ftCo_Damage.c`). So it turning to a move says that
  move landed on that frame; it standing still says nothing on its own (`OUTSTANDING.md` 2e, "A shot as the second of
  two hits on one frame") — except where the attacker's last victim can be inferred backward off his own record and
  the write would show (`OUTSTANDING.md` 2e, "A phantom tie narrowed by the record that had to speak — shipped").
  `currentComboCount` is `x2090`, which the same call sets to 1 where `x2094` is empty, raises on a repeat of the move
  on the same victim, and zeroes on another move (`OUTSTANDING.md` 2e, "The last three past the reach"). A thrown
  body's landing turns its own `lastAttackLanded` to 1, the hit logged to its thrower (measured on five flyers, 2e, "A
  thrown body's own hitbox, read off the disc"); a Kirby's star, by the same call, is read off the decomp, not
  measured.

## The error-list trap

A probe over the known errors finds what a change *repairs* and is structurally blind to
what it *costs*. Every proposal gets netted over the whole collection before it is
believed. This has cost real work three times: the reach cap, the damage ceiling and the
side veto were each correct about Melee and each lost accuracy. The same holds for a
mechanism: a measurement over the error list can show one is real — 0eaddcc's 6 against 0
on `sharedVictim` frames — and says nothing about what a rule built on it would net.

The reason, worth keeping in mind for any new rule: a `false` return from a fits-style
predicate is read as "did not hit", so a signal that holds 99.8% of the time is wrong
about one time in 450 — against a chain already at 99.96%.

## Ablation hooks

`SDS_DISABLE_METHODS`, `SDS_EXPERIMENTS`, `SDS_LAUNCH_GUARDS`, `SDS_MOVE_DAMAGE_CEILING`
and friends run a change without making it the default. A proposal becomes the default
only when it measures better. One that does not is **deleted, with its numbers recorded
in a comment where the code would have lived** — that record is why the same idea is not
tried twice.

## Keeping OUTSTANDING.md true

- A wrong claim is marked superseded where it stands — a `> **Superseded.**` note, or a
  strikethrough with the correction beside it — never quietly rewritten. The mistake is
  worth more than the conclusion was.
- A point-in-time figure stays as it was measured, labelled with the commit or date it
  came from. Headline figures must match the last full run's summary in `.cache`.
- When correcting a claim, grep the whole document and the code comments for every place
  it is made. The `atan2` claim was corrected in 2c and survived in 8a; the clamp claim
  was retracted in 8d's body and survived in 8d's own list.
- Never write the working tree's state into it ("the files in the root are this arm's
  until the next run"): it is stale the moment the next command runs.
- Refer to a part of it by name. "Section 4" was being used for item 4 of "The path to
  100%" (the two-attackers analysis), and section 4 is character coverage.

## Before committing

`npm test` (12 tests) and `node scripts/regression-test.mjs` (514 comparisons against
upstream singles behaviour since 9 Nov 2026, every conversion's and combo's move entry's `moveId` among them; 225
before). Both must pass.

## Data sources, and their standing

- **The disc** is the user's own dump: `Super Smash Bros. Melee (v1.02).iso`, in
  `%USERPROFILE%\Desktop\super smash bros\`. First-hand and authoritative.
  `scripts/build-framedata-disc.mjs` and `scripts/read-ftcommondata.mjs` read it —
  `node scripts/read-ftcommondata.mjs "<iso>"` prints the `ftCommonData` constants this
  project has read off the disc, with a self-check, in a tenth of a second.
- **The decompilation** (`doldecomp/melee`) reconstructs the *executable* and ships **no
  game data**, so values live on the disc and only the structure is in the decomp. It has
  **no licence** (GitHub reports none). It is read through `gh api` or WebFetch. ~~Its
  source files are never stored — not cloned, not downloaded, not saved into `.cache`~~
  *superseded by the user's standard of 29 Oct 2026, below: a working copy kept a while to
  read from is fine; none of its files, nor long passages of them, goes into the repository.*
  (An earlier session saved nine into `.cache`; they were removed.)
- **Data the project acquires may be used — in the repository, in rules, in data files —
  so long as where it came from is recorded with it.** That is the user's standard, set
  on 29 Sep 2026, and provenance is the part that matters most: a data file says its
  source (disc, decomp commit, wiki revision, measurement), and a figure in a comment or in
  `OUTSTANDING.md` says what it was read off or measured over. The two files extracted
  from the decomp, `src/data/move-ids.json` and `src/data/special-states.json`, record
  the commit they were read at, so they meet it (`OUTSTANDING.md` section 9).
- **Working from a source is not copying it** — the user's standard, restated 29 Oct 2026.
  Data or code from the disc, the decomp, the Slippi wiki, Slippi's recording code or
  anywhere else may be used, and kept a while to work from (in `.cache`, the scratchpad, a
  probe), so long as every source the project draws on is acknowledged as what it was built
  on (`README.md`, "Sources and acknowledgements"; `OUTSTANDING.md` section 9) and none is
  copied outright: what the repository commits is its own code and its own reading of the
  game, with the source cited, never a source's files or long passages of them. A licence
  still decides what may be vendored at all (FightCore's GPL-3.0, below).
  - To read a file, pipe it straight into `grep`, `sed` or `awk`:
    `gh api -H "Accept: application/vnd.github.raw" repos/doldecomp/melee/contents/<path>`.
    To find a function's callers:
    `gh api -X GET search/code -f q='<symbol> repo:doldecomp/melee' --jq '.items[].path'`.
  - Its names are the decompilers' inferences. A field named `unk_*` is one they could
    not identify, and a meaning read off a name is a guess until something checks it.
- **The Slippi wiki** (`project-slippi/slippi-wiki`) specifies the replay format in
  `SPEC.md`: every field a replay carries, with the version that added it. It has **no
  licence**; read it like the decomp, nothing of it committed, and cite the commit.
  slippi-js does not parse every field it lists — the five state-bit-flag bytes of the
  post-frame, for one — so check the parser (`slpReader.cjs`) before concluding a field is
  unavailable, and the frame cache's `POST_FIELDS` before concluding the code has it
  (`OUTSTANDING.md` 8h).
- **Slippi's recording code** (`project-slippi/slippi-ssbm-asm`) is what writes each field,
  so it says which fighter byte a replay field is — the five flag bytes are `0x2218`,
  `0x221A`, `0x221B`, `0x221C` and `0x221F`, not a run of five (8h's correction). It is
  **GPL-3.0**: read it to check a figure and cite the commit; none of its code is committed.
- **slippi-js**: `src/data/framedata.json` is a byte-for-byte copy of the move data
  bundled in `@slippi/slippi-js`, LGPL-3.0-or-later like this repository; the header of
  `src/framedata.mjs` says why it is vendored.
- **SSBWiki** content is licensed CC BY-SA, and every entry taken from it records its
  page and revision.
- **libmelee** is vendored with its LGPL-3.0 status recorded in the data file.
- **FightCore** (`FightCore/frame-data`) is **GPL-3.0** and this repository is headed for
  publication. Use it in `.cache` to check a figure; vendor nothing; re-derive anything
  worth keeping from the disc.
- `build-framedata-disc.mjs` serialises `framedata-disc.json` **by hand**, not through
  `JSON.stringify`. A new key has to be added in two places or the file silently omits
  it while reporting success — which is why the extractor's `hitGroup` is in none of its
  entries, and why a throw hitbox's slot was not either until it was added in both places.

## Constraints

- **Never push, open an issue or open a PR without being told to.** The repository has no
  remote; every commit is local.
- Replays carry other players' names and connect codes. Analyse locally, publish nothing.
- **No detached background jobs** (`nohup … &`). Use the Bash tool's `run_in_background`
  so the user can see what is running.
- Never kill a PID without first verifying its command line; prefer stopping the task by
  its harness id.
- Logs and scratch output go to the repository root or `.cache`, which is gitignored.
