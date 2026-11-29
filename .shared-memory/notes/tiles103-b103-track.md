# tiles103 (batch 103): dedicated server pot record, furnace / hopper / brewing tile values; tile NBT round trips through /setblock, server save and load

Branch `batch103-tiles103`, worktree `wt103-tiles`. Target is 1.7.10. This does not claim full parity.

## Summary
- `src/multiplayer/simulation.js`, `src/multiplayer/server-nether.js` (Overworld, Nether, End saves), `src/stone-utility.js`: the dedicated server save never wrote `world.pots` (`serializePots`/`restorePots` were only used by the browser save), so every flower pot record set by `/setblock` (an empty pot's Data, a plant the block metadata does not imply, an item the port does not draw) was lost on save and load. The save now has `tileEntities.pots` (absent when there is none) and the loaders call `restorePots`. New `potsField(world)`.
- `src/survival.js` load clamps removed where the native tile stores a short or int: furnace `BurnTime` and `CookTime` (were 0..20000 and 0..199; now short range), hopper `TransferCooldown` (was 0..8; now any int), brewing stand `BrewTime` (was 0..400; now a short, as `brewing.js` already read it).
- `src/survival.js` `tickFurnaces`: `TileEntityFurnace.updateEntity` runs its refuel/cook block only while `BurnTime != 0` or fuel and input are both present; otherwise `CookTime` keeps its value. The port reset cook to 0 every tick, so a fuel stack that burned out mid-smelt with the fuel slot empty lost the progress (native keeps it until fuel returns).
- New: `tools/probes/Tiles103Probe.java`, `public/research/tiles103-reference.json` (126 records, all loaded), `src/tiles103-b103.test.js`. Probe run directory `tools/research/tiles103-probe/` (git-ignored).

## Evidence
- Executed (Tiles103Probe on the unchanged extracted 1.7.10 classes, `aor.c` then `aor.b`): Items with Slot at, past and below the container size (dispenser 9, dropper 9, chest 27, furnace 3, hopper 5, brewing 4; also 127, -1, -128, 255), short Slot type, Count 65/127/negative; furnace times in every width and at -32769..65536; sign Text of double/long/float/short/list/compound type, Text0/Text5, 16 characters with colour codes and multi-byte; note block long/short/float/negative/256; spawner Delay -1..65536, Min/Max pairs (0/0, -1, min>max, 32768); hopper cooldown -1..32768; brewing BrewTime -32769..32768. Native out-of-range Slot entries are dropped on load; times keep the short/int value.
- Executed (port): every loaded row (116 of 126) set on a `DedicatedSimulation` through `/setblock` data tags, saved to JSON, loaded into a second simulation and written back (`tileAt` for containers, spawner `spawnerTileNbt`, sign lines) equals the native compound. Before this batch 27 rows differed (the 11 Count rows below stay) -> after, only Count rows.
- Executed (port): pot round trip (`tileEntities.pots`) on the dedicated simulation; fails without the fix.
- Bytecode-read: `apg.h` (TileEntityFurnace.updateEntity): offsets 42-64 test `BurnTime != 0 || (fuel != null && input != null)` and jump past the cook branch (`CookTime = 0` at 227-229) otherwise.
- Port-read: the Nether and End pot hooks (`saveNether`, `buildNetherSystems`) are code-read, no pot test in those worlds; the dimension suites pass. The 1500-record furnace replay (`neg-stacks3`) still passes with the new tick.
- Native already (no change): sign lines over 15 characters are cut to 15 (95/this probe, replay equal), non-string Text types read as "" or their string form per the rows and compare equal; note block > 24 / negative; spawner Delay / Min / Max edges, min>max (`resetTimer` matches `agq.j`); beacon ids/levels and skull Rot/SkullType (tiles102 rows, port writes the raw int/byte); comparator OutputSignal; out-of-range Slot in every container (import and server paths).

## Verification
- `node --test --test-concurrency=2 src/tiles103-b103.test.js`: 6/6. With `survival.js` and `simulation.js` reverted to 4cb4ca6b9: 2 pass, 4 fail (the /setblock save round trip, the pot save, furnace cook, saved times); the negative-BurnTime test already passed (the old tick was native for it).
- Targeted: 44 files (tiles87..103, nbtexport73, dedicated-beacon, mpcmd8x, imported-whole-save-dims, container-residency, hopper, brewing, neg-stacks3 and the files naming tickFurnaces / brewTime / cooldown): 308 tests, 308 pass. Dimension and End/Nether suites (15 files): 98/98.
- No full `npm test`, no `npm run build` (no new import reaches a `node:` module: `stone-utility.js` is already loaded by the same files), no browser.

## Found wrong in the batch 102 list
- The tiles102 follow-up "server-save.js pot record not audited, follows by code reading" was wrong: the dedicated save had no pot field at all (see Summary).

## Follow-ups
- Open, port model limit: a container `Items` entry with Count above the item's maximum (65, 127) or at/below 0 is clamped or dropped by the survival/import model (native keeps the raw byte). 11 probe rows (`... Count 65 and 127`, `... Count negative`) are excluded from the replay on purpose; they are the "clamped" count of the region import report.
- Skull and beacon records are not part of the /setblock replay (no `tileAt`); their import/export rows are covered by tiles96/102.
- Sign lone surrogate: a 16-unit line ending in half a surrogate pair prints as "?" in the probe's serialisation; the port keeps the half pair (existing tiles95 test normalises the same way).
- Browser-only: none (the furnace arrow with a negative or above-200 `CookTime` was not looked at; `main.js` computes `floor(cook * 24 / 200) + 1`).
