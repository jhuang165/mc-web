# abilities103 (batch 103): which source each creative-dependent client rule reads

## Summary
- `src/ability-flags.js`: `applyGameType(mode)` (PlayerControllerMP.setGameType re-derives the capabilities from the mode) and a header table of the source each rule reads. `src/player-op.js`: the `setGameMode` playerOp (S2B reason 3) calls it.
- `src/client-item-use.js`: lily pad, bucket, boat, snowball/egg/pearl/exp bottle/splash potion read `isCreativeMode` (S39) instead of the game mode. `src/client-prediction.js` `heldPlan`: new `itemCreative` (defaults to `creative`); bucket and throw use it, block clicks (place, use, pot, flint) keep the game mode.
- `src/bow.js` `canDraw` and `src/multiplayer/client-use-predict.js` food start: bow reads `isCreativeMode`, eating reads `!disableDamage` (canEat).
- `src/main.js` (shared, code-read only, 4 small edits): import `disablesDamage`; `heldPlan` call passes `itemCreative`; music `ambientMusicType` gets `creative` and `allowFlying` from the S39 flags; the use-hold food condition uses `disablesDamage`.
- Test `src/abilities103-b103.test.js` (4 tests).

## Evidence (all Bytecode-read, jar 1.7.10; yw = PlayerCapabilities a disableDamage, b isFlying, c allowFlying, d isCreativeMode, e allowEdit)
- Capabilities `yw.d` readers: ItemBucket abo, ItemBoat abj, ItemEgg ack, ItemSnowball adi, ItemEnderPearl aco, ItemExpBottle aed/acp, ItemPotion adp, ItemBow abm, ItemLilyPad aej, ItemMonsterPlacer aee, ItemFireball acq, ItemDye acj, fireworks acs, `bao.ao` middle-click pick, `bao.Y()`, GuiRepair `bey.b` and GuiEnchantment `bfq.a` cost text; the rest are server-side entity/container paths.
- `bao.Y()` is the ambient music type: `isCreativeMode && allowFlying` gives the CREATIVE music, a mode-independent S39 read. Not an inventory or HUD rule.
- Game mode (`bje.k`, ahk): `bfu.e` (GuiInventory) opens `bfl` (creative) when `bje.h()`, `bfl.e` the reverse: the inventory screen follows the mode. Hunger and armour HUD (`bbv`): `bje.b()/f()` = survival or adventure. Block reach `bje.d()` 5.0 creative else 4.5; entity reach `bje.i()` in `blt`: 6.0 creative else 3.0. Instant break and the 5-tick hit delay: `bje.c/a` test `ahk.d()`. `bje.a(yz,ahb,add,...)` (block click) saves and restores stack size and damage in creative mode; `bje.a(yz,ahb,add)` (sendUseItem) has no restore, so items there rely on their own `yw.d` test. Creative slot packet `bje.a(add,int)` and drop `bje.a(add)`: mode.
- allowEdit: not in S39; only `ahk.a(yw)` writes it (`!adventure`), read by `yz.a(IIIIadd)` / `yz.d(III)`.
- `ahk.a(yw)`, run by `bje.a(ahk)` (S01, S07, S2B 3): creative sets c, d, a true; any other mode clears c, d, a and b. So an S39 sent before an S2B 3 (the server's order) is overwritten.
- `yz.g(boolean)` (canEat): `(alwaysEdible || needFood) && !yw.a`.
- Port-read: HUD hiding, screen choice, reach, instant break, creative drop already read `survival.creative` (the mode) in main.js: native, no change.

## Verification
- `node --test --test-concurrency=2 src/abilities103-b103.test.js`: 4 pass; with the 5 module edits reverted: 0 pass, 4 fail.
- 74 test files naming the edited modules (grep of client-use-predict, client-item-use, heldPlan, player-op, bow, ability-flags, client-prediction): 774 tests, 774 pass.
- Not run: full suite, build (no new imports reach a `node:` module; `ability-flags.js` is already browser-loaded).

## Follow-ups
- Not changed: GuiRepair / GuiEnchantment cost text still reads the mode (`main.js` anvil/enchanting `creative:` lambdas, 2 lines); middle-click on an entity (spawn egg, flag) is not ported; the S07/S01 clobber is only applied to S2B (S01 precedes S39, S07's S39 follows).
- Browser-only (not viewed): music choice, eating and throwing with flags differing from the mode.
