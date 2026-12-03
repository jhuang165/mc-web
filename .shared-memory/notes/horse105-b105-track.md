# horse105 (batch 105) track note

Branch `batch105-horse105`, cut from main a7a09c06f (release 0.133.0). Scope: (1) rider steering on the dedicated server, (2) the three processPlayer re-teleports on the dedicated server.

## Summary (file by file)
- `src/horse105-b105.test.js` (new, 30 tests): item 1 and item 2 evidence.
- `src/multiplayer/server-move-check.js` (new): `checkReportedMove` and `moveCheckOn` (env `MC_MOVECHECK105=on`, default OFF).
- `src/multiplayer/simulation.js` (shared): one import and one line in `tick()` after `movePlayer` and before `serverCopyAfter`, `if (moveCheckOn()) checkReportedMove(...)`.
- `src/entities.js` (shared): one line, `export { collisionBoxes as serverCollisionBoxes }`.
- No change to `main.js`, `server.js`, `server-vehicles.js`.

## Item 1: rider steering on the dedicated server: already native, no code change
- Executed (pig-saddle-reference.json, real wo / ub, PigSaddleProbe): the test mounts a saddled pig on `DedicatedSimulation` with a carrot on a stick, sends the C0C and the rider's yaw (wire yaw `(180 - playerYaw) * pi / 180`), ticks the whole server and compares pig x, z and yaw with the record every tick. 7 rows with no boost, wear or creative variant (flat 220 ticks, turn 90, turnBack -170 with pig yaw 30, noAiSpeed, tempted 45, step, wall2) all match to 1e-6 (yaw 1e-3), turns included. The boost, wearBreak and creative rows are the stick wear, covered by `pig-saddle.test.js` and `mpriding2-b62`; not replayed on the server here.
- Bytecode-read (record in horse92-reference.json covers mob riders only): wi.e(FF) copies the rider's yaw (prevRotationYaw too), pitch * 0.5, strafe * 0.5, backward forward * 0.25. The server test drives a tame saddled horse through six phases (turns, pitched look, backward, strafe, combined) and equals the single-player ridden horse (`horseRideThink`) tick for tick (x, z to 1e-9, yaw and pitch exact), and asserts `rotationYaw == f(rider.yaw % 360)` and `rotationPitch == f(rider.pitch * 0.5)` each tick. The server path calls the same `horseRideThink` with the rider record `riderInput` fills. Port-read: no divergence, no fix.
- Limit: the horse comparison is server versus the port's single-player path, not versus a new executed horse record with a player rider (horse94-reference.json playerRider covers the decay of the input; that one is replayed by horse94).

## Item 2: moved too quickly / wrongly / newly colliding
- Bytecode-read (`nh.a(jd)`, already documented in `server-process-player.js`): too quickly `d25 > 100` (squared sum of min(|packet - accepted|, |motion|)) and not the integrated owner; wrongly `d25' > 0.0625` after the copy's `mw.d(delta)` (dy within 0.5 counted 0), not creative; collides: box shrunk 0.0625 free at the accepted spot and not free at the packet spot. Each answers `setPlayerLocation(o, p, q)`.
- Port-read, a structural finding: the browser multiplayer client sends no position at all (`input` carries controls and look; `main.js applyMultiplayerTick` sets the client's position from the server row, no client physics, no reconciliation). The native "packet" therefore does not exist; the port's analogue is the server's own `movePlayer` result as the packet and the server copy (`serverCopy`, b82) as the copy. Natively the checks catch a client whose physics disagree with the server; here they can only catch the server disagreeing with itself.
- Implemented under `MC_MOVECHECK105=on` (default off): same functions as the single-player copy (`movedTooQuickly` with owner false, `movedWrongly`, `needsCorrection`, `shrunkBox`), on the walking branch only (not riding, sleeping, dead, or while an S08 is unanswered). A correction puts the entity back at the accepted spot and sends an S08 through `sendPosLook` (so the C06 gate holds and `/netstat` counts it as S08 through the existing posLook writer); `p.corrections` counts them.
- Executed (port, node): measured false corrections with the flag on, survival and creative, 9 scenes each, via `DedicatedSimulation`: walk 60 ticks, sprint, sprint-jump 80, backward / strafe / turning / sneak, stairs up (walk), stairs sprint-jump, swim into a 3-deep pool with jump, ladder climb 60 ticks, ladder sneak-hold. Result: 0 corrections, 0 S08 and a trajectory identical to flag off in all 18 runs (asserted that the stairs, the pool and the ladder were really used). Direct unit cases: a 12-block move with 12 motion is "quickly"; a move through a wall the copy cannot enter is "wrongly" in survival and "blocked" in creative (creative is exempt from wrongly only); in the tick a 40-block launch (port and copy motion) answers with an S08 and the entity returns, and does nothing with the flag off.
- Caveat for the lead: this measures only the server against itself. Whether a real browser client would trigger corrections cannot be measured, because that client does not send positions. Enabling the flag is harmless today (0 corrections) and gives no protection until a client sends its own position (which would also need client-side prediction, a separate large item).

## Verification
- `node --test --test-concurrency=2 src/horse105-b105.test.js`: 30/30.
- With the `simulation.js` hook reverted: 1 of 30 fails (the in-tick launch test); restored 30/30.
- 35 neighbour files (horse90-105, mphorse76, mpriding2-b62, pig-saddle, spcopy85-99): 309/309.
- `npm run build`: not run; `server-move-check.js` is imported by `simulation.js` only (already server-side, imports `entities.js`), uses `typeof process` guard.

## Found wrong in the batch 104 list
- Nothing; the follow-up "pig steering was not re-proved" is now proved on the server.

## Follow-ups
- A client position report plus client prediction would be needed for the three checks to mean anything against real physics.
- Browser-only: nothing seen in a browser.
