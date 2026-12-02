# Naqash: Paper Mache Workshop Game - SPEC v1

Status: LOCKED v1 on 2026-12-02. Any change is recorded as a Decisions entry in STATE.md first, then edited here.
Progress lives in STATE.md, not here. This file is the design and the module contract.

## 0. How to use this doc
- Every module is built in a fresh chat in this Project. First message of that chat: "Read STATE.md and SPEC.md, build module Mx."
- Code lives in a GitHub repo (name in STATE.md). Cloud chats do not share a disk, so anything not pushed or written to Project docs is lost.
- A module is done only when every check in its "Done when" cell passes, a preview is deployed, and STATE.md is refreshed with `/state`.

## 1. Research summary: what the game must honour

### 1.1 Craft facts
- **Two stages, two artisans.** Sakhtsazi: the sakhtsaz makes the body from paper pulp. Naqashi: the naqash paints the surface.
- **Sakhtsazi steps.** Waste paper (also cloth and rice straw) is soaked for days, ground in a stone mortar until even, mixed with rice glue, pressed onto a mould, dried, sawed off the mould in two halves, rejoined, then smoothed with chalk or fuller's earth and fine tissue paper.
- **Naqashi steps.** One strong base colour. Design sketched, then painted freehand with very fine brushes of goat, cat or donkey hair; the finest is a single cat hair. Dark areas get a white underlayer first. Gold paint or gold leaf. Varnish (historically amber or copal) poured and spread by hand. Final polish with a stone (mohra).
- **Motifs keep Persian names.** gul-andar-gul (flower within flower), hazara or gul-i-hazara (thousand flowers), gul-i-wilayat (foreign flowers), chinar leaf (five points), badam (almond, the paisley shape), sarav (cypress), zambuk (grass), plus iris, rose, apple blossom, tulip (lala), poppy, bulbul, kingfisher, golden oriole, arabesque, hunting and Mughal court scenes.
- **Origins (two accounts, show both).** Brought from Persia by the Sufi saint Mir Sayyid Ali Hamadani in the 14th century, or by Sultan Zain-ul-Abidin from Samarkand in the 15th century.
- **Names.** First objects were pen cases (kalamdan), so the local name is kar-i-kalamdani. French shawl traders packed shawls in these boxes, which gave the craft its French name, papier-mache ("chewed paper").
- **Pigments travelled.** Lapis lazuli from Yarkand for ultramarine, white lead from Russia, metal powders (gold, silver, tin) mixed with glue and polished with agate.
- **Today.** GI-protected, but declining: low pay, few young artisans, cheap imitations, export shocks (a 50% US tariff on Indian handicrafts in 2025).

### 1.2 Design implications (first principles)
1. **Two emotional peaks per piece.** Transformation (trash to object) and reveal (varnish shine on a finished design). Every piece must deliver both.
2. **The art is a grammar.** A fixed motif vocabulary plus composition rules (strong base, contrast, borders, nesting, density). A grammar can be taught, scored and discovered. Free-form doodling cannot.
3. **Compress time where it is not fun.** Real Sakhtsazi takes days. In game: about 90 seconds, skippable after mastery. Time goes into Naqashi.
4. **Respect the living craft.** Original motif art drawn in code, correct names, both origin stories, credits pointing to real artisans. No fake authenticity.

## 2. Concepts considered

| Concept | Verdict |
|---|---|
| Pure sandbox decorator (Townscaper or Tiny Glade style) | Instant beauty, but no goals; many adults drop after an hour or two. Kept as the core toy, not the whole game. |
| Time-pressure shop sim (Diner Dash style) | Stress kills fine detail work. Wrong for this craft. Rejected. |
| Quiz or edu game | Teaches facts, not feel. Rejected. |
| **Chosen:** cozy creative toy + gentle commissions + discovery codex + Silk Road progression | Toy gives instant beauty (kids). Briefs and stars give purpose (adults). Hidden codex gives curiosity (both). |

## 3. The locked concept

**Working title:** Naqash (alternative: Gul-Andar-Gul).
**Pitch:** Restore your grandfather's papier-mache workshop in Srinagar. Turn waste paper into treasures, paint them in the old motifs, and win back patrons along the old routes from Hamadan to Paris.

### 3.1 Core loop (one piece, 5 to 12 minutes)
1. **Order:** a patron card: who, which object, a brief, an optional bonus.
2. **Sakhtsazi:** tear, soak, pound, press into mould, dry, saw, smooth.
3. **Naqashi:** base coat, compose motifs, gold outline, details.
4. **Finish:** pour varnish, polish with mohra, then a 3D turntable reveal.
5. **Ustad's Eye:** 1 to 3 stars, one line of master feedback, rewards.
6. **Shelf:** the piece joins the workshop. Codex and map progress update.

### 3.2 The three hooks
- **Instant beauty.** Procedural motifs plus symmetry turn a few taps into a believable Kashmiri design. Simple input, rich detail.
- **Purpose.** Briefs with constraints, star grades, patrons who return.
- **Curiosity.** A Motif Codex with hidden entries found by composing, not by buying. Example: place a flower inside a bigger flower, discover gul-andar-gul. Fill one zone with 5+ different flowers, discover hazara. Hidden entries show a silhouette and a hint. Pigments arrive through journeys on the Silk Road map.

### 3.3 One game, two audiences
A mode switch: **Shagird** (apprentice) or **Ustad** (master). Same content, different floor and ceiling.

| | Shagird (about 8 to 12) | Ustad (adult) |
|---|---|---|
| Tools | stamps with snap, vine brush, auto symmetry | all of that plus freehand fine brush and manual symmetry |
| Gold outline | one tap | one tap allowed; hand-drawn outline earns a bonus |
| Grading | generous, praise first | full rubric, plus a masterwork tier |
| Sakhtsazi | short, auto after the first time | full, optional |
| Text | short lines, read-aloud friendly | fact cards with depth and sources |

### 3.4 Healthy engagement rules (non-negotiable)
No ads, no loot boxes, no real money, no streak penalties, no fear-of-missing-out timers. The daily commission is a gift, not a debt. Shagird mode shows a gentle break nudge after 30 minutes. Retention comes from mastery, collection and discovery only.

### 3.5 Content v1
- **Objects (5):** plate (circle, radial), box lid (rectangle), bauble (circle), vase band (wrapped strip), kalamdan (long rectangle, unlocked in Hamadan).
- **Motifs (12):** chinar leaf, rose, iris, tulip, apple blossom, badam, sarav, zambuk, vine (stem and leaves), bulbul, kingfisher, arabesque knot.
- **Borders (3):** leaf chain, dot and petal, scroll.
- **Discoverable compositions (6):** gul-andar-gul, hazara, chinar bagh (chinar leaves with a bird), badam border, bulbul bagh, gul-i-wilayat.
- **Pigments (9):** lamp black, white, vermilion, ultramarine (from Yarkand), green, ochre yellow, rose pink, gold, silver.
- **Map (5 cities):** Srinagar (start), Hamadan, Samarkand, Yarkand, Paris. Each has 4 to 6 orders and 1 unlock.
- **Orders:** about 25 handwritten, plus a daily generator.

### 3.6 Art and sound direction
Flat Persian-miniature palette, paper grain texture, warm wooden workshop. Motifs are original parametric vectors drawn in code: no traced photos, no copied images. Sounds: soft paper, wet pulp, brush whisper, light plucked strings (original or CC0). UI in English; motif names in transliteration with meaning.

## 4. Tech architecture

**Stack:** Vite + TypeScript, Preact for UI, Canvas 2D for painting, Three.js for the showcase only (lazy loaded), idb-keyval for IndexedDB saves, Vitest for unit tests, Playwright for smoke tests, vite-plugin-pwa for offline install. Deploy: Netlify static site from GitHub. No backend in v1.

**Key decision:** a painting is a semantic scene graph rendered to canvas. Grading, codex discovery, undo and saves all read the graph, never pixels. That makes them deterministic and unit testable.

```ts
type ObjectType = 'plate' | 'boxLid' | 'bauble' | 'vaseBand' | 'kalamdan';
type PigmentId = string; // e.g. 'vermilion'

interface Piece {
  id: string; objectType: ObjectType; mouldGrade: number; // from Sakhtsazi, 0..1
  baseColor: PigmentId; nodes: Node[];
  finish: { varnish: number; polish: number }; // 0..1 coverage
  orderId?: string; grade?: Grade; createdAt: number;
}
type Node = MotifNode | StrokeNode | BorderNode;
interface MotifNode { kind: 'motif'; id: string; motifId: string; x: number; y: number; // 0..1 surface coords
  scale: number; rot: number; fill: PigmentId; outline: 'gold' | 'none'; parentId?: string; symmetryGroup?: string;
  sym?: { fold: number; mirror: boolean }; flip?: boolean } // M2: sym as intent like strokes (symmetryGroup reserved, unused);
  // parentId = nested inside that motif (child shares the parent's sym; moving the parent carries it)
interface StrokeNode { kind: 'stroke'; id: string; tool: 'fine' | 'vine'; points: [number, number, number][]; width: number; color: PigmentId;
  sym?: { fold: number; mirror: boolean } } // symmetry stored as intent, expanded at render (STATE Decision 2026-12-02, M1)
// Symmetry folds per surface: plate 1, 4, 6, 8, 12; box lid 1, 2 (a quarter turn does not map a rectangle onto itself). Mirror on both.
interface BorderNode { kind: 'border'; id: string; patternId: string; band: [number, number]; color: PigmentId }

interface Order { id: string; patron: string; city: string; objectType: ObjectType; brief: Rule[]; bonus?: Rule[];
  letter: string; coins?: number; after?: string } // M5: patron letter, reward at 3 stars (default 10), previous letter of the city arc
type Rule =
  | { type: 'baseColor'; anyOf: PigmentId[] }
  | { type: 'hasMotif'; motifId: string; min: number }
  | { type: 'hasBorder' }
  | { type: 'symmetry'; minFold: number }
  | { type: 'composition'; id: string }      // codex detector id
  | { type: 'coverage'; min: number; max: number }
  | { type: 'contrast' };                     // motif fills vs base colour
```

**Folders:** `src/app` (scenes, router, store), `src/engine` (render, surfaces, brush, symmetry, undo), `src/motifs` (one generator per motif plus registry), `src/game` (orders, grader, codex, progression, economy), `src/sakhtsazi`, `src/showcase` (Three.js), `src/ui`, `src/content` (orders.json, cities.json, facts.json), `src/save`, `tests/unit`, `tests/e2e`.

### 4.1 Save system (built in M0)
- **Where:** IndexedDB on the player's device, through `SaveRepo` (src/save/repo.ts). No accounts, no server.
- **What:** one `profile` record (settings, mode, coins, reputation, unlocks, codex, best stars, tutorial flags, shelf order, Sakhtsazi runs and best body from M4) plus one `piece:<id>` record per piece (its scene graph). Pieces are small JSON, not images.
- **When:** autosave, debounced 600 ms after any profile change, plus an instant flush when the tab is hidden or closed. Pieces save when finished; from M1 also while painting.
- **Safety:** every save carries `version`; `migrate()` upgrades old saves step by step and refuses saves from a newer build. A `profile:backup` slot keeps the last clean load, used if the main record is damaged.
- **Eviction:** the game calls `navigator.storage.persist()`. Safari clears site data after 7 days without a visit unless the game is added to the Home Screen, so M10 must prompt iPhone players to install it.
- **Backup and transfer:** "Download backup" writes a JSON ledger (profile plus all pieces); "Restore from backup" loads it on any device.
- **Later (not v1):** optional cloud sync behind a sign-in, using the same ledger format.

**Budgets:** 60 fps painting on a mid-range Android phone; initial JS under 250 KB gzipped excluding the Three.js chunk; works offline after the first load.

## 5. Module plan

One module per fresh chat. Critical path: M0 > M1 > M2 > M3 (playable toy) > playtest gate > M5 > M6 > M7. M4 can run any time after M3.

| ID | Module | Needs | Done when |
|---|---|---|---|
| M0 | Foundation and deploy | none | Repo scaffolded per section 4; scenes Workshop, Paint, Shelf exist as stubs; save/load round-trip unit test passes; CI runs Vitest; Netlify URL live; SPEC.md and STATE.md copied into repo root. |
| M1 | Paint engine core | M0 | Plate and box lid surfaces; base coat; fine brush with smoothing; undo/redo 50 steps; mirror and radial symmetry (4, 6, 8, 12); scene graph renders; unit tests for graph ops and symmetry; 60 fps on a phone. |
| M2 | Motif library and tools | M1 | 12 motifs and 3 borders as parametric generators; stamp tool (move, scale, rotate); border tool; vine-grow brush; nesting via parentId; a debug gallery page renders every motif; snapshot tests. |
| M3 | Finish and reveal | M2 | Gold outline pass; varnish spread; mohra polish sparkle; 3D turntable for plate, bauble, vase; PNG export. **Playtest gate:** one kid and one adult play the toy for 10 minutes; notes logged in STATE.md before any later module. |
| M4 | Sakhtsazi | M3 | Tear, soak, pound, press, dry, saw, smooth in 90 seconds or less; mould picker; skip after first completion; mouldGrade feeds the paint scene. |
| M5 | Orders and Ustad's Eye | M3 | Order schema; 25 orders authored; rule grader over the scene graph; 1 to 3 stars; feedback line bank; rewards; unit test per rule type. |
| M6 | Progression | M5 | Silk Road map; reputation per city; pigment, motif and object unlocks; Motif Codex with 6 discoverable compositions (each detector unit tested); workshop shelf; coin economy. |
| M7 | Modes, onboarding, learning | M6 | Shagird and Ustad switch; first-session tutorial voiced by the Ustad; 20 fact cards each with a source; codex entries carry meaning and history. |
| M8 | Juice, audio, mobile | M7 | Sounds, particles, haptics, touch gestures, reduced-motion option; performance budget passes on a phone. |
| M9 | Daily and restore puzzles | M6 | Daily commission seeded by date; 5 restore-a-masterpiece tracing puzzles; share card image. |
| M10 | Launch | all | PWA install; bug bash; 3 outside playtests; production deploy; credits page pointing to real artisans and the GI mark. |

## 6. Success signals (local playtests, no tracking)
- A kid finishes a first piece unaided in under 10 minutes and asks to make another.
- An adult chases 3 stars or a hidden codex entry without being told to.
- Players show their finished piece to someone else without being asked.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Painting feels bad on touch | Toy first; playtest gate at M3 before any game systems |
| Motifs look generic, not Kashmiri | Study references per motif in M2; flat palette and gold outline; ask a Kashmiri viewer to review |
| Scope creep | Section 8 is binding |
| Sakhtsazi becomes a chore | 90 second cap, skippable |
| Kid over-engagement | Section 3.4 rules |

## 8. Out of scope v1
Painting directly on 3D meshes, accounts or cloud saves, multiplayer, selling real items, monetisation, AI image generation inside the game.

## 9. Sources
- Google Arts and Culture, Dastkari Haat Samiti: making (sakhtasazi), painting (naqqashi), products, community: https://artsandculture.google.com/story/ywUhrpCzm4WtLw , https://artsandculture.google.com/story/1AVhapL3EshyKQ , https://artsandculture.google.com/story/kwUh5fYPSqE_Kw
- Wikipedia, Kashmir papier-mache: https://en.wikipedia.org/wiki/Kashmir_papier-m%C3%A2ch%C3%A9
- Sahapedia, craft archive and photo essay: https://www.sahapedia.org/kashmirs-papier-mache-craft-archive-its-people-and-their-history , https://sahapedia.org/papier-mache-art-kashmir-photoessay
- Sahapedia, interview with Fayaz Ahmad Jan: https://www.sahapedia.org/index.php/conversation-fayaz-ahmad-jan
- Global InCH, kar-i-qalamdani: https://globalinch.org/craft/papier-machekar-i-qalamdani-of-kashmir/
- MAP Academy: https://mapacademy.io/?p=3640
- MeMeraki, motifs: https://memeraki.com/blogs/news/the-motifs-of-kashmiri-papier-mache
- Ministry of Textiles handicrafts page: https://www.handicrafts.gov.in/crafts/All_Crafts/Craft_Categories/Paper/Paper_Crafts/kashmir_paper_mache/KashmirPaperMacheWebPage.html
- IDR, artisans and 2025 tariffs: https://idronline.org/article/livelihoods/kashmirs-paper-mache-artisans-face-growing-uncertainty/
- PC Gamer on Townscaper and low-stress builders: https://pcgamer.com/townscapers-developer-on-how-its-radically-casual-design-is-inspiring-a-new-wave-of-low-stress-builders-to-adapt-the-blueprint
