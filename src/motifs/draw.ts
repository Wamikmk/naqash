// Canvas drawing for motif nodes, border nodes and vine leaves. Called by engine/render.ts.
// Everything is drawn from cached shapes with a canvas transform per copy, so a motif costs a few
// path fills however often symmetry repeats it.

import type { BorderNode, MotifNode, PigmentId, StrokeNode } from '../game/types';
import { pigmentCss } from '../content/pigments';
import { canvasTransform, symmetryMatrices, type Mat2 } from '../engine/symmetry';
import { tilePlacements } from '../engine/band';
import { MOTIF_R } from '../engine/motifOps';
import { toPhys, type Surface } from '../engine/surfaces';
import { vineLeaves, VINE_LEAF_W } from '../engine/vine';
import { fillOrStroke, leaf, type Layer } from './geom';
import { roleColor } from './colors';
import { motifShape } from './registry';
import { borderTile } from './borders';

export interface DrawView {
  w: number;
  h: number;
  dpr: number;
}

// One local motif unit = MOTIF_R * node.scale surface heights (defined with the motif ops). At
// scale 1 a motif is about a sixth of the plate across.
export { MOTIF_R };
export const GOLD_CSS = '#c9a227';
const GOLD_LOCAL = 0.05; // gold outline width in local units

type Aff = [number, number, number, number, number, number]; // canvas a b c d e f

// Affine for one symmetry copy about the surface centre, in device pixels (same maths as the strokes).
function copyToPixels(m: Mat2, view: DrawView): Aff {
  return canvasTransform(m, view.w, view.h, view.dpr);
}

function compose(p: Aff, q: Aff): Aff {
  // p then q applied as: result(x) = p(q(x))
  return [
    p[0] * q[0] + p[2] * q[1],
    p[1] * q[0] + p[3] * q[1],
    p[0] * q[2] + p[2] * q[3],
    p[1] * q[2] + p[3] * q[3],
    p[0] * q[4] + p[2] * q[5] + p[4],
    p[1] * q[4] + p[3] * q[5] + p[5],
  ];
}

// Local motif space -> base-copy pixel space for a node.
export function motifLocal(n: MotifNode, view: DrawView): Aff {
  const k = MOTIF_R * n.scale * view.h;
  const c = Math.cos(n.rot) * k;
  const s = Math.sin(n.rot) * k;
  const f = n.flip ? -1 : 1;
  return [c * f, s * f, -s, c, n.x * view.w, n.y * view.h];
}

export function drawLayers(
  ctx: CanvasRenderingContext2D,
  layers: readonly Layer[],
  fill: PigmentId,
  key: string,
  gold: boolean,
  unitPx: number,
) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const goldW = Math.max(GOLD_LOCAL, 0.9 / Math.max(unitPx, 1e-6));
  layers.forEach((l, i) => {
    const css = roleColor(l.role, fill);
    if (l.mode === 'fill') {
      ctx.fillStyle = css;
      fillOrStroke(ctx, l.d, 'fill', `${key}:${i}`);
    } else {
      ctx.strokeStyle = css;
      ctx.lineWidth = l.width ?? 0.04;
      fillOrStroke(ctx, l.d, 'stroke', `${key}:${i}`);
    }
    // The gold line goes round each silhouette right after it is painted, so later layers sit on top.
    if (gold && l.edge) {
      ctx.strokeStyle = GOLD_CSS;
      ctx.lineWidth = goldW;
      fillOrStroke(ctx, l.d, 'stroke', `${key}:${i}`);
    }
  });
}

export function drawMotif(ctx: CanvasRenderingContext2D, n: MotifNode, view: DrawView) {
  const layers = motifShape(n.motifId);
  const local = motifLocal(n, view);
  const unitPx = MOTIF_R * n.scale * view.h;
  for (const m of symmetryMatrices(n.sym)) {
    ctx.setTransform(...compose(copyToPixels(m, view), local));
    drawLayers(ctx, layers, n.fill, `m:${n.motifId}`, n.outline === 'gold', unitPx);
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

// A thin edge of base coat round a motif's silhouette, painted before the motif, so it stands clear
// of the ground work behind it.
const CLEAR_LOCAL = 0.2; // full stroke width: half of it shows outside the silhouette
export function drawMotifClearing(ctx: CanvasRenderingContext2D, n: MotifNode, colourAt: (x: number, y: number) => string, view: DrawView) {
  const layers = motifShape(n.motifId);
  const local = motifLocal(n, view);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const m of symmetryMatrices(n.sym)) {
    const t = compose(copyToPixels(m, view), local);
    ctx.setTransform(...t);
    ctx.strokeStyle = ctx.fillStyle = colourAt(t[4] / view.dpr, t[5] / view.dpr);
    layers.forEach((l, i) => {
      if (!l.edge && l.mode !== 'stroke') return;
      ctx.lineWidth = l.edge ? CLEAR_LOCAL : (l.width ?? 0.04) + CLEAR_LOCAL * 0.6;
      fillOrStroke(ctx, l.d, 'stroke', `m:${n.motifId}:${i}`);
      if (l.edge) fillOrStroke(ctx, l.d, 'fill', `m:${n.motifId}:${i}`);
    });
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

export function drawBorder(ctx: CanvasRenderingContext2D, s: Surface, n: BorderNode, view: DrawView) {
  const { k, layers } = borderTile(n.patternId);
  const { w, h, dpr } = view;
  for (const t of tilePlacements(s, n.band, k)) {
    // Tile x -> along the band (tangent), tile y -> inward normal. Clockwise travel on screen
    // puts the inward normal at (-ty, tx).
    const a = t.tx * t.sx * h;
    const b = t.ty * t.sx * h;
    const c = -t.ty * t.sy * h;
    const d = t.tx * t.sy * h;
    const e = t.u * h + w / 2;
    const f = t.v * h + h / 2;
    ctx.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, e * dpr, f * dpr);
    drawLayers(ctx, layers, n.color, `b:${n.patternId}`, false, t.sy * h);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const UNIT_LEAF = leaf(1, VINE_LEAF_W, 0.12);

// Leaves of a vine stroke, for every symmetry copy. The stem itself is drawn as a normal stroke.
export function drawVineLeaves(ctx: CanvasRenderingContext2D, s: Surface, n: StrokeNode, view: DrawView, from = 0, leaves = vineLeaves(s, n.points, n.width)) {
  ctx.fillStyle = pigmentCss(n.color);
  for (const m of symmetryMatrices(n.sym)) {
    const base = copyToPixels(m, view);
    for (let i = from; i < leaves.length; i++) drawLeaf(ctx, base, leaves[i], view);
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
}

export function drawLeaf(ctx: CanvasRenderingContext2D, base: Aff, lf: { x: number; y: number; angle: number; len: number }, view: DrawView) {
  const a = lf.angle + Math.PI / 2; // the unit leaf points up; turn it onto the leaf's angle
  const k = lf.len * view.h;
  const c = Math.cos(a) * k;
  const sn = Math.sin(a) * k;
  ctx.setTransform(...compose(base, [c, sn, -sn, c, lf.x * view.w, lf.y * view.h]));
  fillOrStroke(ctx, UNIT_LEAF, 'fill', 'vine-leaf');
}

export function copyAffines(sym: MotifNode['sym'], view: DrawView): Aff[] {
  return symmetryMatrices(sym).map((m) => copyToPixels(m, view));
}

// Physical centre of a node, for hit tests and handles.
export function nodePhys(s: Surface, n: { x: number; y: number }): [number, number] {
  return toPhys(s, n.x, n.y);
}

// ---- Drag sprite ------------------------------------------------------------------------------
// While a motif is dragged, its subtree is rasterised once into a sprite (its own copy only), and
// each frame stamps that sprite once per symmetry copy with drawImage. Moving, turning and scaling
// a subtree is rigid about the root centre (see transformTree), so a turned and scaled sprite is an
// exact preview up to resampling; the vector drawing returns on drop.

export interface Sprite {
  canvas: HTMLCanvasElement;
  r: number; // half size in CSS pixels
  root: MotifNode;
}

export function makeSprite(nodes: readonly MotifNode[], root: MotifNode, view: DrawView): Sprite {
  const { w, h, dpr } = view;
  const rx = root.x * w;
  const ry = root.y * h;
  let r = 4;
  for (const n of nodes) r = Math.max(r, Math.hypot(n.x * w - rx, n.y * h - ry) + MOTIF_R * n.scale * h * 1.35);
  r = Math.ceil(r);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(2 * r * dpr);
  const ctx = canvas.getContext('2d')!;
  for (const n of nodes) {
    // Same node, own copy only, shifted so the root centre lands in the middle of the sprite.
    const { sym: _s, ...one } = n;
    drawMotif(ctx, { ...one, x: (n.x * w - rx + r) / w, y: (n.y * h - ry + r) / h }, view);
  }
  return { canvas, r, root };
}

export function drawSprite(ctx: CanvasRenderingContext2D, sp: Sprite, now: MotifNode, view: DrawView, grow: (copy: number) => number = () => 1) {
  const { w, h, dpr } = view;
  const a = now.rot - sp.root.rot;
  symmetryMatrices(now.sym).forEach((m, k) => {
    const f = (now.scale / sp.root.scale) * grow(k);
    if (f <= 0) return;
    const c = Math.cos(a) * f;
    const s = Math.sin(a) * f;
    // sprite pixel -> centred CSS px -> turned and scaled -> at the node's position
    const local: Aff = [c / dpr, s / dpr, -s / dpr, c / dpr, now.x * w - (c - s) * sp.r, now.y * h - (s + c) * sp.r];
    ctx.setTransform(...compose(copyToPixels(m, view), local));
    ctx.drawImage(sp.canvas, 0, 0);
  });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

