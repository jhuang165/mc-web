// b105 tiles105: the player's inventory and the ender chest keep the saved Count byte on load (above the item maximum, 0 and negative), compared with
// public/research/tiles105-reference.json (tools/probes/Tiles105Probe.java on the unchanged 1.7.10 classes, tools/verify-tiles105.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { itemFromOriginal } from "./region-import.js";
import { Survival } from "./survival.js";
import { javaPlayerFromNbt } from "./level-dat.js";
import { NBT } from "./nbt.js";
import { replay } from "../tools/inventory-replay.mjs";
import { loadScript, playerScript, gridScript } from "../tools/tiles105-scripts.mjs";
import { populationBlockMapperReady } from "./population-world.js";

await populationBlockMapperReady;
const ref = JSON.parse(await readFile(new URL("../public/research/tiles105-reference.json", import.meta.url)));
const ORIG = new Map();
for (let id = 1; id < 500; id++) { const m = itemFromOriginal(id, 0); if (m && !ORIG.has(m.id)) ORIG.set(m.id, id); }
const enc = (s) => (s ? [ORIG.get(s.id) ?? s.id, s.count, s.damage ?? 0] : null);
const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
const stackOf = (id, count, damage) => { const m = itemFromOriginal(id, damage); return { id: m.id, count, damage: m.damage ?? damage }; };
const entries = (script) => {
  const cases = [];
  for (const line of script.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const a = line.split(/\s+/);
    if (a[0] === "case") cases.push({ name: a[1], inv: [], wear: [], ender: [] });
    else if (a[0] !== "end") cases.at(-1)[a[0]].push({ slot: +a[1], id: +a[2], count: +a[3], damage: +a[4] });
  }
  return cases;
};
const mismatches = (rows, label) => { const bad = rows.filter(([want, got]) => JSON.stringify(want) !== JSON.stringify(got)); assert.equal(bad.length, 0, `${label}: ${bad.length} mismatches, first: ${bad[0] && JSON.stringify(bad[0])}`); };

test("native: record counts", () => assert.deepEqual(ref.counts, { load: 61, inventory: 720, grid: 960 }));

test("single-player / server save: Survival keeps the Count byte of every player slot, the ender chest cuts to 64 (61 records)", () => {
  const cases = entries(loadScript().script), rows = [];
  assert.equal(cases.length, ref.load.length);
  cases.forEach((c, k) => {
    const [name, main, armor, ender] = ref.load[k];
    assert.equal(c.name, name);
    const slots = Array(36).fill(null), wear = Array(4).fill(null), eslots = Array(27).fill(null);
    for (const e of c.inv) slots[e.slot] = stackOf(e.id, e.count, e.damage);
    for (const e of c.wear) wear[e.slot] = stackOf(e.id, e.count, e.damage);
    for (const e of c.ender) eslots[e.slot] = stackOf(e.id, e.count, e.damage);
    const s = new Survival({ slots, armor: wear, enderItems: eslots });
    rows.push([{ name, main, armor, ender }, { name, main: sparse(s.inventory.main.map(enc)), armor: sparse(s.inventory.armor.map(enc)), ender: sparse(s.enderItems.map(enc)) }]);
  });
  mismatches(rows, "load");
});

test("Java import: javaPlayerFromNbt keeps the Inventory Count byte and cuts the EnderItems to 64 (61 records)", () => {
  const compound = (e) => new Map([["id", { type: NBT.SHORT, value: e.id }], ["Count", { type: NBT.BYTE, value: e.count }], ["Damage", { type: NBT.SHORT, value: e.damage }], ["Slot", { type: NBT.BYTE, value: e.slot }]]);
  const lst = (items) => ({ type: NBT.LIST, value: { elementType: NBT.COMPOUND, items: items.map(compound) } });
  const rows = [];
  entries(loadScript().script).forEach((c, k) => {
    const [name, main, armor, ender] = ref.load[k];
    const tag = new Map([["Inventory", lst([...c.inv, ...c.wear.map((e) => ({ ...e, slot: 100 + e.slot }))])], ["EnderItems", lst(c.ender)]]);
    const p = javaPlayerFromNbt(tag).player;
    rows.push([{ name, main, armor, ender }, { name, main: sparse(p.slots.map(enc)), armor: sparse(p.armor.map(enc)), ender: sparse(p.enderItems.map(enc)) }]);
  });
  mismatches(rows, "import");
});

test("pickup merge, drop, hotbar swap, shift-click, pickup and armour clicks over a raw player stack (720 records)", () => {
  const { script } = playerScript(), actual = replay(script), rows = [];
  assert.equal(actual.length, ref.inventory.length);
  ref.inventory.forEach((r, i) => {
    const a = actual[i];
    rows.push([[r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]], [a.case, sparse(a.inventory), a.cursor, sparse(a.armor), a.current, sparse(a.slots), a.results, a.drops, a.broken]]);
  });
  mismatches(rows, "player");
});

test("crafting grid: cursor placement, number keys, shift-click, double-click, drags and Q with stacks above the maximum (960 records)", () => {
  const { script } = gridScript(), actual = replay(script), rows = [];
  assert.equal(actual.length, ref.grid.length);
  ref.grid.forEach((r, i) => {
    const a = actual[i];
    rows.push([r, [a.case, sparse(a.inventory), a.cursor, sparse(a.armor), a.current, sparse(a.slots), a.results, a.drops, a.broken]]);
  });
  const bad = rows.filter(([want, got]) => JSON.stringify(want) !== JSON.stringify(got));
  assert.equal(bad.length, 0, `grid: ${bad.length} mismatches, first: ${bad[0] && JSON.stringify(bad[0])}`);
});

// Chest and hopper minecarts: EntityMinecartContainer.readEntityFromNBT (xp.a(dh)) aastore-s every loadItemStackFromNBT result: Count stays above 64, at 0 and negative (Bytecode-read).
import { Minecarts } from "./minecarts.js";
import { cartFromNbt } from "./region-import.js";
test("chest minecart load keeps the raw Count byte (record spawn and Java cart import; bytecode-read)", () => {
  const specs = [[0, 264, 127], [1, 264, 65], [2, 264, 64], [3, 264, 0], [4, 264, -3], [5, 332, 100]];
  const m = new Minecarts({}), c = m.spawnChest({ type: 1, x: 0.5, y: 64, z: 0.5, items: specs.map(([slot, id, count]) => ({ slot, id, count, damage: 0 })) });
  assert.deepEqual(sparse((c.slots ?? m.carts[0].slots).map(enc)), specs.map(([slot, id, count]) => [slot, [id, count, 0]]));
  const entry = ([slot, id, count]) => new Map([["Slot", { type: NBT.BYTE, value: slot }], ["id", { type: NBT.SHORT, value: id }], ["Count", { type: NBT.BYTE, value: count }], ["Damage", { type: NBT.SHORT, value: 0 }]]);
  const tag = new Map([["Pos", { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0.5, 64, 0.5] } }], ["Items", { type: NBT.LIST, value: { elementType: NBT.COMPOUND, items: specs.map(entry) } }]]);
  const imported = cartFromNbt(tag, 1);
  assert.deepEqual(imported.items.map((i) => [i.slot, i.id, i.count]), specs);
});
