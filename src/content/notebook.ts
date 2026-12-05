// Grandpa's notebook (the Motif Codex, STORY.md section 3): one page per composition detector in
// src/game/detectors.ts, same ids. A missing page shows the hint; finding the pattern brings the
// page back with Grandpa's line and the meaning (Ustad mode "More" fold).
// Words are first drafts for review, kept general: no dates or claims we cannot source.
// Story rules: Grandpa's lines are 20 words or fewer, read-aloud friendly, no dashes.

export interface NotebookPage {
  id: string; // detector id, stored in saves: never rename
  name: string; // the pattern's name as players learn it
  english?: string; // plain English meaning of the name
  brief: string; // short line for an order card: what the pattern is made of
  hint: string; // shown on a missing page
  page: string; // Grandpa's line, once found
  meaning: string; // the "More" fold
}

export const NOTEBOOK: readonly NotebookPage[] = [
  {
    id: 'chinar-bagh',
    name: 'Chinar bagh',
    english: 'chinar garden',
    brief: 'chinar leaves with a bird among them',
    hint: 'Leaves alone are only autumn. Give them a guest who sings.',
    page: 'A chinar garden. A tree is only finished when a bird comes to sit in it.',
    meaning: 'Bagh means garden. Chinar leaves with a bird among them turn a ring of leaves into a small garden.',
  },
  {
    id: 'badam-border',
    name: 'Badam border',
    english: 'almond border',
    brief: 'six or more almonds, all round the edge',
    hint: 'Walk the almonds round the edge. Six at least, and none in the middle.',
    page: 'Almonds keep the edge, like a fence of little seeds round a garden.',
    meaning: 'The badam is the almond shape, the same curl the world knows from shawls. Set round the edge, it frames everything inside.',
  },
  {
    id: 'gul-andar-gul',
    name: 'Gul-andar-gul',
    english: 'flower within flower',
    brief: 'a flower inside a bigger flower',
    hint: 'Drop a small flower onto the heart of a big one.',
    page: 'Flower within flower. Look closely and there is always one more.',
    meaning: 'Gul means flower and andar means inside. Small flowers are painted within the petals of big ones, so the eye keeps finding more.',
  },
  {
    id: 'bulbul-bagh',
    name: 'Bulbul bagh',
    english: 'songbird garden',
    brief: 'a bulbul with three or more flowers',
    hint: 'A bulbul needs flowers to sing to. Three at least.',
    page: 'The bulbul sings to the rose. Paint them close, so they can hear each other.',
    meaning: 'The bulbul is the songbird of Persian and Kashmiri poems, where it sings to the rose. Painted among flowers, it makes a garden that sings.',
  },
  {
    id: 'gul-i-wilayat',
    name: 'Gul-i-wilayat',
    english: 'foreign flowers',
    brief: 'three or more roses carried on a vine',
    hint: 'Let a vine carry roses, three or more.',
    page: 'Flowers from far away. We painted them our way until they belonged here.',
    meaning: 'Wilayat means a far country. Flowers from distant lands were taken into Kashmiri work and painted in its own hand, until they became Kashmiri too.',
  },
  {
    id: 'hazara',
    name: 'Hazara',
    english: 'a thousand flowers',
    brief: 'twelve or more flowers, of four kinds at least',
    hint: 'Fill the face with flowers. Every kind you know, and many of each.',
    page: 'A thousand flowers. Nobody counts them. You paint until the plate is a whole spring.',
    meaning: 'Hazara means a thousand. The whole surface is covered with flowers of many kinds, close together, with no empty ground left.',
  },
];

export function notebookPage(id: string): NotebookPage | undefined {
  return NOTEBOOK.find((p) => p.id === id);
}
