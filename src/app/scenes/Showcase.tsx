// Showcase (M3): the finished piece on a 3D turntable, plus "Save picture".
// Three.js loads only here, as its own chunk. Without WebGL the flat picture stays.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { go, notify, reducedMotion, repo } from '../runtime';
import type { Profile } from '../../save/schema';
import type { Piece } from '../../game/types';
import { surfaceFor } from '../../engine/surfaces';
import { Thumb } from './Shelf';
import { canShareFiles, savePicture } from '../../showcase/exportPng';
import { shareCard } from '../../game/shareText';
import { findOrder } from '../../game/board';

type Stage = 'loading' | 'ready' | 'flat';

export function ShowcaseView({ piece, reducedMotion, children }: { piece: Piece; reducedMotion: boolean; children?: ComponentChildren }) {
  const host = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>('loading');
  const [busy, setBusy] = useState(false);
  const share = useRef(canShareFiles());

  useEffect(() => {
    let alive = true;
    let dispose: (() => void) | null = null;
    void import('../../showcase/turntable')
      .then((m) => {
        if (!alive) return;
        if (!m.webglAvailable()) return setStage('flat');
        const t = m.mountTurntable(host.current!, piece, { reducedMotion, onReady: () => alive && setStage('ready') });
        dispose = () => t.dispose();
      })
      .catch(() => alive && setStage('flat'));
    return () => {
      alive = false;
      dispose?.();
    };
  }, [piece.id, piece.updatedAt]);

  async function save(viaShare: boolean) {
    setBusy(true);
    try {
      const how = await savePicture(piece, viaShare, shareCard(piece, findOrder(piece.orderId)));
      if (how === 'downloaded') notify('Picture saved to your downloads.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') notify('Could not save the picture.');
    } finally {
      setBusy(false);
    }
  }

  const s = surfaceFor(piece.objectType);
  return (
    <div class="showcase">
      <div class={`stage3d ${stage}`} data-testid="turntable" data-stage={stage}>
        <div ref={host} class="gl-host" />
        {stage !== 'ready' && (
          <div class="flat">
            <Thumb piece={piece} width={s.aspect > 1.5 ? 320 : 240} />
            {stage === 'loading' && <p class="sub">Setting it on the turntable...</p>}
          </div>
        )}
      </div>
      {stage === 'ready' && <p class="sub hint">{reducedMotion ? 'Drag to turn it.' : 'Drag to turn it, let go and it spins.'}</p>}
      <div class="choice-row">
        <button onClick={() => void save(false)} disabled={busy} data-testid="save-picture">Save picture</button>
        {share.current && <button onClick={() => void save(true)} disabled={busy}>Share</button>}
      </div>
      {children}
    </div>
  );
}

// Scene: open a finished piece from the shelf.
export function Showcase({ profile, pieceId }: { profile: Profile; pieceId?: string }) {
  const [piece, setPiece] = useState<Piece | null | undefined>(undefined);
  useEffect(() => {
    if (!pieceId) return setPiece(null);
    void repo.loadPiece(pieceId).then((p) => setPiece(p ?? null));
  }, [pieceId]);
  return (
    <section class="scene showcase-scene">
      <button class="back" onClick={() => go('shelf')}>Back to the shelf</button>
      {piece === undefined && <p>Loading...</p>}
      {piece === null && <p class="sub">This piece is no longer on the shelf.</p>}
      {piece && <ShowcaseView piece={piece} reducedMotion={reducedMotion(profile)} />}
    </section>
  );
}
