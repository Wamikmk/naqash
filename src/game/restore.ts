// Restore puzzles (M9): how close a piece comes to one of Grandpa's faded originals.
// Read from the scene graph like every other check. Motifs: each visible copy in the original is
// matched to an unused copy of the same motif in the piece within RESTORE_TOL (physical units);
// the score is the F1 of those matches, so missing motifs and extra motifs both cost. Borders are
// matched by pattern the same way. Colour and size are left to the player's taste.

import type { Piece, SceneNode, MotifNode } from './types';
import { surfaceFor, type Surface } from '../engine/surfaces';
import { visibleCopies } from './count';

export const RESTORE_TOL = 0.06;
export const BORDER_WEIGHT = 0.2; // share of the score for borders, when the original has any

function copies(s: Surface, nodes: readonly SceneNode[]): { id: string; p: [number, number] }[] {
  const out: { id: string; p: [number, number] }[] = [];
  for (const n of nodes) {
    if (n.kind !== 'motif') continue;
    for (const p of visibleCopies(s, n as MotifNode)) out.push({ id: n.motifId, p });
  }
  return out;
}

const f1 = (hit: number, a: number, b: number) => (a + b === 0 ? 1 : (2 * hit) / (a + b));

export function motifMatch(s: Surface, piece: readonly SceneNode[], target: readonly SceneNode[]): { hit: number; want: number; have: number } {
  const want = copies(s, target);
  const have = copies(s, piece);
  const used = new Set<number>();
  let hit = 0;
  for (const w of want) {
    let best = -1;
    let bestD = RESTORE_TOL;
    have.forEach((h, i) => {
      if (used.has(i) || h.id !== w.id) return;
      const d = Math.hypot(h.p[0] - w.p[0], h.p[1] - w.p[1]);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0) {
      used.add(best);
      hit++;
    }
  }
  return { hit, want: want.length, have: have.length };
}

function borderMatch(piece: readonly SceneNode[], target: readonly SceneNode[]): number {
  const want = target.filter((n) => n.kind === 'border').map((n) => (n.kind === 'border' ? n.patternId : ''));
  const have = piece.filter((n) => n.kind === 'border').map((n) => (n.kind === 'border' ? n.patternId : ''));
  let hit = 0;
  const left = [...have];
  for (const w of want) {
    const i = left.indexOf(w);
    if (i >= 0) {
      left.splice(i, 1);
      hit++;
    }
  }
  return f1(hit, want.length, have.length);
}

/** 0..1: how much of the original the piece brings back. */
export function restoreScore(piece: Piece, target: { objectType: string; nodes: readonly SceneNode[] }): number {
  if (piece.objectType !== target.objectType) return 0;
  const s = surfaceFor(piece.objectType);
  const m = motifMatch(s, piece.nodes, target.nodes);
  const motifs = f1(m.hit, m.want, m.have);
  const hasBorders = target.nodes.some((n) => n.kind === 'border');
  if (!hasBorders) return motifs;
  return (1 - BORDER_WEIGHT) * motifs + BORDER_WEIGHT * borderMatch(piece.nodes, target.nodes);
}
