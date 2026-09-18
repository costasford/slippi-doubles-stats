// The frames each of those character-state moves is active, from libmelee.
//
// scripts/fetch-ssbwiki-character-states.mjs reads the damage of the moves
// that play a character's own animation and have no vendored entry — Peach's
// three forward smashes and her parasol, Link's and Young Link's second
// forward smash swing, and the three grab aerials. SSBWiki has no per-move
// page for any of them, so their timing comes from libmelee's frame-by-frame
// recording of the running game (melee/framedata.csv, the same source the
// getup and ledge attacks fall back to, read from the same pinned commit and
// cache). A frame counts as active when any of the four hitbox slots is.
//
// libmelee numbers frames from 1, the way the replays' action counter does,
// and the replays bear that out for these states: over replays 601-1400
// (.cache/probe-missing-moves.mjs), Peach's forward smashes hit on counters
// 16-18 against libmelee's 15-18, her parasol on 10-15 against 10-15, Samus's
// Grappling Beam on 9-16 against 9-27, Link's and Young Link's Hookshot on
// 10-13 against 10-17 and 10-14, and their second forward smash swing on 10
// and 12 against 10-13. Every hit fell inside the window.
//
// Writes src/data/framedata-libmelee-states.json.
//
// Usage: node scripts/extract-libmelee-states.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The last commit to touch melee/framedata.csv (2021-11-07).
const COMMIT = "ef679270ff95f0d42339dcdf1608282a35023349";
const CACHE = fileURLToPath(new URL(`../.cache/libmelee/${COMMIT}/`, import.meta.url));
const OUT = new URL("../src/data/framedata-libmelee-states.json", import.meta.url);
const VENDORED = new URL("../src/data/framedata.json", import.meta.url);
const SPECIAL_STATES = new URL("../src/data/special-states.json", import.meta.url);
const SSBWIKI_STATES = new URL("../src/data/framedata-ssbwiki-states.json", import.meta.url);
const USER_AGENT = "slippi-doubles-stats frame-data lookup (personal research)";

// libmelee's Character enum -> the names slippi-js reports.
const SLIPPI_NAMES = { LINK: "Link", PEACH: "Peach", SAMUS: "Samus", YLINK: "Young Link" };
// The decomp's name for each state, for the record and as a check on the ids.
const STATE_NAMES = {
  Peach: {
    349: "ftPe_MS_AttackS4Club",
    350: "ftPe_MS_AttackS4Pan",
    351: "ftPe_MS_AttackS4Racket",
    369: "ftPe_MS_ItemParasolOpen",
    370: "ftPe_MS_ItemParasolFall",
  },
  Samus: { 357: "ftSs_MS_AirCatch" },
  Link: { 341: "ftLk_MS_AttackS42", 360: "ftLk_MS_AirCatch" },
  "Young Link": { 341: "ftLk_MS_AttackS42", 360: "ftLk_MS_AirCatch" },
};

async function libmeleeFile(file) {
  const local = path.join(CACHE, path.basename(file));
  if (!fs.existsSync(local)) {
    const url = `https://raw.githubusercontent.com/altf4/libmelee/${COMMIT}/${file}`;
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(local, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(local, "utf8");
}

function parseEnum(source, cls) {
  const lines = source.split("\n");
  const start = lines.findIndex((l) => l.startsWith(`class ${cls}(`));
  if (start === -1) throw new Error(`enums.py has no class ${cls}`);
  const end = lines.findIndex((l, i) => i > start && l.startsWith("class "));
  const byId = new Map();
  for (const l of lines.slice(start + 1, end === -1 ? undefined : end)) {
    const m = /^\s+([A-Z0-9_]+)\s*=\s*(0x[0-9a-fA-F]+|\d+)/.exec(l);
    if (m) byId.set(Number(m[2]), m[1]);
  }
  return byId;
}

const unquote = (s) => s.replace(/^"(.*)"$/, "$1");
const fmt = (windows) => windows.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",") || "none";
function toWindows(frames) {
  const windows = [];
  for (const f of frames) {
    const last = windows.at(-1);
    if (last && f === last.end + 1) last.end = f;
    else windows.push({ start: f, end: f });
  }
  return windows;
}

const vendored = JSON.parse(fs.readFileSync(VENDORED, "utf8"));
const specialStates = JSON.parse(fs.readFileSync(SPECIAL_STATES, "utf8"));
const wikiStates = JSON.parse(fs.readFileSync(SSBWIKI_STATES, "utf8"));

// Every state written out has to be one the decomp's table gives that
// character, playing an animation the vendored data has no move for — the gap
// itself, so a state that gets filled in later stops being written here.
for (const [name, states] of Object.entries(STATE_NAMES)) {
  const table = specialStates.characters[name]?.states;
  const moves = vendored[name];
  const have = new Set(
    Object.values(moves ?? {})
      .filter(Boolean)
      .map((m) => m.subactionIndex),
  );
  for (const state of Object.keys(states)) {
    const subaction = table?.[state];
    if (subaction === undefined) throw new Error(`${name} has no state ${state} in the decomp's table`);
    if (have.has(subaction)) throw new Error(`${name} state ${state} plays subaction ${subaction}, which the vendored data does have`);
  }
}

const characterNames = parseEnum(await libmeleeFile("melee/enums.py"), "Character");
const lines = (await libmeleeFile("melee/framedata.csv")).split(/\r?\n/).filter(Boolean);
const header = lines[0].split(",").map(unquote);
const col = Object.fromEntries(header.map((h, i) => [h, i]));
const slots = header.filter((h) => /^hitbox_\d_status$/.test(h)).map((h) => col[h]);
if (slots.length !== 4) throw new Error(`expected four hitbox slots, found ${slots.length}`);

// character -> action -> frame -> whether any hitbox was out, per recorded copy
const recorded = new Map();
for (const line of lines.slice(1)) {
  const r = line.split(",").map(unquote);
  const name = SLIPPI_NAMES[characterNames.get(Number(r[col.character]))];
  if (!name) continue;
  const action = Number(r[col.action]);
  if (!STATE_NAMES[name]?.[action]) continue;
  const frame = Number(r[col.frame]);
  recorded.set(name, recorded.get(name) ?? new Map());
  const byAction = recorded.get(name);
  byAction.set(action, byAction.get(action) ?? new Map());
  const byFrame = byAction.get(action);
  byFrame.set(frame, [...(byFrame.get(frame) ?? []), slots.some((i) => r[i] === "True")]);
}

const out = {
  source:
    "libmelee (https://github.com/altf4/libmelee), licensed LGPL-3.0: melee/framedata.csv, recorded frame by frame from the running game. A frame counts as active when any of the character's four hitbox slots is. Used for the moves with their own action state that the vendored frame data has no entry for, and SSBWiki no page for.",
  commit: COMMIT,
  file: "melee/framedata.csv",
  extracted: new Date().toISOString(),
  characters: {},
};
const report = [];
for (const [name, states] of Object.entries(STATE_NAMES)) {
  for (const [state, decompState] of Object.entries(states)) {
    const byFrame = recorded.get(name)?.get(Number(state));
    const label = `${name.padEnd(12)} ${state} ${decompState.padEnd(24)}`;
    if (!byFrame) {
      report.push(`${label} libmelee has no recording`);
      continue;
    }
    const frames = [...byFrame.keys()].sort((a, b) => a - b);
    const conflicting = frames.filter((f) => new Set(byFrame.get(f)).size > 1);
    if (conflicting.length) throw new Error(`${name} state ${state}: recorded copies disagree on frames ${conflicting.join(",")}`);
    const totalFrames = frames.at(-1);
    if (frames[0] !== 1 || frames.length !== totalFrames) throw new Error(`${name} state ${state}: frames ${frames[0]}..${totalFrames} are not one run from 1`);
    const windows = toWindows(frames.filter((f) => byFrame.get(f)[0]));
    if (!windows.length) {
      report.push(`${label} no active frames recorded`);
      continue;
    }
    out.characters[name] ??= {};
    out.characters[name][state] = {
      move: wikiStates.characters[name]?.[state]?.move ?? null,
      decompState,
      windows,
      totalFrames,
    };
    report.push(`${label} windows=[${fmt(windows)}] total=${totalFrames}`);
  }
}

fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`, "utf8");
for (const line of report) console.log(line);
const entries = Object.values(out.characters).flatMap((c) => Object.values(c));
console.log(`\n${entries.length} entries written to src/data/framedata-libmelee-states.json`);
