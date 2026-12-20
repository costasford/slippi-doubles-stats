// A fighter's freeze count, rebuilt for a replay too old to record it.
//
// The post-frame's "Hitlag frames remaining" (0x49) was added in Slippi 3.8.0; its State Bit Flags 2, 0x20, "Is in
// hitlag", in 2.0.0 (project-slippi/slippi-wiki SPEC.md at 3a85ce8, read 15 Dec 2026). The bit is set on exactly the
// posts whose count is above 0: measured over the first five games of D:/Slippi/2026-10, 9,480 of 9,480 posts with a
// count above 0 carry it and 176,025 of 176,025 at 0 do not (.cache/debug/hitlag-rebuild/peek.mjs). A freeze counts
// down by one a frame, so the count on a frame is the number of frames until the bit clears, which a parse of the whole
// replay can read ahead to.
//
// What that misses: a freeze restarted inside a freeze -- a second hit, or a second landing -- whose posts before the
// restart read ahead to the later end. Over that set's first 20 games 41,362 of 42,215 posts in a freeze were rebuilt
// exactly; of the other 853, 837 read longer and 16 shorter, every one read off ahead of such a restart
// (.cache/debug/hitlag-rebuild/rebuild.mjs). See OUTSTANDING.md 7a, "A freeze count and an item's owner rebuilt for an
// older replay — built".
import { characters } from "@slippi/slippi-js";
import { flagByte, selectIdOnFrame } from "./replayFlags.mjs";
import { moveIdOf, blasterFiresOn, BLASTER_SHOT_FRAMES } from "./staleMoves.mjs";

const IN_HITLAG = 0x20;
// The guard states, GuardOn to GuardReflect, GuardSetOff among them, and a Yoshi's own, GuardOn to his second GuardOn,
// his GuardDamage the shield hit's (ftCommon/forward.h and ftYoshi/forward.h at 2f8eab8, as src/staleMoves.mjs reads
// them); the Thrown states, ThrownF to ThrownLw; Yoshi's internal id (src/knockback.mjs's INTERNAL_NAMES).
const GUARD = [178, 182];
const GUARD_SET_OFF = 181;
const YOSHI_GUARD = [341, 345];
const YOSHI_GUARD_DAMAGE = 344;
const THROWN = [239, 243];
const DAMAGE_FLY = [0x57, 0x5b];
const YOSHI_INTERNAL = 14;
const SHOOTERS = [1, 22];
const THROWS = [219, 222];

/**
 * Sets post.hitlagRemaining on every fighter's post of a replay that carries none, from the "in hitlag" bit read ahead
 * to its clearing. Leaves a replay that records the count, or carries no flags, untouched.
 */
export function rebuildHitlag(frames) {
  if (!frames) return frames;
  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  for (const k of keys) {
    const f = frames[k];
    for (const grp of ["players", "followers"]) {
      for (const e of Object.values(f?.[grp] ?? {})) {
        if (e?.post && e.post.hitlagRemaining !== undefined) return frames;
      }
    }
  }
  if (!keys.some((k) => ["players", "followers"].some((grp) => Object.values(frames[k]?.[grp] ?? {}).some((e) => e?.post?.stateFlags != null)))) return frames;
  const slots = new Set();
  for (const k of keys) for (const grp of ["players", "followers"]) for (const i of Object.keys(frames[k]?.[grp] ?? {})) slots.add(`${grp}:${i}`);
  for (const slot of slots) {
    const [grp, i] = slot.split(":");
    let next = 0;
    for (let n = keys.length - 1; n >= 0; n--) {
      const post = frames[keys[n]]?.[grp]?.[i]?.post;
      if (!post || post.stateFlags == null) {
        next = 0;
        continue;
      }
      const count = (flagByte(post.stateFlags, 2) & IN_HITLAG) !== 0 ? next + 1 : 0;
      post.hitlagRemaining = count;
      next = count;
    }
  }
  if (process.env.SDS_NO_REBUILD_RESTART !== "1") markRestarts(frames, keys, [...slots].map((s) => s.split(":")));
  return frames;
}

// A freeze restarted inside a freeze, read where the replay shows it: the fighter hurt again inside the run (a hit sets
// its victim's freeze afresh), or another fighter's freeze beginning inside it and ending on its last frame where the run
// is longer than any one hit of the damage that began it could freeze (the largest a hit of d freezes, electric and
// uncrouched, below 20: d his own damage on its first frame, else the largest of the fighters frozen afresh beside him).
// The posts before the last such restart read one less than the look-ahead, so that the restart reads as a fresh freeze
// (the count not falling) where the look-ahead read a countdown into it. Over the first 20 games of D:/Slippi/2026-10,
// frames reading as a fresh freeze as the recorded count does, 42,094 of 42,215 against the plain look-ahead's 41,997
// (.cache/debug/hitlag-rebuild/shared-end.mjs). As built, with the multi-restart below, 15 Dec 2026: 42,077 posts read
// as fresh where the recorded count is, 3 read fresh where it is not, 135 missed, and 41,430 rebuilt exactly against
// the plain look-ahead's 41,362 (.cache/debug/hitlag-rebuild/check-src.mjs).
function markRestarts(frames, keys, slots) {
  const at = (k, [grp, i]) => frames[k]?.[grp]?.[i]?.post;
  const count = (k, slot) => at(k, slot)?.hitlagRemaining ?? 0;
  const rise = (k, slot) => {
    const x = at(k, slot)?.percent, y = at(k - 1, slot)?.percent;
    return x != null && y != null ? x - y : 0;
  };
  const most = (d) => Math.min(20, Math.trunc(Math.trunc(Math.trunc(d) * Math.fround(1 / 3) + 3) * 1.5));
  // Every run's first and last frame off the look-ahead, read before any post is changed.
  const ends = new Map(slots.map((slot) => [slot, new Map()]));
  for (const slot of slots) for (const k of keys) if (count(k, slot) > 0 && count(k - 1, slot) === 0) ends.get(slot).set(k, k + count(k, slot) - 1);
  const freshRun = (k, slot) => ends.get(slot).has(k);
  const runEnd = (k, slot) => ends.get(slot).get(k);
  const marks = [];
  const ranOut = [];
  for (const slot of slots) {
    for (const a of keys) {
      if (!freshRun(a, slot)) continue;
      const e = runEnd(a, slot);
      let d = rise(a, slot);
      if (!(d > 0)) for (const o of slots) if (o !== slot && freshRun(a, o) && rise(a, o) > d) d = rise(a, o);
      const tooLong = d > 0 && e - a + 1 > most(d);
      // A run begun with no damage -- on a shield, or a tip -- says nothing of how long it should be, so the too-long
      // test cannot ask it. Two readings restart it all the same, read off the four stripped arms' losses as the page
      // answers them (17 Dec 2026; OUTSTANDING.md 7a, "A shield's two-step and a tip's first frame, rebuilt"):
      // - hurt-beside: another fighter hurt inside it, frozen afresh, his freeze ending with this one, and his own
      //   lastHitBy naming this fighter, or this fighter being thrown (239-243), whose body's hit the game credits to
      //   the thrower -- a landing inside the freeze, which sets the lander's freeze to its own (SDS_NO_REBUILD_HURT_BESIDE=1);
      // - shield-entry: a fighter frozen in a guard state but GuardSetOff (178-182; a Yoshi's 341-345 but his
      //   GuardDamage, 344) who enters it on the next frame as another fighter's freeze begins and ends with his
      //   (SDS_NO_REBUILD_SHIELD_ENTRY=1). Read on four Falcos, each frozen alone in Guard, his lastHitBy turned to
      //   the attacker, the attacker frozen a frame later: why the game posts the two a frame apart is not read.
      // Over every game of D:/Slippi/2026-10 against the recorded count (.cache/debug/hitlag-rebuild/shield-diff.mjs,
      // shield-both3-new.txt): 284 posts more read as a fresh freeze where the record does, 12 fewer -- each a landing
      // whose own freeze matched the countdown, so the record shows none (Fighter_procCollResolve; CLAUDE.md, "two hits
      // on one frame show in the freeze") -- 44 counts more exact and 10 fewer. The shield-entry reading alone, 3 more
      // and none fewer (shield-enter-new.txt). Without the record's test, the hurt-beside reading broke 7 in the first
      // 20 games against 21 more, each a shield hit beside a third fighter's freeze ending on the same frame.
      const st = at(a, slot)?.actionStateId;
      const st1 = at(a + 1, slot)?.actionStateId;
      const yoshi = at(a, slot)?.internalCharacterId === YOSHI_INTERNAL;
      const undamaged = !(d > 0);
      const shieldEntry =
        undamaged && e > a && process.env.SDS_NO_REBUILD_SHIELD_ENTRY !== "1" &&
        ((st >= GUARD[0] && st <= GUARD[1] && st !== GUARD_SET_OFF && st1 === GUARD_SET_OFF) ||
          (yoshi && st >= YOSHI_GUARD[0] && st <= YOSHI_GUARD[1] && st !== YOSHI_GUARD_DAMAGE && st1 === YOSHI_GUARD_DAMAGE));
      const hurtBeside = undamaged && process.env.SDS_NO_REBUILD_HURT_BESIDE !== "1";
      const thrown = (k) => at(k, slot)?.actionStateId >= THROWN[0] && at(k, slot)?.actionStateId <= THROWN[1];
      const endsWith = (k, o) => o !== slot && freshRun(k, o) && runEnd(k, o) === e;
      // own-landing: a run begun with damage whose length is no freeze that damage gives -- plain, electric or crouched,
      // to the cap -- restarted where another fighter is hurt, his posted freeze ending with this one and his lastHitBy
      // naming this fighter: a landing of his own inside his freeze, which sets the lander's freeze to the landing's own
      // (Fighter_procCollResolve; CLAUDE.md, "two hits on one frame show in the freeze"). Read off the stripped arms' blind
      // losses, 17 Dec 2026 (.cache/debug/blind-loss/cause.mjs, census.mjs): an attacker unhurt, his victim hurt as his
      // freeze ran on, the most common class of restart missed. Over every game of D:/Slippi/2026-10 against the recorded
      // count (.cache/debug/blind-loss/whole-set.txt): 107 counts more exact, 264 restarts fewer missed, 16 fewer read
      // where the record shows none. Every answer as the page reads it the same on both stripped versions of every
      // record set; blind, 48 lost at 3.7 to 46, 66 at 3.5 to 64, none newly lost (OUTSTANDING.md 7a, "An attacker's own
      // landing restarts his rebuilt freeze -- built"; SDS_NO_REBUILD_LANDING=1).
      // Measured and rejected the same day: a restart at any hurt of this fighter's own inside a run whose length fits no
      // freeze, or begun undamaged -- 538 restarts fewer missed but 93 more read where the record shows none (most a hit
      // whose new freeze matched the countdown, the rest a Fox laser's, which freezes nobody), and on the main collection
      // and the second set 1 answer as the page reads it turned open at each version; and a shield hit's second freeze
      // read as a restart, 7 counts fewer exact and 6 more read where none shows over the first 20 games.
      const hh = Math.trunc(Math.trunc(d) * Math.fround(1 / 3) + 3);
      const fitsLen = d > 0 && [hh, Math.trunc(hh * 1.5), Math.trunc(hh * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(e - a + 1);
      const ownLanding = !undamaged && !fitsLen && process.env.SDS_NO_REBUILD_LANDING !== "1";
      // hurt-fit: in the same run, the fighter hurt again where the rest of the run is exactly that hit's own freeze (plain,
      // electric or crouched): a hit overwrites its victim's freeze, so the run restarted there. Read off the blind strips'
      // losses, 19-20 Dec 2026: most of the 33 the main collection lost at 3.5.0 to the freeze showed one fighter's count
      // off by one on the frame before the hit alone, a freeze begun there and restarted by the hit. Over every game of
      // D:/Slippi/2026-10 against the recorded count (.cache/debug/hitlag-rebuild/hurtfit-diff.mjs, hurtfit1.txt): 197
      // counts fixed and 10 broken, 180 fresh freezes read right and 53 read where the record shows none -- a hit whose own
      // freeze matched the countdown, which the record cannot show. On answers, stripped to 3.7.0: as the page, none moved on
      // either set; blind, none on the second set and on the main collection 7 right and none lost, 669 more answered by
      // exact damage as the native replay answers them; stripped to 3.5.0, the same, the main collection's blind loss 35 to 28 (OUTSTANDING.md 7a, "A hit that restarts a freeze begun the frame
      // before — built"; SDS_NO_REBUILD_HURT_FIT=1). Measured and rejected the same day: the same asked of a run begun
      // undamaged too, 258 counts fixed against 71 broken, and on the second set 1 answer as the page turned open (3 blind).
      const fitsOwn = (dd, len) => { const h = Math.trunc(Math.trunc(dd) * Math.fround(1 / 3) + 3); return [h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(len); };
      const hurtFit = !undamaged && !fitsLen && process.env.SDS_NO_REBUILD_HURT_FIT !== "1";
      // flyer-body: a thrown fighter flying (DamageFly, 0x57-0x5B) whose body lands on another fighter -- that fighter hurt
      // where her posted freeze ends with this run, her lastHitBy the flyer's own, the thrower -- restarts the flyer's freeze
      // there: a landing sets its lander's freeze to its own (Fighter_procCollResolve), and a thrown body's landing is the
      // flyer's own hitbox, logged to the thrower (ftColl_80076ED8; CLAUDE.md, "lastAttackLanded"). Read off the blind
      // strips' losses, 20 Dec 2026: seven of the main collection's 28 at 3.5.0 were a flyer refrozen this way. Measured at
      // 3.5.0 against 2d34c5a (OUTSTANDING.md 7a, "A thrown body's landing restarts its flyer's rebuilt freeze — built";
      // SDS_NO_REBUILD_FLYER_BODY=1), and at 3.7.0: as the page answers nothing moved on either set; blind 3 turned right on
      // the main collection at each version and nothing turned wrong; against the recorded freeze over the second set, 3 fresh freezes fixed, none
      // broken. Measured and rejected the same day: own-landing and hurt-fit asked past a run whose length fits a freeze
      // of its first damage (two of the losses fit an electric freeze by chance) -- the three together 227 fresh freezes
      // fixed against 134 broken; own-landing alone 107 against 20, but blind 1 right on the second set and 2 wrong on the
      // main collection; the flyer alone past the fit 2 against 9. And several restarts in one run, each on evidence found
      // below the first: 1 fresh freeze fixed and 1 broken over the second set, not run on answers.
      const flyerBody = (undamaged || !fitsLen) && process.env.SDS_NO_REBUILD_FLYER_BODY !== "1";
      // flyer-in-run: the fighter the body lands on may be frozen already -- a holder's own pummel running into it -- so her
      // run is not fresh there; asked as own-landing asks it, her posted freeze running from the frame to this run's end
      // (as at D:/Slippi/doubles 20260713T141413 f1309). Over D:/Slippi/2026-10 against the recorded count, 3 fresh freezes
      // fixed and 2 broken, 3 counts made exact; with nested (below) on answers at 3.5.0, OUTSTANDING.md 7a, "A run
      // restarted twice, read again before its restart — built" (SDS_NO_REBUILD_FLYER_IN_RUN=1).
      const flyerInRun = process.env.SDS_NO_REBUILD_FLYER_IN_RUN !== "1";
      const endsIn = (k, o, end) => o !== slot && count(k, o) > 0 && k + count(k, o) - 1 === end;
      const flying = (k) => at(k, slot)?.actionStateId >= DAMAGE_FLY[0] && at(k, slot)?.actionStateId <= DAMAGE_FLY[1];
      let j = a;
      for (let k = e; k > a; k--) {
        if (hurtFit && rise(k, slot) > 0.001 && fitsOwn(rise(k, slot), e - k + 1)) { j = k; break; }
        if (rise(k, slot) > 0.001 && tooLong) { j = k; break; }
        if (tooLong && slots.some((o) => endsWith(k, o))) { j = k; break; }
        if (hurtBeside && slots.some((o) => endsWith(k, o) && rise(k, o) > 0.001 && (at(k, o)?.lastHitBy === Number(slot[1]) || thrown(k)))) { j = k; break; }
        if (shieldEntry && k === a + 1 && slots.some((o) => endsWith(k, o))) { j = k; break; }
        if (ownLanding && slots.some((o) => o !== slot && count(k, o) > 0 && k + count(k, o) - 1 === e && rise(k, o) > 0.001 && at(k, o)?.lastHitBy === Number(slot[1]))) { j = k; break; }
        if (flyerBody && flying(k) && slots.some((o) => (flyerInRun ? endsIn(k, o, e) : endsWith(k, o)) && rise(k, o) > 0.001 && at(k, o)?.lastHitBy === at(k, slot)?.lastHitBy && at(k, slot)?.lastHitBy < 4)) { j = k; break; }
      }
      for (let k = a; k < j; k++) marks.push(at(k, slot));
      const bounds = j > a ? [j] : [];
      // nested: a run restarted more than once -- a pummel's freeze, the throw's release, the body's landing, the bit never
      // clearing -- shows only its last restart to the search above; the part before it is a run of its own ending the
      // frame before the restart, so the same search, its tests asked of that end, is run again on it while it does not
      // fit a freeze of its first damage, each restart found read as one more fresh freeze. Over D:/Slippi/2026-10 against
      // the recorded count, 49 fresh freezes fixed and 3 broken, 7 counts made exact and 3 broken. With flyer-in-run on
      // answers at 3.5.0 against 4defc14: as the page answers nothing moved on either set; blind the main collection
      // turned 2 right, nothing turned wrong (OUTSTANDING.md 7a, "A run restarted twice, read again before its restart —
      // built"; SDS_NO_REBUILD_NESTED=1). An earlier form asking each test of the run's own end (rf-exp.mjs) found 1 and
      // broke 1.
      if (process.env.SDS_NO_REBUILD_NESTED !== "1") {
        let J = j;
        while (J > a + 1) {
          const E = J - 1;
          if (d > 0 && [hh, Math.trunc(hh * 1.5), Math.trunc(hh * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(E - a + 1)) break;
          const segLong = d > 0 && E - a + 1 > most(d);
          const ends2 = (k, o) => o !== slot && freshRun(k, o) && runEnd(k, o) === E;
          let j2 = a;
          for (let k = E; k > a; k--) {
            if (!undamaged && process.env.SDS_NO_REBUILD_HURT_FIT !== "1" && rise(k, slot) > 0.001 && fitsOwn(rise(k, slot), E - k + 1)) { j2 = k; break; }
            if (rise(k, slot) > 0.001 && segLong) { j2 = k; break; }
            if (segLong && slots.some((o) => ends2(k, o))) { j2 = k; break; }
            if (hurtBeside && slots.some((o) => ends2(k, o) && rise(k, o) > 0.001 && (at(k, o)?.lastHitBy === Number(slot[1]) || thrown(k)))) { j2 = k; break; }
            if (shieldEntry && k === a + 1 && slots.some((o) => ends2(k, o))) { j2 = k; break; }
            if (!undamaged && process.env.SDS_NO_REBUILD_LANDING !== "1" && slots.some((o) => endsIn(k, o, E) && rise(k, o) > 0.001 && at(k, o)?.lastHitBy === Number(slot[1]))) { j2 = k; break; }
            if (process.env.SDS_NO_REBUILD_FLYER_BODY !== "1" && flying(k) && slots.some((o) => (flyerInRun ? endsIn(k, o, E) : ends2(k, o)) && rise(k, o) > 0.001 && at(k, o)?.lastHitBy === at(k, slot)?.lastHitBy && at(k, slot)?.lastHitBy < 4)) { j2 = k; break; }
          }
          if (j2 === a) break;
          for (let m = a; m < j2; m++) marks.push(at(m, slot));
          bounds.push(j2);
          J = j2;
        }
      }
      // tip-first: a run begun with no damage and restarted on its next frame, whose first hurt lands exactly as a hit of
      // that hurt's damage would have frozen it from the start -- a tip, whose half lands as the freeze it began runs out
      // (the resolver's phantom-timer) -- reads on its first frame the frames until that half, which the restart hid. On
      // all four shield residues the half's freeze was the first frame's recorded count (2.49 and 3, 4.5 and 4, 9.0 and
      // 6, 4.2 and 4). Over D:/Slippi/2026-10, 3 counts more exact, none fewer (SDS_NO_REBUILD_TIP_FIRST=1).
      if (undamaged && j === a + 1 && process.env.SDS_NO_REBUILD_TIP_FIRST !== "1") {
        for (let r = a + 1; r <= e; r++) {
          if (!(rise(r, slot) > 0.001)) continue;
          if (Math.trunc(Math.trunc(rise(r, slot)) * Math.fround(1 / 3) + 3) === r - a && at(a, slot)) ranOut.push([at(a, slot), r - a]);
          break;
        }
      }
      // Every restart by a hurt inside a too-long run, not only the last: where the stretch before it is exactly the
      // freeze its own hit gives (plain, electric or crouched), that freeze ran out on the restart and the count runs
      // down to it -- a hit landing again as each freeze ends, a Young Link's bomb exploding three times, three frames
      // apart (multi-restart; SDS_NO_REBUILD_MULTI=1 leaves the one restart above alone).
      // Its three losses on the stripped arms, read (D:/Slippi/doubles, blind, stripped to 3.7 and 3.5 alike), each a
      // second hurt two frames into a freeze, which fits the crouch's cut of a 3 (trunc(3 x 2/3)), read as the freeze
      // run out where it was not: 20250428T185730 f3786, a thrown victim frozen 3 by a hit of 2 at f3784 and a throw's
      // release of 3 landing inside it without restarting it, the throw's 20 at f3787; 20260714T210809 f5774 and
      // 20250413T185724 f2741, a hit under 3 frozen 4 (electric) and overwritten by the next. Two narrowings were tried over the first 20 games of D:/Slippi/2026-10 and
      // dropped: passing over a hurt where a later one lands exactly as the plain or electric freeze runs out (5 posts
      // moved, none to the recorded count; one fresh freeze lost), and the cut only for a victim in Squat, SquatWait or
      // SquatRv on the frame before (2 counts more exact, 2 fresh freezes lost) (.cache/debug/hitlag-rebuild/
      // skip-diff.mjs, crouch-diff.mjs). Both reasons are hits landing inside a freeze, which overwrite it and which
      // nothing here models (since 20 Dec 2026 the overwrite below reads the counts before a restart; this passing over
      // stands as it was).
      // overwrite: the counts before a restart read as the first hit's own freeze counting down, which the later hit
      // overwrites (Fighter_procCollResolve; CLAUDE.md, "two hits on one frame show in the freeze") -- each segment between
      // the run's restarts (`bounds`) or, for a run that fits no freeze of its damage, between its hurts, given the plain
      // freeze of its own first damage, an unhurt attacker's the damage of the fighter hurt beside him who names him,
      // where that freeze reaches the next restart (SDS_NO_REBUILD_OVERWRITE=1). Before it, those frames read as the
      // plain countdown less one or, where the gap was a freeze's length, as run out on the restart (20260730T153231
      // f7300-7307, a victim's 7 read as 4, another's 7 as 10). Over every game of D:/Slippi/2026-10 against the
      // recorded count (.cache/debug/hitlag-rebuild/switch-count.mjs, overwrite-src.txt): 5,272 counts made exact and
      // 21 broken, 157 fresh freezes fixed and 6 broken. Its answer arms lost 3 right answers blind on the main collection
      // at 3.5.0 and 3.7.0, two a Falco's up throw's shots, electric, and one a throw's release, so:
      // throw-shot: a segment begun by a hurt under 4 whose credited fighter, a Fox or a Falco, is in a throw (219-222)
      // on the frame or the one before read as electric, x1.5 -- a throw's shots are electric (scripts/read-reflection-
      // data.mjs) and deal some 2, where a thrown body's 6 or a back throw's swing is plain -- and one begun on a fighter
      // just let go from Thrown (239-243) left to the reading before, a release's freeze not its damage's
      // (SDS_NO_REBUILD_THROW_SHOT=1). Against overwrite alone, over the same set (switch-count-src-on.mjs, owg3.txt):
      // 284 counts made exact and 5 broken, 2 fresh freezes fixed and 3 broken; reading every such segment electric,
      // the thrown body's and a lander's too, 282 and 39 (owg2.txt); leaving them all to the reading before, 5 and 27
      // (owg1.txt). With both on, every answer as the page reads it the same on both sets at 3.5.0 and 3.7.0; blind,
      // against the build before (arms U-y-* and U7-t-* against S-y-* and R7-t-*), the main collection 3 right more at
      // 3.5.0 and 5 at 3.7.0, the second set 1 at each, none lost (OUTSTANDING.md 7a, "The counts before a restart, read
      // as the first hit's freeze — built").
      const overwrite = process.env.SDS_NO_REBUILD_OVERWRITE !== "1";
      const throwShot = process.env.SDS_NO_REBUILD_THROW_SHOT !== "1";
      const plainUnknown = (s0) => {
        if (!throwShot) return false;
        const pre = at(s0 - 1, slot)?.actionStateId;
        if (pre >= THROWN[0] && pre <= THROWN[1]) return true;
        const by = at(s0, slot)?.lastHitBy;
        if (!(by >= 0 && by < 4)) return false;
        if (!(rise(s0, slot) > 0.001 && rise(s0, slot) < 4)) return false;
        return ([s0, s0 - 1].some((k) => { const p = frames[k]?.players?.[by]?.post; return p && SHOOTERS.includes(p.internalCharacterId) && p.actionStateId >= THROWS[0] && p.actionStateId <= THROWS[1]; })) ? "shock" : false;
      };
      if (overwrite && d > 0 && !fitsLen && bounds.length) {
        const bs = [a, ...bounds.sort((x, y) => x - y)];
        for (let n = 0; n + 1 < bs.length; n++) {
          const s0 = bs[n], r = bs[n + 1];
          let dd = rise(s0, slot);
          if (!(dd > 0.001)) { const named = slots.filter((o) => o !== slot && rise(s0, o) > 0.001 && at(s0, o)?.lastHitBy === Number(slot[1])); for (const o of (named.length ? named : slots.filter((o) => o !== slot && count(s0, o) > 0))) if (rise(s0, o) > (dd || 0)) dd = rise(s0, o); }
          const pu = plainUnknown(s0);
          if (!(dd > 0.001) || pu === true) continue;
          const h0 = Math.min(20, Math.trunc(Math.trunc(dd) * Math.fround(1 / 3) + 3));
          const h = pu === "shock" ? Math.min(20, Math.trunc(h0 * 1.5)) : h0;
          if (h >= r - s0) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), h - (k - s0)]);
        }
      }
      if (overwrite && d > 0 && !fitsLen) {
        let s0 = a;
        for (let r = a + 1; r <= e; r++) {
          if (!(rise(r, slot) > 0.001)) continue;
          const h = Math.min(20, Math.trunc(Math.trunc(rise(s0, slot) > 0 ? rise(s0, slot) : d) * Math.fround(1 / 3) + 3));
          const pu2 = plainUnknown(s0);
          const hs = pu2 === "shock" ? Math.min(20, Math.trunc(h * 1.5)) : h;
          if (pu2 === "shock") { if (hs >= r - s0) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), hs - (k - s0)]); }
          else if (pu2) { if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1" && [h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].includes(r - s0)) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]); }
          else if (h >= r - s0) for (let k = s0; k < r; k++) { if (at(k, slot)) ranOut.push([at(k, slot), h - (k - s0)]); }
          else if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1" && [Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].map((x) => Math.min(20, x)).includes(r - s0)) for (let k = s0; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]);
          s0 = r;
        }
      } else if (tooLong && process.env.SDS_NO_REBUILD_MULTI !== "1") {
        let s = a;
        for (let r = a + 1; r <= e; r++) {
          if (!(rise(r, slot) > 0.001)) continue;
          const h = Math.trunc(Math.trunc(rise(s, slot) > 0 ? rise(s, slot) : d) * Math.fround(1 / 3) + 3);
          if ([h, Math.trunc(h * 1.5), Math.trunc(h * Math.fround(2 / 3))].includes(r - s)) for (let k = s; k < r; k++) if (at(k, slot)) ranOut.push([at(k, slot), r - k]);
          s = r;
        }
      }
    }
  }
  for (const post of marks) if (post) post.hitlagRemaining -= 1;
  for (const [post, v] of ranOut) post.hitlagRemaining = v;
}

// An item's owner, rebuilt for a replay too old to record it (the Item Update's "Owner", 3.6.0, SPEC.md at 3a85ce8).
//
// An item a fighter makes is first listed as its maker's: its kind names the character (ITEM_KIND_MAKER, the decomp's
// It_Kind enum), and where two fighters are that character, the one whose post on that frame or the one before shows a
// move that makes an item (ITEM_MAKING_MOVES), the nearer where both or neither do. A kind no character makes -- a
// stage's own -- is owned by nobody, -1. Measured over the first 40 games of D:/Slippi/2026-10: right on the first
// listing of 2,580 of 2,582 items (1,219 with one such fighter, 1,204 of 1,206 with two, 157 of 157 stage items), and
// carried, on 196,177 of 196,397 later listings; the 215 others a reflection or a catch, which hands the item over
// (.cache/debug/hitlag-rebuild/owner.mjs, owner-change.mjs). See OUTSTANDING.md 7a, "A freeze count and an item's
// owner rebuilt for an older replay — built".
export const ITEM_KIND_MAKER = (() => {
  const m = {
    48: "Mario", 49: "Dr. Mario", 50: "Kirby", 51: "Kirby", 53: "Kirby", 54: "Fox", 55: "Falco", 56: "Fox", 57: "Falco", 58: "Link",
    59: "Young Link", 60: "Link", 61: "Young Link", 62: "Link", 63: "Young Link", 64: "Link", 65: "Young Link", 74: "Fox", 75: "Falco",
    76: "Link", 77: "Young Link", 78: "Ness", 79: "Sheik", 80: "Sheik", 81: "Pikachu", 82: "Pichu", 83: "Mario", 84: "Dr. Mario", 85: "Sheik",
    86: "Yoshi", 87: "Yoshi", 88: "Yoshi", 89: "Pikachu", 90: "Pikachu", 91: "Pichu", 92: "Pichu", 97: "Sheik", 98: "Peach", 99: "Peach",
    100: "Bowser", 101: "Ness", 102: "Ness", 103: "Peach", 104: "Peach", 105: "Luigi", 106: "Ice Climbers", 107: "Ice Climbers", 108: "Zelda",
    109: "Zelda", 110: "Mewtwo", 111: "Peach", 112: "Mewtwo", 113: "Ice Climbers", 123: "Young Link", 124: "Mr. Game & Watch",
  };
  for (let k = 66; k <= 73; k++) m[k] = "Ness";
  for (let k = 93; k <= 96; k++) m[k] = "Samus";
  for (let k = 114; k <= 122; k++) m[k] = "Mr. Game & Watch";
  for (let k = 130; k <= 157; k++) m[k] = "Kirby";
  return m;
})();

// The moves, by moveIdOf's id, in which a fighter makes an item: moved here from src/resolveAttacker.mjs, which reads it
// for makesItemIn, on 15 Dec 2026, unchanged.
export const ITEM_MAKING_MOVES = {
  Bowser: [18],
  "Dr. Mario": [18],
  Falco: [18, 19, 21, 54, 55, 56],
  Fox: [18, 19, 21, 54, 55, 56],
  "Ice Climbers": [2, 10, 12, 14, 15, 16, 17, 18, 19, 20, 21, 51, 52, 53, 54, 56, 61, 62],
  Kirby: [19, 20, 22, 23, 26, 27, 28, 29, 30, 31, 32, 33, 34, 36, 37, 40, 41, 42, 43, 44],
  Link: [18, 19, 21],
  Luigi: [18],
  Mario: [18, 19],
  Mewtwo: [18, 21, 53],
  "Mr. Game & Watch": [2, 6, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 50],
  Ness: [18, 19, 20],
  Peach: [6, 7, 10, 11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 53, 62],
  Pichu: [18, 21],
  Pikachu: [12, 13, 16, 17, 18, 20, 21],
  Samus: [18, 19, 21],
  Sheik: [18, 19, 20],
  Yoshi: [18, 20, 21],
  "Young Link": [18, 19, 21],
  Zelda: [19],
};

const COMMON_ITEM_LIMIT = 48;
// A Fox's or Falco's shine (moveIdOf's 21) is in ITEM_MAKING_MOVES, which the resolver's makesItemIn reads, but makes no
// item: on a shot's first listing beside two Foxes, one firing and one shining, it tied them and the nearer took the
// shot (D:/Slippi/doubles 20260716T181506 f6357, a Blaster shot of P1's rebuilt as P3's, who stood in his air shine, 365,
// as near). Passed over by the first listing alone (SDS_NO_REBUILD_SHINE=1 counts it again).
const SHINE_MAKES_NONE = new Set(["Fox", "Falco"]);
const SHINE_MOVE = 21;
const NOBODY = -1;

/**
 * Sets item.owner on every listed item of a replay that carries none, from its maker on its first listing (above).
 * `players` the Game Start's. Leaves a replay that records owners untouched, and a common item -- a Bob-omb, a Beam
 * Sword -- without one: who holds it is not read here.
 */
export function rebuildItemOwners(frames, players) {
  if (!frames) return frames;
  const keys = Object.keys(frames).map(Number).sort((a, b) => a - b);
  for (const k of keys) for (const it of frames[k]?.items ?? []) if (it.owner !== undefined) return frames;
  const picked = new Map((players ?? []).map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (post, i) => (post ? characters.getCharacterInfo(selectIdOnFrame(post, picked.get(i)))?.name ?? null : null);
  const making = (name, post) => {
    const move = post ? moveIdOf(name, post.actionStateId) : null;
    if (move != null && SHINE_MAKES_NONE.has(name) && move === SHINE_MOVE && process.env.SDS_NO_REBUILD_SHINE !== "1") return false;
    return move != null && !!ITEM_MAKING_MOVES[name]?.includes(move);
  };
  const owners = new Map();
  for (const k of keys) {
    for (const it of frames[k]?.items ?? []) {
      if (!owners.has(it.spawnId)) owners.set(it.spawnId, pillarBoltOwner(frames, k, it, owners) ?? firstOwner(frames, k, it, picked, nameOn, making));
      let owner = owners.get(it.spawnId);
      const thrown = THROWN_KINDS.has(it.typeId);
      if (owner !== undefined && owner !== NOBODY && (!thrown || process.env.SDS_NO_REBUILD_THROWN_REFLECT !== "1") && process.env.SDS_NO_REBUILD_REFLECT !== "1") {
        const reflector = reflectorOf(frames, k, it, owner, picked, nameOn, thrown);
        if (reflector != null) owners.set(it.spawnId, (owner = reflector));
      }
      if (owner !== undefined && THROWN_KINDS.has(it.typeId) && process.env.SDS_NO_REBUILD_CATCH !== "1") {
        const catcher = catcherOf(frames, k, it, picked);
        if (catcher != null) owners.set(it.spawnId, (owner = catcher));
      }
      if (owner !== undefined && owner !== NOBODY && (it.typeId === PK_THUNDER_HEAD || PK_THUNDER_TRAIL.has(it.typeId)) && process.env.SDS_NO_REBUILD_PKT_HIT_OUT !== "1") {
        const st = frames[k].players?.[owner]?.post?.actionStateId;
        if (st >= DAMAGE_FIRST && st <= DAMAGE_LAST) { it.owner = NOBODY; continue; }
      }
      if (owner !== undefined && owner !== NOBODY && PK_THUNDER_TRAIL.has(it.typeId) && process.env.SDS_NO_REBUILD_PKT_TRAIL !== "1") {
        const head = (frames[k].items ?? []).some((h) => h.typeId === PK_THUNDER_HEAD && (owners.get(h.spawnId) ?? owner) === owner);
        if (!head) { it.owner = NOBODY; continue; }
      }
      if (owner !== undefined) it.owner = owner;
    }
  }
  return frames;
}

// A Ness's PK Thunder trail (70-73) listed on a frame its head (69) is not is recorded owned by nobody: the head gone a
// frame before the trail, the trail's last listing -1 on 100 of 100 such listings over D:/Slippi/2026-10, 2026-11 and
// 2026-12 (the head listed beside it on 9,726 others, 12 of them -1, a Ness hit out of the move with the head still
// out; not read) (.cache/debug/hitlag-rebuild/pkt-head.mjs). SDS_NO_REBUILD_PKT_TRAIL=1 keeps the Ness.
const PK_THUNDER_HEAD = 69;
// And every piece, head and trail, listed on a frame its Ness stands in a damage state (75-91), hit out of the move:
// owned by nobody on that one listing, the pieces gone on the next (D:/Slippi/2026-10 20261029T215414 f2366, 363 to
// 86, and 20261029T220106 f5621, 363 to 88; 14 listings; .cache/debug/hitlag-rebuild/owner-check-still-new.txt).
// SDS_NO_REBUILD_PKT_HIT_OUT=1 keeps the Ness.
const DAMAGE_FIRST = 75;
const DAMAGE_LAST = 91;
const PK_THUNDER_TRAIL = new Set([70, 71, 72, 73]);

// A reflection hands a shot to its reflector (ftColl_CreateReflectHit; the owner the replay records changes on the frame
// the item is turned, its velocity reversed the frame after): a fighter other than its owner within REFLECT_REACH of it,
// in a state that reflects -- a powershield (GuardReflect, a Yoshi's 345), a Fox's or Falco's shine, a Mario's cape or a
// Dr. Mario's sheet -- where its x velocity changes sign on the frame or the next. Read off the 3.6+ replays' own owner
// changes: D:/Slippi/2026-10, .cache/debug/hitlag-rebuild/reflect-census.mjs. A Ness's bat, a Mewtwo's Confusion and a
// Zelda's Nayru's Love, which reflect, are not read; a catch is (catcherOf, below). Not read for a stage's item, owned
// by nobody.
// The kinds a fighter holds and throws -- a Link's or Young Link's bomb, a Peach's turnip -- bounce off a shield and are
// knocked back by a hitbox, turning their velocity beside a fighter as often as a reflection does: asked as the shots
// are, 475 more wrong listings than right over D:/Slippi/2026-10. They are read where the reflection shows on the frame
// itself -- the turn from the frame before to this one, the item's state unchanged (a turnip that hits and drops, 2 to 1,
// or has just left the hand, 4 to 2, is no reflection) -- and the reflector stands in a state the reflection enters:
// GuardReflect, a cape, or a Fox's or Falco's shine's Hit, 362 or 367, not its Start or Loop, whose hitbox knocks a
// turnip back (THROWN_REFLECT_STATES). Listings gained and lost against not reading them, 16 Dec 2026
// (.cache/debug/hitlag-rebuild/thrown-diff.mjs, cape-why.mjs): D:/Slippi/2026-10 176 and 0, 2026-11 116 and 0, 2026-12
// 104 and 0, D:/Slippi/doubles 2,198 and 0 (32 items there, 2 in each newer set), every listing of an item read against
// the owner the replay records. SDS_NO_REBUILD_THROWN_REFLECT=1 leaves them unread.
const THROWN_KINDS = new Set([58, 59, 99]);
// A catch or a pickup hands such an item to the fighter who takes it (it_802742F4 for a pickup; a catch read off the
// replays' owner changes): it comes back into a hand -- a bomb's state 0, a turnip's 0 or 4, the hand states
// src/staleMoves.mjs reads (BOMB_HELD_STATE, HELD_ITEM_STATES) -- from out of one, and is owned by the nearest fighter.
const HAND_STATES = { 58: [0], 59: [0], 99: [0, 4] };
function catcherOf(frames, k, it, picked) {
  const before = frames[k - 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const hand = HAND_STATES[it.typeId];
  if (!before || !hand.includes(it.state) || hand.includes(before.state)) return null;
  // A fighter in LightGet (92), the ground pickup, takes it ahead of a nearer one: a Young Link who had just dropped his
  // bomb stood nearer it than the Captain Falcon who picked it up (D:/Slippi/2026-10 20261014T162939 f2700, 6.5 against
  // 12.9), the rebuild keeping the bomb his for the rest of its life. SDS_NO_REBUILD_PICKUP_STATE=1 takes the nearest.
  const pickup = process.env.SDS_NO_REBUILD_PICKUP_STATE !== "1";
  let best = null, bestRank = Infinity;
  for (const i of picked.keys()) {
    for (const post of [frames[k]?.players?.[i]?.post, frames[k]?.followers?.[i]?.post]) {
      if (!post) continue;
      const far = Math.hypot(post.positionX - it.positionX, post.positionY - it.positionY);
      const rank = (pickup && post.actionStateId === LIGHT_GET && far <= pickupReach() ? 0 : 1e6) + far;
      if (rank < bestRank) (best = i), (bestRank = rank);
    }
  }
  return best;
}
const LIGHT_GET = 92;
// A fighter in LightGet within 30 of a bomb or turnip takes it ahead of a nearer one. It was 25 until
// 20260629T220158 f46: a Peach in LightGet 27 from a turnip moving into her hand (its state 1 to 4), a Marth
// in 244 at 10 given it, the record naming the Peach, one blind 3.5 answer wrong at f105 for it
// (OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built"; SDS_NO_REBUILD_PICKUP_30=1 gives the 25 back).
const pickupReach = () => (process.env.SDS_NO_REBUILD_PICKUP_30 === "1" ? 25 : 30);
const REFLECT_REACH = 25;
const GUARD_REFLECT = 182;
const SHINE_HIT = new Set([362, 367]);
const GROUND_JOLTS = new Set([90, 92]);
const REFLECT_STATES = {
  Fox: [360, 369], Falco: [360, 369], Mario: [345, 346], "Dr. Mario": [345, 346], Yoshi: [345, 345],
};
// A thrown kind reflected only in a state the reflection itself enters, a Fox's or Falco's shine's Hit, 362 or 367
// (their Start and Loop's hitbox knocks a turnip back unreflected), a cape, or a powershield.
const THROWN_REFLECT_STATES = { Fox: [362, 367], Falco: [362, 367], Mario: [345, 346], "Dr. Mario": [345, 346], Yoshi: [345] };
function reflectorOf(frames, k, it, owner, picked, nameOn, thrown = false) {
  const before = frames[k - 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const after = frames[k + 1]?.items?.find((x) => x.spawnId === it.spawnId);
  const turns = (a, b) => a && b && a.velocityX !== 0 && b.velocityX !== 0 && Math.sign(a.velocityX) !== Math.sign(b.velocityX);
  // A thrown kind falling straight down, its x velocity 0 on both frames, turns in y as a cape reflects it: two Young
  // Link bombs beside a Mario in his aerial cape (346), the recorded owner turning to him as y went from -0.15 to 0.20
  // and from -0.69 to 0.74 (D:/Slippi/2026-10 20261014T152110 f546, 20261014T153721 f2378). Read for a thrown kind
  // alone, in its THROWN_REFLECT_STATES; SDS_NO_REBUILD_VERTICAL_REFLECT=1 leaves it unread.
  const turnsUp = (a, b) => thrown && process.env.SDS_NO_REBUILD_VERTICAL_REFLECT !== "1" && a && b && a.velocityX === 0 && b.velocityX === 0 && a.velocityY < 0 && b.velocityY > 0;
  // still-reflect, 18 Dec 2026: a Pikachu's ground jolt (90) is listed with no velocity, so no turn shows; its owner
  // changed as a Falco's shine entered its Hit, 361 to 362, beside it (D:/Slippi/2026-10 20261029T230055 f2894). A
  // ground jolt, a Pikachu's or a Pichu's (90, 92), with no x velocity on either frame, is read where a Fox or Falco
  // enters 362 or 367 on the frame. Asked of every shot with no x velocity, it lost 126 listings for its 29 over
  // D:/Slippi/2026-10 (an air jolt, 89, beside the same shine among them; .cache/debug/hitlag-rebuild/refl-diff-new.txt).
  // SDS_NO_REBUILD_STILL_REFLECT=1 leaves it unread.
  // Measured and rejected the same day, over D:/Slippi/2026-10, listings gained and lost against not reading them
  // (switch-diff.mjs, refl-diff-new.txt): a shot's last listing, with no frame after to show the turn, handed to a
  // reflector in its state beside it -- two Falco lasers beside a powershield and two needles beside a shine Hit or a
  // cape had been named so (20261008T115152 f2004, 20261007T181921 f10692, 20261012T172602 f8715, 20261020T172208 f103)
  // -- 5 and 117; and the turn a frame on read only beside a powershield, a shine's or a cape's reflection taken on the
  // turn's own frame as five needles and a boomerang showed it (20261009T161932 f3647 and four more), 5 and 34.
  const stillOn = !thrown && GROUND_JOLTS.has(it.typeId) && process.env.SDS_NO_REBUILD_STILL_REFLECT !== "1";
  const onFrame = turns(before, it), nextFrame = !thrown && turns(it, after);
  const still = stillOn && before && before.velocityX === 0 && it.velocityX === 0;
  if (thrown ? !(onFrame || turnsUp(before, it)) || before.state !== it.state : !onFrame && !nextFrame && !still) return null;
  let best = null, bestFar = Infinity;
  for (const i of picked.keys()) {
    if (i === owner) continue;
    for (const [group, post] of [["players", frames[k]?.players?.[i]?.post], ["followers", frames[k]?.followers?.[i]?.post]]) {
      if (!post) continue;
      const st = post.actionStateId, who = nameOn(post, i), range = REFLECT_STATES[who];
      const reflecting = thrown ? THROWN_REFLECT_STATES[who]?.includes(st) : range && st >= range[0] && st <= range[1];
      if (st !== GUARD_REFLECT && !reflecting) continue;
      if (!thrown && !onFrame && !nextFrame) {
        const enteredHit = SHINE_HIT.has(st) && (who === "Fox" || who === "Falco") && !SHINE_HIT.has(frames[k - 1]?.[group]?.[i]?.post?.actionStateId);
        if (!enteredHit) continue;
      }
      const far = Math.hypot(post.positionX - it.positionX, post.positionY - it.positionY);
      if (far <= REFLECT_REACH && far < bestFar) (best = i), (bestFar = far);
    }
  }
  return best;
}

// A PK Fire pillar (67) is made by its bolt (66) as the bolt lands, and the game gives it the bolt's owner, a reflector's
// where the bolt was reflected: D:/Slippi/doubles 20250412T210003 f5153, a Ness's bolt powershielded by a Fox, the pillar
// recorded the Fox's, its six landings on the Fox's teammate his, read by the kind as the Ness's (blind at 3.5.0, six
// hits wrong; OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built"). The pillar takes the owner of
// the nearest bolt listed on the frame before its first listing, or on it. SDS_NO_REBUILD_PILLAR_BOLT=1 reads the kind.
function pillarBoltOwner(frames, k, it, owners) {
  if (it.typeId !== PK_FIRE_PILLAR || process.env.SDS_NO_REBUILD_PILLAR_BOLT === "1") return undefined;
  for (const u of [k - 1, k]) {
    let best, bestFar = Infinity;
    for (const b of frames[u]?.items ?? []) {
      if (b.typeId !== PK_FIRE_BOLT || !owners.has(b.spawnId)) continue;
      const far = Math.hypot(b.positionX - it.positionX, b.positionY - it.positionY);
      if (far < bestFar) (best = owners.get(b.spawnId)), (bestFar = far);
    }
    if (best !== undefined) return best;
  }
  return undefined;
}
const PK_FIRE_BOLT = 66;
// A Fox's and a Falco's laser, made on the Blaster's shot frame; not the gun (75), listed from the Blaster's start.
const BLASTER_LASERS = new Set([54, 55]);
// A Blaster's shot is first listed in state 0; a throw's shot in state 1 (three listings over the main collection, a Fox's
// up or back throw beside a Fox in his Blaster at its shot frame, given to the Blaster before this test).
const BLASTER_SHOT_STATE = 0;
const PK_FIRE_PILLAR = 67;

function firstOwner(frames, k, it, picked, nameOn, making) {
  if (it.typeId < COMMON_ITEM_LIMIT) return undefined;
  const maker = ITEM_KIND_MAKER[it.typeId];
  if (!maker) return NOBODY;
  const fighters = [...picked.keys()].filter((i) => nameOn(frames[k]?.players?.[i]?.post, i) === maker);
  if (fighters.length === 0) return NOBODY;
  const firing = (i) => [k, k - 1].some((u) => making(maker, frames[u]?.players?.[i]?.post) || making(maker, frames[u]?.followers?.[i]?.post));
  // shot-frame: of two Foxes or Falcos firing their Blaster, the one whose Loop stands at its shot frame on the frame
  // the laser is first listed, or one short of it on the frame before (blasterFiresOn, src/staleMoves.mjs), made it:
  // two Falcos in 345 side by side, the laser 0.5 from one's feet in y and 12.8 from the other's, the other at its shot
  // frame, 8, the record naming him (D:/Slippi/doubles 20260712T171527 f-16, and 20260803T165148 f1257 by x, 18.0
  // against 19.8; blind at 3.5.0, two hits wrong; OUTSTANDING.md 7a, "A PK Fire pillar owned by its bolt's owner — built").
  // SDS_NO_REBUILD_SHOT_FRAME=1 leaves it to the nearer.
  const shotOn = (i) => process.env.SDS_NO_REBUILD_SHOT_FRAME !== "1" && BLASTER_LASERS.has(it.typeId) && it.state === BLASTER_SHOT_STATE && !!BLASTER_SHOT_FRAMES[maker] &&
    (blasterFiresOn(maker, frames[k]?.players?.[i]?.post, true) || blasterFiresOn(maker, frames[k - 1]?.players?.[i]?.post, false));
  const far = (i) => Math.hypot(frames[k].players[i].post.positionX - it.positionX, frames[k].players[i].post.positionY - it.positionY);
  fighters.sort((a, b) => (firing(a) ? 0 : 1) - (firing(b) ? 0 : 1) || (shotOn(a) ? 0 : 1) - (shotOn(b) ? 0 : 1) || far(a) - far(b));
  return fighters[0];
}
