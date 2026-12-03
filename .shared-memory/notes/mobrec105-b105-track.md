# mobrec105 track note, batch 105

## Summary
1. Snow golem (EntitySnowman `wr`, EntityGolem `wl`): 14 executed per-tick records `b97mr-snow105-*` (probe `tools/probes/EndermanWolfProbe.java` + `EndermanWolfScenarios.run105`, `EW_SET=b97mr EW_B105=1 node tools/verify-endermanwolf.mjs`, file `public/research/enderman-wolf-b105mr-snowgolem-reference.json`, 1.7 MB with the cave and ghast records). The probe gained a `biome id` script op (`EW.a(II)` returns `ahu.d(id)`, the biome temperature goes into `biomeTemps`). Replay: `src/enderman-wolf-replay.js` (`reference105`, `biome` op, `world.temperatureAt` through the port's `getBiome` + `javaTemperature`, snow-trail cells compared as changed cells). Records: ice plains trail (15 layers), plains (none), desert and savanna (heat damage), rain (plains and ice, roofed control), water (deep pool and shallow), ice floor (no layer), above y 64 (height term), against a zombie on ice (2 seeds), next to the player (watch task).
   Fixed (2 divergences):
   - `src/pathfinding.js` `defaultClassify`: a snow layer is passable. BlockSnow (`ann`) has no `getBlocksMovement` override, Material.snow does not block, so the golem walks through its own trail; the port treated any layer as a wall, so a golem near its fresh layers re-routed (first divergence tick 5 of zombie-ice-10511).
   - `src/mooshroom-golem-live.js` `buildSnowGolemTasks`: `navigator.setAvoidsWater(true)` (EntitySnowman.<init> calls `vv.a(Z)` with true, the same method the cow and iron golem call). In a pool the native golem finds no wander path and stays; the port walked off (water-shallow-10514 tick 27).
   - `snowGolemUpdate` also emits `snowTrail` next to `blockEdit` (the replay reads that key; `blockEdit` is shared with the wither's sweep).
   Already native (no change): melting over 1.0 and wet damage (1 per 10 ticks through the hurt window), trail rule (temperature under 0.8, air, BlockSnow.canPlaceBlockAt), the height term, the arrow attack with snowballs, drops, ice floor.
2. Cave spider (`xy`, 0.7 x 0.5): 8 records `b97mr-cave105-*` (open ground, wall to a platform x2, one-block gap with a spider beside it x2, top half slab ceiling with a spider, lit room x2). All replay with no divergence; poison by difficulty was already proven by b88 (normal 7 s, hard 15 s, easy none) and is unchanged. No fix needed.
3. Ghast fireball knockback: two records `b97mr-ghast105-direct-*` (player on a pillar at the ghast's height). Executed: a direct hit gives 6 damage and motion (-0.2129, 0.2752, -0.0485) from the shooter's side; the blast's own push map is null (radius 2 stops short). The single-player path replays with no divergence (fire burn aside, as mobrec104). Not proven: the dedicated server's application of that knockback (S12 / `drainKnockback`), see Follow-ups.
- Files: `src/pathfinding.js`, `src/mooshroom-golem-live.js`, `src/enderman-wolf-replay.js`, `tools/probes/EndermanWolfProbe.java`, `tools/probes/EndermanWolfScenarios.java`, `tools/verify-endermanwolf.mjs`, `src/mobrec105-b105.test.js`, the reference JSON. No `entities.js`, `main.js` or `server-mobs.js` edit.

## Evidence
- Executed: all 24 records (real 1.7.10 classes), including the b104 finding that all six ghast records have a null blast push.
- Bytecode-read: `wr.e` (trail, `L()` wet damage `ro.e` 1.0, temperature over 1.0 `ro.b`), `wr.<init>` (setAvoidsWater, tasks), `ann` (no `b(ahl,III)` override), `aji.b(ahl,III)` = `!material.blocksMovement`.
- Port-read: `javaTemperature` and `getBiome` tables (matched by the replays), `ServerMobs.fireballWatch`.
- Pins: the records use seeded Entity.rand; no `Math.random` input (`mathRandom` absent); item drop scatter is not compared.

## Verification
- `node --test --test-concurrency=2 src/mobrec105-b105.test.js`: 34 pass, 0 fail. Without the two fixes: 7 fail (checked by copying `pathfinding.js` and `mooshroom-golem-live.js` aside and `git checkout`).
- 47 files naming pathfinding, golem or the replay: 1186 tests, 1183 pass first run; the 3 failures (b51sf silverfish, mobrec94 wither-break x2) came from a first version of my replay hook reusing the shared `blockEdit` event key; fixed (`snowTrail`), reran flyturn-b51, mobrec94, mobrec105 (58 pass). After the last replay filter change: mobrec104c, 88, 92 (63 pass).
- `npm run build` once: ok.

## Found wrong in the batch 104 list
- Nothing wrong; "ghast knockback on a fireball punch" was unproven because no b104 record had a blast push (all null), now covered for the single-player path by the direct records.

## Follow-ups
- Dedicated server: replay `ghast105-direct-10532` through `DedicatedSimulation` (ghast, player on a pillar) and compare the S12 motion with row 35 element 5[3]; the order of the damage knockback against the server player's own tick is still port-read.
- The default `defaultClassify` still treats every non-listed non-solid block (carpet, torches' relatives, portal, fire) as a wall for the PathFinder; native is `!material.blocksMovement` (bytecode-read for snow only). A sweep over those materials is open.
- Browser-only: how the golem's trail looks, rain/melt particles.
