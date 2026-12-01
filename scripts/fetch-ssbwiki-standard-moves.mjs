// Pull SSBWiki's Melee hit windows for every character's standard attacks
// and set them beside the vendored slippi-js data.
//
// The vendored windows can be wrong. Samus's forward aerial hits at 6-7,
// 13-14, 20-21, 27-28 and 34-35 there, with a sixth hit at 39-40; SSBWiki's
// page puts its five hits at 4-5, 11-12, 18-19, 25-26 and 30-31, and so do
// the replays — her fair connects with her animation counter on 4. So this
// reads the per-move page of each character's aerials, tilts, smashes and
// dash attack, the way fetch-ssbwiki-getup-ledge.mjs reads floor and edge
// attacks, records every window with the page revision it came from, and
// lists each move where the two sources disagree about which frames are
// active. Which of those framedata.mjs corrects is settled against replays
// outside the scored slices (scripts/audit-hit-windows.mjs).
//
// Writes src/data/framedata-ssbwiki-moves.json.
//
// Usage: node scripts/fetch-ssbwiki-standard-moves.mjs

import fs from "node:fs";
import framedata from "../src/data/framedata.json" with { type: "json" };
import { fetchPages, parseFrameStrip, parseTimingTable, parseDamage, sameWindows } from "./lib-ssbwiki.mjs";

const OUT = new URL("../src/data/framedata-ssbwiki-moves.json", import.meta.url);
const DELAY_MS = 300;

const CHARACTERS = [
  "Captain Falcon", "Donkey Kong", "Fox", "Mr. Game & Watch", "Kirby", "Bowser", "Link", "Luigi", "Mario",
  "Marth", "Mewtwo", "Ness", "Peach", "Pikachu", "Ice Climbers", "Jigglypuff", "Samus", "Yoshi", "Zelda",
  "Sheik", "Falco", "Young Link", "Dr. Mario", "Roy", "Pichu", "Ganondorf",
];
// SSBWiki page -> the vendored data's key(s) for the same move. Forward tilt
// and forward smash have one vendored entry per angle.
const MOVES = {
  nair: { page: "Neutral aerial", keys: ["nair"] },
  fair: { page: "Forward aerial", keys: ["fair"] },
  bair: { page: "Back aerial", keys: ["bair"] },
  upair: { page: "Up aerial", keys: ["upair"] },
  dair: { page: "Down aerial", keys: ["dair"] },
  ftilt: { page: "Forward tilt", keys: ["ftilt_m", "ftilt_h", "ftilt_mh", "ftilt_ml", "ftilt_l"] },
  utilt: { page: "Up tilt", keys: ["utilt"] },
  dtilt: { page: "Down tilt", keys: ["dtilt"] },
  fsmash: { page: "Forward smash", keys: ["fsmash_m", "fsmash_h", "fsmash_mh", "fsmash_ml", "fsmash_l"] },
  usmash: { page: "Up smash", keys: ["usmash"] },
  dsmash: { page: "Down smash", keys: ["dsmash"] },
  dashattack: { page: "Dash attack", keys: ["dashattack"] },
};
const VENDORED_NAME = { "Ice Climbers": "Popo" };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Every frame a hitbox is out, so "3-6, 7-23" and "3-23" read the same.
function activeFrames(windows) {
  const frames = new Set();
  for (const { start, end } of windows) for (let f = start; f <= end; f++) frames.add(f);
  return [...frames].sort((a, b) => a - b);
}
const fmt = (windows) => windows.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",");

function vendored(character, keys) {
  const moves = framedata[VENDORED_NAME[character] ?? character] ?? {};
  for (const key of keys) {
    const move = moves[key];
    if (move?.hitFrames?.length) return { key, windows: move.hitFrames.map(({ start, end }) => ({ start, end })), totalFrames: move.totalFrames };
  }
  return null;
}

const out = {
  source: "SmashWiki (https://www.ssbwiki.com), licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/; SmashWiki's footer, read 30 Nov 2026). The values were read off the pages' tables and restructured into this JSON; this file is under that licence, not the repository's LGPL. Each entry records the page and revision it was read from.",
  fetched: new Date().toISOString(),
  moves: Object.fromEntries(Object.entries(MOVES).map(([key, { page }]) => [key, page])),
  characters: {},
};
const differ = [];
const tally = { agree: 0, differ: 0, noPage: 0, noWindows: 0, noVendored: 0 };

for (const character of CHARACTERS) {
  const titles = Object.values(MOVES).map(({ page }) => `${character} (SSBM)/${page}`);
  let pages;
  try {
    pages = await fetchPages(titles);
  } catch (err) {
    console.log(`${character.padEnd(17)} FETCH FAILED: ${err.message}`);
    continue;
  }
  out.characters[character] = {};
  for (const [move, { page: pageName, keys }] of Object.entries(MOVES)) {
    const page = pages.get(`${character} (SSBM)/${pageName}`);
    const revision = page?.revisions?.[0];
    const text = revision?.slots?.main?.content;
    const label = `${character.padEnd(17)} ${move.padEnd(10)}`;
    if (!page || page.missing || !text) {
      tally.noPage++;
      console.log(`${label} no page`);
      continue;
    }
    const strip = parseFrameStrip(text);
    const table = parseTimingTable(text);
    const windows = strip?.windows ?? table?.windows ?? [];
    const totalFrames = strip?.totalFrames ?? table?.animationLength ?? null;
    const agrees = strip && table ? sameWindows(strip.windows, table.windows) && (table.animationLength === null || table.animationLength === strip.totalFrames) : false;
    out.characters[character][move] = {
      page: page.title,
      revision: revision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${revision.revid}`,
      windows,
      totalFrames,
      damage: parseDamage(text),
      stripAndTableAgree: agrees,
    };
    const check = !strip ? " (timing table only)" : !table ? " (no timing table)" : agrees ? "" : " !! strip and table disagree";
    if (!windows.length) {
      tally.noWindows++;
      console.log(`${label} no windows parsed${check}`);
      continue;
    }
    const v = vendored(character, keys);
    if (!v) {
      tally.noVendored++;
      console.log(`${label} wiki ${fmt(windows)}/${totalFrames}  vendored: none${check}`);
      continue;
    }
    const a = activeFrames(v.windows).join(",");
    const b = activeFrames(windows).join(",");
    const same = a === b && v.totalFrames === totalFrames;
    if (same) tally.agree++;
    else {
      tally.differ++;
      differ.push(`${label} vendored ${v.key} ${fmt(v.windows)}/${v.totalFrames}   wiki ${fmt(windows)}/${totalFrames}  rev ${revision.revid}${check}`);
    }
    console.log(`${label} ${same ? "agree " : "DIFFER"} vendored ${fmt(v.windows)}/${v.totalFrames}   wiki ${fmt(windows)}/${totalFrames}${check}`);
  }
  await sleep(DELAY_MS);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`\nwritten to src/data/framedata-ssbwiki-moves.json`);
console.log(`agree ${tally.agree}, differ ${tally.differ}, no page ${tally.noPage}, page without parsable windows ${tally.noWindows}, no vendored entry ${tally.noVendored}`);
console.log("\nwhere the active frames or the animation length differ:");
for (const line of differ) console.log(line);
