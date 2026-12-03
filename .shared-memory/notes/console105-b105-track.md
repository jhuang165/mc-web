# console105 (batch 105) track note

Scope: the dedicated server's dead-player experience, S1E per removed effect, and the respawner's tracker spawn counts. No probe added (bytecode reads of `yz`, `mw`, `sv`, `nh`, plus a scan of every class for callers of `sv.aP` / `sv.m(int)`); no browser checks.

## Summary (file by file)
- `src/experience.js`: `deathPoints()` (the orb count from the level, nothing cleared); `death()` still clears for single player.
- `src/multiplayer/server-survival.js`: a death keeps `p.experience` untouched until `respawn()`. `dropOnDeath` always starts the 20-tick orb timer; `tickDeath` reads the level and the keepInventory rule at tick 20 (`yz.e`). `outgoing()` first drains `effects.removed` (one `healthEffectEnd` per removal, before a same-tick re-add's `healthEffect`); `respawn()` resets the sent-effects map (no S1E after a respawn).
- `src/status-effects.js`: `Effects.remove` pushes the id to an optional `removed` log (set only by the server); `clear()` now goes through `remove` in HashMap order, so milk and `/effect clear` take Absorption back as `sv.aP` does (this was a gap in the shared class, single player too).
- `server/server.js` (shared, one line): the per-tick S1F is no longer skipped while `player.dead`.
- Tests: `src/console105-b105.test.js` (6 tests). Two old assertions encoded non-native behaviour and were changed in `src/mphealth-b60.test.js`: the dead player's total is 0 right after death (native keeps it), and a respawn sends one S1E per old effect (native sends none).

## Evidence
- Bytecode-read `yz.a(ro)` (onDeath): no experience write; `yx.m()` (dropAllItems) only when keepInventory is off. `sv.aF` (onDeathUpdate) at deathTime 20: if `!world.isRemote`, doMobLoot, then `e(attackingPlayer)` and orbs via `sq.a(int)`. `yz.e(yz)`: 0 under keepInventory, else `min(experienceLevel * 7, 100)` read at that tick.
- Bytecode-read `yz.a(yz, boolean)` (clonePlayer): level, total, progress and score copied only when the boolean (End exit) or keepInventory is set. So the dead player keeps its experience until the new EntityPlayerMP.
- Bytecode-read `nh.a(jd)`: only `playerConqueredTheEnd` (`mw.i:Z`) returns early; no dead check before the three `mw.i()` calls, so a changed total on a dead player is an S1F.
- Bytecode-read `mw.a(rw)` / `mw.a(rw, Z)` send S1D (`in`), `mw.b(rw)` sends S1E (`hr`). `sv.b(rw)` callers: `sv.aO` (expiry), `sv.aP` (clearActivePotions, per effect through the iterator), `sv.m(int)` (removePotionEffect, only when present). Scan of every class: `sv.aP` callers are `am` (CommandEffect) and `adi` (milk); `sv.m(int)` caller is `am`. No death or respawn path removes effects, so none sends an S1E.
- Port-read: before this track the diff in `outgoing()` already counted one S1E per vanished effect on the next tick, so `removeEffect` / `clearEffects` ops were never an undercount. The real gaps: a remove and re-add in one tick sent only an S1D, and a respawn sent S1E for effects the new entity never had.

## Verification
- `node --test --test-concurrency=2 src/console105-b105.test.js src/mphealth-b60.test.js`: 24 pass. With `server-survival.js` reverted the new file fails 2 of 3 (first commit); with `status-effects.js` reverted it fails 2 of 6.
- Regression over 59 files naming status-effects, Effects, healthEffect, finishDrinking, clearEffects or milk: 664 tests, 663 pass, the one failure was the respawn S1E assertion above (changed).
- Second regression run over 120 files naming serverSurvival, experience, xpSync or keepInventory (run after the effect change): 1540 tests, 1540 pass.
- `npm run build` not run (no browser-loaded import added; `status-effects.js` gained no import).
- `server/server.js` hunk is code-read only.

## Item 3 (respawner's tracker spawns of mobs and objects): not done
Left open on purpose. Natively the new player gets S0F + S1C + S20 + S04 + S1D per mob and S0E + S1C + S12 per object in range. The port can only count those with a per-mob packet list: `TrackerEntry.startPackets` in `server-mob-entries.js` is the one source of those sizes, but it emits into the entry's shared packet list with the real viewers as destinations, so running it for a count would send the packets. A count-only rebuild from `watch.memory` would have to duplicate the spawn size rules (S0F watcher bytes, attributes, equipment, effects, leash, vehicle) beside the real code. Clearing `ws.netObjs` on a same-dimension respawn would count the `dispEnts` rows only (TNT, balls), while items and orbs (`itrack`) keep no memory; a partial count would make `/netstat` less consistent. Other players' re-spawns are already counted (`rs`, b101).

## Follow-ups
- Open: item 3 above. An effect added and removed inside one tick (never sent) counts neither S1D nor S1E (native sends both).
- Client side: the port client zeroes its own experience at the death message (`client-health.js`), natively it keeps it until the respawn; invisible on the death screen, unchanged.
- Browser-only: nothing visible changes.
