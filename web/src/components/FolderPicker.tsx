import { useMemo, useState } from "react";
import type { ReplayHead } from "../report";
import { nightOf, playedAt } from "../lib/scan";

/** A night (YYYY-MM-DD) as the visitor reads a date, the weekday first. */
const nightLabel = (n: string) => {
  const [y, m, d] = n.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

/** Past this many games, the picker says that reading them takes a while (each report is kept for the page). */
const MANY = 300;

/**
 * A big drop's replays, scanned (src/lib/scan.ts), offered for choosing before any is analysed: by night, by player and
 * by kind of game. The latest night starts chosen, with the visitor's own code ("this is me") where one is in the folder.
 */
export function FolderPicker({ files, heads, me, hideNames, onRead, onCancel }: {
  files: File[];
  heads: ReplayHead[];
  me: ReadonlySet<string>;
  hideNames: boolean;
  onRead: (files: File[]) => void;
  onCancel: () => void;
}) {
  const games = useMemo(
    () => files.map((file, i) => ({ file, head: heads[i], night: nightOf(playedAt(file)) })).filter((g) => g.head?.ok),
    [files, heads],
  );
  const unreadable = files.length - games.length;
  const [others, setOthers] = useState(false);
  const pool = games.filter((g) => others || g.head.teams2v2);

  // Codes by how many games of the pool they are in, most first.
  const codes = useMemo(() => {
    const count = new Map<string, number>();
    for (const g of pool) for (const c of new Set(g.head.players.map((p) => p.code).filter((c): c is string => !!c))) count.set(c, (count.get(c) ?? 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [pool]);
  const [chosenCodes, setChosenCodes] = useState<string[]>(() => [...me].filter((c) => games.some((g) => g.head.players.some((p) => p.code === c))).slice(0, 1));
  const [showAllCodes, setShowAllCodes] = useState(false);
  const withCodes = pool.filter((g) => chosenCodes.every((c) => g.head.players.some((p) => p.code === c)));

  // Nights, newest first, counted over the games the code filter leaves.
  const nights = useMemo(() => {
    const count = new Map<string, number>();
    for (const g of withCodes) count.set(g.night, (count.get(g.night) ?? 0) + 1);
    return [...count].sort((a, b) => b[0].localeCompare(a[0]));
  }, [withCodes]);
  const [chosenNights, setChosenNights] = useState<Set<string> | "all">(() => new Set(nights.slice(0, 1).map(([n]) => n)));
  const nightChosen = (n: string) => chosenNights === "all" || chosenNights.has(n);
  const chosen = withCodes.filter((g) => nightChosen(g.night));

  const toggleNight = (n: string) =>
    setChosenNights((s) => {
      const next = new Set(s === "all" ? nights.map(([x]) => x) : s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });
  const codeLabel = (c: string, i: number) => (hideNames ? `Player ${i + 1}` : c);
  const shownCodes = showAllCodes ? codes : codes.slice(0, 12);
  const teamsCount = games.filter((g) => g.head.teams2v2).length;

  return (
    <section className="folder-picker" aria-label="Choose games">
      <h2>Choose games to read</h2>
      <p className="small">
        Found {files.length} replay{files.length === 1 ? "" : "s"}: {teamsCount} teams game{teamsCount === 1 ? "" : "s"} (2v2)
        {games.length - teamsCount > 0 && `, ${games.length - teamsCount} other${games.length - teamsCount === 1 ? "" : "s"} (1v1 or free-for-all)`}
        {unreadable > 0 && `, ${unreadable} that couldn't be read`}.
      </p>

      <div className="picker-row">
        <span className="picker-label">With</span>
        <div className="chips">
          {shownCodes.map(([c, n], i) => (
            <button
              key={c}
              type="button"
              className={`chip${chosenCodes.includes(c) ? " on" : ""}`}
              aria-pressed={chosenCodes.includes(c)}
              onClick={() => setChosenCodes((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]))}
            >
              {codeLabel(c, i)}
              {me.has(c) && " (you)"} <span className="muted">{n}</span>
            </button>
          ))}
          {codes.length > 12 && (
            <button type="button" className="link" onClick={() => setShowAllCodes((v) => !v)}>
              {showAllCodes ? "fewer" : `all ${codes.length} players`}
            </button>
          )}
        </div>
      </div>
      <p className="muted small">{chosenCodes.length === 0 ? "Any players. Choose codes to keep only the games every chosen player is in." : "Only the games every chosen player is in."}</p>

      <div className="picker-row">
        <span className="picker-label">Nights</span>
        <div className="chips">
          <button type="button" className="link" onClick={() => setChosenNights(new Set(nights.slice(0, 1).map(([n]) => n)))}>
            latest
          </button>
          <button type="button" className="link" onClick={() => setChosenNights(new Set(nights.slice(0, 7).map(([n]) => n)))}>
            last 7
          </button>
          <button type="button" className="link" onClick={() => setChosenNights("all")}>
            all
          </button>
          <button type="button" className="link" onClick={() => setChosenNights(new Set())}>
            none
          </button>
        </div>
      </div>
      <div className="nights">
        {nights.map(([n, count]) => (
          <label key={n} className="night">
            <input type="checkbox" checked={nightChosen(n)} onChange={() => toggleNight(n)} /> {nightLabel(n)} <span className="muted">{count}</span>
          </label>
        ))}
        {nights.length === 0 && <p className="muted small">No games match.</p>}
      </div>

      <label className="small">
        <input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} /> Include games that aren't 2v2 teams
      </label>

      <div className="picker-actions">
        <button type="button" className="primary" disabled={chosen.length === 0} onClick={() => onRead(chosen.map((g) => g.file))}>
          Read {chosen.length} game{chosen.length === 1 ? "" : "s"}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        {chosen.length > MANY && <span className="muted small">That many takes a while, and the page keeps every game's report in memory.</span>}
      </div>
    </section>
  );
}
