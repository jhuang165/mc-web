# Batch 107 mpperf107: closure contexts on the per-mob path, isOnLadder literal, section-check list and key (MC_MPPERF107)

## Summary
- New `src/mpperf107-fast.js`, `MC_MPPERF107=on|off|verify` (default on, `typeof process` guard). Off runs the b106 text. Imports nothing. Exports `ONE107` (a reused one-entity list) and `chunkKey107`.
- Finding (Executed, microbench): `moveWith` allocated about 524 B per call. Most of what the b103/b106 notes called boxing was not stores: a function that contains arrow functions or object-literal getters makes V8 build a context on every entry, taken branch or not. `EntityWorld.moveHooks` (the closures sit in its reference branch) cost 64 B per call, `moveSteps` and `lootPickupOne` the same way. The mob number fields are deliberately "any value" fields (mpperf88), so the double stores in `moveEntityBody` / `moveEntityWithHeading` (x, y, z, vx, vy, vz, fallDistance) still allocate 16 B each; that stays.
- `src/entities.js` (shared): `moveHooks` and `moveSteps` are closure-free dispatchers in on mode; the old bodies are `moveHooksRef` and `moveStepsRef` (off, or MC_MPPERF81=off). `lootPickupOne` does the guard (items lying, mobGriefing, canPickUpLoot, health) without a context and calls the unchanged body `lootPickupOneRef`. tickMobs' `sections()` passes `ONE107` instead of a `[prevEntity]` literal. One import line.
- `src/ladders.js`: `isOnLadder` and `countsVertical` compared `[LADDER, 72].includes(id)` (a literal array per call, twice per `moveEntityWithHeading`, and in player physics). Now two comparisons; verify asks the array form.
- `src/saved-order.js` (not otherwise shared): `trackSections` reuses the `"cx,cz"` key string while consecutive entities share a chunk (`chunkKey107`).
- `tools/bench-alloc81.mjs` prints `mode107`; the mode regexes of the b86..b101 tests allow `mode107=` (11 test files, regex only).
- `moveEntityBody` itself: no allocation left that is not an entity field store or a returned box (a zero-move call allocates 78 B: three position stores plus argument boxes of the non-inlined helpers). Not changed. No `server.js`, `simulation.js` or `ai.js` change.

## Evidence
- Executed (hashes, `--state`, 150 ticks, equal for off, on, verify): travel `d532edb06f927a64,05ad2545e15501f4,791ac8954662a08b`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `13aadae4ef24ba45,d72875b371388f77,5f183e1286291619`.
- Executed (heap profile, travel, 2 runs x 150 ticks, last run sampled, self MB / share): total 175.8 -> 166.2 MB. `moveWith` 4.40 (2.50%) -> 1.3 to 2.4 (0.75 to 1.4%, two runs); `moveHooks` 2.42 (1.38%) -> gone; `isOnLadder` 1.72 (0.98%) -> gone; `sections` 2.56 (1.5%) -> 0.37 (0.22%); `lootPickupOne` 2.77 (1.6%) -> 0.89 (0.54%). Unchanged within noise: `moveEntityBody` 4.5 / 4.2 / 4.3 MB (2.5%), `tickMobs` 3.1 (1.85%), `updateAITasks` 3.1, `explosionBlocksWith` 2.9, `plain` 2.9, `get width` 2.8.
- Executed (bench, travel, heap growth KB/tick, 2 alternating pairs of 3 runs): off 1106, 1105; on 1051, 1054 (about -4.8%). ms/tick off 4.22, 5.06; on 4.57, 4.25 (shared Mac, noise exceeds the effect: no time gain claimed).
- Executed (microbench, 20 mobs, no GC in the loop): moveWith 524 -> 360 B/call, moveHooks 71 -> 8.
- Port-read (why the rest stays): `explosionBlocksWith` allocates the returned `[x, y, z]` list, `plain` the per-watcher packet copy (output), `get width` boxes the double a non-inlined getter returns (a `SIZE` object field is a double; making it an "any value" field would box on the 2 stores per lookup instead), `updateAITasks` is the e.yaw / h stores plus inlined helpers (not attributed further).

## Verification
- `node --test --test-concurrency=2 src/mpperf107-b107.test.js`: 7 tests pass (isOnLadder/countsVertical over ids, moveHooks identity with the reference, moveWith state in off/on/verify, 4-player scene packets and mob state, chunkKey107, lootPickupOne picks up the same in every mode, default mode).
- Wide run (all mpperf*-b* tests plus every test naming lootPickup, trackSections, saved-order, chunkBirth, canPickUpLoot, moveHooks, moveSteps, isOnLadder; 58 files, bash): 477 tests, 477 pass, 0 fail.
- Fails-without-the-fix: equivalence tests that import `mpperf107-fast.js` (absent on HEAD), not a behavioural fail check. No full npm test, no build (`mpperf107-fast.js` imports nothing; ladders.js and saved-order.js only gain that import), no browser.

## Found wrong in the batch 106 list
- "moveEntityBody / moveWith are entity double stores": partly. moveWith's 2.5% was mostly context and literal allocations (now 0.75 to 1.4%); moveEntityBody is still the field stores.

## Follow-ups
- Open: `moveEntityBody` field stores (shape), `tickMobs` self 1.85%, `updateAITasks`, `explosionBlocksWith`, `plain`, `get width` (all above), `next` tail. Other functions with closures in a rarely taken branch would show the same pattern; none checked beyond the three above.
- Browser-only: `ladders.js` runs in the browser (player physics) with default on; covered by the id tests only.
