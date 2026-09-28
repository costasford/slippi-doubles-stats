// Does the frame cache still keep every field src/ reads?
//
// scripts/lib/frame-cache.mjs says in its own header that the one thing it cannot
// notice is this field list going stale: add a read to src/ that the cache does
// not keep and a cached run answers differently from a parsed one, quietly, in a
// direction nothing reports. Every full-corpus measurement in this project now
// goes through the cache, so that hazard is load-bearing.
//
// The existing guard is --no-cache plus a by-hand comparison of the two error
// lists, which is the right check and is expensive and occasional. This is the
// cheap continuous one: read the field names out of the cache's own lists, read
// every field src/ takes off a post-frame or an item, and report the difference.
//
// It over-reports rather than under-reports on purpose. The match is textual, so
// a local variable that happens to hold something other than a post-frame shows
// up here too; a name in the "not kept" column is a prompt to look, not a proof
// of a bug. An empty column is the thing worth having.
//
// Usage: node scripts/audit-frame-cache.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const cacheSrc = fs.readFileSync(path.join(here, "lib", "frame-cache.mjs"), "utf8");

const listNamed = (name) => {
  const start = cacheSrc.indexOf(`const ${name} = [`);
  if (start === -1) throw new Error(`frame-cache.mjs has no ${name}`);
  const open = cacheSrc.indexOf("[", start);
  const close = cacheSrc.indexOf("]", open);
  return new Set(
    cacheSrc
      .slice(open + 1, close)
      .split(",")
      .map((s) => s.trim().replace(/['"]/g, ""))
      .filter(Boolean),
  );
};
const POST = listNamed("POST_FIELDS");
const ITEM = listNamed("ITEM_FIELDS");
const PLAYER = listNamed("PLAYER_FIELDS");

// Names that hold a post-frame somewhere in src/. Gathered by hand because the
// alternative is parsing JavaScript, and the point of this file is to be cheap.
const POST_HOLDERS = [
  "post", "prevPost", "now", "before", "was", "at", "atBefore", "victim", "victimPost", "victimNow", "victimWas", "victimBefore",
  "prevVictimPost", "prevVictimFrame", "victimFrame", "other", "theirs", "flyer", "flyerBefore", "tp", "gp", "po", "p2",
  "nearby", "nearbyBefore", "twoBack", "leader", "past", "earlier", "attackerFrame", "prevAttackerFrame", "trackedFrame",
  "playerFrame", "prevPlayerFrame", "hitWith", "beforeHere", "wasOther", "projected", "single", "deathCredit",
];
const ITEM_HOLDERS = ["item", "it"];
// Reads that are not frame fields at all: helpers, Map and array methods, and the
// shapes this codebase passes around that are not frames -- a hit window
// ({start, end, totalFrames}), the stale-move simulator's per-frame record
// ({instance, moveId, state}), and a settings player.
const NOT_A_FIELD = new Set([
  "start", "end", "totalFrames", "instance", "moveId", "windows", "hitFrames", "damage", "min", "max", "hitboxes", "element", "bone",
  "post", "pre", "players", "followers", "items", "get", "set", "has", "map", "filter", "some", "every", "find", "findIndex",
  "length", "includes", "push", "forEach", "flatMap", "reduce", "sort", "slice", "join", "keys", "values", "entries", "add",
  "toFixed", "index", "moves", "name", "size", "concat", "indexOf", "reverse", "split", "replace", "startsWith", "endsWith",
]);

const collect = (holders, out) => {
  const alternation = holders.map((h) => h.replace(/[$]/g, "\\$")).join("|");
  const re = new RegExp(`\\b(?:${alternation})\\??\\.(\\w+)`, "g");
  for (const file of fs.readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".mjs"))) {
    const s = fs.readFileSync(path.join(root, "src", file), "utf8");
    for (const m of s.matchAll(re)) {
      if (NOT_A_FIELD.has(m[1])) continue;
      if (!out.has(m[1])) out.set(m[1], new Set());
      out.get(m[1]).add(file);
    }
  }
};

const postReads = new Map();
const itemReads = new Map();
collect(POST_HOLDERS, postReads);
collect(ITEM_HOLDERS, itemReads);

// A name is only a gap if NONE of the three lists keeps it: a post-frame holder
// can legitimately be pointed at an item (reflections() walks frames[t].items) or
// at a settings player, and those fields live in the other two lists. Checking
// only one list is how this audit cried wolf on nine names, every one of them
// kept somewhere.
const KEPT_ANYWHERE = new Set([...POST, ...ITEM, ...PLAYER]);
const report = (label, reads, kept) => {
  const missing = [...reads.keys()].filter((k) => !KEPT_ANYWHERE.has(k)).sort();
  console.log(`${label}: ${kept.size} fields kept, ${reads.size} distinct names read in src/`);
  if (!missing.length) {
    console.log("  every name read is kept\n");
    return 0;
  }
  console.log("  read in src/ but NOT kept by the cache:");
  for (const k of missing) console.log(`    ${k.padEnd(24)} ${[...reads.get(k)].join(", ")}`);
  console.log("");
  return missing.length;
};

console.log("Frame cache field audit\n");
let gaps = report("post-frame", postReads, POST);
gaps += report("item", itemReads, ITEM);
console.log(`PLAYER_FIELDS kept: ${[...PLAYER].join(", ")}`);
console.log(
  gaps === 0
    ? "\nNo gap. A cached run reads the same fields a parsed one does."
    : `\n${gaps} name(s) to look at. Each is either a real gap -- add it to the list in scripts/lib/frame-cache.mjs and rebuild -- or a variable that does not hold a frame, in which case add it to NOT_A_FIELD here.`,
);
process.exitCode = gaps === 0 ? 0 : 1;
