// Batch 109 fire109: the dedicated server's hardcore Hard override reaches fire (MinecraftServer.a(rd), bytecode-read: a world whose WorldInfo is hardcore gets ahb.r = HARD).
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { ServerRules } from "./multiplayer/server-properties.js";
import { worldHost } from "./servercommands-b59.js";

function sim(rules, options = {}) {
  const world = new World("b109fire");
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return new DedicatedSimulation({}, { world, rules: new ServerRules(rules), ...options });
}

test("a hardcore server is Hard from construction, before any tick, and its fire reads Hard", () => {
  const s = sim({ hardcore: true }, { difficulty: 0 });
  assert.equal(s.difficulty, 3);
  assert.equal(s.fire.L.difficulty, 3);
});

test("/difficulty on a hardcore server keeps Hard at once (no tick needed); a normal server follows the command", () => {
  const h = sim({ hardcore: true });
  worldHost(h).setDifficulty(0);
  assert.equal(h.difficulty, 3);
  assert.equal(h.fire.L.difficulty, 3, "fire reads it in the same tick a command block ran /difficulty peaceful");
  const n = sim({});
  worldHost(n).setDifficulty(0);
  assert.equal(n.difficulty, 0);
  assert.equal(n.fire.L.difficulty, 0);
});
