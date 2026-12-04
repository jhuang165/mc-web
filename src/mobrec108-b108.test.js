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

// ---- the server's local difficulty (World.func_147462_b) ----
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { ServerInhabited } from "./multiplayer/server-inhabited.js";
import { localDifficulty } from "./difficulty.js";

test("ServerInhabited follows PlayerInstance and updatePlayerInstances: flushed every 8000 ticks, and when the last watcher leaves", () => {
  const h = new ServerInhabited();
  h.tick(100, [[0, 0]], 2);
  assert.equal(h.value(8, 8), 0);
  h.tick(8000, [[0, 0]], 2);
  assert.equal(h.value(8, 8), 0, "no pass yet: 7900 ticks since the watcher arrived are not flushed");
  h.tick(8101, [[0, 0]], 2);
  assert.equal(h.value(8, 8), 8001, "now - pass > 8000 adds now - arrival to every watched chunk");
  assert.equal(h.value(16 * 3, 0), 0, "a chunk outside the 5 x 5 window");
  h.tick(9000, [[5, 0]], 2); // the player moved: chunk 0 is no longer watched and is flushed, chunk 5 is new
  assert.equal(h.value(8, 8), 8001 + 899);
  assert.equal(h.value(5 * 16, 0), 0);
  h.clear(9500);
  assert.equal(h.value(5 * 16, 0), 500);
});

test("a dedicated server's spawn rolls read the local difficulty: moon phase, inhabited time and the Hard cap", () => {
  const world = new World("mobrec108-b108");
  for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.gameRules.doMobSpawning = "false";
  const m = s.mobs.mobs, local = () => m.localDifficulty(64, 10, 64);
  s.difficulty = 3; m.difficulty = 3; s.time = 18000; // moon phase 0: factor 1
  assert.equal(local(), localDifficulty(3, 18000, 0, true));
  assert.equal(local(), f(0.25));
  s.time = 4 * 24000 + 100; // phase 4 (new moon): factor 0
  assert.equal(local(), 0);
  s.time = 24000 + 100; // phase 1: 0.75
  assert.equal(local(), f(f(0.75) * f(0.25)));
  assert.equal(m.localDifficulty(64, 300, 64), 0, "above the world's height the block does not exist");
  s.difficulty = 1; m.difficulty = 1; s.time = 18000;
  assert.equal(local(), localDifficulty(1, 18000, 0, true), "Easy halves it");
});

test("the server's tick feeds the watched chunks' inhabited time", () => {
  const world = new World("mobrec108-b108-inhabited");
  for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.gameRules.doMobSpawning = "false";
  const p = s.addPlayer("a", "ax", "00000000-0000-0000-0000-000000000001");
  p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  const m = s.mobs;
  s.ticks = 1000; m.tick();
  s.ticks = 9100; m.tick();
  assert.equal(m.mobs.localDifficulty(64, 10, 64) > localDifficulty(2, s.time, 0, true), true, "inhabited time raised it");
  assert.equal(m.inhabited.value(64, 64), 8100);
});
