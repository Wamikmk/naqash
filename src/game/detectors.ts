// Composition detectors (the Motif Codex). The registry is filled in M6 (gul-andar-gul, hazara,
// chinar bagh, badam border, bulbul bagh, gul-i-wilayat), each a pure function of the scene graph.
// M5 only fixes the interface so the `composition` rule can be graded; validateOrder rejects an
// order that names a detector that does not exist yet.

import type { Piece } from './types';

export type Detector = (piece: Piece) => boolean;

export const DETECTORS: Record<string, Detector> = {};
