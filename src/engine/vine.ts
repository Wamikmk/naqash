// Vine-grow brush: the player draws a stem and leaves sprout along it on alternate sides.
//
// Leaves are not stored. They are grown from the stem's points by a fixed rule, so the scene graph
// holds one StrokeNode (tool 'vine') and the same stem always grows the same leaves. The grower is
// incremental: while drawing, each frame feeds it only the new settled points.

import type { Pt } from './brush';
import { toPhys, type Surface } from './surfaces';

export interface VineLeaf {
  x: number; // base of the leaf, surface coords
  y: number;
  angle: number; // radians, canvas convention (0 = pointing right, clockwise positive)
  len: number; // physical units
}

export const VINE_LEAF_ANGLE = (52 * Math.PI) / 180; // leaf axis away from the stem direction
export const VINE_LEAF_W = 0.36; // half width / length of a vine leaf

// Leaf size grows with the brush width, with a floor so a single-hair vine still shows leaves.
export function vineLeafLen(width: number): number {
  return Math.max(0.022, width * 3.4);
}

export class VineGrower {
  readonly leaves: VineLeaf[] = [];
  private walked = 0; // arc length walked so far
  private next: number; // arc length of the next leaf
  private fed = 0; // points consumed
  private side = 1;
  private readonly spacing: number;
  private readonly len: number;

  constructor(private surface: Surface, width: number) {
    this.len = vineLeafLen(width);
    this.spacing = this.len * 0.9;
    this.next = this.len * 0.6;
  }

  // Feed points [fed, upto). Returns how many leaves were added.
  feed(pts: readonly Pt[], upto = pts.length): number {
    const before = this.leaves.length;
    for (let i = Math.max(1, this.fed); i < upto; i++) {
      const [u0, v0] = toPhys(this.surface, pts[i - 1][0], pts[i - 1][1]);
      const [u1, v1] = toPhys(this.surface, pts[i][0], pts[i][1]);
      const seg = Math.hypot(u1 - u0, v1 - v0);
      if (seg === 0) continue;
      const dir = Math.atan2(v1 - v0, u1 - u0);
      while (this.walked + seg >= this.next) {
        const t = (this.next - this.walked) / seg;
        const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
        const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
        const p = pts[i - 1][2] + (pts[i][2] - pts[i - 1][2]) * t;
        // Leaves near a thin (tapered) part of the stem come out smaller.
        this.leaves.push({ x, y, angle: dir + this.side * VINE_LEAF_ANGLE, len: this.len * (0.55 + 0.45 * p) });
        this.side = -this.side;
        this.next += this.spacing;
      }
      this.walked += seg;
    }
    this.fed = Math.max(this.fed, upto);
    return this.leaves.length - before;
  }
}

export function vineLeaves(s: Surface, pts: readonly Pt[], width: number): VineLeaf[] {
  const g = new VineGrower(s, width);
  g.feed(pts);
  return g.leaves;
}
