// Share card words (M9): the piece's name and, for a letter, who it was for and its stars.
// Read from the piece and its order only, so the card says what the shelf says.

import type { Piece } from './types';
import type { Order } from './orders';
import { surfaceFor } from '../engine/surfaces';

export interface ShareCard {
  title: string;
  stars?: 1 | 2 | 3;
}

export function shareCard(piece: Piece, order?: Order): ShareCard {
  const name = surfaceFor(piece.objectType).label;
  const stars = piece.grade?.stars;
  return order ? { title: `${name} for ${order.patron}`, stars } : { title: name };
}
