// Reflected projectiles: does Melee's own arithmetic reproduce what they deal?
//
// A reflector hands a projectile its damage multiplier (ftColl_80077464, ft/ftcoll.c at
// 772e531: item->xC6C = the ReflectDesc's x18_damage_mul), and when the item turns around it
// rebuilds each live hitbox (Item_80269F14, "On Reflect", it/item.c at e645a71):
//
//     damage = (int)(hit.damage * xC6C + 0.99f), capped at it_804D6D28->xD8
//     it_80272460(&hit, damage, item)   -- hit.damage = ft_80089228(new owner, the item's
//                                          own attack id, ...): staled by the REFLECTOR's
//                                          queue for the move that fired it
//
// So a reflection does not multiply a projectile's damage by 1.5, the figure the resolver
// assumes (ITEM_REFLECT_MULTIPLIER in src/resolveAttacker.mjs): it rounds the product up to
// a whole number and stales it all over again. The multipliers are read off the disc by
// scripts/read-reflection-data.mjs: 1.5 for a Fox's or Falco's Shine, 0.5 for any
// powershield. The cap xD8 is an unnamed field of the item common data and has not been read.
//
// A Fox laser carries a second change of its own. Its item script (PlFx.dat, article 0,
// state 0) creates its hitboxes at 3 and sets them to 2 at its frame 18 (it_80279544, which
// writes through it_80272460 again, so the 2 is staled by whoever owns the laser then);
// Falco's sets nothing after its 3s. Over the replays, a Fox laser's hit switches from 3 to
// 2 at the sixteenth frame after it first shows in the item list (scripts/
// probe-laser-damage.mjs), so that is the frame the change is applied at here; the two
// frames between the script's 18 and the replay's 16 are not accounted for.
//
// This finds every hit by a projectile that changed hands in flight, over the replays walked,
// and predicts it the game's way wherever every step is known: a fixed-damage projectile --
// a laser, 3 from the Blaster and 2 from a back or up throw (the item script's two states),
// or a Sheik needle, 3 -- reflected by a Shine or a powershield. The prediction is the sum over every
// reflected projectile that vanished on the victim on the frame. Every other change of hands
// -- Nayru's Love, a cape, an item caught, a projectile of no fixed damage -- is listed with
// the new owner's state, unpredicted. Beside each hit: whom the attack-instance record (or,
// in a replay too old for one, lastHitBy) credits, and what the resolver answers when blinded
// and masked as that replay's harness does it.
//
// Replays are printed by scripts/lib/replay-label.mjs, never by name.
//
// Usage: node scripts/probe-reflections.mjs [folder] [--from N] [--limit N]
// --limit is an end index, as everywhere here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

process.env.SDS_DISABLE_METHODS = [process.env.SDS_DISABLE_METHODS, "instance"].filter(Boolean).join(",");
const { calcDamageTaken, characters } = await import("@slippi/slippi-js/node");
const { resolveAttacker, attackerByInstance } = await import("../src/resolveAttacker.mjs");
const { createStaleMoves } = await import("../src/staleMoves.mjs");
const { selectIdOnFrame } = await import("../src/replayFlags.mjs");
const fc = await import("./lib/frame-cache.mjs");
const { replayLabel } = await import("./lib/replay-label.mjs");

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const ROOT = args.find((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1])) ?? "D:/Slippi/doubles";
const INVALID_SENTINEL = 6;
// How far from the victim, the frame before, a projectile may be and still be the one that hit.
const RADIUS = 30;
const FOX_LASER = 54;
const FALCO_LASER = 55;
const NEEDLE = 79;
const BLASTER = 18;
const THROW_LASER_MOVES = new Set([54, 55]);
// What a projectile is created with, by the move that fired it -- null where it is not settled.
// Lasers: the item script's two states (scripts/read-reflection-data.mjs), 3 from the Blaster
// and 2 when fired during a back, up or down throw (ftfoxspecialn.c at 3f7e7ea: ThrowB,
// ThrowHi and ThrowLw spawn it in state 1) -- moves 54, 55 and 56. A down-throw laser (56)
// deals 1 over the replays, against the 2 its script creates -- plausibly the halving on the
// fighter still in the throw, not checked -- so it is not predicted.
function baseDamage(type, moveId) {
  if (type === NEEDLE) return moveId === BLASTER ? 3 : null;
  if (type !== FOX_LASER && type !== FALCO_LASER) return null;
  if (moveId === BLASTER) return 3;
  return THROW_LASER_MOVES.has(moveId) ? 2 : null;
}
// The Fox laser's second damage, and the replay frame it lands from.
const FOX_LASER_LATE_DAMAGE = 2;
const FOX_LASER_CHANGE_AGE = 16;
// Reflectors whose multiplier is read off the disc.
const SHINE_MULTIPLIER = Math.fround(1.5);
const POWERSHIELD_MULTIPLIER = Math.fround(0.5);
const SHINE_CHARACTERS = new Set(["Fox", "Falco"]);
const SHINE_STATES = [360, 368]; // SpecialLwStart to SpecialAirLwEnd (move-ids.json, special-states.json)
const GUARD_REFLECT = 182;
const f32 = Math.fround;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}
const atLeast = (version, min) => {
  const a = String(version).split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== b[i]) return (a[i] ?? 0) > b[i];
  return true;
};

const sim = createStaleMoves(resolveAttacker);
const rows = [];
let replays = 0;
const files = walk(ROOT).slice(FROM, LIMIT);
for (let j = 0; j < files.length; j++) {
  const file = files[j];
  const g = fc.read(fc.cacheDir(repo), file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  replays++;
  const F = g.frames;
  const keys = Object.keys(F).map(Number).sort((a, b) => a - b);
  // Every item's owners over its flight, by spawn id.
  const flights = new Map();
  for (const k of keys) {
    for (const item of new Map((F[k].items ?? []).map((it) => [it.spawnId, it])).values()) {
      let flight = flights.get(item.spawnId);
      if (!flight) flights.set(item.spawnId, (flight = { type: item.typeId, first: k, owners: [] }));
      if (flight.owners.at(-1)?.owner !== item.owner) flight.owners.push({ frame: k, owner: item.owner });
    }
  }
  const changed = new Set([...flights].filter(([, f]) => f.owners.length > 1).map(([id]) => id));
  if (!changed.size) continue;
  const scoreable = atLeast(g.settings.slpVersion, "3.16.0");
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (p, k) => characters.getCharacterInfo(selectIdOnFrame(F[k]?.players?.[p]?.post, chars.get(p)))?.name;
  // A change of hands: who, in what, and the multiplier where it is read off the disc.
  const reflection = (h) => {
    const st = F[h.frame]?.players?.[h.owner]?.post?.actionStateId;
    const was = F[h.frame - 1]?.players?.[h.owner]?.post?.actionStateId;
    const who = nameOn(h.owner, h.frame);
    const inShine = (s) => s >= SHINE_STATES[0] && s <= SHINE_STATES[1];
    const kind = SHINE_CHARACTERS.has(who) && (inShine(st) || inShine(was)) ? "Shine" : st === GUARD_REFLECT || was === GUARD_REFLECT ? "powershield" : null;
    return { ...h, who, st, was, kind, mul: kind === "Shine" ? SHINE_MULTIPLIER : kind === "powershield" ? POWERSHIELD_MULTIPLIER : null };
  };
  for (const k of keys) {
    const f = F[k];
    const prev = F[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post;
      const before = prev.players[v]?.post;
      if (!post || !before) continue;
      const dmg = calcDamageTaken(post, before);
      if (!(dmg > 0)) continue;
      const present = new Set((f.items ?? []).map((it) => it.spawnId));
      const beside = [...new Map((prev.items ?? []).map((it) => [it.spawnId, it])).values()].filter((it) => it.owner !== v && idxs.includes(it.owner) && Math.hypot(it.positionX - before.positionX, it.positionY - before.positionY) <= RADIUS);
      const reflected = beside.filter((it) => changed.has(it.spawnId) && flights.get(it.spawnId).owners.filter((o) => o.frame < k).length > 1);
      if (!reflected.length) continue;
      const vanished = reflected.filter((it) => !present.has(it.spawnId));
      const others = beside.filter((it) => !changed.has(it.spawnId) && !present.has(it.spawnId) && it.typeId !== 74 && it.typeId !== 75).length;
      // The game's arithmetic, step by step, for each reflected projectile that vanished here.
      const items = vanished.map((item) => {
        const flight = flights.get(item.spawnId);
        const hands = flight.owners.filter((o) => o.frame < k);
        const spawn = sim.spawnOf(F, k, idxs, chars, item.spawnId);
        const moveId = spawn?.moveId ?? null;
        const base = moveId == null ? null : baseDamage(flight.type, moveId);
        const changes = hands.slice(1).map(reflection);
        const born = spawn?.frame ?? flight.first;
        const events = changes.map((c) => ({ ...c, event: "reflect" }));
        if (flight.type === FOX_LASER && moveId === BLASTER && k - born >= FOX_LASER_CHANGE_AGE) events.push({ frame: born + FOX_LASER_CHANGE_AGE, event: "rewrite", owner: hands.filter((h) => h.frame <= born + FOX_LASER_CHANGE_AGE).at(-1).owner });
        events.sort((a, b) => a.frame - b.frame);
        let d = null;
        let steps = "";
        if (base != null && changes.every((c) => c.mul != null)) {
          const shot = sim.factorAt(F, born, k, idxs, chars, hands[0].owner, moveId);
          d = f32(base * shot);
          steps = `${base} x ${shot.toFixed(2)}`;
          for (const e of events) {
            const factor = sim.factorAt(F, e.frame, k, idxs, chars, e.owner, moveId);
            if (e.event === "reflect") {
              const whole = Math.trunc(f32(f32(d * e.mul) + f32(0.99)));
              d = f32(whole * factor);
              steps += ` -> ${e.kind} (int)(x${e.mul}+0.99) ${whole} x ${factor.toFixed(2)}`;
            } else {
              d = f32(FOX_LASER_LATE_DAMAGE * factor);
              steps += ` -> frame ${FOX_LASER_CHANGE_AGE} ${FOX_LASER_LATE_DAMAGE} x ${factor.toFixed(2)}`;
            }
          }
          steps += ` = ${d.toFixed(4)}`;
        }
        return { item, type: flight.type, shooter: hands[0].owner, moveId, born, changes, predicted: d, steps };
      });
      const predicted = items.length && items.every((x) => x.predicted !== null) ? items.reduce((a, x) => a + x.predicted, 0) : null;
      const last = reflected[0] && flights.get(reflected[0].spawnId).owners.filter((o) => o.frame < k).at(-1).owner;
      const truth = scoreable ? attackerByInstance(F, k, v, idxs) : idxs.includes(post.lastHitBy) && post.lastHitBy !== v ? post.lastHitBy : null;
      const raw = post.lastHitBy;
      const instance = post.instanceHitBy;
      post.lastHitBy = INVALID_SENTINEL;
      if (scoreable) post.instanceHitBy = 0;
      let answer;
      try {
        answer = resolveAttacker(f, v, idxs, chars, F, k);
      } finally {
        post.lastHitBy = raw;
        post.instanceHitBy = instance;
      }
      rows.push({ label: replayLabel(file), index: FROM + j, scoreable, frame: k, victim: v, dmg, items, reflected: reflected.length, vanished: vanished.length, others, predicted, truth, last, answer: answer?.index ?? null, method: answer?.method ?? null });
    }
  }
}

// Report.
const exact = (r) => r.predicted !== null && Math.abs(r.dmg - r.predicted) < 0.005;
const outcome = (r) => (r.truth === null ? "no truth" : r.answer === null ? (r.method ? "no player" : "open") : r.answer === r.truth ? "right" : "wrong");
const tally = (list) => {
  const t = new Map();
  for (const r of list) t.set(outcome(r), (t.get(outcome(r)) ?? 0) + 1);
  return [...t].map(([o, n]) => `${o} ${n}`).join(", ");
};
const describe = (r) => r.items.map((x) => `type ${x.type} move ${x.moveId} from P${x.shooter} f${x.born}, ${x.changes.map((c) => `f${c.frame} P${c.owner} ${c.who} ${c.was}->${c.st}${c.kind ? ` ${c.kind}` : ""}`).join(", ")}${x.steps ? ` [${x.steps}]` : ""}`).join(" + ");
const line = (r) => `  ${String(r.index).padStart(4)} ${r.label} f${r.frame} P${r.victim}${r.scoreable ? " scoreable" : ""}: ${r.dmg.toFixed(4)}${r.predicted === null ? "" : exact(r) ? " EXACT" : ` predicted ${r.predicted.toFixed(4)}`}; ${describe(r) || `${r.reflected} reflected beside, none vanished`}${r.others ? `; ${r.others} other projectile(s) vanished too` : ""}; truth ${r.truth === null ? "-" : "P" + r.truth}${r.last !== null && r.truth !== null && r.truth !== r.last ? " (not the last owner)" : ""}, chain ${r.answer === null ? (r.method ?? "open") : `P${r.answer} ${r.method}`}`;
const predicted = rows.filter((r) => r.predicted !== null);
console.log(`${files.length} replays walked (${replays} doubles); ${rows.length} hits beside a projectile that changed hands in flight`);
for (const kind of ["Shine", "powershield"]) {
  const list = predicted.filter((r) => r.items.some((x) => x.changes.some((c) => c.kind === kind)));
  console.log(`\npredicted, through a ${kind}: ${list.length}; exact to 0.005: ${list.filter(exact).length}; the record credits the last owner on ${list.filter((r) => r.truth !== null && r.truth === r.last).length} of ${list.filter((r) => r.truth !== null).length} with a truth; the chain, blinded: ${tally(list)}`);
}
console.log(`\nevery predicted hit that is not exact:`);
for (const r of predicted.filter((r) => !exact(r))) console.log(line(r));
const rest = rows.filter((r) => r.predicted === null);
console.log(`\nnot predicted -- a reflector or a projectile whose numbers are not read, or nothing reflected vanished: ${rest.length}; the chain, blinded: ${tally(rest)}`);
for (const r of rest) console.log(line(r));
console.log(`\nevery exact one:`);
for (const r of predicted.filter(exact)) console.log(line(r));
