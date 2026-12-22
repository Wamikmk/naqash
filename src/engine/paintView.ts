// Imperative canvas view for the Paint scene. Lives outside Preact on purpose: pointer moves must
// never trigger a UI re-render, or painting drops frames on phones.
//
// Four stacked canvases:
//   base   committed scene graph (redrawn only when the graph changes)
//   guide  symmetry axes
//   live   the settled part of the stroke being drawn, painted incrementally: each frame adds only
//          the new segments for each symmetry copy, so cost per frame stays flat however long
//          the stroke gets. While a motif is dragged, the live layer holds just that motif.
//   tip    the last few segments of a stroke, which can still change (end taper); in stamp mode
//          the selection ring and the scale/turn handle
// On commit of a fine stroke the live layer already holds the right pixels, so it is copied onto
// base in one drawImage instead of re-rasterising the whole stroke.
//
// Tools: 'fine' and 'vine' paint strokes; 'stamp' places, selects, moves, scales and turns motifs;
// 'ground' sweeps ground work: scrolls open under the finger, behind everything already painted;
// 'bloom' only reports taps (the plate on the bench, first screen);
// 'none' ignores the pointer (border and base coat tabs).

import type { BorderNode, MotifNode, PigmentId, Piece, SceneNode, StrokeNode, Symmetry } from '../game/types';
import { pinchTransform } from './pinch';
import { pigmentCss } from '../content/pigments';
import { DEFAULT_STABILIZER, finalizeStroke, quantize, Stabilizer, TAPER_OUT, taperOut, type StabilizerOptions } from './brush';
import { drawBody, drawDesign, drawGhost, drawGroundWork, drawGuides, drawMouldTexture, drawStroke, drawStrokeRange, forEachCopy, renderPiece, type View } from './render';
import { groundPlan, GROUND_WIDTH, GroundSweep, isGround, sprigsFor, underBorder } from './ground';
import { drawSprig } from '../motifs/ground';
import { contains, surfaceFor, toPhys, tracePaintArea, type Surface } from './surfaces';
import { newId } from '../game/types';
import { VineGrower, vineLeaves } from './vine';
import { drawMotif, drawSprite, drawVineLeaves, makeSprite, type Sprite } from '../motifs/draw';
import { addNode, drawOrder, type Doc } from './graph';
import { symmetryMatrices, applyMat } from './symmetry';
import {
  descendants,
  findMotif,
  hitTest,
  imageOf,
  makeMotif,
  moveTree,
  MOTIF_R,
  settleNesting,
  toOwnFrame,
  transformTree,
} from './motifOps';

export type ToolId = 'fine' | 'vine' | 'ground' | 'stamp' | 'bloom' | 'none';

export interface BrushSettings {
  color: string;
  width: number;
}

export interface StampSettings {
  motifId: string;
  fill: string;
  outline: 'gold' | 'none';
  scale: number;
}

export const HANDLE_DIST = 1.1; // handle sits this many local units from the motif centre
const HANDLE_ANGLE = Math.PI / 4; // ... at 45 degrees below right of "turned 0"
const HANDLE_HIT = 0.06; // physical radius you can grab the handle within
const DRAG_START = 0.006; // physical movement before a press counts as a drag

const BLOOM_MS = 360; // a new motif opens over this long...
const BLOOM_STEP_MS = 26; // ... each symmetry copy a beat after the one before
const SPRIG_GROW_MS = 320; // a scroll opens over this long

// A sweep of ground work in progress. While it lasts the layers hold: base = body and ground,
// guide = scrolls still opening, live = everything painted on top of the ground.
interface Ground {
  sweep: GroundSweep;
  stab: Stabilizer;
  opening: Map<number, number>; // sprig index -> when it started to open
  before: Map<number, PigmentId>; // ground already there
  borders: BorderNode[];
  color: PigmentId;
  lifted: boolean; // finger up and saved; the last scrolls are still opening
}

interface Drag {
  kind: 'move' | 'handle' | 'pinch';
  id: string;
  copy: number;
  start: [number, number]; // pointer, physical
  doc0: Doc;
  live: Doc;
  moved: boolean;
  sprite: Sprite | null;
  // pinch (M8): the second finger, both fingers' latest physical positions and the starting pose.
  second?: { id: number; at: [number, number] };
  first?: [number, number];
  pinch0?: { span: [number, number]; scale: number; rot: number };
}

export class PaintView {
  readonly base: HTMLCanvasElement;
  readonly guide: HTMLCanvasElement;
  readonly live: HTMLCanvasElement;
  readonly tip: HTMLCanvasElement;
  onCommit: (n: StrokeNode) => void = () => {};
  // Stamp tool edits: a pure op over the committed doc, so History records one step per gesture.
  onDocEdit: (fn: (d: Doc) => Doc) => void = () => {};
  onSelect: (id: string | null) => void = () => {};
  // Ground work: how many scrolls just started to open (for sound).
  onGrow: (count: number) => void = () => {};
  // Tool 'bloom': a tap on the face, in surface coords.
  onTap: (x: number, y: number) => void = () => {};
  // A line is being drawn: called as points arrive (for the whisper of the brush).
  onPaint: () => void = () => {};

  private piece: Piece | null = null;
  private surface: Surface = surfaceFor('plate');
  private view: View = { w: 1, h: 1, dpr: 1 };
  private sym: Symmetry = { fold: 1, mirror: false };
  private brush: BrushSettings = { color: 'gold', width: 0.009 };
  private stamp: StampSettings = { motifId: 'rose', fill: 'rosePink', outline: 'none', scale: 1 };
  private tool: ToolId = 'fine';
  private stabOpts: StabilizerOptions = DEFAULT_STABILIZER;
  private showGuides = true;
  private ghost: readonly SceneNode[] | null = null; // restore puzzle original (M9)

  private stab: Stabilizer | null = null;
  private vine: VineGrower | null = null;
  private pointerId = -1;
  private rect: DOMRect | null = null;
  private drawn = 0; // segments already painted on the live layer
  private leavesDrawn = 0;
  private justCommitted: string | null = null; // node already on the base layer via the live blit
  private raf = 0;
  private ro: ResizeObserver;

  private bloom: { node: MotifNode; sprite: Sprite; born: number } | null = null;
  private bloomRaf = 0;
  private ground: Ground | null = null;
  private groundRaf = 0;

  private selected: string | null = null;
  private selCopy = 0; // which symmetry copy of the selected motif the player is handling
  private drag: Drag | null = null;
  private dropIds: Set<string> | null = null; // subtree just dropped; base holds everything else

  constructor(private host: HTMLElement, private calm = false) {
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
    cancelAnimationFrame(this.groundRaf);
    cancelAnimationFrame(this.bloomRaf);
    this.tip.removeEventListener('pointerdown', this.down);
    this.tip.removeEventListener('pointermove', this.move);
    this.tip.removeEventListener('pointerup', this.up);
    this.tip.removeEventListener('pointercancel', this.cancel);
    this.host.replaceChildren();
  }

  setPiece(next: Piece) {
    this.endBloom();
    const prev = this.piece;
    this.piece = next;
    if (this.ground) {
      // Our own sweep was just saved: let the last scrolls finish opening, then redraw.
      if (this.ground.lifted && this.justCommitted) return void (this.justCommitted = null);
      this.endGround();
    }
    if (this.selected && !findMotif(next, this.selected)) this.select(null);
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
    if (appended && last.kind === 'stroke' && !isGround(last)) return this.drawCommitted(last);
    // Over ground work a motif also clears an edge round itself, so the piece is drawn afresh.
    const ground = next.nodes.some(isGround);
    if (ground) this.dropIds = null;
    if (appended && last.kind === 'motif' && (!last.parentId || this.tool === 'bloom') && (this.tool === 'stamp' || this.tool === 'bloom') && !this.calm) return this.startBloom(last);
    if (appended && last.kind === 'motif' && !last.parentId && !ground) return this.drawCommittedMotif(last);
    if (this.dropIds && prev!.baseColor === next.baseColor && this.drawDropped(next)) return;
    this.dropIds = null;
    this.redraw();
    this.drawOverlay();
    if (prev!.baseColor !== next.baseColor) this.drawGuideLayer(); // guide colour follows the base
  }

  setTool(t: ToolId) {
    if (t === this.tool) return;
    this.endBloom();
    this.endGround();
    this.tool = t;
    if (t !== 'stamp') this.select(null);
    this.tip.style.cursor = t === 'stamp' || t === 'bloom' ? 'pointer' : t === 'none' ? 'default' : 'crosshair';
    this.drawOverlay();
  }

  setSymmetry(sym: Symmetry) {
    this.endGround();
    this.sym = sym;
    this.drawGuideLayer();
  }

  setGhost(nodes: readonly SceneNode[] | null) {
    this.endGround();
    this.ghost = nodes;
    this.drawGuideLayer();
  }

  setGuides(on: boolean) {
    this.endGround();
    this.showGuides = on;
    this.drawGuideLayer();
  }

  setBrush(b: BrushSettings) {
    this.brush = b;
  }

  setStamp(s: StampSettings) {
    this.stamp = s;
  }

  setStabilizer(o: StabilizerOptions) {
    this.stabOpts = o;
  }

  select(id: string | null) {
    if (id === this.selected) return;
    this.selected = id;
    this.selCopy = 0;
    this.onSelect(id);
    this.drawOverlay();
  }

  get selection(): string | null {
    return this.selected;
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
    this.endBloom();
    this.endGround();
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
    this.drawOverlay();
  }

  private redraw(piece = this.piece) {
    if (!piece) return;
    renderPiece(this.base.getContext('2d')!, piece, this.view);
  }

  private clipped(ctx: CanvasRenderingContext2D, fn: () => void) {
    const { w, h, dpr } = this.view;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tracePaintArea(ctx, this.surface, w, h);
    ctx.clip();
    fn();
    ctx.restore();
  }

  private drawCommitted(n: StrokeNode) {
    const ctx = this.base.getContext('2d')!;
    this.clipped(ctx, () => drawStroke(ctx, n, this.view, this.surface));
  }

  private drawCommittedMotif(n: MotifNode) {
    const ctx = this.base.getContext('2d')!;
    this.clipped(ctx, () => drawMotif(ctx, n, this.view));
    this.drawOverlay();
  }

  // After a drag the base layer holds the piece without the dragged subtree. If that subtree now
  // draws last (the usual case), paint just it on top instead of redrawing the whole piece.
  private drawDropped(next: Piece): boolean {
    const ids = this.dropIds!;
    this.dropIds = null;
    const order = drawOrder(next.nodes);
    const tail = order.slice(order.length - ids.size);
    if (tail.length !== ids.size || !tail.every((n) => ids.has(n.id) && n.kind === 'motif')) return false;
    const ctx = this.base.getContext('2d')!;
    this.clipped(ctx, () => tail.forEach((n) => n.kind === 'motif' && drawMotif(ctx, n, this.view)));
    this.drawOverlay();
    return true;
  }

  private drawGuideLayer() {
    const ctx = this.guide.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.guide.width, this.guide.height);
    if (this.showGuides) drawGuides(ctx, this.surface, this.sym, this.view, this.lightBase() ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.35)');
    if (this.ghost) drawGhost(ctx, this.surface, this.ghost, this.view);
  }

  private lightBase() {
    const b = this.piece?.baseColor;
    return b === 'white' || b === 'ochre' || b === 'silver' || b === 'rosePink';
  }

  private toSurface(e: PointerEvent): [number, number] {
    const r = this.rect!;
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  // ---- Strokes (fine and vine) -----------------------------------------------------------------

  private down = (e: PointerEvent) => {
    if (this.pointerId !== -1 && this.drag && !this.drag.second && e.pointerType === 'touch') return this.pinchDown(e);
    if (this.pointerId !== -1 || !this.piece || this.tool === 'none' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.endBloom();
    this.endGround();
    this.rect = this.tip.getBoundingClientRect();
    const [x, y] = this.toSurface(e);
    if (this.tool === 'stamp') return this.stampDown(e, x, y);
    if (!contains(this.surface, x, y)) return;
    e.preventDefault();
    if (this.tool === 'bloom') return this.onTap(x, y);
    if (this.tool === 'ground') return this.groundDown(e, x, y);
    this.pointerId = e.pointerId;
    this.tip.setPointerCapture(e.pointerId);
    this.stab = new Stabilizer(this.surface, { ...this.stabOpts, realPressure: e.pointerType === 'pen' });
    this.stab.push(x, y, e.pressure, e.timeStamp);
    this.vine = this.tool === 'vine' ? new VineGrower(this.surface, this.brush.width) : null;
    this.drawn = 0;
    this.leavesDrawn = 0;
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
    if (this.drag?.second && (e.pointerId === this.drag.second.id || e.pointerId === this.pointerId)) return this.pinchMove(e);
    if (e.pointerId !== this.pointerId) return;
    if (this.drag) return this.stampMove(e);
    if (this.ground) return this.groundMove(e);
    if (!this.stab) return;
    // Coalesced events: phones batch several touch samples per frame; use all of them.
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    let added = false;
    for (const ev of events.length ? events : [e]) {
      const [x, y] = this.toSurface(ev);
      added = this.stab.push(x, y, ev.pressure, ev.timeStamp) || added;
    }
    if (added) this.onPaint();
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
      // Vine: leaves sprout along the settled stem as it grows.
      if (this.vine && this.vine.feed(pts, settled) > 0) {
        drawVineLeaves(live, this.surface, this.liveNode(), this.view, this.leavesDrawn, this.vine.leaves);
        live.fillStyle = live.strokeStyle;
        this.leavesDrawn = this.vine.leaves.length;
      }
    }
    // The rest may still thin out when the finger lifts: redraw it on the tip layer every frame.
    const tip = this.tip.getContext('2d')!;
    tip.clearRect(0, 0, this.view.w, this.view.h);
    forEachCopy(tip, this.sym, this.view, () => drawStrokeRange(tip, pts, w, this.view, settled, n));
  };

  private liveNode(): StrokeNode {
    const sym = this.sym.fold > 1 || this.sym.mirror ? { ...this.sym } : undefined;
    return { kind: 'stroke', id: 'live', tool: 'vine', points: [], width: this.brush.width, color: this.brush.color, sym };
  }

  private up = (e: PointerEvent) => {
    // Either finger lifting ends a pinch; the other finger is then ignored until it lifts too.
    if (this.drag?.second && (e.pointerId === this.drag.second.id || e.pointerId === this.pointerId)) return this.stampUp();
    if (e.pointerId !== this.pointerId) return;
    if (this.drag) return this.stampUp();
    if (this.ground) return this.groundUp(e);
    if (!this.stab) return;
    const [x, y] = this.toSurface(e);
    this.stab.end(x, y);
    const raw = this.stab.points;
    const tapered = taperOut(raw);
    const isVine = !!this.vine;
    // Fine strokes are simplified to keep saves small. Vine stems are only rounded: their leaves
    // are regrown from the saved points, so the saved points must be the ones the player saw grow.
    const points = isVine ? quantize(tapered) : finalizeStroke(this.surface, raw);
    const sym = this.sym.fold > 1 || this.sym.mirror ? { ...this.sym } : undefined;
    const node: StrokeNode = { kind: 'stroke', id: newId('s'), tool: isVine ? 'vine' : 'fine', points, width: this.brush.width, color: this.brush.color };
    if (sym) node.sym = sym;
    // Finish the live layer with the tapered ending, then copy it onto base in one blit. The saved
    // fine stroke is simplified; it differs from the blitted pixels by under a pixel, and any later
    // full redraw (undo, reload) renders from the saved graph.
    const live = this.live.getContext('2d')!;
    const from = this.drawn;
    forEachCopy(live, this.sym, this.view, () => drawStrokeRange(live, tapered, this.brush.width, this.view, from, tapered.length));
    const base = this.base.getContext('2d')!;
    base.save();
    base.setTransform(1, 0, 0, 1, 0, 0);
    base.drawImage(this.live, 0, 0);
    base.restore();
    if (isVine) {
      // Leaves on the last few points (still settling when the finger lifted) are drawn now.
      const leaves = vineLeaves(this.surface, points, node.width);
      if (leaves.length > this.leavesDrawn) this.clipped(base, () => drawVineLeaves(base, this.surface, node, this.view, this.leavesDrawn, leaves));
    }
    this.justCommitted = node.id;
    this.endStroke();
    this.onCommit(node);
  };

  private cancel = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId && e.pointerId !== this.drag?.second?.id) return;
    if (this.ground) {
      this.pointerId = -1;
      return this.endGround();
    }
    if (this.drag) {
      this.drag = null;
      this.pointerId = -1;
      this.clearLayer(this.live);
      this.redraw();
      this.drawOverlay();
      return;
    }
    this.endStroke();
  };

  private endStroke() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stab = null;
    this.vine = null;
    this.pointerId = -1;
    for (const c of [this.live, this.tip]) {
      const ctx = c.getContext('2d')!;
      ctx.restore();
      this.clearLayer(c);
    }
  }

  private clearLayer(c: HTMLCanvasElement) {
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
  }

  // ---- Bloom ------------------------------------------------------------------------------------
  // A freshly placed motif opens like a flower, copy after copy round the piece, on the live layer.
  // The base layer gets it when it is fully open, or at once when the player does something else.

  private startBloom(node: MotifNode) {
    this.bloom = { node, sprite: makeSprite([node], node, this.view), born: performance.now() };
    this.drawOverlay();
    this.bloomFrame();
  }

  private bloomFrame = () => {
    const b = this.bloom;
    if (!b) return;
    const t = performance.now() - b.born;
    const copies = symmetryMatrices(b.node.sym).length;
    if (t >= BLOOM_MS + (copies - 1) * BLOOM_STEP_MS) return this.endBloom();
    this.clearLayer(this.live);
    const live = this.live.getContext('2d')!;
    this.clipped(live, () => drawSprite(live, b.sprite, b.node, this.view, (k) => bloomScale(t, k)));
    this.bloomRaf = requestAnimationFrame(this.bloomFrame);
  };

  private stopBloom() {
    if (!this.bloom) return;
    cancelAnimationFrame(this.bloomRaf);
    this.bloom = null;
    this.clearLayer(this.live);
  }

  private endBloom() {
    const node = this.bloom?.node;
    if (!node) return;
    this.stopBloom();
    if (this.piece?.nodes.some(isGround)) this.redraw();
    else this.drawCommittedMotif(node);
  }

  // ---- Ground work -----------------------------------------------------------------------------

  private groundDown(e: PointerEvent, x: number, y: number) {
    const piece = this.piece!;
    this.pointerId = e.pointerId;
    this.tip.setPointerCapture(e.pointerId);
    const stab = new Stabilizer(this.surface, { smoothing: 0.3, minDist: 0.008, realPressure: false });
    stab.push(x, y, 1, e.timeStamp);
    this.ground = {
      sweep: new GroundSweep(this.surface, this.sym, GROUND_WIDTH),
      stab,
      opening: new Map(),
      before: groundPlan(this.surface, piece.nodes),
      borders: piece.nodes.filter((n): n is BorderNode => n.kind === 'border'),
      color: this.brush.color,
      lifted: false,
    };
    // Split the picture so new scrolls can open between the body and the flowers.
    const { w, h, dpr } = this.view;
    const base = this.base.getContext('2d')!;
    base.setTransform(dpr, 0, 0, dpr, 0, 0);
    base.clearRect(0, 0, w, h);
    drawBody(base, this.surface, piece.baseColor, w, h);
    drawMouldTexture(base, this.surface, piece, w, h);
    this.clipped(base, () => drawGroundWork(base, this.surface, piece, this.view));
    this.clearLayer(this.live);
    const live = this.live.getContext('2d')!;
    this.clipped(live, () => drawDesign(live, this.surface, piece, this.view, true));
    this.groundFeed();
    this.groundRaf = requestAnimationFrame(this.groundFrame);
  }

  private groundFeed() {
    const g = this.ground!;
    const all = sprigsFor(this.surface);
    const now = performance.now();
    const fresh = g.sweep.feed(g.stab.points).filter((i) => g.before.get(i) !== g.color && !underBorder(this.surface, g.borders, all[i]));
    // Scrolls open from the finger outward: a small stagger makes a tap bloom instead of blink.
    fresh.forEach((i, k) => g.opening.set(i, now + Math.min(260, k * 9)));
    if (fresh.length) this.onGrow(fresh.length);
  }

  private groundMove(e: PointerEvent) {
    const g = this.ground!;
    if (g.lifted) return;
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    let added = false;
    for (const ev of events.length ? events : [e]) {
      const [x, y] = this.toSurface(ev);
      added = g.stab.push(x, y, 1, ev.timeStamp) || added;
    }
    if (!added) return;
    this.groundFeed();
    if (!this.groundRaf) this.groundRaf = requestAnimationFrame(this.groundFrame);
  }

  private groundFrame = () => {
    this.groundRaf = 0;
    const g = this.ground;
    if (!g || !this.piece) return;
    const now = performance.now();
    const all = sprigsFor(this.surface);
    const base = this.piece.baseColor;
    const settled: number[] = [];
    this.clearLayer(this.guide);
    const mid = this.guide.getContext('2d')!;
    this.clipped(mid, () => {
      for (const [i, born] of g.opening) {
        const t = this.calm ? 1 : (now - born) / SPRIG_GROW_MS;
        if (t >= 1) settled.push(i);
        else if (t > 0) drawSprig(mid, all[i], g.color, base, this.view, easeOutBack(t));
      }
    });
    if (settled.length) {
      const ctx = this.base.getContext('2d')!;
      this.clipped(ctx, () => settled.forEach((i) => drawSprig(ctx, all[i], g.color, base, this.view)));
      settled.forEach((i) => g.opening.delete(i));
    }
    if (g.opening.size) this.groundRaf = requestAnimationFrame(this.groundFrame);
    else if (g.lifted) this.endGround();
  };

  private groundUp(e: PointerEvent) {
    const g = this.ground!;
    this.pointerId = -1;
    const [x, y] = this.toSurface(e);
    g.stab.end(x, y);
    this.groundFeed();
    g.lifted = true;
    const node: StrokeNode = { kind: 'stroke', id: newId('s'), tool: 'ground', points: finalizeStroke(this.surface, g.stab.points), width: GROUND_WIDTH, color: g.color };
    if (this.sym.fold > 1 || this.sym.mirror) node.sym = { ...this.sym };
    // A sweep that found no bare ground is not worth an undo step.
    if (![...g.sweep.hit].some((i) => g.before.get(i) !== g.color && !underBorder(this.surface, g.borders, sprigsFor(this.surface)[i]))) return this.endGround();
    this.justCommitted = node.id;
    this.onCommit(node);
    if (this.ground && !this.groundRaf) this.groundRaf = requestAnimationFrame(this.groundFrame);
  }

  // Put the layers back: the whole picture on base, guides on top, live clear.
  private endGround() {
    if (!this.ground) return;
    cancelAnimationFrame(this.groundRaf);
    this.groundRaf = 0;
    this.ground = null;
    this.justCommitted = null;
    this.redraw();
    this.clearLayer(this.live);
    this.drawGuideLayer();
  }

  // ---- Stamp tool ------------------------------------------------------------------------------

  // Handle position (physical) for copy k of a motif.
  handlePos(n: MotifNode, k: number): [number, number] {
    const [cu, cv] = toPhys(this.surface, n.x, n.y);
    const r = HANDLE_DIST * MOTIF_R * n.scale;
    const a = n.rot + HANDLE_ANGLE;
    const m = symmetryMatrices(n.sym)[k] ?? symmetryMatrices(undefined)[0];
    return applyMat(m, cu + r * Math.cos(a), cv + r * Math.sin(a));
  }

  private stampDown(e: PointerEvent, x: number, y: number) {
    const doc = this.piece!;
    const [pu, pv] = toPhys(this.surface, x, y);
    const sel = this.selected ? findMotif(doc, this.selected) : undefined;
    let drag: Drag | null = null;
    if (sel) {
      const [hu, hv] = this.handlePos(sel, this.selCopy);
      if (Math.hypot(pu - hu, pv - hv) <= HANDLE_HIT) drag = this.startDrag('handle', sel.id, this.selCopy, pu, pv);
    }
    if (!drag) {
      const hit = hitTest(doc, this.surface, x, y);
      if (hit) {
        if (hit.id !== this.selected) this.select(hit.id);
        this.selCopy = hit.copy;
        drag = this.startDrag('move', hit.id, hit.copy, pu, pv);
      } else if (this.selected) {
        // First tap on empty space only lets go of the selection, so a stray tap never stamps.
        this.select(null);
        return;
      } else if (contains(this.surface, x, y)) {
        const node = makeMotif({ ...this.stamp, x, y, sym: this.sym });
        this.onDocEdit((d) => addNode(d, node));
        this.select(node.id);
        drag = this.startDrag('move', node.id, 0, pu, pv);
      }
    }
    if (!drag) return;
    e.preventDefault();
    this.pointerId = e.pointerId;
    this.tip.setPointerCapture(e.pointerId);
    this.drag = drag;
    this.drawOverlay();
  }

  private startDrag(kind: Drag['kind'], id: string, copy: number, pu: number, pv: number): Drag {
    const doc: Doc = { baseColor: this.piece!.baseColor, nodes: this.piece!.nodes };
    return { kind, id, copy, start: [pu, pv], doc0: doc, live: doc, moved: false, sprite: null };
  }

  // Lift the dragged subtree off the base layer; it is drawn on the live layer while it moves.
  private liftDrag(d: Drag) {
    d.moved = true;
    this.stopBloom(); // the redraw below leaves the lifted motif off the base layer anyway
    const tree = descendants(d.doc0, d.id);
    tree.add(d.id);
    this.redraw({ ...this.piece!, nodes: this.piece!.nodes.filter((n) => !tree.has(n.id)) });
    const nodes = drawOrder(d.doc0.nodes).filter((n): n is MotifNode => n.kind === 'motif' && tree.has(n.id));
    d.sprite = makeSprite(nodes, findMotif(d.doc0, d.id)!, this.view);
  }

  private physOf(e: PointerEvent): [number, number] {
    const [x, y] = this.toSurface(e);
    return toPhys(this.surface, x, y);
  }

  // A second finger on the canvas while a motif is held: from now on the two fingers scale and
  // turn it about its centre (M8). The pose so far becomes the starting point.
  private pinchDown(e: PointerEvent) {
    const d = this.drag!;
    if (!d.moved) this.liftDrag(d);
    const first = d.first ?? d.start;
    const at = this.physOf(e);
    const node = findMotif(d.live, d.id);
    if (!node) return;
    e.preventDefault();
    this.tip.setPointerCapture(e.pointerId);
    const m = symmetryMatrices(node.sym)[d.copy];
    d.doc0 = d.live;
    d.kind = 'pinch';
    d.second = { id: e.pointerId, at };
    d.first = first;
    d.pinch0 = { span: toOwnFrame(m, at[0] - first[0], at[1] - first[1]), scale: node.scale, rot: node.rot };
  }

  private pinchMove(e: PointerEvent) {
    const d = this.drag!;
    const p = this.physOf(e);
    if (e.pointerId === d.second!.id) d.second!.at = p;
    else d.first = p;
    const node = findMotif(d.doc0, d.id)!;
    const m = symmetryMatrices(node.sym)[d.copy];
    const [a, b] = [d.first!, d.second!.at];
    const t = pinchTransform(d.pinch0!, d.pinch0!.span, toOwnFrame(m, b[0] - a[0], b[1] - a[1]));
    d.live = transformTree(d.doc0, this.surface, d.id, t.scale, t.rot);
    if (!this.raf) this.raf = requestAnimationFrame(this.dragFrame);
  }

  private stampMove(e: PointerEvent) {
    const d = this.drag!;
    const [x, y] = this.toSurface(e);
    const [pu, pv] = toPhys(this.surface, x, y);
    d.first = [pu, pv];
    if (!d.moved) {
      if (Math.hypot(pu - d.start[0], pv - d.start[1]) < DRAG_START) return;
      this.liftDrag(d);
    }
    const node = findMotif(d.doc0, d.id)!;
    const m = symmetryMatrices(node.sym)[d.copy];
    if (d.kind === 'move') {
      const [du, dv] = toOwnFrame(m, pu - d.start[0], pv - d.start[1]);
      d.live = moveTree(d.doc0, this.surface, d.id, du, dv);
    } else {
      const [ou, ov] = toOwnFrame(m, pu, pv);
      const [cu, cv] = toPhys(this.surface, node.x, node.y);
      const dist = Math.hypot(ou - cu, ov - cv);
      const scale = dist / (HANDLE_DIST * MOTIF_R);
      const rot = Math.atan2(ov - cv, ou - cu) - HANDLE_ANGLE;
      d.live = transformTree(d.doc0, this.surface, d.id, scale, rot);
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.dragFrame);
  }

  private dragFrame = () => {
    this.raf = 0;
    const d = this.drag;
    if (!d) return;
    const live = this.live.getContext('2d')!;
    this.clearLayer(live.canvas);
    const now = findMotif(d.live, d.id);
    if (d.sprite && now) this.clipped(live, () => drawSprite(live, d.sprite!, now, this.view));
    this.drawOverlay(d.live);
  };

  private stampUp() {
    const d = this.drag!;
    this.drag = null;
    this.pointerId = -1;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.clearLayer(this.live);
    if (!d.moved) return this.drawOverlay();
    const node = findMotif(d.doc0, d.id)!;
    const end = findMotif(d.live, d.id)!;
    const s = this.surface;
    const tree = descendants(d.doc0, d.id);
    tree.add(d.id);
    this.dropIds = tree;
    if (d.kind === 'move') {
      const [u0, v0] = toPhys(s, node.x, node.y);
      const [u1, v1] = toPhys(s, end.x, end.y);
      const id = d.id;
      // Dropped inside a bigger motif: it nests (gul-andar-gul). Dragged out: it comes free.
      this.onDocEdit((doc) => settleNesting(moveTree(doc, s, id, u1 - u0, v1 - v0), s, id));
      // Nesting may move the node into the parent's own frame: follow it to the copy the player sees.
      this.followCopy(d.id, end);
    } else if (d.kind === 'pinch') {
      // A pinch may follow a move with the first finger: apply both as one step.
      const id = d.id;
      const was = findMotif(this.piece!, id) ?? node;
      const [u0, v0] = toPhys(s, was.x, was.y);
      const [u1, v1] = toPhys(s, end.x, end.y);
      this.onDocEdit((doc) => transformTree(moveTree(doc, s, id, u1 - u0, v1 - v0), s, id, end.scale, end.rot));
    } else {
      const id = d.id;
      this.onDocEdit((doc) => transformTree(doc, s, id, end.scale, end.rot));
    }
    // dropIds is used up by setPiece; if it is still set, the edit changed nothing (History kept
    // the same doc) and the base layer still lacks the subtree.
    if (this.dropIds) {
      this.dropIds = null;
      this.redraw();
    }
    this.drawOverlay();
  }

  // After an edit, pick the copy of the selected motif closest to where it was last seen.
  private followCopy(id: string, seen: MotifNode) {
    const n = this.piece && findMotif(this.piece, id);
    if (!n) return;
    const target = imageOf(this.surface, seen, symmetryMatrices(seen.sym)[this.selCopy] ?? [1, 0, 0, 1]);
    let best = 0;
    let bestD = Infinity;
    symmetryMatrices(n.sym).forEach((m, k) => {
      const im = imageOf(this.surface, n, m);
      const dd = Math.hypot(im.u - target.u, im.v - target.v);
      if (dd < bestD) {
        bestD = dd;
        best = k;
      }
    });
    this.selCopy = best;
  }

  // Selection ring and handle on the tip layer.
  private drawOverlay(doc: Doc | null = this.piece) {
    if (this.stab) return; // the tip layer is busy with a stroke
    const ctx = this.tip.getContext('2d')!;
    this.clearLayer(this.tip);
    if (this.tool !== 'stamp' || !this.selected || !doc) return;
    const n = findMotif(doc, this.selected);
    if (!n) return;
    const { w, h, dpr } = this.view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m = symmetryMatrices(n.sym)[this.selCopy] ?? symmetryMatrices(undefined)[0];
    const img = imageOf(this.surface, n, m);
    const cx = img.u * h + w / 2;
    const cy = img.v * h + h / 2;
    const r = MOTIF_R * n.scale * h;
    const light = this.lightBase();
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = light ? 'rgba(40,25,15,0.8)' : 'rgba(255,248,234,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(6, r), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const [hu, hv] = this.handlePos(n, this.selCopy);
    const hx = hu * h + w / 2;
    const hy = hv * h + h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#c9a227';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2a1d14';
    ctx.stroke();
    // A small turn arrow inside the handle.
    ctx.beginPath();
    ctx.arc(hx, hy, 4.5, -Math.PI * 0.1, Math.PI * 1.2);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// Opens quickly, goes a touch past full size, then settles.
export function easeOutBack(t: number): number {
  const c = 1.4;
  const x = Math.min(1, Math.max(0, t)) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
}

// Size of symmetry copy k, t ms after a motif was placed: each copy opens a beat after the last.
export function bloomScale(t: number, k: number): number {
  return easeOutBack((t - k * BLOOM_STEP_MS) / BLOOM_MS);
}
