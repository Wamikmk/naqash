// One of Grandpa's first-session lines (M7). Shown until the player thanks him; "No more tips"
// turns them all off. Behind the #orders preview until the playtest, like the other M6+ systems.

import { ordersOn, updateProfile } from './runtime';
import type { Profile } from '../save/schema';
import { dismissTip, tipFor, tipsOff, type TipId } from '../game/learning';

export function GrandpaTip({ profile, id }: { profile: Profile; id: TipId }) {
  if (!ordersOn(profile)) return null;
  const line = tipFor(profile, id);
  if (!line) return null;
  return (
    <aside class="grandpa-tip" data-testid={`tip-${id}`}>
      <p>
        <small>Grandpa</small>
        {line}
      </p>
      <div class="tip-actions">
        <button class="link" onClick={() => updateProfile((p) => dismissTip(p, id))}>Thank you, Grandpa</button>
        <button class="link" onClick={() => updateProfile(tipsOff)}>No more tips</button>
      </div>
    </aside>
  );
}
