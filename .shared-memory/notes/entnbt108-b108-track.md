# entnbt108 b108 track

Marks: E = Executed on the 1.7.10 jar, B = Bytecode-read, P = Port-read.

## Item 1: raw-Damage stack icon, name, placement, drop (e4085bf07)
- E: colored items read colour as damage&15 (wool 20 = Yellow Wool, places meta 20, stores 4); dye clamps to 15; log 5 stores 1, name Oak Wood; planks 6-8 keep raw meta and drop it; stone 5 places stone; skull 5 Skeleton Skull; tool past max same name/icon.
- Port: src/raw-damage.js (new), item-names.js, main.js, block-placement-simulation.js, block-textures.js, population-content.js (also fixed jungle/birch placed planks dropping oak).
## Item 2: recipes with raw-Damage ingredients
- E: 312 CraftingManager recipes + 109 craft grids (public/research/entnbt108-recipes-reference.jsonl). Block ingredients wildcard, Item ingredients compare exact Damage. Port id-only matchers differed on 44 grids; now 0.
- Port: src/native-recipes.js + generated native-recipes-data.js; survival.js craftingResult uses it when a grid has a raw stack. Tool pair repair: max-((max-d1)+(max-d2)+max*5/100), min 0, not clamped to max (rawDamage keeps the excess).
## Item 3: smelting and fuel
- E: FurnaceRecipes wildcard except raw fish 349:0/1; burn sweep. Port: smeltsNatively; FUELS gaps filled (also for non-raw items: 87,91-93,95,96 etc at 300, 1165 at 150, blaze rod 2400).
- Open (B only, not done): anvil repair / enchanting of a tool past its maximum.
## Found wrong in predecessor
- b107 reference column `meta` was add.n() (enchantability), not ItemBlock metadata.
## Shared files touched
item-names.js, block-textures.js, main.js, survival.js. Not touched: inventory.js, gui.js.
## Tests
src/entnbt108-b108.test.js, 9 tests pass.
