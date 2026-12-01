// Pull SSBWiki's Melee pummel for every character and set it beside the
// vendored slippi-js data.
//
// The resolver takes two things from each character's vendored pummel: its
// damage, 3% for everyone, which the damage checks weigh a held player's
// damage against, and its hit frame and animation length, which
// disambiguateByPummelHitFrame uses to place a pummelling candidate's
// animation counter within their own pummel. Neither had a second source.
// SSBWiki keeps a Melee page for every pummel ("<Character> (SSBM)/Pummel")
// with its hitbox table, timing table and frame strip, and they don't always
// match the vendored entry: Mario's page puts his one hitbox on frame 17 of
// 24, where the vendored data has 16 of 23. That isn't the vendored data
// counting from zero — its standard attacks share the wiki's 1-indexed
// windows exactly (fetch-ssbwiki-standard-moves.mjs compares the two with no
// offset, and Mario's forward aerial reads 18-22 of 74 in both), and Peach's
// pummel agrees at 13-15 of 24. So this reads every character's pummel page,
// records its damage, windows and length with the revision they came from,
// cross-checks the damage against the pummeldmg field of the character's own
// moveset table ("<Character> (SSBM)"), and lists each character where the
// sources disagree, marking those whose vendored entry is the wiki's moved
// one frame earlier and cut one frame shorter. A character with no pummel
// page is recorded as missing; nothing stands in for it.
//
// Writes src/data/framedata-ssbwiki-pummels.json. The vendored
// src/data/framedata.json stays byte-for-byte slippi-js's.
//
// Usage: node scripts/fetch-ssbwiki-pummels.mjs

import fs from "node:fs";
import framedata from "../src/data/framedata.json" with { type: "json" };
import { fetchPages, parseFrameStrip, parseTimingTable, parseDamage, sameWindows } from "./lib-ssbwiki.mjs";

const OUT = new URL("../src/data/framedata-ssbwiki-pummels.json", import.meta.url);
const DELAY_MS = 300;

const CHARACTERS = [
  "Captain Falcon", "Donkey Kong", "Fox", "Mr. Game & Watch", "Kirby", "Bowser", "Link", "Luigi", "Mario",
  "Marth", "Mewtwo", "Ness", "Peach", "Pikachu", "Ice Climbers", "Jigglypuff", "Samus", "Yoshi", "Zelda",
  "Sheik", "Falco", "Young Link", "Dr. Mario", "Roy", "Pichu", "Ganondorf",
];
const PAGE = "Pummel";
// The character page's moveset table field giving the pummel's damage.
const TABLE_FIELD = "pummeldmg";
const VENDORED_NAME = { "Ice Climbers": "Popo" };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Every frame a hitbox is out, so "3-6, 7-23" and "3-23" read the same.
function activeFrames(windows) {
  const frames = new Set();
  for (const { start, end } of windows) for (let f = start; f <= end; f++) frames.add(f);
  return [...frames].sort((a, b) => a - b);
}
const fmt = (windows) => windows.map((w) => (w.start === w.end ? `${w.start}` : `${w.start}-${w.end}`)).join(",") || "-";
const fmtDamage = (d) => (!d || d.min == null ? "?" : d.min === d.max ? `${d.min}%` : `${d.min}-${d.max}%`);
const sameDamage = (a, b) => a && b && a.min === b.min && a.max === b.max;

// One moveset table field, "3%" -> 3-3, keeping the field's own text for the
// record (as fetch-ssbwiki-getup-ledge.mjs reads floorfdmg and the rest).
function parseTableDamage(wikitext, field) {
  const m = new RegExp(`^\\|\\s*${field}\\s*=(.*)$`, "m").exec(wikitext);
  if (!m) return null;
  const text = m[1].trim();
  const values = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%/g)].flatMap((x) => (x[2] ? [Number(x[1]), Number(x[2])] : [Number(x[1])]));
  return { text, min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null };
}

// The vendored pummel: its windows, animation length, and the damage of the
// hitboxes those windows put out.
function vendored(character) {
  const move = framedata[VENDORED_NAME[character] ?? character]?.pummel;
  if (!move?.hitFrames?.length) return null;
  const values = move.hitFrames.flatMap(({ hitboxes }) => hitboxes.map((i) => move.hitboxes?.[i]?.damage)).filter((d) => typeof d === "number");
  return {
    windows: move.hitFrames.map(({ start, end }) => ({ start, end })),
    totalFrames: move.totalFrames,
    damage: values.length ? { min: Math.min(...values), max: Math.max(...values) } : null,
  };
}

// The vendored entry is the wiki's moved one frame earlier and cut one frame shorter.
const shiftedByOne = (v, windows, totalFrames) =>
  totalFrames === v.totalFrames + 1 && activeFrames(v.windows).map((f) => f + 1).join(",") === activeFrames(windows).join(",");

const out = {
  source: "SmashWiki (https://www.ssbwiki.com), licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/; SmashWiki's footer, read 30 Nov 2026). The values were read off the pages' tables and restructured into this JSON; this file is under that licence, not the repository's LGPL. Each entry records the page and revision it was read from.",
  fetched: new Date().toISOString(),
  move: PAGE,
  characters: {},
  missingPages: [],
  movesetTables: {},
};
const differ = [];
const tally = { agree: 0, differ: 0, noPage: 0, noWindows: 0, noVendored: 0, failed: 0 };

for (const character of CHARACTERS) {
  const title = `${character} (SSBM)/${PAGE}`;
  const characterTitle = `${character} (SSBM)`;
  const label = character.padEnd(17);
  let pages;
  try {
    pages = await fetchPages([title, characterTitle]);
  } catch (err) {
    tally.failed++;
    console.log(`${label} FETCH FAILED: ${err.message}`);
    continue;
  }

  const characterPage = pages.get(characterTitle);
  const characterRevision = characterPage?.revisions?.[0];
  const characterText = characterRevision?.slots?.main?.content;
  const tableDamage = characterText ? parseTableDamage(characterText, TABLE_FIELD) : null;
  if (characterPage && !characterPage.missing && characterText) {
    out.movesetTables[character] = {
      page: characterPage.title,
      revision: characterRevision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${characterRevision.revid}`,
      damage: tableDamage,
    };
  }

  const page = pages.get(title);
  const revision = page?.revisions?.[0];
  const text = revision?.slots?.main?.content;
  if (!page || page.missing || !text) {
    tally.noPage++;
    out.missingPages.push(title);
    console.log(`${label} no page "${title}"`);
    await sleep(DELAY_MS);
    continue;
  }
  const strip = parseFrameStrip(text);
  const table = parseTimingTable(text);
  const windows = strip?.windows ?? table?.windows ?? [];
  const totalFrames = strip?.totalFrames ?? table?.animationLength ?? null;
  const damage = parseDamage(text);
  const agrees = strip && table ? sameWindows(strip.windows, table.windows) && (table.animationLength === null || table.animationLength === strip.totalFrames) : false;
  out.characters[character] = {
    page: page.title,
    revision: revision.revid,
    permalink: `https://www.ssbwiki.com/index.php?oldid=${revision.revid}`,
    windows,
    totalFrames,
    damage,
    stripAndTableAgree: agrees,
  };
  const check = !strip ? " (timing table only)" : !table ? " (no timing table)" : agrees ? "" : " !! strip and table disagree";
  if (!windows.length) tally.noWindows++;

  const v = vendored(character);
  const tableNote = tableDamage?.min != null ? `table ${fmtDamage(tableDamage)}` : `table ${tableDamage ? `"${tableDamage.text}"` : "(field missing)"}`;
  if (!v) {
    tally.noVendored++;
    console.log(`${label} wiki ${fmtDamage(damage)} ${fmt(windows)}/${totalFrames}  ${tableNote}  vendored: none  rev ${revision.revid}${check}`);
    await sleep(DELAY_MS);
    continue;
  }
  const problems = [];
  if (!damage) problems.push("no damage parsed from the pummel page");
  else if (!sameDamage(v.damage, damage)) problems.push(`damage: vendored ${fmtDamage(v.damage)}, wiki ${fmtDamage(damage)}`);
  if (tableDamage?.min != null && damage && !sameDamage(tableDamage, damage)) problems.push(`moveset table says ${fmtDamage(tableDamage)}, the pummel page ${fmtDamage(damage)}`);
  if (!windows.length) problems.push("no windows parsed from the pummel page");
  else if (activeFrames(v.windows).join(",") !== activeFrames(windows).join(",") || v.totalFrames !== totalFrames) {
    problems.push(shiftedByOne(v, windows, totalFrames) ? "timing: vendored is the wiki's one frame earlier, one frame shorter" : "timing differs");
  }
  if (!agrees) problems.push(check.trim());
  const same = problems.length === 0;
  if (same) tally.agree++;
  else {
    tally.differ++;
    differ.push(`${label} vendored ${fmtDamage(v.damage)} ${fmt(v.windows)}/${v.totalFrames}   wiki ${fmtDamage(damage)} ${fmt(windows)}/${totalFrames}  rev ${revision.revid}: ${problems.join("; ")}`);
  }
  console.log(
    `${label} ${same ? "agree " : "DIFFER"} damage vendored ${fmtDamage(v.damage)} wiki ${fmtDamage(damage)} ${tableNote}   timing vendored ${fmt(v.windows)}/${v.totalFrames} wiki ${fmt(windows)}/${totalFrames}  rev ${revision.revid}${check}`,
  );
  await sleep(DELAY_MS);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`\nwritten to src/data/framedata-ssbwiki-pummels.json`);
console.log(
  `agree ${tally.agree}, differ ${tally.differ}, no page ${tally.noPage}, page without parsable windows ${tally.noWindows}, no vendored entry ${tally.noVendored}, fetch failed ${tally.failed}`,
);
if (out.missingPages.length) console.log(`missing pages: ${out.missingPages.join(", ")}`);
console.log("\nwhere the damage, the active frames or the animation length differ:");
for (const line of differ) console.log(line);
