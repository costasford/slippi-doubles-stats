// Reading Melee frame data from SSBWiki's per-move Melee pages ("<Character>
// (SSBM)/<move>"), shared by the scripts that fetch it
// (fetch-ssbwiki-getup-ledge.mjs, fetch-ssbwiki-standard-moves.mjs,
// fetch-ssbwiki-landing-hitboxes.mjs, fetch-ssbwiki-pummels.mjs).
//
// Each page's source encodes the move's timing as a frame strip — consecutive
// {{FrameStrip|t=Lag|c=19}}{{FrameStrip|t=Hitbox|c=2}} segments — alongside a
// timing table stating the same windows in words. These read that source
// through the wiki's API and parse the numbers directly, with no summarising
// step to transcribe them wrongly.

export const API = "https://www.ssbwiki.com/api.php";
export const USER_AGENT = "slippi-doubles-stats frame-data lookup (personal research)";

export async function fetchPages(titles) {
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
export function parseFrameStrip(wikitext) {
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
export function parseTimingTable(wikitext) {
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

export function parseDamage(wikitext) {
  const values = [...wikitext.matchAll(/\|\s*damage\s*=\s*([\d.]+)\s*%/g)].map((m) => Number(m[1]));
  return values.length ? { min: Math.min(...values), max: Math.max(...values) } : null;
}

export const sameWindows = (a, b) => a.length === b.length && a.every((w, i) => w.start === b[i].start && w.end === b[i].end);
