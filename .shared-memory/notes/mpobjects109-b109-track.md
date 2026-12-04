# mpobjects109 (batch 109) track note

## Summary
- Item 1 (done, commit 5608444e5): the dedicated server now walks boats and carts in the entity walk (`mobs.walks` = `ServerVehicles.walkMap`), at their list place among the mobs. `ServerVehicles.afterRiders` only ticks vehicles the walk did not reach (a world with no player, or a vehicle made mid-pass) and keeps the pushes, drops, seats.
- Item 2 (partly done): a MOB rider of a boat or cart is now skipped at its own place and updated right after its mount (seatRiders + the walk). A PLAYER rider is NOT moved: the player's update stays at its own place (open, see Follow-ups).
- Item 3 (done): executed Chunk save/load of 17 painting and item frame cases; the server's save/load already matched, no code change.
- Shared files touched: `src/multiplayer/server-vehicles.js`, `src/multiplayer/server-mobs.js`. Not touched: `simulation.js`, `entities.js`, `server/server.js`. Tests edited for the new order: `mpriding2-b62`, `horse90-b90`, `boatray88-b88`.

## Evidence
- Executed: `tools/probes/MpObjects109Probe.java` runs the real `ahb.h` on instrumented cow/boat/cart subclasses (records in `public/research/mpobjects109-order-reference.json`): list order only (mixed-join-order A B C D E F, late joins appended); rider-before-boat X B R; rider-after-boat B R X; rider-before-cart X C R Y; rider-two-boats B R E S X; player shell: X B P.ab Y (player-rides-boat), X M P.ab Y (player-rides-cow).
- Bytecode-read: `ahb.a(sa, Z)` calls `ab()` for a rider and `h()` otherwise, then updates the mount's rider via `ahb.g`; `sa.ab` zeroes motion, calls `h()`, updates the rider position; `sv.ab` adds fallDistance 0; `yz.ab` is the player's sneak dismount; `mw.h` is the player's onUpdate. The body of `yz.ab` was not run (needs a full player), only its dispatch.
- Executed: `tools/probes/ChunkHang109Probe.java` (real aqk writer/reader + apx.d): `public/research/mpobjects109-chunkhang-reference.json`. Facing, tile, position, art (unknown or missing Motive = Kebab), item (stored as one item, Count 0 too), rotation (7 -> 3, -1 stays -1), drop chance, direction not range checked.
- Port-read: `EntityWorld.tickMobs` walk, `walkOf`, `seatRiders`, `stampWalked`; `ServerMobs.beforeMob` deferral (b108) is now dormant for walked mounts.

## Verification
- `node --test --test-concurrency=2 src/mpobjects109-b109.test.js src/mpobjects109-chunkhang-b109.test.js` three times: 9 pass each (7 order tests; 6 fail with the old server-vehicles/server-mobs).
- 69 vehicle-related test files (grep of DedicatedSimulation/ServerVehicles + boat/cart): 714 tests, 714 pass after fixes.
- No full `npm test`, no browser, no build (no import changes).

## Found wrong in the b108 list
- b108 deferred a mob rider's S04 only; the rider's update itself still ran at its own place, before a boat/cart that was not in the walk at all. Fixed for mob riders on boats/carts.
- Not wrong but easy to break: a drop made by a hit waits in `drops` until the drain; the walk reaps the dead cart first, so `tick()` now also checks pending drops (`any`), else the item was lost (mpvehicles-b61 caught it).

## Follow-ups
- Player rider at its native place (`ab()` after the mount): not done. Plan: give the player's list stamp mount stamp + 0.5 while he rides a walked mount; risk is the horse test hashes. Native evidence is the probe's `P.ab` after the boat.
- Behaviour change to know: a cart that picks up a mob stops once (the pig is updated after the cart, still at its old place, so the cart's first update with the rider hits its box). Native by the executed order plus cart-cow-mount-ba; the mpriding2-b62 assert was loosened accordingly.
- Nether/End `server-nether.js` uses the same `vehicles.tick`; the walk applies there through `ServerMobs.tick` but was not separately tested.
