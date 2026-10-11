// A fighter Kirby spits out is a star whose own hitbox hits whoever it flies into.
//
// ftCo_ThrownKirby.c (doldecomp/melee at 800752f) gives the spat fighter's hitbox, x914[0], their
// own co_attrs.kirby_b_star_damage (src/data/kirby-star-damage.json, off the disc), and the hit is
// Kirby's: in the residue ledger's 20260730T161734 f8378 a Luigi spat into a Sheik dealt her his 17
// and froze 8 carrying it, while the Kirby did not freeze (OUTSTANDING.md 2e, "Damage the hitbox
// tables do not carry"). Nothing here models it, and the freeze rule hands such a hit to the frozen
// star.
//
// This asks, of every labelled hit where the victim froze fresh and a fighter beside them (40 units)
// was a star on the frame or the one before (ThrownKirbyStar or ThrownCopyStar, ftCommon/forward.h,
// 290-291): whether the damage is that fighter's star damage, whether the star froze fresh too, and
// who the record names -- a Kirby, the star, or somebody else.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-kirby-star.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const starData = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "kirby-star-damage.json"), "utf8"));
const starOf = (name) => starData.damage[name] ?? starData.damage[starData.aliases?.[name]] ?? null;
const STAR_STATES = [290, 291];
const fresh = (n, w) => !!n && n.hitlagRemaining > 0 && !(w?.hitlagRemaining != null && n.hitlagRemaining === w.hitlagRemaining - 1);

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const settingsChars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, settingsChars).get(j))?.name;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !fresh(now, was)) continue;
      const damage = hitDamage(now, was);
      if (!(damage > 0.001)) continue;
      const stars = idxs.filter((j) => {
        if (j === v) return false;
        const s = F[k].players[j]?.post;
        const sw = F[k - 1].players[j]?.post;
        if (!s || !sw) return false;
        if (!STAR_STATES.includes(s.actionStateId) && !STAR_STATES.includes(sw.actionStateId)) return false;
        return Math.hypot(s.positionX - now.positionX, s.positionY - now.positionY) <= 40;
      });
      if (!stars.length) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const j of stars) {
        const star = starOf(nameOn(F[k], j));
        const exact = star != null && Math.abs(damage - star) < 0.011;
        const froze = fresh(F[k].players[j].post, F[k - 1].players[j].post);
        const who = truth === j ? "the star" : nameOn(F[k], truth) === "Kirby" ? "a Kirby" : "somebody else";
        bump(`damage ${exact ? "the star's" : "not the star's"} | star ${froze ? "froze" : "did not freeze"} | record names ${who}`);
        lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${damage.toFixed(2)}: star P${j} ${nameOn(F[k], j)} (${star}) ${froze ? "froze" : "no freeze"}; record P${truth} ${nameOn(F[k], truth)} st${F[k].players[truth]?.post?.actionStateId}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; labelled hits with a Kirby's star beside a victim who froze fresh`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(70)} ${String(n).padStart(5)}`);
for (const line of lines) console.log("  " + line);
