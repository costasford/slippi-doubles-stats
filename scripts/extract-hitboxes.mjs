// Read a character's hitboxes out of the game's own files.
//
// Everything this project fits damage against is second-hand: SSBWiki's
// moveset tables and libmelee's csv, both of them somebody's transcription of
// the hitbox events inside Pl__.dat. Those files can be read directly, and the
// decompilation says exactly how. See docs/hitbox-data-from-the-disc.md.
//
// The route, all of it named in the decompilation:
//
//   Pl__.dat is an HSD archive — 0x20 header, data block, relocation table,
//   root nodes, string table. Its single root for a fighter is named ftData<X>
//   and is a `struct ftData` (src/melee/ft/types.h).
//
//   ftData+0xC is an array of `Fighter_WaitAnimData`, one entry per motion
//   state, 24 bytes each, and it is the one framedata.json's subactionIndex
//   counts against — 187 of 187 named moves across four characters match its
//   names and none match the array at ftData+0x14, which holds a different
//   set of animations. Reading both and letting +0x14 win, as this did at
//   first, overwrote real entries at low indices with unrelated ones.
//       x0 char* archive symbol     x4 s32 animation offset
//       x8 s32 animation size       xC CmdUnion* the subaction script
//       x10 s32 flags               x14 the resolved animation pointer
//
//   `struct ftData` states no length for the array, so it comes from the
//   file: the two arrays are adjacent allocations in the data block, so the
//   first one holds (ftData+0x14 - ftData+0xC) / 24 entries. That divides
//   exactly for all 27 files, and for eighteen of them the count it gives is
//   exactly one more than the highest subactionIndex the vendored
//   transcription ever recorded — two independent derivations of the same
//   number. Entries inside it may be blank; a blank one is an unused motion
//   state, not the end of the array.
//
//   The script is a command stream. Each command's first six bits are its id.
//   Ids under 10 are the generic ones from lbcommand.c — timers, loops,
//   subroutine, return, goto — one word each, except Subroutine and Goto which
//   carry a pointer word. Ids from 10 up are the fighter commands in
//   ftaction.c, whose lengths in words are ftAction_803C0870[id - 10].
//
//   Id 11 creates a hitbox (ftAction_8007121C), five words, laid out by
//   `spawn_hitbox_0..4` in src/melee/lb/types.h — damage, angle, knockback
//   growth, weight-set knockback, base knockback, element, size, offsets, and
//   the flags only_hit_grabbed, ignore_thrown_fighters, clank and rebound --
//   and, from 30 Oct 2026, hit_grounded and hit_aerial.
//
// Pointers inside the file are stored as offsets from the start of the data
// block; the relocation table is the list of places holding one.
//
// Usage: node scripts/extract-hitboxes.mjs <PlXx.dat> [--states 341,342]

import fs from "node:fs";
import { pathToFileURL } from "node:url";

const DATA = 0x20;
const ENTRY_SIZE = 24;
const CREATE_HITBOX = 11;
// "Adjust Hitbox Damage", documented as code 12 in ftaction.c above
// ftAction_8007162C: three bits of hitbox id then twenty-three of damage. A
// move that creates a hitbox and then changes its damage deals both values,
// and reading only the create command misses the smaller one.
// Read deliberately, and deliberately not used. A move that creates a hitbox
// and then adjusts it deals both values, so counting the adjusted one ought to
// be more complete — and including it drops agreement with the vendored data
// from 91.90% to 90.91%, which says the vendored source does not model it
// either. Two transcriptions sharing a blind spot is not evidence the blind
// spot is correct; it is a thing to settle against a third source before
// either is trusted on a move that uses this command.
const ADJUST_HITBOX_DAMAGE = 12;
// ftAction_803C0870, lengths in words for ids 10 and up. It has exactly 49
// entries, so 58 is the highest command there is and anything above it means
// the walk has lost its place.
//
// Transcribed by hand the first time with an extra 1 inserted at index 44,
// which shifted every length after it: command 56 read as 3 words where it is
// 2, and command 58 as 1 word where it is 4. Both appear in real moves, and
// the effect is that the walk lands mid-command and reads payload words as
// command headers. It is why Donkey Kong's and Game & Watch's down smashes,
// Pichu's up smash and Ganondorf's up tilt all came back with no hitbox at
// all: the walk fell off the rails a command or two before reaching one.
const FIGHTER_CMD_WORDS = [
  5, 5, 1, 1, 1, 1, 1, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 3, 1, 1, 1, 7, 4, 1, 1, 1, 1,
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 2, 1, 4,
];
// The generic commands, from lbcommand.c. Their values are the low 26 bits.
//   Command_01 SynchronousTimer   info->timer += value        wait value frames
//   Command_02 AsynchronousTimer  info->timer = value - frame_count
//                                                             wait until frame value
//   Command_03 SetLoop            pushes the next command and a count
//   Command_04 ExecuteLoop        decrements, jumps back while the count holds
//   Command_08 SetTimerAnimation  info->timer = F32_MAX       wait out the animation
const SYNC = 1;
const ASYNC = 2;
const SET_LOOP = 3;
const EXEC_LOOP = 4;
const WAIT_FOR_ANIM = 8;
const VALUE_MASK = 0x03ffffff;

// Clears every hitbox the fighter has out. ftaction.c's command table is
// ordered from id 10, and its seventh entry is ftAction_800717D8, whose whole
// body is ftColl_8007AFF8(gobj) -- which loops the fighter's x914 hitbox array
// calling lbColl_80008428 on each. It takes no operand, which is why it is one
// word. The position is checkable rather than assumed: the same table's second
// and third entries are the create-hitbox and set-hitbox-damage commands,
// both already identified from the data.
//
// This is the command whose absence kept hit windows second-hand. With it, a
// window is the frames between a create and the clear that ends it, and the
// frames come from the timers above.
const CLEAR_HITBOXES = 16;

// Sets the hitbox a THROW releases its victim with, which is a different thing from the
// hitboxes above and was being walked past.
//
// The id: ftaction.c's handler table runs from 10, and ftAction_80071E04 -- the only
// function that writes set_throw_hitbox_0, _1 and _2 -- is its twenty-fifth entry, so
// the id is 34 and FIGHTER_CMD_WORDS says three words. lb/types.h gives the layout:
//
//   word 0   opcode:6   idx:3    damage:23
//   word 1   unk0:9     hit_x24:9   hit_x28:9
//   word 2   hit_x2C:9  element:4   sfx_severity:3   sfx_kind:4
//
// The handler writes those onto a HitCapsule at +0C damage, +20 kb_angle, +24, +28,
// +2C and +30 element -- the same offsets the create-hitbox command writes, and
// readHitbox below already names +24, +28 and +2C as knockback growth, weight-set and
// base knockback on a decode that agreed with the vendored data on 705 of 745 moves.
// So unk0 is the angle and the three that follow are those three, in that order.
//
// Two differences from a create: element is four bits here rather than five, and damage
// is twenty-three rather than ten.
//
// Kept apart from `hitboxes` on purpose. A throw's release is not a spatial hitbox --
// it has no bone, no size and no offsets, and it applies to whoever is already held --
// so folding it in would put a shape with no position into every rule that asks where a
// hitbox reached.
const SET_THROW_HITBOX = 34;

// Starts a smash attack's charge. ftAction_80073008 is the table's forty-seventh entry,
// so the id is 56, and FIGHTER_CMD_WORDS says two words. lb/types.h gives the layout:
//
//   word 0   opcode:6   charge_frames:10   charge_rate:16      (smash_charge_0)
//   word 1   color_anim:8   24 unused                          (smash_charge_1)
//
// The handler passes charge_rate * 0.003906 -- ~~charge_rate / 256~~ *not quite: 0.003906
// in float32 is short of 1 / 256, so 350 gives 1.3671, not 1.3671875 (OUTSTANDING.md 7a,
// "The smash charge's own arithmetic -- built")* -- to ftCo_800DEE84 as the damage
// multiplier a full charge reaches, and charge_frames as the frames that takes.
// ftCo_800DEEB8 (ft_0DF0.c) then scales a released smash's damage by (multiplier - 1) *
// (frames charged / charge_frames) + 1, and charging sets the animation rate to 0 -- which
// is why a charge shows in a replay as the animation counter holding still. Read from the
// disc so the constants are first-hand; `frame` is the animation frame the command runs on,
// the frame the charge holds at.
const SMASH_CHARGE = 56;

// Subroutine and Goto carry a pointer in a second word.
const SUBROUTINE = 5;
// Return ends the stream it is in and hands control back to the caller.
// Walking past it reads whatever script happens to sit next in the file: that
// is what put a 2% hitbox belonging to another move into all nine of Game &
// Watch's Judge numbers.
const RETURN = 6;
const GOTO = 7;
const GENERIC_WITH_POINTER = new Set([SUBROUTINE, GOTO]);

// Hitbox element, the low bits of spawn_hitbox_4 after base knockback: HitElement's names, lower-cased, in its order
// (lb/forward.h at 79b13a3) -- Nap a sleep of 103 frames, Sleep of 412, Scball the Screw Attack's, Leadead a ReDead's
// grab. Named until 24 Oct 2026 from index 5 on by some other ordering -- Ice as "darkness", Nap "screw", Sleep "poison",
// Catch "sleep", Disable "grounded", Lipstick "disabled", Leadead "ice", and Ground, Cape, Inert, Dark and Scball by
// their numbers -- against which the disc's own moves bear the decomp out: index 8 is every grab and Captain Falcon's
// dive, 6 Jigglypuff's Sing, 4 the Marios' coin punch, 10 Mario's cape and Dr. Mario's sheet, 13 Mewtwo's attacks.
export const ELEMENTS = ["normal", "fire", "electric", "slash", "coin", "ice", "nap", "sleep", "catch", "ground", "cape", "inert", "disable", "dark", "scball", "lipstick", "leadead"];

/**
 * Every hitbox a character's file creates, keyed by subaction index.
 *
 * `onCommand`, where given, is called as the walk reaches each fighter command (ids 10 and up) of each subaction's
 * script, with (subaction index, { id, offset, frame, word, hitbox }): `frame` the frame the walk below puts it on, the
 * one its windows are measured in, and `hitbox` a create command's decoded fields (readHitbox, below), null for any
 * other. It changes nothing the walk returns; scripts/read-hitbox-slots.mjs reads the commands that touch a fighter's
 * hitbox slots through it, so that its frames are this walk's own (31 Oct 2026).
 *
 * @param {Buffer} data the contents of one Pl__.dat
 * @returns {{ rootName: string, count: number, subactions: Map<number, object[]>, scripts: Map<number, object>, names: Map<number, string> }}
 */
export function extractHitboxes(data, { onCommand = null } = {}) {
  const dataSize = data.readUInt32BE(0x04);
  const relocCount = data.readUInt32BE(0x08);
  const rootCount = data.readUInt32BE(0x0c);
  const refCount = data.readUInt32BE(0x10);
  const relocStart = DATA + dataSize;
  const rootStart = relocStart + relocCount * 4;
  const strStart = rootStart + (rootCount + refCount) * 8;

  const at = (offset) => DATA + offset;
  const str = (offset) => {
    let end = strStart + offset;
    while (end < data.length && data[end] !== 0) end++;
    return data.subarray(strStart + offset, end).toString("latin1");
  };
  const symbol = (offset) => {
    let end = at(offset);
    while (end < relocStart && data[end] !== 0) end++;
    return data.subarray(at(offset), end).toString("latin1");
  };

  let rootOffset = null;
  let rootName = null;
  for (let i = 0; i < rootCount; i++) {
    const entry = rootStart + i * 8;
    const name = str(data.readUInt32BE(entry + 4));
    if (name.startsWith("ftData")) {
      rootOffset = data.readUInt32BE(entry);
      rootName = name;
    }
  }
  if (rootOffset === null) return null;

  const relocated = new Set();
  for (let i = 0; i < relocCount; i++) relocated.add(data.readUInt32BE(relocStart + i * 4));

  const bits = (word, from, width) => (word >>> (32 - from - width)) & ((1 << width) - 1);
  const signed = (value, width) => (value & (1 << (width - 1)) ? value - (1 << width) : value);
  const readHitbox = (offset) => {
    const w0 = data.readUInt32BE(offset);
    const w1 = data.readUInt32BE(offset + 4);
    const w2 = data.readUInt32BE(offset + 8);
    const w3 = data.readUInt32BE(offset + 12);
    const w4 = data.readUInt32BE(offset + 16);
    return {
      id: bits(w0, 6, 3),
      hitGroup: bits(w0, 9, 3),
      // The command's own bit 12, spawn_hitbox_0.only_hit_grabbed in lb/types.h, and not what the game holds the hitbox
      // to: ftAction_8007121C (ft/ftaction.c at 79b13a3) never reads it, and stores hit_grabbed_victim_only, which
      // ftColl_80078C70 alone checks, from byte 1 bit 4 of the word after the five-word command -- the next command's
      // bit 12, a wait's clear one, or the next hitbox's own where one follows. Set here on 25 of the 26 pummels; the
      // game holds none of them to the fighter held but Peach's first two (read over the disc in scratch, 28 Oct 2026,
      // .cache/debug/wf-f8599-grabflag.mjs; OUTSTANDING.md 8f, and 2e's "A pummel landing as its pummeler is knocked
      // loose").
      onlyHitGrabbed: bits(w0, 12, 1) === 1,
      bone: bits(w0, 13, 8),
      damage: bits(w0, 22, 10),
      size: bits(w1, 0, 16) / 256,
      zOffset: signed(bits(w1, 16, 16), 16) / 256,
      yOffset: signed(bits(w2, 0, 16), 16) / 256,
      xOffset: signed(bits(w2, 16, 16), 16) / 256,
      angle: bits(w3, 0, 9),
      knockbackGrowth: bits(w3, 9, 9),
      weightSetKnockback: bits(w3, 18, 9),
      // Bit 28 is byte 0xF bit 4 of the five-word command, the bit lb/types.h's spawn_hitbox_skip names xF_b4 (fifteen
      // bytes, then the bits, packed from the top as every field here is), which ftAction_8007121C (ft/ftaction.c at
      // 79b13a3) reads only to skip the command where the fighter's x1064_thrownHitbox has no owner (ftColl_8007B8CC
      // sets it to the grabber): the box is made only on a fighter thrown (OUTSTANDING.md 2e, "A thrown body's own
      // hitbox, read off the disc"). The data bears the mapping out: the 135 hitboxes src/data/framedata-disc.json
      // flags are the DamageFly scripts' body hitbox and nothing else, each a 6, five scripts for each of its 27
      // fighters, Nana's among them (counted 29 Oct 2026; OUTSTANDING.md 8f). The name is the decompilers'
      // spawn_hitbox_3.ignore_thrown_fighters, not what the game does.
      ignoreThrownFighters: bits(w3, 28, 1) === 1,
      clank: bits(w3, 30, 1) === 1,
      rebound: bits(w3, 31, 1) === 1,
      baseKnockback: bits(w4, 0, 9),
      element: ELEMENTS[bits(w4, 9, 5)] ?? String(bits(w4, 9, 5)),
      // The last two bits of the command, spawn_hitbox_4's hit_grounded and hit_aerial (lb/types.h at doldecomp
      // master 598987c: base knockback 9, element 5, shield damage 8, sfx severity 3 and kind 5, then these two).
      // ftAction_8007121C (ft/ftaction.c) copies them to the HitCapsule's x40_b3 and x40_b2, and ftColl_80078C70
      // (ft/ftcoll.c), the fighter-hits-fighter loop, takes a hitbox against a victim only where (x40_b2 and the
      // victim's ground_or_air is GA_Air) or (x40_b3 and it is GA_Ground); the grab loop, ftColl_80078A2C, and
      // ftColl_8007925C's item loop test the same pair (ft/ftcoll.c at 598987c). Most hitboxes carry both; a few carry
      // one -- Jigglypuff's down aerial's 270-degree boxes ground only and its 30-degree boxes air only, Fox's up
      // tilt's 12 ground only and its 9 at 84 degrees air only (its two 9s at 80 hit both; PlFx.dat subaction 58) (read
      // off the disc in scratch first, .cache/debug/opDv-hbflags.mjs, 30 Oct 2026).
      hitGrounded: bits(w4, 30, 1) === 1,
      hitAerial: bits(w4, 31, 1) === 1,
    };
  };

  const readThrowHitbox = (offset) => {
    const w0 = data.readUInt32BE(offset);
    const w1 = data.readUInt32BE(offset + 4);
    const w2 = data.readUInt32BE(offset + 8);
    return {
      id: bits(w0, 6, 3),
      damage: bits(w0, 9, 23),
      angle: bits(w1, 0, 9),
      knockbackGrowth: bits(w1, 9, 9),
      weightSetKnockback: bits(w1, 18, 9),
      baseKnockback: bits(w2, 0, 9),
      element: ELEMENTS[bits(w2, 9, 4)] ?? String(bits(w2, 9, 4)),
    };
  };

  // Runs the script rather than reading it.
  //
  // Which frames a hitbox is out on is not written down anywhere in the file.
  // It is the state of a small program: the timers move an animation frame
  // counter, create-hitbox puts a hitbox in one of the fighter's slots, and
  // clear-hitboxes takes them all back out again. So the frames come from
  // executing the thing, which also means following Subroutine and Goto and
  // going round loops the number of times the loop says.
  //
  // Following Subroutine rather than stepping over it was already necessary
  // for the damages -- most multi-hit moves and nearly all specials keep their
  // hitboxes in one, and skipping them lost 222 of 708 moves. Loops are new
  // here, and they matter for the same reason: a move that hits every few
  // frames is a loop around one create and one clear, and walking it once
  // gives one window where the move has eight.
  //
  // A create-hitbox command is reported once however many times it executes,
  // in the order first reached, so the damages this returns are exactly the
  // damages the plain walk returned. Its windows are one per execution.
  const MAX_STEPS = 20000;
  const MAX_STACK = 32;
  // How many windows one create-hitbox command may contribute. Some loops
  // are not really loops: Mewtwo's Shadow Ball charge is written as SetLoop
  // with a count in the thousands, because it runs until the player lets go
  // of B, and running it out gave that one subaction 3,333 windows reaching
  // frame 16,662. Its windows repeat, so the first several describe the move
  // and the rest are noise. Sheik's rapid jab, the longest real case, needs
  // six. The walk itself is not cut short, so the damages are untouched.
  // *(Superseded in part, 14 Nov 2026: not a SetLoop -- subactions 296 and 297 of
  // PlMt.dat loop by a goto back to their create, 301 and 302 going to them, and
  // the 3,333 windows are MAX_STEPS cut over the goto's six-command cycle, about
  // (20,000 - 4) / 6, five frames each; the script-clock review, wf_569a4136-c99,
  // .cache/debug/gw343/verify/decomp/.)*
  const MAX_WINDOWS = 16;
  const runScript = (start, index) => {
    const order = [];
    const byOffset = new Map();
    const live = new Map();
    const stack = [];
    const throwHitboxes = [];
    let smashCharge = null;
    // The script starts before the animation's first frame, not on it. A
    // Sync of 5 issued at the top therefore lands on frame 4, and an Async of
    // 4 still lands on 4 because it names the frame it waits for.
    //
    // Samus's forward aerial is what shows it: SetLoop 4 over Sync 5, create,
    // Sync 2, clear. From frame 0 that gives 5-6, 12-13, 19-20, 26-27, and
    // over 301 real hits it lands on 4, 5, 11, 12, 18, 19, 25, 26, 30 and 31 --
    // which is what starting at -1 produces, and what SSBWiki lists. Every
    // move already confirmed here is led by an Async and is untouched by it:
    // the rapid jabs, both pummels, Link's up aerial, Captain Falcon's up
    // aerial, Kirby's neutral aerial.
    let frame = -1;
    let offset = start;
    let loopsBackAt = null;
    let truncated = false;

    // A window carries the damage that was on the hitbox while it was open,
    // which is not always the damage the create command gave it.
    const close = (open, endFrame) => {
      const entry = byOffset.get(open.offset);
      if (!entry) return;
      if (endFrame != null && endFrame < open.start) return;
      if (entry.windows.length >= MAX_WINDOWS) {
        truncated = true;
        return;
      }
      // A hitbox created before the animation's first frame is out from it.
      entry.windows.push({ start: Math.max(0, open.start), end: endFrame, damage: open.damage });
    };

    for (let step = 0; step < MAX_STEPS; step++) {
      if (offset < DATA || offset + 4 > relocStart) break;
      const word = data.readUInt32BE(offset);
      const id = word >>> 26;
      const value = word & VALUE_MASK;
      if (onCommand && id >= 10) onCommand(index, { id, offset, frame, word, hitbox: id === CREATE_HITBOX ? readHitbox(offset) : null });

      if (id === 0) break;
      if (id === RETURN) {
        let top = stack.pop();
        while (top && top.kind !== "sub") top = stack.pop();
        if (!top) break;
        offset = top.offset;
        continue;
      }
      if (id === SYNC) {
        frame += value;
        offset += 4;
        continue;
      }
      if (id === ASYNC) {
        // timer = value - frame_count, against a frame count that only ever
        // goes up, so it waits until frame `value` -- and never winds the
        // clock back, which is what makes it usable inside a loop.
        //
        // It costs nothing when the script is already past `value`: the timer
        // comes out negative and the stream carries straight on.
        //
        // Making it cost a frame instead was tried, on the strength of Kirby's
        // neutral aerial, whose vendored windows are 10-10, 11-17, 18-29 and
        // 30-34 -- a one-frame window that only appears if the backwards
        // Async after the create takes a frame. It is the wrong reading, and
        // the move that shows it is Captain Falcon's up aerial: it creates its
        // last two hitboxes on frame 14, then does Async 13, already past,
        // then clears. Free, the clear lands on 14 and those hitboxes are
        // never live. Costing a frame, they are live on 14 -- and 948 real
        // hits of that move land only on frames 6 to 13, which is why
        // src/framedata.mjs already corrects the vendored data for carrying a
        // hit there.
        //
        // So Kirby's 10-10 is the transcription's own phantom, of exactly the
        // kind this reader keeps finding, and taking it for evidence was
        // taking a transcription for ground truth.
        frame = Math.max(frame, value);
        offset += 4;
        continue;
      }
      if (id === SET_LOOP) {
        if (stack.length < MAX_STACK) stack.push({ kind: "loop", body: offset + 4, count: value });
        offset += 4;
        continue;
      }
      if (id === EXEC_LOOP) {
        const top = stack[stack.length - 1];
        if (top && top.kind === "loop") {
          top.count -= 1;
          if (top.count > 0) {
            offset = top.body;
            continue;
          }
          stack.pop();
        }
        offset += 4;
        continue;
      }
      if (id === SUBROUTINE || id === GOTO) {
        const pointerField = offset + 4 - DATA;
        const target = relocated.has(pointerField) ? at(data.readUInt32BE(offset + 4)) : null;
        if (id === SUBROUTINE) {
          if (target === null || stack.length >= MAX_STACK) {
            offset += 8;
            continue;
          }
          stack.push({ kind: "sub", offset: offset + 8 });
          offset = target;
          continue;
        }
        // Goto does not come back.
        if (target === null) break;
        // A Goto pointing at an earlier offset is often the script starting
        // itself over, which is how a held or repeating state is written --
        // but just as often it is a jump into a block that happens to sit
        // earlier in the file. Stopping on it cost 100 moves their hitboxes,
        // so it is noted and followed, and the bound on recorded windows
        // below is what keeps a real loop from running away.
        if (target <= offset && loopsBackAt === null) loopsBackAt = frame;
        offset = target;
        continue;
      }
      // Waits out the rest of the animation, so nothing after it runs.
      if (id === WAIT_FOR_ANIM) break;
      if (id === CREATE_HITBOX) {
        if (!byOffset.has(offset)) {
          byOffset.set(offset, { hitbox: readHitbox(offset), windows: [], adjusted: new Set() });
          order.push(offset);
        }
        const slot = byOffset.get(offset).hitbox.id;
        // A fighter has a fixed set of hitbox slots, so creating one in a slot
        // that is already occupied ends what was there.
        const previous = live.get(slot);
        if (previous) close(previous, frame - 1);
        live.set(slot, { offset, start: frame, damage: byOffset.get(offset).hitbox.damage });
        offset += FIGHTER_CMD_WORDS[id - 10] * 4;
        continue;
      }
      // Sets a live hitbox's damage to something else. lb/types.h gives it
      // opcode 6, idx 3, value 23, and ftAction_8007162C does
      // ftColl_8007ABD0(&fp->x914[idx], value) -- the same call a charge move
      // uses. A move that creates a hitbox and then adjusts it deals both
      // figures, so the second one is recorded against the create command it
      // changes. Whether to count it is a question for the diff, not for here.
      if (id === ADJUST_HITBOX_DAMAGE) {
        const slot = bits(word, 6, 3);
        const open = live.get(slot);
        const damage = bits(word, 9, 23);
        if (open && damage !== open.damage) {
          // The hitbox stays out; what it deals changes. That is a clean hit
          // becoming a late one, and it is two windows, not one: Link's up
          // aerial is 16% from frame 5 and 12% from frame 8, out until 49.
          close(open, frame - 1);
          live.set(slot, { offset: open.offset, start: frame, damage });
          const entry = byOffset.get(open.offset);
          if (entry) entry.adjusted.add(damage);
        }
        offset += 4;
        continue;
      }
      if (id === SET_THROW_HITBOX) {
        // `frame` is the animation frame the command runs on: a hitbox in slot 1 is what
        // ftCo_800DE854 hands a held fighter when their holder is launched, and until a
        // throw's own command runs, the slot still holds the grab's.
        // (Superseded in part, 29 Oct 2026, ftCo_Damage.c and ftCo_CaptureCut.c at 79b13a3: ftCo_800DE854 hands it to
        // a held fighter hit as well; one not hit gets it through ftCo_800DCFD4 -- OUTSTANDING.md 2e, "Transfer
        // frames".)
        throwHitboxes.push({ ...readThrowHitbox(offset), frame: Math.max(0, frame) });
        offset += FIGHTER_CMD_WORDS[id - 10] * 4;
        continue;
      }
      if (id === SMASH_CHARGE) {
        if (!smashCharge) {
          const w1 = data.readUInt32BE(offset + 4);
          smashCharge = { frame: Math.max(0, frame), chargeFrames: bits(word, 6, 10), chargeRate: bits(word, 16, 16), colorAnim: bits(w1, 0, 8) };
        }
        offset += FIGHTER_CMD_WORDS[id - 10] * 4;
        continue;
      }
      if (id === CLEAR_HITBOXES) {
        for (const open of live.values()) close(open, frame - 1);
        live.clear();
        offset += 4;
        continue;
      }
      if (id < 10) {
        offset += 4;
        continue;
      }
      const words = FIGHTER_CMD_WORDS[id - 10];
      if (!words) break;
      offset += words * 4;
    }
    // A hitbox still out when the script stops stays out until the animation
    // ends, and the script does not say when that is; null says so.
    for (const open of live.values()) close(open, null);
    return {
      throwHitboxes,
      smashCharge,
      hitboxes: order.map((offset) => {
        const entry = byOffset.get(offset);
        return { ...entry.hitbox, windows: entry.windows, adjustedDamages: [...entry.adjusted].filter((d) => d > 0).sort((a, b) => a - b) };
      }),
      // How far the script ran, where it starts over, and whether it was cut
      // off at MAX_FRAME rather than stopping on its own.
      frames: frame,
      loopsBackAt,
      truncated,
    };
  };

  // How many entries the array holds, from where the next one starts.
  // Stopping instead at the first blank entry — which is what this did — cost
  // Fox every move he has: his first blank is index 4, so the read ended
  // there and his pummel at 245, his lasers, his Shine, all of it, came back
  // as "the game's script creates no hitbox". Six characters came back
  // completely empty that way (Fox, Falco, Captain Falcon, Ganondorf, Donkey
  // Kong and Kirby, 175 moves), and five more were missing part of their
  // moveset, while the agreement figure was computed over what survived.
  const names = new Map();
  const subactions = new Map();
  const throws = new Map();
  const charges = new Map();
  const scripts = new Map();
  const tableOffset = data.readUInt32BE(at(rootOffset) + 0x0c);
  const nextTable = data.readUInt32BE(at(rootOffset) + 0x14);
  const span = nextTable - tableOffset;
  const count = span > 0 && span % ENTRY_SIZE === 0 ? span / ENTRY_SIZE : 0;
  for (let index = 0; index < count; index++) {
    const base = tableOffset + index * ENTRY_SIZE;
    if (at(base) + ENTRY_SIZE > relocStart) break;
    if (relocated.has(base)) names.set(index, symbol(data.readUInt32BE(at(base))));
    if (!relocated.has(base + 0x0c)) continue;
    const script = runScript(at(data.readUInt32BE(at(base + 0x0c))), index);
    scripts.set(index, { frames: script.frames, loopsBackAt: script.loopsBackAt, truncated: script.truncated });
    if (script.hitboxes.length) subactions.set(index, script.hitboxes);
    if (script.throwHitboxes.length) throws.set(index, script.throwHitboxes);
    if (script.smashCharge) charges.set(index, script.smashCharge);
  }

  return { rootName, count, subactions, throws, charges, scripts, names };
}

// Only act as a command when run as one; this module is imported too.
const invokedDirectly = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
const file = invokedDirectly ? process.argv[2] : null;
if (invokedDirectly && !file) {
  console.error("usage: node scripts/extract-hitboxes.mjs <PlXx.dat> [--states 341,342]");
  process.exit(1);
}
const statesArg = process.argv.indexOf("--states");
const wanted = statesArg !== -1 ? new Set(process.argv[statesArg + 1].split(",").map(Number)) : null;

if (invokedDirectly) {
const parsed = extractHitboxes(fs.readFileSync(file));
if (!parsed) {
  console.error(`no ftData root in ${file}`);
  process.exit(1);
}
console.log(`${file}: root ${parsed.rootName}, ${parsed.count} subactions`);
{
  const table = parsed.subactions;
  console.log(`
${table.size} of them create a hitbox`);
  let printed = 0;
  for (const [index, hitboxes] of table) {
    if (wanted && !wanted.has(index)) continue;
    if (!wanted && printed >= 12) {
      console.log(`  ... stopping after 12`);
      break;
    }
    printed++;
    console.log(`
  [${index}] ${parsed.names.get(index) ?? ""}`);
    for (const h of hitboxes) {
      console.log(
        `      ${String(h.damage).padStart(3)}%  angle ${String(h.angle).padStart(3)}  kbg ${String(h.knockbackGrowth).padStart(3)}  ` +
          `bkb ${String(h.baseKnockback).padStart(3)}  wsk ${String(h.weightSetKnockback).padStart(3)}  size ${h.size.toFixed(1).padStart(5)}  ` +
          `${h.element}${h.onlyHitGrabbed ? "  only-hit-grabbed" : ""}${h.ignoreThrownFighters ? "  ignores-thrown" : ""}`,
      );
    }
  }
}
}
