import { describe, expect, it } from 'vitest';
import type { BorderNode, Piece, SceneNode, StrokeNode } from '../../src/game/types';
import { makeMotif } from '../../src/engine/motifOps';
import {
  availableOrders,
  describeRule,
  RULE_TYPES,
  validateOrder,
  type Order,
  type Rule,
} from '../../src/game/orders';
import {
  colourDistance,
  CONTRAST_DE,
  coverageOf,
  evaluateRule,
  gradePiece,
  motifTotal,
  visibleCopies,
} from '../../src/game/grader';
import { feedbackLine, LINES, lineKey } from '../../src/game/feedback';
import { applyOrderResult, orderReward } from '../../src/game/economy';
import { ORDERS } from '../../src/content/orders';
import { defaultProfile } from '../../src/save/schema';
import { surfaceFor } from '../../src/engine/surfaces';
import { PIGMENTS } from '../../src/content/pigments';

function piece(nodes: SceneNode[], over: Partial<Piece> = {}): Piece {
  return {
    id: 'p_test',
    objectType: 'plate',
    mouldGrade: 1,
    baseColor: 'vermilion',
    nodes,
    finish: { varnish: 1, polish: 1 },
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}
const motif = (motifId: string, o: Partial<Parameters<typeof makeMotif>[0]> = {}) =>
  makeMotif({ motifId, x: 0.5, y: 0.25, fill: 'gold', ...o });
const border = (band: [number, number] = [0.04, 0.1]): BorderNode => ({ kind: 'border', id: 'b1', patternId: 'leafChain', band, color: 'gold' });
const stroke = (tool: 'fine' | 'vine', pts: [number, number][], o: Partial<StrokeNode> = {}): StrokeNode => ({
  kind: 'stroke',
  id: 's' + Math.random(),
  tool,
  points: pts.map(([x, y]) => [x, y, 1]),
  width: 0.009,
  color: 'gold',
  ...o,
});
const ring6 = { fold: 6, mirror: false };
const order = (brief: Rule[], bonus?: Rule[], over: Partial<Order> = {}): Order => ({
  id: 't-order',
  patron: 'Test',
  city: 'srinagar',
  objectType: 'plate',
  letter: 'Please paint me something.',
  brief,
  bonus,
  ...over,
});

describe('rule: baseColor', () => {
  it('passes when the base is one of the allowed pigments', () => {
    expect(evaluateRule(piece([]), { type: 'baseColor', anyOf: ['vermilion', 'green'] }).pass).toBe(true);
    const r = evaluateRule(piece([], { baseColor: 'white' }), { type: 'baseColor', anyOf: ['vermilion'] });
    expect(r.pass).toBe(false);
    expect(r.score).toBe(0);
  });
});

describe('rule: hasMotif', () => {
  it('counts visible symmetry copies', () => {
    const p = piece([motif('chinar', { sym: ring6 })]);
    expect(motifTotal(p, 'chinar')).toBe(6);
    expect(evaluateRule(p, { type: 'hasMotif', motifId: 'chinar', min: 6 }).pass).toBe(true);
  });
  it('counts copies that land on the centre only once', () => {
    const p = piece([motif('rose', { x: 0.5, y: 0.5, sym: { fold: 12, mirror: true } })]);
    expect(visibleCopies(surfaceFor('plate'), p.nodes[0] as never)).toHaveLength(1);
    expect(motifTotal(p, 'rose')).toBe(1);
  });
  it('mirror doubles copies off the axis', () => {
    expect(motifTotal(piece([motif('rose', { x: 0.3, y: 0.4, sym: { fold: 1, mirror: true } })]), 'rose')).toBe(2);
  });
  it('gives partial score below min', () => {
    const r = evaluateRule(piece([motif('chinar'), motif('chinar', { x: 0.3 })]), { type: 'hasMotif', motifId: 'chinar', min: 4 });
    expect(r.pass).toBe(false);
    expect(r.score).toBeCloseTo(0.5);
    expect(r.detail).toBe('2 of 4');
  });
  it('counts vine-brush stems as vines', () => {
    const p = piece([stroke('vine', [[0.3, 0.3], [0.4, 0.35]], { sym: { fold: 4, mirror: false } })]);
    expect(motifTotal(p, 'vine')).toBe(4);
    expect(motifTotal(p, 'rose')).toBe(0);
  });
  it('ignores other motifs', () => {
    expect(evaluateRule(piece([motif('rose', { sym: ring6 })]), { type: 'hasMotif', motifId: 'chinar', min: 1 }).pass).toBe(false);
  });
});

describe('rule: hasBorder', () => {
  it('needs one border node', () => {
    expect(evaluateRule(piece([motif('rose')]), { type: 'hasBorder' }).pass).toBe(false);
    expect(evaluateRule(piece([border()]), { type: 'hasBorder' }).pass).toBe(true);
  });
});

describe('rule: symmetry', () => {
  const rule: Rule = { type: 'symmetry', minFold: 6 };
  it('passes when most of the design turns enough times', () => {
    expect(evaluateRule(piece([motif('rose', { sym: ring6 }), motif('chinar', { sym: { fold: 12, mirror: true } })]), rule).pass).toBe(true);
  });
  it('fails on too few folds and scores the share', () => {
    const r = evaluateRule(piece([motif('rose', { sym: ring6 }), motif('rose', { sym: { fold: 4, mirror: true } }), motif('rose')]), rule);
    expect(r.pass).toBe(false);
    expect(r.score).toBeCloseTo(1 / 3 / 0.6);
  });
  it('ignores borders and fails an empty design', () => {
    expect(evaluateRule(piece([border()]), rule).pass).toBe(false);
    expect(evaluateRule(piece([border(), motif('rose', { sym: ring6 })]), rule).pass).toBe(true);
  });
  it('reads fold from strokes too', () => {
    expect(evaluateRule(piece([stroke('fine', [[0.4, 0.3], [0.45, 0.3]], { sym: { fold: 8, mirror: true } })]), rule).pass).toBe(true);
  });
});

describe('rule: composition', () => {
  const rule: Rule = { type: 'composition', id: 'gul-andar-gul' };
  it('asks the detector', () => {
    const nested = (p: Piece) => p.nodes.some((n) => n.kind === 'motif' && !!n.parentId);
    const outer = motif('rose', { id: 'm1', scale: 2 });
    const inner = motif('rose', { id: 'm2', scale: 0.8, parentId: 'm1' });
    expect(evaluateRule(piece([outer, inner]), rule, { 'gul-andar-gul': nested }).pass).toBe(true);
    expect(evaluateRule(piece([outer]), rule, { 'gul-andar-gul': nested }).pass).toBe(false);
  });
  it('fails safely when no detector exists yet', () => {
    const r = evaluateRule(piece([]), rule, {});
    expect(r.pass).toBe(false);
    expect(r.detail).toMatch(/notebook/);
  });
});

describe('rule: coverage', () => {
  it('is 0 for a bare piece and grows with paint', () => {
    expect(coverageOf(piece([]))).toBe(0);
    const one = coverageOf(piece([motif('rose')]));
    const six = coverageOf(piece([motif('rose', { sym: ring6 })]));
    expect(one).toBeGreaterThan(0);
    expect(six).toBeGreaterThan(one * 4);
  });
  it('a big motif disc covers about its area', () => {
    // radius 0.1 * 3 * 0.7 = 0.21 on a plate face of radius 0.465: area ratio about 0.20
    const c = coverageOf(piece([motif('rose', { x: 0.5, y: 0.5, scale: 3 })]));
    expect(c).toBeGreaterThan(0.17);
    expect(c).toBeLessThan(0.25);
  });
  it('a border covers its ring', () => {
    // ring from r 0.40 to 0.46 of face radius 0.465: (0.46^2 - 0.40^2) / 0.465^2 about 0.24
    const c = coverageOf(piece([border([0.04, 0.1])]));
    expect(c).toBeGreaterThan(0.2);
    expect(c).toBeLessThan(0.32);
  });
  it('works on a box lid and with vine strokes', () => {
    const p = piece([stroke('vine', [[0.2, 0.5], [0.8, 0.5]])], { objectType: 'boxLid' });
    const c = coverageOf(p);
    // stem 0.84 long, leaf reach about 0.024 each side, face area about 1.26: about 3%
    expect(c).toBeGreaterThan(0.02);
    expect(c).toBeLessThan(0.06);
  });
  it('passes inside the range, scores by distance outside', () => {
    const p = piece([motif('rose', { x: 0.5, y: 0.5, scale: 3 })]);
    expect(evaluateRule(p, { type: 'coverage', min: 0.1, max: 0.4 }).pass).toBe(true);
    const r = evaluateRule(p, { type: 'coverage', min: 0.5, max: 0.8 });
    expect(r.pass).toBe(false);
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(1);
  });
  it('is deterministic', () => {
    const p = piece([motif('rose', { sym: ring6 }), border()]);
    expect(coverageOf(p)).toBe(coverageOf(p));
  });
});

describe('rule: contrast', () => {
  it('pigment distances: clashing pairs under the threshold, the rest above', () => {
    expect(colourDistance('ochre', 'gold')).toBeLessThan(CONTRAST_DE);
    expect(colourDistance('white', 'silver')).toBeLessThan(CONTRAST_DE);
    expect(colourDistance('vermilion', 'vermilion')).toBe(0);
    const low = new Set(['ochre|gold', 'gold|ochre', 'white|silver', 'silver|white']);
    for (const a of PIGMENTS) for (const b of PIGMENTS)
      if (a.id !== b.id && !low.has(`${a.id}|${b.id}`)) expect(colourDistance(a.id, b.id)).toBeGreaterThanOrEqual(CONTRAST_DE + 10);
  });
  it('passes when most visible motifs stand out', () => {
    expect(evaluateRule(piece([motif('rose', { fill: 'gold', sym: ring6 })]), { type: 'contrast' }).pass).toBe(true);
    const r = evaluateRule(piece([motif('rose', { fill: 'vermilion', sym: ring6 }), motif('rose', { fill: 'gold' })]), { type: 'contrast' });
    expect(r.pass).toBe(false);
    expect(r.detail).toBe('1 of 7 stand out');
  });
  it('fails with no motifs', () => {
    expect(evaluateRule(piece([]), { type: 'contrast' }).pass).toBe(false);
  });
});

describe('every rule type is covered', () => {
  it('describeRule returns text for each type', () => {
    const samples: Rule[] = [
      { type: 'baseColor', anyOf: ['vermilion'] },
      { type: 'hasMotif', motifId: 'chinar', min: 3 },
      { type: 'hasBorder' },
      { type: 'symmetry', minFold: 6 },
      { type: 'composition', id: 'hazara' },
      { type: 'coverage', min: 0.3, max: 0.6 },
      { type: 'contrast' },
      { type: 'restore', id: 'tea-plate', min: 0.6 },
    ];
    expect(samples.map((r) => r.type).sort()).toEqual([...RULE_TYPES].sort());
    for (const r of samples) expect(describeRule(r).length).toBeGreaterThan(5);
    expect(describeRule(samples[1])).toBe('At least 3 chinar leaves');
    expect(describeRule({ type: 'hasMotif', motifId: 'rose', min: 6 })).toBe('At least 6 roses');
  });
});

describe('stars', () => {
  const good = piece([motif('chinar', { sym: ring6 }), border()]);
  const o = order([{ type: 'hasMotif', motifId: 'chinar', min: 6 }, { type: 'contrast' }, { type: 'baseColor', anyOf: ['vermilion'] }], [{ type: 'hasBorder' }]);

  it('a finished piece earns at least one star', () => {
    expect(gradePiece(piece([]), o, 'shagird').stars).toBe(1);
    expect(gradePiece(piece([]), o, 'ustad').stars).toBe(1);
  });
  it('brief + bonus gives 3 in both modes when the craft is clean', () => {
    expect(gradePiece(good, o, 'shagird').stars).toBe(3);
    expect(gradePiece(good, o, 'ustad').stars).toBe(3);
  });
  it('Shagird: two thirds of the brief is 2 stars, Ustad needs all of it', () => {
    const wrongBase = { ...good, baseColor: 'green' };
    expect(gradePiece(wrongBase, o, 'shagird').stars).toBe(2);
    expect(gradePiece(wrongBase, o, 'ustad').stars).toBe(1);
  });
  it('missing bonus caps at 2', () => {
    const noBorder = piece([motif('chinar', { sym: ring6 })]);
    expect(gradePiece(noBorder, o, 'shagird').stars).toBe(2);
    expect(gradePiece(noBorder, o, 'ustad').stars).toBe(2);
  });
  it('Ustad 3 stars needs full varnish, full polish and a Fine body; Shagird does not', () => {
    for (const over of [{ finish: { varnish: 0.8, polish: 1 } }, { finish: { varnish: 1, polish: 0.6 } }, { mouldGrade: 0.8 }]) {
      const p = { ...good, ...over };
      expect(gradePiece(p, o, 'ustad').stars).toBe(2);
      expect(gradePiece(p, o, 'shagird').stars).toBe(3);
    }
  });
  it('an order without a bonus gives 3 for the brief (and clean craft in Ustad)', () => {
    const o2 = order([{ type: 'hasBorder' }]);
    expect(gradePiece(piece([border()]), o2, 'shagird').stars).toBe(3);
    expect(gradePiece(piece([border()], { mouldGrade: 0.5 }), o2, 'ustad').stars).toBe(2);
  });
  it('the wrong object is 1 star', () => {
    const g = gradePiece({ ...good, objectType: 'boxLid' }, o, 'shagird');
    expect(g.objectOk).toBe(false);
    expect(g.stars).toBe(1);
  });
  it('a one-rule brief in Shagird still needs that rule for 2 stars', () => {
    const o1 = order([{ type: 'hasBorder' }], [{ type: 'contrast' }]);
    expect(gradePiece(piece([]), o1, 'shagird').stars).toBe(1);
    expect(gradePiece(piece([border()]), o1, 'shagird').stars).toBe(2);
  });
});

describe('feedback lines', () => {
  const o = order([{ type: 'hasMotif', motifId: 'chinar', min: 6 }, { type: 'contrast' }], [{ type: 'hasBorder' }]);
  it('names the first missing brief rule, else bonus, else craft, else praise', () => {
    expect(lineKey(gradePiece(piece([]), o, 'ustad'))).toBe('miss:hasMotif');
    expect(lineKey(gradePiece(piece([motif('chinar', { sym: ring6 })]), o, 'ustad'))).toBe('bonus');
    expect(lineKey(gradePiece(piece([motif('chinar', { sym: ring6 }), border()], { mouldGrade: 0.5 }), o, 'ustad'))).toBe('craft');
    expect(lineKey(gradePiece(piece([motif('chinar', { sym: ring6 }), border()]), o, 'ustad'))).toBe('perfect');
    expect(lineKey(gradePiece(piece([], { objectType: 'boxLid' }), o, 'ustad'))).toBe('wrongObject');
  });
  it('is stable for a piece', () => {
    const g = gradePiece(piece([]), o, 'shagird');
    expect(feedbackLine(g, 'shagird', 'abc')).toBe(feedbackLine(g, 'shagird', 'abc'));
  });
  it('every key has lines for both modes; Shagird lines are 20 words or less; no dashes', () => {
    const keys = ['perfect', 'bonus', 'craft', 'wrongObject', ...RULE_TYPES.map((t) => `miss:${t}`)];
    expect(Object.keys(LINES).sort()).toEqual(keys.sort());
    for (const k of keys) {
      const b = LINES[k as keyof typeof LINES];
      expect(b.shagird.length).toBeGreaterThan(0);
      expect(b.ustad.length).toBeGreaterThan(0);
      for (const l of b.shagird) expect(l.split(/\s+/).length).toBeLessThanOrEqual(20);
      for (const l of [...b.shagird, ...b.ustad]) expect(l).not.toMatch(/[–—]/);
    }
  });
});

describe('rewards', () => {
  const o = order([{ type: 'hasBorder' }], undefined, { city: 'srinagar', coins: 12 });
  it('coins scale with stars', () => {
    expect(orderReward(o, 1, undefined).coins).toBe(6);
    expect(orderReward(o, 2, undefined).coins).toBe(9);
    expect(orderReward(o, 3, undefined).coins).toBe(12);
    expect(orderReward({ ...o, coins: undefined }, 3, undefined).coins).toBe(10);
  });
  it('reputation only for improvement, never lost', () => {
    let p = defaultProfile(0);
    let r = applyOrderResult(p, o, 2);
    p = r.profile;
    expect(r.reward.reputation).toBe(2);
    expect(p.reputation.srinagar).toBe(2);
    expect(p.bestStars['t-order']).toBe(2);
    r = applyOrderResult(p, o, 1);
    p = r.profile;
    expect(r.reward.reputation).toBe(0);
    expect(p.bestStars['t-order']).toBe(2);
    expect(p.reputation.srinagar).toBe(2);
    r = applyOrderResult(p, o, 3);
    p = r.profile;
    expect(r.reward).toEqual({ coins: 12, reputation: 1, newBest: true });
    expect(p.reputation.srinagar).toBe(3);
    expect(p.coins).toBe(9 + 6 + 12);
  });
  it('adds a city key that did not exist', () => {
    const r = applyOrderResult(defaultProfile(0), { ...o, city: 'hamadan' }, 1);
    expect(r.profile.reputation.hamadan).toBe(1);
  });
});

describe('order content', () => {
  it('every authored order is valid and ids are unique', () => {
    for (const o of ORDERS) expect(validateOrder(o)).toEqual([]);
    expect(new Set(ORDERS.map((o) => o.id)).size).toBe(ORDERS.length);
    for (const o of ORDERS) if (o.after) expect(ORDERS.some((x) => x.id === o.after)).toBe(true);
  });
  it('a perfect piece can earn 3 stars on every order (the brief is satisfiable)', () => {
    // Not a proof, but a smoke check per letter: each brief is met by a simple hand-built piece.
    const tea = piece([motif('chinar', { fill: 'gold', sym: ring6 }), border()]);
    expect(gradePiece(tea, ORDERS[0], 'ustad').stars).toBe(3);
    const box = piece([motif('rose', { x: 0.5, y: 0.5, scale: 3.2, fill: 'gold' }), motif('chinar', { x: 0.25, y: 0.5, scale: 2, fill: 'gold', sym: { fold: 1, mirror: true } }), border()], { objectType: 'boxLid', baseColor: 'green' });
    expect(gradePiece(box, ORDERS[1], 'ustad').brief.every((r) => r.pass)).toBe(true);
    const roses = piece([motif('rose', { y: 0.25, scale: 1.5, fill: 'white', sym: ring6 }), motif('rose', { y: 0.5, x: 0.5, scale: 1.5, fill: 'white', sym: ring6 }), border()]);
    expect(gradePiece(roses, ORDERS[2], 'ustad').brief.every((r) => r.pass)).toBe(true);
  });
  it('validator catches bad content', () => {
    const bad = order(
      [
        { type: 'hasMotif', motifId: 'dragon', min: 0 },
        { type: 'baseColor', anyOf: ['gold', 'plaid'] },
        { type: 'composition', id: 'hazara' },
        { type: 'coverage', min: 0.7, max: 0.3 },
      ],
      [{ type: 'symmetry', minFold: 4 }],
      { id: 'Bad Id', objectType: 'boxLid' },
    );
    const errs = validateOrder(bad, {});
    expect(errs.length).toBe(8);
    expect(validateOrder(order([{ type: 'hasBorder' }], undefined, { objectType: 'samovar' as never })).join()).toMatch(/not paintable/);
  });
});

describe('order board', () => {
  it('shows letters of reached cities in arc order, unfinished first', () => {
    let p = defaultProfile(0);
    expect(availableOrders(p, ORDERS).map((o) => o.id)).toEqual(['sri-tea-plate']);
    p = { ...p, bestStars: { 'sri-tea-plate': 3 } };
    expect(availableOrders(p, ORDERS).map((o) => o.id)).toEqual(['sri-teacher-box', 'sri-tea-plate']);
    p = { ...p, bestStars: { 'sri-tea-plate': 3, 'sri-teacher-box': 1 } };
    expect(availableOrders(p, ORDERS).map((o) => o.id)).toEqual(['sri-wedding-plate', 'sri-teacher-box', 'sri-tea-plate']);
    const far = { ...ORDERS[0], id: 'ham-1', city: 'hamadan', after: undefined };
    expect(availableOrders(p, [far]).length).toBe(0);
  });
});
