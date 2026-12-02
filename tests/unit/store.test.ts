import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../../src/app/store';

describe('store', () => {
  it('notifies subscribers with next and previous state', () => {
    const s = createStore({ n: 1 });
    const fn = vi.fn();
    s.subscribe(fn);
    s.set((x) => ({ n: x.n + 1 }));
    expect(s.get().n).toBe(2);
    expect(fn).toHaveBeenCalledWith({ n: 2 }, { n: 1 });
  });

  it('skips notification when state is unchanged', () => {
    const s = createStore({ n: 1 });
    const fn = vi.fn();
    s.subscribe(fn);
    s.set((x) => x);
    expect(fn).not.toHaveBeenCalled();
  });

  it('unsubscribes', () => {
    const s = createStore({ n: 1 });
    const fn = vi.fn();
    const off = s.subscribe(fn);
    off();
    s.set(() => ({ n: 5 }));
    expect(fn).not.toHaveBeenCalled();
  });
});
