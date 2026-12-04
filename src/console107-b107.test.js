// Batch 107 console107: the respawner's spawn counts land on the tick of the chunk's S26 (mw.h bulk, then EntityTracker.func_85172_a), not on the respawn tick.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { respawnSpawnRows } from "./multiplayer/server-respawn-spawns.js";
import { startRespawnStream, stepRespawnStream } from "./multiplayer/server-respawn-chunks.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b107-console");
  for (let x = 0; x <= 200; x++) for (let z = 0; z <= 200; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const near = s.mobs.mobs.create("zombie", 14.5, 10, 64.5), far = s.mobs.mobs.create("zombie", 10.5 + 16 * 5, 10, 64.5 + 16 * 2);
  s.mobs.mobs.entities.push(near, far);
  const orb = { i: 77, x: 12.5, y: 10.25, z: 64.5, v: 3, c: 0, vx: 0, vy: 0, vz: 0 };
  for (let i = 0; i < 4; i++) { s.tick(); input(); s.objectTracker.messageFor(p.id, { type: "tick", xp: [orb] }, 0, { type: "tick", xp: [orb], n: i }); }
  return { s, p, near, far };
}
const spawns = (r) => r.mobs.filter((x) => x.type === "spawn").length;

test("each step of the respawn stream counts the spawns of the chunks it sent", () => {
  const { s, p } = fixture();
  assert.ok(spawns(respawnSpawnRows(s, p.id)) === 2, "both zombies are in range, so the whole-world rows hold two");
  const stream = startRespawnStream(s, p);
  assert.ok(stream, "chunk views are on");
  const per = [];
  for (let n = 0; n < 200; n++) {
    const cols = stepRespawnStream(stream);
    if (!cols.length) break;
    const r = respawnSpawnRows(s, p.id, stream.took);
    per.push([spawns(r), r.objs.length]);
  }
  const mobTicks = per.map((r, n) => [r[0], n]).filter((r) => r[0]);
  assert.equal(mobTicks.reduce((a, r) => a + r[0], 0), 2, "each zombie is counted once");
  assert.equal(per.reduce((a, r) => a + r[1], 0), 1, "the orb is counted once");
  assert.equal(per[0][0] + per[0][1] > 0, true, "the player's own chunk (first of the spiral) counts the nearby zombie and orb at the first S26");
  assert.ok(mobTicks.at(-1)[1] > 0, "the zombie five chunks away is counted on a later tick than the respawn tick");
});

import { writePackets } from "./multiplayer/net-packet-ids.js";
const recs = (m) => writePackets(m, {}).map(([i]) => i);

test("carts, boats, paintings, frames and knots: the respawner is counted their spawn packets, each on the tick of its chunk", () => {
  const w = new World("b107-veh");
  for (let x = 0; x <= 200; x++) for (let z = 0; z <= 200; z++) for (let y = 9; y <= 24; y++) w.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  for (let x = 60; x <= 66; x++) for (let y = 10; y <= 14; y++) w.put(x, y, 60, 1, 0, false);
  w.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world: w, gameMode: "creative", mobs: true });
  s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const near = s.vehicles.carts.spawnEmpty({ x: 66.5, y: 10, z: 66.5 }), far = s.vehicles.boats.spawnBoat({ x: 64.5 + 16 * 2, y: 10, z: 66.5 });
  assert.ok(near && far);
  assert.ok(s.vehicles.hanging.h.use("frame", w, 61, 11, 60, 3).used);
  assert.ok(s.vehicles.hanging.h.use("painting", w, 63, 11, 60, 3).used);
  s.chunkViews.tick(); s.chunkViews.tick(); s.vehicles.tick();
  const all = s.vehicles.respawnRows(p.position);
  assert.equal(all.set.length, 2, "cart and boat");
  assert.ok(all.hset.length >= 1, "the hanging entities");
  const ids = recs({ type: "vehicles", ...all });
  for (const id of [14, 28, 18]) assert.ok(ids.includes(id), `packet ${id}: ${ids}`);
  assert.equal(all.hset.length, 2, "frame and painting");
  assert.ok(ids.includes(16), `a painting sends S10: ${ids}`);
  // each step of the stream counts its own chunks
  const stream = startRespawnStream(s, p), per = [];
  for (let n = 0; n < 300; n++) { if (!stepRespawnStream(stream).length) break; const r = respawnSpawnRows(s, p.id, stream.took); per.push(r.veh.set.length); }
  assert.equal(per.reduce((a, b) => a + b, 0), 2, "each vehicle once");
  assert.ok(per[0] >= 1 && per.findLastIndex((n) => n > 0) > 0, "the cart on the player's own chunk first, the boat two chunks away later");
});

test("a frame that changed while tracked counts an S1C of the changed entry, not a second spawn", () => {
  const w = new World("b107-frame");
  for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 30; y++) w.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  for (let x = 60; x <= 66; x++) for (let y = 10; y <= 14; y++) w.put(x, y, 60, 1, 0, false);
  w.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world: w, gameMode: "creative", mobs: true });
  s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  assert.ok(s.vehicles.hanging.h.use("frame", w, 61, 11, 60, 3).used);
  s.chunkViews.tick(); s.chunkViews.tick(); p.vehPackets = null; s.vehicles.tick();
  assert.deepEqual(recs(p.vehPackets), [14, 28], "S0E then the whole S1C");
  const e = s.vehicles.hanging.h.entities[0]; e.rotation = 3; p.vehPackets = null; s.vehicles.tick();
  assert.deepEqual(recs(p.vehPackets), [28], "only an S1C");
});
