// Getup and ledge attack frame data for the moves SSBWiki has no page for,
// read from libmelee.
//
// SSBWiki's per-move Melee pages (scripts/fetch-ssbwiki-getup-ledge.mjs) cover
// the floor and edge attacks of about half the cast. For the rest — all of
// Sheik's, Falco's and Jigglypuff's floor attacks, Kirby, Pikachu, Roy and
// others — the wiki has no page for the move. libmelee
// (https://github.com/altf4/libmelee, LGPL-3.0, the same license as this
// project) ships melee/framedata.csv: every character's actions recorded frame
// by frame from the running game, with the state of each of the four hitbox
// slots. A frame counts as active when any slot is.
//
// libmelee numbers frames from 1, the way the replays' action counter and
// SSBWiki's frame strips do. This checks that rather than assuming it: it
// compares libmelee against the vendored slippi-js hit frames for the standard
// attacks both have, and against SSBWiki for every getup and ledge attack both
// have, and prints each disagreement. Lookups consult SSBWiki first, so where
// the two disagree the wiki's window is the one used.
//
// Reads the CSV from .cache/libmelee/<commit>/ (downloading it there at the
// pinned commit if it's missing; .cache is gitignored) and writes
// src/data/framedata-libmelee.json.
//
// Usage: node scripts/extract-libmelee-getup-ledge.mjs

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The last commit to touch melee/framedata.csv (2021-11-07).
const COMMIT = "ef679270ff95f0d42339dcdf1608282a35023349";
const CACHE = fileURLToPath(new URL(`../.cache/libmelee/${COMMIT}/`, import.meta.url));
const OUT = new URL("../src/data/framedata-libmelee.json", import.meta.url);
const VENDORED = new URL("../src/data/framedata.json", import.meta.url);
const SSBWIKI = new URL("../src/data/framedata-ssbwiki.json", import.meta.url);
const USER_AGENT = "slippi-doubles-stats frame-data lookup (personal research)";

// The action state behind each move, with the name libmelee's own enum gives it.
const MOVES = {
  187: ["GROUND_ATTACK_UP", "floor_attack_back"],
  195: ["GETUP_ATTACK", "floor_attack_front"],
  257: ["EDGE_ATTACK_QUICK", "edge_attack_fast"],
  256: ["EDGE_ATTACK_SLOW", "edge_attack_slow"],
};
// libmelee's Character enum -> the names slippi-js reports. Nana is left out:
// move timing reads the climber the player controls, as framedata.mjs does.
const SLIPPI_NAMES = {
  MARIO: "Mario", FOX: "Fox", CPTFALCON: "Captain Falcon", DK: "Donkey Kong", KIRBY: "Kirby", BOWSER: "Bowser",
  LINK: "Link", SHEIK: "Sheik", NESS: "Ness", PEACH: "Peach", POPO: "Ice Climbers", PIKACHU: "Pikachu",
  SAMUS: "Samus", YOSHI: "Yoshi", JIGGLYPUFF: "Jigglypuff", MEWTWO: "Mewtwo", LUIGI: "Luigi", MARTH: "Marth",
  ZELDA: "Zelda", YLINK: "Young Link", DOC: "Dr. Mario", FALCO: "Falco", PICHU: "Pichu",
  GAMEANDWATCH: "Mr. Game & Watch", GANONDORF: "Ganondorf", ROY: "Roy",
};
// Standard attacks the vendored slippi-js data keys one-to-one by state.
const STANDARD = { 44: "jab1", 45: "jab2", 46: "jab3", 50: "dashattack", 56: "utilt", 57: "dtilt", 63: "usmash", 64: "dsmash", 65: "nair", 66: "fair", 67: "bair", 68: "upair", 69: "dair" };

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
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const framesOf = (windows) => new Set(windows.flatMap((w) => span(w.start, w.end)));
const fmt = (windows) => windows.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",") || "none";
function sameFrames(a, b) {
  const A = framesOf(a);
  const B = framesOf(b);
  return A.size === B.size && [...A].every((f) => B.has(f));
}
function toWindows(frames) {
  const windows = [];
  for (const f of frames) {
    const last = windows.at(-1);
    if (last && f === last.end + 1) last.end = f;
    else windows.push({ start: f, end: f });
  }
  return windows;
}

const enums = await libmeleeFile("melee/enums.py");
const actionNames = parseEnum(enums, "Action");
const characterNames = parseEnum(enums, "Character");
for (const [id, [expected]] of Object.entries(MOVES)) {
  const named = actionNames.get(Number(id));
  if (named !== expected) throw new Error(`libmelee names action ${id} ${named}, expected ${expected}`);
}

const lines = (await libmeleeFile("melee/framedata.csv")).split(/\r?\n/).filter(Boolean);
const header = lines[0].split(",").map(unquote);
const col = Object.fromEntries(header.map((h, i) => [h, i]));
const slots = header.filter((h) => /^hitbox_\d_status$/.test(h)).map((h) => col[h]);
if (slots.length !== 4) throw new Error(`expected four hitbox slots, found ${slots.length}`);

// character -> action -> frame -> hitbox activity of each recorded copy
const recorded = new Map();
for (const line of lines.slice(1)) {
  const r = line.split(",").map(unquote);
  const name = SLIPPI_NAMES[characterNames.get(Number(r[col.character]))];
  if (!name) continue;
  const action = Number(r[col.action]);
  const frame = Number(r[col.frame]);
  if (!recorded.has(name)) recorded.set(name, new Map());
  const byAction = recorded.get(name);
  if (!byAction.has(action)) byAction.set(action, new Map());
  const byFrame = byAction.get(action);
  if (!byFrame.has(frame)) byFrame.set(frame, []);
  byFrame.get(frame).push(slots.some((i) => r[i] === "True"));
}

// Active windows and animation length for one action; throws on anything
// that would make them untrustworthy when `strict` (the moves written out).
function extract(name, action, strict) {
  const byFrame = recorded.get(name)?.get(action);
  if (!byFrame) return null;
  const frames = [...byFrame.keys()].sort((a, b) => a - b);
  const conflicting = frames.filter((f) => new Set(byFrame.get(f)).size > 1);
  const totalFrames = frames.at(-1);
  const contiguous = frames[0] === 1 && frames.length === totalFrames;
  if (strict && conflicting.length) throw new Error(`${name} action ${action}: recorded copies disagree on frames ${conflicting.join(",")}`);
  if (strict && !contiguous) throw new Error(`${name} action ${action}: frames ${frames[0]}..${totalFrames} are not one run from 1`);
  return { windows: toWindows(frames.filter((f) => byFrame.get(f)[0])), totalFrames, copies: Math.max(...frames.map((f) => byFrame.get(f).length)) };
}

// 1. Numbering: the standard attacks libmelee and slippi-js both have.
const vendored = JSON.parse(fs.readFileSync(VENDORED, "utf8"));
let compared = 0;
let identical = 0;
const standardDiffs = [];
for (const name of Object.values(SLIPPI_NAMES)) {
  const moves = vendored[name === "Ice Climbers" ? "Popo" : name];
  for (const [action, key] of Object.entries(STANDARD)) {
    const hitFrames = moves?.[key]?.hitFrames ?? [];
    const ours = extract(name, Number(action), false);
    if (!hitFrames.length || !ours) continue;
    compared++;
    if (sameFrames(ours.windows, hitFrames)) identical++;
    else standardDiffs.push(`${name} ${key}: libmelee ${fmt(ours.windows)}, slippi-js ${fmt(hitFrames)}`);
  }
}

// 2. The getup and ledge attacks, checked against SSBWiki where it has the move.
const ssbwiki = JSON.parse(fs.readFileSync(SSBWIKI, "utf8"));
const out = {
  source:
    "libmelee (https://github.com/altf4/libmelee), licensed LGPL-3.0: melee/framedata.csv, recorded frame by frame from the running game. A frame counts as active when any of the character's four hitbox slots is. Used only where SSBWiki has no page for the move.",
  commit: COMMIT,
  file: "melee/framedata.csv",
  extracted: new Date().toISOString(),
  moves: Object.fromEntries(Object.entries(MOVES).map(([id, [enumName, move]]) => [move, `action state ${id} (${enumName})`])),
  characters: {},
};
let both = 0;
let agree = 0;
const wikiDiffs = [];
const report = [];
for (const name of Object.values(SLIPPI_NAMES)) {
  for (const [action, [, move]] of Object.entries(MOVES)) {
    const ours = extract(name, Number(action), true);
    const label = `${name.padEnd(17)} ${move.padEnd(19)}`;
    if (!ours) {
      report.push(`${label} libmelee has no recording`);
      continue;
    }
    const wiki = ssbwiki.characters[name]?.[move];
    let ssbwikiNote = "no page";
    if (wiki) {
      both++;
      if (sameFrames(ours.windows, wiki.windows)) {
        agree++;
        ssbwikiNote = "same windows";
      } else {
        ssbwikiNote = `different windows: SSBWiki ${fmt(wiki.windows)}`;
        wikiDiffs.push(`${name} ${move}: libmelee ${fmt(ours.windows)}, SSBWiki ${fmt(wiki.windows)}`);
      }
    }
    out.characters[name] ??= {};
    out.characters[name][move] = { windows: ours.windows, totalFrames: ours.totalFrames, ssbwiki: ssbwikiNote };
    report.push(`${label} windows=[${fmt(ours.windows)}] total=${ours.totalFrames}${ours.copies > 1 ? ` (recorded ${ours.copies} times, identical)` : ""}  SSBWiki: ${ssbwikiNote}`);
  }
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
for (const line of report) console.log(line);
console.log(`\nstandard attacks with hit frames in both libmelee and slippi-js: ${compared}, identical frame for frame: ${identical}`);
for (const d of standardDiffs) console.log(`  ${d}`);
console.log(`getup and ledge attacks in both libmelee and SSBWiki: ${both}, same windows: ${agree}`);
for (const d of wikiDiffs) console.log(`  ${d}`);
const entries = Object.values(out.characters).flatMap((c) => Object.values(c));
console.log(`\n${entries.length} entries written to src/data/framedata-libmelee.json, ${entries.filter((e) => e.ssbwiki === "no page").length} of them for moves SSBWiki has no page for`);
