// Which of a move's damages a hit deals, by the frame of the move it landed on.
//
// Move timing and exact damage ask whether a move could have dealt a hit's damage, and both ask it of
// the whole move: getMoveDamageRange and getMoveHitboxDamages give every damage its hitboxes carry.
// The disc says more. Each window a subaction script opens carries the damage on its hitbox while it
// is out (scripts/extract-hitboxes.mjs), so Fox's neutral aerial deals 12 on frames 4-7 and 9 from 8
// to 31, and a 12 landed on frame 20 is not his (getMoveDamageWindows, src/framedata.mjs). Before a
// rule reads it, the windows have to line up with the replays' counter frame for frame: 2e found some
// of the script's windows a frame off.
//
// A hitbox that connects freezes its owner on that frame, so the attacker's animation counter on the
// frame their freeze begins is the frame that hit (scripts/audit-hit-windows.mjs). This takes every
// labelled hit whose victim froze fresh, not held or thrown, with the record's attacker the only other
// fighter freezing fresh, not hit themselves and not shielding; and asks which windows are out on that
// counter, and on the frames either side of it, and whether one of their damages, at either of the
// attacker's stale factors (src/staleMoves.mjs), is the damage the victim took -- for a smash, anywhere
// from that up to its full charge (getSmashCharge), the charge not being read here. The attacker is
// the character the frame records: read off the settings, a Sheik who had turned into Zelda had
// Zelda's forward and down smashes looked up in Sheik's windows, and looked a frame or three off.
//
// Measured over every scoreable replay (10 Oct 2026, walk indices 1700-2999): of 143,451 hits a
// damage of the move fits, 143,421 are fitted by a window out on the counter the attacker froze on
// -- 99.98%, smashes 14,689 of 14,701. Of the other thirty, seventeen have no window out on that
// counter: sixteen are Sheik's chain (349, 352), whose window the script leaves open and the
// animation length closes two frames before the hits, and one a Falco forward throw. Thirteen have
// windows out, none of whose damages fits: twelve deal the window's own damage at a stale factor
// the simulator does not give (Sheik's down smash 13 at 0.91, 0.84, 0.74...; Fox's up smash 18 at
// 0.96, 0.90, 0.89; one Pikachu down smash), which the move's whole set fitted only as a weaker
// hitbox charged; and one Jigglypuff forward aerial dealt 10 a frame past the window that carries
// it. So the windows line up with the counter frame for frame, with no offset (OUTSTANDING.md 2e,
// "The damage on the frame the move is on").
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-window-damage.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveDamageWindows, getMoveHitboxDamages, getSmashCharge } from "../src/framedata.mjs";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import { createStaleMoves, moveIdOf } from "../src/staleMoves.mjs";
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
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const staleMoves = createStaleMoves(resolveAttacker);

const SMASH_MOVE_IDS = [10, 11, 12];
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const GUARD = (s) => s >= 0xb2 && s <= 0xb6;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const TOLERANCE = 0.011; // resolveAttacker's EXACT_DAMAGE_TOLERANCE
const OFFSETS = [-2, -1, 0, 1, 2];

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
// "Character state" -> { fits, wrong, none, offsets: Map(offset -> n) } for the hits the counter's windows miss.
const byMove = new Map();
const lines = [];
let games = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  // The character the frame records: a Sheik who has transformed is looked up in Zelda's tables.
  const name = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, chars).get(j))?.name;
  const P = (fr, j) => fr?.players?.[j]?.post;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = P(F[k], v);
      const was = P(F[k - 1], v);
      if (!now || !was || !fresh(now, was)) continue;
      const dealt = hitDamage(now, was);
      if (!(dealt > 0.001)) continue;
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v || !idxs.includes(truth)) continue;
      const freezing = idxs.filter((j) => j !== v && P(F[k], j) && P(F[k - 1], j) && fresh(P(F[k], j), P(F[k - 1], j)));
      if (freezing.length !== 1 || freezing[0] !== truth) continue;
      const aNow = P(F[k], truth);
      const aWas = P(F[k - 1], truth);
      if (hitDamage(aNow, aWas) > 0.001 || GUARD(aNow.actionStateId)) continue;
      const who = name(F[k], truth);
      const state = aNow.actionStateId;
      const moveId = moveIdOf(who, state);
      if (moveId == null || moveId === 1) continue;
      const windows = getMoveDamageWindows(who, state);
      if (!windows) {
        bump("no disc windows for the move");
        continue;
      }
      const all = getMoveHitboxDamages(who, state) ?? [];
      const factors = [
        staleMoves.factor(F, k, idxs, chars, truth, moveId),
        staleMoves.factor(F, k, idxs, chars, truth, moveId, { beforeOwnAttack: true, stateFrame: k }),
      ].filter((f) => f != null);
      const charge = SMASH_MOVE_IDS.includes(moveId) ? (getSmashCharge(who, state)?.multiplier ?? 1) : 1;
      const fits = (damage) =>
        factors.some((f) => {
          const landed = Math.fround(damage * f);
          return dealt >= landed - TOLERANCE && dealt <= landed * charge + TOLERANCE;
        });
      if (!all.some(fits)) {
        bump("no damage of the move fits");
        continue;
      }
      const several = (charge > 1 ? "a smash, " : "") + (new Set(all).size > 1 ? "several damages" : "one damage");
      const T = windows.totalFrames;
      const counter = aNow.actionStateCounter ?? 0;
      const out = (o) => {
        const frame = (((counter + o) % T) + T) % T;
        return windows.windows.filter((w) => frame >= w.start && frame <= w.end).map((w) => w.damage);
      };
      const at = Object.fromEntries(OFFSETS.map((o) => [o, out(o)]));
      const fitAt = Object.fromEntries(OFFSETS.map((o) => [o, at[o].some(fits)]));
      if (fitAt[0]) {
        bump(`${several} | fits a window out on the counter`);
        continue;
      }
      const status = at[0].length ? "windows out on the counter, none of their damages fits" : "no window out on the counter";
      const fitting = OFFSETS.filter((o) => o !== 0 && fitAt[o]);
      bump(`${several} | ${status}, fits at ${fitting.length ? fitting.map((o) => (o > 0 ? "+" : "") + o).join(" ") : "no frame within 2"}`);
      const moveKey = `${who} ${state}`;
      const row = byMove.get(moveKey) ?? { n: 0, offsets: new Map() };
      row.n++;
      const label = fitting.length ? fitting.join(",") : "none";
      row.offsets.set(label, (row.offsets.get(label) ?? 0) + 1);
      byMove.set(moveKey, row);
      if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${dealt.toFixed(2)}: P${truth} ${who} st ${state} counter ${counter}; out there ${JSON.stringify(at[0])}, all ${JSON.stringify(all)}; factors ${factors.map((f) => f.toFixed(2)).join("/")}; fits at ${label}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT} (${games} games); a labelled hit's damage against the windows out on its attacker's counter`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(110)} ${String(n).padStart(7)}`);
console.log("\nthe moves whose counter's windows miss, by the offsets that fit:");
for (const [key, row] of [...byMove].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) console.log(`  ${key.padEnd(28)} ${String(row.n).padStart(5)}  ${[...row.offsets].map(([o, n]) => `${o}: ${n}`).join("  ")}`);
for (const line of lines.slice(0, 80)) console.log("  " + line);
if (lines.length > 80) console.log(`  ... and ${lines.length - 80} more`);
