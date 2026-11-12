// Read by the resolver (its laser beam, its items' own hitboxes and the rest) and, since 12 Nov 2026, by the stale
// table's projectile pick (itemBoxReached, src/staleMoves.mjs). Moved here unchanged from src/resolveAttacker.mjs, where
// it was written, so the two read one function.
//
// The closest two segments come, (p1, q1) and (p2, q2), each [x, y].
export function segmentDistance(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1]];
  const r = [p1[0] - p2[0], p1[1] - p2[1]];
  const a = d1[0] * d1[0] + d1[1] * d1[1];
  const e = d2[0] * d2[0] + d2[1] * d2[1];
  const f = d2[0] * r[0] + d2[1] * r[1];
  if (a <= 1e-9 && e <= 1e-9) return Math.hypot(r[0], r[1]);
  let s0 = 0;
  let t0 = 0;
  if (a <= 1e-9) t0 = Math.min(1, Math.max(0, f / e));
  else {
    const c = d1[0] * r[0] + d1[1] * r[1];
    if (e <= 1e-9) s0 = Math.min(1, Math.max(0, -c / a));
    else {
      const b = d1[0] * d2[0] + d1[1] * d2[1];
      const denom = a * e - b * b;
      s0 = denom > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t0 = (b * s0 + f) / e;
      if (t0 < 0) {
        t0 = 0;
        s0 = Math.min(1, Math.max(0, -c / a));
      } else if (t0 > 1) {
        t0 = 1;
        s0 = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return Math.hypot(p1[0] + d1[0] * s0 - (p2[0] + d2[0] * t0), p1[1] + d1[1] * s0 - (p2[1] + d2[1] * t0));
}
