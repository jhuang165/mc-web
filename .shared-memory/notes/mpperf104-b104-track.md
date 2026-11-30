# Batch 104 mpperf104: shared empty provider lists, own box in place, entity-shape finding (fast104)

## Summary
- New `src/mpperf104-fast.js`, `MC_MPPERF104=on|off|verify` (default on). Off runs the b103 text. Imports nothing. Exports `EMPTY104` (frozen empty list), `pushAll104`, `setBox104`.
- `src/entities.js` `collisionBoxes`: the boat and moving-block lists are appended with an indexed loop (no spread) and the providers answer the shared empty list when nothing is in range. `moveEntityBody`: an entity with its own `e.bb` has the six moved numbers written into that array (`setBox104`) instead of `e.bb = bb.slice()` (scratch path) or a new array (non-scratch). Verify compares the numbers.
- `src/entity-collision.js`: `boatBoxProvider(boats, readOnly)`; the server's per-world provider (`registerBoatWorld`) and `worldBoatBoxes` return `EMPTY104`. The client's `setEntityBoxes(boatBoxProvider(...))` in main.js stays mutable (its result is used as the output list).
- `src/moving-boxes.js`: `setWorldMovingBoxes(world, fn, readOnlyFn)` and `movingBoxesRO`. `movingBoxes` is unchanged and still returns a mutable list (minecarts.js and item-entities.js push into it).
- `src/piston-live.js`: `movingTileBoxes` allocates its list on the first hit; new `collisionBoxesRO` (verify compares with `collisionBoxes`). `src/multiplayer/server-pistons.js` registers it.
- `tools/bench-alloc81.mjs` prints `mode104`; mode regexes of b86..b101 tests allow `mode104=`.

## Evidence
- Executed (item 1, entity shape): in a compiled loop, 8 changed-double stores into a real server mob (zombie, pig, cow, creeper, skeleton, spider) allocate about 12.6 B per iteration in total (about 1.5 B per store), a literal all-double object about 8.6 B. So a double field store is NOT a 16 B box in optimised code. Removing the `e.x/y/z` stores in `moveEntityBody` left a non-living entity's cost unchanged (144.6 B/call both ways). A fresh literal with doubles in one order and `living: true` cost 195 B/call against 209 B/call for a real zombie, so a stable double shape could save at most about 14 B of about 210 per move. Entity creation was not changed.
- Executed (where the move's bytes went): per `moveEntity` call, a fresh `[]` from the boat provider and one from `movingTileBoxes` (plus spread). Harness (zombie, `/tmp/b104-mpperf-move.mjs`): 211.4 B/call off, 160.8 B/call on.
- Executed bench (travel, 3 runs x 150 ticks, off/on alternating x2): heap growth KB/tick off 1132, 1134, on 1094, 1104 (about -3%). ms/tick off 4.40, 4.70; on 5.65, 5.39 (Mac shared, one off run had a 38.9 ms outlier; noise exceeds the effect, no tick time gain claimed).
- Executed hashes (`--state`, 150 ticks) equal for off, on, verify: travel `d9ae182c904d867f,8451079cdf1ad015,14db601825ebe7c6`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `773b91dd7ede23bc,72fefa63420ea0ec,a06aa96ac53ae67c`.
- Port-read (item 2, `e.bb` holders): entities that keep `e.bb` and go through `moveEntityBody` are orbs, primed TNT and fishing hooks. Holders of the array: `piston-live.js` `candidates()` (built inside one `push()`, filtered before any move), `piston-push.js` `loose` (reads `now()` again), `boat-place-entities.js`, `redstone-runtime.js`, `debug-keys.js` (all built and consumed in one call), `experience.js` `pickupCandidates` (consumed before any move). Cart and boat boxes move in their own code (boats.js, minecarts.js), not here. `strip`/`seed` in experience.js take `bb` out or build a new one. No holder keeps the array across a move. Natively `Entity.boundingBox` is also mutated in place. Orbs, TNT and hooks are absent from the travel scene, so the gain there is zero; it is one 80 B array per such move.
- Item 3: the heap profile after the change is flat: `next` 6.95 MB, tickMobs 4.96, moveEntityBody 4.70, moveWith 4.62, movePlayer 3.55, updateAITasks 3.18, explosionBlocksWith 3.06 (its own set allocation), `plain` server-mobs.js 2.99 (the packet copies every watcher gets), lootPickupOne 2.92. CPU profile: dispatch (inspector) 7.8%, tickMobs 6.0%, updateAITasks 4.2%, nothing else above 2.0%. No single remaining item is above 2.6% of the total; not changed.

## Verification
- `node --test --test-concurrency=2 src/mpperf104-b104.test.js`: 4 tests, 4 pass. Wide run (all `mpperf*-b*` tests and tests naming piston-live, moving-boxes, entity-collision, boat providers, experience, fishing, explosion, moveEntity, piston-push, server-pistons: 180 files: 2055 tests, 2055 pass, 0 fail).
- Fails-without-the-fix: the tests need `mpperf104-fast.js` (absent on HEAD); the identity assertion (`same` true on, false off) and the frozen-list assertions fail in off mode by design. Not a behavioural fail-check of an old bug.
- No full npm test, no build, no browser.

## Found wrong in the batch 103 list
- "Every changed double stored into an entity field allocates 16 B": not reproduced (Executed above, about 1.5 B per store on real mobs). The `moveEntityBody` bytes come from provider lists and callee arguments, not field stores.

## Follow-ups
- Open: callee-argument boxing inside `moveEntityBody` (`growInto`, `offsetX/Y/Z` returns), `next` tail (about 60 sites), the `host.players.values()` iterator loops, packet copies in `plain` (server-mobs.js).
- Browser-only: nothing (server side only).
