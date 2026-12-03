# entnbt106 (batch 106): raw firework item tags on rockets, object tick rows replayed through the live lists, item entity and XP orb probe

## Summary
- Item 1 (firework item tags kept raw): a chest or cart stack already kept its raw `Fireworks` / `Explosion` compound (tiles100 `rawForms`); only the rocket entity lost it, because `java-projectiles.js` rebuilt `stack` as `{ id, count, damage, fireworks }`. It now spreads the whole loaded stack (`rawForms`, `extraRaw`, enchantments), so `FireworksItem.tag` is saved as read: an Explosions entry with only Type, Flight 200b, extra keys, missing keys. The rocket's flight time and explosion still read the normalised model (`normalizeFireworks`: a Flight that loads as a string reads as 0, as `getByte` does). Both `KNOWN_OPEN` entries of `entnbt105-b105.test.js` are removed (list is now empty).
- Item 2 (tick rows replayed): primed TNT Fuse, TNT cart TNTFuse, furnace cart Fuel/PushX/PushZ, falling block Time, rocket Life/LifeTime from `entnbt105-reference.json` (1/3/5-tick rows) are imported (`importJavaRegionArea`) and ticked through `tickTnt`, `Minecarts.tick`, `FallingBlocks.tick`, `FireworkRockets.tick`; values and "removed" rows match. No divergence, no code change. The mutation check (expected value +1) fails all four tests.
- Item 3 (item entity / XP orb probe): `tools/probes/Entnbt106ItemProbe.java` (111 rows, Age incl. -32768, Health, PickupDelay, Item with raw counts, Value; 0, 1 and 3 ticks) -> `public/research/entnbt106-items-reference.json`. Fixes:
  - `region-import.js`: an Item entity keeps its Count as read (100 and 127 were clamped to 64; `convertItem(..., keepCount: true)`).
  - `java-objects.js`: an XPOrb with Age >= 6000 loads (was dropped as "expired"); it dies on its first update like an Item, and the live load (`experience.js`) drops it.
  - `region-import.js`: a saved Item entity with id 0 is no longer imported as the b99 inert drop (see Found wrong). The `inertFromNbt` import is removed (hunk: that import line and the three `inertRecord` lines).
- Tests: `src/entnbt106-b106.test.js` (5), `src/entnbt106-items-b106.test.js` (6). Shared files touched: `region-import.js` (two small hunks), `java-objects.js`, `java-projectiles.js`; not `main.js`, `entities.js`, `scene.js`.

## Evidence
- Item 1 Executed: `tools/probes/Entnbt106Probe.java`, 60 rows (15 tags x star and rocket stacks in a chest cart `Items`, and as `FireworksItem` of a rocket with LifeTime) -> `public/research/entnbt106-reference.json`; the 0-tick rows import and export as native wrote them. Port-read: `fireworks-nbt.js` `rawFormTag` writes the raw compound while the model still equals it.
- Item 2 Executed rows (b105) vs Port-read ticking code through the real port lists; the loaders are the ones `main.js` uses (`primeTnt` row loader is replicated from `main.js` line 2088, code-read only).
- Item 3 Executed: Age is a short (40000 -> -25536, 1.5d -> 1, string -> 0), Health is `& 255` on read and `(short)(byte)` on save, Value a short, Count a byte (300 -> 44), `Damage` floored at 0; no `PickupDelay` is read or saved (Bytecode-read: no such string in the 1.7.10 jar); Age 5999 and 6000 die on the first tick, -32768 ages to -32767, 32767 dies. A null stack (no Item, `Item:{}`, id 0, unregistered id 99999, no id) saves `Item {id 1, Count 1}` = `xk.f()` stone fallback. Bytecode-read: `add.a(dh)` returns null when the item is null, `xk.a(dh)` then calls `B()` (setDead).

## Verification
- `node --test --test-concurrency=2 src/tiles99-b99.test.js src/entnbt106-b106.test.js src/entnbt106-items-b106.test.js src/entnbt105-b105.test.js`: 25 pass, 0 fail.
- Related run, 145 files naming region-import, java-objects, java-projectiles, inert-drops, importJavaRegionArea, XPOrb, ExperienceOrbs: 1673 tests, 1671 pass; the one failure (tiles99-b99 "an inert drop ... imports back") encoded the wrong b99 assumption; edited (import now yields no inert record; the export half builds the record by hand). Rerun of that file: pass.
- Fails-without-the-fix: `java-projectiles.js` restored -> entnbt106-b106 fails; `region-import.js` and `java-objects.js` restored -> items tests 1 to 4 fail (5 and 6 pass: the tick rules were already native).
- No `npm run build` (no new imports).

## Found wrong in the batch 105 / 99 list
- b99 tiles99: "an Item entity with id 0 is read as an inert record". Natively the stack loads as null and the entity is setDead (Bytecode-read `add.a`, `xk.a`; executed row saves the stone fallback). A jukebox-spawned inert drop is real, but one saved and reloaded is gone. The import now drops it (counted as an unsupported stack).
- b86 summon86 comment "an orb with Age >= 6000 is lost at import": equal after the first tick, but a 0-tick export lost it; now kept.

## Follow-ups (still open)
- An Item entity (or any stack) with a Damage the port cannot hold (wool 20; the port has 16 variants) is dropped whole on import; native keeps it (`KNOWN_OPEN` in the items test).
- The live game does not model whether a dead-on-load Item is first added to the chunk (native adds it, removes it on the first update); the result is the same.
- Count above the maximum on a dropped item: pickup splits it through `add`, merge refuses it; not viewed in a browser.
