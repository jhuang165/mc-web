# console104 (batch 104) track note

Scope: dedicated server packet records and `/netstat`: a respawn's S21 and tracker spawns, S1F triggers (other `playerOp` ops, the int cap), `/xp` through the server's own experience, the S1F's place in the first update. No probe was added (the checks are bytecode reads of `oi`, `mq`, `mr`, `mw`, `nh`); no browser checks.

## Summary (file by file)
- `src/multiplayer/net-packet-ids.js`: `playerOp` counts only `setGameMode` (S2B); give, clear, kill, effects, enchant, look and the xp ops count nothing (wire only). `xpMark(x, m)` now sets `x.last` (lastExperience): -99999999 on welcome and a same-dimension respawn, -1 on `dimRespawn` and an `addLevels` op. `xpSyncRecords(x, total)` counts one S1F when the server's experienceTotal differs from `x.last`, then stores it.
- `src/multiplayer/server-respawn-chunks.js`: `oldViewUnloads(simulation, playerId)` gives the columns of the old view square (around the real ChunkWatch's mx/mz, existing chunks only).
- `server/server.js`: an `abilities` respawn first counts one S21 per old-view column, then starts the new stream; the per-tick S1F reads `player.experience.total` and is skipped while `player.dead`.
- `src/server-broadcast.js`: `/xp` (`addExperience`, `addLevels` of `playerOps`) applies the change to the server's `p.experience` before sending the wire op, as orb pickups already do. Saves, S1F and the death drop now see it.
- Tests: `src/console104-b104.test.js` (4 tests). `console103-b103` S1F test updated to the new mark API (it encoded the op-based mark, which fired at the int cap: non-native).

## Evidence
- Bytecode-read `oi.a(mw, int, boolean)` 0..33: `mn.a(mw)`, `mn.b(sa)`, then `mq.c(mw)` (PlayerManager.removePlayer) run before the new player is built. `mq.c` walks the square around `mw.d`/`mw.e` and calls `mr.b(mw)` for each PlayerInstance. `mr.b` returns unless the player is in the instance's list (queued chunks count as well), then sends `gx(chunk, true, 0)` (S21 mask 0) if the chunk is populated. The new player inherits the connection (`mw.a = old.a`), so these S21s reach the same client, first in the sequence. The tracker removals queue ids on the old entity's cache, which is never drained: no S13 for the respawner.
- Bytecode-read `mw.i()` (onUpdateEntity): S06 at offset 154, then S1F at 335 (`bG != bT`, then `bT = bG`). `mw.h()` (onUpdate) holds the S13 drain and the S26 bulks (`gz`). `nh` calls `mw.i()` from its C03 handling (three sites). So per update: world tick (S13 drain, S26 bulks), then network (S06, S1F). Item 5: the S1F follows the update's S26 bulks and its S06; the port's tick loop counts S26 then S1F, and `/netstat` keeps counts per id only (`NetStats.write`), so the order cannot be seen. Pinned in this note, no code change needed.
- Bytecode-read (b100 note, `yz.v`): addExperience clamps n to MAX_INT - total, so at the cap the total does not change; with the diff test no S1F follows. Port-read: `Experience.add` does the same clamp.
- Port-read: other `playerOp` ops were counted as S1F by the generic record; none is an S1F natively.
- Port-read: before this batch `/xp` only sent the wire op; the server's `p.experience` changed only through orbs, anvil and enchanting.

## Verification
- `node --test --test-concurrency=2 src/console104-b104.test.js src/console103-b103.test.js src/console102-b102.test.js src/console101-b101.test.js`: 15 pass. With `net-packet-ids.js` reverted, `console104-b104` fails 2 of 4.
- Regression run over 56 test files naming net-packet-ids, server-respawn-chunks, server-broadcast, ServerSocial, playerOp, netstat or `/xp `: 486 tests, 486 pass.
- `npm run build` not run (no browser-loaded file gained an import; `server-respawn-chunks.js` imports `chunkOf` from the file it already imported).
- `server/server.js` hunks are code-read only (no test imports it).

## Found wrong in the batch 103 list
- The "other `playerOp` ops still counted as S1F" and "total saturation" follow-ups were real (fixed here). The op-based `xpMark` of batch 103 is replaced by the lastExperience diff.

## Follow-ups
- Open: a respawner's native re-send of tracked mobs (S0F + S1C, S20, S04) and objects (S0E, S1C, S12). The port's per-viewer mob and object trackers only emit entering and leaving packets, and resetting them would send real spawn rows to a client that keeps its world, so the counts cannot be added without changing the wire. Other players are already counted (b101 `rs` 2).
- `removeEffect` / `clearEffects` ops now count nothing; natively each removal is an S1E (not proven here).
- Dead players' experienceTotal: the port zeroes it at death while native keeps it until the respawn; the S1F is skipped while dead to match.
- Browser-only: nothing visible changes.
