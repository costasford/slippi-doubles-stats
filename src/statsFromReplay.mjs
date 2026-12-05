// SPDX-License-Identifier: LGPL-3.0-or-later
//
// One replay's stats, the way the CLI and the page both compute them: the game parsed, then computeDoublesStats given
// the two readings off the file's own bytes that slippi-js does not parse -- the post-frame flag bytes and which of a
// rolled-back frame's items are the final copy's (src/replayFlags.mjs). A caller that left them out got other answers
// on a replay where they matter: the glass read without the game's offscreen bit, a rollback's items doubled
// (src/computeDoublesStats.mjs says what each changes); index.mjs did not export readItemCopies, so a library user
// could not pass it at all (the improvements plan, item 6 of "Project health").
//
// slippi-js has two builds: the Node one reads a path, the browser one bytes only. So the class is passed in --
// index.mjs gives the Node one, web/src/worker.ts the browser one -- and `source` is whatever that build reads.

import { computeDoublesStats } from "./computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "./replayFlags.mjs";

/**
 * @param source a replay's path (Node) or its bytes (a Uint8Array or ArrayBuffer)
 * @param SlippiGame slippi-js's SlippiGame class, from the build that reads `source`
 * @returns {{ game, settings, stats } | null} null for a file with no game settings (corrupt, empty or not a replay)
 */
export function statsFromReplay(source, SlippiGame) {
  const game = new SlippiGame(source);
  const settings = game.getSettings();
  if (!settings) return null;
  const stats = computeDoublesStats(game, { flags: readStateFlags(source), itemCopies: readItemCopies(source) });
  return { game, settings, stats };
}
