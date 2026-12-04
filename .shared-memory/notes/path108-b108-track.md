# path108 track note, batch 108

## Summary
1. Plate timing: real gap, fixed (commit e903c1ed2).
   - `tools/probes/PlateTiming108Probe.java` + `tools/verify-path108.mjs` run 37 scenarios on the real plate/tripwire classes (wooden, stone, weighted plates, tripwire; mob, player, item, arrow, cart, bat) and write `public/research/path108-plate-reference.json`.
   - Native: the plate presses inside the entity's own move (`Entity.moveEntity` then `doBlockCollisions` then `ajd.a(ahb,III,sa)`), so it is powered in the tick the entity arrived. The port sensed in `endTick`, before the entity walk: one tick late.
   - `src/redstone-live.js`: with `deferTiles` the scan (`senseEntities`) runs at the start of `updateTileEntities`, after the walk. Tripwire gate uses the cell shrunk by 0.001 (a grazing box does not touch a string). `src/redstone-runtime.js`: a landing arrow counts (`groundAtStart`).
2. Zombie door breaking: no code change needed.
   - Existing executed records (`zombie-door-walk/attack/player-reference.json`) already cover counter 0..240, events 1010/1012/2001, door cells per tick, Normal vs Hard, and the stops-facing case. All pass.
   - New tests in `src/path108-b108.test.js` pin what those records lack: crack stages 0..9 at the door's upper cell then -1, one door item dropped by the lower half after the upper half is set to air, no break and no drop on Normal.
3. Fences, gates, soul sand, ladders in path walks: not started.

## Evidence
- Executed: `path108-plate-reference.json` (unchanged `ajd`, `amu`, `aol`, `aof`, `aog`, `sa.d`); existing zombie door records.
- Bytecode-read: `tz`, `uc` (constants, stage formula, hard gate, `d()` clears with -1); `BlockDoor.onNeighborBlockChange` (upper removal makes the lower half drop; lower removal does not). The drop and crack-stage claims are Bytecode-read only; no executed record of the drop or of the stage numbers.
- Port-read: `zombie-door.js`, `doors-panes.js` `neighbourChange`, `Doors.watch`, `main.js` `blockEdit` handler (crack, blockBreak).

## Verification
- `node --test --test-concurrency=2` on path108-b108, zombie-door, zombie-door-attack, zombie-door-player, mob-doors, doors-panes tests: 25 pass.
- Plate replay test fails without the redstone-live.js change.
- No `npm run build` (no import added to shipped code).

## Found wrong in the batch 107 list
- The b107 follow-up "idle plate scan runs after the entity walk, same tick result" was wrong: the scan ran before the walk (in endTick), so the result was one tick late. Fixed above.

## Follow-ups
- The scan is after the whole walk, not inside each entity's step; neighbour-update order against other entities in the same tick can differ.
- `zombie-door.js` does not float-round `entityPos` and the facing product like `uc`; no record shows a difference.
- Item 3 (fences, gates, soul sand, ladders) is open.
- Door drop and crack stage have no executed probe.
