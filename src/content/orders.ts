// Order letters. PROVISIONAL (M5 engine only): three Srinagar letters to exercise the grader and
// the flow. The full set of about 25 letters (STORY.md section 4) is written after the M3
// playtest and the names-and-terms review. Ids are stored in saves: never rename one.
// The tea seller's letter differs from STORY.md section 6 ("the red ones"): red leaves on the
// default red ground would fail the contrast ask, so the letter would mislead a child.

import type { Order } from '../game/orders';

export const ORDERS: readonly Order[] = [
  {
    id: 'sri-tea-plate',
    patron: 'The tea seller on the corner',
    city: 'srinagar',
    objectType: 'plate',
    letter: "Mohiuddin Sahib's window is open again! My stall needs a plate for the sugar. Chinar leaves please, golden ones, like the old days. I will pay in tea, and also money.",
    brief: [
      { type: 'hasMotif', motifId: 'chinar', min: 6 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
  },
  {
    id: 'sri-teacher-box',
    patron: 'The schoolteacher',
    city: 'srinagar',
    objectType: 'boxLid',
    letter: 'My pupils break every chalk box I buy. I would like a strong one with a calm green ground and a border, so they learn that pretty things deserve care.',
    brief: [
      { type: 'baseColor', anyOf: ['green'] },
      { type: 'hasBorder' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'coverage', min: 0.3, max: 0.7 }],
    after: 'sri-tea-plate',
  },
  {
    id: 'sri-wedding-plate',
    patron: 'A bride-to-be across the lane',
    city: 'srinagar',
    objectType: 'plate',
    letter: 'My grandmother had a plate of roses from your workshop. Could you make me one, with roses all the way round, so it looks the same from every side?',
    brief: [
      { type: 'hasMotif', motifId: 'rose', min: 6 },
      { type: 'symmetry', minFold: 6 },
    ],
    bonus: [{ type: 'hasBorder' }, { type: 'coverage', min: 0.25, max: 0.65 }],
    coins: 12,
    after: 'sri-teacher-box',
  },
];
