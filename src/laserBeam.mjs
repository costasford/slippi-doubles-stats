// A Fox's or Falco's laser's beam against a victim's body, read by the resolver (inLaserBeam, its laser beam and its
// throw shots' wider beam; src/resolveAttacker.mjs, where every figure here is measured and cited) and, since 21 Nov
// 2026, by the stale table's item halves (itemHalfOf's beam ranking, item-half-beam, src/staleMoves.mjs). Moved here
// from src/resolveAttacker.mjs unchanged -- the constants and inLaserBeam's geometry, its test left there as the
// distance against the reach -- so the two read one function, as src/segmentDistance.mjs was moved.
import { segmentDistance } from "./segmentDistance.mjs";

export const LASER_LAST_HITBOX = { 54: 6.51, 55: 9.38 }; // Fox's, Falco's: the farthest lasting hitbox, model units
export const LASER_MAX_SCALE = 3;
export const LASER_GROWTH = 11.25;
export const LASER_LIFETIME = 100; // Falco's laser's, the longer (FoxLaserAttr, on the disc)
export const LASER_BODY_HEIGHT = 14;
export const LASER_REACH = 10;
// A laser fired during a back, up or down throw is the laser's state 1, and its two hitboxes are 2, electric, and far
// wider than a Blaster shot's: Falco's size 7.81 at -3.91 and -7.81 down the beam, Fox's 6.64 at -0.78 and -2.54, where
// a Blaster shot's are 1.17 (read off the disc, scripts/read-reflection-data.mjs). So its beam ends at its own last
// hitbox and reaches across as much farther as its hitboxes are wider; its model is taken to stretch as a Blaster
// shot's does (FoxLaserAttr), which is not read for state 1 (SDS_NO_THROW_SHOT_BEAM=1 turns it off; the resolver's note
// at inLaserBeam has its measurement).
export const THROW_SHOT_STATE = 1;
export const THROW_SHOT_LAST_HITBOX = { 54: 2.54, 55: 7.81 };
export const THROW_SHOT_WIDER = { 54: 6.64 - 1.17, 55: 7.81 - 1.17 };
// A Fox's laser's hitboxes have no knockback -- growth, weight-set and base 0, PlFx.dat article 0, in both its states
// (scripts/read-reflection-data.mjs, scripts/read-item-scripts.mjs) -- and by the decomp such a hitbox's tip neither
// freezes its victim nor lands its half: ftColl_8007AB80 sets x18a0 to the tip log's best knockback, 0 for them, and
// Fighter_procCollResolve freezes a tip and arms its countdown only where x18a0 is not 0 (ft/ftcoll.c, ft/fighter.c at
// 598987c). Moved here from src/resolveAttacker.mjs on 21 Nov 2026, unchanged (54, its FOX_LASER_ITEM), with its
// reading and provenance, which stay there, so that the stale table's item halves read the same set.
export const ZERO_KNOCKBACK_ITEMS = new Set([54]);

/**
 * The laser's beam on the hit frame against the victim: { distance, reach } -- the closest its hitboxes, the
 * segment from its last one (that hitbox's offset at its scale then) to its root carried one frame on, come to the
 * victim's body, her feet to LASER_BODY_HEIGHT up, and the reach within which that is a hit -- or null for an item no
 * laser here, or slower than 0.5. frameNumber is the hit's frame; item and victimWas as listed the frame before, its
 * age counted from the first frame its spawn id is listed.
 */
export function laserBeam(frames, frameNumber, item, victimWas) {
  const throwShot = process.env.SDS_NO_THROW_SHOT_BEAM !== "1" && item.state === THROW_SHOT_STATE && THROW_SHOT_LAST_HITBOX[item.typeId] != null;
  const last = throwShot ? THROW_SHOT_LAST_HITBOX[item.typeId] : LASER_LAST_HITBOX[item.typeId];
  const speed = Math.hypot(item.velocityX ?? 0, item.velocityY ?? 0);
  if (!last || !frames || !victimWas || !(speed > 0.5)) return null;
  // Its age, from the first frame its spawn id is in the list.
  let first = frameNumber - 1;
  for (let f = frameNumber - 2; f >= frameNumber - 1 - LASER_LIFETIME; f--) {
    if (!(frames[f]?.items ?? []).some((it) => it.spawnId === item.spawnId)) break;
    first = f;
  }
  const behind = last * Math.min(LASER_MAX_SCALE, ((frameNumber - first) * speed) / LASER_GROWTH);
  const tail = [item.positionX - (item.velocityX / speed) * behind, item.positionY - (item.velocityY / speed) * behind];
  const head = [item.positionX + item.velocityX, item.positionY + item.velocityY];
  const feet = [victimWas.positionX, victimWas.positionY];
  return {
    distance: segmentDistance(tail, head, feet, [feet[0], feet[1] + LASER_BODY_HEIGHT]),
    reach: LASER_REACH + (throwShot ? THROW_SHOT_WIDER[item.typeId] : 0),
  };
}
