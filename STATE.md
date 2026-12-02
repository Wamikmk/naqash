# Naqash STATE

Updated: 2026-12-02 02:39 UTC | Commit: UNKNOWN (verify: not pushed yet; after push run git log -1 --oneline) | Source: /state refresh in Paper Mache Game Project chat (M0 build)

## Mission
Naqash is a browser game (static site, phone and desktop) about Kashmiri papier-mache. Players restore a Srinagar workshop: they make objects from waste paper (Sakhtsazi), paint them in real Kashmiri motifs (Naqashi), varnish and polish them, and fill orders from patrons along the old routes from Hamadan to Paris. Built for kids about 8 to 12 and for adults in the same game, via Shagird and Ustad modes. Full design: SPEC.md.
Out of scope: painting on 3D meshes, accounts or cloud saves, multiplayer, monetisation, selling real items, AI image generation in game.

## Current status
M0 code is built and deployed, but not yet in GitHub. It lives only in the workspace of the 2026-12-02 "Paper Mache Game" chat until pushed.
- Verified: `npm test` 17 tests pass; `npm run build` passes (JS 9.7 KB gzipped); browser smoke test: finish a piece, reload, coins, mode and shelf all restored, no page errors.
- Live at https://naqash-game.netlify.app (Netlify project naqash-game, site id 81a7482e-d14b-4241-bb4d-7b8fefcb3ab4), but visitors hit a Netlify team-login wall until a human turns it off.
- Save system done (SPEC.md 4.1): IndexedDB via SaveRepo, versioned migrations, backup slot, debounced autosave plus flush on hide, JSON backup download and restore, storage persistence request.
- Scenes: Workshop (mode switch, backup), Paint (stub: base colour only), Shelf (lists saved pieces).
- Not done for M0: GitHub repo and push; CI has never run on GitHub; Netlify not linked to the repo (deploys are manual uploads).

Module tracker (update on every module close):
| ID | Module | Status |
|---|---|---|
| M0 | Foundation and deploy | code done and deployed; waiting on repo push and public access |
| M1 | Paint engine core | not started |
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
1. Human: on GitHub, create an empty repo Wamikmk/naqash (no README, no license), then reply in the 2026-12-02 chat so it commits and pushes the M0 code. If that chat is gone, rebuild M0 from SPEC.md sections 4, 4.1 and 5.
2. Human: Netlify dashboard > naqash-game > Project configuration > Access & security > Visitor access: turn off Netlify team login so anyone can play.
3. Human: Netlify dashboard > naqash-game > Project configuration > Build & deploy > Link repository > Wamikmk/naqash, so every push to main deploys.
4. Then open a fresh chat in this Project: "Read STATE.md and SPEC.md, build module M1."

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

## Gotchas
[Append-only, dated.]
- 2026-12-02 The gh CLI token in cloud chat sessions is invalid, so an agent cannot create GitHub repos. Instead: the human creates the empty repo; the agent attaches it with add_repo (push access) and pushes.
- 2026-12-02 New Netlify projects on this account default to "Netlify team login" for all visitors, and the agent is not allowed to change visitor access. Instead: the human turns it off in the Netlify dashboard.
- 2026-12-02 Netlify name "naqash" was taken. Instead: project is naqash-game.
- 2026-12-02 Netlify MCP deploy-site returns an npx @netlify/mcp command; running it in the repo folder uploads the source and builds on Netlify, no CLI login needed.

## Open questions
- Repo owner and name: Wamikmk/naqash assumed. Confirm when creating it.
- Final game title: Naqash or Gul-Andar-Gul or other.
- Who reviews motif authenticity (a Kashmiri artisan or viewer) and when (suggested end of M2).
- Who are the M3 playtesters (one kid about 10, one adult).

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
Stack: Vite 8 + TypeScript 7 + Preact 11 + idb-keyval + Vitest 5 (Canvas 2D from M1, Three.js lazy from M3), Netlify static | Files: src/main.tsx: entry; src/app/runtime.ts: store, repo, autosave, boot; src/app/store.ts: observable store; src/app/scenes/*.tsx: Workshop, Paint (stub), Shelf; src/game/types.ts: Piece and scene graph types; src/save/schema.ts: Profile, SAVE_VERSION, migrate; src/save/repo.ts: SaveRepo, KV drivers, ledger, persistence; src/save/autosave.ts: debounced autosave; tests/unit/*.test.ts; netlify.toml; .github/workflows/ci.yml; CLAUDE.md: agent rules | Flow: boot loads profile (or backup or new) -> scenes update profile via updateProfile -> autosave writes IndexedDB; pieces saved via repo.savePiece
