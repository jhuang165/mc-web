# support108 b108 track

## Summary
- Doors (64, 71) and beds (26) that lose a half already matched native on the dedicated-server stack (setBlock air, under-block removal, piston push and sticky retract, water). No change to `doors-panes.js`, `bed.js`, `block-break-simulation.js`, `fluid-wash.js`.
- The real gap was inside explosions: `explosionOutcome` precomputed drops without the neighbour notifications that each removal sends, so a dependent block ran its own `onNeighborBlockChange` before its own turn. Fixed with `supportCascade` in `src/explosion.js` (shared file), covering doors, bed, double plant, flowers, sapling, bush-like plants, torch, carpet, reeds, cactus, snow layer, crops and redstone parts.
- `explosionOutcome` gained `neighbours = true`; `false` keeps the old non-notifying behaviour (the old CreeperProbe world does not notify).
- Server: new `bushLoss` rule in `src/multiplayer/server-support-loss.js` (shared file) for tall grass, dead bush, shrub, fern, lily pad, mushrooms.
- `itemDropped` fixes: wire, lever, plate, button, carpet, reeds, bed, dead bush (null item).

## Evidence
- Executed: `tools/probes/Support108Probe.java` on the real-class `PistonProbe.W` world; 800 records in `public/research/support-reference-108.json` (built by `tools/verify-support-108.mjs`). Door/bed causes over seeds 1-8; 20 supported-block kinds x lists s / p / s,p / p,s x seeds 1-8, each with cells, drops and World.rand state.
- Executed: reverting `src/explosion.js` to 8a6f01f45 makes the 3 door/bed tests fail.
- Bytecode-read (javap): `akn` (BlockDoor) has no `dropBlockAsItemWithChance` override; `ajh` (BlockBed) `a(ahb,iii,int,float,int)` calls super for the foot only; bed `h()` mobility flag 1.
- Port-read: server wiring of `Doors`, `Beds`, `Torches`, `Rails`, `watchSupportLoss`, `watchFluidSupport`; `Trees.dropSapling` draws 4 floats on `weather.random`.

## Verification
- `node --test src/support108-b108.test.js`: 5 pass, 0 fail.
- `node --test src/explosion.test.js`: 9/9 after two calls were given `neighbours: false`.
- Related regression set (files naming support-loss, explosionOutcome, doors-panes, bed, bonemeal2, drops84, support107): see the final reply for counts.

## Found wrong in the batch 107 list
- The old `explosion.test.js` cases "doExplosionB(false) drops, chained TNT..." and "removed block counts agree..." encoded a non-native harness (CreeperProbe `d()` notifies no neighbours).
- `itemDropped` mapped wire, lever, plate, button, carpet, reeds to the block id as the item.
- Dead bush drew position floats although its item is null.
- Server had no support rule for tall grass, dead bush, mushroom, lily pad.

## Follow-ups
- Popped crops and tall grass spawn extra items from the world rule's Math.random, not the explosion World.rand; tests compare cells and rng only for them.
- Vines, cocoa, flower pots are not in the cascade.
- Cascade predicates read unchanged sky light; farmland-to-dirt skipped.
- Server sapling: 4 draws happen at apply time (count right, order not).
- Item 3 (single-player replay of `DoublePlantProbe` piston cases) not done.
- Browser-only: no visual check of door/bed drops after explosions was made.
