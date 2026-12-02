// Symmetry as a list of 2x2 linear maps about the surface centre, in physical (isotropic) space.
// One source of truth: tests and the grader map points with these; the renderer feeds the same
// matrices to canvas setTransform, so what you see is exactly what the graph says.

import type { Symmetry } from '../game/types';
import { fromPhys, toPhys, type Surface } from './surfaces';

export type Mat2 = readonly [number, number, number, number]; // [m00, m01, m10, m11]

export const NO_SYM: Symmetry = { fold: 1, mirror: false };

const MIRROR: Mat2 = [-1, 0, 0, 1]; // reflect across the vertical axis

function mul(a: Mat2, b: Mat2): Mat2 {
  return [
    clean(a[0] * b[0] + a[1] * b[2]),
    clean(a[0] * b[1] + a[1] * b[3]),
    clean(a[2] * b[0] + a[3] * b[2]),
    clean(a[2] * b[1] + a[3] * b[3]),
  ];
}

function clean(n: number): number {
  return Math.abs(n) < 1e-12 ? 0 : n + 0; // + 0 turns -0 into 0
}

function rotation(theta: number): Mat2 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return [clean(c), clean(-s), clean(s), clean(c)];
}

// Identity comes first, so copy 0 is always the stroke the player actually drew.
export function symmetryMatrices(sym: Symmetry | undefined): Mat2[] {
  const fold = Math.max(1, Math.floor(sym?.fold ?? 1));
  const out: Mat2[] = [];
  for (let k = 0; k < fold; k++) {
    const r = rotation((2 * Math.PI * k) / fold);
    out.push(r);
    if (sym?.mirror) out.push(mul(r, MIRROR));
  }
  return out;
}

export function copyCount(sym: Symmetry | undefined): number {
  return symmetryMatrices(sym).length;
}

export function applyMat(m: Mat2, u: number, v: number): [number, number] {
  return [m[0] * u + m[1] * v, m[2] * u + m[3] * v];
}

// Every image of (x, y) under the symmetry, in surface coords. Identity first.
export function expandPoint(s: Surface, sym: Symmetry | undefined, x: number, y: number): [number, number][] {
  const [u, v] = toPhys(s, x, y);
  return symmetryMatrices(sym).map((m) => {
    const [a, b] = applyMat(m, u, v);
    return fromPhys(s, a, b);
  });
}

// A symmetry is valid on a surface only if each rotation maps the shape onto itself.
export function isValidSym(s: Surface, sym: Symmetry): boolean {
  return Number.isInteger(sym.fold) && s.folds.includes(sym.fold);
}

// Canvas transform for one copy. w, h: pixel size of the surface box; dpr: device pixel ratio.
// Canvas maps (x, y) -> (a x + c y + e, b x + d y + f).
export function canvasTransform(m: Mat2, w: number, h: number, dpr = 1): [number, number, number, number, number, number] {
  const cx = w / 2;
  const cy = h / 2;
  const e = cx - (m[0] * cx + m[1] * cy);
  const f = cy - (m[2] * cx + m[3] * cy);
  return [m[0] * dpr, m[2] * dpr, m[1] * dpr, m[3] * dpr, e * dpr, f * dpr];
}

// Axis lines for the on-screen guide, as angles (radians) from the centre.
// Rotation-only symmetry shows its sector edges; mirror symmetry shows its mirror lines.
export function guideAngles(sym: Symmetry): number[] {
  const fold = Math.max(1, sym.fold);
  if (fold === 1 && !sym.mirror) return [];
  const step = (2 * Math.PI) / fold;
  const out: number[] = [];
  for (let k = 0; k < fold; k++) {
    const base = -Math.PI / 2 + k * step; // start at 12 o'clock
    out.push(base);
    if (sym.mirror && fold > 1) out.push(base + step / 2);
  }
  if (fold === 1) out.push(Math.PI / 2); // full vertical mirror line
  return out;
}
