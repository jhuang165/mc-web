# path109 track note, batch 109

## Summary
1. Fences, gates, cobblestone walls, soul sand, ladders in path walks: already native, no change to `pathfinding.js`.
   - `tools/probes/Path109Probe.java` + `tools/verify-path109.mjs` write `public/research/path109-walk-reference.json`: 36 walk records (18 scenarios x 2 entity-Random seeds). A real `yq` zombie (Normal, night, no village) with an untouched villager as attack target in the VillageLiveProbe double, 140-160 ticks of Entity.onUpdate: fence line, nether fence line, cobblestone wall line, closed gate (facing 0 and 1), open gate (facing 0 and 1), open gate in a wall, a lone post, fence in a 1-high tunnel, a fence row along the route, soul sand floor, soul sand one step up, a ladder-covered wall, ladder cells on the route, a stone wall of ladders (the zombie touches the wall while on a ladder cell). Per tick position, motion, onGround, collidedHorizontally, path length and index, and every distinct path the navigator held.
   - `src/path109-b109.test.js` replays all 36 through `EntityWorld`: position to 1e-9 per tick, onGround, collidedH, and every navigator path (point lists and the ticks they changed) match before contact. This covers the PathFinder result around the 1.5-high fence/wall box, the gate's open and closed state, soul sand's 0.875 top (the zombie ends at y -0.125 and 0.875), and ladders (a zombie on a ladder cell against a wall climbs: max y 2.15 in `ladder-row`).
   - The cell-level answers were already pinned in batch 106 (`path106-reference.json`: every id and metadata including 85, 113, 139, 88, 65, 107, plus the gate-in-fence scenarios).
   - A skeleton was not recorded separately: its PathFinder inputs (width 0.6, height 1.8, flags) equal the zombie's, so the same cells give the same paths (Bytecode-read of the sizes only; the skeleton's own AI was not run).
2. Zombie door break: one real gap fixed (`src/zombie-door.js`).
   - Executed (`path109-door-reference.json`, 6 records: Normal and Hard, 3 start cells, 380 ticks, on a world double whose setBlock runs the real notify path so `BlockDoor.onNeighborBlockChange` removes the lower half and drops the item): break counter per tick, crack stages (`destroyBlockInWorldPartially`) 0..10 at ticks 24 apart then -1, aux 1010 events, on Hard at counter 240 aux 1012 then 2001 (data 64), both door halves gone in that tick, one door item (id 324, count 1, pickup delay 10) at the lower cell with the world random's spread, no break and no drop on Normal. All of it matched the port already.
   - Gap: `uc.c()` stores `g`/`h` as float fields (`(float)((double)((float)b + 0.5f) - posX)`) and `uc.e()` forms `g*fx + h*fz` with float multiplies and a float add (executed: g 0.8f, h -0.039554908871650696 where the port kept the double -0.039554908034226344). The port kept doubles. `startExecuting` now rounds `entityPos` to float and `updateTask` rounds both products and the sum, so the `< 0` stop-facing test sees the native value (it can flip for a mob very close to the door's centre line). Bytecode-read of `uc.e` for the operation order.
   - Item drop position, velocity: native comes from the world and entity randoms; the test checks the item count, tick and cell (the port spread is in `item-entities.js dropBlock`, same range: 0.15..0.85).
3. Plate scan inside each entity's own step: left open. No record shows a different outcome. The 37 executed batch 108 scenarios (including `twoMobs`) already match tick for tick with the scan after the walk. A difference needs a consumer that reacts immediately to the plate's neighbour update (a door powered by the plate, which `BlockDoor` flips at once) and a second entity moving later in the same tick; I did not build that record (it needs a two-entity probe and `main.js` ordering, which node tests cannot import).

## Evidence
- Executed: `path109-walk-reference.json`, `path109-door-reference.json` (classes `tz`, `uc`, `vv`, `ayg`, `yq`, `akn` hashed in the files).
- Bytecode-read: `uc` (a, c, e, private a), `tz` (a, b, c, d, e); `akn.a(ahb,III,aji)` lower-half branch; `ahb.f` = setBlock(air, flags 3).
- Port-read: `zombie-door.js`, `doors-panes.js` `neighbourChange`, `item-entities.js dropBlock`.

## Verification
- `node --test --test-concurrency=2 src/path109-b109.test.js`: 3 pass, run three times in a row. Without the `zombie-door.js` change the door test fails at the first counter tick (g/h not float).
- 16 files (path106/107/108/109, pathfinding, zombie-door*, mob-doors, doors-panes, village-ai, game-rules, java-mobs, mob-griefing, mobrec91): 98 pass.
- Probe: `node tools/verify-path109.mjs` (JDK, jar; output dir `tools/research/path109-probe/`). No `npm run build` (no import added).

## Found wrong in the batch 108 list
- "`zombie-door.js` does not float-round `entityPos` and the facing product like `uc`; no record shows a difference": there is a visible difference (the stored values), and it is fixed. Whether the sign test ever flips in play is not shown by any record.
- "Door drop and crack stage have no executed probe": now executed, and they matched.

## Follow-ups
- Plate scan per entity step (item 3) stays open; a two-entity plate-plus-door probe would be needed first.
- Skeleton and spider walks past these blocks were not run natively.
- The walk records use Normal difficulty, one start cell and seeds 0 and 1; zombie pathing in daylight, with a village, or at Hard range scaling is covered by older records.
- Browser-only: none checked.
