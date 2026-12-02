// Paint scene (M1): pick an object and base coat, then paint with the fine brush and symmetry.
// The canvas is driven imperatively by PaintView; Preact only renders the toolbars.

import { useEffect, useRef, useState } from 'preact/hooks';
import { go, repo, updateProfile, notify } from '../runtime';
import type { Profile } from '../../save/schema';
import { newId, type ObjectType, type Piece, type StrokeNode, type Symmetry } from '../../game/types';
import { PIGMENTS } from '../../content/pigments';
import { SURFACES, surfaceFor } from '../../engine/surfaces';
import { PaintView } from '../../engine/paintView';
import { History } from '../../engine/history';
import { addNode, clearNodes, docOf, setBase, withDoc, type Doc } from '../../engine/graph';
import { BRUSH_SIZES } from '../../engine/brush';
import { createAutosave, flushOnHide } from '../../save/autosave';

const PAINTABLE: ObjectType[] = ['plate', 'boxLid'];

export function Paint({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState<Piece | null | undefined>(undefined); // undefined = loading

  useEffect(() => {
    let alive = true;
    const id = profile.draftId;
    if (!id) return setDraft(null);
    void repo.loadPiece(id).then((p) => alive && setDraft(p ?? null));
    return () => void (alive = false);
  }, []);

  if (draft === undefined) return <section class="scene"><p>Opening your piece...</p></section>;
  if (draft === null) return <Picker profile={profile} onStart={setDraft} />;
  return <Editor profile={profile} initial={draft} onDiscard={() => setDraft(null)} />;
}

function Picker({ profile, onStart }: { profile: Profile; onStart: (p: Piece) => void }) {
  const objects = PAINTABLE.filter((o) => profile.unlocked.objects.includes(o));
  const [obj, setObj] = useState<ObjectType>(objects[0] ?? 'plate');
  const bases = PIGMENTS.filter((p) => profile.unlocked.pigments.includes(p.id) && p.id !== 'gold');
  const [base, setBaseColor] = useState(bases.find((b) => b.id === 'vermilion')?.id ?? bases[0].id);

  async function start() {
    const now = Date.now();
    const piece: Piece = {
      id: newId(),
      objectType: obj,
      mouldGrade: 1,
      baseColor: base,
      nodes: [],
      finish: { varnish: 0, polish: 0 },
      createdAt: now,
      updatedAt: now,
    };
    await repo.savePiece(piece);
    updateProfile((p) => ({ ...p, draftId: piece.id }));
    onStart(piece);
  }

  return (
    <section class="scene paint">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>A new piece</h2>
      <p class="sub">Choose the object, then its base coat. A naqash always starts with one strong colour.</p>
      <div class="choice-row" role="radiogroup" aria-label="Object">
        {objects.map((o) => (
          <button key={o} role="radio" aria-checked={o === obj} class={o === obj ? 'chip on' : 'chip'} onClick={() => setObj(o)}>
            {SURFACES[o as 'plate' | 'boxLid'].label}
          </button>
        ))}
      </div>
      <div class={`preview ${surfaceFor(obj).shape}`} style={{ background: PIGMENTS.find((p) => p.id === base)?.css, aspectRatio: String(surfaceFor(obj).aspect) }} />
      <Swatches ids={bases.map((b) => b.id)} value={base} onPick={setBaseColor} label="Base coat" />
      <button class="primary wide" onClick={() => void start()}>Begin painting</button>
    </section>
  );
}

function Editor({ profile, initial, onDiscard }: { profile: Profile; initial: Piece; onDiscard: () => void }) {
  const surface = surfaceFor(initial.objectType);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<PaintView | null>(null);
  const piece = useRef(initial);
  const hist = useRef(new History<Doc>(docOf(initial)));
  const saver = useRef(createAutosave(() => repo.savePiece(piece.current), 800));
  const [, bump] = useState(0); // re-render toolbars after history changes

  const pigments = PIGMENTS.filter((p) => profile.unlocked.pigments.includes(p.id));
  const [tool, setTool] = useState<'brush' | 'base'>('brush');
  const [color, setColor] = useState(initial.baseColor === 'gold' ? 'white' : 'gold');
  const [size, setSize] = useState<number>(BRUSH_SIZES[1].width);
  const [sym, setSym] = useState<Symmetry>(surface.defaultSym);
  const [guides, setGuides] = useState(true);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  function apply(doc: Doc) {
    piece.current = withDoc(piece.current, doc);
    view.current?.setPiece(piece.current);
    saver.current.schedule();
    bump((n) => n + 1);
  }
  const edit = (fn: (d: Doc) => Doc) => {
    if (hist.current.push(fn(hist.current.value))) apply(hist.current.value);
  };
  const undo = () => hist.current.undo() && apply(hist.current.value);
  const redo = () => hist.current.redo() && apply(hist.current.value);

  useEffect(() => {
    const v = new PaintView(host.current!);
    view.current = v;
    v.setPiece(piece.current);
    v.onCommit = (n: StrokeNode) => edit((d) => addNode(d, n));
    const offHide = flushOnHide(saver.current);
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) undo();
      else if (k === 'y' || (k === 'z' && e.shiftKey)) redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      offHide();
      void saver.current.flush();
      saver.current.dispose();
      v.destroy();
    };
  }, []);

  useEffect(() => view.current?.setBrush({ color, width: size }), [color, size]);
  useEffect(() => view.current?.setSymmetry(sym), [sym]);
  useEffect(() => view.current?.setGuides(guides), [guides]);

  async function finish() {
    await saver.current.flush();
    const done = { ...piece.current, updatedAt: Date.now() };
    await repo.savePiece(done);
    updateProfile((p) => ({ ...p, draftId: undefined, shelf: [...p.shelf, done.id], coins: p.coins + 5 }));
    notify('Placed on the shelf. +5 coins');
    go('shelf');
  }

  async function discard() {
    if (!confirmDiscard) return setConfirmDiscard(true);
    saver.current.dispose();
    await repo.deletePiece(piece.current.id);
    updateProfile((p) => ({ ...p, draftId: undefined }));
    onDiscard();
  }

  const h = hist.current;
  const strokes = piece.current.nodes.length;

  return (
    <section class="scene paint editor">
      <div class="topbar">
        <button class="back" onClick={() => void saver.current.flush().then(() => go('workshop'))}>Back</button>
        <span class="spacer" />
        <button class="icon" onClick={undo} disabled={!h.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
        <button class="icon" onClick={redo} disabled={!h.canRedo} aria-label="Redo" title="Redo (Ctrl+Y)">↷</button>
      </div>

      <div ref={host} class={`canvas-host ${surface.shape}`} data-testid="paint-canvas" />

      <div class="tabs" role="tablist">
        <button role="tab" aria-selected={tool === 'brush'} class={tool === 'brush' ? 'tab on' : 'tab'} onClick={() => setTool('brush')}>Brush</button>
        <button role="tab" aria-selected={tool === 'base'} class={tool === 'base' ? 'tab on' : 'tab'} onClick={() => setTool('base')}>Base coat</button>
      </div>

      {tool === 'brush' ? (
        <>
          <Swatches ids={pigments.map((p) => p.id)} value={color} onPick={setColor} label="Paint colour" />
          <div class="choice-row" aria-label="Brush size">
            {BRUSH_SIZES.map((b) => (
              <button key={b.id} class={b.width === size ? 'chip on' : 'chip'} onClick={() => setSize(b.width)}>
                <span class="dot" style={{ width: `${Math.max(3, b.width * 600)}px`, height: `${Math.max(3, b.width * 600)}px` }} />
                {b.label}
              </button>
            ))}
          </div>
          <div class="choice-row sym" aria-label="Symmetry">
            {surface.folds.map((f) => (
              <button key={f} class={sym.fold === f ? 'chip on' : 'chip'} onClick={() => setSym({ ...sym, fold: f })}>
                {f === 1 ? 'No turn' : `${f}-fold`}
              </button>
            ))}
            <button class={sym.mirror ? 'chip on' : 'chip'} aria-pressed={sym.mirror} onClick={() => setSym({ ...sym, mirror: !sym.mirror })}>
              Mirror
            </button>
            <button class={guides ? 'chip on' : 'chip'} aria-pressed={guides} onClick={() => setGuides(!guides)}>
              Guides
            </button>
          </div>
        </>
      ) : (
        <>
          <p class="sub">Change the base coat. Your brushwork stays on top.</p>
          <Swatches
            ids={pigments.filter((p) => p.id !== 'gold').map((p) => p.id)}
            value={piece.current.baseColor}
            onPick={(c) => edit((d) => setBase(d, c))}
            label="Base coat"
          />
        </>
      )}

      <div class="footer">
        <button onClick={() => edit(clearNodes)} disabled={strokes === 0}>Clear</button>
        <button class="primary" onClick={() => void finish()}>Finish piece</button>
      </div>
      <button class="link" onClick={() => void discard()}>
        {confirmDiscard ? 'Tap again to throw this piece away' : 'Discard this piece'}
      </button>
    </section>
  );
}

function Swatches({ ids, value, onPick, label }: { ids: string[]; value: string; onPick: (id: string) => void; label: string }) {
  return (
    <div class="swatches" role="radiogroup" aria-label={label}>
      {ids.map((id) => {
        const p = PIGMENTS.find((x) => x.id === id)!;
        return (
          <button
            key={id}
            role="radio"
            aria-checked={id === value}
            class={id === value ? 'swatch on' : 'swatch'}
            style={{ background: p.css }}
            aria-label={p.label}
            title={p.label}
            onClick={() => onPick(id)}
          />
        );
      })}
    </div>
  );
}
