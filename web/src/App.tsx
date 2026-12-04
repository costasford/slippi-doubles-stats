import { useCallback, useEffect, useRef, useState } from "react";
import type { AnalyzeRequest, AnalyzeResponse, GameReport } from "./report";
import { DropZone } from "./components/DropZone";
import { GameView } from "./components/GameView";
import { resultText } from "./lib/result";

// Where the page's source is published -- the owner's account, under this name, chosen 30 Nov 2026 and created
// 3 Dec 2026 (OUTSTANDING.md 7a, "The repository checked before publication — built", "Published"); package.json's
// "repository" says the same. The footer links it, which is how the page offers its source.
const SOURCE_URL = "https://github.com/costasford/slippi-doubles-stats";

interface Entry {
  id: number;
  fileName: string;
  status: "pending" | "done" | "error";
  report?: GameReport;
  error?: string;
}

export function App() {
  const worker = useRef<Worker | null>(null);
  const nextId = useRef(1);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    const w = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (event: MessageEvent<AnalyzeResponse>) => {
      const reply = event.data;
      setEntries((list) => list.map((e) => (e.id !== reply.id ? e : reply.ok ? { ...e, status: "done", report: reply.report } : { ...e, status: "error", error: reply.error })));
      if (reply.ok) setSelected((current) => current ?? reply.id);
    };
    w.onerror = (event) => {
      setEntries((list) => list.map((e) => (e.status === "pending" ? { ...e, status: "error", error: event.message || "The analysis worker stopped." } : e)));
    };
    worker.current = w;
    return () => w.terminate();
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    const replays = files.filter((f) => f.name.toLowerCase().endsWith(".slp"));
    const skipped = files.length - replays.length;
    const added: Entry[] = replays.map((f) => ({ id: nextId.current++, fileName: f.name, status: "pending" }));
    if (skipped > 0) added.push({ id: nextId.current++, fileName: `${skipped} file${skipped === 1 ? "" : "s"}`, status: "error", error: "Not .slp replays, so not read." });
    setEntries((list) => [...list, ...added]);
    for (let i = 0; i < replays.length; i++) {
      const bytes = await replays[i].arrayBuffer();
      const request: AnalyzeRequest = { id: added[i].id, fileName: replays[i].name, bytes };
      worker.current?.postMessage(request, [bytes]);
    }
  }, []);

  const current = entries.find((e) => e.id === selected && e.report);
  const firstPending = entries.find((e) => e.status === "pending")?.id;

  return (
    <div className="app">
      <header className="app-header">
        <h1>Slippi Doubles Stats</h1>
        <p className="muted">Post-game stats for Melee doubles, with every hit traced to the player who landed it.</p>
      </header>
      <DropZone onFiles={addFiles} compact={entries.length > 0} />
      {entries.length > 0 && (
        <nav className="games" aria-label="Games">
          {entries.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`game-tab ${e.status}${e.id === selected ? " selected" : ""}`}
              disabled={e.status !== "done"}
              onClick={() => setSelected(e.id)}
              title={e.error ?? e.fileName}
              aria-current={e.id === selected ? "true" : undefined}
            >
              <span className="file">{e.fileName}</span>
              <span className="status">
                {e.status === "pending" ? (e.id === firstPending ? "reading…" : "queued") : e.status === "error" ? "couldn't read" : e.report ? [e.report.stage, resultText(e.report).short].filter(Boolean).join(" · ") : null}
              </span>
            </button>
          ))}
        </nav>
      )}
      {current?.report && <GameView key={current.id} report={current.report} />}
      <footer className="app-footer muted small">
        <p>Computed in your browser by slippi-doubles-stats, on top of slippi-js. Replays are read locally and never uploaded.</p>
        <p>
          <a href={SOURCE_URL}>Source code</a> (LGPL-3.0-or-later) · <a href="./third-party-licenses.txt">Third-party licences</a> ·{" "}
          <a href={`${SOURCE_URL}#sources-and-acknowledgements`}>Sources and credits</a>
        </p>
        <p>
          Frame data in part from <a href="https://www.ssbwiki.com">SmashWiki</a> (
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) and libmelee (LGPL-3.0). Not affiliated with Project Slippi,
          Nintendo or HAL Laboratory.
        </p>
      </footer>
    </div>
  );
}
