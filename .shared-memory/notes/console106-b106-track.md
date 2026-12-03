# console106 (batch 106) track note

Scope: the respawner's tracker spawn counts, an effect added and removed in one tick, the client's experience at the death message. No probe added (bytecode reads of `my`, `bjb`, `bao`); no browser checks.

## Summary (file by file)
- `src/entity-tracker.js` (shared core): `TrackerEntry.inRange(p)` (the range test of `tryStart`, now shared by it), `dryStart()` (runs `startPackets` with `emit` collecting into `this.dry`, then restores `lastVX/VY/VZ`, `lastHead`, `lastHang`, `lastHealth`, `lastAir`, `lastHorse`, `lastLeash`, `lastMeta`). One source of the spawn rules, nothing queued, stamped or addressed.
- `src/multiplayer/server-mob-entries.js` (shared): one line in `SharedEntry.emit` (the `dry` check after `held`).
- `src/multiplayer/server-mobs.js` (shared): `ServerMobs.respawnPackets(id, pos)` (wire-shaped rows, same shaping as `track()`'s `send`, from `dryStart` of every entry in range of `pos`).
- `src/multiplayer/server-object-tracker.js`: `ObjectTracker.respawnRows(pid, dim, pos)` (the `itrack` rows of items and orbs from each (player, object) entry's `dryStart`).
- `src/multiplayer/server-respawn-spawns.js` (new): `respawnSpawnRows(sim, id)`.
- `server/server.js` (shared): on `abilities` with `respawn`, clear the connection's mob watch memory and `netObjs`, then `writePackets` of a `mobs` message and a `dispEnts` `trk` message built from those rows go straight to `netStats` (counted, never sent).
- `src/status-effects.js`: `Effects.added` log (snapshot per new effect, set only by the server). `src/multiplayer/server-survival.js`: `outgoing()` turns a removed id that was never sent into S1D + S1E from that snapshot; the log is cleared every call and at a respawn.
- `src/multiplayer/client-health.js`: the death message no longer calls `experience.death()`; it sets `survival.xpLostAtDeath`. `src/main.js` (shared, two lines, code-read only): `respawnPlayer` reads the flag before the new `Survival` and starts an empty `Experience` when set.
- Tests: `src/console106-b106.test.js` (4 tests). `src/mphealth-b60.test.js` changed: its assertion `xp.total === 0` after the death message encoded non-native behaviour (see Evidence).

## Evidence
- Bytecode-read `my.b(mw)` (tryStartWachingThis): after the range and chunk test, `c()` spawn packet, S1C `hw` when the watcher is not blank, S20 `il` for a `sv` with attributes, S12 `hy` when the spawn is not an S0F, S1B `hx` for a rider, S1B for a `sw` leash holder, S04 `hz` per equipment slot with a stack, S0A `hp` for a sleeping player, S1D `in` per effect. `oi.a(mw, int, boolean)` adds the new EntityPlayerMP to the world, so `EntityTracker.addEntityToTracker` runs the same try for every tracked entity (Port-read for this link; `my.b(mw)` is Bytecode-read). The old entity's untrack was already counted (b101).
- Port-read: a respawn keeps the port's tracker watcher and the client keeps its copies, so before this track the respawner got no spawn counted; other players' re-spawns (`rs`, b101, `net-packet-ids.js`) and dimension changes (new watcher in the other tracker, `dimRespawn` clears `netObjs`) were already counted.
- Not covered, with reasons: the chunk gate (native tries the entities of a chunk when its S21 goes out, a few ticks later; the dry run uses the range test at the respawn point only, so the count lands on the respawn tick); carts and boats (`vehicles` message memory), paintings and item frames (S10), arrows and thrown entities (`dispEnts`: counted through the `netObjs` clear, rows that are in the list at the next tick), the old player's own entry. A Nether/End respawn is a `dimRespawn`, whose new watcher already sends real spawns.
- Bytecode-read `mw.a(rw)` / `mw.b(rw)` (S1D in, S1E hr) fire from `sv.a(rw)` onNewPotionEffect / `sv.b(rw)`, with no tick coalescing, so an add and a remove inside one tick send both (also read in console105).
- Bytecode-read `bjb.a(ib)` (S06): `bjk.n(health)`, food, saturation only; the S19 handler plays sounds; `bao.a(int)` (respawn) builds a new player (`bje.a(world, stats)`) and copies no experience; `bjb.a(ia)` (S1F) calls `bjk.a(FII)`. Nothing zeroes experience at the death message; the dead client keeps its bar and `getScore` (GuiGameOver) until the respawn.

## Verification
- `node --test --test-concurrency=2 src/console106-b106.test.js`: 4 pass (with `server-survival.js` reverted the effect test fails, 1 of 4; the spawn test needs the new module).
- Regression: 70 files naming entity-tracker / server-mob-entries / (server-)object-tracker: 875 pass, 0 fail. 47 files naming status-effects / healthEffect / clearEffects / serverSurvival: 359 pass. 4 files naming client-health: 34 pass.
- `npm run build` not run (`server.js` and the new module are node-only; `client-health.js` and `main.js` gained no import).
- `server/server.js` and `main.js` hunks are code-read only.

## Follow-ups
- Open: chunk-gate timing of the respawner's spawns; carts, boats, paintings; the S1C of a mob that was changed between range entry and the respawn tick is counted as the whole watcher (as native).
- Browser-only: the experience bar staying visible under the death screen and empty after the respawn.
