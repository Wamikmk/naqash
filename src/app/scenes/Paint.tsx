// Paint scene: pick an object and base coat, then paint. M1: fine brush, symmetry, undo.
// M2: vine-grow brush, motif stamps (place, move, scale, turn, nest, flip, gold edge), borders.
// The canvas is driven imperatively by PaintView; Preact only renders the toolbars.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { app, clearPendingOrder, go, ordersOn, reducedMotion, repo, updateProfile } from '../runtime';
import { findOrder, restoreFor } from '../../game/board';
import { evaluateRule } from '../../game/grader';
import { BriefList } from './Orders';
import type { Profile } from '../../save/schema';
import { newId, type Piece, type StrokeNode, type Symmetry } from '../../game/types';
import { PIGMENTS } from '../../content/pigments';
import { SURFACES, surfaceFor, type PaintableType } from '../../engine/surfaces';
import { PaintView, type ToolId } from '../../engine/paintView';
import { History } from '../../engine/history';
import { addNode, clearNodes, docOf, removeNode, replaceNode, setBase, withDoc, type Doc } from '../../engine/graph';
import { BRUSH_SIZES } from '../../engine/brush';
import { isGround } from '../../engine/ground';
import { MOTIFS, motifDef, motifShape } from '../../motifs/registry';
import { BORDERS } from '../../motifs/borders';
import { drawLayers } from '../../motifs/draw';
import { findMotif, placeInside, removeTree, setParent, updateMotif } from '../../engine/motifOps';
import { nextBand } from '../../engine/band';
import type { BorderNode } from '../../game/types';
import { galleryPiece } from './Gallery';
import { Thumb } from './Shelf';
import { createAutosave, flushOnHide } from '../../save/autosave';
import { Sakhtsazi, type BodyResult } from './Sakhtsazi';
import { gradeLabel, recordRun } from '../../sakhtsazi/logic';
import { GrandpaTip } from '../GrandpaTip';
import { haptic, play } from '../../audio/sfx';

// M6: only unlocked moulds are offered (Srinagar ladder and city unlocks, src/game/progression.ts).
// Until the playtest (dark launch off), every mould is offered as before.
const PAINTABLE = Object.keys(SURFACES) as PaintableType[];
function mouldsFor(profile: Profile): PaintableType[] {
  if (!ordersOn(profile)) return PAINTABLE;
  const open = PAINTABLE.filter((o) => (profile.unlocked.objects as string[]).includes(o));
  return open.length ? open : ['plate'];
}

export function Paint({ profile }: { profile: Profile }) {
  const [draft, setDraft] = useState<Piece | null | undefined>(undefined); // undefined = loading
  const [begun, setBegun] = useState(false); // true once "Begin painting" was pressed this visit

  useEffect(() => {
    let alive = true;
    const id = profile.draftId;
    if (!id) return setDraft(null);
    void repo.loadPiece(id).then((p) => alive && setDraft(p ?? null));
    return () => void (alive = false);
  }, []);

  if (draft === undefined) return <section class="scene"><p>Opening your piece...</p></section>;
  if (draft === null) return <Picker profile={profile} onStart={(p) => { setBegun(true); setDraft(p); }} />;
  // A draft left at the base coat screen (no paint yet) reopens on the Base coat tab, where the player left it.
  // One that already has flowers opens on Motifs, to go on with them.
  const firstTab = !begun && draft.nodes.some((n) => n.kind === 'motif') ? 'stamp' : begun || draft.nodes.length > 0 ? 'brush' : 'base';
  return <Editor profile={profile} initial={draft} firstTab={firstTab} onDiscard={() => setDraft(null)} />;
}

// Mould picker, then Sakhtsazi (or a ready body once the player has made one), then the base
// coat (M4). The draft piece is created as soon as the body exists, so leaving at the base coat
// keeps it: "Continue your piece" opens it in the editor (base coat is a tab there too).
function Picker({ profile, onStart }: { profile: Profile; onStart: (p: Piece) => void }) {
  // A letter taken on the order board fixes the object (M5).
  const [order] = useState(() => findOrder(app.get().pendingOrderId));
  const objects: PaintableType[] = order ? [order.objectType as PaintableType] : mouldsFor(profile);
  const [stage, setStage] = useState<'mould' | 'make' | 'base'>('mould');
  const [obj, setObj] = useState<PaintableType>(objects[0]);
  const [body, setBody] = useState<Piece | null>(null);
  const [seed] = useState(() => newId('s'));
  const bases = PIGMENTS.filter((p) => profile.unlocked.pigments.includes(p.id) && p.id !== 'gold');
  const asked = order?.brief.find((r) => r.type === 'baseColor');
  const firstAsked = asked?.type === 'baseColor' ? bases.find((b) => asked.anyOf.includes(b.id)) : undefined;
  const [base, setBaseColor] = useState(firstAsked?.id ?? bases.find((b) => b.id === 'vermilion')?.id ?? bases[0].id);
  const leave = () => {
    clearPendingOrder();
    go('workshop');
  };
  const made = profile.sakhtsazi;
  // M7: in Shagird mode the ready body comes first once a body has been made (SPEC 3.3, short Sakhtsazi).
  const readyFirst = ordersOn(profile) && profile.settings.mode === 'shagird' && !!made && made.runs > 0;

  async function createBody(grade: number) {
    const now = Date.now();
    const piece: Piece = {
      id: newId(),
      objectType: obj,
      mouldGrade: grade,
      baseColor: base,
      nodes: [],
      finish: { varnish: 0, polish: 0 },
      createdAt: now,
      updatedAt: now,
    };
    if (order) piece.orderId = order.id;
    await repo.savePiece(piece);
    updateProfile((p) => ({ ...p, draftId: piece.id }));
    clearPendingOrder();
    setBody(piece);
    setStage('base');
  }

  async function made_(r: BodyResult) {
    updateProfile((p) => ({ ...p, sakhtsazi: recordRun(p.sakhtsazi, r.grade) }));
    await createBody(r.grade);
  }

  // The body is already saved as the draft, so leaving the base coat screen keeps it (with the colour picked).
  async function saveAndLeave() {
    if (body) await repo.savePiece({ ...body, baseColor: base, updatedAt: Date.now() });
    go('workshop');
  }

  async function start() {
    if (!body) return;
    const piece = { ...body, baseColor: base, updatedAt: Date.now() };
    await repo.savePiece(piece);
    onStart(piece);
  }

  if (stage === 'make') {
    return (
      <Sakhtsazi
        objectType={obj}
        seed={seed}
        reducedMotion={reducedMotion(profile)}
        onDone={(r) => void made_(r)}
        onBack={() => setStage('mould')}
      />
    );
  }

  if (stage === 'base' && body) {
    return (
      <section class="scene paint">
        <button class="back" onClick={() => void saveAndLeave()}>Save and leave</button>
        <h2>The base coat</h2>
        <p class="sub">A naqash always starts with one strong colour.</p>
        <GrandpaTip profile={profile} id="base" />
        <div class="body-preview">
          <Thumb piece={{ ...body, baseColor: base }} width={surfaceFor(obj).shape === 'circle' ? 220 : 300} label="Base coat preview" />
        </div>
        <p class="sub center-text">Body: {gradeLabel(body.mouldGrade)}</p>
        <Swatches ids={bases.map((b) => b.id)} value={base} onPick={setBaseColor} label="Base coat" />
        <button class="primary wide" onClick={() => void start()} data-testid="begin">Begin painting</button>
      </section>
    );
  }

  return (
    <section class="scene paint">
      <button class="back" onClick={leave}>Back</button>
      <h2>Choose a mould</h2>
      <p class="sub">First the sakhtsaz makes the body from paper pulp, pressed on a wooden mould.</p>
      {order && (
        <div class="order-note" data-testid="order-note">
          <strong>Letter from {order.patron}</strong>
          <BriefList order={order} />
        </div>
      )}
      <div class="choice-row" role="radiogroup" aria-label="Mould">
        {objects.map((o) => (
          <button key={o} role="radio" aria-checked={o === obj} class={o === obj ? 'chip on' : 'chip'} onClick={() => setObj(o)}>
            {SURFACES[o].label}
          </button>
        ))}
      </div>
      <div class={`preview mould ${surfaceFor(obj).shape}`} style={{ aspectRatio: String(surfaceFor(obj).aspect) }} />
      {readyFirst && made ? (
        <>
          <button class="primary wide" onClick={() => void createBody(made.best)} data-testid="skip-body">
            Use your ready body ({gradeLabel(made.best)})
          </button>
          <button class="wide" onClick={() => setStage('make')} data-testid="make-body">Make a new body</button>
        </>
      ) : (
        <>
          <button class="primary wide" onClick={() => setStage('make')} data-testid="make-body">Make the body</button>
          {made && made.runs > 0 && (
            <button class="wide" onClick={() => void createBody(made.best)} data-testid="skip-body">
              Use a ready body ({gradeLabel(made.best)}, your best)
            </button>
          )}
        </>
      )}
    </section>
  );
}

type EditorTab = 'brush' | 'stamp' | 'ground' | 'border' | 'base';

function Editor({ profile, initial, firstTab, onDiscard }: { profile: Profile; initial: Piece; firstTab: EditorTab; onDiscard: () => void }) {
  const surface = surfaceFor(initial.objectType);
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<PaintView | null>(null);
  const piece = useRef(initial);
  const hist = useRef(new History<Doc>(docOf(initial)));
  const saver = useRef(createAutosave(() => repo.savePiece(piece.current), 800));
  const [, bump] = useState(0); // re-render toolbars after history changes

  const pigments = PIGMENTS.filter((p) => profile.unlocked.pigments.includes(p.id));
  const [tab, setTab] = useState<EditorTab>(firstTab);
  const [brushKind, setBrushKind] = useState<'fine' | 'vine'>('fine');
  // M6: the tray shows unlocked motifs only; the rest arrive with finished pieces and journeys.
  const motifs = ordersOn(profile) ? MOTIFS.filter((m) => profile.unlocked.motifs.includes(m.id)) : MOTIFS;
  const lockedMotifs = MOTIFS.length - motifs.length;
  const [motifId, setMotifId] = useState(motifs.some((m) => m.id === 'rose') ? 'rose' : motifs[0]?.id ?? 'rose');
  const [selected, setSelected] = useState<string | null>(null);
  // M9: a restore puzzle shows Grandpa's faded original over the piece, until hidden.
  const work = restoreFor(findOrder(initial.orderId));
  const [ghostOn, setGhostOn] = useState(true);
  const [color, setColor] = useState(initial.baseColor === 'gold' ? 'white' : 'gold');
  // Motifs keep a colour of their own, apart from the brush: each starts in its natural colour,
  // unless the player has not got it yet or it would vanish into the base coat.
  const naturalFill = (id: string) => {
    const f = motifDef(id)?.defaultFill;
    const base = piece.current.baseColor;
    return f && f !== base && profile.unlocked.pigments.includes(f) ? f : base === 'gold' ? 'white' : 'gold';
  };
  const [stampColor, setStampColor] = useState(() => naturalFill(motifId));
  const [size, setSize] = useState<number>(BRUSH_SIZES[1].width);
  const [sym, setSym] = useState<Symmetry>(surface.defaultSym);
  const [guides, setGuides] = useState(true);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // A blank piece can still be finished (a plain coat is a choice), but only on a second tap.
  const [confirmBlank, setConfirmBlank] = useState(false);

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

  // Created in a layout effect so it exists before the settings effects below run.
  useLayoutEffect(() => {
    const v = new PaintView(host.current!, reducedMotion(profile));
    view.current = v;
    v.setPiece(piece.current);
    v.onPaint = () => play('brush');
    v.onGrow = () => play('bloom');
    v.onCommit = (n: StrokeNode) => {
      if (n.tool === 'ground') haptic(8);
      edit((d) => addNode(d, n));
    };
    v.onDocEdit = (fn) => {
      const before = hist.current.value.nodes.length;
      edit(fn);
      // A new stamp gets a soft pluck and a tiny buzz (M8); moves and turns stay quiet.
      if (hist.current.value.nodes.length > before) {
        play('stamp');
        haptic(8);
      }
    };
    v.onSelect = setSelected;
    const offHide = flushOnHide(saver.current);
    const onKey = (e: KeyboardEvent) => {
      const sel = v.selection;
      if (sel && (e.key === 'Delete' || e.key === 'Backspace') && !(e.target instanceof HTMLInputElement)) {
        edit((d) => removeTree(d, sel));
        e.preventDefault();
        return;
      }
      if (sel && e.key === 'Escape') return v.select(null);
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

  const viewTool: ToolId = tab === 'brush' ? brushKind : tab === 'stamp' ? 'stamp' : tab === 'ground' ? 'ground' : 'none';
  // Layout effects: the view must have the new tool and settings before the next pointer event.
  // A plain effect runs a frame later, so a quick tap after picking a motif used the old one.
  useLayoutEffect(() => view.current?.setTool(viewTool), [viewTool]);
  useLayoutEffect(() => view.current?.setBrush({ color, width: size }), [color, size]);
  useLayoutEffect(() => view.current?.setStamp({ motifId, fill: stampColor, outline: 'none', scale: 1 }), [motifId, stampColor]);
  useLayoutEffect(() => view.current?.setSymmetry(sym), [sym]);
  useLayoutEffect(() => view.current?.setGhost(work && ghostOn ? work.nodes : null), [ghostOn]);
  useLayoutEffect(() => view.current?.setGuides(guides), [guides]);

  // Painting is done: on to the finishing bench (gold, varnish, polish, reveal). The piece stays
  // the draft until the reveal puts it on the shelf.
  async function finish() {
    if (piece.current.nodes.length === 0 && !confirmBlank) return setConfirmBlank(true);
    await saver.current.flush();
    await repo.savePiece({ ...piece.current, finish: { varnish: 0, polish: 0 }, updatedAt: Date.now() });
    go('finish');
  }

  async function discard() {
    if (!confirmDiscard) return setConfirmDiscard(true);
    saver.current.dispose();
    await repo.deletePiece(piece.current.id);
    updateProfile((p) => ({ ...p, draftId: undefined }));
    onDiscard();
  }

  const order = findOrder(initial.orderId);
  const met = order ? order.brief.filter((r) => evaluateRule(piece.current, r).pass).length : 0;
  const h = hist.current;
  const strokes = piece.current.nodes.length;
  // Painting something clears the blank-piece check, so a later Clear asks again.
  useEffect(() => {
    if (strokes > 0) setConfirmBlank(false);
  }, [strokes]);
  const selectedNode = selected ? findMotif(piece.current, selected) : undefined;
  const grounds = piece.current.nodes.filter(isGround);
  const borders = piece.current.nodes.filter((n): n is BorderNode => n.kind === 'border');
  const band = nextBand(surface, borders);
  const symRow = (
    <div class="choice-row sym" aria-label="Symmetry">
      {surface.folds.map((f) => (
        <button key={f} class={sym.fold === f ? 'chip on' : 'chip'} aria-pressed={sym.fold === f} onClick={() => setSym({ ...sym, fold: f })}>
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
  );

  return (
    <section class="scene paint editor">
      <div class="topbar">
        <button class="back" onClick={() => void saver.current.flush().then(() => go('workshop'))}>Back</button>
        <span class="body-chip" title="How smooth the body is (from Sakhtsazi)">Body: {gradeLabel(initial.mouldGrade)}</span>
        <span class="spacer" />
        <button class="icon" onClick={undo} disabled={!h.canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
        <button class="icon" onClick={redo} disabled={!h.canRedo} aria-label="Redo" title="Redo (Ctrl+Y)">↷</button>
      </div>

      {order && (
        <details class="order-strip" data-testid="order-strip">
          <summary>{order.patron}: {met} of {order.brief.length} asks met</summary>
          <BriefList order={order} piece={piece.current} />
        </details>
      )}

      <div ref={host} class={`canvas-host ${surface.shape}`} role="img" aria-label={`${surface.label}, ready to paint on`} data-testid="paint-canvas" />
      {work && (
        <button class="link" onClick={() => setGhostOn(!ghostOn)} data-testid="ghost-toggle">
          {ghostOn ? 'Hide the old lines' : 'Show the old lines'}
        </button>
      )}

      <div class="tabs" role="tablist">
        {(['brush', 'stamp', 'ground', 'border', 'base'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} class={tab === t ? 'tab on' : 'tab'} onClick={() => setTab(t)}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {(tab === 'brush' || tab === 'stamp' || tab === 'border') && <GrandpaTip profile={profile} id={tab} />}

      {tab === 'brush' && (
        <>
          <div class="choice-row" aria-label="Brush">
            <button class={brushKind === 'fine' ? 'chip on' : 'chip'} aria-pressed={brushKind === 'fine'} onClick={() => setBrushKind('fine')}>Fine brush</button>
            <button class={brushKind === 'vine' ? 'chip on' : 'chip'} aria-pressed={brushKind === 'vine'} onClick={() => setBrushKind('vine')}>Vine (leaves grow)</button>
          </div>
          <Swatches ids={pigments.map((p) => p.id)} value={color} onPick={setColor} label="Paint colour" />
          <div class="choice-row" aria-label="Brush size">
            {BRUSH_SIZES.map((b) => (
              <button key={b.id} class={b.width === size ? 'chip on' : 'chip'} aria-pressed={b.width === size} onClick={() => setSize(b.width)}>
                <span class="dot" style={{ width: `${Math.max(3, b.width * 600)}px`, height: `${Math.max(3, b.width * 600)}px` }} />
                {b.label}
              </button>
            ))}
          </div>
          {symRow}
        </>
      )}

      {tab === 'stamp' && (
        <>
          <div class="tray" role="radiogroup" aria-label="Motifs">
            {motifs.map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={m.id === motifId}
                class={m.id === motifId ? 'motif-btn on' : 'motif-btn'}
                title={m.local ? `${m.name} (${m.local})` : m.name}
                aria-label={m.name}
                data-motif={m.id}
                onClick={() => {
                  setMotifId(m.id);
                  setStampColor(naturalFill(m.id));
                }}
              >
                <MotifIcon id={m.id} fill={profile.unlocked.pigments.includes(m.defaultFill) ? m.defaultFill : stampColor} />
              </button>
            ))}
          </div>
          {lockedMotifs > 0 && !selectedNode && (
            <p class="sub hint" data-testid="locked-motifs">{lockedMotifs} more motifs wait in Grandpa's notebook. Finish pieces and open new cities to find them.</p>
          )}
          <p class="sub hint">{selectedNode ? selectedHint(selectedNode.motifId, !!selectedNode.parentId) : stampHint(motifId)}</p>
          <Swatches
            ids={pigments.map((p) => p.id)}
            value={selectedNode ? selectedNode.fill : stampColor}
            onPick={(c) => {
              setStampColor(c);
              if (selectedNode) edit((d) => updateMotif(d, selectedNode.id, { fill: c }));
            }}
            label="Motif colour"
          />
          {selectedNode && (
            <div class="choice-row" aria-label="Selected motif">
              <button
                class={selectedNode.outline === 'gold' ? 'chip on' : 'chip'}
                aria-pressed={selectedNode.outline === 'gold'}
                onClick={() => edit((d) => updateMotif(d, selectedNode.id, { outline: selectedNode.outline === 'gold' ? 'none' : 'gold' }))}
              >
                Gold edge
              </button>
              <button class={selectedNode.flip ? 'chip on' : 'chip'} aria-pressed={!!selectedNode.flip} onClick={() => edit((d) => updateMotif(d, selectedNode.id, { flip: !selectedNode.flip }))}>
                Flip
              </button>
              <button class="chip" onClick={() => edit((d) => placeInside(d, selectedNode.id, motifId, stampColor))}>
                Put {motifDef(motifId)?.name.toLowerCase()} inside
              </button>
              {selectedNode.parentId && (
                <button class="chip" onClick={() => edit((d) => setParent(d, selectedNode.id, undefined))}>Take out</button>
              )}
              <button class="chip" onClick={() => edit((d) => removeTree(d, selectedNode.id))}>Delete</button>
            </div>
          )}
          {strokes > 0 && grounds.length === 0 && (
            <p class="center-text">
              <button class="link" onClick={() => setTab('ground')} data-testid="to-ground">Bare space left? Fill the ground with fine scrolls</button>
            </p>
          )}
          {symRow}
        </>
      )}

      {tab === 'ground' && (
        <>
          <p class="sub hint">Sweep your finger over the bare ground. Fine scrolls open behind your flowers.</p>
          <Swatches ids={pigments.map((p) => p.id)} value={color} onPick={setColor} label="Ground work colour" />
          {color === piece.current.baseColor && <p class="sub hint">This is the base coat's own colour, so it will hide. Pick another.</p>}
          {symRow}
          {grounds.length > 0 && (
            <button class="link" onClick={() => edit((d) => ({ ...d, nodes: d.nodes.filter((n) => !isGround(n)) }))}>Clear the ground</button>
          )}
        </>
      )}

      {tab === 'border' && (
        <>
          <p class="sub hint">Borders run round the rim. Each new one goes just inside the last.</p>
          <Swatches ids={pigments.map((p) => p.id)} value={color} onPick={setColor} label="Border colour" />
          <div class="tray borders" aria-label="Add a border">
            {BORDERS.map((b) => (
              <button key={b.id} class="border-btn" data-border={b.id} disabled={!band} onClick={() => band && edit((d) => addNode(d, { kind: 'border', id: newId('b'), patternId: b.id, band, color }))}>
                <Thumb piece={galleryPiece(initial.objectType, piece.current.baseColor, [{ kind: 'border', id: 'x', patternId: b.id, band: [0.035, 0.12], color }], 'icon')} width={initial.objectType === 'boxLid' ? 84 : 64} />
                <span>{b.name}</span>
              </button>
            ))}
          </div>
          {!band && <p class="sub hint">The rim is full. Remove a border to add another.</p>}
          {borders.length > 0 && (
            <ul class="border-list">
              {borders.map((b, i) => (
                <li key={b.id}>
                  <span class="sw" style={{ background: PIGMENTS.find((p) => p.id === b.color)?.css }} />
                  {i + 1}. {BORDERS.find((x) => x.id === b.patternId)?.name ?? b.patternId}
                  <button class="link" onClick={() => edit((d) => replaceNode(d, { ...b, color }))} disabled={b.color === color}>Use this colour</button>
                  <button class="link" onClick={() => edit((d) => removeNode(d, b.id))}>Remove</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === 'base' && (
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
        <button class="primary" onClick={() => void finish()} data-testid="finish">
          {strokes === 0 && confirmBlank ? 'Nothing painted yet. Tap again to finish it plain' : 'Finish piece'}
        </button>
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

const TAB_LABEL = { brush: 'Brush', stamp: 'Motifs', ground: 'Ground', border: 'Border', base: 'Base' } as const;

function stampHint(motifId: string) {
  const m = motifDef(motifId);
  return m ? `${m.name}${m.local ? ` (${m.local})` : ''}: ${m.meaning} Tap the piece to place it.` : '';
}

function selectedHint(motifId: string, nested: boolean) {
  const name = motifDef(motifId)?.name ?? 'Motif';
  return nested
    ? `${name}, tucked inside another motif. Drag it out to free it.`
    : `${name}: drag to move, drag the gold handle to turn and resize. Drop it on a bigger motif to tuck it inside.`;
}

// A motif drawn small for the tray. Same shapes and colours as on the piece.
function MotifIcon({ id, fill, size = 44 }: { id: string; fill: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size * dpr;
    c.height = size * dpr;
    const ctx = c.getContext('2d')!;
    const k = (size / 2) * 0.92 * dpr;
    ctx.setTransform(k, 0, 0, k, (size / 2) * dpr, (size / 2) * dpr);
    drawLayers(ctx, motifShape(id), fill, `m:${id}`, false, k);
  }, [id, fill, size]);
  return <canvas ref={ref} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}
