// Shapes for the ground work (see engine/ground.ts): a spiral scroll with leaves, a smaller curl
// with a bud, and a three-leaf sprig for the gaps. Original drawings, like the motifs: plain
// command lists in local units (radius about 1). Colours: one pigment, softened toward the base
// coat so the ground stays behind the flowers, with full-strength dots as the bright points.

import { pigmentCss } from '../content/pigments';
import type { PigmentId } from '../game/types';
import type { Sprig, SprigKind } from '../engine/ground';
import type { DrawView } from './draw';
import { mix } from './colors';
import { circle, fillOrStroke, leaf, petal, place, radial, round4, smooth, type Cmd } from './geom';

interface Shape {
  stem: Cmd[];
  leaves: Cmd[];
  dots: Cmd[];
  stemW: number;
}

// A stem that winds inward from radius 1, with leaves on its outer side that shrink as it closes.
function spiral(turns: number, rEnd: number, leafCount: number): { stem: Cmd[]; leaves: Cmd[]; end: [number, number] } {
  const at = (t: number): [number, number, number] => {
    const a = t * turns * Math.PI * 2;
    const r = 1 + (rEnd - 1) * Math.pow(t, 0.8);
    return [r * Math.cos(a), r * Math.sin(a), a];
  };
  const pts: [number, number][] = [];
  for (let i = 0; i <= 18; i++) {
    const [x, y] = at(i / 18);
    pts.push([x, y]);
  }
  const leaves: Cmd[] = [];
  for (let i = 0; i < leafCount; i++) {
    const t = (i + 0.35) / (leafCount + 0.6);
    const [x, y, a] = at(t);
    const len = 0.62 - 0.3 * t;
    // leaf() points up; the stem runs along a + 90 degrees (canvas angle), leaves lean outward.
    const outward = i % 2 === 0;
    leaves.push(...place(leaf(len, len * 0.3, outward ? 0.18 : -0.18), x, y, a + Math.PI / 2 + (outward ? 0.95 : 2.15 + Math.PI)));
  }
  const [ex, ey] = at(1);
  return { stem: smooth(pts, false), leaves, end: [ex, ey] };
}

function scroll(): Shape {
  const s = spiral(1.15, 0.2, 7);
  const [x, y] = s.end;
  return {
    stem: s.stem,
    leaves: s.leaves,
    dots: [...place(radial(petal(0.23, 0.13), 5), x, y)],
    stemW: 0.085,
  };
}

function curl(): Shape {
  const s = spiral(0.85, 0.3, 6);
  const [x, y] = s.end;
  return {
    stem: s.stem,
    leaves: s.leaves,
    dots: [...circle(x, y, 0.15), ...circle(x + 0.3, y - 0.02, 0.08), ...circle(x + 0.04, y - 0.3, 0.08), ...circle(x - 0.2, y + 0.22, 0.08)],
    stemW: 0.085,
  };
}

function sprig(): Shape {
  return {
    stem: [['M', 0, 0.95], ['Q', 0.14, 0.5, 0, 0]],
    leaves: [...place(leaf(1, 0.32), 0, 0.05), ...place(leaf(0.85, 0.28, 0.12), 0, 0.3, 1.05), ...place(leaf(0.85, 0.28, -0.12), 0, 0.3, -1.05)],
    dots: circle(0, 0.95, 0.17),
    stemW: 0.16,
  };
}

const build: Record<SprigKind, () => Shape> = { scroll, curl, sprig };
const shapes = new Map<SprigKind, Shape>();

export function groundShape(k: SprigKind): Shape {
  let s = shapes.get(k);
  if (!s) {
    const raw = build[k]();
    s = { ...raw, stem: round4(raw.stem), leaves: round4(raw.leaves), dots: round4(raw.dots) };
    shapes.set(k, s);
  }
  return s;
}

export function groundTone(color: PigmentId, base: PigmentId): string {
  return mix(pigmentCss(color), pigmentCss(base), 0.24);
}

// Draw one sprig, `grow` 0..1 of its full size (used while it blooms under the brush).
export function drawSprig(ctx: CanvasRenderingContext2D, g: Sprig, color: PigmentId, base: PigmentId, view: DrawView, grow = 1) {
  if (grow <= 0) return;
  const { w, h, dpr } = view;
  const k = g.r * h * grow;
  const a = g.rot - (1 - Math.min(1, grow)) * 1.2; // it unwinds a little as it opens
  const c = Math.cos(a) * k * dpr;
  const s = Math.sin(a) * k * dpr;
  const f = g.flip ? -1 : 1;
  ctx.setTransform(c * f, s * f, -s, c, (g.u * h + w / 2) * dpr, (g.v * h + h / 2) * dpr);
  const sh = groundShape(g.kind);
  const tone = groundTone(color, base);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = tone;
  ctx.lineWidth = Math.max(sh.stemW, 0.55 / Math.max(k, 1e-6)); // never thinner than about half a pixel
  fillOrStroke(ctx, sh.stem, 'stroke', `g:${g.kind}:s`);
  fillOrStroke(ctx, sh.leaves, 'fill', `g:${g.kind}:l`);
  ctx.fillStyle = pigmentCss(color);
  fillOrStroke(ctx, sh.dots, 'fill', `g:${g.kind}:d`);
}
