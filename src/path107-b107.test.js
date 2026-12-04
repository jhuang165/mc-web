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
  assert.equal(reference.cases.length, 64);
  for (const c of ["uy", "uc", "tz", "akn", "ayg", "yv"]) assert.match(reference.classes[c].sha256, /^[0-9a-f]{64}$/);
});

test("a villager walks a path through a wooden door of every facing, hinge, side and axis like the executed records", () => {
  let swung = 0;
  for (const want of reference.cases) {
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
