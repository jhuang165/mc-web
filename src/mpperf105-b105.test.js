// Batch 105 mpperf105: indexed loops in place of array iterators on the server's per-tick paths, and a hoisted ladder-neighbour list; results unchanged in every mode.
import test from "node:test";
import assert from "node:assert/strict";
import { fast105, LADDER_SIDES105 } from "./mpperf105-fast.js";
import { EntityWorld } from "./entities.js";
import { ItemEntities } from "./item-entities.js";
import { buildPlayersScene, drain } from "./mpperf77-scene.js";
import { lcg } from "./mpperf77-scene.js";

const modes = ["off", "on", "verify"];
const withMode = (m, f) => { const old = fast105.mode; fast105.mode = m; try { return f(); } finally { fast105.mode = old; } };

test("runExtraTurns runs each due turn once, in order, and also a turn that a run adds (same in every mode)", () => {
  const run = (m) => withMode(m, () => {
    const log = [], turns = [];
    const mk = (name, stamp, add) => ({ stamp, done: false, run() { log.push(name); if (add) turns.push(add); } });
    turns.push(mk("a", 5), mk("b", 1, mk("late", 2)), mk("c", 9));
    const host = { extraTurns: turns, orderSeqs: new Map([["e", 3]]) };
    EntityWorld.prototype.runExtraTurns.call(host, "e");
    EntityWorld.prototype.runExtraTurns.call(host, null);
    return log.join(",");
  });
  const ref = run("off");
  assert.equal(ref, "b,late,a,c");
  for (const m of modes) assert.equal(run(m), ref);
});

test("ItemEntities.tick visits every item once, including one added by a tick (same in every mode)", () => {
  for (const m of modes) withMode(m, () => {
    const it = new ItemEntities(), seen = [];
    it.items = [{ id: 1 }, { id: 2 }, { id: 3 }];
    it.tickOne = (w, e) => { seen.push(e.id); if (e.id === 1) it.items.push({ id: 4 }); };
    it.reap = () => {};
    it.tick({});
    assert.deepEqual(seen, [1, 2, 3, 4], m);
  });
});

test("the hoisted ladder neighbour list holds the b104 literal's pairs in order and is frozen", () => {
  assert.deepEqual(LADDER_SIDES105, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
  assert.ok(Object.isFrozen(LADDER_SIDES105));
});

test("a seeded 4-player scene ticks to the same packets and mob state in off, on and verify", () => {
  const run = (m) => withMode(m, () => {
    const old = Math.random, r = lcg(12345); Math.random = () => r();
    try {
      const s = buildPlayersScene({ players: 4, layout: "spread", mobs: 60, seed: 1 }), out = [];
      for (let t = 0; t < 30; t++) { out.push(JSON.stringify(s.tick())); out.push(JSON.stringify(drain(s))); }
      for (const e of s.mobs.mobs.entities) out.push(`${e.type}|${e.x}|${e.y}|${e.z}|${e.health}`);
      return out.join("\n");
    } finally { Math.random = old; }
  });
  const ref = run("off");
  for (const m of ["on", "verify"]) assert.equal(run(m), ref);
});
