// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// A highlight's clips as a file Slippi's playback Dolphin plays (1 Jan 2027): the replay's full path on the visitor's
// computer, rebuilt from the folder they give and the path the page was handed, and a queue of
// {path, startFrame, endFrame} entries. Pure: no file is read or written here, and nothing checks that a path exists.
//
// What the format was read off -- read off source, ~~NOT run in Dolphin. Nothing here has been played yet: whether the
// clips start and end where the frames say, whether the queue advances, how long a late startFrame's fast-forward
// takes, and what a wrong path looks like are all unchecked until the manual check (.cache/debug/highlights/plan.txt,
// section 5).~~ > **Superseded** (1 Jan 2027): the manual check ran that day, once, on Windows, in Slippi's playback
// Dolphin 3.5.2, on a queue of three clips written by this file through `cli.mjs --dolphin`: the queue advanced, each
// entry stopped on its endFrame, a late startFrame's fast-forward took under a minute with the picture hidden, and a
// missing path showed only "Waiting for game..." (.cache/debug/highlights/dolphin-check/RESULT.txt; OUTSTANDING.md 7a,
// "Highlights and Dolphin clips — built"). Not seen there: a clip's exact first frame, a file saved by the page, a Mac or
// Linux. Every source below was read and is cited; none of its code is copied.
//   - project-slippi/dolphin @ accd20faa0 (read 1 Jan 2027):
//       Source/Core/Core/Slippi/SlippiReplayComm.cpp, loadFile: the top level's "mode" (default "normal"); in "queue"
//         mode each element of "queue" read as value("path", ""), value("startFrame", Slippi::GAME_FIRST_FRAME) and
//         value("endFrame", INT_MAX). The other top-level keys (replay, commandId, isRealTimeMode,
//         outputOverlayFiles, ...) have defaults there that this file's use needs, so they are left out. isNewReplay
//         also compares the queue entry's index, so two entries in a row with the same path each play.
//       Externals/nlohmann/json.hpp (3.4.0), the parser loadFile uses: ~~value() throws on a type mismatch, hence
//         integer frames~~ (this header's first draft; corrected 1 Jan 2027 by the review, which read json.hpp:1467-1495
//         and 15647-15663): a float or a boolean is static_cast to int, and only a string, null, array or object throws
//         -- and loadFile has no try around value(), so a null (JSON.stringify of NaN) would. An integer above INT_MAX
//         wraps when cast. Hence frames written finite, whole and within [-123, INT_MAX]. An unpaired surrogate, which
//         JSON.stringify writes as a \udXXX escape, fails the parse (json.hpp:2782-2796), and loadFile then falls back
//         to mode "normal" with no replay: the whole file plays nothing, so a path holding one is never written. All
//         read off the source, not run.
//       Source/Core/Core/Slippi/SlippiGame.h:28: GAME_FIRST_FRAME = -123.
//       Source/Core/Core/Slippi/SlippiGame.cpp:577-595, FromFile: the path is opened as given with std::ifstream --
//         resolved against nothing, so it must be a full path -- and on Windows first converted with
//         std::wstring_convert<std::codecvt_utf8<wchar_t>>, a UTF-8 to UCS-2 conversion for a 16-bit wchar_t, which
//         is why a path with a character outside the Basic Multilingual Plane is warned about. That is inferred from
//         the code, not tested.
//       Source/Core/Core/HW/EXI/EXI_DeviceSlippi.cpp:936-942 (an entry ends once the frame passes its endFrame),
//         966-978 (frames before startFrame are fast-forwarded, not skipped), 1157-1163 (a path that does not open
//         plays nothing and only logs "Replay file does not exist?").
//       Source/Core/UICommon/CommandLineParse.cpp:128: the playback build's -i <file>, the file Dolphin reads.
//   - project-slippi/Ishiiruka @ e0e798cb6c (read 1 Jan 2027): Source/Core/Core/Slippi/SlippiReplayComm.cpp parses the
//     same queue fields for the older playback build.
//   - project-slippi/slippi-launcher @ 952519800c (read 1 Jan 2027): src/dolphin/types.ts mirrors the same fields
//     (ReplayQueueItem: path, startFrame, endFrame, ...); src/dolphin/instance.ts spawns Dolphin with "-i <comm file>"
//     and sets no working directory; src/main/main.ts:199-324 opens a file only as {mode: "normal", replay}, so the
//     launcher itself cannot open a queue file.
//   - project-slippi/slippi-wiki COMM_SPEC.md at 3a85ce8 (CC0-1.0 from that commit; the file itself last changed at
//     73946b7584, 7 Jun 2022; read 1 Jan 2027): QueueItem {path, startFrame (default -123), endFrame (default
//     INT_MAX), gameStartAt, gameStation}, and "additional data in the JSON will not interfere with playback".

/** The replay's first frame, Slippi::GAME_FIRST_FRAME (dolphin SlippiGame.h:28 @ accd20faa0) and slippi-js Frames.FIRST. */
export const FIRST_FRAME = -123;

/** The largest frame Dolphin reads into its int: INT_MAX, loadFile's own default endFrame. */
export const LAST_FRAME = 2147483647;

/**
 * Two clips of one replay this close (frames between one's end and the next's start) play as one queue entry. A
 * judgement, not a measurement: the same 60 as plan.txt's MERGE_GAP for highlights.
 */
export const MERGE_GAP = 60;

/**
 * A Windows path: a drive letter ("C:", "C:\", "C:/") or a leading "\\" (UNC, and "\\?\"). The rule of plan.txt
 * section 3. A leading "//" is read as POSIX, not as UNC: on a Mac or Linux it is an ordinary path.
 */
const isWindows = (s) => /^[A-Za-z]:/.test(s) || s.startsWith("\\\\");

/**
 * Whether a cleaned folder is a full path Dolphin can open without resolving it -- it resolves against nothing
 * (SlippiGame.cpp:577-595 above): "C:\...", "\\server\share..." or "/...". A drive-relative "C:Slippi", a bare
 * "Slippi" or "Documents\Slippi" and an empty string are not.
 */
export function isFullPath(s) {
  return /^[A-Za-z]:\\/.test(s) || /^\\\\[^\\]/.test(s) || s.startsWith("/");
}

/** Invisible direction marks and the byte-order mark, which a copied path can carry (Windows' Security tab's copy is
 * commonly reported to add U+202A; not checked here). */
const INVISIBLE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
/** A quote at either end, straight or typographic: Explorer's "Copy as path" adds a pair, an editor may curl them, and a
 * visitor may delete only one. */
const END_QUOTES = /^["'\u201C\u201D\u2018\u2019]+|["'\u201C\u201D\u2018\u2019]+$/g;
/** A lone UTF-16 surrogate, which Dolphin's JSON parser refuses (the header). */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/**
 * The folder a visitor pasted, cleaned: trimmed; one pair of surrounding quotes removed (Windows Explorer's "Copy as
 * path" adds double quotes); trailing separators removed, but a drive root stays "C:\" and a POSIX root "/". A Windows
 * path also has every "/" turned to "\" and runs of separators collapsed (the UNC prefix "\\" kept), so a base pasted
 * as "C:/Users/you" or with mixed separators joins and compares like one pasted with backslashes. A POSIX path is left
 * as typed, but for its trailing "/": a backslash is an ordinary character in a POSIX file name.
 * @param {string} s
 * @returns {string}
 */
export function cleanBase(s) {
  let t = String(s ?? "").replace(INVISIBLE, "").trim().replace(END_QUOTES, "").trim();
  if (isWindows(t)) {
    t = t.replace(/\//g, "\\");
    const unc = t.startsWith("\\\\");
    // A UNC path copied in escaped form ("\\\\nas\\share") keeps one "\\" prefix, as a drive path loses its doubled ones.
    if (unc) t = "\\\\" + t.replace(/^\\+/, "");
    const body = t.slice(unc ? 2 : 0).replace(/\\+/g, "\\");
    if (!unc && /^[A-Za-z]:\\$/.test(body)) return body;
    return (unc ? "\\\\" : "") + body.replace(/\\+$/, "");
  }
  if (/^\/+$/.test(t)) return "/";
  return t.replace(/\/+$/, "");
}

const sepOf = (base) => (isWindows(base) ? "\\" : "/");

/** The last part of a cleaned base, "" for a root. */
function basename(base) {
  const sep = sepOf(base);
  const i = base.lastIndexOf(sep);
  return i < 0 ? base : base.slice(i + 1);
}

/**
 * Whether two folder names match, without regard to case or Unicode normalization: Windows' and a Mac's default file
 * systems (NTFS, APFS) both ignore case, and a name can reach the page in either normalization. Only Linux tells case
 * apart, where two sibling folders differing in case alone are rare enough to take the match (the review of 1 Jan 2027
 * found the first, case-sensitive POSIX rule doubled a Mac visitor's folder).
 */
const sameName = (a, b) => a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();

/** The browser's relative path in parts. The browser writes "/" (webkitRelativePath, a dropped entry's fullPath). */
const partsOf = (rel) => String(rel ?? "").split("/").filter((p) => p !== "");

/** base and parts joined with the base's separator; with no base, the parts alone (a relative path, not a full one). */
function join(base, parts) {
  const sep = sepOf(base);
  const tail = parts.join(sep);
  if (base === "") return tail;
  return base.endsWith(sep) ? base + tail : base + sep + tail;
}

/**
 * A replay's full path, rebuilt from the folder the visitor gave and the way the page was handed the file.
 * `exact` is true only where nothing was assumed: it is false for a loose file (the browser gives only its name), a base
 * that is not a full path, and a base whose last part is not the picked, dropped or watched folder's own name (the
 * folder kept from one month's pick, say, under the next month's folder: the review of 1 Jan 2027 found those written
 * as exact, so saved with nothing asked). `note` says what was assumed, or warns, in words the page shows beside the
 * path; null when nothing was. A warning that assumes nothing (a character outside the Basic Multilingual Plane) leaves
 * `exact` as it was.
 * @param {string} base the folder the visitor gave, cleaned or not
 * @param {{ kind: "watch" | "folder" | "drop-folder" | "file" | "sample", rel: string, root: string | null }} source
 *   rel: for "watch", the path below the watched folder; for "folder" and "drop-folder", the path from the picked or
 *   dropped folder, its name first (root); for "file", the file's name.
 * @returns {{ path: string, exact: boolean, note: string | null } | null} null for a sample, which is not on the
 *   visitor's computer, or for no source
 */
export function replayPath(base, source) {
  if (!source || source.kind === "sample") return null;
  const b = cleanBase(base);
  const windows = isWindows(b);
  const parts = partsOf(source.rel);
  // No file named: the path would be the folder itself, which Dolphin would try to open as a replay.
  if (parts.length === 0) return null;
  const notes = [];
  let exact = true;
  let path;
  if (source.kind === "watch") {
    path = join(b, parts);
    if (source.root && b !== "" && !sameName(basename(b), source.root)) {
      exact = false;
      notes.push(`the folder you gave does not end in '${source.root}', the folder being watched: assumed it is that folder`);
    } else if (!source.root && b !== "") {
      // The page always names the watched folder (lib/live.ts); without its name nothing checks the base is that folder.
      exact = false;
      notes.push("assumed the folder you gave is the one being watched");
    }
  } else if (source.kind === "folder" || source.kind === "drop-folder") {
    const root = source.root ?? (parts.length > 1 ? parts[0] : null);
    // The contract is that rel starts with the folder's own name; a caller that left it off still gets the file inside it.
    if (root && !sameName(parts[0], root)) parts.unshift(root);
    if (root && b !== "" && parts.length > 1 && sameName(basename(b), root)) {
      path = join(b, parts.slice(1));
    } else {
      path = join(b, parts);
      if (root && b !== "") {
        exact = false;
        notes.push(`assumed the folder you gave contains '${root}'`);
      } else if (!root && b !== "") {
        exact = false;
        notes.push("assumed directly in that folder");
      }
    }
  } else if (source.kind === "file") {
    path = join(b, parts.slice(-1));
    exact = false;
    notes.push("assumed directly in that folder; if Slippi files yours by month, use Choose folder or Watch a folder");
  } else {
    return null;
  }
  if (!isFullPath(b)) {
    exact = false;
    notes.push(
      b === ""
        ? "no folder given: Dolphin needs the replay's full path"
        : "not a full path (it should start with a drive letter such as C:\\, with \\\\ or with /): Dolphin resolves it against nothing",
    );
  }
  if (windows && /["<>|*]|\?(?<!^\\\\\?)/.test(path)) {
    exact = false;
    notes.push("the path has a character a Windows file name cannot hold (\" < > | ? *), so it cannot open: check the folder you gave");
  }
  if (/\.slp$/i.test(b)) {
    exact = false;
    notes.push("the folder you gave looks like a replay file: give the folder it is in");
  }
  if (LONE_SURROGATE.test(path)) {
    exact = false;
    notes.push("the path has a broken character, which would stop Dolphin reading the whole file, so it is left out of it");
  }
  if (/[\u{10000}-\u{10FFFF}]/u.test(path)) {
    notes.push("the path has a character outside the Basic Multilingual Plane (an emoji, say), which Dolphin on Windows may not open");
  }
  return { path, exact, note: notes.length ? notes.join("; ") : null };
}

/**
 * [from, to] clips sorted and merged where they overlap or the gap between one's end and the next's start is at most
 * `gap` frames. The input is not changed.
 * @param {[number, number][]} clips
 * @param {number} [gap]
 * @returns {[number, number][]}
 */
export function mergeClips(clips, gap = MERGE_GAP) {
  const sorted = [...(clips ?? [])]
    .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && c[1] > c[0])
    .map(([a, b]) => [a, b])
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out = [];
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && c[0] - last[1] <= gap) last[1] = Math.max(last[1], c[1]);
    else out.push(c);
  }
  return out;
}

/**
 * The playback Dolphin's queue file, as an object to JSON.stringify (which escapes a Windows path's backslashes).
 * Always queue mode, even for one clip. Each item's frames are rounded to integers and its start raised to -123; an
 * item with no path, a path holding a lone surrogate, a non-finite frame, or an end not after its start is dropped, and
 * frames are kept within [-123, INT_MAX]. Clips of one replay are sorted and
 * merged (mergeClips, MERGE_GAP), and the replays keep the order of their first item, so a night's items in play order
 * give a queue in play order with each game's clips in frame order. Only `mode` and `queue`, and per entry only
 * `path`, `startFrame` and `endFrame`, are written: no name, label, score or commandId (a random commandId would make
 * every save differ, and matters only to a Dolphin already running).
 * @param {{ path: string, startFrame: number, endFrame: number }[]} items
 * @returns {{ mode: "queue", queue: { path: string, startFrame: number, endFrame: number }[] }}
 */
export function playbackQueue(items) {
  // Keyed as the file system compares: a Windows path without regard to case, so one replay's clips merge however it
  // was spelled. The first spelling is the one written.
  const byPath = new Map();
  for (const it of Array.isArray(items) ? items : []) {
    if (!it || typeof it.path !== "string") continue;
    const path = it.path.trim();
    if (path === "" || LONE_SURROGATE.test(path)) continue;
    if (!Number.isFinite(it.startFrame) || !Number.isFinite(it.endFrame)) continue;
    const start = Math.min(Math.max(Math.round(it.startFrame), FIRST_FRAME), LAST_FRAME);
    const end = Math.min(Math.round(it.endFrame), LAST_FRAME);
    if (end <= start) continue;
    const key = isWindows(path) ? path.toLowerCase() : path;
    if (!byPath.has(key)) byPath.set(key, { path, clips: [] });
    byPath.get(key).clips.push([start, end]);
  }
  const queue = [];
  for (const { path, clips } of byPath.values()) {
    for (const [startFrame, endFrame] of mergeClips(clips)) queue.push({ path, startFrame, endFrame });
  }
  return { mode: "queue", queue };
}
