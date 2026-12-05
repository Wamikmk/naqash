// Order board (M5): patron letters to take, the brief checklist and the Ustad's Eye card.
// Dark launched behind profile.flags.ordersPreview until the M3 playtest (see runtime.ts).

import { useState } from 'preact/hooks';
import { go, notify, takeOrder } from '../runtime';
import type { Profile } from '../../save/schema';
import type { Piece } from '../../game/types';
import { describeRule, type Order } from '../../game/orders';
import { evaluateRule, type GradeResult, type RuleResult } from '../../game/grader';
import type { Reward } from '../../game/economy';
import { board, restoreFor } from '../../game/board';
import { SURFACES, type PaintableType } from '../../engine/surfaces';

const CITY: Record<string, string> = { srinagar: 'Srinagar', hamadan: 'Hamadan', samarkand: 'Samarkand', yarkand: 'Yarkand', paris: 'Paris', window: 'At the window' };

export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span class="stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} class={i < n ? 'star on' : 'star'} aria-hidden="true">★</span>
      ))}
    </span>
  );
}

export function Orders({ profile }: { profile: Profile }) {
  const b = board(profile);
  // M9: today's visitor at the window first, then the city letters, then Grandpa's lost works.
  const sections: { title?: string; sub?: string; list: Order[] }[] = [
    { title: 'At the window today', sub: 'A small letter from a neighbour. A gift, not a debt: tomorrow brings another.', list: [b.daily] },
    { list: b.letters },
    ...(b.restores.length ? [{ title: 'Grandpa’s lost works', sub: 'Old pieces worn by time. Paint each motif back on its faded shadow.', list: b.restores }] : []),
  ];
  const [open, setOpen] = useState<string | null>(b.letters[0]?.id ?? b.daily.id);

  function take(o: Order) {
    if (profile.draftId) return notify('Finish or discard the piece on your bench first.');
    takeOrder(o.id);
  }

  return (
    <section class="scene orders">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h2>Letters</h2>
      <p class="sub">Patrons write to the workshop. Take a letter and make what they ask for.</p>
      {sections.map((sec, k) => (
      <div key={k} class="letter-section">
      {sec.title && <h3>{sec.title}</h3>}
      {sec.sub && <p class="sub">{sec.sub}</p>}
      <ul class="letters" data-testid={k === 0 ? 'daily' : undefined}>
        {sec.list.map((o) => {
          const best = profile.bestStars[o.id];
          const isOpen = open === o.id;
          const work = restoreFor(o); // a lost work goes by its own name, so it never reads as a second letter
          return (
            <li key={o.id} class={isOpen ? 'letter open' : 'letter'}>
              <button class="letter-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : o.id)}>
                <span>
                  <strong>{work ? work.title : o.patron}</strong>
                  <small>{work ? `${o.patron} · ` : `${CITY[o.city] ?? o.city} · `}{SURFACES[o.objectType as PaintableType]?.label ?? o.objectType}</small>
                </span>
                {best ? <Stars n={best} /> : <span class="new">New</span>}
              </button>
              {isOpen && (
                <div class="letter-body">
                  <p class="handwriting">{o.letter}</p>
                  <BriefList order={o} />
                  <button class="primary wide" onClick={() => take(o)} data-testid={`take-${o.id}`}>
                    {best ? 'Make it again' : 'Take this letter'}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      </div>
      ))}
    </section>
  );
}

// The asks, ticked live when a piece is given.
export function BriefList({ order, piece }: { order: Order; piece?: Piece }) {
  const row = (r: Order['brief'][number], bonus: boolean) => {
    const res = piece ? evaluateRule(piece, r) : undefined;
    return (
      <li class={res?.pass ? 'ok' : ''}>
        <span class="tick" aria-hidden="true">{res ? (res.pass ? '✓' : '○') : '•'}</span>
        {describeRule(r)}
        {bonus && <em> (bonus)</em>}
        {res && !res.pass && res.detail && <small> {res.detail}</small>}
      </li>
    );
  };
  return (
    <ul class="brief" aria-label="What the patron asks for">
      {order.brief.map((r) => row(r, false))}
      {(order.bonus ?? []).map((r) => row(r, true))}
    </ul>
  );
}

function ResultRow({ r, bonus }: { r: RuleResult; bonus?: boolean }) {
  return (
    <li class={r.pass ? 'ok' : ''}>
      <span class="tick" aria-hidden="true">{r.pass ? '✓' : '○'}</span>
      {r.label}
      {bonus && <em> (bonus)</em>}
      {!r.pass && r.detail && <small> {r.detail}</small>}
    </li>
  );
}

// Ustad's Eye: stars, Grandpa's one line, the checklist and the rewards.
export function UstadEye({ order, grade, line, reward, mode }: { order: Order; grade: GradeResult; line: string; reward: Reward; mode: Profile['settings']['mode'] }) {
  return (
    <div class="ustad-eye" data-testid="ustad-eye">
      <h3>Ustad's Eye</h3>
      <Stars n={grade.stars} />
      <p class="grandpa">“{line}”</p>
      <ul class="brief">
        {!grade.objectOk && (
          <li><span class="tick">○</span>{SURFACES[order.objectType as PaintableType]?.label ?? order.objectType} asked for</li>
        )}
        {grade.brief.map((r, i) => <ResultRow key={`b${i}`} r={r} />)}
        {grade.bonus.map((r, i) => <ResultRow key={`x${i}`} r={r} bonus />)}
        {mode === 'ustad' && (
          <li class={grade.craftOk ? 'ok' : ''}>
            <span class="tick">{grade.craftOk ? '✓' : '○'}</span>Clean craft: full varnish, full polish, a Fine body
          </li>
        )}
      </ul>
      <p class="sub center-text">
        +{reward.coins} coins{reward.reputation > 0 ? ` · +${reward.reputation} standing in ${CITY[order.city] ?? order.city}` : ''}
      </p>
    </div>
  );
}
