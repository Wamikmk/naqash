import { useEffect, useState } from 'preact/hooks';
import { go, repo, updateProfile } from '../runtime';
import type { Profile } from '../../save/schema';
import type { Piece } from '../../game/types';

const CSS: Record<string, string> = {
  vermilion: '#b3261e',
  lampBlack: '#1b1b1b',
  green: '#1f5e3a',
  white: '#f3ede1',
};

export function Shelf({ profile }: { profile: Profile }) {
  const [pieces, setPieces] = useState<Piece[] | null>(null);

  useEffect(() => {
    void repo.listPieces().then(setPieces);
  }, [profile.shelf.length]);

  async function remove(id: string) {
    await repo.deletePiece(id);
    updateProfile((p) => ({ ...p, shelf: p.shelf.filter((x) => x !== id) }));
  }

  return (
    <section class="scene shelf">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>Workshop shelf</h2>
      {pieces === null && <p>Loading...</p>}
      {pieces?.length === 0 && <p class="sub">Nothing yet. Every piece you finish will rest here.</p>}
      <ul class="grid">
        {pieces?.map((p) => (
          <li key={p.id}>
            <div class="plate small" style={{ background: CSS[p.baseColor] ?? '#999' }} />
            <small>{new Date(p.createdAt).toLocaleDateString()}</small>
            <button class="link" onClick={() => void remove(p.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
