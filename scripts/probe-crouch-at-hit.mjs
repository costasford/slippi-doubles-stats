// The crouch a hit resolves in, read off the inputs of the hit's own frame.
//
// ftCommon_CalcHitlag cuts a victim's freeze to two thirds (ftCommonData x1A0) where their
// motion state is Squat or SquatWait when the hit resolves, and every rule here reads the crouch
// off the frame before -- which is wrong both ways: of victims crouching then, 380 of 2,360 froze
// in full, and 463 crouching in neither frame froze two thirds (scripts/probe-freeze-truncation.mjs).
// The state changes on the hit's frame itself, before the hit resolves, in the fighter's interrupt
// (decomp at 79b13a3, src/melee/ft/kinds/ftCommon):
//
//   - ftCo_Squat_CheckInput enters Squat where input.lstick[0].y < -x90, run from the interrupts
//     of Wait, Walk, RunBrake, Ottotto, the jab and the forward smash (ftCo_800D5FB0's callers),
//     and of the down tilt;
//   - SquatWait's interrupt leaves it for an attack, a grab, a jump, a shield, a dash, or
//     SquatRv, which ftCo_SquatRv_CheckInput enters where input.lstick[0].y > -x94; SquatRv's own
//     interrupt never crouches again.
//
// x90 is 0.6875 and x94 0.625, read off the disc (scripts/read-ftcommondata.mjs, "the crouch").
// And the replay records the very stick those checks read: the pre-frame's Joystick Y (0x1D) is
// fighter offset 0x624 (project-slippi/slippi-ssbm-asm at fcf47f1, Recording/SendGamePreFrame.asm),
// which is input.lstick[0].y (Fighter_input at fp+0x620, src/melee/ft/types.h), collected "right
// before controller inputs are used to figure out the character's next action" (slippi-wiki
// SPEC.md at 71c6a39). The frame cache keeps no pre-frame field, so this reads them out of the
// file, as src/replayFlags.mjs reads the post-frame's flags.
//
// Asked of the one-hit frames scripts/probe-freeze-truncation.mjs asks of -- the record's attacker
// the only other fighter freezing fresh and not hurt, the victim not held or thrown, one exact
// float among the attacker's options equal to the damage -- each victim's freeze set beside trunc
// of that float's freeze, in full and at two thirds, and the stick and buttons on the hit's frame.
//
// Measured over every scoreable replay (9 Oct 2026, 1,174 games, 129,336 one-hit frames whose
// freeze the crouch would shorten):
//
//   - the crouch read off the frame before, as the rules read it, is wrong on 843: 380 said
//     crouched froze in full, 463 said not froze two thirds. The crouch at the hit, read off the hit
//     frame's state and inputs (src/knockback.mjs, crouchedAtHit), is wrong on 273: 111 and 162;
//   - the launch follows the freeze: of victims who froze two thirds and whose launch fits the
//     matched hitbox one way, 2,213 of 2,214 launched at two thirds; of those who froze in full,
//     every one in SquatRv the frame before launched in full, 138 of 138, and froze in full, 162 of
//     162 -- the knockback's crouch is Squat and SquatWait at the hit, as ftCo_Damage_CalcKnockback
//     has it, not the three states src/knockback.mjs's CROUCH_CANCEL_STATES reads;
//   - of victims not crouching the frame before, all 463 who froze two thirds had the stick below
//     -0.6875 on the hit's frame, and none of the 107,540 with it above did. With it below, Wait,
//     the Walks and RunBrake crouch on nearly every one, landing and the ends of attacks and of
//     hitstun on a few -- those whose interrupt has opened -- and the rest never.
//
// Reads the frame cache and each replay's pre-frame events. Names replays by Slippi's timestamp or
// a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-crouch-at-hit.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getMoveHitboxes, getMoveIasa } from "../src/framedata.mjs";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { launchSpeed, weightOf, crouchedAtHit, LAUNCH_DECAY, SILENT_BELOW_SPEED } from "../src/knockback.mjs";
import { readPreFrames as readPacked, preFrameAt, flagByte, readMiscAndAir } from "../src/replayFlags.mjs";
const miscOf = new Map();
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

const ENTER_BELOW = -0.6875; // -x90
const LAUNCH_TOLERANCE = 0.03; // resolveAttacker's LAUNCH_SPEED_TOLERANCE
const STAND_ABOVE = -0.625; // -x94
const SQUAT = 0x27;
const SQUAT_WAIT = 0x28;
const SQUAT_RV = 0x29;
const STATE_NAMES = { [SQUAT]: "Squat", [SQUAT_WAIT]: "SquatWait", [SQUAT_RV]: "SquatRv" };
// The buttons SquatWait's interrupt can leave on besides the stick: A, B, X, Y, Z, digital L and R,
// and the C-stick's four directions (the processed buttons' bits 21-24), which fire smash attacks.
const EXIT_BUTTONS = 0x0100 | 0x0200 | 0x0400 | 0x0800 | 0x0010 | 0x0040 | 0x0020 | 0x00f00000;
const ANY_TRIGGER = 0x80000000;
const SMASH_MOVE_IDS = [10, 11, 12];
const HELD_OR_THROWN = (s) => (s >= 0xdf && s <= 0xe8) || (s >= 0xef && s <= 0xf2) || (s >= 266 && s <= 304);
const GUARD = (s) => s >= 0xb2 && s <= 0xb6;
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const hitlagFor = (D, electric) => Math.trunc(Math.trunc(D * Math.fround(1 / 3) + 3) * (electric ? 1.5 : 1));

// The built reader's packing, looked up frame by frame as the tallies below read it.
function unpacked(packed) {
  if (!packed) return null;
  return { get: (frame) => [0, 1, 2, 3].map((port) => preFrameAt(packed, "players", port, frame)) };
}

// The reading under test is the one built: src/knockback.mjs's crouchedAtHit.
const confusion = { model: new Map(), before: new Map(), built: new Map() };
// Since 9 Dec 2026 the crouch as built too, post.crouchedAtHit (src/knockback.mjs, attachCrouchAtHit: crouchedAtHit with
// the landing crouch and the platform drop beside it), and with --list each hit it reads wrongly, as "built wrong".
const builtWrong = [];
const tallyConfusion = (which, said, truth) => {
  const key = `said ${said ? "crouched" : "not"} | froze ${truth ? "two thirds" : "in full"}`;
  confusion[which].set(key, (confusion[which].get(key) ?? 0) + 1);
};
const rows = new Map();
const bump = (part, key) => {
  const m = rows.get(part) ?? new Map();
  m.set(key, (m.get(key) ?? 0) + 1);
  rows.set(part, m);
};
const statesOf = new Map();
const noteState = (key, s) => {
  const m = statesOf.get(key) ?? new Map();
  m.set(s, (m.get(s) ?? 0) + 1);
  statesOf.set(key, m);
};
const align = { same: 0, differ: 0 };
const byPreState = new Map();
let games = 0;
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  let pre = null;
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (j) => characters.getCharacterInfo(chars.get(j))?.name;
  const P = (fr, j) => fr?.players?.[j]?.post;
  let counted = false;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = P(F[k], v);
      const was = P(F[k - 1], v);
      if (!now || !was || !fresh(now, was)) continue;
      const sum = hitDamage(now, was);
      if (!(sum > 0.001)) continue;
      if (HELD_OR_THROWN(was.actionStateId) || HELD_OR_THROWN(now.actionStateId)) continue;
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
      const predictions = new Set();
      const matchedBoxes = new Set();
      for (const box of boxes)
        for (const f of factors) {
          const landed = Math.fround(box.damage * f);
          if (Math.abs(landed - sum) > 1e-4) continue;
          predictions.add(hitlagFor(Math.trunc(landed) || 1, box.element === "electric"));
          matchedBoxes.add(box);
        }
      if (predictions.size !== 1) continue;
      const [full] = predictions;
      const twoThirds = Math.trunc(full * (2 / 3));
      if (full === twoThirds) continue; // a freeze the crouch cannot shorten says nothing
      pre ??= unpacked(readPacked(file));
      if (!pre) continue;
      if (!counted) {
        games++;
        counted = true;
      }
      const input = pre.get(F[k]?.frame ?? k)?.[v];
      if (!input) continue;
      if (input.state === was.actionStateId) align.same++;
      else align.differ++;
      const froze = now.hitlagRemaining === full ? "froze in full" : now.hitlagRemaining === twoThirds ? "froze two thirds" : "froze neither";
      const before = was.actionStateId;
      if (froze !== "froze neither") {
        const previousButtons = pre.get((F[k]?.frame ?? k) - 1)?.[v]?.buttons ?? 0;
        tallyConfusion("model", crouchedAtHit(input.state, input.y, input.buttons, previousButtons), froze === "froze two thirds");
        tallyConfusion("before", before === SQUAT || before === SQUAT_WAIT, froze === "froze two thirds");
        tallyConfusion("built", now.crouchedAtHit === true, froze === "froze two thirds");
        // A census (9 Dec 2026): a victim the built crouch reads not crouched, the stick below -0.6875, outside the states
        // that crouch, by allow_interrupt (fp+0x2218 bit 0, the post-frame's first flag byte's 0x80) on the frame before.
        if (!now.crouchedAtHit && input.y < -0.6875 && !(input.state >= 75 && input.state <= 91) && ![0x27, 0x28, 0x0e, 0x0f, 0x10, 0x11, 0x17, 0x2a].includes(input.state)) {
          const iasa = getMoveIasa(name(v), input.state);
          const prior = pre.get((F[k]?.frame ?? k) - 1)?.[v];
          if (LIST && iasa != null && Math.round((was.actionStateCounter ?? 0) + 1 - iasa) === 0) builtWrong.push(`at iasa, ${froze}: ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} st${input.state} counter ${was.actionStateCounter} iasa ${iasa} bit ${was.stateFlags == null ? "?" : flagByte(was.stateFlags, 1) & 0x80 ? 1 : 0} y ${input.y.toFixed(3)} yBefore ${prior?.y?.toFixed(3)} buttons ${input.buttons.toString(16)} before ${(prior?.buttons ?? 0).toString(16)}`);
          bump("stick down outside the crouching states, not in hitstun, by the hit frame's counter less the iasa", `${iasa == null ? "no iasa" : "counter - iasa " + Math.max(-3, Math.min(3, Math.round((was.actionStateCounter ?? 0) + 1 - iasa)))} | ${froze}`);
        }
        if (!now.crouchedAtHit && input.y < -0.6875 && input.state >= 75 && input.state <= 91) {
          const prior = pre.get((F[k]?.frame ?? k) - 1)?.[v];
          if (!miscOf.has(file)) { miscOf.clear(); miscOf.set(file, readMiscAndAir(file)); }
          const ma = miscOf.get(file)?.players?.[F[k - 1]?.frame ?? k - 1]?.[v];
          const hit = was.stateFlags != null && (flagByte(was.stateFlags, 4) & 0x02) !== 0;
          const priorIn = pre.get((F[k]?.frame ?? k) - 1)?.[v];
          if (LIST && ma && !ma[1] && (!hit || ma[0] <= 1)) builtWrong.push(`hitstun ending, ${froze}: ${replayLabel(path.basename(file))} f${k} P${v} st${input.state} left ${ma[0]} bit ${hit ? 1 : 0} y ${input.y.toFixed(3)} buttons ${input.buttons.toString(16)} before ${(priorIn?.buttons ?? 0).toString(16)}`);
          bump("hitstun states, the stick down, read uncrouched: airborne and hitstun left on the frame before", `${ma == null ? "unread" : ma[1] ? "air" : "ground"} | ${!hit ? "out of hitstun" : ma && ma[0] <= 1 ? "left <= 1" : "left > 1"} | ${froze}`);
          bump("hitstun states, the stick down, read uncrouched: by the hitstun bit (x221C_b6) on the frame before and its stick", `st${input.state} | bit ${was.stateFlags == null ? "?" : flagByte(was.stateFlags, 4) & 0x02 ? "set" : "clear"} | stick before ${prior && prior.y < -0.6875 ? "down" : "up"} | ${froze}`);
        }
        if (!now.crouchedAtHit && input.y < -0.6875 && ![0x27, 0x28, 0x0e, 0x0f, 0x10, 0x11, 0x17, 0x2a].includes(input.state)) bump("stick down outside the crouching states, by allow_interrupt on the frame before", `${input.state >= 75 && input.state <= 91 ? "hitstun" : "other"} | bit ${was.stateFlags == null ? "unread" : flagByte(was.stateFlags, 1) & 0x80 ? "set" : "clear"} | ${froze}`);
        if (LIST && (now.crouchedAtHit === true) !== (froze === "froze two thirds")) builtWrong.push(`built wrong, read ${now.crouchedAtHit ? "crouched" : "not"}, ${froze}: ${replayLabel(path.basename(file))} f${k} P${v} was st${before} pre st${input.state} y ${input.y.toFixed(4)} buttons ${input.buttons.toString(16)} before ${previousButtons.toString(16)} -> st${now.actionStateId} counter ${was.actionStateCounter}`);
        // A census, 9 Dec 2026: a victim read crouched whose y fell on the hit frame, as a drop through a platform out of
        // Squat runs before the collisions (2026-10 20261014T153037 f760, a Mario on Yoshi's Story's platform), by the freeze.
        if (crouchedAtHit(input.state, input.y, input.buttons, previousButtons)) bump("read crouched, by whether the victim fell more than 0.3 on the hit frame", `${now.positionY < was.positionY - 0.3 ? "fell" : "stood"} | ${froze}`);
        if (LIST && crouchedAtHit(input.state, input.y, input.buttons, previousButtons) && now.positionY < was.positionY - 0.3) lines.unshift(`fell, read crouched, ${froze}: ${replayLabel(path.basename(file))} f${k} P${v} st${before} pre st${input.state} y ${input.y.toFixed(4)} buttons ${input.buttons.toString(16)} dy ${(now.positionY - was.positionY).toFixed(3)} y0 ${was.positionY.toFixed(2)} -> st${now.actionStateId}`);
      }
      // The launch beside the freeze: ftCo_Damage_CalcKnockback cuts it by kb_squat_mul (0.666667 on
      // the disc) for the same two motion states the freeze is cut for, read at the same moment.
      const sp = now.selfInducedSpeeds;
      const measured = sp ? Math.hypot(sp.attackX ?? 0, sp.attackY ?? 0) : 0;
      if (measured >= SILENT_BELOW_SPEED) {
        const weight = weightOf(name(v));
        const near = (t) => t > 0 && Math.abs(t - measured) <= LAUNCH_TOLERANCE * Math.max(t, measured) + 0.01;
        const fits = (mul) => [...matchedBoxes].some((box) => {
          const raw = launchSpeed(box, box.damage ?? 0, now.percent, weight);
          return raw != null && (near(raw * mul) || near(raw * mul - LAUNCH_DECAY));
        });
        const inFull = fits(1);
        const cut = fits(2 / 3);
        const launch = inFull && cut ? "launch fits both" : inFull ? "launch fits in full" : cut ? "launch fits two thirds" : "launch fits neither";
        const group = before === SQUAT || before === SQUAT_WAIT ? "crouching before" : before === SQUAT_RV ? "in SquatRv before" : "not crouching before";
        bump("the launch, by the freeze", `${group.padEnd(20)} | ${froze.padEnd(16)} | ${launch}`);
      }
      if (before === SQUAT || before === SQUAT_WAIT) {
        const stands = input.y > STAND_ABOVE;
        const previous = pre.get((F[k]?.frame ?? k) - 1)?.[v]?.buttons ?? 0;
        const pressed = input.buttons & ~previous & (EXIT_BUTTONS | ANY_TRIGGER);
        const key = `${STATE_NAMES[before].padEnd(9)} | stick ${stands ? "above -0.625, stands" : "at or below -0.625"} | ${pressed ? "a press" : "no press"} | ${froze}`;
        bump("crouching the frame before (Squat, SquatWait)", key);
        if (LIST && !stands && !pressed && froze === "froze in full") lines.push(`kept crouch, froze in full: ${replayLabel(path.basename(file))} f${k} P${v} ${STATE_NAMES[before]} y ${input.y.toFixed(4)} buttons ${input.buttons.toString(16)} -> st${now.actionStateId}`);
      } else if (before === SQUAT_RV) {
        bump("in SquatRv the frame before", `stick ${input.y < ENTER_BELOW ? "below -0.6875" : "at or above -0.6875"} | ${froze}`);
      } else {
        const enters = input.y < ENTER_BELOW;
        const moved = input.state !== before ? ` | pre-frame state ${input.state}` : "";
        const key = `stick ${enters ? "below -0.6875" : "at or above -0.6875"} | ${froze}`;
        bump("not crouching the frame before", key);
        if (enters) {
          const previous = pre.get((F[k]?.frame ?? k) - 1)?.[v]?.buttons ?? 0;
          const pressed = input.buttons & ~previous & (EXIT_BUTTONS | ANY_TRIGGER);
          const t = byPreState.get(`${input.state}${pressed ? " a press" : ""}`) ?? { twoThirds: 0, full: 0, neither: 0 };
          t[froze === "froze two thirds" ? "twoThirds" : froze === "froze in full" ? "full" : "neither"]++;
          byPreState.set(`${input.state}${pressed ? " a press" : ""}`, t);
        }
        noteState(key, `${before}${input.state !== before ? ">" + input.state : ""}`);
        if (LIST && !enters && froze === "froze two thirds") lines.push(`no crouch input, froze two thirds: ${replayLabel(path.basename(file))} f${k} P${v} st${before} y ${input.y.toFixed(4)} -> st${now.actionStateId}`);
      }
    }
  }
}
for (const [which, label] of [["before", "the crouch read off the frame before (the rules today)"], ["model", "the crouch at the hit, read off the hit frame's state and inputs"], ["built", "the crouch as built, post.crouchedAtHit"]]) {
  console.log(`${label}:`);
  for (const [key, n] of [...confusion[which]].sort()) console.log(`  ${String(n).padStart(7)}  ${key}`);
}
console.log(`${games} games, replays ${FROM}-${LIMIT}; one-hit frames whose freeze the crouch would shorten (the record's attacker the only fighter freezing fresh, one exact float, the victim not held)`);
console.log(`  pre-frame alignment: its action state is the frame before's post state on ${align.same}, not on ${align.differ}`);
for (const [part, m] of rows) {
  console.log(`\n${part}:`);
  for (const [key, n] of [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const states = statesOf.get(key);
    const top = states ? `   states before: ${[...states].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([s, c]) => `${s}:${c}`).join(" ")}` : "";
    console.log(`  ${String(n).padStart(7)}  ${key}${top}`);
  }
}
console.log("\nnot crouching the frame before, the stick below -0.6875 -- by the pre-frame state (the state whose interrupt runs on the hit's frame): two thirds / in full");
for (const [st, t] of [...byPreState].filter(([, t]) => t.twoThirds > 0).sort((a, b) => b[1].twoThirds - a[1].twoThirds)) console.log(`  st${String(st).padEnd(12)} ${String(t.twoThirds).padStart(5)} / ${String(t.full).padStart(5)}`);
for (const line of lines.slice(0, 60)) console.log("  " + line);
for (const line of builtWrong) console.log("  " + line);
