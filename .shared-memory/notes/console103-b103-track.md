# console103 (batch 103) track note

Scope: dedicated server packet records and `/netstat`: S1F trigger, two C0A in a tick, `dimRespawn` records, a respawn's S26 bulks and second S1F. Claims: Executed / Bytecode-read / Port-read. No probe was added (nothing here needed a running server class; everything is bytecode-read), no browser checks.

## Summary (file by file)
- `src/multiplayer/net-packet-ids.js`: `playerOp` addExperience / addLevels now count nothing (wire only); new `xpMark(x, m)` / `xpSyncRecords(x)` hold the per-connection "S1F due" mark. `abilities` with `respawn` no longer ends with the second S1F. `dimRespawn` counts S07, S08, S03, (S2B x3 if the destination rains), S30, cursor S2F, S09, one S1D per active effect, then the bulks (data from `ctx.dim`). `playerPackets` counts one S0B(0) per swing taken (`p.swings`).
- `src/multiplayer/server-swing.js`: `state.n` counts accepted swings since the last update; `swingsField(p)` gives `{ swings: n }` only when n > 1.
- `src/multiplayer/simulation.js`: both presence builders spread `swingsField(p)` (import changed).
- `src/multiplayer/server-respawn-chunks.js` (new): counted-only S26 stream of a respawned player's new view square (`ChunkWatch`, five columns per update), `dimNet` (rain, S30 slots, effect count for a `dimRespawn`).
- `server/server.js`: `send()` marks xp, starts the respawn stream on an `abilities` respawn, passes `ctx.dim` for `dimRespawn`, and skips counting the real `chunkBulk` / `chunkUnload` while the stream runs; the per-player tick block counts the stream's bulks and then the S1F.
- Tests: `src/console103-b103.test.js` (4 tests). Old tests that encoded the previous record sets were updated: `console102-b102` (abilities respawn list loses the trailing S1F), `console88-b88` and `console89-b89` (`dimRespawn` records and bytes gain the transfer's packets).

## Evidence
- Bytecode-read (`mw.i`): S1F (`ia`: bH, bG, bF) is sent when experienceTotal (bG) != lastExperience (bT), then bT = bG.
- Bytecode-read: bT is -99999999 in the constructor, set to -1 by `mw.a(int)` (addExperienceLevel), `mw.b(int)` (dimension travel, which also sets lastHealth -1e8 and S06 follows) and `mw.a(yz, boolean)` (clonePlayer). No other site writes bT. Hence: a positive addExperience, any addLevels, join, respawn and transfer give one S1F per update.
- Bytecode-read (`oi.a(mw, int)`, `oi.b(mw, mt)`, `oi.f(mw)`): S07 (`hs`), S08, S03 (`ih`) and S2B (`gv`) while raining, `mw.a(zs)` = S30 + S2F, `hu` (S09 held slot), then one `in` (S1D) per active effect.
- Bytecode-read (`sv.ba`, b101 note): swingProgressInt is -1 after a swing, which passes the `< 0` test: a second C0A in the same tick sends a second S0B.
- Port-read: C0A, C07 and attacks all assign `p.swing = 6` in the tick's action loop, after `swingTick()`, so `n` counts per tick.

## Verification
- `node --test src/console103-b103.test.js src/console102-b102.test.js src/console101-b101.test.js`: 11 pass. With `net-packet-ids.js` and `server-swing.js` reverted the new file fails (its imports no longer resolve).
- Regression: 99 files naming net-packet-ids, server-swing, netstat/netStats, writePackets, dimRespawn, presence(, swing or server/server: 910 tests; 3 failed first (console88 and console89 encoded the old `dimRespawn` records, updated; `mpriding2-b62` "fast empty cart" is a flake, passes alone), then console88/89/103: 22 pass.
- `npm run build` not run (no browser-loaded file gained an import).
- `server/server.js` hunks are code-read only (no test imports it).

## Found wrong in the batch 102 list
- Nothing wrong.

## Follow-ups
- Total saturation: addExperience at MAX_INT does not change the total natively (no S1F); the port still marks. Also `/xp` through `playerOps` does not change the server's own `p.experience`; the mark follows the wire op, so counts are right but the server record lags (pre-existing).
- Other `playerOp` ops (give, clear, kill, effect, enchant) are still counted as S1F; not native, left (out of scope, may be encoded by older tests).
- A respawn natively also unloads the old player's chunks (S21) and sends spawn packets for the new tracker entries; the stream counts only the S26 bulks. The S1F position inside the update (after S06, S26) is approximate.
- A transfer's S26 bulks stay the real chunk stream's (already counted); the S1D list reads the active effects at send time.
- Browser-only: nothing visible changes.
