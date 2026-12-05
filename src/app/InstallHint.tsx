// M10: the iPhone and iPad "Add to Home Screen" how-to. Live for everyone (it only keeps saves safe).
import { updateProfile } from './runtime';
import type { Profile } from '../save/schema';
import { dismissInstallHint, showInstallHint, thisDevice } from '../game/install';

export function InstallHint({ profile }: { profile: Profile }) {
  if (!showInstallHint(profile, thisDevice())) return null;
  return (
    <aside class="install-hint" data-testid="install-hint">
      <p>
        <strong>Keep your workshop safe.</strong> Safari can clear your pieces after 7 days away. Tap the Share button, then
        “Add to Home Screen”, and open Naqash from there.
      </p>
      <button class="link" onClick={() => updateProfile(dismissInstallHint)}>Got it</button>
    </aside>
  );
}
