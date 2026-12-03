# Batch 105 credit105: a sleeper's pickup box, dispenser armour against a sleeper, dragon kill credit through the crystal blast

## Summary
- **sleeper-eye.js `pickupSize(sleeping, w, h)`**: a lying player collects with 0.2 x 0.2. Used by entity-simulation.js (`collectItems`, `pickupBoxes` for arrows, `collectItemsAndArrows`), living-simulation.js (orbs), server-pickup-order.js (`playerBox`, `pickupPass` items), server-items.js (client `pickup` collect, `tickOrbs`), server-dispense.js (`collectArrows` now uses `playerBox(p)`).
- **Dispenser armour** (`sp-dispense76.js equipArmor`, `ServerDispense.equip`): the entity search uses the sleeper's 0.2 x 0.2 box.
- **dragon-mobs.js**: a player hit also sets `attackingPlayer`; every counted hit goes to `mobs.noteHit` (server CombatTracker, server-stats.js); `recentlyHit`/`attackingPlayer` now run down each tick (the dragon's update `continue`d past sv.C's countdown, so one hit kept credit forever).
- **stats-live.js (single player)**: a dragon dead with `attackingPlayer` set and no player source (crystal heal kill) scores mobKills (and totalKillCount via the scoreboard hook) but no kill-by-type stat.
- **main.js (code-read only)**: `pickupSize` import; `sleeping: bedSleep.sleeping` in the `entityTick` state, in the dispenser's `equipArmor` player, and for the multiplayer client's pickup request box.
- Test: `src/credit105-b105.test.js` (10).

## Evidence
- **Bytecode-read yz.e() (onLivingUpdate) 306-357**: collision list is `world.getEntitiesWithinAABBExcludingEntity(this, boundingBox.expand(1.0, 0.5, 1.0))` (or the mount-union box when riding), no sleeping test; each non-dead entity gets `onCollideWithPlayer`. Sleeping uses the current box, and yz.a(III) did setSize(0.2, 0.2) (credit104). So a sleeper collects, with the small box.
- **Bytecode-read abc (BehaviorDispenseArmor)**: `World.getEntitiesWithinAABB(EntityLivingBase, AABB(x,y,z,x+1,y+1,z+1), selector)`: intersection with each entity's box, the sleeper's being 0.2 x 0.2.
- **Bytecode-read xa.bP**: heal crystal dead: `attackEntityFromPart(head, DamageSource.setExplosionSource(null), 10)`; the crystal's own blast (wz.a(ro, F)) is `createExplosion(null, ..., 6.0F, true)`: no entity either way. xa.a(wy, ro, F) accepts it (`ro.c()` isExplosion) into sw/sv.a(ro, F); sv.a sets aS/aR only for a player (or tamed wolf) source entity, so the heal kill leaves recentlyHit and attackingPlayer as earlier player hits set them.
- **Bytecode-read sv.a(ro) (onDeath)**: `addToPlayerScore` goes to `aX()` (CombatTracker best attacker, else aR, else revenge target); `Entity.onKillEntity` only to `ro.j()`. yz.a(sv) holds killEnemy (IMob) and the kill-by-type stat, yz.b(sa, int) holds mobKills / playerKills. rn.a empties the tracker when the victim is already dead, so a lethal first-and-only blow leaves aR as the credit. Result: heal kill = mobKills + totalKillCount for the last hitter, no killEnemy, no kill-by-type stat.
- **Bytecode-read xa.aF**: dragon XP is unconditional (no recentlyHit test): 1000 at deathTicks 155, 160 .. 200 (10 times) and 2000 at 200 = 12000 every kill; sq.a(int) splits 2477, 1237, 617, 307, 149, 73, 37, 17, 7, 3, 1 as dragon.js and experience.js. The portal and the egg are built unconditionally (no first-kill test in 1.7.10; that is a later version). Port-read: dragon.js `deathTick` has the same ticks and totals.
- **Executed (port):** tests below; before the fix 5 of the 6 pickup/equip cases and 3 of the 4 credit cases fail.
- **Port-read, not re-proved:** the egg's exact cell offset and the portal ring were not re-read against xa.b(II) this batch (existing dragon death tests cover them).

## Verification
- `node --test --test-concurrency=2 src/credit105-b105.test.js`: 10/10; with the source files reverted 6 fail (pickup/equip) and 3 fail (dragon credit).
- Neighbours, pickup/dispense/sleep/xp/entity-simulation group: 42 files, 254 pass, 0 fail; dragon/stats/scoreboard/credit group: 40 files, 287 pass, 0 fail. `node --check src/main.js` ok. No full npm test, no build (only a pure-module import added), no browser.

## Found wrong in the batch 104 list
- Follow-up "crystal-heal kill passes no player source, native credits via attackingPlayer": confirmed, plus a second gap it hid: the dragon's recentlyHit never counted down.

## Follow-ups
- Single player credits mobKills for non-direct kills only for the dragon; a mob a player hit that then dies of fire/fall is still not scored in single player (stats-live.js tests `source.player` only; the server does it through KillCredit). Native credits it (aX). Not changed: needs the single player CombatTracker for the best-attacker rule.
- `main.js` lines are code-read only. Browser-only: nothing checked.
