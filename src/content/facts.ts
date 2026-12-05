// Fact cards (M7): 20 short facts about the craft, each with its source (SPEC 1.1 and section 9).
// Shown one at a time after a reveal and all together in Grandpa's notebook ("More").
// Kept general where the sources differ or give no exact figure. Words are first drafts for the
// names-and-terms review (STATE open question). Ids are stored in saves: never rename one.

export interface Source {
  name: string;
  url: string;
}

export interface Fact {
  id: string;
  title: string;
  text: string; // 2 or 3 sentences, plain words
  source: Source;
  topic: 'making' | 'painting' | 'motifs' | 'history' | 'materials' | 'today';
}

export const SOURCES = {
  gacMaking: { name: 'Google Arts and Culture, Dastkari Haat Samiti: making papier-mache', url: 'https://artsandculture.google.com/story/ywUhrpCzm4WtLw' },
  gacPainting: { name: 'Google Arts and Culture, Dastkari Haat Samiti: painting (naqqashi)', url: 'https://artsandculture.google.com/story/1AVhapL3EshyKQ' },
  gacProducts: { name: 'Google Arts and Culture, Dastkari Haat Samiti: products', url: 'https://artsandculture.google.com/story/kwUh5fYPSqE_Kw' },
  wiki: { name: 'Wikipedia: Kashmir papier-mache', url: 'https://en.wikipedia.org/wiki/Kashmir_papier-m%C3%A2ch%C3%A9' },
  sahapedia: { name: "Sahapedia: Kashmir's papier-mache, a craft archive", url: 'https://www.sahapedia.org/kashmirs-papier-mache-craft-archive-its-people-and-their-history' },
  sahapediaPhotos: { name: 'Sahapedia: papier-mache art of Kashmir, a photo essay', url: 'https://sahapedia.org/papier-mache-art-kashmir-photoessay' },
  globalinch: { name: 'Global InCH: kar-i-qalamdani of Kashmir', url: 'https://globalinch.org/craft/papier-machekar-i-qalamdani-of-kashmir/' },
  memeraki: { name: 'MeMeraki: the motifs of Kashmiri papier-mache', url: 'https://memeraki.com/blogs/news/the-motifs-of-kashmiri-papier-mache' },
  moT: { name: 'Ministry of Textiles, Handicrafts: Kashmir papier-mache', url: 'https://www.handicrafts.gov.in/crafts/All_Crafts/Craft_Categories/Paper/Paper_Crafts/kashmir_paper_mache/KashmirPaperMacheWebPage.html' },
  idr: { name: "IDR: Kashmir's papier-mache artisans face growing uncertainty", url: 'https://idronline.org/article/livelihoods/kashmirs-paper-mache-artisans-face-growing-uncertainty/' },
  map: { name: 'MAP Academy: papier-mache of Kashmir', url: 'https://mapacademy.io/?p=3640' },
} as const satisfies Record<string, Source>;
const S = SOURCES;

export const FACTS: readonly Fact[] = [
  { id: 'two-artisans', topic: 'making', source: S.gacMaking, title: 'Two artisans, one object',
    text: 'A papier-mache piece passes through two pairs of hands. The sakhtsaz makes the body from paper pulp, and the naqash paints it.' },
  { id: 'waste-paper', topic: 'making', source: S.gacMaking, title: 'Treasure from waste',
    text: 'The body starts as waste paper, and sometimes cloth or rice straw. It is soaked for days until it is soft enough to pound.' },
  { id: 'stone-mortar', topic: 'making', source: S.gacMaking, title: 'Pounded in stone',
    text: 'The soaked paper is ground in a stone mortar until it is even, then mixed with a glue made from rice.' },
  { id: 'mould', topic: 'making', source: S.wiki, title: 'Pressed on a mould',
    text: 'The pulp is pressed onto a mould and left to dry. Then it is sawn off in two halves and the halves are joined again.' },
  { id: 'smoothing', topic: 'making', source: S.gacMaking, title: 'Smooth as an eggshell',
    text: 'The dry body is rubbed smooth with chalk or fine clay and layers of thin tissue paper, so the paint has a perfect ground.' },
  { id: 'base-coat', topic: 'painting', source: S.gacPainting, title: 'One strong colour first',
    text: 'Painting begins with one strong base colour over the whole piece. Every flower is then painted on top of it.' },
  { id: 'cat-hair', topic: 'painting', source: S.gacPainting, title: 'A brush of one hair',
    text: "The naqash paints freehand with very fine brushes of goat, cat or donkey hair. The finest is said to hold a single cat's hair." },
  { id: 'white-under', topic: 'painting', source: S.gacPainting, title: 'White under the colour',
    text: 'On a dark ground, a motif is first laid in white, then painted over. The white makes the colour on top glow.' },
  { id: 'gold', topic: 'painting', source: S.sahapedia, title: 'Gold that is polished',
    text: 'Gold work is done with gold paint or gold leaf. Metal powders mixed with glue were polished bright with a smooth stone such as agate.' },
  { id: 'varnish', topic: 'painting', source: S.wiki, title: 'Varnish spread by hand',
    text: 'A clear varnish is poured over the finished painting and spread by hand. In older times it was made from natural resins.' },
  { id: 'mohra', topic: 'painting', source: S.gacPainting, title: 'The polishing stone',
    text: 'The last step is polishing with a smooth stone called a mohra, until the whole surface shines.' },
  { id: 'motif-names', topic: 'motifs', source: S.memeraki, title: 'Flowers with Persian names',
    text: 'Many motifs keep Persian names, like gul-andar-gul, flower within flower, and hazara, a thousand flowers.' },
  { id: 'chinar', topic: 'motifs', source: S.memeraki, title: 'The chinar leaf',
    text: 'The five-pointed leaf of the chinar, the great plane tree of Kashmir, is one of the best loved motifs. In autumn the real leaves turn red and gold.' },
  { id: 'badam', topic: 'motifs', source: S.memeraki, title: 'The almond shape',
    text: 'The curled almond, badam, is the same shape the world knows from Kashmiri shawls, where it is often called paisley.' },
  { id: 'two-origins', topic: 'history', source: S.wiki, title: 'Two stories of how it came',
    text: 'One account says the craft came from Persia with the Sufi saint Mir Sayyid Ali Hamadani. Another says Sultan Zain-ul-Abidin brought it from Samarkand. Both are told in Kashmir.' },
  { id: 'kalamdan', topic: 'history', source: S.globalinch, title: 'It began with pen cases',
    text: 'Among the first objects were pen cases, called kalamdan. That is why the craft is known locally as kar-i-kalamdani.' },
  { id: 'french-name', topic: 'history', source: S.wiki, title: 'A French name',
    text: 'Traders packed Kashmiri shawls in these painted boxes on their way to Europe. The French word papier-mache, chewed paper, became the name the world uses.' },
  { id: 'lapis', topic: 'materials', source: S.sahapedia, title: 'Blue from far away',
    text: 'The deep blue called ultramarine was ground from lapis lazuli, which came to Kashmir along trade routes through Yarkand.' },
  { id: 'gi', topic: 'today', source: S.moT, title: 'A protected name',
    text: 'Kashmir papier-mache carries a Geographical Indication, which protects the name for work made by the craft in Kashmir.' },
  { id: 'today', topic: 'today', source: S.idr, title: 'A craft that needs hands',
    text: 'Today the craft faces hard times: low pay, few young artisans and cheap printed copies. Buying real work from artisans helps keep it alive.' },
];

export function factById(id: string): Fact | undefined {
  return FACTS.find((f) => f.id === id);
}

// The next card to show: the first one the player has not seen, in order, then round again.
export function nextFact(seen: readonly string[]): Fact {
  return FACTS.find((f) => !seen.includes(f.id)) ?? FACTS[seen.length % FACTS.length];
}
