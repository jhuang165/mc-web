# support109 track (batch 109, branch batch109-support109)

Commits: 7836a47b0 (items 1-2), 484312f4b (item 3). Item 4 (single-player DoublePlantProbe piston replay) not started.

## Changed files
- src/explosion.js: tall grass/shrub/fern quantity draw 1+nextInt(1); vine 0 draws; cocoa bean draws; vine/cocoa/pot/sapling branches in supportCascade; explosionOutcome returns `pops`.
- src/explosion-pops.js (new): hold/release/take of the stacks the explosion drew.
- src/explosion-simulation.js, src/multiplayer/server-mobs.js: hold/release around the apply loop.
- src/farming.js, src/population-blocks.js (nested changes queue, silent vine shed/cocoa removal), src/trees.js (dropSapling skips its 4 draws when the cascade drew them), src/multiplayer/server-support-loss.js (vinePodPotLoss, bushLoss takes pops).
- tests: src/support109-b109.test.js (8), src/support108-b108.test.js (hold/release added to its replay).
- probe: tools/probes/Support109Probe.java, tools/verify-support-109.mjs -> public/research/support-reference-109.json (1278 records).
- Not touched: main.js, simulation.js.

## Evidence
- Executed: support-reference-109.json (jar, fixed World random, every draw logged): crop/grass/fern draw order, vine, cocoa, pot, sapling, farmland records.
- Bytecode-read (javap): aoh, ajz, ald, aky `a(ahb,III,aji)`; BlockTallGrass quantityDroppedWithBonus.
- Port-read: server wiring, world.put has no onChange.

## Verification
- support109-b109 8/8; related sets 113/114 then fixed (support108 hold/release), 66/66 blast/support107/spblast82/drops. Without the fix, draw-order and sapling tests fail.

## Found wrong (fixed)
Fern/dead shrub missed the quantity draw; pops used Math.random instead of the explosion's draws; old `busy` guard swallowed nested vine pops; server had no vine/cocoa/pot rules; sapling drew 4 floats at apply time, not in cascade order.

## Follow-ups
- Sky-light reads in the cascade: open, the probe light is constant so no record can show a difference.
- Port explosionDrops gives logs/planks damage 0; native BlockLog.damageDropped is meta&3 (Executed: jungle log 4:1:3).
- Drop positions still come from each rule's own spread.
- Single-player cocoa removal is now silent (flag 2).
- Item 4 open.
