import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { DASH, countWithShare, fixed, ratioPercent } from "../lib/format";
import { nightLabel, type FinishRow, type NightRow, type PartnerRow, type RecordRow, type SetRecord, type YourHistory } from "../lib/history";
import { duoLines, duoNote } from "../lib/duoCard";
import { saveDuoImage, saveNightImage } from "../lib/nightImage";
import { historyText } from "../lib/shareText";
import { CopyButton } from "./CopyButton";

// The visitor's nights (web/src/lib/history.ts): a trend of one measure, a row a night and the partners they played
// with. Every figure is src/session.mjs's pooling of the games kept; nothing here adds up a stat of its own.

interface Measure {
  key: string;
  label: string;
  value: (n: NightRow) => number | null;
  format: (v: number) => string;
  /** A share runs 0 to 100%; a ratio from 0 to a little over its largest night. */
  share: boolean;
  note?: string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const MEASURES: Measure[] = [
  { key: "win", label: "Win rate", value: (n) => (n.you.games ? n.you.wins / n.you.games : null), format: pct, share: true },
  { key: "dpo", label: "Damage per opening", value: (n) => n.you.ratios.damagePerOpening.ratio, format: (v) => v.toFixed(1), share: false },
  { key: "opk", label: "Openings per kill", value: (n) => n.you.ratios.openingsPerKill.ratio, format: (v) => v.toFixed(1), share: false, note: "Lower is better." },
  { key: "conv", label: "Opening conversion", value: (n) => n.you.ratios.openingConversion.ratio, format: pct, share: true },
  { key: "neutral", label: "Neutral wins", value: (n) => n.you.ratios.neutralWins.ratio, format: pct, share: true },
  {
    key: "doubled",
    label: "Punishes doubled",
    value: (n) => (n.you.teamplay?.punishedOn ? n.you.teamplay.doubled / n.you.teamplay.punishedOn : null),
    format: pct,
    share: true,
    note: "The share of the punishes on you that both opponents landed a hit in. Lower is better.",
  },
];

/** Games a partner, stage or opponent needs before the highlights name it: below that a record is mostly luck. */
const HIGHLIGHT_GAMES = 5;

/**
 * The best (or worst) record among rows with HIGHLIGHT_GAMES games or more, more games breaking a tie, or null when
 * fewer than two rows qualify: a best of one is no comparison.
 */
function standout<T extends { games: number; wins: number }>(rows: T[], worst = false): T | null {
  const fair = rows.filter((r) => r.games >= HIGHLIGHT_GAMES);
  if (fair.length < 2) return null;
  const rate = (r: T) => r.wins / r.games;
  return [...fair].sort((a, b) => (worst ? rate(a) - rate(b) : rate(b) - rate(a)) || b.games - a.games)[0];
}

/** Nights shown in the table before "Show all". */
const FIRST_ROWS = 30;

export function HistoryView({ history, hideNames, stored, onForget }: { history: YourHistory; hideNames: boolean; stored: boolean; onForget: () => void }) {
  const { nights, overall, partners, who, results, finishes, sets } = history;
  const [measureKey, setMeasureKey] = useState("win");
  const [allRows, setAllRows] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const measure = MEASURES.find((m) => m.key === measureKey) ?? MEASURES[0];
  // With names hidden a partner is their place in the partners table and an opponent theirs in the order the opposing
  // teams are listed, no code shown.
  const opponents = useMemo(() => [...new Set(results.againstTeams.flatMap((r) => r.key.split("+")))].filter((c) => !partners.some((p) => p.code === c)), [results, partners]);
  const nameOf = (code: string) => {
    if (!hideNames) return who.get(code)?.name ?? code;
    const partner = partners.findIndex((p) => p.code === code);
    return partner >= 0 ? `Partner ${partner + 1}` : `Opponent ${opponents.indexOf(code) + 1}`;
  };
  const highlight = (label: string, row: { games: number; wins: number } | null, name: string) =>
    row ? [{ label, text: `${name}, ${row.wins}–${row.games - row.wins} (${pct(row.wins / row.games)})` }] : [];
  const bestPartner = standout(partners);
  const bestStage = standout(results.stages);
  const toughTeam = standout(results.againstTeams, true);
  const toughCharacter = standout(results.againstCharacters, true);
  const highlights = [
    ...highlight("Best partner", bestPartner, bestPartner ? nameOf(bestPartner.code) : ""),
    ...highlight("Best stage", bestStage, bestStage?.key ?? ""),
    ...highlight("Toughest team", toughTeam, toughTeam ? toughTeam.key.split("+").map(nameOf).join(" & ") : ""),
    ...highlight("Toughest character", toughCharacter, toughCharacter?.key ?? ""),
  ];
  const newestFirst = [...nights].reverse();
  const rows = allRows ? newestFirst : newestFirst.slice(0, FIRST_ROWS);
  const totalGames = nights.reduce((sum, n) => sum + n.games, 0);

  return (
    <article className="game history" aria-labelledby="history-title">
      <header className="game-header">
        <h2 id="history-title">
          Your history{" "}
          <span className="muted">
            · {nights.length} night{nights.length === 1 ? "" : "s"} · {totalGames} game{totalGames === 1 ? "" : "s"}
          </span>
        </h2>
        <p className="muted small">
          Every teams game you&apos;ve read with yourself marked &quot;This is me&quot;, kept in this browser only and never sent anywhere. Each night
          is added up the way the session is.{" "}
          {confirming ? (
            <span className="confirm">
              Forget all {totalGames} game{totalGames === 1 ? "" : "s"}?{" "}
              <button type="button" onClick={onForget}>
                Forget history
              </button>{" "}
              <button type="button" className="link" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button type="button" className="link" onClick={() => setConfirming(true)}>
              Forget history
            </button>
          )}
          <CopyButton text={() => historyText(history, nameOf)} />
        </p>
        {!stored && (
          <p className="scope-notice small" role="note">
            This browser isn&apos;t letting the page store anything (a private window, or a setting), so tonight&apos;s games will be gone when the page closes.
          </p>
        )}
      </header>

      {overall && (
        <section className="panel history-overall" aria-label="All nights">
          <dl className="tiles">
            <Tile label="Games" value={String(overall.games)} />
            <Tile label="Win rate" value={overall.games ? pct(overall.wins / overall.games) : DASH} detail={`${overall.wins}–${overall.games - overall.wins}`} />
            <Tile label="Kills / deaths" value={`${overall.kos} / ${overall.deaths}`} />
            <Tile label="Damage per opening" value={fixed(overall.ratios.damagePerOpening.ratio)} />
            <Tile label="Openings per kill" value={fixed(overall.ratios.openingsPerKill.ratio)} />
            {sets.won + sets.lost + sets.level + sets.rotating > 0 && (
              <Tile label="Sets won–lost" value={`${sets.won}–${sets.lost}`} detail={setsDetail(sets)} />
            )}
          </dl>
          {highlights.length > 0 && (
            <p className="highlights small" title={`Counted among those with ${HIGHLIGHT_GAMES} games or more.`}>
              {highlights.map((h, i) => (
                <span key={h.label}>
                  {i > 0 && <span className="muted"> · </span>}
                  <span className="muted">{h.label}:</span> {h.text}
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      {nights.length >= 2 && (
        <section className="panel" aria-labelledby="history-trend">
          <div className="trend-head">
            <h3 id="history-trend" className="section-heading">{measure.label}, night by night</h3>
            <label className="small">
              Show{" "}
              <select value={measureKey} onChange={(e) => setMeasureKey(e.target.value)}>
                {MEASURES.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {measure.note && <p className="muted small">{measure.note}</p>}
          <TrendChart nights={nights} measure={measure} />
        </section>
      )}

      <section className="panel" aria-labelledby="history-nights">
        <h3 id="history-nights" className="section-heading">Nights</h3>
        <div className="table-scroll">
          <table className="stats-table session-table nights-table">
            <thead>
              <tr>
                <th scope="col">Night</th>
                <th scope="col" className="num">Games</th>
                <th scope="col" className="num">Won–lost</th>
                <th scope="col" className="num">Sets won–lost</th>
                <th scope="col" className="num">Kills</th>
                <th scope="col" className="num">Deaths</th>
                <th scope="col" className="num">Damage / opening</th>
                <th scope="col" className="num">Openings / kill</th>
                <th scope="col" className="num">Opening conversion</th>
                <th scope="col" className="num">Neutral wins</th>
                <th scope="col" className="num">Doubled</th>
                <th scope="col" className="num">Kills finished / set up</th>
                <th scope="col">With</th>
                <th scope="col">
                  <span className="visually-hidden">Image</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((n) => (
                <tr key={n.night}>
                  <th scope="row">{nightLabel(n.night)}</th>
                  <td className="num">{n.games}</td>
                  <td className="num">
                    {n.you.wins}–{n.you.games - n.you.wins}
                  </td>
                  <td className="num">
                    {n.sets.won + n.sets.lost + n.sets.level > 0 ? `${n.sets.won}–${n.sets.lost}` : n.sets.rotating ? "" : DASH}
                    {setsDetail(n.sets) && <span className="muted small"> {setsDetail(n.sets)}</span>}
                  </td>
                  <td className="num">{n.you.kos}</td>
                  <td className="num">{n.you.deaths}</td>
                  <td className="num">{fixed(n.you.ratios.damagePerOpening.ratio)}</td>
                  <td className="num">{fixed(n.you.ratios.openingsPerKill.ratio)}</td>
                  <td className="num">{ratioPercent(n.you.ratios.openingConversion)}</td>
                  <td className="num">{countWithShare(n.you.ratios.neutralWins)}</td>
                  {/* A game kept before 31 Dec 2026's insights carries no teamplay; a night of only those shows a dash. */}
                  <td className="num">{n.you.teamplay ? `${n.you.teamplay.doubled} / ${n.you.teamplay.punishedOn}` : DASH}</td>
                  <td className="num">{n.you.teamplay ? `${n.you.teamplay.killsOnPartnerDamage} / ${n.you.teamplay.killsSetUp}` : DASH}</td>
                  <td className="small">{n.partners.length ? n.partners.map(nameOf).join(", ") : <span className="muted">{DASH}</span>}</td>
                  <td>
                    <button
                      type="button"
                      className="link small save-image"
                      aria-label={`Save ${nightLabel(n.night)} as an image`}
                      onClick={() => saveNightImage(n, nameOf).catch((e: unknown) => alert(e instanceof Error ? e.message : String(e)))}
                    >
                      Image
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!allRows && newestFirst.length > FIRST_ROWS && (
          <button type="button" className="link small" onClick={() => setAllRows(true)}>
            Show all {newestFirst.length} nights
          </button>
        )}
      </section>

      {partners.length > 0 && (
        <section className="panel" aria-labelledby="history-partners">
          <h3 id="history-partners" className="section-heading">Partners</h3>
          <p className="muted small">Teammates with a connect code, by games played together. Open a partner for your duo card.</p>
          <div className="table-scroll">
            <table className="stats-table session-table">
              <thead>
                <tr>
                  <th scope="col">Partner</th>
                  <th scope="col" className="num">Games</th>
                  <th scope="col" className="num">Won–lost</th>
                  <th scope="col" className="num">Win rate</th>
                  <th scope="col" className="num">Last played</th>
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => (
                  <PartnerRows key={p.code} row={p} name={nameOf(p.code)} code={hideNames ? null : p.code} characters={who.get(p.code)?.characters ?? []} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {(results.stages.length > 0 || results.againstTeams.length > 0) && (
        <section className="panel" aria-labelledby="history-results">
          <h3 id="history-results" className="section-heading">Results and matchups</h3>
          <p className="muted small">
            Your record over every night, by what the games had in common. A game against two characters counts under each. Open a row for
            your figures over just those games.
          </p>
          <div className="records">
            <RecordTable title="By stage" rows={results.stages} overall={overall} label={(k) => k} />
            <RecordTable title="Playing" rows={results.characters} overall={overall} label={(k) => k} />
            <RecordTable title="Against" rows={results.againstCharacters} overall={overall} label={(k) => k} />
            <RecordTable
              title="Against team"
              rows={results.againstTeams}
              overall={overall}
              label={(k) => (
                <>
                  {k.split("+").map(nameOf).join(" & ")}
                  {!hideNames && <span className="muted small block">{k.split("+").join(" & ")}</span>}
                </>
              )}
            />
          </div>
        </section>
      )}
      {finishes.counted > 0 && (
        <section className="panel" aria-labelledby="history-finishes">
          <h3 id="history-finishes" className="section-heading">How you kill and die</h3>
          <p className="muted small">
            The moves you took stocks with, and what took yours, by the killer&apos;s character and move.
            {finishes.counted < finishes.games &&
              ` Counted over ${finishes.counted} of ${finishes.games} games: a game kept before 31 Dec 2026 has no kills kept until it is read again.`}
          </p>
          <div className="records">
            <FinishTable title="Your kills" rows={finishes.kills} />
            <FinishTable title="Your deaths" rows={finishes.deaths} />
          </div>
        </section>
      )}
    </article>
  );
}

/** Rows shown in a results table before "Show all". */
const FIRST_RECORDS = 8;

/** One column of "How you kill and die": a row a move, its count and share of the column, first rows before "Show all". */
function FinishTable({ title, rows }: { title: string; rows: FinishRow[] }) {
  const [all, setAll] = useState(false);
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const shown = all ? rows : rows.slice(0, FIRST_RECORDS);
  return (
    <div className="record-table">
      <table className="stats-table session-table">
        <thead>
          <tr>
            <th scope="col">
              {title} <span className="muted small">{total}</span>
            </th>
            <th scope="col" className="num">KOs</th>
            <th scope="col" className="num">Share</th>
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td className="muted" colSpan={3}>
                None yet
              </td>
            </tr>
          ) : (
            shown.map((r) => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td className="num">{r.count}</td>
                <td className="num">{pct(r.count / total)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      {rows.length > FIRST_RECORDS && (
        <button type="button" className="link small" onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}

type YouRow = RecordRow["you"];

/**
 * One table of Results and matchups. A row's name opens its drill-down beneath it: the visitor's figures over just those
 * games, each beside the same over every game kept.
 */
function RecordTable({ title, rows, label, overall }: { title: string; rows: RecordRow[]; label: (key: string) => ReactNode; overall: YouRow | null }) {
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, FIRST_RECORDS);
  return (
    <div className="record-table">
      <table className="stats-table session-table">
        <thead>
          <tr>
            <th scope="col">{title}</th>
            <th scope="col" className="num">Games</th>
            <th scope="col" className="num">Won–lost</th>
            <th scope="col" className="num">Win rate</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <RecordRows key={r.key} row={r} label={label(r.key)} overall={overall} open={open.has(r.key)} onToggle={() => toggle(r.key)} />
          ))}
        </tbody>
      </table>
      {!all && rows.length > FIRST_RECORDS && (
        <button type="button" className="link small" onClick={() => setAll(true)}>
          Show all {rows.length}
        </button>
      )}
    </div>
  );
}

/** A partner's row, whose name opens their duo card beneath it (lib/duoCard.ts), with the card's image to save. */
function PartnerRows({ row, name, code, characters }: { row: PartnerRow; name: string; code: string | null; characters: string[] }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  const p = row;
  const note = duoNote(p.duo);
  return (
    <>
      <tr>
        <th scope="row">
          <button
            type="button"
            className="link record-open"
            aria-expanded={open}
            onClick={() => {
              setProblem("");
              setOpen((o) => !o);
            }}
          >
            <span className="character">{name}</span>
          </button>{" "}
          {code && <span className="muted small">{code}</span>}
          <div className="muted small">{characters.join(", ")}</div>
        </th>
        <td className="num">{p.games}</td>
        <td className="num">
          {p.wins}–{p.games - p.wins}
        </td>
        <td className="num">{pct(p.wins / p.games)}</td>
        <td className="num">{p.lastNight ? nightLabel(p.lastNight) : DASH}</td>
      </tr>
      {open && (
        <tr className="record-detail duo-detail">
          <td colSpan={5}>
            <dl className="drill" aria-label={`You and ${name}`}>
              {duoLines(p.duo, name).map(({ label, value, detail }) => (
                <div key={label}>
                  <dt className="muted small">{label}</dt>
                  <dd>
                    {value} {detail && <span className="muted small">{detail}</span>}
                  </dd>
                </div>
              ))}
            </dl>
            {note && <p className="muted small">{note}</p>}
            <button
              type="button"
              className="link small save-image"
              onClick={() => {
                setProblem("");
                saveDuoImage(p.duo, name).catch((e: unknown) => setProblem(e instanceof Error ? e.message : String(e)));
              }}
            >
              Save duo card as image
            </button>
            {problem && (
              <p className="watch-problem" role="alert">
                {problem}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function RecordRows({ row, label, overall, open, onToggle }: { row: RecordRow; label: ReactNode; overall: YouRow | null; open: boolean; onToggle: () => void }) {
  const r = row;
  return (
    <>
      <tr>
        <th scope="row">
          <button type="button" className="link record-open" aria-expanded={open} onClick={onToggle}>
            {label}
          </button>
        </th>
        <td className="num">{r.games}</td>
        <td className="num">
          {r.wins}–{r.games - r.wins}
        </td>
        <td className="num">{pct(r.wins / r.games)}</td>
      </tr>
      {open && (
        <tr className="record-detail">
          <td colSpan={4}>
            <Drill you={r.you} overall={overall} />
          </td>
        </tr>
      )}
    </>
  );
}

/** A drill-down's figures, each with the same over every game kept beside it where it differs in kind from a count. */
function Drill({ you, overall }: { you: YouRow; overall: YouRow | null }) {
  const share = (r: { ratio: number | null; total: number }) => (r.ratio == null || !r.total ? DASH : pct(r.ratio));
  const doubled = (p: YouRow) => (p.teamplay?.punishedOn ? pct(p.teamplay.doubled / p.teamplay.punishedOn) : DASH);
  const lines: [string, string, string | null][] = [
    ["Kills / deaths", `${you.kos} / ${you.deaths}`, null],
    ["Damage per opening", fixed(you.ratios.damagePerOpening.ratio), overall && fixed(overall.ratios.damagePerOpening.ratio)],
    ["Openings per kill", fixed(you.ratios.openingsPerKill.ratio), overall && fixed(overall.ratios.openingsPerKill.ratio)],
    ["Opening conversion", share(you.ratios.openingConversion), overall && share(overall.ratios.openingConversion)],
    ["Neutral wins", share(you.ratios.neutralWins), overall && share(overall.ratios.neutralWins)],
    ["Punishes doubled", doubled(you), overall && doubled(overall)],
  ];
  return (
    <dl className="drill">
      {lines.map(([name, value, all]) => (
        <div key={name}>
          <dt className="muted small">{name}</dt>
          <dd>
            {value} {all != null && <span className="muted small">all games {all}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A set record's level sets and rotating-partner sets, which won–lost leaves out: "1 level · 2 rotating", or "". */
function setsDetail(s: SetRecord): string {
  return [s.level ? `${s.level} level` : "", s.rotating ? `${s.rotating} rotating` : ""].filter(Boolean).join(" · ");
}

function Tile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="tile">
      <dt className="muted small">{label}</dt>
      <dd>
        {value} {detail && <span className="muted small">{detail}</span>}
      </dd>
    </div>
  );
}

// The band above the plot (PAD.top) is where the readout sits, so that it covers neither the line nor the heading.
const HEIGHT = 240;
const PAD = { top: 56, right: 56, bottom: 28, left: 44 };

/** One measure over the nights, oldest at the left, a night per step: a 2 px line, dots, a crosshair and a readout. */
function TrendChart({ nights, measure }: { nights: NightRow[]; measure: Measure }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const values = useMemo(() => nights.map((n) => measure.value(n)), [nights, measure]);
  const known = values.filter((v): v is number => v != null);
  const top = measure.share ? 1 : niceTop(Math.max(...known, 0));
  const ticks = measure.share ? [0, 0.5, 1] : [0, top / 2, top];
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (nights.length === 1 ? plotW / 2 : (i / (nights.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  // A night with nothing under the measure (no kill, no opening) breaks the line rather than reading as 0.
  const segments: string[] = [];
  let current = "";
  values.forEach((v, i) => {
    if (v == null) {
      if (current) segments.push(current);
      current = "";
      return;
    }
    current += `${current ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
  });
  if (current) segments.push(current);
  const lastIndex = values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
  const dense = nights.length > 40;

  const nearest = (clientX: number) => {
    const rect = box.current?.querySelector("svg")?.getBoundingClientRect();
    if (!rect) return null;
    const px = ((clientX - rect.left) / rect.width) * width;
    const i = nights.length === 1 ? 0 : Math.round(((px - PAD.left) / plotW) * (nights.length - 1));
    return Math.min(nights.length - 1, Math.max(0, i));
  };
  const onMove = (e: PointerEvent<SVGRectElement>) => setAt(nearest(e.clientX));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const step = e.key === "ArrowRight" ? 1 : -1;
      setAt((i) => Math.min(nights.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : nights.length)) + step)));
    } else if (e.key === "Escape") setAt(null);
  };
  const shown = at != null ? nights[at] : null;
  const shownValue = at != null ? values[at] : null;

  return (
    <div className="trend" ref={box}>
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        role="img"
        aria-label={`${measure.label} over ${nights.length} nights. Arrow keys step through the nights; the Nights table below has every value.`}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setAt(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={PAD.left} x2={PAD.left + plotW} y1={y(t)} y2={y(t)} />
            <text className="tick" x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {measure.share ? measure.format(t) : Number.isInteger(t) ? String(t) : t.toFixed(1)}
            </text>
          </g>
        ))}
        <text className="tick" x={x(0)} y={HEIGHT - 8} textAnchor="start">
          {nightLabel(nights[0].night)}
        </text>
        <text className="tick" x={x(nights.length - 1)} y={HEIGHT - 8} textAnchor="end">
          {nightLabel(nights[nights.length - 1].night)}
        </text>
        {segments.map((d, i) => (
          <path key={i} className="trend-line" d={d} />
        ))}
        {/* Past 40 nights only a night with no neighbour to draw a line to keeps its dot, or it would not show at all. */}
        {values.map((v, i) => v != null && (!dense || (values[i - 1] == null && values[i + 1] == null)) && <circle key={i} className="trend-dot" cx={x(i)} cy={y(v)} r={4} />)}
        {lastIndex != null && (
          <>
            {dense && <circle className="trend-dot" cx={x(lastIndex)} cy={y(values[lastIndex]!)} r={4} />}
            <text className="end-label" x={x(lastIndex) + 10} y={y(values[lastIndex]!)} dy="0.32em">
              {measure.format(values[lastIndex]!)}
            </text>
          </>
        )}
        {at != null && (
          <g>
            <line className="crosshair" x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + plotH} />
            {shownValue != null && <circle className="trend-dot hot" cx={x(at)} cy={y(shownValue)} r={5} />}
          </g>
        )}
        <rect className="hit" x={PAD.left - 12} y={0} width={plotW + 24} height={HEIGHT} onPointerMove={onMove} onPointerLeave={() => setAt(null)} />
      </svg>
      <p className="visually-hidden" role="status">
        {shown
          ? `${nightLabel(shown.night)}: ${shownValue != null ? measure.format(shownValue) : "no value"} ${measure.label.toLowerCase()}, ${shown.you.wins}–${shown.you.games - shown.you.wins} in ${shown.games} game${shown.games === 1 ? "" : "s"}`
          : ""}
      </p>
      {shown && (
        <div className="trend-tip small" aria-hidden="true" style={{ left: `${(Math.min(Math.max(x(at!), 90), width - 90) / width) * 100}%` }}>
          <strong>{shownValue != null ? measure.format(shownValue) : DASH}</strong> <span className="muted">{measure.label.toLowerCase()}</span>
          <div className="muted">
            {nightLabel(shown.night)} · {shown.you.wins}–{shown.you.games - shown.you.wins} in {shown.games} game{shown.games === 1 ? "" : "s"}
          </div>
        </div>
      )}
    </div>
  );
}

/** A clean top for a ratio's axis: 1, 2, 2.5 or 5 times a power of ten, at or above the largest value. */
function niceTop(max: number): number {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * power >= max) return step * power;
  return 10 * power;
}
