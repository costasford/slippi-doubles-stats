// The shape the analysis worker hands the page: one game's stats, display-ready and small, built
// from src/computeDoublesStats.mjs's output by ./buildReport.ts. The page reads nothing else, so
// what src/ computes and what the page shows meet here.

export type Direction = "up" | "down" | "left" | "right";

/** A ratio as src/ gives it: count over total, the ratio null where total is 0. */
export interface Ratio {
  count: number;
  total: number;
  ratio: number | null;
}

export interface Player {
  /** playerIndex: the port, counted from 0. Every other index in a report is one of these. */
  index: number;
  port: number;
  character: string;
  characterShort: string;
  costume: string | null;
  /** Null outside a teams game. Melee's teams: 0 red, 1 blue, 2 green. */
  teamId: number | null;
  /** Display name, else netplay name, else nametag, else "Port n". */
  name: string;
  /** Connect code, or "" where the replay has none. */
  code: string;
  /** Marked "this is me" by the visitor (web/src/lib/me.ts); set by the page, never by src/. */
  isMe?: boolean;
}

export interface PlayerStats {
  index: number;
  /** KOs the game credits this player with (src/doublesKnockouts.mjs), opponents only. */
  kos: number;
  /** KOs that ended a punish this player finished: Slippi Launcher's "Kills", Openings / Kill's divisor. */
  punishKills: number;
  totalDamage: number;
  /** The part of totalDamage dealt by hits that put nobody in hitstun, and so sit in no punish. */
  flinchlessDamage: number;
  openings: number;
  openingConversion: Ratio;
  openingsPerKill: Ratio;
  damagePerOpening: Ratio;
  neutralWins: Ratio;
  counterHits: Ratio;
  beneficialTrades: Ratio;
  inputsPerMinute: Ratio;
  digitalInputsPerMinute: Ratio;
  lCancel: { success: number; fail: number };
  grabs: { success: number; fail: number };
  techs: { in: number; away: number; neutral: number; fail: number };
  wallTechs: { success: number; fail: number };
  edgeCancels: { success: number; slow: number };
  throws: { up: number; forward: number; back: number; down: number };
  rolls: number;
  airDodges: number;
  spotDodges: number;
  wavedashes: number;
  wavelands: number;
  dashDances: number;
  ledgegrabs: number;
  taunts: number;
  attacks: Record<string, number>;
}

export interface Kill {
  key: string;
  frame: number;
  /** The in-game clock at the KO, as the game's timer showed it. */
  clock: string;
  victim: number;
  /** Null for a self-destruct. */
  killer: number | null;
  /** The killer is on the victim's own team. Such KOs count in nobody's Kills. */
  teammate: boolean;
  /** src/'s move id, as computeKnockouts names it; null where it names none. The page shows `move`; the build check compares this. */
  moveId: number | null;
  /** The move's name; where src/ names no move, its label's (an item's name, "Grab release", "Powershield"), or null. */
  move: string | null;
  /** src/'s label for a killing hit that names no move, as computeKnockouts gives it; the build check compares this. */
  moveLabel: MoveLabel | null;
  /** What a label's short name means, shown on hover where it needs saying ("DKCMO"); null otherwise. */
  moveTip: string | null;
  /**
   * Why there is no move where there is a killer. In doubles: "no-hit" -- nothing that damaged the victim this stock can
   * be tied to the killer: nothing did, or the last thing that did was somebody else's; "unnamed" -- the last hit was
   * somebody else's, or the killer's last attack names no move and ~~no item of his, grab release nor powershield's
   * reflection could be read for it~~ nothing that hit could be read for it: no item of his, grab release,
   * powershield's reflection, carry mash-out, taunt or yo-yo glitch (22 Nov 2026). In singles, where neither reading runs: "no-hit" -- no hit or grab that left the victim damaged or held in the
   * five seconds before, and the stock's last hit was none or caused no hitstun; "unnamed" -- the last hit was somebody
   * else's, or the killer's last attack names no move.
   */
  moveNote: "no-hit" | "unnamed" | null;
  direction: Direction | null;
  percent: number | null;
  /** The punish this KO ended, if one did. */
  punishKey: string | null;
}

/**
 * What hit where src/ names no move (src/doublesKnockouts.mjs, landingLabelOf): an item by its kind, a release from a
 * grab, a powershield's reflection (the reflected item's kind beside it); and since 22 Nov 2026 a Donkey Kong's carry's
 * mash-out, a Luigi's taunt and a Ness's lingering slot (the yo-yo glitch) -- an aerial grapple or hookshot is labelled
 * as its article, an item.
 */
export type MoveLabel =
  | { kind: "item"; itemType: number }
  | { kind: "grab-release" }
  | { kind: "powershield"; itemType: number }
  | { kind: "dk-carry-mash-out" }
  | { kind: "taunt" }
  | { kind: "yoyo-glitch" };

export interface PunishMove {
  player: number | null;
  /** src/'s move id for the entry, and its label where it names no move; the page shows `move`, the build check compares these. */
  moveId: number | null;
  moveLabel: MoveLabel | null;
  move: string;
  moveFull: string;
  /** What the label's short name means, for the chip's hover; null where it needs no saying. */
  moveTip: string | null;
  hits: number;
  damage: number;
}

export interface Punish {
  key: string;
  victim: number;
  /** Who opened it: the first attacker the attribution names. */
  opener: number | null;
  /** Where no opener is named, the first player with a move in it. */
  firstAttacker: number | null;
  startFrame: number;
  startClock: string;
  /** Null where the game ended mid-punish. */
  endClock: string | null;
  /** The frame it ended on; null where the game ended mid-punish. */
  endFrame: number | null;
  startPercent: number;
  endPercent: number;
  moves: PunishMove[];
  /** Each attacker's damage inside the punish, largest first; null is damage no attacker was found for. */
  contribution: { player: number | null; damage: number }[];
  openingType: "neutral-win" | "counter-attack" | "trade";
  tradedWith: string | null;
  didKill: boolean;
  killedBy: number | null;
  /** The attacking side: a team id in a teams game, else the opener's index; null where unknown. */
  side: number | null;
  /** Opened on the opener's own teammate. */
  friendly: boolean;
}

/**
 * src/gameResult.mjs's result: "stocks", won by the one side left with stocks; "time", the side the game placed first,
 * where it says; "no-contest", ended with L+R+A+Start (by `lrasBy`, where the replay says); "no-end", the replay stops
 * before the game did; "unclear", none of these. `winners` holds player indices, empty where nobody won.
 */
export interface GameResult {
  ending: "stocks" | "time" | "no-contest" | "no-end" | "unclear";
  winners: number[];
  /** Each player's stocks left, Melee's own count off their last frame; null where never posted. */
  stocksLeft: { playerIndex: number; stocks: number | null }[];
  lrasBy: number | null;
}

/** src/timeline.mjs's gameTimeline: flat arrays, kept small. */
export interface Timeline {
  firstFrame: number;
  lastFrame: number;
  /** points: [frame, percent, stocks, ...], one triple where a player's percent or stocks change; null with no post. */
  /** points: [frame, percent, stocks, ...]; lives: [start, end, died, ...], each stretch in play (src/timeline.mjs). */
  players: { index: number; points: (number | null)[]; lives: number[] }[];
  /** [frame, victim, attacker, damage, ...] in frame order; attacker null where nobody is named. */
  hits: (number | null)[];
}

/** The five kinds src/highlights.mjs picks, in the order a merged highlight lists them (its KINDS). */
export type HighlightKind = "biggest-punish" | "fastest-stock" | "team-punish" | "one-v-two" | "comeback";

/**
 * What a highlight's card says, as src/highlights.mjs gives it per kind (numbers and player indices only):
 * biggest-punish and team-punish: damage, hits; biggest-punish also startPercent, endPercent, killed, killer;
 * team-punish partners, tookStock, finisher; both ko, who ended the stock where the punish did ("opponent", "teammate"
 * -- the victim's own partner --, "self-destruct", or null where it ended none). fastest-stock: seconds, canAct, killer.
 * one-v-two: aloneFrames, seconds, damageDealt, partnerOut. comeback: deficit, lowFrame, ending.
 */
export interface HighlightFacts {
  damage?: number;
  hits?: number;
  startPercent?: number;
  endPercent?: number;
  killed?: boolean;
  killer?: number | null;
  ko?: "opponent" | "teammate" | "self-destruct" | null;
  partners?: { player: number; damage: number }[];
  tookStock?: boolean;
  finisher?: number | null;
  seconds?: number;
  canAct?: number;
  aloneFrames?: number;
  damageDealt?: number;
  partnerOut?: boolean;
  deficit?: number;
  lowFrame?: number | null;
  ending?: "stocks" | "time";
}

/**
 * One highlight of a game, src/highlights.mjs's gameHighlights: `by` the players the moment is theirs, `on` its victim
 * (null for a comeback), `punish` and `kill` the page's own keys (Punish.key, Kill.key), `score` the kind's own measure,
 * `clips` the frames to watch, [from, to] each. `parts` only on a merged card: the single-kind highlights it joined,
 * the first giving every other field.
 */
export interface Highlight {
  key: string;
  kinds: HighlightKind[];
  by: number[];
  on: number | null;
  punish: string | null;
  kill: string | null;
  score: number;
  facts: HighlightFacts;
  clips: [number, number][];
  parts?: Highlight[];
}

/** A night's pick, src/highlights.mjs's nightHighlights: a highlight with its game's key and index among the games read. */
export interface NightHighlight extends Highlight {
  gameKey: string;
  gameIndex: number;
}

export interface GameReport {
  /** What a session pools of this game, set by the worker from src/session.mjs (not by buildReport). */
  session?: SessionGame;
  /** Each player's percent through the game and every hit's attacker, set by the worker from src/timeline.mjs. */
  timeline?: Timeline;
  /** The game's highlights, set by the worker from src/highlights.mjs's gameHighlights (not by buildReport). */
  highlights?: Highlight[];
  /** The in-game clock at each highlight clip's start, keyed by frame (buildReport.ts's highlightClocks), set by the worker. */
  highlightClocks?: Record<string, string>;
  fileName: string;
  stage: string;
  /** ISO time the game started, from the replay's metadata. */
  startAt: string | null;
  /** The playable length, m:ss. */
  duration: string;
  gameComplete: boolean;
  isTeams: boolean;
  players: Player[];
  stats: PlayerStats[];
  kills: Kill[];
  punishes: Punish[];
  /** Older replays carry no L-cancel record; their L-cancel row is then "not recorded", not 0%. */
  lCancelRecorded: boolean;
  /** How the game ended and who won, as src/gameResult.mjs reads it. */
  result: GameResult;
  /** Where the game lies outside what the rules were checked on (src/gameResult.mjs, gameScope); empty for a game like those. */
  scope: { code: string; note: string }[];
  /** Damage, hits and KOs by attacker (null: nobody) and victim, src/hitMatrix.mjs's, as src/ gives it. */
  hitMatrix: HitMatrix;
  /** Two-player punishes and each player's part in their partner's (src/teamwork.mjs); null outside a teams game. */
  teamwork: Teamwork | null;
  /** Each player's 2v1s, fighting both opponents while their partner is out (src/outnumbered.mjs); null outside a teams game of two teams of two. */
  outnumbered: Outnumbered | null;
  attribution: { resolved: number; open: number; glassDamage: number; glassTicks: number; provenance: Provenance | null };
  computeMs: number;
}

/** Every hit's attacker by where it came from (src/provenance.mjs). */
export interface Provenance {
  game: number;
  record: number;
  rules: number;
  singles: number;
  nobody: number;
  open: number;
}

export interface TeamworkKind {
  count: number;
  damage: number;
  kills: number;
}
export interface Teamwork {
  teams: { teamId: number; punishes: number; shared: TeamworkKind; solo: TeamworkKind }[];
  unopened: number;
  players: {
    playerIndex: number;
    partnerOpenings: number;
    partnerOpeningsJoined: number;
    damageOnPartnerOpenings: number;
    /** Punishes on this player opened by an opponent, and how many of them both opponents landed a hit in. */
    doubled: number;
    punishedOn: number;
    /** This player's kills on a stock their partner had done more of its damage to; and the partner's on one this player had. */
    killsOnPartnerDamage: number;
    killsSetUp: number;
  }[];
}

export interface OutnumberedRow {
  playerIndex: number;
  count: number;
  frames: number;
  damageDealt: number;
  damageTaken: number;
  lostStock: number;
  tookStock: number;
  partnerBack: number;
  gameEnded: number;
}
export interface Outnumbered {
  situations: { playerIndex: number; startFrame: number; endFrame: number; frames: number; damageDealt: number; damageTaken: number; end: "lost-stock" | "took-stock" | "partner-back" | "game-ended" }[];
  players: OutnumberedRow[];
}

export interface HitMatrix {
  cells: { attacker: number | null; victim: number; damage: number; hits: number; kos: number }[];
  glass: { victim: number; damage: number }[];
}

/** One game as a session pools it, src/session.mjs's sessionGame(). */
export interface SessionRatio {
  count: number;
  total: number;
}
export interface SessionGame {
  key: string;
  startAt: string | null;
  isTeams: boolean;
  ending: string;
  players: {
    playerIndex: number;
    code: string | null;
    teamId: number | null;
    won: boolean;
    kos: number;
    deaths: number;
    damage: number;
    openings: number;
    ratios: Record<SessionRatioKey, SessionRatio>;
    lCancel: { success: number; fail: number } | null;
    twoVOne: SessionTwoVOne | null;
    /** Absent from a history game kept before 31 Dec 2026's insights. */
    teamplay?: SessionTeamplay | null;
  }[];
}
/** A player's doubled punishes and kills on a partner's damage (src/teamwork.mjs), in one game or pooled (with `games`). */
export interface SessionTeamplay {
  doubled: number;
  punishedOn: number;
  killsOnPartnerDamage: number;
  killsSetUp: number;
  /** The partner's openings, how many this player landed a hit in, and the damage they added there; absent from a history game kept before 1 Jan 2027. */
  partnerOpenings?: number;
  partnerOpeningsJoined?: number;
  damageOnPartnerOpenings?: number;
  games?: number;
}
/** A player's 2v1s in one game, or pooled (with `games`): src/outnumbered.mjs's row, the counts that add up. */
export interface SessionTwoVOne {
  count: number;
  frames: number;
  damageDealt: number;
  damageTaken: number;
  tookStock: number;
  partnerBack: number;
  lostStock: number;
  games?: number;
}
export type SessionRatioKey = "openingConversion" | "openingsPerKill" | "damagePerOpening" | "neutralWins" | "counterHits" | "beneficialTrades";

/** sessionTotals()'s answer over the games read. */
/** One set as src/sets.mjs gives it: a run of games with the same four, in the order played. */
export interface GameSet {
  /** Indices into the games given, in the order played. */
  games: number[];
  codes: string[];
  start: string;
  end: string;
  /** One pair of teams throughout. */
  fixed: boolean;
  pairings: { teams: string[][]; games: number; wins: number[] }[];
  players: { code: string; wins: number }[];
}
export interface SessionTotals {
  games: number;
  duplicates: number;
  players: {
    code: string;
    games: number;
    wins: number;
    kos: number;
    deaths: number;
    damage: number;
    openings: number;
    ratios: Record<SessionRatioKey, SessionRatio & { ratio: number | null }>;
    lCancel: { success: number; fail: number; games: number; ratio: number | null } | null;
    twoVOne: SessionTwoVOne | null;
    teamplay: SessionTeamplay | null;
    appearances: { gameIndex: number; playerIndex: number }[];
  }[];
  pairings: { codes: string[]; games: number; wins: number }[];
  uncoded: { gameIndex: number; playerIndex: number }[];
}

export interface AnalyzeRequest {
  id: number;
  fileName: string;
  bytes: ArrayBuffer;
}

export type AnalyzeResponse = { id: number; ok: true; report: GameReport } | { id: number; ok: false; error: string };

/** What the first few kilobytes of a replay give (its Game Start), read to choose games before any is analysed. */
export interface ReplayHead {
  i: number;
  ok: boolean;
  /** Two teams of two: what this page reads. */
  teams2v2: boolean;
  players: { code: string | null; name: string | null; characterId: number | null; teamId: number | null }[];
}

export interface ScanRequest {
  scan: true;
  items: { i: number; bytes: ArrayBuffer }[];
}

export interface ScanResponse {
  scan: true;
  heads: ReplayHead[];
}
