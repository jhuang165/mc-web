// b109 path109: a zombie walks towards an untouched villager past fences, gates, cobblestone walls, over soul sand and at a ladder (public/research/path109-walk-reference.json,
// tools/probes/Path109Probe.java on the unchanged 1.7.10 classes), and a zombie breaks a door (path109-door-reference.json): replayed through the port.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JavaRandom } from "./lighting.js";
import { EntityWorld, setEntityRandom } from "./entities.js";
import { fromOriginal } from "./block-registry.js";
import { solidBlock, WOODEN_DOOR } from "./world.js";
import { VillageCollection } from "./village.js";
import { Doors, doorFacing } from "./doors-panes.js";

const walkRef = JSON.parse(readFileSync(new URL("../public/research/path109-walk-reference.json", import.meta.url)));
const key = (x, y, z) => `${x},${y},${z}`;
const STONE = fromOriginal(1, 0).id;

function runWalk(r) {
  const cells = new Map();
  for (const [k, id, meta] of r.cells) {
    const c = fromOriginal(id, meta);
    cells.set(k, [c.id, c.meta]);
  }
  const w = {
    numericSeed: 1,
    height: 256,
    get: (x, y, z) => cells.get(key(x, y, z))?.[0] ?? (y < 0 ? STONE : 0),
    getMeta: (x, y, z) => cells.get(key(x, y, z))?.[1] ?? 0,
    solid: (x, y, z) => solidBlock(w.get(x, y, z), w.getMeta(x, y, z)),
    surface: () => 1,
    spawn: () => ({ x: 5.5, y: 0, z: 5.5 }),
    put: (x, y, z, b, meta = 0) => { if (b) cells.set(key(x, y, z), [b, meta]); else cells.delete(key(x, y, z)); return true; },
    set: (x, y, z, b, track = true, meta = 0) => w.put(x, y, z, b, meta),
    onChange: null,
  };
  const ew = new EntityWorld(w, [{ id: "mob-1", type: "zombie", x: r.start[0], y: r.start[1], z: r.start[2], health: 20 }]);
  ew.difficulty = 2;
  ew.worldRandom = new JavaRandom(1);
  ew.isDaytime = () => false;
  const z = ew.entities[0];
  setEntityRandom(z, new JavaRandom(r.seed));
  for (const k of ["rotationYaw", "yaw", "renderYawOffset", "rotationYawHead", "prevRotationYaw"]) if (k in z) z[k] = 0;
  const player = { x: 88.5, y: 0, z: 50.5, health: 20, alive: true };
  const survival = { health: 20, creative: false, time: 18000 };
  const brain = ew.ai.brain(z);
  brain.canSee = () => true;
  const target = { isPlayer: false, alive: true, e: { type: "villager" }, x: r.goal[0], y: r.goal[1], z: r.goal[2], width: 0.6, height: 1.8, eyeHeight: 1.62, survival: null };
  brain.ai.attackMob = () => {};
  const out = [], paths = [];
  let last = "[]";
  for (let t = 0; t < r.ticks.length; t++) {
    ew.ai.beginTick(player, survival, 0);
    brain.attackTarget = target;
    ew.tick(player, survival, 0);
    ew.drain();
    const p = brain.navigator.getPath();
    const pts = p ? p.points.map((q) => [q.x, q.y, q.z]) : [];
    if (JSON.stringify(pts) !== last) { paths.push([t, pts]); last = JSON.stringify(pts); }
    out.push([z.x, z.y, z.z, !!z.onGround, !!z.collidedH, p ? p.length : -1, p ? p.index : -1]);
  }
  return { out, paths };
}

const rows = walkRef.records;
test("the walk reference has 36 records", () => assert.equal(rows.length, 36));

test("a zombie walks past fences, gates, walls, soul sand and a ladder like the executed records", () => {
  const bad = [];
  for (const r of rows) {
    const got = runWalk(r), end = r.contact < 0 ? r.ticks.length : r.contact;
    for (let t = 0; t < end; t++) {
      const want = r.ticks[t], g = got.out[t];
      const dx = [0, 1, 2].map((i) => Math.abs(g[i] - want[i])), bad1 = dx.some((d) => d > 1e-9) || g[3] !== want[3] || g[4] !== want[4];
      if (bad1) { bad.push(`${r.name} seed ${r.seed} tick ${t}: port ${g.slice(0, 5).map((v) => (typeof v === "number" ? +v.toFixed(4) : v))} native ${want.slice(0, 5).map((v) => (typeof v === "number" ? +v.toFixed(4) : v))}`); break; }
    }
    const nativePaths = r.paths.filter(([t]) => t < end).map(([t, p]) => JSON.stringify([t, p]));
    const portPaths = got.paths.filter(([t]) => t < end).map(([t, p]) => JSON.stringify([t, p]));
    if (nativePaths.join() !== portPaths.join()) bad.push(`${r.name} seed ${r.seed}: paths differ (port ${portPaths.length} native ${nativePaths.length})`);
  }
  assert.deepEqual(bad, []);
});

// ---- the door: EntityAIBreakDoor over the real setBlockToAir path ----
const doorRef = JSON.parse(readFileSync(new URL("../public/research/path109-door-reference.json", import.meta.url)));
const dkey = (x, y, z) => `${x},${y},${z}`;
function doorWorld(variant) {
  const cells = new Map();
  for (let z = -60; z <= 160; z++) for (let y = 0; y <= 2; y++) cells.set(dkey(60, y, z), [STONE, 0]);
  cells.set(dkey(60, 0, 50), [WOODEN_DOOR, variant === 1 ? 1 : 0]);
  cells.set(dkey(60, 1, 50), [WOODEN_DOOR, 8]);
  const w = {
    numericSeed: 1, height: 256,
    solid: (x, y, z) => y < 0 || (cells.has(dkey(x, y, z)) && solidBlock(...cells.get(dkey(x, y, z)))),
    get: (x, y, z) => (y < 0 ? STONE : cells.get(dkey(x, y, z))?.[0] ?? 0),
    getMeta: (x, y, z) => cells.get(dkey(x, y, z))?.[1] ?? 0,
    surface: () => 1, spawn: () => ({ x: 5.5, y: 0, z: 5.5 }),
    put: (x, y, z, b, meta = 0) => { if (b) cells.set(dkey(x, y, z), [b, meta]); else cells.delete(dkey(x, y, z)); return true; },
    set(x, y, z, b, track = true, meta = 0) { const old = w.get(x, y, z); w.put(x, y, z, b, meta); if (old !== b) w.onChange?.(x, y, z, old, b); return true; },
    onChange: null,
  };
  return { w, cells };
}
function runDoor(r) {
  const { w, cells } = doorWorld(r.variant), drops = [];
  const host = {
    rand: new JavaRandom(2), isWoodenDoor: (x, y, z) => cells.get(dkey(x, y, z))?.[0] === WOODEN_DOOR, doorFacing: (x, y, z) => doorFacing(w, x, y, z),
    canSeeSky: (x, y, z) => !(x >= 61 && x <= 75 && z >= 40 && z <= 60), hasSolidTop: (x, y) => y < 0, isNormalCube: (x, y) => y < 0, countEntities: () => 0, spawnGolem() {},
  };
  const vc = new VillageCollection(host);
  for (let t = 0; t < 5; t++) { if (t % 60 === 0) vc.addVillagerPosition(62, 0, 50); vc.tick(); }
  const ew = new EntityWorld(w, [{ id: "mob-1", type: "zombie", x: r.start[0], y: 0, z: r.start[1], health: 20, canBreakDoors: true }]);
  ew.difficulty = r.difficulty;
  ew.worldRandom = new JavaRandom(1);
  ew.villageCollection = vc;
  ew.isDaytime = () => false;
  new Doors(w, { drop: (stacks, x, y, z) => drops.push({ stacks, x, y, z }) }).watch();
  const z = ew.entities[0];
  setEntityRandom(z, new JavaRandom(r.seed));
  for (const k of ["rotationYaw", "yaw", "renderYawOffset", "rotationYawHead", "prevRotationYaw"]) if (k in z) z[k] = 0;
  const player = { x: 88.5, y: 0, z: 50.5, health: 20, alive: true }, survival = { health: 20, creative: false, time: 18000 };
  const brain = ew.ai.brain(z);
  brain.canSee = () => true;
  const target = { isPlayer: false, alive: true, e: { type: "villager" }, x: 88.5, y: 0, z: 50.5, width: 0.6, height: 1.8, eyeHeight: 1.62, survival: null };
  brain.ai.attackMob = () => {};
  const out = [];
  for (let t = 0; t < r.ticks.length; t++) {
    ew.ai.beginTick(player, survival, 0);
    brain.attackTarget = target;
    ew.tick(player, survival, 0);
    const cracks = [], aux = [];
    for (const e of ew.drain()) {
      if (e.crack) cracks.push(e.crack.stage);
      if (e.sound === "mob.zombie.wood") aux.push(1010);
      if (e.sound === "mob.zombie.woodbreak") aux.push(1012);
      if (e.blockBreak) aux.push(2001);
    }
    const task = brain.breakDoor && brain.tasks.running.some((x) => x.action === brain.breakDoor) ? brain.breakDoor : null;
    out.push({ pos: [z.x, z.y, z.z], collidedH: !!z.collidedH, lower: cells.get(dkey(60, 0, 50))?.[0] ?? -1, upper: cells.get(dkey(60, 1, 50))?.[0] ?? -1, counter: task ? task.counter : -1,
      g: task ? task.entityPos.x : 0, h: task ? task.entityPos.z : 0, stopped: task ? task.stopped : false, cracks, aux, drops: drops.splice(0) });
  }
  return out;
}
test("a zombie breaks a door like the executed records: counter, crack stages, aux events, door cells, the dropped door item", () => {
  assert.equal(doorRef.records.length, 6);
  const bad = [];
  let broke = 0, dropped = 0;
  for (const r of doorRef.records) {
    const got = runDoor(r);
    for (let t = 0; t < r.ticks.length; t++) {
      const [x, y, zz, ch, lower, , upper, counter, g, h, stopped, cracks, aux, items] = r.ticks[t], p = got[t], at = `difficulty ${r.difficulty} variant ${r.variant} tick ${t}`;
      if (x > 87.5) break; // contact with the unticked villager target ends the comparison, as in zombie-door-walk.test.js
      const cell = (id) => (id === 64 ? WOODEN_DOOR : id);
      const same = [x, y, zz].every((v, i) => Math.abs(p.pos[i] - v) < 1e-9) && p.collidedH === ch && p.lower === cell(lower) && p.upper === cell(upper) && p.counter === counter
        && JSON.stringify(p.cracks) === JSON.stringify(cracks.map((c) => Number(c.split("|")[2]))) && JSON.stringify(p.aux) === JSON.stringify(aux.map((a) => Number(a.split("|")[0]))) && p.stopped === stopped
        && p.drops.length === (items.length ? 1 : 0) && (items.length === 0 || (p.drops[0].stacks.length === 1 && p.drops[0].stacks[0].count === items[0][1]));
      if (!same) { bad.push(`${at}: port ${JSON.stringify({ ...p, drops: p.drops.length })} native ${JSON.stringify(r.ticks[t].slice(3))}`); break; }
      // uc.c(): (double)((float)b + 0.5f) - posX narrowed to float: g and h are floats
      if (counter > 0 && (p.g !== Math.fround(g) || p.h !== Math.fround(h))) { bad.push(`${at}: entityPos g ${p.g} h ${p.h} native float ${Math.fround(g)} ${Math.fround(h)}`); break; }
      if (aux.some((a) => a.startsWith("1012"))) broke++;
      if (items.length) dropped++;
    }
  }
  assert.deepEqual(bad, []);
  assert.equal(broke, 2);
  assert.equal(dropped, 2);
});
