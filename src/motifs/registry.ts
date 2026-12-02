// The 12 motifs of v1 (SPEC 3.5). Ids are stored in saves: never rename an id, only add new ones.
// Names: transliteration only where the SPEC gives it; the rest stay in English until the
// Kashmiri reviewer checks them (STATE open question).

import type { PigmentId } from '../game/types';
import { appleBlossom, iris, rose, tulip } from './flowers';
import { badam, chinar, sarav, vine, zambuk } from './leaves';
import { bulbul, kingfisher } from './birds';
import { arabesque } from './patterns';
import { circle, round4, type Layer } from './geom';

// Categories feed the codex detectors in M6 (hazara counts flowers, chinar bagh needs a bird).
export type MotifCategory = 'flower' | 'leaf' | 'tree' | 'form' | 'bird' | 'pattern';

export interface MotifDef {
  id: string;
  name: string;
  local?: string; // transliterated name
  meaning: string;
  category: MotifCategory;
  defaultFill: PigmentId;
  build: () => Layer[];
}

export const MOTIFS: readonly MotifDef[] = [
  { id: 'chinar', name: 'Chinar leaf', local: 'chinar', category: 'leaf', defaultFill: 'vermilion', build: () => chinar(),
    meaning: 'The five-pointed leaf of the Kashmir plane tree, red and gold in autumn.' },
  { id: 'rose', name: 'Rose', local: 'gulab', category: 'flower', defaultFill: 'rosePink', build: () => rose(),
    meaning: 'The garden rose, drawn open from the front with two leaves.' },
  { id: 'iris', name: 'Iris', category: 'flower', defaultFill: 'ultramarine', build: () => iris(),
    meaning: 'The blue iris of the spring meadows, three petals up and three down.' },
  { id: 'tulip', name: 'Tulip', local: 'lala', category: 'flower', defaultFill: 'vermilion', build: () => tulip(),
    meaning: 'A cup of three pointed petals on a tall stem.' },
  { id: 'appleBlossom', name: 'Apple blossom', category: 'flower', defaultFill: 'white', build: () => appleBlossom(),
    meaning: 'Five round petals from the orchards in spring.' },
  { id: 'badam', name: 'Almond', local: 'badam', category: 'form', defaultFill: 'ochre', build: () => badam(),
    meaning: 'The curled almond shape that the world calls paisley.' },
  { id: 'sarav', name: 'Cypress', local: 'sarav', category: 'tree', defaultFill: 'green', build: () => sarav(),
    meaning: 'The tall cypress, its tip bowing like a flame.' },
  { id: 'zambuk', name: 'Grass', local: 'zambuk', category: 'leaf', defaultFill: 'green', build: () => zambuk(),
    meaning: 'A tuft of grass, to give flowers ground to stand on.' },
  { id: 'vine', name: 'Vine', category: 'leaf', defaultFill: 'green', build: () => vine(),
    meaning: 'A climbing stem with leaves that links one motif to the next.' },
  { id: 'bulbul', name: 'Bulbul', local: 'bulbul', category: 'bird', defaultFill: 'ochre', build: () => bulbul(),
    meaning: 'The crested songbird of Persian and Kashmiri poems.' },
  { id: 'kingfisher', name: 'Kingfisher', category: 'bird', defaultFill: 'ultramarine', build: () => kingfisher(),
    meaning: 'The bright fisher bird of the lakes and streams.' },
  { id: 'arabesque', name: 'Arabesque knot', category: 'pattern', defaultFill: 'gold', build: () => arabesque(),
    meaning: 'Bands that weave over each other with no beginning and no end.' },
];

const BY_ID = new Map(MOTIFS.map((m) => [m.id, m]));
const shapes = new Map<string, Layer[]>();

export function motifDef(id: string): MotifDef | undefined {
  return BY_ID.get(id);
}

// Unknown ids (a save from a newer build) still draw something instead of failing.
const FALLBACK: Layer[] = [{ role: 'fill', mode: 'fill', d: circle(0, 0, 0.5), edge: true }];

export function motifShape(id: string): Layer[] {
  let s = shapes.get(id);
  if (!s) {
    const def = BY_ID.get(id);
    s = def ? def.build().map((l) => ({ ...l, d: round4(l.d) })) : FALLBACK;
    shapes.set(id, s);
  }
  return s;
}
