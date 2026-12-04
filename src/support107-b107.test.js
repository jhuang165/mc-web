// Batch 107 support107: double plants that lose a half to a cause other than a player break, replayed against the executed 1.7.10 records
// (public/research/double-plant-reference.json, written by tools/verify-double-plants.mjs from the real jar).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World, REDSTONE_BLOCK } from "./world.js";
import { PISTON, STICKY_PISTON, PISTON_HEAD } from "./dispenser-piston.js";
import { fromOriginal } from "./block-registry.js";
import { itemFromOriginal } from "./region-import.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { explosionOutcome } from "./explosion.js";
import { JavaRandom } from "./java-random.js";
import { Fluids } from "./fluids.js";
import { washStacks } from "./fluid-wash.js";
import { PopulationBlocks } from "./population-blocks.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/double-plant-reference.json", import.meta.url), "utf8")).records;
const X = 60, Z = 60, Y0 = 10; // native (10, 64, 8) -> (60, 10, 60)
const DP = fromOriginal(175, 0).id;
const SOIL = fromOriginal(2, 0).id;

function server() {
  const world = new World("b107-support");
  for (let x = 50; x <= 80; x++) for (let z = 55; z <= 75; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return new DedicatedSimulation({}, { world, gameMode: "survival", mobs: false });
}
function plant(s, type) {
  const w = s.world;
  // The probe's floor: native x 0..22, z 0..16, two layers (y63, y64) -> port x 50..72, z 52..68, y9 and y10 (water flows sideways on it, a piston's chain is as long as native).
  for (let x = 50; x <= 72; x++) for (let z = 52; z <= 68; z++) { w.put(x, Y0 - 1, z, 3, 0, false); w.put(x, Y0, z, 3, 0, false); }
  w.put(X, Y0, Z, SOIL, 0, false);
  w.put(X, Y0 + 1, Z, DP, type, false);
  w.put(X, Y0 + 2, Z, DP, 8, false);
}
const column = (w) => [64, 65, 66, 67].map((_, i) => { const y = Y0 + i; const id = w.get(X, y, Z); return id === DP ? `175:${w.getMeta(X, y, Z)}` : id === 0 ? "0:0" : "x"; });
const refCol = (r) => r.column.slice(1).map((c) => (c.startsWith("175:") || c === "0:0" ? c : "x"));
const dropKeys = (s, type) => s.items.items.map((e) => `${e.stack.id}:${e.stack.count}:${e.stack.damage || 0}`).sort();
function expectDrops(r) {
  return r.drops.map((d) => { const [id, n, dmg] = d.split(":").map(Number); const it = itemFromOriginal(id, dmg); return `${it.id}:${n}:${it.damage || 0}`; }).sort();
}
function check(r, s, what) {
  const plantCol = column(s.world).slice(1);
  assert.deepEqual(plantCol, refCol(r), `${what}: ${r.name} type ${r.type} column`);
  assert.deepEqual(dropKeys(s), expectDrops(r), `${what}: ${r.name} type ${r.type} drops`);
}
const named = (re) => ref.filter((r) => re.test(r.name));

test("setBlock air on either half and soil replaced: pair and drops match the executed records (dedicated server)", () => {
  assert.ok(named(/^setBlock|^soil/).length >= 30);
  for (const r of named(/^setBlock|^soil/)) {
    const s = server(); plant(s, r.type);
    const w = s.world;
    if (r.name === "setBlock air top") w.set(X, Y0 + 2, Z, 0, true, 0);
    else if (r.name === "setBlock air bottom") w.set(X, Y0 + 1, Z, 0, true, 0);
    else if (r.name === "soil 0") w.set(X, Y0, Z, 0, true, 0);
    else if (r.name === "soil 1") w.set(X, Y0, Z, 3, true, 0);
    else w.set(X, Y0, Z, fromOriginal(12, 0).id, true, 0);
    for (let i = 0; i < 3; i++) s.tick();
    check(r, s, "server");
  }
});

test("explosions hitting one half or both, in either list order (dedicated server)", () => {
  const rs = named(/^explosion/);
  assert.equal(rs.length, 192);
  for (const r of rs) {
    const [, list, , seed] = r.name.split(" ");
    const s = server(); plant(s, r.type);
    const cells = list.split(",").map((n) => [X, Y0 + (n === "top" ? 2 : 1), Z]);
    const out = explosionOutcome(s.world, cells, 4, new JavaRandom(BigInt(seed)));
    for (const d of out.drops) s.items.items.push({ stack: { id: d.id, count: 1, damage: d.damage || 0 } });
    for (const b of out.broken) s.world.set(b.x, b.y, b.z, 0, true, 0);
    for (let i = 0; i < 3; i++) s.tick();
    check(r, s, "server");
  }
});

test("flowing water into either half or above the top half (dedicated server)", () => {
  const rs = named(/^water/);
  assert.equal(rs.length, 18);
  const WATER = fromOriginal(8, 0).id;
  for (const r of rs) {
    const s = server(); plant(s, r.type);
    const [dx, py] = r.name === "water at 0,67,0" ? [0, 13] : [1, r.name === "water at 1,65,0" ? 11 : 12];
    s.world.set(X + dx, py, Z, WATER, true, 0);
    for (let i = 0; i < 40; i++) s.tick();
    check(r, s, "server");
  }
});

test("a piston pushing into a half or the soil, and a sticky piston pulling with a half in front of its head (dedicated server)", () => {
  const rs = named(/^piston|^sticky/);
  assert.equal(rs.length, 30);
  for (const r of rs) {
    const s = server(); plant(s, r.type);
    const w = s.world;
    if (r.name.startsWith("piston")) {
      const py = r.name === "piston push y65" ? 11 : r.name === "piston push y66" ? 12 : 10;
      if (py === 10) w.put(X + 1, 10, Z, 0, 0, false); // the probe clears the cell east of the soil
      w.put(X - 1, py, Z, PISTON, 5, false); w.put(X - 1, py, Z - 1, REDSTONE_BLOCK, 0, false);
      s.redstone.placed?.(X - 1, py, Z - 1); s.redstone.notifyBlocksOfNeighborChange?.(X - 1, py, Z - 1, 0);
    } else {
      const py = r.name === "sticky retract y65" ? 11 : 12;
      w.put(X - 2, py, Z, STICKY_PISTON, 13, false); w.put(X - 1, py, Z, PISTON_HEAD, 13, false);
      s.redstone.placed?.(X - 2, py, Z); s.redstone.notifyBlocksOfNeighborChange?.(X - 2, py, Z, 0);
    }
    for (let i = 0; i < 40; i++) s.tick();
    check(r, s, "server");
  }
});

// Single player: main.js wires PopulationBlocks on world.onChange, Fluids' own wash hook (washStacks) and, since b107, fluids.writers -> populationBlocks.neighbours.
function solo() {
  const world = new World("b107-solo"), got = [];
  const fluids = new Fluids(world, { seed: 1 });
  const pop = new PopulationBlocks(world, { random: new JavaRandom(1n), drop: (stacks) => got.push(...stacks.map((d) => `${d.id}:${d.count}:${d.damage || 0}`)), apply: () => {} }).watch();
  fluids.wash = (x, y, z, b) => { for (const st of washStacks(world, x, y, z, b)) got.push(`${st.id}:${st.count}:${st.damage || 0}`); };
  fluids.writers.push((x, y, z) => pop.neighbours(x, y, z));
  return { world, fluids, got };
}
function soloCheck(r, t, what) {
  assert.deepEqual(column(t.world).slice(1), refCol(r), `${what}: ${r.name} type ${r.type} column`);
  assert.deepEqual([...t.got].sort(), expectDrops(r), `${what}: ${r.name} type ${r.type} drops`);
}
function soloPlant(type) {
  const t = solo(), w = t.world;
  for (let x = 50; x <= 72; x++) for (let z = 52; z <= 68; z++) { w.put(x, Y0 - 1, z, 3, 0, false); w.put(x, Y0, z, 3, 0, false); for (let y = Y0 + 1; y <= 20; y++) w.put(x, y, z, 0, 0, false); }
  w.put(X, Y0, Z, SOIL, 0, false); w.put(X, Y0 + 1, Z, DP, type, false); w.put(X, Y0 + 2, Z, DP, 8, false);
  return t;
}

test("single player (PopulationBlocks, Fluids wash): setBlock air, soil, explosion lists and water match the executed records", () => {
  const WATER = fromOriginal(8, 0).id;
  for (const r of ref) {
    if (/^piston|^sticky/.test(r.name)) continue;
    const t = soloPlant(r.type), w = t.world;
    if (r.name === "setBlock air top") w.set(X, Y0 + 2, Z, 0, true, 0);
    else if (r.name === "setBlock air bottom") w.set(X, Y0 + 1, Z, 0, true, 0);
    else if (r.name === "soil 0") w.set(X, Y0, Z, 0, true, 0);
    else if (r.name === "soil 1") w.set(X, Y0, Z, 3, true, 0);
    else if (r.name === "soil 12") w.set(X, Y0, Z, fromOriginal(12, 0).id, true, 0);
    else if (r.name.startsWith("explosion")) {
      const [, list, , seed] = r.name.split(" ");
      const cells = list.split(",").map((n) => [X, Y0 + (n === "top" ? 2 : 1), Z]);
      const out = explosionOutcome(w, cells, 4, new JavaRandom(BigInt(seed)));
      for (const d of out.drops) t.got.push(`${d.id}:1:${d.damage || 0}`);
      for (const b of out.broken) w.set(b.x, b.y, b.z, 0, true, 0);
    } else {
      const [dx, py] = r.name === "water at 0,67,0" ? [0, 13] : [1, r.name === "water at 1,65,0" ? 11 : 12];
      w.set(X + dx, py, Z, WATER, true, 0);
      for (let i = 0; i < 40; i++) t.fluids.tick();
    }
    soloCheck(r, t, "single player");
  }
});
