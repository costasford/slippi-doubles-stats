// Where a fighter's swing starts a new hit list inside its own script, off the disc: for every fighter's every action
// state, the frames on which a create command gives a hitbox slot a victim list of its own, so that a fighter it has
// already hit can be hit again.
//
// A fighter hitbox remembers whom it has hit, and hits each of them once (its victim list). The script commands that
// touch the slots, by their ids in ft/ftaction.c's handler table (scripts/read-hitbox-slots.mjs's header, which reads
// them at doldecomp/melee 598987c): 11 create -- into a slot that is off, or that holds another hit group, it gives the
// slot the victim list of another live slot of its group, or an empty one (ftColl_800768A0); into a live slot of the
// same group it only writes the figures, the list kept; 15 remove, one slot off; 16 clear, every slot off. So a create
// after a clear, with no slot of its group live, starts an empty list: Mario's up special clears and re-creates its 1s
// every other frame, and hits the same fighter again at each (the single-window re-hits, OUTSTANDING.md 7a). A
// create with ignore_thrown_fighters set is skipped outright except on a fighter being thrown (ftAction_800715EC), so
// it is left out here.
//
// Read through scripts/extract-hitboxes.mjs's walk of each subaction script (its onCommand hook, loops walked, the
// frame convention src/data/framedata-disc.json's windows are written in: a command at frame f has run, on the frame
// whose counter reads f, before that frame's hits are checked); the state each subaction is played in by scripts/lib/
// geometry.mjs's animationOf (the executable's common motion-state table for states under 341, src/data/
// special-states.json for a fighter's own). A state is listed only where its script gives a slot a new list after its
// first: `newLists` is every frame on which one begins, the first included.
//
// Usage: node scripts/read-hit-lists.mjs [<disc image>] [--json]   (--json writes src/data/hit-lists.json)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { extractHitboxes } from "./extract-hitboxes.mjs";
import { openDisc, DEFAULT_DISC } from "./lib/disc.mjs";
import * as G from "./lib/geometry.mjs";

const require = createRequire(import.meta.url);
const specialStates = require("../src/data/special-states.json");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const WRITE = args.includes("--json");
const iso = args.find((a) => !a.startsWith("--")) ?? DEFAULT_DISC;
const OUT = path.join(here, "..", "src", "data", "hit-lists.json");
const CREATE = 11, REMOVE = 15, CLEAR = 16;
const HORIZON = 600;
const COMMON_STATES = 341;

const disc = openDisc(iso);
const discId = disc.read(0, 6).toString("latin1");

// The frames on which a slot is given a list of its own, the slots run as the game runs them.
function newListFrames(commands) {
  const slots = new Map();
  const frames = [];
  for (const c of commands) {
    if (c.op === "clear") slots.clear();
    else if (c.op === "remove") slots.delete(c.slot);
    else if (c.op === "create") {
      const live = slots.get(c.slot);
      if (live && live.group === c.group) continue;
      const mate = [...slots.entries()].some(([s, v]) => s !== c.slot && v.group === c.group);
      slots.set(c.slot, { group: c.group });
      if (!mate && frames[frames.length - 1] !== c.frame) frames.push(c.frame);
    }
  }
  return frames;
}

const characters = {};
let listed = 0;
for (const fighter of G.FIGHTERS) {
  const commandsBy = new Map();
  extractHitboxes(disc.readFile(`Pl${fighter.file}.dat`), {
    onCommand(index, c) {
      if (![CREATE, REMOVE, CLEAR].includes(c.id) || c.frame > HORIZON) return;
      if (c.id === CREATE && c.hitbox.ignoreThrownFighters) return;
      if (!commandsBy.has(index)) commandsBy.set(index, []);
      commandsBy.get(index).push(c.id === CREATE ? { frame: c.frame, op: "create", slot: c.hitbox.id, group: c.hitbox.hitGroup }
        : c.id === REMOVE ? { frame: c.frame, op: "remove", slot: c.word & 0x3ffffff } : { frame: c.frame, op: "clear" });
    },
  });
  const own = specialStates.characters?.[fighter.states ?? fighter.name] ?? specialStates[fighter.states];
  const ids = new Set();
  for (let s = 0; s < COMMON_STATES; s++) ids.add(s);
  for (const k of Object.keys(own?.states ?? {})) ids.add(Number(k));
  for (const k of Object.keys(own?.commonStates ?? {})) ids.add(Number(k));
  const table = {};
  for (const s of [...ids].sort((a, b) => a - b)) {
    let sub = null;
    try { sub = G.animationOf(fighter.name, s, disc); } catch { sub = null; }
    if (sub == null || !commandsBy.has(sub)) continue;
    const frames = newListFrames(commandsBy.get(sub));
    if (frames.length < 2) continue;
    table[s] = { subaction: sub, newLists: frames };
    listed++;
  }
  if (Object.keys(table).length) characters[fighter.name] = table;
}

const out = {
  source: `The user's own disc (${discId}, v1.02), read by scripts/read-hit-lists.mjs through scripts/extract-hitboxes.mjs's walk of each subaction script (loops walked) and scripts/lib/geometry.mjs's animationOf; the hit-list rule ftColl_800768A0's, as scripts/read-hitbox-slots.mjs's header reads it at doldecomp/melee 598987c and as it stands at 2f8eab8 (OUTSTANDING.md 7a, "A swing spent by its own hit list -- built").`,
  read: new Date().toLocaleDateString("en-CA"), // the machine's own date, not UTC's
  note: "For each fighter and action state whose script gives a hitbox slot a victim list of its own more than once: `subaction`, the script it plays, and `newLists`, every frame (the replay's counter, src/data/framedata-disc.json's convention) on which a create gives a slot an empty list, no live slot of its hit group to take one from -- after a clear, a remove, or with the group's slots off. A create into a live slot of its own group keeps the slot's list and is no new list; a create with ignore_thrown_fighters set, made only on a fighter being thrown, is left out. A create made before the animation's first frame is at -1 (the walk starts the script there): the state's first list, after no counter.",
  characters,
};
if (WRITE) {
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log(`written to src/data/hit-lists.json (${listed} states)`);
} else {
  console.log(`${listed} states over ${Object.keys(characters).length} fighters give a slot a new list more than once`);
  for (const [name, t] of Object.entries(characters)) console.log(`  ${name}: ${Object.entries(t).map(([s, e]) => `${s} [${e.newLists.join(",")}]`).join("; ")}`);
}
