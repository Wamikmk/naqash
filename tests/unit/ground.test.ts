import { describe, expect, it } from 'vitest';
import { edgeDistance, groundPlan, GROUND_WIDTH, GroundSweep, sprigsFor } from '../../src/engine/ground';
import { SURFACES } from '../../src/engine/surfaces';
import { renderPiece, bodyColour } from '../../src/engine/render';
import { groundShape } from '../../src/motifs/ground';
import { coords } from '../../src/motifs/geom';
import { coverageOf, evaluateRule } from '../../src/game/grader';
import { makeMotif } from '../../src/engine/motifOps';
import { finalizeStroke, type Pt } from '../../src/engine/brush';
import { defaultProfile, migrate, SAVE_VERSION } from '../../src/save/schema';
import type { BorderNode, Piece, SceneNode, StrokeNode } from '../../src/game/types';
import { fakeCtx } from './fakeCtx';

const plate = SURFACES.plate;
const piece = (nodes: SceneNode[]): Piece => ({ id: 'g', objectType: 'plate', mouldGrade: 1, baseColor: 'green', nodes, finish: { varnish: 0, polish: 0 }, createdAt: 0, updatedAt: 0 });
const sweep = (id: string, points: Pt[], color = 'gold', sym?: StrokeNode['sym']): StrokeNode => ({ kind: 'stroke', id, tool: 'ground', points, width: GROUND_WIDTH, color, ...(sym ? { sym } : {}) });
const line: Pt[] = Array.from({ length: 30 }, (_, i) => [0.5, 0.5 - i * 0.013, 1]);

describe('ground work', () => {
  it('scatters the same sprigs every time, all on the paintable face, on every object', () => {
    for (const s of Object.values(SURFACES)) {
      const all = sprigsFor(s);
      expect(all.length).toBeGreaterThan(100);
      for (const g of all) expect(edgeDistance(s, g.u, g.v)).toBeGreaterThan(s.inset);
    }
    expect(sprigsFor(plate)[0]).toMatchObject({ kind: expect.any(String) });
  });

  it('shows only where the player swept, and symmetry carries the sweep round', () => {
    const one = groundPlan(plate, [sweep('a', line)]);
    const six = groundPlan(plate, [sweep('a', line, 'gold', { fold: 6, mirror: true })]);
    const all = sprigsFor(plate);
    expect(one.size).toBeGreaterThan(5);
    expect(six.size).toBeGreaterThan(one.size * 3);
    for (const i of one.keys()) {
      expect(Math.abs(all[i].u)).toBeLessThanOrEqual(GROUND_WIDTH / 2 + 1e-9);
      expect(six.has(i)).toBe(true);
    }
  });

  it('reaches the same sprigs fed point by point (while painting) as saved and reloaded', () => {
    const live = new GroundSweep(plate, { fold: 6, mirror: true });
    for (let k = 1; k <= line.length; k++) live.feed(line.slice(0, k));
    const saved = groundPlan(plate, [sweep('a', finalizeStroke(plate, line), 'gold', { fold: 6, mirror: true })]);
    expect([...saved.keys()].sort()).toEqual([...live.hit].sort());
  });

  it('a later sweep repaints, and borders keep their band clear', () => {
    const plan = groundPlan(plate, [sweep('a', line), sweep('b', line, 'white')]);
    expect(new Set(plan.values())).toEqual(new Set(['white']));
    const border: BorderNode = { kind: 'border', id: 'x', patternId: 'scroll', band: [0.008, 0.12], color: 'gold' };
    const all = sprigsFor(plate);
    const withBorder = groundPlan(plate, [sweep('a', line), border]);
    expect(withBorder.size).toBeLessThan(plan.size);
    for (const i of withBorder.keys()) expect(edgeDistance(plate, all[i].u, all[i].v)).toBeGreaterThan(0.12);
  });

  it('draws under the design, whatever order it was painted in', () => {
    const rose = makeMotif({ motifId: 'rose', x: 0.5, y: 0.3, fill: 'rosePink', scale: 1, outline: 'none' });
    const a = fakeCtx();
    const b = fakeCtx();
    const view = { w: 400, h: 400, dpr: 1 };
    renderPiece(a.ctx, piece([rose, sweep('a', line)]), view);
    renderPiece(b.ctx, piece([sweep('a', line), rose]), view);
    expect(a.calls).toEqual(b.calls);
    const plain = fakeCtx();
    renderPiece(plain.ctx, piece([rose]), view);
    expect(plain.calls.length).toBeLessThan(a.calls.length);
  });

  it('is not counted as crowding or as broken symmetry', () => {
    const rose = makeMotif({ motifId: 'rose', x: 0.5, y: 0.3, fill: 'rosePink', scale: 1, outline: 'none', sym: { fold: 6, mirror: true } });
    const bare = piece([rose]);
    const full = piece([rose, sweep('a', line), sweep('b', line)]);
    expect(coverageOf(full)).toBe(coverageOf(bare));
    expect(evaluateRule(full, { type: 'symmetry', minFold: 6 }).pass).toBe(true);
  });

  it('shapes stay near their own size, and the clear edge matches the base coat', () => {
    for (const k of ['scroll', 'curl', 'sprig'] as const) {
      const s = groundShape(k);
      for (const [x, y] of [...coords(s.stem), ...coords(s.leaves), ...coords(s.dots)]) expect(Math.hypot(x, y)).toBeLessThan(1.8);
    }
    expect(bodyColour('green', 400, 400, 140, 120)).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('save v7 is a plain step up from v6', () => {
    const p = migrate({ ...defaultProfile(0), version: 6, coins: 9 });
    expect(p.version).toBe(SAVE_VERSION);
    expect(p.coins).toBe(9);
  });
});
