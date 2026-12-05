// Finish stage (M3): gold outline pass, varnish, mohra polish.
//
// What is saved: gold is graph data (MotifNode.outline), varnish and polish are two numbers in
// piece.finish (0..1). The hand-spread varnish mask and the rub marks are live only; the finished
// look is a pure function of (piece, size), like the painting itself.

import type { MotifNode, Piece } from '../game/types';
import type { Doc } from './graph';
import { renderPiece, type View } from './render';
import { contains, surfaceFor, traceOutline, type Surface } from './surfaces';

// ---------- Gold outline pass ----------

export function motifCount(nodes: Doc['nodes']): number {
  return nodes.filter((n) => n.kind === 'motif').length;
}

export function allGold(nodes: Doc['nodes']): boolean {
  const ms = nodes.filter((n): n is MotifNode => n.kind === 'motif');
  return ms.length > 0 && ms.every((m) => m.outline === 'gold');
}

// One tap: every motif gets (or loses) its gold edge. Returns the same doc when nothing changes,
// so History records no empty step.
export function setAllGold(d: Doc, on: boolean): Doc {
  const want = on ? 'gold' : 'none';
  if (!d.nodes.some((n) => n.kind === 'motif' && n.outline !== want)) return d;
  return { ...d, nodes: d.nodes.map((n) => (n.kind === 'motif' && n.outline !== want ? { ...n, outline: want } : n)) };
}

// Order in which the gold line travels during the pass: by draw order, so parents gild before
// the flowers nested inside them. Returns motif ids.
export function goldSequence(nodes: Doc['nodes']): string[] {
  return nodes.filter((n): n is MotifNode => n.kind === 'motif' && n.outline !== 'gold').map((n) => n.id);
}

// ---------- Coverage grid (varnish spread and polish rubbing) ----------

// A coarse grid over the surface box. Only cells whose centre lies on the paintable face count.
// Each cell holds an amount; a cell is done at 1. coverage() is the mean done fraction.
export class CoverageGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cells: Float32Array;
  readonly inside: Uint8Array;
  readonly insideCount: number;

  constructor(readonly surface: Surface, rows = 24) {
    this.rows = rows;
    this.cols = Math.max(1, Math.round(rows * surface.aspect));
    this.cells = new Float32Array(this.cols * this.rows);
    this.inside = new Uint8Array(this.cols * this.rows);
    let k = 0;
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const x = (c + 0.5) / this.cols;
        const y = (r + 0.5) / this.rows;
        if (contains(surface, x, y)) {
          this.inside[r * this.cols + c] = 1;
          k++;
        }
      }
    this.insideCount = k;
  }

  // Add `amount` to every cell whose centre is within `radius` (physical units, i.e. surface
  // heights) of (x, y) in surface coords. Returns the number of inside cells touched.
  add(x: number, y: number, radius: number, amount: number): number {
    const a = this.surface.aspect;
    const r2 = radius * radius;
    const c0 = Math.max(0, Math.floor((x - radius / a) * this.cols));
    const c1 = Math.min(this.cols - 1, Math.floor((x + radius / a) * this.cols));
    const r0 = Math.max(0, Math.floor((y - radius) * this.rows));
    const r1 = Math.min(this.rows - 1, Math.floor((y + radius) * this.rows));
    let touched = 0;
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * this.cols + c;
        if (!this.inside[i]) continue;
        const du = ((c + 0.5) / this.cols - x) * a;
        const dv = (r + 0.5) / this.rows - y;
        if (du * du + dv * dv > r2) continue;
        this.cells[i] = Math.min(1, this.cells[i] + amount);
        touched++;
      }
    return touched;
  }

  // Add along a segment, sampled every half radius so fast swipes leave no gaps.
  addSegment(x0: number, y0: number, x1: number, y1: number, radius: number, amountPerUnit: number) {
    const a = this.surface.aspect;
    const len = Math.hypot((x1 - x0) * a, y1 - y0);
    const steps = Math.max(1, Math.ceil(len / (radius * 0.5)));
    const each = (amountPerUnit * len) / steps;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, each);
    }
  }

  coverage(): number {
    if (!this.insideCount) return 0;
    let s = 0;
    for (let i = 0; i < this.cells.length; i++) if (this.inside[i]) s += this.cells[i];
    return s / this.insideCount;
  }

  fill() {
    for (let i = 0; i < this.cells.length; i++) if (this.inside[i]) this.cells[i] = 1;
  }
}

// Steps end by themselves when the player has nearly covered the piece; the last few
// cells fill in, so a kid never hunts for one missed corner.
export const VARNISH_AUTO = 0.9;
export const VARNISH_MIN = 0.5; // "Next" unlocks here; the rest stays thin
export const POLISH_AUTO = 0.9;
export const POLISH_MIN = 0.4;
export const VARNISH_RADIUS = 0.07; // physical units: a palm of varnish
export const POLISH_RADIUS = 0.06; // the mohra stone
export const POLISH_PER_UNIT = 2.2; // rub distance (surface heights) that fully polishes a cell

// Final stored value: snap to 1 past the auto threshold, round to 2 decimals.
export function settle(cov: number, auto: number): number {
  if (cov >= auto) return 1;
  return Math.round(Math.max(0, Math.min(1, cov)) * 100) / 100;
}

// "Do it for me" on the varnish and polish steps: a player who can't or won't rub (keyboard or
// switch access, a stuck kid) still moves on with a varnished, polished piece, at the level where
// Next unlocks, or what they already rubbed if that is more. Only a fully rubbed finish (1) counts
// as clean craft for Ustad's Eye, so rubbing still pays.
export function assistedLevel(cov: number, min: number): number {
  return Math.round(Math.min(1, Math.max(min, cov)) * 100) / 100;
}

// ---------- The finished look ----------

// Varnish: an amber film, as old copal and amber varnish warmed every colour under it.
export const VARNISH_TINT = 'rgb(240, 208, 150)';

export function drawVarnish(ctx: CanvasRenderingContext2D, s: Surface, view: View, strength: number) {
  if (strength <= 0) return;
  const { w, h, dpr } = view;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  traceOutline(ctx, s, w, h, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = Math.min(1, strength) * 0.75;
  ctx.fillStyle = VARNISH_TINT;
  ctx.fill();
  ctx.restore();
}

// Gloss: a soft window light across the top left. Varnish makes it possible, polish makes it
// crisp. Drawn in 2D only (thumbnails, export, the finish steps); the 3D reveal lights for real.
export function drawGloss(ctx: CanvasRenderingContext2D, s: Surface, view: View, varnish: number, polish: number) {
  const v = Math.min(1, Math.max(0, varnish));
  if (v <= 0) return;
  const p = Math.min(1, Math.max(0, polish));
  const { w, h, dpr } = view;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  traceOutline(ctx, s, w, h, 0);
  ctx.clip();
  // A diagonal band of light. Polish narrows and brightens it.
  const g = ctx.createLinearGradient(0, 0, w, h);
  const c = 0.3;
  const half = 0.16 - 0.08 * p;
  const peak = (0.08 + 0.22 * p) * v;
  g.addColorStop(0, 'rgba(255,250,235,0)');
  g.addColorStop(Math.max(0, c - half), 'rgba(255,250,235,0)');
  g.addColorStop(c, `rgba(255,250,235,${peak.toFixed(3)})`);
  g.addColorStop(Math.min(1, c + half), 'rgba(255,250,235,0)');
  g.addColorStop(1, 'rgba(255,250,235,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // A small window glint near the top left, only once polished.
  if (p > 0.05) {
    const r = Math.min(w, h) * 0.09;
    const gx = w * 0.27;
    const gy = h * 0.24;
    const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    rg.addColorStop(0, `rgba(255,255,250,${(0.55 * p * v).toFixed(3)})`);
    rg.addColorStop(1, 'rgba(255,255,250,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(gx - r, gy - r, 2 * r, 2 * r);
  }
  ctx.restore();
}

// Fixed glints on a polished piece, seeded by its id so a piece always sparkles in the same places.
export function glintPoints(piece: Pick<Piece, 'id' | 'objectType'>, count: number): [number, number, number][] {
  const s = surfaceFor(piece.objectType);
  let seed = 2166136261;
  for (const ch of piece.id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rnd = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
  const out: [number, number, number][] = [];
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const x = rnd();
    const y = rnd();
    const size = 0.5 + rnd() * 0.5;
    if (contains(s, x, y)) out.push([x, y, size]);
  }
  return out;
}

// A four-pointed star of light.
export function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number) {
  if (alpha <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = '#fffbea';
  ctx.beginPath();
  const t = r * 0.18;
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + t, y - t, x + r, y);
  ctx.quadraticCurveTo(x + t, y + t, x, y + r);
  ctx.quadraticCurveTo(x - t, y + t, x - r, y);
  ctx.quadraticCurveTo(x - t, y - t, x, y - r);
  ctx.fill();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.6);
  g.addColorStop(0, 'rgba(255,255,240,0.9)');
  g.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}

export interface FinishOptions {
  gloss?: boolean; // 2D light; off for the 3D texture
  glints?: boolean; // static sparkles on a well polished piece
}

// The whole finished piece: painting, varnish film, then (2D only) gloss and glints.
export function renderFinished(ctx: CanvasRenderingContext2D, piece: Piece, view: View, opts: FinishOptions = {}) {
  const { gloss = true, glints = true } = opts;
  const s = surfaceFor(piece.objectType);
  const f = piece.finish ?? { varnish: 0, polish: 0 };
  renderPiece(ctx, piece, view);
  drawVarnish(ctx, s, view, f.varnish);
  if (!gloss) return;
  drawGloss(ctx, s, view, f.varnish, f.polish);
  if (glints && f.polish >= 0.5 && f.varnish > 0) {
    const { w, h, dpr } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const [x, y, k] of glintPoints(piece, 4)) drawSparkle(ctx, x * w, y * h, h * 0.03 * k, 0.85 * f.polish);
  }
}
