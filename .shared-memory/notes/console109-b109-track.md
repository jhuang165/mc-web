# console109 (batch 109) track note

Scope: a tracker entity created during a respawn stream in a column the stream has not reached; a hanging entity tracked before the respawn and out of its range; entity id VarInt widths in `/netstat`. Probe added: `tools/probes/Console109Probe.java` -> `public/research/console109-reference.json`. No browser checks.

## Summary (file by file)
- `src/multiplayer/respawn-hold.js` (new, importable): `holdMessage` removes from a `mobs`, `dispEnts.trk` or `tick.itrack` message the packets of an entity whose spawn joined in a column still queued in the respawn stream (and its later packets, and its destroy); `stepRows` removes from a step's `respawnSpawnRows` the entities already counted at their own join, and the `hset` records already in the connection's `hang` set.
- `server/server.js` (shared, three small hunks, code-read only): the import; `writePackets(ws.netRs ? holdMessage(ws.netRs, message, mobWatch(ws).mob) : message, ...)`; `countRespawnSpawns(ws, stepRows(ws.netRs, respawnSpawnRows(...), ws.netHang), ...)`.
- `src/multiplayer/net-packet-ids.js`: `idExtra(id)` (VarInt width minus 1) added to the S0E (thrown/item rows, carts, boats, hanging frames and knots, TNT/fireball rows, fish hooks), S0F, S10 and S11 byte counts.
- `src/multiplayer/server-vehicles.js` (shared, two `setVehicleInfo` calls): the info carries `id: v.id` so a cart's or boat's S0E width is known.
- Test: `src/console109-b109.test.js` (8 tests).

## Evidence
- Bytecode-read (console107 / 108): `mw.h` sends five columns per update then `mn.a(mw, apx)` -> `my.b(mw)`; at the respawn tick every column is still in `loadedChunks`, so an entity in an unsent column is sent once, in its column's update. An entity that dies first gets no S13 (never in the new player's tracking set).
- Port-read: the port's real view holds the column, so its own tracker joined at once and the step listed the same entity again (`respawnRows`): double for the thrown lane (arrows, snowballs, rockets, hooks, falling blocks), mobs, items and orbs. Executed (test): with the hold, one S0E at the step's tick; an entity joining in an already taken column counts at its join and not at a later step; death before the step counts nothing.
- TNT: NOT double. Executed (test 5, real `respawnGate` over the stream): a primed TNT row is gated by `respawnGate` and is not a `respawnSpawnRows` row, so it counts one S0E at the tick its column opens. The b108 follow-up named TNT wrongly.
- Hanging (item 2), Bytecode-read via the entry code of console108 (`EntityTrackerEntry.a()` sends the S13 only to players in its tracked set; a hanging entity out of the respawn range was never added). Executed (test 7): `ctx.hang` (keys the new tracker spawned) already drops its `hdel`, so no S13 and no count, matching native. New: a hanging join in an already reached column added its key to `hang` and the step listed it again: `stepRows` skips it (test 6).
- Item 3, Executed (probe on the real classes, `console109-reference.json`): S0E (`fw`), S0F (`fz`), S10 (`ga`), S11 (`fx`), S0B (`gc`), S0C (`gb`) write the id with `et.b(int)` (a VarInt: +1 byte from 128, +2 from 16384, +3 from 2097152); S12 (`hy`), S1C (`hw`), S1B (`hx`), S04 (`hz`), S1D (`in`) use `writeInt`, 4 bytes at every id (S19, S20, S13, S0D were already counted from console88 or byte reads: ints). Test 8 replays the table through `writePackets`.
- Port-read limit: the port's ids are its own counters (one per kind), not the single native counter, so the width is a proxy; a native server with 200 entities of any kind would already be past 127.

## Verification
- `node --test --test-concurrency=2 src/console109-b109.test.js`: 8 pass, three runs in a row. With `holdMessage` returning its input and `idExtra` zero, 5 of 8 fail (1, 2, 3, 4, 8).
- Regression (63 files: console*, offline87, mppaintings, mpknots77, mpvehicles*, mpthrown84, lanes86, tracker83, mpobjects*, mpboat84, mpreach71, mpdispense*, mpspawners2, portals96, abilities10*): 409 pass, 0 fail. `npm run build` not run (the new module imports nothing; the browser bundle does not load it).
- `server/server.js` hunks are code-read only (`node --check` passes).

## Found wrong in the batch 108 list
- "A thrown entity or TNT ... counted by its own join and again at the step": true for thrown entities (and mobs, items, orbs), false for TNT (see above).

## Follow-ups
- Open: a pre-respawn entity in range but in an unreached column still counts its own moves before the step (native: nothing until the step); only entities that JOIN during the stream are held. A pre-respawn hanging entity out of the respawn range that later comes in range is not counted as a new S10 / S0E (the port's view still holds it as known). Carts and boats joining during the stream are not deduped (no key in the step rows). S1C/S12 ids are fixed-width so nothing to change there.
- Browser-only: nothing on the wire changed; all counts are /netstat only.
