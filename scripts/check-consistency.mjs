// Does the attribution leave the frame's own bookkeeping consistent?
//
// Every rule in the resolver looks at the victim and ranks the players around
// them, one hit at a time. The game does not work that way: an attack comes
// out and connects with whoever is in it, and the replay records both sides of
// that event. When a hitbox connects its owner's lastAttackLanded changes,
// its owner freezes, and its owner's combo counter moves — evidence about the
// attacker, which the rules use only to break ties between candidates the
// victim already suggested.
//
// So this asks a different question: given who the rules credited, does the
// frame still add up? Three ways it might not.
//
//   attributed without a signature — the player credited with a hit shows no
//     sign on their own frame of having landed anything
//   unconsumed signature           — somebody's frame says they connected and
//     no hit on that frame was credited to them
//   double use                     — one player is credited with several hits
//     on a frame while somebody else's signature goes unused
//
// None of these is a rule and none of them changes an answer. They are a test
// of an answer, and a test that reads only the replay needs no ground truth —
// which matters because 4,159 of the 5,362 replays in one collection predate
// the attack-instance record and have no truth to be scored against at all.
// (Superseded in part, 5 Nov 2026: a truth can be had for those, by regenerating the
// replay in Slippi's playback build -- OUTSTANDING.md section 3, "A truth for the older
// replays: Slippi's playback build regenerates them with the record -- measured, not run".)
//
// What it is not is a proof. A signature can go unconsumed for reasons that
// have nothing to do with a wrong attribution: an attack that connected with
// a shield, one that deals no damage, a hit on a victim this filters out. So
// these are detectors and are scored as detectors, on the 357 tuning games
// where the record does give an answer — 62,602 hits with 28 wrong:
//
//                                    tuning, 28 wrong     held out, 74 wrong
//   any signature unconsumed         3.40%, 53.6%, 15.8x  3.38%, 64.9%, 19.2x
//   a lastAttackLanded unconsumed    1.43%, 46.4%, 32.5x  1.38%, 47.3%, 34.2x
//   the conjunction below            0.59%, 35.7%, 60.4x  0.55%, 37.8%, 69.2x
//   the conjunction within 40 units  0.41%, 28.6%, 69.6x  0.40%, 32.4%, 81.0x
//
// The held-out column is the one to read: 700 games nothing here was built
// against, where every detector holds its enrichment and each of them catches
// a little more than it did on the games it was measured on first.
//
// Enrichment, not precision, is the yardstick: on a resolver that is right
// 99.96% of the time, a detector flagging 1% of hits is mostly flagging
// correct answers no matter how good it is. 60x means a flagged hit is sixty
// times likelier to be wrong than one picked at random, and that is what
// turns an unsearchable haystack into a few hundred hits worth reading.
//
// The flags concentrate where the errors are: six of the eight the sharpest
// check catches are a held or thrown victim credited to whoever had hold of
// them, which is the largest single class of error left.
//
// It cannot be made to choose, and why not took two wrong answers to reach.
// Letting it hand the hit to the one player whose landed attack went unused
// is net negative in every form tried, over 17 games:
//
//   credited lacks lastAttackLanded, one other has it   fires 19, fixes 1, breaks 18
//   credited has no signature of any kind                fires 10, fixes 0, breaks 10
//   the same, that other within 40 units                 fires  7, fixes 0, breaks  7
//   the same, that other nearer than the credited player fires  7, fixes 0, breaks  7
//
// and widening the window only widens the damage: at +-3 frames it fires 43
// and breaks 42, at +-6 it breaks 56, at +-10 it breaks 82 and fixes nothing.
//
// The first explanation for that was that the evidence is missing — on those
// 18 breaks the player who really landed the hit showed nothing at all nine
// times. That reasoning is wrong, and the mistake is worth keeping written
// down: those 18 are selected for the credited player having no signature, so
// of course they are full of attackers without one. Measured over every hit
// the record names an attacker for instead of over the ones a check fired on,
// the true attacker's own frame shows something 93.34% of the time — a
// lastAttackLanded change on 67%, a freeze without damage on 77%, a combo
// counter moving on 27% — and on 90.29% of hits exactly one player other than
// the victim shows anything at all. The evidence is neither missing nor
// ubiquitous. It is present and it is specific.
//
// What fails is the shape of the override. It fires only where the credited
// player lacks a signature, which is to say it fires exactly in the 7% blind
// spot where this evidence is worst, and nowhere else.//
// Why the silence, and it is not randomness. ftColl_800763C0 in the decomp is
// the routine that writes the attacker's side of a hit, and it writes nothing
// unless the fighter has no combo victim yet or the person they just hit is
// the combo victim they already had:
//
//     if (fp_x2094 == NULL) { fp->x208C = attack_id; fp->x2090 = 1;
//                             fp->x2094 = victim; }
//     else if (fp_x2094 == victim) { ...increment... }
//     // otherwise nothing is written at all
//
// and ftColl_800764DC only clears that combo victim once the victim's own
// combo timer has run out. So from the moment you hit one player until their
// timer expires, every hit you land on anybody else leaves no trace on you:
// no lastAttackLanded, no combo counter, nothing. In doubles that is not an
// edge case, it is Tuesday.
//
// Measured against the replays over 17 games: of 218 hits where the true
// attacker's frame shows nothing at all, 213 — 97.7% — had a live combo count
// on them, and 121 of those had their previous hit on a different player. The
// blind spot is the decomp's condition, and it is visible in the replay,
// since currentComboCount is recorded per player.
//
// Which closes the question rather than leaving it open: add "and the credited
// player has no live combo count" to the override and it stops firing
// altogether — 0 times in 3,250 hits. Every case it ever fired on was an
// attacker the game had deliberately stopped recording.
//
// Asked straight out as a rule of its own — the one player showing a signature
// is the attacker — it is right 99.46% of the time on the 90% of hits where
// there is exactly one. That is genuinely good and still not good enough: the
// rules as they stand are right 99.66% on those same hits. Head to head the
// signature fixes 9 and breaks 15. Broken down by the rule it would be
// overriding, it loses to every one of them and wins in exactly one place, on
// the hits the resolver answers with nothing at all. Over the 357 tuning
// games: exact-damage -55, throw -26, release -24, move-timing -7, item -6,
// needle -1, against +279 on the 300 hits that had no answer — 279 of them
// right, none broken, because there is nothing there to break. Overriding
// wholesale is -349 on tuning and -596 on the held-out games.
//
// Which leaves one thing this evidence is good for, and it is not what it
// looked like at the start: filling in hits the rules decline, at 93%, where
// today there is nothing at all.
//
// So the attacker's side of the event is not a better answer than the rules
// have. It is an answer where they have none.
//
// Usage: node scripts/check-consistency.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { SlippiGame, calcDamageTaken } = await import("@slippi/slippi-js/node");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { isBeingHit } = await import("../src/doublesFlinchless.mjs");
const { isMagnifyingGlassTick } = await import("../src/magnifyingGlass.mjs");

const root = process.argv[2];
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const WINDOW = opt("--window", 1); // frames either side to look for a signature
const INVALID_SENTINEL = 6;

const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

/**
 * What a player's own frame says about whether they landed something.
 *
 * The three parts are kept apart because they are not equally trustworthy. A
 * change in lastAttackLanded is the game recording that this player's attack
 * connected. A fresh freeze is not: being hit freezes you too, and in doubles
 * so does having somebody you are holding hit by a third party, so a freeze
 * is only evidence when the player took no damage themselves.
 */
function signatureAt(frames, frameNumber, playerIndex) {
  const now = frames[frameNumber]?.players?.[playerIndex]?.post;
  const before = frames[frameNumber - 1]?.players?.[playerIndex]?.post;
  if (!now || !before) return null;
  const tookDamage = calcDamageTaken(now, before) > 0;
  return {
    attackLanded: now.lastAttackLanded !== before.lastAttackLanded && Boolean(now.lastAttackLanded),
    freshFreeze: !tookDamage && (now.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0),
    comboUp: (now.currentComboCount ?? 0) > (before.currentComboCount ?? 0),
  };
}

/** Did this player show any sign of landing something, within the window? */
function landed(frames, frameNumber, playerIndex) {
  const out = { attackLanded: false, freshFreeze: false, comboUp: false };
  for (let j = frameNumber - WINDOW; j <= frameNumber + WINDOW; j++) {
    const s = signatureAt(frames, j, playerIndex);
    if (!s) continue;
    out.attackLanded ||= s.attackLanded;
    out.freshFreeze ||= s.freshFreeze;
    out.comboUp ||= s.comboUp;
  }
  out.any = out.attackLanded || out.freshFreeze || out.comboUp;
  return out;
}

// A detector's score: of the answers that were wrong, how many did it flag,
// and of the answers that were right, how many did it flag anyway.
const detectors = {
  "attributed without any signature": { flaggedWrong: 0, flaggedRight: 0 },
  "attributed without lastAttackLanded": { flaggedWrong: 0, flaggedRight: 0 },
  "any signature went unconsumed": { flaggedWrong: 0, flaggedRight: 0 },
  "a lastAttackLanded went unconsumed": { flaggedWrong: 0, flaggedRight: 0 },
  // The conjunction: we credited somebody whose own frame says they landed
  // nothing, while somebody else's says they landed something and got no hit
  // for it. Either half alone is common and means little; together they are
  // the frame failing to add up.
  "credited a player who landed nothing while another's went unused": { flaggedWrong: 0, flaggedRight: 0 },
  "the same, with that other player within 40 units": { flaggedWrong: 0, flaggedRight: 0 },
  "one player credited twice, another's signature unused": { flaggedWrong: 0, flaggedRight: 0 },
};

// What would happen if the check did not merely flag but chose: where it
// fires and names exactly one player whose landed hit went unused, hand them
// the hit. A detector that flags well can still be a bad rule, because the
// hits it flags are overwhelmingly ones the resolver already got right.
const chooser = { fires: 0, oneCandidate: 0, fixes: 0, stillWrong: 0, breaks: 0 };

let games = 0;
let scored = 0;
let wrong = 0;
const samples = [];

for (const file of walk(root).slice(FROM, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3 || !atLeast(settings.slpVersion, "3.16.0")) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  games++;
  const base = path.basename(file);
  const idxs = settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));

  for (const k of Object.keys(frames).map(Number).sort((a, b) => a - b)) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;

    // Every hit on this frame, with the rules' answer and the game's.
    const hits = [];
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const prevPost = prev.players[v]?.post;
      if (!post || !prevPost) continue;
      const dmg = calcDamageTaken(post, prevPost);
      if (!(dmg > 0)) continue;
      if (!isBeingHit(post.actionStateId) && isMagnifyingGlassTick(post, prevPost, { frames, frameNumber: k, playerIndex: v })) continue;
      const truth = attackerByInstance(frames, k, v, idxs);
      if (truth === null || truth === v) continue;
      const originalRaw = post.lastHitBy;
      const originalInstance = post.instanceHitBy;
      post.lastHitBy = INVALID_SENTINEL;
      post.instanceHitBy = 0;
      let guess = null;
      try {
        guess = resolveAttacker(f, v, idxs, charByIdx, frames, k);
      } finally {
        post.lastHitBy = originalRaw;
        post.instanceHitBy = originalInstance;
      }
      if (!guess) continue;
      hits.push({ victim: v, dmg, truth, guess: guess.index, method: guess.method });
    }
    if (!hits.length) continue;

    const signatures = new Map(idxs.map((i) => [i, landed(frames, k, i)]));
    const credited = new Map();
    for (const h of hits) credited.set(h.guess, (credited.get(h.guess) ?? 0) + 1);
    const free = (i) => !credited.has(i) && !hits.some((h) => h.victim === i);
    const unconsumed = idxs.filter((i) => signatures.get(i).any && free(i));
    const unconsumedLanded = idxs.filter((i) => signatures.get(i).attackLanded && free(i));

    for (const h of hits) {
      scored++;
      const isWrong = h.guess !== h.truth;
      if (isWrong) wrong++;
      const sig = signatures.get(h.guess);
      const flag = (name, condition) => {
        if (!condition) return;
        detectors[name][isWrong ? "flaggedWrong" : "flaggedRight"]++;
        if (isWrong && samples.length < 12 && name === "the same, with that other player within 40 units") {
          samples.push(`${base} f${k} victim P${h.victim} dmg=${h.dmg.toFixed(2)} credited P${h.guess} (${h.method}), truth P${h.truth}`);
        }
      };
      const victimPost = f.players[h.victim]?.post;
      const near = unconsumedLanded.filter((i) => {
        const theirs = f.players[i]?.post;
        if (!theirs || !victimPost) return false;
        return Math.hypot((theirs.positionX ?? 0) - (victimPost.positionX ?? 0), (theirs.positionY ?? 0) - (victimPost.positionY ?? 0)) < 40;
      });
      flag("attributed without any signature", !sig.any);
      flag("attributed without lastAttackLanded", !sig.attackLanded);
      flag("any signature went unconsumed", unconsumed.length > 0);
      flag("a lastAttackLanded went unconsumed", unconsumedLanded.length > 0);
      flag("credited a player who landed nothing while another's went unused", !sig.attackLanded && unconsumedLanded.length > 0);
      flag("the same, with that other player within 40 units", !sig.attackLanded && near.length > 0);
      flag("one player credited twice, another's signature unused", (credited.get(h.guess) ?? 0) > 1 && unconsumed.length > 0);

      if (!sig.attackLanded && unconsumedLanded.length > 0) {
        chooser.fires++;
        const candidates = near.length ? near : unconsumedLanded;
        if (candidates.length === 1) {
          chooser.oneCandidate++;
          const proposal = candidates[0];
          if (!isWrong) chooser.breaks++;
          else if (proposal === h.truth) chooser.fixes++;
          else chooser.stillWrong++;
        }
      }
    }
  }
}

const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(2)}%` : "n/a");
console.log(`${games} games recorded by Slippi 3.16.0 or later`);
console.log(`${scored} hits scored, the rules got ${wrong} wrong (${pct(wrong, scored)})\n`);
// Precision is the wrong yardstick for a detector on a system that is right
// 99.97% of the time: anything flagging even 1% of hits looks terrible on it.
// What matters is enrichment — how much likelier a flagged hit is to be wrong
// than a hit picked at random — and how small a pile the flags leave to look
// through.
console.log(`  detector                                                flagged   of all hits   catches   enrichment`);
for (const [name, d] of Object.entries(detectors)) {
  const flagged = d.flaggedWrong + d.flaggedRight;
  const baseRate = wrong / scored;
  const flaggedRate = flagged ? d.flaggedWrong / flagged : 0;
  const enrichment = baseRate ? flaggedRate / baseRate : 0;
  console.log(
    `  ${name.padEnd(54)} ${String(flagged).padStart(6)} ${pct(flagged, scored).padStart(13)} ` +
      `${pct(d.flaggedWrong, wrong).padStart(9)} ${(enrichment ? enrichment.toFixed(1) + "x" : "-").padStart(12)}`,
  );
}
console.log(`\n  if the check chose instead of flagging:`);
console.log(`    it fires on ${chooser.fires} hits, and names exactly one player on ${chooser.oneCandidate}`);
console.log(`      wrong answers it would put right:   ${chooser.fixes}`);
console.log(`      wrong answers it would leave wrong: ${chooser.stillWrong}`);
console.log(`      right answers it would break:       ${chooser.breaks}`);
console.log(`      net: ${chooser.fixes - chooser.breaks > 0 ? "+" : ""}${chooser.fixes - chooser.breaks}`);

if (samples.length) {
  console.log("\n  wrong answers the sharpest check flags:");
  for (const s of samples) console.log(`    ${s}`);
}
