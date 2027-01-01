import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setSource, sourceOf, type ReplaySource } from "./lib/replayPaths";
import type { AnalyzeResponse, GameReport, Highlight, SessionGame, SessionTotals } from "./report";
import { sessionTotals } from "@sds/session.mjs";
import { SessionView } from "./components/SessionView";
import { AnalysisQueue } from "./lib/queue";
import { DropZone } from "./components/DropZone";
import { WatchBar } from "./components/WatchBar";
import { GameView } from "./components/GameView";
import { LazySection } from "./components/LazySection";
import { resultText } from "./lib/result";
import { anonymise } from "./lib/privacy";
import { MeContext, loadMe, markMe, saveMe } from "./lib/me";
import { scanReplays } from "./lib/scan";
import { FolderPicker } from "./components/FolderPicker";
import type { ReplayHead } from "./report";
import { forgetHistory, historyGameOf, isStale, loadHistory, saveHistory, yourHistory, type HistoryGame } from "./lib/history";
import { HistoryView } from "./components/HistoryView";
import { DolphinProvider } from "./components/DolphinDialog";

// A drop of more replays than this is scanned and offered for choosing (FolderPicker) before any is read: a Slippi
// folder holds every game ever played on the machine, often thousands. Fewer are read straight away, as before.
const PICK_FROM = 12;
const makeWorker = () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });

// Where the page's source is published -- the owner's account, under this name, chosen 30 Nov 2026 and created
// 3 Dec 2026 (OUTSTANDING.md 7a, "The repository checked before publication — built", "Published"); package.json's
// "repository" says the same. The footer links it, which is how the page offers its source.
const SOURCE_URL = "https://github.com/costasford/slippi-doubles-stats";

// Three sample games for a visitor with no replays to hand: an evening of teams, the owner's own, chosen 5 Dec 2026
// ("go with your pick and make it 3 sample replays"), every player's name and code replaced by a made-up one
// ("Demo 1" to "Demo 4", DEMO#1 to DEMO#4) and their Slippi IDs cleared by scripts/anonymise-replay.mjs, every stat
// the same as the original's (OUTSTANDING.md 7a, "Three sample replays on the page — built"). Served beside the page
// from web/public/samples/ and read as a dropped file is.
const SAMPLES = ["Game_20261019T190110.slp", "Game_20261019T190533.slp", "Game_20261019T193213.slp"];

interface Entry {
  id: number;
  fileName: string;
  /** Where the replay came from (lib/replayPaths.ts), for a Dolphin clip file. */
  source: ReplaySource;
  status: "queued" | "reading" | "done" | "error";
  report?: GameReport;
  error?: string;
}

export function App() {
  const nextId = useRef(1);
  const [entries, setEntries] = useState<Entry[]>([]);
  // Every game is on the one page, the session first (the owner's choice of 27 Dec 2026, "Scroll, tabs jump"): the
  // tabs stay pinned at the top, a click scrolls to that game, and the tab of the game in view is lit. `active` is the
  // slot in view; `jump` the slot a tab was clicked for, and how many clicks, so a second click on it scrolls again.
  const [active, setActive] = useState<string | null>(null);
  // noScroll: a jump that only draws its game, for a night highlight's "Show", which scrolls to the row itself.
  const [jump, setJump] = useState<{ slot: string; seq: number; noScroll?: boolean } | null>(null);
  // A night highlight's "Show": the game it is in, the highlight, and how many times one was asked.
  const [showRequest, setShowRequest] = useState<{ id: number; highlight: Highlight; seq: number } | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  // Names, codes and file names hidden, for a screenshot or a paste: nothing is stored, so it resets on reload.
  const [hideNames, setHideNames] = useState(false);
  const queue = useRef<AnalysisQueue | null>(null);
  // The connect codes marked "this is me", remembered in this browser (web/src/lib/me.ts).
  const [meCodes, setMeCodes] = useState<string[]>(loadMe);
  const me = useMemo(() => new Set(meCodes), [meCodes]);
  const setMe = (codes: string[]) => {
    saveMe(codes);
    setMeCodes(codes);
  };
  // The visitor's history across nights (web/src/lib/history.ts): every teams game read with them marked, kept in
  // this browser's IndexedDB. `kept` holds the keys written or deliberately not written, so a game is written once.
  const [historyGames, setHistoryGames] = useState<HistoryGame[]>([]);
  const kept = useRef(new Set<string>());
  // Bumped by "Forget history", so that a load still under way when it is clicked brings nothing back.
  const forgets = useRef(0);
  // False once a write is refused (a private window, a policy): the view then says the history lasts only this visit.
  const [historyStored, setHistoryStored] = useState(true);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  useEffect(() => {
    let live = true;
    const at = forgets.current;
    void loadHistory().then((games) => {
      if (!live || forgets.current !== at) return;
      for (const g of games) if (!isStale(g)) kept.current.add(g.key);
      setHistoryGames((now) => [...games.filter((g) => !now.some((n) => n.key === g.key)), ...now]);
      setHistoryLoaded(true);
    });
    return () => {
      live = false;
    };
  }, []);
  const meContext = useMemo(() => ({ me, toggle: (code: string) => setMe(me.has(code) ? meCodes.filter((c) => c !== code) : [...meCodes, code]) }), [me, meCodes]);

  useEffect(() => {
    const q = new AnalysisQueue(
      makeWorker,
      (id) => setEntries((list) => list.map((e) => (e.id === id ? { ...e, status: "reading" } : e))),
      (reply: AnalyzeResponse) => {
        setEntries((list) => list.map((e) => (e.id !== reply.id ? e : reply.ok ? { ...e, status: "done", report: reply.report } : { ...e, status: "error", error: reply.error })));
      },
    );
    queue.current = q;
    return () => q.clear();
  }, []);

  // A big drop being scanned (heads null until done) and then chosen from; scanSeq ends a scan that a new drop or a
  // Cancel replaced.
  const [picking, setPicking] = useState<{ files: File[]; heads: ReplayHead[] | null; done: number } | null>(null);
  const scanSeq = useRef(0);
  const analyse = useCallback((replays: File[]) => {
    const added = replays.map((file) => ({ id: nextId.current++, file }));
    setEntries((list) => [...list, ...added.map(({ id, file }): Entry => ({ id, fileName: file.name, source: sourceOf(file), status: "queued" }))]);
    queue.current?.add(added);
  }, []);
  const addFiles = useCallback((files: File[]) => {
    const replays = files.filter((f) => f.name.toLowerCase().endsWith(".slp"));
    const others = files.filter((f) => !replays.includes(f)).map((f) => f.webkitRelativePath || f.name);
    if (others.length) setSkipped((list) => [...list, ...others]);
    if (replays.length <= PICK_FROM) {
      analyse(replays);
      return;
    }
    const seq = ++scanSeq.current;
    setPicking({ files: replays, heads: null, done: 0 });
    void scanReplays(replays, makeWorker, (done) => scanSeq.current === seq && setPicking((p) => (p ? { ...p, done } : p)), () => scanSeq.current !== seq).then(
      (heads) => scanSeq.current === seq && setPicking({ files: replays, heads, done: replays.length }),
    );
  }, [analyse]);
  const cancelPicking = () => {
    scanSeq.current++;
    setPicking(null);
  };

  const [sampleState, setSampleState] = useState<"idle" | "loading" | "error">("idle");
  const trySamples = async () => {
    setSampleState("loading");
    try {
      const files = await Promise.all(
        SAMPLES.map(async (name) => {
          const response = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
          if (!response.ok) throw new Error(`${name}: ${response.status}`);
          const file = new File([await response.blob()], name);
          setSource(file, { kind: "sample", rel: name, root: null });
          return file;
        }),
      );
      addFiles(files);
      setSampleState("idle");
    } catch {
      setSampleState("error");
    }
  };

  const stop = () => {
    const dropped = new Set(queue.current?.stop() ?? []);
    setEntries((list) => list.filter((e) => !dropped.has(e.id)));
  };
  const clear = () => {
    cancelPicking();
    queue.current?.clear();
    kept.current = new Set(historyGames.filter((g) => !isStale(g)).map((g) => g.key));
    setEntries([]);
    setActive(null);
    setJump(null);
    setSkipped([]);
  };

  // The report as the page shows it: "this is me" marked, then with names hidden, each game numbered by its place in the list.
  const shown = (e: Entry): GameReport | undefined => {
    if (!e.report) return undefined;
    const marked = markMe(e.report, me);
    return hideNames ? anonymise(marked, entries.indexOf(e) + 1) : marked;
  };
  const label = (e: Entry) => (hideNames ? `Game ${entries.indexOf(e) + 1}` : e.fileName);
  // Every game read, in the order of its tab, pooled by src/session.mjs once there are two.
  const doneWithSession = useMemo(() => entries.filter((e) => e.status === "done" && e.report?.session), [entries]);
  const doneReports = useMemo(() => doneWithSession.map((e) => e.report!), [doneWithSession]);
  const session = useMemo(() => (doneReports.length >= 2 ? (sessionTotals(doneReports.map((r) => r.session as SessionGame)) as SessionTotals) : null), [doneReports]);
  // A game read with the visitor marked is kept in their history; marking them after reading keeps the games read.
  useEffect(() => {
    // The key is checked before a record is built, and added as each is, so a replay dropped twice is kept once.
    const fresh: HistoryGame[] = [];
    for (const e of entries) {
      const key = e.status === "done" ? e.report?.session?.key : undefined;
      if (key == null || kept.current.has(key)) continue;
      const g = historyGameOf(e.report!, e.fileName, me);
      if (!g) continue;
      kept.current.add(key);
      fresh.push(g);
    }
    if (!fresh.length) return;
    // A stale kept game read again is replaced, in the list as in the store (saveHistory puts by key).
    const keys = new Set(fresh.map((g) => g.key));
    setHistoryGames((now) => [...now.filter((g) => !keys.has(g.key)), ...fresh]);
    void saveHistory(fresh).then((ok) => !ok && setHistoryStored(false));
    // historyLoaded: games read before the store had loaded are looked at again once it has, a stale one among them rebuilt.
  }, [entries, me, historyLoaded]);
  const forget = () => {
    // The games on the page are left out, so that forgetting is not undone by the next render; a game read after it
    // is kept, and so is one of these read again after "Clear".
    forgets.current++;
    void forgetHistory();
    kept.current = new Set(entries.flatMap((e) => (e.report?.session ? [e.report.session.key] : [])));
    setHistoryGames([]);
    setHistoryView([]);
  };
  const settled = entries.filter((e) => e.status === "done" || e.status === "error").length;
  const busy = settled < entries.length;
  // The history view is redrawn when a read settles, not after every game: pooling 5,000 kept games over 201 nights
  // took about 0.35 s (on 31 Dec 2026, .cache/debug/history-perf/), which a 300-game read would otherwise pay 300 times.
  const [historyView, setHistoryView] = useState<HistoryGame[]>([]);
  useEffect(() => {
    if (!busy) setHistoryView(historyGames);
  }, [historyGames, busy]);
  const yours = useMemo(() => (me.size && historyView.length ? yourHistory(historyView, me) : null), [historyView, me]);
  const showHistory = yours != null && yours.nights.length > 0;
  const failed = entries.filter((e) => e.status === "error");
  const statusBar = useRef<HTMLDivElement>(null);
  const reading = entries.length > 0;
  // The control that started a read can go with it ("Try three sample games" does): focus would fall back to the top of
  // the page, and a screen-reader user would lose their place, so it goes to the reading's bar instead.
  useEffect(() => {
    if (reading && (document.activeElement == null || document.activeElement === document.body)) statusBar.current?.focus();
  }, [reading]);
  const readCount = settled - failed.length;
  const announcement = picking && !picking.heads
    ? `Scanning ${picking.files.length} replays…`
    : picking
      ? ""
      : entries.length > 0
        ? busy
          ? `Reading ${entries.length} replay${entries.length === 1 ? "" : "s"}…`
          : `Read ${readCount} replay${readCount === 1 ? "" : "s"}${failed.length ? `, ${failed.length} couldn't be read` : ""}`
        : sampleState === "loading"
          ? "Fetching the samples…"
          : "";
  const slotOf = (id: number | "session") => (id === "session" ? "slot-session" : `slot-game-${id}`);
  const doneEntries = entries.filter((e) => e.status === "done" && e.report);
  // History comes after every game, so a jump to it draws them all first, as a jump to the last game does.
  const jumpIndex = !jump ? -1 : jump.slot === "slot-history" ? doneEntries.length - 1 : doneEntries.findIndex((e) => slotOf(e.id) === jump.slot);
  const goTo = (id: number | "session") => setJump((j) => ({ slot: slotOf(id), seq: (j?.seq ?? 0) + 1 }));
  // The pinned tab bar's height, which a jump scrolls clear of and the scroll spy reads the top of the page below.
  const navHeight = () => navRef.current?.getBoundingClientRect().height ?? 0;

  // A tab clicked: once its game is drawn (LazySection's force), scroll it to just under the tab bar.
  useEffect(() => {
    if (!jump) return;
    const frame = requestAnimationFrame(() => {
      const el = document.getElementById(jump.slot);
      if (!el) return;
      if (jump.noScroll) return setActive(jump.slot);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - navHeight() - 8, behavior: "smooth" });
      setActive(jump.slot);
    });
    return () => cancelAnimationFrame(frame);
  }, [jump]);

  // The scroll spy: the lit tab is the last game whose top has passed under the tab bar, else the first.
  useEffect(() => {
    let pending = 0;
    const spy = () => {
      pending = 0;
      const slots = [...document.querySelectorAll<HTMLElement>(".game-slot")];
      if (!slots.length) return;
      const line = navHeight() + 24;
      let current = slots[0].id;
      for (const s of slots) if (s.getBoundingClientRect().top <= line) current = s.id;
      setActive(current);
    };
    const onScroll = () => {
      if (!pending) pending = requestAnimationFrame(spy);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (pending) cancelAnimationFrame(pending);
    };
  }, [entries.length, session != null, showHistory]);

  // The lit tab kept in sight inside the tab bar, which scrolls sideways when the games outrun its width.
  useEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>(".game-tab.selected");
    if (!nav || !tab) return;
    const left = tab.offsetLeft - nav.offsetLeft, right = left + tab.offsetWidth;
    if (left < nav.scrollLeft) nav.scrollTo({ left: left - 8, behavior: "smooth" });
    else if (right > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: right - nav.clientWidth + 8, behavior: "smooth" });
  }, [active]);

  return (
    <MeContext.Provider value={meContext}>
    <DolphinProvider hideNames={hideNames}>
    <div className="app">
      <header className="app-header">
        <h1>Slippi Doubles Stats</h1>
        <p className="muted">Post-game stats for Melee doubles, with every hit traced to the player who landed it.</p>
        {entries.length === 0 && (
          <p className="muted small intro">
            {/* Slippi Launcher shows no stats for a game of more than two players (its replay_file_stats.tsx, fc9ddb1); its
                default replay folder is Documents\Slippi on Windows and ~/Slippi elsewhere (default_settings.ts, fc9ddb1). */}
            Slippi Launcher's own stats cover 1v1 games only; this page reads doubles. Slippi saves replays in{" "}
            <code>{"Documents\\Slippi"}</code> on Windows and <code>~/Slippi</code> on macOS and Linux unless you changed it: drop the
            folder, or choose it below.
          </p>
        )}
      </header>
      <main>
      {/* What a screen reader announces: a read's start and its end, not every game of it. A live region that is always
          there, holding the message alone -- the bars below hold buttons, which a status region would read out each time,
          and appear with their text already in them, which a screen reader may not announce at all (31 Dec 2026). */}
      <p id="announcement" className="visually-hidden" role="status">
        {announcement}
      </p>
      <DropZone onFiles={addFiles} compact={entries.length > 0} />
      {/* A watched folder's games go straight to be read, however many: the night's so far are what was asked for. */}
      {/* A game already on the page (read before, or watched again) is not read twice (found by review, 31 Dec 2026). */}
      <WatchBar onReplays={(files) => analyse(files.filter((f) => !entries.some((e) => e.fileName === f.name)))} />
      {entries.length === 0 && !picking && (
        <p className="sample-offer small">
          No replays to hand?{" "}
          <button type="button" onClick={trySamples} disabled={sampleState === "loading"}>
            {sampleState === "loading" ? "Fetching the samples…" : "Try three sample games"}
          </button>{" "}
          <span className="muted">
            {sampleState === "error"
              ? "The samples couldn't be fetched. Try again, or drop your own."
              : "One evening of teams, about 25 MB, the players' names and codes replaced with made-up ones."}
          </span>
        </p>
      )}
      {picking && !picking.heads && (
        <div className="queue-bar small">
          <span>Scanning {picking.done} of {picking.files.length} replays…</span>
          <button type="button" onClick={cancelPicking}>
            Cancel
          </button>
        </div>
      )}
      {picking?.heads && (
        <FolderPicker
          files={picking.files}
          heads={picking.heads}
          me={me}
          hideNames={hideNames}
          onRead={(chosen) => {
            setPicking(null);
            analyse(chosen);
          }}
          onCancel={cancelPicking}
        />
      )}
      {(entries.length > 0 || skipped.length > 0) && (
        <div className="queue-bar small" ref={statusBar} tabIndex={-1}>
          <span>
            {busy ? `Reading ${settled + 1} of ${entries.length}…` : `Read ${settled - failed.length} replay${settled - failed.length === 1 ? "" : "s"}`}
            {failed.length > 0 && ` · ${failed.length} couldn't be read`}
            {skipped.length > 0 && ` · ${skipped.length} other file${skipped.length === 1 ? "" : "s"} skipped (not .slp)`}
          </span>
          {busy && entries.some((e) => e.status === "queued") && (
            <button type="button" onClick={stop}>
              Stop
            </button>
          )}
          {meCodes.length > 0 && (
            <span className="me-note" title="Remembered in this browser only, so that you come first in every game and your teams games are kept as your history. Nothing is sent anywhere.">
              You: {hideNames ? `${meCodes.length} code${meCodes.length === 1 ? "" : "s"}` : meCodes.join(", ")}{" "}
              <button type="button" className="linkish" onClick={() => setMe([])}>
                Forget
              </button>
            </span>
          )}
          <label className="hide-names">
            <input type="checkbox" checked={hideNames} onChange={(e) => setHideNames(e.target.checked)} /> Hide names and codes
          </label>
          <button type="button" onClick={clear}>
            Clear
          </button>
        </div>
      )}
      {entries.length > 0 && (
        <nav ref={navRef} className="games" aria-label="Games">
          {session && (
            <button type="button" className={`game-tab session-tab${active === slotOf("session") ? " selected" : ""}`} onClick={() => goTo("session")} aria-current={active === slotOf("session") ? "true" : undefined}>
              <span className="file">Session</span>
              <span className="status">{session.games} game{session.games === 1 ? "" : "s"} added up</span>
            </button>
          )}
          {entries.map((e) => (
            <button
              key={e.id}
              type="button"
              className={`game-tab ${e.status}${active === slotOf(e.id) ? " selected" : ""}`}
              // Focusable even when it cannot open, so its status (and a failure's reason, below) reaches the keyboard too.
              aria-disabled={e.status !== "done" || undefined}
              onClick={() => e.status === "done" && goTo(e.id)}
              title={e.error ?? label(e)}
              aria-current={active === slotOf(e.id) ? "true" : undefined}
            >
              <span className="file">{label(e)}</span>
              <span className="status">
                {e.status === "reading" ? "reading…" : e.status === "queued" ? "queued" : e.status === "error" ? "couldn't read" : e.report ? [e.report.stage, resultText(shown(e)!).short].filter(Boolean).join(" · ") : null}
              </span>
            </button>
          ))}
          {showHistory && (
            <button type="button" className={`game-tab session-tab${active === "slot-history" ? " selected" : ""}`} onClick={() => setJump((j) => ({ slot: "slot-history", seq: (j?.seq ?? 0) + 1 }))} aria-current={active === "slot-history" ? "true" : undefined}>
              <span className="file">History</span>
              <span className="status">
                {yours.nights.length} night{yours.nights.length === 1 ? "" : "s"}
              </span>
            </button>
          )}
        </nav>
      )}
      {failed.length > 0 && (
        <details className="failures small">
          <summary>
            {failed.length} replay{failed.length === 1 ? "" : "s"} couldn't be read
          </summary>
          <ul>
            {failed.map((e) => (
              <li key={e.id}>
                <span className="file">{label(e)}</span>: {e.error}
              </li>
            ))}
          </ul>
        </details>
      )}
      {skipped.length > 0 && (
        <details className="failures skipped small">
          <summary>
            {skipped.length} other file{skipped.length === 1 ? "" : "s"} skipped: not .slp replays
          </summary>
          <ul>
            {skipped.slice(0, 200).map((name, i) => (
              <li key={i} className="file">
                {/* A skipped file's path can carry a folder's name: with names hidden, only its kind is shown. */}
                {hideNames ? `File ${i + 1}${/\.[^./\\]+$/.exec(name)?.[0] ?? ""}` : name}
              </li>
            ))}
            {skipped.length > 200 && <li>and {skipped.length - 200} more</li>}
          </ul>
        </details>
      )}
      {session && (
        <section id={slotOf("session")} className="game-slot">
          <SessionView
            totals={session}
            reports={doneReports}
            hideNames={hideNames}
            me={me}
            gameNumber={(i) => entries.indexOf(doneWithSession[i]) + 1}
            onOpenGame={(i) => goTo(doneWithSession[i].id)}
            highlightGames={doneWithSession.map((e) => ({ report: shown(e)!, source: e.source, number: entries.indexOf(e) + 1 }))}
            onShowHighlight={(i, highlight) => {
              const e = doneWithSession[i];
              setJump((j) => ({ slot: slotOf(e.id), seq: (j?.seq ?? 0) + 1, noScroll: true }));
              setShowRequest((r) => ({ id: e.id, highlight, seq: (r?.seq ?? 0) + 1 }));
            }}
          />
        </section>
      )}
      {doneEntries.map((e, i) => (
          // A jump draws every game up to the one it is for, so that none above it is drawn after the scroll and
          // pushes it down the page (seen with the samples: the game above drawn as the scroll ended, the target 7,000
          // px below where the scroll stopped).
          <LazySection key={e.id} id={slotOf(e.id)} force={i <= jumpIndex}>
            {() => <GameView report={shown(e)!} source={e.source} request={showRequest?.id === e.id ? showRequest : null} gameNumber={entries.indexOf(e) + 1} />}
          </LazySection>
      ))}
      {showHistory && (
        <section id="slot-history" className="game-slot">
          <HistoryView history={yours} hideNames={hideNames} stored={historyStored} onForget={forget} />
        </section>
      )}
      </main>
      <footer className="app-footer muted small">
        <p>Computed in your browser by slippi-doubles-stats, on top of slippi-js. Replays are read locally and never uploaded.</p>
        <p>
          <a href={SOURCE_URL}>Source code</a> (LGPL-3.0-or-later) · <a href="./third-party-licenses.txt">Third-party licences</a> ·{" "}
          <a href={`${SOURCE_URL}#sources-and-acknowledgements`}>Sources and credits</a>
        </p>
        <p>
          {__BUILD_COMMIT__ ? (
            <>
              Built from <a href={`${SOURCE_URL}/commit/${__BUILD_COMMIT__}`}>{__BUILD_COMMIT__.slice(0, 7)}</a> on {__BUILD_DATE__}
            </>
          ) : (
            <>Built on {__BUILD_DATE__}</>
          )}
        </p>
        <p>
          Frame data in part from <a href="https://www.ssbwiki.com">SmashWiki</a> (
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) and libmelee (LGPL-3.0). Not affiliated with Project Slippi,
          Nintendo or HAL Laboratory.
        </p>
      </footer>
    </div>
    </DolphinProvider>
    </MeContext.Provider>
  );
}
