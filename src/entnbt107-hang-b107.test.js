// Batch 107 entnbt107 item 2: hanging entity rows (executed, tools/probes/Entnbt107HangProbe.java) through import and export.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { populationBlockMapperReady } from "./population-world.js";
import { NBT, decodeNbt } from "./nbt.js";
import { parseJsonNbt } from "./json-nbt.js";
import { Chunk } from "./chunk-store.js";
import { chunkToNbt, chunkFromNbt } from "./chunk-nbt.js";
import { encodeRegionChunk, writeRegion, readRegion, decodeRegionChunk, regionAddress } from "./region-file.js";
import { importJavaRegionArea } from "./region-import.js";
import { importedRuntime } from "./world-import.js";
import { exportJavaSave } from "./region-export.js";
import { Survival } from "./survival.js";
import { World } from "./world.js";

await populationBlockMapperReady;
const ref = JSON.parse(readFileSync(new URL("../public/research/entnbt107-hanging-reference.json", import.meta.url)));
const bytes = (hex) => Uint8Array.from(hex.match(/../g).map((b) => parseInt(b, 16)));
const flatten = (v, path, out) => {
  if (v instanceof Map) { for (const [k, x] of v) flatten(x, path ? `${path}.${k}` : k, out); return; }
  if (v.type === NBT.COMPOUND) { flatten(v.value, path, out); return; }
  if (v.type === NBT.LIST) { out[`${path}[]`] = v.value.items.length; v.value.items.forEach((x, i) => (x instanceof Map ? flatten(x, `${path}[${i}]`, out) : (out[`${path}[${i}]`] = String(x)))); return; }
  out[path] = String(v.value);
};
const flat = (map) => { const o = {}; flatten(map, "", o); return o; };

async function roundTrip(inputs) {
  const entities = inputs.map(([id, text], i) => {
    const tag = new Map(parseJsonNbt(text).value);
    tag.set("id", { type: NBT.STRING, value: id });
    if (!tag.has("PortalCooldown")) tag.set("PortalCooldown", { type: NBT.INT, value: 1000 + i }); // pairing marker
    if (!tag.has("Pos")) tag.set("Pos", { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0.5 + (i % 8) * 1.9, 70, 0.5 + Math.floor(i / 8) * 1.4] } });
    return tag;
  });
  const { x, z } = regionAddress(0, 0);
  const files = [{ filename: "r.0.0.mca", bytes: writeRegion([await encodeRegionChunk(chunkToNbt(new Chunk(0, 0), { entities, tileEntities: [] }), { x, z })]) }];
  const { record, report } = await importJavaRegionArea(files, { area: { chunkX: 0, chunkZ: 0, width: 1, depth: 1 }, mode: "survival" });
  importedRuntime(JSON.parse(JSON.stringify(record)));
  const world = new World("97", "javaStreamed", 12), player = new Survival({}, "survival").serialize();
  const { files: out } = await exportJavaSave({ ...record, id: "a97", name: "A", player, updated: 1700000000000 }, { world });
  const back = [];
  for (const [name, buf] of out) {
    if (!name.startsWith("region/")) continue;
    for (const [, data] of readRegion(buf)) back.push(...(chunkFromNbt(await decodeRegionChunk(data), { hasSky: true }).entities ?? []));
  }
  return { back, report, record };
}



const SKIP = /^(Pos\[\d\]|Motion\[\d\]|UUIDMost|UUIDLeast|Rotation\[0\]|Air|PortalCooldown)$/;

async function compare(rows) {
  const problems = [];
  const back = (await roundTrip(rows.map((r) => [r[0], r[1]]))).back;
  rows.forEach((r, j) => {
    const g = back.find((e) => e.get("id").value === r[0] && (e.get("PortalCooldown")?.value ?? -1) === 1000 + j);
    if (!g) { problems.push(`${r[0]} ${r[1]}: not exported`); return; }
    const n = flat(new Map(decodeNbt(bytes(r[4])).tag.value)), p = flat(g); if ("TileX" in p) { p.TileX = String(+p.TileX - 240); p.TileZ = String(+p.TileZ - 208); }
    for (const k in n) { if (SKIP.test(k)) continue; if (!(k in p)) problems.push(`${r[0]} ${r[1]}: missing ${k} (native ${n[k]})`); else if (p[k] !== n[k]) problems.push(`${r[0]} ${r[1]}: ${k} port ${p[k]} native ${n[k]}`); }
    for (const k in p) if (!(k in n) && !SKIP.test(k)) problems.push(`${r[0]} ${r[1]}: extra ${k} ${p[k]}`);
  });
  return problems;
}
// Rows left out: a LeashKnot (native su.d / writeToNBTOptional returns false, so a knot is never saved; Bytecode-read, and the port counts a foreign one), a Tile outside source chunk 0,0
// (the harness imports that one chunk), and the two rows that carry their own PortalCooldown (the pairing marker).
const rows = ref.edge.filter((r) => r[2] === 0 && !r[3].startsWith("!") && r[0] !== "LeashKnot" && !/Tile[XYZ]:-|2000000000/.test(r[1]) && !r[1].includes("PortalCooldown"));

test("every executed 0-tick painting and item frame row imports and exports as the native classes wrote it (Direction, Dir, Facing, Tile keys, Motive, Item, ItemRotation, ItemDropChance)", async () => {
  const problems = [];
  for (let i = 0; i < rows.length; i += 60) problems.push(...await compare(rows.slice(i, i + 60)));
  assert.deepEqual(problems, []);
});

test("a hanging entity with a missing or non-numeric TileX/Y/Z reads each as 0 and still loads; an item frame item is read at Count 1 whatever it was saved at", async () => {
  const { hangingFromNbt } = await import("./region-import.js");
  const read = (text, id) => hangingFromNbt(new Map(parseJsonNbt(text).value), id);
  assert.deepEqual([read("{}", "Painting").tx, read("{}", "Painting").ty, read("{}", "Painting").tz], [0, 0, 0]);
  const half = read("{Direction:0b,TileX:3,TileZ:3}", "ItemFrame");
  assert.deepEqual([half.tx, half.ty, half.tz], [3, 0, 3]);
  const text = read('{Direction:0b,TileX:"3",TileY:"64",TileZ:"3"}', "Painting");
  assert.deepEqual([text.tx, text.ty, text.tz], [0, 0, 0]);
  for (const count of [0, -3, 64, 127]) assert.equal(read(`{Direction:0b,TileX:3,TileY:64,TileZ:3,Item:{id:1s,Count:${count}b,Damage:0s}}`, "ItemFrame").item.count, 1, `Count ${count}`);
});
