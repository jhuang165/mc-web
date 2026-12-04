# spcopy109 b109 track

## Summary
- Item 1 (a mob's hit on the shadow player returns more than health): `src/away-commands.js` `shadowStrike` now records, besides the health change, (a) the armor wear as the `inventory.damage` calls the hit made on slots 36 to 39 (`cmd.wear`, merged per slot, piece id and keep flag), (b) the fire the hit set (`cmd.fire`; the counter then burns down on the shadow in `ageTo`, 1 "burning" damage whenever it is a multiple of 20), (c) effects the hit added (joined to `owned`, so Wither and Poison tick on the shadow and come back in `playerDelta.add`). `playerDelta` carries `wear` and `fire` when present; `applyPlayerDelta` wears the live pieces that are still the same item (`survival.broken` on a break) and keeps the larger fire counter. Knockback stays out. The port's own `hitPlayer` already rolled all of these on whatever Survival it is given, so no change to `entities.js` or `ai.js`.
- Item 2 (legacy AI): `src/legacy-creature.js` `hitTarget` and `isCreativeTarget`: the spider, cave spider and pigman hit a target that is `isPlayer` with a live `strike` (the away run's placer view, `MobAI.revengePlayer`) and read its `creative` flag; `src/mpperf94-fast.js` has the same `isCreative` line (the shared environment; a comment names the twin). The view already carried `alive`, coordinates and `strike`; only the `target === p` comparisons ignored it.
- Probes: `tools/probes/MobHit109Probe.java` + `tools/verify-spcopy109.mjs` (record file `public/research/spcopy109-hit-reference.json`, 900 records, 124 KB); `tools/probes/VillageFightProbe.java` b109- records (spider S, cave spider T, pigman P, `dim off`, `dead 1`, `dim on`) + `tools/verify-spcopy109-legacy.mjs` (`public/research/spcopy109-legacy-reference.json`, 21 records, 245 KB).
- `src/spcopy109-b109.test.js`: 13 tests (seeded `Math.random` through `JavaRandom(109)`).
- Shared files touched: `src/away-commands.js` (not one of the five named, away-only), `src/legacy-creature.js`, `src/mpperf94-fast.js`. Not touched: `main.js`, `ai.js`, `entities.js`, `away-world.js`, `survival.js`.

## Evidence
- Executed (1.7.10 jar, MobHit109Probe on the PlayerDamageProbe real EntityPlayerMP, mob Entity.rand `Random(seed*2654435761+11)`): each hit of zombie, pigman, skeleton, wither skeleton, spider, cave spider on bare, leather and iron: iron wears every piece by 1 per small hit (health lost 1.0 / 1.2 / 1.8 for the zombie on Easy / Normal / Hard). A burning zombie sets fire 2 x difficulty seconds (40, 80, 120 ticks) with the 0.3 x difficulty roll (the port's `zombieFireOnHit` with `JavaRandom` agrees on all 72 burning-zombie records); an unburning zombie and a burning pigman never do (the pigman is fire-immune, `al()` false). Wither skeleton: Wither id 20, 200 ticks, amplifier 0 on every difficulty (the port's `witherHitEffect`). Cave spider: Poison id 19, none on Easy, 140 ticks Normal, 300 Hard (`caveSpiderPoisonTicks`).
- Executed (VillageFightProbe b109-*, player not in the mob's world, dimension -1): the spider, cave spider and pigman keep entityToAttack on him and hit him at 3 and 8 blocks (first hurt around tick 25 to 50); at 20 and 60 blocks none reaches him; a dead placer leaves no entityToAttack; back in the world list at tick 60 the hit still comes (tick about 50).
- Bytecode-read: `yq.n` (fire roll, `al()`), `yl.n` (type 1, Wither 200), `xy.n` (Poison by `ahb.r`), `td.bq` stores any Entity.
- Port-read: the shadow burns down the fire it was set alight with but cannot know whether he stands in water (which would put it out), and the wear replay rolls Unbreaking on the live player's own random. The legacy test counts hits and wear (port rolls differ from the probe's draws, so no tick-exact comparison).

## Verification
- `node --test --test-concurrency=2 src/spcopy109-b109.test.js`: 13 pass, three runs in a row. With `away-commands.js` reverted 4 fail (wear, fire, wither, cave poison + pigman wear); with `legacy-creature.js` and `mpperf94-fast.js` reverted 4 fail (spider, cave spider, pigman hit; poison).
- Related (54 files, list echoed: away-*, spcopy90..109, legacy, spider, pigman, mpperf94, revenge, ai, giant, silverfish, saved-order*, armor): 504 tests, 503 pass; the one failure is `spcopy108-b108.test.js` "the path gives the position on each tick" (unseeded zombie). Flake, also without my change: 5 of 14 runs failed with `away-commands.js` reverted to HEAD~1. Not edited; the same seeding as `spcopy107-b107` (`Math.random` from `JavaRandom`) would fix it.
- No full npm test, no build (no new imports), no browser.

## Seed 118 of spcopy107 (not unexplained any more, measured)
- A far (-60.5) and a dead placer give the identical zombie x at seeds 107 (14.57) and 118 (8.95), while the untraced run gives 11.45 for both. So the far and dead placers are not "pursued like a live one"; they share a divergence from the untraced run that is not a pursuit. Cause, Port-read and inferred (the vx of the zombie is -0.062 in the traced run and 0 untraced): a traced placer is a live or dead body for the blast (`explosion-simulation.js` `placerBody`), which changes the knockback origin of the hit zombie; the push plus the wander is enough to move x by about 3 blocks. The b107 test's x thresholds (x < 10 walked west, x > 11 no walk) are within that noise at some seeds; the test is only deterministic for seed 107. Not fixed.

## Found wrong in the batch 108 list
- "Armor wear, a zombie's fire, wither/poison land on the shadow only" is now carried to the return (see Item 1). The b108 follow-up that legacy mobs ignore the view is closed for spider, cave spider and pigman.

## Follow-ups
- The silverfish and giant (`entities.js` `silverfishThink`, `giantThink`) still compare `target === p` the same way; not changed (out of the item's scope).
- Burn-down on the shadow ignores water; knockback on the live player cannot return.
- Item 3 (Nether Teleporter terrain read with a real chunk provider) not started.
- Browser-only: nothing checked.
