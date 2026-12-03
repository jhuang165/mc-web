# Batch 105 mpperf105: indexed loops on per-tick server paths, callee boxing not reproduced

## Summary
- New `src/mpperf105-fast.js`, `MC_MPPERF105=on|off|verify` (default on). Off runs the b104 text. Imports nothing. Exports `fast105`, `fail105`, `LADDER_SIDES105`.
- `src/entities.js` `runExtraTurns`: indexed loop over the same live array (a turn added by a run is still visited), no array iterator per entity (runs for each entity when extra players exist).
- `src/item-entities.js` `tick`: indexed loop over `this.items` (live, as the iterator was).
- `src/multiplayer/server-stats.js`: the wrapped `mobs.tick` walks `this.entities` with an index.
- `src/multiplayer/server-support-loss.js`: the four ladder neighbours are a frozen module list, not a literal of 5 arrays built on every block change.
- `tools/bench-alloc81.mjs` prints `mode105`; the mode regexes of b86..b101 tests allow `mode105=`.
- No change to `server.js`, `simulation.js` or `server-mobs.js`.

## Evidence
- Executed (item 1, callee boxing): tried one `sweepX/Y/Z` call per axis over the whole box list (one returned number per axis instead of one per box) in `moveEntityBody`. Travel bench heap growth KB/tick, 3 alternating pairs: off 1123, 1127, 1125; on 1126, 1126, 1126. Zero difference, so `offsetX/Y/Z` are inlined by TurboFan and their returns are not boxed; the change was reverted, not committed. `growInto` returns the scratch array (no allocation on the server path). The micro harness `/tmp/b105-mpperf-move.mjs` swings 112 to 145 B/call between identical runs (JIT state), so it cannot resolve a 1% effect; the travel bench is steady (about 1125 KB/tick).
- Executed (heap profile, travel, 150 ticks, 230.6 MB sampled): `next` 9.5 MB (4.1%) spread over about 60 parents, none above 0.4 MB (0.17%); `movePlayer` self 6.2 MB (2.7%, player-physics.js, shared with single player, out of scope); `moveEntityBody` 5.3 MB (2.3%); `values` 3.4 MB (1.5%) spread over about 25 sites, none above 0.17 MB; `plain` 2.7 MB (1.2%).
- Executed (bench, travel, 3 alternating pairs of 3 runs): heap growth KB/tick off 1124, 1129, 1123; on 1110, 1123, 1124 (about -0.5%). ms/tick off 5.82, 6.61, 7.08; on 6.26, 6.22, 7.29 (Mac shared; noise exceeds the effect, no time gain claimed).
- Executed hashes (`--state`, 150 ticks) equal for off, on, verify (checked with the item 1 experiment in place, and the loops of this commit are covered by the test): travel `d532edb06f927a64,c02b19a5a495944e,cd51c829cbafd7fa`, pen `d086204fea891b9e,ae05bf9079f7a664,3af862547ec8f96a`, terrain `773b91dd7ede23bc,72fefa63420ea0ec,a06aa96ac53ae67c`.
- Port-read (item 4, `plain`): since b87 every watcher of a non-spawn packet already shares one `{ ...pk, i }` copy; what remains is one copy per packet, which cannot go without writing `i` into the shared source packet (other readers keep it). Spawn packets copy per watcher but are not steady-state. Not changed.
- Port-read (item 3, `host.players.values()`): the per-tick loops iterate at most 16 players and each site is below 0.2% of the heap; a cached player array would need every `players.set/delete` to invalidate it (riskier than the gain). Not changed.

## Verification
- `node --test --test-concurrency=2 src/mpperf105-b105.test.js`: 4 tests, 4 pass. Wide run (all mpperf*-b* tests plus tests naming runExtraTurns, item-entities, server-stats, server-support-loss, extraTurns: 86 files): 867 tests, 867 pass, 0 fail.
- Fails-without-the-fix: the tests need `mpperf105-fast.js` (absent on HEAD) and are behavioural equivalence checks (every mode gives the same result), not a fail-check of an old bug.
- No full npm test, no build, no browser.

## Found wrong in the batch 104 list
- "Callee-argument boxing inside `moveEntityBody` (`growInto`, `offsetX/Y/Z` returns)": not reproduced (Executed above, zero change in heap growth when the returns are cut to one per axis).

## Follow-ups
- Open (each below 1% of the heap, so stopped by the rule): the remaining ~55 `next` sites, `host.players.values()` loops, `movePlayer` allocations (6.2 MB, 2.7%: `oldPosition`, `waterBox`, `playerBox`, `pushed` literals per call in player-physics.js; the largest single item left, but it is shared with single player).
- Browser-only: nothing (server side only).
