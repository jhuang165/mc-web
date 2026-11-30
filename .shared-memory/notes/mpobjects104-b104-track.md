# mpobjects104 (batch 104): S19 never sent to a player who joins through the same pass's re-list; S0B / S04 / S1C order re-checked; hanging S13 flush slot recorded as not modellable

Branch `batch104-mpobjects104`. Target 1.7.10; no claim of full parity.

## Summary
- **`src/multiplayer/server-mobs.js`**: each queued status (`status()`, `noteStatus()`) carries `pre`, a copy of the entry's player set at the moment setEntityState ran (`setNow()`; null when the entry does not exist yet, a new mob). `putStatuses()` skips a player who is in the set now but not in `pre`, unless that player was tried at its own slot this pass (`watcher.looked`). A mob made in the pass keeps its status behind its S0F as before.
- **`src/multiplayer/server-mob-entries.js`** (1 line): `serverStep` stamps `w.looked = tick` on the watchers it tries at their own slot (joining or fresh columns).
- **`src/mpobjects104-b104.test.js`** (2 tests).

## Evidence
- Item 1, Bytecode-read (b103 notes: `mt.a(sa, byte)` -> `mn.b(sa, ft)` -> `my.b(ft)` sends to the entry's current `trackingPlayers` at once; the world loop runs `mt.h()` before `mn.a()`): a player added to the set by the tracker pass was not in it at event time. A player tried at its own onUpdate slot (`my.b(mw)` from `mw.h`, the existing `look` list) is in the set for entities updated after it, so it keeps the status (Port-read; the port does not know the per-entity slot, so every `looked` watcher keeps it). Not executed.
- Item 2, Bytecode-read `yz.r(sa)` (attackTargetEntityWithCurrentItem): `sa.a(ro, F)` (attackEntityFrom, S19 2 inside) at offset 211, the crit `yz.b(sa)` (-> `mw.b`, S0B 4) at 309, `c(sa)` (S0B 5) at 321, all in the network phase of the previous tick, before the next tick's loop and tracker pass. S04: sent at once by `sv.h` at the start of that mob's update (b88 note), loop phase. S1C: the tracker pass (`my.b()`).
  - Native: hit S19 2 < S0B 4/5 < S04 and loop statuses < tracker S1C/S12/S18.
  - Port: S19 leads the tracker packets (right), S04 is a tracker packet (queued at `beforePass`), so a loop-time status (golem 4, love 18) of a mob whose gear changed precedes that mob's S04 (native: S04 at the start of its update, then the status), and the crit S0B (`pfx73`, `p.dispOut`) is a separate message that `server/server.js` sends after the whole `mobs` message, so it follows the tracker packets of the next tick instead of sitting between the S19 and them. NOT fixed: S04 and S19 use two counters (packetSeq vs `nextStatusSeq`), and the S0B sits in another channel; interleaving needs the server loop to split the `mobs` message and `server.js` (untestable here, no importable harness). Left open on purpose.
- Item 3, Bytecode-read (b103 note): `my.a()` / `my.a(mw)` queue the id in the player's `bN` and its onUpdate flushes it. Whether that lands in the same tick depends on the entity's position in `loadedEntityList` against the player's: removal happens in `ahb.h()` at the entity's slot (dead flag set by a break in the network phase, or by the 100-tick survival check in the entity's own update), the flush at the player's slot. Not modelled: the port keeps hanging entities in their own registry (`server-hanging.js`), so there is no shared list order between a painting / frame and a player (nor with mobs, items or vehicles), and the b103 default (flush one track later) stays. Adding a join sequence number to hanging entities and players (as `SharedMobTracker.seq` does for mobs) would be the first step; the entity-list index of a player who re-joins, and of an entity spawned after, is then the open part.

## Verification
- `node --test --test-concurrency=2 src/mpobjects104-b104.test.js`: 2 pass. With `server-mobs.js` reverted: 1 pass, 1 fail (the new join case).
- Neighbours: 150 files (mp*, tracker*, mobpackets*, offline*, serverprops* naming mobStatus / golem / mobs / tracker) plus the new file, concurrency 2, one run: 1235 tests, 1235 pass, 0 fail.
- No full suite, no build (no import changes), no browser.

## Found wrong in the batch 103 list
- Nothing; the follow-ups were accurate.

## Follow-ups
- S04 vs loop-time S19 of the same mob, and the crit S0B (`pfx73`) between the hit's S19 and the next tracker packets: wire order differs in those rare combinations (see Item 2).
- Hanging S13 flush slot (Item 3): needs a shared entity-list order.
- A player tried at its slot (`looked`) is given every status of the tick; natively only those of entities updated after the player.
- Browser-only: the client copy's reaction to the missing / present status.
