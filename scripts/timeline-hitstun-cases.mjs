// Put concrete replays behind the "true attacker was already in hitstun"
// bucket, so each moment can be watched and named.
//
// Dozens of move timing's mis-attributions have the player the game credits
// sitting in a damage state (75-91) on the exact frame the victim's percent
// moves. "They were in hitstun" names a symptom, not a situation. So for
// every such case this reconstructs what all four players were doing over
// the frames leading up to the tick: who got hit and by whom, when each
// player's lastAttackLanded flipped and to which move, and which team
// everyone is on. The summary counts the shapes; the detailed timelines give
// file, frame and in-game timer for the ones worth watching.
//
// Usage: node scripts/timeline-hitstun-cases.mjs [errors.json] [--detail N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, moves } from "@slippi/slippi-js/node";

const ROOT = "D:/Slippi/doubles";
const argPath = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : null;
const ERRORS = argPath ?? new URL("../move-timing-errors.json", import.meta.url);
const di = process.argv.indexOf("--detail");
const DETAIL = di !== -1 ? Number(process.argv[di + 1]) : 6;
const BEFORE = 12;
const AFTER = 2;
// How far back to look for the credited player's own hit and landing.
const WINDOW = 20;

// Universal action states, named only where the id is certain.
const STATE_NAMES = {
  14: "Wait", 18: "Turn", 20: "Dash", 21: "Run", 24: "JumpSquat", 25: "JumpF", 26: "JumpB",
  27: "DJumpF", 28: "DJumpB", 29: "Fall", 30: "FallF", 31: "FallB", 38: "Tumble",
  39: "Squat", 40: "SquatWait", 41: "SquatRv", 42: "Landing", 43: "LandSpecial",
  44: "Jab1", 45: "Jab2", 46: "Jab3", 47: "RapidJab", 48: "RapidJab", 49: "RapidJabEnd", 50: "DashAtk",
  51: "Ftilt", 52: "Ftilt", 53: "Ftilt", 54: "Ftilt", 55: "Ftilt", 56: "Utilt", 57: "Dtilt",
  58: "Fsmash", 59: "Fsmash", 60: "Fsmash", 61: "Fsmash", 62: "Fsmash", 63: "Usmash", 64: "Dsmash",
  65: "Nair", 66: "Fair", 67: "Bair", 68: "Uair", 69: "Dair",
  70: "LandNair", 71: "LandFair", 72: "LandBair", 73: "LandUair", 74: "LandDair",
  75: "DmgHi1", 76: "DmgHi2", 77: "DmgHi3", 78: "DmgN1", 79: "DmgN2", 80: "DmgN3",
  81: "DmgLw1", 82: "DmgLw2", 83: "DmgLw3", 84: "DmgAir1", 85: "DmgAir2", 86: "DmgAir3",
  87: "DmgFlyHi", 88: "DmgFlyN", 89: "DmgFlyLw", 90: "DmgFlyTop", 91: "DmgFlyRoll",
  178: "ShieldOn", 179: "Shield", 180: "ShieldOff", 181: "ShieldStun", 182: "ShieldReflect",
  187: "GetupAtkU", 195: "GetupAtkD",
  212: "Grab", 214: "DashGrab", 216: "GrabHold", 217: "Pummel",
  219: "Fthrow", 220: "Bthrow", 221: "Uthrow", 222: "Dthrow",
  233: "RollF", 234: "RollB", 235: "Spotdodge", 236: "Airdodge",
  239: "ThrownF", 240: "ThrownB", 241: "ThrownHi", 242: "ThrownLw",
};
const stName = (id) => STATE_NAMES[id] ?? (id >= 341 ? `Sp${id}` : `St${id}`);
const isDamageState = (id) => id >= 75 && id <= 91;

const SHORT_MOVES = {
  "Forward Air": "Fair", "Back Air": "Bair", "Up Air": "Uair", "Down Air": "Dair", "Neutral Air": "Nair",
  "Forward Smash": "Fsmash", "Up Smash": "Usmash", "Down Smash": "Dsmash",
  "Forward Tilt": "Ftilt", "Up Tilt": "Utilt", "Down Tilt": "Dtilt", "Dash Attack": "DashAtk",
  "Neutral B": "NeutralB", "Side B": "SideB", "Up B": "UpB", "Down B": "DownB",
  "Forward Throw": "Fthrow", "Back Throw": "Bthrow", "Up Throw": "Uthrow", "Down Throw": "Dthrow",
};
const moveName = (id) => (id == null ? "none" : moves.getMoveName(id) ?? `move ${id}`);
const shortMove = (id) => {
  const name = moveName(id);
  return SHORT_MOVES[name] ?? name.replace(/\s+/g, "");
};
const indexOf = (label) => Number(/^P(\d+)/.exec(label)[1]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const post = (g, f, i) => g.frames[f]?.players?.[i]?.post;

// Most recent frame (up to k) on which player i's percent went up.
function lastPercentRise(g, i, k) {
  for (let f = k; f > k - WINDOW; f--) {
    const cur = post(g, f, i);
    const prev = post(g, f - 1, i);
    if (cur && prev && cur.percent > prev.percent + 1e-6) return { frame: f, dmg: cur.percent - prev.percent, by: cur.lastHitBy };
  }
  return null;
}

// Most recent frame (up to k) on which player i's lastAttackLanded changed.
function lastLanding(g, i, k) {
  for (let f = k; f > k - WINDOW; f--) {
    const cur = post(g, f, i);
    const prev = post(g, f - 1, i);
    if (cur && prev && cur.lastAttackLanded !== prev.lastAttackLanded) return { frame: f, move: cur.lastAttackLanded, state: cur.actionStateId };
  }
  return null;
}

// What player i was doing before their current damage animation began.
function lastNonDamageState(g, i, k) {
  for (let f = k; f > k - WINDOW; f--) {
    const cur = post(g, f, i);
    if (cur && !isDamageState(cur.actionStateId)) return { frame: f, state: cur.actionStateId };
  }
  return null;
}

function relation(g, x, roles) {
  if (x == null) return "nobody recorded";
  if (x === roles.V) return "the victim (they traded)";
  if (x === roles.G) return "the player move timing picked";
  if (x === roles.A) return "themselves";
  if (!g.idxs.includes(x)) return `invalid index ${x}`;
  return "the fourth player";
}

function analyse(g, c, roles) {
  const k = c.frame;
  const aHit = lastPercentRise(g, roles.A, k);
  const aLand = lastLanding(g, roles.A, k);
  const aPrior = lastNonDamageState(g, roles.A, k);
  const gLand = lastLanding(g, roles.G, k);
  const sameTeam = (x, y) => g.team.get(x) != null && g.team.get(x) === g.team.get(y);
  let order;
  if (aHit && aLand) {
    if (aLand.frame < aHit.frame) order = "landed a hit, then got hit";
    else if (aLand.frame === aHit.frame) order = "landed and got hit on the same frame";
    else order = "got hit, then the landing flag flipped";
  } else if (aLand) order = "landed a hit, not hit themselves in the window";
  else if (aHit) order = "got hit, no landing flag in the window";
  else order = "neither in the window";
  return {
    whoHitAttacker: aHit ? relation(g, aHit.by, roles) : "not hit in the window",
    hitOffset: aHit ? k - aHit.frame : null,
    landOffset: aLand ? k - aLand.frame : null,
    landMove: aLand ? moveName(aLand.move) : null,
    order,
    attackerWasDoing: aPrior ? stName(aPrior.state) : "in a damage state the whole window",
    creditedIsVictimsTeammate: sameTeam(roles.G, roles.V),
    attackerIsVictimsTeammate: sameTeam(roles.A, roles.V),
    creditedLand: gLand ? `${moveName(gLand.move)} ${k - gLand.frame}f before` : "no landing in the window",
  };
}

function renderTimeline(g, c, roles, r) {
  const k = c.frame;
  const role = (i) => [i === roles.V ? "V" : "", i === roles.A ? "A" : "", i === roles.G ? "G" : ""].join("");
  const label = (i) => `P${i} ${g.char.get(i)}${g.team.get(i) != null ? ` t${g.team.get(i)}` : ""}${role(i) ? ` [${role(i)}]` : ""}`;
  const timer = (f) => {
    const s = Math.max(0, g.timerStart - f / 60);
    const m = Math.floor(s / 60);
    return `${m}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
  };
  const W = 36;
  const lines = [
    "",
    `### ${c.file}   frame ${k}   in-game timer ${timer(k)}`,
    `    ${g.full}`,
    `    ${label(roles.V)} takes ${c.dmg}%. Game credits ${label(roles.A)}; move timing picked ${label(roles.G)}.`,
    `    [A] was hit by: ${r.whoHitAttacker}${r.hitOffset != null ? ` (${r.hitOffset}f before the tick)` : ""}. ` +
      `[A]'s last landing: ${r.landMove ?? "none in the window"}${r.landOffset != null ? ` (${r.landOffset}f before)` : ""}. ` +
      `[A] was doing: ${r.attackerWasDoing}.`,
    `    cell = state:counter percent, "+dmg<Pn" = took damage credited to Pn, "*Move" = lastAttackLanded flipped`,
    "    " + "off".padStart(4) + "  " + g.idxs.map((i) => label(i).padEnd(W)).join(""),
  ];
  for (let f = k - BEFORE; f <= k + AFTER; f++) {
    const cells = g.idxs.map((i) => {
      const cur = post(g, f, i);
      const prev = post(g, f - 1, i);
      if (!cur) return "-".padEnd(W);
      let s = `${stName(cur.actionStateId)}:${Math.floor(cur.actionStateCounter ?? 0)} ${cur.percent.toFixed(1)}%`;
      if (prev && cur.percent > prev.percent + 1e-6) s += ` +${(cur.percent - prev.percent).toFixed(1)}<P${cur.lastHitBy}`;
      if (prev && cur.lastAttackLanded !== prev.lastAttackLanded) s += ` *${shortMove(cur.lastAttackLanded)}`;
      return s.padEnd(W);
    });
    lines.push("    " + String(f - k).padStart(4) + "  " + cells.join(""));
  }
  return lines.join("\n");
}

const pathByName = new Map(walk(ROOT).map((f) => [path.basename(f), f]));
const cases = JSON.parse(fs.readFileSync(ERRORS, "utf8")).filter((e) => e.truthSt >= 75 && e.truthSt <= 91);

// One replay in memory at a time — a parsed game is large.
const byFile = new Map();
for (const c of cases) {
  if (!byFile.has(c.file)) byFile.set(c.file, []);
  byFile.get(c.file).push(c);
}
const detailFiles = new Set([...byFile.keys()].slice(0, DETAIL));

const rows = [];
const details = [];
for (const [file, list] of byFile) {
  const full = pathByName.get(file);
  if (!full) {
    console.log(`replay not found under ${ROOT}: ${file}`);
    continue;
  }
  const game = new SlippiGame(full);
  const settings = game.getSettings();
  const g = {
    full,
    frames: game.getFrames(),
    idxs: settings.players.map((p) => p.playerIndex),
    char: new Map(settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"])),
    team: new Map(settings.players.map((p) => [p.playerIndex, p.teamId])),
    timerStart: settings.startingTimerSeconds ?? 480,
  };
  for (const c of list) {
    const roles = { V: indexOf(c.victim), G: indexOf(c.guess), A: indexOf(c.truth) };
    const r = analyse(g, c, roles);
    rows.push(r);
    if (detailFiles.has(file) && c === list[0]) details.push(renderTimeline(g, c, roles, r));
  }
}

function tally(label, key) {
  const counts = new Map();
  for (const r of rows) {
    const v = typeof key === "function" ? key(r) : r[key];
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  console.log(`\n${label}`);
  for (const [v, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${v}`);
}

console.log(`cases where the credited attacker [A] is in a damage state on the tick: ${rows.length}`);
tally("who hit [A]:", "whoHitAttacker");
tally("frames between [A] being hit and the victim's tick:", (r) => (r.hitOffset == null ? "n/a" : r.hitOffset));
tally("order of events for [A]:", "order");
tally("what [A] was doing before the damage animation:", "attackerWasDoing");
tally("the move [A]'s lastAttackLanded last flipped to:", (r) => r.landMove ?? "no flip in the window");
tally("move timing's pick [G] is the victim's teammate:", "creditedIsVictimsTeammate");
tally("[A] is the victim's teammate (friendly fire):", "attackerIsVictimsTeammate");
console.log(`\n=== ${details.length} timelines ===`);
for (const d of details) console.log(d);
