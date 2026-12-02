// Scene graph -> Canvas 2D. Pure function of (piece, size): the same graph always draws the same
// picture. Live strokes and committed strokes share drawStrokeRange, so the line you see while
// painting is the line that gets saved.

import type { MotifNode, BorderNode, Piece, StrokeNode, Symmetry } from '../game/types';
import { pigmentCss } from '../content/pigments';
import { drawOrder } from './graph';
import { canvasTransform, guideAngles, symmetryMatrices } from './symmetry';
import { surfaceFor, traceOutline, tracePaintArea, type Surface } from './surfaces';
import type { Pt } from './brush';

export interface View {
  w: number; // CSS pixel width of the surface box
  h: number;
  dpr: number;
}

const GOLD = '#c9a227';

export function renderPiece(ctx: CanvasRenderingContext2D, piece: Piece, view: View) {
  const s = surfaceFor(piece.objectType);
  const { w, h, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawBody(ctx, s, piece.baseColor, w, h);
  ctx.save();
  tracePaintArea(ctx, s, w, h);
  ctx.clip();
  for (const n of drawOrder(piece.nodes)) {
    if (n.kind === 'stroke') drawStroke(ctx, n, view);
    else if (n.kind === 'motif') drawMotifPlaceholder(ctx, n, view);
    else drawBorderPlaceholder(ctx, s, n, view);
  }
  ctx.restore();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

// Run fn once per symmetry copy with the canvas transform for that copy.
export function forEachCopy(ctx: CanvasRenderingContext2D, sym: Symmetry | undefined, view: View, fn: () => void) {
  for (const m of symmetryMatrices(sym)) {
    ctx.setTransform(...canvasTransform(m, view.w, view.h, view.dpr));
    fn();
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

export function drawStroke(ctx: CanvasRenderingContext2D, n: StrokeNode, view: View) {
  ctx.strokeStyle = ctx.fillStyle = pigmentCss(n.color);
  forEachCopy(ctx, n.sym, view, () => drawStrokeRange(ctx, n.points, n.width, view, 0, n.points.length));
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

// M1 placeholders so any scene graph renders. Real motif and border generators arrive in M2.
function drawMotifPlaceholder(ctx: CanvasRenderingContext2D, n: MotifNode, view: View) {
  ctx.beginPath();
  ctx.arc(n.x * view.w, n.y * view.h, 0.04 * n.scale * view.h, 0, Math.PI * 2);
  ctx.fillStyle = pigmentCss(n.fill);
  ctx.fill();
  if (n.outline === 'gold') {
    ctx.lineWidth = Math.max(1, view.h * 0.004);
    ctx.strokeStyle = GOLD;
    ctx.stroke();
  }
}

function drawBorderPlaceholder(ctx: CanvasRenderingContext2D, s: Surface, n: BorderNode, view: View) {
  const [a, b] = n.band;
  ctx.lineWidth = Math.max(1, Math.abs(b - a) * view.h);
  ctx.strokeStyle = pigmentCss(n.color);
  traceOutline(ctx, s, view.w, view.h, ((a + b) / 2) * view.h);
  ctx.stroke();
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
