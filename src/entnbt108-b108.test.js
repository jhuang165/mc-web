import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RAW_FAMILY_ITEMS, rawNameDamage, rawIconDamage, rawPlacedDamage } from "./raw-damage.js";
import { ORIGINAL_ITEMS } from "./original-items.js";
import { World } from "./world.js";
import { Farming } from "./farming.js";
import { Trees } from "./trees.js";
import { Survival, ITEMS } from "./survival.js";
import { ItemEntities } from "./item-entities.js";
import { ExperienceOrbs } from "./experience.js";
import { JavaRandom } from "./java-random.js";
import { stackName } from "./item-names.js";
import { placeHeldBlock } from "./block-placement-simulation.js";
import { breakPlayerBlock } from "./block-break-simulation.js";
import { itemFromOriginalRaw } from "./region-import.js";
import { craftingResult, smeltingResult, burnTime, FUELS } from "./survival.js";
import { makeStack } from "./inventory.js";
import { NATIVE_RECIPES } from "./native-recipes-data.js";
import { nativeOfStack, hasRawStack } from "./native-recipes.js";

// Executed on the 1.7.10 classes: tools/probes/Entnbt108RawProbe.java.
const REF = readFileSync(new URL("../public/research/entnbt108-raw-reference.jsonl", import.meta.url), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const ref = (id, damage) => REF.find((r) => r.id === id && r.damage === damage);
const stackOf = (id, damage) => itemFromOriginalRaw(id, damage);

test("the family table matches the item table", () => {
  for (const [o, live] of Object.entries(RAW_FAMILY_ITEMS)) assert.equal(ORIGINAL_ITEMS[o], live, o);
});

test("a raw coloured stack, dye and log reads, draws and places as the native ItemCloth / ItemDye / BlockLog do", () => {
  for (const [id, damage] of [[35, 16], [35, 20], [35, 31], [35, 32767], [171, 20], [95, 16], [159, 16], [160, 16]]) {
    const s = stackOf(id, damage), r = ref(id, damage);
    assert.equal(s.rawDamage, damage);
    assert.equal(rawNameDamage(s), r.stored, `${id}:${damage} name colour is the stored nibble`);
    assert.equal(rawIconDamage(s), r.stored);
    assert.equal(rawPlacedDamage(s) & 15, r.stored);
  }
  assert.equal(stackName(stackOf(35, 20), ITEMS), "Yellow Wool"); // native display "Yellow Wool"
  assert.equal(stackName(stackOf(35, 16), ITEMS), ref(35, 16).display); // "Wool"
  assert.equal(stackName(stackOf(171, 20), ITEMS), "Yellow Carpet");
  for (const damage of [16, 20, 32767]) {
    const s = stackOf(351, damage);
    assert.equal(ref(351, damage).display, "Bone Meal");
    assert.equal(rawNameDamage(s), 15);
    assert.equal(rawIconDamage(s), 15);
    assert.equal(stackName(s, ITEMS), "Bone Meal");
  }
  // a log past its woods names as the first wood (executed: "Oak Wood") and places the low two bits
  assert.equal(ref(17, 5).display, "Oak Wood");
  assert.equal(stackName(stackOf(17, 5), ITEMS), "Oak Wood");
  assert.equal(rawIconDamage(stackOf(17, 5)), 5);
  // ordinary stacks are untouched
  assert.equal(rawNameDamage({ id: 19, damage: 4 }), undefined);
  assert.equal(rawIconDamage({ id: 3, damage: 0, rawDamage: 5 }), undefined); // stone 5 is the plain stone (ItemBlock.getMetadata 0)
});

function placeAt(stack, side = 1) {
  const world = new World("entnbt108", "meadow", 1), survival = new Survival();
  const here = [10, 20, 10], p = side === 1 ? [10, 21, 10] : [10, 20, 11];
  world.set(...here, 1);
  world.set(...p, 0);
  survival.inventory.setStack(0, { ...stack, count: 4 });
  const out = placeHeldBlock({ world, survival, position: { x: 30.5, y: 20, z: 30.5 }, flowers: {}, yaw: 0, farming: { observe() {} } }, { id: stack.id, item: ITEMS[stack.id], target: { block: here, adjacent: p } }, { collides: () => false });
  return { out, world, p };
}

test("a raw stack places the metadata the native item does", () => {
  for (const [id, damage] of [[35, 20], [35, 16], [35, 31], [171, 20], [95, 16]]) {
    const s = stackOf(id, damage), { out, world, p } = placeAt(s);
    assert.equal(out.placed, true, `${id}:${damage}`);
    assert.equal(world.getMeta(...p), ref(id, damage).stored, `${id}:${damage} stores the low nibble`);
  }
  for (const damage of [5, 6, 7, 8, 16]) {
    const { out, world, p } = placeAt(stackOf(5, damage));
    assert.equal(out.placed, true);
    assert.equal(world.getMeta(...p), ref(5, damage).stored, `planks ${damage}`);
  }
  // log 5 places a spruce log (stored 1, upright); on a side face the axis bit joins
  assert.equal(ref(17, 5).stored, 1);
  { const { world, p } = placeAt(stackOf(17, 5)); assert.equal(world.getMeta(...p), 1); }
  { const { world, p } = placeAt(stackOf(17, 5), 2); assert.equal(world.getMeta(...p) & 3, 1); }
  // stone 5 is plain stone: ItemBlock.getMetadata is 0 (executed)
  assert.equal(ref(1, 5).getMetadata, 0);
  { const { out, world, p } = placeAt(stackOf(1, 5)); assert.equal(out.placed, true); assert.equal(world.getMeta(...p), 0); }
});

function breakAt(block, meta) {
  const POS = [44, 12, 47], world = new World("entnbt108-break");
  world.set(...POS, block, false, meta);
  const survival = new Survival({ slots: [] }, "survival"), items = new ItemEntities(() => 0.5), xpOrbs = new ExperienceOrbs([], () => 0.5), farming = new Farming(world), trees = new Trees(world, { random: new JavaRandom(9) });
  breakPlayerBlock({ world, survival, items, xpOrbs, farming, trees, heldTool: 0 }, POS, {});
  return (items.items ?? items.entities).map((e) => e.stack ?? e);
}

test("planks drop the whole metadata as native BlockWood.damageDropped (executed), wool its colour", () => {
  for (const damage of [5, 6, 7, 8]) {
    const dd = ref(5, damage).damageDropped, [drop] = breakAt(7, dd);
    assert.equal(dd, ref(5, damage).stored);
    if (dd < 6) assert.deepEqual([drop.id, drop.damage, drop.rawDamage], [7, dd, undefined]);
    else assert.deepEqual([drop.id, drop.damage, drop.rawDamage], [7, 0, dd]);
  }
  assert.deepEqual(breakAt(7, 3).map((d) => [d.id, d.damage]), [[7, 3]]); // jungle planks no longer drop oak
  assert.deepEqual(breakAt(19, ref(35, 20).damageDropped).map((d) => [d.id, d.damage]), [[19, 4]]); // wool 20 breaks into yellow wool
});

// Executed CraftingManager (tools/probes/Entnbt108RecipeProbe.java): the recipe list and 109 grids, most holding a Damage the port has no variant for.
const RECIPE_ROWS = readFileSync(new URL("../public/research/entnbt108-recipes-reference.jsonl", import.meta.url), "utf8").trim().split("\n").map((l) => JSON.parse(l));

test("the generated recipe table is the executed list", () => {
  assert.equal(NATIVE_RECIPES.length, RECIPE_ROWS.filter((r) => r.kind === "recipe" && (r.class === "afh" || r.class === "afi")).length);
});

test("grids with a raw-Damage stack craft what the executed CraftingManager makes of them", () => {
  const crafts = RECIPE_ROWS.filter((r) => r.kind === "craft");
  let raw = 0;
  for (const r of crafts) {
    const size = 3, cells = new Array(9).fill(null);
    r.cells.forEach((c, i) => {
      if (!c) return;
      const m = itemFromOriginalRaw(c[0], c[1]);
      cells[Math.floor(i / r.w) * size + (i % r.w)] = makeStack(m.id, 1, m.damage, undefined, m.rawDamage ? { rawDamage: m.rawDamage } : undefined);
    });
    const got = craftingResult(cells, size), n = got ? nativeOfStack(got) : null;
    assert.deepEqual(got ? [n[0], got.count, n[1]] : null, r.result, r.name);
    if (hasRawStack(cells)) raw++;
  }
  assert.ok(raw > 70, `${raw} raw grids`);
});

test("a tool pair past its maximum repairs with the raw numbers and keeps the result past the maximum as rawDamage", () => {
  const sword = (d) => { const m = itemFromOriginalRaw(276, d); return makeStack(m.id, 1, m.damage, undefined, m.rawDamage ? { rawDamage: m.rawDamage } : undefined); };
  const got = craftingResult([sword(5000), sword(5000), null, null], 2);
  assert.equal(got.damage, 1561);
  assert.equal(got.rawDamage, 8361);
  const ok = craftingResult([sword(1000), sword(1200), null, null], 2); // an ordinary pair is unchanged
  assert.equal(ok.rawDamage, undefined);
});

// Executed FurnaceRecipes.getSmeltingResult and TileEntityFurnace.getItemBurnTime (tools/probes/Entnbt108SmeltProbe.java).
const SMELT_ROWS = readFileSync(new URL("../public/research/entnbt108-smelt-reference.jsonl", import.meta.url), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const stackFor = (id, damage) => { const m = itemFromOriginalRaw(id, damage); return m && makeStack(m.id, 1, m.damage, undefined, m.rawDamage ? { rawDamage: m.rawDamage } : undefined); };

test("a raw-Damage stack smelts and burns as the executed furnace classes say", () => {
  let checked = 0;
  for (const r of SMELT_ROWS.filter((x) => x.id !== undefined)) {
    const s = stackFor(r.id, r.damage);
    if (!s) continue;
    assert.equal(!!smeltingResult(s), !!r.smelt, `smelt ${r.id}:${r.damage}`);
    assert.equal(burnTime(s), r.burn, `burn ${r.id}:${r.damage}`);
    checked++;
  }
  assert.ok(checked > 100);
  assert.equal(smeltingResult(stackFor(349, 5)), null); // raw fish with Damage 5 does not smelt, 0 and 1 do
  assert.ok(smeltingResult(stackFor(349, 1)));
  assert.ok(smeltingResult(stackFor(17, 5))); // log 5 smelts (FurnaceRecipes wildcards its block entries)
});

test("every item the executed sweep says burns has its burn time in the table", () => {
  const live = (id) => itemFromOriginalRaw(id, 0)?.id;
  for (const r of SMELT_ROWS.filter((x) => x.sweep !== undefined)) {
    const id = live(r.sweep);
    if (id !== undefined) assert.equal(FUELS[id] ?? 0, r.burn, `item ${r.sweep}`);
  }
});
