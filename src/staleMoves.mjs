// Melee's stale-move table, rebuilt from a replay.
//
// Every player has one (src/melee/pl/plstale.c in the decomp): a ring of 10
// slots holding the move id and attack instance of each attack that landed,
// pushed once per instance (plStale_UpdateStaleMovesFromFighter, or
// ...FromItem for a projectile), and cleared when the player is KO'd
// (plStale_ResetStaleMoveTableForPlayer, from the death handler in ft_0D31.c).
// A hit landing on a fighter pushes, however it landed — a hitbox, a
// projectile, a throw's release, a thrown fighter's body (ftColl_8007891C and
// its callers) — and a hit on a shield doesn't. A hitbox's damage is fixed
// when the hitbox is made (ftColl_8007ABD0; it_80272460 for items): its
// whole-number damage times ft_80089118's factor, which is 1.0 less a slot
// value for each of the 9 most recent entries holding the same move id,
// nearest first, stopping at an empty slot. Move id 1 never stales. The slot
// values are the 9%, 8%, ... 1% steps a replay's pummels show (3.00, 2.73,
// 2.49, 2.28).
//
// The attack instance a push is keyed by is Melee's own, which is not the one
// Slippi 3.16 records. Fighter_ChangeMotionState passes each new state's move
// id (src/data/move-ids.json, from the decomp's motion-state tables) to
// ft_800890D0, which starts a new instance only when that move id differs
// from the fighter's current one or is 1 — so a landing lag state, which
// carries its aerial's move id, is the same attack. A few moves start one
// again within a state (ft_800892A0): the jabs, rapid jab and down tilt, and
// among specials Fox's and Falco's Blaster (every shot), Bowser's Fire
// Breath, Donkey Kong's Hand Slap, Marth's Dancing Blade, Yoshi's Egg Roll,
// Jigglypuff's Rollout, and Kirby's copies of the Blaster, Fire Breath and
// Rollout. A replay shows those as the state's counter starting over. Any
// other state's counter starts over in two ways. From its animation's last
// frame, it has been entered again — through a state the replay never shows,
// whose move id is 1, so it is a new attack; a state the decomp names as a
// loop, hold, wait or fall (src/data/move-ids.json, loopStates) runs its
// animation again instead, and keeps its attack. From earlier than that, the
// animation is looping in place: over 140 games recorded by Slippi 3.19,
// Jigglypuff's forward aerial started over from counters 34-38 in 251 cases
// with its attack instance unchanged every time, and from 39, its last frame,
// in 21 with a new one every time (.cache/restart-counters.mjs).
//
// Who landed each hit comes from the replay: a valid lastHitBy, or for a
// broken hit, whatever the caller's resolver answers. A hit is counted when
// the victim froze fresh on it, took a throw's release damage, or had a
// projectile its attacker owned beside them; a magnifying-glass tick shows
// none of those, and a phantom hit's damage, which lands as the victim's
// freeze runs out and pushes too (ftColl_8007BE3C), isn't counted. Neither is
// the second of two hits on one player on one frame, which the replay's hit
// record doesn't name.
//
// The table is the player slot's, not the fighter's: plStale_UpdateStaleMovesFromFighter
// takes it by ft->player_idx (pl/plstale.c at 4847219), and a Zelda's or Sheik's
// transformation, which swaps the slot's live fighter for the other
// (ftCommon_8007EFC8, ft/ftcommon.c at 3f7e7ea), never touches it -- so one table
// runs through the change. What lands is pushed by the landing fighter's own move id,
// and the two number their special states differently (Zelda's side special is states
// 343-348, Sheik's neutral special 341-348), so a state's move id has to be looked up
// by the character the frame records, not the one the settings name: that is what
// `name` in advanceSims is. Taken from the settings, a Zelda's Din's Fire went into the
// table as Sheik's neutral special and her Farore's Wind as Sheik's side special; over
// the 320 replays where somebody transforms, five hits after a Sheik had been Zelda --
// three needles, two up specials -- come out at the factor their damage shows only
// this way (2.73 = 3 x 0.91 where the settings' table gave 0.83; 11.04 = 12 x 0.92
// where it gave 1.00), OUTSTANDING.md 8h. SDS_NO_FRAME_CHARACTER=1 turns it off.

import { characters } from "@slippi/slippi-js";
import { selectIdOnFrame, settingsCharacters } from "./replayFlags.mjs";
import { hitDamage } from "./magnifyingGlass.mjs";

// characters.getCharacterInfo throws on a null or undefined id -- "Cannot read
// properties of undefined (reading 'toString')" -- so every call here that read
// `characterByIndex?.get(i)` was writing a guard that could not work: the
// optional chain anticipated a missing map and then handed undefined to a
// function that crashes on it, and the `?.name` afterwards never ran. Since
// resolveAttacker is exported, a caller who omits the character map (the fourth
// of six positional arguments) got a TypeError out of node_modules instead of
// the documented null. This declines instead.
const infoFor = (charId) => (charId == null ? null : characters.getCharacterInfo(charId));
import moveData from "./data/move-ids.json" with { type: "json" };
import { getMoveHitFrameWindows, getPummelHitFrame } from "./framedata.mjs";

const SLOT_VALUES = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01].map(Math.fround);
const DEAD = [0, 10];
const THROWN = [239, 240, 241, 242];
const THROWING = [219, 222];
// A projectile beside the victim the frame before; one that vanished on the
// hit (a laser, a needle) can have been a frame's flight further off.
const PROJECTILE_RADIUS = 25;
const VANISHED_PROJECTILE_RADIUS = 60;
// Items pulled out and thrown, whose hit carries the throw's move id — 1 —
// rather than the move that made them: whatever Peach pulls from the ground
// (a turnip, or a Bob-omb) and the bombs Link and Young Link pull out.
const THROWN_ITEM_TYPES = new Set([99]);
// Items that are a character's weapon rather than anything it fires, never
// the projectile that hit: Fox's and Falco's Blasters and Link's and Young
// Link's bows (It_Kind_Fox_Blaster, _Falco_Blaster, _Link_Bow, _CLink_Bow in the
// decomp's item kinds, 18 below the ids the replays record). A Fox's Blaster
// sat beside the player his lasers were hitting for 120 frames, and taken for
// the projectile, every laser counted as the same one.
const WEAPON_ITEM_TYPES = new Set([74, 75, 76, 77]);
// A projectile that hits on the frame it's fired never shows in the replay's
// item list, and a laser freezes nobody. What shows is its shooter, mid-move,
// facing the player it hit: the moves that fire one, by character.
export const FIRING_MOVES = {
  Fox: [18, 53, 54, 55, 56],
  Falco: [18, 53, 54, 55, 56],
  Sheik: [18],
  Mario: [18],
  Luigi: [18],
  "Dr. Mario": [18],
  Pikachu: [18],
  Samus: [19, 21],
};
export const FIRING_RADIUS = 60;
const PULLING_MOVES = { Peach: [21], Link: [21], "Young Link": [21] };
// How far back from a projectile's first frame to look for the move that made
// it: a laser can first show up after its owner has left the Blaster.
const SPAWN_LOOKBACK = 5;
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

// Moves whose code calls ft_800892A0: a new attack instance when the state's
// counter starts over.
const RENEWING_COMMON_MOVES = new Set([2, 3, 4, 5, 9]);
const RENEWING_MOVES = {
  Fox: [18],
  Falco: [18],
  Bowser: [18],
  Jigglypuff: [18],
  "Donkey Kong": [21],
  Marth: [19],
  Roy: [19],
  Yoshi: [19],
  Kirby: [23, 26, 35],
};

/** The move id Melee stales this action state's attack by, or null. */
export function moveIdOf(characterName, state) {
  if (state < 341) return moveData.common[state] ?? null;
  return moveData.characters[characterName]?.[state] ?? null;
}

// Whether a state whose counter starts over from prevCounter begins a new attack.
function renewsOnRestart(characterName, state, moveId, prevCounter) {
  if (RENEWING_COMMON_MOVES.has(moveId) || RENEWING_MOVES[characterName]?.includes(moveId)) return true;
  const loops = state < 341 ? moveData.loopStates?.common : moveData.loopStates?.characters?.[characterName];
  if (loops?.includes(state)) return false;
  const total = state === 217 ? getPummelHitFrame(characterName)?.totalFrames : getMoveHitFrameWindows(characterName, state)[0]?.totalFrames;
  return total != null && Math.round(prevCounter) >= total;
}

/** ft_80089118 over a table: { moves, index }. */
export function staleFactor(table, moveId) {
  if (moveId === 1) return 1;
  let f = Math.fround(1);
  let j = table.index !== 0 ? table.index - 1 : 9;
  for (let i = 0; i < 9; i++) {
    if (table.moves[j] === 0) return f;
    if (moveId === table.moves[j]) f = Math.fround(f - SLOT_VALUES[i]);
    j = j !== 0 ? j - 1 : 9;
  }
  return f;
}

const emptyTable = () => ({ moves: new Array(10).fill(0), keys: new Array(10).fill(null), index: 0 });

/**
 * A stale-move simulator whose broken hits are attributed by resolveBroken(frame,
 * victimIndex, playerIndices, characterByIndex, frames, frameNumber), which
 * returns { index } or null. Each simulator keeps its own per-game state.
 */
export function createStaleMoves(resolveBroken, { trace = null } = {}) {
  const games = new WeakMap();

  function gameFor(frames, playerIndices, characterByIndex) {
    let game = games.get(frames);
    if (game) return game;
    // Built once per game, so from the settings' characters even where the first caller
    // passes one frame's (resolveAttacker's charactersOnFrame).
    characterByIndex = settingsCharacters(characterByIndex);
    const keys = Object.keys(frames).map(Number);
    const first = Math.min(...keys);
    game = {
      first,
      last: Math.max(...keys),
      playerIndices,
      characterByIndex,
      frameCharacter: process.env.SDS_NO_FRAME_CHARACTER !== "1",
      names: new Map(playerIndices.map((p) => [p, infoFor(characterByIndex?.get(p))?.name ?? null])),
      simsThrough: first - 1,
      tableThrough: first - 1,
      counter: 0,
      sims: new Map(), // group+player -> { state, counter, moveId, instance, dead, byFrame: Map(frame -> { instance, moveId }) }
      tables: new Map(playerIndices.map((p) => [p, { ...emptyTable(), history: [{ frame: -Infinity, moves: new Array(10).fill(0), index: 0 }], beforePush: new Map() }])),
      spawns: new Map(), // item spawn id -> { frame, owner, instance, moveId }
      building: false,
    };
    games.set(frames, game);
    return game;
  }

  // Phase 1 of a frame: each fighter's state, and the attack instance it
  // carries; KOs clear tables; projectiles that appear take their owner's.
  function advanceSims(game, frames, j) {
    const frame = frames[j];
    for (const p of game.playerIndices) {
      const settingsName = game.names.get(p);
      for (const group of ["players", "followers"]) {
        const post = frame?.[group]?.[p]?.post;
        if (!post) continue;
        const key = `${group}${p}`;
        let sim = game.sims.get(key);
        if (!sim) {
          sim = { state: -1, counter: 0, moveId: 1, instance: 0, dead: false, byFrame: new Map() };
          game.sims.set(key, sim);
        }
        // The character this frame records (see the header); a follower is Nana, who never changes.
        let name = settingsName;
        if (game.frameCharacter && group === "players") {
          const picked = game.characterByIndex?.get(p);
          const now = selectIdOnFrame(post, picked);
          if (now !== picked) name = infoFor(now)?.name ?? null;
        }
        const state = post.actionStateId;
        const counter = post.actionStateCounter ?? 0;
        const moveId = moveIdOf(name, state) ?? 1;
        const changed = state !== sim.state;
        const restarted = !changed && counter + 0.5 < sim.counter && renewsOnRestart(name, state, moveId, sim.counter);
        if (changed || restarted) {
          if (restarted || moveId === 1 || moveId !== sim.moveId) sim.instance = ++game.counter;
          sim.moveId = moveId;
        }
        sim.state = state;
        sim.counter = counter;
        sim.byFrame.set(j, { instance: sim.instance, moveId: sim.moveId, state, name });
        const dead = inRange(state, DEAD);
        if (dead && !sim.dead) resetTable(game, p, j);
        sim.dead = dead;
      }
    }
    for (const item of frame?.items ?? []) {
      if (item?.spawnId == null || game.spawns.has(item.spawnId) || !game.playerIndices.includes(item.owner)) continue;
      const byFrame = game.sims.get(`players${item.owner}`)?.byFrame;
      let owner = byFrame?.get(j);
      for (let back = 1; owner && owner.moveId === 1 && back <= SPAWN_LOOKBACK; back++) {
        const earlier = byFrame.get(j - back);
        if (earlier && earlier.moveId !== 1) owner = earlier;
      }
      if (!owner) continue;
      const pulled = !!PULLING_MOVES[owner.name]?.includes(owner.moveId);
      game.spawns.set(item.spawnId, { frame: j, owner: item.owner, instance: owner.instance, moveId: owner.moveId, thrown: pulled || THROWN_ITEM_TYPES.has(item.typeId) });
    }
    game.simsThrough = j;
  }

  function resetTable(game, p, j) {
    const table = game.tables.get(p);
    Object.assign(table, emptyTable());
    table.beforePush = new Map();
    table.history.push({ frame: j, moves: [...table.moves], index: table.index });
  }

  function push(game, p, moveId, key, j) {
    if (moveId === 1 || moveId === null) return;
    const table = game.tables.get(p);
    for (let i = 0; i < 10; i++) if (moveId === table.moves[i] && key === table.keys[i]) return;
    table.beforePush.set(key, { frame: j, moves: [...table.moves], index: table.index });
    table.moves[table.index] = moveId;
    table.keys[table.index] = key;
    table.index = table.index === 9 ? 0 : table.index + 1;
    table.history.push({ frame: j, moves: [...table.moves], index: table.index });
  }

  // Phase 2 of a frame: the hits that landed on it, pushed once all are known
  // (every hitbox on the frame was made before any of them landed).
  function landHits(game, frames, j) {
    const frame = frames[j];
    const prev = frames[j - 1];
    const pushes = [];
    if (frame?.players && prev?.players) {
      const present = new Set((frame.items ?? []).map((item) => item?.spawnId));
      const previous = new Set((prev.items ?? []).map((item) => item?.spawnId));
      // A fighter frozen by a hit of their own starting on this frame. Hurt and hit alike read
      // the frame's damage less the magnifying glass's point, which no hit dealt (hitDamage).
      const frozeFresh = (p) => {
        const now = frame.players[p]?.post;
        const was = prev.players[p]?.post;
        return !!now && !!was && (now.hitlagRemaining ?? 0) > 0 && !((was.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining < was.hitlagRemaining) && !(hitDamage(now, was) > 0);
      };
      for (const v of game.playerIndices) {
        for (const group of ["players", "followers"]) {
          const post = frame[group]?.[v]?.post;
          const before = prev[group]?.[v]?.post;
          if (!post || !before || !(hitDamage(post, before) > 0.0001)) continue;
          const freshFreeze = (post.hitlagRemaining ?? 0) > 0 && !((before.hitlagRemaining ?? 0) > 0 && post.hitlagRemaining < before.hitlagRemaining);
          const raw = post.lastHitBy;
          let attacker = game.playerIndices.includes(raw) && !(raw === v && group === "players") ? raw : null;
          // The projectile that hit: one its owner lost on this frame, nearest
          // the victim, or else one beside them — still there, or fired on this
          // very frame.
          const projectileOf = (owner) => {
            let best = null;
            let bestScore = Infinity;
            const consider = (item, dist, vanished) => {
              if (item?.owner == null || item.owner === v || (owner !== null && item.owner !== owner) || WEAPON_ITEM_TYPES.has(item.typeId)) return;
              if (dist > (vanished ? VANISHED_PROJECTILE_RADIUS : PROJECTILE_RADIUS)) return;
              const score = (vanished ? 0 : 1000) + dist;
              if (score < bestScore) {
                bestScore = score;
                best = item;
              }
            };
            for (const item of prev.items ?? []) consider(item, Math.hypot(item.positionX - before.positionX, item.positionY - before.positionY), !present.has(item.spawnId));
            for (const item of frame.items ?? []) {
              if (previous.has(item.spawnId)) continue;
              consider(item, Math.hypot(item.positionX - post.positionX, item.positionY - post.positionY), false);
            }
            return best;
          };
          const throwRelease = THROWN.includes(before.actionStateId) && attacker !== null && inRange(prev.players[attacker]?.post?.actionStateId ?? -1, THROWING);
          const note = (what) => trace?.({ frame: j, victim: v, group, attacker, damage: hitDamage(post, before), what });
          // A shooter mid-move, facing the victim and close enough for what they
          // fired on this frame to have hit on it (see FIRING_MOVES).
          const firing = (p) => {
            const shooter = frame.players[p]?.post;
            if (!shooter || Math.hypot(shooter.positionX - post.positionX, shooter.positionY - post.positionY) > FIRING_RADIUS) return null;
            if ((post.positionX - shooter.positionX) * (shooter.facingDirection ?? 0) < 0) return null;
            for (const t of [j, j - 1]) {
              const at = game.sims.get(`players${p}`)?.byFrame.get(t);
              if (at && FIRING_MOVES[at.name]?.includes(at.moveId)) return at;
            }
            return null;
          };
          if (attacker === null) {
            const someoneFroze = game.playerIndices.some((p) => p !== v && frozeFresh(p));
            const someoneFiring = game.playerIndices.some((p) => p !== v && firing(p));
            if (group !== "players" || !(freshFreeze || someoneFroze || someoneFiring || projectileOf(null))) {
              note("broken, no sign of a hit");
              continue;
            }
            attacker = resolveBroken?.(frame, v, game.playerIndices, game.characterByIndex, frames, j)?.index ?? null;
            if (attacker === null || attacker === v) {
              note("broken, unresolved");
              continue;
            }
          }
          const attackerFroze = frozeFresh(attacker);
          const item = attackerFroze ? null : projectileOf(attacker);
          if (item) {
            const spawn = game.spawns.get(item.spawnId);
            if (spawn && !spawn.thrown) pushes.push({ player: attacker, moveId: spawn.moveId, key: spawn.instance });
            note(spawn ? `projectile type ${item.typeId} spawned f${spawn.frame} move ${spawn.moveId}${spawn.thrown ? " (thrown item, no push)" : ""}` : `projectile type ${item.typeId} with no spawn record`);
            continue;
          }
          // A projectile fired and landed on this frame, which the item list
          // never shows: the shot's own attack instance (each Blaster shot is a
          // new one).
          const shot = attackerFroze || freshFreeze || throwRelease ? null : firing(attacker);
          if (shot) {
            pushes.push({ player: attacker, moveId: shot.moveId, key: shot.instance });
            note(`unseen projectile, shooter in state ${shot.state} move ${shot.moveId} instance ${shot.instance}`);
            continue;
          }
          // A hit shows as the victim freezing, or the attacker (a Shine landing
          // on a victim still frozen from the hit before resets their freeze to
          // what it was counting down to), or a throw letting go.
          if (!(freshFreeze || attackerFroze || throwRelease)) {
            note("no freeze on either side, no projectile");
            continue;
          }
          const attackerNow = frame.players[attacker]?.post;
          const attackerBefore = prev.players[attacker]?.post;
          // The attacker's attack: on this frame, unless a hit on them this
          // frame already put them in a damage state.
          const hitNow = !!attackerNow && !!attackerBefore && hitDamage(attackerNow, attackerBefore) > 0;
          const at = game.sims.get(`players${attacker}`)?.byFrame.get(throwRelease || hitNow ? j - 1 : j);
          if (at) pushes.push({ player: attacker, moveId: at.moveId, key: at.instance });
          note(at ? `melee state ${at.state} move ${at.moveId} instance ${at.instance}${attackerFroze ? "" : " (attacker not frozen)"}${hitNow ? " (attacker hit too)" : ""}` : "melee, no state");
        }
      }
    }
    for (const { player, moveId, key } of pushes) push(game, player, moveId, key, j);
    game.tableThrough = j;
  }

  function ensure(game, frames, frameNumber) {
    if (game.building) return game.tableThrough >= frameNumber - 1 && game.simsThrough >= frameNumber;
    game.building = true;
    try {
      while (game.tableThrough < frameNumber - 1) {
        const j = game.tableThrough + 1;
        if (game.simsThrough < j) advanceSims(game, frames, j);
        landHits(game, frames, j);
      }
      if (game.simsThrough < frameNumber) advanceSims(game, frames, frameNumber);
    } finally {
      game.building = false;
    }
    return true;
  }

  // The table as it stood before anything on this frame. A game can be walked
  // more than once (each stats computer walks it), so this reads the history
  // rather than the table as it stands now.
  function tableBefore(table, frameNumber) {
    const history = table.history;
    let lo = 0;
    let hi = history.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (history[mid].frame < frameNumber) lo = mid;
      else hi = mid - 1;
    }
    return history[lo];
  }

  return {
    /**
     * The stale factor a hitbox of this player's move would carry on this frame:
     * the table as it stood before the frame's hits, or, with beforeOwnAttack,
     * before this player's current attack first landed (a hitbox that already
     * hit one player deals a second what it dealt the first). null if unknown.
     */
    factor(frames, frameNumber, playerIndices, characterByIndex, playerIndex, moveId, { beforeOwnAttack = false, stateFrame = frameNumber, group = "players" } = {}) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = game.tables.get(playerIndex);
      if (beforeOwnAttack) {
        const at = game.sims.get(`${group}${playerIndex}`)?.byFrame.get(stateFrame);
        const earlier = at ? table.beforePush.get(at.instance) : null;
        if (earlier && earlier.frame < frameNumber) return staleFactor(earlier, moveId);
      }
      return staleFactor(tableBefore(table, frameNumber), moveId);
    },
    /** The table's factor for this move as it stood before anything on frame spawnFrame (a projectile's damage is fixed when it appears). */
    factorAt(frames, spawnFrame, frameNumber, playerIndices, characterByIndex, playerIndex, moveId) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      return staleFactor(tableBefore(game.tables.get(playerIndex), Math.min(spawnFrame, frameNumber)), moveId);
    },
    /** The move ids in a player's table before this frame, most recent first (for probes). */
    recent(frames, frameNumber, playerIndices, characterByIndex, playerIndex) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber) || !game.tables.has(playerIndex)) return null;
      const table = tableBefore(game.tables.get(playerIndex), frameNumber);
      const out = [];
      let j = table.index !== 0 ? table.index - 1 : 9;
      for (let i = 0; i < 9 && table.moves[j] !== 0; i++, j = j !== 0 ? j - 1 : 9) out.push(table.moves[j]);
      return out;
    },
    /** The projectile's spawn record: { frame, owner, instance, moveId }, or null. */
    spawnOf(frames, frameNumber, playerIndices, characterByIndex, spawnId) {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.spawns.get(spawnId) ?? null;
    },
    /** The move id of a player's attack on a frame, as the simulator tracks it. */
    moveAt(frames, frameNumber, playerIndices, characterByIndex, playerIndex, group = "players") {
      const game = gameFor(frames, playerIndices, characterByIndex);
      if (!ensure(game, frames, frameNumber)) return null;
      return game.sims.get(`${group}${playerIndex}`)?.byFrame.get(frameNumber)?.moveId ?? null;
    },
  };
}
