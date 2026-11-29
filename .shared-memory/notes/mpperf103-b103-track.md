# Batch 103 mpperf103: lava scan without boxed arguments, one vy store, kept-record box copies (fast103)

## Summary
- New `src/mpperf103-fast.js`, `MC_MPPERF103=on|off|verify` (default on). Off runs the b102 text. Imports `lavaIn`/`fast81` (mpperf81-fast.js) and `LAVA` (world.js).
- `lavaAround103(world, x, y, z, r, h)`: the lava scan with the six box edges made inside the function. `burn()` (both calls) in `entities.js` and `lavaAt86` in `item-entities.js` called `lavaIn` with six computed doubles; each is a 16-byte HeapNumber when the call is not inlined. Same arithmetic order as `lavaIn`; verify compares with `lavaIn`.
- `entities.js` `moveEntityWithHeading` (ground branch): `vy -= 0.08; vy *= 0.98` is one store of `(vy - 0.08) * 0.98` (the same double expression), then the vx/vz friction multiplies. Verify recomputes the two-step way and compares with `Object.is`.
- `entities.js` `moveEntityBody` non-scratch path (`s === null`: b81 off or nested): the step-retry restores use `copyBox` instead of `splice(0, 6, ...start)` (a spread array each), and the kept record is refilled with `keepBox` instead of `boxes.set(e, [bb.slice(), w, h])`. `bb.slice()` for `start` and `flat` is still there (needed copies). The scratch path was already this way.
- Unflagged source changes (like the b84 loops): `server-dispense.js` `thrownList` indexed loops over the live lists and no literal array per ball; `flush` walks `_fireballs.list` and `_skulls.list` in place instead of a spread copy; `simulation.js` `itemsField` indexed loop.
- `tools/bench-alloc81.mjs` prints `mode103`; mode regexes of b86..b101 tests allow `mode103=`.

## Evidence
- Executed heap sampling (travel, 2 runs x 150 ticks): total 191.7 MB before; `next` 7.2 MB, tickMobs 5.0, moveEntityBody 4.76, moveWith 4.72, movePlayer 3.4, moveEntityWithHeading 3.31, `burn` 3.16. After: `burn` out of the top list, moveEntityWithHeading 2.57-2.79, total 188.4.
- Executed microbench: a store of a changed double into a mob field (x, y, z, vx, vy, vz, fallDistance, yaw) allocates 16 B each (compiled loop, direct property names). This is the entity "boxing"; it cannot be removed without changing the entity shape (Float64Array state), so not done.
- Executed experiment (rejected): skipping `e.x/y/z/vx/vy/vz` stores that hold the same value (Object.is) in `moveEntityBody` showed no change in the travel heap profile (4.76 -> 5.00 MB, noise), so it was reverted. In the travel scene mobs change x, z (and mostly y) every tick.
- Executed bench (travel, 3 runs x 150 ticks, off/on alternating x2): heap growth KB/tick off 1154, 1150, 1153, on 1137, 1139, 1134 (about -1.5%). ms/tick off 6.09, 6.48, 5.78, on 6.38, 7.78, 6.65 (the Mac was shared; noise larger than the effect).
- Executed hashes (`--state`, 150 ticks) equal for off, on, verify, and equal to HEAD code (the two unflagged files reverted aside, off mode): travel `8739d6266090f4ba,ff999ef463b1dfa9,e199b71df0894793`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `373bd910ef9b876d,f5e60b30ed477f3c,01b46bfe40edebe6`. Travel hash 3 and terrain differ from the b102 note's values because main moved on since (b102 merge); HEAD itself gives the new values.
- `next` tail (heap profile parents, per 150 ticks, each 0.1 to 0.27 MB, about 60 sites): onChange handlers destructuring `SIX`/`NEIGHBOURS` (support-loss, rails, portal, fluids), explosionOutcome, projectiles intercept, itemsField, thrownList, stamp, candidate-order, riderInput, thrown-tracks, deliverSounds, s27Encode, track. Fixed three of them (itemsField, thrownList, flush). Not touched: sites iterating `host.players.values()` of the view object (no `forEach`: `eachValue89` throws on it; tried and reverted), onChange handlers (cold in the bench, fire per block change).
- Not changed: `bb.slice()` for entities with their own `e.bb` (the scratch path ends with `e.bb = bb.slice()`): `e.bb` arrays are captured by identity in lists built before a move (`boat-place-entities.js` hooks and vehicles lists, `boats.js:72`, `entity-collision.js`), so moving it in place is not proven safe. Remaining `slice()` calls: boats/minecarts (`bb.slice()` of own box), piston-push.

## Verification
- `node --test --test-concurrency=2` on `src/mpperf103-b103.test.js` alone: 3 tests, 3 pass. Wider run: 61 files (all mpperf b77..b103 tests, serverchunks-b67, multiplayer, mpbuckets-b75, chunkscan2-b68, tests naming server-vehicles/server-dispense/item-entities/lavaIn): 477 tests, 477 pass, 0 fail.
- Fails-without-the-fix: the three tests pin equal answers across modes, so they pass on old code except that they import `mpperf103-fast.js` (absent on HEAD); not a behavioural fail-check.
- No full npm test, no build (the new import chain is world.js/mpperf81-fast.js, already loaded by entities.js), no browser.

## Found wrong in the batch 102 list
- "`moveEntityBody` boxing (double fields)": confirmed as a 16-byte box per double field store (Executed), but 4.7 MB of the heap total is made of those stores plus argument boxing; store-skipping did not help, so only the entity shape would.
- "`next` tail ... spread over about 60 sites": confirmed; the profile shows the same sites, none above 0.27 MB.

## Follow-ups
- Open: the entity double fields (shape change), `startOf` `from` record stores (3 per mob move), onChange `SIX` destructuring, `host.players.values()` iterator loops (needs a Map-like with `forEach`), own-`e.bb` `slice()`.
- Browser-only: nothing (server side only).
