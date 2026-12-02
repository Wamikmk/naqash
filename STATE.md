# Naqash STATE

Updated: 2026-12-02 UTC | Commit: e98be3a (M3), STATE logs after | Source: /state refresh in Paper Mache Game Project chat (M3 close)

## Mission
Naqash is a browser game (static site, phone and desktop) about Kashmiri papier-mache. Players restore a Srinagar workshop: they make objects from waste paper (Sakhtsazi), paint them in real Kashmiri motifs (Naqashi), varnish and polish them, and fill orders from patrons along the old routes from Hamadan to Paris. Built for kids about 8 to 12 and for adults in the same game, via Shagird and Ustad modes. Full design: SPEC.md. Story design: STORY.md.
Out of scope: painting on 3D meshes, accounts or cloud saves, multiplayer, monetisation, selling real items, AI image generation in game.

## Current status
M3 is built and verified locally. The playtest gate is OPEN and DEFERRED (no testers yet): M4 goes ahead; M5 and later wait for the playtest notes.
- Code: https://github.com/Wamikmk/naqash, branch main, commit e98be3a "M3: finish and reveal". GitHub Actions CI not checked from chat (gh token invalid).
- Deployed to production: https://naqash-game.netlify.app, Netlify deploy 6b0fd57b989817f11c6e144b, state ready, published 2026-12-02 08:23 UTC, built by Netlify from the repo source (4 files changed). Live page not opened from chat (proxy blocks netlify.app).
- Human checks from M1 and M2 reported done by the human at the start of the M3 chat ("Chks done"): real phone painting and motif drag, gallery review. No problems were reported. Details not recorded; add any stutter or motif notes to Gotchas if seen.
- What M3 added:
  - Finish scene after "Finish piece": steps Gold, Varnish, Polish, Reveal. The draft stays the draft (profile.draftId) until Reveal; "Back to painting" resets finish to 0 and returns to the editor.
  - Gold: one tap "Gild every motif" sets outline gold on every motif; the line travels motif by motif in draw order with a sparkle at every symmetry copy. "Remove gold" undoes it.
  - Varnish: spread by finger (soft palm-sized dabs). Coverage grid (24 rows) over the paintable face. Next unlocks at 50 percent; at 90 percent the rest fills in by itself and the step ends. Stored as finish.varnish (1, or the coverage rounded to 2 decimals if the player stopped early). Look: amber film (multiply) plus a gloss band.
  - Polish: rub with the mohra (an agate stone drawn under the finger); sparkles trail the stone; gloss sharpens and a window glint grows with coverage. About 4 to 5 rubs over a spot polish it fully. Next at 40 percent, auto finish at 90 percent with a burst of glints. Stored as finish.polish.
  - Reveal: Three.js turntable (lazy chunk) for plate (standing, leaning back), box (lid on top, gold seam lines on the sides), bauble (disc wrapped on both faces, gold cap and loop), vase (lathe vase, band panel repeated 3 times round the belly). Clear coat = varnish, smoother with polish; gold and silver paint read as metal. Auto spin (off with reduced motion), drag to turn with momentum. Falls back to the flat picture without WebGL.
  - Save picture: PNG of the finished piece (object 1200 px tall) on warm paper with a soft shadow and a small dated line; Share button where the phone can share files.
  - Shelf thumbnails show the finished look; tapping one opens it on the turntable.
  - New paintable objects: bauble (disc, folds 1 4 6 8 12, default 8-fold + mirror) and vase band (panel, aspect 2.4, folds 1 2, mirror). The Paint picker shows all four objects until M6.
- Verified locally on the M3 code:
  - `npm test`: 157 tests pass (140 from M0 to M2 plus 17 new: gold pass, no empty undo step, gold order, coverage grid on plate, lid and vase, no gaps on fast swipes, polish needs repeated rubs, settle, unvarnished render identical to plain render, varnish and gloss draw calls, seeded glints, new surfaces, finished piece save round trip).
  - `npm run build`: passes. Initial JS 36.1 KB gzipped (budget 250 KB); Three.js chunk 138 KB gzipped, loaded only for the reveal.
  - Browser smoke test (headless Chrome with SwiftShader WebGL, phone viewport 390x844 dpr 2, vite preview, script not in repo): 39 checks pass, 2 runs in a row, no page errors. All four objects: paint, gild (saved), varnish (full, and partial at 53 percent on the box), polish to auto finish, turntable ready (0.4 to 1.2 s), finish values saved, shelf and coins updated, draft cleared, PNG download valid. Also: back to painting keeps the draft, shelf shows 4, shelf piece opens on the turntable and turns by drag, reload keeps everything.
  - Screenshots reviewed by eye: gold pass, half-spread varnish, polish with stone and sparkles, all four 3D reveals, all four exported pictures. Fixed after review: box was cut off (camera moved back); bauble rim smeared into stripes (equidistant mapping).
  - Real phone check of the live M3 site reported done by the human on 2026-12-02 ("Everything looks good, I tried it"): finish steps, turntable and Save picture. No problems reported; no device or frame numbers recorded.
- Netlify repo link: NOT active unless the human linked it. Deploy with the deploy-site command.

Module tracker (update on every module close):
| ID | Module | Status |
|---|---|---|
| M0 | Foundation and deploy | done 2026-12-02 |
| M1 | Paint engine core | done 2026-12-02 (phone check reported done) |
| M2 | Motif library and tools | done 2026-12-02 (phone and gallery checks reported done) |
| M3 | Finish and reveal + playtest gate | built 2026-12-02, phone check done; playtest deferred, gates M5+ |
| M4 | Sakhtsazi | next |
| M5 | Orders and Ustad's Eye | not started |
| M6 | Progression | not started |
| M7 | Modes, onboarding, learning | not started |
| M8 | Juice, audio, mobile | not started |
| M9 | Daily and restore puzzles | not started |
| M10 | Launch | not started |

## Next step
1. Open a fresh chat in this Project and send: "Read STATE.md and SPEC.md, build module M4." That chat attaches Wamikmk/naqash with push access (approve it when asked) and builds M4 per SPEC.md section 5: tear, soak, pound, press, dry, saw, smooth in 90 seconds or less; mould picker; skip after the first completion; mouldGrade feeds the paint scene. Aunty Haleema's lines are STORY.md material for M5 and M7; M4 uses neutral text only. Asks before commit, push and deploy.
2. Human, when testers are available: run the PLAYTEST GATE (SPEC section 5, M3) on the M3 or M4 build. One kid about 10 and one adult, 10 minutes each, on a phone or tablet, no help unless stuck. Note for each: did they finish a piece unaided, time to first finished piece, what they tried that did not work, where they got stuck or bored, favourite moment, did they ask to make another, did they show it to anyone. Paste the notes into a fresh chat with "Log the M3 playtest in STATE.md". M5 and later do not start before this.
3. Optional, human: link the repo in Netlify (project naqash-game > Project configuration > Build and deploy > Link repository > Wamikmk/naqash, branch main).

## Decisions
- 2026-12-02 Core concept is a cozy creative toy plus gentle commissions plus a discovery codex plus Silk Road progression. Reason: a pure sandbox lacks goals for adults, time pressure kills detail work, a quiz teaches facts not feel. SETTLED.
- 2026-12-02 Working title Naqash. Reason: names the painter's art, the heart of the game; short and ownable. Final title still open.
- 2026-12-02 Paint on 2D surfaces (plate, box lid, bauble, vase band, kalamdan) and reveal in 3D on a turntable. Reason: painting on 3D meshes in a browser is a large risk with little gain for players. SETTLED.
- 2026-12-02 A painting is a semantic scene graph rendered to canvas; grading, codex, undo and saves read the graph, not pixels. Reason: deterministic and unit testable. SETTLED.
- 2026-12-02 Stack: Vite, TypeScript, Preact, Canvas 2D, Three.js (showcase only, lazy), idb-keyval, Vitest, Playwright, vite-plugin-pwa; static deploy on Netlify; no backend v1. Reason: easy deploy, offline capable, small bundle, Netlify already used for Function Quest. SETTLED.
- 2026-12-02 Toy first: M1 to M3 build a playable painting toy, then a playtest with one kid and one adult before any game system. Reason: if painting is not fun alone, no progression system will save it. SETTLED.
- 2026-12-02 Healthy engagement only: no ads, loot boxes, real money, streak penalties or FOMO timers. Reason: the game targets 10 year olds; retention must come from mastery, collection and discovery. SETTLED.
- 2026-12-02 Code lives in a GitHub repo; each module is built in a fresh chat in this Project; after M0 the repo copy of STATE.md is canonical and this Project copy is replaced after each module. Reason: cloud chats do not share a disk. SETTLED.
- 2026-12-02 Motif art is original, drawn as parametric vectors in code; both origin accounts (Hamadani, Zain-ul-Abidin) are shown. Reason: respect for a living, GI-protected craft and no copied images. SETTLED.
- 2026-12-02 Save system: player progress lives on the device in IndexedDB through SaveRepo; one profile record plus one record per piece (scene graph JSON); versioned with step migrations; backup slot; debounced autosave plus flush on hide; JSON ledger for backup and device transfer; no accounts or server in v1. Reason: static hosting, offline play, no personal data from kids, and the ledger format allows cloud sync later. SETTLED.
- 2026-12-02 Netlify project is naqash-game (site id 81a7482e-d14b-4241-bb4d-7b8fefcb3ab4). Reason: "naqash" was taken. SETTLED.
- 2026-12-02 Playwright e2e tests are deferred to M8; until then browser smoke checks run ad hoc in chat. Reason: keep M0 small; unit tests cover the save logic. SETTLED.
- 2026-12-02 Repo is Wamikmk/naqash on GitHub, branch main. Reason: user created it; resolves the repo-name open question. SETTLED.
- 2026-12-02 (M1) StrokeNode gains optional `sym: { fold, mirror }`: symmetry is stored once as intent and expanded at render, not as copied strokes. Reason: 24 copied point lists per stroke made saves about 24x larger, and the grader's `symmetry minFold` rule can read fold directly. SPEC section 4 edited. SETTLED.
- 2026-12-02 (M1) Symmetry is a dihedral group about the surface centre: fold rotations, each optionally mirrored across the vertical axis. Plate folds 1, 4, 6, 8, 12; box lid folds 1, 2 only. Reason: a quarter turn does not map a rectangle onto itself. Defaults: plate 6-fold + mirror (instant beauty), lid mirror only. SETTLED.
- 2026-12-02 (M1) Save version 2: profile gains optional `draftId` (piece being painted, autosaved 800 ms after each edit and on tab hide). Shelf lists only ids in profile.shelf. Migration 1 to 2 is a no-op with a test. SETTLED.
- 2026-12-02 (M1) Brush pipeline: moving-average stabilizer (smoothing 0.55), min spacing 0.0025 surface heights, pen pressure or speed-based fake pressure for touch, start and end taper, Ramer-Douglas-Peucker simplify (0.0006) and rounding to 4 decimals on commit. Widths are fractions of surface height: single hair 0.004, fine 0.009, broad 0.018. Reason: steady lines for kids, small saves, resolution independent. Mode-specific smoothing is left to M7.
- 2026-12-02 (M1) Rendering uses 4 stacked canvases (base, guide, live, tip); the live stroke draws only new segments per frame; on lift the live layer is copied onto base in one drawImage. Device pixel ratio capped at 2. Reason: re-rasterising a long 24-copy stroke on lift caused a 116 ms frame; the blit cut it to 33 ms worst case. SETTLED.
- 2026-12-02 Add a light storyline, designed now in STORY.md and built after the M3 playtest. Grandpa (Ustad Ghulam Mohiuddin) locked his workshop years ago; a letter from Paris asks if anyone still paints; the player reopens it. Told only through channels the player already touches: patron letters (orders, M5), the workshop room restoring itself (M6), Grandpa's notebook as the codex (M6, M7), Grandpa's one-line remarks (M5, M7), seasons. Five city chapters follow the SPEC map; finale is finishing Grandpa's unfinished hazara plate together. No new module. Reason: gives adults purpose and kids characters at little extra cost, since orders, codex and tutorial need writing anyway; building it before the playtest would risk rework. SETTLED.
- 2026-12-02 Story suitability rules (STORY.md section 8) are binding like SPEC 3.4: no death or fear, no villain, no regional politics, both origin accounts shown, beats unlock by finished pieces only. SETTLED.
- 2026-12-02 (M2) MotifNode gains optional `sym` (symmetry stored once as intent, like strokes) and `flip` (mirrored left to right). `symmetryGroup` stays reserved and unused. Save version 3 with a no-op migration 2 to 3 and a test. SPEC section 4 edited. Reason: one node per stamp keeps saves small, moving one copy moves all copies, and detectors can expand copies on demand. SETTLED.
- 2026-12-02 (M2) Nesting: a child keeps absolute x, y plus `parentId`; it always shares its parent's sym; moving, turning or scaling the parent carries the subtree rigidly; deleting the parent deletes the subtree; cycles are refused; children draw right after their parent. A motif nests when dropped with its centre inside a motif at least 1.25x bigger (smallest such host wins); dropped onto a rotated or mirrored copy, it is re-expressed in the parent's own frame so the copy the player sees stays put. Reason: gul-andar-gul becomes a readable graph fact for the M6 detector. SETTLED.
- 2026-12-02 (M2) Motif geometry: local unit radius 1, drawn at MOTIF_R 0.1 surface heights per scale unit; scale 0.2 to 3.2; layers carry colour roles (fill, shade, tint, line, leaf, heart, blush, eye, pupil) derived from the one fill pigment; `edge` layers get the gold outline, stroked right after each layer is filled. Motif categories (flower, leaf, tree, form, bird, pattern) are in the registry for the M6 codex detectors. Ids are stored in saves: never rename one. SETTLED.
- 2026-12-02 (M2) Border band [a, b] is measured inward from the outer edge of the object in surface heights; a border tile repeats along the band centre line (a circle or a concentric rounded rectangle) walked clockwise from 12 o'clock, with a whole number of tiles. Default band width 0.062, gap 0.008, at most 3 borders. SETTLED.
- 2026-12-02 (M2) Vine stems are saved rounded but not simplified, and leaves are regrown from the saved stem by a fixed rule (spacing 0.9 x leaf length, alternate sides at 52 degrees). Reason: the leaves the player saw grow are exactly the ones that are saved, and the commit can be a blit (a 24-copy vine commit dropped from about 240 ms to 0 slow frames at 4x CPU). Cost: a long vine saves more points than a fine stroke. SETTLED.
- 2026-12-02 (M2) Motif drag draws the moving subtree from a sprite rasterised once at drag start, stamped once per symmetry copy; the vector drawing returns on drop, and if the dropped subtree draws last it is painted onto the existing base instead of a full redraw. SETTLED.
- 2026-12-02 (M2) Until M6, the Motifs tray shows all 12 motifs (profile.unlocked.motifs is not applied yet), so the M3 playtest gets the full toy. Pigment unlocks still apply. Picking a motif switches the colour to its default pigment when that pigment is unlocked. M6 filters the tray by unlocks. SETTLED.
- 2026-12-02 (M2) Stamps are placed without a gold edge; gold is a per-motif toggle now and a one-tap pass in M3. Reason: keeps M3's gold outline pass meaningful. Revisit after the playtest.
- 2026-12-02 (M2) View settings (tool, brush, stamp, symmetry) sync from Preact to PaintView with layout effects, not plain effects. Reason: a plain effect runs a frame late, so a quick tap after picking a motif or tool used the old one (found by the smoke test). SETTLED.
- 2026-12-02 (M3) The finish is its own scene after Paint: Gold, Varnish, Polish, Reveal. The piece stays the draft until Reveal puts it on the shelf (+5 coins moved there from Paint). "Back to painting" resets finish to 0. Reason: leaving half way loses nothing, and a finished piece always has a real finish. SETTLED.
- 2026-12-02 (M3) Gold pass = one tap that sets outline gold on every motif (graph data, so graders read it). Hand-drawn gold outline for the Ustad bonus is left to M5 and M7. SETTLED.
- 2026-12-02 (M3) Varnish and polish are stored only as the two numbers in piece.finish; the spread mask and rub marks are live only. The finished look (amber multiply film, gloss band, window glint, seeded glints when polish >= 0.5) is a pure function of the piece, used by shelf thumbnails, export and the 3D texture. Steps auto complete at 90 percent coverage (snap to 1); Next unlocks at 50 percent (varnish) and 40 percent (polish). No piece shape change, so no save version bump. SETTLED.
- 2026-12-02 (M3) Bauble and vase band become paintable surfaces now (the 3D reveal needs them). Bauble: a disc wrapped on both faces of a ball with an equidistant mapping. Vase band: one 2.4 wide panel repeated 3 times round a lathe vase. Until M6 the picker shows plate, box lid, bauble and vase band whatever profile.unlocked.objects says (same as the motif tray). Kalamdan stays for Hamadan. SETTLED.
- 2026-12-02 (M3) 3D look: Neutral tone mapping, RoomEnvironment reflections, MeshPhysical clear coat = varnish, clear coat roughness falls with polish. Gold and silver paint read as metal through a metalness map made from pixels close to those pigments. Visual only; no game rule reads pixels. SETTLED.
- 2026-12-02 (M3) PNG export renders from the scene graph at 1200 px object height on paper, independent of screen size. SETTLED.
- 2026-12-02 (after M3) Playtest gate deferred: no testers available now. M4 (Sakhtsazi) is built next because it belongs to the toy (SPEC: M4 can run any time after M3) and the playtest can cover it too. M5 and later (orders, progression, story code) still wait for the playtest notes. Reason: game systems are the parts a playtest is most likely to change; the toy is not. Decided by the human. SETTLED.

## Gotchas
[Append-only, dated.]
- 2026-12-02 The gh CLI token in cloud chat sessions is invalid, so an agent cannot create GitHub repos. Instead: the human creates the empty repo; the agent attaches it with add_repo (push access) and pushes.
- 2026-12-02 New Netlify projects on this account default to "Netlify team login" for all visitors, and the agent is not allowed to change visitor access. Instead: the human turns it off in the Netlify dashboard.
- 2026-12-02 Netlify name "naqash" was taken. Instead: project is naqash-game.
- 2026-12-02 The Claude GitHub App was installed for selected repos only, so a new repo could be attached for reading but pushes got 403. Instead: the human adds the repo under GitHub Settings > Applications > Claude > Configure > Repository access.
- 2026-12-02 Switching the Netlify team default visibility to Public does not change existing projects. Instead: change Visitor access on the project itself.
- 2026-12-02 Netlify MCP deploy-site returns an npx @netlify/mcp command; running it in the repo folder uploads the source and builds on Netlify, no CLI login needed.
- 2026-12-02 In the M1 chat, the session's auto permission check denied add_repo with push access and denied running npx @netlify/mcp. A public repo still clones read-only through the git proxy. Instead: the human approves these actions in the chat, or the work is carried as a patch file the human keeps.
- 2026-12-02 ResizeObserver can fire while the Paint scene is being removed (width 0), which threw a negative arc radius. Fixed: resize skips when the host is detached or under 8 px wide; arc radii are clamped.
- 2026-12-02 (M1 close) A git push to main did not trigger a Netlify build: the repo is not linked. Instead: run the deploy-site command after each push, or link the repo in the Netlify dashboard.
- 2026-12-02 (M1 close) The cloud workspace proxy blocks netlify.app and Netlify's screenshot host, and WebFetch also failed on the site. Instead: verify the deploy through the Netlify API (state ready, files changed) and have the human open the live URL.
- 2026-12-02 (M1 close) The auto permission check allowed add_repo with push access and the Netlify deploy once the human approved them in plain words in chat.
- 2026-12-02 Pixel probes in smoke tests miss 1 px lines (fast synthetic moves give thin strokes by design). Instead: probe a small neighbourhood.
- 2026-12-02 (M2) The repo was already cloned in the workspace but pushes got 403 until add_repo (push) attached it to the session. Instead: call add_repo with push access before the first push even if the clone exists.
- 2026-12-02 (M2) Smoke tests that read the draft from IndexedDB must wait for the 800 ms autosave; a 1.1 s wait was flaky, 1.6 s is reliable.
- 2026-12-02 (M2) Timing canvas calls with performance.now() misses most of the cost: Chrome rasterises 2D canvas work later. Benchmarks must force a flush (getImageData of one pixel) or measure frame intervals.
- 2026-12-02 (M2) Vitest writes new snapshot files on a local run; CI fails on a missing snapshot. Run `npx vitest run -u` only after checking a motif change in the gallery, and commit the updated .snap file.
- 2026-12-02 (M2) Headless Chrome rasterises in software, so CPU-throttled frame numbers for heavy fills are far worse than a GPU phone. Treat them as a lower bound; only a real phone settles the 60 fps budget.
- 2026-12-02 (M3) Headless Chrome needs --use-angle=swiftshader --enable-unsafe-swiftshader for the Three.js turntable to render in smoke tests.
- 2026-12-02 (M3) Smoke tests that place two motifs in a row must tap twice for the second: the first tap on empty space only deselects (M2 rule).
- 2026-12-02 (M3) A DataTexture does not follow a CanvasTexture's flipY; the metalness map rows are written bottom up by hand to line up with the painted texture.

## Open questions
- Final game title: Naqash or Gul-Andar-Gul or other.
- Who reviews motif authenticity and the story's names and terms (a Kashmiri artisan or viewer) and when. The motif gallery (#gallery) is now ready to show them; story review before M5 ships.
- Motif transliterations: only chinar, gulab, lala, badam, sarav, zambuk and bulbul carry local names; iris, apple blossom, kingfisher, vine and arabesque stay English until the reviewer gives the right Kashmiri or Persian names.
- Story: Grandpa and Haleema as illustrated portraits, or only hands, objects and handwriting (decide in M6). Player name on the ending card: typed name or "Shagird" option.
- Who are the M3 playtesters (one kid about 10, one adult). Gate is open now.
- Should the Ustad mode get a hand-drawn gold outline in the Finish scene (bonus in grading)? Decide in M5 or M7.
- Should varnish and polish be skippable after the first few pieces (like Sakhtsazi after mastery)? Decide after the playtest.
- Should the deploy for each module go to a Netlify draft (preview URL) first, with production only after the human checks it? Needs a way to run a draft deploy from chat (the deploy-site command always published to production in M0, M1 and M2).
- If a real phone stutters when dragging 24-copy motifs or on undo with many motifs: cache static layers (body and borders) on their own canvas, or rasterise motifs as sprites on the base too. Decide after the phone check.

## Constraints
- Static hosting only (Netlify free tier); no backend, no tracking, no accounts in v1.
- Performance: 60 fps painting on a mid-range Android phone; initial JS under 250 KB gzipped excluding Three.js.
- Kid-safe engagement rules in SPEC.md section 3.4 and story rules in STORY.md section 8 are binding.
- Original art and CC0 or original audio only.

## Run commands
npm ci
npm test
npm run build
npm run dev
Debug gallery: npm run dev, then open http://localhost:5173/#gallery

## Architecture
Stack: Vite 8 + TypeScript 7 + Preact 11 + idb-keyval + Vitest 5 + Canvas 2D + Three.js 0.187 (lazy chunk, showcase only), Netlify static | Files: src/main.tsx: entry; src/app/runtime.ts: store, repo, autosave, boot (#gallery starts in the gallery); src/app/store.ts: observable store, scenes workshop, paint, finish, showcase, shelf, gallery; src/app/scenes/Workshop.tsx (continue or start a piece, mode, backup, gallery link), Paint.tsx (object and base picker, then editor: tabs Brush [fine or vine, colour, size, symmetry], Motifs [tray, selected-motif actions, colour, symmetry], Border [add, recolour, remove], Base coat; undo/redo, clear, finish, two-tap discard), Finish.tsx (Gold, Varnish, Polish, Reveal steps), Showcase.tsx (ShowcaseView: turntable, Save picture, Share; Showcase scene for shelf pieces), Shelf.tsx (finished-look thumbnails, tap to showcase, Thumb component), Gallery.tsx (every motif, border, sample compositions); src/engine/surfaces.ts: plate, box lid, bauble, vase band; physical coords, paint area; symmetry.ts: dihedral matrices, point and canvas transforms, guides; brush.ts: stabilizer, pressure, taper, simplify; graph.ts: pure Doc ops, nesting-aware drawOrder, replaceNode; motifOps.ts: place, moveTree, transformTree, removeTree, setParent, settleNesting, placeInside, hitTest, imageOf; band.ts: border band paths, tile placement, nextBand; vine.ts: VineGrower leaf placement; history.ts: 50-step undo; render.ts: scene graph to canvas; finish.ts: gold pass ops, CoverageGrid, varnish film, gloss, glints, renderFinished; finishView.ts: finish canvases, varnish spreading, mohra rubbing, sparkles, gold sweep; src/showcase/turntable.ts: Three.js models and turntable (lazy); src/showcase/exportPng.ts: PNG export and share; paintView.ts: layered canvases, pointer input, tools fine/vine/stamp/none, drag sprite, selection overlay; src/motifs/geom.ts: command-list shapes, Path2D cache; colors.ts: colour roles; flowers.ts, leaves.ts, birds.ts, patterns.ts: motif generators; borders.ts: border tiles; registry.ts: MOTIFS with names, meanings, categories; draw.ts: motif, border, vine leaf and sprite drawing; src/content/pigments.ts: 9 pigments; src/game/types.ts: Piece and scene graph types; src/save/schema.ts: Profile v3, migrations; src/save/repo.ts: SaveRepo; src/save/autosave.ts; tests/unit/*.test.ts (+ __snapshots__, fakeCtx.ts) | Flow: Workshop -> Paint picker creates draft piece (profile.draftId) -> PaintView commits a StrokeNode or a Doc op (stamp tool) -> History push -> PaintView.setPiece (fast paths: appended stroke, appended motif, dropped subtree on top) -> draft autosave -> Finish piece goes to the Finish scene -> gold (graph), varnish and polish (piece.finish) -> Reveal saves piece, adds to shelf, clears draftId, +5 coins, shows the turntable
