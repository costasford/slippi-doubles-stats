// A thrown fighter hit by a projectile on the frame their throw lets go: whose is the credit?
//
// A throw lets go of its victim in the thrower's animation update, on the frame its script runs command 20 with
// index 0 (ftCo_800DD724; src/data/throw-release.json, read off the disc). Two hits on the scoreable replays show a
// projectile landing on the thrown fighter on that frame, the fighter taking the release and the projectile together,
// freezing for the projectile's hit, and the record naming the projectile's owner: 20260722T115750 f4913, a Sheik's
// down throw letting go on 36 of a Peach a Falco laser hit, 5.67 = 2.67 + 3.00, freezing 4; and 20260722T104617
// f10197, a Falco's down throw letting go on 33 of a Fox a Sheik needle hit, 4.00, freezing 4. The order would
// explain it -- the release writing the thrower's credit, then the projectile's hit resolving later in the frame and
// writing its own -- but that is a hypothesis from two hits.
//
// This takes every hit on the scoreable replays on a fighter in a thrown state the frame before, whose thrower's
// animation reached the throw's release frame on this frame (the counter on the frame before plus a frame at the
// throw's rate, none while frozen, as src/resolveAttacker.mjs's throwLetGo reads it), and asks: did a projectile or
// item of somebody else's vanish or change state beside the victim, did the victim freeze afresh, and whom does the
// record name -- the thrower, the item's owner, or somebody else.
//
// Reads the frame cache. Usage: node scripts/probe-release-projectile.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { getSubactionIndex } from "../src/framedata.mjs";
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
// Thrown states and the throw each answers (PAIRS in src/resolveAttacker.mjs): ThrownF..ThrownLw by ThrowF..ThrowLw.
const PAIRS = { 0xef: 0xdb, 0xf0: 0xdc, 0xf1: 0xdd, 0xf2: 0xde };
const countdown = (now, was) => (was?.hitlagRemaining ?? 0) > 0 && now?.hitlagRemaining === was.hitlagRemaining - 1;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !countdown(now, was);
const ITEM_RADIUS = 30;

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
  const counter = was.actionStateCounter + ((was.hitlagRemaining ?? 0) >= 2 ? 0 : rate);
  return counter >= release - 0.01 ? true : false;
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
      if (!now || !was || now.hitlagRemaining == null) continue;
      const throwState = PAIRS[was.actionStateId];
      if (throwState === undefined) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      const thrower = idxs.find((t) => t !== v && F[k - 1].players[t]?.post?.actionStateId === throwState);
      if (thrower === undefined) continue;
      const released = letGo(F, k, thrower, nameOf.get(thrower));
      if (released !== true) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null) continue;
      // Somebody else's item beside the victim that vanished or changed state on the frame.
      const after = new Map((F[k].items ?? []).map((it) => [it.spawnId, it]));
      const owners = new Set();
      for (const it of F[k - 1].items ?? []) {
        if (it.owner == null || it.owner === v || it.owner === thrower) continue;
        const later = after.get(it.spawnId);
        if (later && later.state === it.state) continue;
        if (Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) > ITEM_RADIUS) continue;
        owners.add(it.owner);
      }
      const froze = fresh(now, was) ? "froze afresh" : "no fresh freeze";
      const item = owners.size === 1 ? "another's item spent beside them" : owners.size ? "several owners' items" : "no other item";
      const who = truth === thrower ? "the record names the thrower" : owners.has(truth) ? "the record names the item's owner" : "the record names somebody else";
      bump(`${item} | ${froze} | ${who}`);
      if (LIST && owners.size) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)} hl${now.hitlagRemaining}: thrower P${thrower} (${nameOf.get(thrower)}), item owners ${[...owners].map((o) => `P${o}`).join(",")}; record P${truth}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits on a thrown fighter on the frame their throw lets go (by the disc's release frame)`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(100)} ${String(n).padStart(6)}`);
for (const line of lines.slice(0, 60)) console.log("  " + line);
