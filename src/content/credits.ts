// Credits page words (M10). Facts here come from the sources listed with them; kept general
// where a source gives no exact detail. First drafts for Wamik's review.

import { SOURCES } from './facts';

export const FICTION_NOTE =
  'Grandpa, Gul the cat, the patrons and their letters are made up. The craft is real: its steps, colours, motifs and words come from the sources below and from the artisans who still practise it.';

export const GI_NOTE = {
  title: 'A protected name',
  text: 'Kashmir papier-mache is a registered Geographical Indication of India, under the name “Kashmir Paper Machie” (registered in 2011-12). The name belongs to work made by the craft in Kashmir. If you buy a piece, buy it from Kashmiri artisans or their societies.',
  source: SOURCES.wiki,
};

export interface Artisan {
  name: string;
  line: string;
  source: { name: string; url: string };
}

export const ARTISANS: readonly Artisan[] = [
  {
    name: 'Fayaz Ahmad Jan',
    line: 'A national award-winning papier-mache artist who runs a workshop in Hasanabad, Srinagar, in a craft his father and grandfather practised.',
    source: { name: 'Sahapedia: in conversation with Fayaz Ahmad Jan', url: 'https://www.sahapedia.org/conversation-fayaz-ahmad-jan' },
  },
  {
    name: 'The artisans of Dastkari Haat Samiti',
    line: 'Their photo stories show each step: the paper pulp, the moulds, the painting and the varnish.',
    source: SOURCES.gacMaking,
  },
  {
    name: 'The artisans in the Sahapedia craft archive',
    line: 'Interviews and photographs of the families who make and paint papier-mache today.',
    source: SOURCES.sahapedia,
  },
];

export const MADE_WITH =
  'Every sound is made in code and every picture is drawn by the game: no borrowed music or images. No ads, no tracking, and your saves stay on your device.';
