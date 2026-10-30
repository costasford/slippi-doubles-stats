// A fighter's projectiles, read first-hand off the disc: each article's special attributes and every state
// description's script, decoded for the hitboxes it makes and the damage they carry.
//
// A fighter's articles are its ftData's x48_items (ft/types.h at 79b13a3); each is an Article (it/types.h:
// x0 ItemAttr, x4 the special attributes, xC the state descriptions, an array of 0x10-byte ItemStateDesc whose
// +0xC is a script). A script runs as itanimlist.c's interpreter runs it (it_802799E4, at 79b13a3):
// each command is the top six bits of a word; 0-9 are the generic ones (lbcommand.c: 0 ends, 1 waits n
// frames, 2 waits until frame n, 3-4 loop, 5 calls a subroutine at the next word's address, 6 returns, 7
// goes to one, 8 waits out the animation), and 10 on are it_803F22A8[command - 10]: 10 spawns an effect
// (five words, it_80278F2C), 11 creates a hitbox (six, it_802790C0: the damage the first word's low 13 bits,
// times the item's xC40), 12 sets a live hitbox's damage (it_80279544), 13 its size, 14 clears one (it_80272560),
// 15 clears all four (it_802796C4 -> it_802725D4, it_2725.c), 16 is two words or three by its sub-op (it_8027978C),
// and 17-25 one word each. Commands 3 and 4 loop: printed as they stand, the body once.
//
// An item state is not a description. Each item kind's state table in the code (its ItemStateTable) gives
// every state the description it plays as its first field, and the disc does not record how many
// descriptions an article has -- read past the last, the entries are whatever lies beyond (the bomb's third
// "description" is its own Article). So each article is named with its count, read off the decomp's table:
// <article>:<count>. Samus's articles (ftsamus.c at 79b13a3): 0 the bomb, two descriptions, its states 0-2
// playing description 0 and its explosion, state 3, description 1 (it_803F7220, itsamusbomb.c); 1 the charge
// shot, nine, state n playing description n (it_803F7288, itsamuschargeshot.c) -- a launched charge shot
// enters state charge + 1, its charge clamped to 0-7 (it_802B5CBC), so each of states 1-8 carries one charge
// level's hitbox; 2 the missile, four, state n playing n (it_803F7340, itsamusmissile.c); 3 the grapple beam.
// (Read without counts on 12 Oct 2026, this printed entries past each array as "states" with no hitbox; the
// charge shot's and missile's figures were inside their arrays and stand.)
//
// Usage: node scripts/read-item-scripts.mjs <disc image> <fighter file, e.g. PlSs.dat> <article>:<count> [...]
// or the common items' archive, ItCo.usd, its articles numbered by item kind: ItCo.usd 12:5 is the Beam Sword.
// e.g. node scripts/read-item-scripts.mjs <iso> PlSs.dat 0:2 1:9 2:4
import fs from "node:fs";
import { ELEMENTS } from "./extract-hitboxes.mjs";

// A hitbox's element, by its number: HitElement's names (scripts/extract-hitboxes.mjs's ELEMENTS).
const ITEM_ELEMENTS = ELEMENTS;

const [iso, fileName, ...articleArgs] = process.argv.slice(2);
if (!iso || !fileName || !articleArgs.length || articleArgs.some((a) => !/^\d+:\d+$/.test(a))) {
  console.error("usage: node scripts/read-item-scripts.mjs <disc image> <fighter file> <article>:<descriptions> [...]");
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
const entry = files.get(fileName);
if (!entry) {
  console.error(`no ${fileName} on this disc`);
  process.exit(1);
}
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
const dataEnd = data.readUInt32BE(0x04);
const u32 = (o) => data.readUInt32BE(DATA + o);
const f32 = (o) => data.readFloatBE(DATA + o);
const valid = (o) => o > 0 && o + 4 <= dataEnd;
const ftData = [...roots].find(([n]) => n.startsWith("ftData"))?.[1];
// Or the common items (ItCo.usd on a US disc, ItCo.dat): the itPublicData root's common_items, +4 (Item_r13_Data,
// it/types.h at 79b13a3), an Article per item kind (it/forward.h: 12 the Beam Sword), read as a fighter's are.
const publicData = roots.get("itPublicData");
if (ftData == null && publicData == null) {
  console.error(`${fileName} has no ftData root and no itPublicData`);
  process.exit(1);
}

// Words per command, where it is fixed (16 is decoded where met).
const LENGTH = { 1: 1, 2: 1, 3: 1, 4: 1, 6: 1, 8: 1, 9: 1, 10: 5, 11: 6, 12: 1, 13: 1, 14: 1, 15: 1 };
for (let c = 17; c <= 25; c++) LENGTH[c] = 1;

function walk(start, out, depth = 0, seen = new Set()) {
  let at = start;
  let frame = 0;
  for (let step = 0; step < 400 && valid(at); step++) {
    if (seen.has(at)) return;
    seen.add(at);
    const w = u32(at);
    const op = w >>> 26;
    if (op === 0) return;
    if (op === 1) frame += w & 0x03ffffff;
    if (op === 2) frame = Math.max(frame, w & 0x03ffffff);
    if (op === 11) {
      const w1 = u32(at + 4);
      const w2 = u32(at + 8);
      const w3 = u32(at + 12);
      // The bone is word 0's bits 19-13, and the offset word 1's low half and word 2's halves, in 256ths (as
      // scripts/read-reflection-data.mjs reads them: it_802790C0, spawn_hitbox_1 and _2 in lb/types.h at 79b13a3).
      const offset = [(w1 << 16) >> 16, (w2 | 0) >> 16, (w2 << 16) >> 16].map((n) => (n / 256).toFixed(2)).join(", ");
      // Words 3 and 4's bitfields from the top bit, as spawn_hitbox_3 and it_create_hitbox_4 declare them (lb/types.h at
      // 79b13a3, read by it_802790C0): angle, growth and weight-set knockback; base knockback and element (ITEM_ELEMENTS).
      const w4 = u32(at + 16);
      // And word 4's last two bits, it_create_hitbox_4's x40_b3 and x40_b2, which it_802790C0 (it/itanimlist.c at
      // doldecomp master 598987c) copies to the HitCapsule as a fighter's create command copies hit_grounded and
      // hit_aerial (scripts/extract-hitboxes.mjs, readHitbox): ftColl_8007925C (ft/ftcoll.c) takes an item's hitbox
      // against a fighter only where (x40_b2 and the fighter is in the air) or (x40_b3 and on the ground). Printed
      // only where one is clear.
      const reaches = (w4 & 2 ? "" : ", hits nobody on the ground") + (w4 & 1 ? "" : ", hits nobody in the air");
      out.push(`f${frame} create hitbox ${(w >>> 23) & 7}: damage ${w & 0x1fff}, size ${((w1 >>> 16) / 256).toFixed(2)}, angle ${w3 >>> 23}, growth ${(w3 >>> 14) & 0x1ff}, weight-set ${(w3 >>> 5) & 0x1ff}, base ${w4 >>> 23}, element ${ITEM_ELEMENTS[(w4 >>> 18) & 31] ?? (w4 >>> 18) & 31}, bone ${(w >>> 13) & 0x7f}, offset (${offset})${reaches}`);
    }
    // A loop is printed as it stands, its body once, its frames those of the first pass: Young Link's bomb's explosion
    // makes its hitbox of 2 three times this way, a fresh one each pass (PlCl.dat article 0, description 2).
    if (op === 3) out.push(`f${frame} loop ${w & 0x03ffffff} times:`);
    if (op === 4) out.push(`f${frame} end of the loop (frames above are its first pass)`);
    if (op === 15) out.push(`f${frame} clear every hitbox`);
    if (op === 12) out.push(`f${frame} set hitbox ${(w >>> 23) & 7}'s damage to ${w & 0x1fff}`);
    if (op === 14) out.push(`f${frame} clear hitbox ${w & 7}`);
    if (op === 5 || op === 7) {
      const target = u32(at + 4);
      if (depth < 4 && valid(target)) walk(target, out, depth + 1, seen);
      if (op === 7) return;
      at += 8;
      continue;
    }
    if (op === 6) return;
    if (op === 16) {
      const sub = (w >>> 18) & 0xff;
      at += sub <= 2 || sub === 10 || sub === 11 ? 12 : 8;
      continue;
    }
    const length = LENGTH[op];
    if (!length) {
      out.push(`f${frame} command ${op} (${w.toString(16).padStart(8, "0")}), its length not known here -- stopping`);
      return;
    }
    at += length * 4;
  }
}

const items = ftData != null ? u32(ftData + 0x48) : u32(publicData + 4);
console.log(`${header.subarray(0, 6).toString("latin1")} ${fileName}`);
for (const [n, count] of articleArgs.map((a) => a.split(":").map(Number))) {
  const article = u32(items + 4 * n);
  if (!valid(article)) {
    console.log(`article ${n}: none`);
    continue;
  }
  const special = u32(article + 0x4);
  const attrs = [];
  for (let o = 0; o < 0x40 && valid(special) && valid(special + o); o += 4) attrs.push(`+${o.toString(16).toUpperCase()} ${Number(f32(special + o).toPrecision(6))}`);
  console.log(`\narticle ${n}: special attributes (as floats): ${attrs.join("  ")}`);
  const states = u32(article + 0xc);
  for (let s = 0; s < count && valid(states + s * 0x10 + 0xc); s++) {
    const script = u32(states + s * 0x10 + 0xc);
    if (!valid(script)) {
      console.log(`  description ${s}: no script`);
      continue;
    }
    const out = [];
    walk(script, out);
    console.log(`  description ${s}: ${out.length ? out.join("; ") : "no hitbox"}`);
  }
}
