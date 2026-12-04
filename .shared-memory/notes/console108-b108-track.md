# console108 (batch 108) track note

Scope: the chunk gate of a respawner's thrown-entity, falling-block, TNT and fireball spawn counts; the removed hanging entity's S13 in `/netstat`; spawns after a dimension change. No probe added (bytecode reads already in the batch 107 note: `mw.h`, `mn.a(mw, apx)`, `my.b(mw)`); no browser checks.

## Summary (file by file)
- `src/multiplayer/thrown-tracks.js`: `ThrownEntry.emit` collects into `dry` (TrackerEntry.dryStart); `ThrownTracks.respawnRows(pid, pos, cols)` returns `{ i, k, p, sh? }` rows (S0E, whole S1C, S12 where the kind sends velocity) for every entry the watcher tracks, in range of `pos`, whose chunk is in `cols`. Covers arrows, snowballs, eggs, pearls, potions, XP bottles, rockets, eyes, hooks and falling blocks (all `thrownList`).
- `src/multiplayer/server-dispense.js` (one method): `respawnRows(pid, pos, cols)` over the Overworld lanes. `src/multiplayer/server-respawn-spawns.js`: `objs` now holds the item/orb rows plus these, so the existing per-step `countRespawnSpawns` counts them on the tick of their chunk's S26.
- `src/multiplayer/server-respawn-chunks.js`: `respawnGate(stream)` (a column is open when it is not queued beyond the five the coming S26 takes; the `dispEnts` message is sent before that tick's `stepRespawnStream`) and `rowGate(sim, pid)` (the `sees` test, for every other case).
- `src/multiplayer/net-packet-ids.js`: `dispEntRecords` skips a NEW row (primed TNT, fireballs, skulls, golem balls: the `ents` snapshot rows) when `ctx.gate(x, z)` is false, and leaves it out of `ctx.objs` so it is counted when the gate opens. `hangDeletes`: `vehicles` counts each `hdel` key as an S13 id in the player's destroy queue (`queueDestroys`, late = already held to the flush); with `ctx.hang` (keys spawned for a respawned connection) only those ids.
- `server/server.js` (shared, five small hunks): import; `ws.netHang = new Set()` at a respawn; `hang` passed to `vehicles` counts (respawn and normal); `gate: respawnGate(ws.netRs) ?? rowGate(...)` for `dispEnts`. Code-read only.
- Test: `src/console108-b108.test.js` (6 tests).

## Evidence
- Bytecode-read (console107 note): `mw.h` sends at most 5 chunks per update, then `mn.a(mw, apx)` -> `my.b(mw)` for each entry in them; `my.b(mw)` has the `o.contains` / `mq.a(mw, ah, aj)` chunk test; `EntityTrackerEntry.a()` / `a(mw)` -> `EntityPlayerMP.func_152339_d` queues the S13 id (console93/95). The hanging entity's removal is the same tracker S13 as any other entry's (Bytecode-read via those; the port's hanging track settles it with the flush order of mpobjects106).
- Port-read, found while tracing item 1: the thrown lane (`ThrownTracks`) keeps its watcher across a respawn, so before this track a respawner was counted NO spawn for arrows, thrown entities, rockets, hooks or falling blocks; only the `ents` rows (TNT, fireballs, skulls, golem balls) were counted, on the first `dispEnts` after the `netObjs` clear with no chunk gate. Both lanes now count on their chunk's S26 tick.
- Item 3, Port-read, one entry per kind after a dimension change (`columnsFor` empties the view, the stream sends columns later, `sees(pid, cx, cz)` follows `entry.sent`): mobs (`watcher.watch.gate`, server-mobs.js:234), items and orbs (`ObjectTracker.watches`), carts and boats (server-vehicles.js:439), paintings, frames and knots (`ServerHanging.sent`), thrown lane (`ThrownTracks.watches`), other players (`ServerPlayerTracker`) all already tested `sees`. The one ungated lane was the `ents` snapshot rows after the `dimRespawn` `netObjs` clear: fixed by `rowGate`. Executed: the new test runs the arrow lane and a TNT row through the real `chunkViews.sees` before and after the columns stream in.
- Not executed: no native probe. The S26 gate of the respawner's count is a hypothetical stream (the port's client keeps its world), as in b103/b107.

## Verification
- `node --test --test-concurrency=2 src/console108-b108.test.js`: 6 pass. With `net-packet-ids.js` reverted to 8a6f01f45, 4 of 6 fail (2, 4, 5, 6).
- Regression A (49 files: console*, lanes86, mpthrown84, mppaintings, mpknots77, mpobjects*, mpvehicles*, sptrack87, tracker83): 317 pass, 0 fail (run before the `rowGate` commit). Regression B (40 files naming dispEnts, netObjs, respawnSpawnRows, mpstream, dimRespawn, ThrownTracks): 284 pass, 1 fail: `offline87-b87` "every message type server.js reads" matched my `m.type === 'vehicles'` in `countRespawnSpawns` (regex on server.js text); rewritten as `'hset' in m`, then offline87, console107 and console108 rerun: 18 pass, 0 fail.
- `npm run build` not run (no new imports in browser modules; `net-packet-ids.js` and `thrown-tracks.js` gained none).

## Found wrong in the batch 107 list
- "Primed TNT, falling blocks, arrows and thrown entities are counted on the first dispEnts tick": true only for TNT, fireballs, skulls and golem balls. Falling blocks, arrows, thrown entities, rockets and hooks were not counted at all after a respawn.

## Follow-ups
- Open: a thrown entity or TNT created while the respawn stream is still running in a not-yet-streamed chunk is counted by its own join and again at the step (the port's real view already holds the column); same for mobs in b107. A hanging entity removed before the respawn stream reached its chunk is not counted (correct); one that was tracked before the respawn and is out of the respawn range is not either. The old player's own entry, S0E id VarInt widths above 127, same-chunk HashSet order as before.
- Browser-only: nothing changed on the wire; all counts are /netstat only.
