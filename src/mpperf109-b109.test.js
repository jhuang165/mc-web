// Batch 109 mpperf109: indexed reads instead of array patterns on hot paths, and the explosion ray step made once per ray; results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast109 } from "./mpperf109-fast.js";
import { waterAcceleration, liquidInBox, entityWaterBox } from "./fluids.js";
import { intercept } from "./projectiles.js";
import { explosionBlocks, explosionOutcome } from "./explosion.js";
import { s27Encode } from "./multiplayer/server-explosion-packet.js";
import { buildPlayersScene, drain, lcg } from "./mpperf77-scene.js";

const withMode = (m, f) => { const old = fast109.mode; fast109.mode = m; try { return f(); } finally { fast109.mode = old; } };
const same = (run) => { const ref = run("off"); for (const m of ["on", "verify"]) assert.equal(run(m), ref, m); return ref; };
const floatRand = (seed) => ({ nextFloat: () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.fround(seed / 0x80000000); }, nextInt: (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; } });

test("default mode is on", () => { assert.equal(fast109.mode, process.env.MC_MPPERF109 || "on"); });

test("waterAcceleration and liquidInBox answer the same in every mode", () => {
  const water = 10, lava = 42; // internal block ids (fluids.js WATER, LAVA)
  const world = { get: (x, y, z) => (y === 5 && (x + z) % 3 === 0 ? water : y === 6 && x === 2 ? lava : 0), getMeta: (x, y, z) => (x + z) & 7, solid: () => false };
  const boxes = [[0.2, 4.5, 0.2, 0.8, 6.3, 0.8], [1.5, 5, 1.5, 3.5, 7, 3.5], [-2.1, 4.9, -2.1, 0.4, 5.2, 0.4], [9, 9, 9, 10, 10, 10]];
  const ref = same((m) => withMode(m, () => JSON.stringify(boxes.map((b) => [waterAcceleration(world, entityWaterBox(b)), waterAcceleration(world, b, false), liquidInBox(world, b, lava), liquidInBox(world, b, water)]))));
  assert.match(ref, /true/); // some box meets a liquid
});

test("intercept gives the same nearest face in every mode", () => {
  const ref = same((m) => withMode(m, () => JSON.stringify([
    intercept([0, 0, 0, 1, 1, 1], [-1, 0.5, 0.5], [2, 0.5, 0.5]), intercept([0, 0, 0, 1, 1, 1], [0.5, 3, 0.5], [0.5, -2, 0.5]), intercept([0, 0, 0, 1, 1, 1], [5, 5, 5], [6, 6, 6]),
  ])));
  assert.match(ref, /"side":/);
});

test("explosionBlocks and explosionOutcome (smoking, flaming, TNT-free) match in every mode", () => {
  const ref = same((m) => withMode(m, () => {
    const world = { cells: new Map(), get(x, y, z) { return this.cells.has(`${x},${y},${z}`) ? this.cells.get(`${x},${y},${z}`) : (y < 60 || (x + z) % 5 === 0 ? 1 : 0); }, getMeta: () => 0, set(x, y, z, id) { this.cells.set(`${x},${y},${z}`, id); } };
    const rand = floatRand(11), list = explosionBlocks(world, 10.5, 64, 10.5, 4, rand, () => 0.5);
    const out = explosionOutcome(world, list, 4, rand, { smoking: true, flaming: true, own: floatRand(5), opaque: (id) => id === 1, neighbours: false });
    return JSON.stringify([list.length, list.treeified, list, out.broken.length, out.fires, out.pitch]);
  }));
  assert.match(ref, /"fires":|\[\[/);
});

test("s27Encode answers the same bytes in every mode, also past one 8192 byte chunk", () => {
  const list = []; for (let i = 0; i < 4000; i++) list.push([i % 50 - 20, (i >> 3) % 30 - 10, (i * 7) % 41 - 20]);
  same((m) => withMode(m, () => s27Encode(3.4, 64.9, -2.2, list)));
});

test("a seeded 4-player scene ticks to the same packets and mob state in off, on and verify", () => {
  const run = (m) => withMode(m, () => {
    const old = Math.random, r = lcg(4242); Math.random = () => r();
    try {
      const s = buildPlayersScene({ players: 4, layout: "spread", mobs: 60, seed: 1 }), out = [];
      for (let t = 0; t < 30; t++) { out.push(JSON.stringify(s.tick())); out.push(JSON.stringify(drain(s))); }
      for (const e of s.mobs.mobs.entities) out.push([e.type, e.x, e.y, e.z, e.health].join("|"));
      return out.join("\n");
    } finally { Math.random = old; }
  });
  same(run);
});
