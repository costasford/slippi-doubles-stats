// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// A game's highlights, picked by plain rules off what the report already computes (1 Jan 2027, the owner's choices of
// that day: the fastest stock timed from when the victim can act, the team punish ranked kill first and then the team's
// damage). Five kinds, each a moment with the frames to watch it in Slippi's playback Dolphin:
//
//   biggest-punish  the punish on an opponent with the most damage from the opener's side;
//   fastest-stock   an opponent's stock taken soonest after the victim could act;
//   team-punish     a punish on an opponent both partners hit in, a kill credited to their side first;
//   one-v-two       a stock taken by a player alone against both opponents, the longest alone first;
//   comeback        the winning team's last stocks, where it had been two or more stocks behind.
//
// Pure: it reads slippi-js's frames (for the action states only), the game settings, computeDoublesStats's output and
// gameTimeline's (src/timeline.mjs), and returns numbers and player indices only -- never a name, so the page's
// anonymise() covers the cards and a saved clip file carries nothing of a player.
//
// The fields read, checked against their sources at 748b1f6:
// - stats.conversions (src/doublesConversionComputer.mjs): playerIndex (the victim), openerIndex, moves[].playerIndex,
//   .damage and .hitCount, didKill, endFrame (the death frame when it killed; undefined where the game ended inside the
//   punish), startFrame, startPercent, endPercent (?? currentPercent, as web/src/buildReport.ts reads it).
// - stats.knockouts (src/doublesKnockouts.mjs, computeKnockouts): frame, victimIndex, killerIndex (null: nobody
//   credited, a self-destruct), direction. The frame is the first dying frame in a game of more than two players
//   (didDie), but in singles the frame the stock count falls (lostStock), which for a KO through the top comes some 95-131
//   frames after the dying state begins (the review of 1 Jan 2027, over the 32 singles games of D:/Slippi/2026-10:
//   72 star KOs, none inside its life). So a KO's death frame is taken as its life's end + 1 where the KO falls after
//   it (deathFrame), for the fastest stock's time and every clip's tail; the kill key stays the KO's own frame.
// - stats.punishHits (src/computeDoublesStats.mjs): every punish hit's frame, victimIndex and playerIndex.
// - stats.outnumbered.situations (src/outnumbered.mjs): playerIndex, startFrame, endFrame (the first frame not alone),
//   frames, damageDealt, end; null outside a teams game of two teams of two.
// - stats.result (src/gameResult.mjs): ending ("stocks" | "time" | "no-contest" | "no-end" | "unclear") and winners.
// - timeline.players[].lives, flat [start, end, died] triples, and timeline.lastFrame (src/timeline.mjs).
//
// The keys a highlight names are the page's own (web/src/buildReport.ts): a punish `${victim}:${startFrame}`, a kill
// `${victim}:${frame}`, so the page's "Show" can reuse its existing highlight and scroll.

/** Melee's first frame, the countdown's: slippi-js's Frames.FIRST (-123), the first frame Slippi's playback Dolphin can
 *  start a replay on (project-slippi/dolphin@accd20faa0, Source/Core/Core/Slippi/SlippiGame.h:28). */
export const FIRST_FRAME = -123;
/** The first frame a player can act on: slippi-js's Frames.FIRST_PLAYABLE (-39), as src/computeDoublesStats.mjs
 *  counts the game's length from it. */
export const FIRST_PLAYABLE = -39;
/** Frames shown before a punish starts. A judgement. For comparison, Project Clippi pads a clip by 240 frames before
 *  and 180 after (vinceau/slp-realtime v4.0.0, queue.ts; .cache/debug/highlights/slp-realtime-v4.sha). */
export const LEAD = 90;
/** Frames shown after a KO: 60, or 180 for one through the top. Measured: a death is 60 frames dead, 176 for a star KO,
 *  before the respawn platform (src/outnumbered.mjs's header, read off slp/doubles.slp and a 3.19 game, 5 Dec 2026). */
export const KILL_TAIL = 60;
export const KILL_TAIL_UP = 180;
/** Frames shown after a punish's last hit where it did not kill. A judgement. */
export const HIT_TAIL = 60;
/** A 1v2 stock's clip starts at most this long before its killing punish. A judgement. */
export const ONE_V_TWO_LEAD_CAP = 600;
/** Frames shown before a comeback KO that ends no punish. A judgement. */
export const NO_PUNISH_LEAD = 240;
/** Frames shown before a fastest stock's victim can act, and before a 1v2's clip start. A judgement. */
export const ACT_LEAD = 30;
/** KOs this close together (frames from a group's first) count as one trade for the comeback's deficit. The first draft
 *  grouped only KOs on one frame, and the review of 1 Jan 2027 found 2 of 23 comebacks over every second replay of
 *  D:/Slippi/2026-10 resting on a deficit of 2 held 30 and 32 frames, a trade whose deaths fell apart. 60 is the frames a
 *  death is dead (KILL_TAIL): a judgement. */
export const TRADE_WINDOW = 60;
/** The stocks behind the winning team must have been for a comeback. A judgement: over D:/Slippi/2026-10 (census of
 *  1 Jan 2027, .cache/debug/highlights/census-summary.txt) the winner's largest deficit was 0 in 117 of 262 games with a
 *  winner, 1 in 101, 2 in 37 and 3 or more in 7, so 2 picks about one game in six. */
export const COMEBACK_MIN = 2;
/** The state a fighter can act in after respawning, RebirthWait (0x0D); src/outnumbered.mjs's header reads it. */
export const REBIRTH_WAIT = 13;
/** Without a RebirthWait frame found, a respawned life can act this long after it starts: the 60 frames of Rebirth
 *  (src/outnumbered.mjs's header). */
export const REBIRTH_FRAMES = 60;
/** At most this many picks across a night: the best of each of the first four kinds and the comebacks after them. A
 *  judgement (the plan's "at most about 8"). */
export const NIGHT_MAX = 8;

/** The kinds in the order a merged highlight lists them. */
export const KINDS = ["biggest-punish", "fastest-stock", "team-punish", "one-v-two", "comeback"];

const round2 = (n) => Math.round(n * 100) / 100;
const killTail = (ko) => (ko?.direction === "up" ? KILL_TAIL_UP : KILL_TAIL);

/** A highlight's parts: itself, or the single-kind highlights a merge joined. */
export const partsOf = (h) => h.parts ?? [h];

/** Sorted, rounded, clamped to [FIRST_FRAME, last], empty ones dropped, overlapping ones joined. */
function cleanClips(clips, last) {
  const kept = clips
    .map(([a, b]) => [Math.max(FIRST_FRAME, Math.round(a)), Math.min(last, Math.round(b))])
    .filter(([a, b]) => a < b)
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const out = [];
  for (const c of kept) {
    const prev = out.at(-1);
    if (prev && c[0] <= prev[1]) prev[1] = Math.max(prev[1], c[1]);
    else out.push([c[0], c[1]]);
  }
  return out;
}

// Each kind's order, best first: a negative answer puts a ahead. Ties go to the earlier moment in a game (BETTER) and
// to the earlier game across a night (nightHighlights).
const earlier = (a, b) => a.clips[0][0] - b.clips[0][0];
const ORDER = {
  "biggest-punish": (a, b) => b.score - a.score || Number(b.facts.killed) - Number(a.facts.killed),
  "fastest-stock": (a, b) => a.score - b.score,
  "team-punish": (a, b) => Number(b.facts.tookStock) - Number(a.facts.tookStock) || b.score - a.score,
  "one-v-two": (a, b) => b.score - a.score || b.facts.damageDealt - a.facts.damageDealt,
  comeback: (a, b) => b.score - a.score,
};
const BETTER = Object.fromEntries(Object.entries(ORDER).map(([kind, order]) => [kind, (a, b) => order(a, b) || earlier(a, b)]));

/**
 * Joins highlights of one moment -- the same kill, or the same punish -- into one (kinds in KINDS order), so a punish
 * that is at once the biggest and the team punish, or a KO that is the fastest stock and a team punish's, shows once.
 * ~~Joined where their first clips overlapped~~ (the first draft): the fastest stock's clip covers its whole stock, so
 * 42 of 115 merged cards over every second replay of D:/Slippi/2026-10 joined two kills or punishes, the card's Show
 * reaching only the first (the review of 1 Jan 2027).
 */
function mergeSameMoment(list, last) {
  const kept = [];
  const one = (p, q) => (p.kill != null && p.kill === q.kill) || (p.punish != null && p.punish === q.punish);
  const same = (a, b) => partsOf(a).some((p) => partsOf(b).some((q) => one(p, q)));
  for (const h of [...list].sort((a, b) => KINDS.indexOf(a.kinds[0]) - KINDS.indexOf(b.kinds[0]))) {
    const into = kept.find((k) => same(k, h));
    if (!into) {
      kept.push(h);
      continue;
    }
    const parts = [...partsOf(into), ...partsOf(h)];
    const merged = { ...parts[0], kinds: parts.flatMap((p) => p.kinds), clips: cleanClips([...into.clips, ...h.clips], last), parts };
    kept[kept.indexOf(into)] = merged;
  }
  return kept;
}

/**
 * The game's highlights: the best of each of the first four kinds where one exists, and the comeback, those of one
 * moment merged.
 *
 * @param {Record<number, any>} frames slippi-js's frames, keyed by frame number (the action states, for "can act")
 * @param {{ isTeams?: boolean, players: { playerIndex: number, teamId?: number }[] }} settings
 * @param {any} stats computeDoublesStats's output
 * @param {{ lastFrame: number, players: { index: number, lives: number[] }[] }} timeline gameTimeline's output
 * @returns {{ key: string, kinds: string[], by: number[], on: number | null, punish: string | null, kill: string | null,
 *   score: number, facts: Record<string, any>, clips: [number, number][], parts?: any[] }[]}
 *   by: the players the moment is theirs; on: its victim (null for a comeback); score: the kind's own measure (frames
 *   for the fastest stock, lower better; damage, frames alone or stocks behind otherwise, higher better); clips: the
 *   frames to watch, [from, to] each, integers within [FIRST_FRAME, timeline.lastFrame]. parts only on a merged
 *   highlight: the single-kind highlights it joined, the first giving every other field.
 */
export function gameHighlights(frames, settings, stats, timeline) {
  if (!stats || !settings || !timeline) return [];
  const last = timeline.lastFrame;
  const teams = !!settings.isTeams;
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, teams ? p.teamId : p.playerIndex]));
  const team = (i) => (i == null ? null : (teamOf.get(i) ?? i));
  const members = (t) => settings.players.map((p) => p.playerIndex).filter((i) => team(i) === t);
  const knockouts = stats.knockouts ?? [];
  const conversions = stats.conversions ?? [];
  const punishHits = stats.punishHits ?? [];
  const realKO = (k) => k.killerIndex != null && team(k.killerIndex) !== team(k.victimIndex);
  /** Who took a stock, as the card says it: an opponent, the victim's own partner, or nobody (a self-destruct). */
  const koBy = (k) => (!k ? null : k.killerIndex == null ? "self-destruct" : realKO(k) ? "opponent" : "teammate");
  const livesOf = new Map((timeline.players ?? []).map((p) => [p.index, p.lives]));
  /** The victim's life a KO ends: the last one starting at or before it (the index of its start in the flat list). */
  const lifeOf = (k) => {
    const lives = livesOf.get(k.victimIndex) ?? [];
    let at = -1;
    for (let j = 0; j < lives.length; j += 3) if (lives[j] <= k.frame) at = j;
    return at < 0 ? null : { lives, at };
  };
  /** The frame the victim began dying: the KO's own, or in singles its life's end + 1 where the KO came after it. */
  const deathFrame = (k) => {
    const l = lifeOf(k);
    if (!l) return k.frame;
    const end = l.lives[l.at + 1];
    return l.lives[l.at + 2] && k.frame > end + 1 ? end + 1 : k.frame;
  };
  const tailOf = (k) => deathFrame(k) + killTail(k);
  const killKey = (k) => `${k.victimIndex}:${k.frame}`;
  const punishKey = (c) => `${c.playerIndex}:${c.startFrame}`;
  const koOf = (c) => (c.didKill && c.endFrame != null ? (knockouts.find((k) => k.victimIndex === c.playerIndex && k.frame === c.endFrame) ?? null) : null);
  const killingConversion = (k) => conversions.find((c) => c.didKill && c.playerIndex === k.victimIndex && c.endFrame === k.frame) ?? null;

  /** A punish as the page shows it: its opener as buildReport.ts derives it, its side's damage, hits and players. */
  const punishOf = (c) => {
    const opener = c.openerIndex ?? c.moves.find((m) => m.playerIndex != null)?.playerIndex ?? null;
    if (opener == null) return null;
    const side = team(opener);
    if (side === team(c.playerIndex)) return null;
    const onSide = c.moves.filter((m) => m.playerIndex != null && team(m.playerIndex) === side);
    const byPlayer = new Map();
    for (const m of onSide) byPlayer.set(m.playerIndex, { damage: (byPlayer.get(m.playerIndex)?.damage ?? 0) + m.damage, hits: (byPlayer.get(m.playerIndex)?.hits ?? 0) + m.hitCount });
    const damage = round2(onSide.reduce((s, m) => s + m.damage, 0));
    const hits = onSide.reduce((s, m) => s + m.hitCount, 0);
    // The opener first, then the partner, each only where they hit.
    const by = [opener, ...members(side).filter((i) => i !== opener)].filter((i) => (byPlayer.get(i)?.hits ?? 0) > 0);
    return { c, opener, side, damage, hits, byPlayer, by, ko: koOf(c) };
  };
  /** The punish's last hit by the opener's side on its victim, within the punish. */
  const lastHit = (p) => {
    const to = p.c.endFrame ?? last;
    let f = null;
    for (const h of punishHits) {
      if (h.victimIndex !== p.c.playerIndex || h.playerIndex == null || team(h.playerIndex) !== p.side) continue;
      if (h.frame >= p.c.startFrame && h.frame <= to && (f == null || h.frame > f)) f = h.frame;
    }
    return f ?? p.c.startFrame;
  };
  // The clip never ends at the punish's own end: its 45-frame reset timer starts only on a grounded state (slippi-js
  // 9.1.3's isInControl and Timers.PUNISH_RESET_FRAMES, dist/common/stats/common.cjs, as the conversion computer reads
  // them), so a victim who drifts in the air or off the stage keeps the punish open, and over
  // D:/Slippi/2026-10 the biggest punish per game spanned a median of 692 frames, start to end (census of 1 Jan 2027).
  const punishClip = (p) => [p.c.startFrame - LEAD, p.ko ? tailOf(p.ko) : lastHit(p) + HIT_TAIL];
  const clipOfConversion = (c, k) => [c.startFrame - LEAD, tailOf(k)];

  const make = (kind, fields) => {
    const clips = cleanClips(fields.clips, last);
    if (!clips.length) return null;
    return { key: `${kind}:${clips[0][0]}`, kinds: [kind], by: fields.by, on: fields.on, punish: fields.punish ?? null, kill: fields.kill ?? null, score: fields.score, facts: fields.facts, clips };
  };
  const best = (kind, list) => list.filter(Boolean).sort(BETTER[kind])[0] ?? null;

  const punishes = conversions.map(punishOf).filter(Boolean);
  const out = [];

  // (1) The biggest punish: the most damage from the opener's side, leaving out the victim's own partner's.
  out.push(
    best(
      "biggest-punish",
      punishes
        .filter((p) => p.damage > 0)
        .map((p) =>
          make("biggest-punish", {
            by: p.by,
            on: p.c.playerIndex,
            punish: punishKey(p.c),
            kill: p.ko ? killKey(p.ko) : null,
            score: p.damage,
            // killed: an opponent took the stock, killer who; ko says who ended the stock where the punish did
            // ("opponent", "teammate" -- the victim's partner --, "self-destruct", null where it did not end one).
            // ~~killed true with killer null meant a self-destruct~~ (the first draft, which also counted the victim's
            // partner's KO as a kill, 2 of 163 picks in the review's sample).
            facts: { damage: p.damage, hits: p.hits, startPercent: round2(p.c.startPercent), endPercent: round2(p.c.endPercent ?? p.c.currentPercent), killed: !!p.ko && realKO(p.ko), killer: p.ko && realKO(p.ko) ? p.ko.killerIndex : null, ko: koBy(p.ko) },
            clips: [punishClip(p)],
          }),
        ),
    ),
  );

  // (2) The fastest stock: an opponent's KO soonest after its victim could act on that life -- from FIRST_PLAYABLE on
  // the first life, else the life's first RebirthWait-or-later frame.
  const canActOn = (victim, start, first, until) => {
    if (first) return FIRST_PLAYABLE;
    for (let f = start; f <= until; f++) {
      const state = frames?.[f]?.players?.[victim]?.post?.actionStateId;
      if (state != null && state >= REBIRTH_WAIT) return f;
    }
    return start + REBIRTH_FRAMES;
  };
  out.push(
    best(
      "fastest-stock",
      knockouts.filter(realKO).map((k) => {
        const l = lifeOf(k);
        if (!l) return null;
        const died = deathFrame(k);
        const act = canActOn(k.victimIndex, l.lives[l.at], l.at === 0, died);
        const gap = died - act;
        if (gap <= 0) return null;
        const c = killingConversion(k);
        return make("fastest-stock", { by: [k.killerIndex], on: k.victimIndex, punish: c ? punishKey(c) : null, kill: killKey(k), score: gap, facts: { seconds: round2(gap / 60), canAct: act, killer: k.killerIndex }, clips: [[act - ACT_LEAD, tailOf(k)]] });
      }),
    ),
  );

  // (3) The team punish: both partners hit in it. A kill credited to their side first, then the side's damage.
  out.push(
    best(
      "team-punish",
      punishes
        .filter((p) => {
          const side = members(p.side);
          return side.length === 2 && side.every((i) => (p.byPlayer.get(i)?.hits ?? 0) > 0);
        })
        .map((p) => {
          const tookStock = !!p.ko && p.ko.killerIndex != null && team(p.ko.killerIndex) === p.side;
          return make("team-punish", {
            by: p.by,
            on: p.c.playerIndex,
            punish: punishKey(p.c),
            kill: p.ko ? killKey(p.ko) : null,
            score: p.damage,
            // finisher only where their side took the stock; ko says who ended it otherwise (biggest-punish's note).
            facts: { damage: p.damage, hits: p.hits, partners: p.by.map((i) => ({ player: i, damage: round2(p.byPlayer.get(i).damage) })), tookStock, finisher: tookStock ? p.ko.killerIndex : null, ko: koBy(p.ko) },
            clips: [punishClip(p)],
          });
        }),
    ),
  );

  // (4) The 1v2 stock: a 2v1 that ended with the lone player taking the stock -- the KO credited to them, not to the
  // victim's partner or nobody (124 of 362 took-stock endings over D:/Slippi/2026-10 were not, census of 1 Jan 2027).
  const situations = stats.outnumbered?.situations ?? [];
  out.push(
    best(
      "one-v-two",
      situations
        .filter((s) => s.end === "took-stock")
        .map((s) => {
          const k = knockouts.find((x) => x.frame === s.endFrame && realKO(x) && x.killerIndex === s.playerIndex && team(x.victimIndex) !== team(s.playerIndex));
          if (!k) return null;
          const c = killingConversion(k);
          const partner = members(team(s.playerIndex)).find((i) => i !== s.playerIndex);
          const partnerLives = livesOf.get(partner) ?? [];
          let partnerOut = true;
          // A life that starts within Rebirth's 60 frames before the 2v1 is a partner still coming back, not out.
          for (let j = 0; j < partnerLives.length; j += 3) if (partnerLives[j] > s.startFrame - REBIRTH_FRAMES) partnerOut = false;
          const from = Math.max(s.startFrame, (c?.startFrame ?? k.frame) - ONE_V_TWO_LEAD_CAP) - ACT_LEAD;
          return make("one-v-two", {
            by: [s.playerIndex],
            on: k.victimIndex,
            punish: c ? punishKey(c) : null,
            kill: killKey(k),
            score: s.frames,
            facts: { aloneFrames: s.frames, seconds: round2(s.frames / 60), damageDealt: round2(s.damageDealt), partnerOut },
            clips: [[from, tailOf(k)]],
          });
        }),
    ),
  );

  // (5) The comeback: the winning team was COMEBACK_MIN or more stocks behind. Every KO counts a death to its victim's
  // team, self-destructs and teammate KOs too; a partner's stock steal is no KO and changes nothing. KOs within
  // TRADE_WINDOW of a group's first count together, so a trade is never a deficit. Its clips are the losing team's KOs
  // after the low point, their self-destructs and their partners' KOs among them: the stocks the winners came back on.
  const result = stats.result;
  if (stats.outnumbered && result && (result.ending === "stocks" || result.ending === "time") && result.winners?.length) {
    const win = team(result.winners[0]);
    const deaths = new Map();
    const ordered = [...knockouts].sort((a, b) => a.frame - b.frame);
    let worst = 0;
    let lowFrame = null;
    for (let i = 0; i < ordered.length; ) {
      const first = ordered[i].frame;
      let frame = first;
      for (; i < ordered.length && ordered[i].frame - first <= TRADE_WINDOW; i++, frame = ordered[i - 1].frame) deaths.set(team(ordered[i].victimIndex), (deaths.get(team(ordered[i].victimIndex)) ?? 0) + 1);
      let deficit = 0;
      for (const [t, n] of deaths) deficit += t === win ? n : -n;
      if (deficit >= worst && deficit > 0) {
        worst = deficit;
        lowFrame = frame;
      }
    }
    if (worst >= COMEBACK_MIN) {
      const clips = ordered
        .filter((k) => k.frame > lowFrame && team(k.victimIndex) !== win)
        .map((k) => {
          const c = killingConversion(k);
          return c ? clipOfConversion(c, k) : [k.frame - NO_PUNISH_LEAD, k.frame + killTail(k)];
        });
      out.push(make("comeback", { by: [...result.winners], on: null, score: worst, facts: { deficit: worst, lowFrame, ending: result.ending }, clips }));
    }
  }

  return mergeSameMoment(out.filter(Boolean), last);
}

/**
 * The night's picks across the games read: the single best of each of the first four kinds and every comeback (at most
 * NIGHT_MAX picks, the comebacks ranked by stocks behind after the four), picks of one moment merged again, in play
 * order. A night card's key is its first part's, which can differ from the key of the game card it came from: match
 * them by the punish and kill keys, not the card's.
 *
 * @param {{ gameKey: string, gameIndex: number, highlights: any[] }[]} games
 * @returns {any[]} highlights as gameHighlights gives them, each with its game's gameKey and gameIndex
 */
export function nightHighlights(games) {
  const all = [];
  for (const g of games ?? []) for (const h of g.highlights ?? []) for (const p of partsOf(h)) all.push({ game: g, part: p });
  const rank = (kind) => (x, y) => ORDER[kind](x.part, y.part) || x.game.gameIndex - y.game.gameIndex || earlier(x.part, y.part);
  const picks = [];
  for (const kind of KINDS.slice(0, 4)) {
    const best = all.filter((x) => x.part.kinds[0] === kind).sort(rank(kind))[0];
    if (best) picks.push(best);
  }
  const comebacks = all.filter((x) => x.part.kinds[0] === "comeback").sort(rank("comeback"));
  picks.push(...comebacks.slice(0, Math.max(0, NIGHT_MAX - picks.length)));
  const out = [];
  for (const g of [...new Set(picks.map((x) => x.game))].sort((a, b) => a.gameIndex - b.gameIndex)) {
    // The parts' clips are clamped already, so the merge clamps to nothing more.
    const merged = mergeSameMoment(picks.filter((x) => x.game === g).map((x) => x.part), Infinity);
    for (const h of merged.sort((a, b) => a.clips[0][0] - b.clips[0][0])) out.push({ gameKey: g.gameKey, gameIndex: g.gameIndex, ...h });
  }
  return out;
}
