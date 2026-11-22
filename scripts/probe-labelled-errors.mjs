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
import { getMoveHitboxDamages, getMoveHitFrameWindows, getMoveReach, getMoveDamageRange, getMoveHitboxAngles, getMoveHitboxes, windowFrame } from "../src/framedata.mjs";
import { launchSpeed, weightOf, SILENT_BELOW_SPEED, knockbackUnits } from "../src/knockback.mjs";
import { windowCounter } from "../src/scriptClock.mjs";

// isOnHitFrame is private to src/resolveAttacker.mjs. Copied rather than exported
// because this is a probe and src/ should not grow an export for it; kept
// character-for-character with the original so the numbers below mean what the
// resolver means.
// (Its counter windowCounter's since 14 Nov 2026, as the original's: script-clock, src/scriptClock.mjs.)
// (Its fold windowFrame's since 20 Nov 2026, as the original's: last-frame, src/framedata.mjs.)
const isOnHitFrame = (characterName, post) => {
  const counter = windowCounter(post);
  return getMoveHitFrameWindows(characterName, post.actionStateId).some(({ totalFrames, start, end }) => {
    const loopFrame = windowFrame(characterName, post.actionStateId, counter, totalFrames);
    return loopFrame >= start && loopFrame <= end;
  });
};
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
    game = (NO_CACHE ? null : fc.read(CACHE_DIR, full)) ?? fc.extract(new SlippiGame(full), full);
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
    // resolveViaReciprocalTrade needs four things of the true attacker: that they
    // also took damage this frame, that their OWN lastHitBy names our victim
    // ("you hit me"), that they are within TRADE_RADIUS 30, and that their
    // lastAttackLanded flipped within the last 4 frames ("and I landed something").
    // Checking each separately says whether these hits are trades the rule is
    // missing or something else wearing a trade's shape.
    const tradeTest = (idx) => {
      const now = P(k, idx);
      const was = P(k - 1, idx);
      if (!now || !was) return null;
      let flipped = false;
      for (let b = 1; b <= 4; b++) {
        const past = P(k - b, idx);
        if (past && past.lastAttackLanded !== now.lastAttackLanded) flipped = true;
      }
      return {
        tookDamage: now.percent !== was.percent,
        hitByOurVictim: now.lastHitBy === e.victim,
        lastHitBy: now.lastHitBy,
        withinRadius: Math.hypot(now.positionX - victim.positionX, now.positionY - victim.positionY) <= 30,
        landedSomething: now.lastAttackLanded !== 1 && flipped,
      };
    };
    // For a true attacker now in hitstun, when were they last NOT in hitstun, what
    // state were they in then, and does that state have hit windows at all? This
    // separates "their swing is simply older than any lookback" from "their swing's
    // state has no window in the lookup", which would be a data gap and fixable.
    const lastNonHitstun = (idx) => {
      for (let back = 0; back <= 40; back++) {
        const p2 = P(k - back, idx);
        if (!p2) continue;
        const st = p2.actionStateId;
        if (st >= 0x4b && st <= 0x5b) continue;
        const nm2 = nameOf(idx);
        const w = getMoveHitFrameWindows(nm2, st) ?? [];
        return { back, state: st, counter: Math.round(p2.actionStateCounter ?? -1), windows: w.length, isAttackish: w.length > 0 };
      }
      return null;
    };
    // resolveViaMoveHitFrame already projects a candidate hit on this very frame:
    // it takes their previous state with the counter advanced one frame and asks
    // whether THAT is on a hit frame, within reach, and able to deal the damage.
    // That is a different test from asking whether the unprojected previous frame
    // was on a hit frame, so this reproduces the rule's own three sub-conditions
    // to see which of them turns these down.
    const projectionTest = (idx) => {
      const now = P(k, idx);
      const before = P(k - 1, idx);
      if (!now || !before) return null;
      if (!(now.percent - before.percent > 0.001)) return { applies: false };
      const nm2 = nameOf(idx);
      const projected = { actionStateId: before.actionStateId, actionStateCounter: windowCounter(before) + 1 };
      const dist = Math.hypot(now.positionX - victim.positionX, now.positionY - victim.positionY);
      const reach = Math.max(30, getMoveReach(nm2, projected.actionStateId) ?? 0);
      const dmg2 = victim.percent - victimWas.percent;
      const range = getMoveDamageRange(nm2, projected.actionStateId);
      let onHit = false;
      try {
        onHit = isOnHitFrame(nm2, projected);
      } catch {
        onHit = false;
      }
      const fitsRange = !range || (dmg2 >= range.min * 0.55 - 0.01 && dmg2 <= range.max * 1.15);
      return { applies: true, state: projected.actionStateId, counter: Math.round(projected.actionStateCounter), windows: JSON.stringify(getMoveHitFrameWindows(nm2, projected.actionStateId) ?? []), onHit, inReach: dist <= reach, dist: Number(dist.toFixed(1)), reach, fitsRange, range: range ? `${range.min}-${range.max}` : "none", passes: onHit && dist <= reach && fitsRange };
    };
    // If the recorded percent jump is far more than the named attacker's move can
    // deal, the jump may not be one hit. Two players can connect on the same frame
    // and the victim's percent moves once, by the sum -- in which case both
    // candidates really did hit, the record names one of them, and no signal can
    // separate "the attacker" because there were two. Test: does the damage fit
    // the truth's move plus the guess's, where neither alone fits?
    const sumTest = () => {
      const pair = [e.truth, e.guess].map((idx) => {
        const now = P(k, idx);
        const was = P(k - 1, idx);
        if (!now || !was) return null;
        const nm2 = nameOf(idx);
        // Their attack is their current state, or their pre-hit state if they were
        // knocked into hitstun on this frame.
        const st = now.percent - was.percent > 0.001 ? was.actionStateId : now.actionStateId;
        return getMoveDamageRange(nm2, st);
      });
      if (!pair[0] || !pair[1]) return null;
      const dmg2 = victim.percent - victimWas.percent;
      const lo = pair[0].min * 0.55 + pair[1].min * 0.55 - 0.02;
      const hi = pair[0].max * 1.15 + pair[1].max * 1.15 + 0.02;
      const aloneFits = (r) => dmg2 >= r.min * 0.55 - 0.01 && dmg2 <= r.max * 1.15;
      return { sumFits: dmg2 >= lo && dmg2 <= hi, truthAlone: aloneFits(pair[0]), guessAlone: aloneFits(pair[1]), truthRange: pair[0].min + "-" + pair[0].max, guessRange: pair[1].min + "-" + pair[1].max, dmg: Number(dmg2.toFixed(2)) };
    };
    // The decomposition that matters, and the one "both froze" could not give.
    // A hitbox that connects freezes its owner, so freezing says A hitbox of mine
    // landed -- it does not say ON WHOM. Counting how many victims were hurt on the
    // frame against how many attackers connected separates three different failures:
    //
    //   sharedVictim   fewer victims hurt than attackers connected: two hitboxes
    //                  into this victim, one percent jump. "Wrong" here is the
    //                  single-attacker model, not the rule.
    //   guessBusy      as many victims as attackers, and the guess connected: the
    //                  guess very likely hit SOMEBODY ELSE on this frame, which is
    //                  a reason to rule them out that nothing currently reads.
    //   guessIdle      the guess did not connect at all, so no hitbox of theirs
    //                  landed on anyone, and the rule picked a player who was not
    //                  hitting.
    const froze = (idx) => {
      const n2 = P(k, idx);
      const b2 = P(k - 1, idx);
      return !!n2 && !!b2 && (n2.hitlagRemaining ?? 0) > 0 && (n2.hitlagRemaining ?? 0) !== (b2.hitlagRemaining ?? 0) - 1 && !(n2.percent - b2.percent > 0.001);
    };
    // The existing veto (ownHitlag, applied only when victimFroze) is broader than
    // the fresh-freeze test above: it also counts a candidate still frozen from a
    // hit of their own that started earlier, because a hitbox stays out while its
    // owner is frozen and can catch a second player a frame later. So measure both,
    // and measure whether the victim froze at all -- because the veto is skipped
    // entirely when they did not.
    const frozenByOwn = (idx) => {
      for (let back = 0; back <= 12; back++) {
        const n2 = P(k - back, idx);
        const b2 = P(k - back - 1, idx);
        if (!n2 || !b2) continue;
        const lag = n2.hitlagRemaining ?? 0;
        const prev = b2.hitlagRemaining ?? 0;
        if (lag > 0 && lag !== prev - 1 && !(n2.percent - b2.percent > 0.001)) return true;
        if (lag === 0) break;
      }
      return false;
    };
    const victimFroze = (() => {
      const lag = victim.hitlagRemaining ?? 0;
      const prev = victimWas.hitlagRemaining ?? 0;
      return lag > 0 && lag !== prev - 1;
    })();
    const allIdx = settings.players.map((pp) => pp.playerIndex);
    const connected = allIdx.filter((j) => j !== e.victim && froze(j));
    const hurt = allIdx.filter((j) => {
      const n2 = P(k, j);
      const b2 = P(k - 1, j);
      return !!n2 && !!b2 && n2.percent - b2.percent > 0.001;
    });
    const shape =
      connected.length === 0
        ? "nobodyConnected"
        : hurt.length < connected.length
          ? "sharedVictim"
          : connected.includes(e.guess)
            ? "guessBusy"
            : "guessIdle";
    // The launch-angle channel: does the direction the victim actually flew pick out
    // one candidate? 361 is the Sakurai angle, measured (scripts/probe-sakurai-angle.mjs)
    // as 44-45 degrees, or 0 for a grounded victim at low knockback, so it expands to
    // those rather than matching anything. Only the magnitude is recoverable, because
    // Melee reverses some hitboxes on the victim's side rather than the attacker's
    // facing.
    const sp = victim.selfInducedSpeeds;
    const launched = sp && !(sp.attackX === 0 && sp.attackY === 0) ? (Math.atan2(Math.abs(sp.attackY), Math.abs(sp.attackX)) * 180) / Math.PI : null;
    const victimGrounded = !(victim.actionStateId >= 0x53 && victim.actionStateId <= 0x5b);
    const angleMatches = (idx) => {
      if (launched == null) return null;
      const now = P(k, idx);
      const was = P(k - 1, idx);
      if (!now || !was) return null;
      // Their attack is their pre-hit state if they were knocked into hitstun on
      // this very frame, exactly as resolveViaMoveHitFrame projects it.
      const st = now.percent - was.percent > 0.001 ? was.actionStateId : now.actionStateId;
      const raw = getMoveHitboxAngles(nameOf(idx), st);
      if (!raw) return null;
      const expanded = [];
      for (const ang of raw) {
        if (ang === 361) {
          expanded.push(44, 45);
          if (victimGrounded) expanded.push(0);
        } else expanded.push(ang);
      }
      return expanded.some((ang) => Math.abs(ang - launched) <= 3);
    };
    // The same channel's other half, and the finer one. Melee's knockback is
    // closed form and every parameter is on the disc, so a candidate's move
    // predicts how FAST the victim should have been launched, not just in which
    // direction -- and a speed moves with the hitbox's growth and base, the
    // fresh damage and the victim's percent, where an angle clusters on a
    // handful of values across the whole cast. Measured at 88.79% within 2% on
    // single-hitbox moves (scripts/probe-launch-speed.mjs).
    const measuredSpeed = sp ? Math.hypot(sp.attackX, sp.attackY) : null;
    const victimWeight = weightOf(nameOf(e.victim));
    // A hit freezes both sides, so a victim with no hitlag on the damage frame was
    // not hit by an ordinary hitbox at all: the vector on record is an earlier
    // hit's, mid-decay. Measured over 200 replays, the formula fits 91.07% of the
    // hits where the victim froze and 0.00% of the 74 where they did not.
    const victimLaunchReadable = (victim.hitlagRemaining ?? 0) > 0;
    const speedMatches = (idx) => {
      if (!victimLaunchReadable) return null;
      if (measuredSpeed == null || victimWeight == null) return null;
      const now = P(k, idx);
      const was = P(k - 1, idx);
      if (!now || !was) return null;
      const st = now.percent - was.percent > 0.001 ? was.actionStateId : now.actionStateId;
      const boxes = getMoveHitboxes(nameOf(idx), st);
      if (!boxes?.length) return null;
      const speeds = boxes.map((b) => launchSpeed(b, b.damage ?? 0, victim.percent, victimWeight)).filter((x) => x != null);
      if (!speeds.length) return null;
      // A move that imparts no launch says nothing here: whatever the victim's
      // vector holds came from an earlier hit.
      if (speeds.every((x) => x < SILENT_BELOW_SPEED)) return null;
      if (measuredSpeed < SILENT_BELOW_SPEED) return null;
      return speeds.some((x) => Math.abs(x - measuredSpeed) <= 0.03 * Math.max(x, measuredSpeed) + 0.01);
    };
    // Melee's own tie-break, read out of ftColl_8007A06C: every hit landing on a
    // fighter this frame goes into a damage log (dmg_log0/dmg_log1, twenty entries
    // each), the knockback each would produce is computed, and `if (kb > best_kb.v)`
    // keeps the LARGEST. The game does not collapse two simultaneous hits and it does
    // not take the first -- it takes the biggest, and on an exact tie the earlier log
    // entry wins.
    //
    // That makes a shared-victim frame decidable, where section 4 concluded "neither is
    // wrong about anything physical". Whose hit would have produced more knockback?
    const biggestKnockback = () => {
      const weight = weightOf(nameOf(e.victim));
      if (weight == null) return null;
      const best = (idx) => {
        const now = P(k, idx);
        const was = P(k - 1, idx);
        if (!now || !was) return null;
        const st = now.percent - was.percent > 0.001 ? was.actionStateId : now.actionStateId;
        const boxes = getMoveHitboxes(nameOf(idx), st);
        if (!boxes?.length) return null;
        let top = null;
        for (const b of boxes) {
          const kb = knockbackUnits(b, b.damage ?? 0, victim.percent, weight);
          if (kb != null && (top == null || kb > top)) top = kb;
        }
        return top;
      };
      const t = best(e.truth);
      const g = best(e.guess);
      if (t == null || g == null) return null;
      if (Math.abs(t - g) < 0.01) return "tie";
      return t > g ? "truth" : "guess";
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
    rows.push({ bigger: biggestKnockback(), speed: measuredSpeed == null ? null : Number(measuredSpeed.toFixed(3)), truthSpeed: speedMatches(e.truth), guessSpeed: speedMatches(e.guess), launched: launched == null ? null : Number(launched.toFixed(1)), truthAngle: angleMatches(e.truth), guessAngle: angleMatches(e.guess), victimFroze, truthFrozenByOwn: frozenByOwn(e.truth), guessFrozenByOwn: frozenByOwn(e.guess), shape, connected: connected.length, hurt: hurt.length, truthConnected: connected.includes(e.truth), guessConnected: connected.includes(e.guess), sum: sumTest(), truthProjection: projectionTest(e.truth), truthPreHitstun: lastNonHitstun(e.truth), truthTrade: tradeTest(e.truth), truthLastSwing: lastSwing(e.truth), guessRecent, truthRecent, itemCount: items.length, truthItem: ownItem(e.truth), guessItem: ownItem(e.guess), truthItemRecent: recentOwnItem(e.truth), file: base, frame: k, victim: e.victim, method: e.method, dmg: Number((victim.percent - victimWas.percent).toFixed(2)), victimLag: victim.hitlagRemaining ?? 0, victimCombo: victim.currentComboCount ?? null, victimState: victim.actionStateId, truth, guess });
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

console.log("");
console.log("Which of resolveViaReciprocalTrade's conditions does the TRUE attacker fail?");
const T = rows.map((r) => r.truthTrade).filter(Boolean);
const all4 = T.filter((t) => t.tookDamage && t.hitByOurVictim && t.withinRadius && t.landedSomething);
console.log(`  passes all four (the rule should fire):        ${all4.length} of ${T.length}`);
for (const [name, f] of [
  ["also took damage this frame", (t) => t.tookDamage],
  ["their lastHitBy names OUR victim", (t) => t.hitByOurVictim],
  ["within TRADE_RADIUS 30", (t) => t.withinRadius],
  ["landedSomething (lastAttackLanded flipped)", (t) => t.landedSomething],
]) {
  console.log(`  ${name.padEnd(44)} passes ${String(T.filter(f).length).padStart(3)}  fails ${String(T.filter((t) => !f(t)).length).padStart(3)}`);
}
const tookDmg = T.filter((t) => t.tookDamage);
console.log("");
console.log(`Of the ${tookDmg.length} true attackers who took damage on this very frame:`);
console.log(`  their lastHitBy names our victim (a real reciprocal trade):   ${tookDmg.filter((t) => t.hitByOurVictim).length}`);
console.log(`  names somebody else -- a THIRD player hit them, not a trade:  ${tookDmg.filter((t) => !t.hitByOurVictim && t.lastHitBy !== 6 && t.lastHitBy != null).length}`);
console.log(`  names nobody valid (6 or null):                              ${tookDmg.filter((t) => t.lastHitBy === 6 || t.lastHitBy == null).length}`);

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
const stuck = dmgState.filter((r) => !r.truthItem && (!r.truthLastSwing || r.truthLastSwing.back > 20));
console.log("");
console.log(`The ${stuck.length} with the truth in hitstun, no projectile, and never on a hit frame in 20 frames.`);
console.log("Their last state before hitstun began:");
const pre = {};
for (const r of stuck) {
  const t = r.truthPreHitstun;
  pre[t ? `${t.back} frames back, state ${t.state}, ${t.windows} windows` : "in hitstun for all 40 frames"] = (pre[t ? `${t.back} frames back, state ${t.state}, ${t.windows} windows` : "in hitstun for all 40 frames"] ?? 0) + 1;
}
for (const [k2, n] of Object.entries(pre).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(3)}  ${k2}`);
const noWin = stuck.filter((r) => r.truthPreHitstun && r.truthPreHitstun.windows === 0);
const hasWin = stuck.filter((r) => r.truthPreHitstun && r.truthPreHitstun.windows > 0);
console.log("");
console.log(`  pre-hitstun state HAS windows (so a deeper lookback could reach it): ${hasWin.length}`);
console.log(`  pre-hitstun state has NO windows (not an attack, or a data gap):     ${noWin.length}`);
console.log(`  in hitstun for all 40 frames:                                        ${stuck.length - hasWin.length - noWin.length}`);
const proj = rows.map((r) => r.truthProjection).filter((x) => x && x.applies);
console.log("");
console.log(`resolveViaMoveHitFrame's hitstun projection applies to ${proj.length} of ${rows.length} (the truth took damage this frame).`);
console.log(`  passes all three sub-conditions (so the rule DOES see them):  ${proj.filter((x) => x.passes).length}`);
console.log(`  fails isOnHitFrame on the projected counter:                  ${proj.filter((x) => !x.onHit).length}`);
console.log(`  fails the reach test:                                         ${proj.filter((x) => !x.inReach).length}`);
console.log(`  fails the damage range:                                       ${proj.filter((x) => !x.fitsRange).length}`);
console.log("");
const noWindow = rows.filter((r) => r.truthProjection?.applies && !r.truthProjection.onHit && r.truthProjection.inReach && r.truthProjection.fitsRange && r.truthProjection.windows === "[]");
console.log(`  of the isOnHitFrame failures, how many are a state with NO windows at all: ${noWindow.length}`);
const byState = {};
for (const r of noWindow) {
  const key = r.truth.character + " " + r.truthProjection.state;
  byState[key] = (byState[key] ?? 0) + 1;
}
console.log("  those states, by character:");
for (const [k2, n] of Object.entries(byState).sort((a, b) => b[1] - a[1])) console.log(`     ${String(n).padStart(2)}  ${k2}`);
console.log("");
console.log("the ones that fail only isOnHitFrame, with their projected counter against the windows:");
let shown = 0;
for (const r of rows) {
  const x = r.truthProjection;
  if (!x || !x.applies || x.onHit || !x.inReach || !x.fitsRange) continue;
  if (shown++ >= 12) break;
  console.log(`  ${r.file} f${r.frame}: state ${x.state} counter ${x.counter}, windows ${x.windows}`);
}
console.log("");
const rangeFail = rows.filter((r) => r.truthProjection?.applies && !r.truthProjection.fitsRange);
console.log("");
console.log("The " + rangeFail.length + " whose projected move cannot deal the observed damage:");
let over = 0, under = 0, none = 0;
for (const r of rangeFail) {
  const x = r.truthProjection;
  if (x.range === "none") { none++; continue; }
  const hi = Number(x.range.split("-")[1]);
  if (r.dmg > hi * 1.15) over++; else under++;
}
console.log("  damage ABOVE what that move can deal (more than one hit landed, or it is not the move that hit): " + over);
console.log("  damage BELOW the staling floor:                                                                  " + under);
console.log("  no damage range for that state at all:                                                           " + none);
console.log("");
console.log("  sample -- projected state / its range / what the victim actually lost:");
let n2 = 0;
for (const r of rangeFail) {
  if (n2++ >= 14) break;
  const x = r.truthProjection;
  console.log("     " + r.truth.character.padEnd(16) + " state " + String(x.state).padEnd(4) + " range " + x.range.padEnd(9) + " dmg " + String(r.dmg).padEnd(7) + r.file + " f" + r.frame);
}
console.log("");
const S = rows.map((r) => r.sum).filter(Boolean);
const neitherAlone = S.filter((x) => !x.truthAlone && !x.guessAlone);
console.log("Could the damage be TWO hits landing on the same frame -- the truth's move plus the guess's?");
console.log("  rows where both candidates have a damage range to test: " + S.length + " of " + rows.length);
console.log("  neither move alone can deal the damage:                 " + neitherAlone.length);
console.log("     of those, the SUM of the two does fit:              " + neitherAlone.filter((x) => x.sumFits).length);
console.log("     and the sum does not fit either:                    " + neitherAlone.filter((x) => !x.sumFits).length);
console.log("  only the truth's move fits alone:                       " + S.filter((x) => x.truthAlone && !x.guessAlone).length);
console.log("  only the guess's move fits alone:                       " + S.filter((x) => x.guessAlone && !x.truthAlone).length);
console.log("  both fit alone:                                        " + S.filter((x) => x.truthAlone && x.guessAlone).length);
console.log("");
console.log("  sample of the neither-alone-but-sum-fits cases:");
let n3 = 0;
for (const r of rows) {
  const x = r.sum;
  if (!x || x.truthAlone || x.guessAlone || !x.sumFits) continue;
  if (n3++ >= 12) break;
  console.log("     dmg " + String(x.dmg).padEnd(7) + " truth " + x.truthRange.padEnd(8) + " + guess " + x.guessRange.padEnd(8) + " " + r.file + " f" + r.frame);
}
console.log("");
const bothFroze = rows.filter((r) => r.truth.frozeFresh && r.guess.frozeFresh);
const sumCases = rows.filter((r) => r.sum && !r.sum.truthAlone && !r.sum.guessAlone && r.sum.sumFits);
console.log("Corroboration -- a hitbox that connects freezes its owner, so both freezing means both connected:");
console.log("  both candidates froze fresh on this frame:                      " + bothFroze.length + " of " + rows.length);
console.log("  of the sum-fits cases, both froze fresh:                        " + sumCases.filter((r) => r.truth.frozeFresh && r.guess.frozeFresh).length + " of " + sumCases.length);
console.log("  both froze fresh AND the victim froze too:                      " + bothFroze.filter((r) => r.victimLag > 0).length);
console.log("");
console.log("=== the 92, decomposed by what actually connected on the frame ===");
const shapes = {};
for (const r of rows) shapes[r.shape] = (shapes[r.shape] ?? 0) + 1;
for (const [k2, n] of Object.entries(shapes).sort((a, b) => b[1] - a[1])) console.log("  " + String(n).padStart(3) + "  " + k2);
console.log("");
console.log("  truth's hitbox connected on this frame:  " + rows.filter((r) => r.truthConnected).length + " of " + rows.length);
console.log("  guess's hitbox connected on this frame:  " + rows.filter((r) => r.guessConnected).length + " of " + rows.length);
console.log("  neither connected:                      " + rows.filter((r) => !r.truthConnected && !r.guessConnected).length);
console.log("");
for (const want of ["sharedVictim", "guessBusy", "guessIdle", "nobodyConnected"]) {
  const g = rows.filter((r) => r.shape === want);
  if (!g.length) continue;
  console.log("  " + want + " (" + g.length + "), sample:");
  for (const r of g.slice(0, 6)) console.log("     " + r.file + " f" + r.frame + " P" + r.victim + " dmg " + r.dmg + "  " + r.connected + " connected, " + r.hurt + " hurt  truthConnected=" + r.truthConnected + " guessConnected=" + r.guessConnected + "  via " + r.method);
}
console.log("");
const idle = rows.filter((r) => r.shape === "guessIdle");
console.log("=== why the ownHitlag veto does not rule out the guess on the " + idle.length + " guessIdle hits ===");
console.log("  the victim froze on this frame (the veto only runs when they did): " + idle.filter((r) => r.victimFroze).length + " of " + idle.length);
console.log("  the guess is frozen by a hit of their OWN (broader test, so the veto");
console.log("     would let them through anyway):                                " + idle.filter((r) => r.guessFrozenByOwn).length + " of " + idle.length);
console.log("  the truth is frozen by a hit of their own:                        " + idle.filter((r) => r.truthFrozenByOwn).length + " of " + idle.length);
const reachable = idle.filter((r) => r.victimFroze && !r.guessFrozenByOwn);
console.log("  victim froze AND guess not frozen by own hit -> the veto SHOULD have fired: " + reachable.length);
for (const r of reachable.slice(0, 10)) console.log("     " + r.file + " f" + r.frame + " P" + r.victim + " dmg " + r.dmg + " via " + r.method);
console.log("");
console.log("=== and across all " + rows.length + " ===");
console.log("  victim froze on the frame: " + rows.filter((r) => r.victimFroze).length);
console.log("  guess frozen by own hit:   " + rows.filter((r) => r.guessFrozenByOwn).length);
console.log("  truth frozen by own hit:   " + rows.filter((r) => r.truthFrozenByOwn).length);
console.log("  neither frozen by own hit: " + rows.filter((r) => !r.guessFrozenByOwn && !r.truthFrozenByOwn).length + "  (projectiles and throw releases freeze nobody on the attacking side)");
console.log("");
const both = (f) => rows.filter(f).length;
console.log("");
console.log("=== Melee's own tie-break: the hit with the most knockback wins ===");
console.log("  ftColl_8007A06C logs every hit landing this frame and keeps the largest kb.");
console.log("  the TRUTH would have produced more    " + both((r) => r.bigger === "truth") + "   <- the rule agrees with the game");
console.log("  the GUESS would have produced more    " + both((r) => r.bigger === "guess"));
console.log("  a tie                                 " + both((r) => r.bigger === "tie"));
console.log("  cannot tell (no hitbox for one side)  " + both((r) => r.bigger == null));
for (const shape of ["guessBusy", "nobodyConnected", "guessIdle", "sharedVictim"]) {
  const g = rows.filter((r) => r.shape === shape);
  if (!g.length) continue;
  console.log("    " + shape.padEnd(16) + " truth bigger " + String(g.filter((r) => r.bigger === "truth").length).padStart(3) + "   guess bigger " + String(g.filter((r) => r.bigger === "guess").length).padStart(3) + "   tie " + String(g.filter((r) => r.bigger === "tie").length).padStart(3) + "   unknown " + String(g.filter((r) => r.bigger == null).length).padStart(3) + "   of " + g.length);
}
const SPD = rows.filter((r) => r.truthSpeed !== null || r.guessSpeed !== null);
console.log("");
console.log("=== does the predicted launch SPEED discriminate? ===");
console.log("  hits with a launch vector and knockback data for at least one side: " + SPD.length + " of " + rows.length);
console.log("  TRUTH matches, guess does NOT   " + both((r) => r.truthSpeed === true && r.guessSpeed === false) + "   <- the signal fixes these");
console.log("  guess matches, TRUTH does not   " + both((r) => r.guessSpeed === true && r.truthSpeed === false) + "   <- the signal would keep these wrong");
console.log("  both match                      " + both((r) => r.truthSpeed === true && r.guessSpeed === true) + "   (no help)");
console.log("  neither matches                 " + both((r) => r.truthSpeed === false && r.guessSpeed === false));
console.log("  silent on one side              " + both((r) => r.truthSpeed === null || r.guessSpeed === null));
for (const shape of ["guessBusy", "nobodyConnected", "guessIdle", "sharedVictim"]) {
  const g = rows.filter((r) => r.shape === shape);
  if (!g.length) continue;
  const win = g.filter((r) => r.truthSpeed === true && r.guessSpeed === false).length;
  const lose = g.filter((r) => r.guessSpeed === true && r.truthSpeed === false).length;
  console.log("    " + shape.padEnd(16) + " fixes " + String(win).padStart(3) + "   keeps wrong " + String(lose).padStart(3) + "   of " + g.length);
}
console.log("");
console.log("  by the method that produced the wrong answer, which is where a rule would go:");
for (const method of [...new Set(rows.map((r) => r.method))].sort((a, b) => rows.filter((r) => r.method === b).length - rows.filter((r) => r.method === a).length)) {
  const g = rows.filter((r) => r.method === method);
  const win = g.filter((r) => r.truthSpeed === true && r.guessSpeed === false).length;
  const lose = g.filter((r) => r.guessSpeed === true && r.truthSpeed === false).length;
  const silent = g.filter((r) => r.truthSpeed === null || r.guessSpeed === null).length;
  console.log("    " + String(method).padEnd(20) + " of " + String(g.length).padStart(3) + ":  fixes " + String(win).padStart(3) + "   keeps wrong " + String(lose).padStart(3) + "   silent " + String(silent).padStart(3));
}
console.log("");
console.log("  the two halves of the channel together (angle AND speed, either one deciding):");
const decides = (r, who, other) => (r[who + "Speed"] === true || r[who + "Angle"] === true) && r[other + "Speed"] !== true && r[other + "Angle"] !== true;
console.log("  TRUTH only                      " + both((r) => decides(r, "truth", "guess")));
console.log("  GUESS only                      " + both((r) => decides(r, "guess", "truth")));

const A = rows.filter((r) => r.truthAngle !== null || r.guessAngle !== null);
console.log("=== does the launch angle discriminate? ===");
console.log("  hits with a recorded launch vector and angle data for at least one side: " + A.length + " of " + rows.length);
console.log("  TRUTH matches, guess does NOT   " + both((r) => r.truthAngle === true && r.guessAngle === false) + "   <- the signal fixes these");
console.log("  guess matches, TRUTH does not   " + both((r) => r.guessAngle === true && r.truthAngle === false) + "   <- the signal would keep these wrong");
console.log("  both match                      " + both((r) => r.truthAngle === true && r.guessAngle === true) + "   (no help)");
console.log("  neither matches                 " + both((r) => r.truthAngle === false && r.guessAngle === false));
console.log("  no angle data for one side       " + both((r) => r.truthAngle === null || r.guessAngle === null));
console.log("");
console.log("  by bucket, truth-matches-and-guess-does-not:");
for (const shape of ["guessBusy", "nobodyConnected", "guessIdle", "sharedVictim"]) {
  const g = rows.filter((r) => r.shape === shape);
  const win = g.filter((r) => r.truthAngle === true && r.guessAngle === false).length;
  const lose = g.filter((r) => r.guessAngle === true && r.truthAngle === false).length;
  console.log("     " + shape.padEnd(17) + " " + String(win).padStart(3) + " fixed, " + String(lose).padStart(3) + " kept wrong, of " + g.length);
}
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
