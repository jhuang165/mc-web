# inhabit109 b109 track

## Summary
- Item 1 (save across a restart). `ServerInhabited` (`src/multiplayer/server-inhabited.js`) now takes `saved` rows `[cx, cz, inhabitedTime]` and `save()` writes every chunk with a non-zero flushed value. They live in the world save: `inhabited` in `DedicatedSimulation.save()` (Overworld part) and in `saveNether(n)` (Nether and End, same function), read back through the `ServerMobs` option `inhabited`. Keys are native chunk coordinates (local block + `world.originX/Z`).
- Item 2 (native flush). The view-radius square is gone: the server runs the real `PlayerManager` / `PlayerInstance` port (`player-chunks.js`) over a small chunk-record provider. Per tick it adds new players, runs `updatePlayerPertinentChunks` for the others (a square shifts only after 8 blocks), removes the absent ones, then `updatePlayerInstances` (the `> 8000` walk). The view distance is clamped to 3..20. `ServerMobs.removePlayer` flushes at once (`leave`), because the Nether and End are not ticked while empty. The flush runs in `villageStep` (mq.b's place, after `spawnStep`); `tick()` calls it again (idempotent) for direct ticks.
- Walk clock: `h` is not saved and starts at 0; a dimension keeps passing even when empty, so `h` advances every 8001 ticks. An unticked dimension catches up on its next tick; `host.inhabitedAnchor` (the world's age when the overworld ServerMobs was built) makes the first pass run on the first tick when the world is older than 8000.
- Item 3. Found and fixed: `serverLocalDifficulty` used the window's height as the block-exists limit; native `ahb.d(III)` is `0 <= y < 256` in every dimension, so a 128-high window or the Nether (y 128..255) read local difficulty 0. Nether and End hosts otherwise match native: each dimension has its own PlayerManager (own ServerInhabited), world time and moon phase come from the shared WorldInfo (`aqo.a(long)` is not overridden by aqp/aqq/aqr), the difficulty is the server's. Single-player import: `importJavaRegionArea` now sets `record.inhabited` to the mean InhabitedTime of the converted chunks (Overworld record; dimension records skipped). Export already wrote `record.inhabited` to every chunk.
- Files: `src/multiplayer/server-inhabited.js` (rewritten), `server-mobs.js` (option, anchor, `inhabitedStep`, `villageStep`, `tick`, `removePlayer`), `simulation.js` (2 small hunks: option, save), `server-nether.js` (2 small hunks), `region-import.js` (3 lines), `mobrec108-b108.test.js` (first test), `inhabit109-b109.test.js`. `server/server.js` not touched (the world.json save path carries the field).

## Evidence
- Bytecode-read (javap, 1.7.10 jar): `mq.b` (updatePlayerInstances: `mt.I() - h > 8000` then `h = now`, each `mr.b()` then `mr.a()`; empty player list and no respawn unloads all), `mr.a(mw)` (previousWorldTime = total time when the list is empty), `mr.b(mw)` (adds before the instance is dropped), `mr.a(apx)` (`apx.s += now - g; g = now`), `mt.b` order (SpawnerAnimals aho.a before mq.b, villages after), `ahb.B(III)` and `ahb.y`, `ahb.d(III)`, `aqo.a(long)`. AnvilChunkLoader's `InhabitedTime` was read in chunk-nbt.js (existing, round-trips).
- Executed: the PlayerInstance / PlayerManager rules in `chunk-provider-reference.json` ('inhabit' record, replayed by `chunk-provider.test.js`); no new probe (nothing new to record beyond bytecode).
- Port-read: persistence of the whole map in world.json (native writes a chunk's value on unload or when the chunk needs saving; an unmodified loaded chunk may not be written at an autosave); per-tick player position instead of per-packet; `host.ticks` standing for getTotalWorldTime; the single-player mean.
- `server.js` lines: none changed.

## Verification
- `node --test --test-concurrency=2 src/inhabit109-b109.test.js src/mobrec108-b108.test.js`: 8 + 32 pass (new file run three times in a row: 8/8 each).
- 23 server files (mpnether*, console88/89, mpspawn*, mpmobs*, mpend*, mpchunks71, mpadmin*, mpwither, mpvillage, mobrec108, inhabit109, mpobjects96/107): 193 pass. Import files (region-import, regionimport76, world-import, whole-save-import, save-folder-import, region-export, imported-whole-save-dims): 45 pass.
- Fails without the fix by construction (the old class has no `saved`/`save`, no `leave`, and clamps nothing); not reverted. `npm run build` and full `npm test` not run; `server-inhabited.js` now imports `player-chunks.js` and `chunk-store.js`, neither reaches a `node:` built-in, and it is not imported by browser code.
- Accident: one targeted command with an empty file list started a full `node --test`; I stopped it at once (my own task) and discarded its output.

## Found wrong in the batch 108 list
- "Nether and End hosts use their own ServerInhabited": correct. Not listed: the 128-high window / Nether read local difficulty 0 above y 127 (fixed).
- `mobrec108-b108.test.js` first test used view radius 2 and a jump of 5 chunks: not native (radius clamps to 3, shift needs 8 blocks); rewritten with radius 3.

## Follow-ups
- Open: single-player keeps one counter for the 8 x 8 window (per-chunk values are not modelled; whole-save import reads only the spawn area's chunks; Nether and End records are not given one). Per-packet position update and the "needs saving" rule of the native chunk save are not modelled. Not recorded: an executed run of a PlayerManager across a save and reload.
- Browser only: none.
