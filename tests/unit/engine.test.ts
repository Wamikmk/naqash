import { describe, it, expect } from 'vitest';
import { addNode, clearNodes, docOf, drawOrder, removeNode, setBase, withDoc, type Doc } from '../../src/engine/graph';
import { History, UNDO_LIMIT } from '../../src/engine/history';
import { finalizeStroke, physDist, simplify, Stabilizer, taperOut, quantize, type Pt } from '../../src/engine/brush';
import { SURFACES, contains } from '../../src/engine/surfaces';
import { renderPiece } from '../../src/engine/render';
import type { BorderNode, Piece, StrokeNode } from '../../src/game/types';

const plate = SURFACES.plate;

const stroke = (id: string, extra: Partial<StrokeNode> = {}): StrokeNode => ({
  kind: 'stroke',
  id,
  tool: 'fine',
  points: [
    [0.3, 0.3, 1],
    [0.4, 0.35, 1],
    [0.5, 0.3, 1],
  ],
  width: 0.01,
  color: 'gold',
  ...extra,
});

const piece = (nodes: Piece['nodes'] = []): Piece => ({
  id: 'p1',
  objectType: 'plate',
  mouldGrade: 1,
  baseColor: 'vermilion',
  nodes,
  finish: { varnish: 0, polish: 0 },
  createdAt: 1,
  updatedAt: 1,
});

describe('graph ops are pure', () => {
  const d0: Doc = { baseColor: 'vermilion', nodes: [] };

  it('addNode returns a new doc and leaves the old one alone', () => {
    const d1 = addNode(d0, stroke('a'));
    expect(d0.nodes).toHaveLength(0);
    expect(d1.nodes.map((n) => n.id)).toEqual(['a']);
  });

  it('shares unchanged nodes between versions (cheap snapshots)', () => {
    const d1 = addNode(d0, stroke('a'));
    const d2 = addNode(d1, stroke('b'));
    expect(d2.nodes[0]).toBe(d1.nodes[0]);
  });

  it('refuses duplicate ids', () => {
    expect(() => addNode(addNode(d0, stroke('a')), stroke('a'))).toThrow();
  });

  it('removeNode, setBase and clearNodes return the same doc when nothing changes', () => {
    expect(removeNode(d0, 'missing')).toBe(d0);
    expect(setBase(d0, 'vermilion')).toBe(d0);
    expect(clearNodes(d0)).toBe(d0);
    const d1 = addNode(d0, stroke('a'));
    expect(removeNode(d1, 'a').nodes).toHaveLength(0);
    expect(setBase(d1, 'green').baseColor).toBe('green');
    expect(clearNodes(d1).nodes).toHaveLength(0);
  });

  it('docOf and withDoc round-trip a piece', () => {
    const p = piece([stroke('a')]);
    const p2 = withDoc(p, setBase(docOf(p), 'green'));
    expect(p2.baseColor).toBe('green');
    expect(p2.nodes).toEqual(p.nodes);
    expect(p.baseColor).toBe('vermilion');
  });

  it('draws borders under strokes and motifs', () => {
    const border: BorderNode = { kind: 'border', id: 'b', patternId: 'leafChain', band: [0.04, 0.07], color: 'gold' };
    expect(drawOrder([stroke('a'), border, stroke('c')]).map((n) => n.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('history: undo and redo', () => {
  it('undoes and redoes in order', () => {
    const h = new History<number>(0);
    h.push(1);
    h.push(2);
    expect(h.undo()).toBe(1);
    expect(h.undo()).toBe(0);
    expect(h.undo()).toBeUndefined();
    expect(h.redo()).toBe(1);
    expect(h.value).toBe(1);
  });

  it('a new edit after undo drops the redo branch', () => {
    const h = new History<number>(0);
    h.push(1);
    h.push(2);
    h.undo();
    h.push(9);
    expect(h.canRedo).toBe(false);
    expect(h.undo()).toBe(1);
  });

  it(`keeps exactly ${UNDO_LIMIT} steps`, () => {
    let d: Doc = { baseColor: 'vermilion', nodes: [] };
    const h = new History<Doc>(d);
    for (let i = 0; i < 60; i++) h.push((d = addNode(d, stroke(`s${i}`))));
    expect(h.undoDepth).toBe(UNDO_LIMIT);
    let steps = 0;
    while (h.undo()) steps++;
    expect(steps).toBe(50);
    expect(h.value.nodes).toHaveLength(10); // the oldest 10 strokes can no longer be undone
  });

  it('ignores a push of the same state', () => {
    const h = new History({ a: 1 });
    expect(h.push(h.value)).toBe(false);
    expect(h.canUndo).toBe(false);
  });
});

describe('brush pipeline', () => {
  it('stabilizer drops samples closer than the spacing', () => {
    const s = new Stabilizer(plate, { smoothing: 0, minDist: 0.01, realPressure: false });
    s.push(0.5, 0.5, 0.5, 0);
    s.push(0.501, 0.5, 0.5, 16);
    s.push(0.52, 0.5, 0.5, 32);
    expect(s.points).toHaveLength(2);
  });

  it('smoothing removes jitter: a zig-zag input comes out flatter', () => {
    const raw = new Stabilizer(plate, { smoothing: 0, minDist: 0, realPressure: false });
    const smooth = new Stabilizer(plate, { smoothing: 0.7, minDist: 0, realPressure: false });
    for (let i = 0; i < 40; i++) {
      const y = 0.5 + (i % 2 ? 0.01 : -0.01);
      raw.push(0.2 + i * 0.01, y, 0.5, i * 16);
      smooth.push(0.2 + i * 0.01, y, 0.5, i * 16);
    }
    const spread = (pts: Pt[]) => {
      const ys = pts.slice(10).map((p) => p[1]);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(spread(smooth.points)).toBeLessThan(spread(raw.points) / 3);
  });

  it('fakes pressure from speed for touch: a fast flick is thinner than a slow line', () => {
    const slow = new Stabilizer(plate, { smoothing: 0, minDist: 0, realPressure: false });
    const fast = new Stabilizer(plate, { smoothing: 0, minDist: 0, realPressure: false });
    for (let i = 0; i < 20; i++) {
      slow.push(0.2 + i * 0.005, 0.5, 0.5, i * 16);
      fast.push(0.2 + i * 0.03, 0.5, 0.5, i * 16);
    }
    expect(fast.points.at(-1)![2]).toBeLessThan(slow.points.at(-1)![2]);
  });

  it('uses real pressure from a pen', () => {
    const s = new Stabilizer(plate, { smoothing: 0, minDist: 0, realPressure: true });
    for (let i = 0; i < 30; i++) s.push(0.2 + i * 0.01, 0.5, 0.2, i * 16);
    expect(s.points.at(-1)![2]).toBeCloseTo(0.2, 2);
  });

  it('tapers both ends', () => {
    const pts: Pt[] = Array.from({ length: 12 }, (_, i) => [0.2 + i * 0.02, 0.5, 1]);
    const s = new Stabilizer(plate, { smoothing: 0, minDist: 0, realPressure: true });
    pts.forEach((p, i) => s.push(p[0], p[1], 1, i * 16));
    const out = taperOut(s.points);
    expect(out[0][2]).toBeLessThan(0.5);
    expect(out[6][2]).toBe(1);
    expect(out.at(-1)![2]).toBeLessThan(0.5);
  });

  it('simplify drops collinear points but keeps corners and ends', () => {
    const line: Pt[] = Array.from({ length: 20 }, (_, i) => [0.2 + i * 0.01, 0.5, 1]);
    expect(simplify(plate, line, 0.001)).toHaveLength(2);
    const corner: Pt[] = [...line, ...Array.from({ length: 10 }, (_, i): Pt => [0.39, 0.5 + (i + 1) * 0.01, 1])];
    const s = simplify(plate, corner, 0.001);
    expect(s.length).toBe(3);
    expect(s[1]).toEqual(line.at(-1));
  });

  it('finalized points are rounded and the stroke shape is kept within the tolerance', () => {
    const raw: Pt[] = Array.from({ length: 50 }, (_, i) => [0.5 + 0.2 * Math.cos(i / 40), 0.5 + 0.2 * Math.sin(i / 40), 0.123456]);
    const out = finalizeStroke(plate, raw);
    expect(out.length).toBeLessThan(raw.length);
    for (const [x, y, p] of out) {
      expect(x).toBe(Math.round(x * 1e4) / 1e4);
      expect(y).toBe(Math.round(y * 1e4) / 1e4);
      expect(p).toBe(Math.round(p * 100) / 100);
    }
    // the start point survives (up to rounding)
    expect(physDist(plate, out[0][0], out[0][1], raw[0][0], raw[0][1])).toBeLessThan(0.0002);
  });

  it('quantize keeps a single tap (a dot) as one point', () => {
    expect(finalizeStroke(plate, [[0.5, 0.5, 1]])).toEqual([[0.5, 0.5, 1]]);
    expect(quantize([[0.123456, 0.654321, 0.777]])).toEqual([[0.1235, 0.6543, 0.78]]);
  });
});

describe('surfaces', () => {
  it('plate paint area is inside the rim', () => {
    expect(contains(plate, 0.5, 0.5)).toBe(true);
    expect(contains(plate, 0.5, 0.01)).toBe(false);
    expect(contains(plate, 0.05, 0.05)).toBe(false); // corner of the box is off the round plate
  });
  it('box lid corners are paintable', () => {
    expect(contains(SURFACES.boxLid, 0.05, 0.08)).toBe(true);
    expect(contains(SURFACES.boxLid, 0.005, 0.5)).toBe(false);
  });
});

// A recording fake of the Canvas 2D context: enough to check what the renderer does without a browser.
function fakeCtx() {
  const calls: string[] = [];
  const transforms: number[][] = [];
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...args: number[]) => {
        calls.push(k);
        if (k === 'setTransform') transforms.push(args);
        if (k === 'createRadialGradient') return { addColorStop() {} };
        return undefined;
      };
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  };
  return { ctx: new Proxy({}, handler) as unknown as CanvasRenderingContext2D, calls, transforms };
}

describe('scene graph renders', () => {
  const view = { w: 300, h: 300, dpr: 2 };

  it('draws one copy per symmetry element for each stroke', () => {
    const { ctx, transforms } = fakeCtx();
    renderPiece(ctx, piece([stroke('a', { sym: { fold: 6, mirror: true } }), stroke('b')]), view);
    // 1 initial + (12 copies + 1 reset) + (1 copy + 1 reset) + 1 final reset
    expect(transforms).toHaveLength(1 + 13 + 2 + 1);
  });

  it('is deterministic: the same graph gives the same draw calls', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    const p = piece([stroke('a', { sym: { fold: 8, mirror: false } })]);
    renderPiece(a.ctx, p, view);
    renderPiece(b.ctx, structuredClone(p), view);
    expect(a.calls).toEqual(b.calls);
    expect(a.transforms).toEqual(b.transforms);
  });

  it('renders every node kind without throwing (motif and border are M1 placeholders)', () => {
    const { ctx, calls } = fakeCtx();
    renderPiece(
      ctx,
      piece([
        { kind: 'motif', id: 'm', motifId: 'rose', x: 0.5, y: 0.5, scale: 1, rot: 0, fill: 'rosePink', outline: 'gold' },
        { kind: 'border', id: 'b', patternId: 'scroll', band: [0.04, 0.07], color: 'gold' },
        stroke('s'),
      ]),
      view,
    );
    expect(calls.filter((c) => c === 'clip')).toHaveLength(1);
    expect(calls.filter((c) => c === 'stroke').length).toBeGreaterThan(3);
  });
});
