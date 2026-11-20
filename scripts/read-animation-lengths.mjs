// Each fighter's every action state's animation length, and whether that animation loops, off the disc.
//
// A state's counter on the replay is its animation's frame: Slippi's post-frame records the fighter's cur_anim_frame
// (fp+0x894), which ftAnim_8006E9B4 copies from the animation object's curr_frame each update; lbAnim_8001E6D8 sets
// that object's end frame to the figatree's length, L. Where the animation loops (AOBJ_LOOP, set by ftAnim_8006EBE8
// where the fighter's x594_b1_loop is), HSD_AObjInterpretAnim wraps curr_frame back by L as it reaches L, so the counter
// runs 0 to L-1 and repeats; where it does not, HSD_AObjInterpretAnim adds the rate and stops the object at the first
// step that reaches or passes L, setting no frame (at L itself for a state stepping whole frames from a whole start,
// every case met; a fractional start or rate stops it above L), ftAnim_IsFramesRemaining turns false, and a state whose
// Anim callback ends it there changes inside Fighter_procAnim, before that frame's hit checks, so the last counter it
// shows is L-1 (ft/ftanim.c, lb/lbanim.c, sysdolphin/baselib/aobj.c, ft/fighter.c at doldecomp/melee
// 2f8eab8; the read OUTSTANDING.md 7a records as "The 49 first-loop window disagreements, read"). x594 is copied in
// Fighter_ChangeMotionState from the state's animation entry's flags, x10_animCurrFlags, and x594_b1_loop is that
// word's 0x40000000 bit (ft/types.h, fighter.c at the same commit). A state entered with another fighter's GObj, the
// call's fourth argument, takes that fighter's entry, flags and animation (the Thrown states: ftCo_Thrown.c passes the
// thrower), so what this reads for such a state is not what runs; no state so entered has hit windows.
//
// Read off the user's disc through scripts/lib/geometry.mjs: the animation a state plays (the executable's common
// motion-state table for states under 341, src/data/special-states.json for a fighter's own), its entry in Pl<xx>.dat's
// animation table (+0x10, the flags) and its figatree in Pl<xx>AJ.dat (+8, the frames, a float). A state that plays
// no animation, or whose animation has no figatree, is left out.
//
// Usage: node scripts/read-animation-lengths.mjs [--json]
//   --json prints the table as src/data/animation-lengths.json holds it; without it, a summary.
import { createRequire } from "node:module";
import * as G from "./lib/geometry.mjs";

const require = createRequire(import.meta.url);
const specialStates = require("../src/data/special-states.json");
const LOOP = 0x40000000;
const COMMON_STATES = 341;

const characters = {};
let states = 0, loops = 0, fractional = 0;
for (const fighter of G.FIGHTERS) {
  const own = specialStates[fighter.states] ?? specialStates.characters?.[fighter.states];
  const ids = new Set();
  for (let s = 0; s < COMMON_STATES; s++) ids.add(s);
  for (const k of Object.keys(own?.states ?? {})) ids.add(Number(k));
  for (const k of Object.keys(own?.commonStates ?? {})) ids.add(Number(k));
  const model = G.fighterModel(fighter.name);
  const table = {};
  for (const s of [...ids].sort((a, b) => a - b)) {
    let animation = null;
    try { animation = G.animationOf(fighter.name, s); } catch { animation = null; }
    if (animation == null) continue;
    const entry = model.animations[animation];
    const tree = G.figatreeOf(model, animation);
    if (!entry || !tree) continue;
    const loop = (entry.flags & LOOP) !== 0;
    table[s] = [tree.frames, loop ? 1 : 0];
    states++;
    if (loop) loops++;
    if (tree.frames !== Math.round(tree.frames)) fractional++;
  }
  characters[fighter.name] = table;
}

const out = {
  source: "The user's own disc, Super Smash Bros. Melee (v1.02), GALE01, read by scripts/read-animation-lengths.mjs through scripts/lib/geometry.mjs: for each fighter's every action state, the animation it plays (the executable's ftData_MotionStateList at 0x803C2800 for the common states, src/data/special-states.json for a fighter's own), that animation's figatree length in Pl<xx>AJ.dat (FigaTree +8, frames) and its entry's flags in Pl<xx>.dat's animation table (+0x10, x10_animCurrFlags), the loop bit 0x40000000: Fighter_ChangeMotionState copies that word into the fighter's x594 (`fp->x594.x594_s32 = unk_struct_x18->x10_animCurrFlags`, src/melee/ft/fighter.c), whose x594_b1_loop (src/melee/ft/types.h) ftAnim_8006EBE8 turns into AOBJ_LOOP (src/melee/ft/ftanim.c), all in doldecomp/melee at 2f8eab8. A state entered with another fighter's GObj, Fighter_ChangeMotionState's fourth argument, plays that fighter's entry, flags and animation (the Thrown states: ftCo_Thrown.c passes the thrower), so its entry here, the fighter's own, is not what runs; no state so entered has hit windows.",
  read: "2026-11-20",
  note: "Each entry is [L, loop]: L the animation's frames, the period a looping state's counter repeats by and, for a state stepping whole frames from a whole start (a non-looping animation stops at the first step that reaches or passes L, HSD_AObjInterpretAnim setting no frame), one more than the last counter a state that ends at its animation's end shows; loop 1 where the animation loops in place. Nana's animation entries carry no figatree of their own (their size 0, but for her own states 359-366), so she has only those eight here, and src/framedata.mjs reads her at the Ice Climbers' lengths, 279 states: over 39 Ice Climbers games her runs in a non-looping state ended at Popo's L-1 or before, or stood at L in a stopped animation, as his own do (2,961 and 11,967 and 462 of her 15,393; 3 above L, ThrownB, which plays the thrower's animation and not her own entry, as 4 of his are), .cache/debug/srcfix/nana-lengths.mjs.",
  characters,
};
if (process.argv.includes("--json")) {
  process.stdout.write(`${JSON.stringify(out, null, 1).replace(/\[\n\s+([0-9.e+-]+),\n\s+([01])\n\s+\]/g, "[$1, $2]")}\n`);
} else {
  console.log(`${states} states over ${G.FIGHTERS.length} fighters, ${loops} looping, ${fractional} with a fractional length`);
}
