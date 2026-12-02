import { describe, it, expect } from 'vitest';
import { canvasTransform, copyCount, expandPoint, guideAngles, isValidSym, symmetryMatrices, applyMat } from '../../src/engine/symmetry';
import { contains, SURFACES } from '../../src/engine/surfaces';

const plate = SURFACES.plate;
const lid = SURFACES.boxLid;
const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe('symmetry group sizes', () => {
  it.each([
    [1, false, 1],
    [1, true, 2],
    [4, false, 4],
    [4, true, 8],
    [6, true, 12],
    [8, true, 16],
    [12, false, 12],
    [12, true, 24],
  ])('fold %i mirror %s gives %i copies', (fold, mirror, n) => {
    expect(copyCount({ fold, mirror })).toBe(n);
  });

  it('treats a missing symmetry as identity only', () => {
    expect(symmetryMatrices(undefined)).toEqual([[1, 0, 0, 1]]);
  });

  it('always puts the identity first, so copy 0 is the drawn stroke', () => {
    for (const fold of [4, 6, 8, 12]) expect(symmetryMatrices({ fold, mirror: true })[0]).toEqual([1, 0, 0, 1]);
  });
});

describe('symmetry maps points correctly', () => {
  it('mirror reflects across the vertical centre line', () => {
    const pts = expandPoint(plate, { fold: 1, mirror: true }, 0.3, 0.2);
    close(pts[1], [0.7, 0.2]);
  });

  it('4-fold rotates a point by quarter turns about the centre', () => {
    // (0.5, 0.2) is straight above centre; canvas y points down, so +90deg lands it on the right.
    const pts = expandPoint(plate, { fold: 4, mirror: false }, 0.5, 0.2);
    close(pts[0], [0.5, 0.2]);
    close(pts[1], [0.8, 0.5]);
    close(pts[2], [0.5, 0.8]);
    close(pts[3], [0.2, 0.5]);
  });

  it('every copy keeps its distance from the centre (rotations and mirrors are isometries)', () => {
    for (const fold of [4, 6, 8, 12]) {
      for (const [x, y] of expandPoint(plate, { fold, mirror: true }, 0.62, 0.31)) {
        expect(Math.hypot(x - 0.5, y - 0.5)).toBeCloseTo(Math.hypot(0.12, -0.19), 9);
      }
    }
  });

  it('every matrix has determinant +1 (rotation) or -1 (mirror), half each when mirrored', () => {
    const dets = symmetryMatrices({ fold: 6, mirror: true }).map((m) => Math.round(m[0] * m[3] - m[1] * m[2]));
    expect(dets.filter((d) => d === 1)).toHaveLength(6);
    expect(dets.filter((d) => d === -1)).toHaveLength(6);
  });

  it('the copies form a closed group: composing any two gives another member', () => {
    const ms = symmetryMatrices({ fold: 8, mirror: true });
    const key = (m: readonly number[]) => m.map((v) => v.toFixed(6)).join(',');
    const set = new Set(ms.map(key));
    for (const a of ms) for (const b of ms) {
      const c = [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]].map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      expect(set.has(key(c))).toBe(true);
    }
  });

  it('a point on the paintable plate stays on the plate under every copy', () => {
    for (const [x, y] of expandPoint(plate, { fold: 12, mirror: true }, 0.2, 0.45)) expect(contains(plate, x, y)).toBe(true);
  });

  it('box lid 180deg turn and mirror stay inside the lid', () => {
    expect(isValidSym(lid, { fold: 2, mirror: true })).toBe(true);
    const pts = expandPoint(lid, { fold: 2, mirror: true }, 0.1, 0.2);
    expect(pts).toHaveLength(4);
    for (const [x, y] of pts) expect(contains(lid, x, y)).toBe(true);
    close(pts[2], [0.9, 0.8]); // half turn
  });

  it('rejects folds that do not map the shape onto itself', () => {
    expect(isValidSym(lid, { fold: 4, mirror: false })).toBe(false); // a quarter turn breaks a rectangle
    expect(isValidSym(plate, { fold: 5, mirror: false })).toBe(false); // not offered in v1
    for (const fold of [1, 4, 6, 8, 12]) expect(isValidSym(plate, { fold, mirror: true })).toBe(true);
  });
});

describe('canvas transform matches the point maths', () => {
  it('maps pixel points the same way expandPoint maps surface points', () => {
    const w = 300;
    const h = 300;
    const ms = symmetryMatrices({ fold: 6, mirror: true });
    const pts = expandPoint(plate, { fold: 6, mirror: true }, 0.3, 0.25);
    ms.forEach((m, i) => {
      const [a, b, c, d, e, f] = canvasTransform(m, w, h, 2);
      const x = 0.3 * w;
      const y = 0.25 * h;
      close([(a * x + c * y + e) / 2, (b * x + d * y + f) / 2], [pts[i][0] * w, pts[i][1] * h]);
    });
  });

  it('also holds on the non-square box lid', () => {
    const h = 200;
    const w = h * lid.aspect;
    const ms = symmetryMatrices({ fold: 2, mirror: true });
    const pts = expandPoint(lid, { fold: 2, mirror: true }, 0.15, 0.3);
    ms.forEach((m, i) => {
      const [a, b, c, d, e, f] = canvasTransform(m, w, h, 1);
      close([a * 0.15 * w + c * 0.3 * h + e, b * 0.15 * w + d * 0.3 * h + f], [pts[i][0] * w, pts[i][1] * h]);
    });
  });

  it('applyMat is linear', () => {
    const m = symmetryMatrices({ fold: 8, mirror: false })[3];
    close(applyMat(m, 2, 4), applyMat(m, 1, 2).map((v) => v * 2));
  });
});

describe('guides', () => {
  it('shows nothing without symmetry, one line for a mirror, 2n rays for a mirrored n-fold', () => {
    expect(guideAngles({ fold: 1, mirror: false })).toEqual([]);
    expect(guideAngles({ fold: 1, mirror: true })).toHaveLength(2);
    expect(guideAngles({ fold: 6, mirror: true })).toHaveLength(12);
    expect(guideAngles({ fold: 6, mirror: false })).toHaveLength(6);
  });
});
