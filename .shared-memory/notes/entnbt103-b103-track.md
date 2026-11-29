# entnbt103 (batch 103): entity NBT import/save against the real classes (empty gear, cure modifier, horse, raw bytes, trades, modifier order)

## Summary
- `src/java-mobs.js`:
  - A skeleton, pigman, zombie (any gear mob) with none of Equipment / DropChances / CanPickUpLoot holds nothing (`emptyGear()`); it used to get the type's default bow or sword.
  - `SkeletonType` other than 0 and 1 (2, -1, 127) is kept as `skeletonType` and played as a regular skeleton (only 1 is the wither). Ocelot `CatType` is the wrapped signed byte (4 and -1 stay, 300 reads 44). `Sitting` is read whatever the owner for wolf and ocelot.
  - Slime / magma cube `Size`: `slimeRawFields` keeps `size` (played, at most 127) and `rawSize` (the int s = Size + 1) for health (`Math.imul(s, s)`) and the save.
  - Villager `Offers`: the stacks load with `allowEmpty` (Count 0 and -1 kept), keep the raw Count byte (100 stays) and a Damage the item model has no variant for (emerald Damage 5).
  - Pigman reads IsVillager and ConversionTime like a zombie (shared `zombieConversionFields`), so the cure's Strength effect is added.
  - Horse: `Type` is the datawatcher byte (128 reads -128); outside 0..4 it is kept as `horse.rawType` and played as type 0. SaddleItem and ArmorItem load as stacks into `horse.items[0]` and `[1]` (Count up to 64, Count 0 / -1, Damage via `rawDamage`, tag). Items load only for a chested Type 1 or 2 (17 slots), a chested Type 0, 3, 4 or raw type keeps the flag and no stacks. EatingHaystack is kept (`horse.eating`).
- `src/mob-attribute-list.js`: the cure writes `potion.damageBoost <amp>` (1.3 * (amp + 1), operation 2, UUID 648d7064-6a60-4f59-8abe-c2c23a6dd7a9) into attackDamage for a zombie or pigman with ConversionTime above -1; a loaded copy of that UUID is dropped (derived from the effect, so attack damage is not counted twice). The saved modifier order is the native HashSet order (see Found wrong). Slime base health honours `rawSize`.
- `src/region-export.js`: SkeletonType raw, horse Type raw, EatingHaystack, saddle and armour stacks from `horse.items`, slime Size = (byte) s - 1, pigman ConversionTime.
- `src/ocelot.js`, `src/wolf.js` (`ocelotFieldsFrom`, `wolfFieldsFrom`): Sitting kept without an owner, CatType byte. `src/slime.js`: `slimeRawSize`, `slimeRawFields`, `slimeSaveSize`, `slimeRestore` keeps `rawSize`. `src/mob-riding.js`: `ownMaxHealthBase` honours `rawSize`. `src/horse-live.js`: `horseFieldsFrom` keeps `eating` and `rawType`. `src/villager-trading.js`: `restoreOffer` accepts Count 0 and negative bytes (`kept`).
- Test `src/mob-gear-nbt.test.js` edited (see Found wrong): it asserted `equipment === undefined` for a gear-less compound.
- Probe `tools/probes/Entnbt103Probe.java` (124 rows plus the Owner converter calls), reference `public/research/entnbt103-reference.json` (hex of each written compound, 2 rows carry the native failure text, `owner` rows from `nz.a`).
- New test `src/entnbt103-b103.test.js` (7 tests).

## Evidence
- Item 1 Executed: native `{}` writes `Equipment=[{},{},{},{},{}]` for Skeleton, PigZombie, Zombie and the wither skeleton (a `/summon` compound goes through readFromNBT and never runs onSpawnWithEgg, which owns the default bow / sword and random armour).
- Item 2 Executed: ConversionTime above -1 (also on IsBaby / CanBreakDoors rows, and on PigZombie) writes the `potion.damageBoost <amp>` modifier (1.3, 2.6, 5.2) after the saved ones of its operation, replacing a saved modifier of the same UUID; an ActiveEffects-only Strength writes none. The effect combine rule from batch 102 is unchanged.
- Item 3 Executed: Type is stored as a watcher byte (127 stays, 128 gives -128, 255 gives -1, 256 gives 0, 300 gives 44; 5 and -1 stay). SaddleItem / ArmorItem keep Count (64 stays, 100 gives 64, 0 and -1 stay), Damage (-1 gives 0, 32767 stays) and tag; ArmorItem only for ids 417 to 419. A chested Type 0, 3, 4, 5, -1 saves ChestedHorse:1b and Items:[]. EatingHaystack is a boolean byte (2b and int 1 give 1b, int 256 gives 0b). Bytecode-read (`wi.cM`, `wi.a(dh)`): the chest has 17 slots only for chested Type 1 or 2, items load into [2, size).
- Item 4 Executed: SkeletonType is a byte (127b stays, 128 gives -128b, 2b and -1b stay); Bytecode-read (`yl`): only `cb() == 1` is the wither (size, drops, melee AI), so every other value plays as a skeleton. CatType is a watcher byte, 4 and -1 stay. Bytecode-read (`tg.a(dh)`): Sitting is read independently of the owner. Slime Size: s = max(Size, 0) + 1, maxHealth and HealF = `imul(s, s)` (Size 127 gives 16384), the watcher byte is (byte) s so the save writes (byte) s - 1 (127 gives -129, 255 gives -1, 256 gives 0).
- Item 5 Executed: a trade stack with Count 0, -1 or 100 loads and saves as read; Damage 5 on an emerald is kept. Modifier order: see Found wrong.
- Item 6 Executed: `nz.a("")` returns "" and `nz.a(<name up to 16 chars>)` calls `MinecraftServer.ax()` (the user cache), which is null in the probe double, so every `Owner:"<name>"` row (and `Owner:""` through /summon) crashes the harness, not a real server. A trade with no `buy` / `sell` (and `buy:{id:0s}`) is read and then crashes on save (`Saving entity NBT`). Port decision: any non-empty Owner means owned by the single player, an empty one is untamed; a trade with no buy or sell is dropped and the villager loads (it cannot crash). Port-read: `ownerFromNbt`, the Offers flatMap.

## Verification
- `node --test --test-concurrency=2 src/entnbt103-b103.test.js`: 7 pass, 0 fail (about 25 s). The first test checks the 122 non-crash executed rows against the port's import and export with an empty KNOWN_OPEN.
- Fails-without-the-fix: with the nine changed src files restored from 4cb4ca6b9, 6 of 7 fail (the Owner / no-buy test documents unchanged behaviour and passes both ways).
- Related run, 117 files that import java-mobs, mob-attribute-list, horse, slime, ocelot, wolf, villager, villager-trading, region-export, zombie-villager or mob-riding: 1185 tests, 1183 pass, 2 fail. The two were `horse-items-nbt.test.js` (an unknown id must still make the list: fixed in `java-mobs.js`) and `mob-gear-nbt.test.js` (edited, below); both pass afterwards (32 of 32 with the new test).
- `npm run build`: passes (built in about 20 s; the only new import is slime.js into region-export.js, no node: built-in).

## Found wrong in the batch 102 list
- Batch 102's reading "the saved modifier order is stable by operation" (and its `mob-attribute-list.js` comment) held only for modifiers whose UUIDs have the same hash. Executed: with a seventh modifier of UUID hash 1 the native order is `a d b e c f g` (g is operation 0 but last). `ModifiableAttributeInstance.func_111122_c` fills a HashSet from one HashSet per operation, so order is Java HashSet order (bucket of the spread `UUID.hashCode`, then insertion order), applied twice. The port now emulates that.
- The comment "potion effect modifiers are not saved ... probed, none appear" is true only for ActiveEffects loaded from NBT; the cure (addPotionEffect through startConversion) does write one.
- `src/mob-gear-nbt.test.js` ('a tag with none of Equipment, DropChances and CanPickUpLoot') asserted `equipment === undefined`, i.e. the type default gear for a loaded compound; native writes five empty compounds. The zombie default was empty anyway, so only the expectation changed to five nulls.
- The batch 102 "Owner crash" rows are a probe-double artefact (null user cache), not a native crash on a real server.

## Follow-ups (still open)
- A pigman's cure never counts down in play (`isConverting` is zombie only); native EntityPigZombie inherits the countdown and converts to a villager. Only the import and save are native now.
- A horse with a raw Type (5, -1, 127, 44) plays as type 0 (texture, sounds, armour rules); native keeps the raw byte and its switch defaults were not read. A chested horse of Type 0, 3, 4 loses the ChestedHorse flag on a live restore (`horseFieldsFrom` clamps it to Type 1 or 2); a direct import and save keeps it.
- A slime with Size above 126 plays at size 127 with the raw health; native keeps the int size (box 0.6 x s) and a byte size of 0 or below gives a negative box that the port plays as size 1.
- The ocelot `CatType` outside 0..3 draws the wild texture (renderer fallback); the native texture switch was not read.
- A trade stack of Count 0 or a negative count: the trade UI and `findMatchingOffer` run with it as the kernel does for any count, but only the save was compared with the native class.
- Browser-only: nothing viewed (no browser, per the rules): the raw-type horse, raw CatType cat, unowned sitting wolf and cat, size 127 slime renders.
