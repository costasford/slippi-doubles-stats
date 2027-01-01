import { nightOf } from "./scan";
import { setSource } from "./replayPaths";

// A live session: the owner's pick of 31 Dec 2026 from the page's feature plan (.cache/debug/improvements/
// features-2026-12-31.md, item 8). The visitor picks their Slippi folder once; the page reads tonight's games already in
// it, then looks every few seconds for a new one and reads each as soon as Slippi has finished writing it. Chrome and
// Edge only: it needs the File System Access API's directory picker, which Firefox and Safari do not have, and there the
// button is not shown. The folder is only read, never written, and nothing leaves the browser.
//
// A replay is finished when its raw element's length is set: Slippi writes 0 there while the game is in progress and
// fills it in when the game ends (slippi-wiki SPEC.md at 3c3a0b6, "The raw Element"). The length is the four bytes
// after the file's first eleven, `{U\x03raw[$U#l`, big-endian: 9,607,654 in the first sample game, a 9,608,040-byte file.
//
// A hidden tab's timers are slowed by the browser -- Chrome's documented throttling of a hidden page's chained timers
// runs them about once a minute after five minutes hidden (from Chrome's own notes, not measured here) -- so while the
// game is in front a new game may be read up to a minute after it ends.

/** Whether this browser can watch a folder: the directory picker exists. */
export const canWatch = (): boolean => typeof window !== "undefined" && "showDirectoryPicker" in window;

/** How often the folder is looked at. */
export const WATCH_MS = 4000;

/** Whether a replay has been finished: its raw element's length is set (above). */
export async function isFinished(file: File): Promise<boolean> {
  if (file.size < 15) return false;
  const head = new DataView(await file.slice(0, 15).arrayBuffer());
  return head.getUint32(11) !== 0;
}

/** The night of a replay by Slippi's own file name (Game_YYYYMMDDTHHMMSS.slp), or null for another name. */
function nightOfName(name: string): string | null {
  const m = /(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(name);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d, h, mi, s);
  return Number.isNaN(date.getTime()) ? null : nightOf(date);
}

// The async iterator of a directory handle, which TypeScript's DOM types do not list everywhere.
type DirectoryHandle = FileSystemDirectoryHandle & { entries(): AsyncIterable<[string, FileSystemHandle]> };

/**
 * Every .slp under `dir`, with its path. Slippi can file replays in a folder a month ("2026-12"): one named for a month
 * before `night`'s is passed over, as it holds no game of tonight's, so a folder of years is not walked every few seconds.
 */
async function* replaysIn(dir: DirectoryHandle, night: string, path = ""): AsyncGenerator<{ path: string; name: string; handle: FileSystemFileHandle }> {
  const month = night.slice(0, 7);
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === "file") {
      if (name.toLowerCase().endsWith(".slp")) yield { path: path + name, name, handle: handle as FileSystemFileHandle };
    } else if (!(/^\d{4}-\d{2}$/.test(name) && name < month)) {
      yield* replaysIn(handle as DirectoryHandle, night, `${path}${name}/`);
    }
  }
}

export interface Watcher {
  stop(): void;
}

/**
 * Watch `dir`: every WATCH_MS, the finished replays of the night watching began or later (by Slippi's file name, else by
 * the file's last change) not yet given are passed to `onReplays`, in path order. A replay still being written, or one
 * that could not be read this time, is looked at again next time. `onError` is told once if the folder itself can no
 * longer be walked, and watching stops.
 */
export function watchFolder(dir: FileSystemDirectoryHandle, onReplays: (files: File[]) => void, onError: (message: string) => void): Watcher {
  const given = new Set<string>();
  const old = new Set<string>();
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // The night watching began, fixed: recomputed at each look, a game started before 6 a.m. and finished after fell into
  // the night before and was never read (found by review, 31 Dec 2026). A later night's games are read too.
  const night = nightOf(new Date());
  const look = async () => {
    const fresh: { path: string; file: File }[] = [];
    for await (const { path, name, handle } of replaysIn(dir as DirectoryHandle, night)) {
      if (given.has(path) || old.has(path)) continue;
      const byName = nightOfName(name);
      if (byName != null && byName < night) {
        old.add(path);
        continue;
      }
      // One file's error is that file's, looked at again next time: Slippi writes a replay all through its game, and a
      // file changed between getFile and the read throws (NotReadableError in Chromium), as does one moved or deleted
      // since the walk (found by review, 31 Dec 2026: before, any such error stopped the watching for good). Only the
      // folder's own walk failing stops it.
      let file: File;
      try {
        file = await handle.getFile();
        if ((byName ?? nightOf(new Date(file.lastModified))) < night) {
          old.add(path);
          continue;
        }
        if (!(await isFinished(file))) continue;
      } catch {
        continue;
      }
      given.add(path);
      fresh.push({ path, file });
    }
    // Each file's path inside the watched folder, for a Dolphin clip file (lib/replayPaths.ts).
    for (const f of fresh) setSource(f.file, { kind: "watch", rel: f.path, root: dir.name });
    if (fresh.length && !stopped) onReplays(fresh.sort((a, b) => a.path.localeCompare(b.path)).map((f) => f.file));
  };
  const tick = () => {
    look().then(
      () => {
        if (!stopped) timer = setTimeout(tick, WATCH_MS);
      },
      (e: unknown) => {
        if (stopped) return;
        stopped = true;
        onError(e instanceof Error ? e.message : String(e));
      },
    );
  };
  tick();
  return {
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}

// The folder picked last, kept in this browser so that the next visit can watch it again with one click; the browser
// asks again for permission to read it then.
const DB = "sds-live";
const STORE = "folder";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveFolder(dir: FileSystemDirectoryHandle): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(dir, "last");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await open();
    const dir = await new Promise<FileSystemDirectoryHandle | null>((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).get("last");
      request.onsuccess = () => resolve((request.result as FileSystemDirectoryHandle | undefined) ?? null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return dir;
  } catch {
    return null;
  }
}

/** Ask to read `dir` again (a click's handler: the browser asks only in answer to one). */
export async function mayRead(dir: FileSystemDirectoryHandle): Promise<boolean> {
  const handle = dir as FileSystemDirectoryHandle & {
    queryPermission?: (d: { mode: "read" }) => Promise<PermissionState>;
    requestPermission?: (d: { mode: "read" }) => Promise<PermissionState>;
  };
  if ((await handle.queryPermission?.({ mode: "read" })) === "granted") return true;
  return (await handle.requestPermission?.({ mode: "read" })) === "granted";
}
