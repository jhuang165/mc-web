// Batch 103 entnbt103: entity NBT import and save against the real 1.7.10 classes (public/research/entnbt103-reference.json from tools/probes/Entnbt103Probe.java):
// empty gear without an Equipment tag, the zombie cure's Strength modifier, SkeletonType / CatType raw bytes, Sitting on an unowned wolf / ocelot, slime Size byte wrap, Count 0 trades, horse raw fields.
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
import { javaMobFromNbt } from "./java-mobs.js";
import { World } from "./world.js";

await populationBlockMapperReady;
const ref = JSON.parse(readFileSync(new URL("../public/research/entnbt103-reference.json", import.meta.url)));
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
const SKIP = /^(Pos\[\d\]|Motion\[\d\]|UUIDMost|UUIDLeast|Rotation\[0\]|Air|Attributes\[\d+\]\.Base)$/;

// Left open (note): the port's default bow / sword when Equipment is absent (a saved world always has it), SkeletonType and CatType outside the modelled values, a Sitting flag on an unowned
// wolf / ocelot, Slime Size >= 127 (byte wrap of the data watcher), Count 0 trades, the zombie cure's Strength attribute modifier, array-typed modifier Names, horse Type outside 0..4,
// the horse item stacks' Count / Damage (always 1 / 0 in saves), a chest on a type 0 horse and EatingHaystack.

const KNOWN_OPEN = [];
async function compare(rows) {
  const back = [];
  for (let i = 0; i < rows.length; i += 40) back.push(...(await roundTrip(rows.slice(i, i + 40).map((r) => [r[0], r[1]]))).back);
  const byId = {}, seen = {}, problems = [];
  for (const e of back) (byId[e.get("id").value] ??= []).push(e);
  rows.forEach((r) => {
    const id = r[0], g = (byId[id] ?? [])[(seen[id] = (seen[id] ?? -1) + 1)];
    if (!g) { problems.push(`${id} ${r[1]}: not exported`); return; }
    const n = flat(new Map(decodeNbt(bytes(r[2])).tag.value)), p = flat(g);
    for (const k in n) {
      if (SKIP.test(k)) continue;
      if (!(k in p)) problems.push(`${id} ${r[1]}: missing ${k} (native ${n[k]})`);
      else if (n[k] !== p[k]) problems.push(`${id} ${r[1]}: ${k} native ${n[k]} port ${p[k]}`);
    }
    for (const k in p) if (!(k in n) && !SKIP.test(k)) problems.push(`${id} ${r[1]}: extra ${k} ${p[k]}`);
  });
  return problems.filter((x) => !KNOWN_OPEN.some((re) => re.test(x)));
}
const crashes = ref.edge.filter((r) => r[2].startsWith("!")), rows = ref.edge.filter((r) => !r[2].startsWith("!"));

test("the executed rows import and export as the native classes wrote them", async () => {
  assert.equal(crashes.length, 2);
  assert.deepEqual(await compare(rows), []);
});
