// The frame each throw lets go of its victim on, read first-hand off the disc.
//
// A throw lets go in its animation callback: ftCo_800DD724 (ftCo_Throw.c in doldecomp/melee at 79b13a3), run by
// every throw's Anim, clears throw_flags_b3 and, where it was set, releases the thrown fighter (ftCo_800DE2A8,
// ftCo_800DE7C0). The flag is set by the throw's own subaction script: command 20, ftAction_800718A4 (entry 10 of
// ftaction.c's ftAction_803C06E8; fighter commands start at id 10), whose index -- the word's low 26 bits, lb/types.h's
// set_throw_flags -- is 0 for throw_flags_b3 and 1 for throw_flags_b4, which turns the thrower round instead. So a
// throw's release frame is the animation frame its script runs command 20 with index 0 on. This walks every
// subaction of every fighter file as scripts/read-self-damage.mjs does -- following subroutine calls, returns and
// gotos and counting its timers -- and records each command 20 with index 0 and its frame. Other states run the
// command too (ftCo_CatchPull.c and ftCo_Attack100.c read the flag), so a reader takes the frame of the state it
// knows to be a throw.
//
// Read on 20 Oct 2026 off the user's disc (GALE01, v1.02), and again on 23 Oct 2026 with its loops walked: Peach's
// forward throw lets go on frame 15, Captain Falcon's down throw on 20, Sheik's forward throw on 24 and her down throw
// on 36 (scripts/dump-subaction.mjs prints each script whole). And the frames each throw fires a shot on (command 24,
// below), which only Fox's and Falco's carry: their back throws on 15, 18 and 21, up throws on 18, 20 and 24, down
// throws on 23, 25, 28 and 31. And, read on 24 Oct 2026, each shooting throw's timer commands (shotTimers): every one
// a 2, "wait until frame N", so a shot fires on the update whose timer -- N less the frame the stop before ran on, less
// the rate each update -- reaches 0, which on a throw at a whole rate is the update its counter reaches N.
//
// Usage: node scripts/read-throw-release.mjs <disc image> [--json]   (--json writes src/data/throw-release.json)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const [iso] = process.argv.slice(2);
const WRITE = process.argv.includes("--json");
if (!iso) {
  console.error("usage: node scripts/read-throw-release.mjs <disc image> [--json]");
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
const THROW_FLAG = 20;
// Command 24 sets throw_flags_b0 (ftAction_80071974, entry 14), which a Fox's or Falco's back, up and down throw fires a
// Blaster shot on (ftCheckThrowB0 in ftfoxspecialn.c at 79b13a3); other specials read it for their own projectiles, so
// it is kept only for the throws, by their subaction names.
const SHOT_FLAG = 24;
const THROW_NAMES = ["ThrowF", "ThrowB", "ThrowHi", "ThrowLw"];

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
const names = {};
const shots = {};
const timers = {};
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
  // ftData+0xC is one 24-byte entry per subaction, +0 its name, +0xC the script; ftData+0x14 the next array
  // (extract-hitboxes.mjs).
  const actions = u32(ftData + 0xc);
  const count = Math.floor((u32(ftData + 0x14) - actions) / 24);
  for (let s = 0; s < count; s++) {
    let cursor = u32(actions + s * 24 + 0xc);
    const stack = [];
    // Command 3 opens a loop of n passes and 4 closes it (lbcommand.c), as scripts/extract-hitboxes.mjs runs them. A
    // throw that hits its victim over and over before letting go is one: Jigglypuff's down throw is four passes of a
    // 1 thirteen frames apart, a 3 on frame 62 and the release on 63, which read with the loop walked once came out
    // 24 -- frames 24 to 62 taken for let go while the victim was still held (23 Oct 2026). Bowser's up throw (52, not
    // 24) and Ness's down throw (30, not 14) were the others among the throws.
    const loops = [];
    let frame = 0;
    // The script's own timer, as ftAction_80073240 (ft/ftaction.c at 79b13a3) runs it: each timer command in order --
    // 1 adds its value to the timer, 2 sets it to its value less the animation frame then (Command_01, Command_02,
    // lb/lbcommand.c) -- with the number of shots (command 24) after it before the next. Kept for the throws.
    const steps = [[0, 0, 0]];
    for (let step = 0; step < 600 && cursor > 0 && cursor + 4 <= dataEnd; step++) {
      const word = u32(cursor);
      const op = word >>> 26;
      if (op === 0) {
        if (!stack.length) break;
        cursor = stack.pop();
        continue;
      }
      if (op === 3) {
        loops.push({ body: cursor + 4, count: word & 0x3ffffff });
        cursor += 4;
        continue;
      }
      if (op === 4) {
        const top = loops[loops.length - 1];
        if (top && --top.count > 0) {
          cursor = top.body;
          continue;
        }
        loops.pop();
        cursor += 4;
        continue;
      }
      if (op === 1) frame += word & 0x3ffffff;
      if (op === 2) frame = word & 0x3ffffff;
      if (op === 1 || op === 2) steps.push([op, word & 0x3ffffff, 0]);
      if (op === SHOT_FLAG) steps[steps.length - 1][2]++;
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
      if (op === THROW_FLAG && (word & 0x3ffffff) === 0) {
        ((out[character] ??= {})[s] ??= []).push(frame);
        const namePointer = u32(actions + s * 24);
        let end = 0x20 + namePointer;
        while (data[end] !== 0) end++;
        (names[character] ??= {})[s] = data.subarray(0x20 + namePointer, end).toString("latin1").replace(/Ply\w+_Share_ACTION_|_figatree/g, "");
      }
      if (op === SHOT_FLAG) {
        const namePointer = u32(actions + s * 24);
        let end = 0x20 + namePointer;
        while (data[end] !== 0) end++;
        const subName = data.subarray(0x20 + namePointer, end).toString("latin1").replace(/Ply\w+_Share_ACTION_|_figatree/g, "");
        if (THROW_NAMES.includes(subName)) {
          ((shots[character] ??= {})[s] ??= []).push(frame);
          (timers[character] ??= {})[s] = steps;
        }
      }
      const length = op >= 10 ? FIGHTER_CMD_WORDS[op - 10] : GENERIC_WORDS[op];
      if (!length) break;
      cursor += length * 4;
    }
  }
}
for (const [character, subactions] of Object.entries(timers)) console.log(`${character} shot timers: ${Object.entries(subactions).map(([s, steps]) => `${s} ${steps.map(([op, v, n]) => `${op === 1 ? "+" : op === 2 ? "@" : ""}${v}${n ? "x" + n : ""}`).join(" ")}`).join("; ")}`);
for (const [character, subactions] of Object.entries(shots)) console.log(`${character} shots: ${Object.entries(subactions).map(([s, frames]) => `${s} ${frames.join("/")}`).join("; ")}`);
for (const [character, subactions] of Object.entries(out)) {
  console.log(`${character}: ${Object.entries(subactions).map(([s, frames]) => `${s} ${names[character][s]} ${frames.join("/")}`).join("; ")}`);
}
if (WRITE) {
  const target = path.join(here, "..", "src", "data", "throw-release.json");
  const doc = {
    source:
      "Read off the disc (GALE01, v1.02, the user's own dump) by scripts/read-throw-release.mjs: every command 20 with index 0 in every fighter's subaction scripts -- ftAction_800718A4, entry 10 of ftAction_803C06E8 (ft/ftaction.c in doldecomp/melee at 79b13a3), which sets throw_flags_b3, the flag ftCo_800DD724 (ftCo_Throw.c) lets go of a thrown fighter on. Keyed by character, then subaction (the submotion index src/framedata.mjs keys moves by), each entry the animation frames the command runs on.",
    read: "2026-10-23",
    characters: out,
    shots:
      "Every command 24 in a throw subaction (ThrowF, ThrowB, ThrowHi, ThrowLw) -- ftAction_80071974, entry 14 of ftAction_803C06E8, which sets throw_flags_b0, the flag a Fox's or Falco's throw fires a Blaster shot on (ftCheckThrowB0, ftFox/ftfoxspecialn.c at 79b13a3). Keyed as the release frames are.",
    shotFrames: shots,
    shotTimerNote:
      "Each shooting throw's script timer, as ftAction_80073240 (ft/ftaction.c at 79b13a3) runs it: its timer commands in order, each [op, value, shots] -- op 1 adds its value to the timer and 2 sets it to its value less the animation frame then (Command_01, Command_02, lb/lbcommand.c), the first entry the commands before any timer -- and the number of shots (command 24) after it before the next. The commands run on the update whose timer, less the animation rate each update, reaches 0 or under, in float32. Read on 2026-10-24.",
    shotTimers: timers,
  };
  fs.writeFileSync(target, JSON.stringify(doc, null, 2) + "\n");
  console.log(`wrote ${target}`);
}
