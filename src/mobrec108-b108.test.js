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
  // b109 inhabit109: the view distance is clamped to 3..20 (mq.a(int)) and a square shifts after 8 blocks of movement, so the old radius-2 / jump-to-chunk-5 steps were not native.
  const h = new ServerInhabited(), at = (cx, cz) => [{ id: 1, x: cx * 16 + 8, z: cz * 16 + 8 }];
  h.tick(100, at(0, 0), 3);
  assert.equal(h.value(8, 8), 0);
  h.tick(8000, at(0, 0), 3);
  assert.equal(h.value(8, 8), 0, "no pass yet: 7900 ticks since the watcher arrived are not flushed");
  h.tick(8101, at(0, 0), 3);
  assert.equal(h.value(8, 8), 8001, "now - pass > 8000 adds now - arrival to every watched chunk");
  assert.equal(h.value(16 * 4, 0), 0, "a chunk outside the 7 x 7 window");
  h.tick(9000, at(9, 0), 3); // the player moved: chunk 0 is no longer watched and is flushed, chunk 9 is new
  assert.equal(h.value(8, 8), 8001 + 899);
  assert.equal(h.value(9 * 16, 0), 0);
  h.clear(9500);
  assert.equal(h.value(9 * 16, 0), 500);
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

// ---- a bow skeleton's arrow hits a mob in its path (executed per tick, tools/verify-endermanwolf.mjs EW_SET=b97mr EW_B108=1) ----
import { reference108 as arrowRef, replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";

test("mobrec108 arrows: twelve executed records", () => assert.equal(arrowRef.records.length, 12));
for (const r of arrowRef.records) {
  test(`mobrec108: ${r.name} replays with no divergence`, () => assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null", r.name));
}
const arec = (re) => arrowRef.records.find((r) => re.test(r.name));
const victimHealth = (r) => r.rows.map((row) => row[0][1][3]);
const hitAt = (r) => { const h = victimHealth(r); return h.findIndex((v, t) => t > 0 && v < h[t - 1]); };
const drops = (r) => { const h = victimHealth(r), out = []; h.forEach((v, t) => { if (t && v < h[t - 1]) out.push([t, +(h[t - 1] - v).toFixed(2)]); }); return out; };

test("mobrec108 Flame: a burning arrow sets a mob alight for 5 seconds, 1 damage every 20 ticks (Executed flame-cow-10827, flame-zombie-10806); a pigman is fire immune (flame-pigman-10808)", () => {
  assert.deepEqual(drops(arec(/flame-cow-10827/)), [[58, 3], [79, 1], [99, 1], [119, 1], [139, 1]]);
  assert.deepEqual(drops(arec(/flame-zombie-10806/)).slice(1).map((d) => d[1]), [1, 1, 1, 1]);
  assert.equal(drops(arec(/flame-pigman-10808/)).filter(([, d]) => d === 1).length, 0);
});
test("mobrec108 Punch: the arrow's knockback adds to the hit's own push, away from the shooter (Executed punch-cow-10801 against flame-cow-10827)", () => {
  const first = (r) => r.rows[hitAt(r)][0][1][8][0];
  assert.ok(first(arec(/punch-cow-10801/)) < -1.5, "Punch II: 0.4 + 2 * 0.6");
  assert.ok(Math.abs(first(arec(/flame-cow-10827/)) + 0.4) < 0.01, "no Punch: the plain 0.4 push");
});
test("mobrec108 a mob hit by a mob's arrow takes the shooter as its revenge target, and a zombie, pigman or skeleton keeps its player target (Executed)", () => {
  for (const re of [/punch-cow/, /punch-zombie/, /punch-pigman/, /punch-skeleton/]) {
    const r = arec(re), v = r.rows[hitAt(r)][0][1];
    assert.equal(v[5], 0, `${r.name}: revenge target is the skeleton (index 0)`);
  }
});
test("mobrec108 a burn kill after a mob's arrow gives no credit: the skeleton drops its arrow but no orb and not the bow (Executed flame-skeleton-10810)", () => {
  const r = arec(/flame-skeleton-10810/), spawned = r.rows.flatMap((row) => (row[5] ? row[5][1].filter((x) => x[0] !== "arrow") : []));
  assert.equal(r.rows.at(-1)[0][1][3], 0);
  assert.deepEqual(spawned.map((x) => [x[0], x[1]]), [["item", 262]]);
});

// ---- bow skeletons with a helmet in the sun (EW_B108=1 EW_B108S=sun) ----
import { reference108s as sunRef } from "./enderman-wolf-replay.js";

test("mobrec108 sun: five executed records", () => assert.equal(sunRef.records.length, 5));
for (const r of sunRef.records) {
  test(`mobrec108: ${r.name} replays with no divergence`, () => assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null", r.name));
}
const srec = (re) => sunRef.records.find((r) => re.test(r.name));
const skelHealth = (r, i = 0) => r.rows.map((row) => row[0][i][3]);
const rolls = (r) => r.rows.reduce((n, row) => n + row[0][0][7].filter((d) => d === "i2").length, 0);

test("mobrec108 sun: a skeleton in a leather cap or an iron helmet does not burn, and every sun roll wears the helmet with nextInt(2) on its Random (Executed cap-10901, iron-10903)", () => {
  for (const re of [/cap-10901/, /iron-10903/]) {
    const r = srec(re);
    assert.ok(skelHealth(r).every((h) => h === 20), r.name);
    assert.ok(rolls(r) >= 10, `${r.name}: nextInt(2) draws ${rolls(r)}`);
    assert.equal(r.rows.some((row) => JSON.stringify(row[1]).includes("random.break")), false);
  }
});
test("mobrec108 sun: a worn cap breaks (random.break, 15 draws), the slot clears, and the skeleton burns from the next sun roll (Executed break-10902, break-10905)", () => {
  for (const re of [/break-10902/, /break-10905/]) {
    const r = srec(re), at = r.rows.findIndex((row) => JSON.stringify(row[1]).includes("random.break")), h = skelHealth(r);
    assert.ok(at > 0, r.name);
    assert.ok(h.slice(0, at + 1).every((v) => v === 20), "the breaking tick still protects");
    assert.ok(h.at(-1) < 20, "burning afterwards");
  }
});
test("mobrec108 sun: beside a helmeted skeleton a bare one still burns (Executed two-10904: 20 and 5 health)", () => {
  assert.deepEqual(srec(/two-10904/).rows.at(-1)[0].map((e) => e[3]), [20, 5]);
});
