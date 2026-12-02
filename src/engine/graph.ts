// Scene graph operations. Pure and immutable: every op returns a new Doc and never mutates the old
// one. That is what makes undo a plain list of snapshots, and saves and grading deterministic.

import type { PigmentId, Piece, SceneNode } from '../game/types';

// The editable part of a piece. History snapshots hold this, not the whole piece.
export interface Doc {
  readonly baseColor: PigmentId;
  readonly nodes: readonly SceneNode[];
}

export function docOf(p: Piece): Doc {
  return { baseColor: p.baseColor, nodes: p.nodes };
}

export function withDoc(p: Piece, d: Doc): Piece {
  return { ...p, baseColor: d.baseColor, nodes: d.nodes.slice() };
}

export function addNode(d: Doc, n: SceneNode): Doc {
  if (d.nodes.some((x) => x.id === n.id)) throw new Error(`duplicate node id ${n.id}`);
  return { ...d, nodes: [...d.nodes, n] };
}

export function removeNode(d: Doc, id: string): Doc {
  const nodes = d.nodes.filter((n) => n.id !== id);
  return nodes.length === d.nodes.length ? d : { ...d, nodes };
}

export function setBase(d: Doc, color: PigmentId): Doc {
  return d.baseColor === color ? d : { ...d, baseColor: color };
}

export function clearNodes(d: Doc): Doc {
  return d.nodes.length === 0 ? d : { ...d, nodes: [] };
}

// Draw order: borders sit under motifs and strokes; otherwise keep insertion order.
export function drawOrder(nodes: readonly SceneNode[]): SceneNode[] {
  return [...nodes.filter((n) => n.kind === 'border'), ...nodes.filter((n) => n.kind !== 'border')];
}

export function nodeCount(d: Doc, kind?: SceneNode['kind']): number {
  return kind ? d.nodes.filter((n) => n.kind === kind).length : d.nodes.length;
}
