# mpobjects107 (batch 107): S04 only for mobs that update, rider place for mounts outside the mob tracker

Branch `batch107-mpobjects107`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/multiplayer/server-mob-entries.js`** (shared, small hunks): `beforePass` runs `checkGear` only for a mob the loop updates (`tracker.updates`, undefined means all); `slotOf` falls back to `outsideSlot(mount)` for a mount that has no entry: the place (`tracker.placeOf`) is mapped to the seq just after the last tracked entity listed at or before it.
- **`src/multiplayer/server-mobs.js`** (shared, 2 lines): sets `tracker.placeOf` (EntityWorld `orderSeqs`) and `tracker.updates` (`!removedNow && isActive`).
- **`src/mpobjects107-b107.test.js`** (3 tests). No other file touched (`server.js`, `simulation.js`, `entities.js`, `main.js` untouched).

## Evidence
- Item 1: Port-read, no path found. Natively removal leaves `loadedEntityList` and a re-add is appended (Bytecode-read b106, `ahb.h` / `ahb.d`). In the port no code removes and re-pushes the same mob object within a tick: the list changes are the villager conversion splice (`entities.js` ~2103, new zombie object), the horse rejoin splice, `sweepFrozen`/death filters (no re-add), and portal travel (`mobs.restore`, new object). A chunk-section change is not a removal natively either (the entity stays in the list). A new object with a reused id gets `create` -> `++seq` (appended): test 1 (Executed, port) pins it. Nothing to fix.
- Item 2: the premise is partly wrong. Port-read: `EntityWorld.tick` calls `beforeMob(e)` BEFORE the `skipOne` and `lateHook` continues (entities.js 2644-2647), so the slot is recorded for those. `skipOne` is single-player only (`copyDeparts`, set by main.js); `lateHook` is the replay stand-in (not a mob; the replay files are not on the server). The real gap was different: `beforePass` sent the S04 of every mob with a changed slot, including one the loop skips (`removedNow`, or outside the ticking window, `isActive` false), which natively never runs sv.h that tick (Bytecode-read b88 `sv.h`: the check is inside the entity's update; `ahb.h` does not update a skipped entity). Fixed; the change goes out at the mob's next update. Executed in the port (test 2 fails without the fix).
- Item 3: Port-read: a cart or boat is in `walkOf` with an `orderSeqs` stamp; a mob rider's mount had no tracker entry, so `slotOf` returned the rider's own seq. Mapping is approximate (a nearest-preceding-entry seq, not a true list index). Test 3 (Executed on `slotOf` with a stub `placeOf`; no end-to-end boat rider test).
- Item 4 (hanging load/unload with chunks): not started.

## Verification
- `node --test --test-concurrency=2 src/mpobjects107-b107.test.js src/mpobjects106-b106.test.js src/mpobjects105-b105.test.js`: 13 pass. Reverting `server-mob-entries.js` fails tests 2 and 3.
- Neighbours (29 files naming server-mob-entries, server-mobs, SharedMobTracker, gearNow): 301 pass, 0 fail. No full suite, no build, no browser.

## Found wrong in the batch 106 list
- "A mob skipped by `lateHook` / `skipOne` has no `beforeMob` slot": beforeMob runs before both skips (see item 2). "A removed and re-added mob keeps its old seq": no port path re-adds the same object.

## Follow-ups
- Item 4 open: the port never unloads hanging entities. Rider on a boat/cart: the place is a seq approximation; a real server boat/cart rider test is missing. A rider's own S04 check natively runs at its mount's place (not modelled).
- Browser-only: none.
