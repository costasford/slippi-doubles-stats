// Zelda and Sheik transform: how often is a player not the character the settings name?
//
// The resolver reads each player's character once, from the game's settings, and looks every
// move up by it (characterByIndex in src/resolveAttacker.mjs, and the stale queue's names in
// src/staleMoves.mjs). Zelda and Sheik turn into each other with their down special, and a
// player who does stays the new character -- across a death too: in one replay a player who
// picked Sheik turned into Zelda in the air at f2085, came back from a death at f2259 as
// Zelda, and caught two fighters with Zelda's forward aerial sourspot, 10, which the resolver
// weighed as Sheik's 13 (OUTSTANDING.md 2e, the ceiling at 1.01).
//
// The replay says which character a fighter is on every frame. Byte 0x07 of each post-frame
// is the fighter's `kind`, offset 0x04 (Slippi's Recording/SendGamePostFrame.asm at fcf47f1):
// Melee's own character id, the decomp's FighterKind (ft/forward.h at 5e8cad2; 7 Sheik, 19
// Zelda), where the settings carry the character-select id (19 Sheik, 18 Zelda). slippi-js
// parses it as internalCharacterId; the frame cache does not keep it.
//
// So this reads it straight from each replay, stepping through the event stream the way
// src/replayFlags.mjs does, and reads the Game Start block's characters and slot types in the
// same pass, at the offsets slippi-js reads them. It looks at every player of every replay,
// not only those who picked Zelda or Sheik: does anybody's character change mid-game, from
// what to what, for how many frames. A player's own character is the byte on their first
// frame -- no table of ids is typed in here -- and the table of select id against first-frame
// byte is printed, so a player who started as somebody other than their pick would show.
//
// Then, in the replays where somebody's character changes, it reads the frame cache and
// counts the hits that involve a changed player -- dealt by one or taken by one -- classified
// as scripts/validate-instance-truth.mjs classifies them: glass ticks and self-hits out, then
// labelled, broken or flinchless, with the attacker the attack-instance record names, or
// lastHitBy where a replay is too old to carry the record. It does not ask the resolver
// anything. And it joins HEAD's lists -- the whole collection's errors and open hits, the
// residue ledger, replays 1-600's errors -- to say which of those involve a changed player.
//
// Two self-checks, because the rest stands on them: the Game Start read is compared with
// slippi-js's own parse on a spread of replays, and the character byte with slippi-js's
// internalCharacterId on every frame of the first replay where it changes.
//
// Replays are printed by scripts/lib/replay-label.mjs, never by name. The list of replays
// where a character changes goes to --out, under .cache, which is not committed.
//
// What it found over every replay, 3 Oct 2026, is in OUTSTANDING.md 8h, "The character byte".
//
// Usage: node scripts/probe-transformations.mjs [folder] [--from N] [--limit N] [--list]
//          [--arm .cache/full-split] [--ledger .cache/ledger-full-split.json]
//          [--precision .cache/precision-0-600-split/precision-errors.json]
//          [--out .cache/transformations.json]
// --limit is an end index, as everywhere here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SlippiGame, calcDamageTaken } from "@slippi/slippi-js/node";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { isBeingHit } from "../src/doublesFlinchless.mjs";
import { isMagnifyingGlassTick } from "../src/magnifyingGlass.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const VALUED = ["--from", "--limit", "--arm", "--ledger", "--precision", "--out"];
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
};
const FROM = Number(opt("--from", 0));
const LIMIT = Number(opt("--limit", Infinity));
const ROOT = args.find((a, i) => !a.startsWith("--") && !VALUED.includes(args[i - 1])) ?? "D:/Slippi/doubles";
const ARM = opt("--arm", path.join(repo, ".cache", "full-split"));
const LEDGER = opt("--ledger", path.join(repo, ".cache", "ledger-full-split.json"));
const PRECISION = opt("--precision", path.join(repo, ".cache", "precision-0-600-split", "precision-errors.json"));
const OUT = opt("--out", path.join(repo, ".cache", "transformations.json"));
const LIST = args.includes("--list");
// Replays 1-600 are walk indices 0-599, the ones scripts/validate-precision.mjs scores.
const PRECISION_END = 600;
// How many frames after a change of character a hit counts as landing near it.
const NEAR_FLIP = 10;

// The harness's walk, in its order (scripts/validate-instance-truth.mjs).
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const EVENT_PAYLOADS = 0x35;
const GAME_START = 0x36;
const POST_FRAME = 0x38;
// The Game Start slot type slippi-js leaves out of settings.players (slpParser: type !== 3).
const EMPTY_SLOT = 3;

// One pass over a replay's events, by the sizes its first event declares: the Game Start
// block's version, select ids and slot types (slippi-js's slpReader: character at 0x65, slot
// type at 0x66, 0x24 a port; version at 0x1-0x3), and the character byte of every
// non-follower post-frame (port at 0x5, follower at 0x6, character at 0x7). Where a frame
// was recorded more than once -- a rollback -- the last copy wins, as in slippi-js.
function scan(file) {
  const buf = fs.readFileSync(file);
  let pos = buf[0] === 0x7b ? 15 : 0;
  let length = pos === 0 ? buf.length : buf.readInt32BE(pos - 4);
  if (!(length > 0)) length = buf.length - pos;
  const end = Math.min(buf.length, pos + length);
  if (buf[pos] !== EVENT_PAYLOADS) return null;
  const payload = buf[pos + 1];
  const sizes = new Map([[EVENT_PAYLOADS, payload]]);
  for (let i = 0; i + 2 < payload - 1; i += 3) sizes.set(buf[pos + 2 + i], buf.readUInt16BE(pos + 3 + i));
  let start = null;
  const byFrame = new Map(); // frame -> [port 0..3]
  while (pos < end) {
    const size = sizes.get(buf[pos]);
    if (size == null || pos + size >= buf.length) break;
    if (buf[pos] === GAME_START && !start) {
      start = { version: [buf[pos + 1], buf[pos + 2], buf[pos + 3]], players: [] };
      for (let port = 0; port < 4; port++) {
        if (buf[pos + 0x66 + port * 0x24] !== EMPTY_SLOT) start.players.push({ port, external: buf[pos + 0x65 + port * 0x24] });
      }
    } else if (buf[pos] === POST_FRAME && !buf[pos + 6]) {
      const frame = buf.readInt32BE(pos + 1);
      let row = byFrame.get(frame);
      if (!row) byFrame.set(frame, (row = [null, null, null, null]));
      row[buf[pos + 5]] = buf[pos + 7];
    }
    pos += size + 1;
  }
  return start ? { ...start, byFrame } : null;
}

const atLeast = (version, min) => {
  for (let i = 0; i < 3; i++) if (version[i] !== min[i]) return version[i] > min[i];
  return true;
};
const bump = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

// -- Every replay: whose character changes, and the select id against the first frame's byte.
const files = walk(ROOT).slice(FROM, LIMIT);
const nameCount = new Map();
for (const file of files) bump(nameCount, path.basename(file));
const tally = { replays: 0, unreadable: 0, notDoubles: 0, doubles: 0, scoreable: 0, startChecked: 0 };
// Both tables are kept by era as well -- the 3.16.0-or-later replays the accuracy figures are
// measured over, and the older ones -- since which characters a figure speaks for depends on it.
const pickAgainstFirst = new Map(); // "era|select id -> first byte" -> players
const framesByByte = new Map(); // "era|byte" -> player-frames, every player of every doubles replay
const replaysByByte = new Map(); // "era|byte" -> replays it appears in
const changed = [];
const START_CHECK_EVERY = Math.max(1, Math.floor(files.length / 25));
for (let j = 0; j < files.length; j++) {
  const file = files[j];
  tally.replays++;
  let s = null;
  try {
    s = scan(file);
  } catch {
    s = null;
  }
  if (!s) {
    tally.unreadable++;
    continue;
  }
  if (j % START_CHECK_EVERY === 0) {
    const settings = new SlippiGame(file).getSettings();
    const theirs = `${settings.slpVersion} ${settings.players.map((p) => `${p.playerIndex}:${p.characterId}`).join(" ")}`;
    const ours = `${s.version.join(".")} ${s.players.map((p) => `${p.port}:${p.external}`).join(" ")}`;
    if (theirs !== ours) throw new Error(`Game Start misread on ${replayLabel(file)}: ${ours}, slippi-js ${theirs}`);
    tally.startChecked++;
  }
  // Doubles only, as the harnesses have it.
  if (s.players.length < 3) {
    tally.notDoubles++;
    continue;
  }
  tally.doubles++;
  const scoreable = atLeast(s.version, [3, 16, 0]);
  if (scoreable) tally.scoreable++;
  const era = scoreable ? "3.16+" : "older";
  const frameNumbers = [...s.byFrame.keys()].sort((a, b) => a - b);
  const seen = new Set();
  const ports = [];
  for (const { port, external } of s.players) {
    let first = null;
    let last = null;
    let framesAsOther = 0;
    const changes = [];
    for (const f of frameNumbers) {
      const c = s.byFrame.get(f)[port];
      if (c == null) continue;
      bump(framesByByte, `${era}|${c}`);
      seen.add(c);
      if (first === null) first = c;
      if (last !== null && c !== last) changes.push({ frame: f, from: last, to: c });
      if (c !== first) framesAsOther++;
      last = c;
    }
    if (first !== null) bump(pickAgainstFirst, `${era}|${external} -> ${first}`);
    ports.push({ port, external, first, changes, framesAsOther });
  }
  for (const c of seen) bump(replaysByByte, `${era}|${c}`);
  if (ports.some((p) => p.changes.length)) changed.push({ file, name: path.basename(file), label: replayLabel(file), index: FROM + j, version: s.version.join("."), scoreable, ports, byFrame: s.byFrame });
}

// -- The character byte against slippi-js's own parse, every frame of the first changed replay.
let byteCheck = "no replay changes character, so nothing to check";
if (changed.length) {
  const rep = changed[0];
  const frames = new SlippiGame(rep.file).getFrames();
  let compared = 0;
  for (const key of Object.keys(frames)) {
    const f = frames[key];
    for (const i of Object.keys(f.players ?? {})) {
      const post = f.players[i]?.post;
      if (!post) continue;
      const ours = rep.byFrame.get(f.frame)?.[Number(i)];
      if (ours !== post.internalCharacterId) throw new Error(`character byte misread on ${rep.label} f${f.frame} P${i}: ${ours}, slippi-js ${post.internalCharacterId}`);
      compared++;
    }
  }
  byteCheck = `agrees with slippi-js's internalCharacterId on all ${compared} post-frames of ${rep.label}`;
}

// A player is "changed" on a frame when their byte there is not their first frame's.
const portOf = (rep, port) => rep.ports.find((p) => p.port === port);
const isChanged = (rep, port, frame) => {
  const p = portOf(rep, port);
  const c = rep.byFrame.get(frame)?.[port];
  return p != null && c != null && c !== p.first;
};
const sinceFlip = (rep, port, frame) => {
  const flips = portOf(rep, port)?.changes.filter((c) => c.frame <= frame) ?? [];
  return flips.length ? frame - flips.at(-1).frame : Infinity;
};

// -- The hits in those replays, classified as the instance harness classifies them.
const cacheDir = fc.cacheDir(repo);
const POPULATIONS = ["labelled", "broken", "flinchless", "unrecorded"];
const ERAS = ["scoreable", "replays 1-600", "other pre-3.16"];
const counts = new Map(); // "era|population" -> { hits, onChangedFrame, dealt, taken, noAttacker }
const dealtStates = new Map(); // the changed attacker's state -> hits
let nearFlip = 0;
let uncached = 0;
let settingsDisagree = 0;
for (const rep of changed) {
  const g = fc.read(cacheDir, rep.file);
  if (!g) {
    uncached++;
    continue;
  }
  const ours = rep.ports.map((p) => `${p.port}:${p.external}`).join(" ");
  if (g.settings.players.map((p) => `${p.playerIndex}:${p.characterId}`).join(" ") !== ours) settingsDisagree++;
  const era = rep.scoreable ? "scoreable" : rep.index < PRECISION_END ? "replays 1-600" : "other pre-3.16";
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number).sort((a, b) => a - b)) {
    const f = F[k];
    const prev = F[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      if (!(calcDamageTaken(post, prevPost) > 0)) continue;
      if (isMagnifyingGlassTick(post, prevPost, { frames: F, frameNumber: k, playerIndex: v })) continue;
      const raw = post.lastHitBy;
      if (raw === v && idxs.includes(raw)) continue;
      const labelled = raw !== null && raw !== undefined && idxs.includes(raw) && raw !== v;
      const flinchless = !isBeingHit(post.actionStateId);
      let population = flinchless ? "flinchless" : labelled ? "labelled" : "broken";
      let attacker;
      if (rep.scoreable) {
        // validate-instance-truth.mjs's own test for damage the game recorded no hit for.
        const hl = post.hitlagRemaining ?? 0;
        const prevHl = prevPost.hitlagRemaining ?? 0;
        const twoBack = F[k - 2]?.players[v]?.post;
        const recorded = post.instanceHitBy !== prevPost.instanceHitBy || (twoBack && prevPost.instanceHitBy !== twoBack.instanceHitBy) || (hl > 0 && !(prevHl > 0 && hl < prevHl)) || (prevHl > 0 && hl === 0);
        if (!recorded && !labelled && !flinchless) population = "unrecorded";
        attacker = attackerByInstance(F, k, v, idxs);
      } else {
        attacker = labelled ? raw : null;
      }
      const key = `${era}|${population}`;
      const c = counts.get(key) ?? counts.set(key, { hits: 0, onChangedFrame: 0, dealt: 0, taken: 0, noAttacker: 0 }).get(key);
      c.hits++;
      if (attacker === null || attacker === undefined) c.noAttacker++;
      if (rep.ports.some((p) => isChanged(rep, p.port, k))) c.onChangedFrame++;
      const dealt = attacker != null && isChanged(rep, attacker, k);
      const taken = isChanged(rep, v, k);
      if (dealt) {
        c.dealt++;
        // The frame before, as move timing's projection reads a trade: an attacker hit on the
        // frame they land shows a damage state on it. At f2492 of the replay in the header, the
        // Fox whose jab 2 landed on the Jigglypuff is in 76 on the frame, and in 45 before it.
        bump(dealtStates, prev.players[attacker]?.post?.actionStateId ?? "absent");
      }
      if (taken) c.taken++;
      if ((dealt && sinceFlip(rep, attacker, k) <= NEAR_FLIP) || (taken && sinceFlip(rep, v, k) <= NEAR_FLIP)) nearFlip++;
    }
  }
}

// -- HEAD's lists, joined on file, frame and victim.
const readList = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};
const byName = new Map(changed.filter((r) => nameCount.get(r.name) === 1).map((r) => [r.name, r]));
function involvement(rows) {
  const out = { rows: rows.length, inChangedReplay: 0, truth: 0, guess: 0, victim: 0, anyoneOnFrame: 0, hits: [] };
  for (const r of rows) {
    const rep = byName.get(r.file);
    if (!rep) continue;
    out.inChangedReplay++;
    const truth = r.truth != null && isChanged(rep, r.truth, r.frame);
    const guess = r.guess != null && isChanged(rep, r.guess, r.frame);
    const victim = isChanged(rep, r.victim, r.frame);
    const anyone = rep.ports.some((p) => isChanged(rep, p.port, r.frame));
    if (truth) out.truth++;
    if (guess) out.guess++;
    if (victim) out.victim++;
    if (anyone) {
      out.anyoneOnFrame++;
      out.hits.push(`${rep.label} f${r.frame} victim P${r.victim}${r.cls ? ` [${r.cls}]` : ""}${r.kind ? ` (${r.kind})` : ""}: truth P${r.truth}${truth ? " changed" : ""}, guess ${r.guess != null ? `P${r.guess}` : "open"}${guess ? " changed" : ""}${victim ? ", victim changed" : ""}, ${r.dmg}`);
    }
  }
  return out;
}
const joins = [];
for (const [name, file] of [
  ["errors, whole collection", path.join(ARM, "instance-errors.json")],
  ["open labelled, whole collection", path.join(ARM, "instance-open-labelled.json")],
  ["open broken, whole collection", path.join(ARM, "instance-open.json")],
  ["open flinchless, whole collection", path.join(ARM, "instance-open-flinchless.json")],
  ["residue ledger", LEDGER],
  ["errors, replays 1-600", PRECISION],
]) {
  const rows = readList(file);
  joins.push([name, file, rows ? involvement(rows) : null]);
}

// -- Report.
const sum = (rows) => [...rows].reduce((a, b) => a + b, 0);
console.log(`${tally.replays} replays walked (${ROOT}, from ${FROM}${Number.isFinite(LIMIT) ? ` to ${LIMIT}` : ""}); ${tally.unreadable} unreadable, ${tally.notDoubles} not doubles, ${tally.doubles} doubles, ${tally.scoreable} of them 3.16.0 or later`);
console.log(`self-checks: the Game Start read agrees with slippi-js on ${tally.startChecked} replays; the character byte ${byteCheck}`);
const ofEra = (map, era, key) => map.get(`${era}|${key}`) ?? 0;
const keysOf = (map) => [...new Set([...map.keys()].map((k) => k.slice(k.indexOf("|") + 1)))];
console.log(`\nselect id -> first frame's character byte, players (a select id with two bytes is a player who started as somebody else):`);
console.log(`  ${"".padEnd(10)} ${"3.16+".padStart(7)} ${"older".padStart(7)}`);
for (const key of keysOf(pickAgainstFirst).sort((a, b) => Number(a.split(" ")[0]) - Number(b.split(" ")[0]))) console.log(`  ${key.padEnd(10)} ${String(ofEra(pickAgainstFirst, "3.16+", key)).padStart(7)} ${String(ofEra(pickAgainstFirst, "older", key)).padStart(7)}`);
console.log(`\ncharacter byte -> player-frames and replays, every player of every doubles replay:`);
console.log(`  ${"byte".padStart(4)}  ${"3.16+ frames".padStart(12)} ${"replays".padStart(7)}  ${"older frames".padStart(12)} ${"replays".padStart(7)}`);
for (const c of keysOf(framesByByte).sort((a, b) => a - b)) console.log(`  ${String(c).padStart(4)}  ${String(ofEra(framesByByte, "3.16+", c)).padStart(12)} ${String(ofEra(replaysByByte, "3.16+", c)).padStart(7)}  ${String(ofEra(framesByByte, "older", c)).padStart(12)} ${String(ofEra(replaysByByte, "older", c)).padStart(7)}`);

const transitions = new Map();
for (const rep of changed) for (const p of rep.ports) for (const ch of p.changes) bump(transitions, `${p.external}: ${ch.from} -> ${ch.to}`);
const changedPlayers = sum(changed.map((r) => r.ports.filter((p) => p.changes.length).length));
console.log(`\n${changed.length} replays where a player's character changes mid-game (${changed.filter((r) => r.scoreable).length} of them 3.16.0 or later, ${changed.filter((r) => !r.scoreable && r.index < PRECISION_END).length} in replays 1-600), ${changedPlayers} players, ${sum(changed.map((r) => sum(r.ports.map((p) => p.framesAsOther))))} player-frames spent as another character`);
console.log(`changes, by select id: byte before -> after`);
for (const [key, n] of [...transitions].sort()) console.log(`  ${key.padEnd(14)} ${n}`);

console.log(`\nhits in those replays (${uncached} not in the frame cache; ${settingsDisagree} whose cached settings disagree with the scan):`);
console.log(`  ${"era".padEnd(15)} ${"population".padEnd(11)} ${"hits".padStart(7)} ${"no attacker".padStart(12)} ${"on a changed frame".padStart(19)} ${"dealt by changed".padStart(17)} ${"taken by changed".padStart(17)}`);
for (const era of ERAS)
  for (const population of POPULATIONS) {
    const c = counts.get(`${era}|${population}`);
    if (c) console.log(`  ${era.padEnd(15)} ${population.padEnd(11)} ${String(c.hits).padStart(7)} ${String(c.noAttacker).padStart(12)} ${String(c.onChangedFrame).padStart(19)} ${String(c.dealt).padStart(17)} ${String(c.taken).padStart(17)}`);
  }
console.log(`  dealt or taken within ${NEAR_FLIP} frames after that player's change: ${nearFlip}`);
console.log(`  hits dealt by a changed player, by their state the frame before: ${[...dealtStates].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s}:${n}`).join(" ")}`);

console.log(`\nHEAD's lists, joined on file, frame and victim (a hit counts where its replay has a change and somebody is changed on its frame):`);
for (const [name, file, j] of joins) {
  if (!j) {
    console.log(`  ${name}: ${file} not readable`);
    continue;
  }
  console.log(`  ${name} (${j.rows}): ${j.inChangedReplay} in a replay with a change, ${j.anyoneOnFrame} on a changed frame -- truth changed ${j.truth}, guess changed ${j.guess}, victim changed ${j.victim}`);
  for (const line of j.hits) console.log(`    ${line}`);
}
const ambiguous = changed.filter((r) => nameCount.get(r.name) > 1).length;
if (ambiguous) console.log(`  (${ambiguous} changed replays share a file name with another replay and were left out of the joins)`);

if (LIST) {
  console.log(`\nthe replays, by walk index:`);
  for (const rep of changed) {
    const who = rep.ports.filter((p) => p.changes.length).map((p) => `P${p.port} picked ${p.external}, first ${p.first}: ${p.changes.map((c) => `f${c.frame} ${c.from}->${c.to}`).join(", ")} (${p.framesAsOther} frames as another)`);
    console.log(`  ${String(rep.index).padStart(4)} ${rep.label} v${rep.version}${rep.scoreable ? " scoreable" : ""}  ${who.join("; ")}`);
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(changed.map(({ byFrame, ...rest }) => rest), null, 1));
console.log(`\nthe ${changed.length} replays written to ${OUT}`);
