import { describe, it, expect } from 'vitest';
import {
  allGold,
  assistedLevel,
  CoverageGrid,
  glintPoints,
  goldSequence,
  motifCount,
  POLISH_MIN,
  POLISH_PER_UNIT,
  POLISH_RADIUS,
  renderFinished,
  setAllGold,
  settle,
  VARNISH_AUTO,
  VARNISH_MIN,
  VARNISH_RADIUS,
} from '../../src/engine/finish';
import { SURFACES, surfaceFor, contains } from '../../src/engine/surfaces';
import { History } from '../../src/engine/history';
import { docOf, type Doc } from '../../src/engine/graph';
import { SaveRepo, memoryKV } from '../../src/save/repo';
import type { MotifNode, Piece, StrokeNode } from '../../src/game/types';
import { fakeCtx } from './fakeCtx';
import { renderPiece } from '../../src/engine/render';

const motif = (id: string, extra: Partial<MotifNode> = {}): MotifNode => ({
  kind: 'motif',
  id,
  motifId: 'rose',
  x: 0.5,
  y: 0.5,
  scale: 1,
  rot: 0,
  fill: 'rosePink',
  outline: 'none',
  ...extra,
});

const stroke: StrokeNode = { kind: 'stroke', id: 's', tool: 'fine', points: [[0.3, 0.3, 1], [0.4, 0.4, 1]], width: 0.01, color: 'gold' };

const piece = (nodes: Piece['nodes'], finish = { varnish: 0, polish: 0 }, objectType: Piece['objectType'] = 'plate'): Piece => ({
  id: 'p_finish',
  objectType,
  mouldGrade: 1,
  baseColor: 'vermilion',
  nodes,
  finish,
  createdAt: 1,
  updatedAt: 1,
});

describe('gold outline pass', () => {
  const d: Doc = { baseColor: 'vermilion', nodes: [motif('a'), stroke, motif('b', { outline: 'gold' }), motif('c', { parentId: 'a', scale: 0.4 })] };

  it('gilds every motif and leaves strokes and borders alone', () => {
    const g = setAllGold(d, true);
    expect(g.nodes.filter((n) => n.kind === 'motif').every((n) => (n as MotifNode).outline === 'gold')).toBe(true);
    expect(g.nodes[1]).toBe(stroke);
    expect(g.nodes[2]).toBe(d.nodes[2]); // already gold: same object
    expect(allGold(g.nodes)).toBe(true);
    expect(allGold(d.nodes)).toBe(false);
  });

  it('is a no-op (same doc) when nothing changes, so undo gets no empty step', () => {
    const g = setAllGold(d, true);
    expect(setAllGold(g, true)).toBe(g);
    const h = new History<Doc>(g);
    expect(h.push(setAllGold(h.value, true))).toBe(false);
  });

  it('removes gold from every motif', () => {
    const off = setAllGold(setAllGold(d, true), false);
    expect(off.nodes.filter((n): n is MotifNode => n.kind === 'motif').map((n) => n.outline)).toEqual(['none', 'none', 'none']);
  });

  it('sequence follows draw order and skips motifs already gilded', () => {
    expect(goldSequence(d.nodes)).toEqual(['a', 'c']);
    expect(motifCount(d.nodes)).toBe(3);
    expect(allGold([stroke])).toBe(false); // no motifs: nothing to gild
  });
});

describe('coverage grid', () => {
  it('only counts cells on the paintable face', () => {
    const g = new CoverageGrid(SURFACES.plate, 40);
    // A disc of radius 0.5 - inset in a unit box covers about pi r^2 of the cells.
    const r = 0.5 - SURFACES.plate.inset;
    expect(g.insideCount / (40 * 40)).toBeCloseTo(Math.PI * r * r, 1);
    g.add(0.02, 0.02, 0.05, 1); // a corner, off the plate
    expect(g.coverage()).toBe(0);
  });

  it('sizes columns by aspect for wide objects', () => {
    expect(new CoverageGrid(SURFACES.boxLid, 20).cols).toBe(28);
    expect(new CoverageGrid(SURFACES.vaseBand, 20).cols).toBe(48);
  });

  it('caps each cell at 1 and grows monotonically', () => {
    const g = new CoverageGrid(SURFACES.plate);
    const a = (g.add(0.5, 0.5, 0.1, 0.4), g.coverage());
    const b = (g.add(0.5, 0.5, 0.1, 0.4), g.coverage());
    const c = (g.add(0.5, 0.5, 0.1, 5), g.coverage());
    const d = (g.add(0.5, 0.5, 0.1, 5), g.coverage());
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(d).toBe(c);
    expect(Math.max(...g.cells)).toBe(1);
  });

  it('a fast swipe leaves no gaps along its path', () => {
    const g = new CoverageGrid(SURFACES.plate, 24);
    g.addSegment(0.06, 0.5, 0.94, 0.5, VARNISH_RADIUS, 1e9); // one big jump across the plate
    const row = Math.floor(0.5 * g.rows);
    for (let c = 0; c < g.cols; c++) if (g.inside[row * g.cols + c]) expect(g.cells[row * g.cols + c]).toBe(1);
  });

  it('wiping the whole face by hand reaches the auto threshold', () => {
    const g = new CoverageGrid(SURFACES.boxLid);
    for (let y = 0.05; y <= 0.95; y += 0.08) g.addSegment(0.02, y, 0.98, y, VARNISH_RADIUS, 1e9);
    expect(g.coverage()).toBeGreaterThanOrEqual(VARNISH_AUTO);
  });

  it('polish needs repeated rubbing, not one pass', () => {
    const g = new CoverageGrid(SURFACES.plate, 24);
    const pass = () => g.addSegment(0.1, 0.5, 0.9, 0.5, POLISH_RADIUS, POLISH_PER_UNIT);
    pass();
    const row = Math.floor(0.5 * g.rows);
    const mid = g.cells[row * g.cols + Math.floor(g.cols / 2)];
    expect(mid).toBeGreaterThan(0.1);
    expect(mid).toBeLessThan(0.6);
    for (let i = 0; i < 4; i++) pass();
    expect(g.cells[row * g.cols + Math.floor(g.cols / 2)]).toBe(1);
  });

  it('fill completes every inside cell', () => {
    const g = new CoverageGrid(SURFACES.vaseBand);
    g.fill();
    expect(g.coverage()).toBe(1);
  });
});

describe('settle', () => {
  it('snaps to 1 past the auto threshold, else rounds to 2 decimals and clamps', () => {
    expect(settle(0.93, 0.9)).toBe(1);
    expect(settle(0.6789, 0.9)).toBe(0.68);
    expect(settle(-1, 0.9)).toBe(0);
  });
});

describe('finished look', () => {
  it('an unvarnished piece draws exactly like the plain painting', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    renderFinished(a.ctx, piece([motif('a')]), { w: 100, h: 100, dpr: 1 });
    renderPiece(b.ctx, piece([motif('a')]), { w: 100, h: 100, dpr: 1 });
    expect(a.calls).toEqual(b.calls);
  });

  it('varnish multiplies an amber film; gloss and glints are 2D only', () => {
    const p = piece([motif('a')], { varnish: 1, polish: 1 });
    const a = fakeCtx();
    renderFinished(a.ctx, p, { w: 100, h: 100, dpr: 1 });
    expect(a.calls).toContain('createLinearGradient');
    const b = fakeCtx();
    renderFinished(b.ctx, p, { w: 100, h: 100, dpr: 1 }, { gloss: false });
    expect(b.calls).not.toContain('createLinearGradient');
    expect(b.calls.filter((c) => c === 'fill').length).toBeLessThan(a.calls.filter((c) => c === 'fill').length);
  });

  it('glints are seeded by piece id and sit on the face', () => {
    const p = piece([]);
    const g1 = glintPoints(p, 6);
    expect(glintPoints(p, 6)).toEqual(g1);
    expect(glintPoints({ ...p, id: 'other' }, 6)).not.toEqual(g1);
    expect(g1).toHaveLength(6);
    for (const [x, y] of g1) expect(contains(surfaceFor('plate'), x, y)).toBe(true);
  });
});

describe('new surfaces (M3)', () => {
  it('bauble paints as a disc, vase band as a wide panel, kalamdan as a long lid', () => {
    expect(surfaceFor('bauble')).toMatchObject({ shape: 'circle', aspect: 1 });
    expect(surfaceFor('vaseBand')).toMatchObject({ shape: 'rect', folds: [1, 2] });
    expect(surfaceFor('vaseBand').aspect).toBeGreaterThan(2);
    expect(surfaceFor('kalamdan')).toBe(SURFACES.kalamdan);
    expect(surfaceFor('kalamdan')).toMatchObject({ shape: 'rect', folds: [1, 2], label: 'Pen case' });
    expect(surfaceFor('kalamdan').aspect).toBeGreaterThan(surfaceFor('vaseBand').aspect);
  });
});

describe('a finished piece saves and loads intact', () => {
  it('keeps gold outlines and finish values', async () => {
    const repo = new SaveRepo(memoryKV());
    const d = setAllGold(docOf(piece([motif('a'), stroke])), true);
    const p: Piece = piece([...d.nodes], { varnish: 1, polish: 0.74 }, 'vaseBand');
    await repo.savePiece(p);
    const back = await repo.loadPiece(p.id);
    expect(back?.finish).toEqual({ varnish: 1, polish: 0.74 });
    expect(back?.objectType).toBe('vaseBand');
    expect((back?.nodes[0] as MotifNode).outline).toBe('gold');
  });
});

describe('assisted finish ("Do it for me")', () => {
  it('moves on at the unlock level, keeps more if already rubbed, never counts as a full finish', () => {
    expect(assistedLevel(0, VARNISH_MIN)).toBe(VARNISH_MIN);
    expect(assistedLevel(0.2, POLISH_MIN)).toBe(POLISH_MIN);
    expect(assistedLevel(0.47, 0.4)).toBe(0.47);
    expect(assistedLevel(0.123, 0.1)).toBe(0.12);
    expect(assistedLevel(0, VARNISH_MIN)).toBeLessThan(1);
    expect(assistedLevel(2, 0.5)).toBe(1);
  });
});
