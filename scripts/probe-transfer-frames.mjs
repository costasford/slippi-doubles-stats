// Transfer frames: who does the game credit when a held or thrown fighter's holder is launched?
//
// ftCo_8008EC90 (ftCo_Damage.c) decides what a launched holder does to the fighter they hold.
// Hit as well, for under 6 or by the holder's own hit: ftCo_800DE854 (ftCo_Thrown.c) puts the
// holder's slot-1 hitbox damage straight onto them (Fighter_UnkTakeDamage_8006CC30) -- not a
// hit, so it should neither freeze them nor move their record -- replaces their knockback,
// angle and element with the slot-1 hitbox's, and books it to the holder through
// ftColl_8007891C, which writes the holder's x208C, the replay's lastAttackLanded. Not hit:
// ftCo_800DCFD4 lets them go instead. Hit for 6 or more by anybody else: their own hit
// launches them and nothing is added.
//
// Section 2e models the damage as a second reading in the rules that weigh a non-holder's
// move. The residue ledger's holder class (scripts/census-residue.mjs) is the twelve transfer
// frames still failing, and on them the rules that went wrong are the ones that read what the
// transfer leaves behind: the release rule, exact damage's throw match, the launch, the
// holder's lastAttackLanded. Before any of that is changed, the population: every frame of
// this shape in the scoreable replays, and for each, whom the attack-instance record names --
// the holder, whoever the record names for the holder's own damage on the frame, or somebody
// else -- with the victim's damage less the transfer, whether they froze fresh, and whether
// the holder's lastAttackLanded moved. And how often the holder found by state alone is not
// the fighter the game marks as holding (flags 3, 0x04, src/replayFlags.mjs).
//
// The answer (OUTSTANDING.md 2e, "Transfer frames"): of 766, the 420 where the victim was
// not hit are all the holder's -- the release -- and of the 346 where they were, 335 are
// whoever's the holder's own damage is, 10 the holder's, one somebody else's.
//
// --rule scores candidate rules on the frames where the victim was hit -- froze fresh, or,
// held, took more than the grab's transfer (a grab's slot-1 damage never stales) -- masked
// as scripts/validate-instance-truth.mjs masks a scored hit, beside what the chain answers
// on each today. Run it blinded, with SDS_DISABLE_METHODS=instance, or the resolver reads
// the record it is scored against. Three tests for "the holder's own hit landed", kept with
// what they scored:
//
//   - the holder's own hitbox out, by the move's hit windows (the pummel's, or a throw's own
//     hitboxes): right 9, wrong 38. Refuted -- Sheik's throws and a Jigglypuff's pummel have
//     windows open on frames somebody else's hit landed, as throwHitboxConnected's notes in
//     src/resolveAttacker.mjs had already found for the throw rule.
//   - the holder's combo count (0x2090, ftColl_800763C0) moving twice: 1 -> 2 on four of the
//     five holder pummels and on 7 of the 91 striker-credited ones. Refuted.
//   - the damage: the same hitbox on both (the victim's share half the holder's damage, the
//     transfer the rest), or the holder's own pummel plus the grab's figure. 297 of 297 and
//     5 of 5 -- the rule shipped as resolveViaTransferFrame.
//
// Reads the frame cache (with the flags beside it). Names replays by Slippi's timestamp or a
// hash (scripts/lib/replay-label.mjs).
//
// Usage: [SDS_DISABLE_METHODS=instance] node scripts/probe-transfer-frames.mjs
//          [--from N --limit N] [--list] [--rule] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getHoldTransfer, getMoveHitFrameWindows, getPummelDamageRange } from "../src/framedata.mjs";
import { flagByte } from "../src/replayFlags.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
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
const RULE = args.includes("--rule");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const HELD_LINKED = [0xdf, 0xe4];
const HOLDING_LINKED = [0xd4, 0xd9];
const THROW_STATES = [0xdb, 0xdc, 0xdd, 0xde];
const THROWN_STATES = [0xef, 0xf0, 0xf1, 0xf2];
const DAMAGE_RANGE = [0x4b, 0x5b];
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;
const holding = (post) => post?.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;

// Was the holder's own hitbox out on the frame? Their state the frame before, its animation one
// frame on (the frame's collisions run after the animation steps), against the move's hit
// windows -- the pummel's for state 217, a throw's own hitboxes for 219-222.
const ownHitboxOut = (characterName, post) => {
  if (!post || !(post.actionStateId === 0xd9 || THROW_STATES.includes(post.actionStateId))) return false;
  return getMoveHitFrameWindows(characterName, post.actionStateId).some(({ totalFrames, start, end }) => {
    const loopFrame = (post.actionStateCounter + 1) % totalFrames;
    return loopFrame >= start && loopFrame <= end;
  });
};
const chainByMethod = new Map();
const strikerMethods = new Map();
const strictTally = { right: 0, wrong: 0, none: 0 };
// The holder's combo count (0x2090, currentComboCount) across the frame, by whom the record credits.
const comboShapes = new Map();
const HOLD_TRANSFER_BELOW = 6;
const gateTally = new Map();
const gateLines = [];
const ruleTally = { asked: 0, right: 0, wrong: 0, none: 0, byOwn: { right: 0, wrong: 0 }, byStriker: { right: 0, wrong: 0, none: 0 } };
const ruleLines = [];

const tally = { n: 0, holder: 0, sameAsHolders: 0, other: 0, noRecord: 0, shareNone: 0, frozeFresh: 0, laMoved: 0, stateOnlyHolders: 0, bitDisagrees: 0 };
const byShape = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const name = (j) => characters.getCharacterInfo(g.settings.players.find((p) => p.playerIndex === j)?.characterId)?.name;
  const hasFlags = Object.values(F).some((fr) => fr?.players?.[idxs[0]]?.post?.stateFlags != null);
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !(now.percent - was.percent > 0.001)) continue;
      const held = inRange(was.actionStateId, HELD_LINKED);
      const thrownBy = THROW_STATES[THROWN_STATES.indexOf(was.actionStateId)];
      if (!held && thrownBy === undefined) continue;
      // Holders by state, as holdTransfer in src/resolveAttacker.mjs finds them.
      const byState = idxs.filter((j) => {
        if (j === v) return false;
        const hWas = F[k - 1]?.players?.[j]?.post;
        const hNow = F[k]?.players?.[j]?.post;
        if (!hWas || !hNow || !(hNow.percent > hWas.percent) || !inRange(hNow.actionStateId, DAMAGE_RANGE)) return false;
        return held ? inRange(hWas.actionStateId, HOLDING_LINKED) : hWas.actionStateId === thrownBy;
      });
      if (!byState.length) continue;
      const byBit = hasFlags ? byState.filter((j) => holding(F[k - 1]?.players?.[j]?.post)) : byState;
      if (hasFlags && byBit.length !== byState.length) tally.bitDisagrees++;
      if (!byBit.length) {
        tally.stateOnlyHolders++;
        continue;
      }
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) {
        tally.noRecord++;
        continue;
      }
      tally.n++;
      const H = byBit[0];
      const hWas = F[k - 1].players[H].post;
      const hNow = F[k].players[H].post;
      const holdersAttacker = attackerByInstance(F, k, H, idxs);
      const verdict = truth === H ? "holder" : truth === holdersAttacker ? "sameAsHolders" : "other";
      tally[verdict]++;
      const dmg = now.percent - was.percent;
      const transfer = getHoldTransfer(name(H), hWas.actionStateId);
      const tMax = transfer ? Math.max(...transfer.damages) : 0;
      const tMin = transfer ? Math.min(...transfer.damages.map((d) => d * (transfer.stales ? 0.55 : 1))) : 0;
      const shareHi = dmg - tMin;
      const shareLo = Math.max(0, dmg - tMax);
      // No room for a share at all: the damage is the transfer's alone.
      const noShare = shareHi < 0.05;
      if (noShare) tally.shareNone++;
      const froze = fresh(now, was);
      if (froze) tally.frozeFresh++;
      const laMoved = hNow.lastAttackLanded !== hWas.lastAttackLanded;
      if (laMoved) tally.laMoved++;
      const shape = `${held ? "held" : "thrown"} ${froze ? "froze" : "no-freeze"} ${noShare ? "no-share" : "share"}`;
      const row = byShape.get(shape) ?? { n: 0, holder: 0, sameAsHolders: 0, other: 0 };
      row.n++;
      row[verdict]++;
      byShape.set(shape, row);
      // The candidate rule, on the frames where the victim was hit.
      const share = held ? dmg > tMax + 0.005 : false;
      if (RULE && (froze || share)) {
        ruleTally.asked++;
        const own = ownHitboxOut(name(H), hWas);
        const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
        // Masked as scripts/validate-instance-truth.mjs masks a scored hit: the victim's own
        // lastHitBy and instance on this frame, nothing else.
        const masked = (posts, fn) => {
          const saved = posts.map((p) => [p.lastHitBy, p.instanceHitBy]);
          for (const p of posts) {
            p.lastHitBy = 6;
            p.instanceHitBy = 0;
          }
          try {
            return fn();
          } finally {
            posts.forEach((p, i) => ([p.lastHitBy, p.instanceHitBy] = saved[i]));
          }
        };
        const strikerOf = (alsoHide) => {
          const got = masked(alsoHide ? [now, hNow] : [now], () => resolveAttacker(F[k], H, idxs, charByIdx, F, k));
          return got?.index != null && got.index !== v && got.index !== H ? got : null;
        };
        const striker = strikerOf(false);
        const strict = strikerOf(true);
        const answer = own ? H : striker?.index ?? null;
        if (striker) strikerMethods.set(striker.method, (strikerMethods.get(striker.method) ?? 0) + 1);
        const strictOutcome = strict == null ? "none" : strict.index === truth ? "right" : "wrong";
        strictTally[strictOutcome]++;
        const outcome = answer == null ? "none" : answer === truth ? "right" : "wrong";
        ruleTally[outcome]++;
        // And what the chain answers for the victim today, by the rule that answers.
        const today = masked([now], () => resolveAttacker(F[k], v, idxs, charByIdx, F, k));
        const todayOutcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
        const m = `${today?.method ?? "-"}${today?.index != null && today.index === H ? " (the holder)" : ""}`;
        const chainRow = chainByMethod.get(m) ?? { right: 0, wrong: 0, open: 0 };
        chainRow[todayOutcome]++;
        chainByMethod.set(m, chainRow);
        // The same hitbox on both: the victim's share is half what the holder took, at the same
        // staling, and the transfer is the rest -- a grab's exact slot-1 figure, a throw's 3 staled
        // (1.65 to 3) -- or there is no transfer, the half being 6 or more.
        const half = (hNow.percent - hWas.percent) / 2;
        const rest = dmg - half;
        const sameHitbox =
          (half >= HOLD_TRANSFER_BELOW - 0.005 && Math.abs(rest) < 0.011) ||
          (half < HOLD_TRANSFER_BELOW && (held ? (transfer?.damages ?? []).some((d) => Math.abs(rest - d) < 0.011) : rest > 3 * 0.55 - 0.011 && rest < 3 + 0.011));
        // Or the holder's own pummel: unhalved, staled 3 (1.65 to 3), with the grab's exact
        // transfer on top -- the transfer runs whatever the damage when the holder's hit won.
        const pummelRange = getPummelDamageRange(name(H));
        const ownPummel =
          !sameHitbox &&
          held &&
          hWas.actionStateId === 0xd9 &&
          pummelRange != null &&
          (transfer?.damages ?? []).some((d) => dmg - d > pummelRange.min * 0.55 - 0.011 && dmg - d < pummelRange.max + 0.011);
        if (ownPummel) {
          const key = `pummel reading: ${truth === H ? "right" : "wrong"}, chain ${todayOutcome}`;
          gateTally.set(key, (gateTally.get(key) ?? 0) + 1);
          if (truth !== H) gateLines.push(`pummel wrong ${replayLabel(path.basename(file))} f${k} P${v} dmg ${dmg.toFixed(2)} holder +${(hNow.percent - hWas.percent).toFixed(2)}; record P${truth}`);
        }
        const gate = sameHitbox ? (striker?.index === truth ? "right" : striker ? "wrong" : "none") : "not asked";
        const gateKey = `gate ${gate.padEnd(9)} chain ${todayOutcome}`;
        gateTally.set(gateKey, (gateTally.get(gateKey) ?? 0) + 1);
        if (sameHitbox && gate !== "right") gateLines.push(`gate ${gate} ${replayLabel(path.basename(file))} f${k} P${v} dmg ${dmg.toFixed(2)} holder +${(2 * half).toFixed(2)}; striker P${striker?.index ?? "-"} by ${striker?.method ?? "-"}; record P${truth}`);
        if (!sameHitbox && todayOutcome !== "right") gateLines.push(`left    chain ${todayOutcome} by ${today?.method ?? "-"} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} dmg ${dmg.toFixed(2)} holder P${H} ${name(H)} +${(2 * half).toFixed(2)} st${hWas.actionStateId}; record P${truth} (holder's P${holdersAttacker ?? "-"})`);
        const comboKey =`${truth === H ? "record: holder " : "record: striker"} ${hWas.actionStateId === 0xd9 ? "pummel" : held ? "grab  " : "throw "} combo ${hWas.currentComboCount}->${hNow.currentComboCount} la ${hWas.lastAttackLanded === hNow.lastAttackLanded ? "same" : "moved"}`;
        comboShapes.set(comboKey, (comboShapes.get(comboKey) ?? 0) + 1);
        if (own) ruleTally.byOwn[outcome === "right" ? "right" : "wrong"]++;
        else ruleTally.byStriker[outcome]++;
        if (outcome !== "right") ruleLines.push(`${outcome.padEnd(5)} ${own ? "own    " : "striker"} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} ${held ? "held" : "thrown"} dmg ${dmg.toFixed(2)} ${froze ? `froze ${now.hitlagRemaining}` : "no freeze"}; holder P${H} ${name(H)} st${hWas.actionStateId} c${hWas.actionStateCounter}; answer P${answer ?? "-"}; record P${truth} ${name(truth)}, holder's P${holdersAttacker ?? "-"}`);
      }
      if (LIST && verdict !== "sameAsHolders")
        lines.push(
          `${verdict.padEnd(13)} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} ${held ? "held" : "thrown"} dmg ${dmg.toFixed(2)} share ${shareLo.toFixed(2)}..${shareHi.toFixed(2)} ${froze ? `froze ${now.hitlagRemaining}` : "no freeze"}; holder P${H} ${name(H)} st${hWas.actionStateId} +${(hNow.percent - hWas.percent).toFixed(2)} la ${hWas.lastAttackLanded}->${hNow.lastAttackLanded}, credited to P${holdersAttacker ?? "-"}; record P${truth} ${name(truth)}${byState.length > 1 ? ` (holders by state: ${byState.join(",")})` : ""}`,
        );
    }
  }
}
console.log(`${tally.n} transfer-shaped hits the record names an attacker for: a held or thrown fighter hurt on the frame their holder (by state, and holding by the bit) was launched`);
console.log(`  the record names the holder ${tally.holder}, whoever it names for the holder's own damage ${tally.sameAsHolders}, somebody else ${tally.other}`);
console.log(`  the victim froze fresh on ${tally.frozeFresh}; the damage leaves no share beside the transfer on ${tally.shareNone}; the holder's lastAttackLanded moved on ${tally.laMoved}`);
console.log(`  skipped: ${tally.noRecord} with no usable record; ${tally.stateOnlyHolders} whose holders by state hold nobody by the bit (${tally.bitDisagrees} where the two lists differ at all)\n`);
for (const [k, r] of [...byShape].sort((a, b) => b[1].n - a[1].n)) console.log(`  ${k.padEnd(26)} ${String(r.n).padStart(5)}: holder ${r.holder}, holder's attacker ${r.sameAsHolders}, other ${r.other}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
if (RULE) {
  console.log(`\nthe rule, on the ${ruleTally.asked} where the victim was hit${process.env.SDS_DISABLE_METHODS?.includes("instance") ? " (blinded)" : " -- NOT BLINDED: set SDS_DISABLE_METHODS=instance"}: right ${ruleTally.right}, wrong ${ruleTally.wrong}, no answer ${ruleTally.none}`);
  console.log(`  the holder's own hitbox out: right ${ruleTally.byOwn.right}, wrong ${ruleTally.byOwn.wrong}`);
  console.log(`  whoever hit the holder: right ${ruleTally.byStriker.right}, wrong ${ruleTally.byStriker.wrong}, no answer ${ruleTally.byStriker.none}; named by ${[...strikerMethods].map(([m, n]) => `${m} ${n}`).join(", ")}`);
  console.log(`  whoever hit the holder, the holder's own records hidden as well, on all ${ruleTally.asked}: right ${strictTally.right}, wrong ${strictTally.wrong}, no answer ${strictTally.none}`);
  console.log("\nthe same-hitbox gate (striker by the resolver, the holder's records visible), against the chain today:");
  for (const [key, n] of [...gateTally].sort()) console.log(`  ${key.padEnd(34)} ${n}`);
  for (const l of gateLines) console.log(`  ${l}`);
  console.log("\nthe holder's combo count across the frame:");
  for (const [key, n] of [...comboShapes].sort()) console.log(`  ${key.padEnd(56)} ${n}`);
  console.log("\nthe chain today on the same frames, by the rule that answers:");
  for (const [m, r] of [...chainByMethod].sort((a, b) => b[1].right + b[1].wrong + b[1].open - (a[1].right + a[1].wrong + a[1].open))) console.log(`  ${m.padEnd(36)} right ${r.right}, wrong ${r.wrong}, open ${r.open}`);
  for (const l of ruleLines) console.log(l);
}
