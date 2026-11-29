# Batch 103 credit103: iron golem attackingPlayer, burning-arrow TNT placer of an old body, snowball wakes a sleeper; minecart TNT and hazard kills closed native

## Summary
- **entities.js (found and fixed):** `attackingPlayer` (native aR) is now kept on the mob (a player source sets it with recentlyHit 100; a tamed wolf sets recentlyHit and clears it; it clears on the tick after recentlyHit ran out, in both tick loops; transient, not saved). `onDeath` of a village iron golem tests it (wt.a(ro): `aR != null`), not `recentlyHit > 0`: a tamed wolf's last hit no longer costs the player 5 reputation, and the name is the last player to hit.
- **server-dispense.js `tickArrow` (found and fixed):** a burning arrow's TNT placer is `ownerBody ?? ownerOf(a) ?? stale a.owner` (native zc.c is the old EntityPlayerMP after a respawn or logout, still an sv). It was the live record or null, so TNT lit by a dead or logged-out shooter's arrow gave no credit / acted from the new body.
- **server-dispense.js `ballHit`, server-golems.js, mooshroom-golem-live.js (found and fixed):** a snowball or egg (and a snow golem's ball on the server) hitting a sleeping player now wakes him through `sleep.attacked` (yz.a wakes before the zero-amount refusal); PvP-off and Creative still refuse. Still no damage or knockback.
- Test: `src/credit103-b103.test.js` (8).

## Evidence
- **Bytecode-read:** xv explode (`ahb.a(this, ..., 4 + rand*1.5*d, true)`, exploder = cart), agw.c() (null exploder null; xw -> placer; sv -> itself; else null), wt.a(ro), yz.a(ro, F) order, aob arrow rule (b102).
- **Executed (port):** TNT cart blast single player (applyExplosion exploder null) and server (`vehicles.spawnVehicle` + `tntExplode` + real cartHost): no recentlyHit, no killer, plain "blew up", chained TNT placer null. The `main.js` cartHost line (`exploder: null`) is code-read only.
- **Executed (port):** a mob hit by a player then killed by fall, lava, onFire, drown, outOfWorld, inWall gives XP at deathTime 20; none after the window. recentlyHit / attackingPlayer expiry through `EntityWorld.tick` (aR clears on tick 101).
- **Port-read, already native:** fishing hook (`thrownHit`, 0 damage, credit via `dispense.credit`, hooked only when attackEntityFrom is true, players never hooked); snowball/egg on a mob (b89); wolf kills (b99); falling anvil/block (falling-damage.js executed records, no ".player" key so plain message; credit by tracker); fall/knocked-off messages (combat-tracker.js, 400+ executed records); flaming arrow / flint / redstone / fire TNT placers (b102).

## Verification
- `node --test --test-concurrency=2 src/credit103-b103.test.js`: 8/8; with the four source files reverted, 4 fail (golem, tick window, arrow placer, snowball).
- Neighbours (credit89-102, mpsleep, village*, mpgolems, mpvillage, hurt-drops, deathdrops, mpprojectiles2, blast8*, wolf*): 51 files, 470 pass, 0 fail. No build, no full npm test, no browser.

## Found wrong in the batch 102 list
- "Minecart TNT read on the server only": single player is native too (main.js passes exploder null).

## Follow-ups
- Single player: primed TNT (and a flaming arrow's) placed before death and exploding after respawn still acts from the new player (position, held Looting, revenge); the server uses the dead body (b89/b90). Needs a `main.js` body swap, not done.
- Villages hold reputation under "Player" only; server players share it (`source.playerName` is never set).
- Server projectile targets use the standing box for a sleeping player (native 0.2 box); balls can hit the empty air above a bed.
- Browser-only: nothing checked.
