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
//   - co_attrs +0xE4, normal_landing_lag: the frame a normal Landing's interrupt opens on, and the one frame it can
//     crouch on (ftCo_Landing_IASA, ftCo_Landing.c at doldecomp master; src/knockback.mjs, landing-crouch).
//   - the specials whose damage is computed as they run (the same subsection): Donkey Kong's punch (ext_attr +2C max
//     swings, +30 damage a swing: ftDk_SpecialN_Anim), Marth's Shield Breaker (+0 charge steps, +4 base, +8 a step:
//     ftmarsspecialn.c's inlineA0), Roy's Flare Blade at the same three offsets (Marth's function: Roy's motion state
//     table, ftemblem.c, is Marth's callbacks entry for entry) and Jigglypuff's Rollout (+80 and +84, damage = x84 x
//     (x80 + |speed|), and +CC, the speed below which it has no hitbox); and Yoshi's Egg Roll (+C0 and +C4, damage =
//     (s32)(xC4 x (xC0 + |speed|)): ftYs_SpecialAirSLoop_0_Anim and _3_Anim, ftyoshispecials.c at doldecomp 2f8eab8).
//   - Peach's turnip: article 1 of her ftData's x48_items (ftpeach.c at 79b13a3 loads it as
//     It_Kind_Peach_Turnip), whose special attributes (Article+0x4) are itPeachTurnipAttributes
//     (it/itCharItems.h at 79b13a3): a lifetime, a count of faces (8), and for each face its odds of
//     being pulled and its damage, which it_802BD4AC gives the turnip and it_80272460 sets on its
//     hitbox (it/kinds/itpeachturnip.c). The face a turnip was pulled with is the replay's own
//     turnipFace (Item Update byte 0x27; src/replayFlags.mjs, readItemMisc).
//   - and what a thrown item adds to that as it hits: it_8026B1D4 (it/it_26B1.c at 79b13a3) deals the
//     hitbox's damage plus the item's speed times ItemCommonData x80_float[5], plus x80_float[6], at
//     least 1, for an item thrown (flag x14). ItemCommonData is the first pointer of ItCo's root
//     itPublicData (it_8027870C, it/iteffect.c; ItCo.usd on a US disc, it_3F14.c), its x80_float[13]
//     at +0x80 (it/types.h), so the two are at +0x94 and +0x98.
//   - and how fast a turnip falls, which its speed at the hit depends on: the article's common
//     attributes (Article+0x0, ItemAttr in it/types.h at 79b13a3) carry its throw-speed multiplier at
//     +0x4, its fall speed at +0x10 and the most it falls at at +0x14, which the turnip's physics passes
//     to it_80272860 (itpeachturnip.c).
//   - Link's and Young Link's down aerial after it lands (ftLk_DatAttrs, ftLink/types.h at 79b13a3, which both share):
//     lwOnHit (ftlinkattackair.c) sets the y speed to ext_attr +0x4C and a countdown of +0x50 animation frames, and
//     lwOnAnim, where it runs out short of +0x54 (0 on the disc, set at load to the move's animation length), re-makes
//     hitboxes 0-2 with +0x58, +0x5C and +0x60 as their damage (resolveAttacker.mjs, dairRearm).
//
// The read checks itself: every file's co_attrs +0x88 is the fighter's weight, and must come out at
// src/data/weights.json's figure. If one does not, nothing is printed.
//
// Usage: node scripts/read-fighter-attributes.mjs <disc image> [--json | --star-json | --turnip-json | --landing-json]
//   --json prints the ground friction table as src/data/ground-friction.json holds it, --star-json
//   the star damage table as src/data/kirby-star-damage.json holds it, --turnip-json the turnip faces
//   as src/data/turnip-faces.json holds them, --landing-json the landing lag as src/data/landing-lag.json holds it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const iso = process.argv[2];
const asJson = process.argv.includes("--json");
const asStarJson = process.argv.includes("--star-json");
const asTurnipJson = process.argv.includes("--turnip-json");
const asLandingJson = process.argv.includes("--landing-json");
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
  rows.push({ name, file, a, ftData, ext, weight, expected, friction: a.f32(co + 0x18), star: a.f32(co + 0xe0), landingLag: a.f32(co + 0xe4) });
}
if (!ok) {
  for (const r of rows) console.error(`${r.name.padEnd(17)} weight ${r.weight}, weights.json ${r.expected}`);
  console.error("\nA weight did not come out as weights.json has it, so the offsets are read against the wrong base. Not printing the rest.");
  process.exit(1);
}
// Peach's turnip faces, in the order the replay numbers them (slippi-wiki SPEC.md at 71c6a39, "Turnip Faces").
const FACE_NAMES = ["Smile", "T Eyes", "Line Eyes", "Circle Eyes", "Upward Curve", "Wink", "Dot Eyes", "Stitch Face"];
const peach = rows.find((r) => r.name === "Peach");
const turnipArticle = peach.a.u32(peach.a.u32(peach.ftData + 0x48) + 4 * 1);
const turnipAttrs = peach.a.u32(turnipArticle + 0x4);
const turnipCount = peach.a.i32(turnipAttrs + 0x4);
const turnipCommon = peach.a.u32(turnipArticle + 0x0);
const turnipFall = { throwSpeedMul: peach.a.f32(turnipCommon + 0x4), fallSpeed: peach.a.f32(turnipCommon + 0x10), fallSpeedMax: peach.a.f32(turnipCommon + 0x14) };
if (turnipCount !== 8) {
  console.error(`Peach's turnip attributes give ${turnipCount} faces, not 8: the article or the offsets are wrong. Not printing them.`);
  process.exit(1);
}
const faces = FACE_NAMES.map((faceName, i) => ({ face: i, name: faceName, odds: peach.a.i32(turnipAttrs + 0x8 + 8 * i), damage: peach.a.i32(turnipAttrs + 0xc + 8 * i) }));
const itco = archive(files.has("ItCo.usd") ? "ItCo.usd" : "ItCo.dat");
const itemCommon = itco.u32(itco.roots.get("itPublicData"));
const thrownSpeedMul = itco.f32(itemCommon + 0x94);
const thrownAdd = itco.f32(itemCommon + 0x98);
if (asTurnipJson) {
  console.log(JSON.stringify({ lifetime: Number(peach.a.f32(turnipAttrs).toFixed(6)), thrownSpeedMul, thrownAdd, ...turnipFall, faces }));
  process.exit(0);
}
if (asStarJson) {
  console.log(JSON.stringify(Object.fromEntries(rows.map((r) => [r.name, Number(r.star.toFixed(6))]))));
  process.exit(0);
}
if (asLandingJson) {
  console.log(JSON.stringify(Object.fromEntries(rows.map((r) => [r.name, Number(r.landingLag.toFixed(6))]))));
  process.exit(0);
}
if (asJson) {
  const friction = Object.fromEntries(rows.map((r) => [r.name, Number(r.friction.toFixed(6))]));
  console.log(JSON.stringify(friction));
  process.exit(0);
}
console.log(`${header.subarray(0, 6).toString("latin1")}: every file's weight (co_attrs +0x88) matches src/data/weights.json\n`);
console.log("fighter             ground_friction (+0x18)   kirby_b_star_damage (+0xE0)   normal_landing_lag (+0xE4)");
for (const r of rows) console.log(`  ${r.name.padEnd(18)} ${r.friction.toFixed(6).padStart(10)}               ${r.star.toFixed(0).padStart(4)}                          ${r.landingLag.toFixed(0).padStart(2)}`);
const by = (name) => rows.find((r) => r.name === name);
const dk = by("Donkey Kong");
const ms = by("Marth");
const pr = by("Jigglypuff");
console.log("\nthe specials whose damage is computed as they run (ext_attr)");
console.log(`  Donkey Kong's Giant Punch   +2C max swings ${dk.a.i32(dk.ext + 0x2c)}, +30 damage a swing ${dk.a.i32(dk.ext + 0x30)}`);
console.log(`  Marth's Shield Breaker      +0 charge steps ${ms.a.i32(ms.ext + 0x0)}, +4 base ${ms.a.i32(ms.ext + 0x4)}, +8 a step ${ms.a.i32(ms.ext + 0x8)} (a step is 30 frames)`);
{
  const fe = by("Roy");
  console.log(`  Roy's Flare Blade          +0 charge steps ${fe.a.i32(fe.ext + 0x0)}, +4 base ${fe.a.i32(fe.ext + 0x4)}, +8 a step ${fe.a.i32(fe.ext + 0x8)} (Marth's offsets)`);
}
{
  const ys = by("Yoshi");
  console.log(`  Yoshi's Egg Roll           +C0 ${ys.a.f32(ys.ext + 0xc0)}, +C4 ${ys.a.f32(ys.ext + 0xc4)}: damage = (s32)(xC4 x (xC0 + |speed|)), at least 1`);
}
// The knockback armor a fighter's hit is cut by after every multiplier (ftCo_Damage.c at doldecomp cf1955f: kb_applied
// less the larger of dmg.armor0 and dmg.armor1, plus ftCommonData's metal_armor for a metal fighter, at least kb_min),
// cleared on a spawn (fighter.c) and armor1 on every state change: a Yoshi's double jump sets armor1 to his +8
// (ftYs_JumpAerial_Enter, ftCo_JumpAerial.c), a Bowser armor0 to his +0 (ftkoopa.c), a Nana armor0 to her +C8 on her
// death (ftNn_Init_OnDeath, ftnana.c). Read 8 Dec 2026.
{
  const ys = by("Yoshi"), kp = by("Bowser"), nn = by("Nana"), pp = by("Popo");
  console.log(`\nknockback armor (dmg.armor0 / armor1)\n  Yoshi's double jump +8 ${ys.a.f32(ys.ext + 0x8)}, Bowser +0 ${kp.a.f32(kp.ext + 0x0)}, Nana +C8 ${nn.a.f32(nn.ext + 0xc8)} (Popo's +C8 ${pp.a.f32(pp.ext + 0xc8)})`);
}
console.log(`  Jigglypuff's Rollout        +80 ${pr.a.f32(pr.ext + 0x80)}, +84 ${pr.a.f32(pr.ext + 0x84)}: damage = trunc(x84 x (x80 + |speed|)); +CC ${pr.a.f32(pr.ext + 0xcc)}, no hitbox below it`);
// The Blaster's shot speed, x14_FOX_BLASTER_VEL (ftFox/types.h at 79b13a3), which a shot fired from a throw is made
// with (it_8029C6CC, ftfoxspecialn.c): how far it goes on its first frame.
const fx = by("Fox");
const fc = by("Falco");
console.log(`  Fox's and Falco's Blaster   +14 shot speed ${fx.a.f32(fx.ext + 0x14)} and ${fc.a.f32(fc.ext + 0x14)} a frame`);
// Luigi's Green Missile (ftLuigiAttributes, ftLuigi/types.h at 79b13a3): the launch writes its hitbox's damage as it
// runs, chargeFrames x +14 + +10 (ftLg_SpecialS_Anim, ftColl_8007ABD0, ftluigispecials.c), chargeFrames starting at +8
// or 0 by the stick (ftLg_SpecialS_SetVars) and counting up a frame at a time while held, to +C at most; a misfire,
// one in +44, keeps its script's damage.
// Pikachu's Thunder Jolt (ftPikachuAttributes, ftPikachu/types.h at 79b13a3): the item kind his grounded and his aerial
// neutral special each fire, at +14 and +18 -- the kinds his articles 1 and 2 are registered as (ftpikachu.c).
const pk = by("Pikachu");
console.log(`  Pikachu's Thunder Jolt      +14 the grounded neutral special's item kind ${pk.a.i32(pk.ext + 0x14)}, +18 the aerial one's ${pk.a.i32(pk.ext + 0x18)}`);
const lg = by("Luigi");
console.log(`  Luigi's Green Missile       +4 smash ${lg.a.f32(lg.ext + 0x4)}, +8 starting charge ${lg.a.f32(lg.ext + 0x8)}, +C most charge ${lg.a.f32(lg.ext + 0xc)}, +10 base ${lg.a.f32(lg.ext + 0x10)}, +14 a frame ${lg.a.f32(lg.ext + 0x14)}, +44 misfire one in ${lg.a.f32(lg.ext + 0x44)}`);
// Mewtwo's Shadow Ball (ftMewtwoAttributes, ftMewtwo/types.h at 79b13a3): launched by it_802C53F0 with the charge his
// neutral special counted, (float)(u32) x2234_shadowBallCharge, against +0 as its most (ftmewtwospecialn.c), and dealing
// a whole number lerped between its article's special attributes +10 and +14 at charge / most (itmewtwoshadowball.c).
// His article 1 is the ball (ftmewtwo.c).
const mt = by("Mewtwo");
const ballAttrs = mt.a.u32(mt.a.u32(mt.a.u32(mt.ftData + 0x48) + 4 * 1) + 0x4);
console.log(`  Mewtwo's Shadow Ball        +0 most charge ${mt.a.f32(mt.ext + 0x0)}, +C iterations ${mt.a.i32(mt.ext + 0xc)}; the ball's +10 ${mt.a.f32(ballAttrs + 0x10)} to +14 ${mt.a.f32(ballAttrs + 0x14)}`);
for (const lk of [by("Link"), by("Young Link")]) {
  console.log(`  ${`${lk.name}'s down aerial`.padEnd(27)} +4C bounce ${lk.a.f32(lk.ext + 0x4c)}, +50 re-made after ${lk.a.f32(lk.ext + 0x50)}, +54 before ${lk.a.f32(lk.ext + 0x54)} (set at load), +58/+5C/+60 re-made damage ${lk.a.u32(lk.ext + 0x58)} ${lk.a.u32(lk.ext + 0x5c)} ${lk.a.u32(lk.ext + 0x60)}`);
}
console.log(`
Peach's turnip (article 1, itPeachTurnipAttributes): lifetime ${peach.a.f32(turnipAttrs)}, ${turnipCount} faces`);
for (const f of faces) console.log(`  ${String(f.face)} ${f.name.padEnd(13)} odds ${String(f.odds).padStart(4)}   damage ${f.damage}`);
console.log(`  its common attributes: throw-speed multiplier ${turnipFall.throwSpeedMul}, fall speed ${turnipFall.fallSpeed} a frame, at most ${turnipFall.fallSpeedMax}`);
console.log(`
a thrown item's hit (it_8026B1D4): the hitbox's damage + speed x ${thrownSpeedMul} (ItemCommonData +0x94) + ${thrownAdd} (+0x98), at least 1`);
