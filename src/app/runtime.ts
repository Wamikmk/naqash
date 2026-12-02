// App runtime: the single store, the save repo and autosave wiring. Scenes import from here.
import { createStore, type AppState, type SceneId } from './store';
import { SaveRepo, idbKV, requestPersistence } from '../save/repo';
import { createAutosave } from '../save/autosave';
import { NewerSaveError, type Profile } from '../save/schema';

export const repo = new SaveRepo(idbKV());
// #gallery opens the debug motif gallery directly (M2).
const startScene = typeof location !== 'undefined' && location.hash === '#gallery' ? 'gallery' : 'workshop';
export const app = createStore<AppState>({ ready: false, scene: startScene, profile: null });

export const autosave = createAutosave(async () => {
  const p = app.get().profile;
  if (p) await repo.saveProfile(p);
});

// Every profile change is saved automatically (debounced).
app.subscribe((s, prev) => {
  if (s.profile && prev.profile && s.profile !== prev.profile) autosave.schedule();
});

export function updateProfile(fn: (p: Profile) => Profile) {
  app.set((s) => (s.profile ? { ...s, profile: fn(s.profile) } : s));
}

export function go(scene: SceneId) {
  app.set((s) => ({ ...s, scene }));
}

export function showcase(pieceId: string) {
  app.set((s) => ({ ...s, scene: 'showcase', showcaseId: pieceId }));
}

export function notify(notice: string) {
  app.set((s) => ({ ...s, notice }));
}

export async function boot() {
  try {
    const { profile, source, error } = await repo.loadProfile();
    if (source === 'new') await repo.saveProfile(profile);
    app.set((s) => ({
      ...s,
      ready: true,
      profile,
      notice: error
        ? `Your last save was damaged, restored from ${source === 'backup' ? 'backup' : 'a fresh start'}.`
        : undefined,
    }));
  } catch (e) {
    const msg = e instanceof NewerSaveError ? e.message : 'Could not open your save on this device.';
    app.set((s) => ({ ...s, ready: true, profile: null, notice: msg }));
  }
  void requestPersistence();
}
