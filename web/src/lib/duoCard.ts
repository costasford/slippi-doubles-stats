// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// The duo card's lines (1 Jan 2027, the owner's "duo card"): the visitor and one partner over every game they played on
// one team, from lib/history.ts's duosOf -- read on the page under the Partners table and drawn into the PNG by
// lib/nightImage.ts. Plain counts of what happened, no claim of who deserved what (src/teamwork.mjs's own words).

import { DASH } from "./format";
import type { Duo, DuoTwoVOne } from "./history";

const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : DASH);
const stocks = (n: number) => `${n} stock${n === 1 ? "" : "s"}`;

/** How a side's 2v1s ended; each has exactly one ending, so what the three kept endings leave ran to the game's end. */
function twoVOne(t: DuoTwoVOne): string {
  if (!t.count) return "";
  const ended = t.count - t.partnerBack - t.tookStock - t.lostStock;
  return [`${t.partnerBack} held until help was back`, `${t.tookStock} took a stock`, `${t.lostStock} lost a stock`, ended > 0 ? `${ended} ran to the game's end` : ""].filter(Boolean).join(" · ");
}

/**
 * The card's lines: the page's label, the image's shorter one (the image's title already names the partner, and a name in
 * a label was cut for most real tags -- found by review, 1 Jan 2027), the value, and the page's detail.
 */
export function duoLines(d: Duo, partner: string): { label: string; short: string; value: string; detail: string }[] {
  const teamwork = d.figured > 0;
  return [
    { label: "Record together", short: "Record together", value: `${d.wins}–${d.games - d.wins}`, detail: `${share(d.wins, d.games)} of ${d.games} game${d.games === 1 ? "" : "s"}` },
    { label: "Kills / deaths together", short: "Kills / deaths together", value: `${d.kills} / ${d.deaths}`, detail: "" },
    { label: `You joined ${partner}'s openings`, short: "You joined theirs", value: teamwork ? share(d.youJoined, d.theirOpenings) : DASH, detail: teamwork ? `${d.youJoined} of ${d.theirOpenings}, ${Math.round(d.youAdded)}% added` : "" },
    { label: `${partner} joined yours`, short: "They joined yours", value: teamwork ? share(d.theyJoined, d.yourOpenings) : DASH, detail: teamwork ? `${d.theyJoined} of ${d.yourOpenings}, ${Math.round(d.theyAdded)}% added` : "" },
    { label: "You finished their damage", short: "You finished theirs", value: teamwork ? String(d.youFinished) : DASH, detail: teamwork ? `kills on ${stocks(d.youFinished)} ${partner} had done more of the damage to` : "" },
    { label: `${partner} finished yours`, short: "They finished yours", value: teamwork ? String(d.theyFinished) : DASH, detail: teamwork ? `kills on ${stocks(d.theyFinished)} you had done more of the damage to` : "" },
    { label: "Your 2v1s", short: "Your 2v1s", value: String(d.yourTwoVOne.count), detail: twoVOne(d.yourTwoVOne) },
    { label: `${partner}'s 2v1s`, short: "Their 2v1s", value: String(d.theirTwoVOne.count), detail: twoVOne(d.theirTwoVOne) },
  ];
}

/** Where the teamwork lines cover fewer games than the record: the page's note, else "". */
export function duoNote(d: Duo): string {
  if (d.figured === d.games) return "";
  const older = d.games - d.figured;
  const them = older === 1 ? "one was" : `${older} were`;
  return d.figured
    ? `Joined openings and finished damage count ${d.figured} of the ${d.games} games: ${them} saved before these figures were kept. Read ${older === 1 ? "it" : "them"} again to count ${older === 1 ? "it" : "them"}.`
    : "Joined openings and finished damage are kept from 1 Jan 2027: read these games again to count them.";
}

/** The image's shorter form of the note, else "". */
export function duoImageNote(d: Duo): string {
  return d.figured === d.games ? "" : `Joined openings and finished damage over ${d.figured} of ${d.games} games.`;
}
