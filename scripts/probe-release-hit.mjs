// A thrown fighter hit by another fighter's swing on the frame their throw lets go: whose is the credit?
//
// The projectile reading (scripts/probe-release-projectile.mjs; resolveViaReleaseProjectile) found a projectile's hit on
// the frame the throw lets go taking the credit from the thrower, the damage the release and the projectile together.
// 20260804T171447 f4257 is the same frame with a fighter's swing: a Marth's down throw let go of a Captain Falcon on
// its frame 14 as a Luigi's Green Missile hit him, 10.00, freezing 4 -- a largest hit of 3 to 5, the release's 5 and the
// Luigi's 5 -- and the record names the Luigi.
//
// This takes every hit on the scoreable replays on a fighter in a thrown state the frame before, whose thrower -- the
// one in the matching throw state nearest them -- reached the throw's release frame on this frame (as throwLetGo reads
// it), the thrown fighter freezing afresh; and asks which other fighters connected on that frame, and whom the record
// names. A fighter connected if they froze afresh, unhurt, in a state that can land a hit -- or traded: were hurt on
// that frame with one of their own move's damage windows out on it (the counter one frame on, as every damage test
// reads it), as f4257's Luigi was, hit by the thrown Captain Falcon's body for 6.00 as his missile landed.
//
// Reads the frame cache. Usage: node scripts/probe-release-hit.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { getSubactionIndex, getMoveDamageWindows, getThrowReleaseDamage } from "../src/framedata.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const throwRelease = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "throw-release.json"), "utf8"));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const PAIRS = { 0xef: 0xdb, 0xf0: 0xdc, 0xf1: 0xdd, 0xf2: 0xde };
const inRange = (s, [a, b]) => s >= a && s <= b;
const DAMAGE_RANGE = [0x4b, 0x5b];
const GUARD_RANGE = [0xb2, 0xb6];
const GRABBING_RANGE = [0xd4, 0xde];
const REBOUND_STATES = [0xed, 0xee];
const countdown = (now, was) => (was?.hitlagRemaining ?? 0) > 0 && now?.hitlagRemaining === was.hitlagRemaining - 1;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !countdown(now, was);
const oneFrameOn = (post) => post.actionStateCounter + (post.hitlagRemaining >= 2 ? 0 : 1);
function damagesOut(name, post) {
  const windows = getMoveDamageWindows(name, post.actionStateId);
  if (!windows?.totalFrames) return [];
  const at = oneFrameOn(post) % windows.totalFrames;
  return windows.windows.filter((w) => at >= w.start && at <= w.end).map((w) => w.damage);
}

function letGo(F, k, t, name) {
  const was = F[k - 1]?.players[t]?.post;
  if (!was) return null;
  const sub = getSubactionIndex(name, was.actionStateId);
  const release = sub == null ? null : throwRelease.characters?.[name]?.[sub]?.[0];
  if (release == null) return null;
  let rate = null;
  for (let s = k - 1; s > k - 40; s--) {
    const a = F[s]?.players[t]?.post;
    const b = F[s - 1]?.players[t]?.post;
    if (!a || !b || a.actionStateId !== was.actionStateId || b.actionStateId !== was.actionStateId) break;
    const step = a.actionStateCounter - b.actionStateCounter;
    if (step > 0) {
      rate = step;
      break;
    }
  }
  if (rate === null) return null;
  return was.actionStateCounter + ((was.hitlagRemaining ?? 0) >= 2 ? 0 : rate) >= release - 0.01;
}

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was || now.hitlagRemaining == null || !fresh(now, was)) continue;
      const throwState = PAIRS[was.actionStateId];
      if (throwState === undefined) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const throwers = idxs.filter((t) => t !== v && F[k - 1].players[t]?.post?.actionStateId === throwState);
      if (!throwers.length) continue;
      const dist = (t) => Math.hypot(F[k - 1].players[t].post.positionX - was.positionX, F[k - 1].players[t].post.positionY - was.positionY);
      const thrower = throwers.sort((a, b) => dist(a) - dist(b))[0];
      if (letGo(F, k, thrower, nameOf.get(thrower)) !== true) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null) continue;
      const how = new Map();
      for (const x of idxs) {
        if (x === v || x === thrower) continue;
        const a = F[k].players[x]?.post;
        const b = F[k - 1].players[x]?.post;
        if (!a || !b || !fresh(a, b)) continue;
        if (hitDamage(a, b) > 0.001) {
          const out = damagesOut(nameOf.get(x), b);
          if (out.length) how.set(x, { kind: "traded", out });
          continue;
        }
        const s = a.actionStateId;
        if (inRange(s, DAMAGE_RANGE) || inRange(s, GUARD_RANGE) || REBOUND_STATES.includes(s) || inRange(s, GRABBING_RANGE)) continue;
        how.set(x, { kind: "connected", out: damagesOut(nameOf.get(x), { ...a, hitlagRemaining: 2 }) });
      }
      const connectors = [...how.keys()];
      const kinds = [...new Set([...how.values()].map((h) => h.kind))].sort().join("+") || "none";
      const who = truth === thrower ? "the record names the thrower" : how.has(truth) ? `the record names the one who ${how.get(truth).kind}` : "the record names somebody else";
      bump(`${connectors.length} other(s), ${kinds} | ${who}`);
      const release = getThrowReleaseDamage(nameOf.get(thrower), F[k - 1].players[thrower].post.actionStateId);
      if (LIST && connectors.length) lines.push(`${how.has(truth) ? "hit    " : truth === thrower ? "thrower" : "other  "} ${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)} hl${now.hitlagRemaining}: thrower P${thrower} (${nameOf.get(thrower)}) release ${release}, ${connectors.map((x) => `P${x} (${nameOf.get(x)}) ${how.get(x).kind} st${F[k - 1].players[x].post.actionStateId}->${F[k].players[x].post.actionStateId} hl${F[k].players[x].post.hitlagRemaining} out [${how.get(x).out.join(",")}]`).join(", ")}; record P${truth}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits on a thrown fighter frozen afresh on the frame the throw lets go`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 80)) console.log("  " + line);
