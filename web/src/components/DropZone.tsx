import { useEffect, useRef, useState, type DragEvent } from "react";
import { folderSource, setSource } from "../lib/replayPaths";

// A dropped folder arrives as a directory entry, not as files: walk it (readEntries hands a directory over in batches,
// so it is called until it returns none). A browser without entries falls back to the files the drop lists.
async function filesOfDrop(data: DataTransfer): Promise<File[]> {
  const entries = [...data.items].map((item) => item.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => e != null);
  // Taken now: the drop's lists are emptied once the event returns, before the walk below has finished.
  const listed = [...data.files].sort((a, b) => a.name.localeCompare(b.name));
  if (entries.length === 0) return listed;
  const files: File[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      files.push(file);
      pathOf.set(file, entry.fullPath);
      // Its path inside the folder dropped, for a Dolphin clip file (lib/replayPaths.ts).
      setSource(file, folderSource("drop-folder", entry.fullPath));
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (batch.length === 0) break;
        for (const child of batch) await walk(child);
      }
    }
  };
  const pathOf = new Map<File, string>();
  try {
    for (const entry of entries) await walk(entry);
  } catch {
    // A file or folder the browser would not read (moved or deleted as it was dropped, or refused): the files the drop
    // listed, rather than nothing; a folder among them is skipped as not .slp.
    return listed;
  }
  return files.sort((a, b) => (pathOf.get(a) ?? a.name).localeCompare(pathOf.get(b) ?? b.name));
}

export function DropZone({ onFiles, compact }: { onFiles: (files: File[]) => void; compact: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  // A phone or tablet: nothing to drag from, and no folder picker to speak of. Its picker is also said to grey out a
  // file whose type it does not know when given accept=".slp" (the improvements plan, item 8: inferred, not tested on
  // a phone), so there it takes any file; addFiles keeps the .slp ones and lists the rest as skipped.
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(hover: none) and (pointer: coarse)").matches === true);

  // React passes no webkitdirectory prop through its types; set it on the element.
  useEffect(() => folder.current?.setAttribute("webkitdirectory", ""), []);

  // A folder's replays in path order, which for Slippi's own names (Game_YYYYMMDDTHHMMSS.slp) is the order they were played.
  const take = (list: FileList | null) => {
    const pathOf = (f: File) => f.webkitRelativePath || f.name;
    if (!list || !list.length) return;
    // Each file's path inside the folder chosen, or its name alone (lib/replayPaths.ts).
    for (const f of list) setSource(f, f.webkitRelativePath ? folderSource("folder", f.webkitRelativePath) : { kind: "file", rel: f.name, root: null });
    onFiles([...list].sort((a, b) => pathOf(a).localeCompare(pathOf(b))));
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    void filesOfDrop(event.dataTransfer).then((files) => files.length && onFiles(files));
  };

  return (
    <div
      className={`dropzone${over ? " over" : ""}${compact ? " compact" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <p>
        <strong>{touch ? "Choose Slippi replays" : "Drop Slippi replays or a folder here"}</strong> <span className="muted">(.slp, as many as you like)</span>
      </p>
      <div className="dropzone-buttons">
        <button type="button" onClick={() => input.current?.click()}>
          Choose files
        </button>
        {!touch && (
          <button type="button" onClick={() => folder.current?.click()}>
            Choose folder
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={touch ? undefined : ".slp"}
        multiple
        hidden
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={folder}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
      {!compact && <p className="muted small">Everything is computed in your browser. Your replays are never uploaded.</p>}
    </div>
  );
}
