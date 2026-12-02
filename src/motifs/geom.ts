// Tiny vector toolkit for motif and border generators. Shapes are plain data (command lists), so
// they can be snapshot-tested in Node, cached as Path2D in the browser, and drawn by any renderer.
//
// Motif space: the motif's centre is (0, 0), "up" is -y (canvas convention), and the whole motif
// fits inside a circle of radius about 1. The renderer scales 1 local unit to MOTIF_R * node.scale
// surface heights.

export type Cmd =
  | ['M', number, number]
  | ['L', number, number]
  | ['Q', number, number, number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z'];

// Colour roles. A motif node carries one fill pigment; every other colour is derived from it
// (shade, tint, line) or fixed by nature (leaf green, the warm heart of a flower, a bird's eye).
export type Role = 'fill' | 'shade' | 'tint' | 'line' | 'leaf' | 'heart' | 'blush' | 'eye' | 'pupil';

export interface Layer {
  role: Role;
  mode: 'fill' | 'stroke';
  d: Cmd[];
  width?: number; // stroke width in local units
  edge?: boolean; // part of the silhouette: traced by the gold outline
}

type XY = [number, number];
type Fn = (x: number, y: number) => XY;

export function mapCmds(d: readonly Cmd[], f: Fn): Cmd[] {
  return d.map((c): Cmd => {
    switch (c[0]) {
      case 'M':
      case 'L':
        return [c[0], ...f(c[1], c[2])];
      case 'Q':
        return ['Q', ...f(c[1], c[2]), ...f(c[3], c[4])];
      case 'C':
        return ['C', ...f(c[1], c[2]), ...f(c[3], c[4]), ...f(c[5], c[6])];
      default:
        return ['Z'];
    }
  });
}

export const rotate = (d: readonly Cmd[], a: number): Cmd[] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return mapCmds(d, (x, y) => [x * c - y * s, x * s + y * c]);
};
export const translate = (d: readonly Cmd[], dx: number, dy: number): Cmd[] => mapCmds(d, (x, y) => [x + dx, y + dy]);
export const scale = (d: readonly Cmd[], sx: number, sy = sx): Cmd[] => mapCmds(d, (x, y) => [x * sx, y * sy]);
export const mirrorX = (d: readonly Cmd[]): Cmd[] => mapCmds(d, (x, y) => [-x, y]);

// Place a shape: scale, then rotate, then move.
export function place(d: readonly Cmd[], x: number, y: number, a = 0, s = 1): Cmd[] {
  return translate(rotate(scale(d, s), a), x, y);
}

const K = 0.5523; // cubic Bezier circle constant

export function ellipse(cx: number, cy: number, rx: number, ry: number, a = 0): Cmd[] {
  const d: Cmd[] = [
    ['M', rx, 0],
    ['C', rx, ry * K, rx * K, ry, 0, ry],
    ['C', -rx * K, ry, -rx, ry * K, -rx, 0],
    ['C', -rx, -ry * K, -rx * K, -ry, 0, -ry],
    ['C', rx * K, -ry, rx, -ry * K, rx, 0],
    ['Z'],
  ];
  return place(d, cx, cy, a);
}

export const circle = (cx: number, cy: number, r: number): Cmd[] => ellipse(cx, cy, r, r);

// Pointed leaf from (0, 0) to (0, -len). `w` is the half width; `bend` pushes the tip sideways.
export function leaf(len: number, w: number, bend = 0): Cmd[] {
  const t = bend * len;
  return [
    ['M', 0, 0],
    ['C', w, -len * 0.22, w * 0.85 + t * 0.5, -len * 0.72, t, -len],
    ['C', -w * 0.85 + t * 0.5, -len * 0.72, -w, -len * 0.22, 0, 0],
    ['Z'],
  ];
}

// Round-tipped petal from (0, 0) out to about (0, -len).
export function petal(len: number, w: number): Cmd[] {
  return [
    ['M', 0, 0],
    ['C', w * 0.55, -len * 0.08, w, -len * 0.55, w * 0.62, -len * 0.88],
    ['Q', 0, -len * 1.14, -w * 0.62, -len * 0.88],
    ['C', -w, -len * 0.55, -w * 0.55, -len * 0.08, 0, 0],
    ['Z'],
  ];
}

// n copies of a shape turned evenly about the origin.
export function radial(d: readonly Cmd[], n: number, offset = 0): Cmd[] {
  const out: Cmd[] = [];
  for (let i = 0; i < n; i++) out.push(...rotate(d, offset + (2 * Math.PI * i) / n));
  return out;
}

// Smooth curve through points (Catmull-Rom converted to cubic Beziers).
export function smooth(pts: readonly XY[], closed: boolean, tension = 1): Cmd[] {
  const n = pts.length;
  if (n < 2) return [];
  const get = (i: number): XY => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const d: Cmd[] = [['M', pts[0][0], pts[0][1]]];
  const segs = closed ? n : n - 1;
  const k = tension / 6;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    d.push([
      'C',
      p1[0] + (p2[0] - p0[0]) * k,
      p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k,
      p2[1] - (p3[1] - p1[1]) * k,
      p2[0],
      p2[1],
    ]);
  }
  if (closed) d.push(['Z']);
  return d;
}

export function polyline(pts: readonly XY[], closed = false): Cmd[] {
  const d: Cmd[] = pts.map((p, i): Cmd => [i === 0 ? 'M' : 'L', p[0], p[1]]);
  if (closed) d.push(['Z']);
  return d;
}

// Point at angle a (radians, 0 = up, clockwise) and radius r.
export function polar(a: number, r: number, cx = 0, cy = 0): XY {
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

export function round4(d: readonly Cmd[]): Cmd[] {
  const r = (n: number) => Math.round(n * 1e4) / 1e4 + 0;
  return mapCmds(d, (x, y) => [r(x), r(y)]);
}

// Every coordinate in a shape (control points included), for bounds checks.
export function coords(d: readonly Cmd[]): XY[] {
  const out: XY[] = [];
  mapCmds(d, (x, y) => (out.push([x, y]), [x, y]));
  return out;
}

// Replay commands onto a canvas path (used when Path2D is not available, e.g. in tests).
export function trace(ctx: CanvasRenderingContext2D | Path2D, d: readonly Cmd[]) {
  for (const c of d) {
    switch (c[0]) {
      case 'M':
        ctx.moveTo(c[1], c[2]);
        break;
      case 'L':
        ctx.lineTo(c[1], c[2]);
        break;
      case 'Q':
        ctx.quadraticCurveTo(c[1], c[2], c[3], c[4]);
        break;
      case 'C':
        ctx.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
        break;
      default:
        ctx.closePath();
    }
  }
}

// Shapes are drawn many times (symmetry copies, thumbnails), so browsers get a cached Path2D.
const pathCache = new Map<string, Path2D>();

export function fillOrStroke(ctx: CanvasRenderingContext2D, d: readonly Cmd[], mode: 'fill' | 'stroke', key?: string) {
  if (typeof Path2D !== 'undefined' && key) {
    let p = pathCache.get(key);
    if (!p) {
      p = new Path2D();
      trace(p, d);
      pathCache.set(key, p);
    }
    if (mode === 'fill') ctx.fill(p);
    else ctx.stroke(p);
    return;
  }
  ctx.beginPath();
  trace(ctx, d);
  if (mode === 'fill') ctx.fill();
  else ctx.stroke();
}
