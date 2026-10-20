// The damage a fighter's own move deals them, read first-hand off the disc.
//
// A fighter's subaction script is a command stream (scripts/extract-hitboxes.mjs says how it is laid out and
// walked). ftaction.c's command table (ftAction_803C06E8, ft/ftaction.c at 79b13a3) has, at index 41 -- command
// id 51, fighter commands starting at id 10 -- ftAction_80072BF4, which calls Fighter_TakeDamage_8006CC7C(fp,
// damage_amount): the fighter running the script takes that damage, with no hit and no hitlag. The command is one
// word, its low 26 bits the amount, signed (struct unk18 in lb/types.h at 79b13a3). This walks every subaction of
// every fighter file, following subroutine calls, returns and gotos and counting its timers, and records each
// command 51 with the animation frame it runs on.
//
// Read on 20 Oct 2026 off the user's disc (GALE01, v1.02), the subactions named as the disc names them: Mr. Game &
// Watch's SpecialS and SpecialAirS for Judge 1 (297, 306), 12 on frame 16; Roy's SpecialNEnd and SpecialAirNEnd (298,
// 302), 10 on frame 9; Kirby's PkSpecialN and PkSpecialAirN (461, 462), 1, and MsSpecialNEnd and MsSpecialAirNEnd (468,
// 472), 10; Pichu's forward smash, forward and down aerials, down-aerial landing, pummel, forward throw and every
// special, 1 to 3.
//
// Usage: node scripts/read-self-damage.mjs <disc image> [--json]   (--json writes src/data/self-damage.json)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [iso] = process.argv.slice(2);
const WRITE = process.argv.includes("--json");
if (!iso) {
  console.error("usage: node scripts/read-self-damage.mjs <disc image> [--json]");
  process.exit(1);
}
// The fighter files, keyed the way framedata.json keys them (scripts/build-framedata-disc.mjs).
const CHARACTERS = {
  PlMr: "Mario", PlFx: "Fox", PlCa: "Captain Falcon", PlDk: "Donkey Kong",
  PlKb: "Kirby", PlKp: "Bowser", PlLk: "Link", PlSk: "Sheik",
  PlNs: "Ness", PlPe: "Peach", PlPp: "Popo", PlNn: "Nana",
  PlPk: "Pikachu", PlSs: "Samus", PlYs: "Yoshi", PlPr: "Jigglypuff",
  PlMt: "Mewtwo", PlLg: "Luigi", PlMs: "Marth", PlZd: "Zelda",
  PlCl: "Young Link", PlDr: "Dr. Mario", PlPc: "Pichu",
  PlGw: "Mr. Game & Watch", PlGn: "Ganondorf", PlFe: "Roy", PlFc: "Falco",
};
// ftAction_803C0870: each fighter command's length in words, for ids 10 and up (scripts/extract-hitboxes.mjs).
const FIGHTER_CMD_WORDS = [5, 5, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 7, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 2, 1, 4];
// The generic commands (lbcommand.c): 5 calls a subroutine and 7 goes to one, each carrying a pointer word.
const GENERIC_WORDS = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 6: 1, 7: 2, 8: 1, 9: 1 };
const SELF_DAMAGE = 51;

const fd = fs.openSync(iso, "r");
const read = (offset, length) => {
  const buf = Buffer.alloc(length);
  fs.readSync(fd, buf, 0, length, offset);
  return buf;
};
const header = read(0, 0x440);
const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
const entryCount = fst.readUInt32BE(8);
const stringTable = entryCount * 12;
const nameAt = (nameOffset) => {
  let end = stringTable + nameOffset;
  while (fst[end] !== 0) end++;
  return fst.subarray(stringTable + nameOffset, end).toString("latin1");
};
const out = {};
for (let i = 1; i < entryCount; i++) {
  const at = i * 12;
  if (fst[at] === 1) continue;
  const name = nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]).replace(/\.dat$/, "");
  const character = CHARACTERS[name];
  if (!character) continue;
  const data = read(fst.readUInt32BE(at + 4), fst.readUInt32BE(at + 8));
  const dataEnd = data.readUInt32BE(4);
  const rootStart = 0x20 + dataEnd + data.readUInt32BE(8) * 4;
  const rootCount = data.readUInt32BE(12);
  const strings = rootStart + (rootCount + data.readUInt32BE(16)) * 8;
  let ftData = null;
  for (let r = 0; r < rootCount; r++) {
    const nameOffset = data.readUInt32BE(rootStart + r * 8 + 4);
    let end = strings + nameOffset;
    while (data[end] !== 0) end++;
    if (data.subarray(strings + nameOffset, end).toString("latin1").startsWith("ftData")) ftData = data.readUInt32BE(rootStart + r * 8);
  }
  if (ftData === null) continue;
  const u32 = (o) => data.readUInt32BE(0x20 + o);
  // ftData+0xC is one 24-byte entry per subaction, +0xC the script; ftData+0x14 the next array (extract-hitboxes.mjs).
  const actions = u32(ftData + 0xc);
  const count = Math.floor((u32(ftData + 0x14) - actions) / 24);
  for (let s = 0; s < count; s++) {
    let cursor = u32(actions + s * 24 + 0xc);
    const stack = [];
    let frame = 0;
    for (let step = 0; step < 600 && cursor > 0 && cursor + 4 <= dataEnd; step++) {
      const word = u32(cursor);
      const op = word >>> 26;
      if (op === 0) {
        if (!stack.length) break;
        cursor = stack.pop();
        continue;
      }
      if (op === 1) frame += word & 0x3ffffff;
      if (op === 2) frame = word & 0x3ffffff;
      if (op === 5) {
        if (stack.length > 8) break;
        stack.push(cursor + 8);
        cursor = u32(cursor + 4);
        continue;
      }
      if (op === 6) {
        if (!stack.length) break;
        cursor = stack.pop();
        continue;
      }
      if (op === 7) {
        cursor = u32(cursor + 4);
        continue;
      }
      if (op === SELF_DAMAGE) ((out[character] ??= {})[s] ??= []).push({ frame, damage: ((word & 0x3ffffff) << 6) >> 6 });
      const length = op >= 10 ? FIGHTER_CMD_WORDS[op - 10] : GENERIC_WORDS[op];
      if (!length) break;
      cursor += length * 4;
    }
  }
}
for (const [character, subactions] of Object.entries(out)) {
  console.log(`${character}: ${Object.entries(subactions).map(([s, list]) => `${s} ${list.map((e) => `${e.damage} on frame ${e.frame}`).join(", ")}`).join("; ")}`);
}
if (WRITE) {
  const target = path.join(here, "..", "src", "data", "self-damage.json");
  const doc = {
    source:
      "Read off the disc (GALE01, v1.02, the user's own dump) by scripts/read-self-damage.mjs: every command 51 in every fighter's subaction scripts, the command that calls Fighter_TakeDamage_8006CC7C on the fighter running it (ftAction_80072BF4, index 41 of ftAction_803C06E8, ft/ftaction.c in doldecomp/melee at 79b13a3), its amount the low 26 bits, signed. Keyed by character, then subaction (the submotion index src/framedata.mjs keys moves by), each entry the animation frame the command runs on and the damage.",
    read: "2026-10-20",
    characters: out,
  };
  fs.writeFileSync(target, JSON.stringify(doc, null, 2) + "\n");
  console.log(`wrote ${target}`);
}
