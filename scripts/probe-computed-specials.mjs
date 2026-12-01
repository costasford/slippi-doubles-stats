// How the chain answers the hits of the specials whose damage is computed as they run.
//
// Donkey Kong's Giant Punch (its base + 2 a swing), Marth's Shield Breaker short of a full charge
// (7 + 5 a step), Jigglypuff's Rollout (trunc(3 x (2 + its speed))) and Kirby's spit star (the
// swallowed fighter's kirby_b_star_damage) deal damage no hitbox table carries (OUTSTANDING.md 2e,
// "Damage the hitbox tables do not carry"), so exact damage, move timing and the split cannot match
// them, while the launch rules read them since aee9754. This takes the answers a harness run wrote
// (SDS_ANSWERS) and, for every labelled hit whose record's attacker was in one of those states -- or
// whose victim took a star, a fighter beside them in ThrownKirbyStar or ThrownCopyStar -- tallies
// the chain's answer, by move: right, wrong or open, and by which method.
//
// Reads the frame cache for the states. Names replays by Slippi's timestamp or a hash.
//
// Usage: node scripts/probe-computed-specials.mjs <answers dir> [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const ANSWERS = args[0];
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => i > 0 && !a.startsWith("--"))[0] ?? "D:/Slippi/doubles";
if (!ANSWERS) {
  console.error("usage: node scripts/probe-computed-specials.mjs <answers dir> [--list] [folder]");
  process.exit(2);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

// The states, from each character's motion-state enum (src/melee/ft/kinds/*/forward.h at 800752f).
const MOVES = {
  "Donkey Kong": { states: [372, 373, 377, 378], move: "Giant Punch" },
  Marth: { states: [343, 347], move: "Shield Breaker short of a full charge" },
  Jigglypuff: { states: [346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363], move: "Rollout" },
};
const STAR_STATES = [290, 291];

const answers = new Map();
for (const f of fs.readdirSync(ANSWERS)) {
  if (!f.startsWith("answers-instance")) continue;
  for (const [label, frame, victim, kind, truth, answer, method] of JSON.parse(fs.readFileSync(path.join(ANSWERS, f), "utf8"))) {
    if (kind !== "labelled") continue;
    const list = answers.get(label) ?? [];
    list.push({ frame, victim, truth, answer, method });
    answers.set(label, list);
  }
}
const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT)) {
  const label = replayLabel(path.basename(file));
  const hits = answers.get(label);
  if (!hits) continue;
  const g = fc.read(dir, file);
  const F = g.frames;
  const settingsChars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, settingsChars).get(j))?.name;
  for (const { frame: k, victim, truth, answer, method } of hits) {
    if (truth == null || !F[k] || !F[k - 1]) continue;
    const a = F[k].players?.[truth]?.post;
    const aw = F[k - 1].players?.[truth]?.post;
    if (!a || !aw) continue;
    const state = hitDamage(a, aw) > 0.001 ? aw.actionStateId : a.actionStateId;
    const name = nameOn(F[k], truth);
    let what = MOVES[name]?.states.includes(state) ? `${name}'s ${MOVES[name].move}` : null;
    if (!what && name === "Kirby") {
      const star = Object.keys(F[k].players).map(Number).some((j) => j !== victim && j !== truth && STAR_STATES.includes(F[k].players[j]?.post?.actionStateId));
      if (star) what = "Kirby's spit star";
    }
    if (!what) continue;
    const outcome = answer == null ? "open" : answer === truth ? "right" : "wrong";
    bump(`${what.padEnd(48)} | ${outcome}${outcome === "open" ? "" : ` (${method})`}`);
    const v = F[k].players[victim].post;
    const vw = F[k - 1].players[victim].post;
    if (LIST && outcome !== "right") lines.push(`${outcome.padEnd(5)} ${label} f${k} P${victim} +${hitDamage(v, vw).toFixed(2)} by P${truth} ${what} st${state}${answer != null ? `; answered P${answer} by ${method}` : ""}`);
  }
}
console.log(`labelled hits by the specials whose damage is computed as they run, and the chain's answer (${ANSWERS})`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(80)} ${String(n).padStart(5)}`);
for (const line of lines) console.log("  " + line);
