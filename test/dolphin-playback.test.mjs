import assert from "node:assert/strict";
import test from "node:test";
import { cleanBase, isFullPath, mergeClips, playbackQueue, replayPath } from "../src/dolphinPlayback.mjs";

// The playback Dolphin's file (src/dolphinPlayback.mjs, 1 Jan 2027). Its format was read off Dolphin's source (since
// played once in Dolphin, .cache/debug/highlights/dolphin-check/RESULT.txt); these tests pin what this project writes,
// not what Dolphin does with it.

test("cleanBase: quotes, trailing separators, roots, forward and mixed separators", () => {
  assert.equal(cleanBase('  "C:\\Users\\you\\Documents\\Slippi\\"  '), "C:\\Users\\you\\Documents\\Slippi");
  assert.equal(cleanBase("'C:\\Slippi'"), "C:\\Slippi");
  assert.equal(cleanBase("C:/Users/you/Documents/Slippi/"), "C:\\Users\\you\\Documents\\Slippi");
  assert.equal(cleanBase("C:\\Users/you\\\\Documents//Slippi"), "C:\\Users\\you\\Documents\\Slippi");
  assert.equal(cleanBase("C:\\"), "C:\\");
  assert.equal(cleanBase('"C:\\\\"'), "C:\\");
  assert.equal(cleanBase("C:/"), "C:\\");
  assert.equal(cleanBase("\\\\nas\\replays\\Slippi\\"), "\\\\nas\\replays\\Slippi");
  assert.equal(cleanBase("/Users/you/Slippi/"), "/Users/you/Slippi");
  assert.equal(cleanBase("/"), "/");
  assert.equal(cleanBase("/home/you/odd\\name"), "/home/you/odd\\name", "a POSIX backslash is a file name's character");
  assert.equal(cleanBase("   "), "");
  assert.equal(cleanBase(undefined), "");
});

test("isFullPath: a drive with a separator, UNC or a leading slash", () => {
  for (const s of ["C:\\", "C:\\Slippi", "\\\\nas\\share", "/Users/you"]) assert.ok(isFullPath(s), s);
  for (const s of ["", "C:", "C:Slippi", "Slippi", "Documents\\Slippi", "Documents/Slippi"]) assert.ok(!isFullPath(s), s);
});

test("replayPath: a quoted Windows base with a trailing backslash, a watched folder", () => {
  const r = replayPath('"C:\\Users\\you\\Documents\\Slippi\\"', { kind: "watch", rel: "2026-12/Game_20261231T220102.slp", root: "Slippi" });
  assert.deepEqual(r, { path: "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game_20261231T220102.slp", exact: true, note: null });
});

test("replayPath: the browser's '/' parts become backslashes under a forward-slash or mixed Windows base", () => {
  const src = { kind: "folder", rel: "Slippi/2026-12/Game.slp", root: "Slippi" };
  assert.equal(replayPath("C:/Users/you/Documents/Slippi", src).path, "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game.slp");
  assert.equal(replayPath("C:\\Users/you\\Documents/Slippi/", src).path, "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game.slp");
});

test("replayPath: UNC", () => {
  const r = replayPath("\\\\nas\\replays\\Slippi", { kind: "folder", rel: "Slippi/Game.slp", root: "Slippi" });
  assert.deepEqual(r, { path: "\\\\nas\\replays\\Slippi\\Game.slp", exact: true, note: null });
});

test("replayPath: POSIX", () => {
  const r = replayPath("/Users/you/Slippi/", { kind: "drop-folder", rel: "Slippi/2026-12/Game.slp", root: "Slippi" });
  assert.deepEqual(r, { path: "/Users/you/Slippi/2026-12/Game.slp", exact: true, note: null });
  // A Mac's file system ignores case, so the folder typed in another case is still the picked folder (the review of
  // 1 Jan 2027: the first rule compared with case and doubled the folder); and either Unicode normalization matches.
  const macCase = replayPath("/Users/you/slippi", { kind: "folder", rel: "Slippi/Game.slp", root: "Slippi" });
  assert.deepEqual(macCase, { path: "/Users/you/slippi/Game.slp", exact: true, note: null });
  const nfd = replayPath("/Users/you/Cafe\u0301", { kind: "folder", rel: "Caf\u00e9/Game.slp", root: "Caf\u00e9" });
  assert.equal(nfd.path, "/Users/you/Cafe\u0301/Game.slp");
});

test("replayPath: a repeated root is dropped, without regard to case under a Windows base", () => {
  const r = replayPath("C:\\Users\\you\\Documents\\slippi", { kind: "folder", rel: "Slippi/2026-12/Game.slp", root: "Slippi" });
  assert.deepEqual(r, { path: "C:\\Users\\you\\Documents\\slippi\\2026-12\\Game.slp", exact: true, note: null });
});

test("replayPath: the parent folder given, so the root is kept, with its note, and the path is a guess", () => {
  const r = replayPath("C:\\Users\\you\\Documents", { kind: "drop-folder", rel: "Slippi/2026-12/Game.slp", root: "Slippi" });
  assert.equal(r.path, "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game.slp");
  // Not exact (the review of 1 Jan 2027): that the folder given holds the picked one is assumed, not known.
  assert.equal(r.exact, false);
  assert.equal(r.note, "assumed the folder you gave contains 'Slippi'");
});

test("replayPath: a drive root as the base", () => {
  const kept = replayPath("C:\\", { kind: "folder", rel: "Slippi/Game.slp", root: "Slippi" });
  assert.equal(kept.path, "C:\\Slippi\\Game.slp");
  assert.equal(kept.exact, false);
  assert.equal(kept.note, "assumed the folder you gave contains 'Slippi'");
  // A watched folder with no name to check the base against: assumed to be the base (the page always names it).
  const watched = replayPath("C:\\", { kind: "watch", rel: "Game.slp", root: null });
  assert.deepEqual(watched, { path: "C:\\Game.slp", exact: false, note: "assumed the folder you gave is the one being watched" });
});

test("replayPath: a watched folder whose root does not match the base keeps base + rel, a guess, with a note", () => {
  const r = replayPath("C:\\Users\\you\\Documents\\Replays", { kind: "watch", rel: "2026-12/Game.slp", root: "Slippi" });
  assert.equal(r.path, "C:\\Users\\you\\Documents\\Replays\\2026-12\\Game.slp");
  assert.equal(r.exact, false);
  assert.equal(r.note, "the folder you gave does not end in 'Slippi', the folder being watched: assumed it is that folder");
});

test("replayPath: a folder kept from one month's pick is not exact for a file picked from the next month's folder", () => {
  // The review of 1 Jan 2027 (pw-twofolders.txt): Slippi files replays by month, so the folder kept from picking 2026-12
  // under a pick of 2027-01 gave ...\2026-12\2027-01\Game.slp, a path that does not exist, marked exact and saved with
  // nothing asked.
  const base = "C:\\Users\\you\\Documents\\Slippi\\2026-12";
  const r = replayPath(base, { kind: "folder", rel: "2027-01/Game_20270101T200000.slp", root: "2027-01" });
  assert.equal(r.path, "C:\\Users\\you\\Documents\\Slippi\\2026-12\\2027-01\\Game_20270101T200000.slp");
  assert.equal(r.exact, false);
  assert.equal(r.note, "assumed the folder you gave contains '2027-01'");
  // The same month's pick is exact.
  assert.deepEqual(replayPath(base, { kind: "folder", rel: "2026-12/Game.slp", root: "2026-12" }), { path: base + "\\Game.slp", exact: true, note: null });
  // And a watched folder of the next month under the kept one.
  assert.equal(replayPath(base, { kind: "watch", rel: "Game.slp", root: "2027-01" }).exact, false);
});

test("replayPath: exact only where no note assumes anything", () => {
  const sources = [
    { kind: "watch", rel: "2026-12/Game.slp", root: "Slippi" },
    { kind: "watch", rel: "Game.slp", root: null },
    { kind: "folder", rel: "Slippi/2026-12/Game.slp", root: "Slippi" },
    { kind: "drop-folder", rel: "Slippi/Game.slp", root: "Slippi" },
    { kind: "folder", rel: "Game.slp", root: null },
    { kind: "file", rel: "Game.slp", root: null },
  ];
  for (const base of ["C:\\Users\\you\\Slippi", "C:\\Users\\you", "C:\\", "/Users/you/Slippi", "Slippi", ""]) {
    for (const src of sources) {
      const r = replayPath(base, src);
      if (r.exact) assert.ok(r.note === null || !/assum|guess|not a full path|does not end/.test(r.note), `${base} ${JSON.stringify(src)}: ${r.note}`);
    }
  }
  const loose = replayPath("C:\\Slippi", { kind: "folder", rel: "Game.slp", root: null });
  assert.deepEqual(loose, { path: "C:\\Slippi\\Game.slp", exact: false, note: "assumed directly in that folder" });
});

test("replayPath: a loose file is assumed directly in the folder (exact: false)", () => {
  const r = replayPath("C:\\Users\\you\\Documents\\Slippi", { kind: "file", rel: "Game_20261231T220102.slp", root: null });
  assert.equal(r.path, "C:\\Users\\you\\Documents\\Slippi\\Game_20261231T220102.slp");
  assert.equal(r.exact, false);
  assert.match(r.note, /^assumed directly in that folder/);
});

test("replayPath: a sample, or no source, gives null", () => {
  assert.equal(replayPath("C:\\Slippi", { kind: "sample", rel: "", root: null }), null);
  assert.equal(replayPath("C:\\Slippi", null), null);
  assert.equal(replayPath("C:\\Slippi", undefined), null);
});

test("replayPath: a base that is not a full path is marked not exact, with a note", () => {
  const rel = replayPath("Documents\\Slippi", { kind: "folder", rel: "Slippi/Game.slp", root: "Slippi" });
  assert.ok(!isFullPath(rel.path));
  assert.equal(rel.exact, false);
  assert.match(rel.note, /not a full path/);
  const driveRelative = replayPath("C:Slippi", { kind: "watch", rel: "Game.slp", root: "Slippi" });
  assert.equal(driveRelative.path, "C:Slippi\\Game.slp");
  assert.equal(driveRelative.exact, false);
  assert.match(driveRelative.note, /not a full path/);
  const none = replayPath("", { kind: "watch", rel: "2026-12/Game.slp", root: "Slippi" });
  assert.equal(none.path, "2026-12/Game.slp", "no base: not made to look absolute");
  assert.equal(none.exact, false);
  assert.match(none.note, /^no folder given/);
});

test("replayPath: a character outside the Basic Multilingual Plane is warned about", () => {
  const r = replayPath("C:\\Users\\you\\Slippi \u{1F3AE}", { kind: "watch", rel: "Game.slp", root: "Slippi \u{1F3AE}" });
  assert.equal(r.exact, true);
  assert.match(r.note, /outside the Basic Multilingual Plane/);
  assert.equal(replayPath("C:\\Users\\you\\Café\\Slippi", { kind: "watch", rel: "Game.slp", root: "Slippi" }).note, null);
});

test("mergeClips: overlapping and within the gap merge, beyond it stay apart, sorted, input untouched", () => {
  const clips = [[500, 600], [100, 200], [260, 300], [150, 250]];
  assert.deepEqual(mergeClips(clips, 60), [[100, 300], [500, 600]]);
  assert.deepEqual(clips[0], [500, 600]);
  assert.deepEqual(mergeClips([[0, 100], [160, 200]]), [[0, 200]], "60 apart merges (default gap)");
  assert.deepEqual(mergeClips([[0, 100], [161, 200]]), [[0, 100], [161, 200]], "61 apart stays apart");
  assert.deepEqual(mergeClips([[0, 500], [100, 200]]), [[0, 500]], "a contained clip");
  assert.deepEqual(mergeClips([]), []);
});

test("playbackQueue: a JSON round trip with only mode and queue, integer frames and escaped backslashes", () => {
  const a = "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game_20261231T220102.slp";
  const b = "C:\\Users\\you\\Documents\\Slippi\\2026-12\\Game_20261231T221540.slp";
  const q = playbackQueue([
    { path: a, startFrame: 4195.4, endFrame: 5345.6, label: "Biggest punish", name: "someone" },
    { path: b, startFrame: -200, endFrame: 507 },
  ]);
  const text = JSON.stringify(q);
  assert.ok(text.includes("C:\\\\Users\\\\you"), "backslashes escaped in the file");
  const back = JSON.parse(text);
  assert.deepEqual(back, {
    mode: "queue",
    queue: [
      { path: a, startFrame: 4195, endFrame: 5346 },
      { path: b, startFrame: -123, endFrame: 507 },
    ],
  });
  assert.deepEqual(Object.keys(back), ["mode", "queue"]);
  for (const e of back.queue) {
    assert.deepEqual(Object.keys(e), ["path", "startFrame", "endFrame"]);
    assert.ok(Number.isInteger(e.startFrame) && Number.isInteger(e.endFrame));
  }
});

test("playbackQueue: clamping to -123, empty paths and empty clips dropped", () => {
  const q = playbackQueue([
    { path: "", startFrame: 0, endFrame: 100 },
    { path: "   ", startFrame: 0, endFrame: 100 },
    { path: null, startFrame: 0, endFrame: 100 },
    { path: "/x/a.slp", startFrame: -500, endFrame: -150 },
    { path: "/x/a.slp", startFrame: 300, endFrame: 300 },
    { path: "/x/a.slp", startFrame: 300, endFrame: Number.NaN },
    { path: "/x/a.slp", startFrame: -999, endFrame: 40 },
  ]);
  assert.deepEqual(q, { mode: "queue", queue: [{ path: "/x/a.slp", startFrame: -123, endFrame: 40 }] });
  assert.deepEqual(playbackQueue([]), { mode: "queue", queue: [] });
});

test("playbackQueue: one replay's clips merged within 60 and apart beyond, replays in the order of their first item", () => {
  const a = "/x/a.slp";
  const b = "/x/b.slp";
  const q = playbackQueue([
    { path: a, startFrame: 1000, endFrame: 1200 },
    { path: b, startFrame: 50, endFrame: 150 },
    { path: a, startFrame: 100, endFrame: 400 },
    { path: a, startFrame: 1260, endFrame: 1300 },
    { path: a, startFrame: 461, endFrame: 500 },
  ]);
  assert.deepEqual(q.queue, [
    { path: a, startFrame: 100, endFrame: 400 },
    { path: a, startFrame: 461, endFrame: 500 },
    { path: a, startFrame: 1000, endFrame: 1300 },
    { path: b, startFrame: 50, endFrame: 150 },
  ]);
});

// The review of 1 Jan 2027 (.cache/debug/highlights/core-verify.txt): each case it ran against the first draft.
test("cleanBase: a lone quote, curled quotes, invisible marks and an escaped UNC prefix", () => {
  assert.equal(cleanBase('C:\\Users\\you\\Slippi"'), "C:\\Users\\you\\Slippi");
  assert.equal(cleanBase('"C:\\Users\\you\\Slippi'), "C:\\Users\\you\\Slippi");
  assert.equal(cleanBase("\u201CC:\\Slippi\u201D"), "C:\\Slippi");
  assert.equal(cleanBase("\u202AC:\\Users\\you\\Slippi"), "C:\\Users\\you\\Slippi");
  assert.equal(cleanBase("\\\\\\\\nas\\\\share\\\\Slippi"), "\\\\nas\\share\\Slippi");
});

test("replayPath: degenerate bases and sources are not taken as exact", () => {
  assert.equal(replayPath("C:\\Users\\you\\Slippi", { kind: "watch", rel: "", root: "Slippi" }), null, "no file named");
  assert.equal(replayPath("C:\\Slippi", { kind: "folder", rel: undefined, root: "Slippi" }), null);
  assert.equal(replayPath("\\\\", { kind: "watch", rel: "Game.slp", root: null }).exact, false, "a UNC prefix with no server");
  const file = replayPath("C:\\Slippi\\Game_1.slp", { kind: "watch", rel: "Game.slp", root: null });
  assert.equal(file.exact, false);
  assert.match(file.note, /looks like a replay file/);
  const bad = replayPath("C:\\Sli|ppi", { kind: "watch", rel: "Game.slp", root: null });
  assert.equal(bad.exact, false);
  assert.match(bad.note, /cannot hold/);
  assert.equal(replayPath("\\\\?\\C:\\Slippi", { kind: "watch", rel: "Game.slp", root: "Slippi" }).exact, true, "the \\\\?\\ prefix's ? is allowed");
  const lone = replayPath("C:\\Users\\you\\Slippi", { kind: "watch", rel: "Game\uD83C.slp", root: "Slippi" });
  assert.equal(lone.exact, false);
  assert.match(lone.note, /broken character/);
});

test("replayPath: a folder source whose rel leaves off its root still names the file inside it", () => {
  const r = replayPath("C:\\Users\\you", { kind: "folder", rel: "2026-12/Game.slp", root: "Slippi" });
  assert.deepEqual(r, { path: "C:\\Users\\you\\Slippi\\2026-12\\Game.slp", exact: false, note: "assumed the folder you gave contains 'Slippi'" });
  const inRoot = replayPath("C:\\Users\\you\\Slippi", { kind: "folder", rel: "2026-12/Game.slp", root: "Slippi" });
  assert.deepEqual(inRoot, { path: "C:\\Users\\you\\Slippi\\2026-12\\Game.slp", exact: true, note: null });
});

test("playbackQueue: frames within INT_MAX, one Windows replay however spelled, odd input", () => {
  const q = playbackQueue([
    { path: "C:\\S\\a.slp", startFrame: 0, endFrame: Number.MAX_SAFE_INTEGER },
    { path: " c:\\s\\A.slp ", startFrame: 10, endFrame: 20 },
    { path: "C:\\S\\b\uD83C.slp", startFrame: 0, endFrame: 10 },
  ]);
  assert.deepEqual(q.queue, [{ path: "C:\\S\\a.slp", startFrame: 0, endFrame: 2147483647 }]);
  assert.deepEqual(playbackQueue({}), { mode: "queue", queue: [] });
  assert.deepEqual(mergeClips([[200, 100], [0, Number.NaN], [1, 5]]), [[1, 5]]);
});
