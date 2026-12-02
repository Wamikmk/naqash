// Debounced autosave. Call schedule() after every state change; it writes once things go quiet.
// flush() writes immediately (used when the tab is hidden or closed).

export interface Autosave {
  schedule(): void;
  flush(): Promise<void>;
  dispose(): void;
}

export function createAutosave(write: () => Promise<void>, delayMs = 600): Autosave {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dirty = false;
  let running: Promise<void> = Promise.resolve();

  const run = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (!dirty) return running;
    dirty = false;
    running = running.then(write).catch((e) => {
      dirty = true; // retry on next change or flush
      console.error('[autosave] failed', e);
    });
    return running;
  };

  return {
    schedule() {
      dirty = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(run, delayMs);
    },
    flush: run,
    dispose() {
      if (timer) clearTimeout(timer);
    },
  };
}

export function flushOnHide(autosave: Autosave): () => void {
  const onHide = () => {
    if (document.visibilityState === 'hidden') void autosave.flush();
  };
  const onPageHide = () => void autosave.flush();
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onPageHide);
  return () => {
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', onPageHide);
  };
}
