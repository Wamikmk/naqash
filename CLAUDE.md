# Naqash: agent guide

Read STATE.md first (progress, decisions, next step), then the module section of SPEC.md (design contract).

## Rules
- Build only the module named in STATE.md Next step. Scope changes go to STATE.md Open questions first.
- A painting is a scene graph (src/game/types.ts). Grading, codex, undo and saves read nodes, never pixels.
- All persistence goes through SaveRepo (src/save/repo.ts). Never call IndexedDB or localStorage directly.
- Any change to Profile or Piece shape: bump SAVE_VERSION in src/save/schema.ts and add a migration plus a test. Never edit a shipped migration.
- Original motif art only (parametric vectors in code). No copied images.
- Kid-safe engagement rules in SPEC.md 3.4 are binding.
- Never commit or push without the human asking.
- A module closes only when `npm test` and `npm run build` pass, the preview is deployed, and STATE.md is refreshed.

## Commands
- `npm ci` install
- `npm run dev` local dev server
- `npm test` unit tests (Vitest)
- `npm run build` typecheck and production build to dist/
