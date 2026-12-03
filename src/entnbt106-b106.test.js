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


// ---- item 2: the object tick rows of entnbt105-reference.json replayed through the port's live lists after import ----
// Native rows: [name, tag, ticks, written compound after summon and `ticks` onUpdate calls ("!dead" when the entity was removed)]; the port side loads the imported record
// (the loaders main.js uses: primeTnt for TNT, Minecarts.fromJSON, FallingBlocks, FireworkRockets.load) and ticks the same count.
import { primeTnt, tickTnt } from "./explosion.js";
import { Minecarts } from "./minecarts.js";
import { FallingBlocks } from "./falling.js";
import { FireworkRockets } from "./fireworks-live.js";
import { JavaRandom } from "./java-random.js";

const ref105 = JSON.parse(readFileSync(new URL("../public/research/entnbt105-reference.json", import.meta.url)));
const tickRows = (name) => ref105.edge.filter((r) => r[0] === name && r[2] > 0);
const field = (row, key) => { const m = new RegExp(`(?:^|;)${key}=(-?[0-9.]+)`).exec(row[3]); return m ? Number(m[1]) : undefined; };
const byte = (n) => (n << 24) >> 24;
const importRows = async (rows) => (await roundTrip(rows.map((r) => [r[0], r[1]]))).record;
const wait = (rows, got, what) => assert.equal(got.length, rows.length, `${what}: every row imports as one entity`);

test("item 2a: primed TNT Fuse after 1 and 3 ticks (a byte; dead at fuse <= 0 on the tick) matches the native rows through tickTnt", async () => {
  const rows = tickRows("PrimedTnt"), record = await importRows(rows), world = new World("97", "javaStreamed", 12);
  wait(rows, record.tnt, "PrimedTnt");
  rows.forEach((r, i) => {
    const t = record.tnt[i], e = Object.assign(primeTnt(t.x, t.y + 0.0, t.z, { fuse: t.fuse }), { vx: 0, vy: 0, vz: 0 });
    let dead = false;
    for (let k = 0; k < r[2] && !dead; k++) dead = !!tickTnt(world, e);
    if (r[3].startsWith("!")) assert.ok(dead, `${r[1]} x${r[2]}: native removed it`);
    else { assert.ok(!dead, `${r[1]} x${r[2]}`); assert.equal(byte(e.fuse), field(r, "Fuse"), `${r[1]} x${r[2]}`); }
  });
});

test("item 2b: TNT cart TNTFuse and furnace cart Fuel / Push after 1, 3 and 5 ticks match the native rows through Minecarts.tick", async () => {
  const world = new World("97", "javaStreamed", 12);
  for (const name of ["MinecartTNT", "MinecartFurnace"]) {
    const rows = tickRows(name), record = await importRows(rows);
    wait(rows, record.minecarts.carts, name);
    rows.forEach((r, i) => {
      const m = Minecarts.fromJSON({ version: 1, carts: [record.minecarts.carts[i]] }), cart = m.carts[0], exploded = [];
      const host = { explode: (c) => exploded.push(c), particle() {}, sound() {}, transfer() {}, changed() {} };
      for (let k = 0; k < r[2] && !cart.dead && !exploded.length; k++) m.tick(world, { host });
      const dead = cart.dead || exploded.length > 0;
      if (r[3].startsWith("!")) return assert.ok(dead, `${name} ${r[1]} x${r[2]}: native removed it`);
      assert.ok(!dead, `${name} ${r[1]} x${r[2]}`);
      if (name === "MinecartTNT") assert.equal(cart.fuse, field(r, "TNTFuse"), `${r[1]} x${r[2]}`);
      else {
        assert.equal((cart.fuel << 16) >> 16, field(r, "Fuel"), `${r[1]} x${r[2]}`);
        assert.equal(Math.abs(cart.pushX), Math.abs(field(r, "PushX")), `${r[1]} x${r[2]} PushX`);
        assert.equal(Math.abs(cart.pushZ), Math.abs(field(r, "PushZ")), `${r[1]} x${r[2]} PushZ`);
      }
    });
  }
});

test("item 2c: falling block Time after 1 and 3 ticks (an int saved as a byte, a missing block removes it on the first tick) matches the native rows", async () => {
  const rows = tickRows("FallingSand"), record = await importRows(rows), world = new World("97", "javaStreamed", 12);
  rows.forEach((r, i) => {
    const t = record.falling[i];
    if (!t) return assert.ok(r[3].startsWith("!"), `${r[1]} x${r[2]}: not imported but native kept it`);
    const fb = new FallingBlocks(world, {}, [t]);
    for (let k = 0; k < r[2] && fb.entities.length; k++) fb.tick();
    const alive = fb.entities.filter((e) => !e.dead);
    if (r[3].startsWith("!")) assert.equal(alive.length, 0, `${r[1]} x${r[2]}: native removed it`);
    else { assert.equal(alive.length, 1, `${r[1]} x${r[2]}`); assert.equal(byte(alive[0].ticks), field(r, "Time"), `${r[1]} x${r[2]}`); }
  });
});

test("item 2d: rocket Life and LifeTime after 1 and 3 ticks (Life increments, dies at Life > LifeTime) match the native rows through FireworkRockets", async () => {
  const rows = tickRows("FireworksRocketEntity"), record = await importRows(rows), world = new World("97", "javaStreamed", 12);
  wait(rows, record.rockets.rockets, "FireworksRocketEntity");
  rows.forEach((r, i) => {
    const fr = new FireworkRockets(new JavaRandom(1));
    fr.load({ rockets: [record.rockets.rockets[i]] });
    for (let k = 0; k < r[2] && fr.rockets.length; k++) fr.tick(world, { explode() {}, sound() {}, spark() {} });
    if (r[3].startsWith("!")) assert.equal(fr.rockets.length, 0, `${r[1]} x${r[2]}: native removed it`);
    else { assert.equal(fr.rockets.length, 1, `${r[1]} x${r[2]}`); assert.equal(fr.rockets[0].life, field(r, "Life"), `${r[1]} x${r[2]}`); assert.equal(fr.rockets[0].lifetime, field(r, "LifeTime")); }
  });
});
