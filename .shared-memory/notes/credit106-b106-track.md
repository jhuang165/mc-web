# Batch 106 credit106: single-player kill credit for indirect deaths, the server's attackingPlayer test

## Summary
- **stats-live.js `watchMobStats` (single player)**: wraps `mobs.damageEntity`, `mobs.noteHit` (dragon) and `mobs.tick` with a per-mob `KillCredit` (the executed CombatTracker kill-credit port of `src/multiplayer/server-combat-tracker.js`; it is pure, so the browser bundle can import it; no second tracker was written). `onDeath` scores `mobKills` (and totalKillCount through the scoreboard hook) when `aX()` is the player: best attacker, else attackingPlayer, else the revenge target. A kill the player dealt itself is always credited. The kill-by-type stat stays on `source.player` only (ro.j()). The crystal-heal dragon fallback stays for a dragon with no recorded hit.
- **server-combat-tracker.js `KillCredit.killer(..., attackingStands)`** and **server-stats.js**: aR counts while `e.attackingPlayer != null`, not only while `recentlyHit > 0`.
- Test: `src/credit106-b106.test.js` (14). Shared files touched: none of `main.js`, `entities.js`, `server.js`, `simulation.js`.
- `mpstats2-b64.test.js` edited (one line): it zeroed `recentlyHit` by hand but left `attackingPlayer` set, a state sv.C never produces (aR is cleared on the next tick); it now clears both.

## Evidence
- **Bytecode-read sv.a(ro) 0-48**: `aX()` is called first, `ba >= 0 && aX != null` -> `aX.b(this, ba)` (addToPlayerScore; only yz scores), then `ro.j().a(this)` (onKillEntity), then `rn.g()`. So the tracker still holds its entries at aX.
- **Bytecode-read rn**: `g()` window 300 if flag f (a living entity hit it) else 100, clears when `!Z()` or `aa - c > window`; `a(ro,F,F)` calls `g()` first, then adds the entry, so a lethal hit (victim already at 0) empties earlier entries. `c()` best attacker: strictly greater single hit per entry (first wins ties), player wins if `bestPlayer >= bestLiving/3`. `sv.aX` = `rn.c()`, else `aR`, else `i`. `sv.C` 417-439: `aS > 0 ? aS-- : aR = null`; `rn.g()` also every 20 ticks.
- **Executed** (combat-best-reference.json, real classes, already replayed): lethal-by-fire-after-player (credit stands), -late (150 ticks: none), -after-zombie-only (zombie), lethal-by-zombie-after-player (zombie), window-100/300 cases. The port equals `rn` for best attacker, tie order, lethal clearing and windows.
- **Executed (port)**: fire, lava, fall, drowning, cactus, suffocation, void with a player hit inside the window score mobKills and no kill stat; no hit, a hit older than 100 ticks, a mob's lethal hit, and a tamed wolf's hit after the player's score nothing; the server's aR test fails without the fix.
- **Port-read (recentlyHit rule)**: entities.js already sets `recentlyHit`/`attackingPlayer` in attackEntityFrom and `onDeath`/`deathUpdate` read `recentlyHit > 0` for player-only drops and experience, for every death cause (credit103), so nothing to change there.
- **Item 2 (server)**: KillCredit's best attacker, tie rule, windows and lethal clearing equal `rn` (above). One divergence fixed: aR outlives `aS == 0` by one tick. Not changed: the `!lethal && !alive` expire branch in `killer()` contradicts aX-before-g(), but it is unreachable (every death passes damageEntity, which sets `lethal`).
- **Item 3 (death messages)**: not changed. The existing `combat-tracker.js` death text is already executed against the real classes (combat-tracker-reference.json) and shares the lethal-clearing rule, which is why "doomed to fall by" and "knocked into the void by" can only print for the tracker state the probe produced. Not re-audited this batch.

## Verification
- `node --test --test-concurrency=2 src/credit106-b106.test.js`: 14/14; with stats-live.js and server-combat-tracker.js reverted 9 fail; with server-stats.js reverted the server test fails.
- 15 stats/kill-credit neighbour files (stats, mpstats*, credit99/105, scoreboard, summon2, blast87 ...): 141 tests, all pass after the mpstats2 fix. combat-tracker/credit89/credit102/player-damage group run too. No full npm test, no build, no browser.

## Follow-ups
- Single player never drops a dead player as revenge target (no `live.playerAlive` hook, would need a `main.js` line); a respawn within 100 ticks of a hit still credits the new player.
- Item 3 left unaudited; the one-tick-off timing of KillCredit.tick (top of world tick vs the victim's own sv.C) is unproven.
