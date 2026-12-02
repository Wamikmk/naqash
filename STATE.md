# Naqash STATE

Updated: 2026-12-02 07:50 UTC | Commit: dd10626 (M2) | Source: /state refresh in Paper Mache Game Project chat (M2 close)

## Mission
Naqash is a browser game (static site, phone and desktop) about Kashmiri papier-mache. Players restore a Srinagar workshop: they make objects from waste paper (Sakhtsazi), paint them in real Kashmiri motifs (Naqashi), varnish and polish them, and fill orders from patrons along the old routes from Hamadan to Paris. Built for kids about 8 to 12 and for adults in the same game, via Shagird and Ustad modes. Full design: SPEC.md. Story design: STORY.md.
Out of scope: painting on 3D meshes, accounts or cloud saves, multiplayer, monetisation, selling real items, AI image generation in game.

## Current status
M2 is done (real phone checks pending, see below).
- Code: https://github.com/Wamikmk/naqash, branch main, commit dd10626 "M2: motif library and tools". GitHub Actions CI passed (run 46835528360).
- Deployed to production: https://naqash-game.netlify.app, Netlify deploy 6b0fcd1eb5781e7cd56fdba5, state ready, published 2026-12-02 07:47 UTC, built by Netlify from the repo source. Debug gallery: https://naqash-game.netlify.app/#gallery (also a link at the bottom of the workshop screen).
- Live page not opened from chat (the cloud proxy blocks netlify.app). The same commit was verified locally before deploy.
- What M2 added:
  - 12 motifs (chinar, rose, iris, tulip, apple blossom, badam, sarav, zambuk, vine, bulbul, kingfisher, arabesque) and 3 borders (leaf chain, dot and petal, scroll), all original parametric vectors in src/motifs. One fill pigment per motif; shade, tint, line, leaf and heart colours are derived from it.
  - Paint tabs: Brush (Fine or Vine), Motifs, Border, Base coat.
  - Motifs tab (stamp tool): tap to place (uses the current symmetry), drag to move, drag the gold handle to turn and resize, drop a smaller motif onto a bigger one to nest it, "Put X inside", "Take out", Flip, Gold edge, Delete (with nested children), colour swatches recolour the selected motif. Delete/Backspace and Escape on desktop. First tap on empty space only deselects.
  - Border tab: up to 3 borders stacked inward from the rim; recolour or remove each.
  - Vine brush: leaves sprout on alternate sides as the stem is drawn; leaves are regrown from the saved stem, never stored.
- Verified on commit dd10626 contents (local, in the M2 chat):
  - `npm test`: 140 tests pass (64 from M0 and M1 plus 76 new: SVG-path snapshot of every motif and border, motif bounds, border tile seams, band path geometry, vine growth incremental = batch, motif render call counts per symmetry copy, gold edge, flip, move/turn/scale with children, nesting incl. dropping onto a rotated copy, cycle refusal, cascade delete, hit test across copies, save v2 to v3 migration).
  - `npm run build`: passes; JS 29.3 KB gzipped (budget 250 KB).
  - Browser smoke test (headless Chrome against vite preview, scripts not in repo): 15 checks pass 3 runs in a row, no page errors. Covers stamp with 6-fold + mirror, drag move, handle scale and turn, deselect tap, drag-drop nesting (parentId and shared sym), parent move carries child, undo, gold edge and flip, delete with child and undo, 3 borders stacked and the 4th refused, vine stroke saved, reload restores the identical scene graph, finish to shelf.
  - Gallery screenshot reviewed by eye: all 12 motifs and 3 borders read clearly on plate and box lid.
  - Performance proxy (phone viewport 390x844, dpr 2, headless Chrome with software raster): unthrottled, dragging a 24-copy motif p95 frame 16.7 ms (1 of 446 frames over 25 ms), vine drawing 0 frames over 25 ms, undo full redraw of a piece with 3 borders and 2 24-copy motifs 20 to 36 ms. With CPU slowed 4x: vine drawing still 0 slow frames (commit is a blit), but motif drag p95 67 ms and full redraws 73 to 160 ms. Drag JS work is only 1 ms p50; the cost is rasterising, which headless Chrome does in software. A real phone uses a GPU canvas, so this is pessimistic, but it is UNVERIFIED.
  - 60 fps on a REAL phone: UNKNOWN for both M1 painting and M2 motif dragging.
- Netlify repo link: NOT active. Every module must deploy manually with the deploy-site command until the repo is linked.

Module tracker (update on every module close):
| ID | Module | Status |
|---|---|---|
| M0 | Foundation and deploy | done 2026-12-02 |
| M1 | Paint engine core | done 2026-12-02 (real phone 60 fps check pending) |
| M2 | Motif library and tools | done 2026-12-02 (real phone drag check and motif review pending) |
| M3 | Finish and reveal + playtest gate | not started |
| M4 | Sakhtsazi | not started |
| M5 | Orders and Ustad's Eye | not started |
| M6 | Progression | not started |
| M7 | Modes, onboarding, learning | not started |
| M8 | Juice, audio, mobile | not started |
| M9 | Daily and restore puzzles | not started |
| M10 | Launch | not started |

## Next step
1. Human: on a mid-range Android phone open https://naqash-game.netlify.app. (a) Brush: paint with 12-fold + mirror and the broad brush. (b) Motifs: set 12-fold + mirror, place a rose, drag it around and turn it with the gold handle. Note any stutter in Gotchas or a fresh chat.
2. Human: open https://naqash-game.netlify.app/#gallery and look at every motif and border. Note any that look wrong or not Kashmiri. Share the gallery with the Kashmiri reviewer if one is found (Open questions).
3. Optional, human: link the repo in Netlify (project naqash-game > Project configuration > Build and deploy > Link repository > Wamikmk/naqash, branch main) so pushes deploy by themselves.
4. Open a fresh chat in this Project and send: "Read STATE.md and SPEC.md, build module M3." That chat attaches Wamikmk/naqash with push access (approve it when asked), builds M3 per SPEC.md section 5 (gold outline pass, varnish, mohra polish, 3D turntable, PNG export), and asks before commit, push and deploy. M3 ends with the playtest gate: one kid and one adult, 10 minutes each, notes logged here before any later module.
5. Story: STORY.md is design only. No story code before the M3 playtest.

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

## Open questions
- Final game title: Naqash or Gul-Andar-Gul or other.
- Who reviews motif authenticity and the story's names and terms (a Kashmiri artisan or viewer) and when. The motif gallery (#gallery) is now ready to show them; story review before M5 ships.
- Motif transliterations: only chinar, gulab, lala, badam, sarav, zambuk and bulbul carry local names; iris, apple blossom, kingfisher, vine and arabesque stay English until the reviewer gives the right Kashmiri or Persian names.
- Story: Grandpa and Haleema as illustrated portraits, or only hands, objects and handwriting (decide in M6). Player name on the ending card: typed name or "Shagird" option.
- Who are the M3 playtesters (one kid about 10, one adult).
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
Stack: Vite 8 + TypeScript 7 + Preact 11 + idb-keyval + Vitest 5 + Canvas 2D (Three.js lazy from M3), Netlify static | Files: src/main.tsx: entry; src/app/runtime.ts: store, repo, autosave, boot (#gallery starts in the gallery); src/app/store.ts: observable store, scenes workshop, paint, shelf, gallery; src/app/scenes/Workshop.tsx (continue or start a piece, mode, backup, gallery link), Paint.tsx (object and base picker, then editor: tabs Brush [fine or vine, colour, size, symmetry], Motifs [tray, selected-motif actions, colour, symmetry], Border [add, recolour, remove], Base coat; undo/redo, clear, finish, two-tap discard), Shelf.tsx (graph-rendered thumbnails, Thumb component), Gallery.tsx (every motif, border, sample compositions); src/engine/surfaces.ts: plate and box lid, physical coords, paint area; symmetry.ts: dihedral matrices, point and canvas transforms, guides; brush.ts: stabilizer, pressure, taper, simplify; graph.ts: pure Doc ops, nesting-aware drawOrder, replaceNode; motifOps.ts: place, moveTree, transformTree, removeTree, setParent, settleNesting, placeInside, hitTest, imageOf; band.ts: border band paths, tile placement, nextBand; vine.ts: VineGrower leaf placement; history.ts: 50-step undo; render.ts: scene graph to canvas; paintView.ts: layered canvases, pointer input, tools fine/vine/stamp/none, drag sprite, selection overlay; src/motifs/geom.ts: command-list shapes, Path2D cache; colors.ts: colour roles; flowers.ts, leaves.ts, birds.ts, patterns.ts: motif generators; borders.ts: border tiles; registry.ts: MOTIFS with names, meanings, categories; draw.ts: motif, border, vine leaf and sprite drawing; src/content/pigments.ts: 9 pigments; src/game/types.ts: Piece and scene graph types; src/save/schema.ts: Profile v3, migrations; src/save/repo.ts: SaveRepo; src/save/autosave.ts; tests/unit/*.test.ts (+ __snapshots__, fakeCtx.ts) | Flow: Workshop -> Paint picker creates draft piece (profile.draftId) -> PaintView commits a StrokeNode or a Doc op (stamp tool) -> History push -> PaintView.setPiece (fast paths: appended stroke, appended motif, dropped subtree on top) -> draft autosave -> Finish saves piece, adds to shelf, clears draftId
