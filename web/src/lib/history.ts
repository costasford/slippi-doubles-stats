import { sessionTotals } from "@sds/session.mjs";
import { sessionSets } from "@sds/sets.mjs";
import type { GameReport, GameSet, SessionGame, SessionTotals } from "../report";

// History across nights: the owner's pick of 31 Dec 2026 ("push and build history across nights"), after being told
// the page would keep a summary of each night read, in this browser only, with a Forget button (OUTSTANDING.md 7a,
// "History across nights — built").
//
// What is kept is each game's session summary (src/session.mjs's sessionGame: per player the code, team, win and the
// counts that pool), with the stage, the night and each player's name and character for display -- never the replay.
// Only a teams game with a player marked "this is me" (web/src/lib/me.ts) is kept: history is the visitor's own, it
// starts when they mark themselves, and it is written nowhere but this browser's IndexedDB. A game is keyed by the
// session's key (start time, seed and codes), so a replay read twice is kept once.
//
// IndexedDB, not localStorage: a summary is about 2 KB, and a folder of 5,000 games would pass localStorage's 5 MB.

export interface HistoryGame {
  v: 1;
  key: string;
  /** The night it was played, YYYY-MM-DD, the 6 a.m. boundary of web/src/lib/scan.ts's nightOf. */
  night: string;
  stage: string;
  session: SessionGame;
  /** Every player, with no code where the replay records none: a character is wanted for an uncoded opponent too. */
  players: { playerIndex?: number; code: string; name: string; characterShort: string }[];
  /**
   * Every KO, by player index, with the killing move's name as the game report gives it (a move, or a label: an item,
   * "Grab release"), null where it names none. Absent from a game kept before 31 Dec 2026's "How you kill and die".
   */
  kills?: { killer: number | null; victim: number; teammate: boolean; move: string | null }[];
}

/**
 * A kept game saved before 31 Dec 2026's "How you kill and die" has no KOs (and one saved before that day's insights no
 * teamplay): reading it again rebuilds it and replaces it, so re-reading a folder fills the old games in (found by
 * review, 31 Dec 2026: before, a kept game was never saved again, and the section could never count it).
 */
export const isStale = (g: HistoryGame): boolean => !g.kills;

const DB = "sds-history";
const STORE = "games";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, body: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = body(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request ? request.result : undefined);
        };
        tx.onerror = tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

/** Every game kept; none where storage is blocked (a private window, a policy). */
export async function loadHistory(): Promise<HistoryGame[]> {
  try {
    const all = (await run<HistoryGame[]>("readonly", (s) => s.getAll() as IDBRequest<HistoryGame[]>)) ?? [];
    return all.filter((g) => g?.v === 1 && g.session && typeof g.night === "string");
  } catch {
    return [];
  }
}

/** Kept, or overwritten where kept already; false where storage is blocked. */
export async function saveHistory(games: HistoryGame[]): Promise<boolean> {
  if (!games.length) return true;
  try {
    await run("readwrite", (s) => {
      for (const g of games) s.put(g);
    });
    return true;
  } catch {
    return false;
  }
}

export async function forgetHistory(): Promise<void> {
  try {
    await run("readwrite", (s) => s.clear());
  } catch {
    // Blocked storage keeps nothing to forget.
  }
}

/** The night a game was played: off its file name (Slippi's Game_YYYYMMDDTHHMMSS, local time) or its start time. */
export function nightOfGame(fileName: string, startAt: string | null): string | null {
  const m = /(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(fileName);
  let date: Date | null = null;
  if (m) {
    const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
    date = new Date(y, mo - 1, d, h, mi, s);
  } else if (startAt) date = new Date(startAt);
  if (!date || Number.isNaN(date.getTime())) return null;
  const shifted = new Date(date.getTime() - 6 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${shifted.getFullYear()}-${p(shifted.getMonth() + 1)}-${p(shifted.getDate())}`;
}

/** A night, YYYY-MM-DD, in words: "Tue, 19 Oct 2026" in the visitor's locale. */
export const nightLabel = (n: string): string => {
  const [y, m, d] = n.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

/** What history keeps of a game read, or null: not a teams game, nobody in it marked "this is me", or no night. */
export function historyGameOf(report: GameReport, fileName: string, me: ReadonlySet<string>): HistoryGame | null {
  const session = report.session;
  if (!session?.isTeams || !session.players.some((p) => p.code && me.has(p.code))) return null;
  const night = nightOfGame(fileName, report.startAt);
  if (!night) return null;
  return {
    v: 1,
    key: session.key,
    night,
    stage: report.stage,
    session,
    players: report.players.map((p) => ({ playerIndex: p.index, code: p.code ?? "", name: p.name, characterShort: p.characterShort })),
    kills: report.kills.map((k) => ({ killer: k.killer, victim: k.victim, teammate: k.teammate, move: k.move })),
  };
}

// The visitor's codes, however many, pooled as one player: each game's copy has them under this code, and
// src/session.mjs's sessionTotals pools it as it pools anybody, so every figure stays that code's.
const YOU = "\u0001you";

type Row = SessionTotals["players"][number];

export interface NightRow {
  night: string;
  games: number;
  you: Row;
  partners: string[];
  sets: SetRecord;
}

/**
 * The visitor's sets (src/sets.mjs) of two games or more: those with the same teams throughout won, lost or level on
 * games, and those where partners rotated counted apart, as no side wins those.
 */
export interface SetRecord {
  won: number;
  lost: number;
  level: number;
  rotating: number;
}

export function setRecord(games: SessionGame[], me: ReadonlySet<string>): SetRecord {
  const record = { won: 0, lost: 0, level: 0, rotating: 0 };
  for (const set of sessionSets(games) as GameSet[]) {
    const yours = set.codes.filter((c) => me.has(c));
    // Two marked codes in one set (a code marked by mistake) leave it nobody's: which side is the visitor is not known.
    const you = yours.length === 1 ? yours[0] : undefined;
    if (set.games.length < 2 || !you) continue;
    if (!set.fixed) {
      record.rotating++;
      continue;
    }
    const { teams, wins } = set.pairings[0];
    const side = teams[0].includes(you) ? 0 : 1;
    if (wins[side] > wins[1 - side]) record.won++;
    else if (wins[side] < wins[1 - side]) record.lost++;
    else record.level++;
  }
  return record;
}

export interface PartnerRow {
  code: string;
  games: number;
  wins: number;
  lastNight: string;
}

/** The visitor's record over the games that share one thing: a stage, their character, an opposing team or character. */
export interface RecordRow {
  key: string;
  games: number;
  wins: number;
  lastNight: string;
  /** The visitor's whole row over these games, pooled as a night's is: the drill-down's figures. */
  you: Row;
}

export interface FinishRow {
  label: string;
  count: number;
}

export interface Finishes {
  /** Games kept with their kills, of `games` kept in all. */
  counted: number;
  games: number;
  /** The visitor's KOs of an opponent, by killing move. */
  kills: FinishRow[];
  /** The visitor's deaths, by the killer's character and move; a self-destruct and a teammate's KO by themselves. */
  deaths: FinishRow[];
}

export interface YourHistory {
  nights: NightRow[];
  overall: Row | null;
  /** Every night's sets added up. */
  sets: SetRecord;
  partners: PartnerRow[];
  /** Results and matchups: an opposing team is its two codes joined by "+", kept only where both have one. */
  results: { stages: RecordRow[]; characters: RecordRow[]; againstTeams: RecordRow[]; againstCharacters: RecordRow[] };
  /** How the visitor took stocks and lost them, over the games kept with their kills. */
  finishes: Finishes;
  /** A code's latest name and every character it played, across the games kept. */
  who: Map<string, { name: string; characters: string[] }>;
}

// One marked code a game is the visitor: where two meet (a teammate marked too, a browser shared), the first by port
// is, and the other stays themselves, or sessionTotals would count the game twice under one code (found by review,
// 31 Dec 2026).
const youIn = (game: SessionGame, me: ReadonlySet<string>) => game.players.find((p) => p.code && me.has(p.code));

function asYou(game: SessionGame, me: ReadonlySet<string>): SessionGame {
  const you = youIn(game, me);
  return { ...game, players: game.players.map((p) => (p === you ? { ...p, code: YOU } : p)) };
}

const partnersIn = (totals: SessionTotals) =>
  totals.pairings.filter((pair) => pair.codes.includes(YOU) && pair.codes.some((c) => c !== YOU)).map((pair) => ({ ...pair, code: pair.codes.find((c) => c !== YOU)! }));

/** The visitor's nights, oldest first, their totals and their partners, from the games kept. */
export function yourHistory(games: HistoryGame[], me: ReadonlySet<string>): YourHistory {
  const mine = games.filter((g) => g.session.players.some((p) => p.code && me.has(p.code))).sort((a, b) => a.night.localeCompare(b.night) || (a.session.startAt ?? "").localeCompare(b.session.startAt ?? ""));
  const who = new Map<string, { name: string; characters: string[] }>();
  for (const g of mine)
    for (const p of g.players) {
      if (!p.code) continue;
      const seen = who.get(p.code);
      who.set(p.code, { name: p.name || p.code, characters: [...new Set([...(seen?.characters ?? []), p.characterShort])] });
    }
  const byNight = new Map<string, HistoryGame[]>();
  for (const g of mine) {
    const list = byNight.get(g.night);
    if (list) list.push(g);
    else byNight.set(g.night, [g]);
  }
  const nights: NightRow[] = [];
  const lastNight = new Map<string, string>();
  for (const [night, list] of byNight) {
    const totals = sessionTotals(list.map((g) => asYou(g.session, me))) as SessionTotals;
    const you = totals.players.find((p) => p.code === YOU);
    if (!you) continue;
    const partners = partnersIn(totals).map((p) => p.code);
    for (const code of partners) lastNight.set(code, night);
    nights.push({ night, games: totals.games, you, partners, sets: setRecord(list.map((g) => g.session), me) });
  }
  const all = sessionTotals(mine.map((g) => asYou(g.session, me))) as SessionTotals;
  const characterOf = (g: HistoryGame, p: SessionGame["players"][number]) =>
    (g.players.find((q) => q.playerIndex === p.playerIndex) ?? (p.code ? g.players.find((q) => q.code === p.code) : undefined))?.characterShort;
  const opponentsOf = (g: HistoryGame) => {
    const you = youIn(g.session, me);
    return you && you.teamId != null ? g.session.players.filter((p) => p.teamId != null && p.teamId !== you.teamId) : [];
  };
  const results = {
    stages: recordsBy(mine, me, (g) => [g.stage]),
    characters: recordsBy(mine, me, (g) => {
      const you = youIn(g.session, me);
      const c = you && characterOf(g, you);
      return c ? [c] : [];
    }),
    againstTeams: recordsBy(mine, me, (g) => {
      const them = opponentsOf(g);
      return them.length === 2 && them.every((p) => p.code) ? [them.map((p) => p.code!).sort().join("+")] : [];
    }),
    // A game against a Fox and a Marth counts under each.
    againstCharacters: recordsBy(mine, me, (g) => opponentsOf(g).flatMap((p) => characterOf(g, p) ?? [])),
  };
  return {
    finishes: finishesOf(mine, me),
    results,
    nights,
    overall: all.players.find((p) => p.code === YOU) ?? null,
    sets: nights.reduce((sum, n) => ({ won: sum.won + n.sets.won, lost: sum.lost + n.sets.lost, level: sum.level + n.sets.level, rotating: sum.rotating + n.sets.rotating }), { won: 0, lost: 0, level: 0, rotating: 0 }),
    partners: partnersIn(all).map((p) => ({ code: p.code, games: p.games, wins: p.wins, lastNight: lastNight.get(p.code) ?? "" })),
    who,
  };
}

/**
 * How the visitor took and lost stocks: each kept game's KOs as its report listed them (src/doublesKnockouts.mjs's
 * credit and move), the visitor being the game's first marked code by port, as everywhere here. A KO of a teammate is
 * in neither column of theirs; a death to one is, as "Your teammate".
 */
function finishesOf(mine: HistoryGame[], me: ReadonlySet<string>): Finishes {
  const kills = new Map<string, number>();
  const deaths = new Map<string, number>();
  const add = (m: Map<string, number>, label: string) => m.set(label, (m.get(label) ?? 0) + 1);
  let counted = 0;
  for (const g of mine) {
    if (!g.kills) continue;
    const you = youIn(g.session, me);
    if (!you) continue;
    counted++;
    const character = (index: number) => g.players.find((p) => p.playerIndex === index)?.characterShort ?? "?";
    for (const k of g.kills) {
      if (k.killer === you.playerIndex && !k.teammate) add(kills, k.move ?? "No move named");
      if (k.victim !== you.playerIndex) continue;
      if (k.killer == null) add(deaths, "Self-destruct");
      else if (k.teammate) add(deaths, "Your teammate");
      else add(deaths, `${character(k.killer)} ${k.move ?? "(no move named)"}`);
    }
  }
  const rows = (m: Map<string, number>) => [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return { counted, games: mine.length, kills: rows(kills), deaths: rows(deaths) };
}

/**
 * The visitor's record over each group of games: the page only sorts the games into groups (a game may sit in several,
 * or none), and sessionTotals pools each group as it pools a night. `mine` is oldest first, so a group's last game is
 * its latest night.
 */
function recordsBy(mine: HistoryGame[], me: ReadonlySet<string>, keysOf: (g: HistoryGame) => string[]): RecordRow[] {
  const groups = new Map<string, HistoryGame[]>();
  for (const g of mine)
    for (const key of new Set(keysOf(g))) {
      const list = groups.get(key);
      if (list) list.push(g);
      else groups.set(key, [g]);
    }
  const rows: RecordRow[] = [];
  for (const [key, list] of groups) {
    const you = (sessionTotals(list.map((g) => asYou(g.session, me))) as SessionTotals).players.find((p) => p.code === YOU);
    if (you) rows.push({ key, games: you.games, wins: you.wins, lastNight: list[list.length - 1].night, you });
  }
  return rows.sort((a, b) => b.games - a.games || a.key.localeCompare(b.key));
}
