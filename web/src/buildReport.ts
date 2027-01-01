// Turns one game's computeDoublesStats output into the page's GameReport (./report.ts). Runs in the
// worker, beside slippi-js, so that names, clock times and joins are done once and the page bundle
// carries no stats code. Every stat is src/'s; this only selects, joins by player and labels.
import { characters, moves, stages, frameToGameTimer, TimerType } from "@slippi/slippi-js";
import moveIdData from "@sds/data/move-ids.json";
import type { Direction, GameReport, GameResult, HitMatrix, Kill, Outnumbered, Player, PlayerStats, Punish, PunishMove, Provenance, Ratio, Teamwork } from "./report";
import { itemName } from "./lib/itemNames";

// The parts of slippi-js's and src/'s shapes read here. src/ is plain JS, so these are written out
// rather than inferred; each is checked against a real game's output (.cache/debug/web/, 7 Nov 2026).
interface RawRatio {
  count: number;
  total: number;
  ratio?: number | null;
}
interface RawPlayer {
  playerIndex: number;
  port: number;
  characterId: number | null;
  characterColor: number | null;
  teamId: number | null;
  nametag: string;
  displayName: string;
  connectCode: string;
}
interface RawSettings {
  isTeams: boolean | null;
  stageId: number | null;
  timerType?: TimerType;
  startingTimerSeconds?: number;
  players: RawPlayer[];
}
interface RawMetadata {
  startAt?: string;
  players?: Record<string, { names?: { netplay?: string; code?: string } }>;
}
interface RawMove {
  playerIndex: number | null;
  /** The frame the entry's first hit landed on. */
  frame?: number;
  moveId: number | null;
  /** What hit, where the entry names no move (src/doublesKnockouts.mjs, entryLabelOf); absent where there is none. */
  moveLabel?: Kill["moveLabel"];
  hitCount: number;
  damage: number;
}
interface RawConversion {
  playerIndex: number;
  openerIndex: number | null;
  startFrame: number;
  endFrame?: number | null;
  startPercent: number;
  currentPercent: number;
  endPercent?: number | null;
  moves: RawMove[];
  didKill: boolean;
  killedBy: number | null;
  openingType: "neutral-win" | "counter-attack" | "trade";
  tradedWith?: { playerIndex: number; startFrame: number };
}
interface RawKnockout {
  frame: number;
  victimIndex: number;
  killerIndex: number | null;
  direction?: Direction;
  percent?: number;
  moveId: number | null;
  killMoveFrame: number | null;
  moveLabel?: Kill["moveLabel"];
}
interface RawOverall {
  playerIndex: number;
  conversionCount: number;
  totalDamage: number;
  flinchlessDamage: number;
  killCount: number;
  koCount: number;
  successfulConversions: RawRatio;
  openingsPerKill: RawRatio;
  damagePerOpening: RawRatio;
  neutralWinRatio: RawRatio;
  counterHitRatio: RawRatio;
  beneficialTradeRatio: RawRatio;
  inputsPerMinute: RawRatio;
  digitalInputsPerMinute: RawRatio;
}
interface RawActions {
  playerIndex: number;
  wavedashCount: number;
  wavelandCount: number;
  airDodgeCount: number;
  dashDanceCount: number;
  spotDodgeCount: number;
  ledgegrabCount: number;
  rollCount: number;
  tauntCount: number;
  lCancelCount: { success: number; fail: number };
  grabCount: { success: number; fail: number };
  groundTechCount: { in: number; away: number; neutral: number; fail: number };
  wallTechCount: { success: number; fail: number };
  edgeCancelCount: { success: number; slow: number };
  throwCount: { up: number; forward: number; back: number; down: number };
  attackCount: Record<string, number>;
}
export interface RawStats {
  playableFrameCount: number;
  gameComplete: boolean;
  conversions: RawConversion[];
  knockouts: RawKnockout[];
  overall: RawOverall[];
  actionCounts: RawActions[];
  resolution: { resolvedHitCount: number; unresolvedHitCount: number; magnifyingGlass?: { damage: number; ticks: number }; provenance?: Provenance };
  result: GameResult;
  scope: { code: string; note: string }[];
  hitMatrix?: HitMatrix;
  teamwork?: Teamwork | null;
  outnumbered?: Outnumbered | null;
}

const UNKNOWN_MOVE = moves.UnknownMove.id;

// Melee's move ids by the decomp's names (src/data/move-ids.json), for the ids slippi-js does not name:
// Kirby's copied specials, a Donkey Kong's cargo throws, item swings and shots.
const decompMoveNames = new Map<number, string>(
  Object.entries(moveIdData.moveIds as Record<string, number>).map(([name, id]) => [
    id,
    name
      .replace(/^FtMoveId_/, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/_/g, " "),
  ]),
);

function moveName(id: number | null, short: boolean): string {
  if (id == null) return "?";
  const info = moves.getMoveInfo(id);
  if (info.id !== UNKNOWN_MOVE) return short ? info.shortName : info.name;
  return decompMoveNames.get(id) ?? `move ${id}`;
}

const ratio = (r: RawRatio | undefined): Ratio => ({ count: r?.count ?? 0, total: r?.total ?? 0, ratio: r?.ratio ?? null });

/** "07:43.49" -> "7:43". */
function shortClock(exact: string): string {
  const m = /^(\d+):(\d{2})/.exec(exact);
  return m ? `${Number(m[1])}:${m[2]}` : exact;
}

function elapsed(frame: number): string {
  const seconds = Math.max(0, Math.floor(frame / 60));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The in-game clock: frame 0 is when the game's timer starts; before it the timer stands still. */
export function clockOf(settings: Pick<RawSettings, "timerType" | "startingTimerSeconds">): (frame: number) => string {
  return (frame: number): string => {
    if (settings.timerType == null || settings.timerType === TimerType.NONE) return elapsed(frame);
    const exact = frameToGameTimer(Math.max(0, frame), { timerType: settings.timerType, startingTimerSeconds: settings.startingTimerSeconds });
    return exact === "Infinite" || exact === "Unknown" ? elapsed(frame) : shortClock(exact);
  };
}

/**
 * The clock at each highlight clip's start, keyed by frame, for the page's highlight cards: every clip of every part, so
 * that a night's merged card (src/highlights.mjs, nightHighlights), whose clips start where one of its parts' does,
 * finds its clock here too.
 */
export function highlightClocks(highlights: GameReport["highlights"], clock: (frame: number) => string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of highlights ?? []) for (const p of [h, ...(h.parts ?? [])]) for (const [from] of p.clips) out[from] = clock(from);
  return out;
}

export function buildReport(fileName: string, settings: RawSettings, metadata: RawMetadata | null, stats: RawStats, lCancelRecorded: boolean, computeMs: number): GameReport {
  const isTeams = !!settings.isTeams;
  const clock = clockOf(settings);

  const players: Player[] = settings.players.map((p) => {
    const names = metadata?.players?.[String(p.playerIndex)]?.names;
    const id = p.characterId ?? -1;
    return {
      index: p.playerIndex,
      port: p.port,
      character: characters.getCharacterName(id),
      characterShort: characters.getCharacterShortName(id),
      costume: p.characterColor != null && id >= 0 ? characters.getCharacterColorName(id, p.characterColor) : null,
      teamId: isTeams ? p.teamId : null,
      name: p.displayName || names?.netplay || p.nametag || `Port ${p.port}`,
      code: p.connectCode || names?.code || "",
    };
  });
  const teamOf = new Map(players.map((p) => [p.index, p.teamId]));
  const sameTeam = (a: number | null, b: number | null) => isTeams && a != null && b != null && teamOf.get(a) != null && teamOf.get(a) === teamOf.get(b);

  const actionsBy = new Map(stats.actionCounts.map((a) => [a.playerIndex, a]));
  const statsRows: PlayerStats[] = stats.overall.map((o) => {
    const a = actionsBy.get(o.playerIndex);
    return {
      index: o.playerIndex,
      kos: o.koCount,
      punishKills: o.killCount,
      totalDamage: o.totalDamage,
      flinchlessDamage: o.flinchlessDamage,
      openings: o.conversionCount,
      openingConversion: ratio(o.successfulConversions),
      openingsPerKill: ratio(o.openingsPerKill),
      damagePerOpening: ratio(o.damagePerOpening),
      neutralWins: ratio(o.neutralWinRatio),
      counterHits: ratio(o.counterHitRatio),
      beneficialTrades: ratio(o.beneficialTradeRatio),
      inputsPerMinute: ratio(o.inputsPerMinute),
      digitalInputsPerMinute: ratio(o.digitalInputsPerMinute),
      lCancel: a?.lCancelCount ?? { success: 0, fail: 0 },
      grabs: a?.grabCount ?? { success: 0, fail: 0 },
      techs: a?.groundTechCount ?? { in: 0, away: 0, neutral: 0, fail: 0 },
      wallTechs: a?.wallTechCount ?? { success: 0, fail: 0 },
      edgeCancels: a?.edgeCancelCount ?? { success: 0, slow: 0 },
      throws: a?.throwCount ?? { up: 0, forward: 0, back: 0, down: 0 },
      rolls: a?.rollCount ?? 0,
      airDodges: a?.airDodgeCount ?? 0,
      spotDodges: a?.spotDodgeCount ?? 0,
      wavedashes: a?.wavedashCount ?? 0,
      wavelands: a?.wavelandCount ?? 0,
      dashDances: a?.dashDanceCount ?? 0,
      ledgegrabs: a?.ledgegrabCount ?? 0,
      taunts: a?.tauntCount ?? 0,
      attacks: a?.attackCount ?? {},
    };
  });

  // src/'s label for a hit that names no move (landingLabelOf: a KO's moveLabel, and since 19 Nov 2026 a punish
  // entry's): an item by its kind, a release from a grab, a powershield's reflection; and since 22 Nov 2026, at the
  // owner's word, a Donkey Kong's carry's mash-out as "DKCMO" with a tooltip ("lets called it DKCMO and have a tooltip
  // when it hovers"), a Luigi's taunt and a Ness's lingering slot, the yo-yo glitch (an aerial grapple or hookshot comes
  // as its article, an item: itemNames.ts).
  const LABEL_NAMES: Record<string, string> = {
    powershield: "Powershield",
    "grab-release": "Grab release",
    "dk-carry-mash-out": "DKCMO",
    taunt: "Taunt",
    "yoyo-glitch": "Yo-yo glitch",
  };
  const LABEL_TIPS: Record<string, string> = {
    "dk-carry-mash-out":
      "DK carry mash-out: the fighter on Donkey Kong's shoulders mashed free of his Kong Karry, and the game credits the 10% they take breaking out to him.",
    "yoyo-glitch": "The yo-yo glitch: a hitbox Ness's yo-yo left live, carrying an earlier move's damage into a move that has none.",
  };
  const labelName = (label: Kill["moveLabel"] | undefined): string | null =>
    !label ? null : label.kind === "item" ? itemName(label.itemType) : (LABEL_NAMES[label.kind] ?? null);
  const labelTip = (label: Kill["moveLabel"] | undefined): string | null => (label ? (LABEL_TIPS[label.kind] ?? null) : null);
  const punishKey = (victim: number, startFrame: number) => `${victim}:${startFrame}`;
  const punishes: Punish[] = stats.conversions
    .map((c): Punish => {
      const shownOpener = c.openerIndex ?? c.moves.find((m) => m.playerIndex != null)?.playerIndex ?? null;
      const contribution = new Map<number | null, number>();
      for (const m of c.moves) contribution.set(m.playerIndex, (contribution.get(m.playerIndex) ?? 0) + m.damage);
      // An entry that names no move shows what hit, where src/ labels it (entryLabelOf), as a KO does.
      const punishMoves: PunishMove[] = c.moves.map((m) => ({
        player: m.playerIndex,
        moveId: m.moveId ?? null,
        moveLabel: m.moveLabel ?? null,
        move: labelName(m.moveLabel) ?? moveName(m.moveId, true),
        moveFull: labelName(m.moveLabel) ?? moveName(m.moveId, false),
        moveTip: labelName(m.moveLabel) ? labelTip(m.moveLabel) : null,
        hits: m.hitCount,
        damage: m.damage,
      }));
      return {
        key: punishKey(c.playerIndex, c.startFrame),
        victim: c.playerIndex,
        opener: c.openerIndex,
        firstAttacker: shownOpener,
        startFrame: c.startFrame,
        startClock: clock(c.startFrame),
        endClock: c.endFrame != null ? clock(c.endFrame) : null,
        endFrame: c.endFrame ?? null,
        startPercent: c.startPercent,
        endPercent: c.endPercent ?? c.currentPercent,
        moves: punishMoves,
        contribution: [...contribution].map(([player, damage]) => ({ player, damage })).sort((x, y) => y.damage - x.damage),
        openingType: c.openingType,
        tradedWith: c.tradedWith ? punishKey(c.tradedWith.playerIndex, c.tradedWith.startFrame) : null,
        didKill: c.didKill,
        killedBy: c.didKill ? c.killedBy : null,
        side: shownOpener == null ? null : isTeams ? (teamOf.get(shownOpener) ?? null) : shownOpener,
        friendly: sameTeam(shownOpener, c.playerIndex),
      };
    })
    .sort((x, y) => x.startFrame - y.startFrame || x.victim - y.victim);

  const killingPunish = new Map<string, string>();
  for (const c of stats.conversions) if (c.didKill && c.endFrame != null) killingPunish.set(`${c.playerIndex}:${c.endFrame}`, punishKey(c.playerIndex, c.startFrame));

  // The killing hit's own entry in its punish -- the killer's, its first hit on the KO's move frame, found wherever it
  // sits (a glass tick after it is an entry of nobody's) -- shows the KO's move or label, so that the punish and the
  // kills table say the same of one hit. Since 9 Nov 2026 a doubles entry reads the landing's move as the KO does
  // (src/doublesKnockouts.mjs, entryMoveOf over landingMoveOf, read on the entry's first frame, as killMoveOf is on the
  // KO's move frame), so an entry the killing hit opened already shows the KO's move. The join still sets the KO's label
  // where the KO names no move and the entry's id is 1 (an item's, a grab release's), and the KO's move where a switch
  // sets the two readings apart (SDS_NO_PUNISH_MOVE_BOOKED=1 reads the killer's lastAttackLanded as it stands). *Since
  // 19 Nov 2026 the entry carries the same label itself (entryLabelOf, the KO's own reading), so the join changes
  // nothing with the switches unset; it is kept for the switches.*
  for (const k of stats.knockouts) {
    if (k.killerIndex == null || k.killMoveFrame == null || (k.moveId == null && !k.moveLabel)) continue;
    const key = killingPunish.get(`${k.victimIndex}:${k.frame}`);
    const punish = key ? punishes.find((p) => p.key === key) : undefined;
    const rawMoves = key ? (stats.conversions.find((c) => punishKey(c.playerIndex, c.startFrame) === key)?.moves ?? []) : [];
    const at = rawMoves.findIndex((m) => m.playerIndex === k.killerIndex && m.frame === k.killMoveFrame);
    const raw = at >= 0 ? rawMoves[at] : undefined;
    const last = at >= 0 ? punish?.moves[at] : undefined;
    if (!last || !raw || raw.moveId === k.moveId) continue;
    last.move = k.moveId != null ? moveName(k.moveId, true) : (labelName(k.moveLabel) ?? last.move);
    last.moveFull = k.moveId != null ? moveName(k.moveId, false) : (labelName(k.moveLabel) ?? last.moveFull);
    last.moveTip = k.moveId != null ? null : labelName(k.moveLabel) ? labelTip(k.moveLabel) : last.moveTip;
  }

  const kills: Kill[] = stats.knockouts.map((k) => ({
    key: `${k.victimIndex}:${k.frame}`,
    frame: k.frame,
    clock: clock(k.frame),
    victim: k.victimIndex,
    killer: k.killerIndex,
    teammate: sameTeam(k.killerIndex, k.victimIndex),
    moveId: k.moveId ?? null,
    move: k.moveId != null ? moveName(k.moveId, false) : labelName(k.moveLabel),
    moveLabel: k.moveLabel ?? null,
    moveTip: k.moveId == null && labelName(k.moveLabel) ? labelTip(k.moveLabel) : null,
    moveNote: k.killerIndex == null || k.moveId != null || k.moveLabel ? null : k.killMoveFrame == null ? "no-hit" : "unnamed",
    direction: k.direction ?? null,
    percent: k.percent ?? null,
    punishKey: killingPunish.get(`${k.victimIndex}:${k.frame}`) ?? null,
  }));

  return {
    fileName,
    stage: stages.getStageName(settings.stageId ?? -1),
    startAt: metadata?.startAt ?? null,
    duration: elapsed(stats.playableFrameCount),
    gameComplete: stats.gameComplete,
    isTeams,
    players,
    stats: statsRows,
    kills,
    punishes,
    lCancelRecorded,
    result: stats.result,
    scope: stats.scope ?? [],
    hitMatrix: stats.hitMatrix ?? { cells: [], glass: [] },
    teamwork: stats.teamwork ?? null,
    outnumbered: stats.outnumbered ?? null,
    attribution: {
      resolved: stats.resolution.resolvedHitCount,
      open: stats.resolution.unresolvedHitCount,
      glassDamage: stats.resolution.magnifyingGlass?.damage ?? 0,
      glassTicks: stats.resolution.magnifyingGlass?.ticks ?? 0,
      provenance: stats.resolution.provenance ?? null,
    },
    computeMs,
  };
}
