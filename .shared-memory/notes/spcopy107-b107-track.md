# spcopy107 b107 track

## Summary
- `tools/probes/VillageFightProbe.java`: `b107-` scenarios (same world, other dimension, dead, dead in other dimension; distances 8 to 60; walk-away, walk-side, return). New ops `dim off|on` and `dead k`.
- `tools/verify-spcopy107.mjs` and `public/research/spcopy107-revenge-reference.json`: 31 executed records with class hashes (vn, vu, uq, sv, yq, td).
- `src/ai.js` (shared): `MobAI.revengePlayer()` and `placerAt`/`placerView` fields; a PlayerView fed from the trace.
- `src/revenge-target.js`, `src/entities.js` (shared, 2 small hunks: silverfish revenge, callReinforcement): use `revengePlayer()`.
- `src/away-entities.js`: sets `mobs.ai.placerAt` from `shadowBody()`.
- `src/explosion-simulation.js`: `deadAttacker` only for a really dead placer (the live trace body no longer counts as dead).
- `src/spcopy107-b107.test.js`: 6 tests.
- Not touched: `main.js`, `away-worker.js`, `stats-live.js`, `combat-tracker.js`.

## Evidence
- Executed (1.7.10 jar): a placer in another dimension within 40 blocks (3D distance) is the revenge target for 100 ticks; the zombie's attack target follows his coordinates, it walks to them and hits him (3 damage at tick 98 at distance 8). Beyond 40 the target is dropped at the next check. Leaving range drops it and it is not re-taken (needs a new revenge timer). A dead placer gives no target and no pursuit. A returned player is taken by the zombie's own search.
- Bytecode-read: `vn.a()` needs a new revenge timer and `isSuitableTarget`; `vu.b()` checks follow range and alive, never the world.
- Port-read: the away stand-in player is absent; the view uses trace samples (about 1 per second), so the position is approximate. Legacy mobs compare `x === p` and ignore the view.

## Verification
- `node --test --test-concurrency=2 src/spcopy107-b107.test.js`: 6 pass; with the 5 src files reverted 1 port test fails (the reference tests do not depend on src).
- Related (51 files, list echoed): 264 tests, 264 pass. No full npm test, no build (no new imports), no browser.

## Teleporter terrain read (scope item 2): not moved, no probe built
Real code is in `dimension-live.js`, `dimensions.js`, `dimension-world.js`, `entity-portal.js`, `exit-prewarm.js`, `main.js`. Existing probes (`portals97/98`, `entity-portal`, `spcopy97`) use stub worlds; `chunk-provider-probe` has a provider but no Teleporter. What would be needed: a real ChunkProviderServer plus `ahp` running search and create with population. Not built in this time box. Known (Port-read): worker columns are fully populated, `TerrainPeek.column` reads terrain only, so the read stays on the page thread. 5 to 50 ms worst case (b104 timings).

## Found wrong in the batch 106 list
- The brief and b104 to b106 notes place the Teleporter terrain read in `src/copy-teleport.js`; that file is the enderman copy's wet teleport.
- `explosion-simulation.js` set `deadAttacker` for any placer body, including the live b105 trace body, which wrongly removed revenge for a living placer.

## Follow-ups
- A mob hit by the placer's zombie in another dimension: the attack damage to the placer is not delivered to the shadow Survival.
- `main.js` live path (non-away) untouched.
- Real TNT through the away run against the native explosion damage source is port-tested only.
- Teleporter: real-ChunkProviderServer probe of populated chunks at read time.
