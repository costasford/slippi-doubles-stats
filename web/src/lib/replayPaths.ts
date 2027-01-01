// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Where each replay came from (1 Jan 2027, for the Dolphin clip files: src/dolphinPlayback.mjs's replayPath). A page is
// never told a file's full path, only, for some ways in, its path inside the folder the visitor gave: a folder dropped or
// chosen (the entry's fullPath, the input's webkitRelativePath), or a watched folder (the walk's own path). Kept beside
// the File, in a WeakMap, so nothing else about how files travel through the page changes; the worker never sees it.

export interface ReplaySource {
  /** watch: a watched folder; folder: "Choose folder"; drop-folder: a folder dropped; file: a file alone; sample: the page's own. */
  kind: "watch" | "folder" | "drop-folder" | "file" | "sample";
  /**
   * The path, "/"-separated: for a folder dropped or chosen, the browser's, the folder's own name first; for a watched
   * folder, inside it, the folder's name not included (it is the folder whose path the visitor gives); a file's name alone.
   */
  rel: string;
  /** The folder's own name, or null where there is none (a file alone, a sample). */
  root: string | null;
}

const sources = new WeakMap<File, ReplaySource>();

export function setSource(file: File, source: ReplaySource): void {
  sources.set(file, source);
}

/** A file's source, a file alone where none was kept. */
export function sourceOf(file: File): ReplaySource {
  return sources.get(file) ?? { kind: "file", rel: file.name, root: null };
}

/** The source of a path inside a dropped or chosen folder ("Slippi/2026-12/Game.slp", with or without a leading "/"). */
export function folderSource(kind: "folder" | "drop-folder", path: string): ReplaySource {
  const rel = path.replace(/^\/+/, "");
  const parts = rel.split("/");
  return parts.length > 1 ? { kind, rel, root: parts[0] } : { kind: "file", rel, root: null };
}
