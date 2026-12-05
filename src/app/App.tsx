import { useEffect } from 'preact/hooks';
import { useStore } from './store';
import { app, autosave, boot, startBreakClock } from './runtime';
import { flushOnHide } from '../save/autosave';
import { Workshop } from './scenes/Workshop';
import { Paint } from './scenes/Paint';
import { Shelf } from './scenes/Shelf';
import { Gallery } from './scenes/Gallery';
import { Finish } from './scenes/Finish';
import { Showcase } from './scenes/Showcase';
import { Orders } from './scenes/Orders';
import { SilkRoad } from './scenes/Map';
import { Notebook } from './scenes/Notebook';
import { Credits } from './scenes/Credits';

export function App() {
  const s = useStore(app);
  useEffect(() => {
    void boot();
    startBreakClock();
    const off = flushOnHide(autosave);
    return () => {
      off();
      autosave.dispose();
    };
  }, []);

  if (!s.ready) return <main class="center"><p>Opening the workshop...</p></main>;
  if (!s.profile) return <main class="center"><p>{s.notice}</p></main>;

  return (
    <main>
      {s.notice && (
        <div class="notice" role="status" onClick={() => app.set((x) => ({ ...x, notice: undefined }))}>
          {s.notice}
        </div>
      )}
      {s.scene === 'workshop' && <Workshop profile={s.profile} />}
      {s.scene === 'paint' && <Paint profile={s.profile} />}
      {s.scene === 'finish' && <Finish profile={s.profile} />}
      {s.scene === 'showcase' && <Showcase profile={s.profile} pieceId={s.showcaseId} />}
      {s.scene === 'shelf' && <Shelf profile={s.profile} />}
      {s.scene === 'gallery' && <Gallery />}
      {s.scene === 'orders' && <Orders profile={s.profile} />}
      {s.scene === 'map' && <SilkRoad profile={s.profile} />}
      {s.scene === 'notebook' && <Notebook profile={s.profile} />}
      {s.scene === 'credits' && <Credits />}
    </main>
  );
}
