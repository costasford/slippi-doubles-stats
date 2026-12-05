// The analysis worker: parses each dropped replay with slippi-js's browser build and computes its
// stats with this repository's src/, off the page's thread. One file at a time, in the order they
// arrive; each game is dropped once its report is sent (a parsed game holds 30-45 MB).
import { SlippiGame, type FramesType } from "@slippi/slippi-js";
import { statsFromReplay } from "@sds/statsFromReplay.mjs";
import { sessionGame } from "@sds/session.mjs";
import { buildReport, type RawStats } from "./buildReport";
import type { AnalyzeRequest, AnalyzeResponse, GameReport } from "./report";

const post = (message: AnalyzeResponse) => (self as unknown as { postMessage(message: AnalyzeResponse): void }).postMessage(message);

// src/ is plain JS, so the call is made through the signature it really has (src/statsFromReplay.mjs's JSDoc): the
// same computation as the CLI's, given the browser build of SlippiGame, which reads bytes.
const statsOf = statsFromReplay as unknown as (source: Uint8Array, Game: typeof SlippiGame) => { game: SlippiGame; settings: unknown; stats: RawStats } | null;

self.onmessage = (event: MessageEvent<AnalyzeRequest>) => {
  const { id, fileName, bytes } = event.data;
  try {
    const started = performance.now();
    const data = new Uint8Array(bytes);
    // The post-frame flag bytes and a rollback's final item copies, which slippi-js does not parse, are read off the
    // same bytes inside (src/replayFlags.mjs); null on a replay too old to carry them, which computeDoublesStats takes.
    const read = statsOf(data, SlippiGame);
    if (!read) throw new Error("This file has no game settings: it may be corrupt, empty, or not a Slippi replay.");
    const { game, settings, stats } = read;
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
