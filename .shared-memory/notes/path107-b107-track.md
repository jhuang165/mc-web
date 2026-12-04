# path107 track note, batch 107

## Summary
1. Doors while walking: already native, no code change.
   - `tools/probes/Path107Probe.java` + `tools/verify-path107.mjs` write `public/research/path107-door-reference.json` (64 `door107` cases): a villager (real `yv`, task list, `BlockDoor`, `PathFinder`) walks through a closed or open wooden door in a stone wall, every lower facing (0..3) x hinge x approach side x wall axis (x/z) x closed/open, 120 ticks, per tick position and door lower metadata, plus the aux 1003 swings.
   - `src/path107-b107.test.js` replays all 64 through `src/villager.js` OpenDoor: positions to 1e-9 per tick, door metadata per tick, swing count, upper metadata: all match.
   - Zombie breaking a door: the existing executed records (`zombie-door-walk/attack/player-reference.json`, replayed by `zombie-door-*.test.js`, 380-450 ticks, tz counter, aux events, Normal vs Hard) still pass. Bytecode re-read of `tz`/`uc`/`uy`: break counter per tick, stage `(int)(i/240*10)` sent through `destroyBlockInWorldPartially` on change, -1 on `d()`, sound 1010 on `rand.nextInt(20)==0`, at i==240 and difficulty Hard `setBlockToAir` then aux 1012 (no drop), `b()` ends past 240 or beyond 2 blocks or when open; `uy`: close timer 20, `b()` also needs `!stopped`, `c()` does not call `uc.c()`. All match `zombie-door.js` / `villager.js`.
2. Mob on a pressure plate or tripwire: one real gap fixed.
   - `src/redstone-live.js` `endTick`: an idle plate (meta 0) was sensed every tick (`collide`) whatever stood in it. Natively `ajd` has no onBlockAdded and no random tick sensing; an idle plate reacts only to `ajd.a(ahb,III,sa)` (Entity.func_145775_I on a cell the entity box overlaps) and to its scheduled `updateTick` once pressed. A stuck arrow (no block collision call) or an ender crystal (never moves) in the sensing box therefore could not press an idle plate natively, but did in the port. Now the idle scan runs `collide` only when `getEntities("touch", cell shrunk 0.001)` is non-empty (the cell test of func_145775_I); the plate's own strength still counts every entity in its box (so a stuck arrow keeps a pressed plate pressed).
   - `src/redstone-runtime.js` `entitiesIn`: new mode `touch` = `collider` (no thrown snowball/egg/pearl/potion, no stuck arrow, no crystal) but with bats kept (a bat collides and the weighted plates count it; stone/wood plates drop it in their own list). Hooks without `entitiesIn` (RedstoneWorld scripted lists) keep the old behaviour.
   - Multiplayer hooks (`simulation.js`, `server-nether.js`) return players only for any mode, unchanged and correct for `touch`.
   - Already native, re-checked: wooden any entity, stone living only, weighted by entity count (min(count,max)/max*15 ceil), tripwire any entity but bats, dying mobs count, box sizes (item bottom-anchored y, mob box, plate box 0.125 inset 0.25 high). Evidence below.
3. Move helper over rails and trapdoors: already native. `block107` cases (56): rails 66 (straight, ascending, curved), 27 (unpowered/powered), 28, 157, fire 50, trapdoors 96 closed/open/top-half, a single block or a row z 60..68, both directions, 120 ticks of positions. Replayed in `path107-b107.test.js`: all match to 1e-9 (so the rail -3 branch, open trapdoor -4 and the collision boxes agree).

## Evidence
- Executed: `door107` and `block107` records (unchanged `yv`, `uy`, `uc`, `akn`, `ayg`, the original block classes); existing zombie door records (`tz`) and `plates-corpse-reference.json`, `tripwire-reference.json` (plate/tripwire entity classes, collisionCallers).
- Bytecode-read: `uy` (b, c, d, e), `uc` (a, b, c, e, private a(III)), `tz` (a, b, c, d, e); `ajd` method list and `ajd.a(ahb,III,sa)` (only collision and updateTick sense; no onBlockAdded override), `amu`/`aol` overrides (power, e).
- Port-read: `entitiesIn` entity lists and boxes (`pushBox`, item/arrow/orb/crystal boxes), `pressurePlate` in `redstone.js` (unchanged), `endTick` scan.

## Verification
- `node --test --test-concurrency=2 src/path107-b107.test.js`: 5 pass. Without the `redstone-live.js` fix: 1 of 5 fails (the stuck arrow / crystal plate test).
- 36 files naming redstone-live, redstone-runtime, createRedstoneRuntime or LiveRedstone: 492 tests, 492 pass. 11 files (path106/107, villager, zombie-door*, mob-doors, redstone-live, tripwire-live, spcopy103): 63 pass.
- No `npm run build` (no import added). Probe: `node tools/verify-path107.mjs` (JDK, jar and libs as the other probes; output dir `tools/research/path107-probe/`).

## Found wrong in the batch 106 list
- Nothing. The path106 follow-up "mobs pass pressure plates, so the entity-in-plate logic matters" was right: the idle-scan gate above is the one divergence found.

## Follow-ups
- The idle plate scan still runs at endTick, after the entity walk, not at each entity's own move (native presses mid-tick; same tick result, order inside the tick can differ for other entities updated later).
- The `touch` gate has no executed record of a real stuck arrow over a plate (the arrow probe class is in `tripwire-reference.json` for strings only); the plate claim rests on the `ajd` bytecode plus the string's `collisionCallers` record.
- Villager records use one seed (4) and a flat floor; zombie door records are the older batches'. Door break on the dedicated server belongs to support107.
- Browser-only: none checked (no browser checks this batch).
