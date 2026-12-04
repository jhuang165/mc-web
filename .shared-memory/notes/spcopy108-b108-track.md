# spcopy108 b108 track

## Summary
- Item 1 (a mob's hits on the absent placer): the away run now deals them. `src/away-commands.js` `shadowStrike(fn, difficulty)` runs a mob's hit on the shadow Survival (armor, hurt window and difficulty as for a command's damage), the health change joins `cmd.health` (returned as `playerDelta`, applied at the return by `applyPlayerDelta`) and a kill is recorded as `playerDeath` (drops in his dimension, death on return). `src/away-entities.js` hands `strike` through `mobs.ai.placerAt`; `src/away-world.js` passes `cmds.shadowStrike` (one line); `src/ai.js` (shared): `MobAI.attackPlayer` routes a hit on the placer view through `strike`; `src/main.js` (shared, one line, code-read only): the replay also runs when there is a `playerDelta` but no queued command.
- Item 1b: the placer view is now live. b107 copied his coordinates into the view once, when the revenge target was set (so a mob held a stale position); `revengePlayer()` now builds the view with getters (`x`, `y`, `z`, alive, creative, strike) that read `placerAt()` on every access.
- Item 2 (per-tick position): `src/dimension-live.js` `traceAway` records `trace.path`, a flat `[t, dimension, x, y, z]` entry on every tick the dimension or position changed (cap 60000 entries); `away-commands.js` reads it (`traceNow`, `shadowPosition`, the death position) and falls back to the 1 s samples when the path is absent or ended. Vitals and snapshots stay at one sample a second.
- `tools/probes/VillageFightProbe.java` (`b108-` records, creeper type `X`, player motion and isDead in the row), `tools/probes/VillagerProbe.java` (World.setBlock stub so a creeper's Explosion runs), `tools/verify-spcopy108.mjs`, `public/research/spcopy108-reach-reference.json` (8 records, 97 KB).
- `src/spcopy108-b108.test.js`: 9 tests.
- Shared files touched: `src/ai.js`, `src/main.js`, `src/away-world.js`, `src/dimension-live.js`. Not touched: `entities.js`, `explosion-simulation.js`.

## Evidence
- Executed (1.7.10 jar, VillageFightProbe b108-*, player not in the mob's world list, dimension -1): a zombie 3 and 8 blocks away hits him (3 damage on Normal at ticks 55 and 98) and knocks him back (motion 0.4 / 0.4 up, velocityChanged set); same-world controls hit earlier. A skeleton shoots 5 arrows at his coordinates and none hits (no damage, no motion; the same-world control is hit at tick 39). A creeper swells and explodes at tick 36 (isDead) with no damage and no motion to him (same-world control: 11 damage at tick 30).
- Bytecode-read: `yg.n(sa)` (EntityMob.attackEntityAsMob) calls `target.attackEntityFrom(DamageSource.causeMobDamage(this), f)` with no world test; arrow and explosion entity queries use the mob's own World lists, which the probe's `others()` / `pick()` mirror (the executed result above).
- Port-read: the hit lands on the shadow through `shadowStrike`; the arrow targets in the run are mobs only (`player: null`) and the explosion does not damage the shadow, matching the records; a slime's touch is the player's own collideWithPlayer in his world, so none. The path entry at tick t applies from tick t (the same convention as the 1 s samples; the exact native order of the Nether player's update against the Overworld's mobs is not re-derived).

## Verification
- `node --test --test-concurrency=2 src/spcopy108-b108.test.js`: 9 pass; with the six src files reverted 4 fail (zombie damage, death, path, traceAway path).
- Related (70 files, list echoed: away-*, spcopy88..108, dimension-*, portals, explosion*, revenge-target, ai, saved-order*, tracker*): 552 tests, 552 pass. No full npm test, no build (no new imports), no browser.

## Found wrong in the batch 107 list
- The b107 test `spcopy107 reference: ... the port does not deliver that damage` is now stale in its title (the port delivers it); its assertion about the reference is still right. Not edited.
- b107's view copied the placer's coordinates once at the hit, so the revenge target did not follow his path (the note said it walked to "his traced coordinates").

## Follow-ups
- Knockback on the live player cannot be applied: the run is computed at the return, his motion in the other dimension is gone. Armor durability wear, a zombie's fire on hit, the wither/poison effect from wither skeleton and cave spider hits land on the shadow only (health is returned; fire, wear and effects are not).
- Legacy-AI mobs (spider, pigman) still compare `target === ai.player` and ignore the view, so they do not hit the placer.
- Item 3 (Teleporter terrain read with a real chunk provider): not started; same state as the b107 note (needs a real ChunkProviderServer with population plus `ahp`).
- Browser-only: none checked.
