// What separates the true attacker from the guessed one on the labelled errors?
//
// 96 labelled hits are attributed to the wrong player, and OUTSTANDING.md has
// them as the bulk of the remaining work and the least understood. Two things are
// already known and both are negative: distance does not separate them (the guess
// is nearer than the truth on 57 of 96, and 21 of signature-contested's 22 errors
// put the guessed player 3.4 to 19.8 units away), and two thirds come from just
// two methods, move-timing and signature-contested.
//
// So this asks the question from the other end. For every one of those frames it
// dumps, for the true attacker and for the guessed one side by side, every signal
// the resolver has or could have:
//
//   froze          hitlag this frame, and whether it started this frame
//   freezeMatch    their hitlag equals the victim's, which is what a connect does
//   attackFlip     lastAttackLanded changed this frame -- the game recording a hit
//   onHitFrame     their state and counter are inside a known hit window
//   damageFits     the damage is one their move's hitboxes can deal
//   combo          currentComboCount on them and on the victim
//   reach          distance, against the move's own measured reach
//
// The point is to find a signal that separates the two on a large share of the 96
// rather than on one of them. A signal that separates on five is not a rule.
//
// The signature rule's docstring names the mechanism it is blind to -- ftColl_800763C0
// writes the attacker's side of a hit only when they have no combo victim yet, so
// an attacker already working on one player leaves no trace when they hit another --
// and this is where that gets tested against the errors rather than quoted.
//
// Usage: node scripts/probe-labelled-errors.mjs [errors.json] [--kind labelled] [--no-cache] [--csv out.csv]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitboxDamages, getMoveHitFrameWindows, getMoveReach } from "../src/framedata.mjs";

// isOnHitFrame is private to src/resolveAttacker.mjs. Copied rather than exported
// because this is a probe and src/ should not grow an export for it; kept
// character-for-character with the original so the numbers below mean what the
// resolver means.
const isOnHitFrame = (characterName, post) =>
  getMoveHitFrameWindows(characterName, post.actionStateId).some(({ totalFrames, start, end }) => {
    const loopFrame = post.actionStateCounter % totalFrames;
    return loopFrame >= start && loopFrame <= end;
  });
import * as fc from "./lib/frame-cache.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
};
const errorsFile = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "instance-errors.json";
const KIND = arg("--kind", "labelled");
const NO_CACHE = process.argv.includes("--no-cache");
const CACHE_DIR = fc.cacheDir(path.join(here, ".."));
const root = arg("--root", "D:/Slippi/doubles");

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));
const errors = JSON.parse(fs.readFileSync(errorsFile, "utf8")).filter((e) => e.kind === KIND);
const wanted = new Set(errors.map((e) => e.file));
const found = new Map();
for (const f of walk(root)) if (wanted.has(path.basename(f))) found.set(path.basename(f), f);

const byFile = new Map();
for (const e of errors) {
  if (!byFile.has(e.file)) byFile.set(e.file, []);
  byFile.get(e.file).push(e);
}

const rows = [];
let missing = 0;
for (const [base, list] of byFile) {
  const full = found.get(base);
  if (!full) {
    missing += list.length;
    continue;
  }
  let game;
  try {
    game = (NO_CACHE ? null : fc.read(CACHE_DIR, full)) ?? fc.extract(new SlippiGame(full));
  } catch {
    missing += list.length;
    continue;
  }
  const settings = game.settings;
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOf = (j) => characters.getCharacterInfo(cbi.get(j))?.name ?? "?";
  const F = game.frames;

  for (const e of list) {
    const k = e.frame;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    const victim = P(k, e.victim);
    const victimWas = P(k - 1, e.victim);
    if (!victim || !victimWas) {
      missing++;
      continue;
    }
    const look = (idx) => {
      const now = P(k, idx);
      const was = P(k - 1, idx);
      if (!now || !was) return null;
      const nm = nameOf(idx);
      const lag = now.hitlagRemaining ?? 0;
      const wasLag = was.hitlagRemaining ?? 0;
      const damages = getMoveHitboxDamages(nm, now.actionStateId) ?? [];
      const dmg = victim.percent - victimWas.percent;
      // Does the damage fit one of that move's hitbox values, allowing for
      // staling down to 0.55 and the halving applied to a held victim?
      const fits = damages.some((d) => {
        for (const scale of [1, 0.5]) {
          const top = d * scale * 1.15 + 0.01;
          const bottom = d * scale * 0.55 - 0.01;
          if (dmg >= bottom && dmg <= top) return true;
        }
        return false;
      });
      return {
        idx,
        character: nm,
        state: now.actionStateId,
        counter: Math.round(now.actionStateCounter ?? -1),
        lag,
        frozeFresh: lag > 0 && lag !== wasLag - 1,
        freezeMatch: lag > 0 && lag === (victim.hitlagRemaining ?? 0),
        tookDamage: now.percent - was.percent > 0.001,
        attackFlip: now.lastAttackLanded !== was.lastAttackLanded,
        lastAttackLanded: now.lastAttackLanded,
        onHitFrame: (() => {
          try {
            return isOnHitFrame(nm, now);
          } catch {
            return null;
          }
        })(),
        hasWindows: (getMoveHitFrameWindows(nm, now.actionStateId) ?? []).length > 0,
        damageFits: damages.length ? fits : null,
        combo: now.currentComboCount ?? null,
        reach: getMoveReach(nm, now.actionStateId),
        dist: Number(Math.hypot(now.positionX - victim.positionX, now.positionY - victim.positionY).toFixed(1)),
      };
    };
    // 88 of 96 of these land on a victim already in a damage-fall state, which
    // suggests one specific confusion: A hits B, B is flying, A's animation is
    // still running and still looks active, then C hits B and A takes the credit.
    // swingAlreadyHitVictim exists for exactly that -- but it can only find the
    // earlier hit when that hit's own lastHitBy names the player, and in doubles
    // that field is blank on a great many hits. So the question is whether the
    // guess had already hit this victim recently, and whether the spent check
    // could have seen it.
    const recentHitBy = (idx) => {
      for (let t = k - 1; t > k - 20; t--) {
        const v = P(t, e.victim);
        const vb = P(t - 1, e.victim);
        if (!v || !vb || !(v.percent - vb.percent > 0.001)) continue;
        const a = P(t, idx);
        const ab = P(t - 1, idx);
        const froze = a && ab && (a.hitlagRemaining ?? 0) > 0 && (a.hitlagRemaining ?? 0) !== (ab.hitlagRemaining ?? 0) - 1 && !(a.percent - ab.percent > 0.001);
        if (v.lastHitBy === idx) return { frame: t, labelled: true, sameState: P(k, idx)?.actionStateId === a?.actionStateId };
        if (froze) return { frame: t, labelled: false, sameState: P(k, idx)?.actionStateId === a?.actionStateId };
      }
      return null;
    };
    const truth = look(e.truth);
    const guess = look(e.guess);
    const guessRecent = recentHitBy(e.guess);
    const truthRecent = recentHitBy(e.truth);
    // Most of the true attackers turn out to be in a damage state (0x4b-0x5b),
    // i.e. in hitstun themselves, so their current animation is not an attack and
    // has no hit window at all. That is not a frame-data gap -- it is the hit
    // having come from something already in flight. So: is there an item on screen
    // that belongs to them, and where is it?
    // If the true attacker is in hitstun with no projectile of theirs on screen,
    // the remaining explanation is a trade: they swung, connected, and were knocked
    // into a damage state before the victim's percent moved. move-timing already
    // looks MOVE_TIMING_LOOKBACK frames back for a hit window, so the question that
    // decides whether anything can reach these is how far back their swing was.
    const lastSwing = (idx) => {
      for (let back = 0; back <= 20; back++) {
        const p2 = P(k - back, idx);
        if (!p2) continue;
        const nm2 = nameOf(idx);
        let on = false;
        try {
          on = isOnHitFrame(nm2, p2);
        } catch {
          on = false;
        }
        if (on) return { back, state: p2.actionStateId, counter: Math.round(p2.actionStateCounter ?? -1) };
      }
      return null;
    };
    const items = F[k]?.items ?? [];
    const ownItem = (idx) => {
      let best = null;
      for (const it of items) {
        if (it.owner !== idx) continue;
        const d = Math.hypot(it.positionX - victim.positionX, it.positionY - victim.positionY);
        if (!best || d < best.dist) best = { dist: Number(d.toFixed(1)), typeId: it.typeId, spawnId: it.spawnId };
      }
      return best;
    };
    // Or one that was there a moment ago and has since despawned -- a laser that
    // expires on the frame it connects leaves nothing to find.
    const recentOwnItem = (idx) => {
      for (let t = k - 1; t >= k - 6; t--) {
        for (const it of F[t]?.items ?? []) {
          if (it.owner !== idx) continue;
          const v = P(t, e.victim);
          if (!v) continue;
          const d = Math.hypot(it.positionX - v.positionX, it.positionY - v.positionY);
          if (d <= 20) return { frame: t, dist: Number(d.toFixed(1)), typeId: it.typeId };
        }
      }
      return null;
    };
    if (!truth || !guess) {
      missing++;
      continue;
    }
    rows.push({ truthLastSwing: lastSwing(e.truth), guessRecent, truthRecent, itemCount: items.length, truthItem: ownItem(e.truth), guessItem: ownItem(e.guess), truthItemRecent: recentOwnItem(e.truth), file: base, frame: k, victim: e.victim, method: e.method, dmg: Number((victim.percent - victimWas.percent).toFixed(2)), victimLag: victim.hitlagRemaining ?? 0, victimCombo: victim.currentComboCount ?? null, victimState: victim.actionStateId, truth, guess });
  }
}

console.log(`${errors.length} ${KIND} errors, ${rows.length} examined, ${missing} could not be read\n`);

// For each signal, how often does it point at the truth and not the guess, and
// how often the other way round? A signal only earns a rule if the first column
// is large and the second is small.
const SIGNALS = [
  ["frozeFresh", (r) => r.frozeFresh],
  ["freezeMatch", (r) => r.freezeMatch],
  ["attackFlip", (r) => r.attackFlip],
  ["onHitFrame", (r) => r.onHitFrame === true],
  ["hasWindows", (r) => r.hasWindows],
  ["damageFits", (r) => r.damageFits === true],
  ["tookDamage", (r) => r.tookDamage],
  ["combo > 0", (r) => (r.combo ?? 0) > 0],
];
console.log("signal            truth only   guess only   both   neither   <- 'truth only' is what a rule could use");
console.log("-".repeat(96));
for (const [name, f] of SIGNALS) {
  let t = 0;
  let g = 0;
  let both = 0;
  let neither = 0;
  for (const r of rows) {
    const a = !!f(r.truth);
    const b = !!f(r.guess);
    if (a && !b) t++;
    else if (!a && b) g++;
    else if (a && b) both++;
    else neither++;
  }
  console.log(name.padEnd(18) + String(t).padStart(10) + String(g).padStart
(13) + String(both).padStart(7) + String(neither).padStart(10));
}

// The spent-swing hypothesis, measured.
const withRecent = rows.filter((r) => r.guessRecent);
const seeable = withRecent.filter((r) => r.guessRecent.labelled);
const blind = withRecent.filter((r) => !r.guessRecent.labelled);
const sameState = withRecent.filter((r) => r.guessRecent.sameState);
console.log("");
console.log("Had the GUESSED player already hit this victim in the last 20 frames?");
console.log(`  yes on ${withRecent.length} of ${rows.length}`);
console.log(`     of those, the earlier hit's own lastHitBy named them (so swingAlreadyHitVictim could see it): ${seeable.length}`);
console.log(`     the earlier hit was unlabelled, so the spent check is blind to it:                            ${blind.length}`);
console.log(`     the guess is still in the same action state as that earlier hit:                              ${sameState.length}`);
console.log(`  and the TRUE attacker had also hit this victim recently on ${rows.filter((r) => r.truthRecent).length}`);
console.log("");
console.log("by method, for the ones the spent check is blind to:");
const bm = {};
for (const r of blind) bm[r.method] = (bm[r.method] ?? 0) + 1;
for (const [m, n] of Object.entries(bm).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${m}`);

const inDamage = (st) => st >= 0x4b && st <= 0x5b;
const dmgState = rows.filter((r) => inDamage(r.truth.state));
console.log("");
console.log("Is the TRUE attacker in a damage state -- in hitstun themselves?");
console.log(`  yes on ${dmgState.length} of ${rows.length}, and their move therefore has no hit window to be on`);
console.log(`  of those, an item they own is on screen:            ${dmgState.filter((r) => r.truthItem).length}`);
console.log(`     and it is within 20 units of the victim:         ${dmgState.filter((r) => r.truthItem && r.truthItem.dist <= 20).length}`);
console.log(`  one of theirs was within 20 in the last 6 frames:   ${dmgState.filter((r) => r.truthItemRecent).length}`);
console.log(`  no item of theirs anywhere on screen:               ${dmgState.filter((r) => !r.truthItem).length}`);
console.log("");
console.log("And across all 96, regardless of the truth's state:");
console.log(`  an item owned by the truth is on screen:            ${rows.filter((r) => r.truthItem).length}`);
console.log(`     within 20 units of the victim:                   ${rows.filter((r) => r.truthItem && r.truthItem.dist <= 20).length}`);
console.log(`  or was within 20 in the last 6 frames:              ${rows.filter((r) => r.truthItemRecent).length}`);
console.log(`  an item owned by the GUESS is within 20:            ${rows.filter((r) => r.guessItem && r.guessItem.dist <= 20).length}`);
const tradeLike = dmgState.filter((r) => !r.truthItem);
console.log("");
console.log(`Of the ${tradeLike.length} with the truth in hitstun and NO projectile of theirs -- a trade.`);
console.log("How many frames back was the truth last on a hit frame of their own move?");
const backs = {};
for (const r of tradeLike) backs[r.truthLastSwing ? r.truthLastSwing.back : "never in 20"] = (backs[r.truthLastSwing ? r.truthLastSwing.back : "never in 20"] ?? 0) + 1;
for (const [k2, n] of Object.entries(backs).sort((a, b) => (a[0] === "never in 20" ? 1 : b[0] === "never in 20" ? -1 : Number(a[0]) - Number(b[0])))) console.log(`  ${String(n).padStart(3)}  ${k2 === "never in 20" ? "never, within 20 frames" : k2 + " frames back"}`);
console.log(`  (MOVE_TIMING_LOOKBACK is 4, so anything past 4 is out of reach today)`);
console.log("");
console.log("And the same question across all 96:");
const allBacks = {};
for (const r of rows) allBacks[r.truthLastSwing ? Math.min(r.truthLastSwing.back, 21) : 99] = (allBacks[r.truthLastSwing ? Math.min(r.truthLastSwing.back, 21) : 99] ?? 0) + 1;
const within4 = rows.filter((r) => r.truthLastSwing && r.truthLastSwing.back <= 4).length;
const never = rows.filter((r) => !r.truthLastSwing).length;
console.log(`  on a hit frame within 4 frames (reachable now):  ${within4}`);
console.log(`  5 to 20 frames back:                            ${rows.length - within4 - never}`);
console.log(`  never on a hit frame within 20 frames:           ${never}`);
console.log("");
console.log("the truth's state family across all 96:");
const fam = (st) => (inDamage(st) ? "damage/hitstun (0x4b-0x5b)" : st >= 239 && st <= 242 ? "thrown" : st >= 223 && st <= 238 ? "held/captured" : st >= 212 && st <= 222 ? "grab or throw" : st >= 341 ? "character-specific " + st : "other " + st);
const ff = {};
for (const r of rows) ff[fam(r.truth.state)] = (ff[fam(r.truth.state)] ?? 0) + 1;
for (const [k2, n] of Object.entries(ff).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${k2}`);

const csv = arg("--csv", null);
if (csv) {
  const head = ["file", "frame", "victim", "method", "dmg", "victimLag", "victimCombo", "victimState"];
  const per = ["idx", "character", "state", "counter", "lag", "frozeFresh", "freezeMatch", "tookDamage", "attackFlip", "onHitFrame", "hasWindows", "damageFits", "combo", "reach", "dist"];
  const lines = [[...head, ...per.map((p) => "truth_" + p), ...per.map((p) => "guess_" + p)].join(",")];
  for (const r of rows) lines.push([...head.map((h) => r[h]), ...per.map((p) => r.truth[p]), ...per.map((p) => r.guess[p])].join(","));
  fs.writeFileSync(csv, lines.join("\n"), "utf8");
  console.log(`\nper-hit detail written to ${csv}`);
}
