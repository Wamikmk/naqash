// Leaf, tree and grass motifs: chinar leaf, badam, sarav, zambuk, vine.

import { circle, ellipse, leaf, petal, place, polar, radial, scale, smooth, translate, type Cmd, type Layer } from './geom';

const deg = (d: number) => (d * Math.PI) / 180;

// Chinar: the five-pointed leaf of the Kashmir plane tree. Lobe tips and the sinuses between them
// are placed in polar coordinates around the leaf's heart; each lobe side bows outward.
export function chinar(p = { lobes: 5 }): Layer[] {
  const c: [number, number] = [0, 0.08];
  // Angles (0 = up) and radii of tips and sinuses, left to right.
  const tips = [
    [-100, 0.64],
    [-50, 0.9],
    [0, 0.98],
    [50, 0.9],
    [100, 0.64],
  ].slice(5 - p.lobes);
  const sinus = (a: number, b: number) => [(a + b) / 2, 0.4] as const;
  const ring: { a: number; r: number; tip: boolean }[] = [{ a: -150, r: 0.3, tip: false }];
  tips.forEach(([a, r], i) => {
    ring.push({ a, r, tip: true });
    if (i < tips.length - 1) {
      const [sa, sr] = sinus(a, tips[i + 1][0]);
      ring.push({ a: sa, r: sr, tip: false });
    }
  });
  ring.push({ a: 150, r: 0.3, tip: false });
  const pts = ring.map((q) => polar(deg(q.a), q.r, c[0], c[1]));
  const base = polar(Math.PI, 0.2, c[0], c[1]);
  const d: Cmd[] = [['M', base[0], base[1]]];
  const all = [...pts, base];
  let prev = base;
  for (const q of all) {
    // Bow each edge outward from the heart: control point = edge midpoint pushed away from c.
    const mx = (prev[0] + q[0]) / 2;
    const my = (prev[1] + q[1]) / 2;
    const ox = mx - c[0];
    const oy = my - c[1];
    const len = Math.hypot(ox, oy) || 1;
    const edge = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
    const k = 0.12 * edge;
    d.push(['Q', mx + (ox / len) * k, my + (oy / len) * k, q[0], q[1]]);
    prev = q;
  }
  d.push(['Z']);
  const heart = polar(Math.PI, 0.16, c[0], c[1]);
  const veins: Cmd[] = [];
  for (const [a, r] of tips) {
    const [x, y] = polar(deg(a), r * 0.82, c[0], c[1]);
    veins.push(['M', heart[0], heart[1]], ['L', x, y]);
    // Two side veins per lobe.
    for (const t of [0.45, 0.68]) {
      const [mx, my] = polar(deg(a), r * t, c[0], c[1]);
      for (const s of [-1, 1]) {
        const [ex, ey] = polar(deg(a + s * 28), r * (t + 0.16), c[0], c[1]);
        veins.push(['M', mx, my], ['L', ex, ey]);
      }
    }
  }
  const stem: Cmd[] = [['M', heart[0], heart[1]], ['Q', 0.02, 0.6, 0.12, 0.98]];
  return [
    { role: 'shade', mode: 'stroke', d: stem, width: 0.07 },
    { role: 'fill', mode: 'fill', d, edge: true },
    { role: 'shade', mode: 'fill', d: translate(scale(d, 0.62), 0, 0.03) },
    { role: 'tint', mode: 'stroke', d: veins, width: 0.03 },
  ];
}

// Badam: the almond, known abroad as paisley. A round body whose tip curls over to the right,
// with a second almond and a small blossom nested inside.
export function badam(): Layer[] {
  const outer: Cmd[] = [
    ['M', 0.46, -0.92],
    ['C', 0.05, -0.98, -0.74, -0.6, -0.74, 0.12],
    ['C', -0.74, 0.68, -0.32, 0.96, 0.08, 0.96],
    ['C', 0.58, 0.96, 0.82, 0.54, 0.72, 0.12],
    ['C', 0.64, -0.24, 0.24, -0.3, 0.24, -0.56],
    ['C', 0.24, -0.76, 0.38, -0.84, 0.46, -0.92],
    ['Z'],
  ];
  const inner = translate(scale(outer, 0.62), -0.04, 0.16);
  const rim = translate(scale(outer, 0.82), -0.02, 0.07);
  const blossomPetals = place(radial(petal(0.17, 0.13), 5), -0.02, 0.36);
  return [
    { role: 'fill', mode: 'fill', d: outer, edge: true },
    { role: 'tint', mode: 'stroke', d: rim, width: 0.03 },
    { role: 'shade', mode: 'fill', d: inner },
    { role: 'tint', mode: 'fill', d: blossomPetals },
    { role: 'heart', mode: 'fill', d: circle(-0.02, 0.36, 0.05) },
    { role: 'tint', mode: 'fill', d: [...circle(0.02, -0.12, 0.04), ...circle(0.1, -0.3, 0.032), ...circle(0.2, -0.46, 0.026)] },
  ];
}

// Sarav: the cypress, a tall slender tree whose flame tip bows to one side, standing on a small
// mound. The right half is shaded, and rows of small chevrons give it a feathered texture.
export function sarav(): Layer[] {
  const right: [number, number][] = [[0.2, 0.62], [0.25, 0.3], [0.22, -0.1], [0.16, -0.45], [0.1, -0.72], [0.12, -0.88]];
  const left: [number, number][] = [[-0.04, -0.8], [-0.12, -0.5], [-0.2, -0.1], [-0.25, 0.3], [-0.2, 0.62]];
  const tip: [number, number] = [0.22, -1.0];
  const crown = smooth([[0, 0.72], ...right, tip, [0.05, -0.93], ...left], true);
  const shadeHalf = smooth([[0.02, 0.7], ...right, tip, [0.06, -0.9], [0.03, -0.5], [0.02, 0.0], [0.01, 0.4]], true);
  // Half width of the crown at height y (linear between the outline points), for the chevrons.
  const prof = [[0.62, 0.2], [0.3, 0.25], [-0.1, 0.22], [-0.45, 0.16], [-0.72, 0.1]];
  const halfW = (y: number) => {
    for (let i = 0; i < prof.length - 1; i++) {
      const [y0, w0] = prof[i];
      const [y1, w1] = prof[i + 1];
      if (y <= y0 && y >= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
    }
    return 0.1;
  };
  const chevrons: Cmd[] = [];
  for (let y = 0.5; y > -0.7; y -= 0.12) {
    const w = halfW(y) * 0.7;
    chevrons.push(['M', -w, y], ['L', 0, y - 0.09], ['L', w, y]);
  }
  const spine: Cmd[] = [['M', 0, 0.66], ['Q', 0.0, -0.3, 0.1, -0.84]];
  const trunk: Cmd[] = [['M', 0, 0.62], ['L', 0, 0.94]];
  return [
    { role: 'leaf', mode: 'fill', d: ellipse(0, 0.96, 0.3, 0.06), edge: true },
    { role: 'shade', mode: 'stroke', d: trunk, width: 0.1 },
    { role: 'fill', mode: 'fill', d: crown, edge: true },
    { role: 'shade', mode: 'fill', d: shadeHalf },
    { role: 'tint', mode: 'stroke', d: chevrons, width: 0.03 },
    { role: 'shade', mode: 'stroke', d: spine, width: 0.025 },
  ];
}

// Zambuk: a tuft of grass blades fanning from one root, with seed heads on the tallest.
export function zambuk(p = { blades: 7 }): Layer[] {
  const n = p.blades;
  const front: Cmd[] = [];
  const back: Cmd[] = [];
  const seeds: Cmd[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5; // -0.5 .. 0.5
    const a = t * deg(120);
    const len = 1.7 - Math.abs(t) * 1.6;
    const bend = t * 0.5;
    const blade = place(leaf(len, 0.075, bend), 0, 0.9, a);
    (i % 2 === 0 ? front : back).push(...blade);
    if (Math.abs(t) < 0.2) {
      const tip = polar(a + bend * 0.6, len * 0.92, 0, 0.9);
      seeds.push(...circle(tip[0], tip[1], 0.05));
    }
  }
  return [
    { role: 'shade', mode: 'fill', d: back, edge: true },
    { role: 'fill', mode: 'fill', d: front, edge: true },
    { role: 'heart', mode: 'fill', d: seeds },
  ];
}

// Vine: one S-shaped stem with leaves on alternate sides and a curl at each end.
export function vine(p = { leaves: 6 }): Layer[] {
  const P = [
    [-0.82, 0.42],
    [-0.3, -0.62],
    [0.3, 0.62],
    [0.82, -0.42],
  ];
  const bez = (t: number) => {
    const u = 1 - t;
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((j) => k.reduce((s, kk, i) => s + kk * P[i][j], 0)) as [number, number];
  };
  const stem: Cmd[] = [['M', P[0][0], P[0][1]], ['C', P[1][0], P[1][1], P[2][0], P[2][1], P[3][0], P[3][1]]];
  const curl = (x: number, y: number, s: 1 | -1): Cmd[] => [
    ['M', x, y],
    ['Q', x - 0.16 * s, y + 0.02, x - 0.16 * s, y + 0.14 * s],
    ['Q', x - 0.14 * s, y + 0.24 * s, x - 0.06 * s, y + 0.2 * s],
    ['Q', x - 0.02 * s, y + 0.14 * s, x - 0.07 * s, y + 0.12 * s],
  ];
  const leaves: Cmd[] = [];
  const veins: Cmd[] = [];
  for (let i = 0; i < p.leaves; i++) {
    const t = 0.12 + (0.76 * i) / (p.leaves - 1);
    const [x, y] = bez(t);
    const [x2, y2] = bez(t + 0.01);
    const tan = Math.atan2(y2 - y, x2 - x);
    const side = i % 2 === 0 ? -1 : 1;
    // Leaf axis points along the stem, tilted 50 degrees to one side.
    const a = tan + Math.PI / 2 + side * deg(50);
    leaves.push(...place(leaf(0.36, 0.13, 0.08 * side), x, y, a));
    const [vx, vy] = polar(a, 0.26, x, y);
    veins.push(['M', x, y], ['L', vx, vy]);
  }
  return [
    { role: 'shade', mode: 'stroke', d: [...stem, ...curl(P[0][0], P[0][1], 1), ...curl(P[3][0], P[3][1], -1)], width: 0.055 },
    { role: 'fill', mode: 'fill', d: leaves, edge: true },
    { role: 'tint', mode: 'stroke', d: veins, width: 0.025 },
  ];
}
