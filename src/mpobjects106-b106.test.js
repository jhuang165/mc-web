// b106 mpobjects106: (1) the S13 of a hanging entity is flushed in the tick it is removed when it stands before the player in loadedEntityList, a tick later otherwise.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { FRAME_ITEM } from "./hanging.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function world() {
  const w = new World("b106-hang");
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

test("hanging S13: a frame placed before a player joined flushes in the removal tick for him, a tick later for the one it was placed after", () => {
  const sim = new DedicatedSimulation({}, { world: world(), mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  const a = join(sim, "a", "Alex", 1);
  a.survival.inventory.main.fill(null); a.survival.add(FRAME_ITEM, 1);
  assert.ok(sim.vehicles.hanging.useHeld(a, { block: [61, 11, 60], adjacent: [61, 11, 61] }));
  const b = join(sim, "b", "Bob", 2); // appended after the frame
  const e = sim.vehicles.hanging.h.entities[0], k = "h" + e.id;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a, b]).every((m) => m?.hset?.length === 1), true);
  sim.vehicles.hanging.h.attack(e, { player: true, creative: true });
  const [ma, mb] = sendAll(sim, [a, b]);
  assert.equal(ma?.hdel, undefined, "Alex is listed before the frame: flushed by his next update");
  assert.deepEqual(mb.hdel, [k], "Bob is listed after the frame: flushed at his slot in the removal tick");
  const [na, nb] = sendAll(sim, [a, b]);
  assert.deepEqual(na.hdel, [k]);
  assert.equal(nb?.hdel, undefined);
});

test("hanging S13: a frame the world held before any player (stamped at the join) is flushed in the removal tick", () => {
  const w = world(), sim = new DedicatedSimulation({}, { world: w, mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  assert.ok(sim.vehicles.hanging.h.use("frame", w, 61, 11, 60, 3).used);
  const a = join(sim, "a", "Alex", 1);
  const e = sim.vehicles.hanging.h.entities[0], k = "h" + e.id;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a])[0]?.hset?.length, 1);
  sim.vehicles.hanging.h.attack(e, { player: true, creative: true });
  assert.deepEqual(sendAll(sim, [a])[0].hdel, [k]);
});
