// M2: motif and border generators, drawing, vine growth, border bands.
// Snapshot tests store every shape as compact SVG path strings, so any change to a motif's
// geometry shows up as a readable diff (paste a path into an <svg> to see it).

import { describe, it, expect } from 'vitest';
import { MOTIFS, motifShape, motifDef } from '../../src/motifs/registry';
import { BORDERS, borderTile } from '../../src/motifs/borders';
import { coords, type Cmd, type Layer } from '../../src/motifs/geom';
import { roleColor, luminance } from '../../src/motifs/colors';
import { bandPath, nextBand, tilePlacements, MAX_BORDERS } from '../../src/engine/band';
import { vineLeaves, VineGrower, vineLeafLen } from '../../src/engine/vine';
import { SURFACES, toPhys } from '../../src/engine/surfaces';
import { renderPiece } from '../../src/engine/render';
import type { BorderNode, MotifNode, Piece, SceneNode, StrokeNode } from '../../src/game/types';
import type { Pt } from '../../src/engine/brush';
import { fakeCtx } from './fakeCtx';

const plate = SURFACES.plate;
const lid = SURFACES.boxLid;

function svgPath(d: readonly Cmd[]): string {
  return d.map((c) => c[0] + c.slice(1).join(' ')).join('');
}
const snap = (layers: readonly Layer[]) =>
  layers.map((l) => `${l.role} ${l.mode}${l.width ? ` w${l.width}` : ''}${l.edge ? ' edge' : ''}: ${svgPath(l.d)}`);

const piece = (nodes: SceneNode[], objectType: Piece['objectType'] = 'plate'): Piece => ({
  id: 'p', objectType, mouldGrade: 1, baseColor: 'vermilion', nodes, finish: { varnish: 0, polish: 0 }, createdAt: 1, updatedAt: 1,
});

describe('motif library', () => {
  it('has the 12 motifs of SPEC 3.5 with unique ids', () => {
    expect(MOTIFS.map((m) => m.id)).toEqual([
      'chinar', 'rose', 'iris', 'tulip', 'appleBlossom', 'badam', 'sarav', 'zambuk', 'vine', 'bulbul', 'kingfisher', 'arabesque',
    ]);
    expect(new Set(MOTIFS.map((m) => m.id)).size).toBe(12);
  });

  it('flowers and birds are tagged for the codex detectors (hazara, chinar bagh)', () => {
    expect(MOTIFS.filter((m) => m.category === 'flower').map((m) => m.id)).toEqual(['rose', 'iris', 'tulip', 'appleBlossom']);
    expect(MOTIFS.filter((m) => m.category === 'bird').map((m) => m.id)).toEqual(['bulbul', 'kingfisher']);
  });

  for (const m of MOTIFS) {
    describe(m.id, () => {
      const layers = motifShape(m.id);
      it('is well formed: finite coords, fits the unit circle, has a silhouette', () => {
        expect(layers.length).toBeGreaterThan(1);
        expect(layers.some((l) => l.edge)).toBe(true);
        for (const l of layers) {
          expect(l.d.length).toBeGreaterThan(0);
          expect(l.d[0][0]).toBe('M');
          for (const [x, y] of coords(l.d)) {
            expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
            expect(Math.hypot(x, y)).toBeLessThanOrEqual(1.25); // control points may poke out a little
          }
        }
      });
      it('is deterministic and cached', () => {
        expect(motifShape(m.id)).toBe(layers);
        expect(snap(m.build().map((l) => ({ ...l, d: l.d })))).toHaveLength(layers.length);
      });
      it('matches its snapshot', () => {
        expect(snap(layers)).toMatchSnapshot();
      });
    });
  }

  it('unknown motif ids (from a newer build) still draw a fallback', () => {
    expect(motifShape('notAMotif').length).toBe(1);
    expect(motifDef('notAMotif')).toBeUndefined();
  });

  it('colour roles derive from one fill pigment, with readable lines', () => {
    expect(roleColor('fill', 'vermilion')).toBe('#b3261e');
    expect(luminance(roleColor('shade', 'vermilion'))).toBeLessThan(luminance(roleColor('fill', 'vermilion')));
    expect(luminance(roleColor('tint', 'vermilion'))).toBeGreaterThan(luminance(roleColor('fill', 'vermilion')));
    // line contrasts with its fill on both dark and light pigments
    for (const p of ['lampBlack', 'white', 'ultramarine', 'ochre']) {
      expect(Math.abs(luminance(roleColor('line', p)) - luminance(roleColor('fill', p)))).toBeGreaterThan(0.1);
    }
  });
});

describe('border library', () => {
  it('has the 3 borders of SPEC 3.5', () => {
    expect(BORDERS.map((b) => b.id)).toEqual(['leafChain', 'dotPetal', 'scroll']);
  });

  for (const b of BORDERS) {
    it(`${b.id}: tile stays in its band and matches its snapshot`, () => {
      const { k, layers } = borderTile(b.id);
      for (const l of layers)
        for (const [x, y] of coords(l.d)) {
          expect(Math.abs(x)).toBeLessThanOrEqual(k / 2 + 1e-9);
          expect(Math.abs(y)).toBeLessThanOrEqual(0.55);
        }
      expect(snap(layers)).toMatchSnapshot();
    });
  }

  it('running lines join seamlessly: what leaves the right end enters the next tile at the same height', () => {
    for (const id of ['leafChain', 'scroll']) {
      const { k, layers } = borderTile(id);
      const ends = layers.flatMap((l) => coords(l.d)).filter(([x]) => Math.abs(Math.abs(x) - k / 2) < 1e-9);
      const left = ends.filter(([x]) => x < 0).map(([, y]) => y).sort();
      const right = ends.filter(([x]) => x > 0).map(([, y]) => y).sort();
      expect(right).toEqual(left);
    }
  });

  it('unknown border ids fall back to the first border', () => {
    expect(borderTile('nope').layers).toBe(borderTile('leafChain').layers);
  });
});

describe('border bands', () => {
  it('a plate band is a circle walked clockwise from 12 o clock', () => {
    const p = bandPath(plate, 0.1);
    expect(p.length).toBeCloseTo(2 * Math.PI * 0.4, 10);
    const top = p.at(0);
    expect(top.u).toBeCloseTo(0);
    expect(top.v).toBeCloseTo(-0.4);
    expect([top.tx, top.ty]).toEqual([1, 0]);
    const right = p.at(p.length / 4);
    expect(right.u).toBeCloseTo(0.4);
    expect(right.v).toBeCloseTo(0);
  });

  it('a box lid band is a closed rounded rectangle with a continuous path', () => {
    const p = bandPath(lid, 0.06);
    let prev = p.at(0);
    const steps = 2000;
    for (let i = 1; i <= steps; i++) {
      const q = p.at((p.length * i) / steps);
      expect(Math.hypot(q.u - prev.u, q.v - prev.v)).toBeLessThan((p.length / steps) * 1.01);
      expect(Math.hypot(q.tx, q.ty)).toBeCloseTo(1, 10);
      prev = q;
    }
    // back at the start, and every point sits on the band's centre line (inside the lid)
    expect(prev.u).toBeCloseTo(p.at(0).u, 10);
    expect(prev.v).toBeCloseTo(p.at(0).v, 10);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => Math.abs(p.at((p.length * i) / 100).u)))).toBeCloseTo(lid.aspect / 2 - 0.06, 6);
  });

  it('tiles close the loop: a whole number of near-square tiles', () => {
    const t = tilePlacements(plate, [0.04, 0.1], 1.6);
    expect(t.length).toBe(Math.round((2 * Math.PI * 0.43) / (0.06 * 1.6)));
    for (const x of t) expect(x.sx * 1.6).toBeCloseTo((2 * Math.PI * 0.43) / t.length, 10);
  });

  it('nextBand stacks borders inward and stops when the rim is full', () => {
    const borders: BorderNode[] = [];
    for (let i = 0; i < MAX_BORDERS; i++) {
      const band = nextBand(plate, borders)!;
      expect(band).not.toBeNull();
      if (borders.length) expect(band[0]).toBeGreaterThan(borders[borders.length - 1].band[1]);
      borders.push({ kind: 'border', id: `b${i}`, patternId: 'scroll', band, color: 'gold' });
    }
    expect(nextBand(plate, borders)).toBeNull();
    expect(nextBand(plate, [])![0]).toBeGreaterThan(plate.inset);
  });
});

describe('vine-grow brush', () => {
  const line = (n: number, step = 0.01): Pt[] => Array.from({ length: n }, (_, i) => [0.2 + i * step, 0.5, 1]);

  it('grows leaves at a steady spacing on alternate sides', () => {
    const leaves = vineLeaves(plate, line(61), 0.009);
    const len = vineLeafLen(0.009);
    expect(leaves.length).toBe(Math.floor((0.6 - len * 0.6) / (len * 0.9)) + 1);
    leaves.forEach((l, i) => {
      // stem runs to the right (angle 0), leaves tilt up and down in turn
      expect(Math.sign(l.angle)).toBe(i % 2 === 0 ? 1 : -1);
      if (i) expect(l.x - leaves[i - 1].x).toBeCloseTo(len * 0.9, 6);
    });
  });

  it('growing incrementally gives exactly the same leaves as growing at once', () => {
    const pts: Pt[] = Array.from({ length: 80 }, (_, i) => [0.5 + 0.3 * Math.cos(i / 9), 0.5 + 0.3 * Math.sin(i / 9), 0.6 + 0.4 * Math.sin(i / 5) ** 2]);
    const g = new VineGrower(plate, 0.018);
    for (let upto = 1; upto <= pts.length; upto += 3) g.feed(pts, upto);
    g.feed(pts);
    expect(g.leaves).toEqual(vineLeaves(plate, pts, 0.018));
  });

  it('a tap (one point) grows no leaves; leaves measure distance in physical space', () => {
    expect(vineLeaves(plate, [[0.5, 0.5, 1]], 0.009)).toEqual([]);
    // the same horizontal run on a wide lid is 1.4x longer physically, so more leaves
    const a = vineLeaves(plate, line(41), 0.009).length;
    const b = vineLeaves(lid, line(41), 0.009).length;
    expect(b).toBeGreaterThan(a);
    const [u0] = toPhys(lid, 0.2, 0.5);
    const [u1] = toPhys(lid, 0.6, 0.5);
    expect(u1 - u0).toBeCloseTo(0.4 * lid.aspect, 10);
  });
});

describe('rendering motifs, borders and vines', () => {
  const view = { w: 300, h: 300, dpr: 2 };
  const motif = (extra: Partial<MotifNode> = {}): MotifNode => ({
    kind: 'motif', id: 'm', motifId: 'rose', x: 0.5, y: 0.5, scale: 1, rot: 0, fill: 'rosePink', outline: 'none', ...extra,
  });

  it('draws a motif once per symmetry copy, with all its layers each time', () => {
    const one = fakeCtx();
    renderPiece(one.ctx, piece([motif()]), view);
    const six = fakeCtx();
    renderPiece(six.ctx, piece([motif({ sym: { fold: 6, mirror: true } })]), view);
    const fills = (c: string[]) => c.filter((x) => x === 'fill').length;
    const layersFilled = motifShape('rose').filter((l) => l.mode === 'fill').length;
    // body fill + base sheen = 2 fills outside the motif
    expect(fills(one.calls) - 2).toBe(layersFilled);
    expect(fills(six.calls) - 2).toBe(12 * layersFilled);
  });

  it('a gold outline adds one stroke per silhouette layer', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    renderPiece(a.ctx, piece([motif()]), view);
    renderPiece(b.ctx, piece([motif({ outline: 'gold' })]), view);
    const strokes = (c: string[]) => c.filter((x) => x === 'stroke').length;
    expect(strokes(b.calls) - strokes(a.calls)).toBe(motifShape('rose').filter((l) => l.edge).length);
  });

  it('a flipped motif mirrors its local transform', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    renderPiece(a.ctx, piece([motif()]), view);
    renderPiece(b.ctx, piece([motif({ flip: true })]), view);
    const ta = a.transforms[1];
    const tb = b.transforms[1];
    expect(tb[0]).toBeCloseTo(-ta[0]);
    expect(tb[3]).toBeCloseTo(ta[3]);
  });

  it('a border draws one transform per tile, borders under motifs', () => {
    const { ctx, transforms } = fakeCtx();
    const border: BorderNode = { kind: 'border', id: 'b', patternId: 'dotPetal', band: [0.04, 0.1], color: 'gold' };
    renderPiece(ctx, piece([motif(), border]), view);
    const tiles = tilePlacements(plate, border.band, 1.0).length;
    // initial + tiles + reset + motif copy + reset + final reset
    expect(transforms.length).toBe(1 + tiles + 1 + 1 + 1 + 1);
    // the motif (local scale MOTIF_R * h * dpr = 60) is drawn after every tile
    expect(transforms[1 + tiles + 1][0]).toBeCloseTo(60);
  });

  it('a vine stroke draws its stem and one fill per leaf per copy', () => {
    const pts: Pt[] = Array.from({ length: 30 }, (_, i) => [0.3 + i * 0.012, 0.5, 1]);
    const vine: StrokeNode = { kind: 'stroke', id: 'v', tool: 'vine', points: pts, width: 0.009, color: 'green', sym: { fold: 4, mirror: false } };
    const { ctx, calls } = fakeCtx();
    renderPiece(ctx, piece([vine]), view);
    const leaves = vineLeaves(plate, pts, 0.009).length;
    expect(leaves).toBeGreaterThan(5);
    expect(calls.filter((c) => c === 'fill').length - 2).toBe(4 * leaves);
  });

  it('box lid renders motifs and borders without throwing', () => {
    const { ctx, calls } = fakeCtx();
    renderPiece(ctx, piece([motif({ sym: { fold: 2, mirror: true } }), { kind: 'border', id: 'b', patternId: 'scroll', band: [0.035, 0.1], color: 'white' }], 'boxLid'), view);
    expect(calls.filter((c) => c === 'fill').length).toBeGreaterThan(20);
  });
});
