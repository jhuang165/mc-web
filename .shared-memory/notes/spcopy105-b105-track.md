# spcopy105 (batch 105): primed TNT keeps its placer across a dimension stash; stats loading window audited (left as one tick); Teleporter read left on the page thread

## Summary
Does not claim full parity.
- `src/projectiles.js`: `saveTntPlacer(t)` / `loadTntPlacer(d, keep)`, next to `saveOwnerBody` / `loadOwnerBody`. A primed TNT with `placer === "player"` writes `placer: "player"` (and `placerBody`, the old dead EntityPlayerMP, when the player died and respawned since) into its record; a mob placer is not a saved reference. `keep = false` (a real load) returns `{}`.
- `src/main.js` (code-read only, not importable; 3 tokens): import, `active.tnt` save adds `...saveTntPlacer(e)`, the TNT load adds `loadTntPlacer(t, !realLoad)` (same `realLoad` as `forgetOwnerBodies`: a Nether/End trip keeps the placer, a world opened from the title screen drops it, as `EntityTNTPrimed.writeEntityToNBT` writes only Fuse). `giveDeathBody` (b104) already tags a restored TNT with the dead body when the player dies in the other dimension and respawns, so a Nether death with an Overworld stash needs nothing more.
- `src/away-entities.js`: the run restores and saves the placer fields; its TNT blast passes `attacker: "player"` plus `placerBody` (the saved old body, else the traced live player from `shadowBody`) to `applyExplosion`, so the stashed blast gives knockback from the placer, the placer's held-item Looting, his Creative flag, the player kill (XP, player-only drops) and no revenge target (the b104 rules). Without a body or a trace it stays placer-less as before.
- `src/away-commands.js` `shadowBody()`: the shadow player as a placer at the current tick (traced position, Creative flag, held item); `src/away-world.js` hands it to `awayEntities`.
- `src/explosion-simulation.js`: a chained TNT does not copy a `live` (traced) body as its `placerBody`; it keeps `placer: "player"` only.
- `src/spcopy105-b105.test.js` (4 tests).

## Evidence
- Bytecode-read: `oi.a(mw, int)` (transferPlayerToDimension) has no `new mw`: the EntityPlayerMP is the same object across a trip (also b88 spcopy88). `xw` keeps its placer field for as long as the world stays loaded (b90/b103/b104). The object is the old body only after `oi.a(mw, int, boolean)` (respawn). So a TNT in a left dimension keeps the living player as placer, or the dead body after a death elsewhere.
- Executed (port, node): away run with a pig in the blast: old body as placer gives an XP orb and no mob left; no placer gives none; a living placer with a trace gives the orb; no trace gives none (as before); a still-burning TNT returns `placer` and `placerBody` in its record. Fails without the away-entities change (3 of 4).
- Port-read, approximation: a living placer's position and held item come from the shadow's trace (one sample about every second, `dimension-live.js traceAway`), not his exact position at the tick; his revenge-target role is not modelled in the away run (the stand-in player is never a target), the dead-attacker path is used. A Nether or End stash does not run while the player is away (only the Overworld away run exists), so its TNT keeps the placer and waits.
- Not covered: the player dies in the Overworld while a Nether/End stash holds his TNT; the stash record keeps `placer: "player"` and the new player acts as placer after the later return (natively the old body). Needs a pass over the other dimension's shelf records at respawn; not done.

## Item 2: stats loading window (verdict: not decidable in the port, left as the one-tick model)
Bytecode-read (jar `minecraft-1.7.10.jar`):
- `bej` (GuiStats) `b()` sends `is` (C16 REQUEST_STATS) through `bao.v()` (NetHandlerPlayClient); `doesGuiPauseGame` is `!loading`; `bjb.a(ik)` (S37) ends in `ber.a()` (onStatsUpdated), which clears `loading`.
- Neither `is` nor `ik` overrides `ft.a()` (hasPriority = false), so `ej.channelRead0` queues both: C16 waits for the server's network tick, S37 for the client's.
- Server: `bsx.u` (IntegratedServer.tick) copies `isGamePaused = (mc.getNetHandler() != null && mc.V())` at the start of EVERY server tick, and skips `MinecraftServer.u` (world tick, tracker and network) while paused. In `MinecraftServer.v` the order is worlds, tracker, then "connection" `nc.c()` (network tick, where C16 is processed and S37 sent), then players. Client: `bje.e()` (PlayerControllerMP.updateController, called early in `bao.p` = runTick) runs `ej.a()` (processReceivedPackets); the click that opens the screen is handled later in the same client tick.
- So the world ticks once in the server tick that handles C16 (the screen is already up, loading true, not paused), and once more only if the next server pause check (50 ms later) still sees loading true. The window in server ticks counted after the screen shows is 0 (C16 handled in a tick that started before the screen), 1 (modal) or 2, set by the phase between two free-running threads (client tick jitter and the world-tick cost before the network stage, `d`): roughly P(1) = 1 - 2d/50 ms, so a few ms of tick cost gives about 90 percent one tick, the rest 0 or 2. No game state fixes it, so a deterministic port rule cannot be native. The one-tick wall-time model (b102) is the modal outcome and stays; nothing changed. The probabilities are Port-read arithmetic on the bytecode order, not executed (the native client thread is not in any probe).

## Item 3: Nether Teleporter terrain read (left on the page thread)
No probe in `tools/research/` (`portals97/98`, `entity-portal`, `nether-probe`) runs a real chunk provider with population: they use stub worlds. Which chunks are populated when `makePortal` reads depends on the destination's loaded-chunk history (a chunk populates only when its +x, +z and +x+z neighbours exist), i.e. on a real `ChunkProviderServer` run (recalled, not re-read). Writing that probe means building a real WorldServer, not a small addition. Without the record the worker's fully populated columns would change what `makePortal` reads. Unchanged; worst case still about 5 to 50 ms (b104 timings).

## Verification
- `node --test --test-concurrency=2 src/spcopy105-b105.test.js`: 4 pass; with `away-entities.js` reverted 3 fail.
- Related (every test file naming away-entities, away-world, away-commands, projectiles.js, explosion-simulation or spcopy104, 107 files, list echoed): 1103 tests, 1101 pass; `credit103-b103` "attackingPlayer lasts one tick longer" failed once under load and passes alone (flake); `summon87-b87` source check (regex on the TNT load text) failed until the placer was moved before `entityBaseRestore(t)`, then 22/22 with `away-entities.test.js`. No full npm test, no build (only names added to an existing import), no browser.

## Found wrong in the batch 104 list
- "TNT in a stash loses its placer across travel" was right for the port; the "old player object" is also the living player (no `new mw` in a trip), not only a dead body.
- "The stats window is 1 or 2 ticks": it can also be 0, and which one is thread phase, not a rule (above).

## Follow-ups
- Browser-only: light TNT, step into the Nether portal, watch the Overworld away run kill a mob near it and give experience after return; stats screen world run.
- A living placer's revenge target in the away run; exact position at the blast tick (trace is about 1 per second).
- Player dies in the Overworld with a Nether/End stash holding his TNT (old body not given).
- Nether Teleporter terrain read: needs a real-ChunkProviderServer probe of populated chunks.
