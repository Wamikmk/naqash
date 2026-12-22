import { describe, it, expect, vi, afterEach } from 'vitest';
import { defaultProfile, migrate, SAVE_VERSION } from '../../src/save/schema';
import { pinchTransform } from '../../src/engine/pinch';
import { configure, haptic, play, _reset, bloomNote } from '../../src/audio/sfx';
import { bloomScale } from '../../src/engine/paintView';

describe('save v6 (M8)', () => {
  it('adds haptics, on by default, and keeps every other setting', () => {
    const v5 = { ...defaultProfile(0), version: 5, settings: { mode: 'ustad', sound: false, reducedMotion: true } };
    const p = migrate(v5);
    expect(p.version).toBe(SAVE_VERSION);
    expect(p.settings).toEqual({ mode: 'ustad', sound: false, reducedMotion: true, haptics: true });
  });

  it('keeps a haptics choice that is already there', () => {
    const v5 = { ...defaultProfile(0), version: 5, settings: { mode: 'shagird', sound: true, reducedMotion: false, haptics: false } };
    expect(migrate(v5).settings.haptics).toBe(false);
  });

  it('new players start with haptics on', () => {
    expect(defaultProfile(0).settings.haptics).toBe(true);
  });
});

describe('pinch and turn (M8)', () => {
  const start = { scale: 1, rot: 0.5 };
  it('scales by the change in finger distance', () => {
    expect(pinchTransform(start, [0.1, 0], [0.2, 0]).scale).toBeCloseTo(2);
    expect(pinchTransform(start, [0.1, 0], [0.05, 0]).scale).toBeCloseTo(0.5);
  });
  it('turns by the change in finger angle', () => {
    const t = pinchTransform(start, [0.1, 0], [0, 0.1]);
    expect(t.rot).toBeCloseTo(0.5 + Math.PI / 2);
    expect(t.scale).toBeCloseTo(1);
  });
  it('ignores fingers on top of each other', () => {
    expect(pinchTransform(start, [0, 0], [0.1, 0])).toEqual(start);
    expect(pinchTransform(start, [0.1, 0], [0, 0])).toEqual(start);
  });
});

describe('sound and haptics switches (M8)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    _reset();
  });

  it('makes no audio context while sound is off', () => {
    const AC = vi.fn();
    vi.stubGlobal('AudioContext', AC);
    configure({ sound: false, haptics: false });
    play('stamp');
    expect(AC).not.toHaveBeenCalled();
  });

  it('buzzes only when haptics are on', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    configure({ sound: false, haptics: false });
    haptic(10);
    expect(vibrate).not.toHaveBeenCalled();
    configure({ sound: false, haptics: true });
    haptic(10);
    expect(vibrate).toHaveBeenCalledWith(10);
  });
});

describe('bloom (a new motif opens copy after copy)', () => {
  it('starts closed, opens past full size once, and settles at exactly full size', () => {
    expect(bloomScale(0, 0)).toBeCloseTo(0);
    expect(bloomScale(20, 2)).toBeCloseTo(0); // a later copy has not started yet
    expect(bloomScale(5000, 11)).toBe(1);
    const seen = Array.from({ length: 40 }, (_, i) => bloomScale(i * 10, 0));
    expect(Math.max(...seen)).toBeGreaterThan(1);
    expect(Math.max(...seen)).toBeLessThan(1.15);
  });

  it('ground work never plays the same note twice in a row and stays on the scale', () => {
    let last = -1;
    for (let i = 0; i < 300; i++) {
      const n = bloomNote();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(5);
      expect(n).not.toBe(last);
      last = n;
    }
  });
});
