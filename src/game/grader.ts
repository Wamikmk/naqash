// Ustad's Eye (M5): grade a finished piece against an order. Reads the scene graph only, never
// pixels, so every result is deterministic and unit tested.
//
// Stars (a finished piece always earns at least one; SPEC 3.4, no failure screens):
//   Shagird: 2 stars when at least two thirds of the brief passes, 3 when the whole brief and any
//            bonus pass. Generous by design.
//   Ustad:   2 stars when the whole brief passes, 3 when the bonus passes too and the craft is
//            clean: full varnish, full polish and a Fine body (mouldGrade >= 0.85).

import type { MotifNode, Piece, SceneNode, StrokeNode } from './types';
import type { Mode } from '../save/schema';
import type { Order, Rule } from './orders';
import { describeRule } from './orders';
import { DETECTORS, type Detector } from './detectors';
import { contains, surfaceFor, toPhys, type Surface } from '../engine/surfaces';
import { applyMat, expandPoint, symmetryMatrices } from '../engine/symmetry';
import { MOTIF_R } from '../engine/motifOps';
import { vineLeafLen } from '../engine/vine';
import { pigmentCss } from '../content/pigments';

export interface RuleResult {
  rule: Rule;
  pass: boolean;
  score: number; // 0..1, how close (pass means 1)
  label: string; // describeRule
  detail?: string; // what was found, e.g. "2 of 3"
}

export interface GradeResult {
  stars: 1 | 2 | 3;
  objectOk: boolean;
  brief: RuleResult[];
  bonus: RuleResult[];
  craftOk: boolean;
  coverage: number;
}

// ---------- Helpers over the graph ----------

const SAME_SPOT = 0.006; // physical units: copies closer than this are one visible motif

// Visible copies of a motif node, in physical coords. Copies that land on the same spot (a motif
// at the centre of a 6-fold pattern) count once, because that is what the player sees.
export function visibleCopies(s: Surface, n: MotifNode): [number, number][] {
  const out: [number, number][] = [];
  for (const [x, y] of expandPoint(s, n.sym, n.x, n.y)) {
    const p = toPhys(s, x, y);
    if (!out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < SAME_SPOT)) out.push(p);
  }
  return out;
}

// How many of a motif the player can see. A vine counts both stamped vines and vine-brush stems.
export function motifTotal(piece: Piece, motifId: string): number {
  const s = surfaceFor(piece.objectType);
  let k = 0;
  for (const n of piece.nodes) {
    if (n.kind === 'motif' && n.motifId === motifId) k += visibleCopies(s, n).length;
    else if (motifId === 'vine' && n.kind === 'stroke' && n.tool === 'vine') k += symmetryMatrices(n.sym).length;
  }
  return k;
}

// CIELAB distance between two pigments. Pigment pairs below CONTRAST_DE read as one colour
// (same pigment 0, ochre on gold 8, white on silver 21); every other pair is 41 or more.
export const CONTRAST_DE = 30;
export const CONTRAST_SHARE = 0.75; // share of visible motifs that must stand out

function lab(hex: string): [number, number, number] {
  const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = lin(parseInt(hex.slice(1, 3), 16));
  const g = lin(parseInt(hex.slice(3, 5), 16));
  const b = lin(parseInt(hex.slice(5, 7), 16));
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

export function colourDistance(a: string, b: string): number {
  const A = lab(pigmentCss(a));
  const B = lab(pigmentCss(b));
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

// Share of the paintable face covered by paint, estimated on a grid from the graph.
// Motifs cover a disc of 0.7 x their drawn radius (their shapes fill roughly that), strokes a
// band of their width (a vine adds its leaves), borders their band. Good enough to tell a sparse
// piece from a crowded one, which is all an order asks.
export const COVER_ROWS = 48;
const MOTIF_FILL = 0.7;

export function coverageOf(piece: Piece, rows = COVER_ROWS): number {
  const s = surfaceFor(piece.objectType);
  const cols = Math.max(1, Math.round(rows * s.aspect));
  const cell = 1 / rows; // physical size of one cell (height = 1)
  const inside = new Uint8Array(cols * rows);
  const hit = new Uint8Array(cols * rows);
  const centre = (c: number, r: number) => toPhys(s, (c + 0.5) / cols, (r + 0.5) / rows);
  let total = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (contains(s, (c + 0.5) / cols, (r + 0.5) / rows)) {
        inside[r * cols + c] = 1;
        total++;
      }
  if (total === 0) return 0;

  // Mark cells within `rad` of the segment (u0,v0)-(u1,v1), visiting only its bounding box.
  const mark = (u0: number, v0: number, u1: number, v1: number, rad: number) => {
    const toC = (u: number) => (u / s.aspect + 0.5) * cols;
    const toR = (v: number) => (v + 0.5) * rows;
    const c0 = Math.max(0, Math.floor(toC(Math.min(u0, u1) - rad)));
    const c1 = Math.min(cols - 1, Math.floor(toC(Math.max(u0, u1) + rad)));
    const r0 = Math.max(0, Math.floor(toR(Math.min(v0, v1) - rad)));
    const r1 = Math.min(rows - 1, Math.floor(toR(Math.max(v0, v1) + rad)));
    const du = u1 - u0;
    const dv = v1 - v0;
    const len2 = du * du + dv * dv;
    const reach = rad + cell * 0.35; // a cell counts when the paint reaches near its centre
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * cols + c;
        if (!inside[i] || hit[i]) continue;
        const [u, v] = centre(c, r);
        const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((u - u0) * du + (v - v0) * dv) / len2));
        if (Math.hypot(u - (u0 + t * du), v - (v0 + t * dv)) <= reach) hit[i] = 1;
      }
  };

  for (const n of piece.nodes) {
    if (n.kind === 'motif') {
      const rad = MOTIF_R * n.scale * MOTIF_FILL;
      for (const [u, v] of visibleCopies(s, n)) mark(u, v, u, v, rad);
    } else if (n.kind === 'stroke') {
      markStroke(s, n, mark);
    } else {
      const [a, b] = n.band;
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (!inside[i] || hit[i]) continue;
          const [u, v] = centre(c, r);
          const edge = s.shape === 'circle' ? 0.5 - Math.hypot(u, v) : Math.min(s.aspect / 2 - Math.abs(u), 0.5 - Math.abs(v));
          if (edge >= a - cell * 0.35 && edge <= b + cell * 0.35) hit[i] = 1;
        }
    }
  }
  let k = 0;
  for (let i = 0; i < hit.length; i++) k += hit[i];
  return k / total;
}

function markStroke(s: Surface, n: StrokeNode, mark: (u0: number, v0: number, u1: number, v1: number, rad: number) => void) {
  const rad = n.tool === 'vine' ? vineLeafLen(n.width) * 0.55 : n.width / 2;
  const pts = n.points.map(([x, y]) => toPhys(s, x, y));
  for (const m of symmetryMatrices(n.sym)) {
    for (let i = 0; i < pts.length; i++) {
      const [a0, b0] = applyMat(m, pts[Math.max(0, i - 1)][0], pts[Math.max(0, i - 1)][1]);
      const [a1, b1] = applyMat(m, pts[i][0], pts[i][1]);
      mark(a0, b0, a1, b1, rad);
    }
  }
}

// Fold of the design: share of motifs and strokes (borders are symmetric by nature) whose
// symmetry turns at least minFold times. A child shares its parent's sym, so it counts the same.
export const SYMMETRY_SHARE = 0.6;

function symmetryShare(nodes: readonly SceneNode[], minFold: number): { share: number; count: number } {
  const parts = nodes.filter((n) => n.kind !== 'border') as (MotifNode | StrokeNode)[];
  if (parts.length === 0) return { share: 0, count: 0 };
  const ok = parts.filter((n) => (n.sym?.fold ?? 1) >= minFold).length;
  return { share: ok / parts.length, count: parts.length };
}

// ---------- Rules ----------

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function evaluateRule(piece: Piece, rule: Rule, detectors: Record<string, Detector> = DETECTORS): RuleResult {
  const label = describeRule(rule);
  const res = (pass: boolean, score: number, detail?: string): RuleResult => ({ rule, pass, score: pass ? 1 : clamp01(score), label, detail });
  switch (rule.type) {
    case 'baseColor':
      return res(rule.anyOf.includes(piece.baseColor), 0);
    case 'hasMotif': {
      const k = motifTotal(piece, rule.motifId);
      return res(k >= rule.min, k / rule.min, `${k} of ${rule.min}`);
    }
    case 'hasBorder':
      return res(piece.nodes.some((n) => n.kind === 'border'), 0);
    case 'symmetry': {
      const { share, count } = symmetryShare(piece.nodes, rule.minFold);
      return res(count > 0 && share >= SYMMETRY_SHARE, share / SYMMETRY_SHARE, `${Math.round(share * 100)}% of the design`);
    }
    case 'composition': {
      const d = detectors[rule.id] as Detector | undefined;
      return res(!!d && d(piece), 0, d ? undefined : 'not in the notebook yet');
    }
    case 'coverage': {
      const c = coverageOf(piece);
      const miss = c < rule.min ? rule.min - c : c > rule.max ? c - rule.max : 0;
      return res(miss === 0, 1 - miss / 0.5, `${Math.round(c * 100)}% painted`);
    }
    case 'contrast': {
      const s = surfaceFor(piece.objectType);
      let seen = 0;
      let stand = 0;
      for (const n of piece.nodes) {
        if (n.kind !== 'motif') continue;
        const k = visibleCopies(s, n).length;
        seen += k;
        if (colourDistance(n.fill, piece.baseColor) >= CONTRAST_DE) stand += k;
      }
      const share = seen === 0 ? 0 : stand / seen;
      return res(seen > 0 && share >= CONTRAST_SHARE, share / CONTRAST_SHARE, seen === 0 ? 'no motifs' : `${stand} of ${seen} stand out`);
    }
  }
}

// ---------- Stars ----------

export const SHAGIRD_SHARE = 2 / 3;
export const USTAD_BODY = 0.85;

export function craftClean(piece: Piece): boolean {
  return piece.finish.varnish >= 1 && piece.finish.polish >= 1 && piece.mouldGrade >= USTAD_BODY;
}

export function gradePiece(piece: Piece, order: Order, mode: Mode, detectors: Record<string, Detector> = DETECTORS): GradeResult {
  const objectOk = piece.objectType === order.objectType;
  const brief = order.brief.map((r) => evaluateRule(piece, r, detectors));
  const bonus = (order.bonus ?? []).map((r) => evaluateRule(piece, r, detectors));
  const craftOk = craftClean(piece);
  const coverage = coverageOf(piece);
  const passed = brief.filter((r) => r.pass).length;
  const allBrief = passed === brief.length;
  const allBonus = bonus.every((r) => r.pass);
  let stars: 1 | 2 | 3 = 1;
  if (objectOk) {
    if (mode === 'shagird') {
      if (passed >= Math.ceil(brief.length * SHAGIRD_SHARE - 1e-9)) stars = 2;
      if (allBrief && allBonus) stars = 3;
    } else {
      if (allBrief) stars = 2;
      if (allBrief && allBonus && craftOk) stars = 3;
    }
  }
  return { stars, objectOk, brief, bonus, craftOk, coverage };
}
