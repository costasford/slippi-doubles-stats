// How fast a thrown item leaves the hand, read first-hand off the disc.
//
// A fighter throwing an item (ftCo_80095D5C, ft/kinds/ftCommon/ftCo_ItemThrow.c at 79b13a3) gives it the throw motion's
// speed from a table of three floats a motion -- speed, angle, scale -- that Fighter_LoadCommonData (ft/fighter.c) takes
// from PlCo.dat's one root, ftLoadCommonData, as its second pointer (item_throw), indexed from ftCo_MS_LightThrowF; times
// the fighter's item_throw_velocity_multiplier (co_attrs +0xB0, ft/types.h), unless the throw's own command overrides the
// speed or the angle. The item takes that velocity times its own ItemAttr x4_throw_speed_mul (it_80273748,
// it/it_2725.c). The motion's scale, times the fighter's heavy_throw_velocity_multiplier (+0xB4), is handed to the item as
// xC44 (Item_8026AD20, it/item.c), which entering its thrown state with ITEM_DROP_UPDATE makes xC40, the multiplier a
// script's hitbox is made with (it_802790C0). An item's ItemAttr also carries its fall speed (+0x10) and the most it falls
// at (+0x14).
//
// The read checks itself: every fighter's co_attrs +0x88 is its weight, and must come out at src/data/weights.json's
// figure; and PlCo.dat must hold one root. If either fails, nothing is printed.
//
// Usage: node scripts/read-item-throw.mjs <disc image> [--json]
//   --json prints the table as src/data/item-throw.json holds it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const iso = process.argv[2];
const asJson = process.argv.includes("--json");
if (!iso || iso.startsWith("--")) {
  console.error("usage: node scripts/read-item-throw.mjs <disc image> [--json]");
  process.exit(1);
}
const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};

// The file system table and an HSD archive's roots, as scripts/read-fighter-attributes.mjs reads them.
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
  return { u32: (o) => data.readUInt32BE(DATA + o), f32: (o) => data.readFloatBE(DATA + o), roots, rootCount };
}

let ok = true;
// The throw motions, in the order the table holds them from ftCo_MS_LightThrowF (94; ft/kinds/ftCommon/forward.h).
const MOTIONS = ["LightThrowF", "LightThrowB", "LightThrowHi", "LightThrowLw", "LightThrowDash", "LightThrowDrop", "LightThrowAirF", "LightThrowAirB", "LightThrowAirHi", "LightThrowAirLw", "HeavyThrowF", "HeavyThrowB", "HeavyThrowHi", "HeavyThrowLw", "LightThrowF4", "LightThrowB4", "LightThrowHi4", "LightThrowLw4", "LightThrowAirF4", "LightThrowAirB4", "LightThrowAirHi4", "LightThrowAirLw4", "HeavyThrowF4", "HeavyThrowB4", "HeavyThrowHi4", "HeavyThrowLw4"];
const LIGHT_THROW_F = 94;
const plco = archive("PlCo.dat");
if (plco.rootCount !== 1) ok = false;
const itemThrow = plco.u32(plco.roots.get("ftLoadCommonData") + 4);
const motions = {};
MOTIONS.forEach((name, i) => {
  const at = itemThrow + i * 12;
  motions[LIGHT_THROW_F + i] = { name, speed: plco.f32(at), angle: (plco.f32(at + 4) * 180) / Math.PI, scale: plco.f32(at + 8) };
});

const FILES = {
  Mario: "PlMr.dat", Fox: "PlFx.dat", "Captain Falcon": "PlCa.dat", "Donkey Kong": "PlDk.dat", Kirby: "PlKb.dat", Bowser: "PlKp.dat",
  Link: "PlLk.dat", Sheik: "PlSk.dat", Ness: "PlNs.dat", Peach: "PlPe.dat", Popo: "PlPp.dat", Nana: "PlNn.dat", Pikachu: "PlPk.dat",
  Samus: "PlSs.dat", Yoshi: "PlYs.dat", Jigglypuff: "PlPr.dat", Mewtwo: "PlMt.dat", Luigi: "PlLg.dat", Marth: "PlMs.dat", Zelda: "PlZd.dat",
  "Young Link": "PlCl.dat", "Dr. Mario": "PlDr.dat", Falco: "PlFc.dat", Pichu: "PlPc.dat", "Mr. Game & Watch": "PlGw.dat", Ganondorf: "PlGn.dat", Roy: "PlFe.dat",
};
const weights = JSON.parse(fs.readFileSync(path.join(here, "..", "src", "data", "weights.json"), "utf8")).weights;
const fighters = {};
const ftData = {};
for (const [name, file] of Object.entries(FILES)) {
  const a = archive(file);
  const root = [...a.roots].find(([n]) => n.startsWith("ftData"))[1];
  const co = a.u32(root);
  const expected = weights[name] ?? weights[name === "Popo" || name === "Nana" ? "Ice Climbers" : name];
  if (expected == null || Math.abs(a.f32(co + 0x88) - expected) > 1e-4) ok = false;
  fighters[name] = { itemThrow: a.f32(co + 0xb0), heavyThrow: a.f32(co + 0xb4) };
  ftData[name] = { a, root };
}

// The items read: a fighter's article (ftData +0x48, the article table), or a common item from ItCo's itPublicData
// common_items by kind; each Article's first pointer is its ItemAttr.
const itemAttr = (a, article) => {
  const attr = a.u32(article);
  return { throwSpeedMul: a.f32(attr + 0x4), fall: a.f32(attr + 0x10), fallMax: a.f32(attr + 0x14) };
};
const fighterArticle = (name, n) => {
  const { a, root } = ftData[name];
  return itemAttr(a, a.u32(a.u32(root + 0x48) + 4 * n));
};
const itco = archive(files.has("ItCo.usd") ? "ItCo.usd" : "ItCo.dat");
const commonItem = (kind) => itemAttr(itco, itco.u32(itco.u32(itco.roots.get("itPublicData") + 4) + 4 * kind));
const items = {
  99: { name: "Peach's turnip (PlPe.dat article 1)", ...fighterArticle("Peach", 1) },
  58: { name: "Link's bomb (PlLk.dat article 0)", ...fighterArticle("Link", 0) },
  59: { name: "Young Link's bomb (PlCl.dat article 0)", ...fighterArticle("Young Link", 0) },
  7: { name: "Mr. Saturn (ItCo common item 7)", ...commonItem(7) },
  12: { name: "Beam Sword (ItCo common item 12)", ...commonItem(12) },
};

if (!ok) {
  console.error("the self-check failed (a weight, or PlCo.dat's root): not printing.");
  process.exit(1);
}
if (asJson) {
  console.log(
    JSON.stringify(
      {
        source: "Read off the disc (Super Smash Bros. Melee v1.02, the user's own dump) by scripts/read-item-throw.mjs: PlCo.dat's ftLoadCommonData +4, the item-throw table (Fighter_LoadCommonData, ft/fighter.c at 79b13a3), three floats a motion from ftCo_MS_LightThrowF; each fighter's co_attrs +0xB0 and +0xB4 (item_throw_velocity_multiplier, heavy_throw_velocity_multiplier, ft/types.h); each item's ItemAttr +0x4, +0x10 and +0x14 (x4_throw_speed_mul, its fall and its fall's top, it/types.h).",
        note: "A thrown item leaves at the motion's speed times its thrower's itemThrow (ftCo_80095D5C, ftCo_ItemThrow.c) times its own throwSpeedMul (it_80273748, it/it_2725.c), at the motion's angle in degrees, unless the throw's command overrides them; its hitbox's damage is made times the motion's scale times the thrower's heavyThrow (Item_8026AD20, it/item.c, xC44; it_802790C0).",
        motions,
        fighters,
        items,
      },
      null,
      2,
    ),
  );
} else {
  console.log("item-throw table (PlCo.dat ftLoadCommonData +4):");
  for (const [id, m] of Object.entries(motions)) console.log(`  ${id} ${m.name.padEnd(18)} speed ${m.speed.toFixed(4)}  angle ${m.angle.toFixed(2)}  scale ${m.scale.toFixed(4)}`);
  console.log("fighters (co_attrs +0xB0, +0xB4):");
  for (const [name, f] of Object.entries(fighters)) console.log(`  ${name.padEnd(17)} itemThrow ${f.itemThrow}  heavyThrow ${f.heavyThrow}`);
  console.log("items (ItemAttr +0x4, +0x10, +0x14):");
  for (const [kind, it] of Object.entries(items)) console.log(`  ${kind.padStart(3)} ${it.name.padEnd(40)} throwSpeedMul ${it.throwSpeedMul}  fall ${it.fall}  fallMax ${it.fallMax}`);
}
