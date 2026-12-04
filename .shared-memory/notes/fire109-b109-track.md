# fire109 b109 track (batch 109, 2026-12-03)

Branch `batch109-fire109` in `wt109-fire`, cut from e43a60b4d (0.137.0). Predecessor: `fire108-b108-track.md`. Does not claim full parity.

## Summary
- Item 1 (away run random ticks): premise was wrong, the away run must have none. No code change. See Evidence.
- Item 2: `src/multiplayer/simulation.js` (one hunk in the constructor): `hardcoreTick(this)` after the saved difficulty is read, so a hardcore server is Hard from load (it was Hard only from the first tick; `--difficulty 0` plus hardcore left Peaceful until then). `src/servercommands-b59.js`: `setDifficulty(d)` keeps 3 when `sim.hardcore` (a `/difficulty` from a command block ran after the tick's `hardcoreTick`, so fire later in that tick read the lowered value). Nether and End fire read `sim.difficulty`, so they follow.
- Item 3: `public/research/parity.md` fire row reworded (removed "humidity ignored", "no End/netherrack/portal rules", "approximated random-tick set"; added the batch 108/109 evidence). `remaining-gaps.md` untouched.
- New: `src/fire109-b109.test.js`, `tools/probes/Fire109AwayTickProbe.java` (copy in git-ignored `tools/research/fire109-probe/`).
- Shared files touched: `src/multiplayer/simulation.js` (one line), `src/servercommands-b59.js`. Not touched: `away-world.js`, `main.js`, `weather.js`.

## Evidence
- Executed (Fire109AwayTickProbe, the real `mt.g()` = WorldServer.func_147456_g on an instance made with Unsafe.allocateInstance, playerEntities empty, a 5-chunk stale activeChunkSet, a counting Random): `{"players":0,"activeSetBefore":5,"activeSetAfter":0,"randomDraws":0}`. No chunk is visited and no block tick or Random draw happens.
- Bytecode-read: `ahb.C()` (setActivePlayerChunksAndCheckLight) clears `F` then adds the (2r+1)^2 square around each entry of `ahb.h` (the world's own players); `mt.g()` calls it and loops only `F`. The 3 random positions per section come from inside that loop, so a world with no players ticks nothing randomly. The per-player square is Executed in the batch 67 `ActiveChunksProbe`. This agrees with `dimensions.md` batch 30 ("with the player elsewhere the Overworld takes no random ticks") and `away-world.js`'s header. Giving the away run `weather.blockTick` would be non-native; I left it out.
- Not run: a positive control with a real player (needs a full WorldServer, ChunkProviderServer and view distance).
- Bytecode-read: `MinecraftServer.a(rd)` loops every WorldServer: if `WorldInfo.isHardcore` (ays.t) then `ahb.r = rd.d` (Hard) and no use of the argument; else non-hardcore branches set `ahb.r = arg`. So hardcore is Hard in every dimension whatever `/difficulty` says.
- Port-read: `sim.hardcore` is the creation-time flag kept in the save; `ServerLightning` and `server-nether.js` define `fire.L.difficulty` as `sim.difficulty`. The server's CommandDifficulty message still prints the requested name (native does too; Port-read, not re-verified this batch).

## Verification
- `node --test --test-concurrency=2 src/fire109-b109.test.js` x3: 2 of 2 each. With the two source files reverted to HEAD: 0 of 2 (both fail).
- Related, concurrency 2: serverprops-b69, servercommands-b59, fire109-b109, mpnether3-b63, dimension-ticks, fire108-b108: 56 of 56. No full `npm test`, no build (no import changed), no browser.
- No test for item 1 (nothing to fix; the probe is the evidence).

## Found wrong in the batch 108 list
- The fire108 follow-up "the away run runs no random block ticks ... a fire there advances only on its scheduled ticks; the native world also adds fire's random ticks" is wrong for the away case: natively there are none either. Its other follow-up (hardcore Hard on the server) was a real gap, closed above.

## Follow-ups
- Browser-only: nothing seen in a browser.
- A hardcore world's `sim.difficulty` is also saved as 3 (the save writes the pinned value); native stores the world's own difficulty in level.dat separately. Not changed.
