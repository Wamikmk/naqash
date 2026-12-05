import { describe, expect, it } from 'vitest';
import type { MotifNode, Piece, SceneNode, StrokeNode } from '../../src/game/types';
import { makeMotif } from '../../src/engine/motifOps';
import { DETECTORS, detectAll } from '../../src/game/detectors';
import { NOTEBOOK, notebookPage } from '../../src/content/notebook';
import { describeRule, validateOrder } from '../../src/game/orders';
import { evaluateRule } from '../../src/game/grader';

function piece(nodes: SceneNode[], objectType: Piece['objectType'] = 'plate'): Piece {
  return { id: 'p', objectType, mouldGrade: 1, baseColor: 'vermilion', nodes, finish: { varnish: 1, polish: 1 }, createdAt: 0, updatedAt: 0 };
}
let k = 0;
const m = (motifId: string, o: Partial<Parameters<typeof makeMotif>[0]> = {}): MotifNode =>
  makeMotif({ id: `m${k++}`, motifId, x: 0.5, y: 0.3, fill: 'gold', ...o });
const ring = (fold: number) => ({ sym: { fold, mirror: false } });
const vineStroke: StrokeNode = { kind: 'stroke', id: 'v', tool: 'vine', points: [[0.3, 0.5, 1], [0.6, 0.5, 1]], width: 0.009, color: 'green' };

describe('notebook pages', () => {
  it('has one page per detector, same ids, in the same order', () => {
    expect(NOTEBOOK.map((p) => p.id)).toEqual(Object.keys(DETECTORS));
    for (const p of NOTEBOOK) expect(/^[a-z-]+$/.test(p.id)).toBe(true);
  });
  it('keeps Grandpa short and dash free', () => {
    for (const p of NOTEBOOK) {
      expect(p.page.split(/\s+/).length).toBeLessThanOrEqual(20);
      expect(p.hint.split(/\s+/).length).toBeLessThanOrEqual(20);
      for (const t of [p.page, p.hint, p.meaning, p.brief]) expect(t).not.toMatch(/[–—]| - /);
    }
  });
  it('names the pattern in an order brief, and orders may now ask for one', () => {
    expect(describeRule({ type: 'composition', id: 'gul-andar-gul' })).toBe('Gul-andar-gul: a flower inside a bigger flower');
    const o = { id: 'x', patron: 'P', city: 'srinagar', objectType: 'plate' as const, letter: 'Hello.', brief: [{ type: 'composition' as const, id: 'hazara' }] };
    expect(validateOrder(o)).toEqual([]);
    expect(notebookPage('nope')).toBeUndefined();
  });
});

describe('detectors', () => {
  it('chinar bagh: chinar leaves and a bird', () => {
    expect(DETECTORS['chinar-bagh'](piece([m('chinar', ring(6)), m('bulbul', { y: 0.5 })]))).toBe(true);
    expect(DETECTORS['chinar-bagh'](piece([m('chinar', ring(6)), m('kingfisher', { y: 0.5 })]))).toBe(true);
    expect(DETECTORS['chinar-bagh'](piece([m('chinar', ring(6))]))).toBe(false);
    expect(DETECTORS['chinar-bagh'](piece([m('rose'), m('bulbul')]))).toBe(false);
  });

  it('badam border: six or more almonds, all near the edge', () => {
    expect(DETECTORS['badam-border'](piece([m('badam', { y: 0.12, ...ring(8) })]))).toBe(true);
    expect(DETECTORS['badam-border'](piece([m('badam', { y: 0.12, ...ring(4) })]))).toBe(false); // only four
    expect(DETECTORS['badam-border'](piece([m('badam', { y: 0.3, ...ring(8) })]))).toBe(false); // a ring in the middle
    expect(DETECTORS['badam-border'](piece([m('badam', { y: 0.12, ...ring(8) }), m('badam', { y: 0.5 })]))).toBe(false); // one in the centre
    // On a long pen case lid: a row along each long edge.
    const row = [0.2, 0.35, 0.5].map((x) => m('badam', { x, y: 0.15, sym: { fold: 2, mirror: false } }));
    expect(DETECTORS['badam-border'](piece(row, 'kalamdan'))).toBe(true);
  });

  it('gul-andar-gul: a flower nested in a flower', () => {
    const outer = m('rose', { id: 'o', y: 0.5, scale: 2.4 });
    expect(DETECTORS['gul-andar-gul'](piece([outer, m('appleBlossom', { y: 0.5, scale: 1, parentId: 'o' })]))).toBe(true);
    expect(DETECTORS['gul-andar-gul'](piece([outer, m('bulbul', { y: 0.5, scale: 1, parentId: 'o' })]))).toBe(false);
    expect(DETECTORS['gul-andar-gul'](piece([outer, m('tulip', { y: 0.5, scale: 1 })]))).toBe(false); // on top, not nested
    const leaf = m('chinar', { id: 'l', y: 0.5, scale: 2.4 });
    expect(DETECTORS['gul-andar-gul'](piece([leaf, m('rose', { y: 0.5, scale: 1, parentId: 'l' })]))).toBe(false);
  });

  it('bulbul bagh: a bulbul with three flowers', () => {
    expect(DETECTORS['bulbul-bagh'](piece([m('bulbul', { y: 0.5 }), m('rose', { y: 0.2, ...ring(4) })]))).toBe(true);
    expect(DETECTORS['bulbul-bagh'](piece([m('bulbul', { y: 0.5 }), m('rose'), m('iris', { x: 0.3 })]))).toBe(false);
    expect(DETECTORS['bulbul-bagh'](piece([m('kingfisher', { y: 0.5 }), m('rose', { y: 0.2, ...ring(4) })]))).toBe(false);
  });

  it('gul-i-wilayat: three roses on a vine', () => {
    expect(DETECTORS['gul-i-wilayat'](piece([m('rose', ring(6)), m('vine', { y: 0.5 })]))).toBe(true);
    expect(DETECTORS['gul-i-wilayat'](piece([m('rose', ring(6)), vineStroke]))).toBe(true);
    expect(DETECTORS['gul-i-wilayat'](piece([m('rose', ring(6))]))).toBe(false);
    expect(DETECTORS['gul-i-wilayat'](piece([m('rose', { sym: { fold: 1, mirror: true }, x: 0.3 }), vineStroke]))).toBe(false); // two roses
  });

  it('hazara: twelve flowers of four kinds', () => {
    const four = ['rose', 'iris', 'tulip', 'appleBlossom'].map((id, i) => m(id, { y: 0.2 + 0.05 * i, ...ring(4) }));
    expect(DETECTORS.hazara(piece(four))).toBe(true); // 16 flowers, 4 kinds
    expect(DETECTORS.hazara(piece(four.slice(0, 3).map((n) => ({ ...n, sym: { fold: 6, mirror: false } }))))).toBe(false); // 3 kinds
    expect(DETECTORS.hazara(piece(four.map((n) => ({ ...n, sym: undefined }))))).toBe(false); // only 4 flowers
  });

  it('detectAll lists every pattern a piece shows, and grading reads the same detectors', () => {
    const outer = m('rose', { id: 'o2', y: 0.5, scale: 2.4 });
    const p = piece([m('chinar', ring(6)), m('bulbul', { x: 0.5, y: 0.75 }), outer, m('tulip', { y: 0.5, scale: 1, parentId: 'o2' })]);
    expect(detectAll(p)).toEqual(['chinar-bagh', 'gul-andar-gul']);
    expect(evaluateRule(p, { type: 'composition', id: 'gul-andar-gul' }).pass).toBe(true);
    expect(evaluateRule(p, { type: 'composition', id: 'hazara' }).pass).toBe(false);
  });
});
