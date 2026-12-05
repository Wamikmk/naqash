// Counting what the player can see on a piece. Shared by Ustad's Eye (grader.ts) and the notebook
// detectors (detectors.ts), so both read the same visible copies from the scene graph.

import type { MotifNode, Piece } from './types';
import { surfaceFor, toPhys, type Surface } from '../engine/surfaces';
import { expandPoint, symmetryMatrices } from '../engine/symmetry';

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
