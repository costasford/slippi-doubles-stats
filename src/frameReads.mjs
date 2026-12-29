// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
//
// Everything this project puts on a parsed replay's frames beyond what slippi-js gives, put on by one function on
// every path that builds frames for the rules or the stats: the frame cache's extract and read
// (scripts/lib/frame-cache.mjs), both harnesses' --no-cache (scripts/validate-instance-truth.mjs,
// scripts/validate-precision.mjs), scripts/diff-variants.mjs, scripts/probe-labelled-errors.mjs's fallback, and
// computeDoublesStats, which cli.mjs and the web page feed (OUTSTANDING.md 7a, "One function attaches what the cache
// attaches — built"). Before it each path made its own calls, and the harnesses' --no-cache and diff-variants.mjs made
// none: a parsed run there answered without the flags, the final-copy cut, the crouch, the glass's charges,
// self-damage, a breakout's mark or the script clock, so comparing it with a cached run measured the attachments as
// well as the cache's field list.
//
// The function is one; the readings are what a path has. A cached read, an extract given the file and the harnesses'
// --no-cache all take readFrameReads' off the file, so those agree reading for reading. An extract given no file
// (scripts/build-frame-cache.mjs and some probes) takes parsedFrameReads': no flags, no final-copy cut, and no
// character, its posts picked to the cache's fields without one -- a cached read of its entry attaches them all
// again off the file. computeDoublesStats takes the flags and the cut its caller passes, and slippi-js's own
// characters and misc bytes.
//
// The order is the cache's, and steps depend on it. The rebuilt freeze (a replay older than 3.8) reads the flags, the
// hurtbox states, each item's damage taken and the items cut to the final copy, so all four go on before it (since 28
// Dec 2026 the cut stands there, not after the crouch). The crouch reads each post's character
// (post.internalCharacterId, crouchedOutOfLanding in src/knockback.mjs), so the characters go on first. And a
// breakout's mark reads a percent rise less the glass's point and a fighter's own move's damage (hitDamage in
// src/magnifyingGlass.mjs, reading post.glassCharge and post.selfDamage), so the glass's charges and self-damage go on
// before it. The rest read only what slippi-js parses.
import { readStateFlags, attachStateFlags, readHurtboxStates, packHurtboxStates, attachHurtboxStates, readCharacterBytes, attachCharacters, readStageId, readPreFrames, packPreFrames, readItemMisc, packItemMisc, attachItemMisc, readItemDamage, packItemDamage, attachItemDamage, finalItemsOn, readItemCopies, attachFinalItems } from "./replayFlags.mjs";
import { attachCrouchAtHit } from "./knockback.mjs";
import { attachGlassCharges, attachSelfDamage, attachCargoBreakouts } from "./magnifyingGlass.mjs";
import { attachScriptClock } from "./scriptClock.mjs";
import { lacksHitlag, rebuildHitlag, rebuildItemOwners } from "./rebuiltFields.mjs";

/**
 * What a replay's file says that slippi-js does not parse, or that the frame cache does not keep, read off the file
 * (a path, or its bytes): the post-frame flags, the character bytes, the pre-frames packed for the crouch, the four
 * item kinds' misc bytes, which of a rolled-back frame's items are the final copy's (only where that cut is on), and
 * the stage off the Game Start.
 */
export function readFrameReads(file) {
  return {
    flags: readStateFlags(file),
    hurtbox: readHurtboxStates(file),
    characters: readCharacterBytes(file),
    preFrames: readPreFrames(file),
    itemMisc: readItemMisc(file),
    itemDamage: readItemDamage(file),
    itemCopies: finalItemsOn() ? readItemCopies(file) : null,
    stageId: readStageId(file),
  };
}

/**
 * As much as a parsed game alone gives, where there is no file: the pre-frames and the misc bytes off slippi-js's own
 * frames, the stage off its settings; no flags, no character bytes, and no final-copy cut.
 */
export function parsedFrameReads(frames, settings) {
  return { flags: null, hurtbox: packHurtboxStates(frames), characters: null, preFrames: packPreFrames(frames), itemMisc: packItemMisc(frames), itemDamage: packItemDamage(frames), itemCopies: null, stageId: settings?.stageId ?? null };
}

const rebuildFields = () => process.env.SDS_NO_REBUILD_FIELDS !== "1";

/**
 * Puts every reading on the frames, in place: reads as readFrameReads or parsedFrameReads gives them, any of them
 * null to leave that one off (players, the settings' players, for the readings keyed by character).
 */
export function attachFrameReads(frames, players, reads) {
  attachStateFlags(frames, reads.flags);
  // The hurtbox state, for the rebuilt freeze's inv-refreeze; a parsed post keeps its own.
  attachHurtboxStates(frames, reads.hurtbox);
  // Each item's damage taken, before the rebuilt freeze, which reads it; a parsed item keeps its own. And the final-copy
  // cut before it too (since 28 Dec 2026; it stood after the crouch): the rebuilt freeze's item readings were measured on
  // the cut items (the frame cache's read cuts before any probe rebuilds), so a replay old enough to need the rebuild
  // reads them as measured. The cut reads nothing put on below. Neither scored set holds a replay old enough to show
  // the move (every one records the freeze, Slippi 3.9 and later), so it is unmeasured on the path it changes;
  // SDS_NO_REBUILD_CUT_FIRST=1 cuts after the crouch again, as before.
  const cutFirst = process.env.SDS_NO_REBUILD_CUT_FIRST !== "1";
  attachItemDamage(frames, reads.itemDamage);
  if (cutFirst) attachFinalItems(frames, reads.itemCopies);
  // A replay older than 3.8 records no freeze count: rebuilt off the flags' "in hitlag" bit, before the crouch, which
  // reads it (frozenThrough). A replay that records it is left as it is (src/rebuiltFields.mjs; SDS_NO_REBUILD_FIELDS=1).
  // crouch-start: for a replay that records no freeze, the crouch put on once before the rebuild too, which asks it at a
  // run's first frame, where it reads no freeze; put on again below with the rebuilt count.
  if (rebuildFields() && lacksHitlag(frames)) { attachCharacters(frames, reads.characters); attachCrouchAtHit(frames, reads.preFrames, reads.stageId); }
  if (rebuildFields()) rebuildHitlag(frames);
  attachCharacters(frames, reads.characters);
  // The crouch after the characters: crouchedOutOfLanding names the fighter by post.internalCharacterId. Not asserted:
  // a post with no character (an extract given no file) is read as no landing lag, no landing crouch, as before.
  attachCrouchAtHit(frames, reads.preFrames, reads.stageId);
  attachItemMisc(frames, reads.itemMisc);
  if (!cutFirst) attachFinalItems(frames, reads.itemCopies);
  // And older than 3.6, no item owner: rebuilt off each item's maker, its reflections and its catches, on the final copy.
  if (rebuildFields()) rebuildItemOwners(frames, players);
  // The glass's charges and self-damage before the breakout's mark, which reads both (hitDamage).
  attachGlassCharges(frames, reads.stageId);
  attachSelfDamage(frames, players);
  attachCargoBreakouts(frames, players);
  attachScriptClock(frames, players);
  return frames;
}
