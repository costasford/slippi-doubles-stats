// What a reflection and a laser are made of, read first-hand off the disc.
//
// A projectile sent back by a reflector takes the reflector's damage multiplier, and the
// rebuild rounds it up to a whole number (OUTSTANDING.md 2e, "Reflected projectiles"). This
// prints the numbers that arithmetic needs, from the game's own files, at the offsets the
// decomp gives them:
//
//   - Fox's and Falco's Shine: the ReflectDesc at +0xB0 of the character's special
//     attributes (ftFox_DatAttrs, ft/kinds/ftFox/types.h at fa69daf; Falco runs Fox's code,
//     ftFalco/ftfalco.c at b9a72cc), reached through struct ftData's ext_attr (+0x4,
//     ft/types.h at 772e531). The descriptor's fields are lb/types.h's (at 02c58ab), and
//     ftColl_CreateReflectHit (ft/ftcoll.c at 772e531) copies them onto the fighter.
//   - Any powershield: ftCo_8009370C (ftCo_Guard.c at 5e8cad2) builds its descriptor from
//     ftCommonData's x2A8 (size), x2AC (damage multiplier) and x2B0 (speed multiplier).
//   - A laser's own script: article 0 of Fox's and Falco's ftData x48_items (ftfox.c loads
//     it as x1C_FOX_BLASTER_SHOT_ITKIND), its item states (Article+0xC, an ItemStateDesc of
//     0x10 bytes each, script at +0xC; it/types.h), decoded as itanimlist.c's interpreter
//     reads it (at 3f7e7ea): the top six bits of a word are the command; 0-9 are the generic
//     ones (1 waits n frames, 2 waits until frame n); 11 creates a hitbox (six words, damage
//     the low 13 bits of the first -- it_802790C0), 12 sets a live hitbox's damage (idx bits
//     25-23, value the low 13 bits -- it_80279544), 14 clears one (it_80279680, through
//     lbColl_80008428). The laser spawns in state 1 when fired during a back, up or down
//     throw (it_8029C6CC) and in state 0 otherwise, the Blaster's own shot among them
//     (it_8029C6A4; ft/kinds/ftFox/ftfoxspecialn.c at 3f7e7ea).
//
// The read checks itself, as scripts/read-ftcommondata.mjs does: each fighter's weight is read
// through the same ftData (75 and 80, src/data/weights.json), and ftCommonData's +128 and
// +1A4 must come out at the 0.5 and 1.5 the project measured from replays. If either fails,
// nothing else is printed.
//
// Usage: node scripts/read-reflection-data.mjs <disc image>
import fs from "node:fs";

const iso = process.argv[2];
// A hitbox's element, by its number (scripts/extract-hitboxes.mjs's ELEMENTS).
const ITEM_ELEMENTS = ["normal", "fire", "electric", "slash", "coin", "darkness", "screw", "poison", "sleep"];
if (!iso) {
  console.error("usage: node scripts/read-reflection-data.mjs <disc image>");
  process.exit(1);
}
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

// The file system table, as scripts/read-ftcommondata.mjs reads it.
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

// An HSD archive: its data block, and its roots by name.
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
  return { u32: (o) => data.readUInt32BE(DATA + o), i32: (o) => data.readInt32BE(DATA + o), f32: (o) => data.readFloatBE(DATA + o), u8: (o) => data[DATA + o], roots };
}

console.log(`${header.subarray(0, 6).toString("latin1")}\n`);

// The common data, and the powershield.
const co = archive("PlCo.dat");
const common = co.u32(co.roots.get("ftLoadCommonData"));
const checks = [
  ["PlCo.dat ftCommonData +128, the halving on a grabbed victim", co.f32(common + 0x128), 0.5],
  ["PlCo.dat ftCommonData +1A4, the electric hitlag multiplier", co.f32(common + 0x1a4), 1.5],
];

const fighters = [];
for (const [file, who, weight] of [
  ["PlFx.dat", "Fox", 75],
  ["PlFc.dat", "Falco", 80],
]) {
  const a = archive(file);
  const ftData = [...a.roots].find(([name]) => name.startsWith("ftData"))[1];
  const attributes = a.u32(ftData);
  checks.push([`${file} weight, ftData x0 +88`, a.f32(attributes + 0x88), weight]);
  fighters.push({ file, who, a, ftData });
}
let ok = true;
console.log("self-check");
for (const [what, got, expected] of checks) {
  const good = Math.abs(got - expected) < 1e-5;
  if (!good) ok = false;
  console.log(`  ${what.padEnd(60)} ${got.toFixed(6)}  expected ${expected}  ${good ? "ok" : "MISMATCH"}`);
}
if (!ok) {
  console.error("\nThe self-check failed, so the offsets are being read against the wrong base; not printing the rest.");
  process.exit(1);
}

console.log(`\nthe powershield's reflection (ftCommonData, ftCo_8009370C)`);
console.log(`  +2A8 size ${co.f32(common + 0x2a8).toFixed(6)}   +2AC damage multiplier ${co.f32(common + 0x2ac).toFixed(6)}   +2B0 speed multiplier ${co.f32(common + 0x2b0).toFixed(6)}`);

for (const { file, who, a, ftData } of fighters) {
  const ext = a.u32(ftData + 4);
  const r = ext + 0xb0;
  console.log(`\n${who}'s Shine, the ReflectDesc at ext_attr +B0 (${file})`);
  console.log(`  bone ${a.u32(r)}   max damage ${a.i32(r + 4)}   offset (${[8, 12, 16].map((o) => a.f32(r + o).toFixed(2)).join(", ")})   size ${a.f32(r + 0x14).toFixed(4)}   damage multiplier ${a.f32(r + 0x18).toFixed(6)}   speed multiplier ${a.f32(r + 0x1c).toFixed(6)}   behavior ${a.u8(r + 0x20)}`);
  // The laser, article 0.
  const article = a.u32(a.u32(ftData + 0x48));
  const states = a.u32(article + 0xc);
  // Its special attributes (Article+0x4, FoxLaserAttr in it/itCharItems.h at 79b13a3): the lifetime,
  // and the scale its model's z axis grows to -- by |speed| / 11.25 a frame from 0
  // (Item_UpdateRayAnimation, it/kinds/inlines.h) -- along which its hitboxes are offset.
  const special = a.u32(article + 0x4);
  console.log(`  the laser's FoxLaserAttr: lifetime ${a.f32(special).toFixed(2)}   scale ${a.f32(special + 4).toFixed(4)}`);
  for (const [state, what] of [
    [0, "the Blaster's shot"],
    [1, "fired during a back, up or down throw"],
  ]) {
    const script = a.u32(states + state * 0x10 + 0xc);
    const out = [];
    let at = script;
    let frame = 0;
    for (let n = 0; n < 64; n++) {
      const w = a.u32(at);
      const op = w >>> 26;
      const value = w & 0x03ffffff;
      if (op === 0) {
        out.push(`f${frame} end`);
        break;
      } else if (op === 1) {
        frame += value;
        at += 4;
      } else if (op === 2) {
        frame = Math.max(frame, value);
        at += 4;
      } else if (op === 11) {
        // Words 1 and 2: the size (u16) and three s16 offsets, each in 256ths -- it_802790C0 puts
        // word 1's low half in b_offset.x and word 2's halves in b_offset.y and .z (spawn_hitbox_1
        // and _2, lb/types.h at 79b13a3). The bone is word 0's bits 19-13.
        const w1 = a.u32(at + 4) | 0;
        const w2 = a.u32(at + 8) | 0;
        const offset = [(w1 << 16) >> 16, w2 >> 16, (w2 << 16) >> 16].map((n) => (n / 256).toFixed(2)).join(", ");
        // Words 3 and 4: angle, growth and weight-set knockback, then base knockback and element -- bitfields from the
        // word's top bit, as spawn_hitbox_3 and it_create_hitbox_4 declare them (lb/types.h at 79b13a3, read by
        // it_802790C0). A shot with no knockback at all freezes nobody: Fighter_procCollResolve takes the victim's hitlag
        // from x183C_applied only where kb_applied is set (fighter.c at 79b13a3).
        const w3 = a.u32(at + 12) >>> 0;
        const w4 = a.u32(at + 16) >>> 0;
        const knockback = `angle ${w3 >>> 23}, growth ${(w3 >>> 14) & 511}, weight-set ${(w3 >>> 5) & 511}, base ${w4 >>> 23}, element ${ITEM_ELEMENTS[(w4 >>> 18) & 31] ?? (w4 >>> 18) & 31}`;
        out.push(`f${frame} create hitbox ${(w >>> 23) & 7}, damage ${w & 0x1fff}, size ${((w1 >>> 16) / 256).toFixed(2)}, bone ${(w >>> 13) & 0x7f}, offset (${offset}), ${knockback}`);
        at += 24;
      } else if (op === 12) {
        out.push(`f${frame} set hitbox ${(w >>> 23) & 7}'s damage to ${w & 0x1fff}`);
        at += 4;
      } else if (op === 14) {
        out.push(`f${frame} clear hitbox ${w & 7}`);
        at += 4;
      } else {
        out.push(`f${frame} command ${op} (${w.toString(16).padStart(8, "0")}), not decoded here -- stopping`);
        break;
      }
    }
    console.log(`  the laser's state ${state}, ${what}: ${out.join("; ")}`);
  }
}
