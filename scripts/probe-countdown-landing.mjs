// Does a hitbox land while its owner's freeze only counts down?
//
// Fighter_procCollResolve (src/melee/ft/fighter.c, doldecomp/melee 79b13a3) sets a fighter's hitlag from the damage
// they dealt that frame (dmg.x1914 -> ftCommon_CalcHitlag), overwriting what was left of it, so a hit landed by an
// attacker already frozen ought to restart their freeze where the replay can see it. ownHitlag's comment in
// src/resolveAttacker.mjs records the opposite -- second victims caught by a hitbox "while the attacker was still
// frozen from the first" -- which is why it accepts a freeze still counting down as a hit of one's own.
//
// This takes every hit on the scoreable replays that freezes its victim afresh with damage, the attacker named by the
// record (attackerByInstance), and asks what that attacker's own freeze did on the frame: started or restarted
// (fresh), only counted down (was frozen, one less now), or nothing (not frozen) -- and whether they were hurt on it.
// For the countdowns it lists the attacker's state now and when their freeze began, and who was hurt when it began.
//
// Reads the frame cache. Usage: node scripts/probe-countdown-landing.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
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
const countdown = (now, was) => (was?.hitlagRemaining ?? 0) > 0 && now?.hitlagRemaining === was.hitlagRemaining - 1;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && !countdown(now, was);

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || now.hitlagRemaining == null) continue;
      if (!(hitDamage(now, was) > 0.001) || !fresh(now, was)) continue;
      const t = attackerByInstance(F, k, v, idxs);
      if (t == null || t === v) continue;
      const a = F[k].players[t]?.post;
      const b = F[k - 1]?.players[t]?.post;
      if (!a || !b) continue;
      const hurt = hitDamage(a, b) > 0.001 ? "hurt" : "unhurt";
      const kind = fresh(a, b) ? "fresh" : countdown(a, b) ? "countdown" : "not frozen";
      bump(`${kind.padEnd(10)} ${hurt}`);
      if (kind === "countdown" && hurt === "unhurt") {
        let s = k - 1;
        for (; s > k - 40; s--) if (fresh(F[s].players[t]?.post, F[s - 1]?.players[t]?.post)) break;
        const startHurt = idxs.filter((i) => i !== t && F[s]?.players[i]?.post && F[s - 1]?.players[i]?.post && hitDamage(F[s].players[i].post, F[s - 1].players[i].post) > 0.001);
        const st = F[s]?.players[t]?.post ?? {};
        bump(`  countdown unhurt: ${a.actionStateId === st.actionStateId ? "same state as at its start" : "another state"}, ${startHurt.length ? "somebody hurt at its start" : "nobody hurt at its start"}`);
        if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${hitDamage(now, was).toFixed(2)} hl${now.hitlagRemaining}: P${t} st${a.actionStateId}:${a.actionStateCounter} hl ${b.hitlagRemaining}->${a.hitlagRemaining}, froze f${s} (${k - s} back) st${st.actionStateId}, hurt then ${startHurt.map((i) => `P${i}`).join(",") || "-"}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: hits freezing their victim afresh, by what the named attacker's own freeze did`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(90)} ${String(n).padStart(7)}`);
for (const line of lines.slice(0, 80)) console.log("  " + line);
