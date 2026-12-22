import { go, notify, repo, updateProfile, app, ordersOn } from '../runtime';
import { newLetters } from '../../game/board';
import type { Profile } from '../../save/schema';
import { nextCity } from '../../game/progression';
import { roomState } from '../../game/room';
import { Room } from './Room';
import { NOTEBOOK } from '../../content/notebook';
import { osPrefersReducedMotion } from '../../audio/sfx';
import { InstallHint } from '../InstallHint';
import { BenchPlate } from '../BenchPlate';
import { ShelfStrip, Thumb } from './Shelf';
import { useEffect, useState } from 'preact/hooks';
import { surfaceFor } from '../../engine/surfaces';
import type { Piece } from '../../game/types';

type Toggle = 'sound' | 'haptics' | 'reducedMotion';
const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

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
    const raw = JSON.parse(await file.text());
    // Restoring replaces every piece and coin on this device, so ask first.
    if (!window.confirm('Restore this backup? It replaces all pieces and coins on this device. Download a backup first if you want to keep them.')) return;
    const profile = await repo.importLedger(raw);
    app.set((s) => ({ ...s, profile, notice: 'Backup restored.' }));
  } catch (e) {
    notify((e as Error).message);
  }
}

// The piece being painted, on the bench where the player left it.
function DraftOnBench({ id }: { id: string }) {
  const [piece, setPiece] = useState<Piece | null>(null);
  useEffect(() => {
    let alive = true;
    void repo.loadPiece(id).then((p) => alive && setPiece(p ?? null));
    return () => void (alive = false);
  }, [id]);
  const wide = piece ? surfaceFor(piece.objectType).aspect > 1 : false;
  return (
    <div class="bench" data-testid="bench">
      <div class="bench-top">
        {piece && (
          <button class="thumb-btn" onClick={() => go('paint')} aria-label="Continue your piece">
            <Thumb piece={piece} width={wide ? 300 : 260} label="The piece you are painting" />
          </button>
        )}
      </div>
      <button class="primary wide" onClick={() => go('paint')} data-testid="continue">Continue your piece</button>
    </div>
  );
}

export function Workshop({ profile }: { profile: Profile }) {
  const mode = profile.settings.mode;
  return (
    <section class="scene workshop">
      <header>
        <h1>Naqash</h1>
        <p class="sub">The paper workshop by the Jhelum</p>
      </header>

      {ordersOn(profile) && <Room s={roomState(profile)} />}

      {profile.draftId ? <DraftOnBench id={profile.draftId} /> : <BenchPlate profile={profile} />}

      <ShelfStrip profile={profile} />

      <nav class="actions">
        {!profile.draftId && (
          <button onClick={() => go('paint')} data-testid="start">Start a new piece from paper</button>
        )}
        {ordersOn(profile) && (
          <button onClick={() => go('orders')} data-testid="letters">
            Letters ({newLetters(profile)} new)
          </button>
        )}
        {ordersOn(profile) && (
          <button onClick={() => go('map')} data-testid="map">
            The old order book{nextCity(profile)?.state.kind === 'ready' ? ' (a family to write to)' : ''}
          </button>
        )}
        <button onClick={() => go('notebook')} data-testid="notebook">
          Grandpa’s notebook ({profile.codex.filter((id) => NOTEBOOK.some((p) => p.id === id)).length}/{NOTEBOOK.length})
        </button>
      </nav>

      {/* Coins only show where they can be spent: on postage, in the old order book. */}
      {ordersOn(profile) && <p class="stats"><span>Coins: {profile.coins}</span></p>}

      <InstallHint profile={profile} />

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

      <details class="settings" data-testid="settings">
        <summary>Settings</summary>
        {([
          ['sound', 'Sound'],
          ['haptics', 'Little buzzes on the phone'],
          ['reducedMotion', 'Less motion'],
        ] as [Toggle, string][])
          .filter(([k]) => k !== 'haptics' || canVibrate())
          .map(([k, label]) => (
            <label key={k} class="toggle">
              <input
                type="checkbox"
                checked={profile.settings[k]}
                onChange={(e) => {
                  const on = (e.currentTarget as HTMLInputElement).checked;
                  updateProfile((p) => ({ ...p, settings: { ...p.settings, [k]: on } }));
                }}
              />
              {label}
            </label>
          ))}
        {osPrefersReducedMotion() && <p class="sub">Your device asks for less motion, so the game keeps it calm either way.</p>}
      </details>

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
              const input = e.currentTarget as HTMLInputElement;
              const f = input.files?.[0];
              input.value = ''; // so picking the same file again (after Cancel) still fires
              if (f) void importBackup(f);
            }}
          />
        </label>
      </details>

      <button class="link" onClick={() => go('credits')} data-testid="credits">About the craft and credits</button>
    </section>
  );
}
