import { SlippiGame } from "@slippi/slippi-js/node";
import { statsFromReplay as statsWith } from "./src/statsFromReplay.mjs";

export { computeDoublesStats } from "./src/computeDoublesStats.mjs";
export { resolveAttacker, attackerByInstance } from "./src/resolveAttacker.mjs";
export { readStateFlags, readItemCopies } from "./src/replayFlags.mjs";

/**
 * One replay's stats as the CLI and the web page compute them: `source` is a path or the file's bytes. Returns
 * `{ game, settings, stats }`, or null for a file with no game settings. README.md, "CLI", lists the stats' fields.
 */
export const statsFromReplay = (source) => statsWith(source, SlippiGame);
