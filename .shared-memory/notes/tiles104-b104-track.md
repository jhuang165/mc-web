# tiles104 batch 104 track

## Summary
- `src/inventory.js`: `read(s, allowEmpty, rawCount)` keeps a saved Count (to 127, including 0 and negatives) when `rawCount` is set.
- `src/survival.js`: chest, dispenser, furnace, hopper and brewing stand loads use the raw count.
- `src/region-import.js`: `convertItem` has `keepCount`; `readContainerTile` uses it, so `/setblock` and import keep the count too.
- `src/dispense.js`: dispenser and dropper cut the leftover of the source slot to 64 (`setInventorySlotContents` cut).
- `src/brewing-container.js`: `BrewingArray` does not clamp; taking from a brewing slot gives up the whole stack.
- `tools/inventory-replay.mjs`: `put` restores the raw count. `src/tiles103-b103.test.js`: `portLimit` is now false, so the 12 formerly excluded Count rows replay and pass.
- New: `tools/probes/Tiles104Probe.java`, `Hopper104Probe.java`, `Dispense104Probe.java`, `tools/verify-tiles104.mjs`, `tools/tiles104-scripts.mjs`, `tools/tiles104-hopper.mjs`, `public/research/tiles104-reference.json` (4248 inventory, 312 furnace, 72 brewing, 56 dispense, 120 comparator, 11 hopper records), `src/tiles104-b104.test.js` (11 tests).

## Evidence
- Executed: only the NBT load path keeps Count 65, 127, 0 and negatives (raw store into the tile array); furnace, brewing, hopper, comparator and container clicks all follow the raw value. Native setInventorySlotContents of furnace, chest, dispenser and hopper cuts to 64; the brewing stand's does not.
- Executed: a loaded 127 stack becomes 64 after one dispense.
- Executed: skull (SkullType, Rot, ExtraType, Owner) and beacon (Levels, Primary, Secondary) tags from tiles102-reference.json set by /setblock, saved, loaded and read back match the native compound. Test 11. No divergence found, so nothing was changed; this test passes without any fix.
- Bytecode-read: `aov.a(int,int)` returns and clears the whole stack; `zs.b` comparator formula.
- Port-read: command-host setblock branches, skull.js, pyramid.js.

## Verification
- `node --test --test-concurrency=2 src/tiles103-b103.test.js src/tiles104-b104.test.js`: all pass (6 and 11 tests).
- Fails without the fix: with the 5 source files reverted, tests 2, 6, 8, 9, 10 failed. Test 11 is coverage only.
- Wider regression set and `npm run build`: not run in this track (see Follow-ups).

## Found wrong in the batch 103 list
- "Count above max clamped by design" was a fixable port limit, not native behaviour.

## Follow-ups
- Item 3: tiles95/96/102 already hold executed records for EnchantTable (CustomName), EnderChest, DLDetector, Airportal, Piston, Control; no new tile type was probed here.
- Regression sweep over neg-stacks, hopper, brewing, dispense and region tests still to run by the lead.
- Crafting grid `StackArray.setStack` still clamps (native does not; unreachable from a load). Player inventory still cuts above max on load.
- Browser-only: how an over-max stack renders in a container slot.
