# Batch 108 mpperf108: skip-same entity field stores (MC_MPPERF108)

## Summary
- New `src/mpperf108-fast.js`: `MC_MPPERF108=on|off|verify` (default on, `typeof process` guard, imports nothing). Off is the b107 text.
- `src/entities.js` (shared): `moveEntityBody` stores x, y, z only when `!Object.is(old, new)`; `tickMobs` does the same for the nine previous-state copies (px, py, pz, prevRotationYaw, silverfish renderYawOffset, prevRenderYawOffset, prevRotationYawHead, prevRotationPitch, prevLimbSwingAmount). One import line.
- `src/ai.js` (shared): `updateAITasks` stores `e.yaw` only when it changed. One import line.
- `tools/bench-alloc81.mjs` prints `mode108`; the mode regexes of 11 old tests gained `(mode108=\w+ )?` after `(mode107=\w+ )?`: mpperf86, 87, 88, 89, 90, 96, 97, 98, 99, 100, 101 (`-b*.test.js`). Regex only.
- Not changed: `explosionBlocksWith`, `plain` (server-mobs.js), `get width`, `explosion.js`, `server-mobs.js`, `simulation.js` (see Evidence for why).

## Evidence
- Port-read: mob number fields are "any value" fields (mpperf88), so each double store allocates a HeapNumber; a store of an unchanged value allocates for nothing. Skipping it is exact (`Object.is`: -0, NaN, undefined stay as before).
- Executed (hashes, `--state`, 150 ticks, equal for off, on, verify, and equal to the b107 values): travel `d532edb06f927a64,05ad2545e15501f4,791ac8954662a08b`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `13aadae4ef24ba45,d72875b371388f77,5f183e1286291619`.
- Executed (heap profile, travel, 2 runs x 150 ticks, last run sampled, self MB / share; off run1, run2 -> on run1, run2): total 174.2, 173.1 -> 175.2, 174.3. `moveEntityBody` 5.47 (3.14%), 5.30 (3.06%) -> 5.60 (3.19%), 4.85 (2.78%); `tickMobs` 3.34, 3.49 -> 3.47, 3.43 (about 1.96%); `updateAITasks` 3.03, 3.18 -> 3.47, 3.29; `explosionBlocksWith` 3.14, 3.18 -> 3.21, 3.14; `plain` 3.09, 2.91 -> 3.12, 3.03; `get width` 2.95, 2.05 -> 2.17, 2.00. All within run-to-run noise: no reduction shown on travel (every mob moves each tick, so x and px change and nothing is skippable). Pen (mobs mostly still): total 42.9 -> 43.5 MB, moveEntityBody 2.46 -> 2.37, tickMobs 2.65 -> 2.51, heap growth 307 -> 305 KB/tick: also inside noise.
- Executed (microbench, one zombie, `moveEntity` 5000 calls, no GC in the loop, 2 runs per mode): a zero move 48.8, 48.8 B/call off vs 32.8, 48.3 on; a small move 96 to 151 off vs 96 to 129 on. Too noisy to claim a saving beyond "at most the 16 B per skipped store of a fully resting entity".
- Port-read (why the rest stays): the allocations the b107 note attributed to the field stores are stores of values that change every tick for a moving mob, so they are the minimum; `explosionBlocksWith` already runs on the pooled flat set (b95) and its remaining bytes are the returned list and float helpers; `plain` is the per-watcher packet copy; `get width` boxes the double a non-inlined getter returns. None attributed further, none changed.
- No time gain claimed (no timed repeated runs).

## Verification
- `node --test --test-concurrency=2 src/mpperf108-b108.test.js` plus all mpperf86..107 tests (23 files): 116 tests, 116 pass.
- 40 older tests naming moveEntity, updateAITasks or silverfish (entities, collide81, ladders, mob-steps, ...): 600 tests, 600 pass.
- Fails-without-the-fix: the new test imports `mpperf108-fast.js` (absent on HEAD); equivalence test, not a behavioural fail check. No full npm test, no build (the new module imports nothing), no browser.

## Found wrong in the batch 107 list
- "moveEntityBody 2.5% is the entity field stores": true for moving mobs, but then they cannot be skipped; skipping unchanged stores shows no measurable heap change on travel or pen. The 2.5% to 3% share stays.

## Follow-ups
- Open: `moveEntityBody` shape (a "double" field representation for x, y, z would stop boxing but mpperf88 chose "any value" on purpose), `tickMobs`, `updateAITasks`, `explosionBlocksWith`, `plain`, `get width`, `next`.
- The switch is cheap and exact, so it stays on; it only pays for mobs that sit still. Browser-only: none (server-side path).
