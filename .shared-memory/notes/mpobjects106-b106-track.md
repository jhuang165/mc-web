# mpobjects106 (batch 106): hanging S13 flush slot, mob S04 without a status at its own place, rider place for the `looked` rule

Branch `batch106-mpobjects106`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/multiplayer/server-hanging.js`**: hanging entities and knots get a list place (`order` WeakMap, counter `n`), stamped at first sight or when a player joins (`stampAll`, so what the dimension held precedes the player); each player view has a `stamp`. `settle(view, hdel, gone, live)`: a key whose entity left the world and whose place is before the view's stamp is flushed in the same track; otherwise (placed after the player, or merely out of range) one track later as before.
- **`src/multiplayer/server-mob-entries.js`** (shared, small hunks): `checkGear()` returns whether it sent; `beforePass` records those mobs in `gearNow`; new `slotOf(en)` (a rider's place is its mount's), used by the beforePass copy test and the `looked` spawn try.
- **`src/multiplayer/server-mobs.js`** (shared): `beforeMob` stores `statusSeq` at the start of a gear-changed mob's update; `putStatuses` orders S04 rows and loop statuses by that point (an S04 without a status of its own falls between other mobs' loop statuses; a status made earlier in the loop precedes the S04); the `looked` check uses `slotOf`.
- **`src/mpobjects106-b106.test.js`** (6 tests). `src/mpobjects105-b105.test.js`: one line changed (see Found wrong).
- `server/server.js`, `simulation.js`, `client.js`: not touched.

## Evidence
- Item 1, Bytecode-read `ahb.h()`: for each loadedEntityList entry, `g(sa)` (update), then if `sa.K` (dead): chunk remove, `list.remove`, `b(sa)` (onEntityRemoved -> tracker S13 into the player's cache), all at the entity's own slot (offsets 373..500); unloaded entities are removed before the loop (267). The player's `mw.h()` flushes the cache at the player's slot (b103). So an entity before the player flushes in the same tick, one after him a tick later. EntityHanging's 100-update check sets dead inside its own update, same slot. Port-read: the port has per-dimension join order only; a hanging entity first seen after a join stands after him. Not executed.
- Item 2, Bytecode-read (b88 `sv.h`, S04 at the start of the mob's update) and `ahb.h` order. Port-read: `beforeMob` runs at each mob's turn start.
- Item 3, Bytecode-read `ahb.h` 323..360: a mob with `sa.m` (ridingEntity) whose mount still carries it is skipped (`continue`); `g(mount)` updates the rider after the mount. Port-read: entry seq is creation order; a removed and re-added mob gets a new entry (`create`, `seq = ++seq`) i.e. appended, as natively, so nothing to fix there.

## Verification
- `node --test --test-concurrency=2 src/mpobjects106-b106.test.js`: 6 pass. Reverting `server-mobs.js`: the two S04 tests fail.
- Neighbours (hanging: 7 files, 55 tests; mob status / tracker: 21 files incl. new, 322 tests): all pass. No full suite, no build, no browser.

## Found wrong in the batch 105 list
- `mpobjects105-b105` "a loop-time status follows the same mob's S04" fired its status before the whole loop (before the mob's update), which the new model orders status-first. The test now fires the status in the mob's own update (`beforeMob`); the native expectation (S04 then the mob's own status) is unchanged.

## Follow-ups
- Not modelled: hanging entities loaded and unloaded with chunks (the port never unloads them: the pre-loop removal flushes at the player's slot, same tick), a player who re-joins (new stamp, so earlier entities precede him), knots keyed to the mob registry order (they are stamped when first seen).
- A mob removed and re-added within one tick keeps its old entry seq (rare). A rider on a mount outside the mob tracker (horse, boat) keeps its own seq.
- `beforeMob` slot is not recorded for a mob skipped by `lateHook` / `skipOne`; its S04 stays in the tracker flush.
- Browser-only: none seen.
