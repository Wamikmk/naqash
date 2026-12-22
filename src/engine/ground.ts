// Ground work: the fine scrolls and small leaves a naqash paints between the flowers until no bare
// ground is left. The player sweeps the brush; the game paints the detail, so a few strokes turn a
// sparse piece into a full one.
//
// What is saved is only the sweep: a StrokeNode with tool 'ground' (its width is the reach of the
// brush). The sprigs themselves sit on a fixed scatter per object (seeded, the same on every
// device), and a sprig shows when a sweep, or one of its symmetry copies, passed over it. So the
// ground is a pure function of the scene graph like everything else, and moving a flower never
// leaves a hole: the ground always runs on underneath.

import type { BorderNode, PigmentId, SceneNode, StrokeNode } from '../game/types';
import { applyMat, symmetryMatrices } from './symmetry';
import { toPhys, type Surface } from './surfaces';

export const GROUND_WIDTH = 0.15; // reach of the ground brush (full width), physical units
const SPACING = 0.078; // distance between neighbouring scrolls
export const SCROLL_R = 0.036; // radius of a scroll
export const SPRIG_R = 0.013; // radius of the small three-leaf sprig between scrolls
const BORDER_GAP = 0.004; // clear ground kept inside the innermost border

export type SprigKind = 'scroll' | 'curl' | 'sprig';

export interface Sprig {
  u: number; // physical position
  v: number;
  r: number; // size (physical radius)
  rot: number;
  flip: boolean;
  kind: SprigKind;
}

// Small seeded random, so the scatter never changes between devices or versions.
function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Distance from a point to the outer edge of the object, as borders measure it.
export function edgeDistance(s: Surface, u: number, v: number): number {
  return s.shape === 'circle' ? 0.5 - Math.hypot(u, v) : Math.min(s.aspect / 2 - Math.abs(u), 0.5 - Math.abs(v));
}

const cache = new Map<string, readonly Sprig[]>();

// Every place a sprig can grow on this object. The order is stable: sprigs are known by index.
export function sprigsFor(s: Surface): readonly Sprig[] {
  let out = cache.get(s.id);
  if (out) return out;
  const rnd = mulberry(7919);
  const list: Sprig[] = [];
  const dv = SPACING * Math.sqrt(0.75);
  const rows = Math.ceil(0.5 / dv);
  const cols = Math.ceil(s.aspect / 2 / SPACING) + 1;
  const put = (kind: SprigKind, u: number, v: number, r: number) => {
    // Four random numbers are drawn for every place, kept or not, so the scatter stays put.
    const [a, b, c, d] = [rnd(), rnd(), rnd(), rnd()];
    const j = kind === 'sprig' ? 0.004 : 0.009;
    const x = u + (a - 0.5) * 2 * j;
    const y = v + (b - 0.5) * 2 * j;
    if (edgeDistance(s, x, y) < s.inset + r * 0.75) return;
    list.push({ u: x, v: y, r: r * (0.9 + 0.2 * d), rot: c * Math.PI * 2, flip: d > 0.5, kind });
  };
  for (let i = -rows; i <= rows; i++)
    for (let k = -cols; k <= cols; k++) {
      const u = (k + (i & 1 ? 0.5 : 0)) * SPACING;
      const v = i * dv;
      put((i * 3 + k * 5) % 4 === 0 ? 'curl' : 'scroll', u, v, SCROLL_R);
      // The two gaps between this scroll and its neighbours below.
      put('sprig', u + SPACING / 2, v + dv / 3, SPRIG_R);
      put('sprig', u, v + (dv * 2) / 3, SPRIG_R);
    }
  out = list;
  cache.set(s.id, out);
  return out;
}

export function isGround(n: SceneNode): n is StrokeNode {
  return n.kind === 'stroke' && n.tool === 'ground';
}

// Finds the sprigs a sweep passes over, incrementally: while painting, each frame feeds it only
// the new points. Points are surface coords, as in StrokeNode.points.
export class GroundSweep {
  readonly hit = new Set<number>();
  private readonly sprigs: readonly Sprig[];
  private readonly mats;
  private fed = 0;
  private last: [number, number] | null = null;

  constructor(private readonly s: Surface, sym: StrokeNode['sym'], private readonly width = GROUND_WIDTH) {
    this.sprigs = sprigsFor(s);
    this.mats = symmetryMatrices(sym);
  }

  // Feed points [fed, end). Returns the indexes of sprigs reached for the first time.
  feed(pts: readonly (readonly number[])[]): number[] {
    const fresh: number[] = [];
    const reach2 = (this.width / 2) ** 2;
    for (; this.fed < pts.length; this.fed++) {
      const p = toPhys(this.s, pts[this.fed][0], pts[this.fed][1]);
      const q = this.last ?? p;
      this.last = p;
      const segs = this.mats.map((m) => [...applyMat(m, q[0], q[1]), ...applyMat(m, p[0], p[1])]);
      this.sprigs.forEach((g, i) => {
        if (this.hit.has(i)) return;
        for (const [u0, v0, u1, v1] of segs) {
          const du = u1 - u0;
          const dv = v1 - v0;
          const len2 = du * du + dv * dv;
          const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((g.u - u0) * du + (g.v - v0) * dv) / len2));
          if ((g.u - u0 - t * du) ** 2 + (g.v - v0 - t * dv) ** 2 > reach2) continue;
          this.hit.add(i);
          fresh.push(i);
          return;
        }
      });
    }
    return fresh;
  }
}

// True when a border runs over this place: the ground stops inside the borders.
export function underBorder(s: Surface, borders: readonly BorderNode[], g: Sprig): boolean {
  const e = edgeDistance(s, g.u, g.v);
  return borders.some((b) => e < b.band[1] + BORDER_GAP + g.r * 0.75);
}

// Nodes are immutable, so what a saved sweep reaches is worked out once (redraws stay cheap).
const reached = new WeakMap<StrokeNode, ReadonlySet<number>>();
function sweepHits(s: Surface, n: StrokeNode): ReadonlySet<number> {
  let hit = reached.get(n);
  if (!hit) {
    const sweep = new GroundSweep(s, n.sym, n.width);
    sweep.feed(n.points);
    hit = sweep.hit;
    reached.set(n, hit);
  }
  return hit;
}

// Which sprigs show, and in what colour. A later sweep repaints what it passes over.
export function groundPlan(s: Surface, nodes: readonly SceneNode[]): Map<number, PigmentId> {
  const plan = new Map<number, PigmentId>();
  const sweeps = nodes.filter(isGround);
  if (sweeps.length === 0) return plan;
  const all = sprigsFor(s);
  const borders = nodes.filter((n): n is BorderNode => n.kind === 'border');
  for (const n of sweeps) {
    for (const i of sweepHits(s, n)) if (!underBorder(s, borders, all[i])) plan.set(i, n.color);
  }
  return plan;
}
