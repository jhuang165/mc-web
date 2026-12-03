# entnbt105 (batch 105): slime render scale check, object-family NBT probe (carts, falling blocks, TNT, rockets, crystal)

## Summary
- Item 1 (slime render scale): already native, no code change. `slime-renderer.js animateSlime` calls `slimeScale(e.size, ...)` with `e.size`, the signed watcher byte (entnbt104 made `size` the byte and `rawSize` the int). `mobScale` (int box) is used only for the light sample height, the fire overlay and the box, which natively use the int box too. The batch 104 follow-up "the renderer scales with mobScale" was stale. Test added for the arithmetic (negative size mirrors, size -2 gives f4 = infinity and scale [-0, -Infinity, -0], 0 / 0 gives NaN) and for a raw size: box 256, render scale 0 for byte 0.
- Item 2 (new probe): `tools/probes/Entnbt105Probe.java` runs 412 rows (all seven cart ids with display-tile edges, furnace Fuel/PushX/PushZ, TNT TNTFuse, hopper TransferCooldown/Enabled/Items, chest Items, spawner cart keys, command cart keys, FallingSand Tile/TileID/Data/Time/DropItem/HurtEntities/FallHurtMax/FallHurtAmount/TileEntityData, PrimedTnt Fuse, FireworksRocketEntity Life/LifeTime/FireworksItem, EnderCrystal) through CommandSummon, optional `onUpdate` ticks, then save and reload-and-save. Reference `public/research/entnbt105-reference.json` (556 KB). Test replays the 0-tick rows through `importJavaRegionArea` and `exportJavaSave`, paired by id and position.
- Fixes (found by the replay):
  - `src/region-import.js`: a command block cart read with no `CustomName` or `TrackOutput` had no `customName`, so the whole export crashed with "NBT string required" (every unnamed imported command cart). Defaults are now "@" and TrackOutput true. LastOutput is normalised through `normalizeLastOutput` (native `fk.a` then `fk.a(component)`: a bare string saves as its JSON with quotes). Chest and hopper cart `Items` keep Count 0 and negative counts (were dropped), floor `Damage` at 0, drop an id 0 entry, and a later entry for a slot replaces the earlier one (was two entries).
  - `src/java-projectiles.js`: a rocket's `FireworksItem` keeps Count 0 and 9 (import used `convertItem` without `allowEmpty`/`keepCount` and the stack and export forced Count 1).
  - `src/java-objects.js`: `fallingDataExtra` keeps the loaded Data when the export's own Data for the port cell differs (a chest with Data 0 was saved as the port's facing 3). Crystal import keeps `rotationPitch` (Rotation [40, 10] saved pitch 0).
- Test `src/entnbt105-b105.test.js` (8 tests). Shared files touched: none of `main.js`, `entities.js`, `scene.js`.

## Evidence
- Item 1 Bytecode-read (`bot` = RenderSlime): `a(ym, float)` is `f3 = (float) bX()`, `f4 = (bm + (i - bm) * partial) / (f3 * 0.5 + 1)`, `f5 = 1 / (f4 + 1)`, `glScalef(f5 * f3, 1/f5 * f3, f5 * f3)`; no `doRender` override, so the shadow size is the constructor constant. Port-read: `slimeScale` and `animateSlime` match, with float rounding.
- Item 2 Executed: all rows above. Ticks (Executed, not replayed through the browser world): TNT `Fuse` byte decrement, dead at Fuse <= 0 on the first tick; MinecartTNT `TNTFuse` counts down, 0 explodes, -1 stays; furnace cart Fuel counts down and Push is zeroed once Fuel <= 0; falling block Time is an int that wraps to a byte on save (127 -> -128, -1 reads 255); rocket Life increments then explodes when Life > LifeTime (Life 20, LifeTime 20 dies on the next tick). Port-read, same rules: `explosion.js` `fuse-- <= 0`, `cart-variants.js` lines 137 to 143, `firework-rocket.js tickRocket` (`life++` then `life > lifetime`), `falling.js` ticks. No port divergence found there.
- Everything else matched with no code change: all display-tile rows, furnace Fuel as a short (70000 -> 4464), TNTFuse int, hopper cooldown and Enabled, chest slot bounds, spawner cart keys, falling block Tile/TileID/Data/Time/DropItem/HurtEntities/FallHurt*/TileEntityData, PrimedTnt Fuse byte wraps, rocket Life/LifeTime, crystal.

## Verification
- `node --test --test-concurrency=2 src/entnbt105-b105.test.js`: 8 pass, 0 fail.
- Fails-without-the-fix: with `region-import.js`, `java-projectiles.js`, `java-objects.js` restored from a7a09c06f, tests 3 to 8 fail (1 and 2 document code that was already native).
- Related run: 125 files naming region-import, java-projectiles, java-objects, command-block or cart-summon: 1424 tests, 1424 pass, 0 fail. No `npm run build` (no new imports beyond `toOriginal` from `block-registry.js`, already imported by region-export).

## Found wrong in the batch 104 list
- "The slime renderer scales the model with mobScale": false, `animateSlime` already reads the signed byte.

## Follow-ups (still open)
- A firework star or rocket item tag is kept raw natively (an Explosions entry with only Type, a Flight byte literal out of range that the parser turns into a string); the port writes a normalised Fireworks compound (`KNOWN_OPEN` in the test).
- Tick rows were not replayed through the port's live world (hopper cart ticks NPE on the probe double); the tick rules above are Port-read.
- A size -2 slime has a NaN or infinite render matrix natively; three.js with these scales was not viewed (browser-only).
