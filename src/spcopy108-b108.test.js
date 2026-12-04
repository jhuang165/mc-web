// b108 spcopy108: in the away run a mob that reaches the coordinates of the placer (a player in another dimension) hurts him. Bytecode-read: EntityMob.attackEntityAsMob (yg.n) calls
// the target's attackEntityFrom with no world test; executed (VillageFightProbe b108- records, public/research/spcopy108-reach-reference.json): the zombie's hit lands on a player who is not in its
// world's list, his arrow and a creeper's blast never reach him (entity queries read the mob's own world). The per-tick path (`trace.path`) replaces the 1 s samples for his position.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { populationBlockMapperReady } from "./population-world.js";
import { runAway, stateColumns, awayPlan } from "./away-world.js";
import { DimensionLive } from "./dimension-live.js";
import { JavaRandom } from "./java-random.js";

await populationBlockMapperReady;
const STONE = 3;
const floorChunks = (cols) => cols.map(([x, z]) => {
  const blocks = new Uint8Array(65536), meta = new Uint8Array(65536);
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 0; y <= 10; y++) blocks[(lx * 16 + lz) * 256 + y] = STONE;
  return { x, z, blocks, meta };
});
const base = { seed: "away", biome: "javaStreamed", worldType: "flat", worldSpawn: [0, 64, 0], difficulty: 2 };
const mob = (type, x = 10.5, extra = {}) => ({ id: "mob-1", type, x, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, yaw: 0, health: 20, onGround: true, ...extra });
const tnt = () => ({ x: 5.5, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, fuse: 20, placer: "player" });
const vit = (health) => [health, 20, 5, 0, []];
// b109 lead: the away zombie's own Entity.rand is seeded from Math.random (as in spcopy107-b107), so its wander made "the path gives the position on each tick" fail about 1 run in 3; one fixed seed.
const SEED = Number(process.env.SPCOPY108_SEED ?? 108);
const run = async (root, ticks, trace) => {
  const cols = stateColumns(root), was = Math.random, rand = new JavaRandom(SEED);
  Math.random = () => rand.nextDouble();
  try { return await runAway({ ...awayPlan(root, cols, ticks), chunks: floorChunks(cols), records: [], trace }); } finally { Math.random = was; }
};
const at = (x, z, health = 20, extra = {}) => ({ samples: [[0, -1, x, 11, z, vit(health)]], states: [], ...extra });
const world = (entities) => ({ ...base, player: { time: 18000 }, entities, tnt: [tnt()] });

test("spcopy108: a zombie that walks to the placer's coordinates in another dimension hurts him; the damage returns as a playerDelta", async () => {
  const r = await run(world([mob("zombie")]), 50, at(13.5, 5.5));
  assert.ok(r.playerDelta, "the run returns a playerDelta without any command");
  assert.ok(r.playerDelta.health < 0 && r.playerDelta.health % 3 === 0, "3 on Normal per hit (attackTick 20 apart): " + r.playerDelta.health);
});

test("spcopy108: a placer out of reach, a dead one and a Creative one are not hurt", async () => {
  const far = await run(world([mob("zombie")]), 120, at(-12.5, 5.5));
  assert.ok(!far.playerDelta || far.playerDelta.health === 0, "he is 23 blocks away: the zombie is still walking or out of reach");
  const creative = await run(world([mob("zombie")]), 120, { ...at(13.5, 5.5), states: [[0, { state: {}, mode: 1, experience: {} }]] });
  assert.ok(!creative.playerDelta || creative.playerDelta.health === 0, "Creative takes no damage");
});

test("spcopy108: a hit that kills the shadow records his death where he stood", async () => {
  const r = await run(world([mob("zombie")]), 200, at(13.5, 5.5, 3));
  assert.ok(r.playerDeath, "3 health: the first hit kills him");
  assert.equal(r.playerDeath.x, 13.5);
});

test("spcopy108: a creeper next to the placer swells and blasts, and does not hurt him (the blast reads its own world's entities)", async () => {
  const r = await run(world([mob("creeper", 12.5)]), 120, at(13.5, 5.5));
  assert.equal(r.entities.mobs.length, 0, "the creeper swelled and exploded (it is gone)");
  const control = await run(world([mob("creeper", 12.5)]), 120, at(-30.5, 5.5));
  assert.equal(control.entities.mobs.length, 1, "a placer 43 blocks away is no target: it lives");
  assert.ok(!r.playerDelta || r.playerDelta.health === 0, "no damage from the explosion");
});

test("spcopy108: a skeleton's arrow never hits the placer in another dimension", async () => {
  const r = await run(world([mob("skeleton", 12.5, { equipment: [{ id: 261, count: 1, damage: 0 }, null, null, null, null] })]), 160, at(15.5, 5.5));
  assert.ok(r.entities.arrows.length > 0, "the skeleton shot at his coordinates");
  assert.ok(!r.playerDelta || r.playerDelta.health === 0, "the arrow passes through (the player is in another world's entity list)");
});

test("spcopy108: the path gives the position on each tick, the 1 s sample only the first", async () => {
  // the placer stands at x -12.5 until tick 30 (the zombie starts west), then at 7.5 (on the zombie's way west): hit only if the position at tick 31+ is read
  const path = [0, -1, -12.5, 11, 5.5, 31, -1, 7.5, 11, 5.5];
  const samples = at(-12.5, 5.5);
  const coarse = await run(world([mob("zombie")]), 120, samples);
  const fine = await run(world([mob("zombie")]), 120, { ...samples, path });
  assert.ok(!coarse.playerDelta || coarse.playerDelta.health === 0);
  assert.ok(fine.playerDelta && fine.playerDelta.health < 0, "he is at 7.5 from tick 31 on");
});

test("spcopy108: traceAway records one path entry per changed tick, none when he stands still", () => {
  let tick = 0;
  const dims = new DimensionLive({ ticks: () => tick, awayPlayer: () => ({ state: { health: 20 } }) });
  dims.away = { ticks0: 0, tripMs: 0, trace: { samples: [], states: [] }, lastTrace: -20 };
  for (let i = 0; i < 6; i++) { tick = i; dims.traceAway(-1, { x: i < 3 ? 1 : 2, y: 70, z: 0 }); }
  assert.deepEqual(dims.away.trace.path, [0, -1, 1, 70, 0, 3, -1, 2, 70, 0]);
  assert.equal(dims.away.trace.samples.length, 1, "the vitals stay one a second");
});

// Executed (1.7.10 classes, VillageFightProbe b108-* records, tools/verify-spcopy108.mjs). Row: [mob x, z, health, attack target, revenge target, player health, player motion x, y, z,
// player velocityChanged, mob isDead]; the player (1000 health) is not in the mob's world list (`dim off`, dimension -1) in the otherdim records.
const ref = JSON.parse(readFileSync(new URL("../public/research/spcopy108-reach-reference.json", import.meta.url), "utf8")).records;
const rec = (n) => ref.find((x) => x.name === n).rows;
const first = (rows, col, fn) => rows.findIndex((x) => fn(x[col]));
test("spcopy108 reference: a zombie reaches a player in another WorldServer, hurts him and knocks him back", () => {
  for (const [n, tick] of [["b108-zombie-otherdim-3", 55], ["b108-zombie-otherdim-8", 98]]) {
    const rows = rec(n);
    assert.equal(first(rows, 5, (h) => h < 1000), tick, n + ": first damage tick");
    assert.equal(rows[tick][5], 997, "3 on Normal");
    assert.deepEqual([rows[tick][6] > 0.39, Math.abs(rows[tick][7] - 0.4) < 1e-6, rows[tick][9]], [true, true, 1], "knockback 0.4 up, velocityChanged set (not reproducible on the live player: his motion is long gone at the return)");
  }
});
test("spcopy108 reference: a skeleton's arrows and a creeper's blast do not reach him; the same mobs hurt a player in their own world", () => {
  const sk = ref.find((x) => x.name === "b108-skeleton-otherdim");
  assert.ok(sk.shots.length > 0, "it shoots at his coordinates");
  assert.ok(rec("b108-skeleton-otherdim").every((x) => x[5] === 1000 && x[9] === 0), "no arrow hits him");
  assert.ok(first(rec("b108-skeleton-same"), 5, (h) => h < 1000) > 0, "control: the same arrows hit a player in the world");
  const cr = rec("b108-creeper-otherdim");
  assert.ok(first(cr, 10, (d) => d === 1) > 0, "the creeper swells and explodes at his coordinates");
  assert.ok(cr.every((x) => x[5] === 1000 && x[9] === 0), "the blast reads the creeper's own world's entities: no damage, no knockback");
  assert.ok(first(rec("b108-creeper-same"), 5, (h) => h < 1000) > 0, "control: a player in the world takes it");
});
