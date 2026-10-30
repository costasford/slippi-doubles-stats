// Where a fighter's hitboxes and hurtboxes are on a frame, posed off the disc, and how close a hitbox comes to them.
//
// This is a probe's library: no rule in src/ reads it. It answers the question the reach table can only bound -- did
// that hitbox, on that frame, meet that fighter's body -- by doing what the game does to put a fighter's bones
// somewhere: the costume's joints at rest, an animation's keyframes laid over them, a blend from the pose before, the
// whole turned and scaled at the fighter's position; then the hitboxes on their bones, the hurtbox capsules on theirs,
// and the capsule test between them.
//
// Read off the disc (the user's dump, scripts/lib/disc.mjs):
//   - Pl<xx>Nr.dat, the costume: its joint tree (the root named *_Share_joint), each joint's flags, rest rotation, scale
//     and translation (HSD_Joint: +4 flags, +8 child, +C next, +14 rotation, +20 scale, +2C translation).
//   - PlCo.dat, ftLoadCommonData: +0x10 the parts tables (per fighter kind: the part a common part id names, and how many
//     parts there are), +0x14 the parts a fighter inserts at runtime (the Links' and Kirby's), which hold no costume joint.
//   - Pl<xx>.dat, ftData: +0x0 the common attributes (model scaling at +0x8C), +0xC the animation table (24 bytes an
//     entry: name, offset and size in Pl<xx>AJ.dat, subaction script, flags), +0x10 two bytes an animation (the first its
//     default blend length), +0x30 the hurtboxes (a count, then 40 bytes each: part, height, grabbable, two ends, radius).
//   - Pl<xx>AJ.dat, the animations: each an HSD archive whose root is a figatree -- its type, flags, length in frames,
//     a track count per part (to -1) and the tracks (12 bytes: byte length, start frame, kind, two number formats, data).
//   - the executable's common motion-state table, ftData_MotionStateList, at 0x803C2800 by the decomp's
//     config/GALE01/symbols.txt (0x2AA0 bytes, 341 states of 0x20, each opening with the animation it plays).
//   - src/data/framedata-disc.json (this project's reading of the subaction scripts) for the hitboxes and their frames,
//     and src/data/special-states.json (the decomp's per-fighter motion tables, at its own commit) for the animation a
//     fighter's own state plays.
//
// Built on doldecomp/melee master 598987c (read 29-30 Oct 2026; working copy in .cache/debug/rch-geometry-decomp, and
// quatlib.c, lbcollision.c and libs/dolphin's mtx.c read through gh api at the same commit) for what the game does with
// those bytes, the functions named where each step is written: the keyframe interpreter (HAL's sysdolphin library as the
// decomp reconstructs it: fobj.c, HSD_FObjInterpretAnim and its loaders; spline.c, splGetHelmite), the joint matrix
// (jobj.c, HSD_JObjMakeMatrix; mtx.c, HSD_MtxSRT and HSD_MtxSRTQuat; the Dolphin SDK's PSMTXQuat, as the decomp's
// libs/dolphin reconstructs it), the blend (lb_00B0.c, lb_8000C490; quatlib.c, EulerToQuat and QuatSlerp; ft/ftanim.c,
// ftAnim_8006E9B4 and ftAnim_8006FE9C), the parts (ft/ftparts.c, ftParts_SetupParts; ft/ftanim.c, ftAnim_8006F4C8 and
// ftAnim_8006FA58; lb/lbanim.c, lbAnim_8001E6D8), the root (ft/fighter.c, Fighter_ChangeMotionState and
// Fighter_UpdateModelScale), the hitbox (ft/ftaction.c, ftAction_8007121C; ft/ftcoll.c, ftColl_8007AD18), the hurt states
// (ftaction.c's commands 26-28; ft/ftcoll.c, ftColl_8007B62C, ftColl_8007B0C0, ftColl_8007B128) and the capsule test
// (ft/ftcoll.c, ftColl_80078C70; lb/lbcollision.c, lbColl_8000805C, lbColl_80006E58 and lbColl_80005EBC); the layouts by
// the decomp's structs (HSD_Joint in jobj.h, ftData and the commands' bitfields in ft/types.h and lb/types.h) and the
// executable's addresses by its symbol map. It is this project's own code written from that reading, not a copy of it:
// the keyframe stream is compiled once to the segments the game's reading passes through, not run as its state machine;
// a matrix is built from its algebra (the rotation times the scale, the parent's scale undone), not the game's unrolled
// forms; the spline is the Hermite basis in double; the capsule test is written over vectors. The decomp has no licence
// (CLAUDE.md, "Data sources"); README.md, "Sources and acknowledgements", names it among what this project drew on.
//
// How far to trust it. It was first written as a scratch reader (.cache/debug/rch-geometry-lib.mjs, 29 Oct 2026) and
// measured over lastHitBy truth (OUTSTANDING.md 2e, "A geometry reader, built in scratch and validated"): certain clean
// connects overlap on 842 of 869 (Marth's forward and back aerials), 66 of 68 (Falco's forward tilt) and 116 of 121
// (Ganondorf's down smash); near misses overlap on 5 of 4,592, 1 of 318 and 1 of 691; phantom hits land within +-0.034
// of contact. This file reproduces that reader except where the game was found to do otherwise (each marked "the
// scratch" below), measured against it on 30 Oct 2026 (.cache/debug/geo-*):
//   - every fighter (the 26 and Nana), every figatree at five frames (35,545 poses): the largest difference in any
//     part's world position 1.4e-4, all of it from the spline rounding below -- given the scratch's own local values,
//     the matrices come out identical (geo-poses.mjs, geo-poses-attrib.mjs); blends to 7.5e-5; all 341 common states'
//     animations off the executable as the scratch's map off the decomp's source has them (geo-states-check.mjs);
//   - its validation populations re-run with the same arguments (geo-validate4.mjs, geo-val4-compare.mjs): every entry
//     matched -- Marth 1,042 connects and 952 near misses under 5, Falco 84 and 82, Ganondorf 187 and 87 -- within
//     2.9e-5 at framedata-disc's hitbox unit, and with this file's, within 8.2e-4, none crossing contact; certain
//     connects overlap here on 846 of 871 (Marth), 66 of 68 and 116 of 121, near misses on 5 of 4,604, 1 of 323 and 1
//     of 699 -- the two more Marth connects that overlap are Fox up-smash victims (the hurt states below), and the extra
//     entries are victims in Peach's float aerials, which the scratch could not pose (animationOf below);
//   - its 21 phantom readings (geo-phantoms.mjs): within 5.0e-6 at the scratch's unit, and moved +0.0001 to +0.0007 by
//     this file's, 18 within +-0.034 either way.
// Restructured in review on 30 Oct 2026 -- the track reading compiled to segments, the slerp's weights and the blend's
// rotation drawn out, the dividers gone -- and measured against the file as it stood before (frozen in
// .cache/debug/geo-before-restructure): identical to the last bit over 60,253,073 samples of every track on the disc and
// 2,600,000 of random streams with stepped keys, slope runs, unknown interpolations and trailing waits
// (geo-equal-tracks.mjs), and over 35,545 poses, 10,144 blend steps, 284,616 hurt-state reads and 200,000 capsule tests
// (geo-equal-poses.mjs). Re-run after it, geo-tracks.mjs, geo-poses.mjs and geo-phantoms.mjs gave their stored figures
// to the digit, the three populations their stored outputs entry for entry, and geo-val4-compare.mjs its stored report.
// The populations' arguments, recovered from their stored outputs against the replay index: geo-validate4.mjs
// D:/Slippi/doubles - 1400 1700 Marth 9 66,67 120; - 0 5362 Falco 20 53,54 320; - 0 5362 Ganondorf 25 64 1000 (all 303).
//
// Not modelled (the list OUTSTANDING.md 2e keeps): a state changing on the hit frame, damage states' procedural
// rotation, a thrown fighter's animation (played off another fighter's parts table), a captured fighter's attachment to
// its grabber, walk mixing, a blend length a state asks for itself rather than ftData's default, foot IK, intangibility
// the script does not set (ledge, respawn), and the parts the Links and Kirby insert at runtime. And from this reading:
// a joint's classical-scale flag is history-dependent in the game (a joint keeps the flag of the last figatree bound to
// it directly); here it is the costume's, or the current figatree's where that has tracks for the part. Every joint on
// the disc is classical at rest and 7,098 of 7,109 figatrees are; the other 11 are Mario's taunt and Yoshi's aerials and
// their landings (census, .cache/debug/geo-census.mjs). Six hitbox commands name their bone by common part id
// (create_hitbox_0's use_common_bone_ids, bit 21, which framedata-disc.json does not carry): the thrown-back scripts
// T<thrower>ThrowB, subaction 263, of Mr. Game & Watch, Luigi, Mario, Mewtwo, Popo and Dr. Mario
// (.cache/debug/geo-commonbone.mjs); their bone 4 is read here as a part index. Three more things the decomp does at a
// state change or an animation step that neither this nor the scratch models, read and not measured: where the state
// before was blending, the part its flags name (x596's low bits) takes the new animation's translation and rotation at
// once (Fighter_ChangeMotionState); a second movement part, common id 0x35, handled as TransN is where the flags carry
// x594_b5; and the item part's translation pulled back by TransN's where x2221_b2 is set (ftAnim_8006E054). The keyframe
// splines are evaluated in double where the game works in single precision: against the scratch, which rounds the
// spline's intermediates to single, 120 of 13,978,757 track samples differ by more than a millionth (of the value, or
// of 1 where it is smaller), the most 5.3e-6, all on spline segments up to 29 frames long at fractional frames
// (.cache/debug/geo-tracks.mjs, geo-tracks-worst.mjs).
import fs from "node:fs";
import { openDisc, hsdArchive } from "./disc.mjs";

const readJson = (relative) => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), "utf8"));
const specialStates = readJson("../../src/data/special-states.json").characters;
const discMoves = readJson("../../src/data/framedata-disc.json").characters;

// The fighters.
//
// By slippi-js's external character id: the name slippi-js gives, the files' two-letter code, the FighterKind that
// indexes PlCo.dat's tables (ft/forward.h), and the names this project's two data files key the fighter by. Nana has no
// external id: a replay names the Ice Climbers, and a probe asks for her as "Nana".
export const FIGHTERS = [
  { id: 0, name: "Captain Falcon", file: "Ca", kind: 0x02 },
  { id: 1, name: "Donkey Kong", file: "Dk", kind: 0x03 },
  { id: 2, name: "Fox", file: "Fx", kind: 0x01 },
  { id: 3, name: "Mr. Game & Watch", file: "Gw", kind: 0x18 },
  { id: 4, name: "Kirby", file: "Kb", kind: 0x04 },
  { id: 5, name: "Bowser", file: "Kp", kind: 0x05 },
  { id: 6, name: "Link", file: "Lk", kind: 0x06 },
  { id: 7, name: "Luigi", file: "Lg", kind: 0x11 },
  { id: 8, name: "Mario", file: "Mr", kind: 0x00 },
  { id: 9, name: "Marth", file: "Ms", kind: 0x12 },
  { id: 10, name: "Mewtwo", file: "Mt", kind: 0x10 },
  { id: 11, name: "Ness", file: "Ns", kind: 0x08 },
  { id: 12, name: "Peach", file: "Pe", kind: 0x09 },
  { id: 13, name: "Pikachu", file: "Pk", kind: 0x0c },
  { id: 14, name: "Ice Climbers", file: "Pp", kind: 0x0a, moves: "Popo" },
  { id: 15, name: "Jigglypuff", file: "Pr", kind: 0x0f },
  { id: 16, name: "Samus", file: "Ss", kind: 0x0d },
  { id: 17, name: "Yoshi", file: "Ys", kind: 0x0e },
  { id: 18, name: "Zelda", file: "Zd", kind: 0x13 },
  { id: 19, name: "Sheik", file: "Sk", kind: 0x07 },
  { id: 20, name: "Falco", file: "Fc", kind: 0x16 },
  { id: 21, name: "Young Link", file: "Cl", kind: 0x14 },
  { id: 22, name: "Dr. Mario", file: "Dr", kind: 0x15 },
  { id: 23, name: "Roy", file: "Fe", kind: 0x1a },
  { id: 24, name: "Pichu", file: "Pc", kind: 0x17 },
  { id: 25, name: "Ganondorf", file: "Gn", kind: 0x19 },
  { id: null, name: "Nana", file: "Nn", kind: 0x0b, states: "Ice Climbers" },
].map((f) => ({ ...f, moves: f.moves ?? f.name, states: f.states ?? f.name }));

/** The fighter a slippi-js character id names, or "Nana". */
export function fighterOf(fighter) {
  const found = typeof fighter === "string" ? FIGHTERS.find((f) => f.name === fighter) : FIGHTERS.find((f) => f.id === fighter);
  if (!found) throw new Error(`no fighter ${fighter}`);
  return found;
}

// What every fighter shares: PlCo.dat's parts tables, and the common motion states off the executable.

const COMMON_STATE_TABLE = 0x803c2800;
const COMMON_STATE_SIZE = 0x20;
const COMMON_STATES = 341;
const shared = new Map();

function sharedTables(disc) {
  let tables = shared.get(disc.file);
  if (tables) return tables;
  const common = hsdArchive(disc.readFile("PlCo.dat"));
  const loadData = common.root("ftLoadCommonData").offset;
  const executable = disc.executable();
  const commonAnimations = new Int32Array(COMMON_STATES);
  for (let state = 0; state < COMMON_STATES; state++) commonAnimations[state] = executable.s32(COMMON_STATE_TABLE + state * COMMON_STATE_SIZE);
  tables = { common, partsTables: common.u32(loadData + 0x10), insertedParts: common.u32(loadData + 0x14), commonAnimations };
  shared.set(disc.file, tables);
  return tables;
}

// A fighter's model.

const INSTANCE_JOINT = 0x1000; // JOBJ_INSTANCE: its children are another tree's, not walked
const CLASSICAL_SCALE = 0x8; // JOBJ_CLASSICAL_SCALE
const TRANS_N = 1; // FtPart_TransN, the common part id whose animated translation becomes movement
const TRANS_N2 = 0x35; // the other part ftAnim_8006FE9C copies rather than blends
const models = new Map();

/** A fighter's skeleton, parts, animations and hurtboxes, read off the disc once. */
export function fighterModel(fighter, disc = openDisc()) {
  const who = fighterOf(fighter);
  const key = `${disc.file}|${who.file}`;
  const known = models.get(key);
  if (known) return known;
  const tables = sharedTables(disc);

  // The costume's joints, depth first, a joint's children before its next sibling.
  const costume = hsdArchive(disc.readFile(`Pl${who.file}Nr.dat`));
  const joints = [];
  const walkJoints = (offset, parent) => {
    for (let at = offset; at; at = costume.u32(at + 0x0c)) {
      const joint = { flags: costume.u32(at + 4), rotation: costume.vec3(at + 0x14), scale: costume.vec3(at + 0x20), translation: costume.vec3(at + 0x2c), parent };
      const index = joints.push(joint) - 1;
      const child = costume.u32(at + 8);
      if (child && !(joint.flags & INSTANCE_JOINT)) walkJoints(child, index);
    }
  };
  walkJoints(costume.root((name) => name.endsWith("_Share_joint")).offset, -1);

  // Parts: the costume's joints taken in order, a part the fighter inserts at runtime holding none.
  const { common } = tables;
  const partsTable = common.u32(tables.partsTables + who.kind * 4);
  const partCount = common.u32(partsTable + 8);
  const partOfCommon = (id) => common.u8(common.u32(partsTable + 4) + id);
  const inserted = new Set();
  const insertedTable = common.u32(tables.insertedParts + who.kind * 4);
  if (insertedTable) for (let i = 0; i < common.u32(insertedTable + 4); i++) inserted.add(common.u8(common.u32(insertedTable) + i * 4));
  const jointOfPart = new Int16Array(partCount).fill(-1);
  const partOfJoint = new Int16Array(joints.length);
  let nextJoint = 0;
  for (let part = 0; part < partCount; part++) {
    if (inserted.has(part)) continue;
    jointOfPart[part] = nextJoint;
    partOfJoint[nextJoint++] = part;
  }
  if (nextJoint !== joints.length) throw new Error(`${who.name}: ${nextJoint} parts hold a joint, the costume has ${joints.length}`);
  const parentOfPart = Int16Array.from(jointOfPart, (joint) => (joint < 0 || joints[joint].parent < 0 ? -1 : partOfJoint[joints[joint].parent]));

  // ftData.
  const archive = hsdArchive(disc.readFile(`Pl${who.file}.dat`));
  const ftData = archive.root((name) => name.startsWith("ftData")).offset;
  const table = archive.u32(ftData + 0x0c);
  const animationCount = (archive.u32(ftData + 0x14) - table) / 24;
  const animations = [];
  for (let i = 0; i < animationCount; i++) {
    const entry = table + i * 24;
    animations.push({
      name: archive.isPointer(entry) ? archive.cString(archive.u32(entry)) : null,
      offset: archive.u32(entry + 4),
      size: archive.u32(entry + 8),
      script: archive.isPointer(entry + 0x0c) ? archive.u32(entry + 0x0c) : null,
      flags: archive.u32(entry + 0x10),
    });
  }
  const blendTable = archive.u32(ftData + 0x10);
  const hurtTable = archive.u32(ftData + 0x30);
  const hurtboxes = [];
  for (let i = 0, count = archive.s32(hurtTable), at = archive.u32(hurtTable + 4); i < count; i++, at += 40) {
    hurtboxes.push({ index: i, part: archive.u32(at), height: archive.u32(at + 4), grabbable: archive.u32(at + 8) !== 0, from: archive.vec3(at + 12), to: archive.vec3(at + 24), radius: archive.f32(at + 36) });
  }

  const modelScaling = archive.f32(archive.u32(ftData) + 0x8c);
  const model = {
    fighter: who,
    disc,
    joints,
    partCount,
    jointOfPart,
    parentOfPart,
    partOfCommon,
    transN: partOfCommon(TRANS_N),
    transN2: partOfCommon(TRANS_N2),
    // The part that holds an item: ftData+0x8's struct, byte +0x10. Every animation's reset gives it a scale of one over
    // the model scaling (ftAnim_8006FA58 and ftAnim_8006FB88 call ftCommon_8007F6A4 on it), so a held item, and every
    // hitbox on it, is the same size whoever holds it. It carries each fighter's item swings, Mr. Game & Watch's jabs and
    // Ness's bat; no hurtbox (.cache/debug/geo-x8x10.mjs, geo-x8x10-hitboxes.mjs). Read off the decomp, not measured; the
    // scratch reader left it at its rest scale of 1.
    itemPart: archive.u8(archive.u32(ftData + 8) + 0x10),
    modelScaling,
    animations,
    blendLength: (animation) => archive.u8(blendTable + animation * 2),
    hurtboxes,
    archive,
    figatrees: new Map(),
    hurtEvents: new Map(),
  };
  models.set(key, model);
  return model;
}

/** The animation (submotion) a fighter's action state plays, or null for one that plays none, or that is not read. */
export function animationOf(fighter, actionStateId, disc = openDisc()) {
  const who = fighterOf(fighter);
  if (actionStateId < COMMON_STATES) {
    const animation = sharedTables(disc).commonAnimations[actionStateId];
    return animation >= 0 ? animation : null;
  }
  const own = specialStates[who.states];
  const animation = own?.states?.[String(actionStateId)];
  if (typeof animation === "number") return animation;
  // A fighter's own state that plays a common animation (Peach's float aerials, most of Mr. Game & Watch's normals) is
  // named by that animation, and the fighter's table names its figatrees the same way. Not in the scratch reader.
  const named = own?.commonStates?.[String(actionStateId)];
  if (!named || named === "None") return null;
  const index = fighterModel(who.name, disc).animations.findIndex((a) => a.name?.endsWith(`_ACTION_${named}_figatree`));
  return index >= 0 ? index : null;
}

// Animations: figatrees and their keyframe tracks.
//
// A track is a byte stream of keys grouped in runs. A run opens with a byte holding the keys' interpolation in its low
// four bits and their count, less one, in bits 4-6; where its top bit is set, a varint follows (seven bits a byte, low
// bits first, while the top bit is set) holding the rest of the count above those three bits. Each key then carries a
// value, a slope or both in the track's number formats, and every key but a slope key is followed by a varint, the
// frames to the next key, while bytes remain. The interpolations (fobj.h's HSD_A_OP_*): constant (the start key's value
// until the next key's frame), linear, a spline key whose slope is zero, a spline key with its own slope, a slope key
// that sets the slope at the key after it, and a stepped key (never used by a fighter's figatree: 0 of 7,234,889 keys on
// the disc, .cache/debug/geo-census.mjs).

const OP_CONSTANT = 1;
const OP_LINEAR = 2;
const OP_FLAT_SPLINE = 3;
const OP_SPLINE = 4;
const OP_SLOPE = 5;
const OP_STEP = 6;
const f32 = Math.fround;

/** A fighter's figatree for one animation, or null where the animation has none. */
export function figatreeOf(model, animation) {
  if (model.figatrees.has(animation)) return model.figatrees.get(animation);
  const entry = model.animations[animation];
  let tree = null;
  if (entry?.size) {
    const file = hsdArchive(model.disc.readFileRange(`Pl${model.fighter.file}AJ.dat`, entry.offset, entry.size));
    const [, at] = [...file.roots][0];
    const nodes = [];
    for (let i = file.u32(at + 0x0c); file.s8(i) !== -1; i++) nodes.push(file.s8(i));
    const trackCount = nodes.reduce((sum, count) => sum + count, 0);
    const tracks = [];
    for (let i = 0, t = file.u32(at + 0x10); i < trackCount; i++, t += 12) {
      const length = file.u16(t);
      tracks.push({ length, startFrame: file.u16(t + 2), kind: file.u8(t + 4), valueFormat: file.u8(t + 5), slopeFormat: file.u8(t + 6), bytes: Buffer.from(file.bytes(file.u32(t + 8), length)), keys: null, segments: null });
    }
    tree = { type: file.s32(at), flags: file.u32(at + 4), frames: file.f32(at + 8), nodes, tracks };
  }
  model.figatrees.set(animation, tree);
  return tree;
}

// A number in a track's format: a little-endian float where the format byte is 0, else an integer of the kind its top
// three bits name divided by two to the power of its low five (fobj.c, parseFloat). An unknown kind reads nothing, as 0.
function readNumber(bytes, at, format) {
  if (format === 0) return [bytes.readFloatLE(at), at + 4];
  const divisor = 2 ** (format & 0x1f);
  switch (format & 0xe0) {
    case 0x20: return [f32(bytes.readInt16LE(at) / divisor), at + 2];
    case 0x40: return [f32(bytes.readUInt16LE(at) / divisor), at + 2];
    case 0x60: return [f32(bytes.readInt8(at) / divisor), at + 1];
    case 0x80: return [f32(bytes[at] / divisor), at + 1];
    default: return [0, at];
  }
}

// A varint at `at`: seven bits a byte, low bits first, while a byte's top bit is set. [value, the offset after it].
function readVarint(bytes, at) {
  let value = 0;
  for (let shift = 0; ; shift += 7) {
    const byte = bytes[at++];
    value |= (byte & 0x7f) << shift;
    if (!(byte & 0x80)) return [value, at];
  }
}

// The track's keys, read once: { op, value, slope, wait } each, wait null where the stream ends after the key. A key of
// an interpolation the game does not know ends the list with `stops`: the game reads no further.
function trackKeys(track) {
  if (track.keys) return track.keys;
  const { bytes, length } = track;
  const keys = [];
  let at = 0;
  let op = 0;
  let left = 0; // keys left in the run
  while (at < length) {
    if (left === 0) {
      const head = bytes[at++];
      op = head & 0x0f;
      left = ((head >> 4) & 7) + 1;
      if (head & 0x80) {
        let more;
        [more, at] = readVarint(bytes, at);
        left += more << 3;
      }
    }
    left--;
    if (op < OP_CONSTANT || op > OP_STEP) {
      keys.stops = true;
      break;
    }
    const key = { op, value: 0, slope: 0, wait: null };
    if (op !== OP_SLOPE) [key.value, at] = readNumber(bytes, at, track.valueFormat);
    if (op === OP_SPLINE || op === OP_SLOPE) [key.slope, at] = readNumber(bytes, at, track.slopeFormat);
    if (op !== OP_SLOPE && at < length) [key.wait, at] = readVarint(bytes, at);
    keys.push(key);
  }
  track.keys = keys;
  return keys;
}

/**
 * A track's segments, worked out once from its keys: what the game's reading of the stream passes through, so that a
 * value at any frame is a walk over their lengths and one evaluation (trackValue). The game reads a track as it plays,
 * a key and a wait at a time as time passes them (fobj.c, HSD_FObjInterpretAnim and its loaders); a segment here is what
 * that reading holds between one value key and the next. Each is { by, start, end, startSlope, endSlope, length, gives }:
 *
 *   - it runs from the first key's value to the second's, `length` frames, the first key's wait;
 *   - `by`, its interpolation, is the first key's, or the slope key's where one or more came between the two;
 *   - its slopes shift along as keys are read, each key that brings a slope pushing it in as the end slope and the end
 *     slope before it to the start: a slope key its own, a spline key its own, a flat spline key zero, a constant or
 *     linear key zero -- unless it comes straight after a slope key, when it brings none and the slopes stand as that
 *     key left them;
 *   - a stepped key is not in force when read: it comes in when the next stepped key is read, or the stream ends, and
 *     then the segment runs stepped from the value it then ends on, which it gives once (`gives`).
 *
 * And `end`, what the walk evaluates once time has passed every segment, or null where a key the game does not know
 * stopped the reading: the segment ending at the last value key, as any slope keys after it and any stepped key coming
 * in leave it, taken as `length` frames long -- the last segment's length, or the wait the last key carries with no key
 * after it -- and evaluated at the time into the last segment, past its end (`back`, that segment's length, is the time
 * the walk gives back).
 */
function trackSegments(track) {
  if (track.segments) return track.segments;
  const keys = trackKeys(track);
  const at = { by: 0, start: 0, end: 0, startSlope: 0, endSlope: 0 }; // the segment ending at the last key read
  let lastOp = 0; // the interpolation of the last key read
  let pending = false; // a stepped key read, not yet in force
  let next = 0;
  const shiftSlope = (slope) => {
    at.startSlope = at.endSlope;
    at.endSlope = slope;
  };
  // A pending stepped key comes in: the segment runs as the last key read says, from the value it ends on, and gives
  // that. Undefined where none is pending.
  const stepIn = () => {
    if (!pending) return undefined;
    pending = false;
    at.by = lastOp;
    at.start = at.end;
    return at.start;
  };
  // Reads keys up to and including the next value key: the segment ending there, or null where the keys ran out first.
  const readSegment = () => {
    while (next < keys.length) {
      const key = keys[next++];
      at.by = lastOp;
      lastOp = key.op;
      if (key.op === OP_SLOPE) {
        shiftSlope(key.slope);
        continue;
      }
      let gives;
      if (key.op === OP_STEP) {
        gives = stepIn();
        pending = true;
      } else {
        at.start = at.end;
        if (key.op === OP_SPLINE) shiftSlope(key.slope);
        else if (key.op === OP_FLAT_SPLINE || at.by !== OP_SLOPE) shiftSlope(0);
      }
      at.end = key.value;
      return { ...at, gives };
    }
    return null;
  };

  const segments = [];
  let length = 0; // the last wait read
  let back = 0; // the last segment's length
  if (readSegment()) {
    for (let wait = keys[next - 1].wait; wait !== null; wait = keys[next - 1].wait) {
      length = wait;
      const segment = readSegment();
      if (!segment) break;
      segments.push({ ...segment, length });
      back = length;
    }
  }
  let end = null;
  if (!keys.stops) {
    const gives = stepIn();
    end = { ...at, gives, length, back };
  }
  track.segments = { segments, end };
  return track.segments;
}

// A cubic Hermite segment at `time` frames into it, `length` frames long, between values p0 and p1 leaving at slope d0
// and arriving at d1, both per frame (spline.c, splGetHelmite, which takes the length's reciprocal as a float).
function hermite(time, length, p0, p1, d0, d1) {
  const u = time * f32(1 / length);
  const u2 = u * u;
  return f32(p0 * (1 + u2 * (2 * u - 3)) + p1 * (u2 * (3 - 2 * u)) + time * (d0 * (1 - u) * (1 - u) + d1 * u * (u - 1)));
}

// What a segment gives `time` frames into it (or past its end, at the stream's end): undefined for a stepped segment,
// or one before any key, which give nothing new. A linear segment's slope is the float (end - start) / length.
function segmentValue(segment, time) {
  const { by, start, end, length } = segment;
  switch (by) {
    case OP_CONSTANT:
      return time >= length ? end : start;
    case OP_LINEAR:
      return length === 0 ? end : f32(f32((end - start) / length) * time + start);
    case OP_FLAT_SPLINE:
    case OP_SPLINE:
    case OP_SLOPE:
      return length === 0 ? end : hermite(time, length, start, end, segment.startSlope, segment.endSlope);
    default:
      return undefined;
  }
}

/**
 * A track's value at animation frame `frame`, or null where it gives none (before its start, or a track with nothing
 * to say). The game moves its reading on each frame; this walks the segments from the start to the frame at once, which
 * comes to the same value for every interpolation but the stepped key's, unused here. Time is a float, its start the
 * track's start frame plus the animation frame, and each segment passed takes its length off it -- as floats, so a
 * boundary falls where the game's does. Where a segment gives nothing new, the value is the last a stepped key gave.
 */
export function trackValue(track, frame) {
  let time = f32(track.startFrame + frame);
  if (time < 0) return null;
  const { segments, end } = trackSegments(track);
  let given = null;
  for (const segment of segments) {
    if (segment.gives !== undefined) given = segment.gives;
    if (time < segment.length) return segmentValue(segment, time) ?? given;
    time = f32(time - segment.length);
  }
  if (!end) return given;
  if (end.gives !== undefined) given = end.gives;
  return segmentValue(end, f32(time + end.back)) ?? given;
}

// A pose: each part's scale, rotation and translation, then its matrix.

const TRACK_ROTATE = [1, 2, 3]; // HSD_A_J_ROTX..ROTZ
const TRACK_TRANSLATE = [5, 6, 7]; // HSD_A_J_TRAX..TRAZ
const TRACK_SCALE = [8, 9, 10]; // HSD_A_J_SCAX..SCAZ
const SMALLEST_SCALE = f32(1e-3); // jobj.c's update keeps an animated scale's size at least this
const MOVES_BY_ANIMATION = 0x80000000; // the animation's flags, x594_b0: TransN's animated translation is movement

/**
 * Each part's local values at animation frame `frame` of `animation`: the costume's rest values (the item part's scale
 * one over the model scaling, as each animation's reset leaves it), the figatree's tracks laid over them (each run of
 * tracks bound to the next part that holds a joint, as ftAnim_8006F4C8 binds them), the frame held at the animation's
 * last. An animation that moves its fighter by TransN's translation has it taken off the
 * model (ftAnim_8006E054). A part is { translation, rotation, quaternion, scale, classical }, or null for none.
 */
export function partValuesAt(model, animation, frame) {
  const values = Array.from(model.jointOfPart, (joint) => {
    if (joint < 0) return null;
    const rest = model.joints[joint];
    return { translation: [...rest.translation], rotation: [...rest.rotation], quaternion: null, scale: [...rest.scale], classical: (rest.flags & CLASSICAL_SCALE) !== 0 };
  });
  const holder = values[model.itemPart];
  if (holder && model.itemPart !== 0) holder.scale = Array(3).fill(f32(1 / model.modelScaling));
  const tree = animation == null ? null : figatreeOf(model, animation);
  if (tree) {
    const at = Math.min(frame, tree.frames);
    let part = 0;
    let track = 0;
    for (const count of tree.nodes) {
      while (part < model.partCount && model.jointOfPart[part] < 0) part++;
      if (part >= model.partCount) break;
      if (count > 0) {
        const value = values[part];
        value.classical = (tree.type & 1) !== 0;
        for (const t of tree.tracks.slice(track, track + count)) {
          const v = trackValue(t, at);
          if (v === null) continue;
          let axis;
          if ((axis = TRACK_ROTATE.indexOf(t.kind)) >= 0) value.rotation[axis] = v;
          else if ((axis = TRACK_TRANSLATE.indexOf(t.kind)) >= 0) value.translation[axis] = v;
          else if ((axis = TRACK_SCALE.indexOf(t.kind)) >= 0) value.scale[axis] = Math.abs(v) < SMALLEST_SCALE ? SMALLEST_SCALE : v;
        }
      }
      track += count;
      part++;
    }
  }
  if (animation != null && model.animations[animation]?.flags & MOVES_BY_ANIMATION && values[model.transN]) values[model.transN].translation = [0, 0, 0];
  return values;
}

// Euler angles (applied x, then y, then z) to a quaternion [x, y, z, w] (quatlib.c, EulerToQuat).
function quaternionOf([x, y, z]) {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2);
  const cy = Math.cos(y / 2), sy = Math.sin(y / 2);
  const cz = Math.cos(z / 2), sz = Math.sin(z / 2);
  return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz];
}

// The weights a slerp by t gives its two ends, from their cosine (quatlib.c, QuatSlerp): each arc's sine over the whole
// arc's, or straight-line weights where the cosine is within 1e-10 of 1. Where it is within 1e-10 of -1 the game weighs
// the two by quarter sines over each half of t -- which the blend never asks for, having taken the nearer of q and -q.
// The scratch reader instead normalized straight-line weights wherever the cosine passed 0.9995.
function slerpWeights(cosine, t) {
  if (1 + cosine <= 1e-10) {
    const half = t < 0.5 ? 2 * t : 2 * (t - 0.5);
    return [Math.sin((Math.PI / 2) * (1 - half)), Math.sin((Math.PI / 2) * half)];
  }
  if (1 - cosine <= 1e-10) return [1 - t, t];
  const angle = Math.acos(cosine);
  const whole = Math.sin(angle);
  return [Math.sin((1 - t) * angle) / whole, Math.sin(t * angle) / whole];
}

// From quaternion a toward b by t, along the great circle; the result is not normalized, as the game's is not.
function slerp(a, b, t) {
  const [wa, wb] = slerpWeights(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], t);
  return a.map((v, i) => wa * v + wb * b[i]);
}

// A blended part's rotation, as a quaternion, or null where it keeps the target's Euler angles: the two Euler rotations
// agree within 1e-4 on every axis. Otherwise both are taken as quaternions, the current one negated where that brings
// it nearer -- judged as the game judges it, the summed squares of the two's differences against those of their sums --
// and the target's moved toward it by 1 - t.
function blendRotation(from, to, t) {
  if (!to.quaternion && !from.quaternion && to.rotation.every((r, i) => Math.abs(r - from.rotation[i]) <= 1e-4)) return null;
  const toward = to.quaternion ?? quaternionOf(to.rotation);
  const away = from.quaternion ?? quaternionOf(from.rotation);
  const apart = toward.reduce((sum, v, i) => sum + (v - away[i]) ** 2, 0);
  const together = toward.reduce((sum, v, i) => sum + (v + away[i]) ** 2, 0);
  return slerp(toward, apart > together ? away.map((v) => -v) : away, 1 - t);
}

/**
 * One frame of a blend: each part of `current` moved toward `target` by t (lb_8000C490, which ftAnim_8006FE9C calls
 * with the animation's joint weighted t and the model's 1 - t): translation and scale by straight-line weights, rotation
 * by blendRotation. TransN and the part with common id 0x35 take the target's values outright, as every part does at
 * t = 1 (ftAnim_8006FE9C, ftAnim_8006FF74); the root is the pose's.
 */
export function blendPartValues(model, current, target, t) {
  const weigh = (to, from) => to.map((v, i) => v * t + from[i] * (1 - t));
  return target.map((to, part) => {
    const from = current[part];
    if (!to || !from || t >= 1 || part === 0 || part === model.transN || part === model.transN2) return to;
    return { translation: weigh(to.translation, from.translation), scale: weigh(to.scale, from.scale), rotation: to.rotation, quaternion: blendRotation(from, to, t), classical: to.classical };
  });
}

// Affine matrices are 3 x 4, row-major: [r00 r01 r02 tx, r10 r11 r12 ty, r20 r21 r22 tz].

function rotationOf(value) {
  if (value.quaternion) {
    // PSMTXQuat, which divides by the quaternion's squared length.
    const [x, y, z, w] = value.quaternion;
    const s = 2 / (x * x + y * y + z * z + w * w);
    return [1 - s * (y * y + z * z), s * (x * y - w * z), s * (x * z + w * y), s * (x * y + w * z), 1 - s * (x * x + z * z), s * (y * z - w * x), s * (x * z - w * y), s * (y * z + w * x), 1 - s * (x * x + y * y)];
  }
  // HSD_MtxSRT's rotation, Rz Ry Rx.
  const [rx, ry, rz] = value.rotation;
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return [cz * cy, cz * sx * sy - cx * sz, cz * cx * sy + sx * sz, sz * cy, sz * sx * sy + cx * cz, sz * cx * sy - sx * cz, -sy, cy * sx, cy * cx];
}

/** a x b, both affine. */
export function multiplyAffine(a, b) {
  const out = new Array(12);
  for (let row = 0; row < 3; row++) {
    const r = row * 4;
    for (let col = 0; col < 4; col++) out[r + col] = a[r] * b[col] + a[r + 1] * b[4 + col] + a[r + 2] * b[8 + col] + (col === 3 ? a[r + 3] : 0);
  }
  return out;
}

/** The point m x v. */
export function transformPoint(m, [x, y, z]) {
  return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
}

/** The inverse of an affine matrix. */
export function invertAffine(m) {
  const [a, b, c, tx, d, e, f, ty, g, h, i, tz] = m;
  const c00 = e * i - f * h, c01 = f * g - d * i, c02 = d * h - e * g;
  const determinant = a * c00 + b * c01 + c * c02;
  const r = [c00, c * h - b * i, b * f - c * e, c01, a * i - c * g, c * d - a * f, c02, b * g - a * h, a * e - b * d].map((v) => v / determinant);
  return [r[0], r[1], r[2], -(r[0] * tx + r[1] * ty + r[2] * tz), r[3], r[4], r[5], -(r[3] * tx + r[4] * ty + r[5] * tz), r[6], r[7], r[8], -(r[6] * tx + r[7] * ty + r[8] * tz)];
}

/**
 * Every part's world matrix: the root (part 0) at `position`, turned a quarter-turn times `facing` about y and scaled
 * by the fighter's model scaling (Fighter_ChangeMotionState, Fighter_UpdateModelScale; a player's own scale is 1 in
 * play), each other part its parent's matrix times its own scale, rotation and translation. A part's accumulated scale
 * is carried down unless its scale is classical, and a part's rotation is taken out of its parent's accumulated scale
 * so a stretched parent does not shear it (jobj.c, HSD_JObjMakeMatrix; mtx.c, HSD_MtxSRT).
 */
export function worldMatrices(model, values, { position, facing, playerScale = 1 }) {
  const size = model.modelScaling * playerScale;
  const root = values[0] ?? { classical: true };
  const parts = values.map((v, part) => (part === 0 ? { ...root, translation: position, rotation: [0, (Math.PI / 2) * facing, 0], quaternion: null, scale: [size, size, size] } : v));
  const matrices = new Array(model.partCount).fill(null);
  const carried = new Array(model.partCount).fill(null);
  for (let part = 0; part < model.partCount; part++) {
    const value = parts[part];
    if (!value) continue;
    const parent = model.parentOfPart[part];
    const above = parent >= 0 ? carried[parent] : null;
    carried[part] = value.classical ? above && [...above] : above ? value.scale.map((s, i) => s * above[i]) : [...value.scale];
    const rotation = rotationOf(value);
    const local = new Array(12);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) local[row * 4 + col] = rotation[row * 3 + col] * value.scale[col] * (above ? above[col] / above[row] : 1);
      local[row * 4 + 3] = value.translation[row];
    }
    matrices[part] = parent >= 0 ? multiplyAffine(matrices[parent], local) : local;
  }
  return matrices;
}

/** A fighter posed: its model, the animation and frame, its parts' local values and world matrices. */
export function poseOf(model, animation, frame, { position, facing, values = null, playerScale = 1 }) {
  const parts = values ?? partValuesAt(model, animation, frame);
  return { model, animation, frame, values: parts, matrices: worldMatrices(model, parts, { position, facing, playerScale }) };
}

/** A fighter posed in an action state at its counter, unblended: null where the state plays no animation read here. */
export function poseInState(fighter, actionStateId, counter, position, facing) {
  const animation = animationOf(fighter, actionStateId);
  if (animation == null) return null;
  return { ...poseOf(fighterModel(fighter), animation, counter, { position, facing }), actionStateId, counter };
}

// A fighter on a replay's frames.
//
// The replay records a fighter's state, its counter, position and facing, not its model, which carries the state before
// it for as long as the blend runs. These read the model off the frames the way the scratch reader did, which is what
// was validated: a state's first frame found by walking back while the state holds and its counter climbs (or stands in
// a freeze), up to 400 frames; the model turned the way the fighter faced on that first frame (Fighter_ChangeMotionState
// turns it there, and a state that flips facing_dir later -- Marth's back aerial near its end -- leaves it); and the
// blend from ftData+0x10's default length, its weight on the i-th frame 1 / (length - i) (ftAnim_8006E9B4 at a rate of
// 1), started from the state before posed one frame on at its own counter, recursively three states deep.

const ENTRY_LOOKBACK = 400;
const BLEND_DEPTH = 3;

/** The frame a fighter's current state began on, walking back from `frame`. */
export function stateEntryFrame(frames, playerIndex, frame, actionStateId = null) {
  const post = (k) => frames[k]?.players?.[playerIndex]?.post;
  const state = actionStateId ?? post(frame)?.actionStateId;
  let start = frame;
  for (;;) {
    const before = post(start - 1);
    const now = post(start);
    if (!before || !now || before.actionStateId !== state || frame - start > ENTRY_LOOKBACK) break;
    if (before.actionStateCounter < now.actionStateCounter || (before.actionStateCounter === now.actionStateCounter && before.hitlagRemaining > 0)) start--;
    else break;
  }
  return start;
}

/** The facing a fighter's model holds on `frame`: the way it faced when its state began. */
export function entryFacing(frames, playerIndex, frame) {
  return frames[stateEntryFrame(frames, playerIndex, frame, frames[frame]?.players?.[playerIndex]?.post?.actionStateId)]?.players?.[playerIndex]?.post?.facingDirection;
}

function figatreeLength(fighter, actionStateId) {
  const animation = animationOf(fighter, actionStateId);
  if (animation == null) return null;
  return figatreeOf(fighterModel(fighter), animation)?.frames ?? null;
}

/** A fighter's part values on replay frame `frame` in `actionStateId` at `counter`, blended from the states before. */
export function blendedPartValues(frames, playerIndex, fighter, frame, actionStateId, counter, depth = 0) {
  const model = fighterModel(fighter);
  const animation = animationOf(fighter, actionStateId);
  if (animation == null) return null;
  const length = model.blendLength(animation);
  if (length <= 1 || depth >= BLEND_DEPTH) return partValuesAt(model, animation, counter);
  const start = stateEntryFrame(frames, playerIndex, frame, actionStateId);
  const post = (k) => frames[k]?.players?.[playerIndex]?.post;
  const firstCounter = post(start)?.actionStateCounter ?? 0;
  const steps = Math.floor(counter - firstCounter) + 1;
  const before = post(start - 1);
  if (steps >= length || !before) return partValuesAt(model, animation, counter);
  const beforeLength = figatreeLength(fighter, before.actionStateId);
  const beforeCounter = beforeLength != null ? Math.min(before.actionStateCounter + 1, beforeLength) : before.actionStateCounter + 1;
  let values = blendedPartValues(frames, playerIndex, fighter, start - 1, before.actionStateId, beforeCounter, depth + 1);
  if (!values) return partValuesAt(model, animation, counter);
  for (let i = 0; i < steps; i++) values = blendPartValues(model, values, partValuesAt(model, animation, firstCounter + i), i + 1 >= length ? 1 : 1 / (length - i));
  return values;
}

/**
 * A fighter posed on a replay frame. By default its own post on `frame` -- state, counter, position -- blended from
 * the states before and turned the way it faced when its state began; `state`, `counter`, `position` and `facing`
 * override (a victim posed in the state it held the frame before, one frame on, at this frame's position, say), and
 * `blend: false` poses the animation alone. Null where the state plays no animation read here.
 */
export function poseOnFrame(frames, playerIndex, fighter, frame, options = {}) {
  const post = frames[frame]?.players?.[playerIndex]?.post;
  if (!post && (options.state == null || options.position == null)) return null;
  const actionStateId = options.state ?? post.actionStateId;
  const counter = options.counter ?? post.actionStateCounter;
  const position = options.position ?? [post.positionX, post.positionY, 0];
  const facing = options.facing ?? entryFacing(frames, playerIndex, frame) ?? post?.facingDirection;
  const animation = animationOf(fighter, actionStateId);
  if (animation == null || facing == null) return null;
  const model = fighterModel(fighter);
  const values = options.blend === false ? partValuesAt(model, animation, counter) : blendedPartValues(frames, playerIndex, fighter, frame, actionStateId, counter);
  if (!values) return null;
  return { ...poseOf(model, animation, counter, { position, facing, values }), actionStateId, counter };
}

// Hitboxes.

// The hitbox command's size and offsets are sixteen-bit counts the game multiplies by 0.003906 as a float
// (ftAction_8007121C), read off the executable as the constant that function loads: 0x3B7FFBCE, 0.0039059999, a hair
// under 1/256 (.cache/debug/geo-dolconst2.mjs: the lfs at 0x80071348, between the two integer-to-float conversion
// constants). framedata-disc.json holds the counts over 256, which is what the scratch reader placed hitboxes by: 0.0064%
// too far out and too large (1/256 over 0.0039059999 is 1.000064).
const HITBOX_UNIT = f32(0.003906);
const hitboxLength = (counted) => f32(HITBOX_UNIT * Math.round(counted * 256));

/**
 * The hitboxes a fighter's state has out at `counter`, off framedata-disc.json: each with the window it is out in,
 * whether it was made on this counter (`fresh`: a hitbox is not swept on the frame it is made), and its radius and its
 * offset on its bone as the game makes them -- the command's z offset along the bone's x, its x offset along the bone's
 * z (ftAction_8007121C writes them into b_offset crosswise; OUTSTANDING.md 2e).
 */
export function hitboxesOn(fighter, actionStateId, counter) {
  const animation = animationOf(fighter, actionStateId);
  if (animation == null) return [];
  const entry = discMoves[fighterOf(fighter).moves]?.[String(animation)];
  const out = [];
  for (const hitbox of entry?.hitboxes ?? []) {
    for (const window of hitbox.windows ?? []) {
      if (counter < window.start || counter > (window.end ?? Infinity)) continue;
      out.push({ ...hitbox, window, fresh: Math.floor(counter) === window.start, radius: hitboxLength(hitbox.size), offset: [hitboxLength(hitbox.zOffset), hitboxLength(hitbox.yOffset), hitboxLength(hitbox.xOffset)] });
    }
  }
  return out;
}

/**
 * Where a hitbox is on a frame: `to` this frame's place on its bone, `from` the frame before's (the capsule it sweeps,
 * ftColl_8007AD18) where `previous` is a pose of the frame before in the same state and the hitbox was not made on this
 * frame, else `to` again. Null where the pose has no such bone.
 */
export function placeHitbox(hitbox, pose, previous = null, playerScale = 1) {
  const bone = pose.matrices[hitbox.bone];
  if (!bone) return null;
  const to = transformPoint(bone, hitbox.offset);
  const before = !hitbox.fresh && previous?.matrices[hitbox.bone];
  return { hitbox, from: before ? transformPoint(before, hitbox.offset) : to, to, radius: hitbox.radius * playerScale };
}

// Hurtboxes and their states.

export const HURT_ENABLED = 0;
export const HURT_INVINCIBLE = 1;
export const HURT_INTANGIBLE = 2;

// Words per fighter command from id 10, ftAction_803C0870: the table scripts/extract-hitboxes.mjs walks scripts by.
const COMMAND_WORDS = [5, 5, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 7, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 2, 1, 4];
const SET_BODY_STATE = 26; // ftColl_8007B62C: x1988, the whole body, which ftColl_80078C70 skips at 2
const SET_ALL_HURT_STATES = 27; // ftColl_8007B0C0: every hurtbox
const SET_PART_HURT_STATE = 28; // ftColl_8007B128: the first hurtbox, in table order, on the part named
const SCRIPT_STEPS = 5000;

// The hurt-state commands an animation's script runs, each with the animation frame it runs on: the frame starts at -1,
// a synchronous wait adds to it and an asynchronous one waits until its frame, loops run their count, a subroutine
// returns, and a goto already taken once stops the walk (the scripts' timing as scripts/extract-hitboxes.mjs reads it).
function hurtStateEvents(model, animation) {
  if (model.hurtEvents.has(animation)) return model.hurtEvents.get(animation);
  const { archive } = model;
  const events = [];
  const start = model.animations[animation]?.script;
  if (start != null) {
    const stack = [];
    const gotosTaken = new Set();
    let frame = -1;
    let at = start;
    for (let step = 0; step < SCRIPT_STEPS; step++) {
      const word = archive.u32(at);
      const id = word >>> 26;
      const value = word & 0x3ffffff;
      if (id === 0 || id === 8) break;
      if (id === 1) frame += value;
      else if (id === 2) frame = Math.max(frame, value);
      else if (id === 3) stack.push({ loop: at + 4, count: value });
      else if (id === 4) {
        const top = stack[stack.length - 1];
        if (top?.loop != null && --top.count > 0) {
          at = top.loop;
          continue;
        }
        if (top?.loop != null) stack.pop();
      } else if (id === 5 || id === 7) {
        const target = archive.isPointer(at + 4) ? archive.u32(at + 4) : null;
        if (target === null) {
          if (id === 7) break;
          at += 8;
          continue;
        }
        if (id === 5) stack.push({ back: at + 8 });
        else if (gotosTaken.has(at)) break;
        else gotosTaken.add(at);
        at = target;
        continue;
      } else if (id === 6) {
        let top = stack.pop();
        while (top && top.back == null) top = stack.pop();
        if (!top) break;
        at = top.back;
        continue;
      } else if (id >= 10) {
        if (id === SET_BODY_STATE) events.push({ frame, body: value });
        else if (id === SET_ALL_HURT_STATES) events.push({ frame, all: value });
        else if (id === SET_PART_HURT_STATE) events.push({ frame, part: (word >>> 18) & 0xff, state: word & 0x3ffff });
        const words = COMMAND_WORDS[id - 10];
        if (!words) break;
        at += words * 4;
        continue;
      }
      at += 4;
    }
  }
  model.hurtEvents.set(animation, events);
  return events;
}

/**
 * The hurt states a fighter's own script has set by `counter` in an action state: `body`, the whole fighter's (2 is
 * intangible to every hitbox), and `states`, each hurtbox's by its index. Every state begins with all enabled
 * (Fighter_ChangeMotionState resets them). The scratch reader set a part's state on every hurtbox on that part; the game
 * sets the first only, which differs for Fox's and Mr. Game & Watch's up smash (common animation 66), each with two
 * hurtboxes on the part it makes intangible (.cache/debug/geo-hurtdup.mjs). Null where the state plays no animation read.
 */
export function hurtStatesAt(fighter, actionStateId, counter) {
  const animation = animationOf(fighter, actionStateId);
  if (animation == null) return null;
  return hurtStatesInAnimation(fighterModel(fighter), animation, counter);
}

/** The same, for an animation of a fighter's model at animation frame `counter`. */
export function hurtStatesInAnimation(model, animation, counter) {
  const states = new Array(model.hurtboxes.length).fill(HURT_ENABLED);
  let body = 0;
  for (const event of hurtStateEvents(model, animation)) {
    if (event.frame > counter) break;
    if (event.body != null) body = event.body;
    else if (event.all != null) states.fill(event.all);
    else {
      const first = model.hurtboxes.findIndex((h) => h.part === event.part);
      if (first >= 0) states[first] = event.state;
    }
  }
  return { body, states };
}

/**
 * A posed fighter's hurtbox capsules in world space, in table order: each its two ends through its part's matrix, its
 * radius as the table gives it (measured in the part's own space, so the capsule test scales it), the matrix, and its
 * state where `hurtStates` is given.
 */
export function hurtCapsules(pose, hurtStates = null) {
  const out = [];
  for (const hurtbox of pose.model.hurtboxes) {
    const matrix = pose.matrices[hurtbox.part];
    if (!matrix) continue;
    out.push({ index: hurtbox.index, part: hurtbox.part, from: transformPoint(matrix, hurtbox.from), to: transformPoint(matrix, hurtbox.to), radius: hurtbox.radius, matrix, state: hurtStates?.states[hurtbox.index] ?? HURT_ENABLED });
  }
  return out;
}

// The capsule test.

// lbcollision.h's approximatelyZero, which lbColl_80006E58 applies to the axes' squared lengths, their determinant and
// the distance between the closest points.
const NEAR_ZERO = 1e-5;
const BROAD_SCALE = 3; // lbColl_8000805C widens the hurt radius threefold (times the victim's scale) for the quick reject

const subtract = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (from, axis, t) => [from[0] + axis[0] * t, from[1] + axis[1] * t, from[2] + axis[2] * t];
const unit = (t) => (t > 1 ? 1 : t < 0 ? 0 : t);
const nearZero = (x) => x < NEAR_ZERO && x > -NEAR_ZERO;

// Where on segment a-b the point p comes nearest, and the squared distance there (lbColl_80005EBC).
function nearestOnSegment(a, b, p) {
  const axis = subtract(b, a);
  const t = unit(-dot(axis, subtract(a, p)) / dot(axis, axis));
  const gap = subtract(along(a, axis, t), p);
  return { t, squared: dot(gap, gap) };
}

/**
 * How a hitbox swept from `hitFrom` to `hitTo` with `hitRadius` stands to one hurtbox capsule, as lbColl_80006E58
 * measures it. The two axes' closest points are found as the game finds them: the unconstrained pair, and where either
 * leaves its segment the nearer of two end projections, one from each side it left by; for a still hitbox, or two near
 * parallel axes, the hit end nearer the hurt axis's middle projected onto it. The hurt radius is then measured in the
 * hurtbox part's own space -- the radius times the world distance over the same two points' distance in the part's
 * space -- so a scaled bone scales its capsule; where the two points coincide the radius stands as given.
 *
 * Returns `clearance` (the distance less both radii: at or under 0 the game counts a hit, and under ftCommonData x7A8's
 * 0.01 of overlap a tip -- 0.01 off PlCo.dat, read in scratch, OUTSTANDING.md 2e), `distance`, the `hurtRadius` used,
 * the two closest points, and `passesBroadPhase`, false where the game's quick box test turns the pair away before
 * measuring. That test widens the hit's span by its radius and three times the hurtbox's table radius, so it can turn
 * away a real overlap only where the hurtbox's bone stretches it past threefold. Over 28,436 poses -- every fighter's
 * every figatree at its first, third, two-thirds and last frames, unblended, the largest singular value of each hurtbox
 * part's matrix, the model scaling in it -- two bones do: Yoshi's part 21 in his down tilt, 4.59 at frame 8, and in his
 * up tilt, 3.53 at frame 10; every other 2.82 or under (.cache/debug/geo-hurt-scale.mjs and .log, 30 Oct 2026).
 */
export function capsuleClearance(hitFrom, hitTo, hitRadius, hurt, victimScale = 1) {
  const hitAxis = subtract(hitTo, hitFrom);
  const hurtAxis = subtract(hurt.to, hurt.from);
  const gap = subtract(hitFrom, hurt.from);
  const hitLength2 = dot(hitAxis, hitAxis);
  const hurtLength2 = dot(hurtAxis, hurtAxis);
  const cross = dot(hitAxis, hurtAxis);
  const hitOnGap = dot(hitAxis, gap);
  const hurtOnGap = dot(hurtAxis, gap);
  const determinant = hitLength2 * hurtLength2 - cross * cross;
  let s; // along the hit axis
  let t; // along the hurt axis
  if (nearZero(hurtLength2)) {
    t = 0;
    s = nearZero(hitLength2) ? 0 : unit(-hitOnGap / hitLength2);
  } else if (nearZero(determinant)) {
    const middle = along(hurt.from, hurtAxis, 0.5);
    const fromMiddle = subtract(hitFrom, middle);
    const toMiddle = subtract(hitTo, middle);
    s = dot(fromMiddle, fromMiddle) < dot(toMiddle, toMiddle) ? 0 : 1;
    t = unit(-dot(hurtAxis, subtract(hurt.from, s ? hitTo : hitFrom)) / hurtLength2);
  } else {
    s = (cross * hurtOnGap - hurtLength2 * hitOnGap) / determinant;
    t = (hitLength2 * hurtOnGap - cross * hitOnGap) / determinant;
    if (s < 0 || s > 1 || t < 0 || t > 1) {
      const hitEnd = s < 0 ? 0 : 1;
      const onHurt = nearestOnSegment(hurt.from, hurt.to, hitEnd ? hitTo : hitFrom);
      const hurtEnd = t < 0 ? 0 : 1;
      const onHit = nearestOnSegment(hitFrom, hitTo, hurtEnd ? hurt.to : hurt.from);
      if (onHurt.squared < onHit.squared) [s, t] = [hitEnd, onHurt.t];
      else [s, t] = [onHit.t, hurtEnd];
    }
  }
  const hitPoint = along(hitFrom, hitAxis, s);
  const hurtPoint = along(hurt.from, hurtAxis, t);
  const distance = Math.hypot(...subtract(hitPoint, hurtPoint));
  let hurtRadius = hurt.radius;
  if (!nearZero(distance) && hurt.matrix) {
    const inverse = invertAffine(hurt.matrix);
    hurtRadius = (hurt.radius * distance) / Math.hypot(...subtract(transformPoint(inverse, hitPoint), transformPoint(inverse, hurtPoint)));
  }
  const reach = hurt.radius * BROAD_SCALE * victimScale + hitRadius;
  const passesBroadPhase = [0, 1, 2].every((axis) => {
    const low = Math.min(hitFrom[axis], hitTo[axis]) - reach;
    const high = Math.max(hitFrom[axis], hitTo[axis]) + reach;
    return !(high < hurt.from[axis] && high < hurt.to[axis]) && !(low > hurt.from[axis] && low > hurt.to[axis]);
  });
  return { clearance: distance - (hitRadius + hurtRadius), distance, hitRadius, hurtRadius, hitPoint, hurtPoint, passesBroadPhase };
}

/**
 * A placed hitbox against a fighter's hurtbox capsules, as ftColl_80078C70 runs it: nothing where the body is
 * intangible, an intangible hurtbox skipped, the rest in table order. `byHurtbox` holds each one tested, `first` the first
 * in table order the hitbox meets (the game stops there, a tip included, so a later and deeper overlap is never
 * reached), `nearest` the smallest clearance.
 */
export function hitClearance(placed, capsules, hurtStates = null, victimScale = 1) {
  if (hurtStates?.body === HURT_INTANGIBLE) return { intangible: true, byHurtbox: [], first: null, nearest: null };
  const byHurtbox = [];
  for (const capsule of capsules) {
    if (capsule.state === HURT_INTANGIBLE) continue;
    byHurtbox.push({ ...capsuleClearance(placed.from, placed.to, placed.radius, capsule, victimScale), index: capsule.index, part: capsule.part, state: capsule.state });
  }
  const first = byHurtbox.find((c) => c.clearance <= 0 && c.passesBroadPhase) ?? null;
  const nearest = byHurtbox.reduce((best, c) => (!best || c.clearance < best.clearance ? c : best), null);
  return { intangible: false, byHurtbox, first, nearest };
}

// For a probe: one fighter on one replay frame.

/**
 * A fighter on replay frame `frame`: its pose (see poseOnFrame for `options`), its hurt states and hurtbox capsules, and
 * the hitboxes its state has out at its counter, each swept from the frame before's place where the frame before was in
 * the same state. Null where the state plays no animation read here.
 *
 *   const attacker = fighterOnFrame(frames, a, characterId, k, { blend: false });
 *   const victim = fighterOnFrame(frames, v, victimCharacterId, k);
 *   for (const hit of attacker.hitboxes) console.log(hitClearance(hit, victim.hurtboxes, victim.hurtStates).first);
 */
export function fighterOnFrame(frames, playerIndex, fighter, frame, options = {}) {
  const pose = poseOnFrame(frames, playerIndex, fighter, frame, options);
  if (!pose) return null;
  const hurtStates = hurtStatesAt(fighter, pose.actionStateId, pose.counter);
  const before = frames[frame - 1]?.players?.[playerIndex]?.post;
  const previous = options.state == null && before?.actionStateId === pose.actionStateId ? poseOnFrame(frames, playerIndex, fighter, frame - 1, { blend: options.blend }) : null;
  const hitboxes = hitboxesOn(fighter, pose.actionStateId, pose.counter).map((h) => placeHitbox(h, pose, previous)).filter(Boolean);
  return { fighter: fighterOf(fighter), pose, previous, hurtStates, hurtboxes: hurtCapsules(pose, hurtStates), hitboxes };
}
