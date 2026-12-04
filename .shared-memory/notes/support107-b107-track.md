# support107 (batch 107) track note

Item 1, double plants losing a half by a non-player cause. Executed probe `tools/probes/DoublePlantProbe.java` (real 1.7.10 classes), 270 records in `public/research/double-plant-reference.json` (`tools/verify-double-plants.mjs`). Replayed by `src/support107-b107.test.js` on the dedicated server (set air, soil, explosions in both list orders x 8 seeds, piston push, sticky pull, water) and single player (PopulationBlocks + Fluids; piston not replayed there).

Executed: every cause removes the pair except a sticky pull (plant stays). Lower half drops its item (none for double grass / large fern); upper drops nothing. Explosion on top or [top,bottom]: one unconditional drop; bottom first: 1/size chance. Server uses doExplosionB(false): no client particle draws.
Gaps fixed: server had no double plant rule (server-support-loss.js doublePlantLoss); water into the lower half dropped nothing (fluid-wash.js) and fluid writes skipped onChange so the top half stayed (server watchFluidSupport, main.js fluids.writers -> PopulationBlocks.neighbours); explosionOutcome double-counted drops and drew for cells already gone (explosion.js doublePlantCascade).
Shared files touched: explosion.js, main.js, multiplayer/simulation.js (plus fluid-wash.js, server-support-loss.js, population-blocks.js).
Tests: new file 5/5; 61 targeted files 519/519; build run once. Fails at HEAD without the fixes (5/5 red).
Not done: item 2 (doors, beds). Follow-up: same precompute-vs-cascade issue for flowers and other support blocks in explosionOutcome; piston replay for single player.
