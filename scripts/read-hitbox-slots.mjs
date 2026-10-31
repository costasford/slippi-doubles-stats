// Every command a fighter's subaction scripts run on its hitbox slots, each with the frame it runs on, read off the disc
// into src/data/hitbox-slots.json -- for src/lingeringHitbox.mjs, which runs the slots' bookkeeping frame by frame.
//
// A fighter has four hitbox slots (Fighter.x914, a HitCapsule each), and the script commands that touch them are, by
// their ids in ft/ftaction.c's handler table at doldecomp/melee master 598987c (ftAction_803C06E8, id n its entry n - 10):
//   11 create (ftAction_8007121C): into a slot that is off, or holds another hit group, it switches the slot on, sets
//      x2219_b3 and gives the slot the victim list of another live slot of its group, or an empty one (ftColl_800768A0);
//      into a live slot of the same group it only writes the figures, the victim list kept (what that does through a
//      lingering slot's episode, src/lingeringHitbox.mjs's header). Either way the damage is staled as the command runs
//      (ftColl_8007ABD0: ft_80089228 by the fighter's x2068_attackID). A create with ignore_thrown_fighters set is
//      skipped outright where the fighter's x1064_thrownHitbox has no owner (ftAction_800715EC) -- made only on a
//      fighter being thrown.
//   12 set damage (ftAction_8007162C): ftColl_8007ABD0 on one slot, staled again.
//   13 set size (ftAction_8007169C): one slot's scale, the value x 0.003906.
//   15 remove (ftAction_80071784): ftColl_8007AFC8, one slot off (lbColl_80008428); x2219_b3 untouched. The slot is the
//      word's low 26 bits (lb/types.h's set_throw_flags.hit_idx, which the handler reads).
//   16 clear (ftAction_800717D8): ftColl_8007AFF8, every slot off and x2219_b3 cleared.
//   19 set a script variable (ftAction_80071820): cmd_vars[idx] = value, idx two bits and value 24 (lb/types.h's
//      set_cmd_var). Ness's yo-yo reads cmd_vars[0] (ftnessattackhi4.c, ftnessattacklw4.c).
// A create's fields are scripts/extract-hitboxes.mjs's decoding of the five-word command (spawn_hitbox_0..4), as
// getMoveHitboxes gives a hitbox: damage, angle, growth, base and weight-set knockback, size, bone, offsets, element,
// onlyHitGrabbed, ignoreThrownFighters, hitGrounded, hitAerial -- and the slot (`slot`, the command's id field) and its
// hit group.
//
// Frames. The commands are read through scripts/extract-hitboxes.mjs's own walk (its onCommand hook), which runs a script
// as lbcommand.c and ftAction_80073240 run it -- Command_01 waits n frames, Command_02 waits until frame n, Command_03/04
// go round a loop the number of times it says, 5 and 6 call and return, 7 goes to -- from frame -1, so that a wait of n
// at the top lands on n - 1 and a wait until n on n. That is the convention src/data/framedata-disc.json's windows are
// written in, the windows the resolver reads against the replay's actionStateCounter, and it is the convention here: a
// command at `frame` f has run, on the frame whose counter reads f, before that frame's hits are checked; one at -1 runs
// as the state is entered (Fighter_ChangeMotionState runs the script's first commands itself). Checked three ways (the
// header of the file this writes says how): the windows this stream implies against framedata-disc.json's; the stream
// against the verifier's loop-walking decoder of the residue investigation of 31 Oct 2026
// (.cache/debug/inv3-f5657-verify/script-walk.mjs), which counts from 0; and the counters Ness's hits land on in the
// replays (.cache/debug/b3-linger/convention.mjs).
//
// And, for Ness, three of his special attributes (Fighter.dat_attrs, ftData's second pointer; ftNessAttributes in
// ftNess/types.h at 598987c): +0xAC the yo-yo's charge length, +0xB0 its damage multiplier and +0xB4 its rehit timer,
// the base checked as scripts/read-fighter-attributes.mjs checks it -- co_attrs +0x88 must be his weight in
// src/data/weights.json.
//
// And the state each subaction is played in: the executable's common motion-state table for states 0-340 and the
// decomp's per-fighter tables (src/data/special-states.json) for the rest, through scripts/lib/geometry.mjs's
// animationOf -- the script a state plays, which src/framedata.mjs's getSubactionIndex gives only for moves, and folds
// the angled tilts and smashes into one. Only states whose script touches a slot are listed.
//
// Ness only (31 Oct 2026); keyed by character so it can grow.
//
// Usage: node scripts/read-hitbox-slots.mjs [<disc image>] [--json]   (--json writes src/data/hitbox-slots.json)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractHitboxes } from "./extract-hitboxes.mjs";
import { openDisc, hsdArchive, DEFAULT_DISC } from "./lib/disc.mjs";
import { animationOf } from "./lib/geometry.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const WRITE = args.includes("--json");
const iso = args.find((a) => !a.startsWith("--")) ?? DEFAULT_DISC;
const OUT = path.join(here, "..", "src", "data", "hitbox-slots.json");

const FIGHTERS = [{ name: "Ness", file: "PlNs.dat", externalId: 11, lastState: 376 }];
const CREATE = 11;
const SET_DAMAGE = 12;
const SET_SIZE = 13;
const REMOVE = 15;
const CLEAR = 16;
const SET_VAR = 19;
const SLOT_COMMANDS = new Set([CREATE, SET_DAMAGE, SET_SIZE, REMOVE, CLEAR, SET_VAR]);
// A script that goes round for ever (a Goto back) is walked by extract-hitboxes.mjs up to its own bound; past this
// frame nothing is kept, and a script that reaches it is flagged.
const HORIZON = 600;

const disc = openDisc(iso);
const weights = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "weights.json"), "utf8")).weights;
const discId = disc.read(0, 6).toString("latin1");

function decode(command) {
  const { id, word, frame, hitbox } = command;
  if (id === CREATE) {
    const h = hitbox;
    return {
      frame, op: "create", slot: h.id, group: h.hitGroup, damage: h.damage, angle: h.angle, knockbackGrowth: h.knockbackGrowth,
      baseKnockback: h.baseKnockback, weightSetKnockback: h.weightSetKnockback, size: h.size, bone: h.bone, xOffset: h.xOffset,
      yOffset: h.yOffset, zOffset: h.zOffset, element: h.element, onlyHitGrabbed: h.onlyHitGrabbed,
      ignoreThrownFighters: h.ignoreThrownFighters, hitGrounded: h.hitGrounded, hitAerial: h.hitAerial,
    };
  }
  if (id === SET_DAMAGE) return { frame, op: "damage", slot: (word >>> 23) & 7, damage: word & 0x7fffff };
  if (id === SET_SIZE) return { frame, op: "size", slot: (word >>> 23) & 7, size: (word & 0x7fffff) * 0.003906 };
  if (id === REMOVE) return { frame, op: "remove", slot: word & 0x3ffffff };
  if (id === CLEAR) return { frame, op: "clear" };
  if (id === SET_VAR) return { frame, op: "var", index: (word >>> 24) & 3, value: word & 0xffffff };
  return null;
}

// The windows a stream implies, slot by slot, as extract-hitboxes.mjs closes them: a create opens one, and the next
// create into the slot, a damage change, a remove or a clear closes it the frame before; open at the end, it is open.
function windowsOf(commands) {
  const out = [];
  const live = new Map();
  const close = (slot, end) => {
    const open = live.get(slot);
    if (!open) return;
    live.delete(slot);
    if (end != null && end < open.start) return;
    out.push({ start: Math.max(0, open.start), end, damage: open.damage });
  };
  for (const c of commands) {
    if (c.op === "create") {
      close(c.slot, c.frame - 1);
      live.set(c.slot, { start: c.frame, damage: c.damage });
    } else if (c.op === "damage" && live.has(c.slot) && live.get(c.slot).damage !== c.damage) {
      close(c.slot, c.frame - 1);
      live.set(c.slot, { start: c.frame, damage: c.damage });
    } else if (c.op === "remove") close(c.slot, c.frame - 1);
    else if (c.op === "clear") for (const slot of [...live.keys()]) close(slot, c.frame - 1);
  }
  for (const slot of [...live.keys()]) close(slot, null);
  return out;
}
const windowKey = (w) => `${w.start}-${w.end}:${w.damage}`;

const result = { characters: {} };
const checks = [];
for (const fighter of FIGHTERS) {
  const data = disc.readFile(fighter.file);
  const commandsBy = new Map();
  const parsed = extractHitboxes(data, {
    onCommand(index, command) {
      if (!SLOT_COMMANDS.has(command.id) || command.frame > HORIZON) return;
      if (!commandsBy.has(index)) commandsBy.set(index, []);
      commandsBy.get(index).push(decode(command));
    },
  });
  // Ness's special attributes, the base checked by his weight.
  const archive = hsdArchive(data);
  const ftData = archive.root((name) => name.startsWith("ftData")).offset;
  const coAttrs = archive.u32(ftData);
  const extAttrs = archive.u32(ftData + 4);
  const weight = archive.f32(coAttrs + 0x88);
  if (Math.abs(weight - weights[fighter.name]) > 1e-4) throw new Error(`${fighter.file}: co_attrs +0x88 reads ${weight}, not ${fighter.name}'s weight ${weights[fighter.name]}`);
  const attributes = {
    yoyoChargeDuration: archive.f32(extAttrs + 0xac),
    yoyoDamageMul: archive.f32(extAttrs + 0xb0),
    yoyoRehitRate: archive.f32(extAttrs + 0xb4),
  };
  const subactions = {};
  for (const [index, commands] of [...commandsBy.entries()].sort((a, b) => a[0] - b[0])) {
    if (!commands.some((c) => c.op !== "var")) {
      // A script that only sets variables keeps them where they set cmd_vars[0], which the yo-yo reads.
      if (!commands.some((c) => c.index === 0)) continue;
    }
    const script = parsed.scripts.get(index);
    const name = (parsed.names.get(index) ?? "").replace(/^Ply\w+?5K_Share_ACTION_|_figatree$/g, "");
    subactions[index] = { name, end: script?.frames ?? null, loopsBackAt: script?.loopsBackAt ?? null, truncated: !!script?.truncated || commands.some((c) => c.frame >= HORIZON), commands };
  }
  // The states that play them.
  const states = {};
  for (let state = 0; state <= fighter.lastState; state++) {
    let sub = null;
    try {
      sub = animationOf(fighter.externalId, state, disc);
    } catch {
      sub = null;
    }
    if (sub != null && subactions[sub]) states[state] = sub;
  }
  result.characters[fighter.name] = { file: fighter.file, attributes, states, subactions };

  // Check 1: the windows the stream implies, against framedata-disc.json's.
  const tables = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "framedata-disc.json"), "utf8")).characters[fighter.name];
  let same = 0;
  const differ = [];
  for (const [index, entry] of Object.entries(subactions)) {
    const mine = windowsOf(entry.commands).map(windowKey).sort();
    const theirs = (tables[index]?.hitboxes ?? []).flatMap((h) => (h.windows ?? []).map(windowKey)).sort();
    if (!entry.commands.some((c) => c.op === "create") && !theirs.length) continue;
    if (JSON.stringify(mine) === JSON.stringify(theirs)) same++;
    else differ.push(`${index} ${entry.name}: here ${mine.join(" ")} | framedata-disc ${theirs.join(" ")}`);
  }
  checks.push(`${fighter.name}: the windows of ${same} of ${same + differ.length} subactions with a create match framedata-disc.json's`);
  for (const d of differ) checks.push(`  differ ${d}`);
}

const header = {
  source: `Read off the disc (${discId}, v1.02, the user's own dump) by scripts/read-hitbox-slots.mjs, through scripts/extract-hitboxes.mjs's walk of each subaction script: every command that touches a hitbox slot -- 11 create, 12 set damage, 13 set size, 15 remove, 16 clear, 19 set a script variable (ft/ftaction.c's handler table at doldecomp/melee master 598987cf347c125c7416517af18bf5c1dc3f15a1) -- in the order the script runs them, loops, subroutines and gotos walked.`,
  read: new Date().toISOString().slice(0, 10),
  convention: "`frame` is the frame the command runs on as src/data/framedata-disc.json counts its windows, the replay's actionStateCounter: a command at f has run, on the frame whose counter reads f, before that frame's hits are checked; -1 runs as the state is entered. A create's fields are scripts/extract-hitboxes.mjs's; `slot` is the command's hitbox id, `group` its hit group.",
  note: "`states` maps each state whose script touches a slot to its subaction (the executable's motion-state tables, scripts/lib/geometry.mjs's animationOf). `attributes` are Ness's ext_attr +0xAC, +0xB0 and +0xB4 (ftNessAttributes, ftNess/types.h at the same commit), the base checked by his weight at co_attrs +0x88. `end` is the frame the walk stopped on, `loopsBackAt` the frame a goto took it back from, if one did.",
};

// Written by hand, a command a line, so that the file reads as the script does.
function serialise(out) {
  const lines = ["{"];
  for (const [key, value] of Object.entries(header)) lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(value)},`);
  lines.push('  "characters": {');
  const chars = Object.entries(out.characters);
  chars.forEach(([name, entry], ci) => {
    lines.push(`    ${JSON.stringify(name)}: {`);
    lines.push(`      "file": ${JSON.stringify(entry.file)},`);
    lines.push(`      "attributes": ${JSON.stringify(entry.attributes)},`);
    lines.push(`      "states": ${JSON.stringify(entry.states)},`);
    lines.push('      "subactions": {');
    const subs = Object.entries(entry.subactions);
    subs.forEach(([index, sub], si) => {
      lines.push(`        ${JSON.stringify(index)}: {"name": ${JSON.stringify(sub.name)}, "end": ${JSON.stringify(sub.end)}, "loopsBackAt": ${JSON.stringify(sub.loopsBackAt)}, "truncated": ${sub.truncated}, "commands": [`);
      sub.commands.forEach((c, k) => lines.push(`          ${JSON.stringify(c)}${k < sub.commands.length - 1 ? "," : ""}`));
      lines.push(`        ]}${si < subs.length - 1 ? "," : ""}`);
    });
    lines.push("      }");
    lines.push(`    }${ci < chars.length - 1 ? "," : ""}`);
  });
  lines.push("  }");
  lines.push("}");
  return lines.join("\n") + "\n";
}

for (const line of checks) console.log(line);
for (const [name, entry] of Object.entries(result.characters)) {
  console.log(`${name}: ${Object.keys(entry.subactions).length} subactions touch a slot, played in ${Object.keys(entry.states).length} states; attributes ${JSON.stringify(entry.attributes)}`);
  for (const [index, sub] of Object.entries(entry.subactions)) {
    if (sub.loopsBackAt != null || sub.truncated) console.log(`  ${index} ${sub.name}: loops back at ${sub.loopsBackAt}${sub.truncated ? ", truncated" : ""}`);
  }
}
if (WRITE) {
  fs.writeFileSync(OUT, serialise(result), "utf8");
  console.log(`written to ${path.relative(process.cwd(), OUT)}`);
} else if (args.includes("--print")) {
  for (const [name, entry] of Object.entries(result.characters))
    for (const [index, sub] of Object.entries(entry.subactions)) console.log(`${name} ${index} ${sub.name}: ${sub.commands.map((c) => `f${c.frame} ${c.op}${c.slot != null ? " " + c.slot : ""}${c.op === "create" ? ` g${c.group} ${c.damage}${c.ignoreThrownFighters ? " thrown-only" : ""}` : c.op === "var" ? ` [${c.index}]=${c.value}` : c.op === "damage" ? ` ${c.damage}` : ""}`).join("; ")}`);
}
