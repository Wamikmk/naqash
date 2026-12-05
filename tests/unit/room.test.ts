import { describe, it, expect } from 'vitest';
import { defaultProfile, type Profile } from '../../src/save/schema';
import { roomState } from '../../src/game/room';
import { NOTEBOOK } from '../../src/content/notebook';
import { DETECTORS } from '../../src/game/detectors';

const fresh = (): Profile => defaultProfile(0);
const withCities = (p: Profile, ...c: string[]): Profile => ({ ...p, unlocked: { ...p.unlocked, cities: [...p.unlocked.cities, ...c] } });

describe('the workshop room (M6)', () => {
  it('starts dusty, shut and cold', () => {
    const s = roomState(fresh());
    expect(s).toMatchObject({ window: 'shut', stove: false, sign: 'none', kangri: false, door: false, dust: 1 });
    expect(s.line).toMatch(/Dust/);
  });

  it('opens a window after the first piece and lights the stove after the second', () => {
    expect(roomState({ ...fresh(), finished: 1 }).window).toBe('one');
    expect(roomState({ ...fresh(), finished: 1 }).stove).toBe(false);
    expect(roomState({ ...fresh(), finished: 2 }).stove).toBe(true);
  });

  it('follows the journey: sign, kangri, painted sign, spring', () => {
    const base = { ...fresh(), finished: 8 };
    expect(roomState(withCities(base, 'hamadan')).sign).toBe('clean');
    expect(roomState(withCities(base, 'hamadan', 'samarkand')).kangri).toBe(true);
    expect(roomState(withCities(base, 'hamadan', 'samarkand', 'yarkand')).sign).toBe('painted');
    expect(roomState(withCities(base, 'hamadan', 'samarkand', 'yarkand', 'paris')).window).toBe('all');
  });

  it('opens the door only once the hazara page is found', () => {
    expect(roomState({ ...fresh(), codex: ['hazara'] }).door).toBe(true);
    expect(roomState({ ...fresh(), codex: ['hazara'] }).line).toMatch(/children/);
  });

  it('clears the dust as pieces are finished, never below zero', () => {
    expect(roomState({ ...fresh(), finished: 3 }).dust).toBeCloseTo(0.5);
    expect(roomState({ ...fresh(), finished: 40 }).dust).toBe(0);
  });
});

describe('notebook pages', () => {
  it('has one page per composition detector, same ids', () => {
    expect(NOTEBOOK.map((p) => p.id).sort()).toEqual(Object.keys(DETECTORS).sort());
  });
});
