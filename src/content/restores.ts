// Restore puzzles (M9): Grandpa's lost works (STORY.md section 5). Each patron family still owns
// one of his old pieces, worn by time. The player sees it faded on the piece and paints it back.
// One per city, open once that city is open. Built from the same motif ops the paint tools use.
// Letters are first drafts for review: short, warm, no dates or claims we cannot source.

import type { MotifNode, ObjectType, PigmentId, SceneNode } from '../game/types';
import { makeMotif } from '../engine/motifOps';

export interface RestoreWork {
  id: string; // stored in saves via the order id restore-<id>: never rename
  city: string;
  patron: string;
  title: string; // the piece, as the family calls it
  letter: string;
  objectType: ObjectType;
  baseColor: PigmentId;
  nodes: SceneNode[];
}

const m = (o: Parameters<typeof makeMotif>[0]): MotifNode => makeMotif(o);

export const RESTORES: readonly RestoreWork[] = [
  {
    id: 'tea-plate',
    city: 'srinagar',
    patron: 'The tea seller on the corner',
    title: 'The tea seller’s plate',
    letter: 'This plate has hung over my samovar since my father’s time. Your grandfather painted it. The steam has faded the leaves. Can you bring them back?',
    objectType: 'plate',
    baseColor: 'vermilion',
    nodes: [
      { kind: 'border', id: 'rb', patternId: 'leafChain', band: [0.039, 0.101], color: 'gold' },
      m({ id: 'rc', motifId: 'chinar', x: 0.5, y: 0.24, fill: 'gold', scale: 1.1, sym: { fold: 6, mirror: false } }),
      m({ id: 'rr', motifId: 'rose', x: 0.5, y: 0.5, fill: 'rosePink', scale: 1.6, outline: 'gold' }),
    ],
  },
  {
    id: 'reza-kalamdan',
    city: 'hamadan',
    patron: 'Ostad Reza, Hamadan',
    title: 'The cracked pen case',
    letter: 'The old kalamdan my grandfather bought from your workshop has cracked, and the paint is worn where his hand rested. Please paint it again, just as it was.',
    objectType: 'kalamdan',
    baseColor: 'vermilion',
    nodes: [
      { kind: 'border', id: 'rb', patternId: 'leafChain', band: [0.045, 0.11], color: 'gold' },
      m({ id: 'rv1', motifId: 'vine', x: 0.13, y: 0.5, fill: 'gold', scale: 2.2, rot: Math.PI / 2 }),
      m({ id: 'rv2', motifId: 'vine', x: 0.87, y: 0.5, fill: 'gold', scale: 2.2, rot: -Math.PI / 2 }),
      m({ id: 'rd1', motifId: 'badam', x: 0.32, y: 0.5, fill: 'white', scale: 2.4, rot: -Math.PI / 2, outline: 'gold' }),
      m({ id: 'rd2', motifId: 'badam', x: 0.68, y: 0.5, fill: 'white', scale: 2.4, rot: Math.PI / 2, outline: 'gold' }),
      m({ id: 'rr', motifId: 'rose', x: 0.5, y: 0.5, fill: 'white', scale: 2.9, outline: 'gold' }),
    ],
  },
  {
    id: 'dilnoza-plate',
    city: 'samarkand',
    patron: 'Dilnoza, Samarkand',
    title: 'The plate by the tiles',
    letter: 'My family keeps one plate from your workshop beside our blue tiles. The knot at its heart is almost gone. Will you trace it back for us?',
    objectType: 'plate',
    baseColor: 'lampBlack',
    nodes: [
      { kind: 'border', id: 'rb', patternId: 'dotPetal', band: [0.039, 0.101], color: 'gold' },
      m({ id: 'rc', motifId: 'chinar', x: 0.5, y: 0.2, fill: 'gold', scale: 1.05, sym: { fold: 6, mirror: false } }),
      m({ id: 'rt', motifId: 'tulip', x: 0.5, y: 0.37, fill: 'white', scale: 0.7, rot: Math.PI, sym: { fold: 6, mirror: false } }),
      m({ id: 'rh', motifId: 'arabesque', x: 0.5, y: 0.5, fill: 'gold', scale: 1.1 }),
    ],
  },
  {
    id: 'memet-box',
    city: 'yarkand',
    patron: 'Memet, Yarkand',
    title: 'The birds on the trader’s box',
    letter: 'My grandfather kept his lapis in a little box from your workshop. Two birds face each other across a cypress. One bird has nearly flown away. Can you paint it home?',
    objectType: 'boxLid',
    baseColor: 'white',
    nodes: [
      m({ id: 'rs', motifId: 'sarav', x: 0.5, y: 0.45, fill: 'green', scale: 2.2 }),
      m({ id: 'rz', motifId: 'zambuk', x: 0.5, y: 0.82, fill: 'green', scale: 1.2 }),
      m({ id: 'rb1', motifId: 'bulbul', x: 0.3, y: 0.55, fill: 'ochre', scale: 1.7, outline: 'gold' }),
      { ...m({ id: 'rb2', motifId: 'kingfisher', x: 0.7, y: 0.55, fill: 'ultramarine', scale: 1.7, outline: 'gold' }), flip: true },
    ],
  },
  {
    id: 'duval-box',
    city: 'paris',
    patron: 'Madame Claire Duval, Paris',
    title: 'The shawl trader’s box',
    letter: 'In our store room is a box a shawl trader brought from Kashmir long ago. The roses have worn pale. Before spring, could your workshop give them back their colour?',
    objectType: 'boxLid',
    baseColor: 'lampBlack',
    nodes: [
      { kind: 'border', id: 'rb', patternId: 'scroll', band: [0.045, 0.11], color: 'gold' },
      m({ id: 'ri', motifId: 'iris', x: 0.5, y: 0.5, fill: 'ultramarine', scale: 1.8, outline: 'gold' }),
      m({ id: 'rr1', motifId: 'rose', x: 0.25, y: 0.5, fill: 'rosePink', scale: 1.4, outline: 'gold' }),
      m({ id: 'rr2', motifId: 'rose', x: 0.75, y: 0.5, fill: 'rosePink', scale: 1.4, outline: 'gold' }),
      m({ id: 'rv', motifId: 'vine', x: 0.5, y: 0.2, fill: 'gold', scale: 1.6, rot: Math.PI / 2 }),
    ],
  },
];

export const RESTORE_PREFIX = 'restore-';

export function restoreWork(id: string): RestoreWork | undefined {
  return RESTORES.find((r) => r.id === id);
}
