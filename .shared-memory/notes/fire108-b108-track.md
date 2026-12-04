# fire108 b108 track (batch 108, 2026-12-03)

Branch `batch108-fire108` in `wt108-fire`, cut from 8a6f01f45 (0.136.0). No predecessor note of its own (read `handoff_fire_port.md`, `nether-blocks-track.md`, `public/research/fire.md`). Does not claim full parity.

## Summary
- `src/fire.js`: `isBlockHighHumidity(world, x, z)` (new export) and the `Fire` adapter's `humid` now read `world.biomeAt(x, z).rainfall > 0.85f` per column; it was `() => false`. A world with no `biomeAt` (the finite presets) stays dry. One adapter serves every world, so the single-player game (`main.js`), the dedicated server (`simulation.js`), the Nether and End (`server-nether.js`) and the away run (`away-world.js`) all get it with no change at their `new Fire` lines. A comment on `RANDOM_TICKS` says it is the standalone loop's set only.
- `src/multiplayer/server-nether.js`: the Nether and End `Fire` read `sim.difficulty` (it kept a fixed Normal; only the Overworld fire followed it, through `ServerLightning`).
- `src/away-world.js`: the away run's `Fire` reads `cmds.state.difficulty` (a `/difficulty` the run executed), else `plan.difficulty`, else Normal (it kept a fixed Normal).
- New: `tools/probes/Fire108Probe.java`, `public/research/fire-humidity-reference.json` (69 KB), `src/fire108-b108.test.js`.
- Shared files touched: `src/fire.js`, `src/multiplayer/server-nether.js`, `src/away-world.js`. Not touched: `main.js`, `simulation.js`.

## Evidence
- Executed (Fire108Probe on the 1.7.10 jar, reusing FireProbe's World stub): all 61 non-null BiomeGenBase slots, rainfall and `isHighHumidity` (ahu.f) and `World.isBlockHighHumidity` (ahb.z). Humid slots: 6 swampland, 14 mushroom island, 15 mushroom shore, 21 jungle, 22 jungle hills, 134 swampland M, 149 jungle M. Jungle edge (0.8), forest, taiga and roofed forest (0.8) are not humid. The port's `java-biomes.js` rainfall equals the jar's for all 61 slots.
- Executed: `BlockFire.updateTick` on a 14-block wood fixture, 61 slots x ages 0 and 3 x 6 seeds = 732 records (setBlock / setBlockToAir / metadata / schedule calls plus the next Random draw). The port's `updateTick` through the real `Fire` adapter and a `World` with a biome map reproduces all 732, so the age step, burn-out, the -50 on the six tryCatchFire chances and the halved spread chance are right per biome. Humid and dry records differ in at least 6 of 12 pairs (jungle vs plains).
- Executed: private `BlockFire.tryCatchFire` over 400 rolls: chance 300 (dry) burns 29 (age 0) and 30 (age 8), chance 250 (humid) 34 and 34; the port matches the counts.
- Bytecode-read: alb.a(ahb,...) loads `ahb.z(x, y, z)` once, `h = humid ? -50 : 0`, passes 300/250/300 + h to tryCatchFire, and halves the spread chance. ahb.z is `getBiomeGenForCoords(x, z).f()`.
- Bytecode-read, already native in the port (no change): `doFireTick` read first (alb.a offset 6); `flag` = netherrack below (ajn.aL) or, when `ahb.t instanceof aqr` (WorldProviderEnd), bedrock below (ajn.h); the rain test uses `canLightningStrikeAt` for (x,y,z), (x-1,y,z), (x+1,y,z), (x,y,z-1), (x,y,z+1) by column; StaticLiquid (ant) lava ignition has no doFireTick read (string absent from ant); `BlockFire.onBlockAdded` (alb.b) returns early when `dimensionId <= 0` and `BlockPortal.func_150000_e` lights a portal, which `NetherLive` (`nether-portal-live.js`) does for dimension != End after Fire's own hook.
- Bytecode-read: difficulty. BlockFire's spread chance and EntityLightningBolt read `ahb.r` (World.difficultySetting), one value for every WorldServer (setDifficultyForAllWorlds).
- Port-read: `BlockFire`'s constructor calls `setTickRandomly(true)` (alb.<init> invokes aji.a(Z)). Every running world sets `sharedRandomTicks = true`, so fire's random ticks come from `Weather.tickChunk` and `world.js` `ticksRandomly`, which already lists FIRE and LAVA; the `RANDOM_TICKS` set in fire.js is only the tests' standalone loop. The parity.md wording "approximated random-tick set" is stale for the game path.
- Port-read: single player's `main.js` already sets `fire.L.difficulty` from the settings (hardcore included).

## Verification
- `node --test --test-concurrency=2 src/fire108-b108.test.js`: 7 of 7 (about 19 s; the 732-record replay builds a World per record).
- With the three source files reverted to HEAD the file fails (it imports `isBlockHighHumidity`); with only `server-nether.js` reverted the Nether difficulty test fails (7 of 8 at that point). The away-run difficulty change has no test: the run's Random also feeds the mob walk, which reads the difficulty, so a Peaceful-versus-Hard comparison passes without the fix. It is code-read only.
- Related files, concurrency 2: fire, nether-fire-b80, fire85-b85, dimension-ticks, away-world, mpnether3-b63, world-tick, ring-random-ticks, plus fire108: 109 of 109. mpnether2-b62, away-tick-tree, away-commands, streaming-world, java-world, random-persistence, tick-tree-runtime, tick-tree, scheduled-ticks, block-sweep, simulation-replay: 82 of 82. No full `npm test`, no build (no import changed), no browser.

## Found wrong in the batch 107 list
Nothing listed; found wrong in older notes: `public/research/parity.md` fire row says "humidity ignored" and "approximated random-tick set" (stale now; the lead may reword), and `fire.js` said the presets are the only worlds ("all drier than 0.85") although streamed worlds have a biome map.

## Follow-ups
- The away run runs no random block ticks at all (`away-world.js` never sets `weather.blockTick`), so a fire there advances only on its scheduled ticks; the native world also adds fire's random ticks. Not part of this scope (it covers every random-ticking block).
- The server's hardcore Hard override is not applied to `sim.difficulty` for fire (single player applies it through `worldDifficulty`); not checked.
- Fire over netherrack and End bedrock are probed in `dimension-ticks-reference.json`; the portal-lit path skips Fire's support check natively but the port runs it first (same result: the portal fills the cell). Port-read only.
- Browser-only: nothing seen in a browser (jungle fire spread rate by eye).
