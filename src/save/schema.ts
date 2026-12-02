// Player profile schema, defaults and migrations.
// Rule: every shape change bumps SAVE_VERSION and adds migrations[oldVersion].
// Never edit an old migration once shipped; players may still hold saves that need it.

import type { ObjectType } from '../game/types';

export const SAVE_VERSION = 3;

export type Mode = 'shagird' | 'ustad';

export interface Profile {
  version: number;
  createdAt: number;
  updatedAt: number;
  settings: { mode: Mode; sound: boolean; reducedMotion: boolean };
  coins: number;
  reputation: Record<string, number>; // cityId -> points
  unlocked: { motifs: string[]; pigments: string[]; objects: ObjectType[]; cities: string[] };
  codex: string[]; // discovered composition ids
  bestStars: Record<string, 1 | 2 | 3>; // orderId -> best grade
  flags: Record<string, boolean>; // tutorial steps, one-off events
  shelf: string[]; // piece ids in display order
  draftId?: string; // v2: piece being painted, resumed on return (its record is piece:<draftId>)
}

export function defaultProfile(now = Date.now()): Profile {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    settings: { mode: 'shagird', sound: true, reducedMotion: false },
    coins: 0,
    reputation: { srinagar: 0 },
    unlocked: {
      motifs: ['chinar', 'rose', 'vine'],
      pigments: ['lampBlack', 'white', 'vermilion', 'green', 'gold'],
      objects: ['plate', 'boxLid'],
      cities: ['srinagar'],
    },
    codex: [],
    bestStars: {},
    flags: {},
    shelf: [],
  };
}

export class NewerSaveError extends Error {
  constructor(public found: number) {
    super(`Save version ${found} is newer than this game (${SAVE_VERSION}). Update the game.`);
    this.name = 'NewerSaveError';
  }
}

export class InvalidSaveError extends Error {
  constructor(reason: string) {
    super(`Invalid save: ${reason}`);
    this.name = 'InvalidSaveError';
  }
}

type Migration = (old: Record<string, unknown>) => Record<string, unknown>;

// migrations[n] upgrades a version n save to version n + 1.
export const migrations: Record<number, Migration> = {
  // v1 -> v2 (M1): adds optional draftId. A v1 player has no draft in progress, so nothing to fill.
  1: (o) => {
    const { draftId: _ignored, ...rest } = o;
    return rest;
  },
  // v2 -> v3 (M2): piece records gain optional MotifNode fields `sym` and `flip`, and motifs and
  // borders render for real. Old pieces stay valid as they are; the profile is unchanged.
  2: (o) => o,
};

export function migrate(raw: unknown, table: Record<number, Migration> = migrations, target = SAVE_VERSION): Profile {
  if (!raw || typeof raw !== 'object') throw new InvalidSaveError('not an object');
  let data = raw as Record<string, unknown>;
  const found = data.version;
  if (typeof found !== 'number' || !Number.isInteger(found) || found < 1) throw new InvalidSaveError('missing version');
  let v: number = found;
  if (v > target) throw new NewerSaveError(v);
  while (v < target) {
    const step = table[v];
    if (!step) throw new InvalidSaveError(`no migration from version ${v}`);
    data = { ...step(data), version: v + 1 };
    v = v + 1;
  }
  const profile = data as unknown as Profile;
  if (!isProfileShape(profile)) throw new InvalidSaveError('bad shape');
  return profile;
}

export function isProfileShape(p: Profile): boolean {
  return (
    typeof p.coins === 'number' &&
    !!p.settings && (p.settings.mode === 'shagird' || p.settings.mode === 'ustad') &&
    !!p.unlocked && Array.isArray(p.unlocked.motifs) && Array.isArray(p.unlocked.pigments) &&
    Array.isArray(p.unlocked.objects) && Array.isArray(p.unlocked.cities) &&
    Array.isArray(p.codex) && Array.isArray(p.shelf) &&
    typeof p.reputation === 'object' && typeof p.bestStars === 'object' && typeof p.flags === 'object' &&
    (p.draftId === undefined || typeof p.draftId === 'string')
  );
}
