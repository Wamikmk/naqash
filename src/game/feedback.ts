// Ustad's Eye feedback: one line from Grandpa after each order (STORY.md section 6).
// Shagird lines praise first and stay at 20 words or less (read-aloud friendly, STORY 7).
// Ustad lines are precise. Never mocking. The line names the one thing to fix first.
// PROVISIONAL: lines await the names-and-terms review (STORY 8) and the playtest.

import type { Mode } from '../save/schema';
import type { GradeResult } from './grader';
import type { RuleType } from './orders';

export type LineKey = 'perfect' | 'bonus' | 'craft' | 'wrongObject' | `miss:${RuleType}`;

type Bank = Record<LineKey, { shagird: string[]; ustad: string[] }>;

export const LINES: Bank = {
  perfect: {
    shagird: ['This one I would have kept for myself.', 'The flowers are breathing. Well done, little naqash.', 'Look at that shine. The patron will smile for a week.'],
    ustad: ['Clean ground, honest line, full shine. This one I would have kept for myself.', 'Nothing to correct. Sign it.', 'My Ustad would have nodded at this. He did not nod often.'],
  },
  bonus: {
    shagird: ['Lovely work. The patron hoped for a little extra. Read the letter again next time.', 'Good. One more wish in the letter is still waiting.'],
    ustad: ['The brief is met. Read the whole letter: patrons hide their real wish at the end.', 'Correct, but not yet generous. Give them the extra they asked for.'],
  },
  craft: {
    shagird: ['Good painting. More varnish and more polish next time.'],
    ustad: ['The design holds. The finish does not: spread the varnish to every edge and polish until it glows.', 'A good design on a rough body. Ask Haleema for a finer one, and polish to the end.'],
  },
  wrongObject: {
    shagird: ['Beautiful, but the patron asked for a different object. Read the letter again.'],
    ustad: ['Fine work for the wrong object. The letter is the contract.'],
  },
  'miss:baseColor': {
    shagird: ['Nice flowers! The patron wanted a different ground colour. Look at the letter.'],
    ustad: ['Strong colour first, and the one they asked for. The ground decides everything after it.'],
  },
  'miss:hasMotif': {
    shagird: ['Pretty! A few motifs from the letter are missing. Count them again.', 'Good start. The patron asked for more of one flower.'],
    ustad: ['Count again. The letter names the motifs and how many.'],
  },
  'miss:hasBorder': {
    shagird: ['Good. Now give it a border, like a frame round a window.'],
    ustad: ['A design without a border runs off the edge. Close it.'],
  },
  'miss:symmetry': {
    shagird: ['Lovely colours. Try turning the pattern more times round the centre.'],
    ustad: ['The pattern should turn more times about the centre. Use the fold the patron asked for.'],
  },
  'miss:composition': {
    shagird: ['Nice work. The patron wanted a special pattern. Look in the notebook.'],
    ustad: ['The patron asked for a named pattern. The notebook shows how it is built.'],
  },
  'miss:coverage': {
    shagird: ['Good flowers. Look at how much space is painted and how much is empty.'],
    ustad: ['Mind the balance of painted and empty ground. Too full chokes, too empty starves.'],
  },
  'miss:restore': {
    shagird: ['Look closely at the faded lines. Put each flower back on its shadow.'],
    ustad: ['Trace what was there before. Each motif has its place, and the old piece remembers it.'],
  },
  'miss:contrast': {
    shagird: ['The flowers hide in the ground. Pick colours that stand out.'],
    ustad: ['Your motifs sink into the ground. A flower needs a colour unlike the one it stands on.'],
  },
};

// Which line fits: the first missing brief rule matters most, then the bonus, then the craft.
export function lineKey(g: GradeResult): LineKey {
  if (!g.objectOk) return 'wrongObject';
  const miss = g.brief.find((r) => !r.pass);
  if (miss) return `miss:${miss.rule.type}`;
  if (g.stars === 3) return 'perfect';
  if (g.bonus.some((r) => !r.pass)) return 'bonus';
  return 'craft';
}

// Stable pick: the same piece always gets the same line.
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function feedbackLine(g: GradeResult, mode: Mode, seed: string): string {
  const pool = LINES[lineKey(g)][mode];
  return pool[hashString(seed) % pool.length];
}
