// The residue ledger: every hit a harness arm gets wrong or leaves open, assigned to the
// one mechanism its frames show.
//
// The work left in this project is organised by the residue rather than by leads
// (OUTSTANDING.md, "What remains"): a lead earns its place by how many of these hits it
// would explain, and the bucket that matters most is the last one -- hits that show none
// of the mechanisms below, which are what is not yet understood. Re-run it on every
// arm that ships; it reads the arm's per-hit files and the frame cache, nothing else.
//
// Each hit gets the FIRST class whose evidence it shows, in this order:
//
//   holder      the victim was held or thrown the frame before, and somebody other than
//               the named attacker held them and was launched on this one: the holder
//               transfer (modelled since 9c9df29, so anything here is its residue).
//   commandGrab the victim was in a command grab's capture, on either frame: Donkey Kong's
//               carry, the Falcon and Ganondorf dive, Yoshi's egg, Bowser's klaw, Kirby's
//               inhale, Mewtwo's confusion (ftCommon/forward.h, 271-292 and 301-304).
//   tick1       exactly 1.00 damage and no freeze: one signature, whatever it turns out
//               to be -- 53 hits of it at 9c9df29.
//   throw       the named attacker was mid-throw, or the victim was in their throw:
//               a release, or a thrown body hitting a bystander.
//   item        an item the named attacker owns is within ITEM_NEAR of the victim, and
//               their own body is not on a hit frame: a projectile or a thrown item.
//   twoHits     more than one hit landed on the victim on this frame. Two readings:
//               the victim froze for less than one hit of this damage gives
//               (ftCommon_CalcHitlag: (int)((int)(D/3 + 3) x mul), and (int)(x 2/3) more
//               for a crouching victim, with D the frame's LARGEST hit, truncated --
//               ftColl_80076640 keeps it in x183C_applied while the percent rises by the
//               sum); or two or more other fighters froze fresh, unhurt, on this frame.
//   noFreeze    the victim did not freeze: damage that lands without a hit on the frame
//               (a deferred hit, a tick), where no freeze rule can say anything.
//   dataGap     the named attacker's state has no hitbox and no damage range anywhere
//               the resolver looks, and they are not in hitstun: a frame-data gap.
//   inFlight    the named attacker is in hitstun and was not hit on this frame, so what
//               hit the victim was already in flight, or their swing is older than any
//               lookback.
//   guessIdle   (errors) the wrong guess never connected; the named attacker did --
//               the "your hitbox did not land" lead.
//   guessBusy   (errors) the guess connected, as many fighters were hurt as connected:
//               the guess very likely hit somebody else.
//   notUnderstood  none of the above.
//
// The third pass's definitions are kept (OUTSTANDING.md, item 4): connected = a fresh
// freeze while unhurt, hurt = the percent rose.
//
// Reads the frame cache only. Names a replay by Slippi's timestamp, or a hash where the
// file was renamed (scripts/lib/replay-label.mjs). Never prints names or codes.
//
// Usage: node scripts/census-residue.mjs [arm] [--list] [--json out.json] [folder]
//   arm is a name under .cache (default full-ht-115); --list prints every hit's class;
//   --json writes every hit with its class, for a probe to take one class from.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js/node";
import { getMoveHitboxes, getMoveDamageRange, getMoveHitFrameWindows, getMoveReach } from "../src/framedata.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const LIST = args.includes("--list");
const JSON_OUT = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--json");
const ARM = positional[0] ?? "full-ht-115";
const ROOT = positional[1] ?? "D:/Slippi/doubles";
const ITEM_NEAR = 40;
const LOOKBACK = 4;
const HELD_LINKED = [0xdf, 0xe4];
const HOLDING_LINKED = [0xd4, 0xd9];
const THROW_STATES = [0xdb, 0xdc, 0xdd, 0xde];
const THROWN_STATES = [0xef, 0xf0, 0xf1, 0xf2];
// 356 is Captain Falcon's and Ganondorf's dive throw (SpecialHiThrow) and nobody else's: for Samus it is a bomb's
// state, and her two bomb hits were filed as throws (20260715T154659 f412, 20260715T155526 f1030; 23 Oct 2026).
const SPECIAL_THROWS = [356];
const SPECIAL_THROWERS = ["Captain Falcon", "Ganondorf"];
const DAMAGE_RANGE = [0x4b, 0x5b];
const SQUAT = [0x27, 0x28];
const COMMAND_GRABBED = [
  [271, 292],
  [301, 304],
];
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;

const load = (file) => {
  const f = path.join(here, "..", ".cache", ARM, file);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
};
const errors = load("instance-errors.json");
const hits = [
  ...errors.filter((e) => e.kind === "labelled").map((e) => ({ ...e, pop: "labelled", outcome: "wrong" })),
  ...load("instance-open-labelled.json").map((e) => ({ ...e, pop: "labelled", outcome: "open" })),
  ...errors.filter((e) => e.kind === "flinchless").map((e) => ({ ...e, pop: "flinchless", outcome: "wrong" })),
  ...load("instance-open-flinchless.json").map((e) => ({ ...e, pop: "flinchless", outcome: "open" })),
  ...errors.filter((e) => e.kind === "broken").map((e) => ({ ...e, pop: "broken", outcome: "wrong" })),
  ...load("instance-open.json").map((e) => ({ ...e, pop: "broken", outcome: "open" })),
];

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const wanted = new Set(hits.map((h) => h.file));
const fullPath = new Map(walk(ROOT).filter((f) => wanted.has(path.basename(f))).map((f) => [path.basename(f), f]));
const dir = fc.cacheDir(path.join(here, ".."));

const onHitFrame = (name, post) =>
  (getMoveHitFrameWindows(name, post.actionStateId) ?? []).some(({ totalFrames, start, end }) => {
    const loop = post.actionStateCounter % totalFrames;
    return loop >= start && loop <= end;
  });
// ftCommon_CalcHitlag with mul 1: the shortest freeze one hit of this whole damage gives.
const oneHitFreeze = (wholeDamage, crouching) => {
  const base = Math.trunc(wholeDamage * Math.fround(1 / 3) + 3);
  return crouching ? Math.trunc(base * (2 / 3)) : base;
};
const envDamage = (d) => (d <= 0 ? 0 : Math.trunc(d) || 1);

const byGame = new Map();
for (const h of hits) {
  if (!byGame.has(h.file)) byGame.set(h.file, []);
  byGame.get(h.file).push(h);
}

const rows = [];
let unreadable = 0;
for (const [file, list] of byGame) {
  const game = fullPath.has(file) ? fc.read(dir, fullPath.get(file)) : null;
  if (!game) {
    unreadable += list.length;
    continue;
  }
  const F = game.frames;
  const players = game.settings.players.map((p) => p.playerIndex);
  const nameOf = new Map(game.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
  for (const h of list) {
    const k = h.frame;
    const v = h.victim;
    const a = h.truth;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    const vNow = P(k, v);
    const vWas = P(k - 1, v);
    if (!vNow || !vWas || a == null) {
      unreadable++;
      continue;
    }
    const dmg = vNow.percent - vWas.percent;
    const fresh = (n, b) => !!n && !!b && (n.hitlagRemaining ?? 0) > 0 && (n.hitlagRemaining ?? 0) !== (b.hitlagRemaining ?? 0) - 1;
    const hurt = (j) => !!P(k, j) && !!P(k - 1, j) && P(k, j).percent - P(k - 1, j).percent > 0.001;
    const connected = players.filter((j) => j !== v && fresh(P(k, j), P(k - 1, j)) && !hurt(j));
    const hurtCount = players.filter(hurt).length;
    const victimFroze = fresh(vNow, vWas);

    // holder: the transfer's own conditions (holdTransfer in src/resolveAttacker.mjs).
    const held = inRange(vWas.actionStateId, HELD_LINKED);
    const thrownBy = THROW_STATES[THROWN_STATES.indexOf(vWas.actionStateId)];
    const launchedHolder = players.find((j) => {
      if (j === v || j === a) return false;
      const was = P(k - 1, j);
      const now = P(k, j);
      if (!was || !now || !(now.percent > was.percent) || !inRange(now.actionStateId, DAMAGE_RANGE)) return false;
      return held ? inRange(was.actionStateId, HOLDING_LINKED) : thrownBy !== undefined && was.actionStateId === thrownBy;
    });

    const aNow = P(k, a);
    const aWas = P(k - 1, a);
    const aName = nameOf.get(a);
    const aHurt = hurt(a);
    const aState = aHurt && aWas ? aWas.actionStateId : aNow?.actionStateId;
    const throwing = [aNow, aWas].some((p) => p && (THROW_STATES.includes(p.actionStateId) || (SPECIAL_THROWS.includes(p.actionStateId) && SPECIAL_THROWERS.includes(aName))));
    const inTheirThrow = thrownBy !== undefined && aWas?.actionStateId === thrownBy;

    const dist = aNow ? Math.hypot(aNow.positionX - vNow.positionX, aNow.positionY - vNow.positionY) : Infinity;
    const bodyOnHit = (() => {
      for (let back = 0; back <= LOOKBACK; back++) {
        const p = P(k - back, a);
        if (p && onHitFrame(aName, p) && dist <= Math.max(30, getMoveReach(aName, p.actionStateId) ?? 0)) return true;
      }
      return false;
    })();
    const itemNear = [F[k], F[k - 1]].some((fr) =>
      (fr?.items ?? []).some((it) => it.owner === a && Math.hypot(it.positionX - vNow.positionX, it.positionY - vNow.positionY) <= ITEM_NEAR),
    );

    const whole = envDamage(dmg - 0.005);
    const crouching = SQUAT.includes(vWas.actionStateId);
    const freezeSaysTwo = victimFroze && (vNow.hitlagRemaining ?? 0) < oneHitFreeze(whole, crouching);
    const twoConnected = connected.length >= 2;

    const hasData = aState != null && ((getMoveHitboxes(aName, aState) ?? []).length > 0 || getMoveDamageRange(aName, aState) != null);
    const aInHitstun = !!aNow && inRange(aNow.actionStateId, DAMAGE_RANGE) && !aHurt;

    const commandGrabbed = [vWas, vNow].some((p) => COMMAND_GRABBED.some((r) => inRange(p.actionStateId, r)));
    const tick = Math.abs(dmg - 1) < 0.005 && !victimFroze;

    let cls;
    if (launchedHolder !== undefined && (held || thrownBy !== undefined)) cls = "holder";
    else if (commandGrabbed) cls = "commandGrab";
    else if (tick) cls = "tick1";
    else if (throwing || inTheirThrow) cls = "throw";
    else if (itemNear && !bodyOnHit) cls = "item";
    else if (freezeSaysTwo || twoConnected) cls = "twoHits";
    else if (!victimFroze) cls = "noFreeze";
    else if (!hasData && !aInHitstun) cls = "dataGap";
    else if (aInHitstun) cls = "inFlight";
    else if (h.outcome === "wrong" && connected.length > 0 && !connected.includes(h.guess)) cls = "guessIdle";
    else if (h.outcome === "wrong" && connected.includes(h.guess) && hurtCount >= connected.length) cls = "guessBusy";
    else cls = "notUnderstood";

    rows.push({
      ...h,
      cls,
      dmg,
      victimLag: vNow.hitlagRemaining ?? 0,
      oneHit: oneHitFreeze(whole, crouching),
      connected: connected.length,
      hurtCount,
      aName,
      aState,
      bodyOnHit,
    });
  }
}

const CLASSES = ["holder", "commandGrab", "tick1", "throw", "item", "twoHits", "noFreeze", "dataGap", "inFlight", "guessIdle", "guessBusy", "notUnderstood"];
const COLS = [
  ["labelled", "wrong"],
  ["labelled", "open"],
  ["flinchless", "wrong"],
  ["flinchless", "open"],
  ["broken", "wrong"],
  ["broken", "open"],
];
console.log(`${ARM}: ${hits.length} hits, ${rows.length} classified, ${unreadable} unreadable\n`);
console.log(`${"class".padEnd(15)}${COLS.map(([p, o]) => `${p.slice(0, 5)} ${o}`.padStart(13)).join("")}${"total".padStart(8)}`);
for (const cls of CLASSES) {
  const n = COLS.map(([p, o]) => rows.filter((r) => r.cls === cls && r.pop === p && r.outcome === o).length);
  console.log(`${cls.padEnd(15)}${n.map((x) => String(x).padStart(13)).join("")}${String(n.reduce((s, x) => s + x, 0)).padStart(8)}`);
}
const tot = COLS.map(([p, o]) => rows.filter((r) => r.pop === p && r.outcome === o).length);
console.log(`${"all".padEnd(15)}${tot.map((x) => String(x).padStart(13)).join("")}${String(tot.reduce((s, x) => s + x, 0)).padStart(8)}`);

if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(rows.map(({ file, frame, victim, truth, guess, method, pop, outcome, cls, dmg }) => ({ file, frame, victim, truth, guess, method, pop, outcome, cls, dmg })), null, 1));

if (LIST) {
  console.log("");
  for (const r of rows.sort((x, y) => CLASSES.indexOf(x.cls) - CLASSES.indexOf(y.cls) || x.file.localeCompare(y.file) || x.frame - y.frame)) {
    console.log(
      `${r.cls.padEnd(14)} ${r.pop.slice(0, 5)} ${r.outcome.padEnd(5)} ${replayLabel(r.file)} f${r.frame} P${r.victim} dmg ${r.dmg.toFixed(2)} froze ${r.victimLag} (one hit: ${r.oneHit}) connected ${r.connected} hurt ${r.hurtCount}  truth P${r.truth} ${r.aName} st ${r.aState}${r.guess != null ? `  guess P${r.guess} by ${r.method}` : ""}`,
    );
  }
}
