import { createContext, useContext } from "react";
import type { GameReport } from "../report";

// "This is me": the connect codes a visitor has marked as their own, kept in this browser's local storage so that the
// page puts them first and marks them "You" in every game and in the session view. The owner's word, 5 Dec 2026
// (OUTSTANDING.md 7a, "This is me — built"). Written only on a click, read only by this page, never sent anywhere, and
// taken away by "Forget". Since 31 Dec 2026 the page keeps one thing more, and only once a visitor is marked: the teams
// games they read, as their history across nights (web/src/lib/history.ts), which "Forget history" takes away. A code, not a name, because a session matches
// players by code alone (src/session.mjs); a player with no code cannot be marked.

const KEY = "sds.me";

export function loadMe(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((c): c is string => typeof c === "string" && c.length > 0) : [];
  } catch {
    // Storage blocked (a private window, a policy) or a value not ours: nobody is marked.
    return [];
  }
}

export function saveMe(codes: string[]): void {
  try {
    if (codes.length > 0) localStorage.setItem(KEY, JSON.stringify(codes));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the mark lasts until the page is closed.
  }
}

export const MeContext = createContext<{ me: ReadonlySet<string>; toggle: (code: string) => void }>({ me: new Set(), toggle: () => {} });
export const useMe = () => useContext(MeContext);

/** The report with the marked players flagged `isMe`: before names are hidden, which takes the codes out. */
export function markMe(report: GameReport, me: ReadonlySet<string>): GameReport {
  if (me.size === 0 || !report.players.some((p) => p.code && me.has(p.code))) return report;
  return { ...report, players: report.players.map((p) => (p.code && me.has(p.code) ? { ...p, isMe: true } : p)) };
}
