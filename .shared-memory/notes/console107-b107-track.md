# console107 (batch 107) track note

Scope: the chunk gate of the respawner's tracker spawn counts; carts, boats, paintings, frames and knots in the respawn rows and `/netstat`. No probe added (bytecode reads of `mw.h`, `mn.a(mw, apx)`, `my.b(mw)`, `my.a(List)`); no browser checks.

## Summary (file by file)
- `src/multiplayer/server-respawn-chunks.js`: `stepRespawnStream` records `stream.took` (local chunks of the step).
- `server/server.js` (shared): the respawn hook no longer counts the rows at once when the chunk stream exists; each step of the stream counts `respawnSpawnRows(sim, id, took)` after that step's S26 (`countRespawnSpawns`, which also writes the new `vehicles` row message). Without chunk views the old immediate count stays.
- `src/multiplayer/server-respawn-spawns.js`: `respawnSpawnRows(sim, id, cols)` takes the chunk filter and returns `veh` (`{ set, hset }`) too.
- `src/multiplayer/server-mobs.js` (shared, one signature line and one `continue`), `server-object-tracker.js` (one condition): `cols` filter on the entity's chunk (`floor(x/16), floor(z/16)`).
- `src/multiplayer/server-vehicles.js`: `respawnRows(pos, cols)` (carts and boats: join row with S0E, whole S1C, S12; plus the hanging rows).
- `src/multiplayer/server-hanging.js`: `respawnRows`, `markHang` (marks every `hset` record as a join or a change).
- `src/multiplayer/net-packet-ids.js`: `vehicles` now also counts `hset` records (`hangRecords`). This is a new count for every normal track too: painting S10, frame S0E + whole S1C, knot S0E; a changed tracked frame is an S1C of the changed entries; `hdel` is still not counted.
- Test: `src/console107-b107.test.js` (4 tests).

## Evidence
- Bytecode-read `mw.h()` (EntityPlayerMP.onUpdate): takes at most `gz.c()` = 5 chunks from `loadedChunks` (iterator.remove), sends the S26, the S35 of tile entities, then `mn.a(mw, apx)` for each chunk of the batch.
- Bytecode-read `mn.a(mw, apx)` (EntityTracker.func_85172_a): for each entry whose entity is not the player and whose `sa.ah` / `sa.aj` (chunkCoordX / Z) equal the chunk, `my.b(mw)`. So a spawn reaches the player in the tick of its chunk's S26, in that player's update. `my.b(mw)`'s own gate (`o.contains`, then `mq.a(mw, ah, aj)` / forceSpawn, from b103) fails at the respawn tick because the new player's chunks are all still in `loadedChunks` (Bytecode-read `mq.a(mw)` queues them; the add to the tracker follows, b106 read). The per-tick `my.a(List)` re-test finds nothing earlier for the same reason. Range uses lastScaledPosition/32 (`inRange`, b106).
- Port-read: the count is built from the entities' state on that tick (`dryStart`); an entity that died or left range before its chunk's step is not counted. The stream is the same ChunkWatch order as the real one (spiral, 5 columns).
- Port-read: a player changing dimension gets a real new watcher; `columnsFor` + `sees(pid, cx, cz)` gate the mob, object, vehicle and hanging trackers by the sent column and the fresh re-list (b72, b103), so those spawns are already real packets on the chunk's tick. Not re-tested here (Executed: no).
- Bytecode-read `my.b(mw)`: S12 (`hy`) only for entries with velocity updates (carts, boats true; paintings, frames and knots false: the port's hanging range 160 / interval MAX / false, b68), S1C (`hw`) only for a non-blank watcher (frame: item slot 2, rotation slot 3; painting and knot blank). S10 field layout and sizes: Port-read (the table C[16] is the empty-title frame, 19).
- Where each lives in the port: carts and boats `ServerVehicles` (`CartTracker` entries, `vehicles.set`); paintings, frames, leash knots `ServerHanging` (`vehicles.hset`, same message); items and orbs `ObjectTracker` (`itrack`); falling blocks, primed TNT, arrows, thrown entities, fireballs the `dispEnts` lane (`ents` / `trk`). Port-read.

## Verification
- `node --test --test-concurrency=2 src/console107-b107.test.js`: 4 pass. With `respawnSpawnRows` ignoring `cols`, 2 of 4 fail (the per-step tests).
- Regression: 46 files (console*, mppaintings, mpknots77, mpobjects10*, mpvehicles*, mpboat84, mpreach71, object-tracker-vehicles, mptrackers71, mpcadence72, tracker83, abilities10*, mpmaps): 362 pass, 0 fail. `npm run build` not run (`net-packet-ids.js` gained no import; `server-hanging.js` imports `server-cart-track.js`, already in the same node-only lane via `server-vehicles.js`).
- `server/server.js` hunks are code-read only.

## Found wrong in the batch 106 list
- Paintings, frames and knots were not counted by `/netstat` at all (not only for a respawner): `hset` had no record. Counted now.

## Follow-ups
- Open: the `dispEnts` lane (primed TNT, falling blocks, arrows, thrown entities, fireballs) is still counted through the `netObjs` clear, on the first `dispEnts` tick after the respawn with no chunk gate (its rows come from several per-tick snapshots, not a dry entry). `hdel` (hanging S13) is not counted. The old player's own entry, and exact S0E id VarInt widths above 127, as before. A same-chunk set order inside one tick is not the native HashSet order.
- Browser-only: nothing changed on the wire; all counts are /netstat only.
