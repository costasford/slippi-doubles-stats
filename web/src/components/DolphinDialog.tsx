// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Saving highlight clips as a file Slippi's playback Dolphin plays (1 Jan 2027). The owner's decisions of that day: the
// page may ask once for the replay folder's full path and keep it in this browser, with a Forget link, warning that it
// goes into any file saved and often holds the computer's user name; the help is a command to copy, never a .bat or other
// program to download. The file is src/dolphinPlayback.mjs's playbackQueue, each replay's full path rebuilt by its
// replayPath from that folder and the path the page was handed (lib/replayPaths.ts). What the file was checked to do in
// Dolphin is .cache/debug/highlights/dolphin-check/RESULT.txt (OUTSTANDING.md, "Highlights and Dolphin clips — built").
//
// One dialog for the page, opened through DolphinContext by any card. A save with no folder kept, or with a path that is
// a guess (replayPath's exact: false, which is any path resting on an assumption), opens the dialog and asks first; a
// save with a folder kept and every path exact downloads straight away and shows what it wrote, with "Change folder"
// beside it.

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { cleanBase, playbackQueue, replayPath } from "@sds/dolphinPlayback.mjs";
import type { ReplaySource } from "../lib/replayPaths";
import { forgetSetup, saveSetup, useDolphinSetup, type DolphinSetup, storageWorks } from "../lib/dolphinSetup";
import { CopyButton } from "./CopyButton";

/** What a card hands the dialog: the file's name, what it holds in words, and each game's clips with where it came from. */
export interface ClipSave {
  fileName: string;
  /** "this clip", "the night's 6 clips": the dialog's heading says what it saves. */
  what: string;
  items: { source: ReplaySource; clips: [number, number][] }[];
}

/** The samples' note, beside their unavailable button (the owner's wording of 1 Jan 2027). */
export const SAMPLE_NOTE = "The sample games are not on your computer, so Dolphin cannot open them.";

const PRIVACY =
  "Kept in this browser only, until you forget it. It is written into every file you save here, and a folder path often contains your computer's user name.";
const PRIVACY_MEMORY =
  "This browser refused to store it, so it is kept only until this page is closed. It is written into every file you save here, and a folder path often contains your computer's user name.";

interface PathRow {
  path: string;
  exact: boolean;
  note: string | null;
}

/**
 * Every full path a save would write, one row per replay, and the queue's items; the sample games, which have no path,
 * counted as games (a sample's source names its file), not as the items a request holds -- "Save all" sends one item
 * per pick, and one game can give several (the review of 1 Jan 2027: "3 sample games" said for 2).
 */
function planOf(folder: string, request: ClipSave | null) {
  const rows = new Map<string, PathRow>();
  const items: { path: string; startFrame: number; endFrame: number }[] = [];
  const samples = new Set<string>();
  for (const it of request?.items ?? []) {
    const p = replayPath(folder, it.source) as PathRow | null;
    if (!p) {
      if (it.source.kind === "sample") samples.add(it.source.rel);
      continue;
    }
    if (!rows.has(p.path)) rows.set(p.path, p);
    for (const [startFrame, endFrame] of it.clips) items.push({ path: p.path, startFrame, endFrame });
  }
  const queue = playbackQueue(items) as { mode: "queue"; queue: { path: string; startFrame: number; endFrame: number }[] };
  return { rows: [...rows.values()], queue, samples: samples.size };
}

// The names saved on this page visit, with how many times each: a second save of one name (after "Change folder", or the
// same card again) is written as "<name>-2.json", so the command shown names the file just saved rather than the first,
// which the browser would keep under the plain name while renaming the new one "(1)" (the review of 1 Jan 2027). Across
// visits the page cannot know what the downloads folder holds; the "(1)" note covers that.
const savedNames = new Map<string, number>();
function nameForSave(fileName: string): string {
  const n = (savedNames.get(fileName) ?? 0) + 1;
  savedNames.set(fileName, n);
  return n === 1 ? fileName : fileName.replace(/(\.json)?$/i, `-${n}$1`);
}

function download(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The folder the visitor is asked for, named from what the page knows of where the replays came from. */
function folderHint(request: ClipSave | null): string {
  const sources = (request?.items ?? []).map((i) => i.source).filter((s) => s.kind !== "sample");
  const rooted = sources.find((s) => s.root);
  if (rooted?.kind === "watch") return `the folder you are watching (“${rooted.root}”)`;
  // Not "or the folder it is in": a parent folder makes every picked folder's path a guess (src/dolphinPlayback.mjs
  // replayPath), so the dialog would ask on every save (the re-check of 1 Jan 2027).
  if (rooted) return `the folder you picked (“${rooted.root}”)`;
  return "the folder these replays are in";
}

/** The last part of a path, either separator. */
const lastPart = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? "";

/**
 * A path as the dialog shows it with names hidden: the visitor's folder, which often holds their user name, as "…"
 * (the review of 1 Jan 2027); the path below it as the page was handed it. Shown whole where names are not hidden.
 */
function shownPath(path: string, folder: string, hideNames: boolean, index: number): string {
  if (!hideNames) return path;
  // The replay's own name is hidden too, as the page hides it everywhere else with names hidden (a replay renamed with
  // players' names; the re-check of 1 Jan 2027): the folder as "…", the file as its place in the list.
  if (index >= 0) return `…${path.includes("\\") ? "\\" : "/"}(replay ${index + 1})`;
  const sep = path.includes("\\") ? "\\" : "/";
  if (folder && path.startsWith(folder)) {
    const rest = path.slice(folder.length);
    return `…${rest.startsWith(sep) ? "" : sep}${rest}`;
  }
  return `…${sep}${lastPart(path)}`;
}

/** The path list's summary, read out as it changes: "3 paths: 2 exact, 1 a guess". */
function pathSummary(rows: PathRow[]): string {
  if (rows.length === 0) return "";
  const guesses = rows.filter((r) => !r.exact).length;
  const exact = rows.length - guesses;
  const paths = `${rows.length} path${rows.length === 1 ? "" : "s"}`;
  if (rows.length === 1) return `${paths}: ${exact ? "exact" : "a guess"}`;
  const parts = [exact ? `${exact} exact` : "", guesses ? `${guesses} ${guesses === 1 ? "a guess" : "guesses"}` : ""].filter(Boolean);
  return `${paths}: ${parts.join(", ")}`;
}

// `from`: the control that opened it, focused again on close. Safari does not focus a button on a click, so the active
// element then is the page's body, not the button (found by the WebKit smoke run, 1 Jan 2027).
const DolphinContext = createContext<{ save: (request: ClipSave, from?: HTMLElement) => void; changeFolder: (preview: ClipSave | null, from?: HTMLElement) => void }>({
  save: () => {},
  changeFolder: () => {},
});
export const useDolphin = () => useContext(DolphinContext);

/**
 * saved: the file written, the paths it holds as they were written and the folder they were built from (a Forget after
 * it changes nothing in the file).
 */
type DialogState = { mode: "ask" | "folder" | "saved"; request: ClipSave | null; savedName?: string; rows?: PathRow[]; folder?: string; samples?: number; forgotten?: boolean };

export function DolphinProvider({ hideNames, children }: { hideNames: boolean; children: ReactNode }) {
  const setup = useDolphinSetup();
  const [state, setState] = useState<DialogState | null>(null);
  const [draft, setDraft] = useState("");
  // The ISO's path as typed, held here so that one typed before the first save is written with the folder (the review
  // of 1 Jan 2027 found it dropped), and written as typed where a folder is already kept.
  const [iso, setIso] = useState("");
  // Whether the last keep was refused by storage: the folder then lasts only until the page is closed, and is said so.
  const [memoryOnly, setMemoryOnly] = useState(() => !storageWorks());
  const opener = useRef<HTMLElement | null>(null);

  const keep = useCallback((next: DolphinSetup) => setMemoryOnly(!saveSetup(next)), []);
  const forget = useCallback(() => {
    forgetSetup();
    setMemoryOnly(!storageWorks());
    setIso("");
  }, []);

  const save = useCallback(
    (request: ClipSave, from?: HTMLElement) => {
      opener.current = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      const folder = setup?.folder ?? "";
      const plan = planOf(folder, request);
      setIso(setup?.iso ?? "");
      // Straight to the file only with a folder kept and no path a guess: a guess is said plainly before saving.
      if (setup && plan.queue.queue.length > 0 && plan.rows.every((r) => r.exact)) {
        const name = nameForSave(request.fileName);
        download(name, JSON.stringify(plan.queue, null, 2));
        setState({ mode: "saved", request, savedName: name, rows: plan.rows, folder: cleanBase(folder), samples: plan.samples });
      } else {
        setDraft(folder);
        setState({ mode: "ask", request });
      }
    },
    [setup],
  );
  const changeFolder = useCallback(
    (preview: ClipSave | null, from?: HTMLElement) => {
      opener.current = from ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      setDraft(setup?.folder ?? "");
      setIso(setup?.iso ?? "");
      setState({ mode: "folder", request: preview });
    },
    [setup],
  );
  const context = useMemo(() => ({ save, changeFolder }), [save, changeFolder]);

  return (
    <DolphinContext.Provider value={context}>
      {children}
      <DolphinDialog
        state={state}
        setState={setState}
        draft={draft}
        setDraft={setDraft}
        iso={iso}
        setIso={setIso}
        kept={setup}
        keep={keep}
        forget={forget}
        memoryOnly={memoryOnly}
        hideNames={hideNames}
        onClosed={() => {
          setState(null);
          // Focus back to the button that opened it, where it is still on the page.
          const back = opener.current;
          opener.current = null;
          if (back?.isConnected) back.focus();
        }}
      />
    </DolphinContext.Provider>
  );
}

function DolphinDialog({
  state,
  setState,
  draft,
  setDraft,
  iso,
  setIso,
  kept,
  keep,
  forget,
  memoryOnly,
  hideNames,
  onClosed,
}: {
  state: DialogState | null;
  setState: (s: DialogState | null) => void;
  draft: string;
  setDraft: (s: string) => void;
  iso: string;
  setIso: (s: string) => void;
  kept: DolphinSetup | null;
  keep: (setup: DolphinSetup) => void;
  forget: () => void;
  memoryOnly: boolean;
  hideNames: boolean;
  onClosed: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const introId = useId();
  const folderId = useId();
  const privacyId = useId();
  const guessId = useId();
  const mode = state?.mode ?? null;
  // What a Forget did, said in a status line that is on the page, empty, before it is given its text, so that it is
  // announced (a live region inserted already holding its text often is not).
  const [status, setStatus] = useState("");
  const request = state?.request ?? null;
  useEffect(() => setStatus(""), [mode, request]);

  // A native modal dialog: the browser keeps focus inside it and closes it on Escape (the close event below).
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (state && !d.open) d.showModal();
    if (!state && d.open) d.close();
  }, [state]);
  // Focus where the visitor acts next: the folder field when asked, else the heading, which reads what was saved.
  useEffect(() => {
    if (mode === "ask" || mode === "folder") inputRef.current?.focus();
    else if (mode === "saved") headingRef.current?.focus();
  }, [mode]);

  const folder = draft;
  const plan = planOf(folder, request);
  const guesses = plan.rows.filter((r) => !r.exact).length;
  const cleaned = cleanBase(folder);
  const canSave = cleaned !== "" && (mode === "folder" || plan.queue.queue.length > 0);
  const isoPath = cleanBase(iso);

  const submit = () => {
    if (!state || !canSave) return;
    keep({ folder: cleaned, iso: isoPath || undefined });
    if (mode === "folder" || !state.request) {
      setState(null);
      return;
    }
    const name = nameForSave(state.request.fileName);
    download(name, JSON.stringify(plan.queue, null, 2));
    setState({ mode: "saved", request: state.request, savedName: name, rows: plan.rows, folder: cleaned, samples: plan.samples });
  };

  // The ISO field: written with the folder where one is kept, held for the save where none is yet.
  const onIso = (value: string) => {
    setIso(value);
    if (kept) keep({ folder: kept.folder, iso: cleanBase(value) || undefined });
  };
  const isoKept = kept ? "and is kept with the folder" : mode === "saved" ? "not kept, as no folder is kept now" : "and is kept with the folder when you save";

  const heading = mode === "saved" ? "Saved for Dolphin" : mode === "folder" ? "Your replay folder" : `Save ${request?.what ?? "clips"} for Dolphin`;
  // None while the field is empty: the warning is drawn only once a folder is typed, and a description naming it before
  // then points at nothing (the re-check of 1 Jan 2027).
  const guessWarning =
    guesses === 0 || cleaned === "" ? null : guesses === plan.rows.length ? (guesses === 1 ? "This path is a guess" : "These paths are guesses") : guesses === 1 ? "1 of these paths is a guess" : `${guesses} of these paths are guesses`;

  return (
    <dialog ref={ref} className="dolphin-dialog" aria-labelledby={titleId} onClose={onClosed}>
      {state && (
        <div className="dialog-body">
          <h2 id={titleId} ref={headingRef} tabIndex={-1}>
            {heading}
          </h2>
          <p className="small dialog-status" role="status">
            {status}
          </p>
          {mode === "saved" ? (
            <>
              <p>
                Saved <strong className="file-name">{state.savedName}</strong>. Your browser usually puts it in its downloads folder, unless it is set to ask where to save.
              </p>
              {!state.forgotten && (
                <p className="small">
                  It points Dolphin at {state.rows?.length === 1 ? "this replay" : `these ${state.rows?.length ?? 0} replays`},{" "}
                  {memoryOnly ? "found from the folder you gave, which this browser refused to store: it is kept only until this page is closed." : "found from the folder this browser keeps."}{" "}
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setDraft(kept?.folder ?? "");
                      setState({ mode: "ask", request: state.request });
                    }}
                  >
                    Change folder
                  </button>{" "}
                  ·{" "}
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      forget();
                      // The button goes with its paragraph: focus to the top of the dialog first, not to the page's body.
                      headingRef.current?.focus();
                      setState({ ...state, forgotten: true });
                      setStatus("The folder is forgotten, with the ISO's path: the next save asks for it again. The file already saved is unchanged.");
                    }}
                  >
                    Forget this folder
                  </button>
                </p>
              )}
              <PathList rows={state.rows ?? []} samples={state.samples ?? 0} folder={state.folder ?? ""} hideNames={hideNames} />
              {hideNames && <HideNamesNote />}
              <HowToOpen fileName={state.savedName ?? ""} open iso={iso} onIso={onIso} isoKept={isoKept} hideNames={hideNames} />
              <div className="dialog-actions">
                <button type="button" onClick={() => setState(null)}>
                  Close
                </button>
              </div>
            </>
          ) : (
            <>
              <form
                method="dialog"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
                <p id={introId}>
                  Where are these replays on your computer? Dolphin opens a replay by its full path, and a web page is never told it. Paste the full path of {folderHint(request)}. In
                  Windows Explorer, hold Shift, right-click the folder and choose “Copy as path”.
                </p>
                <label className="field" htmlFor={folderId}>
                  Replay folder
                </label>
                <input
                  id={folderId}
                  ref={inputRef}
                  className="path-input"
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="C:\Users\you\Documents\Slippi"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  aria-describedby={[introId, privacyId, guessWarning ? guessId : ""].filter(Boolean).join(" ")}
                />
                <p id={privacyId} className="small muted">
                  {memoryOnly ? PRIVACY_MEMORY : PRIVACY}
                </p>
                {hideNames && <HideNamesNote />}
                {/* The list's counts, read out politely as they change; the list itself is not live, so typing a folder
                    does not read every path at each key. */}
                <p className="visually-hidden" role="status">
                  {request && cleaned !== "" ? pathSummary(plan.rows) : ""}
                </p>
                {request &&
                  (cleaned === "" ? (
                    <p className="small muted">Each replay&apos;s full path shows here as you type.</p>
                  ) : (
                    <>
                      <p className="small">{mode === "folder" ? "With this folder, the night's clips would point Dolphin at:" : "The file will point Dolphin at:"}</p>
                      <PathList rows={plan.rows} samples={plan.samples} folder={cleaned} hideNames={hideNames} />
                      {guessWarning && (
                        <p id={guessId} className="scope-notice small">
                          <strong>{guessWarning}</strong> (marked assumed): check {guesses === 1 ? "it" : "them"} before relying on the file. Dolphin plays nothing for a path that is
                          wrong, and says nothing.
                        </p>
                      )}
                    </>
                  ))}
                <div className="dialog-actions">
                  <button type="submit" className="primary" disabled={!canSave} aria-describedby={guessWarning ? guessId : undefined}>
                    {mode === "folder" ? "Keep this folder" : "Save file"}
                  </button>
                  <button type="button" onClick={() => setState(null)}>
                    Cancel
                  </button>
                  {kept && (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        forget();
                        setDraft("");
                        inputRef.current?.focus();
                        setStatus("The folder kept is forgotten, with the ISO's path.");
                      }}
                    >
                      Forget the folder kept
                    </button>
                  )}
                </div>
              </form>
              {/* Outside the form, so that Enter in the ISO field cannot submit it and download the file. */}
              {mode === "ask" && request && <HowToOpen fileName={request.fileName} iso={iso} onIso={onIso} isoKept={isoKept} hideNames={hideNames} />}
            </>
          )}
        </div>
      )}
    </dialog>
  );
}

function HideNamesNote() {
  return (
    <p className="small note">
      Names are hidden, so your folders and replay file names show here as “…” and “(replay N)”. The fields you type in, the copied command and the file still hold the full paths: Dolphin needs them.
    </p>
  );
}

/** Each full path the file holds, marked exact or assumed, with what was assumed. */
function PathList({ rows, samples, folder, hideNames }: { rows: PathRow[]; samples: number; folder: string; hideNames: boolean }) {
  return (
    <>
      {rows.length > 0 && (
        <ul className="path-list">
          {rows.map((r, i) => (
            <li key={r.path}>
              <code>{shownPath(r.path, folder, hideNames, i)}</code> <span className={`tag ${r.exact ? "exact" : "warn"}`}>{r.exact ? "exact" : "assumed"}</span>
              {r.note && <div className="small muted">{r.note}</div>}
            </li>
          ))}
        </ul>
      )}
      {samples > 0 && (
        <p className="small muted">
          {samples} sample game{samples === 1 ? "" : "s"} left out. {SAMPLE_NOTE}
        </p>
      )}
    </>
  );
}

/**
 * How to play the file: Slippi Launcher opens a file only as one replay (slippi-launcher@952519800c, main.ts:199-324), so
 * the playback Dolphin is run with it, -i the file, -b to open with no game list, -e the ISO (the command RESULT.txt ran).
 * The ISO's path, optional, is the dialog's (DolphinProvider), kept with the folder. With names hidden the command shows
 * the ISO's folder as "…"; the copy is the whole command.
 */
function HowToOpen({ fileName, open = false, iso, onIso, isoKept, hideNames }: { fileName: string; open?: boolean; iso: string; onIso: (value: string) => void; isoKept: string; hideNames: boolean }) {
  const isoId = useId();
  const commandId = useId();
  const isoPath = cleanBase(iso);
  const commandOf = (isoText: string) => `"%APPDATA%\\Slippi Launcher\\playback\\Slippi Dolphin.exe" -i "%USERPROFILE%\\Downloads\\${fileName}" -b -e "${isoText || "<Melee ISO>"}"`;
  const command = commandOf(isoPath);
  const shown = hideNames && isoPath ? commandOf(`…${isoPath.includes("/") && !isoPath.includes("\\") ? "/" : "\\"}${lastPart(isoPath)}`) : command;
  return (
    <details className="howto" open={open || undefined}>
      <summary>How to open it</summary>
      <p className="small">
        Slippi Launcher cannot open this file: it opens replays one at a time. Run Slippi&apos;s playback Dolphin with it instead, from a Command Prompt (Win + R, then{" "}
        <code>cmd</code>):
      </p>
      <pre className="command" id={commandId}>
        <code>{shown}</code>
      </pre>
      <CopyButton label="Copy command" text={() => command} describedBy={commandId} />
      <label className="field" htmlFor={isoId}>
        Your Melee ISO&apos;s full path <span className="muted">(optional: it fills in the command, {isoKept})</span>
      </label>
      <input
        id={isoId}
        className="path-input"
        type="text"
        value={iso}
        placeholder="C:\Games\Super Smash Bros. Melee (v1.02).iso"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        onChange={(e) => onIso(e.target.value)}
      />
      <ul className="small howto-notes">
        <li>
          If your browser saves downloads somewhere else, or asked you where to save this one, change the Downloads part. Saved again on this visit, a file gets “-2” in its name, and
          the command names it; saved again on another visit, your browser may add “(1)”.
        </li>
        <li>
          A beta playback Dolphin lives in <code>playback-beta</code> instead of <code>playback</code>.
        </li>
        <li>Dolphin fast-forwards to each clip with the picture hidden, then plays it, and moves on to the next.</li>
        <li>
          If it shows only “Waiting for game...”, the clips are done, or a path is wrong: paste a path from the list into Explorer&apos;s address bar to check it.
        </li>
        <li>
          Tried once on Windows, in Slippi&apos;s playback Dolphin 3.5.2, with a file made the same way by this project&apos;s command-line tool. A file saved from this page has
          not been played yet.
        </li>
        <li>Untested on a Mac or Linux: the playback Dolphin in Slippi Launcher&apos;s folder there may take the same options, but the command above is for Windows.</li>
      </ul>
    </details>
  );
}
