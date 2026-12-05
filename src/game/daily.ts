// Daily commission (M9): "the window". One small letter a day from a neighbour or passer-by,
// chosen by the date alone, so every player sees the same letter on the same day and the result
// never depends on what a player has unlocked. A gift, not a debt (SPEC 3.4): it waits until the
// day changes, missing a day changes nothing, and there is no streak.
// The letter uses only the starting tools (plate or box lid; chinar, rose, vine; the six starting
// base coats), so every player can fill it.

import type { Order, Rule } from './orders';
import { hashString } from './feedback';

export const DAILY_PREFIX = 'daily-';
export const DAILY_CITY = 'window'; // not a map city: dailies add no standing anywhere on the road
export const DAILY_COINS = 8;

// Local calendar day, YYYY-MM-DD.
export function dayKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function isDailyId(id: string | undefined): boolean {
  return !!id && id.startsWith(DAILY_PREFIX) && /^\d{4}-\d{2}-\d{2}$/.test(id.slice(DAILY_PREFIX.length));
}

// Small deterministic random stream from a string seed (mulberry32).
export function rng(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length];

interface Visitor {
  who: string;
  letter: (thing: string) => string;
}

// Short, warm, read-aloud friendly lines (STORY.md 7). Each names what it would like in passing;
// the asks themselves come from the rules, so the card and the grader agree.
const VISITORS: readonly Visitor[] = [
  { who: 'The boatman from the ghat', letter: (t) => `I passed your window on my way to the boats. My wife would love ${t}. No hurry at all.` },
  { who: 'A girl with a school bag', letter: (t) => `I watch you paint every morning on my way to school. Could you make ${t}? I am saving my pocket money.` },
  { who: 'The baker next door', letter: (t) => `The bread is warm from the oven. I would like ${t} for my shop counter.` },
  { who: 'An old friend of Grandpa', letter: (t) => `Tell Mohiuddin his old friend stopped by. I would like ${t}, like the ones he made when we were young.` },
  { who: 'The postman', letter: (t) => `So many letters for this house now! Make me ${t}, and I will carry your parcels with extra care.` },
  { who: 'A visitor from the houseboats', letter: (t) => `I am only in Srinagar for a few days. May I take home ${t}?` },
  { who: 'The flower seller on the lake', letter: (t) => `My boat is full of flowers, but they fade. Paint me ${t}, and mine will never fade.` },
];

interface Wish {
  thing: string; // what the letter calls it
  objectType: 'plate' | 'boxLid';
  brief: Rule[];
  bonus?: Rule[];
}

const WISHES: readonly ((r: () => number) => Wish)[] = [
  (r) => {
    const n = pick(r, [4, 6, 8]);
    return { thing: 'a plate with chinar leaves', objectType: 'plate', brief: [{ type: 'hasMotif', motifId: 'chinar', min: n }, { type: 'contrast' }], bonus: [{ type: 'hasBorder' }] };
  },
  (r) => {
    const n = pick(r, [4, 6]);
    return { thing: 'a plate of roses', objectType: 'plate', brief: [{ type: 'hasMotif', motifId: 'rose', min: n }, { type: 'symmetry', minFold: 4 }], bonus: [{ type: 'contrast' }] };
  },
  (r) => {
    const base = pick(r, ['lampBlack', 'green', 'white'] as const);
    return { thing: 'a small box with a border', objectType: 'boxLid', brief: [{ type: 'baseColor', anyOf: [base] }, { type: 'hasBorder' }], bonus: [{ type: 'contrast' }] };
  },
  () => ({ thing: 'a box lid with a climbing vine', objectType: 'boxLid', brief: [{ type: 'hasMotif', motifId: 'vine', min: 2 }, { type: 'hasBorder' }], bonus: [{ type: 'coverage', min: 0.25, max: 0.7 }] }),
  (r) => {
    const base = pick(r, ['vermilion', 'lampBlack', 'green'] as const);
    return { thing: 'a plate with a strong ground and a few flowers', objectType: 'plate', brief: [{ type: 'baseColor', anyOf: [base] }, { type: 'hasMotif', motifId: 'rose', min: 2 }], bonus: [{ type: 'hasBorder' }, { type: 'contrast' }] };
  },
  () => ({ thing: 'a plate that turns like a wheel', objectType: 'plate', brief: [{ type: 'symmetry', minFold: 8 }, { type: 'coverage', min: 0.2, max: 0.7 }], bonus: [{ type: 'hasBorder' }] }),
];

export function dailyOrder(key: string = dayKey()): Order {
  const r = rng(`naqash-daily:${key}`);
  const visitor = pick(r, VISITORS);
  const wish = pick(r, WISHES)(r);
  return {
    id: `${DAILY_PREFIX}${key}`,
    patron: visitor.who,
    city: DAILY_CITY,
    objectType: wish.objectType,
    letter: visitor.letter(wish.thing),
    brief: wish.brief,
    bonus: wish.bonus,
    coins: DAILY_COINS,
  };
}

// The daily order for an id, if it is one (to grade a piece made on an earlier day).
export function dailyById(id: string | undefined): Order | undefined {
  return id && isDailyId(id) ? dailyOrder(id.slice(DAILY_PREFIX.length)) : undefined;
}
