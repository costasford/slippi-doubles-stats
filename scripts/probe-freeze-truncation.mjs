// What a victim's freeze is computed from: the hit's landed float, truncated.
//
// ftColl_80076640 keeps the largest truncated damage of a frame's hits in x183C_applied, and
// Fighter_procCollResolve freezes the victim for ftCommon_CalcHitlag of it (ftcoll.c, fighter.c and
// ftcommon.c, read through gh api at 79b13a3). The damage is the float32 the hit lands -- its
// hitbox's damage times the attacker's stale factor -- and a staled hit often lands a hair under a
// whole number: a Fox back aerial at 0.79999995 lands 11.9999990, which the percent shows as
// 12.000000, and freezes 6, trunc 11's. So the replay's percent difference cannot say which side of
// a whole number the damage was on, and the rules read it one way or the other.
//
// This asks, of every one-hit frame, which reading gives the freeze: trunc of the attacker's exact
// float, the rules' trunc(sum - 0.005) (the lower), or the nearest whole number (the upper). A
// one-hit frame here: the record names the attacker, who is the only other fighter freezing fresh
// on the frame and is not hurt on it; the victim is not held or thrown, and not crouching
// (Squat to SquatRv) on the frame or the one before, the crouch reading being its own question --
// which the second part asks: of victims crouching the frame before (or after), by state, how many
// froze in full and how many two thirds. The game shortens the freeze where the victim's motion
// state is Squat or SquatWait when the hit resolves (ftCommon_CalcHitlag), not SquatRv.
// The attacker's options are every hitbox damage of their state at both of their stale factors
// (src/staleMoves.mjs), a smash left out (its charge is not known); the frame counts where an
// option equals the damage to within 1e-4, the percent's float noise being ~3e-5 under 512%.
//
// Measured over every scoreable replay (9 Oct 2026, at e8a40f8 with the two-hit-freeze work
// uncommitted, which this does not read): of 126,815 one-hit frames whose matching options agree
// on one freeze, trunc of the exact float gives it on 126,349. 463 of the 466 others froze two
// thirds of it, each victim the frame before in a state a crouch can begin from -- standing,
// walking, landing, the end of an attack, a getup, a tech, a roll -- which fits a crouch begun on
// the hit's frame, in neither frame's post state (inferred, not checked: OUTSTANDING.md 2e); 3
// are not understood. Near a whole number, the lower reading is wrong on 28,162 of the 64,892
// frames the exact float gives right -- every fresh multiple of 3, and every one short -- and the
// upper on 45 of the 88 whose float landed just under one, every one long.
//
// And the crouch, the same frames otherwise: of victims in Squat the frame before, 1,082 froze two
// thirds of the exact float and 219 in full; in SquatWait, 898 and 161; in SquatRv, 0 and 162, the
// state the game does not shorten for. So the crouch read off the frame before is wrong both ways --
// 380 of 2,360 crouching then froze in full (the crouch left on the hit's frame, inferred as above),
// and the 463 above froze two thirds without -- and a freeze test can be off by the crouch either way.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-freeze-truncation.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveHitboxes } from "../src/framedata.mjs";
import { hitDamage } from "../src/magnifyingGlass.mjs";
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
const CROUCH = (s) => s >= 0x27 && s <= 0x29;
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const GUARD = (s) => s >= 0xb2 && s <= 0xb6;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
// ftCommon_CalcHitlag on a whole damage D: (int)((int)(D/3 + 3) x mul), mul 1.5 for an electric hit.
const hitlagFor = (D, electric) => Math.trunc(Math.trunc(D * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));
const lowerOf = (d) => (d - 0.005 <= 0 ? 0 : Math.trunc(d - 0.005) || 1);
const upperOf = (d) => (d < 0.005 ? 0 : Math.floor(d + 0.005) || 1);

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const twoThirdsFrom = new Map();
const crouchRows = new Map();
const CROUCH_NAMES = { 0x27: "Squat", 0x28: "SquatWait", 0x29: "SquatRv" };
let noOption = 0;
let games = 0;
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (j) => characters.getCharacterInfo(chars.get(j))?.name;
  const P = (fr, j) => fr?.players?.[j]?.post;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = P(F[k], v);
      const was = P(F[k - 1], v);
      if (!now || !was || !fresh(now, was)) continue;
      const sum = hitDamage(now, was);
      if (!(sum > 0.001)) continue;
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) continue;
      const crouchAround = CROUCH(was.actionStateId) || CROUCH(now.actionStateId);
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v || !idxs.includes(truth)) continue;
      const freezing = idxs.filter((j) => j !== v && P(F[k], j) && P(F[k - 1], j) && fresh(P(F[k], j), P(F[k - 1], j)));
      if (freezing.length !== 1 || freezing[0] !== truth) continue;
      const aNow = P(F[k], truth);
      const aWas = P(F[k - 1], truth);
      if (hitDamage(aNow, aWas) > 0.001 || GUARD(aNow.actionStateId)) continue;
      const moveId = moveIdOf(name(truth), aNow.actionStateId);
      if (moveId == null || moveId === 1 || SMASH_MOVE_IDS.includes(moveId)) continue;
      const boxes = (getMoveHitboxes(name(truth), aNow.actionStateId) ?? []).filter((b) => typeof b.damage === "number" && b.damage > 0);
      if (!boxes.length) continue;
      const factors = [
        staleMoves.factor(F, k, idxs, chars, truth, moveId),
        staleMoves.factor(F, k, idxs, chars, truth, moveId, { beforeOwnAttack: true, stateFrame: k }),
      ].filter((f) => f != null);
      const matched = [];
      for (const box of boxes)
        for (const f of factors) {
          const landed = Math.fround(box.damage * f);
          if (Math.abs(landed - sum) <= 1e-4) matched.push({ landed, electric: box.element === "electric", f });
        }
      if (!matched.length) {
        noOption++;
        continue;
      }
      const predictions = [...new Set(matched.map((m) => hitlagFor(Math.trunc(m.landed) || 1, m.electric)))];
      const observed = now.hitlagRemaining;
      if (crouchAround) {
        if (predictions.length > 1) continue;
        const how = predictions[0] === observed ? "full" : Math.trunc(predictions[0] * (2 / 3)) === observed ? "twoThirds" : "neither";
        const key = CROUCH(was.actionStateId) ? `${CROUCH_NAMES[was.actionStateId]} the frame before${CROUCH(now.actionStateId) ? ", crouching after" : ""}` : "not crouching before, crouching after";
        const row = crouchRows.get(key) ?? { full: 0, twoThirds: 0, neither: 0 };
        row[how]++;
        crouchRows.set(key, row);
        continue;
      }
      const electric = matched.some((m) => m.electric);
      const nearest = Math.round(sum);
      const band =
        Math.abs(sum - nearest) >= 0.005
          ? "not near a whole number"
          : matched.every((m) => m.landed < Math.round(m.landed))
            ? "near one, the float just under it"
            : matched.every((m) => m.landed >= Math.round(m.landed))
              ? "near one, the float at or over it"
              : "near one, the options either side";
      let exact;
      if (predictions.length > 1) exact = "options disagree";
      else if (predictions[0] === observed) exact = "exact float RIGHT";
      else if (Math.trunc(predictions[0] * (2 / 3)) === observed) {
        exact = "froze 2/3 of the exact";
        twoThirdsFrom.set(was.actionStateId, (twoThirdsFrom.get(was.actionStateId) ?? 0) + 1);
      } else exact = "exact float wrong";
      const lower = hitlagFor(lowerOf(sum), electric) === observed ? "right" : hitlagFor(lowerOf(sum), electric) < observed ? "short" : "long";
      const upper = hitlagFor(upperOf(sum), electric) === observed ? "right" : hitlagFor(upperOf(sum), electric) < observed ? "short" : "long";
      bump(`${band.padEnd(36)} ${exact.padEnd(24)} lower ${lower.padEnd(6)} upper ${upper}`);
      if (LIST && exact === "exact float wrong")
        lines.push(`${replayLabel(path.basename(file))} f${k} P${v}: +${sum.toFixed(6)} froze ${observed}; P${truth} ${name(truth)} st${aNow.actionStateId} lands ${matched.map((m) => `${m.landed.toPrecision(9)}${m.electric ? " electric" : ""} at ${m.f.toPrecision(8)}`).join(", ")} -> ${predictions.join("/")}`);
    }
  }
}
console.log(`${games} games, replays ${FROM}-${LIMIT}; one-hit frames, the record's attacker the only fighter freezing fresh, the victim not crouching or held (${noOption} more where no option equals the damage):`);
for (const [key, n] of [...tally].sort((a, b) => (a[0] < b[0] ? -1 : 1))) console.log(`  ${String(n).padStart(7)}  ${key}`);
console.log(`  froze 2/3 of the exact float, by the victim's state the frame before: ${[...twoThirdsFrom].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s}:${n}`).join(" ")}`);
console.log(`victims crouching on the frame before or after, the same frames otherwise -- froze in full, two thirds, neither:`);
for (const [key, r] of [...crouchRows].sort()) console.log(`  ${key.padEnd(44)} ${String(r.full).padStart(6)} ${String(r.twoThirds).padStart(6)} ${String(r.neither).padStart(6)}`);
for (const line of lines) console.log("  " + line);
