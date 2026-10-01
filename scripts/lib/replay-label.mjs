// How a script names a replay when it prints one.
//
// Slippi names a replay Game_<date>T<time>.slp, which says nothing about who played. But a
// replay can be renamed, and some in this collection were -- to the players' tags and
// characters. Those are other people's names, and nothing here publishes them (CLAUDE.md,
// Constraints). So a file whose name is not Slippi's own prints as a hash of itself:
// stable, so the same replay is recognisable from one run to the next, and private.
import crypto from "node:crypto";
import path from "node:path";

/** Slippi's own timestamp for a replay, or a hash of its name where it was renamed. */
export function replayLabel(file) {
  const base = path.basename(String(file));
  const slippi = /^Game_(\d{8}T\d{6})\.slp$/i.exec(base);
  return slippi ? slippi[1] : `replay#${crypto.createHash("sha1").update(base).digest("hex").slice(0, 10)}`;
}
