# mobrec107 b107 track

## Summary
- Item 1 (closed, native, no code change): the fireball's fire. `Explosion.explosionRNG` (`agw.j`) is an unseeded `new Random()` in `agw.<init>`; the port's `Math.random`-seeded stand-in in `explosion.js explosionOutcome` draws in the native order and count (see Evidence). `Entity.rand` of the ball (`fireball-splash.js`) is likewise an unseeded `new Random()` in `sa.<init>`. Nothing to fix; the random values themselves cannot be matched natively.
- Item 2a (bow enchantments on mob arrows, closed, no divergence in the arrow rules): 13 executed per-tick records `b97mr-bow107-*` (`public/research/enderman-wolf-b107mr-bow-reference.json`, 1.6 MB): Power III, Punch II, Flame I, Power II + Punch I + Flame I (open, near, Hard, Easy), a wither skeleton holding a bow (open, near, with a melee hit), two skeletons. Power/Punch/Flame damage, knockback, burning and the burn's hurt window all replay.
- Item 2b (wither skeleton): melee, the Wither effect (200 ticks, amplifier 0) on a hit, the 0.72 x 2.34 box and fire immunity were already executed (b93 `wskel-*`: `b93mr-wskel-fight-9521` shows effect [20, 200->188, 0] on the player). New: the wither skeleton DOES shoot in 1.7.10 when it holds a bow (`yl.bZ` picks the bow task from the held item alone, no type test); records `b97mr-bow107-wither-*`. Found and fixed one port bug: its arrow started at the 1.8-box eye height.
- Item 2c (spider jockeys, closed, no divergence): 12 executed per-tick records `b97mr-jock107-*` (`enderman-wolf-b107mr-jockey-reference.json`, 1.9 MB): jockey open / near / Hard, spider killed (skeleton freed), rider killed, lit (spider neutral), lit after a hit, daylight burn of the rider, a wall, a wither skeleton rider, two jockeys, creative toggle. Mounting is the `ride` op (`Entity.mountEntity`); spawn rolls of `EntitySpider.onSpawnWithEgg` were already executed (`mob-riding-reference.json`).
- Files: `src/bow.js` (one line: `skeletonShoot` eye height of a wither skeleton = 2.34 * 0.85; imports `WITHER_SKELETON_STATS`), `src/enderman-wolf-replay.js` (types 1 2 7 8 9, `ride` op, `reference107` / `reference107j`, the arrows' hit comes after the player's countdown), `tools/probes/EndermanWolfProbe.java` (`B107`: riders are skipped at their own list place, the `ride` op, types 1 2 7 8 9), `tools/probes/EndermanWolfScenarios.java` (`run107`, `run107j`), `tools/verify-endermanwolf.mjs` (`EW_B107=1` bow, `EW_B107=2` jockey), `src/mobrec107-b107.test.js`.
- Shared files touched: only `src/bow.js` (one line plus an import). None of `entities.js`, `ai.js`, `combat.js`, `explosion.js`, `main.js`.

## Evidence
- Bytecode-read `agw` (Explosion): `j` (explosionRNG) is `new Random()` at offset 16-23 of `<init>`; doExplosionB's fire loop (offsets 551-684) reads `getBlock(x,y,z)` then `getBlock(x,y-1,z)`, then tests material == air, `below.isOpaqueCube()` (`aji.j`), and only then `j.nextInt(3)`; it runs over the same ray list whether or not blocks smoke. The port's `get(...) === 0 && opaque(below) && own.nextInt(3) === 0` has the same short-circuit order and the same list order.
- Bytecode-read `yl` (EntitySkeleton): `bZ()` removes both attack tasks, then adds the bow task when `getHeldItem().getItem() == Items.bow`, else the melee task (priority 4). `a(sv, F)`: arrow `zc(world, this, target, 1.6, 14 - difficulty * 4)`, Power/Punch levels from the held stack, damage `f * 2 + gaussian * 0.25 + difficulty * 0.11F`, then `+ power * 0.5 + 0.5`, Punch via `setKnockbackStrength`, `setFire(100)` for Flame or `getSkeletonType() == 1`, then `random.bow`.
- Executed (real 1.7.10 classes, seeded Entity.rand per mob and per arrow, one per-tick row each): all 25 new records replay with no divergence on position, health, target, Entity.rand draws, sounds, player damage, motion, food, effects and every arrow in flight.
- Executed, found wrong: `wither-10710/10711/10712` diverged at the first arrow: native arrow y 2.0127 against 1.629 (wither skeleton eye height 2.34 * 0.85 = 1.989; the port used the 1.8 box). Fixed in `bow.js`.
- Harness fix (replay only, no game code): the arrows are spawned after the player joined the list, so the player's hurt countdown runs before their hits in the same tick (native World.updateEntities order); the replay ticked arrows before the countdown. Found by `flame-10705` (a hit one tick after a burn tick: native full hit with knockback, the replay saw a partial hit). The game's own order is `EntityWorld.tickMobs` (player turn counts down in the walk), unchanged.
- Port-read: the port's `syncCombatTask` reads the held item id only, so a wither skeleton with a bow already took the ranged task; `bowEffects` takes Power/Punch/Flame (and the wither fire).

## Verification
- `node --test --test-concurrency=2 src/mobrec107-b107.test.js`: 34 pass.
- Replay importers (mobrec93 to 106, the `mobrec107` file): 453 pass. Village-fight and `bow.test.js`: 482 pass. Tests that import `bow.js` or `wither-skeleton.js` (49 files): 469 pass.
- Fails without the fix: with `bow.js` reverted the three `wither` record tests and the eye height test fail (4 fail, checked).
- `npm run build` not run (the only runtime change is one line in `bow.js` and an import of `wither-skeleton.js`, which `entities.js` already imports in the browser bundle).

## Found wrong in the batch 106 list
- "wither skeleton arrows ... have no record": they exist natively only when a bow is held (spawn gives the stone sword, `/summon` or NBT may give a bow); the port's arrow origin was wrong for them (fixed).

## Follow-ups
- Open: skeleton in the dark and spawn paths (spawn-time bow roll, enchanted bow roll `addRandomEnchantment` on a spawned skeleton's bow is port-read only), mob arrows hitting a mob victim with Punch/Flame (port-read: `Arrows.damageTarget` mob branch), jockeys across a chunk edge or in the Nether spawn roll.
- Browser only: the rider's pose and the held bow of a wither skeleton.
