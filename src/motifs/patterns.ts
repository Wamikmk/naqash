// Pattern motifs: the arabesque knot.

import { circle, leaf, petal, place, polar, radial, smooth, type Cmd, type Layer } from './geom';

// A polar loop r(t) = r0 + amp * cos(lobes * t), sampled and smoothed into a closed band.
function loop(lobes: number, r0: number, amp: number, turn: number, samples = 28): Cmd[] {
  const pts: [number, number][] = [];
  for (let i = 0; i < samples; i++) {
    const t = (2 * Math.PI * i) / samples;
    pts.push(polar(t + turn, r0 + amp * Math.cos(lobes * t)));
  }
  return smooth(pts, true);
}

// Arabesque knot: two four-lobed bands laid across each other, each with a fine inner line,
// leaf tips at the lobe ends and an eight-petal rosette at the heart.
export function arabesque(p = { lobes: 4 }): Layer[] {
  const n = p.lobes;
  const a = loop(n, 0.56, 0.3, 0);
  const b = loop(n, 0.56, 0.3, Math.PI / n);
  const tips: Cmd[] = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const [x, y] = polar(t, 0.84);
    tips.push(...place(leaf(0.22, 0.09), x, y, t)); // leaf points outward from the lobe end
  }
  return [
    { role: 'fill', mode: 'fill', d: tips, edge: true },
    { role: 'fill', mode: 'stroke', d: a, width: 0.13 },
    { role: 'tint', mode: 'stroke', d: a, width: 0.03 },
    { role: 'shade', mode: 'stroke', d: b, width: 0.13 },
    { role: 'tint', mode: 'stroke', d: b, width: 0.03 },
    { role: 'fill', mode: 'fill', d: radial(petal(0.3, 0.13), 8), edge: true },
    { role: 'heart', mode: 'fill', d: circle(0, 0, 0.08) },
  ];
}
