// Paintable surfaces. Each object is painted flat (SPEC decision: 2D paint, 3D reveal).
//
// Coordinates: a point is (x, y) in 0..1 across the surface bounding box.
// "Physical" space is isotropic: u = (x - 0.5) * aspect, v = y - 0.5, so one unit = surface height.
// Symmetry and stroke widths work in physical space, so circles stay round on a wide box lid.

import type { ObjectType } from '../game/types';

export interface Surface {
  id: ObjectType;
  label: string;
  aspect: number; // width / height, always >= 1
  shape: 'circle' | 'rect';
  // Rotation orders that keep the shape onto itself. A circle allows any; a rectangle only 2.
  folds: readonly number[];
  defaultSym: { fold: number; mirror: boolean };
  // Paint stays inside this margin (rim of a plate, frame of a lid), in physical units.
  inset: number;
  cornerRadius: number; // physical units, rect only
}

export type PaintableType = 'plate' | 'boxLid' | 'bauble' | 'vaseBand' | 'kalamdan';

export const SURFACES: Record<PaintableType, Surface> = {
  plate: {
    id: 'plate',
    label: 'Plate',
    aspect: 1,
    shape: 'circle',
    folds: [1, 4, 6, 8, 12],
    defaultSym: { fold: 6, mirror: true },
    inset: 0.035,
    cornerRadius: 0,
  },
  boxLid: {
    id: 'boxLid',
    label: 'Box lid',
    aspect: 1.4,
    shape: 'rect',
    folds: [1, 2],
    defaultSym: { fold: 1, mirror: true },
    inset: 0.03,
    cornerRadius: 0.04,
  },
  // M3. A bauble is painted as a disc and wrapped onto both faces of a ball in the 3D reveal.
  bauble: {
    id: 'bauble',
    label: 'Bauble',
    aspect: 1,
    shape: 'circle',
    folds: [1, 4, 6, 8, 12],
    defaultSym: { fold: 8, mirror: true },
    inset: 0.03,
    cornerRadius: 0,
  },
  // M3. The painted band of a vase: one panel, repeated three times round the belly in 3D.
  vaseBand: {
    id: 'vaseBand',
    label: 'Vase band',
    aspect: 2.4,
    shape: 'rect',
    folds: [1, 2],
    defaultSym: { fold: 1, mirror: true },
    inset: 0.035,
    cornerRadius: 0.02,
  },
  // The pen case (Hamadan chapter): the long lid of a kalamdan with well rounded ends. Painted on
  // top in 3D; the sides take the base coat. Kept out of the free picker until its chapter.
  kalamdan: {
    id: 'kalamdan',
    label: 'Pen case',
    aspect: 3.2,
    shape: 'rect',
    folds: [1, 2],
    defaultSym: { fold: 1, mirror: true },
    inset: 0.04,
    cornerRadius: 0.3,
  },
};

export function surfaceFor(t: ObjectType): Surface {
  return SURFACES[t as PaintableType] ?? SURFACES.plate;
}

export function toPhys(s: Surface, x: number, y: number): [number, number] {
  return [(x - 0.5) * s.aspect, y - 0.5];
}

export function fromPhys(s: Surface, u: number, v: number): [number, number] {
  return [u / s.aspect + 0.5, v + 0.5];
}

// True when (x, y) lies on the paintable face (inside the rim or frame).
export function contains(s: Surface, x: number, y: number): boolean {
  const [u, v] = toPhys(s, x, y);
  if (s.shape === 'circle') return Math.hypot(u, v) <= 0.5 - s.inset;
  return Math.abs(u) <= s.aspect / 2 - s.inset && Math.abs(v) <= 0.5 - s.inset;
}

// Trace the paintable face as a canvas path. w, h are pixel sizes of the surface box.
export function tracePaintArea(ctx: CanvasRenderingContext2D, s: Surface, w: number, h: number) {
  ctx.beginPath();
  if (s.shape === 'circle') {
    ctx.arc(w / 2, h / 2, Math.max(0, (0.5 - s.inset) * h), 0, Math.PI * 2);
    return;
  }
  const i = s.inset * h;
  roundRect(ctx, i, i, w - 2 * i, h - 2 * i, s.cornerRadius * h * 0.6);
}

export function traceOutline(ctx: CanvasRenderingContext2D, s: Surface, w: number, h: number, pad = 0) {
  ctx.beginPath();
  if (s.shape === 'circle') {
    ctx.arc(w / 2, h / 2, Math.max(0, h / 2 - pad), 0, Math.PI * 2);
    return;
  }
  roundRect(ctx, pad, pad, w - 2 * pad, h - 2 * pad, s.cornerRadius * h);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
