// b107 path107: a villager walks through a wooden door, replayed against the executed Path107Probe records
// (tools/probes/Path107Probe.java, public/research/path107-door-reference.json): 64 cases, every door facing x hinge x approach
// side x wall axis x closed/open. Per tick position and door metadata, and the number of door swings (aux 1003).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EntityWorld, setEntityRandom } from "./entities.js";
import { JavaRandom } from "./lighting.js";
import { Survival } from "./survival.js";
import { solidBlock, WOODEN_DOOR } from "./world.js";

const reference = JSON.parse(readFileSync(new URL("../public/research/path107-door-reference.json", import.meta.url)));
const doorCases = reference.cases.filter((c) => c.case === "door107"), blockCases = reference.cases.filter((c) => c.case === "block107");
const far = { x: 64, y: 0, z: 400 };

function cellWorld() {
  const cells = new Map();
  return {
    numericSeed: 1,
    get: (x, y, z) => cells.get(`${x},${y},${z}`)?.[0] ?? (y < 0 ? 1 : 0),
    getMeta: (x, y, z) => cells.get(`${x},${y},${z}`)?.[1] ?? 0,
    put(x, y, z, b, m = 0) { cells.set(`${x},${y},${z}`, [b, m]); return true; },
    solid(x, y, z) { return solidBlock(this.get(x, y, z), this.getMeta(x, y, z)); },
    surface: () => 0,
    spawn: () => ({ x: 64.5, y: 0, z: 64.5 }),
  };
}

test("the probe covers 64 door cases and every class hash is recorded", () => {
  assert.equal(doorCases.length, 64);
  assert.equal(blockCases.length, 56);
  for (const c of ["uy", "uc", "tz", "akn", "ayg", "yv"]) assert.match(reference.classes[c].sha256, /^[0-9a-f]{64}$/);
});

test("a villager walks a path through a wooden door of every facing, hinge, side and axis like the executed records", () => {
  let swung = 0;
  for (const want of doorCases) {
    const world = cellWorld(), [dx, dz] = want.door, label = `axis ${want.axis} facing ${want.facing} hinge ${want.hinge} dir ${want.dir} open ${want.open}`;
    for (let t = 56; t <= 72; t++) for (let y = 0; y <= 3; y++) world.put(want.axis === 0 ? 66 : t, y, want.axis === 0 ? t : 66, 1, 0);
    world.put(dx, 0, dz, WOODEN_DOOR, want.facing | (want.open ? 4 : 0));
    world.put(dx, 1, dz, WOODEN_DOOR, 8 | want.hinge);
    const ew = new EntityWorld(world, [], () => 0.5), e = ew.create("villager", want.start[0], 0, want.start[1]);
    e.yaw = 0;
    e.profession = 1;
    ew.entities.push(e);
    setEntityRandom(e, new JavaRandom(4));
    const p = new Survival({}), brain = ew.ai.brain(e), swings = [];
    want.ticks.forEach((row, i) => {
      if (i === want.lead) assert.equal(brain.navigator.tryMoveToXYZ(want.goal[0], 0, want.goal[1], 0.6), want.pathFound, label);
      ew.tick(far, p, 0);
      swings.push(...ew.drain().filter((x) => x.doorUpdate));
      assert.equal(world.getMeta(dx, 0, dz), want.doorMeta[i], `${label} tick ${i} door metadata`);
      for (const [k, v] of [["x", row[0]], ["y", row[1]], ["z", row[2]]]) assert.ok(Math.abs(e[k] - v) < 1e-9, `${label} tick ${i} ${k} ${e[k]} ${v}`);
    });
    assert.equal(world.getMeta(dx, 1, dz), want.upperMeta, label);
    assert.equal(swings.length, want.aux.length, `${label} door swings`);
    swung += swings.length;
  }
  assert.ok(swung > 80);
});

// ---- pressure plates under walking and resting entities ----
const { World } = await import("./world.js");
const { createRedstoneRuntime } = await import("./redstone-runtime.js");
const O = [30, 30, 30];

function plateWorld(plateId) {
  const world = new World("path107-plate", "meadow");
  for (let x = -1; x <= 3; x++) for (let y = -1; y <= 3; y++) for (let z = -1; z <= 3; z++) world.put(O[0] + x, O[1] + y, O[2] + z, 0, 0, false);
  const arrows = { list: [] }, mobs = { entities: [], size: () => [0.6, 1.8] }, items = [];
  const rt = createRedstoneRuntime({ world, game: { player: () => null, mobs: () => mobs, items: () => items, arrows: () => arrows.list, orbs: () => [], primed: () => [] } });
  rt.redstone.setBlock(O[0], O[1] - 1, O[2], 1, 0, 3);
  rt.redstone.setBlock(O[0], O[1], O[2], plateId, 0, 3);
  const meta = () => rt.redstone.getBlockMetadata(O[0], O[1], O[2]);
  return { rt, arrows, mobs, items, meta, run: (n) => { for (let i = 0; i < n; i++) rt.tick(); } };
}
const at = { x: O[0] + 0.5, y: O[1], z: O[2] + 0.5 };

test("a zombie or pig on a stone or wooden plate presses it, an item only the wooden one, and it releases after they leave", () => {
  for (const [plate, zombie, item] of [[70, true, false], [72, true, true]]) {
    const g = plateWorld(plate);
    g.run(5);
    assert.equal(g.meta(), 0);
    g.mobs.entities.push({ type: "zombie", health: 20, ...at });
    g.run(2);
    assert.equal(g.meta() > 0, zombie, `plate ${plate} zombie`);
    g.mobs.entities.length = 0;
    g.run(30);
    assert.equal(g.meta(), 0, `plate ${plate} released`);
    g.items.push({ ...at });
    g.run(2);
    assert.equal(g.meta() > 0, item, `plate ${plate} item`);
  }
});

test("a stuck arrow or an ender crystal never presses an idle plate (no Entity.func_145775_I call), a flying arrow and a bat on a weighted plate do", () => {
  const stuck = plateWorld(72);
  stuck.arrows.list.push({ ...at, y: O[1], dead: false, inGround: true });
  stuck.run(30);
  assert.equal(stuck.meta(), 0, "a stuck arrow does not press an idle wooden plate");
  const crystal = plateWorld(72);
  crystal.mobs.entities.push({ type: "ender_crystal", health: 5, ...at });
  crystal.run(30);
  assert.equal(crystal.meta(), 0, "an ender crystal does not");
  const flying = plateWorld(72);
  flying.arrows.list.push({ ...at, dead: false, inGround: false });
  flying.run(2);
  assert.equal(flying.meta(), 1, "a flying arrow does");
  flying.arrows.list[0].inGround = true;
  flying.run(60);
  assert.equal(flying.meta(), 1, "and a pressed plate stays pressed while the arrow sits in it (updateTick counts every entity)");
  const bat = plateWorld(147), batStone = plateWorld(70);
  for (const g of [bat, batStone]) g.mobs.entities.push({ type: "bat", health: 6, ...at });
  bat.run(2);
  batStone.run(2);
  assert.equal(bat.meta(), 1, "the weighted plate counts the bat");
  assert.equal(batStone.meta(), 0, "a stone plate ignores it");
});

// ---- the move helper over rails and trapdoors (Executed: block107 cases of the same probe) ----
const { fromOriginal } = await import("./block-registry.js");
test("a villager walks over rails, a closed or open trapdoor and a top-half trapdoor like the executed records", () => {
  for (const want of blockCases) {
    const world = cellWorld(), m = fromOriginal(want.id, want.meta), label = `block ${want.id}:${want.meta} dir ${want.dir} wide ${want.wide}`;
    assert.ok(m, label);
    for (let z = want.wide ? 60 : 64; z <= (want.wide ? 68 : 64); z++) world.put(66, 0, z, m.id, m.meta);
    const ew = new EntityWorld(world, [], () => 0.5), e = ew.create("villager", want.start, 0, 64.5);
    e.yaw = 0;
    e.profession = 1;
    ew.entities.push(e);
    setEntityRandom(e, new JavaRandom(4));
    const p = new Survival({}), brain = ew.ai.brain(e);
    want.ticks.forEach((row, i) => {
      if (i === want.lead) assert.equal(brain.navigator.tryMoveToXYZ(want.goal, 0, 64.5, 0.6), want.pathFound, label);
      ew.tick(far, p, 0);
      for (const [k, v] of [["x", row[0]], ["y", row[1]], ["z", row[2]]]) assert.ok(Math.abs(e[k] - v) < 1e-9, `${label} tick ${i} ${k} ${e[k]} ${v}`);
    });
  }
});
