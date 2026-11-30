# spcopy104 (batch 104): single-player TNT after a respawn keeps the old body; Teleporter terrain read re-measured; autosave audit

## Summary
Does not claim full parity.
- `src/explosion-simulation.js` `applyExplosion`: new request field `placerBody` (the old EntityPlayerMP). When set: the mob rows run with the body's position (knockback origin, `mobs.damage` x/z) and `survival` (held-item Looting) and `deadAttacker: true` (no revenge target, existing b90 path); the non-living rows take the body's Creative flag; the new player, if hurt, is knocked back from the body's position; a chained TNT block keeps `placerBody`. Without a body nothing changes.
- `src/entity-simulation.js` `tickOneTnt`: passes `entity.placerBody` into the explosion context.
- `src/main.js` (3 tokens, code-read only, not importable): `giveDeathBody` also sets `e.placerBody ??= body` on every primed TNT with `placer === "player"` (same function that already hands the body to balls, potions and arrows, both for a Nether/End death and for the Overworld respawn); `explodeAt` destructures `placerBody` and forwards it.
- `src/spcopy104-b104.test.js` (4 tests).

## Evidence
- Bytecode-read (b90 credit90, b103 credit103, not re-read): `xw` stores the placer entity at construction and never re-points it; `agw.c()` returns it; after the respawn that object is the old `EntityPlayerMP`. The server copy already does this (`server-survival.js` line 235, `deadBody`).
- Port-read, already native (item 1 list): snowballs, eggs, pearls, potion bottles and arrows in flight (`giveDeathBody`, b92 to b94, with Nether/End stash records); a burning arrow's TNT placer on the server (b103); a fishing hook dies with its owner. Fire charges: no player-thrown fire charge exists in 1.7.10 (only dispensers and ghasts; a dispensed charge has no owner).
- Not covered, same as before: TNT in another dimension's stash is saved as records (placer is not saved, as natively where `EntityTNTPrimed` writes no placer), so a TNT left in the Overworld while dying in the Nether has placer null after travel in the port; natively the entity stays loaded with its placer. Pre-existing, not changed.

## Item 2: Nether Teleporter terrain read (verdict: still cannot move safely)
Re-read `TerrainPeek.column` -> `DimensionWorld.peekChunk` (terrain only, no population, cached). The worker columns are fully populated, so feeding them to the Teleporter would change what `makePortal` reads (populated lava, glowstone, quartz, fire vs the terrain-only column the port uses for the pick), and I have no native record of which neighbours are populated when the Teleporter reads (`Chunk.populateChunk` needs the +x/+z neighbours). Searching for an existing portal does not read terrain at all (`searchGet`, saved portal columns only). Measured now with node on the loaded shared machine (`/tmp/b104-spcopy/hell.mjs`): first column 18 ms (noise tables), 9 columns 45 ms (5 ms each, about 2 ms each when the machine is idle, b103). A pick or `makePortal` reads 1 to 9 columns, so 5 to 50 ms worst case inside `runSteps` (yields between columns, behind the loading screen). Executed (timing only); the safety claim is Port-read.

## Item 3: autosave and what keeps ticking on a LAN-opened world
- Autosave: native `MinecraftServer.v()` (Bytecode-read, offset 186 to 214): when `tickCounter % 900 == 0` it runs `oi.j()` (save player data) and `a(true)` (saveAllWorlds, including `WorldServer.saveAllChunks` which queues the unloads outside the spawn area). The port models the unload effect on the server tick counter (`away-world.js` line 346, `(tickBase + ran + 1) % 900`, tickBase = `a.ticks0`), so it stops while the world is paused, like the native tick which `bsx.u` skips when paused. The 5 s wall-clock `save()` in `main.js` (line 4826) is a browser durability write with no gameplay effect: it does not unload chunks. Already native for what is observable; not changed.
- LAN-open pause: `screen-pause.js` `gamePaused` already returns false for every screen except credits when `lanPublic` (native `bao.V()` only pauses a single-player integrated server). Already native, Port-read (b101).

## Verification
- `node --test --test-concurrency=2 src/spcopy104-b104.test.js`: 4 pass; with `explosion-simulation.js` and `entity-simulation.js` reverted 2 fail (blast from the body, tickOneTnt forwarding).
- Related (33 files naming explosion-simulation or entity-simulation, list echoed, non-empty): 269 tests, 269 pass, 0 fail. No build (no new imports), no full npm test, no browser.

## Found wrong in the batch 103 list
- credit103 follow-up "needs a `main.js` body swap": no swap needed; the same `giveDeathBody` tagging used for arrows and balls is enough, with the logic in importable modules.

## Follow-ups
- Browser-only: a lit TNT, die, respawn, watch the blast push a mob from the death spot and give no revenge.
- TNT in a stashed dimension loses its placer across travel (see above).
- Teleporter Nether terrain stays on the page thread; needs a native record of populated chunks at read time before moving it.
