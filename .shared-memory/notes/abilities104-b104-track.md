# abilities104 (batch 104): cost text and entity pick read isCreativeMode, S07 order pinned

## Summary
- `src/ability-flags.js`: `capabilityCreative(mode)` returns the containers' `creative` getter, reading `isCreativeMode` (S39 on a multiplayer client; the mode when there is no S39).
- `src/entity-pick.js` (new): `entityPickStack` (the bao.ao table), `aimedPickEntity` (unwraps main.js's aimed* shapes), `entityPickAction` (needs the creative flag, then `inventory.pick`).
- `src/main.js` (shared, code-read only): import line; `useAnvil` and `useEnchantingTable` pass `capabilityCreative(() => survival.creative)`; `pickBlock` starts with the entity hit (an entity hit never falls through to the block; picks only with the flag, in single player and the multiplayer client, with the C10 hotbar packet through the existing `creativePick`).
- Test `src/abilities104-b104.test.js` (6 tests).

## Evidence
- Bytecode-read `bao.ao` (middleClickMouse): `yw.d` read once at the top. Entity branch needs it, else return. `tb` painting -> `ade.an`; `su` leash knot -> `ade.ca` (lead); `st` item frame -> displayed stack `add.b()`/`add.k()` with checkNBT true, empty -> `ade.bD`; `xl` minecart by `m()`: 2 `aJ` furnace, 1 `aI` chest, 3 `bV` TNT, 5 `bW` hopper, 6 `cc` command block, else `au` plain (so type 0 and 4 spawner); `xi` boat `ade.az`; other: `ade.bx` spawn egg, damage `sg.a(entity)` (exact class id), returns unless `sg.a` (the egg map) has it, so players, wither, dragon, golems and projectiles give nothing. Field names resolved from the `ade` static init strings. Then `yx.a(item, damage, checkNBT, creative)` and, in creative, the slot packet for the current hotbar slot.
- Bytecode-read `bey.b` / `bfq.a` (batch 103 note): cost text and button level check read `yw.d`.
- Port-read: single player has no S39, so the mode stays the capability there (unchanged). The S39 -> S07 order: `server-survival.respawn` pushes `abilities` (S39) before the respawn records (S07, S08...), as the batch 100/102 bytecode notes say. Server S39 flags derive from the same mode as S07's setGameType, so the native S07 rewrite (`ahk.a(yw)`) leaves them unchanged. Executed in the new test over creative, survival and adventure (a creative player who was flying).

## Verification
- `node --test --test-concurrency=2 src/abilities104-b104.test.js`: 6 pass. Checked together with abilities100..103, anvil-container, enchanting-container: 38 tests, 38 pass.
- Fails without the fix: the new module and export do not exist without it; the anvil and enchant assertions fail with the old `() => mode` getter (flag-only and mode-only cases differ). I did not do a separate revert run.
- `npm run build` once: ok.

## Found wrong in the batch 103 list
- Nothing. The note's "S07's S39 follows" is the opposite of the server code (S39 precedes S07); both give the same final flags.

## Follow-ups
- The client does not call `applyGameType` on S07/S01 (only on S2B). A non-server S39 contradicting the mode would be clobbered natively by a following S07; the server never sends one.
- Not run in a browser: middle-click on each entity type, anvil and enchant screens with S39 differing from the mode. The `main.js` hunks are code-read only.
- The aimed entity is the one the existing aiming code selected (mode reach 6.0 creative); a leash knot's pick relies on the knot stand-in (`type: "leash_knot"`) from `horse-gear-live.js`, and a remote item-frame/painting copy on `kind` from `client-hanging.js`.
