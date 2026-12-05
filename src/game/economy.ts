// Order rewards (M5). Pure functions over the profile, so they are unit tested.
//
// Coins: an order pays its reward scaled by stars (half, three quarters, full), every time.
// Reputation: a city gains the stars you add over your best for that letter, so the first
// 2 stars give +2 and a later 3 star repaint gives +1. Repainting can never farm reputation,
// and a worse repaint never takes anything away (SPEC 3.4: no penalties).

import type { Profile } from '../save/schema';
import { ORDER_COINS, type Order } from './orders';

// Daily letters come to the window, not from a city on the road: they pay coins, not standing (M9).
const NO_STANDING = new Set(['window']);

export const STAR_SHARE: Record<1 | 2 | 3, number> = { 1: 0.5, 2: 0.75, 3: 1 };

export interface Reward {
  coins: number;
  reputation: number;
  newBest: boolean;
}

export function orderReward(order: Order, stars: 1 | 2 | 3, prevBest: number | undefined): Reward {
  const coins = Math.round((order.coins ?? ORDER_COINS) * STAR_SHARE[stars]);
  const before = prevBest ?? 0;
  return { coins, reputation: Math.max(0, stars - before), newBest: stars > before };
}

export function applyOrderResult(p: Profile, order: Order, stars: 1 | 2 | 3): { profile: Profile; reward: Reward } {
  const prev = p.bestStars[order.id];
  const r = orderReward(order, stars, prev);
  const reward = NO_STANDING.has(order.city) ? { ...r, reputation: 0 } : r;
  const best = Math.max(prev ?? 0, stars) as 1 | 2 | 3;
  return {
    reward,
    profile: {
      ...p,
      coins: p.coins + reward.coins,
      bestStars: { ...p.bestStars, [order.id]: best },
      reputation: NO_STANDING.has(order.city) ? p.reputation : { ...p.reputation, [order.city]: (p.reputation[order.city] ?? 0) + reward.reputation },
    },
  };
}
