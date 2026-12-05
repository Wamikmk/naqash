// Composition detectors (Grandpa's notebook, the Motif Codex). Each is a pure function of the
// scene graph, so a pattern is found the same way every time and is unit tested. The words for
// each page (name, hint, meaning) live in src/content/notebook.ts under the same id.
// Ids are stored in saves (profile.codex) and in order rules: never rename one.

import type { MotifNode, Piece } from './types';
import { motifDef, type MotifCategory } from '../motifs/registry';
import { surfaceFor, type Surface } from '../engine/surfaces';
import { visibleCopies } from './count';

export type Detector = (piece: Piece) => boolean;

const motifs = (p: Piece) => p.nodes.filter((n): n is MotifNode => n.kind === 'motif');
const isCat = (n: MotifNode, c: MotifCategory) => motifDef(n.motifId)?.category === c;

// Visible copies of every motif in a category (a 6-fold rose counts as six roses).
function visibleOf(p: Piece, pick: (n: MotifNode) => boolean): number {
  const s = surfaceFor(p.objectType);
  return motifs(p).filter(pick).reduce((k, n) => k + visibleCopies(s, n).length, 0);
}

// Near the edge of the paintable face, in physical units: the outer band where a border sits.
export const EDGE_BAND = 0.2;
function nearEdge(s: Surface, [u, v]: [number, number]): boolean {
  if (s.shape === 'circle') return 0.5 - s.inset - Math.hypot(u, v) <= EDGE_BAND;
  const dx = s.aspect / 2 - s.inset - Math.abs(u);
  const dy = 0.5 - s.inset - Math.abs(v);
  return Math.min(dx, dy) <= EDGE_BAND;
}

export const DETECTORS: Record<string, Detector> = {
  // Chinar leaves with a bird among them.
  'chinar-bagh': (p) => motifs(p).some((n) => n.motifId === 'chinar') && motifs(p).some((n) => isCat(n, 'bird')),

  // At least six almonds, and every almond sits in the outer band, so they frame the face.
  'badam-border': (p) => {
    const s = surfaceFor(p.objectType);
    const pts = motifs(p).filter((n) => n.motifId === 'badam').flatMap((n) => visibleCopies(s, n));
    return pts.length >= 6 && pts.every((q) => nearEdge(s, q));
  },

  // A flower nested inside a bigger flower (nesting is a graph fact: parentId).
  'gul-andar-gul': (p) => {
    const byId = new Map(motifs(p).map((n) => [n.id, n]));
    return motifs(p).some((n) => {
      const host = n.parentId ? byId.get(n.parentId) : undefined;
      return !!host && isCat(n, 'flower') && isCat(host, 'flower');
    });
  },

  // A bulbul with at least three flowers to sing to.
  'bulbul-bagh': (p) => motifs(p).some((n) => n.motifId === 'bulbul') && visibleOf(p, (n) => isCat(n, 'flower')) >= 3,

  // Roses carried on a vine: at least three roses and a vine (stamped or drawn with the vine brush).
  'gul-i-wilayat': (p) =>
    visibleOf(p, (n) => n.motifId === 'rose') >= 3 &&
    (motifs(p).some((n) => n.motifId === 'vine') || p.nodes.some((n) => n.kind === 'stroke' && n.tool === 'vine')),

  // A thousand flowers: at least twelve flowers in view, of at least four different kinds.
  hazara: (p) => {
    const flowers = motifs(p).filter((n) => isCat(n, 'flower'));
    return new Set(flowers.map((n) => n.motifId)).size >= 4 && visibleOf(p, (n) => isCat(n, 'flower')) >= 12;
  },
};

// The patterns a piece shows, in notebook order.
export function detectAll(p: Piece, detectors: Record<string, Detector> = DETECTORS): string[] {
  return Object.keys(detectors).filter((id) => detectors[id](p));
}
