// b108 mobrec108: replays public/research/mobrec108-jockey-reference.json (tools/probes/Mobrec108Probe.java, executed on the unchanged
// 1.7.10 classes): EntitySpider.onSpawnWithEgg's skeleton rider in the Nether (yl.a(sy)'s nextInt(5) > 0 wither roll) and in the overworld.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JavaRandom } from "./lighting.js";
import { EntityWorld, setEntityRandom, ENTITY_TYPES } from "./entities.js";

const reference = JSON.parse(readFileSync(new URL("../public/research/mobrec108-jockey-reference.json", import.meta.url)));
const jockeys = reference.records.filter((r) => r.case === "jockey");
const f = Math.fround;
const flat = (dimension) => ({ numericSeed: 1, dimension, solid: (x, y, z) => y < 1, get: (x, y, z) => (y < 1 ? 1 : 0), getMeta: () => 0, surface: () => 1, spawn: () => ({ x: 64.5, y: 1, z: 64.5 }) });
const stackRecord = (s) => (s ? [s.id, s.damage, (s.enchantments ?? []).map((e) => [e.id, e.lvl])] : null);

test("the reference holds recovered Nether and overworld jockeys", () => {
  assert.equal(reference.records.filter((r) => r.case === "jockeyUnrecovered").length, 0);
  assert.equal(jockeys.filter((r) => r.hell).length, 210);
  assert.equal(jockeys.filter((r) => !r.hell).length, 60);
  assert.ok(jockeys.filter((r) => r.hell && r.wither).length > 100, "Nether wither riders");
  assert.ok(jockeys.filter((r) => r.hell && !r.wither).length > 30, "Nether skeleton riders (the 1 in 5)");
  assert.ok(jockeys.filter((r) => !r.hell && r.wither).length === 0, "no overworld wither rider");
});

test("a spider spawned in the Nether seats a wither skeleton four times in five, with the native gear and streams", () => {
  for (const r of jockeys) {
    const at = JSON.stringify(r);
    const w = new EntityWorld(flat(r.hell ? -1 : 0), []);
    w.difficulty = r.difficulty;
    w.worldRandom = new JavaRandom(r.worldSeed);
    w.localDifficulty = () => f(r.local);
    w.entitySeed = (e, kind) => { if (kind === "jockey-skeleton") setEntityRandom(e, new JavaRandom(r.seed)); };
    const spider = Object.assign(w.create("spider", 3.5, 64, 7.5), { rotationYaw: 90 });
    setEntityRandom(spider, new JavaRandom(r.spiderSeed));
    w.onSpawnWithEgg(spider);
    const sk = w.entities.find((e) => e.type === "skeleton" || e.type === "wither_skeleton");
    assert.ok(sk, at);
    assert.equal(sk.type === "wither_skeleton" ? 1 : 0, r.wither, at);
    assert.equal(sk.ridingEntity, spider, at);
    assert.equal(spider.riddenBy, sk, at);
    assert.deepEqual(sk.equipment.map(stackRecord), r.equipment, at);
    assert.deepEqual(sk.dropChances, r.dropChances.map(f), at);
    assert.equal(sk.health, r.health, at);
    assert.equal(w.worldRandom.nextInt(), r.worldNext, `world stream ${at}`);
    assert.deepEqual([sk.x, sk.y, sk.z], [r.x, r.y, r.z], `rider place ${at}`);
  }
});

test("the wither jockey keeps the wither skeleton's maximum health", () => {
  assert.equal(ENTITY_TYPES.wither_skeleton.health, 20);
});
