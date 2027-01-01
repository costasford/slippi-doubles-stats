import assert from "node:assert/strict";
import test from "node:test";
import { SlippiGame } from "@slippi/slippi-js/node";
import { Frames } from "@slippi/slippi-js";
import { statsFromReplay } from "../src/statsFromReplay.mjs";
import { gameTimeline } from "../src/timeline.mjs";
import { gameHighlights, nightHighlights, partsOf, FIRST_FRAME, FIRST_PLAYABLE, LEAD, KILL_TAIL, KILL_TAIL_UP, HIT_TAIL, TRADE_WINDOW } from "../src/highlights.mjs";

// The page's highlights (src/highlights.mjs, 1 Jan 2027): synthetic games first, one rule at a time, then the fixtures.
// A synthetic 2v2: players 0 and 1 on team 0, 2 and 3 on team 1.
const settings = { isTeams: true, players: [0, 1, 2, 3].map((i) => ({ playerIndex: i, teamId: i < 2 ? 0 : 1 })) };
const conv = ({ victim, start, end, opener = null, moves, didKill = false, startPercent = 0, endPercent }) => ({
  playerIndex: victim,
  openerIndex: opener,
  startFrame: start,
  endFrame: end,
  didKill,
  startPercent,
  endPercent,
  currentPercent: endPercent ?? 0,
  moves: moves.map(([playerIndex, hitCount, damage, frame]) => ({ playerIndex, hitCount, damage, frame })),
});
const hitsOf = (conversions) => conversions.flatMap((c) => c.moves.map((m) => ({ frame: m.frame, victimIndex: c.playerIndex, playerIndex: m.playerIndex, damage: m.damage })));
const ko = (frame, victimIndex, killerIndex, direction = "left") => ({ frame, victimIndex, killerIndex, direction });
/** One life each, from the countdown to the end, unless given. */
const timeline = (lastFrame, lives = {}) => ({ lastFrame, players: [0, 1, 2, 3].map((index) => ({ index, lives: lives[index] ?? [FIRST_FRAME, lastFrame, 0] })) });
const game = ({ conversions = [], knockouts = [], situations = null, result = { ending: "no-end", winners: [] } }) => ({
  conversions,
  knockouts,
  punishHits: hitsOf(conversions),
  outnumbered: situations ? { situations } : null,
  result,
});
const kinds = (hs) => hs.flatMap((h) => h.kinds);
const part = (hs, kind) => hs.flatMap(partsOf).find((p) => p.kinds[0] === kind);

test("the constants are slippi-js's frames", () => {
  assert.equal(FIRST_FRAME, Frames.FIRST);
  assert.equal(FIRST_PLAYABLE, Frames.FIRST_PLAYABLE);
});

test("each kind fires, the punishes' clips from LEAD before to the KO's tail or the last hit's", () => {
  // A team punish on P2 that kills, a bigger solo punish on P3 that does not, a 1v2 stock and a comeback.
  const team = conv({ victim: 2, start: 1000, end: 1300, opener: 0, moves: [[0, 2, 20, 1000], [1, 1, 15, 1100]], didKill: true, endPercent: 100 });
  const solo = conv({ victim: 3, start: 3000, end: 3600, opener: 1, moves: [[1, 5, 60, 3000], [1, 1, 10, 3200]], startPercent: 10, endPercent: 80 });
  const kill = conv({ victim: 3, start: 5000, end: 5100, opener: 0, moves: [[0, 1, 12, 5000]], didKill: true });
  const knockouts = [ko(400, 0, 2), ko(600, 1, 3), ko(1300, 2, 1), ko(5100, 3, 0), ko(7000, 2, 1), ko(7500, 3, 0)];
  const situations = [{ playerIndex: 0, startFrame: 4500, endFrame: 5100, frames: 600, damageDealt: 12, end: "took-stock" }];
  const lives = { 0: [FIRST_FRAME, 399, 1, 460, 8000, 0], 1: [FIRST_FRAME, 599, 1, 660, 8000, 0], 2: [FIRST_FRAME, 1299, 1, 1360, 6999, 1], 3: [FIRST_FRAME, 5099, 1, 5160, 7499, 1] };
  const frames = {};
  for (const f of [520, 720, 1420, 5220]) frames[f] = { players: { 0: { post: { actionStateId: 13 } }, 1: { post: { actionStateId: 13 } }, 2: { post: { actionStateId: 13 } }, 3: { post: { actionStateId: 13 } } } };
  const stats = game({ conversions: [team, solo, kill], knockouts, situations, result: { ending: "stocks", winners: [0, 1] } });
  const hs = gameHighlights(frames, settings, stats, timeline(8000, lives));
  assert.deepEqual(kinds(hs).sort(), ["biggest-punish", "comeback", "fastest-stock", "one-v-two", "team-punish"]);
  const big = part(hs, "biggest-punish");
  assert.equal(big.punish, "3:3000");
  assert.deepEqual(big.facts, { damage: 70, hits: 6, startPercent: 10, endPercent: 80, killed: false, killer: null, ko: null });
  assert.deepEqual(big.clips, [[3000 - LEAD, 3200 + HIT_TAIL]]);
  const tp = part(hs, "team-punish");
  assert.equal(tp.punish, "2:1000");
  assert.equal(tp.kill, "2:1300");
  assert.deepEqual(tp.by, [0, 1]);
  assert.deepEqual(tp.facts.partners, [{ player: 0, damage: 20 }, { player: 1, damage: 15 }]);
  assert.equal(tp.facts.finisher, 1);
  assert.deepEqual(tp.clips, [[1000 - LEAD, 1300 + KILL_TAIL]]);
  const one = part(hs, "one-v-two");
  assert.deepEqual([one.by, one.on, one.kill, one.punish, one.score], [[0], 3, "3:5100", "3:5000", 600]);
  // From the later of the 2v1's start and the killing punish's start less the cap, less 30.
  assert.deepEqual(one.clips, [[4500 - 30, 5100 + KILL_TAIL]]);
  const cb = part(hs, "comeback");
  // Team 0 lost two stocks by f600, then took four: the clips are team 1's KOs after the low point.
  assert.deepEqual([cb.score, cb.facts.lowFrame, cb.by], [2, 600, [0, 1]]);
  assert.deepEqual(cb.clips, [[910, 1360], [4910, 5160], [6760, 7060], [7260, 7560]]);
  for (const h of hs) for (const [a, b] of h.clips) assert.ok(Number.isInteger(a) && Number.isInteger(b) && a >= FIRST_FRAME && b <= 8000 && a < b);
});

test("a teammate KO and a self-destruct give no fastest stock and no 1v2 stock", () => {
  const knockouts = [ko(500, 2, 3), ko(900, 3, null)];
  const situations = [
    { playerIndex: 0, startFrame: 300, endFrame: 500, frames: 200, damageDealt: 0, end: "took-stock" },
    { playerIndex: 0, startFrame: 700, endFrame: 900, frames: 200, damageDealt: 0, end: "took-stock" },
  ];
  const hs = gameHighlights({}, settings, game({ knockouts, situations }), timeline(2000));
  assert.deepEqual(kinds(hs), []);
});

test("the biggest punish leaves out the victim's partner's friendly fire", () => {
  // On P1, opened by P2: P0 (P1's partner) hits her for 30 in the middle of it.
  const a = conv({ victim: 1, start: 100, end: 400, opener: 2, moves: [[2, 1, 20, 100], [0, 1, 30, 150], [3, 1, 10, 200]] });
  const b = conv({ victim: 0, start: 1000, end: 1200, opener: 3, moves: [[3, 3, 35, 1000]] });
  const hs = gameHighlights({}, settings, game({ conversions: [a, b] }), timeline(2000));
  const big = part(hs, "biggest-punish");
  assert.equal(big.punish, "0:1000");
  assert.equal(big.score, 35);
  // Alone, the punish on P1 counts its side's 30 and 2 hits, not 60 and 3.
  const alone = part(gameHighlights({}, settings, game({ conversions: [a] }), timeline(2000)), "biggest-punish");
  assert.deepEqual([alone.score, alone.facts.hits, alone.by], [30, 2, [2, 3]]);
});

test("a punish with no opener takes its first named attacker, as the page's punish list does", () => {
  const c = conv({ victim: 1, start: 100, end: 400, opener: null, moves: [[null, 1, 5, 100], [3, 2, 25, 150]] });
  const big = part(gameHighlights({}, settings, game({ conversions: [c] }), timeline(2000)), "biggest-punish");
  assert.deepEqual([big.by, big.score], [[3], 25]);
});

test("can act is FIRST_PLAYABLE on the first life and the first RebirthWait frame on a later one", () => {
  const frames = { 3100: { players: { 2: { post: { actionStateId: 12 } } } }, 3140: { players: { 2: { post: { actionStateId: 13 } } } } };
  const lives = { 1: [FIRST_FRAME, 1999, 1, 2060, 9000, 0], 2: [FIRST_FRAME, 2999, 1, 3090, 5999, 1] };
  const first = gameHighlights(frames, settings, game({ knockouts: [ko(2000, 1, 2)] }), timeline(9000, lives));
  assert.deepEqual([part(first, "fastest-stock").facts.canAct, part(first, "fastest-stock").score], [FIRST_PLAYABLE, 2039]);
  assert.deepEqual(part(first, "fastest-stock").clips, [[FIRST_PLAYABLE - 30, 2000 + KILL_TAIL]]);
  const later = gameHighlights(frames, settings, game({ knockouts: [ko(6000, 2, 0)] }), timeline(9000, lives));
  const fs = part(later, "fastest-stock");
  assert.deepEqual([fs.on, fs.facts.canAct, fs.score, fs.kill], [2, 3140, 2860, "2:6000"]);
  // With no RebirthWait frame, the life's start plus Rebirth's 60.
  const none = gameHighlights({}, settings, game({ knockouts: [ko(6000, 2, 0)] }), timeline(9000, lives));
  assert.equal(part(none, "fastest-stock").facts.canAct, 3150);
});

test("a partner's stock steal is no KO and leaves the deficit as it was", () => {
  const knockouts = [ko(500, 0, 2), ko(900, 1, 3), ko(2000, 2, 0), ko(3000, 3, 1), ko(4000, 2, 1), ko(5000, 3, 0)];
  const stats = game({ knockouts, situations: [], result: { ending: "stocks", winners: [0, 1] } });
  const plain = gameHighlights({}, settings, stats, timeline(6000));
  // P0 out at f500 comes back on a stock taken from P1 at f1500: a new life, no knockout.
  const stolen = gameHighlights({}, settings, stats, timeline(6000, { 0: [FIRST_FRAME, 499, 1, 1500, 6000, 0] }));
  assert.deepEqual(part(stolen, "comeback"), part(plain, "comeback"));
  assert.equal(part(plain, "comeback").score, 2);
});

test("a no-contest or a game with no end gives no comeback, nor a game outside two teams of two", () => {
  const knockouts = [ko(500, 0, 2), ko(900, 1, 3), ko(2000, 2, 0), ko(3000, 3, 1), ko(4000, 2, 1), ko(5000, 3, 0)];
  for (const result of [{ ending: "no-contest", winners: [] }, { ending: "no-end", winners: [] }, { ending: "unclear", winners: [] }]) {
    assert.equal(part(gameHighlights({}, settings, game({ knockouts, situations: [], result }), timeline(6000)), "comeback"), undefined);
  }
  const won = { ending: "stocks", winners: [0, 1] };
  assert.equal(part(gameHighlights({}, settings, game({ knockouts, situations: null, result: won }), timeline(6000)), "comeback"), undefined);
});

test("a time win ends the comeback's clips at its last KO, inventing none", () => {
  const knockouts = [ko(500, 0, 2), ko(900, 1, 3), ko(2000, 2, 0)];
  const hs = gameHighlights({}, settings, game({ knockouts, situations: [], result: { ending: "time", winners: [0, 1] } }), timeline(28800));
  const cb = part(hs, "comeback");
  assert.deepEqual(cb.clips, [[2000 - 240, 2000 + KILL_TAIL]]);
  assert.equal(cb.facts.ending, "time");
});

test("KOs on one frame, or within TRADE_WINDOW, count together: a trade is no deficit", () => {
  // Team 0 loses one, then a trade, then one more: 2 behind only if the trade is split.
  const knockouts = [ko(500, 0, 2), ko(900, 1, 3), ko(900, 2, 0), ko(2000, 3, 1), ko(3000, 2, 0)];
  const hs = gameHighlights({}, settings, game({ knockouts, situations: [], result: { ending: "stocks", winners: [0, 1] } }), timeline(6000));
  assert.equal(part(hs, "comeback"), undefined);
  // The trade's deaths 30 frames apart (the review of 1 Jan 2027 found two such comebacks in the census): still a trade.
  const apart = [ko(500, 0, 2), ko(900, 1, 3), ko(930, 2, 0), ko(2000, 3, 1), ko(3000, 2, 0)];
  const hs2 = gameHighlights({}, settings, game({ knockouts: apart, situations: [], result: { ending: "stocks", winners: [0, 1] } }), timeline(6000));
  assert.equal(part(hs2, "comeback"), undefined);
  // Beyond the window it is two behind for a while: a comeback.
  const real = [ko(500, 0, 2), ko(900, 1, 3), ko(900 + TRADE_WINDOW + 1, 2, 0), ko(2000, 3, 1), ko(3000, 2, 0)];
  const hs3 = gameHighlights({}, settings, game({ knockouts: real, situations: [], result: { ending: "stocks", winners: [0, 1] } }), timeline(6000));
  assert.equal(part(hs3, "comeback").score, 2);
});

test("a punish the game ended inside ends at its side's last hit plus HIT_TAIL", () => {
  const c = conv({ victim: 2, start: 5000, end: undefined, opener: 0, moves: [[0, 1, 10, 5000], [3, 1, 5, 5050], [0, 1, 10, 5100]] });
  const big = part(gameHighlights({}, settings, game({ conversions: [c] }), timeline(6000)), "biggest-punish");
  assert.deepEqual(big.clips, [[5000 - LEAD, 5100 + HIT_TAIL]]);
});

test("a star KO gets the longer tail", () => {
  const c = conv({ victim: 2, start: 1000, end: 1200, opener: 0, moves: [[0, 2, 40, 1000]], didKill: true });
  const big = part(gameHighlights({}, settings, game({ conversions: [c], knockouts: [ko(1200, 2, 0, "up")] }), timeline(6000)), "biggest-punish");
  assert.deepEqual(big.clips, [[1000 - LEAD, 1200 + KILL_TAIL_UP]]);
  assert.deepEqual([big.kill, big.facts.killed, big.facts.killer], ["2:1200", true, 0]);
});

test("a punish ended by a self-destruct or the victim's partner is no kill, and says which", () => {
  // The review of 1 Jan 2027: the first draft counted both as a kill, the partner as the killer and finisher.
  const c = conv({ victim: 2, start: 1000, end: 1200, opener: 0, moves: [[0, 2, 40, 1000]], didKill: true });
  const big = part(gameHighlights({}, settings, game({ conversions: [c], knockouts: [ko(1200, 2, null)] }), timeline(6000)), "biggest-punish");
  assert.deepEqual([big.facts.killed, big.facts.killer, big.facts.ko], [false, null, "self-destruct"]);
  const team = conv({ victim: 2, start: 1000, end: 1200, opener: 0, moves: [[0, 2, 30, 1000], [1, 1, 20, 1100]], didKill: true });
  const other = conv({ victim: 3, start: 3000, end: 3100, opener: 0, moves: [[0, 2, 30, 3000], [1, 1, 20, 3050]] });
  const hs = gameHighlights({}, settings, game({ conversions: [team, other], knockouts: [ko(1200, 2, 3)] }), timeline(6000));
  // Equal damage: the teammate KO no longer wins the tie as a kill, so the earlier punish wins on time alone.
  const tp = part(hs, "team-punish");
  assert.deepEqual([tp.punish, tp.facts.tookStock, tp.facts.finisher, tp.facts.ko], ["2:1000", false, null, "teammate"]);
  assert.deepEqual([part(hs, "biggest-punish").facts.killed, part(hs, "biggest-punish").facts.ko], [false, "teammate"]);
});

test("in singles a star KO's stock-count frame is read back to its death: the fastest stock and the tail", () => {
  // The review of 1 Jan 2027: in singles the KO frame is the frame the stock count falls, some 95-131 frames into a star
  // KO's death, so the first draft's join to a life failed for every star KO in D:/Slippi/2026-10's singles.
  const solo = { isTeams: false, players: [0, 1].map((i) => ({ playerIndex: i })) };
  const lives = { 0: [FIRST_FRAME, 1999, 1, 2180, 9000, 0], 1: [FIRST_FRAME, 9000, 0] };
  const t = { lastFrame: 9000, players: [0, 1].map((index) => ({ index, lives: lives[index] })) };
  const hs = gameHighlights({}, solo, game({ knockouts: [ko(2131, 0, 1, "up")] }), t);
  const fast = part(hs, "fastest-stock");
  assert.equal(fast.kill, "0:2131", "the kill key stays the KO's own frame");
  assert.equal(fast.score, 2000 - FIRST_PLAYABLE);
  assert.deepEqual(fast.clips, [[FIRST_PLAYABLE - 30, 2000 + KILL_TAIL_UP]]);
});

test("clips are integers clamped to the game's frames", () => {
  const c = conv({ victim: 2, start: -100, end: 990, opener: 0, moves: [[0, 1, 10, -100]], didKill: true });
  const big = part(gameHighlights({}, settings, game({ conversions: [c], knockouts: [ko(990, 2, 0)] }), timeline(1000)), "biggest-punish");
  assert.deepEqual(big.clips, [[FIRST_FRAME, 1000]]);
  const odd = conv({ victim: 2, start: 500.6, end: 700, opener: 0, moves: [[0, 1, 10, 600.2]] });
  assert.deepEqual(part(gameHighlights({}, settings, game({ conversions: [odd] }), timeline(1000)), "biggest-punish").clips, [[411, 660]]);
});

test("highlights of one moment merge, their kinds joined in order, the first giving the rest", () => {
  // One killing team punish on P2 that is also the fastest stock.
  const c = conv({ victim: 2, start: 100, end: 400, opener: 1, moves: [[1, 1, 10, 100], [0, 1, 50, 300]], didKill: true });
  const hs = gameHighlights({}, settings, game({ conversions: [c], knockouts: [ko(400, 2, 0)] }), timeline(6000));
  assert.equal(hs.length, 1);
  assert.deepEqual(hs[0].kinds, ["biggest-punish", "fastest-stock", "team-punish"]);
  assert.equal(hs[0].key, "biggest-punish:10");
  assert.deepEqual(hs[0].clips, [[-69, 460]]);
  assert.deepEqual(hs[0].parts.map((p) => p.kinds[0]), hs[0].kinds);
  assert.equal(hs[0].facts, hs[0].parts[0].facts);
  // Two moments whose clips overlap stay apart (the review of 1 Jan 2027: merging by overlap joined 42 of 115 cards of
  // different kills): a non-killing punish on P3 and a 1v2 KO on P3 just after it.
  const big = conv({ victim: 3, start: 1000, end: 1200, opener: 0, moves: [[0, 3, 60, 1000]] });
  const situations = [{ playerIndex: 1, startFrame: 1300, endFrame: 1450, frames: 150, damageDealt: 10, end: "took-stock" }];
  const apart = gameHighlights({}, settings, game({ conversions: [big], knockouts: [ko(1450, 3, 1)], situations }), timeline(6000));
  assert.deepEqual(apart.map((h) => h.kinds.join("+")).sort(), ["biggest-punish", "fastest-stock+one-v-two"]);
});

test("the night takes each kind's best across games and every comeback, merged per game, in play order", () => {
  const h = (kind, score, clip, facts = {}) => ({ key: `${kind}:${clip[0]}`, kinds: [kind], by: [0], on: 2, punish: null, kill: null, score, facts, clips: [clip] });
  const games = [
    { gameKey: "a", gameIndex: 0, highlights: [h("biggest-punish", 50, [100, 300], { killed: false }), h("fastest-stock", 900, [1000, 1500])] },
    { gameKey: "b", gameIndex: 1, highlights: [h("biggest-punish", 80, [100, 300], { killed: false }), h("fastest-stock", 600, [200, 400]), h("comeback", 2, [5000, 5200])] },
    { gameKey: "c", gameIndex: 2, highlights: [h("team-punish", 30, [10, 50], { tookStock: false }), h("team-punish", 20, [70, 90], { tookStock: true }), h("comeback", 3, [8000, 8100])] },
  ];
  const night = nightHighlights(games);
  assert.deepEqual(
    night.map((x) => [x.gameKey, x.kinds.join("+")]),
    [["b", "biggest-punish"], ["b", "fastest-stock"], ["b", "comeback"], ["c", "team-punish"], ["c", "comeback"]],
  );
  // The team punish that took the stock outranks the bigger one that did not.
  assert.equal(night[3].score, 20);
  assert.deepEqual(nightHighlights([]), []);
  // Ten games with a comeback each and one biggest punish: the punish and the seven deepest comebacks, in play order.
  const many = Array.from({ length: 10 }, (_, i) => ({ gameKey: `g${i}`, gameIndex: i, highlights: [h("comeback", 2 + (i % 3), [100, 200])] }));
  many[4].highlights.push(h("biggest-punish", 40, [500, 600], { killed: false }));
  const capped = nightHighlights(many);
  assert.equal(capped.length, 8);
  // Deficits 4 in games 2, 5 and 8, 3 in 1, 4 and 7, and of the 2s the earliest game's, 0.
  assert.deepEqual(capped.map((x) => [x.gameIndex, x.kinds[0]]), [[0, "comeback"], [1, "comeback"], [2, "comeback"], [4, "comeback"], [4, "biggest-punish"], [5, "comeback"], [7, "comeback"], [8, "comeback"]]);
});

// The fixtures: the samples the page offers and the CLI's doubles game. Pinned by running at the constants above,
// 1 Jan 2027, checked against .cache/debug/highlights/samples.txt where that scratch read gives the same figure.
const FIXTURES = ["slp/doubles.slp", "web/public/samples/Game_20261019T190110.slp", "web/public/samples/Game_20261019T190533.slp", "web/public/samples/Game_20261019T193213.slp"];
const readOnce = new Map();
const read = (file) => {
  if (readOnce.has(file)) return readOnce.get(file);
  const { game: g, settings: s, stats } = statsFromReplay(file, SlippiGame);
  const frames = g.getFrames();
  const t = gameTimeline(frames, s, stats);
  const out = { s, stats, t, hs: gameHighlights(frames, s, stats, t) };
  readOnce.set(file, out);
  return out;
};

test("the fixtures' highlights keep their invariants", () => {
  for (const file of FIXTURES) {
    const { s, stats, t, hs } = read(file);
    const team = new Map(s.players.map((p) => [p.playerIndex, p.teamId]));
    const punishKeys = new Set(stats.conversions.map((c) => `${c.playerIndex}:${c.startFrame}`));
    const killKeys = new Set(stats.knockouts.map((k) => `${k.victimIndex}:${k.frame}`));
    for (const p of hs.flatMap(partsOf)) {
      if (p.punish) assert.ok(punishKeys.has(p.punish), `${file}: punish ${p.punish}`);
      if (p.kill) assert.ok(killKeys.has(p.kill), `${file}: kill ${p.kill}`);
      for (const [a, b] of p.clips) assert.ok(Number.isInteger(a) && Number.isInteger(b) && a >= FIRST_FRAME && b <= t.lastFrame && a < b, `${file}: clip ${a}-${b}`);
      if (p.kinds[0] === "fastest-stock" || p.kinds[0] === "one-v-two") {
        const k = stats.knockouts.find((x) => `${x.victimIndex}:${x.frame}` === p.kill);
        assert.ok(k.killerIndex != null && team.get(k.killerIndex) !== team.get(k.victimIndex), `${file}: ${p.kinds[0]} by an opponent`);
      }
      if (p.kinds[0] === "comeback") assert.ok(stats.result.winners.length && ["stocks", "time"].includes(stats.result.ending));
    }
  }
});

test("the samples' picks", () => {
  const pick = (hs, kind) => {
    const p = part(hs, kind);
    return p && { punish: p.punish, kill: p.kill, by: p.by, on: p.on, score: p.score, clips: p.clips };
  };
  const a = read("web/public/samples/Game_20261019T190110.slp").hs;
  // 82.53 from P0's 52.12 and P2's 30.41 in 7 hits; P3's 11.16 on his own partner is left out (and his one hit with it).
  assert.deepEqual(pick(a, "biggest-punish"), { punish: "1:4285", kill: null, by: [0, 2], on: 1, score: 82.53, clips: [[4195, 5286]] });
  assert.equal(part(a, "biggest-punish").facts.hits, 7);
  assert.deepEqual(pick(a, "team-punish"), { punish: "3:7529", kill: "3:7974", by: [0, 2], on: 3, score: 38.93, clips: [[7439, 8034]] });
  assert.equal(part(a, "team-punish").facts.finisher, 0);
  assert.deepEqual(pick(a, "fastest-stock"), { punish: "1:12486", kill: "1:12560", by: [0], on: 1, score: 2055, clips: [[10475, 12740]] });
  // The 1v2 stock is P3's at f13898; the took-stock ending at f12564 was P0's teammate KO and gives none.
  assert.deepEqual(pick(a, "one-v-two"), { punish: "0:13665", kill: "0:13898", by: [3], on: 0, score: 1098, clips: [[13035, 13958]] });
  assert.equal(part(a, "comeback"), undefined);
  assert.equal(a.length, 4);

  const b = read("web/public/samples/Game_20261019T190533.slp").hs;
  assert.deepEqual(pick(b, "biggest-punish"), { punish: "2:2000", kill: null, by: [3, 0], on: 2, score: 98.9, clips: [[1910, 2695]] });
  // The fastest stock, from -39 to the f447 KO, is the team punish too: one card.
  const fast = b.find((h) => h.kinds.includes("fastest-stock"));
  assert.deepEqual(fast.kinds, ["fastest-stock", "team-punish"]);
  assert.deepEqual([fast.kill, fast.score, fast.clips], ["0:447", 486, [[-69, 507]]]);
  assert.deepEqual(pick(b, "one-v-two"), { punish: "2:9971", kill: "2:10057", by: [3], on: 2, score: 378, clips: [[9649, 10117]] });
  assert.equal(b.length, 3);

  const c = read("web/public/samples/Game_20261019T193213.slp").hs;
  assert.deepEqual(pick(c, "biggest-punish"), { punish: "3:12922", kill: "3:13721", by: [2], on: 3, score: 78.46, clips: [[12832, 13721]] });
  // The fastest stock and the team punish on the same KO are one card; the 1v2 stock 300 frames later is its own
  // (the first draft's overlap merge joined all three).
  assert.deepEqual(c.map((h) => h.kinds.join("+")), ["biggest-punish", "fastest-stock+team-punish", "one-v-two"]);
  assert.deepEqual(c.find((h) => h.kinds.length > 1).clips, [[10486, 12243]]);

  const d = read("slp/doubles.slp").hs;
  assert.deepEqual(d.map((h) => [h.key, h.kinds.join("+")]), [
    ["biggest-punish:827", "biggest-punish"],
    ["fastest-stock:7812", "fastest-stock"],
    ["team-punish:5314", "team-punish"],
    ["one-v-two:8147", "one-v-two"],
  ]);
});
