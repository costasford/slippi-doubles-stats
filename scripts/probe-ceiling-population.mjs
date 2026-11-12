// What puts a hit's damage above the largest nominal damage of its attacker's move?
//
// MOVE_DAMAGE_CEILING (1.15) lets move timing credit a move with up to 15% more than its
// largest hitbox, and at 1.01 move timing withdraws 452 answers (OUTSTANDING.md 2e). The
// sixteen hits that ceiling decides turned out to be three things Melee does. This asks
// whether the same three account for the whole population: every labelled hit whose
// damage is more than 1% above the largest nominal damage of the named attacker's move,
// read from their state on the damage frame -- or on the frame before, if they were hit on
// it themselves, the projection move timing makes. (Move timing also looks back up to four
// frames; this does not, so the population is close to move timing's, not identical.)
//
// Each hit goes in the first of these that it shows:
//
//   holder  The victim is held or thrown, and a player in a grab or throw state beside
//           them took damage this frame. When a holder is launched, ftCo_800DE854 puts the
//           holder's slot-1 throw hitbox onto the fighter they hold as well -- a grab's
//           (2, or 6 for Sheik and Jigglypuff) or a throw's (3), read off the disc here.
//           Checked: the damage less that hitbox, staled by anything from 0.55 to 1, must be
//           a halved direct hit of the attacker's move -- or, where the record names the
//           holder (ftColl_8007891C credits the transfer to them), that hitbox alone.
//   charge  The move is a smash -- a common smash state, or a character's own state that
//           plays a smash animation -- and its animation counter held still outside hitlag:
//           charging sets the animation rate to 0 (ft_0DF0.c), for one frame more than the
//           frames charged. Checked: the damage must be within the move's largest hitbox
//           times the charge those frames allow, (damageMul - 1) x frames / holdFrame + 1,
//           with the command's charge_rate 350 and charge_frames 60 -- what command 56
//           carries on every smash on the disc (framedata-disc.json's smashCharge).
//   lasers  Fox's or Falco's back, up or down throw, which fire lasers of 2 each ("Fox
//           (SSBM)/Up throw" and the rest, cited at resolveViaThrowLaser) that the throw's
//           damage range does not include. Configuration only.
//   throw   Any other throw. Its damage range is read from the throw's animation hitboxes
//           and leaves out the release (slot 0, read off the disc), which lands on the
//           fighter thrown and on bystanders too (OUTSTANDING.md 8b). Checked: the damage
//           must be within the release plus the largest animation hitbox.
//   two     More than one source on the frame. The victim's own freeze is too short for the
//           whole damage to be one hit (ftCommon_CalcHitlag freezes from the largest single
//           hit's whole-number damage, so a freeze of h caps one hit below 3h - 6; not asked
//           of a crouching victim or an electric move), or too long for the attacker's move
//           to have caused (so a bigger or electric hit landed too), or another player's
//           hitbox connected within 30 units, or a projectile vanished within 25 units, or
//           a thrown victim was let go on this frame, when the thrower's release lands too.
//   other   None of those.
//
// It also tallies every smash hit, above nominal or not, as a test of the charge reading: if
// the stall is the charge, a smash whose counter never stalled should almost never exceed
// nominal, and one whose counter did should stay within the charge its stall allows.
//
// Reads the frame cache and the disc. Prints characters, states and file timestamps only.
//
// Usage: node scripts/probe-ceiling-population.mjs <folder> --iso "<disc image>"
//          [--from N] [--limit N] [--workers N]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const optStr = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
const iso = optStr("--iso");
if (!iso) {
  console.error('usage: node scripts/probe-ceiling-population.mjs <folder> --iso "<disc image>" [--from N] [--limit N] [--workers N]');
  process.exit(2);
}
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

const CEILING = 1.15;
const THRESHOLD = 1.01;
const CHARGE_RATE = 350; // the subaction command's charge_rate, assumed (see header)
const CHARGE_FRAMES = 60; // its charge_frames, assumed
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;
const HELD = [0xdf, 0xe8]; // HELD_RANGE in src/resolveAttacker.mjs
const THROWN = [0xef, 0xf3]; // ThrownF .. ThrownLwWomen
const GRABBING = [0xd4, 0xde]; // GRABBING_RANGE: grabs and throws
const DAMAGE = [0x4b, 0x5b]; // DAMAGE_RANGE
const SQUAT = [0x27, 0x28]; // SQUAT_STATES
const SMASH = [58, 64]; // forward, up and down smash
const THROWS = [0xdb, 0xdc, 0xdd, 0xde]; // THROW_STATES
// The disc subaction a holder's state plays, for its slot-1 throw hitbox.
const HOLD_SUBACTION = { 0xd4: "Catch", 0xd5: "Catch", 0xd6: "CatchDash", 0xd7: "CatchDash", 0xd8: "Catch", 0xd9: "Catch", 0xda: "Catch", 0xdb: "ThrowF", 0xdc: "ThrowB", 0xdd: "ThrowHi", 0xde: "ThrowLw" };
// The character files, as scripts/build-framedata-disc.mjs names them.
const CHARACTER_FILES = {
  PlMr: "Mario", PlFx: "Fox", PlCa: "Captain Falcon", PlDk: "Donkey Kong", PlKb: "Kirby", PlKp: "Bowser", PlLk: "Link", PlSk: "Sheik",
  PlNs: "Ness", PlPe: "Peach", PlPp: "Popo", PlNn: "Nana", PlPk: "Pikachu", PlSs: "Samus", PlYs: "Yoshi", PlPr: "Jigglypuff",
  PlMt: "Mewtwo", PlLg: "Luigi", PlMs: "Marth", PlZd: "Zelda", PlCl: "Young Link", PlDr: "Dr. Mario", PlPc: "Pichu",
  PlGw: "Mr. Game & Watch", PlGn: "Ganondorf", PlFe: "Roy", PlFc: "Falco",
};

// Every character's slot-0 and slot-1 throw hitbox damage, by the subaction that writes
// it, read straight off the disc.
async function readSlotOne() {
  const { extractHitboxes } = await import("./extract-hitboxes.mjs");
  const fd = fs.openSync(iso, "r");
  const read = (offset, length) => {
    const buf = Buffer.alloc(length);
    fs.readSync(fd, buf, 0, length, offset);
    return buf;
  };
  const header = read(0, 0x440);
  const fst = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
  const entryCount = fst.readUInt32BE(8);
  const stringTable = entryCount * 12;
  const nameAt = (o) => {
    let end = stringTable + o;
    while (end < fst.length && fst[end] !== 0) end++;
    return fst.subarray(stringTable + o, end).toString("latin1");
  };
  const files = new Map();
  for (let i = 1; i < entryCount; i++) {
    const at = i * 12;
    if (fst[at] === 1) continue;
    files.set(nameAt((fst[at + 1] << 16) | (fst[at + 2] << 8) | fst[at + 3]), { offset: fst.readUInt32BE(at + 4), size: fst.readUInt32BE(at + 8) });
  }
  const out = {};
  for (const [code, name] of Object.entries(CHARACTER_FILES)) {
    const entry = files.get(`${code}.dat`);
    if (!entry) continue;
    const parsed = extractHitboxes(read(entry.offset, entry.size));
    if (!parsed) continue;
    for (const [index, list] of parsed.throws) {
      const m = /ACTION_(Catch|CatchDash|ThrowF|ThrowB|ThrowHi|ThrowLw)_figatree$/.exec(parsed.names.get(index) ?? "");
      if (!m) continue;
      const one = list.find((h) => h.id === 1);
      const zero = list.find((h) => h.id === 0);
      if (one) (out[name] ??= {})[m[1]] = one.damage;
      if (zero) (out[name] ??= {})[`${m[1]}.release`] = zero.damage;
    }
  }
  fs.closeSync(fd);
  return out;
}

if (isChild) {
  const { characters } = await import("@slippi/slippi-js/node");
  const { getMoveDamageRange, moveCouldBeElectric } = await import("../src/framedata.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const slotOne = await readSlotOne();
  // A smash is one of the common states 58-64, or a character's own state that plays a
  // smash animation -- Peach's three forward-smash weapons (349-351), Ness's and Mr. Game &
  // Watch's smashes -- by the state-to-animation map the resolver itself uses.
  const specialStates = JSON.parse(fs.readFileSync(path.join(here, "../src/data/special-states.json"), "utf8")).characters;
  const discNames = JSON.parse(fs.readFileSync(path.join(here, "../src/data/framedata-disc.json"), "utf8")).characters;
  const isSmash = (who, st) => {
    if (inRange(st, SMASH)) return true;
    const entry = specialStates[who];
    if (!entry) return false;
    if (/^Attack(S4|Hi4|Lw4)/.test(entry.commonStates?.[st] ?? "")) return true;
    const sub = entry.states?.[st];
    return sub != null && /ACTION_Attack(S4|Hi4|Lw4)/.test(discNames[who]?.[sub]?.name ?? "");
  };
  // Copied from noFreshHitlag / freshHitlag in src/resolveAttacker.mjs.
  const fresh = (now, before) => !!now && now.hitlagRemaining != null && now.hitlagRemaining > 0 && !(before?.hitlagRemaining != null && now.hitlagRemaining === before.hitlagRemaining - 1);
  // *(CHARGE_RATE / 256 is 1.3671875 at 350; the game's multiplier is 0.003906f x 350 = 1.3671 in float32 --
  // src/framedata.mjs's game-charge, OUTSTANDING.md 7a, "The smash charge's own arithmetic -- built". Kept as this
  // probe ran.)*
  const charge = (frames) => 1 + (CHARGE_RATE / 256 - 1) * (Math.min(frames, CHARGE_FRAMES) / CHARGE_FRAMES);
  // Frames charged: the longest run of an unchanged animation counter, outside hitlag (which
  // also stops the animation), in the run of frames the attacker spent in this state.
  const chargeFramesOf = (P, a, st, end) => {
    const run = [];
    for (let t = end; P(t, a)?.actionStateId === st && run.length < 240; t--) run.unshift(P(t, a));
    let longest = 1;
    let cur = 1;
    for (let r = 1; r < run.length; r++) {
      const still = run[r].actionStateCounter === run[r - 1].actionStateCounter && !(run[r].hitlagRemaining > 0) && !(run[r - 1].hitlagRemaining > 0);
      cur = still ? cur + 1 : 1;
      if (cur > longest) longest = cur;
    }
    return longest >= 2 ? longest - 1 : 0;
  };

  const out = { games: 0, labelled: 0, noRange: 0, withRange: 0, bands: {}, otherByMove: {}, otherSamples: {}, holderUnpriced: 0, smash: {} };
  const files = walk(root);
  for (let i = opt("--from", 0); i < Math.min(opt("--limit", Infinity), files.length); i++) {
    let game;
    try {
      game = fc.read(dir, files[i]);
    } catch {
      continue;
    }
    if (!game?.settings?.players || game.settings.players.length < 3) continue;
    out.games++;
    const idxs = game.settings.players.map((p) => p.playerIndex);
    const nameOf = new Map(game.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
    const F = game.frames;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    const hurt = (t, j) => {
      const n = P(t, j);
      const b = P(t - 1, j);
      return !!n && !!b && n.percent > b.percent + 0.001;
    };
    for (const k of Object.keys(F).map(Number)) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        const a = now.lastHitBy;
        if (a == null || a === v || !idxs.includes(a)) continue;
        out.labelled++;
        const at = P(k, a);
        const atBefore = P(k - 1, a);
        if (!at) continue;
        const hitThisFrame = inRange(at.actionStateId, DAMAGE) && hurt(k, a);
        const st = hitThisFrame && atBefore ? atBefore.actionStateId : at.actionStateId;
        const range = getMoveDamageRange(nameOf.get(a), st);
        if (!range) {
          out.noRange++;
          continue;
        }
        out.withRange++;
        const ratio = dmg / range.max;
        // Every smash, not only those above nominal: if the stall is the charge, a smash that
        // never stalled should almost never exceed nominal, and one that did should stay
        // within the charge its stall allows.
        const smash = isSmash(nameOf.get(a), st);
        const smashFrames = smash ? chargeFramesOf(P, a, st, hitThisFrame ? k - 1 : k) : 0;
        if (smash) {
          const row = (out.smash[smashFrames > 0 ? "charged" : "uncharged"] ??= { n: 0, overNominal: 0, overPredicted: 0 });
          row.n++;
          if (ratio > THRESHOLD) row.overNominal++;
          if (dmg > range.max * charge(smashFrames) * THRESHOLD + 0.02) row.overPredicted++;
        }
        if (!(ratio > THRESHOLD)) continue;
        const band = ratio <= CEILING ? `${THRESHOLD}-${CEILING}` : `over ${CEILING}`;
        const flags = {};

        // holder: the victim held or thrown, a player in a grab or throw state beside them hurt this frame.
        let bucket = null;
        const heldNow = inRange(before.actionStateId, HELD) || inRange(before.actionStateId, THROWN);
        if (heldNow) {
          let holder = null;
          let best = Infinity;
          for (const j of idxs) {
            if (j === v) continue;
            const pj = P(k - 1, j);
            if (!pj || !inRange(pj.actionStateId, GRABBING)) continue;
            const d = Math.hypot(pj.positionX - before.positionX, pj.positionY - before.positionY);
            if (d < best && d <= 40) {
              best = d;
              holder = j;
            }
          }
          if (holder != null && hurt(k, holder)) {
            bucket = "holder";
            const sub = HOLD_SUBACTION[P(k - 1, holder).actionStateId];
            const t = slotOne[nameOf.get(holder)]?.[sub];
            if (t == null) {
              out.holderUnpriced++;
            } else if (holder === a) {
              // ftColl_8007891C credits the transfer to the holder, so the record can name
              // them: then the victim took the holder's slot-1 hitbox alone.
              flags.holderArithmetic = dmg >= 0.55 * t - 0.02 && dmg <= t + 0.02;
            } else {
              const lo = 0.5 * range.min * 0.55 - 0.02;
              const hi = 0.5 * range.max * 1.01 + 0.02;
              flags.holderArithmetic = dmg - t <= hi && dmg - 0.55 * t >= lo;
            }
          }
        }

        // charge: a smash whose counter held still outside hitlag.
        if (!bucket && smashFrames > 0) {
          bucket = "charge";
          flags.chargeBound = dmg <= range.max * charge(smashFrames) + 0.02;
        }

        // lasers: Fox's or Falco's back, up or down throw.
        if (!bucket && ["Fox", "Falco"].includes(nameOf.get(a)) && [0xdc, 0xdd, 0xde].includes(st)) bucket = "lasers";

        // throw: a throw's damage includes its release, on the fighter thrown or a bystander.
        if (!bucket && THROWS.includes(st)) {
          bucket = "throw";
          const release = slotOne[nameOf.get(a)]?.[`${HOLD_SUBACTION[st]}.release`];
          if (release != null) flags.throwArithmetic = dmg <= (release + range.max) * 1.01 + 0.02;
        }

        // two: more than one source on the frame.
        const crouched = SQUAT.includes(before.actionStateId);
        const electric = moveCouldBeElectric(nameOf.get(a), st);
        const vh = now.hitlagRemaining;
        flags.freezeCap = !heldNow && !crouched && !electric && fresh(now, before) && dmg >= 3 * vh - 6 + 0.01;
        // The longest freeze the attacker's largest hitbox can give (electric allowed for).
        const longest = Math.floor(Math.floor(range.max / 3 + 3) * (electric ? 1.5 : 1));
        flags.freezeTooLong = !heldNow && fresh(now, before) && vh > longest;
        flags.otherConnected = idxs.some((j) => {
          if (j === a || j === v) return false;
          const pj = P(k, j);
          if (!pj || hurt(k, j) || !fresh(pj, P(k - 1, j))) return false;
          return Math.hypot(pj.positionX - now.positionX, pj.positionY - now.positionY) <= 30;
        });
        const spawnedNow = new Set((F[k]?.items ?? []).map((it) => it.spawnId));
        flags.itemVanished = (F[k - 1]?.items ?? []).some((it) => it.owner !== v && !spawnedNow.has(it.spawnId) && Math.hypot((it.positionX ?? 0) - before.positionX, (it.positionY ?? 0) - before.positionY) <= 25);
        // A thrown fighter let go on this frame takes the thrower's release as well, and a
        // release freezes nobody.
        flags.releasedNow = inRange(before.actionStateId, THROWN) && !inRange(now.actionStateId, THROWN);
        if (!bucket && (flags.freezeCap || flags.freezeTooLong || flags.otherConnected || flags.itemVanished || flags.releasedNow)) bucket = "two";
        if (!bucket) bucket = "other";

        const row = ((out.bands[band] ??= {})[bucket] ??= { n: 0 });
        row.n++;
        for (const [f, on] of Object.entries(flags)) if (on) row[f] = (row[f] ?? 0) + 1;
        if (bucket === "other") {
          const key = `${nameOf.get(a)} ${st}`;
          const byMove = (out.otherByMove[band] ??= {});
          byMove[key] = (byMove[key] ?? 0) + 1;
          const samples = (out.otherSamples[band] ??= []);
          if (samples.length < 60) {
            samples.push({ f: path.basename(files[i]), frame: k, by: nameOf.get(a), st, vic: nameOf.get(v), vSt: before.actionStateId, dmg: Number(dmg.toFixed(2)), range: `${range.min}-${range.max}`, ratio: Number(ratio.toFixed(3)), vh });
          }
        }
      }
    }
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const files = walk(root);
const FROM = opt("--from", 0);
const END = Math.min(opt("--limit", Infinity), files.length);
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));
const span = Math.max(1, Math.ceil((END - FROM) / WORKERS));
const slices = [];
for (let s = FROM; s < END; s += span) slices.push([s, Math.min(s + span, END)]);
console.log(`replays ${FROM + 1}-${END} of ${root}, ${slices.length} workers`);
const t0 = Date.now();

const merged = { games: 0, labelled: 0, noRange: 0, withRange: 0, bands: {}, otherByMove: {}, otherSamples: {}, holderUnpriced: 0, smash: {} };
await Promise.all(
  slices.map(
    ([f, t], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--iso", iso, "--from", String(f), "--limit", String(t)], { stdio: ["ignore", "pipe", "pipe"] });
        let o = "";
        let e = "";
        child.stdout.on("data", (d) => (o += d));
        child.stderr.on("data", (d) => (e += d));
        child.on("close", (c) => {
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-800)}`));
          const r = JSON.parse(o);
          for (const key of ["games", "labelled", "noRange", "withRange", "holderUnpriced"]) merged[key] += r[key];
          for (const [band, buckets] of Object.entries(r.bands)) {
            for (const [bucket, row] of Object.entries(buckets)) {
              const into = ((merged.bands[band] ??= {})[bucket] ??= {});
              for (const [k, n] of Object.entries(row)) into[k] = (into[k] ?? 0) + n;
            }
          }
          for (const [kind, row] of Object.entries(r.smash)) {
            const into = (merged.smash[kind] ??= {});
            for (const [k, n] of Object.entries(row)) into[k] = (into[k] ?? 0) + n;
          }
          for (const [band, byMove] of Object.entries(r.otherByMove)) {
            const into = (merged.otherByMove[band] ??= {});
            for (const [k, n] of Object.entries(byMove)) into[k] = (into[k] ?? 0) + n;
          }
          for (const [band, samples] of Object.entries(r.otherSamples)) {
            const into = (merged.otherSamples[band] ??= []);
            into.push(...samples.slice(0, Math.max(0, 60 - into.length)));
          }
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} games, ${merged.labelled} labelled hits; ${merged.withRange} with a damage range for the named attacker's move, ${merged.noRange} without (not move timing's population)\n`);
for (const kind of ["uncharged", "charged"]) {
  const row = merged.smash[kind] ?? { n: 0, overNominal: 0, overPredicted: 0 };
  console.log(`every ${kind} smash hit: ${row.n}; above nominal ${row.overNominal} (${row.n ? ((100 * row.overNominal) / row.n).toFixed(1) : 0}%); above the charge its stall allows ${row.overPredicted}`);
}
console.log("");
const ORDER = ["holder", "charge", "lasers", "throw", "two", "other"];
const DETAIL = { holder: "holderArithmetic", charge: "chargeBound", throw: "throwArithmetic" };
for (const band of [`${THRESHOLD}-${CEILING}`, `over ${CEILING}`]) {
  const buckets = merged.bands[band] ?? {};
  const total = ORDER.reduce((s, b) => s + (buckets[b]?.n ?? 0), 0);
  console.log(`damage over nominal ${band}: ${total} hits`);
  for (const b of ORDER) {
    const row = buckets[b] ?? { n: 0 };
    const pct = total ? ((100 * row.n) / total).toFixed(1) : "0.0";
    const detail = DETAIL[b] ? `  arithmetic consistent on ${row[DETAIL[b]] ?? 0}` : "";
    const also = ["freezeCap", "freezeTooLong", "otherConnected", "itemVanished", "releasedNow"].map((f) => `${f} ${row[f] ?? 0}`).join(", ");
    console.log(`  ${b.padEnd(7)} ${String(row.n).padStart(6)}  ${pct.padStart(5)}%${detail}   [${also}]`);
  }
  console.log("");
}
if (merged.holderUnpriced) console.log(`holder hits whose holder's slot-1 hitbox was not found: ${merged.holderUnpriced}\n`);
for (const band of [`${THRESHOLD}-${CEILING}`, `over ${CEILING}`]) {
  const top = Object.entries(merged.otherByMove[band] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 15);
  console.log(`"other" at ${band}, by the named attacker's move: ${top.map(([k, n]) => `${k} x${n}`).join(", ") || "none"}`);
  for (const s of (merged.otherSamples[band] ?? []).slice(0, band.startsWith("over") ? 25 : 60)) {
    console.log(`  ${s.f} f${s.frame}  ${s.by} ${s.st} (${s.range}) -> ${s.vic} [${s.vSt}]  dmg ${s.dmg}  x${s.ratio}  victim freeze ${s.vh}`);
  }
  console.log("");
}
console.log(`\ndone in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
