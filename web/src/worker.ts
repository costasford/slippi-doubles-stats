// The analysis worker: parses each dropped replay with slippi-js's browser build and computes its
// stats with this repository's src/, off the page's thread. One file at a time, in the order they
// arrive; each game is dropped once its report is sent (a parsed game holds 30-45 MB).
import { SlippiGame, type FramesType } from "@slippi/slippi-js";
import { computeDoublesStats } from "@sds/computeDoublesStats.mjs";
import { readStateFlags, readItemCopies } from "@sds/replayFlags.mjs";
import { sessionGame } from "@sds/session.mjs";
import { buildReport, type RawStats } from "./buildReport";
import type { AnalyzeRequest, AnalyzeResponse, GameReport } from "./report";

const post = (message: AnalyzeResponse) => (self as unknown as { postMessage(message: AnalyzeResponse): void }).postMessage(message);

// src/ is plain JS: TypeScript reads computeDoublesStats's options off their null defaults, so the
// call is made through the signature it really has (src/computeDoublesStats.mjs's JSDoc).
const compute = computeDoublesStats as unknown as (game: SlippiGame, options: { flags: unknown; itemCopies: unknown }) => RawStats | undefined;

self.onmessage = (event: MessageEvent<AnalyzeRequest>) => {
  const { id, fileName, bytes } = event.data;
  try {
    const started = performance.now();
    const data = new Uint8Array(bytes);
    const game = new SlippiGame(data);
    const settings = game.getSettings();
    if (!settings) throw new Error("This file has no game settings: it may be corrupt, empty, or not a Slippi replay.");
    // The post-frame flag bytes and a rollback's final item copies, which slippi-js does not parse
    // (src/replayFlags.mjs); null on a replay too old to carry them, which computeDoublesStats takes.
    const stats = compute(game, { flags: readStateFlags(data), itemCopies: readItemCopies(data) });
    if (!stats) throw new Error("This replay could not be read.");
    const lCancelRecorded = lCancelStatusRecorded(game.getFrames());
    const report = buildReport(fileName, settings as never, (game.getMetadata() ?? null) as never, stats, lCancelRecorded, performance.now() - started);
    // What a session pools of this game (src/session.mjs), sent with the report: the game itself is dropped here.
    report.session = sessionGame(stats, settings, game.getMetadata() ?? null) as GameReport["session"];
    post({ id, ok: true, report });
  } catch (error) {
    post({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};

// Replays older than the L-cancel field read it as undefined on every frame, which would show as 0%.
function lCancelStatusRecorded(frames: FramesType): boolean {
  for (const frame of Object.values(frames)) for (const player of Object.values(frame.players ?? {})) if (player?.post?.lCancelStatus != null) return true;
  return false;
}
