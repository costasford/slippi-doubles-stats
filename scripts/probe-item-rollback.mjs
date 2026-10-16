// How a rolled-back frame's items reach the frame cache.
//
// A frame recorded more than once -- a rollback -- carries a Frame Start event (0x3A) per copy, and each copy's
// Item Update events (0x3B) follow its Frame Start (slippi-wiki SPEC.md at 71c6a39). Fighters' post-frames keep
// the last copy (slippi-js overwrites, as src/replayFlags.mjs notes), but a frame's item list appends every
// copy's items, so an earlier timeline's items sit beside the final one's (OUTSTANDING.md 2d, "A laser's beam").
//
// This scans each replay's raw event stream, counts which copy of its frame every item update belongs to, and
// asks of every frame: was it recorded more than once, did more than one copy carry items, does the frame
// cache's item list hold exactly the item updates of every copy in stream order (so that keeping the last
// copy's means keeping the list's tail), and did the copies disagree on which items there were.
//
// Measured over replays 1700-3000 (15 Oct 2026, at 157649b), 1,300 replays read: 2,783,256 frames recorded more
// than once. On 794,783 of them more than one copy carried items, and on every one of those the cached list
// names an item more than once; of them, an earlier copy holds an item the last copy does not on 61 (the
// final timeline lost it), and the last copy holds one an earlier copy does not on 1,292. On 2,527 only one
// copy carried items. On no frame does the cached list differ from every copy's updates in the stream's
// order, so the final copy's items are the list's tail (readItemCopies, attachFinalItems in
// src/replayFlags.mjs).
//
// Usage: node scripts/probe-item-rollback.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as fc from "./lib/frame-cache.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const EVENT_PAYLOADS = 0x35;
const FRAME_START = 0x3a;
const ITEM_UPDATE = 0x3b;

/** Per frame: how many copies, and each item update's [copy, spawnId] in stream order. Null without Frame Starts. */
function itemCopies(file) {
  const buf = fs.readFileSync(file);
  let pos = buf[0] === 0x7b ? 15 : -1;
  if (pos < 0 || buf[pos] !== EVENT_PAYLOADS) return null;
  const length = buf.readInt32BE(pos - 4);
  const end = Math.min(buf.length, length > 0 ? pos + length : buf.length);
  const payload = buf[pos + 1];
  const sizes = new Map([[EVENT_PAYLOADS, payload]]);
  for (let i = 0; i + 2 < payload - 1; i += 3) sizes.set(buf[pos + 2 + i], buf.readUInt16BE(pos + 3 + i));
  if (!sizes.has(FRAME_START) || !sizes.has(ITEM_UPDATE)) return null;
  const copies = new Map();
  const updates = new Map();
  while (pos < end) {
    const size = sizes.get(buf[pos]);
    if (size == null || pos + size >= buf.length) break;
    if (buf[pos] === FRAME_START) {
      const frame = buf.readInt32BE(pos + 1);
      copies.set(frame, (copies.get(frame) ?? 0) + 1);
    } else if (buf[pos] === ITEM_UPDATE) {
      const frame = buf.readInt32BE(pos + 1);
      if (!updates.has(frame)) updates.set(frame, []);
      updates.get(frame).push([copies.get(frame) ?? 0, buf.readUInt32BE(pos + 0x22)]);
    }
    pos += size + 1;
  }
  return { copies, updates };
}

// Seeded in the order the lines are read in, each case under the one it is part of.
const tally = new Map([
  "replays read",
  "replays without Frame Start or Item Update events",
  "frames recorded more than once",
  "frames whose cached item list is not every copy's updates",
  "frames whose cached items are out of the stream's order",
  "rolled-back frames with items in more than one copy",
  "  ...the cached list naming one item more than once",
  "  ...an earlier copy holding an item the last copy does not",
  "  ...the last copy holding an item an earlier copy does not",
  "rolled-back frames with items in one copy only",
].map((key) => [key, 0]));
const bump = (key, n = 1) => tally.set(key, (tally.get(key) ?? 0) + n);
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const raw = itemCopies(file);
  if (!raw) {
    bump("replays without Frame Start or Item Update events");
    continue;
  }
  bump("replays read");
  for (const [frame, n] of raw.copies) {
    if (n > 1) bump("frames recorded more than once");
    const ups = raw.updates.get(frame) ?? [];
    const cached = g.frames[frame]?.items ?? [];
    if (ups.length !== cached.length) bump("frames whose cached item list is not every copy's updates");
    else if (ups.some(([, spawnId], i) => cached[i].spawnId !== spawnId)) bump("frames whose cached items are out of the stream's order");
    if (n < 2 || !ups.length) continue;
    const copiesWithItems = new Set(ups.map(([c]) => c));
    if (copiesWithItems.size < 2) {
      bump("rolled-back frames with items in one copy only");
      continue;
    }
    bump("rolled-back frames with items in more than one copy");
    const last = Math.max(...copiesWithItems);
    const finalIds = new Set(ups.filter(([c]) => c === last).map(([, id]) => id));
    const earlierIds = new Set(ups.filter(([c]) => c !== last).map(([, id]) => id));
    if ([...earlierIds].some((id) => !finalIds.has(id))) bump("  ...an earlier copy holding an item the last copy does not");
    if ([...finalIds].some((id) => !earlierIds.has(id))) bump("  ...the last copy holding an item an earlier copy does not");
    const counts = new Map();
    for (const item of cached) counts.set(item.spawnId, (counts.get(item.spawnId) ?? 0) + 1);
    if ([...counts.values()].some((c) => c > 1)) bump("  ...the cached list naming one item more than once");
  }
}
console.log(`replays ${FROM}-${LIMIT}: rolled-back frames and their items`);
for (const [key, n] of tally) console.log(`  ${key.padEnd(72)} ${String(n).padStart(8)}`);
