// Colour roles -> CSS colours. Naqashi shades a motif with darker and lighter tones of its own
// colour, so one fill pigment per node is enough to give a motif depth.

import { pigmentCss } from '../content/pigments';
import type { PigmentId } from '../game/types';
import type { Role } from './geom';

const INK = '#1d1a17';
const CREAM = '#fff8ea';
const LEAF = '#1f5e3a';
const OLIVE = '#7d9a3c';
const SAFFRON = '#e0a82e';
const VERMILION = '#b3261e';
const ROSE = '#d9738a';

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const x = hex(a);
  const y = hex(b);
  const c = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// Relative luminance 0..1 (sRGB, approximate).
export function luminance(c: string): number {
  const [r, g, b] = hex(c).map((v) => {
    const s = v / 255;
    return s <= 0.04 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const cache = new Map<string, string>();

export function roleColor(role: Role, fill: PigmentId): string {
  const key = role + '|' + fill;
  let c = cache.get(key);
  if (c) return c;
  const f = pigmentCss(fill);
  switch (role) {
    case 'fill':
      c = f;
      break;
    case 'shade':
      c = fill === 'lampBlack' ? '#3d3630' : mix(f, INK, 0.32);
      break;
    case 'tint':
      c = mix(f, CREAM, fill === 'white' ? 0.0 : 0.42);
      if (fill === 'white') c = '#fbf6ea';
      break;
    case 'line':
      c = luminance(f) > 0.3 ? mix(f, INK, 0.6) : mix(f, CREAM, 0.6);
      break;
    case 'leaf':
      c = fill === 'green' ? OLIVE : LEAF;
      break;
    case 'heart':
      c = fill === 'ochre' || fill === 'gold' ? VERMILION : SAFFRON;
      break;
    case 'blush':
      c = mix(f, fill === 'rosePink' ? VERMILION : ROSE, 0.5);
      break;
    case 'eye':
      c = '#f6efdf';
      break;
    case 'pupil':
      c = INK;
      break;
  }
  cache.set(key, c!);
  return c!;
}
