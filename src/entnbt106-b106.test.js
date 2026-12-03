// Batch 106 entnbt106. Item 1: firework star / rocket item tags are kept raw (executed rows from tools/probes/Entnbt106Probe.java).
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
const ref = JSON.parse(readFileSync(new URL("../public/research/entnbt106-reference.json", import.meta.url)));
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
// Left open (note): a firework star / rocket item NBT is kept raw natively (an Explosions entry without Colors, Flicker or Trail, a Flight written as a string by an out-of-range byte literal);
// the port rebuilds a normalised Fireworks compound.
const KNOWN_OPEN = []; // b106 entnbt106: the two b105 entries (Explosions[0] with only Type, Flight 200b) are closed
// Rows are paired with the exported entities by id and by the x / z the round trip gave each row (a dropped entity cannot shift the pairing).
const posOf = (e) => { const l = e.get("Pos")?.value?.items; return l ? [l[0] - 240, l[2] - 208] : [NaN, NaN]; }; // the import area places chunk 0,0 at (240, 208)
async function compare(rows) {
  const problems = [];
  for (let i = 0; i < rows.length; i += 40) {
    const part = rows.slice(i, i + 40);
    let back;
    try { back = (await roundTrip(part.map((r) => [r[0], r[1]]))).back; } catch (x) {
      back = [];
      for (const [j, r] of part.entries()) { try { const one = (await roundTrip([[r[0], r[1]]])).back; back.push(...one); } catch (y) { problems.push(`${r[0]} ${r[1]}: port crashed (${y.message})`); } }
      // singly the row sits at index 0; pair by id and order then
      const byId = {};
      for (const e of back) (byId[e.get("id").value] ??= []).push(e);
      back = part.map((r) => (byId[r[0]] ?? []).shift() ?? null).map((e, j) => e && Object.assign(e, { rowIndex: j }));
      back.single = true;
    }
    part.forEach((r, j) => {
      const g = back.single ? back[j] : back.find((e) => e.get("id").value === r[0] && Math.abs(posOf(e)[0] - (0.5 + (j % 8) * 1.9)) < 1e-6 && Math.abs(posOf(e)[1] - (0.5 + Math.floor(j / 8) * 1.4)) < 1e-6);
      if (!g) { if (!problems.some((x) => x.startsWith(`${r[0]} ${r[1]}: port crashed`))) problems.push(`${r[0]} ${r[1]}: not exported`); return; }
      const n = flat(new Map(decodeNbt(bytes(r[5])).tag.value)), p = flat(g);
      for (const k in n) {
        if (SKIP.test(k)) continue;
        if (!(k in p)) problems.push(`${r[0]} ${r[1]}: missing ${k} (native ${n[k]})`);
        else if (n[k] !== p[k]) problems.push(`${r[0]} ${r[1]}: ${k} native ${n[k]} port ${p[k]}`);
      }
      for (const k in p) if (!(k in n) && !SKIP.test(k)) problems.push(`${r[0]} ${r[1]}: extra ${k} ${p[k]}`);
    });
  }
  return problems.filter((x) => !KNOWN_OPEN.some((re) => re.test(x)));
}
const zero = ref.edge.filter((r) => r[2] === 0 && !r[3].startsWith("!") && !r[1].includes("Pos:")); // a Pos in the tag moves the row off its pairing slot

test("the executed 0-tick rows import and export as the native classes wrote them", async () => {
  const ids = process.env.B106_IDS ? process.env.B106_IDS.split(",") : null;
  const problems = await compare(zero.filter((r) => !ids || ids.includes(r[0])));
  if (process.env.B106_DUMP) console.log(problems.join("\n"));
  assert.deepEqual(problems, []);
});

