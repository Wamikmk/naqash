// Core game data types. Mirrors SPEC.md section 4.
// A painting is a semantic scene graph; renderers, grader and codex read these nodes, never pixels.

export type ObjectType = 'plate' | 'boxLid' | 'bauble' | 'vaseBand' | 'kalamdan';
export type PigmentId = string;

export interface MotifNode {
  kind: 'motif';
  id: string;
  motifId: string;
  x: number; // 0..1 surface coords
  y: number;
  scale: number;
  rot: number; // radians
  fill: PigmentId;
  outline: 'gold' | 'none';
  // Nesting (M2): the motif sits inside its parent (gul-andar-gul). x, y stay absolute; moving,
  // turning or scaling the parent carries its children along. A child shares its parent's sym.
  parentId?: string;
  symmetryGroup?: string; // reserved; M2 stores symmetry as intent in `sym` instead (STATE decision)
  // Symmetry stored once as intent and expanded at render, as for strokes (M2, optional).
  sym?: Symmetry;
  flip?: boolean; // mirrored left to right (a bird facing the other way) (M2, optional)
}

// Symmetry about the surface centre: `fold` rotations, each optionally mirrored
// (a dihedral group when mirror is on). fold 1 + mirror = plain left/right mirror.
export interface Symmetry {
  fold: number;
  mirror: boolean;
}

export interface StrokeNode {
  kind: 'stroke';
  id: string;
  // 'ground' (v7): a sweep of ground work; its scrolls grow from the points (engine/ground.ts).
  tool: 'fine' | 'vine' | 'ground';
  points: [number, number, number][]; // x, y, pressure (0..1)
  width: number; // physical units (fraction of surface height) at full pressure
  color: PigmentId;
  // Stored as intent, not as copies: the renderer expands it, the grader reads fold directly.
  // Absent means no symmetry. Added in M1 (optional, older pieces stay valid).
  sym?: Symmetry;
}

export interface BorderNode {
  kind: 'border';
  id: string;
  patternId: string;
  band: [number, number];
  color: PigmentId;
}

export type SceneNode = MotifNode | StrokeNode | BorderNode;

export interface Grade {
  stars: 1 | 2 | 3;
  notes: string[];
}

export interface Piece {
  id: string;
  objectType: ObjectType;
  mouldGrade: number; // 0..1 from Sakhtsazi
  baseColor: PigmentId;
  nodes: SceneNode[];
  finish: { varnish: number; polish: number }; // 0..1 coverage
  orderId?: string;
  grade?: Grade;
  createdAt: number;
  updatedAt: number;
}

export const OBJECT_TYPES: readonly ObjectType[] = ['plate', 'boxLid', 'bauble', 'vaseBand', 'kalamdan'];

export function isPiece(x: unknown): x is Piece {
  if (!x || typeof x !== 'object') return false;
  const p = x as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.objectType === 'string' &&
    (OBJECT_TYPES as readonly string[]).includes(p.objectType) &&
    typeof p.baseColor === 'string' &&
    Array.isArray(p.nodes) &&
    typeof p.createdAt === 'number'
  );
}

export function newId(prefix = 'p'): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rnd}`;
}
