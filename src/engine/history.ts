// Undo/redo over immutable snapshots. Because graph ops never mutate, a snapshot is just a
// reference; unchanged nodes are shared between snapshots, so 50 steps cost very little memory.

export const UNDO_LIMIT = 50;

export class History<T> {
  private past: T[] = [];
  private future: T[] = [];

  constructor(private current: T, private limit = UNDO_LIMIT) {}

  get value(): T {
    return this.current;
  }

  // Record a new state. Pushing the same reference is a no-op (nothing changed).
  push(next: T): boolean {
    if (next === this.current) return false;
    this.past.push(this.current);
    if (this.past.length > this.limit) this.past.shift();
    this.current = next;
    this.future = [];
    return true;
  }

  undo(): T | undefined {
    const prev = this.past.pop();
    if (prev === undefined) return undefined;
    this.future.push(this.current);
    this.current = prev;
    return prev;
  }

  redo(): T | undefined {
    const next = this.future.pop();
    if (next === undefined) return undefined;
    this.past.push(this.current);
    this.current = next;
    return next;
  }

  get canUndo() {
    return this.past.length > 0;
  }
  get canRedo() {
    return this.future.length > 0;
  }
  get undoDepth() {
    return this.past.length;
  }

  reset(value: T) {
    this.current = value;
    this.past = [];
    this.future = [];
  }
}
