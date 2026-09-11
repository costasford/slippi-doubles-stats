// Pull Melee floor (getup) and edge (ledge) attack frame data from SSBWiki.
//
// The frame data vendored from slippi-js covers the standard moveset and the
// specials, but no floor attacks and no edge attacks for any character, so a
// getup attack that lands a hit is invisible to move timing. SSBWiki keeps
// full Melee frame data on per-move pages ("<Character> (SSBM)/Floor attack
// (back)"), and each page's source encodes the timing as a frame strip —
// consecutive {{FrameStrip|t=Lag|c=19}}{{FrameStrip|t=Hitbox|c=2}} segments
// — alongside a timing table stating the same windows in words. This reads
// that source through the wiki's API and parses the numbers directly, with
// no summarising step to transcribe them wrongly, checks the strip against
// the table, and records the exact page revision every entry came from.
//
// About half the cast has no page for some of these moves. Their character
// page ("<Character> (SSBM)") still lists every move's damage in its moveset
// table — the MovesetTable template's floorfdmg, floorbdmg, edgefdmg and
// edgesdmg fields — so those are recorded too, with that page's revision,
// and framedata.mjs uses them only where the move's own page gives no damage.
// Frame windows for the moves with no page come from libmelee instead
// (scripts/extract-libmelee-getup-ledge.mjs).
//
// Writes src/data/framedata-ssbwiki.json. The vendored
// src/data/framedata.json stays byte-for-byte slippi-js's.
//
// Usage: node scripts/fetch-ssbwiki-getup-ledge.mjs

import fs from "node:fs";

const OUT = new URL("../src/data/framedata-ssbwiki.json", import.meta.url);
const API = "https://www.ssbwiki.com/api.php";
const USER_AGENT = "slippi-doubles-stats frame-data lookup (personal research)";
const DELAY_MS = 300;

// Named exactly as slippi-js's characters.getCharacterInfo() reports them,
// which is also how SSBWiki titles the character pages.
const CHARACTERS = [
  "Captain Falcon", "Donkey Kong", "Fox", "Mr. Game & Watch", "Kirby", "Bowser", "Link", "Luigi", "Mario",
  "Marth", "Mewtwo", "Ness", "Peach", "Pikachu", "Ice Climbers", "Jigglypuff", "Samus", "Yoshi", "Zelda",
  "Sheik", "Falco", "Young Link", "Dr. Mario", "Roy", "Pichu", "Ganondorf",
];
const MOVES = {
  floor_attack_front: "Floor attack (front)",
  floor_attack_back: "Floor attack (back)",
  edge_attack_fast: "Edge attack (fast)",
  edge_attack_slow: "Edge attack (slow)",
};
// The character page's moveset table field giving each move's damage.
const TABLE_FIELDS = {
  floor_attack_front: "floorfdmg",
  floor_attack_back: "floorbdmg",
  edge_attack_fast: "edgefdmg",
  edge_attack_slow: "edgesdmg",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchPages(titles) {
  const params = new URLSearchParams({
    action: "query",
    prop: "revisions",
    rvprop: "ids|content",
    rvslots: "main",
    format: "json",
    formatversion: "2",
    redirects: "1",
    titles: titles.join("|"),
  });
  const res = await fetch(`${API}?${params}`, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  // Follow the wiki's own title normalisation and redirects back to what was asked for.
  const resolved = new Map(titles.map((t) => [t, t]));
  for (const hop of [...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])]) {
    for (const [asked, current] of resolved) if (current === hop.from) resolved.set(asked, hop.to);
  }
  const pages = new Map((data.query?.pages ?? []).map((p) => [p.title, p]));
  return new Map(titles.map((t) => [t, pages.get(resolved.get(t))]));
}

// Walk the frame strip's first row (the one carrying hitboxes), turning
// segment counts into 1-indexed frame windows.
function parseFrameStrip(wikitext) {
  const start = wikitext.indexOf("{{FrameStripStart}}");
  if (start === -1) return null;
  const end = wikitext.indexOf("{{FrameStripEnd}}", start);
  const block = wikitext.slice(start, end === -1 ? undefined : end);
  const row = block.split("\n").find((line) => line.includes("{{FrameStrip|") && /t=Hitbox/i.test(line));
  if (!row) return null;
  const windows = [];
  let frame = 0;
  for (const m of row.matchAll(/\{\{FrameStrip\|([^}]*)\}\}/g)) {
    const fields = Object.fromEntries(
      m[1].split("|").map((kv) => {
        const i = kv.indexOf("=");
        return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
      }),
    );
    const count = Number(fields.c);
    if (!Number.isFinite(count)) return null;
    if (/^hitbox$/i.test(fields.t)) windows.push({ start: frame + 1, end: frame + count });
    frame += count;
  }
  return { windows, totalFrames: frame };
}

// The timing table states the same windows in words ("Back hit | 20-21").
function parseTimingTable(wikitext) {
  const i = wikitext.indexOf("==Timing==");
  if (i === -1) return null;
  const close = wikitext.indexOf("|}", i);
  const table = wikitext.slice(i, close === -1 ? undefined : close);
  const rows = [...table.matchAll(/!\s*([^\n]+)\n\|\s*([^\n]+)/g)].map((m) => [m[1].trim(), m[2].trim()]);
  const windows = [];
  for (const [label, value] of rows) {
    if (!/hit/i.test(label)) continue;
    for (const part of value.split(",")) {
      const r = /^(\d+)\s*(?:[-–]\s*(\d+))?$/.exec(part.trim());
      if (r) windows.push({ start: Number(r[1]), end: Number(r[2] ?? r[1]) });
    }
  }
  windows.sort((a, b) => a.start - b.start);
  const length = rows.find(([label]) => /animation length/i.test(label));
  return { windows, animationLength: length ? Number.parseInt(length[1], 10) : null };
}

function parseDamage(wikitext) {
  const values = [...wikitext.matchAll(/\|\s*damage\s*=\s*([\d.]+)\s*%/g)].map((m) => Number(m[1]));
  return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
}

// One moveset table field, "6% (body), 8% (legs)" -> 6-8, keeping the
// field's own text for the record.
function parseTableDamage(wikitext, field) {
  const m = new RegExp(`^\\|\\s*${field}\\s*=(.*)$`, "m").exec(wikitext);
  if (!m) return null;
  const text = m[1].trim();
  const values = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?\s*%/g)].flatMap((x) => (x[2] ? [Number(x[1]), Number(x[2])] : [Number(x[1])]));
  return { text, min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null };
}

const sameWindows = (a, b) => a.length === b.length && a.every((w, i) => w.start === b[i].start && w.end === b[i].end);

const out = {
  source: "SmashWiki (https://www.ssbwiki.com), content licensed CC BY-SA. Each entry records the page and revision it was read from.",
  fetched: new Date().toISOString(),
  moves: MOVES,
  characters: {},
  movesetTables: {},
};
const report = [];
const tableReport = [];

for (const character of CHARACTERS) {
  const characterTitle = `${character} (SSBM)`;
  const titles = [...Object.values(MOVES).map((move) => `${character} (SSBM)/${move}`), characterTitle];
  let pages;
  try {
    pages = await fetchPages(titles);
  } catch (err) {
    report.push(`${character.padEnd(17)} FETCH FAILED: ${err.message}`);
    continue;
  }
  out.characters[character] = {};
  for (const [key, move] of Object.entries(MOVES)) {
    const page = pages.get(`${character} (SSBM)/${move}`);
    const label = `${character.padEnd(17)} ${key.padEnd(19)}`;
    const revision = page?.revisions?.[0];
    const text = revision?.slots?.main?.content;
    if (!page || page.missing || !text) {
      report.push(`${label} no page`);
      continue;
    }
    const strip = parseFrameStrip(text);
    const table = parseTimingTable(text);
    const damage = parseDamage(text);
    const agrees =
      strip && table ? sameWindows(strip.windows, table.windows) && (table.animationLength === null || table.animationLength === strip.totalFrames) : false;
    out.characters[character][key] = {
      page: page.title,
      revision: revision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${revision.revid}`,
      windows: strip?.windows ?? table?.windows ?? [],
      totalFrames: strip?.totalFrames ?? table?.animationLength ?? null,
      damage,
      stripAndTableAgree: agrees,
    };
    const w = (strip?.windows ?? table?.windows ?? []).map((x) => `${x.start}-${x.end}`).join(",");
    const note = !strip ? "  (no frame strip — timing table only)" : !table ? "  (no timing table to cross-check)" : agrees ? "" : "  !! strip and table disagree";
    report.push(`${label} windows=[${w}] total=${strip?.totalFrames ?? table?.animationLength ?? "?"} dmg=${damage ? `${damage.min}-${damage.max}` : "?"}${note}`);
  }

  const characterPage = pages.get(characterTitle);
  const characterRevision = characterPage?.revisions?.[0];
  const characterText = characterRevision?.slots?.main?.content;
  if (!characterPage || characterPage.missing || !characterText) {
    tableReport.push(`${character.padEnd(17)} no character page`);
  } else {
    const damage = Object.fromEntries(Object.entries(TABLE_FIELDS).map(([key, field]) => [key, parseTableDamage(characterText, field)]));
    out.movesetTables[character] = {
      page: characterPage.title,
      revision: characterRevision.revid,
      permalink: `https://www.ssbwiki.com/index.php?oldid=${characterRevision.revid}`,
      damage,
    };
    for (const [key, d] of Object.entries(damage)) {
      const pageDamage = out.characters[character][key]?.damage;
      const parsed = d && d.min !== null;
      const note = !parsed
        ? "  !! no damage parsed"
        : !pageDamage
          ? ""
          : pageDamage.min === d.min && pageDamage.max === d.max
            ? "  (the move's page agrees)"
            : `  !! the move's page says ${pageDamage.min}-${pageDamage.max}`;
      tableReport.push(`${character.padEnd(17)} ${key.padEnd(19)} ${d ? `"${d.text}"` : "(field missing)"}${parsed ? ` -> ${d.min}-${d.max}` : ""}${note}`);
    }
  }
  await sleep(DELAY_MS);
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n", "utf8");
for (const line of report) console.log(line);
const entries = Object.values(out.characters).flatMap((c) => Object.values(c));
console.log(`\n${entries.length} move pages written to src/data/framedata-ssbwiki.json`);
console.log(`  strip and table agree: ${entries.filter((e) => e.stripAndTableAgree).length}`);
console.log(`  no windows parsed:     ${entries.filter((e) => !e.windows.length).length}`);

console.log("\nmoveset table damage, from each character's page:");
for (const line of tableReport) console.log(line);
const tableDamage = Object.entries(out.movesetTables).flatMap(([character, t]) => Object.entries(t.damage).map(([key, d]) => ({ character, key, d })));
const parsed = tableDamage.filter(({ d }) => d && d.min !== null);
const both = parsed.filter(({ character, key }) => out.characters[character]?.[key]?.damage);
const agree = both.filter(({ character, key, d }) => {
  const p = out.characters[character][key].damage;
  return p.min === d.min && p.max === d.max;
});
console.log(`\ncharacter pages read: ${Object.keys(out.movesetTables).length}; moves with table damage: ${parsed.length} of ${CHARACTERS.length * Object.keys(MOVES).length}`);
console.log(`where the move's own page also gives damage: ${both.length}, the same range: ${agree.length}`);
