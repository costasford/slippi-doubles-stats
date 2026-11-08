import type { Ratio } from "../report";

/** "–" for a ratio with nothing under it: src/ gives no ratio there, and 0 would read as a real value. */
export const DASH = "–";

export const fixed = (value: number | null | undefined, digits = 1): string => (value == null || !Number.isFinite(value) ? DASH : value.toFixed(digits));

export const percentOf = (part: number, whole: number, digits = 0): string => (whole > 0 ? `${((part / whole) * 100).toFixed(digits)}%` : DASH);

/** A ratio as "41.7% (5 / 12)". */
export const ratioPercent = (r: Ratio, digits = 1): string => (r.ratio == null || r.total === 0 ? DASH : `${(r.ratio * 100).toFixed(digits)}% (${r.count} / ${r.total})`);

/** An opening-type ratio as Slippi shows it, "7 (41%)": the count, and its share where there is one. */
export const countWithShare = (r: Ratio): string => (r.ratio == null || r.total === 0 ? String(r.count) : `${r.count} (${Math.round(r.ratio * 100)}%)`);

export const successRate = (success: number, fail: number): string => {
  const total = success + fail;
  return total === 0 ? DASH : `${Math.round((success / total) * 100)}% (${success} / ${total})`;
};

export const truncPercent = (value: number | null | undefined): string => (value == null ? DASH : `${Math.trunc(value)}%`);

export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
