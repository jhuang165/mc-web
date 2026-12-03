# abilities106 (batch 106): server-side capability readers audited; double plant halves; respawn clears flying

## Summary
- `src/block-break-simulation.js` (shared by single player and the dedicated server): BlockDoublePlant.onBlockHarvested. Breaking the TOP half: Creative removes the lower half with no drop; Survival destroys it and it drops itself (grass/fern pairs drop two tall grass / fern only with shears in hand, nothing otherwise). Breaking the lower half also removes the top half (native: neighbour check, no drop). Before this the other half stayed standing in every mode.
- `src/ability-flags.js`: `flyingFromS39(a)` (a respawn S39 does not leave the player flying).
- `src/main.js` (shared, code-read only, three small hunks): import; `client.onAbilities` uses `flyingFromS39(a)`; the single-player `respawnPlayer` sets `flying = false` beside `fallDistance = 0`.
- Test `src/abilities106-b106.test.js` (5 tests).

## Evidence
- Bytecode-read (all 1783 classes, `getfield yw.a..e`, re-run this batch with method names): readers outside the client GUI are item `a(add, ahb, yz)` classes (batch 103), Block `ajh` bed, `akn` door, `ako` double plant, `ald` flower pot, `anl` skull, `apq` piston head, `ajw` cauldron; entities `rx` ageable egg, `wh` cow, `wm` mooshroom, `wi` horse, `wn` ocelot, `wv` wolf, `yq` zombie, `sw.c(yz)` lead/name tag, `st/su/tb/ss` frame, knot, painting, `xl/xq/xi` carts and boats; `zw` and `zu`/`aag` anvil/enchant containers (creative free take); `zc` arrow (pickup 2 only in creative, disableDamage hit gate); `ahb.b(DDDD)` and `vu.a(sv, boolean)` (closest vulnerable player / target choice skip disableDamage); `add.a(int, sv)` damageItem; `sv.C` drowning; `yz.a(float)`, `yz.D()`, `yz.b(float)`, `yz.g(boolean)`, `yz.a(ro, float)`.
- Port-read: the dedicated server derives every one of these from `p.survival.creative` (the mode), and natively the capabilities are rewritten from the mode at each game type change (batch 103), so on the server flag and mode are the same value; there is no server path where S39 and the mode differ. Checked in `server-use.js`, `server-place.js`, `server-air.js`, `server-cauldron.js`, `server-eyes.js`, `server-music.js`, `server-hanging.js`, `server-leads.js`, `server-vehicles.js`, `server-projectiles.js` (bow, throwables reuse the single-player functions), `server-stations.js` (anvil), `server-dimensions.js` (portal wait), `server-stats.js` (fall stat), `server-survival.js` (`managed` skips vitals, eating, exhaustion for creative), `server-pvp.js`, `server-dispense.js` (arrow immunity), `animal-use.js`, `entities.js` interact paths (milk, shear, dye, spawn egg, cure, wolf/ocelot feeding, lead, name tag), `Inventory.damage` (`this.creative` guard: no wear), `Survival.exhaust`. No divergence found except the double plant.
- Executed (in the test, against the port): the double plant results above; the fails-without-the-fix run reverted `block-break-simulation.js` to HEAD~1: 4 of 5 fail.
- Bytecode-read `ako.a(ahb,i,i,i,i,yz)`: top half (`c(meta)`): lower half checked; Creative -> `ahb.f` (remove, no drop); else type `d(meta)` 2 or 3 with held shears -> private `b` (2 items of tallgrass block, damage 1 for grass, 2 for fern) then `ahb.f`; any other type -> `ahb.a(x,y-1,z,true)` (break with drops). Bottom half: Creative with this block above -> set air (flag 2).
- Item 2, Bytecode-read (bjb.a(hs) per abilities105) and Port-read: the multiplayer `dimRespawn` path (portal trip and Nether/End respawn) builds the launch record with `abilityRecordFields(m.abilities, mode, true)` -> `respawnGameType(mode)` and `launch()` sets `flying = record.flying === true && creative` (record has none), so flying and (for survival) allowFlying are cleared with no dependence on a later S39. The same-dimension respawn: the server's S39 carries `flying:false`, but a non-vanilla S39 with `flying:true` would have set `flying`; now fixed. The single-player `respawnPlayer` kept `flying` (a Creative player killed by /kill or the void while flying respawned flying): fixed with one line.

## Verification
- `node --test --test-concurrency=2` over the 22 test files naming `breakPlayerBlock`, `block-break-simulation`, `ability-flags` or `DOUBLE_PLANT`: 220 tests, 220 pass. New file alone: 5 pass; 4 fail with the break-simulation change reverted.
- No full `npm test`, no build (no new import; `ability-flags.js` is already browser-loaded).

## Found wrong in the batch 105 list
- None. (The note's claim that the server-side readers "belong to server code" was correct; they all read the mode.)

## Follow-ups
- Not run in a browser: the main.js hunks (S39 flying after a respawn, single-player respawn while flying), double plant break visuals.
- Other ways to lose half a double plant (explosions, pistons, water, support loss when the soil goes) still have no neighbour rule in the port's server worlds (`server-support-loss.js` has no double plant); only `gen-world.js` has it. Not touched here.
