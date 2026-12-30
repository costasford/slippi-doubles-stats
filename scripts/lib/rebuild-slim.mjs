// A slim copy of a cached game for work on the rebuilt fields (src/rebuiltFields.mjs): only the post and item fields
// the rebuild reads, packed as columns, so that a count over every game loads a fraction of the frame cache. Measured
// 30 Dec 2026 over six games of D:/Slippi/2026-10 with four other counts running: the full entry 1,926 ms a game to
// load, this 206 ms, 4.1 MB a game against 15-17 MB.
//
// It is a copy of what the frame cache reads, readings attached (scripts/lib/frame-cache.mjs's read), so it is kept
// under a key of the entry's own key and a hash of every file whose code shapes those readings: everything under src/
// but src/rebuiltFields.mjs and its copies (count-rebuild.mjs's --base, src/.rebuiltFields.<rev>.tmp.mjs) -- the file under work, which the readings call only for a replay too old to record the
// freeze (`lacksHitlag`), never kept here -- and the frame cache and this file. A change to any of them makes new
// copies. `scripts/count-rebuild.mjs` checks, on every game it reads, that the rebuild on the slim copy equals the
// rebuild on the full one wherever it builds a copy afresh.
import fs from "node:fs";
import path from "node:path";
import v8 from "node:v8";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import * as fc from "./frame-cache.mjs";
import { lacksHitlag } from "../../src/rebuiltFields.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");

/** The post fields the rebuild reads, and windowCounter (src/scriptClock.mjs) and blasterFiresOn (src/staleMoves.mjs) for it. */
export const POST = ["actionStateId", "actionStateCounter", "scriptFrame", "positionX", "positionY", "lastHitBy", "internalCharacterId", "stateFlags", "percent", "hitlagRemaining", "crouchedAtHit", "hurtboxCollisionState"];
/** The item fields it reads. */
export const ITEM = ["spawnId", "typeId", "state", "positionX", "positionY", "velocityX", "velocityY", "damageTaken", "owner", "expirationTimer"];

let hashed = null;
/** The hash every slim copy is kept under: the code that shapes the readings, and these field lists. */
export function codeHash() {
  if (hashed) return hashed;
  const h = crypto.createHash("sha1");
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const files = [...walk(path.join(root, "src")).filter((f) => !/^\.?rebuiltFields(\..+)?\.mjs$/.test(path.basename(f))), path.join(here, "frame-cache.mjs"), fileURLToPath(import.meta.url)];
  for (const f of files) { h.update(path.relative(root, f)); h.update(fs.readFileSync(f)); }
  h.update(POST.join(",") + "|" + ITEM.join(","));
  return (hashed = h.digest("hex").slice(0, 12));
}

const ENC = (v) => (v === undefined ? NaN : v === null ? -Infinity : +v);
/** Pack a game's frames: each slot's post fields and every item's fields as Float64Array columns. */
export function pack(F) {
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  const slots = [];
  const seen = new Set();
  for (const k of keys) for (const grp of ["players", "followers"]) for (const [i, e] of Object.entries(F[k]?.[grp] ?? {})) if (e?.post && !seen.has(grp + ":" + i)) { seen.add(grp + ":" + i); slots.push(grp + ":" + i); }
  const bools = new Set();
  const present = {};
  const cols = {};
  for (const s of slots) { present[s] = new Uint8Array(keys.length); cols[s] = {}; for (const f of POST) cols[s][f] = new Float64Array(keys.length).fill(NaN); }
  let nItems = 0;
  for (const k of keys) nItems += F[k]?.items?.length ?? 0;
  const icol = {};
  for (const f of ITEM) icol[f] = new Float64Array(nItems).fill(NaN);
  const iStart = new Int32Array(keys.length + 1);
  const hasItems = new Uint8Array(keys.length);
  let n = 0;
  keys.forEach((k, x) => {
    const fr = F[k];
    for (const s of slots) {
      const [grp, i] = s.split(":");
      const p = fr?.[grp]?.[i]?.post;
      if (!p) continue;
      present[s][x] = 1;
      for (const f of POST) { const v = p[f]; if (typeof v === "boolean") bools.add(f); cols[s][f][x] = ENC(v); }
    }
    iStart[x] = n;
    if (fr?.items) {
      hasItems[x] = 1;
      for (const it of fr.items) { for (const f of ITEM) { const v = it[f]; if (typeof v === "boolean") bools.add("i." + f); icol[f][n] = ENC(v); } n++; }
    }
  });
  iStart[keys.length] = n;
  return { keys: Int32Array.from(keys), slots, present, cols, icol, iStart, hasItems, bools: [...bools] };
}

/** The frames back from a pack: plain objects of the shape the rebuild reads. */
export function unpack(P) {
  const B = new Set(P.bools);
  const dec = (v, b) => (Number.isNaN(v) ? undefined : v === -Infinity ? null : b ? v === 1 : v);
  const F = {};
  P.keys.forEach((k, x) => {
    const f = {};
    for (const s of P.slots) {
      if (!P.present[s][x]) continue;
      const [grp, i] = s.split(":");
      const c = P.cols[s];
      const p = {};
      for (const fl of POST) { const v = dec(c[fl][x], B.has(fl)); if (v !== undefined) p[fl] = v; }
      (f[grp] ??= {})[i] = { post: p };
    }
    if (P.hasItems[x]) {
      const arr = [];
      for (let m = P.iStart[x]; m < P.iStart[x + 1]; m++) { const it = {}; for (const fl of ITEM) { const v = dec(P.icol[fl][m], B.has("i." + fl)); if (v !== undefined) it[fl] = v; } arr.push(it); }
      f.items = arr;
    }
    F[k] = f;
  });
  return F;
}

export const slimDir = () => path.join(root, ".cache", "rebuild-slim", codeHash());
const slimPath = (file) => { const st = fs.statSync(file); return path.join(slimDir(), `${path.basename(file)}-${st.size}-${Math.round(st.mtimeMs)}.v8`); };

/**
 * A game's slim frames, and whether they were built afresh (`built`, the full frames beside them for the check), or
 * null where the frame cache has no entry or the replay lacks the freeze (whose readings call the rebuild itself).
 */
export function readSlim(file) {
  const p = slimPath(file);
  if (fs.existsSync(p)) return { frames: unpack(v8.deserialize(fs.readFileSync(p))), built: false };
  const g = fc.read(fc.cacheDir(root), file);
  if (!g?.frames || lacksHitlag(g.frames)) return null;
  const P = pack(g.frames);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, v8.serialize(P));
  return { frames: unpack(P), built: true, full: g.frames };
}
