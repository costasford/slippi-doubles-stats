// What a fighter carried by a Donkey Kong takes as the carry ends.
//
// Donkey Kong's forward throw lifts its victim onto his back (the carried fighter in ShoulderedWait to
// ShoulderedTurn, 266-270; ftCo_Shouldered.c at 79b13a3). Its throw command writes a release hitbox, slot 1 --
// 10 damage, angle 361, growth 100, weight-set 30, read off the disc (src/framedata.mjs getThrowHitboxes, state
// 219) -- and when the carried fighter mashes free, ftCo_Shouldered_Anim ~~applies the stored release hitbox
// (xDF4[1]) to the Donkey Kong and to them alike~~ *gives each the other's xDF4[1] (corrected 31 Oct 2026, read off
// ftCo_Shouldered.c at doldecomp 598987c and 79b13a3): the Donkey Kong takes the carried fighter's own slot 1, an
// unstaled 10 that PlDk.dat subaction 262, TDonkeyThrowF, wrote on them as they entered ThrownF, and then
// ftCo_8009C744 lets them go with his, this release hitbox, staled by his move 53; both credited to him on the
// carried fighter alone (ftColl_80078710), nothing naming anyone for his 10 (src/resolveAttacker.mjs,
// resolveViaCargoBreakout)*, through Fighter_UnkTakeDamage_8006CC30: damage and knockback
// with no hitlag. This takes every hit on the scoreable replays where the victim was carried the frame before
// and is not now, and asks whether the damage is the release's 10, whether the victim froze, and whether the
// record names the Donkey Kong that carried them.
//
// Reads the frame cache. Usage: node scripts/probe-cargo-release.mjs [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const LIST = args.includes("--list");
const ROOT = args.find((a) => !a.startsWith("--")) ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const SHOULDERED = [266, 270];
const DONKEY_KONG = 1;
const RELEASE = 10;
const inRange = (s, [a, b]) => s >= a && s <= b;

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(1700, 3000)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !inRange(was.actionStateId, SHOULDERED) || inRange(now.actionStateId, SHOULDERED)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) {
        bump("carry ended, no damage");
        continue;
      }
      const froze = (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining);
      const carriers = idxs.filter((i) => i !== v && chars.get(i) === DONKEY_KONG && Math.hypot((F[k - 1].players[i]?.post?.positionX ?? 1e9) - was.positionX, (F[k - 1].players[i]?.post?.positionY ?? 1e9) - was.positionY) < 30);
      const truth = attackerByInstance(F, k, v, idxs);
      const release = Math.abs(dealt - RELEASE) <= 0.006 ? "the release's 10" : `${dealt.toFixed(2)}`;
      const who = truth == null ? "no record" : carriers.length === 1 && carriers[0] === truth ? "the record names the carrier" : "the record names somebody else";
      bump(`carry ended with damage | ${release === "the release's 10" ? release : "not 10"} | ${froze ? "froze" : "no freeze"} | ${who}`);
      if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(3)} ${froze ? "froze" : "no freeze"} st ${was.actionStateId}->${now.actionStateId}: carriers ${carriers.map((c) => `P${c}`).join(",") || "-"}, record ${truth == null ? "-" : `P${truth}`}`);
    }
  }
}
console.log("replays 1700-3000: a fighter carried by a Donkey Kong, the carry ending");
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(90)} ${String(n).padStart(5)}`);
for (const line of lines) console.log("  " + line);
