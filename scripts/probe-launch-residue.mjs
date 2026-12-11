// The launches the formula misses, against what the game does to a launch after computing it.
//
// Section 2c fits the plain formula to about 91% of the launches it can read, and names two
// clusters in what is left, a measured/predicted ratio near 0.17 and one near 0.80, that nobody
// had looked at. ftCo_8008DCE0 (ftCo_Damage.c, at 800752f) does four things to a launch after
// ftColl_80079AB0 has computed it, and the channel models none of them:
//
//   - combine: ftCo_Damage_CalcVel replaces the victim's knockback velocity only when they were
//     last hit fewer than ftCommonData xFC frames ago (x18ac_time_since_hit, set to 0 entering a
//     damage state and counted up in fighter.c). Otherwise it combines, one component at a time:
//     opposite signs add, the same sign keeps the larger. xFC is 10 on the disc.
//   - slide: a grounded victim knocked into the floor below tumble (kb x 0.4 under x160, 32 on
//     the disc: 80 units) stays on the ground, its velocity the knockback's horizontal part laid
//     along the floor (xF0_ground_kb_vel = x; CalcVel(normal.y * x, -normal.x * x)) -- on a flat
//     floor (x, 0), on a slope tilted with it but the same length.
//   - bounce: at tumble, knocked more than x1E8 (10 degrees) into the floor, the vertical part
//     comes back reflected and cut to x1EC, 0.8.
//   - air: an airborne victim in a jump, fall or air dodge with ftCo_Damage_CheckAirMotion true
//     has the whole knockback cut to x190, 0.95.
//
// Two more the first run's misses pointed to, read since. A victim sliding on the ground loses
// its knockback by its own traction a frame, not the airborne 0.051: fighter.c's physics step
// takes co_attrs.ground_friction x ftCommonData x200 off xF0_ground_kb_vel and lays it along
// the floor again (ground_friction at ftData attributes +0x18 on each Pl*.dat; x200 is 1). And a
// fighter lying down (DownBound, DownWait or DownDamage, U or D) hit for under ftCommonData x428
// (7) on the frame is jab-reset: ftCo_8009F184 enters the damage state with kb_level forced to 3,
// so the launch bounces off the floor whatever its knockback (ftCo_DownDamage.c).
//
// And before it, ftCo_Damage_CalcKnockback scales the knockback for a victim crouching (2b, read
// here off post.crouchedAtHit) or charging a smash (kb_smashcharge_mul, 1.2 on the disc), and
// takes armour off it; and the attacker's own smash charge scales the hitbox's damage, so its
// knockback (2e, read off the held counter the way smashChargeMultiplier reads it).
//
// Which damage the formula takes, read in the decomp since: ftColl_8007ABD0 sets a hitbox's damage
// from a whole number, scales it by the smash charge (ftCo_800DEEB8: (damageMul - 1) x frames /
// holdFrame + 1, while the smash is released), and keeps it twice -- truncated in unk_count, which
// is the d ftColl_80079AB0's formula reads, and staled in damage, which is what the victim takes.
// So a charged smash's knockback reads its charged damage cut to a whole number, and so do the
// specials whose damage is computed as they swing: Donkey Kong's punch, base + 2 a swing, Marth's
// Shield Breaker, 7 + 5 a charge step, Jigglypuff's Rollout, trunc(3 x (2 + its speed)) (2e).
//
// And a hitbox's damage can change while it is out: "Adjust Hitbox Damage", command 12 of
// ftaction.c's table, which framedata-disc.json carries as each window's own damage (a Link up
// aerial is 16 on its frames 5-7 and 12 on 8-49). The lookups hand a hitbox back with the damage it
// was created with, so each window's is offered here as well.
//
// This asks, of every labelled hit where the victim froze, whose attacker's move the disc has
// hitboxes for: does one of them predict the recorded launch as it stands (the plain formula,
// or one frame of decay off it), and where none does, which of the above reproduces it -- to
// float precision, since a loose band would let the mechanisms explain each other's members.
// The percent is 2c's "Which percent, exactly": the whole-number percent before the frame plus
// the frame's damage. Items of the attacker's within 40 units, a held or thrown victim and an
// attacker mid-throw are left out, as are hits whose launch nothing predicts.
//
// The combine is tested backwards, so the hitbox's angle is not needed: from the recorded
// vector and the old one decayed once, each component of the new launch is recovered where it
// can be (opposite signs or a smaller recorded component: recorded minus old; a larger one of
// the same sign: the recorded one; the same as the old: kept, the new one no larger) and the
// recovered speed is compared with each prediction. The time since the last hit is counted two
// ways -- every frame since it, and only the frames outside hitlag, since the decomp's guard on
// the count (x2219_b5) is unnamed -- so the data can say which.
//
// Measured over every scoreable replay (10 Oct 2026, 159,439 hits; OUTSTANDING.md 2c, "What the game
// does to a launch after the formula"): the formula, or one frame of decay off it, reproduces 139,213
// (87.31%); the combine 8,712, the slide 6,607, the bounce 3,094, air 545, the attacker's charged
// smash 376, a crouch post.crouchedAtHit missed 331, a mechanism then the combine 73, a computed
// special 62, the jab reset 61, a victim charging 58, an adjusted damage 16 -- 99.82% in all -- and
// 291 are not reproduced. Where only one of replacing and combining fits, by the frames outside
// hitlag since the last hit: at 5-8 replacing 1,774 and combining 2, at 9-14 combining 1,635 and
// replacing 29.
//
// Re-run 8 Dec 2026 (OUTSTANDING.md 2c, its note on the 78 left): 159,787 hits, 291 not reproduced again once the
// resolver's computed figures are asked beside this probe's own; the population grew by a Luigi's Green Missile in
// its hit state, 352, carried by HIT_STATES. And 260 since the same day, the victim's smash charge read as the game
// reads it (below; OUTSTANDING.md 7a, "A victim's smash charge read as the game reads it — built").
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-launch-residue.mjs [--from N --limit N] [--list CLASS] [--json FILE] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance, computedSpecialDamages, dairRearm, firefoxTravelStates, hitboxesMadeFor } from "../src/resolveAttacker.mjs";
import { getMoveHitboxes, getSmashCharge } from "../src/framedata.mjs";
import { moveIdOf } from "../src/staleMoves.mjs";
import { launchSpeed, weightOf, KNOCKBACK_TO_SPEED, LAUNCH_DECAY, CROUCH_CANCEL, CAPE_ELEMENT, CAPE_AIR_SPEED, CAPE_GROUND_SPEED } from "../src/knockback.mjs";
import { charactersOnFrame, readPreFrames, preFrameAt, readStageId, ucfStick } from "../src/replayFlags.mjs";
import * as fc from "./lib/frame-cache.mjs";
// Every grab's slot-1 box, off the disc table by its Catch and CatchDash actions, for the grab-frame transfer below.
const DISC = JSON.parse(fs.readFileSync(new URL("../src/data/framedata-disc.json", import.meta.url), "utf8"));
const grabSlotOne = (name) =>
  ["Catch", "CatchDash"].flatMap((action) => (Object.values(DISC.characters[name] ?? {}).find((e) => typeof e?.name === "string" && e.name.endsWith(`_ACTION_${action}_figatree`))?.throwHitboxes ?? []).filter((h) => h.slot === 1));
import { replayLabel } from "./lib/replay-label.mjs";
// The stages' floor lines off the disc, by the id a post-frame gives as lastGroundId (scripts/read-stage-floors.mjs), read
// since 10 Dec 2026 (stage-floor; SDS_NO_PROBE_STAGE_FLOOR=1): the floor a victim stands on, where the replay's own step
// cannot say it.
const STAGE_FLOORS = JSON.parse(fs.readFileSync(new URL("../src/data/stage-floors.json", import.meta.url), "utf8")).stages;

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? args[i + 1] : fallback;
};
const FROM = Number(opt("--from", 1700));
const LIMIT = Number(opt("--limit", 3000));
const LIST = opt("--list", null);
const JSON_OUT = opt("--json", null);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--list", "--json"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

// The disc's figures (PlCo.dat ftCommonData), each named for the field ftCo_Damage.c reads.
const XFC_COMBINE_AFTER = 10;
const X160_TUMBLE_KB = 32 / 0.4;
const X1E8_BOUNCE_MARGIN = 10;
const X1EC_BOUNCE = 0.8;
const X190_AIR = 0.95;
const KB_SMASHCHARGE_MUL = 1.2;
const X428_JAB_RESET_UNDER = 7;
const DOWN_STATES = [183, 184, 185, 191, 192, 193];
// co_attrs.ground_friction, read off each character's Pl*.dat (ftData attributes +0x18, every
// file's weight at +0x88 checked against src/data/weights.json), times ftCommonData x200 (1).
const GROUND_FRICTION = { Mario: 0.06, Fox: 0.08, "Captain Falcon": 0.08, "Donkey Kong": 0.08, Kirby: 0.08, Bowser: 0.06, Link: 0.1, Sheik: 0.08, Ness: 0.06, Peach: 0.1, Popo: 0.035, Nana: 0.035, "Ice Climbers": 0.035, Pikachu: 0.09, Samus: 0.06, Yoshi: 0.06, Jigglypuff: 0.09, Mewtwo: 0.04, Luigi: 0.025, Marth: 0.06, Zelda: 0.1, "Young Link": 0.08, "Dr. Mario": 0.06, Falco: 0.08, Pichu: 0.1, "Mr. Game & Watch": 0.06, Ganondorf: 0.07, Roy: 0.06 };
// smashChargeMultiplier's lookback (src/resolveAttacker.mjs).
const SMASH_CHARGE_LOOKBACK = 240;
const TIGHT = (target, measured) => target > 0 && Math.abs(target - measured) <= 0.002 * Math.max(target, measured) + 0.002;
const LOOSE = (target, measured) => target > 0 && Math.abs(target - measured) <= 0.03 * Math.max(target, measured) + 0.01;
const fresh = (n, w) => !!n && n.hitlagRemaining > 0 && !(w?.hitlagRemaining != null && n.hitlagRemaining === w.hitlagRemaining - 1);
const heldOrThrown = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const throwing = (s) => s >= 0xdb && s <= 0xde;
const rad = (deg) => (deg * Math.PI) / 180;
// The steepest floor a launch has been seen laid along: Pokemon Stadium's 49.54 degrees (the alongFloor note below).
const STEEPEST_FLOOR_SEEN = 49.54;
const intoFloor = (angle) => angle != null && angle > 180 && angle < 360;
// The elevation of a box's launch on a grounded victim, for a slide up a floor steeper than it: an angle's own, mirrored
// past 90; a Sakurai angle's ground ramp, as the resolver's sakuraiGroundDegrees reads it (its constants copied, 0 below
// a knockback of 32, then 44 by 32.099998), a ground launch being the only one a floor can lay.
const upElevation = (angle, kb) => {
  if (angle == null) return null;
  if (angle === 361) return kb < 32 ? 0 : Math.min(44, 44 * ((kb - 32) / (32.099998 - 32)) + 1);
  if (angle > 0 && angle <= 90) return angle;
  if (angle > 90 && angle < 180) return 180 - angle;
  return null;
};

// The charge a fighter held their smash for, read as smashChargeMultiplier reads it.
function chargeOf(F, t, j, name, state, group = "players") {
  const charge = name ? getSmashCharge(name, state) : null;
  if (!charge) return 1;
  const post = (f) => F[f]?.[group]?.[j]?.post;
  let prev = post(t);
  if (!prev || prev.actionStateId !== state) return 1;
  let longest = 1;
  let run = 1;
  for (let f = t - 1; f > t - SMASH_CHARGE_LOOKBACK; f--) {
    const p = post(f);
    if (!p || p.actionStateId !== state) break;
    const still = p.actionStateCounter === prev.actionStateCounter && !(p.hitlagRemaining > 0) && !(prev.hitlagRemaining > 0);
    run = still ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = p;
  }
  return 1 + (charge.multiplier - 1) * (Math.min(longest - 1, charge.chargeFrames) / charge.chargeFrames);
}

// A victim charging a smash as the game reads it (since 8 Dec 2026): post.chargingAtHit, put on by src/knockback.mjs off
// the pre-frames, ×1.2 on every figure where it says so and on none where it does not (SDS_NO_VICTIM_CHARGE_GAME=1
// leaves it off, and the old test, the counter held still between the two frames before, offered beside the plain
// launch on the disc's figure alone, is asked again). Its two readings were settled here (.cache/debug/charge-game/):
// the hit frame's own input step runs before the hits -- A read on the hit frame kept 19 launches that not reading it
// lost (out-input.txt against out-coll.txt, a copy of the reading in this script, SDS_PROBE_CHARGE_ORDER, since
// removed) -- and so does its Anim, both its release at the hold frame and its reaching the charge command
// (out-final.txt: six launches exactly 1.2 times on the frame the Anim reached it).
const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const ratios = new Map();
const listed = [];
const misses = [];
let readable = 0;

for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  let preLanes;
  const preOf = (f, j) => preFrameAt((preLanes ??= readPreFrames(file)), "players", j, f);
  const label = replayLabel(path.basename(file));
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const settingsChars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const stageFloors = process.env.SDS_NO_PROBE_STAGE_FLOOR === "1" ? null : STAGE_FLOORS[readStageId(file)]?.floors ?? null;
  // The floor's angle under fighter j on frame f, left to right, or null where the stage or the line is not read.
  // A line squashed about y = 0 (stage-squash; SDS_NO_PROBE_STAGE_SQUASH=1): Pokemon Stadium's transformations scale a
  // joint's lines in y about 0 as they rise and sink. Measured, not read off the stage's animation: over 147 Stadium games
  // of the three newer sets, two fighters grounded on two lines of one joint on one frame share the ratio of their posted
  // y to the line's height as the file lays it in 10,625 of 12,509 pairs, a shift in y in none (`.cache/debug/stage-coll/
  // squash-census.mjs`, `squash-census.txt`; the rest not understood). So the floor fighter j stands on at frame f lies at
  // atan(s tan theta), s that ratio off their own post, where s is not 1.
  const squashedAt = (f, j) => {
    if (process.env.SDS_NO_PROBE_STAGE_SQUASH === "1" || !stageFloors) return null;
    const line = stageFloors[preOf(f, j)?.ground];
    const post = F[f]?.players?.[j]?.post;
    if (!line?.from || !post || line.to[0] === line.from[0]) return null;
    const h = line.from[1] + ((post.positionX - line.from[0]) * (line.to[1] - line.from[1])) / (line.to[0] - line.from[0]);
    const ratio = Math.abs(h) < 1 ? 1 : post.positionY / h;
    if (!(ratio > 0) || Math.abs(ratio - 1) < 1e-3 || Math.abs(line.degrees) < 0.001) return null;
    return (Math.atan(ratio * Math.tan(rad(line.degrees))) * 180) / Math.PI;
  };
  const floorAt = (f, j) => { const line = stageFloors ? preOf(f, j)?.ground : null; return line == null ? null : stageFloors[line]?.degrees ?? null; };
  const nameOn = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, settingsChars).get(j))?.name;
  // The frames each fighter was last hit on: damage with a fresh freeze, or a throw's release.
  const lastHit = new Map(idxs.map((j) => [j, null]));
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  for (const k of keys) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was) continue;
      if ((now.stocksRemaining ?? 0) !== (was.stocksRemaining ?? 0)) lastHit.set(v, null);
      const damage = hitDamage(now, was);
      const hitNow = damage > 0.001 && (fresh(now, was) || (heldOrThrown(was.actionStateId) && !heldOrThrown(now.actionStateId)));
      const previous = lastHit.get(v);
      if (hitNow) lastHit.set(v, k);
      if (!(damage > 0.001) || !fresh(now, was)) continue;
      if (heldOrThrown(was.actionStateId) || heldOrThrown(now.actionStateId)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const pa = F[k].players[truth]?.post;
      const paw = F[k - 1].players[truth]?.post;
      if (!pa || !paw) continue;
      // A Nana's own landing, since 9 Dec 2026 (nana-hit; SDS_NO_PROBE_NANA_HIT=1 reads Popo's state again): the record
      // names the climbers' shared index, so a hit of hers was predicted off Popo's state. Read off hers where she shows
      // a landing -- frozen afresh, or her lastAttackLanded turned -- and he shows none, her boxes looked up as the
      // resolver's are (hitboxesMadeFor's group, the name "Nana"). 20260730T152034 f4022: her forward smash, 60, its 14 at
      // 0.98 on two fighters at once, 13.72 each, frozen 7 with her, as Popo stood in his 345 unfrozen.
      const na = F[k].followers?.[truth]?.post;
      const naw = F[k - 1].followers?.[truth]?.post;
      const showsLanding = (n, w) => fresh(n, w) || n.lastAttackLanded !== w.lastAttackLanded;
      const byNana = process.env.SDS_NO_PROBE_NANA_HIT !== "1" && !!na && !!naw && showsLanding(na, naw) && !showsLanding(pa, paw);
      const group = byNana ? "followers" : "players";
      const a = byNana ? na : pa;
      const aw = byNana ? naw : paw;
      const hurt = hitDamage(a, aw) > 0.001;
      const state = hurt ? aw.actionStateId : a.actionStateId;
      if (throwing(state)) continue;
      const items = [...(F[k].items ?? []), ...(F[k - 1].items ?? [])];
      if (items.some((it) => it.owner === truth && Math.hypot(it.positionX - now.positionX, it.positionY - now.positionY) <= 40)) continue;
      const attackerName = byNana ? "Nana" : nameOn(hurt ? F[k - 1] : F[k], truth);
      const victimName = nameOn(F[k], v);
      // A run carried across states (Luigi's Cyclone, 357 and 358; a Rollout; the Squall Hammer) read as the resolver's
      // launch rules read it, every window its maker's (hitboxesMadeFor), since 8 Dec 2026: 2c's lead on the Cyclone's
      // rows. SDS_NO_PROBE_CARRIED_RUN=1 reads the state's own table again.
      const ownBoxes = attackerName ? ((process.env.SDS_NO_PROBE_CARRIED_RUN === "1" ? getMoveHitboxes(attackerName, state) : hitboxesMadeFor(F, hurt ? k - 1 : k, truth, attackerName, state, group)) ?? []) : [];
      // A Fox or Falco hurt on the frame his charge became its travel (2d, "A Firefox's travel, landing as its fighter is
      // hit"): the travel's hitboxes, as the resolver's firefoxTravelAfter reads them, since 8 Dec 2026, every one of the
      // 27 rows of 354 such a hit. SDS_NO_PROBE_FIREFOX_TRAVEL=1 reads the charge's again.
      const travel = hurt && attackerName && process.env.SDS_NO_PROBE_FIREFOX_TRAVEL !== "1" ? firefoxTravelStates(attackerName, aw) : null;
      // An attacker whose state changed on the hit frame, his counter running on, made his hitboxes in the frame's Anim
      // under the state before (Fighter_procAnim, proc link 1, before the collisions at 13); a landing or a ground-air
      // switch in between keeps them. So that state's boxes are offered too, since 9 Dec 2026 (switch-carry;
      // SDS_NO_PROBE_SWITCH_CARRY=1): 20250425T160216 f1036, a Donkey Kong's SpecialAirNFull (378) at counter 17 landing
      // into SpecialNFull (373) at 18, the air script's 27 landing on a Sheik, the ground script's 30 offered alone before.
      const switched = !hurt && !travel && attackerName && process.env.SDS_NO_PROBE_SWITCH_CARRY !== "1" && aw && aw.actionStateId !== a.actionStateId && Math.abs((a.actionStateCounter ?? 0) - (aw.actionStateCounter ?? 0) - 1) < 0.01;
      const carriedIn = switched ? (hitboxesMadeFor(F, k - 1, truth, attackerName, aw.actionStateId, group) ?? []) : [];
      // A thrown body's own hitbox, since 10 Dec 2026 (thrown-body; SDS_NO_PROBE_THROWN_BODY=1): every DamageFly script's
      // hitbox 0 off the disc is a 6 at 361, knockback growth 100, base 30 (PlFx.dat and PlSk.dat subactions 177-181, read
      // by .cache/debug/squat-pass/body-box.mjs), credited to the thrower (src/resolveAttacker.mjs, resolveViaThrownBody).
      // Read where another fighter in DamageFly (87-91) on the hit frame and the one before, thrown by the credited
      // attacker, his lastAttackLanded turning to 1, froze afresh within 30 of the
      // victim on the frame, and the victim took 6: the thrower's state's boxes are not
      // the hit. 2026-10 20261002T225237 f2090: a Sheik taking a Fox thrown by a Mr. Game & Watch 33 away in his own
      // aerial, unfrozen, launched at 79.24, the body's figure to the digit.
      // And a flyer hurt on the frame, since 11 Dec 2026 (body-hurt; SDS_NO_PROBE_BODY_HURT=1): his lastHitBy names the
      // thrower on the frame before and the fighter who hit him now, as resolveViaThrownBody's thrownBodyBooked reads it.
      // Main 20250420T221846 f4203: a Fox thrown up by a Ganondorf 32 frames before (OUTSTANDING.md 2e, "A thrown body past
      // the 30-frame edge") trades with a Marth's aerial, the Fox taking 13 and his body landing on the Marth, 6 at 361 on
      // a Marth at 38, 70.76 knockback, 2.1227 at 45 degrees, the recorded (1.5010, 1.5010) to the digit.
      const flyer = process.env.SDS_NO_PROBE_THROWN_BODY !== "1" && !byNana && Math.abs(damage - 6) < 0.01 && Object.entries(F[k].players ?? {}).some(([j, p]) => {
        const q = p?.post, qw = F[k - 1]?.players?.[j]?.post;
        return +j !== v && +j !== truth && q && qw && q.actionStateId >= 87 && q.actionStateId <= 91 && qw.actionStateId >= 87 && qw.actionStateId <= 91 && (q.lastHitBy === truth || (process.env.SDS_NO_PROBE_BODY_HURT !== "1" && qw.lastHitBy === truth && hitDamage(q, qw) > 0.001)) && q.lastAttackLanded === 1 && qw.lastAttackLanded !== 1 && (q.hitlagRemaining ?? 0) > (qw.hitlagRemaining ?? 0) && Math.hypot(q.positionX - now.positionX, q.positionY - now.positionY) <= 30;
      });
      const BODY_BOX = { damage: 6, angle: 361, knockbackGrowth: 100, baseKnockback: 30, weightSetKnockback: 0, element: "normal", hitGrounded: true, hitAerial: true, windows: [] };
      const boxes = flyer ? [BODY_BOX] : travel ? travel.flatMap((s) => getMoveHitboxes(attackerName, s) ?? []) : [...ownBoxes, ...carriedIn];
      const weight = weightOf(victimName);
      if (!boxes.length || weight == null) continue;
      const sp = now.selfInducedSpeeds ?? {};
      const R = [sp.attackX ?? 0, sp.attackY ?? 0];
      const measured = Math.hypot(...R);
      if (measured < 0.05) continue;
      // The glass's point, and a fighter's own move's damage, charged on the hit frame ahead of the hits, since 9 Dec 2026
      // (point-first; SDS_NO_PROBE_POINT_FIRST=1): the off-camera tick is taken in Fighter_procAnim (proc link 1; its
      // x1910 counter and Fighter_TakeDamage_8006CC7C of ftCommonData x7B4, ft/fighter.c at doldecomp cf1955f), and a
      // move's self-damage by its script in the same Anim, both before Fighter_procAttackColl (13) computes the knockback
      // off (s32) x1830_percent (ftColl_GetDamageCount, ftcoll.c). hitDamage takes the point off the hit's damage, so the
      // percent read must put it back ahead of the truncation. Three of the 27 rows at c4ed4cb, each charged the glass's
      // point on the hit frame (post.glassCharge), fit exactly 1% higher: 20250424T211440 f5466, 20250418T225635 f3936,
      // 20260625T194731 f3606 (.cache/debug/uphill/pct-test.mjs, extra-point.mjs).
      const point = process.env.SDS_NO_PROBE_POINT_FIRST !== "1" && (now.glassCharge || now.selfDamage) ? Math.max(0, now.percent - was.percent - damage) : 0;
      const percent = Math.trunc(was.percent + point) + damage;
      // A victim caught on the hit frame is held when the hits resolve, not crouching, since 11 Dec 2026 (caught-uncrouched;
      // SDS_NO_PROBE_CAUGHT_UNCROUCHED=1): the grab step runs before the attack step, and resolveViaCaughtAndStruck in
      // src/resolveAttacker.mjs reads such a hit uncrouched (launchModelFits' ctx.caught); its catcher test is read here --
      // exactly one other fighter in Catch or CatchDash (212, 214) on the frame before, in a damage state (75-91) unhurt on
      // this one. The posts' crouchedAtHit, read off the inputs, does not know of the catch. Main 20260729T161819 f949: a
      // Fox two frames into Squat, the stick held down, caught by a Jigglypuff and struck by a Fox's up tilt, 12 halved to
      // 6.00, launched at the 12's 3.1776 uncrouched.
      const caughtNow = process.env.SDS_NO_PROBE_CAUGHT_UNCROUCHED !== "1" && was.actionStateId != null && !(was.actionStateId >= 212 && was.actionStateId <= 241) && Object.entries(F[k].players ?? {}).filter(([j, p]) => {
        const q = p?.post, qw = F[k - 1]?.players?.[j]?.post;
        return +j !== v && q && qw && (qw.actionStateId === 212 || qw.actionStateId === 214) && q.actionStateId >= 75 && q.actionStateId <= 91 && !(hitDamage(q, qw) > 0.001);
      }).length === 1;
      const crouched = now.crouchedAtHit === true && !caughtNow;
      const charge = chargeOf(F, hurt ? k - 1 : k, truth, attackerName, state, group);
      // A victim charging a smash: held in a smash state with the animation counter standing still.
      const vb = F[k - 2]?.players?.[v]?.post;
      const victimCharging = typeof now.chargingAtHit !== "boolean" && !!vb && vb.actionStateId === was.actionStateId && vb.actionStateCounter === was.actionStateCounter && !!getSmashCharge(nameOn(F[k - 1], v), was.actionStateId);
      const victimChargingGame = now.chargingAtHit === true;
      const cut = (crouched ? CROUCH_CANCEL : 1) * (victimChargingGame ? KB_SMASHCHARGE_MUL : 1);
      // Knockback armour, taken off after every multiplier and floored at kb_min, 0 (ftCo_Damage_CalcKnockback,
      // ftCo_Damage.c at doldecomp cf1955f; kb_min off PlCo.dat by scripts/read-ftcommondata.mjs): a Yoshi's double jump,
      // JumpAerialF (27), sets armor1 to his +8, 120 off PlYs.dat (scripts/read-fighter-attributes.mjs), cleared on his
      // next state change. Read since 8 Dec 2026 (yoshi-armor; SDS_NO_PROBE_YOSHI_ARMOR=1), offered beside the unarmoured
      // speed, not in its place: of every hit on a Yoshi in 27 the frame before over walks 1700-3000 and the October and
      // November sets, 11 fit armoured, at counters 1 to 59, and one unarmoured -- 20260730T150855 f4677, a Dr. Mario's
      // coin, its weight-set 90 at 72 degrees 79.9 to the digit -- which nothing read in the decomp explains (the census
      // below; out15*.txt). A Bowser's armor0 is 0 off the disc; a Nana's is 5 (her +C8, set by ftNn_Init_OnDeath), not
      // read here -- the probe scores no Nana.
      // And a Yoshi posted in 27 on the hit frame itself, entered there (armor-entry, since 9 Dec 2026;
      // SDS_NO_PROBE_ARMOR_ENTRY=1): his double jump entered from his input or interrupt, ahead of the hits, armoured as
      // they land -- ftCo_Damage_CalcKnockback reads the fighter as it stands at the collision. A hit the armour floors
      // to 0 makes no reaction, so he stays in 27 and keeps his old launch: 20260730T150855 f633, a Jigglypuff's up tilt
      // (56) on a Yoshi in DamageN3 (80) on the frame before, 8.00 at a knockback of 85.6, his recorded launch his old
      // one to the digit.
      // And one whose double jump the hit took him out of on the frame it was entered, since 10 Dec 2026 (armor-press;
      // SDS_NO_PROBE_ARMOR_PRESS=1): posted in a damage state, so 27 shows nowhere, but in his first jump or a fall on the
      // frame before with X or Y pressed new on the hit frame's pre-frame, the interrupt entering the double jump ahead of
      // the hits. 2026-11 20261124T103452 f10817: a Yoshi in JumpB (26) pressing Y, a Falco's back aerial (15, 361) at
      // 154.16 recorded at 34.16, less his 120, to the digit.
      const pressedJump = () => { const n = preOf(k, v), b = preOf(k - 1, v); return !!n && !!b && (n.buttons & ~b.buttons & 0x0c00) !== 0; };
      const armourPressed = process.env.SDS_NO_PROBE_ARMOR_PRESS !== "1" && nameOn(F[k - 1], v) === "Yoshi" && [25, 26, 29, 30].includes(was.actionStateId) && now.actionStateId !== 27 && pressedJump();
      const armourEntered = (process.env.SDS_NO_PROBE_ARMOR_ENTRY !== "1" && now.actionStateId === 27 && was.actionStateId !== 27) || armourPressed;
      const armor = process.env.SDS_NO_PROBE_YOSHI_ARMOR !== "1" && nameOn(F[k - 1], v) === "Yoshi" && (was.actionStateId === 27 || armourEntered) ? 120 : 0;
      const applied = (speed) => speed * cut;
      // The specials whose damage is computed as they swing (2e), as the whole numbers they set.
      const special = moveIdOf(attackerName, state) === 18;
      const rolling = special && attackerName === "Jigglypuff" && state >= 346 && state <= 363;
      const speedOf = (post) => Math.abs((post?.selfInducedSpeeds?.groundX || post?.selfInducedSpeeds?.airX) ?? 0);
      const computedDamages = (box) => {
        if (!special) return [];
        if (attackerName === "Donkey Kong") return [...Array(11).keys()].map((n) => (box.damage ?? 0) + 2 * n);
        if (attackerName === "Marth" && box.damage === 7) return [7, 12, 17, 22];
        if (rolling) return [...new Set([aw, a].map((post) => Math.max(1, Math.trunc(3 * (2 + speedOf(post))))))];
        return [];
      };
      // And, since 8 Dec 2026, the resolver's own figures (computedSpecialDamages): a Luigi's Green Missile in flight and
      // in 352, the state its hit puts him in, which HIT_STATES gave 351's hitboxes after this probe was written; a
      // Roy's Flare Blade; a Yoshi's Egg Roll. SDS_NO_PROBE_RESOLVER_SPECIALS=1 leaves them out.
      const resolverDamages = (box) => {
        if (process.env.SDS_NO_PROBE_RESOLVER_SPECIALS === "1" || attackerName === "Donkey Kong") return [];
        return computedSpecialDamages(box, { attackerName, state, attackerPosts: [aw, a] });
      };
      // A Link's or Young Link's down aerial re-made after its bounce, since 9 Dec 2026 (dair-rearm;
      // SDS_NO_PROBE_DAIR_REARM=1): its hitboxes cleared as it lands and made again thirty frames on at the ext_attr figures
      // off the disc, Link's 6, 8, 8 and Young Link's 8, 9, 9 (2e, "A Link's down aerial, cleared as it lands and re-made
      // thirty frames on"), read by the resolver's dairRearm. Four of the 27 rows at c4ed4cb dealt 6.88 to 8.00 against the
      // script's 20 and 22 or 14 and 16. Each of the move's boxes offered at each figure, the figure alone not tied to its
      // box.
      const stateFrame = hurt ? k - 1 : k;
      const rearmed = byNana || process.env.SDS_NO_PROBE_DAIR_REARM === "1" || !attackerName ? null : dairRearm(F, k, stateFrame, truth, attackerName, F[stateFrame].players[truth].post.actionStateCounter);
      const predictions = boxes
        .map((box) => {
          const S = applied(launchSpeed(box, box.damage ?? 0, percent, weight) ?? 0);
          const charged = charge > 1 ? applied(launchSpeed(box, Math.trunc(Math.fround((box.damage ?? 0) * charge)), percent, weight) ?? 0) : null;
          const computed = [...new Set([...computedDamages(box), ...resolverDamages(box)])].map((d) => applied(launchSpeed(box, d, percent, weight) ?? 0));
          const adjusted = [...new Set((box.windows ?? []).map((w) => w?.damage).filter((d) => typeof d === "number" && d > 0 && d !== box.damage))].map((d) => applied(launchSpeed(box, d, percent, weight) ?? 0));
          const remade = [...new Set(rearmed ?? [])].map((d) => applied(launchSpeed(box, d, percent, weight) ?? 0));
          return { box, S, charged, computed, adjusted, remade, armoured: armor ? Math.max(0, S - armor * KNOCKBACK_TO_SPEED) : null };
        })
        // A box whose launch is 0.05 or less is kept among the predictions where another of the move's is louder, since
        // 8 Dec 2026 (silent-box; SDS_NO_PROBE_SILENT_BOX=1 drops it again): a Luigi's Super Jump Punch past its first
        // frame, the 1 at angle 80 with knockback (1, 1) out on 6-23 of 355 and 356 off the disc, launches at 0.035-0.047,
        // so its six hits stood as misses of the 20 or 25 alone, each a combine its own launch explains -- the old launch
        // kept, the new one's x under it (20260708T175609 f2054's recorded x -0.00698 off an old 0, 0.035-0.040 at cos 80).
        .filter((p) => p.S > (process.env.SDS_NO_PROBE_SILENT_BOX === "1" ? 0.05 : 0));
      if (!predictions.some((p) => p.S > 0.05)) continue;
      readable++;
      // Frames since the victim was last hit: all of them, and only those outside hitlag.
      let tAll = null;
      let tFree = null;
      if (previous != null) {
        tAll = k - previous;
        tFree = 0;
        for (let f = previous + 1; f <= k; f++) if (!(F[f - 1]?.players?.[v]?.post?.hitlagRemaining > 0)) tFree++;
      }
      // Every way the game could have turned each hitbox's launch into what was recorded, in the
      // order a hit is classed by. Each is a speed, and the slide's is checked against a vector
      // lying along a floor.
      // The floor's steepest slope: 31 degrees (|y| <= 0.6|x|) until 8 Dec 2026, when a census of every grounded,
      // freshly frozen victim launched off level (isAirborne false on the hit frame and the one before, read raw by
      // slippi-js) over the native-record games on stages 3, 28, 31 and 32 found such launches on Pokemon Stadium alone,
      // recurring at 33.02 (16), 45.00 (11), 46.36 (11), 30.31 (10) and 49.54 (9) degrees among others -- its
      // transformed floors, inferred from launches, not read off the stage (.cache/debug/floor-slope/census-raw.mjs,
      // census-raw-ps.txt). 18 of the 180 rows left at 2dc9241 plus the three families were such slides past 31 degrees
      // (steep-rows.mjs). SDS_NO_PROBE_STEEP_FLOOR=1 restores the 0.6.
      const alongFloor = Math.abs(R[1]) <= (process.env.SDS_NO_PROBE_STEEP_FLOOR === "1" ? 0.6 : Math.tan(rad(STEEPEST_FLOOR_SEEN + 0.5))) * Math.abs(R[0]);
      // And a tumbling victim landing in the hit frame's physics, put in DownBound before the collision and so jab-reset,
      // ending it in DownDamage (185, 193), since 9 Dec 2026 (landing-jab; SDS_NO_PROBE_LANDING_JAB=1): its fall, the
      // frame before's y speed and launch, below 0 and stopped as the posts show it. 20260727T193531 f7925, a Fox's down
      // aerial (1.308 at 290) on a Fox in DamageFlyN (88) falling onto the floor at y 0, 8 free frames after his last hit,
      // recorded (0.44736, 0.98329) -- 1.308 cos 290 and 0.8 x 1.308 |sin 290|, the jab reset's bounce, to the digit.
      const wsj = was.selfInducedSpeeds ?? {};
      const landingFall = (wsj.y ?? 0) + (wsj.attackY ?? 0);
      // Since 9 Dec 2026 read by the state alone (landing-jab-state; SDS_NO_PROBE_LANDING_JAB_STATE=1 asks the fall again):
      // DownDamage is entered only from a down state, so a victim not down on the frame before and in DownDamage now went
      // into DownBound on this frame -- a fall stopped, or a launch from the ground that never left it: 2026-11
      // 20261105T163326 f2997, a Jigglypuff launched from the floor at f2992, frozen through f2996 at y 0, missing her
      // tech on f2997 as a Fox's down aerial landed, recorded as its jab reset to the digit.
      const landedIntoDown = process.env.SDS_NO_PROBE_LANDING_JAB !== "1" && [185, 193].includes(now.actionStateId) && (process.env.SDS_NO_PROBE_LANDING_JAB_STATE !== "1" ? !DOWN_STATES.includes(was.actionStateId) : (was.hitlagRemaining ?? 0) < 2 && landingFall < 0 && now.positionY - was.positionY > landingFall + 0.05);
      const jabReset = (DOWN_STATES.includes(was.actionStateId) || landedIntoDown) && damage < X428_JAB_RESET_UNDER;
      // A launch upward into a floor steeper than it: since 8 Dec 2026 (uphill-slide; SDS_NO_PROBE_UPHILL_SLIDE=1 leaves it
      // out). Seven rows of the 116 at ef10ef9 recorded speed / predicted = 0.71934, cos 44, each a 361 box below tumble
      // on a grounded victim, its launch pointing 45.00, 46.36 or 49.54 degrees, Pokemon Stadium's slopes: the ground
      // Sakurai's 44 going into a floor steeper than 44, laid along it as Fighter_procUpdate lays a grounded victim's
      // launch -- x8c_kb_vel.x kept as xF0_ground_kb_vel and set along the surface's tangent (ft/fighter.c at doldecomp
      // cf1955f), so speed x cos e up the slope. Fitted only where the recorded launch lies along a floor at least as
      // steep as the box's elevation e, less half a degree.
      const went = (Math.atan2(R[1], Math.abs(R[0])) * 180) / Math.PI;
      const uphill = process.env.SDS_NO_PROBE_UPHILL_SLIDE !== "1";
      const variants = [];
      for (const { box, S, charged, computed, adjusted, remade, armoured } of predictions) {
        const c = Math.cos(rad(box.angle ?? 0));
        const s = Math.sin(rad(box.angle ?? 0));
        const shaped = (label, speed) => {
          variants.push({ label, speed, angle: box.angle });
          if (intoFloor(box.angle) && speed / KNOCKBACK_TO_SPEED < X160_TUMBLE_KB) variants.push({ label: `${label} slide`, speed: speed * Math.abs(c), floor: true, angle: box.angle });
          const e = uphill ? upElevation(box.angle, speed / KNOCKBACK_TO_SPEED) : null;
          if (e != null && e > 0.5 && e <= STEEPEST_FLOOR_SEEN + 0.5 && speed / KNOCKBACK_TO_SPEED < X160_TUMBLE_KB) variants.push({ label: `${label} uphill slide`, speed: speed * Math.cos(rad(e)), floor: true, up: e, angle: box.angle });
          // And at tumble, a box rising at e bounced off a floor steeper than e + x1E8, since 10 Dec 2026 (uphill-bounce;
          // SDS_NO_PROBE_UPHILL_BOUNCE=1): ftCo_8008DCE0 bounces a kb_level 3 launch whose floor_angle passes 90 + x1E8
          // whichever way the box points (ftCo_Damage.c at doldecomp cf1955f), the floor's tilt putting a rising launch into
          // it. 2026-10 20261020T171626 f5081: a grounded Captain Falcon under a Dr. Mario's back aerial (8, 28 degrees,
          // 2.9123), recorded (-2.5714, -1.0938) -- 2.9123 cos 28 and -0.8 x 2.9123 sin 28 to the digit.
          // Or off a floor steeper than the steepest seen, read off the victim's own step from k-1 to k: 2026-12
          // 20261204T231105 f4328, a Jigglypuff sliding down a 58 degree floor in LandingAirLw, a Luigi's back aerial's 361
          // (44 on the ground) bounced to -37.7 degrees, x hypot(cos 44, 0.8 sin 44), to the digit.
          // Or on a floor read off the stage, by the game's own test: the floor's normal more than 90 + x1E8 degrees from the
          // launch, rising at e the way the recorded launch runs (stage-floor). Main 20260720T173227 f11780: a Samus lying on
          // Pokemon Stadium's line 32, -63.435 degrees, a 361 at 44 up and to the left 109.4 degrees from its normal.
          const stageBounce = (e) => {
            const read = floorAt(k, v) ?? floorAt(k - 1, v);
            if (read == null) return false;
            const n = [-Math.sin(rad(read)), Math.cos(rad(read))], d = [Math.sign(R[0]) * Math.cos(rad(e)), Math.sin(rad(e))];
            return n[0] * d[0] + n[1] * d[1] < Math.cos(rad(90 + X1E8_BOUNCE_MARGIN));
          };
          const stepFloor = () => { const dx = Math.abs(now.positionX - was.positionX), dy = Math.abs(now.positionY - was.positionY); return dx > 0.05 ? (Math.atan2(dy, dx) * 180) / Math.PI : 0; };
          if (process.env.SDS_NO_PROBE_UPHILL_BOUNCE !== "1" && e != null && e > 0.5 && (e + X1E8_BOUNCE_MARGIN <= STEEPEST_FLOOR_SEEN + 0.5 || stepFloor() >= e + X1E8_BOUNCE_MARGIN || stageBounce(e)) && speed / KNOCKBACK_TO_SPEED >= X160_TUMBLE_KB) variants.push({ label: `${label} uphill bounce`, speed: speed * Math.hypot(Math.cos(rad(e)), X1EC_BOUNCE * Math.sin(rad(e))), up: e, angle: box.angle });
          if (intoFloor(box.angle) && s < -Math.sin(rad(X1E8_BOUNCE_MARGIN)) && speed / KNOCKBACK_TO_SPEED >= X160_TUMBLE_KB) variants.push({ label: `${label} bounce`, speed: Math.hypot(speed * c, X1EC_BOUNCE * speed * s), angle: box.angle });
          variants.push({ label: `${label} air`, speed: speed * X190_AIR, angle: box.angle });
          if (jabReset && intoFloor(box.angle) && s < -Math.sin(rad(X1E8_BOUNCE_MARGIN))) variants.push({ label: `${label} jab reset`, speed: Math.hypot(speed * c, X1EC_BOUNCE * speed * s), angle: box.angle });
        };
        shaped("plain", S);
        // A cape's hit turns its victim around at a fixed speed along the box's angle, not the formula's (CAPE_ELEMENT in
        // src/knockback.mjs, ftCo_800C3598), as the resolver's launch rules read it, since 9 Dec 2026 (probe-cape;
        // SDS_NO_PROBE_CAPE=1): 2026-10 20261020T171626 f662 and 2026-12 20261204T231343 f1908, a Dr. Mario's and a
        // Mario's 346, each recorded at 2.0 and 110 degrees, the victim's state unchanged.
        if (process.env.SDS_NO_PROBE_CAPE !== "1" && box.element === CAPE_ELEMENT) variants.push({ label: "cape", speed: CAPE_AIR_SPEED, angle: box.angle }, { label: "cape", speed: CAPE_GROUND_SPEED * Math.abs(c), angle: box.angle });
        if (armoured != null) shaped("armoured", armoured);
        if (victimCharging) shaped("victim charging", S * KB_SMASHCHARGE_MUL);
        if (charged) shaped("attacker charged", charged);
        for (const speed of computed) shaped("computed special", speed);
        for (const speed of adjusted) shaped("adjusted damage", speed);
        for (const speed of remade) shaped("re-made down aerial", speed);
        shaped("crouch misread", crouched ? S / CROUCH_CANCEL : S * CROUCH_CANCEL);
      }
      // The grab-frame transfer, since 9 Dec 2026 (grab-transfer; SDS_NO_PROBE_GRAB_TRANSFER=1 leaves it out). A fighter in
      // Catch or CatchDash (212, 214) on the frame before, launched on the frame with his lastAttackLanded turned to 1, hands
      // the fighter his grab caught his slot-1 box -- angle 0, base 70, growth 50, his grab's 2 (a Yoshi's 3, fourteen
      // characters' 6) off the disc -- which replaces her knockback, angle and element (ftCo_800DE854, ftCo_Thrown.c at
      // 79b13a3; OUTSTANDING.md 2e, "a transfer on the frame the grab connects", and the resolver's grabFrame in
      // resolveViaTransferFrame), so the striker's boxes, which this probe predicts from, never reproduce it. At the percent
      // the transfer reads, the frame's damage less the slot-1's own: the ordinary p, or that damage counted twice where her port is the lower, her own step
      // making the call (2e, "Read exactly since"). 15 of the 17 rows of the 49 at c98b967 launched flat (y 0) were such a
      // frame, by a census of the posts (.cache/debug/uphill/transfer-check.mjs). Asked after every other reading.
      const grabHolders = process.env.SDS_NO_PROBE_GRAB_TRANSFER === "1" ? [] : idxs.filter((j) => {
        const hw = F[k - 1]?.players?.[j]?.post, hn = F[k]?.players?.[j]?.post;
        return j !== v && !!hw && !!hn && (hw.actionStateId === 212 || hw.actionStateId === 214) && hitDamage(hn, hw) > 0.001 && hn.lastAttackLanded === 1 && Math.hypot(hn.positionX - now.positionX, hn.positionY - now.positionY) <= 40;
      });
      if (grabHolders.length === 1) {
        const j = grabHolders[0];
        for (const box of grabSlotOne(nameOn(F[k - 1], j))) {
          // The frame's damage before the slot-1's own is added, which the knockback is read ahead of.
          const hit = damage - (box.damage ?? 0);
          const p = v < j ? Math.trunc(was.percent + hit) + hit : Math.trunc(was.percent) + hit;
          const speed = launchSpeed(box, box.damage ?? 0, p, weight) ?? 0;
          variants.push({ label: "grab transfer", speed, angle: 0 }, { label: "grab transfer air", speed: speed * X190_AIR, angle: 0 });
        }
      }
      const fits = (v) => (v.floor ? alongFloor && (v.up == null || went >= v.up - 0.5) : true) && (TIGHT(v.speed, measured) || (v.label === "plain" && TIGHT(v.speed - LAUNCH_DECAY, measured)));
      // The old knockback, one frame of decay off it, as CalcVel meets it.
      const ws = was.selfInducedSpeeds ?? {};
      const O = [ws.attackX ?? 0, ws.attackY ?? 0];
      const om = Math.hypot(...O);
      const decayed = (amount) => (om > amount ? O.map((x) => (x * (om - amount)) / om) : [0, 0]);
      const Od = decayed(LAUNCH_DECAY);
      const friction = GROUND_FRICTION[victimName] ?? null;
      // The new launch's components, recovered: [low, high] magnitude per axis, then the speed's.
      const recover = (old) => {
        const axes = [0, 1].map((i) => {
          const r = R[i];
          const o = old[i];
          if (Math.abs(o) < 1e-6) return [Math.abs(r), Math.abs(r)];
          if (Math.abs(r - o) < 1e-5) return [0, Math.abs(o)];
          if (Math.sign(r) !== Math.sign(o) || Math.abs(r) < Math.abs(o)) return [Math.abs(r - o), Math.abs(r - o)];
          return [Math.abs(r), Math.abs(r)];
        });
        // An old launch is read where it is larger than the tolerance's own absolute term, 0.002, since 9 Dec 2026
        // (small-old; SDS_NO_PROBE_SMALL_OLD=1 restores 0.01): 20260730T142021 f1292, a Fox's down aerial laid along the
        // floor at 0.44736 (1.308 x |cos 290|) on a Fox in Landing whose laid old launch, 0.08342 less his traction 0.08,
        // was 0.00342, recorded 0.44394 to the digit.
        return { lo: Math.hypot(axes[0][0], axes[1][0]), hi: Math.hypot(axes[0][1], axes[1][1]), can: Math.hypot(...old) > (process.env.SDS_NO_PROBE_SMALL_OLD === "1" ? 0.01 : 0.002) };
      };
      // A victim frozen into the hit frame (posted freeze of 2 or more on k-1) runs no physics on k: Fighter_procUpdate
      // decays x8c_kb_vel, in the air and on the ground alike, only `if (!fp->x2219_b5)`, the freeze bit (fighter.c at
      // cf1955f, `.cache/debug/frozen-old/`), so its old launch meets the new one whole. Measured over walks 1700-3000
      // where exactly one reading fits: frozen into k, whole 33 and decayed 0; not frozen, decayed 5,258 and whole 18
      // (`.cache/debug/carried-run/out5.txt`; OUTSTANDING.md 7a, "The probe's old launch, frozen into the hit").
      // SDS_NO_PROBE_FROZEN_OLD=1 decays it again; the census line below asks either way.
      const frozenInto = process.env.SDS_NO_PROBE_FROZEN_OLD !== "1" && (was.hitlagRemaining ?? 0) >= 2;
      const inAir = recover(frozenInto ? O : Od);
      // A freeze running out on the hit frame turns the old launch by trajectory DI first, since 10 Dec 2026 (di-turn;
      // SDS_NO_PROBE_DI_TURN=1): a damage state's post-hitlag callback, ftCo_Damage_OnExitHitlag, calls ftCo_8008E5A4,
      // which turns x8c_kb_vel by x1A8's 18 degrees times the stick's part across it squared over its length squared, the
      // length kept (ftCo_Damage.c at doldecomp cf1955f), before the frame's decay and the hit. The stick it reads is the
      // one posted on the frame before: Fighter_procHitlag runs ahead of the frame's input, and over 100 games of
      // 2026-11 (one in four), every airborne freeze in a damage state running out with no new hit, the stick of k-1
      // fits 3,203 of 3,546 turns where the stick moved, k's alone 36 (`.cache/debug/squat-pass/di-census.txt`, the first
      // 80). And a stick posted at the rim, 0.9875 on one axis, is 1.0 to the game in 1,282 of 2,029 such turns and the
      // posted 0.9875 in 747, mixed within one game and one port and not by the raw value (`di-rim.txt`, `di-rim2.txt`):
      // ~~not understood, so both are offered~~ read since 11 Dec 2026: UCF 0.84's 1.0 cardinals, off the raw stick
      // (ucfStick in src/replayFlags.mjs; ucf-cardinal, SDS_NO_PROBE_UCF_CARDINAL=1 offering both again, as a replay
      // older than 3.15.0, which carries no raw y, still is). 2026-11 20261121T214236 f6329: a Ganondorf frozen 4 to 1 by a hit that dealt
      // nothing, his stick -0.9875 on f6328, read at -1.0: old (0.19594, 0.18918) to (0.13421, 0.17604), beside a Sheik's
      // back aerial's 361 to the recorded x to the digit.
      const diTurned = [];
      if (process.env.SDS_NO_PROBE_DI_TURN !== "1" && (was.hitlagRemaining ?? 0) > 0 && (was.hitlagRemaining ?? 0) <= 1 && was.actionStateId >= 75 && was.actionStateId <= 91 && om > 0.00316) {
        const s = preOf(k - 1, v);
        const RIM = 0.987500011920929;
        const game = process.env.SDS_NO_PROBE_UCF_CARDINAL !== "1" ? ucfStick(s) : null;
        const sticks = game ? [game] : s ? [[s.x, s.y]] : [];
        if (!game && s && Math.abs(Math.abs(s.x) - RIM) < 1e-6 && Math.abs(s.y) < 1e-6) sticks.push([Math.sign(s.x), 0]);
        if (!game && s && Math.abs(Math.abs(s.y) - RIM) < 1e-6 && Math.abs(s.x) < 1e-6) sticks.push([0, Math.sign(s.y)]);
        for (const [sx, sy] of sticks) {
          if (!sx && !sy) continue;
          let turn = (O[1] * sx - O[0] * sy) ** 2 / (om * om);
          if (O[0] * sy - O[1] * sx < 0) turn = -turn;
          const a = Math.atan2(O[1], O[0]) + (18 * Math.PI / 180) * turn;
          const T = [om * Math.cos(a), om * Math.sin(a)];
          diTurned.push(recover(om > LAUNCH_DECAY ? T.map((x) => (x * (om - LAUNCH_DECAY)) / om) : [0, 0]));
        }
      }
      // A victim in Landing (42) on the frame before is grounded on the hit frame, its posted old launch still rising or
      // falling: the ground step keeps its x less traction, laid along the floor (y 0 on a level one), before the hit
      // combines (Fighter_procUpdate, ft/fighter.c at doldecomp cf1955f). Read so since 8 Dec 2026 (landed-laid;
      // SDS_NO_PROBE_LANDED_LAID=1): the census below found the laid old launch fitting 159 of 180 such hits, 53 that
      // nothing else fits, the vector decayed in the air 82, 7 alone (out11.txt).
      // And a victim that landed on the frame before in any state, its fall stopped there as the posts show it, since 9 Dec
      // 2026 (landed-before; SDS_NO_PROBE_LANDED_BEFORE=1): the landing posts the air vector still, and the ground step
      // lays it on the hit frame. 20260626T192835 f3820, a Peach in DamageAir (76) falling, snapped to the floor at y 0
      // on f3819 with her launch posted (0.21103, 0.20379); 0.21103 less her traction 0.1 beside a Shine's -2.3526 is the
      // recorded -2.2416.
      const pre = F[k - 2]?.players?.[v]?.post;
      const preO = [pre?.selfInducedSpeeds?.attackX ?? 0, pre?.selfInducedSpeeds?.attackY ?? 0];
      const preOm = Math.hypot(...preO);
      const preFall = (pre?.selfInducedSpeeds?.y ?? 0) + (preOm > LAUNCH_DECAY ? (preO[1] * (preOm - LAUNCH_DECAY)) / preOm : 0);
      const landedBefore = process.env.SDS_NO_PROBE_LANDED_BEFORE !== "1" && pre && (pre.hitlagRemaining ?? 0) < 2 && preFall < 0 && was.positionY - pre.positionY > preFall + 0.05;
      // Laid along the floor, not level, since 10 Dec 2026 (landed-slope; SDS_NO_PROBE_LANDED_SLOPE=1): the ground step
      // keeps xF0_ground_kb_vel and makes the velocity of it along the floor, (normal.y, -normal.x) times it (fighter.c, and
      // ftCo_8008DCE0 lays a launch the same way, ftCo_Damage.c, at doldecomp cf1955f); the floor read off the victim's own
      // ground step from k-1 to k, level where it moved too little to say or steeper than the steepest floor seen. And asked
      // where the old launch's y is above 0.01, not 0.1. 2026-11 20261113T204705 f8389: a Jigglypuff landed into SquatWait
      // on f8388, her old launch posted (0.10319, 0.07741), stepping down a floor at -11.72 degrees; 0.10319 less her traction
      // 0.09, laid along it, (0.01291, -0.00268), combined by ftCo_Damage_CalcVel with a Peach down smash's 140, is the
      // recorded launch to the digit.
      const landedSlope = process.env.SDS_NO_PROBE_LANDED_SLOPE !== "1";
      const alongStep = (x, useRead = true) => {
        const read = useRead === "squash" ? squashedAt(k, v) : useRead ? floorAt(k, v) : null;
        if (read != null) return [x * Math.cos(rad(read)), x * Math.sin(rad(read))];
        const dx = now.positionX - was.positionX, dy = now.positionY - was.positionY;
        if (!(Math.abs(dx) > 0.05) || Math.abs(dy) > Math.tan(rad(STEEPEST_FLOOR_SEEN + 0.5)) * Math.abs(dx)) return [x, 0];
        const h = Math.hypot(dx, dy), ux = Math.abs(dx) / h, uy = (dy * Math.sign(dx)) / h;
        return [x * ux, Math.abs(x) * uy * Math.sign(x)];
      };
      const landedLaid = process.env.SDS_NO_PROBE_LANDED_LAID !== "1" && !frozenInto && (was.actionStateId === 42 || landedBefore) && Math.abs(O[1]) > (landedSlope ? 0.01 : 0.1) && friction != null;
      // Offered beside the other two, as the resolver's ranges are: put in their place it lost one row the traction's vector
      // fitted (20260804T202310 f5681, an old launch of y -0.125 laid level enough for it), out12.txt.
      const laidX = Math.sign(O[0]) * Math.max(0, Math.abs(O[0]) - friction);
      const landed = landedLaid ? recover(landedSlope ? alongStep(laidX) : [laidX, 0]) : null;
      // The stage's line offered beside the step, not in its place: a line on a joint Pokemon Stadium's transformation moves
      // (October f6160, line 58 on joint 7, its static -30.311 not the floor) is no floor angle the file can give.
      const landedByStep = landedLaid && landedSlope && floorAt(k, v) != null ? recover(alongStep(laidX, false)) : null;
      // And along the line as its joint squashes it, read off the victim's own height (stage-squash, above): October
      // 20261019T190848 f6160, a Fox landed on line 58 (-30.311 as laid) at 0.707 of its height, a floor of -22.46.
      const landedSquashed = landedLaid && landedSlope && squashedAt(k, v) != null ? recover(alongStep(laidX, "squash")) : null;
      // A victim landing on the hit frame itself, since 9 Dec 2026 (landed-on-hit; SDS_NO_PROBE_LANDED_ON_HIT=1): airborne
      // and falling on the frame before, it touches a floor in the frame's physics, which runs before the hits, and the
      // landing zeroes its launch's y and keeps its x, decayed in the air; the hit then finds it grounded (its 361 at the
      // ground Sakurai's 44) and combines with (x, 0) -- x added where the signs differ, y the new one's. Read off the
      // posts: the frame before's fall, its own y speed and its launch's decayed y, below 0, and the victim ending the hit
      // frame higher than that fall would put it. Three of the 27 rows at c4ed4cb, each a 361 aerial on a tumbling fighter
      // whose position snapped onto a platform on the hit frame -- 20250422T202423 f3615 (Yoshi's Story, y 23.45),
      // 20260708T193459 f3240 (Battlefield, 27.2), 20260804T182059 f3570 (Yoshi's Story, 42.0), the replay's raw
      // isAirborne and lastGroundId read beside (.cache/debug/uphill/landing-on-hit.mjs) -- fit at 44.00 degrees to the
      // digit. Offered beside the other old launches.
      const fall = (ws.y ?? 0) + Od[1];
      const landedOnHit = process.env.SDS_NO_PROBE_LANDED_ON_HIT !== "1" && !frozenInto && Math.abs(O[1]) > 0.1 && fall < 0 && now.positionY - was.positionY > fall + 0.05;
      const touched = landedOnHit ? recover([Od[0], 0]) : null;
      // And laid along the floor it lands on, read off the stage (stage-floor): main 20260718T133903 f4466, a Falco landing
      // on Pokemon Stadium's line 45, 14.967 degrees, as a Fox's down aerial jab-resets him: his x 0.65811 decayed in the
      // air, times cos 14.967, is the recorded 0.63578, its y 0.17 under the bounce's.
      const touchedFloor = landedOnHit ? floorAt(k, v) : null;
      const touchedSloped = touchedFloor != null && Math.abs(touchedFloor) > 0.001 ? recover([Od[0] * Math.cos(rad(touchedFloor)), Od[0] * Math.sin(rad(touchedFloor))]) : null;
      // An old launch laid along a floor as steep as the steepest seen, since 9 Dec 2026 (steep-ground-old;
      // SDS_NO_PROBE_STEEP_GROUND_OLD=1 restores the 0.6, 31 degrees, which alongFloor left on 8 Dec 2026):
      // 20260727T192409 f5017, a Fox's old launch laid at 33.02 degrees, a Pokemon Stadium floor, losing his traction 0.08
      // a frame along its slope, a down aerial's slide adding nothing to it, recorded as the old launch less 0.08.
      const groundSlope = process.env.SDS_NO_PROBE_STEEP_GROUND_OLD === "1" ? 0.6 : Math.tan(rad(STEEPEST_FLOOR_SEEN + 0.5));
      const onGround = !frozenInto && friction != null && om > 0 && Math.abs(O[1]) <= groundSlope * Math.abs(O[0]) ? recover(decayed(friction)) : null;
      // The floor's own friction, read off the victim's last step, since 9 Dec 2026 (surface-friction;
      // SDS_NO_PROBE_SURFACE_FRICTION=1): the ground step takes ft_GetGroundFrictionMultiplier x traction x x200 off
      // xF0_ground_kb_vel (fighter.c at doldecomp cf1955f), the multiplier the floor's material's
      // (mpColl_8004CA6C -> mpLib_800569EC, mpLib_803BF248[grkind].x4[(u8) flags]->x0, mplib.c), 1 for the climbers --
      // a table in the executable, not in the replay. So the friction the victim met is read off its own posts: its old
      // launch's fall from k-2 to k-1, both laid along a floor and unfrozen, offered beside the traction where it differs.
      // 20260729T155343 f4216, a Fox on Pokemon Stadium losing 0.08 a frame until his floor changed and 0.12 (x1.5) after,
      // recorded at the hit as his old launch less 0.12 -- his traction alone gave 0.08.
      const before = F[k - 2]?.players?.[v]?.post;
      const O2 = [before?.selfInducedSpeeds?.attackX ?? 0, before?.selfInducedSpeeds?.attackY ?? 0];
      const met = Math.hypot(...O2) - om;
      const laid = (o) => Math.abs(o[1]) <= groundSlope * Math.abs(o[0]);
      const surface = process.env.SDS_NO_PROBE_SURFACE_FRICTION !== "1" && onGround && before && (before.hitlagRemaining ?? 0) < 2 && laid(O2) && met > 0.001 && met < 3 * friction && Math.abs(met - friction) > 0.002 ? recover(decayed(met)) : null;
      const within = (r, v) => r && r.can && v.speed >= r.lo * 0.998 - 0.002 && v.speed <= r.hi * 1.002 + 0.002;
      // A grounded old launch posted level (its y 0, xF0_ground_kb_vel alone) on a sloped floor, since 10 Dec 2026
      // (ground-slope; SDS_NO_PROBE_GROUND_SLOPE=1): its velocity runs along the floor, so laid along the victim's own step
      // from k-1 to k as landed-slope lays it. 2026-11 20261127T174142 f5169: a Jigglypuff sliding down a -11.77 degree floor
      // lying down (183), posted (1.8255, 0), her step (1.699, -0.354) -- 1.8255 less her traction 0.09 along it --
      // combined with a Fox's Firefox travel (14, 80 degrees, (-0.6959, 3.9465)), each part of the other sign, to the
      // recorded (1.0031, 3.5926).
      const groundOn = process.env.SDS_NO_PROBE_GROUND_SLOPE !== "1" && !frozenInto && friction != null && Math.abs(O[1]) < 1e-6 && Math.abs(O[0]) > friction;
      const groundSloped = groundOn ? recover(alongStep(Math.sign(O[0]) * (Math.abs(O[0]) - friction))) : null;
      const groundByStep = groundOn && floorAt(k, v) != null ? recover(alongStep(Math.sign(O[0]) * (Math.abs(O[0]) - friction), false)) : null;
      const groundSquashed = groundOn && squashedAt(k, v) != null ? recover(alongStep(Math.sign(O[0]) * (Math.abs(O[0]) - friction), "squash")) : null;
      const combines = (v) => within(inAir, v) || within(onGround, v) || within(landed, v) || within(touched, v) || within(surface, v) || within(groundSloped, v) || within(landedByStep, v) || within(groundByStep, v) || within(landedSquashed, v) || within(groundSquashed, v) || within(touchedSloped, v) || diTurned.some((d) => within(d, v));
      // A hit inside a cape's turn makes no reaction, since 9 Dec 2026 (cape-turn; SDS_NO_PROBE_CAPE_TURN=1): the cape's
      // reversal (ftCo_800C3598, ftCo_0C35.c at doldecomp cf1955f) sets x2220_b4 for ftCommonData x648 frames, 8 off the
      // disc, counted down every frame by ftCo_800C37A0, which flips the victim's facing at 0; ftCo_8008EC90 sends a hit
      // on a victim with x2220_b4 set down inlineB2, its damage and freeze landing and its launch standing. Read off the
      // posts: a hit on the victim at a frame c of the 7 before, her facing flipping on c + 8, her state unchanged from c
      // through the hit, and her recorded launch the one posted the frame before. 20250412T210830 f5222 and 2026-11
      // 20261124T100857 f10222, a Dr. Mario's cape and his Super Sheet, each followed within the turn by a Jigglypuff's
      // forward aerial.
      const capeTurn = process.env.SDS_NO_PROBE_CAPE_TURN !== "1" && Math.abs(R[0] - O[0]) < 1e-4 && Math.abs(R[1] - O[1]) < 1e-4 && [...Array(7).keys()].some((i) => {
        const c = k - 1 - i;
        const at = F[c]?.players?.[v]?.post, pre = F[c - 1]?.players?.[v]?.post;
        const turned = F[c + 8]?.players?.[v]?.post, unturned = F[c + 7]?.players?.[v]?.post;
        if (!at || !pre || !turned || !unturned || !(at.percent - pre.percent > 0.001)) return false;
        for (let u = c; u <= k; u++) if (F[u]?.players?.[v]?.post?.actionStateId !== pre.actionStateId) return false;
        return turned.facingDirection === -unturned.facingDirection && unturned.facingDirection === pre.facingDirection;
      });
      // A census, 9 Dec 2026, asked of no class: a victim whose fall the posts show stopped on the hit frame, its old
      // launch still rising or falling, the combine read by which old launch fits: the vector decayed in the air, or its x
      // with y zeroed by the landing.
      if (!frozenInto && Math.abs(O[1]) > 0.1 && fall < 0 && now.positionY - was.positionY > fall + 0.05 && tFree != null && tFree >= XFC_COMBINE_AFTER) {
        const tag = [["vector", recover(Od)], ["x, y zeroed", recover([Od[0], 0])]].filter(([, r]) => variants.some((v) => within(r, v))).map(([n]) => n).join(" + ") || "none";
        bump(`old launch of a victim landing on the hit frame | fits: ${tag}`);
      }
      if (om > 0.3 && tFree != null && tFree >= XFC_COMBINE_AFTER) {
        const asWhole = recover(O), asDecayed = recover(decayed(LAUNCH_DECAY));
        const fitWhole = variants.some((v) => within(asWhole, v)), fitDecayed = variants.some((v) => within(asDecayed, v));
        if (fitWhole !== fitDecayed) bump(`old launch, whole or decayed | victim ${(was.hitlagRemaining ?? 0) >= 2 ? "frozen into k" : "not frozen  "} | ${fitWhole ? "whole fits" : "decayed fits"}`);
      }
      // A census, 8 Dec 2026, asked of no class: a victim in Landing (42) on the frame before, its posted old launch still
      // rising or falling, is grounded on the hit frame, where Fighter_procUpdate keeps x8c_kb_vel.x as xF0_ground_kb_vel,
      // takes traction off it and lays it along the floor (ft/fighter.c at doldecomp cf1955f) before the hit combines.
      // Which old launch fits: the vector decayed in the air, the x laid less traction, or the x laid whole.
      if (was.actionStateId === 42 && Math.abs(O[1]) > 0.1 && friction != null && tFree != null && tFree >= XFC_COMBINE_AFTER) {
        const toward = (x, by) => Math.sign(x) * Math.max(0, Math.abs(x) - by);
        const asVector = recover(Od), laidLess = recover([toward(O[0], friction), 0]), laidWhole = recover([O[0], 0]);
        const tag = [["vector", asVector], ["laid less traction", laidLess], ["laid whole", laidWhole]].filter(([, r]) => variants.some((v) => within(r, v))).map(([n]) => n).join(" + ") || "none";
        bump(`old launch of a victim landed the frame before | fits: ${tag}`);
      }
      // The uphill slide is asked after every other reading, the combine's included: a hit another fits is left as it was
      // (11 of the 27 it fits at first, put ahead of the bounce, were combines, air cuts and four others; the victim's
      // isAirborne, which would tell them apart, is not in the frame cache).
      // A census, 8 Dec 2026, asked of no class: every hit on a Yoshi in his double jump (27) the frame before, armoured
      // and not -- the five rows the armour read and 20260730T150855 f4677, a coin's weight-set 90 at 72 degrees fitting
      // 79.9 unarmoured to the digit, disagree.
      if (nameOn(F[k - 1], v) === "Yoshi" && was.actionStateId === 27) {
        const bare = boxes.map((box) => ({ box, S: (launchSpeed(box, box.damage ?? 0, percent, weight) ?? 0) * cut }));
        const near = (s) => Math.abs(s - measured) <= measured * 0.002 + 0.002 || (r => within(r, { speed: s }))(inAir);
        const unarmoured = bare.filter(({ S }) => near(S));
        const armoured = bare.filter(({ S }) => near(Math.max(0, S - 120 * KNOCKBACK_TO_SPEED)));
        const tag = `${armoured.length ? "armoured" : ""}${armoured.length && unarmoured.length ? " + " : ""}${unarmoured.length ? "unarmoured" : ""}` || "neither";
        bump(`yoshi double jump | fits ${tag}`);
        const by = (armoured[0] ?? unarmoured[0])?.box;
        console.error(`yoshi27 ${label} f${k} ${attackerName} st${state} cnt ${was.actionStateCounter} fits ${tag} box d${by?.damage} a${by?.angle} wsk${by?.weightSetKnockback ?? 0} el ${by?.element ?? "-"} measured ${measured.toFixed(4)} since ${tAll ?? "-"}`);
      }
      // A census, 9 Dec 2026, asked of no class: every readable hit charged the glass's point or its victim's own move's
      // damage on its frame, by which percent's plain launch fits -- the point read ahead of the hits, or not.
      if ((now.glassCharge || now.selfDamage) && now.percent - was.percent - damage > 0.001) {
        const extra = now.percent - was.percent - damage;
        const at = (pct) => boxes.some((box) => {
          const s = (launchSpeed(box, box.damage ?? 0, pct, weight) ?? 0) * cut;
          return TIGHT(s, measured) || TIGHT(s * X190_AIR, measured) || within(inAir, { speed: s }) || within(onGround, { speed: s });
        });
        const first = at(Math.trunc(was.percent + extra) + damage), after = at(Math.trunc(was.percent) + damage);
        const kind = now.glassCharge ? "glass" : "self-damage";
        bump(`point charged on the hit frame (${kind}) | ${first && after ? "both fit" : first ? "point first fits" : after ? "without it fits" : "neither"}${Math.trunc(was.percent + extra) === Math.trunc(was.percent) ? " (same whole percent)" : ""}`);
      }
      const order = ["plain", "plain slide", "plain bounce", "plain air", "plain jab reset"];
      // Class by class across every hitbox, so a hitbox the plain formula fits is never filed under
      // a mechanism another hitbox of the move happens to fit.
      const firstOf = (labels, test) => {
        for (const l of labels) {
          const found = variants.find((v) => v.label === l && test(v));
          if (found) return found;
        }
        return null;
      };
      const rank = (l) => (l.startsWith("grab transfer") ? 2 : l === "plain uphill slide" || l === "plain uphill bounce" ? 1 : 0);
      const others = [...new Set(variants.map((v) => v.label))].filter((l) => !order.includes(l)).sort((x, y) => rank(x) - rank(y));
      const direct = firstOf(order, fits);
      const combined = !direct && firstOf(order, combines);
      const other = !direct && !combined && (firstOf(others, fits) ?? firstOf(others, combines));
      const cls = direct
        ? direct.label === "plain"
          ? "plain"
          : direct.label.replace("plain ", "")
        : combined
          ? `combine${combined.label === "plain" ? "" : " + " + combined.label.replace("plain ", "")}`
          : other
            ? `${fits(other) ? "" : "combine + "}${other.label.replace(/^plain uphill/, "uphill")}`
            : capeTurn
              ? "no reaction in a cape's turn"
              : predictions.some(({ S }) => LOOSE(S, measured) || LOOSE(S - LAUNCH_DECAY, measured))
                ? "loose only"
                : "none";
      bump(`class | ${cls}`);
      // A census of the crouch misreadings (9 Dec 2026): which way the reading went, the victim's state the frame before and now.
      if (cls.startsWith("crouch misread")) bump(`crouch misread, by reading and states | read ${crouched ? "crouched" : "not"} | was st${was.actionStateId} -> st${now.actionStateId} | freeze ${(() => { const full = Math.trunc(Math.trunc(damage) / 3 + 3); const two = Math.trunc(full * 2 / 3); return now.hitlagRemaining === full ? "full" : now.hitlagRemaining === two ? "two thirds" : "neither"; })()}`);
      const by = direct ?? combined ?? other;
      if (by && (cls === "slide" || cls === "uphill slide" || cls === "bounce" || cls === "jab reset")) bump(`${cls} by the hitbox's angle | ${by.angle}`);
      if (cls === "none" || cls === "loose only") bump(`not reproduced, by attacker | ${attackerName}`);
      // Section 2c's reading of the clusters: no crouch cut, no decay, the move's closest hitbox.
      const uncut = predictions.map((p) => p.S / cut).reduce((best, x) => (Math.abs(x - measured) < Math.abs(best - measured) ? x : best));
      const r2c = measured / uncut;
      if (r2c >= 0.12 && r2c < 0.22) bump(`2c's reading (no crouch cut), ratio 0.12-0.22 | ${cls}`);
      if (r2c >= 0.75 && r2c < 0.85) bump(`2c's reading (no crouch cut), ratio 0.75-0.85 | ${cls}`);
      if (Math.hypot(...Od) > 0.3 && tFree != null && tFree >= 5 && tFree <= 14) {
        const replaceFits = variants.some((v) => order.includes(v.label) && fits(v));
        const combineFits = variants.some((v) => order.includes(v.label) && combines(v));
        if (replaceFits !== combineFits) bump(`only one fits, by frames outside hitlag since the last hit | ${String(tFree).padStart(2)} | ${replaceFits ? "replace" : "combine"}`);
      }
      if (Math.hypot(...Od) > 0.3) {
        const which = cls === "plain" ? "plain" : cls.startsWith("combine") ? "combine" : "other";
        const band = (t) => (t == null ? "never hit" : t < XFC_COMBINE_AFTER ? `under ${XFC_COMBINE_AFTER}` : `${XFC_COMBINE_AFTER}+`);
        bump(`old knockback over 0.3 | counting every frame | ${band(tAll)} | ${which}`);
        bump(`old knockback over 0.3 | outside hitlag only  | ${band(tFree)} | ${which}`);
        if (tFree != null && tFree >= 6 && tFree <= 14) bump(`old knockback over 0.3 | outside hitlag, exactly | ${String(tFree).padStart(2)} | ${which}`);
        if (tAll != null && tAll >= 8 && tAll <= 18) bump(`old knockback over 0.3 | every frame, exactly    | ${String(tAll).padStart(2)} | ${which}`);
      }
      if (cls !== "plain") {
        const closest = predictions.reduce((best, p) => (Math.abs(p.S - measured) < Math.abs(best.S - measured) ? p : best));
        const ratio = measured / closest.S;
        const bin = ratio < 0.12 ? "under 0.12" : ratio < 0.22 ? "0.12-0.22" : ratio < 0.3 ? "0.22-0.30" : ratio < 0.4 ? "0.30-0.40" : ratio < 0.75 ? "0.40-0.75" : ratio < 0.85 ? "0.75-0.85" : ratio < 0.97 ? "0.85-0.97" : ratio < 1.03 ? "0.97-1.03" : "over 1.03";
        const r = ratios.get(bin) ?? new Map();
        r.set(cls, (r.get(cls) ?? 0) + 1);
        ratios.set(bin, r);
        const line = `${label} f${k} P${v} ${victimName} +${damage.toFixed(2)} by P${truth} ${attackerName} st${state}${charge > 1 ? ` charged x${charge.toFixed(4)}` : ""}: recorded (${R.map((x) => x.toFixed(4)).join(", ")}) old (${Od.map((x) => x.toFixed(4)).join(", ")}), predicted ${predictions.map((p) => `${p.S.toFixed(4)}@${p.box.angle}`).join(" ")}; since hit ${tAll ?? "-"} / ${tFree ?? "-"}; victim st${was.actionStateId}->${now.actionStateId}${crouched ? " crouched" : ""}${victimCharging || victimChargingGame ? " charging" : ""}`;
        if (LIST === cls || LIST === bin) listed.push(line);
        if (cls === "none" || cls === "loose only")
          misses.push({ label, frame: k, victim: v, victimName, damage, truth, attackerName, state, charge, recorded: R, old: Od, predictions: predictions.map((p) => ({ speed: p.S, angle: p.box.angle, kb: p.S / KNOCKBACK_TO_SPEED, damage: p.box.damage, bkb: p.box.baseKnockback, kbg: p.box.knockbackGrowth, wsk: p.box.weightSetKnockback ?? 0 })), sinceHit: tAll, sinceHitOutsideHitlag: tFree, victimBefore: was.actionStateId, victimAfter: now.actionStateId, crouched, victimCharging, victimChargingGame, ratio, cls });
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; ${readable} labelled hits where the victim froze and the record's attacker's move predicts a launch`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(78)} ${String(n).padStart(7)}`);
console.log(`the misses by measured / predicted (closest hitbox), and which mechanism reproduces each`);
for (const bin of ["under 0.12", "0.12-0.22", "0.22-0.30", "0.30-0.40", "0.40-0.75", "0.75-0.85", "0.85-0.97", "0.97-1.03", "over 1.03"]) {
  const r = ratios.get(bin);
  if (r) console.log(`  ${bin.padEnd(11)} ${[...r].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ")}`);
}
for (const line of listed.slice(0, 40)) console.log("  " + line);
if (listed.length > 40) console.log(`  ... and ${listed.length - 40} more`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(misses));
