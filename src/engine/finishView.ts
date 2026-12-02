// Imperative canvas view for the Finish scene (M3). Like PaintView it lives outside Preact so
// pointer moves never re-render UI.
//
// Layers:
//   base  the painting (plus the varnish film during polish)
//   over  varnish step: the fully varnished piece, masked to where the player has spread it
//         polish step: the gloss for the current polish level, plus live sparkles
//   top   pointer target; the mohra stone under the finger
//
// Steps: 'view' (gold pass and read-only), 'varnish', 'polish'.

import type { MotifNode, Piece } from '../game/types';
import { renderPiece, type View } from './render';
import { fromPhys, surfaceFor, traceOutline, type Surface } from './surfaces';
import {
  CoverageGrid,
  drawGloss,
  drawSparkle,
  drawVarnish,
  POLISH_AUTO,
  POLISH_PER_UNIT,
  POLISH_RADIUS,
  VARNISH_AUTO,
  VARNISH_RADIUS,
} from './finish';
import { nodePhys } from '../motifs/draw';
import { symmetryMatrices, applyMat } from './symmetry';

export type FinishStep = 'view' | 'varnish' | 'polish';

interface Spark {
  x: number; // css px
  y: number;
  r: number;
  born: number;
  life: number;
}

export class FinishView {
  readonly base: HTMLCanvasElement;
  readonly over: HTMLCanvasElement;
  readonly top: HTMLCanvasElement;
  onProgress: (coverage: number) => void = () => {};
  onDone: () => void = () => {};

  private piece: Piece;
  private surface: Surface;
  private view: View = { w: 1, h: 1, dpr: 1 };
  private step: FinishStep = 'view';
  private grid: CoverageGrid;
  private mask: HTMLCanvasElement | null = null; // varnish spread so far (alpha)
  private full: HTMLCanvasElement | null = null; // fully varnished piece
  private sparks: Spark[] = [];
  private stone: [number, number] | null = null;
  private last: [number, number] | null = null; // last pointer, surface coords
  private pointerId = -1;
  private raf = 0;
  private dirty = false;
  private finishing = false;
  private ro: ResizeObserver;
  private goldTimer = 0;

  constructor(private host: HTMLElement, piece: Piece, private reducedMotion = false) {
    host.classList.add('paint-host', 'finish-host');
    this.piece = piece;
    this.surface = surfaceFor(piece.objectType);
    this.grid = new CoverageGrid(this.surface);
    this.base = this.layer('base');
    this.over = this.layer('over');
    this.top = this.layer('tip');
    this.top.addEventListener('pointerdown', this.down);
    this.top.addEventListener('pointermove', this.move);
    this.top.addEventListener('pointerup', this.up);
    this.top.addEventListener('pointercancel', this.up);
    this.top.addEventListener('pointerleave', this.leave);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
  }

  destroy() {
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.goldTimer);
    this.top.removeEventListener('pointerdown', this.down);
    this.top.removeEventListener('pointermove', this.move);
    this.top.removeEventListener('pointerup', this.up);
    this.top.removeEventListener('pointercancel', this.up);
    this.top.removeEventListener('pointerleave', this.leave);
    this.host.replaceChildren();
  }

  get coverage() {
    return this.grid.coverage();
  }

  setPiece(p: Piece) {
    this.piece = p;
    this.full = null;
    this.redraw();
  }

  setStep(step: FinishStep) {
    this.step = step;
    this.grid = new CoverageGrid(this.surface);
    this.finishing = false;
    this.sparks = [];
    this.stone = null;
    this.mask = null;
    this.full = null;
    this.top.style.cursor = step === 'view' ? 'default' : step === 'polish' ? 'none' : 'crosshair';
    this.redraw();
    this.onProgress(0);
  }

  // The gold pass: motifs gild one after another in draw order, each with a small flash.
  // render(i) must return the piece with the first i motifs of `ids` gilded.
  playGold(ids: string[], pieceAt: (i: number) => Piece, done: () => void) {
    clearTimeout(this.goldTimer);
    if (this.reducedMotion || ids.length === 0) {
      this.setPiece(pieceAt(ids.length));
      done();
      return;
    }
    const gap = Math.max(45, Math.min(140, 1100 / ids.length));
    let i = 0;
    const tick = () => {
      i++;
      this.setPiece(pieceAt(i));
      const m = this.piece.nodes.find((n): n is MotifNode => n.kind === 'motif' && n.id === ids[i - 1]);
      if (m) this.flashAt(m);
      if (i < ids.length) this.goldTimer = window.setTimeout(tick, gap);
      else this.goldTimer = window.setTimeout(done, 250);
    };
    tick();
  }

  // A sparkle at every symmetry copy of a motif.
  private flashAt(m: MotifNode) {
    const s = this.surface;
    const [u, v] = nodePhys(s, m);
    const now = performance.now();
    const r = Math.min(this.view.h * 0.05, 18) * Math.min(1.6, 0.6 + m.scale * 0.5);
    for (const mat of symmetryMatrices(m.sym)) {
      const [pu, pv] = applyMat(mat, u, v);
      const [x, y] = fromPhys(s, pu, pv);
      this.sparks.push({ x: x * this.view.w, y: y * this.view.h, r, born: now, life: 420 });
    }
    this.kick();
  }

  // ---------- layout ----------

  private layer(name: string) {
    const c = document.createElement('canvas');
    c.className = `layer ${name}`;
    this.host.appendChild(c);
    return c;
  }

  private resize() {
    if (!this.host.isConnected || this.host.clientWidth < 8) return;
    const w = Math.floor(this.host.clientWidth);
    const h = Math.max(1, Math.round(w / this.surface.aspect));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.view.w && h === this.view.h && dpr === this.view.dpr) return;
    this.view = { w, h, dpr };
    this.host.style.height = `${h}px`;
    for (const c of [this.base, this.over, this.top]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    // The spread mask is pixel data at the old size: rebuild it from the grid.
    this.mask = null;
    this.full = null;
    this.redraw();
  }

  private offscreen(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.base.width;
    c.height = this.base.height;
    return c;
  }

  // ---------- drawing ----------

  private redraw() {
    const ctx = this.base.getContext('2d')!;
    renderPiece(ctx, this.piece, this.view);
    if (this.step === 'polish' || this.step === 'view') drawVarnish(ctx, this.surface, this.view, this.piece.finish.varnish);
    if (this.step === 'varnish') this.ensureVarnishLayers();
    this.drawOver();
    this.drawTop();
  }

  private ensureVarnishLayers() {
    if (!this.full) {
      this.full = this.offscreen();
      const fctx = this.full.getContext('2d')!;
      renderPiece(fctx, this.piece, this.view);
      drawVarnish(fctx, this.surface, this.view, 1);
      drawGloss(fctx, this.surface, this.view, 1, 0);
    }
    if (!this.mask) {
      this.mask = this.offscreen();
      // Rebuild from the grid (after a resize): one soft dab per covered cell.
      const g = this.grid;
      for (let r = 0; r < g.rows; r++)
        for (let c = 0; c < g.cols; c++)
          if (g.cells[r * g.cols + c] > 0) this.dab((c + 0.5) / g.cols, (r + 0.5) / g.rows, VARNISH_RADIUS * 0.7);
    }
  }

  private dab(x: number, y: number, radius: number) {
    const ctx = this.mask!.getContext('2d')!;
    const { w, h, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const px = x * w;
    const py = y * h;
    const r = radius * h * 1.25;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
  }

  private drawOver(now = performance.now()) {
    const ctx = this.over.getContext('2d')!;
    const { w, h, dpr } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.over.width, this.over.height);
    if (this.step === 'varnish' && this.full && this.mask) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.full, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(this.mask, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    } else if (this.step === 'polish') {
      drawGloss(ctx, this.surface, this.view, this.piece.finish.varnish, this.grid.coverage());
    } else if (this.step === 'view') {
      drawGloss(ctx, this.surface, this.view, this.piece.finish.varnish, this.piece.finish.polish);
    }
    // Live sparkles, clipped to the object.
    if (this.sparks.length) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      traceOutline(ctx, this.surface, w, h, 0);
      ctx.clip();
      this.sparks = this.sparks.filter((s) => now - s.born < s.life);
      for (const s of this.sparks) {
        const t = (now - s.born) / s.life;
        const a = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7;
        drawSparkle(ctx, s.x, s.y, s.r * (0.6 + 0.4 * Math.sin(Math.PI * t)), a);
      }
      ctx.restore();
    }
  }

  // The mohra: a smooth agate stone under the finger.
  private drawTop() {
    const ctx = this.top.getContext('2d')!;
    const { w, h, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (this.step !== 'polish' || !this.stone) return;
    const [x, y] = [this.stone[0] * w, this.stone[1] * h];
    const r = POLISH_RADIUS * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#e9c98f');
    g.addColorStop(0.45, '#b4733a');
    g.addColorStop(1, '#6b3a1c');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(40,20,5,0.35)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // banding of the agate
    ctx.strokeStyle = 'rgba(255,240,210,0.35)';
    ctx.lineWidth = Math.max(1, r * 0.07);
    for (const k of [0.45, 0.7]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05 * k, r * 0.72 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.3, r * 0.3, r * 0.12, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,245,0.55)';
    ctx.fill();
    ctx.restore();
  }

  private kick() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.dirty && this.step === 'varnish') this.ensureVarnishLayers();
    this.dirty = false;
    this.drawOver(now);
    this.drawTop();
    if (this.sparks.length) this.kick();
  };

  // ---------- input ----------

  private toSurface(e: PointerEvent): [number, number] {
    const r = this.top.getBoundingClientRect();
    return [(e.clientX - r.left) / Math.max(1, r.width), (e.clientY - r.top) / Math.max(1, r.height)];
  }

  private down = (e: PointerEvent) => {
    if (this.step === 'view' || this.finishing || this.pointerId !== -1) return;
    this.pointerId = e.pointerId;
    this.top.setPointerCapture?.(e.pointerId);
    const p = this.toSurface(e);
    this.last = p;
    this.stone = p;
    if (this.step === 'varnish') this.spread(p, p);
    else this.rub(p, p);
    e.preventDefault();
  };

  private move = (e: PointerEvent) => {
    if (this.step === 'polish' && e.pointerType === 'mouse' && this.pointerId === -1) {
      // Show the stone on hover with a mouse, so the player sees what they hold.
      this.stone = this.toSurface(e);
      this.kick();
    }
    if (e.pointerId !== this.pointerId || !this.last) return;
    const events = e.getCoalescedEvents?.() ?? [e];
    for (const ce of events.length ? events : [e]) {
      const p = this.toSurface(ce);
      if (this.step === 'varnish') this.spread(this.last, p);
      else this.rub(this.last, p);
      this.last = p;
    }
    this.stone = this.last;
  };

  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = -1;
    this.last = null;
    if (e.pointerType !== 'mouse') this.stone = null;
    this.kick();
  };

  private leave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && this.pointerId === -1) {
      this.stone = null;
      this.kick();
    }
  };

  private spread(a: [number, number], b: [number, number]) {
    if (this.finishing) return;
    this.ensureVarnishLayers();
    this.grid.addSegment(a[0], a[1], b[0], b[1], VARNISH_RADIUS, 1e9);
    this.grid.add(b[0], b[1], VARNISH_RADIUS, 1);
    // Mask dabs along the segment.
    const len = Math.hypot((b[0] - a[0]) * this.surface.aspect, b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(len / (VARNISH_RADIUS * 0.35)));
    for (let i = a === b ? steps : 1; i <= steps; i++) {
      const t = i / steps;
      this.dab(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, VARNISH_RADIUS);
    }
    this.dirty = true;
    this.kick();
    const cov = this.grid.coverage();
    this.onProgress(cov);
    if (cov >= VARNISH_AUTO) this.completeVarnish();
  }

  // The last thin patches fill in by themselves, with a soft fade.
  completeVarnish() {
    if (this.finishing) return;
    this.finishing = true;
    this.grid.fill();
    this.onProgress(1);
    this.ensureVarnishLayers();
    const ctx = this.mask!.getContext('2d')!;
    const steps = this.reducedMotion ? 1 : 10;
    let i = 0;
    const tick = () => {
      i++;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = i / steps;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, this.mask!.width, this.mask!.height);
      ctx.globalAlpha = 1;
      this.drawOver();
      if (i < steps) this.raf = requestAnimationFrame(tick);
      else {
        this.raf = 0;
        this.onDone();
      }
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(tick);
  }

  private rub(a: [number, number], b: [number, number]) {
    if (this.finishing) return;
    this.grid.addSegment(a[0], a[1], b[0], b[1], POLISH_RADIUS, POLISH_PER_UNIT);
    // Sparkles trail the stone: about one per 0.02 surface heights rubbed.
    const len = Math.hypot((b[0] - a[0]) * this.surface.aspect, b[1] - a[1]);
    const n = this.reducedMotion ? 0 : Math.min(4, Math.floor(len / 0.02 + Math.random()));
    const now = performance.now();
    const { w, h } = this.view;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const d = POLISH_RADIUS * (0.6 + Math.random() * 0.8);
      this.sparks.push({
        x: (b[0] + (Math.cos(ang) * d) / this.surface.aspect) * w,
        y: (b[1] + Math.sin(ang) * d) * h,
        r: h * (0.012 + Math.random() * 0.02),
        born: now,
        life: 380 + Math.random() * 300,
      });
    }
    if (this.sparks.length > 60) this.sparks.splice(0, this.sparks.length - 60);
    this.kick();
    const cov = this.grid.coverage();
    this.onProgress(cov);
    if (cov >= POLISH_AUTO) this.completePolish();
  }

  // Done: a ring of glints across the whole piece, then the step ends.
  completePolish() {
    if (this.finishing) return;
    this.finishing = true;
    this.grid.fill();
    this.onProgress(1);
    this.stone = null;
    if (!this.reducedMotion) {
      const now = performance.now();
      const { w, h } = this.view;
      for (let i = 0; i < 16; i++) {
        const x = 0.15 + Math.random() * 0.7;
        const y = 0.15 + Math.random() * 0.7;
        this.sparks.push({ x: x * w, y: y * h, r: h * (0.025 + Math.random() * 0.03), born: now + i * 35, life: 700 });
      }
    }
    this.kick();
    window.setTimeout(() => this.onDone(), this.reducedMotion ? 0 : 900);
  }
}
