// Which move does each action state belong to, as far as staling goes?
//
// Melee stales a move by its move id, not its action state: every motion
// state in a fighter's table carries one (the FtMoveId in its third field),
// Fighter_ChangeMotionState hands it to ft_800890D0, and that becomes the
// fighter's x2068_attackID — what plStale_UpdateStaleMovesFromFighter pushes
// into the stale-move table when a hit lands, and what ft_80089118 counts to
// stale the move's damage. Slippi's "last attack landed" is the same id
// (ftColl_800763C0 stores it). A new attack instance starts whenever the move
// id changes or is FtMoveId_Default (1), which never stales.
//
// This reads the FtMoveId enum (src/melee/ft/forward.h), the common motion
// states (src/melee/ft/ftmotionstates.c) and every character's own table from
// the decomp, the same way scripts/extract-decomp-special-states.mjs does, and
// writes the action state -> move id map.
//
// Writes src/data/move-ids.json.
//
// Usage: node scripts/extract-decomp-move-ids.mjs [commit]
// With a commit, reads the decomp at it (the map's own, src/data/move-ids.json's "commit", re-reads what it was built
// from); without one, at the head of the default branch.

import fs from "node:fs";

const OUT = new URL("../src/data/move-ids.json", import.meta.url);
const USER_AGENT = "slippi-doubles-stats frame-data lookup (personal research)";
const REPO = "doldecomp/melee";
// Character folder in the decomp -> the name slippi-js reports.
const KINDS = {
  ftMario: "Mario", ftFox: "Fox", ftCaptain: "Captain Falcon", ftDonkey: "Donkey Kong", ftKirby: "Kirby",
  ftKoopa: "Bowser", ftLink: "Link", ftSeak: "Sheik", ftNess: "Ness", ftPeach: "Peach", ftPopo: "Ice Climbers",
  ftPikachu: "Pikachu", ftSamus: "Samus", ftYoshi: "Yoshi", ftPurin: "Jigglypuff", ftMewtwo: "Mewtwo",
  ftLuigi: "Luigi", ftMars: "Marth", ftZelda: "Zelda", ftCLink: "Young Link", ftDrMario: "Dr. Mario",
  ftFalco: "Falco", ftPichu: "Pichu", ftGameWatch: "Mr. Game & Watch", ftGanon: "Ganondorf", ftEmblem: "Roy",
};

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}
const commit = process.argv[2]
  ? (await getJson(`https://api.github.com/repos/${REPO}/commits/${process.argv[2]}`)).sha
  : (await getJson(`https://api.github.com/repos/${REPO}/commits/${(await getJson(`https://api.github.com/repos/${REPO}`)).default_branch}`)).sha;
async function source(path) {
  const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { "User-Agent": USER_AGENT } });
  return res.ok ? res.text() : null;
}

// typedef enum FtMoveId { FtMoveId_None, FtMoveId_Default, ... } FtMoveId;
const forward = await source("src/melee/ft/forward.h");
const enumBody = /typedef\s+enum\s+FtMoveId\s*\{([\s\S]*?)\}\s*FtMoveId\s*;/.exec(forward ?? "")?.[1];
if (!enumBody) throw new Error("couldn't find enum FtMoveId in src/melee/ft/forward.h");
const moveIds = new Map();
{
  let value = -1;
  for (const raw of enumBody.split(",")) {
    const entry = raw.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").trim();
    if (!entry) continue;
    const [name, expr] = entry.split("=").map((s) => s.trim());
    if (!/^FtMoveId_\w+$/.test(name)) continue;
    if (expr === undefined) value += 1;
    else if (/^(0x[0-9a-fA-F]+|\d+)$/.test(expr)) value = Number(expr);
    else throw new Error(`unresolved FtMoveId value: ${entry}`);
    moveIds.set(name, value);
  }
}
// Anchors the replays confirm through "last attack landed": jab 2, forward
// aerial 14, back aerial 15, pummel 52.
for (const [name, want] of [["FtMoveId_Default", 1], ["FtMoveId_Attack11", 2], ["FtMoveId_AttackAirF", 14], ["FtMoveId_AttackAirB", 15], ["FtMoveId_CatchAttack", 52], ["FtMoveId_ThrowF", 53]]) {
  if (moveIds.get(name) !== want) throw new Error(`${name} resolved to ${moveIds.get(name)}, expected ${want}`);
}

// A state whose animation loops by design — a charge, a hold, a fall — keeps
// its attack when its counter starts over; any other state starting over from
// its last frame has been entered again. Named so in the decomp's tables:
// Sheik's SpecialNLoop, Samus's SpecialNHold, Luigi's SpecialAirSHold,
// Peach's ItemParasolFall.
const LOOPING_NAME = /Loop|Hold|Wait|Fall/;

// Each table entry: "// <prefix>_MS_<Name> = <state>" then the submotion, the
// flags and the move-id field, one per line -- with any comment lines between
// the name and the fields passed over. Until 11 Nov 2026 the pattern read no
// comment line there, so an entry carrying one was skipped and its state left
// out of the map: Yoshi's 352 (ftYs_MS_SpecialAirN1_1, FtMoveId_SpecialN) and
// 360 (ftYs_MS_SpecialAirSStart_1, FtMoveId_SpecialS), each with a
// "/// @todo Fix names" line, at 04e283a and at 2f8eab8 -- the only gaps in any
// character's map (OUTSTANDING.md 7a, "The 380, classified -- read, not built").
function readTable(text) {
  const states = {};
  const loops = [];
  const unresolved = [];
  for (const m of text.matchAll(/\/\/\s*\w+_MS_(\w+)\s*=\s*(\d+)\s*\n(?:\s*\/\/[^\n]*\n)*\s*[^,\n]+,\s*\n\s*[^,\n]+,\s*\n\s*([^,\n]+),/g)) {
    const [, msName, stateStr, field] = m;
    const state = Number(stateStr);
    if (LOOPING_NAME.test(msName)) loops.push(state);
    const symbol = /FtMoveId_\w+/.exec(field)?.[0];
    if (symbol && moveIds.has(symbol)) {
      states[state] = moveIds.get(symbol);
      continue;
    }
    const literal = /^\s*(0x[0-9a-fA-F]+|\d+)\s*$/.exec(field);
    if (literal) {
      states[state] = (Number(literal[1]) >>> 24) & 0xff;
      continue;
    }
    unresolved.push(`${state} ${msName}: ${field.trim()}`);
  }
  return { states, loops, unresolved };
}

const out = {
  source: `Melee decomp (https://github.com/${REPO}) at commit ${commit}: enum FtMoveId (src/melee/ft/forward.h), the common motion-state table (src/melee/ft/ftmotionstates.c) and each character's (src/melee/ft/kinds/<character>/<character>.c). Maps each action state to the move id Melee stales it by; loopStates lists the states named as loops, holds, waits or falls.`,
  commit,
  extracted: new Date().toISOString(),
  moveIds: Object.fromEntries(moveIds),
  common: {},
  characters: {},
  loopStates: { common: [], characters: {} },
};
const report = [];
const common = readTable((await source("src/melee/ft/ftmotionstates.c")) ?? "");
out.common = common.states;
out.loopStates.common = common.loops;
report.push(`common            ${Object.keys(common.states).length} states${common.unresolved.length ? `; unresolved ${common.unresolved.join("; ")}` : ""}`);
for (const [state, want] of [[44, 2], [65, 13], [217, 52], [219, 53]]) {
  if (out.common[state] !== want) throw new Error(`common state ${state} has move id ${out.common[state]}, expected ${want}`);
}
for (const [dir, character] of Object.entries(KINDS)) {
  const text = await source(`src/melee/ft/kinds/${dir}/${dir.toLowerCase()}.c`);
  if (!text) {
    report.push(`${character.padEnd(17)} no table at ${dir}/${dir.toLowerCase()}.c`);
    continue;
  }
  const { states, loops, unresolved } = readTable(text);
  out.characters[character] = states;
  out.loopStates.characters[character] = loops;
  report.push(`${character.padEnd(17)} ${Object.keys(states).length} states${unresolved.length ? `; unresolved ${unresolved.join("; ")}` : ""}`);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`decomp commit ${commit}; ${moveIds.size} move ids\n`);
for (const line of report) console.log(line);
