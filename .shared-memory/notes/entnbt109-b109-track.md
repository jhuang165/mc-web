# entnbt109 b109 track

Marks: E = Executed on the 1.7.10 jar, B = Bytecode-read, P = Port-read.

## Summary
- `src/anvil-container.js`: `liveStackToNative` reads a valid `rawDamage` as the native Damage; `nativeStackToLive` uses `itemFromOriginalRaw` and keeps `rawDamage` on the result. Before, a tool past its maximum was repaired, combined and renamed with the clamped Damage (a sword at 5000 read as 1561).
- `src/enchanting-container.js`: the table sees the stack's real count (was forced to 1, so a stack of 0 or below came out as 1 after enchanting; native keeps it, and a count-0 book is not enchantable); the shift-click copy keeps `rawDamage` (`new ItemStack(item, 1, getItemDamage())`).
- `src/brewing-container.js`: `transfer` takes the ingredient branch only while slot 3 is empty (a wart stack shift-clicked beside a filled slot 3 went nowhere; native moves it to the hotbar or main inventory). This was wrong for normal stacks too.
- `tools/probes/Entnbt109Probe.java` (modes anvil, table, brewing; classpath = extracted classes of `tools/research/anvil-probe/classes`, a `GameProfile` stub, libs-1.7.10; the signed jar cannot mix with default-package probe classes) -> `public/research/entnbt109-reference.jsonl` (1012 anvil, 324 table, 120 brewing rows, ~1 MB).
- Test: `src/entnbt109-b109.test.js` (7 tests).

## Evidence
- E: ContainerRepair (zu) over tools 276/257/298/303/268 at Damage 0, 1, max-1, max, max+1, max+100, 2*max, 5000, 32767 with material counts 1-64, a second tool, enchanted book, enchanted tool, rename, creative; takes replayed (levels, material left, left slot). Port matches 100% after the fix. Wool 20, dye 16, log 5, planks 8, stone 5 renamed keep the raw Damage.
- E: ContainerRepair counts 0, -1, -3, 1, 64, 65, 127 on both slots across rename (plain, named, tool), material, combine, book, book-left, plain pair: the port already matched (this test passes without the fix; the anvil `setInput` cut to 64 is native).
- E: ContainerEnchantment (aag) with 0 / 8 / 32 shelves, level 0-40 and creative, every raw Damage above: the options offered and the enchanted stack equal; a table stack of 0 or -3 stays 0 or -3 after enchanting; counts above 1 are cut to 1. Enchantability and "offers enchantments" do not depend on Damage (B: `isItemTool` is maxDamage-based). Creative pays too and the level clamps at 0.
- E: ContainerBrewingStand (zz over aov) 120 scripts of clicks, shift-clicks and hotbar swaps over stacks 0, -1, -3, 1, 3, 64, 65, 127 in tile slots, inventory and cursor: port matches after the transfer fix.
- B: zz.b order (slot 3 empty and valid, then potion/bottle to 0-3, then main/hotbar); aag.b shift-click `new ItemStack(item, 1, getItemDamage())`.
- P: item frame item is `structuredClone`d at insert, in `recordOf`/`fromRecord` and in `client-hanging.js` `stackOf`, so `rawDamage` rides the save JSON and the wire (test only on the port); region import/export of a raw frame item was executed in entnbt107.

## Verification
- `node --test --test-concurrency=2 src/entnbt109-b109.test.js`: 7/7, run three times in a row (all pass).
- Related: anvil-container, enchanting-container, anvil, enchanting-table, entnbt107/108, abilities104, merchant-ui, container-names, smallchecks3-b61, tiles104, brewing, brewing-transfer, neg-stacks3: all pass.
- Fails-without-the-fix: the three container files restored from before the track -> tests 1, 3, 4, 5, 6 fail (2 passes, native already).
- No `npm run build` (no new imports in browser modules beyond existing ones).

## Found wrong in the batch 108 list
- "Open (B only): anvil repair / enchanting of a tool past its maximum": real, closed. Counts in the anvil were already native.

## Follow-ups
- Not done: dedicated-server anvil/enchant windows (`server-containers.js`) were not replayed; they use the same `AnvilContainer`/`EnchantingContainer` classes if wired (P).
- Browser-only: how a raw-Damage tool draws in the anvil slots.
