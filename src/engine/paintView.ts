// Imperative canvas view for the Paint scene. Lives outside Preact on purpose: pointer moves must
// never trigger a UI re-render, or painting drops frames on phones.
//
// Four stacked canvases:
//   base   committed scene graph (redrawn only when the graph changes)
//   guide  symmetry axes
//   live   the settled part of the stroke being drawn, painted incrementally: each frame adds only
//          the new segments for each symmetry copy, so cost per frame stays flat however long
//          the stroke gets
//   tip    the last few segments, which can still change (end taper); cleared and redrawn each frame
// On commit the live layer already holds the right pixels, so it is copied onto base in one
// drawImage instead of re-rasterising the whole stroke (which cost a dropped frame on long strokes).

import type { Piece, StrokeNode, Symmetry } from '../game/types';
import { pigmentCss } from '../content/pigments';
import { DEFAULT_STABILIZER, finalizeStroke, Stabilizer, TAPER_OUT, taperOut, type StabilizerOptions } from './brush';
import { drawGuides, drawStroke, drawStrokeRange, forEachCopy, renderPiece, type View } from './render';
import { contains, surfaceFor, tracePaintArea, type Surface } from './surfaces';
import { newId } from '../game/types';

export interface BrushSettings {
  color: string;
  width: number;
}

export class PaintView {
  readonly base: HTMLCanvasElement;
  readonly guide: HTMLCanvasElement;
  readonly live: HTMLCanvasElement;
  readonly tip: HTMLCanvasElement;
  onCommit: (n: StrokeNode) => void = () => {};

  private piece: Piece | null = null;
  private surface: Surface = surfaceFor('plate');
  private view: View = { w: 1, h: 1, dpr: 1 };
  private sym: Symmetry = { fold: 1, mirror: false };
  private brush: BrushSettings = { color: 'gold', width: 0.009 };
  private stabOpts: StabilizerOptions = DEFAULT_STABILIZER;
  private showGuides = true;

  private stab: Stabilizer | null = null;
  private pointerId = -1;
  private rect: DOMRect | null = null;
  private drawn = 0; // segments already painted on the live layer
  private justCommitted: string | null = null; // node already on the base layer via the live blit
  private raf = 0;
  private ro: ResizeObserver;

  constructor(private host: HTMLElement) {
    host.classList.add('paint-host');
    this.base = this.layer('base');
    this.guide = this.layer('guide');
    this.live = this.layer('live');
    this.tip = this.layer('tip');
    this.tip.addEventListener('pointerdown', this.down);
    this.tip.addEventListener('pointermove', this.move);
    this.tip.addEventListener('pointerup', this.up);
    this.tip.addEventListener('pointercancel', this.cancel);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
  }

  destroy() {
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    this.tip.removeEventListener('pointerdown', this.down);
    this.tip.removeEventListener('pointermove', this.move);
    this.tip.removeEventListener('pointerup', this.up);
    this.tip.removeEventListener('pointercancel', this.cancel);
    this.host.replaceChildren();
  }

  setPiece(next: Piece) {
    const prev = this.piece;
    this.piece = next;
    const sameObject = prev?.objectType === next.objectType;
    if (!sameObject) {
      this.surface = surfaceFor(next.objectType);
      this.resize();
      return;
    }
    // Fast path: exactly one stroke appended (the normal case after a commit). Draw just that node.
    const appended =
      prev!.baseColor === next.baseColor &&
      next.nodes.length === prev!.nodes.length + 1 &&
      prev!.nodes.every((n, i) => n === next.nodes[i]);
    const last = next.nodes[next.nodes.length - 1];
    const blitted = this.justCommitted;
    this.justCommitted = null;
    if (appended && last.id === blitted) return; // already on base from the live layer
    if (appended && last.kind === 'stroke') return this.drawCommitted(last);
    this.redraw();
    if (prev!.baseColor !== next.baseColor) this.drawGuideLayer(); // guide colour follows the base
  }

  setSymmetry(sym: Symmetry) {
    this.sym = sym;
    this.drawGuideLayer();
  }

  setGuides(on: boolean) {
    this.showGuides = on;
    this.drawGuideLayer();
  }

  setBrush(b: BrushSettings) {
    this.brush = b;
  }

  setStabilizer(o: StabilizerOptions) {
    this.stabOpts = o;
  }

  get viewSize(): View {
    return this.view;
  }

  private layer(name: string) {
    const c = document.createElement('canvas');
    c.className = `layer ${name}`;
    this.host.appendChild(c);
    return c;
  }

  private resize() {
    // The observer can fire while the scene is being torn down (width 0): nothing to draw then.
    if (!this.host.isConnected || this.host.clientWidth < 8) return;
    const w = Math.floor(this.host.clientWidth);
    const h = Math.max(1, Math.round(w / this.surface.aspect));
    const dpr = Math.min(window.devicePixelRatio || 1, 2); // cap: 3x screens cost 2.25x pixels for little gain
    this.view = { w, h, dpr };
    this.host.style.height = `${h}px`;
    for (const c of [this.base, this.guide, this.live, this.tip]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    this.redraw();
    this.drawGuideLayer();
  }

  private redraw() {
    if (!this.piece) return;
    renderPiece(this.base.getContext('2d')!, this.piece, this.view);
  }

  private drawCommitted(n: StrokeNode) {
    const ctx = this.base.getContext('2d')!;
    const { w, h, dpr } = this.view;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tracePaintArea(ctx, this.surface, w, h);
    ctx.clip();
    drawStroke(ctx, n, this.view);
    ctx.restore();
  }

  private drawGuideLayer() {
    const ctx = this.guide.getContext('2d')!;
    if (!this.showGuides) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.guide.width, this.guide.height);
      return;
    }
    const light = this.piece?.baseColor === 'white' || this.piece?.baseColor === 'ochre' || this.piece?.baseColor === 'silver';
    drawGuides(ctx, this.surface, this.sym, this.view, light ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.35)');
  }

  private toSurface(e: PointerEvent): [number, number] {
    const r = this.rect!;
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  private down = (e: PointerEvent) => {
    if (this.pointerId !== -1 || !this.piece || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.rect = this.tip.getBoundingClientRect();
    const [x, y] = this.toSurface(e);
    if (!contains(this.surface, x, y)) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    this.tip.setPointerCapture(e.pointerId);
    this.stab = new Stabilizer(this.surface, { ...this.stabOpts, realPressure: e.pointerType === 'pen' });
    this.stab.push(x, y, e.pressure, e.timeStamp);
    this.drawn = 0;
    for (const c of [this.live, this.tip]) {
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.setTransform(this.view.dpr, 0, 0, this.view.dpr, 0, 0);
      tracePaintArea(ctx, this.surface, this.view.w, this.view.h);
      ctx.clip();
      ctx.strokeStyle = ctx.fillStyle = pigmentCss(this.brush.color);
    }
    this.raf = requestAnimationFrame(this.frame); // show the first dab right away
  };

  private move = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId || !this.stab) return;
    // Coalesced events: phones batch several touch samples per frame; use all of them.
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    let added = false;
    for (const ev of events.length ? events : [e]) {
      const [x, y] = this.toSurface(ev);
      added = this.stab.push(x, y, ev.pressure, ev.timeStamp) || added;
    }
    if (added && !this.raf) this.raf = requestAnimationFrame(this.frame);
  };

  private frame = () => {
    this.raf = 0;
    if (!this.stab) return;
    const pts = this.stab.points;
    const n = pts.length;
    const w = this.brush.width;
    // Segments below n - TAPER_OUT are final: paint them once on the live layer.
    const settled = Math.max(0, n - TAPER_OUT);
    if (settled > this.drawn) {
      const live = this.live.getContext('2d')!;
      const from = this.drawn;
      forEachCopy(live, this.sym, this.view, () => drawStrokeRange(live, pts, w, this.view, from, settled));
      this.drawn = settled;
    }
    // The rest may still thin out when the finger lifts: redraw it on the tip layer every frame.
    const tip = this.tip.getContext('2d')!;
    tip.clearRect(0, 0, this.view.w, this.view.h);
    forEachCopy(tip, this.sym, this.view, () => drawStrokeRange(tip, pts, w, this.view, settled, n));
  };

  private up = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId || !this.stab) return;
    const [x, y] = this.toSurface(e);
    this.stab.end(x, y);
    const raw = this.stab.points;
    // Finish the live layer with the tapered ending, then copy it onto base in one blit.
    const tapered = taperOut(raw);
    const live = this.live.getContext('2d')!;
    const from = this.drawn;
    forEachCopy(live, this.sym, this.view, () => drawStrokeRange(live, tapered, this.brush.width, this.view, from, tapered.length));
    const base = this.base.getContext('2d')!;
    base.save();
    base.setTransform(1, 0, 0, 1, 0, 0);
    base.drawImage(this.live, 0, 0);
    base.restore();
    // The saved stroke is simplified; it differs from the blitted pixels by under a pixel, and any
    // later full redraw (undo, reload) renders from the saved graph.
    const points = finalizeStroke(this.surface, raw);
    this.endStroke();
    const sym = this.sym.fold > 1 || this.sym.mirror ? { ...this.sym } : undefined;
    const node: StrokeNode = { kind: 'stroke', id: newId('s'), tool: 'fine', points, width: this.brush.width, color: this.brush.color };
    if (sym) node.sym = sym;
    this.justCommitted = node.id;
    this.onCommit(node);
  };

  private cancel = (e: PointerEvent) => {
    if (e.pointerId === this.pointerId) this.endStroke();
  };

  private endStroke() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stab = null;
    this.pointerId = -1;
    for (const c of [this.live, this.tip]) {
      const ctx = c.getContext('2d')!;
      ctx.restore();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, c.width, c.height);
    }
  }
}
