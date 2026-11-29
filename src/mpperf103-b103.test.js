// Batch 103 mpperf103: lava scan without boxed arguments, one vy store, kept-record box copies; results unchanged.
import test from "node:test";
import assert from "node:assert/strict";
import { fast103, lavaAround103 } from "./mpperf103-fast.js";
import { fast81, lavaIn } from "./mpperf81-fast.js";
import { LAVA, World } from "./world.js";
import { moveEntity, moveEntityWithHeading } from "./entities.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast103.mode; fast103.mode = m; try { return f(); } finally { fast103.mode = old; } };
const lavaWorld = (cells) => ({ get: (x, y, z) => (cells.has(`${x},${y},${z}`) ? LAVA : 0) });

test("lavaAround103 answers like lavaIn on the six edges (cell edges, negative coords, both b81 modes, verify)", () => {
  const cells = new Set(["3,5,-2", "-7,4,9", "0,0,0"]), world = lavaWorld(cells);
  let n = 0, hits = 0;
  for (const m of modes) for (const base of ["on", "off"]) {
    const old = fast81.mode; fast81.mode = base;
    try {
      withMode(m, () => {
        for (let x = -8; x <= 10; x += 0.37) for (const y of [0, 3.6, 4.1, 5]) for (const z of [-2.5, -1.9, 0.2, 9]) for (const [r, h] of [[0.3, 1.8], [0.125, 0.25], [0.45, 0.9]]) {
          const a = lavaAround103(world, x, y, z, r, h);
          assert.equal(a, lavaIn(world, x - r, y, z - r, x + r, y + h, z + r)); n++; if (a) hits++;
        }
      });
    } finally { fast81.mode = old; }
  }
  assert.ok(n > 1000 && hits > 0 && hits < n);
});

const flat = (y, step = false) => { const w = new World("mpperf103-test"); for (let x = -4; x < 8; x++) for (let z = -4; z < 8; z++) for (let yy = 0; yy < y; yy++) w.put(x, yy, z, 1, 0, false); if (step) w.put(1, y, 0, 1, 0, false); return w; };
const mob = (o = {}) => ({ type: "zombie", x: 0.5, y: 10, z: 0.5, vx: 0.07, vy: -0.0784, vz: 0.03, onGround: false, fallDistance: 0, aiMoveSpeed: 0.1, moveStrafing: 0, ...o });

test("moveEntityWithHeading leaves the same vy, vx, vz and position in every mode (air, ground, clientUnloaded)", () => {
  const run = (m) => withMode(m, () => {
    const out = [];
    for (const extra of [{}, { onGround: true, y: 10 }, { clientUnloaded: true }, { vy: 0.42 }, { vy: -3.5, vx: 0.9 }]) {
      const e = mob(extra);
      for (let t = 0; t < 6; t++) moveEntityWithHeading(flat(10), e, 0.6, 1.8, 0.98);
      out.push([e.x, e.y, e.z, e.vx, e.vy, e.vz, e.onGround, e.fallDistance].map((v) => Object.is(v, -0) ? "-0" : String(v)).join("|"));
    }
    return out;
  });
  const off = run("off");
  assert.deepEqual(run("on"), off); assert.deepEqual(run("verify"), off);
});

test("unscratched moveEntity (b81 off) keeps its box in the record and walks the same in every mode, with and without a step retry", () => {
  const run = (m) => withMode(m, () => {
    const old = fast81.mode; fast81.mode = "off";
    try {
      const w = flat(10, true);
      const out = [];
      for (const [dx, dz] of [[0.1, 0], [0.4, 0.05]]) {
        const e = mob({ y: 10, onGround: true, x: 0.2, z: 0.5 });
        for (let t = 0; t < 8; t++) { moveEntity(w, e, 0.6, 1.8, dx, -0.0784, dz); out.push([e.x, e.y, e.z, e.onGround, e.collidedH].join("|")); }
      }
      return out;
    } finally { fast81.mode = old; }
  });
  const off = run("off");
  assert.deepEqual(run("on"), off); assert.deepEqual(run("verify"), off);
});
