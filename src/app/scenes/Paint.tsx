// M0 stub. The real paint engine arrives in M1 (SPEC.md section 5).
import { useState } from 'preact/hooks';
import { go, repo, updateProfile, notify } from '../runtime';
import type { Profile } from '../../save/schema';
import { newId, type Piece } from '../../game/types';

const BASES = [
  { id: 'vermilion', css: '#b3261e', label: 'Vermilion' },
  { id: 'lampBlack', css: '#1b1b1b', label: 'Lamp black' },
  { id: 'green', css: '#1f5e3a', label: 'Green' },
  { id: 'white', css: '#f3ede1', label: 'White' },
];

export function Paint({ profile }: { profile: Profile }) {
  const [base, setBase] = useState(BASES[0].id);

  async function finish() {
    const now = Date.now();
    const piece: Piece = {
      id: newId(),
      objectType: 'plate',
      mouldGrade: 1,
      baseColor: base,
      nodes: [],
      finish: { varnish: 0, polish: 0 },
      createdAt: now,
      updatedAt: now,
    };
    await repo.savePiece(piece);
    updateProfile((p) => ({ ...p, shelf: [...p.shelf, piece.id], coins: p.coins + 5 }));
    notify('Placed on the shelf. +5 coins');
    go('shelf');
  }

  return (
    <section class="scene paint">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>Base coat</h2>
      <p class="sub">The paint engine is built in module M1. For now, pick a base colour to test saving.</p>
      <div class="plate" style={{ background: BASES.find((b) => b.id === base)?.css }} aria-label="Plate preview" />
      <div class="swatches">
        {BASES.map((b) => (
          <button
            key={b.id}
            class={b.id === base ? 'swatch on' : 'swatch'}
            style={{ background: b.css }}
            aria-label={b.label}
            onClick={() => setBase(b.id)}
          />
        ))}
      </div>
      <button class="primary" onClick={() => void finish()}>Finish piece ({profile.settings.mode})</button>
    </section>
  );
}
