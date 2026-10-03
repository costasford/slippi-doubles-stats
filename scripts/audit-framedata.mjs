// Does every character's frame data survive the traps the tested ones fell into?
//
// The accuracy figures in the README are a statement about ten characters. Fox
// appears in 675 of the 700 held-out games and lands 34,973 hits; Link, Zelda,
// Mewtwo, Roy and Pichu appear in none and land nothing, and seven more have
// fewer hits between them than Fox manages in twenty games. Nothing measured
// on replays can speak for them. (Zelda's "none" needs a qualifier: a Sheik who
// transforms plays Zelda in games no settings name her in -- 77 of the 1,203
// scoreable replays, where she lands 204 labelled hits that were looked up as
// Sheik's. OUTSTANDING.md 8h, the character byte; corrected 3 Oct 2026.)
//
// The disc can. Every fix this project has needed for a character's moveset
// came from a structural property visible in the game's own files -- a hitbox
// hanging off a bone that travels, damage the game writes at runtime so the
// file's figure is a placeholder, a window the script never closes, an element
// nothing reads. This walks all 26 characters against each of those and
// reports where a lookup disagrees with the disc, whether or not anybody has
// ever played them.
//
// It proves nothing about how the rules behave on a real Link. It does say
// whether the data they would read is intact.
//
// Usage: node scripts/audit-framedata.mjs [--character Name] [--all]
import disc from "../src/data/framedata-disc.json" with { type: "json" };
import specialStates from "../src/data/special-states.json" with { type: "json" };
import framedata from "../src/data/framedata.json" with { type: "json" };
import { getMoveDamageRange, getMoveHitFrameWindows, getMoveReach, moveCouldBeElectric } from "../src/framedata.mjs";

const only = process.argv.includes("--character") ? process.argv[process.argv.indexOf("--character") + 1] : null;
const showAll = process.argv.includes("--all");
// A hitbox this far out on the skeleton is not on the body: tether beams and
// held items are the two cases, and both defeat a body-to-body distance test.
const FAR_BONE = 100;
const clean = (name) => String(name).replace(/^Ply\w+?_Share_ACTION_/, "").replace(/_figatree$/, "");

const findings = [];
const note = (character, kind, detail) => findings.push({ character, kind, detail });

for (const character of Object.keys(framedata.characters ?? framedata)) {
  if (only && character !== only) continue;
  const states = specialStates.characters[character]?.states ?? {};
  const discChar = disc.characters[character];
  if (!discChar) {
    note(character, "no disc data at all", "");
    continue;
  }

  // Every action state the lookups can be asked about: the specials by their
  // own table, and the universal attacks by their state ids.
  const universal = Array.from({ length: 70 - 44 + 1 }, (_, i) => 44 + i).concat([256, 257, 187, 195]);
  const checked = new Set();
  const check = (state, sub) => {
    if (checked.has(state)) return;
    checked.add(state);
    const entry = sub != null ? discChar[sub] : null;
    const hitboxes = entry?.hitboxes ?? [];
    const damage = getMoveDamageRange(character, state);
    const windows = getMoveHitFrameWindows(character, state);
    const where = sub != null ? `state ${state} (sub ${sub} ${clean(entry?.name)})` : `state ${state}`;

    if (hitboxes.length) {
      const discDamages = [...new Set(hitboxes.map((h) => h.damage))].filter((d) => typeof d === "number" && d > 0);
      if (discDamages.length && !damage) note(character, "disc has damage, the lookup has none", `${where}: disc ${discDamages.join("/")}`);
      else if (discDamages.length && damage && damage.max + 0.01 < Math.max(...discDamages)) note(character, "the lookup's damage is below the disc's", `${where}: lookup ${damage.min}-${damage.max}, disc up to ${Math.max(...discDamages)}`);
      const discWindows = hitboxes.flatMap((h) => h.windows ?? []);
      if (discWindows.length && !windows.length) note(character, "disc has windows, the lookup has none", `${where}: ${discWindows.map((w) => `${w.start}-${w.end ?? "?"}`).join(",")}`);
      if (hitboxes.some((h) => h.element === "electric") && !moveCouldBeElectric(character, state)) note(character, "disc says electric, the lookup does not", where);
      const far = hitboxes.filter((h) => h.bone > FAR_BONE);
      if (far.length && !getMoveReach(character, state)) note(character, "hitbox on a bone that travels, and no reach entry", `${where}: bone ${far[0].bone}, damage ${far[0].damage} -- a body-to-body distance is the wrong measure here`);
    }
  };

  for (const [state, sub] of Object.entries(states)) check(Number(state), Number(sub));
  for (const state of universal) {
    // Universal moves are keyed by name rather than subaction, so only the
    // lookup side can be checked for them.
    const damage = getMoveDamageRange(character, state);
    const windows = getMoveHitFrameWindows(character, state);
    if (!checked.has(state) && damage && !windows.length) note(character, "the lookup has damage but no windows", `state ${state}`);
  }
}

const byKind = new Map();
for (const f of findings) {
  if (!byKind.has(f.kind)) byKind.set(f.kind, []);
  byKind.get(f.kind).push(f);
}
console.log(`${findings.length} findings across ${only ?? "all characters"}\n`);
for (const [kind, list] of [...byKind].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${String(list.length).padStart(4)}  ${kind}`);
  const byChar = new Map();
  for (const f of list) byChar.set(f.character, (byChar.get(f.character) ?? 0) + 1);
  console.log(`      ${[...byChar].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ")}`);
  for (const f of (showAll ? list : list.slice(0, 6))) console.log(`         ${f.character}: ${f.detail}`);
  if (!showAll && list.length > 6) console.log(`         ... and ${list.length - 6} more (--all to see them)`);
  console.log("");
}
