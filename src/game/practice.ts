// The plate on the bench (the first screen): a plate a new player can touch before reading
// anything. Each tap opens a ring of flowers and a breath of ground work round them. Pure: this
// file only decides which flower comes next and how big it is, so a careless tap still looks good.

import type { MotifNode, SceneNode, StrokeNode } from './types';
import { newId } from './types';
import { MOTIF_R, NEST_SCALE, makeMotif } from '../engine/motifOps';
import { GROUND_WIDTH } from '../engine/ground';
import { fromPhys, surfaceFor, toPhys } from '../engine/surfaces';
import { visibleCopies } from './count';

export const BENCH_BASE = 'vermilion';
export const BENCH_BODY = 0.97; // Grandpa's spare plate: a smooth body
const FOLD = 6;
const MIN = 0.42;
const MAX = 1.25;
const CENTRE = 0.09; // taps this close to the middle make one big flower there

// Flower and colour, in turn. All read well on the red base coat.
const TURNS: readonly [string, string][] = [
  ['rose', 'rosePink'],
  ['appleBlossom', 'white'],
  ['chinar', 'gold'],
  ['tulip', 'white'],
  ['badam', 'gold'],
  ['iris', 'rosePink'],
];

// Room for a ring of flowers centred at (u, v): to the rim, to its own copies, and to the flowers
// already there. A physical radius; may be negative on top of a flower.
function roomAt(taken: readonly { p: [number, number]; r: number }[], inset: number, u: number, v: number): number {
  const r = Math.hypot(u, v);
  let room = Math.min(0.5 - inset - r, r * Math.sin(Math.PI / FOLD));
  for (const t of taken) room = Math.min(room, Math.hypot(t.p[0] - u, t.p[1] - v) - t.r);
  return room;
}

// The nodes one tap adds, given what is already there. x, y: surface coords of the tap.
// On a flower's heart the new one opens inside it (gul-andar-gul); in the middle it is one big
// flower; anywhere else it is a ring, shifted a little if that spot is taken.
export function practiceTap(nodes: readonly SceneNode[], x: number, y: number): { ground: StrokeNode; motif: MotifNode } {
  const s = surfaceFor('plate');
  const placed = nodes.filter((n): n is MotifNode => n.kind === 'motif');
  const [motifId, fill] = TURNS[placed.length % TURNS.length];
  const [u, v] = toPhys(s, x, y);
  const roots = placed.filter((n) => !n.parentId);
  const taken = roots.flatMap((n) => visibleCopies(s, n).map((p) => ({ n, p, r: n.scale * MOTIF_R * 0.85 })));
  const ground = (gx: number, gy: number, width: number): StrokeNode => ({
    kind: 'stroke', id: newId('s'), tool: 'ground', points: [[gx, gy, 1]], width, color: 'gold', sym: { fold: FOLD, mirror: false },
  });
  const ring = (cu: number, cv: number, room: number) => {
    const scale = Math.max(MIN, Math.min(MAX, room / (MOTIF_R * 0.95)));
    const [cx, cy] = fromPhys(s, cu, cv);
    return {
      motif: makeMotif({ motifId, fill, x: cx, y: cy, scale, rot: Math.atan2(cv, cu) + Math.PI / 2, sym: { fold: FOLD, mirror: false } }),
      ground: ground(cx, cy, Math.max(GROUND_WIDTH, scale * MOTIF_R * 3)),
    };
  };

  const heart = taken.find((t) => Math.hypot(t.p[0] - u, t.p[1] - v) < t.r * 0.6 && !placed.some((k) => k.parentId === t.n.id));
  if (heart) {
    const h = heart.n;
    const motif = makeMotif({ motifId, fill, x: h.x, y: h.y, scale: h.scale * NEST_SCALE, rot: h.rot, sym: h.sym, parentId: h.id });
    return { motif, ground: ground(x, y, GROUND_WIDTH) };
  }
  if (Math.hypot(u, v) < CENTRE && taken.every((t) => Math.hypot(t.p[0], t.p[1]) - t.r > MIN * MOTIF_R)) {
    const free = Math.min(MAX * 1.3 * MOTIF_R, ...taken.map((t) => Math.hypot(t.p[0], t.p[1]) - t.r));
    return { motif: makeMotif({ motifId, fill, x: 0.5, y: 0.5, scale: free / (MOTIF_R * 0.95) }), ground: ground(0.5, 0.5, 0.36) };
  }
  // The nearest spot with room, spiralling out from the finger. A full plate takes the best there is.
  let best: [number, number, number] = [u, v, roomAt(taken, s.inset, u, v)];
  for (let d = 0.02; best[2] < MIN * MOTIF_R && d < 0.5; d += 0.02)
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const [cu, cv] = [u + d * Math.cos(a), v + d * Math.sin(a)];
      const room = roomAt(taken, s.inset, cu, cv);
      if (room > best[2]) best = [cu, cv, room];
    }
  return ring(...best);
}
