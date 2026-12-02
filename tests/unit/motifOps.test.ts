// M2: stamp tool graph ops. Pure, so every behaviour of move / turn / nest / delete is checked
// without a browser.

import { describe, it, expect } from 'vitest';
import { addNode, drawOrder, type Doc } from '../../src/engine/graph';
import {
  descendants,
  findMotif,
  hitTest,
  imageOf,
  makeMotif,
  moveTree,
  MOTIF_R,
  nestTarget,
  placeInside,
  removeTree,
  setParent,
  settleNesting,
  transformTree,
  updateMotif,
  MAX_SCALE,
  MIN_SCALE,
} from '../../src/engine/motifOps';
import { SURFACES, toPhys } from '../../src/engine/surfaces';
import { symmetryMatrices } from '../../src/engine/symmetry';
import type { MotifNode, SceneNode } from '../../src/game/types';
import { migrate, migrations, SAVE_VERSION, defaultProfile } from '../../src/save/schema';

const plate = SURFACES.plate;
const lid = SURFACES.boxLid;
const doc = (...nodes: SceneNode[]): Doc => ({ baseColor: 'vermilion', nodes });
const m = (id: string, extra: Partial<Parameters<typeof makeMotif>[0]> = {}) =>
  makeMotif({ id, motifId: 'rose', x: 0.5, y: 0.5, fill: 'rosePink', ...extra });
const get = (d: Doc, id: string) => findMotif(d, id)!;

describe('makeMotif', () => {
  it('rounds, clamps scale, wraps rotation and stores symmetry only when it does something', () => {
    const n = makeMotif({ motifId: 'rose', x: 0.123456, y: 0.5, fill: 'gold', scale: 99, rot: 3 * Math.PI, sym: { fold: 1, mirror: false } });
    expect(n.x).toBe(0.1235);
    expect(n.scale).toBe(MAX_SCALE);
    expect(n.rot).toBeCloseTo(Math.PI, 3);
    expect(n.sym).toBeUndefined();
    expect(makeMotif({ motifId: 'rose', x: 0, y: 0, fill: 'g', scale: 0 }).scale).toBe(MIN_SCALE);
    expect(makeMotif({ motifId: 'rose', x: 0, y: 0, fill: 'g', sym: { fold: 6, mirror: true } }).sym).toEqual({ fold: 6, mirror: true });
  });
});

describe('move, turn, scale', () => {
  const d0 = doc(m('p', { scale: 2 }), m('c', { scale: 0.8, x: 0.55, parentId: 'p' }), m('other', { x: 0.2 }));

  it('moveTree carries children and leaves others alone; old doc untouched', () => {
    const d1 = moveTree(d0, plate, 'p', 0.1, -0.05);
    expect(get(d1, 'p').x).toBeCloseTo(0.6);
    expect(get(d1, 'p').y).toBeCloseTo(0.45);
    expect(get(d1, 'c').x).toBeCloseTo(0.65);
    expect(get(d1, 'other')).toBe(get(d0, 'other'));
    expect(get(d0, 'p').x).toBe(0.5);
  });

  it('moveTree works in physical units: on the wide lid a delta of 0.14 is 0.1 of the width', () => {
    const d = moveTree(doc(m('a')), lid, 'a', 0.14, 0);
    expect(get(d, 'a').x).toBeCloseTo(0.6);
  });

  it('moveTree keeps the centre on the paint face and returns the same doc for no change', () => {
    const d = moveTree(d0, plate, 'other', -5, 0);
    const [u, v] = toPhys(plate, get(d, 'other').x, get(d, 'other').y);
    expect(Math.hypot(u, v)).toBeCloseTo(0.5 - plate.inset, 3);
    expect(moveTree(d0, plate, 'p', 0, 0)).toBe(d0);
    expect(moveTree(d0, plate, 'missing', 0.1, 0)).toBe(d0);
  });

  it('transformTree scales and turns children about the parent centre', () => {
    const d1 = transformTree(d0, plate, 'p', 3, Math.PI / 2);
    expect(get(d1, 'p').scale).toBe(3);
    expect(get(d1, 'p').rot).toBeCloseTo(Math.PI / 2, 4);
    const c = get(d1, 'c');
    // child was 0.05 to the right; 1.5x and a quarter turn clockwise puts it 0.075 below
    expect(c.x).toBeCloseTo(0.5, 4);
    expect(c.y).toBeCloseTo(0.575, 4);
    expect(c.scale).toBeCloseTo(1.2, 4);
    expect(c.rot).toBeCloseTo(Math.PI / 2, 4);
    expect(transformTree(d0, plate, 'p', 2, 0)).toBe(d0);
  });
});

describe('nesting (gul-andar-gul)', () => {
  it('setParent nests, shares the parent symmetry and refuses cycles', () => {
    const d0 = doc(m('p', { scale: 2, sym: { fold: 6, mirror: true } }), m('c', { scale: 0.8 }), m('g', { scale: 0.3, parentId: 'c' }));
    const d1 = setParent(d0, 'c', 'p');
    expect(get(d1, 'c').parentId).toBe('p');
    expect(get(d1, 'c').sym).toEqual({ fold: 6, mirror: true });
    expect(get(d1, 'g').sym).toEqual({ fold: 6, mirror: true }); // grandchild too
    expect(setParent(d1, 'p', 'g')).toBe(d1); // p inside its own grandchild: refused
    expect(setParent(d1, 'p', 'p')).toBe(d1);
    expect([...descendants(d1, 'p')].sort()).toEqual(['c', 'g']);
    const d2 = setParent(d1, 'c', undefined);
    expect(get(d2, 'c').parentId).toBeUndefined();
  });

  it('children always draw after their parent, even when placed first', () => {
    const d = doc(m('c', { parentId: 'p' }), { kind: 'border', id: 'b', patternId: 'scroll', band: [0.04, 0.1], color: 'gold' }, m('p'));
    expect(drawOrder(d.nodes).map((n) => n.id)).toEqual(['b', 'p', 'c']);
    // a cycle from a corrupt save still draws every node once
    const bad = doc(m('a', { parentId: 'b' }), m('b', { parentId: 'a' }));
    expect(drawOrder(bad.nodes).map((n) => n.id).sort()).toEqual(['a', 'b']);
  });

  it('nestTarget picks the smallest clearly larger motif under the centre', () => {
    const d = doc(m('big', { scale: 3 }), m('mid', { scale: 1.5 }), m('small', { scale: 0.6 }), m('same', { scale: 1.4, x: 0.65 }));
    expect(nestTarget(d, plate, 'small')?.id).toBe('mid');
    expect(nestTarget(d, plate, 'same')?.id).toBe('big'); // its centre is outside mid, and mid is not clearly larger
    expect(nestTarget(d, plate, 'big')).toBeNull();
  });

  it('settleNesting: dropped onto a rotated copy of the parent, the visible copy stays put', () => {
    const p = m('p', { x: 0.5, y: 0.25, scale: 1.5, sym: { fold: 4, mirror: false } });
    const s = plate;
    // copy 1 of p is a quarter turn clockwise: centre at (0.75, 0.5)
    const c = m('c', { x: 0.75, y: 0.5, scale: 0.5, rot: 0.3 });
    const d = settleNesting(doc(p, c), s, 'c');
    const child = get(d, 'c');
    expect(child.parentId).toBe('p');
    expect(child.sym).toEqual({ fold: 4, mirror: false });
    // the child moved into the parent's own frame (above centre) ...
    expect(child.x).toBeCloseTo(0.5, 4);
    expect(child.y).toBeCloseTo(0.25, 4);
    // ... and one of its copies is exactly where it was dropped, turned the same way
    const images = symmetryMatrices(child.sym).map((mm) => imageOf(s, child, mm));
    const [du, dv] = toPhys(s, 0.75, 0.5);
    const hit = images.find((im) => Math.hypot(im.u - du, im.v - dv) < 1e-3)!;
    expect(hit).toBeDefined();
    expect(Math.cos(hit.rot - 0.3)).toBeCloseTo(1, 6);
  });

  it('settleNesting un-nests a child dragged out of its parent', () => {
    const d0 = doc(m('p', { scale: 2 }), m('c', { scale: 0.5, parentId: 'p', x: 0.9 }));
    const d1 = settleNesting(d0, plate, 'c');
    expect(get(d1, 'c').parentId).toBeUndefined();
  });

  it('placeInside adds a smaller motif at the parent centre, nested and sharing symmetry', () => {
    const d0 = doc(m('p', { scale: 2, rot: 0.5, sym: { fold: 8, mirror: false } }));
    const d1 = placeInside(d0, 'p', 'appleBlossom', 'white', 'none', 'n');
    const n = get(d1, 'n');
    expect(n).toMatchObject({ motifId: 'appleBlossom', x: 0.5, y: 0.5, parentId: 'p', scale: 0.9, rot: 0.5 });
    expect(n.sym).toEqual({ fold: 8, mirror: false });
  });
});

describe('mirror copies', () => {
  it('a mirror image reverses the turn and toggles flip', () => {
    const n = m('a', { x: 0.7, y: 0.4, rot: 0.4 });
    const [, mirror] = symmetryMatrices({ fold: 1, mirror: true });
    const im = imageOf(plate, n, mirror);
    expect(im.u).toBeCloseTo(-0.2);
    expect(im.v).toBeCloseTo(-0.1);
    expect(im.rot).toBeCloseTo(-0.4);
    expect(im.flip).toBe(true);
  });
});

describe('delete, update, hit test', () => {
  it('removeTree deletes the motif and its nested children only', () => {
    const d0 = doc(m('p'), m('c', { parentId: 'p' }), m('g', { parentId: 'c' }), m('x'));
    expect(removeTree(d0, 'p').nodes.map((n) => n.id)).toEqual(['x']);
    expect(removeTree(d0, 'missing')).toBe(d0);
  });

  it('updateMotif patches fields and is a no-op when nothing changes', () => {
    const d0 = doc(m('a'));
    expect(updateMotif(d0, 'a', { fill: 'rosePink' })).toBe(d0);
    const d1 = updateMotif(d0, 'a', { outline: 'gold', flip: true });
    expect(get(d1, 'a')).toMatchObject({ outline: 'gold', flip: true });
  });

  it('hitTest finds the topmost motif, nested children first, in any symmetry copy', () => {
    const d = addNode(doc(m('p', { scale: 2, y: 0.3, sym: { fold: 4, mirror: false } })), m('c', { scale: 0.6, y: 0.3, parentId: 'p', sym: { fold: 4, mirror: false } }));
    expect(hitTest(d, plate, 0.5, 0.3)).toEqual({ id: 'c', copy: 0 });
    expect(hitTest(d, plate, 0.5 + 1.5 * MOTIF_R, 0.3)).toEqual({ id: 'p', copy: 0 });
    // copy 2 of the parent (half turn) sits below the centre
    expect(hitTest(d, plate, 0.5, 0.7)).toEqual({ id: 'c', copy: 2 });
    expect(hitTest(d, plate, 0.1, 0.5)).toBeNull();
  });
});

describe('save v3 (M2)', () => {
  it('a v2 save upgrades unchanged (to the current version, 4 since M4)', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(3);
    const { sakhtsazi: _s, ...v2 } = { ...defaultProfile(), version: 2, coins: 7, draftId: 'p1' };
    const out = migrate(v2);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.coins).toBe(7);
    expect(out.draftId).toBe('p1');
    expect(migrations[2]({ a: 1 })).toEqual({ a: 1 });
  });

  it('M1 pieces (motifs without sym or flip) still render the same graph', () => {
    const old: MotifNode = { kind: 'motif', id: 'o', motifId: 'chinar', x: 0.5, y: 0.5, scale: 1, rot: 0, fill: 'gold', outline: 'none' };
    expect(hitTest(doc(old), plate, 0.5, 0.5)).toEqual({ id: 'o', copy: 0 });
  });
});
