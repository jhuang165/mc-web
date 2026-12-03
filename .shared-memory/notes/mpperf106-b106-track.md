# Batch 106 mpperf106: movePlayer scratch objects, no-closure pushOutOfBlocks

## Summary
- New `src/mpperf106-fast.js`, `MC_MPPERF106=on|off|verify` (default on, `typeof process` guard so the browser takes the default). Off runs the b105 text. Imports nothing.
- `src/player-physics.js` (shared with single player): the `motion.update` argument pair, the water box (inline arithmetic of `entityWaterBox` of the player box), the `playerBox` closure's array, the `pushed` literal and the `webMove` axes list are module scratch objects in on/verify. Kept fresh on purpose: the result object, `oldPosition` (callers destructure and may keep them) and the moveEntity `body`.
- `src/entities.js` (shared): `pushOutOfBlocks` in on mode walks two constant corner arrays with an indexed loop and a closure-free `pushOutCorner106` (the off form built 5 arrays and 4 closures per call). Same corner order and tests. Only `player-physics.js` calls it.
- `tools/bench-alloc81.mjs` prints `mode106`; the mode regexes of the b86..b101 tests allow `mode106=`.
- No change to `server.js` or `simulation.js`.

## Evidence
- Executed (hashes, `--state`, 150 ticks, this base, equal for off, on, verify): travel `d532edb06f927a64,c8c6d6472cbda5c2,e699fa90db928300`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `773b91dd7ede23bc,654d60f58e33e055,92199cb11035bf17` (travel's 2nd and 3rd differ from the b105 note's because main moved since; off is the reference here).
- Executed (bench, travel, 3 alternating pairs of 3 runs, heap growth KB/tick): item 1 alone off 1126, 1126, 1128; on 1106, 1112, 1115. With pushOutOfBlocks: off 1124, 1125, 1124; on 1103, 1099, 1100 (about -2.1%). ms/tick off 4.51, 5.09, 5.67; on 4.65, 4.74, 6.80 (shared Mac, noise exceeds the effect, no time gain claimed).
- Executed (heap profile, travel, 150 ticks): `movePlayer` self 6.2 MB (2.7%, b105) -> 2.13 MB (1.16%) of 183.5 MB; `waterAcceleration` 0.64 MB (0.35%).
- Executed (item 2 profile, top self sites after item 1): `next` 6.97 MB (3.75%, spread, none above 0.4 MB per parent in b105), `moveEntityBody` 4.76 (2.56%), `moveWith` 4.72 (2.54%), `updateAITasks` 3.33, `explosionBlocksWith` 3.12, `plain` server-mobs 2.99, `lootPickupOne` 2.98, `get width` ai.js 2.98, `tickMobs` 2.89.
- Port-read (why `body` stays fresh): `moveEntityBody` keeps a WeakMap record per entity (`keepBox` / `keptBox`), and a later call that finds a record at the same centre starts from the kept box instead of `x - half`. A reused body would hit that record and change last-ulp results of the player's move, so the body (and its WeakMap entry) must be new per call. That is most of the 1.16% still in `movePlayer` (the rest: result object, `oldPosition`, `moveInput` result and `webMove` map array inlined into it).
- Port-read (escape of the result): `serverSurvival.tick(p, moved)`, `stats.tick(p, moved)` and main.js destructure it, but tests and other callers may keep two results at once; reuse was not done.

## Verification
- `node --test --test-concurrency=2 src/mpperf106-b106.test.js`: 4 tests pass (trace equality for land, water, lava, ladder, web, edge, ceiling in off/on/verify; fresh result; pushOutOfBlocks over 400 positions; default mode).
- Wide run (all mpperf*-b* tests plus every test naming player-physics, movePlayer, pushOutOfBlocks, ladders, sneakEdge, soul sand: 92 files, run under bash): 1538 tests, 1538 pass, 0 fail.
- Fails-without-the-fix: not applicable, equivalence checks that need `mpperf106-fast.js` (absent on HEAD). No full npm test, no build (no new browser-visible import: `mpperf106-fast.js` imports nothing), no browser.

## Follow-ups
- Open, each at or above 1% and not movePlayer: `moveEntityBody` 2.56%, `moveWith` 2.54% (b103 numbers unchanged), `updateAITasks`, `explosionBlocksWith`, `plain`, `lootPickupOne`, `get width`, `tickMobs`. `movePlayer` self 1.16% is the escaping result/body described above.
- Browser-only: nothing seen; `player-physics.js` runs in the browser with the default (on) mode, covered by the trace tests only.
