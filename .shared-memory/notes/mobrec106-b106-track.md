# mobrec106 b106 track

## Summary
- Item 1 (closed): the S12 a dedicated-server player gets after a mob hit (ghast fireball) carried `p.velocity`, the client stand-in, instead of the server copy's motion at the hit. `src/multiplayer/server-velocity.js`: `markVelocityChanged` snapshots `p.serverCopy.motion` (`velHitMotion`), `velocityField` sends it (a dead player still sends his death throw). Test: `src/mobrec106-b106.test.js` (2 tests, pillar world, real ghast and ball, replaying mobrec105 `b97mr-ghast105-direct-10532`).
- Item 2 (closed, no port divergence found): 14 executed bow skeleton records `b97mr-skel106-*` (seeds 10601-10614) in `public/research/enderman-wolf-b106mr-skeleton-reference.json` (1.3 MB). Probe: `tools/probes/EndermanWolfProbe.java` (type `x`, `B106`, arrow spawn entries and row element 14), `EndermanWolfScenarios.run106`, `tools/verify-endermanwolf.mjs` (`EW_B106=1`). Replay: `src/enderman-wolf-replay.js` (`reference106`, `x: "skeleton"`, arrows wired as in `village-fight-replay.js`, element 14 compared). Scenarios: open, near, far walk, wall, walk away, day burn, shade, creative toggle, melee, wolf, dead target, Hard, Easy, two skeletons.
- Shared files touched: none of `main.js`, `entities.js`, `server-mobs.js`, `simulation.js`, `pathfinding.js`. Also touched: `server-velocity.js`, the replay and probe files.

## Evidence
- Executed: server player motion and damage match record row 35 before the fix; the S12 value differed (port sent `p.velocity`, drained by the player's own tick). Skeleton records replay with zero divergence on every tick (position, health, target, Entity.rand draws, sounds, player damage, arrows).
- Bytecode-read: EntityTrackerEntry sends the S12 with the entity's motion at the tracker pass (after the world tick's hit, before the player's own step).
- Port-read: server order is player turn, then `mobs.tick()`.
- Pinned input: each arrow's Entity.rand seed (SeedRandom, from the record); day burning draws (record `mathRandom`, day-10606).

## Verification
- `node --test --test-concurrency=2 src/mobrec106-b106.test.js`: 18 pass.
- Replay importers (mobrec97/100/101/103b/104c/105): 144 pass. Velocity-related (dragon, mpvelocity77, object-tracker, object-tracker-extras, mobrec106): 65 pass.
- Item 1 test fails with `server-velocity.js` reverted (checked). Item 2 found no port bug, so no fails-without-fix check applies.
- `npm run build` not run (no new import reaches a browser module; the replay is test-only).

## Found wrong in the batch 105 list
- None.

## Follow-ups
- No pathfinding cell change needed. Open: skeleton in the dark/spawn paths, wither skeleton arrows, bow-damage enchantments of mob arrows, skeleton riding spider jockeys have no record.
- Browser only: the knockback feel on a multiplayer client.
