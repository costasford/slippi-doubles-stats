import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { computeKnockouts } from "../src/doublesKnockouts.mjs";
import { generateDoublesOverallStats } from "../src/doublesOverall.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";
import { resolveAttacker } from "../src/resolveAttacker.mjs";
import { openWithFirstHit } from "../src/punishOpener.mjs";
import { getMoveDamageRange, getMoveHitboxDamages } from "../src/framedata.mjs";
import disc from "../src/data/framedata-disc.json" with { type: "json" };
import framedata from "../src/data/framedata.json" with { type: "json" };

// Every character's grab attack lives at the same index in the shared part of
// the animation array, and every one of them deals 3%.
const PUMMEL_SUBACTION = 245;
// How far past the last subaction that creates a hitbox a character's highest
// vendored index may sit: the tail of the array is throws and item animations
// that carry no hitbox, so the highest index with one is legitimately lower.
const TRAILING_WITHOUT_HITBOXES = 40;

test("six hand-verified doubles hits resolve exactly", () => {
  const game = new SlippiGame("slp/doubles.slp");
  const settings = game.getSettings();
  const frames = game.getFrames();
  const playerIndices = settings.players.map((player) => player.playerIndex);
  const characterByIndex = new Map(settings.players.map((player) => [player.playerIndex, player.characterId]));
  for (const frameNumber of [919, 925, 931, 937, 3598, 5433]) {
    assert.deepEqual(resolveAttacker(frames[frameNumber], 3, playerIndices, characterByIndex, frames, frameNumber), { index: 1, method: "paired" });
  }
});

test("doubles fixture retains its measured totals", () => {
  const stats = computeDoublesStats(new SlippiGame("slp/doubles.slp"));
  assert.equal(stats.conversions.length, 60);
  assert.equal(stats.combos.length, 80);
  assert.equal(stats.resolution.resolvedHitCount, 123);
  assert.equal(stats.resolution.unresolvedHitCount, 0);
  // 12 since the glass learned to recognise a victim nothing could reach. The
  // twelfth is frame 8112, a Captain Falcon at (-82, -86) in his up special,
  // recovering from below with the nearest other player 100 units away, taking
  // exactly one point with no hitlag. The 100-units-from-centre test that used
  // to be the only confirmation misses it, because a player under the stage is
  // off the bottom of the screen long before they are that far from the middle.
  assert.equal(stats.resolution.magnifyingGlass.ticks, 12);
  // And 0 flinchless hits, because that Falcon tick was the one the fixture
  // had. It was never a hit; it is the same frame, counted as what it is.
  assert.equal(stats.resolution.flinchlessHitCount, 0);
  assert.equal(stats.stocks.filter((stock) => stock.endFrame != null).length, 15);
});

// Melee credits a KO to whichever player its slot names at the death, and
// nobody when that slot holds the invalid sentinel. This tool goes further,
// resolving the newest damage event — but it must not cross a blank slot to
// reach an older still-valid value, because that value belongs to an earlier
// exchange. Here nothing damaged the victim that can be attributed, so the
// answer is nobody rather than the player who hit them before the wipe.
//
// Adjudicated rather than assumed. Over 157 replays recorded by Slippi 3.16
// there are 91 deaths where the two readings differ, and the attack-instance
// record names a last damaging hit on 25 of them: taking the newest damage
// event is right on 25 of 25, the backward scan on 23, wrong on none and
// silent on two. On the other 66 no hit exists to name anybody with, and
// declining is what the game does there too.
test("blank killing hit does not inherit an older raw attacker", () => {
  const victim = 3;
  const frames = {
    0: { frame: 0, players: { [victim]: { post: { frame: 0, actionStateId: 14, percent: 0, stocksRemaining: 1, lastHitBy: 0 } } } },
    1: { frame: 1, players: { [victim]: { post: { frame: 1, actionStateId: 75, percent: 10, stocksRemaining: 1, lastHitBy: 6 } } } },
    2: { frame: 2, players: { [victim]: { post: { frame: 2, actionStateId: 0, percent: 10, stocksRemaining: 0, lastHitBy: 6 } } } },
  };
  const settings = { players: [0, 1, 2, 3].map((playerIndex) => ({ playerIndex, characterId: 2 })) };
  // The Kills-table fields come along with it. The death state is DeadDown, so
  // the direction is "down" (upstream's animations.getDeathDirection); the
  // percent is read off the last frame they were alive, which is 10 and not the
  // 10 on the death frame by luck -- Melee does not zero percent until the
  // respawn. There is a damaging hit to find at frame 1, so killMoveFrame names
  // it, but nobody is on that frame to have landed it, so no move is named, and
  // with no killer no label either (moveLabel, since 8 Nov 2026).
  assert.deepEqual(computeKnockouts(frames, [0, 1, 2], settings), [
    { frame: 2, victimIndex: 3, killerIndex: null, selfDestruct: true, deathAnimation: 0, direction: "down", percent: 10, moveId: null, killMoveFrame: 1, moveLabel: null },
  ]);
});

test("magnifying-glass detection rejects an isolated onstage 1 percent event", () => {
  const before = { percent: 5, actionStateId: 14, positionX: 0, positionY: 0, hitlagRemaining: 0 };
  const post = { percent: 6, actionStateId: 14, positionX: 5, positionY: 0, hitlagRemaining: 0 };
  const frames = { 9: { players: { 0: { post: before } } }, 10: { players: { 0: { post } } } };
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), false);
  post.positionX = 150;
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), true);
  post.actionStateId = 271;
  assert.equal(isMagnifyingGlassTick(post, before, { frames, frameNumber: 10, playerIndex: 0 }), false);
});

test("an unresolved first hit never becomes a later player's opening", () => {
  const settings = {
    isTeams: true,
    players: [
      { playerIndex: 0, teamId: 0 },
      { playerIndex: 1, teamId: 0 },
      { playerIndex: 2, teamId: 1 },
      { playerIndex: 3, teamId: 1 },
    ],
  };
  const conversions = [{
    playerIndex: 2,
    lastHitBy: 1,
    openerIndex: null,
    openingType: "neutral-win",
    didKill: false,
    startFrame: 1,
    startPercent: 0,
    currentPercent: 10,
    moves: [
      { playerIndex: null, damage: 5 },
      { playerIndex: 1, damage: 5 },
    ],
  }];
  const overall = generateDoublesOverallStats({ settings, inputs: [], conversions, playableFrameCount: 60, knockouts: [], flinchlessHits: [] });
  assert.equal(overall.find((player) => player.playerIndex === 1).conversionCount, 0);
  assert.equal(overall.find((player) => player.playerIndex === 1).neutralWinRatio.total, 0);
});

test("an opening on the opener's own teammate is left out of the opening ratios", () => {
  const settings = {
    isTeams: true,
    players: [
      { playerIndex: 0, teamId: 0 },
      { playerIndex: 1, teamId: 0 },
      { playerIndex: 2, teamId: 1 },
      { playerIndex: 3, teamId: 1 },
    ],
  };
  const punish = (victim, opener) => ({ playerIndex: victim, lastHitBy: opener, openerIndex: opener, openingType: "neutral-win", didKill: false, startFrame: victim, startPercent: 0, currentPercent: 10, moves: [{ playerIndex: opener, damage: 10 }] });
  // P0 opens on an opponent and on his own partner; an opponent opens on P0.
  const conversions = [punish(2, 0), punish(1, 0), punish(0, 2)];
  const ratioFor = () => generateDoublesOverallStats({ settings, inputs: [], conversions, playableFrameCount: 60, knockouts: [], flinchlessHits: [] }).find((player) => player.playerIndex === 0).neutralWinRatio;
  assert.deepEqual([ratioFor().count, ratioFor().total], [1, 2]);
  process.env.SDS_NO_RATIO_OPPONENTS_ONLY = "1";
  try {
    assert.deepEqual([ratioFor().count, ratioFor().total], [2, 3]);
  } finally {
    delete process.env.SDS_NO_RATIO_OPPONENTS_ONLY;
  }
});

test("a punish that opened with no hit takes its first named hit as opener, never over an unresolved first hit", () => {
  const doubles = [0, 1, 2, 3];
  const empty = { openerIndex: null, openerMethod: null, moves: [] };
  openWithFirstHit(empty, { index: 2, method: "exact-damage" }, doubles);
  assert.deepEqual([empty.openerIndex, empty.openerMethod], [2, "exact-damage"]);
  const openedOnAnUnresolvedHit = { openerIndex: null, openerMethod: null, moves: [{ playerIndex: null }] };
  openWithFirstHit(openedOnAnUnresolvedHit, { index: 2, method: "exact-damage" }, doubles);
  assert.equal(openedOnAnUnresolvedHit.openerIndex, null);
  const singles = { openerIndex: null, openerMethod: null, moves: [] };
  openWithFirstHit(singles, { index: 1, method: "exact-damage" }, [0, 1]);
  assert.equal(singles.openerIndex, null);
});

// The disc data is read by a script that needs the game's files, so nothing
// here can rebuild it. What it can do is check the committed result against a
// fact known independently of it: every character in Melee pummels for 3%,
// which the vendored data, SSBWiki's per-character pages and the extraction
// all agree on. That is what caught the reader stopping at the first blank
// entry in ftData's animation array — 21 characters came back with a 3%
// pummel and six came back with no hitbox at all, and those six (Fox, Falco,
// Captain Falcon, Ganondorf, Donkey Kong, Kirby) turned out to be missing
// every move they have, not just the pummel.
test("every character's pummel reads 3% from the game's own files", () => {
  const characters = Object.keys(disc.characters);
  assert.equal(characters.length, 27, "26 fighters plus Nana, who has her own file");
  const missing = [];
  for (const character of characters) {
    const pummel = disc.characters[character][PUMMEL_SUBACTION];
    const damages = [...new Set((pummel?.hitboxes ?? []).map((hitbox) => hitbox.damage))];
    if (damages.length !== 1 || damages[0] !== 3) missing.push(`${character}: [${damages}]`);
  }
  assert.deepEqual(missing, [], "characters whose pummel is not a single 3% hitbox");
});

// The same reader, checked against the other thing known about it: the array
// at ftData+0xC has to be long enough to hold every subaction the vendored
// transcription ever recorded an index for, or moves are being dropped off
// the end.
test("the disc data covers every subaction the vendored data indexes", () => {
  const short = [];
  for (const [character, moves] of Object.entries(framedata)) {
    const entry = disc.characters[character];
    if (!entry) continue;
    const highest = Math.max(-1, ...Object.values(moves).filter((move) => typeof move?.subactionIndex === "number").map((move) => move.subactionIndex));
    const read = Math.max(-1, ...Object.keys(entry).map(Number));
    // A trailing subaction need not create a hitbox, so this only checks that
    // the read got far enough to have seen it.
    if (read < 0 || highest > read + TRAILING_WITHOUT_HITBOXES) short.push(`${character}: vendored indexes up to ${highest}, the disc data stops at ${read}`);
  }
  assert.deepEqual(short, [], "characters whose disc data stops short");
});

// Shield Breaker and Flare Blade have their damage written over every frame
// of the release with a figure computed from the charge held
// (ftmarsspecialn.c), so the small number in the file is where the move's
// range starts and the fully-charged release's state holds where it ends.
// Without this a part-charged Shield Breaker's real attacker gets refused,
// which was the one hit in 45,656 that reading damages from the game's own
// files got wrong.
test("a charge move's range runs to its fully-charged damage", () => {
  for (const [character, uncharged, full] of [["Marth", 7, 28], ["Roy", 6, 50]]) {
    for (const state of [343, 347]) {
      assert.deepEqual(getMoveDamageRange(character, state), { min: uncharged, max: full }, `${character} state ${state}`);
      // The exact-damage set stays as declared: a part-charged release equals
      // neither end, so it cannot be fitted exactly and must not appear to be.
      assert.deepEqual(getMoveHitboxDamages(character, state), [uncharged], `${character} state ${state} exact set`);
    }
    for (const state of [344, 348]) {
      assert.deepEqual(getMoveDamageRange(character, state), { min: full, max: full }, `${character} state ${state} is not rewritten`);
    }
  }
});

// A window is the frames between a create-hitbox command and the clear that
// ends it, run against the script's own timers. Both pummels below are frames
// the vendored data, SSBWiki's pummel pages and the extraction all agree on,
// and they check the two shapes that matter: a one-frame window, and one that
// stays out longer than it takes to appear.
test("hit windows read from the game's scripts match the known pummel frames", () => {
  // Merged across hitboxes: a move can put several out at once, and Peach's
  // pummel is three, one per bone, all live over the same frames. What is
  // being checked is when the move can hit, not how many capsules do it.
  const window = (character, subaction) => {
    const hitboxes = disc.characters[character]?.[subaction]?.hitboxes ?? [];
    const frames = new Set();
    for (const hitbox of hitboxes) for (const { start, end } of hitbox.windows ?? []) for (let f = start; f <= (end ?? start); f++) frames.add(f);
    const ranges = [];
    for (const f of [...frames].sort((a, b) => a - b)) {
      const last = ranges[ranges.length - 1];
      if (last && f === last.end + 1) last.end = f;
      else ranges.push({ start: f, end: f });
    }
    return ranges;
  };
  assert.deepEqual(window("Fox", PUMMEL_SUBACTION), [{ start: 4, end: 4 }]);
  assert.deepEqual(window("Jigglypuff", PUMMEL_SUBACTION), [{ start: 10, end: 11 }]);
  assert.deepEqual(window("Peach", PUMMEL_SUBACTION), [{ start: 13, end: 15 }]);
  // Every pummel is one stretch of frames. More than one would mean a stray
  // clear inside the move; none would mean the clear was missed entirely and
  // the hitbox was left running to the end of the animation.
  const odd = Object.keys(disc.characters).filter((c) => window(c, PUMMEL_SUBACTION).length !== 1);
  assert.deepEqual(odd, [], "characters whose pummel is not one stretch of frames");
});

// A hitbox does not have to keep the damage it was created with: command 12
// sets a live one's damage to something else, which is how a clean hit
// becomes a late one. These four are confirmed on the frames and figures of
// real hits, and every late figure is one no other source in this project
// carries -- the vendored data reads the command as a window boundary and
// keeps only the damage the hitbox started with.
test("a hitbox that changes damage offers both figures", () => {
  assert.deepEqual(getMoveHitboxDamages("Link", 68), [12, 16]);
  assert.deepEqual(getMoveHitboxDamages("Young Link", 68), [12, 15]);
  assert.deepEqual(getMoveDamageRange("Link", 69), { min: 19, max: 22 });
  assert.deepEqual(getMoveDamageRange("Young Link", 69), { min: 14, max: 21 });
  // A move whose hitboxes never change keeps exactly what it was created with.
  assert.deepEqual(getMoveHitboxDamages("Fox", 65), [9, 12]);
});
