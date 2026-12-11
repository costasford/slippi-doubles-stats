// The game's common fighter constants, read first-hand off the disc.
//
// Every mechanic this project models has needed a constant the decompilation does not
// contain. It reconstructs the executable and ships no game data at all, so
// ftCommonData's field NAMES are in `src/melee/ft/types.h` and its values are not
// anywhere in the repository -- which is why the electric hitlag multiplier was
// measured over 7,685 hits (1.5) and the halving on a grabbed victim over the corpus
// (0.5), rather than looked up.
//
// They are on the disc. `PlCo.dat` holds one root, `ftLoadCommonData`, and fighter.c
// says what it is: `p_ftCommonData = pData[0]`, so the root is a pointer array whose
// first entry is the structure. From there every field is at the offset types.h gives
// it, and this prints the ones the project has a use for.
//
// The read checks itself. `+128` and `+1A4` are the two constants this project already
// knew from replays, so if they come out at 0.5 and 1.5 the offset arithmetic is right
// and the rest of the numbers can be trusted. If they do not, nothing below means
// anything, and the script says so rather than printing a table that looks fine.
//
// Usage: node scripts/read-ftcommondata.mjs <disc image>
import fs from "node:fs";

const iso = process.argv[2];
if (!iso) {
  console.error("usage: node scripts/read-ftcommondata.mjs <disc image>");
  process.exit(1);
}

const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

// The file system table, as scripts/build-framedata-disc.mjs reads it: its offset is at
// 0x424 and its size at 0x428, twelve-byte entries then a string table.
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const entryCount = fst.readUInt32BE(8);
const stringTable = entryCount * 12;
const nameAt = (nameOffset) => {
  let end = stringTable + nameOffset;
  while (end < fst.length && fst[end] !== 0) end++;
  return fst.subarray(stringTable + nameOffset, end).toString("latin1");
};
let entry = null;
for (let i = 1; i < entryCount; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  const nameOffset = (fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3];
  if (nameAt(nameOffset) === "PlCo.dat") entry = { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) };
}
const discId = header.subarray(0, 6).toString("latin1");
if (!entry) {
  console.error(`${iso} (${discId}) has no PlCo.dat`);
  process.exit(1);
}

// The HSD archive, again as extract-hitboxes.mjs reads one.
const DATA = 0x20;
const data = read(entry.offset, entry.size);
const dataSize = data.readUInt32BE(0x04);
const relocCount = data.readUInt32BE(0x08);
const rootCount = data.readUInt32BE(0x0c);
const relocStart = DATA + dataSize;
const rootStart = relocStart + relocCount * 4;
if (rootCount !== 1) console.log(`note: PlCo.dat has ${rootCount} roots, expected 1`);
const rootOffset = data.readUInt32BE(rootStart);
const commonOffset = data.readUInt32BE(DATA + rootOffset);
const f32 = (offset) => data.readFloatBE(DATA + commonOffset + offset);
const u32 = (offset) => data.readUInt32BE(DATA + commonOffset + offset);
const i32 = (offset) => data.readInt32BE(DATA + commonOffset + offset);

console.log(`${discId}, PlCo.dat ${entry.size} bytes: ftLoadCommonData @0x${rootOffset.toString(16)}, ftCommonData @0x${commonOffset.toString(16)}\n`);

const CHECKS = [
  [0x128, 0.5, "halving on a grabbed victim", "measured over the corpus"],
  [0x1a4, 1.5, "electric hitlag multiplier", "measured over 7,685 hits"],
];
let ok = true;
console.log("self-check, against the two this project already knew from replays");
for (const [offset, expected, what, how] of CHECKS) {
  const got = f32(offset);
  const good = Math.abs(got - expected) < 1e-5;
  if (!good) ok = false;
  console.log(`  +${offset.toString(16).toUpperCase().padEnd(4)} ${what.padEnd(30)} ${got.toFixed(6)}   expected ${expected} (${how})   ${good ? "ok" : "MISMATCH"}`);
}
if (!ok) {
  console.error("\nThe self-check failed, so the offsets are being read against the wrong base and");
  console.error("nothing else this would print means anything. Not printing it.");
  process.exit(1);
}

const FIELDS = [
  ["hitlag", 0x198, "f", "damage coefficient -- ftCommon_CalcHitlag's x198"],
  ["hitlag", 0x19c, "f", "constant term -- x19C"],
  ["hitlag", 0x1a0, "f", "a crouching victim's multiplier -- x1A0"],
  ["hitlag", 0x1a4, "f", "an electric hit's multiplier on the victim -- x1A4"],
  ["the Sakurai angle", 0x144, "rad", "the airborne angle -- x144_radians"],
  ["the Sakurai angle", 0x148, "f", "the grounded ramp's maximum, in degrees -- x148"],
  ["the Sakurai angle", 0x14c, "f", "the knockback a grounded victim needs before the angle leaves 0 -- x14C"],
  ["the Sakurai angle", 0x150, "f", "the knockback the ramp reaches its maximum at -- x150"],
  ["knockback", 0x164, "f", "max_grounded_kb_on_landing, the cap on a landing victim's grounded knockback"],
  ["knockback", 0x154, "f", "the scale ftCo_ScaleBy154 applies"],
  ["knockback", 0x128, "f", "the damage a hit on a grabbed victim deals to everyone but their holder"],
  ["knockback", 0x124, "f", "kb_squat_mul, a victim in Squat or SquatWait when hit -- ftCo_Damage_CalcKnockback"],
  ["knockback", 0x7c4, "f", "kb_smashcharge_mul, a victim charging a smash when hit -- the same"],
  ["knockback", 0x104, "f", "kb_min, the floor knockback is raised to once armour is taken off -- the same"],
  ["the meteor flag", 0x7e8, "u", "unk_kb_angle_min -- ftColl_8007AC68's lower bound"],
  ["the meteor flag", 0x7ec, "u", "unk_kb_angle_max -- its upper bound"],
  ["the holder transfer", 0x3c0, "i", "a held fighter hit for less than this in one frame can take their holder's slot-1 hitbox too -- inlineB1"],
  ["the holder transfer", 0x140, "f", "knockback over a fighter's own armour that counts as launched -- inlineB0"],
  ["the magnifying glass", 0x7ac, "i", "frames in the glass per point of damage -- fighter.c's dmg.x1910 counter"],
  ["the magnifying glass", 0x7b0, "i", "the percent at or above which the glass stops charging"],
  ["the magnifying glass", 0x7b4, "i", "the damage each charge deals"],
  ["the crouch", 0x90, "f", "a stick's y below minus this enters a crouch -- ftCo_Squat_CheckInput's x90"],
  ["the crouch", 0x94, "f", "a stick's y above minus this stands up from one -- ftCo_SquatRv_CheckInput's x94"],
  ["the tap jump", 0xc, "f", "vertical_stick_smash_deadzone: the stick's y timer restarts at 0 on the frame y crosses this either way -- fighter.c's input update"],
  ["the tap jump", 0x70, "f", "tap_jump_threshold: a stick's y at or above this jumps -- ftCo_Jump_GetInput"],
  ["the tap jump", 0x74, "i", "tap_jump_window: ... where the stick's y timer (active_timer.lstick.y) is under this"],
  ["the tap jump", 0x80, "f", "relaxed_tap_jump_threshold: the lower bar some ground states ask -- fn_800CAF78"],
  ["the hitstun jump buffer", 0x1d0, "f", "a jump read in hitstun with this many frames or fewer of it left is pressed again as X|Y once it ends -- ftCo_Damage_IASA's x1D0, doIasa's x14"],
  // OUTSTANDING.md 2c, "What the game does to a launch after the formula".
  ["the launch after the formula", 0xfc, "i", "frames since the last hit, outside hitlag, below which a launch replaces the old one rather than combining -- ftCo_Damage_CalcVel's xFC"],
  ["the launch after the formula", 0x158, "f", "knockback x x154 from which the damage level is 1 -- ftCo_8008DCE0's x158"],
  ["the launch after the formula", 0x15c, "f", "... level 2 -- x15C"],
  ["the launch after the formula", 0x160, "f", "... level 3, tumble: below it a grounded launch into the floor slides along it -- x160"],
  ["the launch after the formula", 0x1e8, "rad", "how far into the floor a tumble launch points before it bounces -- x1E8"],
  ["the launch after the formula", 0x1ec, "f", "the bounce's share of the launch's y, reflected -- x1EC"],
  ["the launch after the formula", 0x190, "f", "the knockback of an airborne victim ftCo_Damage_CheckAirMotion holds for -- x190"],
  ["the launch after the formula", 0x204, "f", "an airborne launch's loss a frame -- fighter.c's x204_knockbackFrameDecay"],
  ["the launch after the formula", 0x200, "f", "the scale on a sliding victim's ground_friction, its loss a frame -- fighter.c's x200"],
  ["the launch after the formula", 0x428, "i", "a fighter lying down hit for less than this on a frame is jab-reset, the tumble branch forced -- ftCo_DownDamage.c's x428"],
  ["the launch after the formula", 0x1c8, "f", "a thrown fighter's own hitbox goes off once their knockback is below this -- ftCo_Damage.c's x1C8"],
  ["the launch after the formula", 0x718, "f", "kb_ice_mul, a victim frozen in ice -- ftCo_Damage_CalcKnockback"],
  ["the launch after the formula", 0x6f0, "f", "metal_armor, added to a metal fighter's armour -- the same"],
  // A hit with the cape element (HitElement_Cape, lb/forward.h) turns its victim around and, unless the move's kind is
  // 9-11, launches them at a fixed speed along the hitbox's angle instead of the formula's (ftCo_8008EC90 ->
  // ftCo_800C3538 -> ftCo_800C3598, ftCo_Damage.c, ftCo_DamageSong.c and ftCo_0C35.c at 79b13a3).
  ["the cape", 0x64c, "f", "the launch speed of a cape hit on an airborne victim -- ftCo_800C3598's x64C"],
  ["the cape", 0x650, "f", "... on a grounded one, laid along the floor -- x650"],
  ["the cape", 0x648, "i", "the frames a caped victim turns, x2220_b4 set, a hit on them meanwhile making no reaction -- ftCo_0C35.c's x648, ftCo_8008EC90"],
  // A drop through a platform out of Squat (ftCo_Pass.c, ftCo_Squat.c at doldecomp cf1955f): ftCo_80099F9C arms it, the
  // countdown run by Squat's own interrupt, Pass entered at 0 with its own fall.
  // The C-stick's attack checks fire on the frame the stick crosses their threshold, cstick[1] short of it and cstick[0]
  // at or past it (ft/ft_0DF1.c at doldecomp cf1955f).
  ["the C-stick", 0x3c, "f", "dash_smash_stick_threshold: |x| crossing it, a side smash off the C-stick -- ftCo_800DF1C8"],
  ["the C-stick", 0xcc, "f", "y rising past it -- ftCo_800DF2D8"],
  ["the C-stick", 0xd4, "f", "y falling past it -- ftCo_800DF3A8"],
  ["the C-stick", 0xdc, "f", "|x| crossing it, or ... -- ftCo_800DF478"],
  ["the C-stick", 0xe0, "f", "... |y| crossing it -- ftCo_800DF478"],
  ["the platform drop", 0x0c, "f", "vertical_stick_smash_deadzone: the stick's y timer (active_timer.lstick.y) is 0 on the frame it crosses this, either way, from inside, counts up while it stays out, 254 inside -- fighter.c"],
  ["the platform drop", 0x464, "f", "the stick's y at or below whose negative a fighter on a platform drops -- ftCo_80099F1C's x464"],
  ["the platform drop", 0x468, "f", "... within this many frames of the stick's push -- x468, against active_timer.lstick.y"],
  ["the platform drop", 0x46c, "f", "Pass's self_vel.y as it is entered -- ftCo_8009A228's x46C"],
  ["the platform drop", 0x470, "f", "the frames Squat waits between arming the drop and entering Pass -- ftCo_80099F9C's x470"],
];
let group = null;
for (const [g, offset, kind, what] of FIELDS) {
  if (g !== group) {
    console.log(`\n${g}`);
    group = g;
  }
  const value = kind === "u" ? String(u32(offset)) : kind === "i" ? String(i32(offset)) : f32(offset).toFixed(kind === "rad" ? 8 : 6);
  const extra = kind === "rad" ? `  = ${((f32(offset) * 180) / Math.PI).toFixed(4)} deg` : "";
  console.log(`  +${offset.toString(16).toUpperCase().padEnd(4)} ${value.padStart(12)}${extra.padEnd(18)}  ${what}`);
}
console.log("");
console.log("The Sakurai angle's four, put together (ftCo_Damage_CalcAngle): a victim airborne");
console.log(`when hit is launched at ${((f32(0x144) * 180) / Math.PI).toFixed(2)} degrees; a grounded one at 0 below ${f32(0x14c).toFixed(1)} knockback and`);
console.log(`at ${f32(0x148).toFixed(0)} above ${f32(0x150).toFixed(1)}. The ramp between those two is ${(f32(0x150) - f32(0x14c)).toFixed(2)} knockback units wide, which is`);
console.log("why measuring it from replays could only ever see a step.");
