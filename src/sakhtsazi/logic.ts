// Sakhtsazi (M4): making the body from paper pulp. Pure, testable models for each step.
// SPEC 3.1 step 2 and 1.2 point 3: real Sakhtsazi takes days; here it takes about a minute,
// and never more than 90 seconds (every step has a time budget after which "Next" unlocks).
//
// Stage coordinates: the stage is a box STAGE_ASPECT wide and 1 high ("stage units").
// Pointer positions arrive as (sx, sy) in 0..1 across the box. Distances use stage units
// (height = 1), so a circle stays round.
//
// Grade: four steps carry skill (pound, press, saw, smooth). Tear, soak and dry are pure feel.
// mouldGrade = 0.4 + 0.6 x weighted mean, so the roughest finished body is still usable (0.4).

import { CoverageGrid } from '../engine/finish';
import type { Surface } from '../engine/surfaces';

export type StepId = 'tear' | 'soak' | 'pound' | 'press' | 'dry' | 'saw' | 'smooth';

export interface StepDef {
  id: StepId;
  label: string;
  title: string;
  hint: string;
  budgetMs: number; // after this, "Next" unlocks whatever the progress
  min: number; // progress at which "Next" unlocks early
}

export const STAGE_ASPECT = 1.25;

export const STEPS: readonly StepDef[] = [
  { id: 'tear', label: 'Tear', title: 'Tear the paper', hint: 'Swipe across the old paper to tear it into scraps.', budgetMs: 10_000, min: 0.6 },
  { id: 'soak', label: 'Soak', title: 'Soak the scraps', hint: 'Stir the water round and round. The scraps soak for three days.', budgetMs: 8_000, min: 1 },
  { id: 'pound', label: 'Pound', title: 'Pound the pulp', hint: 'Tap the lumps to pound them smooth in the stone mortar.', budgetMs: 15_000, min: 0.6 },
  { id: 'press', label: 'Press', title: 'Press into the mould', hint: 'The pulp is mixed with rice glue. Spread it over the whole mould.', budgetMs: 15_000, min: 0.6 },
  { id: 'dry', label: 'Dry', title: 'Dry in the sun', hint: 'Tap the mould to set it in the sun.', budgetMs: 6_000, min: 1 },
  { id: 'saw', label: 'Saw', title: 'Saw it off the mould', hint: 'Draw the saw along the seam, from one side to the other.', budgetMs: 12_000, min: 0.9 },
  { id: 'smooth', label: 'Smooth', title: 'Smooth with chalk', hint: 'Rub away the bumps with chalk and fine paper.', budgetMs: 15_000, min: 0.5 },
];

export const TOTAL_BUDGET_MS = STEPS.reduce((s, x) => s + x.budgetMs, 0);

export function stepDef(id: StepId): StepDef {
  return STEPS.find((s) => s.id === id)!;
}

// ---------- seeded random ----------

export function rng(seedText: string): () => number {
  let seed = 2166136261;
  for (const ch of seedText) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  return () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
}

// Pointer (0..1 box) to stage units and back.
export const toStage = (sx: number, sy: number): [number, number] => [sx * STAGE_ASPECT, sy];
export const fromStage = (x: number, y: number): [number, number] => [x / STAGE_ASPECT, y];

// ---------- Tear ----------

// A scrap is an axis-aligned rectangle in stage units (drawn with a small tilt).
export interface Scrap {
  x: number;
  y: number;
  w: number;
  h: number;
  tilt: number;
  gen: number; // how many times torn
}

export const TEAR_MIN_SIDE = 0.18; // a scrap whose longer side is under this is small enough
const TEAR_CROSS = 0.6; // a swipe must run this share of the shorter side inside a scrap to tear it

export const splittable = (s: Scrap) => Math.max(s.w, s.h) >= TEAR_MIN_SIDE;

// Splits a scrap needs (and its children need) until every piece is small enough.
export function splitsNeeded(w: number, h: number): number {
  if (Math.max(w, h) < TEAR_MIN_SIDE) return 0;
  return w >= h ? 1 + 2 * splitsNeeded(w / 2, h) : 1 + 2 * splitsNeeded(w, h / 2);
}

// Length of segment (x0,y0)-(x1,y1) inside rect s (Liang-Barsky clipping).
export function lengthInside(s: Pick<Scrap, 'x' | 'y' | 'w' | 'h'>, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x0 - s.x, s.x + s.w - x0, y0 - s.y, s.y + s.h - y0];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return 0;
      continue;
    }
    const r = q[i] / p[i];
    if (p[i] < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return 0;
  }
  return (t1 - t0) * Math.hypot(dx, dy);
}

export class TearModel {
  scraps: Scrap[];
  private _total: number;
  private splits = 0;
  private inside = new Map<Scrap, number>(); // swipe length inside each scrap, this swipe
  private fresh = new Set<Scrap>(); // torn this swipe: not torn again until the next swipe
  private rnd: () => number;

  constructor(seed = 'tear') {
    this.rnd = rng(seed);
    // Three sheets of old paper, side by side.
    const w = 0.3;
    const h = 0.42;
    const gap = (STAGE_ASPECT - 3 * w) / 4;
    this.scraps = [0, 1, 2].map((i) => ({ x: gap + i * (w + gap), y: 0.28 + (i % 2) * 0.05, w, h, tilt: (this.rnd() - 0.5) * 0.12, gen: 0 }));
    this._total = this.scraps.reduce((n, s) => n + splitsNeeded(s.w, s.h), 0);
  }

  get total() {
    return this._total;
  }

  get progress() {
    return this.total ? this.splits / this.total : 1;
  }

  get done() {
    return this.splits >= this.total;
  }

  startSwipe() {
    this.inside.clear();
    this.fresh.clear();
  }

  // One pointer move during a swipe, in stage units. Returns the scraps torn by this move.
  swipe(x0: number, y0: number, x1: number, y1: number): Scrap[] {
    const torn: Scrap[] = [];
    for (const s of [...this.scraps]) {
      if (!splittable(s) || this.fresh.has(s)) continue;
      const len = (this.inside.get(s) ?? 0) + lengthInside(s, x0, y0, x1, y1);
      this.inside.set(s, len);
      if (len >= TEAR_CROSS * Math.min(s.w, s.h)) torn.push(s);
    }
    for (const s of torn) this.split(s);
    return torn;
  }

  private split(s: Scrap) {
    const gap = 0.012;
    const t = 0.45 + this.rnd() * 0.1;
    const kids: Scrap[] =
      s.w >= s.h
        ? [
            { x: s.x - gap / 2, y: s.y, w: s.w * t, h: s.h, tilt: s.tilt + (this.rnd() - 0.5) * 0.2, gen: s.gen + 1 },
            { x: s.x + s.w * t + gap / 2, y: s.y, w: s.w * (1 - t), h: s.h, tilt: s.tilt + (this.rnd() - 0.5) * 0.2, gen: s.gen + 1 },
          ]
        : [
            { x: s.x, y: s.y - gap / 2, w: s.w, h: s.h * t, tilt: s.tilt + (this.rnd() - 0.5) * 0.2, gen: s.gen + 1 },
            { x: s.x, y: s.y + s.h * t + gap / 2, w: s.w, h: s.h * (1 - t), tilt: s.tilt + (this.rnd() - 0.5) * 0.2, gen: s.gen + 1 },
          ];
    const i = this.scraps.indexOf(s);
    this.scraps.splice(i, 1, ...kids);
    for (const k of kids) this.fresh.add(k);
    // A random cut point can leave one child just over the size limit, which would need an
    // extra split the total did not count. Count what is really left instead.
    this.splits++;
    const left = this.scraps.reduce((n, x) => n + (splittable(x) ? splitsNeeded(x.w, x.h) : 0), 0);
    this._total = this.splits + left;
  }
}

// ---------- Soak ----------

export const TUB = { cx: STAGE_ASPECT / 2, cy: 0.55, r: 0.34 };
export const SOAK_PER_UNIT = 0.28; // about three slow circles round the tub
export const SOAK_DAYS = 3;

export class SoakModel {
  progress = 0;
  angle = 0; // the water's swirl, for drawing
  stir(x0: number, y0: number, x1: number, y1: number) {
    if (Math.hypot(x1 - TUB.cx, y1 - TUB.cy) > TUB.r) return;
    const d = Math.hypot(x1 - x0, y1 - y0);
    this.progress = Math.min(1, this.progress + d * SOAK_PER_UNIT);
    // Swirl follows the stir: the sign of the cross product says which way round.
    const cross = (x0 - TUB.cx) * (y1 - TUB.cy) - (y0 - TUB.cy) * (x1 - TUB.cx);
    this.angle += Math.sign(cross) * d * 2.5;
  }
  get days() {
    return Math.min(SOAK_DAYS, Math.floor(this.progress * SOAK_DAYS + 1e-9));
  }
  get done() {
    return this.progress >= 1;
  }
}

// ---------- Pound ----------

export const MORTAR = { cx: STAGE_ASPECT / 2, cy: 0.56, r: 0.36 };
export const LUMP_HP = 2;
export const LUMP_HIT = 0.1; // a tap this close to a lump pounds it

export interface Lump {
  x: number;
  y: number;
  hp: number;
  size: number;
}

export class PoundModel {
  lumps: Lump[] = [];
  readonly total: number;
  private hits = 0;

  constructor(seed = 'pound', count = 8) {
    const rnd = rng(seed);
    for (let tries = 0; this.lumps.length < count && tries < 500; tries++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * MORTAR.r * 0.72;
      const x = MORTAR.cx + Math.cos(a) * d;
      const y = MORTAR.cy + Math.sin(a) * d;
      if (this.lumps.every((l) => Math.hypot(l.x - x, l.y - y) > 0.12)) this.lumps.push({ x, y, hp: LUMP_HP, size: 0.7 + rnd() * 0.6 });
    }
    this.total = this.lumps.length * LUMP_HP;
  }

  // A tap: pounds the nearest live lump within reach. Returns it, or null for a miss.
  tap(x: number, y: number): Lump | null {
    let best: Lump | null = null;
    let bd = LUMP_HIT;
    for (const l of this.lumps) {
      if (l.hp <= 0) continue;
      const d = Math.hypot(l.x - x, l.y - y);
      if (d <= bd) {
        bd = d;
        best = l;
      }
    }
    if (best) {
      best.hp--;
      this.hits++;
    }
    return best;
  }

  get progress() {
    return this.total ? this.hits / this.total : 1;
  }
  get done() {
    return this.hits >= this.total;
  }
}

// ---------- The mould on the stage (press, dry, saw, smooth) ----------

// Where the object's mould sits on the stage, in stage units. Fits height 0.62 or width 1.1.
export function mouldBox(s: Surface): { x: number; y: number; w: number; h: number } {
  const h = Math.min(0.62, 1.1 / s.aspect);
  const w = h * s.aspect;
  return { x: (STAGE_ASPECT - w) / 2, y: 0.2 + (0.62 - h) / 2, w, h };
}

// Stage units to the object's surface coords (0..1 across its box), and the reverse.
export function stageToSurface(s: Surface, x: number, y: number): [number, number] {
  const b = mouldBox(s);
  return [(x - b.x) / b.w, (y - b.y) / b.h];
}

export const PRESS_RADIUS = 0.07; // stage units: a palm of pulp
export const PRESS_PER_UNIT = 7; // pulp laid per unit of swipe; about one pass covers a spot
export const PRESS_AUTO = 0.92;
export const SMOOTH_RADIUS = 0.07;
export const SMOOTH_PER_UNIT = 2.6; // about three rubs over a spot
export const SMOOTH_AUTO = 0.9;

// Coverage over the mould face for press and smooth. Radius is in stage units, converted
// to the object's own units (its height = 1) by the mould box height.
export class MouldCoverage {
  readonly grid: CoverageGrid;
  constructor(readonly surface: Surface, private radius: number, private perUnit: number, rows = 16) {
    this.grid = new CoverageGrid(surface, rows);
  }
  stroke(x0: number, y0: number, x1: number, y1: number) {
    const bh = mouldBox(this.surface).h;
    const [a0, b0] = stageToSurface(this.surface, x0, y0);
    const [a1, b1] = stageToSurface(this.surface, x1, y1);
    // CoverageGrid works in the object's height units; one stage unit is 1 / bh of those.
    this.grid.addSegment(a0, b0, a1, b1, this.radius / bh, this.perUnit * bh);
  }
  dab(x: number, y: number) {
    const bh = mouldBox(this.surface).h;
    const [a, b] = stageToSurface(this.surface, x, y);
    this.grid.add(a, b, this.radius / bh, 0.35);
  }
  get progress() {
    return this.grid.coverage();
  }
  fill() {
    this.grid.fill();
  }
}

// ---------- Dry ----------

export const DRY_MS = 2400;

// ---------- Saw ----------

// The seam runs straight across the middle of the mould (y = 0.5 in surface coords), edge to edge.
export const SAW_BINS = 24;
export const SAW_TOL = 0.12; // object heights: farther than this from the seam does not cut
export const SAW_PERFECT = 0.015; // mean deviation at or under this scores 1
export const SAW_WORST = 0.1; // at or over this scores 0

export class SawModel {
  readonly bins = new Uint8Array(SAW_BINS);
  private devSum = 0;
  private lenSum = 0;
  constructor(readonly surface: Surface) {}

  // A saw move from one stage point to the next.
  cut(x0: number, y0: number, x1: number, y1: number) {
    const s = this.surface;
    const [a0, b0] = stageToSurface(s, x0, y0);
    const [a1, b1] = stageToSurface(s, x1, y1);
    const len = Math.hypot((a1 - a0) * s.aspect, b1 - b0);
    if (len === 0) return;
    const steps = Math.max(1, Math.ceil(len / 0.01));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const a = a0 + (a1 - a0) * t;
      const b = b0 + (b1 - b0) * t;
      const dev = Math.abs(b - 0.5);
      if (a < 0 || a > 1) continue;
      // Deviation counts only while the saw is near the seam; wandering far off it just stops cutting.
      if (dev > SAW_TOL * 2) continue;
      this.devSum += Math.min(dev, SAW_TOL) * (len / steps);
      this.lenSum += len / steps;
      if (dev <= SAW_TOL) this.bins[Math.min(SAW_BINS - 1, Math.floor(a * SAW_BINS))] = 1;
    }
  }

  get progress() {
    let n = 0;
    for (const b of this.bins) n += b;
    return n / SAW_BINS;
  }

  get meanDev() {
    return this.lenSum ? this.devSum / this.lenSum : SAW_TOL;
  }

  // Accuracy: 1 on the line, 0 when it wandered SAW_WORST on average.
  get score() {
    const d = this.meanDev;
    return Math.max(0, Math.min(1, 1 - (d - SAW_PERFECT) / (SAW_WORST - SAW_PERFECT)));
  }
}

// ---------- Grade ----------

export type SkillStep = 'pound' | 'press' | 'saw' | 'smooth';
export type Scores = Record<SkillStep, number>;

export const WEIGHTS: Scores = { pound: 0.3, press: 0.3, saw: 0.15, smooth: 0.25 };
export const GRADE_FLOOR = 0.4;

export function mouldGrade(sc: Scores): number {
  let g = 0;
  for (const k of Object.keys(WEIGHTS) as SkillStep[]) g += WEIGHTS[k] * Math.max(0, Math.min(1, sc[k]));
  return Math.round((GRADE_FLOOR + (1 - GRADE_FLOOR) * g) * 100) / 100;
}

export function gradeLabel(g: number): string {
  if (g >= 0.95) return 'Flawless';
  if (g >= 0.85) return 'Fine';
  if (g >= 0.7) return 'Good';
  return 'Rough';
}

const ADVICE: Record<SkillStep, string> = {
  pound: 'Pound every lump for an even pulp.',
  press: 'Press the pulp right to the edges of the mould.',
  saw: 'Keep the saw on the seam line.',
  smooth: 'Rub out the last bumps with chalk.',
};

// One line of feedback: the weakest skill step, or praise when all are strong.
export function gradeLine(sc: Scores): string {
  const order: SkillStep[] = ['pound', 'press', 'saw', 'smooth'];
  let worst = order[0];
  for (const k of order) if (sc[k] < sc[worst]) worst = k;
  if (sc[worst] >= 0.95) return 'A body fit for the finest naqash.';
  return `Next time: ${ADVICE[worst].charAt(0).toLowerCase()}${ADVICE[worst].slice(1)}`;
}

// The best body so far is used when the player skips Sakhtsazi.
export function recordRun(prev: { runs: number; best: number } | undefined, grade: number) {
  return { runs: (prev?.runs ?? 0) + 1, best: Math.max(prev?.best ?? 0, grade) };
}
