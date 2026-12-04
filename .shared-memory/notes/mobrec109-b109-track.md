# mobrec109 (batch 109) track note

## Summary
Scope items replayed from 45 executed records (probe `tools/probes/EndermanWolfProbe.java` EW_B109, `run109` in EndermanWolfScenarios.java, references `public/research/enderman-wolf-b109mr-{water,thorns,thorns2,baby,rider}-reference.json`): Flame arrow on a mob in water, Thorns on a mob that hits a mob, arrows against a baby, arrows against a horse rider. 42 of 45 replay with no divergence; 3 are open. Eight port gaps fixed with tests (`src/mobrec109-b109.test.js`, 14 tests, 1 skipped = the documented open records). Item 2 (sun on a boat or minecart) is bytecode-read only.
Shared files touched: `src/entities.js`, `src/bow.js`, `src/mob-steps.js`, `src/projectiles.js` (plus replay `src/enderman-wolf-replay.js`). Not touched: `ai.js`, `server-mobs.js`, `survival.js`, `server-inhabited.js`.

## Evidence
Executed (real 1.7.10 jar, replayed per tick):
- Splash volume reads the motion before Entity.moveEntity zeroes a blocked axis (preMoveX/Y/Z in entities.js).
- Swim sound pitch uses float 0.4F (mob-steps.js).
- A shooter's own arrow runs victim Thorns and shooter Bane on itself (bow.js, guard removed).
- A foal horse's arrow box uses the growth scale (projectiles.js).
- A growing foal's setSize nudge counts toward distanceWalkedModified (horse only; the b96 cow calf record b96mr-cow-calf-grow-9913 shows no such step sound for a cow, left open).
- A horse ridden by any entity counts gallop steps (wood sound); a riding mob adds no step distance; a legacy EntityMob rider (pigman) still runs EntityCreature.updateEntityActionState.
Bytecode-read:
- sa.d: updateFallState at offset 1458 precedes the blocked-axis zeroing at 1470-1495; step distance needs g_(), no flag, m == null (1526-1541).
- zc.h 1065-1100: Thorns and Bane tests only `c != null` and instanceof sv.
- wi.a(III, aji) offset 51 tests `l != null`.
- yq.e / yl.e (sun burn): no read of ridingEntity (m). A rider on a boat or minecart burns and wears its helmet. Test in mobrec109-b109.test.js.
Port-read: sunIgnite reads no mount.

## Verification
- `node --test src/mobrec109-b109.test.js` run 3 times in a row: 13 pass, 1 skipped each (then 14 pass with the item 2 test).
- With the four src files reverted to HEAD (copied aside, no git stash) 10 of 14 tests fail; all pass with the fixes.
- Regression set (71 files, `--test-concurrency=2`): found 2 failures. The cow calf one was real (fixed by limiting the nudge to horses). `horse89-b89.test.js` "sneak tick" failed once (sneakCeiling tick 7 x 64.003 vs 64) and passed in 5 later runs: looks like an unseeded flake, not from this track (not investigated).
- No full npm test, no browser checks. Build not run (projectiles.js now imports horse.js; the replay and tests load it without a cycle).

## Found wrong in the batch 108 list
The port was wrong in the eight gaps above (all were previously unreplayed, not claimed matching). Nothing in the b108 claims was contradicted except that the step/sound path for riders and foals had never been run against a record.

## Follow-ups
- Open executed records: `b97mr-rider109-player-10967` and `-flame-10968` (skeleton tick-1 pitch native -3.24 vs replay -0.37; in the replay the server-copy player's y is 0.7 after updateRiderPosition and 0 after ai.beginTick, cause not found); `b97mr-thorns109-pigman-0-10926` (tick 177: native pigman draws a wander path, replay draws only i180 i120 f f).
- Executed record for a mob on a boat or minecart: the probe does not tick vehicles and the replay has no mob-on-vehicle seat; only bytecode-read so far.
- Cow calf growth step sound differs from the foal (see above): species-specific, unexplained.
- Browser-only: none run (rule).
