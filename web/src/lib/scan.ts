import type { ReplayHead, ScanRequest, ScanResponse } from "../report";

/** How many bytes of each replay the scan reads: its Game Start sits in the first 1-2 KB (src/worker.ts's headOf). */
const HEAD_BYTES = 4096;
/** Replays sent to the scanning worker per message. */
const BATCH = 100;

/**
 * Every replay's head read in one worker, in batches, so that a folder of thousands is scanned in seconds and no replay
 * is held whole. The heads come back in the files' order; `onProgress` is told how many are done.
 */
export async function scanReplays(files: File[], makeWorker: () => Worker, onProgress: (done: number) => void, cancelled: () => boolean): Promise<ReplayHead[]> {
  const worker = makeWorker();
  const heads: ReplayHead[] = [];
  try {
    for (let from = 0; from < files.length; from += BATCH) {
      if (cancelled()) break;
      const slice = files.slice(from, from + BATCH);
      const items = await Promise.all(
        slice.map(async (file, j) => ({ i: from + j, bytes: await file.slice(0, HEAD_BYTES).arrayBuffer().catch(() => new ArrayBuffer(0)) })),
      );
      const reply = await new Promise<ScanResponse>((resolve, reject) => {
        worker.onmessage = (event: MessageEvent<ScanResponse>) => resolve(event.data);
        worker.onerror = (event) => {
          event.preventDefault();
          reject(new Error(event.message));
        };
        const request: ScanRequest = { scan: true, items };
        worker.postMessage(request, items.map((x) => x.bytes));
      }).catch((): ScanResponse => ({ scan: true, heads: items.map(({ i }) => ({ i, ok: false, teams2v2: false, players: [] })) }));
      heads.push(...reply.heads);
      onProgress(heads.length);
    }
  } finally {
    worker.terminate();
  }
  return heads;
}

/**
 * When a replay was played, off Slippi's own file name (Game_YYYYMMDDTHHMMSS.slp, the recording machine's local time),
 * else the file's last-modified time (when it was saved: a game's end, or a copy's date).
 */
export function playedAt(file: File): Date {
  const m = /(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(file.name);
  if (m) {
    const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
    const date = new Date(y, mo - 1, d, h, mi, s);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return new Date(file.lastModified);
}

/** The night a game belongs to: its date, a game before 6 am counted with the evening before. As YYYY-MM-DD. */
export function nightOf(date: Date): string {
  // The 6 a.m. line by the wall clock: a game before 6 local is the calendar day before's, taken by the date's own parts
  // (new Date(y, m, d - 1)), not by taking 6 real hours off, which on a clock-change day is 5 or 7 on the wall and put
  // 05:30 on 1 Nov 2026 (US fall back) on 1 Nov, and 06:30 on 14 Mar 2027 (spring forward) on 13 Mar (the review of 1 Jan
  // 2027, run with TZ=America/Los_Angeles).
  const night = date.getHours() < 6 ? new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1) : date;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${night.getFullYear()}-${p(night.getMonth() + 1)}-${p(night.getDate())}`;
}
