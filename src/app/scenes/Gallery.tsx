// Debug gallery (M2): every motif and border drawn by the real renderer, plus a few sample
// compositions. Open with #gallery in the URL (no link in the game, so players never land here).
// Used to review motif art (and for the Kashmiri reviewer), not part of the game flow.

import { go } from '../runtime';
import type { MotifNode, ObjectType, Piece, SceneNode } from '../../game/types';
import { MOTIFS } from '../../motifs/registry';
import { BORDERS } from '../../motifs/borders';
import { makeMotif } from '../../engine/motifOps';
import { useState } from 'preact/hooks';
import { Thumb } from './Shelf';
import { ShowcaseView } from './Showcase';

export function galleryPiece(objectType: ObjectType, baseColor: string, nodes: SceneNode[], id = 'gallery'): Piece {
  return { id, objectType, mouldGrade: 1, baseColor, nodes, finish: { varnish: 0, polish: 0 }, createdAt: 0, updatedAt: 0 };
}

const one = (motifId: string, fill: string, outline: 'gold' | 'none', extra: Partial<MotifNode> = {}): MotifNode => ({
  ...makeMotif({ motifId, x: 0.5, y: 0.5, fill, outline, scale: 2.2, id: `g_${motifId}` }),
  ...extra,
});

// Sample compositions, built from the same ops the paint tools use.
export function samples(): { title: string; piece: Piece }[] {
  const rose = makeMotif({ id: 'r', motifId: 'rose', x: 0.5, y: 0.5, fill: 'rosePink', scale: 2.4, outline: 'gold' });
  const inner = makeMotif({ id: 'a', motifId: 'appleBlossom', x: 0.5, y: 0.5, fill: 'white', scale: 1.0, parentId: 'r' });
  const ring = makeMotif({ id: 'c', motifId: 'chinar', x: 0.5, y: 0.2, fill: 'gold', scale: 1.05, sym: { fold: 6, mirror: true }, outline: 'none' });
  const ringIn = makeMotif({ id: 't', motifId: 'tulip', x: 0.5, y: 0.37, fill: 'white', scale: 0.7, rot: Math.PI, sym: { fold: 6, mirror: false } });
  const hub = makeMotif({ id: 'h', motifId: 'arabesque', x: 0.5, y: 0.5, fill: 'gold', scale: 1.1 });
  const birdL = makeMotif({ id: 'b1', motifId: 'bulbul', x: 0.3, y: 0.55, fill: 'ochre', scale: 1.7, outline: 'gold' });
  const birdR: MotifNode = { ...makeMotif({ id: 'b2', motifId: 'kingfisher', x: 0.7, y: 0.55, fill: 'ultramarine', scale: 1.7, outline: 'gold' }), flip: true };
  const tree = makeMotif({ id: 's', motifId: 'sarav', x: 0.5, y: 0.45, fill: 'green', scale: 2.2 });
  const grass = makeMotif({ id: 'z', motifId: 'zambuk', x: 0.5, y: 0.82, fill: 'green', scale: 1.2, sym: { fold: 1, mirror: true } });
  const badams = makeMotif({ id: 'd', motifId: 'badam', x: 0.5, y: 0.3, fill: 'ochre', scale: 1.0, sym: { fold: 8, mirror: false }, outline: 'gold' });
  const hazara = ['rose', 'iris', 'tulip', 'appleBlossom', 'rose', 'tulip', 'iris', 'appleBlossom'].map((m, i) =>
    makeMotif({ id: `hz${i}`, motifId: m, x: 0.5 + 0.27 * Math.sin((i * Math.PI) / 4), y: 0.5 - 0.27 * Math.cos((i * Math.PI) / 4), fill: ['rosePink', 'ultramarine', 'vermilion', 'white'][i % 4], scale: 1.05, rot: (i * Math.PI) / 4 }),
  );
  // A pen case lid (Hamadan): an almond row between two vines, mirrored left to right.
  const penVine = makeMotif({ id: 'pv', motifId: 'vine', x: 0.22, y: 0.5, fill: 'gold', scale: 0.9, rot: Math.PI / 2, sym: { fold: 1, mirror: true }, outline: 'none' });
  const penBadam = makeMotif({ id: 'pb', motifId: 'badam', x: 0.38, y: 0.5, fill: 'white', scale: 0.85, rot: -Math.PI / 2, sym: { fold: 2, mirror: true }, outline: 'gold' });
  const penRose = makeMotif({ id: 'pr', motifId: 'rose', x: 0.5, y: 0.5, fill: 'white', scale: 0.95, outline: 'gold' });
  return [
    { title: 'Pen case lid (kalamdan)', piece: galleryPiece('kalamdan', 'vermilion', [{ kind: 'border', id: 'bd', patternId: 'leafChain', band: [0.045, 0.11], color: 'gold' }, penVine, penBadam, penRose]) },
    { title: 'Flower within flower (nested)', piece: galleryPiece('plate', 'lampBlack', [rose, inner]) },
    { title: 'Chinar ring, 6-fold + mirror', piece: galleryPiece('plate', 'vermilion', [{ kind: 'border', id: 'bd', patternId: 'leafChain', band: [0.039, 0.101], color: 'gold' }, ring, ringIn, hub]) },
    { title: 'Birds facing (flip)', piece: galleryPiece('boxLid', 'white', [tree, grass, birdL, birdR]) },
    { title: 'Almond ring, 8-fold', piece: galleryPiece('plate', 'green', [{ kind: 'border', id: 'bd', patternId: 'dotPetal', band: [0.039, 0.101], color: 'gold' }, badams]) },
    { title: 'Many flowers', piece: galleryPiece('plate', 'lampBlack', [{ kind: 'border', id: 'bd', patternId: 'scroll', band: [0.039, 0.101], color: 'gold' }, ...hazara]) },
  ];
}

export function Gallery() {
  const [turn, setTurn] = useState<Piece | null>(null);
  return (
    <section class="scene gallery" data-testid="gallery">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>Motif gallery</h2>
      <p class="sub">Every motif and border, drawn by the game's own renderer. Debug page for review.</p>

      <h3>Motifs ({MOTIFS.length})</h3>
      <ul class="gal">
        {MOTIFS.map((m) => (
          <li key={m.id} data-motif={m.id}>
            <div class="pair">
              <Thumb piece={galleryPiece('plate', 'white', [one(m.id, m.defaultFill, 'none')])} width={150} />
              <Thumb piece={galleryPiece('plate', 'lampBlack', [one(m.id, m.defaultFill, 'gold')])} width={150} />
            </div>
            <strong>{m.name}</strong>
            {m.local && <em> ({m.local})</em>}
            <small>{m.meaning}</small>
          </li>
        ))}
      </ul>

      <h3>Borders ({BORDERS.length})</h3>
      <ul class="gal">
        {BORDERS.map((b) => (
          <li key={b.id} data-border={b.id}>
            <div class="pair">
              <Thumb piece={galleryPiece('plate', 'vermilion', [{ kind: 'border', id: 'b1', patternId: b.id, band: [0.039, 0.101], color: 'gold' }])} width={150} />
              <Thumb piece={galleryPiece('boxLid', 'ultramarine', [{ kind: 'border', id: 'b1', patternId: b.id, band: [0.034, 0.096], color: 'white' }])} width={190} />
            </div>
            <strong>{b.name}</strong>
            <small>{b.meaning}</small>
          </li>
        ))}
      </ul>

      <h3>Compositions</h3>
      <ul class="gal">
        {samples().map((s) => (
          <li key={s.title}>
            <Thumb piece={s.piece} width={s.piece.objectType === 'kalamdan' ? 420 : s.piece.objectType === 'boxLid' ? 300 : 230} />
            <strong>{s.title}</strong>
            <button onClick={() => setTurn({ ...s.piece, id: `gallery-3d-${s.title}`, finish: { varnish: 1, polish: 1 } })}>See in 3D</button>
          </li>
        ))}
      </ul>
      {turn && (
        <div data-testid="gallery-3d">
          <h3>In 3D</h3>
          <ShowcaseView piece={turn} reducedMotion={false} />
        </div>
      )}
    </section>
  );
}
