// Batch 107 entnbt107 item 1: a stack with a Damage the browser has no variant for (or a tool past its maximum) is kept with its raw Damage by every importer and saved back
// unchanged (executed, tools/probes/Entnbt107DamageProbe.java -> public/research/entnbt107-damage-reference.jsonl: ItemStack.loadItemStackFromNBT keeps any Damage).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { populationBlockMapperReady } from "./population-world.js";
import { NBT } from "./nbt.js";
import { parseJsonNbt } from "./json-nbt.js";
import { Chunk } from "./chunk-store.js";
import { chunkToNbt, chunkFromNbt } from "./chunk-nbt.js";
import { encodeRegionChunk, writeRegion, readRegion, decodeRegionChunk, regionAddress } from "./region-file.js";
import { importJavaRegionArea, itemStackFromNbt, readContainerTile } from "./region-import.js";
import { importedRuntime } from "./world-import.js";
import { exportJavaSave, stackNbt } from "./region-export.js";
import { Survival } from "./survival.js";
import { World } from "./world.js";
import { sameStackItem } from "./inventory.js";

await populationBlockMapperReady;
const rows = readFileSync(new URL("../public/research/entnbt107-damage-reference.jsonl", import.meta.url), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => r.id !== undefined);
const row = (id, damage) => rows.find((r) => r.id === id && r.damage === damage);
const CASES = [[35, 16], [35, 20], [35, 32767], [351, 16], [351, 20], [17, 5], [17, 16], [5, 8], [1, 5], [98, 4], [276, 1562], [276, 5000], [298, 200], [359, 239], [346, 66]];
const stackText = (id, damage) => `{id:${id}s,Count:1b,Damage:${damage}s}`;

async function saved(entities, tileEntities = []) {
  const chunk = new Chunk(0, 0);
  const { x, z } = regionAddress(0, 0);
  const files = [{ filename: "r.0.0.mca", bytes: writeRegion([await encodeRegionChunk(chunkToNbt(chunk, { entities, tileEntities }), { x, z })]) }];
  const { record } = await importJavaRegionArea(files, { area: { chunkX: 0, chunkZ: 0, width: 1, depth: 1 }, mode: "survival" });
  importedRuntime(JSON.parse(JSON.stringify(record)));
  const world = new World("97", "javaStreamed", 12), player = new Survival({}, "survival").serialize();
  const { files: out } = await exportJavaSave({ ...record, id: "a97", name: "A", player, updated: 1700000000000 }, { world });
  const back = { entities: [], tiles: [] };
  for (const [name, buf] of out) {
    if (!name.startsWith("region/")) continue;
    for (const [, data] of readRegion(buf)) { const c = chunkFromNbt(await decodeRegionChunk(data), { hasSky: true }); back.entities.push(...(c.entities ?? [])); back.tiles.push(...(c.tileEntities ?? [])); }
  }
  return back;
}
const entity = (id, text, i) => {
  const tag = new Map(parseJsonNbt(text).value);
  tag.set("id", { type: NBT.STRING, value: id });
  tag.set("Pos", { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0.5 + (i % 8) * 1.9, 70, 0.5 + Math.floor(i / 8) * 1.4] } });
  return tag;
};
const damageOf = (c) => c.get("Damage").value;
const stacksIn = (e, key) => e.get(key).value.items.map((c) => [c.get("id").value, damageOf(c)]);

test("every probed stack Damage loads through itemStackFromNbt with its raw Damage (the native written value)", () => {
  for (const [id, damage] of CASES) {
    const stack = itemStackFromNbt(parseJsonNbt(stackText(id, damage)).value);
    assert.ok(stack, `${id}:${damage} loads`);
    assert.equal(stack.rawDamage, row(id, damage).written, `${id}:${damage}`);
  }
  const plain = itemStackFromNbt(parseJsonNbt(stackText(35, 4)).value);
  assert.equal(plain.rawDamage, undefined); // a Damage the browser holds stays plain
  assert.equal(itemStackFromNbt(parseJsonNbt(stackText(35, -3)).value).rawDamage, undefined); // negative reads 0 (row 35:-3 writes 0)
  assert.equal(itemStackFromNbt(parseJsonNbt(stackText(99999, 5)).value), null); // an unknown id is still no stack
  assert.equal(row(35, -3).written, 0);
});

test("a raw-Damage stack is its own subtype for merging (native isItemEqual compares the Damage: 35:20 against 35:4 and 35:0 are different)", () => {
  const a = itemStackFromNbt(parseJsonNbt(stackText(35, 20)).value), b = itemStackFromNbt(parseJsonNbt(stackText(35, 20)).value);
  assert.equal(sameStackItem(a, b), true);
  assert.equal(sameStackItem(a, itemStackFromNbt(parseJsonNbt(stackText(35, 4)).value)), false);
  assert.equal(sameStackItem(a, itemStackFromNbt(parseJsonNbt(stackText(35, 0)).value)), false);
});

test("Item entities, mob Equipment, item frames and chest carts import and save every probed Damage unchanged", async () => {
  const items = CASES.map(([id, d], i) => entity("Item", `{Item:${stackText(id, d)}}`, i));
  const gear = entity("Zombie", `{Equipment:[${stackText(276, 5000)},{},{},{},${stackText(298, 200)}],DropChances:[0.085f,0.085f,0.085f,0.085f,0.085f]}`, 20);
  const frame = entity("ItemFrame", `{Item:${stackText(35, 20)},ItemRotation:0b,TileX:3,TileY:70,TileZ:3,Direction:0b,Dir:0b,Facing:0b}`, 21);
  const cart = entity("MinecartChest", `{Items:[${CASES.map(([id, d], i) => `{Slot:${i}b,id:${id}s,Count:1b,Damage:${d}s}`).join(",")}]}`, 22);
  const back = await saved([...items, gear, frame, cart]);
  const dropped = back.entities.filter((e) => e.get("id").value === "Item").map((e) => [e.get("Item").value.get("id").value, damageOf(e.get("Item").value)]);
  assert.deepEqual(dropped.sort((p, q) => p[0] - q[0] || p[1] - q[1]), CASES.map(([id, d]) => [id, d]).sort((p, q) => p[0] - q[0] || p[1] - q[1]));
  const z = back.entities.find((e) => e.get("id").value === "Zombie");
  const eq = z.get("Equipment").value.items.map((c) => (c.get("id") ? [c.get("id").value, damageOf(c)] : null));
  assert.deepEqual(eq[0], [276, 5000]);
  assert.deepEqual(eq[4], [298, 200]);
  const f = back.entities.find((e) => e.get("id").value === "ItemFrame");
  assert.deepEqual([f.get("Item").value.get("id").value, damageOf(f.get("Item").value)], [35, 20]);
  const c = back.entities.find((e) => e.get("id").value === "MinecartChest");
  assert.deepEqual(stacksIn(c, "Items"), CASES.map(([id, d]) => [id, d]));
});

test("a player inventory and a chest tile keep the raw Damage through the inventory model and the save", async () => {
  const { javaPlayerFromNbt } = await import("./level-dat.js");
  const { PlayerInventory } = await import("./inventory.js");
  const { ITEMS } = await import("./survival.js");
  const player = new Map(parseJsonNbt(`{Inventory:[${CASES.map(([id, d], i) => `{Slot:${i}b,id:${id}s,Count:1b,Damage:${d}s}`).join(",")}]}`).value);
  const read = javaPlayerFromNbt(player);
  const inv = new PlayerInventory(ITEMS, read.player.slots);
  const kept = inv.serialize().slice(0, CASES.length);
  kept.forEach((s, i) => assert.equal(s?.rawDamage, CASES[i][1], `${CASES[i]}`));
  const chest = new Map(parseJsonNbt(`{id:"Chest",x:2,y:70,z:2,Items:[${CASES.map(([id, d], i) => `{Slot:${i}b,id:${id}s,Count:1b,Damage:${d}s}`).join(",")}]}`).value);
  const { record } = readContainerTile("Chest", chest); // the importer's container reader; the tile's stacks are written by the same stackNbt the exporter uses
  const report = { unmappedItems: 0 };
  assert.deepEqual(record.items.slice(0, CASES.length).map((st, k) => { const n = stackNbt(st, k, report); return [n.get("id").value, n.get("Damage").value]; }), CASES.map(([id, d]) => [id, d]));
});
