// Work out how framedata's move entries map onto real action state IDs.
//
// The vendored framedata keys character-specific specials as "0x127",
// "0x128"... which look like action states but aren't — Fox's specials
// really live at 342-372, not 295-320. Each entry does carry a
// subactionIndex though, and the universal moves (jab1 = state 44, fair =
// state 66, and so on) give us pairs of (subactionIndex, known state) to
// solve against. If state - subactionIndex is constant for a character,
// that same offset converts every special's subactionIndex into its real
// action state, which unlocks the frame data the resolver is currently
// blind to.
//
// Usage: node scripts/derive-state-mapping.mjs

import fs from "node:fs";

const framedata = JSON.parse(fs.readFileSync(new URL("../src/data/framedata.json", import.meta.url)));

// move key -> the universal action state it is known to occupy
const KNOWN = {
  jab1: 44,
  jab2: 45,
  jab3: 46,
  dashattack: 50,
  utilt: 56,
  dtilt: 57,
  usmash: 63,
  dsmash: 64,
  nair: 65,
  fair: 66,
  bair: 67,
  upair: 68,
  dair: 69,
  grab: 212,
  dashgrab: 214,
  pummel: 217,
  fthrow: 219,
  bthrow: 220,
  uthrow: 221,
  dthrow: 222,
};

for (const [charName, moves] of Object.entries(framedata)) {
  const offsets = new Map();
  for (const [key, state] of Object.entries(KNOWN)) {
    const m = moves[key];
    if (!m || typeof m.subactionIndex !== "number") continue;
    const off = state - m.subactionIndex;
    if (!offsets.has(off)) offsets.set(off, []);
    offsets.get(off).push(key);
  }
  const ranked = [...offsets.entries()].sort((a, b) => b[1].length - a[1].length);
  const [bestOff, supporting] = ranked[0] ?? [null, []];
  const total = [...offsets.values()].reduce((a, b) => a + b.length, 0);
  console.log(
    `${charName.padEnd(15)} offset=${String(bestOff).padStart(4)}  agrees on ${supporting.length}/${total} known moves` +
      (ranked.length > 1 ? `  (other offsets: ${ranked.slice(1).map(([o, k]) => `${o}x${k.length}`).join(" ")})` : ""),
  );
}
