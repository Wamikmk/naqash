// App runtime: the single store, the save repo and autosave wiring. Scenes import from here.
import { createStore, type AppState, type SceneId } from './store';
import { SaveRepo, idbKV, requestPersistence } from '../save/repo';
import { createAutosave } from '../save/autosave';
import { NewerSaveError, type Profile } from '../save/schema';
import { withEarnedUnlocks } from '../game/progression';
import { BREAK_LINE, breakDue } from '../game/learning';
import { configure, osPrefersReducedMotion } from '../audio/sfx';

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

// M5 orders are dark launched until the M3 playtest: open the game once with #orders to turn the
// order board on for this device (#orders-off turns it off). Stored in profile.flags.
// Everything built after M5 (unlocks, map, notebook, room, and later modules) sits behind the same
// flag, so the playtest still meets the toy as it was (STATE.md decisions, 2026-12-02 and 2026-12-05).
export const ORDERS_FLAG = 'ordersPreview';
export function ordersOn(p: Profile | null): boolean {
  return !!p?.flags[ORDERS_FLAG];
}

// Reduced motion: the player's switch, or the device asking for less motion (M8).
export function reducedMotion(p: Profile): boolean {
  return p.settings.reducedMotion || osPrefersReducedMotion();
}

// Sounds and haptics follow the settings; both stay off until the playtest preview is on (M8).
function syncAudio(p: Profile | null) {
  const on = ordersOn(p);
  configure({ sound: on && !!p?.settings.sound, haptics: on && !!p?.settings.haptics });
}
app.subscribe((s, prev) => {
  if (s.profile !== prev.profile) syncAudio(s.profile);
});

export function takeOrder(orderId: string) {
  app.set((s) => ({ ...s, scene: 'paint', pendingOrderId: orderId }));
}

export function clearPendingOrder() {
  app.set((s) => (s.pendingOrderId ? { ...s, pendingOrderId: undefined } : s));
}

export function notify(notice: string) {
  app.set((s) => ({ ...s, notice }));
}

// Shagird break nudge (SPEC 3.4, M7): after 30 minutes of visible play this session, one gentle
// line. Live for everyone: it is a healthy-play rule, not a game system.
const BREAK_TICK_MS = 30_000;
let breakTimer: ReturnType<typeof setInterval> | undefined;
export function startBreakClock() {
  if (breakTimer || typeof document === 'undefined') return;
  let active = 0;
  let shown = false;
  breakTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    active += BREAK_TICK_MS;
    const p = app.get().profile;
    if (p && breakDue(active, p.settings.mode, shown)) {
      shown = true;
      notify(BREAK_LINE);
    }
  }, BREAK_TICK_MS);
}

export async function boot() {
  try {
    const loaded = await repo.loadProfile();
    const { source, error } = loaded;
    // Unlocks earned by older builds or by content added since (ladder rungs, city unlocks) (M6).
    const profile = withEarnedUnlocks(loaded.profile);
    if (profile !== loaded.profile) await repo.saveProfile(profile);
    if (source === 'new') await repo.saveProfile(profile);
    const hash = typeof location !== 'undefined' ? location.hash : '';
    if (hash === '#orders' || hash === '#orders-off') {
      profile.flags = { ...profile.flags, [ORDERS_FLAG]: hash === '#orders' };
      await repo.saveProfile(profile);
    }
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
