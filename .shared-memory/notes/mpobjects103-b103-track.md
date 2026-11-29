# mpobjects103 (batch 103): hanging entities gated on the sent column, S13 one tick later, S19 leads the tracker packets

Branch `batch103-mpobjects103`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/multiplayer/server-hanging.js`**: (1) a painting, item frame or knot starts tracking for a player only when `chunkViews.sees` the entity's column (`sent()`); a key already tracked stays tracked (no un-track on unload). (2) Every `hdel` (entity gone, or left at a re-list) waits one `track()` in `view.late` (`settle()`); a key tracked again meanwhile is not deleted. Both the plain and the b88 `trackOne88` paths.
- **`src/multiplayer/server-mobs.js`** (shared): `putStatuses()`. S19 for the players tracking the mob now goes in front of the tick's tracker packets (after the leading S13 flush); a mob whose spawn is in the same pass keeps its status behind the spawn. Before, every S19 followed all other packets of the tick. `outs` rows carry `lead` (count of flushed destroys).
- **`src/mpobjects103-b103.test.js`** (5 tests).
- Old tests changed (they encoded the same-tick S13, non-native): `mppaintings-b68.test.js` (knot hit: hdel one send later), `mpobjects102-b102.test.js` (re-list hdel one send later).

## Evidence
- Item 1, Bytecode-read `my.b(mw)` (updatePlayerEntity): in range and not in `o`: `d(mw)` (`mq.a(mw, sa.ah, sa.aj)` = isPlayerWatchingChunk) or `sa.n` (forceSpawn). The jar's only `putfield sa.n` is `oi.a(mw, nbt)` for a login "Riding" entity, so hanging entities are chunk-gated. Entries already in `o` return at offset 92 (never un-tracked for an unwatched column; only range, `648..680`). Creation: `mn.a(sa, int, int, boolean)` ends in `my.b(world.playerEntities)` at once.
- Item 2, Bytecode-read: `my.a()` (sendDestroyEntityPacketToTracked, entity removed) and `my.a(mw)` (removePlayerFromTracker) both call `mw.d(sa)`, which for a non-player adds the id to `bN` (destroyedItemsNetCache) and sends nothing; the player's onUpdate flushes it. Removal itself: `ahb.h()` (updateEntities) removes a dead entity in the same world pass (`mp.b(sa)` -> `mn.b(sa)`), spawn is immediate (`ahb.d(sa)` -> `mp.a(sa)` -> `mn.a(sa)`). Port rule = the existing default player-first order (S13 one tick later; mobs `later`, vehicles `leaving`). The spawn side is native already (immediate at spawn). Not executed (no probe).
- Item 3, Bytecode-read: `mt.a(sa, byte)` (WorldServer.setEntityState) -> `mn.b(sa, ft)` -> `my.b(ft)` sends at once to every player of the entry. MinecraftServer's world loop: `mt.b()`, `mt.h()`, `mn.a()` per world, the network tick `nc.c()` after all worlds (ms offsets 153/190/246, 301). So S19 made in the loop (or the previous network phase) precede the tick's tracker packets. Packet orders inside the tracker (S12 / S18 / S1C / S04 / S20) were fixed in b49..b61 and are not touched. S0B and the other immediate packets: not checked (see follow-ups).

## Verification
- `node --test --test-concurrency=2 src/mpobjects103-b103.test.js`: 5 pass. Reverted `server-hanging.js` + `server-mobs.js`: 1 pass, 4 fail.
- 37 neighbour files (mp*, tracker83, offline87, mobpackets89, serverprops-b69 ...): 359 tests, first run 2 failures (the two old tests above), then `mppaintings-b68 + mpobjects102 + mpobjects103`: 21 pass, 0 fail.
- No full suite, no build (no import changes), no browser.

## Found wrong in the batch 102 list
- Nothing wrong; the follow-ups were right. "S13 delayed one tick on spawn" is not a thing: spawn is immediate, only the destroy flush waits.

## Follow-ups
- A status of a mob that joins the view via relist in the same pass keeps its place behind the S0F; natively it would not be sent to that player at all (it was not in the entry's set at event time).
- S19 made in the network phase vs the world loop are not distinguished; an S13 flush that is later than the player's slot (entity removed after the player's update in the loop, flushed the same tick) is not modelled for hanging (port-wide default).
- S0B animations, S04 and S1C of other entries relative to the loop's S19 not re-checked.
- Not tested in a browser: client copy removal timing.
