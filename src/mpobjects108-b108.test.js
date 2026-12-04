// b108 mpobjects108: (1) hanging entities leave with a non-resident column and return as new entities.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function world() {
  const w = new World("b108-hang");
  for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 30; y++) w.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  for (let x = 60; x <= 66; x++) for (let y = 10; y <= 14; y++) w.put(x, y, 60, 1, 0, false);
  w.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return w;
}
function join(sim, id, name, n) {
  const p = sim.addPlayer(id, name, key(n)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  return p;
}
const sendAll = (sim, ps) => { for (const p of ps) p.vehPackets = null; sim.vehicles.tick(); return ps.map((p) => p.vehPackets); };

test("hanging: a frame in a column that is no longer resident leaves the world with an S13 and returns as a new entity", () => {
  const w = world(), sim = new DedicatedSimulation({}, { world: w, mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  let resident = true; w.tickResident = () => resident;
  const hang = sim.vehicles.hanging;
  assert.ok(hang.h.use("frame", w, 61, 11, 60, 3).used);
  const a = join(sim, "a", "Alex", 1);
  const e = hang.h.entities[0], old = "h" + e.id;
  e.ticks = 50;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a])[0]?.hset?.length, 1);
  resident = false;
  const gone = sendAll(sim, [a])[0];
  assert.deepEqual(gone.hdel, [old], "the S13 goes out in the unload tick");
  assert.equal(hang.h.entities.length, 0);
  assert.equal(hang.save().length, 1, "saved with the column");
  assert.deepEqual(hang.targets(), []);
  assert.equal(sendAll(sim, [a])[0], null);
  resident = true;
  const back = sendAll(sim, [a])[0];
  const n = hang.h.entities[0];
  assert.ok(n && n !== e && n.id !== e.id, "a new entity with a new id");
  assert.ok(n.ticks <= 1 && e.ticks > 40, "tickCounter1 is not saved: the new entity counts from its first update");
  assert.equal(back?.hset?.[0]?.id, n.id);
});
