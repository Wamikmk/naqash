import { describe, it, expect } from 'vitest';
import { defaultProfile, type Profile } from '../../src/save/schema';
import { BREAK_AFTER_MS, TIPS, breakDue, dismissTip, factForReveal, markFactSeen, seenFacts, tipFor, tipsOff, type TipId } from '../../src/game/learning';
import { FACTS, nextFact } from '../../src/content/facts';

const fresh = (): Profile => defaultProfile(0);
const words = (s: string) => s.trim().split(/\s+/).length;

describe("Grandpa's first-session tips (M7)", () => {
  it('has a line for each moment in each mode, 20 words or fewer, no dashes', () => {
    for (const id of Object.keys(TIPS) as TipId[]) {
      for (const mode of ['shagird', 'ustad'] as const) {
        const line = TIPS[id][mode];
        expect(words(line)).toBeLessThanOrEqual(20);
        expect(line).not.toMatch(/[–—]| - /);
      }
    }
  });

  it('speaks in the player mode and stops once thanked', () => {
    const p = fresh();
    expect(tipFor(p, 'base')).toBe(TIPS.base.shagird);
    expect(tipFor({ ...p, settings: { ...p.settings, mode: 'ustad' } }, 'base')).toBe(TIPS.base.ustad);
    const after = dismissTip(p, 'base');
    expect(tipFor(after, 'base')).toBeNull();
    expect(tipFor(after, 'stamp')).not.toBeNull();
  });

  it('can be turned off all at once', () => {
    const off = tipsOff(fresh());
    for (const id of Object.keys(TIPS) as TipId[]) expect(tipFor(off, id)).toBeNull();
  });
});

describe('fact cards (M7)', () => {
  it('has 20 cards, unique ids, each with an https source', () => {
    expect(FACTS).toHaveLength(20);
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(20);
    for (const f of FACTS) {
      expect(f.source.url).toMatch(/^https:\/\//);
      expect(f.title.length).toBeGreaterThan(0);
      expect(f.text.length).toBeGreaterThan(20);
    }
  });

  it('shows each card once in order, then goes round again', () => {
    let p = fresh();
    const shown: string[] = [];
    for (let i = 0; i < FACTS.length; i++) {
      const f = factForReveal(p);
      shown.push(f.id);
      p = markFactSeen(p, f.id);
    }
    expect(shown).toEqual(FACTS.map((f) => f.id));
    expect(seenFacts(p)).toHaveLength(20);
    expect(FACTS.some((f) => f.id === factForReveal(p).id)).toBe(true);
    expect(nextFact([])).toBe(FACTS[0]);
  });

  it('marking a seen card again changes nothing', () => {
    const p = markFactSeen(fresh(), FACTS[0].id);
    expect(markFactSeen(p, FACTS[0].id)).toBe(p);
  });
});

describe('break nudge (SPEC 3.4)', () => {
  it('comes after 30 minutes for Shagird only, once a session', () => {
    expect(breakDue(BREAK_AFTER_MS - 1, 'shagird', false)).toBe(false);
    expect(breakDue(BREAK_AFTER_MS, 'shagird', false)).toBe(true);
    expect(breakDue(BREAK_AFTER_MS * 2, 'shagird', true)).toBe(false);
    expect(breakDue(BREAK_AFTER_MS * 2, 'ustad', false)).toBe(false);
  });
});
