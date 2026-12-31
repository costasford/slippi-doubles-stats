import type { AnalyzeRequest, AnalyzeResponse } from "../report";

/**
 * Replays handed to a small pool of analysis workers, each reading one at a time. A file's bytes are read only when a
 * worker takes it, so a folder of hundreds of replays holds a few in memory, not all of them (each is 1-5 MB, and a
 * worker's parse of it 30-45 MB). If a worker dies -- out of memory on a very long game, or a fault in the parser --
 * the replay it was reading is marked as failed, a fresh worker takes its place, and the queue goes on.
 */
export class AnalysisQueue {
  private slots: { worker: Worker | null; current: { id: number; file: File } | null }[];
  private waiting: { id: number; file: File }[] = [];

  private readonly makeWorker: () => Worker;
  private readonly onStart: (id: number) => void;
  private readonly onSettled: (reply: AnalyzeResponse) => void;

  constructor(makeWorker: () => Worker, onStart: (id: number) => void, onSettled: (reply: AnalyzeResponse) => void, size = poolSize()) {
    this.makeWorker = makeWorker;
    this.onStart = onStart;
    this.onSettled = onSettled;
    this.slots = Array.from({ length: Math.max(1, size) }, () => ({ worker: null, current: null }));
  }

  add(items: { id: number; file: File }[]): void {
    this.waiting.push(...items);
    this.pump();
  }

  /** Drops every replay not yet started, returning their ids; those being read finish. */
  stop(): number[] {
    const dropped = this.waiting.map((item) => item.id);
    this.waiting = [];
    return dropped;
  }

  /** Drops everything, the replays being read included, and ends the workers. */
  clear(): void {
    this.waiting = [];
    for (const slot of this.slots) {
      slot.current = null;
      slot.worker?.terminate();
      slot.worker = null;
    }
  }

  private ensureWorker(slot: (typeof this.slots)[number]): Worker {
    if (slot.worker) return slot.worker;
    const w = this.makeWorker();
    w.onmessage = (event: MessageEvent<AnalyzeResponse>) => this.finish(slot, event.data);
    w.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      this.restart(slot, event.message || "The analysis stopped on this replay; it may be too large for this device's memory.");
    };
    w.onmessageerror = () => this.restart(slot, "The analysis worker sent back a report the page could not read.");
    slot.worker = w;
    return w;
  }

  private restart(slot: (typeof this.slots)[number], error: string): void {
    slot.worker?.terminate();
    slot.worker = null;
    if (slot.current) this.finish(slot, { id: slot.current.id, ok: false, error });
  }

  private pump(): void {
    for (const slot of this.slots) if (!slot.current && this.waiting.length) void this.start(slot);
  }

  private async start(slot: (typeof this.slots)[number]): Promise<void> {
    const next = this.waiting.shift()!;
    slot.current = next;
    this.onStart(next.id);
    let bytes: ArrayBuffer;
    try {
      bytes = await next.file.arrayBuffer();
    } catch {
      this.finish(slot, { id: next.id, ok: false, error: "The file could not be read from disk." });
      return;
    }
    if (slot.current !== next) return; // cleared while the file was read
    const request: AnalyzeRequest = { id: next.id, fileName: next.file.name, bytes };
    this.ensureWorker(slot).postMessage(request, [bytes]);
  }

  private finish(slot: (typeof this.slots)[number], reply: AnalyzeResponse): void {
    if (slot.current?.id !== reply.id) return;
    slot.current = null;
    this.onSettled(reply);
    this.pump();
  }
}

/**
 * How many replays to read at once: one per spare core, kept to four, and to two on a device that reports under 4 GB of
 * memory (navigator.deviceMemory, Chromium only; elsewhere the cores decide). Timed on the production build, headless
 * Chromium on a quiet 12-core machine, 31 Dec 2026 (.cache/debug/folder-drop/prod.mjs): 300 October replays in 154 s
 * with one worker, 108 s with two and 97 s with four. The page's own thread was idle 73% of a four-worker read
 * (prof.mjs), so it is not the limit; the workers slow each other -- a game analysed alone took 421 ms on average,
 * four at once 1,107 ms each (100 replays) -- most likely contending for memory, which is not measured.
 */
export function poolSize(): number {
  const nav = typeof navigator === "undefined" ? undefined : (navigator as Navigator & { deviceMemory?: number });
  const cores = nav?.hardwareConcurrency ?? 2;
  const byCores = Math.min(4, Math.max(1, cores - 1));
  return nav?.deviceMemory != null && nav.deviceMemory < 4 ? Math.min(2, byCores) : byCores;
}
