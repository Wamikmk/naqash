// The 3 borders of v1 (SPEC 3.5): leaf chain, dot and petal, scroll.
//
// A border is one tile repeated along a band that follows the rim of the object. Tile space:
// x runs along the band from -k/2 to k/2 (k = tile length / band width), y runs across it from
// -0.5 (outer edge, near the rim) to 0.5 (inner edge, toward the centre). A tile's right end must
// meet the next tile's left end, so every running line enters at x = -k/2 and leaves at x = k/2
// at the same height.
// Ids are stored in saves: never rename an id, only add new ones.

import { circle, leaf, petal, place, round4, type Cmd, type Layer } from './geom';

export interface BorderDef {
  id: string;
  name: string;
  meaning: string;
  k: number; // tile length / band width
  build: (k: number) => Layer[];
}

const deg = (d: number) => (d * Math.PI) / 180;

// Two thin frame lines along both edges of the band, drawn edge to edge of the tile.
function frame(k: number, y = 0.45): Cmd[] {
  const h = k / 2;
  return [['M', -h, -y], ['L', h, -y], ['M', -h, y], ['L', h, y]];
}

// Leaf chain: a stem waving one full period per tile, a leaf hanging from every crest and trough.
function leafChain(k: number): Layer[] {
  const h = k / 2;
  const a = 0.2; // wave height
  const q = h / 2;
  const stem: Cmd[] = [
    ['M', -h, 0],
    ['C', -h + q * 0.55, -a * 1.33, -q * 0.55, -a * 1.33, 0, 0],
    ['C', q * 0.55, a * 1.33, h - q * 0.55, a * 1.33, h, 0],
  ];
  const len = 0.5;
  const leaves = [
    ...place(leaf(len, 0.14, 0.12), -q, -a + 0.02, deg(180)), // from the crest, hanging down
    ...place(leaf(len, 0.14, 0.12), q, a - 0.02, 0), // from the trough, standing up
  ];
  const veins: Cmd[] = [
    ['M', -q, -a + 0.08], ['L', -q + 0.03, -a + len * 0.8],
    ['M', q, a - 0.08], ['L', q + 0.03, a - len * 0.8],
  ];
  const buds = [...circle(-q + 0.2, -0.3, 0.05), ...circle(q - 0.2, 0.3, 0.05)];
  return [
    { role: 'shade', mode: 'stroke', d: frame(k), width: 0.04 },
    { role: 'fill', mode: 'stroke', d: stem, width: 0.07 },
    { role: 'fill', mode: 'fill', d: leaves, edge: true },
    { role: 'tint', mode: 'stroke', d: veins, width: 0.03 },
    { role: 'heart', mode: 'fill', d: buds },
  ];
}

// Dot and petal: an upright petal pointing to the rim, then a dot, again and again.
function dotPetal(k: number): Layer[] {
  const h = k / 2;
  const px = -h / 2;
  const dx = h / 2;
  return [
    { role: 'shade', mode: 'stroke', d: frame(k), width: 0.04 },
    { role: 'fill', mode: 'fill', d: place(petal(0.62, 0.24), px, 0.3), edge: true },
    { role: 'tint', mode: 'fill', d: place(petal(0.32, 0.12), px, 0.24) },
    { role: 'heart', mode: 'fill', d: circle(px, 0.3, 0.06) },
    { role: 'fill', mode: 'fill', d: circle(dx, 0.02, 0.13), edge: true },
    { role: 'tint', mode: 'fill', d: circle(dx - 0.03, -0.02, 0.045) },
  ];
}

// Scroll: a running wave whose every crest curls inward, with a small leaf in each hollow.
function scroll(k: number): Layer[] {
  const h = k / 2;
  const y0 = 0.26; // the line enters and leaves the tile at this height
  const wave: Cmd[] = [
    ['M', -h, y0],
    ['C', -h * 0.3, y0 + 0.02, -h * 0.4, -0.36, h * 0.12, -0.34],
    ['C', h * 0.62, -0.32, h * 0.66, 0.08, h * 0.26, 0.1],
    ['C', h * 0.02, 0.11, 0.0, -0.13, h * 0.22, -0.14],
  ];
  // The tail that runs on from the outer turn of the curl down to where the next tile begins.
  const tail: Cmd[] = [['M', h * 0.55, -0.06], ['Q', h * 0.68, y0, h, y0]];
  return [
    { role: 'shade', mode: 'stroke', d: frame(k), width: 0.04 },
    { role: 'fill', mode: 'stroke', d: [...wave, ...tail], width: 0.075 },
    { role: 'fill', mode: 'fill', d: place(leaf(0.3, 0.1, -0.15), -h * 0.62, 0.42, deg(30)), edge: true },
    { role: 'heart', mode: 'fill', d: circle(h * 0.3, -0.04, 0.045) },
  ];
}

export const BORDERS: readonly BorderDef[] = [
  { id: 'leafChain', name: 'Leaf chain', k: 1.6, build: leafChain, meaning: 'A running stem with a leaf at every turn.' },
  { id: 'dotPetal', name: 'Dot and petal', k: 1.0, build: dotPetal, meaning: 'Petals and dots in a steady beat around the rim.' },
  { id: 'scroll', name: 'Scroll', k: 1.4, build: scroll, meaning: 'A wave that curls over and over, never ending.' },
];

const BY_ID = new Map(BORDERS.map((b) => [b.id, b]));
const tiles = new Map<string, Layer[]>();

export function borderDef(id: string): BorderDef | undefined {
  return BY_ID.get(id);
}

// Unknown ids (a save from a newer build) fall back to the first border.
export function borderTile(id: string): { k: number; layers: Layer[] } {
  const def = BY_ID.get(id) ?? BORDERS[0];
  let t = tiles.get(def.id);
  if (!t) {
    t = def.build(def.k).map((l) => ({ ...l, d: round4(l.d) }));
    tiles.set(def.id, t);
  }
  return { k: def.k, layers: t };
}
