import type { AnalyzeRequest, AnalyzeResponse } from "../report";

/**
 * Replays handed to the analysis worker one at a time. A file's bytes are read only when its turn comes, so a folder
 * of hundreds of replays holds one in memory, not all of them (each is 1-5 MB, and the worker's parse of it 30-45 MB).
 * If the worker dies -- out of memory on a very long game, or a fault in the parser -- the replay it was reading is
 * marked as failed, a fresh worker is made, and the queue goes on.
 */
export class AnalysisQueue {
  private worker: Worker | null = null;
  private waiting: { id: number; file: File }[] = [];
  private current: { id: number; file: File } | null = null;

  private readonly makeWorker: () => Worker;
  private readonly onStart: (id: number) => void;
  private readonly onSettled: (reply: AnalyzeResponse) => void;

  constructor(makeWorker: () => Worker, onStart: (id: number) => void, onSettled: (reply: AnalyzeResponse) => void) {
    this.makeWorker = makeWorker;
    this.onStart = onStart;
    this.onSettled = onSettled;
  }

  add(items: { id: number; file: File }[]): void {
    this.waiting.push(...items);
    void this.pump();
  }

  /** Drops every replay not yet started, returning their ids; the one being read finishes. */
  stop(): number[] {
    const dropped = this.waiting.map((item) => item.id);
    this.waiting = [];
    return dropped;
  }

  /** Drops everything, the replay being read included, and ends the worker. */
  clear(): void {
    this.waiting = [];
    this.current = null;
    this.worker?.terminate();
    this.worker = null;
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = this.makeWorker();
    w.onmessage = (event: MessageEvent<AnalyzeResponse>) => this.finish(event.data);
    w.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      this.restart(event.message || "The analysis stopped on this replay; it may be too large for this device's memory.");
    };
    w.onmessageerror = () => this.restart("The analysis worker sent back a report the page could not read.");
    this.worker = w;
    return w;
  }

  private restart(error: string): void {
    this.worker?.terminate();
    this.worker = null;
    if (this.current) this.finish({ id: this.current.id, ok: false, error });
  }

  private async pump(): Promise<void> {
    if (this.current || this.waiting.length === 0) return;
    const next = this.waiting.shift()!;
    this.current = next;
    this.onStart(next.id);
    let bytes: ArrayBuffer;
    try {
      bytes = await next.file.arrayBuffer();
    } catch {
      this.finish({ id: next.id, ok: false, error: "The file could not be read from disk." });
      return;
    }
    if (this.current !== next) return; // cleared while the file was read
    const request: AnalyzeRequest = { id: next.id, fileName: next.file.name, bytes };
    this.ensureWorker().postMessage(request, [bytes]);
  }

  private finish(reply: AnalyzeResponse): void {
    if (this.current?.id !== reply.id) return;
    this.current = null;
    this.onSettled(reply);
    void this.pump();
  }
}
