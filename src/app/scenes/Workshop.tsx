import { go, notify, repo, updateProfile, app, ordersOn } from '../runtime';
import { availableOrders } from '../../game/orders';
import { ORDERS } from '../../content/orders';
import type { Profile } from '../../save/schema';

async function exportBackup(profile: Profile) {
  const ledger = await repo.exportLedger(profile);
  const blob = new Blob([JSON.stringify(ledger)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `naqash-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importBackup(file: File) {
  try {
    const profile = await repo.importLedger(JSON.parse(await file.text()));
    app.set((s) => ({ ...s, profile, notice: 'Backup restored.' }));
  } catch (e) {
    notify((e as Error).message);
  }
}

export function Workshop({ profile }: { profile: Profile }) {
  const mode = profile.settings.mode;
  return (
    <section class="scene workshop">
      <header>
        <h1>Naqash</h1>
        <p class="sub">The paper workshop by the Jhelum</p>
      </header>

      <div class="stats">
        <span>Coins: {profile.coins}</span>
        <span>Pieces: {profile.shelf.length}</span>
      </div>

      <nav class="actions">
        <button class="primary" onClick={() => go('paint')}>{profile.draftId ? 'Continue your piece' : 'Start a piece'}</button>
        {ordersOn(profile) && (
          <button onClick={() => go('orders')} data-testid="letters">
            Letters ({availableOrders(profile, ORDERS).filter((o) => profile.bestStars[o.id] === undefined).length} new)
          </button>
        )}
        <button onClick={() => go('shelf')}>Workshop shelf</button>
      </nav>

      <fieldset class="mode">
        <legend>Play as</legend>
        {(['shagird', 'ustad'] as const).map((m) => (
          <label key={m}>
            <input
              type="radio"
              name="mode"
              checked={mode === m}
              onChange={() => updateProfile((p) => ({ ...p, settings: { ...p.settings, mode: m } }))}
            />
            {m === 'shagird' ? 'Shagird (apprentice)' : 'Ustad (master)'}
          </label>
        ))}
      </fieldset>

      <details class="backup">
        <summary>Save and backup</summary>
        <p>Your progress saves automatically on this device. Download a backup to keep it safe or move it to another device.</p>
        <button onClick={() => void exportBackup(profile)}>Download backup</button>
        <label class="file">
          Restore from backup
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const f = (e.currentTarget as HTMLInputElement).files?.[0];
              if (f) void importBackup(f);
            }}
          />
        </label>
      </details>
      <p class="debug-link">
        <button class="link" onClick={() => go('gallery')}>Motif gallery (for review)</button>
      </p>
    </section>
  );
}
