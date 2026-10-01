// What do the post-frame's state bit flags say -- the five bytes slippi-js never reads?
//
// The replay records five bytes of flags on every post-frame (0x26-0x2A, slippi-wiki
// SPEC.md at 71c6a39, OUTSTANDING.md 8h), among them "is in hitlag" and "is defender in
// hitlag (does not count shield hitlag)" in the second, "is holding another character
// due to grab/command grab" in the third and "is in hitstun" in the fourth. slippi-js
// 9.1.3 skips them, so nothing here has ever seen them; this reads them raw, through
// slippi-js's own event iterator, which hands each event's bytes to its callback.
//
// Three questions, in this order, because each is only worth asking if the one before
// it holds:
//
//   1. Is the mapping right? "in hitlag" against hitlagRemaining > 0, and "in hitstun"
//      and "holding" against the action states that mean them.
//   2. Calibration: on every fresh freeze in the games read, "defender in hitlag" for
//      the fighters who took damage on the frame against those who did not.
//   3. What it would decide: on the residue ledger's hits (scripts/census-residue.mjs),
//      the bit for the named attacker and for a wrong guess.
//
// Reads the games of one harness arm's per-hit lists. Names a replay by Slippi's
// timestamp, or a hash where the file was renamed (scripts/lib/replay-label.mjs).
//
// A fourth question, for the ledger's tick1 class (exactly 1.00 damage and no freeze):
// is the victim offscreen (flags 5, 0x80), where the magnifying glass deals its ticks?
// --dmg 1 keeps only the hits of that damage, and reads only their games.
//
// Usage: node scripts/probe-state-flags.mjs [arm] [--games N] [--dmg D] [--list] [folder]
//   arm is a name under .cache (default full-ht-115); --games reads only the first N.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const slippiDist = path.join(path.dirname(require.resolve("@slippi/slippi-js/package.json")), "dist");
const { openSlpFile, iterateEvents } = require(path.join(slippiDist, "common/utils/slpReader.cjs"));
const { SlpFileInputRef } = require(path.join(slippiDist, "node/utils/slpFileInputRef.cjs"));

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--games", "--dmg"].includes(args[i - 1])));
const DMG = opt("--dmg", null);
const ARM = positional[0] ?? "full-ht-115";
const ROOT = positional[1] ?? "D:/Slippi/doubles";
const GAMES = opt("--games", Infinity);

const POST_FRAME = 0x38;
const load = (file) => {
  const f = path.join(here, "..", ".cache", ARM, file);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
};
const hits = [...load("instance-errors.json").map((e) => ({ ...e, outcome: "wrong" })), ...["instance-open-labelled.json", "instance-open-flinchless.json", "instance-open.json"].flatMap((f) => load(f).map((e) => ({ ...e, outcome: "open" })))].filter(
  (h) => DMG == null || Math.abs(h.dmg - DMG) < 0.005,
);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const wanted = new Set(hits.map((h) => h.file));
const files = walk(ROOT)
  .filter((f) => wanted.has(path.basename(f)))
  .slice(0, GAMES);

/** Every post-frame of one replay, the last copy of each kept: frame -> player -> record. */
function readPostFrames(file) {
  const slp = openSlpFile(new SlpFileInputRef(file));
  const frames = new Map();
  try {
    iterateEvents(slp, (command, parsed, buffer) => {
      if (command !== POST_FRAME || !parsed || parsed.isFollower) return false;
      let byPlayer = frames.get(parsed.frame);
      if (!byPlayer) frames.set(parsed.frame, (byPlayer = new Map()));
      // The buffer is reused for the next event of this type: copy what is needed now.
      byPlayer.set(parsed.playerIndex, {
        state: parsed.actionStateId,
        percent: parsed.percent,
        hitlag: parsed.hitlagRemaining ?? 0,
        flags: [buffer[0x26], buffer[0x27], buffer[0x28], buffer[0x29], buffer[0x2a]],
      });
      return false;
    });
  } finally {
    slp.ref.close();
  }
  return frames;
}

const bit = (rec, byte, mask) => ((rec.flags[byte - 1] ?? 0) & mask) !== 0;
const IN_HITLAG = [2, 0x20];
const DEFENDER = [2, 0x10];
const HOLDING = [3, 0x04];
const HITSTUN = [4, 0x02];
const OFFSCREEN = [5, 0x80];
const inRange = (s, lo, hi) => s >= lo && s <= hi;

const agree = { hitlag: [0, 0, 0, 0], hitstun: [0, 0, 0, 0], holding: [0, 0, 0, 0] }; // [both, flagOnly, stateOnly, neither]
const tally = (t, flag, other) => (flag && other ? t[0]++ : flag ? t[1]++ : other ? t[2]++ : t[3]++);
const freezes = { hurtDefender: 0, hurtNot: 0, unhurtDefender: 0, unhurtNot: 0 };
const ledgerRows = [];

let read = 0;
for (const file of files) {
  let frames;
  try {
    frames = readPostFrames(file);
  } catch {
    continue;
  }
  read++;
  for (const [k, byPlayer] of frames) {
    const before = frames.get(k - 1);
    for (const [j, rec] of byPlayer) {
      tally(agree.hitlag, bit(rec, ...IN_HITLAG), rec.hitlag > 0);
      tally(agree.hitstun, bit(rec, ...HITSTUN), inRange(rec.state, 0x4b, 0x5b));
      tally(agree.holding, bit(rec, ...HOLDING), inRange(rec.state, 0xd4, 0xde));
      const was = before?.get(j);
      if (!was) continue;
      const fresh = rec.hitlag > 0 && rec.hitlag !== was.hitlag - 1;
      if (!fresh) continue;
      const hurt = rec.percent - was.percent > 0.001;
      const defender = bit(rec, ...DEFENDER);
      freezes[`${hurt ? "hurt" : "unhurt"}${defender ? "Defender" : "Not"}`]++;
    }
  }
  const base = path.basename(file);
  for (const h of hits.filter((x) => x.file === base)) {
    const at = frames.get(h.frame);
    const before = frames.get(h.frame - 1);
    const say = (j) => {
      const rec = at?.get(j);
      const was = before?.get(j);
      if (!rec || !was) return "?";
      const fresh = rec.hitlag > 0 && rec.hitlag !== was.hitlag - 1;
      if (!bit(rec, ...IN_HITLAG)) return "free";
      return `${bit(rec, ...DEFENDER) ? "defender" : "attacker"}${fresh ? "" : "(old)"}`;
    };
    const vNow = at?.get(h.victim);
    const vWas = before?.get(h.victim);
    const victimFroze = !!vNow && !!vWas && vNow.hitlag > 0 && vNow.hitlag !== vWas.hitlag - 1;
    // The glass charges a point every 60 frames (src/magnifyingGlass.mjs): another 1.00 on
    // this victim exactly 60 frames before or after is that cadence.
    const tickAt = (t) => {
      const p = frames.get(t)?.get(h.victim);
      const q = frames.get(t - 1)?.get(h.victim);
      return !!p && !!q && Math.abs(p.percent - q.percent - 1) < 0.005;
    };
    const cadence = tickAt(h.frame - 60) || tickAt(h.frame + 60);
    // How long the victim had been offscreen when it landed: back to the frame the bit
    // last came on.
    let spell = null;
    if (vNow && bit(vNow, ...OFFSCREEN)) {
      let t = h.frame;
      while (frames.get(t - 1)?.get(h.victim) && bit(frames.get(t - 1).get(h.victim), ...OFFSCREEN)) t--;
      spell = h.frame - t;
    }
    ledgerRows.push({
      ...h,
      truthSays: say(h.truth),
      guessSays: h.guess != null ? say(h.guess) : null,
      victimOffscreen: vNow ? bit(vNow, ...OFFSCREEN) : null,
      victimOffscreenBefore: vWas ? bit(vWas, ...OFFSCREEN) : null,
      victimFroze,
      victimDefender: vNow ? bit(vNow, ...DEFENDER) : null,
      cadence,
      spell,
    });
  }
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(2)}%` : "-");
console.log(`${read} of ${files.length} games read, ${hits.length} ledger hits in ${ARM}\n`);
console.log("1. the mapping              flag+state   flag only   state only   neither   agreement");
for (const [name, t] of Object.entries(agree)) {
  const n = t.reduce((s, x) => s + x, 0);
  console.log(`   ${name.padEnd(24)}${String(t[0]).padStart(10)}${String(t[1]).padStart(12)}${String(t[2]).padStart(13)}${String(t[3]).padStart(10)}   ${pct(t[0] + t[3], n)}`);
}
console.log("   (in hitlag ~ hitlagRemaining > 0; in hitstun ~ a damage state 0x4b-0x5b; holding ~ a grab or throw state 0xd4-0xde)\n");
console.log("2. calibration, on every fresh freeze:");
console.log(`   took damage      defender bit set ${freezes.hurtDefender}, clear ${freezes.hurtNot}`);
console.log(`   took no damage   defender bit set ${freezes.unhurtDefender}, clear ${freezes.unhurtNot}`);
console.log("   (a defender bit on a fighter who took no damage is a freeze the percent cannot explain: a 0-damage hit, a shield, or a holder sharing the held fighter's freeze)\n");
console.log("3. on the ledger's hits: what the bit says of the named attacker, and of a wrong guess");
const combos = new Map();
for (const r of ledgerRows) {
  const key = `${r.outcome} truth=${r.truthSays}${r.guessSays ? ` guess=${r.guessSays}` : ""}`;
  combos.set(key, (combos.get(key) ?? 0) + 1);
}
for (const [k, n] of [...combos].sort((a, b) => b[1] - a[1])) console.log(`   ${String(n).padStart(4)}  ${k}`);
console.log("\n4. the victim on these hits: offscreen (flags 5, 0x80) on the frame, and on the frame before");
const vt = new Map();
for (const r of ledgerRows) {
  const key = `${r.victimFroze ? "froze" : "no freeze"}, offscreen now ${r.victimOffscreen}, before ${r.victimOffscreenBefore}, defender bit ${r.victimDefender}, another 1.00 60 frames away ${r.cadence}`;
  vt.set(key, (vt.get(key) ?? 0) + 1);
}
for (const [k, n] of [...vt].sort((a, b) => b[1] - a[1])) console.log(`   ${String(n).padStart(4)}  ${k}`);
const spells = ledgerRows.filter((r) => !r.victimFroze && r.spell != null).map((r) => r.spell);
console.log(`\n   frames offscreen when a no-freeze hit landed, on the ${spells.length} offscreen ones: ${spells.sort((a, b) => a - b).join(" ")}`);
if (args.includes("--list")) for (const r of ledgerRows) console.log(`   ${replayLabel(r.file)} f${r.frame} P${r.victim} ${r.outcome} truth P${r.truth} ${r.truthSays}${r.guessSays ? ` guess P${r.guess} ${r.guessSays} by ${r.method}` : ""}`);
