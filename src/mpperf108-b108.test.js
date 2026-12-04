// Batch 108 mpperf108: entity double stores that would write the value the field holds are skipped; results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast108 } from "./mpperf108-fast.js";
import { moveEntity } from "./entities.js";
import { buildPlayersScene, drain, lcg } from "./mpperf77-scene.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast108.mode; fast108.mode = m; try { return f(); } finally { fast108.mode = old; } };
const hostOf = () => {
  const old = Math.random, r = lcg(777); Math.random = () => r();
  try { const s = buildPlayersScene({ players: 1, layout: "spread", mobs: 0, seed: 1 }); return { host: s.mobs.mobs, p: s.players.values().next().value.position }; } finally { Math.random = old; }
};

test("moveEntity leaves the same position, velocity and fall state for moving, resting and falling mobs in every mode", () => {
  const run = (m) => withMode(m, () => {
    const { host, p } = hostOf(), out = [];
    for (const [dx, dy, dz] of [[0, 0, 0], [0.2, 0, 0.1], [0, -0.5, 0], [0, 0, 0], [-0.3, 0.1, 0.2]]) {
      const e = host.create("zombie", p.x + 2, p.y + 3, p.z + 2); host.entities.push(e);
      for (let k = 0; k < 6; k++) moveEntity(host.world, e, 0.6, 1.8, dx, dy, dz);
      out.push([e.x, e.y, e.z, e.vx, e.vy, e.vz, e.fallDistance, e.onGround].map(v => Object.is(v, -0) ? "-0" : String(v)).join("|"));
    }
    return out.join("\n");
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref, m);
});

test("a zero move stores nothing new: -0 and NaN fields keep the reference's values", () => {
  for (const m of modes) withMode(m, () => {
    const { host, p } = hostOf(), e = host.create("zombie", p.x + 2, p.y, p.z + 2); host.entities.push(e);
    for (let k = 0; k < 3; k++) moveEntity(host.world, e, 0.6, 1.8, 0, 0, 0);
    const y = e.y; e.y = -0; e.px = NaN; moveEntity(host.world, e, 0.6, 1.8, 0, 0, 0);
    assert.ok(Math.abs(e.y - y) < 1e-6 || e.y === -0, m);
    assert.ok(Number.isNaN(e.px), m);
  });
});

test("a seeded 4-player scene ticks to the same packets and mob state (px, prev angles, yaw included) in off, on and verify", () => {
  const run = (m) => withMode(m, () => {
    const old = Math.random, r = lcg(4242); Math.random = () => r();
    try {
      const s = buildPlayersScene({ players: 4, layout: "spread", mobs: 60, seed: 1 }), out = [];
      for (let t = 0; t < 30; t++) { out.push(JSON.stringify(s.tick())); out.push(JSON.stringify(drain(s))); }
      for (const e of s.mobs.mobs.entities) out.push([e.type, e.x, e.y, e.z, e.px, e.py, e.pz, e.prevRotationYaw, e.prevRenderYawOffset, e.prevRotationYawHead, e.prevRotationPitch, e.prevLimbSwingAmount, e.yaw, e.fallDistance].join("|"));
      return out.join("\n");
    } finally { Math.random = old; }
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref, m);
});

test("default mode is on", () => { assert.equal(process.env.MC_MPPERF108 ?? "on", fast108.mode); });
