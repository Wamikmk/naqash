// Scene graph -> Canvas 2D. Pure function of (piece, size): the same graph always draws the same
// picture. Live strokes and committed strokes share drawStrokeRange, so the line you see while
// painting is the line that gets saved.

import type { Piece, SceneNode, StrokeNode, Symmetry } from '../game/types';
import { drawBorder, drawMotif, drawMotifClearing, drawVineLeaves, GOLD_CSS } from '../motifs/draw';
import { pigmentCss } from '../content/pigments';
import { drawOrder } from './graph';
import { canvasTransform, guideAngles, symmetryMatrices } from './symmetry';
import { groundPlan, sprigsFor } from './ground';
import { drawSprig } from '../motifs/ground';
import { mix } from '../motifs/colors';
import { surfaceFor, traceOutline, tracePaintArea, type Surface } from './surfaces';
import type { Pt } from './brush';

export interface View {
  w: number; // CSS pixel width of the surface box
  h: number;
  dpr: number;
}

const GOLD = GOLD_CSS;

export function renderPiece(ctx: CanvasRenderingContext2D, piece: Piece, view: View) {
  const s = surfaceFor(piece.objectType);
  const { w, h, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawBody(ctx, s, piece.baseColor, w, h);
  drawMouldTexture(ctx, s, piece, w, h);
  ctx.save();
  tracePaintArea(ctx, s, w, h);
  ctx.clip();
  const ground = drawGroundWork(ctx, s, piece, view);
  drawDesign(ctx, s, piece, view, ground);
  ctx.restore();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// The ground work: under everything else the player painted. Returns true when there is any.
export function drawGroundWork(ctx: CanvasRenderingContext2D, s: Surface, piece: Piece, view: View): boolean {
  const plan = groundPlan(s, piece.nodes);
  if (plan.size === 0) return false;
  const all = sprigsFor(s);
  for (const [i, color] of plan) drawSprig(ctx, all[i], color, piece.baseColor, view);
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  return true;
}

// Borders, motifs and lines, in draw order. Over ground work each motif first clears a thin edge
// of base coat round itself, as a naqash leaves a breath of space round a flower.
export function drawDesign(ctx: CanvasRenderingContext2D, s: Surface, piece: Piece, view: View, clearEdge: boolean) {
  const order = drawOrder(piece.nodes);
  if (clearEdge) {
    const colourAt = (x: number, y: number) => bodyColour(piece.baseColor, view.w, view.h, x, y);
    for (const n of order) if (n.kind === 'motif' && !n.parentId) drawMotifClearing(ctx, n, colourAt, view);
  }
  for (const n of order) {
    if (n.kind === 'stroke') drawStroke(ctx, n, view, s);
    else if (n.kind === 'motif') drawMotif(ctx, n, view);
    else drawBorder(ctx, s, n, view);
  }
}

// A restore puzzle's faded original (M9), drawn faintly over the guides: what to paint back.
export function drawGhost(ctx: CanvasRenderingContext2D, s: Surface, nodes: readonly SceneNode[], view: View, alpha = 0.32) {
  const { w, h, dpr } = view;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = alpha;
  tracePaintArea(ctx, s, w, h);
  ctx.clip();
  for (const n of drawOrder(nodes)) {
    if (n.kind === 'stroke') drawStroke(ctx, n, view, s);
    else if (n.kind === 'motif') drawMotif(ctx, n, view);
    else drawBorder(ctx, s, n, view);
  }
  ctx.restore();
}

// The object itself: base coat, rim, a soft sheen. No paper grain image: kept flat and cheap.
export function drawBody(ctx: CanvasRenderingContext2D, s: Surface, base: string, w: number, h: number) {
  const css = pigmentCss(base);
  traceOutline(ctx, s, w, h, 1);
  ctx.fillStyle = css;
  ctx.fill();
  // Sheen: light from the top left, as on a varnished surface.
  const g = ctx.createRadialGradient(w * 0.35, h * 0.3, 0, w * 0.5, h * 0.5, h * 0.75);
  g.addColorStop(0, 'rgba(255,255,255,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = g;
  ctx.fill();
  // Gold rim line just inside the paint margin.
  ctx.lineWidth = Math.max(1, h * 0.006);
  ctx.strokeStyle = GOLD;
  tracePaintArea(ctx, s, w, h);
  ctx.stroke();
  traceOutline(ctx, s, w, h, ctx.lineWidth / 2 + 1);
  ctx.stroke();
}

// The colour drawBody leaves at (x, y): the base coat with its sheen. Solves for where the point
// falls on the two-circle gradient above (a few rounds of fixed-point iteration are plenty).
export function bodyColour(base: string, w: number, h: number, x: number, y: number): string {
  let t = 0;
  for (let i = 0; i < 6; i++) t = Math.hypot(x - w * (0.35 + 0.15 * t), y - h * (0.3 + 0.2 * t)) / (h * 0.75);
  t = Math.min(1, t);
  const sheen = Math.round(255 * (1 - t)).toString(16).padStart(2, '0');
  return mix(pigmentCss(base), `#${sheen}${sheen}${sheen}`, 0.1 + 0.04 * t);
}

// The body under the base coat (M4): a body made with a lower mouldGrade shows lumps and paper
// fibres through the paint. Seeded by the piece id, so it is the same on every render. A body at
// MOULD_SMOOTH or better draws nothing (and every piece made before M4 has mouldGrade 1).
export const MOULD_SMOOTH = 0.97;

export function mouldRoughness(grade: number): number {
  if (!(grade < MOULD_SMOOTH)) return 0;
  // Square root: a slightly uneven body (about 0.8) already shows, the roughest (0.4) shows most.
  return Math.sqrt(Math.min(1, (MOULD_SMOOTH - grade) / (MOULD_SMOOTH - 0.4)));
}

export function drawMouldTexture(ctx: CanvasRenderingContext2D, s: Surface, piece: Pick<Piece, 'id' | 'mouldGrade'>, w: number, h: number) {
  const k = mouldRoughness(piece.mouldGrade);
  if (k <= 0) return;
  let seed = 2166136261;
  for (const ch of piece.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rnd = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
  ctx.save();
  traceOutline(ctx, s, w, h, 1);
  ctx.clip();
  // Lumps: soft light and shadow pairs, as uneven pulp catches the light.
  // Each lump: shadow on the lower right, light on the upper left, as the sheen in drawBody.
  const lumps = Math.round(14 + 26 * k);
  for (let i = 0; i < lumps; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = h * (0.025 + rnd() * 0.04);
    for (const [dx, col] of [[r * 0.3, `rgba(40,15,0,${0.2 * k})`], [-r * 0.3, `rgba(255,245,225,${0.16 * k})`]] as const) {
      const g = ctx.createRadialGradient(x + dx, y + dx, 0, x + dx, y + dx, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - r, y + dx - r, 2 * r, 2 * r);
    }
  }
  // Paper fibres: short thin curves.
  ctx.lineWidth = Math.max(0.5, h * 0.002);
  ctx.strokeStyle = `rgba(0,0,0,${0.12 * k})`;
  const fibres = Math.round(24 * k);
  for (let i = 0; i < fibres; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * Math.PI;
    const l = h * (0.02 + rnd() * 0.04);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  ctx.restore();
}

// Run fn once per symmetry copy with the canvas transform for that copy.
export function forEachCopy(ctx: CanvasRenderingContext2D, sym: Symmetry | undefined, view: View, fn: () => void) {
  for (const m of symmetryMatrices(sym)) {
    ctx.setTransform(...canvasTransform(m, view.w, view.h, view.dpr));
    fn();
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

export function drawStroke(ctx: CanvasRenderingContext2D, n: StrokeNode, view: View, s: Surface) {
  if (n.tool === 'ground') return; // drawn first, by drawGroundWork
  ctx.strokeStyle = ctx.fillStyle = pigmentCss(n.color);
  forEachCopy(ctx, n.sym, view, () => drawStrokeRange(ctx, n.points, n.width, view, 0, n.points.length));
  if (n.tool === 'vine') drawVineLeaves(ctx, s, n, view);
}

// Segment model (n points, n segments): seg 0 = p0 -> mid(0,1); seg i = mid(i-1,i) -> mid(i,i+1)
// curving through p_i; seg n-1 = mid(n-2,n-1) -> p_{n-1}. Segment i only needs point i+1, so a live
// stroke draws seg 0..n-2 as points arrive and leaves just the short tail for commit.
// Draw segments [from, to). Neighbouring segments of near-equal width are batched into one path,
// which cuts stroke() calls several times over on long lines.
export function drawStrokeRange(
  ctx: CanvasRenderingContext2D,
  pts: readonly Pt[],
  width: number,
  view: View,
  from: number,
  to: number,
) {
  const n = pts.length;
  if (n === 0 || from >= to) return;
  const W = view.w;
  const H = view.h;
  const px = (p: Pt | [number, number]) => p[0] * W;
  const py = (p: Pt | [number, number]) => p[1] * H;
  if (n === 1) {
    ctx.beginPath();
    ctx.arc(px(pts[0]), py(pts[0]), Math.max(0.5, (width * pts[0][2] * H) / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const mid = (a: Pt, b: Pt): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let curW = -1;
  let open = false;
  for (let i = Math.max(0, from); i < Math.min(to, n); i++) {
    const p = pts[i];
    const lw = Math.max(0.5, Math.round(width * p[2] * H * 4) / 4); // quarter pixel steps
    const start: [number, number] = i === 0 ? [p[0], p[1]] : mid(pts[i - 1], p);
    if (lw !== curW || !open) {
      if (open) ctx.stroke();
      ctx.beginPath();
      ctx.lineWidth = lw;
      ctx.moveTo(px(start), py(start));
      curW = lw;
      open = true;
    }
    if (i === 0) {
      const e = mid(p, pts[1]);
      ctx.lineTo(px(e), py(e));
    } else if (i === n - 1) {
      ctx.lineTo(px(p), py(p));
    } else {
      const e = mid(p, pts[i + 1]);
      ctx.quadraticCurveTo(px(p), py(p), px(e), py(e));
    }
  }
  if (open) ctx.stroke();
}

// Faint symmetry axes so the player can see the mirror lines and sectors.
export function drawGuides(ctx: CanvasRenderingContext2D, s: Surface, sym: Symmetry, view: View, color = 'rgba(255,255,255,0.35)') {
  const { w, h, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const angles = guideAngles(sym);
  if (!angles.length) return;
  ctx.save();
  tracePaintArea(ctx, s, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  const r = Math.hypot(w, h);
  for (const a of angles) {
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}
