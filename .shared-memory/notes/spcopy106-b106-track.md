# spcopy106 (batch 106): stashed TNT gets the dead body when the player dies in the Overworld; away-run revenge target left open

## Summary
Does not claim full parity.
- `src/projectiles.js`: `giveStashDeathBody(root, body)` walks `root.dimensions[d].state.tnt` and gives every record with `placer: "player"` and no `placerBody` the dead body (saved form, via `saveOwnerBody`); a record that already has a body keeps it. Returns the count.
- `src/main.js` (code-read only, not importable; one import name and one call at the end of `giveDeathBody`): `giveStashDeathBody(active, body)`. `giveDeathBody` runs at every respawn (and for a Nether/End death before `leaveByDeath`), so an Overworld death tags the Nether and End stash records; the Nether-death-then-Overworld respawn tags the End stash. The reverse case (Overworld stash, death elsewhere) is the b104 live-list pass and is unchanged.
- `src/spcopy106-b106.test.js` (2 tests).

## Evidence
- Bytecode-read (b105, not re-read): no `new mw` outside `oi.a(mw, int, boolean)`, the TNT's placer field keeps pointing at the old EntityPlayerMP in a left dimension.
- Port-read: stash record layout `dimensions[d].state.tnt` (`DIM_KEYS` includes `tnt`, `storedRecord`/`viewRecord` in `dimension-live.js`); when the stash is next loaded `loadTntPlacer(t, true)` restores `placerBody` and the b104 blast rules apply (Executed in the test: knockback origin and `deadAttacker` from the saved body).
- Not executed: the main.js call (no browser, not importable).

## Item 2: revenge target in the away run (verdict: not modelled, left open)
- Port-read: the away run does model revenge for MOB attackers (same `EntityWorld.attackEntityFrom` -> `noteRevenge(e, by)` with the mob object, `entities.js:1282`, `revenge-target.js`). A `"player"` revenge resolves to `ai.player` (`revengeBrain`), and the away stand-in has `absent = true` so `left` is true and every target task returns null (`ai.js:1274, 1408`; `away-entities.js:129`). So no player revenge exists in the away run for any attacker; the TNT case is the only player-sourced hit there.
- Natively (not re-read this batch) the revenge target is the placer EntityPlayerMP, whose coordinates are those of the dimension he is in (Nether-scaled), so the mob's distance and sight checks run against those. Modelling it would need the placer's real position in the other dimension and the target tasks to accept a player in another world; the b105 trace gives only about one sample per second. Without evidence for the native outcome (needs an executed EntityAIHurtByTarget probe) it stays the b104 dead-attacker path (no revenge).

## Item 3: Teleporter terrain probe
Not started. It needs a real `ChunkProviderServer` and `WorldServer` constructed from the jar (world info, save handler, profiler, a populated-chunk history for the destination) and executed `Teleporter.makePortal`; too large for this batch. Unchanged since b105.

## Verification
- `node --test --test-concurrency=2 src/spcopy106-b106.test.js`: 2 pass. Without the `projectiles.js` change the file fails to import (the export is new); not separately reverted.
- Related (credit89/94/97, ender-pearl, ender-pearl-live, projectiles, projectiles5-b70, projectiles6-b72, spcopy104/105/106; 11 files): 70 tests, 70 pass. No full npm test, no build (one name added to an existing import), no browser.

## Follow-ups
- Browser-only: light TNT, enter the Nether, die in the Overworld... (the player is in the Nether when carrying out the stash, so: light TNT in the Nether, come back, die in the Overworld, return, watch the blast give no revenge and push from the death spot).
- Player revenge target in the away run (needs a native probe); Teleporter terrain probe.
