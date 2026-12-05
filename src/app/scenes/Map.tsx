// Silk Road map (M6): Grandpa's old order book. Five cities on the old roads; a city opens when the
// player writes to the family listed there (standing in the previous city plus postage in coins).
// Nothing here is timed and nothing is ever lost (SPEC 3.4).

import { go, notify, updateProfile } from '../runtime';
import type { Profile } from '../../save/schema';
import { CITIES, cityName, type City } from '../../content/cities';
import { cityState, diff, openCity, type CityState } from '../../game/progression';
import { availableOrders } from '../../game/orders';
import { ORDERS } from '../../content/orders';
import { listText, unlockNames } from '../unlockText';
import { play } from '../../audio/sfx';

// Equirectangular box round the five cities (drawing only).
const LON0 = -6, LON1 = 86, LAT0 = 28, LAT1 = 54;
const W = 360, H = 190;
const px = (c: City) => ((c.lon - LON0) / (LON1 - LON0)) * W;
const py = (c: City) => ((LAT1 - c.lat) / (LAT1 - LAT0)) * H;
// The old roads, west to east.
const ROAD = ['paris', 'hamadan', 'samarkand', 'yarkand', 'srinagar'];

function waiting(p: Profile, cityId: string): number {
  return availableOrders(p, ORDERS).filter((o) => o.city === cityId && p.bestStars[o.id] === undefined).length;
}

export function SilkRoad({ profile }: { profile: Profile }) {
  const states = new Map(CITIES.map((c) => [c.id, cityState(profile, c)]));

  function write(c: City) {
    const next = openCity(profile, c.id);
    if (next === profile) return;
    const gained = unlockNames(diff(profile, next));
    updateProfile(() => next);
    play('coin');
    notify(`${c.name} is open. ${gained.length ? `New on the bench: ${listText(gained)}.` : ''}`.trim());
  }

  const road = ROAD.map((id) => CITIES.find((c) => c.id === id)!).map((c) => `${px(c).toFixed(1)},${py(c).toFixed(1)}`).join(' ');

  return (
    <section class="scene map">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>The old order book</h2>
      <p class="sub">Grandpa's ledger lists the families who bought from this workshop. Write to them, and their letters will come.</p>

      <svg class="silk-road" viewBox={`-12 -12 ${W + 24} ${H + 30}`} role="img" aria-label="Map of the old roads from Paris to Srinagar">
        <rect x={-12} y={-12} width={W + 24} height={H + 30} rx={14} class="parchment" />
        <polyline points={road} class="road" />
        {CITIES.map((c) => {
          const s = states.get(c.id)!;
          const x = px(c), y = py(c);
          const cls = s.kind === 'open' ? 'city open' : s.kind === 'ready' ? 'city ready' : s.kind === 'hidden' ? 'city hidden' : 'city near';
          return (
            <g key={c.id} class={cls}>
              <circle cx={x} cy={y} r={s.kind === 'open' ? 7 : 6} />
              <text x={x} y={y + (c.id === 'srinagar' ? 20 : -12)} text-anchor="middle">{s.kind === 'hidden' ? '?' : c.name}</text>
            </g>
          );
        })}
      </svg>

      <ul class="cities">
        {CITIES.map((c) => (
          <CityCard key={c.id} city={c} state={states.get(c.id)!} profile={profile} onWrite={() => write(c)} />
        ))}
      </ul>
    </section>
  );
}

function CityCard({ city, state, profile, onWrite }: { city: City; state: CityState; profile: Profile; onWrite: () => void }) {
  if (state.kind === 'hidden') {
    return (
      <li class="city-card hidden">
        <strong>A city further along the road</strong>
        <small>Open the cities before it first.</small>
      </li>
    );
  }
  const gift = unlockNames(city.unlock);
  if (state.kind === 'open') {
    const n = waiting(profile, city.id);
    return (
      <li class="city-card open" data-city={city.id}>
        <strong>{city.name}</strong>
        <small>{city.chapter} · Standing {profile.reputation[city.id] ?? 0}</small>
        <span class="sub">{n > 0 ? `${n} ${n === 1 ? 'letter waits' : 'letters wait'} for you.` : 'No new letters from here for now.'}</span>
        {n > 0 && <button onClick={() => go('orders')}>Read the letters</button>}
      </li>
    );
  }
  return (
    <li class="city-card closed" data-city={city.id}>
      <strong>{city.name}</strong>
      <small>{city.chapter}</small>
      <p class="handwriting">“{city.ledger}”</p>
      <span class="sub">Write to: {city.family}.{gift.length ? ` They will bring ${listText(gift)}.` : ''}</span>
      {state.kind === 'needsStanding' && (
        <span class="sub need">Needs standing {state.need} in {cityName(state.city)} (you have {state.have}). Fill its letters well to earn it.</span>
      )}
      {state.kind === 'needsCoins' && (
        <span class="sub need">Postage is {state.postage} coins (you have {state.coins}). Every finished piece earns coins.</span>
      )}
      <button class="primary" disabled={state.kind !== 'ready'} onClick={onWrite} data-testid={`write-${city.id}`}>
        Write a letter{state.kind === 'ready' || state.kind === 'needsCoins' ? ` (${state.postage} coins postage)` : ''}
      </button>
    </li>
  );
}
