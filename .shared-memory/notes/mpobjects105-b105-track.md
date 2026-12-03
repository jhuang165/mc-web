# mpobjects105 (batch 105): S04 before the same mob's loop S19, network-phase S19 and the crit S0B ahead of the loop packets, `looked` watcher by entity order

Branch `batch105-mpobjects105`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/multiplayer/server-mobs.js`** (shared): `tick()` records `loopFrom` (the status counter at `beforePass`); `putStatuses()` splits each status into network-phase (stamp <= loopFrom) and loop-time. Loop status: the mob's S04 rows of this tick (not for a mob spawned in the pass) move in front of it. Network-phase statuses go to the very front of the player's rows (ahead of the S13 flush) and set `player.mobNetLead`. A `looked` watcher (tried at its own slot) keeps a loop status only when `entry.seq > watcher.seq` (entity updated after it).
- **`src/multiplayer/server-crit-fx.js`**: `mobsAndCritMessages(player)` returns the `mobs` message split after the network-phase rows, then the `pfx73` S0B messages (taken off `dispOut`), then the rest.
- **`server/server.js`** (shared, 2 lines): imports it and sends those messages instead of one `mobs` message (code-read only; not importable by tests).
- **`src/mpobjects105-b105.test.js`** (4 tests).

## Evidence
- Item 1, Bytecode-read (b88/b104 notes): `sv.h` sends the S04 at the start of the mob's own update, loop phase, so it precedes a status that mob gets later in the same update. Port-read: S04s were tracker packets (after all statuses). Not executed. Limit: a mob with a gear change and no status keeps its S04 in the tracker flush, since the port has no per-entity slot for statuses of other mobs.
- Item 2, Bytecode-read (b104 `yz.r`): S19 2 then S0B 4/5 in the C02 handling, before the next loop; so also before the player's S13 flush at its loop slot. Port-read: hits run in `simulation.input` before the tick, so their statuses carry a stamp <= `loopFrom`. Not executed.
- Item 3, Port-read (`serverStep`: `en.seq < w.seq` -> tried at the watcher's slot after the entity updated): older entities updated before the player, so their loop statuses precede its entry into the set.
- Item 4: not modelled; see the b104 note (no shared entity-list order between hanging entities and players). Unchanged.

## Verification
- `node --test --test-concurrency=2 src/mpobjects105-b105.test.js` plus the three older mpobjects files: 15 pass. With `server-mobs.js` reverted: 1 pass, 3 fail (the new `server.js`-side helper test passes alone).
- 46 neighbour files (mp*, tracker*, mobpackets*, offline* naming mobStatus / mobPackets / pfx73 / server.js) + new file: 380 tests, 379 pass; `mobpackets91-b91` "executed gated pass" failed once under load and passed rerun alone (flake, untouched).
- No full suite, no build, no browser.

## Found wrong in the batch 104 list
- Nothing.

## Follow-ups
- S04 of a mob without a status vs other mobs' loop statuses; the `looked` rule uses entry seq as the entity-list order (same approximation as the S0F copies).
- Hanging S13 flush slot (item 4).
- `server.js` split: code-read only. Browser-only: client handling of two `mobs` messages in one tick.
