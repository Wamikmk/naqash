import { describe, expect, it } from 'vitest';
import {
  GRADE_FLOOR,
  gradeLabel,
  gradeLine,
  lengthInside,
  LUMP_HP,
  mouldBox,
  MouldCoverage,
  mouldGrade,
  PoundModel,
  PRESS_AUTO,
  PRESS_PER_UNIT,
  PRESS_RADIUS,
  recordRun,
  SawModel,
  SMOOTH_PER_UNIT,
  SMOOTH_RADIUS,
  SoakModel,
  splitsNeeded,
  splittable,
  STAGE_ASPECT,
  STEPS,
  TearModel,
  TOTAL_BUDGET_MS,
  TUB,
  WEIGHTS,
} from '../../src/sakhtsazi/logic';
import { SURFACES } from '../../src/engine/surfaces';
import { defaultProfile, isProfileShape, migrate, SAVE_VERSION } from '../../src/save/schema';
import { drawMouldTexture, mouldRoughness, renderPiece } from '../../src/engine/render';
import { fakeCtx } from './fakeCtx';
import type { Piece } from '../../src/game/types';

const surfaces = Object.values(SURFACES);

describe('sakhtsazi steps', () => {
  it('has the seven craft steps in order', () => {
    expect(STEPS.map((s) => s.id)).toEqual(['tear', 'soak', 'pound', 'press', 'dry', 'saw', 'smooth']);
  });
  it('every step unlocks Next within its budget, and the budgets add up to 90 s or less', () => {
    expect(TOTAL_BUDGET_MS).toBeLessThanOrEqual(90_000);
    for (const s of STEPS) expect(s.min).toBeLessThanOrEqual(1);
  });
});

describe('tear', () => {
  it('measures the part of a swipe inside a scrap', () => {
    const r = { x: 0, y: 0, w: 1, h: 1 };
    expect(lengthInside(r, -1, 0.5, 2, 0.5)).toBeCloseTo(1);
    expect(lengthInside(r, 0.5, -1, 0.5, 0.25)).toBeCloseTo(0.25);
    expect(lengthInside(r, 2, 2, 3, 3)).toBe(0);
    expect(lengthInside(r, 0.2, 0.2, 0.2, 0.2)).toBe(0);
  });

  it('counts the splits a sheet needs', () => {
    expect(splitsNeeded(0.1, 0.1)).toBe(0);
    expect(splitsNeeded(0.3, 0.42)).toBe(7); // 1 + 2 + 4
  });

  it('tears a sheet a swipe crosses, but not its new halves in the same swipe', () => {
    const t = new TearModel('a');
    const before = t.scraps.length;
    t.startSwipe();
    const s0 = t.scraps[0];
    const y = s0.y + s0.h * 0.3;
    const torn = t.swipe(s0.x - 0.05, y, s0.x + s0.w + 0.05, y);
    expect(torn).toEqual([s0]);
    expect(t.scraps.length).toBe(before + 1);
    // Same swipe goes on over the halves: no further tear.
    expect(t.swipe(s0.x + s0.w + 0.05, y, s0.x - 0.05, y + 0.01)).toEqual([]);
  });

  it('ends when every scrap is small, after a handful of swipes', () => {
    const t = new TearModel('b');
    let swipes = 0;
    for (; !t.done && swipes < 40; swipes++) {
      t.startSwipe();
      // Alternate horizontal and vertical sweeps across the whole stage.
      if (swipes % 2 === 0) {
        const y = 0.2 + ((swipes * 0.137) % 0.6);
        t.swipe(0, y, STAGE_ASPECT, y);
      } else {
        const x = 0.05 + ((swipes * 0.211) % 1.15);
        t.swipe(x, 0, x, 1);
      }
    }
    expect(t.done).toBe(true);
    expect(t.progress).toBe(1);
    expect(t.scraps.every((s) => !splittable(s))).toBe(true);
    expect(swipes).toBeLessThan(30);
  });

  it('is deterministic for a seed', () => {
    const a = new TearModel('x');
    const b = new TearModel('x');
    expect(a.scraps).toEqual(b.scraps);
  });
});

describe('soak', () => {
  it('stirring outside the tub does nothing; circles inside fill three days', () => {
    const m = new SoakModel();
    m.stir(0, 0, 0.1, 0);
    expect(m.progress).toBe(0);
    let a = 0;
    let p: [number, number] = [TUB.cx + 0.2, TUB.cy];
    let moves = 0;
    while (!m.done && moves < 2000) {
      a += 0.1;
      const q: [number, number] = [TUB.cx + 0.2 * Math.cos(a), TUB.cy + 0.2 * Math.sin(a)];
      m.stir(p[0], p[1], q[0], q[1]);
      p = q;
      moves++;
    }
    expect(m.done).toBe(true);
    expect(m.days).toBe(3);
    expect(a / (2 * Math.PI)).toBeLessThan(5); // under five circles
    expect(m.angle).toBeGreaterThan(0); // counter clockwise in canvas space turns the water one way
  });
});

describe('pound', () => {
  it('places separate lumps inside the mortar, the same for a seed', () => {
    const a = new PoundModel('k');
    expect(a.lumps.length).toBe(8);
    expect(new PoundModel('k').lumps).toEqual(a.lumps);
    for (const l of a.lumps) for (const m of a.lumps) if (l !== m) expect(Math.hypot(l.x - m.x, l.y - m.y)).toBeGreaterThan(0.12);
  });

  it('a miss does nothing; each lump takes two hits', () => {
    const m = new PoundModel('k');
    expect(m.tap(0, 0)).toBeNull();
    expect(m.progress).toBe(0);
    for (const l of m.lumps) for (let i = 0; i < LUMP_HP; i++) expect(m.tap(l.x, l.y)).toBe(l);
    expect(m.done).toBe(true);
    // A dead lump takes no more hits.
    expect(m.tap(m.lumps[0].x, m.lumps[0].y)).toBeNull();
  });
});

describe('mould', () => {
  it('fits every object on the stage', () => {
    for (const s of surfaces) {
      const b = mouldBox(s);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(STAGE_ASPECT + 1e-9);
      expect(b.y).toBeGreaterThan(0.1);
      expect(b.y + b.h).toBeLessThan(1);
      expect(b.w / b.h).toBeCloseTo(s.aspect);
    }
  });

  it('press: back and forth swipes over the mould reach the auto threshold, with no gaps on fast swipes', () => {
    for (const s of surfaces) {
      const c = new MouldCoverage(s, PRESS_RADIUS, PRESS_PER_UNIT);
      const b = mouldBox(s);
      // One long fast swipe per row of the hand's width.
      for (let y = b.y + 0.04; y < b.y + b.h; y += PRESS_RADIUS * 1.2) c.stroke(b.x, y, b.x + b.w, y);
      expect(c.progress).toBeGreaterThanOrEqual(PRESS_AUTO);
    }
  });

  it('smooth needs several rubs over a spot', () => {
    const s = SURFACES.plate;
    const c = new MouldCoverage(s, SMOOTH_RADIUS, SMOOTH_PER_UNIT);
    const b = mouldBox(s);
    const y = b.y + b.h / 2;
    c.stroke(b.x, y, b.x + b.w, y);
    const cell = (g: typeof c.grid) => g.cells[Math.floor(g.rows / 2) * g.cols + Math.floor(g.cols / 2)];
    const once = cell(c.grid);
    expect(once).toBeGreaterThan(0.1);
    expect(once).toBeLessThan(0.6);
    for (let i = 0; i < 4; i++) c.stroke(b.x, y, b.x + b.w, y);
    expect(cell(c.grid)).toBe(1);
  });
});

describe('saw', () => {
  const s = SURFACES.boxLid;
  const b = mouldBox(s);
  const seamY = b.y + b.h / 2;

  it('a straight cut along the seam cuts it all and scores 1', () => {
    const m = new SawModel(s);
    m.cut(b.x - 0.02, seamY, b.x + b.w + 0.02, seamY);
    expect(m.progress).toBe(1);
    expect(m.score).toBe(1);
  });

  it('a wavy cut still cuts but scores lower', () => {
    const m = new SawModel(s);
    let prev: [number, number] = [b.x, seamY];
    for (let i = 1; i <= 60; i++) {
      const x = b.x + (b.w * i) / 60;
      const y = seamY + Math.sin(i * 0.9) * 0.08 * b.h;
      m.cut(prev[0], prev[1], x, y);
      prev = [x, y];
    }
    expect(m.progress).toBe(1);
    expect(m.score).toBeGreaterThan(0.2);
    expect(m.score).toBeLessThan(0.8);
  });

  it('far from the seam nothing is cut', () => {
    const m = new SawModel(s);
    m.cut(b.x, b.y + 0.02, b.x + b.w, b.y + 0.02);
    expect(m.progress).toBe(0);
  });
});

describe('grade', () => {
  it('weights add to 1; perfect is 1, nothing is the floor', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(mouldGrade({ pound: 1, press: 1, saw: 1, smooth: 1 })).toBe(1);
    expect(mouldGrade({ pound: 0, press: 0, saw: 0, smooth: 0 })).toBe(GRADE_FLOOR);
    expect(mouldGrade({ pound: 1, press: 0.6, saw: 0.5, smooth: 0.5 })).toBe(0.81); // 0.4 + 0.6 * 0.68
  });

  it('labels and one line of advice for the weakest step', () => {
    expect(gradeLabel(1)).toBe('Flawless');
    expect(gradeLabel(0.9)).toBe('Fine');
    expect(gradeLabel(0.75)).toBe('Good');
    expect(gradeLabel(0.5)).toBe('Rough');
    expect(gradeLine({ pound: 1, press: 1, saw: 0.3, smooth: 0.9 })).toMatch(/saw/);
    expect(gradeLine({ pound: 1, press: 1, saw: 1, smooth: 1 })).toMatch(/finest/);
  });

  it('records runs and keeps the best body', () => {
    const a = recordRun(undefined, 0.7);
    expect(a).toEqual({ runs: 1, best: 0.7 });
    expect(recordRun(a, 0.6)).toEqual({ runs: 2, best: 0.7 });
    expect(recordRun(a, 0.9)).toEqual({ runs: 2, best: 0.9 });
  });
});

describe('save v4', () => {
  it('migrates a v3 save without a Sakhtsazi record', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(4);
    const { sakhtsazi: _s, ...v3 } = { ...defaultProfile(), version: 3, coins: 7, draftId: 'p1' };
    const out = migrate(v3);
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.coins).toBe(7);
    expect(out.draftId).toBe('p1');
    expect(out.sakhtsazi).toBeUndefined();
  });

  it('accepts a good record and rejects a bad one', () => {
    expect(isProfileShape({ ...defaultProfile(), sakhtsazi: { runs: 2, best: 0.8 } })).toBe(true);
    expect(isProfileShape({ ...defaultProfile(), sakhtsazi: { runs: 'x' } } as never)).toBe(false);
  });
});

describe('mouldGrade under the paint', () => {
  const piece = (mouldGrade: number): Piece => ({
    id: 'p_body', objectType: 'plate', mouldGrade, baseColor: 'vermilion', nodes: [],
    finish: { varnish: 0, polish: 0 }, createdAt: 1, updatedAt: 1,
  });

  it('a smooth body draws no texture, so pieces made before M4 render as before', () => {
    expect(mouldRoughness(1)).toBe(0);
    expect(mouldRoughness(0.97)).toBe(0);
    const f = fakeCtx();
    drawMouldTexture(f.ctx, SURFACES.plate, piece(1), 200, 200);
    expect(f.calls).toEqual([]);
  });

  it('a rougher body shows more lumps, the same on every render', () => {
    expect(mouldRoughness(0.4)).toBe(1);
    expect(mouldRoughness(0.82)).toBeGreaterThan(0.45);
    expect(mouldRoughness(0.8)).toBeGreaterThan(0);
    const count = (g: number) => {
      const f = fakeCtx();
      drawMouldTexture(f.ctx, SURFACES.plate, piece(g), 200, 200);
      return f.calls;
    };
    expect(count(0.5).filter((c) => c === 'createRadialGradient').length).toBeGreaterThan(count(0.85).filter((c) => c === 'createRadialGradient').length);
    expect(count(0.6)).toEqual(count(0.6));
  });

  it('renderPiece draws the texture for a rough body', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    renderPiece(a.ctx, piece(1), { w: 200, h: 200, dpr: 1 });
    renderPiece(b.ctx, piece(0.5), { w: 200, h: 200, dpr: 1 });
    expect(b.calls.length).toBeGreaterThan(a.calls.length);
  });
});
