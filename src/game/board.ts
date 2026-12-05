// Every letter the workshop can receive, in one place (M9): the authored city letters (M5), the
// daily visitor at the window, and Grandpa's lost works to restore. Pieces store only the order id,
// so findOrder must resolve any of the three, including a daily letter from an earlier day.

import type { Profile } from '../save/schema';
import { ORDERS } from '../content/orders';
import { RESTORES, RESTORE_PREFIX, type RestoreWork } from '../content/restores';
import { availableOrders, orderById, type Order } from './orders';
import { dailyById, dailyOrder, dayKey } from './daily';

export const RESTORE_COINS = 12;

export function restoreOrder(w: RestoreWork): Order {
  return {
    id: `${RESTORE_PREFIX}${w.id}`,
    patron: w.patron,
    city: w.city,
    objectType: w.objectType,
    letter: w.letter,
    brief: [{ type: 'baseColor', anyOf: [w.baseColor] }, { type: 'restore', id: w.id, min: 0.6 }],
    bonus: [{ type: 'restore', id: w.id, min: 0.85 }],
    coins: RESTORE_COINS,
  };
}

export const RESTORE_ORDERS: readonly Order[] = RESTORES.map(restoreOrder);

export function isRestoreId(id: string | undefined): boolean {
  return !!id && id.startsWith(RESTORE_PREFIX);
}

/** The restore work behind an order, for the faded guide in the editor. */
export function restoreFor(order: Order | undefined): RestoreWork | undefined {
  if (!order || !isRestoreId(order.id)) return undefined;
  return RESTORES.find((w) => `${RESTORE_PREFIX}${w.id}` === order.id);
}

export function findOrder(id: string | undefined): Order | undefined {
  return orderById(ORDERS, id) ?? dailyById(id) ?? orderById(RESTORE_ORDERS, id);
}

export interface Board {
  daily: Order;
  letters: Order[];
  restores: Order[];
}

export function board(p: Profile, now: Date = new Date()): Board {
  return { daily: dailyOrder(dayKey(now)), letters: availableOrders(p, ORDERS), restores: availableOrders(p, RESTORE_ORDERS) };
}

/** Letters not yet answered: today's visitor counts until answered, then waits for tomorrow. */
export function newLetters(p: Profile, now: Date = new Date()): number {
  const b = board(p, now);
  return [b.daily, ...b.letters, ...b.restores].filter((o) => p.bestStars[o.id] === undefined).length;
}
