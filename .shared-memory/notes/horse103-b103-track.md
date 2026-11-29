# horse103 (batch 103) track note

Branch `batch103-horse103`, cut from main 4cb4ca6b9 (release 0.131.0). Scope: S08 teleports (server and client).

## Summary (file by file)
- `src/multiplayer/server-vehicles.js`, `server-horses.js`, `server-riding.js`: every mount (cart, boat, horse, pig) calls `sendPosLook` after `p.mount` is set and before `seat(p)`, so the S08 carries the player's own pre-seat pose and yaw/pitch and expects one C06. The client already applies `posLook` (look) and answers `posLookAck`.
- `src/multiplayer/server-dimensions.js` `arrive`: a trip Overworld -> End (not a respawn) first queues `posLook` (100, 50, 0, yaw 0, pitch 0) before the `dimRespawn`; two C06 are expected (the client acks the posLook and the dimRespawn).
- Tests: `src/horse103-b103.test.js` (2). Old tests that mount and then send input updated because they encoded the missing mount S08 (the gate dropped their input): `horse98-b98`, `mphorse76-b76`, `mphorserules77-b77`, `mpriding2-b62` clear `p.s08` after mounting (the client's C06).

## Evidence
- Bytecode-read `mw.a(sa)`: calls `yz.a(sa)`, then `nh.a(new hx(0, player, this.m))` (S1B), then `nh.a(x, y, z, yaw, pitch)` (S08) with the player's own fields. `yz.a(sa)` only sends the first S08 on the dismount path (`m(sa)` dismountEntity); a mount goes to `sv.a(sa)` (Entity.mountEntity), no packet. So a mount is S1B + one S08 (dismount stays S08, S1B, S08).
- Bytecode-read `mw.b(int)`: (ap 1, target 1) = End exit: achievement, `World.removeEntity`, `playedCredits`, S2B(4, 0); no S08, no transfer. The port's credits path (`dragonCredits`, then `finishCredits` on the C16 respawn) matches, and its respawn sends one S08. (ap 0, target 1): achievement, then S08 at `MinecraftServer.a(1).l()` = provider `h()`; `aqr.h()` bytecode returns (100, 50, 0), yaw/pitch 0, before `oi.a(mw, int)` (S07 ... its own S08). Every other trip (Overworld <-> Nether, End -> Overworld by portal): achievement pc.y, then `oi.a` only. So the End entry is the only trip with two S08 and two C06.
- Port-read: the S08 of the End entry arrives before the `dimRespawn`; the client acks each.
- Bytecode-read `nh`: `nh.a(jd)` has no timeout, `hasMoved` stays false until a packet at the target arrives. Item 3 decision: KEEP the 40-tick fallback. Native clients always answer (`bjb.a(fu)` replies to every S08) over TCP, so the native gate never needs a timeout; the port also talks over an ordered socket, but its clients can be old builds, bots or test harnesses that never send `posLookAck`, and the port has no kick for it. The fallback only affects a client that is already not following the protocol. Documented in `server-pos-look.js` already; no change.
- Bytecode-read item 4: `nh` calls its own `a(DDDFF)` at offsets 963, 1323 and 1549, in the "moved wrongly" / "moved too quickly" rollbacks of `a(jd)`, which compare the client's sent position with the server's. The port client sends no position (controls and look only; the server simulates), so no such comparison exists and no analogue is invented.

## Verification
- `node --test --test-concurrency=2 src/horse103-b103.test.js`: 2/2 pass; with `server-vehicles.js` and `server-dimensions.js` reverted: 0 pass, 2 fail.
- 38 neighbouring test files (naming the touched modules or makeSide): 364/371, the 7 failures were the old mount tests above (fixed, see Summary).
- Touched and neighbour files (horse98/101/102/103, mphorse76, mphorserules77, mpriding2, mpvehicles, mpvehicles3): 79/79 pass.
- `npm run build`: not run (imports are node-free and already used by the same modules).

## Found wrong in the batch 102 list
- None. The horse102 follow-up "mountEntity S08" was in its own callers list but not modelled; now done.

## Follow-ups
- Open: the port seats the player on the mount at once (`seat`), while natively `updateRiderPosition` runs the next tick, so the S08 is the pre-seat pose; the client applies look only, not position. EntityHorse.mountTo also copies the horse's yaw/pitch to the rider before the S08; the port does not copy it into `p.yaw/pitch` (not checked further).
- Browser-only: nothing checked.
