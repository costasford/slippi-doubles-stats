// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// Highlight cards (1 Jan 2027): a game's highlights under its header (HighlightStrip) and the night's picks first in the
// session (HighlightsPanel), both picked by src/highlights.mjs -- gameHighlights in the worker, nightHighlights here over
// the games read. A card says what happened with the players as the page shows them (PlayerTag, so hiding names covers
// it), when the clip starts on the game's clock and how long it is, and offers "Show" (the punish or KO row it is about)
// and "Save for Dolphin" (DolphinDialog.tsx). No highlight is kept in the history (the owner's decision of 1 Jan 2027).

import { useId, type ReactNode } from "react";
import { nightHighlights } from "@sds/highlights.mjs";
import { mergeClips } from "@sds/dolphinPlayback.mjs";
import type { GameReport, Highlight, HighlightKind, NightHighlight } from "../report";
import type { ReplaySource } from "../lib/replayPaths";
import { playerMap } from "../lib/players";
import { nightOf } from "../lib/scan";
import { truncPercent } from "../lib/format";
import { useDolphinSetup } from "../lib/dolphinSetup";
import { PlayerTag } from "./PlayerTag";
import { SAMPLE_NOTE, useDolphin, type ClipSave } from "./DolphinDialog";

const KIND_TITLES: Record<HighlightKind, string> = {
  "biggest-punish": "Biggest punish",
  "fastest-stock": "Fastest stock",
  "team-punish": "Team punish",
  "one-v-two": "1v2 stock",
  comeback: "Comeback",
};

const partsOf = (h: Highlight): Highlight[] => h.parts ?? [h];

/** Words joined as spoken: "a", "a and b", "a, b and c". */
function joinAnd(words: string[]): string {
  return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** A card's kinds as a screen reader says them: "biggest punish and team punish" (a middle dot would be read out). */
const kindsSpoken = (h: Highlight) => joinAnd(h.kinds.map((k) => KIND_TITLES[k].toLowerCase()));

/** A clip's length in words: seconds under a minute, else m:ss. */
function lengthText(frames: number): string {
  const seconds = Math.round(frames / 60);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The game's start as YYYYMMDD-HHMMSS, local time, from the report's own start time: never the replay's file name, which a visitor may have renamed. */
function startStamp(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export const clipFileName = (report: GameReport, h: Highlight) => `sds-clip-${startStamp(report.startAt) ?? "game"}-${h.kinds[0]}.json`;

/**
 * The night's file, named from the nights (lib/scan.ts's nightOf) of the games whose clips it holds: one night gives
 * sds-highlights-<night>.json, several sds-highlights-<first>-to-<last>.json. (The first version took the first game on
 * the page with a start time, which could be a sample, or a game of another night than any clip in the file: the review
 * of 1 Jan 2027.) No game with a start time: tonight.
 */
export function nightFileName(reports: GameReport[]): string {
  const nights = [
    ...new Set(
      reports
        .map((r) => (r.startAt ? new Date(r.startAt) : null))
        .filter((d): d is Date => d != null && !Number.isNaN(d.getTime()))
        .map(nightOf),
    ),
  ].sort();
  if (nights.length === 0) return `sds-highlights-${nightOf(new Date())}.json`;
  return nights.length === 1 ? `sds-highlights-${nights[0]}.json` : `sds-highlights-${nights[0]}-to-${nights[nights.length - 1]}.json`;
}

/** Players joined as the page shows them: "Fox P1 & Marth P3". `after`, punctuation or "'s", stays on the last tag's line. */
function Tags({ list, report, after }: { list: (number | null | undefined)[]; report: GameReport; after?: string }) {
  const players = playerMap(report);
  const shown = list.filter((i): i is number => i != null);
  return (
    <>
      {shown.map((i, n) => (
        <span key={i}>
          {n > 0 && " & "}
          <span className="hl-nowrap">
            <PlayerTag player={players.get(i)} compact />
            {n === shown.length - 1 && after}
          </span>
        </span>
      ))}
    </>
  );
}

/** How the stock ended where a punish did, said honestly: an opponent's KO, the victim's own partner's, or a self-destruct. */
function koText(part: Highlight, report: GameReport): ReactNode {
  const f = part.facts;
  if (f.ko === "opponent" && f.killer != null) return <>, KO by <Tags list={[f.killer]} report={report} /></>;
  if (f.ko === "opponent" && f.finisher != null) return <>, KO by <Tags list={[f.finisher]} report={report} /></>;
  if (f.ko === "teammate") return ", ended by their own partner's KO";
  if (f.ko === "self-destruct") return ", ended in a self-destruct";
  return null;
}

const hitsText = (n: number | undefined) => `${n ?? 0} hit${n === 1 ? "" : "s"}`;

/**
 * A biggest punish's percents, off the punish row the page shows (PunishesList: truncPercent for the percents, one
 * decimal for damage), so the card and the row agree; the highlight's own rounded copies where the row is not found.
 * others: how far the victim's percent rose beyond the opener's side's damage -- the victim's partner's hits, which the
 * side's damage leaves out by design, or damage nobody dealt -- shown where it is at least 1, so the figures add up (the
 * review of 1 Jan 2027: "82.5% in 7 hits (53% → 149%)" left some 13% unexplained).
 */
function punishPercents(part: Highlight, report: GameReport): { start: number | null | undefined; end: number | null | undefined; others: number } {
  const row = part.punish != null ? report.punishes.find((p) => p.key === part.punish) : undefined;
  const start = row ? row.startPercent : part.facts.startPercent;
  const end = row ? row.endPercent : part.facts.endPercent;
  const others = start != null && end != null ? end - start - (part.facts.damage ?? 0) : 0;
  return { start, end, others };
}

/** One kind's line, from its facts and the players as the page shows them. */
function Fact({ part, report }: { part: Highlight; report: GameReport }) {
  const f = part.facts;
  const onOf = (after: string) => <Tags list={[part.on]} report={report} after={after} />;
  switch (part.kinds[0]) {
    case "biggest-punish": {
      const { start, end, others } = punishPercents(part, report);
      return (
        <>
          <Tags list={part.by} report={report} /> on {onOf(":")} {(f.damage ?? 0).toFixed(1)}% in {hitsText(f.hits)} ({truncPercent(start)} → {truncPercent(end)})
          {others >= 1 ? ` (${others.toFixed(1)}% from others)` : ""}
          {koText(part, report)}
        </>
      );
    }
    case "team-punish":
      return (
        <>
          {(f.partners ?? []).map((p, n) => (
            <span key={p.player}>
              {n > 0 && " + "}
              <Tags list={[p.player]} report={report} /> {p.damage.toFixed(1)}%
            </span>
          ))}{" "}
          on {onOf(",")} {hitsText(f.hits)}
          {koText(part, report)}
        </>
      );
    case "fastest-stock":
      return (
        <>
          <Tags list={[f.killer]} report={report} /> took {onOf("'s")} stock {(f.seconds ?? 0).toFixed(1)} s after {f.canAct === -39 ? "the game began" : "they could act"}
        </>
      );
    case "one-v-two":
      return (
        <>
          <Tags list={part.by} report={report} /> alone against both for {(f.seconds ?? 0).toFixed(1)} s{f.partnerOut ? ", their partner out of the game," : ""} dealt{" "}
          {(f.damageDealt ?? 0).toFixed(1)}% and took {onOf("'s")} stock
        </>
      );
    case "comeback":
      return (
        <>
          <Tags list={part.by} report={report} /> were {f.deficit} stocks down and won{f.ending === "time" ? " on time" : ""}
        </>
      );
    default:
      return null;
  }
}

function HighlightCard({
  h,
  report,
  source,
  gameLabel,
  spokenGame,
  sharedNoteId,
  onShow,
}: {
  h: Highlight;
  report: GameReport;
  source: ReplaySource;
  /** "Game 2": on the night's cards, which come from several games. */
  gameLabel?: string;
  /** "Game 2", spoken only: a game's own strip, whose cards every game on the page repeats by kind. */
  spokenGame?: string;
  /** The night panel's own sample note, which a sample card's save points at in place of repeating it on every card. */
  sharedNoteId?: string;
  onShow: (h: Highlight) => void;
}) {
  const dolphin = useDolphin();
  const titleId = useId();
  const noteId = useId();
  const parts = partsOf(h);
  const title = h.kinds.map((k) => KIND_TITLES[k]).join(" · ");
  // Each button's name says which card it is, and on the night's cards which game ("Save the biggest punish, game 2,
  // for Dolphin"), so a screen reader's list of buttons tells them apart; the words shown are unchanged.
  const spoken = kindsSpoken(h);
  const gameSpoken = gameLabel ? gameLabel.toLowerCase() : spokenGame ? spokenGame.toLowerCase() : null;
  const from = h.clips[0][0];
  const clock = report.highlightClocks?.[from] ?? null;
  const frames = h.clips.reduce((s, [a, b]) => s + b - a, 0);
  const sample = source.kind === "sample";
  return (
    <li className="hl-card" aria-labelledby={titleId}>
      <h4 id={titleId} className="hl-title">
        {title}
        {gameLabel && <span className="muted"> · {gameLabel}{clock ? ` · ${clock}` : ""}</span>}
      </h4>
      {parts.map((p) => (
        <p key={p.key} className="hl-fact">
          <Fact part={p} report={report} />
        </p>
      ))}
      <p className="muted small hl-when">
        {/* The clock is the game's timer where the clip starts; a night card carries it in its title. */}
        {gameLabel ? "Clip: " : `Clip from ${clock ?? "the start"} · `}
        {lengthText(frames)}
        {h.clips.length > 1 ? ` over ${h.clips.length} clips` : ""}
      </p>
      <div className="hl-actions">
        <button type="button" className="link" onClick={() => onShow(h)}>
          Show<span className="visually-hidden">{` the ${spoken}${gameSpoken ? `, ${gameSpoken}` : ""}`}</span>
        </button>
        {/* A sample's save is aria-disabled, not disabled: Tab still reaches it and its note, and a click does nothing. */}
        <button
          type="button"
          className="hl-save"
          // The visible words first and whole, then the card's kind and game, so a voice command "Save for Dolphin" still
          // matches the name (WCAG 2.5.3, the re-check of 1 Jan 2027); an aria-label, as a hidden span after the words
          // gets a space before its colon in Chromium's name.
          aria-label={`Save for Dolphin: the ${spoken}${gameSpoken ? `, ${gameSpoken}` : ""}`}
          aria-disabled={sample || undefined}
          aria-describedby={sample ? sharedNoteId ?? noteId : undefined}
          onClick={(e) => {
            if (sample) return;
            dolphin.save({ fileName: clipFileName(report, h), what: h.clips.length === 1 ? "this clip" : `these ${h.clips.length} clips`, items: [{ source, clips: h.clips }] }, e.currentTarget);
          }}
        >
          Save for Dolphin
        </button>
        {sample && !sharedNoteId && (
          <span id={noteId} className="small muted hl-note">
            {SAMPLE_NOTE}
          </span>
        )}
      </div>
    </li>
  );
}

/** A game's highlights, one card each, between its header and its stats. */
export function HighlightStrip({ report, source, onShow, gameNumber }: { report: GameReport; source: ReplaySource; onShow: (h: Highlight) => void; gameNumber?: number }) {
  const headingId = useId();
  const list = report.highlights ?? [];
  if (list.length === 0) return null;
  return (
    <section className="panel hl-panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="section-heading">
        Highlights
      </h3>
      <ul className="hl-list">
        {list.map((h) => (
          <HighlightCard key={h.key} h={h} report={report} source={source} onShow={onShow} spokenGame={gameNumber ? `Game ${gameNumber}` : undefined} />
        ))}
      </ul>
    </section>
  );
}

export interface HighlightGame {
  /** The report as the page shows it (names hidden where they are). */
  report: GameReport;
  source: ReplaySource;
  /** Its number as its tab names it. */
  number: number;
}

/** The night's picks over the games read (nightHighlights), in play order, with "Save all". */
export function HighlightsPanel({ games, onShow }: { games: HighlightGame[]; onShow: (gameIndex: number, h: Highlight) => void }) {
  const dolphin = useDolphin();
  const setup = useDolphinSetup();
  const headingId = useId();
  const noteId = useId();
  // A game read twice is one game, by the key sessionTotals skips repeats by (src/session.mjs), so a comeback read twice
  // gives one card, not two with one React key (the review of 1 Jan 2027). gameIndex stays the game's place in `games`.
  // Of a game's copies, the one whose replay path the page knows best is kept: a folder's or a watched folder's over a
  // loose file's, a loose file's over a sample's (the re-check of 1 Jan 2027: a game read by file, then by folder, made
  // "Save all" guess a path the page knew).
  const rank = (s: ReplaySource) => (s.kind === "sample" ? 0 : s.kind === "file" ? 1 : 2);
  const best = new Map<string, number>();
  games.forEach((g, i) => {
    const key = g.report.session?.key ?? String(i);
    const had = best.get(key);
    if (had === undefined || rank(g.source) > rank(games[had].source)) best.set(key, i);
  });
  const once = [...best.entries()].sort((a, b) => a[1] - b[1]).map(([key, i]) => ({ gameKey: key, gameIndex: i, highlights: games[i].report.highlights ?? [] }));
  const picks = nightHighlights(once) as NightHighlight[];
  const onComputer = picks.filter((h) => games[h.gameIndex]?.source.kind !== "sample");
  // The clips the file will hold: the picks on the visitor's computer, each game's clips merged as the file merges them
  // (src/dolphinPlayback.mjs's playbackQueue); the samples' picks are left out of the file, so out of the count, and
  // said apart as games, not picks (the review of 1 Jan 2027: "Save all (4 clips)" for a file of 1).
  const byGame = new Map<number, [number, number][]>();
  for (const h of onComputer) byGame.set(h.gameIndex, [...(byGame.get(h.gameIndex) ?? []), ...h.clips]);
  const clips = [...byGame.values()].reduce((n, c) => n + (mergeClips(c) as [number, number][]).length, 0);
  const sampleGames = new Set(picks.filter((h) => games[h.gameIndex]?.source.kind === "sample").map((h) => h.gameIndex)).size;
  const saveAll: ClipSave = {
    fileName: nightFileName([...byGame.keys()].map((i) => games[i].report)),
    what: `the night's ${clips} clip${clips === 1 ? "" : "s"}`,
    items: picks.map((h) => ({ source: games[h.gameIndex].source, clips: h.clips })),
  };
  const nothing = onComputer.length === 0;
  return (
    <section className="panel hl-panel" aria-labelledby={headingId}>
      <h3 id={headingId} className="section-heading">
        Highlights
      </h3>
      <p className="muted small">
        Picked by plain rules from these games: the biggest punish, the fastest stock, the best team punish, a 1v2 stock and every comeback. Save any of them for Slippi&apos;s
        playback Dolphin to watch the clip.
      </p>
      {picks.length === 0 ? (
        <p className="muted">No highlights in these games.</p>
      ) : (
        <>
          <div className="hl-actions hl-panel-actions">
            {/* aria-disabled with nothing on the visitor's computer, as a sample card's save is. */}
            <button
              type="button"
              className="hl-save"
              aria-disabled={nothing || undefined}
              aria-describedby={nothing || sampleGames > 0 ? noteId : undefined}
              onClick={(e) => {
                if (!nothing) dolphin.save(saveAll, e.currentTarget);
              }}
            >
              Save all ({clips} clip{clips === 1 ? "" : "s"})
            </button>
            {nothing ? (
              <span id={noteId} className="small muted hl-note">
                {SAMPLE_NOTE}
              </span>
            ) : (
              sampleGames > 0 && (
                <span id={noteId} className="small muted hl-note">
                  {sampleGames} sample game{sampleGames === 1 ? "" : "s"} left out: they are not on your computer, so Dolphin cannot open them.
                </span>
              )
            )}
            {setup && !nothing && (
              <button type="button" className="link small" onClick={(e) => dolphin.changeFolder(saveAll, e.currentTarget)}>
                Change replay folder
              </button>
            )}
          </div>
          <ul className="hl-list">
            {picks.map((h) => {
              const g = games[h.gameIndex];
              return <HighlightCard key={`${h.gameKey}:${h.key}`} h={h} report={g.report} source={g.source} gameLabel={`Game ${g.number}`} sharedNoteId={nothing || sampleGames > 0 ? noteId : undefined} onShow={(x) => onShow(h.gameIndex, x)} />;
            })}
          </ul>
        </>
      )}
    </section>
  );
}
