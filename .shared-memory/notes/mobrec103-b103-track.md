# mobrec103 (batch 103): dedicated-server hurt countdown, landing order, ocelot hunt records

Branch batch103-mobrec103 from main 4cb4ca6b9 (0.131.0). Probe: `tools/probes/EndermanWolfScenarios.java` `run103` (EW_B103=1 with EW_SET=b97mr), written by `tools/verify-endermanwolf.mjs`; output dir was `/tmp/b103-mobrec-out` (no new `tools/research/*103-probe` was needed: the existing harness compiles there).

## Summary (file by file)
- `src/multiplayer/server-survival.js` (one line), `src/multiplayer/server-mobs.js`: the dedicated server's player tick sets `survival.deferCounters` (mobrec102). The countdown of protection / hurtTicks / hurtTime runs at the player's turn in the world walk (`EntityWorld.tickMobs`). The AI's survival view forwards `countersOwed` and `countDown` to the real survivals of every player in that world (a countdown run on the view would shadow the flag there). Natively each player counts down at his own list place; the port runs all of them at the lead's turn.
- `src/ocelot-ai.js`: `OcelotAttack` keeps its own target field (uv.c, set in `shouldExecute`) and `resetTask` clears that field and the path, not the ocelot's attack target (the port nulled `m.attackTarget`).
- `src/entities.js` (one line removed): the tick of an ocelot no longer drops a dead attack target right after its own update. Natively the target tasks drop it in the next tick; the executed rows show the dead chicken still targeted in the tick of the kill.
- `src/wolf-ai.js`: `Leap` (wolf and ocelot) stores the target it chose in `shouldExecute` (um.b) and `startExecuting` uses that; no isEntityAlive test (um.a has none).
- `tools/probes/EndermanWolfProbe.java`, `EndermanWolfScenarios.java`, `tools/verify-endermanwolf.mjs`: `run103` (14 records), scan mode (`EW_B103=scan`) for the seed search, output `public/research/enderman-wolf-b103mr-ocelot-reference.json` (1.49 MB).
- Tests: `src/mobrec103-b103.test.js` (4: dedicated server), `src/mobrec103b-b103.test.js` (17: ocelot records; a separate file because `enderman-wolf-replay.js` changes module state the server tests must not share).

## Evidence
- Item 1 (landing vs walk): already native, no change. Bytecode-read (spcopy87 note, re-read here): the fall is `nh.a(jd)` (processPlayer) -> `mw.b(DZ)` handleFalling, in the network phase after the worlds; the port's `serverPlayerUpdate` (entities.js, after the list walk) deals the integrated server's landing damage and the client's `landPlayer` leaves it (`fallOwner`). On the dedicated server `finishPlayerMovement` runs in the player loop, in the same cyclic order as the fixed countdown (effects, movement, landing, attacks, then the next tick's countdown and mobs). Not re-executed: no probe has a landing coinciding with a mob hit.
- Item 2 (Bytecode-read mobrec102: `mw.h` holds `--bU` and `--hurtResistantTime` in the walk; `mw.i` runs from the movement packet after the worlds): the dedicated loop ran [countdown, effects, movement, attacks] then [mobs]. Cyclically native is [countdown, mobs] [movement, effects, landing, attacks]; the port now matches (effects, movement, attacks, countdown, mobs). A network-phase hit (a poison tick) is counted down once by the walk of the same tick: the mob sees hurtResistantTime 19 (port `hurtTicks` 9), not 20. The port's `hurtTicks` is the part of hurtResistantTime above 10 (a fresh hit sets 10).
- Item 3 (Executed): 14 records from the real classes (EndermanWolfProbe b97mr harness, wild ocelot `L`, tamed `U`, chicken `h`, chick `y`, one chance in 750 a tick to hunt), seeds picked by a scan of 100 two-chicken / one-chicken and 80 chick runs. Facts: 11 records end with the chicken killed (a hunt starts 18 to 600+ ticks in, the kill follows 24 to 110 ticks later), the tamed and the no-hunt controls never target. Before the fixes 35 of 100 scanned records diverged at the kill tick (target -1 vs 1), one more at tick 675 (a pounce cleared the target; the old Leap then read `null.x` and threw).
- Bytecode-read: `uv` (EntityAIOcelotAttack): a() sets c, d() `c = null` + `navigator.clear` only, b() tests `c.isEntityAlive`, dist <= 225, `!noPath || a()`, e() looks at c, speeds 0.8 / 1.33 (reach < d < 16) / 0.6 (d < 225), bite every 20 ticks at reach. `um` (EntityAILeapAtTarget): a() `b = getAttackTarget()`, null -> false, distSq in [4, 16], onGround, nextInt(5) == 0; c() reads b.
- Port-read: unchanged otherwise; all 14 records replay with no divergence.
- Not done, with reason: creeper swell and fuse, enderman teleport and block carry, slime, spider climb and chicken egg timers already have b87-b97 records; the ocelot hunt had only the b44 target-selection records.

## Verification
- `node --test --test-concurrency=2 src/mobrec103-b103.test.js src/mobrec103b-b103.test.js`: 21 pass.
- Fails without the fix: server-survival.js at 4cb4ca6b9: 2 of 4 fail (flag and the 19 / 9 read); entities.js + ocelot-ai.js + wolf-ai.js at HEAD: 14 of 17 fail.
- Targeted run 1 (19 files: mp tests naming survival / credit / health / combat / village / nether, mobrec102): 176 pass. Run 2 (83 files naming the ocelot / wolf / replay modules plus wolf.test.js, mobrec102-103): 1805 tests, 1804 pass; the one failure was my new server test, flaky because natural spawning (Math.random) could hurt the player or stand earlier in the list; fixed by turning `sim.mobs.spawning` off and counting only the test's zombie (8 of 8 reruns pass, with and without concurrency). No full npm test, no build (no new imports; `server-mobs.js` / `ocelot-ai.js` / `wolf-ai.js` gained no imports), no browser.
- A zsh slip started the whole suite once for a few seconds (`$FILES` does not word-split in zsh; the first command ran with an empty list after a failed glob); I stopped it at once. Later commands use `bash -c`.

## Found wrong in the batch 102 list
- "Fall damage and other landing hits: whether landPlayer runs before the walk is not re-checked": checked; native and the port agree (above).
- The port's ocelot target clearing and `OcelotAttack.resetTask` were non-native although the b44 ocelot records passed (they never kill a chicken).

## Follow-ups
- Players other than the lead count down at the lead's list turn on the dedicated server; native uses each player's own place (visible only with a mob between two players' list places).
- No executed record has a landing hit coinciding with a mob hit, or a PvP hit against the countdown; the order is bytecode-read.
- `main.js` untouched; nothing browser-only.
