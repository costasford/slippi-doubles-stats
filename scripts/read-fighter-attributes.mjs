// Each fighter's own constants the launch needs, read first-hand off the disc.
//
// scripts/read-ftcommondata.mjs prints the common ones. These are per character, in the fighter's
// own file: struct ftData's first pointer is the common attributes (co_attrs, ft/types.h at
// 800752f) and its second the character's special attributes (ext_attr, the dat_attrs a fighter's
// code reads). Printed:
//
//   - co_attrs +0x18, ground_friction: a victim sliding on the ground loses their knockback at this
//     times ftCommonData x200 a frame (fighter.c's physics step; OUTSTANDING.md 2c, "What the game
//     does to a launch after the formula").
//   - co_attrs +0xE0, kirby_b_star_damage: what a fighter Kirby spits deals as a star
//     (ftCo_ThrownKirby.c; OUTSTANDING.md 2e, "Damage the hitbox tables do not carry").
//   - the three specials whose damage is computed as they run (the same subsection): Donkey Kong's
//     punch (ext_attr +2C max swings, +30 damage a swing: ftDk_SpecialN_Anim), Marth's Shield Breaker
//     (+0 charge steps, +4 base, +8 a step: ftmarsspecialn.c's inlineA0) and Jigglypuff's Rollout
//     (+80 and +84, damage = x84 x (x80 + |speed|), and +CC, the speed below which it has no hitbox).
//
// The read checks itself: every file's co_attrs +0x88 is the fighter's weight, and must come out at
// src/data/weights.json's figure. If one does not, nothing is printed.
//
// Usage: node scripts/read-fighter-attributes.mjs <disc image> [--json | --star-json]
//   --json prints the ground friction table as src/data/ground-friction.json holds it, --star-json
//   the star damage table as src/data/kirby-star-damage.json holds it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const iso = process.argv[2];
const asJson = process.argv.includes("--json");
const asStarJson = process.argv.includes("--star-json");
if (!iso || iso.startsWith("--")) {
  console.error("usage: node scripts/read-fighter-attributes.mjs <disc image> [--json]");
  process.exit(1);
}
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

// The file system table and an HSD archive's roots, as scripts/read-reflection-data.mjs reads them.
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const entryCount = fst.readUInt32BE(8);
const stringTable = entryCount * 12;
const nameAt = (nameOffset) => {
  let end = stringTable + nameOffset;
  while (end < fst.length && fst[end] !== 0) end++;
  return fst.subarray(stringTable + nameOffset, end).toString("latin1");
};
const files = new Map();
for (let i = 1; i < entryCount; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  files.set(nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]), { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) });
}
const DATA = 0x20;
function archive(name) {
  const entry = files.get(name);
  if (!entry) throw new Error(`no ${name} on this disc`);
  const data = read(entry.offset, entry.size);
  const rootStart = DATA + data.readUInt32BE(0x04) + data.readUInt32BE(0x08) * 4;
  const rootCount = data.readUInt32BE(0x0c);
  const strings = rootStart + (rootCount + data.readUInt32BE(0x10)) * 8;
  const roots = new Map();
  for (let r = 0; r < rootCount; r++) {
    const nameOffset = data.readUInt32BE(rootStart + r * 8 + 4);
    let end = strings + nameOffset;
    while (end < data.length && data[end] !== 0) end++;
    roots.set(data.subarray(strings + nameOffset, end).toString("latin1"), data.readUInt32BE(rootStart + r * 8));
  }
  return { u32: (o) => data.readUInt32BE(DATA + o), i32: (o) => data.readInt32BE(DATA + o), f32: (o) => data.readFloatBE(DATA + o), roots };
}

const FILES = {
  Mario: "PlMr.dat", Fox: "PlFx.dat", "Captain Falcon": "PlCa.dat", "Donkey Kong": "PlDk.dat", Kirby: "PlKb.dat", Bowser: "PlKp.dat",
  Link: "PlLk.dat", Sheik: "PlSk.dat", Ness: "PlNs.dat", Peach: "PlPe.dat", Popo: "PlPp.dat", Nana: "PlNn.dat", Pikachu: "PlPk.dat",
  Samus: "PlSs.dat", Yoshi: "PlYs.dat", Jigglypuff: "PlPr.dat", Mewtwo: "PlMt.dat", Luigi: "PlLg.dat", Marth: "PlMs.dat", Zelda: "PlZd.dat",
  "Young Link": "PlCl.dat", "Dr. Mario": "PlDr.dat", Falco: "PlFc.dat", Pichu: "PlPc.dat", "Mr. Game & Watch": "PlGw.dat", Ganondorf: "PlGn.dat", Roy: "PlFe.dat",
};
const weights = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "weights.json"), "utf8")).weights;
const rows = [];
let ok = true;
for (const [name, file] of Object.entries(FILES)) {
  const a = archive(file);
  const ftData = [...a.roots].find(([n]) => n.startsWith("ftData"))[1];
  const co = a.u32(ftData);
  const ext = a.u32(ftData + 4);
  const weight = a.f32(co + 0x88);
  const expected = weights[name] ?? weights[name === "Popo" || name === "Nana" ? "Ice Climbers" : name];
  if (expected == null || Math.abs(weight - expected) > 1e-4) ok = false;
  rows.push({ name, file, a, ext, weight, expected, friction: a.f32(co + 0x18), star: a.f32(co + 0xe0) });
}
if (!ok) {
  for (const r of rows) console.error(`${r.name.padEnd(17)} weight ${r.weight}, weights.json ${r.expected}`);
  console.error("\nA weight did not come out as weights.json has it, so the offsets are read against the wrong base. Not printing the rest.");
  process.exit(1);
}
if (asStarJson) {
  console.log(JSON.stringify(Object.fromEntries(rows.map((r) => [r.name, Number(r.star.toFixed(6))]))));
  process.exit(0);
}
if (asJson) {
  const friction = Object.fromEntries(rows.map((r) => [r.name, Number(r.friction.toFixed(6))]));
  console.log(JSON.stringify(friction));
  process.exit(0);
}
console.log(`${header.subarray(0, 6).toString("latin1")}: every file's weight (co_attrs +0x88) matches src/data/weights.json\n`);
console.log("fighter             ground_friction (+0x18)   kirby_b_star_damage (+0xE0)");
for (const r of rows) console.log(`  ${r.name.padEnd(18)} ${r.friction.toFixed(6).padStart(10)}               ${r.star.toFixed(0).padStart(4)}`);
const by = (name) => rows.find((r) => r.name === name);
const dk = by("Donkey Kong");
const ms = by("Marth");
const pr = by("Jigglypuff");
console.log("\nthe specials whose damage is computed as they run (ext_attr)");
console.log(`  Donkey Kong's Giant Punch   +2C max swings ${dk.a.i32(dk.ext + 0x2c)}, +30 damage a swing ${dk.a.i32(dk.ext + 0x30)}`);
console.log(`  Marth's Shield Breaker      +0 charge steps ${ms.a.i32(ms.ext + 0x0)}, +4 base ${ms.a.i32(ms.ext + 0x4)}, +8 a step ${ms.a.i32(ms.ext + 0x8)} (a step is 30 frames)`);
console.log(`  Jigglypuff's Rollout        +80 ${pr.a.f32(pr.ext + 0x80)}, +84 ${pr.a.f32(pr.ext + 0x84)}: damage = trunc(x84 x (x80 + |speed|)); +CC ${pr.a.f32(pr.ext + 0xcc)}, no hitbox below it`);
