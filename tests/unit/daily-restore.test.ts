import { describe, it, expect } from 'vitest';
import { dailyById, dailyOrder, dayKey, isDailyId } from '../../src/game/daily';
import { validateOrder } from '../../src/game/orders';
import { gradePiece } from '../../src/game/grader';
import { applyOrderResult } from '../../src/game/economy';
import { RESTORES } from '../../src/content/restores';
import { RESTORE_ORDERS, board, findOrder, newLetters, restoreFor } from '../../src/game/board';
import { restoreScore } from '../../src/game/restore';
import { defaultProfile } from '../../src/save/schema';
import { CITIES } from '../../src/content/cities';
import { galleryPiece } from '../../src/app/scenes/Gallery';
import type { MotifNode } from '../../src/game/types';

const finished = (p: ReturnType<typeof galleryPiece>) => ({ ...p, finish: { varnish: 1, polish: 1 } });

describe('daily letter at the window (M9)', () => {
  it('is the same letter all day and changes with the day', () => {
    const a = dailyOrder('2026-12-05');
    expect(dailyOrder('2026-12-05')).toEqual(a);
    const week = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].map((d) => dailyOrder(d).letter);
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it('uses the local calendar day', () => {
    expect(dayKey(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('is always a valid letter a new player can answer', () => {
    const fresh = defaultProfile(0);
    for (let i = 0; i < 60; i++) {
      const o = dailyOrder(dayKey(new Date(2026, 0, 1 + i)));
      expect(validateOrder(o)).toEqual([]);
      expect(fresh.unlocked.objects).toContain(o.objectType);
      for (const r of [...o.brief, ...(o.bonus ?? [])]) {
        if (r.type === 'hasMotif') expect(fresh.unlocked.motifs).toContain(r.motifId);
        if (r.type === 'baseColor') expect(r.anyOf.some((p) => fresh.unlocked.pigments.includes(p))).toBe(true);
      }
    }
  });

  it('is found again from its id on a later day, and gives coins but no standing', () => {
    const o = dailyOrder('2026-03-14');
    expect(isDailyId(o.id)).toBe(true);
    expect(dailyById(o.id)).toEqual(o);
    expect(findOrder(o.id)).toEqual(o);
    const { profile, reward } = applyOrderResult(defaultProfile(0), o, 3);
    expect(reward.coins).toBeGreaterThan(0);
    expect(reward.reputation).toBe(0);
    expect(profile.reputation).toEqual(defaultProfile(0).reputation);
  });

  it('counts as new until answered, then waits for tomorrow', () => {
    const now = new Date(2026, 4, 2);
    const p = defaultProfile(0);
    const before = newLetters(p, now);
    const done = { ...p, bestStars: { ...p.bestStars, [board(p, now).daily.id]: 2 as const } };
    expect(newLetters(done, now)).toBe(before - 1);
  });
});

describe("Grandpa's lost works (M9)", () => {
  it('has five, one per city, each a valid letter', () => {
    expect(RESTORES).toHaveLength(5);
    expect(RESTORES.map((r) => r.city)).toEqual(CITIES.map((c) => c.id));
    for (const o of RESTORE_ORDERS) expect(validateOrder(o)).toEqual([]);
    for (const r of RESTORES) expect(r.letter.split(/\s+/).length).toBeLessThanOrEqual(70);
  });

  it('opens with its city', () => {
    const p = defaultProfile(0);
    expect(board(p).restores.map((o) => o.id)).toEqual(['restore-tea-plate']);
    const ham = { ...p, unlocked: { ...p.unlocked, cities: ['srinagar', 'hamadan'] } };
    expect(board(ham).restores).toHaveLength(2);
  });

  it('scores the original as a perfect match and an empty piece as nothing', () => {
    for (const w of RESTORES) {
      const same = galleryPiece(w.objectType, w.baseColor, w.nodes);
      expect(restoreScore(same, w)).toBeCloseTo(1);
      expect(restoreScore(galleryPiece(w.objectType, w.baseColor, []), w)).toBe(0);
      const o = findOrder(`restore-${w.id}`)!;
      expect(restoreFor(o)).toBe(w);
      expect(gradePiece(finished(same), o, 'ustad').stars).toBe(3);
    }
  });

  it('forgives a small slip but not a motif in the wrong place', () => {
    const w = RESTORES[0];
    const nudge = (dx: number) => w.nodes.map((n) => (n.kind === 'motif' && n.motifId === 'rose' ? ({ ...n, x: n.x + dx } as MotifNode) : n));
    const slip = restoreScore(galleryPiece(w.objectType, w.baseColor, nudge(0.02)), w);
    const far = restoreScore(galleryPiece(w.objectType, w.baseColor, nudge(0.3)), w);
    expect(slip).toBeCloseTo(1);
    expect(far).toBeLessThan(slip);
  });

  it('extra motifs cost as much as missing ones', () => {
    const w = RESTORES[2];
    const extra = galleryPiece(w.objectType, w.baseColor, [...w.nodes, { ...(w.nodes[1] as MotifNode), id: 'x', y: 0.8 }]);
    expect(restoreScore(extra, w)).toBeLessThan(1);
  });

  it('a different object never matches', () => {
    const w = RESTORES[0];
    expect(restoreScore(galleryPiece('boxLid', w.baseColor, w.nodes), w)).toBe(0);
  });
});

describe('share card (M9)', () => {
  it('names the object, and for a letter who it was for and its stars', async () => {
    const { shareCard } = await import('../../src/game/shareText');
    const order = RESTORE_ORDERS[0];
    const piece = { ...galleryPiece(order.objectType, "vermilion", []), grade: { stars: 2 } } as never;
    const withOrder = shareCard(piece, order);
    expect(withOrder.title).toContain(order.patron);
    expect(withOrder.stars).toBe(2);
    const free = shareCard(piece);
    expect(free.title).not.toContain(' for ');
    expect(free.stars).toBeUndefined();
  });
});
