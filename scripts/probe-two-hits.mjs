// Two hits on one frame: does the larger knockback name the attacker the record names?
//
// When two hits land on a fighter on one frame, Melee credits one of them, and the decomp
// says which: ftColl_8007A06C computes every hit logged against the victim that frame and
// keeps the one with the largest knockback (ties to the earlier entry), and the credit,
// the angle and the launch all come from that one. Every entry is computed through
// ftColl_80079AB0 against the same percent -- the whole-number percent before the frame
// plus all of the frame's damage (x1838_percentTemp) -- and with the hitbox's own damage
// as charged but not staled (unk_count, ftColl_8007ABD0), which is what section 2c
// measured too. So on a two-hit frame the credited attacker should be the one whose hit
// carried the larger knockback, which is not necessarily the one that dealt more damage.
//
// Two tests of that, on each two-hit frame:
//
//   (A) each candidate's knockback over their move's hitboxes at the frame's percent; a
//       candidate whose smallest exceeds every other's largest is the predicted pick.
//   (B) which candidates' hitboxes predict the launch the victim actually took (section
//       2c's comparison, within 3%): only the winning hit's knockback reaches them.
//
// And one thing on the side: where several candidates fit the launch with one same
// knockback -- the same move, often the same character -- whether the record names the
// lowest port. ftColl_8007A06C gives a tie to the earlier entry in the hit log, so if the
// log fills in port order the lower port wins every exact tie. A hypothesis about the
// log's order, not something read in the decomp.
//
// Two modes:
//
//   residue     the residue ledger's two-hit frames (scripts/census-residue.mjs --json),
//               with the named attacker and a wrong guess always among the candidates --
//               a diagnosis of the hits the rules miss.
//   population  every hit the attack-instance record names an attacker for, over every
//               scoreable replay, where the victim's freeze or two fresh attackers show
//               more than one hit. Candidates are chosen as a rule would have to choose
//               them, without the truth: every other fighter who froze fresh on the frame
//               or clanked on it. This is the test that counts -- the residue shows what a
//               rule would fix and is blind to what it would break (CLAUDE.md, the
//               error-list trap).
//
// A candidate hit on this very frame, or whose attack clanked on it (ReboundStop,
// 0xed-0xee), is read at their state before it, as resolveViaMoveHitFrame projects them.
// Not modelled: smash charge, electric hits, items as the second source.
//
// --strict adds what launchFitsBoxes and the mechanisms already established know: a
// fitting hitbox must not deal more, staled to the floor, than the victim took (its damage
// floor); a candidate in a guard state froze from a hit on their shield and did not attack;
// and a frame where the victim was held or thrown and their holder launched is left alone,
// because there the launch is the holder's slot-1 hitbox (ftCo_800DE854) while the credit
// stays with whoever's hit won.
//
// A reading of "the freeze shows more than one hit", off unless asked, tested on the split first
// (scripts/probe-two-source-split.mjs, OUTSTANDING.md 2e):
//
//   --electric also counts a freeze longer than one plain, uncrouched hit of the sum at its nearest
//     whole number, but not one electric hit of the sum at either reading, crouched or not (the
//     crouch read off the frame before is wrong both ways: scripts/probe-freeze-truncation.mjs),
//     where a candidate has an electric hitbox: ftColl_8007A06C takes the freeze's multiplier from the credited hit's
//     element (ftcoll.c at 79b13a3), so an electric credited hit freezes the victim past what any
//     plain reading allows. The population mode counts apart the hits only it admits.
//     Measured as resolveViaTwoHitLaunch is built (--strict, every scoreable replay, 9 Oct 2026):
//     12 more hits admitted, the launch fitting one candidate on 7 -- the record's attacker on
//     all 7, a Fox's Shine or a Captain Falcon's knee each time -- and the wrong picks the same
//     10 as without it; of the other five, three are transfer frames, left alone.
//
// Two readings of the sum, because the game truncates each hit's landed float and a staled hit
// often lands a hair under a whole number: a Fox back aerial at 0.79999995 lands 11.9999990, which
// the percent shows as 12.000000, and freezes 6. The test's trunc(sum - 0.005) is wrong only ever
// short -- every fresh multiple of 3 -- which "fewer than one hit" can afford, and "longer than one"
// cannot (scripts/probe-freeze-truncation.mjs measures it).
//
// Tried and dropped: --whole-fix, the nearest whole number for the test as well. Every scoreable
// replay: it admitted 170 hits, and the launch picked one candidate on 65 of them, two wrongly.
// Of the 65, 46 are one staled hit by the record's attacker, its exact float equal to the sum, just
// under the whole number, and freezing as trunc of it gives -- one of the two wrong picks among them
// (20260629T193435 f1521, a Falco down aerial at 0.74999994: 8.9999990, froze 5) -- and the other
// wrong pick is a staled throw's (20260806T194202 f3715, a Peach back throw's 9.00 freezing 5, the
// launch fitting a Fox who was hit on the frame himself). Ten integer sums no single hit explains,
// and the seven others were the electric reading's.
//
// Reads the frame cache only. Names a replay by Slippi's timestamp, or a hash where the
// file was renamed (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-two-hits.mjs <ledger.json> [--list] [folder]
//        node scripts/probe-two-hits.mjs --population [--from N --limit N] [--list] [--electric] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js/node";
import { getMoveHitboxes } from "../src/framedata.mjs";
import { knockbackUnits, weightOf, KNOCKBACK_TO_SPEED, CROUCH_CANCEL, CROUCH_CANCEL_STATES, SILENT_BELOW_SPEED, LAUNCH_DECAY } from "../src/knockback.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const LIST = args.includes("--list");
const POPULATION = args.includes("--population");
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const positional = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]));
const ledgerFile = POPULATION ? null : positional[0];
const ROOT = (POPULATION ? positional[0] : positional[1]) ?? "D:/Slippi/doubles";
if (!POPULATION && !ledgerFile) {
  console.error("usage: node scripts/probe-two-hits.mjs <ledger.json> [--list] [folder]\n       node scripts/probe-two-hits.mjs --population [--from N --limit N] [--list] [folder]");
  process.exit(2);
}
const TOLERANCE = 0.03;
const REBOUND_STATES = [0xed, 0xee];
const STRICT = args.includes("--strict");
const GUARD = [0xb2, 0xb6];
const HELD_LINKED = [0xdf, 0xe4];
const HOLDING_LINKED = [0xd4, 0xd9];
const THROW_STATES = [0xdb, 0xdc, 0xdd, 0xde];
const THROWN_STATES = [0xef, 0xf0, 0xf1, 0xf2];
const inRange = (s2, [lo, hi]) => s2 >= lo && s2 <= hi;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const oneHitFreeze = (whole, crouching) => {
  const base = Math.trunc(whole * Math.fround(1 / 3) + 3);
  return crouching ? Math.trunc(base * (2 / 3)) : base;
};
const envDamage = (d) => (d <= 0 ? 0 : Math.trunc(d) || 1);
const ELECTRIC = args.includes("--electric");
const nearestWhole = (d) => (d < 0.005 ? 0 : Math.floor(d + 0.005) || 1);
const electricFreeze = (whole, crouching) => {
  const scaled = Math.trunc(Math.trunc(whole * Math.fround(1 / 3) + 3) * 1.5);
  return crouching ? Math.trunc(scaled * (2 / 3)) : scaled;
};

/** Everything both modes ask of one victim on one frame. `always` are candidates regardless. */
function assess(game, k, v, always = []) {
  const F = game.frames;
  const P = (t, j) => F[t]?.players?.[j]?.post;
  const nameOf = (j) => characters.getCharacterInfo(game.settings.players.find((p) => p.playerIndex === j)?.characterId)?.name ?? "?";
  const vNow = P(k, v);
  const vWas = P(k - 1, v);
  const sum = vNow.percent - vWas.percent;
  const percent = Math.trunc(vWas.percent) + sum;
  const weight = weightOf(nameOf(v));
  const squat = [0x27, 0x28].includes(vWas.actionStateId);
  // A range, Squat through SquatRv, as launchFitsBoxes reads it (src/knockback.mjs).
  const crouch = inRange(vWas.actionStateId, CROUCH_CANCEL_STATES) ? CROUCH_CANCEL : 1;
  const sp = vNow.selfInducedSpeeds;
  const measured = sp ? Math.hypot(sp.attackX ?? 0, sp.attackY ?? 0) : 0;
  const hurt = (j) => !!P(k, j) && !!P(k - 1, j) && P(k, j).percent - P(k - 1, j).percent > 0.001;
  const fresh = (j) => {
    const n = P(k, j);
    const b = P(k - 1, j);
    return !!n && !!b && (n.hitlagRemaining ?? 0) > 0 && (n.hitlagRemaining ?? 0) !== (b.hitlagRemaining ?? 0) - 1;
  };
  const clanked = (j) => !!P(k, j) && !!P(k - 1, j) && REBOUND_STATES.includes(P(k, j).actionStateId) && !REBOUND_STATES.includes(P(k - 1, j).actionStateId);
  const others = game.settings.players.map((p) => p.playerIndex).filter((j) => j !== v && P(k, j) && P(k - 1, j));
  const connected = others.filter((j) => fresh(j) && !hurt(j));
  const victimFroze = fresh(v);
  const shielding = (j) => inRange(P(k, j).actionStateId, GUARD) || inRange(P(k - 1, j).actionStateId, GUARD);
  const ids = others.filter((j) => always.includes(j) || ((fresh(j) || clanked(j)) && !(STRICT && shielding(j))));
  const observed = vNow.hitlagRemaining ?? 0;
  const lower = envDamage(sum - 0.005);
  const upper = nearestWhole(sum);
  const oldTwo = (victimFroze && observed < oneHitFreeze(lower, squat)) || connected.length >= 2;
  const electricCandidate = () => ids.some((j) => (getMoveHitboxes(nameOf(j), hurt(j) || clanked(j) ? P(k - 1, j).actionStateId : P(k, j).actionStateId) ?? []).some((b) => b.element === "electric"));
  const electricTwo =
    ELECTRIC &&
    victimFroze &&
    observed > oneHitFreeze(upper, false) &&
    ![lower, upper].some((D) => [false, true].some((c) => observed === electricFreeze(D, c))) &&
    electricCandidate();
  const freezeSaysTwo = (victimFroze && observed < oneHitFreeze(lower, squat)) || electricTwo;
  const twoHits = freezeSaysTwo || connected.length >= 2;
  const newlyAdmitted = twoHits && !oldTwo;
  // A transfer frame: the victim held or thrown, a holder in the matching state launched.
  const held = inRange(vWas.actionStateId, HELD_LINKED);
  const thrownBy = THROW_STATES[THROWN_STATES.indexOf(vWas.actionStateId)];
  const transferFrame = others.some((j) => {
    const was = P(k - 1, j);
    const now = P(k, j);
    if (!(now.percent > was.percent) || !inRange(now.actionStateId, [0x4b, 0x5b])) return false;
    return held ? inRange(was.actionStateId, HOLDING_LINKED) : thrownBy !== undefined && was.actionStateId === thrownBy;
  });
  const cands = ids.map((j) => {
    const state = hurt(j) || clanked(j) ? P(k - 1, j).actionStateId : P(k, j).actionStateId;
    const boxes = getMoveHitboxes(nameOf(j), state) ?? [];
    const kbs = boxes.map((b) => knockbackUnits(b, b.damage ?? 0, percent, weight)).filter((x) => x != null).map((x) => x * crouch);
    const near = (speed) => speed > 0 && Math.abs(speed - measured) <= TOLERANCE * Math.max(speed, measured) + 0.01;
    const fitsLaunch =
      measured >= SILENT_BELOW_SPEED &&
      boxes.some((b) => {
        const kb = knockbackUnits(b, b.damage ?? 0, percent, weight);
        if (kb == null) return false;
        if (STRICT && b.damage != null && sum < b.damage * 0.55 - 0.01) return false;
        return near(kb * crouch * KNOCKBACK_TO_SPEED) || near(kb * crouch * KNOCKBACK_TO_SPEED - LAUNCH_DECAY);
      });
    return { j, name: nameOf(j), state, lo: kbs.length ? Math.min(...kbs) : null, hi: kbs.length ? Math.max(...kbs) : null, fitsLaunch, fresh: fresh(j) };
  });
  const priced = cands.filter((c) => c.lo != null);
  let aPick = null;
  let aWhy = "noData";
  if (priced.length === cands.length && priced.length >= 2) {
    const clear = priced.filter((c) => priced.every((o) => o === c || c.lo > o.hi));
    aWhy = clear.length === 1 ? "pick" : "overlap";
    if (clear.length === 1) aPick = clear[0].j;
  }
  let bPick = null;
  let bWhy;
  let tiePick = null;
  if (STRICT && transferFrame) bWhy = "transfer";
  else if (measured < SILENT_BELOW_SPEED) bWhy = "silent";
  else {
    const fit = cands.filter((c) => c.fitsLaunch);
    bWhy = fit.length === 1 ? "pick" : fit.length === 0 ? "none" : "several";
    if (fit.length === 1) bPick = fit[0].j;
    if (fit.length > 1 && fit.every((c) => c.lo === c.hi && Math.abs(c.lo - fit[0].lo) < 1e-6)) tiePick = Math.min(...fit.map((c) => c.j));
  }
  return { sum, percent, measured, twoHits, newlyAdmitted, cands, aPick, aWhy, bPick, bWhy, tiePick };
}

const count = { n: 0, a: { right: 0, wrong: 0, overlap: 0, noData: 0 }, b: { right: 0, wrong: 0, several: 0, none: 0, silent: 0, transfer: 0 }, tie: { right: 0, wrong: 0 } };
const record = (r, truth) => {
  count.n++;
  if (r.aWhy === "pick") r.aPick === truth ? count.a.right++ : count.a.wrong++;
  else count.a[r.aWhy]++;
  if (r.bWhy === "pick") r.bPick === truth ? count.b.right++ : count.b.wrong++;
  else count.b[r.bWhy]++;
  if (r.tiePick != null) r.tiePick === truth ? count.tie.right++ : count.tie.wrong++;
};
const fmt = (x) => (x == null ? "-" : x.toFixed(1));
const describe = (label, k, v, r, truth, guess) =>
  `${label} f${k} P${v} took ${r.sum.toFixed(2)} at ${r.percent.toFixed(1)}%, launch ${r.measured.toFixed(3)} | ` +
  r.cands.map((c) => `P${c.j}${c.j === truth ? "*" : ""}${c.j === guess ? "?" : ""} ${c.name} st${c.state} kb ${fmt(c.lo)}-${fmt(c.hi)}${c.fitsLaunch ? " FITS" : ""}${c.fresh ? "" : " (no fresh freeze)"}`).join("  ") +
  `  => A ${r.aPick == null ? "-" : `P${r.aPick}`}, B ${r.bPick == null ? "-" : `P${r.bPick}`}`;
const lines = [];

if (!POPULATION) {
  const hits = JSON.parse(fs.readFileSync(ledgerFile, "utf8")).filter((r) => r.cls === "twoHits");
  const wanted = new Set(hits.map((h) => h.file));
  const fullPath = new Map(walk(ROOT).filter((f) => wanted.has(path.basename(f))).map((f) => [path.basename(f), f]));
  const byOutcome = { wrong: { n: 0, a: 0, b: 0 }, open: { n: 0, a: 0, b: 0 } };
  for (const h of hits) {
    const game = fullPath.has(h.file) ? fc.read(dir, fullPath.get(h.file)) : null;
    if (!game) continue;
    const r = assess(game, h.frame, h.victim, [h.truth, h.guess].filter((x) => x != null));
    record(r, h.truth);
    byOutcome[h.outcome].n++;
    if (r.aPick === h.truth) byOutcome[h.outcome].a++;
    if (r.bPick === h.truth) byOutcome[h.outcome].b++;
    lines.push(`${h.outcome.padEnd(5)} ${describe(replayLabel(h.file), h.frame, h.victim, r, h.truth, h.guess)}`);
  }
  console.log(`${count.n} two-hit frames in the ledger (* the record's attacker, ? the wrong guess)\n`);
  for (const [k2, o] of Object.entries(byOutcome)) console.log(`on the ${o.n} ${k2}: A names the record's attacker on ${o.a}, B on ${o.b}`);
} else {
  const { attackerByInstance } = await import("../src/resolveAttacker.mjs");
  const FROM = opt("--from", 0);
  const LIMIT = opt("--limit", Infinity);
  const atLeast = (v, min) => {
    const a = String(v).split(".").map(Number);
    const b = min.split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
    return true;
  };
  let games = 0;
  var newly = new Map();
  for (const file of walk(ROOT).slice(FROM, LIMIT)) {
    const game = fc.read(dir, file);
    if (!game || !game.settings?.players || game.settings.players.length < 3 || !atLeast(game.settings.slpVersion, "3.16.0")) continue;
    games++;
    const idxs = game.settings.players.map((p) => p.playerIndex);
    const F = game.frames;
    for (const k of Object.keys(F).map(Number)) {
      if (!F[k - 1]) continue;
      for (const v of idxs) {
        const now = F[k]?.players?.[v]?.post;
        const was = F[k - 1]?.players?.[v]?.post;
        if (!now || !was || !(now.percent - was.percent > 0.001)) continue;
        const truth = attackerByInstance(F, k, v, idxs);
        if (truth == null || truth === v) continue;
        const r = assess(game, k, v);
        if (!r.twoHits) continue;
        record(r, truth);
        if (r.newlyAdmitted) {
          const key = r.bWhy === "pick" ? (r.bPick === truth ? "one fits: right" : "one fits: WRONG") : r.bWhy;
          newly.set(key, (newly.get(key) ?? 0) + 1);
          if (LIST && r.bWhy === "pick") lines.push(`NEW B ${r.bPick === truth ? "right" : "WRONG"} ${describe(replayLabel(path.basename(file)), k, v, r, truth, null)}`);
        }
        if (LIST && r.bWhy === "pick" && r.bPick !== truth && !r.newlyAdmitted) lines.push(`B WRONG ${describe(replayLabel(path.basename(file)), k, v, r, truth, null)}`);
      }
    }
  }
  console.log(`${ELECTRIC ? "[--electric] " : ""}${games} scoreable games; ${count.n} hits the record names an attacker for where the frame shows more than one hit (* the record's attacker)`);
  if (ELECTRIC) console.log(`  admitted only by the new reading: ${[...newly.values()].reduce((a, b) => a + b, 0)} -- (B) ${[...newly].map(([key, n]) => `${key} ${n}`).join(", ")}`);
  console.log("");
}
console.log(`(A) larger knockback   right ${count.a.right}, wrong ${count.a.wrong}; ranges overlap ${count.a.overlap}, a candidate without hitbox data ${count.a.noData}`);
console.log(`(B) measured launch    one candidate fits: right ${count.b.right}, wrong ${count.b.wrong}; several fit ${count.b.several}, none fit ${count.b.none}, launch too small to read ${count.b.silent}${STRICT ? `, transfer frames left alone ${count.b.transfer}` : ""}`);
console.log(`    exact ties among the several (one same knockback): the record names the lowest port ${count.tie.right}, another ${count.tie.wrong}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
