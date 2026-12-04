// Batch 107 mpperf107: moveWith's per-call allocations (the moveHooks and moveSteps closure contexts, the isOnLadder literal); results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast107 } from "./mpperf107-fast.js";
import { EntityWorld } from "./entities.js";
import { isOnLadder, countsVertical } from "./ladders.js";
import { LADDER } from "./world.js";
import { buildPlayersScene, drain, lcg } from "./mpperf77-scene.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast107.mode; fast107.mode = m; try { return f(); } finally { fast107.mode = old; } };

test("isOnLadder and countsVertical answer the same for ladder, vine and other ids in every mode", () => {
  for (const m of modes) withMode(m, () => {
    for (const id of [0, 1, LADDER, 72, 106, 65, 300]) {
      const world = { get: () => id };
      const want = id === LADDER || id === 72;
      assert.equal(isOnLadder(world, 1.5, 2.5, 3.5), want, `${m} ${id}`);
      assert.equal(countsVertical(world, 1.5, 2.5, 3.5), want, `${m} ${id}`);
    }
  });
});

const hostOf = () => {
  const old = Math.random, r = lcg(777); Math.random = () => r();
  try { const s = buildPlayersScene({ players: 1, layout: "spread", mobs: 0, seed: 1 }), host = s.mobs.mobs, p = s.players.values().next().value.position; return { host, p }; } finally { Math.random = old; }
};

test("moveHooks returns the mob's one record hooks object with the armor of the call, and moveHooksRef the same", () => {
  const { host, p } = hostOf(), e = host.create("zombie", p.x + 2, p.y, p.z + 2);
  host.entities.push(e);
  for (const m of modes) withMode(m, () => {
    const t = { width: 0.6, height: 1.8 };
    const h = host.moveHooks(e, t);
    assert.equal(h.living, true);
    assert.equal(h.armor, e.equipment);
    assert.equal(h, host.moveHooks(e, t), m);
    assert.equal(h, host.moveHooksRef(e, t), m);
  });
});

test("moveWith leaves the same mob state after 50 calls in off, on and verify, and moveSteps agrees", () => {
  const pos = (m) => withMode(m, () => {
    const { host, p } = hostOf(), e = host.create("cow", p.x + 2, p.y, p.z + 2);
    host.entities.push(e);
    const t = { width: 0.9, height: 1.4 };
    for (let k = 0; k < 50; k++) host.moveWith(e, t, 0.2);
    return `${e.x}|${e.y}|${e.z}|${e.vx}|${e.vy}|${e.vz}|${e.stepDistance}|${e.nextStep}`;
  });
  const ref = pos("off");
  for (const m of ["on", "verify"]) assert.equal(pos(m), ref);
});

test("a seeded 4-player scene ticks to the same packets and mob state in off, on and verify", () => {
  const run = (m) => withMode(m, () => {
    const old = Math.random, r = lcg(12345); Math.random = () => r();
    try {
      const s = buildPlayersScene({ players: 4, layout: "spread", mobs: 60, seed: 1 }), out = [];
      for (let t = 0; t < 30; t++) { out.push(JSON.stringify(s.tick())); out.push(JSON.stringify(drain(s))); }
      for (const e of s.mobs.mobs.entities) out.push(`${e.type}|${e.x}|${e.y}|${e.z}|${e.vx}|${e.vy}|${e.vz}|${e.health}|${e.stepDistance}`);
      return out.join("\n");
    } finally { Math.random = old; }
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref);
});

test("default mode is on", () => { assert.equal(process.env.MC_MPPERF107 ?? "on", fast107.mode); });
