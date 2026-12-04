# mpobjects108 (batch 108): hanging unload with columns, rider S04 at the mount's place, boat/cart places on the server

Branch `batch108-mpobjects108`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/hanging.js`**: `toJSON`/`load` split into `recordOf(e)` and `fromRecord(r)` (same output; `fromRecord` makes a new entity with a new id).
- **`src/multiplayer/server-hanging.js`**: `unloadColumns()` at the start of `tick()`. Only where the dimension has a residency model (`world.tickResident`, `server-residency.js`): a painting or frame in a non-resident column is saved aside (`parked`, kept in `save()`), leaves `h.entities` (targets, explosions, pistons, maps, tracker) and its S13 is flushed in the same tick (`unloadedNow` in `settle`); when the column is resident again it is rebuilt from its record: new id, counter 0, appended place. Leash knots are not unloaded (they follow the mob registry).
- **`src/multiplayer/server-mobs.js`** (shared): boats and carts get a list place (`mobs.orderSeqs`, first seen, after the mobs known; the mobs are stamped too, only while a vehicle exists); `beforeMob` gives a rider on such a mount (outside the mob tracker) its gear S04 place at the mount's place, not its own.
- `server-mob-entries.js`, `server-vehicles.js`, `server/server.js`, `main.js`: not touched. `src/mpobjects108-b108.test.js` (3 tests).

## Evidence
- Item 1: Bytecode-read `apx.d` (Chunk.onChunkUnload: loaded=false, tile entities removed, `ahb.b(List)` = unloadEntities appends each list to unloadedEntityList) and `ahb.h` 150..280 (removeAll on loadedEntityList, then `ahb.b(sa)` onEntityRemoved for each, before the update loop); the S13 goes into the player's cache, flushed at his update (same tick). Bytecode-read `my.a(mw)` 0..113: a tracked player stays tracked while in range (no chunk-watch test), so a watcher still tracking sees the S13 at unload; a watcher who left range got it earlier. Port-read: the entity is written with the chunk and read back as a new entity (new id, tickCounter1 starts 0). Not executed (no probe; the b82 chunk-provider-reference.json covers the queue only).
- Reach (Port-read): the real server never sets `residency` (only `DedicatedSimulation` option `residency: true`, off), it is Overworld only, and with the spawn anywhere inside the 128 x 128 window nothing unloads natively (every chunk centre is within 128 of spawn). So the new path only runs with the option, or once a Nether/End residency model exists. Mobs, items, carts and boats are not unloaded either.
- Item 2: Port-read: the loop already puts a mob rider on a mob mount right after it (`ridingOrder`), so `beforeMob(rider)` ran at the mount's place. The gap was a rider on a boat or cart: skipped by the walk in SP only; on the dedicated server it ran at its own place. Fixed through the new places (Executed in the port, tests 2 and 3 fail without the fix).
- Item 3: Port-read, **b107 found wrong**: on the dedicated server `mobs.walks` is unset (only `main.js` sets it), so boats and carts have no `orderSeqs` entry and `tracker.placeOf` answered undefined: b107's `outsideSlot` never ran there (its test used a stub). Now the vehicles are stamped, so `outsideSlot` (looked rule, copy test) is live. End-to-end test (Executed): a zombie on a boat, ridden 3 ticks, dismounted, S04 order against two other mobs' statuses, with the boat listed after the mobs and before them.
- Not native: the port still UPDATES the rider at its own place and the boat in the vehicle tick (not in the entity walk); only the packet order of the S04 uses the mount's place. A player rider is not a tracked mob.

## Verification
- `node --test --test-concurrency=2 src/mpobjects108-b108.test.js`: 3 pass. Reverting `server-mobs.js` fails tests 2 and 3; reverting `server-hanging.js` fails test 1.
- Neighbours: 110 test files naming server-mobs, server-hanging, hanging.js, beforeMob, SharedMobTracker, gearNow, spawnBoat or server-mob-entries: 1424 tests, 1424 pass, 0 fail. No full suite, no build, no browser.

## Follow-ups
- Boats and carts are not in the dedicated server's entity walk (no native update order against mobs); a Nether/End residency model; unloading mobs, items, carts and knots; a probe of Chunk save/load of an item frame (id, counter). Browser-only: none.
