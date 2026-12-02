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

// Draw order: borders sit under motifs and strokes; otherwise keep insertion order, except that a
// nested motif always draws right after its parent's subtree begins (on top of the parent), even
// if it was placed before the parent. Children whose parent is missing draw as roots.
export function drawOrder(nodes: readonly SceneNode[]): SceneNode[] {
  const out: SceneNode[] = nodes.filter((n) => n.kind === 'border');
  const rest = nodes.filter((n) => n.kind !== 'border');
  const ids = new Set(rest.map((n) => n.id));
  const kids = new Map<string, SceneNode[]>();
  const roots: SceneNode[] = [];
  for (const n of rest) {
    const pid = n.kind === 'motif' ? n.parentId : undefined;
    if (pid && pid !== n.id && ids.has(pid)) {
      const list = kids.get(pid) ?? [];
      list.push(n);
      kids.set(pid, list);
    } else roots.push(n);
  }
  const seen = new Set<string>();
  const visit = (n: SceneNode) => {
    if (seen.has(n.id)) return;
    seen.add(n.id);
    out.push(n);
    for (const c of kids.get(n.id) ?? []) visit(c);
  };
  roots.forEach(visit);
  // A parent cycle (only from a corrupted save) leaves nodes unvisited: draw them anyway.
  for (const n of rest) if (!seen.has(n.id)) visit(n);
  return out;
}

// Replace one node by id (same position in the list). Returns the same doc if nothing changed.
export function replaceNode(d: Doc, next: SceneNode): Doc {
  const i = d.nodes.findIndex((n) => n.id === next.id);
  if (i < 0 || d.nodes[i] === next) return d;
  const nodes = d.nodes.slice();
  nodes[i] = next;
  return { ...d, nodes };
}

export function nodeCount(d: Doc, kind?: SceneNode['kind']): number {
  return kind ? d.nodes.filter((n) => n.kind === kind).length : d.nodes.length;
}
