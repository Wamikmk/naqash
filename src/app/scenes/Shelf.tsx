import { useEffect, useRef, useState } from 'preact/hooks';
import { go, repo, showcase, updateProfile } from '../runtime';
import type { Profile } from '../../save/schema';
import type { Piece } from '../../game/types';
import { renderFinished } from '../../engine/finish';
import { surfaceFor } from '../../engine/surfaces';

export function Shelf({ profile }: { profile: Profile }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    // Only finished pieces: the shelf order lives in the profile; a draft in progress is not shown.
    void Promise.all(profile.shelf.map((id) => repo.loadPiece(id))).then((ps) =>
      setPieces(ps.filter((p): p is Piece => !!p)),
    );
  }, [profile.shelf.length]);

  async function remove(id: string) {
    // A removed piece is gone for good (no undo, no trash), so ask first.
    if (!window.confirm('Remove this piece from your shelf? It cannot be brought back.')) return;
    await repo.deletePiece(id);
    updateProfile((p) => ({ ...p, shelf: p.shelf.filter((x) => x !== id) }));
  }

  return (
    <section class="scene shelf">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>Workshop shelf</h2>
      {!!pieces?.length && <p class="sub">Tap a piece to see it on the turntable.</p>}
      {pieces === null && <p>Loading...</p>}
      {pieces?.length === 0 && <p class="sub">Nothing yet. Every piece you finish will rest here.</p>}
      <ul class="grid">
        {pieces?.map((p) => (
          <li key={p.id}>
            <button class="thumb-btn" onClick={() => showcase(p.id)} aria-label="Show this piece on the turntable" data-testid="shelf-piece">
              <Thumb piece={p} />
            </button>
            <small>{new Date(p.createdAt).toLocaleDateString()}</small>
            <button class="link" onClick={() => void remove(p.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The shelf on the first screen: the newest pieces, standing on wood. Tap one to see it turn.
const STRIP = 4;
export function ShelfStrip({ profile }: { profile: Profile }) {
  const ids = profile.shelf.slice(-STRIP).reverse();
  const [pieces, setPieces] = useState<Piece[]>([]);
  useEffect(() => {
    let alive = true;
    void Promise.all(ids.map((id) => repo.loadPiece(id))).then((ps) => alive && setPieces(ps.filter((p): p is Piece => !!p)));
    return () => void (alive = false);
  }, [ids.join()]);
  if (profile.shelf.length === 0) return null;
  return (
    <div class="shelf-strip" data-testid="shelf-strip">
      <div class="shelf-row">
        {pieces.map((p) => (
          <button key={p.id} class="thumb-btn" onClick={() => showcase(p.id)} aria-label="Show this piece on the turntable">
            <Thumb piece={p} width={surfaceFor(p.objectType).aspect > 1 ? 96 : 76} />
          </button>
        ))}
      </div>
      <div class="shelf-board" />
      <button class="link" onClick={() => go('shelf')} data-testid="shelf">
        {profile.shelf.length === 1 ? 'Your shelf: 1 piece' : `Your shelf: all ${profile.shelf.length} pieces`}
      </button>
    </div>
  );
}

export function Thumb({ piece, width = 120, label = 'Finished piece' }: { piece: Piece; width?: number; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const s = surfaceFor(piece.objectType);
  const h = Math.round(width / s.aspect);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = width * dpr;
    c.height = h * dpr;
    renderFinished(c.getContext('2d')!, piece, { w: width, h, dpr });
  }, [piece, width]);
  return <canvas ref={ref} class="thumb" style={{ width: `${width}px`, height: `${h}px` }} role="img" aria-label={label} />;
}
