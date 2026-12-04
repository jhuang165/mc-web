# tiles107 (batch 107) track note

Branch `batch107-tiles107` from a0dd7ff27 (0.135.0). Claims: Executed = run on the unchanged 1.7.10 jar via `tools/probes/Tiles107Probe.java`; Port-read = read in the port only.

## 1. Hopper carts joined with the tile world (Executed)
- `Tiles107Probe hcart`: the Hopper104Probe real-chunk tile world (chests, double chest, furnace by side, hopper, brewing stand, dispenser) with EntityMinecartHopper (xr) / EntityMinecartChest (xm) on a rail. Carts tick before tile entities. Per tick: container slots, hopper transfer cooldown, cart enabled flag and its own 4-tick timer, raw counts, full target, powered activator-rail lock (en0 freezes the cooldown), hopper block pulling from the cart above it, chain chest -> cart -> hopper -> chest. 32 scenarios, `tools/tiles107-hcart.mjs`.
- Port difference found and fixed: a brewing stand's decrStackSize hands over the whole stack and its setInventorySlotContents does not cut to 64, so a cart/hopper pulling from a stand took the whole stack (65 bottles became one 64 stack, slot emptied). `src/inventory-transfer.js` pullSlot now treats the brewing adapter as `whole`. 3 scenarios failed before the fix.
- `src/hopper-replay.js` gained cart support (spawn, per-tick cart cell, activator rail powered by a torch fixture).
- Port-read only: partial merge of a whole stack duplicating items natively (the port already reproduces it).

## 2. Cart window clicks (Executed)
- `Tiles107Probe cartwin`: EntityMinecartChest in ContainerChest (aad), EntityMinecartHopper in ContainerHopper (aal). `tools/tiles107-scripts.mjs` cartWindowScript: 1698 cases (left/right pickup with empty/same/other/negative cursor, shift both ways and merges, number keys 0/1/8, drop keys, double-click collect, left/right/middle drag, close with cursor, full cart shift in/out) at raw 65/127/0/-3 with recipe-free items (diamond, sword, snowball).
- `tools/inventory-replay.mjs` gained `cartchest` / `carthopper` (Minecarts.spawnCart + container). All 1698 cases match the port with no port change.
- Reference: `public/research/tiles107-reference.json` (hcart 32, cartwin 1698); regenerate with `node tools/verify-tiles107.mjs`.

## Tests
`src/tiles107-b107.test.js` (4 tests); with tiles104/105/106 tests 26 pass. No full npm test, no build, no browser. Shared files (minecarts.js, main.js, entities.js, gui.js) not touched.

## Remaining
Not covered: cart windows over furnace/dispenser carts (no such 1.7.10 cart types), multiplayer window sync of raw counts above 64.
