// Plain names for unlocks, for the reveal card and the map (M6).
import type { Unlock } from '../content/cities';
import { motifDef } from '../motifs/registry';
import { pigment } from '../content/pigments';
import { SURFACES, type PaintableType } from '../engine/surfaces';

export function objectLabel(id: string): string {
  if (id === 'kalamdan') return (SURFACES as Record<string, { label: string }>)[id]?.label ?? 'Pen case (kalamdan)';
  return SURFACES[id as PaintableType]?.label ?? id;
}

export function unlockNames(u: Unlock): string[] {
  return [
    ...(u.objects ?? []).map((o) => `${objectLabel(o)} mould`),
    ...(u.motifs ?? []).map((m) => motifDef(m)?.name ?? m),
    ...(u.pigments ?? []).map((p) => `${pigment(p)?.label ?? p} paint`),
  ];
}

export function listText(xs: string[]): string {
  if (xs.length <= 1) return xs.join('');
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}
