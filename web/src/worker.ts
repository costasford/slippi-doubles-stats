// The analysis worker: parses each dropped replay with slippi-js's browser build and computes its
// stats with this repository's src/, off the page's thread. One file at a time, in the order they
// arrive; each game is dropped once its report is sent (a parsed game holds 30-45 MB).
import { SlippiGame, type FramesType } from "@slippi/slippi-js";
import { statsFromReplay } from "@sds/statsFromReplay.mjs";
import { sessionGame } from "@sds/session.mjs";
import { gameTimeline } from "@sds/timeline.mjs";
import { gameHighlights } from "@sds/highlights.mjs";
import { buildReport, clockOf, highlightClocks, type RawStats } from "./buildReport";
import type { AnalyzeRequest, AnalyzeResponse, GameReport, ReplayHead, ScanRequest, ScanResponse } from "./report";

const post = (message: AnalyzeResponse) => (self as unknown as { postMessage(message: AnalyzeResponse): void }).postMessage(message);

// src/ is plain JS, so the call is made through the signature it really has (src/statsFromReplay.mjs's JSDoc): the
// same computation as the CLI's, given the browser build of SlippiGame, which reads bytes.
const statsOf = statsFromReplay as unknown as (source: Uint8Array, Game: typeof SlippiGame) => { game: SlippiGame; settings: unknown; stats: RawStats } | null;

// A folder's replays scanned before any is analysed: the first few kilobytes of each hold its Game Start, which slippi-js
// reads alone (checked on a 3.19.1 replay, 31 Dec 2026: 2 KB gave its teams, characters and connect codes).
function headOf(i: number, bytes: ArrayBuffer): ReplayHead {
  try {
    const settings = new SlippiGame(new Uint8Array(bytes)).getSettings();
    if (!settings) return { i, ok: false, teams2v2: false, players: [] };
    const players = settings.players.map((p) => ({ code: p.connectCode || null, name: p.displayName || null, characterId: p.characterId ?? null, teamId: settings.isTeams ? (p.teamId ?? null) : null }));
    const teamSizes = new Map<number, number>();
    for (const p of players) if (p.teamId != null) teamSizes.set(p.teamId, (teamSizes.get(p.teamId) ?? 0) + 1);
    const teams2v2 = !!settings.isTeams && players.length === 4 && teamSizes.size === 2 && [...teamSizes.values()].every((n) => n === 2);
    return { i, ok: true, teams2v2, players };
  } catch {
    return { i, ok: false, teams2v2: false, players: [] };
  }
}

self.onmessage = (event: MessageEvent<AnalyzeRequest | ScanRequest>) => {
  if ("scan" in event.data) {
    const reply: ScanResponse = { scan: true, heads: event.data.items.map(({ i, bytes }) => headOf(i, bytes)) };
    (self as unknown as { postMessage(message: ScanResponse): void }).postMessage(reply);
    return;
  }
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
    // Each player's percent through the game and every hit's attacker (src/timeline.mjs), for the game's timeline chart.
    const frames = game.getFrames();
    report.timeline = gameTimeline(frames, settings as never, stats as never) as GameReport["timeline"];
    // The game's highlights (src/highlights.mjs), picked by plain rules off the stats and the timeline, and the clock at
    // each clip's start, which the page cannot work out itself (the clock needs the game's timer settings). In a try of
    // their own: a throw in the highlight rules costs the game its highlights, not its stats (the review of 1 Jan 2027;
    // the census of 437 replays had no throw, so this guards an input it did not meet).
    try {
      report.highlights = gameHighlights(frames, settings as never, stats as never, report.timeline as never) as GameReport["highlights"];
      report.highlightClocks = highlightClocks(report.highlights, clockOf(settings as never));
    } catch (error) {
      // Logged, so a failure of the rules is findable rather than looking like a game with no highlights.
      console.warn("highlights skipped:", error);
      report.highlights = [];
      report.highlightClocks = {};
    }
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
