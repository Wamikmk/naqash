// The plate on the bench: the first thing on the first screen. Tap it and a ring of flowers opens,
// before any menu or instruction. If the player likes what grows, it becomes a real piece in the
// editor. The plate is kept while the page is open, so a look at the notebook does not lose it.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { go, reducedMotion, repo, updateProfile } from './runtime';
import type { Profile } from '../save/schema';
import { newId, type Piece } from '../game/types';
import { BENCH_BASE, BENCH_BODY, practiceTap } from '../game/practice';
import { PaintView } from '../engine/paintView';
import { haptic, play } from '../audio/sfx';

const blank = (): Piece => ({
  id: 'bench', objectType: 'plate', mouldGrade: BENCH_BODY, baseColor: BENCH_BASE, nodes: [],
  finish: { varnish: 0, polish: 0 }, createdAt: 0, updatedAt: 0,
});
let onBench = blank();

export function BenchPlate({ profile }: { profile: Profile }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<PaintView | null>(null);
  const [touched, setTouched] = useState(onBench.nodes.length > 0);
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    const v = new PaintView(host.current!, reducedMotion(profile));
    view.current = v;
    v.setGuides(false);
    v.setTool('bloom');
    v.setPiece(onBench);
    v.onTap = (x, y) => {
      const { ground, motif } = practiceTap(onBench.nodes, x, y);
      // Two steps, so the ground is there first and the flowers open over it.
      for (const n of [ground, motif]) {
        onBench = { ...onBench, nodes: [...onBench.nodes, n] };
        v.setPiece(onBench);
      }
      play('stamp');
      haptic(8);
      setTouched(true);
    };
    return () => v.destroy();
  }, []);

  function wipe() {
    onBench = blank();
    view.current?.setPiece(onBench);
    setTouched(false);
  }

  async function keep() {
    if (busy) return;
    setBusy(true);
    const now = Date.now();
    const piece: Piece = { ...onBench, id: newId(), createdAt: now, updatedAt: now };
    await repo.savePiece(piece);
    updateProfile((p) => ({ ...p, draftId: piece.id }));
    onBench = blank();
    go('paint');
  }

  return (
    <div class="bench" data-testid="bench">
      <div class="bench-top">
        <div ref={host} class="canvas-host circle" role="img" aria-label="A red plate on the workbench. Tap it to paint flowers." />
        {!touched && <span class="tap-here" aria-hidden="true" />}
      </div>
      {touched ? (
        <>
          <button class="primary wide" onClick={() => void keep()} disabled={busy} data-testid="keep-plate">Keep painting this plate</button>
          <button class="link on-wood" onClick={wipe}>Wipe it clean</button>
        </>
      ) : (
        <p class="bench-line">A plate is waiting on the bench. Tap it.</p>
      )}
    </div>
  );
}
