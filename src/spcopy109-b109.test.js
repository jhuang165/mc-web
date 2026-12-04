// b109 spcopy109: a mob's hit on the shadow player in the away run returns what the native hit also does besides the health: the armor wear, a burning zombie's fire, a wither skeleton's
// Wither, a cave spider's Poison. Executed: public/research/spcopy109-hit-reference.json (tools/probes/MobHit109Probe.java on the 1.7.10 jar, yg.n through yq.n, yl.n, xy.n).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { populationBlockMapperReady } from "./population-world.js";
import { runAway, stateColumns, awayPlan } from "./away-world.js";
import { applyPlayerDelta } from "./away-commands.js";
import { Survival } from "./survival.js";
import { JavaRandom } from "./java-random.js";
import { zombieFireOnHit } from "./difficulty.js";
import { caveSpiderPoisonTicks } from "./spider.js";
import { witherHitEffect } from "./wither-skeleton.js";

await populationBlockMapperReady;
const reference = JSON.parse(readFileSync(new URL("../public/research/spcopy109-hit-reference.json", import.meta.url)));
const STONE = 3, IRON = [408, 409, 410, 411];
const floorChunks = (cols) => cols.map(([x, z]) => {
  const blocks = new Uint8Array(65536), meta = new Uint8Array(65536);
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 0; y <= 10; y++) blocks[(lx * 16 + lz) * 256 + y] = STONE;
  return { x, z, blocks, meta };
});
const base = { seed: "away", biome: "javaStreamed", worldType: "flat", worldSpawn: [0, 64, 0], difficulty: 2 };
const mob = (type, x = 10.5, extra = {}) => ({ id: "mob-1", type, x, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, yaw: 0, health: 20, onGround: true, ...extra });
const vit = (health) => [health, 20, 5, 0, []];
const run = (root, ticks, trace) => {
  const cols = stateColumns(root);
  return runAway({ ...awayPlan(root, cols, ticks), chunks: floorChunks(cols), records: [], trace });
};
const ironState = () => { const s = new Survival({}, "survival"); IRON.forEach((id, i) => s.inventory.setStack(36 + i, { id, count: 1, damage: 0 })); return s.serialize(); };
const at = (x, z, state = null, health = 20) => ({ samples: [[0, -1, x, 11, z, vit(health)]], states: state ? [[0, { state, mode: 0, experience: {} }]] : [], });
const world = (entities, difficulty = 2, player = {}) => ({ ...base, difficulty, player: { time: 18000, ...player }, entities, tnt: [{ x: 5.5, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, fuse: 20, placer: "player" }] });
const seeded = async (seed, fn) => { const real = Math.random, r = new JavaRandom(seed); Math.random = () => r.nextDouble(); try { return await fn(); } finally { Math.random = real; } };
const armorDamage = (s) => IRON.map((_, i) => s.inventory.getStack(36 + i)?.damage ?? null);

test("spcopy109 reference: the port's fire, Wither and Poison rules answer the executed records", () => {
  const rec = (kind, d, burning) => reference.records.filter((r) => r.kind === kind && r.difficulty === d && r.burning === burning && r.armor === -1);
  for (const d of [1, 2, 3]) for (const r of rec("zombie", d, true)) {
    // the record's mob Random is Java Random(seed * 2654435761 + 11); the port's JavaRandom takes the same seed
    assert.equal(zombieFireOnHit(new JavaRandom(Number(BigInt.asIntN(64, BigInt(r.seed) * 2654435761n + 11n))), d, true), r.fire, `zombie d${d} seed ${r.seed}`);
  }
  assert.ok(rec("zombie", 3, false).every((r) => r.fire === 0) && rec("pigman", 3, true).every((r) => r.fire === 0), "an unburning zombie and a (fire-immune) pigman never set fire");
  for (const d of [1, 2, 3]) {
    const r = reference.records.find((x) => x.kind === "cave_spider" && x.difficulty === d && x.armor === -1), ticks = caveSpiderPoisonTicks(d);
    assert.deepEqual(r.effects, ticks ? [[19, ticks, 0]] : [], "cave spider poison, difficulty " + d);
    const w = reference.records.find((x) => x.kind === "wither" && x.difficulty === d && x.armor === -1);
    assert.deepEqual(w.effects, [[20, witherHitEffect().duration, 0]]);
  }
  assert.ok(reference.records.filter((r) => r.armor === 1 && r.hit).every((r) => r.wear.every((w) => w === 1)), "each armor piece loses 1 durability per small hit");
});

test("spcopy109: a zombie's hit on the shadow wears his armor; the return wears the live pieces", async () => {
  const r = await seeded(109, () => run(world([mob("zombie")], 2, { state: ironState() }), 50, at(13.5, 5.5, ironState())));
  const d = r.playerDelta;
  assert.ok(d.health < 0, "hit");
  const wear = (d.wear ?? []).reduce((n, w) => n + w.amount, 0);
  assert.ok(wear >= 4, "four pieces worn at least once: " + JSON.stringify(d.wear));
  const live = new Survival(ironState(), "survival");
  applyPlayerDelta(live, d);
  assert.ok(armorDamage(live).every((x) => x >= 1), "every live piece lost durability: " + armorDamage(live));
  // Port armor value: iron 15 of 25 -> the hit of 3 on Normal is reduced to 1.2 (reference), health 20 - 1.2 per hit
  const hits = Math.round(-d.health / 1.2);
  assert.ok(hits >= 1 && Math.abs(-d.health - hits * 1.2) < 1e-4, "armored hits are 1.2 each: " + d.health);
  assert.equal(wear, hits * 4, "one point per piece per hit (reference)");
});

test("spcopy109: no armor, no wear entry; the delta stays as before", async () => {
  const r = await seeded(109, () => run(world([mob("zombie")]), 50, at(13.5, 5.5)));
  assert.ok(r.playerDelta.health < 0 && !r.playerDelta.wear);
  assert.ok(!r.playerDelta.fire);
});

test("spcopy109: a burning zombie's hit on Hard sets the placer alight (fire ticks returned and applied)", async () => {
  const r = await seeded(109, () => run(world([mob("zombie", 10.5, { fire: 4000 })], 3), 40, at(13.5, 5.5, null, 20)));
  assert.ok(r.playerDelta.fire > 0 && r.playerDelta.fire <= 120, "fire ticks left at the end: " + r.playerDelta.fire);
  const live = new Survival({}, "survival");
  applyPlayerDelta(live, r.playerDelta);
  assert.equal(live.fire, r.playerDelta.fire);
  const cool = await seeded(109, () => run(world([mob("zombie")], 3), 100, at(13.5, 5.5)));
  assert.ok(cool.playerDelta?.health < 0 && !cool.playerDelta.fire, "an unburning zombie sets no fire");
});

test("spcopy109: a wither skeleton's hit returns Wither", async () => {
  const wither = await run(world([mob("wither_skeleton", 10.5, { equipment: [null, null, null, null, null] })], 2), 160, at(13.5, 5.5));
  assert.ok((wither.playerDelta?.add ?? []).some((e) => e.id === 20), "wither returned: " + JSON.stringify(wither.playerDelta));
});

// Item 2: the legacy EntityCreature mobs (spider, cave spider, pigman) follow and hit a placer in another dimension through the placer view. Executed (b109-* records of
// public/research/spcopy109-legacy-reference.json, VillageFightProbe on the 1.7.10 jar): hit at 8 blocks, no approach at 20 or 60, a dead placer is no target.
const legacy = JSON.parse(readFileSync(new URL("../public/research/spcopy109-legacy-reference.json", import.meta.url)));
const lrows = (name) => legacy.records.find((r) => r.name === name).rows; // [x, z, health, entityToAttack, revenge, player health, ...]
test("spcopy109 reference: spider, cave spider and pigman hit a player in another dimension at 8 blocks, not at 20 or 60; a dead one is no target", () => {
  for (const kind of ["S", "T", "P"]) {
    assert.ok(lrows(`b109-${kind}-otherdim-8`).some((r) => r[5] < 1000), kind + " hurts him at 8 blocks");
    for (const d of [20, 60]) assert.ok(lrows(`b109-${kind}-otherdim-${d}`).every((r) => r[5] === 1000), kind + " at " + d + " does not reach him");
    assert.ok(lrows(`b109-${kind}-dead-otherdim-8`).every((r) => r[3] === -1), kind + ": no entityToAttack survives a dead player");
  }
});
// The mob stands 7 blocks from the TNT (a small share of the blast); the blast makes the placer its target (b107); the placer is 5 blocks from it, 12 from the TNT.
const legacyRun = (type, placerX, ticks = 200, state = null, extra = {}) =>
  seeded(109, () => run(world([mob(type, 12.5, extra)], 2), ticks, at(placerX, 5.5, state)));
for (const [type, label] of [["spider", "spider"], ["cave_spider", "cave spider"], ["pigman", "pigman"]]) {
  test(`spcopy109: a ${label} hurt by the TNT of a placer in another dimension walks to him and hits him`, async () => {
    const r = await legacyRun(type, 17.5);
    const m = r.entities.mobs.find((x) => x.id === "mob-1");
    assert.ok(m && m.health > 0, "it survives the blast");
    assert.ok(r.playerDelta && r.playerDelta.health < 0, "it hit the placer: " + JSON.stringify(r.playerDelta));
  });
  test(`spcopy109: a ${label} does not hit a placer beyond reach, a dead one or a Creative one`, async () => {
    const far = await legacyRun(type, 45.5);
    assert.ok(!far.playerDelta || far.playerDelta.health === 0, "45 blocks away");
    const dead = await seeded(109, () => run(world([mob(type, 12.5)], 2), 200, { samples: [[0, -1, 17.5, 11, 5.5, vit(20)], [10, -1, 17.5, 11, 5.5, vit(0)]], states: [] }));
    assert.ok(dead.playerDelta?.health === undefined || dead.playerDelta.health >= -3, "a placer already dead takes at most the hit before his death");
    const creative = await seeded(109, () => run(world([mob(type, 12.5)], 2), 200, { ...at(17.5, 5.5), states: [[0, { state: {}, mode: 1, experience: {} }]] }));
    assert.ok(!creative.playerDelta || creative.playerDelta.health === 0, "Creative takes no damage");
  });
}
test("spcopy109: a cave spider's hit returns Poison (Hard) and a pigman's armored hit wears the pieces", async () => {
  const cave = await seeded(109, () => run(world([mob("cave_spider", 12.5)], 3), 200, at(17.5, 5.5)));
  const poison = (cave.playerDelta?.add ?? []).find((e) => e.id === 19);
  assert.ok(poison && poison.amplifier === 0, "poison returned: " + JSON.stringify(cave.playerDelta));
  const pig = await legacyRun("pigman", 17.5, 200, ironState());
  assert.ok((pig.playerDelta?.wear ?? []).length >= 4, "the pigman's hits wear the iron pieces: " + JSON.stringify(pig.playerDelta));
});
