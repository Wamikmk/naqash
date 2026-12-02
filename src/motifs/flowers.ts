// Flower motifs: rose, iris, tulip, apple blossom. Original parametric drawings in the flat
// naqashi manner: a solid silhouette, a darker inner layer, light highlight strokes, a warm heart.

import { circle, leaf, mirrorX, petal, place, polar, radial, type Cmd, type Layer } from './geom';

const TAU = Math.PI * 2;
const deg = (d: number) => (d * Math.PI) / 180;

// Gulab: frontal rose, two rings of five petals, a cupped centre, two leaves below.
export function rose(p = { petals: 5 }): Layer[] {
  const n = p.petals;
  const step = TAU / n;
  const leaves = [
    place(leaf(0.62, 0.2, 0.05), polar(deg(140), 0.3)[0], polar(deg(140), 0.3)[1], deg(140)),
    place(leaf(0.62, 0.2, -0.05), polar(deg(220), 0.3)[0], polar(deg(220), 0.3)[1], deg(220)),
  ];
  const veins: Cmd[] = leaves.flatMap((_, i) => {
    const a = deg(i === 0 ? 140 : 220);
    const [x0, y0] = polar(a, 0.42);
    const [x1, y1] = polar(a, 0.82);
    return [['M', x0, y0], ['L', x1, y1]] as Cmd[];
  });
  const outer = radial(petal(0.8, 0.52), n);
  const inner = radial(petal(0.58, 0.38), n, step / 2);
  // Short highlight arcs along the rim of each outer petal.
  const hl: Cmd[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const [x0, y0] = polar(a - 0.22, 0.62);
    const [cx, cy] = polar(a, 0.74);
    const [x1, y1] = polar(a + 0.22, 0.62);
    hl.push(['M', x0, y0], ['Q', cx, cy, x1, y1]);
  }
  const cup = circle(0, 0, 0.27);
  const swirl: Cmd[] = [
    ['M', -0.17, 0.04],
    ['Q', -0.12, -0.17, 0.06, -0.14],
    ['Q', 0.2, -0.06, 0.12, 0.1],
    ['M', -0.08, 0.16],
    ['Q', 0.08, 0.2, 0.16, 0.02],
  ];
  return [
    { role: 'leaf', mode: 'fill', d: leaves.flat(), edge: true },
    { role: 'tint', mode: 'stroke', d: veins, width: 0.03 },
    { role: 'fill', mode: 'fill', d: outer, edge: true },
    { role: 'tint', mode: 'stroke', d: hl, width: 0.035 },
    { role: 'shade', mode: 'fill', d: inner },
    { role: 'fill', mode: 'fill', d: cup },
    { role: 'tint', mode: 'stroke', d: swirl, width: 0.035 },
    { role: 'heart', mode: 'fill', d: circle(0, 0.01, 0.075) },
  ];
}

// Iris: side view. Three upright standards, three drooping falls with a golden beard,
// a straight stem and two sword leaves.
export function iris(): Layer[] {
  const stem: Cmd[] = [['M', 0, 0.98], ['Q', 0.04, 0.5, 0, 0.0]];
  const leaves = [
    place(leaf(0.95, 0.11, -0.12), -0.04, 0.98, deg(-22)),
    place(leaf(0.7, 0.1, 0.1), 0.04, 0.98, deg(26)),
  ];
  const standards = [
    place(petal(0.78, 0.3), 0, -0.18, 0),
    place(petal(0.62, 0.26), -0.03, -0.16, deg(-30)),
    place(petal(0.62, 0.26), 0.03, -0.16, deg(30)),
  ];
  // Falls: broad petals that leave the centre sideways and droop at the tip.
  const fall = (s: 1 | -1): Cmd[] => {
    const d: Cmd[] = [
      ['M', 0, -0.2],
      ['C', 0.25, -0.38, 0.62, -0.28, 0.7, 0.02],
      ['C', 0.74, 0.22, 0.6, 0.34, 0.46, 0.24],
      ['C', 0.32, 0.14, 0.18, 0.04, 0, 0.02],
      ['Z'],
    ];
    return s === 1 ? d : mirrorX(d);
  };
  const front = place(petal(0.46, 0.27), 0, -0.1, Math.PI);
  const beard: Cmd[] = [
    ['M', 0.06, -0.12], ['Q', 0.3, -0.2, 0.46, -0.06],
    ['M', -0.06, -0.12], ['Q', -0.3, -0.2, -0.46, -0.06],
    ['M', 0, -0.02], ['L', 0, 0.22],
  ];
  return [
    { role: 'leaf', mode: 'stroke', d: stem, width: 0.06 },
    { role: 'leaf', mode: 'fill', d: leaves.flat(), edge: true },
    { role: 'tint', mode: 'fill', d: standards.flat(), edge: true },
    { role: 'fill', mode: 'stroke', d: [['M', 0, -0.25], ['L', 0, -0.8]], width: 0.025 },
    { role: 'fill', mode: 'fill', d: [...fall(1), ...fall(-1)], edge: true },
    { role: 'shade', mode: 'fill', d: front, edge: true },
    { role: 'heart', mode: 'stroke', d: beard, width: 0.06 },
  ];
}

// Lala: tulip cup of three pointed petals on a stem with two long leaves.
export function tulip(): Layer[] {
  const stem: Cmd[] = [['M', 0, 0.98], ['Q', -0.04, 0.45, 0, -0.1]];
  const leaves = [place(leaf(0.85, 0.17, 0.12), -0.02, 0.95, deg(-28)), place(leaf(0.78, 0.16, -0.12), 0.02, 0.95, deg(30))];
  const back: Cmd[] = [
    ['M', -0.24, -0.12],
    ['C', -0.26, -0.5, -0.12, -0.8, 0, -1.0],
    ['C', 0.12, -0.8, 0.26, -0.5, 0.24, -0.12],
    ['Z'],
  ];
  const side = (s: 1 | -1): Cmd[] => {
    const d: Cmd[] = [
      ['M', 0.02, -0.06],
      ['C', 0.3, -0.06, 0.48, -0.3, 0.44, -0.6],
      ['C', 0.42, -0.74, 0.46, -0.84, 0.5, -0.92],
      ['C', 0.34, -0.86, 0.18, -0.74, 0.1, -0.56],
      ['C', 0.04, -0.42, 0.0, -0.28, 0.02, -0.06],
      ['Z'],
    ];
    return s === 1 ? d : mirrorX(d);
  };
  const cupBase: Cmd[] = [
    ['M', -0.3, -0.3],
    ['C', -0.3, -0.02, 0.3, -0.02, 0.3, -0.3],
    ['L', 0.3, -0.24],
    ['C', 0.2, 0.0, -0.2, 0.0, -0.3, -0.24],
    ['Z'],
  ];
  const hl: Cmd[] = [
    ['M', 0.2, -0.16], ['Q', 0.36, -0.36, 0.38, -0.62],
    ['M', -0.2, -0.16], ['Q', -0.36, -0.36, -0.38, -0.62],
  ];
  return [
    { role: 'leaf', mode: 'stroke', d: stem, width: 0.06 },
    { role: 'leaf', mode: 'fill', d: leaves.flat(), edge: true },
    { role: 'shade', mode: 'fill', d: back, edge: true },
    { role: 'fill', mode: 'fill', d: [...side(1), ...side(-1)], edge: true },
    { role: 'shade', mode: 'fill', d: cupBase },
    { role: 'tint', mode: 'stroke', d: hl, width: 0.035 },
  ];
}

// Apple blossom: five rounded petals with a blush near the centre and a ring of stamens.
export function appleBlossom(p = { petals: 5, stamens: 10 }): Layer[] {
  const step = TAU / p.petals;
  const petals = radial(petal(0.86, 0.66), p.petals);
  const blush = radial(petal(0.42, 0.3), p.petals);
  const stamenLines: Cmd[] = [];
  const dots: Cmd[] = [];
  for (let i = 0; i < p.stamens; i++) {
    const a = (TAU * i) / p.stamens + step / 4;
    const [x0, y0] = polar(a, 0.12);
    const [x1, y1] = polar(a, 0.33);
    stamenLines.push(['M', x0, y0], ['L', x1, y1]);
    dots.push(...circle(x1, y1, 0.042));
  }
  const veins: Cmd[] = [];
  for (let i = 0; i < p.petals; i++) {
    const a = i * step;
    const [x0, y0] = polar(a, 0.46);
    const [x1, y1] = polar(a, 0.7);
    veins.push(['M', x0, y0], ['L', x1, y1]);
  }
  return [
    { role: 'fill', mode: 'fill', d: petals, edge: true },
    { role: 'blush', mode: 'fill', d: blush },
    { role: 'line', mode: 'stroke', d: veins, width: 0.025 },
    { role: 'line', mode: 'stroke', d: stamenLines, width: 0.022 },
    { role: 'heart', mode: 'fill', d: [...circle(0, 0, 0.12), ...dots] },
  ];
}

