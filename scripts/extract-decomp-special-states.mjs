// Which frame-data entry does each special action state really play?
//
// framedata.mjs has been finding a special's frame data by subtracting a
// fixed 47 from its action state. Melee's decomp shows that's only an
// approximation. Every character has a motion-state table naming, state by
// state, the animation (submotion) it plays, and a character's own list of
// submotions doesn't line up one-to-one with its states: taunts reuse common
// animations, and some states have no animation of their own. Young Link's
// grounded Spin Attack is state 356 playing submotion 308, where the offset
// picks 309, his aerial one; Fox's neutral B starts at state 341 playing
// submotion 295, an offset of 46.
//
// This reads every character's motion-state table and submotion enum from
// the decomp at a pinned commit, and writes the exact state -> submotion map
// for every state that plays a character-specific animation, checking each
// against the vendored frame data's own subaction name. States that play a
// common animation instead are recorded too, with that animation's name
// (commonStates): Peach's float aerials play the ordinary aerials, and Ness's
// smash attacks and most of Mr. Game & Watch's normals are character states
// playing common attack animations.
//
// Writes src/data/special-states.json.
//
// Usage: node scripts/extract-decomp-special-states.mjs

import fs from "node:fs";

const OUT = new URL("../src/data/special-states.json", import.meta.url);
const vendored = JSON.parse(fs.readFileSync(new URL("../src/data/framedata.json", import.meta.url), "utf8"));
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
const OFFSET = 47;

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}
const repo = await getJson(`https://api.github.com/repos/${REPO}`);
const commit = (await getJson(`https://api.github.com/repos/${REPO}/commits/${repo.default_branch}`)).sha;
async function source(path) {
  const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${commit}/${path}`, { headers: { "User-Agent": USER_AGENT } });
  return res.ok ? res.text() : null;
}

// Every "typedef enum ... { A = x, B, C = y, ... }" -> symbol values, resolving
// references to earlier symbols (the character lists start at ftCo_SM_Count).
const symbols = new Map();
function readEnums(text) {
  for (const m of text.matchAll(/typedef\s+enum\s+\w*\s*\{([\s\S]*?)\}\s*\w*\s*;/g)) {
    let value = -1;
    for (const raw of m[1].split(",")) {
      const entry = raw.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").trim();
      if (!entry) continue;
      const [name, expr] = entry.split("=").map((s) => s.trim());
      if (!/^\w+$/.test(name)) continue;
      if (expr === undefined) value += 1;
      else if (/^(0x[0-9a-fA-F]+|\d+)$/.test(expr)) value = Number(expr);
      else if (symbols.has(expr)) value = symbols.get(expr);
      else {
        const sum = /^(\w+)\s*([+-])\s*(\d+)$/.exec(expr);
        if (sum && symbols.has(sum[1])) value = symbols.get(sum[1]) + (sum[2] === "+" ? 1 : -1) * Number(sum[3]);
        else continue; // unresolvable here; leave the running value alone
      }
      symbols.set(name, value);
    }
  }
}

readEnums((await source("src/melee/ft/kinds/ftCommon/forward.h")) ?? "");
if (!symbols.has("ftCo_SM_Count")) throw new Error("couldn't resolve ftCo_SM_Count from ftCommon/forward.h");
const tables = new Map();
for (const dir of Object.keys(KINDS)) {
  const forward = await source(`src/melee/ft/kinds/${dir}/forward.h`);
  if (forward) readEnums(forward);
  const table = await source(`src/melee/ft/kinds/${dir}/${dir.toLowerCase()}.c`);
  tables.set(dir, table);
}

// A character's vendored subaction names, by index ("SpecialHi").
function vendoredName(character, subaction) {
  const moves = vendored[character === "Ice Climbers" ? "Popo" : character] ?? {};
  for (const move of Object.values(moves)) {
    if (move?.subactionIndex === subaction) return /ACTION_(\w+?)_figatree/.exec(move.subactionName ?? "")?.[1] ?? move.subactionName ?? "?";
  }
  return null;
}

const out = {
  source: `Melee decomp (https://github.com/${REPO}) at commit ${commit}: each character's motion-state table (src/melee/ft/kinds/<character>/<character>.c) and submotion enum (forward.h). Maps every action state that plays a character-specific animation to that animation's submotion index, the index the vendored frame data keys specials by.`,
  commit,
  extracted: new Date().toISOString(),
  commonSubmotionCount: symbols.get("ftCo_SM_Count"),
  characters: {},
};
const report = [];
let checked = 0;
let agree = 0;
let offsetWrong = 0;
for (const [dir, character] of Object.entries(KINDS)) {
  const table = tables.get(dir);
  if (!table) {
    report.push(`${character.padEnd(17)} no table at ${dir}/${dir.toLowerCase()}.c`);
    continue;
  }
  const states = {};
  // States of this character's own that play a common animation — Peach's
  // float aerials play the ordinary aerial animations, for one.
  const commonStates = {};
  const offsetMisses = [];
  const nameMisses = [];
  const unresolved = [];
  for (const m of table.matchAll(/\/\/\s*\w+_MS_(\w+)\s*=\s*(\d+)\s*\n\s*(\w+)\s*,/g)) {
    const [, msName, stateStr, sm] = m;
    const state = Number(stateStr);
    if (sm.startsWith("ftCo_SM_")) {
      commonStates[state] = sm.replace(/^ftCo_SM_/, "");
      continue;
    }
    if (!symbols.has(sm)) {
      unresolved.push(`${state} ${sm}`);
      continue;
    }
    const subaction = symbols.get(sm);
    states[state] = subaction;
    const smName = sm.replace(/^\w+?_SM_/, "");
    const vendoredAs = vendoredName(character, subaction);
    if (vendoredAs !== null) {
      checked++;
      if (vendoredAs === smName) agree++;
      else nameMisses.push(`${state} ${msName}: submotion ${subaction} ${smName}, vendored calls it ${vendoredAs}`);
    }
    if (state - OFFSET !== subaction) offsetMisses.push(`${state} ${msName} -> ${subaction} (offset picked ${state - OFFSET})`);
  }
  out.characters[character] = { table: `src/melee/ft/kinds/${dir}/${dir.toLowerCase()}.c`, states, commonStates };
  offsetWrong += offsetMisses.length;
  report.push(`${character.padEnd(17)} ${Object.keys(states).length} states mapped; the fixed offset is wrong for ${offsetMisses.length}${unresolved.length ? `; unresolved ${unresolved.join(", ")}` : ""}`);
  const common = Object.entries(commonStates).map(([s, name]) => `${s} ${name}`);
  if (common.length) report.push(`    plays common animations: ${common.join(", ")}`);
  for (const miss of offsetMisses) report.push(`    ${miss}`);
  for (const miss of nameMisses) report.push(`    !! ${miss}`);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`decomp commit ${commit}; ftCo_SM_Count = ${out.commonSubmotionCount}\n`);
for (const line of report) console.log(line);
console.log(`\nstates whose submotion name matches the vendored subaction name: ${agree} of ${checked} checked`);
console.log(`states the fixed offset of ${OFFSET} maps to the wrong submotion: ${offsetWrong}`);
