# Naqash: plan for the remaining modules

Written 2026-12-05. Wamik asked to plan the remaining modules and build them step by step, pushing as each one lands. SPEC.md is the contract; this file is the order of work and the design choices the SPEC leaves open. STATE.md tracks what is done.

How each slice ships: own branch, `npm test` + `npm run build` pass, new logic gets unit tests, the branch preview is checked in a browser, merge to main, the live game is checked, STATE.md is updated.

Hard limits: free static Cloudflare Worker only (no KV, D1, R2 or paid features). No new npm dependencies (the PWA is hand-written instead of vite-plugin-pwa). Kid-safe rules (SPEC 3.4) and story rules (STORY.md 8) bind every slice.

## Slice 1. M5 close: dropped for now
- The `#orders` dark launch stays. Wamik's settled decision (STATE.md, 2026-12-02) is that the M3 playtest meets the toy as it was, and he parked fix 3 (letters for everyone) until then.
- So every system built after M5 (unlocks, map, notebook room, tips, fact cards, sounds, daily letter, restore puzzles) sits behind the same `#orders` preview. Open the game once with `#orders` to see it all; `#orders-off` hides it again.
- Exceptions that are live for everyone, because they only make the toy safer or calmer: the Shagird break nudge, honouring the device's reduced-motion setting, the notebook button (its pages already appear on the reveal card), and the offline app and credits page (M10).
- Turning the preview on for everyone is one line in `ordersOn()` in src/app/runtime.ts, after the playtest.

## Slice 2. M6a: Silk Road map, unlocks, coin economy
- `src/content/cities.ts`: 5 cities in route order with their chapter name, the unlock each gives, and what opens them.
- Opening a city = "writing to the family in the old order book": needs standing (reputation) in the previous city and costs postage in coins. This gives coins their first use. Never timed, never lost.
- Unlocks (fix 4): motifs, pigments and objects come from two sources:
  - Srinagar ladder: every finished piece (letter or free) unlocks the next few things, so a free-play player still grows the toolbox.
  - Each new city gives its chapter's unlock (Hamadan: kalamdan and almond; Samarkand: arabesque and bauble; Yarkand: ultramarine, iris and kingfisher; Paris: silver).
- The motif tray, swatches and mould picker show only what is unlocked; locked items show as a count ("4 more on the road"), not as greyed buttons that tease.
- Save v5: rosePink joins the starting pigments (the rose, a starting motif, needs it). Players who already have pieces keep every motif and object they could use before (the tray showed all 12), so an update never takes a tool away.
- Map scene: the five cities on a simple drawn route, standing per city, letters waiting, and the open button.

## Slice 3. M6b: Grandpa's notebook (codex) and the workshop room
- Notebook scene over the composition detectors: found pages show name, meaning and Grandpa's line; missing pages show a silhouette and a hint.
- Discovery is checked at the reveal; a new page shows on the reveal card and is saved in profile.codex.
- The workshop room restores itself: a drawn room whose state follows progress (shutters, stove, sign, window light, open door).

## Slice 4. M7: modes, first-session tutorial, fact cards
- Shagird vs Ustad differences the SPEC lists that are not built yet: Shagird gets a ready body automatically after the first Sakhtsazi; Ustad keeps it full and optional.
- First-session tutorial voiced by Grandpa: one line at a time at the moments he "cannot stay quiet" (base coat, first stamp, symmetry, border, finish). Stored as profile.flags, skippable, never repeats.
- 20 fact cards, each with a source from SPEC section 9. Shown in the notebook ("More" fold) and one after each reveal.
- Codex entries carry meaning and history.
- Shagird break nudge after 30 minutes of play (SPEC 3.4).

## Slice 5. M8: sound, haptics, settings, mobile
- Settings panel: sound on or off, haptics on or off, reduced motion (follows the device setting by default) (fix 6).
- Sounds made in code with the Web Audio API (paper tear, wet pulp, brush whisper, plucked string on reveal). No sound files, so nothing to license.
- Haptics with navigator.vibrate where the device has it.
- Touch: two-finger pinch and turn on a selected motif.
- Performance: the budget check needs a real phone; anything found goes to STATE.

## Slice 6. M9: daily commission, restore puzzles, share card
- Daily commission: one small letter a day from a passer-by at the window, seeded by the date. A gift, not a debt: missing a day changes nothing, no streaks.
- 5 restore puzzles ("Grandpa's lost works"): a faded old piece; the player places the motifs back where they were; scored by how close the graph is.
- Share card: a picture of the finished piece with its name and stars, made from the scene graph.

## Slice 7. M10: launch
- PWA: web manifest, icons drawn in code, a small hand-written service worker for offline play, and an "Add to Home Screen" prompt for iPhone (Safari clears saves after 7 days otherwise).
- Credits page: real artisans and sources (SPEC section 9), the GI mark, and a note that Grandpa and the patrons are fictional.
- Bug bash on the live build.
- Not done by an agent: the 3 outside playtests and the M3 kid and adult playtest.

## Open choices made in this plan (Wamik can change them)
- City opening costs postage in coins plus standing in the previous city.
- Srinagar ladder unlocks by finished pieces of any kind.
- Existing players keep every tool they had.
