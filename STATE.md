# Naqash STATE

Updated: 2026-12-02 06:55 UTC | Commit: ca647b0 (M1) | Source: /state refresh in Paper Mache Game Project chat (M1 close)

## Mission
Naqash is a browser game (static site, phone and desktop) about Kashmiri papier-mache. Players restore a Srinagar workshop: they make objects from waste paper (Sakhtsazi), paint them in real Kashmiri motifs (Naqashi), varnish and polish them, and fill orders from patrons along the old routes from Hamadan to Paris. Built for kids about 8 to 12 and for adults in the same game, via Shagird and Ustad modes. Full design: SPEC.md.
Out of scope: painting on 3D meshes, accounts or cloud saves, multiplayer, monetisation, selling real items, AI image generation in game.

## Current status
M1 is done (one check left on a real phone, see below).
- Code: https://github.com/Wamikmk/naqash, branch main, commit ca647b0 "M1: paint engine core". GitHub Actions CI passed (run 46827697101).
- Deployed to production: https://naqash-game.netlify.app, Netlify deploy 6b0fbfc0e80862a8646bbba9, state ready, published 2026-12-02 06:50 UTC, built by Netlify from the repo source (3 files changed: index.html, JS, CSS).
- Live page not opened from chat: the cloud workspace cannot reach netlify.app (proxy blocks it). The same commit was verified locally before deploy.
- Verified on commit ca647b0 contents (local, in the M1 chat):
  - `npm test`: 64 tests pass (17 from M0 plus 47 new: symmetry group maths, canvas transform equals point maths, graph ops purity, 50-step history, brush smoothing, taper, simplify, render via a fake canvas, save v1 to v2 migration).
  - `npm run build`: passes; JS 16.0 KB gzipped (budget 250 KB).
  - Browser smoke test (headless Chrome against vite preview, scripts not in repo): 20 checks pass, no page errors. Covers 6-fold + mirror copies painted, undo and redo, Ctrl+Z on a base coat change, draft restored after reload, finish to shelf with a rendered thumbnail, box lid 2-fold + mirror, box lid offers no 4-fold, two-tap discard.
  - Performance proxy: phone viewport with touch input, Chrome CPU slowed 4x, worst case 12-fold + mirror (24 copies), broad brush, a 600-sample spiral stroke. Live draw cost per frame p95 1.1 ms; frame interval p95 16.8 ms; 2 of 1278 frames over 25 ms (worst 33 ms). Undo full redraw with 30 strokes x 24 copies: p95 25 ms (one-off, on a tap).
  - 60 fps on a REAL phone: UNKNOWN (verify: open https://naqash-game.netlify.app on a mid-range Android, paint with 12-fold + mirror and the broad brush, watch for stutter).
- Netlify repo link: NOT active. The push of ca647b0 did not start a Netlify build; production was deployed by the manual upload command. Every module must deploy manually until the repo is linked.

Module tracker (update on every module close):
| ID | Module | Status |
|---|---|---|
| M0 | Foundation and deploy | done 2026-12-02 |
| M1 | Paint engine core | done 2026-12-02 (real phone 60 fps check pending) |
| M2 | Motif library and tools | not started |
| M3 | Finish and reveal + playtest gate | not started |
| M4 | Sakhtsazi | not started |
| M5 | Orders and Ustad's Eye | not started |
| M6 | Progression | not started |
| M7 | Modes, onboarding, learning | not started |
| M8 | Juice, audio, mobile | not started |
| M9 | Daily and restore puzzles | not started |
| M10 | Launch | not started |

## Next step
1. Human: open https://naqash-game.netlify.app on a mid-range Android phone and paint with 12-fold + mirror. Note any stutter in STATE.md (Gotchas) or a fresh chat.
2. Optional, human: link the repo in Netlify (project naqash-game > Project configuration > Build and deploy > Link repository > Wamikmk/naqash, branch main) so pushes deploy by themselves.
3. Open a fresh chat in this Project and send: "Read STATE.md and SPEC.md, build module M2." That chat attaches Wamikmk/naqash with push access (approve it when asked), builds M2 per SPEC.md section 5, and asks before commit, push and deploy.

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
- 2026-12-02 (M1) Motif and border nodes render as simple placeholders (dot, ring) until M2. Reason: any scene graph must render now; real generators are M2 scope.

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

## Open questions
- Final game title: Naqash or Gul-Andar-Gul or other.
- Who reviews motif authenticity (a Kashmiri artisan or viewer) and when (suggested end of M2).
- Who are the M3 playtesters (one kid about 10, one adult).
- Should the deploy for each module go to a Netlify draft (preview URL) first, with production only after the human checks it? Needs a way to run a draft deploy from chat (the deploy-site command always published to production in M0 and M1).

## Constraints
- Static hosting only (Netlify free tier); no backend, no tracking, no accounts in v1.
- Performance: 60 fps painting on a mid-range Android phone; initial JS under 250 KB gzipped excluding Three.js.
- Kid-safe engagement rules in SPEC.md section 3.4 are binding.
- Original art and CC0 or original audio only.

## Run commands
npm ci
npm test
npm run build
npm run dev

## Architecture
Stack: Vite 8 + TypeScript 7 + Preact 11 + idb-keyval + Vitest 5 + Canvas 2D (Three.js lazy from M3), Netlify static | Files: src/main.tsx: entry; src/app/runtime.ts: store, repo, autosave, boot; src/app/store.ts: observable store; src/app/scenes/Workshop.tsx (continue or start a piece, mode, backup), Paint.tsx (object and base picker, then editor: brush, base coat tab, sizes, symmetry chips, guides, undo/redo, clear, finish, two-tap discard), Shelf.tsx (graph-rendered thumbnails); src/engine/surfaces.ts: plate and box lid, physical coords, paint area; symmetry.ts: dihedral matrices, point and canvas transforms, guides; brush.ts: stabilizer, pressure, taper, simplify; graph.ts: pure Doc ops; history.ts: 50-step undo; render.ts: scene graph to canvas; paintView.ts: layered canvases and pointer input; src/content/pigments.ts: 9 pigments; src/game/types.ts: Piece and scene graph types; src/save/schema.ts: Profile v2, migrations; src/save/repo.ts: SaveRepo; src/save/autosave.ts; tests/unit/*.test.ts | Flow: Workshop -> Paint picker creates draft piece (profile.draftId) -> PaintView commits StrokeNode -> graph op -> History push -> PaintView.setPiece (blit fast path) -> draft autosave -> Finish saves piece, adds to shelf, clears draftId
