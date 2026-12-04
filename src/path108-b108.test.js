// b108 path108: the tick a pressure plate or tripwire powers (public/research/path108-plate-reference.json, tools/probes/PlateTiming108Probe.java on the unchanged 1.7.10
// classes), replayed through the port in the live tick's order: scheduled ticks, redstone endTick (deferTiles), the entity walk, tickTiles.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { JavaRandom } from "./lighting.js";
import { EntityWorld, setEntityRandom } from "./entities.js";
import { VillageCollection } from "./village.js";
import { Doors, doorFacing } from "./doors-panes.js";
import { WOODEN_DOOR } from "./world.js";
import { walkWorld } from "./zombie-door-walk.test.js";
import { createRedstoneRuntime } from "./redstone-runtime.js";

const reference = JSON.parse(readFileSync(new URL("../public/research/path108-plate-reference.json", import.meta.url)));
const PLATE_ID = { wooden: 72, stone: 70, gold: 147, iron: 148 };
const SIZES = { zombie: [0.6, 1.8], bat: [0.5, 0.9] };

function build(sc) {
  const world = new World("path108-plate", "meadow");
  for (let x = -1; x <= 12; x++) for (let y = -1; y <= 5; y++) for (let z = -1; z <= 9; z++) world.put(x, y, z, 0, 0, false);
  const arrows = [], mobs = { entities: [], size: (e) => SIZES[e.type] }, items = [], carts = { carts: [] };
  const state = { player: null };
  const rt = createRedstoneRuntime({ world, game: { player: () => state.player, mobs: () => mobs, items: () => items, arrows: () => arrows, orbs: () => [], primed: () => [], minecarts: () => carts } });
  const r = rt.redstone;
  for (let x = 0; x <= 10; x++) for (let z = 0; z <= 8; z++) r.setBlock(x, 0, z, 1, 0, 3);
  let watch;
  if (sc.block === "tripwire") {
    r.setBlock(0, 1, 3, 1, 0, 3); r.setBlock(7, 1, 3, 1, 0, 3);
    r.setBlock(1, 1, 3, 131, 3, 3); r.behaviours[131].onPostBlockPlaced(r, 1, 1, 3, 3); // ItemBlock.placeBlockAt: setBlock then onPostBlockPlaced(meta), as the probe did
    for (let x = 2; x <= 5; x++) r.setBlock(x, 1, 3, 132, 0, 3);
    r.setBlock(6, 1, 3, 131, 1, 3); r.behaviours[131].onPostBlockPlaced(r, 6, 1, 3, 1);
    watch = [[1, 1, 3], [3, 1, 3], [6, 1, 3]];
  } else {
    r.setBlock(3, 1, 3, PLATE_ID[sc.block], 0, 3);
    watch = [[3, 1, 3]];
    if (sc.entity === "twoMobs") { r.setBlock(3, 1, 5, PLATE_ID[sc.block], 0, 3); watch.push([3, 1, 5]); }
  }
  return { rt, r, mobs, items, arrows, carts, state, watch };
}
// One entity of the record, placed at its position after the tick's own step (i = tick index).
function place(g, sc, k, i, fresh) {
  const [x, y, z] = sc.pos[i][k], kind = sc.entity === "twoMobs" ? "mob" : sc.entity.startsWith("arrow") ? "arrow" : sc.entity;
  if (fresh) {
    const e = { x, y, z };
    g.objects ??= [];
    g.objects[k] = e;
    if (kind === "mob") g.mobs.entities.push(Object.assign(e, { type: "zombie", health: 20 }));
    else if (kind === "bat") g.mobs.entities.push(Object.assign(e, { type: "bat", health: 6 }));
    else if (kind === "player") g.state.player = { position: e, width: 0.6, height: 1.8, alive: true };
    else if (kind === "item") g.items.push(e);
    else if (kind === "arrow") g.arrows.push(Object.assign(e, { dead: false, inGround: false }));
    else if (kind === "minecart") g.carts.carts.push(Object.assign(e, { dead: false, bb: [0, 0, 0, 0, 0, 0] }));
  }
  const e = g.objects[k];
  e.x = x; e.y = y; e.z = z;
  if (kind === "item") e.y = y - 0.125; // EntityItem: yOffset 0.125, the port's y is the box bottom
  if (kind === "minecart") e.bb = [x - 0.49, y - 0.35, z - 0.49, x + 0.49, y + 0.35, z + 0.49];
  if (kind === "arrow") {
    const next = sc.pos[Math.min(i + 1, sc.pos.length - 1)][k], prev = sc.pos[Math.max(i - 1, 0)][k];
    e.groundAtStart = i > 0 && prev[0] === x && prev[1] === y && prev[2] === z; // the update started in the ground (zc.h returns before I())
    e.inGround = next[0] === x && next[1] === y && next[2] === z && !(i === 0 && false) || e.groundAtStart;
  }
}
export function replay(sc) {
  const g = build(sc), metas = [];
  for (let i = 0; i < sc.meta.length; i++) {
    g.rt.tickBegin();
    g.r.tickUpdates();
    g.rt.tickEnd(true); // endTick: block events, the scans; the tile loop waits
    for (let k = 0; k < sc.pos[i].length; k++) place(g, sc, k, i, i === 0);
    g.rt.tickTiles(); // after the entity walk
    metas.push(g.watch.map(([x, y, z]) => g.r.getBlockMetadata(x, y, z)));
  }
  return metas;
}

const PLATES = reference.scenarios.filter((s) => s.block !== "tripwire");
test("plate scenarios: the plate's metadata after each tick matches the executed record", () => {
  const bad = [];
  for (const sc of PLATES) {
    const got = replay(sc);
    for (let i = 0; i < got.length; i++) if (got[i].join() !== sc.meta[i].join()) { bad.push(`${sc.entity}/${sc.block} tick ${i + 1}: port ${got[i]} native ${sc.meta[i]}`); break; }
  }
  assert.deepEqual(bad, []);
});

test("tripwire scenarios: hook, string and hook metadata after each tick match the executed record", () => {
  const bad = [];
  for (const sc of reference.scenarios.filter((s) => s.block === "tripwire")) {
    const got = replay(sc);
    for (let i = 0; i < got.length; i++) if (got[i].join() !== sc.meta[i].join()) { bad.push(`${sc.entity} tick ${i + 1}: port ${got[i]} native ${sc.meta[i]}`); break; }
  }
  assert.deepEqual(bad, []);
});

test("a plate pressed in the walk powers at the end of that tick, before the tile entities, not a tick later", () => {
  const g = build({ block: "wooden", entity: "mob" });
  g.mobs.entities.push({ type: "zombie", health: 20, x: 3.5, y: 1, z: 3.5 });
  g.rt.tickBegin(); g.r.tickUpdates(); g.rt.tickEnd(true);
  assert.equal(g.r.getBlockMetadata(3, 1, 3), 0, "the scan waits for the walk");
  g.rt.tickTiles();
  assert.equal(g.r.getBlockMetadata(3, 1, 3), 1, "pressed in the tick's own tile phase, after the entities");
  // The un-deferred tick() keeps its single scan.
  const h = build({ block: "wooden", entity: "mob" });
  h.mobs.entities.push({ type: "zombie", health: 20, x: 3.5, y: 1, z: 3.5 });
  h.rt.tick();
  assert.equal(h.r.getBlockMetadata(3, 1, 3), 1);
});

// ---- item 2: EntityAIBreakDoor crack stages and the door item (hard gate, per tick) ----

function breakRun(difficulty, ticks) {
  const key = (x, y, z) => `${x},${y},${z}`;
  const { w, cells } = walkWorld(0);
  const host = {
    rand: new JavaRandom(2),
    isWoodenDoor: (x, y, z) => cells.get(key(x, y, z))?.[0] === WOODEN_DOOR,
    doorFacing: (x, y, z) => doorFacing(w, x, y, z),
    canSeeSky: (x, y, z) => !(x >= 61 && x <= 75 && z >= 40 && z <= 60),
    hasSolidTop: (x, y) => y < 0, isNormalCube: (x, y) => y < 0, countEntities: () => 0, spawnGolem() {},
  };
  const village = new VillageCollection(host);
  for (let t = 0; t < 5; t++) { if (t % 60 === 0) village.addVillagerPosition(62, 0, 50); village.tick(); }
  const ew = new EntityWorld(w, [{ id: "mob-1", type: "zombie", x: 58.5, y: 0, z: 50.5, health: 20, canBreakDoors: true, persistent: true }]);
  ew.difficulty = difficulty;
  ew.worldRandom = new JavaRandom(1);
  ew.villageCollection = village;
  ew.isDaytime = () => false;
  const drops = [];
  new Doors(w, { drop: (stacks, x, y, z) => drops.push([stacks.length, x, y, z]) }).watch();
  const z = ew.entities[0];
  setEntityRandom(z, new JavaRandom(5));
  const brain = ew.ai.brain(z);
  brain.canSee = () => true;
  const target = { isPlayer: false, alive: true, e: { type: "villager" }, x: 88.5, y: 0, z: 50.5, width: 0.6, height: 1.8, eyeHeight: 1.62, survival: null };
  brain.ai.attackMob = () => {};
  const player = { x: 88.5, y: 0, z: 50.5, health: 20, alive: true }, survival = { health: 20, creative: false, time: 18000 };
  const cracks = [], broke = [];
  for (let t = 1; t <= ticks; t++) {
    ew.ai.beginTick(player, survival, 0);
    brain.attackTarget = target;
    ew.tick(player, survival, 0);
    for (const e of ew.drain()) {
      if (e.crack) cracks.push([t, e.crack.stage, e.crack.x, e.crack.y, e.crack.z]);
      if (e.blockBreak) broke.push([t, e.blockBreak.block, e.blockBreak.y]);
    }
  }
  return { cracks, broke, drops, upper: cells.get(key(60, 1, 50))?.[0] ?? 0, lower: cells.get(key(60, 0, 50))?.[0] ?? 0 };
}

test("zombie door break: Hard removes the upper half at counter 240, the lower half drops one door item, cracks run 0..9 then clear", () => {
  const r = breakRun(3, 400);
  assert.equal(r.broke.length, 1);
  assert.deepEqual([r.broke[0][1], r.broke[0][2]], [WOODEN_DOOR, 1]);
  assert.deepEqual([r.upper, r.lower], [0, 0]);
  assert.deepEqual(r.drops, [[1, 60, 0, 50]]);
  const stages = r.cracks.map((c) => c[1]);
  assert.deepEqual(stages.slice(0, 10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(r.cracks.every((c) => c[2] === 60 && c[3] === 1 && c[4] === 50));
  assert.equal(stages.at(-1), -1, "the overlay clears when the task ends");
});

test("zombie door break: Normal never breaks the door, no item drops, but the cracks still advance", () => {
  const r = breakRun(2, 400);
  assert.deepEqual([r.broke, r.drops, r.upper, r.lower], [[], [], WOODEN_DOOR, WOODEN_DOOR]);
  assert.ok(r.cracks.length >= 10);
});
