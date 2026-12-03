# tiles106 batch 106 track

## Summary
- `src/java-mobs.js` (`mobGearNbtFields`): mob Equipment `Count` is the raw byte (the `max(0, min(64, ...))` cut is gone).
- `src/mob-equipment.js`: `readGear` keeps the raw count; `dropEquipment` and `pickUpItem` refuse only an exact size 0 stack (a negative or above-64 stack drops whole, as one item entity).
- `src/combat.js` (`mobDrops`), `src/entities.js` (death loop, `lootPickupOne` drop event), `src/item-entities.js` (`dropMob`): a non-1 equipment Count travels as `stackCount` and spawns ONE entity with that count (negative included, `empty` passed).
- `src/minecarts.js` (`spill`): killMinecart empties only slots whose count is above 0; a size 0 or negative stack stays in its slot.
- `tools/inventory-replay.mjs`: `bench` is an alias of `workbench`.
- New: `tools/probes/Tiles106Probe.java` (modes `mob`, `cart`, `bench`), `tools/tiles106-scripts.mjs`, `tools/verify-tiles106.mjs`, `public/research/tiles106-reference.json` (1800 mob, 40 cart, 786 bench records, ~0.5 MB), `src/tiles106-b106.test.js` (5 tests).
- Shared files touched: `java-mobs.js`, `entities.js`, `combat.js`, `mob-equipment.js`, `item-entities.js`, `minecarts.js`. Not touched: `main.js`, `inventory.js`, `survival.js`, `region-import.js`.

## Evidence
- Executed (mob, 1800 records: zombie, skeleton, pigman, creeper x Count 65/100/127/0/-1/-128 x sword/chestplate/planks): `EntityList.createEntityFromNBT` keeps the Equipment Count byte; `writeEntityToNBT` writes it back; `dropEquipment` with DropChances 0.5/1/2 and recentlyHit/looting drops a negative or above-64 stack as one `EntityItem` and refuses only size 0; with `canPickUpLoot` the `onLivingUpdate` pickup loop takes the candidate whole, drops the old stack whole when `nextFloat - 0.1 < chance`, sets the chance to 2.0 and persistent. No random draw precedes the pickup, so seeded replays match.
- Executed (cart, 40 scenarios, `EntityMinecartChest` / `EntityMinecartHopper` on the CartsProbe world double with the entity-inventory query answered from the entity list): raw 65/127/0/-1/-128 in slots; hopper pickup merges into the raw stack arithmetically (-1 + 10 = 9, 65 + ... stays above 64 untouched, 70 over a 9 stack gives 64 plus a 15 in the next slot); killMinecart spills positive stacks in 10-30 pieces and leaves 0 and negative stacks in place (the port emptied them: fixed); the minecart/chest drops and the three extra floats per spilled slot match.
- Executed (bench, 786 records, `ContainerWorkbench` aaf, items diamond/pearl/sword x 65/127/0/-3 and three recipes - planks->sticks, log->planks, 9 diamonds->block - x 65/127/1/0/-3): cursor placement, number-key swap into an empty slot (the only way a raw stack reaches the grid), shift-click in and out (also with a full inventory), double-click, drags, Q, close, and every result-slot click (left, right, twice, shift, shift into a full inventory, onto the cursor, number key, Q, double-click). The port already matched all 786; no port change.
- Bytecode-read: `sw.c(yz)` (EntityLiving interact) handles only the leash and the name tag and calls `a(yz)`; it never reads or writes the equipment slots. `yq.a(yz)` (zombie villager cure with a golden apple and weakness) and `yh.a(yz)` do not either; `yl` has no override. So there is no player interaction that takes or places mob equipment in 1.7.10 (I did not read every `a(yz)` of every mob class).
- Bytecode-read: `EntityMinecartContainer.setInventorySlotContents` cuts to 64 like the tile entity, so the pickup and window paths over a cart cut to 64 on a SET, not on a merge; chest and hopper window (`aad`, `aal`) are the same container classes as the tile cases recorded in tiles104/105.
- Port-read: the cart window click path (`Minecarts.container` / `hopperCartContainer` over `cart.slots`) reuses `ChestContainer` / `HopperContainer`, which tiles104 replayed against the native classes.

## Verification
- `node --test --test-concurrency=2 src/tiles106-b106.test.js`: 5 pass.
- Fails without the fix: with `java-mobs.js` and `mob-equipment.js` reverted the mob test had 5160 mismatches (loaded, gear, saved, die, tick); the chest-spill--1 record failed before the `spill` change.
- Regression, mob side: 156 files naming mob-equipment, java-mobs, item-entities, loot7, dropEquipment, pickUpLoot or dropMob: 1306 pass, 0 fail. Cart side: 70 files naming minecarts, cart-hopper, cart-inventory or cart-variants: 916 pass, 0 fail. Inventory side (creative, explosion, inventory, neg-stacks3, region-import, tiles104/105/106, zero-stacks): 75 pass, 0 fail.
- No `npm run build` (no imports were added to browser modules beyond existing ones); no browser checks.

## Found wrong in the batch 105 list
- "Mob Equipment loads still cut to 64" was right for the port; native keeps the raw byte (executed).
- "Workbench grid uses the same CraftingGrid by Port-read": confirmed by execution, all 786 workbench records match.
- Hopper-cart pickup with raw stacks was already native in the port (only killMinecart differed).

## Follow-ups
- Not executed: a hopper cart pulling from a container above and pushing into a hopper below (needs the Hopper104Probe tile world joined with the cart world); the port's `hopperSuck` over a tile inventory with raw stacks is covered by tiles104 hopper records only.
- Not executed: the cart window clicks over a cart inventory (Bytecode-read / Port-read above).
- `put` of a stack above 64 in the replay (`tools/inventory-replay.mjs`) re-matches the recipe while the native probe writes the field directly; the bench script therefore uses only recipe-free items for `put` cases (diamond, pearl, sword).
- Browser-only: item entity rendering of a spawned stack with count above 64 or negative, and the cart GUI display of raw counts.
