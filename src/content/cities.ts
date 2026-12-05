// The five cities of the Silk Road map (SPEC 3.5, STORY.md section 4), in chapter order.
// A city opens when the player writes to the family listed in Grandpa's old order book: it needs
// standing in the previous city and postage in coins (PLAN.md slice 2). Ids are stored in saves
// (profile.unlocked.cities, profile.reputation, order.city): never rename one.

import type { ObjectType, PigmentId } from '../game/types';

export interface Unlock {
  motifs?: string[];
  pigments?: PigmentId[];
  objects?: ObjectType[];
}

export interface City {
  id: string;
  name: string;
  chapter: string; // chapter title (STORY.md section 4)
  family: string; // who the player writes to, from the old order book
  ledger: string; // Grandpa's ledger line, shown before the city is open
  // What opens it. The first city is open from the start.
  needs?: { city: string; standing: number; postage: number };
  unlock: Unlock; // given when the city opens
  // Map position, longitude and latitude (approximate, for drawing only).
  lon: number;
  lat: number;
}

export const CITIES: readonly City[] = [
  {
    id: 'srinagar',
    name: 'Srinagar',
    chapter: 'Chinar Season',
    family: 'The neighbours',
    ledger: 'Home. The workshop by the Jhelum.',
    unlock: {},
    lon: 74.8,
    lat: 34.1,
  },
  {
    id: 'hamadan',
    name: 'Hamadan',
    chapter: "The Calligrapher's Pen Case",
    family: 'The family of Ostad Reza, calligrapher',
    ledger: 'A pen case for a calligrapher, forty years ago. Paid in full, with a poem.',
    needs: { city: 'srinagar', standing: 4, postage: 15 },
    unlock: { objects: ['kalamdan'], motifs: ['badam'] },
    lon: 48.5,
    lat: 34.8,
  },
  {
    id: 'samarkand',
    name: 'Samarkand',
    chapter: 'Blue Tiles',
    family: 'Dilnoza, who mends old tiles',
    ledger: 'Two baubles and a tray, sent with the spring caravan.',
    needs: { city: 'hamadan', standing: 4, postage: 20 },
    unlock: { objects: ['bauble'], motifs: ['arabesque'] },
    lon: 67.0,
    lat: 39.65,
  },
  {
    id: 'yarkand',
    name: 'Yarkand',
    chapter: 'The Colour of Distance',
    family: 'Memet, grandson of a lapis trader',
    ledger: 'Blue powder received. Paid with a vase band and many thanks.',
    needs: { city: 'samarkand', standing: 4, postage: 25 },
    unlock: { pigments: ['ultramarine'], motifs: ['iris', 'kingfisher'] },
    lon: 77.2,
    lat: 38.4,
  },
  {
    id: 'paris',
    name: 'Paris',
    chapter: 'Foreign Flowers',
    family: 'Madame Claire Duval, museum keeper',
    ledger: 'Boxes for shawls, packed for the French traders.',
    needs: { city: 'yarkand', standing: 4, postage: 30 },
    unlock: { pigments: ['silver'] },
    lon: 2.35,
    lat: 48.85,
  },
];

const BY_ID = new Map(CITIES.map((c) => [c.id, c]));

export function cityById(id: string): City | undefined {
  return BY_ID.get(id);
}

export function cityName(id: string): string {
  return BY_ID.get(id)?.name ?? id;
}

// The Srinagar ladder: every finished piece (a letter or free play) brings the next rung, so a
// player who never takes a letter still grows the toolbox. Rung n is given at n finished pieces.
export const LADDER: readonly { at: number; unlock: Unlock; note: string }[] = [
  { at: 1, unlock: { motifs: ['tulip', 'zambuk'] }, note: 'Grandpa finds his tulip and grass stencils.' },
  { at: 2, unlock: { motifs: ['appleBlossom', 'sarav'] }, note: 'Apple blossom and cypress, from the spring pages.' },
  { at: 3, unlock: { motifs: ['bulbul'], pigments: ['ochre'] }, note: 'Ochre yellow, and the bulbul for the chinar.' },
  { at: 5, unlock: { objects: ['vaseBand'] }, note: 'Aunty Haleema digs out the vase mould.' },
];
