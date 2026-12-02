// PNG export (M3): the finished piece on warm paper, with a soft shadow and a small maker's line.
// Rendered from the scene graph at full size, so the picture is sharp whatever the screen.

import type { Piece } from '../game/types';
import { renderFinished } from '../engine/finish';
import { surfaceFor } from '../engine/surfaces';

export const EXPORT_H = 1200; // height of the object in the picture, px

export function exportCanvas(piece: Piece, objH = EXPORT_H): HTMLCanvasElement {
  const s = surfaceFor(piece.objectType);
  const objW = Math.round(objH * s.aspect);
  const pad = Math.round(objH * 0.12);
  const foot = Math.round(objH * 0.08);
  const c = document.createElement('canvas');
  c.width = objW + pad * 2;
  c.height = objH + pad * 2 + foot;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f3ede1';
  ctx.fillRect(0, 0, c.width, c.height);

  const obj = document.createElement('canvas');
  obj.width = objW;
  obj.height = objH;
  renderFinished(obj.getContext('2d')!, piece, { w: objW, h: objH, dpr: 1 });
  ctx.save();
  ctx.shadowColor = 'rgba(60,35,15,0.32)';
  ctx.shadowBlur = objH * 0.04;
  ctx.shadowOffsetY = objH * 0.022;
  ctx.drawImage(obj, pad, pad);
  ctx.restore();

  ctx.fillStyle = '#7d6a58';
  ctx.font = `italic ${Math.round(objH * 0.03)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Naqash · painted ${new Date(piece.updatedAt || piece.createdAt).toLocaleDateString()}`, c.width - pad, c.height - foot * 0.6);
  return c;
}

export function exportFileName(piece: Piece): string {
  const d = new Date(piece.updatedAt || piece.createdAt).toISOString().slice(0, 10);
  return `naqash-${surfaceFor(piece.objectType).label.toLowerCase().replace(/\s+/g, '-')}-${d}.png`;
}

export function pngBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture'))), 'image/png'));
}

// Save the picture: download where possible. On phones that can share files (iOS Safari, Android
// Chrome) the share sheet offers "Save image" too.
export async function savePicture(piece: Piece, share = false): Promise<'shared' | 'downloaded'> {
  const blob = await pngBlob(exportCanvas(piece));
  const name = exportFileName(piece);
  if (share) {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'My Naqash piece' });
      return 'shared';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}

export function canShareFiles(): boolean {
  try {
    const f = new File([new Uint8Array(1)], 'x.png', { type: 'image/png' });
    return !!navigator.canShare?.({ files: [f] });
  } catch {
    return false;
  }
}
