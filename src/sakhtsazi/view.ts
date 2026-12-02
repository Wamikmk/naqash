// Imperative canvas view for Sakhtsazi (M4). Like PaintView and FinishView it lives outside
// Preact, so pointer moves never re-render UI. One canvas: the stage is redrawn per frame
// while something changes (cheap: a few dozen shapes).

import { traceOutline, type Surface } from '../engine/surfaces';
import {
  DRY_MS,
  LUMP_HP,
  MORTAR,
  mouldBox,
  MouldCoverage,
  PoundModel,
  PRESS_AUTO,
  PRESS_PER_UNIT,
  PRESS_RADIUS,
  rng,
  SawModel,
  SMOOTH_AUTO,
  SMOOTH_PER_UNIT,
  SMOOTH_RADIUS,
  SoakModel,
  SOAK_DAYS,
  STAGE_ASPECT,
  TearModel,
  toStage,
  TUB,
  type StepId,
} from './logic';

const C = {
  benchA: '#c39466',
  benchB: '#a1724a',
  grain: 'rgba(80, 45, 20, 0.10)',
  paper: '#efe8d8',
  print: 'rgba(90, 84, 72, 0.45)',
  water: '#86a3aa',
  waterDeep: '#6c8b93',
  tub: '#7a5230',
  stone: '#9a968e',
  stoneDark: '#77736c',
  wet: '#bcb4a5',
  dry: '#ede3cc',
  mould: '#8a5a33',
  mouldDark: '#5f3b1f',
  sun: 'rgba(255, 226, 150, 0.55)',
  seam: '#5a3a22',
};

export class SakhtsaziView {
  readonly canvas: HTMLCanvasElement;
  onProgress: (p: number) => void = () => {};
  onDone: () => void = () => {};

  private step: StepId = 'tear';
  private w = 1;
  private h = 1;
  private dpr = 1;
  private raf = 0;
  private ro: ResizeObserver;
  private pointerId = -1;
  private last: [number, number] | null = null; // stage units
  private tool: [number, number] | null = null; // where to draw the hand tool
  private doneFired = false;
  private animUntil = 0;

  private tear = new TearModel();
  private soak = new SoakModel();
  private pound = new PoundModel();
  private press: MouldCoverage;
  private smooth: MouldCoverage;
  private saw: SawModel;
  private dryStart = 0;
  private dryP = 0;
  private sawDoneAt = 0;
  private hit: { x: number; y: number; t: number } | null = null;
  private trail: [number, number][] = [];
  private bumps: [number, number, number][]; // surface coords + size, for the smooth step
  private floaters: [number, number, number][]; // scraps floating in the tub: angle, radius, tilt

  constructor(private host: HTMLElement, private surface: Surface, seed: string, private reducedMotion = false) {
    host.classList.add('stage-host');
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'stage';
    this.canvas.setAttribute('data-testid', 'sakhtsazi-canvas');
    host.appendChild(this.canvas);
    this.tear = new TearModel(`${seed}:tear`);
    this.pound = new PoundModel(`${seed}:pound`);
    this.press = new MouldCoverage(surface, PRESS_RADIUS, PRESS_PER_UNIT);
    this.smooth = new MouldCoverage(surface, SMOOTH_RADIUS, SMOOTH_PER_UNIT);
    this.saw = new SawModel(surface);
    const r = rng(`${seed}:bumps`);
    this.bumps = [];
    for (let i = 0; i < 90; i++) this.bumps.push([r(), r(), 0.5 + r() * 0.8]);
    this.floaters = [];
    for (let i = 0; i < 14; i++) this.floaters.push([r() * Math.PI * 2, 0.2 + r() * 0.7, r() * Math.PI]);
    this.canvas.addEventListener('pointerdown', this.down);
    this.canvas.addEventListener('pointermove', this.move);
    this.canvas.addEventListener('pointerup', this.up);
    this.canvas.addEventListener('pointercancel', this.up);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
  }

  destroy() {
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
    this.host.replaceChildren();
  }

  setStep(step: StepId) {
    this.step = step;
    this.doneFired = false;
    this.tool = null;
    this.trail = [];
    this.canvas.style.cursor = step === 'press' || step === 'smooth' || step === 'saw' ? 'none' : 'pointer';
    this.kick();
    this.onProgress(this.progress);
  }

  get progress(): number {
    switch (this.step) {
      case 'tear': return this.tear.progress;
      case 'soak': return this.soak.progress;
      case 'pound': return this.pound.progress;
      case 'press': return this.press.progress;
      case 'dry': return this.dryP;
      case 'saw': return this.saw.progress;
      case 'smooth': return this.smooth.progress;
    }
  }

  // Skill score of a step, read when the player leaves it.
  scoreOf(step: StepId): number {
    if (step === 'pound') return this.pound.progress;
    if (step === 'press') return this.press.progress >= PRESS_AUTO ? 1 : this.press.progress;
    if (step === 'saw') return this.saw.score;
    if (step === 'smooth') return this.smooth.progress >= SMOOTH_AUTO ? 1 : this.smooth.progress;
    return 1;
  }

  // ---------- layout ----------

  private resize() {
    if (!this.host.isConnected || this.host.clientWidth < 8) return;
    const w = Math.floor(this.host.clientWidth);
    const h = Math.round(w / STAGE_ASPECT);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    Object.assign(this, { w, h, dpr });
    this.host.style.height = `${h}px`;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.draw(performance.now());
  }

  private kick() {
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.step === 'dry' && this.dryStart) {
      const p = Math.min(1, (now - this.dryStart) / DRY_MS);
      if (p !== this.dryP) {
        this.dryP = p;
        this.onProgress(p);
      }
      if (p >= 1) this.finishStep();
      else this.animUntil = Math.max(this.animUntil, now + 50);
    }
    this.draw(now);
    if (now < this.animUntil) this.kick();
  };

  private animate(ms: number) {
    this.animUntil = Math.max(this.animUntil, performance.now() + (this.reducedMotion ? 0 : ms));
    this.kick();
  }

  private finishStep() {
    if (this.doneFired) return;
    this.doneFired = true;
    this.onProgress(this.progress);
    this.onDone();
  }

  // ---------- input ----------

  private toStagePt(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return toStage((e.clientX - r.left) / Math.max(1, r.width), (e.clientY - r.top) / Math.max(1, r.height));
  }

  private down = (e: PointerEvent) => {
    if (this.doneFired || this.pointerId !== -1) return;
    this.pointerId = e.pointerId;
    this.canvas.setPointerCapture?.(e.pointerId);
    const p = this.toStagePt(e);
    this.last = p;
    this.tool = p;
    if (this.step === 'tear') {
      this.tear.startSwipe();
      this.trail = [p];
    } else if (this.step === 'pound') {
      if (this.pound.tap(p[0], p[1])) this.onProgress(this.pound.progress);
      this.hit = { x: p[0], y: p[1], t: performance.now() };
      this.animate(220);
      if (this.pound.done) this.finishStep();
    } else if (this.step === 'press') {
      this.press.dab(p[0], p[1]);
      this.afterCover(this.press, PRESS_AUTO);
    } else if (this.step === 'dry') {
      if (!this.dryStart) this.startDry(); // a tap anywhere is fine for small hands
    }
    this.kick();
  };

  private move = (e: PointerEvent) => {
    const p = this.toStagePt(e);
    if (this.step === 'press' || this.step === 'smooth' || this.step === 'saw') {
      this.tool = p;
      this.kick();
    }
    if (e.pointerId !== this.pointerId || !this.last || this.doneFired) return;
    const [x0, y0] = this.last;
    const [x1, y1] = p;
    this.last = p;
    if (this.step === 'tear') {
      this.trail.push(p);
      if (this.trail.length > 24) this.trail.shift();
      if (this.tear.swipe(x0, y0, x1, y1).length) this.onProgress(this.tear.progress);
      if (this.tear.done) this.finishStep();
      this.animate(250);
    } else if (this.step === 'soak') {
      this.soak.stir(x0, y0, x1, y1);
      this.onProgress(this.soak.progress);
      if (this.soak.done) this.finishStep();
    } else if (this.step === 'press') {
      this.press.stroke(x0, y0, x1, y1);
      this.afterCover(this.press, PRESS_AUTO);
    } else if (this.step === 'smooth') {
      this.smooth.stroke(x0, y0, x1, y1);
      this.afterCover(this.smooth, SMOOTH_AUTO);
    } else if (this.step === 'saw') {
      this.saw.cut(x0, y0, x1, y1);
      this.onProgress(this.saw.progress);
      if (this.saw.progress >= 1) this.endSaw();
    }
    this.kick();
  };

  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = -1;
    this.last = null;
    if (this.step === 'tear') this.animate(250);
    this.kick();
  };

  private afterCover(c: MouldCoverage, auto: number) {
    if (c.progress >= auto) {
      c.fill();
      this.finishStep();
    } else this.onProgress(c.progress);
  }

  private startDry() {
    this.dryStart = performance.now();
    this.animate(DRY_MS + 100);
  }

  // The saw ran the whole seam: the halves part and are glued back together, then the step ends.
  private endSaw() {
    if (this.sawDoneAt) return;
    this.sawDoneAt = performance.now();
    this.tool = null;
    if (this.reducedMotion) return this.finishStep();
    this.animate(800);
    setTimeout(() => this.finishStep(), 800);
  }

  // "Next" pressed before a step ended itself. Saw: the halves still part and rejoin.
  // Dry: drying starts (and ends by itself). Returns true when the step will end on its own.
  nudge(): boolean {
    if (this.step === 'saw') {
      this.endSaw();
      return true;
    }
    if (this.step === 'dry') {
      if (!this.dryStart) this.startDry();
      return true;
    }
    return false;
  }

  // ---------- drawing ----------

  private draw(now: number) {
    const ctx = this.canvas.getContext('2d')!;
    const { w, h, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Stage units -> px: one unit = h px.
    ctx.scale(h, h);
    this.drawBench(ctx);
    switch (this.step) {
      case 'tear': this.drawTear(ctx); break;
      case 'soak': this.drawSoak(ctx); break;
      case 'pound': this.drawPound(ctx, now); break;
      case 'press': this.drawPress(ctx); break;
      case 'dry': this.drawDry(ctx); break;
      case 'saw': this.drawSaw(ctx, now); break;
      case 'smooth': this.drawSmooth(ctx); break;
    }
  }

  private drawBench(ctx: CanvasRenderingContext2D) {
    const g = ctx.createLinearGradient(0, 0, 0, 1);
    g.addColorStop(0, C.benchA);
    g.addColorStop(1, C.benchB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_ASPECT, 1);
    ctx.strokeStyle = C.grain;
    ctx.lineWidth = 0.006;
    for (let i = 0; i < 9; i++) {
      const y = 0.06 + i * 0.115;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(0.4, y + 0.02, 0.8, y - 0.025, STAGE_ASPECT, y + 0.01);
      ctx.stroke();
    }
  }

  private drawTear(ctx: CanvasRenderingContext2D) {
    for (const s of this.tear.scraps) {
      ctx.save();
      ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
      ctx.rotate(s.tilt);
      ctx.fillStyle = 'rgba(60,35,15,0.18)';
      ctx.fillRect(-s.w / 2 + 0.006, -s.h / 2 + 0.008, s.w, s.h);
      ctx.fillStyle = C.paper;
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      // Lines of old print.
      ctx.fillStyle = C.print;
      for (let y = -s.h / 2 + 0.03; y < s.h / 2 - 0.015; y += 0.03) ctx.fillRect(-s.w / 2 + 0.02, y, Math.max(0, s.w - 0.04), 0.008);
      ctx.restore();
    }
    if (this.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.7)';
      ctx.lineWidth = 0.012;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(...this.trail[0]);
      for (const p of this.trail) ctx.lineTo(...p);
      ctx.stroke();
    }
  }

  private drawSoak(ctx: CanvasRenderingContext2D) {
    const { cx, cy, r } = TUB;
    const p = this.soak.progress;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 0.02, r + 0.04, r + 0.04, 0, 0, Math.PI * 2);
    ctx.fillStyle = C.tub;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, mix(C.water, C.wet, p * 0.8));
    g.addColorStop(1, mix(C.waterDeep, C.wet, p * 0.6));
    ctx.fillStyle = g;
    ctx.fill();
    // Swirl lines.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 0.008;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.35 + k * 0.22), this.soak.angle + k, this.soak.angle + k + 1.6);
      ctx.stroke();
    }
    // Scraps soften into pulp as they soak: smaller and greyer.
    for (const [a0, d, tilt] of this.floaters) {
      const a = a0 + this.soak.angle * (0.6 + d * 0.4);
      const x = cx + Math.cos(a) * d * r * 0.85;
      const y = cy + Math.sin(a) * d * r * 0.85;
      const s = 0.06 * (1 - p * 0.55);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt + a);
      ctx.fillStyle = mix(C.paper, C.wet, p);
      ctx.globalAlpha = 1 - p * 0.4;
      ctx.fillRect(-s / 2, -s * 0.35, s, s * 0.7);
      ctx.restore();
    }
    ctx.restore();
    // Day dial: three suns, one lights up for each day of soaking.
    const days = this.soak.days;
    for (let i = 0; i < SOAK_DAYS; i++) {
      const x = STAGE_ASPECT / 2 + (i - 1) * 0.1;
      ctx.beginPath();
      ctx.arc(x, 0.09, 0.03, 0, Math.PI * 2);
      ctx.fillStyle = i < days ? '#f2c14e' : 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
  }

  private drawPound(ctx: CanvasRenderingContext2D, now: number) {
    const { cx, cy, r } = MORTAR;
    ctx.beginPath();
    ctx.arc(cx, cy + 0.02, r + 0.05, 0, Math.PI * 2);
    ctx.fillStyle = C.stoneDark;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.03, 0, Math.PI * 2);
    ctx.fillStyle = C.stone;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = mix(C.wet, C.dry, this.pound.progress * 0.5);
    ctx.fill();
    for (const l of this.pound.lumps) {
      if (l.hp <= 0) continue;
      const s = 0.035 * l.size * (0.55 + 0.45 * (l.hp / LUMP_HP));
      ctx.beginPath();
      ctx.arc(l.x + s * 0.2, l.y + s * 0.25, s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(70,60,50,0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(l.x, l.y, s, 0, Math.PI * 2);
      ctx.fillStyle = l.hp === LUMP_HP ? '#d9d1c1' : '#cbc3b3';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(l.x - s * 0.3, l.y - s * 0.35, s * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
    }
    // The pestle comes down where the player tapped.
    if (this.hit && now - this.hit.t < 220 && !this.reducedMotion) {
      const t = (now - this.hit.t) / 220;
      const lift = Math.abs(Math.sin(Math.PI * t)) * 0.06;
      drawPestle(ctx, this.hit.x, this.hit.y - lift);
    } else if (this.hit && this.reducedMotion) drawPestle(ctx, this.hit.x, this.hit.y);
  }

  private mouldFrame(ctx: CanvasRenderingContext2D, fn: (w: number, h: number) => void) {
    const b = mouldBox(this.surface);
    ctx.save();
    ctx.translate(b.x, b.y);
    fn(b.w, b.h);
    ctx.restore();
  }

  private drawMould(ctx: CanvasRenderingContext2D) {
    this.mouldFrame(ctx, (w, h) => {
      ctx.save();
      ctx.translate(0.008, 0.014);
      traceOutline(ctx, this.surface, w, h, -0.015);
      ctx.fillStyle = 'rgba(50,25,10,0.3)';
      ctx.fill();
      ctx.restore();
      traceOutline(ctx, this.surface, w, h, -0.015);
      ctx.fillStyle = C.mould;
      ctx.fill();
      traceOutline(ctx, this.surface, w, h, 0.01);
      ctx.fillStyle = C.mouldDark;
      ctx.fill();
    });
  }

  private drawPress(ctx: CanvasRenderingContext2D) {
    this.drawMould(ctx);
    const g = this.press.grid;
    this.mouldFrame(ctx, (w, h) => {
      traceOutline(ctx, this.surface, w, h, 0);
      ctx.save();
      ctx.clip();
      const cw = w / g.cols;
      const ch = h / g.rows;
      for (let r = 0; r < g.rows; r++)
        for (let c = 0; c < g.cols; c++) {
          const v = g.cells[r * g.cols + c];
          if (v <= 0) continue;
          ctx.globalAlpha = Math.min(1, v * 1.1);
          ctx.fillStyle = C.wet;
          ctx.beginPath();
          ctx.arc((c + 0.5) * cw, (r + 0.5) * ch, Math.max(cw, ch) * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      ctx.restore();
    });
    if (this.tool) drawHand(ctx, this.tool[0], this.tool[1], PRESS_RADIUS);
  }

  private drawDry(ctx: CanvasRenderingContext2D) {
    const p = this.dryP;
    // Sun patch from a window.
    ctx.beginPath();
    ctx.ellipse(STAGE_ASPECT * 0.5, 0.52, 0.55, 0.4, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = this.dryStart ? C.sun : 'rgba(255, 226, 150, 0.25)';
    ctx.fill();
    this.drawMould(ctx);
    this.mouldFrame(ctx, (w, h) => {
      traceOutline(ctx, this.surface, w, h, 0);
      ctx.fillStyle = mix(C.wet, C.dry, p);
      ctx.fill();
      // Steam rises while it dries.
      if (this.dryStart && p < 1 && !this.reducedMotion) {
        ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - p)})`;
        ctx.lineWidth = 0.01;
        const t = performance.now() / 400;
        for (let i = 0; i < 3; i++) {
          const x = w * (0.3 + i * 0.2);
          ctx.beginPath();
          ctx.moveTo(x, h * 0.2);
          ctx.bezierCurveTo(x + 0.03 * Math.sin(t + i), -0.02, x - 0.03, -0.06, x + 0.02 * Math.sin(t * 1.3 + i), -0.12);
          ctx.stroke();
        }
      }
    });
    // Day counter.
    const days = this.dryStart ? Math.min(3, Math.floor(p * 3 + 1e-9)) : 0;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(STAGE_ASPECT / 2 + (i - 1) * 0.1, 0.09, 0.03, 0, Math.PI * 2);
      ctx.fillStyle = i < days ? '#f2c14e' : 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
  }

  private drawSaw(ctx: CanvasRenderingContext2D, now: number) {
    const b = mouldBox(this.surface);
    // After the cut, the halves part and come back together.
    let gap = 0;
    if (this.sawDoneAt && !this.reducedMotion) {
      const t = Math.min(1, (now - this.sawDoneAt) / 800);
      gap = Math.sin(Math.PI * t) * 0.06;
    }
    for (const half of [0, 1]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, half ? b.y + b.h / 2 : 0, STAGE_ASPECT, half ? 1 : b.y + b.h / 2);
      ctx.clip();
      ctx.translate(0, half ? gap / 2 : -gap / 2);
      this.mouldFrame(ctx, (w, h) => {
        traceOutline(ctx, this.surface, w, h, -0.015);
        ctx.fillStyle = C.mouldDark;
        ctx.fill();
        traceOutline(ctx, this.surface, w, h, 0);
        ctx.fillStyle = C.dry;
        ctx.fill();
      });
      ctx.restore();
    }
    // The seam: dashed where still to cut, a dark line where cut.
    const y = b.y + b.h / 2;
    ctx.lineWidth = 0.008;
    ctx.setLineDash([0.02, 0.016]);
    ctx.strokeStyle = 'rgba(90,58,34,0.7)';
    ctx.beginPath();
    ctx.moveTo(b.x, y);
    ctx.lineTo(b.x + b.w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = C.seam;
    ctx.lineWidth = 0.01;
    const bins = this.saw.bins;
    for (let i = 0; i < bins.length; i++) {
      if (!bins[i]) continue;
      ctx.beginPath();
      ctx.moveTo(b.x + (b.w * i) / bins.length, y);
      ctx.lineTo(b.x + (b.w * (i + 1)) / bins.length, y);
      ctx.stroke();
    }
    if (this.tool && !this.sawDoneAt) drawSawBlade(ctx, this.tool[0], this.tool[1]);
  }

  private drawSmooth(ctx: CanvasRenderingContext2D) {
    const g = this.smooth.grid;
    this.mouldFrame(ctx, (w, h) => {
      traceOutline(ctx, this.surface, w, h, 0);
      ctx.fillStyle = C.dry;
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Bumps fade as the chalk passes over them.
      for (const [bx, by, sz] of this.bumps) {
        const c = Math.min(g.cols - 1, Math.floor(bx * g.cols));
        const r = Math.min(g.rows - 1, Math.floor(by * g.rows));
        const a = 1 - g.cells[r * g.cols + c];
        if (a <= 0.02) continue;
        const rad = 0.012 * sz;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(bx * w + rad * 0.4, by * h + rad * 0.5, rad, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(120,100,70,0.45)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(bx * w, by * h, rad, 0, Math.PI * 2);
        ctx.fillStyle = '#f7efdc';
        ctx.fill();
      }
      ctx.restore();
    });
    if (this.tool) drawChalk(ctx, this.tool[0], this.tool[1]);
  }
}

// ---------- small drawings ----------

function drawPestle(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.35);
  ctx.fillStyle = 'rgba(40,30,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(0.01, 0.01, 0.045, 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(-0.04, 0, 0.04, 0);
  g.addColorStop(0, '#6d6a64');
  g.addColorStop(0.5, '#b1ada5');
  g.addColorStop(1, '#5e5b55');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-0.04, 0);
  ctx.lineTo(-0.028, -0.32);
  ctx.lineTo(0.028, -0.32);
  ctx.lineTo(0.04, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHand(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 245, 225, 0.25)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 245, 225, 0.8)';
  ctx.lineWidth = 0.005;
  ctx.stroke();
}

function drawChalk(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.4);
  ctx.fillStyle = 'rgba(60,40,20,0.25)';
  ctx.fillRect(-0.05 + 0.006, -0.028 + 0.008, 0.1, 0.056);
  ctx.fillStyle = '#fbf8f0';
  ctx.fillRect(-0.05, -0.028, 0.1, 0.056);
  ctx.fillStyle = 'rgba(200,190,170,0.6)';
  ctx.fillRect(-0.05, 0.014, 0.1, 0.014);
  ctx.restore();
}

function drawSawBlade(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  // Blade to the left of the cutting point, handle beyond it.
  ctx.fillStyle = '#c9ccd0';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 0; i <= 10; i++) ctx.lineTo(-i * 0.016, i % 2 ? 0.01 : 0);
  ctx.lineTo(-0.16, -0.05);
  ctx.lineTo(0, -0.05);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(-0.21, -0.065, 0.06, 0.06);
  ctx.restore();
}

// Mix two #rrggbb colours.
function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
}

