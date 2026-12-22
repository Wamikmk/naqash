import { describe, expect, it } from 'vitest';
import { practiceTap } from '../../src/game/practice';
import { visibleCopies } from '../../src/game/count';
import { DETECTORS } from '../../src/game/detectors';
import { SURFACES } from '../../src/engine/surfaces';
import { MOTIF_R } from '../../src/engine/motifOps';
import { defaultProfile } from '../../src/save/schema';
import type { MotifNode, Piece, SceneNode } from '../../src/game/types';

const plate = SURFACES.plate;
function taps(points: [number, number][]): { nodes: SceneNode[]; motifs: MotifNode[] } {
  let nodes: SceneNode[] = [];
  for (const [x, y] of points) {
    const t = practiceTap(nodes, x, y);
    nodes = [...nodes, t.ground, t.motif];
  }
  return { nodes, motifs: nodes.filter((n): n is MotifNode => n.kind === 'motif') };
}

describe('the plate on the bench', () => {
  it('one tap opens a ring of six under the finger; the middle gets one big flower', () => {
    const { motifs } = taps([[0.5, 0.22]]);
    expect(visibleCopies(plate, motifs[0])).toHaveLength(6);
    expect([motifs[0].x, motifs[0].y]).toEqual([0.5, 0.22]);
    const mid = taps([[0.47, 0.52]]).motifs[0];
    expect(visibleCopies(plate, mid)).toHaveLength(1);
    expect(mid.scale).toBeGreaterThan(1.2);
  });

  it('flowers stay on the plate and do not run into each other, wherever the first taps land', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let run = 0; run < 40; run++) {
      const pts = Array.from({ length: 4 }, (): [number, number] => {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * 0.42;
        return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
      });
      const roots = taps(pts).motifs.filter((m) => !m.parentId);
      const discs = roots.flatMap((m) => visibleCopies(plate, m).map((p) => ({ m, p, r: m.scale * MOTIF_R * 0.75 })));
      for (const d of discs) expect(Math.hypot(...d.p) + d.r).toBeLessThan(0.5);
      for (const a of discs) for (const b of discs) if (a.m !== b.m) expect(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1])).toBeGreaterThan((a.r + b.r) * 0.8);
    }
  });

  it('a tap on the heart of a flower opens one inside it, a real gul-andar-gul', () => {
    const { nodes, motifs } = taps([[0.5, 0.22], [0.5, 0.22]]);
    expect(motifs[1].parentId).toBe(motifs[0].id);
    const piece: Piece = { id: 'p', objectType: 'plate', mouldGrade: 1, baseColor: 'vermilion', nodes, finish: { varnish: 0, polish: 0 }, createdAt: 0, updatedAt: 0 };
    expect(DETECTORS['gul-andar-gul'](piece)).toBe(true);
  });

  it('never stops answering, even when the plate is full, and uses only colours a new player has', () => {
    const { motifs } = taps(Array.from({ length: 40 }, (_, i): [number, number] => [0.5 + 0.3 * Math.cos(i), 0.5 + 0.3 * Math.sin(i)]));
    expect(motifs).toHaveLength(40);
    const own = defaultProfile(0).unlocked.pigments;
    for (const m of motifs) expect(own).toContain(m.fill);
  });
});
