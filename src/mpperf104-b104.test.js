// Batch 104 mpperf104: shared empty provider lists for collisionBoxes and an entity's own box moved in place; results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast104, EMPTY104 } from "./mpperf104-fast.js";
import { fast81 } from "./mpperf81-fast.js";
import { World } from "./world.js";
import { moveEntity, setWorldEntityBoxes } from "./entities.js";
import { registerBoatWorld, worldBoatBoxes } from "./entity-collision.js";
import { movingBoxes, movingBoxesRO, setWorldMovingBoxes } from "./moving-boxes.js";
import { RedstoneWorld, pistonTile } from "./redstone.js";
import { installPistons } from "./piston-live.js";
import { lcg } from "./mpperf77-scene.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast104.mode; fast104.mode = m; try { return f(); } finally { fast104.mode = old; } };
const flat = () => { const w = new World("mpperf104-test"); for (let x = -6; x < 10; x++) for (let z = -6; z < 10; z++) w.put(x, 9, z, 1, 0, false); return w; };
const fmt = (e) => [e.x, e.y, e.z, e.onGround, e.collidedH].map((v) => (Object.is(v, -0) ? "-0" : String(v))).join("|");

test("worldBoatBoxes and movingBoxesRO answer the shared frozen empty list when nothing is there (off: fresh arrays), and movingBoxes stays mutable", () => {
  const w = flat();
  registerBoatWorld(w, { carts: [] });
  setWorldMovingBoxes(w, () => [], () => EMPTY104);
  withMode("on", () => {
    assert.equal(worldBoatBoxes([0, 0, 0, 1, 1, 1], {}, w), EMPTY104);
    assert.equal(movingBoxesRO([0, 0, 0, 1, 1, 1], w), EMPTY104);
    const m = movingBoxes([0, 0, 0, 1, 1, 1], w); m.push([1]); assert.equal(m.length, 1);
  });
  withMode("off", () => {
    const a = worldBoatBoxes([0, 0, 0, 1, 1, 1], {}, w);
    assert.notEqual(a, EMPTY104); assert.equal(a.length, 0); a.push(1);
    assert.notEqual(movingBoxesRO([0, 0, 0, 1, 1, 1], w), EMPTY104);
  });
});

test("a mob walking into a boat and a moving piston box ends in the same place in every mode (b81 on and off)", () => {
  const run = (m, b81) => withMode(m, () => {
    const old = fast81.mode; fast81.mode = b81;
    try {
      const w = flat(), boat = { dead: false, bb: [1, 10, -1, 2.5, 10.6, 1] };
      registerBoatWorld(w, { carts: [boat] }); setWorldEntityBoxes(worldBoatBoxes);
      setWorldMovingBoxes(w, () => [[3, 10, -1, 4, 11, 1]], () => [[3, 10, -1, 4, 11, 1]]);
      const e = { x: 0.2, y: 10, z: 0, vx: 0, vy: 0, vz: 0, onGround: true, collidedH: false, fallDistance: 0 }, out = [];
      for (let t = 0; t < 12; t++) { moveEntity(w, e, 0.6, 1.8, 0.3, -0.0784, 0.01); out.push(fmt(e)); }
      return out;
    } finally { fast81.mode = old; setWorldEntityBoxes(null); }
  });
  for (const b81 of ["on", "off"]) { const ref = run("off", b81); assert.deepEqual(run("on", b81), ref); assert.deepEqual(run("verify", b81), ref); }
});

test("piston collisionBoxesRO equals collisionBoxes (verify too), and is the shared empty list with no moving tile in range", () => {
  const r = lcg(1041), w = new RedstoneWorld({ seed: 1 }), p = installPistons({ redstone: w });
  for (let i = 0; i < 30; i++) {
    const t = pistonTile([1, 4, 44, 85][i % 4], 0, i % 6, i % 2 === 0, false);
    Object.assign(t, { x: Math.floor(r() * 12), y: Math.floor(r() * 6), z: Math.floor(r() * 12), progress: r(), lastProgress: r(), world: true });
    w.loadedTiles.push(t);
  }
  let hit = 0, empty = 0;
  for (let n = 0; n < 1500; n++) {
    const x = r() * 20 - 4, y = r() * 8, z = r() * 20 - 4, b = [x, y, z, x + r() * 2, y + r() * 2, z + r() * 2];
    const ref = withMode("off", () => p.collisionBoxes(b));
    for (const m of modes) assert.deepEqual(withMode(m, () => p.collisionBoxesRO(b)), ref);
    if (ref.length) hit++; else { empty++; assert.equal(withMode("on", () => p.collisionBoxesRO(b)), EMPTY104); }
  }
  assert.ok(hit > 20 && empty > 20, `${hit} ${empty}`);
});

test("moveEntity keeps an entity's own box array and writes the moved numbers in it (off replaces the array); same numbers in every mode and b81 mode", () => {
  const run = (m, b81) => withMode(m, () => {
    const old = fast81.mode; fast81.mode = b81;
    try {
      const w = flat(), e = { x: 0.5, y: 10, z: 0.5, vx: 0, vy: 0, vz: 0, onGround: true, collidedH: false, fallDistance: 0, bb: [0.25, 10, 0.25, 0.75, 10.5, 0.75] };
      const first = e.bb, out = [];
      for (let t = 0; t < 8; t++) { moveEntity(w, e, 0.5, 0.5, 0.11, -0.0784, -0.05, 0); out.push(fmt(e) + "|" + e.bb.join(",")); }
      return { out, same: e.bb === first };
    } finally { fast81.mode = old; }
  });
  for (const b81 of ["on", "off"]) {
    const ref = run("off", b81);
    assert.equal(ref.same, false);
    for (const m of ["on", "verify"]) { const got = run(m, b81); assert.deepEqual(got.out, ref.out); assert.equal(got.same, true); }
  }
});
