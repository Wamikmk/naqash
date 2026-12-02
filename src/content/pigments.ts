// The 9 pigments of v1 (SPEC.md 3.5). Flat Persian-miniature palette.
// Ids are stored in saves: never rename an id, only add new ones.

import type { PigmentId } from '../game/types';

export interface Pigment {
  id: PigmentId;
  label: string;
  css: string;
  note: string; // one line of craft history, shown later in fact cards
}

export const PIGMENTS: readonly Pigment[] = [
  { id: 'lampBlack', label: 'Lamp black', css: '#1d1a17', note: 'Soot from oil lamps, the oldest black.' },
  { id: 'white', label: 'White', css: '#f2ead8', note: 'White lead once came from Russia.' },
  { id: 'vermilion', label: 'Vermilion', css: '#b3261e', note: 'The classic strong red base coat.' },
  { id: 'ultramarine', label: 'Ultramarine', css: '#1f3f8f', note: 'Ground lapis lazuli from Yarkand.' },
  { id: 'green', label: 'Green', css: '#1f5e3a', note: 'Deep leaf green for chinar and vine.' },
  { id: 'ochre', label: 'Ochre yellow', css: '#d19a2a', note: 'Earth yellow for warm grounds.' },
  { id: 'rosePink', label: 'Rose pink', css: '#d9738a', note: 'For roses and apple blossom.' },
  { id: 'gold', label: 'Gold', css: '#c9a227', note: 'Gold powder in glue, polished with agate.' },
  { id: 'silver', label: 'Silver', css: '#b9bcc0', note: 'Silver or tin powder, polished bright.' },
];

const BY_ID = new Map(PIGMENTS.map((p) => [p.id, p]));

export function pigmentCss(id: PigmentId): string {
  return BY_ID.get(id)?.css ?? '#888888';
}

export function pigment(id: PigmentId): Pigment | undefined {
  return BY_ID.get(id);
}
