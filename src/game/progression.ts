// Progression (M6): Srinagar ladder, city opening and unlocks. Pure functions over the profile,
// so they are unit tested. Unlocks only ever grow: nothing here takes a tool away (SPEC 3.4).

import type { Profile } from '../save/schema';
import { CITIES, LADDER, cityById, type City, type Unlock } from '../content/cities';

function union<T>(a: readonly T[], b: readonly T[] | undefined): T[] {
  if (!b?.length) return a as T[];
  const out = [...a];
  for (const x of b) if (!out.includes(x)) out.push(x);
  return out;
}

export function grant(p: Profile, u: Unlock): Profile {
  const before = p.unlocked;
  const after = {
    motifs: union(before.motifs, u.motifs),
    pigments: union(before.pigments, u.pigments),
    objects: union(before.objects, u.objects),
    cities: before.cities,
  };
  const same =
    after.motifs.length === before.motifs.length &&
    after.pigments.length === before.pigments.length &&
    after.objects.length === before.objects.length;
  return same ? p : { ...p, unlocked: after };
}

export function finishedCount(p: Profile): number {
  return Math.max(p.finished ?? 0, p.shelf.length);
}

// Everything the player has earned so far: ladder rungs for finished pieces plus the unlock of
// every open city. Idempotent, so it is safe to run on boot, after a reveal and after a journey.
export function withEarnedUnlocks(p: Profile): Profile {
  let out = p;
  const n = finishedCount(p);
  for (const rung of LADDER) if (n >= rung.at) out = grant(out, rung.unlock);
  for (const id of p.unlocked.cities) {
    const c = cityById(id);
    if (c) out = grant(out, c.unlock);
  }
  return out;
}

// What the next finished piece would bring, for the "next on the bench" hint.
export function nextRung(p: Profile): (typeof LADDER)[number] | undefined {
  const n = finishedCount(p);
  return LADDER.find((r) => r.at > n);
}

// A finished piece counts towards the ladder. Returns the profile and what was newly unlocked.
export function recordFinished(p: Profile): { profile: Profile; gained: Unlock } {
  const counted = { ...p, finished: finishedCount(p) + 1 };
  const profile = withEarnedUnlocks(counted);
  return { profile, gained: diff(p, profile) };
}

export function diff(before: Profile, after: Profile): Unlock {
  const d = (a: readonly string[], b: readonly string[]) => b.filter((x) => !a.includes(x));
  const motifs = d(before.unlocked.motifs, after.unlocked.motifs);
  const pigments = d(before.unlocked.pigments, after.unlocked.pigments);
  const objects = d(before.unlocked.objects, after.unlocked.objects) as Unlock['objects'];
  return {
    ...(motifs.length ? { motifs } : {}),
    ...(pigments.length ? { pigments } : {}),
    ...(objects?.length ? { objects } : {}),
  };
}

export function isEmpty(u: Unlock): boolean {
  return !u.motifs?.length && !u.pigments?.length && !u.objects?.length;
}

export type CityState =
  | { kind: 'open' }
  | { kind: 'ready'; postage: number } // can write now
  | { kind: 'needsCoins'; postage: number; coins: number }
  | { kind: 'needsStanding'; city: string; have: number; need: number }
  | { kind: 'hidden' }; // the previous city is not open yet

export function cityState(p: Profile, c: City): CityState {
  if (p.unlocked.cities.includes(c.id)) return { kind: 'open' };
  const n = c.needs;
  if (!n || !p.unlocked.cities.includes(n.city)) return { kind: 'hidden' };
  const have = p.reputation[n.city] ?? 0;
  if (have < n.standing) return { kind: 'needsStanding', city: n.city, have, need: n.standing };
  if (p.coins < n.postage) return { kind: 'needsCoins', postage: n.postage, coins: p.coins };
  return { kind: 'ready', postage: n.postage };
}

// Write to the family in the old order book: pay the postage, open the city, grant its unlock.
// Returns the same profile when the city cannot be opened now.
export function openCity(p: Profile, cityId: string): Profile {
  const c = cityById(cityId);
  if (!c) return p;
  const s = cityState(p, c);
  if (s.kind !== 'ready') return p;
  const opened: Profile = {
    ...p,
    coins: p.coins - s.postage,
    unlocked: { ...p.unlocked, cities: [...p.unlocked.cities, c.id] },
    reputation: { ...p.reputation, [c.id]: p.reputation[c.id] ?? 0 },
  };
  return withEarnedUnlocks(opened);
}

// The city a player can write to next, if any (for the workshop hint).
export function nextCity(p: Profile): { city: City; state: CityState } | undefined {
  for (const c of CITIES) {
    const state = cityState(p, c);
    if (state.kind !== 'open' && state.kind !== 'hidden') return { city: c, state };
  }
  return undefined;
}
