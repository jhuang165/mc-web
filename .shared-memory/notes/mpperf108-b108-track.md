# Batch 108 mpperf108: size answer, stepDistance reads, explosion list (MC_MPPERF108); field representation findings

## Summary
- First commit 177a383d1 (skip-unchanged-store) was reverted by 87c9de274: no heap change on travel or pen, extra branches on hot paths.
- New `src/mpperf108-fast.js`: `MC_MPPERF108=on|off|verify` (default on, `typeof process` guard, imports nothing). Off is the b107 code.
- `src/entities.js` (shared): the AI's `mobSize` dep answers from `sizeObject108` (one frozen `{ width, height }` per (type entry, scale), numbers kept in "any value" fields); one import line.
- `src/mob-steps.js`: `mobStepEvents` reads `stepDistance` once and keeps the new value in a local (it read the late-added double field 3 times).
- `src/mpperf95-fast.js`: `FlatPositionSet95.list()` allocates the result at `this.count` (push regrew it).
- `tools/bench-alloc81.mjs` prints `mode108`; the mode regexes of 11 old tests (mpperf86, 87, 88, 89, 90, 96, 97, 98, 99, 100, 101 `-b*.test.js`) gained `(mode108=\w+ )?` after `(mode107=\w+ )?` (regex only).
- Not touched: `ai.js`, `explosion.js`, `server-mobs.js`, `simulation.js`.

## Evidence
- Executed (field representation): the mob number fields are deliberately Tagged ("any value", mpperf88 `mobShape88`): a Tagged store of a changed double allocates a HeapNumber, a load hands out the stored one. With `MC_MPPERF88=off` (Double fields) the travel heap is 306.6 MB vs 174.2 MB: `tickMobs` 3.08 -> 11.32 MB, `updateAITasks` 3.11 -> 7.38, `moveEntityBody` 5.42 -> 5.17 (only 0.25 less). So the `moveEntityBody` 5.4 MB is the Tagged stores of x, y, z (and fallDistance) of mobs that move every tick; making them Double would move the allocation to every megamorphic read (net +130 MB). Left Tagged. `%DebugPrint` shows x..bodyHeadYaw as HeapNumber fields (Tagged); `--trace-generalization` printed no entity lines of interest (Port-read: not conclusive on its own, the A/B above is the evidence).
- Executed (fractional fields outside `MOB_NUMBER_FIELDS` after 100 ticks, 4-player scene): `stepDistance` (3537 field-ticks), `reinforcement`, chicken wing fields. `stepDistance` is added late (non-spiders), so it is a Double field and each megamorphic read boxed.
- Executed (hashes, `--state`, 150 ticks, equal for off, on, verify, and equal to b107): travel `d532edb06f927a64,05ad2545e15501f4,791ac8954662a08b`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `13aadae4ef24ba45,d72875b371388f77,5f183e1286291619`.
- Executed (travel heap profile, 2 runs x 150 ticks, self MB; off run1, run2 -> on run1, run2): total 173.7, 174.6 -> 170.0, 169.0 (about -2.5%). `get width` 3.05, 3.00 -> gone (0.02); `get height` 0.80, 0.90 -> gone; `mobStepEvents` 2.12, 2.10 -> 1.57, 1.53; `moveEntityBody` 5.27, 5.46 -> 5.41, 5.43 (unchanged); `tickMobs` 3.19, 3.22 -> 3.25, 3.14 (unchanged); `updateAITasks` 3.21, 3.19 -> 3.23, 3.20 (unchanged); `explosionBlocksWith` 3.19, 3.16 -> 3.16, 3.15 (unchanged); `plain` 3.00, 2.95 -> 2.97, 3.06 (unchanged).
- Executed (bench, travel, heap growth KB/tick, 2 alternating pairs of 3 runs): off 1055, 1052; on 1033, 1036 (about -2%). ms/tick off 3.99, 3.92; on 4.19, 4.20 (noise on a shared Mac; no time gain claimed, and the on runs were not faster).
- Executed (microbench, one 4-radius blast, 1089 positions, no GC in the loop): 135.0, 137.5 -> 120.9, 121.7 B per position (-10.5% per call). It does not show in the travel profile (few blasts; the 3.2 MB attributed to `explosionBlocksWith` there is something else, not found).
- Port-read (stays): `plain`'s allocation is the per-packet `{ ...pk, i }` copy that watchers share (output, b87); `updateAITasks` 3.2 MB is the e.yaw store and inlined helpers (the skip-unchanged store showed no change), not attributed further; `moveEntityBody` as above.

## Verification
- `node --test --test-concurrency=2` on `src/mpperf108-b108.test.js` + all mpperf86..107 tests + tests naming mobStepEvents, explosionBlocks, FlatPositionSet95, mobSize (30 files): 175 tests, 175 pass. 45 more tests naming updateAITasks, Brain, silverfish, explode, Explosion: 441 tests, 441 pass.
- Fails-without-the-fix: equivalence tests importing `mpperf108-fast.js` (absent on HEAD). No full npm test, no build (new module imports nothing; mpperf95-fast.js, mob-steps.js and entities.js only gain the import), no browser.

## Found wrong in the batch 107 list
- "moveEntityBody 2.5% is the entity field stores": true, but they are Tagged on purpose; the Double alternative costs 130 MB more (measured). Not fixable by initialisation.
- "`get width` boxes the double a non-inlined getter returns (a SIZE field is Double; making it Tagged would box on the 2 stores)": a per-(type, scale) frozen object stored once avoids both.

## Follow-ups
- Open: `moveEntityBody` Tagged stores, `tickMobs`, `updateAITasks`, `plain`, `next`, the unexplained `explosionBlocksWith` bytes in travel, `reinforcement` and chicken wing fields (rare).
