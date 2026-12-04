# Batch 108 credit108: fall-death timing, KillCredit's window, the kill score

## Summary
- **Item 1 (fall deaths at hit + 99..102): timing already native on the mob and player sides; one real gap found and fixed in the killed-by stat.**
  - A fall is applied after the victim's attackingPlayer countdown (a mob: `moveEntity` inside `sv.e`, which `sv.h` runs after `sa.h` = `sv.C` and `rn.g`; a player: `handleFalling` in the network phase after his update, in single player inside `sv.e`; all the same counter state). So a fall death is credited through hit age + 100 (hit after the victim's update) or + 99 (before it), one tick less than a burn inside `sv.C` (+101 / +100). The port already ran its fall after the countdown (entities.js `walk` after the `recentlyHit` countdown; server `movePlayer`/`handleFalling` and the single-player landing before or after `Survival.tick` alternate the same way): the replay of all rows matches, no timing change.
  - Death message: always `death.fell.accident.generic` ("fell from a high place") for a lethal fall after a zombie or player hit (the lethal entry empties the tracker; `death.fell.assist/killer` need an earlier entry), at every k. Port matches. The fighter (aX) is the zombie / player through hit + 100 and null from hit + 101.
  - **Fixed: the killed-by stat.** `StatsLive.death()` credited the last mob attacker within 300 ticks; natively `mw.a(ro)` 104-155 takes the stat from `aX()`, the same call that credits the score, so a player who fell 200 ticks after a zombie's hit gets no killed-by stat (aX is null once the revenge target lapsed at +100), and a hazard death inside the window still names the mob. `death(fighter)` now takes `survival.combat.fighter()` (frozen at the lethal hit); a player fighter has no egg, no stat. Called with no argument (the removed body's Thorns kill, `dieGone`, which records the attacker itself) it keeps the old path.
- **Item 2 (KillCredit one tick short): nothing observable depends on it, no code change.** The revenge test `now - revengeAt <= 100` is one short for deaths inside the victim's own update (+101 natively). It matters only when aR has gone: aR (set with recentlyHit 100, cleared by the update that finds it 0, hit + 101) and the revenge target (cleared when age - hit age > 100, also hit + 101) are set by the same player hit and lapse in the same update (Executed: `aR` and `revenge` are both set or both null in all 28 rows here and all 18 of Credit107's). A player is therefore never named by the revenge path alone, and a mob or tamed wolf named there credits nothing (`sa.b(sa,int)` is empty, `mobKills`, `totalKillCount`, `playerKillCount` go to a player only). `teamkill.*` and `killedByTeam.*` belong to player victims, which use `Survival.combat` (executed in credit107 to +101). The message of a mob is never shown.
- **Item 3 (kill score): native kills add 0; the death-screen Score already matches `getScore`.**
  - Bytecode-read: no instruction in any of the 1782 classes of the jar assigns `sv.ba` (scoreValue); Executed: all 29 concrete mob classes buildable on the world double have `ba == 0`. `yz.b(sa, int)` runs `s(ba)` first, so a kill adds 0 (and a player victim 0).
  - Port-read, no change: `experience.score` moves only with `Experience.add` (yz.v: addScore with the raw amount first, then the clamp), not `addLevels` (yz.a(int)); `Score` is read/written as a raw int (level-dat.js 219, region-export.js 260; absent = 0); `main.js` `deathScore` is the dying entity's score read before `experience.death()`, shown by the game-over screen; a non-keepInventory respawn builds a new `Experience()` (score 0) and keepInventory keeps it, as `yz.a(yz, boolean)` copies Score only for an End return or keepInventory.
- Files: `src/stats-live.js` (shared), `src/multiplayer/server-stats.js`, `src/multiplayer/server-survival.js` (`dieGone` passes `gone`), `src/main.js` (one line, `statsLive.death(multiplayer ? undefined : survival.combat.fighter())`, code-read only), `tools/probes/Credit108Probe.java`, `public/research/credit-fall-reference.json`, `src/credit108-b108.test.js`.

## Evidence
- **Executed**: `Credit108Probe` (run from `tools/research/credit108-probe/`, 14 k values x hit after/before for a mob, x zombie/player hitter for a player; `sa.R = 10`, `attackEntityFrom(DamageSource.fall, 5)`; recorder of `aX()` and the `rn.b` key) and its `scoreValue` sweep. Output committed as `public/research/credit-fall-reference.json`.
- **Executed (port)**: `credit108-b108.test.js` replays the mob rows on `EntityWorld` (a real landing through `fall`) and the player rows on `Survival` + `trackerMessage`.
- **Bytecode-read**: `sv.h` (sa.h, rn.g, then `e()`), `mw.a(ro)` (aX for the killed-by stat and the score), `yz.b(sa,int)`, `yz.v`, `yz.s`, `yz.a(yz,boolean)`, `yz.a(dh)` / `yz.b(dh)` ("Score"), a full-jar scan for writes to `sv.ba`.
- **Port-read**: server phase order (`movePlayer` then `Survival.tick` per tick equals native's tick then network phase shifted by half a cycle; the alternation between fall and countdown is the same).

## Verification
- `node --test --test-concurrency=2 src/credit108-b108.test.js`: 6/6; reverting `stats-live.js` fails the killed-by test (1 of 6).
- Neighbour run: 28 credit/stats/scoreboard test files, 202/202 pass. No full npm test, no build (no import added), no browser.

## Found wrong in the batch 107 list
- "the port has no kill score at all, not checked": native has none to port (scoreValue is never set).
- "Hits landing between the player's update and the network phase were not timed": fall damage timed now (above); same counter state in both phases.

## Follow-ups
- `KillCredit.killer()`'s revenge test left at `<= 100` (unobservable, above).
- Browser-only: the death screen's Score line was not looked at.
