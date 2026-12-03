# b105 lead track (batch 105, 2026-12-03)

Lead branch `batch105-lead` in `../wt105-lead`, cut from a7a09c06f (0.133.0). Released as 0.134.0. Does not claim full parity.

## Merges
mpobjects105, horse105, abilities105, mpperf105, credit105, spcopy105, console105, mobrec105, tiles105, entnbt105, all `--no-ff`. One conflict: `src/region-import.js` cart Items (tiles105 kept any Count byte; entnbt105 also floors Damage, drops id 0 and lets a later slot entry win, from executed rows). Resolved to entnbt105's version with both comments; tiles105, entnbt105, region-import and tiles104 tests 33/33 after the merge. Rules: `../artifacts/b105-lead/track-rules.md` (batch 104 rules plus the batch 104 changes tracks may meet, one commit per scope item, no MCP claim calls in tracks). Scopes: `../artifacts/b105-lead/scopes.md`.

## Verification
One full `npm test` on the merged tree: 11378/11380. Both failures were old tests that encoded the load cut tiles105 removed (executed `yx.b` keeps the raw Count): `books.test.js` expected a loaded written book of 40 to read 16 and a writable book of 3 to read 1; `doors-panes.test.js` expected a loaded door stack of 2 to be empty after one placement. Both now expect the raw Count (the 16 and 1 maximums stay pinned by the item table test against `book-reference.json`); rerun 21/21. `npm run build` ok, bridge tests ok. Logs in `../artifacts/b105-lead/`. No browser checks.

## Review notes
- `main.js` hunks are code-read only: abilities105 (S01/S07 record fields, respawn game type, `mayHit` through `allowsEdit` then `adventureExempt`, void fog `isCreativeMode`), credit105 (`sleeping` in the entity tick state, dispenser equip and the client pickup box), spcopy105 (`saveTntPlacer` / `loadTntPlacer(t, !realLoad)`). `node --check` ok.
- `server/server.js` hunks are code-read only: mpobjects105 sends `mobsAndCritMessages(player)` (the client queues `mobs` messages in order), console105 sends S1F while dead.
- `Effects.clear()` callers are only the native clearActivePotions paths (command host, server clearEffects, milk).
- mobrec105's snow layer change in `defaultClassify` was checked against javap: `ann` has no `b(ahl,III)Z` override and Material.snow is a MaterialLogic.
- `MC_MOVECHECK105` stays off by default: the client sends no position, so the checks only test the server against itself.
- Old tests edited by tracks: `mphealth-b60` (2 assertions, dead player experience and respawn S1E), `survival.test.js` and `tiles104-b104` (raw counts), 11 mpperf mode regexes. `summon87-b87` was not edited; spcopy105 moved the placer load before `entityBaseRestore(t)` so its source check still passes.
- New references: mobrec105 snow golem, cave spider and ghast 1.7 MB, entnbt105 556 KB, tiles105 257 KB.

## Open
"Still open from batch 105" in `public/research/remaining-gaps.md`.
