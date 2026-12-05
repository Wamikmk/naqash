// Tiny observable store. Updates are immutable: set(fn) receives the old state and returns a new one.

import { useEffect, useState } from 'preact/hooks';
import type { Profile } from '../save/schema';

export type SceneId = 'workshop' | 'paint' | 'finish' | 'showcase' | 'shelf' | 'gallery' | 'orders' | 'map' | 'notebook' | 'credits';

export interface Store<S> {
  get(): S;
  set(fn: (s: S) => S): void;
  subscribe(fn: (s: S, prev: S) => void): () => void;
}

export function createStore<S>(initial: S): Store<S> {
  let state = initial;
  const subs = new Set<(s: S, prev: S) => void>();
  return {
    get: () => state,
    set(fn) {
      const prev = state;
      const next = fn(prev);
      if (next === prev) return;
      state = next;
      subs.forEach((f) => f(next, prev));
    },
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
}

export function useStore<S>(store: Store<S>): S {
  const [s, setS] = useState(store.get());
  useEffect(() => store.subscribe((next) => setS(next)), [store]);
  return s;
}

export interface AppState {
  ready: boolean;
  scene: SceneId;
  profile: Profile | null;
  notice?: string;
  showcaseId?: string; // piece shown in the showcase scene (M3)
  pendingOrderId?: string; // letter accepted on the order board, applied when the body is made (M5)
}
