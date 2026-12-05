// The workshop room restores itself (M6, STORY.md section 3): the room is the progress bar.
// Each state is earned by finished pieces and journeys only, never by time (STORY 8).

import type { Profile } from '../save/schema';
import { finishedCount } from './progression';

export interface RoomState {
  window: 'shut' | 'one' | 'all'; // shutters: closed, first window open, all open (Paris spring)
  stove: boolean; // stove lit and samovar warm (Haleema arrives, chapter 1)
  sign: 'none' | 'clean' | 'painted'; // the shop sign: taken down, rehung (Hamadan), repainted (Yarkand)
  kangri: boolean; // a kangri glows by Grandpa's chair (Samarkand)
  door: boolean; // the door stands open with children looking in (finale: the hazara found)
  dust: number; // 0..1, fades as pieces are finished
  line: string; // one line about the room as it is now
}

export function roomState(p: Profile): RoomState {
  const n = finishedCount(p);
  const has = (c: string) => p.unlocked.cities.includes(c);
  const made = (p.sakhtsazi?.runs ?? 0) > 0;
  const door = p.codex.includes('hazara');
  const s: RoomState = {
    window: has('paris') ? 'all' : n >= 1 ? 'one' : 'shut',
    stove: made || n >= 2,
    sign: has('yarkand') ? 'painted' : has('hamadan') ? 'clean' : 'none',
    kangri: has('samarkand'),
    door,
    dust: Math.max(0, 1 - n / 6),
    line: '',
  };
  s.line = door
    ? 'The door stands open. Two children look in, shy.'
    : has('paris')
      ? 'Spring light fills the room. Every shutter is open.'
      : s.sign === 'painted'
        ? 'The sign over the door is painted again, in your hand.'
        : s.kangri
          ? 'A kangri glows by Grandpa’s chair. He sits at the bench beside you now.'
          : s.sign === 'clean'
            ? 'The old sign is cleaned and hung back over the door.'
            : s.stove
              ? 'The stove is lit. Noon chai warms on the samovar.'
              : s.window === 'one'
                ? 'One window is open. Gul the cat sleeps in the sun.'
                : 'Dust, closed shutters and a cold stove. Gul sleeps on the varnish shelf.';
  return s;
}
