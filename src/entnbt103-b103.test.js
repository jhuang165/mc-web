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

// ---- the modelled items, one by one (each fails without its change) ----
const mob = (id, extra = {}) => {
  const tag = new Map([["id", { type: NBT.STRING, value: id }], ["Pos", { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0, 70, 0] } }]]);
  for (const [k, v] of Object.entries(extra)) tag.set(k, v);
  return javaMobFromNbt(tag, {});
};
const b = (v) => ({ type: NBT.BYTE, value: v }), i = (v) => ({ type: NBT.INT, value: v });
const rowFor = (id, text) => { const r = ref.edge.find((x) => x[0] === id && x[1] === text); assert.ok(r, `${id} ${text}`); return r; };
const exported = async (id, text) => flat((await roundTrip([[id, text]])).back[0]);

test("item 1: a compound with no Equipment tag holds nothing (a /summon compound never runs onSpawnWithEgg), and a saved bow is kept", () => {
  for (const id of ["Skeleton", "PigZombie", "Zombie"]) assert.deepEqual(mob(id).equipment, [null, null, null, null, null], id);
  assert.ok(mob("Skeleton", { Equipment: { type: NBT.LIST, value: { elementType: NBT.COMPOUND, items: [new Map()] } } }).equipment.every((x) => x === null));
});

test("item 2: a cured zombie or pigman writes the Strength attackDamage modifier (executed), an effect alone writes none", async () => {
  for (const id of ["Zombie", "PigZombie"]) {
    const f = await exported(id, "{ConversionTime:100}");
    const attack = Object.keys(f).filter((k) => /^Attributes\[\d+\]\.Modifiers\[0\]\.Name$/.test(k));
    assert.deepEqual(attack.map((k) => f[k]), ["potion.damageBoost 0"], id);
    assert.equal(f[attack[0].replace("Name", "Amount")], "1.3");
    assert.equal(f[attack[0].replace("Name", "Operation")], "2");
    assert.equal(f["ConversionTime"], "100");
  }
  const only = await exported("Zombie", "{ActiveEffects:[{Id:5b,Amplifier:0b,Duration:100,Ambient:0b}]}");
  assert.ok(!Object.keys(only).some((k) => /Modifiers\[0\]\.Name$/.test(k)), "an ActiveEffects-only Strength writes no modifier");
  assert.equal(mob("PigZombie", { ConversionTime: i(100), IsVillager: b(1) }).effects[0].id, 5);
  assert.equal(mob("PigZombie", { ConversionTime: i(100) }).conversionTime, 100);
});

test("item 3: a horse keeps its raw Type byte, Saddle / Armor stacks, chest rules and EatingHaystack", async () => {
  // Type is a datawatcher byte: 300 reads 44, 128 reads -128; 5 and -1 stay raw and play as a plain horse.
  assert.equal(mob("EntityHorse", { Type: i(300) }).horse.rawType, 44);
  assert.equal(mob("EntityHorse", { Type: i(300) }).horse.type, 0);
  assert.equal(mob("EntityHorse", { Type: i(256) }).horse.rawType, undefined);
  assert.equal(mob("EntityHorse", { Type: i(257) }).horse.type, 1);
  const f = await exported("EntityHorse", "{Type:5}");
  assert.equal(f.Type, "5");
  // The saddle stack keeps Count (100 is lowered to 64, -1 stays) and the rest of the compound.
  assert.equal((await exported("EntityHorse", "{SaddleItem:{id:329s,Count:100b,Damage:0s}}"))["SaddleItem.Count"], "64");
  assert.equal((await exported("EntityHorse", "{SaddleItem:{id:329s,Count:-1b,Damage:0s}}"))["SaddleItem.Count"], "-1");
  assert.equal((await exported("EntityHorse", "{ArmorItem:{id:417s,Count:1b,Damage:32767s}}"))["ArmorItem.Damage"], "32767");
  // Items load only into the 17 slots of a chested donkey or mule.
  const typeZero = await exported("EntityHorse", "{Type:0,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}");
  assert.equal(typeZero["Items[]"], 0);
  assert.equal(typeZero.ChestedHorse, "1");
  assert.equal((await exported("EntityHorse", "{Type:1,ChestedHorse:1b,Items:[{Slot:2b,id:260s,Count:3b,Damage:0s}]}"))["Items[]"], 1);
  assert.equal((await exported("EntityHorse", "{EatingHaystack:1b}")).EatingHaystack, "1");
  assert.equal((await exported("EntityHorse", "{EatingHaystack:0b}")).EatingHaystack, "0");
});

test("item 4: SkeletonType and CatType raw bytes, Sitting without an owner, slime Size byte wrap", async () => {
  assert.equal(mob("Skeleton", { SkeletonType: b(2) }).type, "skeleton");
  assert.equal((await exported("Skeleton", "{SkeletonType:2b}")).SkeletonType, "2");
  assert.equal((await exported("Skeleton", "{SkeletonType:-1b}")).SkeletonType, "-1");
  assert.equal(mob("Skeleton", { SkeletonType: b(1) }).type, "wither_skeleton");
  assert.equal(mob("Ozelot", { CatType: i(4) }).catType, 4);
  assert.equal(mob("Ozelot", { CatType: i(300) }).catType, 44);
  assert.equal(mob("Ozelot", { CatType: i(128) }).catType, -128);
  assert.equal((await exported("Ozelot", "{CatType:-1}")).CatType, "-1");
  for (const id of ["Wolf", "Ozelot"]) {
    assert.equal(mob(id, { Sitting: b(1) }).sitting, true, id);
    assert.equal((await exported(id, "{Sitting:1b}")).Sitting, "1", id);
  }
  // Size 127 is s = 128: health 128 * 128, the saved Size is (byte) 128 - 1 = -129 (written as read: native executed).
  const big = mob("Slime", { Size: i(127) });
  assert.deepEqual([big.size, big.rawSize, big.health], [-128, 128, 16384]); // b104: size is the watcher byte (byte) 128
  assert.equal((await exported("Slime", "{Size:127}")).Size, "-129");
  assert.equal((await exported("Slime", "{Size:255}")).Size, "-1");
  assert.equal((await exported("Slime", "{Size:256}")).Size, "0");
  assert.equal(mob("Slime", { Size: i(3) }).rawSize, undefined);
});

test("item 5: a trade stack with Count 0 or -1 is kept, and the saved modifier order is the native HashSet order", async () => {
  const zero = await exported("Villager", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:0b,Damage:0s},sell:{id:264s,Count:1b,Damage:0s}}]}}");
  assert.equal(zero["Offers.Recipes[0].buy.Count"], "0");
  assert.equal((await exported("Villager", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:-1b,Damage:0s},sell:{id:264s,Count:1b,Damage:0s}}]}}"))["Offers.Recipes[0].buy.Count"], "-1");
  assert.equal((await exported("Villager", "{Offers:{Recipes:[{maxUses:7,uses:3,buy:{id:388s,Count:100b,Damage:0s},sell:{id:264s,Count:1b,Damage:0s}}]}}"))["Offers.Recipes[0].buy.Count"], "100");
  // Seven modifiers on operations 0, 1, 2, 0, 1, 2, 0: g (UUID hash 1) moves behind the six of hash 0, which keep operation order.
  const mods = ref.edge.filter((r) => r[0] === "Zombie" && /Name:"a",Amount:1.0d,Operation:0,UUIDMost:1L/.test(r[1]) && /Name:"f"/.test(r[1]) && /Name:"g"/.test(r[1]));
  assert.equal(mods.length, 2);
  const names = async (r) => { const f = await exported(r[0], r[1]); return Object.keys(f).filter((k) => /Modifiers\[\d\]\.Name$/.test(k)).map((k) => f[k]).join(""); };
  assert.equal(await names(mods[0]), "adbecfg");
  assert.equal(await names(mods[1]), "daebfcg");
});

test("item 6: an Owner name or a trade with no buy / sell does not crash the port (it crashes the native probe double only)", async () => {
  const owner = ref.owner.filter((r) => r[1].startsWith("!"));
  assert.ok(owner.length >= 1, "the executed Owner crash row");
  const wolf = mob("Wolf", { Owner: { type: NBT.STRING, value: "Alex" } });
  assert.equal(wolf.owner, "player");
  assert.equal(mob("Wolf", { Owner: { type: NBT.STRING, value: "" } }).owner, "");
  const recipes = { type: NBT.COMPOUND, value: new Map([["Recipes", { type: NBT.LIST, value: { elementType: NBT.COMPOUND, items: [new Map(), new Map([["buy", { type: NBT.COMPOUND, value: new Map() }]])] } }]]) };
  assert.deepEqual(mob("Villager", { Offers: recipes }).offers, []);
  assert.equal(crashes.length, 2);
});
