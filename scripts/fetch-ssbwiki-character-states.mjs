// Damage for the moves that play a character's own animation and aren't in the
// vendored frame data.
//
// A move whose action state is the character's own is looked up by the
// animation the decomp's motion-state table names for it
// (src/data/special-states.json), and the vendored data simply has no entry
// for some of them. Peach's forward smash is three separate states — she
// swings a golf club, a frying pan or a tennis racket (ftPe_MS_AttackS4Club,
// AttackS4Pan and AttackS4Racket, 349-351) — and none of the three is there,
// so move timing has never seen her forward smash at all. Nor is the parasol
// she holds after her up special (ItemParasolOpen and ItemParasolFall,
// 369-370), which is the move that took a Falco for 3% on a held-out replay
// while the only thing the rules could fit was a Sheik's needle in flight.
// Link's and Young Link's second forward smash swing (ftLk_MS_AttackS42, 341)
// is missing the same way — the data has only the first — and so are the three
// grab aerials: Samus's Grappling Beam and Link's and Young Link's Hookshot
// (ftSs_MS_AirCatch 357, ftLk_MS_AirCatch 360).
//
// Each character's Melee page gives the damage in its own moveset table
// field, and every entry records the page revision it was read from.
// scripts/extract-libmelee-states.mjs pairs these with the frames each one is
// active, and .cache/probe-missing-moves.mjs checks both against real hits.
//
// Writes src/data/framedata-ssbwiki-states.json.
//
// Usage: node scripts/fetch-ssbwiki-character-states.mjs

import fs from "node:fs";
import { fetchPages } from "./lib-ssbwiki.mjs";

const OUT = new URL("../src/data/framedata-ssbwiki-states.json", import.meta.url);

// character -> action state -> the move, the moveset table field its damage is
// in, and, where the field covers more than one move, the part of it to read.
const MOVES = {
  Peach: {
    349: { move: "fsmash_club", field: "fsmashdmg", part: /Golf club:(.*?)(?:<br|$)/is },
    350: { move: "fsmash_pan", field: "fsmashdmg", part: /Frying Pan:(.*?)(?:<br|$)/is },
    351: { move: "fsmash_racket", field: "fsmashdmg", part: /Tennis Racket:(.*?)(?:<br|$)/is },
    369: { move: "parasol_open", field: "usdmg", part: /([\d.]+%)\s*\(parasol\)/i },
    370: { move: "parasol_fall", field: "usdmg", part: /([\d.]+%)\s*\(parasol\)/i },
  },
  Samus: { 357: { move: "grab_aerial", field: "zairdmg" } },
  // Kong Karry: the player Donkey Kong carries is thrown from his shoulders
  // by his own states (ftDk_MS_ThrowFF 361 to ThrowFLw 364 on the ground,
  // ThrowAirFF 365 to ThrowAirFLw 368 in the air), and the throw deals its
  // damage on release without freezing anyone, so there is no hitbox and no
  // window — only the damage, which his page lists in the forward throw's own
  // field. Over replays 601-1000 the replays give the same figures: 8.00 x21
  // forward and back, 7.00 x41 up, 6.00 x2 down.
  "Donkey Kong": {
    361: { move: "cargo_throw_forward", field: "fthrowdmg", part: /([\d.]+%)\s*\(forward\/backward\)/i },
    362: { move: "cargo_throw_back", field: "fthrowdmg", part: /([\d.]+%)\s*\(forward\/backward\)/i },
    363: { move: "cargo_throw_up", field: "fthrowdmg", part: /([\d.]+%)\s*\(up\)/i },
    364: { move: "cargo_throw_down", field: "fthrowdmg", part: /([\d.]+%)\s*\(down\)/i },
    365: { move: "cargo_throw_air_forward", field: "fthrowdmg", part: /([\d.]+%)\s*\(forward\/backward\)/i },
    366: { move: "cargo_throw_air_back", field: "fthrowdmg", part: /([\d.]+%)\s*\(forward\/backward\)/i },
    367: { move: "cargo_throw_air_up", field: "fthrowdmg", part: /([\d.]+%)\s*\(up\)/i },
    368: { move: "cargo_throw_air_down", field: "fthrowdmg", part: /([\d.]+%)\s*\(down\)/i },
  },
  Link: {
    341: { move: "fsmash2", field: "fsmash2dmg" },
    360: { move: "grab_aerial", field: "zairdmg" },
  },
  "Young Link": {
    341: { move: "fsmash2", field: "fsmash2dmg" },
    360: { move: "grab_aerial", field: "zairdmg" },
  },
};

// The moveset table writes a chargeable smash's damage as a template.
const expand = (text) => text.replace(/\{\{ChargedSmashDmgSSBM\|([\d.]+)\}\}/g, "$1%");

function field(wikitext, name) {
  for (const line of wikitext.split("\n")) {
    const trimmed = line.trimStart();
    if (trimmed.replace(/\s/g, "").startsWith(`|${name}=`)) return trimmed.slice(trimmed.indexOf("=") + 1).trim();
  }
  return null;
}

function damageOf(text) {
  const values = [...expand(text).matchAll(/([\d.]+)\s*%/g)].map((m) => Number(m[1])).filter((n) => n > 0);
  if (!values.length) return null;
  // Each distinct value is one of the move's hitboxes, which is what an exact
  // damage check needs: Young Link's second forward smash swing deals 11% on
  // the body, between the 9% tip and the 12% base, and a range alone loses it.
  return { min: Math.min(...values), max: Math.max(...values), values: [...new Set(values)].sort((a, b) => a - b) };
}

const out = {
  source: "SmashWiki (https://www.ssbwiki.com), licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/; SmashWiki's footer, read 30 Nov 2026). The values were read off the pages' tables and restructured into this JSON; this file is under that licence, not the repository's LGPL. Each entry records the page and revision it was read from.",
  fetched: new Date().toISOString(),
  characters: {},
};
const pages = await fetchPages(Object.keys(MOVES).map((character) => `${character} (SSBM)`));

for (const [character, states] of Object.entries(MOVES)) {
  const page = pages.get(`${character} (SSBM)`);
  const revision = page?.revisions?.[0];
  const wikitext = revision?.slots?.main?.content;
  if (!wikitext) {
    console.log(`${character}: no page`);
    continue;
  }
  out.characters[character] = {};
  for (const [state, spec] of Object.entries(states)) {
    const whole = field(wikitext, spec.field);
    if (whole === null) {
      console.log(`${character} ${state} (${spec.move}): no |${spec.field}= field`);
      continue;
    }
    const text = spec.part ? (spec.part.exec(expand(whole))?.[1] ?? null) : whole;
    const damage = text === null ? null : damageOf(text);
    if (!damage) {
      console.log(`${character} ${state} (${spec.move}): no damage in "${whole}"`);
      continue;
    }
    out.characters[character][state] = {
      move: spec.move,
      field: spec.field,
      text: expand(text ?? whole).trim(),
      damage,
      page: page.title,
      revision: revision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${revision.revid}`,
    };
    console.log(`${character.padEnd(12)} ${state} ${spec.move.padEnd(14)} ${damage.values.join("/")}%  from |${spec.field}= "${expand(text ?? whole).trim()}"`);
  }
}

fs.writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`, "utf8");
console.log(`\nwritten to ${OUT.pathname.split("/").pop()}`);
