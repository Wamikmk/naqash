// Grandpa's notebook (M6 codex, STORY.md section 3). One page per composition pattern: a missing
// page shows its hint, a found page shows Grandpa's line, and Ustad mode adds the "More" fold.
// Below the pages, the motifs the player has on the bench. Nothing here is ever lost.

import { go } from '../runtime';
import type { Profile } from '../../save/schema';
import { NOTEBOOK } from '../../content/notebook';
import { MOTIFS } from '../../motifs/registry';
import { seenFacts } from '../../game/learning';
import { FACTS } from '../../content/facts';

export function Notebook({ profile }: { profile: Profile }) {
  const found = new Set(profile.codex);
  const ustad = profile.settings.mode === 'ustad';
  const count = NOTEBOOK.filter((p) => found.has(p.id)).length;
  const facts = seenFacts(profile);
  const motifs = MOTIFS.filter((m) => profile.unlocked.motifs.includes(m.id));
  return (
    <section class="scene notebook">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <header>
        <h1>Grandpa’s notebook</h1>
        <p class="sub" data-testid="notebook-count">{count} of {NOTEBOOK.length} pages found</p>
      </header>

      <ol class="pages">
        {NOTEBOOK.map((p) =>
          found.has(p.id) ? (
            <li key={p.id} class="page found" data-testid={`page-${p.id}`}>
              <h2>{p.name}{p.english ? <span class="sub"> ({p.english})</span> : null}</h2>
              <p class="grandpa">{p.page}</p>
              {ustad && (
                <details>
                  <summary>More</summary>
                  <p>{p.meaning}</p>
                </details>
              )}
            </li>
          ) : (
            <li key={p.id} class="page missing" data-testid={`page-${p.id}`}>
              <h2>A missing page</h2>
              <p class="sub">{p.hint}</p>
            </li>
          ),
        )}
      </ol>

      {facts.length > 0 && (
        <>
          <h2>In the margins ({facts.length} of {FACTS.length})</h2>
          <ul class="facts" data-testid="notebook-facts">
            {facts.map((f) => (
              <li key={f.id}>
                <strong>{f.title}</strong> {f.text}{' '}
                <a href={f.source.url} target="_blank" rel="noopener noreferrer">{f.source.name}</a>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>On the bench</h2>
      <ul class="motif-list" data-testid="notebook-motifs">
        {motifs.map((m) => (
          <li key={m.id}>{m.name}{m.local && m.local.toLowerCase() !== m.name.toLowerCase() ? ` (${m.local})` : ''}</li>
        ))}
      </ul>
    </section>
  );
}
