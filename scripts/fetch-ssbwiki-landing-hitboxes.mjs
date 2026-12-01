// Pull SSBWiki's Melee landing hitboxes: the aerials that strike again as
// their user lands.
//
// A few aerials put a hitbox out on the first frames of their landing lag —
// Pikachu's back aerial lands a 4% hit on frames 1-2 of it, frame 1 if
// L-cancelled. The replay records those hits in a landing state (70-74,
// LandingAirN to LandingAirLw), which the vendored frame data has no entry
// for, so move timing either misses them or reads the aerial's own damage for
// them: a Game & Watch took exactly 4.00 from that landing while move timing
// weighed it against the back aerial's 9-12%. This reads each character's
// aerial pages; from each one's "Landing lag" table, the frames its landing
// hitboxes are out, normally and L-cancelled, and from its hitbox table the
// damage of the rows under the "Landing" title. Every entry records the page
// revision it was read from.
//
// Writes src/data/framedata-ssbwiki-landing.json.
//
// Usage: node scripts/fetch-ssbwiki-landing-hitboxes.mjs

import fs from "node:fs";
import { fetchPages } from "./lib-ssbwiki.mjs";

const OUT = new URL("../src/data/framedata-ssbwiki-landing.json", import.meta.url);
const DELAY_MS = 300;

const CHARACTERS = [
  "Captain Falcon", "Donkey Kong", "Fox", "Mr. Game & Watch", "Kirby", "Bowser", "Link", "Luigi", "Mario",
  "Marth", "Mewtwo", "Ness", "Peach", "Pikachu", "Ice Climbers", "Jigglypuff", "Samus", "Yoshi", "Zelda",
  "Sheik", "Falco", "Young Link", "Dr. Mario", "Roy", "Pichu", "Ganondorf",
];
// Aerial -> its SSBWiki page and the landing state it lands in.
const AERIALS = {
  nair: { page: "Neutral aerial", landingState: 70 },
  fair: { page: "Forward aerial", landingState: 71 },
  bair: { page: "Back aerial", landingState: 72 },
  upair: { page: "Up aerial", landingState: 73 },
  dair: { page: "Down aerial", landingState: 74 },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// "1-2" or "1-2, 5" -> [{ start: 1, end: 2 }, { start: 5, end: 5 }].
function parseWindows(cell) {
  const windows = [];
  for (const part of String(cell).replace(/<[^>]*>/g, "").split(",")) {
    const m = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (m) windows.push({ start: Number(m[1]), end: Number(m[2] ?? m[1]) });
  }
  return windows;
}

// The "Landing lag" section's table, as header -> value.
function parseLandingLagTable(wikitext) {
  const heading = wikitext.search(/=+\s*Landing lag\s*=+/i);
  if (heading === -1) return null;
  const open = wikitext.indexOf("{|", heading);
  const close = open === -1 ? -1 : wikitext.indexOf("|}", open);
  if (open === -1 || close === -1) return null;
  const rows = {};
  let header = null;
  for (const raw of wikitext.slice(open, close).split("\n")) {
    const line = raw.trim();
    if (line.startsWith("!")) header = line.slice(1).trim().toLowerCase();
    else if (header && line.startsWith("|") && !line.startsWith("|-") && !line.startsWith("|}")) {
      rows[header] = line.slice(1).trim();
      header = null;
    }
  }
  return rows;
}

// Damage of the hitbox rows under a "Landing" title in the hitbox table.
function parseLandingDamage(wikitext) {
  const title = wikitext.search(/\{\{HitboxTableTitle\|[^|}]*Landing/i);
  if (title === -1) return null;
  const rest = wikitext.slice(title + 2);
  const next = rest.search(/\{\{HitboxTableTitle\||\n\|\}/);
  const section = next === -1 ? rest : rest.slice(0, next);
  const values = [...section.matchAll(/\|\s*damage\s*=\s*([\d.]+)\s*%/g)].map((m) => Number(m[1]));
  return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
}

const out = {
  source: "SmashWiki (https://www.ssbwiki.com), licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/; SmashWiki's footer, read 30 Nov 2026). The values were read off the pages' tables and restructured into this JSON; this file is under that licence, not the repository's LGPL. Each entry records the page and revision it was read from.",
  fetched: new Date().toISOString(),
  landingStates: Object.fromEntries(Object.entries(AERIALS).map(([key, { landingState }]) => [key, landingState])),
  characters: {},
};
const found = [];
let missing = 0;

for (const character of CHARACTERS) {
  const titles = Object.values(AERIALS).map(({ page }) => `${character} (SSBM)/${page}`);
  let pages;
  try {
    pages = await fetchPages(titles);
  } catch (err) {
    console.log(`${character.padEnd(17)} FETCH FAILED: ${err.message}`);
    continue;
  }
  for (const [aerial, { page: pageName, landingState }] of Object.entries(AERIALS)) {
    const page = pages.get(`${character} (SSBM)/${pageName}`);
    const revision = page?.revisions?.[0];
    const text = revision?.slots?.main?.content;
    if (!page || page.missing || !text) {
      missing++;
      continue;
    }
    const table = parseLandingLagTable(text);
    // Pages title the row "Hitboxes" or, with a single hitbox frame, "Hitbox".
    const cell = (...names) => names.map((name) => table?.[name]).find((value) => value != null) ?? "";
    const windows = parseWindows(cell("hitboxes", "hitbox"));
    const lcancelWindows = parseWindows(cell("l-cancelled hitboxes", "l-cancelled hitbox"));
    const damage = parseLandingDamage(text);
    if (!windows.length && !damage) continue;
    out.characters[character] ??= {};
    out.characters[character][aerial] = {
      page: page.title,
      revision: revision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${revision.revid}`,
      landingState,
      windows,
      totalFrames: table?.["animation length"] ? Number(table["animation length"]) : null,
      lcancelWindows,
      lcancelTotalFrames: table?.["l-cancelled animation length"] ? Number(table["l-cancelled animation length"]) : null,
      damage,
    };
    const e = out.characters[character][aerial];
    const fmt = (ws) => ws.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",") || "-";
    found.push(`${character.padEnd(17)} ${aerial.padEnd(6)} state ${landingState}  hitboxes ${fmt(e.windows)}/${e.totalFrames}  L-cancelled ${fmt(e.lcancelWindows)}/${e.lcancelTotalFrames}  damage ${e.damage ? `${e.damage.min}-${e.damage.max}%` : "?"}  rev ${revision.revid}`);
  }
  await sleep(DELAY_MS);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`written to src/data/framedata-ssbwiki-landing.json (${found.length} landing hitboxes; ${missing} aerial pages missing)\n`);
for (const line of found) console.log(line);
