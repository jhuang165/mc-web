// Batch 106 mpperf106: movePlayer and pushOutOfBlocks allocate no per-call boxes in the default mode; results are identical in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast106 } from "./mpperf106-fast.js";
import { movePlayer } from "./player-physics.js";
import { pushOutOfBlocks } from "./entities.js";
import { playerFixture, playerInputs, playerSnapshot } from "./player-physics-fixture.js";
import { World } from "./world.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast106.mode; fast106.mode = m; try { return f(); } finally { fast106.mode = old; } };
const plain = (state) => { for (const k of ["position", "previous", "velocity"]) { const { x, y, z } = state[k]; state[k] = { x, y, z }; } return state; };

test("movePlayer gives the same snapshots in off, on and verify for every recorded trace", () => {
  for (const name of ["land", "water", "lava", "ladder", "web", "edge", "ceiling"]) {
    const run = (m) => withMode(m, () => {
      const state = plain(playerFixture(name));
      return playerInputs(name).map((input) => playerSnapshot(state, movePlayer(state, { ...input }, (t) => state.toasts.push(t))));
    });
    const ref = run("off");
    for (const m of ["on", "verify"]) assert.deepEqual(run(m), ref, `${name} ${m}`);
  }
});

test("movePlayer keeps its returned oldPosition and result fresh (callers may keep them)", () => {
  withMode("on", () => {
    const state = plain(playerFixture("land")), inp = playerInputs("land")[0];
    const a = movePlayer(state, { ...inp }), b = movePlayer(state, { ...inp });
    assert.notEqual(a, b);
    assert.notEqual(a.oldPosition, b.oldPosition);
    assert.notDeepEqual(a.oldPosition, b.oldPosition);
  });
});

test("pushOutOfBlocks sets the same push in every mode, corner by corner", () => {
  const world = new World("mpperf106");
  for (let x = 60; x <= 68; x++) for (let z = 60; z <= 68; z++) for (let y = 9; y <= 14; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.put(64, 10, 64, 3, 0, false); world.put(64, 11, 64, 3, 0, false); world.put(65, 10, 66, 3, 0, false); world.put(65, 11, 66, 3, 0, false);
  const results = new Map();
  for (const m of modes) withMode(m, () => {
    const out = [];
    for (let i = 0; i < 400; i++) {
      const e = { x: 63 + (i % 20) * 0.1, y: 10, z: 63 + Math.floor(i / 20) * 0.1, vx: 0.5, vz: -0.5 };
      pushOutOfBlocks(world, e, 0.6);
      out.push(`${e.vx},${e.vz}`);
    }
    results.set(m, out.join(";"));
  });
  assert.ok(new Set(results.get("off").split(";")).size > 1, "some corners were pushed");
  for (const m of modes) assert.equal(results.get(m), results.get("off"));
});

test("the default mode is on", () => { assert.ok(["on", "off", "verify"].includes(fast106.mode)); if (!process.env.MC_MPPERF106) assert.equal(fast106.mode, "on"); });
