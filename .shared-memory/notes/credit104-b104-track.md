# Batch 104 credit104: per-shooter village reputation for projectile hits, 0.2 x 0.2 projectile target for sleepers, dragon kill credit in single player

## Summary
- **server-dispense.js `credit()` (found, fixed):** besides `achievements.attacker`, a hit made inside `credit` (arrows, balls; the dead body's view for `ownerBody`) now also makes the shooter's AI view the current one (restored afterwards). Before, `mobs.damage` took the player name (`currentName`) and the village aggressor (`ai.player`) from whichever view the last mob used, so player B's arrow on a village villager cost player A the reputation and made A the aggressor. Melee, blasts and punched fireballs already called `use()`.
- **server-mobs.js / server-villagers.js:** a dead body's view carries `playerName`, so `currentName` names the shooter after a respawn (it fell back to "Player" before).
- **server-dispense.js `targets()`, server-golems.js `playerTargets`, main.js `playerHitBox` (two target lists), witch-potions.js (found, fixed):** a lying player is a 0.2 x 0.2 target (yz.a(III) setSize), not 0.6 x 1.8.
- **dragon-mobs.js (found, fixed):** `dragonHost.hurt` sets recentlyHit 100 only for an accepted player hit and runs `onDeath` on the blow that takes the last health. Single player never ran onDeath for the dragon (no killEnemy, mobKills, kill stat, scoreboard count); the server did through a wrapper in server-dragon.js, now removed (one call, not two). A hit refused by hurt resistance no longer renews recentlyHit.
- Test: `src/credit104-b104.test.js` (8).

## Evidence
- **Bytecode-read:** yv calls vz.a(String,int) (changeReputation) three times and never vz.a(String) (getReputation): no reputation price modifier on trades in 1.7.10. xa.a(wy,ro,F) 126-149: `ro.j() instanceof yz || ro.c()` then xa.e = sw/sv.a(ro,F), so a part's hit is a full attackEntityFrom. 
- **Executed (port):** arrow of Bob with the AI on Alex: before -1 for Alex, after -1 for Bob (also the kill's -2, dead-body arrow). Dragon scripts: no onDeath before, one after; refused hit recentlyHit 100 before, 0 after.
- **Port-read, already native:** single player keys reputation by "Player", which is the player's name there; old saves load (`mapLegacyReputation`, `legacyOwner`); golem hostility reads `findNearestTargetPlayer` by name; melee/blast paths set the AI view.

## Verification
- `node --test --test-concurrency=2 src/credit104-b104.test.js`: 8/8; with the source files reverted 5 (dispense, golems) and 2 (dragon) fail.
- Neighbours (credit89-103, mpsleep, village*, mpvillage, sieges, mpgolems, b64-lead, dragon*, mpprojectiles2, mpstats, witch): 61 files, 495 pass, 0 fail. `node --check src/main.js` ok. No build, no full npm test, no browser.

## Found wrong in the batch 103 list
- "source.playerName is never set": the server's `mobs.damage` wrapper sets it from the AI view; the real gap was the wrong view for projectiles.

## Follow-ups
- Sleepers' pickup box (items, arrows, orbs) still uses the standing box (server-pickup-order.js `playerBox`); dispenser armor equip likewise.
- A crystal-heal kill of the dragon passes no player source; native credits via attackingPlayer, not checked.
- `main.js` `playerHitBox` is code-read only. Ender dragon XP totals and the first-kill rules not re-audited.
- Browser-only: nothing checked.
