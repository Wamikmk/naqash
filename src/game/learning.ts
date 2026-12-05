// M7 learning: Grandpa's first-session tips, fact cards seen, and the Shagird break nudge.
// All state lives in profile.flags (no save shape change). Nothing here is timed against the
// player: tips wait for the moment they belong to, and the nudge is a suggestion, never a lock.

import type { Profile, Mode } from '../save/schema';
import { FACTS, nextFact, type Fact } from '../content/facts';

// Grandpa "cannot stay quiet" at five moments (STORY.md 2). One line each, 20 words or fewer,
// read-aloud friendly, no dashes. Shagird lines are shorter; Ustad lines add the craft word.
export type TipId = 'base' | 'stamp' | 'brush' | 'border' | 'finish';

export const TIPS: Record<TipId, Record<Mode, string>> = {
  base: {
    shagird: 'One strong colour first. Everything else sits on it.',
    ustad: 'One strong ground colour first. A naqash builds every layer on it.',
  },
  stamp: {
    shagird: 'Pick a flower, then tap the piece to stamp it. Tap a stamp to change it.',
    ustad: 'Place a motif, then tap it to recolour, flip or set a flower inside. Symmetry repeats it round the piece.',
  },
  brush: {
    shagird: 'The vine brush grows leaves as you draw. Go slowly.',
    ustad: 'The fine brush is the single hair. The vine brush lays a stem and leaves along your line.',
  },
  border: {
    shagird: 'A border is a fence round your garden. Pick one you like.',
    ustad: 'A border frames the field. Most old pieces have one, often more than one.',
  },
  finish: {
    shagird: 'Gold makes the edges shine. One tap does it all.',
    ustad: 'Gold outlines the motifs, then varnish, then the mohra stone. Do not rush the polish.',
  },
};

export const tipFlag = (id: TipId) => `tip:${id}`;

/** The tip to show now, or null once the player has thanked Grandpa for it (or turned tips off). */
export function tipFor(p: Profile, id: TipId): string | null {
  if (p.flags['tips:off'] || p.flags[tipFlag(id)]) return null;
  return TIPS[id][p.settings.mode];
}

export function dismissTip(p: Profile, id: TipId): Profile {
  return { ...p, flags: { ...p.flags, [tipFlag(id)]: true } };
}

export function tipsOff(p: Profile): Profile {
  return { ...p, flags: { ...p.flags, 'tips:off': true } };
}

// Fact cards: one per reveal in Ustad mode, all seen cards in the notebook.
export const factFlag = (id: string) => `fact:${id}`;

export function seenFacts(p: Profile): Fact[] {
  return FACTS.filter((f) => p.flags[factFlag(f.id)]);
}

export function factForReveal(p: Profile): Fact {
  return nextFact(seenFacts(p).map((f) => f.id));
}

export function markFactSeen(p: Profile, id: string): Profile {
  return p.flags[factFlag(id)] ? p : { ...p, flags: { ...p.flags, [factFlag(id)]: true } };
}

// Break nudge (SPEC 3.4): Shagird only, after 30 minutes of play this session, shown once a
// session. Play time counts only while the page is visible.
export const BREAK_AFTER_MS = 30 * 60 * 1000;
// Grandpa's line from STORY.md section 5.
export const BREAK_LINE = 'Even varnish needs to rest. Go and look at the sky, then come back with fresh eyes.';

export function breakDue(activeMs: number, mode: Mode, alreadyShown: boolean): boolean {
  return mode === 'shagird' && !alreadyShown && activeMs >= BREAK_AFTER_MS;
}
