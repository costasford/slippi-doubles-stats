import { useEffect, useRef, useState } from "react";
import { canWatch, loadFolder, mayRead, saveFolder, watchFolder, type Watcher } from "../lib/live";

type Picker = { showDirectoryPicker(options?: { id?: string; mode?: "read" }): Promise<FileSystemDirectoryHandle> };

/**
 * A live session (src/lib/live.ts): pick the Slippi folder, and tonight's games in it are read, then each new one as
 * Slippi finishes it. Not shown where the browser has no directory picker (Firefox, Safari, a phone).
 */
export function WatchBar({ onReplays }: { onReplays: (files: File[]) => void }) {
  const [supported] = useState(canWatch);
  const [watching, setWatching] = useState<string | null>(null);
  const [saved, setSaved] = useState<FileSystemDirectoryHandle | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const watcher = useRef<Watcher | null>(null);
  // The latest handler, so that a watcher started earlier always adds to the page as it is now.
  const take = useRef(onReplays);
  take.current = onReplays;

  useEffect(() => {
    if (supported) void loadFolder().then(setSaved);
    return () => watcher.current?.stop();
  }, [supported]);
  if (!supported) return null;

  const start = (dir: FileSystemDirectoryHandle) => {
    watcher.current?.stop();
    setProblem(null);
    setWatching(dir.name);
    watcher.current = watchFolder(
      dir,
      (files) => take.current(files),
      (message) => {
        setWatching(null);
        setProblem(`Stopped watching “${dir.name}”: ${message}`);
      },
    );
    setSaved(dir);
    void saveFolder(dir).catch(() => {});
  };
  const pick = async () => {
    try {
      start(await (window as unknown as Picker).showDirectoryPicker({ id: "slippi", mode: "read" }));
    } catch (e) {
      // Closing the picker is no problem.
      if (!(e instanceof DOMException && e.name === "AbortError")) setProblem(e instanceof Error ? e.message : String(e));
    }
  };
  const again = async () => {
    if (!saved) return;
    try {
      if (await mayRead(saved)) start(saved);
      else setProblem(`The browser did not allow reading “${saved.name}”. Choose it again with Watch a folder.`);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    }
  };
  const stop = () => {
    watcher.current?.stop();
    watcher.current = null;
    setWatching(null);
  };

  return (
    <div className="watch-bar small" role="group" aria-label="Live session">
      {watching ? (
        <>
          <span className="live-dot" aria-hidden="true" />
          <span>
            Watching <strong>{watching}</strong>: tonight&apos;s games are read, and each new one as Slippi finishes it.
          </span>
          <button type="button" onClick={stop}>
            Stop watching
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={pick}>
            Watch a folder
          </button>
          {saved && (
            <button type="button" onClick={again}>
              Watch “{saved.name}” again
            </button>
          )}
          <span className="muted">Pick your Slippi folder: tonight&apos;s games are read, then each new one as you play.</span>
        </>
      )}
      {problem && (
        <p className="watch-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
