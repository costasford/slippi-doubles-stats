// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// A night of the history drawn as a PNG card to post (31 Dec 2026): the night's record and the visitor's figures, as the
// Nights table shows them, and who they played with. Drawn on a canvas in the page's own colours and font, read off its
// CSS, so it matches the theme it was saved in; partners are named by the caller's nameOf, which hides names and codes
// when the page does. Nothing is sent anywhere: the PNG goes straight to a download.

import { DASH, fixed } from "./format";
import { duoImageNote, duoLines } from "./duoCard";
import { nightLabel, type Duo, type NightRow } from "./history";

const WIDTH = 640;
const PAD = 28;

const pct = (r: { ratio: number | null; total: number }) => (r.ratio == null || !r.total ? DASH : `${Math.round(r.ratio * 100)}%`);

/** The card's lines: a title, a subtitle, the figures as label and value, and the partners. */
export function nightCard(n: NightRow, nameOf: (code: string) => string) {
  const t = n.you.teamplay;
  return {
    title: nightLabel(n.night),
    subtitle: `${n.games} game${n.games === 1 ? "" : "s"} · ${n.you.wins}–${n.you.games - n.you.wins}`,
    figures: [
      ["Kills / deaths", `${n.you.kos} / ${n.you.deaths}`],
      ["Damage per opening", fixed(n.you.ratios.damagePerOpening.ratio)],
      ["Openings per kill", fixed(n.you.ratios.openingsPerKill.ratio)],
      ["Opening conversion", pct(n.you.ratios.openingConversion)],
      ["Neutral wins", pct(n.you.ratios.neutralWins)],
      ["Punishes doubled", t?.punishedOn ? `${Math.round((t.doubled / t.punishedOn) * 100)}%` : DASH],
    ] as [string, string][],
    partners: n.partners.map(nameOf),
    partnersLabel: "Played with",
    note: "",
  };
}

/** A duo's card (lib/duoCard.ts): the visitor and `partner`, as named on the page, and the partner's characters. */
export function duoCard(d: Duo, partner: string) {
  return {
    title: `You & ${partner}`,
    subtitle: `${d.games} game${d.games === 1 ? "" : "s"} together · ${d.wins}–${d.games - d.wins}`,
    figures: duoLines(d, partner)
      .filter((l) => l.label !== "Record together")
      .map((l) => [l.short, l.value]) as [string, string][],
    partners: d.characters,
    partnersLabel: "Their characters together",
    // The teamwork figures' games, where fewer than the subtitle's (found by review, 1 Jan 2027: the image dropped it).
    note: duoImageNote(d),
  };
}

/** Text cut to fit `max` pixels, with an ellipsis where it was cut. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

/** Draws the card onto a new canvas at the screen's pixel density (at least 2x, so it stays sharp when posted). */
export function drawNightCard(card: ReturnType<typeof nightCard> | ReturnType<typeof duoCard>): HTMLCanvasElement {
  const css = getComputedStyle(document.documentElement);
  const colour = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const bg = colour("--panel", "#ffffff");
  const text = colour("--text", "#1c1f24");
  const muted = colour("--muted", "#69707d");
  const accent = colour("--accent", "#2b68d0");
  const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";

  const cols = 3;
  const rows = Math.ceil(card.figures.length / cols);
  const cellW = (WIDTH - PAD * 2) / cols;
  const height = PAD + 30 + 26 + 24 + rows * 58 + 12 + (card.partners.length ? 44 : 0) + (card.note ? 24 : 0) + 30 + PAD;

  const scale = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw the image.");
  ctx.scale(scale, scale);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, WIDTH, 5);
  ctx.textBaseline = "top";

  let y = PAD;
  ctx.fillStyle = text;
  ctx.font = `600 24px ${font}`;
  ctx.fillText(fit(ctx, card.title, WIDTH - PAD * 2), PAD, y);
  y += 32;
  ctx.fillStyle = muted;
  ctx.font = `16px ${font}`;
  ctx.fillText(card.subtitle, PAD, y);
  y += 26 + 22;

  card.figures.forEach(([label, value], i) => {
    const x = PAD + (i % cols) * cellW;
    const top = y + Math.floor(i / cols) * 58;
    ctx.fillStyle = muted;
    ctx.font = `13px ${font}`;
    ctx.fillText(fit(ctx, label, cellW - 12), x, top);
    ctx.fillStyle = text;
    ctx.font = `600 22px ${font}`;
    ctx.fillText(value, x, top + 18);
  });
  y += rows * 58 + 12;

  if (card.partners.length) {
    ctx.fillStyle = muted;
    ctx.font = `13px ${font}`;
    ctx.fillText(card.partnersLabel, PAD, y);
    ctx.fillStyle = text;
    ctx.font = `16px ${font}`;
    ctx.fillText(fit(ctx, card.partners.join(", "), WIDTH - PAD * 2), PAD, y + 18);
    y += 44;
  }

  if (card.note) {
    ctx.fillStyle = muted;
    ctx.font = `13px ${font}`;
    ctx.fillText(fit(ctx, card.note, WIDTH - PAD * 2), PAD, y + 4);
    y += 24;
  }

  ctx.fillStyle = muted;
  ctx.font = `12px ${font}`;
  ctx.fillText("slippi-doubles-stats · costasford.github.io/slippi-doubles-stats", PAD, y + 12);
  return canvas;
}

/** Draws the night's card and downloads it as night-YYYY-MM-DD.png. */
export function saveNightImage(n: NightRow, nameOf: (code: string) => string): Promise<void> {
  return saveCard(nightCard(n, nameOf), `night-${n.night}.png`);
}

/** Draws a duo's card and downloads it as duo-<partner>.png, the partner as named on the page. */
// Letters and digits of any script kept, so an accented or Japanese tag names its own file (found by review, 1 Jan 2027:
// an ASCII-only \w dropped them, and every all-non-ASCII tag saved as the same "duo-partner.png").
export function duoFileName(partner: string): string {
  return `duo-${partner.normalize("NFC").replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase().slice(0, 60) || "partner"}.png`;
}

export function saveDuoImage(d: Duo, partner: string): Promise<void> {
  return saveCard(duoCard(d, partner), duoFileName(partner));
}

async function saveCard(card: Parameters<typeof drawNightCard>[0], fileName: string): Promise<void> {
  const canvas = drawNightCard(card);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("This browser could not make the image.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
