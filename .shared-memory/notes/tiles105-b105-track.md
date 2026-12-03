# tiles105 batch 105 track

## Summary
- `src/inventory.js`: `PlayerInventory` constructor loads main and armour slots with `read(s, true, true)` (raw Count byte, 0 and negative kept). New `CraftingGrid extends StackArray` (no cut in `setStack`) used by `CraftingContainer` (player 2x2 and workbench 3x3 grids).
- `src/survival.js`: ender chest load keeps 0 and negative bytes and cuts a Count above 64 to 64 whatever the item (it used to cut to the item maximum and drop 0/negative). One `Survival` constructor serves the single-player save and the dedicated server's saved player state (`simulation.js` `new Survival(saved.player)`), so both are covered.
- `src/level-dat.js` (`javaPlayerFromNbt`): Inventory entries use `keepCount`; EnderItems use `allowEmpty` + `keepCount` then cut to 64. `region-import.js` `convertItem` already supported `keepCount`.
- Chest and hopper minecarts: `src/minecarts.js` `put` keeps the raw Count (was cut to 64 and dropped 0/negative); `src/region-import.js` `cartFromNbt` no longer drops Count <= 0; `src/world-import.js` cart `Items` keep the byte (was `>0` and `min(64)`).
- `tools/inventory-replay.mjs`: new `dropone` / `dropall` lines (mirror of `dropHeld` / `dropThrown`).
- New: `tools/probes/Tiles105Probe.java`, `tools/tiles105-scripts.mjs`, `tools/verify-tiles105.mjs`, `public/research/tiles105-reference.json` (61 load, 720 player, 960 grid records), `src/tiles105-b105.test.js` (6 tests). Probe output dir: `tools/research/tiles105-probe/` (ignored).
- Old tests changed (both encoded the non-native cut): `survival.test.js` "untrusted saved resources" (a saved 900 slot now reads 127, a count 3 sword stays 3) and `tiles104-b104.test.js` last assertion (player slot 100 stays 100).

## Evidence
- Executed (yx.b, aav.a, yx.a on the real classes): readFromNBT keeps Count 65, 100, 127, 0, -1, -3, -128 in main and armour slots, for stackable, 16-stack and unstackable items; yx.a writes the same byte back. The ender chest keeps 0 and negatives, and cuts 65, 100, 127 to 64 even for 16-stack ender pearls and snowballs (not to 16).
- Executed (720 records): over a raw 65/127/0/-3 player stack, addItemStackToInventory merging (a raw stack is never merged into; the pickup goes to the next slot), dropone / dropall (a size 0 stack is not thrown, a negative one is), hotbar swap, shift-click, pickup, cursor placement and armour clicks already matched the port; no change needed.
- Executed (960 records, player container grid slots 1-4): the only way a stack above the maximum reaches the grid is a number-key swap of a raw hotbar stack into an EMPTY grid slot (whole stack lands: 65 stays 65); cursor placement, shift-click (never targets the grid), double-click and drags are limited by the slot limit and matched already. Native `InventoryCrafting.setInventorySlotContents` does not cut, so the clamp is removed for the grid only; chest and other `StackArray` users keep the cut.
- Bytecode-read: `rh.a(int, add)` (InventoryBasic.setInventorySlotContents) cuts to `d()` (64) and aav does not override it; `yx.b(dq)` aastore's the loaded stack directly; `xp.a(dh)` (EntityMinecartContainer.readEntityFromNBT) aastore's `add.a(dh)` directly, so chest/hopper carts keep any Count byte.
- Already native, not changed: horse inventory (`horse-gear.js` `cleanItems`: 0/negative kept, above 64 cut to 64, horse-items-nbt-reference.json) and villager trade stacks (`java-mobs.js` `native()` keeps the raw byte, entnbt103). Ender chest on the dedicated server is the same `Survival.enderItems`.
- Port-read: world-import.js cart path (a JSON world import, no native analogue); the `main.js` / `server-achievements.js` drop paths already refuse only a size 0 stack.

## Verification
- `node --test --test-concurrency=2 src/tiles105-b105.test.js`: 6 pass. Fails without the fix: with `inventory.js`, `survival.js`, `level-dat.js` reverted tests 2 and 3 failed (46 and 36 mismatches); before the `CraftingGrid` change test 5 had 120 mismatches; with `minecarts.js` and `region-import.js` reverted test 6 failed.
- Regression: 21 files (survival, inventory, neg-stacks 1-3, zero-stacks, level-dat, mpinventory/mpcontainers, entnbt95/98/104, tiles103-105 and others): all pass after the two test updates above. 21 more files naming carts or hoppers (minecarts, region-import, world-import, tiles95, portals96, summon86, villager...): 171 of 172 passed before the last test edit; the one failure was the survival.test.js line now fixed (22 pass). `npm run build` not run.

## Found wrong in the batch 104 list
- "Player inventory still cuts above max on load" was a port limit, not native. "Crafting grid clamp unreachable from a load": true for loads, but a number-key swap reaches it natively (executed).

## Follow-ups
- Mob Equipment loads still cut to 64 in `java-mobs.js` (native `EntityLiving.readEntityFromNBT` stores raw; entnbt track).
- Minecart runtime: a loaded 0/negative cart stack is only checked by the load tests; hopper-cart transfers and the cart window with such stacks have no executed probe (cart classes need a world fixture).
- Workbench grid (3x3) uses the same `CraftingGrid` by Port-read; only the player container was executed.
- Browser-only: how a 127 stack renders in the hotbar and grid slots.
