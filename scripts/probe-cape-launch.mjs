// A cape hit's launch: is it the cape's fixed speed rather than the knockback formula's?
//
// Mario's and Dr. Mario's side specials (states 345 and 346, SpecialS and SpecialAirS: ftmario.c's table at 79b13a3) make
// hitboxes with element 10, HitElement_Cape (lb/forward.h at 79b13a3; the disc table names it "cape", stored as "10"
// until 24 Oct 2026). A hit with that element is turned around rather than launched: ftCo_8008EC90 hands it to ftCo_800C3538, which -- unless the victim's
// x2222_b2 is set or their x2071_b0_3 is 9 to 11 -- calls ftCo_800C3598 and skips the launch. That one sets the launch
// at a fixed speed along the hitbox's angle: ftCommonData x64C for an airborne victim, x650 for a grounded one laid along
// the floor (ftCo_DamageSong.c, ftCo_0C35.c, ftCo_Damage.c at 79b13a3). Off the disc (scripts/read-ftcommondata.mjs):
// x64C 2.0, x650 2.25. 20221221T182304 f5284: a Jigglypuff hit by a Mario's cape left at exactly 2.0000 at 70 degrees --
// the hitbox's 110 with x signed by the side she was on and not negated again -- where the formula gives about 3.1.
//
// This takes every hit with real damage on a victim frozen afresh where a Mario or Dr. Mario in one of those states
// within 30 units froze afresh too, and counts by whether the recorded launch is the cape's air speed, its ground speed
// on a flat floor (2.25 x |cos 110|), either combined with the victim's last launch, or neither; whom the record names;
// and how an answers directory has it.
//
// Reads the frame cache. Usage: node scripts/probe-cape-launch.mjs <answers dirs, comma-separated> [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { combinedLaunchRange, LAUNCH_DECAY } from "../src/knockback.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayIndex, replaysWith } from "./lib/replay-index.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const LIST = args.includes("--list");
const plain = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]));
const [answersDir, folder] = plain;
const ROOT = folder ?? "D:/Slippi/doubles";
const answers = new Map();
for (const d of (answersDir ?? "").split(",").filter(Boolean)) for (const f of fs.readdirSync(d)) for (const a of JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))) answers.set(`${a[0]}:${a[1]}:${a[2]}`, a);
const dir = fc.cacheDir(path.join(here, ".."));
const CAPERS = ["Mario", "Dr. Mario"];
const CAPE_STATES = [345, 346];
const AIR = 2.0;
const GROUND = 2.25 * Math.abs(Math.cos((110 * Math.PI) / 180));
const near = (a, b) => Math.abs(a - b) <= 2e-4 * Math.max(1, b);
const fresh = (now, was) => (now.hitlagRemaining ?? 0) > 0 && !(was.hitlagRemaining > 0 && now.hitlagRemaining === was.hitlagRemaining - 1);
const tally = new Map();
const lines = [];
// Only the replays with a Mario or a Dr. Mario in them, from the index (scripts/lib/replay-index.mjs), in walk order.
for (const { file } of replaysWith(replayIndex(ROOT).slice(FROM, LIMIT), "Mario", "Dr. Mario")) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  if (!idxs.some((i) => CAPERS.includes(nameOf.get(i)))) continue;
  const label = replayLabel(path.basename(file));
  const stamp = label.match(/\d{8}T\d{6}/)?.[0];
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = F[k - 1].players[v]?.post;
      if (!now || !was || !(hitDamage(now, was) > 0.5) || !fresh(now, was)) continue;
      const capers = idxs.filter((c) => {
        if (c === v || !CAPERS.includes(nameOf.get(c))) return false;
        const a = F[k].players[c]?.post, b = F[k - 1].players[c]?.post;
        return a && b && CAPE_STATES.includes(b.actionStateId) && fresh(a, b) && Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY) <= 30;
      });
      if (!capers.length) continue;
      const c = capers[0];
      const rec = [now.selfInducedSpeeds?.attackX ?? 0, now.selfInducedSpeeds?.attackY ?? 0];
      const old = [was.selfInducedSpeeds?.attackX ?? 0, was.selfInducedSpeeds?.attackY ?? 0];
      const measured = Math.hypot(rec[0], rec[1]);
      const range = combinedLaunchRange(rec, old, LAUNCH_DECAY);
      const within = (s) => !!range && s >= range.low - 1e-4 && s <= range.high + 1e-4;
      const shape = near(measured, AIR) ? "the air speed" : near(measured, GROUND) ? "the ground speed" : within(AIR) || within(GROUND) ? "combined" : "neither";
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const a = answers.get(`${stamp}:${k}:${v}`);
      const verdict = !a ? "unscored" : a[5] == null ? "open" : a[5] === a[4] ? "right" : "wrong";
      const who = truth === c ? "the caper" : truth == null ? "nobody" : "another";
      const key = `launch ${shape} | record names ${who} | ${verdict}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
      if (LIST) lines.push(`${key} | ${label} f${k} P${v} +${hitDamage(now, was).toFixed(2)} launch ${measured.toFixed(4)} (${rec.map((x) => x.toFixed(3)).join(", ")}) old ${Math.hypot(old[0], old[1]).toFixed(3)}; ${nameOf.get(c)} P${c} st${F[k - 1].players[c].post.actionStateId}:${F[k - 1].players[c].post.actionStateCounter}; truth ${truth == null ? "-" : "P" + truth}${a?.[5] != null ? ` answer P${a[5]} by ${a[6]}` : ""}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: hits beside a Mario or Dr. Mario caping, both frozen afresh`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(80)} ${n}`);
for (const l of lines) console.log("  " + l);
