// Every authored letter can be answered: for each one, a hand-built piece that earns 3 stars in
// Ustad mode (whole brief, whole bonus, clean craft). Catches a brief that asks the impossible.
import { describe, expect, it } from 'vitest';
import type { BorderNode, MotifNode, Piece, SceneNode, StrokeNode } from '../../src/game/types';
import { makeMotif } from '../../src/engine/motifOps';
import { ORDERS } from '../../src/content/orders';
import { availableOrders, describeRule, validateOrder } from '../../src/game/orders';
import { gradePiece } from '../../src/game/grader';
import { defaultProfile } from '../../src/save/schema';

let k = 0;
const m = (motifId: string, o: Partial<Parameters<typeof makeMotif>[0]> = {}): MotifNode =>
  makeMotif({ id: `m${k++}`, motifId, x: 0.5, y: 0.25, fill: 'gold', ...o });
const border = (band: [number, number] = [0.04, 0.1], color = 'gold'): BorderNode => ({ kind: 'border', id: `b${k++}`, patternId: 'leafChain', band, color });
const ring = (fold: number, mirror = false) => ({ sym: { fold, mirror } });
const vine: StrokeNode = { kind: 'stroke', id: 'v', tool: 'vine', points: [[0.3, 0.6, 1], [0.7, 0.6, 1]], width: 0.009, color: 'gold' };

function piece(objectType: Piece['objectType'], baseColor: string, nodes: SceneNode[]): Piece {
  return { id: 'p', objectType, mouldGrade: 1, baseColor, nodes, finish: { varnish: 1, polish: 1 }, createdAt: 0, updatedAt: 0 };
}

// A 3-star answer for each letter outside Srinagar (Srinagar's are in orders.test.ts).
const ANSWERS: Record<string, Piece> = {
  'ham-reza-kalamdan': piece('kalamdan', 'vermilion', [border([0.05, 0.11]), m('badam', { x: 0.3, y: 0.36, scale: 1.1, ...ring(2, true) })]),
  'ham-sina-kalamdan': piece('kalamdan', 'lampBlack', [border([0.05, 0.11]), m('rose', { x: 0.35, y: 0.5, scale: 1.6, ...ring(2, true) })]),
  'ham-reza-box': piece('boxLid', 'green', [
    ...[0.25, 0.5].map((x) => m('badam', { x, y: 0.14, scale: 0.9, ...ring(2, true) })),
  ]),
  'ham-reza-plate': piece('plate', 'vermilion', [
    m('chinar', { y: 0.35, scale: 0.9, ...ring(6) }),
    m('badam', { y: 0.13, scale: 0.7, ...ring(8) }),
  ]),
  'sam-dilnoza-plate': piece('plate', 'green', [border(), m('arabesque', { y: 0.28, scale: 1, ...ring(4, true) })]),
  'sam-dilnoza-bauble': piece('bauble', 'lampBlack', [m('appleBlossom', { fill: 'white', y: 0.25, scale: 0.9, ...ring(8, true) })]),
  'sam-dilnoza-box': (() => {
    const outer = m('rose', { id: 'outer', x: 0.5, y: 0.5, scale: 2.5 });
    return piece('boxLid', 'lampBlack', [border([0.035, 0.095]), outer, m('appleBlossom', { x: 0.5, y: 0.5, fill: 'white', scale: 1, parentId: 'outer' })]);
  })(),
  'sam-dilnoza-vase': piece('vaseBand', 'vermilion', [
    border([0.04, 0.1]),
    m('arabesque', { x: 0.3, y: 0.5, scale: 1.2, ...ring(1, true) }),
    m('rose', { x: 0.6, y: 0.5, scale: 1.1, fill: 'white', ...ring(2) }),
  ]),
  'yar-memet-plate': piece('plate', 'ultramarine', [border(), m('kingfisher', { y: 0.5, scale: 2, fill: 'gold' })]),
  'yar-memet-box': piece('boxLid', 'white', [
    border([0.035, 0.095]),
    m('bulbul', { x: 0.5, y: 0.5, scale: 1.6, fill: 'ochre' }),
    m('rose', { x: 0.25, y: 0.35, scale: 0.9, fill: 'vermilion', ...ring(2, true) }),
  ]),
  'yar-memet-vase': piece('vaseBand', 'white', [border([0.04, 0.12], 'ultramarine'), m('iris', { x: 0.25, y: 0.4, scale: 2, fill: 'ultramarine', ...ring(2, true) }), m('iris', { x: 0.5, y: 0.5, scale: 2.6, fill: 'ultramarine' })]),
  'yar-memet-plate-birds': piece('plate', 'white', [
    border(),
    m('bulbul', { x: 0.36, y: 0.55, scale: 1.4, fill: 'ochre' }),
    { ...m('kingfisher', { x: 0.64, y: 0.55, scale: 1.4, fill: 'ultramarine' }), flip: true },
    m('rose', { y: 0.2, scale: 0.8, fill: 'vermilion', ...ring(4) }),
  ]),
  'par-claire-box': piece('boxLid', 'lampBlack', [border([0.035, 0.095]), m('badam', { x: 0.3, y: 0.3, scale: 1, ...ring(2, true) })]),
  'par-claire-plate': piece('plate', 'lampBlack', [border(), m('rose', { y: 0.25, scale: 0.9, fill: 'white', ...ring(6) }), vine]),
  'par-claire-bauble': piece('bauble', 'vermilion', [border([0.03, 0.09]), m('chinar', { y: 0.3, scale: 1.1, ...ring(8, true) })]),
  'par-claire-vase': piece('vaseBand', 'lampBlack', [
    border([0.04, 0.12]),
    m('rose', { x: 0.5, y: 0.5, scale: 3, fill: 'white' }),
    m('tulip', { x: 0.3, y: 0.5, scale: 2.6, fill: 'vermilion', ...ring(1, true) }),
    m('appleBlossom', { x: 0.12, y: 0.35, scale: 1.8, fill: 'white', ...ring(2, true) }),
    m('rose', { x: 0.2, y: 0.72, scale: 1.4, fill: 'white', ...ring(2, true) }),
  ]),
};

const far = ORDERS.filter((o) => o.city !== 'srinagar');

describe('city letters (Hamadan, Samarkand, Yarkand, Paris)', () => {
  it('four letters for each city, chained into one arc per city', () => {
    for (const city of ['hamadan', 'samarkand', 'yarkand', 'paris']) {
      const arc = ORDERS.filter((o) => o.city === city);
      expect(arc).toHaveLength(4);
      expect(arc[0].after).toBeUndefined();
      for (let i = 1; i < arc.length; i++) expect(arc[i].after).toBe(arc[i - 1].id);
    }
  });

  it('pass content checks and the story rules', () => {
    for (const o of far) {
      expect(validateOrder(o)).toEqual([]);
      const sentences = o.letter.split(/(?<=[.?!])\s+/).length;
      expect(sentences, o.id).toBeGreaterThanOrEqual(2);
      expect(sentences, o.id).toBeLessThanOrEqual(4);
      expect(o.letter, o.id).not.toMatch(/[–—]| - /);
    }
  });

  it('each letter can be answered with 3 stars', () => {
    expect(Object.keys(ANSWERS).sort()).toEqual(far.map((o) => o.id).sort());
    for (const o of far) {
      const g = gradePiece(ANSWERS[o.id], o, 'ustad');
      const failed = [...g.brief, ...g.bonus].filter((r) => !r.pass).map((r) => `${r.label} (${r.detail ?? ''})`);
      expect(failed, o.id).toEqual([]);
      expect(g.stars, o.id).toBe(3);
    }
  });

  it('stay hidden until their city opens on the map', () => {
    const p = defaultProfile();
    expect(availableOrders(p, ORDERS).every((o) => o.city === 'srinagar')).toBe(true);
    const ham = { ...p, unlocked: { ...p.unlocked, cities: [...p.unlocked.cities, 'hamadan'] } };
    expect(availableOrders(ham, ORDERS).map((o) => o.id)).toContain('ham-reza-kalamdan');
    expect(availableOrders(ham, ORDERS).map((o) => o.id)).not.toContain('ham-sina-kalamdan');
  });

  it('brief lines read well', () => {
    expect(describeRule({ type: 'hasMotif', motifId: 'kingfisher', min: 1 })).toBe('A kingfisher');
    expect(describeRule({ type: 'hasMotif', motifId: 'arabesque', min: 1 })).toBe('An arabesque knot');
  });
});
