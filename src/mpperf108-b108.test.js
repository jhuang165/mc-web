// Batch 108 mpperf108: the AI size answer, mobStepEvents' stepDistance and the explosion list allocate less; results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast108, sizeObject108 } from "./mpperf108-fast.js";
import { explosionBlocks } from "./explosion.js";
import { mobStepEvents } from "./mob-steps.js";
import { buildPlayersScene, drain, lcg } from "./mpperf77-scene.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast108.mode; fast108.mode = m; try { return f(); } finally { fast108.mode = old; } };

test("explosionBlocks returns the same list (order, length, treeified) in every mode", () => {
  const run = (m) => withMode(m, () => {
    let seed = 7; const rand = { nextFloat: () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.fround(seed / 0x80000000); } };
    const world = { get: (x, y, z) => (y < 60 || (x + z) % 5 === 0 ? 1 : 0) };
    const l = explosionBlocks(world, 10.5, 64, 10.5, 4, rand, () => 0.5);
    assert.equal(l.length, new Set(l.map(p => p.join())).size);
    return JSON.stringify([l.length, l.treeified, l]);
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref, m);
});

test("sizeObject108 holds width and height times scale, is frozen, and one object serves a repeated (type, scale)", () => {
  const base = { width: 0.6, height: 1.95 };
  for (const scale of [1, 0.5, 2.25, 0.3333333333333333]) {
    const o = sizeObject108(base, scale);
    assert.ok(Object.is(o.width, base.width * scale) && Object.is(o.height, base.height * scale));
    assert.ok(Object.isFrozen(o));
    assert.equal(o, sizeObject108(base, scale));
  }
  assert.deepEqual(sizeObject108(base, -0), { width: -0, height: -0 });
});

test("mobStepEvents advances stepDistance and nextStep identically in every mode", () => {
  const run = (m) => withMode(m, () => {
    const world = { get: (x, y, z) => (y < 10 ? 1 : 0) }, e = { type: "cow", x: 0.5, y: 10, z: 0.5 }, out = [];
    for (let k = 0; k < 40; k++) {
      const from = { x: e.x, y: e.y, z: e.z }; e.x += 0.37; e.z += 0.11;
      try { out.push(JSON.stringify(mobStepEvents(world, e, from, { random: () => 0.5, nextInt: () => 1 }))); } catch (err) { out.push("throw " + err.message); }
      out.push(`${e.stepDistance}|${e.nextStep}`);
    }
    return out.join("\n");
  });
  const ref = run("off");
  assert.match(ref, /\n[0-9.]+\|\d+/);
  for (const m of ["on", "verify"]) assert.equal(run(m), ref, m);
});

test("a seeded 4-player scene ticks to the same packets and mob state in off, on and verify", () => {
  const run = (m) => withMode(m, () => {
    const old = Math.random, r = lcg(4242); Math.random = () => r();
    try {
      const s = buildPlayersScene({ players: 4, layout: "spread", mobs: 60, seed: 1 }), out = [];
      for (let t = 0; t < 30; t++) { out.push(JSON.stringify(s.tick())); out.push(JSON.stringify(drain(s))); }
      for (const e of s.mobs.mobs.entities) out.push([e.type, e.x, e.y, e.z, e.stepDistance, e.nextStep, e.health].join("|"));
      return out.join("\n");
    } finally { Math.random = old; }
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref, m);
});

test("default mode is on", () => { assert.equal(process.env.MC_MPPERF108 ?? "on", fast108.mode); });
