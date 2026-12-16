// The frames as an older Slippi would have recorded them: a copy with every field the replay format added after a
// given version taken off, for the resolver to read while the harness scores against the original's truth (the
// improvements plan, item 4 of "Research and accuracy": no replay older than 3.9 has ever been scored, and the
// collections hold none). Read by scripts/validate-instance-truth.mjs under SDS_STRIP_TO=<version>.
//
// Which version added which field: project-slippi/slippi-wiki SPEC.md at 3c3a0b6, its "Added" column, read 5 Dec 2026:
// a post-frame's Instance Hit By and Instance ID and an item's Instance ID 3.16.0; Hitlag frames remaining 3.8.0; an
// item's Owner 3.6.0; the five speeds 3.5.0; an item's four misc bytes 3.2.0; the Item Update event itself 3.0.0. An
// absent field reads as undefined, as slippi-js's readers return it for a short event (readFloat and the rest,
// node_modules/@slippi/slippi-js/dist, "if (!canReadFromView(...)) return undefined"). Below 3.0 the State Bit Flags
// (2.0.0) and more would go too: not modelled, refused.
//
// The readings the frame cache attaches that read a stripped field are attached again on the copy -- the glass's
// charges and self-damage read hitlag, the breakout's mark reads both (src/frameReads.mjs's order). The rest read
// nothing stripped: the flags, characters, crouch and script clock read fields every version from 2.0 carries, and
// the item misc and final-copy cut are taken off with the items they sit on. (The crouch, post.crouchedAtHit, reads
// the freeze through the frozen-no-interrupt test and is not attached again: the copy keeps the original's.)
//
// Since 15 Dec 2026 the freeze count and an item's owner are rebuilt on the copy as attachFrameReads rebuilds them for
// a replay that lacks them (src/rebuiltFields.mjs), so the harness scores what the page computes; SDS_NO_REBUILD_FIELDS=1
// leaves them stripped, as first measured.
import { attachGlassCharges, attachSelfDamage, attachCargoBreakouts } from "../../src/magnifyingGlass.mjs";
import { rebuildHitlag, rebuildItemOwners } from "../../src/rebuiltFields.mjs";

const parse = (v) => String(v).split(".").map(Number);
const below = (to, v) => {
  const [a, b, c] = parse(to);
  const [x, y, z] = parse(v);
  return a < x || (a === x && (b < y || (b === y && (c ?? 0) < (z ?? 0))));
};

/** What a replay of Slippi `to` lacks, by the SPEC's "Added" column. */
export function strippedSet(to) {
  if (below(to, "3.0.0")) throw new Error(`SDS_STRIP_TO=${to}: below 3.0.0 is not modelled`);
  return {
    instance: below(to, "3.16.0"),
    hitlag: below(to, "3.8.0"),
    owner: below(to, "3.6.0"),
    speeds: below(to, "3.5.0"),
    misc: below(to, "3.2.0"),
  };
}

const NO_SPEEDS = Object.freeze({ airX: undefined, y: undefined, attackX: undefined, attackY: undefined, groundX: undefined });

function stripPost(post, s) {
  const out = { ...post };
  if (s.instance) {
    out.instanceHitBy = undefined;
    out.instanceId = undefined;
  }
  if (s.hitlag) out.hitlagRemaining = undefined;
  if (s.speeds) out.selfInducedSpeeds = { ...NO_SPEEDS };
  return out;
}

function stripItem(item, s) {
  const out = { ...item };
  if (s.instance) out.instanceId = undefined;
  if (s.owner) out.owner = undefined;
  if (s.misc) {
    out.missileType = undefined;
    out.turnipFace = undefined;
    out.chargeShotLaunched = undefined;
    out.chargePower = undefined;
  }
  return out;
}

/**
 * A copy of `frames` with what Slippi `to` does not record taken off, the original untouched; the cache's readings
 * of a stripped field attached again on the copy. `players` the settings' players, `stageId` the Game Start's.
 */
export function strippedFrames(frames, players, stageId, to) {
  const s = strippedSet(to);
  const out = {};
  // Insertion order kept, as frame-cache.mjs's extract keeps it: the negative frame numbers are not array indices.
  for (const key of Object.keys(frames)) {
    const f = frames[key];
    if (!f) {
      out[key] = f;
      continue;
    }
    const g = { ...f, players: {}, followers: {} };
    for (const i of Object.keys(f.players ?? {})) g.players[i] = f.players[i] ? { ...f.players[i], post: f.players[i].post && stripPost(f.players[i].post, s) } : f.players[i];
    for (const i of Object.keys(f.followers ?? {})) g.followers[i] = f.followers[i] ? { ...f.followers[i], post: f.followers[i].post && stripPost(f.followers[i].post, s) } : f.followers[i];
    if (f.items) g.items = f.items.map((it) => stripItem(it, s));
    out[key] = g;
  }
  // The freeze count and an item's owner rebuilt, as attachFrameReads rebuilds them for a replay that lacks them
  // (src/rebuiltFields.mjs; SDS_NO_REBUILD_FIELDS=1 leaves them off, as before 15 Dec 2026). The crouch is not
  // attached again: post.crouchedAtHit stays the original's, read with the recorded count (frozenThrough).
  const rebuild = process.env.SDS_NO_REBUILD_FIELDS !== "1";
  if (s.hitlag && rebuild) rebuildHitlag(out);
  if (s.owner && rebuild) rebuildItemOwners(out, players);
  if (s.hitlag) {
    attachGlassCharges(out, stageId);
    attachSelfDamage(out, players);
    attachCargoBreakouts(out, players);
  }
  return out;
}
