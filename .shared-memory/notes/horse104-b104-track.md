# horse104 (batch 104) track note

Branch `batch104-horse104`, cut from main e1d083b9e (release 0.132.0). Scope: mount seat timing, mountTo look copy, rider yaw driving the mount.

## Summary (file by file)
- `src/multiplayer/server-vehicles.js` (`act`), `server-horses.js` (`mount`), `server-riding.js` (`mount`): no immediate `seat(p)` after a mount. The S08 is sent at the pre-seat pose and the player is seated by this tick's `afterRiders` (after the mount's own update), as `World.updateEntity` does.
- `src/vehicle-simulation.js`: the single-player cart/boat mount no longer calls `applySeat` at the click (horse and pig already were not seated until the next riding step).
- `src/horse-live.js`: new `mountLook(e)` (native rotationYaw/Pitch of the horse -> port look, pitch clamped).
- `src/multiplayer/server-horses.js`: a horse mount copies the horse's look into `p.yaw/p.pitch` before `sendPosLook`, so the S08 carries it (the client already applies posLook look).
- `src/player-edit-simulation.js`, `src/main.js`: single player applies the same copy through a new `setLook` hook (one line in `main.js`, code-read only).
- `tools/probes/Horse104Probe.java` (new), `public/research/horse104-reference.json` (executed records), `src/horse104-b104.test.js` (4 tests).

## Evidence
- Executed (Horse104Probe, real wi/wo/xi/xs/mw/ahb.h): `Entity.mountEntity` moves nothing; packets are S1B (hx) then one S08 at the player's pre-seat position. `ahb.h` over [rider, mount] skips the rider in the list and updates it right after its mount: the rider's own update sees the pre-seat position in the first tick, then the seat equals the mount's post-update position (boat/cart mount moved 3.0 -> 2.98 first). Same for horse, pig, boat, cart.
- Executed: horse mount (`wi.a(yz)`): player yaw/pitch become the horse's (123/17 from 10/-30) and the S08 carries 123/17. Pig, boat, cart: S08 carries the player's own look, look unchanged. Bytecode-read `wi.i(yz)`: `yz.y = y; yz.z = z; o(false); p(false); if !remote mountEntity`. `wo.a(yz)` has no look copy.
- Port-read: the port's actions run after the players' own update and before `vehicles.tick`, so removing the immediate seat gives the native order (network phase, then the world pass seats).

## Verification
- `node --test --test-concurrency=2 src/horse104-b104.test.js`: 4/4 pass.
- With `server-horses.js` and `server-vehicles.js` reverted: 2 of 4 fail; restored: 4/4.
- 76 neighbour files: 858/860 first run; `horse89-b89` passed alone (flake under load) and `horse95-b95` "eyes above the water keep the rider on" failed because it encoded the immediate seat (the player stood inside the pool at the click; natively its first update also runs at the pre-seat pose, per the probe). Test fixed by standing the player above the pool before mounting; then horse89 + horse95: 11/11.
- `mountLook` lives in `src/mount-look.js` (re-exported by `horse-live.js`) because importing `horse-live.js` into `player-edit-simulation.js` made an import cycle (`HORSE_ENTITY` before initialization).
- `npm run build`: not run.

## Found wrong in the batch 103 list
- Follow-up "the port does not copy the horse look": confirmed and fixed. "Seats at once": confirmed and fixed for server (cart, boat, horse, pig) and SP cart/boat.

## Follow-ups
- Item 3 (rider yaw driving the horse / pig with carrot on a stick): not examined this batch; `horse-live.js` already documents `wi.e(FF)` (rider yaw copied, pitch * 0.5) as executed in horse92-reference.json (batch 92); the pig steering was not re-proved.
- Browser-only: the camera look change on a horse mount was not seen.
