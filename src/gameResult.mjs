// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
//
// How a game ended and who won it, and whether the game lies inside what this project's rules were checked on.
//
// THE RESULT. Each player's stocks left are read off the last post-frame the player has: Melee's own count
// (`stocksRemaining`), which falls as the player dies. The stock computer's stocks (src/doublesSimpleComputers.mjs,
// upstream's) are not used for it: they end a stock where the dead state is entered, and a game that ends on its last KO
// can end before that frame, so the losing side's last stock is left open. Counted 3 Dec 2026 over 4-player teams games
// (.cache/debug/improvements/gameend-census.mjs, every 6th of D:/Slippi/2026-10 and every 50th of D:/Slippi/doubles):
// off the stock computer, 51 of the 130 finished games left both teams with a stock.
//
// Off the last posts instead (.cache/debug/improvements/gameend-census2.mjs, every 3rd of D:/Slippi/2026-10 and every
// 25th of D:/Slippi/doubles, 4-player teams): every game the replay records as finished -- game-end method 3 in all of
// them -- left exactly one team with stocks, 86 and 181 games, and of those whose game end carries placements with
// positions (Slippi 3.13 on), 86 and 103, the team placed first was that team in every one. A game ended by a pause's
// L+R+A+Start (method 7, NO_CONTEST), 13 and 34 games, left more than one team with stocks in every one, so its
// placements, written too, cannot be a win. No game in either sample ran out of time (its last frame at
// the timer's length), so a timeout's result is read off the game's own placements where it writes them, not measured.
//
// So: a game with no game end (the replay stops early) or ended by L+R+A+Start has no winner; a finished game is won
// by the one side left with stocks; a timeout by the side the game placed first, where it says; anything else has no
// winner named. A side is a team in a teams game, a player otherwise. slippi-js's getWinners reads the last frame's
// posts only, and in doubles a dead player posts nothing on it, so it is not used.
//
// THE SCOPE. Every doubles game the rules were built and scored on -- 5,659, both collections, read off their game
// starts 3 Dec 2026 (.cache/debug/improvements/settings-census.mjs, the indices' 4-player games) -- was 2v2 teams,
// friendly fire on, items off (spawn behaviour 255), NTSC, four human players, damage ratio 1, recorded by Slippi 3.9
// to 3.19 (the indices' slpVersion). gameScope lists where a game differs, so the page and the CLI can say its figures
// come from rules never checked on such a game; the figures are computed all the same.

import { Frames } from "@slippi/slippi-js";

const NO_CONTEST = 7;
const TIME = 1;
const ITEMS_OFF = 255;
const HUMAN = 0;

/**
 * @param {import("@slippi/slippi-js").SlippiGame} game
 * @returns {{ ending: "stocks" | "time" | "no-contest" | "no-end" | "unclear", winners: number[], stocksLeft: { playerIndex: number, stocks: number | null }[], lrasBy: number | null }}
 */
export function gameResult(game) {
  const settings = game.getSettings();
  const players = settings?.players ?? [];
  const frames = game.getFrames();
  const last = new Map();
  for (const key of Object.keys(frames)
    .map(Number)
    .filter((k) => k >= Frames.FIRST)
    .sort((a, b) => a - b)) {
    const frame = frames[key];
    for (const player of players) {
      const post = frame?.players?.[player.playerIndex]?.post;
      if (post?.stocksRemaining != null) last.set(player.playerIndex, post.stocksRemaining);
    }
  }
  const stocksLeft = players.map((p) => ({ playerIndex: p.playerIndex, stocks: last.get(p.playerIndex) ?? null }));
  const sideOf = (p) => (settings?.isTeams ? `t${p.teamId}` : `p${p.playerIndex}`);
  const sideStocks = new Map();
  for (const p of players) sideStocks.set(sideOf(p), (sideStocks.get(sideOf(p)) ?? 0) + (last.get(p.playerIndex) ?? 0));
  const sideWinners = (side) => players.filter((p) => sideOf(p) === side).map((p) => p.playerIndex);

  const end = game.getGameEnd();
  if (!end) return { ending: "no-end", winners: [], stocksLeft, lrasBy: null };
  if (end.gameEndMethod === NO_CONTEST) {
    const by = end.lrasInitiatorIndex;
    return { ending: "no-contest", winners: [], stocksLeft, lrasBy: by != null && by >= 0 ? by : null };
  }
  if (end.gameEndMethod === TIME) {
    const first = (end.placements ?? []).find((p) => p.position === 0);
    const firstPlayer = players.find((p) => p.playerIndex === first?.playerIndex);
    return { ending: "time", winners: firstPlayer ? sideWinners(sideOf(firstPlayer)) : [], stocksLeft, lrasBy: null };
  }
  const alive = [...sideStocks].filter(([, stocks]) => stocks > 0).map(([side]) => side);
  if (alive.length === 1) return { ending: "stocks", winners: sideWinners(alive[0]), stocksLeft, lrasBy: null };
  return { ending: "unclear", winners: [], stocksLeft, lrasBy: null };
}

// What an older replay costs, measured by taking the fields an older Slippi did not record off every newer doubles game
// of both collections (scripts/lib/strip-fields.mjs, SDS_STRIP_TO and SDS_KEEP_LAST_HIT_BY in
// scripts/validate-instance-truth.mjs; OUTSTANDING.md 7a, "Replays older than the freeze, measured by stripping newer
// ones — built", 5 Dec 2026): answers that turned wrong, open or nobody's, as the page answers them, ~~126 of 261,670
// hits without the freeze and 833 without the item owner too~~ -- since 16 Dec 2026 both fields rebuilt from what the
// replay does record (src/rebuiltFields.mjs; OUTSTANDING.md 7a, "A freeze count and an item's owner rebuilt for an older
// replay — built"), ~~5 of 261,670 without the freeze and 5 without the item owner too~~ none of 261,670 either way since
// 17 Dec 2026 (OUTSTANDING.md 7a, "A shield's two-step and a tip's first frame, rebuilt — built"); nothing below 3.0,
// which records no items, measured, and no replay genuinely that old, the collections holding none.
function oldSlippiCost(before) {
  if (before(3, 0)) return " Replays before 3.0 record no items, and the rules were not measured on them: hits by items and projectiles may go to the wrong player or none.";
  if (before(3, 6)) return " Replays before 3.6 record neither a fighter's freeze nor an item's owner, so both are rebuilt from what the replay does record: measured by taking both off 261,670 hits of newer replays, no hit went to the wrong player or none because of it.";
  if (before(3, 8)) return " Replays before 3.8 do not record a fighter's freeze, so it is rebuilt from what the replay does record: measured by taking it off 261,670 hits of newer replays, no hit went to the wrong player or none because of it.";
  return "";
}

/**
 * Where a game lies outside what the rules were checked on (the header above), as short codes with a sentence each.
 * Empty for a game like those.
 * @returns {{ code: string, note: string }[]}
 */
export function gameScope(settings) {
  const notes = [];
  if (!settings) return notes;
  const players = settings.players ?? [];
  const version = settings.slpVersion ?? "0.0.0";
  const [major, minor] = version.split(".").map(Number);
  const before = (a, b) => major < a || (major === a && minor < b);
  if (players.length === 2) {
    notes.push({ code: "singles", note: "A singles game: its stats are computed as Slippi's own are; the doubles rules are not needed and not applied." });
  } else if (players.length !== 4 || !settings.isTeams) {
    notes.push({ code: "not-2v2", note: "Not a 2v2 teams game: the rules were checked on 2v2 teams games only." });
  }
  if (players.length > 2) {
    if (before(3, 9)) {
      notes.push({
        code: "old-slippi",
        note: `Recorded by Slippi ${version}: the rules were checked on replays from Slippi 3.9 on.${oldSlippiCost(before)}`,
      });
    }
    if (settings.friendlyFireEnabled === false) notes.push({ code: "friendly-fire-off", note: "Friendly fire is off: every game the rules were checked on had it on, and they take a teammate as a possible attacker." });
  }
  if (settings.itemSpawnBehavior != null && settings.itemSpawnBehavior !== ITEMS_OFF) notes.push({ code: "items-on", note: "Items are on: every game the rules were checked on had them off." });
  if (settings.isPAL) notes.push({ code: "pal", note: "A PAL game: the rules and the move data are NTSC 1.02's." });
  if (players.some((p) => p.type != null && p.type !== HUMAN)) notes.push({ code: "cpu", note: "A computer player is in this game: the rules were checked on games between people." });
  if (players.some((p) => p.damageRatio != null && p.damageRatio !== 1)) notes.push({ code: "damage-ratio", note: "The damage ratio is not 1.0: the rules match hits by the damage they deal at 1.0." });
  return notes;
}
