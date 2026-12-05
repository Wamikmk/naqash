// Orders (M5): a patron letter, an object, a brief of rules and an optional bonus.
// The brief text the player reads is generated from the rules (describeRule), so what the order
// asks for and what Ustad's Eye checks can never drift apart.

import type { ObjectType, PigmentId } from './types';
import type { Profile } from '../save/schema';
import { SURFACES, type PaintableType } from '../engine/surfaces';
import { motifDef } from '../motifs/registry';
import { pigment } from '../content/pigments';
import { DETECTORS, type Detector } from './detectors';
import { notebookPage } from '../content/notebook';
import { restoreWork } from '../content/restores';

export type Rule =
  | { type: 'baseColor'; anyOf: PigmentId[] }
  | { type: 'hasMotif'; motifId: string; min: number }
  | { type: 'hasBorder' }
  | { type: 'symmetry'; minFold: number }
  | { type: 'composition'; id: string } // notebook detector id (src/game/detectors.ts)
  | { type: 'coverage'; min: number; max: number } // fraction of the paintable face, 0..1
  | { type: 'contrast' } // motif fills stand out from the base colour
  | { type: 'restore'; id: string; min: number }; // M9: match a faded original (src/content/restores.ts), 0..1

export type RuleType = Rule['type'];
export const RULE_TYPES: readonly RuleType[] = ['baseColor', 'hasMotif', 'hasBorder', 'symmetry', 'composition', 'coverage', 'contrast', 'restore'];

export interface Order {
  id: string; // stored in saves (piece.orderId, profile.bestStars): never rename
  patron: string;
  city: string; // city id, e.g. 'srinagar'
  objectType: ObjectType;
  letter: string; // the patron's handwritten letter (story channel, STORY.md section 3)
  brief: Rule[]; // all must pass for 2 stars
  bonus?: Rule[]; // extra asks for 3 stars
  coins?: number; // full reward at 3 stars (default ORDER_COINS)
  after?: string; // order id that must be finished first (a city's letters form one arc)
}

export const ORDER_COINS = 10;
export const LETTER_MAX_WORDS = 70;

const PAINTABLE = Object.keys(SURFACES) as PaintableType[];

// Content check, run by a unit test over every authored order. Returns problems, empty when fine.
export function validateOrder(o: Order, detectors: Record<string, Detector> = DETECTORS): string[] {
  const errs: string[] = [];
  const at = (m: string) => errs.push(`${o.id}: ${m}`);
  if (!/^[a-z0-9-]+$/.test(o.id)) at('id must be lowercase letters, digits and dashes');
  if (!(PAINTABLE as string[]).includes(o.objectType)) at(`object ${o.objectType} is not paintable yet`);
  if (o.brief.length === 0) at('brief is empty');
  if (!o.letter.trim()) at('letter is empty');
  if (o.letter.split(/\s+/).length > LETTER_MAX_WORDS) at(`letter is longer than ${LETTER_MAX_WORDS} words`);
  if (o.coins !== undefined && (!Number.isInteger(o.coins) || o.coins < 0)) at('coins must be a whole number');
  const surface = (PAINTABLE as string[]).includes(o.objectType) ? SURFACES[o.objectType as PaintableType] : undefined;
  for (const r of [...o.brief, ...(o.bonus ?? [])]) {
    switch (r.type) {
      case 'baseColor':
        if (r.anyOf.length === 0) at('baseColor needs at least one pigment');
        for (const p of r.anyOf) if (!pigment(p)) at(`unknown pigment ${p}`);
        if (r.anyOf.includes('gold')) at('gold is not a base coat');
        break;
      case 'hasMotif':
        if (!motifDef(r.motifId)) at(`unknown motif ${r.motifId}`);
        if (!Number.isInteger(r.min) || r.min < 1) at('hasMotif min must be a whole number >= 1');
        break;
      case 'symmetry':
        if (r.minFold < 2) at('symmetry minFold must be 2 or more');
        if (surface && !surface.folds.some((f) => f >= r.minFold)) at(`${o.objectType} has no ${r.minFold}-fold symmetry`);
        break;
      case 'composition':
        if (!detectors[r.id]) at(`no detector for composition ${r.id} yet`);
        break;
      case 'coverage':
        if (!(r.min >= 0 && r.max <= 1 && r.min < r.max)) at('coverage needs 0 <= min < max <= 1');
        break;
      case 'restore': {
        const w = restoreWork(r.id);
        if (!w) at(`no restore work ${r.id}`);
        else if (w.objectType !== o.objectType) at(`restore ${r.id} is a ${w.objectType}`);
        if (!(r.min > 0 && r.min <= 1)) at('restore min must be in (0, 1]');
        break;
      }
      case 'hasBorder':
      case 'contrast':
        break;
    }
  }
  return errs;
}

function plural(name: string): string {
  if (name.endsWith('leaf')) return name.slice(0, -4) + 'leaves';
  if (name.endsWith('s')) return name + 'es'; // iris, grass
  return name + 's';
}

const FOLD_WORD: Record<number, string> = { 2: 'two', 4: 'four', 6: 'six', 8: 'eight', 12: 'twelve' };

// One short line per rule, for the order card and the Ustad's Eye checklist.
export function describeRule(r: Rule): string {
  switch (r.type) {
    case 'baseColor':
      return `Base coat: ${r.anyOf.map((p) => pigment(p)?.label.toLowerCase() ?? p).join(' or ')}`;
    case 'hasMotif': {
      const name = motifDef(r.motifId)?.name.toLowerCase() ?? r.motifId;
      return r.min === 1 ? `${/^[aeiou]/.test(name) ? 'An' : 'A'} ${name}` : `At least ${r.min} ${plural(name)}`;
    }
    case 'hasBorder':
      return 'A border round the edge';
    case 'symmetry':
      return `A pattern that turns ${FOLD_WORD[r.minFold] ?? r.minFold} times or more`;
    case 'composition': {
      const pg = notebookPage(r.id);
      return pg ? `${pg.name}: ${pg.brief}` : `The ${r.id} pattern`;
    }
    case 'coverage':
      return `Paint between ${Math.round(r.min * 100)}% and ${Math.round(r.max * 100)}% of the face`;
    case 'contrast':
      return 'Motifs that stand out from the base';
    case 'restore':
      return r.min >= 0.85 ? 'Every motif back in its place' : 'Most of the old design back in its place';
  }
}

export function orderById(orders: readonly Order[], id: string | undefined): Order | undefined {
  return id ? orders.find((o) => o.id === id) : undefined;
}

// Letters the player can take now: city reached, and the previous letter of the arc finished.
// Unfinished letters come first; finished ones stay so a player can chase more stars.
export function availableOrders(p: Profile, orders: readonly Order[]): Order[] {
  const open = orders.filter((o) => p.unlocked.cities.includes(o.city) && (!o.after || p.bestStars[o.after] !== undefined));
  const rank = (o: Order) => (p.bestStars[o.id] === undefined ? 0 : p.bestStars[o.id] === 3 ? 2 : 1);
  return open.map((o, i) => ({ o, i })).sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i).map((x) => x.o);
}
