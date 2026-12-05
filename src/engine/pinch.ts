// Two-finger pinch and turn on a selected motif (M8). Pure math, tested in tests/unit/pinch.test.ts.
// span0 and span are the vector from the first finger to the second, in the motif's own frame
// (so a mirrored symmetry copy turns the right way). Scale follows the distance, rotation the angle.

export interface Pinch {
  scale: number;
  rot: number;
}

const MIN_SPAN = 1e-4;

export function pinchTransform(start: Pinch, span0: [number, number], span: [number, number]): Pinch {
  const d0 = Math.hypot(span0[0], span0[1]);
  const d1 = Math.hypot(span[0], span[1]);
  if (d0 < MIN_SPAN || d1 < MIN_SPAN) return start;
  const turn = Math.atan2(span[1], span[0]) - Math.atan2(span0[1], span0[0]);
  return { scale: start.scale * (d1 / d0), rot: start.rot + turn };
}
