// Credits (M10, SPEC 5): real artisans, the GI mark, the sources, and what is fiction.
// Live for everyone.

import { go } from '../runtime';
import { ARTISANS, FICTION_NOTE, GI_NOTE, MADE_WITH } from '../../content/credits';
import { SOURCES } from '../../content/facts';

export function Credits() {
  return (
    <section class="scene credits">
      <button class="back" onClick={() => go('workshop')}>Back</button>
      <h1>About the craft</h1>
      <p>{FICTION_NOTE}</p>

      <h2>The people who keep it alive</h2>
      <ul class="artisans" data-testid="artisans">
        {ARTISANS.map((a) => (
          <li key={a.name}>
            <strong>{a.name}</strong>
            <p>{a.line}</p>
            <a href={a.source.url} target="_blank" rel="noopener noreferrer">{a.source.name}</a>
          </li>
        ))}
      </ul>

      <h2>{GI_NOTE.title}</h2>
      <p data-testid="gi">{GI_NOTE.text}</p>

      <h2>Sources</h2>
      <ul class="facts">
        {Object.values(SOURCES).map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
          </li>
        ))}
      </ul>

      <p class="sub">{MADE_WITH}</p>
    </section>
  );
}
