# mobrec104 track note, batch 104

## Summary
1. Per-player hurt-window countdown on the dedicated server (Executed + Port-read).
   - `src/entities.js`: `runExtraTurns(e)` plus two calls in `tickMobs`; a non-lead player's countdown runs at his own place among the mobs.
   - `src/multiplayer/server-mobs.js`: each view carries `stamp`, a `countersOwed`/`countDown` pair on its survival, and `tick()` sets `mobs.extraTurns` for every non-lead view.
   - `src/mobrec104-b104.test.js`: 4 tests (a zombie between two players' places, before and after both, three players, once-per-tick). 3 of 4 fail without the fix.
2. Landing on the same tick as a mob hit, and PvP hits against the countdown: already native. Executed records `public/research/mobrec104-hurt-order-reference.json` (183 records, from `tools/probes/Mobrec104Probe.java`, `tools/verify-mobrec104.mjs`) replayed through `DedicatedSimulation` by `src/mobrec104b-b104.test.js` (7 tests), no divergence.
3. Mob family: ghast (class `yd`, EntityFlying `sr`). Six executed records (`public/research/enderman-wolf-b104mr-ghast-reference.json`, probe `EndermanWolfScenarios.run104`, `EW_SET=b97mr EW_B104=1 node tools/verify-endermanwolf.mjs`), replayed by `src/mobrec104c-b104.test.js` (10 tests, 8 fail without the fixes). Fixed:
   - `src/blaze-ghast-mobs.js` `ghastFly`: EntityFlying picks its friction before the move (previous onGround, `slipperiness * 0.91`, 0.8 in water); the port read onGround after the move (first divergence at tick 0).
   - Same fix in the client copy (`moveClient` in `src/entities.js`).
   - The held target is dropped only when the player is dead (`sa.K`); a player who turns creative or sits at health 0 is still aimed at until the next 20-tick lookup. The port dropped it at once.
   - A ghast corpse (health 0) floats on with `ghastFly` (no gravity, friction 0.91); the generic corpse walk applied gravity and drag (`dying`).
   - The ground-skimming ghast plays step sounds (`moveSteps` after the move).
   - `src/enderman-wolf-replay.js`: `d: "ghast"`, the ghast charge/fire sounds (world events) filtered like the blaze's, and native fire cells at y=0 ignored for the ghast records.

## Evidence
- Executed: all three record sets above (real obfuscated 1.7.10 classes `mw`, `yd`, `sr`, `ahb`).
- Bytecode-read: `yd.bq` (target kept until `sa.K`, `ahb.b(DDDD)` lookup every 20 ticks skips creative), `sr.e` (friction before move).
- Port-read: tick order [walk: countdown, mobs] then [network].
- The fireball's Explosion uses an unseeded `new Random()` (agw.<init>) for the fire roll, so the fire cells (and a player burning in them) are not replayable. The replay ignores native y=0 fire/air cells for the ghast records and the near/far/leave tests accept a first divergence that is exactly one health of burn damage.

## Verification
- `node --test --test-concurrency=2` over 58 listed files (blaze/ghast, fireballs, squid, corpse, flyturn, mobrec87..104, enderman-wolf-b4x, legacy-body, mobpush, piston, spcopy86, serverplayer-b47, entities): 1300 tests, 1300 pass.
- `npm run build` once: ok.

## Found wrong
- `src/flyturn-b51.test.js` modelled the probe's `pl.K = true` (player entity dead, ticks 151-200) with a creative player. Natively a creative player does not drop the held target (executed b97mr-ghast104-creative), so the test now sets `ai.player.absent` for that window instead (the executed b51ft rows are unchanged).

## Follow-ups
- Fire from ghast fireballs cannot be compared to native (unseeded RNG); only its absence of other divergence is proven.
- Not proven: ghast knockback on a fireball punch in multiplayer, client-copy friction (code-read only, no record).
- Browser-only: how the corrected ghast motion looks.
