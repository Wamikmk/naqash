// Bird motifs, both facing right and perched on a twig: bulbul and kingfisher.
// A mirrored copy (flip or mirror symmetry) makes them face left.

import { circle, ellipse, leaf, place, type Cmd, type Layer } from './geom';

const deg = (d: number) => (d * Math.PI) / 180;

function twig(x0: number, x1: number, y: number): { branch: Cmd[]; leaves: Cmd[] } {
  return {
    branch: [['M', x0, y + 0.04], ['Q', (x0 + x1) / 2, y - 0.04, x1, y + 0.02]],
    leaves: [...place(leaf(0.26, 0.09, 0.1), x0 + 0.12, y + 0.02, deg(-120)), ...place(leaf(0.22, 0.08, -0.1), x1 - 0.1, y + 0.0, deg(110))],
  };
}

// Bulbul: crested songbird with a dark head, long tail, pale breast and a warm patch under the tail.
export function bulbul(): Layer[] {
  const tail: Cmd[] = [
    ['M', -0.26, 0.12],
    ['C', -0.5, 0.24, -0.78, 0.46, -0.96, 0.66],
    ['L', -0.82, 0.74],
    ['C', -0.62, 0.56, -0.4, 0.42, -0.16, 0.3],
    ['Z'],
  ];
  const body = ellipse(-0.02, 0.1, 0.46, 0.3, deg(-24));
  const head = circle(0.36, -0.3, 0.22);
  const crest: Cmd[] = [['M', 0.18, -0.42], ['C', 0.14, -0.62, 0.2, -0.78, 0.3, -0.86], ['C', 0.32, -0.7, 0.42, -0.56, 0.5, -0.46], ['Z']];
  const beak: Cmd[] = [['M', 0.54, -0.36], ['L', 0.76, -0.3], ['L', 0.55, -0.24], ['Z']];
  const wing = place(leaf(0.68, 0.17, -0.05), 0.18, -0.02, deg(-112));
  const feathers: Cmd[] = [
    ['M', 0.02, 0.02], ['Q', -0.2, 0.06, -0.38, 0.2],
    ['M', 0.0, 0.1], ['Q', -0.18, 0.14, -0.32, 0.26],
  ];
  const breast = ellipse(0.2, 0.12, 0.2, 0.16, deg(-30));
  const vent = circle(-0.22, 0.32, 0.075);
  const legs: Cmd[] = [['M', 0.04, 0.36], ['L', 0.0, 0.56], ['M', 0.14, 0.34], ['L', 0.14, 0.55]];
  const t = twig(-0.5, 0.6, 0.56);
  return [
    { role: 'leaf', mode: 'stroke', d: t.branch, width: 0.06 },
    { role: 'leaf', mode: 'fill', d: t.leaves },
    { role: 'shade', mode: 'fill', d: tail, edge: true },
    { role: 'fill', mode: 'fill', d: body, edge: true },
    { role: 'tint', mode: 'fill', d: breast },
    { role: 'shade', mode: 'fill', d: wing },
    { role: 'tint', mode: 'stroke', d: feathers, width: 0.025 },
    { role: 'heart', mode: 'fill', d: vent },
    { role: 'line', mode: 'fill', d: [...head, ...crest], edge: true },
    { role: 'line', mode: 'fill', d: beak },
    { role: 'eye', mode: 'fill', d: circle(0.42, -0.32, 0.055) },
    { role: 'pupil', mode: 'fill', d: circle(0.43, -0.32, 0.028) },
    { role: 'line', mode: 'stroke', d: legs, width: 0.035 },
  ];
}

// Kingfisher: big head, long dagger beak, short tail, bright back and a warm chest.
export function kingfisher(): Layer[] {
  const tail: Cmd[] = [['M', -0.4, 0.14], ['L', -0.82, 0.4], ['L', -0.74, 0.5], ['L', -0.3, 0.3], ['Z']];
  const body = ellipse(-0.1, 0.12, 0.42, 0.28, deg(-30));
  const head = circle(0.24, -0.26, 0.27);
  const beak: Cmd[] = [['M', 0.44, -0.36], ['L', 0.98, -0.2], ['L', 0.46, -0.16], ['Z']];
  const chest = ellipse(0.08, 0.2, 0.26, 0.18, deg(-25));
  const throat = ellipse(0.36, -0.08, 0.1, 0.07, deg(-20));
  const cheek = ellipse(0.2, -0.2, 0.14, 0.05, deg(10));
  const wing = place(leaf(0.62, 0.17, -0.06), 0.08, -0.04, deg(-115));
  const spots = [
    ...circle(-0.1, 0.0, 0.035),
    ...circle(-0.24, 0.08, 0.032),
    ...circle(-0.36, 0.17, 0.028),
    ...circle(-0.18, 0.18, 0.028),
  ];
  const legs: Cmd[] = [['M', 0.0, 0.36], ['L', -0.02, 0.52], ['M', 0.1, 0.34], ['L', 0.12, 0.52]];
  const t = twig(-0.48, 0.58, 0.52);
  return [
    { role: 'leaf', mode: 'stroke', d: t.branch, width: 0.06 },
    { role: 'leaf', mode: 'fill', d: t.leaves },
    { role: 'shade', mode: 'fill', d: tail, edge: true },
    { role: 'fill', mode: 'fill', d: [...body, ...head], edge: true },
    { role: 'heart', mode: 'fill', d: [...chest, ...cheek] },
    { role: 'eye', mode: 'fill', d: throat },
    { role: 'shade', mode: 'fill', d: wing },
    { role: 'tint', mode: 'fill', d: spots },
    { role: 'line', mode: 'fill', d: beak, edge: true },
    { role: 'eye', mode: 'fill', d: circle(0.3, -0.3, 0.055) },
    { role: 'pupil', mode: 'fill', d: circle(0.31, -0.3, 0.028) },
    { role: 'line', mode: 'stroke', d: legs, width: 0.035 },
  ];
}
