// Motif operations on the scene graph: place, move, turn and scale (carrying nested children),
// nest and un-nest, delete with children, and hit testing. Pure like graph.ts: every op returns a
// new Doc and never mutates; ops that change nothing return the same Doc (so History ignores them).
//
// Geometry works in physical space (surface heights, centre = 0) so a box lid does not squash.
// A node with symmetry is drawn once per matrix M of its group. Hit tests and drags map the pointer
// back into the node's own frame (copy 0) with the inverse of the copy that was touched.

import type { MotifNode, SceneNode, Symmetry } from '../game/types';
import { drawOrder, replaceNode, type Doc } from './graph';
import { applyMat, symmetryMatrices, type Mat2 } from './symmetry';
import { fromPhys, toPhys, type Surface } from './surfaces';

export const MOTIF_R = 0.1; // physical radius of one local motif unit at scale 1 (see motifs/draw.ts)
export const HIT_R = 0.85; // touch radius in local units (motifs fit inside a radius of about 1)
export const MIN_SCALE = 0.2;
export const MAX_SCALE = 3.2;
export const NEST_SCALE = 0.45; // a motif tucked inside another is this fraction of its size
export const NEST_MAX_RATIO = 0.8; // only a clearly smaller motif can nest

const round4 = (n: number) => Math.round(n * 1e4) / 1e4 + 0;
const clampScale = (n: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, n));
// Angles are kept in (-pi, pi] so saves stay small and comparable.
const wrap = (a: number) => {
  const t = Math.atan2(Math.sin(a), Math.cos(a));
  return round4(t === -Math.PI ? Math.PI : t);
};

export function isMotif(n: SceneNode | undefined): n is MotifNode {
  return !!n && n.kind === 'motif';
}

export function motifs(d: Doc): MotifNode[] {
  return d.nodes.filter(isMotif);
}

export function findMotif(d: Doc, id: string): MotifNode | undefined {
  const n = d.nodes.find((x) => x.id === id);
  return isMotif(n) ? n : undefined;
}

// Ids of every motif nested (at any depth) under id, not including id.
export function descendants(d: Doc, id: string): Set<string> {
  const out = new Set<string>();
  let frontier = [id];
  while (frontier.length) {
    const next: string[] = [];
    for (const n of d.nodes) {
      if (isMotif(n) && n.parentId && frontier.includes(n.parentId) && !out.has(n.id) && n.id !== id) {
        out.add(n.id);
        next.push(n.id);
      }
    }
    frontier = next;
  }
  return out;
}

// Keep a point on the paintable face. Physical coords in and out.
export function clampToArea(s: Surface, u: number, v: number): [number, number] {
  if (s.shape === 'circle') {
    const R = 0.5 - s.inset;
    const r = Math.hypot(u, v);
    return r <= R ? [u, v] : [(u * R) / r, (v * R) / r];
  }
  const A = s.aspect / 2 - s.inset;
  const B = 0.5 - s.inset;
  return [Math.min(A, Math.max(-A, u)), Math.min(B, Math.max(-B, v))];
}

function setPos(s: Surface, n: MotifNode, u: number, v: number): MotifNode {
  const [x, y] = fromPhys(s, u, v);
  return { ...n, x: round4(x), y: round4(y) };
}

// Apply fn to the node and all its descendants in one pass.
function mapTree(d: Doc, id: string, fn: (n: MotifNode, isRoot: boolean) => MotifNode): Doc {
  const tree = descendants(d, id);
  let changed = false;
  const nodes = d.nodes.map((n) => {
    if (!isMotif(n) || (n.id !== id && !tree.has(n.id))) return n;
    const m = fn(n, n.id === id);
    if (m !== n) changed = true;
    return m;
  });
  return changed ? { ...d, nodes } : d;
}

// Move a motif (and its children) by a physical delta. The motif's centre stays on the face.
export function moveTree(d: Doc, s: Surface, id: string, du: number, dv: number): Doc {
  const root = findMotif(d, id);
  if (!root || (du === 0 && dv === 0)) return d;
  const [u0, v0] = toPhys(s, root.x, root.y);
  const [u1, v1] = clampToArea(s, u0 + du, v0 + dv);
  const [ru, rv] = [u1 - u0, v1 - v0];
  if (ru === 0 && rv === 0) return d;
  return mapTree(d, id, (n) => {
    const [u, v] = toPhys(s, n.x, n.y);
    return setPos(s, n, u + ru, v + rv);
  });
}

// Set a motif's scale and rotation; children turn and scale about its centre with it.
export function transformTree(d: Doc, s: Surface, id: string, scale: number, rot: number): Doc {
  const root = findMotif(d, id);
  if (!root) return d;
  const sc = round4(clampScale(scale));
  const r = wrap(rot);
  if (sc === root.scale && r === root.rot) return d;
  const f = sc / root.scale;
  const dr = r - root.rot;
  const c = Math.cos(dr);
  const sn = Math.sin(dr);
  const [cu, cv] = toPhys(s, root.x, root.y);
  return mapTree(d, id, (n, isRoot) => {
    if (isRoot) return { ...n, scale: sc, rot: r };
    const [u, v] = toPhys(s, n.x, n.y);
    const du = u - cu;
    const dv = v - cv;
    const moved = setPos(s, n, cu + f * (du * c - dv * sn), cv + f * (du * sn + dv * c));
    return { ...moved, scale: round4(clampScale(n.scale * f)), rot: wrap(n.rot + dr) };
  });
}

// Delete a motif and everything nested in it.
export function removeTree(d: Doc, id: string): Doc {
  const gone = descendants(d, id);
  gone.add(id);
  const nodes = d.nodes.filter((n) => !gone.has(n.id));
  return nodes.length === d.nodes.length ? d : { ...d, nodes };
}

// Patch plain fields (colour, outline, flip) on one motif.
export function updateMotif(d: Doc, id: string, patch: Partial<Pick<MotifNode, 'fill' | 'outline' | 'flip' | 'motifId'>>): Doc {
  const n = findMotif(d, id);
  if (!n) return d;
  const keys = Object.keys(patch) as (keyof typeof patch)[];
  if (keys.every((k) => n[k] === patch[k])) return d;
  return replaceNode(d, { ...n, ...patch });
}

// Symmetry of a whole subtree (a nested motif always repeats with its parent).
function setTreeSym(d: Doc, id: string, sym: Symmetry | undefined): Doc {
  return mapTree(d, id, (n) => {
    if (sameSym(n.sym, sym)) return n;
    const { sym: _old, ...rest } = n;
    return sym ? { ...rest, sym: { ...sym } } : rest;
  });
}

export function sameSym(a: Symmetry | undefined, b: Symmetry | undefined): boolean {
  const fa = a?.fold ?? 1;
  const fb = b?.fold ?? 1;
  return fa === fb && !!a?.mirror === !!b?.mirror;
}

// Nest id inside parentId (or un-nest with undefined). Refuses cycles. The child takes on the
// parent's symmetry, so a flower tucked into one rose blooms in every copy of that rose.
export function setParent(d: Doc, id: string, parentId: string | undefined): Doc {
  const n = findMotif(d, id);
  if (!n) return d;
  if (parentId === undefined) {
    if (n.parentId === undefined) return d;
    const { parentId: _p, ...rest } = n;
    return replaceNode(d, rest);
  }
  const p = findMotif(d, parentId);
  if (!p || parentId === id || descendants(d, id).has(parentId)) return d;
  let out = n.parentId === parentId ? d : replaceNode(d, { ...n, parentId });
  out = setTreeSym(out, id, p.sym);
  return out;
}

// ---- Symmetry copies --------------------------------------------------------------------------

function det(m: Mat2) {
  return m[0] * m[3] - m[1] * m[2];
}

// The image of a motif under one symmetry matrix: where that copy is drawn, how it is turned,
// and whether it is mirrored. A mirror copy reverses the turn and toggles the flip.
export function imageOf(s: Surface, n: MotifNode, m: Mat2): { u: number; v: number; rot: number; flip: boolean } {
  const [u, v] = toPhys(s, n.x, n.y);
  const [a, b] = applyMat(m, u, v);
  if (det(m) > 0) return { u: a, v: b, rot: n.rot + Math.atan2(m[2], m[0]), flip: !!n.flip };
  const phi = Math.atan2(-m[2], -m[0]); // m = R(phi) * mirror
  return { u: a, v: b, rot: phi - n.rot, flip: !n.flip };
}

// Map a physical point from copy k's frame back into the node's own frame.
export function toOwnFrame(m: Mat2, u: number, v: number): [number, number] {
  // Symmetry matrices are orthogonal, so the inverse is the transpose.
  return [m[0] * u + m[2] * v, m[1] * u + m[3] * v];
}

export interface Hit {
  id: string;
  copy: number; // index into symmetryMatrices(node.sym)
}

// Topmost motif under a point (surface coords). Children are drawn over parents, so they win.
export function hitTest(d: Doc, s: Surface, x: number, y: number, pad = 0): Hit | null {
  const [pu, pv] = toPhys(s, x, y);
  const order = drawOrder(d.nodes).filter(isMotif).reverse();
  for (const n of order) {
    const [cu, cv] = toPhys(s, n.x, n.y);
    const r = HIT_R * MOTIF_R * n.scale + pad;
    const mats = symmetryMatrices(n.sym);
    for (let k = 0; k < mats.length; k++) {
      const [u, v] = toOwnFrame(mats[k], pu, pv);
      if (Math.hypot(u - cu, v - cv) <= r) return { id: n.id, copy: k };
    }
  }
  return null;
}

// The motif a dropped motif should nest in: the smallest clearly larger motif whose touch circle
// holds the dropped motif's centre (in any of its copies). Returns the parent id and the copy.
export function nestTarget(d: Doc, s: Surface, id: string): Hit | null {
  const n = findMotif(d, id);
  if (!n) return null;
  const own = descendants(d, id);
  const [pu, pv] = toPhys(s, n.x, n.y);
  let best: { hit: Hit; scale: number } | null = null;
  for (const p of motifs(d)) {
    if (p.id === id || own.has(p.id) || n.scale > p.scale * NEST_MAX_RATIO) continue;
    const [cu, cv] = toPhys(s, p.x, p.y);
    const mats = symmetryMatrices(p.sym);
    for (let k = 0; k < mats.length; k++) {
      const [u, v] = toOwnFrame(mats[k], pu, pv);
      if (Math.hypot(u - cu, v - cv) <= HIT_R * MOTIF_R * p.scale && (!best || p.scale < best.scale)) {
        best = { hit: { id: p.id, copy: k }, scale: p.scale };
      }
    }
  }
  return best?.hit ?? null;
}

// Re-express a motif subtree in another frame: used when a motif is dropped onto copy k of its new
// parent. Each node is replaced by its image under matrix m (an element of the parent's group), so
// after it joins the parent's symmetry, the copy the player sees stays exactly where it was dropped.
export function reframeTree(d: Doc, s: Surface, id: string, m: Mat2): Doc {
  if (m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1) return d;
  return mapTree(d, id, (n) => {
    const img = imageOf(s, n, m);
    const moved = setPos(s, n, img.u, img.v);
    const out: MotifNode = { ...moved, rot: wrap(img.rot) };
    if (img.flip) out.flip = true;
    else delete out.flip;
    return out;
  });
}

// Drop handling in one op: nest the motif in whatever it now sits inside (or un-nest it).
export function settleNesting(d: Doc, s: Surface, id: string): Doc {
  const n = findMotif(d, id);
  if (!n) return d;
  const t = nestTarget(d, s, id);
  if (!t) return n.parentId ? setParent(d, id, undefined) : d;
  const parent = findMotif(d, t.id)!;
  // The pointer touched copy k of the parent: bring the child into the parent's own frame. The
  // inverse of a group element is also in the group; for orthogonal maps it is the transpose.
  const mk = symmetryMatrices(parent.sym)[t.copy];
  const inv: Mat2 = [mk[0], mk[2], mk[1], mk[3]];
  const out = reframeTree(d, s, id, inv);
  return setParent(out, id, t.id);
}

let seq = 0;
export function newMotifId(): string {
  seq = (seq + 1) % 1e6;
  return `m_${Date.now().toString(36)}_${seq.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export interface PlaceOpts {
  motifId: string;
  x: number;
  y: number;
  fill: string;
  outline?: 'gold' | 'none';
  scale?: number;
  rot?: number;
  sym?: Symmetry;
  parentId?: string;
  id?: string;
}

export function makeMotif(o: PlaceOpts): MotifNode {
  const n: MotifNode = {
    kind: 'motif',
    id: o.id ?? newMotifId(),
    motifId: o.motifId,
    x: round4(o.x),
    y: round4(o.y),
    scale: round4(clampScale(o.scale ?? 1)),
    rot: wrap(o.rot ?? 0),
    fill: o.fill,
    outline: o.outline ?? 'none',
  };
  if (o.sym && (o.sym.fold > 1 || o.sym.mirror)) n.sym = { fold: o.sym.fold, mirror: o.sym.mirror };
  if (o.parentId) n.parentId = o.parentId;
  return n;
}

// "Tuck inside": a new motif at the centre of the parent, smaller, sharing its symmetry.
export function placeInside(d: Doc, parentId: string, motifId: string, fill: string, outline: 'gold' | 'none' = 'none', id?: string): Doc {
  const p = findMotif(d, parentId);
  if (!p) return d;
  const n = makeMotif({ motifId, x: p.x, y: p.y, fill, outline, scale: p.scale * NEST_SCALE, rot: p.rot, sym: p.sym, parentId, id });
  return { ...d, nodes: [...d.nodes, n] };
}
