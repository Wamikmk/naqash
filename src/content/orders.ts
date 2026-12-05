// Order letters (STORY.md section 4). Srinagar's three are the Chapter 1 letters; the Hamadan,
// Samarkand, Yarkand and Paris arcs (four letters each) are first drafts written on Dec 5 for
// review, and only show once M6 opens those cities on the map. Ids are stored in saves: never
// rename one. Story rules: 2 to 4 sentences, no dashes, no claim the game cannot stand behind,
// and the letter never contradicts its brief (the brief text comes from describeRule).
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

  // ---- Hamadan: The Calligrapher's Pen Case (Chapter 2, early winter) ----
  {
    id: 'ham-reza-kalamdan',
    patron: 'Ostad Reza, the calligrapher',
    city: 'hamadan',
    objectType: 'kalamdan',
    letter: 'My grandfather bought a pen case from Mohiuddin Sahib long ago. It carried his reed pens all his life, and now it has cracked. Would you make a new one for my apprentice? Almonds on the lid, please, the shape every scribe loves.',
    brief: [
      { type: 'hasMotif', motifId: 'badam', min: 4 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
  },
  {
    id: 'ham-sina-kalamdan',
    patron: 'Sina, his apprentice',
    city: 'hamadan',
    objectType: 'kalamdan',
    letter: 'Ostad Reza says my letters wobble like a tired camel. Perhaps a steady pen case will help me. Could it be black, with a border that walks evenly all the way round?',
    brief: [
      { type: 'baseColor', anyOf: ['lampBlack'] },
      { type: 'hasBorder' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'symmetry', minFold: 2 }],
    after: 'ham-reza-kalamdan',
  },
  {
    id: 'ham-reza-box',
    patron: 'Ostad Reza, the calligrapher',
    city: 'hamadan',
    objectType: 'boxLid',
    letter: 'In Hamadan people say this craft first travelled from here to Kashmir. In Samarkand they say it came from there. I say a well made box ends every argument. Please make one for my ink pots, with almonds all round the edge.',
    brief: [
      { type: 'composition', id: 'badam-border' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'symmetry', minFold: 2 }],
    after: 'ham-sina-kalamdan',
  },
  {
    id: 'ham-reza-plate',
    patron: 'Ostad Reza, the calligrapher',
    city: 'hamadan',
    objectType: 'plate',
    letter: 'Today Sina wrote his first clean line, and the pen case sat beside him. I would like a plate for the wall above his desk. Chinar leaves from your valley and almonds from ours, together on one plate.',
    brief: [
      { type: 'hasMotif', motifId: 'chinar', min: 6 },
      { type: 'hasMotif', motifId: 'badam', min: 6 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'composition', id: 'badam-border' }],
    coins: 14,
    after: 'ham-reza-box',
  },

  // ---- Samarkand: Blue Tiles (Chapter 3, deep winter) ----
  {
    id: 'sam-dilnoza-plate',
    patron: 'Dilnoza, who mends old tiles',
    city: 'samarkand',
    objectType: 'plate',
    letter: 'I mend old tiles, and the knots painted on them never end. I keep wondering whether paper can hold the same spirit as stone. Would you try? Knots turning round a plate, four times or more.',
    brief: [
      { type: 'hasMotif', motifId: 'arabesque', min: 4 },
      { type: 'symmetry', minFold: 4 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
  },
  {
    id: 'sam-dilnoza-bauble',
    patron: 'Dilnoza, who mends old tiles',
    city: 'samarkand',
    objectType: 'bauble',
    letter: 'Snow has closed the road and our whole street is white. Could you send a small bauble for my window? A warm red or a deep black, with blossoms turning all the way round.',
    brief: [
      { type: 'baseColor', anyOf: ['vermilion', 'lampBlack'] },
      { type: 'hasMotif', motifId: 'appleBlossom', min: 8 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'symmetry', minFold: 8 }],
    after: 'sam-dilnoza-plate',
  },
  {
    id: 'sam-dilnoza-box',
    patron: 'Dilnoza, who mends old tiles',
    city: 'samarkand',
    objectType: 'boxLid',
    letter: 'In our old tiles a small flower often hides inside a bigger one. You only see it when you stand close. Could a box lid keep that secret too?',
    brief: [
      { type: 'composition', id: 'gul-andar-gul' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
    after: 'sam-dilnoza-bauble',
  },
  {
    id: 'sam-dilnoza-vase',
    patron: 'Dilnoza, who mends old tiles',
    city: 'samarkand',
    objectType: 'vaseBand',
    letter: 'The post was late, but your box arrived, and the snow is melting at last. My last wish is a vase where stone and garden meet: knots and roses side by side, with a border to hold them.',
    brief: [
      { type: 'hasMotif', motifId: 'arabesque', min: 2 },
      { type: 'hasMotif', motifId: 'rose', min: 2 },
      { type: 'hasBorder' },
    ],
    bonus: [{ type: 'contrast' }],
    coins: 14,
    after: 'sam-dilnoza-box',
  },

  // ---- Yarkand: The Colour of Distance (Chapter 4, late winter) ----
  {
    id: 'yar-memet-plate',
    patron: 'Memet, a trader\'s grandson',
    city: 'yarkand',
    objectType: 'plate',
    letter: 'My family once carried lapis along the caravan roads. In this parcel is a small bag of the blue powder. My grandfather always said your grandfather made the best use of it. Paint the ground blue, please, and set a kingfisher on it.',
    brief: [
      { type: 'baseColor', anyOf: ['ultramarine'] },
      { type: 'hasMotif', motifId: 'kingfisher', min: 1 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
  },
  {
    id: 'yar-memet-box',
    patron: 'Memet, a trader\'s grandson',
    city: 'yarkand',
    objectType: 'boxLid',
    letter: 'My grandmother keeps her thread in an old tin that squeaks. She loves the bulbul more than any bird. Could you make her a box with a bulbul singing among flowers?',
    brief: [
      { type: 'composition', id: 'bulbul-bagh' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
    after: 'yar-memet-plate',
  },
  {
    id: 'yar-memet-vase',
    patron: 'Memet, a trader\'s grandson',
    city: 'yarkand',
    objectType: 'vaseBand',
    letter: 'My grandfather said that on the old roads blue cost more than silver. So use it well, he would say, where it can be seen. A white vase with blue irises would make him smile.',
    brief: [
      { type: 'baseColor', anyOf: ['white'] },
      { type: 'hasMotif', motifId: 'iris', min: 3 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'coverage', min: 0.3, max: 0.7 }],
    after: 'yar-memet-box',
  },
  {
    id: 'yar-memet-plate-birds',
    patron: 'Memet, a trader\'s grandson',
    city: 'yarkand',
    objectType: 'plate',
    letter: 'The bag of blue is nearly empty, and that is how it should be. For the last of it, paint me a garden where a bulbul sings and a kingfisher listens.',
    brief: [
      { type: 'composition', id: 'bulbul-bagh' },
      { type: 'hasMotif', motifId: 'kingfisher', min: 1 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
    coins: 14,
    after: 'yar-memet-vase',
  },

  // ---- Paris: Foreign Flowers (Chapter 5, spring) ----
  {
    id: 'par-claire-box',
    patron: 'Madame Claire Duval, the museum',
    city: 'paris',
    objectType: 'boxLid',
    letter: 'Long ago, shawls from Kashmir travelled all the way to Paris, and their curling almonds are still in our museum. This spring we show makers who are still working. May we begin with a box lid: a black ground and a gold border?',
    brief: [
      { type: 'baseColor', anyOf: ['lampBlack'] },
      { type: 'hasBorder' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasMotif', motifId: 'badam', min: 4 }],
  },
  {
    id: 'par-claire-plate',
    patron: 'Madame Claire Duval, the museum',
    city: 'paris',
    objectType: 'plate',
    letter: 'Our curators tell me some flowers in Kashmiri work came from far away and were painted until they belonged. In the exhibition we would like to show these foreign flowers. Roses on a vine, please, as your grandfather painted them.',
    brief: [
      { type: 'composition', id: 'gul-i-wilayat' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'hasBorder' }],
    after: 'par-claire-box',
  },
  {
    id: 'par-claire-bauble',
    patron: 'Madame Claire Duval, the museum',
    city: 'paris',
    objectType: 'bauble',
    letter: 'Visitors will pass a tall window on their way in. I would love a bauble there that catches the spring light, its pattern turning eight times or more, with a border to finish it.',
    brief: [
      { type: 'symmetry', minFold: 8 },
      { type: 'hasBorder' },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'coverage', min: 0.3, max: 0.7 }],
    after: 'par-claire-plate',
  },
  {
    id: 'par-claire-vase',
    patron: 'Madame Claire Duval, the museum',
    city: 'paris',
    objectType: 'vaseBand',
    letter: 'The exhibition opens soon, and your pieces are already in their cases. One more for the entrance, please: a vase as full of flowers as a garden in May. Roses and tulips, at least.',
    brief: [
      { type: 'hasMotif', motifId: 'rose', min: 2 },
      { type: 'hasMotif', motifId: 'tulip', min: 2 },
      { type: 'contrast' },
    ],
    bonus: [{ type: 'coverage', min: 0.35, max: 0.8 }],
    coins: 15,
    after: 'par-claire-bauble',
  },
];
