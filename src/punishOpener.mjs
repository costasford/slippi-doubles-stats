// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
//
// Who opens a punish -- a conversion or a combo -- in doubles, where it does not open with a hit.
//
// A punish starts on the first frame its victim is damaged, grabbed, command-grabbed or thrown, and its
// opener used to be whoever the resolver named for that frame's hit. A grab deals no damage, so nothing is
// resolved on its frame, and a punish that opened with a grab had no opener: it counted toward nobody's
// openings, conversion rate, damage per opening or openings per kill -- 246 of the 3,071 conversions over
// walk 0-44 of the second set had none; with this, 8 (224 opened by a catch, 14 by their first hit;
// .cache/debug/stats-defs/final-2026-10-0-45.txt). So, in doubles (7 Nov 2026, the repository owner's call
// for the web page; OUTSTANDING.md 7a, "The page, and the stats definitions it settled"):
//   - a captured victim's catcher opens it (catcherOf, src/resolveAttacker.mjs) -- unless the catcher is on
//     the victim's own team, a teammate's grab being no opening;
//   - a punish that opened with no hit and no catcher -- a teammate's grab, a capture nobody is named for, a
//     fighter put to sleep -- is opened by its first hit, where that hit's attacker is named, whoever they
//     are: after a teammate's catch that is usually the same teammate's pummel or throw, and the punish is
//     friendly fire, left out of every ratio (src/doublesOverall.mjs), an opponent's later damage in it
//     included; an opponent opens it where they land first. Not where its first hit was left open: a later
//     hit must not turn an unresolved first hit into somebody else's opening (doublesConversionComputer.mjs,
//     where lastHitBy is kept).
// Singles keeps upstream's reading, where every punish is the only opponent's (src/doublesOverall.mjs).
// SDS_NO_GRAB_OPENER=1 turns both off.
import { catcherOf } from "./resolveAttacker.mjs";

const on = () => process.env.SDS_NO_GRAB_OPENER !== "1";

const sameTeam = (settings, a, b) => {
  if (!settings?.isTeams) return false;
  const team = (i) => settings.players.find((p) => p.playerIndex === i)?.teamId;
  return team(a) != null && team(a) === team(b);
};

/** The opener of a punish starting on this frame: the frame's attributed hit, else the victim's catcher. */
export function openerAtStart(frames, frameNumber, victimIndex, playerIndices, settings, attributed, captured) {
  if (attributed) return attributed;
  if (playerIndices.length <= 2 || !captured || !on()) return null;
  const catcher = catcherOf(frames, frameNumber, victimIndex, playerIndices);
  return catcher && !sameTeam(settings, catcher.index, victimIndex) ? catcher : null;
}

/** Opens a punish with no opener and no move yet with its first attributed hit, before that hit's move is added. */
export function openWithFirstHit(punish, attributed, playerIndices) {
  if (!attributed || punish.openerIndex != null || punish.moves.length > 0 || playerIndices.length <= 2 || !on()) return;
  punish.openerIndex = attributed.index;
  punish.openerMethod = attributed.method;
}
