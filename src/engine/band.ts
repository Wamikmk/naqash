// Border bands: where a border runs and how its tiles are laid along it.
//
// A BorderNode's band [a, b] is measured inward from the outer edge of the object, in physical
// units (surface heights). The tiles follow the band's centre line, which is a circle on a plate
// and a rounded rectangle on a box lid. The line is walked clockwise from 12 o'clock, so tile 0
// always sits at the top centre and the pattern comes out left/right symmetric.

import type { BorderNode } from '../game/types';
import type { Surface } from './surfaces';

export interface PathPoint {
  u: number; // physical coords, centre of the surface = (0, 0)
  v: number;
  tx: number; // unit tangent (direction of travel)
  ty: number;
}

export interface BandPath {
  length: number;
  at(s: number): PathPoint; // s = arc length from the start, wraps around
}

export const BORDER_WIDTH = 0.062; // default band width, physical units
export const BORDER_GAP = 0.008; // gap between stacked bands
export const MAX_BORDERS = 3;

export function bandPath(s: Surface, mid: number): BandPath {
  if (s.shape === 'circle') {
    const r = Math.max(0.01, 0.5 - mid);
    const length = 2 * Math.PI * r;
    return {
      length,
      at(t) {
        const th = (t / r) % (2 * Math.PI);
        return { u: r * Math.sin(th), v: -r * Math.cos(th), tx: Math.cos(th), ty: Math.sin(th) };
      },
    };
  }
  // Rounded rectangle. Half sizes of the centre line, and a corner radius that shrinks as the band
  // moves inward (concentric with the frame), never below a small minimum.
  const A = Math.max(0.02, s.aspect / 2 - mid);
  const B = Math.max(0.02, 0.5 - mid);
  const rc = Math.min(A, B, Math.max(0.015, s.cornerRadius * 0.6 - (mid - s.inset)));
  const W = A - rc; // half length of the straight top edge
  const H = B - rc;
  const q = (Math.PI / 2) * rc; // one corner arc
  // Pieces in order, starting at the top centre: top-right half, corner, right, corner, bottom,
  // corner, left, corner, top-left half.
  const segs: { len: number; at: (t: number) => PathPoint }[] = [];
  const line = (u0: number, v0: number, tx: number, ty: number, len: number) =>
    segs.push({ len, at: (t) => ({ u: u0 + tx * t, v: v0 + ty * t, tx, ty }) });
  const arc = (cu: number, cv: number, a0: number) =>
    segs.push({
      len: q,
      at: (t) => {
        const a = a0 + t / rc; // angle measured clockwise from "up"
        return { u: cu + rc * Math.sin(a), v: cv - rc * Math.cos(a), tx: Math.cos(a), ty: Math.sin(a) };
      },
    });
  line(0, -B, 1, 0, W);
  arc(W, -H, 0);
  line(A, -H, 0, 1, 2 * H);
  arc(W, H, Math.PI / 2);
  line(W, B, -1, 0, 2 * W);
  arc(-W, H, Math.PI);
  line(-A, H, 0, -1, 2 * H);
  arc(-W, -H, (3 * Math.PI) / 2);
  line(-W, -B, 1, 0, W);
  const length = segs.reduce((n, x) => n + x.len, 0);
  return {
    length,
    at(t) {
      let r = ((t % length) + length) % length;
      for (const sg of segs) {
        if (r <= sg.len) return sg.at(r);
        r -= sg.len;
      }
      return segs[segs.length - 1].at(segs[segs.length - 1].len);
    },
  };
}

export interface TilePlacement {
  u: number; // tile centre, physical coords
  v: number;
  tx: number; // along the band
  ty: number;
  sx: number; // physical size of one tile unit along the band
  sy: number; // ... and across it (the band width)
}

// Where each tile of a border goes. Tile count is rounded so a whole number of tiles closes the loop.
export function tilePlacements(s: Surface, band: readonly [number, number], k: number): TilePlacement[] {
  const a = Math.min(band[0], band[1]);
  const b = Math.max(band[0], band[1]);
  const width = Math.max(0.005, b - a);
  const path = bandPath(s, (a + b) / 2);
  const n = Math.max(4, Math.round(path.length / (width * k)));
  const step = path.length / n;
  const out: TilePlacement[] = [];
  for (let i = 0; i < n; i++) {
    const p = path.at(i * step);
    out.push({ u: p.u, v: p.v, tx: p.tx, ty: p.ty, sx: step / k, sy: width });
  }
  return out;
}

// The next free band inside the borders already on the piece (outermost first), or null when full.
export function nextBand(s: Surface, borders: readonly BorderNode[], width = BORDER_WIDTH): [number, number] | null {
  if (borders.length >= MAX_BORDERS) return null;
  const start = borders.length
    ? Math.max(...borders.map((n) => Math.max(n.band[0], n.band[1]))) + BORDER_GAP
    : s.inset + 0.004;
  const end = start + width;
  if (end > 0.5 - 0.12) return null; // keep the centre free for motifs
  return [round(start), round(end)];
}

function round(n: number) {
  return Math.round(n * 1e4) / 1e4;
}
