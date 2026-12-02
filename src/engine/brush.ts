// Fine brush input pipeline: raw pointer samples -> smoothed, tapered, simplified stroke points.
//
// 1. Stabilizer: an exponential moving average pulls the brush toward the finger, which removes
//    hand jitter (the "lazy brush" idea). Higher smoothing = steadier line, a bit more lag.
// 2. Spacing: samples closer than minDist are dropped, so slow strokes do not bloat the save.
// 3. Pressure: pens report real pressure; for touch and mouse we fake it from speed
//    (fast = thin), like a real brush that thins when flicked.
// 4. Taper: start and end of the stroke thin out, like lifting a brush.
// 5. Simplify (Ramer-Douglas-Peucker) and round on commit, to keep scene graphs small.

import { toPhys, type Surface } from './surfaces';

export type Pt = [number, number, number]; // x, y (surface coords), pressure 0..1

export const BRUSH_SIZES = [
  { id: 'hair', label: 'Single hair', width: 0.004 },
  { id: 'fine', label: 'Fine', width: 0.009 },
  { id: 'broad', label: 'Broad', width: 0.018 },
] as const;

export interface StabilizerOptions {
  smoothing: number; // 0 (none) .. 0.9 (very steady)
  minDist: number; // physical units
  realPressure: boolean; // true for pen input
}

export const DEFAULT_STABILIZER: StabilizerOptions = { smoothing: 0.55, minDist: 0.0025, realPressure: false };

const TAPER_IN = 4;
export const TAPER_OUT = 4; // points at the end whose width shrinks on commit
const SPEED_THIN = 0.004; // physical units per ms at which a fake-pressure line is thinnest
const MIN_P = 0.35;

export class Stabilizer {
  readonly points: Pt[] = [];
  private sx = 0;
  private sy = 0;
  private sp = 1;
  private lastT = 0;
  private started = false;

  constructor(private surface: Surface, private opt: StabilizerOptions = DEFAULT_STABILIZER) {}

  // Feed one raw sample. Returns true when a new point was appended.
  push(x: number, y: number, pressure: number, t: number): boolean {
    if (!this.started) {
      this.started = true;
      this.sx = x;
      this.sy = y;
      this.lastT = t;
      this.sp = this.opt.realPressure ? clamp01(pressure) : 1;
      this.points.push([x, y, this.sp * taperIn(0)]);
      return true;
    }
    const k = 1 - clamp(this.opt.smoothing, 0, 0.95);
    const nx = this.sx + (x - this.sx) * k;
    const ny = this.sy + (y - this.sy) * k;
    const last = this.points[this.points.length - 1];
    const d = physDist(this.surface, last[0], last[1], nx, ny);
    this.sx = nx;
    this.sy = ny;
    if (d < this.opt.minDist) return false;

    const dt = Math.max(1, t - this.lastT);
    this.lastT = t;
    const target = this.opt.realPressure ? clamp01(pressure) : 1 - (1 - MIN_P) * Math.min(1, d / dt / SPEED_THIN);
    this.sp += (target - this.sp) * 0.3; // pressure is smoothed too, or widths flicker
    this.points.push([nx, ny, this.sp * taperIn(this.points.length)]);
    return true;
  }

  // Pull the end of the line onto the finger, so the stroke ends where the player lifted.
  end(x: number, y: number) {
    if (!this.started) return;
    const last = this.points[this.points.length - 1];
    if (physDist(this.surface, last[0], last[1], x, y) >= this.opt.minDist) this.points.push([x, y, this.sp]);
  }
}

function taperIn(i: number): number {
  return i >= TAPER_IN ? 1 : 0.35 + (0.65 * i) / TAPER_IN;
}

export function taperOut(points: Pt[]): Pt[] {
  const n = points.length;
  return points.map((p, i) => {
    const fromEnd = n - 1 - i;
    if (n < 3 || fromEnd >= TAPER_OUT) return p;
    return [p[0], p[1], p[2] * (0.35 + (0.65 * fromEnd) / TAPER_OUT)];
  });
}

// Ramer-Douglas-Peucker in physical space. Keeps the first and last point.
export function simplify(s: Surface, points: Pt[], epsilon: number): Pt[] {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(s, points[i], points[a], points[b]);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx >= 0 && maxD > epsilon) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

export function quantize(points: Pt[]): Pt[] {
  return points.map(([x, y, p]) => [round(x, 4), round(y, 4), round(p, 2)]);
}

// Everything that happens on pointer up.
export function finalizeStroke(s: Surface, raw: Pt[], epsilon = 0.0006): Pt[] {
  return quantize(simplify(s, taperOut(raw), epsilon));
}

export function physDist(s: Surface, x1: number, y1: number, x2: number, y2: number): number {
  const [u1, v1] = toPhys(s, x1, y1);
  const [u2, v2] = toPhys(s, x2, y2);
  return Math.hypot(u2 - u1, v2 - v1);
}

function segDist(s: Surface, p: Pt, a: Pt, b: Pt): number {
  const [px, py] = toPhys(s, p[0], p[1]);
  const [ax, ay] = toPhys(s, a[0], a[1]);
  const [bx, by] = toPhys(s, b[0], b[1]);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}
function clamp01(n: number) {
  return clamp(Number.isFinite(n) ? n : 0.5, 0, 1);
}
function round(n: number, d: number) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
