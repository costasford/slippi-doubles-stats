// Where the rebuilt stale-move table is off, and what it missed.
//
// src/staleMoves.mjs pushes a move when it sees the damage it dealt land. A hit's damage is its
// hitbox's whole damage times ft_80089118's factor, so where the hitbox is known the damage says what
// the factor was. The window out on the attacker's counter gives the hitbox (getMoveDamageWindows,
// lined up frame for frame by scripts/probe-window-damage.mjs). This takes every labelled hit whose
// victim froze fresh, not held or thrown, with the record's attacker the only other fighter freezing
// fresh, not hit themselves and not shielding, not a smash (its charge unknown), the windows out on
// the counter all one damage; and asks whether that damage at either of the table's factors (now, and
// before the attack's own first push) is the damage taken. Where it is not, it finds the factor that
// is -- 1 less a sum of slot values, to float precision -- and walks back over the attacker's earlier
// freezes in a state of the same move id, since the last KO, to say what each one landed on: a fighter
// who took damage on the frame, a fighter who froze with none in a shield state, one who froze with
// none outside a shield, or nobody frozen beside them at all. A special whose hitbox's damage the game
// writes as it runs is asked at every figure its hitbox can carry (runtimeFigures, below).
//
// Measured over every scoreable replay (11 Oct 2026; .cache/probe-stale-misses.txt): the table gave
// the damage on 85,972 of 86,953 hits, 98.87%, too stale on 623 and too fresh on 254. Shield hits do
// not push, as ftColl_80076CBC says: where the move had hit a shield in the 600 frames before, the
// table that never pushes them gave the damage on 7,003 of 7,123. Read character by character, the
// misses were Donkey Kong's 8.6% and Marth's 3.6% of their hits against 0.1-1% for the rest (replays
// 1700-2100), and, with five of the pushes below in, Kirby's 10.9% over every scoreable replay; and
// traced hit by hit (createStaleMoves' trace hook, each push beside the attack-instance record) they
// were six pushes the game makes and the table did not: a phantom's half; the second of two hits on
// one frame; Donkey Kong's cargo throws; each Dancing Blade swing after the first, a new attack; a
// laser that freezes its victim, fired on the frame it hits; and the release of a fighter held or
// caught by a command grab -- a Kirby's spit, a Falcon's or Ganondorf's up special -- whose damage
// lands with no freeze. With the six (src/staleMoves.mjs, "Pushes the replay does not name"): 86,414
// of 86,953, 99.38%, the misses 877 to 435, and the "unseen landings" columns, which count a
// phantom's half or a second hit since the attacker's last KO, show where they were before.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-stale-misses.mjs [--from N --limit N] [--list [--only <character>]] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveDamageWindows } from "../src/framedata.mjs";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import { attackerByInstance, damageWindowsMadeFor, resolveAttacker } from "../src/resolveAttacker.mjs";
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
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--only"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const staleMoves = createStaleMoves(resolveAttacker);

const SMASH_MOVE_IDS = [10, 11, 12];
// The specials whose hitbox's damage the game writes as they run, so that the window's figure is not what lands, read
// as the resolver's exact damage reads them (computedSpecialDamages in src/resolveAttacker.mjs at 6498afa, its figures
// read off the disc by scripts/read-fighter-attributes.mjs): the hit is asked at every figure the hitbox can carry.
// Donkey Kong's Giant Punch, its base and 2 a swing up to 10 swings (ext_attr +0x2C, +0x30) *(read since 11 Nov 2026 as
// the game writes it, the frame-17 12 staled and cut to an integer plus 2 a swing, asked at the factor tested, the full
// releases at their script's own figure: punchAt, the resolver's punchFigures; OUTSTANDING.md 7a, "The Giant Punch's
// cached figure -- built")*; Marth's Shield Breaker short of a full charge, 7 and 5 a step, four steps (+0x0, +0x4,
// +0x8; ftmarsspecialn.c rewrites the release's hitboxes by ftColl_8007ABD0); Jigglypuff's Rollout, trunc(3 x (2 + its
// speed)), its speed read on the hit's frame and the one before (+0x80, +0x84); Luigi's Green Missile in flight, a
// whole 5 + 0.2333 a charge frame, 5 to 26; and since 11 Nov 2026 Yoshi's Egg Roll, (s32)(3 x (1.5 + |speed|)), at
// least 1, in its two rolling loops, where the frame before was one of them -- its own Anim writes it, before the
// frame's collisions (computedSpecialDamages' EGG_ROLL_STATES; OUTSTANDING.md 7a, "Yoshi's Egg Roll in the computed
// specials -- built"). And one the resolver does not read: Roy's Flare Blade short of a full charge, 6 and 5 a step,
// seven steps -- Marth's function (Roy's motion state table, ftemblem.c, is Marth's callbacks entry for entry;
// CHARGE_RELEASE_STATES in src/framedata.mjs), his ext_attr +0x0, +0x4 and +0x8 read off PlFe.dat at Marth's offsets by
// a scratch copy of scripts/read-fighter-attributes.mjs (.cache/debug/stale-residue/read-roy.mjs, 11 Nov 2026), which
// does not print them.
// ~~Not read here, nor by the resolver: Luigi's Cyclone landed or lifted into the other state keeps that state's
// hitboxes (ftluigispeciallw.c at doldecomp 2f8eab8: both transitions pass Ft_MF_SkipHit with Ft_MF_UpdateCmd), which
// src/framedata.mjs's ENTRY_CARRIED_HITBOX_STATES does not hold, so its hits at the other state's figure stay misses
// here (OUTSTANDING.md 7a, "The stale table's own residue, classified").~~ *Read since (11 Nov 2026): the Cyclone in
// ENTRY_CARRIED_HITBOX_STATES, and a carried run's windows read here, each its maker's, as exact damage reads them
// (damageWindowsMadeFor; OUTSTANDING.md 7a, "Luigi's Cyclone carried, read per window -- built").*
// Measured (11 Nov 2026, at 6498afa without and with this, over every native-record game of both collections, 1,500
// games: .cache/debug/stale-residue/run-probe.sh into probe-before/ and probe-after/): of the 110,450 hits read, 183 are
// such a special; the hits no factor gives the damage of went 137 to 86 -- 45 Marth Shield Breakers, 4 Giant Punches and
// 2 Flare Blades -- those at the table's factor 110,028 to 110,078, and the too-stale misses 188 to 189, the 51st a
// miss of the table's the window's 7 hid (the second set's walk 104 f6087, a Marth's part-charged 12 landing at 0.92
// where the table has 0.91); the too-fresh 97 as they were. 48 of the 86 are the Cyclone's.
const ROLLOUT_STATES = [346, 347, 348, 349, 350, 351, 352, 353, 354, 355, 356, 357, 358, 359, 360, 361, 362, 363];
const GREEN_MISSILE_DAMAGES = [...new Set([...Array(92).keys()].map((n) => Math.trunc(Math.fround(5 + Math.fround(n * Math.fround(0.23333333432674408))))))];
const PUNCH_FIRST_FIGURE = { 372: 12, 377: 12 };
const punchAt = (state, f) => [...Array(11).keys()].map((n) => Math.trunc(Math.fround(PUNCH_FIRST_FIGURE[state] * f)) + 2 * n);
function runtimeFigures(who, state, moveId, D, posts) {
  if (who === "Luigi" && (state === 351 || state === 352) && D === 10) return GREEN_MISSILE_DAMAGES;
  // Yoshi's Egg Roll, as the resolver reads it since 11 Nov 2026 (computedSpecialDamages' EGG_ROLL_STATES).
  if (who === "Yoshi" && (state === 357 || state === 362) && process.env.SDS_NO_EGG_ROLL !== "1" && (posts[1]?.actionStateId === 357 || posts[1]?.actionStateId === 362)) {
    const speed = (post) => Math.abs((post?.actionStateId === 362 ? post?.selfInducedSpeeds?.airX : post?.selfInducedSpeeds?.groundX) ?? 0);
    return [...new Set(posts.filter(Boolean).map((post) => Math.max(1, Math.trunc(Math.fround(3 * Math.fround(1.5 + speed(post)))))))];
  }
  if (moveId !== 18) return null;
  // Donkey Kong's Giant Punch as the resolver reads it since 11 Nov 2026 (punchFigures): asked at the factor tested.
  if (who === "Donkey Kong" && process.env.SDS_NO_PUNCH_CACHE !== "1" && (state === 373 || state === 378)) return null;
  if (who === "Donkey Kong") return PUNCH_FIRST_FIGURE[state] != null && process.env.SDS_NO_PUNCH_CACHE !== "1" ? { punch: state } : [...Array(11).keys()].map((n) => D + 2 * n);
  if (who === "Marth" && D === 7) return [7, 12, 17, 22];
  if (who === "Roy" && D === 6) return [6, 11, 16, 21, 26, 31, 36];
  if (who === "Jigglypuff" && ROLLOUT_STATES.includes(state)) {
    const speed = (post) => Math.abs((post?.selfInducedSpeeds?.groundX || post?.selfInducedSpeeds?.airX) ?? 0);
    return [...new Set(posts.filter(Boolean).map((post) => Math.max(1, Math.trunc(3 * (2 + speed(post))))))];
  }
  return null;
}
const SLOTS = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01];
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const GUARD = (s) => s >= 0xb2 && s <= 0xb6;
const DEAD = (s) => s >= 0 && s <= 10;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
// Every factor a table can give: 1 less the sum of any subset of the slot values (to float32, as
// ft_80089118 subtracts them one at a time; the order does not change a sum of hundredths enough to
// matter at this tolerance).
const FACTORS = new Set();
for (let mask = 0; mask < 512; mask++) {
  let f = 1;
  for (let i = 0; i < 9; i++) if (mask & (1 << i)) f -= SLOTS[i];
  FACTORS.add(Math.round(f * 100) / 100);
}
const TIGHT = 0.006;
// Two hits summed, read off the victim's freeze (SDS_NO_PROBE_TWO_HIT=1 turns it off; the merge session's order of 12
// Nov 2026, the stale table's residue's P3 -- 29 rows the probe called "no factor" because it had no freeze test). The
// game freezes a victim by the frame's largest whole damage (ftColl_80076640's x183C_applied, ftCommon_CalcHitlag:
// floor(d/3 + 3), x1.5 for an electric credit, two thirds crouched, capped at 20), so a fresh freeze no single hit of
// her damage gives, but a smaller whole damage does, is two hits -- the reading of the stale table's twoHitBeside
// (B''), read both ways (a staled hit lands a hair under its whole number). Such a hit is graded against both: the
// credited window's figure A at a factor, and the rest, B, a whole hit (1 to 30) at a stale factor, the larger whole
// part of A and B giving her freeze. A at the table's factor is a hit the table gives; otherwise unread -- a share at
// another factor is no miss, the second hit being unnamed (some share fits at most factors where A at the table's does
// not: main walk 2127 f3312, 28 of them). The other hit is not named: a shot, a needle, an item or another fighter's --
// the 29 rows' were lasers, needles, throw shots and a bomb (OUTSTANDING.md 7a, "The stale table's own residue,
// classified", P3).
const probeTwoHit = process.env.SDS_NO_PROBE_TWO_HIT !== "1";
const hitlagOfWhole = (d, electric, crouched) => {
  const scaled = Math.trunc(Math.trunc(d * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));
  return Math.min(20, crouched ? Math.trunc(scaled * (2 / 3)) : scaled);
};
const freezeGives = (d, h, crouched) => hitlagOfWhole(d, false, crouched) === h || hitlagOfWhole(d, true, crouched) === h;
const wholes = (x) => [...new Set([Math.trunc(x - 0.001), Math.trunc(x), Math.trunc(x + 0.001)])];
const frozenAsTwo = (D, h, crouched) => {
  const ds = wholes(D);
  if (ds.some((d) => freezeGives(d, h, crouched))) return false;
  for (let d = 0; d < Math.max(...ds); d++) if (freezeGives(d, h, crouched)) return true;
  return false;
};

// Landings of this attacker's the table cannot see, over the frames before a hit back to their last
// KO: a phantom's half (a fighter's damage the record credits to them, landing with no fresh freeze),
// and a second hit (the attacker froze fresh beside a fighter who froze fresh with damage the record
// credits to somebody else).
function unseenLandings(F, k, attacker, idxs, P) {
  let phantoms = 0;
  let seconds = 0;
  for (let t = k - 1; t > k - 1800; t--) {
    const a = P(F[t], attacker);
    const aw = P(F[t - 1], attacker);
    if (!a || !aw || DEAD(a.actionStateId)) break;
    for (const j of idxs) {
      if (j === attacker) continue;
      const n = P(F[t], j);
      const w = P(F[t - 1], j);
      if (!n || !w || !(hitDamage(n, w) > 0.001)) continue;
      const credited = attackerByInstance(F, t, j, idxs);
      if (!fresh(n, w) && credited === attacker) phantoms++;
      if (fresh(n, w) && credited !== attacker && fresh(a, aw) && !(hitDamage(a, aw) > 0.001)) seconds++;
    }
  }
  return { phantoms, seconds };
}

const tally = new Map();
const bump = (key, n = 1) => tally.set(key, (tally.get(key) ?? 0) + n);
const lines = [];
let games = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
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
      const freezing = idxs.filter((j) => j !== v && fresh(P(F[k], j), P(F[k - 1], j)));
      if (freezing.length !== 1 || freezing[0] !== truth) continue;
      const aNow = P(F[k], truth);
      const aWas = P(F[k - 1], truth);
      if (hitDamage(aNow, aWas) > 0.001 || GUARD(aNow.actionStateId)) continue;
      const who = name(F[k], truth);
      const state = aNow.actionStateId;
      const moveId = moveIdOf(who, state);
      if (moveId == null || moveId === 1 || SMASH_MOVE_IDS.includes(moveId)) continue;
      // A carried run's windows, each its maker's, as exact damage reads them (damageWindowsMadeFor; Luigi's Cyclone).
      const windows = damageWindowsMadeFor(F, k, truth, who, state) ?? getMoveDamageWindows(who, state);
      if (!windows) continue;
      const frame = (aNow.actionStateCounter ?? 0) % windows.totalFrames;
      const out = [...new Set(windows.windows.filter((w) => frame >= w.start && frame <= w.end).map((w) => w.damage))];
      if (out.length !== 1) continue;
      const D = out[0];
      const runtime = runtimeFigures(who, state, moveId, D, [aNow, aWas]);
      // A Giant Punch's figures depend on the factor itself (punchAt); the rest are fixed.
      const figuresAt = (f) => (runtime?.punch != null ? punchAt(runtime.punch, f) : runtime ?? [D]);
      const figures = runtime?.punch != null ? punchAt(runtime.punch, 1) : runtime ?? [D];
      const fitsAt = (f) => figuresAt(f).some((d) => Math.abs(Math.fround(d * f) - dealt) <= TIGHT);
      const factors = [
        staleMoves.factor(F, k, idxs, chars, truth, moveId),
        staleMoves.factor(F, k, idxs, chars, truth, moveId, { beforeOwnAttack: true, stateFrame: k }),
      ].filter((f) => f != null);
      if (!factors.length) continue;
      bump("hits read");
      bump(`by attacker | ${who} | read`);
      if (figures.length > 1) bump("of them, a special whose damage is written as it runs, asked at every figure");
      let shieldBefore = false;
      for (let t = k - 1; t > k - 600 && !shieldBefore; t--) {
        const p = P(F[t], truth);
        const q = P(F[t - 1], truth);
        if (!p || !q || DEAD(p.actionStateId)) break;
        if (!fresh(p, q) || hitDamage(p, q) > 0.001 || moveIdOf(name(F[t], truth), p.actionStateId) !== moveId) continue;
        shieldBefore = idxs.some((j) => j !== truth && fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && GUARD(P(F[t], j).actionStateId));
      }
      const agrees = factors.some(fitsAt);
      // Two hits summed (probeTwoHit, above): the credited share A at factor f, the rest a whole hit at a stale factor.
      const crouched = !!now.crouchedAtHit;
      const twoHit = probeTwoHit && !agrees && frozenAsTwo(dealt, now.hitlagRemaining, crouched);
      const shareFitsAt = (f) =>
        twoHit &&
        figuresAt(f).some((d) => {
          const A = Math.fround(d * f);
          const B = dealt - A;
          if (!(B > 0.05)) return false;
          for (const g of FACTORS) {
            for (let w = 1; w <= 30; w++) {
              const b = Math.fround(w * g);
              if (Math.abs(b - B) > TIGHT) continue;
              if (wholes(A).some((x) => wholes(b).some((y) => freezeGives(Math.max(x, y), now.hitlagRemaining, crouched)))) return true;
            }
          }
          return false;
        });
      const agreesTwo = twoHit && factors.some(shareFitsAt);
      bump(`split | ${shieldBefore ? "the move hit a shield in the 600 frames before" : "no shield hit of the move in the 600 frames before"} | ${agrees || agreesTwo ? "agrees" : "off"}`);
      if (agreesTwo) {
        bump("the table's factor gives the damage");
        bump("of them, two hits summed (the victim's freeze): the table's factor gives the credited share");
        continue;
      }
      if (agrees) {
        bump("the table's factor gives the damage");
        if (k % 20 === 0) {
          const u = unseenLandings(F, k, truth, idxs, P);
          bump("control | agreeing hits sampled");
          if (u.phantoms) bump("control | with a phantom's half landed by the attacker since their KO");
          if (u.seconds) bump("control | with a second hit of the attacker's credited elsewhere since their KO");
        }
        continue;
      }
      const real = [...FACTORS].filter(fitsAt);
      // A share at another factor is no miss: with the second hit unnamed, some share fits at most factors (main walk
      // 2127 f3312: 28 of them), so it says nothing of the table's.
      if (!real.length && twoHit) {
        bump("no factor gives the damage (two hits by the victim's freeze, no share at the table's factor; unread)");
        continue;
      }
      if (!real.length) {
        bump("no factor gives the damage (not one hit of the window)");
        continue;
      }
      // The factor nearest the table's own, and how far off the table is.
      const sim = factors[0];
      const best = real.reduce((a, b) => (Math.abs(b - sim) < Math.abs(a - sim) ? b : a));
      const gap = Math.round((sim - best) * 100) / 100;
      bump(gap > 0 ? "the table is short of the real one (too fresh)" : "the table is past the real one (too stale)");
      bump(`by attacker | ${who} | off`);
      {
        const u = unseenLandings(F, k, truth, idxs, P);
        const side = gap > 0 ? "misses, too fresh" : "misses, too stale";
        bump(`${side} | read`);
        if (u.phantoms) bump(`${side} | with a phantom's half landed by the attacker since their KO`);
        if (u.seconds) bump(`${side} | with a second hit of the attacker's credited elsewhere since their KO`);
        if (!u.phantoms && !u.seconds) bump(`${side} | with neither`);
      }
      // The attacker's earlier freezes in a state of this move id, back to the last KO.
      const seen = [];
      let lastState = -1;
      for (let t = k - 1; t > k - 3600; t--) {
        const p = P(F[t], truth);
        const q = P(F[t - 1], truth);
        if (!p || !q) break;
        if (DEAD(p.actionStateId)) break;
        if (!fresh(p, q) || hitDamage(p, q) > 0.001) continue;
        const name2 = name(F[t], truth);
        if (moveIdOf(name2, p.actionStateId) !== moveId) continue;
        // What froze with them.
        const others = idxs.filter((j) => j !== truth);
        const hurt = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001);
        const shield = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && GUARD(P(F[t], j).actionStateId));
        const bare = others.filter((j) => fresh(P(F[t], j), P(F[t - 1], j)) && !(hitDamage(P(F[t], j), P(F[t - 1], j)) > 0.001) && !GUARD(P(F[t], j).actionStateId));
        const what = hurt.length ? "hurt" : shield.length ? "shield" : bare.length ? "froze, no damage" : "nobody froze";
        seen.push({ t, what, sameState: p.actionStateId === state && t > k - 60 });
        lastState = p.actionStateId;
      }
      const kinds = seen.map((s) => s.what);
      const unpushed = kinds.filter((w) => w !== "hurt");
      const key = unpushed.length ? `earlier freezes not pushed: ${[...new Set(unpushed)].sort().join(", ")}` : "every earlier freeze of the move hurt somebody";
      bump(`  ${gap > 0 ? "too fresh" : "too stale"} by ${Math.abs(gap).toFixed(2)} | ${key}`);
      if (LIST && (!ONLY || who === ONLY)) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} ${dealt.toFixed(2)}: P${truth} ${who} st ${state} ${figuresAt(best).find((d) => Math.abs(Math.fround(d * best) - dealt) <= TIGHT) ?? D} at ${best} where the table has ${factors.map((f) => f.toFixed(2)).join("/")}; earlier: ${seen.slice(0, 6).map((s) => `${k - s.t} back ${s.what}`).join("; ")}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT} (${games} games); a hit's damage against its window's damage at the rebuilt table's factor`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(110)} ${String(n).padStart(7)}`);
for (const line of lines.slice(0, 120)) console.log("  " + line);
if (lines.length > 120) console.log(`  ... and ${lines.length - 120} more`);
